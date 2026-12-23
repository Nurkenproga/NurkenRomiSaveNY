<script setup>
// Гардероб на двоих: герой крутится на подиуме, наряды открываются секретами, звёздами и играми.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { store } from '../store.js';
import { OUTFITS, outfitOpen } from '../data/outfits.js';
import { sfx } from '../audio/sfx.js';
import { drawHero, setLook, hasLook } from '../pixel/walker.js';

const emit = defineEmits(['close']);
const who = ref('roma');
const list = computed(() => OUTFITS[who.value].filter(o => hasLook(who.value, o.id)));
const worn = o => (store.look[who.value] || 'walk') === o.id;
let turn = 0, sparks = []; // turn — когда повернулся лицом; блёстки при переодевании
function tab(w) { who.value = w; hint.value = ''; turn = performance.now(); }
const unlocked = outfitOpen;
const hint = ref('');

function wear(o) {
  if (!unlocked(o)) { hint.value = o.hint || 'Этот наряд спрятан в одной из игр…'; return; }
  hint.value = ''; store.look = { ...store.look, [who.value]: o.id }; setLook(who.value, o.id);
  turn = performance.now(); sfx('star', 5); sparks = Array.from({ length: 18 }, (_, i) => ({ a: i * .349, r: 6 + Math.random() * 14, c: ['#ffd86b', '#ffffff', '#ff8ab8'][i % 3] }));
}

const cv = ref(null);
let raf = 0;
onMounted(() => {
  const W = 40, H = 50, c = cv.value, ctx = c.getContext('2d'); c.width = W; c.height = H; turn = performance.now();
  const loop = t => {
    // лицом к нам — дольше, потом оборот
    const k = Math.max(0, t - turn) % 5000, dir = k < 2600 ? 'down' : ['left', 'up', 'right'][Math.min(2, Math.floor((k - 2600) / 800))];
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#2a1d52'; for (let y = -3; y <= 3; y++) { const q = Math.round(17 * Math.sqrt(1 - (y / 4) ** 2)); ctx.fillRect(20 - q, 46 + y, q * 2, 1); }
    ctx.fillStyle = '#4a3a80'; ctx.fillRect(7, 45, 26, 1);
    const e = (t - turn) / 700, hop = sparks.length && e < .4 ? Math.round(Math.sin(e / .4 * Math.PI) * 2) : 0;
    drawHero(ctx, who.value, dir, 1, 20, 47 - hop, 1);
    if (sparks.length) { if (e > 1) sparks = []; for (const p of sparks) { ctx.globalAlpha = 1 - e; ctx.fillStyle = p.c; ctx.fillRect(Math.round(20 + Math.cos(p.a) * p.r * (.5 + e)), Math.round(26 + Math.sin(p.a) * p.r * (.6 + e)), 1, 1); } ctx.globalAlpha = 1; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template>
  <div class="wr" @click.self="emit('close')">
    <div class="panel">
      <div class="h">Гардероб</div>
      <div class="tabs">
        <button :class="{ on: who === 'roma' }" @click="tab('roma')">Рома</button>
        <button :class="{ on: who === 'nurken' }" @click="tab('nurken')">Нуркен</button>
      </div>
      <canvas ref="cv" class="pod"></canvas>
      <div class="items">
        <button v-for="o in list" :key="o.id" class="it" :class="{ on: worn(o), locked: !unlocked(o) }" @click="wear(o)">
          <span>{{ unlocked(o) ? o.name : '???' }}</span>
          <b><PixText :t="worn(o) ? '✓' : unlocked(o) ? '' : '🔒'" /></b>
        </button>
      </div>
      <p v-if="hint" class="hint"><PixText :t="hint" /></p>
      <p v-else class="hint dim">Новые наряды прячутся в играх и в наградах за звёзды <PixIcon n="spark" /></p>
      <button class="btn gold" @click="emit('close')">Готово</button>
    </div>
  </div>
</template>

<style scoped>
.wr { position: absolute; inset: 0; background: rgba(5, 3, 14, .72); display: grid; place-items: center; z-index: 5; }
.panel {
  width: 84%; background: #140e2e; border: 3px solid #f2c46b; box-shadow: 0 0 0 3px #05060f, 0 0 30px rgba(242, 196, 107, .25);
  padding: 1.2em 1em; text-align: center; font-size: clamp(8px, 2.4vmin, 12px); color: #efe6ff;
}
.h { color: #ffd86b; font-size: 1.4em; text-shadow: 0 2px 0 #6e1a26; }
.tabs { display: flex; gap: .5em; margin-top: .9em; }
.tabs button { flex: 1; font: inherit; padding: .7em; background: #1e1440; color: #9a8cc8; border: 2px solid #4a3a80; cursor: pointer; }
.tabs button.on { color: #ffd86b; border-color: #f2c46b; }
.pod { width: 46%; image-rendering: pixelated; margin: .6em auto; display: block; }
.items { display: flex; flex-direction: column; gap: .5em; }
.it { font: inherit; display: flex; justify-content: space-between; padding: .8em 1em; background: #1e1440; color: #efe6ff; border: 2px solid #4a3a80; cursor: pointer; }
.it.on { border-color: #f2c46b; color: #ffd86b; }
.it.locked { color: #7a6ca8; }
.hint { margin: .9em 0; line-height: 1.6; color: #f2c46b; }
.hint.dim { color: #9a8cc8; }
</style>
