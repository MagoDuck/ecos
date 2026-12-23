// Teste automatizado dos andares: node game/tools/test_generator.js [--map]
// Verifica se as salas e corredores não se atropelam, se tudo é alcançável sem achar segredos, se o chefe só é
// alcançável com a chave, se as secretas ficam fechadas até serem abertas e se o mapa é sempre o mesmo.
// --map desenha os andares no terminal.
global.window = globalThis;
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', 'js');
for (const f of ['core/util.js', 'core/assets.js', 'systems/items.js', 'world/layouts.js', 'world/generator.js', 'world/tiles.js', 'world/dungeon.js', 'world/populate.js', 'systems/combat.js', 'entities/actor.js', 'entities/enemies.js'])
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

let fails = 0;
for (let floor = 1; floor <= DG.FINAL_FLOOR; floor++) {
  const err = [];
  const make = () => {
    const dun = new DG.Dungeon(DG.Generator.build(floor));
    return { dun, sp: DG.Populate.run(dun, floor, new DG.RNG(dun.seed)) };
  };
  const { dun, sp } = make();
  const { W, H, rooms } = dun;
  const at = (x, y) => y * W + x;
  const cellOf = (o) => at(Math.floor(o.x / 16), Math.floor((o.y - 2) / 16));

  // sempre igual
  const again = make();
  if (JSON.stringify(sp) !== JSON.stringify(again.sp) || Buffer.compare(Buffer.from(dun.grid), Buffer.from(again.dun.grid))) err.push('o andar muda entre partidas');

  // geometria: salas separadas, corredores e túneis sem atravessar o que não devem
  for (const a of rooms) {
    if (a.x < 3 || a.y < 3 || a.x + a.w > W - 3 || a.y + a.h > H - 3) err.push('sala fora do mapa: ' + a.name);
    for (const b of rooms) if (a.id < b.id && a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3) err.push(`salas coladas: ${a.name} e ${b.name}`);
  }
  const near = (r, x, y) => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h;
  for (const h of dun.halls) {
    for (const r of rooms) if (r !== h.a && r !== h.b && h.cells.some((c) => near(r, c[0], c[1]))) err.push(`corredor ${h.a.name}-${h.b.name} passa por ${r.name}`);
    for (const r of [h.a, h.b]) if (h.cells.filter((c) => DG.Generator.onRing(r, c[0], c[1])).length !== 2) err.push(`boca do corredor ${h.a.name}-${h.b.name} em ${r.name}`);
  }
  const bocas = new Set();
  for (const s of dun.secrets) {
    const a = rooms[s.a], b = rooms[s.b], tag = `segredo ${a.name}-${b.name}`;
    const own = new Set(s.path.map((c) => at(c[0], c[1])));
    const inR = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    if (s.cells.length !== (a.secret || b.secret ? 2 : 4)) err.push(tag + ': parede falsa com ' + s.cells.length + ' células');
    for (const c of s.cells) { if (dun.grid[at(c[0], c[1])] !== 2) err.push(tag + ': parede falsa aberta'); bocas.add(at(c[0], c[1])); }
    for (const [x, y] of s.path) for (let k = 0; k < 9; k++) {
      const nx = x + (k % 3) - 1, ny = y + ((k / 3) | 0) - 1;
      if (dun.grid[at(nx, ny)] === 1 && !own.has(at(nx, ny)) && !inR(a, nx, ny) && !inR(b, nx, ny)) { err.push(tag + ' encosta em outra passagem'); break; }
    }
    if (s.kind === 'lever') {
      const n = sp.objects.filter((o) => o.kind === 'lever' && o.secret === s.id).length;
      if (n !== 1) err.push(tag + ': alavancas = ' + n);
    }
  }
  for (const d of dun.doors) if (d.cells.length !== 2) err.push('porta com ' + d.cells.length + ' células');

  // alcance: móveis e baús bloqueiam; caixas não (quebram)
  const solid = new Set();
  for (const o of sp.objects) if ((o.kind === 'decor' && o.solid) || o.kind === 'chest' || o.kind === 'brazier') solid.add(cellOf(o));
  for (const c of bocas) if (solid.has(c)) err.push('móvel dentro da parede falsa');
  const bossDoor = new Set(dun.doors[0].cells.map((c) => at(c[0], c[1])));
  const flood = (bossOpen) => {
    const seen = new Uint8Array(W * H), st = [cellOf(sp.start)];
    seen[st[0]] = 1;
    while (st.length) {
      const c = st.pop();
      for (const n of [c + 1, c - 1, c + W, c - W]) {
        if (seen[n] || dun.grid[n] !== 1 || solid.has(n) || (!bossOpen && bossDoor.has(n))) continue;
        seen[n] = 1; st.push(n);
      }
    }
    return seen;
  };
  const reach = (seen, r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (seen[at(x, y)]) return true; return false; };
  const touches = (seen, o) => { const c = cellOf(o); return [c, c + 1, c - 1, c + W, c - W].some((n) => seen[n]); };
  const closed = flood(false);
  for (const r of rooms) {
    const got = reach(closed, r);
    if (r.secret && got) err.push('secreta aberta desde o início: ' + r.name);
    if (r === dun.bossRoom && got) err.push('chefe alcançável sem a chave');
    if (!r.secret && r !== dun.bossRoom && !got) err.push('sala inalcançável: ' + r.name);
  }
  const keys = sp.objects.filter((o) => o.kind === 'key');
  if (keys.length !== 1 || !closed[cellOf(keys[0])]) err.push('chave ausente ou inalcançável');
  if (!reach(flood(true), dun.bossRoom)) err.push('chefe inalcançável com a chave');
  for (const o of sp.objects) if (o.kind === 'lever') { const c = cellOf(o); if (!closed[c + W]) err.push('alavanca inalcançável'); if (bocas.has(c)) err.push('alavanca sobre parede falsa'); }
  const shop = DG.Populate.merchantSpot(dun, sp.objects);
  if (!shop || !closed[cellOf(shop)]) err.push('mercador ausente ou inalcançável sem a chave');
  else {
    solid.add(cellOf(shop)); // com ele no lugar, o caminho até o chefe continua livre
    if (!reach(flood(true), dun.bossRoom)) err.push('mercador bloqueia o caminho do chefe');
    solid.delete(cellOf(shop));
  }
  if (!sp.boss || sp.objects.filter((o) => o.kind === 'trapdoor').length !== 1) err.push('sem chefe ou alçapão');
  // com tudo aberto, nada fica de fora
  for (const s of dun.secrets) dun.openSecret(s);
  const all = flood(false);
  for (const r of rooms) if (r.secret && !reach(all, r)) err.push('secreta inalcançável: ' + r.name);
  for (const s of dun.secrets) if (!s.path.every((c) => all[at(c[0], c[1])])) err.push(`passagem bloqueada: ${rooms[s.a].name}-${rooms[s.b].name}`);
  for (const o of sp.objects) if (o.kind === 'chest' && !touches(all, o)) err.push('baú inalcançável');
  for (const e of sp.enemies) if (!all[cellOf(e)]) err.push('inimigo preso');

  // variantes coloridas: só na profundidade certa, e todas as liberadas até este andar aparecem nele
  const count = {};
  for (const e of sp.enemies) {
    count[e.type] = (count[e.type] || 0) + 1;
    const v = DG.ENEMY_VARIANTS[e.type];
    if (!DG.ENEMY_TYPES[e.type]) err.push('inimigo desconhecido: ' + e.type);
    if (v && e.depth < v.from) err.push('variante cedo demais: ' + e.type);
  }
  for (const id in DG.ENEMY_VARIANTS) if (DG.ENEMY_VARIANTS[id].from <= floor * 3 && !count[id]) err.push('variante ausente: ' + id);

  if (process.argv.includes('--map')) {
    const marks = {};
    for (const s of dun.secrets) for (const c of s.cells) marks[at(c[0], c[1])] = { crack: 'x', illusion: '?', lever: 'L' }[s.kind];
    for (const d of dun.doors) for (const c of d.cells) marks[at(c[0], c[1])] = d.boss ? 'B' : 'D';
    for (const e of sp.enemies) marks[cellOf(e)] = 'e';
    for (const o of sp.objects) { const m = { chest: '$', key: 'K', lever: '/' }[o.kind]; if (m) marks[cellOf(o)] = m; }
    for (const r of rooms) [...r.name].slice(0, r.w).forEach((ch, i) => (marks[at(r.x + i, r.y)] = ch));
    for (let y = 0; y < H; y++) { let s = ''; for (let x = 0; x < W; x++) s += marks[at(x, y)] || ' .#'[dun.grid[at(x, y)]]; console.log(s); }
  }
  const nSecret = rooms.filter((r) => r.secret).length;
  console.log(`andar ${floor} (${DG.LAYOUTS[floor].name}): ${W}x${H}, ${rooms.length - nSecret} salas, ${nSecret} salas secretas, ${dun.secrets.length} passagens secretas, ${sp.enemies.length} inimigos, ${sp.objects.length} objetos`);
  console.log('  inimigos:', Object.entries(count).map(([t, n]) => `${DG.ENEMY_TYPES[t].name} ${n}`).join(', '));
  for (const e of new Set(err)) console.log('  FALHA:', e);
  fails += err.length;
}
console.log(fails ? `${fails} falhas` : 'tudo certo');
process.exit(fails ? 1 : 0);
