# Рома и Нуркен спасают Новый год

Пиксельный адвент-календарь — подарок Нуркена своей девушке Роме. Играется от лица Ромы. Общение с Нуркеном — на русском, неформально.

## Формат
- Запуск **20.12.2026** (жёсткий дедлайн). Дверки открываются каждый день в **08:00 по Стамбулу** (05:00 UTC).
- 22 дня мини-игр (20.12 – 10.01), **11.01 — финал** (утром Рома прилетает в Алматы).
- Каждая мини-игра **уникальная, механики не повторяются**.
- Победа → коробочка → игрушка на ёлку + записка/фото от Нуркена. Ёлка в комнате наряжается с каждым днём.
- Сюжет: «праздник не наступит, пока мы не вместе». В финале появляется Рома и загорается звезда. До финала Рома может позвать себя к ёлке кнопкой «♥ к ёлке» (`store.romaHere`).
- Гардероб Ромы (кнопка «наряды» в комнате, `Wardrobe.vue`): наряды — `src/data/outfits.js`, листы `characters/roma/walk_<id>.png` (`chibi.py … --name walk_hat`), открываются секретами в играх (`store.secrets`, напр. `hat` — котик в «Первом снеге»); надетый — `store.look`, `setLook()` в walker.js. Открытие наряда: `secret` / `stars` / `day` (после игры этого дня; `walk_dress` — платье с фото, за «Мост»). Фото-референсы одежды — `tools/refs/outfits/` (gitignored); если у нарезки смазаны кадры «стоит» — `chibi.py … --local`. Гардероб на двоих (вкладки Рома/Нуркен, `OUTFITS.nurken`; `walk_bomber` открывает пасхалка `poke`).
- Пасхалки: `src/data/eggs.js` (список, подсказки, записка за все; `findEgg(id)` → `store.secrets`), альбом — вкладка в `Rewards.vue`. Тапы по комнате — `room.tap()` в `scenes/room.js` + `tapRoom` в `RoomScreen.vue` (луна, кот, лампа → созвездие, Нуркен).
- **Мобильная версия — главное.**
- Сюжет дня (почему Рома это делает) — `src/data/story.js`, карточка `components/StoryCard.vue` перед первым уровнем (LevelShell и SnowGame). 3★ — строгие; условие пишется в карточке уровня (проп `three` у LevelShell).
- Награды за звёзды (кнопка «★ N» в комнате, `components/Rewards.vue`, данные — `src/data/rewards.js`): 30★ — секретная записка, 60★ — свитер `walk_sweater`, 100★ — песня «Auld Lang Syne» (`T.auld` в music.js); все игры на ★★★ + 22 дня — купон для Нуркена. «Идеальная» игра = все уровни на 3★ (`save.n` — число уровней, пишет useLevels/SnowGame); за каждую — блёстка на медали (`MedalIcon.vue`). Реестр игр — `src/games/index.js`.
- Музыка: `src/audio/music.js` — 8-бит новогодние мелодии из общественного достояния кодом (Web Audio, без mp3/чужих записей), включается с первого тапа; кнопка «звук» в комнате → `SoundPanel.vue`: громкость музыки и эффектов отдельно (`store.music`/`volM`, `store.sfx`/`volS`; 0 = выключено).
- Звуковые эффекты: `src/audio/sfx.js` — `sfx('jump')`, `sfx('merge', k)`; всё кодом, свой AudioContext. Победа/проигрыш/клики по кнопкам — общие (useLevels, initSfx); в новой игре расставить свои события. В dev счётчик — `window.__sfx`.

## Деплой
Репозиторий: github.com/Nurkenproga/NurkenRomiSaveNY (ветка main). Сайт: https://nurkenromisaveny.netlify.app (Netlify, `netlify.toml`; каждый пуш в main — автодеплой). Build `npm run build`, output `dist`. `dist/` в .gitignore.

## Стек
Vue 3 + Vite (`base: './'` под GitHub Pages). Графика — Canvas 2D в низком разрешении, масштаб через `image-rendering: pixelated`. Шрифт Press Start 2P (Pixelify Sans ломает кириллицу).
- Сцена — портрет 162×288, `.stage` в `src/style.css` вписывает её в экран.
- `npm run dev` (vite --host, порт 5173) — с телефона по IP мака в той же Wi-Fi.
- `?dev` в адресе — тестовый/админ-режим (на проде только `?dev=snezhok-1101`, ключ — `ADMIN_KEY` в store.js): в календаре открыты все дверки (с `&now=…` — как у Ромы в эту дату), ползунок дней, финал, наряды.

## Карта кода
- `src/pixel/sprites.js` — спрайты героев (сетки символов → палитра), наряды, моргание, вид со спины. Символы палитры нарядов не должны пересекаться с символами головы (H,h,S,B,K,e,w,m; у Ромы ещё D,a,A).
- `src/pixel/util.js` — дизеринг Байера, glow, снег, сид-рандом.
- `src/pixel/paint.js` — квантование в палитру, обводка, контровой свет, пиксельные штампы.
- `src/pixel/figure.js` — персонажи комикса в стиле pixosly (реальные пропорции, масштаб 1:1, лицо — штампами). `src/comic/panels.js` — кадры комикса.
- `src/scenes/almaty.js` — ночная Алматы (горы, Кок-Тобе, город). `room.js` — комната. `tree.js` — ёлка (сгенерированный спрайт `src/assets/room/tree.png` + контур хвои `tree.json`) и 22 места под игрушки; игрушки/гирлянда/звезда — кодом. Герои в игре — чиби с ходьбой: `src/assets/characters/*/walk.png` (4 ряда: вниз/влево/вправо/вверх × 3 кадра), модуль `src/pixel/walker.js` (`drawHero`, `createWalker`) — использовать его же в мини-играх. Листы: `python3 tools/imagegen/chibi.py <who> <sheet.jpg> [строк убрать]` (Роме убрано 5 строк — она ниже). Украшения по дням — `roomUpgrades` в `days.js`. Пересборка: `python3 tools/imagegen/room_assets.py <tree.jpg> <sprites.jpg>`.
- `src/screens/` — Intro (заставка), Comic (комикс), Room (комната), Calendar (адвент: фон `src/scenes/calendar.js`, дверки HTML в «пикселях сцены» `--p`). Мини-игры подключаются в `App.vue` → `play(n)`.
- **Игры:** план всех 22 игр и идеи секретов (записки, наряды) — `GAMES.md`. Игры в `src/games/` (компонент эмитит `win`/`exit`; новые игры — на `shared/useLevels.js` + `shared/LevelShell.vue`: уровни, звёзды, сохранение, меню), регистрируются в `GAMES` в `src/games/index.js`. После победы — `BoxScreen` (коробочка + записка из `src/data/notes.js`, фото в `src/assets/notes/`). Осколки ключа — `store.secrets` (`k1`…`k7`). Прогресс внутри игры — `gameSave(day)` из `store.js` (`reached` — с какого уровня продолжать, `stars[]` — лучшие ★); пройденная дверка открывает меню уровней игры (переигровка + «перечитать записку»), звёзды — `StarsRow.vue`. Тест игры: `?dev&screen=game&day=1`, коробочки: `?dev&screen=box&day=1`.
- Тест по датам: `?dev&now=2026-12-25` (или `…T09:00`) — `nowMs()`/`isUnlocked()` в `days.js`.
- `src/data/days.js` — 22 дня, игрушки, апгрейды комнаты; `src/store.js` — прогресс в localStorage.
- `prototype/` — старый прототип: сцена Стамбульского моста (горизонтальная; игра 23.12 — `games/BridgeGame.vue` со своей портретной сценой).
- Готовые игры: 1 `SnowGame`, 2 `GarlandGame`, 3 `StudyGame` (2048 «Сессия»: стикер → … → экзамен, телефон-сообщения от Нуркена, кофе = отмена; `MemoryGame` снята с календаря, файл остался), 4 `BridgeGame`, 5 `RoofGame` («По крышам», прыгалка вверх; `grow()` строит проходимую дорожку; лезем вдоль самой Галатской башни от двери до купола), снята: `PuzzleGame` (пятнашки из фото Ромы `src/assets/puzzle/r1..r5.jpg`, оригиналы — `tools/refs/puzzle_src/`; через 40 с — «собрать за меня» на 1★), 6 `CookieGame` (раскатать → формочка → духовка → цвет глазури → узор по точкам → посыпка; готовые печенья — картинки в `save.art`, в финале все на тарелке; R♥N на сердце), 7 `BakeryGame` («Пекарня Ромы» — она мечтает открыть свою: очередь действий Ромы, гости — зверята + Нуркен), снята: `QuizGame` (вопросы — `src/data/quiz.js`, первый вариант правильный), 8 `SnowballGame` (снежки по снеговикам из сугробов, Нуркена не трогать), 9 `SnowmanGame` (спор с Нуркеном: комы + пуговицы, руки, шарф; башня качается, в конце — шапка и нос). 11 `MergeGame` (слияние с физикой: игрушки в коробку, бусинка → … → звезда, секрет — сердце R♥N, красная линия, кот толкает). 10 `CatTrainGame` («Котопоезд», змейка), 12 `SaluteGame` (ритм-игра: `songNotes`/`playNote`/`hushMusic` из music.js, часы свои — играется и без звука). 13–22 (на `shared/kit.js` + `shared/GameShell.vue` — каркас с холстом, HUD и касаниями в координатах сцены): 13 `TangerineGame`, 14 `RinkGame`, 15 `FishGame`, 16 `BubbleGame`, 17 `MinesGame`, 18 `SnowboardGame`, 19 `RollGame`, 20 `PaintGame`, 21 `SuitcaseGame`, 22 `PlaneGame` — на пробе у Нуркена, что-то может быть заменено. С 02.01 сюжет — подготовка к приезду в Алматы. Новая игра → ещё и `LEVEL_N` в rewards.js. Бесконечный режим с очками и рекордом (`save.best`) — у «Сессии», «По крышам», «Пекарни», «Котопоезда», «Ёлочных шаров», мандаринов, пузырей, сноуборда, чемодана и самолёта: проп `endless-text` у LevelShell, в игре `g.ui.endless` и `g.over(score)`; открывается после всех уровней. Снятые («скучные») игры не удалять — это будущие бонусы (список в GAMES.md). Дни без игры открывают сразу коробочку. Мемори: карточки `src/assets/memory/cards/m1..m10.jpg` (360px, кроп вручную), подписи — `src/data/memory.js`; оригиналы фото — `tools/refs/memory_src/` (не публикуются). Записки на все 22 дня — `src/data/notes.js` (✎ = черновики, Нуркен правит; не только про встречу — просто тёплые слова). Пиксельные иконки вместо ✦♥◂▸ — `<PixIcon n=…>` / `<PixText :t=…>` (глобальные).

## Внешность героев (важно для Нуркена)
- **Нуркен:** на голову выше Ромы, худой. Вытянутый овал, острый подбородок, прямой нос, светлая кожа, узкие миндалевидные глаза (часто спокойные, «сонные»). Волосы почти чёрные, средней длины: сверху объём, чёлка мягко падает на лоб (пробор-шторка), по бокам короче.
- **Рома:** ниже, миниатюрная. Круглое мягкое лицо, светлая сияющая кожа, румяные щёки, тёмные миндалевидные глаза, ровные мягкие брови, полные губы (игривый «поцелуйчик» / нежная улыбка). Волосы длинные ниже груди, тёмно-каштановые с рыжеватым отливом, прямые, лёгкая волна на концах, прядь перекинута вперёд через плечо.
- **Генерация картинок (людей рисует ТОЛЬКО генератор, не CSS/SVG/процедурно/пикселизация фото):** `npm run gen -- <job> [--n 3] [--dry]` → `tools/imagegen/gen.mjs`. Задания — `tools/imagegen/jobs/*.json`, общий стиль — `tools/imagegen/style.txt`. Провайдер по умолчанию Gemini `gemini-nano-banana-3` (до 14 референсов), запасной OpenAI `gpt-image-2.6-sunburst` (/v1/images/edits, до 16). Ключи только в `.env.local` (gitignored), не печатать. Фото-референсы — `tools/refs/` (gitignored). Черновики → `art/drafts/` (gitignored). Одобренные Нуркеном ассеты → `src/assets/characters/` и дальше только переиспользуются; новые сцены генерировать с фото + одобренными ассетами. Массовую генерацию — только после одобрения портретов.
- **Утверждено (17.12):** портреты `src/assets/characters/nurken_portrait.jpg` и `roma_portrait.jpg` (вариант #3 обоих). Во всех новых генерациях — первым референсом. Задания листов: `sheet_*`, эмоций: `expr_*`.
- Кадры комикса из генератора кладутся в `src/assets/comic/art/panelN.*` — заменяют пиксельный кадр N, реплики остаются в HTML (`COMIC_PROMPTS.md`).
- **Комикс = портреты из реальных фото** (`src/assets/comic/*.png`), их делает `tools/portraits/build.py` (в .gitignore, там же кроп фото): маска фона → регионы лица/волос (полигоны в `regions.py`) → cel-тона в палитре игры → глаза/брови/рот по ориентирам `LM` вручную → контровой свет и обводка. Нарисованные «из головы» лица (`figure.js`) не похожи — пользователь отверг.
- Комиксы после игр: `src/data/comics.js` (реплики, кадры) → `screens/StoryComic.vue`, показ между игрой и коробочкой; тест `?dev&screen=story&day=5`. Первый — «Не жертвы маркетинга» (день 5). Генерация платная, денег мало: одна страница с несколькими кадрами за запрос, запуск — только с согласия Нуркена.
- Платье «день рождения» отвергнуто — не возвращать.

## Стиль
Референс — pixosly: тёмно-синие/фиолетовые тона, неоновый город в окнах, детальный аниме-пиксель. Игровые сцены — мелкие спрайты; комикс и обложка — крупнее и детальнее.

## Проверка
Превью в браузере в размере 375×812 (mobile), скриншоты. Прод-сборка: `npx vite build`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
