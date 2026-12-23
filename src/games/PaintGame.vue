<script setup>
// День 20 · «Раскраска» по номерам: выбери цвет — его клетки подсветятся — и веди пальцем. Готовая открытка оживает.
// Картинки — src/data/pictures.js; Нуркен и Рома берутся из утверждённых спрайтов (людей кодом не рисуем).
// Бонусы — чилл-альбом: без ошибок и звёздной строгости, недорисованное сохраняется (save.wip).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, box, put, gradient, canvas, sparks, useGame, strip, DIG, HEART } from './shared/kit.js';
import { light } from './shared/decor.js';
import { PICS, makeGrid } from '../data/pictures.js';
import { SHEETS } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const chill = (name, art, text, end) => ({ name, art, text, end, bonus: true });
const LEVELS = [
  { name: 'Мандарины', text: 'Выбери краску внизу и закрась все клетки с её номером. Можно вести пальцем!', art: 'tang', end: 'Ммм, пахнет Новым годом!' },
  { name: 'Котик', text: 'Клетки выбранного цвета подсвечиваются — так легче найти.', art: 'cat', end: 'Мурр!' },
  { name: 'Ёлка', text: 'Почти как наша в комнате. Не забудь огоньки!', art: 'tree', end: 'С Новым годом!' },
  { name: 'Кто это?', text: 'Кто-то очень знакомый…', art: 'nurken', end: 'Это же Нуркен!', secret: true },
  { name: 'Для Нуркена', text: 'А это — самая красивая открытка ♥', art: 'roma', end: 'Красивее всех ♥' },
  chill('Какао', 'cocoa', 'Чилл-альбом: никаких ошибок и спешки. Можно бросить и дорисовать потом!', 'Осторожно, горячее!'),
  chill('Снеговик', 'snowman', 'Этот точно не упадёт. Рисуй в своё удовольствие.', 'Стоит как вкопанный!'),
  chill('Галата', 'galata', 'Та самая башня на закате. И никакого маркетинга.', 'Ну ладно, красиво…'),
  chill('Пионы', 'peony', 'Букет, который не завянет.', 'Это тебе ♥'),
  chill('Пекарня Ромы', 'bakery', 'Когда-нибудь она откроется по-настоящему.', 'Скоро открытие!'),
  chill('Котик ждёт', 'window', 'Сидит и смотрит на снег. Никуда не торопится. И ты не торопись.', 'Мррр…'),
  chill('Босфор ночью', 'bridge', 'Огни моста и один маленький кораблик.', 'Как из окна автобуса!'),
  chill('Чизкейк', 'cheesecake', 'Испанский. Рисовать его можно бесплатно.', 'Вот это не оверпрайс!'),
  chill('Алматы', 'almaty', 'Горы, башня и огни. Тебя тут ждут.', 'Скоро увидишь сама!'),
  chill('Самолёт', 'plane', 'Над облаками всегда солнце.', 'Летим!'),
  chill('Шарик R♥N', 'ball', 'Самый главный шарик на ёлке.', 'На самую видную ветку!'),
  chill('Мы', 'us', 'Большая картина напоследок. Кисть тут толстая, получится быстро.', 'Вот теперь всё на месте ♥')
];
const hud = reactive({ hearts: 0, part: 0, miss: 0, msg: '' });
let pic = null, sel = 0, done = 0, bad = null, last = null, sndT = 0, now = 0, pops = [], wave = null, order = [], brushAt = null;
const fx = sparks();
const hex = (r, g2, b) => '#' + [r, g2, b].map(v => v.toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const v = rgb(c); return v[0] * .3 + v[1] * .59 + v[2] * .11; };

// герои из спрайтов: цвета сводятся к max краскам
function heroes(p, [who, max]) {
  const list = who === 'both' ? [['roma', 13, 49], ['nurken', 36, 49]] : [[who, 12.5, 0]]; for (const [n] of list) { const s = SHEETS[n]; if (!s.img.complete || !s.img.naturalWidth) return null; }
  const c = canvas(p.w, p.h, x => { for (const [n, cx, foot] of list) { const s = SHEETS[n], X = Math.round(cx - s.fw / 2); if (foot) x.drawImage(s.img, s.fw, 0, s.fw, s.fh, X, foot - s.fh, s.fw, s.fh); else { const top = s.fh - (n === 'roma' ? 38 : 43); x.drawImage(s.img, s.fw, 0, s.fw, 25 + top, X, 4 - top, s.fw, 25 + top); } } });
  const d = c.getContext('2d').getImageData(0, 0, p.w, p.h).data, all = Array.from({ length: p.w * p.h }, (_, i) => d[i * 4 + 3] < 128 ? null : hex(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])), cnt = new Map();
  for (const k of all) if (k) cnt.set(k, (cnt.get(k) || 0) + 1);
  const cl = [...cnt].map(([k, v]) => ({ k, v, rgb: rgb(k), own: [k] }));
  while (cl.length > max) { let bi = 0, bj = 1, bd = 1e9; for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) { const e = Math.hypot(...cl[i].rgb.map((v, q) => v - cl[j].rgb[q])) * Math.sqrt(Math.min(cl[i].v, cl[j].v)); if (e < bd) { bd = e; bi = i; bj = j; } } const a = cl[bi], b = cl[bj], big = a.v >= b.v ? a : b; cl.splice(bj, 1); cl[bi] = { k: big.k, rgb: big.rgb, v: a.v + b.v, own: [...a.own, ...b.own] }; }
  const to = new Map(); cl.forEach(q => q.own.forEach(k => to.set(k, q.k))); return all.map(k => k && to.get(k));
}
// картинка → { w, h, cols, cell }
function picture(id) {
  const p = PICS[id], who = p.sheet && heroes(p, p.sheet); if (p.sheet && !who) return null;
  const col = makeGrid(p.w, p.h, p.f).map((c, i) => who?.[i] || p.pal[c]), cnt = new Map(); for (const c of col) cnt.set(c, (cnt.get(c) || 0) + 1);
  const cols = [...cnt].sort((a, b) => b[1] - a[1]).map(q => q[0]), idx = new Map(cols.map((c, i) => [c, i])); return { id, w: p.w, h: p.h, cols, cell: col.map(c => idx.get(c)), live: p.live };
}
const LETTER = ['010101111101101', '110101110101110', '011100100100011', '110101101101110', '111100110100111', '111100110100100'];
function label(ctx, i, cx, cy, c, s = 1) { const q = i < 9 ? DIG[i + 1] : LETTER[i - 9]; ctx.fillStyle = c; for (let k = 0; k < 15; k++) if (q[k] === '1') ctx.fillRect(Math.round(cx - 1.5 * s) + k % 3 * s, Math.round(cy - 2.5 * s) + Math.floor(k / 3) * s, s, s); }
const cellAt = k => [k % pic.w * pic.c, Math.floor(k / pic.w) * pic.c];
// клетка на листе: пустая — бледная тень будущей картинки с номером, закрашенная — ровный цвет
function ink(x, k, on) {
  const p = pic, c = p.cell[k], [a, b] = cellAt(k); if (on) return box(x, p.cols[c], a, b, p.c, p.c);
  const v = p.secret ? 238 : Math.round(192 + lum(p.cols[c]) * .24), n = p.c > 4 ? 1 : 0; box(x, hex(v - 22, v - 28, v - 16), a, b, p.c, p.c); box(x, hex(v, v - 4, Math.min(255, v + 5)), a, b, p.c - n, p.c - n);
  if (p.c >= 6) label(x, c, a + (p.c - 1) / 2, b + (p.c - 1) / 2, '#8f86a4');
}
function lit() { // слой подсветки выбранной краски
  const p = pic; p.hi = canvas(p.w * p.c, p.h * p.c, x => p.cell.forEach((c, k) => { if (c !== sel || p.on[k]) return; const [a, b] = cellAt(k), n = p.c > 4 ? 1 : 0; box(x, '#e09a2a', a, b, p.c, p.c); box(x, '#ffd860', a, b, p.c - n, p.c - n); if (p.c >= 6) label(x, c, a + (p.c - 1) / 2, b + (p.c - 1) / 2, '#6a3a10'); }));
}
function build() {
  const p = picture(g.L().art); if (!p) return;
  p.secret = g.L().secret; p.all = p.cell.length; p.c = Math.min(9, Math.floor(152 / p.w), Math.floor(188 / p.h)); p.x = Math.round((W - p.w * p.c) / 2); p.y = 23 + Math.round((188 - p.h * p.c) / 2);
  const wip = g.L().bonus && g.save.wip?.[p.id]; p.on = p.cell.map((_, k) => wip?.length === p.all && wip[k] === '1' ? 1 : 0); order = []; p.on.forEach((v, k) => { if (v) order.push(k); });
  p.left = p.cols.map((_, i) => p.cell.reduce((a, c, k) => a + (c === i && !p.on[k] ? 1 : 0), 0));
  pic = p; p.lay = canvas(p.w * p.c, p.h * p.c, x => p.cell.forEach((_, k) => ink(x, k, p.on[k]))); p.lx = p.lay.getContext('2d'); sel = Math.max(0, p.left.findIndex(v => v)); hud.part = Math.floor(order.length / p.all * 100); lit();
}
function keep() { if (!pic || !g.L().bonus) return; g.save.wip ||= {}; if (done || !order.length) delete g.save.wip[pic.id]; else g.save.wip[pic.id] = pic.on.join(''); }
function reset() { S.clear(); fx.clear(); pic = null; done = 0; bad = null; last = null; pops = []; wave = null; brushAt = null; Object.assign(hud, { part: 0, miss: 0 }); build(); }
const g = useLevels(20, LEVELS, { reset });
const S = useGame(hud, 'paint', { g, choose, brush, keep, st: () => ({ pic, sel, done, order }) });
function choose(i) { if (pic && !done && i < pic.cols.length) { sel = i; lit(); sfx('tick', i); } }
function brush(x, y, first) {
  if (!pic || done) return; const p = pic, fx0 = (x - p.x) / p.c, fy0 = (y - p.y) / p.c, r = p.c < 5 ? 3 : p.c < 8 ? 1.5 : .9; let hit = 0;
  for (let j = Math.floor(fy0 - r); j <= fy0 + r; j++) for (let i = Math.floor(fx0 - r); i <= fx0 + r; i++) {
    if (i < 0 || j < 0 || i >= p.w || j >= p.h || Math.hypot(i + .5 - fx0, j + .5 - fy0) > r + .2) continue; const k = j * p.w + i; if (p.cell[k] !== sel) continue; if (p.on[k]) { hit ||= 1; continue; }
    p.on[k] = 1; p.left[sel]--; order.push(k); hit = 2; ink(p.lx, k, true); const [a, b] = cellAt(k); p.hi.getContext('2d').clearRect(a, b, p.c, p.c); if (pops.length < 90) pops.push({ k, t: .22 });
  }
  if (hit === 2) { if (now - sndT > .07) { sndT = now; sfx('tick', 10 - p.left[sel] % 10); } hud.part = Math.floor(order.length / p.all * 100); if (!p.left[sel]) finishColor(); }
  else if (first && !hit && !g.L().bonus) { const i = Math.floor(fx0), j = Math.floor(fy0), k = j * p.w + i; if (i >= 0 && j >= 0 && i < p.w && j < p.h && !p.on[k]) { hud.miss++; bad = { x: p.x + i * p.c, y: p.y + j * p.c, t: .4 }; sfx('wrong'); } }
}
function finishColor() {
  sfx('star', 6); wave = { c: sel, t: 0 }; const [sx, sy, sw] = slot(sel); fx.pop(sx + sw / 2, sy + 10, [pic.cols[sel], '#ffffff'], 14, 60);
  const n = pic.left.findIndex(v => v > 0); if (n >= 0) { sel = n; lit(); return; }
  // готово: быстрый повтор «как рисовали», потом открытка оживает
  const again = order.slice(); done = 1; hud.part = 100; keep(); sfx('open'); const p = pic; p.rep = canvas(p.w * p.c, p.h * p.c, x => p.cell.forEach((_, k) => ink(x, k, false))); p.again = again; p.ri = 0; p.rt = 0;
}
const slot = i => { const n = pic.cols.length, per = n > 6 ? Math.ceil(n / 2) : n, row = Math.floor(i / per), cnt = row ? n - per : per, w = Math.min(25, 152 / per); return [W / 2 - cnt * w / 2 + (i % per) * w, (n > 6 ? 224 : 237) + row * 29, w]; };
function down(p) { if (!pic || done) return; for (let i = 0; i < pic.cols.length; i++) { const [x, y, w] = slot(i); if (p.x >= x && p.x < x + w && p.y >= y - 3 && p.y < y + 26) { choose(i); last = null; return; } } last = p; brushAt = p; brush(p.x, p.y, true); }
function move(p) { if (!last || done) return; brushAt = p; const n = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 3)); for (let i = 1; i <= n; i++) brush(last.x + (p.x - last.x) * i / n, last.y + (p.y - last.y) * i / n, false); last = p; }
function up() { if (last) keep(); last = null; brushAt = null; }

// ---- рисование: стол, лист, краски, стена с готовыми открытками ----
let bg = null, wall = null; const thumbs = {};
function make() {
  bg = gradient(W, H, ['#4a2c3c', '#5c3844', '#6e4650', '#7a5058'], x => {
    for (let y = 16, r = 0; y < H; y += 24, r++) { box(x, '#38202e', 0, y, W, 1); box(x, 'rgba(255,220,190,.10)', 0, y + 1, W, 1); for (let i = 0; i < 9; i++) box(x, i % 2 ? 'rgba(255,220,190,.06)' : 'rgba(30,10,30,.14)', (i * 47 + y * 3) % W, y + 4 + i * 5 % 17, 12 + i * 7 % 22, 1); box(x, '#38202e', (r * 67 + 30) % W, y, 1, 24); }
  });
  wall = gradient(W, H, ['#241a4e', '#33245e', '#46306a', '#58406e'], x => { for (let y = 20; y < H; y += 18) for (let i = y / 18 % 2 * 9; i < W; i += 18) { box(x, 'rgba(255,220,250,.06)', i, y, 3, 1); box(x, 'rgba(255,220,250,.06)', i + 1, y - 1, 1, 3); } });
}
function thumb(id) { if (thumbs[id]) return thumbs[id]; const p = picture(id); if (!p) return null; const k = p.w > 30 ? .5 : 1; return thumbs[id] = canvas(Math.round(p.w * k) + 4, Math.round(p.h * k) + 6, x => { box(x, '#140e1c', 0, 0, 99, 99); box(x, '#fffaf0', 0, 0, p.w * k + 3, p.h * k + 5); x.imageSmoothingEnabled = false; x.drawImage(canvas(p.w, p.h, q => p.cell.forEach((c, i) => box(q, p.cols[c], i % p.w, Math.floor(i / p.w), 1, 1))), 1, 1, p.w * k, p.h * k); }); }
function gallery(ctx, t) {
  ctx.drawImage(wall, 0, 0);
  const row = (list, y, dx) => { for (let x = 0; x < W; x += 2) box(ctx, '#c9a06a', x, y + Math.round(Math.sin(x / W * Math.PI) * 3), 2, 1); list.forEach((l, i) => { const im = thumb(l.art), x = dx + i * 32 + 16; if (!im || x < -20 || x > W + 20) return; const yy = y + Math.round(Math.sin(Math.max(0, Math.min(1, x / W)) * Math.PI) * 3); put(ctx, im, x, yy + im.height / 2, { rot: Math.sin(t * 1.3 + i * 1.7) * .035 }); box(ctx, '#140e1c', x - 2, yy - 3, 4, 7); box(ctx, ['#ff8ab0', '#7ad8ff', '#ffd25a'][i % 3], x - 1, yy - 2, 2, 5); }); };
  const st = g.save.stars, a = LEVELS.filter((l, i) => !l.bonus && st[i]), b = LEVELS.filter((l, i) => l.bonus && st[i]); row(a, 8, (W - a.length * 32) / 2);
  if (b.length) { const w = b.length * 32; if (w <= W) row(b, 46, (W - w) / 2); else { const o = t * 6 % w; row([...b, ...b], 46, -o); } }
}
const TIP = [[0, 0, 2, 2], [1, 1, 3, 3]];
function draw(ctx, t, dt) {
  if (!bg) make(); now = t; const ph = g.ui.phase;
  if (ph === 'menu' || ph === 'done') return gallery(ctx, t);
  if (ph === 'play') { S.tick(dt); if (!pic) build(); if (bad && (bad.t -= dt) <= 0) bad = null; }
  fx.step(dt); for (const q of pops) q.t -= dt; pops = pops.filter(q => q.t > 0); if (wave && (wave.t += dt) > 1) wave = null;
  ctx.drawImage(bg, 0, 0); light(ctx, 81, 100, 130, '#ffb870', .3);
  if (pic && ph !== 'intro') {
    const p = pic, w = p.w * p.c, h = p.h * p.c;
    box(ctx, 'rgba(20,10,24,.55)', p.x - 2, p.y - 1, w + 8, h + 8); box(ctx, done > 1 ? '#a8763a' : '#efe6da', p.x - 4, p.y - 4, w + 8, h + 8); box(ctx, done > 1 ? '#ffd98a' : '#fffaf0', p.x - 4, p.y - 4, w + 7, h + 7);
    if (done === 1) { // повтор
      p.rt += dt; const want = Math.min(p.all, Math.floor(p.all * Math.min(1, p.rt / 1.7) ** 1.3)); const x = p.rep.getContext('2d'); while (p.ri < want) ink(x, p.again[p.ri++], true); ctx.drawImage(p.rep, p.x, p.y);
      if (p.ri >= p.all && p.rt > 1.8) { done = 2; p.t0 = t; sfx('gold'); fx.pop(81, p.y + h / 2, ['#ffd25a', '#ffffff', '#ff8ab8'], 40, 110); S.say(g.L().end, 2.6); S.later(() => g.clear(g.L().bonus || hud.miss <= 2 ? 3 : hud.miss <= 6 ? 2 : 1), 2.8); }
    } else {
      ctx.drawImage(p.lay, p.x, p.y);
      if (!done) { ctx.globalAlpha = .72 + .28 * Math.sin(t * 5); ctx.drawImage(p.hi, p.x, p.y); ctx.globalAlpha = 1; }
      for (const q of pops) { const [a, b] = cellAt(q.k), s = Math.round(p.c * (1 + q.t * 2.4)), m = (s - p.c) / 2; box(ctx, p.cols[p.cell[q.k]], p.x + a - m, p.y + b - m, s, s); ctx.globalAlpha = q.t * 3; box(ctx, '#ffffff', p.x + a - m, p.y + b - m, s, s); ctx.globalAlpha = 1; }
      if (wave) for (let k = 0; k < p.all; k++) if (p.cell[k] === wave.c) { const e = wave.t * 1.7 - (k % p.w + Math.floor(k / p.w)) / (p.w + p.h); if (e > 0 && e < .22) { const [a, b] = cellAt(k); ctx.globalAlpha = .75 * (1 - e / .22); box(ctx, '#ffffff', p.x + a, p.y + b, p.c, p.c); } } ctx.globalAlpha = 1;
      // мало осталось — показать, где
      if (!done && p.left[sel] <= 6) for (let k = 0; k < p.all; k++) if (p.cell[k] === sel && !p.on[k]) { const [a, b] = cellAt(k), r = p.c / 2 + 3 + (t * 9 % 5); ctx.globalAlpha = 1 - (t * 9 % 5) / 6; ctx.strokeStyle = '#ff3a7a'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(p.x + a + p.c / 2 - r) + .5, Math.round(p.y + b + p.c / 2 - r) + .5, Math.round(r * 2) - 1, Math.round(r * 2) - 1); ctx.globalAlpha = 1; }
      if (done === 2 && p.live) { const c = p.c; ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, w, h); ctx.clip(); p.live({ dot(col, x, y, ww, hh, a = 1) { ctx.globalAlpha = Math.max(0, Math.min(1, a)); box(ctx, col, p.x + x * c, p.y + y * c, Math.max(1, ww * c), Math.max(1, hh * c)); ctx.globalAlpha = 1; }, light(x, y, r, col, a) { light(ctx, p.x + x * c, p.y + y * c, r * c, col, a); } }, t); ctx.restore(); }
    }
    if (bad) { ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 1; ctx.strokeRect(bad.x - .5, bad.y - .5, p.c + 1, p.c + 1); }
    if (done < 2) for (const [x, y, c] of [[p.x - 5, p.y - 5, '#ff8ab0'], [p.x + w - 9, p.y - 5, '#7ad8ff']]) { ctx.globalAlpha = .85; box(ctx, c, x, y, 14, 5); box(ctx, '#ffffff', x + 2, y + 2, 2, 1); box(ctx, '#ffffff', x + 7, y + 2, 2, 1); ctx.globalAlpha = 1; } // скотч
    if (done === 2) for (let i = 0; i < 10; i++) { const a = t * .7 + i * .628; put(ctx, HEART, 81 + Math.cos(a) * Math.min(76, w / 2 + 8), p.y + h / 2 + Math.sin(a) * (h / 2 + 5)); }
    else { // коробка с красками
      const n = p.cols.length, y0 = slot(0)[1] - 6; box(ctx, '#140e1c', 2, y0 - 1, 158, n > 6 ? 64 : 35); box(ctx, '#3a3f6a', 3, y0, 156, n > 6 ? 62 : 33); box(ctx, '#5a62a0', 3, y0, 156, 1);
      p.cols.forEach((c, i) => {
        const [x, y, s] = slot(i), on = i === sel && !done, up1 = on ? 3 + Math.round(Math.sin(t * 5) * .6) : 0, yy = y - up1, m = lum(c) > 130 ? '#2a1d3a' : '#ffffff';
        box(ctx, '#1c1e3e', x + 1, y + 1, s - 2, 23); box(ctx, on ? '#ffd25a' : '#c8cde8', x + 1, yy, s - 2, 23); box(ctx, on ? '#a8761e' : '#7a80a8', x + 1, yy + 21, s - 2, 2); box(ctx, c, x + 3, yy + 2, s - 6, 18);
        ctx.globalAlpha = .4; box(ctx, '#ffffff', x + 4, yy + 3, s - 9, 1); box(ctx, '#ffffff', x + 4, yy + 3, 1, 5); ctx.globalAlpha = .25; box(ctx, '#000000', x + 3, yy + 18, s - 6, 2); ctx.globalAlpha = 1;
        if (p.left[i]) { label(ctx, i, x + s / 2, yy + 9, m, 2); const tot = p.tot ||= p.cols.map((_, q) => p.cell.filter(v => v === q).length); box(ctx, '#1c1e3e', x + 3, yy + 17, s - 6, 2); box(ctx, '#8ee07a', x + 3, yy + 17, (s - 6) * (1 - p.left[i] / tot[i]), 2); }
        else for (const [a, b] of [[-4, 0], [-3, 1], [-2, 2], [-1, 3], [0, 2], [1, 1], [2, 0], [3, -1], [4, -2]]) box(ctx, m, x + s / 2 + a, yy + 9 + b, 1, 2);
      });
    }
    if (brushAt && !done) { const { x, y } = brushAt, c = p.cols[sel]; for (let i = 0; i < 26; i++) { const a = x + 3 + i * .62, b = y - 5 - i; box(ctx, '#140e1c', a - 2, b, i < 6 ? 6 : 5, 1); box(ctx, i < 6 ? '#c9cfe8' : i % 9 === 0 ? '#ffd25a' : '#c8583a', a - 1, b, i < 6 ? 4 : 3, 1); } box(ctx, '#140e1c', x - 2, y - 6, 8, 7); for (const [a, b, q, r] of TIP) box(ctx, c, x - 1 + a, y - 3 + b - 1, q + 2, r); box(ctx, c, x, y - 5, 5, 4); box(ctx, '#ffffff', x + 1, y - 5, 1, 1); }
  }
  fx.draw(ctx); if (ph === 'play') strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Раскраска" date="8 января" low :three="g.L().bonus ? 'просто дорисовать, ошибок тут нет' : 'промахнуться мимо цвета не больше двух раз'"
    :clear-text="g.L().bonus ? 'В альбом! Можно ещё одну.' : 'Готово! Повесим на стену.'" fail-text="Попробуем ещё?"
    done-text="Открытки готовы и едут в Алматы вместе с Ромой. Дверка 8 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="keep(); emit('exit')">
    <template #ct><template v-if="g.L().bonus">чилл · </template><template v-else>промахи {{ hud.miss }} · </template>готово <b>{{ hud.part }}%</b></template>
  </GameShell>
</template>
