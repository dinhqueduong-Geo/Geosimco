/* Cấu hình kết nối Supabase.
   Để trống hai giá trị dưới đây thì app chạy ở chế độ dữ liệu mẫu (lưu trong trình duyệt).
   Lấy giá trị tại Supabase: Project Settings > API
     - supabaseUrl:     mục "Project URL"
     - supabaseAnonKey: mục "Project API keys" > "anon public"
   Khoá "anon public" được phép để trong mã nguồn web; dữ liệu được bảo vệ bằng phân quyền RLS.
   TUYỆT ĐỐI KHÔNG dán khoá "service_role" vào đây. */
window.GDH_CONFIG = {
  supabaseUrl: 'https://gzwrjriphyqtgqmzegar.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd6d3JqcmlwaHlxdGdxbXplZ2FyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMjAwMTQsImV4cCI6MjEwOTY5NjAxNH0.iiDOs51FLBt8XpjawuqnuuBDas2jEQFebwjAttkPMdo',
};
