// Гардероб Ромы. id = имя листа в src/assets/characters/roma/<id>.png (лист ходьбы, как walk.png).
// secret — id в store.secrets, который открывает наряд (находится в играх); stars — открывается за столько ★ (награды);
// без secret/stars — доступен сразу.
import { store } from '../store.js';
import { totalStars } from './rewards.js';
export const OUTFITS = {
  roma: [
    { id: 'walk', name: 'Пальто' },
    { id: 'walk_hat', name: 'Новогодняя шапка', secret: 'hat', hint: 'Кто-то на крыше в «Первом снеге» её стережёт…' },
    { id: 'walk_sweater', name: 'Свитер с оленями', stars: 60, hint: 'Открывается за 60 звёзд — загляни в награды ★' }
  ]
};

export const outfitOpen = o => !!o && (o.secret ? store.secrets.has(o.secret) : o.stars ? totalStars() >= o.stars : true);
