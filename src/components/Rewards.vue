<script setup>
// Окно «Награды»: вкладка «пасхалки» (src/data/eggs.js) и вкладка «звёзды» — общий счёт ★, подарки на отметках (src/data/rewards.js) и купон за все игры на ★★★.
import { ref, computed } from 'vue';
import { store } from '../store.js';
import StarsRow from './StarsRow.vue';
import { MILESTONES, COUPON, totalStars, perfectCount, couponOpen } from '../data/rewards.js';
import { GAMES } from '../games/index.js';
import { setLook, hasLook } from '../pixel/walker.js';
import { playSong } from '../audio/music.js';
import { EGGS, EGG_NOTE, hasEgg, eggCount } from '../data/eggs.js';

const emit = defineEmits(['close']);
const gameDays = Object.keys(GAMES).map(Number);
const stars = computed(totalStars);
const coupon = computed(() => couponOpen(gameDays));
const next = computed(() => MILESTONES.find(m => m.stars > stars.value));
const prev = computed(() => [...MILESTONES].reverse().find(m => m.stars <= stars.value)?.stars || 0);
const open = ref('');
const showCoupon = ref(false);
const tab = ref('stars');
const eggs = computed(eggCount);
const did = ref('');

// всё открытое — «увидено» (гасит значок на кнопке в комнате)
store.seen = [...new Set([...store.seen, ...MILESTONES.filter(m => stars.value >= m.stars).map(m => m.id), ...(coupon.value ? ['coupon'] : [])])];

function act(m) {
  did.value = m.id;
  if (m.kind === 'outfit' && hasLook('roma', m.outfit)) { store.look = { ...store.look, roma: m.outfit }; setLook('roma', m.outfit); }
  if (m.kind === 'song') { store.music = true; playSong('auld'); }
}
</script>

<template>
  <div class="wr" @click.self="emit('close')">
    <div class="panel">
      <div class="h">Награды</div>
      <div class="tabs">
        <button :class="{ on: tab === 'stars' }" @click="tab = 'stars'">звёзды {{ stars }}</button>
        <button :class="{ on: tab === 'eggs' }" @click="tab = 'eggs'">пасхалки {{ eggs }}/{{ EGGS.length }}</button>
      </div>
      <template v-if="tab === 'eggs'">
        <p class="dim">Тапни на «???», чтобы увидеть подсказку</p>
        <div class="items">
          <template v-for="e in EGGS" :key="e.id">
            <button class="it" :class="{ locked: !hasEgg(e.id), on: open === e.id }" @click="open = open === e.id ? '' : e.id">
              <span class="t">{{ hasEgg(e.id) ? e.name : '???' }}</span><b><PixIcon :n="hasEgg(e.id) ? 'spark' : 'bulb'" /></b>
            </button>
            <p v-if="open === e.id" :class="hasEgg(e.id) ? 'paper' : 'hint'">{{ hasEgg(e.id) ? e.text : e.hint }}</p>
          </template>
          <div v-if="eggs === EGGS.length" class="paper">
            <p v-for="(l, i) in EGG_NOTE.text.split('\n')" :key="i"><PixText :t="l" /></p>
            <p class="sign">— {{ EGG_NOTE.sign }}</p>
          </div>
          <p v-else class="dim small">Найдёшь все — откроется ещё одна записка</p>
        </div>
      </template>
      <template v-else>
      <div class="total"><StarsRow :n="1" :of="1" /> {{ stars }}</div>
      <div v-if="next" class="bar"><i :style="{ width: ((stars - prev) / (next.stars - prev) * 100) + '%' }"></i></div>
      <p class="dim">{{ next ? `до следующей награды — ${next.stars - stars} зв.` : 'все награды за звёзды собраны!' }}</p>

      <div class="items">
        <template v-for="m in MILESTONES" :key="m.id">
          <button class="it" :class="{ locked: stars < m.stars, on: open === m.id }" @click="stars >= m.stars && (open = open === m.id ? '' : m.id)">
            <span class="need"><StarsRow :n="1" :of="1" />{{ m.stars }}</span>
            <span class="t">{{ stars >= m.stars ? m.title : '???' }}</span>
            <b><PixIcon :n="stars >= m.stars ? 'gift' : 'lock'" /></b>
          </button>
          <div v-if="open === m.id" class="paper">
            <p v-for="(l, i) in m.text.split('\n')" :key="i"><PixText :t="l" /></p>
            <p v-if="m.sign" class="sign">— {{ m.sign }}</p>
            <button v-if="m.kind === 'outfit'" class="btn small" @click="act(m)">{{ did === m.id ? 'надето!' : 'надеть' }}</button>
            <button v-if="m.kind === 'song'" class="btn small" @click="act(m)">{{ did === m.id ? 'играет ♪' : 'включить' }}</button>
          </div>
        </template>

        <button class="it coupon" :class="{ locked: !coupon }" @click="coupon && (showCoupon = true)">
          <span class="need"><StarsRow :n="3" :of="3" /></span>
          <span class="t">{{ coupon ? 'Купон для Нуркена' : 'Главный приз ???' }}</span>
          <b><PixIcon :n="coupon ? 'heart' : 'lock'" /></b>
        </button>
        <p class="dim small">Пройди все игры на 3 звезды на каждом уровне. Идеальных игр: {{ perfectCount() }}/22</p>
      </div>
      </template>
      <button class="btn gold" @click="emit('close')">Готово</button>
    </div>

    <div v-if="showCoupon" class="cwrap" @click.self="showCoupon = false">
      <div class="ticket">
        <div class="ct">{{ COUPON.title }}</div>
        <p v-for="(l, i) in COUPON.lines" :key="i" class="cl"><PixText :t="l" /></p>
        <p class="cs">{{ COUPON.small }}</p>
        <p class="sign">— {{ COUPON.sign }}</p>
        <button class="btn small" @click="showCoupon = false">спрятать</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wr { position: absolute; inset: 0; background: rgba(5, 3, 14, .72); display: grid; place-items: center; z-index: 5; }
.panel {
  width: 86%; max-height: 92%; overflow-y: auto; background: #140e2e; border: 3px solid #f2c46b; box-shadow: 0 0 0 3px #05060f, 0 0 30px rgba(242, 196, 107, .25);
  padding: 1.2em 1em; text-align: center; font-size: clamp(8px, 2.4vmin, 12px); color: #efe6ff;
}
.h { color: #ffd86b; font-size: 1.4em; text-shadow: 0 2px 0 #6e1a26; }
.tabs { display: flex; gap: .5em; margin: .9em 0 .3em; }
.tabs button { flex: 1; font: inherit; font-size: .9em; padding: .8em .3em; background: #1e1440; color: #9a8cc8; border: 2px solid #4a3a80; cursor: pointer; }
.tabs button.on { color: #ffd86b; border-color: #f2c46b; }
.hint { margin: 0; padding: .6em .8em; line-height: 1.7; color: #f2c46b; text-align: left; }
p.paper { margin: 0; }
.total { font-size: 2.2em; color: #ffd86b; margin: .5em 0 .4em; }
.bar { height: .7em; background: #05030c; border: 2px solid #4a3a80; margin: 0 1em; }
.bar i { display: block; height: 100%; background: #f2c46b; }
.dim { color: #9a8cc8; line-height: 1.6; margin: .6em 0; }
.small { font-size: .85em; }
.items { display: flex; flex-direction: column; gap: .5em; margin: .6em 0; }
.it { font: inherit; display: flex; align-items: center; gap: .8em; padding: .8em 1em; background: #1e1440; color: #efe6ff; border: 2px solid #4a3a80; cursor: pointer; text-align: left; }
.it .t { flex: 1; } .it .need { color: #f2c46b; display: flex; align-items: center; gap: .3em; min-width: 4.2em; }
.it b { color: #ff8ab8; }
.it.on { border-color: #f2c46b; }
.it.locked { color: #7a6ca8; } .it.locked b { color: #7a6ca8; }
.it.coupon { border-color: #ff8ab8; } .it.coupon.locked { border-color: #4a3a80; }
.paper { background: #fff6e8; color: #2a1a3a; padding: 1em; line-height: 1.7; text-align: left; border: 2px solid #c8a060; }
.paper p { margin: 0 0 .4em; }
.sign { text-align: right; color: #c83a5a; }
.btn.small { font-size: .9em; padding: .6em 1.2em; margin-top: .4em; }
.cwrap { position: absolute; inset: 0; background: rgba(5, 3, 14, .85); display: grid; place-items: center; z-index: 6; }
.ticket {
  width: 80%; padding: 1.4em 1.2em; text-align: center; font-size: clamp(8px, 2.4vmin, 12px); background: #fff0f4; color: #4a0f22;
  border: 3px dashed #c83a5a; outline: 4px solid #fff0f4; box-shadow: 0 0 0 7px #c83a5a, 0 0 40px rgba(255, 138, 184, .6);
}
.ct { font-size: 2em; color: #c83a5a; letter-spacing: .2em; margin-bottom: .6em; }
.cl { font-size: 1.15em; line-height: 1.6; margin: .2em 0; }
.cs { color: #8a5a6a; font-size: .8em; margin: 1em 0 .4em; line-height: 1.6; }
</style>
