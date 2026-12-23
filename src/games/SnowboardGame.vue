<script setup>
// День 18 · «Сноуборд»: Рома учится кататься перед Шымбулаком. Палец ведёт влево-вправо, между флажками — ворота.
// Время суток у каждого спуска своё (SKY), брызги и следы — в координатах склона (spray, pts), падение — кувырок (me.tumble).
// Трамплин подбрасывает: тап в воздухе — трюк (засчитывает пропущенные ворота), но докрутить надо до приземления.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, pick, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { light, garland, catSit, DOG, BULB } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const PY = 96, SPIN = .42;
const LEVELS = [
  { name: 'Учебный склон', text: 'Веди пальцем влево и вправо — Рома едет следом. Проезжай между флажками!', len: 1900, v: 82, gap: 66, trees: .5, ramp: 0, gate: 46 },
  { name: 'Ёлки', text: 'Лес стал гуще. Врежешься — минус сердечко.', len: 2500, v: 94, gap: 58, trees: .8, ramp: 0, gate: 42 },
  { name: 'Трамплины', text: 'Заезжай на трамплин, а в воздухе тапни — будет трюк! Трюк — это +1 к воротам.', len: 3000, v: 102, gap: 56, trees: .75, ramp: .2, gate: 40 },
  { name: 'Скорость', text: 'Склон круче. Главное — докрутить трюк до приземления!', len: 3700, v: 118, gap: 56, trees: .85, ramp: .2, gate: 36 },
  { name: 'Шымбулак', text: 'Почти настоящий спуск. Внизу ждёт Нуркен — удиви его ♥', len: 4600, v: 132, gap: 55, trees: 1, ramp: .22, gate: 34 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, hud.m / 900); return { len: Infinity, v: 95 + k * 75, gap: 58, trees: .8 + k * .4, ramp: .2, gate: 40 - k * 8 }; };
const hud = reactive({ hearts: 3, gates: 0, all: 0, tricks: 0, m: 0, msg: '' });
let me, objs = [], pts = [], dist = 0, gen = 0, tx = 81, gateX = 81, done = false, falls = 0, bonus = 0, spray = [], scarf = [], birds = [], shake = 0;
const fx = sparks();
function grow(until) {
  const L = cfg();
  while (gen < until && gen < L.len - 110) {
    gen += L.gap * rnd(.85, 1.15); const r = Math.random();
    if (r < L.ramp) { const x = rnd(34, W - 34); objs.push({ k: 'ramp', x, y: gen }); gen += Math.max(20, L.v * 1.17 + 26 - L.gap * .85); continue; } // после трамплина — свободно
    if (r < L.ramp + .5) { gateX = clamp(gateX + rnd(-56, 56), 32, W - 32); objs.push({ k: 'gate', x: gateX, y: gen, w: L.gate }); hud.all += L.len < Infinity ? 1 : 0; for (const d of [-1, 1]) if (Math.random() < L.trees * .5) { const x = gateX + d * (L.gate / 2 + rnd(14, 40)); if (x > 6 && x < W - 6) objs.push({ k: 'tree', x, y: gen + rnd(-14, 14) }); } }
    else { const n = Math.random() < L.trees * .55 ? 2 : 1; for (let i = 0; i < n; i++) { const x = rnd(12, W - 12); if (objs.some(o => Math.abs(o.y - gen) < 22 && Math.abs(o.x - x) < 36)) continue; objs.push({ k: pick(['tree', 'tree', 'rock', 'man']), x, y: gen + rnd(-5, 5) }); } }
  }
}
function reset() {
  S.clear(); fx.clear(); me = { x: 81, vx: 0, z: 0, vz: 0, air: false, spin: 0, turns: 0, inv: 0, slow: 0, dir: 'down', tumble: 0, land: 0, trick: 0, lean: 0, brake: 0 }; objs = []; pts = []; spray = []; scarf = []; birds = []; shake = 0; dist = 0; gen = 130; tx = 81; gateX = 81; done = false; falls = 0; bonus = 0;
  Object.assign(hud, { hearts: g.ui.endless ? 1 : 3, gates: 0, all: 0, tricks: 0, m: 0 }); grow(cfg().len < Infinity ? cfg().len : 600);
}
const g = useLevels(18, LEVELS, { reset });
const S = useGame(hud, 'board', { g, tick: update, steer: x => { tx = x; }, trick, st: () => ({ me, objs, dist, done, falls, PY }) });
function trick() { if (me?.air && me.spin <= 0 && !done) { me.spin = SPIN; me.trick = me.turns % 3; sfx('whoosh'); } }
function crash(why) {
  if (me.inv > 0 || done) return; falls++; hud.hearts--; me.inv = 1.8; me.slow = 1; me.tumble = .85; me.side = me.vx < 0 ? -1 : 1; shake = .35; sfx('hit'); puff(me.x, dist, 26, 80); S.say(why);
  if (hud.hearts <= 0) { done = true; S.later(() => g.ui.endless ? g.over(hud.m) : g.fail(), 1); }
}
// снежная пыль на склоне: едет вместе с ним
function puff(x, y, n, v = 40, dx = 0, dy = 0) { for (let i = 0; i < n && spray.length < 170; i++) { const a = Math.random() * 6.28, q = v * (.3 + Math.random() * .8); spray.push({ x, y, z: 1, vx: Math.cos(a) * q + dx, vy: Math.sin(a) * q * .5 + dy, vz: 15 + Math.random() * v * .7, t: .35 + Math.random() * .4, s: Math.random() < .35 ? 3 : 2 }); } }
function fly(dt) {
  for (const p of spray) { p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 130 * dt; p.z = Math.max(0, p.z + p.vz * dt); p.t -= dt; } spray = spray.filter(p => p.t > 0);
  for (const b of birds) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; } birds = birds.filter(b => b.t > 0);
  for (const o of objs) if (o.sh > 0) o.sh -= dt;
  shake = Math.max(0, shake - dt); me.tumble = Math.max(0, me.tumble - dt); me.land = Math.max(0, me.land - dt);
  // шарф: цепочка тянется за Ромой против движения
  const wind = clamp(cfg().v / 110, .7, 1.4) * (done ? .5 : 1), side = me.vx > 10 ? -1 : 1; let x = me.x + side * 3, y = -17 - me.z;
  for (let i = 0; i < 9; i++) { const p = scarf[i] ||= { x, y }, w = Math.sin(performance.now() / 90 - i * .9) * (1 + i * .22), tx2 = x + side * 2.1 - me.vx * .012 + w * .3, ty = y - 1.5 * wind + (1.6 - wind) + w * .5; p.x += (tx2 - p.x) * Math.min(1, dt * 26); p.y += (ty - p.y) * Math.min(1, dt * 26); const d = Math.hypot(p.x - x, p.y - y) || 1; if (d > 3) { p.x = x + (p.x - x) / d * 3; p.y = y + (p.y - y) / d * 3; } x = p.x; y = p.y; }
}
function update(dt) {
  S.tick(dt); fx.step(dt); fly(dt); const L = cfg();
  if (done && hud.hearts <= 0) return;
  me.inv = Math.max(0, me.inv - dt); me.slow = Math.max(0, me.slow - dt * .9);
  const v = done ? Math.max(0, me.stop = (me.stop ?? L.v) - 120 * dt) : L.v * (1 - me.slow * .7) * Math.min(1, .55 + dist / 300), d0 = dist; dist += v * dt; hud.m = Math.floor(dist / 10);
  const want = done ? 0 : clamp((tx - me.x) * 6, -135, 135); me.vx += (want - me.vx) * Math.min(1, dt * (me.air ? 2.5 : 9)); me.x = clamp(me.x + me.vx * dt, 9, W - 9);
  me.lean += (clamp(me.vx / 135, -1, 1) - me.lean) * Math.min(1, dt * 10); if (done && v > 4) { me.brake = 1; puff(me.x + rnd(-8, 8), dist + 3, 2, 30, 0, 45); } else me.brake = Math.max(0, me.brake - dt * 3);
  me.dir = me.vx < -22 ? 'left' : me.vx > 22 ? 'right' : 'down';
  if (me.air) {
    me.vz -= 235 * dt; me.z += me.vz * dt;
    if (me.spin > 0 && (me.spin -= dt) <= 0) { me.turns++; hud.tricks++; bonus++; sfx('star', me.turns + 2); S.say(['Вертушка!', 'Сальто! Двойной!', 'Тройной!!'][Math.min(2, me.turns - 1)], .8); fx.pop(me.x, PY - me.z - 18, ['#ffd25a', '#ff8ab8', '#7ad8ff'], 12, 70); }
    if (me.z <= 0) { me.air = false; me.z = 0; if (me.spin > 0) { me.spin = 0; crash('Не докрутила!'); } else { sfx('thud'); me.land = .3; shake = .12; puff(me.x, dist, 22, 70); } }
  } else { if (!me.tumble) pts.push({ x: me.x, y: dist, w: 3 + Math.abs(me.lean) * 5, l: me.lean }); if (pts.length > 190) pts.shift(); if (v > 20 && Math.random() < dt * (12 + Math.abs(me.vx) * .7)) puff(me.x - Math.sign(me.vx) * 9, dist + 1, 1, 16, me.vx * .75, L.v * .35); }
  for (const o of objs) {
    if (o.off || o.y < d0 - 9 || o.y > dist + 9) continue; const dx = Math.abs(o.x - me.x);
    if (o.k === 'gate') { if (o.y <= dist) { o.off = true; o.sh = .5; if (dx < o.w / 2 + 3) { hud.gates++; o.ok = true; sfx('star', hud.gates % 7); fx.pop(o.x, PY - 10, '#ffd25a', 8); } else { o.bad = true; if (!g.ui.endless) sfx('tick', 0); } } continue; }
    if (o.k === 'ramp') { if (!me.air && o.y <= dist && dx < 16) { o.off = true; me.air = true; me.vz = 138; me.turns = 0; puff(me.x, dist, 12, 50); sfx('spring'); if (!hud.tricks) S.say('Тапни — трюк!', .9); } continue; }
    if (o.k === 'tree' && dx < 24 && o.y <= dist && d0 < o.y) { o.sh = .6; puff(o.x, o.y - 1, 8, 26); if (Math.random() < .5) for (let i = 0; i < 2; i++) birds.push({ x: o.x + i * 5, y: o.y - 20, vx: (o.x < me.x ? -1 : 1) * rnd(30, 60), vy: -rnd(20, 50), t: 1.6 }); }
    if (dx < (o.k === 'tree' ? 9 : 10) && me.z < 14 && Math.abs(o.y - dist) < 5) { o.off = true; o.sh = .6; crash(o.k === 'tree' ? 'Ёлка!' : o.k === 'rock' ? 'Камень!' : 'Снеговик!'); }
  }
  objs = objs.filter(o => o.y > dist - 130);
  if (g.ui.endless) grow(dist + 500);
  else if (dist >= L.len && !done) { done = true; sfx('gold'); fx.pop(81, PY - 20, ['#ff5a8a', '#ffd25a', '#7ad8ff'], 30, 80); S.say('Нуркен: Ничего себе ты гонщица ♥', 2); const k = hud.all ? Math.min(1, (hud.gates + bonus) / hud.all) : 1; S.later(() => g.clear(!falls && k >= .8 ? 3 : falls <= 1 && k >= .5 ? 2 : 1), 2); }
}

// ---- рисование ----
// время суток: снег [основной, свет, тень], небо, горы [тень, основной, снег], лес, ночь — горят фонари и гирлянды
const SKY = [
  { snow: ['#dce6ff', '#f6f9ff', '#b9c9f4'], sky: ['#6a9ae8', '#a8c8f8', '#e8f0ff'], hill: ['#7a8fd0', '#93a8e4', '#ffffff'], wood: ['#1c5a50', '#2a7a62', '#ffffff'], tr: '#94aae6' },
  { snow: ['#d3e6fb', '#f4fcff', '#a8c8f0'], sky: ['#3f86e0', '#7ab8f4', '#d8f0ff'], hill: ['#5a84cc', '#7aa4e4', '#ffffff'], wood: ['#1a5a48', '#2f8a5c', '#ffffff'], tr: '#86aee4' },
  { snow: ['#f6cfcf', '#fff0e2', '#cf9fcb'], sky: ['#6a4aa8', '#e0708c', '#ffc07a'], hill: ['#8a4a8a', '#b8649a', '#ffd8c8'], wood: ['#4a2a5e', '#6e3c70', '#ffe4d8'], tr: '#bd84bd' },
  { snow: ['#a9b2ee', '#d2d9ff', '#7f88d2'], sky: ['#1c1a58', '#5a3f9c', '#d878a8'], hill: ['#3a3280', '#544aa4', '#c8c8ff'], wood: ['#1e2a5c', '#2f4a78', '#dfe4ff'], tr: '#6d76c4', night: .5 },
  { snow: ['#7684d6', '#a9b8f6', '#515cb2'], sky: ['#070a28', '#14185a', '#3a3288'], hill: ['#20205e', '#32327e', '#b4c0f4'], wood: ['#101c44', '#1e3560', '#c3d0fa'], tr: '#4750a4', night: 1 }
];
const skyNow = () => g.ui.endless ? Math.floor(hud.m / 180) % 5 : g.ui.level;
let A = null; const views = {};
const pine = ([lo, hi, sn], w, h) => canvas(w * 2 + 5, h + 7, x => { const m = w + 2; box(x, '#140e1c', m - 2, h - 2, 5, 9); box(x, '#5a3424', m - 1, h - 2, 3, 8); for (let k = 0; k < 4; k++) { const y0 = Math.round(k * h * .21), hh = Math.round(h * .37), ww = w * (.4 + k * .2); for (let j = 0; j < hh; j++) { const q = Math.round(ww * (j + 1) / hh); box(x, '#140e1c', m - q - 1, y0 + j, q * 2 + 3, 1); box(x, lo, m - q, y0 + j, q * 2 + 1, 1); box(x, hi, m - q, y0 + j, Math.round(q * .9), 1); if (j < hh * .62) for (let i = -q; i <= q; i++) if (j < hh * .3 || ((i * 3 + j) & 3) < 2) box(x, i > q * .25 ? '#a9baf0' : sn, m + i, y0 + j, 1, 1); if (j === hh - 1) for (let i = -q; i <= q; i += 3) box(x, sn, m + i, y0 + j, 2, 1); } } });
function view(n) {
  if (views[n]) return views[n]; const K = SKY[n], [base, hi, lo] = K.snow, R = mulberry(180 + n), v = { K };
  v.tree = pine(K.wood, 11, 30); v.big = pine(K.wood, 15, 42);
  v.bg = canvas(W, 256, x => { // склон: бугры, ратраковые полосы, чужие следы — всё сходится по высоте 256
    box(x, base, 0, 0, W, 256); const at = (c, a, b, w) => { box(x, c, a, (b + 256) % 256, w, 1); };
    for (let y = 0; y < 256; y++) { const e = 24 + Math.sin(y / 256 * 12.566) * 5; for (let a = 0; a < e; a++) if (((a * 5 + y * 3) & 7) < (1 - a / e) * 7) { at(lo, a, y, 1); at(lo, W - 1 - a, y, 1); } }
    for (let i = 0; i < 26; i++) { const a = 14 + R() * 134, b = R() * 256, w = 9 + R() * 15, h = w * .34; for (let j = -h; j <= h; j++) { const q = w * Math.sqrt(1 - j * j / h / h); for (let e = -q; e < q; e++) { const d = e / w + j / h * 1.3; if (d < -.75 || (d < -.3 && (Math.round(e) + Math.round(j)) & 1)) at(hi, a + e, Math.round(b + j), 1); else if (d > .95 || (d > .45 && (Math.round(e) + Math.round(j)) & 1)) at(lo, a + e, Math.round(b + j), 1); } } }
    for (const [c0, amp, ph] of [[58, 20, 0], [104, 26, 2.4]]) for (let y = 0; y < 256; y++) { const a = c0 + Math.sin(y / 256 * 6.283 + ph) * amp; at(lo, a, y, 1); if (y % 3) at(lo, a + 4, y, 1); at(hi, a + 1, y, 1); }
    for (let i = 0; i < 90; i++) at(i % 2 ? '#ffffff' : hi, R() * W, Math.floor(R() * 256), 1 + R() * 2);
  });
  v.side = canvas(W + 30, 256, x => { for (let i = 0; i < 17; i++) for (const s of [0, 1]) { const im = (i + s) % 3 ? v.big : v.tree, a = (s ? W + 30 : 0) + (s ? -1 : 1) * (3 + (i * 7 + s * 5) % 11), y = i * 15; for (const q of [y, y - 256]) x.drawImage(im, Math.round(a - im.width / 2), q); } });
  v.top = canvas(W, 122, x => { // панорама со старта: небо, пики, станция канатки
    x.drawImage(gradient(W, 122, [...K.sky, K.sky[2]]), 0, 0); if (K.night) for (let i = 0; i < 60; i++) box(x, i % 4 ? '#9aa4e0' : '#ffffff', R() * W, R() * 80, 1, 1);
    const sx = K.night ? 30 : 126; for (let j = -8; j <= 8; j++) { const w = Math.sqrt(64 - j * j); box(x, K.night ? '#fff2c8' : '#fff8d8', sx - w, 62 + j, w * 2, 1); }
    for (const [a, top, w] of [[24, 72, 46], [146, 66, 52], [84, 50, 74]]) for (let y = 0; y < 122 - top; y++) { const h = Math.round(w * y / (122 - top) + Math.sin(y * 1.7 + a) * 1.5); box(x, K.hill[1], a - h, top + y, h, 1); box(x, K.hill[0], a, top + y, h, 1); if (y < 30) for (let i = -h; i < h; i++) if (y < 14 + ((i * 7 + y * 3) & 15)) box(x, i > h * .1 ? K.hill[1] : K.hill[2], a + i, top + y, 1, 1); }
    for (let i = 0; i < W; i += 6) { const h = 10 + (i * 7 % 9); for (let y = 0; y < h; y++) box(x, K.wood[0], i - y * .4, 122 - h + y, y * .8 + 1, 1); }
  });
  return views[n] = v;
}
function make() {
  const F = (a, b) => [0, 1, 2].map(k => canvas(15, 24, x => { box(x, '#140e1c', 11, 0, 4, 24); box(x, '#ffd25a', 12, 1, 2, 22); box(x, '#ffffff', 12, 0, 2, 2); for (let i = 0; i < 11; i++) { const o = Math.round(Math.sin(i * .7 + k * 2.1) * (11 - i) / 9) + 2; box(x, '#140e1c', 11 - i, o - 1, 1, 10); box(x, a, 11 - i, o, 1, 8); box(x, b, 11 - i, o + 3, 1, 2); } }));
  A = { red: F('#ff3f5e', '#ffffff'), blue: F('#3f86f0', '#ffffff'), grey: F('#9aa2cc', '#c3c9e6'), green: F('#35c07a', '#ffffff'),
    rock: canvas(27, 20, x => { for (let j = 0; j < 18; j++) { const q = Math.round(12 * Math.sqrt(1 - ((17 - j) / 18) ** 2)); box(x, '#140e1c', 13 - q, j, q * 2 + 1, 1); if (j > 0 && j < 17) { box(x, '#6a6e9c', 14 - q, j, Math.max(0, q * 2 - 1), 1); box(x, '#8a8fbc', 14 - q, j, q * 1.1, 1); if (j > 9) box(x, '#4a4e7c', 14 + q * .3, j, q * .6, 1); if (j < 6) box(x, '#ffffff', 14 - q, j, Math.max(0, q * 2 - 2 - j % 2 * 3), 1); } } box(x, '#4a4e7c', 9, 11, 1, 4); box(x, '#4a4e7c', 10, 14, 3, 1); }),
    man: canvas(23, 32, x => { const o = (a, b, r) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const q = Math.hypot(i, j); if (q <= r + 1) box(x, q > r ? '#140e1c' : i + j > r * .8 ? '#a9baf0' : '#ffffff', a + i, b + j, 1, 1); } }; o(11, 23, 7); o(11, 12, 5); box(x, '#140e1c', 5, 0, 13, 8); box(x, '#4a3a90', 7, 1, 9, 5); box(x, '#ff5a7a', 7, 5, 9, 1); box(x, '#4a3a90', 5, 6, 13, 1); box(x, '#140e1c', 9, 11, 1, 2); box(x, '#140e1c', 13, 11, 1, 2); box(x, '#ff8a2a', 11, 13, 4, 1); box(x, '#ff5a7a', 7, 16, 9, 2); box(x, '#ff5a7a', 14, 18, 2, 5); for (const y of [21, 25]) box(x, '#140e1c', 11, y, 1, 1); }),
    ramp: canvas(42, 26, x => { for (let j = 0; j < 20; j++) { const q = 15 + j * .3; box(x, '#140e1c', 21 - q - 1, j, q * 2 + 2, 1); if (!j) continue; box(x, j % 5 === 2 ? '#7ac4ff' : '#dcebff', 21 - q, j, q * 2, 1); box(x, '#ffffff', 21 - q, j, 4, 1); box(x, '#8fb0ec', 21 + q - 4, j, 4, 1); } box(x, '#140e1c', 0, 19, 42, 6); box(x, '#ff5a3a', 1, 20, 40, 4); for (let i = 0; i < 40; i += 8) box(x, '#ffd25a', 1 + i, 20, 4, 4); for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { box(x, '#ff8a2a', 21 - i, 5 + k * 6 + 5 - i, 2, 2); box(x, '#ff8a2a', 20 + i, 5 + k * 6 + 5 - i, 2, 2); } }),
    cabin: canvas(17, 20, x => { box(x, '#140e1c', 8, 0, 2, 6); box(x, '#140e1c', 0, 5, 17, 15); box(x, '#ff5a7a', 1, 6, 15, 13); box(x, '#ffb0c0', 1, 6, 15, 1); box(x, '#c03a5c', 1, 16, 15, 3); box(x, '#bfe8ff', 3, 8, 5, 6); box(x, '#bfe8ff', 9, 8, 5, 6); box(x, '#ffffff', 3, 8, 2, 2); box(x, '#ffffff', 9, 8, 2, 2); }),
    board: canvas(31, 8, x => { box(x, '#140e1c', 2, 1, 27, 6); box(x, '#140e1c', 0, 0, 3, 5); box(x, '#140e1c', 28, 0, 3, 5); box(x, '#ff5a9a', 3, 2, 25, 4); box(x, '#ff5a9a', 1, 1, 2, 3); box(x, '#ff5a9a', 28, 1, 2, 3); box(x, '#ffb0d0', 3, 2, 25, 1); box(x, '#ffd25a', 4, 3, 3, 2); box(x, '#ffd25a', 24, 3, 3, 2); box(x, '#7ad8ff', 13, 3, 5, 2); }),
    bird: [0, 1].map(k => sprite(k ? ['k.....k', '.kk.kk.', '..krk..', '...r...'] : ['.......', '..krk..', '.kkrkk.', 'k..r..k'], { k: '#2a2f5a', r: '#ff4a5a' })), cats: [catSit(0, 0), catSit(1, 1), catSit(2, 3)], shade: canvas(24, 6, x => { for (let j = 0; j < 6; j++) { const q = 12 * Math.sqrt(1 - ((j - 2.5) / 3) ** 2); box(x, '#1a2060', 12 - q, j, q * 2, 1); } }) };
}
const snow = makeSnow(60, W, H, 18);
function hero(ctx, t) {
  const L = cfg(), y = PY - me.z, k = clamp(1 - me.z / 90, .4, 1), sp = clamp(L.v / 130, .6, 1);
  put(ctx, A.shade, me.x + me.z * .2, PY + 2, { k, a: .28 });
  if (me.tumble) { // кувырок: Рома катится, доска отдельно
    const p = 1 - me.tumble / .85, h = Math.abs(Math.sin(p * 9.4)) * 14 * (1 - p); put(ctx, A.board, me.x + me.side * 22 * Math.sin(p * 3.14), PY - Math.sin(p * 3.14) * 22, { rot: p * 14 });
    ctx.save(); ctx.translate(Math.round(me.x), Math.round(PY - 14 - h)); ctx.rotate(me.side * p * 6.283 * 2); drawHero(ctx, 'roma', 'down', 1, 0, 18); ctx.restore(); for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.57; box(ctx, '#ffd25a', me.x + Math.cos(a) * 15, PY - 36 + Math.sin(a) * 5, 3, 3); } return;
  }
  if (me.inv > 0 && !done && Math.sin(t * 30) > .3) return;
  const spin = me.spin > 0 ? 1 - me.spin / SPIN : 0, flip = spin && me.trick > 0, dir = spin && me.trick !== 1 ? ['down', 'left', 'up', 'right'][Math.floor(spin * 8) % 4] : done ? 'down' : me.dir;
  const bob = me.air || done ? 0 : Math.round(Math.sin(dist / 9) * .8), sq = me.land > 0 ? 1 - Math.sin(me.land / .3 * 3.14) * .24 : me.air ? 1.04 : 1 - (sp - .6) * .12, rot = flip ? spin * 6.283 : me.air ? me.lean * .3 : me.lean * .34;
  const side = me.vx > 10 ? -1 : 1; if (!spin) scarf.forEach((p, i) => { const q = i > 7 ? 2 : 3; box(ctx, '#7a1030', p.x - 1, PY + p.y - 1 + bob, q + 1, q + 1); box(ctx, i % 3 === 2 ? '#ffffff' : '#ff3f5e', p.x - side * .5, PY + p.y + bob, q, q); });
  ctx.save(); ctx.translate(Math.round(me.x), Math.round(y + bob - (flip ? 16 : 0))); ctx.rotate(rot); if (flip) ctx.translate(0, 16);
  put(ctx, A.board, 0, 1, { rot: spin && !flip ? spin * 12.56 : done ? 0 : me.lean * .22 }); ctx.scale(1, sq); drawHero(ctx, 'roma', dir, 1, 0, 0); ctx.restore();
  if (me.air) { light(ctx, me.x, y - 16, 30, spin ? '#ffd25a' : '#7ad8ff', spin ? .55 : .25); if (spin) for (let i = 0; i < 7; i++) { const a = spin * 12 - i * .28; box(ctx, i % 2 ? '#ffffff' : '#ffd25a', me.x + Math.cos(a) * 21, y - 17 + Math.sin(a) * 19, 3 - i * .3, 3 - i * .3); } }
}
function draw(ctx, t, dt) {
  if (!A) make(); if (!me) reset();
  if (g.ui.phase === 'play') update(dt);
  const L = cfg(), v = view(skyNow()), K = v.K, D = Math.round(dist), sy = y => PY + y - D, hz = sy(-34); // hz — где кончается склон и начинается небо
  ctx.save(); if (shake > 0) ctx.translate(Math.round(Math.sin(shake * 80) * 2), Math.round(Math.cos(shake * 70)));
  for (let y = -(D % 256); y < H; y += 256) ctx.drawImage(v.bg, 0, y); for (let y = -(D % 256) - 0; y < 0; y += 256) if (y + 256 < H) ctx.drawImage(v.bg, 0, y + 256);
  let q0 = null; for (const p of pts) { const y = sy(p.y), h = q0 ? Math.max(1, Math.round(p.y - q0.y)) : 2; q0 = p; if (y < -4) continue; box(ctx, K.tr, p.x - p.w / 2, y - h, p.w, h + 1); if (p.w > 4) box(ctx, K.snow[1], p.x - Math.sign(p.l) * (p.w / 2 + 1), y - h, 1, h + 1); }
  if (L.len < Infinity) { const y = sy(L.len); if (y < H + 70 && y > -80) { for (let i = 0; i < 27; i++) for (let k = 0; k < 3; k++) box(ctx, (i + k) % 2 ? '#1a1440' : '#ffffff', i * 6, y + k * 5, 6, 5); } }
  // небо и горы у старта
  if (hz > 0) { ctx.drawImage(v.top, 0, hz - 122); if (hz > 122) box(ctx, K.sky[0], 0, 0, W, hz - 122); for (let i = 0; i < W; i++) box(ctx, K.snow[1], i, hz - 2 - Math.sin(i / 17) * 2, 1, 5); }
  ctx.globalAlpha = .75; box(ctx, '#2a2a5a', 150, 0, 1, H); ctx.globalAlpha = 1; for (let y = -40 + ((t * 14 - dist) % 118 + 118) % 118; y < H + 30; y += 118) { put(ctx, A.cabin, 150, y); if (K.night) light(ctx, 150, y + 2, 14, '#ffe9a0', .6); }
  const items = objs.filter(o => sy(o.y) > -10 && sy(o.y) < H + 44).map(o => ({ y: o.y, f: () => {
    const y = sy(o.y), wob = o.sh > 0 ? Math.sin(o.sh * 30) * o.sh * .4 : 0;
    if (o.k === 'gate') {
      const c = o.ok ? A.green : o.bad ? A.grey : null, f = Math.floor(t * 7 + o.x) % 3, a = o.x - o.w / 2, b = o.x + o.w / 2; if (!c) for (let i = a + 5; i < b - 3; i += 5) box(ctx, (Math.floor(t * 8 + i / 5) % 3) ? K.tr : '#ff8ab8', i, y, 3, 2);
      put(ctx, A.shade, a, y + 1, { k: .5, a: .25 }); put(ctx, A.shade, b, y + 1, { k: .5, a: .25 }); put(ctx, (c || A.red)[f], a - 5, y - 10, { rot: wob }); put(ctx, (c || A.blue)[f], b + 5, y - 10, { flip: true, rot: -wob }); if (o.ok && o.sh > 0) for (const x of [a, b]) light(ctx, x, y - 14, 18, '#7dff9a', o.sh * 1.4);
    } else if (o.k === 'ramp') { put(ctx, A.ramp, o.x, y - 8); if (!o.off) { put(ctx, HEART, o.x, y - 30 + Math.sin(t * 5) * 2); light(ctx, o.x, y - 30, 12, '#ff5a8a', .5); } }
    else { const c = o.k === 'tree' ? v.tree : A[o.k]; put(ctx, A.shade, o.x + 3, y + 1, { a: .25 }); put(ctx, c, o.x, y - c.height / 2 + 3, { rot: wob }); if (o.k === 'tree' && K.night) for (let i = 0; i < 4; i++) { const x = o.x + [-3, 4, -5, 6][i], yy = y - 24 + i * 6, on = Math.sin(t * 3 + i * 2 + o.x) > -.3; box(ctx, on ? BULB[i] : '#3a3a6a', x, yy, 2, 2); if (on) light(ctx, x + 1, yy + 1, 7, BULB[i], .6); } }
  } }));
  // старт
  if (sy(0) > -70) items.push({ y: -7, f: () => { const y = sy(-7); for (const x of [38, 121]) { box(ctx, '#140e1c', x - 1, y - 53, 6, 55); box(ctx, '#ff5a7a', x, y - 52, 4, 53); for (let k = 0; k < 53; k += 10) box(ctx, '#ffffff', x, y - 52 + k, 4, 5); } box(ctx, '#140e1c', 34, y - 57, 95, 14); box(ctx, '#4a3aa0', 35, y - 56, 93, 12); for (let i = 0; i < 23; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) box(ctx, '#ffffff', 35 + i * 4, y - 56 + k * 3 + (k ? 6 : 0), 4, 3); for (let i = 0; i < 5; i++) box(ctx, BULB[(i + Math.floor(t * 4)) % 4], 48 + i * 15, y - 51, 5, 3); garland(ctx, t, 38, 125, y - 44, { sag: 4, span: 44 }); } });
  // финиш: арка, болельщики, Нуркен
  if (L.len < Infinity && sy(L.len) < H + 90 && sy(L.len) > -90) {
    items.push({ y: L.len + 2, f: () => { const y = sy(L.len); for (const x of [8, 149]) { box(ctx, '#140e1c', x - 1, y - 60, 8, 64); for (let k = 0; k < 62; k += 8) { box(ctx, k % 16 ? '#ffffff' : '#ff3f5e', x, y - 59 + k, 6, 8); } } box(ctx, '#140e1c', 6, y - 64, 151, 14); box(ctx, '#ff5a7a', 7, y - 63, 149, 12); for (let i = 0; i < 37; i++) box(ctx, i % 2 ? '#ffffff' : '#1a1440', 7 + i * 4, y - 63 + (i % 2) * 0, 4, 3); for (let i = 0; i < 37; i++) box(ctx, i % 2 ? '#1a1440' : '#ffffff', 7 + i * 4, y - 54, 4, 3); for (let i = 0; i < 9; i++) put(ctx, HEART, 17 + i * 16, y - 57); garland(ctx, t, 15, 149, y - 50, { sag: 4, span: 45 }); } });
    items.push({ y: L.len + 44, f: () => { const y = sy(L.len + 44), J = i => done && hud.hearts > 0 ? Math.abs(Math.sin(t * 8 + i)) * 7 : Math.max(0, Math.sin(t * 5 + i * 2)) * 2; A.cats.forEach((c, i) => put(ctx, c, 22 + i * 17, y - 6 - J(i))); put(ctx, DOG[Math.floor(t * 5) % 2], 146, y + 4 - J(3)); drawHero(ctx, 'nurken', done ? 'left' : 'down', 1, 122, y - J(5)); put(ctx, HEART, 122, y - 50 + Math.sin(t * 4) * 2); light(ctx, 122, y - 50, 14, '#ff5a8a', .5); } });
  }
  items.push({ y: dist, f: () => hero(ctx, t) }); items.sort((a, b) => a.y - b.y).forEach(o => o.f());
  for (const p of spray) { const y = sy(p.y) - p.z; box(ctx, p.t < .2 ? K.snow[1] : '#ffffff', p.x, y, p.s, p.s); if (p.s > 2) box(ctx, K.snow[2], p.x + 1, y + p.s - 1, p.s - 1, 1); }
  for (const b of birds) put(ctx, A.bird[Math.floor(b.t * 12) % 2], b.x, sy(b.y));
  // лес по краям чуть ближе к нам, фонари, канатка
  const near = Math.round(dist * 1.06); ctx.save(); ctx.beginPath(); ctx.rect(0, Math.max(0, hz + 2), W, H); ctx.clip(); for (let y = -(near % 256); y < H; y += 256) ctx.drawImage(v.side, -15, y); ctx.restore();
  if (K.night) for (let y = 70 - (D % 110); y < H + 40; y += 110) if (y > hz + 30) for (const [x, s] of [[17, 1], [145, -1]]) { box(ctx, '#140e1c', x - 1, y - 34, 4, 36); box(ctx, '#5a5a8a', x, y - 33, 2, 34); box(ctx, '#140e1c', x + s * 3 - 3, y - 38, 8, 6); box(ctx, '#fff0b0', x + s * 3 - 2, y - 37, 6, 4); light(ctx, x + s * 3, y - 35, 22, '#ffd98a', .7); light(ctx, x + s * 22, y + 2, 38, '#ffd98a', .22 * K.night); }
  if (K.night && me) light(ctx, me.x, PY + 30, 44, '#ffe9b0', .3 * K.night);
  ctx.restore(); fx.draw(ctx);
  const fast = me && !me.air && g.ui.phase === 'play' && !done ? clamp((L.v * (1 - me.slow) - 90) / 50, 0, 1) : 0; if (fast) { ctx.globalAlpha = .5 * fast; for (let i = 0; i < 12; i++) { const y = H - ((dist * 2.4 + i * 71) % (H + 60)); box(ctx, '#ffffff', (i * 37 + 9) % W, y, 1, 14 + i % 3 * 6); } ctx.globalAlpha = 1; }
  drawSnow(ctx, snow, dt * 2.4, W, H, .85);
  if (g.ui.phase === 'play') { strip(ctx); if (L.len < Infinity) { const p = Math.min(1, dist / L.len); box(ctx, 'rgba(8,6,28,.7)', 4, 26, 4, 150); box(ctx, '#ffd25a', 5, 27, 2, 148 * p); put(ctx, HEART, 6, 178); box(ctx, '#140e1c', 2, 25 + 148 * p, 8, 5); box(ctx, '#ff5a9a', 3, 26 + 148 * p, 6, 3); } }
}
function down(p) { if (me?.air) trick(); tx = p.x; }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="g.ui.endless ? 0 : 3" title="Сноуборд" date="6 января" three="ни разу не упасть и проехать 8 ворот из 10"
    endless-text="Одна жизнь и бесконечный склон. Как далеко ты уедешь?"
    :clear-text="`Ворота: ${hud.gates}, трюки: ${hud.tricks}. Шымбулак готовится к встрече!`" fail-text="Снег мягкий, вставай! Ещё спуск?"
    done-text="Теперь Нуркену придётся догонять Рому на склоне. Дверка 6 января пройдена."
    @down="down" @move="p => tx = p.x" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless"><b>{{ hud.m }} м</b> · рекорд {{ Math.max(g.save.best || 0, hud.m) }}</template><template v-else>ворота <b>{{ hud.gates }}/{{ hud.all }}</b></template></template>
  </GameShell>
</template>
