<script setup>
// День 16 · «Пузыри»: стреляй ёлочными шариками, три одинаковых — лопаются, всё, что повисло без опоры, падает.
// Веди пальцем — прицел, отпусти — выстрел. Несколько промахов подряд — сверху опускается новый ряд. За красную линию нельзя.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, clamp, box, put, gradient, orb, sparks, useGame, strip } from './shared/kit.js';
import { glow, makeSnow, drawSnow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const D = 17, RH = 15, COLS = 9, X0 = 13, TOP = 26, SX = 81, SY = 250, LINE = 214;
const LEVELS = [
  { name: 'Три цвета', text: 'Веди пальцем — целься, отпусти — выстрел. Три одинаковых шарика лопаются!', rows: 4, col: 3, miss: 7 },
  { name: 'Рикошет', text: 'Шарик отскакивает от стен — так можно попасть в самый угол.', rows: 5, col: 4, miss: 7 },
  { name: 'Обвал', text: 'Лопни те, на которых всё держится, — остальные упадут сами!', rows: 6, col: 4, miss: 6 },
  { name: 'Пять цветов', text: 'Тапни по запасному шарику слева, чтобы поменять его местами.', rows: 6, col: 5, miss: 8 },
  { name: 'Вся коробка', text: 'Самая большая гора шариков. Не пусти их за красную линию ♥', rows: 7, col: 5, miss: 8 }
];
const hud = reactive({ hearts: 0, left: 0, miss: 0, score: 0, msg: '' });
let rows = [], par = 0, ball = null, cur = 0, nxt = 1, aim = null, falls = [], added = 0, shots = 0, done = false, combo = 0, shake = 0;
const fx = sparks();
const cfg = () => g.ui.endless ? { rows: 5, col: hud.score > 300 ? 5 : 4, miss: Math.max(2, 5 - Math.floor(hud.score / 350)) } : g.L();
const odd = r => (r + par) % 2, cx = (r, c) => X0 + c * D + (odd(r) ? D / 2 : 0), cy = r => TOP + r * RH, n = r => odd(r) ? COLS - 1 : COLS;
const each = f => rows.forEach((q, r) => q.forEach((v, c) => { if (v !== null) f(v, r, c); }));
const near = (r, c) => { const o = odd(r) ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]].filter(([a, b]) => a >= 0 && b >= 0 && b < n(a)); };
const at = (r, c) => rows[r]?.[c] ?? null;
function fresh(r) { const k = cfg().col, q = []; for (let c = 0; c < n(r); c++) q.push(c && Math.random() < .48 ? q[c - 1] : Math.floor(Math.random() * k)); return q; }
function colors() { const s = new Set(); each(v => s.add(v)); return s.size ? [...s] : [0, 1, 2]; }
function reset() {
  S.clear(); fx.clear(); par = 0; rows = []; ball = null; aim = null; falls = []; added = shots = combo = 0; done = false; shake = 0;
  for (let r = 0; r < cfg().rows; r++) rows.push(fresh(r));
  cur = pick(colors()); nxt = pick(colors()); Object.assign(hud, { miss: cfg().miss, score: 0 }); count();
}
function count() { let k = 0; each(() => k++); hud.left = k; }
const g = useLevels(16, LEVELS, { reset });
const S = useGame(hud, 'bub', { g, shoot, swap, st: () => ({ rows, ball, cur, nxt, done, added, shots, cx, cy, n, near, SX, SY, D }) });
function swap() { if (!ball) { [cur, nxt] = [nxt, cur]; sfx('turn'); } }
function shoot(a) { if (ball || done) return; ball = { x: SX, y: SY, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, v: cur }; cur = nxt; nxt = pick(colors()); shots++; sfx('throw'); }
function land() {
  let best = null, bd = 1e9;
  for (let r = 0; r <= rows.length; r++) for (let c = 0; c < n(r); c++) { if (at(r, c) !== null) continue; if (r && !near(r, c).some(([a, b]) => at(a, b) !== null)) continue; const d = Math.hypot(cx(r, c) - ball.x, cy(r) - ball.y); if (d < bd) { bd = d; best = [r, c]; } }
  const [r, c] = best, v = ball.v; if (!rows[r]) rows[r] = Array(n(r)).fill(null); rows[r][c] = v; ball = null;
  const seen = new Set([r + ',' + c]), q = [[r, c]]; for (let i = 0; i < q.length; i++) for (const [a, b] of near(...q[i])) if (at(a, b) === v && !seen.has(a + ',' + b)) { seen.add(a + ',' + b); q.push([a, b]); }
  if (q.length >= 3) {
    combo++; sfx('merge', Math.min(9, q.length + combo - 2)); for (const [a, b] of q) { rows[a][b] = null; fx.pop(cx(a, b), cy(a), COL[v][1], 7, 50); }
    const hold = new Set(), s = []; rows[0]?.forEach((w, b) => { if (w !== null) { hold.add('0,' + b); s.push([0, b]); } }); for (let i = 0; i < s.length; i++) for (const [a, b] of near(...s[i])) if (at(a, b) !== null && !hold.has(a + ',' + b)) { hold.add(a + ',' + b); s.push([a, b]); }
    let dr = 0; each((w, a, b) => { if (!hold.has(a + ',' + b)) { dr++; falls.push({ x: cx(a, b), y: cy(a), v: w, vx: (Math.random() - .5) * 40, vy: -30 }); rows[a][b] = null; } });
    hud.score += q.length * 5 + dr * 10; if (dr >= 3) { S.say(`Обвал! −${dr}`, .9); sfx('gold'); }
  } else { combo = 0; sfx('drop'); if (--hud.miss <= 0) { hud.miss = cfg().miss; lower(); } }
  while (rows.length && rows[rows.length - 1].every(w => w === null)) rows.pop();
  count(); const has = colors(); if (!has.includes(cur)) cur = pick(has); if (!has.includes(nxt)) nxt = pick(has);
  if (!hud.left) { if (g.ui.endless) { S.say('Чисто! +100'); hud.score += 100; for (let k = 0; k < 5; k++) rows.push(fresh(k)); count(); return; } done = true; sfx('open'); S.say('Всё чисто!'); S.later(() => g.clear(added === 0 ? 3 : added <= 2 ? 2 : 1), 1.1); }
  else if (cy(rows.length - 1) + D / 2 > LINE) { done = true; S.say('Шарики за линией!'); S.later(() => g.ui.endless ? g.over(hud.score) : g.fail(), 1.1); }
}
function lower() { par ^= 1; rows.unshift(fresh(0)); added++; shake = .3; sfx('thud'); S.say('Новый ряд!', .8); }
function update(dt) {
  S.tick(dt); fx.step(dt); shake = Math.max(0, shake - dt);
  for (const f of falls) { f.vy += 420 * dt; f.y += f.vy * dt; f.x += f.vx * dt; } falls = falls.filter(f => f.y < H + 12);
  if (!ball) return;
  for (let k = 0; k < 4 && ball; k++) {
    ball.x += ball.vx * dt / 4; ball.y += ball.vy * dt / 4;
    if (ball.x < X0) { ball.x = X0; ball.vx = Math.abs(ball.vx); sfx('tick'); } if (ball.x > W - X0) { ball.x = W - X0; ball.vx = -Math.abs(ball.vx); sfx('tick'); }
    let hit = ball.y <= TOP; each((v, r, c) => { if (Math.hypot(cx(r, c) - ball.x, cy(r) - ball.y) < D - 3) hit = true; }); if (hit) land();
  }
}

// ---- рисование ----
const COL = [['#8a1430', '#e0384f', '#ff8a9a'], ['#1c4a9a', '#3f86e0', '#9fd0ff'], ['#a8681a', '#f2b83a', '#ffe9a0'], ['#1c6a48', '#3fb070', '#a8f0c0'], ['#5a2a9a', '#a06ae8', '#e0c0ff']];
let bg = null, A = null;
function make() {
  const deco = [(x, m) => { x.fillStyle = '#fff'; for (let i = -6; i <= 6; i++) x.fillRect(m + i, m + 1 + (Math.abs(i) % 3), 1, 1); }, (x, m) => { x.fillStyle = '#eaf6ff'; for (const [i, j] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) x.fillRect(m + i, m + j, 1, 1); }, (x, m) => { x.fillStyle = '#c8243c'; x.fillRect(m - 6, m, 13, 2); }, (x, m) => { x.fillStyle = '#ffe95a'; for (const [i, j] of [[-3, 2], [2, 3], [3, -2], [-1, -1], [0, 5]]) x.fillRect(m + i, m + j, 2, 1); }, (x, m) => { x.fillStyle = '#ffd0ff'; for (let k = -5; k <= 5; k++) x.fillRect(m + k, m - Math.round(k * .5), 1, 2); }];
  A = COL.map((c, i) => orb(7, c, deco[i]));
  bg = gradient(W, H, ['#161040', '#241a58', '#3a2468', '#4a2c6a'], x => {
    for (let y = 15; y < 230; y += 14) for (let i = (y / 14 | 0) % 2 * 7; i < W; i += 14) box(x, 'rgba(255,255,255,.05)', i, y, 2, 2);
    box(x, '#7a4630', 0, 14, W, 3); for (const a of [0, W - 4]) { box(x, '#8a5430', a, 14, 4, 216); box(x, '#c08a54', a ? a : 3, 14, 1, 216); }
    box(x, '#1a1024', 0, 229, W, 60); box(x, '#eef3ff', 0, 230, W, 5); box(x, '#b9c6ec', 0, 235, W, 2); box(x, '#2a1d52', 0, 237, W, 51); for (let i = 0; i < 40; i++) box(x, '#3a2a68', i * 41 % W, 240 + i * 17 % 46, 4, 1);
  });
}
const snow = makeSnow(24, W, 226, 16);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0); drawSnow(ctx, snow, dt, W, 226, .3);
  for (let x = 6; x < W - 5; x += 6) box(ctx, '#ff4a6a', x, LINE, 3, 1);
  const sh = shake > 0 ? Math.round(Math.sin(shake * 60) * 2) : 0;
  each((v, r, c) => put(ctx, A[v], cx(r, c) + sh, cy(r)));
  if (aim && !ball && !done) { // пунктир с отскоками
    let x = SX, y = SY, vx = Math.cos(aim), vy = Math.sin(aim); for (let k = 0; k < 74; k++) { x += vx * 4; y += vy * 4; if (x < X0 || x > W - X0) { vx = -vx; x = clamp(x, X0, W - X0); } let hit = y < TOP; each((v, r, c) => { if (Math.hypot(cx(r, c) - x, cy(r) - y) < D - 4) hit = true; }); if (hit) { ctx.globalAlpha = .5; put(ctx, A[cur], x, y); ctx.globalAlpha = 1; break; } if ((k + Math.floor(t * 12)) % 3 === 0 && k > 2) box(ctx, COL[cur][2], x, y, 2, 2); }
  }
  for (const f of falls) put(ctx, A[f.v], f.x, f.y); if (ball) put(ctx, A[ball.v], ball.x, ball.y);
  // подставка, запасной шарик, Рома
  drawHero(ctx, 'roma', aim && Math.cos(aim) < -.2 ? 'left' : 'up', 1, 118, 284);
  box(ctx, '#1a1024', 68, 257, 26, 14); box(ctx, '#d9a066', 69, 258, 24, 12); box(ctx, '#f6cf98', 69, 258, 24, 1); box(ctx, '#e0384f', 79, 258, 4, 12);
  if (!ball) { glow(ctx, SX, SY, 18, COL[cur][1], .35); put(ctx, A[cur], SX, SY); }
  box(ctx, '#1a1024', 23, 254, 24, 22); box(ctx, '#3a2a68', 24, 255, 22, 20); put(ctx, A[nxt], 35, 265);
  for (let i = 0; i < cfg().miss; i++) box(ctx, i < hud.miss ? '#ffd25a' : '#4a3a70', 68 + i * 4, 275, 3, 3);
  fx.draw(ctx); if (g.ui.phase === 'play') strip(ctx);
}
const angle = p => clamp(Math.atan2(Math.min(-6, p.y - SY), p.x - SX), -2.98, -.16);
function down(p) { if (p.y > 240 && p.x < 56) { swap(); aim = null; } else aim = angle(p); }
function move(p) { if (aim !== null) aim = p.y > SY + 8 ? aim : angle(p); }
function up() { if (aim !== null) shoot(aim); aim = null; }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Пузыри" date="4 января" three="убрать всё, пока сверху не опустился ни один новый ряд"
    endless-text="Шарики не кончаются! Держись как можно дольше и собирай обвалы."
    clear-text="Ни одного лишнего шарика!" fail-text="Шариков стало слишком много. Ещё раз?"
    done-text="Все шарики разобраны. Дверка 4 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless">очки <b>{{ hud.score }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.score) }}</template><template v-else>осталось <b>{{ hud.left }}</b></template></template>
  </GameShell>
</template>
