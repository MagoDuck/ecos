'use strict';
/*
 * Planta da masmorra: 3 andares fixos, desenhados à mão (iguais em toda partida).
 *
 * Cada andar é uma malha de 7 colunas x 6 linhas; cada casa tem 21x18 tiles e a sala fica centrada nela.
 *
 * rooms:   nome: [coluna, linha, largura, altura, tipo, profundidade, { dx, dy, key }]
 *   - tipos comuns: start, combat, hall (salão com pilares), library, storage, barracks, treasure, trap,
 *     ante (antessala do chefe, sem inimigos) e boss
 *   - tipos secretos: vault (baú lendário), cache (baú simples e ouro), lair (tesouro guardado por elites)
 *   - profundidade (1 a 9): dificuldade dos inimigos e qualidade do loot daquela sala
 *   - dx/dy deslocam a sala dentro da casa; key: a chave da porta do chefe está aqui
 * halls:   [sala, sala, modo] — sem modo o corredor é o mais direto possível; '~' e '~~' fazem curva em Z;
 *   'h' / 'v' fazem um L (começando na horizontal / vertical)
 * secrets: [de, para, parede, sala da alavanca]
 *   - crack: parede rachada, quebra com ataques
 *   - illusion: parece uma parede comum, some ao ser tocada (solta um pouco de poeira)
 *   - lever: só abre com a alavanca que está na sala indicada
 *   Uma passagem entre uma sala secreta e outra sala comum funciona como atalho.
 */
DG.FINAL_FLOOR = 3;

DG.LAYOUTS = {
  // Prisão em espiral: começa no canto de baixo e sobe até o ninho do Rei Rato.
  1: {
    name: 'Celas Esquecidas',
    rooms: {
      inicio: [0, 5, 9, 8, 'start', 1],
      vigia: [1, 5, 10, 7, 'combat', 1],
      despensa: [2, 5, 9, 7, 'storage', 1, { dy: 1 }],
      solitaria: [3, 5, 9, 8, 'combat', 1],
      poco: [5, 5, 11, 8, 'combat', 2],
      espolio: [6, 5, 9, 8, 'treasure', 2],

      corredorOeste: [0, 4, 8, 9, 'combat', 1],
      blocoCelas: [2, 4, 15, 10, 'hall', 1],
      espetos: [4, 4, 11, 9, 'trap', 2],
      alojamento: [5, 4, 11, 8, 'barracks', 2],

      arquivo: [0, 3, 10, 8, 'library', 1],
      triagem: [1, 3, 9, 7, 'combat', 1, { dy: -1 }],
      refeitorio: [2, 3, 12, 8, 'combat', 2],
      patio: [3, 3, 15, 12, 'hall', 2],
      lavanderia: [4, 3, 10, 7, 'combat', 2],
      enfermaria: [6, 3, 10, 9, 'combat', 2],

      galeria: [1, 2, 9, 9, 'combat', 2],
      deposito: [3, 2, 11, 7, 'storage', 2],
      forja: [4, 2, 11, 9, 'combat', 3],
      antessala: [5.5, 2, 13, 8, 'ante', 3],

      ossario: [0, 1, 9, 8, 'combat', 2],
      tortura: [1, 1, 12, 9, 'trap', 2],
      calabouco: [2, 1, 11, 8, 'combat', 3],
      ninho: [5.5, 0.5, 21, 14, 'boss', 3],

      relicario: [0, 0, 9, 7, 'treasure', 2],
      ronda: [2, 0, 11, 8, 'combat', 3],
      carcereiro: [3, 0, 13, 9, 'barracks', 3, { key: true }],

      // secretas
      fuga: [1, 4, 6, 5, 'cache', 1],
      vaoEsquecido: [3, 4, 7, 6, 'cache', 2],
      adega: [4, 5, 6, 6, 'lair', 2],
      capela: [0, 2, 7, 6, 'vault', 2],
      tunelRatos: [2, 2, 7, 5, 'cache', 2],
      cofre: [5, 3, 6, 6, 'vault', 3],
      cripta: [1, 0, 6, 6, 'lair', 3],
      celaMurada: [3, 1, 7, 6, 'cache', 3],
      tesouroRei: [4, 1, 7, 6, 'vault', 3],
      contrabando: [4, 0, 6, 5, 'lair', 3],
    },
    halls: [
      ['inicio', 'vigia'], ['inicio', 'corredorOeste'], ['vigia', 'despensa', '~'], ['despensa', 'solitaria'],
      ['despensa', 'blocoCelas'], ['corredorOeste', 'arquivo'], ['arquivo', 'triagem', '~'], ['triagem', 'refeitorio'],
      ['refeitorio', 'blocoCelas'], ['refeitorio', 'patio'], ['patio', 'lavanderia', '~~'], ['lavanderia', 'espetos'],
      ['espetos', 'alojamento'], ['alojamento', 'poco'], ['poco', 'espolio'], ['alojamento', 'enfermaria', 'h'],
      ['patio', 'deposito'], ['deposito', 'forja', '~'], ['forja', 'lavanderia'], ['triagem', 'galeria'],
      ['galeria', 'tortura'], ['tortura', 'ossario'], ['ossario', 'relicario'], ['tortura', 'calabouco', '~~'],
      ['calabouco', 'ronda'], ['ronda', 'carcereiro'], ['forja', 'antessala'], ['enfermaria', 'antessala'],
      ['antessala', 'ninho'],
    ],
    secrets: [
      ['vigia', 'fuga', 'crack'],
      ['solitaria', 'vaoEsquecido', 'crack'], ['vaoEsquecido', 'patio', 'illusion'],
      ['poco', 'adega', 'illusion'],
      ['arquivo', 'capela', 'lever', 'refeitorio'],
      ['galeria', 'tunelRatos', 'illusion'], ['tunelRatos', 'deposito', 'crack'],
      ['lavanderia', 'cofre', 'crack'],
      ['relicario', 'cripta', 'illusion'],
      ['calabouco', 'celaMurada', 'lever', 'ronda'], ['celaMurada', 'tesouroRei', 'illusion'], ['tesouroRei', 'forja', 'crack'],
      ['carcereiro', 'contrabando', 'crack'],
    ],
  },

  // Fortaleza em anel: o salão de Grukk fica no centro do mapa e é preciso dar a volta inteira para entrar.
  2: {
    name: 'Fortaleza de Grukk',
    rooms: {
      inicio: [0, 0, 9, 8, 'start', 4],
      guarita: [1, 0, 11, 8, 'combat', 4],
      dormitorio: [2, 0, 12, 8, 'barracks', 4],
      mirante: [4, 0, 12, 8, 'combat', 4],
      cartografia: [5, 0, 11, 8, 'library', 5],
      torreLeste: [6, 0, 10, 9, 'combat', 5],

      fosso: [0, 1, 9, 9, 'combat', 4],
      salaoArmas: [2, 1, 15, 12, 'hall', 4],
      arsenal: [3, 1, 11, 7, 'storage', 4],
      pontes: [4, 1, 12, 9, 'combat', 5],
      sentinelas: [5, 1, 11, 8, 'combat', 5, { dy: 1 }],

      celeiro: [0, 2, 10, 8, 'storage', 4],
      canil: [1, 2, 11, 9, 'combat', 4],
      arenaOeste: [2, 2, 13, 10, 'combat', 5],
      arenaLeste: [4, 2, 13, 10, 'combat', 5],
      laminas: [5, 2, 11, 9, 'trap', 5],
      quartel: [6, 2, 11, 9, 'barracks', 5],

      moedor: [1, 3, 11, 9, 'trap', 5],
      fundicao: [5, 3, 13, 10, 'combat', 5],
      ameias: [6, 3, 9, 9, 'combat', 5],
      trono: [3, 2.5, 21, 14, 'boss', 6],

      esgoto: [0, 4, 10, 8, 'combat', 5],
      cisterna: [1, 4, 12, 9, 'combat', 5],
      conselho: [2, 4, 12, 8, 'library', 6],
      antessala: [3, 4, 13, 8, 'ante', 6],
      salaoGuerra: [4, 4, 15, 12, 'hall', 6],
      cozinha: [5, 4, 10, 8, 'combat', 6],
      tributos: [6, 4, 9, 8, 'treasure', 5],

      saque: [0, 5, 9, 8, 'treasure', 5],
      masmorra: [2, 5, 12, 8, 'combat', 6],
      paiol: [4, 5, 10, 8, 'storage', 6],
      forjaNegra: [5, 5, 12, 9, 'combat', 6],
      capitao: [6, 5, 11, 9, 'barracks', 6, { key: true }],

      // secretas
      passadico: [3, 0, 7, 5, 'cache', 4],
      tumulo: [1, 1, 7, 6, 'vault', 4],
      observatorio: [6, 1, 6, 6, 'lair', 5],
      poco: [0, 3, 6, 6, 'vault', 5],
      camaraMuda: [2, 3, 7, 6, 'cache', 5],
      alcova: [4, 3, 7, 6, 'lair', 5],
      catacumba: [1, 5, 7, 6, 'cache', 6],
      cofreGuerra: [3, 5, 7, 6, 'vault', 6],
    },
    halls: [
      ['inicio', 'guarita'], ['inicio', 'fosso'], ['guarita', 'dormitorio', '~'], ['dormitorio', 'salaoArmas'],
      ['fosso', 'celeiro'], ['celeiro', 'canil'], ['canil', 'arenaOeste', '~~'], ['salaoArmas', 'arenaOeste'],
      ['salaoArmas', 'arsenal'], ['arsenal', 'pontes'], ['pontes', 'mirante'], ['mirante', 'cartografia', '~'],
      ['cartografia', 'torreLeste'], ['cartografia', 'sentinelas'], ['sentinelas', 'pontes'], ['pontes', 'arenaLeste'],
      ['sentinelas', 'laminas'], ['laminas', 'quartel', '~'], ['quartel', 'ameias'], ['ameias', 'fundicao'],
      ['ameias', 'tributos'], ['fundicao', 'cozinha'], ['cozinha', 'salaoGuerra'], ['cozinha', 'forjaNegra'],
      ['forjaNegra', 'capitao', '~~'], ['salaoGuerra', 'antessala'], ['salaoGuerra', 'paiol'], ['antessala', 'conselho'],
      ['conselho', 'cisterna', '~'], ['conselho', 'masmorra'], ['cisterna', 'esgoto'], ['cisterna', 'moedor'],
      ['moedor', 'canil'], ['esgoto', 'saque'], ['antessala', 'trono'],
    ],
    secrets: [
      ['dormitorio', 'passadico', 'crack'], ['passadico', 'mirante', 'illusion'],
      ['fosso', 'tumulo', 'illusion'],
      ['torreLeste', 'observatorio', 'crack'], ['observatorio', 'quartel', 'illusion'],
      ['celeiro', 'poco', 'lever', 'moedor'],
      ['arenaOeste', 'camaraMuda', 'crack'], ['camaraMuda', 'conselho', 'illusion'],
      ['arenaLeste', 'alcova', 'illusion'], ['alcova', 'salaoGuerra', 'crack'],
      ['saque', 'catacumba', 'illusion'], ['catacumba', 'masmorra', 'crack'],
      ['masmorra', 'cofreGuerra', 'lever', 'paiol'],
    ],
  },

  // Templo: a porta de Vorh é vista logo no centro, mas a chave está no fim da ala leste.
  3: {
    name: 'Altar do Abismo',
    rooms: {
      inicio: [3, 5, 10, 8, 'start', 7],
      claustro: [2, 5, 11, 8, 'combat', 7],
      columbario: [1, 5, 11, 8, 'combat', 7],
      escriba: [0, 5, 10, 8, 'library', 7],
      ofertas: [5, 5, 9, 8, 'treasure', 8],
      ossadas: [6, 5, 11, 9, 'combat', 8],

      lamento: [0, 4, 10, 9, 'combat', 7],
      penitencia: [4, 4, 12, 9, 'combat', 8],
      provacao: [5, 4, 12, 10, 'trap', 8],
      profanos: [6, 4, 11, 9, 'combat', 8],

      expiacao: [0, 3, 11, 10, 'trap', 7],
      peregrinos: [1, 3, 13, 10, 'hall', 7],
      vigilia: [2, 3, 11, 8, 'combat', 8],
      nave: [3, 3, 15, 12, 'hall', 8],
      coroLeste: [4, 3, 11, 8, 'combat', 8],
      sacristia: [6, 3, 10, 8, 'storage', 8],

      acolitos: [1, 2, 12, 9, 'barracks', 7],
      antessala: [3, 2, 13, 8, 'ante', 9],
      vazio: [5, 2, 12, 9, 'combat', 9],
      grimorios: [6, 2, 11, 8, 'library', 9],

      cinzas: [0, 1, 10, 8, 'combat', 8],
      sussurros: [1, 1, 12, 9, 'combat', 8],
      agonia: [2, 1, 12, 9, 'trap', 8],
      santuario: [3, 0.5, 21, 14, 'boss', 9],
      eclipse: [4, 1, 12, 9, 'combat', 9],
      martirio: [5, 1, 12, 9, 'trap', 9],

      dizimo: [0, 0, 9, 8, 'treasure', 8],
      cera: [2, 0, 10, 7, 'storage', 8],
      templarios: [4, 0, 12, 8, 'barracks', 9],
      abissal: [5, 0, 12, 8, 'combat', 9],
      sumoSacerdote: [6, 0, 12, 9, 'barracks', 9, { key: true }],

      // secretas
      escadaria: [3, 4, 7, 6, 'cache', 7],
      sepulcro: [1, 4, 7, 6, 'lair', 7],
      relicario: [2, 4, 7, 6, 'vault', 8],
      confessionario: [4, 5, 6, 6, 'cache', 8],
      idolo: [0, 2, 7, 6, 'vault', 8],
      viaSacra: [2, 2, 7, 5, 'cache', 8],
      retorno: [4, 2, 7, 6, 'lair', 9],
      camaraSelada: [5, 3, 7, 6, 'vault', 9],
      abside: [6, 1, 7, 6, 'cache', 9],
      ossuario: [1, 0, 7, 5, 'lair', 8],
    },
    halls: [
      ['inicio', 'claustro'], ['claustro', 'columbario', '~'], ['columbario', 'escriba'], ['escriba', 'lamento'],
      ['lamento', 'expiacao'], ['expiacao', 'peregrinos'], ['peregrinos', 'vigilia', '~~'], ['vigilia', 'nave'],
      ['peregrinos', 'acolitos'], ['acolitos', 'sussurros'], ['sussurros', 'cinzas', '~'], ['cinzas', 'dizimo'],
      ['sussurros', 'agonia'], ['agonia', 'cera'], ['nave', 'coroLeste'], ['coroLeste', 'penitencia'],
      ['penitencia', 'provacao'], ['provacao', 'profanos'], ['profanos', 'ossadas'], ['ossadas', 'ofertas'],
      ['profanos', 'sacristia'], ['sacristia', 'grimorios'], ['grimorios', 'vazio', '~'], ['vazio', 'martirio'],
      ['martirio', 'eclipse'], ['eclipse', 'templarios'], ['templarios', 'abissal', '~~'], ['abissal', 'sumoSacerdote'],
      ['nave', 'antessala'], ['antessala', 'santuario'],
    ],
    secrets: [
      ['inicio', 'escadaria', 'crack'], ['escadaria', 'nave', 'illusion'],
      ['columbario', 'sepulcro', 'illusion'], ['sepulcro', 'peregrinos', 'crack'],
      ['claustro', 'relicario', 'lever', 'cinzas'],
      ['ofertas', 'confessionario', 'crack'], ['confessionario', 'penitencia', 'illusion'],
      ['acolitos', 'idolo', 'crack'],
      ['acolitos', 'viaSacra', 'illusion'], ['viaSacra', 'antessala', 'crack'],
      ['antessala', 'retorno', 'illusion'], ['retorno', 'vazio', 'crack'],
      ['sacristia', 'camaraSelada', 'lever', 'ossadas'],
      ['sumoSacerdote', 'abside', 'crack'], ['abside', 'grimorios', 'illusion'],
      ['dizimo', 'ossuario', 'illusion'], ['ossuario', 'cera', 'crack'],
    ],
  },
};
