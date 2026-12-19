import type Phaser from 'phaser';
import { createLogicalCanvasTexture } from './canvasHiDpi';
import { VIEW_H, VIEW_W } from '../config/constants';

export const CUTSCENE_TEXTURES = {
  mariage: 'bg-mariage',
  rocketCabin: 'bg-rocket-cabin',
} as const;

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pixelCircle(ctx: Ctx, cx: number, cy: number, r: number, color: string, cell = 2): void {
  ctx.fillStyle = color;
  for (let oy = -r; oy <= r; oy += cell) {
    for (let ox = -r; ox <= r; ox += cell) {
      if (ox * ox + oy * oy <= r * r) {
        ctx.fillRect(Math.round(cx + ox), Math.round(cy + oy), cell, cell);
      }
    }
  }
}

function archShape(
  ctx: Ctx,
  cx: number,
  top: number,
  width: number,
  height: number,
  color: string,
  grow = 0,
): void {
  const w = width + grow * 2;
  const r = w / 2;
  const cy = top + grow + r;
  const bottom = top + height;
  rect(ctx, cx - r, cy, w, bottom - cy, color);
  pixelCircle(ctx, cx, cy, r, color, 2);
}

function drawArchedWindow(
  ctx: Ctx,
  cx: number,
  top: number,
  width: number,
  height: number,
  grand = false,
): void {
  archShape(ctx, cx, top, width, height, '#c28f22', 4);
  archShape(ctx, cx, top, width, height, '#ffe08a', 1);
  archShape(ctx, cx, top, width, height, '#d6f0ff', 0);
  const r = width / 2;
  const cy = top + r;
  const bottom = top + height;
  pixelCircle(ctx, cx, cy, Math.max(2, r - 5), '#eef9ff', 2);
  pixelCircle(ctx, cx, cy - 6, Math.max(2, r * 0.38), '#fffbe0', 2);
  rect(ctx, cx - 1, top + r - 2, 2, bottom - cy + 2, '#ffe08a');
  rect(ctx, cx - r + 2, cy, width - 4, 2, '#ffe08a');
  if (grand) {
    const below = bottom - cy;
    rect(ctx, cx - r + 2, cy + below * 0.38, width - 4, 2, '#ffe08a');
    rect(ctx, cx - r + 2, cy + below * 0.72, width - 4, 2, '#ffe08a');
    rect(ctx, cx - r / 2, top + 8, 2, bottom - top - 8, '#ffe08a');
    rect(ctx, cx + r / 2 - 2, top + 8, 2, bottom - top - 8, '#ffe08a');
  }
}

function steppedRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let row = 0; row < cut; row++) {
    const inset = cut - row;
    ctx.fillRect(x + inset, y + row, w - inset * 2, 1);
    ctx.fillRect(x + inset, y + h - 1 - row, w - inset * 2, 1);
  }
  if (h > cut * 2) ctx.fillRect(x, y + cut, w, h - cut * 2);
}

function drawMairieSign(ctx: Ctx, cx: number, y: number, text: string): void {
  const font = 'bold 8px Verdana, Geneva, sans-serif';
  ctx.font = font;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  const width = Math.max(150, textWidth + 44);
  const height = 16;
  const x = Math.round(cx - width / 2);
  steppedRect(ctx, x + 2, y + 2, width, height, 2, 'rgba(7, 10, 18, 0.32)');
  steppedRect(ctx, x, y, width, height, 2, '#c28f22');
  steppedRect(ctx, x + 1, y + 1, width - 2, height - 2, 1, '#ffd95e');
  steppedRect(ctx, x + 2, y + 2, width - 4, height - 4, 0, '#2b2140');
  for (const bx of [x + 7, x + width - 10]) {
    rect(ctx, bx, y + 5, 1, 6, '#3f7cc9');
    rect(ctx, bx + 1, y + 5, 1, 6, '#fbf8f0');
    rect(ctx, bx + 2, y + 5, 1, 6, '#e02358');
  }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6d8';
  ctx.fillText(text, cx, y + height / 2);
}

function leafCluster(ctx: Ctx, x: number, y: number, seed: number): void {
  const colors = ['#3f9457', '#58b86a', '#7ad183'];
  const ox = ((seed * 7) % 5) - 2;
  const oy = ((seed * 5) % 5) - 2;
  pixelCircle(ctx, x + ox, y + oy, 7, colors[seed % 2], 2);
  pixelCircle(ctx, x - ox - 2, y - oy + 2, 5, colors[(seed + 1) % 3], 2);
  pixelCircle(ctx, x + ox + 3, y - oy - 2, 4, colors[2], 2);
}

function flower(ctx: Ctx, x: number, y: number, petal: string, center: string): void {
  pixelCircle(ctx, x, y, 5, petal, 2);
  pixelCircle(ctx, x, y, 3, petal, 1);
  rect(ctx, x - 1, y - 1, 3, 3, center);
}

function drawGarlandArch(ctx: Ctx): void {
  const cx = 192;
  const cy = 88;
  const rx = 64;
  const ry = 50;
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const theta = Math.PI + (i / steps) * Math.PI;
    const x = cx + Math.cos(theta) * rx;
    const y = cy + Math.sin(theta) * ry;
    leafCluster(ctx, x, y, i);
  }
  for (let y = cy; y <= 108; y += 8) {
    leafCluster(ctx, cx - rx, y, y);
    leafCluster(ctx, cx + rx, y, y + 5);
  }
  const petals = ['#fbf8f0', '#ff8fb5', '#ffd95e', '#ff6fa5', '#fbf8f0'];
  const centers = ['#ffd95e', '#c28f22', '#e02358'];
  const flowerSteps = [1, 4, 7, 10, 13, 16, 19, 22, 25];
  flowerSteps.forEach((step, index) => {
    const theta = Math.PI + (step / steps) * Math.PI;
    const x = cx + Math.cos(theta) * rx;
    const y = cy + Math.sin(theta) * ry;
    const petal = petals[index % petals.length];
    const center = centers[index % centers.length];
    if (index % 2 === 0) flower(ctx, x, y - 2, petal, center);
    else flower(ctx, x, y + 2, petal, center);
  });
  flower(ctx, cx - rx, 92, '#fbf8f0', '#ffd95e');
  flower(ctx, cx - rx, 104, '#ff8fb5', '#c28f22');
  flower(ctx, cx + rx, 92, '#ffd95e', '#c28f22');
  flower(ctx, cx + rx, 104, '#fbf8f0', '#ffd95e');
}

function drawPews(ctx: Ctx, width: number): void {
  const rows = [
    { y: 90, w: 52, h: 14, wood: '#b0713a', top: '#edc07a', shade: '#8a5a34' },
    { y: 106, w: 64, h: 14, wood: '#c98a4b', top: '#edc07a', shade: '#93603a' },
  ];
  for (const row of rows) {
    for (const side of [0, 1]) {
      const x = side === 0 ? 4 : width - 4 - row.w;
      rect(ctx, x, row.y, row.w, row.h, row.wood);
      rect(ctx, x, row.y, row.w, 3, row.top);
      rect(ctx, x, row.y + row.h, row.w, 4, row.shade);
      for (let px = x + 9; px < x + row.w - 4; px += 15) {
        rect(ctx, px, row.y + 3, 2, row.h - 3, row.shade);
      }
    }
  }
}

function drawAltar(ctx: Ctx): void {
  const candle = (x: number): void => {
    rect(ctx, x - 1, 76, 3, 14, '#c28f22');
    rect(ctx, x - 3, 88, 7, 3, '#ffd95e');
    rect(ctx, x - 1, 70, 3, 6, '#fbf8f0');
    rect(ctx, x - 2, 66, 5, 4, '#ffc84a');
    rect(ctx, x - 1, 64, 3, 2, '#fff0c8');
  };
  candle(160);
  candle(224);

  rect(ctx, 154, 92, 76, 6, '#fbf8f0');
  rect(ctx, 154, 92, 76, 2, '#ffffff');
  rect(ctx, 158, 98, 68, 28, '#fbf8f0');
  rect(ctx, 208, 98, 18, 28, '#e4e0d4');
  rect(ctx, 154, 92, 76, 2, '#ffd95e');
  rect(ctx, 158, 108, 68, 3, '#ffd95e');
  rect(ctx, 158, 120, 68, 3, '#ffd95e');
  rect(ctx, 166, 100, 2, 24, '#d6d1c3');
  rect(ctx, 198, 100, 2, 24, '#d6d1c3');

  pixelCircle(ctx, 190, 88, 8, '#3f9457', 2);
  flower(ctx, 187, 86, '#fbf8f0', '#ffd95e');
  flower(ctx, 195, 86, '#ff8fb5', '#c28f22');
  flower(ctx, 191, 81, '#ffd95e', '#c28f22');
}

function drawMariage(ctx: Ctx, w: number, h: number, signText: string): void {
  rect(ctx, 0, 0, w, h, '#e7d4ae');
  rect(ctx, 0, 0, w, 126, '#f6ecd6');
  for (let x = 24; x < w; x += 48) rect(ctx, x, 0, 2, 104, '#ecdfc0');

  rect(ctx, 0, 0, w, 8, '#e8d2a4');
  rect(ctx, 0, 8, w, 2, '#c9a978');

  drawMairieSign(ctx, 192, 11, signText);
  drawArchedWindow(ctx, 76, 34, 44, 56);
  drawArchedWindow(ctx, 308, 34, 44, 56);
  drawArchedWindow(ctx, 192, 32, 72, 60, true);

  ctx.fillStyle = 'rgba(255, 250, 225, 0.16)';
  ctx.beginPath();
  ctx.moveTo(160, 34);
  ctx.lineTo(224, 34);
  ctx.lineTo(292, 126);
  ctx.lineTo(92, 126);
  ctx.closePath();
  ctx.fill();

  rect(ctx, 0, 104, w, 5, '#b97f42');
  rect(ctx, 0, 109, w, 17, '#d9a05f');
  rect(ctx, 0, 109, w, 2, '#edc07a');
  for (let x = 10; x < w; x += 30) rect(ctx, x, 112, 3, 12, '#bf884a');
  rect(ctx, 0, 124, w, 3, '#a86a35');

  rect(ctx, 0, 126, w, h - 126, '#e7d4ae');
  for (let y = 140; y < h; y += 22) rect(ctx, 0, y, w, 2, '#d6bf94');
  for (let x = 24; x < w; x += 48) rect(ctx, x, 126, 2, h - 126, '#dcc7a0');

  const carpet = (inset: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(192 - 34 + inset, 126);
    ctx.lineTo(192 + 34 - inset, 126);
    ctx.lineTo(192 + 96 - inset, h);
    ctx.lineTo(192 - 96 + inset, h);
    ctx.closePath();
    ctx.fill();
  };
  carpet(0, '#c28f22');
  carpet(2, '#e02358');
  carpet(18, '#cc1e4e');

  const confetti: ReadonlyArray<[number, number, string]> = [
    [14, 130, '#fbf8f0'],
    [32, 132, '#ffd95e'],
    [70, 129, '#ff8fb5'],
    [98, 133, '#fbf8f0'],
    [118, 131, '#ffd95e'],
    [262, 130, '#fbf8f0'],
    [286, 132, '#ff8fb5'],
    [318, 129, '#ffd95e'],
    [346, 133, '#fbf8f0'],
    [370, 130, '#ffd95e'],
    [152, 131, '#fbf8f0'],
    [230, 133, '#ffd95e'],
    [204, 130, '#fbf8f0'],
    [14, 204, '#ffd95e'],
    [56, 190, '#fbf8f0'],
    [340, 196, '#ff8fb5'],
    [366, 210, '#fbf8f0'],
    [120, 168, '#fbf8f0'],
    [280, 176, '#ffd95e'],
  ];
  for (const [x, y, color] of confetti) rect(ctx, x, y, 2, 2, color);

  drawPews(ctx, w);
  drawGarlandArch(ctx);
  drawAltar(ctx);
}

function drawRocketCabin(ctx: Ctx, w: number, h: number): void {
  // Rocket cabin walls and ceiling.
  rect(ctx, 0, 0, w, h, '#1c2742');
  rect(ctx, 0, 0, w, 14, '#10182c');
  for (let x = 0; x < w; x += 64) {
    rect(ctx, x, 14, 2, 112, '#26355a');
    rect(ctx, x + 8, 20, 2, 2, '#8f96a8');
    rect(ctx, x + 8, 116, 2, 2, '#8f96a8');
  }
  for (const lx of [64, 184, 304]) {
    rect(ctx, lx, 4, 26, 5, '#fff6d8');
    rect(ctx, lx + 4, 9, 18, 2, '#ffd95e');
  }

  // Floor beside the dialogue box.
  rect(ctx, 0, 124, w, 4, '#8f96a8');
  rect(ctx, 0, 128, w, h - 128, '#10182c');
  rect(ctx, 0, 128, w, 3, '#26355a');
  for (let x = 0; x < w; x += 48) rect(ctx, x, 132, 2, h - 132, '#1c2742');

  // Arched cockpit window with outer space, stars and Paris on Earth.
  archShape(ctx, 246, 6, 160, 108, '#c2c8d6', 7);
  archShape(ctx, 246, 12, 146, 94, '#0b1026', 0);
  const stars: ReadonlyArray<[number, number, string]> = [
    [190, 24, '#fbf8f0'],
    [212, 36, '#ffd95e'],
    [244, 20, '#fbf8f0'],
    [266, 32, '#7fb7ee'],
    [286, 22, '#ffd95e'],
    [302, 42, '#fbf8f0'],
    [184, 54, '#7fb7ee'],
    [206, 64, '#fbf8f0'],
    [284, 58, '#ffd95e'],
    [302, 70, '#fbf8f0'],
    [262, 46, '#7fb7ee'],
    [228, 50, '#fbf8f0'],
  ];
  for (const [sx, sy, color] of stars) rect(ctx, sx, sy, 2, 2, color);
  ctx.save();
  ctx.beginPath();
  ctx.rect(175, 48, 142, 54);
  ctx.clip();
  pixelCircle(ctx, 246, 132, 58, '#3f7cc9', 2);
  pixelCircle(ctx, 214, 122, 16, '#3f9457', 2);
  pixelCircle(ctx, 282, 128, 18, '#58b86a', 2);
  pixelCircle(ctx, 252, 142, 14, '#3f9457', 2);
  // Eiffel tower silhouette on the horizon: next stop, Paris.
  ctx.fillStyle = '#1f1830';
  ctx.beginPath();
  ctx.moveTo(246, 56);
  ctx.lineTo(251, 76);
  ctx.lineTo(249, 88);
  ctx.lineTo(256, 102);
  ctx.lineTo(236, 102);
  ctx.lineTo(243, 88);
  ctx.lineTo(241, 76);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 241, 82, 10, 2, '#1f1830');
  rect(ctx, 239, 94, 14, 2, '#1f1830');
  ctx.restore();
  rect(ctx, 176, 100, 140, 3, '#4b5a7a');
  rect(ctx, 296, 22, 4, 58, '#5b6a8c');

  // Cabin sign.
  rect(ctx, 10, 12, 134, 20, '#2b2140');
  rect(ctx, 12, 14, 130, 16, '#ffd95e');
  rect(ctx, 14, 16, 126, 12, '#34426b');
  ctx.font = 'bold 7px Verdana, Geneva, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6d8';
  ctx.fillText('FUSÉE DE PIERRE', 77, 23);

  // Destination plaque on the right wall: Paris.
  rect(ctx, 338, 26, 38, 28, '#2b2140');
  rect(ctx, 340, 28, 34, 24, '#3f7cc9');
  ctx.font = 'bold 6px Verdana, Geneva, sans-serif';
  ctx.fillStyle = '#fff6d8';
  ctx.fillText('PARIS', 357, 36);
  ctx.fillStyle = '#ffd95e';
  ctx.fillText('→', 357, 45);

  // Control desk behind the crew.
  rect(ctx, 0, 112, w, 16, '#2b3552');
  rect(ctx, 0, 112, w, 3, '#46557c');
  rect(ctx, 0, 126, w, 2, '#10182c');
  const panel = (x: number, ww: number): void => {
    rect(ctx, x, 115, ww, 9, '#1f1830');
    rect(ctx, x + 2, 117, Math.floor(ww * 0.45), 5, '#4ff0e0');
    for (let i = 0; i < 3; i++) {
      rect(ctx, x + Math.floor(ww * 0.55) + i * 5, 117, 3, 3, ['#ff8a3d', '#ffd95e', '#e02358'][i]);
    }
  };
  panel(12, 62);
  panel(86, 46);
  panel(252, 52);
  panel(314, 58);
}

export function generateCutsceneTextures(scene: Phaser.Scene, signText: string): void {
  if (!scene.textures.exists(CUTSCENE_TEXTURES.mariage)) {
    createLogicalCanvasTexture(scene, CUTSCENE_TEXTURES.mariage, VIEW_W, VIEW_H, (ctx, w, h) => drawMariage(ctx, w, h, signText));
  }
  if (!scene.textures.exists(CUTSCENE_TEXTURES.rocketCabin)) {
    createLogicalCanvasTexture(scene, CUTSCENE_TEXTURES.rocketCabin, VIEW_W, VIEW_H, drawRocketCabin);
  }
}
