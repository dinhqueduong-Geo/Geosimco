-- =====================================================================
-- GEOSIMCO Data Hub – lược đồ cơ sở dữ liệu Supabase / PostgreSQL
-- Chạy toàn bộ file này một lần trong Supabase: SQL Editor > New query > Run
-- Chạy lại nhiều lần vẫn an toàn (dùng IF NOT EXISTS / OR REPLACE).
-- =====================================================================

-- gen_random_uuid() có sẵn từ PostgreSQL 13, không cần cài thêm extension

-- ---------------------------------------------------------------------
-- 1. BẢNG DỮ LIỆU
-- Khoá chính dạng text để app tạo mã ngay trên điện thoại khi ngoại tuyến.
-- ---------------------------------------------------------------------

-- Tài khoản: mỗi người dùng Supabase Auth có một hồ sơ
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  username text unique,
  role text not null default 'tech'
    check (role in ('owner', 'director', 'pm', 'tech', 'leader', 'accountant', 'admin')),
  team_id text,                       -- dùng cho Đội trưởng tổ khoan
  employee_id text,                   -- liên kết với danh sách nhân sự (nếu có)
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  name text not null,
  client text,
  contract_no text,
  location text,
  lat double precision,
  lng double precision,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

-- Đơn giá hợp đồng: thông tin tài chính, tách riêng để giới hạn người xem
-- Cập nhật danh sách vai trò cho cơ sở dữ liệu đã tạo trước đó (thêm 'owner' = Toàn quyền)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('owner', 'director', 'pm', 'tech', 'leader', 'accountant', 'admin'));

create table if not exists public.project_finance (
  project_id text primary key references public.projects (id) on delete cascade,
  price_per_m numeric not null default 0,      -- đơn giá khoan mỗi mét
  price_spt numeric not null default 0,        -- đơn giá mỗi lần thí nghiệm SPT
  price_sample numeric not null default 0      -- đơn giá mỗi mẫu nguyên dạng
);

-- Quản lý dự án và Kỹ thuật hiện trường được giao dự án nào
create table if not exists public.project_members (
  user_id uuid references public.profiles (id) on delete cascade,
  project_id text references public.projects (id) on delete cascade,
  primary key (user_id, project_id)
);

create table if not exists public.teams (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  leader_employee_id text
);

create table if not exists public.employees (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  team_id text references public.teams (id) on delete set null,
  position text not null default 'Thợ khoan'   -- Đội trưởng, Kỹ thuật, Thợ khoan
);

-- Đơn giá công: thông tin lương, tách riêng để giới hạn người xem
create table if not exists public.employee_rates (
  employee_id text primary key references public.employees (id) on delete cascade,
  daily_rate numeric not null default 0
);

create table if not exists public.boreholes (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  team_id text references public.teams (id) on delete set null,
  code text not null,
  lat double precision,
  lng double precision,
  design_depth numeric not null,
  start_date date,
  issue text,                                   -- mô tả sự cố, null nếu bình thường
  unique (project_id, code)
);

create table if not exists public.drilling_logs (
  id text primary key default gen_random_uuid()::text,
  borehole_id text not null references public.boreholes (id) on delete cascade,
  log_date date not null,
  depth_from numeric not null,
  depth_to numeric not null check (depth_to > depth_from),
  note text,
  confirmed_by text references public.employees (id) on delete set null,
  photos text[] not null default '{}',          -- đường dẫn ảnh trong Storage
  attendance_pending boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists drilling_logs_borehole_idx on public.drilling_logs (borehole_id, log_date);

-- Chấm công: mỗi dòng là một người trong một nhật ký
create table if not exists public.attendance (
  log_id text references public.drilling_logs (id) on delete cascade,
  employee_id text references public.employees (id) on delete cascade,
  workdays numeric not null default 1 check (workdays in (0.5, 1)),
  overtime_hours numeric not null default 0 check (overtime_hours between 0 and 8),
  primary key (log_id, employee_id)
);

create table if not exists public.materials (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  unit text not null,
  price numeric not null default 0
);

create table if not exists public.material_transactions (
  id text primary key default gen_random_uuid()::text,
  borehole_id text not null references public.boreholes (id) on delete cascade,
  log_id text references public.drilling_logs (id) on delete cascade,
  tx_date date not null,
  material_id text not null references public.materials (id),
  quantity numeric not null check (quantity > 0),
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists material_tx_borehole_idx on public.material_transactions (borehole_id);

create table if not exists public.expenses (
  id text primary key default gen_random_uuid()::text,
  borehole_id text not null references public.boreholes (id) on delete cascade,
  log_id text references public.drilling_logs (id) on delete cascade,
  expense_date date not null,
  type text not null check (type in ('fuel', 'other')),
  category text not null,
  quantity numeric,                             -- số lít nhiên liệu
  unit_price numeric,
  amount numeric not null check (amount >= 0),
  note text,
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists expenses_borehole_idx on public.expenses (borehole_id);

create table if not exists public.advances (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  advance_date date not null,
  amount numeric not null check (amount > 0),
  status text not null check (status in ('received', 'planned')),
  note text,
  created_by uuid references public.profiles (id) on delete set null
);

-- ---------------------------------------------------------------------
-- 2. HÀM PHÂN QUYỀN (chạy với quyền chủ sở hữu để tránh vòng lặp RLS)
-- ---------------------------------------------------------------------

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

-- Bảng quyền giống hệt bảng trong app (màn Tài khoản)
create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(case my_role()
    when 'director'   then p in ('finance', 'cost', 'report')
    when 'pm'         then p in ('finance', 'cost', 'report', 'log', 'attendance', 'expense', 'issue')
    when 'tech'       then p in ('log', 'issue')
    when 'leader'     then p in ('log', 'attendance', 'expense', 'issue')
    when 'accountant' then p in ('finance', 'cost', 'report', 'advance')
    when 'admin'      then p in ('users', 'reset')
    when 'owner'      then true
  end, false)
$$;

create or replace function public.can_see_project(pid text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when my_role() in ('owner', 'director', 'accountant', 'admin') then true
    when my_role() in ('pm', 'tech') then exists (
      select 1 from project_members where user_id = auth.uid() and project_id = pid)
    when my_role() = 'leader' then exists (
      select 1 from boreholes b join profiles pr on pr.id = auth.uid()
      where b.project_id = pid and b.team_id = pr.team_id)
    else false
  end
$$;

create or replace function public.can_see_borehole(bid text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when my_role() = 'leader' then exists (
      select 1 from boreholes b join profiles pr on pr.id = auth.uid()
      where b.id = bid and b.team_id = pr.team_id)
    else exists (select 1 from boreholes b where b.id = bid and can_see_project(b.project_id))
  end
$$;

create or replace function public.can_see_log(lid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from drilling_logs l where l.id = lid and can_see_borehole(l.borehole_id))
$$;

-- ---------------------------------------------------------------------
-- 3. BẬT RLS VÀ CHÍNH SÁCH TRUY CẬP
-- Không có chính sách nào cho vai trò 'anon': chưa đăng nhập thì không đọc được gì.
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_finance enable row level security;
alter table public.project_members enable row level security;
alter table public.teams enable row level security;
alter table public.employees enable row level security;
alter table public.employee_rates enable row level security;
alter table public.boreholes enable row level security;
alter table public.drilling_logs enable row level security;
alter table public.attendance enable row level security;
alter table public.materials enable row level security;
alter table public.material_transactions enable row level security;
alter table public.expenses enable row level security;
alter table public.advances enable row level security;

-- Xoá chính sách cũ để chạy lại file không bị trùng
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Hồ sơ: ai đăng nhập cũng xem được tên và vai trò (để hiện "Người nhập");
-- chỉ Quản trị hệ thống được sửa.
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or my_role() is not null);
create policy profiles_admin on public.profiles for update to authenticated
  using (has_perm('users')) with check (has_perm('users'));

create policy members_read on public.project_members for select to authenticated
  using (user_id = auth.uid() or has_perm('users'));
create policy members_admin on public.project_members for all to authenticated
  using (has_perm('users')) with check (has_perm('users'));

create policy projects_read on public.projects for select to authenticated using (can_see_project(id));
create policy finance_read on public.project_finance for select to authenticated
  using (has_perm('finance') and can_see_project(project_id));

create policy teams_read on public.teams for select to authenticated using (true);
create policy employees_read on public.employees for select to authenticated using (true);
create policy rates_read on public.employee_rates for select to authenticated using (has_perm('cost'));
create policy materials_read on public.materials for select to authenticated using (true);

create policy boreholes_read on public.boreholes for select to authenticated using (can_see_borehole(id));
-- báo sự cố / ghi ngày bắt đầu
create policy boreholes_update on public.boreholes for update to authenticated
  using (can_see_borehole(id) and (has_perm('issue') or has_perm('log')))
  with check (can_see_borehole(id));

create policy logs_read on public.drilling_logs for select to authenticated using (can_see_borehole(borehole_id));
create policy logs_insert on public.drilling_logs for insert to authenticated
  with check (has_perm('log') and can_see_borehole(borehole_id) and created_by = auth.uid());
create policy logs_update on public.drilling_logs for update to authenticated
  using (can_see_borehole(borehole_id) and (has_perm('attendance') or created_by = auth.uid()))
  with check (can_see_borehole(borehole_id));
create policy logs_delete on public.drilling_logs for delete to authenticated
  using (can_see_borehole(borehole_id) and has_perm('log') and (created_by = auth.uid() or my_role() in ('pm', 'owner')));

create policy attendance_read on public.attendance for select to authenticated using (can_see_log(log_id));
create policy attendance_write on public.attendance for all to authenticated
  using (has_perm('attendance') and can_see_log(log_id))
  with check (has_perm('attendance') and can_see_log(log_id));

create policy mattx_read on public.material_transactions for select to authenticated
  using (can_see_borehole(borehole_id) and (has_perm('cost') or has_perm('expense')));
create policy mattx_insert on public.material_transactions for insert to authenticated
  with check (has_perm('expense') and can_see_borehole(borehole_id));
create policy mattx_delete on public.material_transactions for delete to authenticated
  using (has_perm('log') and can_see_borehole(borehole_id));

create policy expenses_read on public.expenses for select to authenticated
  using (can_see_borehole(borehole_id) and (has_perm('cost') or has_perm('expense')));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (has_perm('expense') and can_see_borehole(borehole_id));
create policy expenses_delete on public.expenses for delete to authenticated
  using (has_perm('log') and can_see_borehole(borehole_id));

create policy advances_read on public.advances for select to authenticated
  using (has_perm('finance') and can_see_project(project_id));
create policy advances_insert on public.advances for insert to authenticated
  with check (has_perm('advance') and can_see_project(project_id));
create policy advances_update on public.advances for update to authenticated
  using (has_perm('advance')) with check (has_perm('advance'));

-- ---------------------------------------------------------------------
-- 4. TỰ TẠO HỒ SƠ KHI THÊM NGƯỜI DÙNG MỚI
-- Người dùng mới mặc định bị khoá; Quản trị hệ thống kích hoạt và giao quyền trong app.
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, username, role, active)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
          split_part(new.email, '@', 1),
          'tech', false)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Người dùng không được tự nâng quyền của chính mình
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.id = auth.uid() and (new.role is distinct from old.role or new.active is distinct from old.active) then
    raise exception 'Không thể tự đổi vai trò hoặc trạng thái của chính mình';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- 5. KHO ẢNH HIỆN TRƯỜNG (Supabase Storage)
-- Ảnh lưu theo đường dẫn <mã hố khoan>/<tên file>
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('field-photos', 'field-photos', false)
on conflict (id) do nothing;

drop policy if exists field_photos_read on storage.objects;
create policy field_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'field-photos' and public.can_see_borehole(split_part(name, '/', 1)));

drop policy if exists field_photos_upload on storage.objects;
create policy field_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'field-photos' and public.has_perm('log')
              and public.can_see_borehole(split_part(name, '/', 1)));
