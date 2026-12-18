-- Academic structure: semesters (academic periods) and subjects.
--
-- Ownership model: every row carries owner_id = the auth user. A user's
-- "workspace" is simply the set of rows they own (see ADR 0002).
-- Row-level security restricts every operation to the owner.

-- Keeps updated_at current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-------------------------------------------------------------------------------
-- academic_periods
-------------------------------------------------------------------------------
create table public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  starts_on date,
  ends_on date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_periods_dates_ordered
    check (starts_on is null or ends_on is null or ends_on >= starts_on),
  -- Target for composite foreign keys that guarantee same-owner references.
  constraint academic_periods_id_owner_key unique (id, owner_id)
);

create index academic_periods_owner_idx on public.academic_periods (owner_id);

create trigger academic_periods_set_updated_at
  before update on public.academic_periods
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- subjects
-------------------------------------------------------------------------------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  period_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  code text check (code is null or char_length(btrim(code)) between 1 and 30),
  description text check (description is null or char_length(description) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subjects_id_owner_key unique (id, owner_id),
  -- A subject can only belong to a period owned by the same user. Deleting
  -- the period detaches its subjects instead of deleting them.
  constraint subjects_period_same_owner_fkey
    foreign key (period_id, owner_id)
    references public.academic_periods (id, owner_id)
    on delete set null (period_id)
);

create index subjects_owner_idx on public.subjects (owner_id);
create index subjects_period_idx on public.subjects (period_id);

create trigger subjects_set_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- Row-level security: owner-only access
-------------------------------------------------------------------------------
alter table public.academic_periods enable row level security;
alter table public.subjects enable row level security;

create policy "Owners can read their periods"
  on public.academic_periods for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their periods"
  on public.academic_periods for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their periods"
  on public.academic_periods for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their periods"
  on public.academic_periods for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their subjects"
  on public.subjects for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their subjects"
  on public.subjects for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their subjects"
  on public.subjects for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their subjects"
  on public.subjects for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Explicit grants: signed-in users only; anonymous visitors get nothing.
revoke all on public.academic_periods, public.subjects from anon;
grant select, insert, update, delete
  on public.academic_periods, public.subjects to authenticated;
