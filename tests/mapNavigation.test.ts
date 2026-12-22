import { describe, expect, it } from 'vitest';
import {
  buildSymmetricNavigation,
  type NavigationMap,
  type SpatialDirection,
} from '../src/worldmap/navigation';
import { CITIES } from '../src/worldmap/cities';

const points = CITIES.map((city) => ({ id: city.id, x: city.x, y: city.y }));
const navigation: NavigationMap = buildSymmetricNavigation(points, {
  leftToRight: ['chateaubriant', 'nantes', 'paris', 'lyon', 'bourg'],
});

describe('symmetric city navigation map', () => {
  it('uses the precomputed horizontal and vertical cyclic chains', () => {
    const expected: Record<string, Record<SpatialDirection, string>> = {
      bourg: { left: 'lyon', right: 'chateaubriant', up: 'nantes', down: 'lyon' },
      lyon: { left: 'paris', right: 'bourg', up: 'bourg', down: 'paris' },
      paris: { left: 'nantes', right: 'lyon', up: 'lyon', down: 'chateaubriant' },
      nantes: { left: 'chateaubriant', right: 'paris', up: 'chateaubriant', down: 'bourg' },
      chateaubriant: { left: 'bourg', right: 'nantes', up: 'paris', down: 'nantes' },
    };
    expect(navigation).toEqual(expected);
    expect(navigation.lyon.left).toBe('paris');
    expect(navigation.lyon.right).toBe('bourg');
    expect(navigation.paris.left).toBe('nantes');
    expect(navigation.nantes.right).toBe('paris');
  });

  it('is perfectly symmetric: every move has an inverse in the opposite direction', () => {
    const opposite: Record<SpatialDirection, SpatialDirection> = {
      left: 'right',
      right: 'left',
      up: 'down',
      down: 'up',
    };
    for (const [cityId, moves] of Object.entries(navigation)) {
      for (const direction of ['left', 'right', 'up', 'down'] as const) {
        const target = moves[direction];
        expect(target, `${cityId} ${direction}`).toBeTruthy();
        if (!target) continue;
        expect(
          navigation[target][opposite[direction]],
          `${target} ${opposite[direction]} should return to ${cityId}`,
        ).toBe(cityId);
      }
    }
  });

  it('handles single-city maps without self-looping errors', () => {
    const single = buildSymmetricNavigation([{ id: 'only', x: 1, y: 1 }]);
    expect(single.only).toEqual({ left: 'only', right: 'only', up: 'only', down: 'only' });
  });
});
