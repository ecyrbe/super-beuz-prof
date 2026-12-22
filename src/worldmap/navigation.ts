export type SpatialDirection = 'left' | 'right' | 'up' | 'down';

export interface SpatialPoint {
  id?: string;
  index?: number;
  x: number;
  y: number;
}

export type NavigationMap<T extends string = string> = Record<
  T,
  Record<SpatialDirection, T | null>
>;

function sortedIds<T extends string>(
  points: ReadonlyArray<{ id: T; x: number; y: number }>,
  axis: 'x' | 'y',
): T[] {
  return [...points]
    .sort((a, b) => {
      const primary = a[axis] - b[axis];
      if (Math.abs(primary) > 1e-6) return primary;
      const secondary = axis === 'x' ? a.y - b.y : a.x - b.x;
      if (Math.abs(secondary) > 1e-6) return secondary;
      return a.id.localeCompare(b.id);
    })
    .map((point) => point.id);
}

export interface NavigationOrderOptions<T extends string> {
  leftToRight?: readonly T[];
  topToBottom?: readonly T[];
}

export function buildSymmetricNavigation<T extends string>(
  points: ReadonlyArray<{ id: T; x: number; y: number }>,
  options: NavigationOrderOptions<T> = {},
): NavigationMap<T> {
  const map = {} as NavigationMap<T>;
  for (const point of points) {
    map[point.id] = { left: null, right: null, up: null, down: null };
  }
  if (points.length === 0) return map;

  const applyOrder = (sorted: T[], override?: readonly T[]): T[] => {
    if (!override) return sorted;
    const known = new Set(sorted);
    const chosen = override.filter((id) => known.has(id));
    const used = new Set(chosen);
    return [...chosen, ...sorted.filter((id) => !used.has(id))];
  };
  const westToEast = applyOrder(sortedIds(points, 'x'), options.leftToRight);
  const northToSouth = applyOrder(sortedIds(points, 'y'), options.topToBottom);

  const link = (order: readonly T[], prev: SpatialDirection, next: SpatialDirection): void => {
    const count = order.length;
    for (let i = 0; i < count; i++) {
      const current = order[i];
      const previous = order[(i - 1 + count) % count];
      const following = order[(i + 1) % count];
      if (count === 1) {
        map[current][prev] = current;
        map[current][next] = current;
      } else {
        map[current][prev] = previous;
        map[current][next] = following;
      }
    }
  };

  link(westToEast, 'left', 'right');
  link(northToSouth, 'up', 'down');
  return map;
}
