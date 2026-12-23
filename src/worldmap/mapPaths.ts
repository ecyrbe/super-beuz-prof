export interface NavCityPoint {
  id: string;
  x: number;
  y: number;
}

export interface WalkSegment {
  ax: number;
  ay: number;
  cx: number;
  cy: number;
  bx: number;
  by: number;
}

export interface PathPoint {
  x: number;
  y: number;
}

export function curveSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  offset: readonly [number, number],
): WalkSegment {
  return {
    ax,
    ay,
    cx: (ax + bx) / 2 + offset[0],
    cy: (ay + by) / 2 + offset[1],
    bx,
    by,
  };
}

export function reverseSegment(segment: WalkSegment): WalkSegment {
  return {
    ax: segment.bx,
    ay: segment.by,
    cx: segment.cx,
    cy: segment.cy,
    bx: segment.ax,
    by: segment.ay,
  };
}

export function overviewWalkPath(
  routeCities: readonly NavCityPoint[],
  segmentOffsets: Readonly<Record<string, readonly [number, number]>>,
  fromId: string,
  toId: string,
): WalkSegment[] {
  const count = routeCities.length;
  const fromRoute = routeCities.findIndex((city) => city.id === fromId);
  const toRoute = routeCities.findIndex((city) => city.id === toId);
  if (fromRoute < 0 || toRoute < 0 || fromRoute === toRoute || count === 0) return [];
  const edges: WalkSegment[] = [];
  for (let i = 0; i < count; i++) {
    const a = routeCities[i];
    const b = routeCities[(i + 1) % count];
    const offset = segmentOffsets[`${a.id}->${b.id}`] ?? [0, 0];
    edges.push(curveSegment(a.x, a.y, b.x, b.y, offset));
  }
  const forward = (toRoute - fromRoute + count) % count;
  const backward = count - forward;
  const path: WalkSegment[] = [];
  if (forward <= backward) {
    for (let step = 0; step < forward; step++) {
      path.push(edges[(fromRoute + step) % count]);
    }
  } else {
    for (let step = 0; step < backward; step++) {
      const edge = edges[(fromRoute - 1 - step + count) % count];
      path.push(reverseSegment(edge));
    }
  }
  return path;
}

export function actWalkPath(
  nodes: ReadonlyArray<{ x: number; y: number }>,
  fromAct: number,
  toAct: number,
): WalkSegment[] {
  const low = Math.min(fromAct, toAct);
  const high = low + 1;
  const a = nodes[low];
  const b = nodes[high];
  if (!a || !b) return [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = 6 * (low % 2 === 0 ? 1 : -1);
  const cx = (a.x + b.x) / 2 + (-dy / len) * bend;
  const cy = (a.y + b.y) / 2 + (dx / len) * bend;
  return toAct > fromAct
    ? [{ ax: a.x, ay: a.y, cx, cy, bx: b.x, by: b.y }]
    : [{ ax: b.x, ay: b.y, cx, cy, bx: a.x, by: a.y }];
}

export function sampleWalkPath(
  segments: readonly WalkSegment[],
  steps = 18,
): PathPoint[] {
  const samples: PathPoint[] = [];
  for (const segment of segments) {
    for (let i = 0; i <= steps; i++) {
      if (samples.length > 0 && i === 0) continue;
      samples.push(quadraticPoint(segment, i / steps));
    }
  }
  return samples;
}

export function pointSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lengthSq = vx * vx + vy * vy;
  const t =
    lengthSq > 0
      ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lengthSq))
      : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function quadraticPoint(segment: WalkSegment, t: number): PathPoint {
  const inv = 1 - t;
  return {
    x:
      inv * inv * segment.ax +
      2 * inv * t * segment.cx +
      t * t * segment.bx,
    y:
      inv * inv * segment.ay +
      2 * inv * t * segment.cy +
      t * t * segment.by,
  };
}

export function dottedCurvePoints(
  segment: WalkSegment,
  spacing = 7,
  minDots = 3,
): PathPoint[] {
  const len = Math.hypot(segment.bx - segment.ax, segment.by - segment.ay) || 1;
  const dots = Math.max(minDots, Math.round(len / spacing));
  const points: PathPoint[] = [];
  for (let k = 1; k < dots; k++) {
    points.push(quadraticPoint(segment, k / dots));
  }
  return points;
}
