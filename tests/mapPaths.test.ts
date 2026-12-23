import { describe, expect, it } from 'vitest';
import {
  actWalkPath,
  curveSegment,
  dottedCurvePoints,
  overviewWalkPath,
  pointSegmentDistance,
  quadraticPoint,
  reverseSegment,
  sampleWalkPath,
} from '../src/worldmap/mapPaths';
import {
  computeRestingSpot,
  precomputeRestingSpots,
  type WalkerFootprint,
} from '../src/worldmap/walkerPlacement';

const route = [
  { id: 'a', x: 0, y: 0 },
  { id: 'b', x: 10, y: 0 },
  { id: 'c', x: 20, y: 10 },
];
const offsets = { 'a->b': [0, 2], 'b->c': [4, 0], 'c->a': [0, -4] } as const;

describe('map walk path geometry', () => {
  it('builds shortest cyclic overview paths using the shared segment offsets', () => {
    const direct = overviewWalkPath(route, offsets, 'a', 'b');
    expect(direct).toEqual([{ ax: 0, ay: 0, cx: 5, cy: 2, bx: 10, by: 0 }]);
    const backward = overviewWalkPath(route, offsets, 'b', 'a');
    expect(backward).toEqual([reverseSegment(direct[0])]);
    const around = overviewWalkPath(route, offsets, 'b', 'c');
    expect(around).toHaveLength(1);
    expect(around[0]).toMatchObject({ ax: 10, ay: 0, bx: 20, by: 10 });
    expect(overviewWalkPath(route, offsets, 'a', 'missing')).toEqual([]);
  });

  it('builds act curves in travel direction, matching the dotted-path bend', () => {
    const nodes = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 10 },
    ];
    const forward = actWalkPath(nodes, 0, 1);
    const backward = actWalkPath(nodes, 1, 0);
    expect(forward).toHaveLength(1);
    expect(backward).toEqual([reverseSegment(forward[0])]);
    const reversed = reverseSegment(curveSegment(0, 0, 10, 0, [0, 2]));
    expect(reversed).toEqual({ ax: 10, ay: 0, cx: 5, cy: 2, bx: 0, by: 0 });
  });

  it('derives dotted route points from the same quadratic segments as the walker', () => {
    const segment = curveSegment(0, 0, 10, 0, [0, 2]);
    expect(quadraticPoint(segment, 0.5)).toEqual({ x: 5, y: 1 });
    const dots = dottedCurvePoints(segment);
    expect(dots).toHaveLength(2);
    expect(dots[0]).toEqual(quadraticPoint(segment, 1 / 3));
    expect(dots[1]).toEqual(quadraticPoint(segment, 2 / 3));
  });

  it('samples path endpoints and measures point-to-segment distances', () => {
    const points = sampleWalkPath([curveSegment(0, 0, 10, 0, [0, 2])], 10);
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points[points.length - 1]).toEqual({ x: 10, y: 0 });
    expect(pointSegmentDistance(5, 3, 0, 0, 10, 0)).toBeCloseTo(3);
    expect(pointSegmentDistance(-5, 0, 0, 0, 10, 0)).toBeCloseTo(5);
    expect(pointSegmentDistance(15, 4, 0, 0, 10, 0)).toBeCloseTo(Math.hypot(5, 4));
  });
});

describe('walker resting placement', () => {
  const footprint: WalkerFootprint = { halfW: 5.8, bodyH: 16 };
  const area = { left: 3, right: 240, top: 21, bottom: 213 };

  it('avoids labels, circles, and the map bounds', () => {
    const left = computeRestingSpot(
      { x: 40, y: 80 },
      true,
      footprint,
      [{ left: 20, right: 60, top: 50, bottom: 90 }],
      [{ x: 40, y: 80, r: 8 }],
      [],
      area,
    );
    expect(left.x).toBeGreaterThanOrEqual(3);
    expect(left.y).toBeGreaterThanOrEqual(21);
    expect(left.x).toBeLessThanOrEqual(240);
    expect(left.y).toBeLessThanOrEqual(213);
    expect(Math.hypot(left.x - 40, left.y - 80)).toBeGreaterThan(8);
  });

  it('precomputes distinct spots for neighbouring markers', () => {
    const spots = precomputeRestingSpots(
      [
        { index: 0, kind: 'city', x: 154, y: 127, label: null },
        { index: 1, kind: 'city', x: 159, y: 118, label: null },
      ],
      footprint,
      area,
    );
    expect(spots.size).toBe(2);
    const first = spots.get(0)!;
    const second = spots.get(1)!;
    expect(first).not.toEqual(second);
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThan(10);
  });
});
