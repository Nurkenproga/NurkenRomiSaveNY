<script setup>
// День 11 · «Ёлочные шары» — игра-слияние с физикой. Ведёшь пальцем — игрушка над коробкой едет следом,
// отпускаешь — падает. Две одинаковые, коснувшись, сливаются в следующую: бусинка → … → звезда (цель финала),
// две звезды → секретное сердце R♥N.
// Если игрушки долго торчат выше красной линии — коробка не закрылась, уровень заново.
// ★ — по числу бросков (меньше бросков = больше звёзд).
import { reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { box, canvas, digits, gradient, put, strip } from './shared/kit.js';
import { BULB, light, garland, catSit } from './shared/decor.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { findEgg } from '../data/eggs.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288;
const FLOOR = 262;
// коробка растёт вместе с уровнями: [ширина, высота до красной линии]
let L0 = 22, R0 = 140, DROP_Y = 66, DANGER = 100;
function setBox([w, h]) { L0 = 81 - w / 2; R0 = 81 + w / 2; DANGER = FLOOR - h; DROP_Y = DANGER - 36; }

// ступени: [название, радиус, цвет, тёмный, украшение]
const T = [null,
  ['бусинка', 6, '#ff8ab8', '#b04a78', ''], ['карамелька', 8.5, '#fff6e8', '#c8b8d8', 'stripe'],
  ['колокольчик', 10.5, '#f2c46b', '#a8782a', 'bell'], ['шишка', 13, '#a8683a', '#5a3418', 'cone'],
  ['шарик', 15.5, '#5ad1c8', '#2a7a80', 'cap'], ['снежок', 18.5, '#eef2ff', '#9aa6d8', 'flake'],
  ['пряник', 22, '#c8843f', '#6a3a1e', 'ginger'], ['большой шар', 26, '#e0384f', '#7a1a30', 'cap'],
  ['звезда', 30.5, '#ffd24a', '#b08010', 'star'], ['сердце', 36, '#ff6a8a', '#9a2a4a', 'heart']];

const LEVELS = [
  { name: 'Коробка с игрушками', text: 'Веди пальцем — игрушка едет над коробкой. Отпусти — упадёт. Две одинаковые сливаются в следующую. Собери снежок!', goal: 6, par: 22, box: [82, 96] },
  { name: 'Побольше', text: 'Не дай игрушкам подняться выше красной линии. Цель — пряник.', goal: 7, par: 44, box: [96, 118] },
  { name: 'Кот помогает', text: 'Кот иногда толкает коробку лапой — всё подпрыгивает. Цель — большой шар.', goal: 8, par: 78, cat: true, box: [112, 140] },
  { name: 'Тесно', text: 'Коробка узкая — места меньше. Снова большой шар, но в тесноте.', goal: 8, par: 82, box: [96, 140] },
  { name: 'Звезда на макушку', text: 'Собери звезду для макушки ёлки! (А если слить две звезды — будет секрет…)', goal: 9, par: 145, cat: true, box: [118, 162] }
];

const hud = reactive({ drops: 0, best: 1, next: 1, msg: '', score: 0 });
let items = [], sparks = [], rings = [], floats = [], chain = 0, chainT = 0, shake = 0, cur = 1, aimX = 81, cool = 0, dangerT = 0, catT = 0, paw = 0, pawSide = 1, done = false, winT = 0, msgT = 0, uid = 1;

function rollTier() {                                 // что падает: мелочь, иногда покрупнее
  const top = Math.min(4, Math.max(2, hud.best - 1)), r = Math.random();
  return r < .38 ? 1 : r < .68 ? 2 : r < .88 || top < 4 ? Math.min(3, top) : 4;
}
function reset() {
  setBox(g.ui.endless ? [118, 162] : g.L().box); boxKey = '';
  clearTimeout(winT); items = []; sparks = []; rings = []; floats = []; chain = 0; chainT = 0; shake = 0; done = false; dangerT = 0; paw = 0;
  catT = 9 + Math.random() * 4; cool = 0; aimX = 81;
  Object.assign(hud, { drops: 0, best: 1, msg: '', score: 0 });
  cur = rollTier(); hud.next = rollTier();
}
const g = useLevels(11, LEVELS, { reset });
const dangerY = () => DANGER;
const catOn = () => g.ui.endless || g.L().cat;
if (store.dev) window.__merge = { g, hud, tick: update, box: () => [L0, R0, DANGER], get items() { return items; }, get cur() { return cur; }, aim: x => { aimX = x; }, drop, get dangerT() { return dangerT; } };

function say(m, ms = 1200) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
const clampX = (x, r) => Math.max(L0 + r, Math.min(R0 - r, x));

function drop() {
  if (g.ui.phase !== 'play' || done || cool > 0) return;
  const r = T[cur][1];
  items.push({ id: uid++, x: clampX(aimX, r), y: DROP_Y, vx: 0, vy: 30, r, t: cur, age: 0, rot: 0, pop: 0 });
  hud.drops++; cool = .45; sfx('drop');
  cur = hud.next; hud.next = rollTier();
}
function merge(a, b) {
  const t = a.t + 1, r = T[t][1];
  a.dead = b.dead = true; sfx('merge', t);
  hud.score += t * (t + 1) / 2;                      // очки: 1, 3, 6, 10, … — крупные слияния дороже
  const it = { id: uid++, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy) - 30, r, t, age: .3, rot: (a.rot + b.rot) / 2, pop: .22 };
  items.push(it);
  rings.push({ x: it.x, y: it.y, r, t: .4, c: T[t][2] }); floats.push({ x: it.x, y: it.y - r, n: t * (t + 1) / 2, t: .8 });
  chain = chainT > 0 ? chain + 1 : 1; chainT = 1; if (chain >= 3) { say(`Цепочка ×${chain}!`, 900); sfx('star', chain); }
  for (let i = 0; i < 6 + t; i++) { const k = Math.random() * 6.28; sparks.push({ x: it.x, y: it.y, vx: Math.cos(k) * (20 + t * 4), vy: Math.sin(k) * (20 + t * 4), t: .5, c: T[t][2] }); }
  if (t > hud.best) { hud.best = t; if (t >= 5) say(`Новая игрушка: ${T[t][0]}!`); }
  if (t === 10) say(findEgg('bigheart') ? 'Пасхалка! Сердце R♥N ♥' : 'Сердце R♥N! Ты лучшая ♥', 2500);
  if (!g.ui.endless && t >= g.L().goal && !done) win();
}
function win() {
  done = true;
  const p = g.L().par, st = hud.drops <= p ? 3 : hud.drops <= Math.round(p * 1.4) ? 2 : 1;
  say(`Есть ${T[g.L().goal][0]}!`, 1500);
  winT = setTimeout(() => g.clear(st), 1500);
}

function physics(h) {
  for (const a of items) {
    a.vy += 420 * h; a.x += a.vx * h; a.y += a.vy * h; a.vx *= .998; a.age += h; if (Math.abs(a.vx) > 1.5) a.rot += a.vx * h / a.r;
    if (a.x < L0 + a.r) { a.x = L0 + a.r; a.vx = Math.abs(a.vx) * .3; }
    if (a.x > R0 - a.r) { a.x = R0 - a.r; a.vx = -Math.abs(a.vx) * .3; }
    if (a.y > FLOOR - a.r) { a.y = FLOOR - a.r; a.vy = -Math.abs(a.vy) * .15; a.vx *= .9; }
  }
  for (let it = 0; it < 2; it++) for (let i = 0; i < items.length; i++) {
    const a = items[i]; if (a.dead) continue;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j]; if (b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      if (a.t === b.t && a.t < 10 && !done) { merge(a, b); break; }
      const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, ov = rr - d;
      const ma = a.r * a.r, mb = b.r * b.r, s = ma + mb;
      a.x -= nx * ov * mb / s; a.y -= ny * ov * mb / s; b.x += nx * ov * ma / s; b.y += ny * ov * ma / s;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { const j2 = -1.1 * vn / (1 / ma + 1 / mb); a.vx -= j2 / ma * nx; a.vy -= j2 / ma * ny; b.vx += j2 / mb * nx; b.vy += j2 / mb * ny; }
    }
  }
  if (items.some(x => x.dead)) items = items.filter(x => !x.dead);
}
function update(dt) {
  dt = Math.min(dt, 1 / 30);
  cool = Math.max(0, cool - dt);
  for (let k = 0; k < 6; k++) physics(dt / 6);
  for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; s.t -= dt; }
  sparks = sparks.filter(s => s.t > 0);
  // кот толкает коробку
  if (catOn() && !done) {
    catT -= dt;
    if (catT <= 0) { catT = 10 + Math.random() * 5; paw = .7; shake = .35; pawSide = Math.random() < .5 ? -1 : 1; for (const a of items) { a.vx += -pawSide * (30 + Math.random() * 40); a.vy -= 50 + Math.random() * 40; } say('Кот толкнул коробку!'); sfx('meow'); }
  }
  paw = Math.max(0, paw - dt); shake = Math.max(0, shake - dt); chainT -= dt;
  for (const a of items) a.pop = Math.max(0, a.pop - dt);
  for (const q of rings) q.t -= dt; rings = rings.filter(q => q.t > 0);
  for (const f of floats) { f.t -= dt; f.y -= 16 * dt; } floats = floats.filter(f => f.t > 0);
  // переполнение
  if (!done) {
    const over = items.some(a => a.age > 1.2 && a.y - a.r < dangerY());
    dangerT = over ? dangerT + dt : Math.max(0, dangerT - dt * 2);
    if (dangerT > 2.5) { done = true; say('Коробка не закрывается…'); setTimeout(() => g.ui.endless ? g.over(hud.score) : g.fail(), 900); }
  }
}

// ---- рисование: игрушки один раз превращаются в картинки, в кадре только поворачиваются ----
const OUT = '#140e1c', WHITE = '#fff6e8';
// inside(u,v) — форма (u,v в долях радиуса), color(u,v,i,j) — узор; обводка — по краю формы
function toy(R, inside, color, extra) {
  const n = R * 2 + 5, m = R + 2, at = (i, j) => inside((i - m) / R, (j - m) / R);
  return canvas(n, n, x => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!at(i, j)) continue;
      const e = !(at(i - 1, j) && at(i + 1, j) && at(i, j - 1) && at(i, j + 1));
      x.fillStyle = e ? OUT : color((i - m) / R, (j - m) / R, i, j); x.fillRect(i, j, 1, 1);
    }
    extra?.(x, m, R);
  });
}
// тень и блик лежат сверху и не крутятся вместе с игрушкой
const shade = (R, inside) => canvas(R * 2 + 5, R * 2 + 5, x => { const m = R + 2; for (let j = 0; j < R * 2 + 5; j++) for (let i = 0; i < R * 2 + 5; i++) { const u = (i - m) / R, v = (j - m) / R; if (!inside(u * 1.12, v * 1.12)) continue; const l = u * .6 + v * .8, h = Math.hypot(u + .42, v + .48); if (h < .12) x.fillStyle = '#ffffff'; else if (h < .25 && bayer(i, j) < .55) x.fillStyle = 'rgba(255,255,255,.7)'; else if (l > .35 + bayer(i, j) * .45) x.fillStyle = 'rgba(30,8,60,.34)'; else continue; x.fillRect(i, j, 1, 1); } });
const round = (u, v) => u * u + v * v <= 1.02;
const starry = (u, v) => { const k = (((Math.atan2(v, u) + Math.PI / 2) / (Math.PI * 2) * 5) % 1 + 1) % 1, q = Math.abs(k - .5) * 2; return Math.hypot(u, v) <= .7 + .38 * q ** 1.5; };
const heart = (u, v) => { const a = u * 1.16, b = -v * 1.16 + .2; return (a * a + b * b - 1) ** 3 - a * a * b * b * b <= 0; };
const bell = (u, v) => v < .72 ? (v > .42 ? Math.abs(u) < .95 : v > -.95 && Math.abs(u) < .3 + .5 * Math.sqrt(Math.max(0, (v + .95) / 1.37))) : v < 1.02 && Math.abs(u) < .28;
const cone = (u, v) => (u / .8) ** 2 + ((v - .02) / 1.02) ** 2 <= 1;
const face = (x, m, R, c = OUT) => { const e = Math.round(R * .34), y = m + Math.round(R * .02); for (const d of [-1, 1]) { box(x, c, m + d * e - 1, y - 2, 3, 5); box(x, '#ffffff', m + d * e - 1, y - 2, 2, 2); box(x, '#ff8aa0', m + d * (e + 4) - 1, y + 4, 4, 2); } for (const [a, b] of [[-3, 4], [-2, 5], [-1, 6], [0, 6], [1, 6], [2, 5], [3, 4]]) box(x, c, m + a, y + b, 1, 1); };
const cap = (x, m) => { box(x, OUT, m - 3, 0, 7, 4); box(x, '#ffd86a', m - 2, 0, 5, 3); box(x, '#fff6c8', m - 2, 0, 2, 3); };
const flake = (x, m, L, c) => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; for (let q = 0; q <= L; q++) box(x, c, m + Math.cos(a) * q, m + Math.sin(a) * q, 1, 1); for (const d of [-.5, .5]) for (let q = 1; q < L * .4; q++) box(x, c, m + Math.cos(a) * L * .55 + Math.cos(a + d * 1.6) * q, m + Math.sin(a) * L * .55 + Math.sin(a + d * 1.6) * q, 1, 1); } };
let A = null, bg = null, front = null, back = null, boxKey = '';
const icons = reactive([]), snow = makeSnow(16, 62, 46, 11);
function make() {
  const zig = (u, k) => Math.abs(((u * k) % 2 + 2) % 2 - 1) - .5;
  const D = [null,
    [round, (u, v) => (Math.abs(u + v) < .25 ? '#ffd0e4' : '#ff8ab8')],
    [round, (u, v) => { const a = Math.atan2(v, u) / 6.283 * 5 + Math.hypot(u, v) * .9; return ((a % 1) + 1) % 1 < .5 ? '#e8405a' : WHITE; }],
    [bell, (u, v) => (v > .72 ? '#a86a1a' : v > .42 ? '#e0a83a' : v > .2 ? '#e0384f' : '#ffcf5a')],
    [cone, (u, v) => { const row = Math.floor((v + 1) * 5), q = ((u * 3.2 + (row % 2) * .5) % 1 + 1) % 1, y = ((v + 1) * 5) % 1; return y > .72 || q < .16 ? '#5a3018' : y < .22 ? '#f0e2d0' : '#b0703e'; }, (x, m, R) => { box(x, '#2a7460', m - 4, 1, 4, 2); box(x, '#4fae6a', m + 1, 1, 4, 2); box(x, '#e0384f', m - 1, 1, 2, 2); }],
    [round, (u, v) => (Math.abs(v) < .3 ? (Math.abs(v - zig(u, 3) * .26) < .1 ? '#ffd86a' : '#1f7f8a') : Math.abs(v) < .4 ? WHITE : '#4fd0c4'), cap],
    [round, (u, v, i, j) => (bayer(i, j) < Math.hypot(u, v) * .35 ? '#c4d4ff' : '#f6f9ff'), (x, m, R) => { flake(x, m, R - 4, '#8fc4f8'); }],
    [round, (u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u); return Math.abs(d - .8 - Math.sin(a * 12) * .05) < .055 ? WHITE : '#cc8842'; }, (x, m, R) => { face(x, m - 0, R); for (const [a, b, c] of [[0, -13, '#e0384f'], [-8, -11, '#7dd05a'], [8, -11, '#7ad8ff'], [0, 14, '#ffd25a']]) { box(x, OUT, m + a - 1, m + b - 1, 3, 3); box(x, c, m + a - 1, m + b - 1, 2, 2); } }],
    [round, (u, v) => { const a = Math.abs(v); if (a < .34) return Math.abs(Math.abs(u) - .001 + a) % .5 < .13 ? '#fff6c8' : '#c02440'; return a < .42 ? '#ffd86a' : a > .62 && a < .69 ? '#ff9aa8' : '#e8405a'; }, (x, m, R) => { cap(x, m); for (const d of [-10, 0, 10]) { box(x, '#ffd86a', m + d - 2, m - 1, 5, 3); box(x, '#ffd86a', m + d - 1, m - 2, 3, 5); box(x, '#ffffff', m + d, m, 1, 1); } }],
    [starry, (u, v) => { const k = (((Math.atan2(v, u) + Math.PI / 2) / (Math.PI * 2) * 5) % 1 + 1) % 1; return Math.hypot(u, v) < .56 ? '#ffe27a' : k < .5 ? '#ffd040' : '#f0ac28'; }, (x, m, R) => face(x, m, R * .9)],
    [heart, (u, v) => (heart(u * 1.3, v * 1.3 - .02) ? '#ff5a80' : '#ff9ab4'), (x, m) => { x.fillStyle = OUT; x.font = '8px "Press Start 2P"'; x.textAlign = 'center'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.fillText('R♥N', m + a + 1, m + 3 + b); x.fillStyle = '#ffffff'; x.fillText('R♥N', m + 1, m + 3); }]];
  A = D.map((d, t) => { if (!d) return null; const R = Math.ceil(T[t][1]); return { c: toy(R, ...d), s: shade(R, d[0]) }; });
  A.cat = catSit(0, 1); A.catZ = catSit(0, 1, true);
  A.gifts = [['#4a9ae0', '#fff6e8', 13, 11], ['#7dd05a', '#e0384f', 9, 8]].map(([c, r2, w, h]) => canvas(w + 2, h + 5, x => { box(x, OUT, 0, 4, w + 2, h + 1); box(x, c, 1, 5, w, h - 1); box(x, 'rgba(255,255,255,.3)', 1, 5, w, 2); box(x, r2, w / 2, 5, 2, h - 1); for (const d of [-3, 2]) { box(x, OUT, w / 2 + d - 1, 0, 5, 5); box(x, r2, w / 2 + d, 1, 3, 3); } }));
  icons.splice(0, 99, ...A.slice(0, 11).map(a => a ? canvas(a.c.width, a.c.height, x => { x.drawImage(a.c, 0, 0); x.drawImage(a.s, 0, 0); }).toDataURL() : ''));
  const R = mulberry(11);
  bg = gradient(W, H, ['#1c1444', '#2a1c58', '#3c2668', '#4e3074'], x => {
    for (let i = 0; i < W; i += 14) box(x, 'rgba(200,180,255,.05)', i, 0, 7, H); for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) { const a = i * 14 + (j % 2) * 7, b = 6 + j * 17; box(x, 'rgba(255,220,160,.13)', a, b - 1, 1, 3); box(x, 'rgba(255,220,160,.13)', a - 1, b, 3, 1); }
    // окно со снежной ночью
    box(x, OUT, 45, 25, 72, 56); box(x, '#8a5430', 46, 26, 70, 54); box(x, '#c07c48', 46, 26, 70, 1); x.drawImage(gradient(62, 46, ['#0c1038', '#1c2260', '#3a3a88', '#6a5aa8']), 50, 30);
    for (let i = 0; i < 24; i++) box(x, '#dfe4ff', 50 + R() * 62, 30 + R() * 26, 1, 1); for (let j = -6; j <= 6; j++) box(x, '#fff2c8', 100 - Math.sqrt(36 - j * j), 40 + j, 2 * Math.sqrt(36 - j * j), 1);
    for (let i = 0; i < 9; i++) { const h = 7 + (i * 5 % 11); box(x, '#1a1648', 50 + i * 7, 76 - h, 7, h); box(x, '#c9d6ff', 50 + i * 7, 76 - h, 7, 1); if (i % 3) box(x, '#ffcf7a', 52 + i * 7, 79 - h, 2, 2); }
    // полка камина с носками слева, картина справа
    for (const [a, c] of [[4, '#e0384f'], [24, '#3fae78']]) { box(x, OUT, a, 34, 10, 14); box(x, c, a + 1, 37, 6, 10); box(x, OUT, a + 1, 46, 14, 7); box(x, c, a + 1, 45, 12, 6); box(x, '#fff', a, 34, 9, 4); box(x, '#ffd86a', a + 3, 41, 2, 2); }
    box(x, OUT, 0, 28, 42, 5); box(x, '#b87a48', 0, 29, 41, 3); box(x, '#fff', 0, 28, 41, 1); 
    box(x, OUT, 122, 32, 34, 26); box(x, '#ffd86a', 123, 33, 32, 24); box(x, '#243070', 126, 36, 26, 18); for (let i = 0; i < 26; i++) box(x, '#8a9ae0', 126 + i, 54 - Math.max(2, 11 - Math.abs(i - 9)), 1, Math.max(2, 11 - Math.abs(i - 9))); box(x, '#ffffff', 134, 43, 3, 2); box(x, '#fff2c8', 145, 39, 3, 3);
    // еловые лапы по бокам
    for (const d of [0, 1]) for (let k = 0; k < 8; k++) { const y = 96 + k * 20, w = 13 + (k % 2) * 3; for (let i = 0; i < w; i++) { const xx = d ? W - 1 - i : i, h = 3 + (w - i) * .45; box(x, i % 2 ? '#1c5248' : '#2a7460', xx, y + i * .5 - h, 1, h * 2); if (i % 3 === 0) box(x, '#e8f0ff', xx, y + i * .5 - h, 1, 1); } box(x, OUT, d ? W - 11 : 7, y + 8, 5, 5); box(x, BULB[(k + d) & 3], d ? W - 10 : 8, y + 9, 3, 3); box(x, '#fff', d ? W - 10 : 8, y + 9, 1, 1); }
    // пол и коврик
    box(x, '#5a3224', 0, 262, W, 26); for (let y = 262; y < H; y += 7) { box(x, '#3e2018', 0, y, W, 1); for (let i = (y % 2) * 14; i < W; i += 28) box(x, '#3e2018', i, y, 1, 7); } for (let j = 0; j < 14; j++) box(x, j % 13 === 0 ? '#ffd86a' : j % 4 < 2 ? '#8a2a4a' : '#a83a58', 8 - j / 3, 272 + j, 146 + j / 1.5, 1);
    // венок на стене
    for (let k = 0; k < 90; k++) { const a = k / 90 * 6.283, q = 13 + (k * 7 % 5) - 2; box(x, k % 3 ? '#2a7460' : '#4fae6a', 81 + Math.cos(a) * q, 104 + Math.sin(a) * q, 3, 3); } for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; box(x, OUT, 80 + Math.cos(a) * 13, 103 + Math.sin(a) * 13, 4, 4); box(x, BULB[k & 3], 81 + Math.cos(a) * 13, 104 + Math.sin(a) * 13, 2, 2); } box(x, OUT, 73, 115, 17, 7); box(x, '#e0384f', 74, 116, 6, 5); box(x, '#e0384f', 83, 116, 6, 5); box(x, '#ff8a9a', 79, 116, 5, 5);
  });
}
function makeBox() {
  const BL = L0 - 4, BR = R0 + 4, TOP = DANGER - 18; boxKey = L0 + '|' + DANGER;
  back = canvas(W, H, x => {
    // коробка изнутри: бархат со звёздочками и мягким светом снизу
    for (let y = TOP; y < FLOOR; y++) for (let i = L0; i < R0; i++) { const q = (y - TOP) / (FLOOR - TOP) + (bayer(i, y) - .5) * .3 - Math.abs(i - 81) / 300; box(x, q > .75 ? '#34246c' : q > .4 ? '#281a58' : '#1c1244', i, y, 1, 1); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { const a = L0 + 10 + i * 20 + (j % 2) * 10, b = TOP + 12 + j * 20; if (a < R0 - 3 && b < FLOOR - 3) { box(x, '#4a3890', a, b - 1, 1, 3); box(x, '#4a3890', a - 1, b, 3, 1); } }
    for (let j = 0; j < 6; j++) { box(x, 'rgba(0,0,0,.22)', L0, TOP, 6 - j, FLOOR - TOP); box(x, 'rgba(0,0,0,.12)', R0 - 6 + j, TOP, 6 - j, FLOOR - TOP); }
  });
  // стенки, клапаны и бант — поверх игрушек
  front = canvas(W, H, x => {
    for (const d of [0, 1]) { const a = d ? R0 : BL; box(x, OUT, a, TOP, 4, FLOOR - TOP + 4); for (let y = TOP + 1; y < FLOOR + 2; y++) box(x, (y >> 2) % 2 ? '#e8405a' : '#fff0e4', a + 1, y, 2, 1);
      for (let k = 0; k < 13; k++) { const xx = d ? BR + k : BL - 1 - k, y = TOP + Math.round(k * .6); box(x, OUT, xx, y - 1, 1, 7); box(x, k === 12 ? OUT : k > 9 ? '#ffd86a' : '#c02c48', xx, y, 1, 5); box(x, '#ff7a90', xx, y, 1, 1); } }
    box(x, OUT, BL, FLOOR, BR - BL, 14); box(x, '#d03450', BL + 1, FLOOR + 1, BR - BL - 2, 12); box(x, '#ff7a90', BL + 1, FLOOR + 1, BR - BL - 2, 1); for (let i = BL + 6; i < BR - 4; i += 10) { box(x, '#fff0e4', i, FLOOR + 4, 2, 2); box(x, '#fff0e4', i + 5, FLOOR + 9, 2, 2); }
    box(x, '#ffd86a', 77, FLOOR + 1, 9, 12); for (const d of [-1, 1]) { box(x, OUT, d < 0 ? 66 : 82, FLOOR + 1, 14, 10); box(x, '#ffd86a', d < 0 ? 67 : 83, FLOOR + 2, 12, 8); box(x, '#c8902a', d < 0 ? 70 : 85, FLOOR + 5, 7, 2); } box(x, OUT, 77, FLOOR + 2, 9, 9); box(x, '#fff0a8', 78, FLOOR + 3, 7, 7); box(x, '#ffd86a', 80, FLOOR + 5, 5, 5);
  });
}
function drawItem(ctx, x, y, t, { rot = 0, k = 1, a = 1 } = {}) {
  const q = Math.round(rot * 8) / 8; // поворот ступеньками — пиксели не «дрожат»
  put(ctx, A[t].c, x, y, { rot: q, k, a }); put(ctx, A[t].s, x, y, { k, a });
}
function draw(ctx, t, dt) {
  if (!bg) make();
  if (!boxKey) makeBox();
  if (g.ui.phase === 'play') update(dt);
  ctx.save(); if (shake > 0) ctx.translate(Math.round(Math.sin(t * 60) * 2 * shake / .35), 0);
  ctx.drawImage(bg, 0, 0);
  ctx.save(); ctx.translate(50, 30); drawSnow(ctx, snow, dt, 62, 46, .9); ctx.restore(); box(ctx, '#8a5430', 80, 30, 2, 46); box(ctx, '#ffffff', 48, 75, 66, 2);
  garland(ctx, t, 0, W, 21, { sag: 5 });
  for (let k = 0; k < 8; k++) for (const d of [0, 1]) if (Math.sin(t * 1.6 + k * 1.3 + d) > 0) light(ctx, d ? W - 9 : 9, 106 + k * 20, 9, BULB[(k + d) & 3], .5);
  ctx.drawImage(back, 0, 0);
  // красная линия
  const dy = dangerY(), warn = dangerT > 0;
  if (warn) { ctx.globalAlpha = .12 + .1 * Math.sin(t * 12); box(ctx, '#ff3a5a', L0, DANGER - 18, R0 - L0, dy - DANGER + 18); ctx.globalAlpha = 1; }
  for (let x = L0 - Math.floor(t * 4) % 6; x < R0; x += 6) if (x >= L0) box(ctx, warn && Math.floor(t * 8) % 2 ? '#ffd0d8' : '#ff5a7a', x, dy, 3, 1);
  for (const a of items) drawItem(ctx, a.x, a.y, a.t, { rot: a.rot, k: a.pop > 0 ? 1 + Math.sin(a.pop / .22 * 3.14) * .22 : 1 });
  ctx.drawImage(front, 0, 0);
  for (const q of rings) { const p = 1 - q.t / .4, n = 24; for (let k = 0; k < n; k++) { const w = k / n * 6.283, R = q.r + 3 + p * 14; box(ctx, k % 2 ? '#ffffff' : q.c, q.x + Math.cos(w) * R, q.y + Math.sin(w) * R, p < .5 ? 2 : 1, p < .5 ? 2 : 1); } light(ctx, q.x, q.y, q.r + 18, q.c, q.t * 1.6); }
  for (const s of sparks) box(ctx, s.t > .35 ? '#ffffff' : s.c, s.x, s.y, 2, 2);
  for (const f of floats) { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) digits(ctx, f.n, f.x + a, f.y + b, OUT, f.n > 9 ? 2 : 1); digits(ctx, f.n, f.x, f.y, '#ffe27a', f.n > 9 ? 2 : 1); }
  // нитка с игрушкой
  if (g.ui.phase === 'play' && !done) {
    const r = T[cur][1], x = clampX(aimX, r);
    for (let y = DROP_Y + r + 3; y < FLOOR; y += 5) box(ctx, 'rgba(255,240,200,.32)', x, y, 1, 2);
    for (let y = 22; y < DROP_Y - r; y++) box(ctx, y % 3 ? '#ffd86a' : '#c8902a', x, y, 1, 1); box(ctx, OUT, x - 2, DROP_Y - r - 4, 5, 4); box(ctx, '#ffd86a', x - 1, DROP_Y - r - 3, 3, 2);
    light(ctx, x, DROP_Y, r + 12, '#ffd98a', .25); drawItem(ctx, x, DROP_Y, cur, { a: cool > 0 ? .5 : 1 });
  }
  ctx.restore();
  // подарки и кот: сидит у коробки, иногда толкает её лапой
  ctx.drawImage(A.gifts[0], pawSide < 0 ? 146 : 0, 268); ctx.drawImage(A.gifts[1], pawSide < 0 ? 139 : 14, 275);
  const cx = pawSide < 0 ? Math.max(9, L0 - 16) : Math.min(152, R0 + 17), k = paw > 0 ? Math.sin((1 - paw / .7) * Math.PI) : 0;
  put(ctx, t % 4.3 < .16 ? A.catZ : A.cat, cx - pawSide * k * 5, 276 - k * 8);
  if (k > 0) { const px = cx - pawSide * (8 + k * 8); box(ctx, OUT, Math.min(px, cx) - 1, 261 - k * 4, Math.abs(px - cx) + 2, 7); box(ctx, '#f2a65a', Math.min(px, cx), 262 - k * 4, Math.abs(px - cx), 5); box(ctx, '#ffe6c4', pawSide > 0 ? px : px - 3, 262 - k * 4, 3, 5); }
  if (g.ui.phase === 'play') strip(ctx);
  if (done && hud.best >= g.L().goal && !g.ui.endless) { // лучи вокруг цели
    const it = items.find(a => a.t >= g.L().goal); if (it) { for (let q = 0; q < 12; q++) { const w = q / 12 * 6.283 + t; for (let e = 0; e < 5; e++) box(ctx, e % 2 ? '#fff6c8' : '#ffd25a', it.x + Math.cos(w) * (it.r + 5 + e * 3), it.y + Math.sin(w) * (it.r + 5 + e * 3), 2, 2); } light(ctx, it.x, it.y, 60, '#ffd98a', .5); }
  }
}

// ввод
let held = false;
function toX(e) { const r = e.currentTarget.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
function down(e) { held = true; aimX = toX(e); }
function moveP(e) { if (held || e.pointerType === 'mouse') aimX = toX(e); }
function up(e) { if (!held) return; held = false; aimX = toX(e); drop(); }
onBeforeUnmount(() => { clearTimeout(winT); clearTimeout(msgT); if (window.__merge?.g === g) delete window.__merge; });
</script>

<template>
  <div class="stage game" @pointerdown="down" @pointermove="moveP" @pointerup="up" @pointercancel="held = false">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <template v-if="g.ui.endless"><span>очки <b class="sc">{{ hud.score }}</b></span><span class="dr">рекорд {{ Math.max(g.save.best || 0, hud.score) }}</span></template>
      <template v-else>
        <span>цель: <b :style="{ color: T[g.L().goal][2] }">{{ T[g.L().goal][0] }}</b></span>
        <span class="dr" :class="{ over: hud.drops > g.L().par }">броски {{ hud.drops }}/{{ g.L().par }}</span>
      </template>
    </div>
    <div class="nx" v-if="g.ui.phase === 'play'">дальше <img :src="icons[hud.next]" alt=""></div>
    <div class="chain" v-if="g.ui.phase === 'play'">
      <img v-for="k in (g.ui.endless ? 10 : g.L().goal)" :key="k" :src="icons[k]" :class="{ off: k > hud.best }" alt="">
    </div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @pointerup.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Ёлочные шары" date="30 декабря" endless-text="Без цели — сливай игрушки, пока коробка закрывается. Чем крупнее слияние, тем больше очков. Кот тоже тут." :three="`не больше ${g.L().par} бросков`"
      :clear-text="`${T[g.L().goal][0][0].toUpperCase() + T[g.L().goal][0].slice(1)} — на ёлку! Бросков: ${hud.drops}`"
      fail-text="Игрушки вылезли из коробки… Сложим заново?"
      done-text="Звезда на макушке, коробка закрыта. Дверка 30 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 8); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.dr { margin-left: auto; color: #a9b0d6; }
.sc { color: #ffd24a; } .dr.over { color: #ff8a9a; }
.nx { position: absolute; top: calc(var(--p) * 15); right: calc(var(--p) * 8); display: flex; align-items: center; gap: calc(var(--p) * 2); font-size: calc(var(--p) * 3.2); color: #a9b0d6; pointer-events: none; }
.nx img { width: calc(var(--p) * 10); height: calc(var(--p) * 10); object-fit: contain; image-rendering: pixelated; }
.chain { position: absolute; top: calc(var(--p) * 15.5); left: calc(var(--p) * 4); display: flex; gap: calc(var(--p) * .6); pointer-events: none; }
.chain img { width: calc(var(--p) * 7); height: calc(var(--p) * 7); object-fit: contain; image-rendering: pixelated; } .chain .off { filter: brightness(.25); opacity: .6; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 86%; text-align: center; top: calc(var(--p) * 28); font-size: calc(var(--p) * 3.8); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 3; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
