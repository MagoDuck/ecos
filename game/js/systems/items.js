'use strict';
/*
 * Itens, raridades e tabelas de loot.
 * Ícones: GUI/3 Icons (Iconset, grade 10x6 de ícones 8x8). Molduras por raridade: GUI/1 Interface TileMapN.
 * Sprites no chão: objetos do tileset (moedas, poções, pergaminho, armas).
 */
DG.RARITY = [
  { id: 0, name: 'Comum', color: '#c9ccd6', mult: 1.0, affixes: 0, panel: 1 },
  { id: 1, name: 'Incomum', color: '#62d461', mult: 1.25, affixes: 1, panel: 5 },
  { id: 2, name: 'Raro', color: '#3fbfff', mult: 1.55, affixes: 2, panel: 6 },
  { id: 3, name: 'Épico', color: '#d56be6', mult: 1.9, affixes: 3, panel: 3 },
  { id: 4, name: 'Lendário', color: '#ffa526', mult: 2.4, affixes: 3, panel: 4 },
];

DG.ICON = {
  skull: 0, chest: 2, star: 4, sword: 6, potion: 7, ring: 8, close: 9, gem: 13, pause: 14,
  trophy: 21, check: 22, right: 23, left: 24, up: 25, down: 26, map: 27, crown: 30, lock: 31,
  gear: 34, key: 35, boot: 38, axe: 39, shield: 40, heart: 41, bolt: 42, plus: 49, exit: 52, armor: 54, spark: 55, hourglass: 58,
};

DG.SLOTS = ['weapon', 'armor', 'shield', 'ring'];
DG.SLOT_NAME = { weapon: 'Arma', armor: 'Armadura', shield: 'Escudo', ring: 'Anel' };
DG.SLOT_ICON = { weapon: DG.ICON.sword, armor: DG.ICON.armor, shield: DG.ICON.shield, ring: DG.ICON.ring };

DG.STAT_NAME = {
  atk: 'Ataque', def: 'Defesa', hp: 'Vida máx.', mp: 'Mana máx.', crit: 'Crítico',
  speed: 'Velocidade', lifesteal: 'Roubo de vida', mregen: 'Regen. mana', block: 'Bloqueio',
};
DG.STAT_PCT = { crit: true, speed: true, lifesteal: true, block: true };

/** Consumíveis (cinto, atalhos 1-4). */
DG.CONSUMABLES = {
  hp: { name: 'Poção de Vida', desc: 'Recupera 45% da vida.', icon: DG.ICON.heart, sprite: ['Bookshelf decor', 14], color: '#e8434b' },
  mp: { name: 'Poção de Mana', desc: 'Recupera 60% da mana.', icon: DG.ICON.bolt, sprite: ['Bookshelf decor', 15], color: '#2fa6ea' },
  elixir: { name: 'Elixir Verde', desc: 'Recupera tudo, cura lentidão e veneno e regenera por 6s.', icon: DG.ICON.plus, sprite: ['Bookshelf decor', 16], color: '#5fd35f' },
  scroll: { name: 'Pergaminho de Fogo', desc: 'Queima os inimigos próximos que estão à vista.', icon: DG.ICON.spark, sprite: ['Bookshelf decor', 23], color: '#ffb347' },
};
DG.CONSUMABLE_ORDER = ['hp', 'mp', 'elixir', 'scroll'];

DG.Items = {
  WEAPON_NAMES: {
    knight: ['Espada', 'Lâmina', 'Montante', 'Sabre'],
    archer: ['Arco', 'Arco Longo', 'Arco Curto', 'Besta'],
    mage: ['Cajado', 'Bastão', 'Varinha', 'Cetro'],
  },
  ARMOR_NAMES: ['Túnica', 'Cota de Malha', 'Couraça', 'Gibão', 'Armadura'],
  SHIELD_NAMES: ['Broquel', 'Escudo', 'Pavês', 'Rodela'],
  RING_NAMES: ['Anel', 'Aliança', 'Sinete', 'Argola'],
  PREFIX: [
    ['Enferrujado', 'de Ferro', 'Gasto', 'de Couro'],
    ['Reforçado', 'de Aço', 'Afiado', 'Robusto'],
    ['Rúnico', 'Brilhante', 'de Prata', 'Arcano'],
    ['Sombrio', 'Ancestral', 'Infernal', 'Dracônico'],
  ],
  LEGENDARY: {
    weapon: { knight: 'Lâmina do Rei Caído', archer: 'Arco da Aurora', mage: 'Cajado do Vazio Ancestral' },
    armor: 'Couraça do Dragão Negro',
    shield: 'Égide do Guardião Eterno',
    ring: 'Anel das Mil Masmorras',
  },
  AFFIXES: {
    weapon: ['crit', 'lifesteal', 'speed', 'mp', 'atk'],
    armor: ['hp', 'def', 'speed', 'mregen', 'hp'],
    shield: ['block', 'hp', 'def', 'atk'],
    ring: ['crit', 'atk', 'mp', 'mregen', 'lifesteal', 'speed', 'hp'],
  },

  rollRarity(floor, bonus = 0) {
    const r = DG.rand.next() * 100 - bonus - floor * 1.6;
    if (r < 2) return 4;
    if (r < 9) return 3;
    if (r < 25) return 2;
    if (r < 55) return 1;
    return 0;
  },

  affixValue(stat, lvl, mult) {
    const R = DG.rand;
    switch (stat) {
      case 'atk': return Math.round((1 + lvl * 0.9) * mult * R.range(0.6, 1));
      case 'def': return Math.round((1 + lvl * 0.7) * mult * R.range(0.6, 1));
      case 'hp': return Math.round((6 + lvl * 4) * mult * R.range(0.6, 1));
      case 'mp': return Math.round((5 + lvl * 2.5) * mult * R.range(0.6, 1));
      case 'crit': return Math.round((3 + lvl * 0.4) * mult * R.range(0.6, 1));
      case 'speed': return Math.round((3 + lvl * 0.3) * mult * R.range(0.6, 1));
      case 'lifesteal': return Math.max(1, Math.round((1.5 + lvl * 0.2) * mult * R.range(0.6, 1)));
      case 'mregen': return +((0.4 + lvl * 0.12) * mult * R.range(0.6, 1)).toFixed(1);
      case 'block': return Math.round((4 + lvl * 0.6) * mult * R.range(0.6, 1));
    }
    return 0;
  },

  /** Gera um equipamento. cls = classe do herói (nomeia a arma). */
  generate(floor, cls, opts = {}) {
    const R = DG.rand;
    const slot = opts.slot || R.weighted([['weapon', 3], ['armor', 3], ['shield', 2], ['ring', 2]]);
    const rarity = opts.rarity ?? this.rollRarity(floor, opts.bonus || 0);
    const rar = DG.RARITY[rarity];
    const lvl = Math.max(1, floor + R.int(-1, 1));
    const stats = {};
    const base = (v) => Math.max(1, Math.round(v * rar.mult * R.range(0.85, 1.1)));
    if (slot === 'weapon') stats.atk = base(3 + lvl * 2.2);
    if (slot === 'armor') { stats.def = base(2 + lvl * 1.4); stats.hp = base(4 + lvl * 3); }
    if (slot === 'shield') { stats.def = base(1 + lvl * 1.0); stats.block = Math.round(8 + rarity * 3 + lvl * 0.5); }
    if (slot === 'ring') {
      const s = R.pick(['atk', 'crit', 'mp', 'hp']);
      stats[s] = this.affixValue(s, lvl, rar.mult) + 1;
    }
    const pool = R.shuffle(this.AFFIXES[slot].slice());
    for (let i = 0; i < rar.affixes && i < pool.length; i++) {
      const s = pool[i];
      stats[s] = +((stats[s] || 0) + this.affixValue(s, lvl, rar.mult)).toFixed(1);
    }
    if (rarity === 4) {
      // bônus único dos lendários
      if (slot === 'weapon') stats.lifesteal = (stats.lifesteal || 0) + 4;
      if (slot === 'armor') stats.hp = (stats.hp || 0) + 25;
      if (slot === 'shield') stats.block = (stats.block || 0) + 8;
      if (slot === 'ring') stats.crit = (stats.crit || 0) + 8;
    }
    let name;
    if (rarity === 4) name = slot === 'weapon' ? this.LEGENDARY.weapon[cls] : this.LEGENDARY[slot];
    else {
      const noun = slot === 'weapon' ? R.pick(this.WEAPON_NAMES[cls]) : slot === 'armor' ? R.pick(this.ARMOR_NAMES) : slot === 'shield' ? R.pick(this.SHIELD_NAMES) : R.pick(this.RING_NAMES);
      name = noun + ' ' + R.pick(this.PREFIX[Math.min(3, rarity)]);
    }
    return { id: DG.Items.nextId++, kind: 'equip', slot, rarity, name, lvl, stats, cls };
  },
  nextId: 1,

  value(item) {
    let v = 8 + item.lvl * 4;
    for (const k in item.stats) v += Math.abs(item.stats[k]) * 1.5;
    return Math.round(v * (1 + item.rarity * 0.8));
  },

  /** Pontuação para comparação rápida (setas verde/vermelha). */
  score(item) {
    if (!item) return 0;
    const w = { atk: 3, def: 2.5, hp: 0.35, mp: 0.3, crit: 1.4, speed: 1.2, lifesteal: 2, mregen: 3, block: 1.2 };
    let s = 0;
    for (const k in item.stats) s += (w[k] || 1) * item.stats[k];
    return s;
  },

  statLines(item) {
    const lines = [];
    for (const k in item.stats) {
      const v = item.stats[k];
      lines.push(`+${v}${DG.STAT_PCT[k] ? '%' : ''} ${DG.STAT_NAME[k]}`);
    }
    return lines;
  },

  /**
   * Loot de inimigos/baús/caixas ("floor" é a profundidade do lugar, 1 a 9). source: 'enemy' | 'elite' | 'chest1' | 'chest2' | 'crate' | 'boss' | 'secret'
   * Retorna lista de descritores de coleta: {type:'gold', amount} | {type:'cons', id} | {type:'item', item}
   */
  roll(source, floor, cls) {
    const R = DG.rand;
    const out = [];
    const gold = (a, b) => out.push({ type: 'gold', amount: Math.round(R.int(a, b) * (1 + floor * 0.35)) });
    const cons = (p) => {
      if (R.chance(p)) out.push({ type: 'cons', id: R.weighted([['hp', 5], ['mp', 3], ['elixir', 0.8], ['scroll', 0.8]]) });
    };
    const equip = (p, bonus = 0, minR = 0) => {
      if (R.chance(p)) {
        const item = this.generate(floor, cls, { bonus });
        if (item.rarity < minR) return equip(1, bonus, minR);
        out.push({ type: 'item', item });
      }
    };
    switch (source) {
      case 'enemy': if (R.chance(0.55)) gold(1, 4); cons(0.12); equip(0.07); break;
      case 'elite': gold(4, 10); cons(0.45); equip(0.45, 12); break;
      case 'crate': if (R.chance(0.45)) gold(1, 3); cons(0.18); break;
      case 'chest1': gold(4, 12); cons(0.7); equip(0.65, 5); break;
      case 'chest2': gold(10, 22); cons(0.9); cons(0.5); equip(1, 20, 1); equip(0.35, 10); break;
      case 'secret': gold(20, 35); cons(1); cons(1); equip(1, 45, 2); equip(1, 25, 1); break;
      case 'boss':
        gold(60, 90); cons(1); cons(1); cons(1);
        out.push({ type: 'item', item: this.generate(floor, cls, { rarity: floor >= 6 ? 4 : R.chance(0.5) ? 4 : 3 }) });
        equip(1, 30, 2);
        break;
    }
    return out;
  },
};
