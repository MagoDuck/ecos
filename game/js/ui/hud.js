'use strict';
/* HUD durante o jogo: vida/mana/XP, andar, ouro, chaves, vidas, minimapa, barra de ações, chefe, alvo, mensagens. */
DG.HUD = {
  mini: null,
  miniT: 0,

  draw(ctx, g) {
    const p = g.player, U = DG.UI;
    const W = g.uiW, H = g.uiH;
    g.hudRects = [];

    // ---------- textos flutuantes (coordenadas do mundo) ----------
    for (const t of g.fx.texts) {
      const s = g.worldToUI(t.x, t.y);
      ctx.globalAlpha = Math.min(1, t.life / (t.life0 * 0.4));
      U.text(ctx, t.str, s.x, s.y, { align: 'center', color: t.color, size: t.big ? 16 : 8 });
    }
    ctx.globalAlpha = 1;

    // ---------- status (canto superior esquerdo) ----------
    const px = 4, py = 4, pw = 156, ph = 62;
    U.panel(ctx, px, py, pw, ph, 'header', 1);
    U.text(ctx, p.cls.name, px + 8, py + 5, { color: p.cls.color });
    U.text(ctx, 'Nv ' + p.level, px + pw - 8, py + 5, { align: 'right', color: '#ffe14a' });
    U.icon(ctx, DG.ICON.heart, px + 7, py + 21, 4);
    U.bar(ctx, px + 18, py + 17, pw - 26, p.hp / p.maxHp, 'red', 16);
    U.text(ctx, `${Math.ceil(p.hp)}/${p.maxHp}`, px + 18 + (pw - 26) / 2, py + 21, { align: 'center', size: 8 });
    U.icon(ctx, DG.ICON.bolt, px + 7, py + 37, 6);
    U.bar(ctx, px + 18, py + 33, pw - 26, p.mp / p.maxMp, 'blue', 16);
    U.text(ctx, `${Math.floor(p.mp)}/${p.maxMp}`, px + 18 + (pw - 26) / 2, py + 37, { align: 'center', size: 8 });
    U.bar(ctx, px + 18, py + 50, pw - 26, p.xp / DG.xpForLevel(p.level), 'green', 8);
    U.icon(ctx, DG.ICON.star, px + 7, py + 50, 3);
    if (p.regenT > 0) U.icon(ctx, DG.ICON.plus, px + pw + 4, py + 4, 4);

    // ---------- minimapa + andar (canto superior direito) ----------
    const mw = 104, mh = 78, mx = W - mw - 4, my = 4;
    U.panel(ctx, mx, my, mw, mh, 'framed', 1);
    this.drawMinimap(ctx, g, mx + 6, my + 6, mw - 12, mh - 12, 2);
    const iy = my + mh + 2;
    U.panel(ctx, mx, iy, mw, 44, 'plain', 7);
    U.text(ctx, 'Andar ' + g.floor + '/' + DG.FINAL_FLOOR, mx + mw / 2, iy + 5, { align: 'center', color: '#ffe14a' });
    U.icon(ctx, DG.ICON.gem, mx + 7, iy + 18, 3);
    U.text(ctx, DG.fmt(p.inv.gold), mx + 18, iy + 18, { color: '#ffe9a0' });
    U.icon(ctx, DG.ICON.key, mx + 62, iy + 18, p.inv.keys ? 3 : 7);
    U.text(ctx, 'x' + p.inv.keys, mx + 73, iy + 18, { color: p.inv.keys ? '#ffe14a' : '#8d8a9a' });
    for (let i = 0; i < 3; i++) U.icon(ctx, DG.ICON.heart, mx + 7 + i * 11, iy + 31, i < p.lives ? 1 : 7);
    U.text(ctx, 'Vidas', mx + 44, iy + 31, { color: '#c9b8a8' });

    // ---------- barra de ações (inferior central) ----------
    const slots = [
      { icon: p.cls.attack.type === 'melee' ? DG.ICON.sword : p.cls.attack.type === 'arrow' ? DG.ICON.up : DG.ICON.spark, key: 'J', cd: p.cd.attack / p.cls.attack.cd, set: 2 },
      { icon: p.cls.skills[0].icon, key: 'K', cd: p.cd.s0 / p.cls.skills[0].cd, set: 6, mana: p.cls.skills[0].mana },
      { icon: p.cls.skills[1].icon, key: 'L', cd: p.cd.s1 / p.cls.skills[1].cd, set: 6, mana: p.cls.skills[1].mana },
      { icon: DG.ICON.boot, key: 'Esp', cd: p.cd.dash / 0.75, set: 5 },
      null,
      ...DG.CONSUMABLE_ORDER.map((id, i) => ({ icon: DG.CONSUMABLES[id].icon, key: '' + (i + 1), count: p.inv.belt[id], cons: id, set: id === 'hp' ? 1 : id === 'mp' ? 6 : id === 'elixir' ? 4 : 3 })),
    ];
    if (DG.Input.touchMode) slots.splice(0, 5);
    const ss = 24, gap = 3;
    const totalW = slots.reduce((a, s) => a + (s ? ss + gap : 8), -gap);
    let sx = Math.round(W / 2 - totalW / 2);
    const sy = H - ss - 14;
    const bar = { x: sx - 6, y: sy - 6, w: totalW + 12, h: ss + 18 };
    U.panel(ctx, bar.x, bar.y, bar.w, bar.h, 'plain', 1);
    g.hudRects.push(bar);
    const m = g.mouseUI();
    let hoverTip = null;
    for (const s of slots) {
      if (!s) { sx += 8; continue; }
      const noMana = s.mana && p.mp < s.mana;
      const empty = s.count === 0;
      U.slot(ctx, sx, sy, ss, noMana ? 3 : 1, 'slotDark');
      ctx.globalAlpha = empty ? 0.35 : 1;
      U.icon(ctx, s.icon, sx + 4, sy + 4, noMana ? 7 : s.set, 2);
      ctx.globalAlpha = 1;
      if (s.cd > 0) {
        ctx.fillStyle = 'rgba(8,6,16,0.7)';
        const hh = Math.round((ss - 4) * DG.clamp(s.cd, 0, 1));
        ctx.fillRect(sx + 2, sy + 2 + (ss - 4 - hh), ss - 4, hh);
      }
      U.text(ctx, s.key, sx + 1, sy + ss + 1, { size: 8, color: '#bfb7a8' });
      if (s.count !== undefined) U.text(ctx, '' + s.count, sx + ss - 2, sy + ss - 9, { align: 'right', color: empty ? '#8d8a9a' : '#ffffff' });
      if (s.mana) U.text(ctx, '' + s.mana, sx + ss - 2, sy + 1, { align: 'right', color: '#7fc8ff' });
      if (g.state === 'playing' && U.inRect(m.x, m.y, sx, sy, ss, ss)) {
        hoverTip = { x: sx, y: sy, s };
        if (s.cons && DG.Input.mouse.clicked) p.useConsumable(g, s.cons);
      }
      sx += ss + gap;
    }
    if (hoverTip) this.slotTooltip(ctx, g, hoverTip);

    // ---------- chefe ----------
    if (g.boss && !g.boss.dead && g.boss.state !== 'dormant') {
      const b = g.boss;
      const bw = Math.min(300, W - 40), bx = Math.round(W / 2 - bw / 2), by = bar.y - 34;
      U.panel(ctx, bx - 6, by - 4, bw + 12, 32, 'strip', 2 + 1);
      U.text(ctx, b.name, W / 2, by, { align: 'center', color: '#ffd0d0' });
      U.bar(ctx, bx, by + 11, bw, b.hp / b.maxHp, 'red', 16, 1);
      U.text(ctx, 'Fase ' + b.phase, bx + bw - 4, by, { align: 'right', color: '#ff8080' });
      U.icon(ctx, DG.ICON.skull, bx + 2, by, 1);
    } else if (g.target && g.targetT > 0) {
      // ---------- alvo atual ----------
      const e = g.target;
      const tw = 150, tx = Math.round(W / 2 - tw / 2), ty = 6;
      ctx.globalAlpha = Math.min(1, g.targetT * 2);
      U.panel(ctx, tx, ty, tw, 30, 'plain', e.elite ? 4 : 1);
      U.text(ctx, e.name, tx + 6, ty + 5, { color: e.elite ? '#ffb070' : '#f2ead8' });
      U.text(ctx, 'Nv ' + e.level, tx + tw - 6, ty + 5, { align: 'right', color: '#c9b8a8' });
      U.bar(ctx, tx + 6, ty + 15, tw - 12, Math.max(0, e.hp) / e.maxHp, 'red', 8);
      ctx.globalAlpha = 1;
    }

    // ---------- mensagens ----------
    let my2 = bar.y - (g.boss ? 48 : 12);
    for (let i = g.messages.length - 1; i >= 0; i--) {
      const msg = g.messages[i];
      ctx.globalAlpha = msg.t > 4 ? 5 - msg.t : 1;
      U.text(ctx, msg.text, 8, my2, { color: msg.color });
      my2 -= 11;
    }
    ctx.globalAlpha = 1;

    // ---------- prompt de interação ----------
    if (g.interactTarget && g.interactTarget.prompt && g.state === 'playing') {
      const o = g.interactTarget;
      const s = g.worldToUI(o.x, o.y - 30);
      const label = (DG.Input.touchMode ? '' : '[E] ') + o.prompt;
      const w = U.width(ctx, label) + 12;
      U.panel(ctx, s.x - w / 2, s.y - 8, w, 18, 'strip', 1);
      U.text(ctx, label, s.x, s.y - 4, { align: 'center', color: '#ffe14a' });
    }

    // ---------- faixa de título (andar / chefe) ----------
    if (g.banner) {
      const b = g.banner;
      const a = Math.min(1, b.t * 3, (b.dur - b.t) * 2);
      ctx.globalAlpha = Math.max(0, a);
      const by = Math.round(H * 0.24);
      ctx.fillStyle = 'rgba(6,4,14,0.55)';
      ctx.fillRect(0, by - 6, W, 44);
      U.text(ctx, b.title, W / 2, by, { align: 'center', size: 16, color: b.boss ? '#ff6060' : '#ffe14a' });
      if (b.sub) U.text(ctx, b.sub, W / 2, by + 22, { align: 'center', color: '#e8dcc8' });
      ctx.globalAlpha = 1;
    }
  },

  slotTooltip(ctx, g, h) {
    const U = DG.UI, p = g.player, s = h.s;
    let title, desc;
    if (s.cons) {
      const c = DG.CONSUMABLES[s.cons];
      title = c.name;
      desc = c.desc;
    } else if (s.mana) {
      const sk = p.cls.skills[s.key === 'K' ? 0 : 1];
      title = sk.name + ' (' + sk.mana + ' mana)';
      desc = sk.desc;
    } else if (s.key === 'J') {
      title = 'Ataque básico';
      desc = 'J ou botão esquerdo do mouse (mira no cursor).';
    } else {
      title = 'Esquiva';
      desc = 'Espaço ou Shift: avanço rápido e invulnerável.';
    }
    const w = Math.max(U.width(ctx, title), 150) + 12;
    const lines = U.wrap(ctx, desc, w - 12);
    const hh = 18 + lines.length * 10;
    const x = DG.clamp(h.x - w / 2 + 12, 2, g.uiW - w - 2), y = h.y - hh - 12;
    U.panel(ctx, x, y, w, hh, 'plain', 1);
    U.text(ctx, title, x + 6, y + 5, { color: '#ffe14a' });
    lines.forEach((l, i) => U.text(ctx, l, x + 6, y + 16 + i * 10, { color: '#e8dcc8' }));
  },

  /** Minimapa: 1 pixel por tile num canvas auxiliar, ampliado e centralizado no jogador. */
  buildMini(g) {
    const d = g.dun;
    if (!this.mini || this.mini.width !== d.W || this.mini.height !== d.H) {
      this.mini = document.createElement('canvas');
      this.mini.width = d.W;
      this.mini.height = d.H;
      this.miniCtx = this.mini.getContext('2d');
      this.miniImg = this.miniCtx.createImageData(d.W, d.H);
    }
    const data = this.miniImg.data;
    for (let i = 0; i < d.W * d.H; i++) {
      const o = i * 4;
      if (!d.explored[i] || d.grid[i] === 0) { data[o + 3] = 0; continue; }
      if (d.grid[i] === 1) {
        if (d.blockers[i]) { data[o] = 220; data[o + 1] = 160; data[o + 2] = 60; }
        else { data[o] = 58; data[o + 1] = 70; data[o + 2] = 112; }
      } else { data[o] = 182; data[o + 1] = 190; data[o + 2] = 210; }
      data[o + 3] = 255;
    }
    this.miniCtx.putImageData(this.miniImg, 0, 0);
  },

  drawMinimap(ctx, g, x, y, w, h, zoom, full = false) {
    this.miniT -= 1 / 60;
    if (this.miniT <= 0 || this.miniDun !== g.dun) {
      this.buildMini(g);
      this.miniT = 0.25;
      this.miniDun = g.dun;
    }
    const d = g.dun, p = g.player;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(x, y, w, h);
    let ox, oy;
    if (full) {
      ox = x + (w - d.W * zoom) / 2;
      oy = y + (h - d.H * zoom) / 2;
    } else {
      ox = Math.round(x + w / 2 - (p.x / 16) * zoom);
      oy = Math.round(y + h / 2 - (p.y / 16) * zoom);
    }
    ctx.drawImage(this.mini, ox, oy, d.W * zoom, d.H * zoom);
    const mark = (wx, wy, color, size = 2) => {
      const tx = Math.floor(wx / 16), ty = Math.floor(wy / 16);
      if (!d.explored[d.idx(tx, ty)]) return;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(ox + (wx / 16) * zoom - size / 2), Math.round(oy + (wy / 16) * zoom - size / 2), size, size);
    };
    const sz = Math.max(2, zoom);
    for (const o of g.objects) {
      if (o instanceof DG.Obj.Chest && !o.opened) mark(o.x, o.y, '#ffd23f', sz);
      else if (o instanceof DG.Obj.Trapdoor && !o.hidden) mark(o.x, o.y - 8, '#7fb2ff', sz + 1);
      else if (o instanceof DG.Obj.Pickup && o.type === 'key') mark(o.x, o.y, '#ffe14a', sz + 1);
    }
    for (const e of g.enemies) if (!e.dead && e.seen) mark(e.x, e.y, e.boss ? '#ff3030' : '#e8434b', e.boss ? sz + 2 : sz);
    if (Math.floor(g.realTime * 3) % 2 === 0 || full) mark(p.x, p.y, '#ffffff', sz + 1);
    ctx.restore();
  },
};
