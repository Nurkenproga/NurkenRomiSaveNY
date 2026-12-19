<script setup>
// Адвент-календарь: 22 дверки + финальная. Открываются в 08:00 по Стамбулу.
// Дверки — HTML поверх пиксельного фона; размеры в «пикселях сцены» (--p), чтобы всё сидело на одной сетке.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import OrnamentIcon from '../components/OrnamentIcon.vue';
import MedalIcon from '../components/MedalIcon.vue';
import { createCalendarBg, CAL_W, CAL_H, GRID } from '../scenes/calendar.js';
import { DAYS, FINAL_DATE, unlockTime, nowMs, isUnlocked } from '../data/days.js';
import { store } from '../store.js';

const emit = defineEmits(['back', 'play', 'final']);
// админ (Нуркен): в ?dev открыты все дверки. С &now=… — как у Ромы в эту дату.
const ADMIN = store.dev && !new URLSearchParams(location.search).has('now');
const bg = createCalendarBg();
const draw = (ctx, t, dt) => bg.draw(ctx, t, dt);

// раскладка вразнобой, как у настоящих адвент-календарей; 'M' — медальон, 12 (31.12) — широкая
const LAYOUT = [7, 1, 15, 10, 19, 'M', 4, 13, 2, 12, 21, 16, 8, 22, 5, 11, 18, 3, 20, 6, 14, 9, 17];
const VELVET = ['emerald', 'burgundy', 'midnight'];

const now = ref(nowMs());
let timer = 0;
onMounted(() => { timer = setInterval(() => (now.value = nowMs()), 1000); });
onBeforeUnmount(() => clearInterval(timer));

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const label = d => { const [, m, dd] = d.split('-').map(Number); return { day: dd, mon: MONTHS[m - 1] }; };

const cells = computed(() => LAYOUT.map((k, i) => {
  if (k === 'M') return { kind: 'medal', key: 'M' };
  const d = DAYS[k - 1];
  const open = ADMIN || now.value >= unlockTime(d.date);
  return {
    kind: 'door', key: k, d, ...label(d.date), wide: k === 12,
    velvet: VELVET[i % 3], done: store.done.has(k), open,
    today: open && !store.done.has(k)
  };
}));

const finalOpen = computed(() => ADMIN || now.value >= unlockTime(FINAL_DATE));
const next = computed(() => [...DAYS.map(d => d.date), FINAL_DATE].map(unlockTime).find(t => t > now.value));
const countdown = computed(() => {
  if (!next.value) return '';
  let s = Math.max(0, Math.floor((next.value - now.value) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return (d ? d + 'д ' : '') + `${hh}:${mm}:${ss}`;
});
const firstLocked = computed(() => now.value < unlockTime(DAYS[0].date));

const opening = ref(0), shake = ref(0), toast = ref('');
let toastT = 0;
function say(msg) { toast.value = msg; clearTimeout(toastT); toastT = setTimeout(() => (toast.value = ''), 2400); }

function tap(c) {
  if (c.kind !== 'door') return say('Р ♥ Н · 2027');
  if (!c.open) {
    shake.value = c.key; setTimeout(() => (shake.value = 0), 400);
    return say(`Дверка ${c.day} ${c.mon} откроется в 08:00 ✦`);
  }
  if (c.done) return emit('play', c.key); // можно переиграть / перечитать записку
  opening.value = c.key;
  setTimeout(() => { opening.value = 0; emit('play', c.key); }, 750);
}
function tapFinal() {
  if (!finalOpen.value) return say('Последняя дверка — 11 января. Я жду тебя ♥');
  emit('final');
}

const gridStyle = {
  left: `${GRID.x / CAL_W * 100}%`, top: `${GRID.y / CAL_H * 100}%`,
  width: `${GRID.w / CAL_W * 100}%`, height: `${GRID.h / CAL_H * 100}%`
};
</script>

<template>
  <div class="stage cal">
    <PixelStage :width="CAL_W" :height="CAL_H" :draw="draw" />

    <button class="back-btn" @click="emit('back')"><PixIcon n="left" /> к ёлке</button>
    <div class="title">Адвент-календарь</div>
    <div class="sub">
      <template v-if="ADMIN">админ: все дверки открыты</template>
      <template v-else-if="firstLocked">первая дверка через <b>{{ countdown }}</b></template>
      <template v-else-if="next">следующая через <b>{{ countdown }}</b></template>
      <template v-else>все дверки открыты <PixIcon n="heart" /></template>
    </div>

    <div class="grid" :style="gridStyle">
      <template v-for="c in cells" :key="c.key">
        <div v-if="c.kind === 'medal'" class="medal" @click="tap(c)">
          <MedalIcon class="coin" />
        </div>
        <div v-else class="door-wrap" :class="{ wide: c.wide }" @click="tap(c)">
          <!-- ниша за дверкой -->
          <div class="niche">
            <OrnamentIcon v-if="c.done || opening === c.key" :type="c.d.ornament.type" :color="c.d.ornament.color" class="ico" />
          </div>
          <!-- сама дверка -->
          <div class="door" :class="{ locked: !c.open, today: c.today, done: c.done, opening: opening === c.key, shake: shake === c.key }">
            <div class="face" :class="c.velvet">
              <div class="num">{{ c.day }}</div>
              <div class="mon">{{ c.mon }}</div>
              <div v-if="!c.open" class="lock"></div>
              <div v-if="c.today" class="spark s1"><PixIcon n="spark" /></div>
              <div v-if="c.today" class="spark s2"><PixIcon n="spark" /></div>
              <div class="sheen"></div>
            </div>
            <div class="back" :class="c.velvet"></div>
          </div>
        </div>
      </template>
      <div class="door-wrap final" @click="tapFinal">
        <div class="niche"><div class="home"><PixIcon n="heart" /></div></div>
        <div class="door" :class="{ locked: !finalOpen, today: finalOpen && !store.final, done: store.final }">
          <div class="face burgundy">
            <div class="fin">11 янв · <b>домой</b></div>
            <div class="seal"><PixIcon n="seal" /></div>
            <div class="sheen"></div>
          </div>
          <div class="back burgundy"></div>
        </div>
      </div>
    </div>

    <Transition name="fade"><div v-if="toast" class="toast"><PixText :t="toast" /></div></Transition>
  </div>
</template>

<style scoped>
.cal { container-type: inline-size; --p: calc(100cqw / 162); --gold: #f2c46b; --gold-d: #8a5a1c; --gold-l: #fff0b0; }
.back-btn {
  position: absolute; left: 0; right: 0; margin: auto; width: max-content; bottom: calc(var(--p) * 2.5); font: inherit; font-size: calc(var(--p) * 3.6);
  color: var(--gold); background: none; border: none; padding: calc(var(--p) * 2); cursor: pointer; text-shadow: 0 var(--p) 0 #05030c;
}
.title {
  position: absolute; top: calc(var(--p) * 17.5); left: 0; right: 0; text-align: center; letter-spacing: calc(var(--p) * .4);
  font-size: calc(var(--p) * 5.6); color: var(--gold-l); text-transform: uppercase;
  text-shadow: 0 var(--p) 0 #8a5a1c, 0 calc(var(--p) * 2) 0 #3a0a14;
}
.sub { position: absolute; top: calc(var(--p) * 38); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 3.6); color: #cfc2ff; text-shadow: 0 var(--p) 0 #05030c; }
.sub b { color: var(--gold); font-weight: normal; }

.grid {
  position: absolute; display: grid; grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(6, 1fr) 0.92fr; gap: calc(var(--p) * 3);
}
.door-wrap { position: relative; perspective: calc(var(--p) * 60); cursor: pointer; }
.door-wrap.wide { grid-column: span 2; }
.door-wrap.final { grid-column: 1 / -1; }

/* ниша: тёплое золото с игрушкой */
.niche {
  position: absolute; inset: 0; background: radial-gradient(circle at 50% 45%, #ffe7a8 0%, #d79a3c 45%, #6a3e12 100%);
  box-shadow: inset 0 0 0 var(--p) #3a220a, inset 0 0 0 calc(var(--p) * 2) #8a5a1c; display: grid; place-items: center;
}
.niche .ico { width: 60%; height: 80%; }
.home { color: #e0384f; font-size: calc(var(--p) * 9); text-shadow: 0 var(--p) 0 #6a0f1e; }

/* дверка: петля слева, лицевая сторона и изнанка */
.door { position: absolute; inset: 0; transform-origin: left center; transition: transform .7s steps(7); transform-style: preserve-3d; }
.face, .back { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.back { transform: rotateY(180deg); filter: brightness(.55);
  box-shadow: inset 0 0 0 var(--p) #05030c, inset 0 0 0 calc(var(--p) * 2) var(--gold-d), inset 0 0 0 calc(var(--p) * 3) #3a220a; }
/* бархат + золотая фольга */
.face {
  display: grid; place-content: center; text-align: center; overflow: hidden;
  box-shadow:
    inset 0 0 0 var(--p) #05030c,
    inset 0 0 0 calc(var(--p) * 2) var(--gold-d),
    inset var(--p) var(--p) 0 calc(var(--p) * 2) var(--gold),
    inset 0 0 0 calc(var(--p) * 3) #3a220a,
    0 var(--p) 0 #05030c;
}
.face::before { /* внутренняя тонкая рамка-вставка */
  content: ''; position: absolute; inset: calc(var(--p) * 5); border: var(--p) solid rgba(242, 196, 107, .45);
}
.emerald  { background: linear-gradient(160deg, #1f6a4a, #0f3b2e 60%, #082a20); }
.burgundy { background: linear-gradient(160deg, #8a1f36, #5a1024 60%, #3a0816); }
.midnight { background: linear-gradient(160deg, #2c3478, #1a1f4a 60%, #0f1230); }

.num {
  font-size: calc(var(--p) * 9); line-height: 1; color: var(--gold-l);
  text-shadow: 0 var(--p) 0 var(--gold), 0 calc(var(--p) * 2) 0 var(--gold-d), 0 calc(var(--p) * 3) 0 #05030c;
}
.wide .num { font-size: calc(var(--p) * 12); }
.mon { margin-top: calc(var(--p) * 2.5); font-size: calc(var(--p) * 2.8); color: var(--gold); text-transform: uppercase; letter-spacing: calc(var(--p) * .6); }

/* закрытые — темнее, с замочком */
.door.locked .face { filter: saturate(.75) brightness(.72); }
.lock {
  position: absolute; right: calc(var(--p) * 3); bottom: calc(var(--p) * 3); width: calc(var(--p) * 4); height: calc(var(--p) * 3);
  background: var(--gold); box-shadow: 0 0 0 calc(var(--p) * .5) #3a220a;
}
.lock::before { content: ''; position: absolute; left: calc(var(--p) * .8); top: calc(var(--p) * -2.2); width: calc(var(--p) * 2.4); height: calc(var(--p) * 2.2);
  border: calc(var(--p) * .7) solid var(--gold); border-bottom: none; box-sizing: border-box; }

/* сегодняшняя — светится */
.door.today { z-index: 1; }
.door.today .face { animation: pulse 1.6s steps(4) infinite; }
@keyframes pulse {
  0%, 100% { box-shadow: inset 0 0 0 var(--p) #05030c, inset 0 0 0 calc(var(--p) * 2) var(--gold), inset 0 0 0 calc(var(--p) * 3) var(--gold-l), 0 0 calc(var(--p) * 3) var(--gold); }
  50% { box-shadow: inset 0 0 0 var(--p) #05030c, inset 0 0 0 calc(var(--p) * 2) var(--gold), inset 0 0 0 calc(var(--p) * 3) var(--gold-l), 0 0 calc(var(--p) * 8) var(--gold); }
}
.spark { position: absolute; color: var(--gold-l); font-size: calc(var(--p) * 4); animation: tw 1.2s steps(3) infinite; }
.s1 { left: calc(var(--p) * 3); top: calc(var(--p) * 2); }
.s2 { right: calc(var(--p) * 3); bottom: calc(var(--p) * 2); animation-delay: .6s; }
@keyframes tw { 0%, 100% { opacity: 0; transform: scale(.5); } 50% { opacity: 1; transform: scale(1); } }

/* открытые — створка распахнута */
.door.done, .door.opening { transform: rotateY(-78deg); }
.door.shake { animation: shake .4s steps(6); }
@keyframes shake { 0%, 100% { translate: 0; } 25% { translate: calc(var(--p) * -1.5); } 75% { translate: calc(var(--p) * 1.5); } }

/* блик фольги пробегает по дверкам */
.sheen {
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(115deg, transparent 40%, rgba(255, 240, 176, .28) 48%, rgba(255, 255, 255, .5) 50%, transparent 58%);
  background-size: 300% 100%; animation: sheen 6s steps(24) infinite;
}
.door-wrap:nth-child(3n) .sheen { animation-delay: 1.5s; }
.door-wrap:nth-child(3n+1) .sheen { animation-delay: 3s; }
@keyframes sheen { 0% { background-position: 150% 0; } 40%, 100% { background-position: -50% 0; } }

/* медальон с монограммой */
.medal { display: grid; place-items: center; cursor: pointer; }
.coin { width: 118%; height: 118%; margin: -9% 0 0; }

/* финальная дверка */
.fin { font-size: calc(var(--p) * 5); color: var(--gold-l); text-shadow: 0 var(--p) 0 var(--gold-d), 0 calc(var(--p) * 2) 0 #05030c; text-transform: uppercase; }
.fin b { color: #ffd0d8; font-weight: normal; }
.seal {
  position: absolute; right: calc(var(--p) * 7); top: 50%; translate: 0 -50%; font-size: calc(var(--p) * 13); line-height: 0;
  filter: drop-shadow(0 var(--p) 0 #2a0208);
}
.final .door.done { transform: rotateY(-70deg); }

.toast {
  position: absolute; bottom: calc(var(--p) * 4); left: 6%; right: 6%; text-align: center; font-size: calc(var(--p) * 3.4); line-height: 1.6;
  background: rgba(8, 6, 22, .92); padding: calc(var(--p) * 3); border: var(--p) solid var(--gold); color: var(--gold-l); z-index: 5;
}
</style>
