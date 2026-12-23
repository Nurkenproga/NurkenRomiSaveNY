<script setup>
// День 5 · «По крышам» — прыгалка вверх. Рома сама отскакивает от крыш, палец ведёт её влево-вправо.
// Крыша — обычный отскок, навес — пружина, балкон ломается после одного прыжка, люлька ездит. Чайка сбивает вниз (сверху — отскок).
// Упала — минус сердечко и возврат на ближайшую крышу. Лезем вдоль самой Галатской башни: у земли дверь, наверху купол и письмо Нуркена.
// Бесконечный режим: одна жизнь, очки — метры, башня без конца.
import { reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, makeSnow, drawSnow, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, G = 480, JUMP = 215, SPRING = 330, RUN = 150, FLOOR_Y = 262;

const LEVELS = [
  { name: 'Первые крыши', text: 'Рома прыгает сама, а ты веди её пальцем влево и вправо. Запрыгни на башню!', top: 900, w: 36, gap: [24, 32], awn: .12, crk: 0, mov: 0, gull: 0 },
  { name: 'Навесы', text: 'Полосатый навес пружинит — с него улетаешь высоко-высоко!', top: 1200, w: 33, gap: [27, 35], awn: .22, crk: 0, mov: .1, gull: 0 },
  { name: 'Старые балконы', text: 'Балкон с трещиной выдержит только один прыжок. Не задерживайся!', top: 1500, w: 31, gap: [28, 37], awn: .12, crk: .3, mov: .1, gull: 0 },
  { name: 'Чайки', text: 'Чайки сбивают вниз. Но если прыгнуть на чайку сверху — оттолкнёшься!', top: 1800, w: 29, gap: [29, 38], awn: .12, crk: .2, mov: .2, gull: .16 },
  { name: 'Галатская башня', text: 'Самый высокий подъём! Письмо совсем близко ♥', top: 2300, w: 27, gap: [31, 40], awn: .12, crk: .25, mov: .25, gull: .2 }
];
const cfg = () => {
  if (!g.ui.endless) return g.L();
  const k = Math.min(1, genH / 4000); // чем выше, тем уже крыши и больше сюрпризов
  return { top: Infinity, w: 34 - k * 9, gap: [26 + k * 5, 33 + k * 7], awn: .13, crk: .08 + k * .2, mov: .08 + k * .2, gull: k * .2 };
};

const hud = reactive({ hearts: 3, stars: 0, all: 0, m: 0, msg: '' });
let me, plats = [], stars = [], gulls = [], bits = [], cam = 0, genH = 0, genX = 81, sinceRoof = 0, tx = null, keyD = 0, safe = 0, falls = 0, done = false, msgT = 0, endT = 0;

function say(m, ms = 1300) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }

// Дорожка из платформ: шаг вверх всегда меньше высоты прыжка (48), вбок — не дальше, чем Рома успеет пролететь
function grow(until) {
  while (genH < until) {
    const L = cfg();
    let h = genH + L.gap[0] + Math.random() * (L.gap[1] - L.gap[0]);
    if (h > L.top - 24) { // последний шаг до башни тоже должен быть по силам
      if (L.top - genH > 40) { genH = (genH + L.top) / 2; plats.push({ x: 81, x0: 81, h: genH, w: Math.round(L.w), kind: 'roof', ph: 0, sq: 0 }); }
      return;
    }
    let dx = (18 + Math.random() * 46) * (Math.random() < .5 ? -1 : 1);
    if (genX + dx < 20 || genX + dx > W - 20) dx = -dx;
    genX = Math.max(20, Math.min(W - 20, genX + dx)); genH = h;
    const r = Math.random();
    let kind = r < L.awn ? 'awn' : r < L.awn + L.crk ? 'crk' : r < L.awn + L.crk + L.mov ? 'mov' : 'roof';
    if (kind === 'roof' || kind === 'awn') sinceRoof = 0; else if (++sinceRoof > 2) { kind = 'roof'; sinceRoof = 0; } // каждая третья — надёжная
    const p = { x: genX, x0: genX, h, w: Math.round(L.w), kind, ph: Math.random() * 6.28, sq: 0 };
    plats.push(p);
    if (Math.random() < .42) stars.push({ x: Math.max(12, Math.min(W - 12, genX + (Math.random() - .5) * 26)), h: h + 24 + Math.random() * 16 });
    if (Math.random() < L.gull && h > 260) gulls.push({ x: Math.random() * W, h: h + 18, d: Math.random() < .5 ? -1 : 1, v: 26 + Math.random() * 16, hit: 0 });
  }
}
function reset() {
  clearTimeout(endT);
  me = { x: 81, y: 0, vy: JUMP, dir: 'down', inv: 0 };
  plats = [{ x: 81, x0: 81, h: 0, w: 170, kind: 'ground', ph: 0, sq: 0 }]; stars = []; gulls = []; bits = [];
  cam = 0; genH = 0; genX = 81; sinceRoof = 0; tx = null; keyD = 0; safe = 0; falls = 0; done = false;
  Object.assign(hud, { hearts: g.ui.endless ? 1 : 3, stars: 0, all: 0, m: 0, msg: '' });
  const top = cfg().top;
  if (top < Infinity) { grow(top); plats.push({ x: 81, x0: 81, h: top, w: 78, kind: 'tower', ph: 0, sq: 0 }); hud.all = stars.length; } else grow(500);
}
const g = useLevels(5, LEVELS, { reset });
if (store.dev) window.__roof = { g, hud, steer: x => { tx = x; }, st: () => ({ me, plats, stars, gulls, cam, falls, done }) };

const sy = h => FLOOR_Y - (h - cam);
function pop(x, h, col, n = 8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; bits.push({ x, h, vx: Math.cos(a) * 34, vh: Math.sin(a) * 34 + 20, t: .5, col }); } }
function fell() {
  falls++; hud.hearts--; sfx('fall');
  if (hud.hearts <= 0) { done = true; say('Ой-ой!'); endT = setTimeout(() => (g.ui.endless ? g.over(hud.m) : g.fail()), 700); return; }
  // возвращаемся на самую нижнюю надёжную крышу на экране
  let p = plats.filter(q => !q.gone && q.kind !== 'crk' && q.h > cam + 12 && q.h < cam + 200).sort((a, b) => a.h - b.h)[0];
  if (!p) { p = { x: 81, x0: 81, h: cam + 24, w: 40, kind: 'roof', ph: 0, sq: 0 }; plats.push(p); }
  Object.assign(me, { x: p.x, y: p.h + 2, vy: JUMP, inv: 1.6 }); tx = null;
  say('Упала! Прыгаем дальше');
}
function update(dt) {
  for (const b of bits) { b.x += b.vx * dt; b.h += b.vh * dt; b.vh -= 160 * dt; b.t -= dt; } bits = bits.filter(b => b.t > 0);
  if (done) return;
  me.inv = Math.max(0, me.inv - dt);
  for (const p of plats) { p.ph += dt; p.sq = Math.max(0, p.sq - dt); if (p.gone && (p.back -= dt) <= 0) p.gone = false; /* балкон чинится — иначе можно застрять внизу */ if (p.kind === 'mov') p.x = Math.max(p.w / 2, Math.min(W - p.w / 2, p.x0 + Math.sin(p.ph * 1.3) * 26)); }
  // вбок
  let v = keyD * RUN;
  if (!keyD && tx !== null) { const d = tx - me.x; v = Math.max(-RUN, Math.min(RUN, d * 11)); }
  me.x = Math.max(7, Math.min(W - 7, me.x + v * dt));
  me.dir = v < -25 ? 'left' : v > 25 ? 'right' : 'down';
  // вверх-вниз
  const y0 = me.y; me.vy -= G * dt; me.y += me.vy * dt;
  if (me.vy < 0) for (const p of plats) {
    if (p.gone || y0 < p.h || me.y > p.h || Math.abs(me.x - p.x) > p.w / 2 + 5) continue;
    me.y = p.h; p.sq = .18;
    if (p.kind === 'tower') { done = true; me.vy = 0; me.dir = 'down'; sfx('gold'); pop(me.x, p.h + 30, '#ffd25a', 26); say('Письмо у тебя ♥', 1600); const part = hud.all ? hud.stars / hud.all : 1; endT = setTimeout(() => g.clear(!falls && part >= .8 ? 3 : falls <= 1 && part >= .5 ? 2 : 1), 1500); return; }
    me.vy = p.kind === 'awn' ? SPRING : JUMP; sfx(p.kind === 'awn' ? 'spring' : p.kind === 'crk' ? 'crack' : 'jump');
    if (p.kind === 'crk') { p.gone = true; p.back = 3; pop(p.x, p.h, '#8a7a9a', 10); } else pop(me.x, p.h, '#ffffff', 3);
    break;
  }
  for (const s of stars) if (!s.got && Math.abs(s.x - me.x) < 13 && Math.abs(s.h - (me.y + 18)) < 22) { s.got = true; hud.stars++; sfx('star', hud.stars % 6); pop(s.x, s.h, '#ffd25a'); }
  for (const u of gulls) {
    u.x += u.d * u.v * dt; if (u.x < 8) u.d = 1; if (u.x > W - 8) u.d = -1; u.hit = Math.max(0, u.hit - dt);
    if (u.hit || me.inv || Math.abs(u.x - me.x) > 12 || Math.abs(u.h - (me.y + 16)) > 20) continue;
    u.hit = 1.2; sfx('gull');
    if (me.vy < 0 && me.y > u.h - 8) { me.vy = JUMP; say('Прыг!', 600); } else { me.vy = Math.min(me.vy, -60); say('Чайка!', 700); }
    pop(u.x, u.h, '#ffffff');
  }
  cam = Math.max(cam, me.y - 118);
  hud.m = Math.max(hud.m, Math.floor(me.y / 10));
  if (g.ui.endless) { grow(cam + 420); plats = plats.filter(p => p.h > cam - 40); stars = stars.filter(s => s.h > cam - 40); gulls = gulls.filter(u => u.h > cam - 40); }
  if (me.y < cam - 34) fell();
}

// ---- рисование ----
let sky = null, far = null, near = null;
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(5), cols = ['#0a0a28', '#15133f', '#241a58', '#3c2668', '#63356f', '#8f4a6c'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { b.fillStyle = cols[Math.min(5, Math.max(0, Math.floor(y / H * 6 + bayer(x, y) - .5)))]; b.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 90; i++) { b.fillStyle = i % 4 ? '#7f86c4' : '#ffffff'; b.fillRect(Math.floor(R() * W), Math.floor(R() * 200), 1, 1); }
  sky = c;
  // дальний берег: купола и минареты
  const [f, d] = makeCanvas(W, 90); d.fillStyle = '#1b1342';
  for (let x = 0; x < W; x += 9) { const h = 24 + Math.floor(R() * 18); d.fillRect(x, 90 - h, 9, h); }
  for (const [cx, r] of [[44, 17], [122, 12]]) { for (let y = 0; y < r; y++) { const w = Math.round(Math.sqrt(r * r - (r - y) ** 2)); d.fillRect(cx - w, 34 + y, w * 2, 1); } d.fillRect(cx - r, 34 + r, r * 2, 60); for (const m of [cx - r - 6, cx + r + 4]) { d.fillRect(m, 16, 3, 74); d.fillRect(m + 1, 10, 1, 6); } }
  for (let i = 0; i < 70; i++) { d.fillStyle = '#ffcf7a'; d.fillRect(Math.floor(R() * W), 58 + Math.floor(R() * 32), 1, 1); }
  far = f;
  // ближние стены с окнами — повторяются по высоте
  const [n, e] = makeCanvas(W, 144);
  for (const [x, w] of [[0, 34], [W - 40, 40]]) {
    e.fillStyle = '#160f36'; e.fillRect(x, 0, w, 144); e.fillStyle = '#21184a'; e.fillRect(x ? x : w - 2, 0, 2, 144);
    for (let y = 8; y < 140; y += 24) for (let k = 5; k < w - 8; k += 14) { const on = R() < .5; e.fillStyle = '#0c0822'; e.fillRect(x + k - 1, y - 1, 9, 13); e.fillStyle = on ? '#e8a95c' : '#2a2058'; e.fillRect(x + k, y, 7, 11); e.fillStyle = '#0c0822'; e.fillRect(x + k + 3, y, 1, 11); if (on) { e.fillStyle = '#ffd98a'; e.fillRect(x + k, y, 3, 4); } }
  }
  near = n;
}
const R4 = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
function plat(ctx, p) {
  const y = sy(p.h) + (p.sq > 0 ? 2 : 0), x = p.x - p.w / 2, w = p.w;
  if (y < -20 || y > H + 20) return;
  if (p.kind === 'ground') { R4(ctx, '#1a1236', 0, y, W, H); R4(ctx, '#eef3ff', 0, y, W, 4); R4(ctx, '#aebce6', 0, y + 4, W, 2); return; }
  if (p.kind === 'tower') return;
  if (p.kind === 'awn') { // полосатый навес
    R4(ctx, '#140e1c', x - 1, y - 1, w + 2, 9); for (let i = 0; i < w; i++) R4(ctx, Math.floor(i / 4) % 2 ? '#fff0f4' : '#e0384f', x + i, y, 1, 6 + (Math.floor(i / 4) % 2 ? 0 : 1)); R4(ctx, '#ffffff', x, y, w, 1); return;
  }
  if (p.kind === 'crk') { // старый балкон
    R4(ctx, '#140e1c', x - 1, y - 1, w + 2, 6); R4(ctx, '#8a7a9a', x, y, w, 4); R4(ctx, '#b8a8c8', x, y, w, 1);
    for (let i = 1; i < w; i += 4) R4(ctx, '#5a4a72', x + i, y + 4, 1, 5); R4(ctx, '#2a1d3a', x + w * .4, y, 1, 3); R4(ctx, '#2a1d3a', x + w * .4 + 1, y + 2, 2, 1); R4(ctx, '#2a1d3a', x + w * .7, y + 1, 1, 3); return;
  }
  if (p.kind === 'mov') { // люлька на верёвках
    R4(ctx, '#6a5a88', x + 2, y - 26, 1, 26); R4(ctx, '#6a5a88', x + w - 3, y - 26, 1, 26);
    R4(ctx, '#140e1c', x - 1, y - 1, w + 2, 8); R4(ctx, '#3f78d0', x, y, w, 6); R4(ctx, '#8ab8ff', x, y, w, 1); for (let i = 3; i < w - 2; i += 6) R4(ctx, '#ffd25a', x + i, y + 3, 2, 1); return;
  }
  // черепичная крыша со снегом
  R4(ctx, '#140e1c', x - 1, y - 1, w + 2, 10); R4(ctx, '#b0493f', x, y, w, 8);
  for (let i = 0; i < w; i++) { if (i % 4 === 0) R4(ctx, '#7a2c33', x + i, y + 3, 1, 5); }
  R4(ctx, '#ffffff', x, y, w, 2); for (let i = 1; i < w - 2; i += 7) R4(ctx, '#dfe8ff', x + i, y + 2, 4, 1);
}
// Башня целиком: дверь у земли → каменный ствол во всю высоту → арки, купол и балкон
function tower(ctx, top, t) {
  const y = top < Infinity ? sy(top) : -99, g0 = sy(0), y0 = Math.max(-2, y + 6), y1 = Math.min(H, g0);
  if (y0 < H) {
    R4(ctx, '#140e1c', 52, y0, 58, y1 - y0); R4(ctx, '#584a72', 53, y0, 56, y1 - y0); R4(ctx, '#453960', 97, y0, 12, y1 - y0); R4(ctx, '#6d5e88', 53, y0, 4, y1 - y0);
    // кладка и окна привязаны к высоте, а не к экрану
    for (let h = Math.max(0, Math.floor((cam - 40) / 13) * 13); h < cam + 290 && h < top - 8; h += 13) {
      const yy = Math.round(sy(h)), k = h / 13; R4(ctx, '#463a5e', 53, yy, 56, 1);
      for (let x = 58 + (k % 2) * 8; x < 106; x += 16) R4(ctx, '#463a5e', x, yy - 12, 1, 12);
      if (k % 4 === 2 && h > 40 && h < top - 30) for (const x of [63, 78, 93]) { const on = (k * 7 + x) % 5 < 3; R4(ctx, '#2a1f42', x - 1, yy - 13, 8, 15); R4(ctx, on ? '#c98f52' : '#33285a', x, yy - 11, 6, 12); R4(ctx, on ? '#c98f52' : '#33285a', x + 1, yy - 12, 4, 1); if (on) R4(ctx, '#e8b56a', x, yy - 11, 2, 6); }
      if (k % 20 === 12 && h < top - 60) { R4(ctx, '#140e1c', 49, yy - 1, 64, 6); R4(ctx, '#7a6a94', 50, yy, 62, 4); R4(ctx, '#e6eeff', 50, yy, 62, 1); } // каменный пояс
    }
    // основание с дверью
    if (g0 < H + 60) {
      R4(ctx, '#140e1c', 45, g0 - 15, 72, 16); R4(ctx, '#6d5e88', 46, g0 - 14, 70, 14); R4(ctx, '#e6eeff', 46, g0 - 14, 70, 2);
      R4(ctx, '#140e1c', 71, g0 - 31, 20, 31); R4(ctx, '#7a4630', 72, g0 - 27, 18, 27); R4(ctx, '#7a4630', 75, g0 - 30, 12, 3); R4(ctx, '#4a2a22', 80, g0 - 30, 2, 30); R4(ctx, '#ffd25a', 77, g0 - 13, 2, 2); R4(ctx, '#ffd25a', 83, g0 - 13, 2, 2);
      for (const x of [65, 96]) { R4(ctx, '#ffd98a', x, g0 - 26, 2, 4); glow(ctx, x + 1, g0 - 24, 14, '#ffb35c', .45); }
    }
  }
  if (y < -90 || y > H + 80) return;
  // верх: комната с арками, конус и флажок
  R4(ctx, '#140e1c', 58, y - 40, 46, 40); R4(ctx, '#6d5a78', 59, y - 39, 44, 39); for (const x of [63, 77, 91]) { R4(ctx, '#ffcf7a', x, y - 30, 8, 22); R4(ctx, '#ffe9b0', x, y - 30, 3, 22); }
  for (let k = 0; k < 34; k++) { const w = Math.round(k * .75); R4(ctx, '#140e1c', 80 - w, y - 74 + k, w * 2 + 3, 1); R4(ctx, k % 5 === 0 ? '#e6eeff' : '#4a4a86', 81 - w, y - 74 + k, w * 2 + 1, 1); }
  // балкон
  R4(ctx, '#140e1c', 41, y - 1, 80, 9); R4(ctx, '#b8a4b4', 42, y, 78, 7); R4(ctx, '#ffffff', 42, y, 78, 2);
  if (!(done && hud.hearts > 0)) { // бумажный самолётик-письмо
    const by = y - 20 + Math.sin(t * 3) * 2; glow(ctx, 81, by, 16, '#ffd98a', .5); R4(ctx, '#140e1c', 73, by - 5, 17, 11); R4(ctx, '#ffffff', 74, by - 4, 15, 9); R4(ctx, '#c9d3ef', 74, by - 4, 15, 1); R4(ctx, '#ff5a8a', 79, by - 1, 2, 2); R4(ctx, '#ff5a8a', 82, by - 1, 2, 2); R4(ctx, '#ff5a8a', 80, by + 1, 3, 1);
  }
}
const STAR = ['...1...', '...1...', '1111111', '.11111.', '..111..', '.11.11.', '.1...1.'];
function gull(ctx, u, t) {
  const x = Math.round(u.x), y = Math.round(sy(u.h)), up = Math.sin(t * 10 + u.v) > 0; if (y < -10 || y > H + 10) return;
  R4(ctx, '#140e1c', x - 6, y - 3, 13, 7); R4(ctx, '#ffffff', x - 5, y - 2, 11, 5); R4(ctx, '#c4cbe4', x - 5, y + 2, 11, 1);
  R4(ctx, '#140e1c', x + u.d * 3, y - 1, 1, 1); R4(ctx, '#ffa63a', x + (u.d > 0 ? 6 : -8), y, 3, 2);
  R4(ctx, '#8a92b8', x - 3, up ? y - 8 : y + 3, 6, 3); R4(ctx, '#ffffff', x - 2, up ? y - 6 : y + 2, 4, 3);
}
const snow = makeSnow(36, W, H, 5);
function draw(ctx, t, dt) {
  if (!sky) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(sky, 0, 0);
  const fy = Math.round(172 + cam * .035); ctx.drawImage(far, 0, fy); R4(ctx, '#1b1342', 0, fy + 90, W, H); // город остаётся далеко внизу
  // ближние дома кончаются: сначала правая крыша, потом левая — дальше только небо и башня
  const off = Math.round(cam * .45);
  for (const [x, w, hgt] of [[0, 34, 430], [W - 40, 40, 350]]) {
    const top = FLOOR_Y - hgt + off; if (top > H) continue;
    ctx.save(); ctx.beginPath(); ctx.rect(x, Math.max(0, top), w, H); ctx.clip(); for (let y = off % 144 - 144; y < H; y += 144) ctx.drawImage(near, 0, y); ctx.restore();
    R4(ctx, '#140e1c', x - 2, top - 3, w + 4, 4); R4(ctx, '#e6eeff', x - 2, top - 5, w + 4, 3); R4(ctx, '#160f36', x + 9, top - 16, 7, 12); R4(ctx, '#e6eeff', x + 8, top - 18, 9, 2);
  }
  if (me) {
    tower(ctx, g.ui.endless ? Infinity : g.L().top, t);
    for (const p of plats) if (!p.gone) plat(ctx, p);
    for (const s of stars) { if (s.got) continue; const y = Math.round(sy(s.h) + Math.sin(t * 3 + s.x)); if (y < -10 || y > H + 10) continue; glow(ctx, s.x, y, 9, '#ffd25a', .3); STAR.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') R4(ctx, j < 3 ? '#ffe9a0' : '#ffc23a', s.x - 3 + i, y - 3 + j, 1, 1); })); }
    for (const u of gulls) gull(ctx, u, t);
    if (!(me.inv > 0 && Math.sin(t * 30) > .3)) drawHero(ctx, 'roma', me.dir, done ? 1 : me.vy > 40 ? 0 : me.vy < -60 ? 2 : 1, me.x, sy(me.y));
    for (const b of bits) R4(ctx, b.col, b.x, sy(b.h), 2, 2);
  }
  drawSnow(ctx, snow, dt, W, H, .7);
  if (me && g.ui.phase === 'play' && !g.ui.endless) { // сколько осталось до верха
    const k = Math.min(1, Math.max(0, me.y / g.L().top)); R4(ctx, 'rgba(8,6,28,.7)', 155, 30, 4, 202); R4(ctx, '#ffd25a', 156, 31 + 200 * (1 - k), 2, 200 * k); R4(ctx, '#ff5a8a', 154, 29 + 200 * (1 - k), 6, 3);
  }
  if (g.ui.phase === 'play') { ctx.fillStyle = 'rgba(8,6,28,.72)'; ctx.fillRect(0, 0, W, 15); } // подложка под сердечки
}

// ---- управление: Рома тянется к пальцу ----
const toX = e => { const r = e.currentTarget.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
function down(e) { tx = toX(e); }
function moveP(e) { if (e.buttons || e.pointerType === 'touch') tx = toX(e); }
const keys = e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!d) return; if (e.type === 'keydown') { keyD = d; tx = null; } else if (keyD === d) keyD = 0; };
onMounted(() => { window.addEventListener('keydown', keys); window.addEventListener('keyup', keys); });
onBeforeUnmount(() => { window.removeEventListener('keydown', keys); window.removeEventListener('keyup', keys); clearTimeout(msgT); clearTimeout(endT); if (window.__roof?.g === g) delete window.__roof; });
</script>

<template>
  <div class="stage game" @pointerdown="down" @pointermove="moveP">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <template v-if="g.ui.endless"><span class="ct first">высота <b>{{ hud.m }} м</b> · рекорд {{ Math.max(g.save.best || 0, hud.m) }}</span></template>
      <template v-else>
        <span class="hp"><PixIcon v-for="i in 3" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
        <span class="ct">звёздочки <b>{{ hud.stars }}/{{ hud.all }}</b></span>
      </template>
    </div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="По крышам" date="24 декабря" three="ни разу не упасть и собрать 8 звёздочек из 10"
      endless-text="Одна жизнь, а башня — без конца! Как высоко ты допрыгаешь?"
      :clear-text="`Ты на башне! Звёздочек: ${hud.stars} из ${hud.all}`"
      fail-text="Крыши скользкие… Прыгнем ещё раз?"
      done-text="Письмо поймано, весь Стамбул под ногами. Дверка 24 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hp { display: flex; gap: var(--p); } .hp .off { opacity: .25; }
.ct { margin-left: auto; } .ct.first { margin-left: 0; } .ct b { color: #ffd24a; font-weight: normal; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 88%; text-align: center; top: calc(var(--p) * 17); font-size: calc(var(--p) * 3.6); line-height: 1.5; padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 2; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
