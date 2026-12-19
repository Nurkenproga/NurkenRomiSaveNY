// Гардероб Ромы. id = имя листа в src/assets/characters/roma/<id>.png (лист ходьбы, как walk.png).
// secret — id в store.secrets, который открывает наряд (находится в играх); без secret — доступен сразу.
export const OUTFITS = {
  roma: [
    { id: 'walk', name: 'Пальто' },
    { id: 'walk_hat', name: 'Новогодняя шапка', secret: 'hat', hint: 'Кто-то на крыше в «Первом снеге» её стережёт…' }
  ]
};
