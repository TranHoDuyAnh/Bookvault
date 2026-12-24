# HomeBase — Trung Tâm Cuộc Sống

HomeBase là ứng dụng cá nhân cho người Việt, tập trung lịch việc, thói quen, tập luyện, đọc sách và thu chi. Ứng dụng dùng Supabase cho đăng nhập, dữ liệu và lưu trữ ảnh.

## Module hiện có

| Module | Route | Chức năng |
|---|---|---|
| Hôm nay | `/app/today` | Xem việc đến hạn, ngày quan trọng sắp tới và thời tiết TP.HCM. Đánh dấu xong, hoãn hoặc hoàn tác ngay tại trang. Chọn ưu tiên cho lịch tập, thói quen và sách đang đọc trong **Nhịp cá nhân**. |
| Tổng kết tuần | `/app/week` | Chi tiêu, việc đã làm và đang trễ, buổi tập, thói quen và sách của tuần này hoặc tuần trước. Số ngày đọc lấy từ thói quen có chữ “đọc” trong Nhịp sống; số trang là trang đang đọc tới. Chủ nhật và thứ Hai có lối tắt ở trang Hôm nay. |
| Việc hôm nay | `/app/today` | Gõ việc làm một lần rồi tick khi xong; việc chưa xong chuyển sang ngày sau. [SQL](./db/28-todos.md) |
| Thực đơn & Đi chợ | `/app/meals` | Lưu món, lên thực đơn theo tuần và tick danh sách nguyên liệu tự gộp trên iPhone. [SQL](./db/31-meal-planner.sql) |
| Việc | `/app/maintenance` | Thêm việc lặp từ ngày hoàn thành hoặc theo lịch cố định, có thể kết hợp mốc km. Dùng mẫu, hoãn, tạm ngưng, xem lịch sử và lọc theo danh mục. |
| Ngày quan trọng | `/app/dates` | Lịch tháng và danh sách sự kiện một lần hoặc hằng năm theo dương lịch hay âm lịch Việt Nam. Có thể bật hoặc tắt nhắc cho từng sự kiện. |
| Nhịp sống | `/app/rhythm` | Lên lịch thói quen, check-in, ghi nhật ký và xem tiến độ tuần hoặc lịch hoạt động dạng heatmap. |
| Thể hình | `/app/fitness`, `/app/fitness/session/[id]` | Lên lịch theo mẫu buổi tập, ghi số set, reps, mức tạ hoặc thời gian, dùng bộ đếm nghỉ và xem lịch sử. Ghi nhiều lần cân trong ngày và xem xu hướng cân nặng. |
| Tủ sách | `/app/library`, `/app/library/[id]` | Tra cứu sách đã lưu theo tên, tác giả hoặc ISBN. Theo dõi kệ sách, trạng thái, số trang, ghi chú và ảnh bìa. |
| Giải trí | `/app/entertainment` | Lưu phim, series, anime, game, podcast và tài liệu. Theo dõi trạng thái, chấm điểm, viết nhận xét và lọc thư viện. |
| Thu chi | `/app/money` | Ghi giao dịch bằng VND, xem số dư và theo dõi khoản nợ cùng quỹ trả nợ ở tab riêng. |
| Muốn mua | `/app/wishlist` | Lưu món, theo dõi giá và tiền để dành, xem trước tác động của việc mua lên dòng tiền và mục tiêu thoát nợ. |
| Cài đặt | `/app/settings` | Sửa tên hiển thị, chọn chủ đề hoặc chỉnh màu nền và màu nhấn, đổi hai lối tắt trên iPhone, thu gọn thanh bên và quản lý thông báo theo thiết bị. |

Các đường dẫn `/`, `/app` và `/app/dashboard` chuyển về `/app/today`.

### Thêm việc và danh mục riêng

- Chọn **Thêm việc**, nhập tên rồi lưu. Mặc định hạn đầu tiên là hôm nay và việc lặp mỗi 30 ngày kể từ ngày làm xong. Với việc **Rửa xe**, bạn có thể đổi thành mỗi 14 ngày.
- Mở **Tùy chọn** để đặt hạn đầu tiên, mốc nhắc trước hoặc cách tính chu kỳ. Ô số km xuất hiện khi chọn **Theo ngày hoặc số km**.
- Để gom các việc liên quan, vào **Tùy chọn → Tạo danh mục mới**, nhập tên như **Xe cộ** và tạo. Form tự chọn danh mục vừa tạo. Mở **Sửa việc** để gán danh mục cho việc đã có, rồi dùng bộ lọc **Danh mục việc**. [SQL cho danh mục riêng](./db/13-maintenance-categories.md)

### Thao tác nhanh

- **⌘K** hoặc **Ctrl+K** mở ô lệnh để tìm sách, việc, ngày quan trọng, mục giải trí và chuyển trang. Nhập `+20` để ghi 20 trang cho sách đang đọc gần đây nhất, `xong cắt tóc` để ghi nhận việc hoặc ISBN để mở tra cứu sách.
- Nút **+** mở **Thêm nhanh** để đánh dấu xong việc, ghi số trang, check-in thói quen hoặc mở form thêm mới, chẳng hạn ghi cân nặng và thu chi.
- Trên màn hình cảm ứng, kéo xuống ở đầu trang để làm mới. Trong danh sách việc ở **Hôm nay**, vuốt sang phải để ghi nhận hoặc vuốt sang trái để hoãn một ngày khi việc cho phép hoãn.

### Thực đơn & Đi chợ

Chạy [SQL 31](./db/31-meal-planner.sql) trong Supabase SQL Editor. Trong **Thực đơn & Đi chợ**, bấm dấu **+** cạnh ngày muốn nấu rồi chạm món đã lưu để thêm. Với món mới, nhập nguyên liệu cho một lần nấu và bấm **Lưu và thêm món**. Mỗi lần thêm sẽ tính thêm lượng nguyên liệu của món.

Trên iPhone, mở **Tất cả → Thực đơn & Đi chợ** để thấy danh sách của tuần đang chọn. Nguyên liệu được tự chia theo tên vào các nhóm **Rau củ**, **Thịt cá**, **Gia vị** và **Khác**. Chạm cả dòng để tick hoặc bỏ tick, và dùng **Ẩn đã mua** nếu muốn chỉ xem đồ còn thiếu. Có thể ghim **Đi chợ** vào thanh điều hướng trong Cài đặt. Danh sách tự cộng nguyên liệu cùng tên và đơn vị, kể cả g với kg và ml với lít. Nếu số lượng thay đổi sau khi sửa thực đơn, nguyên liệu đó sẽ quay về danh sách cần mua. Việc tick đồng bộ theo tài khoản khi có mạng.

### Thu chi

Ghi, sửa và xem giao dịch thu chi theo tháng. **Tổng tiền còn lại** là tổng thu trừ tổng chi trong toàn bộ sổ đến hôm nay. Chạm **Đã chi hôm nay** để lọc sổ theo khoản chi trong ngày. Trên iPhone, **Thu chi** nằm trong thanh điều hướng mặc định cạnh **Tủ sách** và **Hôm nay**. [Thiết lập Supabase](./db/12-money.md)

Tab **Nợ** gom dư nợ thẻ tín dụng và các khoản vay với một quỹ trả nợ chung. Nhập số tiền bạn để dành trong quỹ, rồi chọn **Trừ tiền từ quỹ trả nợ** khi ghi khoản đã trả bằng tiền đó. Các thao tác trong tab chỉ cập nhật khoản nợ và quỹ. Với khoản trả góp, nhập số kỳ và ngày đến hạn đầu tiên. App chia đều số tiền theo tháng và tính tiền đã trả từ kỳ sớm nhất. **Trả nợ theo kỳ lương** mặc định dùng kỳ thanh toán thẻ từ ngày 20 tới ngày 5 tháng sau và lương ngày 5. Chọn hạn kỳ sao kê khi nhập nợ thẻ, hoặc ghi ngày đến hạn riêng. App tính mức góp đều tối thiểu mỗi kỳ lương và ngày dự kiến quỹ đủ để tất toán theo dư nợ đã ghi. App báo nếu có hạn thiếu tiền trước kỳ lương tới. [Thiết lập tab Nợ](./db.md#tab-nợ)

Tab **Ngân sách** dùng kỳ lương từ ngày 5 đến hết ngày 4 tháng sau. Mẫu 01–03/2027 chia 7.400.000 ₫ vào bốn quỹ Trả nợ, Sinh hoạt, Dự phòng và Tiết kiệm. Chọn **Thêm quỹ** để lưu một quỹ mới và dùng quỹ đó trong form ghi chi. Mẫu tuần mở thứ Hai với 880.000 ₫ Sinh hoạt và 100.000 ₫ Dự phòng. Chọn **Sửa ngân sách tuần** để thêm, sửa hoặc xóa hạn mức của tuần đang xem. Hạng mục Sinh hoạt dùng danh mục chi đang hoạt động trong Thu chi. Khoản chi có nhãn cập nhật quỹ theo ngày giao dịch, kể cả tuần có ngày 5 nằm giữa. [Thiết lập Supabase](./db.md#tab-ngân-sách)

Dùng công tắc **Hiển thị ngân sách tuần** để bật hoặc tắt toàn bộ phần theo tuần. Tùy chọn lưu theo tài khoản. Hạn mức đã lưu vẫn có khi bật lại. Xóa quỹ sẽ gỡ quỹ khỏi ngân sách đang dùng và nhãn khi ghi chi mới. Mục **Quỹ đã xóa** giữ lịch sử và có nút khôi phục.

### Giao diện

Trong **Cài đặt → Giao diện**, chọn chế độ Sáng, Tối hoặc Hệ thống rồi chọn chủ đề màu. Có thể chỉnh màu nền và màu nhấn bằng bảng màu, mã HEX hoặc RGB. Màu tùy chỉnh lưu riêng cho chế độ Sáng và Tối trong trình duyệt.

Màn **Hôm nay** ưu tiên **Lịch**, **Việc hôm nay** và **Đi chợ**. Trên iPhone, bấm **Xem thêm** để mở các phần còn lại. Dùng nút **Tùy chỉnh Hôm nay** ở đầu trang để đổi ba vị trí. Tùy chọn bố cục lưu theo tài khoản trong từng trình duyệt, nên iPhone và MacBook có thể dùng thứ tự khác nhau.

## Cài đặt và chạy cục bộ

Dùng Node.js 24, npm và một dự án Supabase.

1. Với dự án Supabase mới, mở [mục lục schema](./db.md) và chạy SQL của từng mục từ **01** đến **14** bằng **SQL Editor**. Tạo tài khoản email/mật khẩu trong **Authentication → Users** sau khi đã thiết lập schema và trigger hồ sơ.
2. Sao chép [.env.example](./.env.example) thành `.env.local`, rồi điền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Cài phụ thuộc và chạy ứng dụng.

```bash
npm ci
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) và đăng nhập bằng tài khoản đã tạo.

### Cập nhật Supabase đang dùng

Chạy file của tính năng cần bổ sung và các phần phụ thuộc chưa cài. Ví dụ, nếu đã có Thể hình và chỉ cần lưu nhiều lần cân mỗi ngày, chạy file **10**. [Mục lục schema và phụ thuộc](./db.md)

Màn **Giải trí** cần bảng `public.media_entries`. Script SQL tạo bảng này hiện chưa có trong repo, nên cài đặt mới cần bổ sung schema tương ứng để dùng màn này. Các trường ứng dụng sử dụng được khai báo trong kiểu `MediaEntry`. [Kiểu dữ liệu](./src/types/database.ts) · [Truy vấn Giải trí](./src/services/entertainment.ts)

## PWA và thông báo

### Google Calendar

**Cài đặt → Google Calendar** kết nối lịch chính của một tài khoản Google với tài khoản HomeBase. **Hôm nay** có lịch tháng và danh sách sự kiện theo ngày, hiển thị theo giờ Việt Nam. Kết nối dùng chung giữa các thiết bị đăng nhập cùng tài khoản HomeBase. Trên iPhone, nếu thao tác kết nối từ biểu tượng màn hình chính hết phiên, hãy thực hiện bước cấp quyền trong Safari rồi mở lại app.

1. Chạy [SQL 30](./db/30-google-calendar.sql) trong Supabase SQL Editor.
2. Trong Google Cloud, bật **Google Calendar API**, cấu hình **Google Auth Platform** và tạo OAuth client loại **Web application**. Thêm URI `https://ten-mien-homebase/api/google-calendar/callback` vào **Authorized redirect URIs**. Khi phát triển cục bộ, thêm `http://localhost:3000/api/google-calendar/callback`. Nếu External đang ở chế độ Testing, thêm tài khoản Google vào **Test users**. Quyền thử nghiệm sẽ hết hạn sau 7 ngày. [Thiết lập OAuth cho ứng dụng web](https://developers.google.com/identity/protocols/oauth2/web-server) · [Google Auth Platform Audience](https://support.google.com/cloud/answer/15549945)
3. Đặt `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI` và `GOOGLE_CALENDAR_TOKEN_KEY` trên máy chủ. Dùng đúng URI đã đăng ký và mở HomeBase ở cùng tên miền đó. Tạo khóa mã hóa bằng `openssl rand -hex 32` và giữ khóa ổn định giữa các lần triển khai. Máy chủ cũng cần `SUPABASE_SERVICE_ROLE_KEY`.
4. Triển khai lại HomeBase rồi mở **Cài đặt → Google Calendar → Kết nối Google Calendar**. App dùng quyền đọc sự kiện `calendar.events.owned.readonly`.

Nếu máy chủ đã có cặp `AUTH_GOOGLE_ID` và `AUTH_GOOGLE_SECRET`, có thể dùng lại OAuth client đó. Đăng ký thêm URI callback của Calendar rồi để trống cả hai biến `GOOGLE_CALENDAR_CLIENT_ID` và `GOOGLE_CALENDAR_CLIENT_SECRET`.

**Ngắt kết nối** xóa thông tin kết nối trên HomeBase. Để thu hồi quyền cấp cho ứng dụng ở Google, mở [Kết nối với bên thứ ba trong Tài khoản Google](https://myaccount.google.com/connections).

### Cài đặt PWA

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
