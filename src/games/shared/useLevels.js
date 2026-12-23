// Общая логика уровней мини-игры: интро → игра → «Ура!»/«Почти!» → дальше; звёзды, сохранение, меню переигровки.
// Использование: const g = useLevels(2, LEVELS, { reset }); g.clear(stars) / g.fail() из игры; <LevelShell :g="g" …/> рисует карточки.
// Бонусные уровни: { bonus: true, … } в конце списка — открываются после основных, для «идеально» и коробочки не нужны.
// Бесконечный режим (если игра его умеет): g.ui.endless = true, игра считает очки и в конце зовёт g.over(score); рекорд — save.best.
import { reactive, computed } from 'vue';
import { store, gameSave } from '../../store.js';
import { sfx } from '../../audio/sfx.js';

export const TEA = 5;
export function useLevels(day, levels, { reset = () => {} } = {}) {
  const save = gameSave(day);
  const main = levels.filter(l => !l.bonus).length;
  save.n = main; // нужно для «идеально пройдена» (все уровни на ★★★)
  const replay = store.done.has(day);
  const last = main - 1;
  const ui = reactive({ phase: replay ? 'menu' : save.reached > last ? 'done' : 'intro', // всё пройдено, но коробочка не открыта → сразу к ней
    level: replay ? 0 : Math.min(save.reached, last), single: false, stars: 0, tea: false, helped: false, endless: false, score: 0, newBest: false });
  const L = () => levels[ui.level];
  const g = {
    day, ui, save, replay, levels, L, last, bonus: levels.length - main,
    totalStars: computed(() => save.stars.reduce((a, b) => a + (b || 0), 0)),
    start() { if (ui.phase === 'play') return; ui.tea = ui.helped = false; reset(); ui.phase = 'play'; },
    clear(stars = 3) {
      if (ui.phase !== 'play') return;
      g.finish(stars);
    },
    finish(stars) {
      ui.phase = 'clear'; ui.stars = stars; save.fails = 0; sfx('win', stars);
      save.stars[ui.level] = Math.max(save.stars[ui.level] || 0, stars);
      save.reached = Math.max(save.reached, ui.level + 1);
    },
    // 5 проигрышей подряд (save.fails) — приходит Нуркен с чаем: TeaCard в LevelShell
    fail() { if (ui.phase === 'play') { save.fails = (save.fails || 0) + 1; ui.tea = save.fails % TEA === 0; ui.phase = 'fail'; sfx('lose'); } },
    // «пройти вместе»: уровень засчитан на 1★
    together() { if (ui.phase !== 'fail' || (save.fails || 0) < TEA) return; ui.tea = false; ui.helped = true; g.finish(1); },
    canHelp: () => (save.fails || 0) >= TEA,
    next() {
      if (ui.phase !== 'clear') return;
      if (g.more()) { ui.level++; ui.phase = 'intro'; return; } // бонусы идут подряд
      if (ui.single) return g.toMenu();
      if (ui.level < last) { ui.level++; ui.phase = 'intro'; } else ui.phase = 'done';
    },
    more: () => !!L().bonus && ui.level < levels.length - 1,
    toMenu() { ui.single = false; ui.endless = false; ui.phase = 'menu'; },
    pick(i) { if (i > last ? save.reached <= last : i > save.reached) return; ui.endless = false; ui.level = i; ui.single = true; ui.phase = 'intro'; },
    playAll() { ui.endless = false; ui.level = 0; ui.single = false; ui.phase = 'intro'; },
    // бесконечный режим — открывается после всех уровней
    endlessOpen: () => save.reached > last,
    endlessIntro() { ui.endless = true; ui.phase = 'endless'; },
    startEndless() { ui.endless = true; ui.score = 0; reset(); ui.phase = 'play'; },
    over(score) {
      if (ui.phase !== 'play') return;
      ui.score = score; ui.newBest = score > (save.best || 0);
      if (ui.newBest) save.best = score;
      ui.phase = 'over'; sfx(ui.newBest ? 'win' : 'lose', 3);
    }
  };
  if (store.dev) window.__lv = g;
  return g;
}
