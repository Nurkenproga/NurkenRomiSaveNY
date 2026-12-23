<script setup>
// Главный экран: комната, ёлка, окно с Алматы. Счётчик до встречи и кнопка календаря.
import { ref, computed, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import { createRoom, ROOM_W, ROOM_H } from '../scenes/room.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { DAYS, FINAL_DATE, unlockTime, nowMs } from '../data/days.js';
import { Pixel } from '../pixel/sprites.js';
import Wardrobe from '../components/Wardrobe.vue';
import { setMusic } from '../audio/music.js';
import Rewards from '../components/Rewards.vue';
import StarsRow from '../components/StarsRow.vue';
import { MILESTONES, totalStars, couponOpen } from '../data/rewards.js';
import { GAMES } from '../games/index.js';
import { findEgg } from '../data/eggs.js';

const emit = defineEmits(['intro', 'calendar']);
const room = createRoom();
const blink = { nurken: 0, roma: 0 }, nextBlink = { nurken: 2, roma: 3 };

function draw(ctx, t, dt) {
  for (const k in blink) {
    nextBlink[k] -= dt;
    if (nextBlink[k] <= 0) { blink[k] = 0.13; nextBlink[k] = 2 + Math.random() * 3.5; }
    if (blink[k] > 0) blink[k] -= dt;
  }
  room.draw(ctx, {
    done: store.done, final: store.final, outfit: store.outfit, romaHere: store.romaHere,
    blink: { nurken: blink.nurken > 0, roma: blink.roma > 0 },
    bob: Math.floor(t * 1.3) % 2 === 1
  }, t, dt);
}

const daysLeft = computed(() => {
  const ms = unlockTime(FINAL_DATE) - nowMs();
  return Math.max(0, Math.ceil(ms / 86400000));
});
const plural = n => (n % 10 === 1 && n % 100 !== 11) ? 'день' : ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) ? 'дня' : 'дней';

// --- тестовый режим (?dev) ---
const level = ref(store.done.size);
function setLevel(v) {
  level.value = +v;
  store.done = new Set(DAYS.slice(0, level.value).map(d => d.n));
}
function nextOutfit(name) {
  const list = Pixel.outfits(name), i = list.findIndex(o => o.id === store.outfit[name]);
  store.outfit = { ...store.outfit, [name]: list[(i + 1) % list.length].id };
}
// кнопка по кругу: музыка (и звуки) → только звуки → тихо
function nextSound() {
  if (store.music) { setMusic(false); store.sfx = true; }
  else if (store.sfx) store.sfx = false;
  else { store.sfx = true; setMusic(true); }
}
const toast = ref('');
let toastT = 0;
function say(s, ms = 2400) { toast.value = s; clearTimeout(toastT); toastT = setTimeout(() => toast.value = '', ms); }
onBeforeUnmount(() => clearTimeout(toastT));
// --- пасхалки комнаты: тапы по сцене (src/data/eggs.js) ---
const POKES = ['Нуркен: Ой!', 'Нуркен: Щекотно!', 'Нуркен: Ну Ром…', 'Нуркен: Я вообще-то занят. Скучаю по тебе', 'Нуркен: Ещё раз — и обниму', 'Нуркен: Всё, иду обнимать!'];
let pets = 0, pokes = 0;
function tapRoom(e) {
  const r = e.currentTarget.getBoundingClientRect();
  const hit = room.tap((e.clientX - r.left) / r.width * ROOM_W, (e.clientY - r.top) / r.height * ROOM_H);
  if (hit) sfx({ cat: 'meow', nurken: 'pop', roma: 'star', moon: 'whoosh' }[hit] || 'click');
  if (hit === 'cat') { pets++; pets >= 5 && findEgg('purr') ? say('Пасхалка! Мурчалка: котик теперь твой ♥', 3000) : say(pets % 2 ? 'Мур…' : 'Мррр-мяу!', 1200); }
  if (hit === 'nurken') { pokes++; pokes >= 7 && findEgg('poke') ? say('Пасхалка! Нуркен сдаётся: его бомбер — в «нарядах»', 3400) : say(POKES[(pokes - 1) % POKES.length], 1600); }
  if (hit === 'roma') say('Это ты. Красивая ♥', 1600);
  if (hit === 'moon') findEgg('wish') ? say('Пасхалка! Звезда упала — загадай желание ✦', 3200) : say('Загадай ещё одно ✦', 1600);
  if (hit === 'lamp-off') findEgg('lamp') ? say('Пасхалка! Видишь сердце на небе?', 3200) : say('Наше созвездие ♥', 1600);
}
const devOpen = ref(false);
const wardrobe = ref(false);
const rewards = ref(false);
const stars = computed(totalStars);
// есть открытая награда, которую Рома ещё не видела
const fresh = computed(() => MILESTONES.some(m => stars.value >= m.stars && !store.seen.includes(m.id))
  || (couponOpen(Object.keys(GAMES).map(Number)) && !store.seen.includes('coupon')));
</script>

<template>
  <div class="stage">
    <PixelStage :width="ROOM_W" :height="ROOM_H" :draw="draw" @pointerdown="tapRoom" />
    <div class="hud-top">
      <div class="counter" v-if="!store.final">
        <span class="big">{{ daysLeft }}</span> {{ plural(daysLeft) }} до встречи
      </div>
      <div class="counter" v-else>Ты дома <PixIcon n="heart" /></div>
      <div class="ornaments">ёлка: {{ store.done.size }}/22</div>
    </div>
    <div class="hud-bottom">
      <button class="btn gold" @click="emit('calendar')"><PixIcon n="spark" /> Календарь</button>
    </div>
    <div class="hud-side">
      <button class="side" :class="{ fresh }" @click="rewards = true"><span class="ic gold"><StarsRow :n="1" :of="1" /></span>{{ stars }}</button>
      <button v-if="!store.final" class="side" :class="{ on: store.romaHere }" @click="store.romaHere = !store.romaHere">
        <span class="ic"><PixIcon n="heart" /></span>{{ store.romaHere ? 'вместе' : 'к ёлке' }}
      </button>
      <button class="side" @click="wardrobe = true"><span class="ic"><PixIcon n="dress" /></span>наряды</button>
      <button class="side" :class="{ off: !store.music && !store.sfx }" @click="nextSound"><span class="ic"><PixIcon :n="store.music ? 'note' : store.sfx ? 'bell' : 'mute'" /></span>{{ store.music ? 'музыка' : store.sfx ? 'звуки' : 'тихо' }}</button>
    </div>
    <Wardrobe v-if="wardrobe" @close="wardrobe = false" />
    <Rewards v-if="rewards" @close="rewards = false" />
    <Transition name="fade"><div v-if="toast" class="toast"><PixText :t="toast" /></div></Transition>

    <button v-if="store.dev && !devOpen" class="dev-toggle" @click="devOpen = true">⚙ тест</button>
    <div v-if="store.dev && devOpen" class="dev">
      <div class="row between">ТЕСТ · день {{ level }}/22 <button @click="devOpen = false"><PixIcon n="close" /></button></div>
      <input type="range" min="0" max="22" :value="level" @input="setLevel($event.target.value)">
      <label><input type="checkbox" v-model="store.final"> финал 11.01</label>
      <div class="row">
        <button @click="nextOutfit('nurken')">Н: наряд</button>
        <button @click="nextOutfit('roma')">Р: наряд</button>
        <button @click="emit('intro')">заставка</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hud-top { position: absolute; top: 2.5%; left: 4%; right: 0; display: flex; flex-direction: column; align-items: flex-start; gap: .6em; pointer-events: none; }
.counter {
  font-size: clamp(8px, 2.5vmin, 13px); background: rgba(8, 8, 26, .78); padding: .7em 1em;
  border: 2px solid #f2c46b; box-shadow: 0 0 0 2px #05060f; text-shadow: 0 2px 0 #05060f;
}
.counter .big { color: #ffd86b; font-size: 1.5em; }
.ornaments { font-size: clamp(7px, 2vmin, 10px); color: #cfe0ff; text-shadow: 0 2px 0 #05060f; }
.hud-side { position: absolute; right: 3%; top: 2.5%; display: flex; flex-direction: column; gap: .5em; }
.side {
  font: inherit; font-size: clamp(6px, 1.8vmin, 9px); display: flex; flex-direction: column; align-items: center; gap: .35em;
  padding: .55em .5em; min-width: 5.6em; background: rgba(14, 10, 34, .85); color: #efe6ff; border: 2px solid #4a3a80; box-shadow: 0 0 0 2px #05060f; cursor: pointer;
}
.side .ic { font-size: 1.8em; line-height: 1; color: #ff8ab8; }
.side .ic.gold { font-size: 1.5em; }
.side.fresh { border-color: #ff8ab8; position: relative; }
.side.fresh::after { content: ''; position: absolute; top: -.35em; right: -.35em; width: .8em; height: .8em; background: #ff4a8a; box-shadow: 0 0 0 2px #05060f; animation: blink 1s steps(2) infinite; }
@keyframes blink { 50% { opacity: .3; } }
.side.off .ic { color: #6a5f90; }
.side.on { border-color: #ff8ab8; color: #ffc2da; }
.hud-bottom { position: absolute; bottom: 3%; left: 0; right: 0; display: flex; justify-content: center; }
.toast { pointer-events: none; position: absolute; bottom: 13%; left: 8%; right: 8%; text-align: center; font-size: clamp(7px, 2.2vmin, 11px); background: rgba(8,8,26,.9); padding: 1em; border: 2px solid #cfe0ff; line-height: 1.6; }
.dev {
  position: absolute; left: 3%; right: 3%; bottom: 12%; background: rgba(0, 0, 0, .78); border: 2px dashed #5cff9b;
  padding: .8em; font-size: 8px; color: #5cff9b; display: flex; flex-direction: column; gap: .7em;
}
.dev input[type=range] { width: 100%; }
.dev .row { display: flex; gap: .5em; flex-wrap: wrap; align-items: center; }
.dev .between { justify-content: space-between; }
.dev-toggle { position: absolute; left: 3%; bottom: 3.4%; font: inherit; font-size: 7px; padding: .7em; background: rgba(0,0,0,.7); color: #5cff9b; border: 1px dashed #5cff9b; }
.dev button { font: inherit; font-size: 7px; padding: .6em; background: #10301e; color: #5cff9b; border: 1px solid #5cff9b; }
</style>
