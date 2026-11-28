-- Applied to Supabase project "auto-unelgee" on 2026-11-28.
create extension if not exists pgcrypto with schema extensions;

-- ROLES ---------------------------------------------------------------
create type public.app_role as enum ('admin','uploader','appraiser','viewer','pending');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role public.app_role not null default 'pending',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid() and active), 'pending'::public.app_role)
$$;

create or replace function public.has_role(roles public.app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = any(roles)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists(select 1 from public.profiles) into first_user;
  insert into public.profiles(id, email, full_name, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          case when first_user then 'admin'::public.app_role
               else coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'pending') end);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- SETTINGS --------------------------------------------------------------
create table public.settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

insert into public.settings(key, value) values
('valuation', '{"first_year_depreciation":0.15,"annual_depreciation":0.10,"residual_floor":0.15,"expected_km_per_year":15000,
  "mileage_adj_per_1000km":0.003,"mileage_adj_cap":0.25,"comp_year_adj":0.06,"comp_mileage_adj_per_10000km":0.02,
  "weight_market":0.6,"weight_cost":0.4,"labor_rate":35000,
  "condition_factors":{"excellent":1.05,"good":1.0,"fair":0.9,"poor":0.78,"bad":0.6},"deduct_repairs":true}'),
('branding', '{"company_name":"","company_name_en":"","logo_url":"","stamp_url":"","address":"","phone":""}'),
('khur', '{"enabled":false}');

-- CASES -----------------------------------------------------------------
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','submitted','in_review','completed','rejected')),
  purpose text,
  owner_name text, owner_register text, owner_phone text, owner_address text,
  contract_no text, contract_date date, client_org text,
  plate_number text, vin text, chassis_no text,
  make text, model text, trim text, body_type text, color text,
  manufacture_year int, import_year int, mileage int,
  fuel_type text, engine_cc int, engine_type text, engine_no text,
  transmission text, drive_type text, steering text,
  seats int, doors int, country_of_origin text,
  certificate_no text, inspection_date date,
  notes text,
  khur_data jsonb,
  created_by uuid references public.profiles(id) default auth.uid(),
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.cases(status);
create index on public.cases(created_at desc);

create table public.case_files (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  kind text not null check (kind in ('photo','contract','document')),
  label text, path text not null, file_name text, mime text, size bigint,
  uploaded_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.case_files(case_id);

-- REPORTS (AU-YYYY-NNNN, numbering restarts every year) -------------------
create table public.report_counters (year int primary key, last_seq int not null default 0);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete restrict,
  report_year int not null default extract(year from now())::int,
  report_seq int,
  report_no text unique,
  status text not null default 'draft' check (status in ('draft','final')),
  valuation_date date not null default current_date,
  new_price numeric,
  condition_grade text default 'good',
  params jsonb,
  cost_value numeric, market_value numeric, repair_total numeric default 0, final_value numeric,
  stats jsonb,
  conclusion text,
  appraiser_id uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finalized_at timestamptz,
  unique(report_year, report_seq)
);
create index on public.reports(case_id);

create or replace function public.assign_report_no() returns trigger
language plpgsql security definer set search_path = public as $$
declare seq int;
begin
  insert into public.report_counters(year, last_seq) values (new.report_year, 1)
  on conflict (year) do update set last_seq = public.report_counters.last_seq + 1
  returning last_seq into seq;
  new.report_seq := seq;
  new.report_no := 'AU-' || new.report_year || '-' || lpad(seq::text, 4, '0');
  return new;
end $$;
create trigger reports_assign_no before insert on public.reports for each row execute function public.assign_report_no();

create or replace function public.lock_report_no() returns trigger language plpgsql as $$
begin
  new.report_no := old.report_no; new.report_seq := old.report_seq; new.report_year := old.report_year;
  new.updated_at := now();
  if old.status = 'final' and not public.has_role(array['admin']::public.app_role[]) then
    raise exception 'Final report can only be changed by admin';
  end if;
  return new;
end $$;
create trigger reports_lock_no before update on public.reports for each row execute function public.lock_report_no();

create table public.comparables (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  description text, year int, mileage int, price numeric, source text,
  created_at timestamptz not null default now()
);
create index on public.comparables(report_id);

create table public.repair_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  category text not null default 'part' check (category in ('part','labor','paint','other')),
  name text not null, qty numeric not null default 1, unit_price numeric not null default 0, labor_hours numeric not null default 0,
  created_at timestamptz not null default now()
);
create index on public.repair_items(report_id);

create or replace function public.touch_updated() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger cases_touch before update on public.cases for each row execute function public.touch_updated();

-- RLS -------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.cases enable row level security;
alter table public.case_files enable row level security;
alter table public.reports enable row level security;
alter table public.report_counters enable row level security;
alter table public.comparables enable row level security;
alter table public.repair_items enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.has_role(array['admin']::public.app_role[])) with check (public.has_role(array['admin']::public.app_role[]));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = public.my_role());

create policy settings_select on public.settings for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy settings_admin on public.settings for all to authenticated
  using (public.has_role(array['admin']::public.app_role[])) with check (public.has_role(array['admin']::public.app_role[]));

create policy cases_select on public.cases for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy cases_insert on public.cases for insert to authenticated
  with check (public.has_role(array['admin','uploader']::public.app_role[]));
create policy cases_update on public.cases for update to authenticated
  using (public.has_role(array['admin','appraiser']::public.app_role[])
         or (public.has_role(array['uploader']::public.app_role[]) and created_by = auth.uid() and status in ('draft','submitted','rejected')))
  with check (public.has_role(array['admin','appraiser','uploader']::public.app_role[]));
create policy cases_delete on public.cases for delete to authenticated
  using (public.has_role(array['admin']::public.app_role[])
         or (public.has_role(array['uploader']::public.app_role[]) and created_by = auth.uid() and status = 'draft'));

create policy files_select on public.case_files for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy files_insert on public.case_files for insert to authenticated
  with check (public.has_role(array['admin','uploader','appraiser']::public.app_role[]));
create policy files_delete on public.case_files for delete to authenticated
  using (public.has_role(array['admin']::public.app_role[]) or uploaded_by = auth.uid());

create policy reports_select on public.reports for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy reports_write on public.reports for insert to authenticated
  with check (public.has_role(array['admin','appraiser']::public.app_role[]));
create policy reports_update on public.reports for update to authenticated
  using (public.has_role(array['admin','appraiser']::public.app_role[])) with check (public.has_role(array['admin','appraiser']::public.app_role[]));
create policy reports_delete on public.reports for delete to authenticated
  using (public.has_role(array['admin']::public.app_role[]));

create policy counters_select on public.report_counters for select to authenticated
  using (public.has_role(array['admin']::public.app_role[]));

create policy comps_select on public.comparables for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy comps_write on public.comparables for all to authenticated
  using (public.has_role(array['admin','appraiser']::public.app_role[]) and exists(select 1 from public.reports r where r.id = report_id and (r.status='draft' or public.has_role(array['admin']::public.app_role[]))))
  with check (public.has_role(array['admin','appraiser']::public.app_role[]) and exists(select 1 from public.reports r where r.id = report_id and (r.status='draft' or public.has_role(array['admin']::public.app_role[]))));

create policy repairs_select on public.repair_items for select to authenticated
  using (public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy repairs_write on public.repair_items for all to authenticated
  using (public.has_role(array['admin','appraiser']::public.app_role[]) and exists(select 1 from public.reports r where r.id = report_id and (r.status='draft' or public.has_role(array['admin']::public.app_role[]))))
  with check (public.has_role(array['admin','appraiser']::public.app_role[]) and exists(select 1 from public.reports r where r.id = report_id and (r.status='draft' or public.has_role(array['admin']::public.app_role[]))));

-- STORAGE ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values ('case-files', 'case-files', false, 20971520)
on conflict (id) do nothing;
create policy "case files read" on storage.objects for select to authenticated
  using (bucket_id = 'case-files' and public.has_role(array['admin','uploader','appraiser','viewer']::public.app_role[]));
create policy "case files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'case-files' and public.has_role(array['admin','uploader','appraiser']::public.app_role[]));
create policy "case files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'case-files' and (public.has_role(array['admin']::public.app_role[]) or owner = auth.uid()));

-- ADMIN USER MANAGEMENT (no e-mail needed) -------------------------------
create or replace function public.admin_create_user(p_email text, p_password text, p_full_name text, p_role public.app_role)
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare uid uuid := gen_random_uuid();
begin
  if exists(select 1 from public.profiles) and not public.has_role(array['admin']::public.app_role[]) then
    raise exception 'Only admin can create users';
  end if;
  if length(p_password) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(p_email),
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_full_name, 'role', p_role),
    now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true),
    'email', now(), now(), now());
  update public.profiles set role = p_role, full_name = p_full_name where id = uid;
  return uid;
end $$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.has_role(array['admin']::public.app_role[]) then raise exception 'Only admin'; end if;
  if length(p_password) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_user;
end $$;

revoke execute on function public.admin_create_user(text,text,text,public.app_role) from anon, public;
revoke execute on function public.admin_set_password(uuid,text) from anon, public;
grant execute on function public.admin_create_user(text,text,text,public.app_role) to authenticated;
grant execute on function public.admin_set_password(uuid,text) to authenticated;
