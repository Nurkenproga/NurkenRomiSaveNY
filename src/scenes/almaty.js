// Зимняя Алматы (ночь; для окна комнаты — ещё рассвет, день и закат, createAlmatySky): горы Заилийского Алатау, Кок-Тобе с телебашней, огни города.
// createAlmaty({ w, h, base }) — base: линия, где горы встречаются с городом.
import { mulberry, makeCanvas, px, ditherV, bayer, glow } from '../pixel/util.js';

// палитры времени суток: форма гор и домов одна и та же, меняются только краски
const NIGHT = {
  sky: ['#04051a', '#070a24', '#0c0f31', '#14173f', '#1d1c4c', '#2a2257', '#3d2a63', '#5a3470'], low: ['#2a1d45', '#120f26'],
  snowL: '#cfd8f2', snowD: '#8592c2', snowM: '#aab6de', rock: '#191c40', rock2: '#252a57', haze: '#3a2c62', hill: '#100f2a', hillLit: ['#ffcf7a', '#fff0c4'],
  tower: '#4a4a6e', tower2: '#8a87a8', tower3: '#6a6a8e', body: ['#1c1940', '#09081a'], side: ['#151332', '#060512'], snow: ['#4d5385', '#b9c4ea'], snowSh: ['#3a3f6e', '#7f8ab8'],
  road: ['#1a1430', '#140f22'], lamp: ['#c98a4e', '#ffb35c'], lights: null, hotel: ['#ffe7a8', '#1d1a40', '#0d0b22', '#ffd27a', '#fff0c4'], glass: ['#8fd0ff', '#2f5fa0', '#1e2c58', '#111a3c'], glow: '255,150,110', glowA: .2, spots: .16
};
export const THEMES = {
  night: NIGHT,
  dawn: { ...NIGHT,
    sky: ['#2a2a66', '#3f3a7c', '#5f4a90', '#8a5c9c', '#b8709c', '#e08c98', '#f7b096', '#ffd0a0'], low: ['#8a5a7a', '#4a3558'],
    snowL: '#ffd8d0', snowD: '#a88ab8', snowM: '#e0a8b8', rock: '#54457a', rock2: '#6a5688', haze: '#d89098', hill: '#3a2f56', hillLit: ['#ffcf7a', '#6a5a80'],
    tower: '#5a5078', tower2: '#c8a0b0', tower3: '#8a7898', body: ['#6a5684', '#33284e'], side: ['#54446e', '#281f40'], snow: ['#c8a0b8', '#f4d0d8'], snowSh: ['#a084a8', '#b89ac0'],
    road: ['#6a5478', '#4a3c5c'], lamp: ['#c08a80', '#f0b080'], lights: ['#ffd27a', '#ffe08a', '#5a4a78', '#5a4a78', '#5a4a78'], hotel: ['#ffe7a8', '#7a6490', '#584670', '#ffd27a', '#fff0c4'], glass: ['#ffd0c0', '#a888b8', '#7a6498', '#5e4c80'], glow: '255,170,130', glowA: .22, spots: .06 },
  day: { ...NIGHT, sun: ['#fff6d0', '#fffdf2'],
    sky: ['#3f7cc8', '#5590d6', '#6ea6e2', '#8abcec', '#a6cff2', '#c0dff6', '#d6ebf8', '#e8f3f8'], low: ['#b4c4d8', '#8a9cb8'],
    snowL: '#ffffff', snowD: '#a4bce0', snowM: '#d6e4f6', rock: '#6a80ac', rock2: '#7c94bc', haze: '#cfe0f0', hill: '#5c7894', hillLit: ['#e8f0f8', '#48627e'],
    tower: '#6a7690', tower2: '#dce6f2', tower3: '#96a2ba', body: ['#a8b4cc', '#7a7088'], side: ['#8c9ab6', '#5e5670'], snow: ['#eef4fc', '#ffffff'], snowSh: ['#d4e0f0', '#dce8f8'],
    road: ['#94a2ba', '#7c869c'], lamp: ['#a8b4c8', '#98a4b8'], lights: ['#5f7494', '#6f86a8', '#8fb4d8', '#5f7494', '#cfe4f6'], hotel: ['#7f96b4', '#e8e0d4', '#c8bcb0', '#e8b85a', '#f6d488'], glass: ['#e8f8ff', '#8fc4e8', '#6aa0cc', '#5488b8'], glow: '255,255,255', glowA: .12, spots: 0 },
  dusk: { ...NIGHT,
    sky: ['#1f2058', '#38286c', '#5c3480', '#8c4288', '#bc5484', '#e4707a', '#f89a6c', '#ffc070'], low: ['#6a3f6c', '#352348'],
    snowL: '#ffc0a8', snowD: '#8468a8', snowM: '#d88aa0', rock: '#443468', rock2: '#5a4078', haze: '#c06a80', hill: '#2c2048', hillLit: ['#ffcf7a', '#fff0c4'],
    tower: '#5a4670', tower2: '#c08a9c', tower3: '#806488', body: ['#4a3868', '#221a3a'], side: ['#3a2c58', '#1a1430'], snow: ['#a87898', '#e0b0c0'], snowSh: ['#80608a', '#9a7aa0'],
    road: ['#4a3458', '#34264a'], lamp: ['#e09a5e', '#ffb35c'], hotel: ['#ffe7a8', '#5a4470', '#3a2c54', '#ffd27a', '#fff0c4'], glass: ['#ffc8a0', '#94689c', '#5a447c', '#40305e'], glow: '255,150,110', glowA: .28, spots: .12 }
};
const LIGHTS = ['#ffd27a', '#ffbe5c', '#fff0c4', '#ffe08a', '#ffd27a', '#ffc46b', '#9fd8ff', '#ff8fc4'];

export function createAlmaty({ w, h, base, seed = 11, moon = true, theme = 'night' }) {
  const T = THEMES[theme], LT = T.lights || LIGHTS;
  const R = mulberry(seed);
  const [cv, c] = makeCanvas(w, h);

  // --- небо ---
  ditherV(c, 0, 0, w, base + 4, T.sky);
  if (h > base + 4) ditherV(c, 0, base + 4, w, h - base - 4, T.low);

  // --- луна ---
  const MX = Math.round(w * 0.78), MY = Math.round(Math.max(12, base * 0.2));
  if (T.sun) {
    glow(c, MX, MY, 34, '#fff2c0', .5);
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (dx * dx + dy * dy <= 38) px(c, dx + dy > 4 ? T.sun[0] : T.sun[1], MX + dx, MY + dy);
  } else if (moon && theme === 'night') {
    for (let dy = -16; dy <= 16; dy++) for (let dx = -16; dx <= 16; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 7 && d < 16 && bayer(MX + dx, MY + dy) < (1 - d / 16) * 0.5) px(c, '#26306a', MX + dx, MY + dy);
    }
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const in1 = dx * dx + dy * dy <= 42, in2 = (dx - 3) ** 2 + (dy + 2) ** 2 <= 34;
      if (in1 && !in2) px(c, dx < -4 ? '#d8cfae' : '#f6edd3', MX + dx, MY + dy);
    }
  }

  // --- звёзды ---
  const stars = [];
  for (let i = 0; i < w * base / 90; i++) {
    const s = { x: Math.floor(R() * w), y: Math.floor(R() * (base - 40)), p: R() * 6.28, s: 0.5 + R() * 2.2, big: R() < 0.08 };
    if (moon && Math.hypot(s.x - MX, s.y - MY) < 14) continue;
    stars.push(s);
  }

  // --- горы (дальний хребет со снежными шапками) ---
  const f1 = R() * 10, f2 = R() * 10, f3 = R() * 10;
  const ridge = x => base - 14 - Math.round(
    18 + 12 * Math.sin(x * 0.045 + f1) + 7 * Math.sin(x * 0.11 + f2) + 1.5 * Math.sin(x * 0.23 + f3) + Math.max(0, 14 - Math.abs(x - w * 0.58) * 0.35)
  );
  for (let x = 0; x < w; x++) {
    const top = ridge(x), slope = ridge(x + 1) - ridge(x - 1);
    const snowDepth = 7 + Math.round(3 * Math.sin(x * 0.13 + f1) + 1.5 * Math.sin(x * 0.5));
    for (let y = top; y < base; y++) {
      let col;
      const snowLine = base - 30 + Math.round(4 * Math.sin(x * 0.07 + f2));
      if ((y - top < snowDepth && top < base - 26) || y < snowLine - 4 || (y < snowLine && bayer(x, y) < (snowLine - y) / 4)) {
        col = slope > 0 ? T.snowL : slope < 0 ? T.snowD : T.snowM;
      } else {
        col = bayer(x, y) < (y - top) / 40 ? T.rock : T.rock2;
      }
      px(c, col, x, y);
    }
  }
  // дымка у подножия гор
  for (let y = base - 14; y < base; y++) for (let x = 0; x < w; x++) {
    if (bayer(x, y) < (y - (base - 14)) / 14 * 0.6) px(c, T.haze, x, y);
  }

  // --- предгорья + Кок-Тобе ---
  const kx = Math.round(w * 0.24);
  const hill = x => base - Math.round(4 + 3 * Math.sin(x * 0.09 + f2) + Math.max(0, 12 - Math.abs(x - kx) * 0.45));
  for (let x = 0; x < w; x++) {
    for (let y = hill(x); y < base + 2; y++) px(c, T.hill, x, y);
    if (R() < 0.18) { const y = hill(x) + 1 + Math.floor(R() * 4); px(c, R() < 0.8 ? T.hillLit[0] : T.hillLit[1], x, y); }
  }
  // телебашня Кок-Тобе
  const kt = hill(kx);
  const towerTop = kt - 30;
  for (let y = towerTop; y < kt; y++) {
    const wdt = y > kt - 6 ? 3 : y > kt - 16 ? 2 : 1;
    px(c, T.tower, kx - Math.floor(wdt / 2), y, wdt, 1);
    if (y % 3 === 0 && wdt > 1) px(c, T.tower2, kx - Math.floor(wdt / 2), y);
  }
  px(c, T.tower3, kx - 2, kt - 18, 5, 1);
  px(c, T.tower3, kx - 1, kt - 24, 3, 1);
  const beacons = [{ x: kx, y: towerTop - 1, p: 0 }, { x: kx - 2, y: kt - 18, p: 0.5 }, { x: kx + 2, y: kt - 18, p: 0.5 }];

  // --- город: ряды невысоких домов со снегом на крышах, между ними проспекты ---
  const glowLine = [], avenues = [];
  const span = h - base, K = Math.max(0.5, Math.min(1, span / 90));
  const rows = [];
  for (let y = base + 1; y < h + 6;) {
    rows.push(y);
    y += Math.round(3 + ((y - base) / span) * 9 * K);
  }
  const mix = (a, b, f) => { // смешать два #rrggbb
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const ch = s => Math.round(((A >> s) & 255) * (1 - f) + ((B >> s) & 255) * f);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
  };
  rows.forEach((gy, ri) => {
    const d = Math.min(1, (gy - base) / span);          // 0 — у гор, 1 — рядом
    const body = mix(...T.body, d), side = mix(...T.side, d);
    const snow = mix(...T.snow, d), snowSh = mix(...T.snowSh, d);
    // проспект с фонарями
    const road = gy + 1;
    px(c, mix(...T.road, d), 0, road, w, 1 + Math.round(d * 2));
    const step = d < 0.4 ? 2 : 3;
    for (let x = ri % 2; x < w; x += step) px(c, d < 0.3 ? T.lamp[0] : T.lamp[1], x, road);
    avenues.push({ y: road, d, speed: (6 + R() * 10) * (R() < 0.5 ? 1 : -1) * (0.5 + d), cars: Array.from({ length: 2 + Math.floor(R() * 3) }, () => R() * w) });
    // дома
    for (let x = -Math.floor(R() * 6); x < w;) {
      const bw = Math.round((3 + R() * 6) * (0.6 + d * 1.4) * K) + 2;
      const bh = Math.round((2 + R() * 5) * (0.5 + d * 2.2) * K) + 2;
      const top = gy - bh;
      const pitched = d > 0.45 && R() < 0.35;
      for (let yy = top; yy <= gy; yy++) for (let xx = x; xx < x + bw; xx++) {
        if (xx < 0 || xx >= w) continue;
        let col = xx >= x + bw - 1 - Math.floor(bw / 4) ? side : body;
        // окна
        const lx = xx - x, ly = yy - top;
        if (ly >= 2 && lx >= 1 && lx < bw - 1 && yy < gy) {
          const gridX = d > 0.5 ? 2 : 2, gridY = d > 0.5 ? 3 : 2;
          if (lx % gridX === 1 && ly % gridY === 0 && R() < 0.38) { const r = R(); col = LT[Math.floor(r * LT.length)]; }
        }
        px(c, col, xx, yy);
      }
      // снег на крыше
      if (pitched) {
        const half = Math.ceil(bw / 2);
        for (let i = 0; i < half; i++) {
          const yy = top - Math.floor(i * 0.7);
          px(c, body, x + i, yy, bw - 2 * i, top - yy + 1);
          px(c, snow, x + i, yy, 1, 1); px(c, snowSh, x + bw - 1 - i, yy, 1, 1);
          if (i === half - 1) px(c, snow, x + i, yy, bw - 2 * i, 1);
        }
      } else if (R() < 0.7) {
        px(c, snowSh, x, top, bw, 1);
        if (d > 0.4) for (let xx = x + 1; xx < x + bw - 1; xx += 2) px(c, snow, xx, top);
      }
      x += bw + (R() < 0.25 ? 1 + Math.floor(R() * 3 * d) : 0);
    }
    // ориентиры ставим в средний ряд
    if (ri === Math.floor(rows.length * 0.35)) {
      // гостиница «Казахстан» — с короной
      const hx = Math.round(w * 0.42), hw = Math.round(7 * K) + 1, hh = Math.round(34 * K);
      const ht = gy - hh;
      for (let yy = ht; yy <= gy; yy++) for (let xx = hx; xx < hx + hw; xx++) {
        const lit = (xx - hx) % 2 === 1 && (yy - ht) % 2 === 0 && yy > ht + 2 && R() < 0.5;
        px(c, lit ? T.hotel[0] : xx === hx ? T.hotel[1] : T.hotel[2], xx, yy);
      }
      px(c, T.hotel[3], hx - 1, ht, hw + 2, 1);
      for (let i = -1; i <= hw; i += 2) px(c, T.hotel[3], hx + i, ht - 2, 1, 2);       // зубцы короны
      px(c, T.hotel[4], hx + Math.floor(hw / 2), ht - 4, 1, 2);
      glowLine.push({ x: hx + hw / 2, y: ht - 1, col: '#ffcf7a', r: 16 });
      // Есентай — стеклянный, со скошенной крышей
      const ex = Math.round(w * 0.1), ew = Math.round(6 * K) + 2, eh = Math.round(44 * K);
      const et = gy - eh;
      for (let yy = et; yy <= gy; yy++) for (let xx = ex; xx < ex + ew; xx++) {
        if (yy - et < (xx - ex) * 2) continue;
        const edge = yy - et === (xx - ex) * 2 || yy - et === (xx - ex) * 2 + 1;
        const stripe = (yy - et) % 3 === 0 && bayer(xx, yy) < 0.6;
        px(c, edge ? T.glass[0] : stripe ? T.glass[1] : xx === ex ? T.glass[2] : T.glass[3], xx, yy);
      }
      glowLine.push({ x: ex + ew / 2, y: et + eh * 0.3, col: '#5fb4ff', r: 14 });
    }
  });
  // засветка города
  const g = c.createLinearGradient(0, base - 26, 0, base + 40);
  g.addColorStop(0, `rgba(${T.glow},0)`);
  g.addColorStop(0.45, `rgba(${T.glow},${T.glowA})`);
  g.addColorStop(1, `rgba(${T.glow},0)`);
  c.fillStyle = g; c.fillRect(0, base - 26, w, 66);
  for (const l of glowLine) glow(c, l.x, l.y, l.r, l.col, T.spots);

  return {
    canvas: cv,
    // starA — яркость звёзд; bare — без статичной картинки (её рисует createAlmatySky)
    draw(ctx, t, ox = 0, oy = 0, { starA = 1, bare = false } = {}) {
      if (!bare) ctx.drawImage(cv, ox, oy);
      if (starA > 0) for (const s of stars) {
        ctx.globalAlpha = starA;
        const v = Math.sin(t * s.s + s.p);
        ctx.fillStyle = v > 0.7 ? '#ffffff' : v > -0.1 ? '#a9b8ea' : '#3a4688';
        ctx.fillRect(ox + s.x, oy + s.y, 1, 1);
        if (s.big && v > 0.7) {
          ctx.fillStyle = 'rgba(200,215,255,.55)';
          ctx.fillRect(ox + s.x - 1, oy + s.y, 3, 1); ctx.fillRect(ox + s.x, oy + s.y - 1, 1, 3);
        }
      }
      ctx.globalAlpha = 1;
      for (const a of avenues) {
        for (let i = 0; i < a.cars.length; i++) {
          const x = Math.round(((a.cars[i] + t * a.speed) % w + w) % w);
          const head = a.speed > 0 ? '#fff6d8' : '#ff4b4b', tail = a.speed > 0 ? '#ff4b4b' : '#fff6d8';
          ctx.fillStyle = head; ctx.fillRect(ox + x, oy + a.y, 1, 1);
          if (a.d > 0.5) { ctx.fillStyle = tail; ctx.fillRect(ox + x - Math.sign(a.speed) * 2, oy + a.y, 1, 1); }
        }
      }
      for (const b of beacons) {
        const on = Math.sin(t * 3 + b.p * 6.28) > 0;
        ctx.fillStyle = on ? '#ff3b4e' : '#5a1a28';
        ctx.fillRect(ox + b.x, oy + b.y, 1, 1);
        if (on) glow(ctx, ox + b.x + 0.5, oy + b.y + 0.5, 4, '#ff3b4e', 0.5);
      }
    }
  };
}

// Время суток в Алматы (UTC+5), декабрь–январь: солнце встаёт около 7:20, садится около 16:20. ms — время, возвращает часы 0…24.
export const almatyHours = ms => ((ms / 3600000 + 5) % 24 + 24) % 24;
const PHASES = [[6.3, 7.1, 'night', 'dawn'], [7.4, 8.4, 'dawn', 'day'], [15.5, 16.4, 'day', 'dusk'], [16.8, 17.8, 'dusk', 'night']];
// [откуда, куда, насколько перешли 0…1]
export function phaseAt(hr) {
  let cur = 'night';
  for (const [a, b, from, to] of PHASES) { if (hr < a) return [cur, cur, 0]; if (hr < b) return [from, to, (hr - a) / (b - a)]; cur = to; }
  return [cur, cur, 0];
}
// вид из окна, который сам переходит из ночи в день
export function createAlmatySky(opt) {
  const views = {}, view = n => (views[n] ||= createAlmaty({ ...opt, theme: n }));
  return {
    draw(ctx, hr, t, ox = 0, oy = 0) {
      const [a, b, k] = phaseAt(hr), dark = (a === 'night' ? 1 - k : 0) + (b === 'night' ? k : 0);
      ctx.drawImage(view(a).canvas, ox, oy);
      if (a !== b) { ctx.globalAlpha = k; ctx.drawImage(view(b).canvas, ox, oy); ctx.globalAlpha = 1; }
      view('night').draw(ctx, t, ox, oy, { starA: Math.min(1, dark), bare: true });
    }
  };
}
