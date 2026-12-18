// Teste automatizado do gerador: node game/tools/test_generator.js [mapas por andar]
// Verifica acessibilidade de todas as salas, saída trancada só alcançável pela porta,
// sala secreta só pela parede falsa, chave alcançável, objetos sólidos não bloqueando caminhos.
global.window = globalThis;
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', 'js');
for (const f of ['core/util.js', 'core/assets.js', 'systems/items.js', 'world/generator.js', 'world/tiles.js', 'world/dungeon.js', 'world/populate.js'])
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
const N = +process.argv[2] || 150;
let fails = 0, totalAttempts = 0, t0 = Date.now();
const sizes = { Boxes: {}, Other: {}, Tables: {}, Bookshelf: {}, Blockage: {}, Chairs: {} };
for (let floor = 1; floor <= 9; floor++) {
  for (let s = 0; s < N; s++) {
    const seed = (s * 2654435761 + floor * 97) >>> 0;
    let m;
    try { m = DG.Generator.generate(floor, seed); } catch (e) { fails++; console.log('GEN FAIL', floor, seed, e.message); continue; }
    totalAttempts += m.attempts;
    const dun = new DG.Dungeon(m);
    const sp = DG.Populate.run(dun, floor, new DG.RNG(seed ^ 0x9e3779b9));
    const W = dun.W, H = dun.H;
    // bloqueios: paredes, portas trancadas, objetos sólidos (aprox. por célula)
    const solidObj = new Set();
    for (const o of sp.objects) if ((o.kind === 'decor' && o.solid) || o.kind === 'chest' || o.kind === 'brazier') solidObj.add(Math.floor((o.y - 2) / 16) * W + Math.floor(o.x / 16));
    const lockedCells = new Set();
    if (m.doors[0].locked) for (const c of m.doors[0].cells) lockedCells.add(c[1] * W + c[0]);
    const flood = (blockLocked) => {
      const seen = new Uint8Array(W * H);
      const st = [Math.floor(sp.start.y / 16) * W + Math.floor(sp.start.x / 16)];
      seen[st[0]] = 1;
      while (st.length) {
        const c = st.pop(), x = c % W, y = (c / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = (y + dy) * W + x + dx;
          if (seen[n] || m.grid[n] !== 1 || solidObj.has(n)) continue;
          if (blockLocked && lockedCells.has(n)) continue;
          seen[n] = 1; st.push(n);
        }
      }
      return seen;
    };
    const locked = flood(true), open = flood(false);
    const err = [];
    for (const r of m.rooms) {
      // alguma célula interior livre alcançável
      let reachL = false, reachO = false;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = y * W + x; if (locked[i]) reachL = true; if (open[i]) reachO = true; }
      if (r.secret) { if (reachO) err.push('secreta acessível sem quebrar parede'); continue; }
      if (r.exit && m.doors[0].locked) { if (reachL) err.push('saída acessível sem chave'); if (!reachO) err.push('saída inacessível'); continue; }
      if (!reachL) err.push('sala inacessível ' + r.id + ' ' + r.type);
    }
    const key = sp.objects.find((o) => o.kind === 'key');
    if (m.doors[0].locked) {
      if (!key) err.push('sem chave');
      else if (!locked[Math.floor(key.y / 16) * W + Math.floor(key.x / 16)]) err.push('chave inacessível');
    }
    const td = sp.objects.find((o) => o.kind === 'trapdoor');
    if (!td) err.push('sem alçapão');
    if (floor % 3 === 0 && !sp.boss) err.push('sem chefe');
    // secreta: abrindo as células, deve ficar acessível
    if (m.secret) {
      for (const c of m.secret.cells) m.grid[c[1] * W + c[0]] = 1;
      const s2 = flood(false);
      const r = m.rooms[m.secret.room];
      let ok = false;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (s2[y * W + x]) ok = true;
      if (!ok) err.push('secreta inacessível mesmo aberta');
    }
    if (err.length) { fails++; if (fails < 15) console.log('FALHA andar', floor, 'seed', seed, err.join('; ')); }
  }
}
console.log(`mapas: ${9 * N}, falhas: ${fails}, tentativas médias: ${(totalAttempts / (9 * N)).toFixed(2)}, tempo: ${Date.now() - t0}ms`);
process.exit(fails ? 1 : 0);
