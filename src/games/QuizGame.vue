<script setup>
// День 7 · «Насколько ты знаешь нас». 3 раунда по 5 вопросов (src/data/quiz.js), на вопрос 20 секунд.
// Подсказки на раунд: «50/50» (убирает два неверных) и «спросить Нуркена» (он говорит подсказку).
// Раунд пройден, если верно 3 из 5. Звёзды: 5/5 — 3, 4/5 — 2, 3/5 — 1.
import { reactive, computed, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import LevelShell from './shared/LevelShell.vue';
import { useLevels } from './shared/useLevels.js';
import { bayer, makeSnow, drawSnow, makeCanvas } from '../pixel/util.js';
import { drawHero } from '../pixel/walker.js';
import { QUIZ } from '../data/quiz.js';
import { store } from '../store.js';

const emit = defineEmits(['win', 'exit']);
const W = 162, H = 288, TIME = 20;
const LEVELS = [
  { name: 'Раунд 1', text: 'Отвечай на вопросы о нас! На каждый — 20 секунд. Нужно 3 верных из 5.' },
  { name: 'Раунд 2', text: 'Застряла? «50/50» убирает два неверных ответа, а Нуркен может подсказать. По разу на раунд.' },
  { name: 'Раунд 3', text: 'Финальный раунд! Покажи, как хорошо ты нас знаешь ♥' }
];

const st = reactive({ qi: 0, right: 0, opts: [], picked: -1, hidden: [], left: TIME, used50: false, usedN: false, say: '', lock: false });
let nextT = 0;
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const round = () => QUIZ[g.ui.level] || [];
const Q = computed(() => round()[st.qi]);

function ask() {
  const q = Q.value; if (!q) return;
  st.opts = shuffle(q.a.map((text, i) => ({ text, ok: i === 0 })));
  st.picked = -1; st.hidden = []; st.left = TIME; st.say = ''; st.lock = false;
}
function reset() {
  clearTimeout(nextT);
  Object.assign(st, { qi: 0, right: 0, used50: false, usedN: false });
  ask();
}
const g = useLevels(7, LEVELS, { reset });
if (store.dev) window.__quiz = { g, st, pick, fifty, nurken };

function pick(i) {
  if (g.ui.phase !== 'play' || st.lock || st.hidden.includes(i)) return;
  st.lock = true; st.picked = i;
  if (i >= 0 && st.opts[i].ok) st.right++;
  nextT = setTimeout(advance, 1300);
}
function advance() {
  if (g.ui.phase !== 'play') return;
  if (st.qi + 1 < round().length) { st.qi++; ask(); return; }
  const n = round().length, r = st.right;
  if (r >= n - 2) g.clear(r === n ? (st.used50 || st.usedN ? 2 : 3) : r === n - 1 ? 2 : 1); else g.fail();
}
function fifty() {
  if (st.used50 || st.lock) return;
  st.used50 = true;
  st.hidden = shuffle(st.opts.map((o, i) => (o.ok ? -1 : i)).filter(i => i >= 0)).slice(0, Math.min(2, st.opts.length - 2));
}
function nurken() {
  if (st.usedN || st.lock) return;
  st.usedN = true; st.say = Q.value.hint || 'Ты точно знаешь ответ ♥';
}

// ---- сцена: студия «викторины» с огоньками, Рома и Нуркен внизу ----
let bg = null;
const snow = makeSnow(20, W, H, 5);
function draw(ctx, t, dt) {
  if (g.ui.phase === 'play' && !st.lock) { st.left = Math.max(0, st.left - dt); if (st.left <= 0) pick(-1); }
  if (!bg) {
    const [c, b] = makeCanvas(W, H), cols = ['#0c0820', '#140e30', '#1e1440', '#2a1a4e'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = Math.min(.999, Math.max(0, y / H * .95 + (bayer(x, y) - .5) * .18));
      b.fillStyle = cols[Math.floor(k * cols.length)]; b.fillRect(x, y, 1, 1);
    }
    b.fillStyle = '#3a2652'; b.fillRect(0, 250, W, 2); b.fillStyle = '#1a1030'; b.fillRect(0, 252, W, H - 252);
    bg = c;
  }
  ctx.drawImage(bg, 0, 0);
  drawSnow(ctx, snow, dt, W, H, .35);
  // гирлянда-рамка сверху
  for (let x = 4; x < W; x += 8) {
    const on = (Math.floor(t * 3) + x / 8) % 3 < 2;
    ctx.fillStyle = on ? ['#ff6a8a', '#f2c46b', '#5cd6ff', '#5cff9b'][(x / 8) % 4] : '#3a2f58';
    ctx.fillRect(x, 16 + (x % 16 ? 1 : 0), 2, 2);
  }
  const wrong = st.lock && (st.picked < 0 || !st.opts[st.picked]?.ok), good = st.lock && !wrong;
  drawHero(ctx, 'roma', 'down', good ? Math.floor(t * 8) % 3 : 1, 52, 278 - (good ? Math.abs(Math.sin(t * 10)) * 3 : 0), 1);
  drawHero(ctx, 'nurken', st.say ? 'left' : 'down', 1, 112, 278, 1);
}
onBeforeUnmount(() => { clearTimeout(nextT); if (window.__quiz?.g === g) delete window.__quiz; });
</script>

<template>
  <div class="stage game">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <div class="hud" v-if="g.ui.phase === 'play'">
      <span class="lv">раунд {{ g.ui.level + 1 }}/3 · вопрос {{ st.qi + 1 }}/{{ round().length }}</span>
      <span class="ok"><PixIcon n="check" /> {{ st.right }}</span>
    </div>

    <template v-if="g.ui.phase === 'play' && Q">
      <div class="timer"><i :style="{ width: (st.left / TIME * 100) + '%' }" :class="{ low: st.left < 6 }"></i></div>
      <div class="q">{{ Q.q }}</div>
      <div class="opts">
        <button v-for="(o, i) in st.opts" :key="g.ui.level + '-' + st.qi + '-' + i" class="opt"
          :class="{ gone: st.hidden.includes(i), ok: st.lock && o.ok, bad: st.lock && st.picked === i && !o.ok }"
          @click="pick(i)"><PixText :t="o.text" /></button>
      </div>
      <div v-if="st.lock && st.picked < 0" class="late">Время вышло!</div>
      <div class="life">
        <button class="lf" :disabled="st.used50 || st.lock" @click="fifty">50/50</button>
        <button class="lf" :disabled="st.usedN || st.lock" @click="nurken">спросить Нуркена</button>
      </div>
      <Transition name="fade"><div v-if="st.say" class="bubble"><PixText :t="st.say" /></div></Transition>
    </template>

    <button class="x" @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" three="все ответы верные и без подсказок" title="Насколько ты знаешь нас" date="26 декабря"
      :clear-text="`Верно ${st.right} из ${round().length}!`"
      :fail-text="`Верно ${st.right} из ${round().length}. Нужно хотя бы 3 — попробуем ещё?`"
      done-text="Ты знаешь нас лучше всех ♥ Дверка 26 декабря пройдена."
      @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
.hud { position: absolute; top: calc(var(--p) * 5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; font-size: calc(var(--p) * 3.6); pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; }
.lv { color: #a9b0d6; } .ok { margin-left: auto; color: #5cff9b; }
.timer { position: absolute; left: calc(var(--p) * 10); right: calc(var(--p) * 10); top: calc(var(--p) * 24); height: calc(var(--p) * 2.4); background: #05030c; border: calc(var(--p) * .5) solid #4a3a80; }
.timer i { display: block; height: 100%; background: #f2c46b; transition: width .1s linear; }
.timer i.low { background: #ff6a8a; }
.q {
  position: absolute; left: calc(var(--p) * 8); right: calc(var(--p) * 8); top: calc(var(--p) * 32); min-height: calc(var(--p) * 34);
  display: flex; align-items: center; justify-content: center; text-align: center; padding: calc(var(--p) * 4);
  font-size: calc(var(--p) * 4.4); line-height: 1.55; color: #fff6e8; background: rgba(14, 10, 34, .9); border: calc(var(--p) * .7) solid #f2c46b; box-shadow: 0 0 0 calc(var(--p) * .7) #05030c;
}
.opts { position: absolute; left: calc(var(--p) * 12); right: calc(var(--p) * 12); top: calc(var(--p) * 84); display: flex; flex-direction: column; gap: calc(var(--p) * 3); }
.opt {
  font: inherit; font-size: calc(var(--p) * 4); padding: calc(var(--p) * 3.4) calc(var(--p) * 3); color: #efe6ff; text-align: left;
  background: #1e1440; border: calc(var(--p) * .6) solid #4a3a80; box-shadow: 0 0 0 calc(var(--p) * .6) #05030c; cursor: pointer; transition: opacity .3s;
}
.opt.gone { opacity: .15; pointer-events: none; }
.opt.ok { background: #1c4a34; border-color: #5cff9b; color: #d8ffe8; }
.opt.bad { background: #4a1428; border-color: #ff6a8a; color: #ffd0da; }
.late { position: absolute; left: 0; right: 0; top: calc(var(--p) * 168); text-align: center; font-size: calc(var(--p) * 4); color: #ff8ab0; }
.life { position: absolute; left: calc(var(--p) * 12); right: calc(var(--p) * 12); top: calc(var(--p) * 176); display: flex; gap: calc(var(--p) * 3); }
.lf { flex: 1; font: inherit; font-size: calc(var(--p) * 3.2); padding: calc(var(--p) * 2.6) calc(var(--p) * 1); background: #2a1a4e; color: #f2c46b; border: calc(var(--p) * .6) solid #6a4ab0; cursor: pointer; }
.lf:disabled { opacity: .35; }
.bubble {
  position: absolute; left: calc(var(--p) * 40); right: calc(var(--p) * 6); top: calc(var(--p) * 200); padding: calc(var(--p) * 3);
  font-size: calc(var(--p) * 3.6); line-height: 1.5; color: #1a1030; background: #fff6e8; border: calc(var(--p) * .6) solid #05030c;
}
.bubble::after { content: ''; position: absolute; right: calc(var(--p) * 44); bottom: calc(var(--p) * -3); border: calc(var(--p) * 2.5) solid transparent; border-top-color: #fff6e8; border-bottom: 0; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); }
</style>
