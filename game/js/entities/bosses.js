'use strict';
/*
 * Chefes (um no fim de cada andar). Usam os sprites dos inimigos em escala inteira 2x (sem distorção),
 * com fases de combate, ataques especiais telegrafados e invocações.
 */
DG.BOSSES = {
  1: { id: 'ratking', base: 'rat', name: 'Rei Rato', title: 'Senhor dos Esgotos', hp: 2600, dmg: 28, def: 3, speed: 58, xp: 260, radius: 11, tint: 'rgba(255,210,80,0.22)', phases: [0.5] },
  2: { id: 'warlord', base: 'orc', name: 'Grukk, o Senhor da Guerra', title: 'Flagelo das Profundezas', hp: 6000, dmg: 60, def: 8, speed: 44, xp: 650, radius: 12, tint: 'rgba(200,40,40,0.25)', phases: [0.6, 0.3] },
  3: { id: 'archshaman', base: 'shaman', name: 'Xamã Ancião Vorh', title: 'Guardião do Abismo', hp: 12000, dmg: 112, def: 10, speed: 40, xp: 1300, radius: 12, tint: 'rgba(130,60,255,0.28)', phases: [0.6, 0.3] },
};

DG.Boss = class extends DG.Enemy {
  constructor(floor, x, y, room) {
    const b = DG.BOSSES[floor];
    super(b.base, x, y, 1, false);
    this.bdef = b;
    this.boss = true;
    this.scale = 2;
    this.hw = 6;
    this.hh = 4;
    this.name = b.name;
    this.title = b.title;
    this.maxHp = this.hp = b.hp;
    this.dmg = b.dmg;
    this.def = b.def;
    this.speed = b.speed;
    this.xp = b.xp;
    this.radius = b.radius;
    this.tint = b.tint;
    this.level = floor * 3 + 3;
    this.room = room;
    this.state = 'dormant';
    this.phase = 1;
    this.action = null;
    this.actionT = 0;
    this.nextAction = 1.2;
    this.summonCd = 5;
  }

  // o corpo do chefe é o dobro do herói: as distâncias dos golpes são medidas entre os pés, não entre os centros
  // (pelos centros, quem ficava logo abaixo dele nunca era atingido)
  get cy() {
    return this.y - 16;
  }

  takeHit(game, dmg, kx, ky) {
    if (this.state === 'dormant') return;
    super.takeHit(game, dmg, kx, ky);
    if (this.dead) return;
    const ratio = this.hp / this.maxHp;
    const th = this.bdef.phases[this.phase - 1];
    if (th !== undefined && ratio <= th) {
      this.phase++;
      this.invuln = 0.9;
      this.action = null;
      this.telegraph = null;
      this.nextAction = 1;
      game.fx.text(this.x, this.y - 44, 'Fase ' + this.phase + '!', '#ff5050', { big: true, life: 1.4 });
      game.shake(5, 0.5);
      game.flashScreen('#ff2020', 0.2);
      DG.Sfx.play('boss');
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.5, tint: '#ff4040' });
    }
  }

  think(dt, game, p, dist) {
    this.stateT += dt;
    if (this.state === 'dormant') {
      this.play('Idle', 5);
      const r = game.dun.rooms[this.room];
      const inside = (h) => h.alive && h.x / 16 > r.x + 0.5 && h.x / 16 < r.x + r.w - 0.5 && h.y / 16 > r.y + 1 && h.y / 16 < r.y + r.h - 0.5;
      if (game.players.some(inside)) {
        this.state = 'intro';
        this.stateT = 0;
        game.onBossAwake(this);
      }
      return;
    }
    if (this.state === 'intro') {
      this.play('Attack', 6);
      this.setFacing(p.x - this.x, p.y - this.y);
      if (this.stateT > 1.4) {
        this.state = 'fight';
        this.stateT = 0;
      }
      return;
    }
    if (!p.alive) {
      this.play('Idle', 5);
      return;
    }
    const enr = 1 + (this.phase - 1) * 0.25; // acelera por fase
    this.summonCd -= dt;
    if (!this.action) {
      this.nextAction -= dt * enr;
      this.chase(dt, game, p, dist, enr);
      if (this.nextAction <= 0) this.pickAction(game, p, dist);
      return;
    }
    this.actionT += dt;
    this[this.action](dt, game, p, dist, enr);
  }

  endAction(delay) {
    this.action = null;
    this.telegraph = null;
    this.actionT = 0;
    this.nextAction = delay;
  }

  /** Fere todos os heróis a menos de r pixels (cada um é empurrado para longe do chefe). */
  hitAround(game, r, dmg, knock) {
    for (const h of game.players) {
      if (DG.dist(this.x, this.y, h.x, h.y) >= r) continue;
      const n = DG.norm(h.x - this.x, h.y - this.y);
      DG.Combat.hitPlayer(game, h, dmg, { kx: n.x * knock, ky: n.y * knock, source: this.name });
    }
  }

  /** Perseguição padrão + golpe corpo a corpo. */
  chase(dt, game, p, dist, enr) {
    const keep = this.bdef.id === 'archshaman' ? 90 : 0;
    let mv;
    if (keep) {
      if (dist < keep - 20) mv = DG.norm(this.x - p.x, this.y - p.y);
      else if (dist > keep + 30) mv = DG.norm(p.x - this.x, p.y - this.y);
      else {
        const n = DG.norm(p.x - this.x, p.y - this.y);
        mv = { x: -n.y * 0.6, y: n.x * 0.6 };
      }
    } else mv = DG.norm(p.x - this.x, p.y - this.y);
    this.setFacing(p.x - this.x, p.y - this.y);
    if (!keep && dist < this.radius + 14) {
      if (this.attackCd <= 0) {
        this.action = 'melee';
        this.actionT = 0;
        this.struck = false;
        this.fps = 8;
        this.animT = 0;
      } else this.play('Idle', 6);
      return;
    }
    this.walk(game, mv, this.speed * enr, dt);
    this.play('Walk', 8);
  }

  melee(dt, game, p) {
    this.play('Attack', 8);
    if (!this.struck && this.actionT > 0.3) {
      this.struck = true;
      DG.Sfx.play('swing');
      this.hitAround(game, this.radius + 20, this.dmg, 220);
    }
    if (this.actionT > 0.5) {
      this.attackCd = 0.8;
      this.endAction(0.4);
    }
  }

  pickAction(game, p, dist) {
    const id = this.bdef.id, ph = this.phase, R = DG.rand;
    const opts = [];
    if (id === 'ratking') {
      opts.push(['dash', 3]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 4]);
      opts.push(['screech', 1.5]);
    } else if (id === 'warlord') {
      opts.push(['slam', 3]);
      opts.push(['dash', 2]);
      if (ph >= 2) opts.push(['whirl', 3]);
      if (ph >= 3 && this.summonCd <= 0) opts.push(['summon', 3]);
    } else {
      opts.push(['fan', 3], ['ring', 2], ['teleport', 1.5]);
      if (ph >= 2) opts.push(['spiral', 3]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 3]);
    }
    this.action = R.weighted(opts);
    this.actionT = 0;
    this.shots = 0;
    this.aim = DG.norm(p.x - this.x, p.y - this.y);
  }

  // ---------- ações ----------
  dash(dt, game, p, dist, enr) {
    if (this.actionT < 0.65) {
      this.play('Attack', 6);
      this.animT = 0;
      this.aim = DG.norm(p.x - this.x, p.y - this.y);
      this.setFacing(this.aim.x, this.aim.y);
      if (Math.floor(this.actionT * 14) % 2) this.flash = 0.05;
      this.telegraph = { type: 'line', len: 130 };
      this.dashHit = new Set();
      return;
    }
    this.telegraph = null;
    this.play('Walk', 18);
    const blocked = this.moveBy(game, this.aim.x * 260 * dt, this.aim.y * 260 * dt);
    game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.35, minF: 1, maxF: 2 });
    for (const h of game.players) {
      if (this.dashHit.has(h) || DG.dist(this.x, this.y, h.x, h.y) >= this.radius + 8) continue;
      this.dashHit.add(h);
      DG.Combat.hitPlayer(game, h, this.dmg * 1.4, { kx: this.aim.x * 260, ky: this.aim.y * 260, source: this.name });
    }
    if (blocked || this.actionT > 1.15) {
      if (blocked) {
        game.shake(3, 0.2);
        game.fx.smoke(this.x + this.aim.x * 10, this.y - 6, 5, { alpha: 0.5 });
      }
      this.endAction(this.bdef.id === 'ratking' ? 0.9 : 1.3);
    }
  }

  screech(dt, game, p) {
    this.play('Attack', 10);
    if (this.actionT > 0.4 && !this.shots) {
      this.shots = 1;
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 4, r: 10, maxR: 90, speed: 140, dmg: this.dmg * 0.8, color: '#ffe27a', owner: this.name });
      DG.Sfx.play('boss');
    }
    if (this.actionT > 0.8) this.endAction(1.2);
  }

  summon(dt, game) {
    this.play('Attack', 8);
    if (this.actionT > 0.6 && !this.shots) {
      this.shots = 1;
      const types = this.bdef.id === 'ratking' ? ['rat', 'rat', 'rat'] : this.bdef.id === 'warlord' ? ['goblin', 'goblin'] : ['shaman', 'orc'];
      for (const t of types) game.spawnMinion(t, this.x + DG.rand.range(-30, 30), this.y + DG.rand.range(-20, 20));
      game.fx.text(this.x, this.y - 44, 'Venham, lacaios!', '#ffb0b0', { life: 1.2 });
      this.summonCd = this.bdef.id === 'ratking' ? 8 : 11;
    }
    if (this.actionT > 1) this.endAction(1);
  }

  slam(dt, game, p) {
    this.play('Attack', 6);
    if (this.actionT < 0.7) {
      this.animT = Math.min(0.49, this.actionT * 0.7);
      if (Math.floor(this.actionT * 14) % 2) this.flash = 0.05;
      this.telegraph = { type: 'circle', r: 26 };
      return;
    }
    this.telegraph = null;
    if (!this.shots) {
      this.shots = 1;
      game.shake(6, 0.4);
      DG.Sfx.play('break');
      game.fx.smoke(this.x, this.y, 10, { alpha: 0.6 });
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 8, maxR: 130, speed: 170, dmg: this.dmg * 1.1, color: '#d8b080', owner: this.name });
      if (this.phase >= 3) game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 8, maxR: 130, speed: 110, dmg: this.dmg, color: '#d8b080', owner: this.name, delay: 0.35 });
      this.hitAround(game, 30, this.dmg * 1.3, 0);
    }
    if (this.actionT > 1.1) this.endAction(1);
  }

  whirl(dt, game, p) {
    this.play('Attack', 16);
    const dirs = [[0, 1], [-1, 0], [0, -1], [1, 0]];
    const d = dirs[Math.floor(this.actionT * 12) % 4];
    this.setFacing(d[0], d[1]);
    const n = DG.norm(p.x - this.x, p.y - this.y);
    this.moveBy(game, n.x * this.speed * 1.2 * dt, n.y * this.speed * 1.2 * dt);
    this.whirlT = (this.whirlT || 0) - dt;
    if (this.whirlT <= 0) {
      this.whirlT = 0.3;
      DG.Sfx.play('swing');
      this.hitAround(game, this.radius + 18, this.dmg * 0.7, 180);
    }
    game.fx.smoke(this.x, this.y - 4, 1, { alpha: 0.25, minF: 1, maxF: 2 });
    if (this.actionT > 2.6) this.endAction(1.3);
  }

  fan(dt, game, p) {
    this.play('Attack', 8);
    this.setFacing(p.x - this.x, p.y - this.y);
    const waves = this.phase >= 3 ? 3 : 2;
    const t = 0.45 + this.shots * 0.45;
    if (this.shots < waves && this.actionT > t) {
      this.shots++;
      const a0 = Math.atan2(p.cy - this.cy, p.cx - this.cx);
      const n = this.phase >= 2 ? 7 : 5;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k - (n - 1) / 2) * 0.2;
        game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.8, { speed: 120 });
      }
      DG.Sfx.play('fire');
    }
    if (this.actionT > 0.5 + waves * 0.45) this.endAction(0.9);
  }

  ring(dt, game) {
    this.play('Attack', 8);
    const waves = this.phase >= 3 ? 2 : 1;
    if (this.shots < waves && this.actionT > 0.5 + this.shots * 0.5) {
      this.shots++;
      const n = 16;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + this.shots * 0.2;
        game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.75, { speed: 95 });
      }
      DG.Sfx.play('fire');
    }
    if (this.actionT > 1 + waves * 0.5) this.endAction(1);
  }

  spiral(dt, game) {
    this.play('Attack', 10);
    this.spiralT = (this.spiralT || 0) - dt;
    if (this.spiralT <= 0 && this.actionT > 0.3) {
      this.spiralT = this.phase >= 3 ? 0.09 : 0.13;
      const a = this.actionT * 4.2;
      for (const off of [0, Math.PI]) game.spawnEnemyFireball(this, { x: Math.cos(a + off), y: Math.sin(a + off) }, this.dmg * 0.6, { speed: 90 });
    }
    if (this.actionT > 3) this.endAction(1.2);
  }

  teleport(dt, game, p) {
    if (!this.shots) {
      this.shots = 1;
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.6, tint: '#9a6aff' });
      DG.Sfx.play('skill');
      const r = game.dun.rooms[this.room];
      for (let i = 0; i < 30; i++) {
        const x = (r.x + 1 + DG.rand.range(0, r.w - 2)) * 16, y = (r.y + 2 + DG.rand.range(0, r.h - 3)) * 16;
        if (DG.dist(x, y, p.x, p.y) > 80 && !this.blocked(game, x, y)) {
          this.x = x;
          this.y = y;
          break;
        }
      }
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.6, tint: '#9a6aff' });
    }
    this.play('Idle', 6);
    if (this.actionT > 0.5) this.endAction(0.3);
  }

  draw(ctx) {
    if (this.telegraph && !this.dead) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.actionT * 30);
      ctx.fillStyle = '#ff3030';
      ctx.strokeStyle = '#ff3030';
      if (this.telegraph.type === 'line') {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y - 4);
        ctx.lineTo(this.x + this.aim.x * this.telegraph.len, this.y - 4 + this.aim.y * this.telegraph.len);
        ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.beginPath();
        ctx.ellipse(this.x, this.y - 2, this.telegraph.r * 1.3, this.telegraph.r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (this.state === 'dormant') {
      // aura sinistra enquanto adormecido
      ctx.globalAlpha = 0.3 + 0.1 * Math.sin(this.stateT * 3);
      ctx.fillStyle = '#a02030';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 2, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    super.draw(ctx);
  }
};
