'use strict';
/*
 * Gerador procedural de masmorras.
 * Grade: 0 = vazio (preto), 1 = piso, 2 = parede.
 * Salas retangulares ligadas por corredores de 2 tiles (árvore geradora mínima + alguns laços),
 * sala de saída sempre "folha" (uma única entrada) trancada por chave, sala secreta atrás de parede falsa.
 * Cada mapa é validado (acessibilidade por flood fill); em caso de falha, tenta outra semente.
 */
DG.BOSS_FLOORS = [3, 6, 9];
DG.FINAL_FLOOR = 9;

DG.Generator = {
  generate(floor, seed) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const rng = new DG.RNG(seed + attempt * 7919);
      const m = this.tryGenerate(floor, rng);
      if (m) {
        m.seed = seed;
        m.attempts = attempt + 1;
        return m;
      }
    }
    throw new Error('Falha ao gerar masmorra');
  },

  tryGenerate(floor, rng) {
    const isBoss = DG.BOSS_FLOORS.includes(floor);
    const W = Math.min(86, 58 + floor * 3);
    const H = Math.min(66, 44 + floor * 2);
    const grid = new Uint8Array(W * H);
    const idx = (x, y) => y * W + x;
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[idx(x, y)]);
    const set = (x, y, v) => {
      if (x > 0 && y > 0 && x < W - 1 && y < H - 1) grid[idx(x, y)] = v;
    };

    // ---------- 1. Salas ----------
    const rooms = [];
    const MARGIN = 4;
    const fits = (r) =>
      r.x >= 3 && r.y >= 3 && r.x + r.w <= W - 3 && r.y + r.h <= H - 3 &&
      rooms.every((o) => !(r.x < o.x + o.w + MARGIN && r.x + r.w + MARGIN > o.x && r.y < o.y + o.h + MARGIN && r.y + r.h + MARGIN > o.y));
    const mk = (w, h) => ({ x: rng.int(3, W - w - 3), y: rng.int(3, H - h - 3), w, h });
    const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

    let start = null;
    for (let i = 0; i < 200 && !start; i++) {
      const r = mk(8, 7);
      if (fits(r)) start = r;
    }
    if (!start) return null;
    rooms.push(start);

    let exitRoom = null;
    if (isBoss) {
      let best = null, bd = -1;
      for (let i = 0; i < 400; i++) {
        const r = mk(15, 11);
        if (!fits(r)) continue;
        const a = center(r), b = center(start);
        const d = DG.dist(a.x, a.y, b.x, b.y);
        if (d > bd) { bd = d; best = r; }
      }
      if (!best || bd < 20) return null;
      best.boss = true;
      rooms.push(best);
      exitRoom = best;
    }

    const nRooms = Math.min(14, 6 + floor);
    for (let t = 0; rooms.length < nRooms && t < 800; t++) {
      const r = mk(rng.int(6, 11), rng.int(5, 9));
      if (fits(r)) rooms.push(r);
    }
    if (rooms.length < 5) return null;
    rooms.forEach((r, i) => {
      r.id = i;
      r.cx = r.x + Math.floor(r.w / 2) - 1; // âncora 2x2 dos corredores
      r.cy = r.y + Math.floor(r.h / 2) - 1;
    });

    // ---------- 2. Conexões (Prim) ----------
    const dRooms = (a, b) => {
      const ca = center(a), cb = center(b);
      return DG.dist(ca.x, ca.y, cb.x, cb.y);
    };
    const edges = [];
    const treeIds = rooms.filter((r) => !r.boss).map((r) => r.id);
    const inTree = [treeIds[0]];
    const rest = treeIds.slice(1);
    while (rest.length) {
      let best = null;
      for (const a of inTree)
        for (const b of rest) {
          const d = dRooms(rooms[a], rooms[b]);
          if (!best || d < best.d) best = { a, b, d };
        }
      edges.push(best);
      inTree.push(best.b);
      rest.splice(rest.indexOf(best.b), 1);
    }
    const adj = rooms.map(() => []);
    for (const e of edges) {
      adj[e.a].push({ to: e.b, d: e.d });
      adj[e.b].push({ to: e.a, d: e.d });
    }
    if (isBoss) {
      // sala do chefe ligada apenas à sala mais próxima (folha)
      let best = null;
      for (const r of rooms) if (!r.boss) {
        const d = dRooms(r, exitRoom);
        if (!best || d < best.d) best = { a: r.id, b: exitRoom.id, d };
      }
      edges.push(best);
    } else {
      // saída = sala mais distante do início pela árvore (sempre uma folha)
      const dist = rooms.map(() => Infinity);
      dist[0] = 0;
      const q = [0];
      while (q.length) {
        const c = q.shift();
        for (const n of adj[c]) if (dist[n.to] === Infinity) { dist[n.to] = dist[c] + n.d; q.push(n.to); }
      }
      let far = 1;
      for (let i = 1; i < rooms.length; i++) if (dist[i] > dist[far]) far = i;
      exitRoom = rooms[far];
    }
    exitRoom.exit = true;

    // laços extras (nunca na sala de saída)
    let extra = 0;
    for (let i = 1; i < rooms.length && extra < 3; i++)
      for (let j = i + 1; j < rooms.length && extra < 3; j++) {
        const a = rooms[i], b = rooms[j];
        if (a.exit || b.exit) continue;
        if (edges.some((e) => (e.a === i && e.b === j) || (e.a === j && e.b === i))) continue;
        if (dRooms(a, b) < 24 && rng.chance(0.3)) { edges.push({ a: i, b: j }); extra++; }
      }

    // ---------- 3. Escavação ----------
    for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set(x, y, 1);
    const hline = (x0, x1, y) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 1; x++) { set(x, y, 1); set(x, y + 1, 1); } };
    const vline = (y0, y1, x) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) + 1; y++) { set(x, y, 1); set(x + 1, y, 1); } };
    for (const e of edges) {
      let a = rooms[e.a], b = rooms[e.b];
      if (a.exit) [a, b] = [b, a]; // termina sempre dentro da sala de saída
      if (rng.chance(0.5)) { hline(a.cx, b.cx, a.cy); vline(a.cy, b.cy, b.cx); }
      else { vline(a.cy, b.cy, a.cx); hline(a.cx, b.cx, b.cy); }
    }
    const buildWalls = () => {
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (grid[idx(x, y)] === 1) continue;
          let wall = false;
          for (let dy = -1; dy <= 1 && !wall; dy++) for (let dx = -1; dx <= 1; dx++) if (get(x + dx, y + dy) === 1) { wall = true; break; }
          grid[idx(x, y)] = wall ? 2 : 0;
        }
    };
    buildWalls();

    // ---------- 4. Aberturas / portas ----------
    const openings = (r) => {
      const groups = [];
      const scan = (side, cells) => {
        let cur = null;
        for (const c of cells) {
          if (get(c[0], c[1]) === 1) {
            if (!cur) { cur = { side, cells: [] }; groups.push(cur); }
            cur.cells.push(c);
          } else cur = null;
        }
      };
      const top = [], bottom = [], left = [], right = [];
      for (let x = r.x; x < r.x + r.w; x++) { top.push([x, r.y - 1]); bottom.push([x, r.y + r.h]); }
      for (let y = r.y; y < r.y + r.h; y++) { left.push([r.x - 1, y]); right.push([r.x + r.w, y]); }
      scan('top', top); scan('bottom', bottom); scan('left', left); scan('right', right);
      const cornerOpen = [[r.x - 1, r.y - 1], [r.x + r.w, r.y - 1], [r.x - 1, r.y + r.h], [r.x + r.w, r.y + r.h]].some((c) => get(c[0], c[1]) === 1);
      return { groups, cornerOpen };
    };
    const ex = openings(exitRoom);
    if (ex.cornerOpen || ex.groups.length !== 1 || ex.groups[0].cells.length !== 2) return null;
    const doorFrom = (g, room, extraProps) => ({
      cells: g.cells,
      orient: g.side === 'top' || g.side === 'bottom' ? 'H' : 'V',
      side: g.side,
      room: room.id,
      ...extraProps,
    });
    const doors = [doorFrom(ex.groups[0], exitRoom, { locked: !isBoss, boss: isBoss })];

    // ---------- 5. Sala secreta ----------
    let secret = null;
    const candidates = rng.shuffle(rooms.filter((r) => !r.exit && r !== start));
    const voidRect = (x0, y0, x1, y1) => {
      if (x0 < 2 || y0 < 2 || x1 > W - 3 || y1 > H - 3) return false;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) !== 0) return false;
      return true;
    };
    for (const R of candidates) {
      if (secret) break;
      for (const side of rng.shuffle(['left', 'right', 'top', 'bottom'])) {
        const sw = rng.int(5, 6), sh = rng.int(5, 6), g = rng.int(3, 6);
        let cells, corr, room;
        if (side === 'right' || side === 'left') {
          const cy = R.y + rng.int(1, R.h - 3);
          const sy = cy - rng.int(1, sh - 3);
          if (side === 'right') {
            const ringX = R.x + R.w, sx = ringX + 1 + g;
            if (!voidRect(ringX + 1, Math.min(sy - 1, cy - 1), sx + sw, Math.max(sy + sh, cy + 2))) continue;
            cells = [[ringX, cy], [ringX, cy + 1]];
            corr = [ringX + 1, cy, sx - 1, cy + 1];
            room = { x: sx, y: sy, w: sw, h: sh };
          } else {
            const ringX = R.x - 1, sx = ringX - g - sw;
            if (!voidRect(sx - 1, Math.min(sy - 1, cy - 1), ringX - 1, Math.max(sy + sh, cy + 2))) continue;
            cells = [[ringX, cy], [ringX, cy + 1]];
            corr = [sx + sw, cy, ringX - 1, cy + 1];
            room = { x: sx, y: sy, w: sw, h: sh };
          }
        } else {
          const cx = R.x + rng.int(1, R.w - 3);
          const sx = cx - rng.int(1, sw - 3);
          if (side === 'bottom') {
            const ringY = R.y + R.h, sy = ringY + 1 + g;
            if (!voidRect(Math.min(sx - 1, cx - 1), ringY + 1, Math.max(sx + sw, cx + 2), sy + sh)) continue;
            cells = [[cx, ringY], [cx + 1, ringY]];
            corr = [cx, ringY + 1, cx + 1, sy - 1];
            room = { x: sx, y: sy, w: sw, h: sh };
          } else {
            const ringY = R.y - 1, sy = ringY - g - sh;
            if (!voidRect(Math.min(sx - 1, cx - 1), sy - 1, Math.max(sx + sw, cx + 2), ringY - 1)) continue;
            cells = [[cx, ringY], [cx + 1, ringY]];
            corr = [cx, sy + sh, cx + 1, ringY - 1];
            room = { x: sx, y: sy, w: sw, h: sh };
          }
        }
        if (!cells.every((c) => get(c[0], c[1]) === 2)) continue;
        for (let y = corr[1]; y <= corr[3]; y++) for (let x = corr[0]; x <= corr[2]; x++) set(x, y, 1);
        for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) set(x, y, 1);
        room.id = rooms.length;
        room.cx = room.x + Math.floor(room.w / 2) - 1;
        room.cy = room.y + Math.floor(room.h / 2) - 1;
        room.secret = true;
        rooms.push(room);
        secret = { cells, orient: side === 'left' || side === 'right' ? 'V' : 'H', room: room.id, from: R.id };
        break;
      }
    }
    buildWalls();

    // portas comuns (abrem ao se aproximar)
    for (const r of rooms) {
      if (r.exit || r.secret || r === start) continue;
      for (const g of openings(r).groups) {
        if (g.cells.length !== 2) continue;
        if (secret && g.cells.some((c) => secret.cells.some((s) => s[0] === c[0] && s[1] === c[1]))) continue;
        if (doors.some((d) => d.cells.some((c) => g.cells.some((k) => Math.abs(k[0] - c[0]) + Math.abs(k[1] - c[1]) <= 2)))) continue;
        if (rng.chance(0.3)) doors.push(doorFrom(g, r, { locked: false }));
      }
    }

    // ---------- 6. Validação de acessibilidade ----------
    const blocked = new Set();
    if (doors[0].locked) for (const c of doors[0].cells) blocked.add(idx(c[0], c[1]));
    const seen = new Uint8Array(W * H);
    const q = [idx(start.cx, start.cy)];
    seen[q[0]] = 1;
    while (q.length) {
      const c = q.pop();
      const x = c % W, y = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = idx(x + dx, y + dy);
        if (!seen[n] && grid[n] === 1 && !blocked.has(n)) { seen[n] = 1; q.push(n); }
      }
    }
    for (const r of rooms) {
      const reach = !!seen[idx(r.cx, r.cy)];
      if (r.secret) { if (reach) return null; continue; }
      if (r.exit && !isBoss) { if (reach) return null; continue; }
      if (!reach) return null;
    }
    // a sala de saída precisa ser alcançável com a porta aberta
    const exitCellOutside = doors[0].cells[0];
    if (!seen[idx(exitCellOutside[0] + (doors[0].side === 'left' ? -1 : doors[0].side === 'right' ? 1 : 0), exitCellOutside[1] + (doors[0].side === 'top' ? -1 : doors[0].side === 'bottom' ? 1 : 0))]) return null;

    return { floor, W, H, grid, rooms, start, exitRoom, secret, doors, isBoss, reach: seen };
  },
};
