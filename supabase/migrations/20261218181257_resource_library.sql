-- Resource library: uploaded files, their processing status, and the text
-- extracted from them page by page. Files live in a private storage bucket
-- under "<owner_id>/<resource_id>/<file name>".

-------------------------------------------------------------------------------
-- resources
-------------------------------------------------------------------------------
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  subject_id uuid,
  kind text not null default 'notes'
    check (kind in ('notes', 'pyq', 'syllabus', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (
    mime_type in (
      'application/pdf',
      'text/plain',
      'text/markdown',
      'image/png',
      'image/jpeg',
      'image/webp'
    )
  ),
  size_bytes bigint not null check (size_bytes between 1 and 26214400),
  -- Hex SHA-256 of the file, used to spot duplicate uploads.
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  storage_path text not null unique,
  -- uploading: row created, file in transit
  -- processing: file stored, text extraction running in the browser
  -- ready: text extracted
  -- needs_ocr: stored, but no text layer (image or scanned PDF)
  -- failed: see status_message
  status text not null default 'uploading'
    check (status in ('uploading', 'processing', 'ready', 'needs_ocr', 'failed')),
  status_message text check (status_message is null or char_length(status_message) <= 500),
  page_count integer check (page_count is null or page_count between 0 and 5000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resources_id_owner_key unique (id, owner_id),
  -- Files must be stored under the owner's own folder.
  constraint resources_storage_path_owned
    check (storage_path like owner_id::text || '/' || id::text || '/%'),
  -- Deleting a subject keeps its resources; they become unfiled.
  constraint resources_subject_same_owner_fkey
    foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id)
    on delete set null (subject_id)
);

create index resources_owner_created_idx on public.resources (owner_id, created_at desc);
create index resources_subject_idx on public.resources (subject_id);
create index resources_owner_hash_idx on public.resources (owner_id, content_sha256);

create trigger resources_set_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- resource_pages: extracted text, one row per page (or per text file)
-------------------------------------------------------------------------------
create table public.resource_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  resource_id uuid not null,
  page_number integer not null check (page_number between 1 and 5000),
  content text not null check (char_length(content) <= 100000),
  created_at timestamptz not null default now(),
  constraint resource_pages_unique_page unique (resource_id, page_number),
  constraint resource_pages_resource_same_owner_fkey
    foreign key (resource_id, owner_id)
    references public.resources (id, owner_id)
    on delete cascade
);

create index resource_pages_owner_idx on public.resource_pages (owner_id);

-------------------------------------------------------------------------------
-- Row-level security
-------------------------------------------------------------------------------
alter table public.resources enable row level security;
alter table public.resource_pages enable row level security;

create policy "Owners can read their resources"
  on public.resources for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their resources"
  on public.resources for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their resources"
  on public.resources for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their resources"
  on public.resources for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their pages"
  on public.resource_pages for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their pages"
  on public.resource_pages for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their pages"
  on public.resource_pages for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.resources, public.resource_pages from anon;
grant select, insert, update, delete on public.resources to authenticated;
grant select, insert, delete on public.resource_pages to authenticated;

-------------------------------------------------------------------------------
-- Private storage bucket. Objects live under "<owner_id>/...", and only the
-- owner can read, write or delete them.
-------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resources',
  'resources',
  false,
  26214400, -- 25 MiB
  array[
    'application/pdf',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do nothing;

create policy "Owners can read their files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owners can upload their files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owners can delete their files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'resources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
