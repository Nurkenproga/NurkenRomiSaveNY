<script setup>
// День 18 · «Сноуборд»: Рома учится кататься перед Шымбулаком. Палец ведёт влево-вправо, между флажками — ворота.
// Трамплин подбрасывает: тап в воздухе — трюк (засчитывает пропущенные ворота), но докрутить надо до приземления.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, pick, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { glow, makeSnow, drawSnow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const PY = 96, SPIN = .42;
const LEVELS = [
  { name: 'Учебный склон', text: 'Веди пальцем влево и вправо — Рома едет следом. Проезжай между флажками!', len: 1900, v: 82, gap: 66, trees: .5, ramp: 0, gate: 46 },
  { name: 'Ёлки', text: 'Лес стал гуще. Врежешься — минус сердечко.', len: 2500, v: 94, gap: 58, trees: .8, ramp: 0, gate: 42 },
  { name: 'Трамплины', text: 'Заезжай на трамплин, а в воздухе тапни — будет трюк! Трюк — это +1 к воротам.', len: 3000, v: 102, gap: 56, trees: .75, ramp: .2, gate: 40 },
  { name: 'Скорость', text: 'Склон круче. Главное — докрутить трюк до приземления!', len: 3700, v: 118, gap: 56, trees: .85, ramp: .2, gate: 36 },
  { name: 'Шымбулак', text: 'Почти настоящий спуск. Внизу ждёт Нуркен — удиви его ♥', len: 4600, v: 132, gap: 55, trees: 1, ramp: .22, gate: 34 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, hud.m / 900); return { len: Infinity, v: 95 + k * 75, gap: 58, trees: .8 + k * .4, ramp: .2, gate: 40 - k * 8 }; };
const hud = reactive({ hearts: 3, gates: 0, all: 0, tricks: 0, m: 0, msg: '' });
let me, objs = [], pts = [], dist = 0, gen = 0, tx = 81, gateX = 81, done = false, falls = 0, bonus = 0, spray = [];
const fx = sparks();
function grow(until) {
  const L = cfg();
  while (gen < until && gen < L.len - 110) {
    gen += L.gap * rnd(.85, 1.15); const r = Math.random();
    if (r < L.ramp) { const x = rnd(34, W - 34); objs.push({ k: 'ramp', x, y: gen }); gen += Math.max(20, L.v * 1.17 + 26 - L.gap * .85); continue; } // после трамплина — свободно
    if (r < L.ramp + .5) { gateX = clamp(gateX + rnd(-56, 56), 32, W - 32); objs.push({ k: 'gate', x: gateX, y: gen, w: L.gate }); hud.all += L.len < Infinity ? 1 : 0; for (const d of [-1, 1]) if (Math.random() < L.trees * .5) { const x = gateX + d * (L.gate / 2 + rnd(14, 40)); if (x > 6 && x < W - 6) objs.push({ k: 'tree', x, y: gen + rnd(-14, 14) }); } }
    else { const n = Math.random() < L.trees * .55 ? 2 : 1; for (let i = 0; i < n; i++) { const x = rnd(12, W - 12); if (objs.some(o => Math.abs(o.y - gen) < 22 && Math.abs(o.x - x) < 36)) continue; objs.push({ k: pick(['tree', 'tree', 'rock', 'man']), x, y: gen + rnd(-5, 5) }); } }
  }
}
function reset() {
  S.clear(); fx.clear(); me = { x: 81, vx: 0, z: 0, vz: 0, air: false, spin: 0, turns: 0, inv: 0, slow: 0, dir: 'down' }; objs = []; pts = []; spray = []; dist = 0; gen = 130; tx = 81; gateX = 81; done = false; falls = 0; bonus = 0;
  Object.assign(hud, { hearts: g.ui.endless ? 1 : 3, gates: 0, all: 0, tricks: 0, m: 0 }); grow(cfg().len < Infinity ? cfg().len : 600);
}
const g = useLevels(18, LEVELS, { reset });
const S = useGame(hud, 'board', { g, steer: x => { tx = x; }, trick, st: () => ({ me, objs, dist, done, falls, PY }) });
function trick() { if (me?.air && me.spin <= 0 && !done) { me.spin = SPIN; sfx('whoosh'); } }
function crash(why) {
  if (me.inv > 0 || done) return; falls++; hud.hearts--; me.inv = 1.8; me.slow = 1; sfx('hit'); fx.pop(me.x, PY, '#ffffff', 18, 60); S.say(why);
  if (hud.hearts <= 0) { done = true; S.later(() => g.ui.endless ? g.over(hud.m) : g.fail(), 1); }
}
function update(dt) {
  S.tick(dt); fx.step(dt); const L = cfg();
  if (done && hud.hearts <= 0) return;
  me.inv = Math.max(0, me.inv - dt); me.slow = Math.max(0, me.slow - dt * .9);
  const v = done ? Math.max(0, me.stop = (me.stop ?? L.v) - 120 * dt) : L.v * (1 - me.slow * .7) * Math.min(1, .55 + dist / 300), d0 = dist; dist += v * dt; hud.m = Math.floor(dist / 10);
  const want = done ? 0 : clamp((tx - me.x) * 6, -135, 135); me.vx += (want - me.vx) * Math.min(1, dt * (me.air ? 2.5 : 9)); me.x = clamp(me.x + me.vx * dt, 9, W - 9);
  me.dir = me.vx < -22 ? 'left' : me.vx > 22 ? 'right' : 'down';
  if (me.air) {
    me.vz -= 235 * dt; me.z += me.vz * dt;
    if (me.spin > 0 && (me.spin -= dt) <= 0) { me.turns++; hud.tricks++; bonus++; sfx('star', me.turns + 2); S.say(['Трюк!', 'Двойной!', 'Тройной!!'][Math.min(2, me.turns - 1)], .8); }
    if (me.z <= 0) { me.air = false; me.z = 0; if (me.spin > 0) { me.spin = 0; crash('Не докрутила!'); } else { sfx('thud'); fx.pop(me.x, PY, '#ffffff', 10); } }
  } else { pts.push({ x: me.x, y: dist, w: Math.abs(me.vx) > 60 ? 4 : 2 }); if (pts.length > 170) pts.shift(); if (Math.abs(me.vx) > 80 && Math.random() < .5) fx.pop(me.x - Math.sign(me.vx) * 5, PY, '#ffffff', 1, 30); }
  for (const o of objs) {
    if (o.off || o.y < d0 - 9 || o.y > dist + 9) continue; const dx = Math.abs(o.x - me.x);
    if (o.k === 'gate') { if (o.y <= dist) { o.off = true; if (dx < o.w / 2 + 3) { hud.gates++; o.ok = true; sfx('star', hud.gates % 7); fx.pop(o.x, PY - 10, '#ffd25a', 8); } else { o.bad = true; if (!g.ui.endless) sfx('tick', 0); } } continue; }
    if (o.k === 'ramp') { if (!me.air && o.y <= dist && dx < 16) { o.off = true; me.air = true; me.vz = 138; me.turns = 0; sfx('spring'); if (!hud.tricks) S.say('Тапни — трюк!', .9); } continue; }
    if (dx < (o.k === 'tree' ? 9 : 10) && me.z < 14 && Math.abs(o.y - dist) < 5) { o.off = true; crash(o.k === 'tree' ? 'Ёлка!' : o.k === 'rock' ? 'Камень!' : 'Снеговик!'); }
  }
  objs = objs.filter(o => o.y > dist - 130);
  if (g.ui.endless) grow(dist + 500);
  else if (dist >= L.len && !done) { done = true; sfx('gold'); fx.pop(81, PY - 20, ['#ff5a8a', '#ffd25a', '#7ad8ff'], 30, 80); S.say('Нуркен: Ничего себе ты гонщица ♥', 2); const k = hud.all ? Math.min(1, (hud.gates + bonus) / hud.all) : 1; S.later(() => g.clear(!falls && k >= .8 ? 3 : falls <= 1 && k >= .5 ? 2 : 1), 2); }
}

// ---- рисование ----
let bg = null, side = null, A = null;
function make() {
  const tree = canvas(25, 34, x => { box(x, '#140e1c', 10, 27, 5, 7); box(x, '#5a3424', 11, 27, 3, 6); for (const [y, w, h] of [[1, 5, 10], [8, 8, 10], [16, 11, 12]]) for (let j = 0; j < h; j++) { const q = Math.round(w * (j + 1) / h); box(x, '#140e1c', 12 - q - 1, y + j, q * 2 + 3, 1); box(x, '#1f6a4a', 12 - q, y + j, q * 2 + 1, 1); box(x, '#2f8a5c', 12 - q, y + j, q, 1); if (j < 4) box(x, '#ffffff', 12 - q, y + j, q * 2 - (j > 2 ? 2 : 0), 1); if (j === h - 1) box(x, '#eaf2ff', 12 - q, y + j, 4, 1); } });
  A = { tree, rock: sprite(['....ww....', '..wwwwgg..', '.wggggggg.', 'gggggggddd', 'ggggdddddd', '.dddddddd.'], { w: '#ffffff', g: '#8a8fb8', d: '#5a5f8a' }), man: sprite(['..kkk..', '.kkkkk.', '..www..', '.wkwkw.', '.wwoww.', '..www..', '.rrrrr.', 'wwwwwww', 'wwwkwww', 'wwwwwww', '.wwwww.'], { k: '#2a2f5a', w: '#ffffff', o: '#ff8a2a', r: '#e0384f' }), flag: c => sprite(['fff..k', 'fffffk', 'ffff.k', '.....k', '.....k', '.....k', '.....k', '.....k', '.....k'], { f: c, k: '#2a1d52' }) };
  A.red = A.flag('#e0384f'); A.blue = A.flag('#3f78d0'); A.grey = A.flag('#a9b0d6'); A.green = A.flag('#3fb070');
  bg = canvas(W, 128, x => { x.drawImage(gradient(W, 128, ['#d3e0fb', '#d3e0fb']), 0, 0); for (let i = 0; i < 190; i++) box(x, i % 3 ? '#e6eeff' : '#bccdf2', i * 73 % W, i * 41 % 128, 2 + i % 5, 1); });
  side = canvas(W, 128, x => { for (let i = 0; i < 9; i++) for (const a of [-6 + (i % 2) * 5, W + 4 - (i % 2) * 5]) x.drawImage(tree, a - 12, i * 14 - 8); });
}
const snow = makeSnow(60, W, H, 18);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  const o0 = Math.round(dist) % 128; for (let y = -o0; y < H; y += 128) ctx.drawImage(bg, 0, y);
  const sy = y => PY + y - dist;
  for (const p of pts) box(ctx, '#a9bfec', p.x - p.w / 2, sy(p.y), p.w, 2);
  if (me) {
    const L = cfg();
    if (L.len < Infinity) { const y = sy(L.len); if (y < H + 60) { for (let i = 0; i < 27; i++) for (let k = 0; k < 2; k++) box(ctx, (i + k) % 2 ? '#2a1d52' : '#ffffff', i * 6, y + k * 5, 6, 5); drawHero(ctx, 'nurken', done ? 'left' : 'down', 1, 122, y + 44); put(ctx, HEART, 122, y - 6 + Math.sin(t * 4) * 2); } }
    const vis = objs.filter(o => sy(o.y) > -20 && sy(o.y) < H + 40).map(o => ({ y: o.y, f: () => {
      const y = sy(o.y);
      if (o.k === 'gate') { const c = o.ok ? A.green : o.bad ? A.grey : null; put(ctx, c || A.red, o.x - o.w / 2, y - 6); put(ctx, c || A.blue, o.x + o.w / 2, y - 6, { flip: true }); if (!c) for (let i = -o.w / 2 + 5; i < o.w / 2 - 3; i += 5) box(ctx, '#9fb4ea', o.x + i, y, 2, 1); }
      else if (o.k === 'ramp') { box(ctx, '#8fa8e4', o.x - 17, y - 12, 34, 15); for (let i = 0; i < 12; i++) box(ctx, i % 4 === 0 ? '#5ab0ff' : '#ffffff', o.x - 16, y - 11 + i, 32, 1); box(ctx, '#ff8a2a', o.x - 16, y, 32, 2); put(ctx, HEART, o.x, y - 20 + Math.sin(t * 5) * 2); }
      else { ctx.globalAlpha = .2; box(ctx, '#1a2a6a', o.x - 9, y - 1, 20, 3); ctx.globalAlpha = 1; const c = A[o.k]; put(ctx, c, o.x, y - c.height / 2 + 2); }
    } }));
    vis.push({ y: dist, f: () => {
      if (me.inv > 0 && !done && Math.sin(t * 30) > .3) return; const y = PY - me.z, a = clamp(me.vx / 160, -.7, .7);
      ctx.globalAlpha = .25; box(ctx, '#1a2a6a', me.x - 10, PY, 20, 3); ctx.globalAlpha = 1;
      const spin = me.spin > 0 ? 1 - me.spin / SPIN : 0, dir = spin ? ['down', 'left', 'up', 'right'][Math.floor(spin * 8) % 4] : done ? 'down' : me.dir;
      ctx.save(); ctx.translate(Math.round(me.x), Math.round(y)); ctx.rotate(spin ? spin * 6.28 : a * .6); box(ctx, '#140e1c', -13, -2, 26, 5); box(ctx, '#ff5a8a', -12, -1, 24, 3); box(ctx, '#ffd25a', -12, -1, 4, 3); box(ctx, '#ffd25a', 8, -1, 4, 3); ctx.restore();
      drawHero(ctx, 'roma', dir, 1, me.x, y); if (spin) glow(ctx, me.x, y - 18, 26, '#ffd25a', .5);
    } });
    vis.sort((a, b) => a.y - b.y).forEach(o => o.f());
  }
  const s0 = Math.round(dist * 1.02) % 126; for (let y = -s0; y < H; y += 126) ctx.drawImage(side, 0, y);
  fx.draw(ctx); drawSnow(ctx, snow, dt * 2.4, W, H, .9);
  if (g.ui.phase === 'play') { strip(ctx); const L = cfg(); if (L.len < Infinity) { box(ctx, 'rgba(8,6,28,.6)', 156, 26, 4, 150); box(ctx, '#ffd25a', 157, 27, 2, 148 * Math.min(1, dist / L.len)); } }
}
function down(p) { if (me?.air) trick(); tx = p.x; }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="g.ui.endless ? 0 : 3" title="Сноуборд" date="6 января" three="ни разу не упасть и проехать 8 ворот из 10"
    endless-text="Одна жизнь и бесконечный склон. Как далеко ты уедешь?"
    :clear-text="`Ворота: ${hud.gates}, трюки: ${hud.tricks}. Шымбулак готовится к встрече!`" fail-text="Снег мягкий, вставай! Ещё спуск?"
    done-text="Теперь Нуркену придётся догонять Рому на склоне. Дверка 6 января пройдена."
    @down="down" @move="p => tx = p.x" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless"><b>{{ hud.m }} м</b> · рекорд {{ Math.max(g.save.best || 0, hud.m) }}</template><template v-else>ворота <b>{{ hud.gates }}/{{ hud.all }}</b></template></template>
  </GameShell>
</template>
