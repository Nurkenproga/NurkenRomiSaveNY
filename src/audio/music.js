// 8-битный новогодний плейлист: мелодии из общественного достояния (старые народные/классические),
// играются кодом через Web Audio — никаких mp3 и чужих записей.
// Ноты: 'E4:1' — нота и длительность в долях (1 = четверть). 'R' — пауза. Мелодия + бас (корни аккордов).
import { store } from '../store.js';
import { unlocked } from '../data/rewards.js';

const T = {
  jingle: {
    name: 'Jingle Bells', bpm: 168,
    mel: `E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4
      F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2
      E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4
      F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4`,
    bass: `C3:4 C3:4 C3:4 C3:4 F3:4 C3:4 D3:4 G2:4 C3:4 C3:4 C3:4 C3:4 F3:4 C3:4 G2:4 C3:4`
  },
  wish: {
    name: 'We Wish You a Merry Christmas', bpm: 150,
    mel: `D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2`,
    bass: `R:1 G2:3 C3:3 A2:3 D3:3 B2:3 C3:3 D3:3 G2:2`
  },
  deck: {
    name: 'Deck the Halls', bpm: 140,
    mel: `G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2
      G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2
      D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2
      G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2`,
    bass: `C3:4 C3:4 G2:4 C3:4 C3:4 C3:4 G2:4 C3:4 G2:4 C3:2 G2:2 E3:2 A2:2 D3:2 G2:2 C3:4 C3:4 F3:2 C3:2 G2:2 C3:2`
  },
  silent: {
    name: 'Silent Night', bpm: 132,
    mel: `G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:6`,
    bass: `C3:6 C3:6 G2:6 C3:6 F2:6 C3:6 F2:6 C3:6 G2:6 C3:6 C3:3 G2:3 C3:6`
  }
};
// секретная песня — открывается за 100 ★ (src/data/rewards.js)
T.auld = {
  name: 'Auld Lang Syne', bpm: 120, secret: 'song',
  mel: `C4:1 F4:1.5 F4:.5 F4:1 A4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 F4:.5 A4:1 C5:1 D5:3 D5:1
    C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:.5 G4:.5 F4:1.5 D4:.5 D4:1 C4:1 F4:3 D5:1
    C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 D5:1 C5:1.5 A4:.5 A4:1 C5:1 D5:3 F5:1
    C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:.5 G4:.5 F4:1.5 D4:.5 D4:1 C4:1 F4:4`,
  bass: `R:1 F2:4 C3:4 F2:4 Bb2:4 F2:4 C3:4 Bb2:2 C3:2 F2:4 F2:4 C3:4 F2:4 Bb2:4 F2:4 C3:4 Bb2:2 C3:2 F2:4`
};
const ORDER = ['jingle', 'wish', 'deck', 'silent', 'auld'];
const available = id => !T[id].secret || unlocked(T[id].secret);

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const freq = n => { const m = n.match(/^([A-G][#b]?)(\d)$/); return 440 * 2 ** ((SEMI[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
const parse = s => s.trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return { f: n === 'R' ? 0 : freq(n), d: +d }; });

let hushed = false; // игра сама играет мелодию — фоновый плейлист молчит
let ac = null, master = null, bus = null, timer = 0, track = 0;
function tone(f, t0, dur, type, vol, out = bus) {
  if (!f) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.setTargetAtTime(vol * 0.55, t0 + 0.04, 0.08);
  g.gain.setTargetAtTime(0, t0 + Math.max(0.05, dur * 0.85), 0.03);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.2);
}
// бубенчик на сильную долю — шум с быстрым затуханием
let noise = null;
function bell(t0) {
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000; g.gain.value = 0.05;
  s.connect(f); f.connect(g); g.connect(bus); s.start(t0);
}
// каждый трек — в свою шину: при паузе/возобновлении старую глушим и начинаем трек заново
function playTrack() {
  clearTimeout(timer);
  if (bus) { const old = bus; old.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => old.disconnect(), 500); }
  if (hushed) { bus = null; return; }
  bus = ac.createGain(); bus.connect(master);
  const tr = T[ORDER[track]], beat = 60 / tr.bpm, t0 = ac.currentTime + 0.15;
  let t = t0;
  for (const n of parse(tr.mel)) { tone(n.f, t, n.d * beat, 'square', 0.07); t += n.d * beat; }
  const end = t;
  t = t0; for (const n of parse(tr.bass)) { tone(n.f, t, n.d * beat, 'triangle', 0.16); t += n.d * beat; }
  for (let b = t0; b < end - 0.01; b += beat * 2) bell(b);
  timer = setTimeout(() => { do track = (track + 1) % ORDER.length; while (!available(ORDER[track])); if (store.music && ac.state === 'running') playTrack(); }, (end - ac.currentTime + 1.2) * 1000);
}
function start() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = gainM(); master.connect(ac.destination);
    playTrack();
  } else if (halted || ac.state !== 'running') ac.resume().then(playTrack);
  halted = false;
}
let halted = false; // пауза срабатывает не мгновенно, поэтому помним её сами, а не только по ac.state
const gainM = () => 0.86 * store.volM;
// громкость 0 — музыка выключается, больше 0 — включается
export function setMusicVol(v) {
  store.volM = v;
  if (ac) master.gain.setTargetAtTime(gainM(), ac.currentTime, 0.03);
  if ((v > 0) !== store.music) setMusic(v > 0);
}
function stop() { halted = true; clearTimeout(timer); if (ac) ac.suspend(); }

export function setMusic(on) {
  store.music = on;
  on ? start() : stop();
}
// браузеры запрещают звук без касания — включаем на первом тапе, если музыка не выключена
export function initMusic() {
  const first = () => { if (store.music) start(); window.removeEventListener('pointerdown', first); };
  window.addEventListener('pointerdown', first);
  // айфон разрешает звук только на отпускании пальца — будим, если после нажатия не проснулся
  for (const e of ['pointerup', 'touchend']) window.addEventListener(e, () => { if (store.music && ac && ac.state === 'suspended') ac.resume(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? stop() : store.music && start(); });
}
// включить конкретную песню (кнопка «включить» в наградах)
export function playSong(id) {
  const i = ORDER.indexOf(id); if (i < 0) return;
  track = i; store.music = true;
  if (!store.volM) { store.volM = 0.7; if (ac) master.gain.value = gainM(); } // была убавлена в ноль
  if (!ac || halted || ac.state !== 'running') start(); else playTrack();
}
export const trackName = () => T[ORDER[track]].name;

// --- для ритм-игры («Салют») ---
export const songNotes = id => parse(T[id].mel);
export function hushMusic(on) {
  hushed = on;
  if (ac && ac.state === 'running' && store.music) playTrack();
}
