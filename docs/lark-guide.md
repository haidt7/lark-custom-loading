# Dùng với Lark: các tình huống mẫu

Các ví dụ dưới đây đều có trong `config.example.json`. Mở `links.html?demo=1` để xem chúng trên Link Hub.

## 1. Trang cảm ơn sau khi gửi phản hồi

Đây là cách repo được dùng từ đầu: người dùng gửi phản hồi xong thì thấy "We are Processing your feedback…", rồi được đưa sang ứng dụng Base để theo dõi.

```json
"cam-on": {
  "to": "https://acme.sg.larksuite.com/app/BaseAppToken",
  "title": "Cảm ơn bạn đã phản hồi!",
  "steps": ["Đã nhận phản hồi", "Đã chuyển tới người phụ trách", "Mở trang theo dõi"],
  "delay": 8
}
```

Dán `https://<pages>/?r=cam-on` vào chỗ công cụ form của bạn cho phép đặt link sau khi gửi, hoặc vào tin nhắn tự động của bot hay workflow Base.

## 2. Form góp ý có điền sẵn

Bạn có thể đẩy thông tin vào form qua tham số `prefill_<tên trường>`. Hãy thử trên tenant của mình trước, vì cách Lark xử lý tham số điền sẵn có thể khác nhau giữa các phiên bản.

```
https://<pages>/?r=gopy&prefill_Phòng ban=Marketing&utm_source=newsletter
```

Trang chờ chuyển tiếp `prefill_*` và `utm_*` sang link đích, bỏ các tham số riêng của nó (`r`, `d`, `title`…) và không ghi đè tham số link đích đã có. Muốn giới hạn chặt hơn thì khai báo `passParams` cho từng route.

## 3. Form đăng ký có hạn chót

```json
"dang-ky-workshop": {
  "to": "https://acme.sg.larksuite.com/share/base/form/shrWorkshop",
  "activeFrom": "2027-01-05T08:00:00+07:00",
  "activeUntil": "2027-01-31T17:00:00+07:00",
  "closedTo": "https://acme.sg.larksuite.com/wiki/WorkshopRecap",
  "closedTitle": "Đã hết hạn đăng ký",
  "closedMessage": "Đang mở trang tổng kết workshop."
}
```

Trước giờ mở, người xem thấy giờ mở cụ thể. Trong thời gian mở, trang hiện "Liên kết mở đến…". Sau hạn chót, người xem được đưa sang trang tổng kết. Link in trên poster hay QR không cần đổi.

## 4. Onboarding: mở thẳng trong app Lark

```json
"onboarding": {
  "to": "https://acme.sg.larksuite.com/docx/DocToken",
  "openIn": "app"
}
```

Với `openIn: "app"`, trang chuyển qua AppLink `applink.larksuite.com/client/web_url/open?url=…` để tài liệu mở trong app Lark trên máy người xem. Nếu người xem đang ở trong app Lark (nhận ra qua User-Agent) thì trang mở link web luôn, không vòng qua AppLink.

Ở chế độ mặc định (`auto`), trang mở link web và hiện thêm nút "Mở trong app Lark" để người xem tự chọn.

## 5. Mời vào nhóm chat

Link mời vào nhóm Lark có dạng `https://applink.larksuite.com/client/chat/chatter/add_by_link?link_token=…`. Thêm `applink.larksuite.com` vào `allowedHosts` nếu bạn đã thu hẹp danh sách.

## 6. Tài liệu nhạy cảm: bắt bấm xác nhận

```json
"link-ngoai": {
  "to": "https://acme.sg.larksuite.com/file/ContractFile",
  "title": "Bạn sắp mở hợp đồng mẫu",
  "message": "Chỉ mở khi bạn đang dùng máy công ty.",
  "autoRedirect": false
}
```

## 7. Link Hub cho cả team

Đặt `"listed": true` và `"group"` cho các route muốn công khai trong team. `links.html` sẽ liệt kê chúng theo nhóm, có ô tìm kiếm không dấu (gõ `/` để nhảy vào ô tìm). Route hết hạn hoặc chưa mở được làm mờ và gắn nhãn.

Link Hub chỉ đọc `config.json` công khai, nên đừng `listed` những link bạn không muốn người ngoài thấy. Thực ra mọi link trong `config.json` đều đọc được trên GitHub Pages; xem [SECURITY.md](../SECURITY.md).

## 8. Tạo nhiều route một lúc

Trong `builder.html`, mục "Tạo hàng loạt", dán mỗi dòng một route:

```
gop-y, https://acme.sg.larksuite.com/share/base/form/shr..., Gửi góp ý
so-tay, https://acme.sg.larksuite.com/wiki/..., Sổ tay nhân viên
```

Builder kiểm tra từng dòng (tên hợp lệ, không trùng, host được phép), rồi xuất đoạn JSON để dán vào `routes` kèm link ngắn cho mỗi route.

## Loại link được nhận diện

| Đường dẫn | Loại |
|---|---|
| `/share/base/form/…` | Biểu mẫu Base |
| `/share/base/dashboard/…` | Dashboard Base |
| `/share/base/view/…`, `/share/base/record/…` | Bảng Base được chia sẻ |
| `/base/…` | Lark Base |
| `/app/…` | Ứng dụng Base |
| `/docx/…`, `/docs/…` | Tài liệu |
| `/wiki/…` | Wiki |
| `/sheets/…` | Bảng tính |
| `/slides/…` | Trình chiếu |
| `/mindnotes/…` | Sơ đồ tư duy |
| `/file/…` | Tệp |
| `/drive/folder/…` | Thư mục |
| `/minutes/…` | Biên bản họp |
| `/calendar` | Lịch |
| `/approval` | Phê duyệt |
| `applink.…/client/chat/…` | Lời mời vào nhóm |

Link Lark không khớp mẫu nào vẫn chuyển được bình thường, chỉ hiện là "Trang Lark". Thêm loại mới trong `PATH_RULES` ở `assets/lark.js`.
