# Không gian cá nhân

Tạo không gian, thư mục, ghi chú, hồ sơ sự nghiệp, tìm kiếm toàn văn và bucket ảnh riêng tư.

**Yêu cầu trước khi chạy**

[01 — Nền tảng và hồ sơ](./01-foundation.md) và Storage của Supabase.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 28. KHÔNG GIAN CÁ NHÂN
-- Existing installs can run this section alone in Supabase SQL Editor.
-- Requires public.handle_updated_at() from the base schema.
-- ============================================================

begin;

create table if not exists public.workspace_setup (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.workspace_spaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create unique index if not exists workspace_space_name_idx
  on public.workspace_spaces (user_id, lower(btrim(name)));

create table if not exists public.workspace_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  space_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  foreign key (user_id, space_id) references public.workspace_spaces (user_id, id) on delete cascade,
  unique (user_id, space_id, id)
);

create unique index if not exists workspace_folder_name_idx
  on public.workspace_folders (user_id, space_id, lower(btrim(name)));

create or replace function public.workspace_fold(value text)
returns text language sql immutable strict set search_path = ''
as $$
  select translate(lower(normalize(value)), 'àáâãèéêìíîòóôõùúûýăĕĩĭŏũŭŷơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđÀÁÂÃÈÉÊÌÍÎÒÓÔÕÙÚÛÝĂĔĨĬŎŨŬŶƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸĐ', 'aaaaeeeiiioooouuuyaeiiouuyouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyydaaaaeeeiiioooouuuyaeiiouuyouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyyd');
$$;

create or replace function public.workspace_search_vector(title text, body text, tags text[])
returns tsvector language sql immutable strict set search_path = ''
as $$
  select to_tsvector('pg_catalog.simple', public.workspace_fold(title || ' ' || body || ' ' || array_to_string(tags, ' ')));
$$;

create table if not exists public.workspace_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id uuid not null,
  folder_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 120000),
  kind text not null default 'NOTE' check (kind in ('NOTE', 'IDEA', 'WORK_LOG', 'MEETING', 'KNOWLEDGE', 'ACHIEVEMENT', 'PLAN')),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_document tsvector generated always as (public.workspace_search_vector(title, body, tags)) stored,
  foreign key (user_id, space_id) references public.workspace_spaces (user_id, id) on delete no action,
  foreign key (user_id, space_id, folder_id)
    references public.workspace_folders (user_id, space_id, id) on delete set null (folder_id)
);

create index if not exists workspace_notes_scope_idx
  on public.workspace_notes (user_id, space_id, folder_id, is_archived, updated_at desc);
create index if not exists workspace_notes_search_idx on public.workspace_notes using gin (search_document);

create table if not exists public.workspace_career (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('JOB', 'SKILL', 'ACHIEVEMENT', 'SALARY', 'REVIEW')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  organization text check (char_length(organization) <= 160),
  start_on date check (start_on between date '1900-01-01' and date '9999-12-31'),
  end_on date check (end_on between date '1900-01-01' and date '9999-12-31'),
  amount bigint check (amount between 1 and 999999999999),
  score integer check (score between 1 and 5),
  details text not null default '' check (char_length(details) <= 12000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_on is null or (start_on is not null and end_on >= start_on)),
  check (kind <> 'SALARY' or (amount is not null and start_on is not null)),
  check (kind = 'SALARY' or amount is null),
  check (kind in ('SKILL', 'REVIEW') or score is null)
);

create index if not exists workspace_career_scope_idx
  on public.workspace_career (user_id, kind, start_on desc, created_at desc);

drop trigger if exists workspace_notes_updated_at on public.workspace_notes;
create trigger workspace_notes_updated_at before update on public.workspace_notes for each row execute function public.handle_updated_at();
drop trigger if exists workspace_career_updated_at on public.workspace_career;
create trigger workspace_career_updated_at before update on public.workspace_career for each row execute function public.handle_updated_at();

do $$
declare
  table_name text;
begin
  foreach table_name in array array['workspace_setup', 'workspace_spaces', 'workspace_folders', 'workspace_notes', 'workspace_career']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert on public.%I to authenticated', table_name);
    if table_name <> 'workspace_setup' then
      execute format('grant update, delete on public.%I to authenticated', table_name);
    end if;
    execute format('drop policy if exists workspace_owner on public.%I', table_name);
    execute format('create policy workspace_owner on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
  end loop;
end;
$$;

create or replace function public.workspace_seed_spaces()
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then return; end if;
  insert into public.workspace_setup (user_id) values (owner_id) on conflict do nothing;
  if found then
    insert into public.workspace_spaces (user_id, name)
    select owner_id, name from (values ('Cá nhân'), ('Công việc'), ('Sự nghiệp'), ('Dự án')) as seeds(name)
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.workspace_find_notes(
  p_query text default '', p_space uuid default null, p_folder uuid default null,
  p_kind text default null, p_tag text default null, p_archived boolean default false,
  p_sort text default 'updated', p_offset integer default 0, p_limit integer default 31
)
returns table (
  id uuid, space_id uuid, folder_id uuid, title text, kind text, tags text[],
  is_pinned boolean, is_archived boolean, updated_at timestamptz, snippet text
)
language sql stable security invoker set search_path = ''
as $$
  select n.id, n.space_id, n.folder_id, n.title, n.kind, n.tags,
         n.is_pinned, n.is_archived, n.updated_at, left(n.body, 180)
  from public.workspace_notes n
  where n.user_id = (select auth.uid())
    and n.is_archived = p_archived
    and (p_space is null or n.space_id = p_space)
    and (p_folder is null or n.folder_id = p_folder)
    and (p_kind is null or n.kind = p_kind)
    and (p_tag is null or exists (select 1 from unnest(n.tags) as t(value) where public.workspace_fold(t.value) = public.workspace_fold(p_tag)))
    and (btrim(p_query) = '' or n.search_document @@ plainto_tsquery('pg_catalog.simple', public.workspace_fold(p_query)))
  order by n.is_pinned desc,
           case when p_sort = 'title' then public.workspace_fold(n.title) end,
           case when p_sort = 'created' then n.created_at end desc,
           n.updated_at desc, n.id
  offset greatest(0, p_offset)
  limit least(101, greatest(1, p_limit));
$$;

revoke execute on function public.workspace_seed_spaces() from public, anon;
revoke execute on function public.workspace_find_notes(text, uuid, uuid, text, text, boolean, text, integer, integer) from public, anon;
grant execute on function public.workspace_seed_spaces() to authenticated;
grant execute on function public.workspace_find_notes(text, uuid, uuid, text, text, boolean, text, integer, integer) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-images', 'workspace-images', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists workspace_images_read on storage.objects;
create policy workspace_images_read on storage.objects for select to authenticated
  using (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists workspace_images_upload on storage.objects;
create policy workspace_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists workspace_images_remove on storage.objects;
create policy workspace_images_remove on storage.objects for delete to authenticated
  using (bucket_id = 'workspace-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;

-- ============================================================
-- END
```
