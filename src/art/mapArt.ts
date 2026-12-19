import type Phaser from 'phaser';
import { patchFrameDensity } from './frameDensity';
import { isHiDpiRenderer } from './canvasHiDpi';
import { MAP_WORLD } from '../worldmap/campaign';
import { GEO_FRANCE, GEO_NEIGHBOURS, type MapPolygon } from './franceGeo';

export const MAP_BG_TEXTURE = 'map-bg';
export const MAP_TEXTURE_SCALE = 4;

type Ctx = CanvasRenderingContext2D;

function tracePolygon(ctx: Ctx, points: MapPolygon): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function traceAll(ctx: Ctx, polygons: readonly MapPolygon[]): void {
  ctx.beginPath();
  for (const polygon of polygons) {
    polygon.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
}

function curve(
  ctx: Ctx,
  points: ReadonlyArray<readonly [number, number]>,
  color: string,
  width: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.stroke();
}

function mapLabel(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  font = '600',
  family = 'Verdana, Geneva, sans-serif',
): void {
  ctx.font = `${font} ${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawCompass(ctx: Ctx, cx: number, cy: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(43, 33, 100, 0.72)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
  ctx.stroke();

  const rose = (r: number): void => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + 1.5, cy - 1.5);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + 1.5, cy + 1.5);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - 1.5, cy + 1.5);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - 1.5, cy - 1.5);
    ctx.closePath();
  };
  rose(7);
  ctx.fillStyle = 'rgba(42, 84, 112, 0.7)';
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 205, 80, 0.95)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7);
  ctx.lineTo(cx + 1.5, cy - 1.5);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7);
  ctx.lineTo(cx - 1.5, cy - 1.5);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 95, 165, 0.95)';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 7);
  ctx.lineTo(cx + 1.5, cy + 1.5);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx - 1.5, cy + 1.5);
  ctx.closePath();
  ctx.fill();

  mapLabel(ctx, 'N', cx, cy - 10.5, 4.6, 'rgba(43, 33, 100, 0.95)');
  ctx.restore();
}

function drawFranceMap(ctx: Ctx, w: number, h: number): void {
  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#7fe0ff');
  sea.addColorStop(0.5, '#4cc4f2');
  sea.addColorStop(1, '#34aee8');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 0.75;
  ctx.lineCap = 'round';
  for (let row = 0; row < 12; row++) {
    const y = 12 + row * 19;
    for (let col = 0; col < 10; col++) {
      const x = 6 + col * 42 + (row % 2) * 20;
      if (x > w - 14) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y - 1.6, x + 8, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 5);
      ctx.quadraticCurveTo(x + 15, y + 3.6, x + 18, y + 5);
      ctx.stroke();
    }
  }

  // Neighbouring countries (bright pastel patchwork).
  const neighbourColors: Readonly<Record<string, readonly [string, string]>> = {
    Spain: ['#ffd2a1', '#dc8d4e'],
    Italy: ['#bff2ae', '#62b36d'],
    Switzerland: ['#ffc1c8', '#d4687f'],
    Germany: ['#ffec9e', '#c9a22f'],
    Belgium: ['#dfccff', '#8f6ad4'],
    Luxembourg: ['#c9ebff', '#5f9bd6'],
    'United Kingdom': ['#ffd0e5', '#cf6da4'],
    Ireland: ['#c4f4df', '#53b894'],
    Netherlands: ['#ffd4b8', '#d47a4a'],
    Andorra: ['#ffe3f1', '#c77fa8'],
  };
  ctx.lineJoin = 'round';
  for (const country of GEO_NEIGHBOURS) {
    const [fill, stroke] = neighbourColors[country.name] ?? ['#f2e8ff', '#a890c8'];
    traceAll(ctx, country.polygons);
    ctx.fillStyle = fill;
    ctx.fill('nonzero');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // France drop shadow.
  ctx.save();
  ctx.translate(1.2, 1.8);
  traceAll(ctx, GEO_FRANCE);
  ctx.fillStyle = 'rgba(43, 33, 100, 0.3)';
  ctx.fill('nonzero');
  ctx.restore();

  // France fill.
  traceAll(ctx, GEO_FRANCE);
  const franceFill = ctx.createLinearGradient(0, 24, 0, 212);
  franceFill.addColorStop(0, '#fff4b5');
  franceFill.addColorStop(0.55, '#ffe6a0');
  franceFill.addColorStop(1, '#ffd884');
  ctx.fillStyle = franceFill;
  ctx.fill('nonzero');

  // Rivers clipped to France.
  ctx.save();
  traceAll(ctx, GEO_FRANCE);
  ctx.clip('nonzero');

  // Rivers: Loire, Seine, Rhône, Garonne.
  curve(
    ctx,
    [
      [131, 122],
      [116, 86],
      [100, 96],
      [84, 95],
      [70, 99],
      [62, 99],
    ],
    'rgba(38, 132, 255, 0.95)',
    1.5,
  );
  curve(
    ctx,
    [
      [137, 81],
      [122, 68],
      [105, 57],
      [92, 56],
    ],
    'rgba(46, 158, 255, 0.92)',
    1.35,
  );
  curve(
    ctx,
    [
      [171, 119],
      [154, 127],
      [154, 146],
      [152, 165],
      [156, 174],
    ],
    'rgba(38, 132, 255, 0.95)',
    1.5,
  );
  curve(
    ctx,
    [
      [110, 168],
      [95, 155],
      [83, 144],
      [76, 132],
    ],
    'rgba(46, 158, 255, 0.9)',
    1.35,
  );
  ctx.restore();

  // France coastline.
  for (const polygon of GEO_FRANCE) {
    tracePolygon(ctx, polygon);
    ctx.strokeStyle = '#4b3d9e';
    ctx.lineWidth = 1.45;
    ctx.stroke();
  }

  // Country and sea labels.
  mapLabel(ctx, 'ROYAUME-UNI', 62, 25, 4.4, 'rgba(98, 52, 128, 0.9)');
  mapLabel(ctx, 'BELGIQUE', 147, 23, 4.2, 'rgba(86, 48, 132, 0.9)');
  mapLabel(ctx, 'ALLEMAGNE', 216, 38, 4.4, 'rgba(112, 74, 24, 0.9)');
  mapLabel(ctx, 'SUISSE', 206, 106, 4.2, 'rgba(132, 44, 74, 0.9)');
  mapLabel(ctx, 'ITALIE', 223, 166, 4.4, 'rgba(32, 104, 62, 0.9)');
  mapLabel(ctx, 'ESPAGNE', 60, 204, 4.8, 'rgba(140, 68, 24, 0.92)');
  mapLabel(ctx, 'MANCHE', 82, 43, 4.2, 'rgba(18, 84, 138, 0.82)', 'italic');
  mapLabel(ctx, 'OCÉAN', 26, 146, 4.2, 'rgba(18, 84, 138, 0.82)', 'italic');
  mapLabel(ctx, 'ATLANTIQUE', 28, 153, 4.2, 'rgba(18, 84, 138, 0.82)', 'italic');
  mapLabel(ctx, 'MÉDITERRANÉE', 170, 206, 4.2, 'rgba(18, 84, 138, 0.82)', 'italic');

  drawCompass(ctx, 22, 124);
}

export function generateMapTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(MAP_BG_TEXTURE)) return;
  const scale = MAP_TEXTURE_SCALE;
  const tex = scene.textures.createCanvas(
    MAP_BG_TEXTURE,
    MAP_WORLD.width * scale * (isHiDpiRenderer(scene) ? 2 : 1),
    MAP_WORLD.height * scale * (isHiDpiRenderer(scene) ? 2 : 1),
  );
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.save();
  const hi = isHiDpiRenderer(scene);
  const rs = hi ? 2 : 1;
  ctx.scale(scale * rs, scale * rs);
  drawFranceMap(ctx, MAP_WORLD.width, MAP_WORLD.height);
  ctx.restore();
  tex.refresh();
  if (hi) patchFrameDensity(tex, MAP_WORLD.width, MAP_WORLD.height);
}
