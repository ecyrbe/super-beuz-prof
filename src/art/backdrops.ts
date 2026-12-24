import { createLogicalCanvasTexture } from './canvasHiDpi';
import type Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';
import { pixelCircle, rect, type Ctx } from './canvasPrimitives';
import { cloud } from './backdropDrawHelpers';
import {
  BACKDROP_THEMES,
  isOutdoorTheme,
  OUTDOOR_SKY,
  type BackdropTheme,
  type InteriorTheme,
} from './backdropThemes';
import {
  drawAirport,
  drawBank,
  drawCampus,
  drawCastel,
  drawCity,
  drawGare,
  drawHighway,
  drawHospital,
  drawLaunchpad,
  drawTower,
} from './backdropsOutdoor';
import {
  drawAmphiFar,
  drawAmphiWall,
  drawBlocFar,
  drawBlocWall,
  drawDatacenterFar,
  drawDatacenterWall,
  drawRocketFar,
  drawRocketWall,
  drawTrainFar,
  drawTrainWall,
  drawTroneFar,
  drawTroneWall,
  drawWcFar,
  drawWcWall,
} from './backdropsInterior';

export { BACKDROP_THEMES, type BackdropTheme, type BackdropThemeInfo } from './backdropThemes';

export const FAR_LAYER_WIDTH = 768;

function drawSky(ctx: Ctx, theme: BackdropTheme, w: number, h: number): void {
  if (!isOutdoorTheme(theme)) {
    drawInteriorWall(ctx, theme, w, h);
    return;
  }
  const sky = OUTDOOR_SKY[theme];
  const bands = sky.bands;
  rect(ctx, 0, 0, w, h, bands[2]);
  rect(ctx, 0, 0, w, Math.round(h * 0.68), bands[1]);
  rect(ctx, 0, 0, w, Math.round(h * 0.36), bands[0]);

  const sun = sky.sun;
  pixelCircle(ctx, sun.x, sun.y, sun.r + 6, sun.halo, 4);
  pixelCircle(ctx, sun.x, sun.y, sun.r, sun.color, 4);

  for (const [x, y, cw] of sky.clouds) {
    cloud(ctx, x, y, cw, sky.cloudColors[0], sky.cloudColors[1]);
  }
}

type BackdropDraw = (ctx: Ctx, w: number, h: number) => void;

const FAR_DRAWS: Readonly<Record<BackdropTheme, BackdropDraw>> = {
  campus: drawCampus,
  city: drawCity,
  hospital: drawHospital,
  bank: drawBank,
  tower: drawTower,
  amphi: drawAmphiFar,
  bloc: drawBlocFar,
  datacenter: drawDatacenterFar,
  trone: drawTroneFar,
  highway: drawHighway,
  airport: drawAirport,
  launchpad: drawLaunchpad,
  gare: drawGare,
  castel: drawCastel,
  wc: drawWcFar,
  rocket: drawRocketFar,
  train: drawTrainFar,
};

function drawFar(ctx: Ctx, theme: BackdropTheme, w: number, h: number): void {
  FAR_DRAWS[theme](ctx, w, h);
}

const INTERIOR_WALL_DRAWS: Readonly<Record<InteriorTheme, BackdropDraw>> = {
  amphi: drawAmphiWall,
  bloc: drawBlocWall,
  datacenter: drawDatacenterWall,
  trone: drawTroneWall,
  wc: drawWcWall,
  rocket: drawRocketWall,
  train: drawTrainWall,
};

function drawInteriorWall(ctx: Ctx, theme: InteriorTheme, w: number, h: number): void {
  INTERIOR_WALL_DRAWS[theme](ctx, w, h);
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
