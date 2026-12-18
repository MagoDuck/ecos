'use strict';
/* As três classes jogáveis correspondem aos três personagens do pacote (1 Characters/1, 2 e 3). */
DG.CLASSES = {
  knight: {
    id: 'knight',
    name: 'Cavaleiro',
    sprite: DG.PATH.heroes.knight,
    desc: 'Combate corpo a corpo com espada. Muita vida e defesa.',
    base: { hp: 120, mp: 40, atk: 9, def: 5, crit: 5, speed: 62, mregen: 1.6 },
    grow: { hp: 15, mp: 4, atk: 2.2, def: 1.2 },
    attack: { type: 'melee', cd: 0.4, dur: 0.32, range: 24, arc: 1.2, mult: 1.0 },
    skills: [
      { id: 'spin', name: 'Golpe Giratório', desc: 'Atinge todos os inimigos ao redor.', mana: 14, cd: 3, icon: DG.ICON.gear },
      { id: 'charge', name: 'Investida', desc: 'Avança atravessando inimigos.', mana: 18, cd: 5, icon: DG.ICON.right },
    ],
    color: '#c9d4e8',
  },
  archer: {
    id: 'archer',
    name: 'Arqueira',
    sprite: DG.PATH.heroes.archer,
    desc: 'Ataques à distância com arco. Rápida e precisa.',
    base: { hp: 85, mp: 55, atk: 8, def: 2, crit: 12, speed: 68, mregen: 2.2 },
    grow: { hp: 10, mp: 5, atk: 2.0, def: 0.7 },
    attack: { type: 'arrow', cd: 0.42, dur: 0.3, speed: 240, mult: 1.0 },
    skills: [
      { id: 'volley', name: 'Rajada', desc: 'Dispara cinco flechas em leque.', mana: 14, cd: 2.5, icon: DG.ICON.up },
      { id: 'pierce', name: 'Flecha Perfurante', desc: 'Flecha poderosa que atravessa tudo.', mana: 20, cd: 4, icon: DG.ICON.bolt },
    ],
    color: '#7fd06a',
  },
  mage: {
    id: 'mage',
    name: 'Maga',
    sprite: DG.PATH.heroes.mage,
    desc: 'Bolas de fogo explosivas. Muita mana, pouca defesa.',
    base: { hp: 75, mp: 95, atk: 10, def: 1, crit: 7, speed: 60, mregen: 4 },
    grow: { hp: 9, mp: 9, atk: 2.4, def: 0.5 },
    attack: { type: 'fireball', cd: 0.5, dur: 0.32, speed: 170, mult: 1.0, aoe: 14 },
    skills: [
      { id: 'nova', name: 'Nova de Fogo', desc: 'Anel de chamas em todas as direções.', mana: 22, cd: 3.5, icon: DG.ICON.spark },
      { id: 'meteor', name: 'Meteoro', desc: 'Grande esfera que explode em área.', mana: 30, cd: 5, icon: DG.ICON.star },
    ],
    color: '#e27ac0',
  },
};
DG.CLASS_ORDER = ['knight', 'archer', 'mage'];

DG.xpForLevel = (lvl) => Math.round(18 * Math.pow(lvl, 1.55) + 10);
