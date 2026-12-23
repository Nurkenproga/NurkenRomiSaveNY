<script setup>
// День 4 · «Мост в Стамбуле». Раннер: Рома бежит по Босфорскому мосту из Европы в Азию.
// Тап — прыжок (в воздухе можно ещё раз — двойной прыжок). Коты и тележки с симитами — перепрыгнуть,
// чайки летят высоко — под ними НЕ прыгать, дыры в настиле — перепрыгнуть. Пионы — собирать.
// 5 уровней-участков, звёзды = оставшиеся сердечки.
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { drawHero } from '../pixel/walker.js';
import { px, glow, bayer, makeSnow, drawSnow } from '../pixel/util.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, G = 206; // G — уровень настила моста

const LEVELS = [
  { name: 'Европейский берег', text: 'Тапни по экрану — Рома прыгнет. Перепрыгивай котиков и тележки с симитами, собирай пионы!', speed: 56, goal: 2500, kinds: ['cat', 'cat', 'cart'], gap: [80, 130] },
  { name: 'Чайки', text: 'Над мостом низко летают чайки. Когда чайка рядом — не прыгай, пробеги под ней.', speed: 62, goal: 3000, kinds: ['cat', 'cart', 'gull', 'gull'], gap: [78, 125] },
  { name: 'Дыры в настиле', text: 'Ремонт! В настиле дыры — их надо перепрыгнуть. Падать в Босфор холодно.', speed: 68, goal: 3300, kinds: ['cat', 'cart', 'gull', 'hole', 'hole'], gap: [80, 125] },
  { name: 'Ночная подсветка', text: 'Мост переливается огнями. Появились ящики — тапни второй раз в воздухе: двойной прыжок!', speed: 74, goal: 3700, kinds: ['cart', 'gull', 'hole', 'crates', 'crates', 'cat'], gap: [82, 125], lights: true },
  { name: 'Азиатский берег', text: 'Последний рывок через весь мост. На том берегу тебя ждут ♥', speed: 80, goal: 4200, kinds: ['cat', 'cart', 'gull', 'hole', 'crates'], gap: [80, 120], lights: true }
];

// --- состояние забега ---
let roma, obs, dist, nextAt, flash, endT, finishShown;
const hud = reactive({ hearts: 3, tulips: 0, all: 0, prog: 0, toast: '' });
const snow = makeSnow(28, W, H, 5);

function reset() {
  roma = { y: G, vy: 0, jumps: 0, hurt: 0, fall: 0, t: 0 };
  obs = []; dist = 0; nextAt = 160; flash = 0; endT = 0; finishShown = false;
  hud.hearts = 3; hud.tulips = 0; hud.all = 0; hud.prog = 0;
}
const g = useLevels(4, LEVELS, { reset });
reset();
if (store.dev) window.__bridge = { g, hud, get obs() { return obs; }, get roma() { return roma; }, jump };

const RX = 40; // Рома всегда на этом x
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

function spawn() {
  const lv = g.L();
  const kind = pick(lv.kinds);
  const x = W + 10;
  if (kind === 'cat') obs.push({ kind, x, w: 10, h: 8 });
  else if (kind === 'cart') obs.push({ kind, x, w: 18, h: 15 });
  else if (kind === 'crates') obs.push({ kind, x, w: 12, h: 37 }); // три ящика — только двойным прыжком
  else if (kind === 'hole') obs.push({ kind, x, w: 24, h: 0 });
  else if (kind === 'gull') obs.push({ kind, x, w: 12, h: 6, y: G - 44 - rnd(0, 6), ph: Math.random() * 6 });
  // пион: иногда на земле, иногда в воздухе над препятствием
  if (Math.random() < 0.6) {
    const air = kind !== 'gull' && Math.random() < 0.5;
    hud.all++;
    obs.push({ kind: 'tulip', x: x + (air ? 4 : -34), w: 6, h: 8, y: air ? G - 34 : G - 2 });
  }
  const [a, b] = lv.gap;
  nextAt = dist + rnd(a, b) * (kind === 'crates' || kind === 'hole' ? 1.25 : 1);
}

function jump() {
  if (g.ui.phase !== 'play' || roma.fall || endT) return;
  if (roma.y >= G - 0.5) { roma.vy = -170; roma.jumps = 1; sfx('jump'); }
  else if (roma.jumps === 1) { roma.vy = -155; roma.jumps = 2; sfx('jump2'); }
}
function hurt() {
  if (roma.hurt > 0) return;
  hud.hearts--; roma.hurt = 1.4; flash = 0.25; sfx(roma.fall ? 'fall' : 'hit');
  if (hud.hearts <= 0) g.fail();
}

function update(dt) {
  const lv = g.L();
  const sp = endT ? lv.speed * 0.6 : lv.speed;
  dist += sp * dt; roma.t += dt;
  hud.prog = Math.min(1, dist / lv.goal);
  if (roma.hurt > 0) roma.hurt -= dt;
  if (flash > 0) flash -= dt;
  // физика
  if (roma.fall) {
    roma.fall += dt; roma.y += 120 * dt;
    if (roma.fall > 0.55) { roma.fall = 0; roma.y = G; roma.vy = 0; obs = obs.filter(o => o.kind !== 'hole' || o.x > RX + 30); }
  } else {
    roma.vy += 430 * dt; roma.y += roma.vy * dt;
    const over = obs.find(o => o.kind === 'hole' && RX - 3 > o.x && RX + 3 < o.x + o.w);
    if (roma.y >= G && !over) { roma.y = G; roma.vy = 0; roma.jumps = 0; }
    if (roma.y >= G + 2 && over) { roma.fall = 0.01; hurt(); }
  }
  // мир едет
  if (!endT && dist >= nextAt && dist < lv.goal - 260) spawn();
  for (const o of obs) { o.x -= sp * dt * (o.kind === 'gull' ? 1.35 : 1); if (o.kind === 'gull') o.ph += dt * 10; }
  obs = obs.filter(o => o.x > -40 && !o.dead);
  // столкновения
  const box = { l: RX - 5, r: RX + 5, t: roma.y - 28, b: roma.y };
  for (const o of obs) {
    if (o.kind === 'hole') continue;
    const ot = o.y != null ? o.y - o.h : G - o.h, ob = o.y != null ? o.y : G;
    if (box.r > o.x && box.l < o.x + o.w && box.b > ot + 1 && box.t < ob) {
      if (o.kind === 'tulip') { o.dead = true; hud.tulips++; sfx('star', hud.tulips % 6); }
      else if (!roma.fall) { hurt(); }
    }
  }
  // финиш
  if (!endT && dist >= lv.goal) endT = 1.6;
  if (endT) { endT -= dt; if (endT <= 0.01) { endT = 0; g.clear(Math.max(1, hud.hearts - (hud.tulips < hud.all * .7 ? 1 : 0))); } }
}

// --- фон ---
let sky = null, city = null;
function prerender() {
  sky = document.createElement('canvas'); sky.width = W; sky.height = H;
  const s = sky.getContext('2d');
  const cols = ['#0a0620', '#120a30', '#1c1042', '#2a1650', '#3a1c58'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(0.999, y / 190 + (bayer(x, y) - 0.5) * 0.12);
    s.fillStyle = cols[Math.max(0, Math.floor(k * cols.length))]; s.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 40; i++) { s.fillStyle = i % 5 ? '#8a84c8' : '#ffffff'; s.fillRect((i * 53) % W, (i * 31) % 110, 1, 1); }
  // луна-полумесяц
  s.fillStyle = '#fff2c8'; s.beginPath(); s.arc(126, 34, 9, 0, 7); s.fill();
  s.fillStyle = '#120a30'; s.beginPath(); s.arc(130, 31, 8, 0, 7); s.fill();
  // город на берегах: длинная полоса 324 px, повторяется (мечети с минаретами, дома)
  city = document.createElement('canvas'); city.width = 324; city.height = 80;
  const c = city.getContext('2d');
  const sil = '#160c30', lit = '#ffcf6a';
  for (let x = 0; x < 324; x += 6) { const h = 10 + ((x * 37) % 17); c.fillStyle = sil; c.fillRect(x, 80 - h, 6, h); for (let k = 0; k < 3; k++) if ((x * 7 + k * 13) % 5 === 0) { c.fillStyle = lit; c.fillRect(x + 2, 80 - h + 3 + k * 4, 1, 1); } }
  const mosque = (mx, s2) => {
    c.fillStyle = sil;
    c.beginPath(); c.arc(mx, 58, 12 * s2, Math.PI, 0); c.fill(); c.fillRect(mx - 16 * s2, 58, 32 * s2, 22);
    c.beginPath(); c.arc(mx - 12 * s2, 64, 6 * s2, Math.PI, 0); c.fill(); c.beginPath(); c.arc(mx + 12 * s2, 64, 6 * s2, Math.PI, 0); c.fill();
    for (const m of [-22, 22]) { c.fillRect(mx + m * s2 - 1, 30, 3, 50); c.fillRect(mx + m * s2, 26, 1, 4); c.fillStyle = lit; c.fillRect(mx + m * s2, 40, 1, 1); c.fillStyle = sil; }
    c.fillStyle = '#ffcf6a'; c.globalAlpha = 0.5; c.fillRect(mx - 1, 45 - 2, 1, 1); c.globalAlpha = 1;
  };
  mosque(60, 1); mosque(220, 0.8);
  // Галатская башня-силуэт
  c.fillStyle = sil; c.fillRect(140, 34, 8, 46); c.beginPath(); c.moveTo(139, 34); c.lineTo(144, 22); c.lineTo(149, 34); c.fill();
  c.fillStyle = lit; c.fillRect(142, 40, 1, 1); c.fillRect(145, 40, 1, 1);
}

function drawBridge(ctx, t, lights) {
  // башни и ванты (едут вместе с настилом)
  const span = 260, off = dist % span;
  for (let k = -1; k < 3; k++) {
    const tx = k * span - off + 120;
    // ванта между этой башней и следующей
    for (let x = Math.max(0, Math.floor(tx)); x < Math.min(W, tx + span); x++) {
      const u = (x - tx) / span, cy = 40 + (1 - (2 * u - 1) ** 2) * 118;
      const col = lights ? `hsl(${(t * 60 + x * 2) % 360} 80% 65%)` : '#c8b8f0';
      px(ctx, col, x, Math.round(cy));
      if ((x - Math.floor(tx)) % 9 === 0 && cy < G - 16) px(ctx, '#5a4a8a', x, Math.round(cy) + 1, 1, G - 16 - Math.round(cy));
    }
    // башня
    if (tx > -20 && tx < W + 20) {
      px(ctx, '#2a2050', tx - 8, 32, 5, G - 32); px(ctx, '#2a2050', tx + 3, 32, 5, G - 32);
      px(ctx, '#3a2e68', tx - 8, 32, 1, G - 32); px(ctx, '#3a2e68', tx + 3, 32, 1, G - 32);
      px(ctx, '#2a2050', tx - 8, 60, 16, 4); px(ctx, '#2a2050', tx - 8, 120, 16, 4);
      px(ctx, lights ? `hsl(${(t * 90) % 360} 90% 60%)` : '#ff4a5a', tx - 1, 29, 2, 2);
    }
  }
}

function drawDeck(ctx, t) {
  // вода
  for (let y = G + 14; y < H; y++) {
    const k = (y - G - 14) / (H - G);
    px(ctx, k < 0.3 ? '#1a1240' : k < 0.6 ? '#140e34' : '#0e0a28', 0, y, W, 1);
  }
  for (let i = 0; i < 30; i++) { // блики фонарей на воде
    const x = (i * 47 - dist * 0.3) % W, xx = x < 0 ? x + W : x, y = G + 22 + (i * 13) % 56;
    px(ctx, i % 3 ? '#ffcf6a' : '#c8b8f0', Math.round(xx + Math.sin(t * 2 + i) * 2), y, 2 + (i % 3), 1);
  }
  // настил: асфальт, разметка, балка
  px(ctx, '#3a3058', 0, G, W, 3); px(ctx, '#272040', 0, G + 3, W, 8); px(ctx, '#1a1430', 0, G + 11, W, 3);
  for (let x = -((dist * 1) % 16); x < W; x += 16) px(ctx, '#e8e0a0', Math.round(x), G + 6, 7, 1);
  for (let x = -((dist) % 12); x < W; x += 12) px(ctx, '#120c26', Math.round(x), G + 11, 1, 3);
  // перила за Ромой
  px(ctx, '#8a7ab8', 0, G - 13, W, 1);
  for (let x = -((dist) % 10); x < W; x += 10) px(ctx, '#5a4a8a', Math.round(x), G - 12, 1, 12);
}

function drawObs(ctx, o, t) {
  const x = Math.round(o.x);
  if (o.kind === 'hole') {
    px(ctx, '#0a0620', x, G, o.w, 14);
    px(ctx, '#ff8a3a', x - 2, G - 6, 2, 6); px(ctx, '#ff8a3a', x + o.w, G - 6, 2, 6); // конусы-ограждения
    px(ctx, '#ffffff', x - 2, G - 4, 2, 1); px(ctx, '#ffffff', x + o.w, G - 4, 2, 1);
  } else if (o.kind === 'cat') {
    const y = G - 8;
    px(ctx, '#0d0a14', x + 1, y + 3, 8, 5); px(ctx, '#0d0a14', x + 6, y, 4, 4); px(ctx, '#0d0a14', x + 6, y - 1, 1, 1); px(ctx, '#0d0a14', x + 9, y - 1, 1, 1);
    px(ctx, '#ffd25a', x + 7, y + 1, 1, 1); px(ctx, '#0d0a14', x, y + 1 + (Math.sin(t * 6) > 0 ? 0 : 1), 1, 3);
  } else if (o.kind === 'cart') {
    const y = G - 15;
    px(ctx, '#0d0a14', x, y + 3, 18, 9); px(ctx, '#c8283e', x + 1, y + 4, 16, 7); px(ctx, '#ff6a6a', x + 1, y + 4, 16, 1);
    for (let i = 0; i < 3; i++) { px(ctx, '#c88a3a', x + 2 + i * 5, y, 4, 4); px(ctx, '#0d0a14', x + 3 + i * 5, y + 1, 2, 2); } // симиты
    px(ctx, '#0d0a14', x + 2, y + 12, 4, 3); px(ctx, '#0d0a14', x + 12, y + 12, 4, 3); px(ctx, '#8a8a9a', x + 3, y + 13, 2, 1); px(ctx, '#8a8a9a', x + 13, y + 13, 2, 1);
  } else if (o.kind === 'crates') {
    for (let i = 0; i < 3; i++) {
      const y = G - 13 * (i + 1);
      px(ctx, '#0d0a14', x, y, 12, 13); px(ctx, '#a86a32', x + 1, y + 1, 10, 11); px(ctx, '#d89a52', x + 1, y + 1, 10, 1);
      px(ctx, '#6a3e18', x + 1, y + 6, 10, 1); px(ctx, '#6a3e18', x + 5, y + 1, 1, 11);
    }
  } else if (o.kind === 'gull') {
    const y = Math.round(o.y), up = Math.sin(o.ph) > 0;
    px(ctx, '#f0f0f8', x + 3, y - 3, 6, 3); px(ctx, '#ffb03a', x + 1, y - 2, 2, 1); px(ctx, '#0d0a14', x + 4, y - 3, 1, 1);
    if (up) { px(ctx, '#d0d0e0', x + 4, y - 6, 2, 3); px(ctx, '#d0d0e0', x + 7, y - 7, 3, 4); }
    else { px(ctx, '#d0d0e0', x + 5, y, 2, 2); px(ctx, '#d0d0e0', x + 8, y, 3, 1); }
  } else if (o.kind === 'tulip') { // пион
    const y = Math.round(o.y) + Math.round(Math.sin(t * 4 + o.x) * 1);
    glow(ctx, x + 3, y - 5, 7, '#ff9ac0', 0.4);
    px(ctx, '#3a9a4a', x + 3, y - 2, 1, 3); px(ctx, '#2f7a3a', x + 1, y - 1, 2, 1); px(ctx, '#2f7a3a', x + 4, y, 2, 1);
    px(ctx, '#c84a7a', x, y - 7, 7, 4); px(ctx, '#c84a7a', x + 1, y - 8, 5, 6);   // пышная шапка
    px(ctx, '#f28ab0', x + 1, y - 7, 5, 3); px(ctx, '#f28ab0', x + 2, y - 8, 3, 5);
    px(ctx, '#ffc8dc', x + 2, y - 7, 1, 1); px(ctx, '#ffc8dc', x + 4, y - 6, 1, 1); px(ctx, '#ffc8dc', x + 3, y - 8, 1, 1);
    px(ctx, '#ffe0ea', x + 3, y - 6, 1, 1);
  }
}

function drawFinish(ctx, t) {
  const lv = g.L(), fx = Math.round(RX + (lv.goal - dist) + 30);
  if (fx > W + 20 || fx < -20) return;
  px(ctx, '#f2c46b', fx, G - 40, 2, 40); px(ctx, '#f2c46b', fx + 24, G - 40, 2, 40); px(ctx, '#f2c46b', fx, G - 42, 26, 3);
  for (let i = 0; i < 5; i++) px(ctx, (Math.floor(t * 6) + i) % 2 ? '#ff6a8a' : '#ffd25a', fx + 3 + i * 5, G - 38, 2, 2);
}

function draw(ctx, t, dt) {
  if (!sky) prerender();
  if (g.ui.phase === 'play') update(dt);
  const lv = g.L();
  ctx.drawImage(sky, 0, 0);
  // город: дальний план, медленно
  const cx = -((dist * 0.15) % 324);
  ctx.drawImage(city, Math.floor(cx), G - 64); ctx.drawImage(city, Math.floor(cx) + 324, G - 64);
  drawBridge(ctx, t, lv.lights);
  drawDeck(ctx, t);
  for (const o of obs) if (o.kind === 'hole') drawObs(ctx, o, t);
  drawFinish(ctx, t);
  for (const o of obs) if (o.kind !== 'hole') drawObs(ctx, o, t);
  // Рома
  const blinkOff = roma.hurt > 0 && Math.floor(roma.hurt * 12) % 2 === 0;
  if (!blinkOff) {
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#05030c'; ctx.beginPath(); ctx.ellipse(RX, G, 7, 2, 0, 0, 7); ctx.fill(); ctx.restore();
    const running = g.ui.phase === 'play' && roma.y >= G - 0.5;
    const f = running ? [0, 1, 2, 1][Math.floor(roma.t * 10) % 4] : roma.y < G ? 0 : 1;
    if (roma.fall) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, G + 14); ctx.clip(); }
    drawHero(ctx, 'roma', g.ui.phase === 'play' || endT ? 'right' : 'down', f, RX, Math.round(roma.y), 1);
    if (roma.fall) ctx.restore();
  }
  drawSnow(ctx, snow, dt, W, H, 0.5);
  if (flash > 0) { ctx.globalAlpha = flash * 1.6; px(ctx, '#ff3a5a', 0, 0, W, H); ctx.globalAlpha = 1; }
}

// --- ввод ---
function down() { jump(); }
const keys = e => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jump(); } };
onMounted(() => addEventListener('keydown', keys));
onBeforeUnmount(() => { removeEventListener('keydown', keys); if (window.__bridge) delete window.__bridge; });
</script>

<template>
  <div class="stage game" @pointerdown="down">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <div class="row">
        <span class="lv">{{ g.ui.level + 1 }}/{{ LEVELS.length }}</span>
        <span class="hearts"><PixIcon v-for="i in 3" :key="i" n="heart" :color="i <= hud.hearts ? '#ff6a8a' : '#3a2a4a'" /></span>
        <span class="tul"><PixIcon n="peony" /> {{ hud.tulips }}</span>
      </div>
      <div class="bar"><i :style="{ width: hud.prog * 100 + '%' }"></i><b>Азия</b></div>
    </div>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="ни одного падения и 70% пионов" title="Мост в Стамбуле" date="23 декабря"
      :clear-text="g.ui.level === 4 ? `Ты перебежала весь Босфор! Пионов: ${hud.tulips} — целый букет, и он твой ♥` : `Пионов: ${hud.tulips}. Бежим дальше!`"
      fail-text="Сердечки кончились… Отдышись и попробуй ещё раз ♥"
      done-text="Из Европы в Азию — за один вечер! Дверка 23 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); touch-action: none; user-select: none; }
.hud { position: absolute; top: calc(var(--p) * 4); left: calc(var(--p) * 5); right: calc(var(--p) * 16); pointer-events: none; font-size: calc(var(--p) * 4); text-shadow: 0 var(--p) 0 #05030c; }
.row { display: flex; gap: calc(var(--p) * 5); align-items: center; }
.lv { color: #a9b0d6; } .tul { margin-left: auto; color: #ffb0c0; }
.hearts { display: flex; gap: calc(var(--p) * 1); }
.bar { position: relative; margin-top: calc(var(--p) * 3); height: calc(var(--p) * 2.4); background: #1e1440; border: calc(var(--p) * .5) solid #4a3a80; }
.bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #f2c46b; }
.bar b { position: absolute; right: 0; top: calc(var(--p) * 3); font-weight: normal; font-size: calc(var(--p) * 3); color: #a9b0d6; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
