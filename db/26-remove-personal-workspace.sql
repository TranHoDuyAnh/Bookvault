-- Execute in Supabase SQL Editor after deleting the workspace-images bucket
-- through Supabase Storage. This permanently removes personal workspace data.
begin;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    if exists (select from storage.buckets where id = 'workspace-images') then
      raise exception 'Hãy làm trống và xóa bucket workspace-images trong Supabase Storage trước khi chạy SQL này.';
    end if;
  end if;

  if to_regclass('storage.objects') is not null then
    drop policy if exists workspace_images_read on storage.objects;
    drop policy if exists workspace_images_upload on storage.objects;
    drop policy if exists workspace_images_remove on storage.objects;
  end if;
end;
$$;

drop function if exists public.workspace_find_notes(text, uuid, uuid, text, text, boolean, text, integer, integer);
drop function if exists public.workspace_seed_spaces();

drop table if exists public.workspace_notes;
drop table if exists public.workspace_career;
drop table if exists public.workspace_folders;
drop table if exists public.workspace_spaces;
drop table if exists public.workspace_setup;

drop function if exists public.workspace_search_vector(text, text, text[]);
drop function if exists public.workspace_fold(text);

notify pgrst, 'reload schema';
commit;
