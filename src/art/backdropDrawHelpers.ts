import { pixelCircle, rect, type Ctx } from './canvasPrimitives';

export function cloud(ctx: Ctx, x: number, y: number, w: number, body: string, shade: string): void {
  const h = Math.max(10, Math.round(w * 0.3));
  rect(ctx, x + w * 0.2, y, w * 0.6, h * 0.6, body);
  rect(ctx, x + w * 0.08, y + h * 0.3, w * 0.84, h * 0.5, body);
  rect(ctx, x, y + h * 0.55, w, h * 0.32, body);
  rect(ctx, x + w * 0.06, y + h * 0.85, w * 0.88, h * 0.15, shade);
}

export function windows(
  ctx: Ctx,
  x: number,
  y: number,
  cols: number,
  rows: number,
  cw: number,
  ch: number,
  gx: number,
  gy: number,
  colorA: string,
  colorB: string,
  rng: () => number,
): void {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rect(ctx, x + c * (cw + gx), y + r * (ch + gy), cw, ch, rng() < 0.7 ? colorA : colorB);
    }
  }
}

export function tree(ctx: Ctx, x: number, baseY: number, size: number, leaf: string, leafLight: string, leafShade: string): void {
  rect(ctx, x - 2, baseY - size, 4, size, '#8a5a34');
  pixelCircle(ctx, x, baseY - size - size * 0.4, size * 0.62, leafShade);
  pixelCircle(ctx, x - 1, baseY - size - size * 0.5, size * 0.5, leaf);
  pixelCircle(ctx, x - size * 0.22, baseY - size - size * 0.66, size * 0.24, leafLight);
}

export function steppedRoof(ctx: Ctx, cx: number, topY: number, baseY: number, baseHalfW: number, color: string, step = 4): void {
  for (let y = topY; y < baseY; y += step) {
    const half = Math.max(2, baseHalfW * ((y - topY) / Math.max(1, baseY - topY)));
    rect(ctx, cx - half, y, half * 2, step, color);
  }
}

