# Tài khoản và tự ghi trả nợ

1. Chạy [17-money-accounts.sql](./17-money-accounts.sql) trong Supabase SQL Editor sau khi đã cài [12 — Tiền cá nhân](./12-money.md) và [16 — Kế hoạch trả nợ](./16-financial-planner.md). Với dự án đã dùng Kế hoạch tài chính cũ, bắt đầu từ bước này.
2. Chạy [18-money-schedule.sql](./18-money-schedule.sql) để đăng ký job trong Supabase Cron. Job kiểm tra các kỳ đến hạn hằng giờ vào phút 05. Màn Tiền cá nhân cũng kiểm tra khi tải số dư hoặc sau khi ghi giao dịch.

SQL giữ các giao dịch, khoản nợ và lịch sử thanh toán. Giao dịch cũ được gắn với **Thu chi hằng ngày**. Các quỹ cũ được chuyển thành tài khoản và khoản đã phân bổ trở thành chuyển nội bộ. Nếu từng nhập số dư đầu ngày ở màn Dòng tiền, số dư đó được dùng để khôi phục số dư ban đầu của sổ.

SQL xóa các bảng cấu hình dự báo dòng tiền, hạn mức và lịch thu chi dùng cho dự báo. Giao dịch đã ghi từ các lịch đó vẫn có trong sổ. Hãy sao lưu trước khi chạy nếu cần giữ các cấu hình cũ. Tính năng Thử mua dùng chung dữ liệu dự báo và không có bảng riêng.

Để tự ghi, tạo tài khoản loại **Trả nợ**, chọn tài khoản trong khoản nợ và nhập lãi/phí mỗi kỳ. App lấy ngày Việt Nam để tính kỳ, chờ đủ số dư nếu thiếu và ghi lần trả cùng giao dịch chi trong một lần cập nhật. Chức năng này cập nhật số liệu trong app. Bạn thực hiện thanh toán tại ngân hàng.
