<script setup>
// Текст, в котором ✦ ♥ ◂ ▸ ▶ ↺ ✕ ✓ ❄ 🎁 💡 заменяются пиксельными иконками.
import { computed } from 'vue';
import PixIcon from './PixIcon.vue';
const MAP = { '✦': 'spark', '♥': 'heart', '◂': 'left', '▸': 'right', '▶': 'right', '↺': 'retry', '✕': 'close', '✓': 'check', '❄': 'snow', '🎁': 'gift', '💡': 'bulb', '🔒': 'lock' };
const RE = new RegExp(`(${Object.keys(MAP).join('|')})`, 'u');
const props = defineProps({ t: { type: [String, Number], default: '' } });
const parts = computed(() => String(props.t).split(RE).filter(s => s !== ''));
</script>

<template><template v-for="(s, i) in parts" :key="i"><PixIcon v-if="MAP[s]" :n="MAP[s]" /><template v-else>{{ s }}</template></template></template>
