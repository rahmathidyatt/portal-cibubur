-- Skema Supabase untuk Portal Brighton HUB Cibubur.
-- Jalankan seluruh file ini sekali di Supabase Dashboard → SQL Editor.
-- Aman dijalankan ulang (idempotent) untuk memperbarui fungsi & aturan.
--
-- Peran:
--   anon          = pengunjung portal (advisor). Boleh membaca data, membuat reservasi
--                   lewat fungsi create_*, dan membatalkan reservasinya sendiri dengan
--                   kode pembatalan (cancel_*).
--   authenticated = akun yang login. Hanya email yang terdaftar di tabel portal_admins
--                   yang boleh mengubah data (lihat bagian "Admin portal" di bawah).

create extension if not exists pgcrypto;

-- ===================================================================
-- Reservasi Dealing Room
-- ===================================================================
create table if not exists public.room_bookings (
  id           uuid primary key default gen_random_uuid(),
  room_id      text not null check (room_id in ('dealing-room-1', 'dealing-room-2')),
  booking_date date not null,
  slot_time    text not null,
  booked_by    text not null check (char_length(trim(booked_by)) between 2 and 80),
  agenda       text not null check (char_length(trim(agenda)) between 3 and 200),
  cancel_token uuid not null default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  unique (room_id, booking_date, slot_time)
);

-- ===================================================================
-- Pendaftaran floortime
-- ===================================================================
create table if not exists public.floortime_registrations (
  id             uuid primary key default gen_random_uuid(),
  shift_id       text not null check (shift_id in ('ft-pagi', 'ft-siang', 'ft-sore')),
  booking_date   date not null,
  advisor_name   text not null check (char_length(trim(advisor_name)) between 2 and 80),
  corridor_focus text not null check (char_length(trim(corridor_focus)) between 2 and 80),
  cancel_token   uuid not null default gen_random_uuid(),
  created_at     timestamptz not null default now()
);

create unique index if not exists floortime_unique_advisor
  on public.floortime_registrations (shift_id, booking_date, lower(advisor_name));

-- Kuota maksimal 3 advisor per sesi per tanggal (sama dengan quotaMax di aplikasi).
create or replace function public.enforce_floortime_quota()
returns trigger language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.shift_id || new.booking_date::text));
  if (select count(*) from public.floortime_registrations
      where shift_id = new.shift_id and booking_date = new.booking_date) >= 3 then
    raise exception 'Kuota sesi floortime sudah penuh';
  end if;
  return new;
end;
$$;

drop trigger if exists floortime_quota on public.floortime_registrations;
create trigger floortime_quota
  before insert on public.floortime_registrations
  for each row execute function public.enforce_floortime_quota();

-- ===================================================================
-- Konten yang dikelola admin
-- ===================================================================
create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(trim(title)) between 3 and 120),
  body       text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.business_managers (
  id         text primary key default gen_random_uuid()::text,
  name       text not null check (char_length(trim(name)) between 2 and 60),
  code       text not null unique check (code ~ '^[A-Z0-9]{2,10}$'),
  tier       text not null check (char_length(trim(tier)) between 3 and 40),
  -- Foto unggahan admin (data URL ±10–40 KB). NULL = foto bawaan aplikasi untuk id ini.
  photo_url  text check (photo_url is null or (photo_url like 'data:image/%' and char_length(photo_url) < 400000)),
  sort_order integer not null default 1000,
  created_at timestamptz not null default now()
);

-- Data awal 9 BM, hanya diisi saat tabel masih kosong (agar BM yang sudah dihapus admin
-- tidak muncul lagi ketika file ini dijalankan ulang). Foto bawaan: src/assets/managers/<id>.webp.
insert into public.business_managers (id, name, code, tier, sort_order)
select * from (values
  ('rudy',  'RUDY, CRA®',  'AUFZ', 'Brighton Warrior',  1),
  ('adolf', 'ADOLF, CRA®', 'WIID', 'Brighton Warrior',  2),
  ('vira',  'VIRA',        'AUTU', 'Brighton Warrior',  3),
  ('edah',  'EDAH, CRA®',  'DDOG', 'Brighton Warrior',  4),
  ('risda', 'RISDA, CRA®', 'TRVG', 'Brighton Champion', 5),
  ('vee',   'VEE, CRA®',   'BMWD', 'Brighton Vision',   6),
  ('moren', 'MOREN',       'VNIL', 'Brighton Champion', 7),
  ('ade',   'ADE',         'FRJU', 'Brighton Winner',   8),
  ('toni',  'TONI, CRA®',  'ACYS', 'Brighton Priority', 9)
) as seed(id, name, code, tier, sort_order)
where not exists (select 1 from public.business_managers);

-- ===================================================================
-- Fungsi untuk pengunjung (dijalankan sebagai pemilik tabel)
-- ===================================================================
create or replace function public.create_room_booking(
  p_room_id text, p_date date, p_slot_time text, p_booked_by text, p_agenda text
) returns json
language plpgsql security definer set search_path = public as $$
declare v_row public.room_bookings;
begin
  if p_date < (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal sudah lewat';
  end if;
  insert into public.room_bookings (room_id, booking_date, slot_time, booked_by, agenda)
  values (p_room_id, p_date, p_slot_time, trim(p_booked_by), trim(p_agenda))
  returning * into v_row;
  return json_build_object('id', v_row.id, 'cancel_token', v_row.cancel_token);
end;
$$;

create or replace function public.cancel_room_booking(p_id uuid, p_token uuid)
returns boolean
language sql security definer set search_path = public as $$
  with deleted as (
    delete from public.room_bookings where id = p_id and cancel_token = p_token returning 1
  )
  select exists (select 1 from deleted);
$$;

create or replace function public.create_floortime_registration(
  p_shift_id text, p_date date, p_advisor_name text, p_corridor_focus text
) returns json
language plpgsql security definer set search_path = public as $$
declare v_row public.floortime_registrations;
begin
  if p_date < (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal sudah lewat';
  end if;
  insert into public.floortime_registrations (shift_id, booking_date, advisor_name, corridor_focus)
  values (p_shift_id, p_date, trim(p_advisor_name), trim(p_corridor_focus))
  returning * into v_row;
  return json_build_object('id', v_row.id, 'cancel_token', v_row.cancel_token);
end;
$$;

create or replace function public.cancel_floortime_registration(p_id uuid, p_token uuid)
returns boolean
language sql security definer set search_path = public as $$
  with deleted as (
    delete from public.floortime_registrations where id = p_id and cancel_token = p_token returning 1
  )
  select exists (select 1 from deleted);
$$;

revoke all on function public.create_room_booking(text, date, text, text, text) from public;
revoke all on function public.cancel_room_booking(uuid, uuid) from public;
revoke all on function public.create_floortime_registration(text, date, text, text) from public;
revoke all on function public.cancel_floortime_registration(uuid, uuid) from public;
grant execute on function public.create_room_booking(text, date, text, text, text) to anon, authenticated;
grant execute on function public.cancel_room_booking(uuid, uuid) to anon, authenticated;
grant execute on function public.create_floortime_registration(text, date, text, text) to anon, authenticated;
grant execute on function public.cancel_floortime_registration(uuid, uuid) to anon, authenticated;

-- ===================================================================
-- Hak akses kolom: kode pembatalan tidak boleh terbaca oleh siapa pun lewat API
-- ===================================================================
revoke all on public.room_bookings, public.floortime_registrations from anon, authenticated;
grant select (id, room_id, booking_date, slot_time, booked_by, agenda, created_at)
  on public.room_bookings to anon, authenticated;
grant select (id, shift_id, booking_date, advisor_name, corridor_focus, created_at)
  on public.floortime_registrations to anon, authenticated;
grant delete on public.room_bookings, public.floortime_registrations to authenticated;

revoke all on public.announcements, public.business_managers from anon, authenticated;
grant select on public.announcements, public.business_managers to anon, authenticated;
grant insert, update, delete on public.announcements, public.business_managers to authenticated;

-- ===================================================================
-- Admin portal: hanya email di tabel ini yang boleh mengubah data.
-- Tambah admin:  insert into public.portal_admins(email) values ('nama@domain.com');
-- ===================================================================
create table if not exists public.portal_admins (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.portal_admins enable row level security;
revoke all on public.portal_admins from anon, authenticated;

create or replace function public.is_portal_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.portal_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_portal_admin() from public, anon;
grant execute on function public.is_portal_admin() to authenticated;

-- ===================================================================
-- Row Level Security
-- ===================================================================
alter table public.room_bookings enable row level security;
alter table public.floortime_registrations enable row level security;
alter table public.announcements enable row level security;
alter table public.business_managers enable row level security;

-- Hapus kebijakan lama dari versi skema sebelumnya.
drop policy if exists "anon read room_bookings" on public.room_bookings;
drop policy if exists "anon insert room_bookings" on public.room_bookings;
drop policy if exists "anon read floortime" on public.floortime_registrations;
drop policy if exists "anon insert floortime" on public.floortime_registrations;

drop policy if exists "read room_bookings" on public.room_bookings;
create policy "read room_bookings" on public.room_bookings
  for select to anon, authenticated using (true);
drop policy if exists "admin delete room_bookings" on public.room_bookings;
create policy "admin delete room_bookings" on public.room_bookings
  for delete to authenticated using (public.is_portal_admin());

drop policy if exists "read floortime" on public.floortime_registrations;
create policy "read floortime" on public.floortime_registrations
  for select to anon, authenticated using (true);
drop policy if exists "admin delete floortime" on public.floortime_registrations;
create policy "admin delete floortime" on public.floortime_registrations
  for delete to authenticated using (public.is_portal_admin());

do $$
declare t text;
begin
  foreach t in array array['announcements', 'business_managers'] loop
    execute format('drop policy if exists "read %1$s" on public.%1$I', t);
    execute format('create policy "read %1$s" on public.%1$I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "admin write %1$s" on public.%1$I', t);
    execute format('drop policy if exists "admin insert %1$s" on public.%1$I', t);
    execute format('create policy "admin insert %1$s" on public.%1$I for insert to authenticated with check (public.is_portal_admin())', t);
    execute format('drop policy if exists "admin update %1$s" on public.%1$I', t);
    execute format('create policy "admin update %1$s" on public.%1$I for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin())', t);
    execute format('drop policy if exists "admin delete %1$s" on public.%1$I', t);
    execute format('create policy "admin delete %1$s" on public.%1$I for delete to authenticated using (public.is_portal_admin())', t);
  end loop;
end;
$$;

-- ===================================================================
-- Floor Time Scheduler: jadwal bulanan yang diterbitkan staf + request advisor
-- ===================================================================
create table if not exists public.floortime_schedules (
  id               uuid primary key default gen_random_uuid(),
  year             integer not null check (year between 2024 and 2100),
  month            integer not null check (month between 1 and 12),
  data             jsonb not null,
  request_deadline timestamptz not null,
  published_at     timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (year, month)
);

create table if not exists public.floortime_change_requests (
  id          uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.floortime_schedules(id) on delete cascade,
  agent_id    text not null,
  agent_name  text not null check (char_length(agent_name) between 1 and 120),
  from_slot   text,
  to_slot     text not null,
  reason      text not null check (char_length(trim(reason)) between 3 and 200),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create index if not exists floortime_change_requests_schedule_idx
  on public.floortime_change_requests (schedule_id, created_at desc);
create unique index if not exists floortime_change_requests_pending_unique
  on public.floortime_change_requests (schedule_id, agent_id, to_slot) where status = 'pending';

-- Advisor mengajukan request lewat fungsi ini; batas waktu ditegakkan di database.
create or replace function public.submit_floortime_request(
  p_schedule_id uuid, p_agent_id text, p_from_slot text, p_to_slot text, p_reason text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_schedule public.floortime_schedules;
  v_agent jsonb;
  v_id uuid;
begin
  select * into v_schedule from public.floortime_schedules where id = p_schedule_id;
  if not found then
    raise exception 'Jadwal tidak ditemukan';
  end if;
  if now() > v_schedule.request_deadline then
    raise exception 'Batas waktu request sudah lewat';
  end if;
  select a into v_agent from jsonb_array_elements(v_schedule.data -> 'agents') a
    where a ->> 'id' = p_agent_id limit 1;
  if v_agent is null then
    raise exception 'Agen tidak ada di jadwal';
  end if;
  if not exists (select 1 from jsonb_array_elements(v_schedule.data -> 'slots') s where s ->> 'key' = p_to_slot) then
    raise exception 'Slot tujuan tidak ada di jadwal';
  end if;
  if p_from_slot is not null and not exists (
    select 1 from jsonb_array_elements(coalesce(v_schedule.data -> 'assignments' -> p_from_slot, '[]'::jsonb)) e
    where e ->> 'agentId' = p_agent_id
  ) then
    raise exception 'Jadwal asal tidak ditemukan untuk agen ini';
  end if;
  insert into public.floortime_change_requests (schedule_id, agent_id, agent_name, from_slot, to_slot, reason)
  values (
    p_schedule_id,
    p_agent_id,
    case when coalesce(v_agent ->> 'code', '') <> ''
      then (v_agent ->> 'name') || ' (' || (v_agent ->> 'code') || ')'
      else v_agent ->> 'name' end,
    p_from_slot,
    p_to_slot,
    trim(p_reason)
  )
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'Request yang sama masih menunggu keputusan admin';
end;
$$;
revoke all on function public.submit_floortime_request(uuid, text, text, text, text) from public;
grant execute on function public.submit_floortime_request(uuid, text, text, text, text) to anon, authenticated;

revoke all on public.floortime_schedules, public.floortime_change_requests from anon, authenticated;
grant select on public.floortime_schedules to anon, authenticated;
grant insert, update, delete on public.floortime_schedules to authenticated;
-- Alasan request hanya terbaca akun yang login (admin).
grant select (id, schedule_id, agent_id, agent_name, from_slot, to_slot, status, created_at, decided_at)
  on public.floortime_change_requests to anon, authenticated;
grant select (reason) on public.floortime_change_requests to authenticated;
grant update, delete on public.floortime_change_requests to authenticated;

alter table public.floortime_schedules enable row level security;
alter table public.floortime_change_requests enable row level security;

drop policy if exists "read floortime_schedules" on public.floortime_schedules;
create policy "read floortime_schedules" on public.floortime_schedules
  for select to anon, authenticated using (true);
drop policy if exists "admin insert floortime_schedules" on public.floortime_schedules;
create policy "admin insert floortime_schedules" on public.floortime_schedules
  for insert to authenticated with check (public.is_portal_admin());
drop policy if exists "admin update floortime_schedules" on public.floortime_schedules;
create policy "admin update floortime_schedules" on public.floortime_schedules
  for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin delete floortime_schedules" on public.floortime_schedules;
create policy "admin delete floortime_schedules" on public.floortime_schedules
  for delete to authenticated using (public.is_portal_admin());

drop policy if exists "read floortime_change_requests" on public.floortime_change_requests;
create policy "read floortime_change_requests" on public.floortime_change_requests
  for select to anon, authenticated using (true);
drop policy if exists "admin update floortime_change_requests" on public.floortime_change_requests;
create policy "admin update floortime_change_requests" on public.floortime_change_requests
  for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin delete floortime_change_requests" on public.floortime_change_requests;
create policy "admin delete floortime_change_requests" on public.floortime_change_requests
  for delete to authenticated using (public.is_portal_admin());

-- ---------------------------------------------------------------------
-- Ulang tahun agen (tanpa tahun lahir) — dibaca publik untuk pengingat
-- beranda, diubah hanya oleh admin portal.
-- ---------------------------------------------------------------------
create table if not exists public.agent_birthdays (
  code text primary key check (code ~ '^[A-Z0-9]{2,12}$'),
  name text not null check (char_length(name) between 1 and 80),
  birth_month smallint not null check (birth_month between 1 and 12),
  birth_day smallint not null check (birth_day between 1 and 31),
  updated_at timestamptz not null default now()
);

revoke all on public.agent_birthdays from anon, authenticated;
grant select on public.agent_birthdays to anon, authenticated;
grant insert, update, delete on public.agent_birthdays to authenticated;
alter table public.agent_birthdays enable row level security;

drop policy if exists "read agent_birthdays" on public.agent_birthdays;
create policy "read agent_birthdays" on public.agent_birthdays
  for select to anon, authenticated using (true);
drop policy if exists "admin insert agent_birthdays" on public.agent_birthdays;
create policy "admin insert agent_birthdays" on public.agent_birthdays
  for insert to authenticated with check (public.is_portal_admin());
drop policy if exists "admin update agent_birthdays" on public.agent_birthdays;
create policy "admin update agent_birthdays" on public.agent_birthdays
  for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin delete agent_birthdays" on public.agent_birthdays;
create policy "admin delete agent_birthdays" on public.agent_birthdays
  for delete to authenticated using (public.is_portal_admin());

-- ---------------------------------------------------------------------
-- Statistik kunjungan. Tabel tertutup; tulis lewat record_page_view,
-- baca ringkasan lewat page_view_stats (khusus admin).
-- ---------------------------------------------------------------------
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  path text not null default '' check (char_length(path) <= 64),
  viewed_at timestamptz not null default now()
);
create index if not exists page_views_viewed_at_idx on public.page_views (viewed_at);
create index if not exists page_views_visitor_idx on public.page_views (visitor_id, viewed_at);

revoke all on public.page_views from anon, authenticated;
alter table public.page_views enable row level security;

create or replace function public.record_page_view(p_visitor text, p_path text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_visitor is null or char_length(p_visitor) not between 8 and 64 then
    return;
  end if;
  -- Batas wajar per pengunjung agar angka tidak bisa digelembungkan.
  if (select count(*) from public.page_views
      where visitor_id = p_visitor and viewed_at > now() - interval '1 day') >= 50 then
    return;
  end if;
  insert into public.page_views (visitor_id, path)
  values (p_visitor, left(coalesce(p_path, ''), 64));
end;
$$;
revoke all on function public.record_page_view(text, text) from public;
grant execute on function public.record_page_view(text, text) to anon, authenticated;

create or replace function public.page_view_stats(p_days int default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_days int := least(greatest(coalesce(p_days, 14), 1), 90);
  v_result jsonb;
begin
  if not public.is_portal_admin() then
    raise exception 'Statistik hanya untuk admin portal';
  end if;
  with v as (
    select visitor_id, (viewed_at at time zone 'Asia/Jakarta')::date as d from public.page_views
  ),
  days as (
    select generate_series(v_today - (v_days - 1), v_today, interval '1 day')::date as d
  ),
  daily as (
    select days.d, count(v.visitor_id) as views, count(distinct v.visitor_id) as visitors
    from days left join v on v.d = days.d
    group by days.d order by days.d
  )
  select jsonb_build_object(
    'totalViews', (select count(*) from v),
    'uniqueVisitors', (select count(distinct visitor_id) from v),
    'todayViews', (select count(*) from v where d = v_today),
    'todayVisitors', (select count(distinct visitor_id) from v where d = v_today),
    'last7Views', (select count(*) from v where d > v_today - 7),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object(
                'date', to_char(d, 'YYYY-MM-DD'), 'views', views, 'visitors', visitors) order by d), '[]'::jsonb)
              from daily)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.page_view_stats(int) from public, anon;
grant execute on function public.page_view_stats(int) to authenticated;

-- ---------------------------------------------------------------------
-- Jingle Brighton: diputar di portal, dikelola admin.
-- Lagu bawaan ada di public/jingles/ (url relatif); unggahan admin
-- disimpan di Storage bucket "jingles" (url publik + storage_path).
-- ---------------------------------------------------------------------
create table if not exists public.jingles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  url text not null check (char_length(url) between 1 and 500),
  storage_path text check (storage_path is null or char_length(storage_path) <= 200),
  sort_order int not null default 100,
  created_at timestamptz not null default now()
);

-- Lagu bawaan hanya diisi saat tabel masih kosong.
insert into public.jingles (title, url, sort_order)
select * from (values
  ('Rise and Multiply', 'jingles/rise-and-multiply.mp3', 1),
  ('Together Greater', 'jingles/together-greater.mp3', 2),
  ('Selalu Melangkah', 'jingles/selalu-melangkah.mp3', 3),
  ('United for Impact', 'jingles/united-for-impact.mp3', 4),
  ('Mimpi Jadi Nyata', 'jingles/mimpi-jadi-nyata.mp3', 5)
) as v(title, url, sort_order)
where not exists (select 1 from public.jingles);

revoke all on public.jingles from anon, authenticated;
grant select on public.jingles to anon, authenticated;
grant insert, update, delete on public.jingles to authenticated;
alter table public.jingles enable row level security;

drop policy if exists "read jingles" on public.jingles;
create policy "read jingles" on public.jingles
  for select to anon, authenticated using (true);
drop policy if exists "admin insert jingles" on public.jingles;
create policy "admin insert jingles" on public.jingles
  for insert to authenticated with check (public.is_portal_admin());
drop policy if exists "admin update jingles" on public.jingles;
create policy "admin update jingles" on public.jingles
  for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin delete jingles" on public.jingles;
create policy "admin delete jingles" on public.jingles
  for delete to authenticated using (public.is_portal_admin());


-- Storage bucket untuk jingle unggahan admin (khusus Supabase).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jingles', 'jingles', true, 15728640, array['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin upload jingles" on storage.objects;
create policy "admin upload jingles" on storage.objects
  for insert to authenticated with check (bucket_id = 'jingles' and public.is_portal_admin());
drop policy if exists "admin delete jingle files" on storage.objects;
create policy "admin delete jingle files" on storage.objects
  for delete to authenticated using (bucket_id = 'jingles' and public.is_portal_admin());
drop policy if exists "admin read jingle files" on storage.objects;
create policy "admin read jingle files" on storage.objects
  for select to authenticated using (bucket_id = 'jingles' and public.is_portal_admin());

-- ---------------------------------------------------------------------
-- Statistik v2: sesi, perangkat, halaman. Satu baris = satu halaman yang
-- dibuka dalam satu sesi; kunjungan = jumlah sesi.
-- ---------------------------------------------------------------------
alter table public.page_views add column if not exists session_id text
  check (session_id is null or char_length(session_id) between 8 and 64);
alter table public.page_views add column if not exists device text
  check (device is null or device in ('mobile', 'tablet', 'desktop'));
create index if not exists page_views_session_idx on public.page_views (session_id);

drop function if exists public.record_page_view(text, text);
create or replace function public.record_page_view(
  p_visitor text,
  p_path text default '',
  p_session text default null,
  p_device text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_visitor is null or char_length(p_visitor) not between 8 and 64 then
    return;
  end if;
  if (select count(*) from public.page_views
      where visitor_id = p_visitor and viewed_at > now() - interval '1 day') >= 300 then
    return;
  end if;
  insert into public.page_views (visitor_id, path, session_id, device)
  values (
    p_visitor,
    left(coalesce(p_path, ''), 64),
    case when char_length(p_session) between 8 and 64 then p_session end,
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device end
  );
end;
$$;
revoke all on function public.record_page_view(text, text, text, text) from public;
grant execute on function public.record_page_view(text, text, text, text) to anon, authenticated;

create or replace function public.page_view_stats(p_days int default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_days int := least(greatest(coalesce(p_days, 14), 1), 365);
  v_from date := v_today - (v_days - 1);
  v_result jsonb;
begin
  if not public.is_portal_admin() then
    raise exception 'Statistik hanya untuk admin portal';
  end if;
  with hits as (
    select visitor_id,
           coalesce(session_id, 'row-' || id::text) as sid,
           nullif(path, '') as path,
           device,
           viewed_at at time zone 'Asia/Jakarta' as local_at,
           (viewed_at at time zone 'Asia/Jakarta')::date as d
    from public.page_views
  ),
  sessions as (
    select sid, min(visitor_id) as visitor_id, min(local_at) as started, min(d) as d,
           max(device) as device
    from hits group by sid
  ),
  days as (
    select generate_series(v_from, v_today, interval '1 day')::date as d
  ),
  daily as (
    select days.d, count(s.sid) as visits, count(distinct s.visitor_id) as visitors
    from days left join sessions s on s.d = days.d
    group by days.d
  )
  select jsonb_build_object(
    'rangeDays', v_days,
    'totalViews', (select count(*) from sessions),
    'uniqueVisitors', (select count(distinct visitor_id) from sessions),
    'todayViews', (select count(*) from sessions where d = v_today),
    'todayVisitors', (select count(distinct visitor_id) from sessions where d = v_today),
    'last7Views', (select count(*) from sessions where d > v_today - 7),
    'rangeViews', (select count(*) from sessions where d >= v_from),
    'rangeVisitors', (select count(distinct visitor_id) from sessions where d >= v_from),
    'prevRangeViews', (select count(*) from sessions where d >= v_from - v_days and d < v_from),
    'pageViews', (select count(*) from hits where d >= v_from),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object(
                'date', to_char(d, 'YYYY-MM-DD'), 'views', visits, 'visitors', visitors) order by d), '[]'::jsonb)
              from daily),
    'topPages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n) order by n desc, path), '[]'::jsonb)
                 from (select coalesce(path, 'beranda') as path, count(*) as n from hits
                       where d >= v_from group by 1 order by 2 desc, 1 limit 8) t),
    'hours', (select jsonb_agg(coalesce(n, 0) order by h)
              from generate_series(0, 23) h
              left join (select extract(hour from started)::int as hr, count(*) as n
                         from sessions where d >= v_from group by 1) x on x.hr = h),
    'devices', (select jsonb_build_object(
                  'mobile', count(*) filter (where device = 'mobile'),
                  'tablet', count(*) filter (where device = 'tablet'),
                  'desktop', count(*) filter (where device = 'desktop'),
                  'unknown', count(*) filter (where device is null))
                from sessions where d >= v_from)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.page_view_stats(int) from public, anon;
grant execute on function public.page_view_stats(int) to authenticated;

-- ---------------------------------------------------------------------
-- Training Brighton & Nota Medpro: data internal, khusus admin portal.
-- Tidak ada akses anon sama sekali.
-- ---------------------------------------------------------------------
create table if not exists public.training_agents (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  scores jsonb not null default '{}'::jsonb,
  pending jsonb not null default '{}'::jsonb,
  graduated boolean not null default false,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.medpro_notas (
  id uuid primary key default gen_random_uuid(),
  nota_date date not null,
  invoice text not null unique check (char_length(invoice) between 5 and 60),
  banner integer not null default 0 check (banner >= 0),
  branding integer not null default 0 check (branding >= 0),
  checked boolean not null default false,
  paid_on date,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists medpro_notas_paid_idx on public.medpro_notas (paid_on);

create table if not exists public.medpro_drops (
  id uuid primary key default gen_random_uuid(),
  drop_date date not null,
  office text not null check (char_length(office) between 1 and 60),
  nota_no text not null check (char_length(nota_no) between 1 and 60),
  amount integer not null default 0 check (amount >= 0),
  checked boolean not null default false,
  paid_on date,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (nota_no, drop_date)
);

do $$
declare t text;
begin
  foreach t in array array['training_agents', 'medpro_notas', 'medpro_drops'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admin all %s" on public.%I', t, t);
    execute format(
      'create policy "admin all %s" on public.%I for all to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin())',
      t, t);
  end loop;
end $$;

-- Pengumuman berulang mingguan (1 = Senin … 7 = Minggu; null = sekali).
-- Pengumuman "Co-Broking Day" (setiap Senin) diisi sekali lewat migrasi dan bisa dihapus admin.
alter table public.announcements add column if not exists repeat_weekday smallint
  check (repeat_weekday is null or repeat_weekday between 1 and 7);

-- ------------------------------------------------------------------
-- Minbur (bot FAQ "admin cibubur")
-- minbur_faq: tanya-jawab yang diajarkan admin (dibaca semua orang).
-- minbur_unanswered: pertanyaan yang belum bisa dijawab (dicatat lewat fungsi, dibaca admin).
-- ------------------------------------------------------------------
create table if not exists public.minbur_faq (
  id uuid primary key default gen_random_uuid(),
  keywords text not null check (char_length(keywords) between 2 and 300),
  answer text not null check (char_length(answer) between 2 and 1500),
  link_label text check (link_label is null or char_length(link_label) <= 60),
  link_url text check (link_url is null or (char_length(link_url) <= 500 and link_url ~ '^(https?://|#)')),
  created_at timestamptz not null default now()
);
grant select on public.minbur_faq to anon, authenticated;
grant insert, update, delete on public.minbur_faq to authenticated;
alter table public.minbur_faq enable row level security;
drop policy if exists "read minbur_faq" on public.minbur_faq;
create policy "read minbur_faq" on public.minbur_faq for select to anon, authenticated using (true);
drop policy if exists "admin all minbur_faq" on public.minbur_faq;
create policy "admin all minbur_faq" on public.minbur_faq for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

create table if not exists public.minbur_unanswered (
  id bigint generated always as identity primary key,
  question text not null check (char_length(question) between 1 and 200),
  asked_at timestamptz not null default now()
);
create index if not exists minbur_unanswered_asked_idx on public.minbur_unanswered (asked_at);
revoke all on public.minbur_unanswered from anon;
grant select, delete on public.minbur_unanswered to authenticated;
alter table public.minbur_unanswered enable row level security;
drop policy if exists "admin all minbur_unanswered" on public.minbur_unanswered;
create policy "admin all minbur_unanswered" on public.minbur_unanswered for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

create or replace function public.record_minbur_question(p_question text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := left(btrim(coalesce(p_question, '')), 200);
begin
  if char_length(v_q) < 2 then
    return;
  end if;
  -- Pertanyaan sama dalam 7 hari terakhir tidak dicatat ulang; batas wajar 300 per hari.
  if exists (select 1 from public.minbur_unanswered
             where lower(question) = lower(v_q) and asked_at > now() - interval '7 days') then
    return;
  end if;
  if (select count(*) from public.minbur_unanswered where asked_at > now() - interval '1 day') >= 300 then
    return;
  end if;
  insert into public.minbur_unanswered (question) values (v_q);
end;
$$;
revoke all on function public.record_minbur_question(text) from public;
grant execute on function public.record_minbur_question(text) to anon, authenticated;

-- ------------------------------------------------------------------
-- Report Bright Day (khusus admin). Laporan & foto disimpan 2 bulan,
-- yang lebih lama dibersihkan otomatis saat admin membuka menu.
-- ------------------------------------------------------------------
create table if not exists public.bright_day_reports (
  id uuid primary key,
  created_at timestamptz not null default now(),
  event_date date,
  report jsonb not null check (octet_length(report::text) <= 100000)
);
create index if not exists bright_day_reports_created_idx on public.bright_day_reports (created_at);
revoke all on public.bright_day_reports from anon;
grant select, insert, update, delete on public.bright_day_reports to authenticated;
alter table public.bright_day_reports enable row level security;
drop policy if exists "admin all bright_day_reports" on public.bright_day_reports;
create policy "admin all bright_day_reports" on public.bright_day_reports for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bright-day', 'bright-day', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "admin bright-day objects" on storage.objects;
create policy "admin bright-day objects" on storage.objects for all to authenticated
  using (bucket_id = 'bright-day' and public.is_portal_admin())
  with check (bucket_id = 'bright-day' and public.is_portal_admin());

-- ------------------------------------------------------------------
-- Closing agen: tampil di beranda (dibaca publik), diubah admin.
-- Flyer disimpan di bucket publik "closing-flyers".
-- ------------------------------------------------------------------
create table if not exists public.closings (
  id uuid primary key,
  closing_date date not null,
  created_at timestamptz not null default now(),
  data jsonb not null check (octet_length(data::text) <= 20000)
);
create index if not exists closings_date_idx on public.closings (closing_date);
grant select on public.closings to anon, authenticated;
grant insert, update, delete on public.closings to authenticated;
alter table public.closings enable row level security;
drop policy if exists "read closings" on public.closings;
create policy "read closings" on public.closings for select to anon, authenticated using (true);
drop policy if exists "admin all closings" on public.closings;
create policy "admin all closings" on public.closings for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('closing-flyers', 'closing-flyers', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "admin closing-flyers objects" on storage.objects;
create policy "admin closing-flyers objects" on storage.objects for all to authenticated
  using (bucket_id = 'closing-flyers' and public.is_portal_admin())
  with check (bucket_id = 'closing-flyers' and public.is_portal_admin());

-- Tahun lahir agen: terpisah dari agent_birthdays (publik) dan hanya bisa dibaca admin (BC WOF).
create table if not exists public.agent_birth_years (
  code text primary key check (code ~ '^[A-Z0-9]{2,12}$'),
  birth_year smallint not null check (birth_year between 1900 and 2100),
  updated_at timestamptz not null default now()
);
revoke all on public.agent_birth_years from anon;
grant select, insert, update, delete on public.agent_birth_years to authenticated;
alter table public.agent_birth_years enable row level security;
drop policy if exists "admin all agent_birth_years" on public.agent_birth_years;
create policy "admin all agent_birth_years" on public.agent_birth_years for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

-- Training: L/P untuk sapaan BC (Bapak/Ibu) & batch berikutnya yang diatur admin (satu baris).
alter table public.training_agents add column if not exists gender text check (gender is null or gender in ('L', 'P'));
create table if not exists public.training_batch (
  id smallint primary key default 1 check (id = 1),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  updated_at timestamptz not null default now()
);
revoke all on public.training_batch from anon, authenticated;
grant select, insert, update on public.training_batch to authenticated;
alter table public.training_batch enable row level security;
drop policy if exists "admin all training_batch" on public.training_batch;
create policy "admin all training_batch" on public.training_batch for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

-- ------------------------------------------------------------------
-- Gemini (edge function minbur-ai) & pengaturan portal.
-- portal_settings      : pengaturan kecil (mis. ucapan ulang tahun), dibaca semua, diubah admin.
-- content_translations : cache terjemahan ID → EN, hanya diakses edge function (service role).
-- minbur_unanswered.ai_answer : jawaban Gemini untuk ditinjau admin & dijadikan FAQ resmi.
-- ------------------------------------------------------------------
create table if not exists public.portal_settings (
  key text primary key check (char_length(key) between 1 and 60),
  value jsonb not null check (octet_length(value::text) <= 5000),
  updated_at timestamptz not null default now()
);
grant select on public.portal_settings to anon, authenticated;
grant insert, update, delete on public.portal_settings to authenticated;
alter table public.portal_settings enable row level security;
drop policy if exists "read portal_settings" on public.portal_settings;
create policy "read portal_settings" on public.portal_settings for select to anon, authenticated using (true);
drop policy if exists "admin all portal_settings" on public.portal_settings;
create policy "admin all portal_settings" on public.portal_settings for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

create table if not exists public.content_translations (
  hash text not null,
  lang text not null check (lang in ('en')),
  source text not null check (char_length(source) <= 2000),
  translated text not null check (char_length(translated) <= 4000),
  created_at timestamptz not null default now(),
  primary key (hash, lang)
);
revoke all on public.content_translations from anon, authenticated;
alter table public.content_translations enable row level security;

alter table public.minbur_unanswered add column if not exists ai_answer text
  check (ai_answer is null or char_length(ai_answer) <= 1500);

create or replace function public.record_minbur_ai_answer(p_question text, p_answer text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := left(btrim(coalesce(p_question, '')), 200);
begin
  if char_length(v_q) < 1 then
    return;
  end if;
  if exists (select 1 from public.minbur_unanswered
             where lower(question) = lower(v_q) and asked_at > now() - interval '7 days') then
    return;
  end if;
  if (select count(*) from public.minbur_unanswered where asked_at > now() - interval '1 day') >= 300 then
    return;
  end if;
  insert into public.minbur_unanswered (question, ai_answer) values (v_q, left(p_answer, 1500));
end;
$$;
revoke all on function public.record_minbur_ai_answer(text, text) from public, anon, authenticated;
grant execute on function public.record_minbur_ai_answer(text, text) to service_role;

-- ------------------------------------------------------------------
-- Notes (catatan ala Google Keep, khusus admin).
-- Catatan di sampah tidak dihapus otomatis; hanya admin yang menghapus permanen.
-- ------------------------------------------------------------------
create table if not exists public.note_labels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 50),
  created_at timestamptz not null default now()
);
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 20000),
  is_checklist boolean not null default false,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and octet_length(items::text) <= 50000),
  color text not null default 'default' check (char_length(color) <= 20),
  label_ids uuid[] not null default '{}',
  pinned boolean not null default false,
  status text not null default 'active' check (status in ('active', 'archived', 'trashed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_status_idx on public.notes (status, pinned, updated_at desc);
revoke all on public.note_labels, public.notes from anon;
grant select, insert, update, delete on public.note_labels, public.notes to authenticated;
alter table public.note_labels enable row level security;
alter table public.notes enable row level security;
drop policy if exists "admin all note_labels" on public.note_labels;
create policy "admin all note_labels" on public.note_labels for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin all notes" on public.notes;
create policy "admin all notes" on public.notes for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

-- ------------------------------------------------------------------
-- BC terjadwal (khusus admin): pesan WhatsApp yang dikirim admin dengan satu sentuhan
-- saat waktunya tiba. Notifikasi ke HP lewat Web Push (edge function bc-notify).
-- ------------------------------------------------------------------
create table if not exists public.bc_targets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  phone text check (phone is null or phone ~ '^[0-9]{8,16}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.bc_schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  message text not null default '' check (char_length(message) <= 6000),
  kind text not null default 'manual' check (kind in ('manual', 'training-reminder', 'training-group', 'floortime-group', 'birthday-group')),
  target_id uuid references public.bc_targets(id) on delete set null,
  next_at timestamptz not null,
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly')),
  status text not null default 'active' check (status in ('active', 'done', 'cancelled')),
  source_key text unique,
  notified_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bc_schedules_due_idx on public.bc_schedules (status, next_at);
create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
revoke all on public.bc_targets, public.bc_schedules, public.push_subscriptions from anon;
grant select, insert, update, delete on public.bc_targets, public.bc_schedules, public.push_subscriptions to authenticated;
alter table public.bc_targets enable row level security;
alter table public.bc_schedules enable row level security;
alter table public.push_subscriptions enable row level security;
drop policy if exists "admin all bc_targets" on public.bc_targets;
create policy "admin all bc_targets" on public.bc_targets for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin all bc_schedules" on public.bc_schedules;
create policy "admin all bc_schedules" on public.bc_schedules for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());
drop policy if exists "admin all push_subscriptions" on public.push_subscriptions;
create policy "admin all push_subscriptions" on public.push_subscriptions for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

-- ------------------------------------------------------------------
-- Closing Reward Booster (Agustus–Desember 2026): catatan klaim per agen per closing.
-- ------------------------------------------------------------------
create table if not exists public.closing_reward_claims (
  closing_id uuid not null references public.closings(id) on delete cascade,
  agent_key text not null check (char_length(agent_key) between 1 and 160),
  claimed_by text not null check (char_length(claimed_by) between 1 and 120),
  claimed_at date not null default ((now() at time zone 'Asia/Jakarta')::date),
  created_at timestamptz not null default now(),
  primary key (closing_id, agent_key)
);
revoke all on public.closing_reward_claims from anon;
grant select, insert, update, delete on public.closing_reward_claims to authenticated;
alter table public.closing_reward_claims enable row level security;
drop policy if exists "admin all closing_reward_claims" on public.closing_reward_claims;
create policy "admin all closing_reward_claims" on public.closing_reward_claims for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());

-- ------------------------------------------------------------------
-- Catatan pemakaian Gemini (ditulis edge function minbur-ai, dibaca admin di Analisis).
-- ------------------------------------------------------------------
create table if not exists public.ai_usage_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  mode text not null check (char_length(mode) <= 20),
  model text not null check (char_length(model) <= 80),
  status text not null check (status in ('ok', 'busy', 'rate_limit', 'timeout', 'error')),
  http_status int,
  duration_ms int,
  fallback boolean not null default false,
  question text check (question is null or char_length(question) <= 200)
);
create index if not exists ai_usage_log_created_idx on public.ai_usage_log (created_at desc);
revoke all on public.ai_usage_log from anon, authenticated;
grant select on public.ai_usage_log to authenticated;
alter table public.ai_usage_log enable row level security;
drop policy if exists "admin read ai_usage_log" on public.ai_usage_log;
create policy "admin read ai_usage_log" on public.ai_usage_log for select to authenticated using (public.is_portal_admin());

-- ===================================================================
-- Pencapaian kantor di beranda (poster penghargaan). Terbaru di depan (period_end).
-- ===================================================================
create table if not exists public.achievements (
  id           text primary key default gen_random_uuid()::text,
  award        text not null check (char_length(trim(award)) between 3 and 80),
  title        text not null check (char_length(trim(title)) between 3 and 120),
  rank         text not null default '' check (char_length(rank) <= 20),
  period_label text not null default '' check (char_length(period_label) <= 60),
  period_end   date not null,
  -- Poster unggahan admin (data URL). NULL = poster bawaan aplikasi untuk id ini.
  photo_url    text check (photo_url is null or (photo_url like 'data:image/%' and char_length(photo_url) < 900000)),
  created_at   timestamptz not null default now()
);
alter table public.achievements enable row level security;
drop policy if exists "public read achievements" on public.achievements;
create policy "public read achievements" on public.achievements for select using (true);
drop policy if exists "admin write achievements" on public.achievements;
create policy "admin write achievements" on public.achievements for all to authenticated
  using (public.is_portal_admin()) with check (public.is_portal_admin());
grant select on public.achievements to anon, authenticated;
grant insert, update, delete on public.achievements to authenticated;
insert into public.achievements (id, award, title, rank, period_label, period_end)
select 'boc-awards-2026', 'BOC Awards 2026', 'TOP 15 Brighton HUB · Bisnis Tanpa Batas', '#12', 'Januari – Juni 2026', '2026-06-30'
where not exists (select 1 from public.achievements);

-- Rincian barang nota dari Input nota (cek silang & kabari agen). NULL untuk nota manual/impor.
alter table public.medpro_notas add column if not exists items jsonb
  check (items is null or (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60));

-- Batch asal nilai tiap sesi (id sesi → tanggal batch) untuk BC hasil training.
alter table public.training_agents add column if not exists scored_batch jsonb not null default '{}'::jsonb;
-- Nilai dari Tracking Nilai yang belum diinput ke web resmi Brighton (oranye di rekap).
alter table public.training_agents add column if not exists to_enter jsonb not null default '{}'::jsonb;

-- Kehadiran admin untuk halaman Kantor (denah pixel art). Heartbeat tiap 30 detik dari area admin.
create table if not exists public.admin_presence (
  email        text primary key check (email = lower(email)),
  display_name text check (display_name is null or char_length(display_name) <= 24),
  city         text check (city is null or char_length(city) <= 40),
  tz           text not null default 'WIB' check (tz in ('WIB', 'WITA', 'WIT')),
  sholat_optin boolean not null default false,
  avatar_style text check (avatar_style is null or avatar_style in ('pendek', 'panjang', 'hijab')),
  shirt_color  text check (shirt_color is null or shirt_color ~ '^#[0-9A-Fa-f]{6}$'),
  route        text check (route is null or char_length(route) <= 40),
  state        text check (state is null or state in ('aktif', 'idle', 'offline')),
  idle_since   timestamptz,
  last_seen    timestamptz
);
-- last_seen memakai jam server, bukan jam perangkat.
create or replace function public.admin_presence_touch() returns trigger language plpgsql as $$
begin
  if new.state is distinct from old.state or new.route is distinct from old.route or new.last_seen is distinct from old.last_seen or tg_op = 'INSERT' then
    new.last_seen := now();
  end if;
  return new;
end $$;
drop trigger if exists admin_presence_touch on public.admin_presence;
create trigger admin_presence_touch before insert or update on public.admin_presence
  for each row execute function public.admin_presence_touch();
alter table public.admin_presence enable row level security;
drop policy if exists "authenticated read presence" on public.admin_presence;
create policy "authenticated read presence" on public.admin_presence for select to authenticated using (true);
drop policy if exists "own presence insert" on public.admin_presence;
create policy "own presence insert" on public.admin_presence for insert to authenticated
  with check (email = lower(auth.jwt() ->> 'email'));
drop policy if exists "own presence update" on public.admin_presence;
create policy "own presence update" on public.admin_presence for update to authenticated
  using (email = lower(auth.jwt() ->> 'email')) with check (email = lower(auth.jwt() ->> 'email'));
grant select, insert, update on public.admin_presence to authenticated;

-- Super admin (uji coba): boleh membuka Kantor & Kelola staf. Tidak bisa dibaca dari luar.
-- Tambah: insert into public.portal_super_admins(email) values ('nama@domain.com');
create table if not exists public.portal_super_admins (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.portal_super_admins enable row level security;
revoke all on public.portal_super_admins from anon, authenticated;
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.portal_super_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

-- Catatan menu yang dikerjakan admin di luar jam kerja (sebelum 08.00 / mulai 17.00 waktu setempat).
-- Diisi hanya lewat log_admin_activity() dari heartbeat; dibaca super admin di halaman Kantor; disimpan 3 bulan.
create table if not exists public.admin_activity_log (
  id         bigint generated always as identity primary key,
  email      text not null check (email = lower(email)),
  menu       text not null check (char_length(menu) <= 40),
  tz         text not null default 'WIB' check (tz in ('WIB', 'WITA', 'WIT')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz not null default now()
);
create index if not exists admin_activity_log_email_idx on public.admin_activity_log (email, ended_at desc);
create index if not exists admin_activity_log_started_idx on public.admin_activity_log (started_at desc);
alter table public.admin_activity_log enable row level security;
revoke all on public.admin_activity_log from anon, authenticated;
grant select on public.admin_activity_log to authenticated;
drop policy if exists "super admin read activity" on public.admin_activity_log;
create policy "super admin read activity" on public.admin_activity_log for select to authenticated using (public.is_super_admin());

create or replace function public.log_admin_activity(p_menu text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_tz    text;
  v_local timestamp;
  v_min   int;
  v_last  public.admin_activity_log%rowtype;
begin
  if v_email = '' or not public.is_portal_admin() or p_menu is null or char_length(p_menu) > 40 then
    return;
  end if;
  select coalesce(tz, 'WIB') into v_tz from public.admin_presence where email = v_email;
  v_tz := coalesce(v_tz, 'WIB');
  v_local := now() at time zone case v_tz when 'WITA' then 'Asia/Makassar' when 'WIT' then 'Asia/Jayapura' else 'Asia/Jakarta' end;
  v_min := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;
  if v_min >= 8 * 60 and v_min < 17 * 60 then
    return; -- jam kerja: tidak dicatat
  end if;
  delete from public.admin_activity_log where started_at < now() - interval '3 months';
  select * into v_last from public.admin_activity_log where email = v_email order by ended_at desc limit 1;
  if found and v_last.menu = p_menu and v_last.ended_at >= now() - interval '2 minutes' then
    update public.admin_activity_log set ended_at = now() where id = v_last.id;
  else
    insert into public.admin_activity_log (email, menu, tz) values (v_email, p_menu, v_tz);
  end if;
end $$;
revoke all on function public.log_admin_activity(text) from public, anon;
grant execute on function public.log_admin_activity(text) to authenticated;

-- Peran akun admin: staf = semua menu; messenger = hanya menu Messenger (Nota Smart Messenger).
-- Diatur super admin di halaman Kelola staf (fungsi kelola-staf).
alter table public.portal_admins add column if not exists role text not null default 'staf';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'portal_admins_role_check') then
    alter table public.portal_admins add constraint portal_admins_role_check check (role in ('staf', 'messenger'));
  end if;
end $$;
create or replace function public.my_portal_role()
returns text
language sql stable security definer set search_path = public as $$
  select role from public.portal_admins where email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
revoke all on function public.my_portal_role() from public, anon;
grant execute on function public.my_portal_role() to authenticated;

-- Order Smart Messenger dari Google Form "FORM ORDER SMART MESSENGER HUB CIBUBUR".
-- Diisi oleh fungsi order-masuk (dipanggil Apps Script di sheet jawaban), dibaca admin & messenger di Nota SM.
create table if not exists public.messenger_orders (
  id              bigint generated always as identity primary key,
  response_key    text not null unique,          -- timestamp form + email: mencegah order ganda
  submitted_at    timestamptz not null,
  email           text,
  agent           text not null default '',
  unit            text not null default '',
  work_date       date,
  address         text not null default '',
  task            text not null default '',
  task_other      text,
  owner_confirmed text,
  status          text not null default 'belum' check (status in ('belum', 'proses', 'selesai')),
  status_by       text,
  status_at       timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists messenger_orders_status_idx on public.messenger_orders (status, submitted_at desc);
alter table public.messenger_orders enable row level security;
revoke all on public.messenger_orders from anon, authenticated;
grant select on public.messenger_orders to authenticated;
drop policy if exists "admin read messenger orders" on public.messenger_orders;
create policy "admin read messenger orders" on public.messenger_orders for select to authenticated using (public.is_portal_admin());

-- Ubah status (belum / proses / selesai) + catat siapa & kapan.
create or replace function public.set_messenger_order_status(p_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_portal_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('belum', 'proses', 'selesai') then
    raise exception 'status' using errcode = '22023';
  end if;
  update public.messenger_orders
     set status = p_status, status_by = lower(auth.jwt() ->> 'email'), status_at = now()
   where id = p_id;
end $$;
revoke all on function public.set_messenger_order_status(bigint, text) from public, anon;
grant execute on function public.set_messenger_order_status(bigint, text) to authenticated;

-- ===================================================================
-- Kontak beranda: Tim Inti (staf + foto) & Contact Support. Hanya super admin yang mengubah.
-- ===================================================================
create table if not exists public.office_contacts (
  id              text primary key default gen_random_uuid()::text,
  kind            text not null check (kind in ('tim', 'support')),
  sort            int  not null default 0,
  title           text not null check (char_length(trim(title)) between 2 and 60),
  title_en        text not null default '' check (char_length(title_en) <= 60),
  name            text not null default '' check (char_length(name) <= 80),
  scope           text not null default '' check (char_length(scope) <= 120),
  scope_en        text not null default '' check (char_length(scope_en) <= 120),
  phone_display   text not null check (char_length(trim(phone_display)) between 6 and 24),
  whatsapp_number text not null check (whatsapp_number ~ '^62[0-9]{8,13}$'),
  default_message text not null default '' check (char_length(default_message) <= 400),
  photo_url       text check (photo_url is null or (photo_url like 'data:image/%' and char_length(photo_url) < 400000)),
  updated_at      timestamptz not null default now()
);
alter table public.office_contacts enable row level security;
drop policy if exists "public read office contacts" on public.office_contacts;
create policy "public read office contacts" on public.office_contacts for select using (true);
drop policy if exists "super admin write office contacts" on public.office_contacts;
create policy "super admin write office contacts" on public.office_contacts for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
grant select on public.office_contacts to anon, authenticated;
grant insert, update, delete on public.office_contacts to authenticated;
insert into public.office_contacts (id, kind, sort, title, title_en, name, scope, scope_en, phone_display, whatsapp_number, default_message)
select * from (values
  ('staff-ops', 'tim', 1, 'OPERASIONAL', 'OPERATIONS', 'Rahmat Hidayat (Amat)', '', '', '+62 821-2496-2159', '6282124962159', 'Halo Mas Amat (Operasional Brighton HUB Cibubur), saya ingin berkoordinasi mengenai layanan operasional kantor.'),
  ('staff-finance', 'tim', 2, 'FINANCE', 'FINANCE', 'Hania Sari (Hania)', '', '', '+62 877-8486-5791', '6287784865791', 'Halo Mbak Hania (Finance Brighton HUB Cibubur), saya ingin melakukan konfirmasi terkait administrasi keuangan.'),
  ('staff-courier', 'tim', 3, 'MESSENGER', 'MESSENGER', 'Apriansyah Ilyas (Apry)', '', '', '+62 895-3911-96166', '62895391196166', 'Halo Mas Apry (Messenger Brighton HUB Cibubur), saya ingin menjadwalkan pengiriman / penjemputan dokumen.'),
  ('support-hrd', 'support', 1, 'HRD', 'HR', '', 'Kekaryawanan', 'Employment', '+62 812-3051-3989', '6281230513989', 'Halo HRD Brighton, saya dari Brighton HUB Cibubur ingin bertanya mengenai kekaryawanan.'),
  ('support-ops', 'support', 2, 'Tim Operasional', 'Operations Team', '', 'Keagenan, Banner, Listing & Merchandise', 'Agency, Banners, Listings & Merchandise', '+62 811-3009-188', '628113009188', 'Halo Tim Operasional Brighton, saya dari Brighton HUB Cibubur ingin bertanya.'),
  ('support-finance', 'support', 3, 'Tim Finance', 'Finance Team', '', 'UTJ, Komisi & MOU', 'Booking Fee (UTJ), Commission & MOU', '+62 821-4348-6651', '6282143486651', 'Halo Tim Finance Brighton, saya dari Brighton HUB Cibubur ingin bertanya.'),
  ('support-care', 'support', 4, 'Brighton Care', 'Brighton Care', '', 'Pengaduan, Keluhan, Kritik dan Saran', 'Complaints, Feedback & Suggestions', '+62 811-3009-817', '628113009817', 'Halo Brighton Care, saya dari Brighton HUB Cibubur ingin menyampaikan masukan.')
) as v(id, kind, sort, title, title_en, name, scope, scope_en, phone_display, whatsapp_number, default_message)
where not exists (select 1 from public.office_contacts);



-- ===================================================================
-- Harga properti resmi (SHPR Bank Indonesia) untuk tab Insight Properti.
-- Hanya dibaca publik; diisi pembaruan terjadwal (service role), tidak lewat browser.
-- ===================================================================
create table if not exists public.property_price_index (
  period     text not null check (period ~ '^[0-9]{4}-Q[1-4]$'),
  region     text not null check (char_length(region) between 2 and 60),
  house_type text not null check (house_type in ('total', 'kecil', 'menengah', 'besar')),
  value      numeric(8, 2) not null check (value > 0),
  primary key (period, region, house_type)
);
create table if not exists public.property_price_releases (
  period      text primary key check (period ~ '^[0-9]{4}-Q[1-4]$'),
  title       text not null,
  released_on date not null,
  ihpr_yoy    numeric(6, 2) not null,
  sales_yoy   numeric(6, 2),
  kpr_share   numeric(6, 2),
  source_url  text not null check (source_url like 'https://www.bi.go.id/%'),
  created_at  timestamptz not null default now()
);
alter table public.property_price_index enable row level security;
alter table public.property_price_releases enable row level security;
drop policy if exists "public read price index" on public.property_price_index;
create policy "public read price index" on public.property_price_index for select using (true);
drop policy if exists "public read price releases" on public.property_price_releases;
create policy "public read price releases" on public.property_price_releases for select using (true);
grant select on public.property_price_index, public.property_price_releases to anon, authenticated;

-- ===================================================================
-- Beranda: daftar Training Brighton dari Rekap Training (training_agents).
-- Publik hanya menerima nama, batch, dan status warna — tidak pernah nilai.
-- Batch hilang 7 hari setelah tanggal selesai.
-- ===================================================================
create or replace function public.public_training_roster()
returns table (batch_start date, batch_end date, name text, status text)
language sql stable security definer set search_path = public as $$
  with entries as (
    select a.id, a.name, a.scores, e.value #>> '{}' as d, e.kind, e.sid
    from public.training_agents a
    cross join lateral (
      select key as sid, value, 'pending' as kind from jsonb_each(a.pending)
      union all
      select key, value, 'scored' from jsonb_each(coalesce(a.scored_batch, '{}'::jsonb))
    ) e
  ),
  agg as (
    select name, d::date as bs,
      bool_or(kind = 'pending') as has_pending,
      bool_and(kind = 'pending' or coalesce((scores ->> sid)::numeric, 0) >= 60) as all_pass
    from entries
    where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    group by id, name, d
  )
  select g.bs,
    coalesce((select b.end_date from public.training_batch b where b.id = 1 and b.start_date = g.bs), g.bs + 3) as be,
    g.name,
    case when g.has_pending then 'terdaftar' when g.all_pass then 'lulus' else 'belum-lulus' end
  from agg g
  where coalesce((select b.end_date from public.training_batch b where b.id = 1 and b.start_date = g.bs), g.bs + 3) + 7
        >= (now() at time zone 'Asia/Jakarta')::date
  order by g.bs desc, g.name;
$$;
revoke all on function public.public_training_roster() from public;
grant execute on function public.public_training_roster() to anon, authenticated;

-- BC grup harian "Pengingat Floor Time" (jenis floortime-group) pada tabel yang sudah ada.
alter table public.bc_schedules drop constraint if exists bc_schedules_kind_check;
alter table public.bc_schedules add constraint bc_schedules_kind_check
  check (kind in ('manual', 'training-reminder', 'training-group', 'floortime-group', 'birthday-group'));

-- ===================================================================
-- Smart Messenger: nota tersimpan. Messenger menyerahkan nota ke Operasional (status menunggu),
-- Operasional membuka & mengirim ke agen (status terkirim). KM & biaya dipakai di rekap order.
-- ===================================================================
create table if not exists public.messenger_notas (
  id          uuid primary key default gen_random_uuid(),
  order_id    bigint references public.messenger_orders (id) on delete set null,
  data        jsonb not null,
  agent       text not null default '' check (char_length(agent) <= 120),
  total       integer not null default 0 check (total >= 0),
  distance_km numeric(8, 2) not null default 0 check (distance_km >= 0),
  status      text not null default 'menunggu' check (status in ('menunggu', 'terkirim')),
  created_by  text default lower(auth.jwt() ->> 'email'),
  created_at  timestamptz not null default now(),
  sent_by     text,
  sent_at     timestamptz,
  check (pg_column_size(data) < 200000)
);
create index if not exists messenger_notas_status_idx on public.messenger_notas (status, created_at desc);
create index if not exists messenger_notas_order_idx on public.messenger_notas (order_id);
alter table public.messenger_notas enable row level security;
revoke all on public.messenger_notas from anon, authenticated;
grant select, insert, update on public.messenger_notas to authenticated;
drop policy if exists "admin read messenger notas" on public.messenger_notas;
create policy "admin read messenger notas" on public.messenger_notas for select to authenticated using (public.is_portal_admin());
drop policy if exists "admin insert messenger notas" on public.messenger_notas;
create policy "admin insert messenger notas" on public.messenger_notas for insert to authenticated with check (public.is_portal_admin());
drop policy if exists "admin update messenger notas" on public.messenger_notas;
create policy "admin update messenger notas" on public.messenger_notas for update to authenticated using (public.is_portal_admin()) with check (public.is_portal_admin());
-- ===================================================================
-- Audit keamanan (Des 2026)
-- ===================================================================

-- [1] Batas pemakaian AI publik (Tanya Epigram & terjemahan). Hanya dipanggil edge function (service role).
create table if not exists public.ai_rate_hits (
  id      bigint generated always as identity primary key,
  bucket  text not null check (char_length(bucket) <= 100),
  hit_at  timestamptz not null default now()
);
create index if not exists ai_rate_hits_bucket_idx on public.ai_rate_hits (bucket, hit_at desc);
create index if not exists ai_rate_hits_at_idx on public.ai_rate_hits (hit_at);
alter table public.ai_rate_hits enable row level security;
revoke all on public.ai_rate_hits from anon, authenticated;

-- true = boleh; false = melewati batas per menit / per hari (per pengunjung) atau batas harian seluruh portal.
create or replace function public.ai_rate_allow(p_mode text, p_client text, p_per_minute int, p_per_day int, p_global_day int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket text := left(p_mode, 20) || ':' || left(p_client, 64);
begin
  -- Catatan lebih dari 2 hari tidak dipakai lagi (dibersihkan sedikit demi sedikit).
  delete from public.ai_rate_hits where id in (
    select id from public.ai_rate_hits where hit_at < now() - interval '2 days' limit 200
  );
  if (select count(*) from public.ai_rate_hits where bucket = v_bucket and hit_at > now() - interval '1 minute') >= p_per_minute
     or (select count(*) from public.ai_rate_hits where bucket = v_bucket and hit_at > now() - interval '1 day') >= p_per_day
     or (select count(*) from public.ai_rate_hits where bucket like left(p_mode, 20) || ':%' and hit_at > now() - interval '1 day') >= p_global_day then
    return false;
  end if;
  insert into public.ai_rate_hits (bucket) values (v_bucket);
  return true;
end;
$$;
revoke all on function public.ai_rate_allow(text, text, int, int, int) from public, anon, authenticated;
grant execute on function public.ai_rate_allow(text, text, int, int, int) to service_role;

-- [3] Pesan ruang: hanya slot resmi, maksimal 60 hari ke depan, maksimal 3 pesanan per nama per hari.
create or replace function public.create_room_booking(p_room_id text, p_date date, p_slot_time text, p_booked_by text, p_agenda text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.room_bookings;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_date < v_today then
    raise exception 'Tanggal sudah lewat';
  end if;
  if p_date > v_today + 60 then
    raise exception 'Pemesanan maksimal 60 hari ke depan';
  end if;
  if p_slot_time not in ('08:00 - 10:00', '10:00 - 12:00', '13:00 - 15:00', '15:00 - 17:00') then
    raise exception 'Slot waktu tidak dikenal';
  end if;
  if (select count(*) from public.room_bookings
      where booking_date = p_date and lower(trim(booked_by)) = lower(trim(p_booked_by))) >= 3 then
    raise exception 'Maksimal 3 pesanan per nama per hari';
  end if;
  insert into public.room_bookings (room_id, booking_date, slot_time, booked_by, agenda)
  values (p_room_id, p_date, p_slot_time, trim(p_booked_by), trim(p_agenda))
  returning * into v_row;
  return json_build_object('id', v_row.id, 'cancel_token', v_row.cancel_token);
end;
$$;

-- [5] Kunci search_path fungsi trigger kehadiran admin (isi fungsi tidak berubah).
alter function public.admin_presence_touch() set search_path = public;

-- [6] bc-notify hanya boleh dipicu penjadwal: token acak di private_settings, dikirim pg_cron lewat header
-- 'x-cron-token' (lihat perintah cron "bc-notify": nilai diambil dari private_settings saat dijalankan).
insert into public.private_settings (key, value)
values ('cron_token', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;
-- ===================================================================
-- Multi kantor (Des 2026): data dipisah per kantor. Cibubur = kantor utama (data lama).
-- Admin kantor lain hanya melihat datanya sendiri; super admin melihat kantor yang sedang dipilih.
-- ===================================================================
create table if not exists public.offices (
  id         text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name       text not null check (char_length(btrim(name)) between 2 and 80),
  created_at timestamptz not null default now()
);
insert into public.offices (id, name) values ('cibubur', 'Brighton HUB Cibubur') on conflict (id) do nothing;
alter table public.offices enable row level security;
revoke all on public.offices from anon, authenticated;
grant select on public.offices to authenticated;
drop policy if exists "admin read offices" on public.offices;
create policy "admin read offices" on public.offices for select to authenticated using (public.is_portal_admin());

alter table public.portal_admins add column if not exists office text not null default 'cibubur' references public.offices (id);
alter table public.portal_super_admins add column if not exists active_office text not null default 'cibubur' references public.offices (id);

-- Kantor yang dipakai permintaan ini: super admin = kantor aktif pilihannya; admin = kantornya;
-- pengunjung / webhook / server = Cibubur (satu-satunya kantor dengan halaman pengunjung).
create or replace function public.my_office()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select s.active_office from public.portal_super_admins s where s.email = lower(coalesce(auth.jwt() ->> 'email', ''))),
    (select a.office from public.portal_admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))),
    'cibubur'
  );
$$;
grant execute on function public.my_office() to anon, authenticated;

-- Info kantor untuk tampilan admin (nama kantor, daftar kantor untuk super admin).
create or replace function public.my_office_info()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'office', public.my_office(),
    'name', (select name from public.offices where id = public.my_office()),
    'super', public.is_super_admin(),
    'offices', case when public.is_super_admin()
      then (select coalesce(json_agg(json_build_object('id', id, 'name', name) order by (id <> 'cibubur'), name), '[]'::json) from public.offices)
      else '[]'::json end
  )
  where public.is_portal_admin();
$$;
revoke all on function public.my_office_info() from public, anon;
grant execute on function public.my_office_info() to authenticated;

create or replace function public.set_active_office(p_office text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.offices where id = p_office) then raise exception 'Kantor tidak dikenal'; end if;
  update public.portal_super_admins set active_office = p_office where email = lower(auth.jwt() ->> 'email');
end;
$$;
revoke all on function public.set_active_office(text) from public, anon;
grant execute on function public.set_active_office(text) to authenticated;

-- Tambah kantor (super admin). Kode dibuat dari nama, mis. "Brighton HUB Harapan Indah" -> "harapan-indah".
create or replace function public.create_office(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_base text;
  v_id text;
  n int := 1;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'Nama kantor 2 sampai 80 huruf'; end if;
  select id into v_id from public.offices where lower(name) = lower(v_name);
  if v_id is not null then return v_id; end if;
  v_base := left(trim(both '-' from regexp_replace(
    regexp_replace(lower(v_name), '^(brighton\s+)?(hub\s+)?', ''), '[^a-z0-9]+', '-', 'g')), 30);
  if char_length(v_base) < 2 then v_base := 'kantor'; end if;
  v_id := v_base;
  while exists (select 1 from public.offices where id = v_id) loop
    n := n + 1;
    v_id := v_base || '-' || n;
  end loop;
  insert into public.offices (id, name) values (v_id, v_name);
  return v_id;
end;
$$;
revoke all on function public.create_office(text) from public, anon;
grant execute on function public.create_office(text) to authenticated;

-- Kolom kantor di setiap tabel data (data lama otomatis = Cibubur).
do $$
declare t text;
begin
  foreach t in array array['achievements','agent_birth_years','agent_birthdays','announcements','bc_schedules','bc_targets',
    'bright_day_reports','business_managers','closing_reward_claims','closings','floortime_change_requests',
    'floortime_registrations','floortime_schedules','jingles','medpro_drops','medpro_notas','messenger_notas',
    'messenger_orders','minbur_faq','minbur_unanswered','note_labels','notes','office_contacts','portal_settings',
    'push_subscriptions','room_bookings','training_agents','training_batch'] loop
    execute format('alter table public.%I add column if not exists office text not null default public.my_office() references public.offices (id)', t);
    execute format('create index if not exists %I on public.%I (office)', t || '_office_idx', t);
  end loop;
end $$;

-- Aturan akses: setiap aturan lama ditambah syarat "baris milik kantor saya".
do $$
declare
  r record;
  oc constant text := 'office = (select public.my_office())';
  q text;
  w text;
begin
  for r in
    select * from pg_policies
    where schemaname = 'public'
      and tablename = any (array['achievements','agent_birth_years','agent_birthdays','announcements','bc_schedules','bc_targets',
        'bright_day_reports','business_managers','closing_reward_claims','closings','floortime_change_requests',
        'floortime_registrations','floortime_schedules','jingles','medpro_drops','medpro_notas','messenger_notas',
        'messenger_orders','minbur_faq','minbur_unanswered','note_labels','notes','office_contacts','portal_settings',
        'push_subscriptions','room_bookings','training_agents','training_batch'])
      and coalesce(qual, '') not like '%my_office%' and coalesce(with_check, '') not like '%my_office%'
  loop
    q := case when coalesce(r.qual, '') in ('', 'true') then oc else '(' || r.qual || ') and ' || oc end;
    w := case when coalesce(r.with_check, '') in ('', 'true') then oc else '(' || r.with_check || ') and ' || oc end;
    if r.cmd in ('SELECT', 'DELETE') then
      execute format('alter policy %I on public.%I using (%s)', r.policyname, r.tablename, q);
    elsif r.cmd = 'INSERT' then
      execute format('alter policy %I on public.%I with check (%s)', r.policyname, r.tablename, w);
    else
      execute format('alter policy %I on public.%I using (%s) with check (%s)', r.policyname, r.tablename, q, w);
    end if;
  end loop;
end $$;

-- Data khusus Cibubur (Ringkasan / Smart Messenger / Epigram): kantor lain tidak bisa membaca.
drop policy if exists "admin read ai_usage_log" on public.ai_usage_log;
create policy "admin read ai_usage_log" on public.ai_usage_log for select to authenticated
  using (public.is_portal_admin() and (select public.my_office()) = 'cibubur');
drop policy if exists "authenticated read presence" on public.admin_presence;
create policy "authenticated read presence" on public.admin_presence for select to authenticated
  using (public.is_super_admin() or email = lower(auth.jwt() ->> 'email'));

-- Langganan notifikasi mengikuti kantor akun yang mendaftarkannya.
create or replace function public.push_subscription_office()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.office := public.my_office();
  return new;
end $$;
drop trigger if exists push_subscriptions_office on public.push_subscriptions;
create trigger push_subscriptions_office before insert or update on public.push_subscriptions
  for each row execute function public.push_subscription_office();

-- Kunci unik baru per kantor (kunci lama dilepas setelah aplikasi baru aktif).
create unique index if not exists bc_schedules_office_source_key on public.bc_schedules (office, source_key);
create unique index if not exists bc_targets_office_name_key on public.bc_targets (office, name);
create unique index if not exists business_managers_office_code_key on public.business_managers (office, code);
create unique index if not exists floortime_schedules_office_ym_key on public.floortime_schedules (office, year, month);
create unique index if not exists medpro_drops_office_nota_key on public.medpro_drops (office, nota_no, drop_date);
create unique index if not exists medpro_notas_office_invoice_key on public.medpro_notas (office, invoice);
create unique index if not exists note_labels_office_name_key on public.note_labels (office, name);
create unique index if not exists training_agents_office_name_key on public.training_agents (office, name);
create unique index if not exists training_batch_office_id_key on public.training_batch (office, id);
create unique index if not exists agent_birthdays_office_code_key on public.agent_birthdays (office, code);
create unique index if not exists agent_birth_years_office_code_key on public.agent_birth_years (office, code);
create unique index if not exists portal_settings_office_key_key on public.portal_settings (office, key);

-- Fungsi publik: hanya data Cibubur.
create or replace function public.public_training_roster()
returns table(batch_start date, batch_end date, name text, status text)
language sql
stable security definer
set search_path = public
as $$
  with entries as (
    select a.id, a.name, a.scores, e.value #>> '{}' as d, e.kind, e.sid
    from public.training_agents a
    cross join lateral (
      select key as sid, value, 'pending' as kind from jsonb_each(a.pending)
      union all
      select key, value, 'scored' from jsonb_each(coalesce(a.scored_batch, '{}'::jsonb))
    ) e
    where a.office = 'cibubur'
  ),
  agg as (
    select name, d::date as bs,
      bool_or(kind = 'pending') as has_pending,
      bool_and(kind = 'pending' or coalesce((scores ->> sid)::numeric, 0) >= 60) as all_pass
    from entries
    where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    group by id, name, d
  )
  select g.bs,
    coalesce((select b.end_date from public.training_batch b where b.id = 1 and b.office = 'cibubur' and b.start_date = g.bs), g.bs + 3) as be,
    g.name,
    case when g.has_pending then 'terdaftar' when g.all_pass then 'lulus' else 'belum-lulus' end
  from agg g
  where coalesce((select b.end_date from public.training_batch b where b.id = 1 and b.office = 'cibubur' and b.start_date = g.bs), g.bs + 3) + 7
        >= (now() at time zone 'Asia/Jakarta')::date
  order by g.bs desc, g.name;
$$;

create or replace function public.submit_floortime_request(p_schedule_id uuid, p_agent_id text, p_from_slot text, p_to_slot text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_schedule public.floortime_schedules;
  v_agent jsonb;
  v_id uuid;
begin
  select * into v_schedule from public.floortime_schedules where id = p_schedule_id and office = 'cibubur';
  if not found then
    raise exception 'Jadwal tidak ditemukan';
  end if;
  if now() > v_schedule.request_deadline then
    raise exception 'Batas waktu request sudah lewat';
  end if;
  select a into v_agent from jsonb_array_elements(v_schedule.data -> 'agents') a
    where a ->> 'id' = p_agent_id limit 1;
  if v_agent is null then
    raise exception 'Agen tidak ada di jadwal';
  end if;
  if not exists (select 1 from jsonb_array_elements(v_schedule.data -> 'slots') s where s ->> 'key' = p_to_slot) then
    raise exception 'Slot tujuan tidak ada di jadwal';
  end if;
  if p_from_slot is not null and not exists (
    select 1 from jsonb_array_elements(coalesce(v_schedule.data -> 'assignments' -> p_from_slot, '[]'::jsonb)) e
    where e ->> 'agentId' = p_agent_id
  ) then
    raise exception 'Jadwal asal tidak ditemukan untuk agen ini';
  end if;
  insert into public.floortime_change_requests (schedule_id, agent_id, agent_name, from_slot, to_slot, reason, office)
  values (
    p_schedule_id,
    p_agent_id,
    case when coalesce(v_agent ->> 'code', '') <> ''
      then (v_agent ->> 'name') || ' (' || (v_agent ->> 'code') || ')'
      else v_agent ->> 'name' end,
    p_from_slot,
    p_to_slot,
    trim(p_reason),
    v_schedule.office
  )
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'Request yang sama masih menunggu keputusan admin';
end;
$$;

create or replace function public.set_messenger_order_status(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_portal_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('belum', 'proses', 'selesai') then
    raise exception 'status' using errcode = '22023';
  end if;
  update public.messenger_orders
     set status = p_status, status_by = lower(auth.jwt() ->> 'email'), status_at = now()
   where id = p_id and office = public.my_office();
end $$;

-- Statistik pengunjung hanya untuk kantor Cibubur.
do $$
declare d text;
begin
  select pg_get_functiondef('public.page_view_stats(integer)'::regprocedure) into d;
  if d not like '%my_office%' then
    execute replace(d, 'if not public.is_portal_admin() then',
      'if not public.is_portal_admin() or public.my_office() <> ''cibubur'' then');
  end if;
end $$;

-- File: kantor Cibubur di folder utama; kantor lain di folder "o/<kode kantor>/".
create or replace function public.office_path_ok(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case when public.my_office() = 'cibubur'
    then coalesce(p_name, '') not like 'o/%'
    else coalesce(p_name, '') like 'o/' || public.my_office() || '/%' end;
$$;
grant execute on function public.office_path_ok(text) to authenticated;

alter policy "admin bright-day objects" on storage.objects
  using (bucket_id = 'bright-day' and public.is_portal_admin() and public.office_path_ok(name))
  with check (bucket_id = 'bright-day' and public.is_portal_admin() and public.office_path_ok(name));
alter policy "admin closing-flyers objects" on storage.objects
  using (bucket_id = 'closing-flyers' and public.is_portal_admin() and public.office_path_ok(name))
  with check (bucket_id = 'closing-flyers' and public.is_portal_admin() and public.office_path_ok(name));
alter policy "admin birthday-photos objects" on storage.objects
  using (bucket_id = 'birthday-photos' and public.is_portal_admin() and public.office_path_ok(name))
  with check (bucket_id = 'birthday-photos' and public.is_portal_admin() and public.office_path_ok(name));
alter policy "admin upload jingles" on storage.objects
  with check (bucket_id = 'jingles' and public.is_portal_admin() and public.my_office() = 'cibubur');
alter policy "admin delete jingle files" on storage.objects
  using (bucket_id = 'jingles' and public.is_portal_admin() and public.my_office() = 'cibubur');
alter policy "admin read jingle files" on storage.objects
  using (bucket_id = 'jingles' and public.is_portal_admin() and public.my_office() = 'cibubur');

-- Multi kantor tahap 2: kunci unik lama dilepas, diganti kunci per kantor (lihat indeks *_office_* di atas).
alter table public.bc_schedules drop constraint if exists bc_schedules_source_key_key;
alter table public.bc_targets drop constraint if exists bc_targets_name_key;
alter table public.business_managers drop constraint if exists business_managers_code_key;
alter table public.floortime_schedules drop constraint if exists floortime_schedules_year_month_key;
alter table public.medpro_drops drop constraint if exists medpro_drops_nota_no_drop_date_key;
alter table public.medpro_notas drop constraint if exists medpro_notas_invoice_key;
alter table public.note_labels drop constraint if exists note_labels_name_key;
alter table public.training_agents drop constraint if exists training_agents_name_key;
-- Kunci utama per kantor (jalankan sekali; sudah diterapkan di proyek):
--   training_batch (office, id), agent_birthdays (office, code), agent_birth_years (office, code), portal_settings (office, key)
-- ===================================================================
-- Training (Des 2026): peserta yang tidak mengikuti = belum lulus di beranda;
-- 12 sesi lulus = otomatis ditetapkan lulus.
-- ===================================================================
alter table public.training_agents add column if not exists missed jsonb not null default '{}'::jsonb;

create or replace function public.public_training_roster()
returns table(batch_start date, batch_end date, name text, status text)
language sql
stable security definer
set search_path = public
as $$
  with entries as (
    select a.id, a.name, a.scores, e.value #>> '{}' as d, e.kind, e.sid
    from public.training_agents a
    cross join lateral (
      select key as sid, value, 'pending' as kind from jsonb_each(a.pending)
      union all
      select key, value, 'scored' from jsonb_each(coalesce(a.scored_batch, '{}'::jsonb))
      union all
      select key, value, 'missed' from jsonb_each(coalesce(a.missed, '{}'::jsonb))
    ) e
    where a.office = 'cibubur'
  ),
  agg as (
    select name, d::date as bs,
      bool_or(kind = 'pending') as has_pending,
      bool_or(kind = 'missed') as has_missed,
      bool_and(kind <> 'scored' or coalesce((scores ->> sid)::numeric, 0) >= 60) as all_pass
    from entries
    where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    group by id, name, d
  ),
  dated as (
    select g.*,
      coalesce((select b.end_date from public.training_batch b where b.id = 1 and b.office = 'cibubur' and b.start_date = g.bs), g.bs + 3) as be
    from agg g
  )
  select bs, be, name,
    case
      when has_pending and be >= (now() at time zone 'Asia/Jakarta')::date then 'terdaftar'
      when not has_pending and not has_missed and all_pass then 'lulus'
      else 'belum-lulus'
    end
  from dated
  where be + 7 >= (now() at time zone 'Asia/Jakarta')::date
  order by bs desc, name;
$$;

-- Agen yang ke-12 sesinya sudah lulus langsung ditetapkan lulus.
update public.training_agents a
   set graduated = true
 where not coalesce(a.graduated, false)
   and (select count(*) from jsonb_each_text(a.scores) s
        where s.key in ('bisnis-bersama','etika-pelayanan','tentang-bisnis','kebiasaan-sukses','primary-secondary','listing-modal',
                        'dokumen-kepemilikan','alur-transaksi','branding-expose','senjata-teknologi','klien-percaya','negosiasi')
          and s.value ~ '^[0-9.]+$' and s.value::numeric >= 60) = 12;
