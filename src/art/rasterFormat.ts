import { PALETTE } from '../config/palette';
import type { PixelMap } from './pixelMap';

export const RASTER_MAGIC = [0x50, 0x58, 0x31, 0x00] as const; // "PX1\0"
export const RASTER_HEADER_SIZE = 8;

const PALETTE_CHARS = Object.keys(PALETTE);
const CHAR_TO_INDEX = new Map<string, number>();
PALETTE_CHARS.forEach((ch, index) => CHAR_TO_INDEX.set(ch, index + 1));

export interface RasterEntry {
  url: string;
  width: number;
  height: number;
  source: string;
}

export interface RasterImage {
  width: number;
  height: number;
  /** One byte per pixel: 0 = transparent, 1..N = index in Object.keys(PALETTE) + 1. */
  pixels: Uint8Array;
}

export function encodeRaster(map: PixelMap): Uint8Array {
  const height = map.length;
  const width = map[0]?.length ?? 0;
  const out = new Uint8Array(RASTER_HEADER_SIZE + width * height);
  out.set(RASTER_MAGIC, 0);
  out[4] = width & 0xff;
  out[5] = (width >> 8) & 0xff;
  out[6] = height & 0xff;
  out[7] = (height >> 8) & 0xff;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = map[y][x];
      if (ch === '.') continue;
      const index = CHAR_TO_INDEX.get(ch);
      if (index === undefined) throw new Error(`Unknown palette char '${ch}'`);
      out[RASTER_HEADER_SIZE + y * width + x] = index;
    }
  }
  return out;
}

export function decodeRaster(input: Uint8Array | ArrayBuffer): RasterImage {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < RASTER_HEADER_SIZE) throw new Error('Raster too short');
  for (let i = 0; i < RASTER_MAGIC.length; i++) {
    if (bytes[i] !== RASTER_MAGIC[i]) throw new Error('Bad raster magic');
  }
  const width = bytes[4] | (bytes[5] << 8);
  const height = bytes[6] | (bytes[7] << 8);
  const expected = RASTER_HEADER_SIZE + width * height;
  if (bytes.length !== expected) {
    throw new Error(`Bad raster length ${bytes.length}, expected ${expected}`);
  }
  return {
    width,
    height,
    pixels: bytes.slice(RASTER_HEADER_SIZE),
  };
}

export function rasterToPixelMap(image: RasterImage): PixelMap {
  if (image.pixels.length !== image.width * image.height) {
    throw new Error('Raster pixel buffer size mismatch');
  }
  const rows: string[] = [];
  for (let y = 0; y < image.height; y++) {
    let row = '';
    for (let x = 0; x < image.width; x++) {
      const index = image.pixels[y * image.width + x];
      if (index === 0) row += '.';
      else {
        const ch = PALETTE_CHARS[index - 1];
        if (ch === undefined) throw new Error(`Bad palette index ${index}`);
        row += ch;
      }
    }
    rows.push(row);
  }
  return rows;
}
