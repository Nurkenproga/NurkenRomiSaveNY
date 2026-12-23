<script setup>
// День 21 · «Чемодан» — блок-пазл (block blast): перетащи вещи в чемодан 8×8, полный ряд или столбец упаковывается и освобождает место.
// «Важные вещи» лежат в чемодане с начала — их надо упаковать, закрыв ряд. Не влезает — «перетряхнуть» (2 раза, но минус звезда).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, digits, HEART } from './shared/kit.js';
import { light, garland, catSit, fir } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const N = 8, C = 16, X0 = 17, Y0 = 56, TY = 238, TS = 12;
// вещь: форма f, цвета [тень, основной, свет], art — детали в координатах «базовой» формы; turn: 1 — повернуть на 90°, 2 — на 180°, -1 — зеркало
const hearts = (x, c, a, b) => { box(x, c, a, b, 3, 3); box(x, c, a + 4, b, 3, 3); box(x, c, a, b + 2, 7, 2); box(x, c, a + 1, b + 4, 5, 1); box(x, c, a + 2, b + 5, 3, 1); box(x, c, a + 3, b + 6, 1, 1); };
const SOCK = { n: 'Носочки', c: ['#b83a58', '#f2647e', '#ffb4c2'], art: x => { box(x, '#fff4f0', 1, 1, 7, 14); for (let i = 2; i < 14; i += 3) box(x, '#e0c4c8', 1, i, 7, 1); box(x, '#fff4f0', 25, 1, 6, 14); box(x, '#e0c4c8', 25, 1, 1, 14); for (const [a, b] of [[12, 4], [18, 4], [15, 8], [21, 8], [12, 11], [18, 11]]) box(x, '#ffffff', a, b, 2, 2); } };
const SCARF = { n: 'Шарф', c: ['#a8241e', '#e0483a', '#ff9a8a'], art: x => { for (let i = 9; i < 56; i += 12) { box(x, '#fff0e0', i, 1, 4, 14); box(x, '#d8b8a8', i + 3, 1, 1, 14); } for (const a of [1, 57]) for (let j = 1; j < 15; j += 3) { box(x, '#ffd0b8', a, j, 6, 2); box(x, '#7a1a1a', a, j + 2, 6, 1); } } };
const CHARGE = { n: 'Зарядка', c: ['#4a5688', '#7f8fc8', '#c4d0fa'], art: x => { box(x, '#ffffff', 3, 3, 12, 10); box(x, '#c4cce4', 3, 11, 12, 2); box(x, '#ffb52a', 9, 4, 2, 3); box(x, '#ffb52a', 7, 7, 4, 1); box(x, '#ffb52a', 7, 8, 2, 3); for (let i = 15; i < 38; i++) box(x, '#ffffff', i, 7 + Math.round(Math.sin(i * .55) * 3), 1, 2); box(x, '#ffffff', 37, 5, 5, 6); box(x, '#3a4470', 42, 6, 3, 4); } };
const NOTES = { n: 'Конспекты', c: ['#a8761e', '#f2c04a', '#ffeaa8'], art: x => { box(x, '#c8902a', 6, 2, 1, 28); for (let j = 4; j < 30; j += 5) { box(x, '#ffffff', 1, j, 5, 2); box(x, '#6a4a1a', 5, j, 2, 2); } box(x, '#fffaf0', 10, 6, 18, 11); box(x, '#8a7ad0', 12, 8, 12, 1); box(x, '#8a7ad0', 12, 11, 14, 1); box(x, '#8a7ad0', 12, 14, 8, 1); hearts(x, '#e0506e', 16, 20); } };
const SWEATER = { n: 'Свитер', c: ['#1f6a4a', '#3fae78', '#8ae8b8'], art: x => { box(x, '#1f6a4a', 11, 7, 1, 24); box(x, '#1f6a4a', 36, 7, 1, 24); box(x, '#1f6a4a', 18, 0, 12, 4); box(x, '#fff4ea', 19, 1, 10, 2); for (let i = 1; i < 47; i++) if (i !== 11 && i !== 36) { box(x, '#fff4ea', i, 9 + (i & 3 ? i % 4 === 2 ? 2 : 1 : 0), 1, 1); box(x, '#e0384f', i, 13, 1, 1); } for (const [a, b, w, h] of [[23, 16, 2, 9], [19, 20, 10, 1], [20, 17, 2, 2], [26, 17, 2, 2], [20, 22, 2, 2], [26, 22, 2, 2]]) box(x, '#fff4ea', a, b, w, h); box(x, '#fff4ea', 1, 28, 10, 3); box(x, '#fff4ea', 37, 28, 10, 3); for (let i = 12; i < 36; i += 2) box(x, '#2a8a5e', i, 28, 1, 3); } };
const LUKUM = { n: 'Коробка лукума', big: 1, c: ['#8a3a8a', '#c868d0', '#ffc0ff'], art: x => { for (let j = 5; j < 46; j += 8) for (let i = 5 + (j >> 3 & 1) * 4; i < 46; i += 8) box(x, '#e8a0ec', i, j, 2, 2); box(x, '#ffd25a', 21, 1, 6, 46); box(x, '#ffd25a', 1, 21, 46, 6); box(x, '#c8902a', 26, 1, 1, 46); box(x, '#c8902a', 1, 26, 46, 1); box(x, '#fff0b0', 21, 1, 1, 46); for (const a of [10, 25]) { box(x, '#a8761e', a, 14, 13, 10); box(x, '#ffe28a', a + 1, 15, 11, 8); box(x, '#c8902a', a + 4, 17, 5, 4); } box(x, '#a8761e', 20, 17, 8, 8); box(x, '#fff0b0', 21, 18, 6, 6); } };
const JEANS = { n: 'Джинсы', c: ['#1c3f8a', '#3f78d0', '#9fc8ff'], art: x => { box(x, '#2a5aa8', 1, 1, 46, 5); box(x, '#ffc85a', 1, 6, 46, 1); for (const a of [6, 16, 30, 40]) box(x, '#8ab4f0', a, 1, 2, 6); box(x, '#ffd25a', 23, 2, 2, 3); box(x, '#1c3f8a', 23, 7, 1, 9); for (const a of [5, 31]) { box(x, '#ffc85a', a, 9, 12, 1); box(x, '#ffc85a', a, 9, 1, 5); box(x, '#ffc85a', a + 11, 9, 1, 5); } for (const a of [8, 40]) for (let j = 16; j < 27; j += 3) box(x, '#ffc85a', a, j, 1, 2); box(x, '#9fc8ff', 1, 27, 14, 4); box(x, '#9fc8ff', 33, 27, 14, 4); } };
const BOOT = { n: 'Ботинок', c: ['#5a3424', '#a86a40', '#e0a878'], art: x => { box(x, '#fff0dc', 0, 0, 16, 9); for (const [a, b] of [[2, 2], [6, 5], [10, 2], [13, 6]]) box(x, '#dcc0a0', a, b, 2, 2); for (let j = 13; j < 34; j += 5) { box(x, '#ffe0a0', 7, j, 7, 1); box(x, '#5a3424', 6, j - 1, 1, 3); box(x, '#5a3424', 14, j - 1, 1, 3); } box(x, '#c8885a', 20, 35, 9, 5); box(x, '#3a2420', 0, 43, 32, 5); box(x, '#6a4838', 0, 43, 32, 1); for (let i = 2; i < 32; i += 5) box(x, '#140e1c', i, 46, 3, 2); } };
const SLIPPER = { n: 'Тапок-котик', c: ['#c89ab0', '#ffe4ec', '#ffffff'], art: x => { box(x, '#ff9ab8', 2, 2, 11, 13); box(x, '#ffc4d6', 2, 2, 11, 2); box(x, '#e06a90', 0, 28, 48, 4); for (const a of [27, 40]) { box(x, '#c89ab0', a - 1, 17, 6, 1); box(x, '#ff9ab8', a, 18, 4, 3); } box(x, '#2a1d3a', 29, 22, 2, 2); box(x, '#2a1d3a', 40, 22, 2, 2); box(x, '#ff6a8a', 34, 24, 3, 1); box(x, '#ff6a8a', 35, 25, 1, 1); for (const a of [25, 43]) box(x, '#ffb0c4', a, 25, 3, 1); } };
const SHIRT = { n: 'Футболка', c: ['#1a7a8a', '#3fc0d0', '#b0f4ff'], art: x => { box(x, '#1a7a8a', 15, 5, 1, 11); box(x, '#1a7a8a', 32, 5, 1, 11); box(x, '#1a7a8a', 19, 0, 10, 4); box(x, '#e8ffff', 20, 0, 8, 3); box(x, '#e8ffff', 1, 12, 13, 2); box(x, '#e8ffff', 34, 12, 13, 2); hearts(x, '#fff0f4', 20, 10); hearts(x, '#ff5a8a', 20, 9); box(x, '#e8ffff', 17, 28, 14, 1); } };
const LAMPS = { n: 'Гирлянда', c: ['#2a2260', '#4c3f9a', '#8a7ad8'], art: x => { for (let i = 2; i < 46; i++) { const y = i < 24 ? 7 + Math.round(Math.sin(i * .4) * 3) : 23 + Math.round(Math.sin(i * .4) * 3); box(x, '#7de0a0', i, y, 1, 1); } box(x, '#7de0a0', 24, 8, 1, 14); [[4, 9], [11, 4], [18, 9], [24, 14], [26, 25], [33, 20], [40, 25]].forEach(([a, b], i) => { const c = ['#ff5a7a', '#ffe95a', '#7ad8ff', '#7dd05a'][i & 3]; box(x, '#1a1440', a - 1, b - 1, 6, 6); box(x, c, a, b, 4, 4); box(x, '#ffffff', a, b, 1, 1); }); } };
const CANE = { n: 'Карамельная трость', big: 1, c: ['#c4b0b8', '#fff6f4', '#ffffff'], art: x => { for (let i = 18; i < 46; i += 10) box(x, '#e0384f', i, 1, 5, 14); for (let j = 18; j < 46; j += 10) box(x, '#e0384f', 1, j, 14, 5); for (let k = 0; k < 15; k++) if (k > 3 && k < 11) box(x, '#e0384f', k, 14 - k, 4, 1); box(x, '#3fae78', 5, 33, 9, 3); box(x, '#2a7a54', 3, 36, 4, 4); } };
const LIPS = { n: 'Помада', c: ['#c8a0d0', '#f0d4f8', '#ffffff'], art: x => { box(x, '#3a2a50', 5, 8, 6, 6); box(x, '#ffd25a', 5, 7, 6, 2); box(x, '#ff3a6a', 6, 3, 4, 4); box(x, '#ff3a6a', 7, 2, 3, 1); box(x, '#ffb0c4', 6, 3, 1, 3); } };
const spin = f => f[0].split('').map((_, x) => f.map(r => r[x]).reverse().join(''));
const thing = (o, f, turn = 0) => ({ ...o, base: f, turn, f: turn === 1 ? spin(f) : turn === 2 ? [...f].reverse().map(r => [...r].reverse().join('')) : turn === -1 ? f.map(r => [...r].reverse().join('')) : f });
const THINGS = [thing(SOCK, ['11']), thing(SOCK, ['11'], 1), thing(SCARF, ['1111']), thing(SCARF, ['1111'], 1), thing(CHARGE, ['111']), thing(CHARGE, ['111'], 1), thing(NOTES, ['11', '11']), thing(SWEATER, ['111', '111']), thing(SWEATER, ['111', '111'], 1), thing(LUKUM, ['111', '111', '111']), thing(JEANS, ['111', '101']),
  thing(BOOT, ['10', '10', '11']), thing(BOOT, ['10', '10', '11'], -1), thing(SLIPPER, ['100', '111']), thing(SLIPPER, ['100', '111'], -1), thing(SHIRT, ['111', '010']), thing(SHIRT, ['111', '010'], 2), thing(LAMPS, ['110', '011']), thing(LAMPS, ['110', '011'], 1), thing(CANE, ['111', '100', '100']), thing(CANE, ['111', '100', '100'], 2), thing(LIPS, ['1'])
].map(fill);
// мелочи, которые уже лежат в чемодане
const BITS = [{ n: 'мандарин', c: ['#5a78b8', '#86a8e0', '#c4dcff'], art: x => { box(x, '#d9681c', 4, 5, 8, 8); box(x, '#ff9a3a', 4, 5, 7, 7); box(x, '#ffc87a', 5, 6, 2, 2); box(x, '#3f9a5c', 7, 3, 4, 2); } }, { n: 'конфета', c: ['#5a78b8', '#86a8e0', '#c4dcff'], art: x => { box(x, '#ff5a8a', 5, 5, 6, 6); box(x, '#ffffff', 7, 5, 2, 6); box(x, '#ffb0c8', 2, 4, 2, 8); box(x, '#ffb0c8', 12, 4, 2, 8); box(x, '#ff5a8a', 4, 6, 1, 4); box(x, '#ff5a8a', 11, 6, 1, 4); } }, { n: 'варежка', c: ['#5a78b8', '#86a8e0', '#c4dcff'], art: x => { box(x, '#e0384f', 5, 3, 6, 8); box(x, '#e0384f', 11, 6, 2, 4); box(x, '#ffffff', 5, 11, 6, 2); box(x, '#ffffff', 7, 6, 2, 2); } }, { n: 'шарик', c: ['#5a78b8', '#86a8e0', '#c4dcff'], art: x => { box(x, '#a06ae8', 4, 5, 8, 7); box(x, '#a06ae8', 5, 4, 6, 9); box(x, '#dcc0ff', 5, 6, 2, 2); box(x, '#ffd25a', 7, 2, 2, 2); box(x, '#ffd25a', 4, 8, 8, 1); } }].map(o => fill(thing(o, ['1'])));
function fill(o) { o.w = o.f[0].length; o.h = o.f.length; o.cells = o.f.flatMap((r, y) => [...r].map((v, x) => v === '1' ? [x, y] : null).filter(Boolean)); return o; }
// цельная картинка вещи: мягкий силуэт со светом сверху + детали; mini — для полки
function paint(o) {
  if (o.im) return o.im; const has = (x, y) => o.f[y]?.[x] === '1', [lo, mid, hi] = o.c;
  o.im = canvas(o.w * C, o.h * C, x => {
    for (const [a, b] of o.cells) box(x, mid, a * C, b * C, C, C);
    x.save(); x.globalCompositeOperation = 'source-atop'; const bw = o.base[0].length * C, bh = o.base.length * C; if (o.turn === 1) { x.translate(bh, 0); x.rotate(Math.PI / 2); } if (o.turn === 2) { x.translate(bw, bh); x.rotate(Math.PI); } if (o.turn === -1) { x.translate(bw, 0); x.scale(-1, 1); } o.art(x); x.restore();
    for (const [a, b] of o.cells) {
      const X = a * C, Y = b * C, u = !has(a, b - 1), d = !has(a, b + 1), l = !has(a - 1, b), r = !has(a + 1, b);
      if (u) { x.globalAlpha = .55; box(x, hi, X, Y + 1, C, 1); x.globalAlpha = 1; box(x, '#1a1024', X, Y, C, 1); } if (l) { x.globalAlpha = .35; box(x, hi, X + 1, Y, 1, C); x.globalAlpha = 1; box(x, '#1a1024', X, Y, 1, C); }
      if (d) { x.globalAlpha = .7; box(x, lo, X, Y + C - 3, C, 2); x.globalAlpha = 1; box(x, '#1a1024', X, Y + C - 1, C, 1); } if (r) { x.globalAlpha = .5; box(x, lo, X + C - 2, Y, 1, C); x.globalAlpha = 1; box(x, '#1a1024', X + C - 1, Y, 1, C); }
      for (const [p, q, cx, cy, sx, sy] of [[u, l, X, Y, 1, 1], [u, r, X + C - 1, Y, -1, 1], [d, l, X, Y + C - 1, 1, -1], [d, r, X + C - 1, Y + C - 1, -1, -1]]) if (p && q) { x.clearRect(cx, cy, 1, 1); x.clearRect(cx + sx, cy, 1, 1); x.clearRect(cx, cy + sy, 1, 1); box(x, '#1a1024', cx + sx, cy + sy, 1, 1); }
    }
  });
  o.mini = canvas(o.w * TS, o.h * TS, x => { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(o.im, 0, 0, o.w * TS, o.h * TS); }); return o.im;
}
const LEVELS = [
  { name: 'Первые вещи', text: 'Тащи вещи снизу в чемодан. Полный ряд или столбец упаковывается, и место снова свободно!', lines: 5, must: 0, pre: 0, big: 0 },
  { name: 'Важные вещи', text: 'Паспорт, билет, подарки… Закрой ряд с важной вещью, чтобы её упаковать.', lines: 4, must: 4, pre: 0, big: 0 },
  { name: 'Гора одежды', text: 'Вещи стали крупнее. Совсем не влезает — перетряхни чемодан, но это минус звезда.', lines: 11, must: 0, pre: 8, big: 1 },
  { name: 'Подарки для Нуркена', text: 'Подарки лежат в самых неудобных местах. Два ряда сразу — двойные очки!', lines: 8, must: 8, pre: 6, big: 1 },
  { name: 'Завтра самолёт', text: 'Последний рывок: чемодан должен закрыться! Алматы ждёт ♥', lines: 16, must: 8, pre: 10, big: 1 }
];
const hud = reactive({ hearts: 0, lines: 0, must: 0, score: 0, shakes: 2, msg: '' });
let grid = [], tray = [], drag = null, flash = [], done = false, used = 0, stuck = false, wob = 0, run = 0, pid = 0, shut = -1, packed = [], land = [], fly = [], plus = [], cheer = 0, came = 0;
const fx = sparks();
const cfg = () => g.ui.endless ? { lines: Infinity, must: 0, pre: 0, big: 1 } : g.L();
const at = (x, y) => grid[y * N + x], fits = (o, gx, gy) => o.cells.every(([x, y]) => gx + x >= 0 && gy + y >= 0 && gx + x < N && gy + y < N && !at(gx + x, gy + y));
const spots = o => { const a = []; for (let y = 0; y <= N - o.h; y++) for (let x = 0; x <= N - o.w; x++) if (fits(o, x, y)) a.push([x, y]); return a; };
function deal() {
  const pool = THINGS.filter(o => cfg().big || !o.big); let k = 0; do { tray = [0, 1, 2].map(() => pick(pool)); } while (++k < 40 && !tray.every(o => spots(o).length)); // стараемся, чтобы влезали все три
  if (!tray.some(o => spots(o).length)) tray[0] = THINGS[THINGS.length - 1]; came = 0;
}
function reset() {
  S.clear(); fx.clear(); const L = cfg(); grid = Array(N * N).fill(null); drag = null; flash = []; done = false; used = 0; stuck = false; wob = 0; run = 0; shut = -1; packed = []; land = []; fly = []; plus = []; cheer = 0; came = 0;
  Object.assign(hud, { lines: 0, must: 0, score: 0, shakes: g.ui.endless ? 1 : 2 });
  const free = grid.map((_, i) => i).sort(() => Math.random() - .5); free.splice(0, L.must).forEach((i, k) => { grid[i] = { must: k % 4 }; }); free.splice(0, L.pre).forEach(i => { grid[i] = { o: pick(BITS), sx: 0, sy: 0, id: ++pid }; }); deal();
}
const g = useLevels(21, LEVELS, { reset });
const S = useGame(hud, 'case', { g, place, shake, spots, st: () => ({ grid, tray, done, stuck, used }) });
function place(i, gx, gy) {
  const o = tray[i]; if (!o || done || !fits(o, gx, gy)) return false;
  pid++; for (const [x, y] of o.cells) { grid[(gy + y) * N + gx + x] = { o, sx: x, sy: y, id: pid }; land.push({ k: (gy + y) * N + gx + x, t: .18 }); } tray[i] = null; hud.score += o.cells.length; sfx('drop');
  const rows = [], cols = []; for (let k = 0; k < N; k++) { if ([...Array(N).keys()].every(q => at(q, k))) rows.push(k); if ([...Array(N).keys()].every(q => at(k, q))) cols.push(k); }
  const n = rows.length + cols.length;
  if (n) {
    const cl = new Set(); rows.forEach(y => { for (let x = 0; x < N; x++) cl.add(y * N + x); }); cols.forEach(x => { for (let y = 0; y < N; y++) cl.add(y * N + x); });
    for (const k of cl) { const q = grid[k], x = X0 + (k % N + .5) * C, y = Y0 + (Math.floor(k / N) + .5) * C; if (q.must !== undefined) { const slot = hud.must++; fly.push({ m: q.must, x, y, t: 0, slot }); sfx('gold'); } else flash.push({ q, x, y, t: .4 + ((k % N) + Math.floor(k / N)) * .022 }); grid[k] = null; fx.pop(x, y, q.o ? [q.o.c[1], q.o.c[2]] : '#ffd25a', 3, 50); }
    run++; hud.lines += n; const add = n * n * 10 + (run > 1 ? run * 5 : 0); hud.score += add; cheer = 1; plus.push({ n: add, x: X0 + (gx + o.w / 2) * C, y: Y0 + (gy + o.h / 2) * C, t: 1 }); sfx('merge', Math.min(8, n * 2 + run)); S.say(n > 2 ? 'Всё утрамбовала!!' : n > 1 ? 'Сразу два ряда!' : run > 2 ? `Подряд ×${run}!` : `${o.n} — влезло!`, .9);
  } else run = 0;
  if (tray.every(v => !v)) deal();
  const L = cfg(); if (hud.lines >= L.lines && hud.must >= L.must) { done = true; S.say('Всё! Закрываем…', 1.2); S.later(() => { shut = 0; sfx('whoosh'); }, .5); S.later(() => g.clear(used === 0 ? 3 : used === 1 ? 2 : 1), 3.3); return true; }
  check(); return true;
}
function check() {
  stuck = !tray.some(o => o && spots(o).length); if (!stuck) return;
  if (hud.shakes > 0) { S.say('Не влезает! Перетряхни чемодан', 2.5); sfx('wrong'); } else { done = true; sfx('wrong'); S.say('Больше не влезает…'); S.later(() => g.ui.endless ? g.over(hud.score) : g.fail(), 1.4); }
}
function shake() { if (hud.shakes <= 0 || done) return; hud.shakes--; used++; wob = .5; sfx('whoosh'); const a = grid.map((q, i) => q?.o ? i : -1).filter(i => i >= 0).sort(() => Math.random() - .5); a.slice(0, Math.ceil(a.length * .45)).forEach(i => { flash.push({ q: grid[i], x: X0 + (i % N + .5) * C, y: Y0 + (Math.floor(i / N) + .5) * C, t: .7, vx: (Math.random() - .5) * 160, vy: -90 - Math.random() * 60 }); grid[i] = null; }); deal(); check(); if (!stuck) S.say('Стало просторнее!'); }

const target = () => { const o = tray[drag.i], gx = Math.round((drag.x - o.w * C / 2 - X0) / C), gy = Math.round((drag.y - 26 - o.h * C - Y0) / C + .5); return [gx, gy]; };
function down(p) { if (done || p.y < TY - 34) return; const i = clamp(Math.floor(p.x / 54), 0, 2); if (tray[i]) { drag = { i, ...p, t: 0 }; sfx('pop'); } }
function move(p) { if (drag) Object.assign(drag, p); }
function up() { if (!drag) return; const d = drag, [x, y] = target(); drag = null; if (!place(d.i, x, y) && y > -2 && y < N) sfx('turn'); }

// ---- рисование: спальня вечером, чемодан, полка с вещами ----
let bg = null, A = null, open = null, lid = null, cat = null;
const FLOWER = ['#e898b0', '#f0b0c0'];
function make() {
  A = [sprite(['nnnnnnnnn', 'nnnyyynnn', 'nnynnnynn', 'nnynynynn', 'nnynnnynn', 'nnnyyynnn', 'nnnnnnnnn', 'nnyyyyynn', 'nnnnnnnnn', 'nnnyyynnn', 'nnnnnnnnn'], { n: '#2a3f8a', y: '#ffd25a' }), sprite(['wwwwwwwwwww', 'bbbbbbwbbbb', 'wwwwwwwwwww', 'wkkkwwwkwkw', 'wwwwrwwkwkw', 'wkkrrrwkwkw', 'wwwwrwwkwkw', 'wwwwwwwwwww'], { w: '#ffffff', b: '#5a8ad8', k: '#3a3050', r: '#e0384f' }), sprite(['.yyy.yyy.', '.y.yyy.y.', 'rrrryrrrr', 'yyyyyyyyy', 'Rrrryrrrr', 'Rrrryrrrr', 'Rrrryrrrr', 'Rrrryrrrr'], { r: '#e0384f', R: '#ff7a88', y: '#ffd25a' }), HEART];
  bg = gradient(W, H, ['#241a4e', '#33245e', '#46306a', '#5a3c6e'], x => {
    for (let y = 18; y < 206; y += 16) for (let i = y / 16 % 2 * 8; i < W; i += 16) { box(x, 'rgba(255,220,250,.06)', i, y, 3, 1); box(x, 'rgba(255,220,250,.06)', i + 1, y - 1, 1, 3); }
    // окно с ночным городом — видно, когда чемодан закрыт
    box(x, '#140e1c', 97, 19, 54, 32); box(x, '#c8a08a', 98, 20, 52, 32); box(x, '#26306e', 101, 23, 46, 29); for (const [a, b] of [[105, 26], [113, 30], [120, 25], [131, 28], [142, 25], [138, 33]]) box(x, '#ffffff', a, b, 1, 1); for (let i = 0; i < 46; i += 6) box(x, '#141a48', 101 + i, 42 - (i * 7 % 9), 5, 12); for (let i = 0; i < 9; i++) box(x, '#ffcf7a', 103 + i * 5, 43 + i * 3 % 5, 1, 1); box(x, '#c8a08a', 123, 23, 2, 29);
    // кровать с пледом
    box(x, '#140e1c', 0, 205, W, 83); for (let y = 206; y < H; y += 10) for (let i = 0; i < W; i += 10) box(x, FLOWER[(i + y - 6) / 10 & 1], i, y, 10, 10); box(x, '#ffd8e0', 0, 206, W, 2); for (let y = 211; y < H; y += 20) for (let i = 5; i < W; i += 20) { box(x, '#ffffff', i - 1, y, 3, 1); box(x, '#ffffff', i, y - 1, 1, 3); }
    // полка-полотенце, где лежат вещи
    x.globalAlpha = .28; box(x, '#5a2a4a', 4, 212, 154, 52); x.globalAlpha = 1; for (const a of [3, 56, 109]) { box(x, '#fff4ea', a, 210, 50, 52); box(x, '#e8d4c8', a, 260, 50, 2); box(x, '#ffc4d0', a + 2, 212, 46, 1); box(x, '#ffc4d0', a + 2, 258, 46, 1); box(x, '#ffc4d0', a + 2, 212, 1, 47); box(x, '#ffc4d0', a + 47, 212, 1, 47); }
  });
  const shell = (x, a, b, w, h) => { box(x, '#140e1c', a + 2, b - 1, w - 4, h + 2); box(x, '#140e1c', a, b + 1, w, h - 2); box(x, '#9a3f50', a + 1, b, w - 2, h); };
  open = canvas(W, 210, x => { // раскрытый чемодан: крышка с фото и кармашком, подкладка 8×8
    shell(x, 10, 18, 142, 36); box(x, '#d06a74', 12, 18, 138, 2); box(x, '#e8c8b0', 16, 23, 130, 28); for (let i = 18; i < 146; i += 8) for (let y = 25; y < 38; y += 6) box(x, '#dcb8a0', i + (y % 4) , y, 2, 2);
    for (const [a, b, c, d] of [[22, 24, '#4a9ae0', '#ffffff'], [44, 25, '#ff9a6a', '#7a4a8a'], [120, 24, '#3fae78', '#fff4d8']]) { box(x, '#b88a74', a + 1, b + 1, 17, 12); box(x, '#ffffff', a, b, 17, 12); box(x, c, a + 1, b + 1, 15, 8); box(x, d, a + 3, b + 5, 11, 4); box(x, d, a + 6, b + 3, 4, 3); }
    shell(x, 8, 51, 146, 146); box(x, '#d06a74', 10, 51, 142, 2); box(x, '#6a2638', 10, 192, 142, 4); for (let i = 14; i < 150; i += 5) { box(x, '#c8707e', i, 188, 3, 1); }
    for (const a of [9, 144]) for (const b of [51, 187]) { box(x, '#a8761e', a, b, 9, 9); box(x, '#f2c46b', a, b, 8, 8); box(x, '#fff0b0', a + 1, b + 1, 2, 2); box(x, '#a8761e', a + 5, b + 5, 2, 2); }
    box(x, '#140e1c', X0 - 2, Y0 - 2, N * C + 4, N * C + 4); box(x, '#33234a', X0 - 1, Y0 - 1, N * C + 2, N * C + 2); for (let i = 0; i < N * N; i++) { const a = X0 + i % N * C, b = Y0 + Math.floor(i / N) * C; box(x, (i + Math.floor(i / N)) % 2 ? '#443060' : '#3b2956', a, b, C, C); box(x, '#573f78', a, b, 1, 1); box(x, '#573f78', a + 8, b + 8, 1, 1); }
    for (let k = 1; k < N; k++) { box(x, '#2c1e42', X0 + k * C, Y0, 1, N * C); box(x, '#2c1e42', X0, Y0 + k * C, N * C, 1); }
    box(x, '#140e1c', 62, 196, 38, 9); box(x, '#c08a54', 64, 197, 34, 5); box(x, '#e0b07c', 64, 197, 34, 1); box(x, '#46306a', 69, 197, 24, 3);
    for (const a of [30, 122]) { box(x, '#140e1c', a - 1, 191, 12, 10); box(x, '#f2c46b', a, 192, 10, 8); box(x, '#fff0b0', a, 192, 10, 1); box(x, '#a8761e', a + 4, 195, 2, 3); }
  });
  lid = canvas(146, 146, x => { // крышка снаружи, с наклейками
    shell(x, 0, 0, 146, 146); box(x, '#d06a74', 2, 0, 142, 2); box(x, '#6a2638', 2, 141, 142, 4); for (const a of [34, 106]) { box(x, '#6a2638', a, 0, 7, 145); box(x, '#c08a54', a, 0, 5, 145); box(x, '#e0b07c', a, 0, 1, 145); } for (const a of [1, 136]) for (const b of [0, 136]) { box(x, '#a8761e', a, b, 9, 9); box(x, '#f2c46b', a, b, 8, 8); }
    x.drawImage(fir(26, 10), 8, 90); box(x, '#ffffff', 48, 20, 50, 30); box(x, '#4a9ae0', 50, 22, 46, 26); box(x, '#ffffff', 56, 36, 8, 10); box(x, '#ffffff', 58, 32, 4, 5); box(x, '#e0384f', 59, 28, 2, 5); box(x, '#d8e8ff', 70, 38, 24, 8); box(x, '#ffffff', 76, 31, 10, 8); box(x, '#ffffff', 80, 27, 3, 5);
    x.drawImage(HEART, 114, 30, 18, 16); box(x, '#ffe28a', 54, 78, 40, 24); box(x, '#c8902a', 54, 100, 40, 2); const txt = ['101110111010101', '101010101011101', '111010101010101']; x.fillStyle = '#7a3a1e'; [['010101111101101', 58], ['100100100100111', 66], ['010101111101101', 74], ['010010010010010', 82]].forEach(([q, a]) => [...q].forEach((v, i) => { if (v === '1' && a < 80) x.fillRect(a + i % 3 * 2, 85 + Math.floor(i / 3) * 2, 2, 2); })); x.drawImage(HEART, 82, 86);
    box(x, '#3fae78', 12, 56, 16, 16); box(x, '#ffffff', 14, 58, 12, 12); x.drawImage(A[2], 15, 59); box(x, '#ff8ab0', 116, 66, 20, 14); box(x, '#ffffff', 118, 68, 16, 10); x.drawImage(A[1], 119, 68);
  });
  cat = [catSit(1, 4), catSit(1, 4, true)];
}
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
function card(ctx, m, x, y, t) { box(ctx, '#1a1024', x, y, C, C); box(ctx, '#f8e6c0', x + 1, y + 1, C - 2, C - 2); box(ctx, '#fffaf0', x + 1, y + 1, C - 2, 1); box(ctx, '#d8ac68', x + 1, y + C - 3, C - 2, 2); const s = (t * 14 + x + y) % 60; if (s < 12) { ctx.globalAlpha = .6; box(ctx, '#ffffff', x + 1 + s, y + 1, 2, C - 2); ctx.globalAlpha = 1; } put(ctx, A[m], x + 8, y + 8); }
function slice(ctx, q, x, y, k = 1) { const im = paint(q.o), s = Math.round(C * k); ctx.drawImage(im, q.sx * C, q.sy * C, C, C, Math.round(x + (C - s) / 2), Math.round(y + (C - s) / 2), s, s); }
function cells(ctx, t, wx) {
  for (let i = 0; i < N * N; i++) { const q = grid[i]; if (!q) continue; const gx = i % N, gy = Math.floor(i / N), x = X0 + gx * C + wx, y = Y0 + gy * C; if (q.must !== undefined) { card(ctx, q.must, x, y, t); continue; }
    const l = land.find(v => v.k === i); slice(ctx, q, x, y + (l ? -Math.round(Math.sin(l.t / .18 * 3.14) * 2) : 0)); if (l) { ctx.globalAlpha = l.t * 2.5; box(ctx, '#ffffff', x, y, C, C); ctx.globalAlpha = 1; }
    // от вещи упаковали часть — подвести край
    const cutAt = (dx, dy) => q.o.f[q.sy + dy]?.[q.sx + dx] === '1' && at(gx + dx, gy + dy)?.id !== q.id; if (cutAt(1, 0)) box(ctx, '#1a1024', x + C - 1, y, 1, C); if (cutAt(-1, 0)) box(ctx, '#1a1024', x, y, 1, C); if (cutAt(0, 1)) box(ctx, '#1a1024', x, y + C - 1, C, 1); if (cutAt(0, -1)) box(ctx, '#1a1024', x, y, C, 1); }
}
const lidSlot = i => [24 + (i % 8) * 16, 40];
function draw(ctx, t, dt) {
  if (!bg) make(); const play = g.ui.phase === 'play';
  if (play) { S.tick(dt); wob = Math.max(0, wob - dt); if (shut >= 0) { const p = shut; shut += dt; if (p < 1 && shut >= 1) { sfx('thud'); wob = .25; fx.pop(81, 196, ['#ffffff', '#ffd8e0'], 30, 90); S.say('Рома: Есть! Закрылся!', 2); } if (p < 1.35 && shut >= 1.35) sfx('tick', 4); if (p < 1.55 && shut >= 1.55) { sfx('open'); fx.pop(35, 196, '#ffd25a', 8); fx.pop(127, 196, '#ffd25a', 8); } } }
  fx.step(dt); cheer = Math.max(0, cheer - dt); came += dt; for (const f of flash) { f.t -= dt; if (f.vx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; } } flash = flash.filter(f => f.t > 0); for (const l of land) l.t -= dt; land = land.filter(l => l.t > 0); for (const p of plus) { p.t -= dt; p.y -= 16 * dt; } plus = plus.filter(p => p.t > 0);
  for (const f of fly) { f.t += dt * 1.6; if (f.t >= 1) { const [x, y] = lidSlot(f.slot); packed[f.slot] = f.m; fx.pop(x, y, '#ffd25a', 8, 40); sfx('coin'); } } fly = fly.filter(f => f.t < 1);
  ctx.drawImage(bg, 0, 0); garland(ctx, t, 0, W, 14, { step: 9, sag: 4 });
  const wx = wob > 0 ? Math.round(Math.sin(wob * 50) * 3) : 0, k = shut < 0 ? 0 : shut < .55 ? shut / .55 * .86 : shut < 1 ? .86 + Math.sin((shut - .55) * 22) * .02 : 1;
  ctx.save(); if (k > 0) { ctx.beginPath(); ctx.rect(0, 52 - Math.round(34 * Math.max(0, 1 - k * 2)), W, H); ctx.clip(); } ctx.drawImage(open, wx, 0);
  packed.forEach((m, i) => { if (m === undefined) return; const [x, y] = lidSlot(i); put(ctx, A[m], x, y - 1); });
  box(ctx, '#d3ac94', 17 + wx, 41, 128, 10); box(ctx, '#b88a74', 17 + wx, 41, 128, 1); for (let i = 0; i < 128; i += 4) box(ctx, '#f0d4c0', 18 + i + wx, 43, 2, 1); ctx.restore();
  if (grid.length) cells(ctx, t, wx);
  if (drag && tray[drag.i]) { const o = tray[drag.i], [gx, gy] = target(); if (fits(o, gx, gy)) { ctx.globalAlpha = .45; ctx.drawImage(paint(o), X0 + gx * C, Y0 + gy * C); ctx.globalAlpha = .3 + .15 * Math.sin(t * 9); // подсветить ряды, которые закроются
    const has = (x, y) => at(x, y) || o.cells.some(([a, b]) => gx + a === x && gy + b === y); for (let q = 0; q < N; q++) { let r = true, c = true; for (let v = 0; v < N; v++) { r &&= has(v, q); c &&= has(q, v); } if (r) box(ctx, '#ffe67a', X0, Y0 + q * C, N * C, C); if (c) box(ctx, '#ffe67a', X0 + q * C, Y0, C, N * C); } ctx.globalAlpha = 1; } }
  for (const f of flash) { const e = Math.min(1, f.t / .4); if (f.q.o) slice(ctx, f.q, f.x - 8, f.y - 8, f.vx ? .9 : Math.max(.1, e < .7 ? e * 1.4 : 1)); if (!f.vx && e > .6) { ctx.globalAlpha = (e - .6) * 2.4; box(ctx, '#ffffff', f.x - 8, f.y - 8, C, C); ctx.globalAlpha = 1; } }
  if (k > 0) { const h = Math.round(146 * k); ctx.drawImage(lid, 8 + wx, 51, 146, h); if (k < 1) { box(ctx, '#140e1c', 10, 51 + h, 142, 1); for (const a of [40, 74, 104]) box(ctx, a === 74 ? '#e0483a' : '#3fae78', a, 51 + h, 12, 3 + Math.round(Math.sin(t * 8 + a))); } else for (const a of [30, 122]) { box(ctx, '#140e1c', a - 1, 188, 12, 13); box(ctx, '#f2c46b', a, 189, 10, 11); box(ctx, shut > 1.35 ? '#fff0b0' : '#a8761e', a + 2, 191, 6, 5); }
    const j = shut < .55 ? 0 : Math.min(1, (shut - .55) / .45), hop = shut > 1.6 ? Math.abs(Math.sin((shut - 1.6) * 7)) * 5 : 0; if (j > 0) { drawHero(ctx, 'roma', 'down', shut > 1.6 && hop > 2 ? 0 : 1, 66, 12 + j * j * 68 - hop); if (shut > 1.6) put(ctx, HEART, 66, 34 - (shut - 1.6) * 8); } }
  tray.forEach((o, i) => { if (!o || drag?.i === i) return; paint(o); const no = !spots(o).length, e = Math.min(1, came * 3 - i * .35), s = e <= 0 ? 0 : back(e); if (s <= 0) return; ctx.globalAlpha = no ? .35 : 1; const y = TY - 2 + Math.round(Math.sin(t * 2 + i)); if (s === 1) ctx.drawImage(o.mini, Math.round([28, 81, 134][i] - o.w * TS / 2), Math.round(y - o.h * TS / 2)); else put(ctx, o.mini, [28, 81, 134][i], y, { k: s }); ctx.globalAlpha = 1; });
  // кот на кровати радуется каждому ряду
  put(ctx, cat[t % 3.7 < .14 ? 1 : 0], 146, 277 - (cheer > 0 ? Math.round(Math.abs(Math.sin(cheer * 9)) * 6) : 0)); if (cheer > 0) put(ctx, HEART, 146, 262 - (1 - cheer) * 12);
  for (const f of fly) { const e = f.t * f.t * (3 - 2 * f.t), [x, y] = lidSlot(f.slot), X = f.x + (x - f.x) * e, Y = f.y + (y - f.y) * e - Math.sin(e * 3.14) * 14; light(ctx, X, Y, 14, '#ffd98a', .7); put(ctx, A[f.m], X, Y, { k: 1 + Math.sin(e * 3.14) * .5 }); }
  if (drag && tray[drag.i]) { const o = tray[drag.i], im = paint(o); drag.t = Math.min(1, drag.t + dt * 9); const x = drag.x, y = drag.y - 18 - o.h * C / 2; ctx.globalAlpha = .3; box(ctx, '#0a0614', x - o.w * C / 2 + 4, y - o.h * C / 2 + 6, o.w * C, o.h * C); ctx.globalAlpha = 1; put(ctx, im, x, y, { k: drag.t < 1 ? .75 + drag.t * .25 : 1 }); }
  for (const p of plus) { ctx.globalAlpha = Math.min(1, p.t * 2); const s = p.n > 30 ? 2 : 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) digits(ctx, p.n, p.x + a, p.y + b, '#3a1a10', s); digits(ctx, p.n, p.x, p.y, '#ffe67a', s); ctx.globalAlpha = 1; }
  fx.draw(ctx); if (play) strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Чемодан" date="9 января" three="ни разу не перетряхивать чемодан"
    endless-text="Бездонный чемодан! Несколько рядов сразу и ряды подряд дают больше очков."
    clear-text="Молния застегнулась с первого раза. Почти." fail-text="Чемодан не закрывается… Соберём заново?"
    done-text="Чемодан собран. Осталось только долететь. Дверка 9 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <button class="tool" style="left: 4%; bottom: 1.5%; padding: 2.2% 3%; white-space: nowrap" :disabled="!hud.shakes" @click="shake">перетряхнуть ({{ hud.shakes }})</button>
    <template #ct><template v-if="g.ui.endless">очки <b>{{ hud.score }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.score) }}</template><template v-else><template v-if="g.L().must">важное <b>{{ Math.min(hud.must, g.L().must) }}/{{ g.L().must }}</b> · </template>ряды <b>{{ Math.min(hud.lines, g.L().lines) }}/{{ g.L().lines }}</b></template></template>
  </GameShell>
</template>
