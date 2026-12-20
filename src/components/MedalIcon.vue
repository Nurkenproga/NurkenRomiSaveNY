<script setup>
// Золотой медальон «R♥N» — пиксель-арт 40×48: ровная монета с бортиком, гравированная монограмма, лента.
import { ref, onMounted, watch } from 'vue';
import { perfectCount } from '../data/rewards.js';
// за каждую игру, пройденную на ★★★ по всем уровням, — блёстка на ободке (до 22)
const cv = ref(null);

const C = {
  o: '#2a1606',   // контур
  d: '#7a4a12',   // тёмное золото
  m: '#b47a26',   // среднее
  g: '#e8b04a',   // золото
  l: '#ffd97a',   // светлое
  w: '#fff6d6',   // блик
  r: '#b01e38', rl: '#ff5a72', rd: '#6a0a1c', // рубин/сердце
  rb: '#8a1430', rbl: '#c8243c', rbd: '#4a0818' // лента
};
// монограмма 7×9, жирные засечки
const R = ['11111.', '11..11', '11..11', '11..11', '11111.', '11.11.', '11..11', '11..11', '11..11'];
const N = ['11..11', '111.11', '111.11', '111111', '11.111', '11.111', '11..11', '11..11', '11..11'];
const HEART = ['.11.11.', '1111111', '1111111', '.11111.', '..111..', '...1...'];

function paint() {
  const c = cv.value; if (!c) return; c.width = 40; c.height = 48;
  const x = c.getContext('2d');
  const P = (col, X, Y, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };

  // лента: два хвоста с вырезом-«ласточкой»
  for (const [x0, lean] of [[11, -1], [23, 1]]) {
    for (let y = 0; y < 14; y++) {
      const xx = x0 + Math.round(lean * y * 0.25);
      P(C.o, xx - 1, 32 + y, 8, 1);
      P(y < 2 ? C.rbd : C.rb, xx, 32 + y, 6, 1);
      P(C.rbl, xx + 1, 32 + y, 2, 1);
    }
    const xx = x0 + Math.round(lean * 13 * 0.25);
    x.clearRect(xx + 2, 43, 2, 3); x.clearRect(xx + 1, 45, 4, 1);
  }

  // монета: идеальный круг, бортик со светом сверху-слева
  const cx = 19.5, cy = 18.5, R0 = 17;
  for (let y = 0; y < 38; y++) for (let X = 0; X < 40; X++) {
    const dx = X - cx, dy = y - cy, r = Math.hypot(dx, dy);
    if (r > R0 + 0.5) continue;
    const lit = -(dx * 0.7 + dy) / r || 0; // >0 — сторона к свету
    let col;
    if (r > R0 - 0.5) col = C.o;
    else if (r > R0 - 2.5) col = lit > 0.3 ? C.l : lit > -0.3 ? C.g : C.m;   // внешний бортик
    else if (r > R0 - 3.5) col = lit > 0 ? C.d : C.w;                         // канавка (обратный свет)
    else col = (dx + dy) < -16 ? C.l : C.g;                                   // ровное поле
    P(col, X, y);
  }

  // гравировка: тень снизу-справа светлая, буква тёмная
  const stamp = (g, ox, oy, body, edge) => g.forEach((row, j) => [...row].forEach((v, i) => {
    if (v !== '1') return;
    if (edge) P(edge, ox + i + 1, oy + j + 1);
  }));
  const fill = (g, ox, oy, body) => g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') P(typeof body === 'function' ? body(i, j) : body, ox + i, oy + j); }));
  stamp(R, 8, 14, null, C.w); stamp(N, 25, 14, null, C.w);
  fill(R, 8, 14, C.o); fill(N, 25, 14, C.o);
  // сердце-рубин по центру
  stamp(HEART, 16, 16, null, C.rd);
  fill(HEART, 16, 16, (i, j) => (j === 0 || (j === 1 && i < 3)) ? C.rl : C.r);
  P(C.w, 17, 17);

  // блики на монете
  P(C.w, 10, 7, 2, 1); P(C.w, 9, 8, 1, 2);

  // блёстки идеальных игр — по ободку, начиная сверху по часовой
  const n = Math.min(22, perfectCount());
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 22), sx = Math.round(cx + Math.cos(a) * 15.5), sy = Math.round(cy + Math.sin(a) * 15.5);
    P(C.o, sx - 2, sy - 1, 5, 3); P(C.o, sx - 1, sy - 2, 3, 5);
    P('#fffbe8', sx - 1, sy, 3, 1); P('#fffbe8', sx, sy - 1, 1, 3); P('#ffffff', sx, sy);
  }
}
onMounted(paint);
watch(perfectCount, paint);
</script>

<template><canvas ref="cv" class="medal-cv"></canvas></template>

<style scoped>
.medal-cv { image-rendering: pixelated; width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 0 5px rgba(242, 196, 107, .4)); }
</style>
