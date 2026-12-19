import { isAdmin } from '../store.js';
// 22 дня адвент-календаря + финал.
// Каждый день открывается в 08:00 по Стамбулу (UTC+3) = 05:00 UTC.
// ornament — игрушка, которую Нуркен повесит на ёлку за этот день.

export const DAYS = [
  { n: 1,  date: '2026-12-20', title: 'Первый снег',          ornament: { type: 'snowflake', color: '#e6f0ff' } },
  { n: 2,  date: '2026-12-21', title: 'Гирлянда',             ornament: { type: 'ball', color: '#f2c14e' } },
  { n: 3,  date: '2026-12-22', title: 'Мемори',               ornament: { type: 'photo', color: '#f7b2bd' } },
  { n: 4,  date: '2026-12-23', title: 'Мост в Стамбуле',      ornament: { type: 'bell', color: '#f2c14e' } },
  { n: 5,  date: '2026-12-24', title: 'Пятнашки',                 ornament: { type: 'star', color: '#dfe6f2' } },
  { n: 6,  date: '2026-12-25', title: 'Печенье', ornament: { type: 'gingerbread', color: '#b8743f' } },
  { n: 7,  date: '2026-12-26', title: 'Насколько ты знаешь нас', ornament: { type: 'heart', color: '#e0384f' } },
  { n: 8,  date: '2026-12-27', title: 'Снежки',        ornament: { type: 'ball', color: '#4f8fe0' } },
  { n: 9,  date: '2026-12-28', title: 'Снеговик',               ornament: { type: 'snowflake', color: '#9fd8ff' } },
  { n: 10, date: '2026-12-29', title: 'Найди отличия',       ornament: { type: 'cabin', color: '#e0384f' } },
  { n: 11, date: '2026-12-30', title: 'Ёлочные шары',             ornament: { type: 'ball', color: '#f4f4f8' } },
  { n: 12, date: '2026-12-31', title: 'Салют',                ornament: { type: 'star', color: '#f2c14e' } },
  { n: 13, date: '2027-01-01', title: 'Мандарины',               ornament: { type: 'mandarin', color: '#ff8a2a' } },
  { n: 14, date: '2027-01-02', title: 'Каток',         ornament: { type: 'ball', color: '#a66be0' } },
  { n: 15, date: '2027-01-03', title: 'Созвездия',      ornament: { type: 'cup', color: '#f1e7d6' } },
  { n: 16, date: '2027-01-04', title: 'Колокольчики',             ornament: { type: 'candy', color: '#e0384f' } },
  { n: 17, date: '2027-01-05', title: 'Сапёр',                ornament: { type: 'ball', color: '#5ce0d8' } },
  { n: 18, date: '2027-01-06', title: 'Санки',                 ornament: { type: 'bell', color: '#dfe6f2' } },
  { n: 19, date: '2027-01-07', title: 'Письмо Деду Морозу',     ornament: { type: 'ball', color: '#ff8ab8' } },
  { n: 20, date: '2027-01-08', title: 'Чемодан',     ornament: { type: 'gift', color: '#4fbf6a' } },
  { n: 21, date: '2027-01-09', title: 'Самолёт',               ornament: { type: 'heart', color: '#ff8ab8' } },
  { n: 22, date: '2027-01-10', title: 'Раскраска',          ornament: { type: 'plane', color: '#dfe6f2' } }
];

export const FINAL_DATE = '2027-01-11';
export const OPEN_HOUR_UTC = 5; // 08:00 по Стамбулу

export function unlockTime(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d, OPEN_HOUR_UTC, 0, 0);
}

// Что меняется в комнате по мере прогресса
export function roomUpgrades(done, final) {
  const n = done.size;
  return {
    n,
    baubles: n * 2,                // каждый день + 2 маленьких шарика к игрушке дня
    garland: done.has(2),          // гирлянда на ёлке — за день «Гирлянда»
    tinsel: n >= 4,                // золотые бусы
    windowLights: n >= 5,          // огоньки на окне
    curtainLights: n >= 7,         // огоньки-капли на шторах
    presents: Math.min(16, Math.ceil(n * 0.75)), // подарки под ёлкой
    candles: n >= 9,               // свечи на подоконнике
    fireworks: done.has(12),       // салют за окном после Нового года
    beads: n >= 14,                // вторые бусы — красные
    snowSkirt: n >= 16,            // «снег» из ваты под ёлкой
    sparkle: n >= 18,              // искры-блики по хвое
    glow: n >= 22,                 // ёлка сияет
    star: final,                   // звезда — только в финале
    roma: final                    // Рома дома — 11 января
  };
}

// Текущее время. В тестовом режиме можно «перемотать»: ?dev&now=2026-12-25 (или 2026-12-25T09:00)
const NOW_OVERRIDE = (() => {
  const q = new URLSearchParams(location.search);
  if (!isAdmin() || !q.get('now')) return 0;
  const v = q.get('now'); return Date.parse(v.length <= 10 ? v + 'T06:00:00Z' : v + 'Z') - Date.now();
})();
export const nowMs = () => Date.now() + NOW_OVERRIDE;
export const isUnlocked = dateStr => nowMs() >= unlockTime(dateStr);
