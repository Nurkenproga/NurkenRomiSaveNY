<script setup>
// День 3 · «Сессия» (механика 2048). Рома готовится к экзаменам: свайп — все листочки едут в одну сторону,
// два одинаковых склеиваются в следующий: стикер → заметка → … → экзамен.
// С 3-го уровня Нуркен пишет — телефон занимает клетку, тап по нему убирает его (и показывает сообщение).
// Кофе = отмена хода (3 на уровень). ★★★ — без кофе, ★★ — одна чашка, ★ — больше.
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeCanvas, glow } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { findEgg } from '../data/eggs.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, N = 4;
const BX = 11, BY = 70, CELL = 33, GAP = 2.5;              // поле в «пикселях сцены»

// ступени: [название, фон, цвет текста]
const TIERS = [null,
  ['стикер', '#ffe98a', '#3a2a10'], ['заметка', '#ffd0da', '#4a1a2a'], ['карточка', '#cfe8ff', '#1a2a4a'],
  ['конспект', '#c8f0c0', '#1a3a1a'], ['тетрадь', '#f2c46b', '#3a2408'], ['учебник', '#ff9a6a', '#3a1408'],
  ['билет', '#ff6a8a', '#ffffff'], ['экзамен', '#b07cff', '#ffffff'], ['сдано!', '#ffd24a', '#3a2408'],
  // дальше — только в бесконечном режиме
  ['диплом', '#5ad1c8', '#0a2a2a'], ['магистр', '#7ac8ff', '#0a1a3a'], ['профессор', '#ff8ab8', '#ffffff'],
  ['академик', '#e0384f', '#ffffff'], ['нобелевка', '#ffffff', '#3a2408'], ['гений', '#05030c', '#ffd24a'], ['легенда', '#05030c', '#ff8ab8']];

const LEVELS = [
  { name: 'Стикеры', text: 'Свайпай в любую сторону — все листочки едут туда. Два одинаковых склеиваются: стикер + стикер = заметка. Собери конспект!', goal: 4, phone: false },
  { name: 'Конспекты', text: 'Темы растут — места всё меньше. Собирай большие в углу. Цель — тетрадь.', goal: 5, phone: false },
  { name: 'Нуркен пишет', text: 'Нуркен шлёт сообщения — телефон занимает клетку. Тапни по нему, прочитай и обратно к учёбе. Цель — учебник.', goal: 6, phone: true },
  { name: 'Ночь перед зачётом', text: 'Кофе отменяет ход, если застряла. Но три звезды — только без кофе. Цель — билет.', goal: 7, phone: true },
  { name: 'Экзамен', text: 'Последний рывок: собери из всего этого целый экзамен. Ты всё сдашь ♥', goal: 8, phone: true }
];
const MSGS = ['Умничка, учись ♥', 'Я в тебя верю!', 'Не забудь поесть', 'Перерыв 5 минут? Ладно, 4', 'Ты всё сдашь на отлично', 'Скучаю. Учись!', 'Пей воду ♥', 'Горжусь тобой', 'Ещё чуть-чуть — и Алматы'];

const tiles = ref([]);                // { id, t, r, c, kind:'n'|'phone', gone?, pop?, born? }
const hud = reactive({ moves: 0, coffee: 3, used: 0, best: 1, msg: '', score: 0 });
let uid = 1, undo = [], nextPhone = 0, msgT = 0, winT = 0, done = false;

function reset() {
  clearTimeout(winT); clearTimeout(msgT);
  tiles.value = []; undo = []; done = false;
  Object.assign(hud, { moves: 0, coffee: g.ui.endless ? 0 : 3, used: 0, best: 1, msg: '', score: 0 });
  nextPhone = 10 + Math.floor(Math.random() * 6);
  spawn(); spawn();
}
const g = useLevels(3, LEVELS, { reset });
if (store.dev) window.__study = { g, hud, tiles, move, tapTile, coffee, set: (arr) => { tiles.value = arr.flatMap((row, r) => row.map((t, c) => t && { id: uid++, t, r, c, kind: 'n' }).filter(Boolean)); } };

function say(m, ms = 1300) { hud.msg = m; clearTimeout(msgT); msgT = setTimeout(() => hud.msg = '', ms); }
const live = () => tiles.value.filter(x => !x.gone);
function cellAt(r, c) { return live().find(x => x.r === r && x.c === c); }
function empties() { const e = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!cellAt(r, c)) e.push([r, c]); return e; }
function spawn(kind = 'n') {
  const e = empties(); if (!e.length) return false;
  const [r, c] = e[Math.floor(Math.random() * e.length)];
  tiles.value.push({ id: uid++, t: kind === 'phone' ? 0 : Math.random() < .1 ? 2 : 1, r, c, kind, born: true });
  return true;
}
const snap = () => ({ tiles: live().map(({ id, t, r, c, kind }) => ({ id, t, r, c, kind })), moves: hud.moves, nextPhone, best: hud.best, score: hud.score });

function move(dir) {                                  // dir: 'left'|'right'|'up'|'down'
  if (g.ui.phase !== 'play' || done) return;
  const before = snap();
  // убрать «умершие» и флаги прошлого хода
  tiles.value = live().map(x => ({ ...x, pop: false, born: false }));
  const horiz = dir === 'left' || dir === 'right', rev = dir === 'right' || dir === 'down';
  let moved = false;
  for (let i = 0; i < N; i++) {
    const line = tiles.value.filter(x => (horiz ? x.r : x.c) === i).sort((a, b) => (horiz ? a.c - b.c : a.r - b.r));
    if (rev) line.reverse();
    let pos = 0, last = null;
    for (const t of line) {
      if (last && !last.pop && last.kind === 'n' && t.kind === 'n' && last.t === t.t) {
        // слияние: t едет на место last и исчезает
        t.gone = true; if (horiz) t.c = last.c; else t.r = last.r;
        last.t++; last.pop = true; moved = true; hud.best = Math.max(hud.best, last.t); hud.score += 2 ** last.t;
        continue;
      }
      const p = rev ? N - 1 - pos : pos;
      if ((horiz ? t.c : t.r) !== p) moved = true;
      if (horiz) t.c = p; else t.r = p;
      last = t; pos++;
    }
  }
  if (!moved) return;
  undo.push(before); if (undo.length > 3) undo.shift();
  hud.moves++;
  { const m = Math.max(0, ...tiles.value.filter(x => x.pop).map(x => x.t)); m ? sfx('merge', m) : sfx('slide'); }
  spawn();
  if ((g.ui.endless || g.L().phone) && hud.moves >= nextPhone && !live().some(x => x.kind === 'phone')) { spawn('phone'); nextPhone = hud.moves + 12 + Math.floor(Math.random() * 8); }
  tiles.value = [...tiles.value];
  setTimeout(() => { tiles.value = live(); }, 130);
  if (!g.ui.endless && hud.best >= g.L().goal) { win(); return; }
  if (stuck() && g.ui.endless) { done = true; say('Ходов нет — стол завален!'); setTimeout(() => g.over(hud.score), 1200); return; }
  if (stuck()) {
    if (hud.coffee > 0) say('Ходов нет! Выпей кофе — отмени ход', 2200);
    else { say('Ходов нет…'); setTimeout(() => g.fail(), 1200); }
  }
}
function stuck() {
  const L = live(); if (L.length < N * N || L.some(x => x.kind === 'phone')) return false;
  for (const x of L) for (const [dr, dc] of [[0, 1], [1, 0]]) { const y = cellAt(x.r + dr, x.c + dc); if (y && y.t === x.t) return false; }
  return true;
}
function tapTile(x) {
  if (x.kind !== 'phone' || g.ui.phase !== 'play') return;
  x.gone = true; tiles.value = [...tiles.value]; setTimeout(() => { tiles.value = live(); }, 130);
  sfx('msg');
  g.save.msgs = (g.save.msgs || 0) + 1; // пасхалка «На связи»: 7 прочитанных сообщений за всё время
  if (g.save.msgs >= 7 && findEgg('chat')) return say('Пасхалка! 7 сообщений прочитано ♥', 2400);
  say('Нуркен: ' + MSGS[Math.floor(Math.random() * MSGS.length)], 1800);
}
function coffee() {
  if (g.ui.phase !== 'play' || done || !undo.length || hud.coffee <= 0) return;
  const s = undo.pop();
  tiles.value = s.tiles.map(x => ({ ...x })); hud.moves = s.moves; nextPhone = s.nextPhone; hud.best = s.best; hud.score = s.score;
  hud.coffee--; hud.used++; sfx('pour'); say('Глоток кофе — и будто хода не было');
}
function win() {
  done = true;
  const name = TIERS[g.L().goal][0];
  say(`Готово: ${name}!`, 1500);
  const st = hud.used === 0 ? 3 : hud.used === 1 ? 2 : 1;
  winT = setTimeout(() => g.clear(st), 1300);
}

// свайпы и стрелки
let sx = 0, sy = 0, sw = false;
function down(e) { sx = e.clientX; sy = e.clientY; sw = true; }
function up(e) {
  if (!sw) return; sw = false;
  const dx = e.clientX - sx, dy = e.clientY - sy, m = Math.max(Math.abs(dx), Math.abs(dy));
  if (m < 18) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
function key(e) { if (KEYS[e.key]) { e.preventDefault(); move(KEYS[e.key]); } }
onMounted(() => window.addEventListener('keydown', key));
onBeforeUnmount(() => { window.removeEventListener('keydown', key); clearTimeout(winT); clearTimeout(msgT); if (window.__study?.g === g) delete window.__study; });

// ---- фон: ночная комната, стол с лампой, стопки книг ----
let bg = null;
function makeBg() {
  const [c, b] = makeCanvas(W, H), wall = ['#120c2c', '#1a1240', '#22184e', '#2c1e58'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = Math.min(.999, Math.max(0, y / H + (bayer(x, y) - .5) * .15)); b.fillStyle = wall[Math.floor(k * wall.length)]; b.fillRect(x, y, 1, 1); }
  // окно с ночным Стамбулом
  b.fillStyle = '#05030c'; b.fillRect(104, 14, 48, 40); b.fillStyle = '#0d1440'; b.fillRect(106, 16, 44, 36);
  for (let i = 0; i < 30; i++) { b.fillStyle = i % 3 ? '#8a90c8' : '#fff6c8'; b.fillRect(106 + (i * 17) % 44, 16 + (i * 11) % 22, 1, 1); }
  for (let x = 106; x < 150; x += 3) { const h = 4 + ((x * 7) % 9); b.fillStyle = '#1a1446'; b.fillRect(x, 52 - h, 3, h); if (x % 2) { b.fillStyle = '#ffcf7a'; b.fillRect(x + 1, 52 - h + 2, 1, 1); } }
  b.fillStyle = '#3a2a5a'; b.fillRect(127, 16, 2, 36); b.fillRect(106, 33, 44, 2);
  // стол
  b.fillStyle = '#4a2a1e'; b.fillRect(0, 238, W, 6); b.fillStyle = '#2e1a12'; b.fillRect(0, 244, W, 44); b.fillStyle = '#6a3e28'; b.fillRect(0, 238, W, 1);
  // лампа
  b.fillStyle = '#f2c46b'; b.fillRect(132, 214, 16, 8); b.fillStyle = '#c89a40'; b.fillRect(139, 222, 2, 14); b.fillRect(134, 236, 12, 2);
  // стопка книг
  [['#ff6a8a', 0], ['#5ad1c8', 4], ['#b07cff', 8]].forEach(([col, k], i) => { b.fillStyle = col; b.fillRect(106 + i, 234 - k, 20, 4); b.fillStyle = '#fff6e8'; b.fillRect(107 + i, 235 - k, 18, 1); });
  // кружка
  b.fillStyle = '#fff6e8'; b.fillRect(90, 230, 7, 8); b.fillRect(97, 232, 2, 3); b.fillStyle = '#6a3a1e'; b.fillRect(91, 231, 5, 1);
  bg = c;
}
function draw(ctx, t) {
  if (!bg) makeBg();
  ctx.drawImage(bg, 0, 0);
  glow(ctx, 140, 224, 40, '#ffd98a', .22 + .03 * Math.sin(t * 3));
  // пар над кружкой
  for (let i = 0; i < 3; i++) { const y = 226 - ((t * 8 + i * 5) % 14); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(92 + Math.round(Math.sin(t * 2 + i) * 1.5) + i, Math.round(y), 1, 2); }
  // подложка поля
  ctx.fillStyle = '#05030c'; ctx.fillRect(BX - 3, BY - 3, CELL * N + GAP * (N - 1) + 6, CELL * N + GAP * (N - 1) + 6);
  ctx.fillStyle = '#2a2058'; ctx.fillRect(BX - 2, BY - 2, CELL * N + GAP * (N - 1) + 4, CELL * N + GAP * (N - 1) + 4);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { ctx.fillStyle = '#1a1440'; ctx.fillRect(Math.round(BX + c * (CELL + GAP)), Math.round(BY + r * (CELL + GAP)), CELL, CELL); }
  // Рома за столом (со спины — учится)
  drawHero(ctx, 'roma', 'up', 1, 30, 262, 1);
}
const pos = (x) => ({ left: `calc(var(--p) * ${BX + x.c * (CELL + GAP)})`, top: `calc(var(--p) * ${BY + x.r * (CELL + GAP)})` });
const tierStyle = (x) => x.kind === 'phone' ? {} : { background: TIERS[x.t][1], color: TIERS[x.t][2] };
</script>

<template>
  <div class="stage game" @pointerdown="down" @pointerup="up" @pointercancel="sw = false">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <template v-if="g.ui.endless"><span>очки <b class="sc">{{ hud.score }}</b></span><span class="mv">рекорд {{ Math.max(g.save.best || 0, hud.score) }}</span></template>
      <template v-else>
        <span>цель: <b :style="{ color: TIERS[g.L().goal][1] }">{{ TIERS[g.L().goal][0] }}</b></span>
        <span class="mv">ходы {{ hud.moves }}</span>
      </template>
    </div>
    <div class="chain" v-if="g.ui.phase === 'play'">
      <i v-for="k in (g.ui.endless ? Math.min(TIERS.length - 1, Math.max(9, hud.best + 1)) : g.L().goal)" :key="k" :style="{ background: TIERS[k][1], opacity: k <= hud.best ? 1 : .25 }"></i>
    </div>
    <template v-if="g.ui.phase === 'play' || done">
      <div v-for="x in tiles" :key="x.id" class="tile" :class="{ phone: x.kind === 'phone', pop: x.pop, born: x.born, gone: x.gone }"
        :style="{ ...pos(x), ...tierStyle(x) }" @pointerdown.stop="tapTile(x)" @pointerup.stop>
        <template v-if="x.kind === 'phone'"><PixIcon n="heart" /><small>Нуркен</small></template>
        <template v-else><span>{{ TIERS[x.t][0] }}</span><em>{{ x.t }}</em></template>
      </div>
    </template>
    <button v-if="g.ui.phase === 'play' && !g.ui.endless" class="cof" :disabled="!hud.coffee" @pointerdown.stop @pointerup.stop @click="coffee">кофе · отмена хода ×{{ hud.coffee }}</button>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" @pointerdown.stop @pointerup.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" title="Сессия" date="22 декабря" endless-text="Без цели — склеивай, пока есть место. Чем крупнее тема, тем больше очков. Кофе тут нет, а после экзамена есть диплом и дальше…" three="без единой чашки кофе (без отмен)"
      :clear-text="`${TIERS[g.L().goal][0][0].toUpperCase() + TIERS[g.L().goal][0].slice(1)} готов${g.L().goal === 5 ? 'а' : ''}! Умничка ♥`"
      fail-text="Стол завален листочками… Начнём заново?"
      done-text="Все темы выучены — экзамен твой! Дверка 22 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 6); left: calc(var(--p) * 8); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 4); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.mv { margin-left: auto; color: #a9b0d6; }
.sc { color: #ffd24a; }
.chain { position: absolute; top: calc(var(--p) * 16); left: calc(var(--p) * 8); display: flex; gap: calc(var(--p) * 1.5); pointer-events: none; }
.chain i { width: calc(var(--p) * 6); height: calc(var(--p) * 3); box-shadow: 0 0 0 calc(var(--p) * .5) #05030c; }
.tile {
  position: absolute; width: calc(var(--p) * 33); height: calc(var(--p) * 33); display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-size: calc(var(--p) * 3.2); box-shadow: inset 0 calc(var(--p) * -1.5) 0 rgba(0, 0, 0, .18), 0 0 0 calc(var(--p) * .6) #05030c;
  transition: left .11s linear, top .11s linear; z-index: 1; pointer-events: none;
}
.tile span { line-height: 1.2; }
.tile em { font-style: normal; font-size: .8em; opacity: .55; margin-top: calc(var(--p) * 1.5); }
.tile.gone { z-index: 0; }
.tile.pop { animation: pop .18s ease-out .08s; z-index: 2; }
.tile.born { animation: born .16s ease-out .1s both; }
.tile.phone { background: #2a2450; color: #ff8ab8; pointer-events: auto; cursor: pointer; animation: buzz 1.2s infinite; }
.tile.phone small { font-size: .85em; margin-top: calc(var(--p) * 1.5); color: #fff6e8; }
@keyframes pop { 50% { transform: scale(1.15); } }
@keyframes born { from { transform: scale(0); } }
@keyframes buzz { 0%, 80%, 100% { transform: rotate(0); } 84% { transform: rotate(-6deg); } 88% { transform: rotate(6deg); } 92% { transform: rotate(-4deg); } }
.cof { position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 214); font: inherit; font-size: calc(var(--p) * 3.4); color: #fff6e8; background: #4a2a1e; border: calc(var(--p) * .6) solid #c89a40; padding: calc(var(--p) * 1.6) calc(var(--p) * 3); }
.cof:disabled { opacity: .4; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 86%; text-align: center; top: calc(var(--p) * 50); font-size: calc(var(--p) * 3.8); padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 3; line-height: 1.5; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
