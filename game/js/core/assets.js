'use strict';
/*
 * Catálogo e carregador de recursos.
 * Todos os arquivos são lidos diretamente das pastas originais do pacote (nada é copiado).
 */
DG.ASSET_ROOT = '../';

DG.PATH = (() => {
  const T = '2 Dungeon Tileset/';
  const AO = T + '3 Animated objects/';
  return {
    tileset: T + '1 Tiles/Tileset.png',
    heroes: { archer: '1 Characters/1/', knight: '1 Characters/2/', mage: '1 Characters/3/' },
    enemies: {
      rat: '3 Dungeon Enemies/1/',
      goblin: '3 Dungeon Enemies/2/',
      orc: '3 Dungeon Enemies/3/',
      shaman: '3 Dungeon Enemies/4/',
    },
    fx: {
      arrow: '1 Characters/Other/Arrow.png',
      fireball: '1 Characters/Other/Fireball.png',
      efireball: '3 Dungeon Enemies/Other/Fireball.png',
      shadow: '1 Characters/Other/Shadow.png',
      blood_D: '1 Characters/Other/D_Blood.png',
      blood_S: '1 Characters/Other/S_Blood.png',
      blood_U: '1 Characters/Other/U_Blood.png',
      eblood_D: '3 Dungeon Enemies/Other/D_Blood.png',
      eblood_S: '3 Dungeon Enemies/Other/S_Blood.png',
      eblood_U: '3 Dungeon Enemies/Other/U_Blood.png',
    },
    anim: {
      bigDoorH: AO + 'BigDoor_D.png', // porta dupla deitada (passagem norte/sul)
      bigDoorV: AO + 'BigDoor_S.png', // porta dupla em pé (passagem leste/oeste)
      chest1: AO + 'Chest1_D.png',
      chest2: AO + 'Chest2_D.png',
      spikes: AO + 'Spikes.png',
      fire: AO + 'Fire1.png',
      lever: AO + 'Lever1.png',
      trapdoor: AO + 'Trapdoor_D.png',
    },
    obj: (folder, n) => `${T}2 Objects/${folder}/${n}.png`,
    gui: {
      panel: (n) => `4 GUI/1 Interface/TileMap${n}.png`,
      bars: '4 GUI/4 Bars/BarsMap.png',
      buttons: '4 GUI/2 Buttons/ButtonsMap.png',
      buttons2: '4 GUI/2 Buttons/ButtonsMap2.png',
      icons: (n) => `4 GUI/3 Icons/Iconset${n}.png`,
      logo: '4 GUI/6 Logo/1.png',
      fog: '4 GUI/Fog.png',
      font: '4 GUI/TinyFontCraftpixPixel.otf',
    },
  };
})();

/** Animações dos personagens/inimigos: quadros de 32x32, direções D (baixo), S (lado, olhando p/ esquerda), U (cima). */
DG.CHAR_ANIMS = { Idle: 4, Walk: 6, Attack: 4, Hurt: 2, Death: 8 };
DG.CHAR_DIRS = ['D', 'S', 'U'];

/** Quantidade de arquivos por pasta de objetos (todos são carregados para decoração). */
DG.OBJ_COUNTS = {
  Blockage: 8,
  Bookshelf: 12,
  'Bookshelf decor': 40,
  Boxes: 16,
  Chairs: 14,
  Doors: 4,
  Other: 44,
  Tables: 8,
  Torches: 8,
  Trapdoors: 6,
};

DG.Assets = {
  images: {},
  total: 0,
  loaded: 0,
  failed: [],
  fontFamily: 'monospace',

  list() {
    const P = DG.PATH;
    const out = [P.tileset];
    const strips = (base) => {
      for (const d of DG.CHAR_DIRS) for (const a in DG.CHAR_ANIMS) out.push(`${base}${d}_${a}.png`);
    };
    Object.values(P.heroes).forEach(strips);
    Object.values(P.enemies).forEach(strips);
    out.push(...Object.values(P.fx), ...Object.values(P.anim));
    for (const [folder, n] of Object.entries(DG.OBJ_COUNTS)) for (let i = 1; i <= n; i++) out.push(P.obj(folder, i));
    for (const n of [1, 3, 4, 5, 6, 7]) out.push(P.gui.panel(n));
    for (let n = 1; n <= 7; n++) out.push(P.gui.icons(n));
    out.push(P.gui.bars, P.gui.buttons, P.gui.buttons2, P.gui.logo, P.gui.fog);
    return out;
  },

  load(onProgress) {
    const paths = this.list();
    this.total = paths.length + 1; // +1 fonte
    const step = () => onProgress && onProgress(this.loaded / this.total);
    const imgs = paths.map(
      (p) =>
        new Promise((resolve) => {
          const im = new Image();
          const url = encodeURI(DG.ASSET_ROOT + p);
          let tries = 0;
          im.onload = () => {
            this.loaded++;
            step();
            resolve();
          };
          im.onerror = () => {
            // hospedagens como o GitHub Pages às vezes respondem 503 de passagem: tenta de novo
            if (++tries <= 3) {
              setTimeout(() => (im.src = url + (url.includes('?') ? '&' : '?') + 'r=' + tries), 400 * tries);
              return;
            }
            this.failed.push(p);
            this.loaded++;
            step();
            resolve();
          };
          im.src = url;
          this.images[p] = im;
        })
    );
    return Promise.all([...imgs, this.loadFont().then(() => { this.loaded++; step(); })]);
  },

  /** Fonte do pacote. Navegadores bloqueiam fontes via file:// — nesse caso usa a cópia embutida (font_fallback.js). */
  async loadFont() {
    const tryFace = async (src) => {
      const face = new FontFace('CraftpixTiny', src);
      await face.load();
      document.fonts.add(face);
      this.fontFamily = 'CraftpixTiny';
    };
    try {
      await tryFace(`url("${encodeURI(DG.ASSET_ROOT + DG.PATH.gui.font)}")`);
      return;
    } catch (e) {
      /* tenta a cópia embutida */
    }
    try {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'js/data/font_fallback.js';
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
      if (DG.FONT_DATA_URL) await tryFace(`url(${DG.FONT_DATA_URL})`);
    } catch (e) {
      console.warn('Fonte em pixel indisponível; usando monospace.');
    }
  },

  get(p) {
    return this.images[p];
  },
  obj(folder, n) {
    return this.images[DG.PATH.obj(folder, n)];
  },
  /** Faixa de animação de personagem: base = pasta, dir = D|S|U, anim = Idle|Walk... */
  strip(base, dir, anim) {
    return this.images[`${base}${dir}_${anim}.png`];
  },
};
