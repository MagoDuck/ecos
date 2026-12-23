'use strict';
/* Mapa em tempo de execução: colisão, linha de visão, campo de fluxo (perseguição), exploração e minimapa. */
DG.Dungeon = class {
  constructor(data) {
    Object.assign(this, data);
    const n = this.W * this.H;
    this.blockers = new Uint8Array(n); // portas fechadas etc.
    this.explored = new Uint8Array(n);
    this.floorDeco = new Map();
    this.secretCellIndex = new Map();
    for (const s of this.secrets) for (const c of s.cells) this.secretCellIndex.set(c[1] * this.W + c[0], s);
    this.flow = new Int16Array(n);
    this.flowQueue = new Int32Array(n);
    this.flowTarget = -1;
    this.flowTimer = 0;
    this.canvas = null; // desenhado no primeiro render()
  }

  idx(x, y) {
    return y * this.W + x;
  }
  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.W && y < this.H;
  }
  isFloorCell(x, y) {
    return this.inBounds(x, y) && this.grid[y * this.W + x] === 1;
  }
  isSolidCell(x, y) {
    if (!this.inBounds(x, y)) return true;
    const i = y * this.W + x;
    return this.grid[i] !== 1 || this.blockers[i] !== 0;
  }
  solidAt(px, py) {
    return this.isSolidCell(Math.floor(px / 16), Math.floor(py / 16));
  }
  /** AABB (em pixels) colide com parede/porta fechada? */
  boxSolid(x, y, w, h) {
    const x0 = Math.floor(x / 16), y0 = Math.floor(y / 16);
    const x1 = Math.floor((x + w - 0.01) / 16), y1 = Math.floor((y + h - 0.01) / 16);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.isSolidCell(tx, ty)) return true;
    return false;
  }

  /** Linha de visão por amostragem (paredes e portas fechadas bloqueiam). */
  los(x0, y0, x1, y1) {
    const d = DG.dist(x0, y0, x1, y1);
    const steps = Math.ceil(d / 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  roomAt(px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    for (const r of this.rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r;
    return null;
  }

  /** Campo de distâncias (BFS) até o herói mais próximo, usado pelos inimigos para contornar paredes. */
  updateFlow(heroes, dt) {
    this.flowTimer -= dt;
    const from = heroes.map((p) => this.idx(Math.floor(p.x / 16), Math.floor((p.y - 3) / 16)));
    const t = from.join();
    if (t === this.flowTarget && this.flowTimer > 0) return;
    this.flowTarget = t;
    this.flowTimer = 0.4;
    const f = this.flow;
    f.fill(-1);
    const q = this.flowQueue;
    let qh = 0, qt = 0;
    for (const i of from) if (f[i] !== 0) {
      f[i] = 0;
      q[qt++] = i;
    }
    const W = this.W;
    while (qh < qt) {
      const c = q[qh++];
      const cd = f[c];
      if (cd > 60) continue;
      const x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (this.isSolidCell(nx, ny)) continue;
        const n = ny * W + nx;
        if (f[n] !== -1) continue;
        f[n] = cd + 1;
        q[qt++] = n;
      }
    }
  }
  /** Direção para descer no campo de fluxo a partir de (px,py). */
  flowDir(px, py) {
    const x = Math.floor(px / 16), y = Math.floor(py / 16);
    const here = this.flow[this.idx(x, y)];
    if (here <= 0) return null;
    let best = here, bx = 0, by = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (this.isSolidCell(nx, ny)) continue;
        if (dx && dy && (this.isSolidCell(x + dx, y) || this.isSolidCell(x, y + dy))) continue; // sem cortar quinas
        const v = this.flow[this.idx(nx, ny)];
        if (v >= 0 && v < best) { best = v; bx = dx; by = dy; }
      }
    if (!bx && !by) return null;
    // mira o centro do próximo tile
    return DG.norm((x + bx) * 16 + 8 - px, (y + by) * 16 + 8 - py);
  }

  explore(px, py, radius) {
    const cx = Math.floor(px / 16), cy = Math.floor(py / 16);
    const r2 = radius * radius;
    for (let y = cy - radius; y <= cy + radius; y++)
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (!this.inBounds(x, y)) continue;
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) this.explored[this.idx(x, y)] = 1;
      }
    const room = this.roomAt(px, py);
    if (room && !room.seen) {
      room.seen = true;
      for (let y = room.y - 1; y <= room.y + room.h; y++) for (let x = room.x - 1; x <= room.x + room.w; x++) if (this.inBounds(x, y)) this.explored[this.idx(x, y)] = 1;
    }
  }

  /** Abre uma passagem secreta (some a parede falsa) e redesenha só o pedaço do mapa que mudou. */
  openSecret(s) {
    if (s.open) return false;
    s.open = true;
    for (const c of s.cells) {
      this.grid[this.idx(c[0], c[1])] = 1;
      this.secretCellIndex.delete(this.idx(c[0], c[1]));
    }
    if (this.canvas) for (const c of s.cells) DG.Tiles.render(this, c[0] - 1, c[1] - 1, c[0] + 1, c[1] + 1);
    this.flowTimer = 0;
    return true;
  }

  render() {
    if (!this.canvas) DG.Tiles.render(this);
    return this.canvas;
  }
};
