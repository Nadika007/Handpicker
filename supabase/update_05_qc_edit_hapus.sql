-- =====================================================================
-- UPDATE 05 — QC (akun login) boleh menghapus laporan dan fotonya dari dashboard.
-- Edit laporan sudah diizinkan sejak awal. HP lapangan (anon) tetap TIDAK bisa menghapus.
-- Jalankan sekali di SQL Editor > New query. Aman diulang.
-- =====================================================================
grant delete on laporan to authenticated;
drop policy if exists "qc hapus laporan" on laporan;
create policy "qc hapus laporan" on laporan for delete to authenticated using (true);

drop policy if exists "qc hapus foto" on storage.objects;
create policy "qc hapus foto" on storage.objects for delete to authenticated using (bucket_id = 'foto');
