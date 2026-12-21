# HomeBase — Trung Tâm Cuộc Sống

HomeBase là ứng dụng cá nhân cho người Việt, tập trung lịch việc, thói quen, tập luyện, đọc sách và thu chi. Ứng dụng dùng Supabase cho đăng nhập, dữ liệu và lưu trữ ảnh.

## Module hiện có

| Module | Route | Chức năng |
|---|---|---|
| Hôm nay | `/app/today` | Xem việc đến hạn, ngày quan trọng sắp tới và thời tiết TP.HCM. Đánh dấu xong, hoãn hoặc hoàn tác ngay tại trang. Chọn ưu tiên cho lịch tập, thói quen và sách đang đọc trong **Nhịp cá nhân**. |
| Việc | `/app/maintenance` | Thêm việc lặp từ ngày hoàn thành hoặc theo lịch cố định, có thể kết hợp mốc km. Dùng mẫu, hoãn, tạm ngưng, xem lịch sử và lọc theo danh mục. |
| Ngày quan trọng | `/app/dates` | Lịch tháng và danh sách sự kiện một lần hoặc hằng năm theo dương lịch hay âm lịch Việt Nam. Có thể bật hoặc tắt nhắc cho từng sự kiện. |
| Nhịp sống | `/app/rhythm` | Lên lịch thói quen, check-in, ghi nhật ký và xem tiến độ tuần hoặc lịch hoạt động dạng heatmap. |
| Thể hình | `/app/fitness`, `/app/fitness/session/[id]` | Lên lịch theo mẫu buổi tập, ghi số set, reps, mức tạ hoặc thời gian, dùng bộ đếm nghỉ và xem lịch sử. Ghi nhiều lần cân trong ngày và xem xu hướng cân nặng. |
| Tủ sách | `/app/library`, `/app/library/[id]` | Tra cứu sách đã lưu theo tên, tác giả hoặc ISBN. Theo dõi kệ sách, trạng thái, số trang, ghi chú và ảnh bìa. |
| Giải trí & Văn hoá | `/app/entertainment` | Lưu phim, series, anime, game, podcast và tài liệu. Theo dõi trạng thái, chấm điểm, viết nhận xét và lọc thư viện. |
| Tiền cá nhân | `/app/money` | Ghi thu chi bằng VND. Tab **Kế hoạch** chia lương theo quỹ, theo dõi nợ, quản lý ngân sách và lịch định kỳ, dự báo số dư từng ngày. |
| Muốn mua | `/app/wishlist` | Lưu món, theo dõi giá và tiền để dành, xem trước tác động của việc mua lên dòng tiền và mục tiêu thoát nợ. |
| Không gian cá nhân | `/app/workspace` | Quản lý ghi chú Markdown, thư mục, tag, mẫu báo cáo và hồ sơ sự nghiệp. Tìm theo tiêu đề, nội dung hoặc tag. |
| Cài đặt | `/app/settings` | Sửa tên hiển thị, chọn giao diện sáng/tối/theo hệ thống, đổi hai lối tắt trên iPhone, thu gọn thanh bên và quản lý thông báo theo thiết bị. |

Các đường dẫn `/`, `/app` và `/app/dashboard` chuyển về `/app/today`.

### Thêm việc và danh mục riêng

- Chọn **Thêm việc**, nhập tên rồi lưu. Mặc định hạn đầu tiên là hôm nay và việc lặp mỗi 30 ngày kể từ ngày làm xong. Với việc **Rửa xe**, bạn có thể đổi thành mỗi 14 ngày.
- Mở **Tùy chọn** để đặt hạn đầu tiên, mốc nhắc trước hoặc cách tính chu kỳ. Ô số km xuất hiện khi chọn **Theo ngày hoặc số km**.
- Để gom các việc liên quan, vào **Tùy chọn → Tạo danh mục mới**, nhập tên như **Xe cộ** và tạo. Form tự chọn danh mục vừa tạo. Mở **Sửa việc** để gán danh mục cho việc đã có, rồi dùng bộ lọc **Danh mục việc**. [SQL cho danh mục riêng](./db/13-maintenance-categories.md)

### Thao tác nhanh

- **⌘K** hoặc **Ctrl+K** mở ô lệnh để tìm sách, việc, ngày quan trọng, mục giải trí, ghi chú và chuyển trang. Nhập `+20` để ghi 20 trang cho sách đang đọc gần đây nhất, `xong cắt tóc` để ghi nhận việc hoặc ISBN để mở tra cứu sách.
- Nút **+** mở **Thêm nhanh** để đánh dấu xong việc, ghi số trang, check-in thói quen hoặc mở form thêm mới, chẳng hạn ghi cân nặng và thu chi.
- Trên màn hình cảm ứng, kéo xuống ở đầu trang để làm mới. Trong danh sách việc ở **Hôm nay**, vuốt sang phải để ghi nhận hoặc vuốt sang trái để hoãn một ngày khi việc cho phép hoãn.

### Không gian cá nhân

- Lần đầu mở module, mỗi tài khoản có **Cá nhân**, **Công việc**, **Sự nghiệp** và **Dự án**. Bạn có thể tạo, đổi tên hoặc xóa không gian và thư mục. Khi xóa thư mục, ghi chú được chuyển về cấp không gian. Muốn xóa không gian, hãy chuyển hoặc xóa ghi chú bên trong trước.
- Chọn **Thêm ghi chú** để viết Markdown hoặc dùng mẫu có sẵn, gồm báo cáo công việc. Tab **Xem trước** hiển thị bảng, checklist, khối code và ảnh. Tag cách nhau bằng dấu phẩy. **Lọc và sắp xếp** hỗ trợ loại ghi chú, tag và thứ tự hiển thị. Ghi chú ghim luôn lên đầu danh sách.
- Ảnh PNG, JPEG, WebP hoặc GIF tối đa 8 MB được lưu trong bucket riêng tư `workspace-images` và xem qua liên kết có thời hạn. Ghi chú cũng hỗ trợ ảnh qua URL HTTPS. Module cần kết nối để đọc và lưu dữ liệu.
- Tab **Sự nghiệp** quản lý hồ sơ công việc, kỹ năng, thành tích, lương tháng bằng VND và đánh giá hiệu suất.

### Kế hoạch tài chính

- Trong **Tiền cá nhân → Kế hoạch**, thêm quỹ rồi chọn **Phân bổ lương**. Bạn có thể chọn khoản thu đã ghi trong tháng đang xem hoặc ghi khoản lương mới. Các quỹ hiển thị tiền đã phân bổ trong tháng.
- Thêm khoản nợ bằng dư gốc tại ngày chốt, ngày trả kỳ đầu và mức trả hằng tháng. Khi ghi lần trả, nhập riêng tiền gốc và lãi/phí thực trả để app cập nhật dư nợ và tạo giao dịch chi. Bạn có thể hoàn tác trong **Lịch sử trả nợ**.
- Hạn mặc định là **30/04/2027** và có thể chỉnh. Dự báo dùng lịch trả hằng tháng, lãi/phí ước tính do bạn nhập và giả định trả bù mức tối thiểu đã quá hạn vào hôm nay. Nhập `0` cho khoản vay không có lãi/phí hoặc để trống khi chưa biết. Bạn có thể đặt ngân sách trả nợ mỗi tháng để kiểm tra khả năng đáp ứng kế hoạch. [SQL cho Kế hoạch tài chính](./db/16-financial-planner.md)
- Trong **Ngân sách và dòng tiền**, đặt hạn mức ngày, tuần hoặc tháng cho mọi khoản chi hoặc từng danh mục. Mỗi hạn mức dùng giao dịch đã ghi trong kỳ tương ứng.
- Thêm lịch chi định kỳ hoặc lịch thu như ngày nhận lương. Khi một kỳ đã thực hiện, ghi giao dịch mới hoặc ghép với giao dịch đã có để dự báo dùng số thực tế. Nhập số dư **đầu ngày** tại một ngày đối chiếu để xem số dư cuối ngày và mốc thiếu tiền trong 30, 60 hoặc 90 ngày tới. [SQL cho Ngân sách và dòng tiền](./db/17-financial-cashflow.md)
- Trong chi tiết món **Muốn mua**, chọn **Thử mua** để so sánh chưa mua, mua hôm nay và dời ngày mua. Quỹ cho biết phần lương đã chia trong tháng. Chọn **Phần dành trả nợ** hoặc bật **Giữ trước tiền mua từ ngân sách trả nợ** nếu khoản mua dùng phần tiền đó. Ngày thiếu tiền giả định giữ lịch trả nợ, còn ngày hết nợ tính theo số tiền còn có thể trả. Phép thử chỉ dùng dữ liệu kế hoạch hiện có và không ghi giao dịch.

## Cài đặt và chạy cục bộ

Dùng Node.js 24, npm và một dự án Supabase.

1. Với dự án Supabase mới, mở [mục lục schema](./db.md) và chạy SQL của từng mục từ **01** đến **17** bằng **SQL Editor**. Tạo tài khoản email/mật khẩu trong **Authentication → Users** sau khi đã thiết lập schema và trigger hồ sơ.
2. Sao chép [.env.example](./.env.example) thành `.env.local`, rồi điền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Cài phụ thuộc và chạy ứng dụng.

```bash
npm ci
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) và đăng nhập bằng tài khoản đã tạo.

### Cập nhật Supabase đang dùng

Chạy file của tính năng cần bổ sung và các phần phụ thuộc chưa cài. Ví dụ, nếu đã có Thể hình và chỉ cần lưu nhiều lần cân mỗi ngày, chạy file **10**. [Mục lục schema và phụ thuộc](./db.md)

Màn **Giải trí & Văn hoá** cần bảng `public.media_entries`. Script SQL tạo bảng này hiện chưa có trong repo, nên cài đặt mới cần bổ sung schema tương ứng để dùng màn này. Các trường ứng dụng sử dụng được khai báo trong kiểu `MediaEntry`. [Kiểu dữ liệu](./src/types/database.ts) · [Truy vấn Giải trí](./src/services/entertainment.ts)

## PWA và thông báo

- Trên **iPhone**, trong Safari chọn **Chia sẻ → Thêm vào MH chính**, bật **Mở dưới dạng ứng dụng web** nếu có tùy chọn đó, rồi mở HomeBase từ màn hình chính và đăng nhập. Để nhận thông báo trên iOS 16.4 trở lên, vào **Cài đặt → Thông báo** và bật cho thiết bị này.
- Trên **MacBook**, trong Safari chọn **Tệp → Thêm vào Dock** để mở HomeBase từ Dock.
- **Chuông trong app** hiển thị việc đến hạn và lời nhắc ngày quan trọng. **Web push** gửi một bản tổng hợp khi có việc cần chú ý, sự kiện đến mốc nhắc hoặc thói quen chưa check-in. Số trên biểu tượng app hiển thị số việc quá hạn hoặc đến hạn hôm nay trên thiết bị hỗ trợ.

### Cấu hình web push và cron

| Biến môi trường | Mục đích |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Cặp khóa VAPID cho đăng ký thiết bị và gửi web push. |
| `VAPID_SUBJECT` | Thông tin liên hệ người gửi, ví dụ `mailto:you@example.com`. |
| `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` | Khóa Supabase phía máy chủ để cron đọc dữ liệu cần gửi và bí mật xác thực yêu cầu cron. |

Đặt `VAPID_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` và `CRON_SECRET` trong môi trường máy chủ. Sau khi bật thông báo trên thiết bị, dùng chức năng gửi thông báo thử trong **Cài đặt** để kiểm tra.

[Vercel Cron](./vercel.json) gọi `GET /api/cron/maintenance-reminders` lúc **01:00 UTC (08:00 giờ Việt Nam)** mỗi ngày. Endpoint yêu cầu header `Authorization: Bearer <CRON_SECRET>`. Bản tin mở **Hôm nay**, hoặc mở **Ngày quan trọng** nếu toàn bộ nội dung là lời nhắc sự kiện. [Mã cron](./src/app/api/cron/maintenance-reminders/route.ts)

## Kiểm tra và cấu trúc

```bash
npm test       # Kiểm thử logic trong src/lib/__tests__
npm run lint   # Kiểm tra ESLint
npm run build  # Tạo bản build production
npm start      # Chạy bản build production
```

Ứng dụng dùng Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 và TanStack Query 5. Supabase cung cấp Auth, PostgreSQL, Storage và RLS. API `/api/morning` lấy thời tiết TP.HCM từ Open-Meteo.

```text
src/
├── app/          # Màn hình, API, manifest và icon PWA
├── components/   # Giao diện theo module và thành phần dùng chung
├── config/nav.ts # Danh mục route cho thanh bên, lối tắt và ô lệnh
├── contexts/     # Phiên đăng nhập và giao diện
├── hooks/        # Query, mutation và thao tác nhanh
├── lib/          # Logic nghiệp vụ, lịch Việt Nam, Supabase và web push
├── services/     # Truy vấn Supabase theo module
├── types/        # Kiểu dữ liệu
└── proxy.ts      # Đồng bộ phiên và chuyển hướng đăng nhập
public/sw.js      # Service worker cho thông báo đẩy
db.md             # Mục lục và thứ tự chạy SQL
db/               # Các khối SQL theo tính năng
vercel.json       # Lịch cron
```

## Giấy phép

MIT.
