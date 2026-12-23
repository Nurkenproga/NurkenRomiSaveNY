<script setup>
// День 6 · «Печенье». Каждое печенье проходит все шаги, как по-настоящему:
//  1) раскатать тесто скалкой (вбок и вверх-вниз, чтобы вышло круглым, но не порвалось) → формочка вырезает сама;
//  2) духовка: тап, когда ползунок в зелёной зоне;  3) выбрать цвет глазури;  4) провести узор по точкам;  5) посыпка.
// Звёзды — сколько шагов вышло идеально (тесто, духовка, узор, посыпка). Готовые печенья хранятся в save.art и лежат на тарелке в финале.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, rnd, pick, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { bayer, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const CX = 81, CY = 140;

// ---- формы печенья (нормализованные координаты, ~[-1, 1]) ----
const heartPts = (s = 1, dx = 0, dy = 0, n = 48) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * Math.PI * 2;
  return [dx + s * 16 * Math.sin(t) ** 3 / 17, dy + s * -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 - s * 0.1];
});
const starPts = (ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? ri : ro; return [Math.cos(a) * r, Math.sin(a) * r]; });
const SHAPES = {
  star: starPts(1, 0.55), heart: heartPts(1),
  tree: [[0, -1], [.45, -.45], [.25, -.45], [.65, .1], [.4, .1], [.85, .65], [.15, .65], [.15, .95], [-.15, .95], [-.15, .65], [-.85, .65], [-.4, .1], [-.65, .1], [-.25, -.45], [-.45, -.45]],
  flake: Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, r = .82 + .16 * Math.cos(6 * a); return [Math.cos(a) * r, Math.sin(a) * r]; })
};
const inside = (pts, x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
const closed = pts => [...pts, pts[0]];
const line = (a, r = .66) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return [[-c, -s], [0, 0], [c, s]]; };

const LEVELS = [
  { name: 'Звёздочка', text: 'Раскатай тесто, испеки, полей глазурью и посыпь. Рома всё умеет — просто веди пальцем!', shape: 'star', R: 56, speed: .6, roll: .055, icing: [closed(starPts(.6, .33))] },
  { name: 'Сердечко', text: 'Тесто катай и вбок, и вверх-вниз — тогда выйдет ровный круг. Перестараешься — порвётся!', shape: 'heart', R: 56, speed: .75, roll: .065, icing: [closed(heartPts(.66, 0, .02, 12))] },
  { name: 'Ёлочка', text: 'Нарисуй на ёлочке гирлянду, а посыпка станет игрушками.', shape: 'tree', R: 58, speed: .9, roll: .072, icing: [[[-.14, -.5], [.2, -.4], [-.3, -.04], [.4, .06], [-.5, .46], [.6, .54]]] },
  { name: 'Снежинка', text: 'Тут три линии: каждую начинай с её первой точки.', shape: 'flake', R: 56, speed: 1.05, roll: .08, icing: [line(Math.PI / 2), line(Math.PI / 6), line(-Math.PI / 6)] },
  { name: 'Для Нуркена', text: 'Последнее печенье — самое важное. Подпиши его ♥', shape: 'heart', R: 62, speed: 1.2, roll: .088, icing: [
    [[-.62, .24], [-.62, -.4], [-.36, -.4], [-.3, -.22], [-.36, -.06], [-.62, -.06], [-.32, .24]], closed(heartPts(.22, 0, -.06, 8)), [[.32, .24], [.32, -.4], [.62, .24], [.62, -.4]]] }
];
// глазурь: [тень, цвет, блик, цвет узора]
const GLAZE = [['#d8648e', '#ff9abf', '#ffd6e6', '#ffffff'], ['#4fae9a', '#8fe0cc', '#d8fff4', '#ffffff'], ['#4a2a22', '#7a4632', '#b07858', '#fff0dc'], ['#c9bfe0', '#fbf6ff', '#ffffff', '#e0384f']];
const TOPS = [['#ff5a8a', '#ffd25a', '#7ad8ff', '#8fe08a', '#ffffff'], ['#ff3a6a'], ['#ffd23a']]; // бусины, сердечки, звёздочки
const STAGE = { roll: 'тесто', cut: 'формочка', oven: 'духовка', color: 'глазурь', icing: 'узор', top: 'посыпка', show: 'готово!' }, ORDER = Object.keys(STAGE);

const hud = reactive({ hearts: 0, stage: 'roll', msg: '', fill: 0 });
let rx = 30, ry = 30, pin = null, last = null, st = 0;                                  // тесто
let heat = 0, dir = 1, zone = .6, baked = 0, wait = 0;                                 // духовка
let gl = 0, flood = 0, strokes = [], si = 0, di = 0, drawing = false, trails = [], cur = null, mess = 0, total = 0; // глазурь
let art = null, drops = [], cells = new Set(), need = 1, waste = 0, topI = 0, walk = 0, lost = [];  // посыпка
let good = {}, plate = [], cookieImg = null, cookieKey = '';
const fx = sparks();
const LO = () => g.L().R + 3, HI = () => g.L().R + 9, TEAR = () => g.L().R + 17;
function go(s) { hud.stage = s; st = 0; }
function reset() {
  S.clear(); fx.clear(); const L = g.L();
  rx = 30; ry = 24; pin = null; last = null; heat = 0; dir = 1; zone = .5 + Math.random() * .2; baked = 0; wait = 0; flood = 0; good = {};
  strokes = L.icing.map(s => s.map(([x, y]) => [CX + x * L.R, CY + y * L.R])); si = di = 0; drawing = false; trails = []; cur = null; mess = total = 0;
  art = null; drops = []; lost = []; cells = new Set(); waste = 0; topI = 0; cookieKey = ''; hud.fill = 0;
  need = [...grid()].length; go('roll');
}
const g = useLevels(6, LEVELS, { reset });
const S = useGame(hud, 'cookie', { g, down, move, up, st: () => ({ rx, ry, heat, zone, strokes, si, di, stage: hud.stage, cells, grid: store.dev ? [...grid()] : 0, need, waste, good, CX, CY, LO: LO(), HI: HI() }) });
function* grid() { const L = g.L(); for (let j = -7; j < 7; j++) for (let i = -7; i < 7; i++) if (inside(SHAPES[L.shape], (i * 9 + 4.5) / L.R / .88, (j * 9 + 4.5) / L.R / .88)) yield [i, j]; }

// ---- цвет выпечки: 0 — сырое тесто, 1 — уголь ----
const DOUGH = [[240, 214, 160], [222, 170, 100], [196, 128, 62], [150, 86, 38], [92, 50, 24], [44, 26, 16]];
function bakeCol(t) { const f = clamp(t, 0, .999) * (DOUGH.length - 1), i = Math.floor(f), k = f - i; return DOUGH[i].map((v, j) => Math.round(v + (DOUGH[i + 1][j] - v) * k)); }
const css = c => `rgb(${c})`;
// фигура с кромкой и дизерингом: cols = [край, свет, основа, тень]
function solid(shape, R, k, cols, crumbs) {
  const n = Math.round(R) * 2 + 8, m = n / 2, P = SHAPES[shape], on = (x, y) => inside(P, (x + .5 - m) / R / k, (y + .5 - m) / R / k);
  return canvas(n, n, c => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!on(x, y)) continue; const e = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1), lt = !on(x - 3, y) || !on(x, y - 3), dk = !on(x + 3, y) || !on(x, y + 3);
    c.fillStyle = e ? cols[0] : lt ? cols[1] : dk || bayer(x, y) < ((x + y) / n - 1) * .8 ? cols[3] : crumbs && (x * 31 + y * 17) % 53 === 0 ? cols[3] : cols[2]; c.fillRect(x, y, 1, 1);
  } });
}
function cookie(t) {
  const L = g.L(), q = Math.round(t * 40) / 40, key = L.shape + L.R + q;
  if (key !== cookieKey) { cookieImg = solid(L.shape, L.R, 1, [bakeCol(q + .4), bakeCol(q - .12), bakeCol(q), bakeCol(q + .16)].map(css), true); cookieKey = key; }
  return cookieImg;
}
const glazeC = {};
const glaze = (L, i) => glazeC[L.shape + L.R + i] ||= solid(L.shape, L.R, .88, [GLAZE[i][0], GLAZE[i][2], GLAZE[i][1], GLAZE[i][0]], false);

// ---- управление ----
const segDist = ([px, py], [ax, ay], [bx, by]) => { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, k = l ? clamp(((px - ax) * vx + (py - ay) * vy) / l, 0, 1) : 0; return Math.hypot(px - ax - k * vx, py - ay - k * vy); };
const HIT = 7, NEAT = 5;
const slotX = (i, n) => 81 + (i - (n - 1) / 2) * 34; // миски и баночки внизу стола
function down(p) {
  const s = hud.stage;
  if (s === 'roll') { last = p; pin = { x: p.x, y: p.y, v: pin?.v ?? true }; }
  else if (s === 'oven') tapOven();
  else if (s === 'color') { const i = GLAZE.findIndex((_, k) => Math.abs(p.x - slotX(k, 4)) < 17); if (i >= 0 && p.y > 212 && !flood) { gl = i; flood = .01; sfx('pour'); } }
  else if (s === 'icing') {
    if (si >= strokes.length) return; const a = strokes[si], from = a[Math.max(0, di - 1)]; if (Math.hypot(p.x - from[0], p.y - from[1]) > HIT + 4) return;
    if (di === 0) di = 1; drawing = true; cur = [from.slice()]; trails.push(cur);
  } else if (s === 'top') { if (p.y > 216) { const i = TOPS.findIndex((_, k) => Math.abs(p.x - slotX(k, 3)) < 17); if (i >= 0) { topI = i; sfx('tick', i * 2); } last = null; } else { last = p; walk = 9; shake(p); } }
}
function move(p) {
  const s = hud.stage;
  if (s === 'roll' && last) {
    const dx = p.x - last.x, dy = p.y - last.y, k = g.L().roll; last = p; const d = Math.hypot(dx, dy); if (!d) return;
    pin = { x: p.x, y: p.y, v: d > 1 ? Math.abs(dx) > Math.abs(dy) : pin.v }; // тянем вбок — скалка стоит вертикально
    if (Math.abs(p.x - CX) < rx + 12 && Math.abs(p.y - CY) < ry + 12) { const o = Math.floor((rx + ry) / 9); rx += Math.abs(dx) * k; ry += Math.abs(dy) * k; if (Math.floor((rx + ry) / 9) !== o) sfx('slide'); }
    if (Math.max(rx, ry) > TEAR()) { S.say('Ой, порвалось! Скатаем заново'); sfx('wrong'); rx = 30; ry = 24; last = null; pin = null; }
    else if (Math.min(rx, ry) >= LO()) { good.roll = Math.max(rx, ry) <= HI(); S.say(good.roll ? 'Ровненько!' : 'Сойдёт! Формочка исправит', 1.2); sfx(good.roll ? 'gold' : 'ding'); last = null; pin = null; go('cut'); }
  } else if (s === 'icing' && drawing) {
    const a = strokes[si], q = [p.x, p.y]; cur.push(q); total++; if (segDist(q, a[di - 1], a[di]) > NEAT) mess++;
    if (Math.hypot(p.x - a[di][0], p.y - a[di][1]) <= HIT) { cur.push(a[di].slice()); sfx('tick', ++di % 8); if (di >= a.length) { drawing = false; si++; di = 0; if (si >= strokes.length) iced(); } }
  } else if (s === 'top' && last) { walk += Math.hypot(p.x - last.x, p.y - last.y); last = p; while (walk >= 7) { walk -= 7; shake(p); } }
}
function up() { drawing = false; last = null; if (hud.stage === 'roll') pin = null; }
function tapOven() {
  if (wait > 0) return; const d = Math.abs(heat - zone);
  if (d > .15) { S.say(heat < zone ? 'Сыровато… ещё раз' : 'Подгорело… ещё раз'); wait = 1.3; good.miss = true; sfx('wrong'); return; }
  good.oven = d <= .06 && !good.miss; S.say(d <= .06 ? 'Идеально!' : 'Неплохо!'); sfx(d <= .06 ? 'gold' : 'ding'); baked = heat; wait = 9; S.later(() => { wait = 0; go('color'); }, 1.1);
}
function iced() {
  good.icing = !total || mess / total < .16; S.say(good.icing ? 'Какая красота!' : 'Неровно, зато от души', 1.2); sfx('star', 6);
  S.later(() => { const L = g.L(), n = cookie(baked).width; art = canvas(n, n, x => { x.drawImage(cookie(baked), 0, 0); x.drawImage(glaze(L, gl), 0, 0); x.translate(n / 2 - CX, n / 2 - CY); trails.forEach(q => trail(x, q)); }); go('top'); }, 1);
}
// посыпка сыплется вокруг пальца; мимо печенья — на стол
function shake(p) { for (let i = 0; i < 2; i++) drops.push({ x: p.x + rnd(-6, 6), y: p.y - 16 + rnd(-6, 6) , z: 16, c: pick(TOPS[topI]), k: topI }); sfx('drop'); }
function dot(x, a, b, c, k) {
  a = Math.round(a); b = Math.round(b); const r = (q, i, j, w, h) => { x.fillStyle = q; x.fillRect(a + i, b + j, w, h); };
  if (k === 0) { r('rgba(60,20,40,.45)', -1, 0, 3, 3); r(c, -1, -1, 3, 3); r('#ffffff', -1, -1, 1, 1); }
  else if (k === 1) { r('#8a1034', -2, -1, 5, 3); r('#8a1034', -1, 2, 3, 1); r(c, -2, -2, 2, 2); r(c, 1, -2, 2, 2); r(c, -2, -1, 5, 2); r(c, -1, 1, 3, 1); r(c, 0, 2, 1, 1); r('#ffc0d4', -2, -2, 1, 1); }
  else { r('#a8681a', -2, 0, 5, 2); r(c, 0, -2, 1, 5); r(c, -2, -1, 5, 1); r(c, -1, 0, 3, 2); r('#fffbe0', 0, -1, 1, 1); }
}
function stick(d) {
  const L = g.L(), y = d.y, nx = (d.x - CX) / L.R / .92, ny = (y - CY) / L.R / .92;
  if (inside(SHAPES[L.shape], nx, ny)) { dot(art.getContext('2d'), d.x, y, d.c, d.k); /* холст art уже сдвинут в координаты сцены */ const c = Math.floor((d.x - CX) / 9) + ',' + Math.floor((y - CY) / 9); if (!cells.has(c) && inside(SHAPES[L.shape], (d.x - CX) / L.R / .88, (y - CY) / L.R / .88)) { cells.add(c); hud.fill = Math.min(100, Math.round(cells.size / (need * .62) * 100)); if (hud.fill >= 100 && hud.stage === 'top') finish(); } }
  else { waste++; lost.push({ ...d }); if (lost.length > 90) lost.shift(); }
}
function finish() {
  good.top = waste <= 40; last = null; trails.forEach(p => trail(art.getContext('2d'), p)); go('show'); // узор — поверх посыпки sfx('open'); fx.pop(CX, CY - 20, ['#ffd25a', '#ff8ab8', '#ffffff', '#8fe0cc'], 34, 90);
  const n = ['roll', 'oven', 'icing', 'top'].filter(k => good[k]).length, i = g.ui.level;
  S.say(['Звёздочка готова!', 'Сердечко готово!', 'Ёлочка готова!', 'Снежинка готова!', 'Нуркену точно понравится ♥'][i], 2.4);
  S.later(() => { (g.save.art ||= [])[i] = art.toDataURL(); plate = []; g.clear(n === 4 ? 3 : n >= 2 ? 2 : 1); }, 2.8);
}
const NAMES = { roll: 'тесто', oven: 'духовка', icing: 'узор', top: 'посыпка' };
const report = () => { const a = Object.keys(NAMES).filter(k => good[k]).map(k => NAMES[k]); return a.length === 4 ? 'Идеально всё: тесто, духовка, узор и посыпка!' : a.length ? `Идеально: ${a.join(', ')}. Остальное — тоже очень вкусно!` : 'Главное — испечено с любовью ♥'; };

// ---- фоны ----
let wall = null, table = null, A = null;
function make() {
  const R = mulberry(6);
  A = {
    jar: c => canvas(24, 26, x => { box(x, '#140e1c', 2, 4, 20, 22); box(x, '#cfe4f4', 3, 5, 18, 20); box(x, '#e8f6ff', 4, 6, 2, 17); for (let i = 0; i < 46; i++) box(x, pick(c), 5 + R() * 14, 11 + R() * 12, 2, 2); box(x, '#140e1c', 1, 0, 22, 6); box(x, '#c8243c', 2, 1, 20, 4); box(x, '#ff7a8a', 2, 1, 20, 1); }),
    bowl: ([lo, mid, hi]) => canvas(32, 24, x => { for (let j = 0; j < 15; j++) { const w = Math.round(15 * Math.sqrt(1 - (j / 15) ** 2)); box(x, '#140e1c', 16 - w - 1, 8 + j, w * 2 + 2, 2); box(x, j < 3 ? '#ffffff' : '#c9d0ee', 16 - w, 8 + j, w * 2, 1); } for (let j = -6; j <= 6; j++) { const w = Math.round(15 * Math.sqrt(1 - j * j / 40)); box(x, '#140e1c', 16 - w, 7 + j, w * 2, 1); if (Math.abs(j) < 6) { box(x, '#ffffff', 16 - w + 1, 7 + j, w * 2 - 2, 1); if (Math.abs(j) < 5) box(x, j < -2 ? lo : mid, 16 - w + 3, 7 + j, w * 2 - 6, 1); } } box(x, hi, 9, 6, 6, 1); box(x, hi, 11, 8, 3, 1); }),
    egg: sprite(['..ww..', '.wwww.', 'wwwwws', 'wwwwss', '.wwss.'], { w: '#fff6ea', s: '#e0c8b0' }),
    pin: canvas(76, 16, x => { box(x, '#140e1c', 0, 4, 76, 8); box(x, '#c8243c', 1, 5, 10, 6); box(x, '#ff7a8a', 1, 5, 10, 1); box(x, '#c8243c', 65, 5, 10, 6); box(x, '#ff7a8a', 65, 5, 10, 1); box(x, '#140e1c', 11, 0, 54, 16); for (let j = 0; j < 14; j++) box(x, ['#f2d09a', '#fbe4ba', '#f2d09a', '#e6bc80', '#e0b274', '#d8a566', '#c89050'][j >> 1], 12, 1 + j, 52, 1); for (let i = 0; i < 9; i++) box(x, '#c89050', 14 + R() * 42, 3 + R() * 9, 6, 1); }),
    twig: sprite(['....g....g....', '.g..Gg..gG..g.', '..gg.Gg.Gg.gg.', 'g..GGgGGgGGg..', '.gggbbbbbbbbbr', 'g..GGgGGgGGgrr', '..gg.Gg.Gg.gg.', '.g..Gg..gG..g.', '....g....g....'], { g: '#2f8a5c', G: '#1f6a4a', b: '#6a4030', r: '#e0384f' })
  };
  A.jars = TOPS.map(c => A.jar(c)); A.bowls = GLAZE.map(c => A.bowl(c));
  const win = (x, a, b, w, h) => { box(x, '#140e1c', a - 3, b - 3, w + 6, h + 6); box(x, '#8a5a3c', a - 2, b - 2, w + 4, h + 4); x.drawImage(gradient(w, h, ['#141440', '#2c2160', '#6a3f7a']), a, b); for (let i = 0; i < 16; i++) box(x, '#ffffff', a + R() * w, b + R() * h * .6, 1, 1); for (let i = 0; i < w; i += 5) { const k = 6 + R() * 9; box(x, '#1a1238', a + i, b + h - k, 5, k); if (R() < .6) box(x, '#ffcf7a', a + i + 2, b + h - k + 3, 1, 1); } box(x, '#8a5a3c', a + w / 2 - 1, b, 2, h); box(x, '#ffffff', a - 4, b + h + 2, w + 8, 3); };
  const lights = x => { for (let i = 0; i < W; i += 1) box(x, '#2a5a44', i, 18 + Math.round(3 * Math.sin(i * .1)), 1, 1); };
  wall = gradient(W, H, ['#2a1c44', '#3a2654', '#4a3060', '#553664'], x => {
    for (let y = 22; y < 228; y += 12) for (let i = (y / 12 | 0) % 2 * 6; i < W; i += 12) { box(x, 'rgba(255,200,230,.09)', i, y, 1, 3); box(x, 'rgba(255,200,230,.09)', i - 1, y + 1, 3, 1); }
    lights(x); win(x, 6, 34, 15, 26); // ложки на стене
    for (const [a, l] of [[144, 22], [151, 28], [158, 20]]) { box(x, '#140e1c', a - 1, 33, 3, l + 1); box(x, '#d9a066', a, 34, 1, l); box(x, '#d9a066', a - 2, 34 + l, 5, 6); }
    box(x, '#8a5236', 0, 232, W, 4); box(x, '#c08a54', 0, 232, W, 1); for (let y = 236; y < H; y += 8) for (let i = 0; i < W; i += 8) box(x, (i + y - 236) / 8 % 2 ? '#3a2a56' : '#4a3668', i, y, 8, 8);
  });
  table = gradient(W, H, ['#2a1c44', '#3a2654'], x => {
    lights(x); win(x, 54, 27, 54, 24); for (const [a, w] of [[4, 40], [118, 40]]) { box(x, '#140e1c', a, 47, w, 4); box(x, '#a86a40', a, 47, w, 3); }
    [['#e0384f', 8], ['#ffd25a', 20], ['#8fe0cc', 32], ['#ff8ab8', 122], ['#a06ae8', 134], ['#7ad8ff', 146]].forEach(([c, a]) => { box(x, '#140e1c', a - 1, 35, 10, 12); box(x, c, a, 38, 8, 9); box(x, '#f4ead8', a, 36, 8, 3); box(x, '#ffffff', a + 1, 40, 1, 5); });
    box(x, '#140e1c', 0, 57, W, 1); for (let y = 58; y < 248; y++) { const p = Math.floor((y - 58) / 19); box(x, ['#a86a44', '#b27248', '#a2643e'][p % 3], 0, y, W, 1); if ((y - 58) % 19 === 0) box(x, '#7a4630', 0, y, W, 1); if ((y - 58) % 19 === 1) box(x, '#c4865a', 0, y, W, 1); }
    for (let i = 0; i < 120; i++) box(x, R() < .5 ? '#94582e' : '#bd7e52', R() * W, 60 + R() * 184, 4 + R() * 12, 1);
    box(x, '#6a3a2a', 0, 246, W, 5); box(x, '#140e1c', 0, 251, W, 1); for (let y = 252; y < H; y += 8) for (let i = 0; i < W; i += 8) box(x, (i + y - 252) / 8 % 2 ? '#3a2a56' : '#4a3668', i, y, 8, 8);
    for (let i = 0; i < 300; i++) { const a = R() * 6.28, r = 40 + R() * 42; box(x, 'rgba(255,250,240,.55)', CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1 + R() * 2, 1); } // мука
  });
}
const bulbs = (ctx, t) => { for (let i = 0; i < 14; i++) { const x = 6 + i * 12, y = 20 + Math.round(3 * Math.sin(x * .1)), c = ['#ff5a6e', '#ffd25a', '#7ad8ff', '#8fe08a'][i % 4]; if (Math.sin(t * 3 + i * 1.7) > -.5) glow(ctx, x, y, 7, c, .5); box(ctx, c, x - 1, y, 2, 3); } };
const oval = (ctx, c, x, y, a, b) => { for (let j = -Math.round(b); j <= b; j++) { const w = a * Math.sqrt(Math.max(0, 1 - j * j / b / b)); box(ctx, c, x - w, y + j, w * 2, 1); } };

function drawOven(ctx, t) {
  const x0 = 26, y0 = 52, w = 110, h = 150, hot = heat > zone + .15;
  box(ctx, '#140e1c', x0 - 1, y0 - 1, w + 2, h + 2); box(ctx, '#c8384f', x0, y0, w, h); box(ctx, '#ff7a8a', x0, y0, w, 1); box(ctx, '#ff7a8a', x0, y0, 1, h); box(ctx, '#8a1c34', x0, y0 + h - 4, w, 4);
  box(ctx, '#8a1c34', x0 + 3, y0 + 3, w - 6, 13); for (let i = 0; i < 3; i++) { box(ctx, '#fff0dc', x0 + 12 + i * 13, y0 + 6, 7, 7); box(ctx, '#8a1c34', x0 + 15 + i * 13, y0 + 6, 1, 4); } box(ctx, hot ? '#ff5a4a' : '#ffd25a', x0 + w - 18, y0 + 8, 6, 3);
  box(ctx, '#fff0dc', x0 + 14, y0 + 21, w - 28, 3); box(ctx, '#d8a890', x0 + 14, y0 + 24, w - 28, 1);
  const gx = x0 + 9, gy = y0 + 30, gw = w - 18, gh = h - 42; box(ctx, '#140e1c', gx - 2, gy - 2, gw + 4, gh + 4); box(ctx, '#2a1408', gx, gy, gw, gh);
  glow(ctx, CX, gy + gh - 8, 64, `rgba(255,${Math.round(150 - heat * 70)},50,1)`, .4 + heat * .35 + Math.sin(t * 9) * .04); for (let i = 0; i < 9; i++) box(ctx, i % 2 ? '#ff8a3a' : '#ffd25a', gx + 6 + i * 9.5, gy + gh - 4 - Math.abs(Math.sin(t * 8 + i * 2)) * 4, 4, 5);
  const ck = cookie(heat), k = .64, cw = Math.round(ck.width * k), rise = Math.round(heat * 3), top = Math.round(gy + gh / 2 - cw / 2 - 4); box(ctx, '#8a80b0', gx + 2, gy + gh - 15, gw - 4, 3); box(ctx, '#c8c0e0', gx + 2, gy + gh - 15, gw - 4, 1);
  ctx.drawImage(ck, Math.round(CX - cw / 2 - rise / 2), top - rise, cw + rise, cw + rise);
  ctx.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < 20; i++) ctx.fillRect(gx + 6 + i, gy + 4 + i * 2, 4, 2);
  for (let i = 0; i < 5; i++) { const k2 = (t * .4 + i / 5) % 1; ctx.globalAlpha = (1 - k2) * .3 * (.3 + heat); box(ctx, hot ? '#5a4a5a' : '#ffffff', x0 + 20 + i * 18 + Math.sin(t * 2 + i) * 3, y0 - 4 - k2 * 26, 3, 5); ctx.globalAlpha = 1; } // пар
  box(ctx, '#140e1c', x0 + 6, y0 + h + 1, 10, 28); box(ctx, '#140e1c', x0 + w - 16, y0 + h + 1, 10, 28);
  const bx = 14, by = 211, bw = 134; box(ctx, '#140e1c', bx - 2, by - 2, bw + 4, 13); for (let x = 0; x < bw; x++) { const v = x / bw, d = Math.abs(v - zone); box(ctx, css(bakeCol(v)), bx + x, by, 1, 9); if (d <= .06) box(ctx, '#5cff9b', bx + x, by, 1, 3); else if (d <= .15) box(ctx, '#f2c46b', bx + x, by, 1, 1); }
  const mx = Math.round(bx + heat * (bw - 1)); box(ctx, '#140e1c', mx - 2, by - 4, 5, 17); box(ctx, '#ffffff', mx - 1, by - 3, 3, 15);
}
function trail(ctx, pts) {
  const c = GLAZE[gl][3]; for (const [col, o] of [['rgba(50,14,40,.35)', 1], [c, 0]]) { ctx.fillStyle = col; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay))); for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(ax + (bx - ax) * k / n) - 1, Math.round(ay + (by - ay) * k / n) - 1 + o, 3, 3); } }
}
const sq = (ctx, x, y, r, c) => box(ctx, c, Math.round(x) - r, Math.round(y) - r, r * 2 + 1, r * 2 + 1);
function drawPlate(ctx, x, y, a, b) { oval(ctx, 'rgba(50,20,20,.35)', x, y + 6, a + 1, b); oval(ctx, '#140e1c', x, y, a + 1, b + 1); oval(ctx, '#ffffff', x, y, a, b); oval(ctx, '#e0384f', x, y, a - 3, b - 3); oval(ctx, '#ffffff', x, y, a - 5, b - 5); oval(ctx, '#e4e0f4', x, y, a - 12, b - 12); oval(ctx, '#f4f2fc', x, y + 1, a - 13, b - 13); }
// готовые печенья с прошлых уровней (или образец, если их нет)
function tray() {
  if (!plate.length) plate = LEVELS.map((L, i) => { const src = g.save.art?.[i]; if (src) { const im = new Image(); im.src = src; return im; } const o = gl; gl = i % 3; const n = Math.round(L.R) * 2 + 8, c = canvas(n, n, x => { x.drawImage(solid(L.shape, L.R, 1, [bakeCol(.75), bakeCol(.25), bakeCol(.38), bakeCol(.5)].map(css), true), 0, 0); x.drawImage(glaze(L, gl), 0, 0); L.icing.forEach(s => trail(x, s.map(([a, b]) => [n / 2 + a * L.R, n / 2 + b * L.R]))); }); gl = o; return c; });
  return plate;
}
const shine = (ctx, t, r) => { for (let i = 0; i < 10; i++) { const a = i * .628 + t * .5, q = r + 5 * Math.sin(t * 2 + i), x = CX + Math.cos(a) * q, y = 112 + Math.sin(a) * q * .85; if (Math.sin(t * 5 + i * 2) > 0) { box(ctx, '#ffe9a0', x - 2, y, 5, 1); box(ctx, '#ffe9a0', x, y - 2, 1, 5); } else box(ctx, '#ffd25a', x, y, 1, 1); } };

function draw(ctx, t, dt) {
  if (!wall) make(); const ph = g.ui.phase, L = g.L(); let s = hud.stage;
  if (ph === 'play') {
    S.tick(dt); fx.step(dt); st += dt; s = hud.stage;
    if (s === 'cut' && st >= .55 && st - dt < .55) { sfx('thud'); fx.pop(CX, CY, '#fff6e0', 22, 80); } if (s === 'cut' && st > 1.7) { go('oven'); s = 'oven'; }
    if (s === 'oven') { if (wait <= 0) { heat += dir * L.speed * dt; if (heat > 1) { heat = 1; dir = -1; } else if (heat < 0) { heat = 0; dir = 1; } } else if (wait < 5 && (wait -= dt) <= 0) { heat = 0; dir = 1; } }
    if (s === 'color' && flood) { flood += dt * 1.1; if (flood >= 1) { go('icing'); s = 'icing'; } }
    for (const d of drops) { d.z -= 90 * dt; d.y += 90 * dt; if (d.z <= 0) { d.off = true; stick(d); } } drops = drops.filter(d => !d.off); s = hud.stage;
  }
  if (ph === 'play' && s === 'oven') { ctx.drawImage(wall, 0, 0); bulbs(ctx, t); drawOven(ctx, t); drawHero(ctx, 'roma', 'up', 1, 20, 285); fx.draw(ctx); strip(ctx); return; }
  ctx.drawImage(table, 0, 0); bulbs(ctx, t);
  if (ph === 'done' || ph === 'menu' || ph === 'over') { // тарелка со всем, что испекла
    put(ctx, A.twig, 16, 74); put(ctx, A.twig, 146, 74, { flip: true }); drawPlate(ctx, CX, 124, 76, 62); const P = [[46, 92], [116, 92], [46, 154], [116, 154], [81, 122]];
    tray().forEach((c, i) => { if (!c.width) return; const w = Math.round(c.width * .5), [x, y] = P[i], b = Math.round(Math.sin(t * 2 + i)); ctx.globalAlpha = .2; oval(ctx, '#3a1a2a', x, y + w * .42, w * .4, 4); ctx.globalAlpha = 1; ctx.drawImage(c, Math.round(x - w / 2), Math.round(y - w / 2) + b, w, w); }); shine(ctx, t, 72); return;
  }
  if (ph === 'clear' || (ph === 'play' && s === 'show')) { // готовое печенье крупно
    const up = ph === 'clear' ? 1 : Math.min(1, st * 2), y = Math.round(CY - 28 * up); glow(ctx, CX, y, 90, '#ffd98a', .4); put(ctx, A.twig, 14, 70); put(ctx, A.twig, 148, 70, { flip: true }); drawPlate(ctx, CX, y + 4, 78, 72);
    if (art) { put(ctx, art, CX, y + Math.round(Math.sin(t * 2) * 1.5)); } shine(ctx, t, 72); fx.draw(ctx);
    if (ph === 'play') { drawHero(ctx, 'roma', 'down', 1, 22, 286); put(ctx, HEART, 22, 238 + Math.sin(t * 5) * 2); strip(ctx); } return;
  }
  if (ph !== 'play') { drawPlate(ctx, CX, CY, 60, 54); put(ctx, A.egg, 14, 218); put(ctx, A.egg, 24, 222); put(ctx, A.pin, 104, 222); drawHero(ctx, 'roma', 'down', 1, 22, 286); return; }
  // 1) тесто и скалка
  if (s === 'roll' || s === 'cut') {
    const cut = s === 'cut' && st >= .55, fade = cut ? Math.max(0, 1 - (st - .55) * 2) : 1;
    if (fade > 0) { ctx.globalAlpha = fade; for (const [c, o, y] of [['rgba(60,24,16,.35)', 1, 4], ['#9a6a34', 1, 0], ['#f0d6a0', 0, 0], ['#fbe8c0', -5, -2]]) for (let j = -90; j <= 90; j++) { const q = 1 + .025 * Math.sin(j * .3), a = rx * q + o, b = ry + o; if (Math.abs(j) > b) continue; const w = a * Math.sqrt(1 - j * j / b / b); box(ctx, c, CX - w, CY + j + y, w * 2, 1); } for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * .8; box(ctx, i % 3 ? '#e2c084' : '#fffaf0', CX + Math.cos(a) * r * rx, CY + Math.sin(a) * r * ry, 2, 1); } ctx.globalAlpha = 1; }
    if (cut) put(ctx, cookie(0), CX, CY);
    if (s === 'roll') { for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; if (i % 2) box(ctx, '#ffffff', CX + Math.cos(a) * LO(), CY + Math.sin(a) * LO(), 2, 2); else box(ctx, '#5cff9b', CX + Math.cos(a) * HI(), CY + Math.sin(a) * HI(), 2, 2); } const p = pin || { x: CX + Math.sin(t * 2) * 24, y: CY, v: true }; if (!pin) ctx.globalAlpha = .75; put(ctx, A.pin, p.x + 1, p.y, { rot: p.v ? Math.PI / 2 : 0 }); ctx.globalAlpha = 1; }
    else { const k = st < .55 ? 1 + (1 - st / .55) * .5 : 1, lift = st < .55 ? (1 - st / .55) * -34 : st > .85 ? -(st - .85) * 260 : 0; ctx.save(); ctx.translate(CX, Math.round(CY + lift)); for (const [c, w, o] of [['#140e1c', 7, 0], ['#aab4dc', 5, 0], ['#ffffff', 2, -1]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); SHAPES[L.shape].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * L.R * k, y * L.R * k + o)); ctx.closePath(); ctx.stroke(); } ctx.restore(); }
  } else {
    drawPlate(ctx, CX, CY, 76, 70);
    if (s === 'top') { for (const d of lost) dot(ctx, d.x, d.y, d.c, d.k); put(ctx, art, CX, CY); trails.forEach(p => trail(ctx, p)); for (const d of drops) dot(ctx, d.x, d.y, d.c, d.k); }
    else {
      put(ctx, cookie(baked), CX, CY); if (s === 'color' && flood) { ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, flood * L.R * 1.25, 0, 7); ctx.clip(); put(ctx, glaze(L, gl), CX, CY); ctx.restore(); } else if (s === 'icing') put(ctx, glaze(L, gl), CX, CY);
      if (s === 'icing') {
        const dk = gl === 2 ? '#ffd8b8' : '#8a3a6a'; strokes.forEach((a, k) => { if (k < si) return; for (let i = 1; i < a.length; i++) { if (k === si && i < di) continue; const [ax, ay] = a[i - 1], [bx, by] = a[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4); for (let j = 1; j < n; j++) box(ctx, dk, ax + (bx - ax) * j / n, ay + (by - ay) * j / n, 1, 1); } a.forEach(([x, y], i) => { if (!(k === si && i < di)) sq(ctx, x, y, 1, dk); }); });
        trails.forEach(p => trail(ctx, p));
        if (si < strokes.length) { const [x, y] = strokes[si][di], r = 2 + Math.round(Math.sin(t * 8) + 1); sq(ctx, x, y, r + 1, '#140e1c'); sq(ctx, x, y, r, '#ffe9a0'); sq(ctx, x, y, 1, '#ff3a7a'); }
      }
    }
    if (s === 'color' && !flood) A.bowls.forEach((c, i) => put(ctx, c, slotX(i, 4), 231 + Math.round(Math.sin(t * 3 + i) * 1.5)));
    if (s === 'top') A.jars.forEach((c, i) => { const on = i === topI, x = slotX(i, 3); if (on) glow(ctx, x, 230, 22, '#ffe08a', .6); if (on && last) put(ctx, c, last.x + 6, last.y - 26, { rot: 2.5 + Math.sin(t * 30) * .15 }); else put(ctx, c, x, 231 - (on ? 3 : 0)); });
  }
  drawHero(ctx, 'roma', 'up', 1, 22, 286); fx.draw(ctx); strip(ctx);
  if (s === 'roll') { for (const [v, y, c] of [[rx, 258, '#ffb35c'], [ry, 268, '#7ad8ff']]) { const k = v2 => clamp((v2 - 24) / (TEAR() - 24), 0, 1) * 90; box(ctx, '#140e1c', 56, y - 1, 92, 6); box(ctx, '#3f9a5c', 57 + k(LO()), y, k(HI()) - k(LO()), 4); box(ctx, c, 57, y + 1, k(v), 2); box(ctx, '#ffffff', 57 + k(v), y, 1, 4); } }
  if (s === 'top') { box(ctx, '#140e1c', 56, 262, 92, 7); box(ctx, '#ff8ab8', 57, 263, hud.fill * .9, 5); box(ctx, '#ffffff', 57, 263, hud.fill * .9, 1); }
}
const TIP = { roll: 'катай вбок и вверх-вниз до зелёных точек', cut: '', oven: 'тапни, когда ползунок в зелёном', color: 'какая будет глазурь?', icing: 'веди пальцем по точкам', top: 'посыпай печенье, а не стол!', show: '' };
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" low title="Печенье" date="25 декабря" three="все четыре шага — идеально"
    :clear-text="report()" done-text="Целая тарелка — и всё своими руками! Дверка 25 декабря пройдена."
    @down="down" @move="move" @up="up" @win="emit('win')" @exit="emit('exit')">
    <div class="tip" :class="hud.stage">{{ TIP[hud.stage] }}</div>
    <template #ct>печенье {{ g.ui.level + 1 }}/5 · шаг {{ Math.min(6, ORDER.indexOf(hud.stage) + 1) }}/6: <b>{{ STAGE[hud.stage] }}</b></template>
  </GameShell>
</template>

<style scoped>
.tip { position: absolute; left: 34%; right: 4%; bottom: 1%; text-align: center; font-size: calc(var(--p) * 3); line-height: 1.5; color: #fff0dc; pointer-events: none; text-shadow: 0 var(--p) 0 #140e1c; }
.tip.color, .tip.icing { bottom: 4%; font-size: calc(var(--p) * 3.6); } .tip.oven { bottom: 5%; font-size: calc(var(--p) * 3.6); }
</style>
