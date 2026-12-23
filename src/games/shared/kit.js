// Набор для новых мини-игр: рисование, частицы, сообщения и отложенные события. Каркас экрана — GameShell.vue.
import { onBeforeUnmount } from 'vue';
import { bayer, makeCanvas } from '../../pixel/util.js';
import { store } from '../../store.js';

export const W = 162, H = 288;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const box = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

// картинка из строк: символ → цвет, вокруг — тёмная обводка в 1 пиксель
export function sprite(rows, pal, s = 1, out = '#140e1c') {
  const w = Math.max(...rows.map(r => r.length)) * s, h = rows.length * s, [c, x] = makeCanvas(w + 2, h + 2);
  const each = f => rows.forEach((r, j) => [...r].forEach((v, i) => { if (v !== '.' && v !== ' ') f(v, 1 + i * s, 1 + j * s); }));
  if (out) { x.fillStyle = out; each((v, i, j) => x.fillRect(i - 1, j - 1, s + 2, s + 2)); }
  each((v, i, j) => { x.fillStyle = pal[v]; x.fillRect(i, j, s, s); });
  return c;
}
// холст, нарисованный функцией
export function canvas(w, h, f) { const [c, x] = makeCanvas(w, h); f(x); return c; }
// поставить картинку центром в точку
export function put(ctx, c, x, y, { flip = false, rot = 0, k = 1, a = 1 } = {}) {
  if (!flip && !rot && k === 1 && a === 1) return ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2));
  ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(x), Math.round(y)); if (rot) ctx.rotate(rot); ctx.scale(flip ? -k : k, k); ctx.drawImage(c, -Math.round(c.width / 2), -Math.round(c.height / 2)); ctx.restore();
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// вертикальный градиент с пиксельным дизерингом (быстрый, для больших полотен)
export function gradient(w, h, cols, f = null) {
  return canvas(w, h, x => {
    const d = x.createImageData(w, h), C = cols.map(rgb);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = C[clamp(Math.floor(j / h * (C.length - 1) + bayer(i, j)), 0, C.length - 1)], o = (j * w + i) * 4;
      d.data[o] = c[0]; d.data[o + 1] = c[1]; d.data[o + 2] = c[2]; d.data[o + 3] = 255;
    }
    x.putImageData(d, 0, 0); f?.(x);
  });
}
// блестящий шарик: [тень, основной, светлый]
export function orb(r, [lo, mid, hi], f = null) {
  const n = r * 2 + 3, m = r + 1;
  return canvas(n, n, x => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const d = Math.hypot(i - m, j - m); if (d > r + .9) continue;
      const l = (i - m) * .7 + (j - m) * .9;
      x.fillStyle = d > r - .1 ? '#140e1c' : l > r * (.5 + bayer(i, j) * .4) ? lo : l < -r * (.55 + bayer(i, j) * .3) ? hi : mid; x.fillRect(i, j, 1, 1);
    }
    f?.(x, m); x.fillStyle = '#ffffff'; x.fillRect(m - Math.round(r * .5), m - Math.round(r * .55), Math.max(1, Math.round(r / 4)), Math.max(1, Math.round(r / 5)));
  });
}
export const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
export function digits(ctx, n, cx, cy, col, s = 1) { // число по центру точки
  const str = String(n), w = (str.length * 4 - 1) * s; ctx.fillStyle = col;
  [...str].forEach((ch, k) => [...DIG[+ch]].forEach((v, i) => { if (v === '1') ctx.fillRect(Math.round(cx - w / 2) + (k * 4 + i % 3) * s, Math.round(cy - 2.5 * s) + Math.floor(i / 3) * s, s, s); }));
}
export const HEART = sprite(['.pp.pp.', 'pPppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'], { p: '#ff5a8a', P: '#ffd0e0' });
export const strip = ctx => box(ctx, 'rgba(8,6,28,.78)', 0, 0, W, 15); // подложка под счётчики

// частицы
export function sparks() {
  let a = [];
  return {
    clear() { a = []; },
    pop(x, y, cols, n = 8, v = 40, g = 90) { for (let i = 0; i < n; i++) { const k = Math.random() * 6.28, q = v * (.4 + Math.random() * .8); a.push({ x, y, vx: Math.cos(k) * q, vy: Math.sin(k) * q - v * .3, t: .35 + Math.random() * .35, c: Array.isArray(cols) ? pick(cols) : cols, g }); } },
    step(dt) { for (const p of a) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.t -= dt; } a = a.filter(p => p.t > 0); },
    draw(ctx, dx = 0, dy = 0) { for (const p of a) box(ctx, p.c, p.x - dx, p.y - dy, 2, 2); }
  };
}
// сообщения и отложенные события — в игровом времени: на паузе стоят, при выходе ничего не выстрелит
export function useGame(hud, name, api = {}) {
  let jobs = [], msgT = 0;
  if (store.dev) window['__' + name] = { hud, ...api };
  onBeforeUnmount(() => { if (window['__' + name]?.hud === hud) delete window['__' + name]; });
  return {
    say(m, s = 1.3) { hud.msg = m; msgT = s; },
    later(fn, s) { jobs.push({ fn, t: s }); },
    clear() { jobs = []; msgT = 0; hud.msg = ''; },
    tick(dt) {
      if (msgT > 0 && (msgT -= dt) <= 0) hud.msg = '';
      for (const j of jobs) j.t -= dt;
      const due = jobs.filter(j => j.t <= 0); if (due.length) { jobs = jobs.filter(j => j.t > 0); due.forEach(j => j.fn()); }
    }
  };
}
