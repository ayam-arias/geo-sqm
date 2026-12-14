/* =====================================================================
   SQM 3D · Laboratorio 3D de procesos (Three.js)
   1) Salmuera → pozas de evaporación solar → concentrado de litio
   2) Caliche → pila de lixiviación → yodo prilado y sales de nitrato
   Modelo didáctico. GeoIAN · Ian Arias · licencia MIT
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = s => document.querySelector(s);
const cv = $('#c3');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 3000);
const ctl = new OrbitControls(cam, cv);
ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.47; ctl.minDistance = 15; ctl.maxDistance = 400;
ctl.autoRotate = true; ctl.autoRotateSpeed = 0.35;
cv.addEventListener('pointerdown', () => ctl.autoRotate = false);

let scene, upd = () => { }, labs = [], p = 0, playing = true, mode = '';
const fmt = n => n.toLocaleString('es-CL', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.05 }, o || {}));

function tex(c1, c2, n, rep) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = c1; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? c2 : c1; g.globalAlpha = Math.random() * 0.35; const r = Math.random() * 6 + 1; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function base(skyTop, skyBot, groundA, groundB) {
  scene = new THREE.Scene();
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, skyTop); gr.addColorStop(1, skyBot); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(c); scene.fog = new THREE.Fog(skyBot, 160, 520);
  const hemi = new THREE.HemisphereLight('#cfe8ff', '#8a6d4a', 0.75); scene.add(hemi); scene.userData.hemi = hemi;
  // estrellas (visibles de noche)
  const sg = new THREE.BufferGeometry(), sp = new Float32Array(1500 * 3);
  for (let i = 0; i < 1500; i++) { const u = Math.random() * 2 * Math.PI, v = Math.random() * 0.45 * Math.PI, r = 900; sp[i * 3] = r * Math.cos(u) * Math.cos(v); sp[i * 3 + 1] = r * Math.sin(v) + 20; sp[i * 3 + 2] = r * Math.sin(u) * Math.cos(v); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
  stars.visible = false; scene.add(stars); scene.userData.stars = stars;
  const sun = new THREE.DirectionalLight('#fff3dc', 2.4); sun.position.set(80, 120, 40); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, far: 500 });
  scene.add(sun); scene.userData.sun = sun;
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M('#ffffff', { map: tex(groundA, groundB, 2600, 40) }));
  gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; scene.add(gnd);
  // cordillera de fondo
  for (let i = 0; i < 16; i++) {
    const h = 30 + Math.random() * 60, m = new THREE.Mesh(new THREE.ConeGeometry(40 + Math.random() * 40, h, 6), M(i % 3 ? '#9a7b5e' : '#7d6650', { flatShading: true }));
    const a = -0.9 + i / 15 * 1.8; m.position.set(Math.sin(a) * 360, h / 2 - 2, -Math.cos(a) * 360); scene.add(m);
    if (h > 70) { const cap = new THREE.Mesh(new THREE.ConeGeometry(14, 14, 6), M('#f4f6f8', { flatShading: true })); cap.position.set(m.position.x, h - 9, m.position.z); scene.add(cap); }
  }
}
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
function cyl(r, h, mat, x, y, z, n) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n || 20), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; scene.add(m); return m; }
function label(text, v) { const el = document.createElement('div'); el.className = 'lab3'; el.textContent = text; $('#labels').appendChild(el); labs.push({ el, v }); return el; }
function drawLabels() {
  const w = innerWidth, h = innerHeight;
  labs.forEach(l => { const v = l.v.clone().project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; l.el.style.display = vis ? 'block' : 'none'; l.el.style.left = (v.x * 0.5 + 0.5) * w + 'px'; l.el.style.top = (-v.y * 0.5 + 0.5) * h + 'px'; });
}
function truck(color) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 2.4), M(color)); a.position.y = 1.6;
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 2.4), M('#e8eef3')); b.position.set(3.2, 1.5, 0);
  g.add(a, b); [-1.6, 1.6, 3.3].forEach(x => [-1.1, 1.1].forEach(z => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), M('#1a1a1a')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); }));
  g.traverse(o => o.castShadow = true); scene.add(g); return g;
}
function particles(n, color, size) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(pts); return pts;
}
function dispose() {
  if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  labs.forEach(l => l.el.remove()); labs = [];
}

/* ==================== 1) SALMUERA → LITIO ==================== */
const ETAPAS = [
  ['Halita', 'NaCl', '#1f6fd1'], ['Halita', 'NaCl', '#2a8fdc'], ['Silvinita', 'KCl + NaCl', '#22aacd'], ['Silvinita', 'KCl + NaCl', '#21bdb8'],
  ['Carnalita', 'KCl·MgCl₂·6H₂O', '#2cc39a'], ['Carnalita', 'KCl·MgCl₂·6H₂O', '#5ac57d'], ['Bischofita', 'MgCl₂·6H₂O', '#8acb5f'],
  ['Carnalita de litio', 'LiCl·MgCl₂·7H₂O', '#b4d24a'], ['Concentrado', 'LiCl ≈ 4 %', '#d8d83c'], ['Concentrado', 'LiCl ≈ 6 % Li', '#f2e14a']];
function salmuera() {
  base('#1d5d9b', '#cfe3f0', '#ece6da', '#d8cfbf');
  const N = ETAPAS.length, W = 16, D = 11, ponds = [];
  const berm = M('#f1ebdf'), floor = M('#e3dccd');
  for (let i = 0; i < N; i++) {
    const row = i < 5 ? 0 : 1, col = row === 0 ? i : 9 - i;
    const x = -42 + col * (W + 3), z = row === 0 ? 8 : -8, y = (N - i) * 0.12;
    box(W, 0.2, D, floor, x, y, z);
    box(W, 1.1, 0.8, berm, x, y, z - D / 2); box(W, 1.1, 0.8, berm, x, y, z + D / 2);
    box(0.8, 1.1, D, berm, x - W / 2, y, z); box(0.8, 1.1, D, berm, x + W / 2, y, z);
    const sg = new THREE.BoxGeometry(W - 1, 1, D - 1); sg.translate(0, 0.5, 0);
    const salt = new THREE.Mesh(sg, M(new THREE.Color(ETAPAS[i][2]).lerp(new THREE.Color('#ffffff'), 0.75), { roughness: 1 }));
    salt.position.set(x, y + 0.2, z); salt.scale.y = 0.001; salt.receiveShadow = true; scene.add(salt);
    const lg = new THREE.BoxGeometry(W - 1, 1, D - 1); lg.translate(0, 0.5, 0);
    const liq = new THREE.Mesh(lg, new THREE.MeshPhysicalMaterial({ color: ETAPAS[i][2], transparent: true, opacity: 0.82, roughness: 0.08, metalness: 0.1, clearcoat: 1 }));
    liq.position.set(x, y + 0.2, z); liq.scale.y = 0.001; scene.add(liq);
    ponds.push({ x, y, z, salt, liq });
    label(`${i + 1}. ${ETAPAS[i][0]}`, new THREE.Vector3(x, y + 3.2, z));
  }
  // pozos de bombeo
  const lights = [];
  for (let k = 0; k < 6; k++) {
    const x = -70 + (k % 3) * 8, z = -20 + Math.floor(k / 3) * 14;
    cyl(0.6, 4, M('#7ab51d', { metalness: 0.5, roughness: 0.4 }), x, 0, z);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff4d5e' })); l.position.set(x, 4.4, z); scene.add(l); lights.push(l);
  }
  box(26, 0.5, 0.8, M('#40576f'), -57, 0.3, 8);
  label('Pozos de salmuera (≈ 1.800 mg/L Li)', new THREE.Vector3(-62, 7, -13));
  // planta y camino
  box(10, 6, 7, M('#b9c3cf'), 62, 0, -8); cyl(1.4, 14, M('#dfe5ea'), 69, 0, -6);
  label('Carguío de concentrado', new THREE.Vector3(62, 9, -8));
  box(120, 0.08, 4, M('#6b6257'), 120, 0, -8);
  const tk = truck('#f2e14a'); tk.position.set(66, 0, -8);
  label('→ Planta Salar del Carmen (Antofagasta)', new THREE.Vector3(105, 5, -8));
  // vapor
  const vap = particles(900, '#ffffff', 0.5), vp = vap.geometry.attributes.position.array, vs = new Float32Array(900);
  for (let i = 0; i < 900; i++) { vp[i * 3 + 1] = -99; vs[i] = Math.random(); }
  cam.position.set(-30, 72, 100); ctl.target.set(-22, 0, 0);

  upd = (time, dt) => {
    const stages = $('#stages');
    const meses = p * 18, front = p * N;
    ponds.forEach((o, i) => {
      const fill = clamp(front - i, 0, 1), salt = clamp(front - i - 0.25, 0, 1.6);
      o.salt.scale.y = Math.max(0.001, salt * 0.35 * (i < 2 ? 1.4 : i < 7 ? 1 : 0.5));
      o.liq.visible = fill > 0.01; o.liq.scale.y = Math.max(0.001, fill * (0.75 - i * 0.03)); o.liq.position.y = o.y + 0.2 + o.salt.scale.y;
    });
    lights.forEach((l, k) => l.material.color.set(Math.sin(time * 4 + k) > 0 ? '#ff4d5e' : '#40121a'));
    const act = Math.min(N - 1, Math.floor(front));
    for (let i = 0; i < 900; i++) {
      vs[i] += dt * 0.25; if (vs[i] > 1) { vs[i] = 0; const pi = Math.floor(Math.random() * (act + 1)), o = ponds[pi]; if (front > 0.05) { vp[i * 3] = o.x + (Math.random() - 0.5) * 14; vp[i * 3 + 2] = o.z + (Math.random() - 0.5) * 9; } else vp[i * 3 + 1] = -99; }
      vp[i * 3 + 1] = front > 0.05 ? ponds[0].y + 1.3 + vs[i] * 9 : -99;
    }
    vap.geometry.attributes.position.needsUpdate = true; vap.material.opacity = 0.25 + 0.4 * Math.max(0, Math.sin(time * 0.3));
    if (front >= N - 0.2) { tk.position.x += dt * 14; if (tk.position.x > 175) tk.position.x = 66; }
    const li = 0.2 * Math.pow(30, clamp(front, 0, N - 1) / (N - 1));
    $('#tlab').textContent = `Mes ${fmt(meses)} de ≈ 18`;
    $('#liv').textContent = fmt(li) + ' %'; $('#lim').style.width = (li / 6 * 100) + '%';
    $('#now').innerHTML = front < 0.02 ? 'La salmuera se bombea desde el núcleo del salar hacia la primera poza.' :
      `El frente de salmuera está en la poza <b>${act + 1}</b>: precipita <b>${ETAPAS[act][0]}</b> (${ETAPAS[act][1]}). El agua se evapora con la radiación del desierto y la salmuera remanente avanza por gravedad/bombeo a la siguiente poza.`;
    [...stages.children].forEach((el, i) => el.classList.toggle('on', i === act && front > 0.02));
  };
  $('#info').innerHTML = `<h2>Pozas de evaporación solar</h2>
    <p class="src">La salmuera del Salar de Atacama (~1.800 mg/L de litio) circula por una secuencia de pozas. El sol evapora el agua y precipitan sales en orden de solubilidad. En ~18 meses el litio pasa de ≈ 0,2 % a ≈ 6 % (Torres et al., 2024).</p>
    <div class="row" style="justify-content:space-between;font-size:12px"><span>Litio en la salmuera</span><b id="liv" style="color:var(--litio)">0,2 %</b></div>
    <div class="meter"><b id="lim"></b></div>
    <p id="now" style="font-size:12.5px;line-height:1.5;min-height:58px"></p>
    <div id="stages">${ETAPAS.map((e, i) => `<div class="stage"><i style="background:${e[2]}"></i><b>${i + 1}.</b> ${e[0]} <span class="src" style="margin-left:auto">${e[1]}</span></div>`).join('')}</div>
    <p class="src">Sales de halita: descarte. Silvinita y carnalita: materia prima de cloruro de potasio. Concentrado final: en camión a la Planta Salar del Carmen para carbonato e hidróxido de litio.</p>`;
}

/* ==================== 2) CALICHE → YODO ==================== */
function caliche() {
  base('#2a6aa8', '#e6d6bd', '#c8a777', '#a9875a');
  const SC = 0.1, Wd = 90 * SC, Wt = 60 * SC, L = 450 * SC, Hh = 8 * SC * 3; // 1 u = 10 m · altura exagerada ×3
  // mina
  const mine = new THREE.Mesh(new THREE.CircleGeometry(30, 40), M('#6b5440')); mine.rotation.x = -Math.PI / 2; mine.position.set(-70, 0.05, -10); mine.receiveShadow = true; scene.add(mine);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(8 + i * 5.5, 10 + i * 5.5, 40), M(i % 2 ? '#7a6048' : '#5d4734', { side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(-70, 0.1 + i * 0.05, -10); scene.add(r); }
  const holes = []; for (let i = 0; i < 24; i++) { const h = cyl(0.35, 0.2, M('#2b2018'), -78 + (i % 6) * 3.2, 0.05, -18 + Math.floor(i / 6) * 3.2, 8); holes.push(h); }
  label('Mina de caliche · tronadura', new THREE.Vector3(-70, 5, -10));
  // pilas: nueva (en riego), agotada y en armado
  const liner = new THREE.Mesh(new THREE.PlaneGeometry(Wd + 3, L + 3), M('#151515', { roughness: 0.4 })); liner.rotation.x = -Math.PI / 2; liner.position.set(0, 0.06, 0); scene.add(liner);
  const NL = 10, layers = [], dry = new THREE.Color('#dcbc84'), wet = new THREE.Color('#8a6440'), done = new THREE.Color('#bdb4a6');
  for (let k = 0; k < NL; k++) {
    const y0 = k / NL * Hh, y1 = (k + 1) / NL * Hh, w0 = Wd - (Wd - Wt) * k / NL, w1 = Wd - (Wd - Wt) * (k + 1) / NL;
    const sh = new THREE.Shape([new THREE.Vector2(-w0 / 2, 0), new THREE.Vector2(w0 / 2, 0), new THREE.Vector2(w1 / 2, y1 - y0), new THREE.Vector2(-w1 / 2, y1 - y0)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: L - k * 0.4, bevelEnabled: false }); g.translate(0, 0, -(L - k * 0.4) / 2);
    const m = new THREE.Mesh(g, M(dry.clone(), { flatShading: true })); m.position.y = y0 + 0.07; m.castShadow = m.receiveShadow = true; scene.add(m); layers.push(m);
  }
  label('Pila de lixiviación 90 × 450 m · 6–10 m (altura ×3)', new THREE.Vector3(0, Hh + 4, -L / 2 + 6));
  label('Base de polietileno', new THREE.Vector3(Wd / 2 + 2, 0.5, L / 2 - 4));
  const old = box(Wd, Hh * 0.9, L * 0.8, M('#bdb4a6', { flatShading: true }), -16, 0, 4); label('Pila agotada (ripio)', new THREE.Vector3(-16, Hh + 2, 4));
  const nw = box(Wd, Hh * 0.35, L * 0.4, M('#e2c58f', { flatShading: true }), 16, 0, -10); label('Pila en armado', new THREE.Vector3(16, Hh, -10));
  // goteros
  for (let k = 0; k < 5; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, L - 6, 6), M('#1d1d1d')); d.rotation.x = Math.PI / 2; d.position.set(-Wt / 2 + 0.6 + k * (Wt - 1.2) / 4, Hh + 0.2, 0); scene.add(d); }
  const drops = particles(1500, '#7fd3ff', 0.22), dp = drops.geometry.attributes.position.array;
  for (let i = 0; i < 1500; i++) { dp[i * 3] = -Wt / 2 + Math.random() * Wt; dp[i * 3 + 1] = Hh + Math.random() * 2; dp[i * 3 + 2] = (Math.random() - 0.5) * (L - 6); }
  // canaleta, pozas y planta
  box(1, 0.3, L, M('#3d5c7a', { metalness: 0.3 }), Wd / 2 + 1.5, 0, 0);
  const flow = particles(300, '#d6a23c', 0.5), fp = flow.geometry.attributes.position.array;
  for (let i = 0; i < 300; i++) { fp[i * 3] = Wd / 2 + 1.5; fp[i * 3 + 1] = 0.5; fp[i * 3 + 2] = (Math.random() - 0.5) * L; }
  const pondI = box(14, 0.8, 10, new THREE.MeshPhysicalMaterial({ color: '#d6a23c', transparent: true, opacity: 0.88, roughness: 0.1, clearcoat: 1 }), 24, 0, 18);
  const pondN = box(18, 0.8, 12, new THREE.MeshPhysicalMaterial({ color: '#b8cf74', transparent: true, opacity: 0.88, roughness: 0.1, clearcoat: 1 }), 26, 0, -6);
  [[24, 18, 14, 10], [26, -6, 18, 12]].forEach(([x, z, w, d]) => { const b = M('#efe6d3'); box(w + 1.6, 1.1, 0.8, b, x, 0, z - d / 2 - 0.4); box(w + 1.6, 1.1, 0.8, b, x, 0, z + d / 2 + 0.4); box(0.8, 1.1, d, b, x - w / 2 - 0.4, 0, z); box(0.8, 1.1, d, b, x + w / 2 + 0.4, 0, z); });
  label('Solución de yoduro', new THREE.Vector3(24, 3, 18)); label('Pozas de sales de nitrato → Coya Sur', new THREE.Vector3(26, 3, -6));
  box(12, 7, 8, M('#b9c3cf'), 46, 0, 18); box(8, 10, 6, M('#8e9aa8'), 54, 0, 22);
  const tower = cyl(1.3, 22, M('#dfe5ea', { metalness: 0.3 }), 50, 0, 12);
  label('Planta de yodo · prilado', new THREE.Vector3(50, 24, 14));
  const drums = []; for (let i = 0; i < 30; i++) { const d = cyl(0.55, 1.1, M('#9b6bff', { metalness: 0.3 }), 60 + (i % 6) * 1.3, Math.floor(i / 18) * 1.15, 12 + Math.floor((i % 18) / 6) * 1.3, 14); d.visible = false; drums.push(d); }
  label('Yodo prilado', new THREE.Vector3(63, 4, 14));
  const tk = truck('#c9a46a'); tk.position.set(-50, 0, -10);
  cam.position.set(50, 58, 78); ctl.target.set(-8, 0, 0);

  const FASES = [[0, 'Tronadura y carguío de caliche; armado de la pila sobre base de polietileno (6–10 m de altura).'],
    [0.12, 'Riego con agua y "agua feble ácida": la solución percola y disuelve yodatos y nitratos del caliche.'],
    [0.55, 'La solución rica en yoduro se colecta en la canaleta y va a planta: filtrado, pulpa de yodo, fusión, refinado y prilado.'],
    [0.88, 'Pila agotada (ripio). Las soluciones de nitrato van a pozas solares; sus sales se envían a Coya Sur.']];
  upd = (time, dt) => {
    const front = clamp((p - 0.1) / 0.55, 0, 1), leach = clamp((p - 0.7) / 0.3, 0, 1);
    layers.forEach((m, k) => { const depth = 1 - (k + 0.5) / NL; const w = clamp((front - depth) * 4, 0, 1); m.material.color.copy(dry).lerp(wet, w).lerp(done, leach * w); });
    const irr = p > 0.1 && p < 0.9;
    for (let i = 0; i < 1500; i++) { dp[i * 3 + 1] -= dt * 2.5; if (dp[i * 3 + 1] < Hh) dp[i * 3 + 1] = irr ? Hh + 2 : -50; }
    drops.geometry.attributes.position.needsUpdate = true;
    const sol = p > 0.25;
    for (let i = 0; i < 300; i++) { fp[i * 3 + 2] += dt * 8; if (fp[i * 3 + 2] > L / 2) fp[i * 3 + 2] = -L / 2; fp[i * 3 + 1] = sol ? 0.5 : -50; }
    flow.geometry.attributes.position.needsUpdate = true;
    const ext = 1 - Math.exp(-4 * clamp((p - 0.15) / 0.85, 0, 1));
    pondI.scale.y = 0.2 + 0.8 * clamp(ext * 1.4, 0, 1); pondN.scale.y = 0.2 + 0.8 * clamp((p - 0.4) * 2, 0, 1);
    drums.forEach((d, i) => d.visible = i < Math.floor(ext * drums.length));
    holes.forEach((h, i) => h.scale.y = p < 0.1 ? 1 + 6 * Math.max(0, Math.sin(time * 6 + i)) : 1);
    tk.position.x = -50 + ((time * 6) % 40); tk.visible = p < 0.15;
    tower.material.emissive = new THREE.Color(p > 0.55 ? '#2a1a4a' : '#000000');
    $('#tlab').textContent = `Ciclo ${Math.round(p * 100)} %`;
    $('#iv').textContent = Math.round(ext * 100) + ' %'; $('#im').style.width = ext * 100 + '%';
    const f = [...FASES].reverse().find(x => p >= x[0]); $('#now').textContent = f[1];
    [...$('#stages').children].forEach((el, i) => el.classList.toggle('on', FASES[i] === f));
  };
  $('#info').innerHTML = `<h2>Caliche: lixiviación en pilas</h2>
    <p class="src">El caliche de la pampa (Nueva Victoria, María Elena, Pampa Blanca) se trona, se apila sobre polietileno en pilas de 90 m × 400–500 m × 6–10 m y se riega. La solución arrastra yodo y nitratos (SQM, s. f.; SMA, 2013).</p>
    <div class="row" style="justify-content:space-between;font-size:12px"><span>Yodo recuperado (curva ilustrativa)</span><b id="iv" style="color:var(--yodo)">0 %</b></div>
    <div class="meter"><b id="im" style="background:linear-gradient(90deg,#d6a23c,#9b6bff)"></b></div>
    <p id="now" style="font-size:12.5px;line-height:1.5;min-height:58px"></p>
    <div id="stages">${FASES.map((f, i) => `<div class="stage"><i style="background:${['#dcbc84', '#7fd3ff', '#9b6bff', '#b8cf74'][i]}"></i>${['Extracción y armado', 'Riego y percolación', 'Planta de yodo', 'Nitratos y cierre'][i]}</div>`).join('')}</div>
    <p class="src">Desde 2026, Nueva Victoria usa agua de mar sin desalar (proyecto TEA, 900 L/s desde Puerto Patillos).</p>`;
}


/* ==================== 3) SITIO REAL 3D (imagen satelital + relieve reales) ==================== */
let FAENAS = null, realState = null;
const TZ = { salar: 13, puerto: 16, agua: 16 };
const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z * 256;
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z * 256; };
const loadImg = u => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error(u)); i.src = u; });
async function mosaic(z, tx0, ty0, n, url) {
  const c = document.createElement('canvas'); c.width = c.height = n * 256; const g = c.getContext('2d');
  const jobs = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) jobs.push(loadImg(url(z, tx0 + i, ty0 + j)).then(im => g.drawImage(im, i * 256, j * 256)).catch(() => { }));
  await Promise.all(jobs); return c;
}
async function real(id) {
  base('#2f75b5', '#dfe9ef', '#b89c74', '#a38962');
  scene.children.filter(o => o.isMesh && o.geometry.type === 'PlaneGeometry').forEach(o => o.visible = false);
  const token = mode;
  if (!FAENAS) FAENAS = (await (await fetch('data/faenas.json', { cache: 'no-cache' })).json()).faenas;
  const f = FAENAS.find(x => x.id === id) || FAENAS[0];
  $('#info').innerHTML = `<h2>🛰 Sitio real 3D</h2>
    <select id="rsel" style="width:100%;margin:6px 0;padding:8px;border-radius:9px;background:#0b1a2e;color:#fff;border:1px solid var(--border)">${FAENAS.map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${x.nombre}</option>`).join('')}</select>
    <p class="src">Relieve real (AWS Terrain Tiles) cubierto con la imagen satelital real (Esri World Imagery). Gira, acerca y compara con el ortomosaico del curso.</p>
    <div class="row" style="justify-content:space-between;font-size:12px"><span>Exageración vertical</span><b id="rexv">1,5×</b></div>
    <input type="range" id="rex" min="0.5" max="5" step="0.1" value="1.5">
    <div class="row" style="justify-content:space-between;font-size:12px"><span>Relieve de pozas en 3D</span><b id="rliftv">–</b></div>
    <input type="range" id="rlift" min="0" max="2" step="0.05" value="0.5">
    <p class="src" id="rpond" style="margin:4px 0 0"></p>
    <div id="rstat" class="live" style="margin-top:8px"><div><b>…</b><small>Resolución</small></div><div><b>…</b><small>Área</small></div><div><b>…</b><small>Cota mín–máx</small></div></div>
    <p id="now" class="src" style="margin-top:8px">Descargando imagen satelital y relieve…</p>
    <div class="row" style="flex-wrap:wrap;margin-top:6px"><a class="btn" href="faenas.html">⟵ Panel</a><a class="btn" href="index.html#${f.id}">Mapa</a><button class="btn" id="rshot">📷 Captura</button></div>`;
  $('#rsel').onchange = e => { mode = ''; setMode('real-' + e.target.value); };
  const z = TZ[f.tipo] || 15, n = 8;
  const cx = lon2x(f.lon, z), cy = lat2y(f.lat, z);
  const tx0 = Math.floor(cx / 256 - n / 2), ty0 = Math.floor(cy / 256 - n / 2);
  const zd = Math.min(z - 2, 13), k = 2 ** (z - zd), dx0 = Math.floor(tx0 / k), dy0 = Math.floor(ty0 / k), dn = Math.ceil((tx0 + n) / k) - dx0 + 1;
  const [img, dem] = await Promise.all([
    mosaic(z, tx0, ty0, n, (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`),
    mosaic(zd, dx0, dy0, dn, (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`)
  ]);
  if (mode !== token) return;
  let D; try { D = dem.getContext('2d').getImageData(0, 0, dem.width, dem.height).data; } catch (e) { D = null; }
  const mpp = 156543.03 * Math.cos(f.lat * Math.PI / 180) / 2 ** z, W = n * 256 * mpp, U = W / 200, SEG = 255;
  const geo = new THREE.PlaneGeometry(200, 200, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const elev = new Float32Array((SEG + 1) ** 2); let mn = 1e9, mx = -1e9;
  for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) {
    const gx = (tx0 * 256 + i / SEG * n * 256) / k - dx0 * 256, gy = (ty0 * 256 + j / SEG * n * 256) / k - dy0 * 256;
    let e = 0;
    if (D) { const px = Math.min(dem.width - 1, Math.max(0, Math.round(gx))), py = Math.min(dem.height - 1, Math.max(0, Math.round(gy))), o = (py * dem.width + px) * 4; e = D[o] * 256 + D[o + 1] + D[o + 2] / 256 - 32768; }
    if (e < -500 || e > 7000) e = 0;
    elev[j * (SEG + 1) + i] = e; mn = Math.min(mn, e); mx = Math.max(mx, e);
  }
  const t = new THREE.CanvasTexture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 0 }));
  mesh.receiveShadow = mesh.castShadow = true; scene.add(mesh);
  // base / falda
  const sk = new THREE.Mesh(new THREE.BoxGeometry(200, 4, 200), M('#3b3026')); sk.position.y = -2.2; scene.add(sk);
  scene.userData.sunK = 0.72;
  scene.fog = new THREE.Fog('#dfe9ef', 260, 700);
  // ---- Detección automática de pozas por color (agua/salmuera) ----
  const MS = 1024, mc = document.createElement('canvas'); mc.width = mc.height = MS; const mg = mc.getContext('2d'); mg.drawImage(img, 0, 0, MS, MS);
  let px = null; try { px = mg.getImageData(0, 0, MS, MS); } catch (e) { }
  let npond = 0;
  if (px) {
    const d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], mx2 = Math.max(r, g, b), mn2 = Math.min(r, g, b), sat = mx2 ? (mx2 - mn2) / mx2 : 0;
      const oscura = mx2 < 78;                                   // salmuera concentrada / pozas oscuras
      const azul = sat > 0.2 && b > r + 10;                       // agua y salmuera fresca
      const verde = sat > 0.22 && g > r + 6 && g > b - 30;        // pozas verdes / amarillo-verdosas
      const agua = oscura || azul || verde;
      const val = agua ? 255 : 0; if (agua) npond++;
      d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
    }
    mg.putImageData(px, 0, 0);
    // limpieza morfológica: promedio a baja resolución y umbral (elimina caminos y sombras finas)
    const lo = document.createElement('canvas'); lo.width = lo.height = 192; const lg2 = lo.getContext('2d'); lg2.imageSmoothingEnabled = true; lg2.drawImage(mc, 0, 0, 192, 192);
    const ld = lg2.getImageData(0, 0, 192, 192); npond = 0;
    for (let i = 0; i < ld.data.length; i += 4) { const v = ld.data[i] > 150 ? 255 : 0; ld.data[i] = ld.data[i + 1] = ld.data[i + 2] = v; if (v) npond++; }
    lg2.putImageData(ld, 0, 0); mg.clearRect(0, 0, MS, MS); mg.imageSmoothingEnabled = true; mg.drawImage(lo, 0, 0, MS, MS);
    npond = npond * (MS * MS) / (192 * 192);
  }
  const pondKm2 = npond / (MS * MS) * (W / 1000) ** 2;
  const mTex = new THREE.CanvasTexture(mc);
  const pgeo = geo.clone();
  const pmat = new THREE.MeshPhysicalMaterial({ map: t, alphaMap: mTex, alphaTest: 0.5, roughness: 0.06, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, color: '#e8f6ff', emissive: '#0a3550', emissiveIntensity: 0.15 });
  const pond = new THREE.Mesh(pgeo, pmat); pond.castShadow = true; pond.receiveShadow = true;
  pond.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mTex, alphaTest: 0.5 });
  pond.visible = npond > 50; scene.add(pond);
  // luces nocturnas de la planta
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 64; const gg = glowC.getContext('2d'), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,220,150,1)'); rg.addColorStop(0.3, 'rgba(255,190,90,.6)'); rg.addColorStop(1, 'rgba(255,160,60,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
  const glowT = new THREE.CanvasTexture(glowC), night = [];
  // luces sobre estructuras: píxeles muy claros (techos, acopios) en el centro del recorte
  const cand = [];
  try {
    const sc = document.createElement('canvas'); sc.width = sc.height = 256; const sg2 = sc.getContext('2d'); sg2.drawImage(img, 0, 0, 256, 256);
    const sd = sg2.getImageData(0, 0, 256, 256).data;
    for (let y = 40; y < 216; y++) for (let x = 40; x < 216; x++) { const o = (y * 256 + x) * 4; if (sd[o] > 205 && sd[o + 1] > 205 && sd[o + 2] > 200) cand.push([x / 256 * 200 - 100, y / 256 * 200 - 100]); }
  } catch (e) { }
  for (let i = 0; i < 90; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.85 }));
    const c = cand.length ? cand[Math.floor(Math.random() * cand.length)] : [(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30];
    sp.userData.xz = c; sp.scale.setScalar(0.8 + Math.random() * 1.4); sp.visible = false; scene.add(sp); night.push(sp);
  }
  scene.userData.night = night;
  realState = { geo, elev, mn, U };
  let lift = 0.8, ex0 = 1.5;
  const apply = ex => {
    ex0 = ex; const pos = geo.attributes.position, pp = pgeo.attributes.position;
    for (let v = 0; v < pos.count; v++) { const y = (elev[v] - mn) / U * ex; pos.setY(v, y); pp.setY(v, y + lift); }
    pos.needsUpdate = pp.needsUpdate = true; geo.computeVertexNormals(); pgeo.computeVertexNormals(); sk.scale.y = 1;
    night.forEach(sp => { const [x, z] = sp.userData.xz, i = Math.round((x + 100) / 200 * SEG), j = Math.round((z + 100) / 200 * SEG); sp.position.set(x, ((elev[j * (SEG + 1) + i] || mn) - mn) / U * ex + 1.2, z); });
  };
  apply(1.5);
  $('#rex').oninput = e => { const v = +e.target.value; $('#rexv').textContent = fmt(v) + '×'; apply(v); };
  $('#rlift').oninput = e => { lift = +e.target.value; $('#rliftv').textContent = fmt(lift * U) + ' m (exag.)'; apply(ex0); };
  $('#rliftv').textContent = fmt(lift * U) + ' m (exag.)';
  $('#rpond').innerHTML = npond > 50 ? `<b style="color:var(--agua)">${fmt(pondKm2)} km²</b> de pozas/agua detectadas en el recorte (${fmt(npond / (MS * MS) * 100)} %) · detección automática por color, aproximada` : 'No se detectan pozas en este recorte.';
  // etiquetas de faenas dentro del recorte
  FAENAS.forEach(x => {
    const lx = (lon2x(x.lon, z) - tx0 * 256) / (n * 256) * 200 - 100, lz = (lat2y(x.lat, z) - ty0 * 256) / (n * 256) * 200 - 100;
    if (Math.abs(lx) < 98 && Math.abs(lz) < 98) { const e = elev[Math.round((lz + 100) / 200 * SEG) * (SEG + 1) + Math.round((lx + 100) / 200 * SEG)] || mn; label('📍 ' + x.nombre.split(' (')[0], new THREE.Vector3(lx, (e - mn) / U * 1.5 + 5, lz)); }
  });
  const st = $('#rstat').children;
  st[0].innerHTML = `<b>${fmt(mpp)} m/px</b><small>Resolución</small>`;
  st[1].innerHTML = `<b>${fmt((W / 1000) ** 2)} km²</b><small>${fmt(W / 1000)} × ${fmt(W / 1000)} km</small>`;
  st[2].innerHTML = `<b>${Math.round(mn)}–${Math.round(mx)} m</b><small>s. n. m.</small>`;
  $('#now').innerHTML = D ? `Centro: ${f.lat.toFixed(4)}, ${f.lon.toFixed(4)} · ${f.comuna}. Imagen © Esri, Maxar, Earthstar Geographics.` : 'El relieve no se pudo leer; se muestra plano.';
  $('#rshot').onclick = () => { R.render(scene, cam); const a = document.createElement('a'); a.download = `sitio_real_${f.id}.png`; a.href = cv.toDataURL('image/png'); a.click(); };
  cam.position.set(110, 95, 135); ctl.target.set(0, 0, 0);
  upd = () => { };
}


/* ==================== Hora del día ==================== */
let hora = 'dia';
const HORAS = {
  dia: { top: '#1d5d9b', bot: '#cfe3f0', sun: [70, 160, 50], sc: '#fff6e6', si: 2.4, hi: 0.75, hc: '#cfe8ff', exp: 1.05 },
  tarde: { top: '#2a6aa8', bot: '#f1dcb8', sun: [150, 75, 70], sc: '#ffd9a0', si: 2.1, hi: 0.55, hc: '#ffe3bd', exp: 1.0 },
  atardecer: { top: '#2b2f6b', bot: '#ffa463', sun: [200, 55, 60], sc: '#ffa060', si: 2.0, hi: 0.6, hc: '#ffc9a0', exp: 1.08 },
  noche: { top: '#01040d', bot: '#0b1733', sun: [-90, 130, -70], sc: '#a9c0ff', si: 0.55, hi: 0.22, hc: '#5a78c0', exp: 1.0 }
};
function setHora(h) {
  hora = h; const H = HORAS[h]; if (!scene) return;
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, H.top); gr.addColorStop(1, H.bot); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  if (scene.background && scene.background.dispose) scene.background.dispose();
  scene.background = new THREE.CanvasTexture(c);
  if (scene.fog) scene.fog.color.set(H.bot);
  const s = scene.userData.sun; s.position.set(...H.sun); s.color.set(H.sc); s.intensity = H.si * (scene.userData.sunK || 1);
  const he = scene.userData.hemi; he.intensity = H.hi; he.color.set(H.hc);
  R.toneMappingExposure = H.exp;
  scene.userData.stars.visible = h === 'noche';
  (scene.userData.night || []).forEach(o => o.visible = h === 'noche' || h === 'atardecer');
  document.querySelectorAll('#hora button').forEach(b => b.classList.toggle('on', b.dataset.h === h));
}
document.querySelectorAll('#hora button').forEach(b => b.onclick = () => setHora(b.dataset.h));

/* ==================== Control ==================== */
function setMode(m) {
  if (m === mode) return; mode = m; dispose(); p = 0; $('#t').value = 0;
  const isReal = m.startsWith('real');
  document.querySelectorAll('.mode button[data-m]').forEach(b => b.classList.toggle('on', isReal ? b.dataset.m === 'real' : b.dataset.m === m));
  ['#play', '#t', '#tlab', '#pwarn'].forEach(q => $(q).style.display = isReal ? 'none' : '');
  if (isReal) real(m.slice(5) || 'coya-sur').then(() => setHora(hora)); else { (m === 'caliche' ? caliche : salmuera)(); setHora(hora); }
  history.replaceState(null, '', '#' + m); ctl.autoRotate = true;
}
document.querySelectorAll('.mode button[data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m === 'real' ? 'real-coya-sur' : b.dataset.m));
$('#t').oninput = e => { p = e.target.value / 1000; };
$('#play').onclick = () => { playing = !playing; $('#play').textContent = playing ? '❚❚ Pausa' : '▶ Reproducir'; };
$('#play').textContent = '❚❚ Pausa';
function resize() { R.setSize(innerWidth, innerHeight, true); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const H = location.hash.slice(1);
setMode(H.startsWith('real') ? (H.length > 5 ? H : 'real-coya-sur') : H === 'caliche' ? 'caliche' : 'salmuera');
const clock = new THREE.Clock();
(function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
  if (playing) { p += dt / 40; if (p > 1.02) p = 0; $('#t').value = Math.min(1000, p * 1000); }
  if (Math.abs(cv.clientWidth - innerWidth) > 2 || Math.abs(cv.clientHeight - innerHeight) > 2) resize();
  if (scene) { upd(time, dt); ctl.update(); R.render(scene, cam); drawLabels(); }
  requestAnimationFrame(loop);
})();
