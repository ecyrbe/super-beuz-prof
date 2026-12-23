import type Phaser from 'phaser';
import { CUTSCENE_TEXTURES } from './cutsceneArt';
import { createLogicalCanvasTexture } from './canvasHiDpi';

export const CUTSCENE_THUMB_W = 56;
export const CUTSCENE_THUMB_H = 21;

const SOURCE_H = 216;
const BAND_H = 144;

function cropTop(backdrop: string): number {
  if (backdrop === CUTSCENE_TEXTURES.mariage) return 4;
  if (backdrop === CUTSCENE_TEXTURES.rocketCabin) return 0;
  return 58;
}

export function cutsceneThumbKey(backdrop: string): string {
  return `cinematic-thumb-${backdrop}`;
}

function drawBackdropCrop(
  scene: Phaser.Scene,
  backdrop: string,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  ctx.imageSmoothingEnabled = true;
  if (!scene.textures.exists(backdrop)) {
    ctx.fillStyle = '#24304a';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const skyMatch = /^bg-(.+)-sky$/.exec(backdrop);
  const farKey = skyMatch ? `bg-${skyMatch[1]}-far` : null;
  const yFrac = cropTop(backdrop) / SOURCE_H;
  const hFrac = BAND_H / SOURCE_H;
  const layers: Array<{ texture: string; widthFraction: number }> = [
    { texture: backdrop, widthFraction: 1 },
  ];
  if (farKey && scene.textures.exists(farKey)) {
    layers.push({ texture: farKey, widthFraction: 0.5 });
  }
  for (const layer of layers) {
    const source = scene.textures.get(layer.texture).getSourceImage() as
      | HTMLImageElement
      | HTMLCanvasElement;
    const sw = source.width * layer.widthFraction;
    const sh = source.height * hFrac;
    ctx.drawImage(source, 0, source.height * yFrac, sw, sh, 0, 0, w, h);
  }
}

export function ensureCutsceneThumbnail(scene: Phaser.Scene, backdrop: string): string {
  const key = cutsceneThumbKey(backdrop);
  if (scene.textures.exists(key)) return key;
  createLogicalCanvasTexture(
    scene,
    key,
    CUTSCENE_THUMB_W,
    CUTSCENE_THUMB_H,
    (ctx, w, h) => drawBackdropCrop(scene, backdrop, ctx, w, h),
    { smoothing: true },
  );
  return key;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function ensureBackdropPreview(
  scene: Phaser.Scene,
  backdrop: string,
  width: number,
  height: number,
  radius = 2.5,
): string {
  const key = `backdrop-preview-${backdrop}-${width}x${height}-r${radius}`;
  if (scene.textures.exists(key)) return key;
  createLogicalCanvasTexture(
    scene,
    key,
    width,
    height,
    (ctx, w, h) => {
      ctx.save();
      roundedRectPath(ctx, 0, 0, w, h, radius);
      ctx.clip();
      drawBackdropCrop(scene, backdrop, ctx, w, h);
      ctx.restore();
    },
    { smoothing: true },
  );
  return key;
}
