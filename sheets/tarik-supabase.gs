/* =====================================================================
   Tarik data Handpicker dari Supabase ke Google Sheets (opsional)
   ---------------------------------------------------------------------
   1. Buat Google Sheet > Extensions > Apps Script > tempel file ini.
   2. Isi SUPABASE_URL dan ANON_KEY (sama dengan js/config.js).
   3. Jalankan  tarik  sekali (izinkan akses), lalu  pasangJadwal
      supaya data diperbarui otomatis tiap jam.
   Hasil: sheet DATA (1 baris per baris angkutan) dan REKAP_PIT / REKAP_PORT
   (matriks tanggal × seam × shift, posisi sama dengan blok C6 workbook
   Report Handpicker). Ganti bulan di sel B2 sheet REKAP, lalu jalankan  tarik.
   Akun Google apa pun bisa (tidak butuh akses publik seperti Web App).
   ===================================================================== */
const SUPABASE_URL = "https://GANTI.supabase.co";
const ANON_KEY = "GANTI-ANON-KEY";

function api_(path){
  const r = UrlFetchApp.fetch(SUPABASE_URL + "/rest/v1/" + path, {
    headers: { apikey: ANON_KEY, Authorization: "Bearer " + ANON_KEY }, muteHttpExceptions: true });
  if(r.getResponseCode() >= 300) throw new Error("Supabase: " + r.getContentText());
  return JSON.parse(r.getContentText());
}

function tarik(){
  const ss = SpreadsheetApp.getActive();
  const bulan = bulanAktif_(ss);
  const y = bulan.getFullYear(), m = bulan.getMonth();
  const dari = Utilities.formatDate(new Date(y, m, 1), "GMT+7", "yyyy-MM-dd");
  const sampai = Utilities.formatDate(new Date(y, m + 1, 0), "GMT+7", "yyyy-MM-dd");

  const seams = api_("m_seam?select=id,nama&order=urut,id");
  const kg = (api_("param?select=nilai&nama=eq.kgArtco")[0] || {}).nilai || 60;
  const det = api_(`v_detail?select=tanggal,shift,lokasi,area_nama,jetty,jam_kerja,artco,kg,seam,blok,slot,keterangan,cuaca,tim,pelapor,regu,foto_url,laporan_id` +
                   `&tanggal=gte.${dari}&tanggal=lte.${sampai}&artco=gt.0&order=tanggal,shift&limit=50000`);

  // ---- sheet DATA
  const head = ["TANGGAL","SHIFT","LOKASI","AREA","JETTY","JAM_KERJA","ARTCO","KG","SEAM","BLOK","SLOT","KETERANGAN","CUACA","TIM","PELAPOR","REGU","FOTO","ID_LAPORAN"];
  const D = ss.getSheetByName("DATA") || ss.insertSheet("DATA");
  D.clearContents();
  const vals = det.map(r => [r.tanggal, r.shift, r.lokasi, r.area_nama, r.jetty, r.jam_kerja, Number(r.artco), Number(r.kg), r.seam, r.blok, r.slot, r.keterangan,
                             r.cuaca, r.tim, r.pelapor, r.regu, r.foto_url, r.laporan_id]);
  D.getRange(1,1,1,head.length).setValues([head]).setFontWeight("bold");
  if(vals.length) D.getRange(2,1,vals.length,head.length).setValues(vals);
  D.setFrozenRows(1);

  // ---- sheet REKAP_PIT / REKAP_PORT
  ["PIT","PORT"].forEach(lok => {
    const S = ss.getSheetByName("REKAP_" + lok) || ss.insertSheet("REKAP_" + lok);
    const b2 = S.getRange("B2").getValue();
    S.clear();
    S.getRange("A1").setValue("REKAP ARTCO " + lok + " — diperbarui " + Utilities.formatDate(new Date(), "GMT+7", "dd/MM/yyyy HH:mm")).setFontWeight("bold");
    S.getRange("A2").setValue("Bulan (tgl 1):");
    S.getRange("B2").setValue(b2 instanceof Date ? b2 : new Date(y, m, 1)).setNumberFormat("dd/mm/yyyy").setBackground("#FFF2CC");
    S.getRange(4,2).setValue("TANGGAL");
    seams.forEach((s,i) => { S.getRange(4,3+i*2,1,2).merge().setValue("SEAM " + s.nama); S.getRange(5,3+i*2,1,2).setValues([[1,2]]); });
    const totCol = 3 + seams.length*2;
    S.getRange(4,totCol,1,2).setValues([["TOTAL","TON"]]);
    const nHari = new Date(y, m+1, 0).getDate(), grid = [];
    const idx = {}; det.filter(r => r.lokasi === lok).forEach(r => { const k = r.tanggal+"|"+r.seam+"|"+r.shift; idx[k] = (idx[k]||0) + Number(r.artco); });
    for(let d = 1; d <= nHari; d++){
      const t = Utilities.formatDate(new Date(y, m, d), "GMT+7", "yyyy-MM-dd");
      const row = []; seams.forEach(s => [1,2].forEach(sh => row.push(idx[t+"|"+s.id+"|"+sh] || "")));
      const tot = row.reduce((a,b) => a + (Number(b)||0), 0);
      grid.push([new Date(y, m, d), ...row, tot || "", tot ? tot*kg/1000 : ""]);
    }
    S.getRange(6,2,grid.length,grid[0].length).setValues(grid);
    S.getRange(6,2,grid.length,1).setNumberFormat("dd/mm");
    S.getRange(37,2).setValue("TOTAL");
    for(let c = 3; c <= totCol+1; c++){ const L = S.getRange(1,c).getA1Notation().replace(/\d+/,""); S.getRange(37,c).setFormula(`=SUM(${L}6:${L}36)`); }
    S.getRange(4,2,2,totCol).setFontWeight("bold").setBackground("#F4F5F1").setHorizontalAlignment("center");
    S.getRange(37,2,1,totCol).setFontWeight("bold");
    S.setFrozenRows(5);
  });
}

function bulanAktif_(ss){
  const s = ss.getSheetByName("REKAP_PIT");
  const v = s ? s.getRange("B2").getValue() : null;
  return v instanceof Date ? v : new Date();
}

function pasangJadwal(){
  ScriptApp.getProjectTriggers().forEach(t => { if(t.getHandlerFunction() === "tarik") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("tarik").timeBased().everyHours(1).create();
}
