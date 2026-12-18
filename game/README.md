# Ecos da Masmorra

Dungeon crawler top-down 2D em HTML5/JavaScript (Canvas 2D, sem dependências), feito
inteiramente com os sprites do pacote Craftpix que está na pasta `dungeons/`.

## Como jogar

**Opção 1 — direto no navegador:** abra `game/index.html` (duplo clique).

**Opção 2 — servidor local (recomendado):**

```powershell
node game/tools/server.js
```

e acesse http://localhost:8080/game/ . O jogo lê as imagens diretamente das pastas
originais do pacote (`1 Characters`, `2 Dungeon Tileset`, `3 Dungeon Enemies`, `4 GUI`),
então a pasta `game/` precisa ficar dentro de `dungeons/`.

## Controles

| Ação | Teclado | Mouse | Toque (celular/tablet) |
|---|---|---|---|
| Mover | WASD / setas | — | joystick: encoste o polegar no lado esquerdo da tela e arraste |
| Ataque básico | J | botão esquerdo (mira no cursor) | botão grande à direita (segure para atacar sem parar) |
| Habilidade 1 / 2 | K ou Q / L ou R | — | os dois botões ao lado do ataque |
| Esquiva | Espaço / Shift | — | botão da bota |
| Interagir (baú, porta, alavanca, alçapão) | E / F | — | botão ✓, aparece perto de algo usável |
| Poções e itens do cinto | 1 2 3 4 | clique no cinto | toque no cinto |
| Inventário | I / Tab | clique duplo ou botão direito equipa | botão do baú; toque no item e use Equipar/Desmanchar |
| Mapa | M | — | botão do mapa |
| Pausa | Esc / P | — | botão de pausa |
| Tela cheia | F11 | — | botão de tela cheia |

No toque, ataques e habilidades miram sozinhos no inimigo visível mais próximo. Os controles de toque aparecem
no primeiro toque na tela e somem ao usar o mouse ou o teclado. O jogo é feito para a tela deitada: com o
aparelho em pé, ele pausa e pede para girar.

## Conteúdo

- **3 classes:** Cavaleiro (espada; Golpe Giratório e Investida), Arqueira (arco; Rajada e Flecha
  Perfurante), Maga (bola de fogo; Nova de Fogo e Meteoro).
- **9 andares procedurais:** salas + corredores (árvore geradora + ciclos), todas as salas
  acessíveis (validado por flood fill), salas de tesouro, biblioteca, depósito, armadilhas,
  quartel e combate; sala secreta atrás de parede rachada (quebre-a ou puxe a alavanca);
  porta de saída trancada (a chave fica com um inimigo de elite); alçapão para descer.
- **Armadilhas:** espinhos, grades de fogo, lançadores de flechas.
- **Inimigos:** Rato, Goblin, Orc e Xamã (projéteis), com detecção por linha de visão,
  perseguição por campo de fluxo, alerta em grupo, elites, animação de morte e drops.
- **Chefes** (andares 3, 6 e 9): Rei Rato, Grukk e Xamã Ancião Vorh — várias fases, ataques
  telegrafados, invocações, ondas de choque, leques e espirais de fogo, recompensas lendárias.
- **Itens:** armas, armaduras, escudos e anéis com 5 raridades (Comum → Lendário) e
  atributos aleatórios; poções de vida/mana, elixir e pergaminho; ouro e chaves.
- **Progressão:** XP e níveis, equipamentos, 3 vidas (renascer custa 30% do ouro),
  salvamento automático a cada andar (botão *Continuar* no menu).
- **Vitória:** derrotar o chefe do 9º andar. **Derrota:** morrer sem vidas restantes.

## Estrutura do código

```
game/
  index.html, css/style.css
  js/core/      util (RNG, helpers), assets (carregamento/caminhos), input, audio (sons sintetizados), gfx
  js/engine/    particles (partículas, textos flutuantes, sangue)
  js/systems/   items (raridade/geração), inventory, combat
  js/world/     generator (mapa), tiles (autotile das paredes), dungeon (colisão, LOS, pathing),
                populate (salas, objetos, inimigos), objects (baús, portas, armadilhas...)
  js/entities/  actor, classes, player, enemies, bosses, projectiles
  js/ui/        widgets (painéis/barras/botões do pacote GUI), hud, screens (menus), touch (joystick e botões de toque)
  js/game.js    estado do jogo, loop de atualização e renderização
  tools/        server.js, test_generator.js (valida 1800 mapas), viewer/catalog (inspeção de assets)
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
| `4 GUI` | Painéis (TileMap1–8), barras, botões, ícones (Iconset1–7), logotipo, névoa, fonte |

Pastas `PSD`, `5 Tiled_files` (versões duplicadas/empacotadas) e `__MACOSX` não são usadas.
Licença dos recursos: ver `license.txt` (craftpix.net/file-licenses).
