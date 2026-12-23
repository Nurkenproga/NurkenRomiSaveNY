<script setup>
// День 17 · «Сапёр»: снежное поле. Цифра — сколько сосулек вокруг. Долгое нажатие или режим «флажок» — пометить.
// Первый раз — урок с Нуркеном (lesson, шаги STEPS, save.lesson). Поля строятся так, что угадывать не нужно (plant + deduce).
// «Подсказка» не открывает клетку, а показывает, на какую цифру смотреть и почему (тот же deduce). «как играть» — правила картинками.
import { reactive, ref } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, box, sprite, canvas, put, gradient, sparks, useGame, strip, digits } from './shared/kit.js';
import { makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { light, garland, fir, catSit, catBack } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const LEVELS = [
  { name: 'Дворик', text: 'Тапай по снегу. Цифра говорит, сколько сосулек спряталось в восьми клетках вокруг неё.', w: 6, h: 7, m: 6, c: 22, gifts: 3, tips: 9 },
  { name: 'Флажки', text: 'Уверена, что там сосулька? Подержи палец — поставишь флажок. Когда цифра нашла все свои сосульки, она гаснет.', w: 7, h: 8, m: 9, c: 20, gifts: 4, tips: 5 },
  { name: 'Сугробы', text: 'Быстрый приём: тапни по погасшей цифре — все клетки вокруг неё откроются сразу.', w: 8, h: 9, m: 12, c: 18, gifts: 5, tips: 4, hard: true },
  { name: 'Метель', text: 'Угадывать не нужно, всё можно вычислить. Застряла — подсказка покажет, куда смотреть.', w: 8, h: 10, m: 15, c: 18, gifts: 6, tips: 4, hard: true },
  { name: 'Весь двор', text: 'Самое большое поле. Нуркен спрятал тут семь подарков ♥', w: 9, h: 11, m: 19, c: 16, gifts: 7, tips: 4, hard: true }
];
// урок: одно и то же поле, один приём за шаг
const LESSON = { w: 6, h: 6, m: 5, c: 20, gifts: 0, tips: 0, mines: [0, 1, 21, 34, 35] };
const STEPS = [
  { t: 'Под снегом прячутся сосульки. Начни с этой клетки, первый тап всегда безопасный.', do: 'open', at: [5] },
  { t: 'Цифра говорит, сколько сосулек в 8 клетках вокруг неё. Тут 1: значит, рядом ровно одна.', eye: 16, ring: true, btn: 'понятно' },
  { t: 'Вокруг этой 1 закрыта всего одна клетка. Значит, сосулька там! Подержи на ней палец, встанет флажок.', eye: 16, do: 'flag', at: [21] },
  { t: 'Соседняя 1 свою сосульку уже нашла, вот флажок. Значит, остальное вокруг неё чисто. Копай!', eye: 22, do: 'open', at: [27] },
  { t: 'Тут 2, и закрытых клеток ровно две. Значит, обе — сосульки. Подержи палец на каждой.', eye: 29, do: 'flag', at: [34, 35] },
  { t: 'Быстрый приём: эта 1 уже нашла свою. Тапни прямо по цифре, и всё вокруг откроется само!', eye: 14, do: 'tap', at: [14] },
  { t: 'Вот и весь сапёр! Гадать не надо, всё можно вычислить. Застрянешь — жми «подсказка», я объясню ♥', btn: 'теперь сама!' }
];
const hud = reactive({ hearts: 3, left: 0, gifts: 0, tip: 1, msg: '' }), flagMode = ref(false), rules = ref(false), teach = reactive({ on: false, i: 0 });
let cells = [], ready = false, done = false, press = null, hits = 0, shake = 0, NB = [], hint = null, peek = null, flyers = [], sled = 0, hop = 0, look = 'up', purr = 0, lids = [];
const fx = sparks();
const L = () => teach.on ? LESSON : g.L(), step = () => teach.on ? STEPS[teach.i] : null;
const ox = () => Math.round((W - L().w * L().c) / 2), oy = () => teach.on ? 52 : 38 + Math.round((192 - L().h * L().c) / 2);
const near = i => NB[i];
function field() {
  const { w, h } = L(); NB = Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w), a = []; for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) if ((b || d) && x + d >= 0 && x + d < w && y + b >= 0 && y + b < h) a.push((y + b) * w + x + d); return a; });
  cells = NB.map(() => ({ mine: false, open: false, flag: false, n: 0, gift: false, t: 0, f: 0 })); ready = done = false; press = hint = peek = null; hits = shake = sled = hop = purr = 0; flyers = []; lids = []; look = 'up'; flagMode.value = false;
}
function reset() {
  S.clear(); fx.clear(); rules.value = false; teach.on = g.ui.level === 0 && !g.save.lesson; teach.i = 0; field();
  Object.assign(hud, { hearts: 3, left: L().m, gifts: 0, tip: L().tips }); if (teach.on) startLesson();
}
function startLesson() { teach.on = true; teach.i = 0; rules.value = false; S.clear(); field(); LESSON.mines.forEach(k => { cells[k].mine = true; }); numbers(); ready = true; }
function lessonNext() {
  if (!step()) return; sfx('tick', teach.i);
  if (teach.i < STEPS.length - 1) { teach.i++; return; }
  g.save.lesson = true; teach.on = false; field(); Object.assign(hud, { hearts: 3, left: L().m, gifts: 0, tip: L().tips }); S.say('Первый тап всегда безопасный!', 2);
}
const g = useLevels(17, LEVELS, { reset });
const S = useGame(hud, 'mines', { g, tap, flag, tip, teach, lessonNext, rules, deduce, L: () => L(), st: () => ({ cells, near, done, ready, hint, ox: ox(), oy: oy(), hits }) });
const numbers = () => cells.forEach((c, k) => { c.n = near(k).filter(q => cells[q].mine).length; });

// Что можно вывести из открытых цифр: [{ safe | mines, from: [цифры], why }]. hard — ещё и сравнение двух соседних цифр.
function deduce(open, mark, hard, all = false) {
  const out = [], info = [];
  for (let i = 0; i < cells.length; i++) {
    if (!open(i) || cells[i].mine || !cells[i].n) continue; const u = []; let left = cells[i].n;
    for (const k of NB[i]) if (mark(k)) left--; else if (!open(k)) u.push(k);
    if (!u.length) continue; if (left === 0) out.push({ safe: u, from: [i], why: 'done' }); else if (left === u.length) out.push({ mines: u, from: [i], why: 'all' }); else info.push({ i, u, left });
  }
  if (out.length && !all) return out;
  if (!out.length && cells.filter((c, k) => c.mine && !mark(k)).length === 0) { const safe = cells.map((_, k) => k).filter(k => !open(k) && !mark(k)); if (safe.length) return [{ safe, from: [], why: 'zero' }]; }
  if (hard && !out.length) for (const a of info) for (const b of info) {
    if (a === b || a.u.length >= b.u.length || !a.u.every(k => b.u.includes(k))) continue; const d = b.u.filter(k => !a.u.includes(k));
    if (a.left === b.left) out.push({ safe: d, from: [a.i, b.i], why: 'same' }); else if (b.left - a.left === d.length) out.push({ mines: d, from: [a.i, b.i], why: 'more', k: d.length });
  }
  return out;
}
function solvable(start, hard) { // решается ли поле без угадывания
  const op = new Set(), mk = new Set(), dig = i => { const q = [i]; while (q.length) { const j = q.pop(); if (op.has(j)) continue; op.add(j); if (!cells[j].n) q.push(...NB[j]); } }; let subs = 0; dig(start);
  for (let k = 0; k < 200; k++) { if (op.size + L().m >= cells.length) return subs + 1; const d = deduce(i => op.has(i), i => mk.has(i), hard); if (!d.length) return 0; if (d[0].why === 'same' || d[0].why === 'more') subs++; for (const q of d) { q.safe?.forEach(dig); q.mines?.forEach(i => mk.add(i)); } }
  return 0;
}
function plant(i) {
  const safe = new Set([i, ...near(i)]), free = cells.map((_, k) => k).filter(k => !safe.has(k)), t0 = performance.now(), lay = () => { for (let k = free.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [free[k], free[j]] = [free[j], free[k]]; } cells.forEach(c => { c.mine = false; }); for (let k = 0; k < L().m; k++) cells[free[k]].mine = true; numbers(); };
  let tries = 0; do { lay(); tries++; } while (!solvable(i, L().hard) && performance.now() - t0 < 260); plant.tries = tries;
  free.slice(L().m).filter(k => cells[k].n > 0).slice(0, L().gifts).forEach(k => { cells[k].gift = true; }); ready = true;
}
function count() { hud.left = cells.filter(c => c.mine && !c.boom).length - cells.filter(c => c.flag).length; }
const mid = i => [ox() + (i % L().w + .5) * L().c, oy() + (Math.floor(i / L().w) + .5) * L().c];
function face(i) { const x = mid(i)[0]; look = x < 56 ? 'left' : x > 106 ? 'right' : 'up'; hop = .3; }
function open(i) {
  const c = cells[i]; if (c.open || c.flag || done) return; hint = null; face(i);
  if (c.mine) { c.open = c.boom = true; c.f = .5; hits++; hud.hearts--; shake = .35; sfx('crack'); sfx('hit'); fx.pop(...mid(i), ['#bfe8ff', '#ffffff', '#7ad0ff'], 26, 80); count(); if (hud.hearts <= 0) { done = true; cells.forEach((q, k) => { if (q.mine && !q.open) S.later(() => { q.open = q.boom = true; q.f = .5; fx.pop(...mid(k), ['#bfe8ff', '#ffffff'], 6); sfx('crack'); }, .15 + Math.random() * .7); }); S.later(() => g.fail(), 1.6); } else S.say('Ай, сосулька!'); return; }
  const q = [i], [sx, sy] = [i % L().w, Math.floor(i / L().w)]; let k = 0; // пустые клетки открываются волной от пальца
  while (q.length) { const j = q.shift(), a = cells[j]; if (a.open || a.flag || a.mine) continue; k++; a.open = true; a.t = Math.hypot(j % L().w - sx, Math.floor(j / L().w) - sy) * .045; S.later(() => { lids.push({ i: j, t: .32, d: Math.random() - .5 }); if (k < 6) fx.pop(...mid(j), ['#ffffff', '#c6d4fa'], 5, 34); }, a.t); if (a.gift) { hud.gifts++; S.later(() => { const [x, y] = mid(j); sfx('gold'); purr = 1.2; fx.pop(x, y, ['#ffd25a', '#ff5a8a'], 14); flyers.push({ x, y, t: 0 }); }, a.t + .12); } if (!a.n) q.push(...near(j)); }
  k > 1 ? sfx('whoosh') : sfx('tick', c.n);
  if (cells.every(a => a.mine || a.open)) { done = true; if (teach.on) { sfx('gold'); return; } S.later(() => { sfx('open'); look = 'down'; purr = 3; S.say('Двор чист!'); for (let e = 0; e < 4; e++) S.later(() => fx.pop(30 + e * 34, 70 + e % 2 * 40, ['#ffd25a', '#ff5a8a', '#7ad8ff', '#7dff9a'], 16, 70), e * .16); }, .4); S.later(() => g.clear(hits === 0 ? 3 : hits === 1 ? 2 : 1), 1.9); }
}
function flag(i) {
  const c = cells[i]; if (!ready || c.open || done) return; if (step() && !allow('flag', i)) return;
  c.flag = !c.flag; c.f = .25; hint = null; if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* нет */ } sfx(c.flag ? 'drop' : 'pop'); if (c.flag) fx.pop(mid(i)[0], mid(i)[1] + 4, '#ffffff', 4, 25); count(); after();
}
function allow(kind, i) { // в уроке нажимается только то, о чём речь
  const s = step(); if (s.do === kind && s.at.includes(i) && !(kind === 'flag' && cells[i].flag)) return true;
  if (s.do === 'flag' && s.at.includes(i) && kind === 'open') S.say('Не тапай, а подержи палец!', 1.6); else if (s.do) S.say('Смотри, где светится', 1.1); return false;
}
function after() { const s = step(); if (s?.do && (s.do === 'flag' ? s.at.every(k => cells[k].flag) : s.at.every(k => cells[k].open) && (s.do !== 'tap' || done))) S.later(() => { if (step() === s) lessonNext(); }, s.do === 'flag' ? .5 : .8); }
function tap(i) {
  if (done && !teach.on) return; const c = cells[i];
  if (step()) { if (flagMode.value) return flag(i); if (!allow(step().do === 'tap' ? 'tap' : 'open', i)) return; if (step().do === 'tap') near(i).forEach(open); else open(i); return after(); }
  if (!ready) plant(i);
  if (c.open) { if (!c.n || c.mine) return; if (found(i) === c.n) { const u = near(i).filter(k => !cells[k].open && !cells[k].flag); u.forEach(open); } else { peek = { i, t: 1 }; sfx('tick', c.n); } return; }
  flagMode.value || c.flag ? flag(i) : open(i);
}
const found = i => near(i).filter(k => cells[k].flag || cells[k].boom).length;
const WHY = {
  done: q => `Эта ${cells[q.from[0]].n} уже нашла все свои сосульки. Остальное вокруг неё — чисто, копай!`,
  all: q => q.mines.length > 1 ? `Вокруг этой ${cells[q.from[0]].n} не хватает сосулек: ${q.mines.length}, и закрытых клеток столько же. Ставь флажки!` : `У этой ${cells[q.from[0]].n} осталась одна закрытая клетка. Сосулька там, ставь флажок!`,
  same: () => 'Сравни две цифры: обеим не хватает поровну, и сосульки меньшей — внутри большей. Значит, лишние клетки чистые!',
  more: () => 'Сравни две цифры: одной не хватает больше. Разница — как раз в этих клетках, там сосульки!',
  zero: () => 'Все сосульки уже под флажками. Остальное можно копать!'
};
function tip() {
  if (done || teach.on) return; if (!ready) return S.say('Первый тап всегда безопасный!'); if (hint) return S.say(hint.m, 5); if (!hud.tip) return;
  const wrong = cells.findIndex(c => c.flag && !c.mine); hud.tip--; sfx('msg');
  if (wrong >= 0) hint = { mines: [], safe: [wrong], from: [], m: 'Нуркен: Проверь этот флажок, по-моему, там чисто' };
  else {
    const d = deduce(i => cells[i].open, i => cells[i].flag || !!cells[i].boom, true).sort((a, b) => a.from.length - b.from.length || (a.safe || a.mines).length - (b.safe || b.mines).length)[0];
    if (d) hint = { safe: d.safe || [], mines: d.mines || [], from: d.from, m: 'Нуркен: ' + WHY[d.why](d) };
    else { const e = cells.map((_, k) => k).filter(k => !cells[k].open && !cells[k].mine), q = e.filter(k => near(k).some(z => cells[z].open)); hint = { safe: [pick(q.length ? q : e)], mines: [], from: [], m: 'Нуркен: Тут хитро… Я подсмотрел: вот здесь чисто!' }; }
  }
  S.say(hint.m, 6);
}
const cellAt = p => { const x = Math.floor((p.x - ox()) / L().c), y = Math.floor((p.y - oy()) / L().c); return x < 0 || y < 0 || x >= L().w || y >= L().h ? -1 : y * L().w + x; };
function down(p) { if (rules.value) return; const i = cellAt(p); if (i >= 0) press = { i, t: 0, used: false }; }
function move(p) { if (press && cellAt(p) !== press.i) press = null; }
function up() { if (press && !press.used) tap(press.i); press = null; }

// ---- рисование ----
const NUM = ['', '#7ad8ff', '#7dff9a', '#ff8aa4', '#caa2ff', '#ffb45a', '#5affe0', '#ffffff', '#ffd25a'];
let bg = null, A = null, tiles = {};
// клетка снега и вырытая клетка — по размеру поля
function cellArt(c) {
  return tiles[c] ||= {
    snow: [0, 1, 2].map(k => canvas(c, c + 2, x => { const R = mulberry(c * 9 + k); box(x, '#5a6cb8', 0, 2, c, c); box(x, '#93a5e2', 0, 1, c - 1, c - 1); box(x, '#dbe4ff', 1, 0, c - 3, c - 2); box(x, '#f7f9ff', 1, 1, c - 4, c - 5); box(x, '#ffffff', 2, 1, c - 6, 2); box(x, '#dbe4ff', c - 4, 1, 1, 1); box(x, '#93a5e2', 0, 0, 1, 1); box(x, '#93a5e2', c - 2, 0, 1, 1); for (let i = 0; i < 6; i++) box(x, i % 3 ? '#e4ebff' : '#c9d6fb', 2 + R() * (c - 7), 4 + R() * (c - 9), 2, 1); if (k === 1) { box(x, '#ffffff', c / 2, 0, c / 3, 1); box(x, '#c2d0f8', 3, c - 6, c / 3, 1); } })),
    dug: [0, 1, 2].map(k => canvas(c, c, x => { const R = mulberry(c * 5 + k); box(x, '#1d1a4c', 0, 0, c, c); box(x, k === 1 ? '#302b6e' : '#2b2766', 0, 0, c - 1, c - 1); for (let i = 0; i < 5; i++) { const a = R() * (c - 6), b = R() * (c - 5); box(x, '#3b3681', 1 + a, 1 + b, 3 + R() * 3, 2); box(x, '#232058', 1 + a, 3 + b, 4, 1); } for (let i = 0; i < 3; i++) box(x, '#5d64b0', R() * (c - 2), R() * (c - 2), 1, 1); }))
  };
}
function make() {
  A = { flag: [0, 1].map(k => sprite(k ? ['.rrr....', '.rrrrrr.', '.rRrrrrr', '.rrrrr..', '.k......', '.k......', '.k......', 'kkk.....'] : ['.rrr....', '.rrrrr..', '.rRrrrrr', '.rrrrrr.', '.k......', '.k......', '.k......', 'kkk.....'], { r: '#ff3f5e', R: '#ffc0cc', k: '#5a3424' })),
    ice: sprite(['c...c...c', 'cc.ccc.cc', 'cWccWccWc', '.WcCWcCW.', '.Wc.WcC..', '..C.Wc...', '....WC...', '....C....'], { c: '#7ad0ff', W: '#ffffff', C: '#3f8ad0' }),
    gift: sprite(['..y...y..', '...yyy...', 'rrrryrrrr', 'rRrryrrRr', 'yyyyyyyyy', 'rrrryrrrr', 'rrrryrrrr', 'dddpypddd'], { r: '#ff4a68', R: '#ffb0c0', d: '#b02848', p: '#b02848', y: '#ffd25a' }),
    gift2: sprite(['..y...y..', '...yyy...', 'bbbbybbbb', 'yyyyyyyyy', 'bbbbybbbb', 'dddpypddd'], { b: '#4a9ae0', d: '#2a5aa8', p: '#2a5aa8', y: '#ffe9a0' }),
    sled: sprite(['oooooooooooooooooooo....', 'oyyoyyoyyoyyoyyoyyoo....', '..d...d....d...d.....r..', '..d...d....d...d....r...', 'rrrrrrrrrrrrrrrrrrrr....'], { r: '#e0384f', o: '#a8602a', y: '#e8a860', d: '#6a3e24' }),
    hand: sprite(['..w......', '.www.....', '.www.....', '.wwwww...', 'wwwwwwww.', 'wwwwwwwww', '.wwwwwwww', '..wwwwww.'], { w: '#ffffff' }), man: canvas(23, 31, x => { const o = (a, b, r) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const q = Math.hypot(i, j); if (q <= r + 1) box(x, q > r ? '#140e1c' : i + j > r * .8 ? '#a9baf0' : '#ffffff', a + i, b + j, 1, 1); } }; o(11, 22, 7); o(11, 11, 5); box(x, '#140e1c', 5, 0, 13, 7); box(x, '#4a3a90', 7, 1, 9, 4); box(x, '#ff5a7a', 7, 4, 9, 1); box(x, '#4a3a90', 5, 5, 13, 1); box(x, '#140e1c', 9, 10, 1, 2); box(x, '#140e1c', 13, 10, 1, 2); box(x, '#ff8a2a', 11, 12, 4, 1); box(x, '#ff5a7a', 7, 15, 9, 2); for (const y of [20, 24]) box(x, '#140e1c', 11, y, 1, 1); }),
    cat: catSit(1, 3), catZ: catSit(1, 3, true), back: catBack(0, 0), fir: fir(58, 19), fir2: fir(42, 13) };
  const R = mulberry(17);
  bg = gradient(W, H, ['#0b0c30', '#141448', '#262060', '#3c2c78', '#3c2c78', '#3c2c78'], x => {
    for (let i = 0; i < 46; i++) box(x, i % 4 ? '#8f96d4' : '#ffffff', R() * W, 15 + R() * 40, 1, 1); for (let j = -6; j <= 6; j++) { const w = Math.sqrt(36 - j * j); box(x, '#fff2c8', 82 - w, 27 + j, w * 2, 1); } box(x, '#e6d29a', 79, 25, 3, 2);
    for (const [a, w, h, c, d] of [[-2, 34, 62, '#6a3f6e', '#4e2d58'], [30, 26, 44, '#3f4a8c', '#2d356c'], [104, 28, 50, '#8a5058', '#683a48'], [131, 34, 68, '#4a4590', '#353070']]) { // дома двора
      box(x, '#140e2c', a - 1, 91 - h, w + 2, 200); box(x, c, a, 92 - h, w, 200); box(x, d, a + w - 7, 92 - h, 7, 200); for (let y = 95 - h; y < 230; y += 5) for (let k = (y % 2) * 4; k < w; k += 8) box(x, d, a + k, y, 3, 1);
      box(x, '#140e2c', a - 3, 87 - h, w + 6, 5); box(x, '#ffffff', a - 2, 86 - h, w + 4, 4); for (let k = 0; k < w; k += 5) box(x, '#cfe2ff', a + k, 90 - h, 1, 2 + (k * 7 % 4));
      for (let y = 100 - h; y < 220; y += 15) for (let k = 4; k < w - 6; k += 10) { const on = R() > .4; box(x, '#140e2c', a + k - 1, y - 1, 7, 10); box(x, on ? '#ffc86a' : '#262058', a + k, y, 5, 8); if (on) { box(x, '#fff0c0', a + k, y, 5, 3); box(x, '#a8643a', a + k + 2, y, 1, 8); } box(x, '#ffffff', a + k - 1, y + 9, 7, 1); } }
    box(x, '#140e2c', 0, 232, W, 60); x.drawImage(gradient(W, 54, ['#b9c7f6', '#a5b5ee', '#8fa0e2']), 0, 234); for (let i = 0; i < W; i++) box(x, '#ffffff', i, 233 - 2 * Math.sin(i / 13), 1, 4); for (let i = 0; i < 80; i++) box(x, i % 2 ? '#d5dffc' : '#7f91d6', R() * W, 240 + R() * 48, 2 + R() * 3, 1);
  });
}
function mark(ctx, i, c, t, w = 2) { const s = L().c, [mx, my] = mid(i), p = Math.sin(t * 6) > 0 ? 1 : 0, x = Math.round(mx - s / 2) - p, y = Math.round(my - s / 2) - p, q = s - 1 + p * 2; box(ctx, c, x, y, q, w); box(ctx, c, x, y + q - w, q, w); box(ctx, c, x, y, w, q); box(ctx, c, x + q - w, y, w, q); light(ctx, mx, my, s, c, .35); }
const snow = makeSnow(44, W, H, 17);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') {
    S.tick(dt); fx.step(dt); shake = Math.max(0, shake - dt); hop = Math.max(0, hop - dt); purr = Math.max(0, purr - dt); if (peek && (peek.t -= dt) <= 0) peek = null;
    for (const c of cells) { if (c.t > 0) c.t -= dt; if (c.f > 0) c.f -= dt; } for (const q of lids) q.t -= dt; lids = lids.filter(q => q.t > 0);
    for (const q of flyers) if ((q.t += dt * 1.5) >= 1) { sled++; sfx('drop'); fx.pop(126, 254, '#ffffff', 5, 25); } flyers = flyers.filter(q => q.t < 1);
    if (press && !press.used && (press.t += dt) > .34) { press.used = true; const c = cells[press.i]; if (ready && !c.open) flag(press.i); }
  }
  ctx.drawImage(bg, 0, 0); garland(ctx, t, 0, W, 34, { sag: 7, span: 54 });
  if (cells.length && g.ui.phase !== 'intro') {
    const c = L().c, T = cellArt(c), x0 = ox() + (shake > 0 ? Math.round(Math.sin(shake * 70) * 2) : 0), y0 = oy(), w = L().w * c, h = L().h * c, cw = L().w, s = step();
    box(ctx, '#140e2c', x0 - 6, y0 - 6, w + 12, h + 13); box(ctx, '#7a4630', x0 - 5, y0 - 5, w + 10, h + 11); box(ctx, '#c08a54', x0 - 5, y0 - 5, w + 10, 2); box(ctx, '#5a3024', x0 - 5, y0 + h + 4, w + 10, 2); box(ctx, '#140e2c', x0 - 2, y0 - 2, w + 3, h + 4);
    for (let i = -6; i < w + 6; i++) { box(ctx, '#ffffff', x0 + i, y0 - 7 - (Math.sin(i / 7) + 1) * 1.2, 1, 3); }
    const ring = s?.ring ? near(s.eye) : peek ? near(peek.i) : press && cells[press.i]?.open && cells[press.i].n ? near(press.i) : [];
    cells.forEach((q, i) => {
      const x = x0 + i % cw * c, y = y0 + Math.floor(i / cw) * c, mx = x + c / 2, my = y + c / 2, v = (i * 7 + Math.floor(i / cw)) % 3;
      if (q.open && q.t <= 0) {
        ctx.drawImage(T.dug[v], x, y); const up1 = cells[i - cw]; if (i < cw || !up1.open) box(ctx, 'rgba(8,6,32,.5)', x, y, c - 1, 3); if (i % cw === 0 || !cells[i - 1].open) box(ctx, 'rgba(8,6,32,.35)', x, y, 2, c - 1);
        if (q.boom) { box(ctx, '#7a2450', x, y, c - 1, c - 1); const k = q.f > 0 ? 1 + q.f : 1; put(ctx, A.ice, mx, my, { k }); light(ctx, mx, my, c, '#7ad0ff', .4 + q.f); }
        else if (q.n) { const f = found(i), ok = f === q.n, bad = f > q.n; ctx.globalAlpha = ok ? .38 : 1; digits(ctx, q.n, mx + 1, my + 1, '#0c0a2c', 2); digits(ctx, q.n, mx, my, bad ? (Math.sin(t * 12) > 0 ? '#ff3f5e' : '#ffffff') : NUM[q.n], 2); ctx.globalAlpha = 1; }
      } else {
        const hold = press?.i === i && !press.used, k = hold ? 1 : 0; ctx.drawImage(T.snow[v], x, y - 1 + k); if ((t * 9 + i * 13) % 97 < 1) { box(ctx, '#ffffff', mx - 2, my, 5, 1); box(ctx, '#ffffff', mx, my - 2, 1, 5); }
        if (hold && press.t > .1) { const z = Math.min(1, (press.t - .1) / .24); box(ctx, '#ff5a7a', x + 2, y + c - 4, (c - 5) * z, 2); }
        if (q.flag) { ctx.globalAlpha = .25; box(ctx, '#1a2a6a', mx - 3, my + 4, 9, 2); ctx.globalAlpha = 1; put(ctx, A.flag[Math.floor(t * 3 + i) % 2], mx + 1, my - 1 - Math.max(0, q.f) * 34); }
      }
      if (ring.includes(i)) { ctx.globalAlpha = .28 + .14 * Math.sin(t * 6); box(ctx, '#ffd25a', x, y, c - 1, c - 1); ctx.globalAlpha = 1; }
    });
    for (const q of lids) { const p = 1 - q.t / .32, [mx, my] = mid(q.i); put(ctx, T.snow[q.i % 3], mx + q.d * p * 16, my - Math.sin(p * 2.2) * 13, { k: 1 - p * .7, rot: q.d * p * 3, a: 1 - p }); }
    if (hint) { hint.from.forEach(i => mark(ctx, i, '#ffd25a', t)); hint.safe.forEach(i => mark(ctx, i, '#7dff9a', t)); hint.mines.forEach(i => mark(ctx, i, '#ff5a7a', t)); }
    if (peek) mark(ctx, peek.i, '#ffd25a', t);
    if (s) { if (s.eye !== undefined) mark(ctx, s.eye, '#ffd25a', t); const todo = (s.at || []).filter(i => s.do === 'flag' ? !cells[i].flag : s.do === 'tap' || !cells[i].open); if (s.do !== 'tap') todo.forEach(i => mark(ctx, i, s.do === 'flag' ? '#ff5a7a' : '#7dff9a', t)); if (todo.length && s.do && !press) { const [mx, my] = mid(todo[0]), z = s.do === 'flag' ? (t * .8 % 1 < .7 ? 0 : 3) : Math.abs(Math.sin(t * 4)) * 4; put(ctx, A.hand, mx + 5, my + 8 + z); } }
  }
  // двор внизу: ёлка, снеговик, кот, санки с подарками, Рома
  put(ctx, A.fir2, 5, 238); put(ctx, A.man, 155, 243); if (Math.sin(t * 2) > -.2) for (let i = 0; i < 4; i++) light(ctx, [5, 1, 9, 5][i], 226 + i * 7, 6, ['#ff5a7a', '#ffe95a', '#7ad8ff'][i % 3], .8);
  ctx.globalAlpha = .22; box(ctx, '#1a2a6a', 112, 262, 34, 3); box(ctx, '#1a2a6a', 70, 283, 22, 3); ctx.globalAlpha = 1;
  put(ctx, A.sled, 127, 260); for (let i = 0; i < sled; i++) put(ctx, i % 2 ? A.gift2 : A.gift, 118 + i % 3 * 8 + (i > 5 ? 8 : 0), 254 - Math.floor(i / 3) * 6);
  for (const q of flyers) { const p = q.t; put(ctx, A.gift, q.x + (126 - q.x) * p, q.y + (252 - q.y) * p - Math.sin(p * 3.14) * 40, { rot: p * 6.28, k: 1 + Math.sin(p * 3.14) * .6 }); light(ctx, q.x + (126 - q.x) * p, q.y + (252 - q.y) * p - Math.sin(p * 3.14) * 40, 14, '#ffd25a', .7); }
  put(ctx, t % 4.4 < .15 ? A.catZ : A.cat, 52, 270 - (purr ? Math.abs(Math.sin(t * 9)) * 4 : 0));
  const happy = done && hud.hearts > 0 && !teach.on; drawHero(ctx, 'roma', happy ? 'down' : done ? 'down' : look, hop > 0 ? (hop > .15 ? 0 : 2) : 1, 81, 285 - Math.round(hop > 0 ? Math.sin(hop / .3 * 3.14) * 4 : happy ? Math.abs(Math.sin(t * 8)) * 5 : 0));
  if (teach.on) drawHero(ctx, 'nurken', 'down', 1, 103, 285);
  fx.draw(ctx); drawSnow(ctx, snow, dt, W, H, .75); if (g.ui.phase === 'play') strip(ctx);
}
// картинки правил: · закрыто, ? — чисто, F — флажок, цифры
const CARDS = [
  { m: ['F·F', '·2·', '···'], t: 'Цифра — сколько сосулек в 8 клетках вокруг неё' },
  { m: ['02F', '02F', '011'], t: 'Закрытых клеток столько же, сколько цифра? Все они — сосульки' },
  { m: ['?F1', '?1?', '???'], t: 'Флажков уже столько, сколько цифра? Остальное вокруг — чисто' }
];
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="teach.on ? 0 : 3" title="Сапёр" date="5 января" three="ни разу не наступить на сосульку"
    :clear-text="`Подарков откопано: ${hud.gifts} из ${g.L().gifts}!`" fail-text="Слишком много сосулек… Ещё разок?"
    done-text="Весь двор раскопан, все подарки найдены. Дверка 5 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <template v-if="!teach.on">
      <button class="tool" :class="{ on: flagMode }" style="left: 4%" @click="flagMode = !flagMode">{{ flagMode ? 'флажок' : 'копаю' }}</button>
      <button class="tool" style="right: 4%" :class="{ on: hud.tip }" @click="tip">подсказка {{ hud.tip }}</button>
      <button class="tool q" @click="rules = true; hud.msg = ''">как играть</button>
    </template>
    <div v-else class="teach"><b>Нуркен · урок {{ teach.i + 1 }}/{{ STEPS.length }}</b><p><PixText :t="STEPS[teach.i].t" /></p><button v-if="STEPS[teach.i].btn" @click="lessonNext">{{ STEPS[teach.i].btn }}</button></div>
    <div v-if="rules" class="rules" @pointerdown.stop>
      <h3>Как играть</h3>
      <div v-for="(c, k) in CARDS" :key="k" class="r"><div class="mini"><i v-for="(v, i) in c.m.join('')" :key="i" :class="{ s: v === '·' || v === 'F', ok: v === '?', f: v === 'F' }">{{ '·?F0'.includes(v) ? '' : v }}</i></div><p>{{ c.t }}</p></div>
      <p class="n">Тап — копать. Подержать палец — флажок. Тап по погасшей цифре откроет всё вокруг неё. Гадать не придётся: поле всегда можно решить.</p>
      <div class="b"><button @click="rules = false">понятно</button><button class="g" @click="startLesson">урок ещё раз</button></div>
    </div>
    <template #ct><template v-if="teach.on">урок: как искать сосульки</template><template v-else>подарки {{ hud.gifts }}/{{ g.L().gifts }} · сосульки <b>{{ hud.left }}</b></template></template>
  </GameShell>
</template>

<style scoped>
.q { left: 4%; bottom: calc(var(--p) * 19) !important; }
.teach { position: absolute; left: 5%; right: 5%; top: calc(var(--p) * 180); padding: calc(var(--p) * 4); background: #fff6e6; color: #2a1d52; border: calc(var(--p) * 1) solid #f2c46b; font-size: calc(var(--p) * 3.7); line-height: 1.6; box-shadow: 0 calc(var(--p) * 1.5) 0 #0c0a2c; }
.teach b { color: #b8527a; font-weight: normal; font-size: calc(var(--p) * 3.2); } .teach p { margin: calc(var(--p) * 1.5) 0 0; }
.teach button, .rules button { display: block; margin: calc(var(--p) * 2.5) 0 0 auto; font: inherit; font-size: calc(var(--p) * 3.8); color: #2a1d52; background: #f2c46b; border: 0; padding: calc(var(--p) * 2.4) calc(var(--p) * 4); cursor: pointer; }
.rules { position: absolute; inset: calc(var(--p) * 24) 5% auto; padding: calc(var(--p) * 5); background: #17123c; color: #efe6ff; border: calc(var(--p) * 1) solid #f2c46b; font-size: calc(var(--p) * 3.5); line-height: 1.6; z-index: 5; }
.rules h3 { margin: 0 0 calc(var(--p) * 4); font-size: calc(var(--p) * 5.5); font-weight: normal; color: #ffd86b; text-align: center; } .rules p { margin: 0; }
.r { display: flex; gap: calc(var(--p) * 5); align-items: center; margin-bottom: calc(var(--p) * 5); } .r p { flex: 1; }
.mini { display: grid; grid-template-columns: repeat(3, calc(var(--p) * 11)); grid-auto-rows: calc(var(--p) * 11); gap: calc(var(--p) * .7); }
.mini i { display: flex; align-items: center; justify-content: center; font-style: normal; font-size: calc(var(--p) * 5); background: #2b2766; color: #7ad8ff; } .mini .s { background: #eef2ff; box-shadow: inset 0 calc(var(--p) * -1.5) 0 #93a5e2; } .mini .ok { background: #3fae78; }
.mini .f::before { content: ''; width: calc(var(--p) * 5); height: calc(var(--p) * 4); background: #ff3f5e; border-left: calc(var(--p) * 1) solid #5a3424; }
.n { color: #b9b4e6; font-size: calc(var(--p) * 3.2); } .b { display: flex; justify-content: space-between; } .b button { margin-left: 0; } .b .g { background: #3a2f78; color: #efe6ff; }
:deep(.msg) { z-index: 4; line-height: 1.6; }
</style>
