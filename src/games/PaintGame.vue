<script setup>
// День 20 · «Раскраска» по номерам: выбери цвет — его клетки подсветятся — и веди пальцем.
// Последние две картинки — Нуркен и Рома: берутся из утверждённых спрайтов (людей кодом не рисуем).
import { reactive } from 'vue';
import GameShell from './shared/GameShell.vue';
import { useLevels } from './shared/useLevels.js';
import { W, H, box, put, gradient, canvas, sparks, useGame, strip, digits, HEART } from './shared/kit.js';
import { glow, makeSnow, drawSnow } from '../pixel/util.js';
import { SHEETS } from '../pixel/walker.js';
import { sfx } from '../audio/sfx.js';

const emit = defineEmits(['win', 'exit']);
const LEVELS = [
  { name: 'Мандарин', text: 'Выбери краску внизу и закрась все клетки с её номером. Можно вести пальцем!', art: 'tang' },
  { name: 'Котик', text: 'Клетки выбранного цвета подсвечиваются — так легче найти.', art: 'cat' },
  { name: 'Ёлка', text: 'Почти как наша в комнате. Не забудь огоньки!', art: 'tree' },
  { name: 'Кто это?', text: 'Номеров больше нет, смотри на подсветку. Кто-то очень знакомый…', art: 'nurken' },
  { name: 'Для Нуркена', text: 'А это — самая красивая открытка ♥', art: 'roma' }
];
const ART = {
  tang: [['......gg....', '..ggg.kGg...', '.gGGGgkg....', '...ggkooo...', '..ooookoooo.', '.oOOoooooood', 'oOWOooooooodd'.slice(0, 12), 'oOOoooooooodd'.slice(0, 12), 'ooooooooooddd'.slice(0, 12), 'oooooooooddd', '.ooooooodddd', '..oooodddd..', '....dddd....'], { g: '#3f9a5c', G: '#8fd88a', k: '#6a4030', o: '#ff9a3a', O: '#ffc87a', W: '#fff4d8', d: '#d9681c' }],
  cat: [['.o........o...', '.oo......oo...', '.opo....opo...', '.oooooooooo...', '.owwooooWwo...'.replace('W', 'w'), '.owkoooowko...', '.oooopnoooo...'.replace('n', 'p'), '.owwwppwwwo...', '..wwwwwwww...o', '..rrrrrrrr..oo', '..ooyyoooo..o.', '.ooooooooooo..', '.oowwwwooooo..', '.oowwwwoooo...', '.owwoowwooo...', '..ww..ww......'], { o: '#f2a65a', p: '#ff9ab0', w: '#fff4e4', k: '#2a1d3a', r: '#e0384f', y: '#ffd25a' }],
  tree: [['.......y.......', '......yyy......', '.......y.......', '......ggg......', '.....gGggg.....', '....gGrgggg....', '...wwgggggww...', '.....gGggg.....', '....gGggbgg....', '...gGgggggdg...', '..gGyggggggdg..', '.wwwggggggwww..', '....gGgrggd....', '...gGgggggdg...', '..gGgbggggydg..', '.gGggggggggddg.', 'wwwwgggggggwwww', '......ttt......', '......ttt......', '....ppppppp....', '....pyyyyyp....', '....ppppppp....'], { y: '#ffd25a', g: '#2f8a5c', G: '#5cc08a', d: '#1c5a40', r: '#e0384f', b: '#5ab0ff', w: '#f4f8ff', t: '#7a4a30', p: '#c8243c' }]
};
const hud = reactive({ hearts: 0, part: 0, miss: 0, msg: '' });
let pic = null, sel = 0, done = false, bad = null, last = null, touched = null, lastArt = '', sndT = 0;
const fx = sparks();
const hex = (r, g2, b) => '#' + [r, g2, b].map(v => v.toString(16).padStart(2, '0')).join('');
// кадр спрайта (голова и плечи) → клетки и не больше 9 красок
function fromSheet(who) {
  const s = SHEETS[who]; if (!s.img.complete || !s.img.naturalWidth) return null;
  const n = 25, w = s.fw, c = canvas(w, n, x => x.drawImage(s.img, s.fw, 0, w, n, 0, 0, w, n)), d = c.getContext('2d').getImageData(0, 0, w, n).data, cnt = new Map();
  const key = i => d[i * 4 + 3] < 128 ? null : hex(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), all = Array.from({ length: w * n }, (_, i) => key(i));
  for (const k of all) if (k) cnt.set(k, (cnt.get(k) || 0) + 1);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); let cl = [...cnt].map(([k, v]) => ({ k, v, rgb: rgb(k), own: [k] }));
  while (cl.length > 9) { let bi = 0, bj = 1, bd = 1e9; for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) { const e = Math.hypot(...cl[i].rgb.map((v, q) => v - cl[j].rgb[q])) * Math.sqrt(Math.min(cl[i].v, cl[j].v)); if (e < bd) { bd = e; bi = i; bj = j; } } const a = cl[bi], b = cl[bj], big = a.v >= b.v ? a : b; cl.splice(bj, 1); cl[bi] = { k: big.k, rgb: big.rgb, v: a.v + b.v, own: [...a.own, ...b.own] }; }
  cl.sort((a, b) => b.v - a.v); return { w, h: n, cols: cl.map(q => q.k), cell: all.map(k => k ? cl.findIndex(q => q.own.includes(k)) : -1) };
}
function fromRows([rows, pal]) { const w = Math.max(...rows.map(r => r.length)), keys = [...new Set(rows.join('').replaceAll('.', ''))]; return { w, h: rows.length, cols: keys.map(k => pal[k]), cell: rows.flatMap(r => Array.from({ length: w }, (_, i) => keys.indexOf(r[i]))) }; }
function build() {
  const a = g.L().art, p = ART[a] ? fromRows(ART[a]) : fromSheet(a); if (!p) return;
  p.on = p.cell.map(() => 0); p.left = p.cols.map((_, i) => p.cell.filter(c => c === i).length); p.all = p.cell.filter(c => c >= 0).length;
  p.c = Math.min(11, Math.floor(150 / p.w), Math.floor(186 / p.h)); p.x = Math.round((W - p.w * p.c) / 2); p.y = 24 + Math.round((190 - p.h * p.c) / 2); pic = p; sel = 0;
}
function reset() { S.clear(); fx.clear(); pic = null; done = false; bad = null; last = null; Object.assign(hud, { part: 0, miss: 0 }); build(); }
const g = useLevels(20, LEVELS, { reset });
const S = useGame(hud, 'paint', { g, choose, brush, st: () => ({ pic, sel, done }) });
function choose(i) { if (pic && i < pic.cols.length) { sel = i; sfx('tick', i); } }
function brush(x, y, first) {
  if (!pic || done) return; const p = pic, fx0 = (x - p.x) / p.c, fy0 = (y - p.y) / p.c, r = p.c < 8 ? 1.7 : p.c < 11 ? 1 : .8; let hit = 0;
  for (let j = Math.floor(fy0 - r); j <= fy0 + r; j++) for (let i = Math.floor(fx0 - r); i <= fx0 + r; i++) { if (i < 0 || j < 0 || i >= p.w || j >= p.h || Math.hypot(i + .5 - fx0, j + .5 - fy0) > r + .2) continue; const k = j * p.w + i; if (p.cell[k] !== sel) continue; if (p.on[k]) { hit ||= 1; continue; } p.on[k] = 1; p.left[sel]--; hit = 2; }
  if (hit === 2) { const t = performance.now(); if (t - sndT > 70) { sndT = t; sfx('tick', 10 - p.left[sel] % 10); } hud.part = Math.round(p.on.reduce((a, b) => a + b, 0) / p.all * 100); if (!p.left[sel]) finishColor(); }
  else if (first && !hit) { const i = Math.floor(fx0), j = Math.floor(fy0), k = j * p.w + i; if (i >= 0 && j >= 0 && i < p.w && j < p.h && p.cell[k] >= 0 && !p.on[k]) { hud.miss++; bad = { x: p.x + i * p.c, y: p.y + j * p.c, t: .4 }; sfx('wrong'); } }
}
function finishColor() {
  sfx('star', 6); fx.pop(W / 2, pic.y + pic.h * pic.c + 6, pic.cols[sel], 14, 60); const n = pic.left.findIndex(v => v > 0); if (n >= 0) { sel = n; return; }
  done = true; hud.part = 100; sfx('open'); S.say(['Как настоящий!', 'Мурр!', 'С Новым годом!', 'Это же Нуркен!', 'Красивее всех ♥'][g.ui.level], 2); S.later(() => g.clear(hud.miss <= 2 ? 3 : hud.miss <= 6 ? 2 : 1), 2.2);
}
const slot = i => { const n = pic.cols.length, per = n > 6 ? Math.ceil(n / 2) : n, row = Math.floor(i / per), w = Math.min(26, 150 / per); return [W / 2 - per * w / 2 + (i % per) * w, (n > 6 ? 224 : 236) + row * 29, w]; };
function down(p) { if (!pic) return; for (let i = 0; i < pic.cols.length; i++) { const [x, y, w] = slot(i); if (p.x >= x && p.x < x + w && p.y >= y - 2 && p.y < y + 27) { choose(i); last = null; return; } } last = p; brush(p.x, p.y, true); }
function move(p) { if (!last) return; const n = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 3)); for (let i = 1; i <= n; i++) brush(last.x + (p.x - last.x) * i / n, last.y + (p.y - last.y) * i / n, false); last = p; }

// ---- рисование: стол, лист бумаги, краски ----
let bg = null;
const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return v[0] * .3 + v[1] * .59 + v[2] * .11; };
const snow = makeSnow(20, W, H, 20);
function draw(ctx, t, dt) {
  bg ||= gradient(W, H, ['#3a2438', '#4a2e40', '#5a3a48'], x => { for (let y = 16; y < H; y += 24) { box(x, '#2e1c2e', 0, y, W, 1); for (let i = 0; i < 7; i++) box(x, 'rgba(255,220,200,.05)', (i * 47 + y * 3) % W, y + 5 + i * 3 % 14, 18, 1); } });
  if (g.ui.phase === 'play') { S.tick(dt); fx.step(dt); if (!pic) build(); if (bad && (bad.t -= dt) <= 0) bad = null; }
  ctx.drawImage(bg, 0, 0); glow(ctx, 81, 110, 110, '#ffcf8a', .16);
  if (pic) {
    const p = pic, w = p.w * p.c, h = p.h * p.c; box(ctx, '#1a1024', p.x - 4, p.y - 3, w + 10, h + 9); box(ctx, '#fffaf0', p.x - 4, p.y - 4, w + 8, h + 8);
    for (let k = 0; k < p.cell.length; k++) {
      const c = p.cell[k]; if (c < 0) continue; const x = p.x + k % p.w * p.c, y = p.y + Math.floor(k / p.w) * p.c;
      if (p.on[k]) { box(ctx, p.cols[c], x, y, p.c, p.c); continue; }
      const me = c === sel && !done; box(ctx, '#d3cbd6', x, y, p.c, p.c); box(ctx, me ? (Math.sin(t * 5) > 0 ? '#ffe08a' : '#ffd05a') : '#f3eef4', x, y, p.c - 1, p.c - 1); if (p.c >= 8) digits(ctx, c + 1, x + (p.c - 1) / 2, y + (p.c - 1) / 2, me ? '#6a3a10' : '#a99fb4');
    }
    if (bad) { ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 1; ctx.strokeRect(bad.x - .5, bad.y - .5, p.c + 1, p.c + 1); }
    if (done) for (let i = 0; i < 7; i++) { const a = t * .9 + i * .9; put(ctx, HEART, 81 + Math.cos(a) * (w / 2 + 10), p.y + h / 2 + Math.sin(a) * (h / 2 + 4)); }
    p.cols.forEach((c, i) => { const [x, y, s] = slot(i), on = i === sel; box(ctx, '#140e1c', x + 1, y - (on ? 3 : 0), s - 2, 24); box(ctx, on ? '#ffd25a' : '#8a7a9a', x + 2, y + 1 - (on ? 3 : 0), s - 4, 22); box(ctx, c, x + 4, y + 3 - (on ? 3 : 0), s - 8, 18); box(ctx, 'rgba(255,255,255,.35)', x + 4, y + 3 - (on ? 3 : 0), s - 8, 2); if (p.left[i]) digits(ctx, i + 1, x + s / 2, y + 12 - (on ? 3 : 0), lum(c) > 130 ? '#2a1d3a' : '#ffffff', 2); else { const m = lum(c) > 130 ? '#2a1d3a' : '#ffffff'; for (const [a, b] of [[-4, 0], [-3, 1], [-2, 2], [-1, 3], [0, 2], [1, 1], [2, 0], [3, -1], [4, -2]]) box(ctx, m, x + s / 2 + a, y + 11 + b, 1, 2); } });
  }
  fx.draw(ctx); if (g.ui.phase === 'play') strip(ctx);
}
</script>

<template>
  <GameShell :g="g" :draw="draw" :hud="hud" :hearts="0" title="Раскраска" date="8 января" three="промахнуться мимо цвета не больше двух раз"
    clear-text="Готово! Повесим на холодильник." fail-text="Попробуем ещё?"
    done-text="Открытки готовы и едут в Алматы вместе с Ромой. Дверка 8 января пройдена."
    @down="down" @move="move" @up="last = null" @win="emit('win')" @exit="emit('exit')">
    <template #ct>промахи {{ hud.miss }} · готово <b>{{ hud.part }}%</b></template>
  </GameShell>
</template>
