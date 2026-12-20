# Nền tảng và hồ sơ

Bật extension, tạo kiểu dữ liệu dùng cho Tủ sách, hàm cập nhật thời gian và bảng hồ sơ.

**Yêu cầu trước khi chạy**

Dự án Supabase có sẵn schema `auth`.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- HOMEBASE
-- Supabase Database Schema
--
-- Features:
-- - Supabase Auth integration
-- - Profiles
-- - Books
-- - Personal library
-- - Book images
-- - RLS
-- - Private Storage
-- ============================================================


-- ============================================================
-- 1. EXTENSIONS
-- ============================================================

create extension if not exists "pgcrypto";


-- ============================================================
-- 2. ENUMS
-- ============================================================

do $$
begin

  if not exists (
    select 1
    from pg_type
    where typname = 'book_status'
  ) then

    create type public.book_status as enum (
      'WISHLIST',
      'OWNED',
      'READING',
      'READ',
      'DROPPED'
    );

  end if;


  if not exists (
    select 1
    from pg_type
    where typname = 'book_image_type'
  ) then

    create type public.book_image_type as enum (
      'COVER',
      'BACK_COVER',
      'SPINE',
      'ISBN',
      'OTHER'
    );

  end if;

end
$$;


-- ============================================================
-- 3. COMMON UPDATED_AT FUNCTION
-- ============================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin

  new.updated_at = now();

  return new;

end;
$$;


-- ============================================================
-- 4. PROFILES
-- ============================================================

create table if not exists public.profiles (

  id uuid primary key
    references auth.users(id)
    on delete cascade,

  display_name text,

  avatar_url text,

  created_at timestamptz
    not null
    default now(),

  updated_at timestamptz
    not null
    default now()

);


```
