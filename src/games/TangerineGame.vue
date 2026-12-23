<script setup>
// День 13 · «Мандарины». Проводи пальцем по летящим мандаринам. Хлопушку не задевать (−1 сердечко), гранат — три раза.
// Три и больше одним движением — комбо: засчитывает лишний мандарин. Бесконечный режим: каждый упавший мандарин — сердечко.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, gradient, orb, sparks, useGame, strip } from './shared/kit.js';
import { glow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const G = 235, OR = ['#c85a14', '#ff8a2a', '#ffc06a'], GR = ['#7a1230', '#c8243c', '#ff6a7a'];
const LEVELS = [
  { name: 'Первый ящик', text: 'Мандарины подпрыгивают — проведи по ним пальцем, чтобы почистить на лету!', n: 18, every: 1.25, group: [1, 2], pop: 0, big: 0 },
  { name: 'Хлопушки', text: 'Среди мандаринов попадаются хлопушки. Их не задевай — бабахнет!', n: 24, every: 1.2, group: [1, 3], pop: .3, big: 0 },
  { name: 'Гранаты', text: 'Гранат крепкий: чтобы раскрыть, проведи по нему три раза.', n: 28, every: 1.2, group: [1, 3], pop: .28, big: .18 },
  { name: 'Комбо', text: 'Почисть три и больше одним движением — комбо спасёт один упавший!', n: 36, every: 1.15, group: [2, 4], pop: .35, big: .1 },
  { name: 'Целый ящик', text: 'Нуркен явно переборщил с мандаринами. Почисть всё, что летит ♥', n: 50, every: 1, group: [2, 5], pop: .4, big: .14 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, hud.got / 90); return { n: Infinity, every: 1.25 - k * .5, group: [1, 3 + Math.round(k * 2)], pop: .2 + k * .3, big: .12 }; };
const hud = reactive({ hearts: 3, got: 0, msg: '' });
let items = [], halves = [], stains = [], trail = [], made = 0, lost = 0, spawnT = 0, combo = 0, done = false, flash = 0, last = null;
const fx = sparks();
function reset() { S.clear(); fx.clear(); items = []; halves = []; stains = []; trail = []; made = lost = combo = 0; spawnT = .5; done = false; flash = 0; last = null; Object.assign(hud, { hearts: 3, got: 0 }); }
const g = useLevels(13, LEVELS, { reset });
const S = useGame(hud, 'tang', { g, slice, st: () => ({ items, lost, made, done }) });

function toss(kind) {
  const x = rnd(24, W - 24);
  items.push({ kind, x, y: H + 12, vx: (81 - x) * rnd(.1, .5) + rnd(-10, 10), vy: -rnd(272, 330), r: kind === 'big' ? 13 : 10, hp: kind === 'big' ? 3 : 1, a: rnd(0, 6), va: rnd(-3, 3), cool: 0 });
}
function spawn() {
  const L = cfg(), n = Math.min(L.n - made, Math.round(rnd(L.group[0], L.group[1])));
  for (let i = 0; i < n; i++) { made++; S.later(() => toss(Math.random() < L.big ? 'big' : 'tan'), i * .13); }
  if (Math.random() < L.pop) S.later(() => toss('bang'), rnd(0, .4));
  spawnT = L.every + n * .12; sfx('whoosh');
}
function slice(x0, y0, x1, y1) {
  if (done) return;
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy; if (len < 2) return;
  for (const o of items) {
    if (o.dead || o.cool > 0) continue;
    const k = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / len, 0, 1); if (Math.hypot(o.x - x0 - dx * k, o.y - y0 - dy * k) > o.r + 3) continue;
    if (o.kind === 'bang') { o.dead = true; hud.hearts--; flash = .35; sfx('boom'); fx.pop(o.x, o.y, ['#ff5a8a', '#ffd25a', '#7ad8ff', '#7dd05a'], 26, 90); S.say('Бабах! Это хлопушка'); if (hud.hearts <= 0) finish(); continue; }
    if (--o.hp > 0) { o.cool = .16; o.vy = Math.min(o.vy, -70); sfx('pop'); fx.pop(o.x, o.y, '#c8243c', 6); continue; }
    o.dead = true; hud.got++; combo++; sfx('splat'); if (o.kind === 'big') sfx('gold');
    const ang = Math.atan2(dy, dx); for (const d of [-1, 1]) halves.push({ x: o.x, y: o.y, vx: o.vx + Math.cos(ang + d * 1.57) * 34, vy: Math.min(o.vy, 0) * .4 + Math.sin(ang + d * 1.57) * 34, a: ang, va: d * 4, d, big: o.kind === 'big' });
    stains.push({ x: o.x, y: o.y, r: rnd(5, 9), t: 2.2, c: o.kind === 'big' ? '#a81e3c' : '#d9761e' }); fx.pop(o.x, o.y, o.kind === 'big' ? '#ff4a6a' : '#ffb04a', 8);
  }
}
function endCombo() { if (combo >= 3) { S.say(`Комбо ×${combo}!`, .9); sfx('star', combo); if (g.ui.endless) hud.got += combo; else lost = Math.max(0, lost - 1); } combo = 0; }
function finish() {
  done = true;
  S.later(() => { if (g.ui.endless) return g.over(hud.got); const n = g.L().n, part = (n - lost) / n; hud.hearts <= 0 || part < .5 ? g.fail() : g.clear(part >= .92 && hud.hearts === 3 ? 3 : part >= .75 && hud.hearts > 1 ? 2 : 1); }, 1.1);
}
function update(dt) {
  S.tick(dt); fx.step(dt); flash = Math.max(0, flash - dt);
  for (const o of [...items, ...halves]) { o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; if (o.cool > 0) o.cool -= dt; }
  for (const o of items) if (!o.dead && o.vy > 0 && o.y > H + 14) { o.dead = true; if (o.kind !== 'bang' && !done) { lost++; if (g.ui.endless) { hud.hearts--; sfx('fall'); if (hud.hearts <= 0) finish(); } } }
  items = items.filter(o => !o.dead); halves = halves.filter(o => o.y < H + 20); for (const s of stains) s.t -= dt; stains = stains.filter(s => s.t > 0);
  for (const p of trail) p.t -= dt; trail = trail.filter(p => p.t > 0);
  if (done) return;
  const n = cfg().n; if (made < n && (spawnT -= dt) <= 0) spawn();
  if (made >= n && !items.length && hud.got + lost >= n) finish();
}

// ---- рисование: новогодняя кухня ----
let bg = null, A = null;
function make() {
  const seg = (r, C, f) => orb(r, C, (x, m) => { x.fillStyle = f[0]; for (let j = -r + 2; j <= r - 2; j++) for (let i = -r + 2; i <= r - 2; i++) if (Math.hypot(i, j) < r - 2.2) x.fillRect(m + i, m + j, 1, 1); x.fillStyle = f[1]; for (let k = 0; k < 6; k++) for (let q = 0; q < r - 2; q++) x.fillRect(Math.round(m + Math.cos(k * 1.047) * q), Math.round(m + Math.sin(k * 1.047) * q), 1, 1); });
  A = {
    tan: orb(9, OR, (x, m) => { x.fillStyle = '#4fae6a'; x.fillRect(m - 1, m - 9, 3, 2); x.fillRect(m + 2, m - 10, 4, 2); x.fillStyle = '#e8741c'; for (const [i, j] of [[3, 2], [-3, 4], [4, -3], [0, 6]]) x.fillRect(m + i, m + j, 1, 1); }),
    big: orb(12, GR, (x, m) => { x.fillStyle = '#7a1230'; x.fillRect(m - 3, m - 13, 2, 3); x.fillRect(m, m - 13, 2, 4); x.fillRect(m + 3, m - 13, 2, 3); }),
    tanIn: seg(9, OR, ['#ffb04a', '#ffe0a0']), bigIn: seg(12, GR, ['#ff5a72', '#ffd0d8']),
    bang: sprite(['..yy..', '.y..y.', 'pppppp', 'pwwppw', 'pppppp', 'wwppww', 'pppppp', 'ppwwpp', 'pppppp', '.y..y.', '..yy..'], { p: '#7a4ae0', w: '#ffd25a', y: '#ff5a8a' }, 2)
  };
  bg = gradient(W, H, ['#33234f', '#4a2e5e', '#6a3d66', '#7a4664'], x => {
    for (let i = 0; i < W; i += 18) box(x, 'rgba(255,220,240,.05)', i, 15, 9, 215);
    // окно с первым утром года
    box(x, '#1a1024', 41, 32, 80, 72); box(x, '#c9b8d8', 42, 33, 78, 70); x.drawImage(gradient(72, 64, ['#4a5ab0', '#8a7ac8', '#f0a0a8', '#ffd0a0']), 45, 36);
    for (let i = 0; i < 9; i++) box(x, '#5a4a90', 45 + i * 8, 86 - (i * 7 % 13), 8, 14 + (i * 7 % 13)); box(x, '#5a4a90', 62, 74, 14, 26); box(x, '#5a4a90', 57, 62, 2, 38); box(x, '#5a4a90', 79, 62, 2, 38); box(x, '#eef3ff', 45, 97, 72, 3); box(x, '#c9b8d8', 80, 36, 3, 64); box(x, '#efe6ff', 38, 103, 86, 4);
    // шторы, гирлянда, полки
    for (const [a, d] of [[30, 1], [114, -1]]) for (let i = 0; i < 18; i++) box(x, i % 4 < 2 ? '#a83a50' : '#8a2a44', a + i, 29, 1, 74 - (d > 0 ? i : 17 - i) * 2);
    for (const y of [70, 130]) for (const a of [2, 134]) { box(x, '#1a1024', a, y, 26, 5); box(x, '#b87a48', a, y, 26, 3); }
    for (const [a, y, c] of [[5, 58, '#ffb0c8'], [15, 60, '#9fd8ff'], [137, 60, '#ffd25a'], [147, 57, '#8fd0a0'], [6, 119, '#e0384f'], [17, 121, '#ffd98a'], [138, 120, '#b07cff'], [149, 118, '#7ad8ff']]) { box(x, '#1a1024', a - 1, y - 1, 9, 13); box(x, c, a, y, 7, 11); box(x, '#fff', a + 1, y + 3, 5, 3); }
    // стол
    box(x, '#1a1024', 0, 236, W, 52); box(x, '#d9a066', 0, 238, W, 5); box(x, '#f6cf98', 0, 238, W, 1); box(x, '#8a5430', 0, 243, W, 45); for (let y = 252; y < H; y += 11) box(x, '#6a3e24', 0, y, W, 1);
  });
}
const BULB = ['#ff5a7a', '#ffe95a', '#7ad8ff', '#7dd05a'];
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  for (let i = 0; i < 21; i++) { const x = 2 + i * 8, y = 21 + Math.round(Math.sin(i * .8) * 2), on = Math.sin(t * 2 + i * 1.7) > -.3; box(ctx, on ? BULB[i % 4] : '#4a3a5e', x, y, 2, 2); if (on) glow(ctx, x + 1, y + 1, 6, BULB[i % 4], .25); }
  for (const s of stains) { ctx.globalAlpha = Math.min(.55, s.t * .4); box(ctx, s.c, s.x - s.r, s.y - 2, s.r * 2, 5); box(ctx, s.c, s.x - 3, s.y - s.r, 6, s.r * 2); box(ctx, s.c, s.x + s.r, s.y + 4, 3, 3); ctx.globalAlpha = 1; }
  drawHero(ctx, 'roma', 'down', 1, 81, 262);
  for (const [x, d] of [[6, 0], [116, 1]]) { box(ctx, '#1a1024', x, 246, 41, 27); for (let i = 0; i < 4; i++) put(ctx, A?.tan, x + 8 + i * 8, 247 - (i + d) % 2 * 3); box(ctx, '#1a1024', x, 251, 41, 23); for (let i = 0; i < 3; i++) { box(ctx, '#b87a48', x + 1, 252 + i * 7, 39, 6); box(ctx, '#d9a066', x + 1, 252 + i * 7, 39, 1); } }
  for (const o of halves) { ctx.save(); ctx.translate(Math.round(o.x), Math.round(o.y)); ctx.rotate(o.a); const c = o.big ? A.bigIn : A.tanIn, h = c.height; ctx.drawImage(c, 0, o.d > 0 ? h >> 1 : 0, h, h >> 1, -h / 2, o.d > 0 ? 0 : -(h >> 1), h, h >> 1); ctx.restore(); }
  for (const o of items) { if (o.kind === 'bang') glow(ctx, o.x, o.y, 20, '#ff5a8a', .35); put(ctx, A[o.kind], o.x, o.y, { rot: o.a * .5 }); if (o.kind === 'big') for (let i = 0; i < 3; i++) box(ctx, i < o.hp ? '#ffffff' : '#5a1a30', o.x - 6 + i * 5, o.y + 15, 3, 3); }
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b.cut) continue; const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2), w = Math.max(1, Math.round(b.t * 18)); for (let k = 0; k <= n; k++) box(ctx, w > 2 ? '#ffffff' : '#ffd0e0', a.x + (b.x - a.x) * k / (n || 1) - w / 2, a.y + (b.y - a.y) * k / (n || 1) - w / 2, w, w); }
  fx.draw(ctx);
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
