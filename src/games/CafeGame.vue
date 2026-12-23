<script setup>
// День 7 · «Кафе». Рома за стойкой: тап по еде — бежит и берёт на поднос, тап по гостю — отдаёт заказ.
// Чай и кофе после каждой чашки наливаются заново. Терпение гостя кончилось — ушёл, минус сердечко. Тап по Роме — очистить поднос.
// Гости — зверята и снеговик (людей кодом не рисуем); Нуркен заходит спрайтом: рад чему угодно и поднимает всем настроение.
import { reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, SLOTS = [29, 81, 133], BAR = 122, WALK = 204, RUN = 190, POUR = 2.2;

const LEVELS = [
  { name: 'Открываемся', text: 'Тапни на еду — Рома положит её на поднос. Потом тапни на гостя, который её ждёт!', n: 7, menu: ['tea', 'simit'], size: 1, wait: 15, every: 3.4 },
  { name: 'Сладкое', text: 'Гости проголодались — в заказе бывает по две вещи. Тап по Роме очищает поднос.', n: 10, menu: ['tea', 'simit', 'bak'], size: 2, wait: 13, every: 2.9 },
  { name: 'Кофе-машина', text: 'Чай и кофе наливаются заново после каждой чашки — не забывай про них!', n: 13, menu: ['tea', 'coffee', 'simit', 'bak'], size: 2, wait: 11.5, every: 2.5 },
  { name: 'Особый гость', text: 'Заглянет Нуркен. Он рад чему угодно из твоих рук — и у всех гостей поднимется настроение!', n: 16, menu: ['tea', 'coffee', 'simit', 'bak'], size: 3, wait: 11, every: 2.3, nurken: true },
  { name: 'Час пик', text: 'Полное меню и полный зал. Успеешь всех накормить?', n: 21, menu: ['tea', 'coffee', 'simit', 'bak', 'lokum'], size: 3, wait: 10, every: 1.9, nurken: true }
];
const cfg = () => {
  if (!g.ui.endless) return g.L();
  const k = Math.min(1, hud.served / 50);
  return { n: Infinity, menu: ['tea', 'coffee', 'simit', 'bak', 'lokum'], size: hud.served > 5 ? 3 : 2, wait: 14 - k * 9, every: 3 - k * 1.9, nurken: true };
};

const hud = reactive({ hearts: 3, served: 0, coins: 0, tray: [], msg: '' });
let guests = [], come = 0, inT = 0, lastKind = '', queue = [], stock = {}, roma = { x: 81, dir: 'down', walk: false }, errors = 0, fx = [], done = false, msgT = 0, endT = 0;

function say(m, ms = 1300) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
const stX = i => { const n = cfg().menu.length; return Math.round(W / n * (i + .5)); };
function reset() {
  clearTimeout(endT);
  Object.assign(hud, { hearts: 3, served: 0, coins: 0, tray: [], msg: '' });
  guests = [null, null, null]; come = 0; inT = .6; queue = []; errors = 0; fx = []; done = false; lastKind = '';
  stock = { tea: 0, coffee: 0 }; roma = { x: 81, dir: 'down', walk: false };
}
const g = useLevels(7, LEVELS, { reset });
if (store.dev) window.__cafe = { g, hud, station, guest, st: () => ({ guests, queue, stock, errors, menu: cfg().menu, done }) };

const KINDS = ['cat0', 'cat1', 'cat2', 'dog', 'gull', 'snow'];
function arrive() {
  const L = cfg(), free = [0, 1, 2].filter(i => !guests[i]);
  if (!free.length || come >= L.n) return false;
  come++; sfx('ding');
  const nur = L.nurken && come % 6 === 4;
  let kind = nur ? 'nurken' : KINDS[Math.floor(Math.random() * KINDS.length)];
  if (kind === lastKind) kind = KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length];
  lastKind = kind;
  const size = L.size === 1 ? 1 : Math.max(1, Math.min(L.size, 1 + Math.floor(Math.random() * L.size)));
  const order = nur ? ['any'] : Array.from({ length: size }, () => L.menu[Math.floor(Math.random() * L.menu.length)]);
  const max = L.wait + (order.length - 1) * 2.5;
  guests[free[Math.floor(Math.random() * free.length)]] = { kind, order, max, left: max, in: 0, mad: 0 };
  return true;
}
// --- тапы ставятся в очередь: Рома бежит и делает по порядку ---
function station(i) { if (g.ui.phase === 'play' && !done && queue.length < 6 && cfg().menu[i]) queue.push({ do: 'take', i }); }
function guest(i) { if (g.ui.phase === 'play' && !done && guests[i] && queue.length < 6 && !queue.some(q => q.do === 'give' && q.i === i)) queue.push({ do: 'give', i, who: guests[i] }); }
const float = (x, y, s, col) => fx.push({ x, y, t: 1, s, col });
function act(q) {
  if (q.do === 'take') {
    const id = cfg().menu[q.i];
    if (hud.tray.length >= 3) return say('Поднос полный! Тапни на Рому, чтобы очистить');
    hud.tray.push(id); if (id in stock) { stock[id] = POUR; sfx('pour'); } else sfx('pop'); return;
  }
  const c = guests[q.i]; if (!c || c !== q.who || !hud.tray.length) { if (c && c === q.who) say('Поднос пустой', 800); return; }
  const need = [...c.order], any = need[0] === 'any';
  let ok = any;
  if (!any) { ok = need.length === hud.tray.length; for (const t of hud.tray) { const k = need.indexOf(t); if (k < 0) ok = false; else need.splice(k, 1); } }
  if (!ok) { errors++; c.mad = .5; sfx('wrong'); c.left = Math.max(.5, c.left - c.max * .2); say('Это не мой заказ!', 900); return; }
  if (any) { hud.tray.shift(); for (const o of guests) if (o) o.left = o.max; say('Нуркен: Самое вкусное, потому что от тебя ♥', 2000); } else hud.tray = [];
  sfx(any ? 'gold' : 'coin');
  hud.served++; hud.coins += any ? 5 : c.order.length * 2 + (c.left > c.max / 2 ? 1 : 0);
  float(SLOTS[q.i], 96, 'heart'); guests[q.i] = null; inT = Math.min(inT, 1.2);
}
function update(dt) {
  for (const f of fx) { f.t -= dt; f.y -= dt * 16; } fx = fx.filter(f => f.t > 0);
  if (done) return;
  for (const k in stock) stock[k] = Math.max(0, stock[k] - dt);
  if ((inT -= dt) <= 0) inT = arrive() ? cfg().every : .5;
  guests.forEach((c, i) => {
    if (!c) return;
    c.in = Math.min(1, c.in + dt * 3); c.left -= dt; c.mad = Math.max(0, c.mad - dt);
    if (c.left <= 0) { guests[i] = null; hud.hearts--; sfx('fall'); float(SLOTS[i], 96, 'no'); say(c.kind === 'nurken' ? 'Нуркен: Я зайду попозже!' : 'Гость не дождался…'); }
  });
  if (hud.hearts <= 0) { done = true; endT = setTimeout(() => (g.ui.endless ? g.over(hud.coins) : g.fail()), 900); return; }
  // Рома
  const q = queue[0];
  roma.walk = false;
  if (q) {
    const x = q.do === 'take' ? stX(q.i) : SLOTS[q.i], d = x - roma.x, step = RUN * dt;
    if (Math.abs(d) > step) { roma.x += Math.sign(d) * step; roma.dir = d < 0 ? 'left' : 'right'; roma.walk = true; }
    else {
      roma.x = x; roma.dir = q.do === 'take' ? 'down' : 'up';
      const id = q.do === 'take' && cfg().menu[q.i];
      if (!(id && stock[id] > 0 && hud.tray.length < 3)) { queue.shift(); act(q); } // чашка ещё наливается — ждём
    }
  }
  if (come >= cfg().n && guests.every(c => !c)) { done = true; const lost = 3 - hud.hearts; endT = setTimeout(() => g.clear(!lost && !errors ? 3 : lost <= 1 ? 2 : 1), 1000); }
}

// ---- рисование ----
const ITEM = {
  tea: [['.aaaaa.', '.arrra.', '..rrr..', '..rrr..', '.arrra.', '..rrr..', 'sssssss'], { a: '#e6f4ff', r: '#d0502c', s: '#f2f4ff' }],
  coffee: [['.kkkk..', 'wwwwww.', 'wwwwwww', 'wwwww.w', 'wwwwwww', '.wwww..', 'ssssss.'], { k: '#6a3a22', w: '#ffffff', s: '#8ab8ff' }],
  simit: [['..ooo..', '.oyooo.', 'oy...oo', 'oo...yo', 'oo...oo', '.oyoyo.', '..ooo..'], { o: '#c8752e', y: '#ffe3a0' }],
  bak: [['...g...', '..ggg..', '.yyyyy.', 'yoyoyoy', 'oyoyoyo', '.ooooo.', '..ooo..'], { g: '#7dd05a', y: '#ffd98a', o: '#d08a3a' }],
  lokum: [['.pppp..', '.pPPp..', '.pPPppp', 'pppppPp', 'pPPpPPp', 'pPPpppp', 'pppp...'], { p: '#ffb0d0', P: '#ff7fb0' }],
  any: [['.......', '.pp.pp.', 'ppppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'], { p: '#ff5a8a' }]
};
const NAMES = { tea: 'чай', coffee: 'кофе', simit: 'симит', bak: 'пахлава', lokum: 'лукум' };
function item(ctx, id, x, y, s, dim = 1) {
  const [rows, pal] = ITEM[id]; ctx.globalAlpha = dim;
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = '#1a1024'; ctx.fillRect(x + i * s + ox, y + j * s + oy, s, s); } }));
  rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = pal[c]; ctx.fillRect(x + i * s, y + j * s, s, s); } }));
  ctx.globalAlpha = 1;
}
// гости — левая половина, правая зеркалится
const FACE = {
  cat: ['o.....', 'oo....', 'opo.oo', 'oooooo', 'oooooo', 'ookkoo', 'ookwoo', 'oooooN', 'ooooww', '.oooww', '..oooo', '.ooooo', 'oooooo'],
  dog: ['......', '...ooo', '.ddooo', 'dddooo', 'ddokow', 'ddokow', 'ddooow', 'ddowNN', 'ddowwN', '.dowww', '..owpp', '.rrrrr', 'oooooo'],
  gull: ['......', '...www', '..wwww', '.wwwww', '.wwkkw', '.wwkkw', '.wwwwy', '..wwyy', '...wwy', '..wwww', '.wwwww', 'gwwwww', 'ggwwww'],
  snow: ['...kkk', '...kkk', '...rrr', '.kkkkk', '..wwww', '.wwwww', '.wwkww', '.wwwwc', '.wwwwc', '..wkww', '...wkk', '.rrrrr', 'wwwwww']
};
const FUR = { cat0: { o: '#f2a65a' }, cat1: { o: '#aab0d0' }, cat2: { o: '#4a3a5c' } };
const PAL = { p: '#ff9ab0', k: '#1a1020', w: '#ffffff', N: '#ff7a8a', r: '#e0384f', d: '#7a4a2a', y: '#ffa63a', g: '#8a92b8', c: '#ff8a2a', o: '#c98a4a' };
function face(ctx, kind, cx, top) {
  const rows = FACE[kind.slice(0, 3) === 'cat' ? 'cat' : kind], pal = { ...PAL, ...(FUR[kind] || {}) };
  if (kind === 'dog') pal.N = '#1a1020';
  const cells = []; rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { cells.push([cx - 12 + i * 2, top + j * 2, c]); cells.push([cx + 10 - i * 2, top + j * 2, c]); } }));
  ctx.fillStyle = '#140e1c'; for (const [x, y] of cells) ctx.fillRect(x - 1, y - 1, 4, 4);
  for (const [x, y, c] of cells) { ctx.fillStyle = pal[c]; ctx.fillRect(x, y, 2, 2); }
}
let bg = null;
const snow = makeSnow(26, 118, 56, 9);
const box = (b, c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(7);
  for (let y = 0; y < 146; y++) for (let x = 0; x < W; x++) box(b, bayer(x, y) < .15 ? '#54304e' : '#472845', x, y, 1, 1);
  // окно на вечерний Босфор
  box(b, '#1a1024', 19, 19, 124, 62); const sk = ['#1c1650', '#3a2468', '#74406e', '#b0606c'];
  for (let y = 0; y < 56; y++) for (let x = 0; x < 118; x++) box(b, sk[Math.min(3, Math.max(0, Math.floor(y / 42 * 4 + bayer(x, y) - .5)))], 22 + x, 22 + y, 1, 1);
  for (let x = 0; x < 118; x += 6) box(b, '#1d1444', 22 + x, 60 - Math.floor(R() * 9), 6, 18);
  for (let y = 0; y < 9; y++) { const w = Math.round(Math.sqrt(81 - (9 - y) ** 2)); box(b, '#1d1444', 70 - w, 44 + y, w * 2, 1); } box(b, '#1d1444', 57, 38, 2, 24); box(b, '#1d1444', 82, 38, 2, 24);
  for (let i = 0; i < 24; i++) box(b, '#ffcf7a', 23 + Math.floor(R() * 116), 58 + Math.floor(R() * 10), 1, 1);
  box(b, '#251a5a', 22, 69, 118, 9);
  // гирлянда над окном рисуется в кадре; стойка
  box(b, '#1a1024', 0, BAR - 1, W, 26); box(b, '#c08a54', 0, BAR, W, 5); box(b, '#e2b078', 0, BAR, W, 1); box(b, '#7a4a34', 0, BAR + 5, W, 19); for (let x = 6; x < W; x += 22) { box(b, '#8f5a3e', x, BAR + 8, 16, 13); box(b, '#643a2a', x, BAR + 20, 16, 1); }
  // пол — плитка
  for (let y = 147; y < H; y++) for (let x = 0; x < W; x++) box(b, (Math.floor(x / 12) + Math.floor((y - 147) / 8)) % 2 ? '#3a2a50' : '#46345e', x, y, 1, 1);
  // рабочий стол
  box(b, '#1a1024', 0, 219, W, 69); box(b, '#d8c4b0', 0, 220, W, 4); box(b, '#fff0dc', 0, 220, W, 1); box(b, '#5c3a4e', 0, 224, W, 64);
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(22, 22, 118, 56); ctx.clip(); ctx.translate(22, 22); drawSnow(ctx, snow, dt, 118, 56, .9); ctx.restore();
  box(ctx, '#1a1024', 80, 22, 2, 56);
  for (let x = 4; x < W; x += 9) { const y = 16 + Math.round(Math.sin(x * .12) * 2), on = Math.sin(t * 3 + x) > -.3, col = ['#ff5a7a', '#ffd25a', '#7ad8ff'][Math.floor(x / 9) % 3]; box(ctx, on ? col : '#4a3a5c', x, y, 2, 2); if (on) glow(ctx, x + 1, y + 1, 5, col, .3); }
  if (g.ui.phase === 'play') guests.forEach((c, i) => {
    if (!c) return;
    const x = SLOTS[i] + (c.mad > 0 ? Math.round(Math.sin(t * 50)) * 2 : 0), rise = Math.round((1 - c.in) * 26), k = c.left / c.max;
    // за стойкой: всё ниже столешницы прячем
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, BAR); ctx.clip();
    if (c.kind === 'nurken') drawHero(ctx, 'nurken', 'down', 1, x, BAR + 13 + rise); else face(ctx, c.kind, x, BAR - 26 + rise + (Math.sin(t * 3 + i) > .6 ? 1 : 0));
    ctx.restore();
    if (c.in < 1) return;
    // облачко заказа и терпение
    const n = c.order.length, w = n * 14 + (n - 1) * 2 + 6, bx = Math.max(1, Math.min(W - w - 1, SLOTS[i] - Math.floor(w / 2))), by = c.kind === 'nurken' ? 62 : 68;
    box(ctx, '#1a1024', bx - 1, by - 1, w + 2, 26); box(ctx, '#fff6ea', bx, by, w, 24); box(ctx, '#fff6ea', SLOTS[i] - 1, by + 24, 3, 2);
    c.order.forEach((id, j) => item(ctx, id, bx + 3 + j * 16, by + 2, 2));
    box(ctx, '#d8c8c0', bx + 2, by + 20, w - 4, 2); box(ctx, k > .5 ? '#4fbf6a' : k > .25 ? '#f2a83a' : '#e0384f', bx + 2, by + 20, Math.max(1, Math.round((w - 4) * k)), 2);
  });
  // станции с едой
  const menu = cfg().menu, sw = W / menu.length;
  menu.forEach((id, i) => {
    const x = stX(i), pw = Math.min(30, sw - 3), wait = stock[id] || 0;
    box(ctx, '#1a1024', x - pw / 2 - 1, 229, pw + 2, 34); box(ctx, queue[0]?.do === 'take' && queue[0].i === i ? '#8a5a8a' : '#74506e', x - pw / 2, 230, pw, 32); box(ctx, '#94688c', x - pw / 2, 230, pw, 1);
    item(ctx, id, x - 10, 236, 3, wait > 0 ? .3 : 1);
    if (wait > 0) { box(ctx, '#1a1024', x - 11, 258, 22, 3); box(ctx, '#ffd25a', x - 10, 259, Math.round(20 * (1 - wait / POUR)), 1); }
  });
  // Рома с подносом
  box(ctx, 'rgba(10,5,25,.35)', Math.round(roma.x) - 9, WALK - 1, 18, 3);
  drawHero(ctx, 'roma', done && hud.hearts > 0 ? 'down' : roma.dir, roma.walk ? [0, 1, 2, 1][Math.floor(t * 11) % 4] : 1, roma.x, WALK);
  if (g.ui.phase === 'play') {
    const n = hud.tray.length, tx = Math.max(26, Math.min(W - 26, Math.round(roma.x)));
    if (n) { box(ctx, '#1a1024', tx - 25, 163, 50, 4); box(ctx, '#c9d3ef', tx - 24, 164, 48, 2); hud.tray.forEach((id, j) => item(ctx, id, tx - 7 + Math.round((j - (n - 1) / 2) * 16), 149, 2)); }
  }
  for (const f of fx) { ctx.globalAlpha = Math.min(1, f.t * 2); if (f.s === 'heart') for (const [k, d] of [[-9, 0], [3, 5]]) item(ctx, 'any', f.x + k, Math.round(f.y) + d, 1, Math.min(1, f.t * 2)); else { box(ctx, '#e0384f', f.x - 4, Math.round(f.y), 9, 3); } ctx.globalAlpha = 1; }
}
function press(e) {
  const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  if (g.ui.phase !== 'play' || done) return;
  if (y > 214) station(Math.min(cfg().menu.length - 1, Math.max(0, Math.floor(x / (W / cfg().menu.length)))));
  else if (y > 20 && y < 148) guest(Math.min(2, Math.max(0, Math.floor(x / (W / 3)))));
  else if (Math.abs(x - roma.x) < 26 && (hud.tray.length || queue.length)) { hud.tray = []; queue = []; sfx('whoosh'); say('Поднос пустой', 700); }
}
onBeforeUnmount(() => { clearTimeout(msgT); clearTimeout(endT); if (window.__cafe?.g === g) delete window.__cafe; });
</script>

<template>
  <div class="stage game" @pointerdown="press">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
      <span v-if="g.ui.endless" class="ct">монетки <b>{{ hud.coins }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.coins) }}</span>
      <span v-else class="ct">гости <b>{{ hud.served }}/{{ g.L().n }}</b></span>
    </div>
    <div v-if="g.ui.phase === 'play'" class="names"><span v-for="id in cfg().menu" :key="id">{{ NAMES[id] }}</span></div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Кафе «У Ромы»" date="26 декабря" three="никто не ушёл и ни одного перепутанного заказа"
      endless-text="Гости не кончаются! Зарабатывай монетки, пока трое не уйдут голодными."
      :clear-text="`Накормлено гостей: ${hud.served}. Лучшее кафе на Босфоре!`"
      fail-text="Гости проголодались и разошлись… Откроемся ещё раз?"
      done-text="Все сыты, а тебе полагается чай от Нуркена. Дверка 26 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { display: flex; gap: var(--p); } .hp .off { opacity: .25; }
.ct { margin-left: auto; } .ct b { color: #ffd24a; font-weight: normal; }
.names { position: absolute; top: calc(var(--p) * 267); left: 0; right: 0; display: flex; font-size: calc(var(--p) * 3.4); color: #ffe3c8; pointer-events: none; }
.names span { flex: 1; text-align: center; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 88%; text-align: center; top: calc(var(--p) * 128); font-size: calc(var(--p) * 3.6); line-height: 1.5; padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 2; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
