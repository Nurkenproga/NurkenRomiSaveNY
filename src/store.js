// Прогресс Ромы — хранится в браузере её телефона.
import { reactive, watch } from 'vue';

const KEY = 'rn-newyear-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { saved = {}; }
// просим браузер не чистить хранилище (Safari любит удалять данные сайтов)
try { navigator.storage?.persist?.(); } catch {}

// Админка: на компе (npm run dev) — просто ?dev; на настоящем сайте — только ?dev=<ключ>, чтобы Рома случайно не открыла все дверки.
const ADMIN_KEY = 'snezhok-1101';
export function isAdmin() {
  const q = new URLSearchParams(location.search);
  return q.has('dev') && (import.meta.env.DEV || q.get('dev') === ADMIN_KEY);
}

export const store = reactive({
  done: new Set(saved.done || []),      // пройденные дни
  final: !!saved.final,
  introSeen: !!saved.introSeen,
  secrets: new Set(saved.secrets || []),   // найденные секреты в играх (открывают наряды/записки): hat, …
  outfit: saved.outfit || { roma: 'puffer', nurken: 'puffer' },
  games: saved.games || {},
  look: saved.look || { roma: 'walk' },   // надетый наряд (гардероб)
  visit: saved.visit || 0,              // когда игра была открыта в последний раз (data/visits.js)
  night: saved.night || { key: '', n: 0 }, // последняя ночь, когда Нуркен сказал «опять не спишь» (NIGHT)
  hello: saved.hello || '',             // за какой день Нуркен уже поздоровался (data/mornings.js)
  seen: saved.seen || [],               // награды за звёзды, которые Рома уже видела (для значка «новое»)
  sfx: saved.sfx ?? saved.music !== false, // звуковые эффекты (src/audio/sfx.js)
  volM: saved.volM ?? 0.7, volS: saved.volS ?? 0.7, // громкость музыки и звуков, 0…1 (SoundPanel)
  music: saved.music !== false,          // фоновая музыка (кнопка в комнате)
  romaHere: !!saved.romaHere,           // Рома гуляет рядом в комнате (кнопка)             // прогресс внутри игр: { [день]: { reached: открытых уровней, stars: [★ за уровень] } }
  dev: isAdmin() // тестовый/админ режим для Нуркена
});

watch(store, () => {
  localStorage.setItem(KEY, JSON.stringify({
    done: [...store.done], final: store.final, introSeen: store.introSeen, outfit: store.outfit, secrets: [...store.secrets], games: store.games, look: store.look, romaHere: store.romaHere, music: store.music, sfx: store.sfx, volM: store.volM, volS: store.volS, seen: store.seen, hello: store.hello, visit: store.visit, night: store.night
  }));
}, { deep: true });

// сохранение конкретной игры: с какого уровня продолжать и лучшие звёзды
export function gameSave(day) {
  if (!store.games[day]) store.games[day] = { reached: 0, stars: [] };
  return store.games[day];
}
