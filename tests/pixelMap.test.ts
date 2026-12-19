import { describe, expect, it } from 'vitest';
import { breatheFrame, composeMaps, drawMap, flipH, replaceRows, validateMap } from '../src/art/pixelMap';
import { PALETTE } from '../src/config/palette';

describe('pixelMap helpers', () => {
  it('flipH mirrors each row', () => {
    const map = ['ab.', '.cd'];
    expect(flipH(map)).toEqual(['.ba', 'dc.']);
  });

  it('replaceRows replaces only the given rows', () => {
    const map = ['aaa', 'bbb', 'ccc'];
    expect(replaceRows(map, { 1: 'xxx' })).toEqual(['aaa', 'xxx', 'ccc']);
  });

  it('composeMaps stacks maps vertically', () => {
    expect(composeMaps(['ab'], ['cd', 'ef'])).toEqual(['ab', 'cd', 'ef']);
  });

  it('breatheFrame shifts the upper body down one pixel and keeps the legs', () => {
    const map = ['..', 'aa', 'bb', 'cc', 'dd', 'ee'];
    expect(breatheFrame(map, 4)).toEqual(['..', '..', 'aa', 'bb', 'dd', 'ee']);
  });

  it('validateMap reports uneven rows and unknown palette chars', () => {
    const map = ['ab', 'abc', 'a?'];
    const errors = validateMap('test', map, { a: '#000', b: '#fff', c: '#f00' });
    expect(errors).toEqual([
      "test: row 1 has length 3, expected 2",
      "test: row 2 has unknown palette char '?'",
    ]);
  });

  it('validateMap accepts a valid map with transparent pixels', () => {
    expect(validateMap('ok', ['a.b', '.c.'], { a: '#000', b: '#fff', c: '#f00' })).toEqual([]);
  });

  it('drawMap fills one rect per visible pixel with palette colors', () => {
    const fills: Array<{ style: string; x: number; y: number; size: number }> = [];
    const ctx = {
      fillStyle: '',
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ style: this.fillStyle, x, y, size: w });
        expect(w).toBe(h);
      },
    } as unknown as CanvasRenderingContext2D;

    drawMap(ctx, ['A.', '.B'], PALETTE, 2, 10, 20);

    expect(fills).toEqual([
      { style: PALETTE.A, x: 10, y: 20, size: 2 },
      { style: PALETTE.B, x: 12, y: 22, size: 2 },
    ]);
  });
});
