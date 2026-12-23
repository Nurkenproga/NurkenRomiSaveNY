<script setup>
// День 16 · «Пузыри»: стреляй ёлочными шариками, три одинаковых — лопаются, всё, что повисло без опоры, падает.
// Веди пальцем — прицел, отпусти — выстрел. Несколько промахов подряд — сверху опускается новый ряд. За красную линию нельзя.
// Лопнула 7+ — следующий шарик радужный (подходит ко всему), обвал 7+ — бомбочка. Лёд ломается от хлопка рядом, подарок даёт радужный.
// Бонусные уровни — картинки (map: строки по 9/8 шариков) и «метель» (storm: ряд каждые N секунд).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, pick, canvas, clamp, box, put, gradient, orb, sparks, useGame, strip } from './shared/kit.js';
import { makeSnow, drawSnow, mulberry } from '../pixel/util.js';
import { light, garland, fir, catSit } from './shared/decor.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const D = 17, RH = 15, COLS = 9, X0 = 13, TOP = 26, SX = 81, SY = 250, LINE = 214;
const LEVELS = [
  { name: 'Три цвета', text: 'Веди пальцем — целься, отпусти — выстрел. Три одинаковых шарика лопаются!', rows: 4, col: 3, miss: 7 },
  { name: 'Рикошет', text: 'Шарик отскакивает от стен — так можно попасть в самый угол.', rows: 5, col: 4, miss: 7 },
  { name: 'Обвал', text: 'Лопни те, на которых всё держится, — остальные упадут сами!', rows: 6, col: 4, miss: 6 },
  { name: 'Пять цветов', text: 'Тапни по запасному шарику слева, чтобы поменять его местами.', rows: 6, col: 5, miss: 8 },
  { name: 'Вся коробка', text: 'Самая большая гора шариков. Не пусти их за красную линию ♥', rows: 7, col: 5, miss: 8 },
  // r — красный, b — синий, y — жёлтый, g — зелёный, v — сиреневый, i — лёд, p — подарок
  { name: 'Сердце', text: 'Сердце из шариков! Семь и больше за раз — и получишь радужный: он подходит к любому цвету.', bonus: true, col: 3, miss: 8, map: ['bybybybyb', 'yrrybrry', 'brrrbrrry', 'yrrrrrrb', 'byrrrrrby', 'ybrrrryb', 'byyrrrbby', 'ybbrrbyy', 'bbyyrybyb'] },
  { name: 'Ёлочка', text: 'Наряженная ёлка. Обвали семь шариков сразу — получишь бомбочку!', bonus: true, col: 5, miss: 8, map: ['vbvbybvbv', 'bvvggvvb', 'vbvgrgvbv', 'bvggrgvb', 'vbgyggbbv', 'vggrgygb', 'bgyggrggv', 'ggrggygg', 'vbvbrbvbv'] },
  { name: 'Ледяная корка', text: 'Лёд не лопнуть напрямую: хлопни шарики рядом — и он треснет.', bonus: true, col: 4, miss: 8, map: ['rribbbirr', 'riggggir', 'yyiggiyyb', 'yirrrriy', 'bbiyyyibb', 'biggggib', 'rriibiirr'] },
  { name: 'Подарки', text: 'Внутри горы спрятаны подарки. Хлопни рядом — из каждого выпадет радужный шарик!', bonus: true, col: 5, miss: 7, map: ['bbgpvvyyr', 'bggvvpyr', 'rrpggbbyv', 'rrggpbyv', 'yyvvrrpgg', 'yvpbbrrg', 'ggybbvvrr', 'gyypvvrr'] },
  { name: 'Котик', text: 'Мяу! Разбери котика, пока он не уснул.', bonus: true, col: 5, miss: 8, map: ['byvbvbvyb', 'byybvyyb', 'vyryryryv', 'byyyyyyb', 'yygyyygyv', 'yygyygyb', 'rryyvyyrr', 'byvrrvyb', 'bbyvyvybb'] },
  { name: 'Метель', text: 'Метель! Новый ряд опускается каждые 16 секунд, успевай. Держись ♥', bonus: true, rows: 5, col: 4, miss: 99, storm: 16, par: 3 }
];
const ICE = 5, GIFT = 6, RAIN = 7, BOMB = 8, CODE = { r: 0, b: 1, y: 2, g: 3, v: 4, i: ICE, p: GIFT };
const hud = reactive({ hearts: 0, left: 0, miss: 0, score: 0, msg: '' });
let rows = [], par = 0, ball = null, cur = 0, nxt = 1, aim = null, falls = [], added = 0, shots = 0, done = false, combo = 0, shake = 0, rings = [], stormT = 0, recoil = 0, gifts = 0;
const fx = sparks();
const cfg = () => g.ui.endless ? { rows: 5, col: hud.score > 300 ? 5 : 4, miss: Math.max(2, 5 - Math.floor(hud.score / 350)) } : g.L();
const odd = r => (r + par) % 2, cx = (r, c) => X0 + c * D + (odd(r) ? D / 2 : 0), cy = r => TOP + r * RH, n = r => odd(r) ? COLS - 1 : COLS;
const each = f => rows.forEach((q, r) => q.forEach((v, c) => { if (v !== null) f(v, r, c); }));
const near = (r, c) => { const o = odd(r) ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]].filter(([a, b]) => a >= 0 && b >= 0 && b < n(a)); };
const at = (r, c) => rows[r]?.[c] ?? null;
function fresh(r) { const k = cfg().col, q = []; for (let c = 0; c < n(r); c++) q.push(c && Math.random() < .48 ? q[c - 1] : Math.floor(Math.random() * k)); return q; }
function colors() { const s = new Set(); each(v => v < 5 && s.add(v)); return s.size ? [...s] : [0, 1, 2]; }
function reset() {
  S.clear(); fx.clear(); par = 0; rows = []; ball = null; aim = null; falls = []; added = shots = combo = 0; done = false; shake = 0; rings = []; stormT = cfg().storm || 0; recoil = gifts = 0;
  if (cfg().map) { rows = cfg().map.map((q, r) => [...q].slice(0, n(r)).map(ch => CODE[ch] ?? null)); drop(); falls = []; }
  else for (let r = 0; r < cfg().rows; r++) rows.push(fresh(r));
  cur = pick(colors()); nxt = pick(colors()); Object.assign(hud, { miss: cfg().miss, score: 0 }); count();
}
function count() { let k = 0; each(() => k++); hud.left = k; }
const g = useLevels(16, LEVELS, { reset });
const S = useGame(hud, 'bub', { g, tick: update, shoot, swap, st: () => ({ rows, ball, cur, nxt, done, added, shots, cx, cy, n, near, SX, SY, D, stormT }) });
function swap() { if (!ball) { [cur, nxt] = [nxt, cur]; sfx('turn'); } }
function shoot(a) { if (ball || done) return; recoil = .18; ball = { x: SX, y: SY, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, v: cur }; cur = nxt; nxt = pick(colors()); shots++; sfx('throw'); }
function land() {
  wasRain = ball.v === RAIN; let best = null, bd = 1e9;
  for (let r = 0; r <= rows.length; r++) for (let c = 0; c < n(r); c++) { if (at(r, c) !== null) continue; if (r && !near(r, c).some(([a, b]) => at(a, b) !== null)) continue; const d = Math.hypot(cx(r, c) - ball.x, cy(r) - ball.y); if (d < bd) { bd = d; best = [r, c]; } }
  const [r, c] = best; let v = ball.v; if (!rows[r]) rows[r] = Array(n(r)).fill(null); ball = null; let q = [];
  if (v === BOMB) { // бомбочка: всё в двух шариках вокруг
    q = [[r, c]]; const seen = new Set([r + ',' + c]); for (let k = 0, from = 0; k < 2; k++) { const to = q.length; for (let i = from; i < to; i++) for (const [a, b] of near(...q[i])) if (!seen.has(a + ',' + b)) { seen.add(a + ',' + b); q.push([a, b]); } from = to; }
    q = q.filter(([a, b]) => at(a, b) !== null); sfx('boom'); shake = .3; ring(cx(r, c), cy(r), '#ffb35c', 34);
  } else {
    const group = w => { const seen = new Set([r + ',' + c]), g1 = [[r, c]]; for (let i = 0; i < g1.length; i++) for (const [a, b] of near(...g1[i])) if (at(a, b) === w && !seen.has(a + ',' + b)) { seen.add(a + ',' + b); g1.push([a, b]); } return g1; };
    if (v === RAIN) { let top = 0; for (const [a, b] of near(r, c)) { const w = at(a, b); if (w !== null && w < 5) { const k = group(w).length; if (k > top) { top = k; v = w; } } } if (v === RAIN) v = pick(colors()); if (top === 2) q = group(v); }
    rows[r][c] = v; if (q.length < 2) q = group(v); if (q.length < 3 && !(q.length === 2 && v !== null && wasRain)) q = [];
  }
  wasRain = false;
  if (q.length) {
    combo++; sfx('merge', Math.min(9, q.length + combo - 2)); const crack = new Set();
    for (const [a, b] of q) { const w = at(a, b); rows[a][b] = null; pop(cx(a, b), cy(a), w ?? v); if (w === GIFT) gifts++; for (const [e, f] of near(a, b)) if (at(e, f) === ICE || at(e, f) === GIFT) crack.add(e + ',' + f); }
    for (const k of crack) { const [a, b] = k.split(',').map(Number), w = at(a, b); if (w === null) continue; rows[a][b] = null; pop(cx(a, b), cy(a), w); if (w === GIFT) { gifts++; sfx('gold'); S.say('Радужный шарик!', .9); } else sfx('crack'); }
    const dr = drop(); hud.score += q.length * 5 + dr * 10;
    if (dr >= 3) { S.say(`Обвал! −${dr}`, .9); sfx('gold'); }
    if (dr >= 7) { nxt = BOMB; S.say('Обвал! Держи бомбочку', 1.1); } else if (gifts) { gifts--; nxt = RAIN; } else if (q.length >= 7 && nxt < 5) { nxt = RAIN; S.say('Вот это да! Радужный шарик', 1.1); }
  } else { combo = 0; sfx('drop'); if (--hud.miss <= 0) { hud.miss = cfg().miss; lower(); } }
  while (rows.length && rows[rows.length - 1].every(w => w === null)) rows.pop();
  count(); const has = colors(); if (cur < 5 && !has.includes(cur)) cur = pick(has); if (nxt < 5 && !has.includes(nxt)) nxt = pick(has);
  if (!hud.left) { if (g.ui.endless) { S.say('Чисто! +100'); hud.score += 100; for (let k = 0; k < 5; k++) rows.push(fresh(k)); count(); return; } done = true; sfx('open'); S.say('Всё чисто!'); S.later(() => g.clear(added <= (cfg().par || 0) ? 3 : added <= (cfg().par || 0) + 2 ? 2 : 1), 1.1); }
  else over();
}
function over() {
  if (!done && rows.length && cy(rows.length - 1) + D / 2 > LINE) { done = true; S.say('Шарики за линией!'); S.later(() => g.ui.endless ? g.over(hud.score) : g.fail(), 1.1); }
}
let wasRain = false;
const ring = (x, y, c, r1 = 13) => rings.push({ x, y, c, r1, t: .3 });
function pop(x, y, v) { const c = COL[v] || COL[0]; fx.pop(x, y, [c[1], c[2], '#ffffff'], 9, 60); ring(x, y, c[2]); }
function drop() { // всё, что не держится за потолок, падает
  const hold = new Set(), s = []; rows[0]?.forEach((w, b) => { if (w !== null) { hold.add('0,' + b); s.push([0, b]); } }); for (let i = 0; i < s.length; i++) for (const [a, b] of near(...s[i])) if (at(a, b) !== null && !hold.has(a + ',' + b)) { hold.add(a + ',' + b); s.push([a, b]); }
  let dr = 0; each((w, a, b) => { if (!hold.has(a + ',' + b)) { dr++; if (w === GIFT) gifts++; falls.push({ x: cx(a, b), y: cy(a), v: w, vx: (Math.random() - .5) * 40, vy: -30 }); rows[a][b] = null; } }); return dr;
}
function lower() { par ^= 1; rows.unshift(fresh(0)); added++; shake = .3; sfx('thud'); S.say('Новый ряд!', .8); }
function update(dt) {
  S.tick(dt); fx.step(dt); shake = Math.max(0, shake - dt); recoil = Math.max(0, recoil - dt);
  for (const q of rings) q.t -= dt; rings = rings.filter(q => q.t > 0);
  if (cfg().storm && !done && !ball && (stormT -= dt) <= 0) { stormT = cfg().storm; lower(); count(); over(); }
  for (const f of falls) { f.vy += 420 * dt; f.y += f.vy * dt; f.x += f.vx * dt; } falls = falls.filter(f => f.y < H + 12);
  if (!ball) return;
  for (let k = 0; k < 4 && ball; k++) {
    ball.x += ball.vx * dt / 4; ball.y += ball.vy * dt / 4;
    if (ball.x < X0) { ball.x = X0; ball.vx = Math.abs(ball.vx); sfx('tick'); } if (ball.x > W - X0) { ball.x = W - X0; ball.vx = -Math.abs(ball.vx); sfx('tick'); }
    let hit = ball.y <= TOP; each((v, r, c) => { if (Math.hypot(cx(r, c) - ball.x, cy(r) - ball.y) < D - 3) hit = true; }); if (hit) land();
  }
}

// ---- рисование ----
const COL = [['#8a1430', '#e0384f', '#ff8a9a'], ['#1c4a9a', '#3f86e0', '#9fd0ff'], ['#a8681a', '#f2b83a', '#ffe9a0'], ['#1c6a48', '#3fb070', '#a8f0c0'], ['#5a2a9a', '#a06ae8', '#e0c0ff'], ['#6aa8dc', '#b4e2fa', '#ffffff'], ['#b02848', '#ff6a8a', '#ffe0a0'], ['#ff5a7a', '#ffd25a', '#ffffff'], ['#1a1430', '#3a3258', '#8a80b8']];
let bg = null, A = null;
function make() {
  const deco = [(x, m) => { x.fillStyle = '#fff'; for (let i = -6; i <= 6; i++) x.fillRect(m + i, m + 1 + (Math.abs(i) % 3), 1, 1); }, (x, m) => { x.fillStyle = '#eaf6ff'; for (const [i, j] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) x.fillRect(m + i, m + j, 1, 1); }, (x, m) => { x.fillStyle = '#c8243c'; x.fillRect(m - 6, m, 13, 2); }, (x, m) => { x.fillStyle = '#ffe95a'; for (const [i, j] of [[-3, 2], [2, 3], [3, -2], [-1, -1], [0, 5]]) x.fillRect(m + i, m + j, 2, 1); }, (x, m) => { x.fillStyle = '#ffd0ff'; for (let k = -5; k <= 5; k++) x.fillRect(m + k, m - Math.round(k * .5), 1, 2); }];
  deco.push((x, m) => { x.fillStyle = '#ffffff'; for (const [i, j] of [[-3, -1], [-2, 0], [-1, 1], [0, 1], [1, 2], [0, -2], [1, -3], [2, 4], [-3, 4], [3, -1], [4, 0]]) x.fillRect(m + i, m + j, 1, 1); x.fillStyle = '#5a98d0'; for (const [i, j] of [[-2, 1], [0, 2], [1, 3], [1, -2], [4, 1]]) x.fillRect(m + i, m + j, 1, 1); },
    (x, m) => { box(x, '#ffd86a', m - 1, m - 6, 3, 13); box(x, '#ffd86a', m - 6, m - 1, 13, 3); box(x, '#a86a1a', m - 1, m + 2, 3, 1); for (const d of [-4, 2]) box(x, '#fff0a8', m + d, m - 4, 3, 3); },
    (x, m) => { const c = ['#ff5a7a', '#ffb04a', '#ffe95a', '#6ad080', '#5ab0ff', '#b07cff']; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.hypot(i, j) < 6.4) { x.fillStyle = c[Math.floor((Math.atan2(j, i) / 6.283 + 1 + Math.hypot(i, j) * .05) * 6) % 6]; x.fillRect(m + i, m + j, 1, 1); } },
    (x, m) => { box(x, '#8a80b8', m - 4, m - 4, 3, 2); box(x, '#ff5a6a', m - 3, m + 1, 7, 2); box(x, '#c8905a', m, m - 8, 2, 2); });
  A = COL.map((c, i) => orb(7, c, deco[i])); A.fir = fir(62, 20); A.fir2 = fir(44, 14); A.cat = catSit(0, 1); A.catZ = catSit(0, 1, true);
  const R = mulberry(16);
  bg = gradient(W, H, ['#070a28', '#0f1444', '#1f2060', '#3a2f7c', '#5c4490', '#7a5a9c', '#7a5a9c'], x => {
    for (let i = 0; i < 90; i++) box(x, i % 5 ? '#8a94d0' : '#fff', R() * W, 15 + R() * 130, 1, 1);
    for (let j = -9; j <= 9; j++) { const w = Math.sqrt(81 - j * j); box(x, '#fff2c8', 128 - w, 142 + j, w * 2, 1); } box(x, '#e6d29a', 123, 139, 4, 3); box(x, '#e6d29a', 131, 145, 3, 3);
    // горы, домики и ёлки за окном
    for (const [a, top, w, c, sn] of [[26, 146, 60, '#2c2a6c', '#a8b4ea'], [86, 132, 84, '#38327c', '#dfe6ff'], [146, 152, 54, '#2c2a6c', '#a8b4ea']]) for (let y = 0; y < 82; y++) { const h = Math.round(w * y / 82); box(x, c, a - h, top + y, h * 2, 1); if (y < 26) for (let i = -h; i < h; i++) if (y < 13 + ((i * 7 + y * 3) & 11)) box(x, i > h * .15 ? '#8a98dc' : sn, a + i, top + y, 1, 1); }
    for (let i = 0; i < W; i += 5) { const h = 9 + (i * 7 % 12); for (let y = 0; y < h; y++) box(x, '#16204e', i - y * .4, 214 - h + y, y * .8 + 1, 1); }
    for (let i = 0; i < W; i++) box(x, '#c8d4fa', i, 212 - 4 * Math.sin(i / 20), 1, 22); for (const [a, c] of [[24, '#a8485a'], [62, '#4a6aa8'], [104, '#b8783e']]) { box(x, '#140e1c', a - 1, 197, 20, 15); box(x, c, a, 198, 18, 14); for (let k = 0; k < 8; k++) { box(x, '#140e1c', a - 3 + k - 1, 197 - k, 26 - k * 2, 1); box(x, '#fff', a - 3 + k, 197 - k, 24 - k * 2, 1); } for (const e of [3, 11]) { box(x, '#ffd27a', a + e, 202, 4, 5); box(x, '#fff4cc', a + e, 202, 4, 2); } }
    // рама окна
    const wood = (a, b, w, h) => { box(x, '#140e1c', a - 1, b - 1, w + 2, h + 2); box(x, '#8a5030', a, b, w, h); }; wood(0, 14, W, 4); box(x, '#d09a60', 0, 14, W, 1); for (const a of [0, W - 4]) { wood(a, 14, 4, 216); box(x, '#d09a60', a ? a : 3, 18, 1, 212); for (let y = 24; y < 226; y += 13) box(x, '#6a3a22', a + 1, y, 2, 1); }
    // подоконник в снегу, комната
    box(x, '#140e1c', 0, 226, W, 62); box(x, '#d8a068', 0, 230, W, 7); box(x, '#f6cf98', 0, 230, W, 1); box(x, '#8a5430', 0, 236, W, 2); for (let i = 0; i < W; i++) { const h = 3 + Math.sin(i / 11) * 1.5 + Math.sin(i / 4) * .8; box(x, '#fff', i, 230 - h, 1, h); box(x, '#c3d1f8', i, 229, 1, 1); }
    x.drawImage(gradient(W, 50, ['#4a2a5e', '#3a2050', '#2c1844']), 0, 238); for (let i = 0; i < W; i += 14) box(x, 'rgba(255,220,240,.05)', i, 238, 7, 40); box(x, '#140e1c', 0, 276, W, 12); for (let i = 0; i < W; i += 20) { box(x, '#7a4630', i, 277, 19, 5); box(x, '#7a4630', i - 9, 283, 19, 5); }
  });
}
const snow = makeSnow(40, W, 226, 16);
function draw(ctx, t, dt) {
  if (!bg) make();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  // северное сияние
  for (let x = 4; x < W - 4; x += 2) { const y = 52 + Math.sin(x * .045 + t * .35) * 16 + Math.sin(x * .11 - t * .5) * 6, h = 34 + Math.sin(x * .2 + t) * 10; for (let k = 0; k < 6; k++) { ctx.globalAlpha = .13 * (1 - k / 6); box(ctx, k < 3 ? '#5affc0' : '#a07aff', x, y - k * h / 6, 2, h / 6); } } ctx.globalAlpha = 1;
  drawSnow(ctx, snow, cfg().storm && g.ui.phase === 'play' ? dt * 4 : dt, W, 226, .75);
  const low = rows.length ? cy(rows.length - 1) + D / 2 : 0, hot = low > LINE - 24;
  for (let x = 6; x < W - 5; x += 6) box(ctx, hot && Math.floor(t * 6) % 2 ? '#ffd0d8' : '#ff4a6a', x, LINE, 3, 1); if (hot) { ctx.globalAlpha = .1 + .06 * Math.sin(t * 8); box(ctx, '#ff3a5a', 4, LINE - 24, W - 8, 24); ctx.globalAlpha = 1; }
  const sh = shake > 0 ? Math.round(Math.sin(shake * 60) * 2) : 0, gl = (t * 40) % 420; // по шарикам пробегает блик
  each((v, r, c) => { const x = cx(r, c) + sh, y = cy(r) + (hot && r > rows.length - 3 ? Math.sin(t * 14 + c) * .6 : 0); put(ctx, A[v], x, y); if (Math.abs(x + y - gl) < 5) { box(ctx, '#ffffff', x - 3, y - 4, 3, 2); box(ctx, '#ffffff', x - 4, y - 2, 1, 2); } if (v === GIFT) light(ctx, x, y, 14, '#ffd25a', .35 + .15 * Math.sin(t * 5 + c)); });
  if (aim && !ball && !done) { // пунктир с отскоками
    let x = SX, y = SY, vx = Math.cos(aim), vy = Math.sin(aim); for (let k = 0; k < 74; k++) { x += vx * 4; y += vy * 4; if (x < X0 || x > W - X0) { vx = -vx; x = clamp(x, X0, W - X0); } let hit = y < TOP; each((v, r, c) => { if (Math.hypot(cx(r, c) - x, cy(r) - y) < D - 4) hit = true; }); if (hit) { ctx.globalAlpha = .5; put(ctx, A[cur], x, y); ctx.globalAlpha = 1; break; } if ((k + Math.floor(t * 12)) % 3 === 0 && k > 2) { box(ctx, '#140e1c', x - 1, y - 1, 4, 4); box(ctx, COL[cur][2], x, y, 2, 2); } }
  }
  for (const f of falls) put(ctx, A[f.v], f.x, f.y);
  for (const q of rings) { const p = 1 - q.t / .3, R = 5 + p * q.r1; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; box(ctx, k % 2 ? '#fff' : q.c, q.x + Math.cos(a) * R, q.y + Math.sin(a) * R, p < .5 ? 2 : 1, p < .5 ? 2 : 1); } light(ctx, q.x, q.y, 18, q.c, q.t * 1.6); }
  if (ball) { for (let k = 1; k < 5; k++) { ctx.globalAlpha = .5 - k * .1; box(ctx, COL[ball.v][2], ball.x - ball.vx * k * .012 - 2, ball.y - ball.vy * k * .012 - 2, 5 - k, 5 - k); } ctx.globalAlpha = 1; put(ctx, A[ball.v], ball.x, ball.y); }
  garland(ctx, t, 4, W - 4, 228, { sag: 5, span: 51 });
  // ёлка, кот, Рома и хлопушка-пушка
  put(ctx, A.fir2, 9, 266); for (let i = 0; i < 5; i++) { const a = [9, 5, 13, 7, 14][i], b = 252 + i * 6; if (Math.sin(t * 2 + i * 2) > -.3) light(ctx, a, b, 7, ['#ff5a7a', '#ffe95a', '#7ad8ff'][i % 3], .7); box(ctx, ['#ff5a7a', '#ffe95a', '#7ad8ff'][i % 3], a - 1, b - 1, 2, 2); }
  drawHero(ctx, 'roma', aim && Math.cos(aim) < -.2 ? 'left' : 'up', 1, 114, 284 - (combo > 1 ? Math.abs(Math.sin(t * 8)) * 2 : 0)); put(ctx, t % 4 < .15 ? A.catZ : A.cat, 146, 275 - (combo > 1 ? Math.abs(Math.sin(t * 9)) * 3 : 0));
  const an = (aim ?? -1.57) + 1.57, kick = recoil * 22;
  ctx.save(); ctx.translate(SX, 262); ctx.rotate(an); ctx.translate(0, Math.round(kick)); box(ctx, '#140e1c', -9, -6, 18, 18); for (let k = 0; k < 4; k++) box(ctx, k % 2 ? '#fff0e4' : '#e0384f', -8, -5 + k * 4, 16, 4); box(ctx, 'rgba(255,255,255,.35)', -7, -5, 3, 16); box(ctx, '#140e1c', -11, -8, 22, 5); box(ctx, '#ffd25a', -10, -7, 20, 3); ctx.restore();
  for (const d of [-9, 9]) { box(ctx, '#140e1c', SX + d - 5, 269, 10, 10); box(ctx, '#b87a48', SX + d - 4, 270, 8, 8); box(ctx, '#ffd98a', SX + d - 1, 273, 2, 2); }
  if (!ball) { const bx = SX + Math.sin(an) * 0, c = COL[cur][1]; light(ctx, bx, SY, 20, cur >= 7 ? '#ffd25a' : c, .5); put(ctx, A[cur], bx, SY); if (cur === BOMB) box(ctx, t * 12 % 2 < 1 ? '#fff6c0' : '#ff8a2a', SX + 1, SY - 11, 2, 2); }
  // корзинка с запасным шариком
  box(ctx, '#140e1c', 26, 258, 26, 18); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) box(ctx, (i + j) % 2 ? '#c88a50' : '#a8683a', 27 + i * 4, 259 + j * 4, 4, 4); box(ctx, '#140e1c', 24, 256, 30, 4); box(ctx, '#e8b070', 25, 257, 28, 2); put(ctx, A[nxt], 39, 251 + Math.sin(t * 2) * .8); for (const [a, d] of [[56, 1], [22, -1]]) if (Math.sin(t * 3) > 0) { box(ctx, '#ffd98a', a, 262, 1, 3); box(ctx, '#ffd98a', a + d, 263, 1, 1); }
  if (cfg().storm) { box(ctx, '#140e1c', 64, 281, 34, 4); box(ctx, '#7ad8ff', 65, 282, 32 * clamp(stormT / cfg().storm, 0, 1), 2); }
  else for (let i = 0; i < cfg().miss; i++) { box(ctx, '#140e1c', 80 - cfg().miss * 2.5 + i * 5, 281, 5, 5); box(ctx, i < hud.miss ? '#ffd25a' : '#4a3a70', 81 - cfg().miss * 2.5 + i * 5, 282, 3, 3); }
  fx.draw(ctx); if (g.ui.phase === 'play') strip(ctx);
}
const angle = p => clamp(Math.atan2(Math.min(-6, p.y - SY), p.x - SX), -2.98, -.16);
function down(p) { if (p.y > 240 && p.x < 58) { swap(); aim = null; } else aim = angle(p); }
function move(p) { if (aim !== null) aim = p.y > SY + 8 ? aim : angle(p); }
function up() { if (aim !== null) shoot(aim); aim = null; }
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Пузыри" date="4 января" :three="g.L().storm ? `убрать всё не больше чем за ${g.L().par} новых ряда` : 'убрать всё, пока сверху не опустился ни один новый ряд'"
    endless-text="Шарики не кончаются! Держись как можно дольше и собирай обвалы."
    clear-text="Ни одного лишнего шарика!" fail-text="Шариков стало слишком много. Ещё раз?"
    done-text="Все шарики разобраны. Дверка 4 января пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <template #ct><template v-if="g.ui.endless">очки <b>{{ hud.score }}</b> · рекорд {{ Math.max(g.save.best || 0, hud.score) }}</template><template v-else>осталось <b>{{ hud.left }}</b></template></template>
  </GameShell>
</template>
