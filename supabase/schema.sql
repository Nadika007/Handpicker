-- =====================================================================
-- HANDPICKER — skema database Supabase
-- Jalankan sekali di Supabase: SQL Editor > New query > tempel > Run.
-- Aman dijalankan ulang (pakai IF NOT EXISTS / OR REPLACE).
-- =====================================================================

-- ---------- master data (diatur QC dari dashboard) ----------
create table if not exists m_area (
  id      text primary key,
  nama    text not null,
  lokasi  text not null default 'PIT' check (lokasi in ('PIT','PORT','ROM')),
  lat     text default '',
  lng     text default ''
);
create table if not exists m_seam (
  id    text primary key,
  nama  text not null,
  urut  int  default 0
);
create table if not exists m_blok (
  id    text primary key,
  nama  text not null,
  area  text default ''              -- ID area pemilik blok
);
create table if not exists param (
  nama  text primary key,
  nilai numeric not null default 0
);

-- ---------- laporan (1 baris per laporan; detail angkutan di kolom rows jsonb) ----------
create table if not exists laporan (
  id            text primary key,              -- ID dari HP -> upsert anti dobel
  tanggal       date not null,
  shift         int  not null check (shift in (1,2)),
  lokasi        text not null check (lokasi in ('PIT','PORT','ROM')),
  area_id       text,
  area_nama     text,
  jetty         text default '',
  jam           text default '',
  cuaca         text default '',
  total_artco   numeric default 0,
  kg_artco      numeric default 60,
  total_kg      numeric default 0,
  plan_parting  numeric default 0,
  tim           int default 0,
  material      text default '',
  catatan       text default '',
  pelapor       text default '',
  regu          text default '',
  device        text default '',
  foto_url      text default '',
  rows          jsonb not null default '[]'::jsonb,
  dibuat        timestamptz,
  diubah        timestamptz,
  diterima      timestamptz not null default now()
);
create index if not exists laporan_tanggal_idx on laporan (tanggal);

-- ---------- view untuk rekap & spreadsheet ----------
-- 1 baris per baris angkutan
create or replace view v_detail as
select l.id as laporan_id, l.tanggal, l.shift, l.lokasi, l.area_id, l.area_nama, l.jetty,
       r.ord::int as urut,
       r.val->>'jam'  as jam_kerja,
       coalesce(nullif(r.val->>'artco','')::numeric,0) as artco,
       coalesce(nullif(r.val->>'artco','')::numeric,0) * l.kg_artco as kg,
       r.val->>'seam' as seam, r.val->>'blok' as blok, r.val->>'slot' as slot, r.val->>'ket' as keterangan,
       l.cuaca, l.tim, l.material, l.pelapor, l.regu, l.foto_url
from laporan l
cross join lateral jsonb_array_elements(l.rows) with ordinality as r(val, ord);

-- matriks: tanggal x lokasi x seam x shift (isi blok C6 workbook Report Handpicker)
create or replace view v_rekap as
select tanggal, lokasi, seam, shift, sum(artco) as artco, sum(kg) as kg
from v_detail
where artco > 0
group by tanggal, lokasi, seam, shift;

-- ---------- keamanan (Row Level Security) ----------
-- HP lapangan memakai kunci 'anon': boleh BACA semua & KIRIM/PERBARUI laporan.
-- Tidak bisa menghapus laporan, tidak bisa mengubah master.
-- Master hanya bisa diubah oleh akun QC yang login (authenticated).
alter table laporan enable row level security;
alter table m_area  enable row level security;
alter table m_seam  enable row level security;
alter table m_blok  enable row level security;
alter table param   enable row level security;

drop policy if exists "baca laporan"   on laporan;
drop policy if exists "kirim laporan"  on laporan;
drop policy if exists "ubah laporan"   on laporan;
create policy "baca laporan"  on laporan for select using (true);
create policy "kirim laporan" on laporan for insert with check (true);
create policy "ubah laporan"  on laporan for update using (true) with check (true);

do $$
declare t text;
begin
  foreach t in array array['m_area','m_seam','m_blok','param'] loop
    execute format('drop policy if exists "baca %1$s" on %1$I', t);
    execute format('drop policy if exists "qc kelola %1$s" on %1$I', t);
    execute format('create policy "baca %1$s" on %1$I for select using (true)', t);
    execute format('create policy "qc kelola %1$s" on %1$I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- hak akses tabel (proyek Supabase baru tidak lagi memberi izin otomatis)
grant usage on schema public to anon, authenticated;
grant select, insert, update on laporan to anon, authenticated;
grant select on m_area, m_seam, m_blok, param to anon;
grant select, insert, update, delete on m_area, m_seam, m_blok, param to authenticated;

-- view mengikuti hak pembaca
alter view v_detail set (security_invoker = true);
alter view v_rekap  set (security_invoker = true);

-- ---------- penyimpanan foto ----------
insert into storage.buckets (id, name, public)
values ('foto', 'foto', true)
on conflict (id) do nothing;

drop policy if exists "lihat foto"  on storage.objects;
drop policy if exists "upload foto" on storage.objects;
drop policy if exists "timpa foto"  on storage.objects;
create policy "lihat foto"  on storage.objects for select using (bucket_id = 'foto');
create policy "upload foto" on storage.objects for insert with check (bucket_id = 'foto');
create policy "timpa foto"  on storage.objects for update using (bucket_id = 'foto') with check (bucket_id = 'foto');

-- ---------- isi awal (contoh, silakan diubah dari dashboard) ----------
insert into param (nama, nilai) values ('kgArtco',60),('planPIT',0),('planPORT',0) on conflict do nothing;
insert into m_seam (id, nama, urut) values ('25','25',1),('26','26',2),('30','30',3) on conflict do nothing;
insert into m_area (id, nama, lokasi) values
  ('PIT-HRP','Pit Harapan','PIT'),
  ('PIT-AFU','Pit Alfa Utara','PIT'),
  ('PORT-BS','Port Bima Sakti','PORT')
on conflict do nothing;

grant select on v_detail, v_rekap to anon, authenticated;

-- daftar blok, area ROM, dan koordinat: jalankan juga supabase/update_02_blok_rom.sql
