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
import { bayer, makeCanvas, glow } from '../pixel/util.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { findEgg } from '../data/eggs.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288;
const L0 = 22, R0 = 140, FLOOR = 262, DROP_Y = 66, DANGER = 100;

// ступени: [название, радиус, цвет, тёмный, украшение]
const T = [null,
  ['бусинка', 4.5, '#ff8ab8', '#b04a78', ''], ['карамелька', 6.5, '#fff6e8', '#c8b8d8', 'stripe'],
  ['колокольчик', 8, '#f2c46b', '#a8782a', 'bell'], ['шишка', 10, '#a8683a', '#5a3418', 'cone'],
  ['шарик', 12, '#5ad1c8', '#2a7a80', 'cap'], ['снежок', 14.5, '#eef2ff', '#9aa6d8', 'flake'],
  ['пряник', 17, '#c8843f', '#6a3a1e', 'ginger'], ['большой шар', 20, '#e0384f', '#7a1a30', 'cap'],
  ['звезда', 23.5, '#ffd24a', '#b08010', 'star'], ['сердце', 28, '#ff6a8a', '#9a2a4a', 'heart']];

const LEVELS = [
  { name: 'Коробка с игрушками', text: 'Веди пальцем — игрушка едет над коробкой. Отпусти — упадёт. Две одинаковые сливаются в следующую. Собери снежок!', goal: 6, par: 22 },
  { name: 'Побольше', text: 'Не дай игрушкам подняться выше красной линии. Цель — пряник.', goal: 7, par: 40 },
  { name: 'Кот помогает', text: 'Кот иногда толкает коробку лапой — всё подпрыгивает. Цель — большой шар.', goal: 8, par: 66, cat: true },
  { name: 'Тесно', text: 'Линия опустилась — места меньше. Снова большой шар, но в тесноте.', goal: 8, par: 66, danger: 114 },
  { name: 'Звезда на макушку', text: 'Собери звезду для макушки ёлки! (А если слить две звезды — будет секрет…)', goal: 9, par: 130, cat: true }
];

const hud = reactive({ drops: 0, best: 1, next: 1, msg: '', score: 0 });
let items = [], sparks = [], cur = 1, aimX = 81, cool = 0, dangerT = 0, catT = 0, paw = 0, pawSide = 1, done = false, winT = 0, msgT = 0, uid = 1;

function rollTier() {                                 // что падает: мелочь, иногда покрупнее
  const top = Math.min(4, Math.max(2, hud.best - 1)), r = Math.random();
  return r < .38 ? 1 : r < .68 ? 2 : r < .88 || top < 4 ? Math.min(3, top) : 4;
}
function reset() {
  clearTimeout(winT); items = []; sparks = []; done = false; dangerT = 0; paw = 0;
  catT = 9 + Math.random() * 4; cool = 0; aimX = 81;
  Object.assign(hud, { drops: 0, best: 1, msg: '', score: 0 });
  cur = rollTier(); hud.next = rollTier();
}
const g = useLevels(11, LEVELS, { reset });
const dangerY = () => (!g.ui.endless && g.L().danger) || DANGER;
const catOn = () => g.ui.endless || g.L().cat;
if (store.dev) window.__merge = { g, hud, get items() { return items; }, get cur() { return cur; }, aim: x => { aimX = x; }, drop, get dangerT() { return dangerT; } };

function say(m, ms = 1200) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
const clampX = (x, r) => Math.max(L0 + r, Math.min(R0 - r, x));

function drop() {
  if (g.ui.phase !== 'play' || done || cool > 0) return;
  const r = T[cur][1];
  items.push({ id: uid++, x: clampX(aimX, r), y: DROP_Y, vx: 0, vy: 30, r, t: cur, age: 0 });
  hud.drops++; cool = .45; sfx('drop');
  cur = hud.next; hud.next = rollTier();
}
function merge(a, b) {
  const t = a.t + 1, r = T[t][1];
  a.dead = b.dead = true; sfx('merge', t);
  hud.score += t * (t + 1) / 2;                      // очки: 1, 3, 6, 10, … — крупные слияния дороже
  const it = { id: uid++, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy) - 30, r, t, age: .3 };
  items.push(it);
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
    a.vy += 420 * h; a.x += a.vx * h; a.y += a.vy * h; a.vx *= .998; a.age += h;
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
    if (catT <= 0) { catT = 10 + Math.random() * 5; paw = .7; pawSide = Math.random() < .5 ? -1 : 1; for (const a of items) { a.vx += -pawSide * (30 + Math.random() * 40); a.vy -= 50 + Math.random() * 40; } say('Кот толкнул коробку!'); sfx('meow'); }
  }
  paw = Math.max(0, paw - dt);
  // переполнение
  if (!done) {
    const over = items.some(a => a.age > 1.2 && a.y - a.r < dangerY());
    dangerT = over ? dangerT + dt : Math.max(0, dangerT - dt * 2);
    if (dangerT > 2.5) { done = true; say('Коробка не закрывается…'); setTimeout(() => g.ui.endless ? g.over(hud.score) : g.fail(), 900); }
  }
}

// ---- рисование ----
function drawItem(ctx, x, y, t, alpha = 1) {
  const [, r, c, d, deco] = T[t]; x = Math.round(x); y = Math.round(y); const rr = Math.round(r);
  ctx.globalAlpha = alpha;
  if (deco === 'heart') {
    for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) {
      const u = xx / rr * 1.25, v = -yy / rr * 1.25 + .25, f = (u * u + v * v - 1) ** 3 - u * u * v * v * v;
      if (f > 0) continue;
      const edge = ((u * 1.08) ** 2 + (v * 1.08 + .02) ** 2 - 1) ** 3 - (u * 1.08) ** 2 * (v * 1.08) ** 3 > 0;
      ctx.fillStyle = edge ? '#05030c' : (xx + yy) < -rr * .7 ? '#ffd0da' : bayer(x + xx, y + yy) < .3 + yy / rr * .3 ? d : c; ctx.fillRect(x + xx, y + yy, 1, 1);
    }
    ctx.fillStyle = '#fff6e8'; ctx.font = '7px "Press Start 2P"'; ctx.textAlign = 'center'; ctx.fillText('R♥N', x, y + 2);
    ctx.globalAlpha = 1; return;
  }
  for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) {
    const q = xx * xx + yy * yy; if (q > rr * rr + rr * .5) continue;
    const edge = q > (rr - 1) * (rr - 1) + rr * .5, lit = -(xx + yy * 1.2) / rr;
    ctx.fillStyle = edge ? '#05030c' : lit > .85 ? '#ffffff' : bayer(x + xx, y + yy) < .4 - lit * .5 ? d : c;
    ctx.fillRect(x + xx, y + yy, 1, 1);
  }
  ctx.fillStyle = d;
  if (deco === 'stripe') { ctx.fillStyle = '#e0384f'; for (let k = -rr; k <= rr; k += 3) ctx.fillRect(x + k, y - 1, 1, 3); }
  if (deco === 'bell') { ctx.fillStyle = '#6a4a10'; ctx.fillRect(x - 1, y + rr - 3, 3, 2); }
  if (deco === 'cone') { ctx.fillStyle = '#5a3418'; for (let k = -rr + 3; k < rr - 2; k += 3) ctx.fillRect(x - rr + 3, y + k, rr * 2 - 5, 1); }
  if (deco === 'cap' || deco === 'bell') { ctx.fillStyle = '#c9b27a'; ctx.fillRect(x - 2, y - rr - 2, 5, 3); }
  if (deco === 'cap') { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x - rr + 3, y - 1, rr * 2 - 5, 1); }
  if (deco === 'flake') { ctx.fillStyle = '#9fd8ff'; for (let k = -4; k <= 4; k++) { ctx.fillRect(x + k, y, 1, 1); ctx.fillRect(x, y + k, 1, 1); ctx.fillRect(x + k, y + k, 1, 1); ctx.fillRect(x + k, y - k, 1, 1); } }
  if (deco === 'ginger') { ctx.fillStyle = '#05030c'; ctx.fillRect(x - 4, y - 4, 2, 2); ctx.fillRect(x + 3, y - 4, 2, 2); ctx.fillStyle = '#fff6e8'; for (let k = -4; k <= 4; k++) ctx.fillRect(x + k, y + 3 + (Math.abs(k) > 2 ? -1 : 0), 1, 1); }
  if (deco === 'star') {
    ctx.fillStyle = '#fff6c8';
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; for (let s = 0; s < rr - 4; s++) ctx.fillRect(Math.round(x + Math.cos(a) * s), Math.round(y + Math.sin(a) * s), 2, 2); }
  }
  ctx.globalAlpha = 1;
}

let bg = null;
function makeBg() {
  const [c, b] = makeCanvas(W, H), wall = ['#120c2c', '#1a1240', '#22184e', '#2c1e58'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = Math.min(.999, Math.max(0, y / H + (bayer(x, y) - .5) * .15)); b.fillStyle = wall[Math.floor(k * wall.length)]; b.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 40; i++) { b.fillStyle = i % 4 ? '#3a2a6a' : '#6a5aa8'; b.fillRect((i * 37) % W, (i * 53) % 60, 1, 1); }
  // коробка: стенки и дно
  b.fillStyle = '#05030c'; b.fillRect(L0 - 4, DANGER - 18, 4, FLOOR - DANGER + 22); b.fillRect(R0, DANGER - 18, 4, FLOOR - DANGER + 22); b.fillRect(L0 - 4, FLOOR, R0 - L0 + 8, 4);
  b.fillStyle = '#8a4a2a'; b.fillRect(L0 - 3, DANGER - 17, 2, FLOOR - DANGER + 20); b.fillRect(R0 + 1, DANGER - 17, 2, FLOOR - DANGER + 20); b.fillRect(L0 - 3, FLOOR + 1, R0 - L0 + 6, 2);
  for (let y = DANGER - 10; y < FLOOR; y++) for (let x = L0; x < R0; x++) if (bayer(x, y) < .08) { b.fillStyle = '#1e1648'; b.fillRect(x, y, 1, 1); }
  // пол
  b.fillStyle = '#2e1a12'; b.fillRect(0, FLOOR + 4, W, H); b.fillStyle = '#4a2a1e'; b.fillRect(0, FLOOR + 4, W, 1);
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  // красная линия
  const dy = dangerY(), warn = dangerT > 0;
  ctx.fillStyle = warn && Math.floor(t * 8) % 2 ? '#ff3a5a' : 'rgba(255,90,120,.45)';
  for (let x = L0; x < R0; x += 4) ctx.fillRect(x, dy, 2, 1);
  for (const a of items) drawItem(ctx, a.x, a.y, a.t);
  for (const s of sparks) { ctx.fillStyle = s.c; ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); }
  // держатель с игрушкой
  if (g.ui.phase === 'play' && !done) {
    const r = T[cur][1], x = clampX(aimX, r);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; for (let y = DROP_Y + r + 2; y < FLOOR; y += 4) ctx.fillRect(Math.round(x), y, 1, 2);
    ctx.fillStyle = '#c9b27a'; ctx.fillRect(Math.round(x) - 1, DROP_Y - r - 10, 2, 8);
    drawItem(ctx, x, DROP_Y, cur, cool > 0 ? .5 : 1);
  }
  // лапа кота
  if (paw > 0) {
    const k = Math.sin((1 - paw / .7) * Math.PI), x = pawSide < 0 ? L0 - 22 + k * 14 : R0 + 6 - k * 14;
    ctx.fillStyle = '#05030c'; ctx.fillRect(Math.round(x) - 1, 200, 18, 12); ctx.fillStyle = '#f2a65a'; ctx.fillRect(Math.round(x), 201, 16, 10);
    ctx.fillStyle = '#ffd0da'; ctx.fillRect(Math.round(x) + (pawSide < 0 ? 11 : 2), 204, 3, 3);
  }
  if (done && hud.best >= g.L().goal) glow(ctx, 81, 180, 60, '#ffd98a', .15);
}

// ввод
let held = false;
function toX(e) { const r = e.currentTarget.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
function down(e) { held = true; aimX = toX(e); }
function moveP(e) { if (held || e.pointerType === 'mouse') aimX = toX(e); }
function up(e) { if (!held) return; held = false; aimX = toX(e); drop(); }
onBeforeUnmount(() => { clearTimeout(winT); clearTimeout(msgT); if (window.__merge?.g === g) delete window.__merge; });
const iconStyle = t => ({ background: T[t][2], width: `calc(var(--p) * ${Math.min(10, 3 + T[t][1] * .5)})`, height: `calc(var(--p) * ${Math.min(10, 3 + T[t][1] * .5)})` });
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
    <div class="nx" v-if="g.ui.phase === 'play'">дальше <i :style="iconStyle(hud.next)"></i></div>
    <div class="chain" v-if="g.ui.phase === 'play'">
      <i v-for="k in (g.ui.endless ? 10 : g.L().goal)" :key="k" :style="{ background: T[k][2], opacity: k <= hud.best ? 1 : .22 }"></i>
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
.nx i { border-radius: 50%; box-shadow: 0 0 0 calc(var(--p) * .6) #05030c; }
.chain { position: absolute; top: calc(var(--p) * 16); left: calc(var(--p) * 8); display: flex; gap: calc(var(--p) * 1.2); pointer-events: none; }
.chain i { width: calc(var(--p) * 4); height: calc(var(--p) * 4); border-radius: 50%; box-shadow: 0 0 0 calc(var(--p) * .5) #05030c; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 86%; text-align: center; top: calc(var(--p) * 28); font-size: calc(var(--p) * 3.8); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 3; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
