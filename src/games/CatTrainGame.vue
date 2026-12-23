<script setup>
// День 10 · «Котопоезд». Рома идёт по двору, свайп — поворот. Котики пристраиваются за ней хвостом.
// Забор, ёлка, сугроб-пёс или собственный хвост — минус сердечко, два последних котика разбегаются.
// После столкновения Рома стоит и ждёт свайпа (и пару секунд проходит сквозь хвост) — чтобы не терять всё сразу.
// Бесконечный режим: ускоряется, очки — за котиков. Секрет: чёрный кот (пасхалка blackcat).
import { reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { box, canvas, gradient, put, sprite, strip, HEART } from './shared/kit.js';
import { BULB, DOG, FUR, catWalk, fir, garland, light } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { findEgg, hasEgg } from '../data/eggs.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, C = 16, COLS = 9, ROWS = 13, X0 = 9, Y0 = 58;

const LEVELS = [
  { name: 'Первые котики', text: 'Свайпай, куда идти. Котики пристроятся за тобой — собери 6 и не врежься в забор!', goal: 6, speed: 2.9, trees: 0 },
  { name: 'Ёлочки', text: 'Во дворе выросли ёлки — обходи их. И не наступи на свой кошачий хвост!', goal: 8, speed: 3.2, trees: 4 },
  { name: 'Рыбка', text: 'Иногда появляется рыбка — на неё сбегаются сразу 2 котика. Но она быстро исчезает!', goal: 11, speed: 3.4, trees: 4, fish: true },
  { name: 'Соседский пёс', text: 'По двору гуляет пёс. Он добрый, но котики его боятся — не столкнись с ним!', goal: 12, speed: 3.5, trees: 3, dog: true },
  { name: 'Котопоезд', text: 'Полный состав! 16 котиков, ёлки, пёс и рыбка — отведи всех в тепло ♥', goal: 16, speed: 3.8, trees: 4, dog: true, fish: true }
];
const ENDLESS = { speed: 3.1, trees: 4, dog: true, fish: true };
const cfg = () => (g.ui.endless ? ENDLESS : g.L());

const hud = reactive({ hearts: 3, cats: 0, score: 0, msg: '' });
let path = [], cats = [], dir = null, queue = [], prog = 0, food = null, fish = null, fishIn = 0, black = null, blackSeen = false,
  trees = [], dog = null, ghost = 0, hop = 0, puffs = [], prints = [], runaway = [], done = false, face = 'down', msgT = 0, endT = 0;
const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
const inside = c => c[0] >= 0 && c[1] >= 0 && c[0] < COLS && c[1] < ROWS;

function say(m, ms = 1300) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
// path[0] — клетка Ромы, path[i] — клетка i-го котика
const body = () => path.slice(1, cats.length + 1);
function free(minDist = 0) {
  const out = [];
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const c = [x, y];
    if ([...path.slice(0, cats.length + 2), ...trees, food?.c, fish?.c, black?.c].some(q => same(q, c))) continue;
    if (dog && y === dog.y) continue;
    if (Math.abs(x - path[0][0]) + Math.abs(y - path[0][1]) < minDist) continue;
    out.push(c);
  }
  return out[Math.floor(Math.random() * out.length)] || null;
}
const spawnCat = () => { const c = free(2) || free(); food = c && { c, fur: Math.floor(Math.random() * FUR.length) }; };

function reset() {
  clearTimeout(endT);
  Object.assign(hud, { hearts: 3, cats: 0, score: 0, msg: '' });
  path = [[4, 6], [4, 7]]; cats = []; dir = null; queue = []; prog = 0; fish = null; fishIn = 7; black = null; blackSeen = false;
  ghost = 0; hop = 0; puffs = []; prints = []; runaway = []; done = false; face = 'down'; food = null; trees = [];
  dog = cfg().dog ? { x: 0, y: 2, dir: 1, t: 0 } : null;
  // ёлки не у стен и не вплотную друг к другу — чтобы не было тупиков
  for (let k = 0; k < 200 && trees.length < cfg().trees; k++) {
    const c = [1 + Math.floor(Math.random() * (COLS - 2)), 1 + Math.floor(Math.random() * (ROWS - 2))];
    if (Math.abs(c[0] - 4) + Math.abs(c[1] - 6) < 3 || (dog && c[1] === dog.y)) continue;
    if (trees.some(q => Math.abs(q[0] - c[0]) < 2 && Math.abs(q[1] - c[1]) < 2)) continue;
    trees.push(c);
  }
  spawnCat();
}
const g = useLevels(10, LEVELS, { reset });
if (store.dev) window.__cats = { g, hud, turn, st: () => ({ path, n: cats.length, dir, food, fish, black, trees, dog, ghost, COLS, ROWS }) };

function turn(d) {
  if (g.ui.phase !== 'play' || done) return;
  const last = queue[queue.length - 1] || dir;
  if (d === last) return;
  // назад нельзя, если за спиной котики (после столкновения — можно)
  if (last && cats.length && D[last][0] === -D[d][0] && D[last][1] === -D[d][1]) return;
  if (queue.length < 2) queue.push(d);
}
function join(fur, n = 1) {
  for (let i = 0; i < n; i++) cats.push(fur);
  hud.cats = cats.length; hud.score += 10 * n; sfx('meow');
  if (g.ui.endless && Math.floor(hud.score / 100) > Math.floor((hud.score - 10 * n) / 100)) say('Быстрее!');
}
function puff(c, col) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; puffs.push({ x: X0 + c[0] * C + 8, y: Y0 + c[1] * C + 8, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, t: .5, col }); } }
function crash(why) {
  if (done) return;
  sfx(why === 'Гав!' ? 'bark' : 'hit');
  hud.hearts--; dir = null; queue = []; prog = 0; ghost = 2.6; hop = .4;
  for (let i = 0; i < 2 && cats.length; i++) { const c = path[cats.length], fur = cats.pop(); if (c) runaway.push({ x: c[0], y: c[1], fur, t: 1, d: i ? 1 : -1 }); }
  hud.cats = cats.length; puff(path[0], '#ffffff');
  if (hud.hearts <= 0) { done = true; say('Котики разбежались…'); endT = setTimeout(() => (g.ui.endless ? g.over(hud.score) : g.fail()), 1000); }
  else say(why + ' Свайпни, куда идти');
}
function step() {
  if (queue.length) dir = queue.shift();
  if (!dir) return;
  face = dir;
  const n = [path[0][0] + D[dir][0], path[0][1] + D[dir][1]];
  if (!inside(n)) return crash('Забор!');
  if (trees.some(c => same(c, n))) return crash('Ёлка!');
  // последний котик уйдёт со своей клетки — туда можно
  if (ghost <= 0 && path.slice(1, cats.length).some(c => same(c, n))) return crash('Ой, хвостик!');
  prints.push({ c: path[0], d: dir, t: 5 });
  path.unshift(n); if (path.length > 60) path.pop();
  if (food && same(food.c, n)) { join(food.fur); puff(n, FUR[food.fur][0]); spawnCat(); }
  if (fish && same(fish.c, n)) { join(Math.floor(Math.random() * FUR.length), 2); puff(n, '#7ad8ff'); sfx('gold'); fish = null; fishIn = 9; say('Рыбка! +2 котика'); }
  if (black && same(black.c, n)) { black = null; join(9); puff(n, '#ffd25a'); findEgg('blackcat') ? say('Пасхалка! Это же кот из нашей комнаты!', 2600) : say('Мур!'); }
  if (!g.ui.endless && cats.length >= g.L().goal) { done = true; say('Все котики в сборе!'); endT = setTimeout(() => g.clear(hud.hearts), 1500); }
}
function update(dt) {
  if (dir) ghost = Math.max(0, ghost - dt); // пока стоим и думаем — защита не тратится
  hop = Math.max(0, hop - dt);
  for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; } puffs = puffs.filter(p => p.t > 0);
  for (const p of prints) p.t -= dt; prints = prints.filter(p => p.t > 0);
  for (const r of runaway) { r.x += r.d * dt * 6; r.t -= dt; } runaway = runaway.filter(r => r.t > 0);
  if (done) return;
  const L = cfg(), sp = g.ui.endless ? Math.min(5.6, L.speed + hud.score / 100 * .22) : L.speed;
  if (!dir && queue.length) step();
  else if (dir) { prog += dt * sp; while (prog >= 1 && dir && !done) { prog -= 1; step(); } }
  if (L.fish) {
    if (fish) { fish.t -= dt; if (fish.t <= 0) { fish = null; fishIn = 8; } }
    else if (dir && (fishIn -= dt) <= 0) { const c = free(2); if (c) fish = { c, t: 6 }; else fishIn = 3; }
  }
  // чёрный кот приходит один раз за уровень, когда собрано 6 котиков (с 3-го уровня)
  if (!black && !blackSeen && cats.length >= 6 && (g.ui.endless || g.ui.level >= 2)) { const c = free(3); if (c) { black = { c, t: 9 }; blackSeen = true; } }
  if (black && (black.t -= dt) <= 0) black = null;
  if (dog && dir) {
    dog.t += dt; dog.x += dog.dir * dt * 1.6;
    if (dog.x > COLS - 1) { dog.x = COLS - 1; dog.dir = -1; } if (dog.x < 0) { dog.x = 0; dog.dir = 1; }
    if (ghost <= 0 && path[0][1] === dog.y && Math.abs(path[0][0] - dog.x) < .75) crash('Гав!');
  }
}

// ---- рисование: вечерний двор, фонари, гирлянды ----
const LAMPS = [[5, 118], [157, 118], [5, 214], [157, 214]];
let bg = null, A = null;
const snow = makeSnow(40, W, H, 21);
// котик в клетке: у каждого третьего — колпак, шарфики разные
function cat(ctx, cx, cy, fur, right, t, i = 0, hat = false) {
  const im = catWalk(fur, i, hat)[Math.floor(t * 7 + i) & 1], y = cy + 14 - Math.abs(Math.sin(t * 9 + i)) * 1.5;
  box(ctx, 'rgba(40,40,100,.28)', cx + 2, cy + 13, 12, 2); put(ctx, im, cx + 8, y - im.height / 2, { flip: right });
}
function make() {
  A = { tree: fir(25, 8), fish: sprite(['...bbb....b', '.bbbbbbb.bb', 'bkbbwbwbbb.', 'bbbbbwbwbb.', '.bwwwwbb.bb', '...bbb....b'], { b: '#4ab8f0', k: '#0a1a3a', w: '#c8f0ff' }),
    man: sprite(['....kkkkk....', '....kkkkk....', '....krrrk....', '..kkkkkkkkk..', '....wwwww....', '...wkwwwkw...', '...wwwoooo...', '...wwwwwww...', '...rrrrrrr...', '..wwwwwwrww..', '.wwwwkwwrwww.', '.wwwwwwwwwww.', '.wwwwkwwwwws.', '.wwwwwwwwwss.', '..wwwwwwsss..'], { k: '#2e2650', r: '#e0384f', w: '#ffffff', o: '#ff8a2a', s: '#b9c8f4' }) };
  const R = mulberry(10), SKY = 62;
  bg = gradient(W, H, ['#0a0a2c', '#1a1650', '#44307c', '#5a3c88', '#5a3c88', '#5a3c88', '#5a3c88', '#5a3c88', '#5a3c88'], x => {
    for (let i = 0; i < 40; i++) box(x, R() < .3 ? '#fff6c8' : '#9aa0d8', R() * W, 15 + R() * 26, 1, 1);
    for (let j = -6; j <= 6; j++) box(x, '#fff2c8', 146 - Math.sqrt(36 - j * j), 25 + j, 2 * Math.sqrt(36 - j * j), 1); box(x, '#e8d49a', 143, 23, 3, 2);
    // дома вокруг двора
    const cols = ['#a8485a', '#4a6aa8', '#b8783e', '#5a8a6a', '#8a5aa0', '#a8485a'];
    for (let k = 0; k < 6; k++) { const a = k * 28 - 3, w = 27, h = 21 + (k * 7 % 11), y = SKY - 5 - h; box(x, '#140e1c', a - 1, y, w + 2, h + 2); box(x, cols[k], a, y, w, h); for (let j = y + 3; j < SKY; j += 3) box(x, 'rgba(0,0,0,.12)', a, j, w, 1); for (let j = 0; j < 6; j++) { box(x, '#140e1c', a - 2 + j * 2, y - j - 1, w + 4 - j * 4, 1); box(x, j < 2 ? '#c9d4f8' : '#ffffff', a - 1 + j * 2, y - j, w + 2 - j * 4, 1); } for (let j = y + 5; j < SKY - 10; j += 10) for (let i = a + 3; i < a + w - 4; i += 8) { const on = R() < .75; box(x, '#140e1c', i - 1, j - 1, 6, 7); box(x, on ? '#ffd27a' : '#2a2250', i, j, 4, 5); if (on) box(x, '#fff4cc', i, j, 4, 2); box(x, '#ffffff', i - 1, j + 6, 6, 1); } box(x, '#140e1c', a + w - 8, y - 9, 5, 7); box(x, '#7a4a50', a + w - 7, y - 8, 3, 6); box(x, '#ffffff', a + w - 8, y - 10, 5, 2); }
    // снег: синий в тени, тёплый под фонарями и у окон
    const ramp = ['#7c8cc8', '#92a3da', '#a9b8e8', '#c2cef4', '#dce2f8', '#f6e8d8', '#ffeec8'];
    for (let y = SKY - 5; y < H; y++) for (let i = 0; i < W; i++) {
      let l = .16 + Math.max(0, 1 - (y - SKY + 5) / 34) * .28; for (const [a, b] of LAMPS) l += Math.max(0, 1 - Math.hypot(i - a, (y - b - 8) * 1.15) / 58) * .62;
      const cx = Math.floor((i - X0) / C), cy = Math.floor((y - Y0) / C); if (cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS) l += (cx + cy) % 2 ? .07 : -.03; else l -= .06;
      box(x, ramp[Math.max(0, Math.min(6, Math.floor(Math.min(1, l) * 6 + bayer(i, y))))], i, y, 1, 1);
    }
    for (let i = 0; i < 90; i++) box(x, R() < .5 ? 'rgba(255,255,255,.6)' : 'rgba(80,100,180,.25)', R() * W, SKY + R() * 224, 1 + R() * 4, 1);
    // забор со снежными шапками
    const x1 = X0 + COLS * C, y1 = Y0 + ROWS * C, rail = (a, b, w, h) => { box(x, '#3a2030', a, b, w, h); box(x, '#9a6450', a, b, Math.max(1, w - 1), Math.max(1, h - 1)); };
    rail(X0 - 4, Y0 - 5, COLS * C + 8, 2); rail(X0 - 4, y1 + 2, COLS * C + 8, 2); rail(X0 - 5, Y0 - 5, 3, ROWS * C + 8); rail(x1 + 2, Y0 - 5, 3, ROWS * C + 8);
    const post = (a, b) => { box(x, '#3a2030', a - 2, b - 1, 5, 9); box(x, '#b87a5c', a - 1, b, 3, 7); box(x, '#d89a78', a - 1, b, 1, 7); box(x, '#ffffff', a - 2, b - 2, 5, 2); };
    for (let i = 0; i <= COLS * 2; i++) { post(X0 + i * C / 2, Y0 - 9); post(X0 + i * C / 2, y1 - 1); } for (let j = 1; j < ROWS; j++) for (const a of [X0 - 4, x1 + 3]) { box(x, '#ffffff', a - 1, Y0 + j * C - 6, 3, 2); }
    // под забором: ёлки, снеговик, сугробы
    for (let i = 0; i < W; i++) box(x, '#eef3ff', i, 279 - Math.abs(Math.sin(i / 21)) * 4, 1, 12);
  });
}
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  if (!path.length) return;
  const k = dir && !done ? Math.min(1, prog) : 0;
  const things = [];                       // сортируем по y, чтобы ближние перекрывали дальних
  const add = (y, fn) => things.push([y, fn]);
  const lerp = (a, b) => [X0 + (a[0] + (b[0] - a[0]) * k) * C, Y0 + (a[1] + (b[1] - a[1]) * k) * C];
  // следы на снегу
  for (const p of prints) { const a = Math.min(.45, p.t * .15), x = X0 + p.c[0] * C + 8, y = Y0 + p.c[1] * C + 11, h = p.d === 'left' || p.d === 'right'; ctx.globalAlpha = a; for (const q of [-4, 3]) { box(ctx, '#5a6cb0', h ? x + q : x - 3, h ? y : y + q, 2, 2); box(ctx, '#5a6cb0', h ? x + q + 2 : x + 2, h ? y + 3 : y + q + 2, 2, 2); } ctx.globalAlpha = 1; }
  for (const c of trees) add(c[1] + .1, () => { const x = X0 + c[0] * C + 8, y = Y0 + c[1] * C; box(ctx, 'rgba(40,40,100,.28)', x - 8, y + 13, 17, 3); put(ctx, A.tree, x, y); for (let i = 0; i < 6; i++) { const q = i * 4 - 11, w = [0, -2, 2, -3, 3, -4][i], on = Math.sin(t * 3 + i * 2 + c[0]) > -.2; box(ctx, on ? BULB[i & 3] : '#4a3a5e', x + w, y + q, 2, 2); if (on) light(ctx, x + w + 1, y + q + 1, 5, BULB[i & 3], .5); } box(ctx, '#ffd25a', x - 1, y - 18, 3, 3); box(ctx, '#fff6c8', x, y - 19, 1, 5); });
  if (food) add(food.c[1], () => { const x = X0 + food.c[0] * C, y = Y0 + food.c[1] * C, b = Math.sin(t * 5); light(ctx, x + 8, y + 9, 15, '#ffb35c', .4 + .15 * b); cat(ctx, x, y, food.fur, false, 0, food.fur); put(ctx, HEART, x + 8, y - 5 + b * 1.5); });
  if (fish && (fish.t > 2 || Math.sin(t * 16) > 0)) add(fish.c[1], () => { const x = X0 + fish.c[0] * C + 8, y = Y0 + fish.c[1] * C + 9; light(ctx, x, y, 15, '#4ab8f0', .6); put(ctx, A.fish, x, y + Math.sin(t * 6) * 1.5); });
  if (black && (black.t > 2 || Math.sin(t * 16) > 0)) add(black.c[1], () => { const x = X0 + black.c[0] * C, y = Y0 + black.c[1] * C; if (!hasEgg('blackcat')) light(ctx, x + 8, y + 9, 18, '#ffd25a', .7); cat(ctx, x, y, 9, true, 0); });
  if (dog) add(dog.y, () => { const x = X0 + dog.x * C + 8, y = Y0 + dog.y * C; box(ctx, 'rgba(40,40,100,.28)', x - 7, y + 13, 14, 2); put(ctx, DOG[dir ? Math.floor(t * 6) & 1 : 0], x, y + 8, { flip: dog.dir > 0 }); });
  // котики едут из своей клетки в следующую
  cats.forEach((fur, i) => {
    const a = path[i + 1] || path[path.length - 1], b = path[i] || a, [x, y] = lerp(a, b);
    add(a[1] + (b[1] - a[1]) * k, () => { if (ghost > 0 && Math.sin(t * 22) > .2) return; cat(ctx, x, y, fur, b[0] > a[0], dir && !done ? t : 0, i, i % 3 === 1); });
  });
  {
    const n = queue[0] || dir, b = n ? [path[0][0] + D[n][0], path[0][1] + D[n][1]] : path[0];
    const blocked = !inside(b) || trees.some(c => same(c, b)), kk = blocked ? Math.min(k, .25) : k;
    const x = X0 + (path[0][0] + (b[0] - path[0][0]) * kk) * C + 8, y = Y0 + (path[0][1] + (b[1] - path[0][1]) * kk) * C + 15;
    add(path[0][1] + (b[1] - path[0][1]) * kk + .05, () => { box(ctx, 'rgba(40,40,100,.3)', x - 7, y - 1, 14, 2); drawHero(ctx, 'roma', done ? 'down' : face, dir && !done ? [0, 1, 2, 1][Math.floor(t * 8) % 4] : 1, x, y - Math.sin(hop / .4 * Math.PI) * 6); });
  }
  things.sort((a, b) => a[0] - b[0]).forEach(z => z[1]());
  for (const r of runaway) cat(ctx, X0 + r.x * C, Y0 + r.y * C, r.fur, r.d > 0, t * 2);
  for (const p of puffs) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
  if (done && hud.hearts > 0) for (let i = 0; i < cats.length; i++) { const c = path[i + 1]; if (c) put(ctx, HEART, X0 + c[0] * C + 8, Y0 + c[1] * C - ((t * 14 + i * 5) % 12)); }
  // фонари по краям двора, гирлянда между домами, ёлки и снеговик под забором
  for (const [a, b] of LAMPS) { box(ctx, '#140e1c', a - 1, b, 3, 24); box(ctx, '#4a4470', a, b, 1, 23); box(ctx, '#140e1c', a - 3, b - 8, 7, 9); box(ctx, '#ffe9a8', a - 2, b - 7, 5, 6); box(ctx, '#ffffff', a - 1, b - 6, 3, 3); box(ctx, '#ffffff', a - 3, b - 10, 7, 2); light(ctx, a, b - 4, 26, '#ff9a3a', .34 + .04 * Math.sin(t * 7 + b)); }
  garland(ctx, t, 0, W, 33, { sag: 7 });
  for (const [a, b] of [[14, 286], [30, 290], [150, 287], [68, 291]]) put(ctx, A.tree, a, b); put(ctx, A.man, 128, 280);
  drawSnow(ctx, snow, dt, W, H, .8);
  if (g.ui.phase === 'play') strip(ctx);
}

// ---- управление: поворот срабатывает прямо во время движения пальца ----
let sx = 0, sy = 0, held = false;
function down(e) { sx = e.clientX; sy = e.clientY; held = true; }
function moveP(e) {
  if (!held) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
  turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  sx = e.clientX; sy = e.clientY;
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const key = e => { if (KEYS[e.key]) { e.preventDefault(); turn(KEYS[e.key]); } };
onMounted(() => window.addEventListener('keydown', key));
onBeforeUnmount(() => { window.removeEventListener('keydown', key); clearTimeout(msgT); clearTimeout(endT); if (window.__cats?.g === g) delete window.__cats; });
</script>

<template>
  <div class="stage game" @pointerdown="down" @pointermove="moveP" @pointerup="held = false" @pointercancel="held = false">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
      <span v-if="g.ui.endless" class="ct">очки <b>{{ hud.score }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.score) }}</span>
      <span v-else class="ct">котики <b>{{ hud.cats }}/{{ g.L().goal }}</b></span>
    </div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Котопоезд" date="29 декабря" three="ни разу не врезаться"
      endless-text="Собирай котиков, пока хватает сердечек. Чем длиннее поезд, тем быстрее Рома!"
      :clear-text="`${hud.cats} котиков идут за тобой. Я бы тоже пошёл ♥`"
      fail-text="Котики разбежались… Позовём ещё раз?"
      done-text="Весь двор в тепле и накормлен. Дверка 29 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { display: flex; gap: var(--p); } .hp .off { opacity: .25; }
.ct { margin-left: auto; } .ct b { color: #ffd24a; font-weight: normal; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 88%; text-align: center; top: calc(var(--p) * 17); font-size: calc(var(--p) * 3.6); line-height: 1.5; padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 2; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
