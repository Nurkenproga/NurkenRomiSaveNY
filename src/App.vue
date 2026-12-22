<script setup>
import { ref, shallowRef } from 'vue';
import { store } from './store.js';
import IntroScreen from './screens/IntroScreen.vue';
import ComicScreen from './screens/ComicScreen.vue';
import RoomScreen from './screens/RoomScreen.vue';
import FacesScreen from './screens/FacesScreen.vue';
import CalendarScreen from './screens/CalendarScreen.vue';
import BoxScreen from './screens/BoxScreen.vue';
import { GAMES } from './games/index.js';
import { setLook } from './pixel/walker.js';
import { OUTFITS, outfitOpen } from './data/outfits.js';

// надеть сохранённый наряд, если он открыт
for (const who of ['roma', 'nurken']) { const o = OUTFITS[who].find(x => x.id === store.look[who]); if (outfitOpen(o)) setLook(who, o.id); }


// заставка показывается всегда; комикс — только в первый раз
const jump = new URLSearchParams(location.search).get('screen'); // ?dev&screen=room|comic — для теста
const screen = ref(store.dev && jump ? jump : 'intro');
function start() { screen.value = store.introSeen && !store.dev ? 'room' : 'comic'; }
function comicDone() { store.introSeen = true; screen.value = 'room'; }
// дверка → игра → коробочка с запиской → игрушка на ёлке
const day = ref(0), game = shallowRef(null);
function play(n) {
  day.value = n;
  if (GAMES[n]) { game.value = GAMES[n]; screen.value = 'game'; }
  else screen.value = 'box'; // игры ещё нет — сразу коробочка с запиской и игрушкой
}
// ?dev&screen=game&day=1 — сразу в игру дня (или &screen=box&day=1 — в коробочку)
if (store.dev && (jump === 'game' || jump === 'box')) { const n = +new URLSearchParams(location.search).get('day') || 1; day.value = n; if (jump === 'game') game.value = GAMES[n]; }
function boxDone() { store.done = new Set([...store.done, day.value]); screen.value = 'room'; }
</script>

<template>
  <Transition name="fade" mode="out-in">
    <IntroScreen v-if="screen === 'intro'" @start="start" />
    <ComicScreen v-else-if="screen === 'comic'" @done="comicDone" />
    <FacesScreen v-else-if="screen === 'faces'" />
    <component :is="game" v-else-if="screen === 'game'" :key="'g' + day" @win="screen = 'box'" @exit="screen = 'calendar'" />
    <BoxScreen v-else-if="screen === 'box'" :day="day" @done="boxDone" />
    <CalendarScreen v-else-if="screen === 'calendar'" @back="screen = 'room'" @play="play" @final="store.final = true; screen = 'room'" />
    <RoomScreen v-else @intro="screen = 'intro'" @calendar="screen = 'calendar'" />
  </Transition>
</template>
