# Đóng góp

Cảm ơn bạn quan tâm tới lark-custom-loading! Mọi đóng góp đều được chào đón: báo lỗi, đề xuất, sửa câu chữ, thêm ngôn ngữ, thêm loader, nhận diện thêm loại link Lark.

## Chuẩn bị

```bash
git clone https://github.com/<you>/<repo>.git
cd <repo>
npm test          # Node.js 18+
npm run serve     # http://localhost:8080
```

Dự án không có bước build và không có dependency. Đừng thêm thư viện ngoài trừ khi đã thảo luận trong issue.

## Quy trình

1. Mở issue mô tả vấn đề hoặc ý tưởng (việc nhỏ như sửa chính tả thì không cần).
2. Tạo nhánh từ `main`: `feat/...`, `fix/...`, `docs/...`.
3. Viết test cho logic mới trong `tests/`. Logic quyết định nên nằm trong các module thuần (`lark.js`, `core.js`, `validate.js`) để test được bằng Node.
4. Chạy `npm test` và `npm run check`.
5. Mở pull request theo mẫu, kèm ảnh chụp nếu đổi giao diện.

## Quy ước

- JavaScript thuần, ES module, không transpile. Hỗ trợ các trình duyệt evergreen.
- Không gắn dữ liệu người dùng bằng `innerHTML`.
- Mọi câu chữ giao diện của trang chờ và Link Hub nằm trong `assets/i18n.js`, đủ cả `vi`, `en`, `zh` (có test kiểm tra).
- Thông điệp commit theo [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- Không dùng logo hay nhận diện thương hiệu Lark/Feishu trong giao diện.

## Việc phù hợp cho người mới

- Thêm kiểu loader mới (xem `docs/architecture.md`).
- Thêm ngôn ngữ (ja, ko, th, id…).
- Nhận diện thêm loại link Lark trong `PATH_RULES`.
- Thêm mẫu nhanh trong Builder.

## Ứng xử

Tham gia dự án đồng nghĩa với việc tuân theo [Quy tắc ứng xử](CODE_OF_CONDUCT.md).
