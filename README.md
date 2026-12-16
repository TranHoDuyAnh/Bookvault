# HomeBase — Trung Tâm Cuộc Sống

Ứng dụng cá nhân (Personal Life OS) cho người Việt: tủ sách số cùng các tiện ích đời sống hằng ngày. Dữ liệu và xác thực chạy trên Supabase.

## Module hiện có

| Module | Route | Mô tả |
|---|---|---|
| Tổng quan | `/app/dashboard` | Bản tin buổi sáng: thời tiết, trích dẫn, thói quen, đang đọc, ngày sắp tới, giá vàng/xăng, vision board, bảo trì cần chú ý |
| Thư viện sách | `/app/library`, `/app/library/[id]` | Sách theo trạng thái (OWNED, READING, READ, WISHLIST, DROPPED), tiến độ đọc, ghi chú, ảnh bìa; tra cứu nhanh bằng `⌘K` (tên, tác giả, ISBN) |
| Bảo trì cuộc sống | `/app/maintenance` | Hạng mục bảo trì định kỳ theo ngày hoặc odo, lịch sử thực hiện, cảnh báo quá hạn / sắp đến hạn |
| Nhịp sống | `/app/rhythm` | Thói quen hằng ngày, heatmap kiểu GitHub |
| Giải trí & Văn hoá | `/app/entertainment` | Phim, anime, game, podcast và đánh giá |
| Ngày quan trọng | `/app/dates` | Sinh nhật, kỷ niệm, hỗ trợ lịch âm; nhắc trước N ngày |
| Cài đặt | `/app/settings` | Hồ sơ, giao diện, bật thông báo đẩy |

Thông báo: chuông trong app và web push. Cron hằng ngày (`vercel.json`, 01:00 UTC = 08:00 giờ VN) gửi nhắc bảo trì và ngày quan trọng.

## Công nghệ

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS v4, giao diện kính mờ (liquid glass), light/dark; font Be Vietnam Pro / Inter
- Supabase (Auth, PostgreSQL, Storage, RLS)
- TanStack Query v5, React Hook Form + Zod, Sonner, Lucide

## Cài đặt

```bash
npm install
npm run dev
```

Biến môi trường (`.env.local`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Chỉ cần cho cron và web push
SUPABASE_SERVICE_ROLE_KEY=...
CRON_SECRET=...            # bắt buộc: cron trả lỗi nếu thiếu
```

Ngoài ra cần cấu hình khóa VAPID cho web push (xem `src/lib/pushServer.ts`).

Khởi tạo cơ sở dữ liệu: chạy toàn bộ [`db.md`](./db.md) trong SQL Editor của Supabase.

Kiểm tra production: `npm run build`.

## Cấu trúc

```
src/
├── app/
│   ├── login/                 # Đăng nhập
│   ├── app/                   # Khu vực cần đăng nhập (dashboard, library, maintenance, rhythm, entertainment, dates, settings)
│   └── api/                   # morning (bản tin), cron/maintenance-reminders, push/*
├── components/                # books, maintenance, rhythm, morning, dates, entertainment, layout, ui, common
├── hooks/                     # React Query hooks theo module
├── services/                  # Truy vấn Supabase
├── lib/                       # Logic thuần: maintenance, rhythm, lunar, supabase clients
├── types/database.ts
└── proxy.ts                   # Session middleware (Next.js 16)
```

Ghi chú: hiện chưa có trang đăng ký; tài khoản được tạo trực tiếp trên Supabase.

## Giấy phép

MIT.
