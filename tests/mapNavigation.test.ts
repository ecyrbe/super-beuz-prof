import { describe, expect, it } from 'vitest';
import { pickSpatialNeighbor, type SpatialDirection, type SpatialPoint } from '../src/worldmap/navigation';
import { CITIES } from '../src/worldmap/cities';

const points: SpatialPoint[] = CITIES.map((city, index) => ({
  index,
  x: city.x,
  y: city.y,
}));
const indexOf = (id: string): number => CITIES.findIndex((city) => city.id === id);

describe('spatial map navigation', () => {
  it('moves in compass directions using the city marker positions', () => {
    const expected: Record<string, Record<SpatialDirection, string>> = {
      bourg: { left: 'lyon', right: 'nantes', up: 'paris', down: 'lyon' },
      lyon: { left: 'paris', right: 'bourg', up: 'bourg', down: 'paris' },
      paris: { left: 'chateaubriant', right: 'bourg', up: 'lyon', down: 'nantes' },
      nantes: { left: 'bourg', right: 'paris', up: 'chateaubriant', down: 'lyon' },
      chateaubriant: { left: 'nantes', right: 'paris', up: 'paris', down: 'nantes' },
    };
    for (const [cityId, moves] of Object.entries(expected)) {
      const from = indexOf(cityId);
      for (const direction of ['left', 'right', 'up', 'down'] as const) {
        const next = pickSpatialNeighbor(points, from, direction);
        expect(next, `${cityId} ${direction}`).toBe(indexOf(moves[direction]));
      }
    }
  });

  it('falls back to the nearest same-side city before wrapping, and wraps at real edges', () => {
    const grid: SpatialPoint[] = [
      { index: 0, x: 0, y: 50 },
      { index: 1, x: 2, y: 40 },
      { index: 2, x: 60, y: 50 },
      { index: 3, x: 62, y: 10 },
    ];
    expect(pickSpatialNeighbor(grid, 0, 'right')).toBe(2);
    expect(pickSpatialNeighbor(grid, 0, 'left')).toBe(3);
    expect(pickSpatialNeighbor(grid, 3, 'right')).toBe(0);
    expect(pickSpatialNeighbor(grid, 3, 'up')).toBe(2);
    expect(pickSpatialNeighbor(grid, 0, 'down')).toBe(3);
    expect(pickSpatialNeighbor(points, 999, 'left')).toBeNull();
    expect(pickSpatialNeighbor([{ index: 0, x: 1, y: 1 }], 0, 'left')).toBeNull();
  });
});
