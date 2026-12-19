import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { PixelMap } from '../../src/art/pixelMap';
import { decodeRaster, rasterToPixelMap } from '../../src/art/rasterFormat';

export const RASTER_DIR = join(process.cwd(), 'src', 'art', 'sprites', 'raster');

export function hasSprite(key: string): boolean {
  return existsSync(join(RASTER_DIR, `${key}.px`));
}

export function loadSprite(key: string): PixelMap {
  const path = join(RASTER_DIR, `${key}.px`);
  if (!existsSync(path)) throw new Error(`Missing raster sprite: ${key}`);
  return rasterToPixelMap(decodeRaster(new Uint8Array(readFileSync(path))));
}

export function allSpriteKeys(): string[] {
  return readdirSync(RASTER_DIR)
    .filter((file) => file.endsWith('.px'))
    .map((file) => file.slice(0, -3))
    .sort();
}
