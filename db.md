# Schema Supabase của HomeBase

Các khối SQL được chia theo tính năng trong thư mục [db/](./db/).

- **Cài mới** — Mở từng mục từ **01** đến **14** theo thứ tự bên dưới. Chạy SQL của từng mục trong Supabase SQL Editor trước khi chuyển sang mục tiếp theo. Chạy thêm [17-money-balance.sql](./db/17-money-balance.sql), [18-personal-debt.sql](./db/18-personal-debt.sql), [19-personal-debt-installments.sql](./db/19-personal-debt-installments.sql), [20-personal-debt-timing.sql](./db/20-personal-debt-timing.sql), [21-personal-budget.sql](./db/21-personal-budget.sql), [22-budget-funds-and-weeks.sql](./db/22-budget-funds-and-weeks.sql), [23-editable-budget-weeks.sql](./db/23-editable-budget-weeks.sql), [24-hide-budget-weeks-and-delete-funds.sql](./db/24-hide-budget-weeks-and-delete-funds.sql) và [27-budget-week-preference.sql](./db/27-budget-week-preference.sql) cho màn Thu chi. Tạo tài khoản trong **Authentication → Users** sau khi đã cài phần hồ sơ và trigger Auth.
- **Dự án đang dùng** — Chạy file của tính năng còn thiếu và những phần phụ thuộc chưa được cài. Nếu SQL đã chạy theo phiên bản tài liệu cũ, việc tách file không yêu cầu chạy lại.

## Nền tảng, Auth và Tủ sách

| Thứ tự | File | Nội dung |
|---|---|---|
| 01 | [Nền tảng và hồ sơ](./db/01-foundation.md) | Extension, enum, hàm dùng chung và bảng hồ sơ |
| 02 | [Tủ sách — bảng và chỉ mục](./db/02-library-tables.md) | Sách, ảnh bìa và tủ sách cá nhân |
| 03 | [Tủ sách — trigger và RLS](./db/03-library-triggers-rls.md) | Trigger tạo hồ sơ, trigger cập nhật và quyền truy cập |
| 04 | [Tủ sách — Storage và view](./db/04-library-storage-view.md) | Bucket riêng tư cho ảnh sách và view `my_library` |
| 05 | [Đồng bộ hồ sơ từ Auth](./db/05-auth-profile-sync.md) | Đồng bộ tên và ảnh đại diện từ Auth |

## Các module

| Thứ tự | File | Phụ thuộc |
|---|---|---|
| 06 | [Việc định kỳ](./db/06-maintenance.md) | 01 |
| 07 | [Thông báo Web Push](./db/07-web-push.md) | 01 |
| 08 | [Nhịp sống](./db/08-rhythm.md) | 01 |
| 09 | [Thể hình](./db/09-fitness.md) | 01 |
| 10 | [Thể hình — nhiều lần cân trong ngày](./db/10-fitness-weight-readings.md) | 09 |
| 11 | [Ngày quan trọng](./db/11-important-dates.md) | 01 |
| 12 | [Thu chi](./db/12-money.md) | Supabase Auth |
| 13 | [Danh mục riêng cho việc định kỳ](./db/13-maintenance-categories.md) | 06 |
| 14 | [Muốn mua](./db/14-wishlist.md) | 01 |
| 28 | [Việc hôm nay](./db/28-todos.md) | Supabase Auth |
| 29 | [Calo của buổi tập](./db/29-workout-calories.md) | 09 |
| 30 | [Kết nối Google Calendar](./db/30-google-calendar.sql) | Supabase Auth |
| 31 | [Thực đơn & Đi chợ](./db/31-meal-planner.sql) | Supabase Auth |

Màn **Giải trí & Văn hoá** cần bảng `public.media_entries`. SQL tạo bảng này hiện chưa có trong repo.

## Dọn dữ liệu Tiền cá nhân cũ

Với dự án đã cài tài khoản, chuyển nội bộ, kế hoạch trả nợ hoặc dự báo dòng tiền, chạy [16-money-cleanup.sql](./db/16-money-cleanup.sql) trong Supabase SQL Editor trước khi triển khai app mới. File này xóa dữ liệu và lịch tự ghi của các phần đã bỏ. Sổ thu chi, danh mục và các khoản thu chi đã ghi vẫn dùng được sau khi dọn.

## Số dư Thu chi

Chạy [17-money-balance.sql](./db/17-money-balance.sql) sau khi đã cài [Thu chi](./db/12-money.md). Hàm tổng hợp đọc giao dịch của người đang đăng nhập. Với dự án chưa cài hàm, app tính số dư từ danh sách giao dịch.

## Tab Nợ

Chạy [18-personal-debt.sql](./db/18-personal-debt.sql) trong Supabase SQL Editor. Tab lưu khoản nợ và lịch sử quỹ trả nợ trong hai bảng riêng theo người dùng. Việc thêm tiền vào quỹ, rút quỹ và ghi trả nợ chỉ cập nhật dữ liệu của tab Nợ.

Để chia khoản nợ theo tháng, chạy thêm [19-personal-debt-installments.sql](./db/19-personal-debt-installments.sql) sau bước 18. Các khoản nợ đang có mặc định trả một kỳ và có thể chỉnh số kỳ.

Chạy [20-personal-debt-timing.sql](./db/20-personal-debt-timing.sql) để lưu ngày sao kê, hạn thanh toán thẻ và ngày nhận lương theo người dùng. Kỳ thanh toán mặc định mở ngày 20, đóng ngày 5 tháng sau, với lương ngày 5.

## Tab Ngân sách

Chạy [21-personal-budget.sql](./db/21-personal-budget.sql) sau [Thu chi](./db/12-money.md) để bật tab Ngân sách. Các giao dịch cũ giữ quỹ trống. Mẫu tháng 01–03/2027 hiện sẵn và dữ liệu theo từng người dùng được lưu khi sửa kế hoạch hoặc cập nhật checklist. Nhãn quỹ và ngày giao dịch quyết định khoản chi được tính vào quỹ và kỳ lương nào.


Chạy [22-budget-funds-and-weeks.sql](./db/22-budget-funds-and-weeks.sql) sau bước 21 để tạo bốn quỹ mẫu, chuyển phân bổ và giữ nhãn giao dịch đã có.

Chạy tiếp [23-editable-budget-weeks.sql](./db/23-editable-budget-weeks.sql) để lưu hạn mức riêng theo tuần và theo người dùng. Mẫu thứ Hai vẫn có 880.000 ₫ Sinh hoạt và 100.000 ₫ Dự phòng. Các hạng mục Sinh hoạt đã lưu liên kết bằng ID danh mục chi trong Thu chi. Mục mẫu còn thiếu danh mục sẽ báo lỗi và người dùng có thể chọn danh mục đang dùng hoặc bỏ hạng mục khỏi tuần.

Chạy [24-hide-budget-weeks-and-delete-funds.sql](./db/24-hide-budget-weeks-and-delete-funds.sql) sau bước 23 để xóa hoặc khôi phục quỹ. Supabase giữ nhãn giao dịch và phân bổ kỳ lương đã lưu của quỹ đã xóa.

Chạy [27-budget-week-preference.sql](./db/27-budget-week-preference.sql) để lưu công tắc **Hiển thị ngân sách tuần** theo tài khoản. Công tắc áp dụng cho toàn bộ phần ngân sách tuần. Bước 25 dành cho phiên bản cũ có danh sách tuần ẩn.

## Gỡ Không gian cá nhân khỏi Supabase

Với dự án đã từng cài Không gian cá nhân, mở **Storage**, làm trống rồi xóa bucket `workspace-images` nếu có. Thao tác này xóa các ảnh của màn khỏi bộ lưu trữ. [Hướng dẫn xóa ảnh của Supabase](https://supabase.com/docs/guides/storage/management/delete-objects)

Sau đó chạy [26-remove-personal-workspace.sql](./db/26-remove-personal-workspace.sql) trong **SQL Editor** để xóa vĩnh viễn ghi chú, thư mục, hồ sơ sự nghiệp, hàm tìm kiếm và các chính sách Storage riêng của màn. Biểu đồ Thu chi được tạo từ dữ liệu sổ giao dịch trên giao diện, nên việc gỡ biểu đồ không cần dọn schema Supabase.
