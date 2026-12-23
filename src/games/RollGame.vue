<script setup>
// День 19 · «Снежный ком»: Рома катит ком туда, куда показывает палец. Что меньше кома — прилипает, и он растёт;
// что больше — не поддаётся, об него ком отскакивает. Дорасти до нужного размера, пока не кончилось время.
// Ком — настоящая сфера: собранное (stuck) и крапинки снега (dots) — точки на ней, вращаются по ходу качения (spin).
// Котики не прилипают, а едут сверху (riders); на последних уровнях в ком попадает и сам Нуркен.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, sparks, useGame, strip } from './shared/kit.js';
import { makeSnow, drawSnow, bayer, mulberry } from '../pixel/util.js';
import { light, garland, catWalk, catSit, BULB } from './shared/decor.js';
import { drawHero, SHEETS } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
// вещь: s — какого размера ком её возьмёт, up — на сколько прибавит (по площади)
const KIND = {
  cone: { s: 3, up: 9, col: '#8a5a34', say: 'шишка' }, tang: { s: 4, up: 12, col: '#ff8a2a', say: 'мандарин' }, mitt: { s: 6, up: 20, col: '#e0384f', say: 'варежка' },
  gift: { s: 9, up: 40, col: '#7a4ae0', say: 'подарок' }, sled: { s: 12, up: 62, col: '#c8752e', say: 'санки' }, bench: { s: 16, up: 95, col: '#a87850', say: 'лавочка' },
  man: { s: 20, up: 130, col: '#ffffff', say: 'снеговик' }, tree: { s: 25, up: 190, col: '#2f8a5c', say: 'ёлка' }, car: { s: 31, up: 270, col: '#3f86e0', say: 'машина' }, kiosk: { s: 38, up: 380, col: '#ffd25a', say: 'киоск с симитами' },
  cat: { s: 8, up: 14, col: '#f2a65a', say: 'котик' }, nur: { s: 23, up: 120, col: '#2a2a3a', say: 'Нуркен' }
};
const LEVELS = [
  { name: 'Шишки и варежки', text: 'Веди пальцем — Рома катит ком. Мелочь прилипает, и ком растёт!', goal: 13, time: 25, size: 300, set: { cone: 22, tang: 16, mitt: 12, gift: 6, cat: 2, bench: 3, tree: 4 } },
  { name: 'Подарки', text: 'Что больше кома — не поддаётся. Подрасти и возвращайся!', goal: 18, time: 32, size: 350, set: { cone: 24, tang: 18, mitt: 14, gift: 12, cat: 3, sled: 8, bench: 5, man: 3, tree: 5 } },
  { name: 'Лавочки', text: 'Ком уже большой: лавочки и снеговики — тоже твои.', goal: 24, time: 38, size: 400, set: { cone: 26, tang: 18, mitt: 16, gift: 14, cat: 3, sled: 10, bench: 10, man: 7, tree: 6, car: 3 } },
  { name: 'Ёлки', text: 'Осторожно, ёлки стоят крепко… пока ты маленькая.', goal: 31, time: 54, size: 460, set: { cone: 28, tang: 20, mitt: 18, gift: 16, cat: 3, sled: 14, bench: 12, man: 12, nur: 1, tree: 14, car: 5, kiosk: 2 } },
  { name: 'Полгорода', text: 'Машины, киоски — всё прилипнет! Самый большой ком в Стамбуле ♥', goal: 40, time: 68, size: 520, set: { cone: 30, tang: 22, mitt: 20, gift: 18, cat: 4, sled: 16, bench: 14, man: 14, nur: 1, tree: 18, car: 14, kiosk: 5 } }
];
const hud = reactive({ hearts: 0, r: 5, t: 0, n: 0, msg: '' });
let ball, objs = [], stuck = [], aim = null, cam = { x: 0, y: 0 }, done = false, seen = {}, tail = [], dots = [], riders = [], puffs = [], shake = 0, world = null, tickT = 0;
const fx = sparks();
function reset() {
  S.clear(); fx.clear(); const L = g.L(), Z = L.size; ball = { x: Z / 2, y: Z / 2, r: 5, vx: 0, vy: 0, dx: 0, dy: 1, roll: 0, bump: 0, pop: 0 }; objs = []; stuck = []; aim = null; done = false; seen = {}; tail = []; riders = []; puffs = []; shake = tickT = 0; world = null;
  dots = Array.from({ length: 64 }, () => { const z = rnd(-1, 1), a = rnd(0, 6.283), q = Math.sqrt(1 - z * z); return { v: [Math.cos(a) * q, Math.sin(a) * q, z], w: Math.random() < .3 ? 3 : 2 }; });
  for (const k of Object.keys(L.set).reverse()) for (let i = 0; i < L.set[k]; i++) { let x, y, q = 0; const s = KIND[k].s; do { x = rnd(18, Z - 18); y = rnd(26, Z - 12); } while (++q < 60 && (Math.hypot(x - Z / 2, y - Z / 2) < s * 1.4 + 24 || objs.some(o => Math.hypot(o.x - x, o.y - y) < (KIND[o.k].s + s) * .8 + 11))); objs.push({ k, x, y, f: Math.random() < .5, w: rnd(0, 6), fur: i, vx: 0, vy: 0 }); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; objs.push({ k: i % 3 ? 'cone' : 'tang', x: Z / 2 + Math.cos(a) * rnd(22, 46), y: Z / 2 + Math.sin(a) * rnd(22, 46) }); }
  Object.assign(hud, { r: 5, t: L.time, n: 0 }); cam = { x: ball.x - W / 2, y: ball.y - 150 };
}
const g = useLevels(19, LEVELS, { reset });
const S = useGame(hud, 'roll', { g, tick: update, dbg: () => ({ stuck, riders }), steer: a => { aim = a; }, KIND, st: () => ({ ball, objs, cam, done }) });
// сфера: повернуть точку по ходу движения d на угол a
function spin(v, dx, dy, a) { const p = v[0] * dx + v[1] * dy, q = p * Math.cos(a) + v[2] * Math.sin(a), z = -p * Math.sin(a) + v[2] * Math.cos(a); v[0] += dx * (q - p); v[1] += dy * (q - p); v[2] = z; }
const puff = (x, y, n, v = 26) => { for (let i = 0; i < n && puffs.length < 90; i++) puffs.push({ x, y, vx: rnd(-v, v), vy: rnd(-v, v * .3), t: rnd(.3, .6), s: rnd(2, 4) }); };
const CRY = ['Ха, это ты называешь комом?', 'У нас сугробы выше!', 'Не догонишь!'];
// котики гуляют, а от большого кома удирают; Нуркен прохаживается и подначивает
function live(dt) {
  const b = ball, Z = g.L().size;
  for (const o of objs) {
    if (o.k !== 'cat' && o.k !== 'nur') continue; const q = Math.hypot(o.x - b.x, o.y - b.y), run = b.r >= KIND[o.k].s && q < b.r + 46; o.w -= dt;
    if (run) { const v = o.k === 'cat' ? 38 : 30; o.vx = (o.x - b.x) / q * v; o.vy = (o.y - b.y) / q * v; o.w = .5; if (!o.yell && o.k === 'nur') { o.yell = 1; S.say('Нуркен: Ой. Рома, тормози!', 1.4); } }
    else if (o.w <= 0) { const a = rnd(0, 6.28), go = Math.random() < .6; o.vx = go ? Math.cos(a) * 14 : 0; o.vy = go ? Math.sin(a) * 10 : 0; o.w = rnd(1, 3); if (o.k === 'nur' && q < 90 && b.r < 23) S.say('Нуркен: ' + CRY[Math.floor(rnd(0, 3))], 1.6); }
    const x = clamp(o.x + o.vx * dt, 16, Z - 16), y = clamp(o.y + o.vy * dt, 24, Z - 10); if (!objs.some(e => e !== o && Math.hypot(e.x - x, e.y - y) < (KIND[e.k].s + 8) * .55 && Math.hypot(e.x - x, e.y - y) < Math.hypot(e.x - o.x, e.y - o.y))) { o.x = x; o.y = y; } else o.w = Math.min(o.w, .1);
    if (Math.abs(o.vx) > 2) o.f = o.vx > 0;
  }
}
function update(dt) {
  S.tick(dt); fx.step(dt); const L = g.L(), b = ball; shake = Math.max(0, shake - dt); b.pop = Math.max(0, b.pop - dt);
  for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; } puffs = puffs.filter(p => p.t > 0); for (const q of riders) q.t += dt;
  if (done) return; live(dt);
  hud.t = Math.max(0, hud.t - dt); b.bump = Math.max(0, b.bump - dt);
  const dx = aim ? aim.x - (b.x - cam.x) : 0, dy = aim ? aim.y - (b.y - cam.y) : 0, d = Math.hypot(dx, dy), v = aim && d > 4 ? Math.min(1, d / 30) * (84 + b.r * .9) : 0;
  const k = Math.min(1, dt * (b.bump ? 1.5 : 7)); b.vx += ((v ? dx / d * v : 0) - b.vx) * k; b.vy += ((v ? dy / d * v : 0) - b.vy) * k;
  b.x += b.vx * dt; b.y += b.vy * dt; const sp = Math.hypot(b.vx, b.vy); if (sp > 6) { b.dx = b.vx / sp; b.dy = b.vy / sp; } const turn = sp * dt / Math.max(5, b.r); b.roll += turn; if (turn) { for (const q of dots) spin(q.v, b.dx, b.dy, turn); for (const q of stuck) { spin(q.v, b.dx, b.dy, turn); spin(q.u, b.dx, b.dy, turn); } }
  if (sp > 26 && Math.random() < dt * (8 + b.r * .5)) puff(b.x - b.dx * b.r * .4 + rnd(-b.r, b.r) * .6, b.y + b.r * .8, 1, 14);
  if (hud.t < 6 && (tickT -= dt) <= 0) { tickT = 1; sfx('tick', 5); }
  b.x = clamp(b.x, b.r + 4, L.size - b.r - 4); b.y = clamp(b.y, b.r + 14, L.size - b.r - 4);
  if (sp > 8) { const e = tail[tail.length - 1]; if (!e || Math.hypot(e.x - b.x, e.y - b.y - b.r * .7) > 2.5) tail.push({ x: b.x, y: b.y + b.r * .7, w: b.r * 1.5 }); if (tail.length > 130) tail.shift(); }
  for (const o of objs) {
    const K = KIND[o.k], q = Math.hypot(o.x - b.x, o.y - b.y); if (q > b.r + K.s * .45) continue;
    if (K.s <= b.r) { o.off = true; hud.n++; b.r = Math.sqrt(b.r * b.r + K.up * .42); hud.r = b.r; sfx(K.s > 15 ? 'thud' : 'pop'); if (K.s > 11) sfx('star', K.s / 5); fx.pop(o.x, o.y, [K.col, '#ffffff'], 6 + K.s / 3); b.pop = .28; if (K.s > 15) { shake = .18; puff(o.x, o.y + K.s * .4, 10, 50); }
      if (o.k === 'cat') { sfx('meow'); if (riders.length < 4) riders.push({ fur: o.fur, t: 0, f: o.f }); }
      else { const n = Math.hypot(o.x - b.x, o.y - b.y, b.r * .35) || 1, v = [(o.x - b.x) / n, (o.y - b.y) / n, b.r * .35 / n]; stuck.push({ k: o.k, v, u: [0, -.9, .4], m: K.s }); if (stuck.length > 60) stuck.splice(stuck.findIndex(q => q.k !== 'nur'), 1); }
      if (o.k === 'nur') { seen.nur = 1; S.say('Нуркен: Эй! А меня-то за что?!', 2.2); sfx('gold'); }
      if (!seen[o.k]) { seen[o.k] = 1; if (K.s > 5) S.say(`+ ${K.say}!`, .8); } }
    else { const nx = (b.x - o.x) / (q || 1), ny = (b.y - o.y) / (q || 1); b.x = o.x + nx * (b.r + K.s * .45 + .5); b.y = o.y + ny * (b.r + K.s * .45 + .5); if (sp > 30 && !b.bump) { b.vx = nx * 55; b.vy = ny * 55; b.bump = .25; shake = .15; puff(b.x - nx * b.r, b.y - ny * b.r, 8, 40); if (o.k !== 'cat') o.hit = .4; sfx('hit'); fx.pop(b.x - nx * b.r, b.y - ny * b.r, '#ffffff', 8); S.say(o.k === 'nur' ? 'Нуркен: И это всё?' : `${K.say[0].toUpperCase() + K.say.slice(1)} пока больше`, .8); } }
  }
  for (const o of objs) if (o.hit > 0) o.hit -= dt;
  objs = objs.filter(o => !o.off);
  cam.x += (clamp(b.x - W / 2, -8, L.size - W + 8) - cam.x) * Math.min(1, dt * 6); cam.y += (clamp(b.y - 150, -24, L.size - H + 10) - cam.y) * Math.min(1, dt * 6);
  if (b.r >= L.goal) { done = true; sfx('open'); S.say('Вот это ком!'); for (let e = 1; e < 4; e++) S.later(() => fx.pop(b.x + rnd(-50, 50), b.y - rnd(20, 70), ['#ffffff', '#ffd25a', '#ff5a8a', '#7ad8ff'], 22, 80), e * .25); fx.pop(b.x, b.y, ['#ffffff', '#ffd25a', '#ff5a8a'], 30, 90); const q = hud.t / L.time; S.later(() => g.clear(q >= .3 ? 3 : q >= .12 ? 2 : 1), 1.4); }
  else if (hud.t <= 0) { done = true; S.say('Время вышло!'); S.later(() => g.fail(), 1); }
}

// ---- рисование ----
let A = null;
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
  // фигурка Нуркена для кома — из готового листа
  A.nurIm = () => A._n ||= SHEETS.nurken.img.complete ? canvas(30, 46, x => drawHero(x, 'nurken', 'down', 1, 15, 45)) : null;
}
const M = 46; // сколько рисуем за забором
// вечерний парк: снег, дорожки, пруд, лес за забором — одной картинкой
function park(Z, n) {
  const S0 = Z + M * 2, R = mulberry(190 + n), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), C = ['#8496de', '#98a9ea', '#abbbf3', '#becbfa'].map(rgb), P = ['#6f6aa8', '#827cba', '#958fca'].map(rgb), I = ['#4f8fd6', '#6cb0ec', '#a4dcff'].map(rgb), px = Z * (n % 2 ? .27 : .73), py = Z * .27, a = Z * .12, b = Z * .085;
  return canvas(S0, S0, x => {
    const d = x.createImageData(S0, S0);
    for (let j = 0; j < S0; j++) for (let i = 0; i < S0; i++) {
      const u = i - M, v = j - M, by = bayer(i, j), h1 = Math.abs(v - Z * .56 - Math.sin(u / 46) * 20), h2 = Math.abs(u - Z * .46 - Math.sin(v / 52 + 1) * 24), e = Math.hypot((u - px) / a, (v - py) / b) + Math.sin(Math.atan2(v - py, u - px) * 3) * .06, path = Math.min(h1, h2); let c;
      if (e < 1) c = I[e > .93 ? 2 : (u + v * 2 & 63) < 5 && by > .3 ? 2 : Math.sin(u / 13 + v / 7) + by > .9 ? 1 : 0]; else if (e < 1.12) c = [255, 255, 255];
      else if (path < 13) { const row = Math.floor(v / 5), br = v % 5 === 0 || (u + (row & 1) * 5) % 10 === 0; c = path > 11 ? C[3] : br ? P[0] : P[(row * 7 + Math.floor((u + (row & 1) * 5) / 10) * 3) % 5 ? 1 : 2]; if (path > 8 && by > .5) c = C[2]; }
      else { const w = Math.sin(u / 23 + Math.sin(v / 31) * 2) + Math.sin(v / 17 + u / 60) * .8; c = C[clamp(Math.floor(1.6 + w * .75 + by), 0, 3)]; }
      const o = (j * S0 + i) * 4; d.data[o] = c[0]; d.data[o + 1] = c[1]; d.data[o + 2] = c[2]; d.data[o + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    for (let i = 0; i < Z / 3; i++) { const u = M + R() * Z, v = M + R() * Z; if (i % 6 === 0) { box(x, '#5a4a7a', u, v - 3, 1, 4); box(x, '#5a4a7a', u - 2, v - 2, 2, 1); box(x, '#ffffff', u - 1, v - 4, 3, 1); } else box(x, i % 2 ? '#ffffff' : '#7687d4', u, v, 2, 1); }
    for (let k = 0; k < 4; k++) { let u = M + R() * Z, v = M + R() * Z, q = R() * 6.28; for (let i = 0; i < 16; i++) { q += (R() - .5) * .5; u += Math.cos(q) * 6; v += Math.sin(q) * 6; if (u < M + 6 || v < M + 6 || u > M + Z - 6 || v > M + Z - 6) break; const sd = i % 2 ? 2 : -2; box(x, '#7485d2', u - Math.sin(q) * sd, v + Math.cos(q) * sd, 2, 2); } } // чьи-то следы
    const T = A.tree; for (const [x0, y0, x1, y1, sx, sy] of [[0, 0, S0, 22, 24, 13], [0, 30, 26, S0, 14, 26], [S0 - 24, 30, S0, S0, 14, 26], [0, S0 - 16, S0, S0 + 4, 24, 12]]) for (let v = y0; v < y1; v += sy) for (let u = x0; u < x1; u += sx) x.drawImage(T, Math.round(u - 19 + R() * 8), Math.round(v - 34 + R() * 6)); // лес за забором
  });
}
// ком: шар с дизерингом для каждого радиуса
const balls = {};
const ballIm = r => balls[r] ||= canvas(r * 2 + 5, r * 2 + 5, x => { const m = r + 2, C = ['#ffffff', '#eef2ff', '#cfdafb', '#a4b4ec', '#7f90d8']; for (let j = 0; j < r * 2 + 5; j++) for (let i = 0; i < r * 2 + 5; i++) { const u = i - m, v = j - m, d = Math.hypot(u, v); if (d > r + 1.4) continue; if (d > r + .2) { box(x, '#2a2560', i, j, 1, 1); continue; } const n = u / r, k = v / r, z = Math.sqrt(Math.max(0, 1 - n * n - k * k)), l = n * -.5 + k * -.62 + z * .6; box(x, C[clamp(Math.floor((.88 - l) * 3.1 + bayer(i, j) * .9), 0, 4)], i, j, 1, 1); } });
const ovals = {}, oval = (c, r) => ovals[c + r] ||= canvas(r * 2 + 1, Math.ceil(r * .9) + 1, x => { const h = r * .45; for (let j = 0; j <= h * 2; j++) { const q = r * Math.sqrt(Math.max(0, 1 - ((j - h) / (h + .5)) ** 2)); box(x, c, r - q, j, q * 2 + 1, 1); } }); // укатанный снег под комом
const snow = makeSnow(46, W, H, 19);
function drawBall(ctx, t, x, y) {
  const b = ball, r = Math.round(b.r + (b.pop > 0 ? Math.sin(b.pop / .28 * 3.14) * (1 + b.r * .06) : 0));
  ctx.globalAlpha = .28; for (let j = -4; j <= 4; j++) { const w = r * 1.05 * Math.sqrt(1 - j * j / 20); box(ctx, '#1a1a5a', x - w + 2, y + r * .86 + j, w * 2, 1); } ctx.globalAlpha = 1;
  const item = q => { // вещь на шаре: «вверх» от центра, у середины — по своей касательной
    const c = q.k === 'nur' ? A.nurIm() : A[q.k]; if (!c) return; const [u, v, z] = q.v, f = q.k === 'nur' ? 1 : .86, k = (.72 + .28 * Math.abs(z)) * f, ux = u * 1.4 + q.u[0] * Math.max(0, z), uy = v * 1.4 + q.u[1] * Math.max(0, z), R = r * .96 + (q.k === 'nur' ? 5 : Math.min(c.height * .16, 6));
    put(ctx, c, x + u * R, y + v * R, { rot: Math.atan2(ux, -uy), k }); };
  const back = stuck.filter(q => q.v[2] < -.05).sort((a, c) => a.v[2] - c.v[2]), front = stuck.filter(q => q.v[2] >= -.05).sort((a, c) => a.v[2] - c.v[2]);
  back.forEach(q => { if (q.v[2] > -.75) item(q); }); put(ctx, ballIm(r), x, y);
  for (const q of dots) if (q.v[2] > .12) { const u = q.v[0] * r, v = q.v[1] * r, w = r < 9 ? 1 : q.w; box(ctx, u + v > r * .5 ? '#6f80cc' : '#b4c3f4', x + u * .95 - w / 2, y + v * .95 - w / 2, w, Math.max(1, w - 1)); if (r > 14) box(ctx, '#ffffff', x + u * .95 - w / 2, y + v * .95 - w / 2 + w - 1, w, 1); }
  front.forEach(item);
  const run = Math.hypot(b.vx, b.vy) > 12; riders.forEach((q, i) => { const a = (i - (riders.length - 1) / 2) * Math.min(.62, 13 / r), h = q.t < .4 ? Math.sin(q.t / .4 * 3.14) * 14 : run ? Math.abs(Math.sin(t * 11 + i * 2)) * 2 : 0; put(ctx, run && !done ? catWalk(q.fur, q.fur)[Math.floor(t * 9 + i) % 2] : catSit(q.fur, q.fur), x + Math.sin(a) * r, y - Math.cos(a) * r - (run && !done ? 4 : 7) - h, { flip: run && !done && b.dx < 0 }); });
}
function draw(ctx, t, dt) {
  if (!A) make(); if (!ball) reset();
  if (g.ui.phase === 'play') update(dt);
  const Z = g.L().size, b = ball; world ||= park(Z, g.ui.level);
  ctx.save(); if (shake > 0) ctx.translate(Math.round(Math.sin(shake * 90) * 2), Math.round(Math.cos(shake * 80)));
  const cx = Math.round(cam.x), cy = Math.round(cam.y); box(ctx, '#16204e', 0, 0, W, H); ctx.drawImage(world, -M - cx, -M - cy);
  // след: снег укатан, по краям валики
  for (const [c, e] of [['#d3dcff', 2], ['#7f90da', 0]]) for (const p of tail) { const y = p.y - cy; if (y > -30 && y < H + 30) put(ctx, oval(c, Math.round(p.w / 2) + e), p.x - cx, y); } tail.forEach((p, i) => { if (i % 4 === 0) box(ctx, '#93a4e8', p.x - p.w / 5 - cx, p.y - cy, p.w * .4, 1); });
  const list = [], F = (y, f) => list.push({ y, f });
  // забор с фонарями по краю парка
  const post = (x, y, k) => { box(ctx, '#140e2c', x - 1, y - 11, 6, 15); box(ctx, '#8a5468', x, y - 10, 4, 13); box(ctx, '#ffffff', x, y - 12, 4, 3); if (k) { box(ctx, '#140e2c', x + 9, y - 6, -5, 5); } };
  const rail = y => { if (y < -20 || y > H + 14) return; const x0 = Math.max(-4, -cx - 2), x1 = Math.min(W + 4, Z + 2 - cx); for (const q of [-7, -2]) { box(ctx, '#140e2c', x0, y + q - 1, x1 - x0, 4); box(ctx, '#a8687a', x0, y + q, x1 - x0, 2); } for (let i = -4; i < Z + 6; i += 14) { const x = i - cx; if (x > -8 && x < W + 6) post(x, y); } garland(ctx, t, Math.max(-cx, -54 + ((-cx) % 54 + 54) % 54), Math.min(W + 8, Z - cx), y - 13, { sag: 5, span: 54, seed: 0 }); };
  rail(8 - cy); for (let i = 20; i < Z; i += 14) { const y = i - cy; if (y > -8 && y < H + 14) for (const x of [-5 - cx, Z + 1 - cx]) if (x > -8 && x < W + 6) { box(ctx, '#140e2c', x + 1, y - 16, 2, 16); post(x, y); } }
  for (let i = 40; i < Z; i += 96) for (const [q, s] of [[2, 1], [Z - 3, -1]]) F(i, () => { const x = q - cx, y = i - cy; if (x < -40 || x > W + 40 || y < -10 || y > H + 60) return; box(ctx, '#140e2c', x - 1, y - 40, 5, 42); box(ctx, '#6a6a9a', x, y - 39, 3, 40); box(ctx, '#140e2c', x + s * 6 - 4, y - 46, 11, 9); box(ctx, '#ffe9a0', x + s * 6 - 3, y - 44, 9, 6); box(ctx, '#ffffff', x + s * 6 - 4, y - 47, 11, 2); light(ctx, x + s * 6, y - 41, 30, '#ffc86a', .75); light(ctx, x + s * 16, y + 4, 46, '#ffc86a', .3); });
  for (const o of objs) {
    const K = KIND[o.k], x = o.x - cx, y = o.y - cy; if (x < -40 || x > W + 40 || y < -30 || y > H + 60) continue;
    F(o.y + K.s * .4, () => {
      const by = y + K.s * .4, can = K.s <= b.r, wob = o.hit > 0 ? Math.sin(o.hit * 40) * o.hit * .25 : 0;
      if (o.k === 'nur') { const go = Math.hypot(o.vx, o.vy) > 4; ctx.globalAlpha = .25; box(ctx, '#1a1a5a', x - 10, by - 1, 20, 3); ctx.globalAlpha = 1; drawHero(ctx, 'nurken', !go ? 'down' : Math.abs(o.vx) > Math.abs(o.vy) ? (o.vx < 0 ? 'left' : 'right') : o.vy < 0 ? 'up' : 'down', go ? [0, 1, 2, 1][Math.floor(t * 9) % 4] : 1, x, by); if (can) box(ctx, '#ffd25a', x - 1, by - 52 + Math.sin(t * 6) * 2, 3, 5); return; }
      const cat = o.k === 'cat', go = cat && Math.hypot(o.vx, o.vy) > 3, c = cat ? (go ? catWalk(o.fur, o.fur)[Math.floor(t * (can ? 12 : 6)) % 2] : catSit(o.fur, o.fur, (t + o.fur) % 4 < .15)) : A[o.k], near = can && Math.hypot(o.x - b.x, o.y - b.y) < b.r + 26;
      ctx.globalAlpha = .24; box(ctx, '#1a1a5a', x - c.width / 2 + 2, by - 2, c.width + 1, 3); box(ctx, '#1a1a5a', x - c.width / 2 + 4, by + 1, c.width - 3, 1); ctx.globalAlpha = 1;
      const hop = near && !cat ? Math.abs(Math.sin(t * 14 + o.x)) * 2 : 0; put(ctx, c, x, by + 1 - c.height / 2 - hop, { flip: o.f, rot: wob + (near && !cat ? Math.sin(t * 20 + o.x) * .1 : 0) });
      if (o.k === 'tree') for (let i = 0; i < 6; i++) { const q = x + [-3, 5, -8, 8, -11, 2][i], w = by - 38 + i * 5, on = Math.sin(t * 2.4 + i * 1.7 + o.x) > -.3; box(ctx, on ? BULB[i % 4] : '#24406a', q, w, 2, 2); if (on) light(ctx, q + 1, w + 1, 7, BULB[i % 4], .55); }
      if (o.k === 'kiosk') { light(ctx, x, by - 27, 34, '#ffc86a', .4 + .05 * Math.sin(t * 3)); garland(ctx, t, x - 27, x + 28, by - 43, { sag: 3, span: 28 }); for (let i = 0; i < 3; i++) { const p = (t * .5 + i / 3) % 1; ctx.globalAlpha = .4 * (1 - p); box(ctx, '#ffffff', x + 12 + Math.sin(t * 2 + i) * 2, by - 58 - p * 14, 3, 3); ctx.globalAlpha = 1; } }
      if (o.k === 'car') light(ctx, x + (o.f ? -27 : 27), by - 13, 18, '#fff0a0', .55);
      if (can && K.s > 5 && Math.sin(t * 5 + o.x) > .2) { const q = by - c.height - 5; for (let i = 0; i < 3; i++) box(ctx, '#ffd25a', x - 2 + i, q + i, 5 - i * 2, 1); }
    });
  }
  F(b.y + b.r * .9, () => drawBall(ctx, t, b.x - cx, b.y - cy));
  const mov = Math.hypot(b.vx, b.vy) > 12, rx = b.x - b.dx * (b.r + 8), ry = b.y - b.dy * (b.r + 5) + 13, side = Math.abs(b.dx) > Math.abs(b.dy), step = Math.floor(t * 9) % 4;
  F(ry, () => { const x = rx - cx, y = ry - cy - (done ? Math.abs(Math.sin(t * 8)) * 6 : mov && step % 2 === 0 ? 1 : 0); ctx.globalAlpha = .25; box(ctx, '#1a1a5a', x - 9, ry - cy - 1, 18, 3); ctx.globalAlpha = 1; ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (mov && !done && side) ctx.rotate(b.dx * .16); drawHero(ctx, 'roma', done ? 'down' : side ? (b.dx < 0 ? 'left' : 'right') : b.dy < 0 ? 'up' : 'down', mov && !done ? [0, 1, 2, 1][step] : 1, 0, 0); ctx.restore(); if (mov && !done) { const p = t * 1.6 % 1; ctx.globalAlpha = .5 * (1 - p); box(ctx, '#ffffff', x + b.dx * 12 - p * b.dx * 6, y - 24 - p * 7, 3, 2); ctx.globalAlpha = 1; } });
  list.sort((p, q) => p.y - q.y).forEach(o => o.f()); rail(Z + 5 - cy);
  for (const p of puffs) { box(ctx, '#ffffff', p.x - cx, p.y - cy, p.s * p.t * 2 + 1, p.s * p.t * 2 + 1); }
  if (aim && !done && g.ui.phase === 'play') { light(ctx, aim.x, aim.y, 14, '#ffd25a', .4); const x = b.x - cx, y = b.y - cy, d = Math.hypot(aim.x - x, aim.y - y); for (let q = b.r + 6; q < d - 4; q += 7) box(ctx, '#ffe9a0', x + (aim.x - x) / d * q, y + (aim.y - y) / d * q, 2, 2); }
  fx.draw(ctx, cx, cy); ctx.restore();
  drawSnow(ctx, snow, dt, W, H, .8);
  if (g.ui.phase === 'play') {
    if (hud.t < 6 && !done) { ctx.globalAlpha = .14 + .1 * Math.sin(t * 9); for (const [x, y, w, h] of [[0, 15, 5, H], [W - 5, 15, 5, H], [0, H - 5, W, 5]]) box(ctx, '#ff3a5a', x, y, w, h); ctx.globalAlpha = 1; }
    strip(ctx); const k = clamp((b.r - 5) / (g.L().goal - 5), 0, 1), e = 7 + k * 146; box(ctx, '#0a0820', 5, 17, 152, 8); box(ctx, '#4a3a80', 6, 18, 150, 6); box(ctx, '#7ad8ff', 6, 18, e - 6, 6); box(ctx, '#d3f4ff', 6, 18, e - 6, 2); put(ctx, ballIm(4), e, 21);
  }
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
