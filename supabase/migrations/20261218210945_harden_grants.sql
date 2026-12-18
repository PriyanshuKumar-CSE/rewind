-- Supabase's default privileges give the API roles every right on new
-- tables (including TRUNCATE, which bypasses row-level security). RLS keeps
-- rows private either way, but grants should say exactly what the app does.

-- Future tables and functions start with no rights; migrations grant them.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, public;

revoke all on
  public.academic_periods,
  public.subjects,
  public.resources,
  public.resource_chunks,
  public.syllabus_units,
  public.syllabus_topics,
  public.exam_papers,
  public.exam_questions,
  public.exam_question_topics
from anon, authenticated;

-- Rows the student edits.
grant select, insert, update, delete on
  public.academic_periods,
  public.subjects,
  public.resources,
  public.syllabus_units,
  public.syllabus_topics,
  public.exam_papers,
  public.exam_questions
to authenticated;

-- Rows that are only ever replaced, never edited in place.
grant select, insert, delete on
  public.resource_chunks,
  public.exam_question_topics
to authenticated;
