-- Students can correct a page's extracted text, mainly to fix OCR mistakes
-- (PROJECT.md 3.2: OCR results stay distinguishable and correctable).
-- edited_at marks a page whose text the student changed by hand.
alter table public.resource_pages add column edited_at timestamptz;

create policy "Owners can correct their pages"
  on public.resource_pages for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Only the text and its edit mark can change; the page stays where it is.
-- Supabase's default privileges give authenticated every table right, so
-- start from none and grant exactly what the app uses.
revoke all on public.resource_pages from authenticated;
grant select, insert, delete on public.resource_pages to authenticated;
grant update (content, edited_at) on public.resource_pages to authenticated;

-- Saves a correction and marks the resource for re-indexing, so search by
-- meaning is rebuilt from the corrected text (keyword search updates itself).
create or replace function public.correct_page_text(
  target_resource uuid,
  target_page integer,
  new_content text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.resource_pages
  set content = new_content, edited_at = now()
  where resource_id = target_resource and page_number = target_page;
  if not found then
    raise exception 'Page not found' using errcode = 'P0002';
  end if;

  update public.resources
  set embedding_model = null
  where id = target_resource;
end;
$$;

revoke all on function public.correct_page_text(uuid, integer, text) from public, anon;
grant execute on function public.correct_page_text(uuid, integer, text) to authenticated;
