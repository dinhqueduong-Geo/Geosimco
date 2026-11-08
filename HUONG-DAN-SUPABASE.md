# Đưa GEOSIMCO Data Hub lên Supabase

Làm theo thứ tự. Tổng thời gian khoảng 20–30 phút.

Khi `config.js` để trống, app chạy chế độ dữ liệu mẫu như trước. Điền `config.js` xong, app chuyển sang đăng nhập bằng email và lưu dữ liệu trên máy chủ.

## Các file liên quan

| File | Công dụng |
|---|---|
| `supabase/schema.sql` | Tạo bảng, phân quyền RLS, kho ảnh hiện trường |
| `supabase/seed.sql` | Dữ liệu mẫu: 4 dự án, 27 hố khoan, 99 nhật ký (không bắt buộc) |
| `config.js` | Nơi dán địa chỉ và khoá của dự án Supabase |
| `backend.js` | Kết nối Supabase, hàng đợi gửi dữ liệu khi mất mạng |

---

## Bước 1. Tạo dự án Supabase

1. Vào **supabase.com**, đăng ký bằng email công ty hoặc tài khoản GitHub.
2. Bấm **New project** và điền:
   - **Name:** `geosimco-data-hub`
   - **Database Password:** tạo mật khẩu mạnh và **lưu lại**, cần khi sao lưu hoặc kết nối trực tiếp.
   - **Region:** `Southeast Asia (Singapore)`, gần Việt Nam nhất.
3. Bấm **Create new project** và chờ khoảng 2 phút.

## Bước 2. Tạo bảng và phân quyền

1. Menu trái, chọn **SQL Editor**, rồi **New query**.
2. Mở file `supabase/schema.sql`, chép **toàn bộ** nội dung, dán vào ô lệnh rồi bấm **Run**.
   Kết quả đúng: `Success. No rows returned`.
3. Muốn có sẵn dữ liệu mẫu để thử: tạo **New query** khác, dán nội dung `supabase/seed.sql` rồi bấm **Run**.
   Bỏ bước này nếu muốn bắt đầu với dữ liệu trống.

Kiểm tra: menu **Table Editor** phải thấy các bảng `projects`, `boreholes`, `drilling_logs`, `attendance`…

## Bước 3. Tạo tài khoản quản trị đầu tiên

1. Chọn **Authentication**, rồi **Users**, rồi **Add user**, rồi **Create new user**.
2. Nhập email và mật khẩu của bạn, đánh dấu **Auto Confirm User**, bấm **Create user**.
3. Quay lại **SQL Editor** và chạy lệnh sau (thay email và họ tên):

```sql
update public.profiles
set role = 'admin', active = true, full_name = 'Họ và tên của bạn'
where id = (select id from auth.users where email = 'email-cua-ban@geosimco.vn');
```

Kết quả đúng: `Success. 1 rows affected`.

> Mỗi người dùng mới được tạo ra đều **bị khoá** cho tới khi Quản trị hệ thống giao vai trò. Đây là chủ ý, để không ai tự vào xem dữ liệu.

## Bước 4. Nối app với Supabase

1. Chọn **Project Settings** (bánh răng), rồi **API**.
2. Chép hai giá trị vào file `config.js`:

```js
window.GDH_CONFIG = {
  supabaseUrl: 'https://xxxxxxxxxxxx.supabase.co',   // mục Project URL
  supabaseAnonKey: 'eyJhbGciOi...',                   // mục Project API keys > anon public
};
```

> Khoá **anon public** được phép để trong mã web, dữ liệu vẫn được bảo vệ bằng RLS.
> **Không bao giờ** dán khoá `service_role` vào app: khoá đó bỏ qua mọi phân quyền.

3. Mở `index.html` (hoặc tải lên Netlify như Bước 5). Màn đăng nhập giờ hỏi email và mật khẩu: đăng nhập bằng tài khoản ở Bước 3.

## Bước 5. Đưa app lên mạng để dùng trên điện thoại

1. Vào **app.netlify.com/drop**, kéo cả thư mục `geodata-hub` vào.
2. Nhận đường link dạng `https://ten-app.netlify.app`.
3. Quay lại Supabase, chọn **Authentication**, rồi **URL Configuration**:
   - **Site URL:** dán link Netlify.
   - **Redirect URLs:** thêm link Netlify, để email "Quên mật khẩu" mở đúng app.
4. Mỗi lần sửa `config.js` hoặc code, kéo thư mục vào Netlify lần nữa: vào trang site, chọn **Deploys**, kéo thư mục vào ô cuối trang.

## Bước 6. Thêm người dùng và giao quyền

1. Tạo tài khoản trong Supabase: **Authentication**, rồi **Users**, rồi **Add user**.
   - **Send invitation:** người dùng nhận email và tự đặt mật khẩu.
   - **Create new user:** bạn đặt sẵn mật khẩu (nhớ chọn Auto Confirm User).
2. Trong app, đăng nhập bằng tài khoản quản trị, vào mục **Tài khoản**. Người mới hiện với nhãn **Đã khoá**.
3. Bấm vào người đó, chọn **vai trò**, chọn **dự án được giao** (hoặc **tổ khoan** với Đội trưởng), đánh dấu **Tài khoản đang hoạt động**, rồi **Lưu thay đổi**.

## Nhập dữ liệu thật

App hiện chỉ nhập được nhật ký, chấm công, vật tư, chi phí và tạm ứng. **Dự án, hố khoan, tổ khoan, nhân sự, đơn giá** nhập qua Supabase:

- **Table Editor:** chọn bảng, bấm **Insert row** để thêm từng dòng.
- **Nhập từ Excel:** lưu sheet thành CSV, trong Table Editor chọn bảng, bấm **Insert**, rồi **Import data from CSV**. Tên cột trong file CSV phải trùng tên cột của bảng.

Nên nhập theo thứ tự: `teams`, `employees`, `employee_rates`, `materials`, `projects`, `project_finance`, `boreholes`.
Giao dự án cho Quản lý dự án và Kỹ thuật hiện trường ngay trong app, ở mục **Tài khoản**.

## Phân quyền đã cài trên máy chủ

Quyền được kiểm tra **trên máy chủ** bằng Row Level Security, không chỉ ẩn trên giao diện:

| Vai trò | Đọc được | Ghi được |
|---|---|---|
| Ban giám đốc | Mọi dự án, tài chính, chi phí | — |
| Quản lý dự án | Dự án được giao, tài chính, chi phí | Nhật ký, chấm công, vật tư/chi phí, sự cố |
| Kỹ thuật hiện trường | Dự án được giao, không có tiền | Nhật ký, sự cố |
| Đội trưởng tổ khoan | Hố khoan của tổ, không có tiền | Nhật ký, chấm công, vật tư/chi phí, sự cố |
| Kế toán | Mọi dự án, tài chính, chi phí | Tạm ứng, thanh toán |
| Quản trị hệ thống | Thông tin dự án, danh sách tài khoản | Vai trò và phạm vi của tài khoản |

Đơn giá hợp đồng (`project_finance`) và đơn giá công (`employee_rates`) nằm ở bảng riêng. Ai không có quyền tài chính hoặc chi phí thì không tải được, kể cả khi tự gọi thẳng API.

## Làm việc khi mất mạng

- **Lần đầu cần mạng:** phải đăng nhập và tải dữ liệu lần đầu khi có mạng.
- **Khi mất mạng:** app dùng bản dữ liệu lưu trên máy. Nhật ký, chấm công, chi phí, kể cả ảnh, được xếp hàng chờ gửi. Góc trên hiện "Ngoại tuyến, N chờ".
- **Khi có mạng lại:** app tự gửi lần lượt rồi tải dữ liệu mới.
- **Nếu máy chủ từ chối một thay đổi** (ví dụ tài khoản vừa bị thu hồi quyền), app báo lỗi và tải lại dữ liệu.

## Lưu ý vận hành

- **Gói miễn phí:** dự án tự **tạm dừng sau 7 ngày** không ai dùng. Vào supabase.com bấm **Restore** để bật lại. Khi dùng chính thức nên nâng gói **Pro** (khoảng 25 USD/tháng): không tạm dừng, sao lưu hằng ngày.
- **Sao lưu:** chọn **Database**, rồi **Backups** (gói Pro). Gói miễn phí nên định kỳ xuất CSV các bảng quan trọng.
- **Ảnh hiện trường:** lưu trong Storage, kho `field-photos`, thư mục theo mã hố khoan. Ảnh đã được thu nhỏ trước khi gửi.
- **Chạy lại `schema.sql`:** an toàn, không mất dữ liệu, dùng khi cập nhật phân quyền.
