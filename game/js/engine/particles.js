'use strict';
/* Partículas (pixels e névoa do GUI/Fog.png), textos flutuantes de dano e decalques de sangue. */
DG.FOG_SPRITES = [
  [0, 1, 15, 15],
  [16, 1, 7, 7],
  [24, 1, 7, 7],
  [32, 1, 3, 3],
];

DG.Particles = class {
  constructor() {
    this.list = [];
    this.texts = [];
    this.decals = [];
  }

  clear() {
    this.list.length = 0;
    this.texts.length = 0;
    this.decals.length = 0;
  }

  spawn(p) {
    if (this.list.length > 600) this.list.shift();
    p.life0 = p.life;
    this.list.push(p);
  }

  /** Explosão de pixels. */
  burst(x, y, n, color, opts = {}) {
    const R = DG.rand;
    for (let i = 0; i < n; i++) {
      const a = opts.angle !== undefined ? opts.angle + R.range(-opts.spread, opts.spread) : R.range(0, Math.PI * 2);
      const s = R.range(opts.minSpeed ?? 20, opts.speed ?? 70);
      this.spawn({
        x, y, z: opts.z ?? 6,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: R.range(opts.vz0 ?? 10, opts.vz ?? 60),
        g: opts.gravity ?? 160, life: R.range(0.3, opts.life ?? 0.7), color: Array.isArray(color) ? R.pick(color) : color,
        size: opts.size ?? (R.chance(0.3) ? 2 : 1), fog: false,
      });
    }
  }

  /** Nuvem de fumaça/poeira usando as formas de Fog.png. */
  smoke(x, y, n, opts = {}) {
    const R = DG.rand;
    for (let i = 0; i < n; i++) {
      this.spawn({
        x: x + R.range(-6, 6), y: y + R.range(-4, 4), z: 0, vx: R.range(-12, 12), vy: R.range(-22, -4), vz: 0, g: 0,
        life: R.range(0.4, opts.life ?? 0.9), fog: R.int(opts.minF ?? 1, opts.maxF ?? 3), alpha: opts.alpha ?? 0.5, tint: opts.tint || null,
      });
    }
  }

  text(x, y, str, color, opts = {}) {
    if (this.texts.length > 60) this.texts.shift();
    this.texts.push({ x: x + DG.rand.range(-4, 4), y, str: DG.txt(str), color, life: opts.life ?? 0.9, life0: opts.life ?? 0.9, big: !!opts.big, vy: opts.vy ?? -26 });
  }

  blood(x, y, dir, enemy) {
    if (this.decals.length > 80) this.decals.shift();
    this.decals.push({ x, y, dir, enemy, t: 0, flip: DG.rand.chance(0.5) });
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) { L[i] = L[L.length - 1]; L.pop(); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.g) {
        p.vz -= p.g * dt;
        p.z += p.vz * dt;
        if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
      }
    }
    const T = this.texts;
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.94;
      if (t.life <= 0) T.splice(i, 1);
    }
    for (const d of this.decals) d.t += dt;
  }

  drawDecals(ctx) {
    for (const d of this.decals) {
      const img = DG.Assets.get(d.enemy ? DG.PATH.fx['eblood_' + d.dir] : DG.PATH.fx['blood_' + d.dir]);
      const frame = Math.min(3, Math.floor(d.t * 14));
      ctx.globalAlpha = d.t > 20 ? Math.max(0, 1 - (d.t - 20) / 10) : 0.85;
      DG.Gfx.frame(ctx, img, frame * 32, 0, 32, 32, d.x, d.y, 16, 20, d.flip);
    }
    ctx.globalAlpha = 1;
    // remove decalques que já sumiram
    if (this.decals.length && this.decals[0].t > 30) this.decals.shift();
  }

  draw(ctx) {
    const fog = DG.Assets.get(DG.PATH.gui.fog);
    for (const p of this.list) {
      const a = Math.min(1, p.life / (p.life0 * 0.5));
      if (typeof p.fog === 'number') {
        const f = DG.FOG_SPRITES[p.fog];
        ctx.globalAlpha = a * p.alpha;
        const src = p.tint ? DG.Gfx.tinted(fog, p.tint) : fog;
        ctx.drawImage(src, f[0], f[1], f[2], f[3], Math.round(p.x - f[2] / 2), Math.round(p.y - f[3] / 2), f[2], f[3]);
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }
};
