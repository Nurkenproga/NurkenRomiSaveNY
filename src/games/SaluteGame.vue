<script setup>
// День 12 · «Салют» — ритм-игра. Ракета взлетает и в такт долетает до кольца: в этот миг — тап по её столбцу.
// Попала — залп и следующая нота мелодии (Рома сама «играет» песню), столбец = высота ноты.
// Часы игры свои (по кадрам), звук лишь следует за тапами — поэтому играется и без звука.
import { reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, glow, mulberry } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { songNotes, hushMusic } from '../audio/music.js';
import { sfx, playNote } from '../audio/sfx.js';
import { store } from '../store.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, RING = 92, ROOF = 236, FLY = 1.5, PERFECT = .075, GOOD = .16;

const LEVELS = [
  { name: 'Первый залп', text: 'Ракета долетела до кольца — тапай! Попадёшь в такт — зазвучит мелодия.', song: 'jingle', bpm: 100, n: 26, cols: 1 },
  { name: 'Три крыши', text: 'Теперь ракеты летят с трёх крыш. Тапай там, где летит ракета!', song: 'wish', bpm: 92, n: 30, cols: 3 },
  { name: 'Праздник', text: 'Весь город вышел смотреть. Ноты чаще — держи ритм.', song: 'deck', bpm: 104, n: 48, cols: 3 },
  { name: 'Быстрые санки', text: 'Знакомая песня, но теперь в полную скорость!', song: 'jingle', bpm: 132, n: 52, cols: 3 },
  { name: 'Полночь', text: 'Главный салют года. Зажги небо так, чтобы его увидели в Алматы ♥', song: 'wish', bpm: 126, n: 60, cols: 3, loop: 2 }
];
const COLS_X = { 1: [81], 3: [31, 81, 131] };
const COLORS = ['#ff5a7a', '#ffd25a', '#7ad8ff', '#b88aff', '#7dffa8'];

const hud = reactive({ hit: 0, all: 0, combo: 0, word: '', wordT: 0 });
let notes = [], clock = 0, sparks = [], flash = 0, endAt = 0, stray = 0, finale = 0, done = false, ringHit = [0, 0, 0];

function chart(L) {
  const src = songNotes(L.song), out = [], beat = 60 / L.bpm;
  let t = 2.2;
  for (let k = 0; k < (L.loop || 1); k++) { for (const n of src) { if (n.f && (!out.length || t - out[out.length - 1].t > .24)) out.push({ t, f: n.f, d: n.d * beat }); t += n.d * beat; } t += beat; }
  const list = out.slice(0, L.n), fs = list.map(n => n.f).sort((a, b) => a - b);
  const lo = fs[Math.floor(fs.length / 3)], hi = fs[Math.floor(fs.length * 2 / 3)];
  return list.map((n, i) => ({ ...n, c: L.cols === 1 ? 0 : n.f < lo || (n.f === lo && lo === fs[0]) ? 0 : n.f > hi || (n.f === hi && hi !== lo) ? 2 : 1, col: COLORS[i % COLORS.length], st: '' }));
}
function reset() {
  notes = chart(g.L()); clock = 0; sparks = []; flash = 0; stray = 0; finale = 0; done = false; ringHit = [0, 0, 0];
  endAt = notes[notes.length - 1].t + 1.2;
  Object.assign(hud, { hit: 0, all: notes.length, combo: 0, word: '', wordT: 0 });
}
const g = useLevels(12, LEVELS, { reset });
if (store.dev) window.__salute = { g, hud, tap, st: () => ({ clock, notes, stray, done }) };
const accuracy = () => hud.hit / (hud.all + stray * .5);

function word(s) { hud.word = s; hud.wordT = .5; }
function burst(x, y, col, n, v) { for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = v * (.6 + Math.random() * .5); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: .9 + Math.random() * .4, col: Math.random() < .2 ? '#ffffff' : col }); } }
function tap(c) {
  if (g.ui.phase !== 'play' || done) return;
  const n = notes.find(k => !k.st && k.c === c && Math.abs(k.t - clock) <= GOOD + .04);
  ringHit[c] = .15;
  if (!n) { if (notes.some(k => !k.st && k.t - clock < FLY)) { stray++; hud.combo = 0; sfx('wrong'); word('рано'); } return; }
  const d = Math.abs(n.t - clock), x = COLS_X[g.L().cols][c];
  n.st = 'hit'; hud.hit++; hud.combo++; playNote(n.f, Math.max(.18, n.d)); sfx('boom');
  word(d <= PERFECT ? 'идеально!' : 'хорошо');
  burst(x, RING, n.col, d <= PERFECT ? 34 : 20, d <= PERFECT ? 46 : 32); flash = d <= PERFECT ? .16 : .08;
}

const HEART = ['.11.11.', '1111111', '1111111', '.11111.', '..111..', '...1...'], RL = ['1111.', '1...1', '1...1', '1111.', '1.1..', '1..1.', '1...1'], NL = ['1...1', '11..1', '11..1', '1.1.1', '1..11', '1..11', '1...1'];
function sky(rows, x0, y0, s, col) { rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') for (let k = 0; k < 2; k++) { const x = x0 + i * s, y = y0 + j * s; sparks.push({ x: x + Math.random() * 2, y: y + Math.random() * 2, vx: 0, vy: 1.5, t: 2.2 + Math.random(), col: k ? '#ffffff' : col, slow: true }); } })); }

function update(dt) {
  clock += dt; flash = Math.max(0, flash - dt); hud.wordT = Math.max(0, hud.wordT - dt);
  ringHit = ringHit.map(v => Math.max(0, v - dt));
  for (const n of notes) if (!n.st && clock - n.t > GOOD) { n.st = 'miss'; hud.combo = 0; word('мимо'); }
  if (!done && clock >= endAt) {
    done = true; finale = .01; sfx('boom');
    if (accuracy() >= .55 && !g.ui.endless) {
      if (g.ui.level === 4) { sky(RL, 22, 60, 5, '#ffd25a'); sky(HEART, 63, 62, 5, '#ff5a8a'); sky(NL, 112, 60, 5, '#ffd25a'); }
      else for (let i = 0; i < 4; i++) burst(30 + i * 34, 60 + (i % 2) * 26, COLORS[i], 26, 40);
    }
  }
  if (finale) {
    finale += dt; const a = accuracy();
    if (finale > (a < .55 ? .6 : g.ui.level === 4 ? 3 : 1.5)) { finale = 0; if (a < .55) g.fail(); else g.clear(a >= .92 ? 3 : a >= .75 ? 2 : 1); }
  }
}
let bg = null;
function makeBg() {
  const [c, b] = makeCanvas(W, H), R = mulberry(12), sk = ['#070620', '#0d0b30', '#171244', '#261a5a', '#3a2468', '#5a2f6e'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { b.fillStyle = sk[Math.min(5, Math.max(0, Math.floor(y / 225 * 6 + bayer(x, y) - .5)))]; b.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 80; i++) { b.fillStyle = i % 5 ? '#8a90c8' : '#ffffff'; b.fillRect(Math.floor(R() * W), Math.floor(R() * 180), 1, 1); }
  // дальний берег: мечеть с минаретами и дома
  b.fillStyle = '#1c1340';
  for (let x = 0; x < W; x += 7) b.fillRect(x, 214 - Math.floor(R() * 14), 7, 40);
  for (let y = 0; y < 14; y++) { const w = Math.round(Math.sqrt(196 - (14 - y) ** 2)); b.fillRect(81 - w, 188 + y, w * 2, 1); }
  b.fillRect(62, 202, 38, 20); for (const x of [56, 104]) { b.fillRect(x, 176, 3, 44); b.fillRect(x + 1, 171, 1, 5); }
  for (let i = 0; i < 46; i++) { b.fillStyle = '#ffcf7a'; b.fillRect(Math.floor(R() * W), 206 + Math.floor(R() * 16), 1, 1); }
  // Босфор
  for (let y = 220; y < ROOF + 4; y++) for (let x = 0; x < W; x++) { b.fillStyle = bayer(x, y) < .2 ? '#241a56' : '#120d34'; b.fillRect(x, y, 1, 1); }
  // крыша со снегом
  b.fillStyle = '#0c0820'; b.fillRect(0, ROOF, W, H - ROOF); b.fillStyle = '#e6eeff'; b.fillRect(0, ROOF, W, 3); b.fillStyle = '#a8b6e0'; b.fillRect(0, ROOF + 3, W, 1);
  for (let y = ROOF + 8; y < H; y += 6) for (let x = (y / 6 % 2) * 6; x < W; x += 12) { b.fillStyle = '#1c1438'; b.fillRect(x, y, 10, 4); }
  bg = c;
}
function draw(ctx, t, dt) {
  if (!bg) makeBg();
  if (g.ui.phase === 'play') update(dt);
  ctx.drawImage(bg, 0, 0);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(255,207,122,.5)'; ctx.fillRect((i * 19 + Math.floor(t * 3)) % W, 223 + (i * 5) % 11, 4, 1); }
  const L = g.L(), xs = COLS_X[L.cols];
  if (flash > 0) glow(ctx, 81, RING, 110, '#ffd98a', flash * 1.6);
  xs.forEach((x, c) => {
    // пусковая труба и кольцо
    ctx.fillStyle = '#05030c'; ctx.fillRect(x - 5, ROOF - 7, 11, 8); ctx.fillStyle = '#c83a5a'; ctx.fillRect(x - 4, ROOF - 6, 9, 7); ctx.fillStyle = '#ffd25a'; ctx.fillRect(x - 4, ROOF - 4, 9, 1);
    if (g.ui.phase !== 'play' || done) return;
    const near = notes.find(n => !n.st && n.c === c && n.t - clock < .35), r = 13 + (near ? 1 : 0);
    ctx.fillStyle = ringHit[c] > 0 ? '#ffffff' : near ? '#ffd25a' : '#8a7cc8';
    for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(RING + Math.sin(a) * r), 2, 2); }
  });
  for (const n of notes) {
    const p = 1 - (n.t - clock) / FLY; if (p < 0 || n.st === 'hit' || g.ui.phase !== 'play') continue;
    const x = xs[n.c], y = Math.round(ROOF - 6 - (ROOF - 6 - RING) * p); if (y < RING - 34) continue;
    ctx.globalAlpha = n.st === 'miss' ? .35 : 1;
    ctx.fillStyle = '#05030c'; ctx.fillRect(x - 3, y - 6, 7, 12); ctx.fillStyle = n.col; ctx.fillRect(x - 2, y - 3, 5, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 5, 3, 2); ctx.fillRect(x - 2, y - 1, 1, 5);
    if (!n.st) for (let k = 0; k < 6; k++) { ctx.fillStyle = k < 2 ? '#fff6c8' : k < 4 ? '#ffb35c' : '#c85a5a'; ctx.fillRect(x + Math.round(Math.sin(t * 30 + k) * k * .4), y + 7 + k * 2, 1 + (k < 2 ? 1 : 0), 2); }
    ctx.globalAlpha = 1;
  }
  for (const s of sparks) { const d = s.slow ? 1 : Math.pow(.2, dt); s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= d; s.vy = s.vy * d + (s.slow ? 0 : 16 * dt); s.t -= dt; ctx.globalAlpha = Math.min(1, s.t * 2); ctx.fillStyle = s.col; ctx.fillRect(Math.round(s.x), Math.round(s.y), s.slow ? 3 : 2, s.slow ? 3 : 2); ctx.globalAlpha = 1; }
  sparks = sparks.filter(s => s.t > 0);
  drawHero(ctx, 'roma', done && finale ? 'down' : 'up', 1, 56, 280, 1);
}
function press(e) { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; tap(g.L().cols === 1 ? 0 : Math.min(2, Math.max(0, Math.floor(x * 3)))); }
const KEYS = { ArrowLeft: 0, ArrowUp: 1, ArrowDown: 1, ArrowRight: 2, ' ': 1 };
const key = e => { if (e.key in KEYS && !e.repeat && g.ui.phase === 'play') { e.preventDefault(); tap(g.L().cols === 1 ? 0 : KEYS[e.key]); } };
onMounted(() => { hushMusic(true); window.addEventListener('keydown', key); });
onBeforeUnmount(() => { hushMusic(false); window.removeEventListener('keydown', key); if (window.__salute?.g === g) delete window.__salute; });
</script>

<template>
  <div class="stage game" @pointerdown="press">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span>залпы <b>{{ hud.hit }}/{{ hud.all }}</b></span><span v-if="hud.combo > 4" class="cb">комбо ×{{ hud.combo }}</span>
    </div>
    <div v-if="g.ui.phase === 'play' && hud.wordT > 0" class="word" :class="{ bad: hud.word === 'мимо' || hud.word === 'рано' }">{{ hud.word }}</div>
    <button class="x" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Салют" date="31 декабря" three="попасть в такт 9 раз из 10"
      :clear-text="g.ui.level === 4 ? 'Это видели даже в Алматы. С Новым годом, моя хорошая ♥' : `Залпов: ${hud.hit} из ${hud.all}. Красота!`"
      fail-text="Ракеты улетели мимо такта… Ещё раз?"
      done-text="Самый красивый салют года — твой. Дверка 31 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 8); right: calc(var(--p) * 16); display: flex; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.hud b { color: #ffd24a; font-weight: normal; } .cb { margin-left: auto; color: #ff8ab8; }
.word { position: absolute; left: 0; right: 0; text-align: center; top: calc(var(--p) * 122); font-size: calc(var(--p) * 5); color: #ffe9a8; text-shadow: 0 var(--p) 0 #05030c; pointer-events: none; }
.word.bad { color: #ff8a9a; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
