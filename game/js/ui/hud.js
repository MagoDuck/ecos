'use strict';
/* HUD durante o jogo: vida/mana/XP, andar, ouro, chaves, vidas, minimapa, barra de ações, chefe, alvo, mensagens. */
DG.HUD = {
  mini: null,
  miniT: 0,

  draw(ctx, g) {
    const p = g.player, U = DG.UI;
    const W = g.uiW, H = g.uiH;
    g.hudRects = [];
    let hoverTip = null;

    // ---------- textos flutuantes (coordenadas do mundo) ----------
    for (const t of g.fx.texts) {
      const s = g.worldToUI(t.x, t.y);
      ctx.globalAlpha = Math.min(1, t.life / (t.life0 * 0.4));
      U.text(ctx, t.str, s.x, s.y, { align: 'center', color: t.color, size: t.big ? 16 : 8, outline: true });
    }
    ctx.globalAlpha = 1;
    if (g.coop) this.drawTags(ctx, g);

    // ---------- status (canto superior esquerdo) ----------
    if (!g.coop) {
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
    }

    // ---------- minimapa + andar (canto superior direito) ----------
    const mw = 104, mh = 78, mx = W - mw - 4, my = 4;
    U.panel(ctx, mx, my, mw, mh, 'framed', 1);
    this.drawMinimap(ctx, g, mx + 6, my + 6, mw - 12, mh - 12, 2);
    const iy = my + mh + 2;
    U.panel(ctx, mx, iy, mw, 44, 'plain', 7);
    U.text(ctx, 'Andar ' + g.floor + '/' + DG.FINAL_FLOOR, mx + mw / 2, iy + 5, { align: 'center', color: '#ffe14a' });
    U.icon(ctx, DG.ICON.gem, mx + 7, iy + 18, 3);
    U.text(ctx, DG.fmt(p.inv.gold), mx + 18, iy + 18, { color: '#ffe9a0' });
    ctx.globalAlpha = p.inv.keys ? 1 : 0.5;
    U.icon(ctx, DG.ICON.key, mx + 62, iy + 18, 3);
    ctx.globalAlpha = 1;
    U.text(ctx, 'x' + p.inv.keys, mx + 73, iy + 18, { color: p.inv.keys ? '#ffe14a' : '#b4b0c2' });
    for (let i = 0; i < 3; i++) U.icon(ctx, DG.ICON.heart, mx + 7 + i * 11, iy + 31, i < p.lives ? 1 : 7);
    U.text(ctx, 'Vidas', mx + 44, iy + 31, { color: '#e0d4c4' });

    // ---------- barra de ações (inferior central) ----------
    let bar;
    if (g.coop) bar = this.drawCoopPanels(ctx, g);
    else {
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
    bar = { x: sx - 6, y: sy - 6, w: totalW + 12, h: ss + 18 };
    U.panel(ctx, bar.x, bar.y, bar.w, bar.h, 'plain', 1);
    g.hudRects.push(bar);
    const m = g.mouseUI();
    hoverTip = null;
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
      U.text(ctx, s.key, sx + 1, sy + ss + 1, { size: 8, color: '#e0d4c4' });
      if (s.count !== undefined) U.text(ctx, '' + s.count, sx + ss - 2, sy + ss - 9, { align: 'right', outline: true, color: empty ? '#b4b0c2' : '#ffffff' });
      if (s.mana) U.text(ctx, '' + s.mana, sx + ss - 2, sy + 1, { align: 'right', outline: true, color: '#7fc8ff' });
      if (g.state === 'playing' && U.inRect(m.x, m.y, sx, sy, ss, ss)) {
        hoverTip = { x: sx, y: sy, s };
        if (s.cons && DG.Input.mouse.clicked) p.useConsumable(g, s.cons);
      }
      sx += ss + gap;
    }
    }

    // ---------- chefe ----------
    if (g.boss && !g.boss.dead && g.boss.state !== 'dormant') {
      const b = g.boss;
      // a dois, os cantos de baixo são dos jogadores: a barra do chefe fica no alto
      const bw = Math.min(300, g.coop ? W - 236 : W - 40), bx = Math.round(W / 2 - bw / 2), by = g.coop ? 10 : bar.y - 34;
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
      U.text(ctx, 'Nv ' + e.level, tx + tw - 6, ty + 5, { align: 'right', color: '#e0d4c4' });
      U.bar(ctx, tx + 6, ty + 15, tw - 12, Math.max(0, e.hp) / e.maxHp, 'red', 8);
      ctx.globalAlpha = 1;
    }

    // ---------- mensagens ----------
    let my2 = bar.y - (g.boss && !g.coop ? 48 : 12);
    for (let i = g.messages.length - 1; i >= 0; i--) {
      const msg = g.messages[i];
      ctx.globalAlpha = msg.t > 4 ? 5 - msg.t : 1;
      U.text(ctx, msg.text, 8, my2, { color: msg.color, outline: true });
      my2 -= 11;
    }
    ctx.globalAlpha = 1;
    if (hoverTip) this.slotTooltip(ctx, g, hoverTip); // por cima das mensagens

    // ---------- prompt de interação ----------
    const asked = new Map(); // objeto -> teclas de quem está perto dele
    for (const h of g.players) {
      const o = h.interactTarget;
      if (o && o.prompt && g.state === 'playing') asked.set(o, [...(asked.get(o) || []), h.ctl.label('interact')]);
    }
    for (const [o, keys] of asked) {
      const s = g.worldToUI(o.x, o.y - 30);
      const label = (DG.Input.touchMode ? '' : keys.map((k) => '[' + k + '] ').join('')) + o.prompt;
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

  /** Cooperativo: quem é quem, aviso de tela e o andamento da reanimação. */
  drawTags(ctx, g) {
    const U = DG.UI;
    for (const p of g.players) {
      const s = g.worldToUI(p.x, p.y - 27);
      if (p.alive) {
        U.text(ctx, 'J' + (p.index + 1), s.x, s.y - 6, { align: 'center', color: DG.PLAYER_COLORS[p.index] });
        if (g.time - (p.tetherHint ?? -9) < 0.6) U.text(ctx, 'Fiquem juntos!', s.x, s.y - 17, { align: 'center', color: '#ffe14a' });
        continue;
      }
      const helper = p.reviver && p.reviver.alive ? p.reviver : null;
      const label = helper ? 'Segure [' + helper.ctl.label('interact') + '] para levantar' : 'J' + (p.index + 1) + ' caiu!';
      const w = U.width(ctx, label) + 12;
      const y = s.y - 24; // acima das cabeças
      U.panel(ctx, s.x - w / 2, y, w, 18, 'strip', 1);
      U.text(ctx, label, s.x, y + 4, { align: 'center', color: helper ? '#ffe14a' : '#ff9a9a' });
      if (p.reviveT > 0) U.bar(ctx, s.x - 30, y - 10, 60, p.reviveT / DG.COOP.reviveTime, 'green', 8);
    }
  },

  /** Cooperativo: vida, mana, experiência, habilidades e cinto de cada jogador nos cantos de baixo. */
  drawCoopPanels(ctx, g) {
    const U = DG.UI, I = DG.Input, m = g.mouseUI();
    const ss = 20, gap = 2, w = 8 * (ss + gap) + 6 - gap + 12, h = 72, y = g.uiH - h - 4;
    for (const p of g.players) {
      const x = p.index ? g.uiW - w - 4 : 4, C = p.ctl, col = DG.PLAYER_COLORS[p.index];
      const r = { x, y, w, h };
      g.hudRects.push(r);
      ctx.globalAlpha = p.alive ? 1 : 0.6;
      U.panel(ctx, x, y, w, h, 'plain', 1);
      U.text(ctx, 'J' + (p.index + 1), x + 7, y + 6, { color: col });
      U.text(ctx, p.alive ? p.cls.name : 'Caído', x + 22, y + 6, { color: p.alive ? p.cls.color : '#ff6b6b' });
      U.text(ctx, 'Nv ' + p.level, x + w - 7, y + 6, { align: 'right', color: '#ffe14a' });
      const bw = (w - 18) / 2;
      U.bar(ctx, x + 7, y + 16, bw, p.hp / p.maxHp, 'red', 14);
      U.text(ctx, Math.ceil(p.hp) + '/' + p.maxHp, x + 7 + bw / 2, y + 19, { align: 'center' });
      U.bar(ctx, x + 11 + bw, y + 16, bw, p.mp / p.maxMp, 'blue', 14);
      U.text(ctx, Math.floor(p.mp) + '/' + p.maxMp, x + 11 + bw * 1.5, y + 19, { align: 'center' });
      ctx.fillStyle = '#1a1424';
      ctx.fillRect(x + 7, y + 32, w - 14, 3);
      ctx.fillStyle = '#7fd06a';
      ctx.fillRect(x + 7, y + 32, Math.round((w - 14) * DG.clamp(p.xp / DG.xpForLevel(p.level), 0, 1)), 3);
      const a = p.cls.attack, sk = p.cls.skills;
      const slots = [
        { icon: a.type === 'melee' ? DG.ICON.sword : a.type === 'arrow' ? DG.ICON.up : DG.ICON.spark, key: 'attack', cd: p.cd.attack / a.cd, set: 2 },
        { icon: sk[0].icon, key: 'skill1', cd: p.cd.s0 / sk[0].cd, set: 6, mana: sk[0].mana },
        { icon: sk[1].icon, key: 'skill2', cd: p.cd.s1 / sk[1].cd, set: 6, mana: sk[1].mana },
        { icon: DG.ICON.boot, key: 'dash', cd: p.cd.dash / 0.75, set: 5 },
        ...DG.CONSUMABLE_ORDER.map((id, i) => ({ icon: DG.CONSUMABLES[id].icon, key: 'pot' + (i + 1), count: p.inv.belt[id], cons: id, set: [1, 6, 4, 3][i] })),
      ];
      let sx = x + 6;
      const sy = y + 38;
      slots.forEach((s, i) => {
        if (i === 4) sx += 6;
        const off = (s.mana && p.mp < s.mana) || s.count === 0;
        U.slot(ctx, sx, sy, ss, s.mana && off ? 3 : 1, 'slotDark');
        ctx.globalAlpha = s.count === 0 || !p.alive ? 0.35 : 1;
        U.icon(ctx, s.icon, sx + 2, sy + 2, s.mana && off ? 7 : s.set, 2);
        ctx.globalAlpha = 1;
        if (s.cd > 0) {
          ctx.fillStyle = 'rgba(8,6,16,0.7)';
          const hh = Math.round((ss - 4) * DG.clamp(s.cd, 0, 1));
          ctx.fillRect(sx + 2, sy + 2 + (ss - 4 - hh), ss - 4, hh);
        }
        U.text(ctx, C.label(s.key), sx + ss / 2, sy + ss + 2, { align: 'center', color: '#e0d4c4' });
        if (s.count !== undefined) U.text(ctx, '' + s.count, sx + ss - 1, sy + ss - 8, { align: 'right', outline: true, color: s.count ? '#ffffff' : '#b4b0c2' });
        if (s.cons && g.state === 'playing' && p.alive && I.mouse.clicked && U.inRect(m.x, m.y, sx, sy, ss, ss)) p.useConsumable(g, s.cons);
        sx += ss + gap;
      });
    }
    return { x: 4, y, w, h };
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
    const d = g.dun, p = g.focus();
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
    const mark = (wx, wy, color, size = 2, always = false) => {
      const tx = Math.floor(wx / 16), ty = Math.floor(wy / 16);
      if (!always && !d.explored[d.idx(tx, ty)]) return;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(ox + (wx / 16) * zoom - size / 2), Math.round(oy + (wy / 16) * zoom - size / 2), size, size);
    };
    const sz = Math.max(2, zoom);
    for (const o of g.objects) {
      if (o instanceof DG.Obj.Chest && !o.opened) mark(o.x, o.y, '#ffd23f', sz);
      else if (o instanceof DG.Obj.Trapdoor && !o.hidden) mark(o.x, o.y - 8, '#7fb2ff', sz + 1);
      else if (o instanceof DG.Obj.Pickup && o.type === 'key') mark(o.x, o.y, '#ffe14a', sz + 1);
    }
    if (g.merchant) mark(g.merchant.x, g.merchant.y, '#3fe0c0', sz + 2, full); // no mapa grande aparece desde o início
    for (const e of g.enemies) if (!e.dead && e.seen) mark(e.x, e.y, e.boss ? '#ff3030' : '#e8434b', e.boss ? sz + 2 : sz);
    for (const h of g.players) if (Math.floor(g.realTime * 3) % 2 === 0 || full) mark(h.x, h.y, g.coop ? DG.PLAYER_COLORS[h.index] : '#ffffff', sz + 1);
    ctx.restore();
  },
};
