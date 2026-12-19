// «Детальный» пиксель-стиль для комиксов и обложки.
// Рисуем векторно (формы, градиенты, свет) на маленьком холсте,
// затем quantize() сводит всё к палитре с точечным дизерингом и обводкой.
import { bayer, makeCanvas } from './util.js';

export const PAL = [
  // ночь
  '#05061a', '#0b0f2c', '#141a40', '#1e2452', '#2a2f66', '#3b3d7c', '#4f4a8f', '#6a5aa3', '#8d78c0', '#b8a6e0',
  // тёплые огни
  '#fff0c4', '#ffd27a', '#ffb35c', '#e0843a', '#9a4a2a', '#5a2a24', '#3a1c1c',
  // холодный свет / телефон
  '#d8f2ff', '#9fd8ff', '#5fb4ff', '#2f6fb0', '#1b3f73',
  // розовые
  '#ffd1dc', '#ff8ab8', '#e0384f', '#9e1f2b', '#f1a0a0',
  // ёлка
  '#0a2219', '#0f2f24', '#1f5a40', '#2f7a4f', '#4f9a5c',
  // коричневые (волосы Ромы, ствол)
  '#2f1b14', '#4d2c1f', '#6b3f28', '#a86a40', '#c98a55',
  // волосы Нуркена
  '#1c1411', '#2e211b', '#4a3a33',
  // кожа
  '#fbe3cc', '#f6d6b8', '#f4cca4', '#e3ad8a', '#c98f74', '#a96b5a',
  // глаза, губы
  '#3b2620', '#6a3d2a', '#c46a6e', '#c98078', '#1d1218',
  // белые / серые
  '#ffffff', '#e9e6f2', '#b5b7c3', '#6d707b', '#4a4d5a', '#2b2d38',
  // куртки
  '#20263a', '#2c3550', '#3a4566', '#121625', '#0b0814',
  // кремовый шарф
  '#efe3cb', '#c9b691'
];

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL_RGB = PAL.map(hex);
const dist = (a, b) => { const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return 2 * dr * dr + 4 * dg * dg + 3 * db * db; };

// пара ближайших цветов палитры + доля второго (для упорядоченного дизеринга)
const pairCache = new Map();
function pairFor(p) {
  const key = (p[0] << 16) | (p[1] << 8) | p[2];
  let r = pairCache.get(key);
  if (r) return r;
  let c1 = PAL_RGB[0], d1 = Infinity;
  for (const c of PAL_RGB) { const d = dist(p, c); if (d < d1) { d1 = d; c1 = c; } }
  let c2 = c1, t = 0, best = d1;
  if (d1 > 60) {
    for (const c of PAL_RGB) {
      if (c === c1 || dist(c, c1) > 14000) continue; // смешиваем только соседние оттенки
      const v = [c[0] - c1[0], c[1] - c1[1], c[2] - c1[2]];
      const vv = 2 * v[0] * v[0] + 4 * v[1] * v[1] + 3 * v[2] * v[2];
      let k = (2 * (p[0] - c1[0]) * v[0] + 4 * (p[1] - c1[1]) * v[1] + 3 * (p[2] - c1[2]) * v[2]) / vv;
      if (k <= 0.08) continue;
      k = Math.min(1, k);
      const q = [c1[0] + v[0] * k, c1[1] + v[1] * k, c1[2] + v[2] * k];
      const e = dist(p, q);
      if (e < best) { best = e; c2 = c; t = k; }
    }
  }
  if (t < 0.2) t = 0;
  r = { c1, c2, t };
  pairCache.set(key, r);
  return r;
}

const nearCaches = new WeakMap();
function nearest(p, palette) {
  let cache = nearCaches.get(palette); if (!cache) nearCaches.set(palette, cache = new Map());
  const key = (p[0] << 16) | (p[1] << 8) | p[2];
  let r = cache.get(key);
  if (!r) { let bd = Infinity; for (const c of palette) { const d = dist(p, c); if (d < bd) { bd = d; r = c; } } cache.set(key, r); }
  return r;
}
export const toPalette = colors => colors.map(hex);

export function quantize(cv, { outline = null, alphaCut = 110, dither = true, palette = null } = {}) {
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  if (palette) {
    for (let k = 0; k < w * h; k++) {
      const i = k * 4;
      if (d[i + 3] < alphaCut) { d[i + 3] = 0; continue; }
      const c = nearest([d[i], d[i + 1], d[i + 2]], palette);
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] < alphaCut) { d[i + 3] = 0; continue; }
    const { c1, c2, t } = pairFor([d[i], d[i + 1], d[i + 2]]);
    const c = dither && t > bayer(x, y) ? c2 : c1;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  if (outline) {
    const o = hex(outline), a = new Uint8Array(w * h);
    for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3] > 0 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (a[k]) continue;
      if ((x > 0 && a[k - 1]) || (x < w - 1 && a[k + 1]) || (y > 0 && a[k - w]) || (y < h - 1 && a[k + w])) {
        d[k * 4] = o[0]; d[k * 4 + 1] = o[1]; d[k * 4 + 2] = o[2]; d[k * 4 + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

// слой = отрисовать → квантовать
export function layer(w, h, draw, opts) {
  const [cv, ctx] = makeCanvas(w, h);
  draw(ctx);
  return quantize(cv, opts);
}

// ---------- примитивы ----------
export function ell(ctx, x, y, rx, ry, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.2832); ctx.fill(); ctx.restore();
}
export function shape(ctx, col, build, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.beginPath(); build(ctx); ctx.fill(); ctx.restore();
}
export function line(ctx, col, lw, build, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); build(ctx); ctx.stroke(); ctx.restore();
}
export function rr(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// подсветка/тень только там, где уже что-то нарисовано (source-atop)
export function tint(ctx, fill, a, w = ctx.canvas.width, h = ctx.canvas.height) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = a; ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h); ctx.restore();
}
export function radial(ctx, x, y, r, col) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, col + '00');
  return g;
}
export function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}

// ---------- портреты ----------
const LOOK = {
  nurken: {
    hair: '#1c1411', hairMid: '#2e211b', hairHi: '#4a3a33',
    skin: '#f6d6b8', sh: '#e3ad8a', sh2: '#c98f74', iris: '#3b2620', irisLo: '#6a3d2a',
    lash: '#1d1218', mouth: '#c98078', blush: '#f1a0a0',
    jacket: '#20263a', jacketHi: '#3a4566', jacketLo: '#121625',
    scarf: '#6d707b', scarfLo: '#4a4d5a', scarfHi: '#b5b7c3', eye: 1
  },
  roma: {
    hair: '#2f1b14', hairMid: '#4d2c1f', hairHi: '#6b3f28', tip: '#a86a40', tipHi: '#c98a55',
    skin: '#f4cca4', sh: '#e3ad8a', sh2: '#c98f74', iris: '#6a3d2a', irisLo: '#a86a40',
    lash: '#1d1218', mouth: '#c46a6e', blush: '#f1a0a0',
    jacket: '#20263a', jacketHi: '#3a4566', jacketLo: '#121625',
    scarf: '#efe3cb', scarfLo: '#c9b691', scarfHi: '#ffffff', eye: 1.12
  }
};

function body(ctx, C, who) {
  const torso = c => {
    c.moveTo(-8, 28); c.bezierCurveTo(-24, 29, -35, 35, -37, 50); c.lineTo(-40, 130); c.lineTo(40, 130);
    c.lineTo(37, 50); c.bezierCurveTo(35, 35, 24, 29, 8, 28); c.closePath();
  };
  shape(ctx, C.jacket, torso);
  ctx.save(); ctx.beginPath(); torso(ctx); ctx.clip();
  for (let y = 46; y < 130; y += 13) {
    line(ctx, C.jacketHi, 1.6, c => { c.moveTo(-32, y - 6); c.quadraticCurveTo(0, y - 1, 32, y - 6); }, 0.8);
    line(ctx, C.jacketLo, 1.6, c => { c.moveTo(-40, y); c.quadraticCurveTo(0, y + 5, 40, y); });
  }
  line(ctx, C.jacketLo, 1.4, c => { c.moveTo(-25, 36); c.quadraticCurveTo(-29, 70, -28, 130); });
  line(ctx, C.jacketLo, 1.4, c => { c.moveTo(25, 36); c.quadraticCurveTo(29, 70, 28, 130); });
  line(ctx, C.jacketHi, 0.9, c => { c.moveTo(0.5, 32); c.lineTo(0.5, 130); });
  ctx.restore();
  // шея
  shape(ctx, C.sh, c => rr(c, -5.5, 10, 11, 20, 3));
  // шарф
  if (who === 'nurken') {
    shape(ctx, C.scarf, c => rr(c, -15, 23, 30, 11, 5));
    line(ctx, C.scarfLo, 1.2, c => { c.moveTo(-12, 29); c.quadraticCurveTo(-3, 32, 4, 27); c.moveTo(0, 33); c.quadraticCurveTo(7, 31, 12, 28); });
    line(ctx, C.scarfHi, 1, c => { c.moveTo(-11, 25); c.quadraticCurveTo(0, 23.5, 10, 25); }, 0.7);
    shape(ctx, C.scarf, c => { c.moveTo(-11, 31); c.lineTo(-3, 31); c.lineTo(-4, 62); c.lineTo(-12, 61); c.closePath(); });
    line(ctx, C.scarfLo, 1, c => { c.moveTo(-7.5, 34); c.lineTo(-8, 60); });
  } else {
    shape(ctx, C.scarf, c => rr(c, -14, 23, 28, 10, 5));
    for (let x = -11; x <= 11; x += 3) line(ctx, C.scarfLo, 0.9, c => { c.moveTo(x, 25); c.lineTo(x + 0.4, 31.5); }, 0.8);
    shape(ctx, C.scarf, c => { c.moveTo(4, 31); c.lineTo(11, 31); c.lineTo(11.5, 50); c.lineTo(4.5, 49); c.closePath(); });
    for (let y = 35; y < 48; y += 4) line(ctx, C.scarfLo, 0.9, c => { c.moveTo(5.5, y); c.lineTo(10.5, y); }, 0.7);
  }
}

function eye(ctx, C, ex, ey, side, o) {
  const k = C.eye;
  const [lx, ly] = o.look || [0, 0];
  if (o.eyes === 'closed') {
    line(ctx, C.lash, 1.7, c => { c.moveTo(ex - 5.5 * k, ey + 1); c.quadraticCurveTo(ex, ey + 3.5 * k, ex + 5.5 * k, ey + 1); });
    line(ctx, C.lash, 1.2, c => { c.moveTo(ex + side * 5.5 * k, ey + 1); c.lineTo(ex + side * 7.5 * k, ey); });
    return;
  }
  if (o.eyes === 'happy') {
    line(ctx, C.lash, 1.9, c => { c.moveTo(ex - 5 * k, ey + 2.5); c.quadraticCurveTo(ex, ey - 4.5 * k, ex + 5 * k, ey + 2.5); });
    return;
  }
  const eyeShape = c => {
    c.moveTo(ex - 6 * k, ey + 0.5); c.quadraticCurveTo(ex - side, ey - 7.5 * k, ex + 6 * k, ey + 0.5 - side * 0.6);
    c.quadraticCurveTo(ex + side, ey + 6.5 * k, ex - 6 * k, ey + 0.5);
  };
  shape(ctx, '#ffffff', eyeShape);
  ctx.save(); ctx.beginPath(); eyeShape(ctx); ctx.clip();
  const ix = ex + lx, iy = ey + 0.8 + ly;
  ell(ctx, ix, iy, 4.1 * k, 5.4 * k, C.iris);
  ell(ctx, ix, iy + 3 * k, 3.2 * k, 2.4 * k, C.irisLo, 0.9);
  ell(ctx, ix, iy, 1.9 * k, 2.8 * k, '#1d1218');
  shape(ctx, C.lash, c => c.rect(ex - 8, ey - 9, 16, 5.6), 0.35); // тень от века
  if (o.eyes === 'sparkle') {
    const sx = ix - 1.3 * k, sy = iy - 1.4 * k, r = 2.6 * k;
    shape(ctx, '#ffffff', c => { c.moveTo(sx, sy - r); c.lineTo(sx + 0.7, sy - 0.7); c.lineTo(sx + r, sy); c.lineTo(sx + 0.7, sy + 0.7); c.lineTo(sx, sy + r); c.lineTo(sx - 0.7, sy + 0.7); c.lineTo(sx - r, sy); c.lineTo(sx - 0.7, sy - 0.7); c.closePath(); });
  } else ell(ctx, ix - 1.4 * k, iy - 1.6 * k, 1.6 * k, 1.6 * k, '#ffffff');
  ell(ctx, ix + 1.7 * k, iy + 2.6 * k, 0.8 * k, 0.8 * k, '#ffffff');
  ctx.restore();
  // ресницы
  line(ctx, C.lash, 1.8, c => { c.moveTo(ex - 6.6 * k, ey + 1); c.quadraticCurveTo(ex - side, ey - 8 * k, ex + 6.6 * k, ey + 0.4 - side * 0.6); });
  const fl = o.who === 'roma' ? 2.6 : 1.4;
  line(ctx, C.lash, 1.3, c => { c.moveTo(ex + side * 6.2 * k, ey + 0.2); c.lineTo(ex + side * (6.2 + fl) * k, ey - 1.8); });
  line(ctx, C.sh2, 0.8, c => { c.moveTo(ex + side * 1.5 * k, ey + 5.6 * k); c.quadraticCurveTo(ex + side * 5 * k, ey + 4.5 * k, ex + side * 6 * k, ey + 1.8); }, 0.8);
}

function brow(ctx, C, ex, ey, side, kind) {
  const inner = ex - side * 5, outer = ex + side * 5;
  const yi = kind === 'worried' ? ey - 12 : kind === 'determined' ? ey - 8 : ey - 10;
  const yo = kind === 'worried' ? ey - 8.5 : kind === 'determined' ? ey - 11.5 : ey - 10;
  line(ctx, C.hairMid, 1.4, c => { c.moveTo(inner, yi); c.quadraticCurveTo(ex, Math.min(yi, yo) - 1.5, outer, yo); });
}

function mouth(ctx, C, kind, who) {
  if (kind === 'open' || kind === 'grin') {
    const h = kind === 'open' ? 6.5 : 4.5;
    shape(ctx, '#9e1f2b', c => { c.moveTo(-4.2, 14.5); c.quadraticCurveTo(0, 15.8, 4.2, 14.5); c.quadraticCurveTo(0, 14.5 + h * 1.2, -4.2, 14.5); });
    ell(ctx, 0, 14.5 + h * 0.75, 2.2, 1.2, '#ff8ab8');
    if (kind === 'grin') shape(ctx, '#ffffff', c => { c.moveTo(-3.4, 14.8); c.quadraticCurveTo(0, 16, 3.4, 14.8); c.lineTo(3, 16); c.quadraticCurveTo(0, 17, -3, 16); c.closePath(); });
  } else if (kind === 'o') {
    ell(ctx, 0, 16.5, 1.7, 2.1, '#9e1f2b');
  } else if (kind === 'flat') {
    line(ctx, C.mouth, 1.1, c => { c.moveTo(-2.4, 16.2); c.quadraticCurveTo(0, 15.6, 2.4, 16.2); });
  } else if (kind === 'wobbly') {
    line(ctx, C.mouth, 1.1, c => { c.moveTo(-3.5, 16.5); c.lineTo(-1.5, 15.5); c.lineTo(0.5, 16.6); c.lineTo(2.5, 15.5); c.lineTo(3.8, 16.3); });
  } else {
    line(ctx, C.mouth, 1.2, c => { c.moveTo(-3.2, 15.2); c.quadraticCurveTo(0, 17.8, 3.2, 15.2); });
  }
  if (who === 'roma' && kind !== 'open' && kind !== 'grin') ell(ctx, 0, 18, 2.4, 0.9, C.mouth, 0.55);
}

function face(ctx, C, who, o) {
  const outline = who === 'nurken'
    ? c => { c.moveTo(-18, -22); c.lineTo(-18, -2); c.bezierCurveTo(-18, 10, -9, 21, 0, 25); c.bezierCurveTo(9, 21, 18, 10, 18, -2); c.lineTo(18, -22); c.closePath(); }
    : c => { c.moveTo(-18, -22); c.lineTo(-18, 0); c.bezierCurveTo(-18, 12, -8, 21, 0, 23); c.bezierCurveTo(8, 21, 18, 12, 18, 0); c.lineTo(18, -22); c.closePath(); };
  ell(ctx, -18, 3, 3.2, 5, C.skin); ell(ctx, 18, 3, 3.2, 5, C.skin);
  ell(ctx, -18.5, 3, 1.4, 3, C.sh); ell(ctx, 18.5, 3, 1.4, 3, C.sh);
  shape(ctx, C.skin, outline);
  ctx.save(); ctx.beginPath(); outline(ctx); ctx.clip();
  ell(ctx, 0, -15, 24, 10, C.sh, 0.9);                          // тень от чёлки
  const ls = o.lightSide || -1;                                    // откуда свет (-1 слева)
  ell(ctx, -ls * 22, 8, 9, 26, C.sh, 0.8);
  ell(ctx, 0, 28, 14, 5, C.sh, 0.7);
  ctx.restore();
  // черты лица
  const k = C.eye;
  const ba = who === 'nurken' ? 0.35 : 0.7;
  if (o.blush !== false) { ell(ctx, -11.5, 9, 4.2, 2.1, C.blush, ba); ell(ctx, 11.5, 9, 4.2, 2.1, C.blush, ba); }
  eye(ctx, C, -9 * (k > 1 ? 1.04 : 1), 1, -1, o);
  eye(ctx, C, 9 * (k > 1 ? 1.04 : 1), 1, 1, o);
  brow(ctx, C, -9, 1, -1, o.brows);
  brow(ctx, C, 9, 1, 1, o.brows);
  line(ctx, C.sh2, 0.9, c => { c.moveTo(0.6, 8); c.lineTo(1.4, 10.8); c.lineTo(0, 11.3); });
  mouth(ctx, C, o.mouth, who);
  if (o.sweat) {
    shape(ctx, '#9fd8ff', c => { c.moveTo(21, -12); c.quadraticCurveTo(25, -5, 22.5, -3); c.quadraticCurveTo(19, -3, 21, -12); });
    ell(ctx, 21.6, -5.6, 0.7, 1, '#ffffff');
  }
}

function hairNurken(ctx, C, back) {
  if (back) {
    ell(ctx, 0, -13, 25, 22, C.hair);
    return;
  }
  // пушистый силуэт из «облачков»
  for (const [a, r] of [[-2.9, 7], [-2.5, 8], [-2.1, 8], [-1.7, 8.5], [-1.35, 8], [-1.0, 8], [-0.6, 7.5], [-0.25, 7]])
    ell(ctx, Math.cos(a) * 21, -12 + Math.sin(a) * 19, r, r * 0.9, C.hair);
  shape(ctx, C.hair, c => {
    c.moveTo(-24, -2); c.bezierCurveTo(-28, -38, 28, -38, 24, -2);
    const pts = [[19, -1], [16, -8], [12, -3], [8, -10], [4, -4], [0, -10], [-4, -4.5], [-8, -10], [-12, -3.5], [-15.5, -8.5], [-19, -1]];
    for (const [x, y] of pts) c.lineTo(x, y);
    c.closePath();
  });
  // пушистые бока
  ell(ctx, -20.5, -3, 5, 10, C.hair); ell(ctx, 20.5, -3, 5, 10, C.hair);
  shape(ctx, C.hair, c => { c.moveTo(-23, 2); c.lineTo(-17, 2); c.lineTo(-18.5, 10); c.closePath(); });
  shape(ctx, C.hair, c => { c.moveTo(23, 2); c.lineTo(17, 2); c.lineTo(18.5, 10); c.closePath(); });
  // торчащие пряди сверху
  shape(ctx, C.hair, c => { c.moveTo(-6, -31); c.lineTo(-11, -37); c.lineTo(-1, -32); c.closePath(); });
  shape(ctx, C.hair, c => { c.moveTo(4, -32); c.lineTo(10, -38); c.lineTo(9, -30); c.closePath(); });
  // пряди и блик
  for (const [x0, x1] of [[-14, -10], [-6, -3], [2, 4], [9, 12], [15, 16]])
    line(ctx, C.hairMid, 1.1, c => { c.moveTo(x0 * 0.7, -28); c.quadraticCurveTo(x0, -16, x1, -6); });
  line(ctx, C.hairHi, 1.5, c => { c.moveTo(-15, -24); c.quadraticCurveTo(-8, -30, -1, -28); }, 0.9);
  line(ctx, C.hairHi, 1.3, c => { c.moveTo(4, -28); c.quadraticCurveTo(10, -28, 14, -24); }, 0.8);
  for (const [x, y] of [[-17, -16], [-9, -20], [7, -21], [15, -15]])
    line(ctx, C.hairHi, 0.9, c => { c.moveTo(x, y); c.quadraticCurveTo(x + 2, y + 5, x + 1, y + 9); }, 0.6);
}

function hairRoma(ctx, C, part) {
  const grad = linear(ctx, 0, 20, 0, 70, [[0, C.hair], [0.55, C.hairMid], [0.8, C.tip], [1, C.tipHi]]);
  if (part === 'back') {
    shape(ctx, grad, c => { c.moveTo(-22, -12); c.bezierCurveTo(-27, 10, -29, 40, -27, 70); c.lineTo(27, 70); c.bezierCurveTo(29, 40, 27, 10, 22, -12); c.closePath(); });
    ell(ctx, 0, -12, 23, 22, C.hair);
    return;
  }
  if (part === 'top') {
    shape(ctx, C.hair, c => {
      c.moveTo(-21, 6); c.lineTo(-23.5, -12); c.ellipse(0, -12, 23.5, 22.5, 0, Math.PI, 0); c.lineTo(21, 6);
      c.lineTo(16, 4); c.quadraticCurveTo(11, -13, 0, -19); c.quadraticCurveTo(-11, -13, -16, 4); c.closePath();
    });
    line(ctx, C.hairMid, 1, c => { c.moveTo(0, -19); c.lineTo(0, -31); });
    for (const s of [-1, 1]) {
      line(ctx, C.hairMid, 1.1, c => { c.moveTo(s * 3, -24); c.quadraticCurveTo(s * 13, -16, s * 18, 4); });
      line(ctx, C.hairHi, 1.8, c => { c.moveTo(s * 3, -26); c.quadraticCurveTo(s * 9, -26.5, s * 14, -21); }, 0.85);
    }
    return;
  }
  // передние пряди на плечах (поверх куртки)
  for (const s of [-1, 1]) {
    shape(ctx, grad, c => {
      c.moveTo(s * 17, -4); c.bezierCurveTo(s * 23, 10, s * 24, 30, s * 23, 58);
      c.lineTo(s * 19, 66); c.lineTo(s * 16, 58); c.bezierCurveTo(s * 15, 36, s * 15, 14, s * 14, 2); c.closePath();
    });
    line(ctx, C.hairMid, 1, c => { c.moveTo(s * 18, 4); c.quadraticCurveTo(s * 20.5, 30, s * 19.5, 60); }, 0.8);
  }
}

// Портрет по пояс. o: { x, y, s, flip, eyes, mouth, brows, look:[dx,dy], sweat, blush, lightSide }
export function drawPortrait(ctx, who, o = {}) {
  const C = LOOK[who];
  o = { eyes: 'open', mouth: 'smile', brows: 'normal', ...o, who };
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s * (o.flip ? -1 : 1), o.s);
  if (o.tilt) ctx.rotate(o.tilt);
  if (who === 'roma') hairRoma(ctx, C, 'back'); else hairNurken(ctx, C, true);
  body(ctx, C, who);
  face(ctx, C, who, o);
  if (who === 'roma') { hairRoma(ctx, C, 'top'); hairRoma(ctx, C, 'front'); }
  else hairNurken(ctx, C, false);
  ctx.restore();
}

// обводка снаружи силуэта
export function outlineLayer(cv, color = '#0b0814') {
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  const img = ctx.getImageData(0, 0, w, h), d = img.data, o = hex(color);
  const a = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3] > 0 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (a[k]) continue;
    if ((x > 0 && a[k - 1]) || (x < w - 1 && a[k + 1]) || (y > 0 && a[k - w]) || (y < h - 1 && a[k + w])) {
      d[k * 4] = o[0]; d[k * 4 + 1] = o[1]; d[k * 4 + 2] = o[2]; d[k * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// контровой свет: пиксели на краю силуэта со стороны (dx, dy) красятся в цвет света
export function rimLight(cv, color, dx, dy = 0, { yMax = Infinity, skip = [] } = {}) {
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  const img = ctx.getImageData(0, 0, w, h), d = img.data, c = hex(color);
  const skipSet = new Set(skip.map(s => { const v = hex(s); return (v[0] << 16) | (v[1] << 8) | v[2]; }));
  const a = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3] > 0 ? 1 : 0;
  for (let y = 0; y < Math.min(h, yMax); y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!a[k]) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < w && ny >= 0 && ny < h && a[ny * w + nx]) continue;
    const key = (d[k * 4] << 16) | (d[k * 4 + 1] << 8) | d[k * 4 + 2];
    if (skipSet.has(key)) continue;
    d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2];
  }
  ctx.putImageData(img, 0, 0);
}

// пиксельный «штамп» из сетки символов
export function stamp(ctx, rows, x0, y0, pal, flip = false) {
  rows.forEach((row, y) => {
    const r = flip ? [...row].reverse() : [...row];
    r.forEach((ch, x) => { if (ch !== '.' && pal[ch]) { ctx.fillStyle = pal[ch]; ctx.fillRect(x0 + x, y0 + y, 1, 1); } });
  });
}
