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

export function ensureCutsceneThumbnail(scene: Phaser.Scene, backdrop: string): string {
  const key = cutsceneThumbKey(backdrop);
  if (scene.textures.exists(key)) return key;
  const skyMatch = /^bg-(.+)-sky$/.exec(backdrop);
  const farKey = skyMatch ? `bg-${skyMatch[1]}-far` : null;
  const yFrac = cropTop(backdrop) / SOURCE_H;
  const hFrac = BAND_H / SOURCE_H;

  createLogicalCanvasTexture(
    scene,
    key,
    CUTSCENE_THUMB_W,
    CUTSCENE_THUMB_H,
    (ctx, w, h) => {
      ctx.imageSmoothingEnabled = true;
      if (!scene.textures.exists(backdrop)) {
        ctx.fillStyle = '#24304a';
        ctx.fillRect(0, 0, w, h);
        return;
      }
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
    },
    { smoothing: true },
  );
  return key;
}
