-- =====================================================================
-- UPDATE 06 — pengetatan keamanan (hasil uji keamanan)
-- Kunci aplikasi (publishable key) bersifat publik karena ada di repo, jadi:
--   * HP (anon) hanya boleh MENAMBAH laporan & foto baru — tidak bisa mengubah,
--     menimpa, atau menghapus laporan/foto yang sudah ada.
--   * Mengubah & menghapus laporan hanya untuk akun QC (login).
--   * Bucket foto dibatasi: hanya JPEG, maks 3 MB per file.
-- Jalankan sekali di SQL Editor > New query. Aman diulang.
-- =====================================================================

-- laporan: anon tidak boleh UPDATE lagi
revoke update on laporan from anon;
drop policy if exists "ubah laporan" on laporan;
drop policy if exists "qc ubah laporan" on laporan;
create policy "qc ubah laporan" on laporan for update to authenticated using (true) with check (true);
grant select, insert, update on laporan to authenticated;

-- foto: anon hanya unggah baru; menimpa hanya QC
drop policy if exists "timpa foto" on storage.objects;
drop policy if exists "qc timpa foto" on storage.objects;
create policy "qc timpa foto" on storage.objects for update to authenticated using (bucket_id = 'foto') with check (bucket_id = 'foto');

update storage.buckets
set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg']
where id = 'foto';
