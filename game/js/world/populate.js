'use strict';
/*
 * Povoamento do andar conforme o tipo de cada sala da planta: decoração com os objetos do pacote,
 * baús, armadilhas, chave, alavancas, alçapão de saída, inimigos e chefe.
 * O sorteio usa a semente fixa do andar, então o resultado é sempre o mesmo.
 * "depth" (1 a 9) é a dificuldade da sala: define inimigos, elites e ouro.
 * Saída: descritores simples (o jogo cria os objetos em tempo de execução).
 */
DG.Populate = {
  enemyPool(f) {
    return [
      ['rat', f <= 2 ? 6 : f <= 5 ? 3 : 1.5],
      ['goblin', 5],
      ['orc', f >= 2 ? (f >= 5 ? 5 : 2.5) : 0],
      ['shaman', f >= 3 ? (f >= 6 ? 3.5 : 1.8) : 0],
    ].filter((e) => e[1] > 0);
  },

  run(dun, floor, rng) {
    const out = { objects: [], enemies: [], boss: null, start: null };
    const W = dun.W;
    const occ = new Set();
    const key = (x, y) => y * W + x;
    const px = (x, y) => ({ x: x * 16 + 8, y: y * 16 + 15 });
    const doorCells = new Set();
    for (const d of dun.doors) for (const c of d.cells) doorCells.add(key(c[0], c[1]));
    const isOpening = (x, y) => dun.isFloorCell(x, y);

    const openingsOf = (r) => {
      const res = [];
      for (let x = r.x - 1; x <= r.x + r.w; x++) {
        if (isOpening(x, r.y - 1)) res.push([x, r.y - 1]);
        if (isOpening(x, r.y + r.h)) res.push([x, r.y + r.h]);
      }
      for (let y = r.y; y < r.y + r.h; y++) {
        if (isOpening(r.x - 1, y)) res.push([r.x - 1, y]);
        if (isOpening(r.x + r.w, y)) res.push([r.x + r.w, y]);
      }
      // paredes falsas contam como passagem (nada de móveis na frente delas)
      for (const s of dun.secrets) for (const c of s.cells) if (c[0] >= r.x - 1 && c[0] <= r.x + r.w && c[1] >= r.y - 1 && c[1] <= r.y + r.h) res.push(c);
      return res;
    };
    const nearOpen = (r, x, y, d) => r.openings.some((o) => Math.abs(o[0] - x) <= d && Math.abs(o[1] - y) <= d);
    const free = (x, y) => dun.isFloorCell(x, y) && !occ.has(key(x, y)) && !doorCells.has(key(x, y));
    const take = (x, y) => occ.add(key(x, y));
    // células encostadas na parede, longe das passagens (para móveis sólidos)
    const edgeCells = (r, which) => {
      const cells = [];
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++) {
          const isTop = y === r.y, isBot = y === r.y + r.h - 1, isL = x === r.x, isR = x === r.x + r.w - 1;
          if (!(isTop || isBot || isL || isR)) continue;
          if (which === 'top' && !isTop) continue;
          if (which === 'sides' && !(isL || isR) ) continue;
          if (nearOpen(r, x, y, 2)) continue;
          if (free(x, y)) cells.push([x, y]);
        }
      return rng.shuffle(cells);
    };
    const innerCells = (r, pad = 1) => {
      const cells = [];
      for (let y = r.y + pad; y < r.y + r.h - pad; y++) for (let x = r.x + pad; x < r.x + r.w - pad; x++) if (free(x, y) && !nearOpen(r, x, y, 1)) cells.push([x, y]);
      return rng.shuffle(cells);
    };
    const add = (o) => (out.objects.push(o), o);
    const decor = (folder, n, x, y, opts = {}) => {
      take(x, y);
      const p = px(x, y);
      return add({ kind: 'decor', folder, n, x: p.x + (opts.dx || 0), y: p.y + (opts.dy || 0), solid: opts.solid !== false, flat: !!opts.flat });
    };

    for (const r of dun.rooms) r.openings = openingsOf(r);
    const start = dun.start;

    // ----- tochas e teias (todas as salas) -----
    for (const r of dun.rooms) {
      let last = -9;
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        const wy = r.y - 1;
        if (dun.grid[key(x, wy)] !== 2 || dun.secretCellIndex.has(key(x, wy))) continue;
        if (x - last >= 4 && rng.chance(0.75)) {
          add({ kind: 'torch', x: x * 16 + 8, y: wy * 16 + 14 });
          last = x;
        }
      }
      if (rng.chance(0.5)) add({ kind: 'decor', folder: 'Bookshelf decor', n: rng.pick([1, 2, 4]), x: r.x * 16 + 6, y: r.y * 16 + 8, solid: false, flat: true });
      if (rng.chance(0.4)) add({ kind: 'decor', folder: 'Bookshelf decor', n: rng.pick([3, 1, 2]), x: (r.x + r.w - 1) * 16 + 10, y: r.y * 16 + 8, solid: false, flat: true });
    }

    const breakable = (x, y) => {
      take(x, y);
      const p = px(x, y);
      const n = rng.pick([1, 2, 7, 8, 9, 10, 11, 12, 13, 14, 1, 7, 12, 14]);
      return add({ kind: 'crate', folder: 'Boxes', n, x: p.x, y: p.y, hp: n >= 12 ? 1 : 2 });
    };
    const chest = (x, y, tier, extra = {}) => {
      take(x, y);
      if (dun.isFloorCell(x, y - 1)) take(x, y - 1);
      const p = px(x, y);
      return add({ kind: 'chest', tier, x: p.x, y: p.y, ...extra });
    };
    const spikes = (x, y, phase) => {
      take(x, y);
      add({ kind: 'spikes', x: x * 16 + 8, y: y * 16 + 8, phase });
    };

    const brazier = (x, y) => {
      take(x, y);
      add({ kind: 'brazier', x: x * 16 + 8, y: y * 16 + 14 });
    };

    for (const r of dun.rooms) {
      const area = r.w * r.h, depth = r.depth;
      switch (r.type) {
        case 'start': {
          const p = px(r.cx + 1, r.cy + 1);
          out.start = { x: p.x - 8, y: p.y - 4 };
          for (let y = r.cy; y <= r.cy + 2; y++) for (let x = r.cx - 1; x <= r.cx + 2; x++) take(x, y);
          const e = edgeCells(r, 'top');
          if (e[0]) decor('Bookshelf', rng.int(5, 8), e[0][0], e[0][1]);
          if (e[1]) decor('Other', 35, e[1][0], e[1][1]);
          const s = edgeCells(r, 'sides');
          if (s[0]) breakable(s[0][0], s[0][1]);
          if (s[1]) decor('Other', rng.int(21, 24), s[1][0], s[1][1], { solid: false });
          break;
        }
        case 'library': {
          for (const c of edgeCells(r, 'top')) if (rng.chance(0.75)) decor('Bookshelf', rng.int(5, 12), c[0], c[1]);
          for (const c of edgeCells(r, 'sides').slice(0, 3)) decor('Bookshelf', rng.int(1, 4), c[0], c[1]);
          const inner = innerCells(r, 2);
          if (inner.length) {
            const [tx, ty] = inner[0];
            if (free(tx + 1, ty)) {
              take(tx + 1, ty);
              decor('Tables', rng.pick([1, 2]), tx, ty, { dx: 8 });
              if (free(tx, ty + 1)) decor('Chairs', rng.pick([1, 2]), tx, ty + 1);
            }
          }
          for (const c of innerCells(r, 1).slice(0, 3)) {
            take(c[0], c[1]);
            add({ kind: 'decor', folder: 'Bookshelf decor', n: rng.int(20, 27), x: c[0] * 16 + 8, y: c[1] * 16 + 12, solid: false, flat: true });
          }
          break;
        }
        case 'storage': {
          for (const c of edgeCells(r).slice(0, Math.min(9, Math.floor(area / 7)))) {
            if (rng.chance(0.65)) breakable(c[0], c[1]);
            else decor('Other', rng.pick([27, 28, 29, 30, 32, 33, 34]), c[0], c[1]);
          }
          break;
        }
        case 'barracks': {
          const top = edgeCells(r, 'top');
          for (let i = 0; i < Math.min(3, top.length); i++) decor('Other', 35, top[i][0], top[i][1]);
          const s = edgeCells(r, 'sides');
          if (s[0]) decor('Other', 36, s[0][0], s[0][1]);
          const inner = innerCells(r, 2);
          if (inner.length && free(inner[0][0] + 1, inner[0][1])) {
            const [tx, ty] = inner[0];
            take(tx + 1, ty);
            decor('Tables', rng.pick([5, 6]), tx, ty, { dx: 8 });
            if (free(tx, ty - 1)) decor('Chairs', rng.pick([5, 6]), tx, ty - 1, { solid: false });
          }
          for (const c of s.slice(1, 3)) breakable(c[0], c[1]);
          break;
        }
        case 'treasure': {
          const cx = r.cx, cy = r.cy + 1;
          chest(cx, cy, 2);
          if (free(cx + 1, cy)) chest(cx + 1, cy, 1);
          for (const c of innerCells(r, 1).slice(0, 3)) {
            take(c[0], c[1]);
            add({ kind: 'gold', x: c[0] * 16 + 8, y: c[1] * 16 + 10, amount: rng.int(4, 9) * depth });
          }
          for (let y = cy - 2; y <= cy + 2; y++)
            for (let x = cx - 2; x <= cx + 3; x++) {
              if (Math.abs(y - cy) < 2 && x >= cx - 1 && x <= cx + 2) continue;
              if (free(x, y) && !nearOpen(r, x, y, 1) && rng.chance(0.6)) spikes(x, y, (x + y) * 0.2);
            }
          break;
        }
        case 'trap': {
          for (let y = r.y + 1; y < r.y + r.h - 1; y++)
            for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
              if (nearOpen(r, x, y, 1) || !free(x, y)) continue;
              if ((x + y) % 2 === 0 || rng.chance(0.3)) spikes(x, y, ((x - r.x) % 4) * 0.35);
            }
          if (depth >= 4) {
            for (const c of edgeCells(r, 'sides').slice(0, 2)) {
              take(c[0], c[1]);
              add({ kind: 'fire', x: c[0] * 16 + 8, y: c[1] * 16 + 8, phase: rng.range(0, 2) });
            }
          }
          const e = edgeCells(r);
          if (e[0]) chest(e[0][0], e[0][1], rng.chance(0.3) ? 2 : 1);
          break;
        }
        case 'ante': {
          // antessala do chefe: descanso, com braseiros e suprimentos
          [0, 1, 2, 3].forEach((i) => dun.floorDeco.set(key(r.cx + (i % 2), r.cy + (i >> 1)), DG.Tiles.CIRCLE[i]));
          for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1]]) brazier(x, y);
          for (const c of edgeCells(r).slice(0, 5)) breakable(c[0], c[1]);
          for (const c of edgeCells(r).slice(0, 3)) decor('Other', rng.int(21, 24), c[0], c[1], { solid: false });
          break;
        }
        case 'boss': {
          for (let y = r.cy - 1; y <= r.cy + 2; y++) for (let x = r.cx - 1; x <= r.cx + 2; x++) take(x, y);
          [0, 1, 2, 3].forEach((i) => dun.floorDeco.set(key(r.cx + (i % 2), r.cy + (i >> 1)), DG.Tiles.CIRCLE_CRACKED[i]));
          for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]]) brazier(x, y);
          add({ kind: 'trapdoor', x: (r.cx + 1) * 16, y: (r.cy + 1) * 16 + 8, hidden: true });
          out.boss = { floor, x: (r.cx + 1) * 16, y: (r.cy + 1) * 16, room: r.id };
          break;
        }
        case 'secret': {
          // vault: baú especial; cache: baú simples; lair: baú bom guardado por elites
          chest(r.cx, r.cy + 1, r.reward === 'cache' ? 1 : 2, { bonus: r.reward === 'vault' });
          const cells = innerCells(r, 1);
          for (const c of cells.splice(0, r.reward === 'vault' ? 4 : 2)) {
            take(c[0], c[1]);
            add({ kind: 'gold', x: c[0] * 16 + 8, y: c[1] * 16 + 10, amount: rng.int(6, 11) * depth });
          }
          if (r.reward === 'cache') for (const c of edgeCells(r).slice(0, 2)) breakable(c[0], c[1]);
          if (r.reward === 'lair')
            for (const c of cells.slice(0, 2)) {
              take(c[0], c[1]);
              out.enemies.push({ type: rng.weighted(this.enemyPool(depth + 1)), x: c[0] * 16 + 8, y: c[1] * 16 + 12, elite: true, depth });
            }
          break;
        }
        default: {
          // sala de combate comum ou salão (hall)
          const e = edgeCells(r);
          const nb = rng.int(1, 4);
          for (let i = 0; i < Math.min(nb, e.length); i++) breakable(e[i][0], e[i][1]);
          for (let i = nb; i < Math.min(nb + rng.int(0, 3), e.length); i++) {
            const roll = rng.next();
            if (roll < 0.35) decor('Other', rng.pick([31, 32, 33, 34]), e[i][0], e[i][1]);
            else if (roll < 0.65) decor('Other', rng.int(21, 24), e[i][0], e[i][1], { solid: false });
            else decor('Blockage', rng.int(5, 8), e[i][0], e[i][1]);
          }
          if (rng.chance(0.35)) {
            const c = innerCells(r, 2)[0];
            if (c) { take(c[0], c[1]); add({ kind: 'decor', folder: 'Other', n: 12, x: c[0] * 16 + 8, y: c[1] * 16 + 13, solid: false, flat: true }); }
          }
          if (rng.chance(0.25)) {
            const c = edgeCells(r)[0];
            if (c) chest(c[0], c[1], 1);
          }
        }
      }

      // ----- inimigos -----
      if (['start', 'ante', 'secret', 'boss'].includes(r.type)) continue;
      let count = Math.round((area / 15) * (0.75 + depth * 0.08));
      if (r.type === 'library' || r.type === 'storage') count = Math.round(count * 0.6);
      if (r.type === 'trap') count = rng.int(0, 1);
      if (r.type === 'treasure') count += 1;
      count = DG.clamp(count, r.type === 'trap' ? 0 : 1, r.type === 'hall' ? 9 : 6);
      const ds = DG.dist(r.cx, r.cy, start.cx, start.cy);
      if (ds < 24) count = Math.min(count, 3); // salas vizinhas do início são mais calmas
      const cells = innerCells(r, 1);
      const eliteChance = depth >= 3 ? Math.min(0.28, 0.035 * depth) : depth === 2 ? 0.05 : 0;
      for (let i = 0; i < count && cells.length; i++) {
        const [x, y] = cells.pop();
        take(x, y);
        const type = rng.weighted(this.enemyPool(depth));
        out.enemies.push({ type, x: x * 16 + 8, y: y * 16 + 12, elite: rng.chance(eliteChance), depth });
        if (type === 'rat' && cells.length && rng.chance(0.6)) {
          const [x2, y2] = cells.pop();
          take(x2, y2);
          out.enemies.push({ type: 'rat', x: x2 * 16 + 8, y: y2 * 16 + 12, elite: false, depth });
        }
      }

      if (r.hasKey) {
        const c = innerCells(r, 1)[0] || [r.cx, r.cy];
        take(c[0], c[1]);
        add({ kind: 'key', x: c[0] * 16 + 8, y: c[1] * 16 + 10 });
        const g = innerCells(r, 1)[0];
        if (g) {
          take(g[0], g[1]);
          out.enemies.push({ type: rng.weighted(this.enemyPool(depth)), x: g[0] * 16 + 8, y: g[1] * 16 + 12, elite: true, depth });
        }
      }
    }

    // ----- alavancas das passagens secretas (na parede de cima da sala indicada na planta) -----
    for (const s of dun.secrets) {
      if (s.lever === null) continue;
      const r = dun.rooms[s.lever], wy = r.y - 1;
      const xs = [];
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        const torch = out.objects.some((o) => o.kind === 'torch' && Math.abs(o.x - (x * 16 + 8)) < 12 && Math.abs(o.y - (wy * 16 + 14)) < 4);
        if (dun.grid[key(x, wy)] === 2 && !dun.secretCellIndex.has(key(x, wy)) && !torch && dun.isFloorCell(x, r.y)) xs.push(x);
      }
      if (xs.length) add({ kind: 'lever', secret: s.id, x: rng.pick(xs) * 16 + 8, y: wy * 16 + 15 });
    }

    // ----- armadilhas de corredor -----
    const inRoom = (x, y) => dun.rooms.some((r) => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h);
    const corridor = [];
    for (let y = 2; y < dun.H - 2; y++)
      for (let x = 2; x < dun.W - 2; x++) {
        if (!dun.isFloorCell(x, y) || dun.tunnel[key(x, y)] || inRoom(x, y) || doorCells.has(key(x, y))) continue;
        if (DG.dist(x, y, start.cx, start.cy) < 10) continue;
        corridor.push([x, y]);
      }
    rng.shuffle(corridor);
    const g = (x, y) => dun.grid[key(x, y)];
    let arrows = 1 + floor * 3;
    let cspikes = 3 + floor * 3;
    const usedTrap = [];
    const farFromTraps = (x, y) => usedTrap.every((t) => Math.abs(t[0] - x) + Math.abs(t[1] - y) > 6);
    for (const [x, y] of corridor) {
      if (arrows > 0 && farFromTraps(x, y)) {
        // corredor horizontal: parede acima, piso em y e y+1, parede em y+2 → dispara para baixo
        if (g(x, y - 1) === 2 && g(x, y + 1) === 1 && g(x, y + 2) === 2 && g(x - 1, y) === 1 && g(x + 1, y) === 1 && g(x - 1, y - 1) === 2 && g(x + 1, y - 1) === 2) {
          add({ kind: 'arrowTrap', x: x * 16 + 8, y: y * 16 - 2, dx: 0, dy: 1, phase: rng.range(0, 2) });
          usedTrap.push([x, y]);
          arrows--;
          continue;
        }
        // corredor vertical: parede à esquerda → dispara para a direita
        if (g(x - 1, y) === 2 && g(x + 1, y) === 1 && g(x + 2, y) === 2 && g(x, y - 1) === 1 && g(x, y + 1) === 1 && g(x - 1, y - 1) === 2 && g(x - 1, y + 1) === 2) {
          add({ kind: 'arrowTrap', x: x * 16 - 1, y: y * 16 + 8, dx: 1, dy: 0, phase: rng.range(0, 2) });
          usedTrap.push([x, y]);
          arrows--;
          continue;
        }
      }
      if (cspikes > 0 && farFromTraps(x, y) && !occ.has(key(x, y))) {
        // fileira de espinhos atravessando o corredor
        if (g(x, y - 1) === 2 && g(x, y + 1) === 1 && g(x, y + 2) === 2 && !occ.has(key(x, y + 1))) {
          spikes(x, y, 0); spikes(x, y + 1, 0);
          usedTrap.push([x, y]); cspikes--;
        } else if (g(x - 1, y) === 2 && g(x + 1, y) === 1 && g(x + 2, y) === 2 && !occ.has(key(x + 1, y))) {
          spikes(x, y, 0); spikes(x + 1, y, 0);
          usedTrap.push([x, y]); cspikes--;
        }
      }
    }
    if (floor >= 2) {
      let fires = floor * 3 - 2;
      for (const [x, y] of corridor) {
        if (fires <= 0) break;
        if (occ.has(key(x, y)) || !farFromTraps(x, y)) continue;
        take(x, y);
        add({ kind: 'fire', x: x * 16 + 8, y: y * 16 + 8, phase: rng.range(0, 2.5) });
        usedTrap.push([x, y]);
        fires--;
      }
    }
    this.applyVariants(out.enemies, dun.seed);
    return out;
  },

  /**
   * Lugar do mercador: na antessala do chefe, longe das passagens e sem encostar em nenhum objeto.
   * Ele não entra na lista de objetos do andar porque os jogos salvos guardam a posição de cada um nela.
   */
  merchantSpot(dun, objects) {
    const r = dun.rooms.find((k) => k.type === 'ante');
    if (!r) return null;
    const things = objects.filter((o) => o.kind !== 'torch' && !(o.kind === 'decor' && !o.solid)).map((o) => [Math.floor(o.x / 16), Math.floor((o.y - 2) / 16)]);
    let best = null, bd = 1e9;
    for (let y = r.y + 1; y < r.y + r.h - 1; y++)
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (things.some((t) => Math.abs(t[0] - x) <= 1 && Math.abs(t[1] - y) <= 1)) continue;
        if (r.openings.some((o) => Math.abs(o[0] - x) <= 2 && Math.abs(o[1] - y) <= 2)) continue;
        const d = DG.dist(x, y, r.cx + 0.4, r.y + 1);
        if (d < bd) { bd = d; best = { x: x * 16 + 8, y: y * 16 + 13 }; }
      }
    return best;
  },

  /**
   * Troca parte dos inimigos por variantes coloridas do mesmo tipo (DG.ENEMY_VARIANTS), conforme a profundidade.
   * Usa um sorteio à parte: posições e quantidades não mudam, então os jogos salvos continuam valendo.
   */
  applyVariants(enemies, seed) {
    const rng = new DG.RNG(seed ^ 0x51ab3c);
    const ids = Object.keys(DG.ENEMY_VARIANTS);
    for (const e of enemies) {
      const options = ids.filter((id) => DG.ENEMY_VARIANTS[id].base === e.type && e.depth >= DG.ENEMY_VARIANTS[id].from);
      if (options.length && rng.chance(options.length > 1 ? 0.55 : 0.4)) e.type = rng.pick(options);
    }
  },
};
