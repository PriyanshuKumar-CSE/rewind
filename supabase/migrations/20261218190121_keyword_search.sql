-- Keyword search over a student's own library.
--
-- Pages are indexed with the English configuration, so "normalised",
-- "normalisation" and "normalise" all match each other. Titles and file
-- names are indexed separately and ranked higher than body text.

-------------------------------------------------------------------------------
-- Search vectors and indexes
-------------------------------------------------------------------------------
alter table public.resource_pages
  add column search_vector tsvector
    generated always as (to_tsvector('english', content)) stored;

create index resource_pages_search_idx
  on public.resource_pages using gin (search_vector);

-- File names like "dbms_unit-3.pdf" are split into words before indexing.
alter table public.resources
  add column search_vector tsvector
    generated always as (
      setweight(to_tsvector('english', title), 'A')
      || setweight(
        to_tsvector('english', regexp_replace(file_name, '[^[:alnum:]]+', ' ', 'g')),
        'B'
      )
    ) stored;

create index resources_search_idx
  on public.resources using gin (search_vector);

-------------------------------------------------------------------------------
-- search_library: ranked matches with highlighted snippets.
--
-- Returns one row per matching page, plus one row with a null page_number
-- for each resource whose title or file name matches. Runs as the caller
-- (security invoker), so row-level security limits results to the caller's
-- own resources.
--
-- Snippets mark matched words with the control characters U+0002 (start)
-- and U+0003 (end); those characters are removed from the text first so the
-- markers are unambiguous.
-------------------------------------------------------------------------------
create function public.search_library(
  search_query text,
  subject_filter uuid default null,
  kind_filter text default null,
  result_limit integer default 60
)
returns table (
  resource_id uuid,
  page_number integer,
  snippet text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query as (
    select websearch_to_tsquery('english', left(search_query, 200)) as tsq
  ),
  candidates as (
    select r.id as resource_id,
           null::integer as page_number,
           null::text as content,
           ts_rank(r.search_vector, query.tsq) * 2 as rank
      from public.resources r, query
     where r.search_vector @@ query.tsq
       and r.archived_at is null
       and (subject_filter is null or r.subject_id = subject_filter)
       and (kind_filter is null or r.kind = kind_filter)
    union all
    select p.resource_id,
           p.page_number,
           p.content,
           ts_rank_cd(p.search_vector, query.tsq, 32)
      from public.resource_pages p
      join public.resources r on r.id = p.resource_id, query
     where p.search_vector @@ query.tsq
       and r.archived_at is null
       and (subject_filter is null or r.subject_id = subject_filter)
       and (kind_filter is null or r.kind = kind_filter)
     order by rank desc
     limit least(greatest(result_limit, 1), 200)
  )
  select c.resource_id,
         c.page_number,
         case when c.content is null then null else
           ts_headline(
             'english',
             translate(c.content, chr(2) || chr(3), ''),
             query.tsq,
             format(
               'StartSel=%s, StopSel=%s, MaxFragments=2, MinWords=8, MaxWords=24, FragmentDelimiter=" … "',
               chr(2), chr(3)
             )
           )
         end,
         c.rank::real
    from candidates c, query
   order by c.rank desc;
$$;

revoke all on function public.search_library(text, uuid, text, integer) from public, anon;
grant execute on function public.search_library(text, uuid, text, integer) to authenticated;
