/* ================================================================
   HANDPICKER — Dashboard QC
   ================================================================ */
"use strict";
const { esc, num, isoLocal } = HPK;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const COL = { s1:"#257de0", s2:"#f47230", grid:"#E2E4DE", text:"#565C64", plan:"#8A9099" };

let MASTERS = HPK.localMasters();
let ALL = [];            // semua laporan periode terpilih (sebelum filter lokasi)
let VIEW = [];           // sesudah filter lokasi
let LOK = "ALL", MLOK = "PIT", TAB = "ringkasan";
const charts = {};
let map = null, mapLayer = null, geo = undefined, mapFeatures = [];

function toast(msg, err){
  const t=$("#toast"); t.textContent=msg; t.className = err ? "show err" : "show";
  clearTimeout(t._h); t._h=setTimeout(()=>t.className="",2800);
}
const kg = () => MASTERS.params.kgArtco || 60;
const areaOf = id => MASTERS.areas.find(a => a.id === String(id));
const areaName = (id, fallback) => (areaOf(id)||{}).nama || fallback || id || "—";
const seamName = id => (MASTERS.seams.find(x=>x.id===String(id))||{}).nama || id || "—";
const fmt = n => Number(n||0).toLocaleString("id-ID", {maximumFractionDigits:1});

/* ---------------- periode ---------------- */
function setRange(a, b){ $("#d-dari").value = isoLocal(a); $("#d-sampai").value = isoLocal(b); }
function days(){
  const a = $("#d-dari").value, b = $("#d-sampai").value, out = [];
  const cur = new Date(a+"T00:00:00"), end = new Date(b+"T00:00:00");
  while(cur <= end && out.length < 370){ out.push(isoLocal(cur)); cur.setDate(cur.getDate()+1); }
  return out;
}
$$(".chip").forEach(c => c.onclick = () => {
  const d = new Date();
  if(c.dataset.q==="bulan") setRange(new Date(d.getFullYear(), d.getMonth(), 1), new Date(d.getFullYear(), d.getMonth()+1, 0));
  if(c.dataset.q==="7"){ const a = new Date(d); a.setDate(a.getDate()-6); setRange(a, d); }
  if(c.dataset.q==="kemarin") setRange(new Date(d.getFullYear(), d.getMonth()-1, 1), new Date(d.getFullYear(), d.getMonth(), 0));
  load();
});
$("#d-dari").onchange = load; $("#d-sampai").onchange = load;
$("#reload").onclick = load;
function bindSeg(sel, cb){
  $(sel).addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return;
    $$(sel+" button").forEach(x => x.setAttribute("aria-pressed", String(x===b))); cb(b.dataset.v); });
}
bindSeg("#d-lok", v => { LOK = v; applyFilter(); });
bindSeg("#m-lok", v => { MLOK = v; paintMatrix(); });

/* ---------------- muat data ---------------- */
async function demoEntries(){
  await Store.init();
  const app = (await Store.get("entries")) || [];
  let demo = []; try{ demo = JSON.parse(HPK.LS.get("hpk_demo_entries") || "[]"); }catch(e){}
  return app.concat(demo);
}
async function load(){
  const dari = $("#d-dari").value, sampai = $("#d-sampai").value;
  $("#loadinfo").textContent = "memuat…";
  try{
    if(HPK.isDemo()){
      MASTERS = HPK.localMasters();
      ALL = (await demoEntries()).filter(e => e.tanggal >= dari && e.tanggal <= sampai);
    } else {
      const [m, d] = await Promise.all([ HPK.call("masters"), HPK.call("data", { dari, sampai }) ]);
      MASTERS = HPK.normMasters(m);
      ALL = d.entries || [];
    }
    $("#loadinfo").textContent = `${ALL.length} laporan · diperbarui ${new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})}`;
  }catch(e){
    $("#loadinfo").textContent = "gagal memuat";
    toast("Gagal memuat: " + e.message, true);
    ALL = [];
  }
  paintSettings();
  applyFilter();
}
function applyFilter(){
  VIEW = ALL.filter(e => LOK==="ALL" || e.lokasi===LOK);
  paintTab();
}

/* ---------------- tabs ---------------- */
$$(".dtabs button").forEach(b => b.onclick = () => {
  TAB = b.dataset.t;
  $$(".dtabs button").forEach(x => x.setAttribute("aria-current", String(x===b)));
  $$(".dview").forEach(s => s.classList.toggle("on", s.id === "t-"+TAB));
  paintTab();
});
function paintTab(){
  $("#demopill").hidden = !HPK.isDemo();
  if(TAB==="ringkasan") paintSummary();
  if(TAB==="peta") paintMap();
  if(TAB==="matriks") paintMatrix();
  if(TAB==="laporan") paintReports();
  if(TAB==="foto") paintGallery();
}

/* ---------------- agregasi ---------------- */
function lines(list){
  const out = [];
  list.forEach(e => (e.rows||[]).forEach(r => { const a = num(r.artco); if(a) out.push({ e, r, a }); }));
  return out;
}
function planPerDay(){
  const p = MASTERS.params;
  return LOK==="ALL" ? (p.planPIT + p.planPORT + p.planROM) : (p["plan"+LOK] || 0);
}

/* ---------------- ringkasan ---------------- */
Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
Chart.defaults.color = COL.text;
function mkChart(id, cfg){ if(charts[id]) charts[id].destroy(); charts[id] = new Chart($("#"+id), cfg); }
const axisOpts = { grid:{ color:COL.grid, drawTicks:false }, border:{ display:false }, ticks:{ padding:6 } };

function paintSummary(){
  const L = lines(VIEW), ds = days();
  const total = L.reduce((s,x)=>s+x.a,0);
  const today = isoLocal(new Date());
  const hariBerjalan = ds.filter(d => d <= today).length || ds.length;
  const plan = planPerDay() * hariBerjalan;
  $("#k-artco").textContent = fmt(total);
  $("#k-artco-s").textContent = `${fmt(total/(hariBerjalan||1))} artco/hari rata-rata`;
  $("#k-ton").textContent = fmt(total*kg()/1000);
  $("#k-ach").textContent = plan ? Math.round(total/plan*100) + "%" : "—";
  $("#k-ach-s").textContent = plan ? `plan ${fmt(plan)} artco (${hariBerjalan} hari)` : "isi plan di Setelan";
  $("#k-lap").textContent = VIEW.length;
  const belum = ds.filter(d => d<=today).length*2 - new Set(VIEW.map(e=>e.tanggal+"|"+e.shift)).size;
  $("#k-lap-s").textContent = LOK==="ALL" ? `${new Set(VIEW.map(e=>e.pelapor).filter(Boolean)).size} pelapor` : (belum>0 ? `${belum} shift belum ada laporan` : "semua shift terisi");

  // harian
  const s1 = ds.map(()=>0), s2 = ds.map(()=>0), idx = Object.fromEntries(ds.map((d,i)=>[d,i]));
  L.forEach(x => { const i = idx[x.e.tanggal]; if(i===undefined) return; (num(x.e.shift)===2 ? s2 : s1)[i] += x.a; });
  const pd = planPerDay();
  mkChart("c-harian", {
    type:"bar",
    data:{ labels: ds.map(d => d.slice(8)+"/"+d.slice(5,7)),
      datasets:[
        { label:"Shift 1", data:s1, backgroundColor:COL.s1, borderColor:"#fff", borderWidth:{top:2}, borderSkipped:"bottom", stack:"a", maxBarThickness:28 },
        { label:"Shift 2", data:s2, backgroundColor:COL.s2, borderColor:"#fff", borderWidth:{top:0,bottom:2}, borderRadius:{topLeft:4,topRight:4}, borderSkipped:false, stack:"a", maxBarThickness:28 },
        ...(pd ? [{ type:"line", label:"Plan", data:ds.map(()=>pd), borderColor:COL.plan, borderDash:[6,4], borderWidth:2, pointRadius:0, pointHitRadius:0 }] : [])
      ]},
    options:{ maintainAspectRatio:false, interaction:{ mode:"index", intersect:false },
      plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ footer: items => "Total: " + fmt(items.filter(i=>i.dataset.stack).reduce((s,i)=>s+i.parsed.y,0)) + " artco" } } },
      scales:{ x:{ ...axisOpts, stacked:true, grid:{ display:false } }, y:{ ...axisOpts, stacked:true, beginAtZero:true, title:{ display:true, text:"artco" } } } }
  });

  // per area
  const byArea = {}; L.forEach(x => { const k = x.e.area; byArea[k] = (byArea[k]||0) + x.a; });
  const ar = Object.entries(byArea).sort((a,b)=>b[1]-a[1]);
  $("#cb-area").style.height = Math.max(160, ar.length*34+40) + "px";
  mkChart("c-area", hbar(ar.map(([k])=>areaName(k, (VIEW.find(e=>e.area===k)||{}).areaNama)), ar.map(x=>x[1])));
  // per seam
  const bySeam = {}; L.forEach(x => { const k = x.r.seam || "—"; bySeam[k] = (bySeam[k]||0) + x.a; });
  const sm = MASTERS.seams.map(s => [s.id, bySeam[s.id]||0]).concat(Object.keys(bySeam).filter(k=>!MASTERS.seams.some(s=>s.id===k)).map(k=>[k,bySeam[k]]));
  $("#cb-seam").style.height = Math.max(160, sm.length*34+40) + "px";
  mkChart("c-seam", hbar(sm.map(([k])=>"Seam "+seamName(k)), sm.map(x=>x[1])));

  // per blok (15 teratas)
  const byBlok = {}; L.forEach(x => { if(!x.r.blok) return; byBlok[x.r.blok] = (byBlok[x.r.blok]||0) + x.a; });
  const bk = Object.entries(byBlok).sort((a,b)=>b[1]-a[1]).slice(0,15);
  $("#cb-blok").style.height = Math.max(120, bk.length*30+40) + "px";
  if(bk.length){ if(!$("#c-blok") || $("#c-blok").hidden) $("#cb-blok").innerHTML = '<canvas id="c-blok"></canvas>'; }
  if(bk.length) mkChart("c-blok", hbar(bk.map(([k])=>k), bk.map(x=>x[1])));
  else { if(charts["c-blok"]) { charts["c-blok"].destroy(); delete charts["c-blok"]; } $("#cb-blok").innerHTML = '<div class="empty-state">Belum ada laporan yang mengisi blok.</div><canvas id="c-blok" hidden></canvas>'; }

  // shift & cuaca
  const grp = {};
  VIEW.forEach(e => { const k = "Shift " + e.shift; grp[k] = grp[k] || { n:0, a:0, cuaca:{} }; grp[k].n++; grp[k].a += num(e.totalArtco); grp[k].cuaca[e.cuaca] = (grp[k].cuaca[e.cuaca]||0)+1; });
  const keys = Object.keys(grp).sort();
  $("#t-shift").innerHTML = keys.length ? `<table class="tbl"><tr><th>SHIFT</th><th>LAPORAN</th><th>ARTCO</th><th>RATA² / LAPORAN</th><th>CERAH</th><th>MENDUNG</th><th>HUJAN</th></tr>` +
    keys.map(k => `<tr><td class="d">${k}</td><td>${grp[k].n}</td><td>${fmt(grp[k].a)}</td><td>${fmt(grp[k].a/grp[k].n)}</td><td>${grp[k].cuaca.CERAH||0}</td><td>${grp[k].cuaca.MENDUNG||0}</td><td>${grp[k].cuaca.HUJAN||0}</td></tr>`).join("") + `</table>`
    : `<div class="empty-state">Belum ada laporan pada periode ini.</div>`;
}
function hbar(labels, data){
  return { type:"bar",
    data:{ labels, datasets:[{ data, backgroundColor:COL.s1, borderRadius:{topRight:4,bottomRight:4}, borderSkipped:"left", maxBarThickness:22 }] },
    options:{ indexAxis:"y", maintainAspectRatio:false, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label: c => fmt(c.parsed.x) + " artco · " + fmt(c.parsed.x*kg()/1000) + " ton" } } },
      scales:{ x:{ ...axisOpts, beginAtZero:true }, y:{ ...axisOpts, grid:{ display:false } } } } };
}

/* ---------------- peta ---------------- */
async function loadGeo(){
  if(geo !== undefined) return geo;
  try{ const r = await fetch("data/peta.geojson", {cache:"no-cache"}); geo = r.ok ? await r.json() : null; }catch(e){ geo = null; }
  return geo;
}
// poligon slot: dari master (Supabase, bisa diganti lewat Impor SHP); cadangan data/slot.geojson
let slotGeoFile;
async function slotFeatures(){
  const fromMaster = (MASTERS.slots||[]).filter(x => x.geom).map(x => ({ type:"Feature", geometry:x.geom,
    properties:{ id:x.id, nama:x.nama, jenis:"SLOT", lokasi:(areaOf(x.area)||{}).lokasi||"PORT", area:x.area } }));
  if(fromMaster.length) return fromMaster;
  if(slotGeoFile === undefined){ try{ const r = await fetch("data/slot.geojson", {cache:"no-cache"}); slotGeoFile = r.ok ? await r.json() : null; }catch(e){ slotGeoFile = null; } }
  return (slotGeoFile && slotGeoFile.features) || [];
}
// ramp sekuensial satu hue (biru), terang -> gelap
const RAMP = ["#dbe9f9","#b0cff2","#7fb1ea","#4f92e2","#257de0","#1a5fae","#11427b"];
const rampOf = (v, max) => v<=0 ? "#F4F5F1" : RAMP[Math.min(RAMP.length-1, Math.floor(v/max*(RAMP.length-1)+0.0001))];

async function paintMap(){
  const L0 = window.L;
  if(!L0){ $("#map").innerHTML = '<div class="empty-state">Peta butuh koneksi internet (Leaflet).</div>'; return; }
  if(!map){
    map = L0.map("map", { zoomControl:true }).setView(window.HPK_CONFIG.MAP_CENTER, window.HPK_CONFIG.MAP_ZOOM);
    const sat = L0.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom:19, attribution:"Esri World Imagery" });
    const osm = L0.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom:19, attribution:"© OpenStreetMap" });
    sat.addTo(map);
    L0.control.layers({ "Citra satelit":sat, "OpenStreetMap":osm }).addTo(map);
  }
  setTimeout(() => map.invalidateSize(), 50);
  if(mapLayer) mapLayer.remove();
  mapLayer = L0.layerGroup().addTo(map);

  // statistik per area dan per blok
  const stat = {}, sBlok = {};
  VIEW.forEach(e => { const s = stat[e.area] = stat[e.area] || { a:0, n:0, nama:e.areaNama }; s.a += num(e.totalArtco); s.n++; });
  const sSlot = {};
  lines(VIEW).forEach(({e, r, a}) => {
    if(r.blok){ const s = sBlok[r.blok] = sBlok[r.blok] || { a:0, ids:new Set() }; s.a += a; s.ids.add(e.id); }
    if(r.slot){ const s = sSlot[r.slot] = sSlot[r.slot] || { a:0, ids:new Set() }; s.a += a; s.ids.add(e.id); }
  });
  const areas = MASTERS.areas.filter(a => LOK==="ALL" || a.lokasi===LOK);
  const areaIds = new Set(areas.map(a => a.id));
  const max = Math.max(1, ...areas.map(a => (stat[a.id]||{}).a || 0));
  const maxB = Math.max(1, ...Object.values(sBlok).map(s => s.a), ...Object.values(sSlot).map(s => s.a));
  const drawn = new Set();
  const g0 = await loadGeo();
  const g = { type:"FeatureCollection", features: ((g0 && g0.features) || []).concat(await slotFeatures()) };
  if(g.features.length){
    L0.geoJSON(g, {
      // poligon selalu digambar sesuai lokasinya di peta.geojson (tidak bergantung isi master)
      filter: f => { const p = f.properties||{}; return LOK==="ALL" || (p.lokasi||(p.jenis==="ROM"?"ROM":"PIT")) === LOK; },
      style: f => {
        const p = f.properties, isB = p.jenis==="BLOK" || p.jenis==="SLOT";
        const v = p.jenis==="SLOT" ? (sSlot[p.id]||{}).a || 0 : isB ? (sBlok[p.id]||{}).a || 0 : (stat[p.id]||{}).a || 0;
        return { color: isB ? "#15171B" : "#FFB000", weight: isB ? 1 : 2.5, fillColor: rampOf(v, isB ? maxB : max), fillOpacity: v ? .8 : .35 };
      },
      onEachFeature: (f, lyr) => {
        const p = f.properties;
        if(p.jenis==="BLOK" || p.jenis==="SLOT"){
          drawn.add(p.area);                       // area ini sudah terwakili poligon blok/slot
          const s = (p.jenis==="SLOT" ? sSlot : sBlok)[p.id] || { a:0, ids:new Set() };
          lyr.bindPopup(`<b>${p.jenis==="SLOT" ? "" : "Blok "}${esc(p.nama||p.id)}</b><br>${esc(areaName(p.area))}<br>${fmt(s.a)} artco · ${fmt(s.a*kg()/1000)} ton<br>${s.ids.size} laporan`);
          lyr.bindTooltip(`${p.id}: ${fmt(s.a)}`, { sticky:true });
        } else {
          drawn.add(String(p.id));
          lyr.bindPopup(popup(String(p.id), stat[p.id] || { a:0, n:0, nama:p.nama }) + (p.kapasitas ? `<br>Kapasitas ${esc(p.kapasitas)}` : ""));
          lyr.bindTooltip(`${p.nama}: ${fmt((stat[p.id]||{}).a||0)} artco`, { sticky:true });
        }
      }
    }).addTo(mapLayer);
  }
  // area tanpa poligon -> lingkaran dari koordinat
  areas.forEach(a => {
    if(drawn.has(a.id)) return;
    const lat = parseFloat(a.lat), lng = parseFloat(a.lng);
    if(!isFinite(lat) || !isFinite(lng)) return;
    const v = (stat[a.id]||{}).a || 0;
    L0.circleMarker([lat,lng], { radius: 8 + Math.sqrt(v/max)*22, color:"#fff", weight:2, fillColor: v ? COL.s1 : "#8A9099", fillOpacity:.85 })
      .bindPopup(popup(a.id, stat[a.id])).bindTooltip(`${a.nama}: ${fmt(v)} artco`, { direction:"top" }).addTo(mapLayer);
  });
  try{ const b = L0.featureGroup(mapLayer.getLayers()).getBounds(); if(b.isValid()) map.fitBounds(b, { padding:[30,30], maxZoom:16 }); }catch(e){}

  const extra = ((g && g.features) || []).filter(f => f.properties.jenis==="ROM" && (LOK==="ALL"||LOK==="ROM") && !areaIds.has(f.properties.id))
    .map(f => ({ id:f.properties.id, nama:f.properties.nama, lokasi:"ROM", lat:"", lng:"" }));
  const rows = areas.concat(extra).map(a => ({ a, s: stat[a.id] || { a:0, n:0 } })).sort((x,y)=>y.s.a-x.s.a);
  const topB = Object.entries(sBlok).concat(Object.entries(sSlot)).sort((a,b)=>b[1].a-a[1].a).slice(0,10);
  mapFeatures = g.features;
  $("#maplist").innerHTML = `<h3>Peringkat area</h3>` + (rows.length ? rows.map(({a,s}) => `
    <div class="row" data-area="${esc(a.id)}"><div style="flex:1;min-width:0"><div>${esc(a.nama)} <span class="nocoord">${a.lokasi}${(a.lat&&a.lng)||drawn.has(a.id)?"":" · belum ada koordinat"}</span></div>
      <div class="bar" style="width:${Math.round(s.a/max*100)}%"></div></div><b>${fmt(s.a)}</b></div>`).join("") : `<div class="empty-state">Belum ada area. Tambahkan di Setelan Database.</div>`)
    + (topB.length ? `<h3 style="margin-top:14px">Blok / slot teratas</h3>` + topB.map(([id,s]) => `
    <div class="row" data-blok="${esc(id)}"><div style="flex:1;min-width:0"><div>${esc(id)}</div><div class="bar" style="width:${Math.round(s.a/maxB*100)}%"></div></div><b>${fmt(s.a)}</b></div>`).join("") : "");
}
function popup(id, s){
  s = s || { a:0, n:0 };
  return `<b>${esc(areaName(id, s.nama))}</b><br>${fmt(s.a)} artco · ${fmt(s.a*kg()/1000)} ton<br>${s.n} laporan`;
}
$("#maplist").addEventListener("click", e => {
  const bl = e.target.closest("[data-blok]");
  if(bl && map){ const f = mapFeatures.find(f => f.properties.id === bl.dataset.blok); if(f){ map.fitBounds(L.geoJSON(f).getBounds(), { maxZoom:17 }); } return; }
  const r = e.target.closest("[data-area]"); if(!r || !map) return;
  const gf = geo && (geo.features||[]).find(f => f.properties.id === r.dataset.area);
  if(gf){ map.fitBounds(L.geoJSON(gf).getBounds(), { maxZoom:17 }); return; }
  const a = areaOf(r.dataset.area); if(!a || !a.lat) return toast("Area ini belum punya koordinat", true);
  map.setView([parseFloat(a.lat), parseFloat(a.lng)], 15);
});

/* ---------------- matriks ---------------- */
function buildMatrix(lok){
  const m = {};
  lines(ALL.filter(e => e.lokasi === lok)).forEach(({e, r, a}) => {
    const s = String(r.seam||""), sh = num(e.shift); if(!s) return;
    m[e.tanggal] = m[e.tanggal] || {}; m[e.tanggal][s] = m[e.tanggal][s] || {1:0,2:0};
    m[e.tanggal][s][sh] = (m[e.tanggal][s][sh]||0) + a;
  });
  return m;
}
const cell = (m,d,s,sh) => (m[d] && m[d][s] && m[d][s][sh]) || 0;
function paintMatrix(){
  const ds = days(), m = buildMatrix(MLOK), seams = MASTERS.seams, t = $("#pivot");
  if(!seams.length){ t.innerHTML = '<tr><td style="padding:14px">Belum ada seam. Tambahkan di Setelan Database.</td></tr>'; return; }
  const head = `<thead><tr><th rowspan="2">TANGGAL</th>${seams.map(s=>`<th colspan="2">SEAM ${esc(s.nama)}</th>`).join("")}<th rowspan="2">TOTAL</th><th rowspan="2">TON</th></tr>
    <tr>${seams.map(()=>`<th>SH 1</th><th>SH 2</th>`).join("")}</tr></thead>`;
  let body = "", grand = 0; const colTot = {};
  ds.forEach(d => {
    let rowTot = 0, tds = "";
    seams.forEach(s => [1,2].forEach(sh => { const v = cell(m,d,s.id,sh); rowTot += v; colTot[s.id+"_"+sh] = (colTot[s.id+"_"+sh]||0)+v; tds += v ? `<td>${v}</td>` : `<td class="z">·</td>`; }));
    grand += rowTot;
    body += `<tr><td class="d">${d.slice(8)}/${d.slice(5,7)}</td>${tds}<td><b>${rowTot||""}</b></td><td>${rowTot?fmt(rowTot*kg()/1000):""}</td></tr>`;
  });
  const foot = `<tr class="tot"><td class="d">TOTAL</td>${seams.map(s=>[1,2].map(sh=>`<td>${colTot[s.id+"_"+sh]||0}</td>`).join("")).join("")}<td>${grand}</td><td>${fmt(grand*kg()/1000)}</td></tr>`;
  t.innerHTML = head + "<tbody>" + body + foot + "</tbody>";
}
function gridText(lok){
  const ds = days(), m = buildMatrix(lok), seams = MASTERS.seams;
  return ds.map(d => seams.map(s => [1,2].map(sh => cell(m,d,s.id,sh) || "").join("\t")).join("\t")).join("\n");
}
$("#m-copy").onclick = async () => {
  const txt = gridText(MLOK);
  try{ await navigator.clipboard.writeText(txt); toast(`Disalin ${days().length} baris × ${MASTERS.seams.length*2} kolom — tempel di sel C6 sheet ${MLOK}`); }
  catch(e){ toast("Clipboard ditolak browser — pakai Unduh Excel", true); }
};
/* Excel/CSV = DATA saja. Foto, catatan, cuaca, pelapor, dll. dilihat di dashboard (tab Laporan & Foto). */
function rawRows(){
  const out = [];
  ALL.forEach(e => (e.rows||[]).forEach(r => { const a = num(r.artco); if(!a) return; out.push({
    TANGGAL:e.tanggal, SHIFT:num(e.shift), LOKASI:e.lokasi, AREA:areaName(e.area, e.areaNama), JETTY:e.jetty||"",
    SEAM:seamName(r.seam), BLOK:r.blok||"", SLOT:r.slot||"", JAM_KERJA:r.jam||"", ARTCO:a, KG:a*num(e.kgArtco||kg()), KETERANGAN:r.ket||""
  }); }));
  return out.sort((a,b) => (a.TANGGAL+a.SHIFT+a.LOKASI).localeCompare(b.TANGGAL+b.SHIFT+b.LOKASI));
}
const toDate = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
$("#m-xlsx").onclick = () => {
  if(!window.XLSX) return toast("Butuh koneksi internet untuk membuat Excel", true);
  const wb = XLSX.utils.book_new(), seams = MASTERS.seams;
  ["PIT","ROM","PORT"].forEach(lok => {
    const m = buildMatrix(lok);
    const aoa = [["TANGGAL", ...seams.flatMap(s => ["SEAM "+s.nama+" SH1", "SEAM "+s.nama+" SH2"]), "TOTAL ARTCO", "TON"]];
    const ds = days(), nCol = seams.length*2 + 2;
    const tot = new Array(nCol).fill(0);
    ds.forEach(d => {
      const vals = seams.flatMap(s => [cell(m,d,s.id,1), cell(m,d,s.id,2)]);
      const t = vals.reduce((a,b)=>a+b,0), ton = +(t*kg()/1000).toFixed(3);
      [...vals, t, ton].forEach((v,i) => tot[i] += v);
      aoa.push([toDate(d), ...vals, t, ton]);
    });
    aoa.push(["TOTAL", ...tot.map((v,i) => i===nCol-1 ? +v.toFixed(3) : v)]);
    const ws = XLSX.utils.aoa_to_sheet(aoa, { cellDates:true, dateNF:"dd/mm/yyyy" });
    ws["!cols"] = [{ wch:12 }, ...aoa[0].slice(1).map(h => ({ wch:Math.max(9, h.length+2) }))];
    XLSX.utils.book_append_sheet(wb, ws, lok);
  });
  const data = rawRows().map(r => ({ ...r, TANGGAL:toDate(r.TANGGAL) }));
  const wsD = XLSX.utils.json_to_sheet(data.length ? data : [{TANGGAL:"",SHIFT:"",LOKASI:"",AREA:"",JETTY:"",SEAM:"",BLOK:"",SLOT:"",JAM_KERJA:"",ARTCO:"",KG:"",KETERANGAN:""}], { cellDates:true, dateNF:"dd/mm/yyyy" });
  wsD["!cols"] = [12,7,8,22,14,8,10,8,11,8,9,24].map(w => ({ wch:w }));
  XLSX.utils.book_append_sheet(wb, wsD, "DATA");
  XLSX.writeFile(wb, `Rekap_Handpicker_${$("#d-dari").value}_sd_${$("#d-sampai").value}.xlsx`);
};
$("#m-csv").onclick = () => {
  const rows = rawRows(); if(!rows.length) return toast("Tidak ada data", true);
  // cegah formula injection saat CSV dibuka di Excel (=, +, -, @ di awal sel)
  const q = s => { let v = String(s??""); if(/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g,'""')}"`; };
  const csv = [Object.keys(rows[0]).join(","), ...rows.map(r => Object.values(r).map(q).join(","))].join("\n");
  const u = URL.createObjectURL(new Blob(["\ufeff"+csv], {type:"text/csv"}));
  const a = document.createElement("a"); a.href=u; a.download=`handpicker_data_${$("#d-dari").value}_sd_${$("#d-sampai").value}.csv`; a.click();
  setTimeout(()=>URL.revokeObjectURL(u), 4000);
};

/* ---------------- laporan ---------------- */
function paintReports(){
  const q = $("#l-cari").value.toLowerCase().trim();
  const list = VIEW.filter(e => !q || [areaName(e.area,e.areaNama), e.pelapor, e.regu, e.material, e.catatan, e.jetty, e.tanggal].join(" ").toLowerCase().includes(q))
    .sort((a,b) => (b.tanggal+b.shift).localeCompare(a.tanggal+a.shift));
  $("#l-tabel").innerHTML = `<thead><tr><th>TANGGAL</th><th>SHIFT</th><th>LOKASI</th><th>AREA</th><th>ARTCO</th><th>KG</th><th>TIM</th><th>PELAPOR</th><th>FOTO</th><th>MATERIAL</th></tr></thead><tbody>` +
    (list.length ? list.map(e => `<tr class="click" data-id="${esc(e.id)}"><td>${esc(e.tanggal)}</td><td>${esc(e.shift)}</td><td>${esc(e.lokasi)}</td><td>${esc(areaName(e.area,e.areaNama))}${e.jetty?" · "+esc(e.jetty):""}</td>
      <td class="r"><b>${fmt(e.totalArtco)}</b></td><td class="r">${fmt(num(e.totalArtco)*num(e.kgArtco||kg()))}</td><td class="r">${esc(e.tim)}</td><td>${esc(e.pelapor||"—")}</td>
      <td>${fotoSrc(e)?"📷":""}</td><td style="max-width:260px;overflow:hidden;text-overflow:ellipsis">${esc(e.material||e.catatan||"")}</td></tr>`).join("")
    : `<tr><td colspan="10"><div class="empty-state">Tidak ada laporan.</div></td></tr>`) + "</tbody>";
}
$("#l-cari").oninput = paintReports;
function fotoSrc(e){ const u = HPK.safeUrl(e.fotoUrl); return u ? (/supabase\.co/.test(u) ? u : driveImg(u)) : HPK.safeUrl(e.foto); }
function paintGallery(){
  const list = VIEW.filter(e => fotoSrc(e)).sort((a,b) => (b.tanggal+b.shift).localeCompare(a.tanggal+a.shift));
  $("#g-info").textContent = `${list.length} foto dari ${VIEW.length} laporan`;
  $("#gallery").innerHTML = list.length ? list.map(e => `
    <figure class="gcard" data-id="${esc(e.id)}">
      <img loading="lazy" src="${esc(fotoSrc(e))}" alt="Foto ${esc(areaName(e.area,e.areaNama))} ${esc(e.tanggal)}">
      <figcaption><b>${esc(e.tanggal.slice(8))}/${esc(e.tanggal.slice(5,7))} · SH ${esc(e.shift)} · ${esc(e.lokasi)}</b>
        <span>${esc(areaName(e.area,e.areaNama))} · ${fmt(e.totalArtco)} artco</span>
        ${(e.material||e.catatan) ? `<span class="c">${esc(e.material||e.catatan)}</span>` : ""}</figcaption>
    </figure>`).join("") : `<div class="empty-state">Belum ada foto pada periode ini.</div>`;
}
$("#gallery").addEventListener("click", e => { const f = e.target.closest("[data-id]"); if(f) openDetail(f.dataset.id); });
$("#l-tabel").addEventListener("click", e => {
  const tr = e.target.closest("[data-id]"); if(tr) openDetail(tr.dataset.id);
});
function openDetail(id){
  const r = ALL.find(x => x.id === id); if(!r) return;
  const foto = fotoSrc(r);
  $("#mbody").innerHTML = `<h3>${esc(r.lokasi)} · ${esc(areaName(r.area,r.areaNama))}</h3>
    <div class="meta">${esc(r.tanggal)} · Shift ${esc(r.shift)} · ${esc(r.jam||"")} · ${esc(r.cuaca||"")}${r.jetty?" · Jetty "+esc(r.jetty):""}<br>
    Pelapor: ${esc(r.pelapor||"—")} ${r.regu?"("+esc(r.regu)+")":""} · Tim ${esc(r.tim)} orang · ${esc(r.material||"")} · ID ${esc(r.id)}</div>
    <div class="scroll"><table class="tbl"><tr><th>JAM KERJA</th><th>ARTCO</th><th>SEAM</th><th>BLOK</th><th>SLOT</th><th>KETERANGAN</th></tr>
    ${(r.rows||[]).map(x=>`<tr><td>${esc(x.jam)}</td><td>${esc(x.artco)}</td><td>${esc(seamName(x.seam))}</td><td>${esc(x.blok)}</td><td>${esc(x.slot)}</td><td>${esc(x.ket)}</td></tr>`).join("")}
    <tr class="tot"><td>TOTAL</td><td>${fmt(r.totalArtco)}</td><td colspan="4">${fmt(num(r.totalArtco)*num(r.kgArtco||kg()))} kg</td></tr></table></div>
    ${r.catatan ? `<p class="note" style="margin-top:10px"><b>Catatan:</b> ${esc(r.catatan)}</p>` : ""}
    ${foto ? `<img src="${esc(foto)}" alt="Dokumentasi">` : ""}
    ${HPK.safeUrl(r.fotoUrl) ? `<p class="hint"><a href="${esc(HPK.safeUrl(r.fotoUrl))}" target="_blank" rel="noopener noreferrer">Buka foto ukuran penuh ↗</a></p>` : ""}
    <div class="btnrow" style="margin-top:14px">
      <button class="btn primary sm" type="button" data-act="edit" data-id="${esc(r.id)}">Edit laporan</button>
      <button class="btn danger sm" type="button" data-act="hapus" data-id="${esc(r.id)}">Hapus laporan</button>
    </div>`;
  $("#modal").hidden = false;
}

/* ---------------- edit & hapus laporan (QC) ---------------- */
const canEdit = () => HPK.isDemo() || !!HPK.session();
$("#mbody").addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if(!b) return;
  const act = b.dataset.act, id = b.dataset.id;
  if((act==="edit" || act==="hapus" || act==="simpan") && !canEdit())
    return toast("Login QC dulu di tab Setelan Database", true);
  if(act==="edit") return editForm(ALL.find(x => x.id === id));
  if(act==="batal") return openDetail(id);
  if(act==="addrow"){ EDR.rows.push({ jam:"", artco:0, seam:"", blok:"", slot:"", ket:"" }); return paintEditRows(); }
  if(act==="delrow"){ EDR.rows.splice(+b.dataset.i, 1); return paintEditRows(); }
  if(act==="simpan") return saveEdit();
  if(act==="hapus"){
    const r = ALL.find(x => x.id === id); if(!r) return;
    if(!confirm(`Hapus laporan ${r.tanggal} shift ${r.shift} · ${areaName(r.area,r.areaNama)} (${fmt(r.totalArtco)} artco)?\nLaporan dan fotonya hilang permanen.`)) return;
    try{
      if(HPK.isDemo()) await demoWrite(id, null); else await HPK.call("hapus", { id });
      $("#modal").hidden = true; toast("Laporan dihapus"); load();
    }catch(err){ toast("Gagal menghapus: " + err.message, true); }
  }
});

const JAM_SHIFT = { 1:["06-12","13-18"], 2:["18-24","01-06"] };
const jamKerja = sh => (JAM_SHIFT[sh] || JAM_SHIFT[1]).map(j => ({ id:j, nama:j }));
let EDR = null;   // salinan laporan yang sedang diedit
function editForm(r){
  if(!r) return;
  EDR = JSON.parse(JSON.stringify(r)); EDR.rows = EDR.rows && EDR.rows.length ? EDR.rows : [{ jam:"", artco:0, seam:"", blok:"", slot:"", ket:"" }];
  const opt = (list, v, blank) => `<option value="">${blank||"-"}</option>` + list.map(x => `<option value="${esc(x.id)}"${String(v)===x.id?" selected":""}>${esc(x.nama)}</option>`).join("")
    + (v && !list.some(x=>x.id===String(v)) ? `<option value="${esc(v)}" selected>${esc(v)} (lama)</option>` : "");
  $("#mbody").innerHTML = `<h3>Edit laporan</h3><div class="meta">ID ${esc(r.id)} · pelapor ${esc(r.pelapor||"—")}</div>
    <div class="grid2">
      <div class="fld"><label>Tanggal</label><input type="date" id="ed-tgl" value="${esc(r.tanggal)}"></div>
      <div class="fld"><label>Shift</label><select id="ed-shift"><option${r.shift==1?" selected":""}>1</option><option${r.shift==2?" selected":""}>2</option></select></div>
      <div class="fld"><label>Lokasi</label><select id="ed-lok">${HPK.LOKASI.map(l=>`<option${r.lokasi===l?" selected":""}>${l}</option>`).join("")}</select></div>
      <div class="fld"><label>Area</label><select id="ed-area"></select></div>
      <div class="fld"><label>Jam kerja shift</label><input id="ed-jam" value="${esc(r.jam||"")}"></div>
      <div class="fld"><label>Cuaca</label><select id="ed-cuaca">${["CERAH","MENDUNG","HUJAN"].map(c=>`<option${r.cuaca===c?" selected":""}>${c}</option>`).join("")}</select></div>
      <div class="fld"><label>Jetty</label><input id="ed-jetty" value="${esc(r.jetty||"")}"></div>
      <div class="fld"><label>Jumlah tim</label><input type="number" id="ed-tim" value="${esc(r.tim||0)}"></div>
    </div>
    <div class="fld"><label>Material</label><textarea id="ed-mat" rows="2">${esc(r.material||"")}</textarea></div>
    ${r.catatan ? `<div class="fld"><label>Catatan (laporan lama)</label><textarea id="ed-cat">${esc(r.catatan)}</textarea></div>` : ""}
    <label>Detail angkutan</label>
    <div class="scroll" style="max-height:none"><table class="tbl edit" id="ed-rows"></table></div>
    <button class="btn ghost sm" type="button" data-act="addrow" style="width:auto;margin-top:8px">+ Baris</button>
    <div class="btnrow" style="margin-top:14px">
      <button class="btn ghost sm" type="button" data-act="batal" data-id="${esc(r.id)}">Batal</button>
      <button class="btn primary sm" type="button" data-act="simpan">Simpan perubahan</button>
    </div>`;
  const paintArea = () => { EDR.lokasi = $("#ed-lok").value;
    $("#ed-area").innerHTML = opt(MASTERS.areas.filter(a => a.lokasi===EDR.lokasi), EDR.area, "Pilih area"); };
  paintArea();
  $("#ed-lok").onchange = () => { EDR.area = ""; paintArea(); paintEditRows(); };
  $("#ed-shift").onchange = () => { paintEditRows(); };
  $("#ed-area").onchange = () => { EDR.area = $("#ed-area").value; paintEditRows(); };
  paintEditRows._opt = opt;
  paintEditRows();
}
function paintEditRows(){
  const opt = paintEditRows._opt;
  const bl = MASTERS.bloks.filter(b => !b.area || b.area === EDR.area), sl = (MASTERS.slots||[]).filter(x => !x.area || x.area === EDR.area);
  $("#ed-rows").innerHTML = `<tr><th>JAM KERJA</th><th>ARTCO</th><th>SEAM</th><th>BLOK</th><th>SLOT</th><th>KETERANGAN</th><th></th></tr>` +
    EDR.rows.map((x,i) => `<tr>
      <td><select data-ek="jam" data-i="${i}">${opt(jamKerja(+$("#ed-shift").value), x.jam)}</select></td>
      <td><input type="number" min="0" data-ek="artco" data-i="${i}" value="${esc(x.artco||0)}" style="min-width:60px"></td>
      <td><select data-ek="seam" data-i="${i}">${opt(MASTERS.seams, x.seam)}</select></td>
      <td><select data-ek="blok" data-i="${i}">${opt(bl, x.blok)}</select></td>
      <td>${sl.length ? `<select data-ek="slot" data-i="${i}">${opt(sl, x.slot)}</select>` : `<input data-ek="slot" data-i="${i}" value="${esc(x.slot||"")}">`}</td>
      <td><input data-ek="ket" data-i="${i}" value="${esc(x.ket||"")}"></td>
      <td><button class="x" type="button" data-act="delrow" data-i="${i}" aria-label="Hapus baris">&times;</button></td></tr>`).join("");
}
$("#mbody").addEventListener("input", e => {
  const t = e.target; if(!t.dataset.ek || !EDR) return;
  EDR.rows[+t.dataset.i][t.dataset.ek] = t.dataset.ek==="artco" ? Math.max(0, num(t.value)) : t.value;
});
async function saveEdit(){
  const v = id => $("#"+id).value;
  Object.assign(EDR, { tanggal:v("ed-tgl"), shift:+v("ed-shift"), lokasi:v("ed-lok"), area:v("ed-area"), jam:v("ed-jam"), cuaca:v("ed-cuaca"),
    jetty:v("ed-jetty"), tim:num(v("ed-tim")), material:v("ed-mat"), catatan: $("#ed-cat") ? v("ed-cat") : (EDR.catatan||"") });
  if(!EDR.tanggal) return toast("Tanggal kosong", true);
  if(!EDR.area) return toast("Pilih area", true);
  const bad = EDR.rows.findIndex(r => num(r.artco)>0 && !r.seam);
  if(bad>=0) return toast(`Baris ${bad+1}: pilih seam`, true);
  EDR.rows = EDR.rows.filter(r => num(r.artco)>0 || r.seam || r.ket || r.jam || r.slot || r.blok);
  const kgA = num(EDR.kgArtco) || kg();
  EDR.areaNama = areaName(EDR.area); EDR.kgArtco = kgA;
  EDR.totalArtco = EDR.rows.reduce((s,r)=>s+num(r.artco),0); EDR.totalKg = EDR.totalArtco * kgA;
  EDR.diubah = new Date().toISOString();
  try{
    if(HPK.isDemo()) await demoWrite(EDR.id, EDR); else await HPK.call("upsert", { entry:EDR, asQC:true });
    toast("Perubahan tersimpan"); const id = EDR.id; EDR = null;
    await load(); openDetail(id);
  }catch(err){ toast("Gagal menyimpan: " + err.message, true); }
}
// mode demo: tulis ke data contoh atau ke data aplikasi di browser ini
async function demoWrite(id, rec){
  let demo = []; try{ demo = JSON.parse(HPK.LS.get("hpk_demo_entries") || "[]"); }catch(e){}
  const i = demo.findIndex(x => x.id === id);
  if(i >= 0){ rec ? demo[i] = rec : demo.splice(i,1); HPK.LS.set("hpk_demo_entries", JSON.stringify(demo)); return; }
  await Store.init(); const app = (await Store.get("entries")) || []; const j = app.findIndex(x => x.id === id);
  if(j >= 0){ rec ? app[j] = { ...app[j], ...rec } : app.splice(j,1); await Store.set("entries", app); }
}
function driveImg(url){
  const m = /[-\w]{25,}/.exec(url||""); return m ? `https://drive.google.com/thumbnail?id=${m[0]}&sz=w1200` : url;
}
$("#mclose").onclick = () => $("#modal").hidden = true;
$("#modal").onclick = e => { if(e.target.id==="modal") $("#modal").hidden = true; };

/* ---------------- setelan database ---------------- */
const EDIT = {
  areas: [["id","ID"],["nama","Nama area"],["lokasi","Lokasi"],["lat","Lat"],["lng","Lng"]],
  seams: [["id","ID"],["nama","Nama seam"]],
  bloks: [["id","ID"],["nama","Nama blok"],["area","Area"]],
  slots: [["id","ID"],["nama","Nama slot"],["area","Area"]]
};
let draft = null;
function paintSettings(){
  const c = HPK.cfg();
  $("#s-url").value = c.url; $("#s-key").value = c.key;
  paintLogin();
  draft = JSON.parse(JSON.stringify(MASTERS));
  $("#p-kg").value = draft.params.kgArtco; $("#p-pit").value = draft.params.planPIT; $("#p-port").value = draft.params.planPORT; $("#p-rom").value = draft.params.planROM;
  $("#demotools").hidden = !HPK.isDemo();
  Object.keys(EDIT).forEach(paintEditor);
  $("#slot-area").innerHTML = draft.areas.map(a => `<option value="${esc(a.id)}"${a.lokasi==="PORT"?" selected":""}>${esc(a.nama)}</option>`).join("");
}
function paintEditor(kind){
  const cols = EDIT[kind];
  $("#e-"+kind).innerHTML = `<tr>${cols.map(c=>`<th>${c[1]}</th>`).join("")}<th></th></tr>` +
    (draft[kind].length ? draft[kind].map((row,i) => `<tr>${cols.map(([k]) => `<td>${k==="lokasi"
      ? `<select data-kind="${kind}" data-i="${i}" data-k="lokasi">${HPK.LOKASI.map(l=>`<option${row.lokasi===l?" selected":""}>${l}</option>`).join("")}</select>`
      : k==="area" ? `<select data-kind="${kind}" data-i="${i}" data-k="area"><option value="">(semua area)</option>${draft.areas.map(a=>`<option value="${esc(a.id)}"${row.area===a.id?" selected":""}>${esc(a.nama)}</option>`).join("")}</select>`
      : `<input data-kind="${kind}" data-i="${i}" data-k="${k}" value="${esc(row[k])}"${k==="lat"||k==="lng"?' inputmode="decimal"':""}>`}</td>`).join("")}
      <td><button class="x" data-delk="${kind}" data-i="${i}" aria-label="Hapus">&times;</button></td></tr>`).join("")
    : `<tr><td colspan="${cols.length+1}" class="z" style="padding:12px">Belum ada data</td></tr>`);
}
$("#t-setelan").addEventListener("input", e => {
  const t = e.target; if(!t.dataset.kind) return;
  draft[t.dataset.kind][+t.dataset.i][t.dataset.k] = t.value;
});
$("#t-setelan").addEventListener("click", e => {
  const add = e.target.closest("[data-add]");
  if(add){ const k = add.dataset.add; draft[k].push(k==="areas" ? {id:"",nama:"",lokasi:"PIT",lat:"",lng:""} : (k==="bloks"||k==="slots") ? {id:"",nama:"",area:""} : {id:"",nama:""}); paintEditor(k); return; }
  const del = e.target.closest("[data-delk]");
  if(del){ const k = del.dataset.delk, i = +del.dataset.i;
    if(draft[k][i].id && !confirm(`Hapus "${draft[k][i].nama||draft[k][i].id}"? Laporan lama tetap ada, tapi namanya tampil sebagai ID.`)) return;
    draft[k].splice(i,1); paintEditor(k); }
});
/* Impor SHP slot (.zip berisi .shp .dbf .prj .shx) -> mengganti slot pada area terpilih */
$("#slot-imp").onclick = () => $("#slot-file").click();
$("#slot-file").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if(!f) return;
  if(!window.shp) return toast("Butuh koneksi internet untuk membaca SHP", true);
  const area = $("#slot-area").value; if(!area) return toast("Pilih area slot dulu", true);
  try{
    let gj = await shp(await f.arrayBuffer());
    if(Array.isArray(gj)) gj = gj[0];
    const feats = (gj.features||[]).filter(x => x.geometry && /Polygon/.test(x.geometry.type));
    if(!feats.length) return toast("Tidak ada poligon di file itu", true);
    const nameOf = p => { const k = Object.keys(p||{}).find(k => /^(name|nama|slot|keterangan|ket)$/i.test(k)); return String(k ? p[k] : "").trim(); };
    // "Slot 7 S26" -> "Slot 7": slot cukup nomornya (seam dipilih terpisah); tumpukan bernomor sama digabung
    const r7 = c => Array.isArray(c[0]) ? c.map(r7) : [ +c[0].toFixed(7), +c[1].toFixed(7) ];
    const grp = new Map();
    feats.forEach((x,i) => {
      const raw = nameOf(x.properties), m = /slot\s*(\d+)/i.exec(raw);
      const nm = m ? "Slot " + m[1] : (raw || "Slot " + (i+1));
      const polys = x.geometry.type === "MultiPolygon" ? x.geometry.coordinates : [x.geometry.coordinates];
      grp.set(nm, (grp.get(nm) || []).concat(polys.map(r7)));
    });
    const neu = [...grp.entries()].sort((a,b) => HPK.natCmp(a[0], b[0])).map(([nm, polys]) => ({ id:nm, nama:nm, area,
      geom: polys.length === 1 ? { type:"Polygon", coordinates:polys[0] } : { type:"MultiPolygon", coordinates:polys } }));
    const ids = neu.map(x=>x.id);
    if(!confirm(`Ganti ${draft.slots.filter(x=>x.area===area).length} slot lama di ${areaName(area)} dengan ${neu.length} slot dari file?\n${ids.join(", ")}`)) return;
    draft.slots = draft.slots.filter(x => x.area !== area && !ids.includes(x.id)).concat(neu);
    paintEditor("slots");
    toast(`${neu.length} slot dimuat — tekan "Simpan database master" untuk menyimpan`);
  }catch(err){ toast("Gagal membaca SHP: " + err.message, true); }
};

$("#m-save").onclick = async () => {
  draft.params = { kgArtco: num($("#p-kg").value)||60, planPIT: num($("#p-pit").value), planPORT: num($("#p-port").value), planROM: num($("#p-rom").value) };
  for(const k of Object.keys(EDIT)){
    const ids = draft[k].map(x => String(x.id||"").trim());
    if(ids.some(x=>!x)) return toast(`Ada ${k==="areas"?"area":k==="seams"?"seam":"blok"} tanpa ID`, true);
    const dup = ids.find((x,i) => ids.indexOf(x)!==i); if(dup) return toast(`ID "${dup}" dobel`, true);
  }
  const clean = HPK.normMasters(draft);
  try{
    if(HPK.isDemo()) HPK.saveLocalMasters(clean);
    else await HPK.call("saveMasters", { masters: clean });
    MASTERS = clean; toast(HPK.isDemo() ? "Master tersimpan (lokal/demo)" : "Database master tersimpan di server");
    paintSettings(); applyFilter();
  }catch(e){ toast("Gagal menyimpan: " + e.message, true); }
};
$("#s-save").onclick = () => { HPK.setCfg($("#s-url").value, $("#s-key").value); toast("Setelan tersimpan"); load(); };
function paintLogin(){
  const s = HPK.session();
  $("#loginbox").hidden = HPK.isDemo();
  $("#loginform").hidden = !!s;
  $("#loginstat").innerHTML = s ? `Login sebagai <b>${esc(s.email)}</b> — boleh mengubah database master.` : "Login QC diperlukan untuk menyimpan database master.";
  $("#s-login").textContent = s ? "Logout" : "Login";
}
$("#s-login").onclick = async () => {
  if(HPK.session()){ HPK.logout(); paintLogin(); return toast("Logout"); }
  HPK.setCfg($("#s-url").value, $("#s-key").value);
  try{ await HPK.login($("#s-email").value.trim(), $("#s-pass").value); $("#s-pass").value = ""; paintLogin(); toast("Login berhasil"); }
  catch(e){ toast(e.message, true); }
};
$("#s-test").onclick = async () => {
  HPK.setCfg($("#s-url").value, $("#s-key").value);
  if(HPK.isDemo()) return toast("Alamat server kosong (mode demo)", true);
  try{ const j = await HPK.call("ping"); toast("Server OK" + (j.nama?" — "+j.nama:"")); }catch(e){ toast(e.message, true); }
};

/* ---------------- data contoh (mode demo) ---------------- */
$("#demo-gen").onclick = () => {
  const m = HPK.localMasters(), out = [], d0 = new Date($("#d-dari").value+"T00:00:00"), d1 = new Date($("#d-sampai").value+"T00:00:00");
  const today = new Date(); let seed = 7; const rnd = () => (seed = (seed*9301+49297)%233280)/233280;
  for(const d = new Date(d0); d <= d1 && d <= today; d.setDate(d.getDate()+1)){
    for(const sh of [1,2]) m.areas.forEach(a => {
      if(rnd() < .25) return;
      const bl = m.bloks.filter(b => b.area === a.id);
      const rows = m.seams.filter(()=>rnd()<.6).map(s => ({ jam:(sh===1?["06-12","13-18"]:["18-24","01-06"])[rnd()<.5?0:1], artco: Math.round(3+rnd()*14), seam:s.id, blok: bl.length ? bl[Math.floor(rnd()*bl.length)].id : "", slot:"", ket:rnd()<.3?"stock":"" }));
      if(!rows.length) return;
      const tot = rows.reduce((s,r)=>s+r.artco,0);
      out.push({ id:"demo-"+isoLocal(d)+"-"+sh+"-"+a.id, tanggal:isoLocal(d), shift:sh, jam:sh===1?"06.00-18.00 WIB":"18.00-06.00 WIB",
        cuaca: rnd()<.6?"CERAH":rnd()<.5?"MENDUNG":"HUJAN", lokasi:a.lokasi, area:a.id, areaNama:a.nama, jetty:a.lokasi==="PORT"?"BIMA/SAKTI":"",
        rows, totalArtco:tot, kgArtco:m.params.kgArtco, totalKg:tot*m.params.kgArtco, tim:3, material:"Boulder/Clay", catatan:"", pelapor:["Andi","Budi","Sari"][Math.floor(rnd()*3)], regu:"Regu A" });
    });
  }
  HPK.LS.set("hpk_demo_entries", JSON.stringify(out));
  toast(out.length + " laporan contoh dibuat"); load();
};
$("#demo-del").onclick = () => { HPK.LS.del("hpk_demo_entries"); toast("Data contoh dihapus"); load(); };

/* ---------------- mulai ---------------- */
(function init(){
  const d = new Date();
  setRange(new Date(d.getFullYear(), d.getMonth(), 1), new Date(d.getFullYear(), d.getMonth()+1, 0));
  $$("#d-lok button")[0].setAttribute("aria-pressed","true");
  load();
})();
