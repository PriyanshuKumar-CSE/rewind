-- Past papers: reviewed questions, their syllabus topics and repeats.
--
-- Questions are drafted from a paper's extracted text in the browser, then
-- reviewed and saved by the student. Nothing here guesses: a missing year or
-- missing marks stay null. Questions are embedded in the browser (ADR 0003)
-- and matched to topics the same way syllabus coverage matches passages.

-- Topic overrides reference topics by (id, owner_id).
alter table public.syllabus_topics
  add constraint syllabus_topics_id_owner_key unique (id, owner_id);

-------------------------------------------------------------------------------
-- exam_papers: one per past-paper resource
-------------------------------------------------------------------------------
create table public.exam_papers (
  resource_id uuid primary key,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  exam_year integer check (exam_year between 1950 and 2100),
  exam_session text check (char_length(exam_session) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_papers_resource_owner_key unique (resource_id, owner_id),
  constraint exam_papers_resource_same_owner_fkey
    foreign key (resource_id, owner_id)
    references public.resources (id, owner_id)
    on delete cascade
);

create index exam_papers_owner_idx on public.exam_papers (owner_id);

create trigger exam_papers_set_updated_at
  before update on public.exam_papers
  for each row execute function public.set_updated_at();

-------------------------------------------------------------------------------
-- exam_questions
-------------------------------------------------------------------------------
create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  resource_id uuid not null,
  position integer not null check (position between 1 and 500),
  label text not null check (char_length(label) between 1 and 20),
  section text check (char_length(section) between 1 and 60),
  page_number integer check (page_number between 1 and 5000),
  text text not null check (char_length(text) between 1 and 5000),
  marks numeric(5, 1) check (marks > 0 and marks <= 500),
  embedding extensions.vector(384),
  embedding_model text check (char_length(embedding_model) <= 100),
  created_at timestamptz not null default now(),
  constraint exam_questions_id_owner_key unique (id, owner_id),
  constraint exam_questions_position_key unique (resource_id, position),
  constraint exam_questions_paper_fkey
    foreign key (resource_id, owner_id)
    references public.exam_papers (resource_id, owner_id)
    on delete cascade
);

create index exam_questions_owner_idx on public.exam_questions (owner_id);
create index exam_questions_resource_idx on public.exam_questions (resource_id);

-------------------------------------------------------------------------------
-- exam_question_topics: topics chosen by the student. When a question has
-- any rows here they replace the automatic match.
-------------------------------------------------------------------------------
create table public.exam_question_topics (
  question_id uuid not null,
  topic_id uuid not null,
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, topic_id),
  constraint exam_question_topics_question_fkey
    foreign key (question_id, owner_id)
    references public.exam_questions (id, owner_id)
    on delete cascade,
  constraint exam_question_topics_topic_fkey
    foreign key (topic_id, owner_id)
    references public.syllabus_topics (id, owner_id)
    on delete cascade
);

create index exam_question_topics_owner_idx on public.exam_question_topics (owner_id);
create index exam_question_topics_topic_idx on public.exam_question_topics (topic_id);

-------------------------------------------------------------------------------
-- Row-level security
-------------------------------------------------------------------------------
alter table public.exam_papers enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_question_topics enable row level security;

create policy "Owners can read their papers"
  on public.exam_papers for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their papers"
  on public.exam_papers for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their papers"
  on public.exam_papers for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their papers"
  on public.exam_papers for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their questions"
  on public.exam_questions for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their questions"
  on public.exam_questions for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can update their questions"
  on public.exam_questions for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their questions"
  on public.exam_questions for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their question topics"
  on public.exam_question_topics for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Owners can create their question topics"
  on public.exam_question_topics for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners can delete their question topics"
  on public.exam_question_topics for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.exam_papers, public.exam_questions, public.exam_question_topics from anon;
grant select, insert, update, delete on public.exam_papers, public.exam_questions to authenticated;
grant select, insert, delete on public.exam_question_topics to authenticated;

-------------------------------------------------------------------------------
-- save_exam_paper: save a reviewed paper and replace its questions.
--
-- questions: [{"label": "3(a)", "section": "Part B", "page_number": 2,
--              "text": "...", "marks": 8}, ...]  (section, page_number and
-- marks may be null). Runs as the caller, so RLS and constraints apply.
-------------------------------------------------------------------------------
create function public.save_exam_paper(
  target_resource uuid,
  paper_year integer,
  paper_session text,
  questions jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.resources where id = target_resource and kind = 'pyq'
  ) then
    raise exception 'Past paper not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(questions) <> 'array' or jsonb_array_length(questions) > 500 then
    raise exception 'A paper has at most 500 questions' using errcode = '22023';
  end if;

  insert into public.exam_papers (resource_id, exam_year, exam_session)
  values (target_resource, paper_year, nullif(btrim(paper_session), ''))
  on conflict (resource_id) do update
    set exam_year = excluded.exam_year,
        exam_session = excluded.exam_session;

  delete from public.exam_questions where resource_id = target_resource;

  insert into public.exam_questions
    (resource_id, position, label, section, page_number, text, marks)
  select target_resource,
         q.ordinality,
         btrim(q.value ->> 'label'),
         nullif(btrim(q.value ->> 'section'), ''),
         (q.value ->> 'page_number')::integer,
         btrim(q.value ->> 'text'),
         (q.value ->> 'marks')::numeric
    from jsonb_array_elements(questions) with ordinality as q(value, ordinality);
end;
$$;

revoke all on function public.save_exam_paper(uuid, integer, text, jsonb) from public, anon;
grant execute on function public.save_exam_paper(uuid, integer, text, jsonb) to authenticated;

-------------------------------------------------------------------------------
-- question_topic_matches: the syllabus topics of each question in a subject.
--
-- A student's own choices win. Otherwise a question goes to the topic it
-- matches best, plus any within `margin`, if similarity >= min_similarity
-- (same rule as syllabus_coverage; see ADR 0003).
-------------------------------------------------------------------------------
create function public.question_topic_matches(
  target_subject uuid,
  min_similarity double precision default 0.80,
  margin double precision default 0.02
)
returns table (
  question_id uuid,
  topic_id uuid,
  similarity double precision,
  manual boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with questions as (
    select q.id, q.embedding
      from public.exam_questions q
      join public.resources r on r.id = q.resource_id
     where r.subject_id = target_subject
       and r.archived_at is null
       and q.owner_id = (select auth.uid())
  ),
  topics as (
    select t.id, t.embedding
      from public.syllabus_topics t
     where t.subject_id = target_subject
       and t.owner_id = (select auth.uid())
  ),
  chosen as (
    select o.question_id, o.topic_id
      from public.exam_question_topics o
      join questions on questions.id = o.question_id
      join topics on topics.id = o.topic_id
  ),
  scored as (
    select questions.id as question_id,
           topics.id as topic_id,
           1 - (questions.embedding operator(extensions.<=>) topics.embedding) as similarity
      from questions cross join topics
     where questions.embedding is not null
       and topics.embedding is not null
       and not exists (
         select 1 from chosen where chosen.question_id = questions.id
       )
  ),
  ranked as (
    select scored.*,
           max(scored.similarity) over (partition by scored.question_id) as best
      from scored
  )
  select ranked.question_id, ranked.topic_id, ranked.similarity, false
    from ranked
   where ranked.similarity >= greatest(min_similarity, ranked.best - margin)
  union all
  select chosen.question_id, chosen.topic_id, null, true
    from chosen;
$$;

revoke all on function public.question_topic_matches(uuid, double precision, double precision) from public, anon;
grant execute on function public.question_topic_matches(uuid, double precision, double precision) to authenticated;

-------------------------------------------------------------------------------
-- similar_question_pairs: pairs of questions from different papers of a
-- subject whose meaning is very close. Candidates only: the app also checks
-- shared wording before suggesting a repeat, and never merges questions.
-------------------------------------------------------------------------------
create function public.similar_question_pairs(
  target_subject uuid,
  min_similarity double precision default 0.88
)
returns table (
  question_a uuid,
  question_b uuid,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  with questions as (
    select q.id, q.resource_id, q.embedding
      from public.exam_questions q
      join public.resources r on r.id = q.resource_id
     where r.subject_id = target_subject
       and r.archived_at is null
       and q.owner_id = (select auth.uid())
       and q.embedding is not null
  )
  select a.id,
         b.id,
         1 - (a.embedding operator(extensions.<=>) b.embedding)
    from questions a
    join questions b on a.id < b.id and a.resource_id <> b.resource_id
   where 1 - (a.embedding operator(extensions.<=>) b.embedding) >= min_similarity;
$$;

revoke all on function public.similar_question_pairs(uuid, double precision) from public, anon;
grant execute on function public.similar_question_pairs(uuid, double precision) to authenticated;
