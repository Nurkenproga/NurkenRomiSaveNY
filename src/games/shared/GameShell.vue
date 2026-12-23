<script setup>
// Каркас мини-игры: холст, сердечки и счётчик сверху, сообщение, крестик и карточки уровней (LevelShell).
// События down/move/up приходят сразу в координатах сцены {x, y}. Тексты карточек — атрибутами, как у LevelShell.
import { ref } from 'vue';
import PixelStage from '../../components/PixelStage.vue';
import LevelShell from './LevelShell.vue';
import { W, H } from './kit.js';
defineOptions({ inheritAttrs: false });
const p = defineProps({ g: Object, draw: Function, hud: Object, hearts: { type: Number, default: 3 } });
const emit = defineEmits(['win', 'exit', 'down', 'move', 'up']);
const root = ref(null); let on = false;
const at = e => { const r = root.value.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
function down(e) { if (p.g.ui.phase !== 'play' || on || e.target.closest('button')) return; on = true; try { root.value.setPointerCapture(e.pointerId); } catch { /* тест */ } emit('down', at(e)); }
function move(e) { if (on) emit('move', at(e)); }
function up(e) { if (on) { on = false; emit('up', at(e)); } }
</script>

<template>
  <div class="stage game" ref="root" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <PixelStage :width="W" :height="H" :draw="draw" />
    <template v-if="g.ui.phase === 'play'">
      <slot />
      <div class="hud">
        <span v-if="hearts" class="hp"><PixIcon v-for="i in hearts" :key="i" n="heart" :class="{ off: i > hud.hearts }" /></span>
        <span class="ct"><slot name="ct" /></span>
      </div>
    </template>
    <Transition name="fade"><div v-if="g.ui.phase === 'play' && hud.msg" class="msg"><PixText :t="hud.msg" /></div></Transition>
    <button class="x" aria-label="выйти" @pointerdown.stop @click="emit('exit')"><PixIcon n="close" /></button>
    <LevelShell :g="g" v-bind="$attrs" @win="emit('win')" />
  </div>
</template>

<style scoped>
.game { container-type: inline-size; --p: calc(100cqw / 162); user-select: none; -webkit-user-select: none; touch-action: none; }
.hud { position: absolute; top: calc(var(--p) * 5.5); left: calc(var(--p) * 6); right: calc(var(--p) * 16); display: flex; align-items: center; font-size: calc(var(--p) * 3.8); color: #efe6ff; pointer-events: none; text-shadow: 0 var(--p) 0 #05030c; white-space: nowrap; }
.hp { display: flex; gap: var(--p); } .hp .off { opacity: .25; }
.ct { margin-left: auto; } .ct:first-child { margin-left: 0; } .ct :deep(b) { color: #ffd24a; font-weight: normal; }
.msg { position: absolute; left: 0; right: 0; margin: auto; width: max-content; max-width: 88%; text-align: center; top: calc(var(--p) * 17); font-size: calc(var(--p) * 3.6); line-height: 1.5; padding: calc(var(--p) * 2) calc(var(--p) * 3.5); background: rgba(14, 10, 34, .94); color: #f2c46b; border: calc(var(--p) * .6) solid #4a3a80; pointer-events: none; z-index: 2; }
.x { position: absolute; top: calc(var(--p) * 1.5); right: calc(var(--p) * 2); font: inherit; font-size: calc(var(--p) * 4); color: #a9b0d6; background: none; border: none; padding: calc(var(--p) * 2); z-index: 2; }
:slotted(.tool) { position: absolute; bottom: calc(var(--p) * 5); font: inherit; font-size: calc(var(--p) * 3.4); padding: calc(var(--p) * 2.4) calc(var(--p) * 3); background: #1e1440; color: #efe6ff; border: calc(var(--p) * .8) solid #4a3a80; cursor: pointer; }
:slotted(.tool.on) { border-color: #f2c46b; color: #ffd86b; } :slotted(.tool:disabled) { opacity: .4; }
</style>
