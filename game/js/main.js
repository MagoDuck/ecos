'use strict';
/* Inicialização: carrega os recursos do pacote e inicia o ciclo do jogo. */
(function () {
  const canvas = document.getElementById('game');
  DG.Input.init(canvas);
  const game = (DG.game = new DG.Game(canvas));
  DG.Touch.init(canvas, game);
  const boot = document.getElementById('boot');
  if (boot) boot.remove();

  DG.Assets.load((p) => (game.loadProgress = p)).then(() => {
    if (DG.Assets.failed.length) console.warn('Recursos não carregados:', DG.Assets.failed);
    game.screens.open('title');
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      game.update(dt);
      game.render();
    } catch (err) {
      console.error(err);
    }
    DG.Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
