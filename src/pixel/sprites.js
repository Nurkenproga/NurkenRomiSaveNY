// Пиксельные спрайты героев. Сетка 20 px в ширину, '.' — прозрачно.
// Контур дорисовывается автоматически.
  const OUTLINE = '#140e1c';
  const PAD_TOP = 7;  // место сверху под шапку Санты
  const GW = 20;
  const HALF = GW / 2;

  const SPRITES = {
    // ===== НУРКЕН =====  высокий и стройный: пушистые тёмные волосы, чёлка до бровей,
    // спокойные глаза, серый шарф, чёрный пуховик, белая футболка, широкие чёрные брюки, белые кроссы
    nurken: {
      headEnd: 16, legStart: 32,
      blinkRows: { 10: 'S', 11: 'K' },
      pal: {
        H: '#1c1411', h: '#433026', S: '#f6d6b8', B: '#f1b0a8', K: '#1d1218', e: '#3b2620', w: '#ffffff',
        m: '#c98078', W: '#eee8dc', P: '#17171c', q: '#0b0b0f', N: '#f3f3f3', n: '#b5b7c3'
      },
      head: [
          '.......HHHHHH.......',
          '.....HHHHHHHHHH.....',
          '....HHHHhHHhHHHH....',
          '...HHHhHHHHHhHHHH...',
          '...HHhHHHHHHHHhHH...',
          '..HHHHHHHHHHHHHHHH..',
          '..HHHHHHHHHHHHHHHH..',
          '..HHHHHHHHHHHHHHHH..',
          '..HHHHSHHHHHSSHHHH..',
          '..HHHSSSSSSSSSSHHH..',
          '..HHSSwKSSSSwKSSHH..',
          '..HSSSeeSSSSeeSSSH..',
          '...SSBSSSSSSSSBSS...',
          '....SSSSSSSSSSSS....',
          '.....SSSSmmSSSS.....',
          '.......SSSSSS.......'
      ],
      outfits: {
        // мост в Стамбуле: серый шарф, чёрный пуховик, белая футболка, широкие чёрные брюки
        puffer: {
          label: 'Мост · пуховик',
          pal: { G: '#6d707b', g: '#55585f', J: '#20263a', j: '#3a4566', d: '#121625' },
          rows: [
            '.....GGGGGGGGGG.....',
            '....JJGGGGGGggJJ....',
            '...JJJJJGGggJJJJJ...',
            '...JJdJJJjjJJJdJJ...',
            '...JJdJJJjjJJJdJJ...',
            '...jjddddjjddddjj...',
            '...JJdJJJjjJJJdJJ...',
            '...JJdJJJjjJJJdJJ...',
            '...jjddddjjddddjj...',
            '...JJdJJJjjJJJdJJ...',
            '...JJdJJJjjJJJdJJ...',
            '...jjddddjjddddjj...',
            '...JJdJJJjjJJJdJJ...',
            '....WWWWWWWWWWWW....',
            '....PPPPPPPPPPPP....',
            '....PPPPPPPPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '...PPPPPPqqPPPPPP...',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ]
        },
        // замшевый бомбер цвета карамели, белая футболка с принтом, чёрные широкие брюки
        bomber: {
          label: 'Бомбер',
          pal: { O: '#ae8758', o: '#c8a273', k: '#86663f', r: '#957548', W: '#efeae0', b: '#4a78c0', N: '#e8e4dc', n: '#a89f90' },
          rows: [
            '.....rrSSSSSSrr.....',
            '....OOrWWWWWWrOO....',
            '...OOOOWWWWWWOOOO...',
            '...OOkOWWbbWWOkOO...',
            '...OOkOWWbWWWOkOO...',
            '...OOkOWWWWWWOkOO...',
            '...oOkOWWWWWWOkOo...',
            '...oOkOWWWWWWOkOo...',
            '...OOkOWWWWWWOkOO...',
            '...OOkOWWWWWWOkOO...',
            '...OOkOWWWWWWOkOO...',
            '...OOkOWWWWWWOkOO...',
            '...rrkOWWWWWWOkrr...',
            '...SSOrrrWWrrrOSS...',
            '....WWWWWWWWWWWW....',
            '....PPPPPPPPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '...PPPPPPqqPPPPPP...',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ]
        },
        // горы: сине-серая ветровка с белым, такие же штаны, серебристые кроссы
        wind: {
          label: 'Горы · ветровка',
          pal: { Q: '#52708a', x: '#3e5569', V: '#f2f3f5', W: '#e9e6df', k: '#20242a', z: '#d9dde3', q: '#33485a', u: '#c8ccd4', N: '#e6e8ee', n: '#8a93a6' },
          rows: [
            '.....VVVSSSSVVV.....',
            '....VVVVWWWWVVVV....',
            '...VVVkVVzzVVkVVV...',
            '...VVVkVVzzVVkVVV...',
            '...QQVVVVzzVVVVQQ...',
            '...QQQVVVzzVVVQQQ...',
            '...QQQQVVzzVVQQQQ...',
            '...QxQQQVzzVQQQxQ...',
            '...QxQQQQzzQQQQxQ...',
            '...QxQQQQzzQQQQxQ...',
            '...QxQQQQzzQQQQxQ...',
            '...xxQQQQzzQQQQxx...',
            '...SSQQQQzzQQQQSS...',
            '....xxxxxxxxxxxx....',
            '....QQQQQQQQQQQQ....',
            '....QQQQQQQQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....QQQQQqqQQQQQ....',
            '....VVVVVuuVVVVV....',
            '....VVVVVuuVVVVV....',
            '....VVVVVuuVVVVV....',
            '....VVVVVuuVVVVV....',
            '....VVVVVuuVVVVV....',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ]
        }
      }
    },

    // ===== РОМА =====  длинные прямые тёмные волосы с пробором посередине,
    // пряди обрамляют лицо, карамельные кончики, миндалевидные глаза с ресничками,
    // мягкие щёчки, аккуратный подбородок, розовые губы
    roma: {
      headEnd: 16, legStart: 30, longHair: true,
      blinkRows: { 10: 'S', 11: 'K', 12: 'S' },
      pal: {
        H: '#2f1b14', h: '#4d2c1f', D: '#1c0f0b', a: '#7e4a31', A: '#a86a40',
        S: '#f4cca4', B: '#f2a19b', K: '#1d1218', w: '#ffffff', e: '#6a3d2a', m: '#c46a6e',
        N: '#1e1412', n: '#120b0a'
      },
      head: [
        '.......HHHHHH.......',  // 0
        '.....HHHHHHHHHH.....',
        '....HHHhHHHHhHHH....',
        '...HHHhHHHHHHhHHH...',
        '...HHhHHHHHHHHhHH...',
        '..HHhHHHHSSHHHHhHH..',  // 5 пробор посередине
        '..HHhHHHSSSSHHHhHH..',
        '..HHHHHSSSSSSHHHHH..',
        '..HHHHSSSSSSSSHHHH..',
        '..HHHSSSSSSSSSSHHH..',
        '..HHSSKKSSSSKKSSHH..',  // 10 большие карие глаза с бликом
        '..HHSSwKSSSSwKSSHH..',
        '..HHSSeeSSSSeeSSHH..',
        '..HHSBBSSSSSSBBSHH..',  //    румянец
        '..HHHSSSSmmSSSSHHH..',  //    губы
        '..HHHHSSSSSSSSHHHH..'   // 15
      ],
      outfits: {
        // мост в Стамбуле: короткий чёрный пуховик, коричневый верх и брюки, кремовая сумочка
        puffer: {
          label: 'Мост · пуховик',
          pal: { T: '#4f2c22', J: '#20263a', j: '#3a4566', d: '#121625', P: '#4a291f', q: '#2e1812', L: '#8e5a37', C: '#efe3cb', c: '#c9b691' },
          rows: [
            '..HHHHHHDSSDHHHHHH..',  // 16 шея
            '...HHJJTTTTTTJJHH...',
            '...HHJJJTTTTJJJHH...',
            '...JHHdJJjjJJdHHJ...',
            '...JHHdJJjjJJdHHJ...',  // 20
            '...jHaddddddddaHj...',
            '...JHadJJjjJJdaHJ...',
            '...JaAdJJjjJJdAaJ...',
            '...jjAddddddddAjj...',
            '...JJdJJJjjJJJdJJ...',  // 25
            '...SS.TTTTTTTT.SS...',
            '...SS.TTTTTTTT.SS...',
            '....PPPPPPPPPPPP....',
            '....PPPPPPPPPPPP....',
            '....PPPPPqqPPPPP....',  // 30
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',  // 35
            '....PPPPPqqPPPPP....',
            '...PPPPPPqqPPPPPP...',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ],
          overlay: [
            [13, 18, 'L'], [12, 19, 'L'], [11, 20, 'L'], [10, 21, 'L'], [9, 22, 'L'], [9, 23, 'L'], [8, 24, 'L'], [8, 25, 'L'],
            ...[5, 6, 7, 8].flatMap(x => [[x, 26, 'C'], [x, 27, x === 6 ? 'L' : 'C'], [x, 28, 'C'], [x, 29, 'c']])
          ]
        },
        // терраса: коричневое двубортное пальто с высоким воротником, голубые джинсы
        coat: {
          label: 'Терраса · пальто',
          pal: { O: '#4b3023', o: '#654031', k: '#2c1a13', u: '#1d110c', Q: '#6283b3', z: '#46638f', x: '#88a6cf' },
          rows: [
            '..HHHHOOooooOOHHHH..',  // 16 высокий воротник
            '...HHOOOooooOOOHH...',
            '...HOOOOOOkOOOOOH...',
            '...OOkOuOOkOuOkOO...',  //    пуговицы
            '...OOkOOOOkOOOkOO...',  // 20
            '...OOkOOOOkOOOkOO...',
            '...OOkOuOOkOuOkOO...',
            '...OOkOOOOkOOOkOO...',
            '...ooOOOOOkOOOOoo...',  //    хлястики на рукавах
            '...SSOOOOOkOOOOSS...',  // 25
            '.....OOOOOkOOOO.....',
            '....QQQQQQQQQQQQ....',  //    джинсы
            '....QQQQQQQQQQQQ....',
            '....QQQQQQQQQQQQ....',
            '....QxQQQzzQQQxQ....',  // 30
            '....QxQQQzzQQQxQ....',
            '....QQQQQzzQQQQQ....',
            '....QQQQQzzQQQQQ....',
            '....QQQQQzzQQQQQ....',
            '....QQQQQzzQQQQQ....',  // 35
            '....QQQQQzzQQQQQ....',
            '...QQQQQQzzQQQQQQ...',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ]
        },
        // прогулка: коричневая кожаная куртка, чёрный топ, розовый ремешок сумки
        leather: {
          label: 'Кожаная куртка',
          pal: { O: '#3b201b', o: '#5c342b', k: '#25120f', z: '#c9c9d1', T: '#151316', P: '#1b1719', q: '#0c0a0b', L: '#ecc9c1', l: '#c9a59c' },
          rows: [
            '..HHHHHHDSSDHHHHHH..',
            '...HHOOoTTTToOOHH...',
            '...HHOOOoTTzOOOHH...',
            '...OHHOOoTzOOOHHO...',
            '...OHHkOOOzOOkHHO...',
            '...oHaOOoOzOOOaHo...',
            '...OHaOOOOzOoOaHO...',
            '...OaAkOOOzOOkAaO...',
            '...OOAOOOOzOOOAOO...',
            '...SSOOOOOzOOOOSS...',
            '....OOOOOOzOOOOO....',
            '....PPPPPPPPPPPP....',
            '....PPPPPPPPPPPP....',
            '....PPPPPPPPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '....PPPPPqqPPPPP....',
            '...PPPPPPqqPPPPPP...',
            '...NNNNNN..NNNNNN...',
            '...nnnnnn..nnnnnn...'
          ],
          overlay: [[13, 18, 'L'], [12, 19, 'L'], [11, 20, 'L'], [10, 21, 'L'], [9, 22, 'L'], [9, 23, 'L'], [8, 24, 'L'], [8, 25, 'L'],
            ...[5, 6, 7, 8].flatMap(x => [[x, 26, 'L'], [x, 27, 'L'], [x, 28, 'l']])]
        },
        // горы: чёрная олимпийка, чёрные леггинсы, белые носки и кроссовки
        sport: {
          label: 'Горы · спорт',
          pal: { J: '#1a1a1f', j: '#2e2e36', z: '#70707c', P: '#141417', W: '#f0eee8', N: '#ecebe6', n: '#bdbbb3' },
          rows: [
            '..HHHHHHDSSDHHHHHH..',
            '...HHJJJjzzjJJJHH...',
            '...HHJJJJzJJJJJHH...',
            '...JHHJJJzJJJJHHJ...',
            '...JHHJJJzJJJJHHJ...',
            '...jHaJJJzJJJJaHj...',
            '...JHaJJJzJJJJaHJ...',
            '...JaAJJJzJJJJAaJ...',
            '...JJAJJJzJJJJAJJ...',
            '...SSJJJJzJJJJJSS...',
            '....JJJJJzJJJJJJ....',
            '.....PPPPPPPPPP.....',
            '.....PPPPPPPPPP.....',
            '.....PPPPPPPPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....PPPP..PPPP.....',
            '.....WWWW..WWWW.....',
            '....NNNNN..NNNNN....',
            '....nnnnn..nnnnn....'
          ]
        }
      }
    }
  };

  const HAT = {
    dy: -5,
    pal: { R: '#d8323e', r: '#9e1f2b', W: '#fbf7f0', w: '#d6cfc2' },
    grid: [
      '................WW..',
      '.............RRRWW..',
      '...........RRRRr....',
      '.........RRRRRRr....',
      '.......RRRRRRRRr....',
      '.....RRRRRRRRRRRr...',
      '....RRRRRRRRRRRRRr..',
      '..WWWWWWWWWWWWWWWW..',
      '..wWWwWWwWWwWWwWWw..'
    ]
  };

  const HEART = {
    pal: { R: '#ff4f6e', r: '#c92c4c', w: '#ffd1dc' },
    grid: ['.RR.RR.', 'RwRRRRR', 'RRRRRRr', '.RRRRr.', '..RRr..', '...r...']
  };

  function toCanvas(m) {
    const h = m.length, w = m[0].length;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (m[y][x]) { ctx.fillStyle = m[y][x]; ctx.fillRect(x, y, 1, 1); }
    }
    return cv;
  }

  // o: { blink, step (0|1|2), bob (0|1), lean (-1|0|1), hat }
  function resolve(name, outfit) {
    const base = SPRITES[name];
    if (!base.outfits) return base;
    const of = base.outfits[outfit] || Object.values(base.outfits)[0];
    return { ...base, pal: { ...base.pal, ...of.pal }, grid: base.head.concat(of.rows), overlay: of.overlay };
  }

  // вид со спины: лицо закрыто волосами, у Ромы длинные волосы по спине
  function toBack(def, rows) {
    for (let y = 0; y < def.headEnd; y++) for (let x = 0; x < GW; x++) {
      const c = rows[y][x];
      if (c === '.' || c === 'h') continue;
      rows[y][x] = (!def.longHair && y >= 14) ? 'S' : 'H';  // у парня видна шея
    }
    for (let y = def.headEnd; y < rows.length; y++) for (let x = 0; x < GW; x++) {
      if (rows[y][x] === 'j' && x > 6 && x < 13) rows[y][x] = 'J';
      if ('LCc'.includes(rows[y][x]) && y > 17) rows[y][x] = rows[y][x] === 'L' ? 'J' : rows[y][x];
    }
    if (def.longHair) {
      for (let y = def.headEnd; y <= 25; y++) for (let x = 5; x <= 14; x++) {
        if (rows[y][x] === '.') continue;
        const edge = y >= 24 ? (x % 2 ? 'a' : 'A') : (x === 7 || x === 12) && y > 18 ? 'h' : 'H';
        rows[y][x] = edge;
      }
    }
  }

  function buildSprite(def, o) {
    const rows = def.grid.map(r => r.padEnd(GW, '.').split(''));
    (def.overlay || []).forEach(([x, y, c]) => { rows[y][x] = c; });
    if (o.back) toBack(def, rows);
    const Hd = rows.length;
    const cw = GW + 2, ch = Hd + PAD_TOP + 2;
    const m = Array.from({ length: ch }, () => Array(cw).fill(null));
    const put = (x, y, c) => { if (y >= 0 && y < ch && x >= 0 && x < cw) m[y][x] = c; };

    const order = [];
    for (let y = def.headEnd; y < Hd; y++) order.push(y);
    for (let y = 0; y < def.headEnd; y++) order.push(y);

    for (const y of order) {
      for (let x = 0; x < GW; x++) {
        let c = rows[y][x];
        if (c === '.') continue;
        if (o.blink && def.blinkRows[y] && 'Kwe'.includes(c) && x > 3 && x < 16) c = def.blinkRows[y];
        let tx = x, ty = y;
        if (y < def.headEnd) { ty += o.bob || 0; tx += o.lean || 0; }
        if (o.step && y >= def.legStart) {
          if (o.step === 1 && x < HALF) ty--;
          if (o.step === 2 && x >= HALF) ty--;
        }
        put(tx + 1, ty + PAD_TOP + 1, def.pal[c]);
      }
    }

    if (o.hat) {
      HAT.grid.forEach((r, i) => {
        for (let x = 0; x < r.length; x++) {
          const c = r[x];
          if (c === '.') continue;
          put(x + 1 + (o.lean || 0), i + HAT.dy + (o.bob || 0) + PAD_TOP + 1, HAT.pal[c]);
        }
      });
    }

    const out = m.map(r => r.slice());
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      if (m[y][x]) continue;
      if ((m[y - 1] && m[y - 1][x]) || (m[y + 1] && m[y + 1][x]) || m[y][x - 1] || m[y][x + 1]) out[y][x] = OUTLINE;
    }
    const cv = toCanvas(out);
    cv.feetRow = PAD_TOP + Hd;
    return cv;
  }

  const cache = new Map();
  function getSprite(name, o = {}) {
    const key = [name, o.outfit || '', +!!o.back, +!!o.blink, o.step || 0, o.bob || 0, o.lean || 0, +!!o.hat].join('|');
    if (!cache.has(key)) cache.set(key, buildSprite(resolve(name, o.outfit), o));
    return cache.get(key);
  }

  let heartCanvas = null;
  function getHeart() {
    if (!heartCanvas) heartCanvas = toCanvas(HEART.grid.map(r => r.split('').map(c => c === '.' ? null : HEART.pal[c])));
    return heartCanvas;
  }

  const outfits = name => Object.entries(SPRITES[name].outfits || {}).map(([id, v]) => ({ id, label: v.label }));
  export const Pixel = { getSprite, getHeart, SPRITES, outfits, WIDTH: GW + 2 };
