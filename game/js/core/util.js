'use strict';
/* Utilidades gerais: namespace global, matemática, RNG determinístico e texto. */
const DG = (window.DG = {});

DG.TILE = 16;
DG.VERSION = '1.0.0';

DG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
DG.lerp = (a, b, t) => a + (b - a) * t;
DG.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
DG.dist2 = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
DG.norm = (x, y) => {
  const l = Math.hypot(x, y);
  return l > 0.0001 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
};
DG.angleDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
DG.approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
/** Pixels reais por pixel do mundo (a escala inteira da tela) e arredondamento para pixel real. */
DG.PX = 1;
DG.snap = (v) => Math.round(v * DG.PX) / DG.PX;
DG.rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Gerador pseudo-aleatório com semente (mulberry32) para mapas reproduzíveis. */
DG.RNG = class {
  constructor(seed) {
    this.s = (seed >>> 0) || 1;
  }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a, b) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  range(a, b) {
    return a + this.next() * (b - a);
  }
  chance(p) {
    return this.next() < p;
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  /** entries: [[valor, peso], ...] */
  weighted(entries) {
    let total = 0;
    for (const e of entries) total += e[1];
    let r = this.next() * total;
    for (const e of entries) {
      r -= e[1];
      if (r <= 0) return e[0];
    }
    return entries[entries.length - 1][0];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
};

/** RNG de jogabilidade (combate, loot). Os mapas usam RNGs próprios com semente. */
DG.rand = new DG.RNG(Date.now() ^ 0x5bd1e995);

/** Hash determinístico de coordenadas (variações de piso). */
DG.hash2 = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** A fonte em pixel do pacote só possui maiúsculas sem acento. */
DG.txt = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

DG.fmt = (n) => Math.round(n).toLocaleString('pt-BR');
