'use strict';
/* Teclado, mouse e toque. "pressed" vale apenas no quadro em que a tecla foi apertada.
 * Os botões de toque (js/ui/touch.js) usam teclas virtuais Touch*; o joystick preenche "stick".
 * Controles de videogame (gamepads) são lidos a cada quadro. No cooperativo, cada herói tem o seu DG.Controller. */
DG.Input = {
  down: Object.create(null),
  pressed: Object.create(null),
  mouse: { x: 0, y: 0, down: false, rdown: false, clicked: false, rclicked: false, wheel: 0, active: false },
  canvas: null,
  touchMode: false,
  stick: null,
  mouseAway: false,
  pads: [], // controles conectados: { down, pressed, stick, aim }
  coopChoice: 0, // qual das combinações de coopOptions() está em uso

  BIND: {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    attack: ['KeyJ', 'TouchAttack'],
    skill1: ['KeyK', 'KeyQ', 'TouchSkill1'],
    skill2: ['KeyL', 'KeyR', 'TouchSkill2'],
    dash: ['Space', 'ShiftLeft', 'ShiftRight', 'TouchDash'],
    interact: ['KeyE', 'KeyF', 'TouchInteract'],
    inventory: ['KeyI', 'Tab', 'TouchInv'],
    map: ['KeyM', 'TouchMap'],
    pause: ['Escape', 'KeyP', 'TouchPause'],
    confirm: ['Enter', 'NumpadEnter', 'Space'],
    back: ['Escape', 'Backspace'],
    pot1: ['Digit1', 'Numpad1'],
    pot2: ['Digit2', 'Numpad2'],
    pot3: ['Digit3', 'Numpad3'],
    pot4: ['Digit4', 'Numpad4'],
    discard: ['KeyX', 'Delete'],
    give: ['KeyG'],
  },

  // teclado dividido (cooperativo): o jogador 1 fica na esquerda e o jogador 2 na direita
  KB1: {
    up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    attack: ['KeyF'], skill1: ['KeyG', 'KeyQ'], skill2: ['KeyH', 'KeyR'], dash: ['Space', 'ShiftLeft'],
    interact: ['KeyE'], inventory: ['Tab'],
    pot1: ['Digit1'], pot2: ['Digit2'], pot3: ['Digit3'], pot4: ['Digit4'],
    confirm: ['KeyF', 'KeyE', 'Space'],
  },
  KB2: {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    attack: ['KeyJ', 'Numpad1'], skill1: ['KeyK', 'Numpad2'], skill2: ['KeyL', 'Numpad3'], dash: ['KeyN', 'ShiftRight', 'Numpad0'],
    interact: ['KeyO', 'NumpadEnter'], inventory: ['KeyI', 'NumpadAdd'],
    pot1: ['Digit7', 'Numpad7'], pot2: ['Digit8', 'Numpad8'], pot3: ['Digit9', 'Numpad9'], pot4: ['Digit0', 'NumpadSubtract'],
    confirm: ['KeyJ', 'Enter', 'NumpadEnter', 'Numpad1'],
  },
  // botões do controle no padrão dos navegadores (0 = A/X, 1 = B/O, 2 = X/quadrado, 3 = Y/triângulo...)
  PAD: {
    attack: [2, 7], skill1: [3], skill2: [1], dash: [0], interact: [5], map: [4], inventory: [8], pause: [9],
    pot1: [12], pot2: [15], pot3: [13], pot4: [14],
    confirm: [0], back: [1], discard: [2], give: [3],
  },

  init(canvas) {
    this.canvas = canvas;
    const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);
    window.addEventListener('keydown', (e) => {
      if (block.has(e.code)) e.preventDefault();
      if (!this.down[e.code]) this.pressed[e.code] = true;
      this.down[e.code] = true;
      DG.Sfx.unlock();
    });
    window.addEventListener('keyup', (e) => {
      this.down[e.code] = false;
    });
    window.addEventListener('blur', () => {
      for (const k in this.down) this.down[k] = false;
      this.mouse.down = this.mouse.rdown = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      this.setMouse(e);
      this.mouse.active = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.setMouse(e);
      this.mouse.active = true;
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.clicked = true;
      } else if (e.button === 2) {
        this.mouse.rdown = true;
        this.mouse.rclicked = true;
      }
      DG.Sfx.unlock();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
    });
    canvas.addEventListener('wheel', (e) => {
      this.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  setMouse(e) {
    const r = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / r.width;
    this.mouse.x = (e.clientX - r.left) * dpr;
    this.mouse.y = (e.clientY - r.top) * dpr;
  },

  /** Lê os controles conectados. Retorna true quando algum foi ligado ou desligado. */
  pollPads() {
    let list = [];
    try {
      list = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
    } catch (e) { /* navegador sem suporte ou bloqueado */ }
    const changed = list.length !== this.pads.length;
    this.pads = list.map((gp, i) => {
      const old = this.pads[i] || { down: {}, nav: {} };
      const s = { down: {}, pressed: {}, nav: {}, stick: null, aim: null };
      const on = (b) => { const k = gp.buttons[b]; return !!k && (k.pressed || k.value > 0.5); };
      for (const a in this.PAD) {
        s.down[a] = this.PAD[a].some(on);
        s.pressed[a] = s.down[a] && !old.down[a];
      }
      const x = gp.axes[0] || 0, y = gp.axes[1] || 0, rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
      if (Math.hypot(x, y) > 0.3) s.stick = { x, y };
      if (Math.hypot(rx, ry) > 0.45) s.aim = DG.norm(rx, ry);
      // nos menus, o direcional e a alavanca valem como setas (um passo por toque)
      const nav = { up: on(12) || y < -0.6, down: on(13) || y > 0.6, left: on(14) || x < -0.6, right: on(15) || x > 0.6 };
      for (const k in nav) {
        s.nav[k] = nav[k];
        s.pressed[k] = nav[k] && !old.nav[k];
      }
      return s;
    });
    return changed;
  },

  /** Combinações possíveis de controles para dois jogadores; a primeira é a sugerida. */
  coopOptions() {
    const kb = [['kb1'], ['kb2']], n = this.pads.length;
    if (!n) return [kb];
    if (n === 1) return [[['kb'], ['pad', 0]], [['pad', 0], ['kb']], kb];
    return [[['pad', 0], ['pad', 1]], [['pad', 1], ['pad', 0]], [['kb'], ['pad', 0]], [['pad', 0], ['kb']], kb];
  },
  /** Controles para n jogadores. Sozinho, o jogador usa tudo: teclado, mouse, toque e controle. */
  controllers(n) {
    if (n < 2) return [new DG.Controller('solo')];
    const o = this.coopOptions();
    return o[this.coopChoice % o.length].map((c) => new DG.Controller(...c));
  },

  isDown(action) {
    return this.BIND[action].some((c) => this.down[c]) || this.pads.some((p) => p.down[action]);
  },
  isPressed(action) {
    return this.BIND[action].some((c) => this.pressed[c]) || this.pads.some((p) => p.pressed[action]);
  },
  anyKeyPressed() {
    if (this.pads.some((p) => p.pressed.confirm || p.pressed.pause || p.pressed.attack)) return true;
    for (const k in this.pressed) if (this.pressed[k] && !k.startsWith('Touch')) return true;
    return false;
  },
  consume(action) {
    for (const c of this.BIND[action]) this.pressed[c] = false;
    for (const p of this.pads) p.pressed[action] = false;
  },

  endFrame() {
    for (const k in this.pressed) this.pressed[k] = false;
    for (const p of this.pads) p.pressed = {};
    this.mouse.clicked = this.mouse.rclicked = false;
    this.mouse.wheel = 0;
    if (this.mouseAway) {
      this.mouseAway = false;
      this.mouse.x = this.mouse.y = -9999;
    }
  },
};

/**
 * O que comanda um herói. kind: 'solo' (tudo), 'kb' (teclado inteiro e mouse), 'kb1' (WASD e mouse),
 * 'kb2' (setas) ou 'pad' (controle de videogame).
 */
DG.Controller = class {
  constructor(kind, pad = 0) {
    this.kind = kind;
    this.padIndex = pad;
  }
  get keys() {
    const I = DG.Input;
    return this.kind === 'kb1' ? I.KB1 : this.kind === 'kb2' ? I.KB2 : I.BIND;
  }
  get pad() {
    return DG.Input.pads[this.kind === 'pad' ? this.padIndex : 0] || null;
  }
  /** O mouse mira por este jogador? */
  get mouse() {
    return this.kind !== 'pad' && this.kind !== 'kb2';
  }
  /** Sem cursor para mirar, o tiro é atraído de leve pelo inimigo que está na frente. */
  get assist() {
    return this.kind !== 'solo' || !!(this.pad && this.pad.stick);
  }
  isDown(a) {
    if (this.kind === 'solo') return DG.Input.isDown(a);
    if (this.kind === 'pad') return !!(this.pad && this.pad.down[a]);
    return (this.keys[a] || []).some((c) => DG.Input.down[c]);
  }
  isPressed(a) {
    if (this.kind === 'solo') return DG.Input.isPressed(a);
    if (this.kind === 'pad') return !!(this.pad && this.pad.pressed[a]);
    return (this.keys[a] || []).some((c) => DG.Input.pressed[c]);
  }
  get stick() {
    if (this.kind === 'pad') return this.pad && this.pad.stick;
    return this.kind === 'solo' ? DG.Input.stick || (this.pad && this.pad.stick) : null;
  }
  get aim() {
    return (this.kind === 'pad' || this.kind === 'solo') && this.pad ? this.pad.aim : null;
  }
  get name() {
    return { solo: 'Teclado e mouse', kb: 'Teclado e mouse', kb1: 'Teclado: WASD', kb2: 'Teclado: setas', pad: 'Controle ' + (this.padIndex + 1) }[this.kind];
  }
  /** Nome curto da tecla ou botão de uma ação. */
  label(a) {
    return (DG.KEY_LABELS[this.kind] || DG.KEY_LABELS.kb)[a] || '';
  }
};

DG.KEY_LABELS = {
  kb: { move: 'WASD', attack: 'J', skill1: 'K', skill2: 'L', dash: 'Esp', interact: 'E', inventory: 'I', pot1: '1', pot2: '2', pot3: '3', pot4: '4' },
  kb1: { move: 'WASD', attack: 'F', skill1: 'G', skill2: 'H', dash: 'Esp', interact: 'E', inventory: 'Tab', pot1: '1', pot2: '2', pot3: '3', pot4: '4' },
  kb2: { move: 'Setas', attack: 'J', skill1: 'K', skill2: 'L', dash: 'N', interact: 'O', inventory: 'I', pot1: '7', pot2: '8', pot3: '9', pot4: '0' },
  pad: { move: 'Alavanca', attack: 'X', skill1: 'Y', skill2: 'B', dash: 'A', interact: 'RB', inventory: 'Select', pot1: 'Cim', pot2: 'Dir', pot3: 'Bai', pot4: 'Esq' },
};
