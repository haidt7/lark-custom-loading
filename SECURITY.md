# Bảo mật

## Báo lỗ hổng

Đừng mở issue công khai cho lỗ hổng bảo mật. Hãy dùng **Security → Report a vulnerability** (GitHub private vulnerability reporting) trên repo này. Chúng tôi sẽ phản hồi trong vòng 7 ngày.

## Mô hình rủi ro

Trang chờ là một bước chuyển hướng, nên rủi ro lớn nhất là bị lợi dụng làm **open redirect**: kẻ xấu mượn domain của bạn để dẫn người khác tới trang lừa đảo. Các lớp bảo vệ đang có:

| Lớp | Cách làm |
|---|---|
| Allowlist host | Chỉ chuyển tới host trong `allowedHosts` (mặc định là domain Lark/Feishu). So khớp theo hậu tố có dấu chấm, nên `evil-larksuite.com` hay `larksuite.com.evil.io` không lọt qua. |
| Chỉ `https://` | Chặn `http:`, `javascript:`, `data:` và link không đầy đủ như `//evil.com`. |
| Chặn `user:pass@` | Link dạng `https://larksuite.com@evil.com` bị chặn. |
| Áp cho cả route | `config.json` cũng phải qua allowlist, kể cả `closedTo`. |
| Câu chữ an toàn | Chữ từ URL và config được gắn bằng `textContent`, cắt còn 160 ký tự, bỏ ký tự điều khiển. |
| Tham số chuyển tiếp | Chỉ các tên khớp `passParams`, tối đa 20 tham số, mỗi giá trị 500 ký tự, không ghi đè tham số có sẵn. |

## Khuyến nghị khi triển khai

- **Thu hẹp `allowedHosts` về tenant của bạn** (vd `acme.sg.larksuite.com`). Với `*.larksuite.com`, ai cũng tạo được link chờ trên domain của bạn trỏ tới tài liệu ở một tenant Lark khác. `npm run check` sẽ cảnh báo trường hợp này.
- **Tắt `allowQueryText`** nếu không cần. Khi bật, người khác có thể tạo link mang dòng chữ tuỳ ý trên domain của bạn, dù link đích vẫn bị giới hạn.
- **Tắt `allowQueryTarget`** nếu chỉ dùng route có sẵn.
- **`config.json` là công khai.** Trên GitHub Pages ai cũng đọc được file này. Đừng đặt link tới tài liệu mà quyền truy cập chỉ dựa vào việc "không ai biết link". Quyền xem phải do Lark kiểm soát.
- Bật branch protection và bắt buộc CI qua để config lỗi không lên production.

## Ngoài phạm vi

- Quyền truy cập tài liệu Lark: do Lark kiểm soát, trang này không can thiệp.
- Người có quyền sửa repo: họ có thể đổi mọi thứ, kể cả allowlist.
