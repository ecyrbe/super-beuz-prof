import { createLogicalCanvasTexture } from './canvasHiDpi';
import type Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';

const OUTDOOR_THEMES = [
  'campus',
  'city',
  'hospital',
  'bank',
  'tower',
  'highway',
  'airport',
  'launchpad',
  'gare',
  'castel',
] as const;
type OutdoorTheme = (typeof OUTDOOR_THEMES)[number];

const INTERIOR_THEMES = ['amphi', 'bloc', 'datacenter', 'trone', 'wc', 'rocket', 'train'] as const;
type InteriorTheme = (typeof INTERIOR_THEMES)[number];

export type BackdropTheme = OutdoorTheme | InteriorTheme;

export interface BackdropThemeInfo {
  id: BackdropTheme;
  label: string;
}

export const BACKDROP_THEMES: readonly BackdropThemeInfo[] = [
  { id: 'campus', label: 'Campus de Centrale Nantes' },
  { id: 'city', label: 'Ville' },
  { id: 'hospital', label: 'CHU de Nantes — hôpital' },
  { id: 'bank', label: 'Banque et tours' },
  { id: 'tower', label: 'Tour de La Blondasse' },
  { id: 'highway', label: 'Autoroute — direction Lyon' },
  { id: 'airport', label: 'Aéroport de Lyon' },
  { id: 'launchpad', label: 'Pas de tir — base de lancement de Pierre' },
  { id: 'gare', label: 'Gare Montparnasse — Paris vers Nantes' },
  { id: 'castel', label: 'Château de Châteaubriant' },
  { id: 'amphi', label: 'Amphi — salle de cours (intérieur)' },
  { id: 'bloc', label: 'Bloc opératoire (intérieur)' },
  { id: 'datacenter', label: 'Centre de données (intérieur)' },
  { id: 'trone', label: 'Salle du trône (intérieur)' },
  { id: 'wc', label: 'WC — « le trône » (intérieur)' },
  { id: 'rocket', label: 'Fusée de Pierre — soute spatiale' },
  { id: 'train', label: 'TGV — intérieur du train' },
];

function isOutdoorTheme(theme: BackdropTheme): theme is OutdoorTheme {
  return (OUTDOOR_THEMES as readonly string[]).includes(theme);
}

export const FAR_LAYER_WIDTH = 768;

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pixelCircle(ctx: Ctx, cx: number, cy: number, r: number, color: string, cell = 2): void {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y += cell) {
    for (let x = -r; x <= r; x += cell) {
      if (x * x + y * y <= r * r) {
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), cell, cell);
      }
    }
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloud(ctx: Ctx, x: number, y: number, w: number, body: string, shade: string): void {
  const h = Math.max(10, Math.round(w * 0.3));
  rect(ctx, x + w * 0.2, y, w * 0.6, h * 0.6, body);
  rect(ctx, x + w * 0.08, y + h * 0.3, w * 0.84, h * 0.5, body);
  rect(ctx, x, y + h * 0.55, w, h * 0.32, body);
  rect(ctx, x + w * 0.06, y + h * 0.85, w * 0.88, h * 0.15, shade);
}

function windows(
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

function tree(ctx: Ctx, x: number, baseY: number, size: number, leaf: string, leafLight: string, leafShade: string): void {
  rect(ctx, x - 2, baseY - size, 4, size, '#8a5a34');
  pixelCircle(ctx, x, baseY - size - size * 0.4, size * 0.62, leafShade);
  pixelCircle(ctx, x - 1, baseY - size - size * 0.5, size * 0.5, leaf);
  pixelCircle(ctx, x - size * 0.22, baseY - size - size * 0.66, size * 0.24, leafLight);
}

function steppedRoof(ctx: Ctx, cx: number, topY: number, baseY: number, baseHalfW: number, color: string, step = 4): void {
  for (let y = topY; y < baseY; y += step) {
    const half = Math.max(2, baseHalfW * ((y - topY) / Math.max(1, baseY - topY)));
    rect(ctx, cx - half, y, half * 2, step, color);
  }
}

function drawSky(ctx: Ctx, theme: BackdropTheme, w: number, h: number): void {
  if (!isOutdoorTheme(theme)) {
    drawInteriorWall(ctx, theme, w, h);
    return;
  }
  const bands = skyBands[theme];
  rect(ctx, 0, 0, w, h, bands[2]);
  rect(ctx, 0, 0, w, Math.round(h * 0.68), bands[1]);
  rect(ctx, 0, 0, w, Math.round(h * 0.36), bands[0]);

  const sun = suns[theme];
  pixelCircle(ctx, sun.x, sun.y, sun.r + 6, sun.halo, 4);
  pixelCircle(ctx, sun.x, sun.y, sun.r, sun.color, 4);

  for (const [x, y, cw] of cloudsFor(theme)) {
    cloud(ctx, x, y, cw, cloudColors[theme][0], cloudColors[theme][1]);
  }
}

const skyBands: Record<OutdoorTheme, [string, string, string]> = {
  campus: ['#8ed3f5', '#bfe7fb', '#e9f8ff'],
  city: ['#ffcf96', '#ffe3bd', '#fff2dd'],
  hospital: ['#9fe3dc', '#c8f3ef', '#ecfbfa'],
  bank: ['#93c4f4', '#bcdafb', '#e6f2ff'],
  tower: ['#f4bfb2', '#fad9cf', '#fdeee6'],
  highway: ['#86c9ef', '#b9e1f8', '#e6f5ff'],
  airport: ['#78c4ec', '#b1e1f8', '#e4f6ff'],
  launchpad: ['#5aa7dd', '#9fd2ef', '#ffe2b8'],
  gare: ['#8ecdf2', '#bfe4fa', '#e9f6ff'],
  castel: ['#9fd4f2', '#c9e8fa', '#edf8ff'],
};

const suns: Record<OutdoorTheme, { x: number; y: number; r: number; color: string; halo: string }> = {
  campus: { x: 322, y: 38, r: 18, color: '#ffe27a', halo: '#fff2b8' },
  city: { x: 66, y: 46, r: 22, color: '#ffb85c', halo: '#ffd79a' },
  hospital: { x: 326, y: 42, r: 18, color: '#fff3b0', halo: '#fffbe0' },
  bank: { x: 70, y: 42, r: 18, color: '#fff1a8', halo: '#fff9d6' },
  tower: { x: 318, y: 38, r: 16, color: '#fff6d8', halo: '#fffbe9' },
  highway: { x: 318, y: 36, r: 18, color: '#ffe27a', halo: '#fff2b8' },
  airport: { x: 70, y: 40, r: 18, color: '#fff3b0', halo: '#fffbe0' },
  launchpad: { x: 638, y: 44, r: 20, color: '#ffe27a', halo: '#fff2b8' },
  gare: { x: 322, y: 38, r: 18, color: '#fff1a8', halo: '#fff9d6' },
  castel: { x: 80, y: 38, r: 18, color: '#ffe98a', halo: '#fff4c2' },
};

const cloudColors: Record<OutdoorTheme, [string, string]> = {
  campus: ['#ffffff', '#d5eefb'],
  city: ['#fff6ea', '#f4dcc4'],
  hospital: ['#ffffff', '#d8f1ee'],
  bank: ['#ffffff', '#d6e8fa'],
  tower: ['#fff3ee', '#f3d9d2'],
  highway: ['#ffffff', '#d2ecfa'],
  airport: ['#ffffff', '#d2eefb'],
  launchpad: ['#ffffff', '#d2e8f7'],
  gare: ['#ffffff', '#d6e8fa'],
  castel: ['#ffffff', '#d8edfa'],
};

const cloudsFor = (theme: OutdoorTheme): ReadonlyArray<[number, number, number]> => {
  switch (theme) {
    case 'campus':
      return [
        [30, 30, 64],
        [140, 58, 44],
        [222, 18, 52],
        [300, 92, 38],
      ];
    case 'city':
      return [
        [140, 26, 72],
        [286, 56, 50],
        [300, 16, 40],
      ];
    case 'hospital':
      return [
        [40, 26, 60],
        [170, 52, 46],
        [248, 18, 44],
      ];
    case 'bank':
      return [
        [130, 24, 68],
        [250, 54, 46],
        [296, 20, 42],
      ];
    case 'tower':
      return [
        [36, 32, 58],
        [150, 56, 44],
        [226, 20, 46],
      ];
    case 'highway':
      return [
        [174, 24, 58],
        [48, 56, 42],
        [268, 62, 36],
      ];
    case 'airport':
      return [
        [140, 28, 62],
        [286, 58, 44],
        [24, 66, 36],
      ];
    case 'launchpad':
      return [
        [36, 26, 54],
        [238, 62, 40],
        [500, 24, 58],
        [690, 72, 34],
      ];
    case 'gare':
      return [
        [36, 28, 60],
        [186, 20, 48],
        [290, 60, 40],
      ];
    case 'castel':
      return [
        [40, 30, 62],
        [160, 56, 44],
        [286, 24, 48],
      ];
  }
};

function drawFar(ctx: Ctx, theme: BackdropTheme, w: number, h: number): void {
  switch (theme) {
    case 'campus':
      drawCampus(ctx, w, h);
      break;
    case 'city':
      drawCity(ctx, w, h);
      break;
    case 'hospital':
      drawHospital(ctx, w, h);
      break;
    case 'bank':
      drawBank(ctx, w, h);
      break;
    case 'tower':
      drawTower(ctx, w, h);
      break;
    case 'amphi':
      drawAmphiFar(ctx, w, h);
      break;
    case 'bloc':
      drawBlocFar(ctx, w, h);
      break;
    case 'datacenter':
      drawDatacenterFar(ctx, w, h);
      break;
    case 'trone':
      drawTroneFar(ctx, w, h);
      break;
    case 'highway':
      drawHighway(ctx, w, h);
      break;
    case 'airport':
      drawAirport(ctx, w, h);
      break;
    case 'launchpad':
      drawLaunchpad(ctx, w, h);
      break;
    case 'gare':
      drawGare(ctx, w, h);
      break;
    case 'castel':
      drawCastel(ctx, w, h);
      break;
    case 'wc':
      drawWcFar(ctx, w, h);
      break;
    case 'rocket':
      drawRocketFar(ctx, w, h);
      break;
    case 'train':
      drawTrainFar(ctx, w, h);
      break;
  }
}

// ---------------------------------------------------------------------------
// Interior backdrops: fixed layer = back wall, far layer = furniture/equipment
// ---------------------------------------------------------------------------

function drawInteriorWall(ctx: Ctx, theme: InteriorTheme, w: number, h: number): void {
  switch (theme) {
    case 'amphi':
      drawAmphiWall(ctx, w, h);
      break;
    case 'bloc':
      drawBlocWall(ctx, w, h);
      break;
    case 'datacenter':
      drawDatacenterWall(ctx, w, h);
      break;
    case 'trone':
      drawTroneWall(ctx, w, h);
      break;
    case 'wc':
      drawWcWall(ctx, w, h);
      break;
    case 'rocket':
      drawRocketWall(ctx, w, h);
      break;
    case 'train':
      drawTrainWall(ctx, w, h);
      break;
  }
}

function drawAmphiWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#f6ead0');
  // wood ceiling beam
  rect(ctx, 0, 0, w, 16, '#c98a4b');
  rect(ctx, 0, 0, w, 4, '#e0aa6b');
  rect(ctx, 0, 13, w, 4, '#a86a35');
  // wood wainscot
  rect(ctx, 0, 160, w, h - 160, '#d9a05f');
  rect(ctx, 0, 160, w, 5, '#b97f42');
  for (let x = 0; x < w; x += 32) {
    rect(ctx, x + 14, 170, 3, h - 174, '#bf884a');
  }
  // chalkboard with wooden frame
  const bx = 96;
  const by = 42;
  const bw = 232;
  const bh = 104;
  rect(ctx, bx - 7, by - 7, bw + 14, bh + 14, '#8a5a34');
  rect(ctx, bx - 3, by - 3, bw + 6, bh + 6, '#b9834f');
  rect(ctx, bx, by, bw, bh, '#2f6b55');
  // chalk tray + chalk sticks
  rect(ctx, bx - 7, by + bh + 7, bw + 14, 8, '#8a5a34');
  rect(ctx, bx - 2, by + bh + 5, 20, 4, '#fbf8f0');
  rect(ctx, bx + 24, by + bh + 5, 12, 4, '#ffd95e');
  rect(ctx, bx + 40, by + bh + 5, 16, 4, '#fbf8f0');
  // chalk doodles: graph + curve
  rect(ctx, bx + 22, by + 26, 2, 54, '#fbf8f0');
  rect(ctx, bx + 22, by + 78, 62, 2, '#fbf8f0');
  for (let i = 0; i < 52; i += 2) {
    const yy = by + 62 - Math.round(Math.sin((i / 52) * Math.PI * 1.6) * 26);
    rect(ctx, bx + 28 + i, yy, 3, 2, '#fbf8f0');
  }
  // formula-like dashes
  rect(ctx, bx + 112, by + 24, 34, 3, '#fbf8f0');
  rect(ctx, bx + 120, by + 32, 18, 3, '#fbf8f0');
  rect(ctx, bx + 112, by + 36, 34, 2, '#fbf8f0');
  rect(ctx, bx + 124, by + 46, 10, 3, '#fbf8f0');
  rect(ctx, bx + 112, by + 54, 34, 3, '#fbf8f0');
  rect(ctx, bx + 118, by + 62, 22, 2, '#fbf8f0');
  // geometry circle + dashes
  pixelCircle(ctx, bx + 192, by + 42, 16, '#fbf8f0', 2);
  pixelCircle(ctx, bx + 192, by + 42, 12, '#2f6b55', 2);
  rect(ctx, bx + 172, by + 74, 36, 3, '#fbf8f0');
  rect(ctx, bx + 180, by + 80, 20, 3, '#fbf8f0');
  // wall clock (left)
  pixelCircle(ctx, 60, 60, 16, '#8a5a34', 2);
  pixelCircle(ctx, 60, 60, 12, '#fbf8f0', 2);
  rect(ctx, 59, 51, 2, 10, '#39324f');
  rect(ctx, 60, 59, 8, 2, '#39324f');
  // door (left)
  rect(ctx, 16, 106, 40, 74, '#b9834f');
  rect(ctx, 21, 112, 30, 26, '#fbf8f0');
  rect(ctx, 21, 112, 30, 4, '#8a5a34');
  rect(ctx, 48, 146, 4, 8, '#ffc84a');
  // poster (right)
  const px = w - 42;
  rect(ctx, px, 56, 34, 48, '#fbf8f0');
  rect(ctx, px + 4, 60, 26, 12, '#e02358');
  rect(ctx, px + 4, 76, 18, 4, '#5288c4');
  rect(ctx, px + 4, 84, 22, 4, '#5288c4');
  rect(ctx, px + 4, 92, 14, 4, '#5288c4');
}

function drawBlocWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#e3f4f1');
  // tiled wall grid
  for (let y = 12; y < 150; y += 22) rect(ctx, 0, y, w, 2, '#c2e3de');
  for (let x = 24; x < w; x += 32) rect(ctx, x, 0, 2, 150, '#c2e3de');
  // lower teal tiled band
  rect(ctx, 0, 150, w, h - 150, '#a9d8d3');
  rect(ctx, 0, 150, w, 4, '#7fb8b2');
  for (let x = 16; x < w; x += 32) rect(ctx, x, 154, 2, h - 154, '#8fc4bf');
  // ceiling strip
  rect(ctx, 0, 0, w, 10, '#f6fcfb');
  rect(ctx, 0, 10, w, 3, '#bfe0dc');
  // ceiling lights
  for (let x = 34; x < w - 40; x += 96) {
    rect(ctx, x, 22, 40, 8, '#ffffff');
    rect(ctx, x + 4, 24, 32, 3, '#e4f4fc');
  }
  // X-ray viewer (left)
  const xx = 28;
  const xy = 56;
  rect(ctx, xx - 4, xy - 4, 52, 68, '#8f96a8');
  rect(ctx, xx, xy, 44, 60, '#2a3554');
  pixelCircle(ctx, xx + 22, xy + 26, 15, '#e4f4fc', 2);
  pixelCircle(ctx, xx + 22, xy + 26, 11, '#2a3554', 2);
  for (let i = 0; i < 4; i++) rect(ctx, xx + 12, xy + 8 + i * 12, 20, 3, '#e4f4fc');
  // red cross sign
  rect(ctx, 192, 48, 28, 28, '#fbf8f0');
  rect(ctx, 203, 53, 6, 18, '#e0504a');
  rect(ctx, 197, 59, 18, 6, '#e0504a');
  // schedule whiteboard (right)
  const wx = w - 70;
  const wy = 50;
  rect(ctx, wx, wy, 56, 62, '#fbf8f0');
  rect(ctx, wx, wy, 56, 8, '#36c2b8');
  for (let i = 0; i < 4; i++) {
    rect(ctx, wx + 6, wy + 16 + i * 11, 30, 5, i % 2 === 0 ? '#5288c4' : '#c2c8d6');
    rect(ctx, wx + 42, wy + 16 + i * 11, 8, 5, i === 0 ? '#e02358' : '#a9d8d3');
  }
}

function drawDatacenterWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#cfe4f7');
  // upper wall panels
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x + 8, 12, 32, 36, '#dcecfb');
    rect(ctx, x + 8, 12, 32, 3, '#eaf4fd');
  }
  // ceiling cable tray with colored cables
  rect(ctx, 0, 0, w, 10, '#9fb9d9');
  rect(ctx, 0, 10, w, 3, '#7f9ec7');
  const rng = mulberry32(311);
  for (let x = 6; x < w; x += 14) {
    rect(ctx, x, 3, 8, 4, rng() < 0.5 ? '#36c2b8' : '#5288c4');
  }
  // ceiling light bars
  for (let x = 22; x < w - 30; x += 84) {
    rect(ctx, x, 22, 40, 7, '#ffffff');
    rect(ctx, x + 4, 24, 32, 3, '#e4f4fc');
  }
  // glass partition wall with pale server silhouettes
  rect(ctx, 0, 62, w, 94, '#e8f4fe');
  rect(ctx, 0, 62, w, 4, '#9fb9d9');
  rect(ctx, 0, 151, w, 5, '#9fb9d9');
  for (let x = 10; x < w - 30; x += 62) {
    rect(ctx, x, 86, 40, 64, '#d3e6f8');
    rect(ctx, x + 4, 94, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 106, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 118, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 130, 32, 4, '#bcd6ef');
  }
  for (let x = 40; x < w; x += 62) {
    rect(ctx, x, 62, 5, 94, '#9fb9d9');
    rect(ctx, x + 2, 64, 2, 90, '#eaf5ff');
  }
  // light raised floor tiles
  rect(ctx, 0, 160, w, h - 160, '#dbe9f6');
  rect(ctx, 0, 160, w, 4, '#a6c3e0');
  for (let x = 0; x < w; x += 28) rect(ctx, x, 164, 2, h - 164, '#b9d0e8');
  rect(ctx, 0, 186, w, 3, '#b9d0e8');
}

function drawTroneWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#ddd3ea');
  // stone blocks
  const bw = 46;
  const bh = 24;
  for (let row = 0; row * bh < h; row++) {
    const y = row * bh;
    rect(ctx, 0, y, w, 2, '#bfb1d6');
    const off = row % 2 === 0 ? 0 : Math.floor(bw / 2);
    for (let x = off; x < w; x += bw) rect(ctx, x, y, 2, bh, '#bfb1d6');
  }
  const rng = mulberry32(404);
  for (let row = 0; row * bh < h; row++) {
    const off = row % 2 === 0 ? 0 : Math.floor(bw / 2);
    for (let x = off; x < w + bw; x += bw) {
      if (rng() < 0.4) rect(ctx, x + 2, row * bh + 2, bw - 4, bh - 4, '#d3c6e3');
    }
  }
  // floor strip
  rect(ctx, 0, 168, w, h - 168, '#c4b2d8');
  rect(ctx, 0, 168, w, 4, '#a48fbd');
  // round window with dusk sky
  pixelCircle(ctx, w / 2, 78, 52, '#7a68ad', 4);
  pixelCircle(ctx, w / 2, 78, 44, '#f6c3b4', 4);
  pixelCircle(ctx, w / 2, 78, 30, '#fdeee6', 4);
  rect(ctx, w / 2 - 20, 52, 4, 4, '#fff6d8');
  rect(ctx, w / 2 + 12, 60, 4, 4, '#fff6d8');
  rect(ctx, w / 2 + 22, 86, 4, 4, '#fff6d8');
  rect(ctx, w / 2 - 26, 88, 3, 3, '#fff6d8');
  rect(ctx, w / 2 - 2, 34, 4, 88, '#7a68ad');
  rect(ctx, w / 2 - 44, 76, 88, 4, '#7a68ad');
  // wall torches
  const torch = (x: number) => {
    rect(ctx, x - 3, 96, 6, 18, '#5b4a8a');
    rect(ctx, x - 6, 92, 12, 5, '#ffc84a');
    rect(ctx, x - 4, 82, 8, 12, '#ffc84a');
    rect(ctx, x - 2, 78, 4, 8, '#ffd95e');
    rect(ctx, x - 1, 82, 2, 6, '#fff0c8');
    rect(ctx, x - 7, 86, 3, 4, '#e02358');
    rect(ctx, x + 4, 86, 3, 4, '#e02358');
  };
  torch(92);
  torch(w - 92);
  // pillars
  const pillar = (x: number) => {
    rect(ctx, x, 24, 28, 148, '#b7a4cf');
    rect(ctx, x, 24, 8, 148, '#cbbbe0');
    rect(ctx, x + 20, 24, 8, 148, '#a48fbd');
    rect(ctx, x - 4, 20, 36, 10, '#8a76ab');
    rect(ctx, x - 4, 162, 36, 10, '#8a76ab');
    rect(ctx, x, 60, 28, 8, '#ffc84a');
    rect(ctx, x, 124, 28, 8, '#ffc84a');
  };
  pillar(24);
  pillar(w - 52);
}

function drawAmphiFar(ctx: Ctx, w: number, h: number): void {
  const rows = [
    { y: 130, wood: '#c98a4b', dark: '#a86a35', seat: '#8a5a34' },
    { y: 148, wood: '#d29455', dark: '#b0713a', seat: '#93603a' },
    { y: 166, wood: '#dba05f', dark: '#b97a41', seat: '#9c6740' },
  ];
  const rng = mulberry32(505);
  const aisles = [236, 512];
  for (const row of rows) {
    rect(ctx, 0, row.y, w, 9, row.wood);
    rect(ctx, 0, row.y, w, 3, '#edc07a');
    rect(ctx, 0, row.y + 9, w, 5, row.dark);
    rect(ctx, 0, row.y + 14, w, 4, row.seat);
    for (let x = 8; x < w; x += 26) {
      if (aisles.some((a) => x > a - 20 && x < a + 14)) continue;
      rect(ctx, x, row.y - 8, 14, 10, row.seat);
      rect(ctx, x, row.y - 8, 14, 3, row.wood);
      if (rng() < 0.3) {
        rect(ctx, x + 2, row.y + 1, 8, 2, rng() < 0.5 ? '#fbf8f0' : '#7fb7ee');
      }
    }
  }
  // aisles with stairs
  for (const a of aisles) {
    ctx.clearRect(a - 12, 118, 30, 78);
    for (let y = 124; y < 194; y += 12) {
      rect(ctx, a - 8, y, 22, 4, '#d9b98a');
      rect(ctx, a - 8, y + 4, 22, 2, '#b98f5c');
    }
  }
  // floor strip at bottom
  rect(ctx, 0, h - 14, w, 14, '#b98f5c');
}

function drawBlocFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#bfe0dc');
  rect(ctx, 0, floor, w, 4, '#9fc9c4');
  const station = (cx: number) => {
    // ceiling arm + surgical lamp
    rect(ctx, cx - 4, 0, 8, 26, '#8f96a8');
    rect(ctx, cx - 26, 24, 52, 8, '#8f96a8');
    rect(ctx, cx - 26, 32, 52, 4, '#6f7890');
    pixelCircle(ctx, cx, 42, 24, '#8f96a8', 3);
    pixelCircle(ctx, cx, 42, 18, '#fbf8f0', 3);
    pixelCircle(ctx, cx, 42, 9, '#e4f4fc', 3);
    rect(ctx, cx - 30, 68, 60, 4, '#e4f4fc');
    // operating table with blue drape
    rect(ctx, cx - 62, 142, 124, 10, '#5288c4');
    rect(ctx, cx - 58, 136, 116, 8, '#7fb7ee');
    rect(ctx, cx - 58, 152, 116, 7, '#34426b');
    rect(ctx, cx - 76, 134, 18, 16, '#7fb7ee');
    // pedestal
    rect(ctx, cx - 8, 159, 16, 20, '#4a4e6e');
    rect(ctx, cx - 22, 179, 44, 7, '#39324f');
    // IV stand
    rect(ctx, cx - 94, 96, 4, 84, '#8f96a8');
    rect(ctx, cx - 102, 96, 20, 4, '#8f96a8');
    rect(ctx, cx - 88, 104, 12, 20, '#d9effc');
    rect(ctx, cx - 86, 108, 8, 12, '#7fb7ee');
    // monitor cart
    rect(ctx, cx + 84, 120, 34, 26, '#4a4e6e');
    rect(ctx, cx + 88, 124, 26, 16, '#1f1830');
    rect(ctx, cx + 90, 132, 6, 3, '#47e58f');
    rect(ctx, cx + 98, 132, 6, 3, '#47e58f');
    rect(ctx, cx + 106, 130, 4, 7, '#47e58f');
    rect(ctx, cx + 88, 146, 26, 6, '#8f96a8');
    rect(ctx, cx + 84, 152, 34, 34, '#6f7890');
    rect(ctx, cx + 92, 160, 18, 4, '#8f96a8');
    rect(ctx, cx + 92, 168, 18, 4, '#8f96a8');
  };
  station(190);
  station(580);
  // anesthesia machine between stations
  rect(ctx, 362, 118, 48, 68, '#d6e6ee');
  rect(ctx, 366, 122, 40, 18, '#2a3554');
  rect(ctx, 370, 130, 8, 3, '#47e58f');
  rect(ctx, 380, 128, 8, 5, '#47e58f');
  rect(ctx, 390, 130, 10, 3, '#47e58f');
  rect(ctx, 368, 146, 36, 4, '#a9d8d3');
  rect(ctx, 368, 156, 36, 4, '#a9d8d3');
  rect(ctx, 368, 166, 36, 4, '#a9d8d3');
  rect(ctx, 370, 180, 10, 6, '#39324f');
  rect(ctx, 392, 180, 10, 6, '#39324f');
  // instrument tray
  rect(ctx, 440, 160, 40, 6, '#dbe7ee');
  rect(ctx, 448, 166, 4, 20, '#8f96a8');
  rect(ctx, 468, 166, 4, 20, '#8f96a8');
  rect(ctx, 452, 155, 4, 5, '#e02358');
  rect(ctx, 462, 155, 7, 5, '#fbf8f0');
}

function drawDatacenterFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#cfe1f2');
  rect(ctx, 0, floor, w, 4, '#a9c5e0');
  const rng = mulberry32(606);
  const rackColors: ReadonlyArray<[string, string]> = [
    ['#5c7396', '#44587a'],
    ['#4a5f86', '#384a6e'],
    ['#66788f', '#4e5f76'],
  ];
  // cable tray above racks
  rect(ctx, 0, 56, w, 6, '#7f9ec7');
  rect(ctx, 0, 62, w, 3, '#9fb9d9');
  for (let x = 6; x < w; x += 16) {
    rect(ctx, x, 52, 10, 4, rng() < 0.5 ? '#36c2b8' : '#e02358');
  }
  let x = 14;
  let idx = 0;
  while (x < w - 44) {
    const rw = 48;
    const rh = 104;
    const [body, shade] = rackColors[idx % rackColors.length];
    rect(ctx, x, floor - rh, rw, rh, body);
    rect(ctx, x + rw - 8, floor - rh, 8, rh, shade);
    rect(ctx, x, floor - rh, rw, 5, shade);
    rect(ctx, x + 4, floor - rh + 9, rw - 12, rh - 16, shade);
    rect(ctx, x + 6, floor - rh + 11, rw - 16, rh - 20, body);
    for (let row = 0; row < 5; row++) {
      const by = floor - rh + 15 + row * 17;
      rect(ctx, x + 8, by, rw - 20, 12, shade);
      for (let k = 0; k < 4; k++) {
        const ledColors = ['#47e58f', '#36c2b8', '#ffc84a', '#e02358'];
        const c =
          rng() < 0.7
            ? ledColors[Math.floor(rng() * 2)]
            : ledColors[2 + Math.floor(rng() * 2)];
        rect(ctx, x + 11 + k * 6, by + 4, 3, 3, c);
      }
    }
    rect(ctx, x + rw / 2 - 2, floor - rh - 8, 4, 8, shade);
    x += rw + 10 + Math.floor(rng() * 8);
    idx++;
  }
}

function drawTroneFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#b9a6d0');
  rect(ctx, 0, floor, w, 4, '#9784b3');
  const cx = Math.floor(w / 2);
  // magenta carpet with gold edges
  rect(ctx, 0, floor + 6, w, 20, '#a21440');
  rect(ctx, 0, floor + 8, w, 16, '#e02358');
  rect(ctx, 0, floor + 6, w, 3, '#ffc84a');
  rect(ctx, 0, floor + 24, w, 3, '#c28f22');
  // dais steps
  rect(ctx, cx - 150, floor - 10, 300, 12, '#5b4a8a');
  rect(ctx, cx - 150, floor - 10, 300, 4, '#7a68ad');
  rect(ctx, cx - 150, floor + 2, 300, 4, '#ffc84a');
  rect(ctx, cx - 110, floor - 20, 220, 12, '#463873');
  rect(ctx, cx - 110, floor - 20, 220, 4, '#6a5899');
  rect(ctx, cx - 110, floor - 8, 220, 4, '#ffc84a');
  // throne
  const ty = floor - 20;
  rect(ctx, cx - 58, ty - 92, 116, 92, '#3b2d63');
  rect(ctx, cx - 50, ty - 84, 100, 80, '#5b4a8a');
  rect(ctx, cx - 42, ty - 76, 84, 64, '#e02358');
  rect(ctx, cx - 58, ty - 96, 116, 10, '#ffc84a');
  rect(ctx, cx - 62, ty - 92, 8, 96, '#ffc84a');
  rect(ctx, cx + 54, ty - 92, 8, 96, '#ffc84a');
  // horn ornaments on throne top
  rect(ctx, cx - 74, ty - 110, 14, 22, '#ffc84a');
  rect(ctx, cx - 80, ty - 114, 10, 14, '#ffe08a');
  rect(ctx, cx + 60, ty - 110, 14, 22, '#ffc84a');
  rect(ctx, cx + 70, ty - 114, 10, 14, '#ffe08a');
  pixelCircle(ctx, cx, ty - 54, 18, '#ffc84a', 3);
  pixelCircle(ctx, cx, ty - 54, 10, '#a21440', 3);
  // seat & armrests
  rect(ctx, cx - 74, ty - 52, 148, 26, '#3b2d63');
  rect(ctx, cx - 74, ty - 52, 148, 7, '#ffc84a');
  rect(ctx, cx - 86, ty - 44, 20, 26, '#5b4a8a');
  rect(ctx, cx + 66, ty - 44, 20, 26, '#5b4a8a');
  rect(ctx, cx - 86, ty - 48, 20, 7, '#ffc84a');
  rect(ctx, cx + 66, ty - 48, 20, 7, '#ffc84a');
  // banners
  const banner = (bx: number) => {
    rect(ctx, bx, 40, 5, floor - 40, '#57331a');
    rect(ctx, bx - 30, 44, 65, 8, '#ffc84a');
    rect(ctx, bx - 26, 52, 57, 96, '#e02358');
    rect(ctx, bx - 26, 52, 57, 6, '#a21440');
    rect(ctx, bx - 26, 116, 57, 8, '#ffc84a');
    rect(ctx, bx - 26, 148, 20, 14, '#e02358');
    rect(ctx, bx + 11, 148, 20, 14, '#e02358');
    pixelCircle(ctx, bx + 2, 88, 15, '#ffc84a', 3);
    pixelCircle(ctx, bx + 2, 88, 8, '#a21440', 3);
  };
  banner(146);
  banner(618);
  // braziers
  const brazier = (bx: number) => {
    rect(ctx, bx - 3, 128, 6, floor - 128, '#57331a');
    rect(ctx, bx - 14, 120, 28, 10, '#ffc84a');
    rect(ctx, bx - 16, 118, 32, 5, '#c28f22');
    rect(ctx, bx - 8, 104, 16, 15, '#ffc84a');
    rect(ctx, bx - 4, 96, 8, 12, '#ffd95e');
    rect(ctx, bx - 2, 100, 4, 8, '#fff0c8');
  };
  brazier(64);
  brazier(w - 64);
}

function drawCampus(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, 12, '#9bdc86');
  rect(ctx, 0, floor + 12, w, 10, '#7cc96d');
  rect(ctx, 0, floor + 22, w, 8, '#5fae5a');

  const baseY = floor;
  // Left building
  rect(ctx, 20, baseY - 70, 152, 70, '#f4e6c6');
  rect(ctx, 20, baseY - 70, 152, 6, '#e0704a');
  rect(ctx, 26, baseY - 78, 140, 8, '#e0704a');
  rect(ctx, 20, baseY - 8, 152, 8, '#dcc9a2');
  rect(ctx, 88, baseY - 22, 16, 22, '#8a5a34');
  const rng1 = mulberry32(11);
  windows(ctx, 34, baseY - 58, 8, 2, 10, 12, 8, 8, '#a5d3f0', '#7fb5dd', rng1);

  // Clock tower + right library building
  rect(ctx, 204, baseY - 112, 46, 112, '#f4e6c6');
  rect(ctx, 204, baseY - 112, 46, 6, '#e0704a');
  steppedRoof(ctx, 227, baseY - 148, baseY - 112, 30, '#d9633f', 4);
  rect(ctx, 226, baseY - 162, 2, 16, '#8a5a34');
  rect(ctx, 228, baseY - 162, 12, 7, '#ffc84a');
  pixelCircle(ctx, 227, baseY - 88, 14, '#7a5230', 2);
  pixelCircle(ctx, 227, baseY - 88, 11, '#fffaf0', 2);
  rect(ctx, 226, baseY - 97, 2, 10, '#39324f');
  rect(ctx, 227, baseY - 89, 8, 2, '#39324f');
  rect(ctx, 204, baseY - 8, 46, 8, '#dcc9a2');

  rect(ctx, 336, baseY - 64, 178, 64, '#f0dcae');
  rect(ctx, 336, baseY - 64, 178, 6, '#d0603f');
  rect(ctx, 344, baseY - 71, 162, 7, '#d0603f');
  rect(ctx, 336, baseY - 8, 178, 8, '#d9c79e');
  const rng2 = mulberry32(23);
  windows(ctx, 350, baseY - 52, 10, 2, 10, 11, 7, 7, '#a5d3f0', '#7fb5dd', rng2);
  rect(ctx, 412, baseY - 20, 14, 20, '#8a5a34');

  rect(ctx, 580, baseY - 50, 132, 50, '#f6ead0');
  rect(ctx, 580, baseY - 50, 132, 6, '#c96f4a');
  rect(ctx, 588, baseY - 56, 116, 6, '#c96f4a');
  const rng3 = mulberry32(37);
  windows(ctx, 594, baseY - 40, 6, 1, 12, 12, 4, 0, '#a5d3f0', '#7fb5dd', rng3);

  // Trees in front
  tree(ctx, 8, baseY + 4, 26, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 190, baseY + 4, 30, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 306, baseY + 4, 28, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 546, baseY + 4, 30, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 740, baseY + 4, 28, '#58b86a', '#7ad183', '#3f9457');
}

function drawCity(ctx: Ctx, w: number, h: number): void {
  const floor = h - 26;
  rect(ctx, 0, floor, w, 10, '#cdc7db');
  rect(ctx, 0, floor + 10, w, 8, '#b0aac8');
  rect(ctx, 0, floor + 18, w, 8, '#938daf');

  const rng = mulberry32(101);
  const palettes: ReadonlyArray<[string, string]> = [
    ['#8f9bd8', '#7a86c6'],
    ['#b79ad9', '#9d82c4'],
    ['#e2a48f', '#c98b78'],
    ['#7fb3cf', '#699cba'],
    ['#e8b97a', '#cfa062'],
  ];
  let x = 14;
  let index = 0;
  while (x < w - 20) {
    const bw = 34 + Math.floor(rng() * 24);
    const bh = 52 + Math.floor(rng() * 76);
    const [body, shade] = palettes[index % palettes.length];
    rect(ctx, x, floor - bh, bw, bh, body);
    rect(ctx, x + bw - 8, floor - bh, 8, bh, shade);
    rect(ctx, x, floor - bh, bw, 3, shade);
    const cols = Math.floor((bw - 10) / 9);
    windows(ctx, x + 5, floor - bh + 10, cols, Math.floor((bh - 16) / 12), 5, 7, 4, 5, '#ffe38a', '#f2bd4f', rng);
    if (index % 3 === 0) {
      rect(ctx, x + Math.floor(bw / 2), floor - bh - 14, 2, 14, shade);
      rect(ctx, x + Math.floor(bw / 2) - 2, floor - bh - 16, 6, 3, '#ff5f7a');
    }
    x += bw + 6 + Math.floor(rng() * 10);
    index++;
  }
}

function drawHospital(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, 12, '#e4edf1');
  rect(ctx, 0, floor + 12, w, 10, '#c6d5dc');
  rect(ctx, 0, floor + 22, w, 8, '#a7bac4');
  const baseY = floor;

  // Main block
  rect(ctx, 44, baseY - 88, 196, 88, '#ffffff');
  rect(ctx, 44, baseY - 88, 196, 8, '#4bb8b0');
  rect(ctx, 44, baseY - 8, 196, 8, '#dfeaee');
  rect(ctx, 236, baseY - 88, 8, 88, '#e2eff3');
  const rng = mulberry32(55);
  windows(ctx, 60, baseY - 68, 8, 3, 14, 11, 8, 8, '#bfe6f2', '#9fd2e4', rng);
  // Red cross sign
  rect(ctx, 124, baseY - 86, 36, 30, '#ffffff');
  rect(ctx, 136, baseY - 82, 12, 22, '#e45b55');
  rect(ctx, 130, baseY - 74, 24, 6, '#e45b55');
  // Entrance
  rect(ctx, 104, baseY - 22, 38, 22, '#6f9fb2');
  rect(ctx, 118, baseY - 16, 10, 16, '#d6f1f7');
  rect(ctx, 96, baseY - 26, 54, 5, '#4bb8b0');

  // Right wing
  rect(ctx, 300, baseY - 58, 128, 58, '#f7fbfc');
  rect(ctx, 300, baseY - 58, 128, 6, '#62c3bc');
  rect(ctx, 300, baseY - 8, 128, 8, '#dfeaee');
  const rng2 = mulberry32(67);
  windows(ctx, 312, baseY - 46, 6, 2, 12, 10, 7, 7, '#bfe6f2', '#9fd2e4', rng2);

  // Far wing
  rect(ctx, 500, baseY - 78, 180, 78, '#ffffff');
  rect(ctx, 500, baseY - 78, 180, 8, '#4bb8b0');
  rect(ctx, 500, baseY - 8, 180, 8, '#dfeaee');
  rect(ctx, 660, baseY - 78, 8, 78, '#e2eff3');
  const rng3 = mulberry32(79);
  windows(ctx, 516, baseY - 62, 8, 3, 12, 10, 7, 8, '#bfe6f2', '#9fd2e4', rng3);

  tree(ctx, 280, baseY + 4, 22, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 474, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 724, baseY + 4, 26, '#62c98c', '#84dba4', '#44a271');
}

function drawBank(ctx: Ctx, w: number, h: number): void {
  const floor = h - 28;
  rect(ctx, 0, floor, w, 11, '#d9dfec');
  rect(ctx, 0, floor + 11, w, 9, '#bcc5da');
  rect(ctx, 0, floor + 20, w, 8, '#9ea9c3');
  const baseY = floor;

  const glassTower = (x: number, bw: number, bh: number, body: string, shade: string, seed: number): void => {
    rect(ctx, x, baseY - bh, bw, bh, body);
    rect(ctx, x + bw - 8, baseY - bh, 8, bh, shade);
    rect(ctx, x, baseY - bh, bw, 4, '#f0c04a');
    const rng = mulberry32(seed);
    for (let gy = baseY - bh + 12; gy < baseY - 12; gy += 14) {
      for (let gx = x + 5; gx < x + bw - 10; gx += 12) {
        rect(ctx, gx, gy, 8, 8, rng() < 0.65 ? '#dff1ff' : '#a9cdee');
      }
    }
    rect(ctx, x + Math.floor(bw / 3), baseY - bh - 10, 3, 10, '#f0c04a');
    rect(ctx, x + Math.floor((bw * 2) / 3), baseY - bh - 14, 3, 14, '#f0c04a');
  };

  glassTower(22, 70, 122, '#7fa6da', '#5f86bb', 3);
  glassTower(110, 52, 88, '#93b6e6', '#6f93c6', 5);

  // Classical bank facade
  const bx = 214;
  const bw = 210;
  rect(ctx, bx, baseY - 74, bw, 74, '#ece7db');
  rect(ctx, bx, baseY - 74, bw, 6, '#cfc8b8');
  for (let i = 0; i < 6; i++) {
    const cx = bx + 22 + i * 33;
    rect(ctx, cx, baseY - 60, 12, 54, '#f8f4ea');
    rect(ctx, cx + 10, baseY - 60, 2, 54, '#cfc8b8');
    rect(ctx, cx - 2, baseY - 64, 16, 5, '#e0dacb');
    rect(ctx, cx - 2, baseY - 8, 16, 5, '#e0dacb');
  }
  // Pediment
  steppedRoof(ctx, bx + bw / 2, baseY - 104, baseY - 74, bw / 2, '#e9d9b2', 3);
  pixelCircle(ctx, bx + bw / 2, baseY - 88, 8, '#f0c04a', 2);
  rect(ctx, bx + bw / 2 - 1, baseY - 93, 2, 10, '#a87c20');
  rect(ctx, bx + bw / 2 - 4, baseY - 90, 3, 2, '#a87c20');
  rect(ctx, bx + bw / 2 + 1, baseY - 90, 3, 2, '#a87c20');
  // Basement band
  rect(ctx, bx, baseY - 14, bw, 14, '#d5cfc2');

  glassTower(510, 86, 138, '#6b93c9', '#4f77ad', 9);
  glassTower(626, 100, 96, '#86ace0', '#6588bd', 13);

  tree(ctx, 198, baseY + 4, 22, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 474, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 746, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
}

function drawTower(ctx: Ctx, w: number, h: number): void {
  const floor = h - 28;
  rect(ctx, 0, floor, w, 11, '#cdb0c8');
  rect(ctx, 0, floor + 11, w, 9, '#b091b0');
  rect(ctx, 0, floor + 20, w, 8, '#927594');
  const baseY = floor;

  // Rolling hills in the back
  pixelCircle(ctx, 90, baseY + 14, 52, '#c9a4bd', 4);
  pixelCircle(ctx, 250, baseY + 22, 44, '#d5b3c8', 4);
  pixelCircle(ctx, 720, baseY + 16, 56, '#c9a4bd', 4);

  // Side turrets
  rect(ctx, 296, baseY - 108, 32, 108, '#5b4a8a');
  rect(ctx, 318, baseY - 108, 10, 108, '#463873');
  steppedRoof(ctx, 312, baseY - 148, baseY - 108, 22, '#3b2d63', 4);
  rect(ctx, 311, baseY - 158, 2, 12, '#ffc84a');
  rect(ctx, 440, baseY - 108, 32, 108, '#5b4a8a');
  rect(ctx, 462, baseY - 108, 10, 108, '#463873');
  steppedRoof(ctx, 456, baseY - 148, baseY - 108, 22, '#3b2d63', 4);
  rect(ctx, 455, baseY - 158, 2, 12, '#ffc84a');

  // Main keep
  rect(ctx, 332, baseY - 152, 104, 152, '#5b4a8a');
  rect(ctx, 418, baseY - 152, 18, 152, '#463873');
  rect(ctx, 332, baseY - 152, 104, 6, '#7a68ad');
  // Battlements
  for (let i = 0; i < 7; i++) {
    rect(ctx, 332 + i * 16, baseY - 164, 9, 12, '#5b4a8a');
  }
  // Central spire
  steppedRoof(ctx, 384, baseY - 214, baseY - 164, 40, '#3b2d63', 4);
  rect(ctx, 383, baseY - 228, 2, 18, '#ffc84a');
  rect(ctx, 385, baseY - 228, 14, 8, '#e02358');
  // Gold windows
  const rng = mulberry32(207);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 348 + col * 30;
      const wy = baseY - 140 + row * 30;
      rect(ctx, wx, wy, 12, 18, rng() < 0.75 ? '#ffd75e' : '#e8b23c');
      rect(ctx, wx + 4, wy + 4, 4, 14, '#c28f22');
    }
  }
  // Door
  rect(ctx, 372, baseY - 34, 24, 34, '#2e2450');
  rect(ctx, 375, baseY - 30, 18, 30, '#ffc84a');
  rect(ctx, 383, baseY - 30, 2, 30, '#a87c20');
  // Banners
  rect(ctx, 344, baseY - 96, 10, 26, '#e02358');
  rect(ctx, 414, baseY - 96, 10, 26, '#e02358');
  rect(ctx, 347, baseY - 70, 4, 6, '#e02358');
  rect(ctx, 417, baseY - 70, 4, 6, '#e02358');

  // Golden path
  rect(ctx, 360, floor, 48, 10, '#ffd75e');
  rect(ctx, 364, floor + 10, 40, 18, '#e8b23c');
}

function pixelText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
): void {
  ctx.font = `bold ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------------------
// World journey backdrops: highway, airport, train station, castle, WC
// ---------------------------------------------------------------------------

function drawHighway(ctx: Ctx, w: number, _h: number): void {
  pixelCircle(ctx, 80, 170, 78, '#8fce7c', 4);
  pixelCircle(ctx, 236, 186, 96, '#7cc96d', 4);
  pixelCircle(ctx, 430, 174, 82, '#8fce7c', 4);
  pixelCircle(ctx, 636, 188, 102, '#7cc96d', 4);
  pixelCircle(ctx, 560, 162, 54, '#9bdc86', 4);
  rect(ctx, 0, 132, w, 34, '#7cc96d');
  rect(ctx, 0, 132, w, 8, '#9bdc86');
  rect(ctx, 0, 158, w, 8, '#5fae5a');

  // Small farmhouse in the fields.
  rect(ctx, 322, 116, 46, 24, '#f4e6c6');
  steppedRoof(ctx, 345, 100, 116, 24, '#d9633f', 4);
  rect(ctx, 340, 124, 10, 16, '#8a5a34');
  rect(ctx, 330, 122, 8, 8, '#a5d3f0');

  for (const [tx, size] of [
    [56, 30],
    [150, 24],
    [286, 24],
    [500, 28],
    [586, 22],
    [718, 30],
  ] as const) {
    tree(ctx, tx, 160, size, '#58b86a', '#7ad183', '#3f9457');
  }

  // Guardrail, road surface and markings.
  for (let x = 10; x < w; x += 28) rect(ctx, x, 158, 4, 12, '#8f96a8');
  rect(ctx, 0, 162, w, 3, '#d6d1c3');
  rect(ctx, 0, 165, w, 2, '#9aa3b8');
  rect(ctx, 0, 167, w, 36, '#6f7890');
  rect(ctx, 0, 173, w, 28, '#8f96a8');
  rect(ctx, 0, 201, w, 15, '#5c647a');
  rect(ctx, 0, 174, w, 2, '#fbf8f0');
  rect(ctx, 0, 199, w, 2, '#d6d1c3');
  for (let x = 8; x < w; x += 60) rect(ctx, x, 185, 28, 4, '#fbf8f0');

  // Overhead gantry sign: AÉROPORT LYON.
  rect(ctx, 358, 100, 8, 72, '#8f96a8');
  rect(ctx, 514, 100, 8, 72, '#8f96a8');
  rect(ctx, 352, 98, 176, 6, '#c2c8d6');
  rect(ctx, 352, 104, 176, 2, '#8f96a8');
  rect(ctx, 388, 76, 116, 40, '#fbf8f0');
  rect(ctx, 391, 79, 110, 34, '#2f8f5b');
  pixelText(ctx, 'AÉROPORT', 446, 91, 10, '#fbf8f0');
  pixelText(ctx, 'LYON ↑', 446, 103, 7, '#fff0c8');

  // Blue motorway sign.
  rect(ctx, 92, 120, 5, 42, '#8f96a8');
  rect(ctx, 58, 84, 104, 42, '#fbf8f0');
  rect(ctx, 61, 87, 98, 36, '#3f7cc9');
  pixelText(ctx, 'A6', 82, 100, 11, '#fbf8f0');
  pixelText(ctx, 'LYON', 124, 100, 9, '#ffd95e');
  pixelText(ctx, 'PÉAGE 2 km', 110, 113, 6, '#fbf8f0');

  // Péage toll plaza on the right.
  rect(ctx, 608, 106, 152, 12, '#34426b');
  rect(ctx, 608, 106, 152, 3, '#5b6a8c');
  rect(ctx, 600, 116, 168, 4, '#8f96a8');
  rect(ctx, 658, 84, 68, 16, '#34426b');
  pixelText(ctx, 'PÉAGE', 692, 92, 8, '#ffd95e');
  for (const bx of [618, 650, 682, 714]) {
    rect(ctx, bx, 120, 12, 62, '#d6d1c3');
    rect(ctx, bx + 2, 124, 8, 14, '#a9d6f0');
    rect(ctx, bx, 164, 12, 18, '#8f96a8');
  }
  for (const by of [146, 160]) {
    for (let i = 0; i < 9; i++) {
      rect(ctx, 630 + i * 11, by, 11, 4, i % 2 === 0 ? '#e02358' : '#fbf8f0');
    }
  }

  const car = (x: number, y: number, body: string): void => {
    rect(ctx, x, y, 30, 10, body);
    rect(ctx, x + 6, y - 5, 16, 6, body);
    rect(ctx, x + 8, y - 4, 12, 4, '#cdeeff');
    rect(ctx, x + 3, y + 9, 5, 3, '#1f1830');
    rect(ctx, x + 21, y + 9, 5, 3, '#1f1830');
  };
  car(196, 188, '#ffd95e');
  car(470, 178, '#e02358');
  car(636, 190, '#fbf8f0');
}

function drawAirport(ctx: Ctx, w: number, _h: number): void {
  rect(ctx, 0, 168, w, 48, '#c2c8d6');
  rect(ctx, 0, 168, w, 4, '#d6d1c3');
  for (let x = 0; x < w; x += 64) rect(ctx, x, 172, 2, 44, '#aeb5c6');
  for (let x = 20; x < w; x += 70) rect(ctx, x, 188, 36, 3, '#ffd95e');
  for (let x = 50; x < w; x += 110) rect(ctx, x, 204, 24, 3, '#ffd95e');
  rect(ctx, 0, 210, w, 6, '#7cc96d');

  // Terminal glass facade.
  rect(ctx, 140, 112, 340, 60, '#bfe0f5');
  for (let x = 150; x < 470; x += 26) {
    rect(ctx, x, 118, 18, 48, '#eaf8ff');
    rect(ctx, x + 3, 122, 3, 40, '#ffffff');
  }
  for (let x = 140; x <= 480; x += 34) rect(ctx, x, 112, 5, 60, '#8f96a8');
  rect(ctx, 140, 168, 340, 6, '#6f7890');

  // Sweeping bird-wing roof.
  for (let x = 104; x <= 516; x += 4) {
    const t = (x - 104) / 412;
    const arch = Math.sin(t * Math.PI);
    const y = Math.round(110 - arch * 40 - Math.sin(t * Math.PI * 2) * 5);
    rect(ctx, x, y, 4, 9, '#fbf8f0');
    rect(ctx, x, y + 6, 4, 4, '#c2c8d6');
    if (Math.round(x / 4) % 8 === 0) rect(ctx, x + 1, y + 10, 2, Math.max(2, 112 - (y + 10)), '#8f96a8');
  }
  rect(ctx, 164, 100, 292, 16, '#34426b');
  pixelText(ctx, 'AÉROPORT LYON', 310, 108, 10, '#fbf8f0');
  rect(ctx, 282, 136, 56, 36, '#34426b');
  rect(ctx, 286, 140, 22, 32, '#a9d6f0');
  rect(ctx, 312, 140, 22, 32, '#a9d6f0');

  // Control tower.
  rect(ctx, 628, 52, 20, 118, '#e4e0d4');
  rect(ctx, 640, 52, 8, 118, '#c2c8d6');
  rect(ctx, 614, 30, 48, 24, '#a9d6f0');
  rect(ctx, 610, 26, 56, 6, '#fbf8f0');
  rect(ctx, 610, 52, 56, 5, '#6f7890');
  for (let x = 622; x < 660; x += 10) rect(ctx, x, 32, 6, 18, '#eaf8ff');
  rect(ctx, 635, 12, 4, 16, '#8f96a8');
  rect(ctx, 632, 9, 10, 4, '#e02358');
  rect(ctx, 636, 168, 12, 22, '#8f96a8');

  // Parked airliner on the left.
  rect(ctx, 24, 140, 190, 16, '#fbf8f0');
  rect(ctx, 24, 152, 190, 5, '#d6d1c3');
  ctx.fillStyle = '#fbf8f0';
  ctx.beginPath();
  ctx.moveTo(214, 140);
  ctx.quadraticCurveTo(236, 144, 238, 150);
  ctx.quadraticCurveTo(236, 156, 214, 156);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 212, 141, 14, 5, '#34426b');
  rect(ctx, 220, 142, 5, 4, '#cdeeff');
  for (let x = 52; x < 204; x += 14) rect(ctx, x, 146, 8, 4, '#3f7cc9');
  ctx.fillStyle = '#3f7cc9';
  ctx.beginPath();
  ctx.moveTo(26, 116);
  ctx.lineTo(60, 138);
  ctx.lineTo(26, 140);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 34, 122, 8, 8, '#ffd95e');
  ctx.fillStyle = '#e4e0d4';
  ctx.beginPath();
  ctx.moveTo(104, 148);
  ctx.lineTo(168, 132);
  ctx.lineTo(178, 134);
  ctx.lineTo(130, 156);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 128, 152, 28, 10, '#8f96a8');
  rect(ctx, 130, 154, 22, 4, '#5c647a');
  rect(ctx, 92, 156, 6, 12, '#39324f');
  rect(ctx, 84, 164, 20, 4, '#1f1830');
  rect(ctx, 196, 156, 6, 12, '#39324f');
  rect(ctx, 190, 164, 20, 4, '#1f1830');

  // Distant plane taking off.
  rect(ctx, 664, 66, 34, 6, '#fbf8f0');
  rect(ctx, 662, 63, 6, 6, '#3f7cc9');
  rect(ctx, 680, 61, 8, 3, '#d6d1c3');
  rect(ctx, 676, 70, 12, 3, '#d6d1c3');
  for (let x = 700; x < 752; x += 8) {
    rect(ctx, x, 68 - Math.round((x - 700) * 0.05), 6, 2, '#e4f4fc');
  }

  // Windsock, sign totem and ground equipment.
  rect(ctx, 572, 118, 4, 52, '#8f96a8');
  rect(ctx, 576, 120, 24, 8, '#ff8a3d');
  rect(ctx, 576, 128, 16, 6, '#fbf8f0');
  rect(ctx, 84, 118, 6, 50, '#8f96a8');
  rect(ctx, 42, 88, 90, 36, '#fbf8f0');
  rect(ctx, 45, 91, 84, 30, '#3f7cc9');
  pixelText(ctx, 'AÉROPORT', 87, 102, 9, '#fbf8f0');
  pixelText(ctx, 'LYON', 87, 113, 8, '#ffd95e');
  const cart = (x: number): void => {
    rect(ctx, x, 162, 26, 8, '#8f96a8');
    rect(ctx, x + 2, 156, 12, 7, '#733c1e');
    rect(ctx, x + 15, 158, 9, 5, '#a13a62');
    rect(ctx, x + 4, 170, 4, 4, '#1f1830');
    rect(ctx, x + 18, 170, 4, 4, '#1f1830');
  };
  cart(508);
  cart(542);
  for (const bx of [262, 292, 322, 352, 382]) rect(ctx, bx, 164, 4, 8, '#ffd95e');
}

function drawLaunchpad(ctx: Ctx, w: number, _h: number): void {
  // Distant hills and apron.
  pixelCircle(ctx, 84, 172, 62, '#7cc96d', 4);
  pixelCircle(ctx, 668, 176, 74, '#8fce7c', 4);
  pixelCircle(ctx, 552, 178, 48, '#7cc96d', 4);
  rect(ctx, 0, 150, w, 28, '#7cc96d');
  rect(ctx, 0, 150, w, 5, '#9bdc86');

  // Concrete launch apron with hazard border and flame trench.
  rect(ctx, 0, 174, w, 42, '#b9c0c9');
  rect(ctx, 0, 174, w, 5, '#d6dce3');
  rect(ctx, 0, 207, w, 9, '#8f96a8');
  for (let x = 20; x < w; x += 72) rect(ctx, x, 182, 2, 24, '#a7aeb8');
  for (let x = 12; x < w; x += 28) {
    rect(ctx, x, 167, 14, 6, x % 56 === 12 ? '#ffd95e' : '#1f1830');
  }
  rect(ctx, 286, 176, 132, 20, '#39324f');
  rect(ctx, 286, 176, 132, 4, '#5c647a');
  rect(ctx, 294, 188, 116, 8, '#1f1830');

  // Control bunker on the left.
  rect(ctx, 36, 134, 94, 42, '#e4e0d4');
  rect(ctx, 36, 134, 94, 5, '#fbf8f0');
  rect(ctx, 36, 169, 94, 7, '#b9b6ab');
  rect(ctx, 46, 145, 32, 18, '#34426b');
  rect(ctx, 49, 148, 26, 12, '#4ff0e0');
  for (const [i, color] of ['#ff8a3d', '#ffd95e', '#3ddc84', '#e02358'].entries()) {
    rect(ctx, 85 + i * 10, 147, 6, 5, color);
  }
  rect(ctx, 72, 122, 4, 12, '#8f96a8');
  rect(ctx, 68, 118, 12, 4, '#e02358');
  rect(ctx, 58, 178, 52, 8, '#34426b');
  pixelText(ctx, 'CONTROL', 84, 182, 6, '#fbf8f0');

  // Gantry tower and service arms.
  const gx = 234;
  const gy = 26;
  rect(ctx, gx, gy, 12, 148, '#8f96a8');
  rect(ctx, gx + 34, gy, 12, 148, '#8f96a8');
  for (let y = gy + 6; y < 168; y += 18) {
    rect(ctx, gx + 2, y, 8, 4, '#c2c8d6');
    rect(ctx, gx + 36, y + 8, 8, 4, '#c2c8d6');
    rect(ctx, gx + 12, y + 4, 22, 2, '#6f7890');
    rect(ctx, gx + 12, y + 10, 22, 2, '#6f7890');
  }
  rect(ctx, gx - 4, gy - 4, 54, 8, '#34426b');
  rect(ctx, gx + 8, gy - 14, 4, 12, '#e02358');
  rect(ctx, gx + 44, 82, 36, 6, '#c2c8d6');
  rect(ctx, gx + 44, 86, 6, 8, '#8f96a8');
  rect(ctx, gx + 44, 116, 36, 6, '#c2c8d6');

  // Pas de tir sign.
  rect(ctx, 168, 20, 132, 22, '#2b2140');
  rect(ctx, 170, 22, 128, 18, '#ffd95e');
  rect(ctx, 172, 24, 124, 14, '#2f6b9b');
  pixelText(ctx, 'PAS DE TIR', 234, 31, 9, '#fff6d8');

  // Rocket on the pad, centred near the middle of the view.
  const rx = 330;
  pixelCircle(ctx, rx - 28, 172, 14, '#eef4fb', 4);
  pixelCircle(ctx, rx + 30, 174, 16, '#eef4fb', 4);
  pixelCircle(ctx, rx, 176, 18, '#ffffff', 4);
  pixelCircle(ctx, rx - 8, 168, 10, '#d6e6f2', 4);
  pixelCircle(ctx, rx + 12, 168, 12, '#e4f4fc', 4);
  for (const bx of [rx - 44, rx + 28]) {
    rect(ctx, bx, 92, 16, 70, '#fbf8f0');
    rect(ctx, bx + 10, 92, 6, 70, '#c2c8d6');
    steppedRoof(ctx, bx + 8, 74, 92, 10, '#e02358', 3);
    rect(ctx, bx, 150, 16, 6, '#e02358');
    rect(ctx, bx + 3, 156, 10, 8, '#ff8a3d');
  }
  ctx.fillStyle = '#e02358';
  ctx.beginPath();
  ctx.moveTo(rx - 26, 126);
  ctx.lineTo(rx - 50, 162);
  ctx.lineTo(rx - 26, 154);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(rx + 26, 126);
  ctx.lineTo(rx + 50, 162);
  ctx.lineTo(rx + 26, 154);
  ctx.closePath();
  ctx.fill();
  rect(ctx, rx - 28, 46, 56, 116, '#fbf8f0');
  rect(ctx, rx + 10, 46, 18, 116, '#d6e1ec');
  rect(ctx, rx - 28, 46, 4, 116, '#ffffff');
  steppedRoof(ctx, rx, 6, 46, 28, '#e02358', 3);
  rect(ctx, rx - 28, 46, 56, 5, '#c2c8d6');
  rect(ctx, rx - 28, 60, 56, 8, '#e02358');
  rect(ctx, rx - 28, 142, 56, 10, '#e02358');
  rect(ctx, rx - 28, 142, 56, 3, '#ff8a3d');
  pixelCircle(ctx, rx, 84, 10, '#34426b', 2);
  pixelCircle(ctx, rx, 84, 7, '#7fb7ee', 2);
  rect(ctx, rx - 4, 78, 3, 4, '#eaf8ff');
  pixelCircle(ctx, rx, 106, 6, '#34426b', 2);
  pixelCircle(ctx, rx, 106, 4, '#7fb7ee', 2);
  rect(ctx, rx - 18, 162, 36, 6, '#39324f');
  rect(ctx, rx - 12, 168, 24, 4, '#1f1830');

  // Fuel tanks, pipes and radar dish on the right.
  const tank = (x: number): void => {
    rect(ctx, x, 142, 30, 32, '#fbf8f0');
    rect(ctx, x + 20, 142, 10, 32, '#c2c8d6');
    pixelCircle(ctx, x + 15, 140, 15, '#e4e0d4', 2);
    pixelCircle(ctx, x + 18, 136, 11, '#ffffff', 2);
    rect(ctx, x, 160, 30, 4, '#8f96a8');
    pixelCircle(ctx, x + 15, 154, 4, '#e02358', 2);
  };
  tank(474);
  tank(514);
  rect(ctx, 462, 172, 4, 14, '#8f96a8');
  rect(ctx, 550, 168, 4, 18, '#8f96a8');
  rect(ctx, 462, 166, 62, 3, '#c2c8d6');
  rect(ctx, 620, 144, 6, 36, '#8f96a8');
  rect(ctx, 604, 126, 38, 6, '#c2c8d6');
  pixelCircle(ctx, 622, 134, 12, '#e4e0d4', 2);
  pixelCircle(ctx, 622, 134, 8, '#fbf8f0', 2);
  rect(ctx, 624, 136, 14, 4, '#8f96a8');

  // Small service cart and guidance lights.
  rect(ctx, 156, 168, 28, 8, '#ffd95e');
  rect(ctx, 160, 163, 12, 6, '#34426b');
  rect(ctx, 175, 165, 8, 5, '#e4e0d4');
  rect(ctx, 160, 176, 5, 4, '#1f1830');
  rect(ctx, 174, 176, 5, 4, '#1f1830');
  for (const lx of [286, 420]) {
    rect(ctx, lx, 174, 4, 18, '#8f96a8');
    pixelCircle(ctx, lx + 2, 172, 4, '#ffd95e', 2);
  }
}

function drawGare(ctx: Ctx, w: number, _h: number): void {
  // Tracks and platform.
  rect(ctx, 0, 186, w, 30, '#736b64');
  for (let x = 0; x < w; x += 18) rect(ctx, x, 192, 8, 18, '#57331a');
  rect(ctx, 0, 196, w, 3, '#d6d1c3');
  rect(ctx, 0, 194, w, 1, '#8f96a8');
  rect(ctx, 0, 204, w, 3, '#d6d1c3');
  rect(ctx, 0, 202, w, 1, '#8f96a8');
  rect(ctx, 0, 170, w, 16, '#e4dcc8');
  rect(ctx, 0, 170, w, 3, '#fbf8f0');
  rect(ctx, 0, 182, w, 4, '#c9bfa9');
  rect(ctx, 0, 176, w, 2, '#ffd95e');

  // Station facade.
  rect(ctx, 240, 84, 288, 88, '#f4e6c6');
  rect(ctx, 240, 84, 288, 6, '#d9c79e');
  rect(ctx, 240, 164, 288, 8, '#c9b98f');
  for (const wx of [258, 308, 458, 498]) {
    rect(ctx, wx, 104, 26, 44, '#7a5c3a');
    rect(ctx, wx + 3, 108, 20, 36, '#a9d6f0');
    rect(ctx, wx + 6, 112, 4, 28, '#eaf8ff');
    pixelCircle(ctx, wx + 13, 104, 13, '#7a5c3a', 2);
    pixelCircle(ctx, wx + 13, 104, 9, '#a9d6f0', 2);
  }
  // Central arched entrance.
  rect(ctx, 350, 118, 68, 54, '#7a5c3a');
  pixelCircle(ctx, 384, 118, 34, '#7a5c3a', 2);
  rect(ctx, 356, 122, 56, 50, '#34426b');
  pixelCircle(ctx, 384, 122, 26, '#34426b', 2);
  rect(ctx, 362, 150, 18, 22, '#5b6a8c');
  rect(ctx, 388, 150, 18, 22, '#5b6a8c');
  rect(ctx, 320, 104, 128, 14, '#2b3f6b');
  pixelText(ctx, 'GARE MONTPARNASSE', 384, 111, 8, '#fbf8f0');

  // Clock tower.
  rect(ctx, 344, 24, 80, 82, '#f4e6c6');
  rect(ctx, 344, 24, 80, 6, '#d9c79e');
  rect(ctx, 410, 24, 14, 82, '#e5d5b0');
  rect(ctx, 340, 10, 88, 16, '#5b6a8c');
  steppedRoof(ctx, 384, -18, 10, 36, '#3f4c6b', 3);
  rect(ctx, 382, 0, 4, 12, '#8f96a8');
  rect(ctx, 386, 2, 16, 8, '#e02358');
  pixelCircle(ctx, 384, 62, 26, '#8a5a34', 2);
  pixelCircle(ctx, 384, 62, 22, '#fbf8f0', 2);
  rect(ctx, 383, 46, 2, 17, '#1f1830');
  rect(ctx, 384, 61, 14, 3, '#1f1830');
  rect(ctx, 383, 44, 2, 3, '#1f1830');
  rect(ctx, 356, 82, 8, 16, '#7a5c3a');
  rect(ctx, 404, 82, 8, 16, '#7a5c3a');

  // Left platform canopy + departures board + bench.
  rect(ctx, 12, 128, 210, 6, '#3f6b55');
  rect(ctx, 12, 134, 210, 4, '#2d5240');
  for (let x = 16; x < 220; x += 8) rect(ctx, x, 132, 3, 3, '#cdeeff');
  for (const px of [22, 96, 170, 214]) {
    rect(ctx, px, 134, 4, 38, '#2d5240');
    rect(ctx, px - 2, 132, 8, 4, '#3f6b55');
  }
  rect(ctx, 54, 136, 84, 30, '#34426b');
  rect(ctx, 57, 139, 78, 24, '#1f1830');
  for (let row = 0; row < 4; row++) {
    rect(ctx, 61, 142 + row * 5, 26, 2, '#ffd95e');
    rect(ctx, 93, 142 + row * 5, 16, 2, '#fbf8f0');
    rect(ctx, 115, 142 + row * 5, 16, 2, '#c2c8d6');
  }
  rect(ctx, 150, 160, 30, 4, '#8a5a34');
  rect(ctx, 154, 164, 3, 8, '#57331a');
  rect(ctx, 174, 164, 3, 8, '#57331a');
  rect(ctx, 124, 158, 12, 14, '#a13a62');
  rect(ctx, 126, 154, 8, 4, '#733c1e');
  rect(ctx, 232, 114, 4, 58, '#2d5240');

  // TGV parked on the right.
  rect(ctx, 560, 144, 210, 34, '#e4e0d4');
  rect(ctx, 560, 150, 210, 5, '#3f7cc9');
  rect(ctx, 560, 172, 210, 6, '#b9b6ab');
  ctx.fillStyle = '#e4e0d4';
  ctx.beginPath();
  ctx.moveTo(560, 148);
  ctx.quadraticCurveTo(510, 156, 498, 172);
  ctx.lineTo(498, 178);
  ctx.lineTo(560, 178);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 512, 158, 24, 6, '#34426b');
  rect(ctx, 520, 159, 10, 4, '#cdeeff');
  for (let x = 584; x < 760; x += 22) rect(ctx, x, 154, 14, 8, '#34426b');
  for (let x = 590; x < 760; x += 22) rect(ctx, x + 2, 155, 4, 5, '#cdeeff');
  rect(ctx, 570, 160, 22, 3, '#ffd95e');
  for (const bx of [540, 620, 700]) {
    rect(ctx, bx, 178, 40, 6, '#39324f');
    rect(ctx, bx + 4, 182, 10, 4, '#1f1830');
    rect(ctx, bx + 24, 182, 10, 4, '#1f1830');
  }
  rect(ctx, 276, 142, 4, 30, '#2d5240');
  rect(ctx, 252, 130, 52, 16, '#3f7cc9');
  pixelText(ctx, 'NANTES', 278, 138, 7, '#fbf8f0');
  rect(ctx, 474, 138, 4, 36, '#2d5240');
  rect(ctx, 464, 130, 24, 10, '#fbf8f0');
  pixelText(ctx, 'VOIE 7', 476, 136, 5, '#34426b');
}

function drawCastel(ctx: Ctx, w: number, _h: number): void {
  const stone = '#d9c2a0';
  const stoneShade = '#b79a78';
  const slate = '#5b6a8c';
  const slateDark = '#3f4c6b';

  rect(ctx, 0, 176, w, 40, '#7cc96d');
  rect(ctx, 0, 176, w, 6, '#9bdc86');

  // Curtain wall with crenellations.
  rect(ctx, 60, 104, 648, 64, stone);
  rect(ctx, 60, 158, 648, 10, stoneShade);
  for (let x = 64; x < 708; x += 18) rect(ctx, x, 96, 10, 10, stone);
  for (let x = 92; x < 700; x += 60) {
    if (x > 220 && x < 320) continue;
    rect(ctx, x, 124, 4, 14, '#6b5a48');
  }

  // Left round tower.
  rect(ctx, 96, 76, 56, 92, stone);
  rect(ctx, 136, 76, 16, 92, stoneShade);
  rect(ctx, 92, 150, 64, 18, stoneShade);
  steppedRoof(ctx, 124, 30, 76, 34, slateDark, 4);
  rect(ctx, 122, 18, 4, 14, '#ffc84a');
  rect(ctx, 126, 20, 18, 9, '#3f7cc9');
  for (const wy of [102, 126]) {
    rect(ctx, 120, wy, 8, 14, '#3a3240');
    pixelCircle(ctx, 124, wy, 4, '#3a3240', 2);
  }

  // Right round tower.
  rect(ctx, 608, 72, 58, 96, stone);
  rect(ctx, 650, 72, 16, 96, stoneShade);
  rect(ctx, 604, 150, 66, 18, stoneShade);
  steppedRoof(ctx, 637, 24, 72, 36, slateDark, 4);
  rect(ctx, 635, 12, 4, 14, '#ffc84a');
  rect(ctx, 639, 14, 18, 9, '#ffd95e');
  rect(ctx, 632, 100, 8, 14, '#3a3240');
  pixelCircle(ctx, 636, 100, 4, '#3a3240', 2);

  // Central keep.
  rect(ctx, 330, 44, 108, 124, stone);
  rect(ctx, 414, 44, 24, 124, stoneShade);
  rect(ctx, 330, 44, 108, 6, '#e7d3b2');
  rect(ctx, 326, 154, 116, 14, stoneShade);
  for (let x = 330; x < 438; x += 18) rect(ctx, x, 34, 11, 12, stone);
  rect(ctx, 350, 16, 68, 20, slate);
  steppedRoof(ctx, 384, 0, 18, 40, slateDark, 3);
  rect(ctx, 382, 0, 4, 8, '#ffc84a');
  for (const wy of [66, 96]) {
    for (const wx of [348, 368, 398, 418]) {
      rect(ctx, wx, wy, 8, 16, '#3a3240');
      pixelCircle(ctx, wx + 4, wy, 4, '#3a3240', 2);
    }
  }
  const banner = (x: number, y: number, color: string): void => {
    rect(ctx, x, y, 12, 24, color);
    rect(ctx, x, y + 20, 4, 4, color);
    rect(ctx, x + 8, y + 20, 4, 4, color);
    rect(ctx, x + 3, y + 7, 6, 8, '#ffd95e');
  };
  banner(336, 84, '#3f7cc9');
  banner(430, 84, '#e02358');

  // Gatehouse.
  rect(ctx, 226, 92, 66, 76, '#e4d0ad');
  rect(ctx, 226, 92, 66, 5, '#c9b490');
  for (let x = 228; x < 292; x += 16) rect(ctx, x, 84, 9, 10, '#e4d0ad');
  rect(ctx, 244, 122, 30, 46, '#3a3240');
  pixelCircle(ctx, 259, 122, 15, '#3a3240', 2);
  for (let x = 248; x <= 268; x += 7) rect(ctx, x, 104, 2, 42, '#8f96a8');
  rect(ctx, 246, 128, 26, 2, '#8f96a8');

  // Moat and drawbridge.
  rect(ctx, 40, 166, 688, 22, '#6fb7d9');
  rect(ctx, 40, 166, 688, 3, '#a9e0f0');
  for (let x = 60; x < 720; x += 34) rect(ctx, x, 174 + (x % 3), 18, 2, '#8fcbe6');
  rect(ctx, 40, 172, 186, 4, '#b79a78');
  rect(ctx, 294, 172, 434, 4, '#b79a78');
  rect(ctx, 230, 166, 58, 8, '#8a5a34');
  rect(ctx, 230, 166, 58, 2, '#a66b45');
  for (let x = 234; x < 286; x += 10) rect(ctx, x, 168, 2, 6, '#57331a');

  // Foreground hedges, flowers and trees.
  for (const [bx, bw] of [
    [130, 34],
    [304, 30],
    [470, 34],
    [596, 30],
  ] as const) {
    rect(ctx, bx, 194, bw, 16, '#3f9457');
    pixelCircle(ctx, bx + 10, 194, 8, '#58b86a', 2);
    pixelCircle(ctx, bx + bw - 10, 194, 8, '#58b86a', 2);
    rect(ctx, bx, 192, bw, 4, '#7ad183');
  }
  const petals: ReadonlyArray<[number, number, string]> = [
    [80, 188, '#fbf8f0'],
    [120, 191, '#ffd95e'],
    [200, 186, '#ff8fb5'],
    [270, 192, '#fbf8f0'],
    [350, 188, '#ffd95e'],
    [430, 190, '#fbf8f0'],
    [520, 186, '#ff8fb5'],
    [580, 192, '#ffd95e'],
    [660, 188, '#fbf8f0'],
  ];
  for (const [x, y, color] of petals) rect(ctx, x, y, 2, 2, color);
  tree(ctx, 24, 180, 34, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 744, 180, 36, '#58b86a', '#7ad183', '#3f9457');
}

function drawWcWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#eef4f2');
  for (let y = 16; y < 96; y += 16) rect(ctx, 0, y, w, 2, '#d5e3e1');
  for (let x = 0; x < w; x += 24) rect(ctx, x, 0, 2, 96, '#d5e3e1');

  rect(ctx, 0, 96, w, 54, '#9fd4c9');
  for (let y = 114; y < 150; y += 18) rect(ctx, 0, y, w, 2, '#7fbdb2');
  for (let x = 0; x < w; x += 24) rect(ctx, x, 96, 2, 54, '#7fbdb2');
  rect(ctx, 0, 94, w, 4, '#e4f4f2');
  rect(ctx, 0, 96, w, 3, '#5fa89a');

  rect(ctx, 0, 0, w, 8, '#f6fcfb');
  rect(ctx, 0, 8, w, 2, '#bfe0dc');
  for (let x = 34; x < w - 40; x += 96) {
    rect(ctx, x, 14, 40, 8, '#ffffff');
    rect(ctx, x + 4, 16, 32, 3, '#e4f4fc');
  }

  // Checkered floor tiles.
  rect(ctx, 0, 150, w, h - 150, '#dfe7ea');
  for (let row = 0; row < 4; row++) {
    const y = 150 + row * 18;
    for (let col = -1; col < 10; col++) {
      const x = col * 48 + (row % 2 === 0 ? 0 : 24);
      rect(ctx, x, y, 46, 16, (col + row) % 2 === 0 ? '#c2d2d8' : '#eef4f5');
    }
  }
  for (let y = 150; y < h; y += 18) rect(ctx, 0, y, w, 1, '#aebfc6');
  rect(ctx, 182, 198, 20, 10, '#8f96a8');
  for (let x = 185; x < 200; x += 4) rect(ctx, x, 200, 2, 6, '#5c647a');
}

function drawWcFar(ctx: Ctx, _w: number, _h: number): void {
  // Big WC sign on the left wall.
  rect(ctx, 4, 66, 30, 28, '#fbf8f0');
  rect(ctx, 7, 69, 24, 22, '#3f7cc9');
  pixelText(ctx, 'WC', 19, 80, 9, '#fbf8f0');

  // Mirrors, sinks, soap & dryer on the left.
  const mirror = (x: number): void => {
    rect(ctx, x, 74, 54, 46, '#8f96a8');
    rect(ctx, x + 3, 77, 48, 40, '#cdeaff');
    rect(ctx, x + 8, 82, 6, 28, '#eaf8ff');
    rect(ctx, x + 18, 88, 4, 18, '#eaf8ff');
  };
  const sink = (x: number): void => {
    rect(ctx, x - 6, 134, 66, 12, '#fbf8f0');
    rect(ctx, x - 6, 134, 66, 4, '#ffffff');
    rect(ctx, x + 2, 146, 50, 10, '#d6e6ee');
    rect(ctx, x + 8, 156, 38, 16, '#e4eef2');
    rect(ctx, x + 22, 126, 8, 10, '#8f96a8');
    rect(ctx, x + 18, 132, 16, 4, '#c2c8d6');
  };
  mirror(36);
  mirror(116);
  sink(48);
  sink(128);
  rect(ctx, 104, 98, 12, 18, '#bfe0dc');
  rect(ctx, 107, 116, 6, 4, '#8f96a8');
  rect(ctx, 196, 86, 30, 26, '#d6d1c3');
  rect(ctx, 200, 90, 22, 8, '#8f96a8');
  rect(ctx, 206, 98, 10, 6, '#5c647a');

  // Cubicles on the right.
  const stall = (x: number, doorOpen: boolean): void => {
    rect(ctx, x, 96, 92, 96, '#c2d2d8');
    if (doorOpen) {
      rect(ctx, x + 4, 100, 84, 90, '#34426b');
      rect(ctx, x + 4, 100, 40, 90, '#3f7cc9');
      rect(ctx, x + 44, 104, 40, 82, '#1c2a46');
      rect(ctx, x + 16, 142, 6, 10, '#ffd95e');
    } else {
      rect(ctx, x + 4, 100, 84, 90, '#3f7cc9');
      rect(ctx, x + 10, 108, 72, 6, '#5b93d8');
      rect(ctx, x + 76, 142, 6, 10, '#ffd95e');
    }
    rect(ctx, x, 88, 92, 8, '#8f96a8');
    rect(ctx, x + 34, 70, 24, 14, '#fbf8f0');
    rect(ctx, x + 38, 73, 6, 8, '#3f7cc9');
    rect(ctx, x + 47, 73, 6, 8, '#e02358');
  };
  stall(452, false);
  stall(556, true);
  stall(660, false);

  // Centerpiece: "le trône" — a grand gilded WC bowl.
  const cx = 314;
  rect(ctx, cx - 84, 62, 168, 12, '#c28f22');
  rect(ctx, cx - 84, 62, 168, 5, '#ffd95e');
  rect(ctx, cx - 80, 74, 10, 88, '#8a6a1a');
  rect(ctx, cx + 70, 74, 10, 88, '#8a6a1a');
  rect(ctx, cx - 52, 34, 104, 24, '#ffd95e');
  rect(ctx, cx - 49, 37, 98, 18, '#2b2140');
  pixelText(ctx, 'LE TRÔNE', cx, 47, 9, '#ffd95e');
  rect(ctx, cx - 104, 74, 18, 86, '#e02358');
  rect(ctx, cx + 86, 74, 18, 86, '#e02358');
  rect(ctx, cx - 100, 74, 6, 86, '#a21440');
  rect(ctx, cx + 94, 74, 6, 86, '#a21440');

  // Dais with red carpet.
  rect(ctx, cx - 70, 150, 140, 16, '#5b4a8a');
  rect(ctx, cx - 70, 150, 140, 4, '#7a68ad');
  rect(ctx, cx - 54, 138, 108, 14, '#463873');
  rect(ctx, cx - 54, 138, 108, 4, '#6a5899');
  rect(ctx, cx - 62, 154, 124, 12, '#e02358');
  rect(ctx, cx - 62, 154, 124, 3, '#ffd95e');
  rect(ctx, cx - 46, 142, 92, 12, '#e02358');
  rect(ctx, cx - 46, 142, 92, 2, '#ffd95e');

  // Giant porcelain WC bowl.
  rect(ctx, cx - 26, 90, 52, 30, '#fbf8f0');
  rect(ctx, cx - 26, 90, 52, 5, '#ffffff');
  rect(ctx, cx + 12, 95, 14, 25, '#d6e6ee');
  rect(ctx, cx - 8, 84, 16, 8, '#e4f4fc');
  rect(ctx, cx + 20, 96, 6, 14, '#ffd95e');
  rect(ctx, cx - 40, 114, 80, 6, '#ffffff');
  rect(ctx, cx - 38, 120, 76, 8, '#fbf8f0');
  pixelCircle(ctx, cx, 132, 32, '#fbf8f0', 2);
  rect(ctx, cx - 32, 128, 64, 24, '#fbf8f0');
  pixelCircle(ctx, cx, 146, 22, '#d6e6ee', 2);
  rect(ctx, cx - 26, 136, 52, 12, '#e4f4fc');
  rect(ctx, cx - 18, 154, 36, 6, '#b9c8d4');

  // Crown and golden stanchions.
  rect(ctx, cx - 12, 82, 24, 8, '#ffd95e');
  rect(ctx, cx - 12, 77, 4, 6, '#ffd95e');
  rect(ctx, cx - 2, 75, 4, 8, '#ffd95e');
  rect(ctx, cx + 8, 77, 4, 6, '#ffd95e');
  rect(ctx, cx - 12, 90, 24, 3, '#c28f22');
  rect(ctx, cx - 2, 84, 4, 4, '#e02358');
  for (const sx of [cx - 92, cx + 84]) {
    rect(ctx, sx, 136, 6, 34, '#ffd95e');
    rect(ctx, sx - 3, 134, 12, 6, '#ffc84a');
    rect(ctx, sx - 4, 168, 14, 5, '#c28f22');
  }

  // Wet floor sign, mop & bucket, spare paper.
  rect(ctx, 198, 162, 14, 30, '#ffd95e');
  rect(ctx, 201, 165, 8, 10, '#1f1830');
  rect(ctx, 202, 166, 6, 4, '#ffd95e');
  rect(ctx, 204, 178, 2, 8, '#c28f22');
  rect(ctx, 420, 154, 26, 26, '#3f7cc9');
  rect(ctx, 422, 152, 22, 5, '#5b93d8');
  rect(ctx, 416, 158, 34, 3, '#34426b');
  rect(ctx, 444, 132, 4, 60, '#8a5a34');
  rect(ctx, 442, 142, 12, 12, '#d6d1c3');
  rect(ctx, 8, 178, 26, 10, '#fbf8f0');
  rect(ctx, 11, 172, 20, 7, '#fbf8f0');
  rect(ctx, 14, 167, 14, 6, '#fbf8f0');
  rect(ctx, 19, 165, 4, 3, '#d6d1c3');
}

function drawRocketWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#24253f');
  // Ribbed hull panels
  for (let x = 0; x < w; x += 72) {
    rect(ctx, x, 0, 3, h, '#34365e');
    rect(ctx, x + 5, 0, 2, h, '#181a30');
    rect(ctx, x + 18, 24, 42, 42, '#2c2e52');
    rect(ctx, x + 18, 24, 42, 3, '#474a7c');
    rect(ctx, x + 22, 30, 4, 4, '#ffd95e');
  }
  rect(ctx, 0, 0, w, 16, '#17192e');
  rect(ctx, 0, 16, w, 4, '#3d4170');
  // Porthole windows with stars and a tiny green planet
  for (let x = 74; x < w - 60; x += 176) {
    pixelCircle(ctx, x, 86, 42, '#4b3d9e', 4);
    pixelCircle(ctx, x, 86, 36, '#14142b', 4);
    pixelCircle(ctx, x, 86, 33, '#0b1026', 4);
    pixelCircle(ctx, x + 10, 82, 12, '#47e58f', 3);
    pixelCircle(ctx, x + 6, 78, 4, '#fff0c8', 1);
    rect(ctx, x - 22, 52, 3, 3, '#fff6d8');
    rect(ctx, x + 18, 62, 3, 3, '#ffd95e');
    rect(ctx, x - 10, 108, 2, 2, '#7fb7ee');
    rect(ctx, x + 4, 44, 2, 2, '#fff6d8');
    pixelCircle(ctx, x, 86, 42, '#c2c8d6', 4);
    pixelCircle(ctx, x, 86, 39, '#0b1026', 4);
    pixelCircle(ctx, x + 10, 82, 12, '#47e58f', 3);
    pixelCircle(ctx, x + 6, 78, 4, '#fff0c8', 1);
    rect(ctx, x - 20, 54, 3, 3, '#fff6d8');
    rect(ctx, x + 18, 64, 3, 3, '#ffd95e');
    rect(ctx, x - 10, 106, 2, 2, '#7fb7ee');
  }
  // Life-support pipes and warning band
  for (const y of [140, 150]) {
    rect(ctx, 0, y, w, 7, '#3f7cc9');
    rect(ctx, 0, y + 1, w, 2, '#7fb7ee');
    for (let x = 12; x < w; x += 64) rect(ctx, x, y - 2, 8, 11, '#27447f');
  }
  for (let x = 0; x < w; x += 32) {
    rect(ctx, x, 166, 16, 10, '#ffd95e');
    rect(ctx, x + 16, 166, 16, 10, '#1f1830');
  }
  // Deck floor panels
  rect(ctx, 0, 176, w, h - 176, '#1b1d33');
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x, 176, 2, h - 176, '#34365e');
    rect(ctx, x + 10, 188, 6, 6, '#47e58f');
  }
}

function drawRocketFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#2e3152');
  rect(ctx, 0, floor, w, 4, '#474a7c');
  const rng = mulberry32(808);
  // Engine nozzles and glowing thrusters
  for (let x = 36; x < w - 40; x += 150) {
    rect(ctx, x, floor - 46, 44, 46, '#3b2d63');
    rect(ctx, x + 4, floor - 42, 36, 8, '#271e47');
    rect(ctx, x + 10, floor - 28, 24, 28, '#4b3d9e');
    rect(ctx, x + 16, floor - 20, 12, 20, '#47e58f');
    rect(ctx, x + 18, floor - 12, 8, 12, '#fff0c8');
    pixelCircle(ctx, x + 22, floor - 6, 18, '#26a865', 3);
    pixelCircle(ctx, x + 22, floor - 6, 10, '#ffd95e', 2);
  }
  // Floating alien tech pods and control consoles
  let x = 100;
  let index = 0;
  while (x < w - 50) {
    const cw = 54 + Math.floor(rng() * 18);
    const ch = 36 + Math.floor(rng() * 20);
    rect(ctx, x, floor - ch, cw, ch, '#3a3d6b');
    rect(ctx, x + 3, floor - ch + 3, cw - 6, 5, '#5b5fa0');
    rect(ctx, x + 6, floor - ch + 12, cw - 12, ch - 18, '#202342');
    for (let k = 0; k < 3; k++) {
      rect(ctx, x + 10 + k * 14, floor - ch + 16 + k * 5, 8, 4, k === index % 3 ? '#47e58f' : '#ffd95e');
    }
    pixelCircle(ctx, x + cw - 12, floor - ch - 8, 7, '#4b3d9e', 2);
    pixelCircle(ctx, x + cw - 12, floor - ch - 8, 3, '#47e58f', 1);
    x += cw + 46 + Math.floor(rng() * 34);
    index++;
  }
}

function drawTrainWall(ctx: Ctx, w: number, h: number): void {
  // TGV coach interior: cream wall, ribbon of windows and navy wainscot.
  rect(ctx, 0, 0, w, h, '#e9e2d2');
  rect(ctx, 0, 0, w, 26, '#cfc6b4');
  rect(ctx, 0, 0, w, 8, '#f7f2e6');
  rect(ctx, 0, 10, w, 3, '#b8ad98');
  for (let x = 18; x < w; x += 96) {
    rect(ctx, x, 14, 58, 4, '#fff6d8');
    rect(ctx, x + 4, 16, 50, 1, '#ffd95e');
  }
  for (let x = 0; x < w; x += 64) rect(ctx, x, 26, 2, 150, '#d6ccb8');

  for (let x = 22; x < w; x += 152) {
    const wy = 38;
    const ww = 126;
    const wh = 78;
    rect(ctx, x - 4, wy - 4, ww + 8, wh + 8, '#4a5168');
    rect(ctx, x, wy, ww, wh, '#bfe9fb');
    rect(ctx, x + 4, wy + 4, ww - 8, wh - 8, '#e6f7ff');
    rect(ctx, x + 4, wy + 38, ww - 8, wh - 42, '#8fd28e');
    rect(ctx, x + 4, wy + 48, ww - 8, wh - 52, '#6fbf7a');
    rect(ctx, x + 18, wy + 34, 26, 8, '#58b86a');
    rect(ctx, x + 58, wy + 30, 20, 12, '#7ad183');
    rect(ctx, x + 90, wy + 42, 22, 8, '#3f9457');
    rect(ctx, x + 76, wy + 16, 10, 18, '#fbf8f0');
    rect(ctx, x + 80, wy + 8, 3, 8, '#c2c8d6');
    rect(ctx, x + 50, wy + 24, 6, 8, '#f4e6c6');
    rect(ctx, x + 104, wy + 22, 8, 10, '#f4e6c6');
    rect(ctx, x + 10, wy + 12, 34, 2, '#ffffff');
    rect(ctx, x + 70, wy + 18, 24, 2, '#ffffff');
    rect(ctx, x + 22, wy + 26, 44, 2, '#e4f6ff');
    rect(ctx, x + 8, wy + 6, 4, 34, '#ffffff');
    rect(ctx, x + 14, wy + 6, 10, 3, '#ffffff');
    rect(ctx, x - 4, wy - 4, ww + 8, 3, '#6a738c');
    rect(ctx, x - 4, wy + wh + 1, ww + 8, 3, '#333a52');
    rect(ctx, x - 12, wy - 2, 8, wh + 4, '#c9992e');
    rect(ctx, x - 10, wy, 3, wh, '#ffd95e');
    rect(ctx, x + ww + 4, wy - 2, 8, wh + 4, '#c9992e');
    rect(ctx, x + ww + 7, wy, 3, wh, '#ffd95e');
  }

  for (let x = 98; x < w; x += 152) {
    rect(ctx, x - 6, 52, 22, 12, '#3f6b9e');
    rect(ctx, x - 6, 52, 22, 2, '#7fa8d0');
    pixelText(ctx, 'TGV', x + 5, 59, 7, '#fbf8f0');
    rect(ctx, x + 1, 86, 8, 10, '#fbf8f0');
    rect(ctx, x + 3, 88, 4, 3, '#e02358');
    rect(ctx, x + 3, 92, 4, 2, '#39324f');
  }

  rect(ctx, 0, 128, w, 6, '#b8ad98');
  rect(ctx, 0, 134, w, h - 134, '#cdd8e6');
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x, 134, 2, h - 134, '#b3c3d8');
    rect(ctx, x + 8, 140, 12, 2, '#e4edf7');
  }
  rect(ctx, 0, 174, w, 5, '#8fa5c0');
  rect(ctx, 0, 179, w, h - 179, '#5f708d');
  rect(ctx, 0, 179, w, 3, '#3f4d69');
  for (let x = 12; x < w; x += 48) rect(ctx, x, 188, 20, 3, '#899bb6');
  rect(ctx, 0, 170, w, 4, '#ffd95e');
}

function drawTrainFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 34;
  rect(ctx, 0, floor, w, h - floor, '#4b5a76');
  rect(ctx, 0, floor, w, 4, '#7f91ad');
  rect(ctx, 0, floor + 10, w, 3, '#3f4d69');

  // Overhead luggage rack and hand straps.
  rect(ctx, 0, 26, w, 6, '#8f96a8');
  rect(ctx, 0, 32, w, 2, '#c2c8d6');
  for (let x = 10; x < w; x += 128) {
    rect(ctx, x, 22, 112, 4, '#b8c4d6');
    const bagColors = ['#e02358', '#3f7cc9', '#ffd95e', '#58b86a', '#b48cff'];
    for (let k = 0; k < 3; k++) {
      const bx = x + 10 + k * 34;
      const bh = 10 + (k % 2) * 3;
      rect(ctx, bx, 20 - bh, 22, bh, bagColors[(Math.floor(x / 128) + k) % bagColors.length]);
      rect(ctx, bx + 2, 18 - bh, 18, 2, '#fff6d8');
      rect(ctx, bx + 8, 18 - bh - 2, 6, 3, '#39324f');
    }
  }
  for (let x = 52; x < w; x += 96) {
    rect(ctx, x, 32, 3, 12, '#b8ad98');
    pixelCircle(ctx, x + 1, 48, 5, '#39324f', 2);
    pixelCircle(ctx, x + 1, 48, 3, '#ffd95e', 1);
  }

  // Rows of blue TGV seats with cream headrest covers and little tables.
  for (let x = 8; x < w; x += 96) {
    rect(ctx, x - 4, 148, 10, 5, '#d6d1c3');
    rect(ctx, x - 2, 153, 4, 26, '#8f96a8');
    rect(ctx, x, 112, 46, 66, '#3f5f96');
    rect(ctx, x + 3, 116, 32, 58, '#5b86c4');
    rect(ctx, x + 3, 116, 32, 8, '#7fa8d0');
    rect(ctx, x + 8, 108, 28, 16, '#fbf8f0');
    rect(ctx, x + 10, 110, 24, 4, '#ffffff');
    rect(ctx, x + 10, 122, 22, 3, '#d6d1c3');
    rect(ctx, x + 8, 178, 6, 8, '#39324f');
    rect(ctx, x + 34, 178, 6, 8, '#39324f');
    rect(ctx, x + 48, 136, 28, 5, '#e4dcc8');
    rect(ctx, x + 50, 141, 4, 36, '#8a7a5a');
    rect(ctx, x + 56, 128, 8, 8, '#fbf8f0');
    rect(ctx, x + 57, 126, 6, 2, '#8a5a34');
    rect(ctx, x + 65, 132, 9, 4, '#ffd95e');
    rect(ctx, x + 67, 133, 5, 1, '#c28f22');
  }
}

export function generateBackdropTextures(scene: Phaser.Scene): void {
  for (const { id } of BACKDROP_THEMES) {
    const skyKey = `bg-${id}-sky`;
    if (!scene.textures.exists(skyKey)) {
      createLogicalCanvasTexture(scene, skyKey, VIEW_W, VIEW_H, (ctx, w, h) => drawSky(ctx, id, w, h));
    }
    const farKey = `bg-${id}-far`;
    if (!scene.textures.exists(farKey)) {
      createLogicalCanvasTexture(scene, farKey, FAR_LAYER_WIDTH, VIEW_H, (ctx, w, h) => drawFar(ctx, id, w, h));
    }
  }
}

export function drawBackdropPreview(canvas: HTMLCanvasElement, theme: BackdropTheme): void {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  drawSky(ctx, theme, VIEW_W, VIEW_H);
  const far = document.createElement('canvas');
  far.width = FAR_LAYER_WIDTH;
  far.height = VIEW_H;
  const farCtx = far.getContext('2d');
  if (!farCtx) return;
  drawFar(farCtx, theme, FAR_LAYER_WIDTH, VIEW_H);
  ctx.drawImage(far, 0, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
}
