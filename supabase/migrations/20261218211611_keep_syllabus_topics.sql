-- Editing a syllabus keeps the topics that are still in it. Before, saving
-- replaced every unit and topic, which threw away what hangs off a topic:
-- its embedding, questions the student filed under it, and (with the study
-- planner) their progress. Units and topics are now matched by title,
-- ignoring case and surrounding spaces, and only the ones no longer listed
-- are deleted.

-- Positions are shuffled while saving, so check them at commit.
alter table public.syllabus_units
  drop constraint syllabus_units_position_key,
  add constraint syllabus_units_position_key
    unique (subject_id, position) deferrable initially deferred;
alter table public.syllabus_topics
  drop constraint syllabus_topics_position_key,
  add constraint syllabus_topics_position_key
    unique (unit_id, position) deferrable initially deferred;

create or replace function public.save_syllabus(target_subject uuid, units jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unit record;
  topic record;
  this_unit uuid;
  this_topic uuid;
  unit_title text;
  topic_title text;
  kept_units uuid[] := '{}';
  kept_topics uuid[] := '{}';
begin
  if not exists (select 1 from public.subjects where id = target_subject) then
    raise exception 'Subject not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(units) <> 'array' or jsonb_array_length(units) > 50 then
    raise exception 'A syllabus has at most 50 units' using errcode = '22023';
  end if;

  for unit in
    select value, ordinality from jsonb_array_elements(units) with ordinality
  loop
    if jsonb_typeof(unit.value -> 'topics') <> 'array'
       or jsonb_array_length(unit.value -> 'topics') > 200 then
      raise exception 'Each unit needs a list of at most 200 topics'
        using errcode = '22023';
    end if;
    unit_title := btrim(unit.value ->> 'title');

    select u.id into this_unit
      from public.syllabus_units u
     where u.subject_id = target_subject
       and lower(u.title) = lower(unit_title)
       and u.id <> all (kept_units)
     order by u.position
     limit 1;
    if found then
      update public.syllabus_units
         set position = unit.ordinality, title = unit_title
       where id = this_unit;
    else
      insert into public.syllabus_units (subject_id, position, title)
      values (target_subject, unit.ordinality, unit_title)
      returning id into this_unit;
    end if;
    kept_units := kept_units || this_unit;

    for topic in
      select value, ordinality
        from jsonb_array_elements_text(unit.value -> 'topics') with ordinality
    loop
      topic_title := btrim(topic.value);
      -- Prefer the same topic in the same unit, then anywhere in the subject.
      select t.id into this_topic
        from public.syllabus_topics t
       where t.subject_id = target_subject
         and lower(t.title) = lower(topic_title)
         and t.id <> all (kept_topics)
       order by (t.unit_id = this_unit) desc, t.position
       limit 1;
      if found then
        -- Topics are embedded with their unit's title, so a topic that
        -- changes unit or wording is embedded again.
        update public.syllabus_topics t
           set position = topic.ordinality,
               title = topic_title,
               embedding = case
                 when t.unit_id = this_unit and t.title = topic_title
                   then t.embedding end,
               embedding_model = case
                 when t.unit_id = this_unit and t.title = topic_title
                   then t.embedding_model end,
               unit_id = this_unit
         where t.id = this_topic;
      else
        insert into public.syllabus_topics (subject_id, unit_id, position, title)
        values (target_subject, this_unit, topic.ordinality, topic_title)
        returning id into this_topic;
      end if;
      kept_topics := kept_topics || this_topic;
    end loop;
  end loop;

  delete from public.syllabus_topics
   where subject_id = target_subject and id <> all (kept_topics);
  delete from public.syllabus_units
   where subject_id = target_subject and id <> all (kept_units);
end;
$$;

revoke all on function public.save_syllabus(uuid, jsonb) from public, anon;
grant execute on function public.save_syllabus(uuid, jsonb) to authenticated;
