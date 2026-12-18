'use strict';
/* Teclado, mouse e toque. "pressed" vale apenas no quadro em que a tecla foi apertada.
 * Os botões de toque (js/ui/touch.js) usam teclas virtuais Touch*; o joystick preenche "stick". */
DG.Input = {
  down: Object.create(null),
  pressed: Object.create(null),
  mouse: { x: 0, y: 0, down: false, rdown: false, clicked: false, rclicked: false, wheel: 0, active: false },
  canvas: null,
  touchMode: false,
  stick: null,
  mouseAway: false,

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

  isDown(action) {
    return this.BIND[action].some((c) => this.down[c]);
  },
  isPressed(action) {
    return this.BIND[action].some((c) => this.pressed[c]);
  },
  anyKeyPressed() {
    for (const k in this.pressed) if (this.pressed[k] && !k.startsWith('Touch')) return true;
    return false;
  },
  consume(action) {
    for (const c of this.BIND[action]) this.pressed[c] = false;
  },

  endFrame() {
    for (const k in this.pressed) this.pressed[k] = false;
    this.mouse.clicked = this.mouse.rclicked = false;
    this.mouse.wheel = 0;
    if (this.mouseAway) {
      this.mouseAway = false;
      this.mouse.x = this.mouse.y = -9999;
    }
  },
};
