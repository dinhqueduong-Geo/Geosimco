/* Cấu hình kết nối Supabase.
   Để trống hai giá trị dưới đây thì app chạy ở chế độ dữ liệu mẫu (lưu trong trình duyệt).
   Lấy giá trị tại Supabase: Project Settings > API
     - supabaseUrl:     mục "Project URL"
     - supabaseAnonKey: mục "Project API keys" > "anon public"
   Khoá "anon public" được phép để trong mã nguồn web; dữ liệu được bảo vệ bằng phân quyền RLS.
   TUYỆT ĐỐI KHÔNG dán khoá "service_role" vào đây. */
window.GDH_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
};
