'use strict';
/*
 * Campo de visão do herói (sombras projetadas pelas paredes).
 * A cada quadro: junta as bordas entre células opacas (paredes, portas fechadas) e livres perto da tela,
 * lança raios do olho do herói para cada ponta dessas bordas e monta o polígono do que ele enxerga.
 * O polígono é "estrelado" a partir do olho, então testar se um ponto é visível é uma busca binária por ângulo.
 */
DG.VisionGroup = class {
  /** O que os heróis enxergam juntos (um DG.Vision para cada herói de pé). */
  constructor() {
    this.list = [];
  }
  get ready() {
    return this.list.length > 0 && this.list[0].ang.length >= 3;
  }
  sees(x, y) {
    return this.list.some((v) => v.sees(x, y));
  }
  seesActor(e) {
    return this.list.some((v) => v.seesActor(e));
  }
  cut(ctx, cx, cy) {
    for (const v of this.list) v.cut(ctx, cx, cy);
  }
};

DG.Vision = class {
  constructor() {
    this.ox = 0;
    this.oy = 0;
    this.ang = []; // ângulo de cada vértice (ordenado)
    this.px = [];
    this.py = [];
    this.litWalls = []; // células opacas cuja face o herói enxerga [x, y, ...]
    this.litRects = []; // pedaços dessas células que estão à vista, em pixels do mundo [x, y, w, h, ...]
  }

  /** Recalcula a visão a partir de (ox, oy), considerando o retângulo (bx, by, bw, bh) do mundo. */
  compute(dun, ox, oy, bx, by, bw, bh) {
    this.ox = ox;
    this.oy = oy;
    const op = (x, y) => dun.isSolidCell(x, y);
    const x0 = Math.max(0, Math.floor(bx / 16) - 1), y0 = Math.max(0, Math.floor(by / 16) - 1);
    const x1 = Math.min(dun.W, Math.ceil((bx + bw) / 16) + 1), y1 = Math.min(dun.H, Math.ceil((by + bh) / 16) + 1);

    // bordas opaco/livre, unidas quando seguidas na mesma linha e cortadas na moldura: o ponto em que uma
    // parede sai da tela também precisa de um raio (sem isso, corredores que saem da tela ficavam escuros)
    const L = bx, T = by, R = bx + bw, B = by + bh;
    const seg = [];
    const add = (ax, ay, cx, cy) => {
      if (cx < L || ax > R || cy < T || ay > B) return;
      seg.push(Math.max(ax, L), Math.max(ay, T), Math.min(cx, R), Math.min(cy, B));
    };
    for (let y = y0; y <= y1; y++) {
      let run = -1;
      for (let x = x0; x <= x1; x++) {
        const edge = x < x1 && op(x, y) !== op(x, y - 1);
        if (edge && run < 0) run = x;
        else if (!edge && run >= 0) {
          add(run * 16, y * 16, x * 16, y * 16);
          run = -1;
        }
      }
    }
    for (let x = x0; x <= x1; x++) {
      let run = -1;
      for (let y = y0; y <= y1; y++) {
        const edge = y < y1 && op(x, y) !== op(x - 1, y);
        if (edge && run < 0) run = y;
        else if (!edge && run >= 0) {
          add(x * 16, run * 16, x * 16, y * 16);
          run = -1;
        }
      }
    }
    // moldura (garante um polígono fechado)
    seg.push(L, T, R, T, R, T, R, B, R, B, L, B, L, B, L, T);

    // um raio para cada ponta (e dois quase rentes, para passar pelos cantos)
    const n = seg.length / 4;
    const angles = [];
    const seen = new Set();
    for (let i = 0; i < seg.length; i += 2) {
      const ex = seg[i], ey = seg[i + 1];
      const k = ex * 100003 + ey;
      if (seen.has(k)) continue;
      seen.add(k);
      const a = Math.atan2(ey - oy, ex - ox);
      angles.push(a - 0.00015, a, a + 0.00015);
    }
    const pts = [];
    for (const a of angles) {
      const dx = Math.cos(a), dy = Math.sin(a);
      let best = Infinity;
      for (let s = 0; s < n; s++) {
        const ax = seg[s * 4], ay = seg[s * 4 + 1];
        const vx = seg[s * 4 + 2] - ax, vy = seg[s * 4 + 3] - ay;
        const den = dx * vy - dy * vx;
        if (den > -1e-9 && den < 1e-9) continue;
        const wx = ox - ax, wy = oy - ay;
        const t = (vx * wy - vy * wx) / den; // distância ao longo do raio
        const u = (dx * wy - dy * wx) / den; // posição no segmento
        if (t >= 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
      }
      if (best < Infinity) pts.push([a, ox + dx * best, oy + dy * best]);
    }
    pts.sort((p, q) => p[0] - q[0]);
    this.ang = pts.map((p) => p[0]);
    this.px = pts.map((p) => p[1]);
    this.py = pts.map((p) => p[2]);

    // faces de parede à vista: cada lado exposto é testado em faixas de 2 px, 1 px para fora (no piso);
    // assim a sombra continua pela parede na mesma linha em que chega pelo chão
    this.litWalls = [];
    const rects = (this.litRects = []);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!op(x, y)) continue;
        const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        let lit = false;
        for (const [sx, sy] of sides) {
          if (op(x + sx, y + sy)) continue;
          let run = -1;
          for (let k = 0; k <= 16; k += 2) {
            const on = k < 16 && (sy ? this.sees(x * 16 + k + 1, y * 16 + 8 + sy * 9) : this.sees(x * 16 + 8 + sx * 9, y * 16 + k + 1));
            if (on && run < 0) run = k;
            else if (!on && run >= 0) {
              // avança 1 px sobre o piso para não deixar emenda entre a parede e o chão
              if (sy) rects.push(x * 16 + run, y * 16 - (sy < 0 ? 1 : 0), k - run, 17);
              else rects.push(x * 16 - (sx < 0 ? 1 : 0), y * 16 + run, 17, k - run);
              run = -1;
              lit = true;
            }
          }
        }
        // cantos externos: o piso só encosta na diagonal
        if (!lit)
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            if (op(x + sx, y + sy) || !op(x + sx, y) || !op(x, y + sy)) continue;
            if (this.sees(x * 16 + 8 + sx * 9, y * 16 + 8 + sy * 9)) { rects.push(x * 16, y * 16, 16, 16); lit = true; break; }
          }
        if (lit) this.litWalls.push(x, y);
      }
  }

  /** O herói enxerga o ponto (x, y)? */
  sees(x, y) {
    const A = this.ang, N = A.length;
    if (N < 3) return true;
    const dx = x - this.ox, dy = y - this.oy;
    const d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const a = Math.atan2(dy, dx);
    // vértice i com A[i] <= a < A[i+1] (com volta)
    let lo = 0, hi = N - 1;
    if (a < A[0] || a >= A[N - 1]) lo = N - 1;
    else {
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (A[m] <= a) lo = m;
        else hi = m;
      }
    }
    const i = lo, j = (lo + 1) % N;
    // distância da borda do polígono nessa direção
    const ux = dx / d, uy = dy / d;
    const ax = this.px[i], ay = this.py[i];
    const vx = this.px[j] - ax, vy = this.py[j] - ay;
    const den = ux * vy - uy * vx;
    let edge;
    if (den > -1e-9 && den < 1e-9) edge = Math.min(Math.hypot(ax - this.ox, ay - this.oy), Math.hypot(this.px[j] - this.ox, this.py[j] - this.oy));
    else {
      const wx = this.ox - ax, wy = this.oy - ay;
      edge = (vx * wy - vy * wx) / den;
    }
    return d <= edge + 0.75;
  }

  /** Algum ponto do corpo do ator está à vista? */
  seesActor(e) {
    const h = 14 * (e.scale || 1);
    return this.sees(e.x, e.y - 2) || this.sees(e.x, e.y - h * 0.5) || this.sees(e.x, e.y - h) || this.sees(e.x - 5, e.y - h * 0.5) || this.sees(e.x + 5, e.y - h * 0.5);
  }

  /** Recorta (destination-out) a área visível num contexto cuja origem está no ponto (cx, cy) do mundo. */
  cut(ctx, cx, cy) {
    const N = this.ang.length;
    if (N >= 3) {
      ctx.beginPath();
      ctx.moveTo(this.px[0] - cx, this.py[0] - cy);
      for (let i = 1; i < N; i++) ctx.lineTo(this.px[i] - cx, this.py[i] - cy);
      ctx.closePath();
      ctx.fill();
    }
    // num caminho só: retângulos vizinhos não deixam riscos entre si
    const r = this.litRects;
    ctx.beginPath();
    for (let k = 0; k < r.length; k += 4) ctx.rect(r[k] - cx, r[k + 1] - cy, r[k + 2], r[k + 3]);
    ctx.fill();
  }
};
