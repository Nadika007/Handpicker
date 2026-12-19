/* ================================================================
   KONFIGURASI SERVER
   ----------------------------------------------------------------
   API_URL : Project URL Supabase, mis. https://abcdxyz.supabase.co
             Biarkan kosong = MODE DEMO (data hanya di HP/laptop ini).
   KEY     : anon / publishable key Supabase (Project Settings > API).
             Kunci ini memang boleh publik; keamanan diatur oleh RLS di schema.sql.
             JANGAN pernah menaruh service_role / secret key di sini.
   Nilai ini bisa juga diubah per perangkat dari menu SETELAN
   (disimpan di browser, menimpa nilai default di bawah).
   ================================================================ */
window.HPK_CONFIG = {
  API_URL: "https://gvydmwkcqsmdifqilfig.supabase.co",
  KEY: "sb_publishable_mVKTaumzKRBJwDXBUANGXw__OGNZNRa",
  APP_NAME: "HANDPICKER",
  // Titik tengah peta kalau belum ada koordinat area (sekitar Muara Teweh)
  MAP_CENTER: [-0.95, 114.89],
  MAP_ZOOM: 11
};
