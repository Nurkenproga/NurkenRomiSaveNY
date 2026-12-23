<script setup>
// День 2 · «Гирлянда». Головоломка: тап по кусочку провода поворачивает его на 90°.
// Ток идёт от розетки; надо зажечь все лампочки. Поле — случайное остовное дерево (всегда решаемо).
// 5 уровней: 4×4 → 5×5 → 5×6 → ёлка → сердце. Звёзды — за число ходов относительно минимума.
import { ref, reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { drawHero } from '../pixel/walker.js';
import { px, glow, bayer } from '../pixel/util.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288;

const RECT = (c, r) => Array.from({ length: r }, () => '1'.repeat(c));
const LEVELS = [
  { name: 'Первая нитка', text: 'Тапай по кусочкам провода — они поворачиваются. Ток идёт от розетки: зажги все лампочки!', mask: RECT(4, 4) },
  { name: 'Развилки', text: 'Появились разветвители — ток бежит сразу в три стороны.', mask: RECT(5, 5) },
  { name: 'Длинная гирлянда', text: 'Чем больше поле, тем хитрее провод. Не спеши — ходов не жалко, но за экономию звёзды.', mask: RECT(5, 6) },
  { name: 'Ёлочка', text: 'Нарядим ёлку целиком — от макушки до ствола.', mask: ['...1...', '..111..', '..111..', '.11111.', '.11111.', '1111111', '...1...'] },
  { name: 'Для нас двоих', text: 'Последняя гирлянда. Зажги её — и посмотри, что получится ♥', mask: ['.11.11.', '1111111', '1111111', '.11111.', '..111..', '...1...'] }
];
const BULBS = ['#ff4a5a', '#ffd25a', '#4ac8ff', '#7aff8a', '#ff8ad8'];
// стороны: N=1 E=2 S=4 W=8
const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
const rot = (m, k = 1) => { for (let i = 0; i < k % 4; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

let grid = [], cols = 0, rows = 0, S = 20, ox = 0, oy = 0, src = null, par = 0, winT = 0;
const hud = reactive({ moves: 0, hints: 3, usedHint: false, lit: 0, bulbs: 0 });

function build() {
  const mask = g.L().mask;
  rows = mask.length; cols = mask[0].length;
  S = Math.min(34, Math.floor(150 / cols), Math.floor(184 / rows));
  ox = Math.round(81 - cols * S / 2); oy = Math.round(146 - rows * S / 2);
  grid = mask.map((row, y) => [...row].map((v, x) => (v === '1' ? { x, y, base: 0, r: 0, spin: 0, lit: false } : null)));
  const cells = grid.flat().filter(Boolean);
  // розетка — нижняя клетка ближе к центру
  src = cells.filter(c => c.y === Math.max(...cells.map(q => q.y))).sort((a, b) => Math.abs(a.x - cols / 2) - Math.abs(b.x - cols / 2))[0];
  src.src = true;
  // случайный Прим: дерево из розетки, без крестовин (степень ≤ 3)
  const inTree = new Set([src]), deg = new Map(cells.map(c => [c, 0]));
  const frontier = () => {
    const out = [];
    for (const c of inTree) if (deg.get(c) < 3) for (const [dx, dy, a, b] of DIRS) {
      const n = grid[c.y + dy]?.[c.x + dx];
      if (n && !inTree.has(n)) out.push([c, n, a, b]);
    }
    return out;
  };
  while (inTree.size < cells.length) {
    const f = frontier(); if (!f.length) break;
    const [c, n, a, b] = f[Math.floor(Math.random() * f.length)];
    c.base |= a; n.base |= b; deg.set(c, deg.get(c) + 1); deg.set(n, 1); inTree.add(n);
  }
  let bi = 0;
  for (const c of cells) {
    c.bulb = !c.src && [1, 2, 4, 8].filter(b => c.base & b).length === 1;
    if (c.bulb) c.color = BULBS[bi++ % BULBS.length];
  }
  // перемешать и посчитать минимум ходов
  par = 0;
  for (const c of cells) {
    if (c.src) continue;
    c.r = Math.floor(Math.random() * 4);
    par += taps(c);
  }
  if (par < cells.length / 2) return build(); // слишком легко — заново
  hud.moves = 0; hud.hints = 3; hud.usedHint = false; winT = 0;
  hud.bulbs = cells.filter(c => c.bulb).length;
  flow();
}
const cur = c => (c.src ? c.base : rot(c.base, c.r));
function taps(c) { for (let k = 0; k < 4; k++) if (rot(cur(c), k) === c.base) return k; return 0; }

// ток: обход от розетки по взаимным соединениям
function flow() {
  const was = hud.lit;
  for (const c of grid.flat()) if (c) c.lit = false;
  const q = [src]; src.lit = true;
  while (q.length) {
    const c = q.shift(), m = cur(c);
    for (const [dx, dy, a, b] of DIRS) {
      const n = grid[c.y + dy]?.[c.x + dx];
      if (n && !n.lit && (m & a) && (cur(n) & b)) { n.lit = true; q.push(n); }
    }
  }
  hud.lit = grid.flat().filter(c => c && c.bulb && c.lit).length;
  if (g.ui.phase === 'play' && hud.lit > was) sfx('power', hud.lit);
  if (hud.lit === hud.bulbs && g.ui.phase === 'play' && !winT) winT = 1.8;
}

const g = useLevels(2, LEVELS, { reset: build });
if (store.dev) window.__garland = { g, get grid() { return grid; }, hud, flow, cur, rot };

function stars() {
  if (hud.moves <= par + 1 && !hud.usedHint) return 3;
  if (hud.moves <= Math.ceil(par * 1.4) + 4) return 2;
  return 1;
}
function hint() {
  if (g.ui.phase !== 'play' || winT || hud.hints <= 0) return;
  const wrong = grid.flat().filter(c => c && !c.src && taps(c) > 0);
  if (!wrong.length) return;
  const c = wrong.sort((a, b) => (b.lit - a.lit))[0]; // сначала рядом с током
  c.r = (c.r + taps(c)) % 4; c.spin = 1; c.flash = 1;
  hud.hints--; hud.usedHint = true; flow();
}

// --- отрисовка ---
function wall(ctx, t) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y / H, d = bayer(x, y);
    ctx.fillStyle = k + d * 0.18 < 0.45 ? '#120c2a' : k + d * 0.18 < 0.8 ? '#170f33' : '#1d1340';
    ctx.fillRect(x, y, 1, 1);
  }
  // обои-ромбики
  for (let y = 8; y < H; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < W; x += 12) px(ctx, '#241a4a', x, y, 1, 1);
}
let bg = null;
function drawBg(ctx, t) {
  if (!bg) { bg = document.createElement('canvas'); bg.width = W; bg.height = H; wall(bg.getContext('2d'), 0); }
  ctx.drawImage(bg, 0, 0);
}
function drawTile(ctx, c, t, celebrate) {
  const x0 = ox + c.x * S, y0 = oy + c.y * S, h = S / 2;
  // гнездо
  px(ctx, '#0c0820', x0, y0, S, S);
  px(ctx, (c.x + c.y) % 2 ? '#1c1440' : '#19123a', x0 + 1, y0 + 1, S - 2, S - 2);
  if (c.flash > 0) { ctx.globalAlpha = c.flash * 0.6; px(ctx, '#f2c46b', x0 + 1, y0 + 1, S - 2, S - 2); ctx.globalAlpha = 1; }
  ctx.save();
  ctx.translate(x0 + h, y0 + h);
  if (c.spin > 0) ctx.rotate(-c.spin * Math.PI / 2);
  const m = cur(c), on = c.lit;
  const wire = on ? '#5fd07a' : '#2f4a3a', wireD = on ? '#2a7a44' : '#1c2c24';
  const th = Math.max(2, Math.round(S / 10));
  for (const [dx, dy, bit] of DIRS) {
    if (!(m & bit)) continue;
    const L = h;
    if (dx) { ctx.fillStyle = wireD; ctx.fillRect(dx > 0 ? 0 : -L, -th / 2 + 1, L, th); ctx.fillStyle = wire; ctx.fillRect(dx > 0 ? 0 : -L, -th / 2, L, th - 1); }
    else { ctx.fillStyle = wireD; ctx.fillRect(-th / 2 + 1, dy > 0 ? 0 : -L, th, L); ctx.fillStyle = wire; ctx.fillRect(-th / 2, dy > 0 ? 0 : -L, th - 1, L); }
  }
  // искра бежит по проводу под током
  if (on && !c.bulb && !c.src && Math.floor(t * 6 + c.x + c.y) % 5 === 0) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(-1, -1, 2, 2); }
  if (c.src) {
    if (S >= 24) ctx.scale(1.4, 1.4);
    ctx.fillStyle = '#e8e2f8'; ctx.fillRect(-5, -5, 10, 10); ctx.fillStyle = '#9a92b8'; ctx.fillRect(-5, 4, 10, 1); ctx.fillRect(4, -5, 1, 10);
    ctx.fillStyle = '#3a3050'; ctx.fillRect(-3, -1, 2, 3); ctx.fillRect(1, -1, 2, 3);
  } else if (c.bulb) {
    // патрон смотрит на провод, лампочка — в центре
    const blink = celebrate ? (Math.floor(t * 8) + c.x * 3 + c.y) % 3 !== 0 : true;
    const col = on && blink ? c.color : '#3a3050';
    if (S >= 24) ctx.scale(2, 2); // на крупном поле — лампочки крупнее
    ctx.fillStyle = '#6a5a3a'; ctx.fillRect(-2, -2, 4, 3);
    ctx.fillStyle = '#0c0820'; ctx.fillRect(-3, 0, 6, 6); ctx.fillRect(-2, 6, 4, 1);
    ctx.fillStyle = col; ctx.fillRect(-2, 1, 4, 5); ctx.fillRect(-1, 6, 2, 1);
    if (on && blink) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, 2, 1, 2); }
  } else if ([1, 2, 4, 8].filter(b => m & b).length > 2) {
    const u = S >= 24 ? 3 : 2; ctx.fillStyle = on ? '#8af0a0' : '#3a5a48'; ctx.fillRect(-u, -u, u * 2, u * 2);
  }
  ctx.restore();
  if (c.bulb && c.lit) glow(ctx, x0 + h, y0 + h + 3, S * 0.9, c.color, celebrate ? 0.55 : 0.35);
}

function draw(ctx, t, dt) {
  drawBg(ctx, t);
  // рамка повторяет форму поля (ёлка, сердце)
  const cellsAll = grid.flat().filter(Boolean);
  for (const c of cellsAll) px(ctx, '#05030c', ox + c.x * S - 4, oy + c.y * S - 4, S + 8, S + 8);
  for (const c of cellsAll) px(ctx, '#8a5a1c', ox + c.x * S - 3, oy + c.y * S - 3, S + 6, S + 6);
  for (const c of cellsAll) px(ctx, '#d9a850', ox + c.x * S - 2, oy + c.y * S - 2, S + 4, S + 4);
  for (const c of cellsAll) px(ctx, '#05030c', ox + c.x * S - 1, oy + c.y * S - 1, S + 2, S + 2);
  const celebrate = winT > 0;
  for (const c of grid.flat()) if (c) {
    if (c.spin > 0) c.spin = Math.max(0, c.spin - dt * 9);
    if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 2);
    drawTile(ctx, c, t, celebrate);
  }
  // провод от розетки вниз к стене
  const sx = ox + src.x * S + S / 2;
  px(ctx, '#2f4a3a', sx - 1, oy + rows * S + 1, 2, 268 - (oy + rows * S));
  px(ctx, '#e8e2f8', sx - 4, 266, 8, 6); px(ctx, '#3a3050', sx - 2, 268, 1, 2); px(ctx, '#3a3050', sx + 1, 268, 1, 2);
  // Рома смотрит на гирлянду
  drawHero(ctx, 'roma', celebrate || g.ui.phase !== 'play' ? 'down' : 'up', 1, 26, 284, 1);
  if (winT > 0) {
    winT -= dt;
    if (winT <= 0) { winT = 0; g.clear(stars()); }
  }
}

// --- ввод ---
const root = ref(null);
function down(e) {
  if (g.ui.phase !== 'play' || winT) return;
  const r = root.value.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  const c = grid[Math.floor((y - oy) / S)]?.[Math.floor((x - ox) / S)];
  if (!c || c.src) return;
  c.r = (c.r + 1) % 4; c.spin = 1; hud.moves++; sfx('turn');
  flow();
}
build();
onBeforeUnmount(() => { if (window.__garland) delete window.__garland; });
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="down">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="lv">{{ g.ui.level + 1 }}/{{ LEVELS.length }}</span>
      <span class="bulbs"><PixIcon n="bulb" /> {{ hud.lit }}/{{ hud.bulbs }}</span>
      <span class="mv">ходы {{ hud.moves }}</span>
    </div>
    <button v-if="g.ui.phase === 'play'" class="hint" :disabled="!hud.hints" @pointerdown.stop @click="hint">подсказка ×{{ hud.hints }}</button>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="почти без лишних поворотов и без подсказки" title="Гирлянда" date="21 декабря"
      :clear-text="g.ui.level === 4 ? 'Сердце горит — как я, когда думаю о тебе ♥' : `Ходов: ${hud.moves}. Гирлянда горит!`"
      done-text="Все гирлянды горят! Дверка 21 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 4); left: calc(var(--p) * 5); right: calc(var(--p) * 16); display: flex; gap: calc(var(--p) * 5); font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.lv { color: #a9b0d6; } .bulbs { color: #ffd25a; } .mv { margin-left: auto; color: #dcd6ff; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
.hint {
  position: absolute; right: calc(var(--p) * 6); bottom: calc(var(--p) * 8); font: inherit; font-size: calc(var(--p) * 3.4);
  padding: calc(var(--p) * 2) calc(var(--p) * 3); background: #1e1440; color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80;
}
.hint:disabled { color: #5a4a7a; }
</style>
