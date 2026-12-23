<script setup>
// День 17 · «Сапёр»: снежное поле. Цифра — сколько сосулек вокруг. Долгое нажатие или режим «флажок» — пометить.
// Первый тап всегда безопасный; сосулька — минус сердечко, но игра идёт дальше. «Подсказка» Нуркена — одна на уровень.
import { reactive, ref } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, box, sprite, put, gradient, sparks, useGame, strip, digits } from './shared/kit.js';
import { glow, makeSnow, drawSnow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const LEVELS = [
  { name: 'Дворик', text: 'Тапай по снегу. Цифра говорит, сколько сосулек спряталось вокруг неё.', w: 6, h: 7, m: 6, c: 22, gifts: 3 },
  { name: 'Флажки', text: 'Уверена, что там сосулька? Подержи палец — поставишь флажок.', w: 7, h: 8, m: 9, c: 20, gifts: 4 },
  { name: 'Сугробы', text: 'Тапни по открытой цифре, когда флажки вокруг расставлены, — откроются все соседи.', w: 8, h: 9, m: 13, c: 18, gifts: 5 },
  { name: 'Метель', text: 'Если совсем непонятно — спроси подсказку у Нуркена.', w: 8, h: 10, m: 16, c: 18, gifts: 6 },
  { name: 'Весь двор', text: 'Самое большое поле. Нуркен спрятал тут семь подарков ♥', w: 9, h: 11, m: 21, c: 16, gifts: 7 }
];
const hud = reactive({ hearts: 3, left: 0, gifts: 0, tip: 1, msg: '' }), flagMode = ref(false);
let cells = [], ready = false, done = false, press = null, hits = 0, shake = 0;
const fx = sparks();
const L = () => g.L(), ox = () => Math.round((W - L().w * L().c) / 2), oy = () => 34 + Math.round((198 - L().h * L().c) / 2);
const near = i => { const w = L().w, x = i % w, y = Math.floor(i / w), a = []; for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) if ((b || d) && x + d >= 0 && x + d < w && y + b >= 0 && y + b < L().h) a.push((y + b) * w + x + d); return a; };
function reset() { S.clear(); fx.clear(); cells = Array.from({ length: L().w * L().h }, () => ({ mine: false, open: false, flag: false, n: 0, gift: false, t: 0 })); ready = false; done = false; press = null; hits = 0; shake = 0; flagMode.value = false; Object.assign(hud, { hearts: 3, left: L().m, gifts: 0, tip: 1 }); }
const g = useLevels(17, LEVELS, { reset });
const S = useGame(hud, 'mines', { g, tap, flag, tip, st: () => ({ cells, near, done, ready }) });
function plant(i) {
  const safe = new Set([i, ...near(i)]), free = cells.map((_, k) => k).filter(k => !safe.has(k)).sort(() => Math.random() - .5);
  free.slice(0, L().m).forEach(k => { cells[k].mine = true; }); cells.forEach((c, k) => { c.n = near(k).filter(q => cells[q].mine).length; });
  free.slice(L().m).filter(k => cells[k].n > 0).slice(0, L().gifts).forEach(k => { cells[k].gift = true; }); ready = true;
}
function count() { hud.left = cells.filter(c => c.mine && !c.boom).length - cells.filter(c => c.flag).length; }
const mid = i => [ox() + (i % L().w + .5) * L().c, oy() + (Math.floor(i / L().w) + .5) * L().c];
function open(i) {
  const c = cells[i]; if (c.open || c.flag || done) return;
  if (c.mine) { c.open = c.boom = true; hits++; hud.hearts--; shake = .3; sfx('hit'); fx.pop(...mid(i), ['#bfe8ff', '#ffffff'], 18, 60); count(); if (hud.hearts <= 0) { done = true; cells.forEach(q => { if (q.mine) q.open = q.boom = true; }); S.later(() => g.fail(), 1.4); } else S.say('Ай, сосулька!'); return; }
  const q = [i]; let k = 0; // пустые клетки открываются волной
  while (q.length) { const j = q.shift(), a = cells[j]; if (a.open || a.flag || a.mine) continue; a.open = true; a.t = Math.min(.35, k++ * .012); if (a.gift) { hud.gifts++; S.later(() => { sfx('gold'); fx.pop(...mid(j), ['#ffd25a', '#ff5a8a'], 14); }, a.t); } if (!a.n) q.push(...near(j)); }
  k > 1 ? sfx('whoosh') : sfx('tick', cells[i].n);
  if (cells.every(a => a.mine || a.open)) { done = true; sfx('open'); S.say('Двор чист!'); S.later(() => g.clear(hits === 0 ? 3 : hits === 1 ? 2 : 1), 1.3); }
}
function flag(i) { const c = cells[i]; if (!ready || c.open || done) return; c.flag = !c.flag; sfx(c.flag ? 'drop' : 'pop'); count(); }
function tap(i) {
  if (done) return; if (!ready) plant(i); const c = cells[i];
  if (c.open) { if (c.n && !c.mine && near(i).filter(k => cells[k].flag || cells[k].boom).length === c.n) near(i).forEach(open); return; }
  flagMode.value || c.flag ? flag(i) : open(i);
}
function tip() {
  if (!hud.tip || done) return; if (!ready) return S.say('Первый тап всегда безопасный!');
  const edge = cells.map((_, k) => k).filter(k => !cells[k].open && !cells[k].mine), good = edge.filter(k => near(k).some(q => cells[q].open)); const i = pick(good.length ? good : edge); if (i === undefined) return;
  hud.tip--; cells[i].flag = false; S.say('Нуркен: Вот тут точно чисто!', 1.6); open(i); fx.pop(...mid(i), '#7dff9a', 12);
}
const cellAt = p => { const x = Math.floor((p.x - ox()) / L().c), y = Math.floor((p.y - oy()) / L().c); return x < 0 || y < 0 || x >= L().w || y >= L().h ? -1 : y * L().w + x; };
function down(p) { const i = cellAt(p); if (i >= 0) press = { i, t: 0, used: false }; }
function move(p) { if (press && cellAt(p) !== press.i) press = null; }
function up() { if (press && !press.used) tap(press.i); press = null; }

// ---- рисование ----
const NUM = ['', '#2f6ad0', '#1f8a52', '#d0304a', '#6a3ac0', '#b8621a', '#1a8a9a', '#3a2a52', '#5a5a7a'];
let bg = null, A = null;
function make() {
  A = { flag: sprite(['.pp...', '.pppp.', '.ppppp', '.pp...', '.k....', '.k....', 'kkk...'], { p: '#e0384f', k: '#4a2a22' }, 1, '#5a6aa0'), ice: sprite(['ccccccc', '.cWccC.', '.cWcC..', '..WcC..', '..cC...', '...C...', '...C...'], { c: '#7ad0ff', W: '#ffffff', C: '#3f8ad0' }), gift: sprite(['.y...y.', '..y.y..', 'rrryrrr', 'rrryrrr', 'yyyyyyy', 'rrryrrr', 'rrryrrr'], { r: '#e0384f', y: '#ffd25a' }) };
  bg = gradient(W, H, ['#12103c', '#1e1a54', '#2c2468', '#3a2c70'], x => {
    for (let i = 0; i < 40; i++) box(x, '#8f96d4', i * 43 % W, 16 + i * 19 % 40, 1, 1);
    for (const [a, w, h] of [[0, 30, 60], [28, 24, 46], [112, 26, 50], [136, 28, 66]]) { box(x, '#1a1444', a, 92 - h, w, 200); box(x, '#eef3ff', a - 1, 90 - h, w + 2, 3); for (let y = 100 - h; y < 86; y += 11) for (let k = 4; k < w - 6; k += 9) box(x, (k * y) % 3 ? '#e8a95c' : '#2a2058', a + k, y, 4, 6); }
    box(x, '#dfe8ff', 0, 84, W, H); box(x, '#ffffff', 0, 84, W, 3); for (let i = 0; i < 260; i++) box(x, i % 2 ? '#c6d2f4' : '#f4f8ff', i * 71 % W, 88 + i * 47 % 200, 3, 1);
  });
}
const snow = makeSnow(34, W, H, 17);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') { S.tick(dt); fx.step(dt); shake = Math.max(0, shake - dt); for (const c of cells) if (c.open && c.t > 0) c.t -= dt; if (press && !press.used && (press.t += dt) > .36) { press.used = true; const c = cells[press.i]; if (ready && !c.open) flag(press.i); } }
  ctx.drawImage(bg, 0, 0);
  if (cells.length) {
    const c = L().c, x0 = ox() + (shake > 0 ? Math.round(Math.sin(shake * 70) * 2) : 0), y0 = oy(), w = L().w * c, h = L().h * c;
    box(ctx, '#1a1444', x0 - 4, y0 - 4, w + 8, h + 8); box(ctx, '#8a5430', x0 - 3, y0 - 3, w + 6, h + 6); box(ctx, '#c08a54', x0 - 3, y0 - 3, w + 6, 1);
    cells.forEach((q, i) => {
      const x = x0 + i % L().w * c, y = y0 + Math.floor(i / L().w) * c, mx = x + c / 2, my = y + c / 2, hold = press?.i === i && !press.used;
      if (q.open && q.t <= 0) { box(ctx, '#a9b8e0', x, y, c, c); box(ctx, (i + Math.floor(i / L().w)) % 2 ? '#cbd6f2' : '#c0cdee', x, y, c - 1, c - 1); if (q.boom) { box(ctx, '#f0a0b0', x, y, c - 1, c - 1); put(ctx, A.ice, mx, my); } else if (q.n) { if (q.gift) { box(ctx, '#ffe3a0', x, y, c - 1, c - 1); box(ctx, '#e0384f', x, y, c - 1, 2); } digits(ctx, q.n, mx, my, NUM[q.n], 2); } }
      else { box(ctx, '#8fa2d8', x, y, c, c); box(ctx, hold ? '#cfdcff' : '#f4f8ff', x, y, c - 1, c - 2); box(ctx, '#ffffff', x + 1, y + 1, c - 4, 2); box(ctx, '#d3def8', x + 2, y + c - 5, c - 6, 1); if (q.flag) put(ctx, A.flag, mx + 1, my - 1 + (Math.sin(t * 4 + i) > .7 ? -1 : 0)); }
    });
  }
  ctx.globalAlpha = .2; box(ctx, '#1a2a5a', 70, 283, 22, 3); ctx.globalAlpha = 1; drawHero(ctx, 'roma', done && hud.hearts > 0 ? 'down' : 'up', 1, 81, 285);
  fx.draw(ctx); drawSnow(ctx, snow, dt, W, H, .7); if (g.ui.phase === 'play') strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" title="Сапёр" date="5 января" three="ни разу не наступить на сосульку"
    :clear-text="`Подарков откопано: ${hud.gifts} из ${g.L().gifts}!`" fail-text="Слишком много сосулек… Ещё разок?"
    done-text="Весь двор раскопан, все подарки найдены. Дверка 5 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <button class="tool" :class="{ on: flagMode }" style="left: 5%" @click="flagMode = !flagMode">{{ flagMode ? 'флажок' : 'копаю' }}</button>
    <button class="tool" style="right: 5%" :disabled="!hud.tip" @click="tip">подсказка</button>
    <template #ct>подарки {{ hud.gifts }}/{{ g.L().gifts }} · сосульки <b>{{ hud.left }}</b></template>
  </GameShell>
</template>
