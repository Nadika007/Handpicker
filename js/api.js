/* ================================================================
   LAPISAN API — dipakai aplikasi lapangan & dashboard
   Backend: Supabase (REST/PostgREST + Storage + Auth).
   API_URL = https://<proyek>.supabase.co , KEY = anon/publishable key.
   Tanpa API_URL -> mode demo (semua data lokal di browser).
   ================================================================ */
"use strict";
const HPK = (() => {
  const LS = {
    get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
    set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} },
    del(k){ try{ localStorage.removeItem(k); }catch(e){} }
  };
  const C = () => window.HPK_CONFIG || {};

  function cfg(){
    return {
      url: (LS.get("hpk_api") ?? C().API_URL ?? "").trim(),
      key: (LS.get("hpk_key") ?? C().KEY ?? "").trim()
    };
  }
  function setCfg(url, key){ LS.set("hpk_api", (url||"").trim()); LS.set("hpk_key", (key||"").trim()); }
  const isDemo = () => !cfg().url;

  /* ---------- Supabase REST ---------- */
  const base = () => cfg().url.replace(/\/+$/,"");
  function session(){ try{ return JSON.parse(LS.get("hpk_sb_session")||"null"); }catch(e){ return null; } }
  function setSession(s){ s ? LS.set("hpk_sb_session", JSON.stringify(s)) : LS.del("hpk_sb_session"); }
  async function req(path, { method="GET", body, headers={}, auth=false, raw=false, timeoutMs=45000 } = {}){
    const { url, key } = cfg();
    if(!url) throw new Error("Mode demo — server belum diatur");
    if(!key) throw new Error("Kunci (anon key) belum diisi");
    if(auth) await ensureFresh();
    const s = auth ? session() : null;
    if(auth && !s) throw new Error("Login QC dulu di Setelan");
    const h = { apikey:key, ...headers };
    // Kunci format baru (sb_publishable_...) bukan JWT: hanya boleh di header apikey.
    // Header Authorization hanya diisi token login QC, atau kunci lama (eyJ...) yang memang JWT.
    if(s) h.Authorization = "Bearer " + s.access_token;
    else if(key.startsWith("eyJ")) h.Authorization = "Bearer " + key;
    if(body !== undefined && !raw){ h["Content-Type"] = "application/json"; body = JSON.stringify(body); }
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeoutMs);
    try{
      const r = await fetch(base() + path, { method, headers:h, body, signal:ctl.signal });
      const txt = await r.text(); let j = null; try{ j = txt ? JSON.parse(txt) : null; }catch(e){}
      if(!r.ok) throw new Error((j && (j.message || j.msg || j.error_description || j.error)) || ("HTTP " + r.status));
      return j;
    }catch(e){
      if(e.name === "AbortError") throw new Error("Waktu habis menghubungi server");
      if(e instanceof TypeError) throw new Error("Tidak bisa menghubungi server (cek sinyal / alamat)");
      throw e;
    }finally{ clearTimeout(t); }
  }
  async function login(email, password){
    const { key } = cfg();
    const r = await fetch(base() + "/auth/v1/token?grant_type=password", { method:"POST", headers:{ apikey:key, "Content-Type":"application/json" }, body: JSON.stringify({ email, password }) });
    const j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error_description || j.msg || "Login gagal");
    setSession({ access_token:j.access_token, refresh_token:j.refresh_token, expires_at: Date.now() + (j.expires_in||3600)*1000, email:(j.user||{}).email||email });
    return session();
  }
  async function ensureFresh(){
    const s = session(); if(!s || Date.now() < s.expires_at - 60000) return;
    const { key } = cfg();
    const r = await fetch(base() + "/auth/v1/token?grant_type=refresh_token", { method:"POST", headers:{ apikey:key, "Content-Type":"application/json" }, body: JSON.stringify({ refresh_token:s.refresh_token }) });
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ setSession(null); throw new Error("Sesi login habis — login ulang"); }
    setSession({ ...s, access_token:j.access_token, refresh_token:j.refresh_token, expires_at: Date.now() + (j.expires_in||3600)*1000 });
  }
  const logout = () => setSession(null);

  /* entri aplikasi <-> baris tabel laporan */
  function toRow(e){
    const r = {
      id:e.id, tanggal:e.tanggal, shift:Number(e.shift), lokasi:e.lokasi, area_id:e.area||"", area_nama:e.areaNama||"", jetty:e.jetty||"",
      jam:e.jam||"", cuaca:e.cuaca||"", total_artco:Number(e.totalArtco)||0, kg_artco:Number(e.kgArtco)||60, total_kg:Number(e.totalKg)||0,
      plan_parting:Number(e.planParting)||0, tim:Number(e.tim)||0, material:e.material||"", catatan:e.catatan||"", pelapor:e.pelapor||"",
      regu:e.regu||"", device:e.device||"", rows:e.rows||[], dibuat:e.dibuat||null, diubah:e.diubah||new Date().toISOString()
    };
    if(e.fotoUrl) r.foto_url = e.fotoUrl;      // jangan timpa link foto yang sudah ada dengan kosong
    return r;
  }
  function fromRow(r){
    return { id:r.id, tanggal:r.tanggal, shift:r.shift, lokasi:r.lokasi, area:r.area_id, areaNama:r.area_nama, jetty:r.jetty, jam:r.jam, cuaca:r.cuaca,
      totalArtco:Number(r.total_artco), kgArtco:Number(r.kg_artco), totalKg:Number(r.total_kg), planParting:Number(r.plan_parting), tim:r.tim,
      material:r.material, catatan:r.catatan, pelapor:r.pelapor, regu:r.regu, device:r.device, fotoUrl:r.foto_url, rows:r.rows||[], dibuat:r.dibuat, diubah:r.diubah };
  }
  function dataUrlToBlob(u){
    const i = u.indexOf(","), mime = (/data:(.*?);base64/.exec(u.slice(0,i))||[])[1] || "image/jpeg";
    const bin = atob(u.slice(i+1)), arr = new Uint8Array(bin.length);
    for(let k=0;k<bin.length;k++) arr[k] = bin.charCodeAt(k);
    return new Blob([arr], {type:mime});
  }
  const fotoPublicUrl = id => base() + "/storage/v1/object/public/foto/" + encodeURIComponent(id) + ".jpg";
  const inList = ids => "(" + ids.map(x => '"' + String(x).replace(/"/g,'\\"') + '"').join(",") + ")";

  /* Antarmuka tunggal yang dipakai app & dashboard */
  async function call(action, p = {}){
    switch(action){
      case "ping":
        await req("/rest/v1/param?select=nama&limit=1");
        return { ok:true, nama:"Supabase" };
      case "masters": {
        const [a, s, b, pr, sl] = await Promise.all([
          req("/rest/v1/m_area?select=*&order=lokasi,nama"), req("/rest/v1/m_seam?select=*&order=urut,id"),
          req("/rest/v1/m_blok?select=*"), req("/rest/v1/param?select=*"),
          req("/rest/v1/m_slot?select=*").catch(() => []) ]);       // tabel slot opsional (update_04)
        const params = {}; (pr||[]).forEach(x => params[x.nama] = Number(x.nilai));
        return { ok:true, areas:a, seams:s, bloks:b, params, slots:sl };
      }
      case "upsert": {
        const row = toRow(p.entry);
        // link foto ditentukan sejak awal (tanpa PATCH), foto diunggah sesudahnya
        if(p.adaFoto && !row.foto_url) row.foto_url = fotoPublicUrl(p.entry.id);
        // HP (anon) hanya MENAMBAH: kalau ID sudah ada di server, kiriman diabaikan (tidak menimpa).
        // QC (login) memperbarui laporan yang ada.
        await req("/rest/v1/laporan?on_conflict=id", { method:"POST", auth:!!p.asQC, body:[row],
          headers:{ Prefer:(p.asQC ? "resolution=merge-duplicates" : "resolution=ignore-duplicates") + ",return=minimal" } });
        return { ok:true };
      }
      case "hapus": {           // hanya QC login (RLS: anon tidak punya izin delete)
        const rows = await req("/rest/v1/laporan?id=eq." + encodeURIComponent(p.id), { method:"DELETE", auth:true, headers:{ Prefer:"return=representation" } });
        if(!rows || !rows.length) throw new Error("Laporan tidak terhapus — jalankan supabase/update_05_qc_edit_hapus.sql");
        try{ await req("/storage/v1/object/foto/" + encodeURIComponent(p.id) + ".jpg", { method:"DELETE", auth:true }); }catch(e){}   // foto boleh gagal
        return { ok:true };
      }
      case "foto": {
        const path = "foto/" + encodeURIComponent(p.id) + ".jpg";
        try{
          // tanpa x-upsert: HP tidak bisa menimpa foto yang sudah ada
          await req("/storage/v1/object/" + path, { method:"POST", raw:true, body:dataUrlToBlob(p.dataUrl), headers:{ "Content-Type":"image/jpeg", "cache-control":"3600" }, timeoutMs:90000 });
        }catch(e){ if(!/exist|duplicate|409/i.test(e.message)) throw e; }   // sudah terunggah sebelumnya = berhasil
        return { ok:true, url: fotoPublicUrl(p.id) };
      }
      case "data": {
        const q = ["select=*", "order=tanggal.asc,shift.asc", "limit=20000"];
        if(p.dari) q.push("tanggal=gte." + p.dari);
        if(p.sampai) q.push("tanggal=lte." + p.sampai);
        const rows = await req("/rest/v1/laporan?" + q.join("&"));
        return { ok:true, entries:(rows||[]).map(fromRow) };
      }
      case "saveMasters": {
        const m = normMasters(p.masters);
        const sync = async (tbl, list, pk="id") => {
          const ids = list.map(x => x[pk]);
          await req(`/rest/v1/${tbl}?${pk}=` + (ids.length ? "not.in." + encodeURIComponent(inList(ids)) : "not.is.null"), { method:"DELETE", auth:true, headers:{ Prefer:"return=minimal" } });
          if(list.length) await req(`/rest/v1/${tbl}?on_conflict=${pk}`, { method:"POST", auth:true, body:list, headers:{ Prefer:"resolution=merge-duplicates,return=minimal" } });
        };
        await sync("m_area", m.areas);
        await sync("m_seam", m.seams.map((x,i) => ({ ...x, urut:i+1 })));
        await sync("m_blok", m.bloks);
        try{ await sync("m_slot", m.slots); }
        catch(e){ if(!/m_slot|does not exist|schema cache/i.test(e.message)) throw e; }   // update_04 belum dijalankan
        await req("/rest/v1/param?on_conflict=nama", { method:"POST", auth:true, headers:{ Prefer:"resolution=merge-duplicates,return=minimal" },
          body: Object.entries(m.params).map(([nama,nilai]) => ({ nama, nilai })) });
        return { ok:true };
      }
      default: throw new Error("Aksi tidak dikenal: " + action);
    }
  }

  /* ---------- master data default (mode demo / belum sinkron) ---------- */
  const DEFAULT_MASTERS = {
    areas: [
      { id:"PIT-HRP", nama:"Pit Harapan",      lokasi:"PIT",  lat:"", lng:"" },
      { id:"PIT-AFU", nama:"Pit Alfa Utara",   lokasi:"PIT",  lat:"", lng:"" },
      { id:"PORT-BS", nama:"Port Bima Sakti",  lokasi:"PORT", lat:"", lng:"" },
      { id:"ROM-A", nama:"ROM A", lokasi:"ROM", lat:"-1.008602", lng:"115.05558" },
      { id:"ROM-B", nama:"ROM B", lokasi:"ROM", lat:"-1.006898", lng:"115.054983" },
      { id:"ROM-C", nama:"ROM C", lokasi:"ROM", lat:"-1.000642", lng:"115.052636" }
    ],
    seams: [ { id:"25", nama:"25" }, { id:"26", nama:"26" }, { id:"30", nama:"30" } ],
    bloks: [ { id:"HRP_B76", nama:"HRP_B76", area:"PIT-HRP" }, { id:"HRP_B77", nama:"HRP_B77", area:"PIT-HRP" },
             { id:"AU_BL_001", nama:"AU_BL_001", area:"PIT-AFU" }, { id:"AU_BL_002", nama:"AU_BL_002", area:"PIT-AFU" },
             { id:"A1", nama:"A1", area:"ROM-A" }, { id:"A2", nama:"A2", area:"ROM-A" }, { id:"A3", nama:"A3", area:"ROM-A" }, { id:"B1", nama:"B1", area:"ROM-B" }, { id:"B2", nama:"B2", area:"ROM-B" }, { id:"B3", nama:"B3", area:"ROM-B" }, { id:"B4", nama:"B4", area:"ROM-B" }, { id:"B5", nama:"B5", area:"ROM-B" }, { id:"C1", nama:"C1", area:"ROM-C" } ],
    slots: [{"id":"Slot 4", "nama":"Slot 4", "area":"PORT-BS"}, {"id":"Slot 7", "nama":"Slot 7", "area":"PORT-BS"}, {"id":"Slot 8", "nama":"Slot 8", "area":"PORT-BS"}, {"id":"Slot 9", "nama":"Slot 9", "area":"PORT-BS"}, {"id":"Slot 12", "nama":"Slot 12", "area":"PORT-BS"}, {"id":"Slot 13", "nama":"Slot 13", "area":"PORT-BS"}, {"id":"Slot 14", "nama":"Slot 14", "area":"PORT-BS"}, {"id":"Slot 15", "nama":"Slot 15", "area":"PORT-BS"}],
    params: { kgArtco: 60, planPIT: 0, planPORT: 0, planROM: 0 }
  };
  function localMasters(){
    try{ const m = JSON.parse(LS.get("hpk_masters_local") || "null"); if(m) return normMasters(m); }catch(e){}
    return normMasters(JSON.parse(JSON.stringify(DEFAULT_MASTERS)));
  }
  function saveLocalMasters(m){ LS.set("hpk_masters_local", JSON.stringify(normMasters(m))); }
  function normMasters(m){
    m = m || {};
    const s = v => String(v ?? "").trim();
    return {
      areas: (m.areas||[]).map(a => ({ id:s(a.id), nama:s(a.nama), lokasi:LOKASI.includes(s(a.lokasi).toUpperCase())?s(a.lokasi).toUpperCase():"PIT", lat:s(a.lat), lng:s(a.lng) })).filter(a=>a.id),
      seams: (m.seams||[]).map(x => ({ id:s(x.id), nama:s(x.nama)||s(x.id) })).filter(x=>x.id),
      slots: (m.slots||[]).map(x => ({ id:s(x.id), nama:s(x.nama)||s(x.id), area:s(x.area), geom: x.geom && typeof x.geom === "object" ? x.geom : null })).filter(x=>x.id).sort((a,b)=>natCmp(a.nama,b.nama)),
      bloks: (m.bloks||[]).map(x => ({ id:s(x.id), nama:s(x.nama)||s(x.id), area:s(x.area) })).filter(x=>x.id).sort((a,b)=>natCmp(a.area+" "+a.nama, b.area+" "+b.nama)),
      params: {
        kgArtco: Number((m.params||{}).kgArtco) || 60,
        planPIT: Number((m.params||{}).planPIT) || 0,
        planPORT: Number((m.params||{}).planPORT) || 0,
        planROM: Number((m.params||{}).planROM) || 0
      }
    };
  }

  /* ---------- utilitas umum ---------- */
  const LOKASI = ["PIT","PORT","ROM"];
  const natCmp = (a,b) => String(a).localeCompare(String(b), "id", { numeric:true, sensitivity:"base" });
  const pad = n => String(n).padStart(2,"0");
  // Tanggal LOKAL (bukan UTC) — memperbaiki tanggal mundur sehari di WIB
  const isoLocal = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const esc = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  // hanya izinkan URL http(s) atau gambar data: — mencegah link "javascript:" (XSS) dari data server
  const safeUrl = u => { u = String(u||"").trim(); return /^(https?:\/\/|data:image\/(png|jpe?g|webp);base64,)/i.test(u) ? u : ""; };
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

  return { LOKASI, natCmp, safeUrl, cfg, setCfg, isDemo, call, login, logout, session, localMasters, saveLocalMasters, normMasters, DEFAULT_MASTERS, isoLocal, esc, num, uid, LS };
})();

/* ---------- penyimpanan IndexedDB (dipakai bersama app & dashboard mode demo) ---------- */
const Store = (() => {
  const DB="handpicker_gh", ST="kv"; let db=null, mode="memory", mem={};
  function open(){
    return new Promise(res=>{
      if(!self.indexedDB) return res(false);
      let rq; try{ rq = indexedDB.open(DB,1); }catch(e){ return res(false); }
      rq.onupgradeneeded = () => rq.result.createObjectStore(ST);
      rq.onsuccess = () => { db = rq.result; mode="idb"; res(true); };
      rq.onerror = () => res(false);
      setTimeout(()=>{ if(!db) res(false); }, 2500);
    });
  }
  async function init(){
    if(await open()) return mode;
    try{ localStorage.setItem("__t","1"); localStorage.removeItem("__t"); mode="local"; }catch(e){ mode="memory"; }
    return mode;
  }
  function get(k){
    if(mode==="idb") return new Promise((res,rej)=>{ const r=db.transaction(ST,"readonly").objectStore(ST).get(k); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    if(mode==="local"){ const v=localStorage.getItem("hpkv_"+k); return Promise.resolve(v?JSON.parse(v):undefined); }
    return Promise.resolve(mem[k]);
  }
  function set(k,v){
    if(mode==="idb") return new Promise((res,rej)=>{ const r=db.transaction(ST,"readwrite").objectStore(ST).put(v,k); r.onsuccess=()=>res(true); r.onerror=()=>rej(r.error); });
    if(mode==="local"){
      const slim = k==="entries" ? v.map(e=>({...e, foto:null})) : v;
      try{ localStorage.setItem("hpkv_"+k, JSON.stringify(slim)); }catch(e){ return Promise.reject(e); }
      return Promise.resolve(true);
    }
    mem[k]=v; return Promise.resolve(true);
  }
  return { init, get, set, get mode(){ return mode; } };
})();
