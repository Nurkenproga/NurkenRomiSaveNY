<script setup>
// День 8 · «Снежки». Из-за сугробов выглядывают снеговики — тапни, и Рома кинет снежок. Золотой снеговик = +3,
// крепыш в шапке — два попадания. Иногда выглядывает Нуркен — его НЕ трогать (−1 сердечко).
// Набери очки до конца времени. Звёзды = оставшиеся сердечки.
import { ref, reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, RX = 81, RY = 284;
// сугробы: x, линия снега y (сзади → вперёд)
const HOLES = [[40, 120], [122, 120], [24, 168], [81, 164], [138, 168], [50, 214], [112, 214]];

const LEVELS = [
  { name: 'Разминка', text: 'Тапай по снеговикам, пока не спрятались! Рома кинет снежок.', goal: 12, time: 35, up: 1.7, rate: .95, nurken: 0, gold: 0, big: 0 },
  { name: 'Осторожно, Нуркен!', text: 'Иногда из-за сугроба выглядывает Нуркен. Его не трогай — минус сердечко!', goal: 16, time: 35, up: 1.4, rate: .85, nurken: .2, gold: 0, big: 0 },
  { name: 'Быстрее', text: 'Снеговики шустрят. Золотой снеговик — сразу +3!', goal: 20, time: 35, up: 1.1, rate: .7, nurken: .22, gold: .08, big: 0 },
  { name: 'Крепыши', text: 'Снеговик в шапке крепкий — нужно два снежка.', goal: 22, time: 38, up: 1.25, rate: .68, nurken: .22, gold: .08, big: .25 },
  { name: 'Снежная битва', text: 'Финальная битва! Всё и сразу ♥', goal: 28, time: 40, up: .95, rate: .52, nurken: .26, gold: .1, big: .2 }
];

const hud = reactive({ score: 0, hearts: 3, left: 0, toast: '' });
let pops = [], balls = [], puffs = [], spawnT = 0, toastT = 0, winT = 0, throwT = 0, flash = 0, finishing = false;
function reset() {
  clearTimeout(winT);
  const L = g.L();
  pops = []; balls = []; puffs = []; spawnT = .6; flash = 0; finishing = false;
  Object.assign(hud, { score: 0, hearts: 3, left: L.time, toast: '' });
}
const g = useLevels(8, LEVELS, { reset });
if (store.dev) window.__snowball = { g, hud, get pops() { return pops; }, hit: p => tapAt(p.x, HOLES[p.h][1] - 12) };

function say(m) { hud.toast = m; clearTimeout(toastT); toastT = setTimeout(() => (hud.toast = ''), 1500); }

function spawn() {
  const L = g.L(), free = HOLES.map((_, i) => i).filter(i => !pops.some(p => p.h === i));
  if (!free.length) return;
  const h = free[Math.floor(Math.random() * free.length)], r = Math.random();
  const kind = r < L.nurken ? 'nurken' : r < L.nurken + L.gold ? 'gold' : r < L.nurken + L.gold + L.big ? 'big' : 'snow';
  pops.push({ h, x: HOLES[h][0], kind, hp: kind === 'big' ? 2 : 1, rise: 0, stay: L.up * (kind === 'nurken' ? 1.3 : 1), state: 'up', hitT: 0 });
}

function tapAt(x, y) {
  if (g.ui.phase !== 'play') return;
  // ближайший к пальцу высунувшийся
  let best = null, bd = 1e9;
  for (const p of pops) {
    if (p.state === 'down' || p.rise < .35) continue;
    const by = HOLES[p.h][1], top = by - 34 * p.rise;
    if (x < p.x - 13 || x > p.x + 13 || y < top - 4 || y > by + 4) continue;
    const d = Math.abs(x - p.x) + Math.abs(y - (top + by) / 2) * .5;
    if (d < bd) { bd = d; best = p; }
  }
  throwT = .25; sfx('throw');
  balls.push({ x0: RX + 4, y0: RY - 30, x1: x, y1: y, t: 0 });
  if (!best) return;
  if (finishing) return;
  if (best.kind === 'nurken') {
    best.state = 'down'; best.hitT = .4; hud.hearts--; flash = .25; sfx('hit');
    say(['Эй, это же я!', 'Ай! За что?', 'Я на твоей стороне!'][Math.floor(Math.random() * 3)]);
    if (hud.hearts <= 0) { g.fail(); }
    return;
  }
  best.hp--; best.hitT = .2; sfx('splat');
  if (best.hp > 0) { puff(best.x, HOLES[best.h][1] - 20, 5); return; }
  best.state = 'down'; best.stay = 0;
  const pts = best.kind === 'gold' ? 3 : best.kind === 'big' ? 2 : 1;
  if (pts > 1) sfx('coin');
  hud.score += pts; puff(best.x, HOLES[best.h][1] - 20, 10);
  if (pts > 1) say(`+${pts}!`);
  if (hud.score >= g.L().goal && !finishing) { finishing = true; winT = setTimeout(() => g.clear(Math.max(1, hud.hearts - (hud.left < g.L().time * .25 ? 1 : 0))), 600); }
}
function puff(x, y, n) { for (let i = 0; i < n; i++) puffs.push({ x, y, vx: (Math.random() - .5) * 60, vy: -Math.random() * 50, t: .5 }); }

const root = ref(null);
function down(e) {
  const r = root.value.getBoundingClientRect();
  tapAt((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
}

// ---- спрайты ----
function disc(ctx, cx, cy, r, col, shade) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y; if (d > r * r + r * .6) continue;
    ctx.fillStyle = d > (r - 1) * (r - 1) + r * .6 ? '#05030c' : (x + y > r * .6 ? shade : col);
    ctx.fillRect(cx + x, cy + y, 1, 1);
  }
}
function snowman(ctx, x, y, kind, hit) {
  const body = kind === 'gold' ? '#ffe08a' : '#f4f6ff', sh = kind === 'gold' ? '#d8a840' : '#aab4dc';
  disc(ctx, x, y - 8, 8, body, sh);
  disc(ctx, x, y - 20, 6, body, sh);
  disc(ctx, x, y - 30, 5, body, sh);
  // шарф
  ctx.fillStyle = kind === 'gold' ? '#c83a5a' : '#e0384f'; ctx.fillRect(x - 5, y - 26, 11, 2); ctx.fillRect(x + 3, y - 25, 2, 5);
  // глаза, нос, пуговицы
  ctx.fillStyle = '#05030c';
  if (hit) { ctx.fillRect(x - 3, y - 32, 2, 1); ctx.fillRect(x + 1, y - 32, 2, 1); }
  else { ctx.fillRect(x - 2, y - 32, 1, 2); ctx.fillRect(x + 2, y - 32, 1, 2); }
  ctx.fillRect(x, y - 21, 1, 1); ctx.fillRect(x, y - 17, 1, 1); ctx.fillRect(x, y - 10, 1, 1);
  ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x, y - 30, 3, 1); ctx.fillRect(x, y - 29, 2, 1);
  // руки-веточки
  ctx.fillStyle = '#6a3a1e'; ctx.fillRect(x - 10, y - 22, 4, 1); ctx.fillRect(x - 11, y - 23, 1, 1); ctx.fillRect(x + 7, y - 21, 4, 1); ctx.fillRect(x + 10, y - 22, 1, 1);
  if (kind === 'big') { // шапка-цилиндр
    ctx.fillStyle = '#05030c'; ctx.fillRect(x - 6, y - 35, 13, 2); ctx.fillRect(x - 4, y - 42, 9, 7);
    ctx.fillStyle = '#2a2040'; ctx.fillRect(x - 3, y - 41, 7, 5); ctx.fillStyle = '#e0384f'; ctx.fillRect(x - 3, y - 37, 7, 1);
  }
  if (kind === 'gold') { glow(ctx, x, y - 18, 22, '#ffd27a', .35); }
}
function drift(ctx, x, y) {
  for (let j = -11; j <= 5; j++) for (let i = -21; i <= 21; i++) {
    const bump = j < 0 ? 1 + .18 * Math.sin(i * .45 + x) : 1;               // волнистый верх
    const e = (i * i) / 441 + (j * j) / (j < 0 ? 121 * bump : 25); if (e > 1) continue;
    ctx.fillStyle = e > .88 && j < 0 ? '#05030c' : j < -7 ? '#ffffff' : bayer(x + i, y + j) < (j + 11) / 18 ? '#b8c4ec' : '#e8eeff';
    ctx.fillRect(x + i, y + j, 1, 1);
  }
}

let bg = null;
const snow = makeSnow(26, W, H, 9);
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(4), sky = ['#0b0b2a', '#141440', '#1f1b52', '#2c2160'];
  for (let y = 0; y < 100; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(.999, y / 100 + (bayer(x, y) - .5) * .25); b.fillStyle = sky[Math.floor(k * sky.length)]; b.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 30; i++) { b.fillStyle = R() < .3 ? '#fff6c8' : '#8a90c8'; b.fillRect(Math.floor(R() * W), Math.floor(R() * 70), 1, 1); }
  // дальние ёлки и дома
  for (let x = -6; x < W; x += 11) {
    const h = 14 + Math.floor(R() * 14), bx = x + Math.floor(R() * 4);
    for (let j = 0; j < h; j++) { const w = Math.floor(j * .45) + 1; b.fillStyle = '#121236'; b.fillRect(bx - w, 100 - h + j, w * 2 + 1, 1); }
  }
  for (const [hx, hw, hh] of [[10, 24, 18], [70, 30, 22], [120, 26, 16]]) {
    b.fillStyle = '#1a1640'; b.fillRect(hx, 100 - hh, hw, hh);
    b.fillStyle = '#e8eeff'; b.fillRect(hx - 2, 100 - hh - 2, hw + 4, 2);
    for (let wx = hx + 4; wx < hx + hw - 4; wx += 7) { b.fillStyle = R() < .7 ? '#ffcf7a' : '#2a2650'; b.fillRect(wx, 100 - hh + 6, 3, 4); }
  }
  // снежное поле
  const field = ['#e8eeff', '#c8d4f5', '#a8b6e0', '#8a96cc'];
  for (let y = 100; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(.999, (y - 100) / (H - 100) * .9 + (bayer(x, y) - .5) * .2); b.fillStyle = field[Math.floor(k * field.length)]; b.fillRect(x, y, 1, 1);
  }
  b.fillStyle = '#ffffff'; b.fillRect(0, 100, W, 1);
  bg = c;
}

function update(dt) {
  const L = g.L();
  if (!finishing) {
    hud.left = Math.max(0, hud.left - dt);
    if (hud.left <= 0) { g.fail(); return; }
    spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = L.rate * (.7 + Math.random() * .6); }
  }
  for (const p of pops) {
    p.hitT = Math.max(0, p.hitT - dt);
    if (p.state === 'up') { p.rise = Math.min(1, p.rise + dt * 5); if (p.rise >= 1) { p.stay -= dt; if (p.stay <= 0) p.state = 'down'; } }
    else p.rise -= dt * (p.hitT > 0 ? 2 : 6);
  }
  pops = pops.filter(p => p.rise > 0);
  for (const b of balls) b.t += dt / .2;
  balls = balls.filter(b => b.t < 1);
  for (const f of puffs) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 140 * dt; }
  puffs = puffs.filter(f => f.t > 0);
  throwT = Math.max(0, throwT - dt); flash = Math.max(0, flash - dt);
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  drawSnow(ctx, snow, dt, W, H, .5);
  HOLES.forEach(([hx, hy], i) => {
    const p = pops.find(q => q.h === i);
    if (p) {
      const rise = Math.max(0, p.rise), shake = p.hitT > 0 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hy - 3); ctx.clip();
      const base = hy - 2 + (1 - rise) * 46;
      if (p.kind === 'nurken') drawHero(ctx, 'nurken', 'down', 1, p.x + shake, base, 1);
      else snowman(ctx, p.x + shake, base, p.kind, p.hitT > 0);
      ctx.restore();
    }
    drift(ctx, hx, hy);
  });
  // снежки и брызги
  for (const b of balls) {
    const x = b.x0 + (b.x1 - b.x0) * b.t, y = b.y0 + (b.y1 - b.y0) * b.t - Math.sin(b.t * Math.PI) * 16;
    disc(ctx, Math.round(x), Math.round(y), 2, '#ffffff', '#c8d4f5');
  }
  for (const f of puffs) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
  drawHero(ctx, 'roma', 'up', throwT > 0 ? 0 : 1, RX, RY, 1);
  if (flash > 0) { ctx.fillStyle = `rgba(224,56,79,${flash})`; ctx.fillRect(0, 0, W, H); }
}
onBeforeUnmount(() => { clearTimeout(winT); clearTimeout(toastT); if (window.__snowball?.g === g) delete window.__snowball; });
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="down">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
      <span class="sc">{{ hud.score }}/{{ g.L().goal }}</span>
      <span class="tm">{{ Math.ceil(hud.left) }}с</span>
    </div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.toast" class="toast"><PixText :t="hud.toast" /></div></Transition>

    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="без потерь и с запасом времени" title="Снежки" date="27 декабря"
      :clear-text="`${hud.score} очков! И Нуркен цел ♥`"
      :fail-text="hud.hearts <= 0 ? 'Ты закидала Нуркена снежками :) Попробуем ещё?' : 'Время вышло. Попробуем ещё?'"
      done-text="Снежная битва выиграна. Дверка 27 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; gap: calc(var(--p) * 5); align-items: center; font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { color: #ff6a8a; display: flex; gap: calc(var(--p) * 1); } .hp .off { opacity: .25; }
.sc { color: #fff6e8; } .tm { margin-left: auto; color: #a9b0d6; }
.toast { position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 236); font-size: calc(var(--p) * 4); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .9); color: #ffc2da; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
