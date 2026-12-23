<script setup>
// День 14 · «Каток». Рома учится кататься перед Медеу: держи палец — она разгоняется туда, отпусти — скользит по инерции.
// Собрать все снежинки, потом доехать до Нуркена. Конусы, пингвины и полыньи — падение (−1 сердечко).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { glow, makeSnow, drawSnow, mulberry, bayer } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const X0 = 12, X1 = 150, Y0 = 92, Y1 = 276;
const LEVELS = [
  { name: 'Первые шаги', text: 'Держи палец на льду — Рома поедет туда. Отпустишь — заскользит сама! Собери снежинки.', n: 7, cones: 0, peng: 0, holes: 0, time: 19 },
  { name: 'Конусы', text: 'Тормозить на льду сложно: объезжай конусы заранее.', n: 9, cones: 5, peng: 0, holes: 0, time: 24 },
  { name: 'Пингвины', text: 'Пингвины катаются сами по себе и никого не пропускают.', n: 10, cones: 2, peng: 3, holes: 0, time: 31 },
  { name: 'Тонкий лёд', text: 'Кое-где лёд растаял. В полынью лучше не заезжать!', n: 11, cones: 2, peng: 2, holes: 3, time: 33 },
  { name: 'Догони Нуркена', text: 'Собери снежинки и догони Нуркена — он тоже на коньках! Почти как на Медеу ♥', n: 12, cones: 3, peng: 3, holes: 2, time: 40 }
];
const hud = reactive({ hearts: 3, got: 0, t: 0, msg: '' });
let me, items = [], cones = [], holes = [], peng = [], aim = null, nur = null, falls = 0, done = false, marks = null, mk = null;
const fx = sparks();
const far = (x, y, d) => [...cones, ...holes].every(o => Math.hypot(o.x - x, o.y - y) > d);
function spot(d, dm) { let x, y, k = 0; do { x = rnd(X0 + 10, X1 - 10); y = rnd(Y0 + 14, Y1 - 6); } while (++k < 200 && (!far(x, y, d) || Math.hypot(x - me.x, y - me.y) < dm || (d >= 30 && Math.min(Math.hypot(x - 81, y - 118), Math.hypot(x - 81, y - 262)) < 32))); return { x, y }; }
function reset() {
  S.clear(); fx.clear(); const L = g.L();
  me = { x: 81, y: 250, vx: 0, vy: 0, dir: 'up', inv: 0, stun: 0, step: 0 }; aim = null; nur = null; falls = 0; done = false; items = []; cones = []; holes = []; peng = [];
  Object.assign(hud, { hearts: 3, got: 0, t: 0 });
  for (let i = 0; i < L.holes; i++) holes.push(spot(44, 50)); for (let i = 0; i < L.cones; i++) cones.push(spot(30, 40));
  for (let i = 0; i < L.peng; i++) { const a = rnd(0, 6.28), v = rnd(24, 38); peng.push({ ...spot(16, 70), vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
  for (let i = 0; i < Math.min(3, L.n); i++) items.push(spot(15, 34));
  if (mk) mk.clearRect(0, 0, W, H);
}
const g = useLevels(14, LEVELS, { reset });
const S = useGame(hud, 'rink', { g, steer: p => { aim = p; }, st: () => ({ me, items, cones, holes, peng, nur, falls, done }) });
function fall(why, x, y) {
  if (me.inv > 0 || done) return;
  falls++; hud.hearts--; me.inv = 2; me.stun = .55; const d = Math.hypot(me.x - x, me.y - y) || 1; me.vx = (me.x - x) / d * 45; me.vy = (me.y - y) / d * 45; sfx('hit'); fx.pop(me.x, me.y - 4, '#ffffff', 12); S.say(why);
  if (hud.hearts <= 0) { done = true; S.later(() => g.fail(), .9); }
}
function update(dt) {
  S.tick(dt); fx.step(dt);
  for (const p of peng) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < X0 + 5 || p.x > X1 - 5) { p.vx = Math.abs(p.vx) * (p.x < 80 ? 1 : -1); } if (p.y < Y0 + 8 || p.y > Y1) p.vy = Math.abs(p.vy) * (p.y < 180 ? 1 : -1); for (const c of [...cones, ...holes]) { const d = Math.hypot(p.x - c.x, p.y - c.y); if (d < 13) { const v = Math.hypot(p.vx, p.vy); p.vx = (p.x - c.x) / d * v; p.vy = (p.y - c.y) / d * v; } } }
  if (done) return;
  hud.t += dt; me.inv = Math.max(0, me.inv - dt); me.stun = Math.max(0, me.stun - dt);
  if (aim && !me.stun) { const dx = aim.x - me.x, dy = aim.y - me.y, d = Math.hypot(dx, dy); if (d > 5) { me.vx += dx / d * 190 * dt; me.vy += dy / d * 190 * dt; } }
  const f = Math.exp(-(aim ? 1.25 : .7) * dt); me.vx *= f; me.vy *= f; const v = Math.hypot(me.vx, me.vy); if (v > 100) { me.vx *= 100 / v; me.vy *= 100 / v; }
  const ox = me.x, oy = me.y; me.x += me.vx * dt; me.y += me.vy * dt; me.step += v * dt * .06;
  if (me.x < X0 + 4 || me.x > X1 - 4) { me.x = clamp(me.x, X0 + 4, X1 - 4); me.vx *= -.6; if (v > 40) sfx('thud'); }
  if (me.y < Y0 + 8 || me.y > Y1) { me.y = clamp(me.y, Y0 + 8, Y1); me.vy *= -.6; if (v > 40) sfx('thud'); }
  if (v > 8) me.dir = Math.abs(me.vx) > Math.abs(me.vy) ? (me.vx < 0 ? 'left' : 'right') : me.vy < 0 ? 'up' : 'down';
  if (mk && v > 14) { mk.strokeStyle = 'rgba(255,255,255,.75)'; mk.lineWidth = 1; mk.beginPath(); mk.moveTo(Math.round(ox) + .5, Math.round(oy) + .5); mk.lineTo(Math.round(me.x) + .5, Math.round(me.y) + .5); mk.stroke(); }
  for (const c of cones) if (Math.hypot(c.x - me.x, c.y - me.y) < 9) fall('Ой, конус!', c.x, c.y);
  for (const c of holes) if (Math.hypot((c.x - me.x) * .8, c.y - me.y) < 10) fall('Бр-р, мокро!', c.x, c.y);
  for (const c of peng) if (Math.hypot(c.x - me.x, c.y - me.y) < 11) fall('Пингвин!', c.x, c.y);
  if (done) return;
  for (const s of items) if (!s.got && Math.hypot(s.x - me.x, s.y - 4 - (me.y - 10)) < 15) { s.got = true; hud.got++; sfx('star', hud.got); fx.pop(s.x, s.y, ['#9fe8ff', '#ffffff'], 10); }
  items = items.filter(s => !s.got); const L = g.L();
  while (items.length < 3 && hud.got + items.length < L.n) items.push(spot(15, 40));
  if (hud.got >= L.n && !nur) { nur = { x: 81, y: 118, a: -1.57, run: L.name === 'Догони Нуркена' }; if (Math.hypot(me.x - 81, me.y - 118) < 40) nur.y = 262; S.say(nur.run ? 'Лови Нуркена!' : 'Теперь к Нуркену!', 1.6); }
  if (nur) {
    if (nur.run) { nur.a += dt * .75; const nx = 81 + Math.cos(nur.a) * 52, ny = 186 + Math.sin(nur.a) * 68; nur.dir = Math.abs(nx - nur.x) > Math.abs(ny - nur.y) ? (nx < nur.x ? 'left' : 'right') : ny < nur.y ? 'up' : 'down'; nur.x = nx; nur.y = ny; }
    if (Math.hypot(nur.x - me.x, nur.y - me.y) < 17) { done = true; sfx('gold'); fx.pop((nur.x + me.x) / 2, me.y - 40, ['#ff5a8a', '#ffd0e0'], 18); S.say('Поймал! Держу ♥', 1.6); S.later(() => g.clear(!falls && hud.t <= L.time ? 3 : falls <= 1 ? 2 : 1), 1.5); }
  }
}

// ---- рисование: каток в горах ----
let bg = null, A = null;
function make() {
  [marks, mk] = [canvas(W, H, () => {}), null]; mk = marks.getContext('2d');
  A = {
    cone: sprite(['...o...', '...o...', '..www..', '..ooo..', '.ooooo.', '.wwwww.', 'ooooooo'], { o: '#ff7a2a', w: '#ffffff' }),
    peng: sprite(['..kkkkk..', '.kkkkkkk.', '.kwwkwwk.', '.kwkwkwk.', '.kwwowwk.', 'kkwwwwwkk', 'k.wwwww.k', '..wwwww..', '..wwwww..', '.oo...oo.'], { k: '#2a2f5a', w: '#ffffff', o: '#ffa63a' }),
    flake: sprite(['...c...', '.c.c.c.', '..ccc..', 'cccWccc', '..ccc..', '.c.c.c.', '...c...'], { c: '#7ad8ff', W: '#ffffff' })
  };
  const R = mulberry(14);
  bg = gradient(W, H, ['#0c0e34', '#1c1a56', '#3a2c78', '#5a4490', '#5a4490', '#5a4490', '#5a4490'], x => {
    for (let i = 0; i < 50; i++) box(x, i % 4 ? '#7f86c4' : '#ffffff', R() * W, 15 + R() * 40, 1, 1);
    // горы со снежными шапками
    for (const [cx, top, w, c, s] of [[30, 34, 62, '#2c2766', '#c9d4f5'], [92, 24, 78, '#332c72', '#eef3ff'], [146, 38, 50, '#2c2766', '#c9d4f5']]) for (let y = 0; y < 60; y++) { const h = Math.round(w * y / 60); box(x, c, cx - h, top + y, h * 2, 1); if (y < 20) for (let i = -h; i < h; i++) if (y < 11 + ((i * 7 + y * 3) & 7)) box(x, i > h * .2 ? '#a9b6e4' : s, cx + i, top + y, 1, 1); }
    for (let i = 0; i < W; i += 6) { const h = 8 + (i * 5 % 9); for (let y = 0; y < h; y++) box(x, '#14204a', i - y * .5, 84 - h + y, y + 1, 1); }
    // бортик и лёд
    box(x, '#e6eeff', 0, 82, W, H); box(x, '#c3cef0', 0, 82, W, 2); for (let i = 0; i < 240; i++) box(x, '#cfd9f6', R() * W, 84 + R() * 204, 2, 1);
    const r = 16, inside = (i, j, e) => { const a = X0 - e, b = X1 + e, c = Y0 - e, d = Y1 + 5 + e, px = clamp(i, a + r, b - r), py = clamp(j, c + r, d - r); return Math.hypot(i - px, j - py) <= r; };
    for (let j = Y0 - 6; j < H; j++) for (let i = 4; i < W - 4; i++) { if (!inside(i, j, 4)) continue; x.fillStyle = inside(i, j, 0) ? (bayer(i, j) < ((j - Y0) / 260) ? '#8fc0ee' : '#a5d2f6') : inside(i, j, 2) ? '#e0384f' : '#ffffff'; x.fillRect(i, j, 1, 1); }
    for (let i = 0; i < 34; i++) { const a = X0 + 12 + R() * 110, b = Y0 + 12 + R() * 165, n = 4 + R() * 14; for (let k = 0; k < n; k++) box(x, '#c4e4fb', a + k, b - k * .5, 1, 1); }
    for (let a = 0; a < 6.28; a += .02) box(x, '#e0607a', 81 + Math.cos(a) * 26, 186 + Math.sin(a) * 26, 1, 1);
  });
}
const snow = makeSnow(40, W, H, 14);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0); ctx.drawImage(marks, 0, 0);
  for (let i = 0; i < 4; i++) { const x = 20 + i * 41; box(ctx, '#14204a', x, 66, 2, 22); box(ctx, '#fff2c0', x - 2, 63, 6, 4); glow(ctx, x + 1, 66, 26, '#ffd98a', .45); }
  if (me) {
    for (const h of holes) { for (let j = -8; j <= 8; j++) { const w = Math.round(Math.sqrt(64 - j * j) * 1.35); box(ctx, '#ffffff', h.x - w - 1, h.y + j, w * 2 + 2, 1); box(ctx, j < -4 ? '#1c3a78' : '#28559a', h.x - w + 1, h.y + j, w * 2 - 2, 1); } box(ctx, '#5a9ad8', h.x - 5, h.y + Math.round(Math.sin(t * 2 + h.x)), 7, 1); }
    const all = [...cones.map(c => ({ y: c.y, f: () => put(ctx, A.cone, c.x, c.y - 4) })), ...peng.map(p => ({ y: p.y, f: () => { ctx.globalAlpha = .25; box(ctx, '#1a2a5a', p.x - 5, p.y, 10, 2); ctx.globalAlpha = 1; put(ctx, A.peng, p.x, p.y - 5 + Math.round(Math.sin(t * 8 + p.vx)), { flip: p.vx < 0 }); } })), ...items.map(s => ({ y: s.y, f: () => { glow(ctx, s.x, s.y - 4, 13, '#9fe8ff', .55); put(ctx, A.flake, s.x, s.y - 4 + Math.sin(t * 3 + s.x)); } }))];
    if (nur) all.push({ y: nur.y, f: () => { drawHero(ctx, 'nurken', done ? 'down' : nur.dir || 'down', 1, nur.x, nur.y); put(ctx, HEART, nur.x, nur.y - 52 + Math.sin(t * 4) * 2); } });
    all.push({ y: me.y, f: () => { if (me.inv > 0 && !done && Math.sin(t * 30) > .3) return; ctx.globalAlpha = .25; box(ctx, '#1a2a5a', me.x - 8, me.y - 1, 16, 3); ctx.globalAlpha = 1; drawHero(ctx, 'roma', done ? 'down' : me.dir, me.stun ? 1 : [0, 1, 2, 1][Math.floor(me.step) % 4], me.x, me.y); box(ctx, '#eef3ff', me.x - 6, me.y - 1, 5, 1); box(ctx, '#eef3ff', me.x + 1, me.y - 1, 5, 1); } });
    all.sort((a, b) => a.y - b.y).forEach(o => o.f());
    if (aim && g.ui.phase === 'play' && !done) { ctx.globalAlpha = .6; for (let a = 0; a < 6.28; a += .5) box(ctx, '#ffffff', aim.x + Math.cos(a + t * 2) * 7, aim.y + Math.sin(a + t * 2) * 7, 1, 1); ctx.globalAlpha = 1; }
    fx.draw(ctx);
  }
  drawSnow(ctx, snow, dt, W, H, .8);
  if (g.ui.phase === 'play') strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" title="Каток" date="2 января" :three="`ни разу не упасть и успеть за ${g.L().time} секунд`"
    :clear-text="`Доехала за ${Math.round(hud.t)} сек! Медеу, готовься.`" fail-text="Лёд сегодня скользкий… Ещё кружок?"
    done-text="Теперь на Медеу Рома сама будет держать Нуркена. Дверка 2 января пройдена."
    @down="p => aim = p" @move="p => aim = p" @up="aim = null" @win="emit('win')" @exit="emit('exit')">
    <template #ct>{{ Math.floor(hud.t) }}с · снежинки <b>{{ hud.got }}/{{ g.L().n }}</b></template>
  </GameShell>
</template>
