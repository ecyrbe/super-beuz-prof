import type Phaser from 'phaser';

/** Render a high-resolution canvas texture at its logical size in the 384×216 world (WebGL). */
export function patchFrameDensity(
  texture: Phaser.Textures.CanvasTexture,
  logicalW: number,
  logicalH: number,
): void {
  const frame = texture.get();
  const halfW = Math.floor(logicalW / 2);
  const halfH = Math.floor(logicalH / 2);
  frame.cutWidth = logicalW;
  frame.cutHeight = logicalH;
  frame.width = logicalW;
  frame.height = logicalH;
  frame.halfWidth = halfW;
  frame.halfHeight = halfH;
  frame.centerX = halfW;
  frame.centerY = halfH;
  const data = (frame as unknown as { data: { sourceSize: { w: number; h: number }; spriteSourceSize: { w: number; h: number }; drawImage: { width: number; height: number } } }).data;
  data.sourceSize.w = logicalW;
  data.sourceSize.h = logicalH;
  data.spriteSourceSize.w = logicalW;
  data.spriteSourceSize.h = logicalH;
  data.drawImage.width = logicalW;
  data.drawImage.height = logicalH;
  frame.u0 = 0;
  frame.v0 = 0;
  frame.u1 = 1;
  frame.v1 = 1;
}
