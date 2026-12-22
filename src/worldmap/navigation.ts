export type SpatialDirection = 'left' | 'right' | 'up' | 'down';

export interface SpatialPoint {
  index: number;
  x: number;
  y: number;
}

interface Candidate {
  point: SpatialPoint;
  dx: number;
  dy: number;
  primary: number;
  across: number;
  aligned: boolean;
  score: number;
  distance: number;
}

const CONE_SLOPE = 0.5;
const SIDEWAYS_WEIGHT = 0.65;

function preferCandidate(best: Candidate | null, candidate: Candidate): Candidate {
  if (!best) return candidate;
  if (candidate.score < best.score - 1e-9) return candidate;
  if (Math.abs(candidate.score - best.score) <= 1e-9) {
    if (candidate.distance < best.distance - 1e-9) return candidate;
    if (
      Math.abs(candidate.distance - best.distance) <= 1e-9 &&
      candidate.point.index < best.point.index
    ) {
      return candidate;
    }
  }
  return best;
}

function preferClosest(best: Candidate | null, candidate: Candidate): Candidate {
  if (!best) return candidate;
  if (candidate.distance < best.distance - 1e-9) return candidate;
  if (
    Math.abs(candidate.distance - best.distance) <= 1e-9 &&
    candidate.point.index < best.point.index
  ) {
    return candidate;
  }
  return best;
}

export function pickSpatialNeighbor(
  points: readonly SpatialPoint[],
  currentIndex: number,
  direction: SpatialDirection,
): number | null {
  const current = points.find((point) => point.index === currentIndex);
  if (!current) return null;
  const others = points.filter((point) => point.index !== currentIndex);
  if (others.length === 0) return null;

  const candidates: Candidate[] = [];
  for (const point of others) {
    const dx = point.x - current.x;
    const dy = point.y - current.y;
    let primary = 0;
    let across = 0;
    if (direction === 'left') {
      primary = -dx;
      across = Math.abs(dy);
    } else if (direction === 'right') {
      primary = dx;
      across = Math.abs(dy);
    } else if (direction === 'up') {
      primary = -dy;
      across = Math.abs(dx);
    } else {
      primary = dy;
      across = Math.abs(dx);
    }
    if (primary <= 1e-6) continue;
    candidates.push({
      point,
      dx,
      dy,
      primary,
      across,
      aligned: primary >= CONE_SLOPE * across,
      score: primary + SIDEWAYS_WEIGHT * across,
      distance: Math.hypot(dx, dy),
    });
  }

  if (candidates.length === 0) {
    const extreme =
      direction === 'left'
        ? Math.max(...others.map((point) => point.x))
        : direction === 'right'
          ? Math.min(...others.map((point) => point.x))
          : direction === 'up'
            ? Math.max(...others.map((point) => point.y))
            : Math.min(...others.map((point) => point.y));
    const pool = others.filter((point) =>
      direction === 'left' || direction === 'right' ? point.x === extreme : point.y === extreme,
    );
    let best = pool[0];
    if (!best) return null;
    let bestAcross =
      direction === 'left' || direction === 'right'
        ? Math.abs(best.y - current.y)
        : Math.abs(best.x - current.x);
    for (const point of pool.slice(1)) {
      const across =
        direction === 'left' || direction === 'right'
          ? Math.abs(point.y - current.y)
          : Math.abs(point.x - current.x);
      if (across < bestAcross - 1e-9) {
        best = point;
        bestAcross = across;
      }
    }
    return best.index;
  }

  const aligned = candidates.filter((candidate) => candidate.aligned);
  if (aligned.length > 0) {
    return aligned.reduce<Candidate | null>(preferCandidate, null)?.point.index ?? null;
  }
  return candidates.reduce<Candidate | null>(preferClosest, null)?.point.index ?? null;
}
