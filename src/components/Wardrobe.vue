<script setup>
// Гардероб: Рома крутится на подиуме, наряды открываются секретами в играх.
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { store } from '../store.js';
import { OUTFITS } from '../data/outfits.js';
import { drawHero, setLook, hasLook } from '../pixel/walker.js';

const emit = defineEmits(['close']);
const list = OUTFITS.roma.filter(o => hasLook('roma', o.id));
const unlocked = o => !o.secret || store.secrets.has(o.secret);
const hint = ref('');

function wear(o) {
  if (!unlocked(o)) { hint.value = o.hint || 'Этот наряд спрятан в одной из игр…'; return; }
  hint.value = ''; store.look = { ...store.look, roma: o.id }; setLook('roma', o.id);
}

const cv = ref(null);
let raf = 0;
onMounted(() => {
  const c = cv.value, ctx = c.getContext('2d'); c.width = 48; c.height = 56;
  const dirs = ['down', 'left', 'up', 'right'];
  const loop = t => {
    ctx.clearRect(0, 0, 48, 56);
    ctx.fillStyle = '#2a1d52'; ctx.beginPath(); ctx.ellipse(24, 50, 18, 4, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4a3a80'; ctx.fillRect(10, 49, 28, 1);
    drawHero(ctx, 'roma', dirs[Math.floor(t / 900) % 4], 1, 24, 50, 1);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template>
  <div class="wr" @click.self="emit('close')">
    <div class="panel">
      <div class="h">Гардероб Ромы</div>
      <canvas ref="cv" class="pod"></canvas>
      <div class="items">
        <button v-for="o in list" :key="o.id" class="it" :class="{ on: store.look.roma === o.id, locked: !unlocked(o) }" @click="wear(o)">
          <span>{{ unlocked(o) ? o.name : '???' }}</span>
          <b><PixText :t="store.look.roma === o.id ? '✓' : unlocked(o) ? '' : '🔒'" /></b>
        </button>
      </div>
      <p v-if="hint" class="hint"><PixText :t="hint" /></p>
      <p v-else class="hint dim">Новые наряды прячутся в играх — будь внимательна <PixIcon n="spark" /></p>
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
.pod { width: 46%; image-rendering: pixelated; margin: .6em auto; display: block; }
.items { display: flex; flex-direction: column; gap: .5em; }
.it { font: inherit; display: flex; justify-content: space-between; padding: .8em 1em; background: #1e1440; color: #efe6ff; border: 2px solid #4a3a80; cursor: pointer; }
.it.on { border-color: #f2c46b; color: #ffd86b; }
.it.locked { color: #7a6ca8; }
.hint { margin: .9em 0; line-height: 1.6; color: #f2c46b; }
.hint.dim { color: #9a8cc8; }
</style>
