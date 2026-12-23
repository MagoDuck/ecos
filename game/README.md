# Ecos da Masmorra

Dungeon crawler top-down 2D em HTML5/JavaScript (Canvas 2D, sem dependências), feito
inteiramente com os sprites do pacote Craftpix que está nas pastas ao lado desta.

## Como jogar

**Opção 1 — direto no navegador:** abra `game/index.html` (duplo clique).

**Opção 2 — servidor local (recomendado):**

```powershell
node game/tools/server.js
```

e acesse http://localhost:8080/game/ . O jogo lê as imagens diretamente das pastas
originais do pacote (`1 Characters`, `2 Dungeon Tileset`, `3 Dungeon Enemies`, `4 GUI`),
então a pasta `game/` precisa ficar ao lado delas.

## Controles

| Ação | Teclado | Mouse | Toque (celular/tablet) |
|---|---|---|---|
| Mover | WASD / setas | — | joystick: encoste o polegar no lado esquerdo da tela e arraste |
| Ataque básico | J | botão esquerdo (mira no cursor) | botão grande à direita (segure para atacar sem parar) |
| Habilidade 1 / 2 | K ou Q / L ou R | botão direito (habilidade 1) | os dois botões ao lado do ataque |
| Esquiva | Espaço / Shift | — | botão da bota |
| Interagir (baú, porta, alavanca, alçapão) | E / F | — | botão ✓, aparece perto de algo usável |
| Poções e itens do cinto | 1 2 3 4 | clique no cinto | toque no cinto |
| Inventário | I / Tab | clique duplo ou botão direito equipa | botão do baú; toque no item e use Equipar/Desmanchar |
| Mapa | M | — | botão do mapa |
| Pausa | Esc / P | — | botão de pausa |
| Tela cheia | F11 | — | botão de tela cheia |

Um controle de videogame (USB ou Bluetooth) também funciona: alavanca esquerda move, a direita mira, X ou RT ataca,
Y e B usam as habilidades, A esquiva, RB interage, o direcional usa o cinto, Select abre o inventário, LB o mapa e
Start pausa (nomes dos botões no padrão Xbox).

### Cooperativo local (computador e notebook)

Dois jogadores na mesma tela: menu inicial, *Cooperativo (2 jogadores)*. Cada um escolhe a sua classe (podem repetir).

| Ação | Jogador 1 (teclado) | Jogador 2 (teclado) |
|---|---|---|
| Mover | WASD | setas |
| Ataque | F ou botão esquerdo do mouse | J ou 1 do teclado numérico |
| Habilidade 1 / 2 | G ou Q / H ou R | K / L ou 2 / 3 do numérico |
| Esquiva | Espaço / Shift esquerdo | N / Shift direito ou 0 do numérico |
| Interagir e reanimar | E | O ou Enter do numérico |
| Poções e itens do cinto | 1 2 3 4 | 7 8 9 0 ou 7 8 9 - do numérico |
| Inventário | Tab | I ou + do numérico |

- **Controles:** com um controle conectado, ele vai para o jogador 2 e o jogador 1 fica com o teclado inteiro e o mouse;
  com dois, cada um usa o seu. Dá para trocar na escolha de heróis (Tab) e na pausa. Muitos teclados não registram várias
  teclas ao mesmo tempo: para jogar a dois por muito tempo, um controle ajuda bastante.
- **Câmera:** segue o meio da dupla, mostra uma área maior e não deixa ninguém sair da tela.
- **Queda:** quem fica sem vida cai; o parceiro encosta e segura *interagir* por 2,5 s para levantá-lo. Se os dois
  caírem, a dupla gasta uma das 3 vidas. Derrotar o chefe ou descer de andar também levanta quem caiu.
- **Da dupla:** ouro, chaves, vidas e experiência. Baús, elites e chefes rendem itens para a classe de cada um, e o
  inventário tem *Dar ao parceiro* (G).
- **Mais resistência:** inimigos com 1,4x e chefes com 1,7x de vida, além da dificuldade escolhida (ajuste em `DG.COOP`, em `js/game.js`).
- **Mercador:** cada jogador tem o seu estoque; a loja abre para quem interagiu.
- O jogo salvo do cooperativo é separado do jogo de um jogador.

No toque, ataques e habilidades miram sozinhos no inimigo visível mais próximo. Os controles de toque aparecem
no primeiro toque na tela e somem ao usar o mouse ou o teclado. O jogo é feito para a tela deitada: com o
aparelho em pé, ele pausa e pede para girar.

## Conteúdo

- **3 classes:** Cavaleiro (espada; Golpe Giratório e Investida), Arqueira (arco; Rajada e Flecha
  Perfurante), Maga (bola de fogo; Nova de Fogo e Meteoro).
- **3 andares fixos e enormes** (153×114 tiles, iguais em toda partida): Celas Esquecidas, Fortaleza
  de Grukk e Altar do Abismo. Salas de tesouro, biblioteca, depósito, armadilhas, quartel, combate e
  salões com pilares; a dificuldade sobe sala a sala (profundidade 1 a 9).
- **43 passagens secretas**, que levam a 28 salas escondidas ou servem de atalho, de três tipos:
  parede rachada (quebre com ataques), parede ilusória (parece comum, solta um pouco de poeira e some
  ao ser tocada) e parede que só abre com uma alavanca de outra sala (soa oca se você bater nela).
  O mapa (M) mostra quantas você já achou no andar.
- **Chefe no fim de cada andar**, atrás de uma porta trancada: a chave é guardada por um inimigo de
  elite longe dali. Derrotar o chefe abre o alçapão para o próximo andar.
- **Armadilhas:** espinhos, grades de fogo, lançadores de flechas.
- **Inimigos:** Rato, Goblin, Orc e Xamã (projéteis), com detecção por linha de visão,
  perseguição por campo de fluxo, alerta em grupo, elites (aura vermelha), animação de morte e drops.
- **Variantes coloridas**, cada uma com nome, atributos e truque próprios: Rato Gélido (azul, deixa lento),
  Rato da Peste (verde, envenena), Goblin Sombrio (roxo, rápido e forte, mas frágil), Goblin Explosivo
  (laranja, explode ao morrer), Orc de Pedra (cinza, lento e resistente), Orc Dourado (rápido), Xamã da
  Tempestade (azul, três tiros em leque) e Xamã Curandeiro (rosa, cura os aliados). O elixir cura
  lentidão e veneno. Para criar outras, edite `DG.ENEMY_VARIANTS` em `js/entities/enemies.js`.
- **Campo de visão:** o herói enxerga tudo o que está em linha reta com ele, até a parede ou porta fechada
  mais próxima; o que já foi visto e saiu da vista fica escurecido.
- **Chefes** (andares 1, 2 e 3): Rei Rato, Grukk e Xamã Ancião Vorh — várias fases, ataques
  telegrafados, invocações, ondas de choque, leques e espirais de fogo, recompensas lendárias.
- **Dificuldade:** Fácil, Normal ou Difícil, escolhida ao começar (não muda durante a jornada). Ajuste o dano e a
  vida em `DG.DIFFICULTY`, em `js/systems/combat.js`; ali também ficam o crescimento dos monstros
  (`threat` e `toughness`) e o limite da defesa, que corta no máximo 65% do dano (`guard`).
- **Mercador** em cada andar, na antessala do chefe (sempre marcado no mapa): vende poções e equipamentos para a sua
  classe e melhora o que está equipado até +5. Preços, estoque e melhorias em `DG.Shop`, em `js/entities/merchant.js`.
- **Itens:** armas, armaduras, escudos e anéis com 5 raridades (Comum → Lendário) e
  atributos aleatórios; poções de vida/mana, elixir e pergaminho; ouro e chaves.
- **Progressão:** XP e níveis, equipamentos, 3 vidas (renascer custa 30% do ouro),
  salvamento automático a cada andar e a cada 15 segundos (botão *Continuar* no menu).
- **Vitória:** derrotar o chefe do 3º andar. **Derrota:** morrer sem vidas restantes.

## Estrutura do código

```
game/
  index.html, css/style.css
  js/core/      util (RNG, helpers), assets (carregamento/caminhos), input, audio (sons sintetizados), gfx
  js/engine/    particles (partículas, textos flutuantes, sangue)
  js/systems/   items (raridade/geração), inventory, combat
  js/world/     layouts (planta dos 3 andares: edite aqui para mudar salas, corredores e segredos),
                generator (transforma a planta em mapa), tiles (autotile das paredes), dungeon (colisão, LOS, pathing),
                populate (salas, objetos, inimigos), objects (baús, portas, armadilhas...)
  js/entities/  actor, classes, player, enemies, bosses, projectiles, merchant (mercador, preços e estoque)
  js/ui/        pixelfont (as letras do jogo, desenhadas em pixels; edite ali para mudar uma), widgets (painéis/barras/botões do pacote GUI), hud, screens (menus), shop (tela da loja), touch (joystick e botões de toque)
  assets/       merchant (a Maga do pacote recolorida, usada no mercador)
  js/game.js    estado do jogo, loop de atualização e renderização
  tools/        server.js, test_generator.js (valida os 3 andares; --map desenha no terminal), viewer/catalog (inspeção de assets)
```

## Catálogo de recursos usados

| Pasta | Uso no jogo |
|---|---|
| `1 Characters/1, 2, 3` | Arqueira, Cavaleiro, Maga (Idle/Walk/Attack/Hurt/Death em D/S/U, 32×32) |
| `1 Characters/Other` | Flecha, bola de fogo, sombra, sangue |
| `3 Dungeon Enemies/1–4` | Rato, Goblin, Orc, Xamã (chefes usam os mesmos sprites ampliados e tingidos) |
| `3 Dungeon Enemies/Other` | Bola de fogo inimiga |
| `2 Dungeon Tileset/1 Tiles/Tileset.png` | Chão, paredes, cantos, pilares, parede rachada, círculo do alçapão |
| `2 Dungeon Tileset/2 Objects` | Barricadas, caixas, potes, estantes, decorações, mesas, cadeiras, tochas, chave, ouro, velas, barris, armas no chão |
| `2 Dungeon Tileset/3 Animated objects` | Portas (BigDoor/Door), baús, espinhos, fogo, alavanca, alçapão |
| `4 GUI` | Painéis (TileMap1–8), barras, botões, ícones (Iconset1–7), logotipo, névoa |

Pastas `PSD`, `5 Tiled_files` (versões duplicadas/empacotadas) e `__MACOSX` não são usadas.
Licença dos recursos: ver `license.txt` (craftpix.net/file-licenses).
