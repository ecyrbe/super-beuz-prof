import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RASTER_MAGIC, decodeRaster, encodeRaster, rasterToPixelMap } from '../src/art/rasterFormat';
import { RASTER_KEYS, RASTER_SPRITES } from '../src/art/sprites/generated/rasterManifest';
import { allSpriteKeys, loadSprite } from './helpers/raster';

describe('SVG → binary raster pipeline', () => {
  it('encodes and decodes the binary PX1 format losslessly', () => {
    const map = ['..K..', '.KWK.', 'KWWWK', '.KWK.', '..K..'];
    const bytes = encodeRaster(map);
    expect(Array.from(bytes.slice(0, 4))).toEqual([...RASTER_MAGIC]);
    expect(bytes[4] | (bytes[5] << 8)).toBe(5);
    expect(bytes[6] | (bytes[7] << 8)).toBe(5);
    expect(bytes.length).toBe(8 + 25);
    const image = decodeRaster(bytes);
    expect(image.width).toBe(5);
    expect(image.height).toBe(5);
    expect(rasterToPixelMap(image)).toEqual(map);
    expect(() => decodeRaster(bytes.slice(0, 10))).toThrow();
    const badMagic = bytes.slice();
    badMagic[0] = 0;
    expect(() => decodeRaster(badMagic)).toThrow();
  });

  it('stores every sprite as a .px binary file listed in the generated manifest', () => {
    const diskKeys = allSpriteKeys();
    expect([...RASTER_KEYS].sort()).toEqual(diskKeys);
    expect(diskKeys.length).toBeGreaterThan(100);
    for (const key of diskKeys) {
      const meta = RASTER_SPRITES[key];
      expect(meta, key).toBeDefined();
      if (!meta) continue;
      expect(meta.source.endsWith('.svg'), key).toBe(true);
      expect(meta.url).toBeTruthy();
      expect(meta.url).not.toMatch(/\.ts(\?|$)/);
      const map = loadSprite(key);
      expect(map[0].length, key).toBe(meta.width * 2);
      expect(map.length, key).toBe(meta.height * 2);
    }
  });

  it('has SVG masters for characters and every hand-authored sprite asset', () => {
    const characterSvgs = readdirSync(join(process.cwd(), 'art-src', 'characters')).filter((f) =>
      f.endsWith('.svg'),
    );
    const assetSvgs = readdirSync(join(process.cwd(), 'art-src', 'assets')).filter((f) =>
      f.endsWith('.svg'),
    );
    expect(characterSvgs.length).toBe(28);
    expect(characterSvgs).toContain('beuz-crouch.svg');
    expect(characterSvgs).toContain('alien.svg');
    expect(characterSvgs).toContain('alien-side.svg');
    expect(characterSvgs).toContain('beuz-side-crouch.svg');
    expect(assetSvgs.length).toBe(43);
    for (const key of [
      'collect-copy',
      'collect-lecture',
      'enemy-bug-0',
      'enemy-troll-0',
      'enemy-popup-0',
      'item-usb',
      'power-coffee',
      'power-star',
      'note-shot',
      'computer-usb',
      'boss-exception',
      'boss-gantt',
      'gri-fly-0',
      'prop-gantt',
      'fx-dust',
      'car-beuz',
      'traffic-car',
      'traffic-car-blue',
      'traffic-car-violet',
      'traffic-van',
      'traffic-van-gold',
      'traffic-van-pink',
    ]) {
      const svgPath = join(process.cwd(), 'art-src', 'assets', `${key}.svg`);
      expect(existsSync(svgPath), key).toBe(true);
      expect(RASTER_SPRITES[key], key).toBeDefined();
    }
    expect(existsSync(join(process.cwd(), 'art-src', 'assets', 'boss-bubble.svg'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'art-src', 'assets', 'boss-pv.svg'))).toBe(true);
    expect(RASTER_SPRITES['boss-pv']).toMatchObject({ width: 16, height: 12, source: 'assets/boss-pv.svg' });
    for (const key of ['boss-bubble-0', 'boss-bubble-1', 'boss-bubble-2']) {
      expect(RASTER_SPRITES[key], key).toBeDefined();
    }
    // No generated pixel-map TS code remains: sprites are binary files + manifest.
    const generatedDir = join(process.cwd(), 'src', 'art', 'sprites', 'generated');
    const tsFiles = readdirSync(generatedDir).filter((f) => f.endsWith('.ts'));
    expect(tsFiles).toEqual(['rasterManifest.ts']);
  });

  it('asset SVG masters are vector paths, not pixel-grid rectangles or embedded images', () => {
    const assetsDir = join(process.cwd(), 'art-src', 'assets');
    const files = readdirSync(assetsDir).filter((file) => file.endsWith('.svg'));
    expect(files.length).toBe(43);
    for (const file of files) {
      const svg = readFileSync(join(assetsDir, file), 'utf8');
      expect(svg, file).toContain('<path');
      expect(svg, file).not.toContain('<rect');
      expect(svg, file).not.toContain('<image');
      expect(svg, file).not.toContain('data:image');
      // Vector masters render at 10x their logical pixel size.
      const pw = Number(/data-pixel-width="(\d+)"/.exec(svg)?.[1]);
      const width = Number(/<svg[^>]*\swidth="(\d+)"/.exec(svg)?.[1]);
      expect(width, file).toBe(pw * 10);
    }
  });
});
