// Ночная зимняя Алматы: горы Заилийского Алатау, Кок-Тобе с телебашней, огни города.
// createAlmaty({ w, h, base }) — base: линия, где горы встречаются с городом.
import { mulberry, makeCanvas, px, ditherV, bayer, glow } from '../pixel/util.js';

const SKY = ['#04051a', '#070a24', '#0c0f31', '#14173f', '#1d1c4c', '#2a2257', '#3d2a63', '#5a3470'];
const LIGHTS = ['#ffd27a', '#ffbe5c', '#fff0c4', '#ffe08a', '#ffd27a', '#ffc46b', '#9fd8ff', '#ff8fc4'];

export function createAlmaty({ w, h, base, seed = 11, moon = true }) {
  const R = mulberry(seed);
  const [cv, c] = makeCanvas(w, h);

  // --- небо ---
  ditherV(c, 0, 0, w, base + 4, SKY);
  if (h > base + 4) ditherV(c, 0, base + 4, w, h - base - 4, ['#2a1d45', '#120f26']);

  // --- луна ---
  const MX = Math.round(w * 0.78), MY = Math.round(Math.max(12, base * 0.2));
  if (moon) {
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
        col = slope > 0 ? '#cfd8f2' : slope < 0 ? '#8592c2' : '#aab6de';
      } else {
        col = bayer(x, y) < (y - top) / 40 ? '#191c40' : '#252a57';
      }
      px(c, col, x, y);
    }
  }
  // дымка у подножия гор
  for (let y = base - 14; y < base; y++) for (let x = 0; x < w; x++) {
    if (bayer(x, y) < (y - (base - 14)) / 14 * 0.6) px(c, '#3a2c62', x, y);
  }

  // --- предгорья + Кок-Тобе ---
  const kx = Math.round(w * 0.24);
  const hill = x => base - Math.round(4 + 3 * Math.sin(x * 0.09 + f2) + Math.max(0, 12 - Math.abs(x - kx) * 0.45));
  for (let x = 0; x < w; x++) {
    for (let y = hill(x); y < base + 2; y++) px(c, '#100f2a', x, y);
    if (R() < 0.18) { const y = hill(x) + 1 + Math.floor(R() * 4); px(c, R() < 0.8 ? '#ffcf7a' : '#fff0c4', x, y); }
  }
  // телебашня Кок-Тобе
  const kt = hill(kx);
  const towerTop = kt - 30;
  for (let y = towerTop; y < kt; y++) {
    const wdt = y > kt - 6 ? 3 : y > kt - 16 ? 2 : 1;
    px(c, '#4a4a6e', kx - Math.floor(wdt / 2), y, wdt, 1);
    if (y % 3 === 0 && wdt > 1) px(c, '#8a87a8', kx - Math.floor(wdt / 2), y);
  }
  px(c, '#6a6a8e', kx - 2, kt - 18, 5, 1);
  px(c, '#6a6a8e', kx - 1, kt - 24, 3, 1);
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
    const body = mix('#1c1940', '#09081a', d), side = mix('#151332', '#060512', d);
    const snow = mix('#4d5385', '#b9c4ea', d), snowSh = mix('#3a3f6e', '#7f8ab8', d);
    // проспект с фонарями
    const road = gy + 1;
    px(c, mix('#1a1430', '#140f22', d), 0, road, w, 1 + Math.round(d * 2));
    const step = d < 0.4 ? 2 : 3;
    for (let x = ri % 2; x < w; x += step) px(c, d < 0.3 ? '#c98a4e' : '#ffb35c', x, road);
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
          if (lx % gridX === 1 && ly % gridY === 0 && R() < 0.38) col = LIGHTS[Math.floor(R() * LIGHTS.length)];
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
        px(c, lit ? '#ffe7a8' : xx === hx ? '#1d1a40' : '#0d0b22', xx, yy);
      }
      px(c, '#ffd27a', hx - 1, ht, hw + 2, 1);
      for (let i = -1; i <= hw; i += 2) px(c, '#ffd27a', hx + i, ht - 2, 1, 2);       // зубцы короны
      px(c, '#fff0c4', hx + Math.floor(hw / 2), ht - 4, 1, 2);
      glowLine.push({ x: hx + hw / 2, y: ht - 1, col: '#ffcf7a', r: 16 });
      // Есентай — стеклянный, со скошенной крышей
      const ex = Math.round(w * 0.1), ew = Math.round(6 * K) + 2, eh = Math.round(44 * K);
      const et = gy - eh;
      for (let yy = et; yy <= gy; yy++) for (let xx = ex; xx < ex + ew; xx++) {
        if (yy - et < (xx - ex) * 2) continue;
        const edge = yy - et === (xx - ex) * 2 || yy - et === (xx - ex) * 2 + 1;
        const stripe = (yy - et) % 3 === 0 && bayer(xx, yy) < 0.6;
        px(c, edge ? '#8fd0ff' : stripe ? '#2f5fa0' : xx === ex ? '#1e2c58' : '#111a3c', xx, yy);
      }
      glowLine.push({ x: ex + ew / 2, y: et + eh * 0.3, col: '#5fb4ff', r: 14 });
    }
  });
  // засветка города
  const g = c.createLinearGradient(0, base - 26, 0, base + 40);
  g.addColorStop(0, 'rgba(255,140,120,0)');
  g.addColorStop(0.45, 'rgba(255,150,110,0.2)');
  g.addColorStop(1, 'rgba(255,150,110,0)');
  c.fillStyle = g; c.fillRect(0, base - 26, w, 66);
  for (const l of glowLine) glow(c, l.x, l.y, l.r, l.col, 0.16);

  return {
    canvas: cv,
    draw(ctx, t, ox = 0, oy = 0) {
      ctx.drawImage(cv, ox, oy);
      for (const s of stars) {
        const v = Math.sin(t * s.s + s.p);
        ctx.fillStyle = v > 0.7 ? '#ffffff' : v > -0.1 ? '#a9b8ea' : '#3a4688';
        ctx.fillRect(ox + s.x, oy + s.y, 1, 1);
        if (s.big && v > 0.7) {
          ctx.fillStyle = 'rgba(200,215,255,.55)';
          ctx.fillRect(ox + s.x - 1, oy + s.y, 3, 1); ctx.fillRect(ox + s.x, oy + s.y - 1, 1, 3);
        }
      }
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
