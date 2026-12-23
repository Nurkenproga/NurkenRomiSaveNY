<script setup>
// Настройка звука: музыка и эффекты отдельно. Тап по иконке — выключить/включить, полоску можно вести пальцем.
import { ref } from 'vue';
import { store } from '../store.js';
import { setMusicVol } from '../audio/music.js';
import { setSfxVol, sfx } from '../audio/sfx.js';

const emit = defineEmits(['close']);
const N = 10;
const ROWS = [
  { id: 'm', name: 'Музыка', icon: 'note', get: () => (store.music ? store.volM : 0), set: setMusicVol },
  { id: 's', name: 'Звуки', icon: 'bell', get: () => (store.sfx ? store.volS : 0), set: v => { setSfxVol(v); sfx('star', Math.round(v * 6)); } }
];
const back = { m: store.volM || 0.7, s: store.volS || 0.7 }; // к чему вернуться после выключения
function put(r, v) { if (Math.abs(v - r.get()) < 0.01) return; if (v > 0) back[r.id] = v; r.set(v); }
function toggle(r) { const v = r.get(); if (v > 0) back[r.id] = v; r.set(v > 0 ? 0 : back[r.id]); }
const held = ref('');
function drag(e, r) { const b = e.currentTarget.getBoundingClientRect(); put(r, Math.max(0, Math.min(N, Math.ceil((e.clientX - b.left) / b.width * N))) / N); }
function down(e, r) { held.value = r.id; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} drag(e, r); }
function key(e, r) { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); put(r, Math.max(0, Math.min(N, Math.round(r.get() * N) + d)) / N); } }
</script>

<template>
  <div class="wr" @click.self="emit('close')">
    <div class="panel">
      <div class="h">Звук</div>
      <div v-for="r in ROWS" :key="r.id" class="row">
        <button class="ic" :class="{ off: !r.get() }" :aria-label="r.name + (r.get() ? ': выключить' : ': включить')" @click="toggle(r)"><PixIcon :n="r.get() ? r.icon : 'mute'" /></button>
        <div class="mid">
          <div class="nm"><span>{{ r.name }}</span><span class="v">{{ r.get() ? Math.round(r.get() * 100) + '%' : 'выкл' }}</span></div>
          <div class="bar" role="slider" tabindex="0" :aria-label="'Громкость: ' + r.name" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(r.get() * 100)"
            @pointerdown="down($event, r)" @pointermove="held === r.id && drag($event, r)" @pointerup="held = ''" @pointercancel="held = ''" @keydown="key($event, r)">
            <i v-for="k in N" :key="k" :class="{ on: k <= Math.round(r.get() * N) }"></i>
          </div>
        </div>
      </div>
      <button class="btn gold" @click="emit('close')">Готово</button>
    </div>
  </div>
</template>

<style scoped>
.wr { position: absolute; inset: 0; background: rgba(5, 3, 14, .72); display: grid; place-items: center; z-index: 5; }
.panel { width: 84%; background: #140e2e; border: 3px solid #f2c46b; box-shadow: 0 0 0 3px #05060f, 0 0 30px rgba(242, 196, 107, .25); padding: 1.2em 1em; text-align: center; font-size: clamp(8px, 2.4vmin, 12px); color: #efe6ff; }
.h { color: #ffd86b; font-size: 1.4em; text-shadow: 0 2px 0 #6e1a26; margin-bottom: 1.2em; }
.row { display: flex; align-items: stretch; gap: .8em; margin-bottom: 1.3em; }
.ic { font: inherit; font-size: 1.9em; width: 2.4em; background: #1e1440; color: #ff8ab8; border: 2px solid #f2c46b; cursor: pointer; }
.ic.off { color: #6a5f90; border-color: #4a3a80; }
.mid { flex: 1; min-width: 0; }
.nm { display: flex; justify-content: space-between; margin-bottom: .7em; } .v { color: #ffd86b; }
.bar { display: flex; gap: 3px; height: 2.6em; padding: 3px; background: #05030c; border: 2px solid #4a3a80; cursor: pointer; touch-action: none; }
.bar i { flex: 1; background: #241a4a; } .bar i.on { background: #f2c46b; box-shadow: inset 0 -3px 0 #b8842e; }
</style>
