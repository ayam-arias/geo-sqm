/* =====================================================================
   SQM 3D · Atlas geoambiental · app principal
   MapLibre GL (terreno 3D) + Chart.js + APIs abiertas
   GeoIAN · Ian Arias · Análisis Geoespacial · licencia MIT
   ===================================================================== */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const TZ = 'America/Santiago';
  const fmt = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });
  const fdate = d => new Date(d).toLocaleDateString('es-CL', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });
  const TIPO = {
    salar: { i: '💧', c: '#e6dc3a', t: 'Salar · litio y potasio' },
    caliche: { i: '⛏️', c: '#c99a5c', t: 'Caliche · yodo y nitratos' },
    planta: { i: '🏭', c: '#7ab51d', t: 'Planta química' },
    puerto: { i: '⚓', c: '#4fb0ff', t: 'Puerto' },
    cerrada: { i: '🏚️', c: '#9c8a73', t: 'Faena histórica' },
    agua: { i: '🌊', c: '#3fb7ff', t: 'Agua de mar' }
  };
  const RUTA_C = { agua: '#3fb7ff', litio: '#e6dc3a', nitrato: '#f0a35e', potasio: '#e8b4a0', producto: '#ffffff' };
  const S2Y = [2018, 2019, 2020, 2021, 2022, 2023, 2024];
  const S = { faenas: [], rutas: [], amb: null, prod: null, refs: {}, sel: null, quakes: [], qsrc: '', mk: {}, sub: [], charts: {}, osm: null, tour: false, rot: false };
  window.SQM = S;

  const toast = (m, ms) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms || 3200); };
  S.toast = toast;
  const hav = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const circle = (lon, lat, km, n) => { n = n || 48; const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; pts.push([lon + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.cos(a), lat + km / 110.57 * Math.sin(a)]); } return pts; };
  const fc = f => ({ type: 'FeatureCollection', features: f });
  const getJSON = async (u, o) => { const r = await fetch(u, o || (/^data\//.test(u) ? { cache: 'no-cache' } : undefined)); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const depthC = d => d > 150 ? '#ff4d5e' : d > 70 ? '#ff9f43' : '#ffd54a';

  /* ---------------- MAPA ---------------- */
  const map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {
        esri: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics' },
        s2: { type: 'raster', tiles: [s2url(2024)], tileSize: 256, maxzoom: 15, attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> © EOX (Copernicus Sentinel modificado) CC BY-NC-SA 4.0' },
        lc: { type: 'raster', tiles: ['https://services.terrascope.be/wmts/v2?layer=WORLDCOVER_2021_MAP&style=default&tilematrixset=EPSG:3857&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/png&TileMatrix=EPSG:3857:{z}&TileCol={x}&TileRow={y}'], tileSize: 256, maxzoom: 13, attribution: 'ESA WorldCover 2021 (CC BY 4.0)' },
        ref: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        vial: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 15, attribution: 'Terreno: Mapzen / AWS Terrain Tiles' },
        dem2: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14 }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#0c1b2b' } },
        { id: 'esri', type: 'raster', source: 'esri', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08, 'raster-fade-duration': 250 } },
        { id: 's2', type: 'raster', source: 's2', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 600 } },
        { id: 'hill', type: 'hillshade', source: 'dem2', layout: { visibility: 'none' }, paint: { 'hillshade-shadow-color': '#02070d', 'hillshade-highlight-color': '#cfe6c0', 'hillshade-accent-color': '#3a5a2a', 'hillshade-exaggeration': 0.7 } },
        { id: 'lc', type: 'raster', source: 'lc', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.7 } },
        { id: 'vial', type: 'raster', source: 'vial', paint: { 'raster-opacity': 0.75 } },
        { id: 'ref', type: 'raster', source: 'ref', paint: { 'raster-opacity': 0.95 } }
      ]
    },
    center: [-69.2, -22.2], zoom: 5.6, pitch: 50, bearing: -12, maxPitch: 85,
    attributionControl: { compact: true }
  });
  S.map = map;
  function s2url(y) { const l = y === 2016 ? 's2cloudless_3857' : `s2cloudless-${y}_3857`; return `https://tiles.maps.eox.at/wmts/1.0.0/${l}/default/g/{z}/{y}/{x}.jpg`; }
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

  let booted = false;
  const boot = async () => {
    if (booted) return; booted = true;
    map.setTerrain({ source: 'dem', exaggeration: 1.6 });
    try { map.setSky({ 'sky-color': '#0b3d6b', 'horizon-color': '#9cc9e6', 'fog-color': '#d6e7f1', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0] }); } catch (e) { }
    await loadData();
    addLayers();
    buildList();
    buildCharts();
    loadQuakes();
    snapOSM();
    if (window.SQMDrone) window.SQMDrone.init(map, S);
    const h = decodeURIComponent(location.hash.slice(1));
    if (h && S.faenas.find(f => f.id === h)) { $('#splash').classList.add('out'); select(S.faenas.find(f => f.id === h)); }
  };
  map.on('style.load', boot); map.on('load', boot);
  const poll = setInterval(() => { if (booted) clearInterval(poll); else if (map.isStyleLoaded()) { clearInterval(poll); boot(); } }, 400);

  /* ---------------- DATOS ---------------- */
  async function loadData() {
    const [f, a, p, r] = await Promise.all(['data/faenas.json', 'data/ambiente.json', 'data/produccion.json', 'data/fuentes.json'].map(u => getJSON(u).catch(() => null)));
    S.faenas = (f && f.faenas) || []; S.rutas = (f && f.rutas) || []; S.amb = a; S.prod = p; S.refs = r || {};
    $('#nfa').textContent = S.faenas.length;
    $('#refs').innerHTML = Object.values(S.refs).sort().map(t => `<p style="padding-left:18px;text-indent:-18px;margin:0 0 6px">${linkify(esc(t))}</p>`).join('');
    $('#lcleg').innerHTML = ((a && a.uso_suelo_leyenda) || []).map(l => `<span><i style="background:${l.c}"></i>${l.t}</span>`).join('');
  }
  const linkify = s => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');

  /* ---------------- AJUSTE DE POSICIONES A OSM ---------------- */
  async function snapOSM() {
    let fix = null;
    try { fix = await getJSON('data/ubicaciones.json'); if (!fix.items || !Object.keys(fix.items).length) fix = null; } catch (e) { }
    if (!fix) { try { const c = JSON.parse(localStorage.getItem('sqm3d-ubic') || 'null'); if (c && Date.now() - c.t < 7 * 864e5) fix = c; } catch (e) { } }
    if (!fix) {
      try {
        const q = '[out:json][timeout:40];(nwr["operator"~"SQM",i](-26,-71.5,-19.5,-67.5);nwr["name"~"SQM|Coya Sur|Nueva Victoria|Salar del Carmen|Pedro de Valdivia|Pampa Blanca|Patillos",i]["highway"!~"."](-26,-71.5,-19.5,-67.5););out center tags;';
        const j = await getJSON('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        fix = { t: Date.now(), items: matchOSM(j.elements || []) };
        try { localStorage.setItem('sqm3d-ubic', JSON.stringify(fix)); } catch (e) { }
      } catch (e) { return; }
    }
    let n = 0;
    S.faenas.forEach((f, i) => {
      const u = fix.items[f.id]; if (!u) return;
      if (hav(f.lat, f.lon, u.lat, u.lon) > 40) return;
      f.lat = u.lat; f.lon = u.lon; f.verif = u.name; n++;
      S.mk.faenas[i].setLngLat([f.lon, f.lat]);
    });
    if (!n) return;
    const feats = []; S.faenas.forEach(f => { const m = SQMModelos.build(f); f._labels = m.labels; feats.push(...m.fc.features); });
    map.getSource('modelos').setData(fc(feats));
    if (S.sel) { renderFicha(S.sel); subLabels(S.sel); }
    if (!fix.nota) toast(`✔ ${n} faenas ajustadas a su posición real en OpenStreetMap`);
  }
  function matchOSM(els) {
    const out = {}, ok = t => t && (t.landuse || t.man_made || t.industrial || t.building || t.place || t.historic || t.landuse === 'quarry' || t.harbour || t.operator);
    S.faenas.forEach(f => {
      const re = new RegExp(f.osm || '^$', 'i'); let best = null;
      els.forEach(e => {
        const t = e.tags || {}, c = e.center || (e.lat ? { lat: e.lat, lon: e.lon } : null); if (!c || !ok(t)) return;
        if (!re.test((t.name || '') + ' ' + (t.operator || ''))) return;
        const d = hav(f.lat, f.lon, c.lat, c.lon); if (d > 30) return;
        const score = d - (t.landuse === 'industrial' || t.man_made === 'works' ? 6 : 0) - (/sqm/i.test(t.operator || '') ? 4 : 0);
        if (!best || score < best.s) best = { s: score, lat: +c.lat.toFixed(5), lon: +c.lon.toFixed(5), name: t.name || t.operator || 'elemento OSM ' + e.id };
      });
      if (best) out[f.id] = best;
    });
    return out;
  }

  /* ---------------- CAPAS ---------------- */
  function addLayers() {
    const A = S.amb || {};
    // Áreas protegidas y humedales
    map.addSource('prot', { type: 'geojson', data: fc((A.areas_protegidas || []).map(p => ({ type: 'Feature', properties: p, geometry: { type: 'Polygon', coordinates: [circle(p.lon, p.lat, p.radio_km)] } }))) });
    map.addLayer({ id: 'protegidas', type: 'fill', source: 'prot', paint: { 'fill-color': '#2bd17e', 'fill-opacity': 0.22, 'fill-outline-color': '#2bd17e' } });
    map.addLayer({ id: 'protegidas-l', type: 'line', source: 'prot', paint: { 'line-color': '#5dff9f', 'line-width': 2, 'line-dasharray': [2, 1] } });
    // Zona saturada
    const sat = []; (A.zonas_saturadas || []).forEach(z => z.puntos.forEach(([lo, la]) => sat.push({ type: 'Feature', properties: z, geometry: { type: 'Polygon', coordinates: [circle(lo, la, z.radio_km)] } })));
    map.addSource('sat', { type: 'geojson', data: fc(sat) });
    map.addLayer({ id: 'saturada', type: 'fill', source: 'sat', paint: { 'fill-color': '#ff9f43', 'fill-opacity': 0.18 } });
    map.addLayer({ id: 'saturada-l', type: 'line', source: 'sat', paint: { 'line-color': '#ff9f43', 'line-width': 2 } });
    // Aluviones: quebradas
    const q = []; (A.aluviones || []).forEach(al => (al.quebradas || []).forEach(l => q.push({ type: 'Feature', properties: al, geometry: { type: 'LineString', coordinates: l } })));
    map.addSource('aluv', { type: 'geojson', data: fc(q) });
    map.addLayer({ id: 'aluviones', type: 'line', source: 'aluv', paint: { 'line-color': '#8b5a2b', 'line-width': 5, 'line-opacity': 0.9 } });
    // Rutas animadas
    map.addSource('rutas', { type: 'geojson', data: fc(S.rutas.map(r => ({ type: 'Feature', properties: { n: r.nombre, c: RUTA_C[r.tipo] || '#fff' }, geometry: { type: 'LineString', coordinates: r.coords } }))) });
    map.addLayer({ id: 'rutas', type: 'line', source: 'rutas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 4, 'line-opacity': 0.35 } });
    map.addLayer({ id: 'rutas-d', type: 'line', source: 'rutas', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 3, 'line-dasharray': [0, 4, 3] } });
    animarRutas();
    // Sismos
    map.addSource('sis', { type: 'geojson', data: fc([]) });
    map.addSource('sis3', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'sismos', type: 'circle', source: 'sis', paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 3, 3, 5, 8, 7, 18], 'circle-color': ['get', 'col'],
      'circle-opacity': 0.75, 'circle-stroke-color': '#000', 'circle-stroke-width': 0.6 } });
    map.addLayer({ id: 'sismos3d', type: 'fill-extrusion', source: 'sis3', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['get', 'col'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.75 } });
    // Maquetas 3D
    const feats = [];
    S.faenas.forEach(f => { const m = SQMModelos.build(f); f._labels = m.labels; feats.push(...m.fc.features); });
    map.addSource('modelos', { type: 'geojson', data: fc(feats) });
    map.addLayer({ id: 'modelos', type: 'fill-extrusion', source: 'modelos', minzoom: 9.5, layout: { visibility: 'none' }, paint: {
      'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'],
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 9.5, 0, 10.5, 0.95], 'fill-extrusion-vertical-gradient': true } });
    // OSM real
    map.addSource('osm', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'osm', type: 'fill-extrusion', source: 'osm', layout: { visibility: 'none' }, paint: {
      'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.85 } });

    // Popups
    const pop = new maplibregl.Popup({ closeButton: true, maxWidth: '300px' });
    map.on('click', 'sismos', e => { const p = e.features[0].properties; pop.setLngLat(e.lngLat).setHTML(`<b>M ${p.mag}</b> · ${esc(p.place)}<br>${new Date(+p.time).toLocaleString('es-CL', { timeZone: TZ })}<br>Profundidad: ${fmt.format(p.depth)} km<br><small>${esc(S.qsrc)}</small>`).addTo(map); });
    map.on('click', 'modelos', e => { const p = e.features[0].properties; if (!p.name) return; pop.setLngLat(e.lngLat).setHTML(`<b>${esc(p.name)}</b><br><small>Maqueta esquemática · altura ${p.h} m</small>`).addTo(map); });
    map.on('click', 'osm', e => { const p = e.features[0].properties; pop.setLngLat(e.lngLat).setHTML(`<b>${esc(p.n || 'Elemento OSM')}</b><br>${esc(p.k)}<br><small>© OpenStreetMap · ODbL</small>`).addTo(map); });
    map.on('click', 'protegidas', e => { const p = e.features[0].properties; pop.setLngLat(e.lngLat).setHTML(`<b>${esc(p.nombre)}</b><br>${esc(p.tipo)}<br><small>Área referencial (radio ${p.radio_km} km)</small>`).addTo(map); });
    map.on('click', 'saturada', e => { const p = e.features[0].properties; pop.setLngLat(e.lngLat).setHTML(`<b>${esc(p.nombre)}</b><br>${esc(p.decreto)}`).addTo(map); });
    map.on('click', 'rutas', e => { pop.setLngLat(e.lngLat).setHTML(`<b>${esc(e.features[0].properties.n)}</b>`).addTo(map); });
    ['sismos', 'modelos', 'osm', 'protegidas', 'rutas', 'saturada'].forEach(l => { map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = ''); });

    // Marcadores HTML
    S.mk.faenas = S.faenas.map(f => {
      const t = TIPO[f.tipo] || TIPO.planta, el = document.createElement('div');
      el.className = 'mk' + (f.foco ? ' foco' : ''); el.style.background = t.c; el.style.color = t.c;
      el.innerHTML = `<span>${t.i}</span><span class="lb">${esc(f.nombre.split(' (')[0])}${f.foco ? ' ★' : ''}</span>`;
      el.addEventListener('click', ev => { ev.stopPropagation(); select(f); });
      return new maplibregl.Marker({ element: el }).setLngLat([f.lon, f.lat]).addTo(map);
    });
    S.mk.volcanes = (A.volcanes || []).map(v => mkSimple(v.lon, v.lat, '🌋', `<b>Volcán ${esc(v.nombre)}</b><br>${fmt.format(v.elev)} m s. n. m.${v.nota ? '<br>' + esc(v.nota) : ''}<br><small>Ver ranking oficial en SERNAGEOMIN/RNVV</small>`));
    S.mk.hist = (A.sismos_historicos || []).map(s => mkSimple(s.lon, s.lat, '💥', `<b>${esc(s.nombre)}</b><br>${fdate(s.fecha + 'T12:00')} · Mw ${s.mw}<br>Profundidad ≈ ${s.prof} km`, 'none'));
    S.mk.aluv = (A.aluviones || []).map(a => mkSimple(a.lon, a.lat, '🌊', `<b>${esc(a.nombre)}</b> · ${fdate(a.fecha + 'T12:00')}<br>${esc(a.detalle)}`));
    S.mk.fotos = [];
    map.on('zoom', subVis);
    $('#stamp').innerHTML = `Base: Esri World Imagery · Terreno AWS Terrarium · ${S.faenas.length} faenas · actualizado ${fdate(Date.now())}`;
  }
  function mkSimple(lon, lat, ico, html, disp) {
    const el = document.createElement('div');
    el.style.cssText = 'font-size:22px;cursor:pointer;filter:drop-shadow(0 2px 4px #000);display:' + (disp || 'block');
    el.textContent = ico;
    return new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(html)).addTo(map);
  }
  const showMk = (arr, on) => (arr || []).forEach(m => m.getElement().style.display = on ? 'block' : 'none');

  let dashStep = 0;
  const DASH = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
  function animarRutas() {
    setInterval(() => { if (map.getLayer('rutas-d') && map.getLayoutProperty('rutas-d', 'visibility') !== 'none') { dashStep = (dashStep + 1) % DASH.length; map.setPaintProperty('rutas-d', 'line-dasharray', DASH[dashStep]); } }, 90);
  }

  /* ---------------- LISTA ---------------- */
  function buildList() {
    const q = ($('#q').value || '').toLowerCase();
    const arr = S.faenas.filter(f => !q || JSON.stringify([f.nombre, f.comuna, f.region, f.productos, f.linea]).toLowerCase().includes(q))
      .sort((a, b) => (b.foco ? 1 : 0) - (a.foco ? 1 : 0));
    $('#list').innerHTML = arr.map(f => { const t = TIPO[f.tipo] || TIPO.planta; return `<div class="fa ${S.sel === f ? 'sel' : ''}" data-id="${f.id}"><div class="dot" style="background:${t.c}22;border:1px solid ${t.c}">${t.i}</div><div><b>${esc(f.nombre)}${f.foco ? '<span class="tag">TERRENO</span>' : ''}</b><span>${esc(f.comuna)} · ${esc(f.productos.slice(0, 2).join(', '))}</span></div></div>`; }).join('') || '<p class="src">Sin resultados.</p>';
    $$('#list .fa').forEach(el => el.onclick = () => select(S.faenas.find(f => f.id === el.dataset.id)));
  }
  $('#q').addEventListener('input', buildList);

  /* ---------------- SELECCIÓN Y FICHA ---------------- */
  function select(f, opts) {
    if (!f) return; S.sel = f; buildList();
    history.replaceState(null, '', '#' + f.id);
    const z = f.tipo === 'salar' ? 12.4 : f.tipo === 'agua' ? 14.6 : 14.4;
    map.flyTo({ center: [f.lon, f.lat], zoom: z, pitch: 68, bearing: (opts && opts.bearing) || -25, duration: (opts && opts.dur) || 4200, essential: true, curve: 1.6 });
    renderFicha(f);
    subLabels(f);
    loadClima(f);
    loadCommons(f);
    if ($('[data-l=osm]').checked) loadOSM(f);
    if (window.SQMDrone) window.SQMDrone.setContext(f);
  }
  S.select = select;

  function subLabels(f) {
    S.sub.forEach(m => m.remove()); S.sub = [];
    (f._labels || []).forEach(l => { const el = document.createElement('div'); el.className = 'sublb'; el.textContent = l.text; S.sub.push(new maplibregl.Marker({ element: el }).setLngLat([l.lon, l.lat]).addTo(map)); });
    subVis();
  }
  function subVis() { const on = map.getZoom() >= 11.6 && $('[data-l=modelos]').checked; S.sub.forEach(m => m.getElement().style.display = on ? 'block' : 'none'); }

  function nearest(list, f, get) { let best = null, d = 1e9; (list || []).forEach(x => { const [lo, la] = get(x); const k = hav(f.lat, f.lon, la, lo); if (k < d) { d = k; best = x; } }); return best ? { x: best, d } : null; }

  function renderFicha(f) {
    const t = TIPO[f.tipo] || TIPO.planta, A = S.amb || {};
    const nv = nearest(A.volcanes, f, v => [v.lon, v.lat]);
    const np = nearest(A.areas_protegidas, f, v => [v.lon, v.lat]);
    const na = nearest(A.aluviones, f, v => [v.lon, v.lat]);
    const q50 = S.quakes.filter(q => hav(f.lat, f.lon, q.lat, q.lon) <= 50);
    const qmax = q50.reduce((m, q) => Math.max(m, q.mag), 0);
    const proceso = f.tipo === 'salar' || f.id === 'salar-del-carmen' ? 'salmuera' : 'caliche';
    $('#ficha').innerHTML = `
      <div class="hero"><button class="x" id="fx">✕</button>
        <div style="font-size:11px;letter-spacing:.14em;color:${t.c};font-weight:800;text-transform:uppercase">${t.i} ${t.t}</div>
        <h2>${esc(f.nombre)}</h2>
        <div class="sub">${esc(f.comuna)}, Región de ${esc(f.region)} · ${esc(f.linea)}</div>
        <div class="chips"><span class="chip">● ${esc(f.estado)}</span>${f.productos.map(p => `<span class="chip">${esc(p)}</span>`).join('')}</div>
      </div>
      <div class="kpis">${(f.kpis || []).map(k => `<div class="kpi"><small>${esc(k.k)}</small><b>${esc(k.v)}</b></div>`).join('')}</div>
      <div class="blk"><h4>Condiciones ahora</h4><div class="live" id="liveW"><div><b>…</b><small>Temp.</small></div><div><b>…</b><small>Viento</small></div><div><b>…</b><small>ET₀ hoy</small></div></div>
        <div class="live" style="margin-top:6px" id="liveA"><div><b>…</b><small>MP10 (CAMS)</small></div><div><b>…</b><small>MP2,5 (CAMS)</small></div><div><b>…</b><small>Humedad</small></div></div></div>
      <div class="blk"><h4>Descripción</h4><p>${esc(f.descripcion)}</p></div>
      <div class="blk"><h4>Proceso productivo</h4><ol>${f.proceso.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
        <div class="row" style="margin-top:8px;flex-wrap:wrap"><a class="btn pri" href="proceso.html#real-${f.id}">🛰 Sitio real 3D</a><a class="btn" href="proceso.html#${proceso}">Proceso 3D</a><button class="btn" id="fDron">Subir imágenes de dron aquí</button><button class="btn" id="fOsm">Huellas reales OSM</button></div></div>
      <div class="blk"><h4>Medio ambiente</h4><ul>${f.ambiente.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
      <div class="blk"><h4>Riesgo y amenazas (cálculo en vivo)</h4><ul>
        <li><b>${q50.length}</b> sismos M≥3 a ≤ 50 km en el último año${q50.length ? ` (máx. M ${qmax.toFixed(1)})` : ''}.</li>
        ${nv ? `<li>Volcán más cercano: <b>${esc(nv.x.nombre)}</b> a ${fmt.format(nv.d)} km.</li>` : ''}
        ${np ? `<li>Humedal / área protegida más cercana: <b>${esc(np.x.nombre)}</b> a ${fmt.format(np.d)} km.</li>` : ''}
        ${na ? `<li>Aluvión histórico más cercano: <b>${esc(na.x.nombre)} (${na.x.fecha.slice(0, 4)})</b> a ${fmt.format(na.d)} km.</li>` : ''}
      </ul></div>
      <div class="blk"><h4>Fotos de la zona · Wikimedia Commons</h4><div class="gal" id="gal"><p class="src">Buscando…</p></div></div>
      <div class="blk"><h4>Fuentes</h4>${(f.fuentes || []).map(k => S.refs[k] ? `<p class="src" style="padding-left:14px;text-indent:-14px;margin:0 0 5px">${linkify(esc(S.refs[k]))}</p>` : '').join('')}
        ${f.verif ? `<div class="warn" style="color:#7ab51d;border-color:rgba(122,181,29,.4);background:rgba(122,181,29,.08)">✔ Posición verificada: ${esc(f.verif)}</div>` : ''}<div class="warn">Ubicación ${esc(f.precision)}. La imagen satelital y el relieve son reales; las maquetas (capa opcional) son esquemáticas.</div></div>`;
    $('#right').classList.remove('off'); $('#tools').classList.remove('full'); $('#exag').classList.remove('full');
    $('#fx').onclick = closeFicha;
    $('#fDron').onclick = () => $('#openDrone').click();
    $('#fOsm').onclick = () => { const c = $('[data-l=osm]'); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } else loadOSM(f); };
  }
  function closeFicha() { $('#right').classList.add('off'); $('#tools').classList.add('full'); $('#exag').classList.add('full'); S.sel = null; buildList(); history.replaceState(null, '', location.pathname); }

  /* ---------------- CLIMA / EVAPORACIÓN / AIRE ---------------- */
  async function loadClima(f) {
    const base = `latitude=${f.lat}&longitude=${f.lon}&timezone=${encodeURIComponent(TZ)}`;
    try {
      const w = await getJSON(`https://api.open-meteo.com/v1/forecast?${base}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&daily=et0_fao_evapotranspiration,shortwave_radiation_sum,temperature_2m_max,wind_speed_10m_max,precipitation_sum&past_days=7&forecast_days=7`);
      if (S.sel !== f) return;
      const c = w.current, d = w.daily, today = d.time.indexOf(new Date().toLocaleDateString('en-CA', { timeZone: TZ }));
      const et = d.et0_fao_evapotranspiration, i = today >= 0 ? today : 7;
      const L = $('#liveW'); if (L) L.innerHTML = `<div><b>${fmt.format(c.temperature_2m)}°C</b><small>Temp.</small></div><div><b>${fmt.format(c.wind_speed_10m)} km/h</b><small>Viento ${dir(c.wind_direction_10m)}</small></div><div><b>${fmt.format(et[i])} mm</b><small>ET₀ hoy</small></div>`;
      const sum7 = et.slice(0, 7).reduce((a, b) => a + (b || 0), 0);
      $('#climaT').textContent = 'ET₀ · ' + f.nombre.split(' (')[0];
      $('#etBig').innerHTML = `${fmt.format(sum7)} <small>mm últimos 7 días</small>`;
      $('#climaS').innerHTML = `Evapotranspiración de referencia FAO-56 (Open-Meteo). Indicador del poder evaporante del clima: clave para pozas solares. Radiación hoy: ${fmt.format(d.shortwave_radiation_sum[i])} MJ/m².`;
      const ch = S.charts.clima; ch.data.labels = d.time.map(t => t.slice(5).split('-').reverse().join('/'));
      ch.data.datasets[0].data = et; ch.data.datasets[1].data = d.shortwave_radiation_sum; ch.data.datasets[2].data = d.wind_speed_10m_max;
      ch.data.datasets[0].backgroundColor = d.time.map((t, k) => k === i ? '#E8772A' : k < i ? '#21A9D8' : 'rgba(33,169,216,.45)');
      ch.update();
      const H = $('#liveA'); if (H) H.children[2].innerHTML = `<b>${c.relative_humidity_2m} %</b><small>Humedad</small>`;
    } catch (e) { const L = $('#liveW'); if (L) L.innerHTML = '<div class="src" style="grid-column:span 3">Clima no disponible (sin conexión a Open-Meteo).</div>'; }
    try {
      const a = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?${base}&current=pm10,pm2_5`);
      if (S.sel !== f) return;
      const H = $('#liveA'); if (!H) return;
      const col = v => v > 150 ? 'var(--rojo)' : v > 100 ? 'var(--naranjo)' : v > 50 ? 'var(--amarillo)' : 'var(--geo-naranjo)';
      H.children[0].innerHTML = `<b style="color:${col(a.current.pm10)}">${fmt.format(a.current.pm10)}</b><small>MP10 µg/m³ (CAMS)</small>`;
      H.children[1].innerHTML = `<b>${fmt.format(a.current.pm2_5)}</b><small>MP2,5 µg/m³ (CAMS)</small>`;
    } catch (e) { }
  }
  const dir = g => ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((g || 0) % 360) / 45) % 8];

  /* ---------------- WIKIMEDIA COMMONS ---------------- */
  async function commons(lat, lon, r, n) {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}%7C${lon}&ggsradius=${r}&ggslimit=${n}&ggsnamespace=6&prop=imageinfo|coordinates&iiprop=url|extmetadata&iiurlwidth=360&format=json&origin=*`;
    const j = await getJSON(u);
    return Object.values((j.query && j.query.pages) || {}).filter(p => p.imageinfo).map(p => {
      const ii = p.imageinfo[0], m = ii.extmetadata || {}, strip = s => (s || '').replace(/<[^>]+>/g, '').trim();
      return { t: p.title.replace('File:', ''), th: ii.thumburl, url: ii.descriptionurl, a: strip(m.Artist && m.Artist.value), l: strip(m.LicenseShortName && m.LicenseShortName.value), lat: p.coordinates && p.coordinates[0].lat, lon: p.coordinates && p.coordinates[0].lon };
    });
  }
  async function loadCommons(f) {
    try {
      const arr = await commons(f.lat, f.lon, 10000, 12);
      if (S.sel !== f) return;
      $('#gal').innerHTML = arr.length ? arr.map(p => `<a href="${p.url}" target="_blank" rel="noopener" title="${esc(p.t)} · ${esc(p.a)} · ${esc(p.l)}"><img loading="lazy" src="${p.th}" alt="${esc(p.t)}"></a>`).join('') + `<p class="src" style="grid-column:span 3">Imágenes de Wikimedia Commons con su licencia original (ver autor en cada enlace).</p>` : '<p class="src" style="grid-column:span 3">Sin fotos georreferenciadas a ≤ 10 km. ¡Sube las del curso en "Dron"!</p>';
    } catch (e) { const g = $('#gal'); if (g) g.innerHTML = '<p class="src">Commons no disponible.</p>'; }
  }
  async function fotosLayer(on) {
    showMk(S.mk.fotos, on); if (!on || S.mk.fotos.length) return;
    toast('Buscando fotos en Wikimedia Commons…');
    for (const f of S.faenas) {
      try {
        const arr = await commons(f.lat, f.lon, 10000, 10);
        arr.filter(p => p.lat).forEach(p => {
          const el = document.createElement('div'); el.className = 'dmk'; el.style.borderColor = '#ffd54a'; el.innerHTML = `<img src="${p.th}" alt="">`;
          S.mk.fotos.push(new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`<img src="${p.th}" style="width:100%;border-radius:8px"><br><b>${esc(p.t)}</b><br><small>${esc(p.a)} · ${esc(p.l)} · <a href="${p.url}" target="_blank" rel="noopener">Commons</a></small>`)).addTo(map));
        });
      } catch (e) { }
    }
    toast(`${S.mk.fotos.length} fotos georreferenciadas cargadas`);
  }

  /* ---------------- OSM (huellas reales) ---------------- */
  const OSM_STYLE = k => /building/.test(k) ? ['#22d3ee', 12] : /storage_tank|silo/.test(k) ? ['#c8f3ff', 18] : /tailings|landfill/.test(k) ? ['#a58b6f', 5] : /water|basin|reservoir|pond/.test(k) ? ['#3fb7ff', 1.5] : /quarry/.test(k) ? ['#8a6a4a', 0.8] : ['#ff9f43', 0.6];
  function osmToGeo(elems) {
    return elems.filter(e => e.type === 'way' && e.geometry && e.geometry.length > 3).map(e => {
      const ring = e.geometry.map(p => [p.lon, p.lat]); const a = ring[0], b = ring[ring.length - 1];
      if (a[0] !== b[0] || a[1] !== b[1]) return null;
      const t = e.tags || {}, k = Object.entries(t).filter(([x]) => /building|landuse|man_made|water|natural/.test(x)).map(([x, y]) => x + '=' + y).join(' ');
      let [color, h] = OSM_STYLE(k);
      if (t.height) h = parseFloat(t.height) || h; else if (t['building:levels']) h = (+t['building:levels'] || 3) * 3.5;
      return { type: 'Feature', properties: { color, h, k, n: t.name || '' }, geometry: { type: 'Polygon', coordinates: [ring] } };
    }).filter(Boolean);
  }
  async function loadOSM(f) {
    if (!S.osm) { try { S.osm = await getJSON('data/osm_faenas.geojson'); } catch (e) { S.osm = fc([]); } }
    let feats = S.osm.features.filter(x => !f || x.properties.faena === f.id);
    if (!f) { map.getSource('osm').setData(S.osm); toast(`${S.osm.features.length} elementos OSM (caché del repositorio)`); return; }
    if (!feats.length) {
      toast('Consultando OpenStreetMap (Overpass) en vivo…', 6000);
      const R = f.tipo === 'salar' ? 14000 : 7000, A = `(around:${R},${f.lat},${f.lon})`;
      const q = `[out:json][timeout:40];(way${A}["building"];way${A}["landuse"~"industrial|quarry|landfill"];way${A}["man_made"~"tailings_pond|storage_tank|silo|works|pier|wastewater_plant"];way${A}["water"];way${A}["natural"="water"];);out geom;`;
      try {
        const j = await getJSON('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        feats = osmToGeo(j.elements || []).map(x => (x.properties.faena = f.id, x));
        S.osm.features.push(...feats);
      } catch (e) { toast('Overpass no respondió; intenta de nuevo en unos segundos.'); return; }
    }
    map.getSource('osm').setData(fc(S.osm.features));
    toast(feats.length ? `${feats.length} huellas reales OSM en ${f.nombre.split(' (')[0]} (cian = edificios)` : 'OSM no tiene polígonos mapeados aquí: ¡oportunidad para mapear con el ortomosaico del curso!', 5000);
  }

  /* ---------------- SISMOS (cascada) ---------------- */
  async function loadQuakes() {
    let feats = [], src = '';
    try { const j = await getJSON('data/sismos.json'); if (j.features && j.features.length) { feats = j.features; src = `USGS vía repositorio (${fdate(j.metadata && j.metadata.generated || Date.now())})`; } } catch (e) { }
    if (!feats.length) {
      try {
        const st = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
        const j = await getJSON(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${st}&minmagnitude=3&minlatitude=-26&maxlatitude=-18&minlongitude=-72.5&maxlongitude=-66&orderby=time`);
        feats = j.features; src = 'USGS FDSN en vivo';
      } catch (e) { }
    }
    if (!feats.length) { feats = demoQuakes(); src = 'DEMO SINTÉTICA (sin conexión)'; }
    S.qsrc = src;
    S.quakes = feats.map(f => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], depth: f.geometry.coordinates[2], mag: +f.properties.mag, time: f.properties.time, place: f.properties.place || '' }));
    map.getSource('sis').setData(fc(S.quakes.map(q => ({ type: 'Feature', properties: { ...q, col: depthC(q.depth) }, geometry: { type: 'Point', coordinates: [q.lon, q.lat] } }))));
    map.getSource('sis3').setData(fc(S.quakes.filter(q => q.mag >= 3.5).map(q => ({ type: 'Feature', properties: { col: depthC(q.depth), h: (q.mag - 3) * 14000 }, geometry: { type: 'Polygon', coordinates: [circle(q.lon, q.lat, 1.2 + (q.mag - 3) * 0.9, 16)] } }))));
    const mx = S.quakes.reduce((a, q) => q.mag > a.mag ? q : a, { mag: 0 });
    $('#sisN').textContent = S.quakes.length;
    $('#sisS').innerHTML = `Mayor: <b>M ${mx.mag.toFixed(1)}</b> ${mx.time ? fdate(mx.time) : ''}<br>${esc(mx.place)}<br>Fuente: ${esc(src)}`;
    $('#dst').textContent = 'Sismos: ' + src;
    const ch = S.charts.sis; ch.data.datasets[0].data = S.quakes.map(q => ({ x: q.time, y: q.mag, d: q.depth }));
    ch.data.datasets[0].pointBackgroundColor = S.quakes.map(q => depthC(q.depth)); ch.update();
    if (S.sel) renderFicha(S.sel), loadClima(S.sel), loadCommons(S.sel);
  }
  function demoQuakes() {
    const out = []; let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 220; i++) { const lat = -25.5 + rnd() * 7, lon = -71.5 + rnd() * 4, d = 10 + (lon + 71.5) * 45 + rnd() * 30; out.push({ geometry: { coordinates: [lon, lat, d] }, properties: { mag: +(3 + (-Math.log(1 - rnd() * 0.99)) * 0.45).toFixed(1), time: Date.now() - rnd() * 365 * 864e5, place: 'DEMO sintético' } }); }
    return out;
  }

  /* ---------------- GRÁFICOS ---------------- */
  function buildCharts() {
    Chart.defaults.color = '#8fa6bf'; Chart.defaults.font.family = "'Segoe UI',system-ui"; Chart.defaults.font.size = 10.5;
    const grid = { color: 'rgba(255,255,255,.06)' }, P = S.prod || {};
    const li = P.litio_kt_lce || { anios: [], valores: [] };
    S.charts.prod = new Chart($('#cProd'), { type: 'bar', data: { labels: li.anios, datasets: [{ data: li.valores, backgroundColor: ['#b4d24a', '#e6dc3a', 'rgba(230,220,58,.35)'], borderColor: '#e6dc3a', borderWidth: 1, borderRadius: 6 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid, beginAtZero: true }, x: { grid: { display: false } } } } });
    const ing = P.ingresos_2025_musd || {};
    S.charts.ing = new Chart($('#cIng'), { type: 'doughnut', data: { labels: Object.keys(ing), datasets: [{ data: Object.values(ing), backgroundColor: ['#e6dc3a', '#9b6bff'], borderColor: '#071a30', borderWidth: 3 }] }, options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 10 } } } } });
    S.charts.clima = new Chart($('#cClima'), { data: { labels: [], datasets: [
      { type: 'bar', label: 'ET₀ (mm/día)', data: [], borderRadius: 4, yAxisID: 'y' },
      { type: 'line', label: 'Radiación (MJ/m²)', data: [], borderColor: '#ffd54a', pointRadius: 2, tension: 0.35, yAxisID: 'y1' },
      { type: 'line', label: 'Viento máx (km/h)', data: [], borderColor: '#4fb0ff', borderDash: [4, 3], pointRadius: 0, tension: 0.35, yAxisID: 'y1' }] },
      options: { maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10 } } }, scales: { y: { grid, beginAtZero: true, title: { display: true, text: 'mm' } }, y1: { position: 'right', grid: { display: false } }, x: { grid: { display: false } } } } });
    S.charts.sis = new Chart($('#cSis'), { type: 'scatter', data: { datasets: [{ data: [], pointRadius: c => { const v = c.raw && c.raw.y; return v ? Math.max(1.5, (v - 2.6) * 2.4) : 2; } }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `M ${c.raw.y} · ${fdate(c.raw.x)} · ${Math.round(c.raw.d)} km` } } },
        scales: { x: { type: 'linear', grid, ticks: { callback: v => new Date(v).toLocaleDateString('es-CL', { month: 'short', year: '2-digit', timeZone: TZ }), maxTicksLimit: 8 } }, y: { grid, title: { display: true, text: 'Magnitud' } } } } });
  }

  /* ---------------- CONTROLES ---------------- */
  $$('#dock .dt button').forEach(b => b.onclick = () => {
    $$('#dock .dt button').forEach(x => x.classList.toggle('on', x === b));
    ['prod', 'clima', 'sis'].forEach(k => $('#d-' + k).style.display = k === b.dataset.d ? 'grid' : 'none');
    if (b.dataset.d === 'clima' && !S.sel) toast('Selecciona una faena para ver su clima y evaporación');
  });
  $$('input[name=base]').forEach(r => r.onchange = () => {
    const v = $('input[name=base]:checked').value;
    map.setLayoutProperty('esri', 'visibility', v === 'esri' ? 'visible' : 'none');
    map.setLayoutProperty('s2', 'visibility', v === 's2' ? 'visible' : 'none');
    map.setLayoutProperty('hill', 'visibility', v === 'topo' ? 'visible' : 'none');
    $('#s2box').style.display = v === 's2' ? 'block' : 'none';
  });
  $('#s2y').oninput = e => {
    const y = S2Y[+e.target.value]; $('#s2lab').textContent = y; const src = map.getSource('s2');
    if (src && src.setTiles) src.setTiles([s2url(y)]);
    else { const vis = map.getLayoutProperty('s2', 'visibility'); map.removeLayer('s2'); map.removeSource('s2'); map.addSource('s2', { type: 'raster', tiles: [s2url(y)], tileSize: 256, maxzoom: 15 }); map.addLayer({ id: 's2', type: 'raster', source: 's2', layout: { visibility: vis } }, 'hill'); }
  };
  let s2t = null;
  $('#s2play').onclick = e => {
    if (s2t) { clearInterval(s2t); s2t = null; e.target.textContent = '▶ Animar cambio de pozas'; return; }
    e.target.textContent = '■ Detener'; let i = 0;
    s2t = setInterval(() => { $('#s2y').value = i; $('#s2y').oninput({ target: $('#s2y') }); i = (i + 1) % S2Y.length; }, 2200);
  };
  $$('#layers .sw').forEach(c => c.onchange = () => {
    const l = c.dataset.l, on = c.checked, vis = on ? 'visible' : 'none';
    const set = ids => ids.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', vis));
    if (l === 'modelos') { set(['modelos']); subVis(); }
    else if (l === 'rutas') set(['rutas', 'rutas-d']);
    else if (l === 'etiquetas') set(['ref', 'vial']);
    else if (l === 'sismos') set(['sismos']);
    else if (l === 'sismos3d') { set(['sismos3d']); if (on) { map.easeTo({ zoom: Math.min(map.getZoom(), 6.4), pitch: 70, duration: 2000 }); toast('Columnas: altura ∝ magnitud, color = profundidad'); } }
    else if (l === 'hist') showMk(S.mk.hist, on);
    else if (l === 'volcanes') showMk(S.mk.volcanes, on);
    else if (l === 'aluviones') { set(['aluviones']); showMk(S.mk.aluv, on); }
    else if (l === 'protegidas') set(['protegidas', 'protegidas-l']);
    else if (l === 'saturada') set(['saturada', 'saturada-l']);
    else if (l === 'landcover') { set(['lc']); $('#lcleg').style.display = on ? 'flex' : 'none'; }
    else if (l === 'osm') { set(['osm']); if (on) loadOSM(S.sel); }
    else if (l === 'fotos') fotosLayer(on);
    else if (l === 'dron' && window.SQMDrone) window.SQMDrone.setVisible(on);
  });
  $('#ex').oninput = e => { const v = +e.target.value; $('#exv').textContent = v.toFixed(1) + '×'; map.setTerrain(v > 0 ? { source: 'dem', exaggeration: v } : null); };
  $('#b3d').onclick = e => {
    const on = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on); e.currentTarget.textContent = on ? '3D' : '2D';
    map.setTerrain(on ? { source: 'dem', exaggeration: +$('#ex').value || 1.6 } : null); map.easeTo({ pitch: on ? 60 : 0, bearing: on ? map.getBearing() : 0, duration: 1200 });
  };
  $('#bHome').onclick = () => map.flyTo({ center: [-69.2, -22.2], zoom: 6.2, pitch: 50, bearing: -12, duration: 3000 });
  $('#bFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  $('#bShot').onclick = () => { map.once('render', () => { const a = document.createElement('a'); a.download = `sqm3d_${S.sel ? S.sel.id : 'chile'}_${Date.now()}.png`; a.href = map.getCanvas().toDataURL('image/png'); a.click(); }); map.triggerRepaint(); toast('Captura descargada'); };
  $('#bRot').onclick = e => { S.rot = !S.rot; e.currentTarget.classList.toggle('on', S.rot); if (S.rot) rotar(); };
  function rotar() { if (!S.rot) return; if (!map.isMoving()) map.setBearing(map.getBearing() + 0.12); requestAnimationFrame(rotar); }
  map.on('mousedown', () => { if (S.rot) { S.rot = false; $('#bRot').classList.remove('on'); } });

  // Recorrido cinematográfico
  $('#tour').onclick = async e => {
    if (S.tour) { S.tour = false; e.target.textContent = '▶ Recorrido'; return; }
    S.tour = true; e.target.textContent = '■ Detener';
    const order = ['nueva-victoria', 'patillos', 'maria-elena', 'coya-sur', 'pedro-de-valdivia', 'tocopilla', 'salar-atacama', 'salar-del-carmen'];
    for (let k = 0; k < order.length && S.tour; k++) {
      const f = S.faenas.find(x => x.id === order[k]); if (!f) continue;
      select(f, { dur: 6500, bearing: -40 + k * 25 });
      await new Promise(r => setTimeout(r, 7000));
      if (!S.tour) break;
      map.easeTo({ bearing: map.getBearing() + 70, duration: 5000, easing: t => t });
      await new Promise(r => setTimeout(r, 5200));
    }
    S.tour = false; e.target.textContent = '▶ Recorrido';
  };

  // Modales
  $('#openSrc').onclick = () => $('#mSrc').classList.add('on');
  $('#openDrone').onclick = () => $('#mDrone').classList.add('on');
  $$('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('on'));
  $$('.modal').forEach(m => m.onclick = e => { if (e.target === m) m.classList.remove('on'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal').forEach(m => m.classList.remove('on')); });

  // Splash
  $('#enter').onclick = () => {
    $('#splash').classList.add('out');
    const cs = S.faenas.find(f => f.id === 'coya-sur');
    if (cs && !S.sel) setTimeout(() => select(cs, { dur: 7000, bearing: -35 }), 600);
  };
  $('#tools').classList.add('full'); $('#exag').classList.add('full');
})();
