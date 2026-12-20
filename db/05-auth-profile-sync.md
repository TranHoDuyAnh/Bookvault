# Đồng bộ hồ sơ từ Auth

Đồng bộ tên và ảnh đại diện từ metadata của Supabase Auth vào hồ sơ.

**Yêu cầu trước khi chạy**

[03 — Trigger và RLS](./03-library-triggers-rls.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 28. AUTH USER PROFILE SYNC
-- ============================================================
-- Optional helper function for updating profile from metadata.
-- ============================================================

create or replace function public.sync_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin

  update public.profiles

  set

    display_name = coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      display_name
    ),

    avatar_url = coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      avatar_url
    ),

    updated_at = now()

  where id = new.id;

  return new;

end;
$$;


drop trigger if exists on_auth_user_updated
on auth.users;

create trigger on_auth_user_updated

after update
on auth.users

for each row

execute function public.sync_profile_from_auth();


```
