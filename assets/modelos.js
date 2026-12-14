/* =====================================================================
   SQM 3D · Generador procedural de maquetas 3D (fill-extrusion MapLibre)
   Maquetas ESQUEMÁTICAS construidas con parámetros publicados.
   No representan la geometría real de las instalaciones.
   GeoIAN · Ian Arias · Análisis Geoespacial
   ===================================================================== */
(function (g) {
  'use strict';
  const M = 111320;
  // Secuencia de evaporación de salmuera (Torres et al., 2024)
  const ETAPAS = [
    { n: 'Halita (NaCl)', c: '#1f6fd1' }, { n: 'Halita (NaCl)', c: '#2a8fdc' },
    { n: 'Silvinita (KCl+NaCl)', c: '#22aacd' }, { n: 'Silvinita (KCl+NaCl)', c: '#21bdb8' },
    { n: 'Carnalita (KCl·MgCl₂)', c: '#2cc39a' }, { n: 'Carnalita (KCl·MgCl₂)', c: '#5ac57d' },
    { n: 'Bischofita (MgCl₂)', c: '#8acb5f' }, { n: 'Carnalita de litio', c: '#b4d24a' },
    { n: 'Concentrado Li ≈ 4 %', c: '#d8d83c' }, { n: 'Concentrado Li ≈ 6 %', c: '#f2e14a' }
  ];

  function proj(f) {
    const c = Math.cos(f.lat * Math.PI / 180);
    const r = ((f.modelo && f.modelo.rot) || 0) * Math.PI / 180;
    const cr = Math.cos(r), sr = Math.sin(r);
    return (x, y) => {
      const xr = x * cr - y * sr, yr = x * sr + y * cr;
      return [f.lon + xr / (M * c), f.lat + yr / M];
    };
  }

  function Builder(f) {
    const P = proj(f), feats = [], labels = [];
    const add = (ring, color, h, b, name) => {
      ring.push(ring[0]);
      feats.push({ type: 'Feature', properties: { color, h, b: b || 0, name: name || '', faena: f.id },
        geometry: { type: 'Polygon', coordinates: [ring] } });
    };
    const api = {
      rect(cx, cy, w, h, color, H, B, name, a) {
        const t = (a || 0) * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t);
        const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
          .map(([x, y]) => P(cx + x * ct - y * st, cy + x * st + y * ct));
        add(pts, color, H, B, name);
      },
      circ(cx, cy, r, color, H, B, name, n) {
        const pts = []; n = n || 24;
        for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pts.push(P(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
        add(pts, color, H, B, name);
      },
      cone(cx, cy, r, H, color, name, k) {
        k = k || 6;
        for (let i = 0; i < k; i++) api.circ(cx, cy, r * (1 - i / k), color, H * (i + 1) / k, H * i / k, name, 20);
      },
      mound(cx, cy, w, h, H, color, name, k) { // acopio alargado (prisma escalonado)
        k = k || 5;
        for (let i = 0; i < k; i++) api.rect(cx, cy, w * (1 - i * 0.12), h * (1 - i / k * 0.85), color, H * (i + 1) / k, H * i / k, name);
      },
      pond(cx, cy, w, h, water, name) { // poza con pretiles
        const t = 14, berm = '#e7dfcf';
        api.rect(cx, cy, w - 2 * t, h - 2 * t, water, 2.2, 0.4, name);
        api.rect(cx, cy - h / 2 + t / 2, w, t, berm, 3.2, 0, 'Pretil');
        api.rect(cx, cy + h / 2 - t / 2, w, t, berm, 3.2, 0, 'Pretil');
        api.rect(cx - w / 2 + t / 2, cy, t, h - 2 * t, berm, 3.2, 0, 'Pretil');
        api.rect(cx + w / 2 - t / 2, cy, t, h - 2 * t, berm, 3.2, 0, 'Pretil');
      },
      label(x, y, text) { const [lon, lat] = P(x, y); labels.push({ lon, lat, text }); },
      out() { return { fc: { type: 'FeatureCollection', features: feats }, labels }; }
    };
    return api;
  }

  const PLANTA = '#b9c3cf', PLANTA2 = '#8e9aa8', TECHO = '#dfe5ea', VERDE = '#7ab51d', AZUL = '#0a6fb5';

  function industrial(b, x0, y0, s) { // bloque de planta genérico
    s = s || 1;
    b.rect(x0, y0, 140 * s, 60 * s, PLANTA, 24, 0, 'Nave de proceso');
    b.rect(x0 + 120 * s, y0 + 10 * s, 70 * s, 70 * s, PLANTA2, 32, 0, 'Edificio de proceso');
    b.rect(x0 - 10 * s, y0 + 70 * s, 180 * s, 50 * s, TECHO, 14, 0, 'Bodega');
    for (let i = 0; i < 4; i++) b.circ(x0 - 110 * s, y0 - 30 * s + i * 32 * s, 12 * s, '#d0d6dc', 18, 0, 'Estanque');
    b.rect(x0 + 40 * s, y0 - 70 * s, 50 * s, 20 * s, AZUL, 9, 0, 'Sala eléctrica');
  }

  const TIPOS = {
    salar(f) {
      const b = Builder(f);
      const W = 640, H = 410, gx = 50, gy = 46;
      for (let col = 0; col < 10; col++) {
        for (let row = 0; row < 5; row++) {
          if (col >= 8 && row > 2) continue;
          const x = -7400 + col * (W + gx), y = -1000 + row * (H + gy);
          b.pond(x, y, W, H, ETAPAS[col].c, ETAPAS[col].n);
        }
      }
      for (let i = 0; i < 9; i++) b.cone(-7300 + i * 420, -1600, 70, 18, '#f7f7f2', 'Acopio de sal cosechada');
      industrial(b, 900, 200, 1.4);
      b.rect(1300, -400, 260, 90, PLANTA, 30, 0, 'Planta de potasio');
      for (let i = 0; i < 3; i++) b.cone(1700 + i * 230, -650, 95, 28, '#e8b4a0', 'Acopio de cloruro de potasio');
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) b.rect(1500 + i * 55, 1300 + j * 34, 38, 14, '#d9e1ea', 5, 0, 'Campamento');
      for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
        b.circ(2600 + i * 900, -2700 + j * 900, 9, VERDE, 9, 0, 'Pozo de bombeo de salmuera', 10);
      }
      b.rect(2200, 0, 1200, 12, '#40576f', 1.5, 0, 'Salmueroducto');
      b.label(-7100, 1900, 'Pozas halita');
      b.label(-5900, 1900, 'Pozas silvinita');
      b.label(-4700, 1900, 'Pozas carnalita');
      b.label(-3200, 1900, 'Bischofita / Li-carnalita');
      b.label(-2100, 600, 'Concentrado Li ≈ 6 %');
      b.label(1300, -250, 'Planta de potasio');
      b.label(1600, 1500, 'Campamento');
      b.label(4800, 0, 'Pozos de salmuera del núcleo');
      b.label(-5600, -1750, 'Sal de descarte');
      return b.out();
    },
    caliche(f) {
      const b = Builder(f);
      [[-4200, 2600, 1600, 900], [-3200, 3900, 1300, 700], [-4800, 4200, 900, 600]].forEach(([x, y, w, h], i) =>
        b.rect(x, y, w, h, '#5d4a36', 0.8, 0, 'Área de mina (tronadura)', i * 7));
      const ed = ['#e2c189', '#c99a5c', '#9b7550'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        const x = -1300 + c * 140, y = -300 + r * 560;
        b.rect(x, y, 90, 450, ed[(c + r) % 3], 8, 0, ['Pila nueva', 'Pila en riego', 'Pila agotada'][(c + r) % 3]);
      }
      for (let i = 0; i < 3; i++) b.rect(-1300 + 6.5 * 140, -300 + i * 560, 30, 450, '#3d5c7a', 1.2, 0, 'Canaleta de soluciones');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.pond(1000 + i * 240, -600 + j * 160, 220, 140, '#d6a23c', 'Poza de solución de yoduro');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.pond(1000 + i * 520, 300 + j * 320, 500, 300, ['#c9d16b', '#b8cf74', '#a9d38a'][i], 'Poza de sales de nitrato');
      industrial(b, 2500, -500, 1.2);
      b.circ(2750, -280, 11, '#c0c8d2', 46, 0, 'Torre de prilado de yodo');
      b.rect(2850, -650, 90, 40, '#9b6bff', 10, 0, 'Bodega de yodo prilado');
      b.label(-4200, 3300, 'Mina de caliche');
      b.label(-900, 1500, 'Pilas de lixiviación 90 × 450 m');
      b.label(1250, -900, 'Pozas de yoduro');
      b.label(1500, 1050, 'Pozas de nitratos');
      b.label(2700, -100, 'Planta de yodo y prilado');
      return b.out();
    },
    planta_pozas(f) {
      const b = Builder(f);
      ['NPT1', 'NPT2', 'NPT3', 'NPT4'].forEach((n, i) => {
        b.rect(-300 + i * 170, 300, 130, 80, i === 3 ? '#cfd8e2' : PLANTA, 26 + i * 4, 0, 'Planta ' + n);
        b.label(-300 + i * 170, 380, n);
      });
      industrial(b, -600, -150, 1.1);
      b.circ(500, 60, 14, '#c0c8d2', 62, 0, 'Torre de prilado');
      b.rect(650, 0, 150, 70, PLANTA2, 22, 0, 'Planta de granulado');
      b.rect(450, -300, 320, 80, TECHO, 18, 0, 'Bodega de producto final');
      for (let i = 0; i < 5; i++) b.circ(820, -120 + i * 45, 14, '#e6ebef', 30, 0, 'Silo');
      for (let i = 0; i < 4; i++) b.cone(-1150 + i * 200, 550, 85, 24, i % 2 ? '#f4d6c6' : '#f2efe6', i % 2 ? 'Acopio nitrato de potasio' : 'Acopio nitrato de sodio');
      const pc = ['#2b8fd6', '#25a9cc', '#2abbb0', '#43c293', '#6fc87a', '#9fd06a'];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.pond(-2600 - i * 420, -200 + j * 280, 400, 260, pc[i], 'Poza de evaporación solar');
      for (let i = 0; i < 3; i++) b.mound(-2900 + i * 700, -1100, 600, 160, 15, '#bdb6a8', 'Cancha de acopio de sales de descarte');
      b.label(-600, -320, 'Sistema Atmosférico (Dual · PTS · Muriato · KClO₄)');
      b.label(560, 200, 'Prilado / Granulado');
      b.label(-3600, 700, 'Pozas de evaporación solar');
      b.label(-2200, -1300, 'Canchas de sales de descarte');
      b.label(-1000, 760, 'Acopios NaNO₃ / KNO₃');
      return b.out();
    },
    planta(f) {
      const b = Builder(f);
      industrial(b, 0, 0, 1.4);
      b.rect(350, 80, 200, 90, '#cfd8e2', 28, 0, 'Planta de carbonato de litio');
      b.rect(350, -120, 160, 80, PLANTA2, 34, 0, 'Planta de hidróxido de litio');
      b.rect(-250, -250, 260, 70, TECHO, 16, 0, 'Bodega de producto');
      for (let i = 0; i < 4; i++) b.pond(-700 - i * 230, 200, 210, 150, ['#f2e14a', '#e3dc42', '#d2d64a', '#c1d052'][i], 'Poza de concentrado de litio');
      for (let i = 0; i < 6; i++) b.circ(700, -250 + i * 60, 18, '#d0d6dc', 16, 0, 'Estanque de reactivo');
      b.label(350, 220, 'Carbonato de litio');
      b.label(350, -250, 'Hidróxido de litio');
      b.label(-1050, 370, 'Recepción de concentrado');
      return b.out();
    },
    relaves(f) {
      const b = Builder(f);
      for (let i = 0; i < 4; i++) b.mound(-1800 + i * 50, -1500 + i * 700, 1600, 340, 35, ['#a8957c', '#b39f86', '#9c8a73', '#ad9a80'][i], 'Ripios y relaves salitreros', 6);
      for (let i = 0; i < 8; i++) b.rect(800 + (i % 4) * 90, (i < 4 ? 0 : 120), 70, 50, '#8d8478', 6 + (i % 3) * 4, 0, 'Instalación histórica');
      b.circ(1300, 60, 9, '#6f6a63', 40, 0, 'Chimenea histórica');
      b.label(-1200, 1300, 'Ripios y relaves salitreros');
      b.label(1000, 260, 'Planta histórica');
      return b.out();
    },
    puerto(f) {
      const b = Builder(f);
      b.rect(-320, 0, 640, 22, '#9aa5b1', 7, 0, 'Muelle');
      b.rect(-320, 0, 620, 6, '#ffb100', 15, 11, 'Correa transportadora');
      b.rect(-700, 70, 200, 32, '#8c2f2f', 12, 0, 'Buque granelero');
      b.rect(-770, 70, 36, 26, '#eeeeee', 26, 12, 'Puente del buque');
      for (let i = 0; i < 4; i++) b.rect(220 + i * 110, 120, 90, 160, TECHO, 18, 0, 'Bodega de embarque');
      for (let i = 0; i < 3; i++) b.cone(260 + i * 160, -150, 60, 16, i % 2 ? '#f4d6c6' : '#f2efe6', 'Acopio de nitratos');
      b.label(-350, 60, 'Muelle y correa');
      b.label(-700, 140, 'Buque');
      b.label(380, 260, 'Bodegas de embarque');
      return b.out();
    },
    agua(f) {
      const b = Builder(f);
      b.rect(0, 0, 80, 50, PLANTA, 12, 0, 'Estación de bombeo');
      for (let i = 0; i < 3; i++) b.circ(150 + i * 60, 60, 22, '#d0d6dc', 14, 0, 'Estanque');
      b.rect(-120, 0, 160, 10, AZUL, 3, 0, 'Captación');
      b.rect(1700, 0, 3200, 10, '#3fb7ff', 3, 0, 'Aducción de agua de mar');
      b.label(0, 90, 'Captación agua de mar');
      b.label(2600, 60, 'Aducción 44 km → Nueva Victoria');
      return b.out();
    }
  };

  g.SQMModelos = {
    ETAPAS,
    build(f) { const t = (f.modelo && f.modelo.tipo) || 'planta'; return (TIPOS[t] || TIPOS.planta)(f); }
  };
})(window);
