'use strict';
/*
 * Objetos do mundo (todos com sprites do pacote):
 * decoração, caixas/barris quebráveis, baús, portas (comuns, trancadas, do chefe), espinhos, fogo,
 * lançadores de flechas, tochas, braseiros, alavanca, alçapão de saída e itens coletáveis.
 * Camadas: 'floor' (achatado no chão), 'wall' (preso à parede), 'sort' (ordenado por Y com os personagens).
 */
DG.Obj = {};

DG.Obj.Decor = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.img = DG.Assets.obj(o.folder, o.n);
    this.layer = o.flat ? 'floor' : 'sort';
    if (o.solid && this.img) {
      const w = Math.min(this.img.width - 2, 30);
      this.solidBox = { x: this.x - w / 2, y: this.y - 7, w, h: 7 };
      this.blocksShots = true;
    }
  }
  get sortY() {
    return this.y;
  }
  draw(ctx) {
    DG.Gfx.base(ctx, this.img, this.x, this.y);
  }
};

DG.Obj.Crate = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.img = DG.Assets.obj(o.folder, o.n);
    this.hp = o.hp;
    this.layer = 'sort';
    this.breakable = true;
    const w = Math.min(this.img ? this.img.width - 2 : 12, 13);
    this.solidBox = { x: this.x - w / 2, y: this.y - 8, w, h: 8 };
    this.shakeT = 0;
    this.pot = o.n >= 12;
  }
  get sortY() {
    return this.y;
  }
  damage(game, n) {
    if (this.removed) return;
    this.hp -= n;
    this.shakeT = 0.15;
    DG.Sfx.play('hit');
    if (this.hp <= 0) {
      this.removed = true;
      DG.Sfx.play('break');
      game.fx.burst(this.x, this.y - 6, 12, this.pot ? ['#c47a3a', '#8a4b22', '#e6a15c'] : ['#a0623a', '#6e3f22', '#c98a52'], { speed: 70 });
      game.fx.smoke(this.x, this.y - 6, 3, { alpha: 0.35 });
      game.dropLoot('crate', this.x, this.y - 4);
    }
  }
  update(dt) {
    if (this.shakeT > 0) this.shakeT -= dt;
  }
  draw(ctx) {
    const dx = this.shakeT > 0 ? Math.round(Math.sin(this.shakeT * 80)) : 0;
    DG.Gfx.base(ctx, this.img, this.x + dx, this.y);
  }
};

DG.Obj.Chest = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.tier = o.tier;
    this.bonus = !!o.bonus;
    this.img = DG.Assets.get(o.tier === 2 ? DG.PATH.anim.chest2 : DG.PATH.anim.chest1);
    this.layer = 'sort';
    this.solidBox = { x: this.x - 7, y: this.y - 8, w: 14, h: 8 };
    this.blocksShots = true;
    this.opened = false;
    this.t = 0;
  }
  get sortY() {
    return this.y;
  }
  get prompt() {
    return this.opened ? null : 'Abrir';
  }
  interactRange() {
    return 22;
  }
  interact(game, by) {
    if (this.opened) return;
    this.opened = true;
    this.t = 0;
    DG.Sfx.play('chest');
    by.stats.chests++;
    this.pending = 0.35;
  }
  update(dt, game) {
    if (this.opened) this.t += dt;
    if (this.pending !== undefined && this.t >= this.pending) {
      this.pending = undefined;
      game.dropLoot(this.bonus ? 'secret' : this.tier === 2 ? 'chest2' : 'chest1', this.x, this.y - 10, true);
      game.fx.burst(this.x, this.y - 12, 14, ['#ffe14a', '#fff6b0', '#ffb347'], { speed: 50, vz: 90 });
    }
    if (!this.opened && DG.rand.chance(dt * (this.tier === 2 ? 3 : 1))) game.fx.spawn({ x: this.x + DG.rand.range(-6, 6), y: this.y - DG.rand.range(4, 16), z: 0, vx: 0, vy: -8, vz: 0, g: 0, life: 0.6, color: '#fff3a0', size: 1 });
  }
  draw(ctx) {
    const f = this.opened ? Math.min(3, Math.floor(this.t * 10)) : 0;
    DG.Gfx.frame(ctx, this.img, f * 16, 0, 16, 24, this.x, this.y + 1, 8, 24);
  }
};

DG.Obj.Door = class {
  constructor(o, game) {
    this.cells = o.cells;
    this.orient = o.orient;
    this.locked = !!o.locked;
    this.bossDoor = !!o.boss;
    this.side = o.side;
    this.room = o.room;
    this.layer = 'sort';
    this.frame = 0; // 0 fechada ... 5 aberta
    this.target = 0;
    this.ft = 0;
    this.game = game;
    const xs = this.cells.map((c) => c[0]), ys = this.cells.map((c) => c[1]);
    this.tx = Math.min(...xs);
    this.ty = Math.min(...ys);
    if (this.orient === 'H') {
      this.img = DG.Assets.get(DG.PATH.anim.bigDoorH);
      this.fw = 36; this.fh = 36;
      this.x = this.tx * 16 + 16;
      this.y = this.ty * 16 + 8;
    } else {
      this.img = DG.Assets.get(DG.PATH.anim.bigDoorV);
      this.fw = 30; this.fh = 42;
      this.x = this.tx * 16 + 8;
      this.y = this.ty * 16 + 16;
    }
    this.setBlocking(true);
  }
  get sortY() {
    return this.orient === 'H' ? this.ty * 16 + 14 : this.ty * 16 + 31;
  }
  get isOpen() {
    return this.frame >= 5;
  }
  setBlocking(b) {
    const dun = this.game.dun;
    for (const c of this.cells) dun.blockers[dun.idx(c[0], c[1])] = b ? 1 : 0;
    dun.flowTimer = 0;
  }
  get prompt() {
    if (this.locked) return this.game.player.inv.keys > 0 ? 'Destrancar' : this.bossDoor ? 'Porta do chefe: precisa da chave' : 'Trancada: precisa de chave';
    return null;
  }
  interactRange() {
    return this.locked ? 30 : 0;
  }
  interact(game) {
    if (!this.locked) return;
    if (game.player.inv.keys > 0) {
      game.player.inv.keys--;
      this.locked = false;
      DG.Sfx.play('unlock');
      game.message('Porta destrancada!', '#ffe14a');
      this.open();
    } else {
      DG.Sfx.play('locked');
      game.message('A porta está trancada. Encontre a chave!', '#ff9a9a');
    }
  }
  open() {
    if (this.target === 5) return;
    this.target = 5;
    this.setBlocking(false);
    DG.Sfx.play('door');
  }
  close() {
    if (this.target === 0) return;
    this.target = 0;
    this.setBlocking(true);
    DG.Sfx.play('door');
  }
  /** Algum personagem está na passagem? (não fecha em cima de ninguém) */
  occupied(game) {
    const b = { x: this.tx * 16, y: this.ty * 16, w: this.orient === 'H' ? 32 : 16, h: this.orient === 'H' ? 16 : 32 };
    if (game.players.some((p) => DG.rectsOverlap(b, p.box()))) return true;
    return game.enemies.some((e) => !e.dead && DG.rectsOverlap(b, e.box()));
  }
  update(dt, game) {
    if (this.frame !== this.target) {
      this.ft += dt;
      if (this.ft > 0.06) {
        this.ft = 0;
        this.frame += Math.sign(this.target - this.frame);
      }
    }
    if (!this.locked && !this.bossLock && this.target === 0) {
      if (game.players.some((p) => p.alive && DG.dist(p.x, p.y - 4, this.x, this.y) < 30)) this.open();
      else for (const e of game.enemies) if (!e.dead && e.alerted && DG.dist(e.x, e.y - 4, this.x, this.y) < 24) { this.open(); break; }
    }
  }
  draw(ctx) {
    const left = this.orient === 'H' ? this.tx * 16 - 2 : this.tx * 16 - 7;
    const top = this.orient === 'H' ? this.ty * 16 - 10 : this.ty * 16 - 5;
    ctx.drawImage(this.img, this.frame * this.fw, 0, this.fw, this.fh, left, top, this.fw, this.fh);
    if (this.locked) {
      // cadeado (ícone da GUI) sobre a porta trancada
      const ic = DG.Assets.get(DG.PATH.gui.icons(3));
      const i = DG.ICON.lock;
      ctx.drawImage(ic, (i % 10) * 10 + 1, Math.floor(i / 10) * 10 + 1, 8, 8, DG.snap(this.x - 4), DG.snap(this.y - 5 + Math.sin(performance.now() / 300)), 8, 8);
    }
  }
};

DG.Obj.Spikes = class {
  constructor(o, game) {
    this.x = o.x;
    this.y = o.y;
    this.phase = o.phase || 0;
    this.layer = 'floor';
    this.img = DG.Assets.get(DG.PATH.anim.spikes);
    this.ambient = true;
    this.dmg = 7.5 * DG.Combat.threat(game.depthAt(o.x, o.y)) ** 0.85;
    this.frame = 0;
    this.wasUp = false;
  }
  update(dt, game) {
    const t = (game.time + this.phase) % 3;
    let f;
    if (t < 1.7) f = 0;
    else if (t < 2.0) f = t < 1.85 ? 1 : 2;
    else if (t < 2.7) f = t < 2.07 ? 3 : t < 2.14 ? 4 : 5;
    else f = t < 2.85 ? 2 : 1;
    this.frame = f;
    const up = f >= 4;
    if (up && !this.wasUp && game.heroDist(this.x, this.y) < 120) DG.Sfx.play('spike');
    this.wasUp = up;
    if (!up) return;
    for (const p of game.players) if (p.alive && Math.abs(p.x - this.x) < 7 && Math.abs(p.y - 2 - this.y) < 7) DG.Combat.hitPlayer(game, p, this.dmg, { source: 'Espinhos' });
    for (const e of game.enemies) if (!e.dead && !e.boss && !(e.trapT > game.time) && Math.abs(e.x - this.x) < 7 && Math.abs(e.y - 2 - this.y) < 7) {
      e.trapT = game.time + 0.6;
      DG.Combat.hitEnemy(game, e, this.dmg, { trap: true });
    }
  }
  draw(ctx) {
    ctx.drawImage(this.img, this.frame * 17, 0, 17, 17, Math.round(this.x - 8.5), Math.round(this.y - 8.5), 17, 17);
  }
};

DG.Obj.FireTrap = class {
  constructor(o, game) {
    this.x = o.x;
    this.y = o.y;
    this.phase = o.phase || 0;
    this.layer = 'sort';
    this.grate = DG.Assets.obj('Other', 12);
    this.img = DG.Assets.get(DG.PATH.anim.fire);
    this.ambient = true;
    this.dmg = 10 * DG.Combat.threat(game.depthAt(o.x, o.y)) ** 0.85;
    this.active = false;
  }
  get sortY() {
    return this.y + 4;
  }
  update(dt, game) {
    const t = (game.time + this.phase) % 4;
    this.active = t > 2.4;
    this.warn = t > 1.9 && t <= 2.4;
    if (this.warn && DG.rand.chance(dt * 12)) game.fx.smoke(this.x, this.y, 1, { alpha: 0.35, minF: 2, maxF: 3, life: 0.5 });
    if (this.active) {
      game.addLight(this.x, this.y - 6, 46, 0, 'o');
      for (const p of game.players) if (p.alive && Math.abs(p.x - this.x) < 8 && Math.abs(p.y - 3 - this.y) < 8) DG.Combat.hitPlayer(game, p, this.dmg, { source: 'Chamas' });
      for (const e of game.enemies) if (!e.dead && !e.boss && !(e.trapT > game.time) && Math.abs(e.x - this.x) < 8 && Math.abs(e.y - 3 - this.y) < 8) {
        e.trapT = game.time + 0.7;
        DG.Combat.hitEnemy(game, e, this.dmg, { trap: true, fire: true });
      }
    }
  }
  draw(ctx, game) {
    DG.Gfx.base(ctx, this.grate, this.x, this.y + 6);
    if (this.active) {
      const f = Math.floor(game.time * 12) % 8;
      ctx.drawImage(this.img, f * 16, 0, 16, 16, Math.round(this.x - 8), Math.round(this.y - 12), 16, 16);
    }
  }
};

DG.Obj.ArrowTrap = class {
  constructor(o, game) {
    Object.assign(this, { x: o.x, y: o.y, dx: o.dx, dy: o.dy, phase: o.phase || 0 });
    this.layer = 'wall';
    this.period = 2.6;
    this.ambient = true;
    this.dmg = 7.2 * DG.Combat.threat(game.depthAt(o.x, o.y)) ** 0.85;
    this.lastCycle = -1;
  }
  update(dt, game) {
    const c = Math.floor((game.time + this.phase) / this.period);
    if (c !== this.lastCycle) {
      this.lastCycle = c;
      const near = game.heroDist(this.x, this.y);
      if (near > 220) return;
      game.projectiles.push(new DG.Projectile({ x: this.x + this.dx * 4, y: this.y + this.dy * 4 + (this.dy ? 0 : 6), z: this.dy ? 0 : 6, vx: this.dx * 170, vy: this.dy * 170, dmg: this.dmg, owner: 'trap', kind: 'arrow', life: 1.4, ownerName: 'Armadilha de flechas' }));
      if (near < 140) DG.Sfx.play('shoot');
    }
  }
  draw(ctx) {
    ctx.fillStyle = '#1a1424';
    if (this.dy) ctx.fillRect(Math.round(this.x - 2), Math.round(this.y - 3), 4, 3);
    else ctx.fillRect(Math.round(this.x - 2), Math.round(this.y + 3), 3, 4);
  }
};

DG.Obj.Torch = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.layer = 'wall';
    this.ambient = true;
    this.img = DG.Assets.obj('Torches', 1);
    this.seed = DG.rand.range(0, 10);
  }
  update(dt, game) {
    game.addLight(this.x, this.y - 10, 62 + Math.sin(game.time * 9 + this.seed) * 3 + Math.sin(game.time * 23 + this.seed) * 2, 0, 'o');
    if (DG.rand.chance(dt * 2)) game.fx.spawn({ x: this.x + DG.rand.range(-1, 1), y: this.y - 14, z: 0, vx: DG.rand.range(-4, 4), vy: -14, vz: 0, g: 0, life: 0.5, color: DG.rand.pick(['#ffd23f', '#ff9f1c']), size: 1 });
  }
  draw(ctx) {
    DG.Gfx.base(ctx, this.img, this.x, this.y);
  }
};

DG.Obj.Brazier = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.layer = 'sort';
    this.ambient = true;
    this.base = DG.Assets.obj('Other', 9);
    this.fire = DG.Assets.get(DG.PATH.anim.fire);
    this.solidBox = { x: this.x - 6, y: this.y - 7, w: 12, h: 7 };
    this.blocksShots = true;
  }
  get sortY() {
    return this.y;
  }
  update(dt, game) {
    game.addLight(this.x, this.y - 12, 80 + Math.sin(game.time * 7 + this.x) * 4, 0, 'o');
  }
  draw(ctx, game) {
    DG.Gfx.base(ctx, this.base, this.x, this.y);
    const f = Math.floor(game.time * 10 + this.x) % 8;
    ctx.drawImage(this.fire, f * 16, 0, 16, 16, Math.round(this.x - 8), Math.round(this.y - (this.base ? this.base.height : 8) - 12), 16, 16);
  }
};

DG.Obj.Lever = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.secret = o.secret; // passagem que esta alavanca abre
    this.layer = 'wall';
    this.img = DG.Assets.get(DG.PATH.anim.lever);
    this.pulled = false;
    this.t = 0;
  }
  get prompt() {
    return this.pulled ? null : 'Puxar alavanca';
  }
  interactRange() {
    return 24;
  }
  interact(game) {
    if (this.pulled) return;
    this.pulled = true;
    this.t = 0;
    DG.Sfx.play('unlock');
  }
  update(dt, game) {
    if (!this.pulled) return;
    this.t += dt;
    if (!this.done && this.t > 0.35) {
      this.done = true;
      game.revealSecret(game.dun.secrets[this.secret]);
    }
  }
  draw(ctx) {
    const f = this.pulled ? Math.min(3, Math.floor(this.t * 12)) : 0;
    ctx.drawImage(this.img, f * 16, 0, 16, 18, Math.round(this.x - 8), Math.round(this.y - 16), 16, 18);
  }
};

DG.Obj.Trapdoor = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.hidden = !!o.hidden;
    this.layer = 'floor';
    this.img = DG.Assets.get(DG.PATH.anim.trapdoor);
    this.open = false;
    this.t = 0;
  }
  get prompt() {
    return !this.hidden && this.open && this.t > 0.4 ? 'Descer' : null;
  }
  interactRange() {
    return this.hidden ? 0 : 20;
  }
  interact(game) {
    if (this.open && !this.hidden) game.descend();
  }
  reveal(game) {
    this.hidden = false;
    this.open = true;
    this.t = 0;
    game.fx.smoke(this.x, this.y - 8, 10, { alpha: 0.5 });
  }
  update(dt, game) {
    if (this.hidden) return;
    if (!this.open && game.heroDist(this.x, this.y) < 48) {
      this.open = true;
      this.t = 0;
      DG.Sfx.play('door');
    }
    if (this.open) this.t += dt;
    if (this.open && DG.rand.chance(dt * 3)) game.fx.spawn({ x: this.x + DG.rand.range(-6, 6), y: this.y - 8, z: 0, vx: 0, vy: -10, vz: 0, g: 0, life: 0.8, color: '#9fb8ff', size: 1 });
    if (this.open) game.addLight(this.x, this.y - 8, 40, 0, 'b');
  }
  draw(ctx) {
    if (this.hidden) return;
    const f = this.open ? Math.min(5, Math.floor(this.t * 12)) : 0;
    ctx.drawImage(this.img, f * 22, 0, 22, 32, Math.round(this.x - 11), Math.round(this.y - 32), 22, 32);
  }
};

/** Coletáveis: ouro, consumíveis, chave, equipamentos. */
DG.Obj.Pickup = class {
  constructor(o) {
    this.x = o.x;
    this.y = o.y;
    this.z = o.z ?? 0;
    this.vz = o.vz ?? 0;
    this.vx = o.vx ?? 0;
    this.vy = o.vy ?? 0;
    this.type = o.type; // gold | cons | key | item
    this.amount = o.amount || 0;
    this.id = o.id;
    this.item = o.item;
    this.layer = 'sort';
    this.t = DG.rand.range(0, 6);
    this.delay = o.delay ?? 0.35;
    if (this.type === 'gold') this.img = DG.Assets.obj('Other', this.amount < 6 ? 16 : this.amount < 15 ? 18 : this.amount < 40 ? 19 : 20);
    else if (this.type === 'cons') this.img = DG.Assets.obj(...DG.CONSUMABLES[this.id].sprite);
    else if (this.type === 'key') this.img = DG.Assets.obj('Other', 15);
    else if (this.type === 'item') {
      const it = this.item;
      if (it.slot === 'weapon') this.img = DG.Assets.obj('Other', it.cls === 'archer' ? 42 : it.cls === 'mage' ? 43 : 41);
    }
  }
  get sortY() {
    return this.y;
  }
  get prompt() {
    return this.type === 'item' ? 'Pegar ' + this.item.name : null;
  }
  interactRange() {
    return this.type === 'item' ? 16 : 0;
  }
  interact(game, by) {
    game.collect(this, true, by);
  }
  /** Caiu dentro de uma parede (quem o deixou estava encostado nela): vai para o chão livre mais próximo. */
  settle(game) {
    const closed = (x, y) => game.dun.secrets.some((s) => !s.open && s.path.some((c) => c[0] === Math.floor(x / 16) && c[1] === Math.floor(y / 16)));
    for (let r = 2; r <= 40; r += 2)
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 2 + (k * Math.PI) / 4, x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r;
        if (game.dun.solidAt(x, y - 2) || closed(x, y - 2)) continue; // nem dentro de um túnel secreto fechado
        this.x = x;
        this.y = y;
        return;
      }
  }
  update(dt, game) {
    this.t += dt;
    this.delay -= dt;
    if (game.dun.solidAt(this.x, this.y - 2)) this.settle(game);
    if (this.vz || this.z > 0) {
      this.vz -= 300 * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = Math.abs(this.vz) > 40 ? -this.vz * 0.35 : 0;
      }
    }
    if (this.vx || this.vy) {
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      if (!game.dun.solidAt(nx, ny - 2)) {
        this.x = nx;
        this.y = ny;
      } else this.vx = this.vy = 0;
      this.vx *= Math.pow(0.02, dt);
      this.vy *= Math.pow(0.02, dt);
      if (Math.abs(this.vx) + Math.abs(this.vy) < 1) this.vx = this.vy = 0;
    }
    if (this.delay > 0 || !game.anyAlive) return;
    const auto = this.type !== 'item' || game.autoPickupItems;
    let p = null, d = 30;
    if (auto) for (const h of game.players) {
      const hd = DG.dist(h.x, h.y - 4, this.x, this.y);
      if (h.alive && hd < d && game.canCollect(this, h) && (hd < 10 || game.dun.los(this.x, this.y - 2, h.x, h.y - 4))) { p = h; d = hd; }
    }
    if (p) {
      const n = DG.norm(p.x - this.x, p.y - 4 - this.y);
      const s = 160 * dt * (1 - d / 40);
      this.x += n.x * Math.max(s, 1.2);
      this.y += n.y * Math.max(s, 1.2);
      if (d < 7) game.collect(this, false, p);
    }
    if (this.type === 'item' && this.item.rarity >= 2 && DG.rand.chance(dt * (2 + this.item.rarity * 2))) {
      game.fx.spawn({ x: this.x + DG.rand.range(-5, 5), y: this.y - DG.rand.range(2, 12), z: 0, vx: 0, vy: -10, vz: 0, g: 0, life: 0.6, color: DG.RARITY[this.item.rarity].color, size: 1 });
    }
  }
  draw(ctx) {
    const bob = this.z > 0 ? this.z : Math.sin(this.t * 4) * 1.2 + 1;
    const x = DG.snap(this.x), y = DG.snap(this.y);
    DG.Gfx.shadow(ctx, x, y, 0.6, 0.4);
    if (this.type === 'item') {
      const rar = DG.RARITY[this.item.rarity];
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(this.t * 5);
      ctx.fillStyle = rar.color;
      ctx.beginPath();
      ctx.ellipse(x, y - 1, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      if (this.item.rarity === 4) {
        ctx.globalAlpha = 0.18;
        ctx.fillRect(x - 2, y - 40, 4, 40);
      }
      ctx.globalAlpha = 1;
      if (this.img) DG.Gfx.base(ctx, this.img, x + 1e-9, y - bob);
      else DG.UI.icon(ctx, DG.SLOT_ICON[this.item.slot], x - 4, y - 9 - bob, this.item.rarity === 4 ? 3 : 5);
      return;
    }
    if (this.type === 'key') {
      ctx.globalAlpha = 0.3 + 0.2 * Math.sin(this.t * 6);
      ctx.fillStyle = '#ffe14a';
      ctx.beginPath();
      ctx.ellipse(x, y - 1, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    DG.Gfx.base(ctx, this.img, x + 1e-9, y - bob);
  }
};
