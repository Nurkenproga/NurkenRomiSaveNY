<script setup>
// День 3 · «Мемори». Карточки рубашкой вверх; тап открывает карточку, надо найти две одинаковые фотки.
// Нашла пару — фото увеличивается на секунду с подписью (src/data/memory.js). Звёзды — за мало ходов, проиграть нельзя.
// 4 уровня: 3×4 → 4×4 → 4×5 → «Быстрая память» (все карточки показываются на 3 секунды в начале).
import { ref, reactive, computed, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { px, bayer, makeSnow, drawSnow } from '../pixel/util.js';
import { MEMORY } from '../data/memory.js';
import { store } from '../store.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288;
const IMGS = import.meta.glob('../assets/memory/cards/*.jpg', { eager: true, import: 'default' });
const src = name => Object.entries(IMGS).find(([k]) => k.endsWith('/' + name))?.[1];
const PHOTOS = MEMORY.map(m => ({ ...m, url: src(m.img) })).filter(m => m.url);

const LEVELS = [
  { name: 'Разминка', text: 'Тапни по карточке — она перевернётся. Найди две одинаковые фотки! Чем меньше ходов, тем больше звёзд.', cols: 3, rows: 4 },
  { name: 'Наши места', text: 'Карточек больше. Запоминай, где что лежит.', cols: 4, rows: 4 },
  { name: 'Все наши фотки', text: 'Все наши фото сразу. Ты справишься ♥', cols: 4, rows: 5 },
  { name: 'Быстрая память', text: 'В начале все карточки откроются на 3 секунды — запоминай! Потом перевернутся.', cols: 4, rows: 5, peek: 3 }
];

const cards = ref([]);
const hud = reactive({ moves: 0, found: 0, pairs: 0, peek: 0 });
const big = ref(null); // открытая пара крупно
let open = [], lock = false, timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function reset() {
  timers.forEach(clearTimeout); timers = [];
  const lv = g.L(), n = lv.cols * lv.rows / 2;
  const pick = shuffle([...PHOTOS]).slice(0, n);
  cards.value = shuffle(pick.flatMap((p, i) => [0, 1].map(k => ({ id: i * 2 + k, pair: i, p, up: false, done: false }))));
  open = []; lock = false; big.value = null;
  hud.moves = 0; hud.found = 0; hud.pairs = n; hud.peek = 0;
  if (lv.peek) {
    lock = true; hud.peek = lv.peek;
    later(() => cards.value.forEach(c => (c.up = true)), 250);
    later(() => { cards.value.forEach(c => (c.up = false)); lock = false; hud.peek = 0; }, 250 + lv.peek * 1000);
  }
}
const g = useLevels(3, LEVELS, { reset });
if (store.dev) window.__memory = { g, cards, hud, tap };

function stars() {
  const r = hud.moves / hud.pairs;
  return r <= 1.5 ? 3 : r <= 2.1 ? 2 : 1;
}
function tap(c) {
  if (g.ui.phase !== 'play' || lock || c.up || c.done || big.value) return;
  c.up = true; open.push(c);
  if (open.length < 2) return;
  hud.moves++;
  const [a, b] = open; open = [];
  if (a.pair === b.pair) {
    a.done = b.done = true; hud.found++;
    lock = true;
    later(() => { big.value = a.p; }, 350);
    later(() => { big.value = null; lock = false; if (hud.found === hud.pairs) later(() => g.clear(stars()), 350); }, a.p.caption ? 2300 : 1500);
  } else {
    lock = true;
    later(() => { a.up = b.up = false; lock = false; }, 800);
  }
}
function closeBig() { /* тап по крупному фото — просто ждём таймер */ }

// сетка в «пикселях сцены»
const layout = computed(() => {
  const lv = g.L(), gap = 3;
  const s = Math.floor(Math.min((150 - gap * (lv.cols - 1)) / lv.cols, (222 - gap * (lv.rows - 1)) / lv.rows));
  return { cols: lv.cols, s, gap, w: s * lv.cols + gap * (lv.cols - 1), h: s * lv.rows + gap * (lv.rows - 1) };
});

// фон: тёплая тёмная комната, снег
let bg = null;
const snow = makeSnow(26, W, H, 9);
function draw(ctx, t, dt) {
  if (!bg) {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    const b = bg.getContext('2d'), cols = ['#1a0f2e', '#22123a', '#2c1544', '#36184a'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot((x - 81) / 90, (y - 150) / 160), k = Math.min(.999, Math.max(0, 1 - d + (bayer(x, y) - .5) * .15));
      b.fillStyle = cols[Math.floor(k * cols.length)]; b.fillRect(x, y, 1, 1);
    }
    for (let y = 6; y < H; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < W; x += 14) { b.fillStyle = '#3a1f52'; b.fillRect(x, y, 1, 1); }
  }
  ctx.drawImage(bg, 0, 0);
  drawSnow(ctx, snow, dt, W, H, 0.45);
}
onBeforeUnmount(() => { timers.forEach(clearTimeout); if (window.__memory) delete window.__memory; });
</script>

<template>
  <div class="stage game">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="lv">{{ g.ui.level + 1 }}/{{ LEVELS.length }}</span>
      <span class="pairs"><PixIcon n="heart" /> {{ hud.found }}/{{ hud.pairs }}</span>
      <span class="mv">ходы {{ hud.moves }}</span>
    </div>
    <div v-if="g.ui.phase === 'play' && hud.peek" class="peek">запоминай…</div>

    <div v-if="g.ui.phase === 'play'" class="board"
      :style="{ gridTemplateColumns: `repeat(${layout.cols}, calc(var(--p) * ${layout.s}))`, gap: `calc(var(--p) * ${layout.gap})`, width: `calc(var(--p) * ${layout.w})`, marginLeft: `calc(var(--p) * ${-layout.w / 2})`, top: `calc(var(--p) * ${Math.max(24, 150 - layout.h / 2)})` }">
      <div v-for="c in cards" :key="c.id" class="mcard" :class="{ up: c.up || c.done, done: c.done }" :style="{ height: `calc(var(--p) * ${layout.s})` }" @click="tap(c)">
        <div class="in">
          <div class="back"><PixIcon n="heart" /></div>
          <div class="face"><img :src="c.p.url" alt="" draggable="false" /></div>
        </div>
      </div>
    </div>

    <Transition name="pop">
      <div v-if="big" class="big" @click="closeBig">
        <img :src="big.url" alt="" />
        <div v-if="big.caption" class="cap"><PixText :t="big.caption" /></div>
      </div>
    </Transition>

    <button class="x" @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="почти без промахов" title="Мемори" date="22 декабря"
      :clear-text="`Все пары найдены за ${hud.moves} ходов!`"
      done-text="Все наши фотки собраны. Дверка 22 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; gap: calc(var(--p) * 5); font-size: calc(var(--p) * 4); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.lv { color: #a9b0d6; } .pairs { color: #ffb0c8; } .mv { margin-left: auto; color: #dcd6ff; }
.peek { position: absolute; top: calc(var(--p) * 16); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 3.6); color: #f2c46b; animation: blink 0.6s steps(2) infinite; }
@keyframes blink { 50% { opacity: .3; } }
.board { position: absolute; left: 50%; top: calc(var(--p) * 30); display: grid; }
.mcard { perspective: calc(var(--p) * 120); cursor: pointer; }
.in { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .35s steps(5); }
.mcard.up .in { transform: rotateY(180deg); }
.back, .face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.back {
  display: grid; place-items: center; font-size: calc(var(--p) * 7); color: #f2c46b;
  background: repeating-linear-gradient(45deg, #7a1430 0 calc(var(--p) * 2), #8a1a3a calc(var(--p) * 2) calc(var(--p) * 4));
  border: calc(var(--p) * .8) solid #f2c46b; box-shadow: inset 0 0 0 calc(var(--p) * .8) #3a0614, 0 calc(var(--p) * .8) 0 #05030c;
}
.face { transform: rotateY(180deg); border: calc(var(--p) * .8) solid #fff0d0; box-shadow: 0 calc(var(--p) * .8) 0 #05030c; background: #fff0d0; overflow: hidden; }
.face img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mcard.done .face { border-color: #f2c46b; box-shadow: 0 0 calc(var(--p) * 3) rgba(242, 196, 107, .7), 0 calc(var(--p) * .8) 0 #05030c; }
.big {
  position: absolute; left: 12%; right: 12%; top: 22%; z-index: 4; background: #fff6e6; padding: calc(var(--p) * 3) calc(var(--p) * 3) calc(var(--p) * 4);
  box-shadow: 0 0 0 calc(var(--p) * .8) #05030c, 0 0 calc(var(--p) * 14) rgba(242, 196, 107, .5); transform: rotate(-2deg);
}
.big img { width: 100%; display: block; aspect-ratio: 1; object-fit: cover; }
.cap { font-size: calc(var(--p) * 3.6); color: #3a2430; text-align: center; margin-top: calc(var(--p) * 3); line-height: 1.5; }
.pop-enter-active, .pop-leave-active { transition: transform .25s steps(4), opacity .25s; }
.pop-enter-from, .pop-leave-to { transform: scale(.4) rotate(-8deg); opacity: 0; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
