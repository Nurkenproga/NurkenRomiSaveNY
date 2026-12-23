<script setup>
// День 22 · «Самолёт»: держи палец — вверх, отпусти — вниз. Пять отрезков пути Стамбул → Алматы, у каждого свой пейзаж.
// Сердечки лежат вдоль безопасной дорожки; тучи и птицы — минус сердечко, ветер (полосы) толкает вверх или вниз.
// Подарок на парашюте — пузырь: спасает от одного удара (ошибкой не считается). Первый уровень начинается со взлёта, последний — посадка.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { mulberry, makeSnow, drawSnow } from '../pixel/util.js';
import { light, fir, catSit, DOG, BULB } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const PX = 44, TOP = 30, BOT = 236;
const LEVELS = [
  { name: 'Взлёт из Стамбула', text: 'Держи палец — самолёт набирает высоту, отпусти — снижается. Собирай сердечки!', len: 2600, v: 78, gap: 88, room: 40, bird: 0, wind: 0 },
  { name: 'Чёрное море', text: 'Навстречу летят чайки! А подарок на парашюте — это пузырь, он спасёт от одного удара.', len: 3200, v: 86, gap: 80, room: 36, bird: .25, wind: 0 },
  { name: 'Горы Кавказа', text: 'В горах дует ветер: полосы толкают самолёт вверх или вниз.', len: 3700, v: 94, gap: 76, room: 34, bird: .2, wind: .2 },
  { name: 'Ночь над степью', text: 'Половина пути позади! Грозовых туч всё больше.', len: 4300, v: 104, gap: 72, room: 32, bird: .25, wind: .18 },
  { name: 'Посадка в Алматы', text: 'Горы, огни, и кто-то очень ждёт внизу ♥', len: 5000, v: 114, gap: 70, room: 30, bird: .28, wind: .2 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, dist / 9000); return { len: Infinity, v: 90 + k * 60, gap: 78 - k * 12, room: 36 - k * 8, bird: .25, wind: .18 }; };
const hud = reactive({ hearts: 3, got: 0, all: 0, km: 0, msg: '' });
let me, objs = [], dist = 0, gen = 0, py = 130, hold = false, done = false, hits = 0, trail = [], gift = 0, age = 0, salute = 0;
const fx = sparks();
// дорожка: безопасная высота плавно гуляет, препятствия ставятся не ближе room от неё
function grow(until) {
  const L = cfg();
  while (gen < until && gen < L.len - 170) {
    const y0 = py; gen += L.gap; const dy = Math.min(56, L.gap / L.v * 58); py = clamp(py + rnd(-dy, dy), TOP + 26, BOT - 26);
    for (let i = 0; i < 3; i++) { const k = (i + 1) / 3; objs.push({ k: 'heart', x: gen - L.gap + L.gap * k, y: y0 + (py - y0) * k }); if (L.len < Infinity) hud.all++; }
    if (gen - gift > 1150) { gift = gen; objs.push({ k: 'gift', x: gen - L.gap * .5, y: clamp((y0 + py) / 2 + rnd(-10, 10), TOP + 16, BOT - 20), ph: rnd(0, 6) }); }
    for (const d of [-1, 1]) { const y = py + d * (L.room + rnd(4, 34)); if (y > TOP - 4 && y < BOT + 4 && Math.random() < .72) objs.push({ k: 'cloud', x: gen + rnd(-8, 8), y, ph: rnd(0, 6), b: Math.random() < .5 }); }
    if (Math.random() < L.bird) objs.push({ k: 'bird', x: gen + 34, y: clamp(py + (Math.random() < .5 ? -1 : 1) * (L.room + 14), TOP, BOT), v: rnd(16, 34), ph: rnd(0, 6) });
    if (Math.random() < L.wind) objs.push({ k: 'wind', x: gen - 30, y: 0, w: 46, d: Math.random() < .5 ? -1 : 1 });
  }
}
function reset() { S.clear(); fx.clear(); me = { y: 150, vy: 0, inv: 0, sh: 0 }; gift = g.ui.level || g.ui.endless ? -300 : 500; age = 0; salute = 0; objs = []; dist = 0; gen = 190; py = 140; hold = false; done = false; hits = 0; trail = []; Object.assign(hud, { hearts: g.ui.endless ? 1 : 3, got: 0, all: 0, km: 0 }); grow(cfg().len < Infinity ? cfg().len : 700); }
const g = useLevels(22, LEVELS, { reset });
const S = useGame(hud, 'plane', { g, hold: v => { hold = v; }, st: () => ({ me, objs, dist, done, hits, PX }) });
function hit(why) { if (me.inv > 0 || done) return; if (me.sh) { me.sh = 0; me.inv = 1.1; sfx('crack'); fx.pop(PX, me.y, ['#bff4ff', '#ffffff'], 22, 80); S.say('Пузырь спас!'); return; } hits++; hud.hearts--; me.inv = 1.7; sfx('hit'); fx.pop(PX, me.y, ['#ffffff', '#c9d4f5'], 16, 60); S.say(why); if (hud.hearts <= 0) { done = 'fail'; S.later(() => g.ui.endless ? g.over(hud.km) : g.fail(), 1); } }
function update(dt) {
  S.tick(dt); fx.step(dt); const L = cfg();
  age += dt; for (const p of trail) { p.t -= dt; p.x -= L.v * dt; } trail = trail.filter(p => p.t > 0); trail.push({ x: px() - 19, y: me.y + 1 - me.vy * .05, t: .9, on: hold });
  if (done === 'fail') { me.y += 40 * dt; return; }
  me.inv = Math.max(0, me.inv - dt);
  if (done) { const land = g.ui.level === 4 && !g.ui.endless, was = me.y; me.y += ((land ? 221 : me.y - 30) - me.y) * Math.min(1, dt * (land ? 1.9 : 1)); me.vy = land ? 0 : -60; if (land && was < 219 && me.y >= 219) { sfx('thud'); fx.pop(PX - 6, 234, ['#ffffff', '#d8e4ff'], 26, 70); } if (land && (salute -= dt) <= 0) { salute = .34; fx.pop(rnd(14, 148), rnd(34, 96), [BULB[Math.floor(rnd(0, 4))], '#ffffff'], 26, 95, 50); sfx('pop'); } dist += Math.max(0, (L.len + 60 - dist)) * dt * 1.2; return; }
  dist += L.v * dt; hud.km = Math.round(L.len < Infinity ? dist / L.len * 780 + g.ui.level * 780 : dist / 3);
  if (!g.ui.endless && g.ui.level === 0 && age < 1.5) { const k = age / 1.5; me.y = k < .4 ? 221 : 221 - 71 * ((k - .4) / .6) ** 1.5; me.vy = k < .4 ? 0 : -60; return; } // разбег и взлёт
  let a = hold ? -330 : 250; for (const o of objs) if (o.k === 'wind' && Math.abs(o.x + o.w / 2 - dist - PX) < o.w / 2) a += o.d * 170;
  me.vy = clamp(me.vy + a * dt, -108, 104); me.y += me.vy * dt; if (me.y < TOP) { me.y = TOP; me.vy = 0; } if (me.y > BOT) { me.y = BOT; me.vy = -70; if (!me.inv) hit('Слишком низко!'); }
  for (const o of objs) {
    if (o.k === 'bird' && o.x - dist < W + 20) { o.x -= o.v * dt; o.ph += dt; } const dx = o.x - dist - PX, dy = o.y - me.y;
    if (o.k === 'heart') { if (Math.abs(dx) < 17 && Math.abs(dy) < 13) { o.off = true; hud.got++; sfx('star', hud.got % 8); fx.pop(PX + dx, o.y, '#ff8ab8', 6); } }
    else if (o.k === 'gift') { if (Math.abs(dx) < 20 && Math.abs(dy) < 17) { o.off = true; me.sh = 1; sfx('power'); fx.pop(PX + dx, o.y, ['#ffd25a', '#bff4ff'], 14, 60); S.say('Пузырь! Одна туча не страшна'); } }
    else if (o.k === 'cloud') { if (Math.abs(dx) < 25 && Math.abs(dy) < 13) hit('Туча!'); }
    else if (o.k === 'bird' && Math.abs(dx) < 17 && Math.abs(dy) < 9) hit('Птичка!');
  }
  objs = objs.filter(o => !o.off && o.x - dist > -70); if (g.ui.endless) grow(dist + 500);
  if (dist >= L.len) { done = true; sfx('open'); for (let i = 0; i < 12; i++) fx.pop(PX + 6, 40 + i * 17, [BULB[i & 3], '#ffffff'], 5, 60); const k = hud.all ? hud.got / hud.all : 1, last = g.ui.level === 4; S.say(last ? 'Нуркен: Ты прилетела ♥' : 'Отрезок пройден!', 2); S.later(() => g.clear(!hits && k >= .8 ? 3 : hits <= 1 && k >= .5 ? 2 : 1), last ? 3.6 : 1.6); }
}

const px = () => PX - Math.max(0, 1 - age / .7) ** 2 * (g.ui.level || g.ui.endless ? 80 : 0);

// ---- рисование: пять пейзажей, у каждого три слоя с параллаксом и своя живность ----
const SKY = [['#2a2060', '#5a3a86', '#a8568a', '#f08068', '#ffb870', '#ffe0a0'], ['#2f62c8', '#4a8ae0', '#7ab8f4', '#b8e0ff', '#eaf8ff'], ['#3a3a88', '#7062b4', '#b48acc', '#f4b0c0', '#ffd8c0'], ['#050720', '#0a1038', '#141c56', '#232c74', '#38408c'], ['#141440', '#2c2266', '#583584', '#94508e', '#d8708e', '#ffa890']];
const LW = 324;
let sky = [], land = [], A = null; const snow = makeSnow(34, W, H, 9);
const disc = (x, c, cx, cy, r, ry = r) => { for (let j = -ry; j <= ry; j++) { const q = Math.round(r * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2))); box(x, c, cx - q, cy + j, q * 2 + 1, 1); } };
// тёмный контур вокруг готовой картинки
function outline(im, c = '#140e1c') { const sh = canvas(im.width, im.height, x => { x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; box(x, c, 0, 0, im.width, im.height); }); return canvas(im.width + 2, im.height + 2, x => { for (const [a, b] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(sh, a, b); x.drawImage(im, 1, 1); }); }
function drawPlane() {
  return outline(canvas(48, 28, x => {
    for (let i = 0; i < 9; i++) box(x, i < 2 ? '#ff8a98' : '#e0384f', 2 + i * .7, 1 + i, 8 - i * .1, 1.2); box(x, '#b02440', 9, 2, 1, 8); // киль
    for (let i = 0; i < 44; i++) { const nose = Math.max(0, i - 35), q = nose ? Math.sqrt(Math.max(0, 1 - (nose / 9) ** 2)) : 1, tail = Math.max(0, 13 - i) * .42, y0 = 9 + (1 - q) * 5.5, y1 = 19 - (1 - q) * 3.5 - tail; box(x, '#ffffff', 2 + i, y0, 1, y1 - y0); box(x, '#c9d4f2', 2 + i, y1 - 3, 1, 3); if (i < 42) box(x, '#e0384f', 2 + i, y0 + (y1 - y0) * .56, 1, 1); }
    box(x, '#ffffff', 12, 9, 24, 1); for (let i = 0; i < 6; i++) { box(x, '#3f6ad0', 13 + i * 4, 11, 2, 3); box(x, '#a8d4ff', 13 + i * 4, 11, 1, 1); } box(x, '#2a3f8a', 38, 10, 5, 3); box(x, '#8ad0ff', 39, 10, 3, 1);
    box(x, '#e0384f', 1, 11, 7, 2); box(x, '#ff8a98', 1, 11, 7, 1); // стабилизатор
    for (let i = 0; i < 8; i++) box(x, i < 1 ? '#dbe6ff' : i < 6 ? '#9db2e6' : '#7088c4', 24 - i * 1.9, 16 + i, 12 - i * .5, 1.2); box(x, '#e0384f', 9, 23, 6, 1); // крыло
    box(x, '#5a6ab0', 25, 19, 8, 4); box(x, '#8a9cd8', 25, 19, 8, 1); box(x, '#2a2f5a', 32, 19, 2, 4); // двигатель
    for (const [a, b] of [[4, 4], [6, 4]]) box(x, '#ffffff', a, b, 1, 1); box(x, '#ffffff', 4, 5, 3, 1); box(x, '#ffffff', 5, 6, 1, 1);
  }));
}
// злая тучка: пухлая, с бровками
function drawStorm() { return outline(canvas(54, 27, x => { const B = [[12, 14, 9], [24, 10, 10], [38, 12, 9], [45, 16, 7], [8, 17, 6]]; for (const [a, b, r] of B) disc(x, '#5a5490', a, b, r, r - 1); box(x, '#5a5490', 6, 16, 42, 7); for (const [a, b, r] of B) disc(x, '#7d78b8', a - 1, b - 2, r - 2, r - 3); for (const [a, b, r] of B.slice(0, 3)) disc(x, '#a8a4dc', a - 2, b - 4, r - 5, r - 6); box(x, '#413c72', 7, 21, 40, 3); for (const a of [10, 20, 33, 42]) disc(x, '#413c72', a, 22, 4, 3);
  for (const [a, d] of [[20, 1], [32, -1]]) { box(x, '#ffffff', a, 13, 4, 4); box(x, '#1a1024', a + (d > 0 ? 2 : 0), 14, 2, 3); box(x, '#1a1024', a - 1 + (d > 0 ? 0 : 3), 11, 3, 1); box(x, '#1a1024', a + 1 + (d > 0 ? 1 : -1), 12, 3, 1); } box(x, '#1a1024', 26, 19, 4, 1); box(x, '#1a1024', 25, 20, 1, 1); box(x, '#1a1024', 30, 20, 1, 1); })); }
function peaks(x, base, list, [lit, shade, sn, ss], R) { // горы гранями: свет слева, тень справа, снежные языки; через край — без шва
  for (const [cx, h, hw] of list) { const jag = Array.from({ length: h }, () => R()), edge = Array.from({ length: hw * 2 + 2 }, (_, i) => Math.sin(i * .9) * 3 + R() * 5); for (const off of [-LW, 0, LW]) for (let j = 0; j < h; j++) { const q = Math.round(hw * j / h + (jag[j] - .5) * 2), mid = Math.round(Math.sin(j * .22 + cx) * 2), X = cx + off, y = base - h + j; if (X + q < 0 || X - q > LW) continue; box(x, lit, X - q, y, q + mid, 1); box(x, shade, X + mid, y, q - mid + 1, 1); if (sn) for (let i = -q; i <= q; i++) if (j < h * .34 + edge[i + hw + 1]) box(x, i < mid ? sn : ss, X + i, y, 1, 1); } }
  box(x, shade, 0, base, LW, 60);
}
const mosque = (x, c, cx, y, r, w = null) => { disc(x, c, cx, y, r, r); disc(x, c, cx - r, y + 5, r * .5, r * .5); disc(x, c, cx + r, y + 5, r * .5, r * .5); box(x, c, cx - r * 1.5, y + 5, r * 3, 60); box(x, c, cx, y - r - 5, 1, 6); for (const m of [cx - r * 1.5 - 5, cx + r * 1.5 + 2]) { box(x, c, m, y - r - 12, 3, 80); box(x, c, m - 1, y - r - 2, 5, 2); box(x, c, m + 1, y - r - 18, 1, 7); } if (w) for (let i = -r; i <= r; i += 4) { box(x, w, cx + i, y + 9, 2, 3); } };
const galata = (x, c, X, y, w) => { box(x, c, X - 6, y, 13, 90); box(x, c, X - 8, y - 2, 17, 3); box(x, c, X - 5, y - 8, 11, 7); for (let j = 0; j < 10; j++) box(x, c, X - j * .6, y - 18 + j, j * 1.2 + 1, 1); if (w) for (const a of [-3, 0, 3]) box(x, w, X + a, y - 6, 2, 3); };
const blocks = (x, c, y, R, w, wins, dens = .3) => { for (let a = 0; a < LW; a += w) { const h = 14 + R() * 30, ww = Math.min(w + 1, LW - a); box(x, c, a, y - h, ww, 200); if (R() < .4) box(x, c, a + 2, y - h - 4, 3, 5); for (let j = y - h + 3; j < y + 40; j += 5) for (let i = a + 2; i < a + ww - 2; i += 4) if (R() < dens) box(x, wins[Math.floor(R() * wins.length)], i, j, 2, 2); } };
function make() {
  A = {
    plane: drawPlane(), cloud: drawStorm(),
    bird: [['.ww..........', '..www........', '...wwww......', '....wwww.....', 'gwwwwwwwwwwk.', '..gwwwwwwwwoo', '.....ggw.....'], ['.............', '.............', 'wwwwww.wwww..', '.gwwwwwwwwwk.', 'gwwwwwwwwwwoo', '..gwwwwww....', '.............'], ['.............', '.............', '.........ww..', 'gwwwwwwwwwwk.', '..gwwwwwwwwoo', '...gwwww.....', '..gwww.......', '.gww.........']].map(r => sprite(r, { w: '#ffffff', g: '#a8b4dc', k: '#140e1c', o: '#ffa63a' })),
    gift: sprite(['...rrrrrrr...', '.rrwwrrrwwrr.', 'rrrwwrrrwwrrr', 'rrrwwrrrwwrrr', 'l...........l', '.l.........l.', '..l.......l..', '...l.y.y.l...', '...ppyyypp...', '...pppyppp...', '...yyyyyyy...', '...pppyppp...', '...pppyppp...'], { r: '#ff5a7a', w: '#ffffff', l: '#e8e0f4', y: '#ffd25a', p: '#5a8ae8' }),
    puff: canvas(46, 20, x => { for (const [a, b, r] of [[10, 13, 6], [20, 9, 8], [31, 11, 7], [38, 14, 5]]) disc(x, '#ffffff', a, b, r, r - 1); box(x, '#ffffff', 6, 14, 36, 5); }),
    balloon: ['#e0384f', '#4a9ae0', '#ffb03a'].map(c => canvas(21, 32, x => { disc(x, c, 10, 10, 9, 10); x.globalCompositeOperation = 'source-atop'; box(x, '#fff4e0', 7, 0, 3, 22); box(x, '#fff4e0', 13, 0, 2, 22); x.globalAlpha = .25; box(x, '#000000', 15, 0, 6, 22); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; box(x, '#7a4a30', 7, 21, 1, 5); box(x, '#7a4a30', 13, 21, 1, 5); box(x, '#a86a40', 6, 26, 9, 5); box(x, '#7a4a30', 6, 29, 9, 2); })),
    ship: canvas(46, 22, x => { box(x, '#ffffff', 8, 9, 28, 5); box(x, '#ffffff', 13, 5, 18, 5); box(x, '#e0384f', 20, 0, 5, 6); box(x, '#ffd25a', 20, 2, 5, 1); for (let i = 0; i < 6; i++) box(x, '#ffcf7a', 10 + i * 4, 11, 2, 2); for (let i = 0; i < 6; i++) box(x, i < 1 ? '#ffffff' : '#2a3a7a', 2 + i, 14 + i, 41 - i * 2, 1); }),
    sail: canvas(20, 24, x => { for (let j = 0; j < 17; j++) { box(x, '#ffffff', 10 - j * .5, j, j * .5, 1); box(x, '#ff9aa8', 11, j, j * .45, 1); } box(x, '#6a4030', 10, 0, 1, 19); box(x, '#8a5236', 2, 19, 16, 2); box(x, '#6a4030', 4, 21, 12, 2); }),
    dolphin: sprite(['......dd......', '...ddddddd....', '.dddddddddkd..', 'ddlllllldddddd', 'd...llllll....', 'dd............'], { d: '#4a6ab8', l: '#c8dcff', k: '#140e1c' }),
    horse: [0, 1].map(k => sprite(['.............m.b...', '............mmbbb..', '...........mmbbbbb.', '...........mbbb.bb.', '.m........mbbb.....', 'mm.bbbbbbbbbbb.....', 'm.bbbbbbbbbbbb.....', 'm.bbbbbbbbbbb......', '..bbbbbbbbbb.......', ...(k ? ['..bb......bbb......', '.bb.........bb.....', 'bb...........bb....', 'm.............m....'] : ['...bbb...bb........', '....bb..bb.........', '...bb....bb........', '...m......m........'])], { b: '#9a6a5a', m: '#3a2434' }, 1, '#080a24')),
    fir: [fir(22, 8), fir(30, 11), fir(16, 6)], cats: [catSit(0, 0), catSit(1, 1), catSit(9, 2)]
  };
  sky = SKY.map((c, i) => gradient(W, H, c, x => {
    const R = mulberry(i + 40); if (i !== 1 && i !== 2) for (let k = 0; k < (i === 3 ? 170 : 60); k++) box(x, k % 5 ? '#8a90d0' : '#ffffff', R() * W, 16 + R() * (i === 3 ? 200 : 80), 1, 1);
    if (i === 0) { for (const [r, a] of [[46, .12], [36, .16], [28, .2]]) { x.globalAlpha = a; disc(x, '#ffe08a', 112, 170, r); } x.globalAlpha = 1; disc(x, '#fff0b8', 112, 170, 20); for (let k = 0; k < 7; k++) { x.globalAlpha = .5; box(x, k % 2 ? '#ff9a7a' : '#ffc88a', R() * 120, 60 + k * 14, 30 + R() * 40, 2); box(x, '#ffd8a8', R() * 120, 62 + k * 14, 14 + R() * 20, 1); } x.globalAlpha = 1; }
    if (i === 1) { for (const [r, a] of [[30, .2], [22, .3]]) { x.globalAlpha = a; disc(x, '#fffbe0', 128, 52, r); } x.globalAlpha = 1; disc(x, '#fffce8', 128, 52, 13); }
    if (i === 2) { for (const [r, a] of [[34, .16], [25, .22]]) { x.globalAlpha = a; disc(x, '#fff0d0', 36, 128, r); } x.globalAlpha = 1; disc(x, '#fff4dc', 36, 128, 13); for (let k = 0; k < 5; k++) { x.globalAlpha = .45; box(x, '#ffe4ec', R() * 110, 46 + k * 17, 34 + R() * 40, 2); } x.globalAlpha = 1; }
    if (i === 3) { for (let k = 0; k < 420; k++) { const u = R(), a = u * 190 - 14, b = 150 - u * 130 + (R() + R() - 1) * 26; x.globalAlpha = .25 + R() * .4; box(x, ['#8a7ae0', '#c8b8ff', '#6a8ae8'][k % 3], a, b, 1, 1); } for (const [r, a] of [[26, .1], [19, .14]]) { x.globalAlpha = a; disc(x, '#fff2c8', 124, 56, r); } x.globalAlpha = 1; disc(x, '#fff2c8', 124, 56, 13); for (const [a, b, r] of [[119, 52, 3], [128, 60, 2], [126, 49, 1], [120, 61, 2]]) disc(x, '#e4cf98', a, b, r); }
    if (i === 4) for (let k = 0; k < 6; k++) { x.globalAlpha = .35; box(x, '#ffb8c0', R() * 110, 90 + k * 13, 36 + R() * 40, 2); x.globalAlpha = 1; }
  }));
  // [дальний, средний, ближний]: холст 324×130, верх на высоте y = 158
  land = [0, 1, 2, 3, 4].map(i => [0, 1, 2].map(n => canvas(LW, 130, x => {
    const R = mulberry(i * 10 + n + 3), wave = (c, y, a, k) => { for (let p = 0; p < LW; p++) box(x, c, p, y + Math.sin(p / LW * 6.283 * k + n) * a + Math.sin(p / LW * 6.283 * (k * 3 + 1)) * a * .3, 1, 140); };
    if (i === 0) {
      if (n === 0) { wave('#a85a88', 34, 6, 2); mosque(x, '#a85a88', 70, 26, 11); mosque(x, '#a85a88', 240, 30, 9); }
      if (n === 1) { wave('#743c78', 58, 5, 2); mosque(x, '#743c78', 180, 42, 15, '#ffb870'); galata(x, '#743c78', 40, 36, '#ffd98a'); for (let k = 0; k < 40; k++) box(x, '#ffb870', R() * LW, 66 + R() * 26, 1, 1); }
      if (n === 2) { blocks(x, '#2c1a4e', 92, R, 14, ['#ffcf7a', '#ffb35c', '#ff9a8a'], .26); galata(x, '#2c1a4e', 250, 46, '#ffe08a'); mosque(x, '#2c1a4e', 110, 66, 15, '#ffcf7a'); for (let k = 0; k < 14; k++) disc(x, '#20123c', R() * LW, 122, 5, 7); }
    }
    if (i === 1) {
      if (n === 0) { for (let k = 0; k < 9; k++) { const a = 18 + k * 36, r = 10 + R() * 9; for (const o of [-LW, 0, LW]) { disc(x, '#dff0ff', a + o, 40, r, r * .9); disc(x, '#ffffff', a + o - 2, 37, r * .75, r * .6); } } box(x, '#5aa0dc', 0, 42, LW, 90); for (let k = 0; k < 70; k++) box(x, '#8cc8f0', R() * LW, 44 + R() * 20, 4 + R() * 9, 1); }
      if (n === 1) { box(x, '#3a82c8', 0, 62, LW, 90); for (let p = 0; p < LW; p++) if (Math.sin(p * 6.283 / 18) > .2) box(x, '#a8dcf8', p, 62, 1, 1); for (let k = 0; k < 80; k++) box(x, '#62a8e0', R() * LW, 65 + R() * 30, 4 + R() * 9, 1); disc(x, '#5a7a6a', 236, 63, 26, 9); disc(x, '#7aa88a', 230, 59, 16, 5); box(x, '#5a5a78', 212, 63, 52, 4); box(x, '#ffffff', 250, 34, 7, 24); for (const b of [39, 48]) box(x, '#e0384f', 250, b, 7, 5); box(x, '#ffe08a', 251, 29, 5, 5); box(x, '#e0384f', 250, 26, 7, 3); box(x, '#ffffff', 222, 50, 9, 7); box(x, '#e0605a', 221, 47, 11, 3); }
      if (n === 2) { box(x, '#1f5a9e', 0, 92, LW, 60); for (let p = 0; p < LW; p++) { const v = Math.sin(p * 6.283 / 27) * 2; box(x, '#1f5a9e', p, 91 + v, 1, 5); box(x, v < -.6 ? '#ffffff' : '#7ac0ec', p, 90 + v, 1, 1); } for (let k = 0; k < 60; k++) box(x, '#3f86c8', R() * LW, 97 + R() * 30, 5 + R() * 10, 1); }
    }
    if (i === 2) {
      if (n === 0) peaks(x, 92, [[40, 74, 62], [128, 92, 74], [214, 70, 60], [286, 86, 66]], ['#9a8acc', '#7c6cb4', '#ffffff', '#cdc4ee'], R);
      if (n === 1) peaks(x, 104, [[84, 62, 60], [176, 50, 52], [262, 68, 66]], ['#5f58a4', '#484288', '#f0f2ff', '#a8aede'], R);
      if (n === 2) { wave('#3a3a78', 90, 7, 2); wave('#e8eeff', 98, 6, 3); wave('#c4d0f4', 112, 3, 2); for (let k = 0; k < 24; k++) { const im = A.fir[k % 3], a = (k * 37 + 9) % (LW - 26); x.drawImage(im, a, 108 - im.height + R() * 14); } for (const a of [66, 206]) { box(x, '#140e1c', a - 1, 93, 22, 15); box(x, '#8a5236', a, 94, 20, 13); for (let j = 0; j < 8; j++) box(x, '#ffffff', a + 7 - j * 1.4, 86 + j, 6 + j * 2.8, 1); box(x, '#ffd98a', a + 4, 98, 4, 4); box(x, '#ffd98a', a + 12, 98, 4, 4); } }
    }
    if (i === 3) {
      if (n === 0) wave('#1c2464', 62, 9, 2); if (n === 1) { wave('#141a4e', 80, 6, 3); for (let k = 0; k < 24; k++) box(x, '#ffcf7a', R() * LW, 88 + R() * 10, 1, 1); }
      if (n === 2) { wave('#0c1038', 98, 4, 2); for (let k = 0; k < 90; k++) box(x, '#1c2560', R() * LW, 104 + R() * 24, 1, 3); for (const [a, c] of [[70, '#e0384f'], [104, '#3f86d0'], [262, '#e0384f']]) { box(x, '#140e1c', a - 13, 87, 26, 17); disc(x, '#e6ecff', a, 91, 12, 8); box(x, '#f4f6ff', a - 12, 90, 25, 13); box(x, '#c4cdee', a + 5, 88, 8, 15); box(x, c, a - 12, 93, 25, 2); for (let q = -11; q < 12; q += 4) box(x, '#ffd25a', a + q, 93, 2, 1); box(x, '#7a3a2a', a - 3, 95, 6, 8); box(x, '#ffb35c', a - 2, 96, 4, 7); box(x, '#e6ecff', a - 2, 81, 5, 2); } }
    }
    if (i === 4) {
      if (n === 0) peaks(x, 100, [[36, 80, 64], [120, 98, 78], [206, 84, 64], [284, 92, 70]], ['#6a529c', '#4c3a80', '#ffe4ec', '#b4a0dc'], R);
      if (n === 1) { wave('#33285e', 72, 11, 1); box(x, '#33285e', 80, 10, 3, 80); box(x, '#33285e', 76, 34, 11, 6); box(x, '#ffcf7a', 77, 36, 9, 1); box(x, '#33285e', 81, 2, 1, 10); for (let k = 0; k < 46; k++) box(x, k % 3 ? '#ffcf7a' : '#ff9ab8', R() * LW, 84 + R() * 20, 1, 1); for (let q = 0; q < 40; q++) { const a = q * .157; box(x, '#5a4a90', 230 + Math.cos(a) * 17, 62 + Math.sin(a) * 17, 1, 1); } for (let q = 0; q < 12; q++) { const a = q * .5236; box(x, BULB[q & 3], 229 + Math.cos(a) * 17, 61 + Math.sin(a) * 17, 2, 2); } for (let q = 0; q < 22; q++) { box(x, '#5a4a90', 230 - q * .5, 62 + q, 1, 1); box(x, '#5a4a90', 230 + q * .5, 62 + q, 1, 1); } }
      if (n === 2) { blocks(x, '#1a1240', 94, R, 17, ['#ffcf7a', '#ffe08a', '#ff9ab8', '#7ad8ff'], .34); for (let k = 0; k < 16; k++) x.drawImage(A.fir[k % 3], k * 20 + 2, 124 - A.fir[k % 3].height); }
    }
  })));
}
const wrap = (v, n) => ((v % n) + n) % n;
// живность пейзажа: before — за ближним слоем, иначе — поверх
function alive(ctx, i, t, before) {
  if (before) {
    if (i === 1) { light(ctx, 253 - Math.round(dist * .3) % LW, 189, 16, '#ffe08a', .5 + .5 * Math.sin(t * 3)); put(ctx, A.sail, wrap(210 - dist * .36, 260) - 40, 214 + Math.sin(t * 1.6)); }
    if (i === 2) A.balloon.forEach((b, k) => put(ctx, b, wrap(60 + k * 96 - dist * (.12 + k * .03), 280) - 40, 86 + k * 24 + Math.sin(t * .8 + k * 2) * 4));
    if (i === 3) { const X = 190 - wrap(dist * .1 + t * 26, 420); for (let k = 0; k < 6; k++) { const a = X + k * 21; box(ctx, '#0a0c2a', a, 243, 20, 8); box(ctx, k ? '#3a4a9a' : '#e0384f', a, 242, 20, 7); for (let q = 0; q < 4; q++) box(ctx, '#ffe08a', a + 2 + q * 5, 244, 3, 3); } light(ctx, X - 4, 246, 12, '#ffe08a', .7); }
    if (i === 4) { const c = wrap(t * 9, 120); for (const o of [0, 60]) { const u = (c + o) % 120, X = wrap(82 - dist * .3, LW) - 40; box(ctx, '#ffd25a', X + 40 + u, 196 + u * .3, 5, 4); box(ctx, '#e0384f', X + 40 + u, 195 + u * .3, 5, 1); } light(ctx, wrap(82 - dist * .3, LW), 160, 7, '#ff4a6a', .5 + .5 * Math.sin(t * 4)); }
    return;
  }
  if (i === 0) { box(ctx, '#3a2a6e', 0, 268, W, 20); for (let k = 0; k < 26; k++) { ctx.globalAlpha = .35 + .35 * Math.sin(t * 3 + k * 1.9); box(ctx, k % 3 ? '#ffb870' : '#ffe8b0', wrap(k * 37 - dist * .7, W + 20) - 10, 270 + k * 5 % 17, 5 + k % 4 * 3, 1); } ctx.globalAlpha = 1; put(ctx, A.ship, wrap(230 - dist * .62, 330) - 60, 266 + Math.sin(t * 2)); }
  if (i === 1) { put(ctx, A.ship, wrap(120 - dist * .6, 380) - 60, 262 + Math.sin(t * 1.8) * 1.5); for (let k = 0; k < 3; k++) { const u = (t * .7 + k * .22) % 1.9, X = wrap(90 + k * 17 - dist * .75, 300) - 50; if (u < 1) { put(ctx, A.dolphin, X + u * 26, 276 - Math.sin(u * 3.14) * 26, { rot: (u - .5) * 1.8 }); } if (u > .92 && u < 1.15 || u < .1) { box(ctx, '#ffffff', X + (u < .1 ? 0 : 26) - 3, 272, 2, 3); box(ctx, '#ffffff', X + (u < .1 ? 0 : 26) + 3, 271, 2, 3); } } box(ctx, '#17467e', 0, 278, W, 10); }
  if (i === 3) { for (const a of [70, 104, 262]) { const X = wrap(a - dist * .5 + 60, LW) - 60; for (let k = 0; k < 4; k++) { const u = (t * .4 + k * .25) % 1; ctx.globalAlpha = .4 * (1 - u); box(ctx, '#c8d0ff', X + Math.sin(u * 5 + a) * 3, 238 - u * 22, 3, 3); } ctx.globalAlpha = 1; light(ctx, X, 258, 12, '#ffb35c', .35); } for (let k = 0; k < 3; k++) put(ctx, A.horse[Math.floor(t * 8 + k) & 1], wrap(40 + k * 25 - dist * .5 + t * 30, 330) - 40, 264 + k % 2 * 6 - Math.abs(Math.sin(t * 9 + k)) * 2); const u = t % 4.5; if (u < .5) for (let k = 0; k < 9; k++) { ctx.globalAlpha = 1 - k / 9; box(ctx, '#ffffff', 30 + u * 150 - k * 3, 36 + u * 60 - k * 1.2, 2, 1); } ctx.globalAlpha = 1; }
}
function strip2(ctx, x, w, t) { // взлётная полоса
  box(ctx, '#e6ecff', x, 235, w, 2); box(ctx, '#3a3560', x, 237, w, 51); box(ctx, '#4a4578', x, 237, w, 2); for (let k = 0; k < w / 26; k++) box(ctx, '#ffffff', x + 6 + k * 26, 258, 14, 2); for (let k = 0; k < w / 14; k++) { const on = Math.sin(t * 8 - k * .7) > -.2; box(ctx, on ? (k % 2 ? '#7ad8ff' : '#ffd25a') : '#5a5080', x + k * 14, 239, 3, 2); if (on && k % 2) light(ctx, x + k * 14 + 1, 240, 6, '#7ad8ff', .35); }
}
function draw(ctx, t, dt) {
  if (!A) make();
  if (g.ui.phase === 'play') update(dt); else fx.step(dt);
  const i = g.ui.endless ? Math.floor(dist / 2400) % 5 : Math.min(4, g.ui.level), kk = g.ui.endless ? dist % 2400 : 0;
  const scene = q => {
    ctx.drawImage(sky[q], 0, 0); for (let k = 0; k < 4; k++) { ctx.globalAlpha = q === 1 ? .8 : q === 3 ? .1 : .28; put(ctx, A.puff, wrap(k * 71 - dist * (.1 + k % 2 * .06), 230) - 34, 44 + k * 33); } ctx.globalAlpha = 1;
    for (const n of [0, 1, 2]) { if (n === 2) alive(ctx, q, t, true); const o = Math.round(dist * [.12, .3, .5][n]) % LW; for (let x = -o; x < W; x += LW) ctx.drawImage(land[q][n], x, 158); } alive(ctx, q, t, false);
  };
  scene(i); if (g.ui.endless && kk > 2250) { ctx.save(); ctx.beginPath(); const x = W - (kk - 2250) / 150 * W; ctx.rect(x, 0, W, H); ctx.clip(); scene((i + 1) % 5); ctx.restore(); box(ctx, '#ffffff', x - 1, 0, 2, H); }
  if (i === 2 || i === 4) drawSnow(ctx, snow, dt, W, H, .75);
  if (me) {
    const L = cfg(), X0 = px();
    if (!g.ui.endless && g.ui.level === 0 && dist < 420) { strip2(ctx, -40 - dist, 260, t); const x = 150 - dist; box(ctx, '#140e1c', x, 196, 12, 40); box(ctx, '#d8dcf0', x + 1, 197, 10, 39); box(ctx, '#140e1c', x - 4, 186, 20, 11); box(ctx, '#7ad8ff', x - 3, 188, 18, 6); box(ctx, '#e0384f', x - 3, 187, 18, 1); light(ctx, x + 6, 184, 7, '#ff4a6a', .5 + .5 * Math.sin(t * 6)); }
    for (const o of objs) {
      const x = o.x - dist; if (x > W + 40) continue;
      if (o.k === 'wind') { const c = o.d > 0 ? '#ffc4d4' : '#b8ffe0'; ctx.globalAlpha = .13; box(ctx, c, x, 15, o.w, H); for (let k = 0; k < 8; k++) { const y = wrap(k * 37 + t * 110 * o.d, 290) + 8, a = x + 5 + k * 17 % 34; ctx.globalAlpha = .75; for (let q = 0; q < 4; q++) { box(ctx, c, a + q, y + q * o.d, 2, 2); box(ctx, c, a + 7 - q, y + q * o.d, 2, 2); } ctx.globalAlpha = .3; box(ctx, c, a + 4, y - (o.d > 0 ? 12 : -4), 1, 12); } ctx.globalAlpha = 1; }
      if (o.k === 'heart') { const b = Math.sin(t * 5 + o.x * .05); light(ctx, x, o.y, 9, '#ff5a8a', .35); put(ctx, HEART, x, o.y + b * 1.5, b > .8 ? { k: 1.15 } : {}); }
      if (o.k === 'gift') { const b = Math.sin(t * 2 + o.ph); light(ctx, x, o.y, 22, '#bff4ff', .4); put(ctx, A.gift, x, o.y + b * 2, { rot: b * .14 }); }
      if (o.k === 'cloud') { const f = Math.sin(t * 3 + o.ph) > .9; put(ctx, A.cloud, x + (f ? Math.round(Math.sin(t * 60)) : 0), o.y + Math.sin(t + o.ph) * 1.5, { flip: o.b }); if (f) { light(ctx, x, o.y + 12, 20, '#ffe95a', .5); for (const [a, b, w, h] of [[1, 12, 4, 6], [-2, 17, 6, 2], [-3, 18, 3, 6], [-4, 23, 2, 4]]) { box(ctx, '#ffe95a', x + a, o.y + b, w, h); } } else for (let k = 0; k < 4; k++) box(ctx, '#a8c4ff', x - 15 + k * 10, o.y + 13 + (t * 30 + k * 5) % 12, 1, 3); }
      if (o.k === 'bird') put(ctx, A.bird[[0, 1, 2, 1][Math.floor(o.ph * 9) & 3]], x, o.y + Math.sin(o.ph * 9) * 1.5, { flip: true });
    }
    if (L.len < Infinity && !done && dist > L.len - 200 && g.ui.level < 4) { const x = L.len - dist + PX + 6; for (let k = 0; k < 13; k++) { const y = 30 + k * 17 + Math.sin(t * 3 + k) * 2, a = x + Math.sin(t * 2 + k * .6) * 3; disc(ctx, '#140e1c', a, y, 6, 7); disc(ctx, BULB[k & 3], a, y, 5, 6); box(ctx, '#ffffff', a - 3, y - 3, 2, 2); } } // финиш из шариков
    if (!g.ui.endless && g.ui.level === 4 && dist > L.len - 260) {
      const x = L.len - dist + 60; strip2(ctx, x - 260, 700, t); for (const [a, q] of [[60, 1], [158, 0]]) ctx.drawImage(A.fir[q], x + a, 238 - A.fir[q].height); const j = done === true ? Math.abs(Math.sin(t * 7)) * 5 : 0;
      put(ctx, A.cats[0], x + 80, 247 - (j > 2 ? 2 : 0)); put(ctx, A.cats[2], x + 126, 247 - (j < 2 ? 2 : 0)); put(ctx, DOG[Math.floor(t * 6) & 1], x + 144, 250); drawHero(ctx, 'nurken', 'left', done === true && j > 2 ? 0 : 1, x + 104, 256 - j); for (let k = 0; k < 3; k++) { const u = (t * .6 + k / 3) % 1; put(ctx, HEART, x + 104 + Math.sin(u * 6 + k) * 5, 206 - u * 34, { a: 1 - u }); }
    }
    for (const p of trail) { const a = p.t / .9; ctx.globalAlpha = a * .5; box(ctx, '#ffffff', p.x, p.y - 1, 3, 1 + a * 2); if (p.on) box(ctx, '#ffd0e0', p.x, p.y + 3, 3, 1); } ctx.globalAlpha = 1;
    if (!(me.inv > 0 && !done && Math.sin(t * 30) > .3)) {
      const low = me.y > 205 && (done === true || age < 1.5), rot = done === true && g.ui.level === 4 ? (me.y < 216 ? -.1 : 0) : clamp(me.vy / 380, -.28, .28) + (me.inv > 1 ? Math.sin(t * 40) * .12 : 0);
      if (low) for (const a of [-3, 12]) { box(ctx, '#140e1c', X0 + a - 1, me.y + 8, 5, 6); box(ctx, '#8a90b8', X0 + a, me.y + 9, 3, 3); } if (hold && !done) light(ctx, X0 - 2, me.y + 9, 9, '#ffb35c', .6); put(ctx, A.plane, X0, me.y, { rot }); if (t % 1 < .2) light(ctx, X0 - 19, me.y - 11, 7, '#ff4a6a', .9);
      if (me.sh) { const r = 27 + Math.sin(t * 4); light(ctx, X0, me.y, 30, '#8ae4ff', .28); for (let k = 0; k < 60; k++) { const a = k * .1047; ctx.globalAlpha = .45 + .4 * Math.sin(a * 2 + t * 3); box(ctx, k % 9 ? '#bff4ff' : '#ffc4f0', X0 + Math.cos(a) * r, me.y + Math.sin(a) * r * .72, 2, 1); } ctx.globalAlpha = .9; box(ctx, '#ffffff', X0 - 15, me.y - 13, 5, 2); box(ctx, '#ffffff', X0 - 18, me.y - 10, 2, 3); ctx.globalAlpha = 1; }
    }
    fx.draw(ctx);
  }
  if (g.ui.phase === 'play') { strip(ctx); const L = cfg(); if (L.len < Infinity) { const k = Math.min(1, dist / L.len); box(ctx, 'rgba(8,6,28,.7)', 8, 276, 146, 5); box(ctx, '#ffd25a', 9, 278, 144 * k, 1); box(ctx, '#ffffff', 8 + 142 * k, 276, 4, 5); put(ctx, HEART, 152, 278); } }
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="g.ui.endless ? 0 : 3" title="Самолёт" date="10 января" three="ни разу не задеть тучу и собрать 8 сердечек из 10"
    endless-text="Одна жизнь и всё небо. Сколько километров пролетишь?"
    :clear-text="g.ui.level === 4 ? 'Приземлились! Осталось повторить по-настоящему.' : `Сердечек: ${hud.got} из ${hud.all}. Летим дальше!`" fail-text="Потрясло немного… Взлетаем снова?"
    done-text="Маршрут выучен наизусть. Последняя дверка пройдена — до встречи завтра!"
    @down="hold = true" @up="hold = false" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless"><b>{{ hud.km }} км</b> · рекорд {{ Math.max(g.save.best || 0, hud.km) }}</template><template v-else>сердечки <b>{{ hud.got }}/{{ hud.all }}</b></template></template>
  </GameShell>
</template>
