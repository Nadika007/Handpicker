-- =====================================================================
-- UPDATE 03 — ganti ROM Stock 1-4 (dari DXF, posisinya salah) dengan ROM A, B, C
-- (dari ROM_A/B/C.json). Petak di tiap ROM menjadi pilihan blok: A1-A3, B1-B5, C1
-- (nomor urut utara -> selatan). Jalankan sekali di SQL Editor > New query. Aman diulang.
-- =====================================================================

-- area ROM baru
insert into m_area (id, nama, lokasi, lat, lng) values
  ('ROM-A','ROM A','ROM','-1.008602','115.05558'),
  ('ROM-B','ROM B','ROM','-1.006898','115.054983'),
  ('ROM-C','ROM C','ROM','-1.000642','115.052636')
on conflict (id) do update set nama = excluded.nama, lokasi = excluded.lokasi, lat = excluded.lat, lng = excluded.lng;

-- petak ROM sebagai blok
insert into m_blok (id, nama, area) values
  ('A1','A1','ROM-A'),
  ('A2','A2','ROM-A'),
  ('A3','A3','ROM-A'),
  ('B1','B1','ROM-B'),
  ('B2','B2','ROM-B'),
  ('B3','B3','ROM-B'),
  ('B4','B4','ROM-B'),
  ('B5','B5','ROM-B'),
  ('C1','C1','ROM-C')
on conflict (id) do update set area = excluded.area;

-- hapus ROM Stock 1-4 lama (hanya yang belum dipakai di laporan)
delete from m_area a
where a.id in ('ROM-1','ROM-2','ROM-3','ROM-4')
  and not exists (select 1 from laporan l where l.area_id = a.id);
