'use strict';
/*
 * Inimigos comuns (3 Dungeon Enemies/1..4) com IA por estados:
 * ocioso (patrulha) → perseguição (linha de visão + campo de fluxo) → ataque (preparação, golpe, recuperação).
 * Comportamentos: skitter (rato, zigue-zague), melee (goblin), brute (orc, investida), caster (xamã, bolas de fogo à distância).
 */
DG.ENEMY_TYPES = {
  rat: { id: 'rat', name: 'Rato de Esgoto', sprite: DG.PATH.enemies.rat, hp: 13, dmg: 4, def: 0, speed: 60, range: 12, detect: 105, cd: 0.9, windup: 0.2, xp: 4, behavior: 'skitter', radius: 5, loot: 'enemy' },
  goblin: { id: 'goblin', name: 'Goblin Saqueador', sprite: DG.PATH.enemies.goblin, hp: 26, dmg: 7, def: 1, speed: 44, range: 15, detect: 115, cd: 1.1, windup: 0.32, xp: 8, behavior: 'melee', radius: 6, loot: 'enemy', bloodColor: ['#5aa02c', '#3d7a1c'] },
  orc: { id: 'orc', name: 'Orc Espadachim', sprite: DG.PATH.enemies.orc, hp: 48, dmg: 11, def: 3, speed: 38, range: 17, detect: 125, cd: 1.35, windup: 0.4, xp: 15, behavior: 'brute', radius: 7, loot: 'enemy', bloodColor: ['#5aa02c', '#3d7a1c'] },
  shaman: { id: 'shaman', name: 'Xamã Goblin', sprite: DG.PATH.enemies.shaman, hp: 30, dmg: 9, def: 1, speed: 36, range: 110, detect: 150, cd: 2.0, windup: 0.45, xp: 15, behavior: 'caster', radius: 6, loot: 'enemy', bloodColor: ['#5aa02c', '#3d7a1c'] },
};

/*
 * Variantes: usam os sprites de um inimigo base com outra cor, mas são monstros próprios (nome, atributos e truque).
 * O que não é dito aqui vem do inimigo base. from: profundidade (1 a 9) em que começam a aparecer.
 * Truques: effect (o golpe deixa lento ou envenena), blast (explode ao morrer), heavy (quase não é empurrado),
 * shots (tiros em leque), heals (cura os aliados por perto).
 */
DG.ENEMY_VARIANTS = {
  iceRat: { base: 'rat', from: 1, name: 'Rato Gélido', color: '#2f7dff', hp: 17, dmg: 4, speed: 56, xp: 6, effect: 'chill', bloodColor: ['#8fd0ff', '#3f8cff'] },
  plagueRat: { base: 'rat', from: 3, name: 'Rato da Peste', color: '#8fd400', hp: 15, dmg: 3, speed: 64, xp: 7, effect: 'poison', bloodColor: ['#b6ff5a', '#6a9a10'] },
  shadowGoblin: { base: 'goblin', from: 2, name: 'Goblin Sombrio', color: '#8a3dff', hp: 19, dmg: 9, def: 0, speed: 62, detect: 85, cd: 0.8, windup: 0.22, xp: 11, bloodColor: ['#a86aff', '#5a2aa0'] },
  bombGoblin: { base: 'goblin', from: 4, name: 'Goblin Explosivo', color: '#ff7a00', hp: 22, dmg: 6, speed: 50, xp: 11, blast: 12, bloodColor: ['#ffd23f', '#ff7a1c'] },
  stoneOrc: { base: 'orc', from: 5, name: 'Orc de Pedra', color: '#8b8f98', hp: 82, dmg: 13, def: 9, speed: 25, cd: 1.7, windup: 0.55, xp: 24, heavy: true, bloodColor: ['#c5ccdc', '#5c6680'] },
  goldOrc: { base: 'orc', from: 6, name: 'Orc Dourado', color: '#e8b400', hp: 42, dmg: 12, def: 1, speed: 54, cd: 0.9, windup: 0.28, xp: 21, bloodColor: ['#ffe14a', '#b07a10'] },
  stormShaman: { base: 'shaman', from: 5, name: 'Xamã da Tempestade', color: '#00a8ff', hp: 28, dmg: 7, cd: 2.4, windup: 0.55, xp: 20, shots: 3, bolt: 'blue', bloodColor: ['#8fd0ff', '#3f8cff'] },
  healerShaman: { base: 'shaman', from: 7, name: 'Xamã Curandeiro', color: '#ff5fb8', hp: 36, dmg: 6, cd: 2.6, xp: 22, heals: 0.25, bloodColor: ['#ffa0d8', '#c03a8a'] },
};
for (const id in DG.ENEMY_VARIANTS) {
  const v = DG.ENEMY_VARIANTS[id];
  DG.ENEMY_TYPES[id] = { ...DG.ENEMY_TYPES[v.base], ...v, id };
}

DG.Enemy = class extends DG.Actor {
  /** depth: profundidade da sala (1 a 9), que define a força do inimigo. */
  constructor(type, x, y, depth, elite = false) {
    super(x, y);
    const d = (this.def0 = DG.ENEMY_TYPES[type]);
    this.type = type;
    this.depth = depth;
    const hpM = DG.Combat.toughness(depth), dmgM = DG.Combat.threat(depth);
    this.elite = elite;
    this.maxHp = Math.round(d.hp * hpM * (elite ? 2.3 : 1));
    this.hp = this.maxHp;
    this.dmg = d.dmg * dmgM * (elite ? 1.35 : 1);
    this.def = d.def + Math.floor(depth / 2) + (elite ? 2 : 0);
    this.speed = d.speed * (elite ? 1.1 : 1) * DG.rand.range(0.92, 1.08);
    this.xp = Math.round(d.xp * (1 + 0.2 * (depth - 1)) * (elite ? 2.5 : 1));
    this.name = (elite ? 'Elite: ' : '') + d.name;
    this.level = depth + (elite ? 2 : 0);
    this.radius = d.radius;
    this.bloodColor = d.bloodColor;
    this.state = 'idle';
    this.stateT = 0;
    this.home = { x, y };
    this.wander = null;
    this.wanderT = DG.rand.range(0.5, 2.5);
    this.attackCd = DG.rand.range(0.4, 1.2);
    this.specialCd = DG.rand.range(2, 4);
    this.losT = 0;
    this.hasLos = false;
    this.lostT = 0;
    this.invuln = 0;
    this.hurtT = 0;
    this.poiseT = 0; // depois de ter um golpe interrompido, por um tempo não é interrompido de novo
    this.stuckT = 0; // há quanto tempo tenta andar e não sai do lugar
    this.detourT = 0; // contornando um obstáculo
    this.detour = null;
    this.deathT = 0;
    this.remove = false;
    this.wobble = DG.rand.range(0, 10);
    this.recolor = d.color || null;
    // nas variantes o véu da elite é leve, para a cor delas continuar reconhecível
    if (elite) this.tint = d.color ? 'rgba(255,60,40,0.14)' : 'rgba(255,60,40,0.38)';
    this.dir = 'D';
  }

  get spriteBase() {
    return this.def0.sprite;
  }

  takeHit(game, dmg, kx, ky) {
    this.hp -= dmg;
    this.flash = 0.15;
    const resist = this.boss ? 0.15 : this.def0.heavy ? 0.25 : this.elite ? 0.6 : 1;
    this.kx += kx * resist;
    this.ky += ky * resist;
    if (!this.boss) {
      this.hurtT = 0.18;
      if (this.state === 'attack' && this.stateT < this.def0.windup * 0.8 && this.poiseT <= 0) {
        this.state = 'chase'; // o golpe do herói interrompe a preparação
        this.poiseT = 1.6;
      }
    }
    if (!this.alerted) this.alert(game);
    if (this.hp <= 0) this.die(game);
  }

  alert(game) {
    this.alerted = true;
    if (this.state === 'idle') this.state = 'chase';
    for (const o of game.enemies) if (!o.dead && !o.alerted && o !== this && DG.dist(o.x, o.y, this.x, this.y) < 70) {
      o.alerted = true;
      if (o.state === 'idle') o.state = 'chase';
    }
  }

  die(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    this.deathT = 0;
    this.animT = 0;
    if (this.def0.blast) {
      const dmg = this.dmg * (this.def0.blast / this.def0.dmg);
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 4, r: 4, maxR: 46, speed: 95, dmg, color: '#ff9f1c', owner: this.name, delay: 0.3 });
      game.fx.burst(this.x, this.y - 6, 24, ['#ffd23f', '#ff9f1c', '#ff5a1f'], { speed: 90 });
      game.addLight(this.x, this.y - 6, 60, 0.5, 'o');
      DG.Sfx.play('fire');
    }
    game.onEnemyKilled(this);
  }

  update(dt, game) {
    this.animT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.dead) {
      this.deathT += dt;
      this.applyKnock(game, dt);
      if (this.deathT > 1.0) this.remove = true;
      return;
    }
    this.attackCd -= dt;
    this.specialCd -= dt;
    if (this.poiseT > 0) this.poiseT -= dt;
    this.losT -= dt;
    let p = this.prey;
    if (!game.players.includes(p)) p = game.player;
    if (this.losT <= 0 || (!p.alive && game.anyAlive)) {
      this.losT = 0.2 + DG.rand.range(0, 0.1);
      p = this.pickPrey(game, p);
    }
    this.prey = p;
    const dist = DG.dist(this.x, this.y, p.x, p.y);
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      this.play('Hurt', 10);
      this.applyKnock(game, dt);
      return;
    }
    this.applyKnock(game, dt);
    this.think(dt, game, p, dist);
  }

  /** Escolhe quem perseguir: o herói à vista mais próximo (no meio de um golpe, não troca de alvo). */
  pickPrey(game, cur) {
    const sees = (p) => DG.dist(this.x, this.y, p.x, p.y) < 260 && game.dun.los(this.cx, this.cy, p.cx, p.cy);
    const busy = this.action || (this.state !== 'idle' && this.state !== 'chase' && this.state !== 'fight' && this.state !== 'dormant');
    if (game.players.length < 2 || (busy && cur.alive)) {
      this.hasLos = sees(cur);
      return cur;
    }
    let best = null, score = 1e9, los = false;
    for (const p of game.players) {
      if (!p.alive) continue;
      const v = sees(p);
      const s = DG.dist(this.x, this.y, p.x, p.y) + (v ? 0 : 1000) - (p === cur ? 20 : 0);
      if (s < score) { best = p; score = s; los = v; }
    }
    this.hasLos = los;
    return best || cur;
  }

  /** Multiplica a vida (dificuldade escolhida e dois heróis em campo). */
  toughen(k) {
    this.maxHp = Math.round(this.maxHp * k);
    this.hp = this.maxHp;
  }

  think(dt, game, p, dist) {
    const d = this.def0;
    this.stateT += dt;
    if (!p.alive) {
      this.play('Idle', 6);
      return;
    }
    switch (this.state) {
      case 'idle': {
        if (dist < d.detect && this.hasLos) {
          this.alert(game);
          this.state = 'chase';
          game.fx.text(this.x, this.y - 22, '!', '#ffe14a', { life: 0.6 });
          break;
        }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = DG.rand.range(1.5, 3.5);
          this.wander = DG.rand.chance(0.6) ? { x: this.home.x + DG.rand.range(-24, 24), y: this.home.y + DG.rand.range(-20, 20) } : null;
        }
        if (this.wander && DG.dist(this.x, this.y, this.wander.x, this.wander.y) > 3) {
          const n = DG.norm(this.wander.x - this.x, this.wander.y - this.y);
          this.setFacing(n.x, n.y);
          if (this.moveBy(game, n.x * this.speed * 0.35 * dt, n.y * this.speed * 0.35 * dt)) this.wander = null;
          this.play('Walk', 7);
        } else this.play('Idle', 6);
        break;
      }

      case 'chase': {
        if (!this.hasLos) {
          this.lostT += dt;
          if (this.lostT > 7 && dist > 160) {
            this.state = 'idle';
            this.alerted = false;
            this.lostT = 0;
            this.home = { x: this.x, y: this.y };
            break;
          }
        } else this.lostT = 0;

        if (d.heals && this.specialCd <= 0) this.healAllies(game);

        let mv = null;
        if (d.behavior === 'caster' && this.hasLos) {
          if (dist < 60) mv = DG.norm(this.x - p.x, this.y - p.y); // recua
          else if (dist > 95) mv = DG.norm(p.x - this.x, p.y - this.y);
          else {
            const n = DG.norm(p.x - this.x, p.y - this.y);
            const side = Math.sin(this.wobble + this.stateT) > 0 ? 1 : -1;
            mv = { x: -n.y * side * 0.5, y: n.x * side * 0.5 };
          }
          if (this.attackCd <= 0 && dist < d.range + 30) return this.startAttack(p);
        } else {
          if (this.hasLos) mv = DG.norm(p.x - this.x, p.y - this.y);
          else mv = game.dun.flowDir(this.x, this.y - 3) || DG.norm(p.x - this.x, p.y - this.y);
          if (d.behavior === 'skitter') {
            const w = Math.sin(this.stateT * 9 + this.wobble) * 0.7;
            mv = DG.norm(mv.x - mv.y * w, mv.y + mv.x * w);
          }
          if (d.behavior === 'brute' && this.hasLos && this.specialCd <= 0 && dist > 34 && dist < 90) {
            this.state = 'windupCharge';
            this.stateT = 0;
            this.chargeDir = DG.norm(p.x - this.x, p.y - this.y);
            this.setFacing(this.chargeDir.x, this.chargeDir.y);
            break;
          }
          if (dist <= d.range + 6 && this.attackCd <= 0 && this.hasLos) return this.startAttack(p);
        }
        if (mv && (dist > d.range * 0.8 || d.behavior === 'caster')) {
          this.setFacing(this.hasLos ? p.x - this.x : mv.x, this.hasLos ? p.y - this.y : mv.y);
          if (d.behavior === 'caster' && this.hasLos) this.setFacing(p.x - this.x, p.y - this.y);
          this.walk(game, mv, this.speed, dt);
          this.play('Walk', 9);
        } else {
          this.setFacing(p.x - this.x, p.y - this.y);
          this.play('Idle', 6);
        }
        break;
      }

      case 'attack': {
        const prog = this.stateT / (d.windup + 0.25);
        this.play('Attack');
        this.animT = Math.min(0.999, prog) * (4 / this.fps);
        if (!this.struck && this.stateT >= d.windup) {
          this.struck = true;
          this.strike(game, p);
        }
        if (this.stateT >= d.windup + 0.25) {
          this.state = 'chase';
          this.stateT = 0;
          this.attackCd = d.cd * DG.rand.range(0.8, 1.2);
        }
        break;
      }

      case 'windupCharge': {
        this.play('Attack');
        this.animT = 0;
        if (Math.floor(this.stateT * 12) % 2) this.flash = 0.05;
        if (this.stateT > 0.45) {
          this.state = 'charge';
          this.stateT = 0;
          this.chargeHit = new Set();
        }
        break;
      }

      case 'charge': {
        this.play('Walk', 16);
        const blocked = this.moveBy(game, this.chargeDir.x * 150 * dt, this.chargeDir.y * 150 * dt);
        if (DG.rand.chance(0.5)) game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.3, minF: 1, maxF: 2, life: 0.4 });
        for (const h of game.players) {
          if (this.chargeHit.has(h) || DG.dist(this.cx, this.cy, h.cx, h.cy) >= this.radius + 8) continue;
          this.chargeHit.add(h);
          DG.Combat.hitPlayer(game, h, this.dmg * 1.3, { kx: this.chargeDir.x * 200, ky: this.chargeDir.y * 200, source: this.name });
        }
        if (this.stateT > 0.45 || blocked) {
          this.state = 'chase';
          this.stateT = 0;
          this.specialCd = DG.rand.range(3.5, 5.5);
          this.attackCd = 0.5;
        }
        break;
      }
    }
  }

  /** Anda na direção mv; se um móvel, pilar ou quina segurar, contorna em vez de ficar empurrando. */
  walk(game, mv, speed, dt) {
    if (this.detourT > 0) {
      this.detourT -= dt;
      mv = this.detour;
    }
    const x = this.x, y = this.y, want = Math.hypot(mv.x, mv.y) * speed * dt;
    this.moveBy(game, mv.x * speed * dt, mv.y * speed * dt);
    if (DG.dist(x, y, this.x, this.y) < want * 0.4) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT < 0.2) return;
    this.stuckT = 0;
    this.detourT = DG.clamp(22 / speed, 0.35, 0.9);
    const n = DG.norm(mv.x, mv.y), s = DG.rand.chance(0.5) ? 1 : -1;
    const sides = [{ x: -n.y * s, y: n.x * s }, { x: n.y * s, y: -n.x * s }];
    const flow = game.dun.flowDir(this.x, this.y - 3);
    if (flow && flow.x * n.x + flow.y * n.y < 0.9) sides.unshift(flow);
    this.detour = sides.find((d) => !this.blocked(game, this.x + d.x * 8, this.y + d.y * 8)) || sides[0];
  }

  /** Curandeiro: recupera parte da vida dos aliados feridos por perto (não de si mesmo nem do chefe). */
  healAllies(game) {
    let healed = false;
    for (const e of game.enemies) {
      if (e === this || e.dead || e.boss || e.hp >= e.maxHp || DG.dist(e.x, e.y, this.x, this.y) > 95) continue;
      const h = Math.min(e.maxHp - e.hp, Math.round(e.maxHp * this.def0.heals));
      e.hp += h;
      game.fx.text(e.x, e.y - 22, '+' + h, '#ff9ad8');
      game.fx.burst(e.cx, e.cy, 6, ['#ff9ad8', '#ffd0ee'], { speed: 30 });
      healed = true;
    }
    this.specialCd = healed ? 5 : 1;
  }

  startAttack(p) {
    this.state = 'attack';
    this.stateT = 0;
    this.struck = false;
    this.fps = 4 / (this.def0.windup + 0.25);
    this.setFacing(p.x - this.x, p.y - this.y);
  }

  strike(game, p) {
    const d = this.def0;
    if (d.behavior === 'caster') {
      const n = DG.norm(p.cx - this.cx, p.cy - this.cy);
      const shots = d.shots || 1, a0 = Math.atan2(n.y, n.x);
      for (let k = 0; k < shots; k++) {
        const a = a0 + (k - (shots - 1) / 2) * 0.28;
        game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg, { speed: 105 + this.depth * 4, bolt: d.bolt });
      }
      DG.Sfx.play('fire');
      return;
    }
    DG.Sfx.play('swing');
    const dist = DG.dist(this.cx, this.cy, p.cx, p.cy);
    if (dist <= d.range + 9 && p.alive && game.dun.los(this.cx, this.cy, p.cx, p.cy)) {
      const n = DG.norm(p.x - this.x, p.y - this.y);
      DG.Combat.hitPlayer(game, p, this.dmg, { kx: n.x * 120, ky: n.y * 120, source: this.name, effect: d.effect });
    }
  }

  draw(ctx) {
    if (this.dead) {
      const f = Math.min(7, Math.floor(this.deathT * 11));
      const a = this.deathT > 0.75 ? Math.max(0, 1 - (this.deathT - 0.75) * 4) : 1;
      this.drawSprite(ctx, this.spriteBase, { anim: 'Death', frame: f, alpha: a });
      return;
    }
    if (this.elite) {
      // aura no chão: distingue as elites, seja qual for a cor do monstro
      ctx.globalAlpha = 0.3 + 0.12 * Math.sin(this.wobble + this.animT * 4);
      ctx.fillStyle = '#ff3c28';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 1, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.state === 'windupCharge') {
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#ff4040';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - 4);
      ctx.lineTo(this.x + this.chargeDir.x * 70, this.y - 4 + this.chargeDir.y * 70);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    this.drawSprite(ctx, this.spriteBase);
  }
};
