<script setup>
// Коробочка после победы: тап → крышка улетает, вылетает игрушка дня → записка от Нуркена → «повесить на ёлку».
import { ref, onMounted } from 'vue';
import PixelStage from '../components/PixelStage.vue';
import OrnamentIcon from '../components/OrnamentIcon.vue';
import { DAYS } from '../data/days.js';
import { noteFor } from '../data/notes.js';
import { sfx } from '../audio/sfx.js';
import { px, glow, ditherV, makeSnow, drawSnow } from '../pixel/util.js';

const props = defineProps({ day: Number });
const emit = defineEmits(['done']);
const d = DAYS[props.day - 1];
const note = noteFor(props.day);
const photos = import.meta.glob('../assets/notes/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });
const photo = note.photo ? Object.entries(photos).find(([k]) => k.endsWith('/' + note.photo))?.[1] : null;

const phase = ref('closed'); // closed → open → note
const snow = makeSnow(45, 162, 288, 11);
function draw(ctx, t, dt) {
  ditherV(ctx, 0, 0, 162, 288, ['#0e0a24', '#1b1240', '#2a1650', '#1b1240', '#0e0a24']);
  glow(ctx, 81, 150, 90 + Math.sin(t * 2) * 4, phase.value === 'closed' ? '#8a5aff' : '#ffd27a', phase.value === 'closed' ? 0.25 : 0.45);
  drawSnow(ctx, snow, dt, 162, 288, 0.8);
}

// пиксельная коробка: основание и крышка на отдельных холстах
const base = ref(null), lid = ref(null);
const RED = '#c8243c', RED_D = '#7a1024', RED_L = '#ff5a6e', GOLD = '#f2c46b', GOLD_D = '#a8761e', GOLD_L = '#fff0b0', O = '#140e1c';
onMounted(() => {
  const b = base.value; b.width = 40; b.height = 30; const x = b.getContext('2d');
  px(x, O, 0, 0, 40, 30); px(x, RED, 1, 1, 38, 28); px(x, RED_L, 1, 1, 2, 28); px(x, RED_D, 34, 1, 5, 28);
  for (let j = 3; j < 28; j += 5) for (let i = 4; i < 34; i += 6) px(x, '#e0405a', i + (j % 2), j);
  px(x, GOLD, 17, 1, 6, 28); px(x, GOLD_L, 17, 1, 1, 28); px(x, GOLD_D, 22, 1, 1, 28);
  const l = lid.value; l.width = 46; l.height = 20; const y = l.getContext('2d');
  // бант
  px(y, O, 11, 0, 24, 10);
  px(y, GOLD, 12, 1, 9, 8); px(y, GOLD, 25, 1, 9, 8); px(y, GOLD_L, 12, 1, 3, 2); px(y, GOLD_L, 25, 1, 3, 2);
  px(y, GOLD_D, 14, 5, 5, 3); px(y, GOLD_D, 27, 5, 5, 3); px(y, GOLD_D, 19, 3, 2, 6); px(y, GOLD_D, 25, 3, 2, 6);
  px(y, O, 20, 3, 6, 7); px(y, GOLD, 21, 4, 4, 5); px(y, GOLD_L, 21, 4, 1, 1);
  // крышка
  px(y, O, 0, 9, 46, 11); px(y, RED, 1, 10, 44, 9); px(y, RED_L, 1, 10, 44, 1); px(y, RED_D, 1, 17, 44, 2);
  px(y, GOLD, 20, 10, 6, 9); px(y, GOLD_L, 20, 10, 1, 9);
});

function open() { if (phase.value !== 'closed') return; phase.value = 'open'; sfx('open'); setTimeout(() => (phase.value = 'note'), 1800); }
</script>

<template>
  <div class="stage box" @click="open">
    <PixelStage :width="162" :height="288" :draw="draw" />
    <div class="date">{{ d.title }}</div>

    <div class="gift" :class="'is-' + phase">
      <div class="beams"></div>
      <div class="orn"><OrnamentIcon :type="d.ornament.type" :color="d.ornament.color" /></div>
      <canvas ref="base" class="base"></canvas>
      <canvas ref="lid" class="lid"></canvas>
    </div>
    <div v-if="phase === 'closed'" class="hint">тапни по коробочке</div>

    <Transition name="rise">
      <div v-if="phase === 'note'" class="note" @click.stop>
        <img v-if="photo" :src="photo" class="photo" />
        <p v-for="(line, i) in note.text.split('\n')" :key="i"><PixText :t="line" /></p>
        <div class="sign">— {{ note.sign }}</div>
        <button class="btn gold" @click="emit('done')">Повесить на ёлку <PixIcon n="spark" /></button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.box { container-type: inline-size; --p: calc(100cqw / 162); cursor: pointer; }
.date { position: absolute; top: calc(var(--p) * 14); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 5.5); color: #fff0b0; text-shadow: 0 var(--p) 0 #8a5a1c, 0 calc(var(--p) * 2) 0 #05030c; }
.gift { position: absolute; left: calc(var(--p) * 58); top: calc(var(--p) * 112); width: calc(var(--p) * 46); height: calc(var(--p) * 50); transition: top .6s steps(6); transform: scale(1.6); }
.gift.is-note { top: calc(var(--p) * 74); }
.base, .lid { position: absolute; image-rendering: pixelated; }
.base { left: calc(var(--p) * 3); top: calc(var(--p) * 19); width: calc(var(--p) * 40); height: calc(var(--p) * 30); }
.lid { left: 0; top: 0; width: calc(var(--p) * 46); height: calc(var(--p) * 20); transition: transform .9s steps(9), opacity .9s steps(9); }
.is-closed .lid, .is-closed .base { animation: wiggle 1.4s steps(4) infinite; }
@keyframes wiggle { 0%, 70%, 100% { rotate: 0deg; } 78% { rotate: -4deg; } 86% { rotate: 4deg; } 94% { rotate: -2deg; } }
.is-open .lid, .is-note .lid { transform: translate(calc(var(--p) * 30), calc(var(--p) * -90)) rotate(40deg); opacity: 0; }
.orn { position: absolute; left: calc(var(--p) * 11); top: calc(var(--p) * 14); width: calc(var(--p) * 24); height: calc(var(--p) * 30); transition: transform 1.2s steps(12); opacity: 0; }
.is-open .orn, .is-note .orn { opacity: 1; transform: translateY(calc(var(--p) * -20)) scale(1.15); }
.beams { position: absolute; left: 50%; top: 40%; width: calc(var(--p) * 160); height: calc(var(--p) * 160); translate: -50% -50%; opacity: 0;
  background: repeating-conic-gradient(rgba(255, 216, 120, .28) 0 10deg, transparent 10deg 24deg); border-radius: 50%;
  mask: radial-gradient(circle, #000 20%, transparent 70%); -webkit-mask: radial-gradient(circle, #000 20%, transparent 70%); transition: opacity .6s; animation: spin 14s linear infinite; }
.is-open .beams, .is-note .beams { opacity: 1; }
@keyframes spin { to { rotate: 360deg; } }
.hint { position: absolute; top: calc(var(--p) * 200); left: 0; right: 0; text-align: center; font-size: calc(var(--p) * 3.6); color: #cfc2ff; animation: tw 1.6s steps(2) infinite; }
@keyframes tw { 50% { opacity: .3; } }

.note {
  position: absolute; left: 7%; right: 7%; bottom: calc(var(--p) * 10); padding: calc(var(--p) * 6) calc(var(--p) * 6) calc(var(--p) * 7);
  background: #f6ecd6; color: #3a2430; text-align: left; cursor: default;
  box-shadow: 0 0 0 var(--p) #8a5a1c, 0 0 0 calc(var(--p) * 2) #f2c46b, 0 0 0 calc(var(--p) * 3) #05030c, 0 calc(var(--p) * 3) 0 calc(var(--p) * 3) rgba(0,0,0,.4);
  background-image: repeating-linear-gradient(transparent 0 calc(var(--p) * 6.4), rgba(138, 90, 28, .14) calc(var(--p) * 6.4) calc(var(--p) * 6.8));
}
.note p { font-size: calc(var(--p) * 3.5); line-height: 1.85; margin: 0 0 calc(var(--p) * 2); }
.photo { display: block; width: 100%; margin-bottom: calc(var(--p) * 4); box-shadow: 0 0 0 var(--p) #3a2430; }
.sign { text-align: right; font-size: calc(var(--p) * 3.5); color: #a8243c; margin: calc(var(--p) * 3) 0 calc(var(--p) * 5); }
.note .btn { display: block; margin: 0 auto; font-size: calc(var(--p) * 3.8); }
.rise-enter-active { transition: transform .7s steps(7), opacity .7s steps(7); }
.rise-enter-from { transform: translateY(40%); opacity: 0; }
</style>
