# Triển khai

Trang là file tĩnh nên host ở đâu cũng được. Chỉ cần phục vụ qua HTTP(S), vì ES module không chạy khi mở thẳng bằng `file://`.

## GitHub Pages (khuyên dùng)

1. Settings → Pages → Build and deployment → Source: **Deploy from a branch**.
2. Branch `main`, thư mục `/ (root)`.
3. Sau khoảng một phút, trang có ở `https://<user>.github.io/<repo>/`.

Workflow `.github/workflows/ci.yml` chạy test và kiểm tra config ở mỗi push và PR. Nên bật branch protection cho `main` và bắt buộc CI qua thì mới được merge, để một `config.json` lỗi không lên production.

### Domain riêng

Thêm file `CNAME` chứa domain (vd `go.acme.vn`), trỏ bản ghi CNAME của domain về `<user>.github.io`, rồi bật **Enforce HTTPS**.

### Lưu ý khi đổi tên repo

Đổi tên repo trên GitHub thì địa chỉ Pages đổi theo (`/<tên-cũ>/` → `/<tên-mới>/`), và **GitHub không tự chuyển hướng địa chỉ Pages cũ**. Mọi link đã gửi đi, đã in QR hay đã gắn vào form sẽ hỏng. Có ba cách xử lý:

- Dùng domain riêng (CNAME): đổi tên repo không ảnh hưởng link.
- Hoặc giữ một repo nhỏ mang tên cũ, chỉ chứa trang chuyển tiếp sang địa chỉ mới (giữ nguyên query string).
- Hoặc cập nhật lại mọi nơi đang dùng link cũ trước khi đổi tên.

## Hosting khác

| Nơi | Cách làm |
|---|---|
| Cloudflare Pages / Netlify / Vercel | Tạo project từ repo, không có build command, output là thư mục gốc. |
| Nginx / Apache | Chép cả thư mục lên. Nên đặt `Cache-Control: no-cache` cho `config.json`. |
| Object storage (S3, R2…) | Bật static website hosting, upload cả thư mục. |

## Header khuyên dùng

Nếu hosting cho phép đặt header (GitHub Pages thì không):

```
Content-Security-Policy: default-src 'self'; img-src 'self' https:; style-src 'self'; script-src 'self'; frame-ancestors 'self'
Referrer-Policy: strict-origin-when-cross-origin
X-Content-Type-Options: nosniff
```

`frame-ancestors 'self'` cho phép Builder nhúng phần xem trước nhưng chặn trang khác nhúng trang chờ của bạn.

## Chạy trên máy

```bash
npm run serve          # python -m http.server 8080
# hoặc
npx serve .
```
