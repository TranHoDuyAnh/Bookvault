# Thể hình — nhiều lần cân trong ngày

Thêm giờ ghi nhận để lưu nhiều lần cân trong một ngày. Các lần cân cũ giữ nguyên ngày đã ghi.

**Yêu cầu trước khi chạy**

[09 — Thể hình](./09-fitness.md). Nếu đã có bảng số đo cơ thể, chạy file này để bổ sung tính năng.

Sao chép khối SQL dưới đây vào Supabase SQL Editor. [Thứ tự cài đặt](../db.md)

```sql
-- ============================================================
-- 23. MULTIPLE WEIGHT READINGS PER DAY
-- Existing installs can run this section alone in Supabase SQL Editor.
-- Legacy rows keep their original dates and have no known measurement time.
-- ============================================================

begin;

alter table public.body_metrics
  add column if not exists measured_at timestamptz;

alter table public.body_metrics
  drop constraint if exists body_metrics_user_id_metric_date_key;

commit;

```
