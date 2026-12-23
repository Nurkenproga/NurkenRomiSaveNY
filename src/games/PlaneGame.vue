<script setup>
// День 22 · «Самолёт»: держи палец — вверх, отпусти — вниз. Пять отрезков пути Стамбул → Алматы, у каждого свой пейзаж.
// Сердечки лежат вдоль безопасной дорожки; тучи и птицы — минус сердечко, ветер (полосы) толкает вверх или вниз.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const PX = 44, TOP = 30, BOT = 236;
const LEVELS = [
  { name: 'Взлёт из Стамбула', text: 'Держи палец — самолёт набирает высоту, отпусти — снижается. Собирай сердечки!', len: 2600, v: 78, gap: 88, room: 40, bird: 0, wind: 0 },
  { name: 'Чёрное море', text: 'Над морем кружат птицы. Они летят навстречу!', len: 3200, v: 86, gap: 80, room: 36, bird: .25, wind: 0 },
  { name: 'Горы Кавказа', text: 'В горах дует ветер: полосы толкают самолёт вверх или вниз.', len: 3700, v: 94, gap: 76, room: 34, bird: .2, wind: .2 },
  { name: 'Ночь над степью', text: 'Половина пути позади! Грозовых туч всё больше.', len: 4300, v: 104, gap: 72, room: 32, bird: .25, wind: .18 },
  { name: 'Посадка в Алматы', text: 'Горы, огни, и кто-то очень ждёт внизу ♥', len: 5000, v: 114, gap: 70, room: 30, bird: .28, wind: .2 }
];
const cfg = () => { if (!g.ui.endless) return g.L(); const k = Math.min(1, dist / 9000); return { len: Infinity, v: 90 + k * 60, gap: 78 - k * 12, room: 36 - k * 8, bird: .25, wind: .18 }; };
const hud = reactive({ hearts: 3, got: 0, all: 0, km: 0, msg: '' });
let me, objs = [], dist = 0, gen = 0, py = 130, hold = false, done = false, hits = 0, puff = [];
const fx = sparks();
// дорожка: безопасная высота плавно гуляет, препятствия ставятся не ближе room от неё
function grow(until) {
  const L = cfg();
  while (gen < until && gen < L.len - 170) {
    const y0 = py; gen += L.gap; const dy = Math.min(56, L.gap / L.v * 58); py = clamp(py + rnd(-dy, dy), TOP + 26, BOT - 26);
    for (let i = 0; i < 3; i++) { const k = (i + 1) / 3; objs.push({ k: 'heart', x: gen - L.gap + L.gap * k, y: y0 + (py - y0) * k }); if (L.len < Infinity) hud.all++; }
    for (const d of [-1, 1]) { const y = py + d * (L.room + rnd(4, 34)); if (y > TOP - 4 && y < BOT + 4 && Math.random() < .72) objs.push({ k: 'cloud', x: gen + rnd(-8, 8), y, ph: rnd(0, 6), b: Math.random() < .5 }); }
    if (Math.random() < L.bird) objs.push({ k: 'bird', x: gen + 34, y: clamp(py + (Math.random() < .5 ? -1 : 1) * (L.room + 14), TOP, BOT), v: rnd(16, 34), ph: rnd(0, 6) });
    if (Math.random() < L.wind) objs.push({ k: 'wind', x: gen - 30, y: 0, w: 46, d: Math.random() < .5 ? -1 : 1 });
  }
}
function reset() { S.clear(); fx.clear(); me = { y: 150, vy: 0, inv: 0 }; objs = []; dist = 0; gen = 190; py = 140; hold = false; done = false; hits = 0; puff = []; Object.assign(hud, { hearts: g.ui.endless ? 1 : 3, got: 0, all: 0, km: 0 }); grow(cfg().len < Infinity ? cfg().len : 700); }
const g = useLevels(22, LEVELS, { reset });
const S = useGame(hud, 'plane', { g, hold: v => { hold = v; }, st: () => ({ me, objs, dist, done, hits, PX }) });
function hit(why) { if (me.inv > 0 || done) return; hits++; hud.hearts--; me.inv = 1.7; sfx('hit'); fx.pop(PX, me.y, ['#ffffff', '#c9d4f5'], 16, 60); S.say(why); if (hud.hearts <= 0) { done = 'fail'; S.later(() => g.ui.endless ? g.over(hud.km) : g.fail(), 1); } }
function update(dt) {
  S.tick(dt); fx.step(dt); const L = cfg();
  for (const p of puff) { p.t -= dt; p.x -= L.v * dt; } puff = puff.filter(p => p.t > 0);
  if (done === 'fail') { me.y += 40 * dt; return; }
  me.inv = Math.max(0, me.inv - dt);
  if (done) { me.y += (212 - me.y) * Math.min(1, dt * 1.6); me.vy = 0; dist += Math.max(0, (L.len + 60 - dist)) * dt * 1.2; return; }
  dist += L.v * dt; hud.km = Math.round(L.len < Infinity ? dist / L.len * 780 + g.ui.level * 780 : dist / 3);
  let a = hold ? -330 : 250; for (const o of objs) if (o.k === 'wind' && Math.abs(o.x + o.w / 2 - dist - PX) < o.w / 2) a += o.d * 170;
  me.vy = clamp(me.vy + a * dt, -108, 104); me.y += me.vy * dt; if (me.y < TOP) { me.y = TOP; me.vy = 0; } if (me.y > BOT) { me.y = BOT; me.vy = -70; if (!me.inv) hit('Слишком низко!'); }
  if (Math.random() < dt * 14) puff.push({ x: PX - 18, y: me.y + 1, t: .7 });
  for (const o of objs) {
    if (o.k === 'bird' && o.x - dist < W + 20) { o.x -= o.v * dt; o.ph += dt; } const dx = o.x - dist - PX, dy = o.y - me.y;
    if (o.k === 'heart') { if (Math.abs(dx) < 17 && Math.abs(dy) < 13) { o.off = true; hud.got++; sfx('star', hud.got % 8); fx.pop(PX + dx, o.y, '#ff8ab8', 6); } }
    else if (o.k === 'cloud') { if (Math.abs(dx) < 25 && Math.abs(dy) < 13) hit('Туча!'); }
    else if (o.k === 'bird' && Math.abs(dx) < 17 && Math.abs(dy) < 9) hit('Птичка!');
  }
  objs = objs.filter(o => !o.off && o.x - dist > -70); if (g.ui.endless) grow(dist + 500);
  if (dist >= L.len) { done = true; sfx('open'); const k = hud.all ? hud.got / hud.all : 1, last = g.ui.level === 4; S.say(last ? 'Нуркен: Ты прилетела ♥' : 'Отрезок пройден!', 2); S.later(() => g.clear(!hits && k >= .8 ? 3 : hits <= 1 && k >= .5 ? 2 : 1), last ? 2.8 : 1.4); }
}

// ---- рисование: пять пейзажей ----
const SKY = [['#1c1a56', '#4a3480', '#a05a8a', '#f0906a', '#ffc890'], ['#2a4aa0', '#4a7ad0', '#8ab8f0', '#d8ecff'], ['#28306a', '#5a5aa8', '#a88ac8', '#f0b8c0'], ['#060820', '#0c1238', '#181e54', '#2a2c6c'], ['#0c0e34', '#241e5c', '#4a2f78', '#8a4a80', '#d0708a']];
let sky = [], land = [], A = null;
function make() {
  A = {
    plane: canvas(43, 25, x => { const o = '#140e1c'; for (const [c, a, b, w, h] of [[o, 6, 8, 33, 10], [o, 4, 0, 8, 12], [o, 37, 10, 5, 7], ['#e0384f', 5, 1, 6, 10], ['#ff8a9a', 5, 1, 2, 10], ['#ffffff', 7, 9, 31, 8], ['#ffffff', 38, 11, 3, 5], ['#c3cef0', 7, 15, 31, 2], ['#e0384f', 7, 13, 34, 1], [o, 14, 14, 15, 10], ['#8fa8e0', 15, 15, 13, 4], ['#c3d4fa', 13, 15, 13, 2], ['#8fa8e0', 13, 19, 9, 4], ['#5ab0ff', 34, 10, 4, 3]]) box(x, c, a, b, w, h); for (let i = 0; i < 4; i++) box(x, '#5a8ad8', 14 + i * 5, 10, 3, 2); box(x, '#ff5a8a', 6, 4, 4, 2); box(x, '#ff5a8a', 7, 6, 2, 1); }),
    cloud: sprite(['........ddddddd...........', '....ddddddddddddddd.......', '..dddmmmmmddddddddddddd...', '.ddmmmmmmmmmdddmmmmddddd..', 'ddmmmmmmmmmmmmmmmmmmmdddd.', 'dmmmmmmmmmmmmmmmmmmmmmmddd', 'llmmmmmmlllmmmmmmlllmmmmdd', '.llllllllllllllllllllllll.', '...lllll....llllll..lll...'], { d: '#6a6a9a', m: '#4a4a7a', l: '#34345e' }, 2, '#1a1838'),
    bird: [0, 1].map(k => sprite(k ? ['.ww.......', '..www.....', '...wwww...', 'wwwwwwwwkw', '.gwwwwwwoo', '...www....'] : ['..........', '..........', 'wwwwwwwwkw', '.gwwwwwwoo', '..wwww....', '.www......'], { w: '#ffffff', g: '#b0b8d8', k: '#140e1c', o: '#ffa63a' }))
  };
  sky = SKY.map((c, i) => gradient(W, H, c, x => { if (i !== 1 && i !== 2) for (let k = 0; k < 70; k++) box(x, k % 4 ? '#7f86c4' : '#ffffff', k * 61 % W, 16 + k * 37 % (i === 3 ? 190 : 90), 1, 1); if (i === 3) for (let j = -9; j <= 9; j++) box(x, '#fff2c8', 126 - Math.sqrt(81 - j * j), 50 + j, Math.sqrt(81 - j * j) * 2 - (j < 5 ? 5 : 0), 1); }));
  // хребет: сумма волн с целым числом периодов — слой повторяется без шва; снег на вершинах, правый склон в тени
  const ridge = (x, w, y, a, c, snowy, R) => {
    const ph = [0, 0, 0, 0].map(() => R() * 6.28), tri = u => Math.abs(((u / 3.1416) % 2 + 2) % 2 - 1), ht = i => { const u = i / w * 6.28; return Math.round(a * (.3 + .4 * tri(u * 2 + ph[0]) + .22 * tri(u * 5 + ph[1]) + .08 * tri(u * 13 + ph[2]))); };
    for (let i = 0; i < w; i++) { const v = ht(i), right = ht((i + 3) % w) < v; box(x, c, i, y - v, 1, 200); if (snowy) { const n = Math.max(0, Math.round(v - a * .55 + Math.sin(i * .7) * 3 + Math.sin(i * 1.9) * 2)); box(x, right ? '#a9b6e4' : '#f4f8ff', i, y - v, 1, n); } }
  };
  // дальний и ближний слой, повторяются через 324 пикселя
  land = [0, 1, 2, 3, 4].map(i => [0, 1].map(n => canvas(324, 110, x => {
    const R = mulberry(i * 10 + n + 3);
    if (i === 0) { const c = n ? '#1c1440' : '#3a2662'; for (let a = 0; a < 324; a += 9) box(x, c, a, 110 - (n ? 26 : 44) - R() * 20, 9, 110); for (const [cx, r] of n ? [[70, 15], [240, 11]] : [[150, 18]]) { const b = n ? 60 : 46; for (let y = 0; y < r; y++) { const w = Math.sqrt(r * r - (r - y) ** 2); box(x, c, cx - w, b + y, w * 2, 1); } box(x, c, cx - r, b + r, r * 2, 90); for (const m of [cx - r - 6, cx + r + 3]) { box(x, c, m, b - 18, 3, 120); box(x, c, m + 1, b - 25, 1, 8); } } if (n) for (let k = 0; k < 90; k++) box(x, '#ffcf7a', R() * 324, 82 + R() * 26, 1, 1); }
    if (i === 1) { box(x, n ? '#1f5a9a' : '#3a7ac0', 0, n ? 66 : 50, 324, 110); for (let k = 0; k < 90; k++) box(x, n ? '#6ab0e8' : '#8ac8f4', R() * 324, (n ? 69 : 52) + R() * 38, 4 + R() * 8, 1); if (n) for (const a of [60, 220]) { box(x, '#ffffff', a, 72, 22, 4); box(x, '#e0384f', a + 2, 76, 18, 3); box(x, '#ffffff', a + 7, 66, 8, 6); } }
    if (i === 2) ridge(x, 324, 108, n ? 58 : 96, n ? '#3a3470' : '#6a62a8', true, R);
    if (i === 3) { ridge(x, 324, 108, n ? 22 : 40, n ? '#0c1030' : '#161a46', false, R); if (n) for (let k = 0; k < 26; k++) { const a = R() * 324; box(x, '#ffcf7a', a, 98 + R() * 10, 1, 1); } if (n) for (const a of [90, 250]) { for (let j = 0; j < 9; j++) box(x, '#e6eeff', a - 7 + Math.max(0, 4 - j), 88 + j, 14 - Math.max(0, 4 - j) * 2, 1); box(x, '#e0384f', a - 7, 93, 14, 1); box(x, '#ffb35c', a - 2, 94, 4, 3); } }
    if (i === 4) { if (!n) ridge(x, 324, 104, 92, '#3a3478', true, R); else { for (let a = 0; a < 324; a += 10) box(x, '#1a1440', a, 110 - 48 - R() * 26, 10, 110); for (let k = 0; k < 110; k++) box(x, k % 5 ? '#ffcf7a' : '#ff9ab8', R() * 324, 64 + R() * 46, 1, 1); box(x, '#1a1440', 160, 6, 3, 110); box(x, '#1a1440', 156, 30, 11, 5); box(x, '#ff4a6a', 161, 4, 1, 3); } }
  })));
}
function draw(ctx, t, dt) {
  if (!A) make();
  if (g.ui.phase === 'play') update(dt);
  const i = g.ui.endless ? Math.floor(dist / 2400) % 5 : Math.min(4, g.ui.level); ctx.drawImage(sky[i], 0, 0);
  for (const n of [0, 1]) { const o = Math.round(dist * (n ? .5 : .18)) % 324, y = n ? 184 : 164; for (let x = -o; x < W; x += 324) ctx.drawImage(land[i][n], x, y); }
  for (let k = 0; k < 5; k++) { const x = ((k * 71 - dist * .3) % 220 + 220) % 220 - 30; ctx.globalAlpha = .16; box(ctx, '#ffffff', x, 40 + k * 31, 34, 5); box(ctx, '#ffffff', x + 7, 36 + k * 31, 18, 4); ctx.globalAlpha = 1; }
  if (me) {
    for (const o of objs) {
      const x = o.x - dist; if (x > W + 40) continue;
      if (o.k === 'wind') { ctx.globalAlpha = .1; box(ctx, '#bfe8ff', x, 15, o.w, H); ctx.globalAlpha = .55; for (let k = 0; k < 9; k++) { const y = ((k * 34 + t * 90 * o.d) % 280 + 280) % 280 + 12; box(ctx, '#dff4ff', x + 4 + k * 13 % 36, y, 1, 10); box(ctx, '#dff4ff', x + 3 + k * 13 % 36, o.d > 0 ? y + 7 : y + 2, 3, 1); } ctx.globalAlpha = 1; }
      if (o.k === 'heart') put(ctx, HEART, x, o.y + Math.sin(t * 4 + o.x) * 1.5);
      if (o.k === 'cloud') { put(ctx, A.cloud, x, o.y + Math.sin(t + o.ph) * 1.5, { flip: o.b }); if (Math.sin(t * 3 + o.ph) > .93) { box(ctx, '#ffe95a', x, o.y + 9, 3, 6); box(ctx, '#ffe95a', x - 3, o.y + 14, 4, 2); box(ctx, '#ffe95a', x - 4, o.y + 15, 2, 6); } }
      if (o.k === 'bird') put(ctx, A.bird[Math.sin(o.ph * 11) > 0 ? 1 : 0], x, o.y, { flip: true });
    }
    if (!g.ui.endless && g.ui.level === 4 && dist > g.L().len - 260) { const x = g.L().len - dist + 60; box(ctx, '#2a2450', x - 260, 238, 700, 60); box(ctx, '#eef3ff', x - 260, 236, 700, 3); for (let k = 0; k < 22; k++) box(ctx, k % 2 ? '#7ad8ff' : '#ffd25a', x - 260 + k * 32, 240, 3, 2); drawHero(ctx, 'nurken', 'left', 1, x + 104, 254); put(ctx, HEART, x + 104, 202 + Math.sin(t * 5) * 2); }
    for (const p of puff) { ctx.globalAlpha = p.t * .6; box(ctx, '#ffffff', p.x, p.y - 1, 5, 3); ctx.globalAlpha = 1; }
    if (!(me.inv > 0 && !done && Math.sin(t * 30) > .3)) put(ctx, A.plane, PX, me.y, { rot: done === true ? 0 : clamp(me.vy / 380, -.28, .28) });
    fx.draw(ctx);
  }
  if (g.ui.phase === 'play') { strip(ctx); const L = cfg(); if (L.len < Infinity) { const k = Math.min(1, dist / L.len); box(ctx, 'rgba(8,6,28,.7)', 8, 276, 146, 5); box(ctx, '#ffd25a', 9, 278, 144 * k, 1); box(ctx, '#ffffff', 8 + 142 * k, 276, 4, 5); put(ctx, HEART, 152, 278); } }
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="g.ui.endless ? 0 : 3" title="Самолёт" date="10 января" three="ни разу не задеть тучу и собрать 8 сердечек из 10"
    endless-text="Одна жизнь и всё небо. Сколько километров пролетишь?"
    :clear-text="g.ui.level === 4 ? 'Приземлились! Осталось повторить по-настоящему.' : `Сердечек: ${hud.got} из ${hud.all}. Летим дальше!`" fail-text="Потрясло немного… Взлетаем снова?"
    done-text="Маршрут выучен наизусть. Последняя дверка пройдена — до встречи завтра!"
    @down="hold = true" @up="hold = false" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless"><b>{{ hud.km }} км</b> · рекорд {{ Math.max(g.save.best || 0, hud.km) }}</template><template v-else>сердечки <b>{{ hud.got }}/{{ hud.all }}</b></template></template>
  </GameShell>
</template>
