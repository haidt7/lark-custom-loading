# Cấu hình `config.json`

Trang đọc `config.json` cùng thư mục mỗi lần tải (không cache). Cấu trúc đầy đủ có trong `config.schema.json`. VS Code và các editor hỗ trợ JSON Schema sẽ tự gợi ý và báo lỗi khi bạn sửa file.

Sau khi sửa, chạy `npm run check` để kiểm tra.

## Cấu trúc

```json
{
  "brand": { "name": "Acme Team", "logo": "assets/logo.png" },
  "defaults": { "...": "tuỳ chọn mặc định cho mọi route" },
  "allowedHosts": ["acme.sg.larksuite.com", "applink.larksuite.com"],
  "defaultRoute": "home",
  "routes": {
    "home": { "to": "https://acme.sg.larksuite.com/wiki/..." }
  }
}
```

### `brand`

| Khoá | Kiểu | Ghi chú |
|---|---|---|
| `name` | chuỗi | Hiện phía trên thẻ chờ và trên Link Hub. |
| `logo` | chuỗi | Đường dẫn tương đối (`assets/logo.png`) hoặc `https://`. Để trống nếu không dùng. |

Đừng dùng logo Lark/Feishu làm logo của trang, vì người xem có thể tưởng đây là trang chính thức của Lark.

### `allowedHosts`

Danh sách host được phép chuyển tới. Mặc định: `*.larksuite.com`, `*.feishu.cn`, `*.larkoffice.com`.

- `acme.sg.larksuite.com`: khớp đúng host này.
- `*.larksuite.com`: khớp `larksuite.com` và mọi subdomain.

Nên thu hẹp về tenant của bạn, kèm `applink.larksuite.com` nếu dùng link mời vào nhóm. Xem thêm [SECURITY.md](../SECURITY.md).

### `defaultRoute`

Route dùng khi URL không có `?r=` hay `?to=`. Giúp link cũ (không tham số) tiếp tục hoạt động.

### `defaults`

| Khoá | Mặc định | Giá trị |
|---|---|---|
| `delay` | `5` | Số nguyên 0–120 (giây). `0` = chuyển ngay. |
| `loader` | `"orbit"` | `orbit`, `ring`, `bar`, `dots`, `pulse` |
| `theme` | `"dark"` | `dark`, `light`, `auto` (theo máy người xem) |
| `lang` | `"auto"` | `auto`, `vi`, `en`, `zh` |
| `openIn` | `"auto"` | `auto`/`web`: mở link web, vẫn hiện nút "Mở trong app Lark". `app`: chuyển thẳng qua AppLink (trừ khi đã ở trong app Lark). |
| `accent` | `"#3b82f6"` | Màu nhấn `#rgb` hoặc `#rrggbb` |
| `autoRedirect` | `true` | `false`: không đếm ngược, người xem tự bấm. |
| `passParams` | `["prefill_*", "utm_*"]` | Tham số được chuyển tiếp sang link đích. `*` ở cuối = khớp tiền tố. Không được dùng `"*"` một mình. |
| `showSource` | `true` | Hiện tenant/vùng (vd `acme · sg`) cạnh loại tài nguyên. |
| `allowQueryTarget` | `true` | `false`: chỉ nhận route trong config, bỏ `?to=`. |
| `allowQueryText` | `true` | `false`: bỏ qua `title`, `msg`, `steps` trên URL. |

### `routes`

Tên route: chữ cái, số, `-`, `_`, tối đa 40 ký tự. Mỗi route nhận mọi khoá của `defaults` (trừ `allowQueryTarget`, `allowQueryText`) và thêm:

| Khoá | Bắt buộc | Ghi chú |
|---|---|---|
| `to` | ✔ | Link đích `https://`, phải nằm trong `allowedHosts`. |
| `title` | | Tiêu đề. Bỏ trống thì tự sinh theo loại link ("Đang mở biểu mẫu…"). |
| `message` | | Dòng mô tả bên dưới. |
| `steps` | | Mảng tối đa 6 bước, lần lượt được đánh dấu xong trong lúc đếm ngược. |
| `activeFrom` | | Thời điểm bắt đầu mở link, ISO-8601. Nên ghi múi giờ: `2027-01-05T08:00:00+07:00`. |
| `activeUntil` | | Thời điểm đóng link. |
| `closedTo` | | Sau khi đóng thì chuyển tới đây (cũng phải qua `allowedHosts`). |
| `closedTitle`, `closedMessage` | | Câu chữ khi đang dùng `closedTo`. |
| `listed` | | `true` để hiện trên Link Hub. |
| `group` | | Tên nhóm trên Link Hub. |
| `description` | | Mô tả ngắn trên Link Hub (nếu trống dùng `message`). |

## Thứ tự ưu tiên

1. Link đích: `?r=` → `?to=` → `defaultRoute`.
2. Tuỳ chọn hiển thị: tham số URL → route → `defaults` → mặc định của trang.
3. Khi route đã đóng và có `closedTo`: dùng `closedTitle`/`closedMessage`, bỏ qua `title`/`msg` trên URL.

Giá trị sai (loader không tồn tại, màu không hợp lệ, delay âm…) không làm hỏng trang mà rơi về mặc định.

## Thông báo lỗi người xem có thể gặp

| Mã | Khi nào |
|---|---|
| `route_not_found` | `?r=` không có trong config. |
| `no_target` | Không có `?r=`, `?to=` và không có `defaultRoute`. |
| `host_not_allowed` | Link đích ngoài `allowedHosts`. |
| `insecure_protocol` | Link không phải `https://` (kể cả `javascript:`). |
| `credentials_in_url` | Link chứa `user:password@`. |
| `query_target_disabled` | Dùng `?to=` khi `allowQueryTarget: false`. |
| `not_open_yet` | Trước `activeFrom`. |
| `closed` | Sau `activeUntil` và không có `closedTo`. |
| `config` | Không tải được `config.json`. |
