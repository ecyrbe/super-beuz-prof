import Phaser from 'phaser';
import { PALETTE } from '../config/palette';
import { RENDER_SCALE } from '../ui/hiDpi';
import { patchFrameDensity } from './frameDensity';
import { drawMap, type PixelMap } from './pixelMap';
import { decodeRaster, rasterToPixelMap } from './rasterFormat';
import { RASTER_SPRITES } from './sprites/generated/rasterManifest';

function downsample2x(map: PixelMap): PixelMap {
  const rows: string[] = [];
  for (let y = 0; y + 1 < map.length; y += 2) {
    let row = '';
    for (let x = 0; x + 1 < map[0].length; x += 2) row += map[y][x];
    rows.push(row);
  }
  return rows;
}

/**
 * Loads every binary raster (.px) listed in the generated manifest and turns it
 * into a Phaser canvas texture. Rasters are authored at 2× pixel density in
 * src/art/sprites/raster/ (built from SVG masters by `npm run art:build`).
 */
export async function generateCharacterTextures(scene: Phaser.Scene): Promise<void> {
  const hi = scene.game.renderer.type === Phaser.WEBGL;
  const entries = Object.entries(RASTER_SPRITES).filter(([key]) => !scene.textures.exists(key));
  await Promise.all(
    entries.map(async ([key, meta]) => {
      const response = await fetch(meta.url);
      if (!response.ok) throw new Error(`Failed to load raster ${key}: ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const image = decodeRaster(bytes);
      const expectedW = meta.width * RENDER_SCALE;
      const expectedH = meta.height * RENDER_SCALE;
      if (image.width !== expectedW || image.height !== expectedH) {
        throw new Error(`Raster ${key} size mismatch ${image.width}x${image.height}`);
      }
      const decoded = rasterToPixelMap(image);
      const map = hi ? decoded : downsample2x(decoded);
      const texW = hi ? expectedW : meta.width;
      const texH = hi ? expectedH : meta.height;
      const texture = scene.textures.createCanvas(key, texW, texH);
      if (!texture) throw new Error(`Impossible de créer la texture : ${key}`);
      const ctx = texture.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, texW, texH);
      drawMap(ctx, map, PALETTE);
      texture.refresh();
      if (hi) patchFrameDensity(texture, meta.width, meta.height);
    }),
  );
}
