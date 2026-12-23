'use strict';
/* Telas e menus: carregamento, inicial, classes, controles, pausa, inventário, mapa, morte, fim de jogo e vitória. */
DG.Screens = class {
  constructor(game) {
    this.g = game;
    this.sel = 0;
    this.t = 0;
    this.prev = null;
    this.invSel = { area: 'bag', i: 0 };
    this.buttons = [];
  }

  open(name) {
    const g = this.g;
    if (name === 'controls') this.prev = g.state;
    g.state = name;
    this.sel = 0;
    this.t = 0;
    this.lastClick = -9; // o clique duplo não vale entre uma abertura e outra
    if (name === 'title' && !g.dun) g.setupTitleBackdrop();
    DG.Sfx.play('click');
    DG.Input.endFrame();
  }

  // ------------------------------------------------------------------ menus genéricos
  /** items: [{label, action, disabled}] — navegação por teclado e mouse. */
  menu(items, cx, y, w = 150, h = 20, gap = 6) {
    const I = DG.Input, m = this.g.mouseUI();
    const enabled = items.map((it, i) => (!it.disabled ? i : -1)).filter((i) => i >= 0);
    if (!enabled.includes(this.sel)) this.sel = enabled[0] ?? 0;
    if (I.isPressed('up') || I.mouse.wheel < 0) { this.sel = enabled[(enabled.indexOf(this.sel) - 1 + enabled.length) % enabled.length]; DG.Sfx.play('click'); }
    if (I.isPressed('down') || I.mouse.wheel > 0) { this.sel = enabled[(enabled.indexOf(this.sel) + 1) % enabled.length]; DG.Sfx.play('click'); }
    this.buttons = items.map((it, i) => ({ x: cx - w / 2, y: y + i * (h + gap), w, h, it, i }));
    for (const b of this.buttons) {
      if (!b.it.disabled && DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h)) {
        if (I.mouse.active && this.sel !== b.i && this.lastMouse !== `${m.x},${m.y}`) this.sel = b.i;
        if (I.mouse.clicked) { this.sel = b.i; DG.Sfx.play('click'); I.endFrame(); I.mouse.down = false; return b.it.action(); }
      }
    }
    this.lastMouse = `${m.x},${m.y}`;
    if (I.isPressed('confirm') || I.isPressed('interact')) {
      const it = items[this.sel];
      if (it && !it.disabled) { DG.Sfx.play('click'); I.endFrame(); return it.action(); }
    }
  }
  drawMenu(ctx) {
    for (const b of this.buttons) {
      const sel = b.i === this.sel;
      ctx.globalAlpha = b.it.disabled ? 0.4 : 1;
      DG.UI.button(ctx, b.x, b.y, b.w, b.h, b.it.label, { hover: sel, color: sel ? 'orange' : 'slate' });
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ atualização
  update(dt) {
    this.t += dt;
    const g = this.g, I = DG.Input;
    switch (g.state) {
      case 'title': {
        const items = [
          { label: 'Novo jogo', action: () => this.open(g.hasSave() ? 'confirmNew' : 'classSelect') },
          { label: 'Continuar', disabled: !g.hasSave(), action: () => g.continueRun() },
          { label: 'Controles', action: () => this.open('controls') },
          { label: 'Som: ' + (DG.Sfx.enabled ? 'ligado' : 'desligado'), action: () => DG.Sfx.toggle() },
        ];
        this.menu(items, g.uiW / 2, g.uiH * 0.52, 160);
        break;
      }
      case 'confirmNew':
        if (I.isPressed('back')) return this.open('title');
        this.menu([
          { label: 'Voltar', action: () => this.open('title') },
          { label: 'Começar de novo', action: () => this.open('classSelect') },
        ], g.uiW / 2, g.uiH / 2 + 4, 160);
        break;
      case 'classSelect': {
        if (I.isPressed('left')) { this.sel = (this.sel + 2) % 3; DG.Sfx.play('click'); }
        if (I.isPressed('right')) { this.sel = (this.sel + 1) % 3; DG.Sfx.play('click'); }
        if (I.isPressed('back')) return this.open('title');
        const m = g.mouseUI();
        const cards = this.classCards();
        cards.forEach((c, i) => {
          if (DG.UI.inRect(m.x, m.y, c.x, c.y, c.w, c.h)) {
            if (I.mouse.active && this.lastMouse !== `${m.x},${m.y}`) this.sel = i; // parado, não briga com o teclado
            if (I.mouse.clicked) { I.endFrame(); g.newRun(DG.CLASS_ORDER[i]); }
          }
        });
        this.lastMouse = `${m.x},${m.y}`;
        if (g.state !== 'classSelect') break;
        if (I.isPressed('confirm') || I.isPressed('interact')) { I.endFrame(); g.newRun(DG.CLASS_ORDER[this.sel]); }
        break;
      }
      case 'controls':
        if (I.isPressed('back') || I.isPressed('confirm') || I.mouse.clicked) this.open(this.prev || 'title');
        break;
      case 'paused': // não usado (mantido por compatibilidade)
      case 'pause': {
        if (I.isPressed('pause') && this.t > 0.1) { g.state = 'playing'; I.endFrame(); return; }
        this.menu([
          { label: 'Continuar', action: () => { g.state = 'playing'; } },
          { label: 'Inventário', action: () => this.open('inventory') },
          { label: 'Mapa', action: () => this.open('map') },
          { label: 'Controles', action: () => this.open('controls') },
          { label: 'Som: ' + (DG.Sfx.enabled ? 'ligado' : 'desligado'), action: () => DG.Sfx.toggle() },
          { label: 'Salvar e sair', action: () => { g.save(); g.dun = null; g.player = null; this.open('title'); } },
        ], g.uiW / 2, g.uiH / 2 - 70, 160);
        break;
      }
      case 'map':
        if ((I.isPressed('map') || I.isPressed('back') || I.mouse.clicked) && this.t > 0.1) { g.state = 'playing'; I.endFrame(); I.mouse.down = false; }
        break;
      case 'inventory':
        this.updateInventory();
        break;
      case 'dead': {
        if (this.t < 1) return;
        const p = g.player;
        const items = p.lives > 0
          ? [{ label: `Renascer (${p.lives} vida${p.lives > 1 ? 's' : ''})`, action: () => g.respawn() }, { label: 'Desistir', action: () => { g.clearSave(); this.open('gameover'); } }]
          : [{ label: 'Continuar', action: () => { g.clearSave(); this.open('gameover'); } }];
        this.menu(items, g.uiW / 2, g.uiH * 0.6, 170);
        break;
      }
      case 'gameover':
      case 'victory':
        g.fx.update(dt); // confete
        if (this.t < 1) return;
        this.menu([{ label: 'Voltar ao menu', action: () => { g.dun = null; g.player = null; this.open('title'); } }], g.uiW / 2, this.endLayout().menuY, 170);
        break;
    }
  }

  // ------------------------------------------------------------------ desenho
  draw(ctx) {
    const g = this.g;
    switch (g.state) {
      case 'title': return this.drawTitle(ctx);
      case 'confirmNew': return this.drawConfirmNew(ctx);
      case 'classSelect': return this.drawClassSelect(ctx);
      case 'controls': return this.drawControls(ctx);
      case 'pause': return this.drawPause(ctx);
      case 'inventory': return this.drawInventory(ctx);
      case 'map': return this.drawMap(ctx);
      case 'dead': return this.drawDead(ctx);
      case 'gameover': return this.drawEnd(ctx, false);
      case 'victory': return this.drawEnd(ctx, true);
      case 'transition': return this.drawTransition(ctx);
    }
  }

  dim(ctx, a = 0.6) {
    ctx.fillStyle = `rgba(6,4,14,${a})`;
    ctx.fillRect(0, 0, this.g.uiW, this.g.uiH);
  }

  logo(ctx, cx, y, scale = 2) {
    const img = DG.Assets.get(DG.PATH.gui.logo);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, Math.round(cx - w / 2), y, w, h);
    DG.UI.text(ctx, 'Ecos da', cx, y + 14 * scale - 2, { align: 'center', size: 8 * Math.max(1, scale - 1), color: '#4a4f66', shadow: false });
    DG.UI.text(ctx, 'Masmorra', cx, y + 30 * scale - 6, { align: 'center', size: 16 * Math.max(1, scale - 1), color: '#2a2438', shadow: false });
  }

  drawLoading(ctx) {
    const g = this.g, U = DG.UI;
    const w = 200, x = g.uiW / 2 - w / 2, y = g.uiH / 2;
    ctx.fillStyle = '#e8dcc8';
    ctx.font = '8px monospace';
    ctx.fillText('CARREGANDO...', x, y - 14);
    ctx.fillStyle = '#2a2438';
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = '#ffa526';
    ctx.fillRect(x + 1, y + 1, (w - 2) * g.loadProgress, 6);
  }

  drawTitle(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.35);
    const scale = g.uiW > 520 && g.uiH > 330 ? 2 : 1;
    this.logo(ctx, g.uiW / 2, Math.round(g.uiH * 0.12), scale);
    U.text(ctx, 'Um dungeon crawler de fantasia', g.uiW / 2, Math.round(g.uiH * 0.12) + 64 * scale + 6, { align: 'center', color: '#c9b8a8' });
    this.drawMenu(ctx);
    U.text(ctx, DG.Input.touchMode ? 'Toque para escolher' : 'Setas/WASD + Enter ou mouse', g.uiW / 2, g.uiH - 14, { align: 'center', color: '#8d8a9a' });
    U.text(ctx, 'v' + DG.VERSION, g.uiW - 4, g.uiH - 14, { align: 'right', color: '#5c586a' });
  }

  drawConfirmNew(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.7);
    const w = 230, h = 116, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - 52;
    U.panel(ctx, x, y, w, h, 'header', 1);
    U.text(ctx, 'Novo jogo', x + w / 2, y + 5, { align: 'center', color: '#ffe14a' });
    U.text(ctx, 'Você tem um jogo salvo.', x + w / 2, y + 24, { align: 'center' });
    U.text(ctx, 'Começar de novo apaga o progresso.', x + w / 2, y + 36, { align: 'center', color: '#ff9a9a' });
    this.drawMenu(ctx);
  }

  classCards() {
    const g = this.g;
    const cw = Math.min(130, (g.uiW - 40) / 3), ch = Math.min(220, g.uiH - 90);
    const total = cw * 3 + 20;
    const x0 = g.uiW / 2 - total / 2, y = Math.max(48, g.uiH / 2 - ch / 2 + 10);
    return [0, 1, 2].map((i) => ({ x: x0 + i * (cw + 10), y, w: cw, h: ch }));
  }

  drawClassSelect(ctx) {
    const g = this.g, U = DG.UI;
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(0, 0, g.uiW, g.uiH);
    U.text(ctx, 'Escolha seu herói', g.uiW / 2, 16, { align: 'center', size: 16, color: '#ffe14a' });
    const cards = this.classCards();
    cards.forEach((c, i) => {
      const cls = DG.CLASSES[DG.CLASS_ORDER[i]];
      const sel = i === this.sel;
      U.panel(ctx, c.x, c.y, c.w, c.h, 'header', sel ? 4 : 1);
      U.text(ctx, cls.name, c.x + c.w / 2, c.y + 5, { align: 'center', color: sel ? '#fff4d8' : cls.color });
      // sprite animado (idle ou ataque quando selecionado)
      const anim = sel && Math.floor(this.t) % 3 === 2 ? 'Attack' : sel ? 'Walk' : 'Idle';
      const img = DG.Assets.strip(cls.sprite, 'D', anim);
      const n = DG.CHAR_ANIMS[anim];
      const f = Math.floor(this.t * (anim === 'Idle' ? 6 : 9)) % n;
      const sc = c.w >= 110 ? 3 : 2;
      DG.Gfx.shadow(ctx, c.x + c.w / 2, c.y + 22 + 21 * sc, sc, 0.5);
      ctx.drawImage(img, f * 32, 0, 32, 32, Math.round(c.x + c.w / 2 - 16 * sc), c.y + 22, 32 * sc, 32 * sc);
      let ty = c.y + 26 + 32 * sc;
      for (const l of U.wrap(ctx, cls.desc, c.w - 14)) { U.text(ctx, l, c.x + 7, ty, { color: '#e8dcc8' }); ty += 10; }
      ty += 4;
      const b = cls.base;
      const row = (label, v, icon, set) => { U.icon(ctx, icon, c.x + 7, ty, set); U.text(ctx, label, c.x + 18, ty, { color: '#c9b8a8' }); U.text(ctx, '' + v, c.x + c.w - 7, ty, { align: 'right' }); ty += 10; };
      if (ty + 50 < c.y + c.h) {
        row('Vida', b.hp, DG.ICON.heart, 1);
        row('Mana', b.mp, DG.ICON.bolt, 6);
        row('Ataque', b.atk, DG.ICON.sword, 3);
        row('Defesa', b.def, DG.ICON.shield, 5);
        row('Crítico', b.crit + '%', DG.ICON.star, 3);
      }
    });
    U.text(ctx, DG.Input.touchMode ? 'Toque em um herói para começar' : '< > para escolher, Enter para começar, Esc para voltar', g.uiW / 2, g.uiH - 16, { align: 'center', color: '#8d8a9a' });
  }

  drawControls(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.8);
    const w = Math.min(330, g.uiW - 20), h = Math.min(250, g.uiH - 20), x = g.uiW / 2 - w / 2, y = g.uiH / 2 - h / 2;
    U.panel(ctx, x, y, w, h, 'header', 1);
    U.text(ctx, 'Controles', x + w / 2, y + 5, { align: 'center', color: '#ffe14a' });
    const touch = DG.Input.touchMode;
    const rows = touch
      ? [
        ['Mover', 'Arraste no lado esquerdo'], ['Ataque', 'Botão grande (segure)'], ['Habilidades', 'Botões ao lado do ataque'],
        ['Esquiva', 'Botão da bota'], ['Interagir', 'Botão de confirmar'], ['Poções', 'Toque no cinto'], ['Mira', 'Automática no inimigo'],
        ['Inventário / Mapa', 'Botões no alto'], ['Pausa', 'Botão de pausa'],
      ]
      : [
        ['Mover', 'WASD / Setas'], ['Ataque', 'J / Botão esquerdo'], ['Habilidade 1', 'K / Q / Botão direito'], ['Habilidade 2', 'L / R'],
        ['Esquiva', 'Espaço / Shift'], ['Interagir', 'E / F'], ['Poções', '1  2  3  4'], ['Inventário', 'I / Tab'], ['Mapa', 'M'], ['Pausa', 'Esc / P'],
      ];
    const step = Math.min(18, (h - 50) / rows.length);
    rows.forEach((r, i) => {
      U.text(ctx, r[0], x + 14, y + 26 + i * step, { color: '#c9b8a8' });
      U.text(ctx, r[1], x + w - 14, y + 26 + i * step, { align: 'right' });
    });
    U.text(ctx, touch ? 'Toque para voltar' : 'Clique ou Enter para voltar', x + w / 2, y + h - 16, { align: 'center', color: '#8d8a9a' });
  }

  drawPause(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.6);
    const w = 190, h = 190, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - 100;
    U.panel(ctx, x, y, w, h, 'header', 1);
    U.text(ctx, 'Pausado', x + w / 2, y + 5, { align: 'center', color: '#ffe14a' });
    this.drawMenu(ctx);
  }

  drawTransition(ctx) {
    const g = this.g, U = DG.UI;
    ctx.fillStyle = '#07060b';
    ctx.fillRect(0, 0, g.uiW, g.uiH);
    const a = Math.min(1, this.g.transT * 2);
    ctx.globalAlpha = a;
    U.text(ctx, 'Andar ' + g.floor, g.uiW / 2, g.uiH / 2 - 24, { align: 'center', size: 16, color: '#ffe14a' });
    U.text(ctx, DG.LAYOUTS[g.floor].name, g.uiW / 2, g.uiH / 2 + 2, { align: 'center', color: '#e8dcc8' });
    U.text(ctx, DG.BOSSES[g.floor].name + ' aguarda nas profundezas...', g.uiW / 2, g.uiH / 2 + 22, { align: 'center', color: '#ff7070' });
    // herói descendo
    const p = g.player;
    const img = DG.Assets.strip(p.cls.sprite, 'D', 'Walk');
    const f = Math.floor(g.transT * 9) % 6;
    ctx.drawImage(img, f * 32, 0, 32, 32, Math.round(g.uiW / 2 - 32), Math.round(g.uiH / 2 + 34), 64, 64);
    ctx.globalAlpha = 1;
  }

  drawMap(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.75);
    const w = Math.min(g.uiW - 20, 440), h = Math.min(g.uiH - 20, 330), x = g.uiW / 2 - w / 2, y = g.uiH / 2 - h / 2;
    U.panel(ctx, x, y, w, h, 'header', 1);
    U.text(ctx, 'Mapa - Andar ' + g.floor + ': ' + DG.LAYOUTS[g.floor].name, x + w / 2, y + 5, { align: 'center', color: '#ffe14a' });
    const zoom = Math.max(1, Math.floor(Math.min((w - 24) / g.dun.W, (h - 48) / g.dun.H) * 2) / 2);
    DG.HUD.drawMinimap(ctx, g, x + 10, y + 20, w - 20, h - 44, zoom, true);
    const leg = [['#ffffff', 'Você'], ['#ffd23f', 'Baú'], ['#7fb2ff', 'Saída'], ['#e8434b', 'Inimigo'], ['#dca03c', 'Porta']];
    let lx = x + 12;
    for (const [c, t] of leg) {
      ctx.fillStyle = c;
      ctx.fillRect(lx, y + h - 17, 5, 5);
      U.text(ctx, t, lx + 8, y + h - 19, { color: '#c9b8a8' });
      lx += U.width(ctx, t) + 20;
    }
    const S = g.dun.secrets;
    U.text(ctx, 'Segredos ' + S.filter((s) => s.open).length + '/' + S.length, x + w - 12, y + h - 19, { align: 'right', color: '#ffe14a' });
  }

  drawDead(ctx) {
    const g = this.g, U = DG.UI, p = g.player;
    this.dim(ctx, Math.min(0.75, this.t * 0.6));
    if (this.t < 0.6) return;
    U.text(ctx, 'Você caiu', g.uiW / 2, g.uiH * 0.3, { align: 'center', size: 16, color: '#ff5050' });
    U.text(ctx, 'Derrotado por: ' + (g.lastKiller || '?'), g.uiW / 2, g.uiH * 0.3 + 24, { align: 'center', color: '#c9b8a8' });
    U.text(ctx, p.lives > 0 ? 'Renascer custa 1 vida e 30% do ouro' : 'Sem vidas restantes...', g.uiW / 2, g.uiH * 0.3 + 38, { align: 'center', color: '#e8dcc8' });
    if (this.t >= 1) this.drawMenu(ctx);
  }

  /** Posições da tela de fim: resumo encolhe em telas baixas para caber título, resumo e botão. */
  endLayout() {
    const g = this.g;
    const menuY = Math.min(g.uiH * 0.8, g.uiH - 26);
    const w = Math.min(300, g.uiW - 20), x = g.uiW / 2 - w / 2;
    let h = 200, y = Math.round(g.uiH * 0.42 - h / 2);
    if (y < 48 || y + h > menuY - 6) {
      y = 48;
      h = Math.min(200, menuY - 6 - y);
    }
    return { w, h, x, y, menuY };
  }

  drawEnd(ctx, victory) {
    const g = this.g, U = DG.UI, p = g.player;
    if (victory) {
      ctx.fillStyle = 'rgba(10,8,4,0.85)';
      ctx.fillRect(0, 0, g.uiW, g.uiH);
    } else this.dim(ctx, 0.9);
    // em telas baixas (celular deitado) o resumo encolhe para caber título, resumo e botão
    const { w, h, x, y } = this.endLayout();
    U.text(ctx, victory ? 'Vitória!' : 'Fim de jogo', g.uiW / 2, y - 40, { align: 'center', size: 16, color: victory ? '#ffe14a' : '#ff5050' });
    U.text(ctx, victory ? 'O Xamã Ancião caiu e o abismo silenciou.' : 'A masmorra reivindicou mais uma alma.', g.uiW / 2, y - 18, { align: 'center', color: '#e8dcc8' });
    U.panel(ctx, x, y, w, h, 'header', victory ? 4 : 1);
    U.text(ctx, 'Resumo da jornada', x + w / 2, y + 5, { align: 'center', color: victory ? '#fff4d8' : '#ffe14a' });
    if (!p) return;
    const s = p.stats;
    const t = Math.floor(s.time);
    const rows = [
      ['Herói', p.cls.name + ' nível ' + p.level], ['Andar alcançado', g.floor + ' de ' + DG.FINAL_FLOOR], ['Inimigos derrotados', s.kills], ['Chefes derrotados', s.bosses],
      ['Ouro coletado', DG.fmt(s.gold)], ['Baús abertos', s.chests], ['Segredos achados', s.secrets], ['Dano causado', DG.fmt(s.damage)],
      ['Mortes', s.deaths], ['Tempo', Math.floor(t / 60) + 'min ' + (t % 60) + 's'],
    ];
    const step = Math.min(16, (h - 30) / rows.length);
    rows.forEach((r, i) => {
      U.text(ctx, r[0], x + 14, y + 24 + i * step, { color: '#c9b8a8' });
      U.text(ctx, '' + r[1], x + w - 14, y + 24 + i * step, { align: 'right' });
    });
    if (victory && Math.random() < 0.3) g.fx.burst(g.cam.x + Math.random() * g.viewW, g.cam.y + Math.random() * g.viewH * 0.6, 8, ['#ffe14a', '#ff9f1c', '#7fd06a', '#3fbfff'], { speed: 80 });
    if (this.t >= 1) this.drawMenu(ctx);
  }

  // ------------------------------------------------------------------ inventário
  invLayout() {
    const g = this.g;
    const w = Math.min(400, g.uiW - 8), h = Math.min(290, g.uiH - 8);
    const x = Math.round(g.uiW / 2 - w / 2), y = Math.round(g.uiH / 2 - h / 2);
    const ss = 26;
    const bagX = x + w - 5 * (ss + 2) - 10, bagY = y + 24;
    const eq = {
      weapon: { x: x + 12, y: y + 30 },
      armor: { x: x + 12, y: y + 30 + ss + 4 },
      shield: { x: x + 98, y: y + 30 },
      ring: { x: x + 98, y: y + 30 + ss + 4 },
    };
    return { x, y, w, h, ss, bagX, bagY, eq };
  }

  invItemAt(sel) {
    const inv = this.g.player.inv;
    return sel.area === 'bag' ? inv.bag[sel.i] : inv.equip[sel.i];
  }

  updateInventory() {
    const g = this.g, I = DG.Input, inv = g.player.inv, L = this.invLayout();
    if ((I.isPressed('inventory') || I.isPressed('back')) && this.t > 0.1) { g.state = 'playing'; I.endFrame(); return; }
    const s = this.invSel;
    if (s.area === 'bag') {
      if (I.isPressed('left')) {
        // da primeira coluna, a seta para a esquerda passa para o equipamento
        if (s.i % 5 === 0) { this.invSel = { area: 'equip', i: s.i < 5 ? 'shield' : 'ring' }; I.consume('left'); return; }
        s.i--;
      }
      if (I.isPressed('right')) s.i = (s.i + 1) % DG.BAG_SIZE;
      if (I.isPressed('up')) s.i = (s.i + DG.BAG_SIZE - 5) % DG.BAG_SIZE;
      if (I.isPressed('down')) s.i = (s.i + 5) % DG.BAG_SIZE;
    } else {
      const go = { left: { shield: 'weapon', ring: 'armor' }, right: { weapon: 'shield', armor: 'ring' }, up: { armor: 'weapon', ring: 'shield' }, down: { weapon: 'armor', shield: 'ring' } };
      for (const k in go) if (I.isPressed(k)) {
        if (go[k][s.i]) s.i = go[k][s.i];
        else if (k === 'right') { this.invSel = { area: 'bag', i: s.i === 'shield' ? 0 : 5 }; return; }
        break;
      }
    }
    const doEquip = () => {
      if (s.area === 'bag') {
        if (inv.equipFromBag(s.i)) { DG.Sfx.play('pickup'); g.player.recalc(); }
      } else if (!inv.equip[s.i]) return;
      else if (inv.unequip(s.i)) { DG.Sfx.play('click'); g.player.recalc(); }
      else g.message('Mochila cheia!', '#ff9a9a');
    };
    const doSalvage = () => {
      if (s.area !== 'bag' || !inv.bag[s.i]) return;
      const v = inv.salvage(s.i);
      g.player.stats.gold += v;
      g.message(`Item desmanchado: +${v} ouro`, '#ffd23f');
      DG.Sfx.play('coin');
    };
    if (I.isPressed('confirm') || I.isPressed('interact')) doEquip();
    if (I.isPressed('discard')) doSalvage();
    const m = g.mouseUI();
    this.hover = null;
    for (let i = 0; i < DG.BAG_SIZE; i++) {
      const bx = L.bagX + (i % 5) * (L.ss + 2), by = L.bagY + Math.floor(i / 5) * (L.ss + 2);
      if (DG.UI.inRect(m.x, m.y, bx, by, L.ss, L.ss)) {
        this.hover = { area: 'bag', i };
        if (I.mouse.clicked) {
          if (s.area === 'bag' && s.i === i && this.t - (this.lastClick || 0) < 0.4) doEquip();
          this.invSel = { area: 'bag', i };
          this.lastClick = this.t;
        }
        if (I.mouse.rclicked) { this.invSel = { area: 'bag', i }; doEquip(); }
      }
    }
    for (const slot of DG.SLOTS) {
      const r = L.eq[slot];
      if (DG.UI.inRect(m.x, m.y, r.x, r.y, L.ss, L.ss)) {
        this.hover = { area: 'equip', i: slot };
        if (I.mouse.clicked) {
          if (s.area === 'equip' && s.i === slot && this.t - (this.lastClick || 0) < 0.4) doEquip();
          this.invSel = { area: 'equip', i: slot };
          this.lastClick = this.t;
        }
        if (I.mouse.rclicked) { this.invSel = { area: 'equip', i: slot }; doEquip(); }
      }
    }
    // botões
    for (const b of this.invButtons || []) {
      if (DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h) && I.mouse.clicked) {
        if (b.id === 'equip') doEquip();
        else if (b.id === 'salvage') doSalvage();
        else if (b.id === 'close') { g.state = 'playing'; I.endFrame(); I.mouse.down = false; }
      }
    }
    // consumíveis do cinto
    for (const b of this.beltRects || []) if (DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h) && I.mouse.clicked) g.player.useConsumable(g, b.id);
  }

  drawInventory(ctx) {
    const g = this.g, U = DG.UI, p = g.player, inv = p.inv, L = this.invLayout();
    this.dim(ctx, 0.55);
    U.panel(ctx, L.x, L.y, L.w, L.h, 'header', 1);
    U.text(ctx, 'Inventário', L.x + L.w / 2, L.y + 5, { align: 'center', color: '#ffe14a' });
    const ss = L.ss;
    const sel = this.invSel;
    const drawItemSlot = (x, y, item, selected, emptyIcon) => {
      U.slot(ctx, x, y, ss, item ? DG.RARITY[item.rarity].panel : 1, selected ? 'slotLight' : 'slot');
      if (item) U.icon(ctx, DG.SLOT_ICON[item.slot], x + 5, y + 5, item.rarity === 4 ? 3 : 5, 2);
      else if (emptyIcon !== undefined) {
        ctx.globalAlpha = 0.3;
        U.icon(ctx, emptyIcon, x + 5, y + 5, 7, 2);
        ctx.globalAlpha = 1;
      }
      if (selected) {
        ctx.strokeStyle = '#ffe14a';
        ctx.strokeRect(x + 0.5, y + 0.5, ss - 1, ss - 1);
      }
    };
    // equipamentos + herói
    U.text(ctx, 'Equipamento', L.x + 12, L.y + 20, { color: '#c9b8a8' });
    for (const slot of DG.SLOTS) {
      const r = L.eq[slot];
      drawItemSlot(r.x, r.y, inv.equip[slot], sel.area === 'equip' && sel.i === slot, DG.SLOT_ICON[slot]);
    }
    const img = DG.Assets.strip(p.cls.sprite, 'D', 'Idle');
    const f = Math.floor(this.t * 6) % 4;
    DG.Gfx.shadow(ctx, L.x + 69, L.y + 30 + 46, 2, 0.5);
    ctx.drawImage(img, f * 32, 0, 32, 32, L.x + 69 - 32, L.y + 34, 64, 64);
    // detalhes do item: à direita, abaixo do cinto; em telas baixas (celular deitado) não cabem ali,
    // então ocupam a coluna da esquerda, no lugar dos atributos, enquanto houver item selecionado
    const detailSel = this.hover || sel;
    const item = this.invItemAt(detailSel);
    const beltY = L.bagY + 4 * (ss + 2) + 6;
    const btnY = L.y + L.h - 26;
    const compact = btnY - 4 - (beltY + 28) < 72;
    // atributos
    let sy = L.y + 98;
    const stat = (label, v, icon, set) => {
      U.icon(ctx, icon, L.x + 12, sy, set);
      U.text(ctx, label, L.x + 23, sy, { color: '#c9b8a8' });
      U.text(ctx, v, L.x + 128, sy, { align: 'right' });
      sy += 11;
    };
    if (!(compact && item)) {
    stat('Nível', p.level + '  (' + Math.floor(p.xp) + '/' + DG.xpForLevel(p.level) + ')', DG.ICON.star, 3);
    stat('Vida', Math.ceil(p.hp) + '/' + p.maxHp, DG.ICON.heart, 1);
    stat('Mana', Math.floor(p.mp) + '/' + p.maxMp, DG.ICON.bolt, 6);
    stat('Ataque', Math.round(p.atk), DG.ICON.sword, 3);
    stat('Defesa', Math.round(p.def), DG.ICON.shield, 5);
    stat('Crítico', Math.round(p.crit) + '%', DG.ICON.star, 1);
    if (p.block) stat('Bloqueio', Math.round(p.block) + '%', DG.ICON.shield, 6);
    if (p.lifesteal) stat('Roubo vida', p.lifesteal.toFixed(1) + '%', DG.ICON.heart, 4);
    stat('Ouro', DG.fmt(inv.gold), DG.ICON.gem, 3);
    }
    // mochila
    U.text(ctx, 'Mochila ' + (DG.BAG_SIZE - inv.freeSlots()) + '/' + DG.BAG_SIZE, L.bagX, L.y + 14, { color: '#c9b8a8' });
    for (let i = 0; i < DG.BAG_SIZE; i++) {
      const bx = L.bagX + (i % 5) * (ss + 2), by = L.bagY + Math.floor(i / 5) * (ss + 2);
      drawItemSlot(bx, by, inv.bag[i], sel.area === 'bag' && sel.i === i);
    }
    // cinto
    this.beltRects = [];
    DG.CONSUMABLE_ORDER.forEach((id, i) => {
      const c = DG.CONSUMABLES[id];
      const bx = L.bagX + i * 34, by = beltY;
      U.slot(ctx, bx, by, 22, 7, 'slot');
      const im = DG.Assets.obj(...c.sprite);
      if (im) ctx.drawImage(im, Math.round(bx + 11 - im.width / 2), Math.round(by + 11 - im.height / 2));
      U.text(ctx, 'x' + inv.belt[id], bx + 24, by + 7, { color: inv.belt[id] ? '#fff' : '#8d8a9a' });
      this.beltRects.push({ x: bx, y: by, w: 22, h: 22, id });
    });
    // detalhes do item
    let dx = L.bagX, dy = beltY + 28, dw = L.x + L.w - 10 - dx, dh = L.y + L.h - 30 - dy;
    if (compact) {
      dx = L.x + 8;
      dy = L.y + 96;
      dw = L.bagX - 10 - dx;
      dh = btnY - 4 - dy;
    }
    if (!compact || item) U.panel(ctx, dx, dy, dw, Math.max(30, dh), 'plain', 7);
    if (item) {
      const rar = DG.RARITY[item.rarity];
      U.text(ctx, item.name, dx + 6, dy + 5, { color: rar.color });
      U.text(ctx, rar.name + ' - ' + DG.SLOT_NAME[item.slot] + ' nv ' + item.lvl, dx + 6, dy + 16, { color: '#c9b8a8' });
      const eq = inv.equip[item.slot];
      const lines = DG.Items.statLines(item);
      lines.forEach((l, i) => U.text(ctx, l, dx + 6, dy + 28 + i * 10));
      if (detailSel.area === 'bag') {
        const diff = DG.Items.score(item) - DG.Items.score(eq);
        // comparação e valor na última linha do painel, para não cobrir os atributos
        const ly = dy + Math.max(30, dh) - 13;
        if (!eq) U.text(ctx, 'Slot vazio', dx + 6, ly, { color: '#7dff7d' });
        else if (Math.abs(diff) < 0.5) U.text(ctx, 'Equivalente', dx + 6, ly, { color: '#c9b8a8' });
        else {
          U.icon(ctx, diff >= 0 ? DG.ICON.up : DG.ICON.down, dx + 6, ly, diff >= 0 ? 4 : 1);
          U.text(ctx, diff > 0 ? 'Melhor' : 'Pior', dx + 17, ly, { color: diff > 0 ? '#7dff7d' : '#ff6b6b' });
        }
        U.text(ctx, 'Valor: ' + Math.round(DG.Items.value(item) * 0.5), dx + dw - 6, ly, { align: 'right', color: '#ffd23f' });
      } else U.text(ctx, 'Equipado', dx + 6, dy + Math.max(30, dh) - 13, { color: '#ffe14a' });
    } else if (!compact) U.text(ctx, 'Selecione um item', dx + 6, dy + 5, { color: '#8d8a9a' });
    // botões
    const by = L.y + L.h - 26;
    const curItem = this.invItemAt(sel);
    this.invButtons = [
      { id: 'equip', label: sel.area === 'equip' ? 'Remover' : 'Equipar', x: L.bagX, y: by, w: 64, h: 18 },
      { id: 'salvage', label: 'Desmanchar', x: L.bagX + 66, y: by, w: 5 * (ss + 2) - 68, h: 18 },
      { id: 'close', label: 'Fechar', x: L.x + 12, y: by, w: 60, h: 18 },
    ];
    const m = g.mouseUI();
    for (const b of this.invButtons) {
      const disabled = (b.id === 'equip' && !curItem) || (b.id === 'salvage' && (sel.area !== 'bag' || !curItem));
      ctx.globalAlpha = disabled ? 0.4 : 1;
      U.button(ctx, b.x, b.y, b.w, b.h, b.label, { hover: U.inRect(m.x, m.y, b.x, b.y, b.w, b.h), color: b.id === 'salvage' ? 'red' : b.id === 'equip' ? 'green' : 'slate' });
      ctx.globalAlpha = 1;
    }
    // dica abaixo do painel, só se couber na tela
    if (L.y + L.h + 12 <= g.uiH) U.text(ctx, DG.Input.touchMode ? 'Toque em um item e use os botões abaixo' : 'Enter/clique duplo: equipar  X: desmanchar', L.x + L.w / 2, L.y + L.h + 2, { align: 'center', color: '#8d8a9a' });
  }
};
