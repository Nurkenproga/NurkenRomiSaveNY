<script setup>
// День 5 · «Пятнашки». Ваше фото разрезано на плитки, одной не хватает. Тап по плитке рядом с пустым местом — она сдвигается
// (тап по плитке в том же ряду/столбце сдвигает сразу несколько). Собери картинку.
// Перемешивание — случайными ходами от собранной, поэтому всегда решаемо. Звёзды — за ходы относительно перемешивания.
import { ref, reactive, computed, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeSnow, drawSnow } from '../pixel/util.js';
import { store } from '../store.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288;
const IMGS = import.meta.glob('../assets/puzzle/*.jpg', { eager: true, import: 'default' });
const img = n => Object.entries(IMGS).find(([k]) => k.endsWith('/' + n))?.[1];
const SKIP_AFTER = 40; // сек — потом появляется «собрать за меня» (1 ★)

const LEVELS = [
  { name: 'С пионами', text: 'Тапни по плитке рядом с пустым местом — она сдвинется. Собери фото!', n: 3, mix: 16, img: 'r1.jpg' },
  { name: 'С пёсиком', text: 'Можно тапнуть по плитке подальше в том же ряду — сдвинутся сразу несколько.', n: 3, mix: 24, img: 'r2.jpg' },
  { name: 'В красном', text: 'Застряла? Через 40 секунд появится кнопка «собрать за меня».', n: 3, mix: 32, img: 'r3.jpg' },
  { name: 'Стамбул', text: 'Теперь 4×4. Совет: сначала верхний ряд, потом левый столбец.', n: 4, mix: 40, img: 'r4.jpg' },
  { name: 'Самая красивая', text: 'Последняя! «Глазок» покажет всю картинку ♥', n: 4, mix: 56, img: 'r5.jpg' }
];

const tiles = ref([]);          // tiles[pos] = номер плитки (n*n-1 — пустая)
const hud = reactive({ moves: 0, peek: false, won: false, skip: false, skipped: false });
let N = 3, par = 0, timer = 0, skipT = 0;

function reset() {
  clearTimeout(timer); clearTimeout(skipT);
  const lv = g.L(); N = lv.n;
  const t = [...Array(N * N).keys()];
  let empty = N * N - 1, prev = -1;
  // случайная прогулка пустой клетки без шага назад
  for (let i = 0; i < lv.mix; i++) {
    const r = Math.floor(empty / N), c = empty % N;
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => a * N + b).filter(p => p !== prev);
    const p = nb[Math.floor(Math.random() * nb.length)];
    [t[empty], t[p]] = [t[p], t[empty]]; prev = empty; empty = p;
  }
  if (t.every((v, i) => v === i)) return reset();
  tiles.value = t; par = lv.mix; Object.assign(hud, { moves: 0, peek: false, won: false, skip: false, skipped: false });
  skipT = setTimeout(() => { hud.skip = true; }, SKIP_AFTER * 1000);
}
const g = useLevels(5, LEVELS, { reset });
if (store.dev) window.__puzzle = { g, tiles, hud, tap, skip, solve: () => { tiles.value = [...Array(N * N).keys()]; check(); } };

function tap(pos) {
  if (g.ui.phase !== 'play' || hud.won) return;
  const t = tiles.value, e = t.indexOf(N * N - 1);
  const [r, c] = [Math.floor(pos / N), pos % N], [er, ec] = [Math.floor(e / N), e % N];
  if (r !== er && c !== ec) return;
  const step = r === er ? (c < ec ? -1 : 1) : (r < er ? -N : N);
  let cur = e;
  while (cur !== pos) { const nx = cur + step; [t[cur], t[nx]] = [t[nx], t[cur]]; cur = nx; hud.moves++; }
  tiles.value = [...t];
  check();
}
function skip() {
  if (hud.won) return;
  hud.skipped = true; tiles.value = [...Array(N * N).keys()]; check();
}
function check() {
  if (!tiles.value.every((v, i) => v === i)) return;
  hud.won = true; clearTimeout(skipT);
  const st = hud.skipped ? 1 : hud.moves <= par * 1.3 ? 3 : hud.moves <= par * 2.5 ? 2 : 1;
  timer = setTimeout(() => g.clear(st), 1400);
}

const pic = computed(() => img(g.L().img));
// позиция плитки в сетке (в %) и смещение фона под её номер
const cell = 100;
function tileStyle(v, pos) {
  const r = Math.floor(pos / N), c = pos % N, sr = Math.floor(v / N), sc = v % N;
  return {
    width: `${100 / N}%`, height: `${100 / N}%`,
    transform: `translate(${c * cell}%, ${r * cell}%)`,
    backgroundImage: `url(${pic.value})`,
    backgroundSize: `${N * 100}% ${N * 100}%`,
    backgroundPosition: `${N > 1 ? (sc / (N - 1)) * 100 : 0}% ${N > 1 ? (sr / (N - 1)) * 100 : 0}%`
  };
}
// порядок для v-for стабилен по номеру плитки — тогда transition плавно двигает плитки
const ordered = computed(() => tiles.value.map((v, pos) => ({ v, pos })).filter(x => x.v !== N * N - 1 || hud.won).sort((a, b) => a.v - b.v));

let bg = null;
const snow = makeSnow(24, W, H, 11);
function draw(ctx, t, dt) {
  if (!bg) {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    const b = bg.getContext('2d'), cols = ['#0e0a24', '#16102e', '#1e1438', '#281a44'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot((x - 81) / 100, (y - 140) / 150), k = Math.min(.999, Math.max(0, 1 - d + (bayer(x, y) - .5) * .15));
      b.fillStyle = cols[Math.floor(k * cols.length)]; b.fillRect(x, y, 1, 1);
    }
  }
  ctx.drawImage(bg, 0, 0);
  drawSnow(ctx, snow, dt, W, H, 0.4);
}
onBeforeUnmount(() => { clearTimeout(timer); clearTimeout(skipT); if (window.__puzzle) delete window.__puzzle; });
</script>

<template>
  <div class="stage game">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="lv">{{ g.ui.level + 1 }}/{{ LEVELS.length }}</span>
      <span class="mv">ходы {{ hud.moves }}</span>
    </div>

    <div v-if="g.ui.phase === 'play'" class="frame" :class="{ won: hud.won }">
      <div class="board">
        <div v-for="x in ordered" :key="x.v" class="tile" :style="tileStyle(x.v, x.pos)" @click="tap(x.pos)"></div>
        <img v-if="hud.peek" :src="pic" class="peekimg" alt="" />
      </div>
    </div>
    <button v-if="g.ui.phase === 'play' && !hud.won" class="eye"
      @pointerdown="hud.peek = true" @pointerup="hud.peek = false" @pointerleave="hud.peek = false" @pointercancel="hud.peek = false">
      глазок <small>(держи)</small>
    </button>
    <button v-if="g.ui.phase === 'play' && hud.skip && !hud.won" class="eye skip" @click="skip">собрать за меня <small>(1 звезда)</small></button>

    <button class="x" @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="мало ходов и без кнопки «собрать за меня»" title="Пятнашки" date="24 декабря"
      :clear-text="hud.skipped ? 'Собрали вместе ♥' : `Собрано за ${hud.moves} ходов!`"
      done-text="Все картинки собраны. Дверка 24 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.lv { color: #a9b0d6; } .mv { margin-left: auto; color: #dcd6ff; }
.frame {
  position: absolute; left: calc(var(--p) * 9); right: calc(var(--p) * 9); top: calc(var(--p) * 60); aspect-ratio: 1;
  padding: calc(var(--p) * 2); background: #8a5a1c; box-shadow: 0 0 0 calc(var(--p) * .8) #05030c, inset 0 0 0 calc(var(--p) * .8) #f2c46b;
}
.board { position: relative; width: 100%; height: 100%; background: #0a0618; overflow: hidden; }
.tile {
  position: absolute; left: 0; top: 0; box-sizing: border-box; border: calc(var(--p) * .4) solid rgba(10, 6, 24, .9);
  transition: transform .14s ease-out; cursor: pointer; background-repeat: no-repeat;
}
.won .tile { border-color: transparent; transition: transform .14s, border-color .6s; }
.won { box-shadow: 0 0 0 calc(var(--p) * .8) #05030c, inset 0 0 0 calc(var(--p) * .8) #f2c46b, 0 0 calc(var(--p) * 12) rgba(242, 196, 107, .7); }
.peekimg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .92; pointer-events: none; }
.eye {
  position: absolute; left: 0; right: 0; margin: auto; width: max-content; top: calc(var(--p) * 222); font: inherit; font-size: calc(var(--p) * 3.6);
  padding: calc(var(--p) * 2.4) calc(var(--p) * 4); background: #1e1440; color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; cursor: pointer;
}
.skip { top: calc(var(--p) * 236); color: #a9b0d6; border-color: #2e2656; }
.eye small { color: #8a7ab8; font-size: .8em; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
