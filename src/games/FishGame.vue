<script setup>
// День 15 · «Рыбалка» на Босфоре. Тап — забросить. Вниз: увернуться от рыб, чтобы опуститься глубже (там рыба дороже).
// Задела рыбу или дно — крючок идёт вверх: теперь наоборот, собирай всех, пока есть место. Медуза отбирает двух рыбок.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, clamp, box, sprite, put, gradient, sparks, useGame, strip } from './shared/kit.js';
import { glow, makeSnow, drawSnow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const SURF = 118; // линия воды на экране, когда крючок наверху
const KINDS = [ // от мелководья к глубине: цена, полуширина
  { id: 'a', v: 1, w: 7, from: 0 }, { id: 'b', v: 2, w: 8, from: .22 }, { id: 'c', v: 3, w: 9, from: .45 }, { id: 'd', v: 5, w: 11, from: .68 }, { id: 'gold', v: 12, w: 8, from: .8 }
];
const LEVELS = [
  { name: 'У причала', text: 'Тапни — крючок пойдёт вниз. Уворачивайся от рыб, чтобы опуститься глубже. А на пути вверх лови всех подряд!', depth: 420, goal: 16, cap: 8, jelly: 0 },
  { name: 'Поглубже', text: 'Чем глубже, тем рыба дороже. Котики рассчитывают на тебя!', depth: 560, goal: 28, cap: 10, jelly: 0 },
  { name: 'Медузы', text: 'Медуза жжётся: две рыбки сорвутся с крючка.', depth: 700, goal: 36, cap: 12, jelly: .16 },
  { name: 'Тёмная вода', text: 'На глубине темно, зато там плавает золотая рыбка!', depth: 850, goal: 35, cap: 14, jelly: .2 },
  { name: 'Самое дно Босфора', text: 'Большой улов на весь двор. Котики уже заняли очередь ♥', depth: 1000, goal: 43, cap: 16, jelly: .24 }
];
const hud = reactive({ hearts: 3, sum: 0, on: 0, depth: 0, msg: '' });
let mode = 'aim', hook, fish = [], got = [], cam = 0, tx = 81, casts = 3, done = false, stun = 0, haulT = 0, best = 0;
const fx = sparks();
function stock() {
  const L = g.L(); fish = [];
  for (let d = 62; d < L.depth - 12; d += rnd(15, 25)) {
    const k = d / L.depth, open = KINDS.filter(q => k >= q.from && q.id !== 'gold'), jelly = d > 110 && Math.random() < L.jelly;
    const q = jelly ? { id: 'jelly', v: 0, w: 7 } : k > .8 && Math.random() < .12 ? KINDS[4] : open[Math.max(0, open.length - 1 - Math.floor(Math.random() * 2.2))];
    fish.push({ q, x: rnd(12, W - 12), d, vx: (Math.random() < .5 ? -1 : 1) * (jelly ? rnd(4, 9) : rnd(14, 26 + k * 22)), ph: rnd(0, 6) });
  }
}
function reset() { S.clear(); fx.clear(); casts = 3; done = false; got = []; stun = 0; best = 0; Object.assign(hud, { hearts: 3, sum: 0, on: 0, depth: 0 }); ready(); }
function ready() { mode = 'aim'; hook = { x: 112, d: 0 }; cam = 0; tx = 112; got = []; hud.on = 0; stock(); }
const g = useLevels(15, LEVELS, { reset });
const S = useGame(hud, 'fish', { g, cast, steer: x => { tx = x; }, st: () => ({ mode, hook, fish, got, casts, done }) });
function cast() { if (mode !== 'aim' || done) return; mode = 'down'; casts--; hud.hearts = casts; sfx('throw'); }
function turn() { mode = 'up'; sfx('jump'); best = Math.max(best, hook.d); }
function update(dt) {
  S.tick(dt); fx.step(dt); stun = Math.max(0, stun - dt);
  for (const f of fish) { f.ph += dt; f.x += f.vx * dt; if (f.x < f.q.w) f.vx = Math.abs(f.vx); if (f.x > W - f.q.w) f.vx = -Math.abs(f.vx); }
  if (mode === 'haul') { // улов по одному падает в ведро
    if ((haulT -= dt) <= 0) { const q = got.shift(); if (q) { hud.sum += q.v; hud.on = got.length; sfx(q.id === 'gold' ? 'gold' : 'coin'); fx.pop(100, 92, q.id === 'gold' ? '#ffd25a' : '#9fe8ff', 6); haulT = .11; } else over(); }
    return;
  }
  if (mode === 'aim' || done) return;
  if (!stun) hook.x += clamp((tx - hook.x) * 9, -150, 150) * dt; hook.x = clamp(hook.x, 5, W - 5);
  const L = g.L(), full = got.length >= L.cap;
  if (mode === 'down') { hook.d += (105 + hook.d * .05) * dt; if (hook.d >= L.depth) { S.say('Самое дно! Теперь вверх'); turn(); } }
  else hook.d -= (full ? 260 : stun ? 20 : 72 + hook.d * .02) * dt;
  hud.depth = Math.round(hook.d / 10); cam = Math.max(0, hook.d - (mode === 'down' ? 40 : 70)) * .25 + cam * .75;
  for (const f of fish) {
    if (f.out || Math.abs(f.d - hook.d) > 7 || Math.abs(f.x - hook.x) > f.q.w + 3) continue;
    if (f.q.id === 'jelly') { if (mode === 'down') { f.out = true; sfx('wrong'); S.say('Ай, медуза! Вверх'); turn(); } else if (!stun && !full) { f.out = true; stun = .6; const n = got.splice(-2).length; hud.on = got.length; sfx('wrong'); fx.pop(hook.x, SURF + hook.d - cam, '#ff9ae0', 14); S.say(n ? 'Ай! Рыбки сорвались' : 'Ай, жжётся!'); } continue; }
    if (full) continue;
    f.out = true; got.push(f.q); hud.on = got.length; sfx(f.q.id === 'gold' ? 'gold' : 'pop'); fx.pop(f.x, SURF + f.d - cam, '#bfe8ff', 6); if (f.q.id === 'gold') S.say('Золотая рыбка!'); if (got.length === L.cap) S.say('Крючок полный!');
    if (mode === 'down') turn();
  }
  fish = fish.filter(f => !f.out);
  if (mode === 'up' && hook.d <= 0) { hook.d = 0; cam = 0; mode = 'haul'; haulT = .3; sfx('splat'); if (!got.length) S.say('Пусто… Бывает!'); }
}
function over() {
  const L = g.L(), k = hud.sum / L.goal;
  if (casts > 0 && k < 1.6) return ready();
  done = true; mode = 'aim';
  if (k >= 1) { S.say('Котики сыты!'); sfx('meow'); } S.later(() => k >= 1 ? g.clear(k >= 1.6 ? 3 : k >= 1.25 ? 2 : 1) : g.fail(), 1.1);
}

// ---- рисование ----
let sea = null, sky = null, A = null;
function make() {
  const F = ['.....oo....', '..oooooo..o', '.oooooooooo', 'okoooooooo.', '.oohhhoooo.', '..hhhhho..o', '....oo.....'];
  const f = (o, h, s = 1) => sprite(F, { o, h, k: '#140e1c' }, s);
  A = {
    a: f('#8fb4e8', '#dfeeff'), b: f('#ff9a5a', '#ffe0b0'), c: f('#5cd0b0', '#d0ffe8'), gold: f('#ffd23a', '#fff6c0'),
    d: sprite(['......ooo.....', '..ooooooooo..o', '.ooooooooooooo', 'okoooooooooooo', 'oooohhhhooooo.', '.whhhhhhhhoo.o', '..hhhhhhh....o', '.....oo.......'], { o: '#a07cf0', h: '#e6d8ff', k: '#140e1c', w: '#ffffff' }),
    jelly: sprite(['..ppppp..', '.pPPpppp.', 'pPpppppPp', 'ppppppppp', '.p.p.p.p.', '.p.p.p.p.', '..p.p.p..', '.p...p...'], { p: '#ff7ad0', P: '#ffd8f4' }, 1, '#5a1a5a'),
    hook: sprite(['..s..', '..s..', '..s..', '..s.s', 's.s.s', 's...s', '.sss.'], { s: '#ffffff' }),
    cat: sprite(['o...o...', 'ooooo...', 'okoko...', 'oowoo...', '.ooo...o', '.oooo..o', '.oooooo.', '.o.o.o..'], { o: '#f2a65a', k: '#140e1c', w: '#ffffff' })
  };
  A.cat2 = sprite(['o...o...', 'ooooo...', 'okoko...', 'oowoo...', '.ooo...o', '.oooo..o', '.oooooo.', '.o.o.o..'], { o: '#8a8fb8', k: '#ffe95a', w: '#ffffff' });
  sea = gradient(W, 1340, ['#2f86c0', '#22639f', '#1a4682', '#132f64', '#0d1f48', '#081230', '#060c22']);
  sky = gradient(W, SURF, ['#1a1650', '#3c2a70', '#7a4684', '#d0707e', '#f0a078'], x => {
    for (let i = 0; i < 30; i++) box(x, '#cfd4ff', i * 37 % W, 16 + i * 23 % 34, 1, 1);
    for (let i = 0; i < W; i += 7) box(x, '#2a1d52', i, SURF - 12 - (i * 11 % 17), 7, 40); // город на том берегу
    for (const [cx, r] of [[42, 12], [18, 7]]) { for (let y = 0; y < r; y++) { const w = Math.round(Math.sqrt(r * r - (r - y) ** 2)); box(x, '#2a1d52', cx - w, SURF - 34 + y, w * 2, 1); } box(x, '#2a1d52', cx - r, SURF - 34 + r, r * 2, 30); for (const m of [cx - r - 4, cx + r + 2]) { box(x, '#2a1d52', m, SURF - 52, 2, 52); box(x, '#2a1d52', m, SURF - 56, 1, 4); } }
    for (let i = 0; i < 34; i++) box(x, '#ffcf7a', i * 29 % 110, SURF - 5 - i * 13 % 14, 1, 1);
  });
}
const snow = makeSnow(26, W, SURF, 15);
function draw(ctx, t, dt) {
  if (!sea) make();
  if (g.ui.phase === 'play') update(dt);
  const y0 = Math.round(SURF - cam), dep = g.L().depth;
  ctx.drawImage(sea, 0, y0); if (y0 > 0) { ctx.drawImage(sky, 0, y0 - SURF); if (y0 >= SURF - 4) drawSnow(ctx, snow, dt, W, SURF, .8); }
  for (let i = 0; i < 16; i++) box(ctx, i % 3 ? '#8fd0f0' : '#ffffff', (i * 23 + t * 6) % W, y0 + (i * 5 % 7) + Math.sin(t * 2 + i), 7, 1);
  for (let i = 0; i < 26; i++) { const d = (i * 97 + 1400 - t * 12) % 1300; box(ctx, 'rgba(190,230,255,.35)', (i * 53 + Math.sin(t + i) * 4) % W, y0 + d + 8, 2, 2); }
  for (let i = 0; i < 6; i++) { const d = 20 + i * 26; ctx.globalAlpha = .07; box(ctx, '#ffffff', 20 + i * 24, y0, 8, d * 2); ctx.globalAlpha = 1; } // лучи
  const by = y0 + dep + 14; if (by < H) { box(ctx, '#0a0a20', 0, by - 1, W, 1); box(ctx, '#5a4a58', 0, by, W, H); for (let i = 0; i < 20; i++) box(ctx, i % 2 ? '#7a6670' : '#463a4e', i * 31 % W, by + 2 + i * 7 % 20, 6, 2); for (const x of [14, 60, 128]) for (let k = 0; k < 13; k++) box(ctx, '#2f7a5a', x + Math.sin(k * .6 + t * 2) * 2, by - k * 2, 2, 2); }
  for (const f of fish) { const y = y0 + f.d; if (y < -14 || y > H + 14) continue; if (f.q.id === 'gold') glow(ctx, f.x, y, 18, '#ffd25a', .5); if (f.q.id === 'jelly') glow(ctx, f.x, y, 18, '#ff7ad0', .35); put(ctx, A[f.q.id], f.x, y + Math.sin(f.ph * 3) * 1.5, { flip: f.vx > 0 }); }
  if (y0 > 0) { // причал, Рома с удочкой, котики
    const p = y0 - 14; for (const x of [118, 150]) { box(ctx, '#1a1024', x - 1, p, 7, 40); box(ctx, '#6a4030', x, p, 5, 39); } box(ctx, '#1a1024', 104, p - 1, 60, 8); box(ctx, '#b87a48', 105, p, 60, 5); box(ctx, '#eef3ff', 105, p, 60, 2);
    drawHero(ctx, 'roma', 'left', 1, 133, p + 1); for (let k = 0; k < 22; k++) box(ctx, '#d9a066', 124 - k, p - 17 - k * .9, 2, 1);
    box(ctx, '#1a1024', 106, p - 11, 13, 12); box(ctx, '#5a7ad0', 107, p - 10, 11, 10); box(ctx, '#8ab0ff', 107, p - 10, 11, 2); if (hud.sum) box(ctx, '#ffd98a', 109, p - 11, 7, 1);
    put(ctx, A.cat, 153, p - 4 + (Math.sin(t * 5) > .6 ? -1 : 0), { flip: true }); put(ctx, A.cat2, 145, p - 4, { flip: true });
  }
  if (hook) { // леска и крючок с уловом
    const hy = y0 + hook.d + (mode === 'aim' ? -4 + Math.sin(t * 2) * 2 : 0), ty = y0 - 51, ax = 103;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax + .5, Math.max(-5, ty)); ctx.lineTo(Math.round(hook.x) + .5, Math.round(hy)); ctx.stroke();
    got.forEach((q, i) => put(ctx, A[q.id], hook.x + (i % 2 ? 6 : -6), hy + 8 + Math.floor(i / 2) * 5, { rot: 1.57 + Math.sin(t * 8 + i) * .2 }));
    if (mode !== 'haul') { glow(ctx, hook.x, hy + 3, dep > 800 ? 34 : 20, '#fff2c0', .3); put(ctx, A.hook, hook.x, hy + 3); }
  }
  fx.draw(ctx);
  if (g.ui.phase === 'play') { strip(ctx); const k = hud.sum / g.L().goal; box(ctx, '#0a0820', 6, 16, 70, 5); box(ctx, k >= 1.6 ? '#7dff9a' : k >= 1 ? '#ffd25a' : '#ff8a5a', 7, 17, Math.min(1, k / 1.6) * 68, 3); box(ctx, '#ffffff', 7 + 68 / 1.6, 16, 1, 5); }
}
function down(p) { tx = p.x; cast(); }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Рыбалка" date="3 января" :three="`наловить на ${Math.ceil(g.L().goal * 1.6)} очков за три заброса`"
    :clear-text="`Улов: ${hud.sum}! Котики мурчат хором.`" fail-text="Котикам не хватило рыбки… Закинем ещё?"
    done-text="Весь Босфор знает, кто тут главный рыбак. Дверка 3 января пройдена."
    @down="down" @move="p => tx = p.x" @win="emit('win')" @exit="emit('exit')">
    <template #ct>забросов {{ hud.hearts }} · {{ hud.on }}/{{ g.L().cap }} · улов <b>{{ hud.sum }}/{{ g.L().goal }}</b></template>
  </GameShell>
</template>
