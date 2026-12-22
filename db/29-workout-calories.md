# Calo của buổi tập

Thêm cột calo ước tính cho buổi tập. Bạn tự nhập con số trong form **Sửa buổi tập**.

**Yêu cầu trước khi chạy**

[09 — Thể hình](./09-fitness.md).

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
alter table public.workout_templates
  add column if not exists calories integer check (calories between 1 and 10000);
```
