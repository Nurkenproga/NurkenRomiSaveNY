<script setup>
// День 6 · «Печенье». Два этапа на уровень:
//  1) духовка — ползунок жара бегает туда-сюда, тап — достать печенье (зелёная зона = идеально, жёлтая = норм, иначе — заново);
//  2) глазурь — провести пальцем узор по точкам (по порядку; можно отпускать палец и продолжать с последней точки).
// Звёзды: 1 + (идеальная выпечка) + (аккуратная глазурь).
import { ref, reactive, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, glow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, CX = 81, CY = 136;

// ---- формы печенья (нормализованные координаты, ~[-1, 1]) ----
const heartPts = (s = 1, dx = 0, dy = 0, n = 48) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * Math.PI * 2;
  return [dx + s * 16 * Math.sin(t) ** 3 / 17, dy + s * -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 - s * 0.1];
});
const starPts = (ro, ri) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? ri : ro;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const SHAPES = {
  star: starPts(1, 0.5),
  heart: heartPts(1),
  tree: [[0, -1], [.45, -.45], [.25, -.45], [.65, .1], [.4, .1], [.85, .65], [.15, .65], [.15, .95], [-.15, .95], [-.15, .65], [-.85, .65], [-.4, .1], [-.65, .1], [-.25, -.45], [-.45, -.45]],
  flake: Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, r = .82 + .16 * Math.cos(6 * a); return [Math.cos(a) * r, Math.sin(a) * r]; })
};
const closed = pts => [...pts, pts[0]];
const line = (a, r = .66) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return [[-c, -s], [0, 0], [c, s]]; };

const LEVELS = [
  { name: 'Звёздочка', text: 'Тапни, когда печенье зарумянится — ползунок в зелёной зоне! Потом обведи пальцем узор по точкам.',
    shape: 'star', R: 56, speed: .55, icing: [closed(starPts(.6, .3))] },
  { name: 'Сердечко', text: 'Палец можно отпускать — продолжишь с последней точки. Чем ровнее линия, тем больше звёзд.',
    shape: 'heart', R: 56, speed: .7, icing: [closed(heartPts(.68, 0, .04, 10))] },
  { name: 'Ёлочка', text: 'Нарисуй на ёлочке гирлянду зигзагом.',
    shape: 'tree', R: 58, speed: .85, icing: [[[-.18, -.42], [.22, -.32], [-.36, .02], [.42, .14], [-.58, .5], [.62, .58]]] },
  { name: 'Снежинка', text: 'Тут три линии: каждую начинай с её первой точки.',
    shape: 'flake', R: 56, speed: 1, icing: [line(Math.PI / 2), line(Math.PI / 6), line(-Math.PI / 6)] },
  { name: 'Особенное', text: 'Последнее печенье — самое важное. Подпиши его ♥',
    shape: 'heart', R: 62, speed: 1.15, icing: [
      [[-.62, .32], [-.62, -.36], [-.36, -.36], [-.3, -.18], [-.36, -.02], [-.62, -.02], [-.32, .32]],
      closed(heartPts(.24, 0, -.02, 8)),
      [[.32, .32], [.32, -.36], [.62, .32], [.62, -.36]]
    ] }
];

// ---- состояние ----
const hud = reactive({ stage: 'oven', msg: '', tries: 0 });
let heat = 0, dir = 1, zone = .6, perfect = false, baked = 0, msgT = 0;
let strokes = [], si = 0, di = 0, drawing = false, trails = [], cur = null, mess = 0, total = 0, doneT = 0, winT = 0;
let cookieImg = null, cookieKey = '';

function reset() {
  clearTimeout(winT);
  heat = 0; dir = 1; zone = .5 + Math.random() * .2; perfect = false; baked = 0; msgT = 0;
  hud.stage = 'oven'; hud.msg = ''; hud.tries = 0;
  const L = g.L();
  strokes = L.icing.map(s => s.map(([x, y]) => [CX + x * L.R, CY + y * L.R]));
  si = 0; di = 0; drawing = false; trails = []; cur = null; mess = 0; total = 0; doneT = 0;
  cookieKey = '';
}
const g = useLevels(6, LEVELS, { reset });
if (store.dev) window.__cookie = { g, hud, get heat() { return heat; }, get zone() { return zone; }, get strokes() { return strokes; }, tapOven, down, move, up };

// ---- цвет выпечки: 0 — сырое тесто, 1 — уголь ----
const DOUGH = [[240, 214, 160], [222, 170, 100], [196, 128, 62], [150, 86, 38], [92, 50, 24], [44, 26, 16]];
function bakeCol(t) {
  const f = Math.min(.999, Math.max(0, t)) * (DOUGH.length - 1), i = Math.floor(f), k = f - i;
  return DOUGH[i].map((v, j) => Math.round(v + (DOUGH[i + 1][j] - v) * k));
}
// пиксельный спрайт печенья: маска формы → заливка с дизерингом, тёмный край, светлая кромка сверху-слева, крошки
function makeCookie(shape, R, t) {
  const S = R * 2 + 6, [mc, m] = makeCanvas(S, S);
  m.fillStyle = '#fff'; m.beginPath();
  SHAPES[shape].forEach(([x, y], i) => (i ? m.lineTo : m.moveTo).call(m, S / 2 + x * R, S / 2 + y * R));
  m.closePath(); m.fill();
  const a = m.getImageData(0, 0, S, S).data, inside = (x, y) => x >= 0 && y >= 0 && x < S && y < S && a[(y * S + x) * 4 + 3] > 127;
  const [c, ctx] = makeCanvas(S, S), img = ctx.createImageData(S, S), d = img.data;
  const base = bakeCol(t), dark = bakeCol(t + .18), light = bakeCol(t - .12), edge = bakeCol(t + .4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!inside(x, y)) continue;
    let col = base;
    const nb = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    const nb2 = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2);
    if (nb) col = edge;
    else if (nb2) col = (!inside(x - 2, y) || !inside(x, y - 2)) ? light : dark;
    else {
      const sh = ((x - S / 2) + (y - S / 2)) / S;            // свет сверху-слева
      if (bayer(x, y) < sh * .9) col = dark;
      if (((x * 31 + y * 17) % 53) === 0) col = dark;      // крошки
    }
    const o = (y * S + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function cookie(t) {
  const L = g.L(), q = Math.round(t * 40) / 40, key = L.shape + L.R + q;
  if (key !== cookieKey) { cookieImg = makeCookie(L.shape, L.R, q); cookieKey = key; }
  return cookieImg;
}

// ---- духовка ----
function tapOven() {
  if (hud.stage !== 'oven' || msgT > 0) return;
  hud.tries++;
  const d = Math.abs(heat - zone);
  if (d <= .04) { perfect = true; hud.msg = 'Идеально!'; sfx('gold'); }
  else if (d <= .15) { hud.msg = 'Неплохо!'; sfx('ding'); }
  else { hud.msg = heat < zone ? 'Сыровато… ещё раз' : 'Подгорело… ещё раз'; msgT = 1.3; sfx('wrong'); return; }
  baked = heat; msgT = 1.1;
  setTimeout(() => { if (g.ui.phase === 'play') { hud.stage = 'icing'; hud.msg = ''; } }, 1100);
}

// ---- глазурь ----
const root = ref(null);
const pos = e => { const r = root.value.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
const HIT = 7, NEAT = 5;
function segDist([px, py], [ax, ay], [bx, by]) {
  const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, k = l ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)) : 0;
  return Math.hypot(px - ax - k * vx, py - ay - k * vy);
}
function down(e) {
  if (g.ui.phase !== 'play') return;
  if (hud.stage === 'oven') return tapOven();
  if (hud.stage !== 'icing' || si >= strokes.length) return;
  const p = e.clientX !== undefined ? pos(e) : e, s = strokes[si], from = s[Math.max(0, di - 1)];
  if (Math.hypot(p[0] - from[0], p[1] - from[1]) > HIT + 3) return;
  if (di === 0) di = 1;
  drawing = true; cur = [from.slice()]; trails.push(cur);
  try { root.value.setPointerCapture?.(e.pointerId); } catch {}
}
function move(e) {
  if (!drawing) return;
  const p = e.clientX !== undefined ? pos(e) : e, s = strokes[si];
  cur.push(p); total++;
  if (segDist(p, s[di - 1], s[di]) > NEAT) mess++;
  if (Math.hypot(p[0] - s[di][0], p[1] - s[di][1]) <= HIT) {
    cur.push(s[di].slice()); di++; sfx('tick', di % 8);
    if (di >= s.length) {               // линия закончена
      drawing = false; si++; di = 0;
      if (si >= strokes.length) finish();
    }
  }
}
function up() { drawing = false; }
function finish() {
  hud.stage = 'done'; doneT = 0;
  const neat = total === 0 || mess / total < .2;
  const stars = 1 + (perfect ? 1 : 0) + (neat ? 1 : 0);
  hud.msg = neat ? 'Какая красота!' : 'Вкусно, хоть и неровно :)';
  winT = setTimeout(() => g.clear(stars), 1500);
}

// ---- отрисовка ----
let bg = null;
function drawBg(ctx) {
  if (!bg) {
    const [c, b] = makeCanvas(W, H);
    const wall = ['#1a1230', '#22173c', '#2c1e48', '#3a2652'];
    for (let y = 0; y < 232; y++) for (let x = 0; x < W; x++) {
      const k = Math.min(.999, Math.max(0, y / 232 * .9 + (bayer(x, y) - .5) * .2));
      b.fillStyle = wall[Math.floor(k * wall.length)]; b.fillRect(x, y, 1, 1);
    }
    // обои — ромбики
    b.fillStyle = 'rgba(255,200,230,.05)';
    for (let y = 8; y < 228; y += 12) for (let x = (y / 12 % 2) * 6; x < W; x += 12) b.fillRect(x, y, 1, 1);
    // столешница + плитка
    b.fillStyle = '#6a3a2a'; b.fillRect(0, 232, W, 4); b.fillStyle = '#8a5236'; b.fillRect(0, 232, W, 1);
    for (let y = 236; y < H; y++) for (let x = 0; x < W; x++) {
      const t = ((x >> 3) + (y - 236 >> 3)) % 2;
      b.fillStyle = t ? '#2a1d3e' : '#33244a'; b.fillRect(x, y, 1, 1);
    }
    bg = c;
  }
  ctx.drawImage(bg, 0, 0);
}
function drawOven(ctx, t) {
  const x0 = 26, y0 = 54, w = 110, h = 150;
  ctx.fillStyle = '#05030c'; ctx.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
  ctx.fillStyle = '#4a3c6e'; ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#5e4e88'; ctx.fillRect(x0, y0, w, 1); ctx.fillRect(x0, y0, 1, h);
  // панель с ручками
  ctx.fillStyle = '#3a2e58'; ctx.fillRect(x0 + 2, y0 + 2, w - 4, 12);
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#c8c0e0'; ctx.fillRect(x0 + 12 + i * 12, y0 + 5, 6, 6); ctx.fillStyle = '#2a2040'; ctx.fillRect(x0 + 14 + i * 12, y0 + 5, 2, 3); }
  ctx.fillStyle = heat > zone + .15 ? '#ff5a4a' : '#ffb040'; ctx.fillRect(x0 + w - 16, y0 + 7, 4, 2);
  // ручка двери
  ctx.fillStyle = '#d8d0f0'; ctx.fillRect(x0 + 14, y0 + 20, w - 28, 3); ctx.fillStyle = '#8a80b0'; ctx.fillRect(x0 + 14, y0 + 23, w - 28, 1);
  // стекло
  const gx = x0 + 9, gy = y0 + 30, gw = w - 18, gh = h - 40;
  ctx.fillStyle = '#05030c'; ctx.fillRect(gx - 1, gy - 1, gw + 2, gh + 2);
  ctx.fillStyle = '#2a1408'; ctx.fillRect(gx, gy, gw, gh);
  glow(ctx, CX, gy + gh - 10, 60, `rgba(255,${140 - heat * 60},40,1)`, .35 + heat * .35 + Math.sin(t * 9) * .03);
  // противень и печенье
  const ck = cookie(heat), s = .62, cw = ck.width * s;
  ctx.drawImage(ck, Math.round(CX - cw / 2), Math.round(gy + gh / 2 - cw / 2 + 4), Math.round(cw), Math.round(cw));
  ctx.fillStyle = '#9a90b8'; ctx.fillRect(gx + 4, gy + gh - 12, gw - 8, 2);
  // блик на стекле
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  for (let i = 0; i < 18; i++) ctx.fillRect(gx + 8 + i, gy + 4 + i * 2, 2, 2);
  // ножки
  ctx.fillStyle = '#05030c'; ctx.fillRect(x0 + 6, y0 + h + 1, 8, 3); ctx.fillRect(x0 + w - 14, y0 + h + 1, 8, 3);
}
function drawBar(ctx, t) {
  const x0 = 14, y0 = 214, w = 134, h = 8;
  ctx.fillStyle = '#05030c'; ctx.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
  for (let x = 0; x < w; x++) {
    const v = x / w, d = Math.abs(v - zone);
    const [r, gg, b] = bakeCol(v);
    ctx.fillStyle = `rgb(${r},${gg},${b})`; ctx.fillRect(x0 + x, y0, 1, h);
    if (d <= .06) { ctx.fillStyle = '#5cff9b'; ctx.fillRect(x0 + x, y0, 1, 2); ctx.fillRect(x0 + x, y0 + h - 2, 1, 2); }
    else if (d <= .15) { ctx.fillStyle = '#f2c46b'; ctx.fillRect(x0 + x, y0, 1, 1); ctx.fillRect(x0 + x, y0 + h - 1, 1, 1); }
  }
  const mx = Math.round(x0 + heat * (w - 1));
  ctx.fillStyle = '#05030c'; ctx.fillRect(mx - 2, y0 - 4, 5, h + 8);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - 1, y0 - 3, 3, h + 6);
}
function icingDot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x) - r, Math.round(y) - r, r * 2 + 1, r * 2 + 1); }
function drawTrail(ctx, pts) {
  for (const pass of [['#a8b4e0', 1], ['#fbf8ff', 0]]) {
    ctx.fillStyle = pass[0];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(ax + (bx - ax) * k / n) - 1, Math.round(ay + (by - ay) * k / n) - 1 + pass[1], 2, 2);
    }
  }
}
function draw(ctx, t, dt) {
  drawBg(ctx);
  const phase = g.ui.phase;
  if (hud.stage === 'oven' || phase !== 'play') {
    if (phase === 'play' && msgT <= 0) {
      heat += dir * g.L().speed * dt;
      if (heat > 1) { heat = 1; dir = -1; } else if (heat < 0) { heat = 0; dir = 1; }
    }
    if (msgT > 0) { msgT -= dt; if (msgT <= 0 && hud.stage === 'oven') { hud.msg = ''; heat = 0; dir = 1; } }
    drawOven(ctx, t);
    if (phase === 'play') drawBar(ctx, t);
  } else {
    // тарелка
    ctx.fillStyle = '#05030c'; ctx.beginPath(); ctx.ellipse(CX, CY + 6, 74, 70, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8d4ec'; ctx.beginPath(); ctx.ellipse(CX, CY + 5, 73, 69, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#eeeaf8'; ctx.beginPath(); ctx.ellipse(CX, CY + 4, 62, 58, 0, 0, 7); ctx.fill();
    const ck = cookie(baked);
    ctx.drawImage(ck, Math.round(CX - ck.width / 2), Math.round(CY - ck.height / 2));
    // будущие линии — пунктир и точки
    strokes.forEach((s, k) => {
      if (k < si) return;
      for (let i = 1; i < s.length; i++) {
        if (k === si && i < di) continue;
        const [ax, ay] = s[i - 1], [bx, by] = s[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
        for (let j = 1; j < n; j++) icingDot(ctx, ax + (bx - ax) * j / n, ay + (by - ay) * j / n, 0, k === si ? 'rgba(255,240,250,.55)' : 'rgba(255,240,250,.38)');
      }
      s.forEach(([x, y], i) => { if (!(k === si && i < di)) icingDot(ctx, x, y, 1, k === si ? '#ff8ab8' : '#c87fa0'); });
    });
    trails.forEach(p => drawTrail(ctx, p));
    // следующая точка мигает
    if (si < strokes.length && hud.stage === 'icing') {
      const target = strokes[si][di === 0 ? 0 : di], pulse = 2 + Math.round((Math.sin(t * 8) + 1));
      ctx.fillStyle = '#05030c'; ctx.fillRect(Math.round(target[0]) - pulse - 1, Math.round(target[1]) - pulse - 1, pulse * 2 + 3, pulse * 2 + 3);
      icingDot(ctx, target[0], target[1], pulse, '#ffd0e4');
      icingDot(ctx, target[0], target[1], 1, '#ff4a8a');
    }
    if (hud.stage === 'done') {
      doneT += dt;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * 6.28 + t, r = 50 + 20 * Math.sin(doneT * 3 + i);
        icingDot(ctx, CX + Math.cos(a) * r, CY + Math.sin(a) * r, (i + Math.floor(t * 6)) % 3 ? 0 : 1, '#f2c46b');
      }
    }
  }
  drawHero(ctx, 'roma', hud.stage === 'done' || phase !== 'play' ? 'down' : 'up', 1, 22, 284, 1);
}
onBeforeUnmount(() => { clearTimeout(winT); if (window.__cookie?.g === g) delete window.__cookie; });
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="lv">{{ g.ui.level + 1 }}/{{ LEVELS.length }}</span>
      <span class="st">{{ hud.stage === 'oven' ? 'духовка' : 'глазурь' }}</span>
    </div>
    <div v-if="g.ui.phase === 'play' && hud.stage === 'oven'" class="tip">
      <template v-if="!hud.msg">тапни, когда <b>в зелёном</b></template>
    </div>
    <div v-if="g.ui.phase === 'play' && hud.stage === 'icing'" class="tip low">веди пальцем от розовой точки</div>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>

    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="духовка точно в центр + ровная глазурь" title="Печенье" date="25 декабря"
      clear-text="Печенье готово! Пахнет корицей и Новым годом ♥"
      done-text="Целая тарелка печенья. Дверка 25 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.lv { color: #a9b0d6; } .st { margin-left: auto; color: #ffc2da; }
.tip { position: absolute; left: 0; right: 0; top: calc(var(--p) * 230); text-align: center; font-size: calc(var(--p) * 3.6); color: #dcd6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.tip b { color: #5cff9b; font-weight: normal; }
.tip.low { top: calc(var(--p) * 218); }
.msg {
  position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 30); font-size: calc(var(--p) * 5);
  padding: calc(var(--p) * 2.5) calc(var(--p) * 4); background: rgba(14, 10, 34, .92); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none;
}
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
