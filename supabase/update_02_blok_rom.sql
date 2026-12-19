-- =====================================================================
-- UPDATE 02 — lokasi ROM, ROM Stock 1-4, dan daftar blok per area (dari blok.shp)
-- Jalankan sekali di SQL Editor (proyek yang sudah memakai schema.sql versi awal).
-- Aman dijalankan ulang.
-- =====================================================================

-- 1. lokasi boleh PIT / PORT / ROM
alter table laporan drop constraint if exists laporan_lokasi_check;
alter table laporan add constraint laporan_lokasi_check check (lokasi in ('PIT','PORT','ROM'));
alter table m_area  drop constraint if exists m_area_lokasi_check;
alter table m_area  add constraint m_area_lokasi_check check (lokasi in ('PIT','PORT','ROM'));

-- 2. blok terikat ke area (supaya pilihan blok menyesuaikan area)
alter table m_blok add column if not exists area text default '';

-- 3. area ROM + koordinat titik area pit
insert into m_area (id, nama, lokasi, lat, lng) values
  ('ROM-1','ROM Stock 1','ROM','-1.054898','114.955544'),
  ('ROM-2','ROM Stock 2','ROM','-1.055198','114.934393'),
  ('ROM-3','ROM Stock 3','ROM','-1.058104','114.943768'),
  ('ROM-4','ROM Stock 4','ROM','-1.060087','114.959581')
on conflict (id) do nothing;
update m_area set lat='-0.99542', lng='115.0507'  where id='PIT-HRP' and coalesce(lat,'')='';
update m_area set lat='-1.00828', lng='115.05258' where id='PIT-AFU' and coalesce(lat,'')='';

-- 4. plan ROM
insert into param (nama, nilai) values ('planROM',0) on conflict do nothing;

-- 5. daftar blok dari blok.shp (HRP = Pit Harapan, AU = Pit Alfa Utara)
insert into m_blok (id, nama, area) values
  ('AU_BL_001','AU_BL_001','PIT-AFU'),
  ('AU_BL_002','AU_BL_002','PIT-AFU'),
  ('AU_BL_003','AU_BL_003','PIT-AFU'),
  ('AU_BL_004','AU_BL_004','PIT-AFU'),
  ('AU_BL_005','AU_BL_005','PIT-AFU'),
  ('AU_BL_006','AU_BL_006','PIT-AFU'),
  ('AU_BL_007','AU_BL_007','PIT-AFU'),
  ('AU_BL_008','AU_BL_008','PIT-AFU'),
  ('AU_BL_009','AU_BL_009','PIT-AFU'),
  ('AU_BL_010','AU_BL_010','PIT-AFU'),
  ('AU_BL_011','AU_BL_011','PIT-AFU'),
  ('AU_BL_012','AU_BL_012','PIT-AFU'),
  ('AU_BL_013','AU_BL_013','PIT-AFU'),
  ('AU_BL_014','AU_BL_014','PIT-AFU'),
  ('AU_BL_015','AU_BL_015','PIT-AFU'),
  ('AU_BL_016','AU_BL_016','PIT-AFU'),
  ('AU_BL_017','AU_BL_017','PIT-AFU'),
  ('AU_BL_018','AU_BL_018','PIT-AFU'),
  ('AU_BL_019','AU_BL_019','PIT-AFU'),
  ('AU_BL_020','AU_BL_020','PIT-AFU'),
  ('AU_BL_021','AU_BL_021','PIT-AFU'),
  ('AU_BL_022','AU_BL_022','PIT-AFU'),
  ('AU_BL_023','AU_BL_023','PIT-AFU'),
  ('AU_BL_024','AU_BL_024','PIT-AFU'),
  ('AU_BL_025','AU_BL_025','PIT-AFU'),
  ('AU_BL_026','AU_BL_026','PIT-AFU'),
  ('AU_BL_027','AU_BL_027','PIT-AFU'),
  ('AU_BL_028','AU_BL_028','PIT-AFU'),
  ('AU_BL_029','AU_BL_029','PIT-AFU'),
  ('AU_BL_030','AU_BL_030','PIT-AFU'),
  ('AU_BL_031','AU_BL_031','PIT-AFU'),
  ('AU_BL_032','AU_BL_032','PIT-AFU'),
  ('AU_BL_033','AU_BL_033','PIT-AFU'),
  ('AU_BL_034','AU_BL_034','PIT-AFU'),
  ('AU_BL_035','AU_BL_035','PIT-AFU'),
  ('AU_BL_036','AU_BL_036','PIT-AFU'),
  ('AU_BL_037','AU_BL_037','PIT-AFU'),
  ('AU_BL_038','AU_BL_038','PIT-AFU'),
  ('AU_BL_039','AU_BL_039','PIT-AFU'),
  ('AU_BL_040','AU_BL_040','PIT-AFU'),
  ('AU_BL_041','AU_BL_041','PIT-AFU'),
  ('AU_BL_042','AU_BL_042','PIT-AFU'),
  ('AU_BL_043','AU_BL_043','PIT-AFU'),
  ('HRP_B76','HRP_B76','PIT-HRP'),
  ('HRP_B77','HRP_B77','PIT-HRP'),
  ('HRP_B78','HRP_B78','PIT-HRP'),
  ('HRP_B79','HRP_B79','PIT-HRP'),
  ('HRP_B80','HRP_B80','PIT-HRP'),
  ('HRP_B81','HRP_B81','PIT-HRP'),
  ('HRP_B82','HRP_B82','PIT-HRP'),
  ('HRP_B83','HRP_B83','PIT-HRP'),
  ('HRP_B84','HRP_B84','PIT-HRP'),
  ('HRP_B85','HRP_B85','PIT-HRP'),
  ('HRP_B86','HRP_B86','PIT-HRP'),
  ('HRP_B87','HRP_B87','PIT-HRP'),
  ('HRP_B88','HRP_B88','PIT-HRP'),
  ('HRP_B89','HRP_B89','PIT-HRP'),
  ('HRP_B90','HRP_B90','PIT-HRP'),
  ('HRP_B91','HRP_B91','PIT-HRP'),
  ('HRP_B92','HRP_B92','PIT-HRP'),
  ('HRP_B93','HRP_B93','PIT-HRP'),
  ('HRP_B94','HRP_B94','PIT-HRP'),
  ('HRP_B95','HRP_B95','PIT-HRP'),
  ('HRP_B96','HRP_B96','PIT-HRP'),
  ('HRP_B97','HRP_B97','PIT-HRP'),
  ('HRP_B98','HRP_B98','PIT-HRP'),
  ('HRP_B99','HRP_B99','PIT-HRP'),
  ('HRP_B100','HRP_B100','PIT-HRP'),
  ('HRP_B101','HRP_B101','PIT-HRP'),
  ('HRP_B102','HRP_B102','PIT-HRP'),
  ('HRP_B103','HRP_B103','PIT-HRP'),
  ('HRP_B104','HRP_B104','PIT-HRP'),
  ('HRP_B105','HRP_B105','PIT-HRP'),
  ('HRP_B106','HRP_B106','PIT-HRP'),
  ('HRP_B107','HRP_B107','PIT-HRP'),
  ('HRP_B108','HRP_B108','PIT-HRP'),
  ('HRP_B109','HRP_B109','PIT-HRP'),
  ('HRP_B110','HRP_B110','PIT-HRP'),
  ('HRP_B111','HRP_B111','PIT-HRP'),
  ('HRP_B112','HRP_B112','PIT-HRP'),
  ('HRP_B113','HRP_B113','PIT-HRP'),
  ('HRP_B114','HRP_B114','PIT-HRP'),
  ('HRP_B115','HRP_B115','PIT-HRP'),
  ('HRP_B116','HRP_B116','PIT-HRP'),
  ('HRP_B117','HRP_B117','PIT-HRP'),
  ('HRP_B118','HRP_B118','PIT-HRP')
on conflict (id) do update set area = excluded.area;
