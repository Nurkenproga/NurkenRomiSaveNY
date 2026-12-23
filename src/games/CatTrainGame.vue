<script setup>
// День 10 · «Котопоезд». Рома идёт по двору, свайп — поворот. Котики пристраиваются за ней хвостом.
// Забор, ёлка, сугроб-пёс или собственный хвост — минус сердечко, два последних котика разбегаются.
// После столкновения Рома стоит и ждёт свайпа (и пару секунд проходит сквозь хвост) — чтобы не терять всё сразу.
// Бесконечный режим: ускоряется, очки — за котиков. Секрет: чёрный кот (пасхалка blackcat).
import { reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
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
const FUR = [['#f2a65a', '#b86a2a'], ['#c8cbe0', '#8286a8'], ['#fff6e8', '#cbb8a8'], ['#a8785a', '#6a4632'], ['#ffd9a0', '#d08a4a']];
const cfg = () => (g.ui.endless ? ENDLESS : g.L());

const hud = reactive({ hearts: 3, cats: 0, score: 0, msg: '' });
let path = [], cats = [], dir = null, queue = [], prog = 0, food = null, fish = null, fishIn = 0, black = null, blackSeen = false,
  trees = [], dog = null, ghost = 0, hop = 0, puffs = [], runaway = [], done = false, face = 'down', msgT = 0, endT = 0;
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
  ghost = 0; hop = 0; puffs = []; runaway = []; done = false; face = 'down'; food = null; trees = [];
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

// ---- рисование ----
const CAT_S = ['o.o......', 'ooo.....o', 'eoeo....o', 'oooooooo.', '.ooooooo.', '.oooooos.', '.o.o.o.o.'];
const DOG_S = ['.dd........', 'ddddd.....d', 'dkdddd...dd', 'nddddddddd.', '..dwwwddd..', '..ddddddd..', '..d.d..d.d.', '..d.d..d.d.'];
function sprite(ctx, rows, x, y, pal, flip) {
  const w = rows[0].length;
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { ctx.fillStyle = '#140e1c'; ctx.fillRect(x + (flip ? w - 1 - i : i) + ox, y + j + oy, 1, 1); } }));
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { ctx.fillStyle = pal[ch]; ctx.fillRect(x + (flip ? w - 1 - i : i), y + j, 1, 1); } }));
}
function cat(ctx, cx, cy, fur, right, t, i = 0) {
  const f = FUR[fur] || ['#2a2238', '#161020'];
  sprite(ctx, CAT_S, Math.round(cx + 3), Math.round(cy + 7 - Math.abs(Math.sin(t * 9 + i)) * 1.5), { o: f[0], s: f[1], e: fur === 9 ? '#ffd25a' : '#1a1020' }, right);
}
function tree(ctx, c) {
  const x = X0 + c[0] * C + 8, y = Y0 + c[1] * C;
  ctx.fillStyle = '#4a2a1e'; ctx.fillRect(x - 1, y + 12, 3, 3);
  for (let k = 0; k < 16; k++) { const w = 1 + Math.floor((k % 6) * .9 + k * .28); ctx.fillStyle = '#0c2a24'; ctx.fillRect(x - w - 1, y - 3 + k, w * 2 + 3, 1); ctx.fillStyle = k % 6 === 0 ? '#eaf2ff' : k % 3 ? '#2f7a5a' : '#256248'; ctx.fillRect(x - w, y - 3 + k, w * 2 + 1, 1); }
}
let bg = null;
const snow = makeSnow(34, W, H, 21);
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(10);
  const sky = ['#0b0b2a', '#171448', '#2a2060'];
  for (let y = 0; y < Y0; y++) for (let x = 0; x < W; x++) { b.fillStyle = sky[Math.min(2, Math.max(0, Math.floor(y / Y0 * 3 + bayer(x, y) - .5)))]; b.fillRect(x, y, 1, 1); }
  for (let x = 0; x < W; x += 18) { const h = 14 + Math.floor(R() * 16); b.fillStyle = '#1a1440'; b.fillRect(x, Y0 - 5 - h, 17, h); b.fillStyle = '#dfe8ff'; b.fillRect(x, Y0 - 6 - h, 17, 2); for (let k = 0; k < 6; k++) { b.fillStyle = R() < .5 ? '#ffcf7a' : '#2c2460'; b.fillRect(x + 3 + (k % 3) * 5, Y0 - h + Math.floor(k / 3) * 6 - 1, 2, 3); } }
  for (let y = Y0 - 5; y < H; y++) for (let x = 0; x < W; x++) { b.fillStyle = bayer(x, y) < .12 ? '#b4c2ea' : '#c6d2f2'; b.fillRect(x, y, 1, 1); }
  // двор: еле заметная клетка
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { b.fillStyle = (i + j) % 2 ? '#dbe4fa' : '#d0dbf6'; b.fillRect(X0 + i * C, Y0 + j * C, C, C); if (R() < .3) { b.fillStyle = '#eef3ff'; b.fillRect(X0 + i * C + 3 + Math.floor(R() * 9), Y0 + j * C + 3 + Math.floor(R() * 9), 2, 1); } }
  // забор
  const post = (x, y) => { b.fillStyle = '#3a2030'; b.fillRect(x, y, 3, 7); b.fillStyle = '#8a5a4a'; b.fillRect(x, y + 1, 2, 6); b.fillStyle = '#ffffff'; b.fillRect(x, y, 3, 1); };
  b.fillStyle = '#6a4238'; b.fillRect(X0 - 4, Y0 - 3, COLS * C + 8, 2); b.fillRect(X0 - 4, Y0 + ROWS * C + 2, COLS * C + 8, 2); b.fillRect(X0 - 4, Y0 - 3, 2, ROWS * C + 6); b.fillRect(X0 + COLS * C + 2, Y0 - 3, 2, ROWS * C + 6);
  for (let i = 0; i <= COLS; i++) { post(X0 + i * C - 3, Y0 - 7); post(X0 + i * C - 3, Y0 + ROWS * C); }
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  if (!path.length) return;
  const k = dir && !done ? Math.min(1, prog) : 0;
  const things = [];                       // сортируем по y, чтобы ближние перекрывали дальних
  const add = (y, fn) => things.push([y, fn]);
  const lerp = (a, b) => [X0 + (a[0] + (b[0] - a[0]) * k) * C, Y0 + (a[1] + (b[1] - a[1]) * k) * C];
  for (const c of trees) add(c[1] + .1, () => tree(ctx, c));
  if (food) add(food.c[1], () => { const x = X0 + food.c[0] * C, y = Y0 + food.c[1] * C; glow(ctx, x + 8, y + 9, 11, '#ffb35c', .25 + .1 * Math.sin(t * 5)); cat(ctx, x, y, food.fur, false, t * .5); });
  if (fish && (fish.t > 2 || Math.sin(t * 16) > 0)) add(fish.c[1], () => { const x = X0 + fish.c[0] * C + 3, y = Y0 + fish.c[1] * C + 6; sprite(ctx, ['..bbb...b', '.bbbbb.bb', 'bkbbbbbb.', '.bbbbb.bb', '..bbb...b'], x, y, { b: '#4ab8f0', k: '#0a1a3a' }, false); });
  if (black && (black.t > 2 || Math.sin(t * 16) > 0)) add(black.c[1], () => { const x = X0 + black.c[0] * C, y = Y0 + black.c[1] * C; if (!hasEgg('blackcat')) glow(ctx, x + 8, y + 9, 13, '#ffd25a', .4); cat(ctx, x, y, 9, true, t * .5); });
  if (dog) add(dog.y, () => sprite(ctx, DOG_S, Math.round(X0 + dog.x * C + 2), Y0 + dog.y * C + 5, { d: '#b8793f', k: '#1a1020', n: '#1a1020', w: '#fff0d8' }, dog.dir > 0));
  // котики едут из своей клетки в следующую
  cats.forEach((fur, i) => {
    const a = path[i + 1] || path[path.length - 1], b = path[i] || a, [x, y] = lerp(a, b);
    add(a[1] + (b[1] - a[1]) * k, () => { if (ghost > 0 && Math.sin(t * 22) > .2) return; cat(ctx, x, y, fur, b[0] > a[0], dir ? t : t * .3, i); });
  });
  {
    const n = queue[0] || dir, b = n ? [path[0][0] + D[n][0], path[0][1] + D[n][1]] : path[0];
    const blocked = !inside(b) || trees.some(c => same(c, b)), kk = blocked ? Math.min(k, .25) : k;
    const x = X0 + (path[0][0] + (b[0] - path[0][0]) * kk) * C + 8, y = Y0 + (path[0][1] + (b[1] - path[0][1]) * kk) * C + 15;
    add(path[0][1] + (b[1] - path[0][1]) * kk + .05, () => { ctx.fillStyle = 'rgba(40,40,90,.25)'; ctx.fillRect(Math.round(x) - 7, Math.round(y) - 1, 14, 2); drawHero(ctx, 'roma', done ? 'down' : face, dir && !done ? [0, 1, 2, 1][Math.floor(t * 8) % 4] : 1, x, y - Math.sin(hop / .4 * Math.PI) * 6); });
  }
  things.sort((a, b) => a[0] - b[0]).forEach(z => z[1]());
  for (const r of runaway) cat(ctx, X0 + r.x * C, Y0 + r.y * C, r.fur, r.d > 0, t * 2);
  for (const p of puffs) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
  if (done && hud.hearts > 0) for (let i = 0; i < cats.length; i++) { const c = path[i + 1]; if (c) { ctx.fillStyle = '#ff5a8a'; const y = Y0 + c[1] * C - ((t * 14 + i * 5) % 12); ctx.fillRect(X0 + c[0] * C + 6, Math.round(y), 2, 2); ctx.fillRect(X0 + c[0] * C + 9, Math.round(y), 2, 2); ctx.fillRect(X0 + c[0] * C + 7, Math.round(y) + 2, 3, 1); } }
  drawSnow(ctx, snow, dt, W, H, .6);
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
