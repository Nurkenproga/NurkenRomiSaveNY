<script setup>
// День 21 · «Чемодан» — блок-пазл (block blast): перетащи вещи в чемодан 8×8, полный ряд или столбец упаковывается и освобождает место.
// «Важные вещи» лежат в чемодане с начала — их надо упаковать, закрыв ряд. Не влезает — «перетряхнуть» (2 раза, но минус звезда).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, clamp, box, sprite, put, gradient, sparks, useGame, strip } from './shared/kit.js';
import { glow } from '../pixel/util.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const N = 8, C = 16, X0 = 17, Y0 = 56, TY = 236, SX = [29, 81, 133];
// вещь: форма, цвета [тень, основной, свет] и узор
const THINGS = [
  { n: 'Носочки', f: ['11'], c: ['#a83a50', '#f0607a', '#ffb0c0'], p: 'line' }, { n: 'Носочки', f: ['1', '1'], c: ['#a83a50', '#f0607a', '#ffb0c0'], p: 'line' },
  { n: 'Шарф', f: ['1111'], c: ['#a8241e', '#e0483a', '#ff9a8a'], p: 'stripe' }, { n: 'Шарф', f: ['1', '1', '1', '1'], c: ['#a8241e', '#e0483a', '#ff9a8a'], p: 'stripe' },
  { n: 'Зарядка', f: ['111'], c: ['#4a5a8a', '#8a9ad0', '#d0dcff'], p: 'dot' }, { n: 'Зарядка', f: ['1', '1', '1'], c: ['#4a5a8a', '#8a9ad0', '#d0dcff'], p: 'dot' },
  { n: 'Конспекты', f: ['11', '11'], c: ['#a8761e', '#f2c04a', '#ffeaa8'], p: 'line' }, { n: 'Свитер', f: ['111', '111'], c: ['#1f6a4a', '#3fae78', '#a0f0c8'], p: 'deer' }, { n: 'Свитер', f: ['11', '11', '11'], c: ['#1f6a4a', '#3fae78', '#a0f0c8'], p: 'deer' },
  { n: 'Коробка лукума', f: ['111', '111', '111'], c: ['#8a3a8a', '#d070d0', '#ffc0ff'], p: 'dot', big: 1 }, { n: 'Джинсы', f: ['111', '101'], c: ['#1c3f8a', '#3f78d0', '#9fc8ff'], p: 'line' },
  { n: 'Ботинок', f: ['10', '10', '11'], c: ['#5a3424', '#a86a40', '#e0a878'], p: 'dot' }, { n: 'Ботинок', f: ['01', '01', '11'], c: ['#5a3424', '#a86a40', '#e0a878'], p: 'dot' }, { n: 'Тапок', f: ['100', '111'], c: ['#6a34a8', '#a06ae8', '#dcc0ff'], p: 'heart' }, { n: 'Тапок', f: ['001', '111'], c: ['#6a34a8', '#a06ae8', '#dcc0ff'], p: 'heart' },
  { n: 'Футболка', f: ['111', '010'], c: ['#1a7a8a', '#3fc0d0', '#b0f4ff'], p: 'heart' }, { n: 'Футболка', f: ['010', '111'], c: ['#1a7a8a', '#3fc0d0', '#b0f4ff'], p: 'heart' }, { n: 'Фен', f: ['110', '011'], c: ['#a8501e', '#ff8a3a', '#ffd0a0'], p: 'stripe' }, { n: 'Фен', f: ['01', '11', '10'], c: ['#a8501e', '#ff8a3a', '#ffd0a0'], p: 'stripe' },
  { n: 'Зонтик', f: ['111', '100', '100'], c: ['#3a3f8a', '#6a70e0', '#c0c4ff'], p: 'stripe', big: 1 }, { n: 'Зонтик', f: ['001', '001', '111'], c: ['#3a3f8a', '#6a70e0', '#c0c4ff'], p: 'stripe', big: 1 }, { n: 'Помада', f: ['1'], c: ['#a81e4a', '#ff4a7a', '#ffb0c8'], p: 'heart' }
].map(o => ({ ...o, w: o.f[0].length, h: o.f.length, cells: o.f.flatMap((r, y) => [...r].map((v, x) => v === '1' ? [x, y] : null).filter(Boolean)) }));
const LEVELS = [
  { name: 'Первые вещи', text: 'Тащи вещи снизу в чемодан. Полный ряд или столбец упаковывается, и место снова свободно!', lines: 5, must: 0, pre: 0, big: 0 },
  { name: 'Важные вещи', text: 'Паспорт, билет, подарки… Закрой ряд с важной вещью, чтобы её упаковать.', lines: 4, must: 4, pre: 0, big: 0 },
  { name: 'Гора одежды', text: 'Вещи стали крупнее. Совсем не влезает — перетряхни чемодан, но это минус звезда.', lines: 11, must: 0, pre: 8, big: 1 },
  { name: 'Подарки для Нуркена', text: 'Подарки лежат в самых неудобных местах. Два ряда сразу — двойные очки!', lines: 8, must: 8, pre: 6, big: 1 },
  { name: 'Завтра самолёт', text: 'Последний рывок: чемодан должен закрыться! Алматы ждёт ♥', lines: 16, must: 8, pre: 10, big: 1 }
];
const hud = reactive({ hearts: 0, lines: 0, must: 0, score: 0, shakes: 2, msg: '' });
let grid = [], tray = [], drag = null, flash = [], done = false, used = 0, stuck = false, wob = 0, run = 0;
const fx = sparks();
const cfg = () => g.ui.endless ? { lines: Infinity, must: 0, pre: 0, big: 1 } : g.L();
const at = (x, y) => grid[y * N + x], fits = (o, gx, gy) => o.cells.every(([x, y]) => gx + x >= 0 && gy + y >= 0 && gx + x < N && gy + y < N && !at(gx + x, gy + y));
const spots = o => { const a = []; for (let y = 0; y <= N - o.h; y++) for (let x = 0; x <= N - o.w; x++) if (fits(o, x, y)) a.push([x, y]); return a; };
function deal() {
  const pool = THINGS.filter(o => cfg().big || !o.big); let k = 0; do { tray = [0, 1, 2].map(() => pick(pool)); } while (++k < 40 && !tray.every(o => spots(o).length)); // стараемся, чтобы влезали все три
  if (!tray.some(o => spots(o).length)) tray[0] = THINGS[THINGS.length - 1];
}
function reset() {
  S.clear(); fx.clear(); const L = cfg(); grid = Array(N * N).fill(null); drag = null; flash = []; done = false; used = 0; stuck = false; wob = 0; run = 0;
  Object.assign(hud, { lines: 0, must: 0, score: 0, shakes: g.ui.endless ? 1 : 2 });
  const free = grid.map((_, i) => i).sort(() => Math.random() - .5); free.splice(0, L.must).forEach((i, k) => { grid[i] = { must: k % 4 }; }); free.splice(0, L.pre).forEach(i => { grid[i] = { o: pick(THINGS) }; }); deal();
}
const g = useLevels(21, LEVELS, { reset });
const S = useGame(hud, 'case', { g, place, shake, spots, st: () => ({ grid, tray, done, stuck, used }) });
function place(i, gx, gy) {
  const o = tray[i]; if (!o || done || !fits(o, gx, gy)) return false;
  for (const [x, y] of o.cells) grid[(gy + y) * N + gx + x] = { o }; tray[i] = null; hud.score += o.cells.length; sfx('drop');
  const rows = [], cols = []; for (let k = 0; k < N; k++) { if ([...Array(N).keys()].every(q => at(q, k))) rows.push(k); if ([...Array(N).keys()].every(q => at(k, q))) cols.push(k); }
  const n = rows.length + cols.length;
  if (n) {
    const cl = new Set(); rows.forEach(y => { for (let x = 0; x < N; x++) cl.add(y * N + x); }); cols.forEach(x => { for (let y = 0; y < N; y++) cl.add(y * N + x); });
    for (const k of cl) { const q = grid[k], x = X0 + (k % N + .5) * C, y = Y0 + (Math.floor(k / N) + .5) * C; if (q.must !== undefined) { hud.must++; sfx('gold'); } flash.push({ q, x, y, t: .32 + (k % N) * .015 }); grid[k] = null; fx.pop(x, y, q.o ? q.o.c[1] : '#ffd25a', 3, 50); }
    run++; hud.lines += n; hud.score += n * n * 10 + (run > 1 ? run * 5 : 0); sfx('merge', Math.min(8, n * 2 + run)); S.say(n > 2 ? 'Всё утрамбовала!!' : n > 1 ? 'Сразу два ряда!' : run > 2 ? `Подряд ×${run}!` : `${o.n} — влезло!`, .9);
  } else run = 0;
  if (tray.every(v => !v)) deal();
  const L = cfg(); if (hud.lines >= L.lines && hud.must >= L.must) { done = true; sfx('open'); S.say('Чемодан закрылся!'); S.later(() => g.clear(used === 0 ? 3 : used === 1 ? 2 : 1), 1.3); return true; }
  check(); return true;
}
function check() {
  stuck = !tray.some(o => o && spots(o).length); if (!stuck) return;
  if (hud.shakes > 0) { S.say('Не влезает! Перетряхни чемодан', 2.5); sfx('wrong'); } else { done = true; sfx('wrong'); S.say('Больше не влезает…'); S.later(() => g.ui.endless ? g.over(hud.score) : g.fail(), 1.4); }
}
function shake() { if (hud.shakes <= 0 || done) return; hud.shakes--; used++; wob = .5; sfx('whoosh'); const a = grid.map((q, i) => q?.o ? i : -1).filter(i => i >= 0).sort(() => Math.random() - .5); a.slice(0, Math.ceil(a.length * .45)).forEach(i => { grid[i] = null; }); deal(); check(); if (!stuck) S.say('Стало просторнее!'); }

const target = () => { const o = tray[drag.i], gx = Math.round((drag.x - o.w * C / 2 - X0) / C), gy = Math.round((drag.y - 26 - o.h * C - Y0) / C + .5); return [gx, gy]; };
function down(p) { if (done || p.y < TY - 34) return; const i = clamp(Math.floor(p.x / 54), 0, 2); if (tray[i]) { drag = { i, ...p }; sfx('pop'); } }
function move(p) { if (drag) Object.assign(drag, p); }
function up() { if (!drag) return; const d = drag, [x, y] = target(); drag = null; if (!place(d.i, x, y) && y > -2 && y < N) sfx('turn'); }

// ---- рисование ----
let bg = null, A = null;
function make() {
  A = [sprite(['nnnnnnnn', 'nnyyyynn', 'nynnnnyn', 'nynyynyn', 'nynnnnyn', 'nnyyyynn', 'nnnnnnnn', 'nyyyyyyn', 'nnnnnnnn'], { n: '#2a3f8a', y: '#ffd25a' }), sprite(['wwwwwwwwwww', 'wbbbbwwkwkw', 'wwwwwwwkwkw', 'wrrwwwwkwkw', 'wbbbbwwkwkw', 'wwwwwwwwwww'], { w: '#ffffff', b: '#5a8ad8', k: '#3a3050', r: '#e0384f' }), sprite(['.yy...yy.', '..yy.yy..', 'rrrryrrrr', 'rrrryrrrr', 'yyyyyyyyy', 'rrrryrrrr', 'rrrryrrrr', 'rrrryrrrr'], { r: '#e0384f', y: '#ffd25a' }), sprite(['.pp...pp.', 'pPPp.pppp', 'ppppppppp', 'ppppppppp', '.ppppppp.', '..ppppp..', '...ppp...', '....p....'], { p: '#ff5a8a', P: '#ffd0e0' })];
  bg = gradient(W, H, ['#2a1f52', '#3a2a5e', '#4a3264', '#553a62'], x => {
    for (let y = 18; y < 206; y += 16) for (let i = y / 16 % 2 * 8; i < W; i += 16) { box(x, 'rgba(255,220,250,.05)', i, y, 3, 1); box(x, 'rgba(255,220,250,.05)', i + 1, y - 1, 1, 3); }
    // открытая крышка с кармашком, чемодан
    box(x, '#140e1c', 11, 19, 140, 34); box(x, '#8a3a4a', 12, 20, 138, 32); box(x, '#c85a64', 12, 20, 138, 2); box(x, '#e8c8b0', 17, 25, 128, 26); box(x, '#d3ac94', 17, 38, 128, 13); for (let i = 0; i < 128; i += 4) box(x, '#b88a74', 17 + i, 38, 2, 1);
    for (const [a, b, c] of [[28, 27, '#3f86e0'], [70, 28, '#ffd25a'], [116, 27, '#3fb070']]) { box(x, '#ffffff', a, b, 17, 9); box(x, c, a + 1, b + 1, 15, 7); box(x, '#ffffff', a + 4, b + 4, 9, 1); }
    box(x, '#140e1c', 9, 50, 144, 144); box(x, '#8a3a4a', 10, 51, 142, 142); box(x, '#c85a64', 10, 51, 142, 2); box(x, '#5e2434', 10, 189, 142, 4); for (const a of [10, 144]) for (const b of [51, 185]) box(x, '#f2c46b', a, b, 8, 8);
    box(x, '#140e1c', 15, 54, 132, 132); box(x, '#140e1c', 62, 192, 38, 9); box(x, '#c08a54', 64, 193, 34, 5); box(x, '#4a3264', 69, 193, 24, 3); for (const a of [30, 122]) { box(x, '#140e1c', a - 1, 188, 12, 9); box(x, '#f2c46b', a, 189, 10, 7); box(x, '#a8761e', a + 4, 191, 2, 3); }
    box(x, '#1a1024', 0, 207, W, 81); box(x, '#f0b0c0', 0, 208, W, 80); for (let y = 208; y < H; y += 10) for (let i = 0; i < W; i += 10) box(x, (i + y) / 10 % 2 < 1 ? '#e898b0' : '#f0b0c0', i, y, 10, 10); box(x, '#ffd8e0', 0, 208, W, 2); // плед
  });
}
function cell(ctx, q, x, y, s) {
  if (q.must !== undefined) { box(ctx, '#f8e6c0', x, y, s - 1, s - 1); box(ctx, '#fffaf0', x, y, s - 1, 2); box(ctx, '#c8a060', x, y + s - 3, s - 1, 2); if (A) put(ctx, A[q.must], x + s / 2 - .5, y + s / 2 - .5); return; }
  const [lo, mid, hi] = q.o.c, n = s - 1; box(ctx, mid, x, y, n, n); box(ctx, hi, x, y, n, s > 9 ? 2 : 1); box(ctx, lo, x, y + n - (s > 9 ? 2 : 1), n, s > 9 ? 2 : 1); if (s < 12) return;
  const p = q.o.p; if (p === 'stripe') { box(ctx, hi, x + 4, y + 2, 2, n - 4); box(ctx, hi, x + 9, y + 2, 2, n - 4); } else if (p === 'line') { box(ctx, lo, x + 3, y + 6, n - 6, 1); box(ctx, lo, x + 3, y + 9, n - 8, 1); } else if (p === 'dot') { for (const [a, b] of [[4, 5], [9, 5], [6, 9], [11, 9]]) box(ctx, hi, x + a, y + b, 2, 2); } else if (p === 'heart') { box(ctx, hi, x + 4, y + 5, 3, 3); box(ctx, hi, x + 8, y + 5, 3, 3); box(ctx, hi, x + 5, y + 7, 5, 2); box(ctx, hi, x + 7, y + 9, 1, 2); } else { box(ctx, '#ffffff', x + 3, y + 7, 9, 1); box(ctx, '#ffffff', x + 7, y + 3, 1, 9); box(ctx, '#ffffff', x + 5, y + 5, 5, 5); box(ctx, mid, x + 7, y + 7, 1, 1); }
}
const piece = (ctx, o, x, y, s) => { for (const [a, b] of o.cells) box(ctx, '#140e1c', x + a * s - 1, y + b * s - 1, s + 1, s + 1); for (const [a, b] of o.cells) cell(ctx, { o }, x + a * s, y + b * s, s); };
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') { S.tick(dt); fx.step(dt); wob = Math.max(0, wob - dt); for (const f of flash) f.t -= dt; flash = flash.filter(f => f.t > 0); }
  ctx.drawImage(bg, 0, 0); const wx = wob > 0 ? Math.round(Math.sin(wob * 50) * 3) : 0;
  for (let i = 0; i < N * N; i++) { const x = X0 + i % N * C + wx, y = Y0 + Math.floor(i / N) * C; box(ctx, (i + Math.floor(i / N)) % 2 ? '#3a2850' : '#33234a', x, y, C - 1, C - 1); if (grid[i]) cell(ctx, grid[i], x, y, C); }
  if (drag && tray[drag.i]) { const o = tray[drag.i], [gx, gy] = target(); if (fits(o, gx, gy)) { ctx.globalAlpha = .45; piece(ctx, o, X0 + gx * C, Y0 + gy * C, C); ctx.globalAlpha = 1; // подсветить ряды, которые закроются
    const has = (x, y) => at(x, y) || o.cells.some(([a, b]) => gx + a === x && gy + b === y); for (let k = 0; k < N; k++) { if ([...Array(N).keys()].every(q => has(q, k))) box(ctx, 'rgba(255,230,120,.35)', X0, Y0 + k * C, N * C, C); if ([...Array(N).keys()].every(q => has(k, q))) box(ctx, 'rgba(255,230,120,.35)', X0 + k * C, Y0, C, N * C); } } }
  for (const f of flash) { const s = Math.max(2, Math.round(C * f.t / .32)); box(ctx, '#ffffff', f.x - s / 2, f.y - s / 2, s, s); }
  tray.forEach((o, i) => { if (!o || drag?.i === i) return; const s = 9, no = !spots(o).length; ctx.globalAlpha = no ? .4 : 1; piece(ctx, o, SX[i] - o.w * s / 2, TY - o.h * s / 2 + Math.round(Math.sin(t * 2 + i) * 1), s); ctx.globalAlpha = 1; });
  if (drag && tray[drag.i]) { const o = tray[drag.i], x = drag.x - o.w * C / 2, y = drag.y - 18 - o.h * C; glow(ctx, drag.x, y + o.h * C / 2, 40, '#ffd98a', .25); piece(ctx, o, Math.round(x), Math.round(y), C); }
  fx.draw(ctx); if (g.ui.phase === 'play') strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Чемодан" date="9 января" three="ни разу не перетряхивать чемодан"
    endless-text="Бездонный чемодан! Несколько рядов сразу и ряды подряд дают больше очков."
    clear-text="Молния застегнулась с первого раза. Почти." fail-text="Чемодан не закрывается… Соберём заново?"
    done-text="Чемодан собран. Осталось только долететь. Дверка 9 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <button class="tool" style="left: 50%; transform: translateX(-50%); bottom: 1.5%; padding: 2% 3%; white-space: nowrap" :disabled="!hud.shakes" @click="shake">перетряхнуть ({{ hud.shakes }})</button>
    <template #ct><template v-if="g.ui.endless">очки <b>{{ hud.score }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.score) }}</template><template v-else><template v-if="g.L().must">важное <b>{{ Math.min(hud.must, g.L().must) }}/{{ g.L().must }}</b> · </template>ряды <b>{{ Math.min(hud.lines, g.L().lines) }}/{{ g.L().lines }}</b></template></template>
  </GameShell>
</template>
