'use strict';
/*
 * Construtor dos andares: transforma a planta de layouts.js na grade do mapa.
 * Grade: 0 = vazio (preto), 1 = piso, 2 = parede.
 * Não há sorteio de salas nem de caminhos: o mesmo andar sai sempre igual.
 */
DG.Generator = {
  COL: 21, // tamanho de cada casa da malha, em tiles
  ROW: 18,
  W: 153,
  H: 114,

  /** Semente fixa do andar (variação de piso, móveis, inimigos e armadilhas). */
  seedOf(floor) {
    return 7001 + floor * 100003;
  },

  build(floor) {
    const plan = DG.LAYOUTS[floor];
    const { W, H } = this;
    const seed = this.seedOf(floor);
    const rng = new DG.RNG(seed);
    const grid = new Uint8Array(W * H);
    const idx = (x, y) => y * W + x;
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[idx(x, y)]);

    // ---------- 1. Salas ----------
    const rooms = [];
    const byName = {};
    for (const name in plan.rooms) {
      const [col, row, w, h, type, depth, o = {}] = plan.rooms[name];
      const x = 3 + Math.floor(col * this.COL + (this.COL - w) / 2) + (o.dx || 0);
      const y = 3 + Math.floor(row * this.ROW + (this.ROW - h) / 2) + (o.dy || 0);
      const secret = type === 'vault' || type === 'cache' || type === 'lair';
      const r = {
        id: rooms.length, name, x, y, w, h, depth, secret, hasKey: !!o.key,
        type: secret ? 'secret' : type, reward: secret ? type : null,
        cx: x + Math.floor(w / 2) - 1, cy: y + Math.floor(h / 2) - 1, // âncora 2x2 (centro da sala)
      };
      rooms.push(r);
      byName[name] = r;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[idx(i, j)] = 1;
      if (type === 'hall')
        for (const j of [y + 2, y + h - 3]) for (let i = x + 3; i < x + w - 2; i += 4) grid[idx(i, j)] = 2; // pilares
    }

    // ---------- 2. Corredores ----------
    const halls = [];
    for (const [a, b, mode] of plan.halls) {
      const cells = this.path(byName[a], byName[b], mode);
      halls.push({ a: byName[a], b: byName[b], cells });
      for (const [x, y] of cells) grid[idx(x, y)] = 1;
    }

    // ---------- 3. Passagens secretas ----------
    // a parede falsa fica no contorno de cada sala comum (ou da primeira sala, se as duas forem secretas)
    const tunnel = new Uint8Array(W * H); // túneis escondidos
    const secrets = plan.secrets.map(([an, bn, kind, leverRoom], id) => {
      const a = byName[an], b = byName[bn];
      const path = this.path(a, b);
      const walls = [];
      for (const r of [a, b]) if (!r.secret || (r === a && b.secret)) walls.push(...path.filter((c) => this.onRing(r, c[0], c[1])));
      const isWall = new Set(walls.map((c) => idx(c[0], c[1])));
      const inner = path.filter((c) => !isWall.has(idx(c[0], c[1])));
      for (const [x, y] of inner) { grid[idx(x, y)] = 1; tunnel[idx(x, y)] = 1; }
      // túnel e suas paredes, fora do contorno das salas: a névoa cobre isto por completo até ser visto
      const near = (r, x, y) => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h;
      const hide = new Map();
      for (const [x, y] of path) for (let k = 0; k < 9; k++) {
        const i = x + (k % 3) - 1, j = y + ((k / 3) | 0) - 1;
        if (!near(a, i, j) && !near(b, i, j)) hide.set(idx(i, j), [i, j]);
      }
      const [cx] = walls[0];
      const r = !a.secret || b.secret ? a : b;
      return {
        id, kind, a: a.id, b: b.id, cells: walls, path, hide: [...hide.values()], open: false, hp: 4, // hp: golpes para quebrar
        orient: cx < r.x || cx >= r.x + r.w ? 'V' : 'H',
        lever: leverRoom ? byName[leverRoom].id : null,
      };
    });
    // paredes em volta de todo piso; as paredes falsas ficam fechadas
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (grid[idx(x, y)]) continue;
        for (let k = 0; k < 9; k++) if (get(x + (k % 3) - 1, y + ((k / 3) | 0) - 1) === 1) { grid[idx(x, y)] = 2; break; }
      }

    // ---------- 4. Portas ----------
    const bossRoom = rooms.find((r) => r.type === 'boss');
    const start = rooms.find((r) => r.type === 'start');
    const doors = [];
    const addDoor = (r, cells, extra) => {
      const [x, y] = cells[0];
      const side = y < r.y ? 'top' : y >= r.y + r.h ? 'bottom' : x < r.x ? 'left' : 'right';
      doors.push({ cells, side, orient: side === 'top' || side === 'bottom' ? 'H' : 'V', room: r.id, ...extra });
    };
    const entrance = halls.find((h) => h.a === bossRoom || h.b === bossRoom);
    addDoor(bossRoom, entrance.cells.filter((c) => this.onRing(bossRoom, c[0], c[1])), { locked: true, boss: true });
    for (const h of halls) {
      // portas comuns (abrem ao se aproximar)
      if (h === entrance || !rng.chance(0.45)) continue;
      const r = rng.chance(0.5) || h.b === start ? h.a : h.b;
      if (r !== start) addDoor(r, h.cells.filter((c) => this.onRing(r, c[0], c[1])), { locked: false });
    }

    return { floor, seed, W, H, grid, rooms, halls, start, bossRoom, secrets, tunnel, doors };
  },

  /** A célula está no contorno (parede) da sala? */
  onRing(r, x, y) {
    const inX = x >= r.x && x < r.x + r.w, inY = y >= r.y && y < r.y + r.h;
    return (inX && (y === r.y - 1 || y === r.y + r.h)) || (inY && (x === r.x - 1 || x === r.x + r.w));
  },

  /** Células (fora das salas) de um corredor de 2 tiles de largura entre a e b. */
  path(a, b, mode) {
    const out = new Map();
    const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    const put = (x, y) => {
      for (let j = y; j < y + 2; j++) for (let i = x; i < x + 2; i++) if (!inside(a, i, j) && !inside(b, i, j)) out.set(j * this.W + i, [i, j]);
    };
    const line = (x0, y0, x1, y1) => {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) put(x, y);
    };
    if (mode === 'h') { line(a.cx, a.cy, b.cx, a.cy); line(b.cx, a.cy, b.cx, b.cy); return [...out.values()]; }
    if (mode === 'v') { line(a.cx, a.cy, a.cx, b.cy); line(a.cx, b.cy, b.cx, b.cy); return [...out.values()]; }

    // lado a lado (horizontal) ou uma sobre a outra (vertical)?
    const horiz = a.x + a.w <= b.x || b.x + b.w <= a.x;
    const lo = (r) => (horiz ? r.y : r.x) + 1; // faixa em que a boca do corredor cabe na parede da sala
    const hi = (r) => (horiz ? r.y + r.h : r.x + r.w) - 3;
    let pa, pb; // posição do corredor na parede de cada sala
    if (mode === '~') { pa = lo(a); pb = hi(b); }
    else if (mode === '~~') { pa = hi(a); pb = lo(b); }
    else {
      const l = Math.max(lo(a), lo(b)), h = Math.min(hi(a), hi(b));
      if (l <= h) pa = pb = (l + h) >> 1;
      else { pa = DG.clamp(l, lo(a), hi(a)); pb = DG.clamp(h, lo(b), hi(b)); }
    }
    const [first, second] = horiz ? (a.x < b.x ? [a, b] : [b, a]) : a.y < b.y ? [a, b] : [b, a];
    const end = horiz ? first.x + first.w : first.y + first.h, begin = horiz ? second.x : second.y;
    const mid = ((end + begin) >> 1) - 1;
    const pf = first === a ? pa : pb, ps = first === a ? pb : pa;
    if (horiz) { line(end, pf, mid, pf); line(mid, pf, mid, ps); line(mid, ps, begin - 2, ps); }
    else { line(pf, end, pf, mid); line(pf, mid, ps, mid); line(ps, mid, ps, begin - 2); }
    return [...out.values()];
  },
};
