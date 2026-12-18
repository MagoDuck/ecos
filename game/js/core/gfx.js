'use strict';
/* Auxiliares de desenho: quadros de spritesheet, silhuetas coloridas (flash de dano/elite) com cache. */
DG.Gfx = {
  tintCache: new Map(),

  /** Versão colorida da imagem inteira (source-atop). Não lê pixels, então funciona mesmo via file://. */
  tinted(img, color) {
    let byColor = this.tintCache.get(img);
    if (!byColor) {
      byColor = new Map();
      this.tintCache.set(img, byColor);
    }
    let c = byColor.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = color;
      x.fillRect(0, 0, c.width, c.height);
      byColor.set(color, c);
    }
    return c;
  },

  /** Desenha o quadro (fx,fy,fw,fh) com âncora (ax,ay) dentro do quadro posicionada em (x,y). */
  frame(ctx, img, fx, fy, fw, fh, x, y, ax, ay, flip = false, scale = 1) {
    if (!img) return;
    const dx = Math.round(x - ax * scale);
    const dy = Math.round(y - ay * scale);
    if (flip) {
      ctx.save();
      ctx.translate(Math.round(x), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, fx, fy, fw, fh, Math.round(-(fw - ax) * scale), dy, fw * scale, fh * scale);
      ctx.restore();
    } else {
      ctx.drawImage(img, fx, fy, fw, fh, dx, dy, fw * scale, fh * scale);
    }
  },

  /** Imagem simples ancorada pelo centro-base. */
  base(ctx, img, x, y, scale = 1) {
    if (!img) return;
    ctx.drawImage(img, Math.round(x - (img.width * scale) / 2), Math.round(y - img.height * scale), img.width * scale, img.height * scale);
  },

  tile(ctx, id, x, y) {
    const ts = DG.Assets.get(DG.PATH.tileset);
    ctx.drawImage(ts, (id % 19) * 16, Math.floor(id / 19) * 16, 16, 16, x, y, 16, 16);
  },

  shadow(ctx, x, y, scale = 1, alpha = 0.6) {
    const img = DG.Assets.get(DG.PATH.fx.shadow);
    if (!img) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, Math.round(x - 6.5 * scale), Math.round(y - 3 * scale), 13 * scale, 6 * scale);
    ctx.globalAlpha = 1;
  },
};
