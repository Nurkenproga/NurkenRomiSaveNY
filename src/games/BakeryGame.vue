<script setup>
// День 7 · «Пекарня Ромы» (она мечтает открыть свою). Рома за прилавком: тап по еде — бежит и берёт на поднос, тап по гостю — отдаёт заказ.
// Чай, кофе и круассаны готовятся заново после каждого заказа (MAKE — секунды). Терпение гостя кончилось — ушёл, минус сердечко. Тап по Роме — очистить поднос.
// Гости — зверята и снеговик (людей кодом не рисуем); Нуркен заходит спрайтом: рад чему угодно и поднимает всем настроение.
import { reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { findEgg } from '../data/eggs.js';
import { digits } from './shared/kit.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, SLOTS = [29, 81, 133], BAR = 122, WALK = 204, RUN = 190, MAKE = { tea: 2.2, coffee: 2.2, croi: 2.6 };

const LEVELS = [
  { name: 'Открываемся', text: 'Тапни на еду — Рома положит её на поднос. Потом тапни на гостя, который её ждёт!', n: 7, menu: ['tea', 'simit'], size: 1, wait: 15, every: 3.4 },
  { name: 'Круассаны', text: 'Забрала круассан — в печи уже румянится следующий. В заказе бывает по две вещи, а тап по Роме очищает поднос.', n: 10, menu: ['tea', 'simit', 'croi'], size: 2, wait: 13, every: 2.9 },
  { name: 'Кофе-машина', text: 'Чай, кофе и круассаны готовятся не сразу — думай, что взять первым!', n: 13, menu: ['tea', 'coffee', 'simit', 'croi'], size: 2, wait: 11.5, every: 2.5 },
  { name: 'Особый гость', text: 'Заглянет Нуркен — твой самый верный покупатель. Он рад чему угодно из твоих рук — и у всех гостей поднимется настроение!', n: 16, menu: ['tea', 'coffee', 'simit', 'croi'], size: 3, wait: 11, every: 2.3, nurken: true },
  { name: 'Час пик', text: 'Свежие кексы, полная витрина и очередь до двери. Настоящая хозяйка пекарни справится!', n: 21, menu: ['tea', 'coffee', 'simit', 'croi', 'cake'], size: 3, wait: 11.5, every: 2.1, nurken: true }
];
const cfg = () => {
  if (!g.ui.endless) return g.L();
  const k = Math.min(1, hud.served / 50);
  return { n: Infinity, menu: ['tea', 'coffee', 'simit', 'croi', 'cake'], size: hud.served > 5 ? 3 : 2, wait: 14 - k * 9, every: 3 - k * 1.9, nurken: true };
};

const hud = reactive({ hearts: 3, served: 0, coins: 0, tray: [], msg: '' });
let guests = [], come = 0, inT = 0, lastKind = '', queue = [], stock = {}, roma = { x: 81, dir: 'down', walk: false }, errors = 0, fx = [], done = false, spent = 0, chz = { sold: false, ask: false, sulk: 0 }, msgT = 0, endT = 0;

function say(m, ms = 1300) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
const stX = i => { const n = cfg().menu.length; return Math.round(W / n * (i + .5)); };
function reset() {
  clearTimeout(endT);
  Object.assign(hud, { hearts: 3, served: 0, coins: 0, tray: [], msg: '' });
  guests = [null, null, null]; come = 0; inT = .6; queue = []; errors = 0; fx = []; done = false; lastKind = '';
  spent = 0; chz = { sold: false, ask: false, sulk: 0 };
  stock = { tea: 0, coffee: 0, croi: 0 }; roma = { x: 81, dir: 'down', walk: false };
}
const g = useLevels(7, LEVELS, { reset });
if (store.dev) window.__bakery = { g, hud, station, guest, cheese, chz: () => ({ ...chz, on: chzOn(), spent }), st: () => ({ guests, queue, stock, errors, menu: cfg().menu, done }) };

const KINDS = ['cat0', 'cat1', 'cat2', 'dog', 'gull', 'snow'];
function arrive() {
  const L = cfg(), free = [0, 1, 2].filter(i => !guests[i]);
  if (!free.length || come >= L.n) return false;
  come++; sfx('ding');
  const nur = L.nurken && come % 6 === 4 && !guests.some(c => c?.kind === 'nurken');
  let kind = nur ? 'nurken' : KINDS[Math.floor(Math.random() * KINDS.length)];
  if (kind === lastKind) kind = KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length];
  lastKind = kind;
  const size = L.size === 1 ? 1 : Math.max(1, Math.min(L.size, 1 + Math.floor(Math.random() * L.size)));
  const order = nur ? ['any'] : Array.from({ length: size }, () => L.menu[Math.floor(Math.random() * L.menu.length)]);
  const max = L.wait + (order.length - 1) * 2.5;
  guests[free[Math.floor(Math.random() * free.length)]] = { kind, order, max, left: max, in: 0, mad: 0 };
  return true;
}
// --- пасхалка «Оверпрайс»: чизкейк на прилавке за безумные деньги. Купит — придёт Нуркен и надуется (спиной), пока с ним не поделятся ---
const PRICE = 40, chzOn = () => cfg().nurken && !chz.sold && hud.served >= 5;
function cheese() {
  const purse = hud.coins - spent;
  if (!chz.ask) { chz.ask = true; sfx('ding'); return say(`Чизкейк. ${PRICE} монет?! Чай стоит 2…`, 2400); }
  if (purse < PRICE) { sfx('wrong'); return say(`Есть ${purse} из ${PRICE} монет. Ну и оверпрайс`, 2200); }
  spent += PRICE; chz.sold = true; chz.sulk = 2.6; sfx('coin'); findEgg('cheese') ? say('Пасхалка! Чизкейк твой. А Нуркен видел?', 2500) : say('Чизкейк твой. А Нуркен видел?', 2300);
}
function sulk() { // место у прилавка есть и второго Нуркена нет — заходит
  const i = [0, 1, 2].find(k => !guests[k]); if (i === undefined || guests.some(c => c?.kind === 'nurken')) return;
  chz.sulk = 0; guests[i] = { kind: 'nurken', sulk: true, order: ['chees'], max: 16, left: 16, in: 0, mad: 0 }; sfx('wrong'); say('Нуркен: Чизкейк? Без меня?!', 2600);
}
// --- тапы ставятся в очередь: Рома бежит и делает по порядку ---
function station(i) { if (g.ui.phase === 'play' && !done && queue.length < 6 && cfg().menu[i]) queue.push({ do: 'take', i }); }
function guest(i) { if (g.ui.phase === 'play' && !done && guests[i] && queue.length < 6 && !queue.some(q => q.do === 'give' && q.i === i)) queue.push({ do: 'give', i, who: guests[i] }); }
const float = (x, y, s, col) => fx.push({ x, y, t: 1, s, col });
function act(q) {
  if (q.do === 'take') {
    const id = cfg().menu[q.i];
    if (hud.tray.length >= 3) return say('Поднос полный! Тапни на Рому, чтобы очистить');
    hud.tray.push(id); if (id in stock) { stock[id] = MAKE[id]; sfx(id === 'croi' ? 'pop' : 'pour'); } else sfx('pop'); return;
  }
  if (q.who.sulk && guests[q.i] === q.who) { // поделилась кусочком
    q.who.sulk = false; q.who.happy = 2.2; for (const o of guests) if (o) o.left = o.max; sfx('gold'); float(SLOTS[q.i], 96, 'heart'); return say('Нуркен: Ладно. Вкусно. Но оверпрайс ♥', 2600);
  }
  const c = guests[q.i]; if (!c || c !== q.who || c.happy || !hud.tray.length) { if (c && c === q.who) say('Поднос пустой', 800); return; }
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
  if (chz.sulk && (chz.sulk = Math.max(.01, chz.sulk - dt)) <= .01) sulk();
  if ((inT -= dt) <= 0) inT = arrive() ? cfg().every : .5;
  guests.forEach((c, i) => {
    if (!c) return;
    c.in = Math.min(1, c.in + dt * 3);
    if (c.happy) { if ((c.happy -= dt) <= 0) guests[i] = null; return; }
    if (c.sulk && c.left - dt <= 0) { guests[i] = null; return say('Нуркен ушёл дуться. Ненадолго', 2200); }
    c.left -= dt; c.mad = Math.max(0, c.mad - dt);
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
  if (come >= cfg().n && guests.every(c => !c) && !chz.sulk) { done = true; const lost = 3 - hud.hearts; endT = setTimeout(() => g.clear(!lost && !errors ? 3 : lost <= 1 ? 2 : 1), 1000); }
}

// ---- рисование ----
const ITEM = {
  tea: [['.aaaaa.', '.arrra.', '..rrr..', '..rrr..', '.arrra.', '..rrr..', 'sssssss'], { a: '#e6f4ff', r: '#d0502c', s: '#f2f4ff' }],
  coffee: [['.kkkk..', 'wwwwww.', 'wwwwwww', 'wwwww.w', 'wwwwwww', '.wwww..', 'ssssss.'], { k: '#6a3a22', w: '#ffffff', s: '#8ab8ff' }],
  simit: [['..ooo..', '.oyooo.', 'oy...oo', 'oo...yo', 'oo...oo', '.oyoyo.', '..ooo..'], { o: '#c8752e', y: '#ffe3a0' }],
  croi: [['..ooo..', '.oyoyo.', 'oyoooyo', 'ooy.yoo', 'oo...oo', 'o.....o', '.......'], { o: '#c8752e', y: '#ffd98a' }],
  cake: [['...r...', '..ppp..', '.pwppp.', 'ppppwpp', '.bcbcb.', '.bcbcb.', '..bbb..'], { r: '#e0384f', p: '#ffa0c8', w: '#ffffff', b: '#a8643a', c: '#e0a060' }],
  chees: [['.......', 'bbb....', 'bbbbb..', 'cccbbbb', 'ccccccc', 'ccccccc', 'ddddddd'], { b: '#7a3a1c', c: '#ffe6a8', d: '#d99a5a' }],
  any: [['.......', '.pp.pp.', 'ppppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'], { p: '#ff5a8a' }]
};
const NAMES = { tea: 'чай', coffee: 'кофе', simit: 'симит', croi: 'круассан', cake: 'кекс' };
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
const snow = makeSnow(20, 62, 34, 9);
const box = (b, c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
// мелкие предметы декора
function loaf(b, x, y, w) { box(b, '#5a2e18', x - 1, y - 1, w + 2, 6); box(b, '#d08a42', x, y, w, 4); box(b, '#f0b868', x + 1, y, w - 2, 1); for (let i = 2; i < w - 1; i += 3) box(b, '#ffe0a0', x + i, y + 1, 1, 2); }
function baguette(b, x, y, h) { box(b, '#5a2e18', x - 1, y - 1, 5, h + 1); box(b, '#d99a4e', x, y, 3, h); box(b, '#ffd890', x, y, 1, h); for (let k = 2; k < h; k += 4) box(b, '#a8642e', x + 1, y + k, 2, 1); }
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(7);
  // стена: тёплая полоска сверху, деревянная панель снизу
  for (let y = 0; y < 146; y++) for (let x = 0; x < W; x++) box(b, Math.floor(x / 6) % 2 ? (bayer(x, y) < .1 ? '#7a4658' : '#6c3d50') : (bayer(x, y) < .1 ? '#6c3d50' : '#603548'), x, y, 1, 1);
  box(b, '#1a1024', 0, 95, W, 1); box(b, '#9a6442', 0, 96, W, 2); for (let x = 0; x < W; x++) box(b, x % 12 === 0 ? '#54301f' : '#7a4a30', x, 98, 1, 24);
  box(b, '#150c22', 0, 0, W, 13);
  // деревянная вывеска
  box(b, '#1a1024', 33, 12, 96, 11); box(b, '#8a5430', 34, 13, 94, 9); box(b, '#b87a48', 34, 13, 94, 1); box(b, '#6a3e24', 34, 21, 94, 1); for (const x of [36, 124]) box(b, '#ffd25a', x, 16, 2, 2);
  // окно на вечерний Босфор с полосатой маркизой
  box(b, '#1a1024', 46, 27, 70, 41); box(b, '#8a5430', 47, 28, 68, 39); const sk = ['#1c1650', '#3a2468', '#74406e', '#b0606c'];
  for (let y = 0; y < 34; y++) for (let x = 0; x < 62; x++) box(b, sk[Math.min(3, Math.max(0, Math.floor(y / 26 * 4 + bayer(x, y) - .5)))], 50 + x, 30 + y, 1, 1);
  for (let x = 0; x < 62; x += 5) box(b, '#1d1444', 50 + x, 57 - Math.floor(R() * 6), Math.min(5, 62 - x), 7);
  for (let y = 0; y < 6; y++) { const w = Math.round(Math.sqrt(36 - (6 - y) ** 2)); box(b, '#1d1444', 66 - w, 48 + y, w * 2, 1); } box(b, '#1d1444', 57, 43, 1, 14); box(b, '#1d1444', 75, 43, 1, 14);
  for (let i = 0; i < 12; i++) box(b, '#ffcf7a', 51 + Math.floor(R() * 60), 56 + Math.floor(R() * 5), 1, 1); box(b, '#251a5a', 50, 61, 62, 3);
  box(b, '#c08a54', 45, 67, 72, 3); box(b, '#1a1024', 45, 70, 72, 1);
  // слева — полки с хлебом
  for (const y of [42, 59]) { box(b, '#1a1024', 3, y - 1, 40, 5); box(b, '#b87a48', 4, y, 38, 2); box(b, '#7a4a30', 4, y + 2, 38, 1); }
  loaf(b, 6, 37, 12); loaf(b, 21, 37, 9); loaf(b, 33, 37, 8); loaf(b, 24, 32, 10);
  loaf(b, 6, 54, 8); loaf(b, 17, 54, 11); for (const x of [32, 37]) { box(b, '#5a2e18', x - 1, 50, 5, 9); box(b, x === 32 ? '#ffb0c8' : '#9fd8ff', x, 51, 3, 7); box(b, '#ffffff', x, 53, 3, 2); } // баночки
  // справа — меловая доска с меню
  box(b, '#1a1024', 119, 29, 40, 36); box(b, '#9a6442', 120, 30, 38, 34); box(b, '#1f3a34', 122, 32, 34, 30);
  for (const [y, w, cl] of [[41, 12, '#ffd98a'], [48, 9, '#ffb0c8'], [55, 14, '#bfe8d8']]) { box(b, '#dff0e6', 125, y, 3, 3); box(b, '#8fb8a8', 130, y + 1, w, 1); box(b, cl, 148, y, 5, 2); }
  box(b, '#dff0e6', 130, 35, 18, 1); box(b, '#ff9ab8', 126, 34, 2, 2); box(b, '#ff9ab8', 150, 34, 2, 2);
  // бра между гостями
  for (const x of [55, 107]) { box(b, '#1a1024', x - 3, 79, 7, 7); box(b, '#ffe0a0', x - 2, 80, 5, 4); box(b, '#fff6d8', x - 1, 80, 2, 3); box(b, '#c08a54', x - 1, 85, 3, 3); }
  // прилавок-витрина с выпечкой под стеклом
  box(b, '#1a1024', 0, BAR - 1, W, 26); box(b, '#d9a066', 0, BAR, W, 4); box(b, '#f6cf98', 0, BAR, W, 1); box(b, '#8a5430', 0, BAR + 4, W, 20);
  for (let k = 0; k < 4; k++) {
    const x = 3 + k * 40; box(b, '#1a1024', x, BAR + 6, 36, 15); box(b, '#4a3050', x + 1, BAR + 7, 34, 13); box(b, '#ffdca0', x + 1, BAR + 7, 34, 1); box(b, '#c9b8d8', x + 1, BAR + 18, 34, 1);
    for (let i = 0; i < 3; i++) item(b, ['croi', 'cake', 'simit', 'cake'][(k + i) % 4], x + 4 + i * 11, BAR + 10, 1);
    b.globalAlpha = .18; for (let i = 0; i < 9; i++) box(b, '#ffffff', x + 5 + i, BAR + 17 - i, 3, 1); b.globalAlpha = 1;
  }
  // на прилавке: торт на подставке и пионы
  box(b, '#1a1024', 47, 119, 17, 3); box(b, '#e6eeff', 48, 119, 15, 2); box(b, '#1a1024', 49, 109, 13, 10); box(b, '#fff0e0', 50, 113, 11, 5); box(b, '#ffa0c8', 50, 110, 11, 3); for (const x of [51, 54, 58]) box(b, '#ffa0c8', x, 113, 2, 2); box(b, '#e0384f', 55, 107, 2, 3);
  box(b, '#1a1024', 103, 113, 9, 9); box(b, '#8ab8ff', 104, 114, 7, 8); box(b, '#d8e8ff', 104, 114, 1, 8); for (const [x, y] of [[101, 106], [107, 104], [111, 108]]) { box(b, '#1a1024', x - 1, y - 1, 7, 6); box(b, '#f28ab0', x, y, 5, 4); box(b, '#ffd0e0', x + 1, y + 1, 2, 2); } box(b, '#4fae6a', 105, 111, 5, 3);
  // пол — плитка в шашку и коврик
  for (let y = 147; y < H; y++) for (let x = 0; x < W; x++) box(b, (Math.floor(x / 12) + Math.floor((y - 147) / 8)) % 2 ? '#6a4a58' : '#83606a', x, y, 1, 1);
  box(b, 'rgba(20,10,30,.45)', 0, 147, W, 3);
  for (let y = 0; y < 15; y++) { const k = Math.round(6 * ((y - 7) / 7) ** 2); box(b, y < 2 || y > 12 ? '#f0c07a' : y % 4 === 1 ? '#c8586a' : '#a83a50', 24 + k, 196 + y, 114 - k * 2, 1); }
  // мешки с мукой слева, корзина багетов справа
  for (const [x, y, w] of [[2, 164, 17], [13, 172, 17]]) { // завязанный верх, пузатый низ, колосок
    const rows = [[4, 0], [3, 1], [5, 2], [6, 3], [3, 4], [2, 5], [1, 6]]; for (let j = 0; j < 20; j++) { const k = j < 7 ? rows[j][0] : j > 17 ? 1 : 0; box(b, '#1a1024', x + k - 1, y + j - 1, w - k * 2 + 2, 3); }
    for (let j = 0; j < 20; j++) { const k = j < 7 ? rows[j][0] : j > 17 ? 1 : 0; box(b, '#e8d8bc', x + k, y + j, w - k * 2, 1); box(b, '#fff4dc', x + k, y + j, 2, 1); box(b, '#b8a488', x + w - k - 3, y + j, 3, 1); }
    box(b, '#a84a50', x + 5, y + 3, w - 10, 1); const m = x + (w >> 1); box(b, '#b8722e', m, y + 9, 1, 8); for (let j = 0; j < 3; j++) { box(b, '#d9963e', m - 2, y + 9 + j * 2, 2, 1); box(b, '#d9963e', m + 1, y + 9 + j * 2, 2, 1); }
  }
  baguette(b, 143, 158, 18); baguette(b, 149, 154, 22); baguette(b, 155, 159, 17); box(b, '#1a1024', 138, 172, 24, 19); box(b, '#b87a48', 139, 173, 22, 17); for (let y = 0; y < 17; y += 3) for (let x = (y / 3 % 2) * 3; x < 22; x += 6) box(b, '#8a5430', 139 + x, 173 + y, 3, 2); box(b, '#d9a066', 139, 173, 22, 1);
  // рабочий стол
  box(b, '#1a1024', 0, 219, W, 69); box(b, '#e8d0b0', 0, 220, W, 4); box(b, '#fff4e0', 0, 220, W, 1); box(b, '#7a4a3e', 0, 224, W, 64); for (let y = 268; y < H; y += 9) box(b, '#6a3e34', 0, y, W, 1);
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(50, 30, 62, 34); ctx.clip(); ctx.translate(50, 30); drawSnow(ctx, snow, dt, 62, 34, .9); ctx.restore();
  box(ctx, '#5a3420', 80, 30, 2, 34);
  glow(ctx, 27, 42, 26, '#ffcf8a', .16); glow(ctx, 138, 42, 24, '#ffcf8a', .14);
  for (const x of [55, 107]) { const f = .32 + .04 * Math.sin(t * 5 + x); glow(ctx, x, 84, 20, '#ffb35c', f); } // бра на стене
  for (let x = 4; x < W; x += 9) { const y = 25 + Math.round(Math.sin(x * .12) * 2), on = Math.sin(t * 3 + x) > -.3, col = ['#ff5a7a', '#ffd25a', '#7ad8ff'][Math.floor(x / 9) % 3]; box(ctx, on ? col : '#4a3a5c', x, y, 2, 2); if (on) glow(ctx, x + 1, y + 1, 5, col, .3); }
  if (g.ui.phase === 'play') guests.forEach((c, i) => {
    if (!c) return;
    const x = SLOTS[i] + (c.mad > 0 ? Math.round(Math.sin(t * 50)) * 2 : 0), rise = Math.round((1 - c.in) * 26), k = c.left / c.max;
    // за стойкой: всё ниже столешницы прячем
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, BAR); ctx.clip();
    if (c.kind === 'nurken') drawHero(ctx, 'nurken', c.sulk ? 'up' : 'down', 1, x, BAR + 13 + rise); else face(ctx, c.kind, x, BAR - 26 + rise + (Math.sin(t * 3 + i) > .6 ? 1 : 0));
    ctx.restore();
    if (c.sulk && t % 1.2 < .7) for (const [px0, py0] of [[15, 92], [19, 87]]) { box(ctx, '#1a1024', x + px0 - 1, py0 - 1, 6, 5); box(ctx, '#e6eeff', x + px0, py0, 4, 3); } // пыхтит
    if (c.in < 1 || c.happy) return;
    // облачко заказа и терпение
    const n = c.order.length, w = n * 14 + (n - 1) * 2 + 6, bx = Math.max(1, Math.min(W - w - 1, SLOTS[i] - Math.floor(w / 2))), by = c.kind === 'nurken' ? 62 : 68;
    box(ctx, '#1a1024', bx - 1, by - 1, w + 2, 26); box(ctx, '#fff6ea', bx, by, w, 24); box(ctx, '#fff6ea', SLOTS[i] - 1, by + 24, 3, 2);
    c.order.forEach((id, j) => item(ctx, id, bx + 3 + j * 16, by + 2, 2));
    box(ctx, '#d8c8c0', bx + 2, by + 20, w - 4, 2); box(ctx, k > .5 ? '#4fbf6a' : k > .25 ? '#f2a83a' : '#e0384f', bx + 2, by + 20, Math.max(1, Math.round((w - 4) * k)), 2);
  });
  if (g.ui.phase === 'play' && chzOn()) { // чизкейк с ценником
    box(ctx, '#1a1024', 46, 118, 19, 4); box(ctx, '#ffd25a', 47, 119, 17, 2); box(ctx, '#1a1024', 48, 106, 15, 12); box(ctx, '#ffe6a8', 49, 110, 13, 8); box(ctx, '#fff6d8', 49, 111, 1, 6); box(ctx, '#7a3a1c', 49, 107, 13, 4); box(ctx, '#a8582a', 50, 107, 9, 1); for (const k of [51, 55, 59]) box(ctx, '#7a3a1c', k, 111, 1, 1);
    box(ctx, '#1a1024', 49, 95, 13, 9); box(ctx, '#ffffff', 50, 96, 11, 7); digits(ctx, PRICE, 55.5, 99.5, '#e0384f'); box(ctx, '#1a1024', 55, 104, 1, 3);
    if (t % 2.4 < .5) { box(ctx, '#ffffff', 62, 105, 1, 3); box(ctx, '#ffffff', 61, 106, 3, 1); }
  }
  // станции с едой
  const menu = cfg().menu, sw = W / menu.length;
  menu.forEach((id, i) => {
    const x = stX(i), pw = Math.min(30, sw - 3), wait = stock[id] || 0;
    box(ctx, '#1a1024', x - pw / 2 - 1, 229, pw + 2, 34); box(ctx, queue[0]?.do === 'take' && queue[0].i === i ? '#b87a68' : '#96604e', x - pw / 2, 230, pw, 32); box(ctx, '#b88068', x - pw / 2, 230, pw, 1);
    item(ctx, id, x - 10, 236, 3, wait > 0 ? .3 : 1);
    if (wait > 0) { box(ctx, '#1a1024', x - 11, 258, 22, 3); box(ctx, '#ffd25a', x - 10, 259, Math.round(20 * (1 - wait / MAKE[id])), 1); }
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
  else if (chzOn() && x > 43 && x < 68 && y > 92 && y < 126) cheese();
  else if (y > 20 && y < 148) guest(Math.min(2, Math.max(0, Math.floor(x / (W / 3)))));
  else if (Math.abs(x - roma.x) < 26 && (hud.tray.length || queue.length)) { hud.tray = []; queue = []; sfx('whoosh'); say('Поднос пустой', 700); }
}
onBeforeUnmount(() => { clearTimeout(msgT); clearTimeout(endT); if (window.__bakery?.g === g) delete window.__bakery; });
</script>

<template>
  <div class="stage game" @pointerdown="press">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
      <span v-if="g.ui.endless" class="ct">монетки <b>{{ hud.coins }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.coins) }}</span>
      <span v-else class="ct">гости <b>{{ hud.served }}/{{ g.L().n }}</b></span>
    </div>
    <div class="sign">пекарня Ромы</div>
    <div v-if="g.ui.phase === 'play'" class="names"><span v-for="id in cfg().menu" :key="id">{{ NAMES[id] }}</span></div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Пекарня Ромы" date="26 декабря" three="никто не ушёл и ни одного перепутанного заказа"
      endless-text="Гости не кончаются! Зарабатывай монетки, пока трое не уйдут голодными."
      :clear-text="`Накормлено гостей: ${hud.served}. Такую пекарню весь Босфор полюбит!`"
      fail-text="Гости проголодались и разошлись… Откроемся ещё раз?"
      done-text="Репетиция удалась: своя пекарня точно будет! Дверка 26 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { display: flex; gap: var(--p); } .hp .off { opacity: .25; }
.ct { margin-left: auto; } .ct b { color: #ffd24a; font-weight: normal; }
.sign { position: absolute; top: calc(var(--p) * 15.4); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 4); line-height: 1; color: #fff0d0; text-shadow: 0 var(--p) 0 #5a2a1a; pointer-events: none; }
.names { position: absolute; top: calc(var(--p) * 267); left: 0; right: 0; display: flex; font-size: calc(var(--p) * 3.4); color: #ffe3c8; pointer-events: none; }
.names span { flex: 1; text-align: center; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 88%; text-align: center; top: calc(var(--p) * 128); font-size: calc(var(--p) * 3.6); line-height: 1.5; padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 2; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
