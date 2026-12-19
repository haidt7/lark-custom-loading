# Kiến trúc mã nguồn

```
lark-custom-loading/
├── index.html             # trang chờ
├── builder.html           # tạo link / config
├── links.html             # Link Hub
├── config.json            # cấu hình đang chạy
├── config.example.json    # ví dụ đủ mọi tính năng
├── config.schema.json     # JSON Schema cho editor
├── assets/
│   ├── lark.js            # nhận diện link Lark, allowlist, AppLink, User-Agent   (thuần)
│   ├── core.js            # gộp config + URL + môi trường → "plan"               (thuần)
│   ├── validate.js        # kiểm tra config                                         (thuần)
│   ├── i18n.js            # câu chữ vi / en / zh, định dạng ngày                    (thuần)
│   ├── icons.js           # icon SVG tự vẽ
│   ├── app.js             # DOM của trang chờ: hiển thị, đếm ngược, chuyển hướng
│   ├── builder.js         # DOM của Builder
│   ├── links.js           # Link Hub (hubEntries thuần, phần còn lại là DOM)
│   └── *.css
├── scripts/validate-config.mjs   # CLI: npm run check
└── tests/*.test.mjs              # node:test
```

## Luồng xử lý của trang chờ

```mermaid
flowchart TD
    A[Tải index.html] --> B[app.js: fetch config.json]
    B --> C["core.resolvePlan(config, location.search, userAgent, now)"]
    C --> D{"Chọn link đích: ?r → ?to → defaultRoute"}
    D --> E{Hẹn giờ}
    E -- "chưa mở / đã đóng, không có closedTo" --> X[Trang lỗi]
    E -- "đã đóng, có closedTo" --> F
    E -- "đang mở" --> F[lark.checkTarget: https + allowedHosts]
    F -- không hợp lệ --> X
    F -- hợp lệ --> G[Chuyển tiếp prefill_* / utm_*]
    G --> H[Gộp tuỳ chọn: URL → route → defaults]
    H --> I["lark.detectResource + detectEnv + chooseHref"]
    I --> J[app.js: hiển thị và đếm ngược]
    J -- "hết giờ / Enter / Mở ngay" --> K["location.replace(href)"]
```

`resolvePlan` là hàm thuần: nhận đầu vào, trả về object, không đụng `window` hay `document`. Vì vậy toàn bộ logic quyết định (chặn host, hẹn giờ, chuyển tiếp tham số, chọn AppLink) được test bằng Node mà không cần trình duyệt.

## Quyết định thiết kế

- **Không build, không thư viện.** Người không viết code vẫn fork và sửa được. File phục vụ thẳng như trên đĩa.
- **`location.replace`** thay cho `location.href`: trang chờ không nằm lại trong lịch sử, nên bấm Back không bị đẩy ngược ra.
- **Allowlist chạy cả với route trong config**, không chỉ `?to=`. Sai một chỗ trong config cũng không biến trang thành công cụ chuyển hướng tự do.
- **Câu chữ gắn bằng `textContent`**, không dùng `innerHTML` với dữ liệu người dùng. Chỉ icon SVG cố định trong `icons.js` dùng `innerHTML`.
- **`<noscript>` + meta refresh** tới route mặc định để link cũ vẫn chạy khi trình duyệt tắt JavaScript. Test `core.test.mjs` kiểm tra link này luôn khớp `config.json`.
- **Đếm ngược theo `requestAnimationFrame`** và cộng dồn thời gian thực, nên tạm dừng khi tab ẩn mà không lệch giờ.

## Thêm một ngôn ngữ

1. Thêm khoá ngôn ngữ vào `SUPPORTED_LANGS` và một bộ câu chữ đầy đủ trong `MESSAGES` (`assets/i18n.js`).
2. Thêm locale vào `formatDate`.
3. Thêm giá trị vào enum `lang` trong `config.schema.json`, danh sách `LANGS` trong `validate.js` và `<select>` trong `builder.html`.
4. `npm test`: có test bảo đảm mọi ngôn ngữ đủ khoá.

## Thêm một kiểu loader

1. Thêm phần tử `.loader-<tên>` trong `index.html` và CSS trong `style.css` (kèm selector `[data-loader='<tên>']`).
2. Thêm tên vào `LOADERS` (`core.js`), enum trong schema và `<select>` của Builder.
