import { createLogicalCanvasTexture } from './canvasHiDpi';
import type Phaser from 'phaser';
import { BACKDROP_THEMES, type BackdropTheme } from './backdrops';
import { TILE } from '../config/constants';

export type LevelTheme = BackdropTheme | 'archive';

export const LEVEL_THEME_IDS: readonly LevelTheme[] = [
  ...BACKDROP_THEMES.map((theme) => theme.id),
  'archive',
];

export interface TilesetPalette {
  groundTop: string;
  groundTopEdge: string;
  groundBody: string;
  groundDark: string;
  groundPattern: string;
  accent: string;
  platform: string;
  platformTop: string;
  platformEdge: string;
  rivet: string;
  brick: string;
  brickLight: string;
  brickDark: string;
  brickLine: string;
  goalBanner: string;
}

export const TILESET_PALETTES: Readonly<Record<LevelTheme, TilesetPalette>> = {
  campus: {
    groundTop: '#9bdc86',
    groundTopEdge: '#c8f0b8',
    groundBody: '#8a5a34',
    groundDark: '#57331a',
    groundPattern: '#a66b45',
    accent: '#ffd95e',
    platform: '#e0704a',
    platformTop: '#ffb08a',
    platformEdge: '#9a3f28',
    rivet: '#ffe0c8',
    brick: '#d0603f',
    brickLight: '#f08a5f',
    brickDark: '#9a3f28',
    brickLine: '#ffd0b8',
    goalBanner: '#36c2b8',
  },
  city: {
    groundTop: '#ffd08a',
    groundTopEdge: '#fff0c8',
    groundBody: '#5b4a8a',
    groundDark: '#3b2d63',
    groundPattern: '#7a68ad',
    accent: '#ff7a8a',
    platform: '#e02358',
    platformTop: '#ff8fa8',
    platformEdge: '#7a1a36',
    rivet: '#fff0c8',
    brick: '#b05a3a',
    brickLight: '#e08a5a',
    brickDark: '#6f341e',
    brickLine: '#ffc8a0',
    goalBanner: '#ffd95e',
  },
  hospital: {
    groundTop: '#b8f1ea',
    groundTopEdge: '#ffffff',
    groundBody: '#8fd4cc',
    groundDark: '#5fa89a',
    groundPattern: '#a9e0dc',
    accent: '#ff7a7a',
    platform: '#ff8f7a',
    platformTop: '#ffc2b5',
    platformEdge: '#b04a3a',
    rivet: '#fbf8f0',
    brick: '#4bb8b0',
    brickLight: '#7fd8d0',
    brickDark: '#2f8a82',
    brickLine: '#e4fbf8',
    goalBanner: '#ff8f7a',
  },
  bank: {
    groundTop: '#ffe08a',
    groundTopEdge: '#fff6c8',
    groundBody: '#3f6b55',
    groundDark: '#24453a',
    groundPattern: '#4f8068',
    accent: '#ffd95e',
    platform: '#c28f22',
    platformTop: '#ffe08a',
    platformEdge: '#7a5a16',
    rivet: '#fff6d8',
    brick: '#2f6b55',
    brickLight: '#4f8f73',
    brickDark: '#1c4336',
    brickLine: '#ffd95e',
    goalBanner: '#ffd95e',
  },
  tower: {
    groundTop: '#e6c8f2',
    groundTopEdge: '#f8e6ff',
    groundBody: '#6b5a9e',
    groundDark: '#463873',
    groundPattern: '#8a76c4',
    accent: '#ffc84a',
    platform: '#b04a9a',
    platformTop: '#f08ad8',
    platformEdge: '#6a1f5a',
    rivet: '#fff0c8',
    brick: '#7a68ad',
    brickLight: '#a48fd6',
    brickDark: '#4b3d78',
    brickLine: '#ffe08a',
    goalBanner: '#e02358',
  },
  highway: {
    groundTop: '#ffd95e',
    groundTopEdge: '#fff2b0',
    groundBody: '#5c647a',
    groundDark: '#3a4054',
    groundPattern: '#727b94',
    accent: '#ff8a3d',
    platform: '#ff8a3d',
    platformTop: '#ffd0a8',
    platformEdge: '#9a4a1f',
    rivet: '#fff0c8',
    brick: '#3f7cc9',
    brickLight: '#7fb7ee',
    brickDark: '#27447f',
    brickLine: '#e4f4fc',
    goalBanner: '#ffd95e',
  },
  airport: {
    groundTop: '#cdeeff',
    groundTopEdge: '#ffffff',
    groundBody: '#8fb8d8',
    groundDark: '#5f86a8',
    groundPattern: '#a9cbe6',
    accent: '#ffd95e',
    platform: '#e02358',
    platformTop: '#ff9ab5',
    platformEdge: '#7a1a36',
    rivet: '#fbf8f0',
    brick: '#3f6b9e',
    brickLight: '#7fa8d0',
    brickDark: '#274874',
    brickLine: '#e4f4fc',
    goalBanner: '#3f7cc9',
  },
  launchpad: {
    groundTop: '#d6dde8',
    groundTopEdge: '#ffffff',
    groundBody: '#5a647a',
    groundDark: '#3a4258',
    groundPattern: '#727d96',
    accent: '#ff8a3d',
    platform: '#e02358',
    platformTop: '#ff9ab5',
    platformEdge: '#7a1a36',
    rivet: '#ffe0c8',
    brick: '#3f4c6b',
    brickLight: '#6f7ea8',
    brickDark: '#252f4a',
    brickLine: '#ffd95e',
    goalBanner: '#e02358',
  },
  gare: {
    groundTop: '#ffb46b',
    groundTopEdge: '#ffe0b8',
    groundBody: '#4a6a8a',
    groundDark: '#324a66',
    groundPattern: '#6284a8',
    accent: '#ffd95e',
    platform: '#3f8a6b',
    platformTop: '#7adba8',
    platformEdge: '#24453a',
    rivet: '#fff0c8',
    brick: '#b05a32',
    brickLight: '#e08a58',
    brickDark: '#6f3418',
    brickLine: '#ffd8a8',
    goalBanner: '#ffd95e',
  },
  castel: {
    groundTop: '#ffe08a',
    groundTopEdge: '#fff4c8',
    groundBody: '#cdb48f',
    groundDark: '#8f7a56',
    groundPattern: '#bca27e',
    accent: '#7a68ad',
    platform: '#7a68ad',
    platformTop: '#c4b2ea',
    platformEdge: '#463873',
    rivet: '#ffd95e',
    brick: '#c9b28e',
    brickLight: '#eddcb8',
    brickDark: '#8f7a56',
    brickLine: '#7a68ad',
    goalBanner: '#e02358',
  },
  amphi: {
    groundTop: '#7ad1a0',
    groundTopEdge: '#b8f0cc',
    groundBody: '#c98a4b',
    groundDark: '#93603a',
    groundPattern: '#b0713a',
    accent: '#36c2b8',
    platform: '#36c2b8',
    platformTop: '#a5f7ee',
    platformEdge: '#1f7a73',
    rivet: '#fbf8f0',
    brick: '#2f6b55',
    brickLight: '#4f9478',
    brickDark: '#1c4336',
    brickLine: '#fbf8f0',
    goalBanner: '#ffd95e',
  },
  bloc: {
    groundTop: '#e4f8f6',
    groundTopEdge: '#ffffff',
    groundBody: '#7fc9c4',
    groundDark: '#4f9a95',
    groundPattern: '#9ad9d5',
    accent: '#ff8fa8',
    platform: '#ff8fa8',
    platformTop: '#ffd8e2',
    platformEdge: '#b04a6a',
    rivet: '#fbf8f0',
    brick: '#5288c4',
    brickLight: '#8fb8e8',
    brickDark: '#2b5a99',
    brickLine: '#e4f4fc',
    goalBanner: '#36c2b8',
  },
  datacenter: {
    groundTop: '#4ff0e0',
    groundTopEdge: '#d0fffa',
    groundBody: '#2b3040',
    groundDark: '#181d2c',
    groundPattern: '#3a4560',
    accent: '#ff4fa2',
    platform: '#a21440',
    platformTop: '#ff6fb0',
    platformEdge: '#5b0a24',
    rivet: '#4ff0e0',
    brick: '#27447f',
    brickLight: '#3f7cc9',
    brickDark: '#16294f',
    brickLine: '#4ff0e0',
    goalBanner: '#a21440',
  },
  trone: {
    groundTop: '#e6c8f2',
    groundTopEdge: '#f8e6ff',
    groundBody: '#6b5a9e',
    groundDark: '#463873',
    groundPattern: '#8a76c4',
    accent: '#ffc84a',
    platform: '#c28f22',
    platformTop: '#ffe08a',
    platformEdge: '#7a5a16',
    rivet: '#fff6d8',
    brick: '#7a5a9e',
    brickLight: '#a48fd6',
    brickDark: '#4b3d78',
    brickLine: '#ffe08a',
    goalBanner: '#e02358',
  },
  wc: {
    groundTop: '#fbf8f0',
    groundTopEdge: '#ffffff',
    groundBody: '#8fd4d0',
    groundDark: '#5fa8a4',
    groundPattern: '#a9e4e0',
    accent: '#3f7cc9',
    platform: '#3f7cc9',
    platformTop: '#a9d4ff',
    platformEdge: '#27447f',
    rivet: '#fbf8f0',
    brick: '#8fd4d0',
    brickLight: '#c8f1ee',
    brickDark: '#5fa8a4',
    brickLine: '#3f7cc9',
    goalBanner: '#3f7cc9',
  },
  rocket: {
    groundTop: '#4b6a9a',
    groundTopEdge: '#b8d4ff',
    groundBody: '#25284a',
    groundDark: '#14162e',
    groundPattern: '#3a3f6b',
    accent: '#47e58f',
    platform: '#7c3fc4',
    platformTop: '#c59bff',
    platformEdge: '#3b1b6e',
    rivet: '#47e58f',
    brick: '#3f5f96',
    brickLight: '#6d8fc7',
    brickDark: '#22365e',
    brickLine: '#b8d4ff',
    goalBanner: '#47e58f',
  },
  train: {
    groundTop: '#c9d9ec',
    groundTopEdge: '#ffffff',
    groundBody: '#3e5c82',
    groundDark: '#263a58',
    groundPattern: '#56779f',
    accent: '#ffd95e',
    platform: '#d9822b',
    platformTop: '#ffd0a0',
    platformEdge: '#7a4414',
    rivet: '#fff6d8',
    brick: '#4a6a8f',
    brickLight: '#7a9cc4',
    brickDark: '#2e4666',
    brickLine: '#d6e8fb',
    goalBanner: '#36c2b8',
  },
  archive: {
    groundTop: '#ffd95e',
    groundTopEdge: '#fff4b8',
    groundBody: '#3a3555',
    groundDark: '#221e36',
    groundPattern: '#514a74',
    accent: '#4ff0e0',
    platform: '#26b8c4',
    platformTop: '#9bf7ee',
    platformEdge: '#0f6a74',
    rivet: '#ffffff',
    brick: '#8a5a34',
    brickLight: '#c98a4b',
    brickDark: '#57331a',
    brickLine: '#ffd95e',
    goalBanner: '#4ff0e0',
  },
};

export const SHARED_TILES = {
  question: 'lvl-question',
  questionUsed: 'lvl-question-used',
  spikes: 'lvl-spikes',
  goal: 'lvl-goal',
} as const;

export function levelTileKey(
  theme: LevelTheme,
  kind: 'ground-top' | 'ground' | 'platform' | 'brick',
): string {
  return `lvl-${theme}-${kind}`;
}

function canvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  createLogicalCanvasTexture(scene, key, width, height, (ctx) => draw(ctx));
}

function fill(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawGround(ctx: CanvasRenderingContext2D, p: TilesetPalette, top: boolean): void {
  fill(ctx, p.groundBody, 0, 0, TILE, TILE);
  // tech pattern: panels + studs
  fill(ctx, p.groundPattern, 2, 10, 8, 1);
  fill(ctx, p.groundPattern, 14, 10, 8, 1);
  fill(ctx, p.groundPattern, 2, 18, 8, 1);
  fill(ctx, p.groundPattern, 14, 18, 8, 1);
  fill(ctx, p.groundDark, 11, 8, 2, 16);
  fill(ctx, p.groundDark, 0, TILE - 2, TILE, 2);
  fill(ctx, p.groundDark, TILE - 2, 0, 2, TILE);
  fill(ctx, p.accent, 3, 13, 2, 2);
  fill(ctx, p.accent, 19, 21, 2, 2);
  if (top) {
    fill(ctx, p.groundTop, 0, 0, TILE, 7);
    fill(ctx, p.groundTopEdge, 0, 0, TILE, 2);
    fill(ctx, p.groundDark, 0, 7, TILE, 2);
    // hanging accents (like little circuit pins / grass)
    for (let x = 2; x < TILE; x += 6) fill(ctx, p.groundTop, x, 9, 2, 3);
  }
}

function drawPlatform(ctx: CanvasRenderingContext2D, p: TilesetPalette): void {
  fill(ctx, p.platformEdge, 0, 0, TILE, TILE);
  fill(ctx, p.platform, 2, 2, TILE - 4, TILE - 4);
  fill(ctx, p.platformTop, 2, 2, TILE - 4, 4);
  fill(ctx, p.platformEdge, 2, TILE - 5, TILE - 4, 3);
  fill(ctx, p.rivet, 4, 9, 3, 3);
  fill(ctx, p.rivet, TILE - 7, 9, 3, 3);
  fill(ctx, p.rivet, 11, 10, 2, 6);
  fill(ctx, p.platformEdge, 5, 16, TILE - 10, 1);
}

function drawBrick(ctx: CanvasRenderingContext2D, p: TilesetPalette): void {
  fill(ctx, p.brick, 0, 0, TILE, TILE);
  // brick rows with highlight & mortar
  for (const y of [0, 8, 16]) {
    fill(ctx, p.brickLine, 0, y, TILE, 1);
    fill(ctx, p.brickDark, 0, y + 7, TILE, 1);
  }
  fill(ctx, p.brickLight, 1, 1, TILE - 2, 2);
  fill(ctx, p.brickDark, 0, TILE - 1, TILE, 1);
  fill(ctx, p.brickDark, 11, 0, 1, 7);
  fill(ctx, p.brickDark, 4, 8, 1, 7);
  fill(ctx, p.brickDark, 17, 8, 1, 7);
  fill(ctx, p.brickDark, 11, 16, 1, 7);
  fill(ctx, p.brickLine, 13, 12, 2, 2);
}

function drawQuestion(ctx: CanvasRenderingContext2D, used: boolean): void {
  const gold = used ? '#c28f22' : '#ffd95e';
  const bright = used ? '#8a6a1a' : '#fff2b0';
  const shade = used ? '#7a5a16' : '#c28f22';
  fill(ctx, '#1f1830', 0, 0, TILE, TILE);
  fill(ctx, gold, 1, 1, TILE - 2, TILE - 2);
  fill(ctx, bright, 2, 2, TILE - 4, 2);
  fill(ctx, shade, 2, TILE - 4, TILE - 4, 2);
  // screen
  const screen = used ? '#34426b' : '#27447f';
  fill(ctx, screen, 4, 4, 16, 15);
  fill(ctx, used ? '#5b6a8c' : '#4f8fe0', 4, 4, 16, 2);
  // corner leds
  fill(ctx, used ? '#5b6a8c' : '#47e58f', 2, 2, 2, 2);
  fill(ctx, used ? '#5b6a8c' : '#ffd95e', TILE - 4, 2, 2, 2);
  if (!used) {
    // "?" on the terminal screen (cream pixels)
    const q = '#fff6d8';
    fill(ctx, q, 9, 6, 6, 2);
    fill(ctx, q, 14, 8, 2, 2);
    fill(ctx, q, 12, 10, 3, 2);
    fill(ctx, q, 11, 12, 2, 2);
    fill(ctx, q, 11, 15, 2, 2);
  } else {
    fill(ctx, '#9aa3b8', 8, 10, 8, 2);
  }
}

function drawSpikes(ctx: CanvasRenderingContext2D): void {
  fill(ctx, '#39324f', 0, TILE - 5, TILE, 5);
  fill(ctx, '#8f96a8', 0, TILE - 5, TILE, 1);
  fill(ctx, '#1f1830', 0, TILE - 1, TILE, 1);
  for (let i = 0; i < 4; i++) {
    const x = i * 6 + 2;
    const h = [10, 16, 16, 10][i];
    for (let row = 0; row < h; row++) {
      const w = Math.max(1, Math.round(((row + 1) / h) * 6));
      fill(ctx, '#1f1830', x + Math.floor((6 - w) / 2), TILE - 5 - row, w, 1);
    }
    fill(ctx, '#ff5c7a', x + 1, TILE - 5 - Math.floor(h / 2), 1, Math.floor(h / 2) - 1);
    fill(ctx, '#fbf8f0', x + 1, TILE - 5 - h + 2, 1, 2);
  }
}

function drawGoal(ctx: CanvasRenderingContext2D): void {
  // Base
  fill(ctx, '#8f96a8', 2, 110, 20, 10);
  fill(ctx, '#c2c8d6', 2, 110, 20, 2);
  fill(ctx, '#1f1830', 2, 118, 20, 2);
  // Pole
  fill(ctx, '#1f1830', 10, 8, 4, 104);
  fill(ctx, '#fbf8f0', 11, 10, 2, 100);
  // Top ball
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (dx * dx + dy * dy <= 16) {
        fill(ctx, dx + dy < -1 ? '#fff0c8' : '#ffc84a', 12 + dx, 8 + dy, 1, 1);
      }
    }
  }
}

export function generateLevelTilesetTextures(scene: Phaser.Scene): void {
  for (const theme of LEVEL_THEME_IDS) {
    const p = TILESET_PALETTES[theme];
    canvasTexture(scene, levelTileKey(theme, 'ground-top'), TILE, TILE, (ctx) =>
      drawGround(ctx, p, true),
    );
    canvasTexture(scene, levelTileKey(theme, 'ground'), TILE, TILE, (ctx) =>
      drawGround(ctx, p, false),
    );
    canvasTexture(scene, levelTileKey(theme, 'platform'), TILE, TILE, (ctx) =>
      drawPlatform(ctx, p),
    );
    canvasTexture(scene, levelTileKey(theme, 'brick'), TILE, TILE, (ctx) =>
      drawBrick(ctx, p),
    );
  }
  canvasTexture(scene, SHARED_TILES.question, TILE, TILE, (ctx) => drawQuestion(ctx, false));
  canvasTexture(scene, SHARED_TILES.questionUsed, TILE, TILE, (ctx) => drawQuestion(ctx, true));
  canvasTexture(scene, SHARED_TILES.spikes, TILE, TILE, drawSpikes);
  canvasTexture(scene, SHARED_TILES.goal, TILE, 120, (ctx) => drawGoal(ctx));
}
