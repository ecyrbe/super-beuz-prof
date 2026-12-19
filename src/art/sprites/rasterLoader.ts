import type { PixelMap } from '../pixelMap';
import { decodeRaster, rasterToPixelMap } from '../rasterFormat';
import { RASTER_SPRITES } from './generated/rasterManifest';

export async function loadRasterPixelMaps(): Promise<Record<string, PixelMap>> {
  const entries = await Promise.all(
    Object.entries(RASTER_SPRITES).map(async ([key, meta]) => {
      const response = await fetch(meta.url);
      if (!response.ok) throw new Error(`Failed to load raster ${key}: ${response.status}`);
      const image = decodeRaster(new Uint8Array(await response.arrayBuffer()));
      return [key, rasterToPixelMap(image)] as const;
    }),
  );
  return Object.fromEntries(entries);
}
