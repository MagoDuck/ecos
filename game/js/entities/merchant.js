'use strict';
/*
 * Mercador (um por andar, na antessala do chefe): personagem parado com quem se negocia, e as regras da loja
 * (estoque, preços e melhoria de equipamento). A tela da loja está em js/ui/shop.js.
 */
DG.Obj.Merchant = class extends DG.Actor {
  constructor(x, y) {
    super(x, y);
    this.layer = 'sort';
    this.solidBox = { x: x - 6, y: y - 6, w: 12, h: 6 };
    this.icon = DG.ICON.gem;
  }
  get sortY() {
    return this.y;
  }
  get prompt() {
    return 'Negociar';
  }
  interactRange() {
    return 28;
  }
  interact(game, by) {
    game.screens.openShop(by);
  }
  update(dt, game) {
    this.animT += dt;
    this.play('Idle', 5);
    let near = null, d = 90;
    for (const p of game.players) {
      const pd = DG.dist(p.x, p.y, this.x, this.y);
      if (p.alive && pd < d) { near = p; d = pd; }
    }
    if (near) this.setFacing(near.x - this.x, near.y - this.y);
    else this.setFacing(0, 1);
    game.addLight(this.x, this.y - 8, 62, 0, 'o');
  }
  draw(ctx, game) {
    this.drawSprite(ctx, DG.PATH.merchant);
    // moeda flutuando: mostra de longe que ali há uma loja
    DG.UI.icon(ctx, this.icon, this.x - 4, this.y - 32 + Math.sin(game.time * 3) * 1.5, 3);
  }
};

DG.Shop = {
  SLOTS: ['weapon', 'armor', 'shield', 'ring'],
  MAX_UP: 5, // melhorias por item
  UP_STEP: 0.08, // cada melhoria soma 8% dos atributos originais
  /** Preço das poções no 1º andar; nos outros, multiplica pelo número do andar. */
  CONS_PRICE: { hp: 35, mp: 25, elixir: 110, scroll: 70 },
  /** Chance de cada raridade no estoque, por andar (Incomum, Raro, Épico, Lendário). */
  RARITY: { 1: [[1, 5], [2, 4], [3, 1]], 2: [[1, 2], [2, 5], [3, 3]], 3: [[2, 5], [3, 5], [4, 0.6]] },

  /** Estoque do andar: para cada herói, uma peça de cada tipo (a arma é sempre da classe dele). */
  stock(floor, players) {
    return players.map((p) => this.SLOTS.map((slot) => DG.Items.generate(floor * 3, p.clsId, { slot, rarity: DG.rand.weighted(this.RARITY[floor]) })));
  },
  round: (v) => Math.max(5, Math.round(v / 5) * 5),
  consPrice(id, floor) {
    return this.CONS_PRICE[id] * floor;
  },
  itemPrice(item) {
    return this.round(DG.Items.value(item) * 1.6);
  },
  /** Cada melhoria no mesmo item custa mais que a anterior. */
  upPrice(item) {
    return this.round(DG.Items.value({ ...item, stats: item.base || item.stats }) * 0.45 * (1 + (item.up || 0) * 0.6));
  },

  /** Cópia do item com uma melhoria a mais. */
  upgraded(item) {
    const base = item.base || item.stats, up = (item.up || 0) + 1, stats = {};
    Object.keys(base).forEach((k, i) => {
      let v = base[k] * (1 + this.UP_STEP * up);
      if (i === 0) v = Math.max(v, base[k] + up); // o atributo principal sempre sobe
      stats[k] = k === 'mregen' ? +v.toFixed(1) : Math.round(v);
    });
    const plain = item.plain || item.name;
    return { ...item, base: { ...base }, plain, stats, up, name: plain + ' +' + up };
  },
};
