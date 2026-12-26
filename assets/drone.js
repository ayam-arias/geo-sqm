/* =====================================================================
   SQM 3D · Módulo de imágenes de dron y terreno (100 % en el navegador)
   - Fotos JPG con GPS EXIF/XMP (DJI): marcador + huella estimada
   - Ortomosaicos y DSM GeoTIFF (EPSG 4326/3857/UTM WGS84/SIRGAS/PSAD56)
   - Persistencia local en IndexedDB y manifiesto compartido del repositorio
   GeoIAN · Ian Arias · licencia MIT
   ===================================================================== */
(function (g) {
  'use strict';
  const $ = s => document.querySelector(s);
  let map, S, items = [], visible = true;
  const mk = {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = m => S && S.toast ? S.toast(m) : console.log(m);

  /* ---------- IndexedDB ---------- */
  const DB = 'sqm3d-dron', ST = 'items';
  const db = () => new Promise((ok, ko) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, ko) => { const t = d.transaction(ST, mode), s = t.objectStore(ST), r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); };
  const put = it => tx('readwrite', s => s.put(it));
  const del = id => tx('readwrite', s => s.delete(id));
  const all = () => tx('readonly', s => s.getAll());
  const clr = () => tx('readwrite', s => s.clear());

  /* ---------- Proyecciones ---------- */
  function toLL(epsg) {
    if (!epsg || [4326, 4269, 4674, 4190, 5360].includes(epsg)) return (x, y) => [x, y];
    let def = null;
    if (epsg === 3857 || epsg === 900913) def = 'EPSG:3857';
    else if (epsg > 32600 && epsg < 32661) def = `+proj=utm +zone=${epsg - 32600} +datum=WGS84 +units=m +no_defs`;
    else if (epsg > 32700 && epsg < 32761) def = `+proj=utm +zone=${epsg - 32700} +south +datum=WGS84 +units=m +no_defs`;
    else if (epsg === 31978 || epsg === 31979) def = `+proj=utm +zone=${epsg - 31960} +south +ellps=GRS80 +towgs84=0,0,0 +units=m +no_defs`;
    else if (epsg === 24878 || epsg === 24879) def = `+proj=utm +zone=${epsg - 24860} +south +ellps=intl +towgs84=-288,175,-376,0,0,0,0 +units=m +no_defs`;
    if (!def) return null;
    return (x, y) => proj4(def, 'EPSG:4326', [x, y]);
  }

  /* ---------- Utilidades de imagen ---------- */
  async function resize(file, max) {
    const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
  }
  const ramp = t => { // DSM: rampa hipsométrica
    const st = [[0, [10, 60, 130]], [0.25, [40, 150, 170]], [0.5, [122, 181, 29]], [0.75, [230, 220, 58]], [1, [240, 120, 60]]];
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const [a, ca] = st[i - 1], [b, cb] = st[i], u = (t - a) / (b - a); return ca.map((v, k) => Math.round(v + (cb[k] - v) * u)); }
    return st[4][1];
  };
  const pct = (arr, p, nd) => { const v = []; for (let i = 0; i < arr.length; i += Math.max(1, Math.floor(arr.length / 20000))) if (arr[i] !== nd && isFinite(arr[i])) v.push(arr[i]); v.sort((a, b) => a - b); return v.length ? v[Math.floor(p * (v.length - 1))] : 0; };

  /* ---------- Lectura de archivos ---------- */
  async function readPhoto(file) {
    let gps = null, m = {};
    try { gps = await exifr.gps(file); } catch (e) { }
    try { m = (await exifr.parse(file, { xmp: true, tiff: true, exif: true, gps: true })) || {}; } catch (e) { }
    const c = map.getCenter(); const hasGps = gps && isFinite(gps.latitude);
    const alt = parseFloat(m.RelativeAltitude), yaw = parseFloat(m.FlightYawDegree != null ? m.FlightYawDegree : m.GimbalYawDegree);
    return {
      id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6), tipo: 'foto', nombre: file.name,
      lat: hasGps ? gps.latitude : c.lat, lon: hasGps ? gps.longitude : c.lng, gps: !!hasGps,
      alt: isFinite(alt) ? alt : null, altAbs: m.GPSAltitude || null, yaw: isFinite(yaw) ? yaw : 0,
      fecha: m.DateTimeOriginal ? new Date(m.DateTimeOriginal).toISOString() : null,
      camara: [m.Make, m.Model].filter(Boolean).join(' '),
      thumb: await resize(file, 260), img: await resize(file, 1600), faena: S.sel ? S.sel.id : null
    };
  }
  async function readTiff(file) {
    const tiff = await GeoTIFF.fromBlob(file), im = await tiff.getImage();
    const gk = im.getGeoKeys() || {}, epsg = gk.ProjectedCSTypeGeoKey || gk.GeographicTypeGeoKey || 4326;
    const T = toLL(epsg); if (!T) throw new Error('EPSG ' + epsg + ' no soportado. Reproyecta a EPSG:4326 o 32719.');
    const [x0, y0, x1, y1] = im.getBoundingBox();
    const coords = [T(x0, y1), T(x1, y1), T(x1, y0), T(x0, y0)];
    const W = im.getWidth(), H = im.getHeight(), k = Math.min(1, 2048 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    const spp = im.getSamplesPerPixel(), nd = im.getGDALNoData();
    const samples = spp >= 4 ? [0, 1, 2, 3] : spp >= 3 ? [0, 1, 2] : [0];
    const ras = await im.readRasters({ width: w, height: h, samples, interleave: false });
    const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'), id = ctx.createImageData(w, h), D = id.data;
    let tipo = 'orto', rango = null;
    if (samples.length === 1) { // DSM / DTM / índice
      tipo = 'dsm'; const b = ras[0], lo = pct(b, 0.02, nd), hi = pct(b, 0.98, nd); rango = [lo, hi];
      for (let i = 0; i < w * h; i++) { const v = b[i]; if (v === nd || !isFinite(v) || v < -1e4) { D[i * 4 + 3] = 0; continue; } const [r, gg, bb] = ramp(Math.min(1, Math.max(0, (v - lo) / ((hi - lo) || 1)))); D[i * 4] = r; D[i * 4 + 1] = gg; D[i * 4 + 2] = bb; D[i * 4 + 3] = 235; }
    } else {
      const bits = (im.getBitsPerSample && im.getBitsPerSample()) || 8;
      const st = [0, 1, 2].map(j => bits > 8 ? [pct(ras[j], 0.02, nd), pct(ras[j], 0.98, nd)] : [0, 255]);
      for (let i = 0; i < w * h; i++) {
        const r = ras[0][i], gg = ras[1][i], bb = ras[2][i];
        const tr = samples.length === 4 ? ras[3][i] : ((r === 0 && gg === 0 && bb === 0) || r === nd ? 0 : 255);
        [r, gg, bb].forEach((v, j) => D[i * 4 + j] = Math.max(0, Math.min(255, (v - st[j][0]) / ((st[j][1] - st[j][0]) || 1) * 255)));
        D[i * 4 + 3] = tr > 0 ? 255 : 0;
      }
    }
    ctx.putImageData(id, 0, 0);
    return { id: 'o' + Date.now(), tipo, nombre: file.name, coords, epsg, rango, res: [W, H],
      img: c.toDataURL('image/png'), thumb: c.toDataURL('image/jpeg', 0.6), faena: S.sel ? S.sel.id : null };
  }

  async function handle(files) {
    for (const f of files) {
      try {
        toast('Procesando ' + f.name + '…');
        const it = /\.tiff?$/i.test(f.name) ? await readTiff(f) : await readPhoto(f);
        items.push(it); await put(it).catch(() => toast('Aviso: no se pudo guardar localmente (cuota del navegador).'));
        render(it, true);
        toast(it.tipo === 'foto' ? (it.gps ? `📍 ${f.name}: ${it.lat.toFixed(5)}, ${it.lon.toFixed(5)}` : `${f.name} sin GPS: ubicada al centro del mapa`) : `🗺 ${f.name} (${it.tipo.toUpperCase()}, EPSG:${it.epsg}) agregado`);
      } catch (e) { toast('Error en ' + f.name + ': ' + e.message); console.error(e); }
    }
    list();
  }

  /* ---------- Dibujo en el mapa ---------- */
  function footprint(it) {
    if (!it.alt) return null;
    const fov = (+$('#fov').value || 84) * Math.PI / 180, w = 2 * it.alt * Math.tan(fov / 2), h = w * 0.75, a = -(it.yaw || 0) * Math.PI / 180;
    const c = Math.cos(it.lat * Math.PI / 180);
    const ring = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]].map(([x, y]) => {
      const xr = x * Math.cos(a) - y * Math.sin(a), yr = x * Math.sin(a) + y * Math.cos(a);
      return [it.lon + xr / (111320 * c), it.lat + yr / 111320];
    });
    return { type: 'Feature', properties: { n: it.nombre, w: Math.round(w), h: Math.round(h) }, geometry: { type: 'Polygon', coordinates: [ring] } };
  }
  function refreshFp() { const src = map.getSource('dron-fp'); if (src) src.setData({ type: 'FeatureCollection', features: items.filter(i => i.tipo === 'foto').map(footprint).filter(Boolean) }); }
  function render(it, fly) {
    if (it.tipo === 'foto') {
      const el = document.createElement('div'); el.className = 'dmk'; el.innerHTML = `<img src="${it.thumb}" alt="">`;
      const fp = footprint(it);
      const html = `<img src="${it.img}" style="width:100%;border-radius:8px;cursor:zoom-in" onclick="window.open(this.src)"><b>${esc(it.nombre)}</b>${it.autor ? ' · ' + esc(it.autor) : ''}<br>
        ${it.lat.toFixed(6)}, ${it.lon.toFixed(6)}${it.gps === false ? ' <span style="color:#ffd54a">(sin GPS)</span>' : ''}<br>
        ${it.alt ? `Altura relativa: ${it.alt.toFixed(1)} m · rumbo ${Math.round(it.yaw)}°<br>Huella estimada: ${fp.properties.w} × ${fp.properties.h} m · GSD aprox. depende del sensor<br>` : ''}
        ${it.camara ? esc(it.camara) + '<br>' : ''}${it.fecha ? new Date(it.fecha).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) : ''}`;
      mk[it.id] = new maplibregl.Marker({ element: el, draggable: !it.shared }).setLngLat([it.lon, it.lat]).setPopup(new maplibregl.Popup({ offset: 20, maxWidth: '320px' }).setHTML(html)).addTo(map);
      if (!it.shared) mk[it.id].on('dragend', () => { const p = mk[it.id].getLngLat(); it.lat = p.lat; it.lon = p.lng; put(it); refreshFp(); });
      el.style.display = visible ? 'block' : 'none';
      refreshFp();
      if (fly) map.flyTo({ center: [it.lon, it.lat], zoom: 17, pitch: 55, duration: 2500 });
    } else {
      const sid = 'dr_' + it.id;
      if (map.getSource(sid)) return;
      map.addSource(sid, { type: 'image', url: it.img, coordinates: it.coords });
      map.addLayer({ id: sid, type: 'raster', source: sid, layout: { visibility: visible ? 'visible' : 'none' }, paint: { 'raster-fade-duration': 0 } }, map.getLayer('sismos') ? 'sismos' : undefined);
      if (fly) { const xs = it.coords.map(c => c[0]), ys = it.coords.map(c => c[1]); map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, pitch: 45, duration: 2500 }); }
    }
  }
  function unrender(it) {
    if (mk[it.id]) { mk[it.id].remove(); delete mk[it.id]; }
    const sid = 'dr_' + it.id; if (map.getLayer(sid)) { map.removeLayer(sid); map.removeSource(sid); }
    refreshFp();
  }
  function list() {
    $('#dlist').innerHTML = items.length ? items.map(it => `<div class="ditem"><img src="${it.thumb}" alt=""><div><b>${esc(it.nombre)}</b><br>${it.tipo.toUpperCase()}${it.shared ? ' · repositorio' : ' · local'}${it.tipo !== 'foto' && it.rango ? `<br>Rango ${it.rango.map(v => v.toFixed(1)).join(' – ')}` : ''}<br>
      <button data-go="${it.id}" style="color:#4FC0E8">Ir</button>${it.shared ? '' : ` · <button data-del="${it.id}">Borrar</button>`}</div></div>`).join('') : '<p class="src">Aún no hay imágenes. Sube las fotos del vuelo en Coya Sur o María Elena.</p>';
    $('#dlist').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const it = items.find(i => i.id === b.dataset.go); $('#mDrone').classList.remove('on'); unrender(it); render(it, true); });
    $('#dlist').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const it = items.find(i => i.id === b.dataset.del); unrender(it); items = items.filter(i => i !== it); await del(it.id); list(); });
  }

  /* ---------- Exportación ---------- */
  function exportar() {
    const feats = items.map(it => it.tipo === 'foto'
      ? { type: 'Feature', properties: { nombre: it.nombre, tipo: 'foto', alt_rel_m: it.alt, rumbo: it.yaw, fecha: it.fecha, camara: it.camara, faena: it.faena }, geometry: { type: 'Point', coordinates: [it.lon, it.lat] } }
      : { type: 'Feature', properties: { nombre: it.nombre, tipo: it.tipo, epsg_origen: it.epsg, faena: it.faena }, geometry: { type: 'Polygon', coordinates: [[...it.coords, it.coords[0]]] } });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ type: 'FeatureCollection', features: feats }, null, 1)], { type: 'application/geo+json' }));
    a.download = 'sqm3d_dron_' + new Date().toISOString().slice(0, 10) + '.geojson'; a.click();
  }

  /* ---------- API pública ---------- */
  g.SQMDrone = {
    async init(m, s) {
      map = m; S = s;
      map.addSource('dron-fp', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'dron-fp', type: 'line', source: 'dron-fp', paint: { 'line-color': '#21A9D8', 'line-width': 2, 'line-dasharray': [2, 1] } });
      const drop = $('#drop'), inp = $('#dfile');
      drop.onclick = () => inp.click();
      inp.onchange = () => { handle([...inp.files]); inp.value = ''; };
      ['dragenter', 'dragover'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('over'); }));
      drop.addEventListener('drop', ev => handle([...ev.dataTransfer.files]));
      $('#fov').onchange = refreshFp;
      $('#dExport').onclick = exportar;
      $('#dClear').onclick = async () => { if (!confirmar()) return; items.filter(i => !i.shared).forEach(unrender); items = items.filter(i => i.shared); await clr(); list(); };
      try { (await all()).forEach(it => { items.push(it); render(it); }); } catch (e) { }
      try {
        const man = await (await fetch('data/drone/manifest.json', { cache: 'no-cache' })).json();
        (man.items || []).forEach((x, k) => {
          const it = x.tipo === 'orto'
            ? { id: 'm' + k, shared: true, tipo: 'orto', nombre: x.nombre, autor: x.autor, img: x.url, thumb: x.url, coords: [[x.bounds[0], x.bounds[3]], [x.bounds[2], x.bounds[3]], [x.bounds[2], x.bounds[1]], [x.bounds[0], x.bounds[1]]], epsg: 4326 }
            : { id: 'm' + k, shared: true, tipo: 'foto', nombre: x.nombre, autor: x.autor, img: x.url, thumb: x.url, lat: x.lat, lon: x.lon, alt: x.alt || null, yaw: x.rumbo || 0, fecha: x.fecha || null, camara: x.camara || '' };
          items.push(it); render(it);
        });
      } catch (e) { }
      list();
    },
    setVisible(on) {
      visible = on;
      Object.values(mk).forEach(m => m.getElement().style.display = on ? 'block' : 'none');
      items.filter(i => i.tipo !== 'foto').forEach(i => map.getLayer('dr_' + i.id) && map.setLayoutProperty('dr_' + i.id, 'visibility', on ? 'visible' : 'none'));
      if (map.getLayer('dron-fp')) map.setLayoutProperty('dron-fp', 'visibility', on ? 'visible' : 'none');
    },
    setContext() { }
  };
  // Evita diálogos bloqueantes del navegador: confirmación por doble clic en 4 s
  let armed = 0;
  function confirmar() { if (Date.now() - armed < 4000) { armed = 0; return true; } armed = Date.now(); toast('Presiona "Borrar todo" otra vez para confirmar'); return false; }
})(window);
