'use strict';
/*
 * Componentes de interface desenhados com a GUI do pacote:
 * painéis 9-slice (1 Interface/TileMapN), barras (4 Bars/BarsMap), ícones (3 Icons/IconsetN),
 * botões 9-slice (2 Buttons/ButtonsMap). As letras são de DG.PixelFont (pixelfont.js).
 */
DG.UI = {
  // regiões no TileMapN.png (272x224)
  PANEL: {
    header: [16, 16, 48, 48],
    framed: [80, 16, 48, 48],
    light: [144, 16, 48, 48],
    lightHeader: [208, 16, 48, 48],
    plain: [208, 144, 48, 48],
    strip: [16, 80, 48, 16],
    stripLight: [208, 80, 48, 16],
    slot: [16, 192, 16, 16],
    slotDot: [48, 192, 16, 16],
    slotDark: [80, 192, 16, 16],
    slotLight: [144, 192, 16, 16],
  },
  BTN_COLOR: { grey: 0, red: 1, pink: 2, orange: 3, green: 4, blue: 5, brown: 6, slate: 7 },
  BAR_COLOR: { grey: [0, 0], red: [1, 0], pink: [2, 0], orange: [3, 0], green: [0, 6], blue: [1, 6], brown: [2, 6], slate: [3, 6] },

  text(ctx, str, x, y, o = {}) {
    const size = o.size || 8;
    const F = DG.PixelFont, k = size / 8;
    if (o.align === 'center') x -= (F.width(str) * k) / 2;
    else if (o.align === 'right') x -= F.width(str) * k;
    x = Math.round(x);
    y = Math.round(y);
    if (o.outline) {
      // contorno: para texto sobre o cenário, que pode ter qualquer cor atrás
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1]]) F.draw(ctx, str, x + dx * k, y + dy * k, '#0a0814', k);
    }
    if (o.shadow !== false) F.draw(ctx, str, x + k, y + k, o.shadowColor || '#0a0814', k);
    F.draw(ctx, str, x, y, o.color || '#f2ead8', k);
  },
  width(ctx, str, size = 8) {
    return (DG.PixelFont.width(str) * size) / 8;
  },
  /** Quebra de linha simples por largura. */
  wrap(ctx, str, maxW, size = 8) {
    const words = String(str).split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (this.width(ctx, t, size) > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  },

  nine(ctx, img, sx, sy, sw, sh, c, x, y, w, h) {
    if (!img) return;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const mw = sw - c * 2, mh = sh - c * 2, dw = w - c * 2, dh = h - c * 2;
    ctx.drawImage(img, sx, sy, c, c, x, y, c, c);
    ctx.drawImage(img, sx + sw - c, sy, c, c, x + w - c, y, c, c);
    ctx.drawImage(img, sx, sy + sh - c, c, c, x, y + h - c, c, c);
    ctx.drawImage(img, sx + sw - c, sy + sh - c, c, c, x + w - c, y + h - c, c, c);
    if (dw > 0) {
      ctx.drawImage(img, sx + c, sy, mw, c, x + c, y, dw, c);
      ctx.drawImage(img, sx + c, sy + sh - c, mw, c, x + c, y + h - c, dw, c);
    }
    if (dh > 0) {
      ctx.drawImage(img, sx, sy + c, c, mh, x, y + c, c, dh);
      ctx.drawImage(img, sx + sw - c, sy + c, c, mh, x + w - c, y + c, c, dh);
    }
    if (dw > 0 && dh > 0) ctx.drawImage(img, sx + c, sy + c, mw, mh, x + c, y + c, dw, dh);
  },

  panel(ctx, x, y, w, h, style = 'header', variant = 1) {
    const r = this.PANEL[style];
    const c = style.startsWith('slot') ? 5 : style.startsWith('strip') ? 6 : 16;
    this.nine(ctx, DG.Assets.get(DG.PATH.gui.panel(variant)), r[0], r[1], r[2], r[3], c, x, y, w, h);
    if (c === 5) return;
    // escurece o miolo (as bordas ficam como são) para as letras claras se destacarem
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#5a566e';
    ctx.fillRect(Math.round(x) + 2, Math.round(y) + 2, Math.round(w) - 4, Math.round(h) - 4);
    ctx.restore();
  },

  slot(ctx, x, y, size, variant = 1, style = 'slot') {
    this.panel(ctx, x, y, size, size, style, variant);
  },

  icon(ctx, i, x, y, set = 2, scale = 1) {
    const img = DG.Assets.get(DG.PATH.gui.icons(set));
    if (!img) return;
    ctx.drawImage(img, (i % 10) * 10 + 1, Math.floor(i / 10) * 10 + 1, 8, 8, Math.round(x), Math.round(y), 8 * scale, 8 * scale);
  },

  /** Barra 3 peças (BarsMap: peças 16x16, passo 18). ratio 0..1. */
  bar(ctx, x, y, w, ratio, color = 'red', h = 16, style = 0) {
    const img = DG.Assets.get(DG.PATH.gui.bars);
    if (!img) return;
    const [cg, row0] = this.BAR_COLOR[color];
    // fundo vazio
    this.barRaw(ctx, img, cg, row0 + 3 + style, x, y, w, h, style > 0);
    const fw = Math.round(w * DG.clamp(ratio, 0, 1));
    if (fw > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, fw, h);
      ctx.clip();
      this.barRaw(ctx, img, cg, row0 + style, x, y, w, h, style > 0);
      ctx.restore();
    }
  },
  barRaw(ctx, img, cg, row, x, y, w, h, tile) {
    const sy = row * 18;
    const c = Math.min(8, Math.floor(w / 2));
    const k = h / 16;
    const cw = Math.round(c * k);
    // ponta esquerda (metade esquerda da peça 0), meio (peça 1), ponta direita (metade direita da peça 2)
    ctx.drawImage(img, cg * 3 * 18, sy, c, 16, x, y, cw, h);
    if (tile) {
      // estilos segmentados: repete a peça central inteira (as marcas viram divisões)
      const pw = Math.round(16 * k), end = x + w - cw;
      for (let xx = x + cw; xx < end; xx += pw) {
        const dw = Math.min(pw, end - xx);
        ctx.drawImage(img, (cg * 3 + 1) * 18, sy, dw / k, 16, xx, y, dw, h);
      }
    } else {
      // estilo liso: estica só o miolo da peça central (as colunas das bordas têm marcas)
      ctx.drawImage(img, (cg * 3 + 1) * 18 + 3, sy, 10, 16, x + cw, y, w - cw * 2, h);
    }
    ctx.drawImage(img, (cg * 3 + 2) * 18 + 16 - c, sy, c, 16, x + w - cw, y, cw, h);
  },

  button(ctx, x, y, w, h, label, o = {}) {
    const img = DG.Assets.get(DG.PATH.gui.buttons);
    const c = this.BTN_COLOR[o.color || 'slate'];
    const st = o.hover ? 1 : 0;
    // 9-slice de peças 4x4 (passo 6): colunas c*3..c*3+2, linhas st*3..st*3+2, a partir de y=36
    const T = (col, row) => [(c * 3 + col) * 6, 36 + (st * 3 + row) * 6];
    x = Math.round(x); y = Math.round(y);
    const pc = (col, row, dx, dy, dw, dh) => {
      const [sx, sy] = T(col, row);
      ctx.drawImage(img, sx, sy, 4, 4, dx, dy, dw, dh);
    };
    pc(0, 0, x, y, 4, 4); pc(2, 0, x + w - 4, y, 4, 4); pc(0, 2, x, y + h - 4, 4, 4); pc(2, 2, x + w - 4, y + h - 4, 4, 4);
    pc(1, 0, x + 4, y, w - 8, 4); pc(1, 2, x + 4, y + h - 4, w - 8, 4);
    pc(0, 1, x, y + 4, 4, h - 8); pc(2, 1, x + w - 4, y + 4, 4, h - 8);
    pc(1, 1, x + 4, y + 4, w - 8, h - 8);
    if (label) this.text(ctx, label, x + w / 2, y + Math.round(h / 2) - 4 + (o.hover ? 1 : 0), { align: 'center', color: o.textColor || (o.hover ? '#ffffff' : '#e8e0cc'), size: o.size || 8 });
  },

  inRect(mx, my, x, y, w, h) {
    return mx >= x && my >= y && mx < x + w && my < y + h;
  },
};
