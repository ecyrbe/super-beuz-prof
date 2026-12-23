export interface WalkerFootprint {
  halfW: number;
  bodyH: number;
}

export interface RectBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PlacementCircle {
  x: number;
  y: number;
  r: number;
}

export interface PlacementArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PlacementItem {
  index: number;
  kind: 'city' | 'act';
  x: number;
  y: number;
  label: { x: number; y: number; width: number; height: number } | null;
}

export interface PlacementPoint {
  x: number;
  y: number;
}

function rectsOverlap(a: RectBounds, b: RectBounds): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function computeRestingSpot(
  target: PlacementPoint,
  isCity: boolean,
  footprint: WalkerFootprint,
  labelRects: readonly RectBounds[],
  circles: readonly PlacementCircle[],
  occupied: readonly RectBounds[],
  area: PlacementArea,
): PlacementPoint {
  const bottomPad = 1.5;
  const valid = (x: number, y: number): boolean => {
    const body = {
      left: x - footprint.halfW,
      right: x + footprint.halfW,
      top: y - footprint.bodyH,
      bottom: y + bottomPad,
    };
    if (body.left < area.left || body.right > area.right) return false;
    if (body.top < area.top || body.bottom > area.bottom) return false;
    if (labelRects.some((rect) => rectsOverlap(body, rect))) return false;
    if (occupied.some((rect) => rectsOverlap(body, rect))) return false;
    for (const circle of circles) {
      const nearestX = Math.min(body.right, Math.max(body.left, circle.x));
      const nearestY = Math.min(body.bottom, Math.max(body.top, circle.y));
      if (Math.hypot(nearestX - circle.x, nearestY - circle.y) < circle.r) return false;
    }
    return true;
  };
  let best: PlacementPoint | null = null;
  let bestCost = Infinity;
  const minRadius = isCity ? 6 : 11;
  for (let dx = -40; dx <= 40; dx += 2) {
    for (let dy = -18; dy <= 32; dy += 2) {
      const x = target.x + dx;
      const y = target.y + dy;
      if (Math.hypot(dx, dy) < minRadius) continue;
      if (!valid(x, y)) continue;
      const cost =
        Math.hypot(dx, dy) +
        (dx < 0 ? 4 : 0) +
        (dy < 0 ? 2 : 0) +
        (Math.abs(dy) > Math.abs(dx) ? 1.5 : 0);
      if (cost < bestCost) {
        bestCost = cost;
        best = { x, y };
      }
    }
  }
  return best ?? { x: target.x + (isCity ? 10.5 : 16.5), y: target.y + (isCity ? 1.5 : 2) };
}

export function precomputeRestingSpots(
  items: readonly PlacementItem[],
  footprint: WalkerFootprint,
  area: PlacementArea,
): Map<number, PlacementPoint> {
  const map = new Map<number, PlacementPoint>();
  const labelRects: RectBounds[] = [];
  const circles: PlacementCircle[] = [];
  const occupied: RectBounds[] = [];
  for (const item of items) {
    circles.push({
      x: item.x,
      y: item.y,
      r: item.kind === 'city' ? 6.2 : 11.5,
    });
    if (item.label) {
      labelRects.push({
        left: item.label.x - 2,
        right: item.label.x + item.label.width + 2,
        top: item.label.y - 2,
        bottom: item.label.y + item.label.height + 2,
      });
    }
  }
  for (const item of items) {
    const spot = computeRestingSpot(
      { x: item.x, y: item.y },
      item.kind === 'city',
      footprint,
      labelRects,
      circles,
      occupied,
      area,
    );
    map.set(item.index, spot);
    occupied.push({
      left: spot.x - (footprint.halfW + 2),
      right: spot.x + (footprint.halfW + 2),
      top: spot.y - (footprint.bodyH + 2),
      bottom: spot.y + 3.5,
    });
  }
  return map;
}
