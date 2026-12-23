// Гардероб Ромы и Нуркена. id = имя листа в src/assets/characters/<roma|nurken>/<id>.png (лист ходьбы, как walk.png).
// secret — id в store.secrets, который открывает наряд (находится в играх); stars — открывается за столько ★ (награды);
// day — открывается после прохождения игры этого дня; без secret/stars/day — доступен сразу.
// Фото-референсы нарядов — tools/refs/outfits/ (не публикуются), задания генератора — tools/imagegen/jobs/chibi_<кто>_*.json
import { store } from '../store.js';
import { totalStars } from './rewards.js';
export const OUTFITS = {
  roma: [
    { id: 'walk', name: 'Пальто' },
    { id: 'walk_hat', name: 'Новогодняя шапка', secret: 'hat', hint: 'Кто-то на крыше в «Первом снеге» её стережёт…' },
    { id: 'walk_sweater', name: 'Свитер с сердечком', stars: 60, hint: 'Открывается за 60 звёзд — загляни в награды ★' },
    { id: 'walk_dress', name: 'Платье в цветочек', day: 4, hint: 'Откроется, когда перебежишь мост 23 декабря' }
  ],
  nurken: [
    { id: 'walk', name: 'Чёрный пуховик' },
    { id: 'walk_bomber', name: 'Бомбер', secret: 'poke', hint: 'Потыкай Нуркена в комнате — вдруг переоденется…' }
  ]
};

export const outfitOpen = o => !!o && (o.secret ? store.secrets.has(o.secret) : o.stars ? totalStars() >= o.stars : o.day ? store.done.has(o.day) : true);
