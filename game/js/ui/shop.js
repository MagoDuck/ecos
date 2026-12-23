'use strict';
/* Tela da loja do mercador: poções, equipamentos e melhoria do que está equipado (três colunas de quatro). */
Object.assign(DG.Screens.prototype, {
  openShop(p) {
    this.shopPlayer = p.index;
    this.shopSel = { c: 0, r: 0 };
    this.open('shop');
  },
  shopHero() {
    return this.g.players[this.shopPlayer] || this.g.player;
  },

  shopLayout() {
    const g = this.g;
    const w = Math.min(400, g.uiW - 8), h = Math.min(290, g.uiH - 8);
    const x = Math.round(g.uiW / 2 - w / 2), y = Math.round(g.uiH / 2 - h / 2);
    const rowH = h >= 280 ? 30 : 26, ss = rowH - 3, colW = (w - 20) / 3, top = y + 33;
    const cells = [];
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) cells.push({ c, r, x: Math.round(x + 10 + c * colW), y: top + r * rowH, w: Math.floor(colW) - 4, h: ss });
    const by = y + h - 24;
    return { x, y, w, h, ss, colW, cells, detail: { x: x + 8, y: top + 4 * rowH + 2, w: w - 16, h: by - 4 - (top + 4 * rowH + 2) }, close: { x: x + 10, y: by, w: 60, h: 18 }, buy: { x: x + w - 130, y: by, w: 120, h: 18 } };
  },

  /** O que está à venda naquela posição: { kind, price, ... } ou, se não der para comprar, { why }. */
  shopEntry(c, r) {
    const g = this.g, p = this.shopHero(), S = DG.Shop;
    if (c === 0) {
      const id = DG.CONSUMABLE_ORDER[r];
      return { kind: 'cons', id, price: S.consPrice(id, g.floor), why: p.inv.belt[id] >= DG.BELT_MAX ? 'Cinto cheio' : null };
    }
    if (c === 1) {
      const item = g.shop[p.index] && g.shop[p.index][r];
      return item ? { kind: 'item', item, price: S.itemPrice(item), why: null } : { kind: 'item', slot: S.SLOTS[r], why: 'Vendido' };
    }
    const slot = S.SLOTS[r], item = p.inv.equip[slot];
    if (!item) return { kind: 'up', slot, why: 'Nada equipado' };
    const max = (item.up || 0) >= S.MAX_UP;
    return { kind: 'up', slot, item, price: max ? undefined : S.upPrice(item), why: max ? 'Melhoria máxima' : null };
  },

  shopBuy() {
    const g = this.g, p = this.shopHero(), inv = p.inv, purse = g.player.inv; // o ouro é da dupla
    const e = this.shopEntry(this.shopSel.c, this.shopSel.r);
    const fail = (t) => { DG.Sfx.play('error'); this.note(t); };
    if (e.why) return fail(e.why);
    if (purse.gold < e.price) return fail('Ouro insuficiente');
    if (e.kind === 'cons') {
      inv.addConsumable(e.id);
      this.note(DG.CONSUMABLES[e.id].name + ' no cinto');
    } else if (e.kind === 'item') {
      const old = inv.equip[e.item.slot], better = DG.Items.score(e.item) > DG.Items.score(old);
      if ((old || !better) && inv.freeSlots() === 0) return fail('Mochila cheia');
      if (better) {
        if (old) inv.addItem(old);
        inv.equip[e.item.slot] = e.item;
      } else inv.addItem(e.item);
      g.shop[p.index][this.shopSel.r] = null;
      this.note(better ? 'Comprado e equipado' : 'Comprado: está na mochila');
    } else {
      const it = (inv.equip[e.slot] = DG.Shop.upgraded(e.item));
      this.note('Melhorado para +' + it.up);
    }
    purse.gold -= e.price;
    p.recalc();
    DG.Sfx.play(e.kind === 'up' ? 'unlock' : 'coin');
  },

  updateShop() {
    const g = this.g, I = DG.Input, p = this.shopHero(), L = this.shopLayout(), s = this.shopSel, m = g.mouseUI();
    const close = () => { g.state = 'playing'; I.endFrame(); I.mouse.down = false; };
    if (this.t < 0.12) return;
    if (I.isPressed('back') || I.isPressed('inventory')) return close();
    const was = s.c * 4 + s.r;
    if (I.isPressed('left') || p.ctl.isPressed('left')) s.c = (s.c + 2) % 3;
    if (I.isPressed('right') || p.ctl.isPressed('right')) s.c = (s.c + 1) % 3;
    if (I.isPressed('up') || p.ctl.isPressed('up')) s.r = (s.r + 3) % 4;
    if (I.isPressed('down') || p.ctl.isPressed('down')) s.r = (s.r + 1) % 4;
    if (s.c * 4 + s.r !== was) DG.Sfx.play('click');
    if (I.isPressed('confirm') || I.isPressed('interact') || p.ctl.isPressed('interact')) return this.shopBuy();
    if (!I.mouse.clicked) return;
    const hit = (b) => DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h);
    if (hit(L.close)) return close();
    if (hit(L.buy)) return this.shopBuy();
    for (const b of L.cells) if (hit(b)) {
      const again = s.c === b.c && s.r === b.r && this.t - this.lastClick < 0.4;
      s.c = b.c;
      s.r = b.r;
      this.lastClick = again ? -9 : this.t;
      if (again) this.shopBuy();
      else DG.Sfx.play('click');
    }
  },

  drawShop(ctx) {
    const g = this.g, U = DG.UI, p = this.shopHero(), L = this.shopLayout(), gold = g.player.inv.gold, m = g.mouseUI();
    this.dim(ctx, 0.55);
    U.panel(ctx, L.x, L.y, L.w, L.h, 'header', 1);
    U.text(ctx, g.coop ? 'Mercador - Jogador ' + (p.index + 1) : 'Mercador', L.x + L.w / 2, L.y + 5, { align: 'center', color: g.coop ? DG.PLAYER_COLORS[p.index] : '#ffe14a' });
    const gt = DG.fmt(gold), gw = U.width(ctx, gt);
    U.icon(ctx, DG.ICON.gem, L.x + L.w - 20 - gw, L.y + 5, 3);
    U.text(ctx, gt, L.x + L.w - 9, L.y + 5, { align: 'right', color: '#ffd23f' });
    ['Poções', 'Equipamentos', 'Melhorar'].forEach((t, c) => U.text(ctx, t, L.x + 10 + c * L.colW, L.y + 21, { color: '#e0d4c4' }));
    for (const b of L.cells) {
      const e = this.shopEntry(b.c, b.r), sel = b.c === this.shopSel.c && b.r === this.shopSel.r, off = !!e.why;
      if (sel) {
        ctx.fillStyle = 'rgba(255,225,74,0.16)';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
      ctx.globalAlpha = off && !(e.kind === 'up' && e.item) ? 0.45 : 1;
      U.slot(ctx, b.x, b.y, L.ss, e.kind === 'cons' ? 7 : e.item ? DG.RARITY[e.item.rarity].panel : 1, 'slot');
      const mid = Math.floor(b.x + L.ss / 2), midY = Math.floor(b.y + L.ss / 2);
      if (e.kind === 'cons') {
        const im = DG.Assets.obj(...DG.CONSUMABLES[e.id].sprite);
        if (im) ctx.drawImage(im, Math.round(mid - im.width / 2), Math.round(midY - im.height / 2));
      } else {
        const slot = e.item ? e.item.slot : e.slot;
        U.icon(ctx, DG.SLOT_ICON[slot], mid - 8, midY - 8, e.item ? (e.item.rarity === 4 ? 3 : 5) : 7, 2);
      }
      const tx = b.x + L.ss + 5, ty = b.y + Math.floor(L.ss / 2) - 10;
      const label = e.kind === 'cons' ? DG.CONSUMABLES[e.id].name.replace('Pergaminho de Fogo', 'Pergaminho') : DG.SLOT_NAME[e.item ? e.item.slot : e.slot] + (e.item && e.item.up ? ' +' + e.item.up : '');
      U.text(ctx, label, tx, ty, { color: e.item ? DG.RARITY[e.item.rarity].color : '#f2ead8' });
      if (e.price && !e.why) {
        U.icon(ctx, DG.ICON.gem, tx, ty + 11, 3);
        U.text(ctx, DG.fmt(e.price), tx + 11, ty + 11, { color: gold >= e.price ? '#ffd23f' : '#ff8080' });
      } else U.text(ctx, e.why, tx, ty + 11, { color: '#b4b0c2' });
      ctx.globalAlpha = 1;
      if (sel) {
        ctx.strokeStyle = '#ffe14a';
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      }
    }
    this.drawShopDetail(ctx, L.detail);
    const e = this.shopEntry(this.shopSel.c, this.shopSel.r);
    const over = (b) => U.inRect(m.x, m.y, b.x, b.y, b.w, b.h);
    U.button(ctx, L.close.x, L.close.y, L.close.w, L.close.h, 'Fechar', { hover: over(L.close) });
    ctx.globalAlpha = e.why || gold < e.price ? 0.4 : 1;
    U.button(ctx, L.buy.x, L.buy.y, L.buy.w, L.buy.h, (e.kind === 'up' ? 'Melhorar' : 'Comprar') + (e.price && !e.why ? ' (' + DG.fmt(e.price) + ')' : ''), { hover: over(L.buy), color: 'green' });
    ctx.globalAlpha = 1;
    if (this.t < (this.noteT || 0)) U.text(ctx, this.noteText, (L.close.x + L.close.w + L.buy.x) / 2, L.buy.y + 5, { align: 'center', color: '#ffe14a' });
    if (L.y + L.h + 12 <= g.uiH) U.text(ctx, DG.Input.touchMode ? 'Toque em um item e depois em Comprar' : 'Enter/clique duplo: comprar   Esc: sair', L.x + L.w / 2, L.y + L.h + 2, { align: 'center', color: '#b4b0c2', outline: true });
  },

  drawShopDetail(ctx, d) {
    const U = DG.UI, p = this.shopHero(), e = this.shopEntry(this.shopSel.c, this.shopSel.r);
    U.panel(ctx, d.x, d.y, d.w, d.h, 'plain', 7);
    const x = d.x + 7, y = d.y + 5, x2 = d.x + Math.round(d.w / 2) + 4, half = d.w / 2 - 14;
    if (e.kind === 'cons') {
      const c = DG.CONSUMABLES[e.id];
      U.text(ctx, c.name, x, y, { color: '#ffe14a' });
      U.wrap(ctx, c.desc, d.w - 14).forEach((l, i) => U.text(ctx, l, x, y + 13 + i * 10));
      U.text(ctx, 'No cinto: ' + p.inv.belt[e.id] + ' de ' + DG.BELT_MAX, x, y + 37, { color: '#e0d4c4' });
      return;
    }
    if (!e.item) {
      U.text(ctx, e.kind === 'item' ? 'Este item já foi vendido.' : 'Equipe algo neste espaço para melhorar.', x, y, { color: '#b4b0c2' });
      return;
    }
    const col = (item, title, cx, lines) => {
      U.text(ctx, title, cx, y, { color: '#e0d4c4' });
      U.text(ctx, item.name, cx, y + 10, { color: DG.RARITY[item.rarity].color });
      lines.forEach((l, i) => U.text(ctx, l[0], cx, y + 21 + i * 10, { color: l[1] || '#f2ead8' }));
    };
    const plain = (item) => DG.Items.statLines(item).map((l) => [l]);
    if (e.kind === 'item') {
      const own = p.inv.equip[e.item.slot], diff = DG.Items.score(e.item) - DG.Items.score(own);
      col(e.item, 'À venda' + (Math.abs(diff) < 0.5 ? '' : diff > 0 ? ' (melhor)' : ' (pior)'), x, plain(e.item));
      if (own) col(own, 'Equipado agora', x2, plain(own));
      else U.text(ctx, 'Nada equipado neste espaço', x2, y, { color: '#7dff7d' });
      return;
    }
    col(e.item, 'Agora', x, plain(e.item));
    if (e.why) U.text(ctx, 'Este item já está no máximo.', x2, y, { color: '#b4b0c2' });
    else {
      const next = DG.Shop.upgraded(e.item), a = DG.Items.statLines(e.item);
      col(next, 'Depois da melhoria', x2, DG.Items.statLines(next).map((l, i) => [l, l !== a[i] ? '#7dff7d' : null]));
    }
  },
});
