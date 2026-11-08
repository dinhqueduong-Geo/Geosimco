# GEOSIMCO Data Hub

Web app quản lý dự án khảo sát địa chất: bản đồ dự án và hố khoan, nhật ký khoan, chấm công, chi phí, tạm ứng, dashboard báo cáo và phân quyền theo 6 vai trò.

## Chạy thử

Mở `index.html` bằng trình duyệt. Khi `config.js` để trống, app chạy với dữ liệu mẫu lưu trong trình duyệt; chọn một tài khoản mẫu để đăng nhập.

Hoặc chạy server cục bộ:

```bash
python3 -m http.server 8000
```

rồi mở `http://localhost:8000`.

## Kết nối Supabase

Xem [HUONG-DAN-SUPABASE.md](HUONG-DAN-SUPABASE.md).

## Cấu trúc

| File | Nội dung |
|---|---|
| `index.html`, `styles.css` | Khung giao diện, màu theo logo GEOSIMCO |
| `app.js` | Các màn hình, điều hướng, phân quyền trên giao diện |
| `data.js` | Dữ liệu mẫu, công thức tiến độ, chi phí, giá trị thực hiện |
| `backend.js`, `config.js` | Kết nối Supabase, hàng đợi đồng bộ khi mất mạng |
| `supabase/schema.sql` | Bảng dữ liệu và phân quyền RLS |
| `supabase/seed.sql` | Dữ liệu mẫu cho Supabase |
| `assets/` | Logo |
