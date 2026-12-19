import type Phaser from 'phaser';

export interface PixelPanelStyle {
  fill?: number;
  border?: number;
  shadow?: boolean;
}

function steppedShape(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  const c = Math.max(0, Math.min(cut, Math.floor(Math.min(w, h) / 2)));
  for (let row = 0; row < c; row++) {
    const inset = c - row;
    g.fillRect(x + inset, y + row, w - inset * 2, 1);
    g.fillRect(x + inset, y + h - 1 - row, w - inset * 2, 1);
  }
  if (h > c * 2) g.fillRect(x, y + c, w, h - c * 2);
}

export function drawPixelPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  style: PixelPanelStyle = {},
): void {
  const fill = style.fill ?? 0x10141f;
  const border = style.border ?? 0xffd95e;
  const cut = 2;

  if (style.shadow !== false) {
    g.fillStyle(0x070a12, 0.35);
    steppedShape(g, x + 2, y + 2, w, h, cut);
  }
  g.fillStyle(0xc28f22, 1);
  steppedShape(g, x, y, w, h, cut);
  g.fillStyle(border, 1);
  steppedShape(g, x + 1, y + 1, w - 2, h - 2, Math.max(0, cut - 1));
  g.fillStyle(fill, 1);
  steppedShape(g, x + 2, y + 2, w - 4, h - 4, 0);
}

export function drawRibbon(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  g.fillStyle(0x070a12, 0.32);
  steppedShape(g, x + 3, y + 3, w, h, 4);
  g.fillStyle(0xc28f22, 1);
  steppedShape(g, x, y, w, h, 4);
  g.fillStyle(0xffd95e, 1);
  steppedShape(g, x + 1, y + 1, w - 2, h - 2, 3);
  g.fillStyle(0x2b2140, 1);
  steppedShape(g, x + 3, y + 3, w - 6, h - 6, 2);
  g.fillStyle(0x211936, 1);
  g.fillRect(x + 7, y + h - 5, w - 14, 1);

  const dy = y + Math.floor(h / 2);
  const diamond = (dx: number) => {
    g.fillStyle(0xffd95e, 1);
    g.fillRect(dx - 2, dy, 5, 1);
    g.fillRect(dx - 1, dy - 1, 3, 3);
    g.fillRect(dx, dy - 2, 1, 5);
    g.fillStyle(0xfff0c8, 1);
    g.fillRect(dx - 1, dy - 1, 1, 1);
  };
  diamond(x + 13);
  diamond(x + w - 14);
}
