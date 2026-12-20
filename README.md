# HomeBase — Trung Tâm Cuộc Sống

Ứng dụng cá nhân (Personal Life OS) cho người Việt: tủ sách số cùng các tiện ích đời sống hằng ngày. Dữ liệu và xác thực chạy trên Supabase.

## Module hiện có

| Module | Route | Mô tả |
|---|---|---|
| Hôm nay | `/app/today` | Trang chủ: việc quá hạn/đến hạn (một chạm để xong, hoãn, hoàn tác), thói quen, sách đang đọc (+10/+30 trang), ngày sắp tới, thời tiết một dòng. `/app/dashboard` chuyển về đây |
| Thư viện sách | `/app/library`, `/app/library/[id]` | Sách theo trạng thái (OWNED, READING, READ, WISHLIST, DROPPED), tiến độ đọc, ghi chú, ảnh bìa; thêm sách bằng nút trong trang |
| Bảo trì cuộc sống | `/app/maintenance` | Hạng mục bảo trì định kỳ theo ngày hoặc odo, lịch sử thực hiện, cảnh báo quá hạn / sắp đến hạn |
| Nhịp sống | `/app/rhythm` | Thói quen hằng ngày, heatmap kiểu GitHub |
| Giải trí & Văn hoá | `/app/entertainment` | Phim, anime, game, podcast và đánh giá |
| Ngày quan trọng | `/app/dates` | Sinh nhật, kỷ niệm, hỗ trợ lịch âm; nhắc trước N ngày |
| Tiền cá nhân | `/app/money` | Ghi thu chi bằng VND theo ngày, xem tổng tháng, tuỳ chỉnh màu RGB và biểu tượng danh mục |
| Cài đặt | `/app/settings` | Hồ sơ, giao diện, bật thông báo đẩy |

Ô lệnh `⌘K` (hoặc nút `+` trên mobile): tìm đa module, `+20` ghi trang cho sách đang đọc, `xong cắt tóc` đánh dấu việc đã làm, dán ISBN để tra cứu, "Thêm sách mới".

Thông báo: chuông trong app và web push. Cron hằng ngày (`vercel.json`, 01:00 UTC = 08:00 giờ VN) gửi một thông báo tổng hợp (bảo trì, ngày quan trọng, thói quen chưa check-in) dẫn tới trang Hôm nay.

## Dùng trên iPhone

Thiết kế ưu tiên iPhone. Mở trang bằng Safari, chọn Chia sẻ → **Thêm vào Màn hình chính**, rồi đăng nhập trong app đó (phiên Safari và phiên app là riêng). Thông báo đẩy và số trên biểu tượng chỉ hoạt động khi đã cài vào Màn hình chính (iOS 16.4 trở lên) và đã bật thông báo trong Cài đặt. Nút `+` ở thanh dưới mở bảng Thêm nhanh; kéo xuống ở đầu trang để làm mới; vuốt hàng việc sang phải để xong, sang trái để hoãn 1 ngày.

## Công nghệ

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS v4, bề mặt đặc "quiet UI", light/dark; font Be Vietnam Pro / Inter
- Supabase (Auth, PostgreSQL, Storage, RLS)
- TanStack Query v5, React Hook Form + Zod, Sonner, Lucide

## Cài đặt

```bash
npm install
npm run dev
npm test      # test logic thuần trong src/lib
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

Với cơ sở dữ liệu đang dùng, có thể chạy riêng phần **25. TIỀN CÁ NHÂN** trong [`db.md`](./db.md) để bật sổ thu chi.

Để bật tạo danh mục riêng cho việc định kỳ trên cơ sở dữ liệu đang dùng, chạy riêng phần **26. DANH MỤC RIÊNG CHO VIỆC ĐỊNH KỲ** trong [`db.md`](./db.md).

Kiểm tra production: `npm run build`.

## Cấu trúc

```
src/
├── app/
│   ├── login/                 # Đăng nhập
│   ├── app/                   # Khu vực cần đăng nhập (today, library, maintenance, rhythm, entertainment, dates, settings)
│   └── api/                   # morning (bản tin), cron/maintenance-reminders, push/*
├── components/                # books, maintenance, rhythm, morning, dates, entertainment, layout, ui, common
├── config/nav.ts              # Nguồn duy nhất cho điều hướng (sidebar, mobile, ô lệnh)
├── contexts/                  # AuthProvider, ThemeProvider
├── hooks/                     # React Query hooks theo module, useQuickActions (thao tác một chạm + hoàn tác)
├── services/                  # Truy vấn Supabase
├── lib/                       # Logic thuần: maintenance, rhythm, lunar, supabase clients
├── types/database.ts
└── proxy.ts                   # Session middleware (Next.js 16)
```

Ghi chú: hiện chưa có trang đăng ký; tài khoản được tạo trực tiếp trên Supabase.

## Giấy phép

MIT.
