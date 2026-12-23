'use strict';
/* Regras de dano: crítico, defesa, bloqueio de escudo, roubo de vida, empurrão, números flutuantes. */
/** Níveis de dificuldade: multiplicam o dano que o herói leva e a vida dos monstros e dos chefes. */
DG.DIFFICULTY = {
  easy: { name: 'Fácil', desc: 'Monstros mais fracos. Para conhecer a masmorra.', dmg: 0.6, hp: 0.85, boss: 0.7, color: '#7dff7d' },
  normal: { name: 'Normal', desc: 'O desafio cresce a cada sala.', dmg: 1, hp: 1, boss: 1, color: '#ffe14a' },
  hard: { name: 'Difícil', desc: 'Monstros mais fortes e resistentes. Para veteranos.', dmg: 1.4, hp: 1.25, boss: 1.35, color: '#ff7070' },
};
DG.DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];

DG.Combat = {
  // a defesa do herói rende cada vez menos e nunca chega a cortar mais que 65% do dano
  DEF_MAX: 0.65,
  DEF_HALF: 14, // com esta defesa, metade do máximo
  /** Parte do dano que a defesa do herói corta (0 a DEF_MAX). */
  guard(def) {
    const d = Math.max(0, def);
    return (this.DEF_MAX * d) / (d + this.DEF_HALF);
  },
  /** Quanto o dano dos monstros e das armadilhas cresce com a profundidade (1 a 9). */
  threat(depth) {
    return 1 + 0.8 * (depth - 1) + 0.08 * (depth - 1) * (depth - 1);
  },
  /** Quanto a vida dos monstros comuns cresce com a profundidade. */
  toughness(depth) {
    return 1 + 0.45 * (depth - 1) + 0.04 * (depth - 1) * (depth - 1);
  },
  reduce(dmg, def) {
    return dmg * (60 / (60 + Math.max(0, def) * 3));
  },

  hitEnemy(game, e, base, opts = {}) {
    if (!e || e.dead || e.invuln > 0) return 0;
    if (e.boss && e.state === 'dormant') return 0; // chefe adormecido é intocável
    const p = opts.by || game.player; // herói que acertou
    let dmg = base * DG.rand.range(0.88, 1.12);
    let crit = false;
    if (!opts.trap && DG.rand.next() * 100 < p.crit) {
      crit = true;
      dmg *= 1.75;
    }
    dmg = Math.max(1, Math.round(this.reduce(dmg, e.def)));
    if (!opts.trap) e.lastBy = p;
    e.takeHit(game, dmg, opts.kx || 0, opts.ky || 0);
    if (!opts.trap) p.stats.damage += dmg;
    if (!opts.trap && p.lifesteal > 0 && p.alive) {
      const heal = (dmg * p.lifesteal) / 100;
      p.hp = Math.min(p.maxHp, p.hp + heal);
    }
    game.fx.text(e.x, e.y - 18 * e.scale, crit ? dmg + '!' : '' + dmg, crit ? '#ffe14a' : opts.fire ? '#ffb347' : '#ffffff', { big: crit });
    game.fx.burst(e.cx, e.cy, crit ? 8 : 4, e.bloodColor || ['#c0303a', '#8a1c24'], { speed: 60 });
    DG.Sfx.play(crit ? 'crit' : 'hit');
    if (crit) game.shake(1.5, 0.1);
    if (!opts.trap) game.setTarget(e);
    return dmg;
  },

  hitPlayer(game, p, base, opts = {}) {
    if (!p.alive || p.invuln > 0 || game.godMode) return 0;
    let dmg = base * game.diff.dmg * DG.rand.range(0.9, 1.1);
    let blocked = false;
    if (p.block > 0 && DG.rand.next() * 100 < p.block) {
      dmg *= 0.4;
      blocked = true;
    }
    dmg = Math.max(1, Math.round(dmg * (1 - this.guard(p.def))));
    p.hp -= dmg;
    p.flash = 0.18;
    p.invuln = 0.55;
    p.kx += opts.kx || 0;
    p.ky += opts.ky || 0;
    game.fx.text(p.x, p.y - 24, blocked ? 'Bloqueio ' + dmg : '-' + dmg, blocked ? '#b8c4d8' : '#ff4f4f');
    game.fx.burst(p.cx, p.cy, 6, ['#c0303a', '#8a1c24'], { speed: 50 });
    game.shake(2.5, 0.18);
    game.flashScreen('#a00010', 0.12);
    DG.Sfx.play('hurt');
    if (opts.effect && !blocked) p.afflict(game, opts.effect, dmg);
    if (p.state === 'normal') {
      p.state = 'hurt';
      p.stateT = 0;
    }
    if (p.hp <= 0) {
      p.hp = 0;
      p.state = 'dead';
      p.stateT = 0;
      p.deathHandled = false;
      p.reviveT = 0;
      p.queued = null;
      p.interactTarget = null;
      p.stats.deaths++;
      game.lastKiller = opts.source || 'masmorra';
      DG.Sfx.play('death');
      game.fx.blood(p.x, p.y, p.dir, false);
    }
    return dmg;
  },
};
