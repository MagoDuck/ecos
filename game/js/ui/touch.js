'use strict';
/*
 * Controles de toque (celular/tablet).
 * Fora do jogo, um toque vira um clique do mouse (menus, inventário, mapa).
 * Durante o jogo: joystick que aparece onde o polegar esquerdo encosta + botões de ação à direita.
 * Os botões acionam "teclas virtuais" (Touch*) ligadas às mesmas ações do teclado em DG.Input.BIND.
 */
DG.Touch = {
  game: null,
  canvas: null,
  owners: new Map(), // id do toque -> { kind: 'btn'|'stick'|'mouse', id? }
  stick: null, // { id, ox, oy, x, y }
  lastTouch: 0,
  R: 36, // raio do joystick (pixels de interface)

  init(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    const opt = { passive: false };
    canvas.addEventListener('touchstart', (e) => this.onStart(e), opt);
    canvas.addEventListener('touchmove', (e) => this.onMove(e), opt);
    canvas.addEventListener('touchend', (e) => this.onEnd(e), opt);
    canvas.addEventListener('touchcancel', (e) => this.onEnd(e), opt);
    // mouse de verdade (não o simulado pelo toque) volta ao modo teclado/mouse
    canvas.addEventListener('mousemove', (e) => {
      if (!DG.Input.touchMode) return;
      if (performance.now() - this.lastTouch < 1000) return;
      if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
      this.setMode(false);
    });
    window.addEventListener('keydown', () => { if (DG.Input.touchMode) this.setMode(false); });
  },

  setMode(on) {
    const I = DG.Input;
    if (I.touchMode === on || (on && this.game.coop)) return; // o cooperativo é só de computador
    I.touchMode = on;
    if (!on) this.releaseAll();
    this.game.resize();
  },

  /** Posição do toque em pixels de interface. */
  pos(t) {
    const r = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / r.width / this.game.U;
    return { x: (t.clientX - r.left) * k, y: (t.clientY - r.top) * k };
  },

  /** Botões do jogo, em pixels de interface (recalculados a cada uso: a tela pode mudar de tamanho). */
  buttons() {
    const g = this.game, W = g.uiW, H = g.uiH, p = g.player;
    if (!p) return [];
    const c = p.cls;
    const atkIcon = c.attack.type === 'melee' ? DG.ICON.sword : c.attack.type === 'arrow' ? DG.ICON.up : DG.ICON.spark;
    // grupo do polegar direito (abaixo do painel do andar, à direita do cinto de poções)
    const b = [
      { id: 'atk', code: 'TouchAttack', x: W - 46, y: H - 48, r: 28, icon: atkIcon, set: 2, cd: p.cd.attack / c.attack.cd },
      { id: 's1', code: 'TouchSkill1', x: W - 110, y: H - 32, r: 19, icon: c.skills[0].icon, set: 6, cd: p.cd.s0 / c.skills[0].cd, mana: c.skills[0].mana },
      { id: 's2', code: 'TouchSkill2', x: W - 100, y: H - 92, r: 19, icon: c.skills[1].icon, set: 6, cd: p.cd.s1 / c.skills[1].cd, mana: c.skills[1].mana },
      { id: 'dash', code: 'TouchDash', x: W - 162, y: H - 30, r: 19, icon: DG.ICON.boot, set: 5, cd: p.cd.dash / 0.75 },
    ];
    if (g.interactTarget && g.interactTarget.prompt) b.push({ id: 'use', code: 'TouchInteract', x: W - 158, y: H - 84, r: 19, icon: DG.ICON.check, set: 4 });
    // linha de atalhos abaixo do painel de status
    const ty = 86;
    b.push(
      { id: 'inv', code: 'TouchInv', x: 20, y: ty, r: 14, icon: DG.ICON.chest, set: 3, small: true },
      { id: 'map', code: 'TouchMap', x: 54, y: ty, r: 14, icon: DG.ICON.map, set: 3, small: true },
      { id: 'pause', code: 'TouchPause', x: 88, y: ty, r: 14, icon: DG.ICON.pause, set: 3, small: true },
    );
    if (document.fullscreenEnabled) b.push({ id: 'full', x: 122, y: ty, r: 14, small: true, full: true });
    return b;
  },

  hitButton(x, y) {
    for (const b of this.buttons()) if (DG.dist(x, y, b.x, b.y) <= b.r + 6) return b;
    return null;
  },

  inGame() {
    const g = this.game;
    return g.state === 'playing' && g.player && g.player.alive && !g.coop;
  },

  onStart(e) {
    e.preventDefault(); // sem rolagem, zoom nem cliques simulados
    this.lastTouch = performance.now();
    if (!DG.Input.touchMode) this.setMode(true);
    const I = DG.Input;
    for (const t of e.changedTouches) {
      const p = this.pos(t);
      if (this.inGame()) {
        const b = this.hitButton(p.x, p.y);
        if (b) {
          this.owners.set(t.identifier, { kind: 'btn', b });
          if (b.code) {
            I.down[b.code] = true;
            I.pressed[b.code] = true;
          }
          continue;
        }
        const g = this.game;
        const onHud = (g.hudRects || []).some((r) => DG.UI.inRect(p.x, p.y, r.x, r.y, r.w, r.h));
        if (!onHud && !this.stick && p.x < g.uiW * 0.45 && p.y > 70) {
          this.stick = { id: t.identifier, ox: p.x, oy: p.y, x: p.x, y: p.y };
          this.owners.set(t.identifier, { kind: 'stick' });
          this.updateStick();
          continue;
        }
        // toque solto (ex.: poções da barra de ações): vira um clique, sem atacar
        this.mouseAt(t, true, false);
        this.owners.set(t.identifier, { kind: 'tap' });
        continue;
      }
      // menus: o toque é o mouse
      this.mouseAt(t, true, true);
      this.owners.set(t.identifier, { kind: 'mouse' });
    }
  },

  onMove(e) {
    e.preventDefault();
    this.lastTouch = performance.now();
    for (const t of e.changedTouches) {
      const o = this.owners.get(t.identifier);
      if (!o) continue;
      if (o.kind === 'stick' && this.stick) {
        const p = this.pos(t);
        this.stick.x = p.x;
        this.stick.y = p.y;
        this.updateStick();
      } else if (o.kind === 'mouse') this.mouseAt(t, false, true);
    }
  },

  onEnd(e) {
    e.preventDefault();
    this.lastTouch = performance.now();
    DG.Sfx.unlock();
    const I = DG.Input;
    for (const t of e.changedTouches) {
      const o = this.owners.get(t.identifier);
      this.owners.delete(t.identifier);
      if (!o) continue;
      if (o.kind === 'btn') {
        if (o.b.code) I.down[o.b.code] = false;
        if (o.b.full) this.toggleFullscreen();
      } else if (o.kind === 'stick') {
        this.stick = null;
        I.stick = null;
      } else {
        I.mouse.down = false;
        // tira o "cursor" da tela no quadro seguinte, para não deixar dicas de passar o mouse presas
        if (o.kind === 'tap') I.mouseAway = true;
      }
    }
  },

  /** Move o mouse para o toque. click: gera um clique; hold: mantém o botão pressionado. */
  mouseAt(t, click, hold) {
    const I = DG.Input;
    const r = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / r.width;
    I.mouse.x = (t.clientX - r.left) * k;
    I.mouse.y = (t.clientY - r.top) * k;
    I.mouse.active = true;
    I.mouseAway = false;
    if (click) {
      I.mouse.clicked = true;
      if (hold) I.mouse.down = true;
    }
  },

  updateStick() {
    const s = this.stick, I = DG.Input;
    let dx = s.x - s.ox, dy = s.y - s.oy;
    const d = Math.hypot(dx, dy);
    // o centro acompanha o dedo quando ele passa do limite (não precisa voltar ao ponto inicial)
    if (d > this.R) {
      s.ox = s.x - (dx / d) * this.R;
      s.oy = s.y - (dy / d) * this.R;
      dx = s.x - s.ox;
      dy = s.y - s.oy;
    }
    I.stick = d < this.R * 0.25 ? { x: 0, y: 0 } : { x: dx / this.R, y: dy / this.R };
  },

  releaseAll() {
    const I = DG.Input;
    for (const o of this.owners.values()) if (o.kind === 'btn' && o.b.code) I.down[o.b.code] = false;
    this.owners.clear();
    this.stick = null;
    I.stick = null;
    I.mouse.down = false;
  },

  toggleFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}))
        .catch(() => {});
    }
  },

  /** Desenha joystick e botões (contexto já na escala da interface). */
  draw(ctx, g) {
    if (!DG.Input.touchMode || !this.inGame()) {
      if (!this.inGame() && (this.stick || DG.Input.stick)) this.releaseAll();
      return;
    }
    const U = DG.UI, p = g.player;
    // joystick
    const s = this.stick || { ox: 58, oy: g.uiH - 60, x: 58, y: g.uiH - 60, idle: true };
    ctx.globalAlpha = s.idle ? 0.35 : 0.8;
    this.circle(ctx, s.ox, s.oy, this.R, 'rgba(20,16,30,0.45)', 'rgba(232,220,200,0.55)');
    this.circle(ctx, s.x, s.y, 15, 'rgba(232,220,200,0.45)', 'rgba(255,255,255,0.7)');
    ctx.globalAlpha = 1;
    // botões
    const held = new Set([...this.owners.values()].filter((o) => o.kind === 'btn').map((o) => o.b.id));
    for (const b of this.buttons()) {
      const on = held.has(b.id);
      const noMana = b.mana && p.mp < b.mana;
      ctx.globalAlpha = b.small ? 0.75 : 0.85;
      this.circle(ctx, b.x, b.y, b.r, on ? 'rgba(255,225,74,0.35)' : 'rgba(20,16,30,0.55)', on ? '#ffe14a' : 'rgba(232,220,200,0.6)');
      if (b.cd > 0) {
        ctx.fillStyle = 'rgba(8,6,16,0.65)';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.arc(b.x, b.y, b.r - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * DG.clamp(b.cd, 0, 1));
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = noMana ? 0.45 : 1;
      if (b.full) this.fullIcon(ctx, b.x, b.y);
      else {
        const sc = b.r >= 24 ? 3 : 2;
        U.icon(ctx, b.icon, b.x - 4 * sc, b.y - 4 * sc, noMana ? 7 : b.set, sc);
      }
      if (b.mana) U.text(ctx, '' + b.mana, b.x + b.r - 2, b.y + b.r - 8, { align: 'right', outline: true, size: 8, color: '#7fc8ff' });
      ctx.globalAlpha = 1;
    }
  },

  circle(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  },

  fullIcon(ctx, x, y) {
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 1.5;
    const a = 7, l = 4;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(x + sx * a, y + sy * (a - l));
      ctx.lineTo(x + sx * a, y + sy * a);
      ctx.lineTo(x + sx * (a - l), y + sy * a);
    }
    ctx.stroke();
  },

  /** Aviso para girar o aparelho (o jogo é feito para a tela deitada). */
  drawRotate(ctx, g) {
    if (!DG.Input.touchMode || g.canvas.width >= g.canvas.height) return false;
    const W = g.uiW, H = g.uiH;
    ctx.fillStyle = '#07060b';
    ctx.fillRect(0, 0, W, H);
    const t = performance.now() / 1000;
    ctx.save();
    ctx.translate(W / 2, H / 2 - 30);
    ctx.rotate(-Math.PI / 2 * DG.clamp((Math.sin(t * 2) + 1) / 1.4, 0, 1));
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -20, 24, 40);
    ctx.restore();
    DG.UI.text(ctx, 'Gire o aparelho', W / 2, H / 2 + 6, { align: 'center', size: 16, color: '#ffe14a' });
    DG.UI.text(ctx, 'O jogo é feito para a tela deitada.', W / 2, H / 2 + 28, { align: 'center', color: '#e0d4c4' });
    return true;
  },
};
