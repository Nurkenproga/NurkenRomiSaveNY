<script setup>
// День 9 · «Снеговик». Сверху качается снежный ком — тап, и он падает. Попади на предыдущий ком:
// если промахнулась больше чем на радиус — ком скатывается (−1 сердечко). Точное попадание — «Идеально!».
// Набери нужную высоту — верхний ком станет головой: глаза, морковка, шапка. Звёзды = оставшиеся сердечки.
import { ref, reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, GROUND = 262, CX = 81;

const LEVELS = [
  { name: 'Первый снеговик', text: 'Ком качается наверху. Тапни — он упадёт. Попади на предыдущий ком!', goal: 5, speed: 1.6, amp: 52, r0: 15, wind: 0, swing: false },
  { name: 'Повыше', text: 'Точное попадание — «Идеально!». Промах больше чем на полкома — ком скатится.', goal: 7, speed: 2.0, amp: 56, r0: 14, wind: 0, swing: false },
  { name: 'Ветерок', text: 'Подул ветер — пока ком падает, его сносит. Целься с поправкой!', goal: 8, speed: 2.0, amp: 52, r0: 14, wind: 1, swing: false },
  { name: 'На верёвочке', text: 'Теперь ком качается на верёвке, как маятник.', goal: 9, speed: 2.2, amp: .7, r0: 13, wind: 0, swing: true },
  { name: 'Великан', text: 'Самый высокий снеговик в Алматы! Ветер и маятник сразу.', goal: 11, speed: 2.5, amp: .75, r0: 13, wind: 1, swing: true }
];

const hud = reactive({ hearts: 3, h: 0, msg: '', perfect: 0, pf: 0 });
let stack = [], ball = null, fall = null, lost = [], sparks = [], t0 = 0, camY = 0, camTo = 0, windV = 0, winT = 0, msgT = 0, done = false;

const radius = i => Math.max(7, g.L().r0 - i * .55);
function reset() {
  clearTimeout(winT);
  const L = g.L();
  stack = [{ x: CX, y: GROUND - L.r0, r: L.r0 }];   // основание уже лежит
  Object.assign(hud, { hearts: 3, h: 1, msg: '', perfect: 0, pf: 0 });
  lost = []; sparks = []; fall = null; camY = 0; camTo = 0; done = false; t0 = 0;
  windV = L.wind ? (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 8) : 0;
  newBall();
}
const g = useLevels(9, LEVELS, { reset });
if (store.dev) window.__snowman = { g, hud, get stack() { return stack; }, get ball() { return ball; }, get fall() { return fall; }, drop, get windV() { return windV; }, pos: () => ball && hangPos(now) };

function say(m) { hud.msg = m; msgT = 1.1; }
const top = () => stack[stack.length - 1];
// где висит новый ком (в мировых координатах; y растёт вниз, башня растёт к меньшим y)
function newBall() { ball = { r: radius(stack.length), ph: Math.random() * 6 }; }
function hangPos(t) {
  const L = g.L(), y = top().y - 92;
  if (L.swing) { const a = Math.sin(t * L.speed + ball.ph) * L.amp, len = 60; return [CX + Math.sin(a) * len, y - 60 + Math.cos(a) * len, y - 60]; }
  return [CX + Math.sin(t * L.speed + ball.ph) * L.amp, y, null];
}
let now = 0;
function drop() {
  if (g.ui.phase !== 'play' || fall || done) return;
  const [x, y] = hangPos(now);
  fall = { x, y, r: ball.r, vy: 0 }; sfx('whoosh');
  ball = null;
}

function land() {
  const tp = top(), d = fall.x - tp.x;
  if (Math.abs(d) > tp.r * .85) {                       // промах — скатывается
    lost.push({ x: fall.x, y: fall.y, r: fall.r, vx: Math.sign(d || 1) * 40, vy: 0, t: 1.5 });
    fall = null; hud.hearts--; hud.perfect = 0; sfx('fall'); say('Мимо!');
    if (hud.hearts <= 0) { g.fail(); return; }
    newBall(); return;
  }
  let x = fall.x; sfx('thud');
  if (Math.abs(d) <= 2) { x = tp.x; hud.perfect++; hud.pf++; sfx('star', hud.perfect); say(hud.perfect >= 3 ? `Идеально ×${hud.perfect}!` : 'Идеально!'); for (let i = 0; i < 10; i++) sparks.push({ x: x + (Math.random() - .5) * fall.r * 2, y: tp.y - tp.r, vx: (Math.random() - .5) * 40, vy: -20 - Math.random() * 30, t: .6 }); }
  else hud.perfect = 0;
  stack.push({ x, y: tp.y - tp.r - fall.r + 2, r: fall.r });
  fall = null; hud.h = stack.length;
  camTo = Math.min(0, top().y - 170);                     // держим верх башни на уровне y≈170 экрана
  if (stack.length >= g.L().goal) { done = true; winT = setTimeout(() => g.clear(Math.max(1, hud.hearts - (hud.pf < Math.ceil((g.L().goal - 1) / 3) ? 1 : 0))), 1600); say('Снеговик готов!'); return; }
  newBall();
}

function update(dt) {
  now += dt;
  if (fall) {
    fall.vy += 420 * dt; fall.y += fall.vy * dt; fall.x += windV * dt;
    const tp = top();
    if (fall.y + fall.r >= tp.y - tp.r + 2 && fall.y < tp.y) land();
  }
  for (const b of lost) { b.vy += 300 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; }
  lost = lost.filter(b => b.t > 0);
  for (const s of sparks) { s.vy += 80 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; }
  sparks = sparks.filter(s => s.t > 0);
  camY += (camTo - camY) * Math.min(1, dt * 4);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) hud.msg = ''; }
}

// ---- рисование ----
function disc(ctx, cx, cy, r) {
  cx = Math.round(cx); cy = Math.round(cy); const rr = Math.round(r);
  for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
    const d = x * x + y * y; if (d > rr * rr + rr * .6) continue;
    const edge = d > (rr - 1) * (rr - 1) + rr * .6, lit = -(x + y * 1.3) / rr;
    ctx.fillStyle = edge ? '#05030c' : lit > .7 ? '#ffffff' : bayer(cx + x, cy + y) < (.35 - lit * .5) ? '#aab4dc' : '#eef2ff';
    ctx.fillRect(cx + x, cy + y, 1, 1);
  }
}
function face(ctx, b) {
  const x = Math.round(b.x), y = Math.round(b.y), r = b.r;
  ctx.fillStyle = '#05030c'; ctx.fillRect(x - 3, y - 2, 2, 2); ctx.fillRect(x + 2, y - 2, 2, 2);
  for (const i of [-3, -1, 1, 3]) ctx.fillRect(x + i, y + 3 + (Math.abs(i) === 3 ? -1 : 0), 1, 1);
  ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x, y, 5, 1); ctx.fillRect(x, y + 1, 3, 1);
  // шапка-ведро → красная вязаная шапка с помпоном
  ctx.fillStyle = '#05030c'; ctx.fillRect(x - r + 1, y - r + 1, r * 2 - 1, 4);
  ctx.fillStyle = '#e0384f'; ctx.fillRect(x - r + 2, y - r - 5, r * 2 - 3, 7);
  ctx.fillStyle = '#fff6e8'; ctx.fillRect(x - r + 1, y - r + 1, r * 2 - 1, 3);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - r - 9, 4, 4);
}
function scarf(ctx, b) {
  const x = Math.round(b.x), y = Math.round(b.y + b.r - 2);
  ctx.fillStyle = '#c83a5a'; ctx.fillRect(x - b.r + 2, y, b.r * 2 - 3, 3); ctx.fillRect(x + 3, y + 2, 3, 7);
  ctx.fillStyle = '#ffd0da'; ctx.fillRect(x + 3, y + 5, 3, 1);
}

let bg = null;
const snow = makeSnow(28, W, H, 12);
function makeBg() {
  const [c, b] = makeCanvas(W, 600), R = mulberry(9), sky = ['#0b0b2a', '#141440', '#1f1b52', '#2c2160', '#3a2766'];
  // высокое небо (камера поднимается)
  for (let y = 0; y < 600; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(.999, Math.max(0, y / 600 + (bayer(x, y) - .5) * .12)); b.fillStyle = sky[Math.floor(k * sky.length)]; b.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 90; i++) { b.fillStyle = R() < .3 ? '#fff6c8' : '#8a90c8'; b.fillRect(Math.floor(R() * W), Math.floor(R() * 520), 1, 1); }
  // горы и город у земли
  const gy = 600 - (H - GROUND);
  for (let x = 0; x < W; x++) { const h = 30 + 18 * Math.sin(x * .05) + 10 * Math.sin(x * .13 + 1); for (let y = gy - h; y < gy - 20; y++) { b.fillStyle = y < gy - h + 4 ? '#e8eeff' : '#2a2660'; b.fillRect(x, y, 1, 1); } }
  for (let x = 0; x < W; x += 2) { const h = 8 + Math.floor(R() * 16); b.fillStyle = '#16123a'; b.fillRect(x, gy - h, 2, h); if (R() < .4) { b.fillStyle = '#ffcf7a'; b.fillRect(x, gy - h + 3, 1, 1); } }
  const field = ['#e8eeff', '#c8d4f5', '#a8b6e0'];
  for (let y = gy; y < 600; y++) for (let x = 0; x < W; x++) { const k = Math.min(.999, (y - gy) / (600 - gy) + (bayer(x, y) - .5) * .3); b.fillStyle = field[Math.floor(Math.max(0, k) * field.length)]; b.fillRect(x, y, 1, 1); }
  b.fillStyle = '#ffffff'; b.fillRect(0, gy, W, 1);
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt); else now += dt;
  const oy = -Math.round(camY);                              // мир → экран: y + oy
  ctx.drawImage(bg, 0, -(600 - H) + Math.round(oy * .5));      // небо уезжает медленнее (параллакс)
  ctx.save(); ctx.translate(0, oy);
  // ветер — полоски
  if (windV) for (let i = 0; i < 6; i++) { const y = ((i * 47 + now * 20) % H) - oy, x = ((now * windV * 3 + i * 53) % (W + 40) + W + 40) % (W + 40) - 20; ctx.fillStyle = 'rgba(220,230,255,.35)'; ctx.fillRect(Math.round(x), Math.round(y), 8, 1); }
  // Рома смотрит на снеговика
  drawHero(ctx, 'roma', done ? 'down' : 'right', 1, 28, GROUND + 6, 1);
  // башня
  stack.forEach((b, i) => {
    disc(ctx, b.x, b.y, b.r);
    if (i === 0) { ctx.fillStyle = '#05030c'; for (const k of [-4, 1, 6]) ctx.fillRect(Math.round(b.x), Math.round(b.y) + k - 3, 2, 2); }
    if (i === 1) { ctx.fillStyle = '#6a3a1e'; ctx.fillRect(Math.round(b.x - b.r - 7), Math.round(b.y - 2), 7, 1); ctx.fillRect(Math.round(b.x + b.r), Math.round(b.y - 3), 7, 1); }
  });
  if (done) { scarf(ctx, stack[stack.length - 2] || top()); face(ctx, top()); }
  for (const b of lost) disc(ctx, b.x, b.y, b.r);
  for (const s of sparks) { ctx.fillStyle = '#ffe9a8'; ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); }
  // висящий ком
  if (ball && g.ui.phase === 'play' && !done) {
    const [x, y, py] = hangPos(now);
    if (py !== null) { ctx.fillStyle = '#c8c0e0'; const n = 30; for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(CX + (x - CX) * k / n), Math.round(py + (y - ball.r - py) * k / n), 1, 1); ctx.fillStyle = '#6a3a1e'; ctx.fillRect(CX - 10, py - 2, 20, 3); }
    // тень-прицел на верхнем коме
    ctx.fillStyle = 'rgba(255,138,184,.7)'; ctx.fillRect(Math.round(x + windV * .55) - 1, Math.round(top().y - top().r - 3), 3, 1);
    disc(ctx, x, y, ball.r);
  }
  if (fall) disc(ctx, fall.x, fall.y, fall.r);
  ctx.restore();
  drawSnow(ctx, snow, dt, W, H, .45);
}
const root = ref(null);
onBeforeUnmount(() => { clearTimeout(winT); if (window.__snowman?.g === g) delete window.__snowman; });
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="drop">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
      <span class="ht">высота {{ hud.h }}/{{ g.L().goal }}</span>
    </div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="без промахов и каждый третий ком — «Идеально»" title="Снеговик" date="28 декабря"
      :clear-text="`Снеговик из ${hud.h} комов! Он почти такой же милый, как ты ♥`"
      fail-text="Комы раскатились… Попробуем ещё?"
      done-text="Самый высокий снеговик построен. Дверка 28 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; gap: calc(var(--p) * 5); align-items: center; font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { color: #ff6a8a; display: flex; gap: calc(var(--p) * 1); } .hp .off { opacity: .25; }
.ht { margin-left: auto; color: #fff6e8; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 18); font-size: calc(var(--p) * 4.4); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .9); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
