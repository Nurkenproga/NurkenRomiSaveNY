<script setup>
// День 8 · «Снежки». Из-за сугробов выглядывают снеговики — тапни, и Рома кинет снежок. Золотой снеговик = +3,
// крепыш в шапке — два попадания. Иногда выглядывает Нуркен — его НЕ трогать (−1 сердечко).
// Набери очки до конца времени. Звёзды = оставшиеся сердечки.
import { ref, reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
import { box, canvas, digits, gradient, orb, put, sparks, sprite, strip, HEART } from './shared/kit.js';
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
const fx = sparks();
let marks = [], floats = [], broken = [], combo = 0, comboT = 0, look = 0, nurkenSnow = 0;
let pops = [], balls = [], puffs = [], spawnT = 0, toastT = 0, winT = 0, throwT = 0, flash = 0, finishing = false;
function reset() {
  clearTimeout(winT);
  const L = g.L();
  fx.clear(); marks = []; floats = []; broken = []; combo = 0; comboT = 0; nurkenSnow = 0;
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
  pops.push({ h, x: HOLES[h][0], kind, hp: kind === 'big' ? 2 : 1, v: look++ % 4, rise: 0, stay: L.up * (kind === 'nurken' ? 1.3 : 1), state: 'up', hitT: 0 });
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
  if (!best) { combo = 0; marks.push({ x, y, t: 2.5 }); if (marks.length > 14) marks.shift(); return; }
  if (finishing) return;
  if (best.kind === 'nurken') {
    best.state = 'down'; best.hitT = .9; hud.hearts--; flash = .25; combo = 0; nurkenSnow = 1.2; sfx('hit');
    say(['Эй, это же я!', 'Ай! За что?', 'Я на твоей стороне!'][Math.floor(Math.random() * 3)]);
    if (hud.hearts <= 0) { g.fail(); }
    return;
  }
  best.hp--; best.hitT = .2; sfx('splat');
  if (best.hp > 0) { puff(best.x, HOLES[best.h][1] - 20, 5); return; }
  best.state = 'down'; best.stay = 0;
  const pts = best.kind === 'gold' ? 3 : best.kind === 'big' ? 2 : 1;
  if (pts > 1) sfx('coin');
  hud.score += pts; combo++; comboT = 2; const by = HOLES[best.h][1];
  puff(best.x, by - 20, 10); fx.pop(best.x, by - 22, best.kind === 'gold' ? ['#ffd25a', '#fff6c0'] : ['#ffffff', '#c9d8ff', '#7ad8ff'], 14, 80);
  floats.push({ x: best.x, y: by - 44, t: .9, n: pts, c: pts > 1 ? '#ffd25a' : '#ffffff' });
  for (const [dy, r] of [[30, 5], [20, 6], [9, 8]]) broken.push({ x: best.x, y: by - dy, r, gold: best.kind === 'gold', vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 60, t: .8 });
  if (combo >= 3) { say(combo >= 8 ? `Снежная буря! ×${combo}` : combo >= 5 ? `Не остановить! ×${combo}` : `Серия ×${combo}!`); sfx('star', Math.min(9, combo)); }
  if (hud.score >= g.L().goal && !finishing) { finishing = true; winT = setTimeout(() => g.clear(Math.max(1, hud.hearts - (hud.left < g.L().time * .25 ? 1 : 0))), 600); }
}
function puff(x, y, n) { for (let i = 0; i < n; i++) puffs.push({ x, y, vx: (Math.random() - .5) * 60, vy: -Math.random() * 50, t: .5 }); }

const root = ref(null);
function down(e) {
  const r = root.value.getBoundingClientRect();
  tapAt((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
}

// ---- спрайты: четыре снеговика с характером, золотой и крепыш в цилиндре ----
let A = null, bg = null;
const snow = makeSnow(34, W, H, 9), snowBig = makeSnow(12, W, H, 21);
const WHITE = ['#9fb0e0', '#f4f7ff', '#ffffff'], GOLD = ['#c8862a', '#ffd86a', '#fff6c8'];
function snowman(v, kind) { // 34×54, низ — основание
  const c = kind === 'gold' ? GOLD : WHITE, scarf = kind === 'gold' ? '#c83a5a' : ['#e0384f', '#3f86e0', '#3fae78', '#a06ae8'][v], hi = kind === 'gold' ? '#ff9ab0' : ['#ff9aa8', '#a8d0ff', '#a8f0c8', '#dcc0ff'][v];
  return canvas(34, 54, x => {
    const o = (r, y) => { const b = orb(r, c); x.drawImage(b, 17 - r - 1, y - r - 1); };
    for (const d of [-1, 1]) { const a = d < 0 ? 0 : 27; box(x, '#5a3420', a, 25, 7, 1); box(x, '#8a5430', a, 24, 7, 1); box(x, '#8a5430', d < 0 ? 1 : 32, 21, 1, 4); box(x, '#8a5430', d < 0 ? 0 : 33, 22, 1, 1); }
    o(9, 44); o(7, 31); o(6, 20); for (const y of [30, 34, 42]) { box(x, '#3a2a4a', 17, y, 2, 2); }
    box(x, '#140e1c', 10, 24, 15, 5); box(x, scarf, 11, 25, 13, 3); box(x, hi, 11, 25, 13, 1); box(x, '#140e1c', 20, 27, 5, 8); box(x, scarf, 21, 27, 3, 7); box(x, hi, 21, 30, 3, 1);
    if (kind === 'big') { box(x, '#140e1c', 8, 12, 19, 4); box(x, '#3a3266', 9, 13, 17, 2); box(x, '#140e1c', 11, 2, 13, 11); box(x, '#3a3266', 12, 3, 11, 9); box(x, '#5a4e94', 12, 3, 3, 9); box(x, '#e0384f', 12, 10, 11, 2); }
    else if (kind === 'gold') { box(x, '#140e1c', 11, 7, 13, 8); for (let i = 0; i < 3; i++) box(x, '#ff8a2a', 12 + i * 4, 8, 3, 6); box(x, '#ffb84a', 12, 11, 11, 3); box(x, '#e0384f', 17, 11, 2, 2); }
    else if (v === 0) { box(x, '#140e1c', 15, 5, 5, 5); box(x, '#ffffff', 16, 6, 3, 3); box(x, '#140e1c', 11, 9, 13, 7); box(x, scarf, 12, 10, 11, 4); box(x, '#ffffff', 12, 13, 11, 2); }
    else if (v === 1) { box(x, '#140e1c', 11, 12, 13, 3); box(x, scarf, 12, 13, 11, 1); for (const a of [9, 23]) { box(x, '#140e1c', a - 1, 16, 5, 8); box(x, scarf, a, 17, 3, 6); box(x, hi, a, 17, 1, 6); } }
    else if (v === 2) { box(x, '#140e1c', 12, 7, 11, 8); box(x, '#9aa4c8', 13, 8, 9, 6); box(x, '#d8e0f8', 13, 8, 2, 6); box(x, '#140e1c', 10, 13, 15, 2); }
    else { box(x, '#140e1c', 10, 11, 15, 5); box(x, '#a8743e', 11, 12, 13, 3); for (const a of [9, 23]) { box(x, '#140e1c', a, 7, 3, 5); box(x, '#a8743e', a + 1, 5, 1, 6); } }
  });
}
// сугроб: мягкая шапка снега с синей тенью, искрами и веточкой
const driftImg = k => canvas(50, 24, x => { const R = mulberry(k + 5); for (let i = 0; i < 48; i++) { const u = (i - 24) / 24, h = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * (12 + 2.4 * Math.sin(i * .35 + k * 2))); for (let j = 0; j < h + 4; j++) { const y = 15 - h + j, s = j / (h + 4); box(x, j === 0 ? '#5a6cb0' : j < 3 ? '#ffffff' : bayer(i, y) < (s - .25) * 1.2 + u * .25 ? (s > .75 && bayer(i + 1, y) < s * .6 ? '#8fa2de' : '#bccaf2') : '#eef3ff', i + 1, y, 1, 1); } } for (let i = 0; i < 6; i++) box(x, '#ffffff', 8 + R() * 32, 7 + R() * 8, 2, 1); });
const fir = (h, w) => canvas(w * 2 + 5, h + 6, x => { const m = w + 2; box(x, '#140e1c', m - 2, h - 2, 6, 7); box(x, '#5a3424', m - 1, h - 2, 4, 6); for (let k = 0; k < 4; k++) { const y0 = k * h * .2, hh = h * .36, ww = w * (.42 + k * .19); for (let j = 0; j < hh; j++) { const q = Math.round(ww * (j + 1) / hh); box(x, '#140e1c', m - q - 1, y0 + j, q * 2 + 3, 1); box(x, '#1c5248', m - q, y0 + j, q * 2 + 1, 1); box(x, '#2a7460', m - q, y0 + j, q, 1); if (j < hh * .4) for (let i = -q; i <= q; i++) if (j < hh * .22 || (i & 3) < 2) box(x, i > q * .3 ? '#b9c8f4' : '#ffffff', m + i, y0 + j, 1, 1); } } });
function make() {
  const R = mulberry(4);
  A = { men: [0, 1, 2, 3].map(v => snowman(v, 'snow')), gold: snowman(0, 'gold'), big: [0, 1, 2, 3].map(v => snowman(v, 'big')), drifts: HOLES.map((_, i) => driftImg(i)), fir: fir(54, 19), fir2: fir(38, 13), ball: orb(3, WHITE), parts: {}, splat: sprite(['...w...w..', '.w..www...', '..wwwwww.w', '.wwwwwwww.', 'w.wwwwww..', '..wwwwww.w', '.w..ww....', '....w..w..'], { w: '#ffffff' }, 1, '#a9b9ea') };
  for (const r of [5, 6, 8]) for (const q of [0, 1]) A.parts[r + '' + q] = orb(r, q ? GOLD : WHITE);
  bg = gradient(W, H, ['#0a0a2c', '#1c1850', '#4a2f78', '#8a5088', '#8a5088', '#8a5088', '#8a5088', '#8a5088', '#8a5088', '#8a5088'], x => {
    for (let i = 0; i < 60; i++) box(x, R() < .3 ? '#fff6c8' : '#9aa0d8', R() * W, 15 + R() * 40, 1, 1);
    for (let j = -8; j <= 8; j++) box(x, '#fff2c8', 28 - Math.sqrt(64 - j * j), 31 + j, 2 * Math.sqrt(64 - j * j), 1); box(x, '#e8d49a', 24, 28, 4, 3); box(x, '#e8d49a', 30, 33, 3, 2);
    for (let i = 0; i < W; i++) { const h = 24 + 13 * Math.abs(((i / 31) % 2) - 1) + 9 * Math.abs(((i / 12 + .4) % 2) - 1), dk = Math.floor(i / 31) % 2; box(x, '#3a3070', i, 86 - h, 1, 60); box(x, dk ? '#a9b6e8' : '#ffffff', i, 86 - h, 1, Math.max(1, h - 32 + 3 * Math.sin(i * .9))); } // горы
    const cols = ['#a8485a', '#4a6aa8', '#b8783e', '#5a8a6a', '#8a5aa0']; [[-4, 30, 30], [30, 26, 24], [60, 30, 34], [94, 26, 26], [124, 40, 32]].forEach(([a, w, h], k) => { const y = 102 - h; box(x, '#140e1c', a - 1, y - 1, w + 2, h + 2); box(x, cols[k], a, y, w, h); for (let j = y + 4; j < 102; j += 4) box(x, 'rgba(0,0,0,.12)', a, j, w, 1); for (let j = 0; j < 8; j++) { box(x, '#140e1c', a - 3 + j - 1, y - j - 1, w + 8 - j * 2, 1); box(x, j < 2 ? '#c9d4f8' : '#ffffff', a - 3 + j, y - j, w + 6 - j * 2, 1); } for (let i = a + 4; i < a + w - 6; i += 9) { const on = R() < .8; box(x, '#140e1c', i - 1, y + 7, 7, 9); box(x, on ? '#ffd27a' : '#2a2250', i, y + 8, 5, 7); if (on) box(x, '#fff4cc', i, y + 8, 5, 2); box(x, '#ffffff', i - 1, y + 16, 7, 1); } box(x, '#140e1c', a + w - 9, y - 13, 5, 9); box(x, '#7a4a50', a + w - 8, y - 12, 3, 8); box(x, '#ffffff', a + w - 9, y - 14, 5, 2); });
    x.drawImage(gradient(W, H - 100, ['#f6f9ff', '#dde7ff', '#c3d1f8', '#a4b6ec', '#8a9cdc']), 0, 100); box(x, '#ffffff', 0, 99, W, 3);
    for (let i = 0; i < 170; i++) box(x, R() < .6 ? 'rgba(255,255,255,.7)' : 'rgba(110,130,205,.35)', R() * W, 106 + R() * 180, 2 + R() * 7, 1);
    for (const [a, b, d] of [[62, 140, 5], [96, 192, -4]]) for (let k = 0; k < 9; k++) { box(x, '#94a6e0', a + k * d + (k % 2) * 4, b + k * 5, 3, 2); box(x, '#f4f8ff', a + k * d + (k % 2) * 4, b + 2 + k * 5, 3, 1); } // следы
    HOLES.forEach(([a, b]) => { for (let j = 0; j < 6; j++) box(x, 'rgba(80,100,190,.28)', a - 23 + j * 2, b + 4 + j, 50 - j * 3, 1); });
  });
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
  fx.step(dt); if ((comboT -= dt) <= 0) combo = 0; nurkenSnow = Math.max(0, nurkenSnow - dt);
  for (const f of floats) { f.t -= dt; f.y -= 24 * dt; } floats = floats.filter(f => f.t > 0); for (const m of marks) m.t -= dt; marks = marks.filter(m => m.t > 0);
  for (const b of broken) { b.t -= dt; b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } broken = broken.filter(b => b.t > 0);
  for (const b of balls) b.t += dt / .2;
  balls = balls.filter(b => b.t < 1);
  for (const f of puffs) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 140 * dt; }
  puffs = puffs.filter(f => f.t > 0);
  throwT = Math.max(0, throwT - dt); flash = Math.max(0, flash - dt);
}
const BULB = ['#ff5a6e', '#ffd25a', '#7ad8ff', '#8fe08a', '#ff8ab8'];
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const q = (t * .12 + k / 3 + i * .2) % 1, x = [21, 51, 85, 115, 159][i], y = [60, 66, 56, 64, 58][i]; ctx.globalAlpha = (1 - q) * .35; box(ctx, '#e8dcf4', x + Math.sin(t + k * 2 + i) * 2 + q * 5, y - q * 22, 3 + q * 4, 3); ctx.globalAlpha = 1; } // дым из труб
  drawSnow(ctx, snow, dt, W, H, .7);
  // фонари и гирлянда между ними
  for (const x of [6, 81, 156]) { box(ctx, '#140e1c', x - 1, 76, 3, 32); box(ctx, '#3a3266', x, 77, 1, 30); glow(ctx, x, 75, 30, '#ffd98a', .5); box(ctx, '#140e1c', x - 4, 70, 9, 9); box(ctx, '#fff2c0', x - 3, 72, 7, 6); box(ctx, '#ffffff', x - 4, 69, 9, 2); }
  for (let i = 0; i < 26; i++) { const x = 9 + i * 5.8, u = ((x - 6) % 75) / 75, y = 79 + 34 * u * (1 - u), c = BULB[i % 5]; box(ctx, '#2a5a44', x - 3, y - 1, 6, 1); if (Math.sin(t * 3 + i * 1.7) > -.4) glow(ctx, x, y + 1, 6, c, .6); box(ctx, c, x - 1, y, 2, 3); }
  put(ctx, A.fir2, 81, 122); put(ctx, A.fir, 4, 138); put(ctx, A.fir, 160, 140); for (const [fxx, fy] of [[4, 138], [160, 140]]) for (let i = 0; i < 9; i++) { const c = BULB[(i + 2) % 5], y = fy - 16 + i * 5, x = fxx + Math.sin(i * 2.1) * (3 + i * 1.5); if (Math.sin(t * 2.6 + i * 2.3) > -.2) glow(ctx, x, y, 5, c, .5); box(ctx, c, x, y, 2, 2); }
  for (const m of marks) { ctx.globalAlpha = Math.min(1, m.t); put(ctx, A.splat, m.x, m.y); ctx.globalAlpha = 1; }
  HOLES.forEach(([hx, hy], i) => {
    const p = pops.find(q => q.h === i);
    if (p) {
      const rise = Math.max(0, p.rise), hit = p.hitT > 0, shake = hit ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0, base = hy + 1 + (1 - rise) * 52;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hy - 1); ctx.clip();
      if (p.kind === 'nurken') { drawHero(ctx, 'nurken', 'down', 1, p.x + shake, base, 1); if (hit) { box(ctx, '#ffffff', p.x - 8, base - 43, 16, 4); box(ctx, '#dfe8ff', p.x - 6, base - 40, 12, 2); } else if (Math.sin(t * 6) > 0 && rise > .9) put(ctx, HEART, p.x + 14, base - 44); }
      else if (p.state !== 'down' || p.hp > 0) { // поднимается и покачивается; дразнится
        const c = p.kind === 'gold' ? A.gold : p.kind === 'big' ? A.big[p.v] : A.men[p.v], x = Math.round(p.x + shake + Math.sin(t * 5 + i) * 1), y = Math.round(base); if (p.kind === 'gold') glow(ctx, x, y - 24, 30, '#ffd27a', .55);
        ctx.drawImage(c, x - 17, y - 54); const ey = y - 35; if (hit) { for (const d of [-3, 3]) { box(ctx, '#140e1c', x + d - 1, ey, 1, 1); box(ctx, '#140e1c', x + d + 1, ey, 1, 1); box(ctx, '#140e1c', x + d, ey + 1, 1, 1); } box(ctx, '#140e1c', x, ey + 6, 2, 2); } else { const l = Math.sin(t * 2 + i) > 0 ? 1 : 0; box(ctx, '#140e1c', x - 3 + l, ey - 1, 2, 3); box(ctx, '#140e1c', x + 2 + l, ey - 1, 2, 3); box(ctx, '#ffffff', x - 3 + l, ey - 1, 1, 1); box(ctx, '#ffffff', x + 2 + l, ey - 1, 1, 1); box(ctx, '#140e1c', x - 2, ey + 6, 5, 1); if (p.v % 2) box(ctx, '#ff6a8a', x, ey + 7, 2, 2); }
        box(ctx, '#ffb0c4', x - 5, ey + 3, 2, 1); box(ctx, '#ffb0c4', x + 4, ey + 3, 2, 1); box(ctx, '#ff8a2a', x, ey + 2, 5, 2); box(ctx, '#ffc07a', x, ey + 2, 3, 1);
      }
      ctx.restore();
    }
    ctx.drawImage(A.drifts[i], hx - 25, hy - 13); if (p && p.rise < .9 && p.state === 'up') for (let k = 0; k < 4; k++) box(ctx, '#ffffff', hx - 12 + k * 8, hy - 14 - Math.sin(p.rise * 3.1) * (5 + k % 2 * 4), 2, 2);
  });
  for (const b of broken) { ctx.globalAlpha = Math.min(1, b.t * 2); put(ctx, A.parts[b.r + '' + (b.gold ? 1 : 0)], b.x, b.y); ctx.globalAlpha = 1; }
  // снежки со следом
  for (const b of balls) for (const [o, a] of [[.24, .25], [.12, .5], [0, 1]]) { const k = b.t - o; if (k < 0) continue; const x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * Math.PI) * 18; ctx.globalAlpha = a; if (combo >= 5) glow(ctx, x, y, 9, '#7ad8ff', .7); put(ctx, A.ball, x, y); ctx.globalAlpha = 1; }
  for (const f of puffs) box(ctx, '#ffffff', f.x, f.y, 2, 2); fx.draw(ctx);
  for (const f of floats) { ctx.globalAlpha = Math.min(1, f.t * 2); for (const [c, a, b] of [['#140e1c', -1, 0], ['#140e1c', 1, 0], ['#140e1c', 0, -1], ['#140e1c', 0, 1], ['#140e1c', 1, 1], [f.c, 0, 0]]) { box(ctx, c, f.x - 9 + a, f.y - 1 + b, 6, 2); box(ctx, c, f.x - 7 + a, f.y - 3 + b, 2, 6); digits(ctx, f.n, f.x + 2 + a, f.y + b, c, 2); } ctx.globalAlpha = 1; }
  // крепость из снежных кирпичей, запас снежков и Рома
  for (const [a, w] of [[-2, 58], [106, 58]]) for (let r = 0; r < 4; r++) for (let i = a - (r % 2) * 7; i < a + w; i += 14) { const l = Math.max(a, i), q = Math.min(a + w, i + 14) - l; if (q <= 1) continue; const y = 280 - r * 8; if (r === 3 && ((i / 14 | 0) % 2)) continue; box(ctx, '#6a7cc4', l, y, q, 9); box(ctx, '#e4ecff', l, y, q - 1, 7); box(ctx, '#ffffff', l, y, q - 1, 2); box(ctx, '#b9c8f2', l + 1, y + 6, q - 2, 1); }
  for (const [x, y] of [[112, 254], [119, 254], [126, 254], [115, 249], [122, 249], [119, 244]]) put(ctx, A.ball, x, y);
  box(ctx, '#140e1c', 25, 234, 2, 24); const fl = Math.round(Math.sin(t * 4)); box(ctx, '#e0384f', 27, 234 + fl, 15, 10); put(ctx, HEART, 34, 239 + fl, { k: .8 });
  ctx.globalAlpha = .25; box(ctx, '#2a3a7a', RX - 11, RY - 1, 23, 4); ctx.globalAlpha = 1; drawHero(ctx, 'roma', 'up', throwT > 0 ? 0 : 1, RX, RY - (throwT > .15 ? 3 : 0), 1);
  drawSnow(ctx, snowBig, dt * 1.8, W, H, 1);
  if (g.ui.phase === 'play') strip(ctx);
  if (combo >= 3) { box(ctx, '#7ad8ff', 0, 286, W * Math.min(1, comboT / 2), 2); }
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
.toast { position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 19); font-size: calc(var(--p) * 4); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .9); color: #ffc2da; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
