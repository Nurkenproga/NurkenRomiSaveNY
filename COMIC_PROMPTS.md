# Промпты для иллюстраций комикса

У Claude в этом проекте нет генерации изображений, поэтому кадры генерируются во внешнем сервисе, который принимает **ваши фото как референс**. Подойдёт любой из этих (выбирай тот, где лучше держится сходство):

- **ChatGPT** (генерация картинок): прикрепляешь фото прямо в чат.
- **Google Gemini** (генерация картинок): тоже фото в чат, хорошо держит лицо между кадрами.
- **Midjourney**: фото как character/omni reference.

Текст в картинках НЕ генерируем: реплики и подписи добавляет сайт (HTML), так буквы остаются чёткими.

## Как вставить в сайт

1. Сохрани готовые кадры как `panel1.png`, `panel2.png`, `panel3.png`, `panel4.png` (подойдут `.jpg` и `.webp`).
2. Положи их в `src/assets/comic/art/`.
3. Готово: комикс сам покажет их вместо пиксельных кадров. Пузыри с текстом встанут поверх. Если какой-то кадр не положить, на его месте останется старый.

Формат: горизонтальный **3:2** (например 1536×1024), кадр 3 можно **16:9**.

---

## Шаг 1. Лист персонажей (сначала только это)

Прикрепи 2–3 фото, где лица хорошо видно (фото у гор, фото у зеркала, селфи Ромы). Промпт:

```
Using the attached photos as strict identity reference, create a character reference sheet of these two real people (the young man and the young woman) in high-quality modern pixel art — detailed indie graphic-novel pixel art with small, fine pixels, soft cinematic lighting, harmonious dark blue/violet palette with warm and cyan accent lights.

For each person: a front head-and-shoulders portrait, a 3/4 view, and a neutral full-body pose, on a plain dark navy background.

Preserve their real identities exactly: face shape, forehead, eye shape and spacing, eyebrows, nose, lips, jawline, hairline and hairstyle, skin tone. Do not beautify, do not make them anime, do not change their age.

Him: tall and slim, long oval face, pointed chin, straight neat nose, narrow almond-shaped eyes, calm almost sleepy look; dark brown, almost black hair of medium length with volume on top, soft fringe falling on the forehead, shorter on the sides.
Her: shorter and petite, about a head shorter than him; round soft face, bright light skin, rosy cheeks, dark almond-shaped eyes, straight soft eyebrows, full lips; long straight dark-chestnut hair below the chest with a warm reddish sheen, slight wave at the ends, one part draped forward over her shoulder.

No text, no letters, no watermark.
```

**Проверка:** узнаёте себя? Если нет, напиши генератору, что именно не так («nose too wide», «her face should be rounder», «his hair is too short on top») и повтори. Дальше иди только с листом, на котором вы точно похожи. Сохрани его.

---

## Шаг 2. Кадры

В каждый запрос прикрепляй **одобренный лист персонажей + 1–2 исходных фото**. В начало каждого промпта вставляй этот общий блок:

```
Use the attached character sheet and photos as strict identity reference — these exact two real people, same faces, same hair, recognizable in every frame. High-quality modern pixel art, detailed indie pixel-art graphic novel, small fine pixels, rich atmospheric night lighting, deep blue and violet palette with neon city glow, cyan rim light and warm lamp light. Cinematic composition like a frame from an animated film. No text, no letters, no speech bubbles, no watermark. Landscape 3:2.
```

### Кадр 1. Алматы, 20 декабря: он принёс ёлку
```
Night, a cozy small apartment in Almaty. The young man (him) stands by a big window holding a fresh undecorated, bare Christmas fir tree, snowflakes melting on his dark hair and shoulders. He smiles softly, a little proud. Behind the window: night Almaty — the snowy Zailiyskiy Alatau mountains under moonlight, the Kok-Tobe TV tower with a red light, a carpet of warm city lights below, falling snow. Warm floor lamp on the left, bookshelf, cool blue moonlight from the window. Medium shot, slightly low angle.
```

### Кадр 2. Стамбул, то же время: она видит голую ёлку
```
Night in Istanbul. The young woman (her) stands on a balcony with a glass railing, looking at her phone screen with a playful, slightly mischievous smile and raised eyebrow, as if saying "a bald tree? no way". Behind her: the Bosphorus, the illuminated Bosphorus Bridge with colorful LED lights reflected in dark water, the silhouette of a mosque with glowing minarets. Light snow in the air. The phone screen lights her face with cool cyan light, city lights give a warm rim light on her hair. Medium close-up, camera at shoulder height.
```

### Кадр 3. Видеозвонок: 12 дней до Нового года, 22 до встречи
```
A split-screen comic frame divided by a diagonal line. Left half: the young man in the Almaty apartment, warm lamp light, the bare fir tree behind him, holding his phone and looking at it with a soft, slightly sad smile. Right half: the young woman in Istanbul at night, bokeh city lights behind her, holding her phone, looking at the screen with a gentle, warm, missing-you expression. Both faces lit by phone screens. Same characters as before, consistent faces. Landscape 16:9.
```

### Кадр 4. «Операция Новый год начинается!»
```
Close-up of the young woman (her), determined and happy: a confident warm smile, eyes shining, chin slightly up, one hand making a small fist of determination. Dramatic manga-style radial light rays in deep blue and violet behind her, sparkles and tiny stars, pink and cyan rim lights on her hair and cheek. Her long chestnut hair flows over her shoulder. Energetic, heartwarming, cinematic. Face must be clearly recognizable.
```

---

## Финальная проверка (из ТЗ)
1. Похожи ли персонажи на фото? В каждом кадре?
2. Одинаковые ли лица во всех кадрах?
3. Пиксель-арт детальный, без огромных квадратов и Minecraft-стиля?
4. Красиво ли?

Если хоть на один вопрос ответ «нет», перегенерируй кадр с уточнением, что исправить.
