'use strict';
/*
 * Base de personagens (herói, inimigos, chefes): animação por faixas 32x32 (Idle/Walk/Attack/Hurt/Death em D/S/U),
 * movimento com colisão por eixo contra paredes, portas fechadas e objetos sólidos.
 */
DG.Actor = class {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.kx = 0; // empurrão (knockback)
    this.ky = 0;
    this.hw = 4; // meia largura da caixa dos pés
    this.hh = 3; // meia altura
    this.dir = 'D';
    this.flip = false;
    this.face = { x: 0, y: 1 };
    this.anim = 'Idle';
    this.animT = 0;
    this.fps = 9;
    this.flash = 0;
    this.dead = false;
    this.scale = 1;
    this.tint = null; // véu de cor por cima do sprite
    this.recolor = null; // cor que substitui a do sprite (variantes de inimigos)
  }

  setFacing(dx, dy) {
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return;
    const n = DG.norm(dx, dy);
    this.face = n;
    if (Math.abs(n.x) > Math.abs(n.y) * 1.05) {
      this.dir = 'S';
      this.flip = n.x > 0; // as faixas laterais olham para a esquerda
    } else {
      this.dir = n.y < 0 ? 'U' : 'D';
      if (Math.abs(n.x) > 0.2) this.flip = n.x > 0;
    }
  }

  play(anim, fps) {
    if (this.anim !== anim) {
      this.anim = anim;
      this.animT = 0;
    }
    if (fps) this.fps = fps;
  }

  frameCount(anim = this.anim) {
    return DG.CHAR_ANIMS[anim];
  }
  animDone() {
    return this.animT * this.fps >= this.frameCount();
  }
  currentFrame(loop = true) {
    const n = this.frameCount();
    const f = Math.floor(this.animT * this.fps);
    return loop ? f % n : Math.min(n - 1, f);
  }

  box(x = this.x, y = this.y) {
    const s = this.scale;
    return { x: x - this.hw * s, y: y - this.hh * 2 * s, w: this.hw * 2 * s, h: this.hh * 2 * s };
  }

  blocked(game, x, y) {
    const b = this.box(x, y);
    if (game.dun.boxSolid(b.x, b.y, b.w, b.h)) return true;
    for (const o of game.solids) if (o !== this && DG.rectsOverlap(b, o.solidBox)) return true;
    return false;
  }

  /** Move com colisão; desliza nas quinas (útil em portas). Retorna true se algo bloqueou. */
  moveBy(game, dx, dy) {
    let hit = false;
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3) || 1;
    const sx = dx / steps, sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (sx) {
        if (!this.blocked(game, this.x + sx, this.y)) this.x += sx;
        else {
          hit = true;
          if (!sy) {
            for (const n of [1, -1, 2, -2, 3, -3, 4, -4]) {
              if (!this.blocked(game, this.x, this.y + n) && !this.blocked(game, this.x + sx, this.y + n)) {
                this.y += Math.sign(n) * Math.min(1, Math.abs(n));
                break;
              }
            }
          }
        }
      }
      if (sy) {
        if (!this.blocked(game, this.x, this.y + sy)) this.y += sy;
        else {
          hit = true;
          if (!sx) {
            for (const n of [1, -1, 2, -2, 3, -3, 4, -4]) {
              if (!this.blocked(game, this.x + n, this.y) && !this.blocked(game, this.x + n, this.y + sy)) {
                this.x += Math.sign(n) * Math.min(1, Math.abs(n));
                break;
              }
            }
          }
        }
      }
    }
    return hit;
  }

  applyKnock(game, dt) {
    if (Math.abs(this.kx) + Math.abs(this.ky) < 2) {
      this.kx = this.ky = 0;
      return;
    }
    this.moveBy(game, this.kx * dt, this.ky * dt);
    const f = Math.pow(0.0025, dt);
    this.kx *= f;
    this.ky *= f;
  }

  /** Centro do corpo (para mira e acerto). */
  get cx() {
    return this.x;
  }
  get cy() {
    return this.y - 8 * this.scale;
  }

  drawSprite(ctx, base, opts = {}) {
    const anim = opts.anim || this.anim;
    let img = DG.Assets.strip(base, this.dir, anim);
    if (!img) return;
    if (this.recolor) img = DG.Gfx.recolored(img, this.recolor);
    const frame = opts.frame ?? this.currentFrame(anim !== 'Death');
    const s = this.scale;
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (!opts.noShadow) DG.Gfx.shadow(ctx, this.x, this.y - 1, s, 0.55 * (opts.alpha ?? 1));
    const src = this.tint ? DG.Gfx.tinted(img, this.tint) : img;
    DG.Gfx.frame(ctx, src, frame * 32, 0, 32, 32, this.x, this.y, 16, 21, this.flip, s);
    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(1, this.flash * 6) * (opts.alpha ?? 1);
      DG.Gfx.frame(ctx, DG.Gfx.tinted(img, '#ffffff'), frame * 32, 0, 32, 32, this.x, this.y, 16, 21, this.flip, s);
    }
    ctx.globalAlpha = 1;
  }
};
