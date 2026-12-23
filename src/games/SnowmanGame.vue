<script setup>
// День 9 · «Снеговик»: спор с Нуркеном, кто слепит выше. С крана свисают по очереди комы и вещи (пуговицы, руки-веточки, шарф) —
// тап, и они падают на верхний ком. Неровно поставила — башня шатается; «Идеально!» её успокаивает и даёт ком побольше.
// Слишком сильный перекос — верхний ком скатывается. В конце — выбрать шапку и нос, и фото на память.
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, clamp, box, sprite, canvas, put, gradient, sparks, useGame, strip, HEART } from './shared/kit.js';
import { bayer, makeSnow, drawSnow, mulberry, glow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const G0 = 246, CX = 81;
// seq: o — ком, b — пуговицы, a — руки, s — шарф; последний ком — голова
const LEVELS = [
  { name: 'Первый снеговик', text: 'Тапни, когда ком прямо над башней. А потом так же повесь пуговицы и шарф!', seq: 'obso', speed: 1.7, amp: 48, wind: 0, sway: .5 },
  { name: 'Выше Нуркена', text: 'Чем ровнее ставишь — тем меньше башня шатается. «Идеально!» её успокаивает, а следующий ком будет больше.', seq: 'obaoso', speed: 2.1, amp: 52, wind: 0, sway: .8 },
  { name: 'Ветерок', text: 'Подул ветер — всё, что падает, сносит. Розовая метка подскажет, куда упадёт.', seq: 'oboaoso', speed: 2.2, amp: 50, wind: 1, sway: .9 },
  { name: 'На верёвочке', text: 'Теперь всё качается на верёвке, как маятник.', seq: 'oboaoooso', speed: 2.3, amp: .72, wind: 0, sway: 1, swing: true },
  { name: 'Выше облаков', text: 'Самый высокий снеговик в Стамбуле! Ветер и маятник сразу. Нуркен уже волнуется.', seq: 'oobooaoooso', speed: 2.5, amp: .76, wind: 1, sway: 1.1, swing: true }
];
const MARKS = [[42, 'Уже выше Ромы!'], [58, 'Нуркен: Э-э, выше меня?!'], [104, 'Выше ёлки!'], [150, 'Выше дома!'], [196, 'Выше облаков!']];
const hud = reactive({ hearts: 3, cm: 0, msg: '', left: 0 });
let stack = [], seq = [], hang = null, fall = null, lost = [], wob = 0, cam = 0, wind = 0, miss = 0, perf = 0, run = 0, mark = 0, now = 0, rom = G0, stage = 'build', hat = -1, nose = -1, dropT = 0, flash = 0, base = 17, seen = 0;
const fx = sparks();
const top = () => stack[stack.length - 1], height = () => G0 - top().y + top().r, rad = () => Math.max(10, 16.4 - stack.length * .75 + Math.min(2.4, run * .8));
// вся башня качается: чем выше ком, тем сильнее
const sway = i => Math.sin(now * 1.9) * wob * g.L().sway * (i / Math.max(4, stack.length - 1));
function reset() {
  S.clear(); fx.clear(); const L = g.L(); stack = [{ x: CX, y: G0 - base, r: base, on: [] }]; seq = [...L.seq]; lost = []; fall = null; wob = 0; cam = 0; miss = perf = run = mark = 0; stage = 'build'; hat = nose = -1; dropT = flash = seen = 0; rom = G0;
  wind = L.wind ? (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 8) : 0; Object.assign(hud, { hearts: 3, cm: Math.round(height() * 2), left: seq.length }); next();
}
const g = useLevels(9, LEVELS, { reset });
const S = useGame(hud, 'snowman', { g, down, st: () => ({ stack, hang, fall, wob, wind, stage, seq, miss, perf, pos: hang && pos(), aim: aimX(), topX: top() && top().x + sway(stack.length - 1), dt: fallT() }) });
function next() { if (!seq.length) { stage = 'hat'; return; } hang = { k: seq[0], r: seq[0] === 'o' ? rad() : 9, ph: Math.random() * 6 }; }
function pos() { const L = g.L(), y = top().y - top().r - 74; if (!L.swing) return [CX + Math.sin(now * L.speed + hang.ph) * L.amp, y, y - 26]; const a = Math.sin(now * L.speed + hang.ph) * L.amp; return [CX + Math.sin(a) * 58, y - 44 + Math.cos(a) * 58, y - 44]; }
const fallT = () => hang ? Math.sqrt(2 * Math.max(1, top().y - top().r - pos()[1] - hang.r) / 420) : 0;
const aimX = () => hang ? pos()[0] + wind * fallT() : 0;
function down(p) {
  if (stage === 'hat' || stage === 'nose') { const i = Math.floor((p.x - 9) / 48); if (p.y > 226 && i >= 0 && i < 3 && !dropT) { if (stage === 'hat') hat = i; else nose = i; dropT = .001; sfx('whoosh'); } return; }
  if (stage !== 'build' || fall || !hang) return; const [x, y] = pos(); fall = { k: hang.k, x, y, r: hang.r, vy: 0 }; hang = null; sfx('whoosh');
}
function land() {
  const tp = top(), tx = tp.x + sway(stack.length - 1), d = fall.x - tx, o = fall.k === 'o', ok = Math.abs(d) <= tp.r * (o ? .85 : .75), best = Math.abs(d) <= 2.6; const f = fall; fall = null;
  if (!ok) { lost.push({ ...f, vx: Math.sign(d || 1) * 42, vy: -20, t: 1.6 }); miss++; run = 0; sfx('fall'); if (o) { hud.hearts--; S.say('Мимо! Ком укатился'); if (hud.hearts <= 0) { stage = 'over'; S.later(() => g.fail(), .9); return; } } else { S.say('Мимо! Лови ещё одну'); } return next(); }
  seq.shift(); hud.left = seq.length;
  if (best) { perf++; run++; wob = Math.max(0, wob - 2.6); sfx('star', run + 1); S.say(run > 1 ? `Идеально ×${run}!` : 'Идеально!', .9); fx.pop(tx, tp.y - tp.r, ['#ffe9a0', '#ffffff', '#7ad8ff'], 14, 60); } else { run = 0; if (o) wob = Math.min(9, wob + Math.abs(d) / tp.r * 5); }
  if (o) { sfx('thud'); fx.pop(tx, tp.y - tp.r, '#ffffff', 10, 50); stack.push({ x: best ? tp.x : tp.x + d, y: tp.y - tp.r - f.r + 3, r: f.r, on: [], sq: .25 }); } else { sfx('pop'); tp.on.push({ k: f.k, d: best ? 0 : Math.round(d * .4) }); tp.sq = .2; }
  hud.cm = Math.round(height() * 2);
  while (mark < MARKS.length && height() >= MARKS[mark][0]) { const m = MARKS[mark++][1]; S.later(() => { if (!hud.msg.startsWith('Мимо')) S.say(m, 1.4); }, .75); }
  const lean = top().x - stack[0].x; if (Math.abs(lean) > 27 && stack.length > 2) { const b = stack.pop(); lost.push({ ...b, k: 'o', vx: Math.sign(lean) * 46, vy: -10, t: 1.8 }); hud.hearts--; miss++; seq.unshift('o'); wob = 6; sfx('fall'); S.say('Перекосило! Верхний скатился'); if (hud.hearts <= 0) { stage = 'over'; S.later(() => g.fail(), .9); return; } }
  if (!seq.length) { stage = 'wait'; wob = Math.min(wob, 1.5); sfx('gold'); S.later(() => { stage = 'hat'; S.say('А теперь — нарядить!', 1.4); }, .8); } else next();
}
function update(dt) {
  S.tick(dt); fx.step(dt); flash = Math.max(0, flash - dt * 1.6);
  if (fall) { fall.vy += 420 * dt; fall.y += fall.vy * dt; fall.x += wind * dt; if (fall.y + fall.r >= top().y - top().r + 2) land(); }
  for (const b of lost) { b.vy += 300 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > G0 - b.r) { b.y = G0 - b.r; b.vy *= -.3; } b.t -= dt; } lost = lost.filter(b => b.t > 0); for (const b of stack) if (b.sq > 0) b.sq -= dt;
  if (dropT) { const o = dropT; dropT += dt; if (o < .4 && dropT >= .4) { sfx('pop'); fx.pop(top().x, top().y - top().r, ['#ffd25a', '#ffffff'], 12); } if (dropT > .8) { dropT = 0; if (stage === 'hat') stage = 'nose'; else { stage = 'photo'; S.say('Скажи «сы-ыр»!', 1); S.later(() => { flash = 1; sfx('star', 7); fx.pop(top().x, top().y - 20, ['#ff5a8a', '#ffd25a', '#7ad8ff', '#8fe08a'], 30, 90); S.say('Нуркен: Ладно, ты выиграла ♥', 2); }, 1); S.later(() => g.clear(!miss && perf >= Math.ceil(g.L().seq.length / 3) ? 3 : miss <= 1 ? 2 : 1), 2.8); } } }
  const want = stage === 'build' || stage === 'over' ? Math.min(0, top().y - 176) : Math.min(0, top().y - 128); cam += (want - cam) * Math.min(1, dt * 4); rom += (Math.min(G0 + 4, top().y + 40) - rom) * Math.min(1, dt * 3);
}

// ---- рисование ----
let A = null, sky = null, near = null; const NH = 420; // near: земля на y = NH - 60
const disc = (r, f) => canvas(r * 2 + 3, r * 2 + 3, x => { const m = r + 1; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j); if (d > r + .8) continue; const l = (i * .75 + j) / r; x.fillStyle = d > r - .2 ? '#3a4a86' : l > .85 ? '#9fb0e0' : l > .35 && bayer(i + 40, j + 40) < (l - .2) ? '#b4c2ea' : l > .1 && bayer(i + 40, j + 40) < l * .6 ? '#d3ddf8' : '#ffffff'; x.fillRect(m + i, m + j, 1, 1); } const R = mulberry(r); for (let k = 0; k < r / 2; k++) { const a = R() * 6.28, q = R() * r * .7; box(x, '#dfe7fb', m + Math.cos(a) * q, m + Math.sin(a) * q, 2, 1); } f?.(x, m); });
const cache = {}, ballOf = r => cache[Math.round(r)] ||= disc(Math.round(r));
function make() {
  const R = mulberry(9);
  A = {
    b: canvas(9, 24, x => { for (const y of [0, 8, 16]) { box(x, '#140e1c', 1, y, 6, 6); box(x, '#4a3a5a', 2, y + 1, 4, 4); box(x, '#8a7aa8', 2, y + 1, 2, 1); } }),
    a: sprite(['b..b....................b..b', '.bbb....................bbb.', 'b.bbb..................bbb.b', '....bb................bb....', '.....bb..............bb.....', '......bb............bb......', '.......bb..........bb.......'], { b: '#8a5430' }),
    s: canvas(28, 20, x => { box(x, '#140e1c', 0, 0, 28, 8); box(x, '#e0384f', 1, 1, 26, 6); for (let i = 3; i < 27; i += 6) box(x, '#ffe0e4', i, 1, 2, 6); box(x, '#140e1c', 17, 5, 9, 15); box(x, '#e0384f', 18, 6, 7, 12); box(x, '#ffe0e4', 18, 9, 7, 2); box(x, '#ffe0e4', 18, 14, 7, 2); for (let i = 18; i < 25; i += 2) box(x, '#e0384f', i, 18, 1, 2); }),
    hat: [canvas(32, 24, x => { box(x, '#140e1c', 13, 0, 7, 7); box(x, '#ffffff', 14, 1, 5, 5); for (const c of [0, 1]) for (let j = 0; j < 12; j++) { const w = 8 + Math.min(5, j); if (!c) box(x, '#140e1c', 16 - w, 5 + j, w * 2 + 1, 2); else box(x, j % 4 < 2 ? '#e0384f' : '#ffd25a', 17 - w, 6 + j, w * 2 - 1, 1); } box(x, '#140e1c', 1, 16, 31, 8); box(x, '#ffffff', 2, 17, 29, 6); for (let i = 3; i < 30; i += 3) box(x, '#c9d4f5', i, 18, 1, 5); }),
      canvas(32, 24, x => { box(x, '#140e1c', 6, 0, 21, 21); box(x, '#3a3266', 7, 1, 19, 17); box(x, '#5a4e94', 7, 1, 4, 17); box(x, '#e0384f', 7, 13, 19, 4); box(x, '#ffd25a', 14, 12, 6, 6); box(x, '#3a3266', 16, 14, 2, 2); box(x, '#140e1c', 0, 17, 32, 6); box(x, '#3a3266', 1, 18, 30, 4); box(x, '#5a4e94', 1, 18, 30, 1); }),
      canvas(32, 24, x => { for (const a of [7, 25]) for (let j = 0; j < 14; j++) { const w = Math.floor(j * .45) + 1; box(x, '#140e1c', a - w - 1, 1 + j, w * 2 + 2, 1); if (j > 1) box(x, '#f2a65a', a - w, 1 + j, w * 2, 1); if (j > 5) box(x, '#ff9ab0', a - w + 2, 1 + j, Math.max(1, w * 2 - 4), 1); } box(x, '#140e1c', 3, 14, 26, 6); box(x, '#c87a34', 4, 15, 24, 4); box(x, '#f2a65a', 4, 15, 24, 2); })],
    nose: [canvas(16, 8, x => { box(x, '#140e1c', 0, 0, 7, 8); box(x, '#140e1c', 6, 1, 5, 6); box(x, '#140e1c', 10, 2, 6, 4); box(x, '#ff8a2a', 1, 1, 6, 6); box(x, '#ff8a2a', 6, 2, 5, 4); box(x, '#ff8a2a', 10, 3, 5, 2); box(x, '#ffc07a', 1, 1, 5, 1); box(x, '#d9641c', 4, 3, 1, 3); }), sprite(['...g...', '..oogg.', '.ooooo.', '.oOoooo', '.oooood', '.ooood.', '..odd..'], { o: '#ff9a3a', O: '#fff0c0', d: '#d9681c', g: '#3f9a5c' }), sprite(['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#ff4a7a', R: '#ffd0e0' })]
  };
  sky = gradient(W, 760, ['#050618', '#0b0b2e', '#15143f', '#1f1b52', '#33266a', '#5a3a78', '#8a5080'], x => {
    for (let i = 0; i < 200; i++) box(x, R() < .25 ? '#ffffff' : '#8a90c8', R() * W, R() * 620, 1, 1);
    for (let j = -13; j <= 13; j++) box(x, '#fff2c8', 126 - Math.sqrt(169 - j * j), 330 + j, 2 * Math.sqrt(169 - j * j), 1); for (const [a, b, w] of [[120, 325, 5], [129, 333, 4], [122, 336, 3]]) box(x, '#e8d49a', a, b, w, 3);
    for (const [h, c] of [[60, '#3a2e6e'], [38, '#2a225a']]) for (let i = 0; i < W; i += 6) box(x, c, i, 716 - h * (.45 + .55 * R()), 6, 90); // дальний город
    for (const [cx, r] of [[36, 14], [118, 10]]) { for (let j = 0; j < r; j++) { const w = Math.sqrt(r * r - (r - j) ** 2); box(x, '#2a225a', cx - w, 668 + j, w * 2, 1); } box(x, '#2a225a', cx - r, 668 + r, r * 2, 60); for (const m of [cx - r - 5, cx + r + 3]) { box(x, '#2a225a', m, 644, 2, 80); box(x, '#2a225a', m, 640, 1, 5); } } for (let i = 0; i < 50; i++) box(x, '#ffcf7a', R() * W, 690 + R() * 40, 1, 1);
  });
  near = canvas(W, NH, x => {
    const y0 = NH - 60; // дом справа (150 высотой), ёлка слева (104)
    box(x, '#140e1c', 111, y0 - 128, 52, 130); box(x, '#7a4468', 112, y0 - 127, 50, 128); for (let j = 0; j < 126; j += 5) box(x, '#6a3a5c', 112, y0 - 127 + j, 50, 1); for (let j = 0; j < 22; j++) { box(x, '#140e1c', 135 - j * 1.5, y0 - 150 + j, 70, 1); box(x, '#ffffff', 137 - j * 1.5, y0 - 150 + j, 60, 1); if (j > 15) box(x, '#c9d4f5', 137 - j * 1.5, y0 - 150 + j, 60, 1); }
    for (let k = 0; k < 4; k++) for (const a of [119, 143]) { const y = y0 - 118 + k * 28, on = (k * 3 + a) % 4 !== 0; box(x, '#140e1c', a - 1, y - 1, 14, 18); box(x, on ? '#ffcf7a' : '#3a2a5e', a, y, 12, 16); if (on) box(x, '#fff0c0', a, y, 12, 4); box(x, '#8a5a4a', a + 5, y, 2, 16); box(x, '#ffffff', a - 2, y + 16, 16, 3); }
    for (let i = 0; i < 9; i++) { const w = 3 + (i % 3) * 2; box(x, '#cfe4ff', 113 + i * 6, y0 - 127, 2, w); }
    box(x, '#140e1c', 17, y0 - 10, 8, 11); box(x, '#5a3424', 18, y0 - 10, 6, 10); for (const [t, w, h] of [[104, 11, 28], [84, 16, 32], [62, 21, 32], [38, 25, 32]]) for (let j = 0; j < h; j++) { const q = Math.round(w * (j + 1) / h); box(x, '#140e1c', 20 - q, y0 - t + j, q * 2 + 3, 1); box(x, '#1c5a44', 21 - q, y0 - t + j, q * 2 + 1, 1); box(x, '#2a7a56', 21 - q, y0 - t + j, q, 1); if (j < 8) for (let i = -q; i <= q; i++) if (j < 5 || (i & 3) < 2) box(x, i > q * .4 ? '#c9d8f8' : '#ffffff', 21 + i, y0 - t + j, 1, 1); }
    x.drawImage(gradient(W, 60, ['#ffffff', '#e6eeff', '#cbd8f8', '#a9b9ea', '#8a9ad4']), 0, y0); for (let i = 0; i < 80; i++) box(x, i % 2 ? '#ffffff' : '#b9c8f0', R() * W, y0 + 3 + R() * 56, 3 + R() * 5, 1); for (let i = 0; i < W; i++) box(x, '#ffffff', i, y0 - Math.round(2 + 1.6 * Math.sin(i * .09)), 1, 4);
  });
}
const clouds = [[8, 196, 40], [104, 208, 46], [56, 236, 34], [-10, 262, 44], [118, 280, 40]];
function item(ctx, k, x, y, r) { if (k === 'o') put(ctx, ballOf(r), x, y); else if (k === 'b') put(ctx, A.b, x, y); else if (k === 'a') put(ctx, A.a, x, y); else put(ctx, A.s, x, y + 4); }
const snow = makeSnow(46, W, H, 12);
function draw(ctx, t, dt) {
  if (!A) make(); const ph = g.ui.phase; now += dt; if (ph === 'play') update(dt);
  let c = cam; if ((ph === 'clear' || ph === 'done') && stack.length) { seen += dt; const a = Math.min(0, top().y - 74), k = (1 + Math.cos(Math.max(0, seen - 1.5) * 1.1)) / 2; c = 74 + (a - 74) * k; } else if (ph !== 'play') { c = 0; }
  const oy = -Math.round(c); ctx.drawImage(sky, 0, Math.round(H - 760 + oy * .45) + 20); for (let i = 0; i < 6; i++) { const q = (t * .06 + i / 6) % 1; ctx.globalAlpha = (1 - q) * .4; box(ctx, '#c9c0e0', 146 + Math.sin(t + i) * 3 + q * 8, G0 - 152 - q * 44 + oy, 4 + q * 5, 4); ctx.globalAlpha = 1; }
  for (const [x, h, w] of clouds) { const q = ((x + t * 2.4 + 60) % 240) - 60, y = G0 - h + oy; if (y < -20 || y > H) continue; ctx.globalAlpha = .82; box(ctx, '#8a86c0', q, y + 4, w, 6); box(ctx, '#cfd4f4', q + 3, y, w - 8, 7); box(ctx, '#ffffff', q + 9, y - 4, w * .45, 6); ctx.globalAlpha = 1; }
  ctx.drawImage(near, 0, G0 - NH + 60 + oy); if (G0 + 60 + oy < H) box(ctx, '#8a9ad4', 0, G0 + 60 + oy, W, H);
  ctx.save(); ctx.translate(0, oy);
  for (let i = 0; i < 17; i++) { const y = G0 - 92 + i * 5, a = Math.sin(i * 1.9) * (4 + i * .95), q = ['#ff5a6e', '#ffd25a', '#7ad8ff', '#ff8ab8'][i % 4]; if (Math.sin(t * 3 + i * 2) > -.3) glow(ctx, 21 + a, y, 6, q, .55); box(ctx, q, 20 + a, y, 2, 2); } put(ctx, HEART, 21, G0 - 106);
  // снеговик Нуркена — себе по пояс — и сам Нуркен
  put(ctx, ballOf(9), 124, G0 - 7); put(ctx, ballOf(6), 124, G0 - 20); box(ctx, '#140e1c', 122, G0 - 22, 1, 2); box(ctx, '#140e1c', 126, G0 - 22, 1, 2); box(ctx, '#ff8a2a', 124, G0 - 19, 4, 1); box(ctx, '#3f78d0', 119, G0 - 15, 11, 2); drawHero(ctx, 'nurken', stage === 'photo' || ph !== 'play' ? 'down' : 'left', 1, 146, G0 + 4);
  // Рома на стремянке
  const fy = stack.length && ph !== 'intro' ? rom : G0 + 4; if (fy < G0) { for (const x of [28, 48]) { box(ctx, '#140e1c', x - 1, fy, 4, G0 + 6 - fy); box(ctx, '#d9a066', x, fy, 2, G0 + 5 - fy); } for (let y = fy + 7; y < G0 + 2; y += 9) { box(ctx, '#140e1c', 30, y - 1, 18, 4); box(ctx, '#b87a48', 30, y, 18, 2); } box(ctx, '#140e1c', 24, fy - 1, 30, 5); box(ctx, '#e8b87a', 25, fy, 28, 3); } drawHero(ctx, 'roma', stage === 'photo' || ph !== 'play' ? 'down' : 'right', 1, 38, fy);
  ctx.globalAlpha = .22; box(ctx, '#2a3a7a', CX - 19, G0 - 1, 40, 4); ctx.globalAlpha = 1;
  const pos0 = stack.map((b, i) => [b.x + (ph === 'play' ? sway(i) : 0), b.y + (b.sq > 0 ? 1 : 0)]);
  stack.forEach((b, i) => put(ctx, ballOf(b.r), ...pos0[i])); stack.forEach((b, i) => { const [x, y] = pos0[i]; for (const o of b.on) { if (o.k === 'b') put(ctx, A.b, x + o.d, y + 2); else if (o.k === 'a') { for (const d of [-1, 1]) ctx.drawImage(A.a, d < 0 ? 0 : 19, 0, 11, 9, Math.round(x + o.d + d * (b.r + 4) - 5), Math.round(y - 6), 11, 9); } else put(ctx, A.s, x + o.d, y - b.r + 9); } });
  if (stack.length && !['build', 'over'].includes(stage)) { const b = top(), [x, y] = pos0[pos0.length - 1], fallY = k => dropT && stage === k ? Math.max(0, 1 - dropT / .4) * -60 : 0, bl = Math.sin(t * 1.7) > .96; for (const d of [-4, 4]) { box(ctx, '#140e1c', x + d - 1, y - 3 + (bl ? 1 : 0), 2, bl ? 1 : 3); } for (const [i, j] of [[-3, 5], [-1, 6], [1, 6], [3, 5]]) box(ctx, '#140e1c', x + i, y + j, 1, 1); box(ctx, '#ffb0c4', x - 8, y + 2, 3, 2); box(ctx, '#ffb0c4', x + 6, y + 2, 3, 2); if (nose >= 0) put(ctx, A.nose[nose], x + (nose ? 0 : 6), y + 1 + fallY('nose')); if (hat >= 0) put(ctx, A.hat[hat], x, y - b.r - 4 + fallY('hat')); }
  for (const b of lost) item(ctx, b.k, b.x, b.y, b.r);
  if (hang && ph === 'play' && stage === 'build') {
    const [x, y, py] = pos(), a = aimX(); for (let k = 0; k <= 24; k++) box(ctx, '#e8dcc8', (g.L().swing ? CX : x) + (x - (g.L().swing ? CX : x)) * k / 24, py + (y - hang.r - py) * k / 24, 1, 2); const rx = g.L().swing ? CX : x; box(ctx, '#140e1c', 0, py - 4, W, 5); box(ctx, '#b87a48', 0, py - 3, W, 3); box(ctx, '#e8b87a', 0, py - 3, W, 1); box(ctx, '#140e1c', rx - 6, py - 6, 13, 8); box(ctx, '#e0384f', rx - 5, py - 5, 11, 6);
    const ty = top().y - top().r - 2; box(ctx, '#ff5a8a', a - 3, ty - 3, 7, 1); box(ctx, '#ff5a8a', a - 1, ty - 2, 3, 1); item(ctx, hang.k, x, y, hang.r);
  }
  if (fall) item(ctx, fall.k, fall.x, fall.y, fall.r); fx.draw(ctx); ctx.restore();
  if (wind) for (let i = 0; i < 9; i++) { const y = 26 + i * 27 + Math.sin(t + i) * 4, x = ((t * wind * 5 + i * 53) % 200 + 200) % 200 - 20; box(ctx, 'rgba(230,240,255,.5)', x, y, 12, 1); box(ctx, 'rgba(230,240,255,.3)', x + 3 * Math.sign(wind), y + 2, 7, 1); }
  drawSnow(ctx, snow, dt, W, H, .7); if (ph !== 'play') return;
  if ((stage === 'hat' || stage === 'nose') && !dropT) { box(ctx, 'rgba(12,8,34,.82)', 0, 216, W, 72); (stage === 'hat' ? A.hat : A.nose).forEach((c2, i) => { const x = 9 + i * 48; box(ctx, '#140e1c', x, 228, 46, 40); box(ctx, '#f2c46b', x + 1, 229, 44, 38); box(ctx, '#35286a', x + 2, 230, 42, 36); put(ctx, c2, x + 23, 248 + Math.round(Math.sin(t * 3 + i) * 1.5), { k: stage === 'nose' ? 2 : 1 }); }); }
  strip(ctx); if (stage === 'build') { box(ctx, 'rgba(12,8,34,.6)', 142, 20, 18, 20); const n = seq[hang ? 1 : 0]; if (n) { if (n === 'o') put(ctx, ballOf(6), 151, 30); else put(ctx, A[n], 151, 30, { k: n === 'b' ? .6 : .5 }); } } if (flash > 0) box(ctx, `rgba(255,255,255,${flash})`, 0, 0, W, H);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" low title="Снеговик" date="28 декабря" three="ни одного промаха, и каждый третий раз — «Идеально»"
    :clear-text="`${hud.cm} см красоты! А у Нуркена — по пояс.`" fail-text="Комы раскатились… Лепим заново?"
    done-text="Спор выигран: самый высокий снеговик — у Ромы. Дверка 28 декабря пройдена."
    @down="down" @win="emit('win')" @exit="emit('exit')">
    <template #ct>осталось {{ hud.left }} · <b>{{ hud.cm }} см</b></template>
  </GameShell>
</template>
