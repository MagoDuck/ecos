'use strict';
/*
 * Fonte em pixels do jogo, desenhada para ser fácil de ler em português: maiúsculas, minúsculas e acentos.
 * Cada letra é um desenho de até 9 linhas (# = pixel): as linhas 0 a 6 vão do topo das maiúsculas até a base,
 * e as linhas 7 e 8 são a "perna" de g, p, q, y. As letras acentuadas são montadas a partir da letra e do acento.
 * Para mudar uma letra, edite o desenho dela aqui embaixo.
 */
DG.PixelFont = {
  UP: 3, // linhas acima das maiúsculas (acentos)
  ROWS: 12,
  SPACE: 3,
  FALLBACK: '?',

  GLYPHS: {
    A: '.###. #...# #...# ##### #...# #...# #...#',
    B: '####. #...# #...# ####. #...# #...# ####.',
    C: '.###. #...# #.... #.... #.... #...# .###.',
    D: '####. #...# #...# #...# #...# #...# ####.',
    E: '##### #.... #.... ####. #.... #.... #####',
    F: '##### #.... #.... ####. #.... #.... #....',
    G: '.###. #...# #.... #.### #...# #...# .###.',
    H: '#...# #...# #...# ##### #...# #...# #...#',
    I: '### .#. .#. .#. .#. .#. ###',
    J: '..### ....# ....# ....# #...# #...# .###.',
    K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
    L: '#.... #.... #.... #.... #.... #.... #####',
    M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
    N: '#...# ##..# #.#.# #..## #...# #...# #...#',
    O: '.###. #...# #...# #...# #...# #...# .###.',
    P: '####. #...# #...# ####. #.... #.... #....',
    Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
    R: '####. #...# #...# ####. #.#.. #..#. #...#',
    S: '.#### #.... #.... .###. ....# ....# ####.',
    T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    U: '#...# #...# #...# #...# #...# #...# .###.',
    V: '#...# #...# #...# #...# #...# .#.#. ..#..',
    W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
    X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
    Z: '##### ....# ...#. ..#.. .#... #.... #####',

    a: '.... .... .##. ...# .### #..# .###',
    b: '#... #... ###. #..# #..# #..# ###.',
    c: '.... .... .### #... #... #... .###',
    d: '...# ...# .### #..# #..# #..# .###',
    e: '.... .... .##. #..# #### #... .###',
    f: '.## #.. ### #.. #.. #.. #..',
    g: '.... .... .### #..# #..# #..# .### ...# .##.',
    h: '#... #... ###. #..# #..# #..# #..#',
    i: '# . # # # # #',
    j: '..# ... ..# ..# ..# ..# ..# ..# ##.',
    k: '#... #... #..# #.#. ##.. #.#. #..#',
    l: '#. #. #. #. #. #. .#',
    m: '..... ..... ####. #.#.# #.#.# #.#.# #.#.#',
    n: '.... .... ###. #..# #..# #..# #..#',
    o: '.... .... .##. #..# #..# #..# .##.',
    p: '.... .... ###. #..# #..# #..# ###. #... #...',
    q: '.... .... .### #..# #..# #..# .### ...# ...#',
    r: '... ... #.# ##. #.. #.. #..',
    s: '.... .... .### #... .##. ...# ###.',
    t: '#.. #.. ### #.. #.. #.. .##',
    u: '.... .... #..# #..# #..# #..# .###',
    v: '..... ..... #...# #...# #...# .#.#. ..#..',
    w: '..... ..... #...# #.#.# #.#.# #.#.# .#.#.',
    x: '.... .... #..# #..# .##. #..# #..#',
    y: '.... .... #..# #..# #..# #..# .### ...# .##.',
    z: '.... .... #### ...# .##. #... ####',
    'ı': '. . # # # # #', // i sem pingo, para receber acento
    'ȷ': '... ... ..# ..# ..# ..# ..# ..# ##.',

    0: '.##. #..# #..# #..# #..# #..# .##.',
    1: '.#. ##. .#. .#. .#. .#. ###',
    2: '.##. #..# ...# ..#. .#.. #... ####',
    3: '.##. #..# ...# .##. ...# #..# .##.',
    4: '#..# #..# #..# #### ...# ...# ...#',
    5: '#### #... ###. ...# ...# #..# .##.',
    6: '.##. #... #... ###. #..# #..# .##.',
    7: '#### ...# ...# ..#. ..#. .#.. .#..',
    8: '.##. #..# #..# .##. #..# #..# .##.',
    9: '.##. #..# #..# .### ...# ...# .##.',

    '.': '. . . . . . #',
    ',': '.. .. .. .. .. .. .# #.',
    ':': '. . # . . # .',
    ';': '.. .. .# .. .. .. .# #.',
    '!': '# # # # # . #',
    '?': '.##. #..# ...# ..#. .#.. .... .#..',
    '-': '... ... ... ### ... ... ...',
    '+': '..... ..... ..#.. ..#.. ##### ..#.. ..#..',
    '*': '... ... #.# .#. #.# ... ...',
    '/': '...# ...# ..#. ..#. .#.. #... #...',
    '\\': '#... #... .#.. .#.. ..#. ...# ...#',
    '%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
    '(': '.# #. #. #. #. #. .#',
    ')': '#. .# .# .# .# .# #.',
    '[': '## #. #. #. #. #. ##',
    ']': '## .# .# .# .# .# ##',
    '<': '... ..# .#. #.. .#. ..# ...',
    '>': '... #.. .#. ..# .#. #.. ...',
    '=': '.... .... #### .... #### .... ....',
    "'": '# # . . . . .',
    '"': '#.# #.# ... ... ... ... ...',
    _: '.... .... .... .... .... .... ####',
    '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#',
    '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
    '…': '..... ..... ..... ..... ..... ..... #.#.#',
    '·': '. . . # . . .',
  },
  /** Acentos (marcas do Unicode): duas linhas acima da letra; a cedilha fica embaixo. */
  MARKS: {
    '\u0301': ['.#', '#.'], // agudo
    '\u0300': ['#.', '.#'], // grave
    '\u0302': ['.#.', '#.#'], // circunflexo
    '\u0303': ['.#.#', '#.#.'], // til
    '\u0308': ['...', '#.#'], // trema
    '\u0327': ['.#', '#.'], // cedilha
  },

  cache: new Map(), // caractere -> { w, px: [x, y, ...] }
  sheets: new Map(), // cor -> folha com as letras já pintadas

  /** Desenho de um caractere: largura e pixels acesos (y = 0 é o topo do espaço dos acentos). */
  glyph(ch) {
    let g = this.cache.get(ch);
    if (g) return g;
    const [base, ...marks] = [...ch.normalize('NFD')];
    const above = marks.some((m) => m !== '\u0327' && this.MARKS[m]);
    const src = this.GLYPHS[above && base === 'i' ? 'ı' : above && base === 'j' ? 'ȷ' : base] || this.GLYPHS[this.FALLBACK];
    const rows = src.split(' ');
    g = { w: rows[0].length, px: [] };
    let shift = 0;
    const put = (list, x0, y0) => list.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') g.px.push(x0 + x, y0 + y); });
    for (const m of marks) if (this.MARKS[m]) {
      // em letras estreitas (í) o acento é mais largo que a letra: abre espaço dos lados
      const mw = this.MARKS[m][0].length;
      if (mw > g.w) { shift = m === '\u0301' ? 0 : Math.floor((mw - g.w) / 2); g.w = mw; }
    }
    put(rows, shift, this.UP);
    for (const m of marks) {
      const k = this.MARKS[m];
      if (!k) continue;
      const upper = base >= 'A' && base <= 'Z';
      const x = m === '\u0301' ? Math.floor((g.w - k[0].length + 1) / 2) : Math.floor((g.w - k[0].length) / 2);
      put(k, x, m === '\u0327' ? this.UP + 7 : upper ? 0 : this.UP - 1);
    }
    this.cache.set(ch, g);
    return g;
  },

  /** Largura do texto em pixels de fonte (sem o espaço depois da última letra). */
  width(str) {
    let w = 0;
    for (const ch of String(str).normalize('NFC')) w += (ch === ' ' ? this.SPACE : this.glyph(ch).w) + 1;
    return Math.max(0, w - 1);
  },

  /** Folha de letras de uma cor; cada letra é pintada na primeira vez em que aparece. */
  sheet(color, z) {
    let s = this.sheets.get(color + z);
    if (!s) {
      if (this.sheets.size > 80) this.sheets.clear();
      const c = document.createElement('canvas');
      c.width = 256 * z;
      c.height = this.ROWS * 8 * z;
      s = { c, z, x: c.getContext('2d'), at: new Map(), nx: 0, ny: 0 };
      s.x.scale(z, z);
      s.x.fillStyle = color;
      this.sheets.set(color + z, s);
    }
    return s;
  },
  slot(s, ch, g) {
    let p = s.at.get(ch);
    if (p) return p;
    if (s.nx + g.w > 256) {
      s.nx = 0;
      s.ny += this.ROWS;
    }
    p = { x: s.nx, y: s.ny };
    for (let i = 0; i < g.px.length; i += 2) s.x.fillRect(p.x + g.px[i], p.y + g.px[i + 1], 1, 1);
    s.nx += g.w + 1;
    s.at.set(ch, p);
    return p;
  },

  /** Desenha o texto com o topo das maiúsculas em y. k = tamanho de cada pixel da fonte. */
  draw(ctx, str, x, y, color, k = 1) {
    // em escala quebrada (celular), letras ampliadas e suavizadas: senão alguns traços sairiam mais grossos que outros
    const t = ctx.getTransform().a * k, whole = Math.abs(t - Math.round(t)) < 0.001;
    const z = whole ? 1 : 4, s = this.sheet(color, z), smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = !whole;
    for (const ch of String(str).normalize('NFC')) {
      if (ch === ' ') {
        x += (this.SPACE + 1) * k;
        continue;
      }
      const g = this.glyph(ch), p = this.slot(s, ch, g);
      ctx.drawImage(s.c, p.x * z, p.y * z, g.w * z, this.ROWS * z, x, y - this.UP * k, g.w * k, this.ROWS * k);
      x += (g.w + 1) * k;
    }
    ctx.imageSmoothingEnabled = smooth;
  },
};
