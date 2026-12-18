'use strict';
/* Inventário: mochila (20 espaços), equipamentos (4 slots), cinto de consumíveis, ouro e chaves. */
DG.BAG_SIZE = 20;
DG.BELT_MAX = 9;

DG.Inventory = class {
  constructor() {
    this.bag = new Array(DG.BAG_SIZE).fill(null);
    this.equip = { weapon: null, armor: null, shield: null, ring: null };
    this.belt = { hp: 2, mp: 1, elixir: 0, scroll: 0 };
    this.gold = 0;
    this.keys = 0;
  }

  freeSlots() {
    return this.bag.filter((b) => !b).length;
  }

  addItem(item) {
    const i = this.bag.indexOf(null);
    if (i < 0) return -1;
    this.bag[i] = item;
    return i;
  }

  /** Equipa o item da mochila (troca com o equipado, se houver). */
  equipFromBag(i) {
    const item = this.bag[i];
    if (!item || item.kind !== 'equip') return false;
    const prev = this.equip[item.slot];
    this.equip[item.slot] = item;
    this.bag[i] = prev || null;
    return true;
  }

  unequip(slot) {
    const item = this.equip[slot];
    if (!item) return false;
    const i = this.bag.indexOf(null);
    if (i < 0) return false;
    this.bag[i] = item;
    this.equip[slot] = null;
    return true;
  }

  /** Desmancha o item em ouro. */
  salvage(i) {
    const item = this.bag[i];
    if (!item) return 0;
    const v = Math.max(1, Math.round(DG.Items.value(item) * 0.5));
    this.gold += v;
    this.bag[i] = null;
    return v;
  }

  addConsumable(id, n = 1) {
    if (this.belt[id] >= DG.BELT_MAX) return false;
    this.belt[id] = Math.min(DG.BELT_MAX, this.belt[id] + n);
    return true;
  }

  bonus() {
    const b = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0, speed: 0, lifesteal: 0, mregen: 0, block: 0 };
    for (const s of DG.SLOTS) {
      const it = this.equip[s];
      if (!it) continue;
      for (const k in it.stats) b[k] += it.stats[k];
    }
    return b;
  }

  serialize() {
    return { bag: this.bag, equip: this.equip, belt: this.belt, gold: this.gold };
  }
  static from(data) {
    const inv = new DG.Inventory();
    if (!data) return inv;
    inv.bag = data.bag.slice(0, DG.BAG_SIZE);
    while (inv.bag.length < DG.BAG_SIZE) inv.bag.push(null);
    inv.equip = Object.assign(inv.equip, data.equip);
    inv.belt = Object.assign(inv.belt, data.belt);
    inv.gold = data.gold | 0;
    let maxId = 0;
    for (const it of [...inv.bag, ...Object.values(inv.equip)]) if (it && it.id > maxId) maxId = it.id;
    DG.Items.nextId = maxId + 1;
    return inv;
  }
};
