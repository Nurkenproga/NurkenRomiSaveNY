// ★ НАГРАДЫ ЗА ЗВЁЗДЫ — кнопка «★» в комнате.
// Звёзды копятся во всех играх (до 3 за уровень). На отметках открываются подарки,
// а если пройти ВСЕ игры на ★★★ — открывается купон, который Рома покажет Нуркену вживую.
//
// Тексты с ✎ — черновики, Нуркен правит. Новая строка = \n.
import { store } from '../store.js';

export const MILESTONES = [
  // ✎ черновик записки
  { id: 'note30', stars: 30, kind: 'note', title: 'Секретная записка',
    text: 'Ты набрала 30 звёзд — а я всё это время набирал причины тебя любить.\nСпойлер: их больше.',
    sign: 'твой Нуркенчик' },
  { id: 'sweater', stars: 60, kind: 'outfit', outfit: 'walk_sweater', title: 'Свитер с сердечком',
    text: 'Новый наряд уже в гардеробе — самый уютный.' },
  { id: 'song', stars: 100, kind: 'song', title: 'Секретная песня',
    text: '«Auld Lang Syne» — главная новогодняя песня. Теперь она играет в плейлисте.' }
];

// Купон — за все игры на ★★★. Его можно «предъявить» Нуркену в Алматы ✎
// ✎ черновик купона — впиши своё
export const COUPON = {
  title: 'КУПОН',
  lines: ['Одно желание —', 'без отказа и без «а может потом»'],
  small: 'Действует бессрочно. Предъявить Нуркену лично.',
  sign: 'твой Нуркенчик'
};

// ---- логика ----
export const totalStars = () => Object.values(store.games).reduce((a, s) => a + (s.stars || []).reduce((b, x) => b + (x || 0), 0), 0);
// игра дня пройдена идеально: все её уровни на 3 звезды
// число уровней — запасное, для сохранений, сделанных до того, как игры начали его записывать
const LEVEL_N = { 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5, 7: 5, 8: 5, 9: 5, 10: 5, 11: 5, 12: 5, 13: 5, 14: 5, 15: 5, 16: 5, 17: 5, 18: 5, 19: 5, 20: 5, 21: 5, 22: 5 };
export const isPerfect = day => { const s = store.games[day], n = s?.n || LEVEL_N[day]; return !!s && n > 0 && s.stars.length >= n && s.stars.slice(0, n).every(x => x === 3); };
export const perfectCount = () => Object.keys(store.games).filter(d => isPerfect(+d)).length;
export const unlocked = id => { const m = MILESTONES.find(x => x.id === id); return !!m && totalStars() >= m.stars; };
// купон: все существующие игры идеальны и пройдены все 22 дня
export const couponOpen = gameDays => gameDays.length > 0 && gameDays.every(isPerfect) && store.done.size >= 22;
