-- Syllabus structure (units and topics per subject) and topic coverage.
--
-- Topics are embedded in the browser with the same model as passages
-- (ADR 0003). Coverage assigns each passage of a subject's files to the
-- topic it is closest to, so topics compete for passages instead of every
-- loosely related topic claiming them.

-------------------------------------------------------------------------------
-- syllabus_units
-------------------------------------------------------------------------------
create table public.syllabus_units (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  subject_id uuid not null,
  position integer not null check (position between 1 and 50),
  title text not null check (char_length(title) between 1 and 200),
  created_at timestamptz not null default now(),
  constraint syllabus_units_key unique (id, subject_id, owner_id),
  constraint syllabus_units_position_key unique (subject_id, position),
  constraint syllabus_units_subject_same_owner_fkey
    foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id)
    on delete cascade
);

create index syllabus_units_owner_idx on public.syllabus_units (owner_id);

-------------------------------------------------------------------------------
-- syllabus_topics
-------------------------------------------------------------------------------
create table public.syllabus_topics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  subject_id uuid not null,
  unit_id uuid not null,
  position integer not null check (position between 1 and 200),
  title text not null check (char_length(title) between 1 and 300),
  embedding extensions.vector(384),
  embedding_model text check (char_length(embedding_model) <= 100),
  created_at timestamptz not null default now(),
  constraint syllabus_topics_position_key unique (unit_id, position),
  -- The topic's subject is always its unit's subject.
  constraint syllabus_topics_unit_fkey
    foreign key (unit_id, subject_id, owner_id)
    references public.syllabus_units (id, subject_id, owner_id)
    on delete cascade
);

create index syllabus_topics_owner_idx on public.syllabus_topics (owner_id);
create index syllabus_topics_subject_idx on public.syllabus_topics (subject_id);

-------------------------------------------------------------------------------
-- Row-level security
-------------------------------------------------------------------------------
alter table public.syllabus_units enable row level security;
alter table public.syllabus_topics enable row level security;

create policy "Owners can read their units"
  on public.syllabus_units for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their units"
  on public.syllabus_units for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their units"
  on public.syllabus_units for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their units"
  on public.syllabus_units for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their topics"
  on public.syllabus_topics for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their topics"
  on public.syllabus_topics for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their topics"
  on public.syllabus_topics for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their topics"
  on public.syllabus_topics for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.syllabus_units, public.syllabus_topics from anon;
grant select, insert, update, delete
  on public.syllabus_units, public.syllabus_topics to authenticated;

-------------------------------------------------------------------------------
-- save_syllabus: replace a subject's units and topics in one transaction.
--
-- units: [{"title": "Unit 1: Introduction", "topics": ["ER model", ...]}, ...]
-- Runs as the caller, so RLS and the table constraints apply. Topics lose
-- their embeddings and are re-embedded in the background.
-------------------------------------------------------------------------------
create function public.save_syllabus(target_subject uuid, units jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unit record;
  new_unit_id uuid;
begin
  if not exists (select 1 from public.subjects where id = target_subject) then
    raise exception 'Subject not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(units) <> 'array' or jsonb_array_length(units) > 50 then
    raise exception 'A syllabus has at most 50 units' using errcode = '22023';
  end if;

  delete from public.syllabus_units where subject_id = target_subject;

  for unit in
    select value, ordinality from jsonb_array_elements(units) with ordinality
  loop
    if jsonb_typeof(unit.value -> 'topics') <> 'array'
       or jsonb_array_length(unit.value -> 'topics') > 200 then
      raise exception 'Each unit needs a list of at most 200 topics'
        using errcode = '22023';
    end if;

    insert into public.syllabus_units (subject_id, position, title)
    values (target_subject, unit.ordinality, btrim(unit.value ->> 'title'))
    returning id into new_unit_id;

    insert into public.syllabus_topics (subject_id, unit_id, position, title)
    select target_subject, new_unit_id, topic.ordinality, btrim(topic.value)
      from jsonb_array_elements_text(unit.value -> 'topics')
           with ordinality as topic(value, ordinality);
  end loop;
end;
$$;

revoke all on function public.save_syllabus(uuid, jsonb) from public, anon;
grant execute on function public.save_syllabus(uuid, jsonb) to authenticated;

-------------------------------------------------------------------------------
-- syllabus_coverage: which pages of a subject's files cover which topic.
--
-- Every passage in the subject's files is compared with every embedded topic.
-- A passage counts towards the topic it matches best, and towards any other
-- topic within `margin` of that best match, provided the similarity is at
-- least `min_similarity`. One row per (topic, page), with the best passage's
-- similarity. Runs as the caller, under RLS.
-------------------------------------------------------------------------------
create function public.syllabus_coverage(
  target_subject uuid,
  min_similarity double precision default 0.80,
  margin double precision default 0.02
)
returns table (
  topic_id uuid,
  resource_id uuid,
  page_number integer,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  with topics as (
    select t.id, t.embedding
      from public.syllabus_topics t
     where t.subject_id = target_subject
       and t.owner_id = (select auth.uid())
       and t.embedding is not null
  ),
  chunks as (
    select c.id, c.resource_id, c.page_number, c.embedding
      from public.resource_chunks c
      join public.resources r on r.id = c.resource_id
     where r.subject_id = target_subject
       and r.archived_at is null
       and c.owner_id = (select auth.uid())
  ),
  scored as (
    select chunks.id as chunk_id,
           chunks.resource_id,
           chunks.page_number,
           topics.id as topic_id,
           1 - (chunks.embedding operator(extensions.<=>) topics.embedding) as similarity
      from chunks cross join topics
  ),
  ranked as (
    select scored.*,
           max(scored.similarity) over (partition by scored.chunk_id) as best
      from scored
  )
  select ranked.topic_id,
         ranked.resource_id,
         ranked.page_number,
         max(ranked.similarity)
    from ranked
   where ranked.similarity >= greatest(min_similarity, ranked.best - margin)
   group by ranked.topic_id, ranked.resource_id, ranked.page_number;
$$;

revoke all on function public.syllabus_coverage(uuid, double precision, double precision) from public, anon;
grant execute on function public.syllabus_coverage(uuid, double precision, double precision) to authenticated;
