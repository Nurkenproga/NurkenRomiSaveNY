<script setup>
// День 12 · «Салют» — ритм-игра накануне Нового года. Ракета в такт долетает до кольца — тап по её столбцу.
// Длинная ракета (с хвостом) — держать палец, пока хвост не кончится. Золотая — фигура в небе (сердце, кот, звезда…).
// Попала — нота мелодии, залп и ещё одно зажжённое окно в городе. Серия 15 — «золотое небо».
// Последний уровень: после песни — обратный отсчёт, полночь, «2027» и свободный салют тапами куда угодно.
// Часы игры свои (по кадрам), звук лишь следует за тапами — поэтому играется и без звука.
import { reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { box, canvas, clamp, digits, gradient, pick, put, rnd, sprite, strip, DIG } from './shared/kit.js';
import { light, garland, catBack } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { songNotes, hushMusic } from '../audio/music.js';
import { sfx, playNote } from '../audio/sfx.js';
import { store } from '../store.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, RING = 92, ROOF = 236, SEA = 208, FLY = 1.5, PERFECT = .075, GOOD = .16;

const LEVELS = [
  { name: 'Первый залп', text: 'Ракета долетела до кольца — тапай! Попадёшь в такт — зазвучит мелодия, а в городе зажжётся окно.', song: 'jingle', bpm: 100, n: 26, cols: 1, time: '23:20', chat: 'Я уже у окна. Жду твой салют!' },
  { name: 'Три крыши', text: 'Теперь ракеты летят с трёх крыш. Тапай там, где летит ракета!', song: 'wish', bpm: 92, n: 30, cols: 3, time: '23:35', chat: 'У нас уже 2027! Догоняй' },
  { name: 'Хвостатые', text: 'У некоторых ракет длинный хвост: нажми и держи, пока он не догорит. Отпустишь раньше — погаснет!', song: 'deck', bpm: 104, n: 48, cols: 3, hold: true, time: '23:45', chat: 'Весь двор вышел смотреть' },
  { name: 'Золотые ракеты', text: 'Быстрая песня! Золотые ракеты рисуют в небе фигуры — не пропусти.', song: 'jingle', bpm: 132, n: 52, cols: 3, hold: true, gold: true, time: '23:55', chat: 'Пять минут! Загадывай желание' },
  { name: 'Полночь', text: 'Главный салют года. Доиграй до боя часов — и небо твоё ♥', song: 'wish', bpm: 126, n: 60, cols: 3, loop: 2, hold: true, gold: true, time: '23:59', chat: 'Считаем вместе!' }
];
const COLS_X = { 1: [81], 3: [31, 81, 131] };
const COLORS = ['#ff5a7a', '#ffd25a', '#7ad8ff', '#b88aff', '#7dffa8'], GOLD = '#ffd24a';

const hud = reactive({ hit: 0, all: 0, combo: 0, word: '', wordT: 0, wx: 81, chat: '', clock: '' });
let notes = [], clock = 0, P = [], smoke = [], flash = 0, flashC = '#ffd98a', endAt = 0, stray = 0, fin = 0, count = 0, midnight = false, done = false, ringHit = [0, 0, 0], held = {}, beat = .5, fired = 0, autoT = 0;

function chart(L) {
  const src = songNotes(L.song), out = [], bt = 60 / L.bpm;
  let t = 2.6;
  for (let k = 0; k < (L.loop || 1); k++) { for (const n of src) { if (n.f && (!out.length || t - out[out.length - 1].t > .24)) out.push({ t, f: n.f, d: n.d * bt }); t += n.d * bt; } t += bt; }
  // длинных нот в песнях мало — кое-где две соседние сливаются в одну
  if (L.hold) for (let i = 5; i < out.length - 1; i += 7) for (let k = i; k < Math.min(i + 5, out.length - 1); k++) if (out[k].d + out[k + 1].d >= .86 && out[k].d < .86) { out[k].d += out[k + 1].d; out.splice(k + 1, 1); break; }
  const list = out.slice(0, L.n), fs = list.map(n => n.f).sort((a, b) => a - b);
  const lo = fs[Math.floor(fs.length / 3)], hi = fs[Math.floor(fs.length * 2 / 3)];
  return list.map((n, i) => {
    const hold = L.hold && n.d >= .82 ? Math.min(1.5, n.d - .28) : 0;
    return { ...n, hold, gold: L.gold && !hold && i % 9 === 7, c: L.cols === 1 ? 0 : n.f < lo || (n.f === lo && lo === fs[0]) ? 0 : n.f > hi || (n.f === hi && hi !== lo) ? 2 : 1, col: COLORS[i % COLORS.length], st: '' };
  });
}
function reset() {
  notes = chart(g.L()); clock = 0; P = []; smoke = []; flash = 0; stray = 0; fin = 0; count = 0; midnight = done = false; ringHit = [0, 0, 0]; held = {}; beat = 60 / g.L().bpm; fired = 0; autoT = 0;
  const z = notes[notes.length - 1]; endAt = z.t + z.hold + 1.2;
  Object.assign(hud, { hit: 0, all: notes.length, combo: 0, word: '', wordT: 0, chat: g.L().chat, clock: g.L().time });
}
const g = useLevels(12, LEVELS, { reset });
if (store.dev) window.__salute = { g, hud, tap, release, st: () => ({ clock, notes, stray, done, fin, midnight, P }) };
const accuracy = () => hud.hit / (hud.all + stray * .5);
const last = () => g.ui.level === LEVELS.length - 1;

function word(s, c) { hud.word = s; hud.wordT = .5; hud.wx = COLS_X[g.L().cols][c]; }

// ---- фейерверки: искра летит, тормозит и гаснет; след остаётся на отдельном холсте неба ----
const FIG = {
  heart: ['.11.11.', '1111111', '1111111', '.11111.', '..111..', '...1...'],
  star: ['....1....', '....1....', '...111...', '111111111', '.1111111.', '..11111..', '..11.11..', '.11...11.', '.1.....1.'],
  cat: ['1.....1', '11...11', '1111111', '1.111.1', '1111111', '11.1.11', '.11111.'],
  flake: ['...1...', '.1.1.1.', '..111..', '1111111', '..111..', '.1.1.1.', '...1...'],
  tree: ['...1...', '..111..', '.11111.', '..111..', '.11111.', '1111111', '...1...']
};
const DRAG = .1, REACH = 1 / Math.log(1 / DRAG); // путь искры = скорость × REACH
const add = (x, y, vx, vy, t, c, o = {}) => P.push({ x, y, vx, vy, t, T: t, c, g: 14, s: 1, ...o });
function figure(rows, x, y, s, c, T = 1.9) { rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') for (const k of [0, .5]) add(x, y, ((i + k - r.length / 2) * s) / REACH, ((j + k - rows.length / 2) * s) / REACH, T + Math.random() * .4, k ? '#ffffff' : c, { g: 2, s: 2 }); })); }
function fire(x, y, c, type = 'ball', k = 1) {
  const c2 = pick(COLORS);
  if (FIG[type]) figure(FIG[type], x, y, 5.4 * k, c);
  else if (type === 'ring') for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283, v = 62 * k; add(x, y, Math.cos(a) * v, Math.sin(a) * v * .55, 1.1, c, { s: 2 }); if (i % 2) add(x, y, Math.cos(a) * v * .45, Math.sin(a) * v * .45, .8, '#ffffff'); }
  else if (type === 'willow') for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, v = rnd(40, 78) * k; add(x, y, Math.cos(a) * v, Math.sin(a) * v - 14, rnd(1.6, 2.4), i % 3 ? '#ffc85a' : '#fff0b8', { g: 34 }); }
  else if (type === 'palm') for (let i = 0; i < 9; i++) for (let q = 0; q < 6; q++) { const a = i / 9 * 6.283, v = (76 - q * 7) * k; add(x, y, Math.cos(a) * v, Math.sin(a) * v - 10, 1.4 - q * .1, q ? c : '#ffffff', { g: 26, s: q < 2 ? 2 : 1 }); }
  else for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 74 * k * Math.sqrt(Math.random()); add(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.8, 1.5), i % 5 === 0 ? '#ffffff' : type === 'duo' && v < 40 ? c2 : c, { tw: i % 3 === 0 }); }
  for (let i = 0; i < 4; i++) smoke.push({ x: x + rnd(-12, 12), y: y + rnd(-10, 10), r: rnd(4, 9), t: 2.2, c });
  flash = Math.max(flash, .14 * k); flashC = c;
}
const TYPES = ['ball', 'ring', 'duo', 'palm', 'ball', 'willow'];

function tap(c, x = 81, y = 80) {
  if (g.ui.phase !== 'play') return null;
  if (midnight) { if (P.length < 900) { fire(x, clamp(y, 30, 170), pick(COLORS), pick([...TYPES, 'heart', 'star', 'cat', 'flake', 'tree']), rnd(.8, 1.15)); sfx('boom'); playNote(pick([523, 587, 659, 784, 880]), .2); } return null; }
  if (done) return null;
  const n = notes.find(k => !k.st && k.c === c && Math.abs(k.t - clock) <= GOOD + .04);
  ringHit[c] = .15;
  if (!n) { if (notes.some(k => !k.st && k.t - clock < FLY)) { stray++; hud.combo = 0; sfx('wrong'); word('рано', c); } return null; }
  const d = Math.abs(n.t - clock), X = COLS_X[g.L().cols][c], perfect = d <= PERFECT;
  hud.hit++; hud.combo++; playNote(n.f, Math.max(.18, n.hold || n.d)); if (hud.combo >= 15) playNote(n.f / 2, .3);
  if (hud.combo === 15) { word('золотое небо!', 1); sfx('gold'); hud.wordT = 1.1; } else word(perfect ? 'идеально!' : 'хорошо', c);
  if (n.hold) { n.st = 'held'; held[c] = n; sfx('whoosh'); return n; }
  n.st = 'hit'; sfx('boom');
  if (n.gold) { fire(X, RING - 14, GOLD, pick(['heart', 'star', 'cat', 'flake', 'tree']), 1); sfx('gold'); }
  else fire(X, RING - 6, n.col, TYPES[fired++ % 5], perfect ? 1 : .7);
  return n;
}
function release(c) {
  const n = held[c]; if (!n) return; delete held[c];
  if (clock < n.t + n.hold - .16) { n.st = 'miss'; hud.combo = 0; stray += .6; word('рано отпустила', c); sfx('fall'); return; }
  bloom(n);
}
function bloom(n) { n.st = 'hit'; const X = COLS_X[g.L().cols][n.c]; fire(X, RING - 8, GOLD, 'willow', 1.1); sfx('boom'); word('красота!', n.c); }

const RL = ['1111.', '1...1', '1...1', '1111.', '1.1..', '1..1.', '1...1'], NL = ['1...1', '11..1', '11..1', '1.1.1', '1..11', '1..11', '1...1'];
function finale(dt) {
  fin += dt; const a = accuracy();
  if (a < .55) { if (fin > .7) g.fail(); return; }
  const stars = a >= .92 ? 3 : a >= .75 ? 2 : 1;
  if (!last()) { if ((autoT -= dt) <= 0 && fin < 1.8) { autoT = .3; fire(rnd(24, 138), rnd(50, 110), pick(COLORS), pick(TYPES), .9); sfx('boom'); } if (fin > 2.6) g.clear(stars); return; }
  // полночь: 5…1 — и небо твоё
  const k = 5 - Math.floor(fin / .85);
  if (!midnight && k !== count) {
    count = k;
    if (k > 0) { sfx('tick', 5 - k); playNote(392, .3); fire(pick(COLS_X[3]), 130, pick(COLORS), 'ring', .7); hud.clock = `23:59:${60 - k}`; }
    else { midnight = true; fin = 0; count = 0; hud.clock = '00:00'; hud.chat = ''; sfx('win', 3); for (const x of [26, 81, 136]) fire(x, 50, GOLD, 'willow', 1.3); word('С Новым годом!', 1); hud.wordT = 2; }
  } else if (midnight) {
    if ((autoT -= dt) <= 0) { autoT = rnd(.35, .7); fire(rnd(20, 142), rnd(36, 150), pick(COLORS), pick(TYPES), rnd(.7, 1.1)); sfx('boom'); }
    if (fin > 1.6 && !hud.chat) hud.chat = 'Вижу! Это лучший салют на свете';
    if (fin > 11) g.clear(stars);
  }
}
function update(dt) {
  clock += dt; hud.wordT = Math.max(0, hud.wordT - dt);
  if (clock > 3.4 && !midnight) hud.chat = '';
  ringHit = ringHit.map(v => Math.max(0, v - dt));
  for (const n of notes) if (!n.st && clock - n.t > GOOD) { n.st = 'miss'; hud.combo = 0; word('мимо', n.c); }
  for (const c in held) { const n = held[c], X = COLS_X[g.L().cols][c]; ringHit[c] = .1; add(X, RING, rnd(-34, 34), rnd(-80, -30), rnd(.5, .9), pick([GOLD, '#fff0b8', n.col]), { g: 90 }); if (clock >= n.t + n.hold) { delete held[c]; bloom(n); } }
  if (!done && hud.combo >= 15 && (autoT -= dt) <= 0) { autoT = beat * 2; fire(rnd(16, 146), rnd(28, 60), GOLD, pick(['ball', 'ring']), .5); }
  if (last() && !done) hud.clock = `23:59:${String(Math.min(54, Math.floor(clock / endAt * 55))).padStart(2, '0')}`;
  if (!done && clock >= endAt) { done = true; fin = 0; autoT = 0; count = 9; }
  if (done) finale(dt);
}

// ---- город: мечеть, Галата, мост через Босфор; окна зажигаются от попаданий ----
let bg = null, roof = null, A = null, windows = [], sky = null, sx = null;
const snow = makeSnow(26, W, H, 12);
function make() {
  const R = mulberry(12); windows = [];
  [sky, sx] = makeCanvas(W, H);
  A = {
    cat: catBack(0, 3), cat2: catBack(2, 0),
    rocket: [...COLORS, GOLD].map(c => sprite(['...w...', '..www..', '..ccc..', '.wcccd.', '.wcccd.', '.wwwww.', '.wcccd.', '.wcccd.', 'dcccccd', 'd.ddd.d'], { w: '#ffffff', c, d: '#5a3a6a' })),
    radio: sprite(['....aaaaaaaa....', '...a........a...', 'rrrrrrrrrrrrrrrr', 'rkkkrwwwwwwrkkkr', 'kkgkkrryryrkkgkk', 'kgggkrrrrrrkgggk', 'kkgkkrbbbbrkkgkk', 'rkkkrrrrrrrrkkkr', 'rrrrrrrrrrrrrrrr'], { a: '#9aa4c8', r: '#e0486a', k: '#1a1030', w: '#ffe9a8', y: '#ffd25a', g: '#7a84b0', b: '#ff9ab0' }),
    ferry: sprite(['.......rr......', '......wwwww....', '...wywywywyw...', '..wwwwwwwwwww..', 'bbbbbbbbbbbbbbb', '.bbbbbbbbbbbbb.'], { r: '#e0384f', w: '#e8ecff', y: '#ffd27a', b: '#3a3a78' }, 1, '#0a0820'),
    tube: sprite(['yyyyyyy', '.rrrrr.', '.rhrrr.', '.yyyyy.', '.rhrrr.', '.rhrrr.', '.rrrrr.'], { y: '#ffd25a', r: '#c83a5a', h: '#ff8aa0' })
  };
  bg = gradient(W, H, ['#060520', '#0c0a30', '#17124a', '#2a1c62', '#4a2a74', '#7a3e7c'].concat(Array(2).fill('#7a3e7c')), x => {
    for (let i = 0; i < 110; i++) box(x, i % 6 ? '#7a80bc' : '#ffffff', R() * W, R() * 165, 1, 1);
    for (let j = -8; j <= 8; j++) { const w = Math.sqrt(64 - j * j); box(x, '#fff2c8', 144 - w, 36 + j, w * 2, 1); } box(x, '#e6d29a', 139, 33, 4, 3); box(x, '#e6d29a', 146, 38, 3, 3);
    for (let i = 0; i < W; i++) { const h = 14 + 8 * Math.sin(i / 23) + 4 * Math.sin(i / 9 + 1); box(x, '#33205e', i, SEA - h - 6, 1, h + 8); } // дальний холм
    const win = (a, b) => windows.push([a, b, R()]);
    for (let i = 0, a = 0; a < W; i++) { const w = 8 + (i * 5 % 6), h = 12 + (i * 11 % 13); box(x, i % 2 ? '#1f1546' : '#261a52', a, SEA - h, w, h); box(x, '#aab8ea', a, SEA - h, w, 1); for (let q = SEA - h + 3; q < SEA - 2; q += 4) for (let e = a + 2; e < a + w - 2; e += 3) win(e, q); a += w; }
    // мечеть
    const M = '#150d36', E = '#5a4690'; for (let j = 0; j < 18; j++) { const w = Math.round(Math.sqrt(324 - (18 - j) ** 2)); box(x, M, 62 - w, 172 + j, w * 2, 1); box(x, E, 62 - w, 172 + j, 2, 1); } box(x, M, 40, 189, 44, 20); box(x, '#ffd86a', 61, 166, 2, 6); for (const d of [-20, 20]) for (let j = 0; j < 9; j++) { const w = Math.sqrt(81 - (9 - j) ** 2); box(x, M, 62 + d - w, 184 + j, w * 2, 1); }
    for (const [a, h] of [[34, 52], [42, 44], [80, 44], [88, 52]]) { box(x, M, a, SEA - h, 3, h); box(x, M, a - 1, SEA - h + 14, 5, 2); box(x, M, a - 1, SEA - h + 27, 5, 2); box(x, M, a + 1, SEA - h - 6, 1, 6); box(x, E, a, SEA - h, 1, h); } for (let i = 44; i < 82; i += 6) { win(i, 196); win(i, 202); }
    // Галатская башня
    box(x, M, 8, 172, 14, 38); box(x, E, 8, 172, 2, 36); box(x, M, 6, 176, 18, 3); for (let j = 0; j < 13; j++) box(x, M, 15 - j * .65, 159 + j, j * 1.3 + 1, 1); box(x, '#ffd86a', 15, 154, 1, 5); for (const a of [11, 15, 19]) for (const b of [182, 191, 200]) win(a, b);
    // мост через Босфор
    for (const a of [112, 148]) { box(x, '#c8b8f0', a, 168, 2, 44); box(x, '#c8b8f0', a + 5, 168, 2, 44); box(x, '#c8b8f0', a, 170, 7, 1); box(x, '#c8b8f0', a, 184, 7, 1); } box(x, '#e8dcff', 92, 199, 70, 2); for (let i = 119; i < 148; i++) { const u = (i - 133.5) / 14.5, y = 194 - 1 + (1 - u * u) * 0 - u * u * 24; box(x, '#a898d8', i, y, 1, 1); if (i % 3 === 0) box(x, 'rgba(190,170,240,.5)', i, y, 1, 199 - y); } for (let i = 95; i < 112; i++) box(x, '#a898d8', i, 198 - (i - 95) * 1.7, 1, 1); for (let i = 155; i < 162; i++) box(x, '#a898d8', i, 170 + (i - 155) * 1.7, 1, 1);
    x.drawImage(gradient(W, ROOF - SEA + 4, ['#2c1c5c', '#1a1448', '#100c34']), 0, SEA); box(x, '#5a4690', 0, SEA, W, 1);
  });
  roof = canvas(W, H - ROOF + 14, x => {
    x.translate(0, 14); box(x, '#120c2c', 0, 0, W, 52);
    for (let y = 4, k = 0; y < 52; y += 6, k++) for (let i = -(k % 2) * 6; i < W; i += 12) { box(x, k < 2 ? '#4a2a4e' : '#38214a', i, y, 11, 5); box(x, k < 2 ? '#6a3a5e' : '#4a2c58', i, y, 11, 1); }
    for (let i = 0; i < W; i++) { const h = 4 + Math.sin(i / 7) * 1.4 + Math.sin(i / 17) * 1.4; box(x, '#ffffff', i, -2, 1, 2); box(x, '#dfe8ff', i, 0, 1, h - 2); box(x, '#a8b6e4', i, h - 2, 1, 2); }
    // плед с термосом
    box(x, '#0c0820', 28, 42, 96, 9); for (let i = 0; i < 94; i++) for (let j = 0; j < 7; j++) box(x, (i >> 2) % 3 === 0 || j === 3 ? '#ffd0b0' : '#b8405a', 29 + i, 43 + j, 1, 1);
    box(x, '#0c0820', 99, 27, 9, 19); box(x, '#4a9ae0', 100, 31, 7, 14); box(x, '#a8d8ff', 100, 31, 2, 14); box(x, '#dfe6ff', 101, 28, 5, 3); for (const a of [110]) { box(x, '#0c0820', a, 38, 8, 8); box(x, '#ffd25a', a + 1, 39, 6, 6); }
  });
}
function skyStep(ctx, dt) {
  sx.globalCompositeOperation = 'destination-out'; sx.globalAlpha = Math.min(1, dt * 5.5); sx.fillStyle = '#000'; sx.fillRect(0, 0, W, H); sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1;
  const f = Math.pow(DRAG, dt);
  for (const p of P) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy = p.vy * f + p.g * dt; p.t -= dt;
    const k = p.t / p.T; if (p.tw && k < .5 && Math.random() < .5) continue;
    if (k < .25 && Math.random() > k * 4) continue;
    sx.fillStyle = k > .85 ? '#ffffff' : p.c; sx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  P = P.filter(p => p.t > 0 && p.y < SEA + 10); if (P.length > 1400) P.splice(0, P.length - 1400);
  for (const s of smoke) { s.t -= dt; s.x += 3 * dt; s.y += 2 * dt; light(ctx, s.x, s.y, s.r * 1.5 + 4, s.c, s.t * .07); }
  ctx.globalAlpha = 1; smoke = smoke.filter(s => s.t > 0);
  ctx.drawImage(sky, 0, 0, W, SEA, 0, 0, W, SEA);
}
function draw(ctx, t, dt) {
  if (!bg) make();
  const play = g.ui.phase === 'play';
  if (play) update(dt);
  else if ((autoT -= dt) <= 0) { autoT = rnd(.9, 1.7); fire(rnd(20, 142), rnd(30, 150), pick(COLORS), pick([...TYPES, 'heart', 'flake']), .9); } // за карточками салют не кончается
  flash = Math.max(0, flash - dt * .5);
  ctx.drawImage(bg, 0, 0);
  if (flash > 0) light(ctx, 81, 110, 130, flashC, flash * 1.6);
  const mood = play && !done ? hud.hit / Math.max(1, hud.all) : 1;
  for (const [a, b, r] of windows) if (r < .12 + mood * .88) box(ctx, r * 97 % 1 < .15 ? '#9fe0ff' : r * 53 % 1 < .5 ? '#ffd27a' : '#ffb45a', a, b, 1, 2);
  for (let i = 0; i < 12; i++) box(ctx, COLORS[(i + Math.floor(t * 2)) % 5], 94 + i * 6, 201, 2, 1); // подсветка моста
  skyStep(ctx, dt);
  // вода: отражение неба, дорожки света, паром
  ctx.save(); ctx.globalAlpha = .42; ctx.beginPath(); ctx.rect(0, SEA + 1, W, ROOF - SEA); ctx.clip(); ctx.translate(0, SEA); ctx.scale(1, -.28); ctx.drawImage(sky, 0, -SEA); ctx.restore();
  for (let y = SEA + 3, k = 0; y < ROOF; y += 3, k++) for (let i = 0; i < 7; i++) box(ctx, k % 2 ? 'rgba(255,207,122,.35)' : 'rgba(150,130,230,.35)', (i * 27 + k * 13 + Math.sin(t * 1.3 + k + i) * 4 + 162) % W, y, 3 + (i + k) % 5, 1);
  const fx = (t * 5) % 200 - 20; put(ctx, A.ferry, fx, SEA + 13 + Math.sin(t * 1.5)); for (let i = 0; i < 4; i++) box(ctx, 'rgba(255,210,122,.4)', fx - 6 + i * 3, SEA + 19 + (i % 2), 2, 1);

  const L = g.L(), xs = COLS_X[L.cols];
  if (play && !done) xs.forEach((x, c) => {
    // дорожка и кольцо; второе кольцо сжимается к моменту тапа
    for (let y = RING + 18; y < ROOF - 12; y += 7) box(ctx, 'rgba(190,180,255,.16)', x, y, 1, 3);
    const next = notes.find(n => !n.st && n.c === c && n.t - clock < .7), dtn = next ? Math.max(0, next.t - clock) : 9, hot = dtn < .16, on = held[c] || ringHit[c] > 0;
    if (on || hot) light(ctx, x, RING, 26, on ? '#ffffff' : GOLD, .4);
    const circ = (r, col, n, s) => { ctx.fillStyle = col; for (let k = 0; k < n; k++) { const a = k / n * 6.283; ctx.fillRect(Math.round(x + Math.cos(a) * r - s / 2), Math.round(RING + Math.sin(a) * r - s / 2), s, s); } };
    circ(14, '#0c0828', 60, 4); circ(14, on ? '#ffffff' : hot ? GOLD : '#a294e8', 60, 2); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + t * .6; box(ctx, BULBS[k % 4], x + Math.cos(a) * 18 - 1, RING + Math.sin(a) * 18 - 1, 2, 2); }
    if (next) { ctx.globalAlpha = 1 - dtn / .8; circ(14 + dtn * 34, next.gold || next.hold ? GOLD : next.col, 32, 1); ctx.globalAlpha = 1; }
  });
  if (play && !done) for (const n of notes) {
    const p = 1 - (n.t - clock) / FLY; if (p < 0 || n.st === 'hit') continue;
    const x = xs[n.c], at = q => ROOF - 8 - (ROOF - 8 - RING) * q, y = n.st === 'held' ? RING : at(p); if (y < RING - 34) continue;
    ctx.globalAlpha = n.st === 'miss' ? .3 : 1;
    if (n.hold) { const y2 = Math.min(ROOF - 8, at(1 - (n.t + n.hold - clock) / FLY)); for (let q = Math.round(y) + 5; q < y2; q++) { const w = 5 + Math.round(Math.sin(q * .5 - t * 14)); box(ctx, '#c8762a', x - (w >> 1) - 1, q, w + 2, 1); box(ctx, q % 4 < 2 ? '#fff0b0' : GOLD, x - (w >> 1), q, w, 1); } }
    if (n.gold || n.hold) light(ctx, x, y, 20, GOLD, .6); else light(ctx, x, y + 9, 12, '#ffb35c', .5);
    put(ctx, A.rocket[n.gold || n.hold ? 5 : COLORS.indexOf(n.col)], x, y);
    if (!n.st && !n.hold) for (let k = 0; k < 8; k++) box(ctx, k < 2 ? '#fff6c8' : k < 5 ? '#ffb35c' : '#c85a5a', x - (k < 3 ? 1 : 0) + Math.sin(t * 30 + k) * k * .4, y + 7 + k * 2, k < 3 ? 3 : 1, 2);
    ctx.globalAlpha = 1;
  }
  // отсчёт и «2027» на небе
  if (done && last() && !midnight && accuracy() >= .55 && count > 0 && count < 6) { const k = (fin % .85) / .85, s = k < .15 ? 13 : 11; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) digits(ctx, count, 81 + a, 92 + b, '#140e1c', s); digits(ctx, count, 81, 92, k < .2 ? '#ffffff' : GOLD, s); light(ctx, 81, 92, 60, GOLD, .5 - k * .4); }
  if (midnight) {
    light(ctx, 81, 74, 80, GOLD, .3);
    const dot = (x, y, s, c, i) => { box(ctx, '#140e1c', x, y, s, s); box(ctx, Math.sin(t * 7 + i * 2.3) > .75 ? '#ffffff' : c, x, y, s - 1, s - 1); }, grow = Math.min(1, fin / .8);
    [2, 0, 2, 7].forEach((d, k) => [...DIG[d]].forEach((v, i) => { if (v === '1' && (i / 15 + k) / 4 < grow) dot(24 + k * 30 + (i % 3) * 8, 38 + Math.floor(i / 3) * 8, 8, k % 2 ? '#ff8ab8' : GOLD, i + k * 7); }));
    if (fin > 1.2) for (const [rows, x, c] of [[RL, 45, '#ffffff'], [FIG.heart, 69, '#ff5a8a'], [NL, 101, '#ffffff']]) rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') dot(x + i * 3.4, 90 + j * 3.4, 4, c, i + j * 3); }));
  }
  // крыша: Рома, коты, магнитофон
  ctx.drawImage(roof, 0, ROOF - 14); xs.forEach(x => put(ctx, A.tube, x, ROOF - 5));
  for (const a of [2, 157]) { box(ctx, '#0c0820', a, 206, 3, 44); box(ctx, '#6a5a9a', a + 1, 206, 1, 44); } garland(ctx, t, 3, 159, 205, { sag: 9, span: 156, step: 10 });
  if (flash > .02) { ctx.globalAlpha = Math.min(.22, flash); box(ctx, flashC, 0, ROOF - 2, W, 6); ctx.globalAlpha = 1; }
  const hop = midnight ? Math.abs(Math.sin(t * 7)) * 4 : play && hud.combo >= 5 ? Math.abs(Math.sin(clock / beat * 3.14)) * 1.6 : 0, bt = play ? Math.max(0, 1 - (clock / beat % 1) * 2) : 0;
  put(ctx, A.radio, 137, 275 - bt * 2); for (let i = 0; i < 3; i++) { const q = (t * .7 + i / 3) % 1; if (play && !done) { const a = 137 + Math.sin(q * 6 + i * 2) * 7, b = 266 - q * 26; ctx.globalAlpha = 1 - q; box(ctx, COLORS[i], a, b, 3, 2); box(ctx, COLORS[i], a + 2, b - 5, 1, 6); ctx.globalAlpha = 1; } }
  put(ctx, A.cat, 84, 274 - (midnight ? hop : 0)); put(ctx, A.cat2, 38, 275 - (midnight ? 4 - hop : 0));
  drawHero(ctx, 'roma', done && !midnight && !last() ? 'down' : 'up', 1, 61, 284 - hop, 1);
  if (midnight || (play && hud.combo >= 10)) for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, r = Math.random() * 7; box(ctx, pick(['#ffffff', '#fff0b0', GOLD]), 74 + Math.cos(a) * r, 262 - hop + Math.sin(a) * r, 1, 1); } // бенгальский огонёк
  drawSnow(ctx, snow, dt, W, H, .55);
  if (play) strip(ctx);
}
const BULBS = ['#ff5a7a', '#ffe95a', '#7ad8ff', '#7dd05a'];
const ptr = {}; // какой палец какой столбец держит
function press(e) {
  const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, c = g.L().cols === 1 ? 0 : clamp(Math.floor(x * 3), 0, 2);
  if (tap(c, x * W, (e.clientY - r.top) / r.height * H)?.hold) ptr[e.pointerId] = c;
}
function lift(e) { if (e.pointerId in ptr) { release(ptr[e.pointerId]); delete ptr[e.pointerId]; } }
const KEYS = { ArrowLeft: 0, ArrowUp: 1, ArrowDown: 1, ArrowRight: 2, ' ': 1 }, colOf = e => (g.L().cols === 1 ? 0 : KEYS[e.key]);
const key = e => { if (e.key in KEYS && !e.repeat && g.ui.phase === 'play') { e.preventDefault(); tap(colOf(e), rnd(20, 142), rnd(40, 150)); } };
const keyUp = e => { if (e.key in KEYS) release(colOf(e)); };
onMounted(() => { hushMusic(true); window.addEventListener('keydown', key); window.addEventListener('keyup', keyUp); window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift); });
onBeforeUnmount(() => { hushMusic(false); window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); window.removeEventListener('pointerup', lift); window.removeEventListener('pointercancel', lift); if (window.__salute?.g === g) delete window.__salute; });
</script>

<template>
  <div class="stage game" @pointerdown="press">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span>залпы <b>{{ hud.hit }}/{{ hud.all }}</b></span><span class="tm">{{ hud.clock }}</span>
    </div>
    <div v-if="g.ui.phase === 'play' && hud.combo > 4" class="cb" :class="{ gold: hud.combo >= 15 }">серия ×{{ hud.combo }}</div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.chat" class="chat"><small>Нуркен</small>{{ hud.chat }} <PixIcon n="heart" /></div></Transition>
    <div v-if="g.ui.phase === 'play' && hud.wordT > 0" class="word" :class="{ bad: /мимо|рано/.test(hud.word), low: hud.clock === '00:00' }" :style="{ left: `calc(var(--p) * ${hud.wx})` }">{{ hud.word }}</div>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Салют" date="31 декабря" three="попасть в такт 9 раз из 10" :low="g.ui.level === 4"
      :clear-text="g.ui.level === 4 ? 'Это видели даже в Алматы. С Новым годом, моя хорошая ♥' : `Залпов: ${hud.hit} из ${hud.all}. Красота!`"
      fail-text="Ракеты улетели мимо такта… Ещё раз?"
      done-text="Самый красивый салют года — твой. Дверка 31 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 6); right: calc(var(--p) * 17); display: flex; justify-content: space-between; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hud b { color: #ffd24a; font-weight: normal; } .tm { color: #ff9ac0; }
.cb { position: absolute; top: calc(var(--p) * 19); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 3.8); color: #ff8ab8; text-shadow: 0 var(--p) 0 #05030c; pointer-events: none; } .cb.gold { color: #ffd24a; font-size: calc(var(--p) * 4.6); }
.chat { position: absolute; left: calc(var(--p) * 8); right: calc(var(--p) * 8); top: calc(var(--p) * 30); padding: calc(var(--p) * 3); font-size: calc(var(--p) * 3.7); line-height: 1.6; color: #efe6ff; background: rgba(20, 14, 48, .95); border: calc(var(--p) * .7) solid #5a4a98; pointer-events: none; z-index: 2; }
.chat small { display: block; font-size: calc(var(--p) * 3); color: #7ad8ff; margin-bottom: calc(var(--p) * 1); }
.word { position: absolute; transform: translateX(-50%); white-space: nowrap; top: calc(var(--p) * 116); font-size: calc(var(--p) * 4.4); color: #ffe9a8; text-shadow: 0 var(--p) 0 #05030c, var(--p) 0 0 #05030c, calc(var(--p) * -1) 0 0 #05030c; pointer-events: none; }
.word.bad { color: #ff8a9a; } .word.low { top: calc(var(--p) * 124); font-size: calc(var(--p) * 6); color: #fff; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
