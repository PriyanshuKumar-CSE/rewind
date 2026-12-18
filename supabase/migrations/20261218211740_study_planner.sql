-- Study planner (PROJECT.md 3.11, 3.12): exam dates, topic progress and
-- familiarity, the student's weekly availability, and planned sessions.
-- Plans are computed in the app (src/lib/planner); the database stores the
-- result and never rewrites sessions the student completed or moved.

-------------------------------------------------------------------------------
-- Exam dates and topic progress
-------------------------------------------------------------------------------
alter table public.subjects add column exam_date date;

alter table public.syllabus_topics
  add column status text not null default 'not_started'
    check (status in ('not_started', 'learning', 'done')),
  -- How well the student already knows the topic; null when not said.
  add column familiarity text
    check (familiarity in ('new', 'some', 'confident')),
  -- The student's own estimate, replacing the computed one.
  add column estimate_minutes integer
    check (estimate_minutes between 5 and 1200),
  add column status_changed_at timestamptz;

-------------------------------------------------------------------------------
-- Weekly availability: minutes per weekday (Monday first) and days off.
-------------------------------------------------------------------------------
create table public.study_settings (
  owner_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  minutes_by_weekday integer[] not null
    default '{90,90,90,90,90,180,180}'
    check (
      array_length(minutes_by_weekday, 1) = 7
      and 0 <= all (minutes_by_weekday)
      and 960 >= all (minutes_by_weekday)
    ),
  unavailable_dates date[] not null default '{}'
    check (coalesce(array_length(unavailable_dates, 1), 0) <= 366),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger study_settings_set_updated_at
  before update on public.study_settings
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- Planned sessions. A revision session may cover a whole subject.
-------------------------------------------------------------------------------
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  subject_id uuid not null,
  topic_id uuid,
  study_date date not null,
  minutes integer not null check (minutes between 5 and 600),
  kind text not null check (kind in ('study', 'revision')),
  status text not null default 'planned'
    check (status in ('planned', 'done', 'skipped')),
  -- Set when the student moved or added the session; regenerating keeps it.
  pinned boolean not null default false,
  position integer not null default 1 check (position between 1 and 100),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint study_sessions_study_needs_topic
    check (kind = 'revision' or topic_id is not null),
  constraint study_sessions_subject_same_owner_fkey
    foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id) on delete cascade,
  constraint study_sessions_topic_same_owner_fkey
    foreign key (topic_id, owner_id)
    references public.syllabus_topics (id, owner_id) on delete cascade
);

create index study_sessions_owner_date_idx
  on public.study_sessions (owner_id, study_date);
create index study_sessions_topic_idx on public.study_sessions (topic_id);
create index study_sessions_subject_idx on public.study_sessions (subject_id);

-------------------------------------------------------------------------------
-- Row-level security
-------------------------------------------------------------------------------
alter table public.study_settings enable row level security;
alter table public.study_sessions enable row level security;

create policy "Owners can read their study settings"
  on public.study_settings for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their study settings"
  on public.study_settings for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their study settings"
  on public.study_settings for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners can read their study sessions"
  on public.study_sessions for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their study sessions"
  on public.study_sessions for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their study sessions"
  on public.study_sessions for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their study sessions"
  on public.study_sessions for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.study_settings, public.study_sessions from anon, authenticated;
grant select, insert, update on public.study_settings to authenticated;
grant select, insert, update, delete on public.study_sessions to authenticated;

-------------------------------------------------------------------------------
-- replace_planned_sessions: swaps the automatically planned future sessions
-- for a newly computed set, in one transaction. Sessions that are done,
-- skipped, pinned by the student, or before from_date are kept.
--
-- sessions: [{"subject_id", "topic_id", "study_date", "minutes", "kind",
--             "position"}, ...]
-------------------------------------------------------------------------------
create or replace function public.replace_planned_sessions(
  from_date date,
  sessions jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(sessions) <> 'array' or jsonb_array_length(sessions) > 2000 then
    raise exception 'A plan has at most 2000 sessions' using errcode = '22023';
  end if;

  delete from public.study_sessions
   where study_date >= from_date
     and status = 'planned'
     and not pinned;

  insert into public.study_sessions
    (subject_id, topic_id, study_date, minutes, kind, position)
  select (s ->> 'subject_id')::uuid,
         (s ->> 'topic_id')::uuid,
         (s ->> 'study_date')::date,
         (s ->> 'minutes')::integer,
         s ->> 'kind',
         coalesce((s ->> 'position')::integer, 1)
    from jsonb_array_elements(sessions) as s;
end;
$$;

revoke all on function public.replace_planned_sessions(date, jsonb) from public, anon;
grant execute on function public.replace_planned_sessions(date, jsonb) to authenticated;
