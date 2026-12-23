'use strict';
/*
 * Núcleo do jogo: estados, ciclo principal, câmera, iluminação, criação de andares,
 * coleta de itens, eventos de combate, morte/renascimento, vitória e salvamento.
 */
DG.SAVE_KEY = 'ecos_da_masmorra_save_v2'; // v2: masmorra fixa de 3 andares (saves da v1 não servem)
DG.COOP_SAVE_KEY = 'ecos_da_masmorra_coop_v1'; // o cooperativo tem o seu próprio jogo salvo
DG.COOP = { enemyHp: 1.4, bossHp: 1.7, reviveTime: 2.5, reviveRange: 22, reviveHp: 0.5 };
DG.AUTOSAVE_EVERY = 15; // segundos (os andares são enormes: fechar a página não pode custar o andar inteiro)

DG.FOG_PAD = 4; // sobra da névoa em volta da tela, para o desfoque não clarear as bordas

DG.Game = class {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dark = document.createElement('canvas');
    this.dctx = this.dark.getContext('2d');
    // campo de visão: o que fica fora dele é escurecido (lembrança) ou preto (nunca visto)
    this.fog = document.createElement('canvas');
    this.fctx = this.fog.getContext('2d');
    this.vision = new DG.VisionGroup();
    this.players = []; // um herói, ou dois no cooperativo local
    this.tether = { x: 1e9, y: 1e9 };
    this.state = 'loading';
    this.loadProgress = 0;
    this.fx = new DG.Particles();
    this.lights = [];
    this.timedLights = [];
    this.hazards = [];
    this.messages = [];
    this.banner = null;
    this.time = 0;
    this.realTime = 0;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.flashT = 0;
    this.flashColor = '#fff';
    this.cam = { x: 0, y: 0 };
    this.enemies = [];
    this.objects = [];
    this.projectiles = [];
    this.solids = [];
    this.autoPickupItems = true;
    this.uiBlocksMouse = false;
    this.target = null;
    this.targetT = 0;
    this.boss = null;
    this.difficulty = 'normal';
    this.shop = []; // estoque do mercador: uma lista de itens por herói
    this.screens = new DG.Screens(this);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ------------------------------------------------------------------ heróis
  get diff() {
    return DG.DIFFICULTY[this.difficulty] || DG.DIFFICULTY.normal;
  }
  /** Quanto a vida de um monstro é multiplicada: dificuldade e número de heróis. */
  hpScale(boss) {
    return (boss ? this.diff.boss : this.diff.hp) * (this.coop ? (boss ? DG.COOP.bossHp : DG.COOP.enemyHp) : 1);
  }
  /** Jogador 1. No cooperativo, é ele quem guarda o que é dos dois: ouro, chaves e vidas. */
  get player() {
    return this.players[0] || null;
  }
  set player(p) {
    this.setPlayers(p ? [p] : []);
  }
  get coop() {
    return this.players.length > 1;
  }
  get anyAlive() {
    return this.players.some((p) => p.alive);
  }
  setPlayers(list) {
    const was = this.coop;
    this.players = list;
    list.forEach((p, i) => (p.index = i));
    this.assignControllers();
    if (was !== this.coop) this.resize();
  }
  assignControllers() {
    const c = DG.Input.controllers(this.players.length);
    this.players.forEach((p, i) => (p.ctl = c[i]));
  }
  /** Distância até o herói de pé mais próximo (ou até o mais próximo, se todos caíram). */
  heroDist(x, y) {
    let best = 1e9;
    const any = this.anyAlive;
    for (const p of this.players) if (p.alive || !any) best = Math.min(best, DG.dist(p.x, p.y, x, y));
    return best;
  }
  /** Ponto que a câmera segue: o herói, ou o meio do caminho entre os dois que estão de pé. */
  focus() {
    if (!this.coop) return this.player;
    const up = this.players.filter((p) => p.alive), L = up.length ? up : this.players;
    return { x: L.reduce((a, p) => a + p.x, 0) / L.length, y: L.reduce((a, p) => a + p.y, 0) / L.length };
  }
  /** Põe os heróis lado a lado em (x, y). */
  placePlayers(x, y) {
    this.solids = this.objects.filter((o) => o.solidBox && !o.removed);
    this.players.forEach((p, i) => {
      const free = (o) => !DG.Actor.prototype.blocked.call(p, this, x + o[0], y + o[1]) && this.dun.los(x, y - 4, x + o[0], y + o[1] - 4);
      const o = (i && [[14, 0], [-14, 0], [0, 14], [0, -14]].find(free)) || [0, 0];
      p.x = x + o[0];
      p.y = y + o[1];
    });
  }

  // ------------------------------------------------------------------ tela
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const W = Math.floor(window.innerWidth * dpr), H = Math.floor(window.innerHeight * dpr);
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.style.width = W / dpr + 'px';
    this.canvas.style.height = H / dpr + 'px';
    this.S = Math.max(2, Math.floor(Math.min(W / 420, H / 240)));
    if (this.coop) this.S = Math.max(2, this.S - 1); // a dois, a tela mostra um pedaço maior da masmorra
    if (DG.Input.touchMode) this.S *= 2; // no celular o mundo (herói, monstros, mapa) aparece com o dobro do tamanho
    // interface: escala inteira que caiba ao menos 420x290 (os painéis maiores); no toque, a maior que couber
    // no toque a escala não precisa ser inteira (telas densas): interface ~1,5x maior, cabendo 400x250
    const fitU = Math.max(1, Math.floor(Math.min(W / 420, H / 290)));
    this.U = DG.Input.touchMode ? Math.max(1, Math.min(W / 400, H / 250)) : Math.min(fitU, Math.max(2, Math.round(this.S * 0.6)));
    this.viewW = Math.ceil(W / this.S);
    this.viewH = Math.ceil(H / this.S);
    this.tether = { x: this.viewW - 60, y: this.viewH - 100 }; // distância máxima entre os dois heróis
    this.dark.width = this.viewW + 2;
    this.dark.height = this.viewH + 2;
    this.fog.width = this.dark.width + DG.FOG_PAD * 2;
    this.fog.height = this.dark.height + DG.FOG_PAD * 2;
    DG.PX = this.S;
    this.uiW = W / this.U;
    this.uiH = H / this.U;
    this.ctx.imageSmoothingEnabled = false;
  }

  mouseUI() {
    return { x: DG.Input.mouse.x / this.U, y: DG.Input.mouse.y / this.U };
  }
  mouseWorld() {
    const c = this.camPix || this.cam;
    return { x: DG.Input.mouse.x / this.S + c.x, y: DG.Input.mouse.y / this.S + c.y };
  }
  worldToUI(x, y) {
    const c = this.camPix || this.cam;
    return { x: ((x - c.x) * this.S) / this.U, y: ((y - c.y) * this.S) / this.U };
  }

  // ------------------------------------------------------------------ partidas
  saveKey(coop = this.coop) {
    return coop ? DG.COOP_SAVE_KEY : DG.SAVE_KEY;
  }
  hasSave(coop = false) {
    try {
      return !!localStorage.getItem(this.saveKey(coop));
    } catch (e) {
      return false;
    }
  }
  save() {
    // cair sem vidas acaba com a jornada, mesmo que se saia antes da tela de morte
    if (!this.anyAlive && this.player.lives <= 0) return this.clearSave();
    try {
      const s = { difficulty: this.difficulty, dead: !this.anyAlive, player: this.player.serialize(), floor: this.floor, floorState: this.serializeFloor() };
      if (this.coop) {
        s.player2 = this.players[1].serialize();
        s.down = this.players.map((p) => !p.alive);
      }
      localStorage.setItem(this.saveKey(), JSON.stringify(s));
    } catch (e) { /* armazenamento indisponível */ }
  }
  clearSave() {
    try {
      localStorage.removeItem(this.saveKey());
    } catch (e) { /* ignore */ }
  }

  /** clsId2: classe do segundo jogador (cooperativo). */
  newRun(clsId, clsId2 = null) {
    this.setPlayers([clsId, clsId2].filter(Boolean).map((c) => new DG.Player(c)));
    this.goToFloor(1);
  }
  continueRun(coop = false) {
    try {
      const s = JSON.parse(localStorage.getItem(this.saveKey(coop)));
      if (s.dead && s.player.lives <= 0) {
        localStorage.removeItem(this.saveKey(coop));
        return this.screens.open('title');
      }
      this.difficulty = DG.DIFFICULTY[s.difficulty] ? s.difficulty : 'normal'; // saves antigos não têm dificuldade
      this.setPlayers([s.player, s.player2].filter(Boolean).map((d) => new DG.Player(d.clsId, d)));
      this.goToFloor(s.floor, s.floorState, s.down);
      if (s.dead) {
        // a página foi fechada na tela de morte: a vida é gasta do mesmo jeito
        this.respawn();
        this.state = 'transition';
      }
    } catch (e) {
      console.error(e);
      try {
        localStorage.removeItem(this.saveKey(coop));
      } catch (e2) { /* ignore */ }
      this.dun = null;
      this.player = null;
      this.screens.open('title');
    }
  }

  goToFloor(n, floorState = null, down = null) {
    this.floor = n;
    this.loadFloor(n);
    this.newFloor = !floorState;
    if (floorState) {
      try {
        this.applyFloor(floorState);
      } catch (e) {
        console.error('Estado do andar inválido; recomeçando o andar.', e);
        this.loadFloor(n);
      }
      // quem estava caído continua caído (sair e voltar não pode levantar ninguém)
      if (down && down.includes(false)) this.players.forEach((p, i) => { if (down[i]) this.knockDown(p); });
    }
    this.state = 'transition';
    this.transT = 0;
    this.save();
  }

  loadFloor(n) {
    this.dun = new DG.Dungeon(DG.Generator.build(n));
    const spawns = DG.Populate.run(this.dun, n, new DG.RNG(this.dun.seed));
    this.fx.clear();
    this.enemies = [];
    this.objects = [];
    this.projectiles = [];
    this.hazards = [];
    this.timedLights = [];
    this.target = null;
    this.boss = null;
    this.trapdoor = null;
    this.bossDefeated = false;
    this.bossDoorPending = false;
    this.victoryT = null;
    this.messages = [];
    this.banner = null;
    this.interactTarget = null;
    this.vision = new DG.VisionGroup();
    this.autosaveT = DG.AUTOSAVE_EVERY;
    this.buildObjects(spawns.objects);
    for (const d of this.dun.doors) this.objects.push(new DG.Obj.Door(d, this));
    for (const e of spawns.enemies) this.enemies.push(new DG.Enemy(e.type, e.x, e.y, e.depth, e.elite));
    const b = new DG.Boss(n, spawns.boss.x, spawns.boss.y, spawns.boss.room);
    b.spawn = { x: b.x, y: b.y };
    this.enemies.push(b);
    this.bossEntity = b;
    for (const e of this.enemies) e.toughen(this.hpScale(e.boss));
    // identificadores estáveis (mesmo andar = mesma ordem) para salvar o estado do andar
    this.objects.forEach((o, i) => (o.sid = i));
    this.initialObjCount = this.objects.length;
    this.enemies.forEach((e, i) => (e.sid = i));
    this.enemyCount = this.enemies.length;
    this.startPos = spawns.start;
    const spot = DG.Populate.merchantSpot(this.dun, spawns.objects);
    this.merchant = spot && new DG.Obj.Merchant(spot.x, spot.y); // sem sid: não faz parte do estado salvo dos objetos
    if (this.merchant) this.objects.push(this.merchant);
    this.shop = DG.Shop.stock(n, this.players);
    this.placePlayers(spawns.start.x, spawns.start.y);
    for (const p of this.players) {
      if (!p.alive || p.hp <= 0) p.hp = Math.ceil(p.maxHp * DG.COOP.reviveHp); // quem desceu caído acorda no andar novo
      p.state = 'normal';
      p.kx = p.ky = 0;
      p.invuln = 1.5;
      p.cure();
      p.setFacing(0, 1);
    }
    this.dun.render();
    this.minimap = null;
    this.snapCamera();
    this.gloom = 0.04 + n * 0.04; // penumbra do que está à vista (um pouco maior a cada andar)
  }

  /** Profundidade (1 a 9) do lugar: dificuldade e qualidade do loot da sala; nos corredores, a média do andar. */
  depthAt(x, y) {
    const r = this.dun.roomAt(x, y);
    return r ? r.depth : this.floor * 3 - 1;
  }

  /**
   * Estado do andar atual para o salvamento: o que já foi aberto, quebrado, coletado ou derrotado.
   * Sem isso, "Salvar e sair" + "Continuar" refazia o andar com baús cheios (loot infinito).
   */
  serializeFloor() {
    if (!this.dun || !this.player) return null;
    const present = new Set();
    for (const o of this.objects) if (o.sid !== undefined && !o.removed) present.add(o.sid);
    const removed = [];
    for (let i = 0; i < this.initialObjCount; i++) if (!present.has(i)) removed.push(i);
    const opened = [], pulled = [], doors = [], unlocked = [], drops = [];
    for (const o of this.objects) {
      if (o.removed) continue;
      // destrancada é salva à parte: a porta do chefe pode estar fechada no meio da luta com a chave já gasta
      if (o instanceof DG.Obj.Door && !o.locked) unlocked.push(o.sid);
      if (o instanceof DG.Obj.Chest && o.opened && o.pending === undefined) opened.push(o.sid);
      else if (o instanceof DG.Obj.Chest && o.pending !== undefined) {
        // baú aberto há menos de 0,35 s: o loot ainda não caiu, então ele conta como fechado
        // (o mesmo vale para a alavanca, que só conta depois de abrir a passagem)
      } else if (o instanceof DG.Obj.Lever && o.done) pulled.push(o.sid);
      else if (o instanceof DG.Obj.Door && !o.locked && o.target === 5) doors.push(o.sid);
      else if (o instanceof DG.Obj.Pickup && o.sid === undefined) {
        drops.push({ type: o.type, amount: o.amount, id: o.id, item: o.item, x: Math.round(o.x), y: Math.round(o.y) });
      }
    }
    const alive = new Set();
    for (const e of this.enemies) if (!e.dead && e.sid !== undefined) alive.add(e.sid);
    const dead = [];
    for (let i = 0; i < this.enemyCount; i++) if (!alive.has(i)) dead.push(i);
    let explored = '';
    for (let i = 0; i < this.dun.explored.length; i++) explored += this.dun.explored[i] ? '1' : '0';
    const p = this.player;
    return {
      removed, opened, pulled, doors, unlocked, dead, drops, explored,
      secrets: this.dun.secrets.filter((s) => s.open).map((s) => s.id),
      keys: p.inv.keys,
      shop: this.shop,
      x: Math.round(p.x), y: Math.round(p.y),
      ...(this.coop ? { x2: Math.round(this.players[1].x), y2: Math.round(this.players[1].y) } : {}),
    };
  }

  applyFloor(fs) {
    const p = this.player;
    const removed = new Set(fs.removed || []);
    this.objects = this.objects.filter((o) => o.sid === undefined || !removed.has(o.sid));
    const bySid = new Map();
    for (const o of this.objects) if (o.sid !== undefined) bySid.set(o.sid, o);
    for (const sid of fs.opened || []) {
      const c = bySid.get(sid);
      if (c instanceof DG.Obj.Chest) { c.opened = true; c.t = 1; }
    }
    for (const sid of fs.pulled || []) {
      const l = bySid.get(sid);
      if (l instanceof DG.Obj.Lever) { l.pulled = true; l.done = true; l.t = 1; }
    }
    for (const sid of fs.unlocked || []) {
      const d = bySid.get(sid);
      if (d instanceof DG.Obj.Door) d.locked = false;
    }
    for (const sid of fs.doors || []) {
      const d = bySid.get(sid);
      if (d instanceof DG.Obj.Door) { d.locked = false; d.target = d.frame = 5; d.setBlocking(false); }
    }
    for (const id of fs.secrets || []) if (this.dun.secrets[id]) this.dun.openSecret(this.dun.secrets[id]);
    // saves antigos podiam guardar a alavanca puxada sem a passagem aberta
    for (const o of this.objects) if (o instanceof DG.Obj.Lever && o.done) this.dun.openSecret(this.dun.secrets[o.secret]);
    // inimigos derrotados não voltam
    const dead = new Set(fs.dead || []);
    const bossDead = this.bossEntity && dead.has(this.bossEntity.sid);
    this.enemies = this.enemies.filter((e) => !dead.has(e.sid));
    if (bossDead) {
      this.bossDefeated = true;
      for (const o of this.objects) if (o instanceof DG.Obj.Door && o.bossDoor) { o.bossLock = false; o.target = o.frame = 5; o.setBlocking(false); }
      if (this.floor >= DG.FINAL_FLOOR) this.victoryT = 1.5;
      else if (this.trapdoor) { this.trapdoor.hidden = false; this.trapdoor.open = true; this.trapdoor.t = 1; }
    }
    // itens que estavam no chão
    let maxId = DG.Items.nextId - 1;
    for (const d of fs.drops || []) {
      if (d.type === 'cons' && !DG.CONSUMABLES[d.id]) continue;
      if (d.type === 'item' && !d.item) continue;
      this.objects.push(new DG.Obj.Pickup({ ...d, delay: 0.5 }));
      if (d.item && d.item.id > maxId) maxId = d.item.id;
    }
    // o estoque do mercador não muda ao sair e voltar
    if (Array.isArray(fs.shop) && fs.shop.length === this.players.length && fs.shop.every((l) => Array.isArray(l) && l.length === DG.Shop.SLOTS.length)) {
      this.shop = fs.shop;
      for (const it of fs.shop.flat()) if (it && it.id > maxId) maxId = it.id;
    }
    DG.Items.nextId = maxId + 1;
    if (typeof fs.explored === 'string' && fs.explored.length === this.dun.explored.length) {
      for (let i = 0; i < fs.explored.length; i++) this.dun.explored[i] = fs.explored.charCodeAt(i) === 49 ? 1 : 0;
      for (const r of this.dun.rooms) if (this.dun.explored[this.dun.idx(r.x + 1, r.y + 1)]) r.seen = true;
    }
    p.inv.keys = fs.keys | 0;
    // volta à posição salva, se ela ainda for livre
    this.solids = this.objects.filter((o) => o.solidBox && !o.removed);
    const free = (h, x, y) => Number.isFinite(x) && Number.isFinite(y) && !DG.Actor.prototype.blocked.call(h, this, x, y);
    if (free(p, fs.x, fs.y)) {
      this.placePlayers(fs.x, fs.y);
      const q = this.players[1];
      if (q && free(q, fs.x2, fs.y2)) {
        q.x = fs.x2;
        q.y = fs.y2;
      }
      this.snapCamera();
    }
  }

  buildObjects(list) {
    const O = DG.Obj;
    for (const o of list) {
      let obj = null;
      switch (o.kind) {
        case 'decor': obj = new O.Decor(o); break;
        case 'crate': obj = new O.Crate(o); break;
        case 'chest': obj = new O.Chest(o); break;
        case 'spikes': obj = new O.Spikes(o, this); break;
        case 'fire': obj = new O.FireTrap(o, this); break;
        case 'arrowTrap': obj = new O.ArrowTrap(o, this); break;
        case 'torch': obj = new O.Torch(o); break;
        case 'brazier': obj = new O.Brazier(o); break;
        case 'lever': obj = new O.Lever(o); break;
        case 'trapdoor': obj = new O.Trapdoor(o); this.trapdoor = obj; break;
        case 'gold': obj = new O.Pickup({ type: 'gold', x: o.x, y: o.y, amount: o.amount, delay: 0 }); break;
        case 'key': obj = new O.Pickup({ type: 'key', x: o.x, y: o.y, delay: 0 }); break;
      }
      if (obj) this.objects.push(obj);
    }
  }

  // ------------------------------------------------------------------ eventos usados pelas entidades
  /** Tempo de vida de um tiro do herói: alcança tudo o que aparece na tela (quem o detém é a parede). */
  shotLife(speed) {
    return Math.hypot(this.viewW, this.viewH) / speed;
  }
  // os tiros do herói saem do centro do corpo (y - 8), o mesmo ponto usado para mirar
  spawnArrow(owner, dir, dmg, o = {}) {
    this.projectiles.push(new DG.Projectile({
      x: owner.x + dir.x * 6, y: owner.y - 2 + dir.y * 6, z: 6, vx: dir.x * (o.speed || 230), vy: dir.y * (o.speed || 230),
      dmg, owner: 'player', by: owner, kind: 'arrow', radius: o.big ? 4 : 3, pierce: o.pierce || 0, life: this.shotLife(o.speed || 230), big: !!o.big, knock: o.big ? 160 : 80,
    }));
  }
  spawnFireball(owner, dir, dmg, o = {}) {
    this.projectiles.push(new DG.Projectile({
      x: owner.x + dir.x * 6, y: owner.y - 2 + dir.y * 6, z: 6, vx: dir.x * (o.speed || 170), vy: dir.y * (o.speed || 170),
      dmg, owner: 'player', by: owner, kind: 'fireball', radius: o.meteor ? 6 : 3, aoe: o.aoe || 12, life: o.life || this.shotLife(o.speed || 170), scale: o.scale || 1, meteor: !!o.meteor, knock: 110,
    }));
  }
  spawnEnemyFireball(owner, dir, dmg, o = {}) {
    const s = owner.scale || 1;
    this.projectiles.push(new DG.Projectile({
      x: owner.x + dir.x * 6 * s, y: owner.y - 2 + dir.y * 4, z: 8 * s, vx: dir.x * (o.speed || 110), vy: dir.y * (o.speed || 110),
      dmg, owner: 'enemy', kind: 'efireball', radius: 3, aoe: 8, life: 3, scale: 1, ownerName: owner.name, bolt: o.bolt || null,
    }));
  }
  spawnMinion(type, x, y) {
    const e = new DG.Enemy(type, x, y, this.depthAt(x, y), false);
    const b = this.bossEntity;
    const inRoom = !b || this.dun.roomAt(x, y) === this.dun.rooms[b.room];
    if (!inRoom || e.blocked(this, x, y)) {
      e.x = this.bossEntity ? this.bossEntity.x : x;
      e.y = this.bossEntity ? this.bossEntity.y : y;
    }
    e.toughen(this.hpScale(false));
    e.minion = true;
    e.alerted = true;
    e.state = 'chase';
    e.xp = Math.round(e.xp * 0.5);
    this.enemies.push(e);
    this.fx.smoke(e.x, e.y - 6, 5, { alpha: 0.5, tint: '#c060ff' });
  }

  addLight(x, y, r, life = 0, color = 'o') {
    if (life > 0) this.timedLights.push({ x, y, r, life, life0: life, color });
    else this.lights.push({ x, y, r, color });
  }
  addHazard(h) {
    h.hit = new Set(); // heróis já atingidos
    h.delay = h.delay || 0;
    this.hazards.push(h);
  }
  shake(mag, t) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, t);
  }
  flashScreen(color, t) {
    this.flashColor = color;
    this.flashT = t;
    this.flashT0 = t;
  }
  message(text, color = '#f2ead8') {
    this.messages.push({ text, color, t: 0 });
    if (this.messages.length > 5) this.messages.shift();
  }
  setTarget(e) {
    if (e.boss) return;
    this.target = e;
    this.targetT = 4;
  }

  hitBreakables(x, y, r, dir, dmg) {
    for (const o of this.objects) {
      if (!o.breakable || o.removed) continue;
      if (DG.dist(x, y, o.x, o.y - 6) <= r + 6) o.damage(this, dmg);
    }
    this.damageSecretAt(x, y, dmg, r);
  }

  damageSecretAt(x, y, dmg, r = 6) {
    for (const s of this.dun.secrets) {
      if (s.open) continue;
      const c = s.cells.find((k) => Math.abs(k[0] * 16 + 8 - x) <= 8 + r && Math.abs(k[1] * 16 + 8 - y) <= 8 + r);
      if (!c) continue;
      const cx = c[0] * 16 + 8, cy = c[1] * 16 + 8;
      if (s.kind === 'illusion') return this.revealSecret(s);
      DG.Sfx.play('hit');
      if (s.kind === 'lever') {
        this.fx.text(cx, cy - 6, 'Soa oca...', '#c5ccdc', { life: 0.8 });
        return;
      }
      s.hp -= dmg;
      this.shake(1.5, 0.1);
      this.fx.burst(cx, cy, 6, ['#c5ccdc', '#8d96ad', '#5c6680'], { speed: 50 });
      if (s.hp <= 0) this.revealSecret(s);
      else this.fx.text(cx, cy - 6, 'Rachada...', '#c5ccdc', { life: 0.6 });
      return;
    }
  }

  /** Paredes ilusórias: soltam poeira quando o herói está por perto e somem quando ele encosta. */
  updateIllusions(dt) {
    for (const p of this.players) if (p.alive) this.updateIllusionsNear(p, dt);
  }
  updateIllusionsNear(p, dt) {
    const b = p.box();
    const touch = { x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 };
    for (const s of this.dun.secrets) {
      if (s.open || s.kind !== 'illusion') continue;
      for (const c of s.cells) {
        const x = c[0] * 16, y = c[1] * 16;
        if (DG.dist(x + 8, y + 8, p.x, p.y) > 110) continue;
        if (DG.rectsOverlap(touch, { x, y, w: 16, h: 16 })) {
          this.revealSecret(s);
          break;
        }
        if (DG.rand.chance(dt * 1.5)) this.fx.spawn({ x: x + DG.rand.range(1, 15), y: y + DG.rand.range(4, 14), z: 0, vx: 0, vy: 9, vz: 0, g: 0, life: 0.9, color: '#c5ccdc', size: 1 });
      }
    }
  }

  revealSecret(s) {
    if (!this.dun.openSecret(s)) return;
    for (const c of s.cells) {
      this.fx.smoke(c[0] * 16 + 8, c[1] * 16 + 8, 8, { alpha: 0.6, maxF: 3, minF: 0 });
      this.fx.burst(c[0] * 16 + 8, c[1] * 16 + 8, 14, ['#c5ccdc', '#8d96ad', '#5c6680'], { speed: 80 });
    }
    this.shake(3, 0.3);
    DG.Sfx.play('secret');
    this.player.stats.secrets++;
    const found = this.dun.secrets.filter((k) => k.open).length;
    this.message(`${s.kind === 'lever' ? 'Uma passagem secreta se abriu ao longe!' : 'Você descobriu uma passagem secreta!'} (${found}/${this.dun.secrets.length})`, '#ffe14a');
    // o túnel e as salas secretas ligadas a ele aparecem no mapa
    const mark = (x0, y0, x1, y1) => { for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) this.dun.explored[this.dun.idx(x, y)] = 1; };
    for (const c of s.path) mark(c[0], c[1], c[0], c[1]);
    for (const r of [this.dun.rooms[s.a], this.dun.rooms[s.b]]) if (r.secret) mark(r.x, r.y, r.x + r.w - 1, r.y + r.h - 1);
  }

  dropLoot(source, x, y, burst = false) {
    const depth = this.depthAt(x, y);
    let list = DG.Items.roll(source, depth, DG.rand.pick(this.players).clsId);
    // a dois, o que é especial rende um prêmio para a classe de cada um
    if (this.coop && source !== 'enemy' && source !== 'crate') {
      list = [];
      for (const p of this.players) list.push(...DG.Items.roll(source, depth, p.clsId).filter((l) => l.type !== 'gold' || p === this.player));
    }
    for (const l of list) {
      const a = DG.rand.range(0, Math.PI * 2), s = DG.rand.range(burst ? 30 : 15, burst ? 70 : 45);
      this.objects.push(new DG.Obj.Pickup({ ...l, x, y, z: 4, vz: DG.rand.range(60, 110), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 }));
    }
  }

  /** No cooperativo, a arma que só serve ao parceiro fica para ele. */
  belongsToPartner(item, p) {
    return this.coop && item.slot === 'weapon' && item.cls !== p.clsId && this.players.some((o) => o.clsId === item.cls);
  }
  canCollect(pk, p) {
    const inv = p.inv;
    if (pk.type === 'cons') return inv.belt[pk.id] < DG.BELT_MAX;
    if (pk.type === 'item') return inv.freeSlots() > 0 && !this.belongsToPartner(pk.item, p);
    return true;
  }

  collect(pk, manual, p) {
    if (pk.removed) return;
    const inv = p.inv, purse = this.player.inv; // ouro e chaves são da dupla
    switch (pk.type) {
      case 'gold':
        purse.gold += pk.amount;
        p.stats.gold += pk.amount;
        this.fx.text(pk.x, pk.y - 10, '+' + pk.amount + ' ouro', '#ffd23f', { life: 0.7 });
        DG.Sfx.play('coin');
        break;
      case 'key':
        purse.keys++;
        this.message('Você pegou a chave da masmorra!', '#ffe14a');
        DG.Sfx.play('pickup');
        break;
      case 'cons':
        if (!inv.addConsumable(pk.id)) {
          if (manual) this.message('Cinto cheio!', '#ff9a9a');
          return;
        }
        this.fx.text(pk.x, pk.y - 10, DG.CONSUMABLES[pk.id].name, DG.CONSUMABLES[pk.id].color, { life: 0.9 });
        DG.Sfx.play('pickup');
        break;
      case 'item':
        if (this.belongsToPartner(pk.item, p)) {
          if (manual) this.message('Esta arma é para ' + DG.CLASSES[pk.item.cls].name + '.', '#ff9a9a');
          return;
        }
        if (inv.addItem(pk.item) < 0) {
          if (manual) this.message('Mochila cheia! Abra o inventário (I) para desmanchar itens.', '#ff9a9a');
          return;
        }
        this.message(`${this.coop ? 'J' + (p.index + 1) + ' - ' : ''}${DG.RARITY[pk.item.rarity].name}: ${pk.item.name}`, DG.RARITY[pk.item.rarity].color);
        DG.Sfx.play('pickup');
        break;
    }
    pk.removed = true;
  }

  onEnemyKilled(e) {
    const p = e.lastBy || this.player;
    p.stats.kills++;
    for (const h of this.players) h.gainXp(e.xp, this); // a experiência vale para os dois
    this.fx.text(e.x, e.y - 26 * e.scale, '+' + e.xp + ' XP', '#9be37a', { life: 0.8 });
    this.fx.blood(e.x, e.y, e.dir, true);
    DG.Sfx.play('enemyDeath');
    if (this.target === e) this.targetT = Math.min(this.targetT, 1);
    if (e.boss) {
      p.stats.bosses++;
      this.bossDefeated = true;
      this.boss = null;
      this.dropLoot('boss', e.x, e.y - 8, true);
      this.shake(8, 1);
      this.flashScreen('#ffffff', 0.4);
      DG.Sfx.play('victory');
      this.banner = { title: e.name + ' derrotado!', sub: this.floor >= DG.FINAL_FLOOR ? 'O abismo foi purificado' : 'O caminho para baixo se abriu', t: 0, dur: 3.5 };
      for (const o of this.objects) if (o instanceof DG.Obj.Door && o.bossDoor) { o.bossLock = false; o.open(); }
      for (const m of this.enemies) if (m.minion && !m.dead) m.die(this);
      // o que ele deixou no ar não fere mais ninguém
      for (const pr of this.projectiles) if (pr.owner === 'enemy') pr.dead = true;
      this.hazards = [];
      if (this.floor >= DG.FINAL_FLOOR) {
        this.victoryT = 4;
      } else if (this.trapdoor) this.trapdoor.reveal(this);
      for (const h of this.players) {
        if (!h.alive && this.coop) this.revive(h);
        if (this.floor >= DG.FINAL_FLOOR) h.invuln = 5; // ninguém morre depois de vencer
        h.hp = h.maxHp;
        h.mp = h.maxMp;
      }
      return;
    }
    if (!e.minion) this.dropLoot(e.elite ? 'elite' : 'enemy', e.x, e.y - 6);
  }

  onBossAwake(b) {
    this.boss = b;
    this.banner = { title: b.name, sub: b.title, t: 0, dur: 2.5, boss: true };
    DG.Sfx.play('boss');
    this.shake(4, 0.6);
    this.bossDoorPending = true;
  }

  onLevelUp(p) {
    this.fx.text(p.x, p.y - 34, 'Nível ' + p.level + '!', '#ffe14a', { big: true, life: 1.6, vy: -16 });
    this.message(this.coop ? `Jogador ${p.index + 1} subiu para o nível ${p.level}!` : `Subiu para o nível ${p.level}! Vida e mana restauradas.`, '#ffe14a');
    this.fx.burst(p.x, p.y - 8, 30, ['#ffe14a', '#fff6b0', '#9be37a'], { speed: 70, vz: 120 });
    DG.Sfx.play('levelup');
  }

  /** Deixa o herói caído, sem a animação de queda (ao continuar um jogo salvo). */
  knockDown(p) {
    p.hp = 0;
    p.state = 'dead';
    p.stateT = 5;
    p.deathHandled = true;
    p.reviveT = 0;
  }
  /** Levanta um herói caído (cooperativo). */
  revive(p) {
    p.state = 'normal';
    p.stateT = 0;
    p.deathHandled = false;
    p.hp = Math.ceil(p.maxHp * DG.COOP.reviveHp);
    p.invuln = 2;
    p.reviveT = 0;
    p.queued = null;
    p.kx = p.ky = 0;
    p.cure();
    this.fx.text(p.x, p.y - 30, 'De pé!', '#7dff7d', { big: true, life: 1.2 });
    this.fx.burst(p.x, p.y - 8, 20, ['#7dff7d', '#d8ffd0', '#ffe14a'], { speed: 60, vz: 90 });
    DG.Sfx.play('levelup');
  }
  /** Um herói de pé, encostado no parceiro caído, segura "interagir" para levantá-lo. */
  updateRevive(dt) {
    if (!this.coop) return;
    for (const p of this.players) {
      if (p.alive) continue;
      p.reviver = this.players.find((o) => o.alive && DG.dist(o.x, o.y, p.x, p.y) < DG.COOP.reviveRange) || null;
      if (p.reviver && p.reviver.ctl.isDown('interact')) {
        p.reviveT += dt;
        if (DG.rand.chance(dt * 14)) this.fx.spawn({ x: p.x + DG.rand.range(-7, 7), y: p.y - 2, z: 0, vx: 0, vy: -16, vz: 0, g: 0, life: 0.6, color: '#7dff7d', size: 1 });
        if (p.reviveT >= DG.COOP.reviveTime) this.revive(p);
      } else p.reviveT = Math.max(0, p.reviveT - dt * 2);
    }
  }

  onPlayerDeath(p) {
    if (this.state === 'dead') return;
    if (this.anyAlive) {
      this.message(`Jogador ${p.index + 1} caiu! Encoste nele e segure o botão de interagir.`, '#ff9a9a');
      return;
    }
    if (this.player.lives > 0) this.save();
    else this.clearSave(); // sem vidas, a jornada acabou
    this.state = 'dead';
    this.screens.open('dead');
  }

  respawn() {
    const lead = this.player;
    lead.lives--;
    const lost = Math.floor(lead.inv.gold * 0.3);
    lead.inv.gold -= lost;
    this.placePlayers(this.startPos.x, this.startPos.y);
    for (const p of this.players) {
      p.state = 'normal';
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      p.invuln = 2.5;
      p.cure();
      p.queued = null;
      p.reviveT = 0;
      p.kx = p.ky = 0;
      p.deathHandled = false;
    }
    this.projectiles = [];
    this.hazards = [];
    // inimigos voltam a patrulhar; o chefe se recupera
    this.enemies = this.enemies.filter((e) => !e.minion);
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.alerted = false;
      e.state = e.boss ? 'dormant' : 'idle';
      if (e.boss) {
        e.hp = e.maxHp;
        e.phase = 1;
        e.action = null;
        e.telegraph = null;
        e.x = e.spawn.x;
        e.y = e.spawn.y;
      }
    }
    this.boss = null;
    this.bossDoorPending = false;
    for (const o of this.objects) if (o instanceof DG.Obj.Door && o.bossDoor) { o.bossLock = false; if (!o.locked) o.open(); }
    this.snapCamera();
    this.state = 'playing';
    this.save();
    const who = this.coop ? 'Vocês renasceram' : 'Você renasceu';
    this.message(lost > 0 ? `${who} e ${this.coop ? 'perderam' : 'perdeu'} ${lost} de ouro.` : who + '.', '#ff9a9a');
  }

  descend() {
    if (this.state !== 'playing') return;
    DG.Sfx.play('stairs');
    for (const p of this.players) p.recalc();
    this.goToFloor(this.floor + 1);
  }

  // ------------------------------------------------------------------ ciclo
  update(dt) {
    this.realTime += dt;
    const I = DG.Input;
    this.uiBlocksMouse = false;
    if (I.pollPads()) this.onPadsChanged();
    if (this.state === 'loading') return;
    if (this.state !== 'playing' && this.state !== 'dead') {
      // clarão e tremor também terminam com o jogo parado (antes ficavam presos na tela de pausa)
      if (this.flashT > 0) this.flashT -= dt;
      if (this.shakeT > 0) this.shakeT -= dt;
    }
    if (this.state === 'transition') {
      this.transT += dt;
      if (this.transT > 2.2 || (this.transT > 0.6 && (I.anyKeyPressed() || I.mouse.clicked))) {
        this.state = 'playing';
        this.banner = { title: 'Andar ' + this.floor, sub: DG.LAYOUTS[this.floor].name, t: 0, dur: 2.5 };
        if (this.newFloor && this.merchant) this.message('Há um mercador perto da sala do chefe. Veja no mapa' + (I.touchMode ? '.' : ' (M).'), '#5fe0d0');
        this.newFloor = false;
        I.endFrame();
      }
      return;
    }
    if (this.state !== 'playing') {
      this.screens.update(dt);
      if (this.state === 'title' && this.dun) this.updateTitleCamera(dt);
      if (this.state === 'dead') this.updateWorld(dt * 0.3, false);
      return;
    }
    // atalhos de interface (no toque, girar o aparelho para retrato pausa o jogo)
    if (I.isPressed('pause') || (I.touchMode && this.canvas.height > this.canvas.width)) { this.screens.open('pause'); return; }
    for (const p of this.players) if (p.ctl.isPressed('inventory')) { this.screens.openInventory(p); return; }
    if (I.isPressed('map')) { this.screens.open('map'); return; }
    // clique sobre a barra de habilidades não ataca
    const m = this.mouseUI();
    if (this.hudRects) for (const r of this.hudRects) if (DG.UI.inRect(m.x, m.y, r.x, r.y, r.w, r.h)) this.uiBlocksMouse = true;
    this.updateWorld(dt, true);
    this.autosaveT -= dt;
    if (this.autosaveT <= 0 && this.state === 'playing' && this.anyAlive) {
      this.autosaveT = DG.AUTOSAVE_EVERY;
      this.save();
    }
    if (this.victoryT !== undefined && this.victoryT !== null) {
      this.victoryT -= dt;
      if (this.victoryT <= 0) {
        this.victoryT = null;
        this.clearSave();
        this.screens.open('victory');
      }
    }
  }

  /** Um controle foi ligado ou desligado. */
  onPadsChanged() {
    const I = DG.Input, lost = this.players.some((p) => p.ctl.kind === 'pad' && !p.ctl.pad);
    I.coopChoice = 0;
    this.assignControllers();
    if (!this.coop) return;
    this.message(`J1: ${this.players[0].ctl.name}  -  J2: ${this.players[1].ctl.name}`, '#8fd0ff');
    if (lost && this.state === 'playing') this.screens.open('pause');
  }

  updateWorld(dt, active) {
    this.time += dt;
    this.lights.length = 0;
    this.solids.length = 0;
    for (const o of this.objects) if (o.solidBox && !o.removed) this.solids.push(o);

    if (active) this.dun.updateFlow(this.anyAlive ? this.players.filter((p) => p.alive) : this.players, dt);
    for (const p of this.players) p.update(dt, this);

    for (const e of this.enemies) {
      if (this.heroDist(e.x, e.y) > 420 && !e.alerted && !e.dead) continue; // inimigos distantes dormem
      e.update(dt, this);
    }
    this.separateEnemies();
    this.enemies = this.enemies.filter((e) => !e.remove);

    // tochas, braseiros e armadilhas fora da tela não precisam rodar (há centenas por andar)
    const far = Math.max(480, this.viewW);
    for (const o of this.objects) if (o.update && !(o.ambient && this.heroDist(o.x, o.y) > far)) o.update(dt, this);
    this.objects = this.objects.filter((o) => !o.removed);

    for (const pr of this.projectiles) pr.update(dt, this);
    this.projectiles = this.projectiles.filter((pr) => !pr.dead);

    for (const h of this.hazards) this.updateHazard(h, dt);
    this.hazards = this.hazards.filter((h) => !h.done);

    for (const l of this.timedLights) l.life -= dt;
    this.timedLights = this.timedLights.filter((l) => l.life > 0);

    this.fx.update(dt);
    if (active) {
      this.updateVision();
      for (const p of this.players) if (p.alive || !this.coop) this.dun.explore(p.x, p.y - 4, 1);
      this.updateIllusions(dt);
      this.updateRevive(dt);
      this.updateInteract();
      this.updateBossDoor();
    }
    for (const msg of this.messages) msg.t += dt;
    this.messages = this.messages.filter((msg) => msg.t < 5);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    if (this.targetT > 0) this.targetT -= dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.flashT > 0) this.flashT -= dt;
    this.followCamera(dt);
  }

  separateEnemies() {
    const E = this.enemies;
    for (let i = 0; i < E.length; i++) {
      const a = E[i];
      if (a.dead) continue;
      for (let j = i + 1; j < E.length; j++) {
        const b = E[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.radius + b.radius - 2;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          const nx = dx / d, ny = dy / d;
          const wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1;
          a.moveBy(this, -nx * push * wa, -ny * push * wa);
          b.moveBy(this, nx * push * wb, ny * push * wb);
        }
      }
    }
  }

  updateHazard(h, dt) {
    if (h.delay > 0) { h.delay -= dt; return; }
    if (h.type === 'ring') {
      h.r += h.speed * dt;
      // a onda é desenhada achatada (75% na vertical), não atravessa paredes e fere cada herói uma vez
      for (const p of this.players) {
        const d = Math.hypot(p.x - h.x, (p.y - 3 - h.y) / 0.75);
        if (h.hit.has(p) || !p.alive || Math.abs(d - h.r) >= 7 || !this.dun.los(h.x, h.y, p.x, p.y - 3)) continue;
        h.hit.add(p);
        const n = DG.norm(p.x - h.x, p.y - h.y);
        DG.Combat.hitPlayer(this, p, h.dmg, { kx: n.x * 180, ky: n.y * 180, source: h.owner });
      }
      if (DG.rand.chance(0.6)) {
        const a = DG.rand.range(0, Math.PI * 2);
        this.fx.smoke(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r * 0.75, 1, { alpha: 0.35, minF: 1, maxF: 2, life: 0.4 });
      }
      if (h.r >= h.maxR) h.done = true;
    }
  }

  updateBossDoor() {
    if (!this.bossDoorPending || !this.boss) return;
    // só fecha com o chefe e todos os heróis lá dentro: quem recuasse a tempo ficava trancado do lado de fora para sempre
    const room = this.dun.rooms[this.boss.room];
    if (this.players.some((p) => this.dun.roomAt(p.x, p.y - 3) !== room) || this.dun.roomAt(this.boss.x, this.boss.y - 3) !== room) return;
    for (const o of this.objects) {
      if (!(o instanceof DG.Obj.Door) || !o.bossDoor) continue;
      if (o.occupied(this)) return;
      o.bossLock = true;
      o.close();
      this.message('A porta se fechou atrás de você!', '#ff9a9a');
    }
    this.bossDoorPending = false;
  }

  updateInteract() {
    for (const p of this.players) {
      p.interactTarget = p.alive ? this.findInteract(p) : null;
      if (p.interactTarget && p.ctl.isPressed('interact')) p.interactTarget.interact(this, p);
      if (this.state !== 'playing') return; // desceu de andar
    }
    this.interactTarget = this.player.interactTarget;
  }
  findInteract(p) {
    if (this.players.some((o) => !o.alive && o.reviver === p)) return null; // primeiro o parceiro caído
    let best = null, bd = 1e9;
    for (const o of this.objects) {
      if (!o.interactRange || o.removed) continue;
      const r = o.interactRange();
      if (!r || !o.prompt) continue;
      const d = DG.dist(p.x, p.y - 4, o.x, o.y - 4);
      if (d < r && d < bd) { bd = d; best = o; }
    }
    return best;
  }

  snapCamera() {
    const p = this.focus();
    this.cam.x = p.x - this.viewW / 2;
    this.cam.y = p.y - 10 - this.viewH / 2;
    this.clampCamera();
    this.camOff = null;
  }

  /**
   * Câmera em pixels inteiros presa ao pixel do herói.
   * Antes, câmera (suavizada) e herói eram arredondados separadamente: a cada poucos quadros o mapa
   * andava 1 pixel a mais ou a menos que o herói, e a tela "tremia". Agora a distância herói-câmera
   * é arredondada (com histerese) e a câmera anda exatamente junto com o pixel do herói.
   */
  pixelCamera() {
    const p = this.focus(), S = this.S;
    if (!p || !this.dun || this.state === 'title') return { x: DG.snap(this.cam.x), y: DG.snap(this.cam.y) };
    // distância herói-câmera em pixels reais, com histerese
    const ox = (p.x - this.cam.x) * S, oy = (p.y - this.cam.y) * S;
    if (!this.camOff) this.camOff = { x: Math.round(ox), y: Math.round(oy) };
    if (Math.abs(ox - this.camOff.x) > 0.75) this.camOff.x = Math.round(ox);
    if (Math.abs(oy - this.camOff.y) > 0.75) this.camOff.y = Math.round(oy);
    const axis = (pos, cam, off, mapSize, view) => {
      if (mapSize <= view) return DG.snap((mapSize - view) / 2);
      const max = mapSize - view;
      // encostada na borda do mapa a câmera não rola: usa a posição real dela (antes a trava de
      // pixel continuava seguindo o herói e fazia o mapa ir e voltar 1 pixel)
      if (cam <= 0.001 || cam >= max - 0.001) return DG.snap(DG.clamp(cam, 0, max));
      return DG.clamp((Math.round(pos * S) - off) / S, 0, max);
    };
    const mw = this.dun.W * 16, mh = this.dun.H * 16;
    return { x: axis(p.x, this.cam.x, this.camOff.x, mw, this.viewW), y: axis(p.y, this.cam.y, this.camOff.y, mh, this.viewH) };
  }
  followCamera(dt) {
    const p = this.focus();
    if (!p) return;
    const m = this.boss ? 0.5 : 0;
    let tx = p.x - this.viewW / 2, ty = p.y - 10 - this.viewH / 2;
    if (this.boss && !this.coop) { tx = DG.lerp(tx, this.boss.x - this.viewW / 2, 0.25 * m); ty = DG.lerp(ty, this.boss.y - this.viewH / 2, 0.25 * m); }
    const k = 1 - Math.pow(0.0008, dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
    this.clampCamera();
  }
  clampCamera() {
    const mw = this.dun.W * 16, mh = this.dun.H * 16;
    this.cam.x = mw <= this.viewW ? (mw - this.viewW) / 2 : DG.clamp(this.cam.x, 0, mw - this.viewW);
    this.cam.y = mh <= this.viewH ? (mh - this.viewH) / 2 : DG.clamp(this.cam.y, 0, mh - this.viewH);
  }

  /** Fundo da tela inicial: um dos andares, visto em panorâmica lenta. */
  setupTitleBackdrop() {
    const floor = (this.floor = DG.rand.int(1, DG.FINAL_FLOOR));
    this.dun = new DG.Dungeon(DG.Generator.build(floor));
    const spawns = DG.Populate.run(this.dun, floor, new DG.RNG(this.dun.seed));
    this.objects = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.timedLights = [];
    this.messages = [];
    this.fx.clear();
    this.boss = null;
    this.bossEntity = null;
    this.banner = null;
    this.target = null;
    this.victoryT = null;
    this.bossDoorPending = false;
    this.shakeT = this.flashT = 0;
    this.buildObjects(spawns.objects.filter((o) => o.kind !== 'arrowTrap'));
    for (const d of this.dun.doors) this.objects.push(new DG.Obj.Door(d, this));
    for (const e of spawns.enemies) this.enemies.push(new DG.Enemy(e.type, e.x, e.y, e.depth, e.elite));
    this.player = null;
    this.dun.render();
    this.dun.explored.fill(1);
    this.titleRoute = this.dun.rooms.filter((r) => !r.secret).map((r) => ({ x: (r.cx + 1) * 16, y: (r.cy + 1) * 16 }));
    this.titleIdx = 0;
    this.cam.x = this.titleRoute[0].x - this.viewW / 2;
    this.cam.y = this.titleRoute[0].y - this.viewH / 2;
    this.darkness = 0.7;
  }
  updateTitleCamera(dt) {
    this.time += dt;
    this.lights.length = 0;
    for (const o of this.objects) if (o.update && !(o instanceof DG.Obj.Pickup) && !(o instanceof DG.Obj.Door) && !(o instanceof DG.Obj.Spikes) && !(o instanceof DG.Obj.FireTrap) && !(o instanceof DG.Obj.Trapdoor)) o.update(dt, this);
    for (const e of this.enemies) { e.animT += dt; e.play('Idle', 5); }
    this.fx.update(dt);
    const t = this.titleRoute[this.titleIdx % this.titleRoute.length];
    const tx = t.x - this.viewW / 2, ty = t.y - this.viewH / 2;
    const d = DG.dist(this.cam.x, this.cam.y, tx, ty);
    if (d < 4) this.titleIdx++;
    else {
      const n = DG.norm(tx - this.cam.x, ty - this.cam.y);
      this.cam.x += n.x * 22 * dt;
      this.cam.y += n.y * 22 * dt;
    }
    this.lights.push({ x: this.cam.x + this.viewW / 2, y: this.cam.y + this.viewH / 2, r: 150, color: 'w' });
  }

  // ------------------------------------------------------------------ desenho
  render() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#07060b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.state === 'loading') {
      ctx.setTransform(this.U, 0, 0, this.U, 0, 0);
      this.screens.drawLoading(ctx);
      return;
    }
    if (this.dun && this.state !== 'transition' && this.state !== 'classSelect') this.renderWorld(ctx);
    ctx.setTransform(this.U, 0, 0, this.U, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (this.player && ['playing', 'pause', 'inventory', 'shop', 'map', 'dead'].includes(this.state)) DG.HUD.draw(ctx, this);
    if (this.flashT > 0) {
      ctx.globalAlpha = Math.max(0, this.flashT / this.flashT0) * 0.35;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.uiW, this.uiH);
      ctx.globalAlpha = 1;
    }
    this.screens.draw(ctx);
    DG.Touch.draw(ctx, this);
    DG.Touch.drawRotate(ctx, this);
  }

  /**
   * Desenha o mundo direto na tela, com escala inteira S: cada pixel da arte vira S×S pixels reais
   * (continua nítido), mas a câmera e o que se move andam de 1 em 1 pixel real. Antes o mundo era
   * desenhado numa tela pequena e ampliado, e só podia rolar em saltos de S pixels (em "escadinha"
   * na diagonal).
   */
  renderWorld(v) {
    const W = this.viewW, H = this.viewH, S = this.S;
    v.setTransform(1, 0, 0, 1, 0, 0);
    v.imageSmoothingEnabled = false;
    v.fillStyle = '#0b0912';
    v.fillRect(0, 0, this.canvas.width, this.canvas.height);
    let sx = 0, sy = 0;
    if (this.shakeT > 0) {
      sx = Math.round(DG.rand.range(-1, 1) * this.shakeMag);
      sy = Math.round(DG.rand.range(-1, 1) * this.shakeMag);
    } else this.shakeMag = 0;
    const pc = this.pixelCamera();
    this.camPix = pc;
    const cx = pc.x, cy = pc.y;
    const worldT = () => v.setTransform(S, 0, 0, S, Math.round((-cx + sx) * S), Math.round((-cy + sy) * S));
    worldT();
    // mapa (só a parte visível)
    const mc = this.dun.render();
    const x0 = Math.max(0, Math.floor(cx) - 2), y0 = Math.max(0, Math.floor(cy) - 2);
    const w = Math.min(mc.width - x0, W + 5), h = Math.min(mc.height - y0, H + 5);
    if (w > 0 && h > 0) v.drawImage(mc, x0, y0, w, h, x0, y0, w, h);

    const inView = (x, y, m = 48) => x > cx - m && x < cx + W + m && y > cy - m && y < cy + H + m;
    this.fx.drawDecals(v);
    const sorted = [];
    for (const o of this.objects) {
      if (!inView(o.x, o.y)) continue;
      if (o.layer === 'floor') o.draw(v, this);
    }
    for (const o of this.objects) if (o.layer === 'wall' && inView(o.x, o.y)) o.draw(v, this);
    for (const h of this.hazards) this.drawHazard(v, h);
    for (const o of this.objects) if (o.layer === 'sort' && inView(o.x, o.y)) sorted.push(o);
    const fov = this.fovActive();
    for (const e of this.enemies) if (inView(e.x, e.y) && (!fov || this.vision.seesActor(e))) sorted.push(e);
    sorted.push(...this.players);
    for (const p of this.projectiles) if (inView(p.x, p.y) && (!fov || this.vision.sees(p.x, p.y - (p.z || 0)))) sorted.push(p);
    sorted.sort((a, b) => (a.sortY ?? a.y) - (b.sortY ?? b.y));
    for (const s of sorted) s.draw(v, this);
    this.fx.draw(v);

    // iluminação
    this.renderLighting(cx - sx, cy - sy);
    v.setTransform(1, 0, 0, 1, 0, 0);
    v.imageSmoothingEnabled = true; // a escuridão é um degradê: suavizada não "pisca" ao rolar
    v.drawImage(this.dark, 0, 0, this.dark.width * S, this.dark.height * S);
    v.imageSmoothingEnabled = false;
    worldT();
    // sobreposições de mundo (acima da escuridão)
    for (const e of this.enemies) {
      if (e.dead || e.boss || !inView(e.x, e.y) || (fov && !this.vision.seesActor(e))) continue;
      if (e.hp < e.maxHp || e.elite || e === this.target) {
        const bw = e.elite ? 18 : 14, bx = DG.snap(e.x - bw / 2), by = DG.snap(e.y - 25 * e.scale);
        v.fillStyle = '#1a1424';
        v.fillRect(bx - 1, by - 1, bw + 2, 4);
        v.fillStyle = '#5a1a22';
        v.fillRect(bx, by, bw, 2);
        v.fillStyle = e.elite ? '#ff8a3a' : '#e8434b';
        v.fillRect(bx, by, Math.round(bw * (e.hp / e.maxHp)), 2);
      }
    }
    v.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawHazard(v, h) {
    if (h.delay > 0) return;
    v.globalAlpha = 0.65 * (1 - h.r / h.maxR) + 0.2;
    v.strokeStyle = h.color;
    v.lineWidth = 3;
    v.beginPath();
    v.ellipse(h.x, h.y, h.r, h.r * 0.75, 0, 0, Math.PI * 2);
    v.stroke();
    v.lineWidth = 1;
    v.globalAlpha = 1;
  }

  /**
   * Com o herói em jogo, tudo o que ele enxerga fica claro até onde a vista alcança (só uma penumbra leve e
   * uniforme, que as tochas desfazem); quem escurece o resto é a névoa. Sem herói (tela inicial), a masmorra
   * fica escura e só as luzes aparecem.
   */
  renderLighting(cx, cy) {
    const fov = this.fovActive();
    const d = this.dctx;
    const W = this.dark.width, H = this.dark.height;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.fillStyle = `rgba(6,4,14,${fov ? this.gloom : this.darkness})`;
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength = 1) => {
      const px = x - cx, py = y - cy;
      if (px < -r || py < -r || px > W + r || py > H + r) return;
      const g = d.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.6})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(px - r, py - r, r * 2, r * 2);
    };
    for (const l of this.lights) hole(l.x, l.y, l.r, 0.85);
    for (const l of this.timedLights) hole(l.x, l.y, l.r * (l.life / l.life0), 0.9);
    for (const p of this.projectiles) if (p.kind !== 'arrow') hole(p.x, p.y - p.z, 22 * p.scale, 0.7);
    if (this.boss) hole(this.boss.x, this.boss.y - 12, 60, 0.6);
    // brilho quente das fontes de luz
    d.globalCompositeOperation = 'source-over';
    for (const l of this.lights) {
      if (l.color === 'w') continue;
      const px = l.x - cx, py = l.y - cy, r = l.r * 0.45;
      if (px < -r || py < -r || px > W + r || py > H + r) continue;
      const g = d.createRadialGradient(px, py, 0, px, py, r);
      const c = l.color === 'b' ? '120,160,255' : l.color === 'g' ? '120,255,120' : '255,150,50';
      g.addColorStop(0, `rgba(${c},0.12)`);
      g.addColorStop(1, `rgba(${c},0)`);
      d.fillStyle = g;
      d.fillRect(px - r, py - r, r * 2, r * 2);
    }
    if (fov) this.renderFog(cx, cy);
  }

  /** Campo de visão ligado (há herói num andar e a visão já foi calculada)? */
  fovActive() {
    return !!(this.player && this.dun && this.state !== 'title' && this.vision.ready);
  }

  /** Calcula o que o herói enxerga, marca como explorado e anota quais inimigos estão à vista. */
  updateVision() {
    const dun = this.dun;
    const m = 24;
    const bx = this.cam.x - m, by = this.cam.y - m, bw = this.viewW + m * 2, bh = this.viewH + m * 2;
    const v = this.vision;
    const eyes = this.anyAlive ? this.players.filter((p) => p.alive) : this.players;
    v.list = eyes.map((p) => {
      const one = p.vision || (p.vision = new DG.Vision());
      const ey = dun.solidAt(p.x, p.y - 6) ? p.y - 1 : p.y - 6;
      one.compute(dun, p.x, ey, bx, by, bw, bh);
      return one;
    });
    const x0 = Math.max(0, Math.floor(bx / 16)), y0 = Math.max(0, Math.floor(by / 16));
    const x1 = Math.min(dun.W - 1, Math.floor((bx + bw) / 16)), y1 = Math.min(dun.H - 1, Math.floor((by + bh) / 16));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = dun.idx(x, y);
        if (!dun.explored[i] && !dun.isSolidCell(x, y) && v.sees(x * 16 + 8, y * 16 + 8)) dun.explored[i] = 1;
      }
    for (const { litWalls: w } of v.list) for (let k = 0; k < w.length; k += 2) dun.explored[dun.idx(w[k], w[k + 1])] = 1;
    for (const e of this.enemies) e.seen = !e.dead && v.seesActor(e);
  }

  /** Névoa: preto onde nunca foi visto, escuro onde já foi visto, livre no campo de visão. */
  renderFog(cx, cy) {
    const f = this.fctx, dun = this.dun;
    cx -= DG.FOG_PAD;
    cy -= DG.FOG_PAD;
    const W = this.fog.width, H = this.fog.height;
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, W, H);
    f.fillStyle = '#05040b';
    f.fillRect(0, 0, W, H);
    f.globalCompositeOperation = 'destination-out';
    f.fillStyle = 'rgba(0,0,0,0.24)'; // quanto aparece do que já foi visto, mas está fora da vista
    const x0 = Math.max(0, Math.floor(cx / 16)), y0 = Math.max(0, Math.floor(cy / 16));
    const x1 = Math.min(dun.W - 1, Math.floor((cx + W) / 16)), y1 = Math.min(dun.H - 1, Math.floor((cy + H) / 16));
    for (let y = y0; y <= y1; y++) {
      let run = -1;
      for (let x = x0; x <= x1 + 1; x++) {
        const ex = x <= x1 && dun.explored[dun.idx(x, y)];
        if (ex && run < 0) run = x;
        else if (!ex && run >= 0) {
          f.fillRect(run * 16 - cx, y * 16 - cy, (x - run) * 16, 16);
          run = -1;
        }
      }
    }
    f.fillStyle = '#000';
    this.vision.cut(f, cx, cy);
    const d = this.dctx;
    d.globalCompositeOperation = 'source-over';
    d.filter = 'blur(1px)'; // bordas da sombra levemente suaves
    d.drawImage(this.fog, -DG.FOG_PAD, -DG.FOG_PAD);
    d.filter = 'none';
    // o desfoque vaza 1 px por trás das paredes: não pode denunciar os túneis secretos
    d.fillStyle = '#05040b';
    for (const s of dun.secrets) {
      if (s.open) continue;
      for (const [x, y] of s.hide) if (!dun.explored[dun.idx(x, y)]) d.fillRect(x * 16 - cx - DG.FOG_PAD, y * 16 - cy - DG.FOG_PAD, 16, 16);
    }
  }
};
