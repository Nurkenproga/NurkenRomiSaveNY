<script setup>
// День 15 · «Рыбалка» на Босфоре. Тап — забросить. Вниз: увернуться от рыб, чтобы опуститься глубже (там рыба дороже).
// Задела рыбу или дно — крючок идёт вверх: теперь наоборот, собирай всех, пока есть место. Медуза отбирает двух рыбок, акула — трёх.
// Котики заказывают рыбку (+10), между забросами — одно улучшение на выбор, в пузыре — щит, в бутылке — записка от Нуркена.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, pick, canvas, clamp, box, sprite, put, gradient, sparks, useGame, strip } from './shared/kit.js';
import { makeSnow, drawSnow, mulberry, bayer } from '../pixel/util.js';
import { light, garland, catSit } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const SURF = 118; // линия воды на экране, когда крючок наверху
const KINDS = [ // от мелководья к глубине: цена, полуширина
  { id: 'a', v: 1, w: 7, from: 0 }, { id: 'b', v: 2, w: 8, from: .22 }, { id: 'c', v: 3, w: 9, from: .45 }, { id: 'd', v: 5, w: 11, from: .68 }, { id: 'gold', v: 12, w: 8, from: .8 }
];
const JELLY = { id: 'jelly', v: 0, w: 7 }, SHARK = { id: 'shark', v: 0, w: 13 }, BUBBLE = { id: 'bubble', v: 0, w: 7 }, BOTTLE = { id: 'bottle', v: 5, w: 7 };
const PERKS = {
  magnet: ['Магнит', 'рыба ловится издалека'], big: ['Большой крючок', 'ещё +4 рыбки'],
  shield: ['Щит', 'первая рыба внизу не страшна'], lure: ['Приманка', 'больше золотых рыбок']
};
const NOTES = ['Ты — мой лучший улов', 'Я бы и сам клюнул на тебя', 'Съешь сегодня что-нибудь вкусное', 'Загадай желание, рыбка слышит', 'Красивым рыбачкам везёт'];
const LEVELS = [
  { name: 'У причала', text: 'Тапни — крючок пойдёт вниз. Вниз — уворачивайся от рыб, вверх — лови всех подряд! Поймаешь, что просят котики, — ещё +10.', depth: 420, goal: 24, cap: 8, jelly: 0 },
  { name: 'Поглубже', text: 'Чем глубже, тем рыба дороже. Пузырь по пути вниз — это щит. А в бутылке бывает записка!', depth: 560, goal: 38, cap: 10, jelly: 0 },
  { name: 'Медузы', text: 'Медуза жжётся: две рыбки сорвутся с крючка.', depth: 700, goal: 50, cap: 12, jelly: .16 },
  { name: 'Тёмная вода', text: 'На глубине темно, но там золотая рыбка! И акула: увидит улов — откусит.', depth: 850, goal: 48, cap: 14, jelly: .2, shark: 1 },
  { name: 'Самое дно Босфора', text: 'Большой улов на весь двор. Котики уже заняли очередь ♥', depth: 1000, goal: 42, cap: 16, jelly: .24, shark: 2 }
];
const hud = reactive({ hearts: 3, sum: 0, on: 0, depth: 0, msg: '', shop: [] });
let mode = 'aim', hook, fish = [], got = [], cam = 0, tx = 81, casts = 3, done = false, stun = 0, haulT = 0, best = 0, perks = {}, shield = 0, order = null, bottleAt = 0, purr = 0;
const fx = sparks();
function stock() {
  const L = g.L(); fish = [];
  for (let d = 62; d < L.depth - 12; d += rnd(15, 25)) {
    const k = d / L.depth, open = KINDS.filter(q => k >= q.from && q.id !== 'gold'), jelly = d > 110 && Math.random() < L.jelly;
    const q = k > .8 && Math.random() < (perks.lure ? .34 : .12) ? KINDS[4] : open[Math.max(0, open.length - 1 - Math.floor(Math.random() * 2.2))];
    if (jelly || q) fish.push({ q: jelly ? JELLY : q, x: rnd(12, W - 12), d, vx: (Math.random() < .5 ? -1 : 1) * (jelly ? rnd(4, 9) : rnd(14, 26 + k * 22)), ph: rnd(0, 6) });
  }
  const put1 = (q, d, v = 9) => fish.push({ q, x: rnd(24, W - 24), d, vx: v * (Math.random() < .5 ? -1 : 1), ph: rnd(0, 6) });
  if (g.ui.level) for (let d = 150; d < L.depth - 60; d += 260) put1(BUBBLE, d + rnd(0, 80));
  if (g.ui.level && casts === bottleAt) put1(BOTTLE, L.depth * rnd(.4, .75), 6);
  for (let i = 0; i < (L.shark || 0); i++) put1(SHARK, L.depth * (.5 + i * .25) + rnd(-20, 20), 34);
}
function newOrder() { const id = pick(['a', 'b', 'c', 'd'].slice(0, Math.min(4, 2 + g.ui.level))); order = { id, n: id === 'd' ? 2 : 3, have: 0 }; }
function reset() { S.clear(); fx.clear(); casts = 3; done = false; got = []; stun = 0; best = 0; perks = {}; hud.big = false; purr = 0; bottleAt = 1 + Math.floor(Math.random() * 3); hud.shop = []; newOrder(); Object.assign(hud, { hearts: 3, sum: 0, on: 0, depth: 0 }); ready(); }
function ready() { mode = 'aim'; hook = { x: 112, d: 0 }; cam = 0; tx = 112; got = []; hud.on = 0; shield = perks.shield ? 1 : 0; stock(); }
const cap = () => g.L().cap + (perks.big ? 4 : 0);
function choose(k) { if (!hud.shop.length) return; perks[k] = true; hud.big = !!perks.big; hud.shop = []; sfx('power', 5); ready(); }
const g = useLevels(15, LEVELS, { reset });
const S = useGame(hud, 'fish', { g, tick: update, cast, steer: x => { tx = x; }, st: () => ({ mode, hook, fish, got, casts, done, shield, order, perks, cap: cap() }), choose });
function cast() { if (mode !== 'aim' || done) return; mode = 'down'; casts--; hud.hearts = casts; sfx('throw'); }
function turn() { mode = 'up'; sfx('jump'); best = Math.max(best, hook.d); }
function update(dt) {
  S.tick(dt); fx.step(dt); stun = Math.max(0, stun - dt); purr = Math.max(0, purr - dt);
  for (const f of fish) { f.ph += dt; f.x += f.vx * dt; if (f.x < f.q.w) f.vx = Math.abs(f.vx); if (f.x > W - f.q.w) f.vx = -Math.abs(f.vx); }
  if (mode === 'haul') { // улов по одному падает в ведро
    if ((haulT -= dt) <= 0) { const q = got.shift(); if (q) { hud.sum += q.v; if (order && q.id === order.id && ++order.have >= order.n) { hud.sum += 10; purr = 2; S.say('Заказ котиков! +10'); sfx('meow'); newOrder(); } if (q.id === 'bottle') S.say('Нуркен: ' + pick(NOTES) + ' ♥', 2.6); hud.on = got.length; sfx(q.id === 'gold' ? 'gold' : 'coin'); fx.pop(100, 92, q.id === 'gold' ? '#ffd25a' : '#9fe8ff', 6); haulT = .11; } else over(); }
    return;
  }
  if (mode === 'aim' || mode === 'shop' || done) return;
  if (!stun) hook.x += clamp((tx - hook.x) * 9, -150, 150) * dt; hook.x = clamp(hook.x, 5, W - 5);
  const L = g.L(), full = got.length >= cap();
  if (mode === 'down') { hook.d += (105 + hook.d * .05) * dt; if (hook.d >= L.depth) { S.say('Самое дно! Теперь вверх'); turn(); } }
  else hook.d -= (full ? 260 : stun ? 20 : 72 + hook.d * .02) * dt;
  hud.depth = Math.round(hook.d / 10); cam = Math.max(0, hook.d - (mode === 'down' ? 40 : 70)) * .25 + cam * .75;
  for (const f of fish) {
    const reach = mode === 'up' && perks.magnet && f.q.v ? 7 : 0;
    if (f.q.id === 'shark' && mode === 'up' && got.length && !f.fed && Math.abs(f.d - hook.d) < 70) { f.vx += Math.sign(hook.x - f.x) * 90 * dt; f.vx = clamp(f.vx, -58, 58); f.d += clamp(hook.d - f.d, -1, 1) * 16 * dt; f.hot = true; }
    if (f.out || Math.abs(f.d - hook.d) > 7 + reach || Math.abs(f.x - hook.x) > f.q.w + 3 + reach) continue;
    if (f.q.id === 'bubble') { if (mode === 'down') { f.out = true; shield = 1; sfx('power', 6); fx.pop(f.x, SURF + f.d - cam, '#c8f4ff', 12); S.say('Щит!', .8); } continue; }
    if (f.q.id === 'shark' && mode === 'up') { if (!f.fed) { f.fed = true; f.vx = Math.sign(f.x - hook.x || 1) * 60; const n = got.splice(-3).length; hud.on = got.length; if (n) { stun = .4; sfx('hit'); fx.pop(hook.x, SURF + hook.d - cam, ['#ffffff', '#9fd8ff'], 16); S.say('Ам! Акула съела ' + (n === 1 ? 'рыбку' : n + ' рыбки')); } } continue; }
    if (mode === 'down' && shield) { shield = 0; f.out = f.q.id !== 'shark'; if (!f.out) { f.fed = true; } sfx('crack'); fx.pop(hook.x, SURF + hook.d - cam, '#c8f4ff', 14); S.say('Щит спас!', .8); continue; }
    if (f.q.id === 'shark') { if (!f.fed) { S.say('Акула! Вверх'); sfx('wrong'); f.fed = true; turn(); } continue; }
    if (f.q.id === 'jelly') { if (mode === 'down') { f.out = true; sfx('wrong'); S.say('Ай, медуза! Вверх'); turn(); } else if (!stun && !full) { f.out = true; stun = .6; const n = got.splice(-2).length; hud.on = got.length; sfx('wrong'); fx.pop(hook.x, SURF + hook.d - cam, '#ff9ae0', 14); S.say(n ? 'Ай! Рыбки сорвались' : 'Ай, жжётся!'); } continue; }
    if (full) continue;
    f.out = true; got.push(f.q); hud.on = got.length; sfx(f.q.id === 'gold' ? 'gold' : 'pop'); fx.pop(f.x, SURF + f.d - cam, '#bfe8ff', 6); if (f.q.id === 'gold') S.say('Золотая рыбка!'); if (got.length === cap()) S.say('Крючок полный!');
    if (mode === 'down') turn();
  }
  fish = fish.filter(f => !f.out);
  if (mode === 'up' && hook.d <= 0) { hook.d = 0; cam = 0; mode = 'haul'; haulT = .3; sfx('splat'); if (!got.length) S.say('Пусто… Бывает!'); }
}
function over() {
  const L = g.L(), k = hud.sum / L.goal;
  if (casts > 0 && k < 1.6) { mode = 'shop'; const free = Object.keys(PERKS).filter(q => !perks[q]).sort(() => Math.random() - .5); hud.shop = free.slice(0, 2); return; }
  done = true; mode = 'aim';
  if (k >= 1) { S.say('Котики сыты!'); sfx('meow'); } S.later(() => k >= 1 ? g.clear(k >= 1.6 ? 3 : k >= 1.25 ? 2 : 1) : g.fail(), 1.1);
}

// ---- рисование: Босфор сверху донизу ----
let sea = null, sky = null, floor = null, A = null;
// рыбка: два кадра хвоста — последние три столбца сжимаются
function swim(rows, pal, out) { const w = Math.max(...rows.map(q => q.length)), a = rows.map(q => q.padEnd(w, '.')); return [a, a.map(q => q.slice(0, w - 3) + q[w - 2] + q[w - 1] + '.')].map(q => sprite(q, pal, 1, out)); }
function make() {
  const K = { k: '#140e1c', w: '#ffffff' };
  A = {
    a: swim(['.....ff.......', '...oooooo....o', '.oooooooooo.oo', 'okossssssoooo.', '.whhhhhhhho.oo', '...hhhhhh....o', '.....ff.......'], { ...K, o: '#6f9ee8', s: '#3f6cc0', h: '#e8f4ff', f: '#4a7ad0' }),
    b: swim(['....ffff.......', '...ooooooo....f', '..ooooossooo.ff', '.okoooooossooff', 'oooooooooooooff', '.whhhhhhhooo.ff', '...hhhhhh.....f', '....ff.ff......'], { ...K, o: '#ff8a4a', s: '#ffc070', h: '#ffe6c0', f: '#e0504a' }),
    c: swim(['.....ffff.......', '...ooosoosoo...f', '..oosoosoosooo.f', '.okoosoosoosooff', 'ooooooooooooooff', '.wwhhhhhhhhoo.ff', '...hhhhhhhh....f', '.....ff...f.....'], { ...K, o: '#3fc49a', s: '#1c7a70', h: '#e4fff0', f: '#2a9a8a' }),
    d: swim(['......fffff.......', '....ooooooooo....f', '..oooossooossoo.ff', '.oooooossooossooff', 'okkoooooossooosoff', 'okwooooooooooooff.', 'ooooohhhhhhooooff.', '.rrhhhhhhhhhoo.fff', '...hhhhhhhhh....ff', '.....ff..fff......'], { ...K, o: '#9a6cf0', s: '#d09cff', h: '#f0e2ff', f: '#6a3cc8', r: '#ff8ab8' }),
    gold: swim(['....y.y.y......', '....yyyyy......', '...ooooooo....f', '..oooohhoooo.ff', '.okooooohhoooff', 'oooooooooooooff', '.phhhhhhhooo.ff', '...hhhhhhh....f', '.....ff........'], { ...K, o: '#ffc42e', h: '#fff4b0', f: '#ff8a2e', y: '#fff0a0', p: '#ff9ab0' }, '#6a3a08'),
    shark: swim(['............oo..............', '...........ooo..............', '..........oooo............oo', '....ooooooooooooooo......oo.', '..ooooooooooooooooooo...ooo.', '.okkooooogogooooooooooooooo.', 'oowkoooooogogoooooooooooooo.', 'ooooooooogogoooooooooooooo..', '.rtrtrtwwwwwwwoooooooo..ooo.', '..trtrwwwwwwwwwwwoo......ooo', '...wwwwwwwooowww..........oo', '..........ooo...............', '...........oo...............'], { ...K, o: '#7088a8', g: '#3f526e', t: '#ffffff', r: '#c03048' }),
    hook: sprite(['.sss.', '.s.s.', '.sss.', '..s..', '..s..', '..s..', 's.s..', 'ss..s', 's...s', '.sss.'], { s: '#fff2c8' }),
    bottle: sprite(['...bb...', '...bb...', '..gggg..', '.ggggggg', '.gwwwwgg', '.gwrrwgg', '.gwwwwgg', '.ggggggg', '..ggggg.'], { b: '#c8905a', g: '#6ad0a0', w: '#fff6e0', r: '#e0384f' }),
    bubble: canvas(19, 19, x => { for (let j = 0; j < 19; j++) for (let i = 0; i < 19; i++) { const q = Math.hypot(i - 9, j - 9); if (q > 9) continue; box(x, q > 8 ? '#e8fbff' : 'rgba(160,220,255,.28)', i, j, 1, 1); } box(x, '#fff', 5, 4, 3, 2); box(x, '#fff', 4, 6, 1, 2); }),
    cats: [catSit(0, 1), catSit(1, 2)], catsZ: [catSit(0, 1, true), catSit(1, 2, true)]
  };
  A.jelly = [0, 1].map(q => sprite(['...pppppp...', '..pPPppppp..', '.pPPpppppp..', '.pPppppppPp.', 'ppppppppppp.', 'mmmmmmmmmmm.', ...(q ? ['.p.p.p.p.p..', '..p.p.p.p...', '..p.p.p.p...', '.p...p...p..'] : ['.p.p.p.p.p..', '.p.p.p.p.p..', 'p.p.p.p.p...', 'p...p...p...'])], { p: '#ff7ad0', P: '#ffe2f6', m: '#c83aa0' }, 1, '#5a1a5a'));
  const R = mulberry(15);
  sea = gradient(W, 1340, ['#3fa8cc', '#2f86bc', '#236aa4', '#1c5290', '#163e78', '#112c5e', '#0c1f48', '#081534', '#050c22'], x => {
    for (let i = 0; i < 7; i++) { const a = 4 + i * 25; for (let j = 0; j < 330; j++) { const w = 7 + j * .05, k = .24 * (1 - j / 330); for (let e = 0; e < w; e++) if (bayer(a + e, j) < k * 2.6) box(x, 'rgba(214,248,255,.2)', a + e - j * .12, j, 1, 1); } } // лучи солнца
    // затонувший город и корабль — силуэты на разной глубине
    const col = (a, y, h, c) => { box(x, c, a - 3, y - h, 13, 3); box(x, c, a - 1, y - h + 3, 9, 2); for (let e = 0; e < 7; e += 2) box(x, c, a + e, y - h + 5, 1, h); box(x, c, a, y - h + 5, 7, h); box(x, c, a - 3, y, 13, 4); };
    const S1 = 'rgba(12,40,92,.55)'; for (let i = -40; i <= 40; i++) box(x, S1, 81 + i, 392 + Math.abs(i) * .05 + (i > 28 ? -(i - 28) * .9 : 0), 1, 20 - Math.abs(i) * .28); box(x, S1, 74, 338, 3, 56); box(x, S1, 98, 352, 2, 40); for (let i = 0; i < 26; i++) box(x, S1, 77, 344 + i, 20 - Math.abs(i - 13) * .7, 1); for (let i = 0; i < 24; i++) if (i % 6 < 4) box(x, 'rgba(150,200,240,.13)', 55 + i * 2, 398, 1, 3);
    const S2 = 'rgba(80,120,200,.2)'; col(28, 700, 78, S2); col(60, 706, 56, S2); col(112, 698, 86, S2); box(x, S2, 22, 616, 108, 6); for (let i = 0; i < 30; i++) box(x, S2, 38 + i * 1.3, 612 - i * .5, 80 - i * 2.4, 1); col(20, 990, 60, 'rgba(110,130,220,.16)'); col(124, 1000, 74, 'rgba(110,130,220,.16)');
    // скалы с кораллами и водорослями по бокам
    for (const d of [0, 1]) for (let j = 40; j < 1330; j++) { const w = (3 + 4 * Math.abs(Math.sin(j / 37 + d * 2)) + 3 * Math.abs(Math.sin(j / 11 + d))) * Math.min(1, Math.sqrt((j - 39) / 34)); for (let e = 0; e < w; e++) box(x, e > w - 1.6 ? 'rgba(150,200,240,.3)' : (e * 3 + j) % 7 < 2 ? 'rgba(20,34,74,.95)' : 'rgba(12,24,58,.95)', d ? W - 1 - e : e, j, 1, 1); }
    const CC = ['#ff6a8a', '#ffb04a', '#c86af0', '#4ad0b0', '#ff8ad0']; for (let i = 0; i < 46; i++) { const j = 70 + i * 27, d = i % 2, a = d ? W - 9 : 7, c = CC[i * 3 % 5]; x.globalAlpha = .95 - j / 2200; if (i % 3) for (const [e, h] of [[0, 7], [-2, 5], [2, 4], [4, 6]]) { box(x, c, a + (d ? -e : e), j - h, 1, h); box(x, '#ffffff', a + (d ? -e : e), j - h, 1, 1); } else { for (let q = 0; q < 5; q++) box(x, c, a - 5 + q, j - 2 - q, 11 - q * 2, 1); box(x, 'rgba(255,255,255,.5)', a - 1, j - 5, 2, 1); } x.globalAlpha = 1; }
  });
  floor = canvas(W, 150, x => { // дно: песок, амфора, сундук, звезда
    for (let i = 0; i < W; i++) { const h = 12 + Math.sin(i / 13) * 3 + Math.sin(i / 5) * 1; for (let j = 0; j < 150 - 0; j++) { const y = 20 - h + j; if (y >= 150) break; box(x, j === 0 ? '#ffe0a8' : bayer(i, y) < j / 60 ? '#7a6078' : '#b8946e', i, y, 1, 1); } }
    box(x, '#140e1c', 96, 1, 24, 17); box(x, '#8a4a2a', 97, 7, 22, 10); box(x, '#b86a3a', 97, 2, 22, 6); box(x, '#ffd25a', 97, 7, 22, 2); box(x, '#ffd25a', 106, 6, 4, 6); for (const a of [99, 115]) box(x, '#ffd25a', a, 2, 2, 15); for (let i = 0; i < 9; i++) box(x, i % 2 ? '#ffd25a' : '#fff0a8', 90 + i * 4, 17 + i % 3, 3, 2);
    box(x, '#140e1c', 32, 3, 12, 14); box(x, '#d8784a', 33, 5, 10, 11); box(x, '#d8784a', 35, 0, 6, 5); box(x, '#ffb080', 34, 6, 2, 8); box(x, '#8a3a2a', 33, 9, 10, 1); box(x, '#ff7a5a', 58, 15, 7, 2); box(x, '#ff7a5a', 60, 12, 3, 8);
  });
  sky = gradient(W, SURF, ['#1c1656', '#43307c', '#8a4c8c', '#e07a80', '#ffb07a', '#ffd89a'], x => {
    for (let i = 0; i < 34; i++) box(x, i % 4 ? '#b8b4f0' : '#fff', i * 37 % W, 15 + i * 23 % 34, 1, 1);
    for (let j = -10; j <= 10; j++) { const w = Math.sqrt(100 - j * j); box(x, j < -2 ? '#fff6d0' : '#ffe4a0', 78 - w, 98 + j, w * 2, 1); }
    for (const [a, b, w] of [[4, 40, 34], [60, 54, 44], [104, 36, 30], [20, 66, 26]]) for (let k = 0; k < 4; k++) box(x, k ? '#c87098' : '#ffb8b0', a + k * 3, b + k, w - k * 7, 1);
    for (let i = 0; i < W; i++) box(x, '#6a4488', i, SURF - 14 - 6 * Math.abs(Math.sin(i / 26)) - 2 * Math.sin(i / 7), 1, 30);
    const M = '#2a1a56', E = '#e08090'; for (let i = 0; i < 24; i++) { const h = 7 + (i * 11 % 9); box(x, M, i * 7, SURF - h, 7, h); box(x, '#fff0f0', i * 7, SURF - h, 7, 1); }
    for (const [cx, q, b] of [[38, 14, 24], [20, 7, 14], [57, 7, 14]]) { for (let y = 0; y < q; y++) { const w = Math.round(Math.sqrt(q * q - (q - y) ** 2)); box(x, M, cx - w, SURF - b - q + y, w * 2, 1); box(x, E, cx + w - 2, SURF - b - q + y, 1, 1); } box(x, M, cx - q, SURF - b, q * 2, b); box(x, '#ffd86a', cx, SURF - b - q - 5, 1, 5); }
    for (const [m, h] of [[9, 52], [24, 44], [52, 44], [66, 52]]) { box(x, M, m, SURF - h, 3, h); box(x, E, m + 2, SURF - h, 1, h); box(x, M, m - 1, SURF - h + 13, 5, 2); box(x, M, m - 1, SURF - h + 26, 5, 2); box(x, M, m + 1, SURF - h - 6, 1, 6); }
    for (let i = 0; i < 44; i++) box(x, '#ffcf7a', R() * W, SURF - 2 - R() * 13, 1, 1);
  });
}
const snow = makeSnow(26, W, SURF, 15);
function draw(ctx, t, dt) {
  if (!sea) make();
  if (g.ui.phase === 'play') update(dt);
  const y0 = Math.round(SURF - cam), dep = g.L().depth, deep = clamp((cam - 330) / 420, 0, 1);
  ctx.drawImage(sea, 0, y0);
  // стайки вдали и планктон
  for (let k = 0; k < 7; k++) { const y = y0 + 90 + k * 140; if (y < -20 || y > H + 20) continue; const x = (t * (7 + k % 3 * 3) * (k % 2 ? 1 : -1) + k * 71 + 4000) % 220 - 30; for (let i = 0; i < 7; i++) { const a = x + i * 7 % 23, b = y + i * 5 % 17 + Math.sin(t * 2 + i) * 1.5; box(ctx, 'rgba(170,215,255,.2)', a, b, 4, 2); box(ctx, 'rgba(170,215,255,.2)', a + (k % 2 ? -1 : 4), b - 1, 1, 4); } }
  for (let i = 0; i < 30; i++) { const d = (i * 97 + 1400 - t * 12) % 1300, y = y0 + d + 8; if (y < 0 || y > H) continue; box(ctx, d > 640 ? (i % 2 ? '#7affd8' : '#9ab0ff') : 'rgba(210,240,255,.45)', (i * 53 + Math.sin(t + i) * 4 + W) % W, y, d > 640 ? 1 : 2, d > 640 ? 1 : 2); if (d > 640) light(ctx, (i * 53 + Math.sin(t + i) * 4 + W) % W, y, 6, '#4ad0ff', .35 + .25 * Math.sin(t * 3 + i)); }
  if (y0 > 0) { ctx.drawImage(sky, 0, y0 - SURF);
    if (y0 >= SURF - 4) { drawSnow(ctx, snow, dt, W, SURF, .8); for (let i = 0; i < 3; i++) { const a = (t * 9 + i * 63) % 210 - 20, b = 46 + i * 11 + Math.sin(t + i) * 3, w = Math.sin(t * 6 + i * 2) > 0; box(ctx, '#fff', a, b, 2, 1); box(ctx, '#fff', a - 3, b + (w ? -1 : 1), 3, 1); box(ctx, '#fff', a + 2, b + (w ? -1 : 1), 3, 1); } } // чайки
    for (let i = 0; i < 9; i++) box(ctx, 'rgba(255,228,160,.55)', 78 - 9 + i % 3 * 5 + Math.sin(t * 2 + i) * 4, y0 + 2 + i * 3, 9 - i * .7, 1); } // солнечная дорожка
  for (let x = 0; x < W; x++) { const h = Math.sin(x * .13 + t * 2) + Math.sin(x * .05 - t) * 1.2; box(ctx, '#e8fbff', x, y0 + h, 1, 1); box(ctx, 'rgba(150,220,240,.6)', x, y0 + h + 1, 1, 2); }
  const by = y0 + dep + 6; if (by < H) { ctx.drawImage(floor, 0, by); for (const x of [16, 52, 74, 138]) for (let k = 0; k < 15; k++) { box(ctx, '#1c5a4a', x + Math.sin(k * .5 + t * 1.8 + x) * 2.4 - 1, by + 14 - k * 2, 3, 2); box(ctx, '#3fae78', x + Math.sin(k * .5 + t * 1.8 + x) * 2.4, by + 14 - k * 2, 1, 2); } light(ctx, 108, by + 8, 24, '#ffd25a', .3 + .1 * Math.sin(t * 3)); }
  if (deep > 0) { ctx.globalAlpha = deep * .35; box(ctx, '#020617', 0, 0, W, H); ctx.globalAlpha = 1; }
  const tail = f => A[f.q.id][Math.floor(t * (4 + Math.abs(f.vx) * .12) + f.ph) & 1];
  for (const f of fish) {
    const y = y0 + f.d; if (y < -14 || y > H + 14) continue; const b = Math.sin(f.ph * 3) * 1.5, id = f.q.id;
    if (id === 'gold') { light(ctx, f.x, y, 22, '#ffd25a', .7); box(ctx, '#fff', f.x + Math.sin(t * 5 + f.ph) * 9, y - 6 + Math.cos(t * 4) * 4, 1, 1); } else if (id === 'jelly') light(ctx, f.x, y, 22, '#ff7ad0', .5 + .15 * Math.sin(t * 3 + f.ph)); else if (id === 'bottle') light(ctx, f.x, y, 18, '#7dffb8', .5); else if (deep) light(ctx, f.x, y, 13, '#5a8aff', deep * .4);
    if (id === 'bubble') put(ctx, A.bubble, f.x, y + b * 2); else if (id === 'bottle') put(ctx, A.bottle, f.x, y + b, { rot: Math.sin(f.ph * 2) * .3 }); else if (id === 'jelly') put(ctx, A.jelly[Math.floor(t * 3 + f.ph) & 1], f.x, y + b * 1.6);
    else put(ctx, tail(f), f.x, y + b, { flip: f.vx > 0 });
    if (order && id === order.id && g.ui.phase === 'play') { const q = y - 9 + Math.sin(t * 6) * 1; for (let i = 0; i < 4; i++) box(ctx, '#140e1c', f.x - 4 + i, q - 3 + i, 9 - i * 2, 2); for (let i = 0; i < 3; i++) box(ctx, '#ffe27a', f.x - 2 + i, q - 2 + i, 5 - i * 2, 1); } // нужна котикам
    if (id === 'shark' && f.hot && !f.fed && mode === 'up') { box(ctx, '#ff4a5a', f.x - 1, y - 16, 3, 6); box(ctx, '#ff4a5a', f.x - 1, y - 9, 3, 2); }
  }
  if (y0 > 0) { // причал: Рома с удочкой, котики, фонарь
    const p = y0 - 14; for (const x of [116, 150]) { box(ctx, '#1a1024', x - 1, p, 8, 46); box(ctx, '#7a4a34', x, p, 6, 45); box(ctx, '#a86a48', x, p, 2, 45); box(ctx, '#3f8a6a', x, y0 + 4, 6, 3); } box(ctx, '#1a1024', 98, p - 1, 66, 9); for (let x = 99; x < W; x += 9) { box(ctx, '#c08850', x, p, 8, 6); box(ctx, '#8a5a34', x, p + 5, 8, 1); } for (let x = 99; x < W; x++) box(ctx, '#fff', x, p - 1, 1, 2 + (x * 5 % 7 < 2 ? 1 : 0));
    box(ctx, '#1a1024', 157, p - 44, 3, 44); box(ctx, '#5a4a7a', 158, p - 44, 1, 44); box(ctx, '#1a1024', 153, p - 53, 10, 10); box(ctx, '#ffe9a8', 154, p - 52, 8, 8); light(ctx, 158, p - 48, 34, '#ffb35c', .55); if (y0 > 60) garland(ctx, t, 100, 158, p - 48, { sag: 7, span: 58, step: 9 });
    put(ctx, t % 4 < .15 ? A.catsZ[0] : A.cats[0], 150, p - 8 - (purr || mode === 'haul' ? Math.abs(Math.sin(t * 9)) * 4 : 0)); put(ctx, (t + 2) % 5 < .15 ? A.catsZ[1] : A.cats[1], 139, p - 8 - (purr || mode === 'haul' ? Math.abs(Math.cos(t * 9)) * 4 : 0));
    drawHero(ctx, 'roma', 'left', 1, 122, p + 1); const bend = mode === 'up' ? 3 + Math.sin(t * 14) : 0; for (let k = 0; k < 26; k++) { box(ctx, '#5a3018', 113 - k, p - 14 - k * .9 + bend * (k / 26) ** 2, 2, 2); box(ctx, '#e0a868', 113 - k, p - 14 - k * .9 + bend * (k / 26) ** 2, 2, 1); }
    box(ctx, '#1a1024', 100, p - 11, 13, 12); box(ctx, '#5a7ad0', 101, p - 10, 11, 10); box(ctx, '#9ac0ff', 101, p - 10, 11, 2); box(ctx, '#3f58a8', 109, p - 8, 3, 8); for (let i = 0; i < Math.min(4, Math.ceil(hud.sum / 9)); i++) { box(ctx, '#1a1024', 101 + i * 3, p - 15 + i % 2, 3, 5); box(ctx, ['#6f9ee8', '#ff8a4a', '#3fc49a', '#9a6cf0'][i], 101 + i * 3, p - 14 + i % 2, 2, 4); }
  }
  if (hook && mode !== 'shop') { // леска и крючок с уловом
    const hy = y0 + hook.d + (mode === 'aim' ? -4 + Math.sin(t * 2) * 2 : 0), ty = y0 - 14 - 14 - 23, ax = 88;
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax + .5, Math.max(-5, ty)); ctx.lineTo(Math.round(hook.x) + .5, Math.round(hy)); ctx.stroke();
    if (deep) { ctx.globalAlpha = deep * .16; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); const q = mode === 'down' ? 1 : -1; ctx.moveTo(hook.x, hy); ctx.lineTo(hook.x - 34, hy + q * 90); ctx.lineTo(hook.x + 34, hy + q * 90); ctx.fill(); ctx.globalAlpha = 1; }
    got.forEach((q, i) => { const im = q.id === 'bottle' ? A.bottle : A[q.id][Math.floor(t * 9 + i) & 1]; put(ctx, im, hook.x + (i % 2 ? 6 : -6), hy + 9 + Math.floor(i / 2) * 5, { rot: 1.57 + Math.sin(t * 8 + i) * .25 }); });
    if (mode !== 'haul') { light(ctx, hook.x, hy + 3, deep ? 40 : 22, '#fff2c0', .45); if (perks.magnet && mode === 'up') for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + t * 2; box(ctx, i % 2 ? '#ff8ab8' : '#fff', hook.x + Math.cos(a) * 17, hy + 3 + Math.sin(a) * 12, 1, 1); } put(ctx, A.hook, hook.x, hy + 3); if (shield) put(ctx, A.bubble, hook.x, hy + 3, { k: 1 }); }
  }
  fx.draw(ctx);
  if (g.ui.phase === 'play') {
    strip(ctx); const k = hud.sum / g.L().goal; box(ctx, '#0a0820', 6, 17, 70, 6); box(ctx, k >= 1.6 ? '#7dff9a' : k >= 1 ? '#ffd25a' : '#ff8a5a', 7, 18, Math.min(1, k / 1.6) * 68, 4); box(ctx, 'rgba(255,255,255,.4)', 7, 18, Math.min(1, k / 1.6) * 68, 1); box(ctx, '#ffffff', 7 + 68 / 1.6, 17, 1, 6);
    if (order) { box(ctx, '#140e1c', 107, 16, 52, 14); box(ctx, '#fff6e0', 108, 17, 50, 12); put(ctx, A[order.id][0], 119, 23); for (let i = 0; i < order.n; i++) { box(ctx, '#140e1c', 131 + i * 8, 20, 6, 6); box(ctx, i < order.have + got.filter(q => q.id === order.id).length ? '#3fae78' : '#d8c8b8', 132 + i * 8, 21, 4, 4); } }
  }
}
const icons = { magnet: 'heart', big: 'gift', shield: 'spark', lure: 'spark' };
function down(p) { tx = p.x; cast(); }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Рыбалка" date="3 января" :three="`наловить на ${Math.ceil(g.L().goal * 1.6)} очков за три заброса`"
    :clear-text="`Улов: ${hud.sum}! Котики мурчат хором.`" fail-text="Котикам не хватило рыбки… Закинем ещё?"
    done-text="Весь Босфор знает, кто тут главный рыбак. Дверка 3 января пройдена."
    @down="down" @move="p => tx = p.x" @win="emit('win')" @exit="emit('exit')">
    <template #ct>забросов {{ hud.hearts }} · {{ hud.on }}/{{ g.L().cap + (hud.big ? 4 : 0) }} · улов <b>{{ hud.sum }}/{{ g.L().goal }}</b></template>
    <div v-if="hud.shop.length" class="shop"><div class="t">Улучшим удочку?</div>
      <button v-for="k in hud.shop" :key="k" @click="choose(k)"><PixIcon :n="icons[k]" /><b>{{ PERKS[k][0] }}</b><small>{{ PERKS[k][1] }}</small></button></div>
  </GameShell>
</template>

<style scoped>
:deep(.msg) { top: calc(var(--p) * 33); }
.shop { position: absolute; left: 0; right: 0; top: calc(var(--p) * 142); display: flex; flex-wrap: wrap; justify-content: center; gap: calc(var(--p) * 4); z-index: 3; }
.shop .t { padding: calc(var(--p) * 2) calc(var(--p) * 4); margin: 0 calc(var(--p) * 20); background: rgba(20, 14, 48, .9); font-size: calc(var(--p) * 4.4); color: #ffe27a; text-shadow: 0 var(--p) 0 #05030c; }
.shop button { width: calc(var(--p) * 68); display: flex; flex-direction: column; align-items: center; gap: calc(var(--p) * 2.5); font: inherit; padding: calc(var(--p) * 5) calc(var(--p) * 3); background: rgba(20, 14, 48, .96); color: #efe6ff; border: calc(var(--p) * 1) solid #f2c46b; cursor: pointer; }
.shop b { font-weight: normal; font-size: calc(var(--p) * 3.8); color: #ffd86b; line-height: 1.5; } .shop small { font-size: calc(var(--p) * 3); line-height: 1.6; } .shop button > :first-child { font-size: calc(var(--p) * 8); color: #ff8ab8; }
</style>
