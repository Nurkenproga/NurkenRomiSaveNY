<script setup>
// День 13 · «Мандарины». Проводи пальцем по летящим мандаринам. Хлопушку не задевать (−1 сердечко), гранат — три раза.
// Золотой мандарин (с 3-го уровня) ненадолго замедляет время. Почищенные складываются на блюдо справа.
// Три и больше одним движением — комбо: засчитывает лишний мандарин. Бесконечный режим: каждый упавший мандарин — сердечко.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, gradient, orb, sparks, useGame, strip, digits, HEART } from './shared/kit.js';
import { mulberry } from '../pixel/util.js';
import { light, garland, catSit } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const G = 235, OR = ['#c85a14', '#ff8a2a', '#ffc06a'], GR = ['#7a1230', '#c8243c', '#ff6a7a'];
const LEVELS = [
  { name: 'Первый ящик', text: 'Мандарины подпрыгивают — проведи по ним пальцем, чтобы почистить на лету!', n: 18, every: 1.25, group: [1, 2], pop: 0, big: 0 },
  { name: 'Хлопушки', text: 'Среди мандаринов попадаются хлопушки. Их не задевай — бабахнет!', n: 24, every: 1.2, group: [1, 3], pop: .3, big: 0 },
  { name: 'Гранаты', text: 'Гранат крепкий: чтобы раскрыть, проведи по нему три раза. А золотой мандарин замедляет время!', n: 28, every: 1.2, group: [1, 3], pop: .28, big: .18 },
  { name: 'Комбо', text: 'Почисть три и больше одним движением — комбо спасёт один упавший!', n: 36, every: 1.15, group: [2, 4], pop: .35, big: .1 },
  { name: 'Целый ящик', text: 'Нуркен явно переборщил с мандаринами. Почисть всё, что летит ♥', n: 50, every: 1, group: [2, 5], pop: .4, big: .14 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, hud.got / 90); return { n: Infinity, every: 1.25 - k * .5, group: [1, 3 + Math.round(k * 2)], pop: .2 + k * .3, big: .12 }; };
const hud = reactive({ hearts: 3, got: 0, msg: '' });
let items = [], halves = [], stains = [], trail = [], made = 0, pending = 0, slow = 0, goldT = 0, hop = 0, lost = 0, spawnT = 0, combo = 0, done = false, flash = 0, last = null;
const fx = sparks();
function reset() { S.clear(); fx.clear(); items = []; halves = []; stains = []; trail = []; made = lost = combo = pending = slow = hop = 0; goldT = 6; spawnT = .5; done = false; flash = 0; last = null; Object.assign(hud, { hearts: 3, got: 0 }); }
const g = useLevels(13, LEVELS, { reset });
const S = useGame(hud, 'tang', { g, slice, st: () => ({ items, lost, made, done, pending, slow }) });

function toss(kind) {
  const x = rnd(24, W - 24);
  items.push({ kind, x, y: H + 12, vx: (81 - x) * rnd(.1, .5) + rnd(-10, 10), vy: -rnd(272, 330), r: kind === 'big' ? 13 : 10, hp: kind === 'big' ? 3 : 1, a: rnd(0, 6), va: rnd(-3, 3), cool: 0 });
}
function spawn() {
  const L = cfg(), n = Math.min(L.n - made, Math.round(rnd(L.group[0], L.group[1])));
  for (let i = 0; i < n; i++) { made++; pending++; S.later(() => { pending--; toss(Math.random() < L.big ? 'big' : 'tan'); }, i * .13); }
  if (Math.random() < L.pop) S.later(() => toss('bang'), rnd(0, .4));
  if ((g.ui.endless || g.ui.level >= 2) && goldT <= 0) { goldT = 11; S.later(() => toss('gold'), .3); }
  spawnT = L.every + n * .12; sfx('whoosh');
}
function slice(x0, y0, x1, y1) {
  if (done) return;
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy; if (len < 2) return;
  for (const o of items) {
    if (o.dead || o.cool > 0) continue;
    const k = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / len, 0, 1); if (Math.hypot(o.x - x0 - dx * k, o.y - y0 - dy * k) > o.r + 3) continue;
    if (o.kind === 'bang') { o.dead = true; hud.hearts--; flash = .35; sfx('boom'); fx.pop(o.x, o.y, ['#ff5a8a', '#ffd25a', '#7ad8ff', '#7dd05a'], 26, 90); S.say('Бабах! Это хлопушка'); if (hud.hearts <= 0) finish(); continue; }
    if (o.kind === 'gold') { o.dead = true; slow = 3; sfx('gold'); fx.pop(o.x, o.y, ['#fff6c0', '#ffd25a', '#ffffff'], 26, 90); S.say('Время замедлилось!'); continue; }
    if (--o.hp > 0) { o.cool = .16; o.vy = Math.min(o.vy, -70); sfx('pop'); fx.pop(o.x, o.y, '#c8243c', 6); continue; }
    o.dead = true; hud.got++; combo++; sfx('splat'); if (o.kind === 'big') sfx('gold');
    const ang = Math.atan2(dy, dx); for (const d of [-1, 1]) halves.push({ x: o.x, y: o.y, vx: o.vx + Math.cos(ang + d * 1.57) * 34, vy: Math.min(o.vy, 0) * .4 + Math.sin(ang + d * 1.57) * 34, a: ang, va: d * 4, d, big: o.kind === 'big' });
    stains.push({ x: o.x, y: o.y, r: rnd(5, 9), t: 2.2, c: o.kind === 'big' ? '#a81e3c' : '#d9761e' }); fx.pop(o.x, o.y, o.kind === 'big' ? '#ff4a6a' : '#ffb04a', 8);
  }
}
function endCombo() { if (combo >= 3) { S.say(`Комбо ×${combo}!`, .9); hop = .5; fx.pop(81, 214, ['#ff8ab8', '#ffd25a', '#ffffff'], 14, 70); sfx('star', combo); if (g.ui.endless) hud.got += combo; else lost = Math.max(0, lost - 1); } combo = 0; }
function finish() {
  done = true;
  S.later(() => { if (g.ui.endless) return g.over(hud.got); const n = g.L().n, part = (n - lost) / n; hud.hearts <= 0 || part < .5 ? g.fail() : g.clear(part >= .92 && hud.hearts === 3 ? 3 : part >= .75 && hud.hearts > 1 ? 2 : 1); }, 1.1);
}
function update(dt) {
  goldT -= dt; hop = Math.max(0, hop - dt); if (slow > 0) { slow -= dt; dt *= .45; }
  S.tick(dt); fx.step(dt); flash = Math.max(0, flash - dt);
  for (const o of [...items, ...halves]) { o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; if (o.cool > 0) o.cool -= dt; }
  for (const o of items) if (!o.dead && o.vy > 0 && o.y > H + 14) { o.dead = true; if (o.kind !== 'bang' && o.kind !== 'gold' && !done) { lost++; if (g.ui.endless) { hud.hearts--; sfx('fall'); if (hud.hearts <= 0) finish(); } } }
  items = items.filter(o => !o.dead); halves = halves.filter(o => o.y < H + 20); for (const s of stains) s.t -= dt; stains = stains.filter(s => s.t > 0);
  for (const p of trail) p.t -= dt; trail = trail.filter(p => p.t > 0);
  if (done) return;
  const n = cfg().n; if (made < n && (spawnT -= dt) <= 0) spawn();
  if (made >= n && !pending && !items.length) finish(); // не по сумме «почищено + упало»: комбо прощает упавшие, сумма могла не сойтись
}

// ---- рисование: кухня в первое утро года ----
let bg = null, table = null, A = null;
const flakes = Array.from({ length: 16 }, (_, i) => ({ x: i * 29 % 70, y: i * 17 % 58, v: 5 + i % 4 * 3 }));
function make() {
  const seg = (r, C, f) => orb(r, C, (x, m) => { x.fillStyle = f[0]; for (let j = -r + 2; j <= r - 2; j++) for (let i = -r + 2; i <= r - 2; i++) if (Math.hypot(i, j) < r - 2.2) x.fillRect(m + i, m + j, 1, 1); x.fillStyle = f[1]; for (let k = 0; k < 6; k++) for (let q = 0; q < r - 2; q++) x.fillRect(Math.round(m + Math.cos(k * 1.047) * q), Math.round(m + Math.sin(k * 1.047) * q), 1, 1); });
  const tan = (C, leaf, dot) => orb(9, C, (x, m) => { box(x, '#5a3424', m - 1, m - 9, 2, 2); box(x, '#2a7460', m + 1, m - 10, 6, 3); box(x, leaf, m + 1, m - 10, 5, 2); x.fillStyle = dot; for (const [i, j] of [[3, 2], [-3, 4], [4, -3], [0, 6], [-5, 0], [1, -2], [6, 1]]) x.fillRect(m + i, m + j, 1, 1); });
  A = {
    tan: tan(OR, '#6ad080', '#e8741c'), gold: tan(['#d89a1a', '#ffe05a', '#fffbd0'], '#ffffff', '#ffffff'),
    big: orb(12, GR, (x, m) => { x.fillStyle = '#7a1230'; x.fillRect(m - 3, m - 13, 2, 3); x.fillRect(m, m - 13, 2, 4); x.fillRect(m + 3, m - 13, 2, 3); }),
    tanIn: seg(9, OR, ['#ffb04a', '#ffe0a0']), bigIn: seg(12, GR, ['#ff5a72', '#ffd0d8']),
    small: orb(4, OR, (x, m) => { x.fillStyle = '#ffe0a0'; x.fillRect(m, m - 3, 1, 7); x.fillRect(m - 2, m - 2, 1, 4); x.fillRect(m + 2, m - 2, 1, 4); }),
    cat: catSit(0, 1), catZ: catSit(0, 1, true),
    bang: sprite(['..yy..', '.y..y.', 'pppppp', 'pwwppw', 'pppppp', 'wwppww', 'pppppp', 'ppwwpp', 'pppppp', '.y..y.', '..yy..'], { p: '#7a4ae0', w: '#ffd25a', y: '#ff5a8a' }, 2)
  };
  const R = mulberry(13);
  bg = gradient(W, H, ['#3a2a5e', '#573468', '#7c4670', '#96586e', '#a8686c'], x => {
    // обои: полоски и ромбики со звёздочками
    for (let i = 0; i < W; i += 18) box(x, 'rgba(255,226,236,.05)', i, 15, 9, 235);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 10; i++) { const a = i * 18 + (j % 2) * 9 - 5, b = 24 + j * 19; box(x, 'rgba(255,214,190,.17)', a, b - 2, 1, 5); box(x, 'rgba(255,214,190,.17)', a - 2, b, 5, 1); }
    // окно: рассвет над Стамбулом
    box(x, '#1a1024', 39, 32, 84, 76); box(x, '#d8cbe8', 40, 33, 82, 74); box(x, '#f6efff', 40, 33, 82, 2);
    x.drawImage(gradient(76, 66, ['#46509e', '#7e6cc0', '#e08aa4', '#ffbc96', '#ffe2ae']), 43, 37);
    for (let j = -11; j <= 0; j++) box(x, '#fff6cc', 100 - Math.sqrt(121 - j * j), 88 + j, 2 * Math.sqrt(121 - j * j), 1);
    for (let i = 0; i < 76; i++) box(x, '#8a6ca8', 43 + i, 85 - Math.abs((i * 7 % 23) - 11) * .5, 1, 18);
    for (let i = 0; i < 11; i++) { const h = 9 + (i * 7 % 12); box(x, '#5a4488', 43 + i * 7, 101 - h, 7, h); box(x, '#f4f0ff', 43 + i * 7, 101 - h, 7, 1); if (R() < .8) box(x, '#ffd98a', 45 + i * 7, 104 - h, 2, 2); }
    for (let j = 0; j < 9; j++) { const w = Math.sqrt(81 - (9 - j) ** 2); box(x, '#46347a', 64 - w, 76 + j, w * 2, 1); } box(x, '#46347a', 54, 85, 21, 18); for (const a of [51, 76]) { box(x, '#46347a', a, 64, 2, 38); box(x, '#46347a', a, 60, 1, 4); }
    box(x, '#eef3ff', 43, 101, 76, 2); box(x, '#d8cbe8', 80, 37, 3, 66); box(x, '#d8cbe8', 43, 58, 76, 2);
    for (const [a, b] of [[43, 37], [83, 37], [43, 60], [83, 60]]) for (let k = 0; k < 7; k++) { box(x, 'rgba(255,255,255,.75)', a, b + k, 7 - k, 1); } // морозный уголок
    box(x, '#1a1024', 35, 107, 92, 5); box(x, '#f2eaff', 36, 107, 90, 3); box(x, '#b8a4d0', 36, 110, 90, 1);
    // шторы с подхватом
    for (const d of [-1, 1]) for (let j = 0; j < 84; j++) { const w = 20 - 11 * Math.sin(Math.min(1, j / 62) * 1.57) + Math.max(0, j - 62) * .35; for (let i = 0; i < w; i++) box(x, i > w - 1.5 ? '#5a1a34' : (i + (j >> 4)) % 5 < 2 ? '#c84a60' : '#a0344e', d < 0 ? 28 + i : 133 - i, 28 + j, 1, 1); if (j > 60 && j < 64) box(x, '#ffd25a', d < 0 ? 27 : 133 - w, 28 + j, w + 1, 1); }
    box(x, '#1a1024', 22, 25, 118, 4); box(x, '#d9a066', 23, 26, 116, 2); for (const a of [20, 138]) { box(x, '#1a1024', a, 24, 5, 6); box(x, '#ffd25a', a + 1, 25, 3, 4); }
    // на подоконнике: кактус в колпаке и чай
    box(x, '#1a1024', 44, 92, 9, 15); box(x, '#4fae6a', 45, 94, 7, 8); box(x, '#8fe0a0', 46, 94, 1, 8); box(x, '#c8743a', 44, 102, 9, 5); box(x, '#e0384f', 46, 90, 5, 3); box(x, '#fff', 45, 93, 7, 1); box(x, '#fff', 48, 88, 2, 2);
    box(x, '#1a1024', 104, 99, 10, 8); box(x, '#ff8ab8', 105, 100, 7, 7); box(x, '#ffd0e0', 105, 100, 2, 7); box(x, '#1a1024', 112, 101, 3, 4);
    // полки с банками, посудой и фото-сердечком
    const jar = (a, y, c, l) => { box(x, '#1a1024', a - 1, y - 13, 10, 14); box(x, c, a, y - 10, 8, 10); box(x, 'rgba(255,255,255,.4)', a, y - 10, 2, 10); box(x, l, a, y - 12, 8, 2); box(x, '#fff6e8', a + 1, y - 7, 6, 4); box(x, '#e0384f', a + 3, y - 6, 2, 2); };
    for (const y of [142, 190]) for (const a of [0, 132]) { box(x, '#1a1024', a, y, 30, 6); box(x, '#b87a48', a, y, 30, 3); box(x, '#e8b880', a, y, 30, 1); for (let i = 0; i < 30; i++) box(x, '#ffffff', a + i, y + 3, 1, i % 5 === 2 ? 3 : i % 5 ? 2 : 1); }
    jar(3, 142, '#ff8a9a', '#ffd25a'); jar(15, 142, '#8fd0ff', '#e0384f'); jar(137, 142, '#ffc85a', '#7dd05a'); jar(149, 142, '#b08aff', '#ffd25a');
    for (let k = 0; k < 4; k++) { box(x, '#1a1024', 3, 185 - k * 4, 14, 5); box(x, ['#fff6e8', '#a8d8ff', '#fff6e8', '#ffb0c8'][k], 4, 186 - k * 4, 12, 3); }
    box(x, '#1a1024', 20, 177, 8, 13); box(x, '#7dd05a', 21, 178, 6, 12); box(x, '#c8f0a8', 21, 178, 2, 12);
    box(x, '#1a1024', 135, 174, 16, 16); box(x, '#ffd25a', 136, 175, 14, 14); box(x, '#2a1f4a', 138, 177, 10, 10); x.drawImage(HEART, 138, 178); jar(152, 190, '#ff9ac0', '#fff6e8');
    // флажки 2027
    for (let i = 0; i < 4; i++) { const a = 48 + i * 18, y = 122 + (i % 3 ? 4 : 0), c = ['#e0384f', '#3fae78', '#ffc83a', '#4a9ae0'][i]; for (let k = 0; k < 15; k++) { box(x, '#1a1024', a - 1 + (k > 10 ? k - 10 : 0), y + k, 16 - (k > 10 ? (k - 10) * 2 : 0), 1); if (k < 14) box(x, c, a + (k > 10 ? k - 10 : 0), y + k, 14 - (k > 10 ? (k - 10) * 2 : 0), 1); } digits(x, [2, 0, 2, 7][i], a + 7, y + 8, '#ffffff', 2); }
    for (let i = 34; i < 129; i++) box(x, '#f2e6c8', i, 121 + Math.round(Math.sin((i - 34) / 94 * 3.14) * 4) - 1, 1, 1);
  });
  // стол со скатертью — поверх Ромы
  table = canvas(W, 48, x => {
    box(x, '#1a1024', 0, 0, W, 48); box(x, '#fff2ea', 0, 1, W, 13); box(x, '#ffffff', 0, 1, W, 2); for (let i = 0; i < W; i += 12) { box(x, '#ffc4cc', i, 1, 6, 12); box(x, '#ff96a6', i, 5, 6, 4); box(x, '#ffc4cc', i + 6, 5, 6, 4); }
    for (let i = 0; i < W; i++) { const h = 3 + Math.round(Math.abs(Math.sin(i / 9 * 3.14 / 2)) * 4); box(x, '#d85a70', i, 14, 1, h); box(x, '#ffe0e4', i, 13 + h, 1, 1); }
    for (let y = 22; y < 48; y++) for (let i = 0; i < W; i += 27) { box(x, y % 9 ? '#8a5430' : '#6a3e24', i, y, 26, 1); }
    for (let i = 0; i < W; i += 27) box(x, '#5a3018', i + 26, 22, 1, 26);
  });
}
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  for (const f of flakes) { f.y = (f.y + f.v * dt) % 62; const x = 44 + (f.x + Math.sin(t + f.v + f.y * .1) * 3 + 74) % 74; if (Math.abs(x - 81.5) > 2) box(ctx, '#ffffff', x, 38 + f.y, 1, 1); }
  // солнечный луч из окна с пылинками
  ctx.globalAlpha = .07; ctx.fillStyle = '#ffe2ae'; ctx.beginPath(); ctx.moveTo(44, 110); ctx.lineTo(118, 110); ctx.lineTo(96, 240); ctx.lineTo(-20, 240); ctx.fill(); ctx.globalAlpha = 1;
  for (let i = 0; i < 9; i++) box(ctx, 'rgba(255,240,200,.5)', 30 + i * 9 + Math.sin(t * .5 + i) * 6, 228 - (t * 5 + i * 31) % 110, 1, 1);
  for (let k = 0; k < 5; k++) box(ctx, 'rgba(255,255,255,.35)', 108 + Math.sin(t * 2 + k) * 2, 97 - k * 3, 1, 2);
  garland(ctx, t, 0, W, 16, { sag: 4 });
  for (const s of stains) { ctx.globalAlpha = Math.min(.6, s.t * .4); box(ctx, s.c, s.x - s.r, s.y - 2, s.r * 2, 5); box(ctx, s.c, s.x - 3, s.y - s.r, 6, s.r * 2); box(ctx, s.c, s.x - s.r + 2, s.y - s.r + 2, s.r * 2 - 4, s.r * 2 - 4); box(ctx, s.c, s.x + s.r, s.y + 4, 3, 3); box(ctx, s.c, s.x - 2, s.y + s.r, 2, 7 - s.t * 3); ctx.globalAlpha = 1; }
  // Рома и кот за столом, на столе — ящик и блюдо
  drawHero(ctx, 'roma', 'down', 1, 81, 261 - Math.sin(hop / .5 * 3.14) * 7);
  put(ctx, t % 3.7 < .15 ? A.catZ : A.cat, 56, 243 - (combo > 2 ? Math.abs(Math.sin(t * 9)) * 2 : 0));
  ctx.drawImage(table, 0, 247);
  const n = cfg().n, all = g.ui.phase === 'play', left = all ? (n === Infinity ? 7 : Math.ceil(7 * (1 - made / n))) : 7, got = all ? (n === Infinity ? Math.min(15, hud.got >> 2) : Math.round(15 * Math.min(1, hud.got / n))) : 15;
  for (let i = 0; i < left; i++) put(ctx, A.tan, 11 + (i < 4 ? i * 9 : (i - 4) * 9 + 5), i < 4 ? 246 : 239);
  box(ctx, '#1a1024', 2, 248, 45, 24); for (let i = 0; i < 3; i++) { box(ctx, '#b87a48', 3, 249 + i * 8, 43, 6); box(ctx, '#e0a868', 3, 249 + i * 8, 43, 1); } for (const a of [5, 40]) box(ctx, '#8a5430', a, 249, 3, 22); box(ctx, '#fff6e8', 15, 254, 19, 11); ctx.drawImage(HEART, 20, 256);
  box(ctx, '#1a1024', 109, 256, 50, 5); box(ctx, '#ffffff', 110, 256, 48, 3); box(ctx, '#7ad8ff', 112, 258, 44, 1); box(ctx, '#1a1024', 122, 261, 24, 3); box(ctx, '#d8e4ff', 123, 260, 22, 3);
  for (let i = 0, row = 0, k = 0; i < got; i++) { put(ctx, A.small, 118 + row * 4 + k * 8, 252 - row * 7); if (++k >= 5 - row) { k = 0; row++; } }
  for (const o of halves) { ctx.save(); ctx.translate(Math.round(o.x), Math.round(o.y)); ctx.rotate(o.a); const c = o.big ? A.bigIn : A.tanIn, h = c.height; ctx.drawImage(c, 0, o.d > 0 ? h >> 1 : 0, h, h >> 1, -h / 2, o.d > 0 ? 0 : -(h >> 1), h, h >> 1); ctx.restore(); }
  for (const o of items) { if (o.kind === 'bang') light(ctx, o.x, o.y, 22, '#ff5a8a', .4); if (o.kind === 'gold') light(ctx, o.x, o.y, 26, '#ffd25a', .55 + .2 * Math.sin(t * 9)); put(ctx, A[o.kind], o.x, o.y, { rot: o.a * .5 }); if (o.kind === 'bang') box(ctx, t * 12 % 2 < 1 ? '#fff6c0' : '#ff8a2a', o.x - 1, o.y - 15, 3, 3); if (o.kind === 'big') for (let i = 0; i < 3; i++) box(ctx, i < o.hp ? '#ffffff' : '#5a1a30', o.x - 6 + i * 5, o.y + 15, 3, 3); }
  for (const pass of [0, 1]) for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b.cut) continue; const m = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2), w = Math.max(1, Math.round(b.t * 18)) + (pass ? 0 : 2); for (let k = 0; k <= m; k++) box(ctx, pass ? '#ffffff' : '#ff9a3a', a.x + (b.x - a.x) * k / (m || 1) - w / 2, a.y + (b.y - a.y) * k / (m || 1) - w / 2, w, w); }
  fx.draw(ctx);
  if (slow > 0) { ctx.globalAlpha = Math.min(.2, slow * .2); box(ctx, '#ffd25a', 0, 0, W, H); ctx.globalAlpha = 1; }
  if (flash > 0) { ctx.globalAlpha = flash; box(ctx, '#ffffff', 0, 0, W, H); ctx.globalAlpha = 1; }
  if (g.ui.phase === 'play') strip(ctx);
}
function down(p) { last = p; combo = 0; trail.push({ ...p, t: .2, cut: true }); }
function move(p) { if (last) slice(last.x, last.y, p.x, p.y); last = p; trail.push({ ...p, t: .2 }); }
function up() { last = null; endCombo(); }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" title="Мандарины" date="1 января" three="почистить почти все и не задеть хлопушки"
    endless-text="Три сердечка: упавший мандарин или хлопушка — минус одно. Комбо даёт очки вдвойне!"
    :clear-text="`Почищено: ${hud.got}. Вся кухня пахнет Новым годом!`" fail-text="Мандарины разбежались… Ещё ящик?"
    done-text="Ящик пуст, а пальцы пахнут праздником. Дверка 1 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless">очки <b>{{ hud.got }}</b></template><template v-else>мандарины <b>{{ Math.min(hud.got, g.L().n) }}/{{ g.L().n }}</b></template></template>
  </GameShell>
</template>
