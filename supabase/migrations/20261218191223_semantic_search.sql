-- Semantic ("search by meaning") retrieval.
--
-- Page text is split into chunks in the browser, embedded there with the
-- gte-small model (384 dimensions, normalised vectors) and stored here.
-- Queries are embedded in the browser too; the database only compares
-- vectors. No paid API and no server-side model.

create extension if not exists vector with schema extensions;

-- Which model a resource was embedded with; null means "not indexed yet".
-- Re-extracting a resource clears it, and so does changing the model.
alter table public.resources
  add column embedding_model text check (char_length(embedding_model) <= 100);

-------------------------------------------------------------------------------
-- resource_chunks: embedded passages of a page
-------------------------------------------------------------------------------
create table public.resource_chunks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  resource_id uuid not null,
  page_number integer not null,
  chunk_index integer not null check (chunk_index between 0 and 999),
  content text not null check (char_length(content) between 1 and 4000),
  embedding extensions.vector(384) not null,
  created_at timestamptz not null default now(),
  constraint resource_chunks_unique_chunk
    unique (resource_id, page_number, chunk_index),
  constraint resource_chunks_resource_same_owner_fkey
    foreign key (resource_id, owner_id)
    references public.resources (id, owner_id)
    on delete cascade,
  -- Chunks disappear with their page, e.g. when text is re-extracted.
  constraint resource_chunks_page_fkey
    foreign key (resource_id, page_number)
    references public.resource_pages (resource_id, page_number)
    on delete cascade
);

-- Each student's library is small (thousands of chunks), so an exact scan of
-- their own rows is fast and never misses matches the way an approximate
-- index filtered by owner can. Add an HNSW index if libraries grow large.
create index resource_chunks_owner_idx on public.resource_chunks (owner_id);
create index resource_chunks_resource_idx on public.resource_chunks (resource_id);

alter table public.resource_chunks enable row level security;

create policy "Owners can read their chunks"
  on public.resource_chunks for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their chunks"
  on public.resource_chunks for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their chunks"
  on public.resource_chunks for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.resource_chunks from anon;
grant select, insert, delete on public.resource_chunks to authenticated;

-------------------------------------------------------------------------------
-- match_chunks: the caller's chunks closest in meaning to a query vector.
--
-- Similarity is cosine similarity (1 = same meaning). Only chunks at or above
-- min_similarity are returned, so an unrelated query returns nothing rather
-- than the "least bad" matches. Runs as the caller, under RLS.
-------------------------------------------------------------------------------
create function public.match_chunks(
  query_embedding extensions.vector(384),
  subject_filter uuid default null,
  kind_filter text default null,
  min_similarity double precision default 0.82,
  match_count integer default 30
)
returns table (
  resource_id uuid,
  page_number integer,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.resource_id,
         c.page_number,
         c.content,
         1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
    from public.resource_chunks c
    join public.resources r on r.id = c.resource_id
   where c.owner_id = (select auth.uid())
     and r.archived_at is null
     and (subject_filter is null or r.subject_id = subject_filter)
     and (kind_filter is null or r.kind = kind_filter)
     and 1 - (c.embedding operator(extensions.<=>) query_embedding) >= min_similarity
   order by c.embedding operator(extensions.<=>) query_embedding
   limit least(greatest(match_count, 1), 100);
$$;

revoke all on function public.match_chunks(extensions.vector, uuid, text, double precision, integer) from public, anon;
grant execute on function public.match_chunks(extensions.vector, uuid, text, double precision, integer) to authenticated;
