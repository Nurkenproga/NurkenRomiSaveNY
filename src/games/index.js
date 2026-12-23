// Мини-игры по номеру дня (план — GAMES.md). Снятые игры (MemoryGame, PuzzleGame, QuizGame) лежат рядом — будущие бонусы, не удалять. Новую игру — импорт + строка в GAMES.
import SnowGame from './SnowGame.vue';
import GarlandGame from './GarlandGame.vue';
import BridgeGame from './BridgeGame.vue';
import RoofGame from './RoofGame.vue';
import CookieGame from './CookieGame.vue';
import BakeryGame from './BakeryGame.vue';
import SnowballGame from './SnowballGame.vue';
import StudyGame from './StudyGame.vue';
import SnowmanGame from './SnowmanGame.vue';
import MergeGame from './MergeGame.vue';
import CatTrainGame from './CatTrainGame.vue';
import SaluteGame from './SaluteGame.vue';

export const GAMES = { 1: SnowGame, 2: GarlandGame, 3: StudyGame, 4: BridgeGame, 5: RoofGame, 6: CookieGame, 7: BakeryGame, 8: SnowballGame, 9: SnowmanGame, 10: CatTrainGame, 11: MergeGame, 12: SaluteGame };
