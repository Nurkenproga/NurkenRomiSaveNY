// 🔊 Звуковые эффекты — 8-бит, всё кодом (Web Audio), без файлов. sfx('jump'), sfx('merge', 4), sfx('win', 3) …
// Включены, если store.sfx (кнопка «звук» в комнате, SoundPanel.vue). Свой AudioContext, чтобы пауза музыки их не глушила.
// Новый звук — строка в S. t — задержка в секундах.
import { store } from '../store.js';

let ac = null, out = null, noiseBuf = null;
const lastAt = {};

const gainS = () => 2.1 * store.volS;
export function setSfxVol(v) { store.volS = v; store.sfx = v > 0; if (out) out.gain.setTargetAtTime(gainS(), ac.currentTime, 0.02); }
function ready() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ac = new AC(); out = ac.createGain(); out.gain.value = gainS(); // музыка играет на ~0.1–0.15, эффекты должны быть чуть слышнее
    const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume();
  return true;
}
// тон со скольжением f0 → f1
function beep(f0, f1, dur, vol = 0.12, type = 'square', t = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.008); g.gain.setValueAtTime(vol, at + Math.max(0.01, dur * 0.4)); g.gain.exponentialRampToValueAtTime(0.002, at + dur);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.02);
}
// шум: шорох, снег, удар
function hiss(freq, dur, vol = 0.15, type = 'bandpass', t = 0, to = freq) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), at = ac.currentTime + t;
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.003, at + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random() * 0.5, dur + 0.02);
}
const semi = n => 2 ** (n / 12), SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const step = k => 523 * semi(SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.floor(k) || 0))]); // k — номер ступеньки: комбо звучит всё выше
const vary = f => f * (0.95 + Math.random() * 0.1);

const S = {
  click: () => beep(700, 900, 0.05, 0.06),
  tick: k => beep(step(k), step(k), 0.07, 0.07, 'triangle'),
  jump: () => { const f = vary(260); beep(f, f * 1.9, 0.13, 0.07); },
  jump2: () => { const f = vary(380); beep(f, f * 2, 0.13, 0.07); },
  spring: () => { beep(220, 900, 0.22, 0.1); beep(440, 1500, 0.2, 0.05, 'triangle', 0.05); },
  crack: () => { hiss(1800, 0.12, 0.22); hiss(900, 0.16, 0.16, 'bandpass', 0.05); },
  star: k => { const f = step(k); beep(f, f, 0.07, 0.08); beep(f * 1.5, f * 1.5, 0.14, 0.08, 'square', 0.06); },
  gold: () => [0, 4, 7, 12].forEach((n, i) => beep(660 * semi(n), 660 * semi(n), 0.1, 0.08, 'square', i * 0.05)),
  hit: () => { beep(260, 70, 0.22, 0.16, 'sawtooth'); hiss(500, 0.14, 0.2, 'lowpass'); },
  fall: () => beep(600, 90, 0.42, 0.11),
  wrong: () => { beep(190, 180, 0.1, 0.1); beep(150, 140, 0.16, 0.1, 'square', 0.1); },
  pop: () => beep(vary(420), 820, 0.07, 0.1, 'triangle'),
  drop: () => beep(vary(500), 240, 0.1, 0.1, 'triangle'),
  merge: k => { const f = 300 * semi(k * 2); beep(f, f * 1.5, 0.12, 0.12, 'triangle'); beep(f * 2, f * 2, 0.1, 0.04, 'square', 0.05); },
  slide: () => hiss(1200, 0.09, 0.3, 'bandpass', 0, 2200),
  turn: () => { beep(vary(320), 250, 0.05, 0.07); hiss(3000, 0.03, 0.05); },
  power: k => { beep(step(k), step(k), 0.16, 0.08, 'triangle'); beep(step(k) * 2, step(k) * 2, 0.1, 0.03, 'square', 0.03); },
  whoosh: () => hiss(500, 0.22, 0.32, 'bandpass', 0, 2400),
  throw: () => hiss(700, 0.16, 0.3, 'bandpass', 0, 2600),
  splat: () => { hiss(1500, 0.12, 0.22, 'lowpass', 0, 300); beep(170, 80, 0.1, 0.12, 'triangle'); },
  thud: () => { beep(140, 60, 0.14, 0.2, 'triangle'); hiss(900, 0.09, 0.1, 'lowpass'); },
  meow: () => { const f = vary(620); beep(f, f * 1.45, 0.12, 0.07, 'sawtooth'); beep(f * 1.45, f * 0.8, 0.2, 0.07, 'sawtooth', 0.11); },
  bark: () => { beep(300, 130, 0.09, 0.15, 'sawtooth'); beep(320, 130, 0.1, 0.15, 'sawtooth', 0.15); },
  gull: () => { beep(1300, 850, 0.12, 0.06, 'sawtooth'); beep(1200, 800, 0.14, 0.06, 'sawtooth', 0.14); },
  ding: () => { beep(1568, 1568, 0.3, 0.07, 'triangle'); beep(2093, 2093, 0.4, 0.05, 'triangle', 0.07); },
  coin: () => { beep(988, 988, 0.07, 0.08); beep(1319, 1319, 0.24, 0.08, 'square', 0.07); },
  pour: () => { hiss(900, 0.35, 0.18, 'bandpass', 0, 2200); beep(300, 620, 0.32, 0.04, 'triangle'); },
  msg: () => { beep(880, 880, 0.08, 0.08, 'triangle'); beep(1175, 1175, 0.16, 0.08, 'triangle', 0.09); },
  boom: () => { hiss(900, 0.4, 0.13, 'lowpass', 0, 120); for (let i = 0; i < 4; i++) hiss(5000, 0.04, 0.05, 'highpass', 0.12 + Math.random() * 0.25); },
  open: () => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => beep(392 * semi(n), 392 * semi(n), 0.22, 0.07, 'triangle', i * 0.08)),
  egg: () => [0, 7, 4, 12, 9, 16, 24].forEach((n, i) => beep(523 * semi(n), 523 * semi(n), 0.16, 0.07, 'square', i * 0.07)),
  // победа: чем больше звёзд, тем длиннее фанфары
  win: n => [0, 4, 7, 12, 16, 19, 24].slice(0, 3 + (n || 1)).concat(n >= 3 ? [24] : []).forEach((k, i) => { beep(523 * semi(k), 523 * semi(k), 0.2, 0.08, 'square', i * 0.1); beep(261 * semi(k), 261 * semi(k), 0.2, 0.08, 'triangle', i * 0.1); }),
  lose: () => [7, 4, 2, -1].forEach((k, i) => beep(330 * semi(k), 325 * semi(k), 0.24, 0.09, 'triangle', i * 0.16))
};

export function sfx(name, k = 0) {
  if (store.dev) (window.__sfx ||= {})[name] = (window.__sfx[name] || 0) + 1; // счётчик для проверки
  if (!store.sfx || document.hidden || !S[name]) return;
  const now = performance.now(); if (now - (lastAt[name] || -99) < 45) return; // одинаковые звуки не слипаются в треск
  lastAt[name] = now;
  if (ready()) S[name](k);
}
// нота мелодии для ритм-игры («Салют»)
export function playNote(f, dur = 0.3) {
  if (!store.sfx || !ready()) return;
  beep(f, f, dur + 0.12, 0.12); beep(f / 2, f / 2, dur + 0.12, 0.14, 'triangle');
}
// звук разрешён только после касания; на айфоне считается не нажатие, а отпускание — поэтому слушаем оба
export function initSfx() {
  const wake = () => { if (store.sfx && !(ac && ac.state === 'running')) ready(); };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, wake, { passive: true });
  window.addEventListener('click', e => { if (e.target.closest?.('button')) sfx('click'); }, true);
  document.addEventListener('visibilitychange', () => { if (ac && document.hidden) ac.suspend(); });
}
