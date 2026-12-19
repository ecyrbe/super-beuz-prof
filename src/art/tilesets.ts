import type Phaser from 'phaser';
import { PALETTE } from '../config/palette';
import { TILE } from '../config/constants';

export const LEVEL_TILES = {
  groundTop: 'tile-ground-top',
  ground: 'tile-ground',
  brick: 'tile-brick',
  question: 'tile-question',
  questionUsed: 'tile-question-used',
  spikes: 'tile-spikes',
  goal: 'goal-flag',
} as const;

const P = PALETTE;

function canvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
}

function fill(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawDirt(ctx: CanvasRenderingContext2D, top: number): void {
  const base = P.C;
  const dark = P.c;
  const light = P.R;
  fill(ctx, base, 0, top, TILE, TILE - top);
  // checker shading
  fill(ctx, '#96602f', 0, top, 12, 12);
  fill(ctx, '#96602f', 12, top + 12, 12, 12);
  // pebbles
  fill(ctx, dark, 4, top + 6, 3, 2);
  fill(ctx, light, 16, top + 4, 2, 2);
  fill(ctx, dark, 15, top + 15, 3, 2);
  fill(ctx, light, 6, top + 17, 2, 2);
  fill(ctx, dark, 20, top + 9, 2, 2);
  // bottom shadow
  fill(ctx, P.r, 0, TILE - 2, TILE, 2);
}

export function generateTilesetTextures(scene: Phaser.Scene): void {
  canvasTexture(scene, LEVEL_TILES.ground, TILE, TILE, (ctx) => {
    drawDirt(ctx, 0);
  });

  canvasTexture(scene, LEVEL_TILES.groundTop, TILE, TILE, (ctx) => {
    drawDirt(ctx, 0);
    // grass cap
    fill(ctx, '#7cc96d', 0, 0, TILE, 8);
    fill(ctx, '#9bdc86', 0, 0, TILE, 2);
    fill(ctx, '#5fae5a', 0, 6, TILE, 3);
    // grass blades drooping
    fill(ctx, '#7cc96d', 2, 9, 3, 2);
    fill(ctx, '#7cc96d', 10, 9, 2, 3);
    fill(ctx, '#7cc96d', 18, 9, 3, 2);
  });

  canvasTexture(scene, LEVEL_TILES.brick, TILE, TILE, (ctx) => {
    fill(ctx, P.C, 0, 0, TILE, TILE);
    // mortar rows + highlight rows
    for (const y of [0, 8, 16]) {
      fill(ctx, '#edc07a', 0, y, TILE, 1);
      fill(ctx, '#8a5a34', 0, y + 7, TILE, 1);
    }
    fill(ctx, '#8a5a34', 0, TILE - 1, TILE, 1);
    // vertical joints (staggered)
    fill(ctx, '#8a5a34', 11, 0, 1, 7);
    fill(ctx, '#8a5a34', 4, 8, 1, 7);
    fill(ctx, '#8a5a34', 17, 8, 1, 7);
    fill(ctx, '#8a5a34', 11, 16, 1, 7);
  });

  canvasTexture(scene, LEVEL_TILES.question, TILE, TILE, (ctx) => {
    const body = P.O;
    const light = '#ffe08a';
    const shade = P.o;
    fill(ctx, body, 0, 0, TILE, TILE);
    fill(ctx, light, 0, 0, TILE, 2);
    fill(ctx, light, 0, 0, 2, TILE);
    fill(ctx, shade, 0, TILE - 3, TILE, 3);
    fill(ctx, shade, TILE - 3, 0, 3, TILE);
    for (const [dx, dy] of [[1, 1], [20, 1], [1, 20], [20, 20]] as const) {
      fill(ctx, P.K, dx, dy, 3, 3);
    }
    // '?' glyph (8 wide x 12 tall) offset (8, 6)
    const gx = 8;
    const gy = 6;
    const q = P.K;
    fill(ctx, q, gx + 2, gy + 0, 4, 2);
    fill(ctx, q, gx + 0, gy + 2, 2, 2);
    fill(ctx, q, gx + 6, gy + 2, 2, 3);
    fill(ctx, q, gx + 5, gy + 5, 2, 2);
    fill(ctx, q, gx + 3, gy + 7, 3, 2);
    fill(ctx, q, gx + 3, gy + 11, 3, 2);
  });

  canvasTexture(scene, LEVEL_TILES.questionUsed, TILE, TILE, (ctx) => {
    const body = P.o;
    fill(ctx, body, 0, 0, TILE, TILE);
    fill(ctx, '#d8a83a', 0, 0, TILE, 2);
    fill(ctx, '#8f6b1a', 0, TILE - 3, TILE, 3);
    fill(ctx, '#8f6b1a', TILE - 3, 0, 3, TILE);
    for (const [dx, dy] of [[1, 1], [20, 1], [1, 20], [20, 20]] as const) {
      fill(ctx, '#7a5a16', dx, dy, 3, 3);
    }
  });

  canvasTexture(scene, LEVEL_TILES.spikes, TILE, TILE, (ctx) => {
    // base plate
    fill(ctx, P.g, 0, TILE - 4, TILE, 4);
    fill(ctx, P.G, 0, TILE - 4, TILE, 1);
    fill(ctx, P.K, 0, TILE - 1, TILE, 1);
    // four spikes
    for (let i = 0; i < 4; i++) {
      const x = i * 6 + 2;
      const H = [10, 16, 16, 10][i];
      for (let row = 0; row < H; row++) {
        const w = Math.max(1, Math.round(((row + 1) / H) * 6));
        fill(ctx, P.K, x + Math.floor((6 - w) / 2) - 1 + 1, TILE - 4 - row - 1, w, 1);
      }
      fill(ctx, P.W, x + 1, TILE - 4 - Math.floor(H / 2), 1, Math.floor(H / 2) - 1);
    }
  });

  // Goal flag: 24x120, pole + pennant + base
  canvasTexture(scene, LEVEL_TILES.goal, TILE, 120, (ctx) => {
    // base
    fill(ctx, P.g, 2, 110, 20, 10);
    fill(ctx, P.G, 2, 110, 20, 2);
    fill(ctx, P.K, 2, 118, 20, 2);
    // pole
    fill(ctx, P.K, 10, 8, 4, 104);
    fill(ctx, P.W, 11, 10, 2, 100);
    // top ball
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (dx * dx + dy * dy <= 16) {
          fill(ctx, dx + dy < -1 ? '#ffe08a' : P.O, 12 + dx, 8 + dy, 1, 1);
        }
      }
    }
    // pennant flying left
    fill(ctx, P.A, 2, 15, 9, 24);
    fill(ctx, P.A, 4, 12, 7, 4);
    fill(ctx, P.A, 4, 38, 7, 4);
    fill(ctx, '#2b9a92', 2, 35, 9, 4);
    // emblem
    fill(ctx, P.O, 5, 22, 4, 10);
    fill(ctx, P.O, 3, 25, 8, 4);
  });
}
