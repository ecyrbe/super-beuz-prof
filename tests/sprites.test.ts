import { describe, expect, it } from 'vitest';
import { PALETTE } from '../src/config/palette';
import { mapHeight, mapWidth, validateMap } from '../src/art/pixelMap';
import { CHARACTERS } from '../src/art/sprites/index';
import { allSpriteKeys, hasSprite, loadSprite } from './helpers/raster';

describe('pixel maps', () => {
  it('all binary rasters are rectangular and use only known palette chars', () => {
    const errors = allSpriteKeys().flatMap((name) => validateMap(name, loadSprite(name), PALETTE));
    expect(errors).toEqual([]);
    expect(allSpriteKeys().length).toBeGreaterThan(100);
  });

  it('every Beuz frame is 24x34', () => {
    const keys = allSpriteKeys().filter((key) => /^beuz-(idle|side)-/.test(key));
    expect(keys.length).toBeGreaterThanOrEqual(13);
    for (const key of keys) {
      const map = loadSprite(key);
      expect(mapWidth(map), key).toBe(48);
      expect(mapHeight(map), key).toBe(68);
    }
  });

  it('matches each character declared sprite size (normal/wide 24x28, tall 24x34, Viking 32x36)', () => {
    for (const character of CHARACTERS) {
      expect(hasSprite(character.spriteKey), character.id).toBe(true);
      const map = loadSprite(character.spriteKey);
      expect(mapWidth(map), character.id).toBe(character.size[0] * 2);
      expect(mapHeight(map), character.id).toBe(character.size[1] * 2);
    }
    const blondasse = CHARACTERS.find((c) => c.id === 'blondasse');
    expect(blondasse?.size).toEqual([32, 36]);
  });

  it('every character has two face idle frames (base + breathing)', () => {
    for (const character of CHARACTERS) {
      expect(hasSprite(`${character.id}-idle-0`), `${character.id}-idle-0`).toBe(true);
      expect(hasSprite(`${character.id}-idle-1`), `${character.id}-idle-1`).toBe(true);
      const frame0 = loadSprite(`${character.id}-idle-0`);
      const frame1 = loadSprite(`${character.id}-idle-1`);
      expect(mapWidth(frame1)).toBe(mapWidth(frame0));
      expect(mapHeight(frame1)).toBe(mapHeight(frame0));
      expect(frame1, `${character.id} idle frames should differ`).not.toEqual(frame0);
    }
  });

  it('every character has profile idle frames and a 4-frame profile walk cycle', () => {
    for (const character of CHARACTERS) {
      expect(hasSprite(`${character.id}-side-idle-0`), `${character.id}-side-idle-0`).toBe(true);
      expect(hasSprite(`${character.id}-side-idle-1`), `${character.id}-side-idle-1`).toBe(true);
      const idleA = loadSprite(`${character.id}-side-idle-0`);
      const idleB = loadSprite(`${character.id}-side-idle-1`);
      expect(idleB).not.toEqual(idleA);
      expect(mapWidth(idleA), `${character.id} side idle`).toBe(character.size[0] * 2);
      expect(mapHeight(idleA), `${character.id} side idle`).toBe(character.size[1] * 2);
      const walkFrames = [0, 1, 2, 3].map((i) => {
        expect(hasSprite(`${character.id}-side-walk-${i}`)).toBe(true);
        return loadSprite(`${character.id}-side-walk-${i}`);
      });
      for (const [i, frame] of walkFrames.entries()) {
        expect(mapWidth(frame), `${character.id}-side-walk-${i}`).toBe(character.size[0] * 2);
        expect(mapHeight(frame)).toBe(character.size[1] * 2);
      }
      expect(new Set(walkFrames.map((f) => f.join('\n'))).size).toBeGreaterThan(1);
    }
  });

  it('Beuz has profile run, jump and fall frames', () => {
    for (const key of [
      'beuz-side-run-0',
      'beuz-side-run-1',
      'beuz-side-run-2',
      'beuz-side-run-3',
      'beuz-side-jump-0',
      'beuz-side-fall-0',
    ]) {
      expect(hasSprite(key), key).toBe(true);
      const map = loadSprite(key);
      expect(mapWidth(map)).toBe(48);
      expect(mapHeight(map)).toBe(68);
    }
  });

  it('all characters have a unique sprite', () => {
    const keys = CHARACTERS.map((c) => c.spriteKey);
    expect(new Set(keys).size).toBe(CHARACTERS.length);
    expect(CHARACTERS).toHaveLength(11);
  });
});
