# lark-custom-loading

Trang chờ chuyển hướng tuỳ biến cho link **Lark / Feishu**. Đặt trang này trước một link Base, biểu mẫu, tài liệu, Wiki hay nhóm chat: người xem thấy một màn hình chờ rõ ràng (đang mở gì, của tenant nào, còn mấy giây) rồi mới được đưa tới đích, có thêm nút mở bằng app Lark.

Toàn bộ là HTML, CSS và JavaScript thuần, không cần server, không phụ thuộc thư viện. Fork về, sửa `config.json`, bật GitHub Pages là chạy.

> Dự án cộng đồng, không liên kết với Lark Technologies hay ByteDance. "Lark" và "Feishu" là nhãn hiệu của chủ sở hữu tương ứng.

**Tiếng Việt** · [English](#english)

---

## Tính năng

| Nhóm | Tính năng |
|---|---|
| Nhận diện link Lark | Tự biết link là biểu mẫu Base, Base, ứng dụng Base, dashboard, tài liệu, Wiki, bảng tính, slide, tệp, thư mục, biên bản họp, lịch, phê duyệt hay lời mời vào nhóm; hiện icon, tên loại, tenant và vùng (vd `acme · sg`). |
| Mở bằng app Lark | Nút "Mở trong app Lark" dựng AppLink đúng bộ (larksuite.com hoặc feishu.cn). Khi người xem đã ở trong app Lark thì tự bỏ qua bước này. |
| Chống lừa đảo | Chỉ chuyển tới `https://` và các host trong `allowedHosts`, mặc định là domain Lark/Feishu. Link lạ bị chặn kèm thông báo. |
| Route ngắn | `?r=gop-y` thay cho link Lark dài; đổi link đích chỉ cần sửa `config.json`. |
| Hẹn giờ | `activeFrom` / `activeUntil` cho form đăng ký, khảo sát; hết hạn thì báo "đã đóng" hoặc chuyển sang `closedTo`. |
| Điền sẵn form | Tham số `prefill_*`, `utm_*` trên link chờ được chuyển tiếp sang link đích. |
| Xác nhận thủ công | `autoRedirect: false` để người xem tự bấm mở, hợp với tệp nội bộ hoặc link nhạy cảm. |
| Link Hub | `links.html` gom mọi route có `listed: true`, chia nhóm, tìm kiếm không dấu. |
| Builder | `builder.html`: dán link, chỉnh câu chữ, xem trước trực tiếp, sao chép link hoặc đoạn config; tạo route hàng loạt. |
| Kiểm tra config | `npm run check` báo lỗi và cảnh báo trước khi deploy, chạy sẵn trong CI. |
| Giao diện | 5 kiểu loader, sáng / tối / theo máy, màu nhấn tuỳ chỉnh, danh sách bước tiến trình, tiếng Việt / English / 中文. |
| Trải nghiệm | Đếm ngược tạm dừng khi rời tab, Enter để mở ngay, Esc để huỷ, nút Back không bị kẹt, tôn trọng `prefers-reduced-motion`. |

## Bắt đầu nhanh

1. **Fork** repo này.
2. Sửa `config.json`: đổi `allowedHosts` sang tenant của bạn và thêm route.
   ```json
   {
     "allowedHosts": ["your-team.sg.larksuite.com", "applink.larksuite.com"],
     "defaultRoute": "gop-y",
     "routes": {
       "gop-y": {
         "to": "https://your-team.sg.larksuite.com/share/base/form/shrXXXX",
         "title": "Gửi góp ý cho team",
         "delay": 4
       }
     }
   }
   ```
3. Vào **Settings → Pages**, chọn deploy từ nhánh `main`, thư mục `/`.
4. Chia sẻ `https://<user>.github.io/<repo>/?r=gop-y`.

Chạy trên máy: `npm run serve` rồi mở `http://localhost:8080`. Trang dùng ES module nên cần một web server, mở thẳng file sẽ không chạy.

## Các trang

| Trang | Dùng để |
|---|---|
| `index.html` | Trang chờ. `?r=<route>`, `?to=<link>` hoặc route mặc định. |
| `builder.html` | Tạo link và đoạn config, xem trước. |
| `links.html` | Link Hub của team. `?demo=1` để xem bằng config mẫu. |

## Tham số URL

| Tham số | Ví dụ | Ý nghĩa |
|---|---|---|
| `r` | `r=gop-y` | Mở route trong `config.json`. |
| `to` | `to=https%3A%2F%2F...` | Link đích trực tiếp (phải qua `allowedHosts`, tắt được bằng `allowQueryTarget: false`). |
| `d` | `d=8` | Số giây chờ (0–120). |
| `loader` | `loader=ring` | `orbit`, `ring`, `bar`, `dots`, `pulse`. |
| `theme` | `theme=light` | `dark`, `light`, `auto`. |
| `lang` | `lang=en` | `vi`, `en`, `zh`. |
| `open` | `open=app` | `auto`, `web`, `app`. |
| `accent` | `accent=10b981` | Màu nhấn, mã hex. |
| `title`, `msg` | `title=Cảm ơn` | Câu chữ (tắt được bằng `allowQueryText: false`). |
| `steps` | `steps=Đã nhận\|Đang chuyển` | Danh sách bước, ngăn bằng `\|`. |
| `auto` | `auto=0` | Tắt tự chuyển. |
| `prefill_*`, `utm_*` | `prefill_Phòng ban=MKT` | Chuyển tiếp sang link đích. |

## Tài liệu

- [Cấu hình `config.json`](docs/configuration.md)
- [Cách dùng với Lark: các tình huống mẫu](docs/lark-guide.md)
- [Triển khai: GitHub Pages, domain riêng, hosting khác](docs/deployment.md)
- [Kiến trúc mã nguồn](docs/architecture.md)
- [Bảo mật](SECURITY.md) · [Đóng góp](CONTRIBUTING.md) · [Thay đổi](CHANGELOG.md)

## Phát triển

```bash
npm test        # 42 test, chạy bằng node:test, không cần cài gì thêm
npm run check   # kiểm tra config.json và config.example.json
npm run serve   # server tĩnh ở cổng 8080
```

Yêu cầu Node.js 18 trở lên để chạy test. Bản thân trang không cần Node.

## Giấy phép

[MIT](LICENSE).

---

## English

**lark-custom-loading** is a customizable interstitial / redirect page for **Lark and Feishu** links. Put it in front of a Base, form, doc, wiki or group-chat link: visitors see what is being opened, from which tenant, and a countdown, plus an "Open in Lark app" button.

Pure HTML, CSS and JavaScript. No server, no dependencies. Fork, edit `config.json`, enable GitHub Pages.

**Highlights:** Lark resource detection (Base form, Base, Base app, dashboard, docx, wiki, sheets, slides, file, folder, minutes, calendar, approval, group invite) · AppLink "open in app" for larksuite.com and feishu.cn · host allow list against open redirects · short routes (`?r=`) · scheduled routes with fallback · `prefill_*` / `utm_*` forwarding · manual-confirm mode · Link Hub (`links.html`) · Builder with live preview and bulk route creation · config validator CLI · 5 loaders, dark/light/auto, vi/en/zh.

Quick start: fork → edit `allowedHosts` and `routes` in `config.json` → Settings → Pages → deploy from `main` / root → share `https://<user>.github.io/<repo>/?r=<route>`.

See [docs/configuration.md](docs/configuration.md) for every option. Licensed under [MIT](LICENSE). Not affiliated with Lark Technologies or ByteDance.
