# Handpicker — Laporan Harian & Dashboard QC

Aplikasi lapangan offline-first untuk tim handpicker, ditambah dashboard QC (ringkasan statistik, peta area, matriks rekap PIT/PORT, daftar laporan, setelan database master). Halaman di-hosting di GitHub Pages, dengan **Supabase** sebagai database.

| Halaman | Untuk siapa | Isi |
|---|---|---|
| `index.html` | Pengawas/leader handpicker (HP) | Isi laporan, kartu laporan ke WA, antrean kirim saat ada sinyal |
| `dashboard.html` | QC | Ringkasan, peta area, matriks rekap (salin ke Excel / unduh .xlsx), daftar laporan + foto, setelan database |

Tanpa alamat server, keduanya berjalan dalam **mode demo** (data hanya di browser; ada tombol "Buat data contoh" di Dashboard → Setelan Database).

## 1. Siapkan Supabase

1. Buka proyek Supabase → **SQL Editor** → New query → tempel isi `supabase/schema.sql` → **Run**, lalu ulangi dengan `supabase/update_02_blok_rom.sql` (lokasi ROM, 86 blok dari blok.shp) `supabase/update_03_rom_abc.sql` (ROM A/B/C beserta petaknya A1–A3, B1–B5, C1), dan `supabase/update_04_slot_port.sql` (tabel slot SO port Agustus 2026), `supabase/update_05_qc_edit_hapus.sql` (QC boleh menghapus laporan dari dashboard), dan `supabase/update_06_keamanan.sql` (HP hanya boleh menambah; ubah/hapus hanya QC; foto JPEG maks 3 MB).
   Ini membuat tabel `laporan`, `m_area`, `m_seam`, `m_blok`, `param`, view `v_detail` & `v_rekap`, bucket foto `foto`, dan aturan keamanan.
2. **Authentication → Users → Add user**: buat akun email + password untuk QC (dipakai login di dashboard untuk mengubah master).
3. **Project Settings → API**: salin *Project URL* dan *anon / publishable key*.

Aturan keamanan (RLS):
- HP lapangan (kunci anon) boleh membaca, mengirim, dan memperbarui laporan, serta mengunggah foto. **Tidak bisa menghapus** laporan dan tidak bisa mengubah master.
- Master (Area/Seam/Blok/parameter) hanya bisa diubah oleh akun QC yang login.
- Jangan pernah menaruh *service_role / secret key* di repo.

## 2. Isi `js/config.js`

```js
API_URL: "https://xxxx.supabase.co",
KEY: "anon-key-anda",
```

## 3. Pasang di GitHub Pages

1. Repo **Public**, misalnya `Nadika007/handpicker`. Upload semua isi folder ini → Commit.
2. Settings → Pages → *Deploy from a branch* → `main` / `(root)`.
3. Aplikasi: `https://nadika007.github.io/handpicker/` · Dashboard: `https://nadika007.github.io/handpicker/dashboard.html`
4. Di HP: buka aplikasi saat ada sinyal → menu browser → **Tambahkan ke layar utama**. Setelah itu bisa dibuka tanpa sinyal.

> Setiap kali file aplikasi diubah, naikkan `VERSI` di `sw.js` (mis. `hpk-v2`) supaya HP mengambil versi baru.

## Rekap ke spreadsheet

- **Dashboard → Matriks Rekap**: salin angka langsung ke sel C6 sheet PIT/PORT, atau unduh .xlsx (sheet PIT, PORT, DATA).
- **Google Sheets otomatis (opsional)**: `sheets/tarik-supabase.gs` menarik data tiap jam ke sheet DATA, REKAP_PIT, REKAP_PORT. Petunjuk ada di kepala file.
- **Excel Power Query (opsional)**: Data → From Web → Advanced, URL `https://xxxx.supabase.co/rest/v1/v_rekap?select=*`, header `apikey` = anon key.

## Slot port (update bulanan)

Slot stockpile PORT disimpan di tabel `m_slot` (nama + poligon). Untuk SO bulan baru: zip file `.shp .dbf .prj .shx`, lalu Dashboard → Setelan Database → **Impor SHP slot (.zip)** → pilih area → **Simpan database master** (login QC). Nama slot diambil dari kolom `NAME`, cukup nomornya. Di aplikasi lapangan, kolom Slot otomatis jadi pilihan, dan slot cukup nomornya (mis. Slot 7); seam dipilih terpisah.

## Anti data dobel

Setiap laporan punya ID dari HP. Server melakukan **upsert** berdasarkan ID: kiriman ulang atau laporan yang diedit memperbarui baris yang sama.

## Peta blok & ROM

`data/peta.geojson` (WGS84) berisi poligon blok dari `blok.shp` (properti `id` = nama blok, `area` = ID area) dan ROM A/B/C dari ROM_*.json (UTM 50S; area `id` = ROM-A/B/C, petaknya sebagai blok A1–A3, B1–B5, C1). Dashboard mewarnai poligon sesuai artco. Area tanpa poligon tampil sebagai titik dari lat/lng di Setelan Database.

## Struktur

```
index.html, dashboard.html, sw.js, manifest.webmanifest, icon*
css/app.css, css/dash.css
js/config.js        <- alamat Supabase & anon key
js/api.js           <- lapisan API Supabase + penyimpanan lokal (bersama)
js/app.js           <- aplikasi lapangan
js/dashboard.js     <- dashboard
supabase/schema.sql <- skema database (jalankan sekali)
sheets/tarik-supabase.gs <- opsional: tarik ke Google Sheets
```
