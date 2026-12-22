'use strict';
/*
 * Autotile das paredes usando o Tileset.png original (19 colunas de tiles 16x16).
 * A peça de parede é escolhida pelos vizinhos que são PISO (4-vizinhança e, nos cantos, diagonais),
 * o que lida bem com paredes duplas e encontros de corredor.
 */
DG.Tiles = {
  VOID: 53,
  FLOOR: 40,
  FLOOR_VARIANTS: [41, 42, 59, 60, 61, 78, 79, 80, 66, 135],
  CIRCLE: [129, 130, 148, 149], // círculo 2x2 no piso (altar / alçapão)
  CIRCLE_CRACKED: [167, 168, 186, 187],

  // peças de parede (índices do Tileset.png)
  W: {
    top: [21, 22, 23, 22, 21], // piso abaixo: topo + face de tijolos
    bottom: [97, 98, 99, 98], // piso acima
    left: [39, 39, 39, 58, 77], // piso à direita
    right: [43, 43, 43, 62, 81], // piso à esquerda
    thinH: [173], // piso acima e abaixo
    thinV: [39], // piso dos dois lados
    tl: 20, tr: 24, bl: 96, br: 100, // cantos externos (piso só na diagonal)
    endL: 172, endR: 174, endT: 139, endB: 177,
    pillar: 28,
    crackV: 58, crackH: 45, // paredes rachadas (passagem secreta)
  },

  wallTile(isFloor, x, y, seed) {
    const n = isFloor(x, y - 1), s = isFloor(x, y + 1), w = isFloor(x - 1, y), e = isFloor(x + 1, y);
    const W = this.W;
    const v = (arr) => arr[Math.floor(DG.hash2(x, y, seed) * arr.length)];
    const count = n + s + w + e;
    if (count === 4) return W.pillar;
    if (count === 3) {
      if (!e) return W.endL; // parede continua para a direita
      if (!w) return W.endR; // continua para a esquerda
      if (!s) return W.endT; // continua para baixo
      return W.endB; // continua para cima
    }
    if (n && s) return v(W.thinH);
    if (w && e) return v(W.thinV);
    if (s && e) return W.br; // canto côncavo
    if (s && w) return W.bl;
    if (n && e) return W.tr;
    if (n && w) return W.tl;
    if (s) return v(W.top);
    if (n) return v(W.bottom);
    if (e) return v(W.left);
    if (w) return v(W.right);
    // só diagonais
    if (isFloor(x + 1, y + 1)) return W.tl;
    if (isFloor(x - 1, y + 1)) return W.tr;
    if (isFloor(x + 1, y - 1)) return W.bl;
    if (isFloor(x - 1, y - 1)) return W.br;
    return this.VOID;
  },

  floorTile(x, y, seed) {
    const h = DG.hash2(x, y, seed + 17);
    if (h < 0.13) return this.FLOOR_VARIANTS[Math.floor(DG.hash2(x, y, seed + 3) * this.FLOOR_VARIANTS.length)];
    return this.FLOOR;
  },

  /** Pré-renderiza o mapa num canvas: inteiro na primeira vez, depois só o retângulo de tiles pedido. */
  render(dun, x0 = 0, y0 = 0, x1 = dun.W - 1, y1 = dun.H - 1) {
    let c = dun.canvas;
    if (!c) {
      c = document.createElement('canvas');
      c.width = dun.W * 16;
      c.height = dun.H * 16;
    }
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#100d18';
    ctx.fillRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
    const isFloor = (x, y) => (dun.isFloorCell(x, y) ? 1 : 0);
    // para a parede falsa o túnel atrás dela não existe: assim ela fica igual às paredes vizinhas
    const looksFloor = (x, y) => (dun.isFloorCell(x, y) && !dun.tunnel[y * dun.W + x] ? 1 : 0);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const g = dun.grid[y * dun.W + x];
        let id;
        if (g === 1) id = dun.floorDeco.get(y * dun.W + x) ?? this.floorTile(x, y, dun.seed);
        else if (g === 2) {
          // o piso sob portas conta como piso para o autotile
          const sc = dun.secretCellIndex.get(y * dun.W + x);
          id = this.wallTile(sc ? looksFloor : isFloor, x, y, dun.seed);
          if (sc && sc.kind === 'crack') id = sc.orient === 'V' ? this.W.crackV : this.W.crackH;
        } else id = this.VOID;
        DG.Gfx.tile(ctx, id, x * 16, y * 16);
      }
    dun.canvas = c;
    return c;
  },
};
