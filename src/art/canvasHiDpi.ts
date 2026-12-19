import type Phaser from 'phaser';
import { RENDER_SCALE } from '../config/constants';
import { patchFrameDensity } from './frameDensity';

export function isHiDpiRenderer(scene: Phaser.Scene): boolean {
  return scene.game.renderer.type === 2; // Phaser.WEBGL
}

/**
 * Create a canvas texture from a logical-size draw callback.
 * In WebGL the texture is rendered at RENDER_SCALE× pixels and exposed to the
 * scene at its logical frame size (crisp 2× detail, unchanged layout).
 */
export function createLogicalCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  logicalW: number,
  logicalH: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: { smoothing?: boolean } = {},
): Phaser.Textures.CanvasTexture | null {
  const hi = isHiDpiRenderer(scene);
  const scale = hi ? RENDER_SCALE : 1;
  const tex = scene.textures.createCanvas(key, logicalW * scale, logicalH * scale);
  if (!tex) return null;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = options.smoothing === true;
  ctx.save();
  ctx.scale(scale, scale);
  draw(ctx, logicalW, logicalH);
  ctx.restore();
  tex.refresh();
  if (hi) patchFrameDensity(tex, logicalW, logicalH);
  return tex;
}

/** Draw into an existing logical-size callback + patch density. */
export function patchLogicalTexture(
  tex: Phaser.Textures.CanvasTexture,
  logicalW: number,
  logicalH: number,
): void {
  patchFrameDensity(tex, logicalW, logicalH);
}
