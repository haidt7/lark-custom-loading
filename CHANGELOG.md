# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [Semantic Versioning](https://semver.org/lang/vi/).

## [1.0.0] - 2026-12-19

Phiên bản đầu tiên dưới tên **lark-custom-loading**, viết lại từ trang chờ một file.

### Thêm
- Trang chờ cấu hình bằng `config.json`: route ngắn `?r=`, link trực tiếp `?to=`, route mặc định.
- Nhận diện 16 loại link Lark/Feishu, hiện icon, loại tài nguyên, tenant và vùng.
- Nút "Mở trong app Lark" qua AppLink (larksuite.com và feishu.cn); tự bỏ qua khi đang ở trong app Lark.
- Allowlist host, chỉ nhận `https://`, chặn `user:pass@`.
- Hẹn giờ route (`activeFrom`, `activeUntil`, `closedTo`).
- Chuyển tiếp tham số `prefill_*`, `utm_*` sang link đích.
- Chế độ xác nhận thủ công (`autoRedirect: false`).
- Link Hub `links.html`: chia nhóm, tìm kiếm không dấu.
- Builder `builder.html`: xem trước trực tiếp, mẫu nhanh, xuất route, tạo hàng loạt.
- CLI kiểm tra config `npm run check` và JSON Schema.
- 5 kiểu loader, giao diện sáng/tối/tự động, màu nhấn, danh sách bước.
- Tiếng Việt, English, 中文.
- Đếm ngược tạm dừng khi rời tab, phím tắt Enter/Esc, hỗ trợ giảm chuyển động.
- 39 test bằng `node:test`, CI trên GitHub Actions.
- Tài liệu: README, `docs/`, SECURITY, CONTRIBUTING, giấy phép MIT.

### Giữ nguyên
- Link gốc không tham số vẫn chờ 10 giây rồi mở ứng dụng Base như trước, kể cả khi tắt JavaScript.

### Sửa
- Chú thích trong mã ghi 5 giây trong khi mã chờ 10 giây.
