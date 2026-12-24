<script setup>
// Главный экран: комната, ёлка, окно с Алматы. Счётчик до встречи и кнопка календаря.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import { createRoom, ROOM_W, ROOM_H } from '../scenes/room.js';
import { store } from '../store.js';
import { sfx } from '../audio/sfx.js';
import { DAYS, FINAL_DATE, unlockTime, nowMs } from '../data/days.js';
import { Pixel } from '../pixel/sprites.js';
import Wardrobe from '../components/Wardrobe.vue';
import SoundPanel from '../components/SoundPanel.vue';
import Rewards from '../components/Rewards.vue';
import StarsRow from '../components/StarsRow.vue';
import { MILESTONES, totalStars, couponOpen } from '../data/rewards.js';
import { GAMES } from '../games/index.js';
import { findEgg } from '../data/eggs.js';
import { hoursAway } from '../data/visits.js';
import { almatyHours } from '../scenes/almaty.js';
import { MORNINGS, MUMBLES, QUIET, WAKE, TOSLEEP, SHUT, OPENED, FIRST, NIGHT, HUGS, DANCE, LOOKS, missed, longMissed, hello } from '../data/mornings.js';

const emit = defineEmits(['intro', 'calendar']);
const room = createRoom();
const blink = { nurken: 0, roma: 0 }, nextBlink = { nurken: 2, roma: 3 };

// часы на стене и вид из окна — время Алматы; в 11:11 по телефону Ромы часы тоже показывают 11:11
const clock = { h: 0, m: 0, sky: 0 };
function tick() {
  const ms = nowMs(), d = new Date(ms); clock.sky = almatyHours(ms); clock.h = Math.floor(clock.sky); clock.m = Math.floor(ms / 60000) % 60;
  if (d.getHours() === 11 && d.getMinutes() === 11) clock.h = clock.m = 11;
}
const isNight = () => clock.sky >= 2 && clock.sky < 7; // Алматы спит
tick();
function draw(ctx, t, dt) {
  for (const k in blink) {
    nextBlink[k] -= dt;
    if (nextBlink[k] <= 0) { blink[k] = 0.13; nextBlink[k] = 2 + Math.random() * 3.5; }
    if (blink[k] > 0) blink[k] -= dt;
  }
  tick();
  room.draw(ctx, {
    clock,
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
const sound = ref(false);
const toast = ref('');
let toastT = 0;
function say(s, ms = 2400) { toast.value = s; clearTimeout(toastT); toastT = setTimeout(() => toast.value = '', ms); }
onBeforeUnmount(() => clearTimeout(toastT));
// --- Нуркен говорит облачком ---
const bub = ref(null);
let bubT = 0;
function speak(text, ms = 1600 + text.length * 70) {
  if (!mode) room.hold(ms / 1000);
  bub.value = { text, x: room.nurX / ROOM_W * 100, low: room.posed && (mode === 'sit' || mode === 'sleep') };
  clearTimeout(bubT); bubT = setTimeout(() => bub.value = null, ms);
}
// --- тихие пасхалки по времени: 11:11, сон ночью (2:00–7:00 по Алматы, пока закрыта шторка), «ничего не делать» ---
let mode = '', idle = 0, wished = false, sat = 0, leave = 0, wake = null, asked = false, dreams = [];
const later = []; const wait = (ms, f) => later.push(setTimeout(f, ms));
function setMode(m) { mode = m; room.setMode(m); }
const busy = () => wardrobe.value || rewards.value || sound.value || devOpen.value || document.hidden;
// пока Рома в комнате, просим телефон не гасить экран (не дольше 3 минут без касаний); не дали — Нуркен приходит раньше
async function keepAwake() {
  if (wake || asked || !navigator.wakeLock) return; asked = true;
  try { const w = await navigator.wakeLock.request('screen'); if (gone) return w.release(); wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); } catch {} finally { asked = false; }
}
function letSleep() { wake?.release().catch(() => {}); wake = null; }
function second() {
  if (busy()) { idle = 0; return; }
  const { h, m } = clock;
  if (h === 11 && m === 11 && !wished) {
    wished = true; if (mode) setMode(''); setMode('wish');
    say('11:11. Тсс… Нуркен загадывает желание', 5000);
    wait(6500, () => { room.love(room.nurX, 168, 3); sfx('star', 6); say(findEgg('eleven') ? 'Пасхалка! Загадал. Не скажу что. Ладно, скажу: тебя рядом ♥' : 'Загадал то же самое ♥', 4500); });
    wait(12000, () => { if (mode === 'wish') setMode(''); });
    return;
  }
  if (['wish', 'hug', 'dance'].includes(mode)) { idle = 0; return; }
  if (shut && isNight()) { if (mode !== 'sleep') setMode('sleep'); return; }
  if (mode === 'sleep') setMode('');
  idle++;
  if (idle > 180) letSleep();
  if (!mode && idle >= (wake ? 60 : 25)) { setMode('sit'); sat = 0; }
  if (mode === 'sit') {
    if (room.posed && ++sat === 1) speak(QUIET[0], 4000);
    if (sat === 7) speak(QUIET[1], 5000);
    if (sat === 14 && findEgg('quiet')) say('Пасхалка! Помолчали вдвоём ♥', 4000);
    if (leave && --leave === 0) setMode('');
  }
}
// шторка: ночью, когда Рома заходит, она закрыта и Нуркен спит; открыла — проснулся, закрыла — уснул. Днём закрывай сколько хочешь — не спит
let shut = false; const nth = {}, line = (k, a) => a[(nth[k] = (nth[k] ?? -1) + 1) % a.length];
function curtain() {
  shut = !shut; room.curtain(shut); sfx('whoosh');
  const n = isNight();
  if (shut && n) { if (mode) setMode(''); speak(line('z', TOSLEEP), 1600); wait(1700, () => { if (shut && isNight()) setMode('sleep'); }); return; }
  if (mode === 'sleep') { setMode(''); speak(line('w', WAKE), 3200); wait(3600, greet); return; }
  if (mode !== 'wish') speak(shut ? line('s', SHUT) : line('o', OPENED), 2600);
}
// обнять Рому (если её не было в комнате — она подходит к ёлке); через раз, если играет музыка, — танец
let hugs = 0;
function together(kind = hugs % 2 && store.music ? 'dance' : 'hug') {
  if (mode === 'hug' || mode === 'dance' || mode === 'sleep') return;
  hugs++; if (!store.final) store.romaHere = true;
  const id = hugs, ms = kind === 'dance' ? 13000 : 7500; setMode(kind); sfx('star', 5);
  wait(1500, () => { if (mode !== kind) return; findEgg('hug') ? say('Пасхалка! Обнимашки ♥', 3000) : speak(kind === 'dance' ? line('d', DANCE) : line('h', HUGS), 2600); });
  wait(ms, () => { if (mode === kind && id === hugs) setMode(''); });
}
// встреча: соскучился (не было 5+ часов; больше суток — обнимает), «ты уже проснулась» утром, потом фраза дня — один раз за день
const dayKey = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
function nightLine() { // '' — не ночь или этой ночью уже говорил
  const d = new Date(nowMs()), h = d.getHours(), key = dayKey(new Date(nowMs() - 6 * 3600000));
  if ((h >= 5 && h < 23) || store.night.key === key) return '';
  const n = store.night.n; store.night = { key, n: n + 1 }; return NIGHT[n % NIGHT.length];
}
function greet() {
  const d = new Date(nowMs()), key = dayKey(d);
  if (mode || gone) return;
  const first = store.hello !== key && d.getHours() >= 5, hr = d.getHours(), away = hoursAway(), days = Math.round(away / 24);
  const before = away >= 30 ? longMissed(days) : nightLine() || (first && hr >= 5 && hr < 12 ? FIRST[d.getDate() % FIRST.length] : away >= 5 ? missed(Math.round(away))[Math.floor(Math.random() * 4)] : '');
  if (first) store.hello = key; // новый день начинается в 5 утра, ночь утреннюю встречу не съедает
  if (before) { sfx('msg'); speak(before, Math.max(3200, 1800 + before.length * 60)); }
  if (away >= 30) wait(2600, () => { if (!mode) together('hug'); });
  if (first && MORNINGS[key]) wait(before ? (away >= 30 ? 10600 : Math.max(3500, 2100 + before.length * 60)) : 0, () => { if (mode) return; sfx('msg'); speak(before ? MORNINGS[key] : `${hello(hr)}, Ром${hr < 5 ? '?' : '!'} ${MORNINGS[key]}`, 9000); });
}
const back = () => { if (!document.hidden) wait(900, greet); }; // вернулась из другого приложения
function touched() { idle = 0; keepAwake(); if (mode === 'sit') { if (!room.posed) setMode(''); else if (!leave) leave = 8; } else leave = 0; }
let gone = false, secT = 0;
if (store.dev) window.__room = { room, together, greet, idle: n => { idle = n; }, wake: () => !!wake };
onMounted(() => {
  secT = setInterval(second, 1000); window.addEventListener('pointerdown', touched); document.addEventListener('visibilitychange', back); keepAwake();
  // первая встреча за день — фраза дня
  if (isNight()) { shut = true; setMode('sleep'); room.curtain(true, true); wait(2200, () => { const s = mode === 'sleep' && nightLine(); if (s) speak(s, 6000); }); }
  wait(1300, greet);
});
onBeforeUnmount(() => { gone = true; clearInterval(secT); clearTimeout(bubT); later.forEach(clearTimeout); window.removeEventListener('pointerdown', touched); document.removeEventListener('visibilitychange', back); letSleep(); });
// --- пасхалки комнаты: тапы по сцене (src/data/eggs.js) ---
const POKES = ['Ой!', 'Щекотно!', 'Ну Ром…', 'Я вообще-то занят. Скучаю по тебе', 'Ещё раз — и обниму', 'Всё, иду обнимать!'];
let pets = 0, pokes = 0, pair = { who: '', at: 0 };
function tapRoom(e) {
  const r = e.currentTarget.getBoundingClientRect();
  const hit = room.tap((e.clientX - r.left) / r.width * ROOM_W, (e.clientY - r.top) / r.height * ROOM_H);
  if (hit) sfx({ cat: 'meow', nurken: 'pop', roma: 'star', moon: 'whoosh', curtain: 'whoosh', sleep: 'tick', sit: 'pop', hug: 'star', dance: 'star' }[hit] || 'click');
  if (hit === 'cat') { pets++; pets >= 5 && findEgg('purr') ? say('Пасхалка! Мурчалка: котик теперь твой ♥', 3000) : say(pets % 2 ? 'Мур…' : 'Мррр-мяу!', 1200); }
  if (hit === 'nurken' || hit === 'roma') { // тапнула на обоих подряд — обнимаются
    const now = performance.now(), both = pair.who && pair.who !== hit && now - pair.at < 2500; pair = both ? { who: '', at: 0 } : { who: hit, at: now };
    if (both) return together();
  }
  if (hit === 'nurken') { pokes++; if (pokes % 6 === 0) wait(1500, () => { if (!mode) together('hug'); }); pokes >= 7 && findEgg('poke') ? say('Пасхалка! Нуркен сдаётся: его бомбер — в «нарядах»', 3400) : speak(POKES[(pokes - 1) % POKES.length], 1900); }
  if (hit === 'sit') speak('Сиди-сиди. Я никуда не тороплюсь.', 3000);
  if (hit === 'sleep') { // каждый раз новое, пока не кончатся
    if (!dreams.length) dreams = [...MUMBLES].sort(() => Math.random() - .5);
    speak(dreams.pop(), 3600); if (findEgg('sleepy')) say('Пасхалка! Он говорит во сне', 3000);
  }
  if (hit === 'roma') say('Это ты. Красивая ♥', 1600);
  if (hit === 'moon') findEgg('wish') ? say('Пасхалка! Звезда упала — загадай желание ✦', 3200) : say('Загадай ещё одно ✦', 1600);
  if (hit === 'curtain') curtain();
  if (hit === 'clock') { const d = new Date(nowMs()); say(d.getTimezoneOffset() === -300 ? 'Теперь у нас одно время ♥' : `Это время Алматы. У тебя сейчас ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, 2600); }
  if (hit === 'lamp-day') say('Днём звёзд не видно. Загляни, когда стемнеет', 2200);
  if (hit === 'lamp-shut') say('За шторкой неба не видно', 1800);
  if (hit === 'lamp-off') findEgg('lamp') ? say('Пасхалка! Видишь сердце на небе?', 3200) : say('Наше созвездие ♥', 1600);
}
// переоделись в гардеробе — Нуркен заметит
let wore = {};
function openWardrobe() { wore = { ...store.look }; wardrobe.value = true; }
function closeWardrobe() {
  wardrobe.value = false; if (mode) return;
  for (const w of ['roma', 'nurken']) if ((store.look[w] || 'walk') !== (wore[w] || 'walk') && LOOKS[w][store.look[w]]) return speak(LOOKS[w][store.look[w]], 3600);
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
    <Transition name="fade"><div v-if="bub" class="bub" :class="{ low: bub.low }" :style="{ '--tail': bub.x + '%' }"><span><PixText :t="bub.text" /></span><i></i></div></Transition>
    <div class="hud-bottom">
      <button class="btn gold" @click="emit('calendar')"><PixIcon n="spark" /> Календарь</button>
    </div>
    <div class="hud-side">
      <button class="side" :class="{ fresh }" @click="rewards = true"><span class="ic gold"><StarsRow :n="1" :of="1" /></span>{{ stars }}</button>
      <button v-if="!store.final" class="side" :class="{ on: store.romaHere }" @click="store.romaHere = !store.romaHere">
        <span class="ic"><PixIcon n="heart" /></span>{{ store.romaHere ? 'вместе' : 'к ёлке' }}
      </button>
      <button class="side" @click="openWardrobe"><span class="ic"><PixIcon n="dress" /></span>наряды</button>
      <button class="side" :class="{ off: !store.music && !store.sfx }" @click="sound = true"><span class="ic"><PixIcon :n="store.music ? 'note' : store.sfx ? 'bell' : 'mute'" /></span>{{ store.music || store.sfx ? 'звук' : 'тихо' }}</button>
    </div>
    <Wardrobe v-if="wardrobe" @close="closeWardrobe" />
    <SoundPanel v-if="sound" @close="sound = false" />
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
/* облачко Нуркена: хвостик — над его головой (--tail — где он стоит) */
.bub { pointer-events: none; position: absolute; bottom: 42%; left: 0; right: 0; padding: 0 5%; font-size: clamp(7px, 2.2vmin, 11px); line-height: 1.7; color: #2a1a3a; z-index: 2; }
.bub.low { bottom: 36%; }
.bub span { display: block; width: fit-content; max-width: 82%; min-width: 34%; text-align: left; background: #fff6ea; padding: .8em 1em; border: 2px solid #1a0f2a; box-shadow: 0 0 0 2px #f2c46b; }
.bub i { position: absolute; left: calc(var(--tail) - 4px); top: calc(100% + 2px); width: 8px; height: 6px; background: #fff6ea; border: 2px solid #1a0f2a; border-top: 0; margin-top: -2px; }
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
