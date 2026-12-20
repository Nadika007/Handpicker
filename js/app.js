/* ================================================================
   HANDPICKER — aplikasi lapangan (offline-first)
   ================================================================ */
"use strict";
const { esc, num, uid, isoLocal } = HPK;
const HARI=["MINGGU","SENIN","SELASA","RABU","KAMIS","JUMAT","SABTU"];
const BULAN=["JANUARI","FEBRUARI","MARET","APRIL","MEI","JUNI","JULI","AGUSTUS","SEPTEMBER","OKTOBER","NOVEMBER","DESEMBER"];

let ID = { nama:"", regu:"", deviceId:"" };
let MASTERS = HPK.localMasters();
let ENTRIES = [];
let form = null;
let fotoData = null;

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const kgArtco = () => MASTERS.params.kgArtco || 60;

function toast(msg, err){
  const t=$("#toast"); t.textContent=msg; t.className = err ? "show err" : "show";
  clearTimeout(t._h); t._h=setTimeout(()=>t.className="",2800);
}

/* ---------- formulir ---------- */
function blankForm(keepHeader){
  const base = {
    id:uid(), tanggal:isoLocal(new Date()), shift:1, jam:"06.00-18.00 WIB", cuaca:"CERAH",
    lokasi:"PIT", area:"", jetty:"", tim:3, material:""
  };
  if(keepHeader){
    ["tanggal","shift","jam","cuaca","lokasi","area","jetty","tim"].forEach(k => base[k] = keepHeader[k]);
  }
  base.rows = [newRow()];
  return base;
}
function newRow(prev){
  return { jam:"", artco:0, seam: (prev&&prev.seam) || (MASTERS.seams[0]&&MASTERS.seams[0].id) || "", blok:(prev&&prev.blok)||"", slot:(prev&&prev.slot)||"", ket:"" };
}
// pilihan jam kerja per baris, mengikuti shift (1 = siang, 2 = malam)
const JAM_SHIFT = { 1:["06-12","13-18"], 2:["18-24","01-06"] };
const jamKerja = sh => (JAM_SHIFT[sh] || JAM_SHIFT[1]).map(j => ({ id:j, nama:j }));
const totalArtco = f => f.rows.reduce((s,r)=>s+num(r.artco),0);
const totalKg = f => totalArtco(f) * kgArtco();
const isSaved = () => ENTRIES.some(e => e.id === form.id);

function setSeg(sel, val){ $$(sel+" button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v == val))); }
function bindSeg(sel, cb){
  $(sel).addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; setSeg(sel, b.dataset.v); cb(b.dataset.v); });
}
// blok yang dipilih mengikuti area (blok tanpa area tampil di semua area)
// slot stockpile mengikuti area (mis. PORT-BS); kalau area tidak punya daftar slot, slot diketik manual
const slotsOfArea = () => (MASTERS.slots||[]).filter(x => !x.area || x.area === form.area);
const bloksOfArea = () => MASTERS.bloks.filter(b => !b.area || b.area === form.area);
const areaName = id => (MASTERS.areas.find(a=>a.id===String(id))||{}).nama || id || "";
const seamName = id => (MASTERS.seams.find(x=>x.id===String(id))||{}).nama || id || "";
const blokName = id => (MASTERS.bloks.find(x=>x.id===String(id))||{}).nama || id || "";

function optList(list, selected, blank){
  let html = `<option value="">${blank}</option>`;
  let found = false;
  list.forEach(x => { const sel = x.id===String(selected); if(sel) found=true; html += `<option value="${esc(x.id)}"${sel?" selected":""}>${esc(x.nama)}</option>`; });
  // nilai lama yang sudah tidak ada di master tetap ditampilkan supaya tidak hilang diam-diam
  if(selected && !found) html += `<option value="${esc(selected)}" selected>${esc(selected)} (lama)</option>`;
  return html;
}
function paintAreaSelect(){ $("#f-area").innerHTML = optList(MASTERS.areas.filter(a=>a.lokasi===form.lokasi), form.area, "Pilih area"); }
function toggleJetty(){ $("#jettyfld").hidden = form.lokasi !== "PORT"; if(form.lokasi!=="PORT") form.jetty=""; }

function paintHeader(){
  $("#f-tgl").value = form.tanggal;
  const d = new Date(form.tanggal + "T00:00:00");
  $("#f-hari").value = isNaN(d) ? "" : HARI[d.getDay()];
  $("#f-jam").value = form.jam;
  paintAreaSelect(); toggleJetty();
  $("#f-jetty").value = form.jetty || "";
  $("#f-tim").value = form.tim;
  $("#f-mat").value = form.material || "";
  setSeg("#f-shift", form.shift); setSeg("#f-cuaca", form.cuaca); setSeg("#f-lokasi", form.lokasi);
  $("#editinfo").textContent = isSaved() ? "MENGEDIT LAPORAN TERSIMPAN" : "";
}

function paintRows(){
  const box = $("#rows"); box.innerHTML = "";
  form.rows.forEach((r,i) => {
    const el = document.createElement("div");
    el.className = "rowcard";
    const seamBad = num(r.artco)>0 && !r.seam;
    el.innerHTML = `
      <span class="rnum">${String(i+1).padStart(2,"0")}</span>
      ${form.rows.length>1 ? `<button class="del" data-del="${i}" aria-label="Hapus baris">&times;</button>` : ''}
      <div class="inner">
        <div class="fld"><label>Jumlah artco</label>
          <div class="stepper">
            <button type="button" data-mn="${i}" aria-label="Kurangi">&minus;</button>
            <input type="number" inputmode="numeric" min="0" data-k="artco" data-i="${i}" value="${esc(r.artco)}">
            <button type="button" data-pl="${i}" aria-label="Tambah">+</button>
          </div>
        </div>
        <div class="grid3">
          <div class="fld"><label>Seam</label><select data-k="seam" data-i="${i}" class="${seamBad?"bad":""}">${optList(MASTERS.seams, r.seam, "-")}</select></div>
          <div class="fld"${bloksOfArea().length||r.blok?"":" hidden"}><label>Blok</label><select data-k="blok" data-i="${i}">${optList(bloksOfArea(), r.blok, "-")}</select></div>
          <div class="fld"><label>Slot</label>${slotsOfArea().length
            ? `<select data-k="slot" data-i="${i}">${optList(slotsOfArea(), r.slot, "-")}</select>`
            : `<input data-k="slot" data-i="${i}" value="${esc(r.slot)}" placeholder="mis. 7">`}</div>
        </div>
        <div class="fld"><label>Jam kerja</label><select data-k="jam" data-i="${i}">${optList(jamKerja(form.shift), r.jam, "Pilih jam")}</select></div>
        <div class="fld"><label>Keterangan</label><input data-k="ket" data-i="${i}" value="${esc(r.ket)}" placeholder="stock / ROM / dsb"></div>
      </div>`;
    box.appendChild(el);
  });
  $("#rowcount").textContent = form.rows.length + " baris";
  if(typeof locked !== "undefined" && locked) setLocked(true);
}
function paintTotals(){
  $("#tArtco").textContent = totalArtco(form);
  $("#tKg").innerHTML = totalKg(form).toLocaleString("id-ID") + ' <span class="u">kg</span>';
  $("#kgper").textContent = kgArtco();
}
function refresh(){ paintTotals(); drawCard(); }
function paintAll(){ paintHeader(); paintRows(); refresh(); if(locked) setLocked(true); }

$("#rows").addEventListener("input", e => {
  const t = e.target; if(!t.dataset.k) return;
  const i = +t.dataset.i, k = t.dataset.k;
  form.rows[i][k] = k==="artco" ? Math.max(0, num(t.value)) : t.value;   // seam & blok tetap STRING
  if(k==="seam") t.classList.toggle("bad", num(form.rows[i].artco)>0 && !t.value);
  refresh();
});
$("#rows").addEventListener("click", e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.del !== undefined){ form.rows.splice(+b.dataset.del,1); }
  else if(b.dataset.pl !== undefined){ const i=+b.dataset.pl; form.rows[i].artco = num(form.rows[i].artco)+1; }
  else if(b.dataset.mn !== undefined){ const i=+b.dataset.mn; form.rows[i].artco = Math.max(0, num(form.rows[i].artco)-1); }
  else return;
  paintRows(); refresh();
});
$("#addrow").onclick = () => { form.rows.push(newRow(form.rows[form.rows.length-1])); paintRows(); refresh(); };

/* Kalau laporan yang SUDAH tersimpan diganti tanggal/shift/lokasi-nya, itu pasti laporan
   lain -> beri ID baru supaya laporan lama tidak tertimpa. */
let openedForEdit = false;   // dibuka dari Riwayat = koreksi sengaja, boleh ganti tanggal
function forkIfIdentityChanged(){
  if(isSaved() && !openedForEdit){
    form.id = uid();
    $("#savedbanner").hidden = true;
    toast("Tanggal/shift/lokasi berubah — dibuat sebagai laporan BARU");
  }
}
$("#f-tgl").oninput = e => { forkIfIdentityChanged(); form.tanggal = e.target.value; paintHeader(); refresh(); };
$("#f-jam").oninput = e => { form.jam = e.target.value; drawCard(); };
$("#f-area").onchange = e => {
  form.area = e.target.value;
  const ok = new Set(bloksOfArea().map(b=>b.id)), okS = new Set(slotsOfArea().map(x=>x.id));
  form.rows.forEach(r => { if(r.blok && !ok.has(r.blok)) r.blok = "";                      // blok area lain dikosongkan
    if(r.slot && slotsOfArea().length && !okS.has(r.slot)) r.slot = ""; });
  paintRows(); drawCard();
};
$("#f-jetty").oninput = e => { form.jetty = e.target.value; drawCard(); };
$("#f-tim").oninput = e => { form.tim = num(e.target.value); drawCard(); };
$("#f-mat").oninput = e => { form.material = e.target.value; drawCard(); };
const JAM_DEF = { 1:"06.00-18.00 WIB", 2:"18.00-06.00 WIB" };
bindSeg("#f-shift", v => {
  if(+v!==form.shift) forkIfIdentityChanged();
  if(form.jam === JAM_DEF[form.shift] || !form.jam) form.jam = JAM_DEF[+v];   // ikut ganti kalau masih default
  form.shift = +v;
  const ok = JAM_SHIFT[form.shift] || [];
  form.rows.forEach(r => { if(r.jam && !ok.includes(r.jam)) r.jam = ""; });   // jam shift lain dikosongkan
  paintHeader(); paintRows(); drawCard();
});
bindSeg("#f-cuaca", v => { form.cuaca = v; drawCard(); });
bindSeg("#f-lokasi", v => { if(v!==form.lokasi) forkIfIdentityChanged(); form.lokasi = v; form.area=""; paintHeader(); drawCard(); });

/* ---------- foto ---------- */
function handleFotoInput(e){
  const file = e.target.files[0]; if(!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 1100, sc = Math.min(1, max/Math.max(img.width,img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width*sc); c.height = Math.round(img.height*sc);
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);
      setFoto(c.toDataURL("image/jpeg",0.7));
    };
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}
function setFoto(data){
  fotoData = data || null;
  cardImg = null;                                   // perbaikan: kartu tidak lagi menampilkan foto lama
  $("#fotoimg").src = fotoData || "";
  $("#fotoprev").hidden = !fotoData;
  $("#f-foto-camera").value=""; $("#f-foto-galeri").value="";
  drawCard();
}
$("#f-foto-camera").onchange = handleFotoInput;
$("#f-foto-galeri").onchange = handleFotoInput;
$("#btn-foto-camera").onclick = () => $("#f-foto-camera").click();
$("#btn-foto-galeri").onclick = () => $("#f-foto-galeri").click();
$("#delfoto").onclick = () => setFoto(null);

/* ---------- kartu laporan (canvas) ---------- */
const C = { navy:"#1F3864", sky:"#9DC3E6", brown:"#843C0C", peach:"#F8CBAD", peach2:"#FBE5D6", line:"#000", white:"#FFF", ink:"#000" };
let cardImg = null;
function box(g,x,y,w,h,fill){ if(fill){g.fillStyle=fill; g.fillRect(x,y,w,h);} g.strokeStyle=C.line; g.lineWidth=1; g.strokeRect(x+.5,y+.5,w-1,h-1); }
function txt(g,s,x,y,w,h,o={}){
  g.fillStyle=o.color||C.ink;
  g.font=(o.bold?"bold ":"")+(o.size||13)+'px system-ui, "Segoe UI", Roboto, sans-serif';
  g.textBaseline="middle";
  const al=o.align||"left"; g.textAlign = al;
  const px = al==="center" ? x+w/2 : al==="right" ? x+w-7 : x+7;
  let str=String(s??"");
  while(g.measureText(str).width > w-12 && str.length>1) str=str.slice(0,-1);
  g.fillText(str, px, y+h/2+1);
}
function wrapText(text, maxW, size){
  const g = (wrapText._c = wrapText._c || document.createElement("canvas").getContext("2d"));
  g.font = size + 'px system-ui, "Segoe UI", Roboto, sans-serif';
  const out = [];
  String(text).split(/\n/).forEach(par => {
    let cur = "";
    par.split(/\s+/).filter(Boolean).forEach(w => {
      const t = cur ? cur + " " + w : w;
      if(g.measureText(t).width > maxW && cur){ out.push(cur); cur = w; } else cur = t;
    });
    out.push(cur);
  });
  return out.length ? out : [""];
}
function drawCard(){
  const cv = $("#kartu"), W = 600, M = 8, IW = W - M*2, S = 2;
  const rows = form.rows;
  const detH = Math.max(rows.length,1) * 30;
  const photoH = fotoData ? 190 : 46;
  const headerLines = 6 + (form.lokasi === "PORT" ? 1 : 0);
  const matLines = wrapText(form.material || "", IW - 150 - 14, 13).slice(0, 4);
  const matH = Math.max(28, matLines.length * 18 + 10);
  const H = 8 + 46 + headerLines*28 + 14 + 34 + 30 + detH + 30 + 14 + 2*28 + matH + photoH + 18;
  cv.width = W*S; cv.height = H*S;
  const g = cv.getContext("2d"); g.setTransform(S,0,0,S,0,0);
  g.fillStyle = C.white; g.fillRect(0,0,W,H);

  let y = 8;
  box(g, M, y, IW, 46, C.navy);
  txt(g, "LAPORAN HANDPICKER " + form.lokasi, M, y, IW, 46, {bold:true,size:23,color:C.white,align:"center"});
  y += 46;
  const LW = 150;
  const line = (label, value) => {
    box(g, M, y, LW, 28, C.sky); txt(g, label, M, y, LW, 28, {bold:true});
    box(g, M+LW, y, IW-LW, 28, C.white); txt(g, value, M+LW, y, IW-LW, 28, {});
    y += 28;
  };
  const d = new Date(form.tanggal+"T00:00:00");
  line("Hari", isNaN(d)?"":HARI[d.getDay()]);
  line("Tanggal", isNaN(d)?"":`${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`);
  line("Shift", String(form.shift));
  line("Jam", form.jam);
  line("Cuaca", form.cuaca);
  box(g, M, y, LW, 28, C.sky); txt(g, "Lokasi", M, y, LW, 28, {bold:true});
  box(g, M+LW, y, 150, 28, C.white); txt(g, form.lokasi, M+LW, y, 150, 28, {});
  box(g, M+LW+150, y, 110, 28, C.sky); txt(g, "AREA", M+LW+150, y, 110, 28, {bold:true,align:"center"});
  box(g, M+LW+260, y, IW-LW-260, 28, C.white); txt(g, areaName(form.area), M+LW+260, y, IW-LW-260, 28, {});
  y += 28;
  if(form.lokasi === "PORT") line("Jetty", form.jetty || "-");
  y += 14;

  box(g, M, y, IW, 34, C.brown);
  txt(g, "DETAIL", M, y, IW, 34, {bold:true,size:19,color:C.white,align:"center"});
  y += 34;
  const cw = [105, 55, 80, 65, 65, IW-370];
  const head = ["Jam Kerja","Artco","Seam","Blok","Slot","Keterangan"];
  let x = M;
  head.forEach((h,i)=>{ box(g,x,y,cw[i],30,C.peach); txt(g,h,x,y,cw[i],30,{bold:true,align:"center"}); x+=cw[i]; });
  y += 30;
  rows.forEach(r => {
    x = M;
    [r.jam, r.artco||"", seamName(r.seam), blokName(r.blok), r.slot||"", r.ket||""].forEach((v,i)=>{ box(g,x,y,cw[i],30,C.white); txt(g,v,x,y,cw[i],30,{align:i===5?"left":"center"}); x+=cw[i]; });
    y += 30;
  });
  if(!rows.length){ box(g,M,y,IW,30,C.white); y+=30; }
  box(g, M, y, cw[0], 30, C.peach2); txt(g, "Total", M, y, cw[0], 30, {bold:true});
  box(g, M+cw[0], y, IW-cw[0], 30, C.peach2); txt(g, totalArtco(form) + " artco", M+cw[0], y, IW-cw[0], 30, {bold:true});
  y += 30 + 14;

  line("Jumlah Tim", form.tim + " Orang");
  line("Jumlah Parting", totalKg(form).toLocaleString("id-ID") + " Kg");
  box(g, M, y, LW, matH, C.sky); txt(g, "Material", M, y, LW, matH, {bold:true});
  box(g, M+LW, y, IW-LW, matH, C.white);
  matLines.forEach((s, i) => txt(g, s, M+LW, y + 5 + i*18, IW-LW, 18, {}));
  y += matH;

  box(g, M, y, LW, photoH, C.sky); txt(g, "Dokumentasi", M, y, LW, photoH, {bold:true});
  box(g, M+LW, y, IW-LW, photoH, C.white);
  if(fotoData && cardImg && cardImg.src === fotoData && cardImg.complete && cardImg.naturalWidth){
    const bw = IW-LW-4, bh = photoH-4;
    const sc = Math.min(bw/cardImg.naturalWidth, bh/cardImg.naturalHeight);
    const w2 = cardImg.naturalWidth*sc, h2 = cardImg.naturalHeight*sc;
    g.drawImage(cardImg, M+LW+2+(bw-w2)/2, y+2+(bh-h2)/2, w2, h2);
  } else if(fotoData){
    cardImg = new Image(); cardImg.onload = drawCard; cardImg.src = fotoData;
  } else {
    txt(g, "— tidak ada foto —", M+LW, y, IW-LW, photoH, {color:"#999",align:"center"});
  }
  y += photoH + 4;
  g.fillStyle="#8A9099"; g.font='10px ui-monospace, monospace'; g.textAlign="right"; g.textBaseline="top";
  g.fillText((ID.nama||"").toUpperCase() + (ID.regu?" · "+ID.regu:"") + " · " + form.id, W-M, y+2);
}

/* ---------- gambar & bagikan ---------- */
const cardFilename = () => `Handpicker_${form.lokasi}_${form.tanggal}_S${form.shift}.png`;
const cardBlob = () => new Promise(r => $("#kartu").toBlob(r, "image/png"));
async function downloadCard(){
  const b = await cardBlob(); const u = URL.createObjectURL(b);
  const a = document.createElement("a"); a.href=u; a.download=cardFilename(); a.click();
  setTimeout(()=>URL.revokeObjectURL(u), 4000);
}
$("#dl").onclick = async () => { await downloadCard(); toast("Gambar tersimpan"); };
async function shareCard(){
  const b = await cardBlob();
  const file = new File([b], cardFilename(), {type:"image/png"});
  const teks = `LAPORAN HANDPICKER ${form.lokasi} — ${areaName(form.area)}\n${form.tanggal} · Shift ${form.shift}\nTotal ${totalArtco(form)} artco = ${totalKg(form).toLocaleString("id-ID")} kg`;
  if(navigator.canShare && navigator.canShare({files:[file]})){
    try{ await navigator.share({files:[file], text:teks}); return; }catch(e){ if(e.name==="AbortError") return; }
  }
  await downloadCard(); toast("Gambar diunduh — lampirkan ke WA");
}
$("#share").onclick = shareCard;
$("#share2").onclick = shareCard;

/* ---------- simpan ---------- */
function formSnapshot(f){
  return JSON.stringify({ tanggal:f.tanggal, shift:f.shift, jam:f.jam, cuaca:f.cuaca, lokasi:f.lokasi, area:f.area, jetty:f.jetty,
    tim:f.tim, material:f.material, rows:f.rows });
}
function validate(){
  if(!form.tanggal) return "Isi tanggal dulu";
  if(!form.area) return "Pilih Area dulu";
  const bad = form.rows.findIndex(r => num(r.artco)>0 && !r.seam);
  if(bad>=0) return `Baris ${bad+1}: pilih Seam (artco tanpa seam tidak masuk rekap)`;
  return "";
}
let isSaving = false;
$("#save").onclick = async () => {
  if(isSaving) return;
  const err = validate(); if(err){ toast(err, true); paintRows(); return; }
  if(totalArtco(form) === 0 && !confirm("Total artco 0. Tetap simpan?")) return;
  isSaving = true; $("#save").disabled = true;
  try{
    if(locked || ENTRIES.some(e => e.id === form.id)) return toast("Laporan ini sudah tersimpan & terkunci", true);
    const i = -1, existing = null;
    const snapshot = formSnapshot(form);

    const rec = JSON.parse(JSON.stringify(form));
    // buang baris kosong total
    rec.rows = rec.rows.filter(r => num(r.artco)>0 || r.seam || r.ket || r.jam || r.slot);
    if(!rec.rows.length) rec.rows = [newRow()];
    Object.assign(rec, {
      foto: fotoData, pelapor: ID.nama, regu: ID.regu, device: ID.deviceId,
      kgArtco: kgArtco(), totalArtco: totalArtco(rec), totalKg: totalArtco(rec)*kgArtco(),
      areaNama: areaName(rec.area),
      dibuat: existing ? existing.dibuat : new Date().toISOString(),
      diubah: new Date().toISOString(),
      _snapshot: snapshot,
      synced: false,
      fotoSynced: existing && existing.foto === fotoData ? !!existing.fotoSynced : !fotoData,
      fotoUrl: existing && existing.foto === fotoData ? (existing.fotoUrl||"") : ""
    });
    if(i >= 0) ENTRIES[i] = rec; else ENTRIES.unshift(rec);
    await persist();
    openedForEdit = false;
    paintList(); paintBadge(); showSaved(rec, true);
    toast(HPK.isDemo() ? "Tersimpan di HP (mode demo)" : "Laporan tersimpan di HP");
    trySync();
  }catch(e){
    toast("Gagal menyimpan: " + e.message, true);
  }finally{
    isSaving = false; $("#save").disabled = false;
  }
};
/* Laporan yang sudah disimpan TERKUNCI di HP: hanya bisa dilihat & dibagikan ke WA.
   Edit/hapus hanya oleh QC lewat dashboard. */
let locked = false;
function setLocked(on){
  locked = on;
  document.body.classList.toggle("locked", on);
  $$("#v-isi input, #v-isi select, #v-isi textarea, #v-isi .seg button, #v-isi .stepper button, #v-isi .rowcard .del").forEach(el => el.disabled = on);
  $("#editinfo").textContent = on ? "TERKUNCI — KOREKSI LEWAT QC" : "";
}
function showSaved(rec, baru){
  $("#savedtitle").textContent = baru ? "✓ Laporan tersimpan" : "Laporan tersimpan (hanya lihat)";
  $("#savedinfo").textContent = `${rec.tanggal} · Shift ${rec.shift} · ${rec.totalArtco} artco. Laporan ini terkunci — kalau ada yang salah, minta QC mengoreksi lewat dashboard. Tekan "Laporan baru" untuk mengisi laporan berikutnya.`;
  $("#savedbanner").hidden = false;
  setLocked(true);
  window.scrollTo({top:0, behavior:"smooth"});
}
function startNew(keep){
  form = blankForm(keep ? form : null); setFoto(null); openedForEdit = false;
  $("#savedbanner").hidden = true; setLocked(false); paintAll();
}
$("#newrep").onclick = () => { startNew(true); toast("Formulir baru — kepala laporan dipertahankan"); };
$("#reset").onclick = () => { if(confirm("Kosongkan formulir?")) startNew(false); };

async function persist(){ await Store.set("entries", ENTRIES); paintStat(); }

/* ---------- riwayat ---------- */
function paintList(){
  const box = $("#list");
  if(!ENTRIES.length){ box.innerHTML = '<div class="empty"><b>Belum ada laporan</b>Isi formulir di tab LAPORAN, lalu tekan Simpan.</div>'; return; }
  box.innerHTML = ENTRIES.map(e => `
    <div class="item">
      <div class="meta">
        <div class="t1">${esc(e.lokasi)} · ${esc(areaName(e.area) || e.areaNama || "—")}</div>
        <div class="t2">${esc(e.tanggal)} · SHIFT ${esc(e.shift)} · ${num(e.totalKg).toLocaleString("id-ID")} KG</div>
        <div style="margin-top:5px">
          <span class="tag ${e.synced?"sync":"pend"}">${e.synced?"TERKIRIM":"MENUNGGU SINYAL"}</span>
          ${e.foto ? ` <span class="tag ${e.fotoSynced?"sync":"pend"}">${e.fotoSynced?"FOTO TERKIRIM":"FOTO MENUNGGU"}</span>` : ""}
        </div>
      </div>
      <div class="n">${num(e.totalArtco)}<small>ARTCO</small></div>
      <button class="btn ghost sm" style="width:auto;padding:8px 10px" data-edit="${esc(e.id)}">Lihat</button>
    </div>`).join("");
}
$("#list").addEventListener("click", e => {
  const b = e.target.closest("[data-edit]"); if(!b) return;
  const rec = ENTRIES.find(x => x.id === b.dataset.edit); if(!rec) return;
  form = JSON.parse(JSON.stringify(rec));
  ["foto","pelapor","regu","device","kgArtco","totalArtco","totalKg","areaNama","dibuat","diubah","_snapshot","synced","fotoSynced","fotoUrl"].forEach(k=>delete form[k]);
  setFoto(rec.foto || null);
  paintAll(); go("isi"); showSaved(rec, false);
});
function paintBadge(){
  const n = ENTRIES.filter(e=>!e.synced || (e.foto && !e.fotoSynced)).length;
  const b = $("#qbadge"); b.hidden = !n; b.textContent = n;
}

/* ---------- sinkronisasi ---------- */
function paintNet(){
  const on = navigator.onLine;
  $("#netpill").className = "pill " + (on ? "on" : "off");
  $("#nettext").textContent = on ? "ONLINE" : "OFFLINE";
  $("#demopill").hidden = !HPK.isDemo();
}
window.addEventListener("online", () => { paintNet(); fetchMasters(true); trySync(); });
window.addEventListener("offline", paintNet);

function ringkas(e){ const { foto, _snapshot, synced, fotoSynced, ...sisa } = e; return sisa; }

let isSyncing = false;
async function trySync(silent=true){
  if(HPK.isDemo()){ if(!silent) toast("Mode demo — server belum diatur di SETELAN", true); return; }
  if(!navigator.onLine){ if(!silent) toast("Tidak ada sinyal", true); return; }
  if(isSyncing){ if(!silent) toast("Sedang mengirim, tunggu sebentar…"); return; }
  isSyncing = true;
  try{
    const pend = ENTRIES.filter(e => !e.synced || (e.foto && !e.fotoSynced));
    if(!pend.length){ if(!silent) toast("Semua laporan sudah terkirim"); return; }
    if(!silent) toast("Mengirim " + pend.length + " laporan…");
    let ok = 0, fotoOk = 0, pesan = "";
    for(const e of pend){
      try{
        const snap = e._snapshot, foto = e.foto;
        if(!e.synced){
          await HPK.call("upsert", { entry: ringkas(e), adaFoto: !!e.foto });   // ID sama dikirim ulang -> diabaikan server (anti dobel)
          const cur = ENTRIES.find(x=>x.id===e.id);
          if(cur && cur._snapshot === snap){ cur.synced = true; ok++; }
        }
        const cur2 = ENTRIES.find(x=>x.id===e.id);
        if(cur2 && cur2.synced && cur2.foto && !cur2.fotoSynced && cur2.foto === foto){
          try{
            const j = await HPK.call("foto", { id: e.id, dataUrl: foto }, 90000);
            if(cur2.foto === foto){ cur2.fotoSynced = true; cur2.fotoUrl = j.url || ""; fotoOk++; }
          }catch(errFoto){ /* dicoba lagi pada sinkron berikutnya */ }
        }
      }catch(err){ pesan = err.message; break; }
    }
    if(ok || fotoOk){
      await persist(); paintList(); paintBadge();
      toast([ok?ok+" laporan":"", fotoOk?fotoOk+" foto":""].filter(Boolean).join(" & ") + " terkirim");
    } else if(!silent && pesan){ toast("Gagal mengirim: " + pesan, true); }
  } finally { isSyncing = false; }
}
$("#syncnow").onclick = () => trySync(false);
setInterval(() => trySync(true), 90000);   // event 'online' di HP sering tidak andal

async function fetchMasters(silent){
  if(HPK.isDemo()){
    MASTERS = HPK.localMasters();
    if(!silent) toast("Mode demo — memakai master lokal");
    afterMasters(); return;
  }
  if(!navigator.onLine){ if(!silent) toast("Tidak ada sinyal", true); return; }
  try{
    const j = await HPK.call("masters");
    MASTERS = HPK.normMasters(j);
    await Store.set("masters", MASTERS);
    afterMasters();
    if(!silent) toast("Area/Seam/Blok diperbarui");
  }catch(e){ if(!silent) toast("Gagal ambil master: " + e.message, true); }
}
function afterMasters(){ paintMasterStat(); paintAreaSelect(); paintRows(); refresh(); paintList(); }
$("#syncmasters").onclick = () => fetchMasters(false);

/* ---------- ekspor cadangan ---------- */
$("#expfile").onclick = () => {
  const slim = ENTRIES.map(({foto, ...r}) => r);
  const b = new Blob([JSON.stringify({v:2, device:ID.deviceId, entries:slim}, null, 1)], {type:"application/json"});
  const u = URL.createObjectURL(b);
  const a = document.createElement("a"); a.href=u; a.download=`handpicker_${ID.deviceId}_${isoLocal(new Date())}.json`; a.click();
  setTimeout(()=>URL.revokeObjectURL(u), 4000);
};

/* ---------- setelan ---------- */
$("#saveid").onclick = async () => {
  ID.nama = $("#s-nama").value.trim(); ID.regu = $("#s-regu").value.trim();
  await Store.set("id", ID); paintWho(); drawCard(); toast("Identitas tersimpan");
};
$("#savecfg").onclick = () => {
  HPK.setCfg($("#s-url").value, $("#s-key").value);
  paintNet(); toast(HPK.isDemo() ? "Mode demo aktif" : "Server tersimpan");
  if(!HPK.isDemo()) fetchMasters(true);
};
$("#testcfg").onclick = async () => {
  HPK.setCfg($("#s-url").value, $("#s-key").value); paintNet();
  if(HPK.isDemo()) return toast("Alamat server masih kosong", true);
  toast("Menghubungi server…");
  try{ const j = await HPK.call("ping"); toast("Server OK" + (j.nama ? " — " + j.nama : "")); fetchMasters(true); }
  catch(e){ toast(e.message, true); }
};

function paintWho(){ $("#who").textContent = [ID.nama || "nama belum diisi", ID.regu].filter(Boolean).join(" · "); }
function paintStat(){
  const pend = ENTRIES.filter(e=>!e.synced).length;
  const modeTxt = {idb:"IndexedDB", local:"localStorage (foto tidak disimpan)", memory:"memori sementara — data hilang saat ditutup!"}[Store.mode];
  $("#stat").innerHTML = `<b>${ENTRIES.length}</b> laporan tersimpan · <b>${pend}</b> menunggu kirim<br>Penyimpanan: ${esc(modeTxt)}<br>ID perangkat: <code>${esc(ID.deviceId)}</code>`;
}
function paintMasterStat(){
  $("#masterstat").innerHTML = `Area: <b>${MASTERS.areas.length}</b> · Seam: <b>${MASTERS.seams.length}</b> · Blok: <b>${MASTERS.bloks.length}</b> · Slot: <b>${(MASTERS.slots||[]).length}</b> · 1 artco = <b>${kgArtco()}</b> kg` + (HPK.isDemo() ? " · <b>(master lokal/demo)</b>" : "");
}

/* ---------- navigasi ---------- */
function go(v){
  $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-"+v));
  $$(".tabs button").forEach(b => b.setAttribute("aria-current", String(b.dataset.v===v)));
  window.scrollTo(0,0);
  if(v==="isi") drawCard();
  if(v==="setelan"){ paintStat(); paintMasterStat(); }
}
$$(".tabs button").forEach(b => b.onclick = () => go(b.dataset.v));

/* ---------- mulai ---------- */
(async function init(){
  await Store.init();
  ID = Object.assign(ID, (await Store.get("id")) || {});
  if(!ID.deviceId){ ID.deviceId = "HP-" + uid().slice(-5).toUpperCase(); await Store.set("id", ID); }
  ENTRIES = (await Store.get("entries")) || [];
  // bersihkan riwayat lama yang sudah terkirim (> 30 hari) supaya HP tidak penuh
  const batas = Date.now() - 30*864e5, sebelum = ENTRIES.length;
  ENTRIES = ENTRIES.filter(e => !(e.synced && (!e.foto || e.fotoSynced) && Date.parse(e.dibuat || e.tanggal) < batas));
  if(ENTRIES.length !== sebelum) await Store.set("entries", ENTRIES);
  if(HPK.isDemo()) MASTERS = HPK.localMasters();
  else { const m = await Store.get("masters"); if(m) MASTERS = HPK.normMasters(m); }

  $("#s-nama").value = ID.nama; $("#s-regu").value = ID.regu;
  const c = HPK.cfg(); $("#s-url").value = c.url; $("#s-key").value = c.key;

  form = blankForm();
  paintWho(); paintAll(); paintList(); paintBadge(); paintNet(); paintStat(); paintMasterStat();
  if(!HPK.isDemo() && navigator.onLine){ await fetchMasters(true); setTimeout(()=>trySync(), 1500); }

  if("serviceWorker" in navigator && location.protocol.startsWith("http")){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
})();
