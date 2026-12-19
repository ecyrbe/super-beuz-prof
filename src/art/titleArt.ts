import type Phaser from 'phaser';
import { createLogicalCanvasTexture } from './canvasHiDpi';
import { VIEW_W } from '../config/constants';

export const TITLE_TEXTURES = {
  ground: 'title-ground',
  petal: 'title-petal',
  tagline: 'title-tagline',
} as const;

export const TITLE_GROUND_HEIGHT = 48;
export const TITLE_GROUND_SURFACE = 16;

const TAGLINE_FONT = 'italic 900 15px "Arial Black", "Segoe UI", Verdana, sans-serif';
const TAGLINE_HEIGHT = 34;
const TAGLINE_CENTER_Y = 14;
const TAGLINE_INK = '#231437';
const TAGLINE_DEEP_SHADOW = '#170d28';
const TAGLINE_PALETTES: readonly (readonly [string, string, string])[] = [
  ['#fff27a', '#ffd54a', '#ffa53d'],
  ['#9bf7ee', '#45d9c8', '#1fa8a0'],
  ['#ffa3d1', '#ff5fa5', '#c92c7c'],
];

type Ctx = CanvasRenderingContext2D;
type Rgb = [number, number, number];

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

function pixelEllipse(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  cell = 2,
): void {
  const safeRx = Math.max(1, rx);
  const safeRy = Math.max(1, ry);
  ctx.fillStyle = color;
  for (let oy = -safeRy; oy <= safeRy; oy += cell) {
    for (let ox = -safeRx; ox <= safeRx; ox += cell) {
      if ((ox * ox) / (safeRx * safeRx) + (oy * oy) / (safeRy * safeRy) <= 1) {
        ctx.fillRect(Math.round(cx + ox), Math.round(cy + oy), cell, cell);
      }
    }
  }
}

function pixelBush(
  ctx: Ctx,
  cx: number,
  surfaceY: number,
  width: number,
  height: number,
): void {
  const half = width / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - half - 2, surfaceY - height - 2, width + 4, height + 2);
  ctx.clip();
  pixelEllipse(ctx, cx, surfaceY + 2, half, height + 2, '#3f9457', 2);
  pixelEllipse(ctx, cx - half * 0.45, surfaceY, half * 0.55, height * 0.7, '#3f9457', 2);
  pixelEllipse(ctx, cx + half * 0.4, surfaceY, half * 0.6, height * 0.66, '#3f9457', 2);
  pixelEllipse(ctx, cx - half * 0.12, surfaceY - height * 0.28, half * 0.62, height * 0.5, '#58b86a', 2);
  pixelEllipse(ctx, cx + half * 0.45, surfaceY - height * 0.15, half * 0.34, height * 0.28, '#58b86a', 2);
  pixelEllipse(ctx, cx - half * 0.32, surfaceY - height * 0.58, half * 0.26, height * 0.22, '#7ad183', 2);
  ctx.fillStyle = '#9bdc86';
  ctx.fillRect(Math.round(cx - half * 0.42), Math.round(surfaceY - height * 0.66), 2, 2);
  ctx.fillRect(Math.round(cx + half * 0.2), Math.round(surfaceY - height * 0.5), 2, 2);
  ctx.restore();
}

function grassFlower(ctx: Ctx, x: number, surfaceY: number, petal: string): void {
  ctx.fillStyle = '#3f9457';
  ctx.fillRect(x, surfaceY - 2, 1, 4);
  ctx.fillStyle = petal;
  ctx.fillRect(x, surfaceY - 5, 1, 1);
  ctx.fillRect(x - 1, surfaceY - 4, 1, 1);
  ctx.fillRect(x + 1, surfaceY - 4, 1, 1);
  ctx.fillRect(x, surfaceY - 3, 1, 1);
  ctx.fillStyle = '#ffd95e';
  ctx.fillRect(x, surfaceY - 4, 1, 1);
}

function drawGround(ctx: Ctx, w: number, h: number): void {
  const rng = mulberry32(731);
  const s = TITLE_GROUND_SURFACE;

  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(0, s + 4, w, h - s - 4);

  ctx.fillStyle = '#7e512f';
  for (let x = 0; x < w; ) {
    const len = 14 + Math.floor(rng() * 26);
    if (rng() < 0.55) ctx.fillRect(x, s + 11, len, 1);
    x += len + 20 + Math.floor(rng() * 30);
  }
  for (let x = 0; x < w; ) {
    const len = 10 + Math.floor(rng() * 22);
    if (rng() < 0.5) ctx.fillRect(x, s + 22, len, 1);
    x += len + 30 + Math.floor(rng() * 40);
  }

  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rng() * w);
    const y = s + 6 + Math.floor(rng() * (h - s - 7));
    if (rng() < 0.6) {
      ctx.fillStyle = rng() < 0.5 ? '#733c1e' : '#a66b45';
      ctx.fillRect(x, y, rng() < 0.4 ? 2 : 1, 1);
    } else {
      ctx.fillStyle = '#733c1e';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = '#a66b45';
      ctx.fillRect(x, y, 2, 1);
    }
  }

  ctx.fillStyle = '#7cc96d';
  ctx.fillRect(0, s + 1, w, 3);
  ctx.fillStyle = '#9bdc86';
  ctx.fillRect(0, s, w, 1);

  ctx.fillStyle = '#5fae5a';
  let x = 0;
  while (x < w) {
    const seg = 2 + Math.floor(rng() * 5);
    const drop = rng() < 0.35 ? 2 : 1;
    ctx.fillRect(x, s + 4, seg, drop);
    if (rng() < 0.18) ctx.fillRect(x + Math.floor(seg / 2), s + 4 + drop, 1, 1);
    x += seg;
  }

  ctx.fillStyle = '#9bdc86';
  for (let i = 0; i < 26; i++) {
    ctx.fillRect(Math.floor(rng() * (w - 2)), s + 1, 1, 1);
  }

  const flowers: ReadonlyArray<[number, string]> = [
    [46, '#fbf8f0'],
    [76, '#ffd95e'],
    [104, '#fbf8f0'],
    [134, '#ffd95e'],
    [217, '#fbf8f0'],
    [251, '#ffd95e'],
    [264, '#fbf8f0'],
    [300, '#ffd95e'],
    [329, '#fbf8f0'],
    [366, '#ffd95e'],
  ];
  for (const [fx, petal] of flowers) grassFlower(ctx, fx, s, petal);

  pixelBush(ctx, 13, s, 38, 13);
  pixelBush(ctx, 176, s, 26, 10);
  pixelBush(ctx, 258, s, 26, 10);
  pixelBush(ctx, 372, s, 38, 13);
}

function drawPetal(ctx: Ctx): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 0, 1, 3);
  ctx.fillRect(0, 1, 3, 1);
}

function hexToRgb(hex: string): Rgb {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgbCss(color: Rgb): string {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

interface TagGlyph {
  char: string;
  wordIndex: number;
  centerX: number;
  centerY: number;
  rotation: number;
  scale: number;
  shear: number;
}

function withGlyphTransform(
  target: Ctx,
  glyph: TagGlyph,
  dx: number,
  dy: number,
  draw: () => void,
): void {
  target.save();
  target.translate(glyph.centerX + dx, glyph.centerY + dy);
  target.rotate(glyph.rotation);
  target.transform(1, 0, glyph.shear, 1, 0, 0);
  target.scale(glyph.scale, glyph.scale);
  draw();
  target.restore();
}

function layoutTagGlyphs(
  probe: Ctx,
  text: string,
  rng: () => number,
  width: number,
): TagGlyph[] {
  const words = text.split(' ').filter((word) => word.length > 0);
  const glyphs: TagGlyph[] = [];
  let cursor = 0;
  probe.font = TAGLINE_FONT;

  for (let wi = 0; wi < words.length; wi++) {
    for (const char of [...words[wi]]) {
      const baseWidth = probe.measureText(char).width;
      const scale = 0.93 + rng() * 0.13;
      const advance = baseWidth * scale * 0.96;
      const centerX = cursor + advance / 2;
      glyphs.push({
        char,
        wordIndex: wi,
        centerX,
        centerY: 0,
        rotation: (rng() * 2 - 1) * 0.09,
        scale,
        shear: (rng() * 2 - 1) * 0.04 - 0.02,
      });
      cursor += advance + 0.5 + rng() * 1.0;
    }
    cursor += 5.5 + rng() * 1.5;
  }

  const total = Math.max(1, cursor);
  const startX = (width - total) / 2;
  for (const glyph of glyphs) {
    const rel = (glyph.centerX - total / 2) / (total / 2);
    const slope = -rel * 1.7;
    glyph.centerX = startX + glyph.centerX;
    glyph.centerY = TAGLINE_CENTER_Y + slope + (rng() * 2 - 1) * 1.3;
  }
  return glyphs;
}

function drawTagline(ctx: Ctx, text: string, w: number, h: number): void {
  const rng = mulberry32(0x5eed1);
  const words = text.split(' ').filter((word) => word.length > 0);

  ctx.font = TAGLINE_FONT;
  const glyphs = layoutTagGlyphs(ctx, text, rng, w);

  const sprayColors: Rgb[] = [
    hexToRgb('#ffd54a'),
    hexToRgb('#ffa53d'),
    hexToRgb('#ff5fa5'),
    hexToRgb('#45d9c8'),
  ];

  // ---- Fill layer: one spray can per word, hand-mottled and chipped edges.
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const lctx = layer.getContext('2d');
  if (!lctx) return;
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.font = TAGLINE_FONT;
  lctx.lineJoin = 'round';
  lctx.lineCap = 'round';

  for (let wi = 0; wi < words.length; wi++) {
    const [light, mid, dark] = TAGLINE_PALETTES[Math.min(wi, TAGLINE_PALETTES.length - 1)];
    const gradient = lctx.createLinearGradient(0, TAGLINE_CENTER_Y - 10, 0, TAGLINE_CENTER_Y + 10);
    gradient.addColorStop(0, light);
    gradient.addColorStop(0.45, mid);
    gradient.addColorStop(1, dark);
    lctx.fillStyle = gradient;
    for (const glyph of glyphs) {
      if (glyph.wordIndex !== wi) continue;
      withGlyphTransform(lctx, glyph, 0, 0, () => lctx.fillText(glyph.char, 0, 0));
    }
  }

  lctx.globalCompositeOperation = 'source-atop';
  const sheen = lctx.createLinearGradient(0, TAGLINE_CENTER_Y - 10, 0, TAGLINE_CENTER_Y + 10);
  sheen.addColorStop(0, 'rgba(255, 251, 230, 0.3)');
  sheen.addColorStop(0.45, 'rgba(255, 251, 230, 0)');
  sheen.addColorStop(1, 'rgba(26, 12, 44, 0.2)');
  lctx.fillStyle = sheen;
  lctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rng() * w);
    const y = Math.floor(rng() * h);
    lctx.fillStyle =
      rng() < 0.55
        ? `rgba(255, 252, 235, ${0.08 + rng() * 0.16})`
        : `rgba(26, 12, 44, ${0.08 + rng() * 0.16})`;
    lctx.fillRect(x, y, rng() < 0.3 ? 2 : 1, 1);
  }
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(rng() * Math.max(1, w - 10));
    const y = Math.floor(TAGLINE_CENTER_Y - 8 + rng() * 16);
    lctx.fillStyle =
      rng() < 0.6
        ? `rgba(255, 250, 230, ${0.1 + rng() * 0.14})`
        : `rgba(28, 14, 44, ${0.1 + rng() * 0.14})`;
    lctx.fillRect(x, y, 3 + Math.floor(rng() * 6), 1);
  }
  lctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(rng() * w);
    const y = Math.floor(rng() * h);
    lctx.fillStyle = `rgba(0, 0, 0, ${0.25 + rng() * 0.35})`;
    lctx.fillRect(x, y, 1, 1);
  }
  lctx.globalCompositeOperation = 'source-over';

  const layerData = lctx.getImageData(0, 0, w, h);
  const ld = layerData.data;
  const alphaAt = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : ld[(y * w + x) * 4 + 3];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const alpha = ld[i * 4 + 3];
      if (alpha < 40) continue;
      const boundary =
        alphaAt(x - 1, y) < 40 || alphaAt(x + 1, y) < 40 || alphaAt(x, y - 1) < 40 || alphaAt(x, y + 1) < 40;
      if (boundary && rng() < 0.08) {
        ld[i * 4 + 3] = Math.round(alpha * (rng() < 0.35 ? 0 : 0.4));
      }
    }
  }
  lctx.putImageData(layerData, 0, 0);

  const inkPoints: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (ld[i * 4 + 3] > 90) inkPoints.push(i);
  }
  if (inkPoints.length === 0) return;

  // ---- Compose on the texture canvas: overspray, shadow, ragged outline, paint.
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = TAGLINE_FONT;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < 540; i++) {
    const point = inkPoints[Math.floor(rng() * inkPoints.length)];
    const px = point % w;
    const py = Math.floor(point / w);
    const angle = rng() * Math.PI * 2;
    const dist = 1.5 + Math.pow(rng(), 1.5) * 8;
    const x = Math.round(px + Math.cos(angle) * dist);
    const y = Math.round(py + Math.sin(angle) * dist * 0.85);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
    ctx.globalAlpha = (0.06 + rng() * 0.15) * (1 - dist / 12);
    ctx.fillStyle =
      rng() < 0.25 ? TAGLINE_INK : rgbCss(sprayColors[Math.floor(rng() * sprayColors.length)]);
    const big = rng() < 0.2 ? 2 : 1;
    ctx.fillRect(x, y, big, big);
  }
  ctx.globalAlpha = 1;

  const paintAll = (
    dx: number,
    dy: number,
    color: string,
    mode: 'fill' | 'stroke',
    lineWidth = 0,
  ): void => {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    for (const glyph of glyphs) {
      withGlyphTransform(ctx, glyph, dx, dy, () => {
        if (mode === 'stroke') ctx.strokeText(glyph.char, 0, 0);
        else ctx.fillText(glyph.char, 0, 0);
      });
    }
  };

  paintAll(2, 2.2, TAGLINE_DEEP_SHADOW, 'fill');
  paintAll(2, 2.2, TAGLINE_DEEP_SHADOW, 'stroke', 5);

  const outlinePasses: ReadonlyArray<[number, number, number]> = [
    [0, 0, 5],
    [0.7, -0.5, 4.5],
    [-0.6, 0.6, 4.5],
    [0.4, 0.8, 4],
    [-0.4, -0.4, 4],
  ];
  for (const [dx, dy, lineWidth] of outlinePasses) {
    paintAll(dx, dy, TAGLINE_INK, 'stroke', lineWidth);
  }
  paintAll(0, 0, TAGLINE_INK, 'fill');

  ctx.drawImage(layer, 0, 0);

  for (let i = 0; i < 18; i++) {
    const point = inkPoints[Math.floor(rng() * inkPoints.length)];
    const px = point % w;
    const py = Math.floor(point / w);
    const angle = rng() * Math.PI * 2;
    const dist = 3 + rng() * 9;
    const x = Math.round(px + Math.cos(angle) * dist);
    const y = Math.round(py + Math.sin(angle) * dist);
    if (x < 1 || y < 1 || x >= w - 2 || y >= h - 2) continue;
    ctx.globalAlpha = 0.55 + rng() * 0.4;
    ctx.fillStyle = rgbCss(sprayColors[Math.floor(rng() * sprayColors.length)]);
    const big = rng() < 0.35 ? 2 : 1;
    ctx.fillRect(x, y, big, big);
  }
  ctx.globalAlpha = 1;
}

function generateTaglineTexture(scene: Phaser.Scene, text: string): void {
  if (scene.textures.exists(TITLE_TEXTURES.tagline)) return;
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return;
  probe.font = TAGLINE_FONT;
  const textWidth = Math.ceil(probe.measureText(text).width);
  const width = textWidth + 58;
  createLogicalCanvasTexture(scene, TITLE_TEXTURES.tagline, width, TAGLINE_HEIGHT, (ctx, w, h) => drawTagline(ctx, text, w, h));
}

export function generateTitleTextures(scene: Phaser.Scene, tagline: string): void {
  if (!scene.textures.exists(TITLE_TEXTURES.ground)) {
    createLogicalCanvasTexture(scene, TITLE_TEXTURES.ground, VIEW_W, TITLE_GROUND_HEIGHT, (ctx, w, h) => drawGround(ctx, w, h));
  }
  if (!scene.textures.exists(TITLE_TEXTURES.petal)) {
    createLogicalCanvasTexture(scene, TITLE_TEXTURES.petal, 3, 3, (ctx) => drawPetal(ctx));
  }
  generateTaglineTexture(scene, tagline);
}
