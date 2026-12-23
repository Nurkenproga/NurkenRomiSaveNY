<script setup>
// День 19 · «Снежный ком»: Рома катит ком туда, куда показывает палец. Что меньше кома — прилипает, и он растёт;
// что больше — не поддаётся, об него ком отскакивает. Дорасти до нужного размера, пока не кончилось время.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, sparks, useGame, strip } from './shared/kit.js';
import { glow, makeSnow, drawSnow, bayer } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
// вещь: s — какого размера ком её возьмёт, up — на сколько прибавит (по площади)
const KIND = {
  cone: { s: 3, up: 9, col: '#8a5a34', say: 'шишка' }, tang: { s: 4, up: 12, col: '#ff8a2a', say: 'мандарин' }, mitt: { s: 6, up: 20, col: '#e0384f', say: 'варежка' },
  gift: { s: 9, up: 40, col: '#7a4ae0', say: 'подарок' }, sled: { s: 12, up: 62, col: '#c8752e', say: 'санки' }, bench: { s: 16, up: 95, col: '#a87850', say: 'лавочка' },
  man: { s: 20, up: 130, col: '#ffffff', say: 'снеговик' }, tree: { s: 25, up: 190, col: '#2f8a5c', say: 'ёлка' }, car: { s: 31, up: 270, col: '#3f86e0', say: 'машина' }, kiosk: { s: 38, up: 380, col: '#ffd25a', say: 'киоск с симитами' }
};
const LEVELS = [
  { name: 'Шишки и варежки', text: 'Веди пальцем — Рома катит ком. Мелочь прилипает, и ком растёт!', goal: 13, time: 30, size: 300, set: { cone: 22, tang: 16, mitt: 12, gift: 6, bench: 3, tree: 4 } },
  { name: 'Подарки', text: 'Что больше кома — не поддаётся. Подрасти и возвращайся!', goal: 18, time: 40, size: 350, set: { cone: 24, tang: 18, mitt: 14, gift: 12, sled: 8, bench: 5, man: 3, tree: 5 } },
  { name: 'Лавочки', text: 'Ком уже большой: лавочки и снеговики — тоже твои.', goal: 24, time: 48, size: 400, set: { cone: 26, tang: 18, mitt: 16, gift: 14, sled: 10, bench: 10, man: 7, tree: 6, car: 3 } },
  { name: 'Ёлки', text: 'Осторожно, ёлки стоят крепко… пока ты маленькая.', goal: 31, time: 70, size: 460, set: { cone: 28, tang: 20, mitt: 18, gift: 16, sled: 14, bench: 12, man: 12, tree: 14, car: 5, kiosk: 2 } },
  { name: 'Полгорода', text: 'Машины, киоски — всё прилипнет! Самый большой ком в Стамбуле ♥', goal: 40, time: 90, size: 520, set: { cone: 30, tang: 22, mitt: 20, gift: 18, sled: 16, bench: 14, man: 14, tree: 18, car: 14, kiosk: 5 } }
];
const hud = reactive({ hearts: 0, r: 5, t: 0, n: 0, msg: '' });
let ball, objs = [], stuck = [], aim = null, cam = { x: 0, y: 0 }, done = false, seen = {}, tail = [];
const fx = sparks();
function reset() {
  S.clear(); fx.clear(); const L = g.L(), Z = L.size; ball = { x: Z / 2, y: Z / 2, r: 5, vx: 0, vy: 0, dx: 0, dy: 1, roll: 0, bump: 0 }; objs = []; stuck = []; aim = null; done = false; seen = {}; tail = [];
  for (const k of Object.keys(L.set).reverse()) for (let i = 0; i < L.set[k]; i++) { let x, y, q = 0; const s = KIND[k].s; do { x = rnd(18, Z - 18); y = rnd(26, Z - 12); } while (++q < 60 && (Math.hypot(x - Z / 2, y - Z / 2) < s * 1.4 + 24 || objs.some(o => Math.hypot(o.x - x, o.y - y) < (KIND[o.k].s + s) * .8 + 11))); objs.push({ k, x, y, f: Math.random() < .5 }); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; objs.push({ k: i % 3 ? 'cone' : 'tang', x: Z / 2 + Math.cos(a) * rnd(22, 46), y: Z / 2 + Math.sin(a) * rnd(22, 46) }); }
  Object.assign(hud, { r: 5, t: L.time, n: 0 }); cam = { x: ball.x - W / 2, y: ball.y - 150 };
}
const g = useLevels(19, LEVELS, { reset });
const S = useGame(hud, 'roll', { g, steer: a => { aim = a; }, KIND, st: () => ({ ball, objs, cam, done }) });
function update(dt) {
  S.tick(dt); fx.step(dt); const L = g.L(), b = ball;
  if (done) return;
  hud.t = Math.max(0, hud.t - dt); b.bump = Math.max(0, b.bump - dt);
  const dx = aim ? aim.x - (b.x - cam.x) : 0, dy = aim ? aim.y - (b.y - cam.y) : 0, d = Math.hypot(dx, dy), v = aim && d > 4 ? Math.min(1, d / 30) * (84 + b.r * .9) : 0;
  const k = Math.min(1, dt * (b.bump ? 1.5 : 7)); b.vx += ((v ? dx / d * v : 0) - b.vx) * k; b.vy += ((v ? dy / d * v : 0) - b.vy) * k;
  b.x += b.vx * dt; b.y += b.vy * dt; const sp = Math.hypot(b.vx, b.vy); if (sp > 6) { b.dx = b.vx / sp; b.dy = b.vy / sp; } b.roll += sp * dt / Math.max(4, b.r);
  b.x = clamp(b.x, b.r + 4, L.size - b.r - 4); b.y = clamp(b.y, b.r + 14, L.size - b.r - 4);
  if (sp > 8) { tail.push({ x: b.x, y: b.y + b.r * .7, w: b.r * 1.5 }); if (tail.length > 150) tail.shift(); }
  for (const o of objs) {
    const K = KIND[o.k], q = Math.hypot(o.x - b.x, o.y - b.y); if (q > b.r + K.s * .45) continue;
    if (K.s <= b.r) { o.off = true; hud.n++; b.r = Math.sqrt(b.r * b.r + K.up * .42); hud.r = b.r; sfx(K.s > 15 ? 'thud' : 'pop'); if (K.s > 11) sfx('star', K.s / 5); fx.pop(o.x, o.y, [K.col, '#ffffff'], 6 + K.s / 3); stuck.push({ a: rnd(0, 6.28), z: rnd(.15, .85), c: K.col, s: clamp(K.s / 4, 2, 7) }); if (stuck.length > 46) stuck.shift(); if (!seen[o.k]) { seen[o.k] = 1; if (K.s > 5) S.say(`+ ${K.say}!`, .8); } }
    else { const nx = (b.x - o.x) / (q || 1), ny = (b.y - o.y) / (q || 1); b.x = o.x + nx * (b.r + K.s * .45 + .5); b.y = o.y + ny * (b.r + K.s * .45 + .5); if (sp > 30 && !b.bump) { b.vx = nx * 55; b.vy = ny * 55; b.bump = .25; sfx('hit'); fx.pop(b.x - nx * b.r, b.y - ny * b.r, '#ffffff', 8); S.say(`${K.say[0].toUpperCase() + K.say.slice(1)} пока больше`, .8); } }
  }
  objs = objs.filter(o => !o.off);
  cam.x += (clamp(b.x - W / 2, -8, L.size - W + 8) - cam.x) * Math.min(1, dt * 6); cam.y += (clamp(b.y - 150, -24, L.size - H + 10) - cam.y) * Math.min(1, dt * 6);
  if (b.r >= L.goal) { done = true; sfx('open'); S.say('Вот это ком!'); fx.pop(b.x, b.y, ['#ffffff', '#ffd25a', '#ff5a8a'], 30, 90); const q = hud.t / L.time; S.later(() => g.clear(q >= .3 ? 3 : q >= .12 ? 2 : 1), 1.4); }
  else if (hud.t <= 0) { done = true; S.say('Время вышло!'); S.later(() => g.fail(), 1); }
}

// ---- рисование ----
let A = null, tile = null;
function make() {
  const cv = canvas;
  A = {
    cone: sprite(['..b..', '.bdb.', 'bdbdb', 'dbdbd', '.bdb.', '..b..'], { b: '#a8703e', d: '#6a3e24' }), tang: sprite(['..gg.', '.ooo.', 'oOooo', 'ooooo', '.ooo.'], { o: '#ff8a2a', O: '#ffd0a0', g: '#4fae6a' }),
    mitt: sprite(['.rrrr...', 'rrrrrr..', 'rrwrrr..', 'rwwwrrrr', 'rrwrrrrr', 'rrrrrrr.', '.wwwww..', '.wwwww..'], { r: '#e0384f', w: '#ffffff' }),
    gift: sprite(['...yy..yy...', '....yyyy....', 'ppppyyyypppp', 'ppppyyyypppp', 'dddddyyddddd', '.pppyyyyppp.', '.pppyyyyppp.', '.pppyyyyppp.', '.pppyyyyppp.', '.dddyyyyddd.'], { p: '#8a5ae8', d: '#5a34a8', y: '#ffd25a' }),
    sled: sprite(['..............r.', '.............r..', 'oooooooooooooo..', 'oyyoyyoyyoyyoo..', '.d...d...d..d...', '.d...d...d..d...', 'rrrrrrrrrrrrrrr.'], { r: '#e0384f', o: '#c8752e', y: '#f0b868', d: '#6a3e24' }),
    bench: cv(26, 20, x => { for (const y of [1, 5, 11]) { box(x, '#140e1c', 0, y - 1, 26, 5); box(x, '#b87a48', 1, y, 24, 3); box(x, y > 10 || y < 2 ? '#ffffff' : '#d9a066', 1, y, 24, 1); } for (const a of [3, 20]) { box(x, '#140e1c', a - 1, 14, 4, 6); box(x, '#4a3a70', a, 14, 2, 5); } }),
    man: cv(27, 40, x => { const o = (a, b, r) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const q = Math.hypot(i, j); if (q <= r + 1) box(x, q > r ? '#140e1c' : i + j > r * .8 ? '#c3d0f2' : '#ffffff', a + i, b + j, 1, 1); } }; o(13, 28, 10); o(13, 13, 7); box(x, '#140e1c', 7, 0, 13, 8); box(x, '#3a3f6a', 9, 1, 9, 5); box(x, '#e0384f', 9, 5, 9, 1); box(x, '#3a3f6a', 6, 6, 15, 2); box(x, '#140e1c', 10, 11, 2, 2); box(x, '#140e1c', 15, 11, 2, 2); box(x, '#ff8a2a', 13, 13, 5, 2); box(x, '#e0384f', 7, 18, 13, 3); for (const y of [24, 29]) box(x, '#140e1c', 13, y, 2, 2); }),
    tree: cv(39, 52, x => { box(x, '#140e1c', 16, 42, 7, 10); box(x, '#5a3424', 17, 42, 5, 9); for (const [y, w, h] of [[1, 9, 15], [12, 14, 16], [25, 18, 18]]) for (let j = 0; j < h; j++) { const q = Math.round(w * (j + 1) / h); box(x, '#140e1c', 18 - q, y + j, q * 2 + 3, 1); box(x, '#1f6a4a', 19 - q, y + j, q * 2 + 1, 1); box(x, '#2f8a5c', 19 - q, y + j, q, 1); if (j < 6) for (let i = -q; i <= q; i++) if (j < 4 || (i & 3) < 2) box(x, i > q / 2 ? '#c9d8f8' : '#ffffff', 19 + i, y + j, 1, 1); } }),
    car: cv(54, 32, x => { box(x, '#140e1c', 10, 0, 32, 16); box(x, '#3f86e0', 11, 1, 30, 14); box(x, '#ffffff', 11, 0, 30, 3); box(x, '#bfe4ff', 14, 5, 11, 8); box(x, '#8fc4f0', 28, 5, 11, 8); box(x, '#140e1c', 0, 12, 54, 15); box(x, '#3f86e0', 1, 13, 52, 12); box(x, '#7ab4ff', 1, 13, 52, 2); box(x, '#2a5aa8', 1, 21, 52, 4); box(x, '#ffe95a', 50, 15, 3, 4); box(x, '#ff5a6a', 1, 15, 3, 4); for (const a of [8, 36]) { box(x, '#140e1c', a, 20, 11, 11); box(x, '#4a4a6a', a + 2, 22, 7, 7); box(x, '#c3cef0', a + 4, 24, 3, 3); } }),
    kiosk: cv(58, 60, x => { box(x, '#140e1c', 3, 14, 52, 46); box(x, '#b87a48', 4, 15, 50, 44); box(x, '#ffe0a0', 9, 24, 40, 17); box(x, '#140e1c', 9, 24, 40, 1); for (let i = 0; i < 4; i++) { box(x, '#c8752e', 12 + i * 10, 30, 7, 7); box(x, '#ffe0a0', 14 + i * 10, 32, 3, 3); } box(x, '#8a5430', 4, 43, 50, 16); box(x, '#d9a066', 4, 42, 50, 3); for (let i = 0; i < 58; i++) box(x, Math.floor(i / 6) % 2 ? '#ffffff' : '#e0384f', i, 10, 1, 10 + (Math.floor(i / 6) % 2)); box(x, '#ffffff', 0, 5, 58, 6); box(x, '#140e1c', 0, 4, 58, 1); })
  };
  tile = canvas(128, 128, x => { for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) box(x, bayer(i, j) < .12 ? '#d3dffa' : '#e2eafc', i, j, 1, 1); for (let i = 0; i < 60; i++) box(x, i % 2 ? '#f6f9ff' : '#c6d4f6', i * 47 % 124, i * 31 % 128, 2 + i % 3, 1); for (const [a, b] of [[20, 30], [90, 84]]) for (let i = 0; i < 4; i++) box(x, '#b4c6f0', a + i * 5, b + (i % 2) * 3, 2, 1); });
}
const snow = makeSnow(40, W, H, 19);
function draw(ctx, t, dt) {
  if (!A) make();
  if (g.ui.phase === 'play') update(dt);
  const cx = Math.round(cam.x), cy = Math.round(cam.y), m = (a, b) => ((a % b) + b) % b;
  for (let y = -m(cy, 128); y < H; y += 128) for (let x = -m(cx, 128); x < W; x += 128) ctx.drawImage(tile, x, y);
  if (ball) {
    const Z = g.L().size, b = ball;
    for (const p of tail) box(ctx, '#c9d6f7', p.x - p.w / 2 - cx, p.y - cy - 1, p.w, 4);
    // забор и огоньки по краю парка
    for (let i = -4; i < Z + 8; i += 9) { const x = i - cx; if (x > -10 && x < W + 4) for (const y of [6 - cy, Z + 2 - cy]) { box(ctx, '#5a3a5a', x, y - 8, 4, 12); box(ctx, '#ffffff', x, y - 9, 4, 2); box(ctx, '#7a4e6a', x, y - 4, 9, 2); } const y = i - cy; if (y > -10 && y < H + 4) for (const q of [-4 - cx, Z + 1 - cx]) { box(ctx, '#5a3a5a', q, y - 8, 4, 12); box(ctx, '#ffffff', q, y - 9, 4, 2); } }
    const list = objs.filter(o => o.x - cx > -40 && o.x - cx < W + 40 && o.y - cy > -30 && o.y - cy < H + 60).map(o => { const c = A[o.k], K = KIND[o.k]; return { y: o.y + K.s * .4, f: () => { const x = o.x - cx, y = o.y - cy; ctx.globalAlpha = .16; box(ctx, '#1a2a6a', x - c.width / 2 + 1, y + K.s * .4 - 1, c.width, 3); ctx.globalAlpha = 1; put(ctx, c, x, y + K.s * .4 + 1 - c.height / 2, { flip: o.f }); if (K.s <= b.r && K.s > 5 && Math.sin(t * 5 + o.x) > .5) box(ctx, '#ffd25a', x - 1, y + K.s * .4 - c.height - 3, 3, 3); } }; });
    list.push({ y: b.y + b.r * .9, f: () => {
      const x = b.x - cx, y = b.y - cy, r = Math.round(b.r); ctx.globalAlpha = .2; for (let j = -3; j <= 3; j++) { const w = r * Math.sqrt(1 - j * j / 12); box(ctx, '#1a2a6a', x - w, y + r + j, w * 2, 1); } ctx.globalAlpha = 1;
      for (let j = -r - 1; j <= r + 1; j++) { const w = Math.round(Math.sqrt(Math.max(0, (r + 1) ** 2 - j * j))), q = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); box(ctx, '#5a6aa8', x - w, y + j, w * 2 + 1, 1); if (Math.abs(j) <= r) { box(ctx, '#ffffff', x - q, y + j, q * 2 + 1, 1); const sh = Math.round(clamp((j + r * .5) / r, .12, 1) * q); box(ctx, '#c9d6f7', x + q - sh * .8, y + j, sh * .8 + 1, 1); } }
      for (const s of stuck) { const a = s.a + b.roll, z = Math.cos(a); if (z < -.1) continue; const u = Math.sin(a) * r * .85, w = (s.z * 2 - 1) * r * .75, nx = b.dx, ny = b.dy, sx = x + nx * u - ny * w, yy = y + ny * u + nx * w; if (Math.hypot(sx - x, yy - y) > r - s.s / 2) continue; box(ctx, '#5a4a6a', sx - s.s / 2 - .5, yy - s.s / 2 - .5, s.s + 1, s.s + 1); box(ctx, s.c, sx - s.s / 2, yy - s.s / 2, s.s, s.s); }
    } });
    const rx = b.x - b.dx * (b.r + 9), ry = b.y - b.dy * (b.r + 5) + 13, mov = Math.hypot(b.vx, b.vy) > 12;
    list.push({ y: ry, f: () => drawHero(ctx, 'roma', done ? 'down' : Math.abs(b.dx) > Math.abs(b.dy) ? (b.dx < 0 ? 'left' : 'right') : b.dy < 0 ? 'up' : 'down', mov && !done ? [0, 1, 2, 1][Math.floor(t * 8) % 4] : 1, rx - cx, ry - cy) });
    list.sort((p, q) => p.y - q.y).forEach(o => o.f());
    if (aim && !done && g.ui.phase === 'play') glow(ctx, aim.x, aim.y, 12, '#ffd25a', .35);
    fx.draw(ctx, cx, cy);
  }
  drawSnow(ctx, snow, dt, W, H, .7);
  if (g.ui.phase === 'play') { strip(ctx); const k = (ball.r - 5) / (g.L().goal - 5); box(ctx, '#0a0820', 6, 17, 150, 6); box(ctx, '#7ad8ff', 7, 18, Math.min(1, k) * 148, 4); box(ctx, '#ffffff', 7, 18, Math.min(1, k) * 148, 1); }
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Снежный ком" date="7 января" three="успеть, пока осталась треть времени"
    :clear-text="`В коме застряло вещей: ${hud.n}. Хозяева пока не в курсе.`" fail-text="Ком подтаял… Покатим ещё?"
    done-text="Такой ком видно даже из Алматы. Дверка 7 января пройдена."
    @down="p => aim = p" @move="p => aim = p" @up="aim = null" @win="emit('win')" @exit="emit('exit')">
    <template #ct>размер {{ Math.floor(hud.r) }}/{{ g.L().goal }} · <b>{{ Math.ceil(hud.t) }}с</b></template>
  </GameShell>
</template>
