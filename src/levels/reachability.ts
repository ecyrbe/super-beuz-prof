import { TILE } from '../config/constants';
import type { ReachLink } from './types';

// Conservative movement model for the grown hitbox (14x28, scaled 1) which is
// the largest Beuz can be; tiny Beuz (scale 0.65, 9.1x18.2) has strictly more
// room everywhere.
const SOLID = new Set(['#', '=', '?', 'C', 'N', 'S', 'R', 'B', 'D', 'w', '1', '2', 'X']);

const nodeKey = (c: number, r: number): string => `${c},${r}`;

export function computeReachableNodes(
  rows: readonly string[],
  width: number,
  height: number,
  spawn: { x: number; y: number },
  links: readonly ReachLink[] = [],
): Set<string> {
  const solid = (c: number, r: number): boolean => SOLID.has(rows[r][c]);
  const free = (c: number, r: number): boolean =>
    c >= 0 && c < width && r >= 0 && r < height && !solid(c, r);
  // Node (c, r): feet rest on top of the solid tile at (c, r). Grown Beuz is
  // 28 px tall (> one 24 px tile), so two free tiles above are required.
  const standable = (c: number, r: number): boolean =>
    c >= 0 &&
    c < width &&
    r >= 1 &&
    r < height &&
    solid(c, r) &&
    free(c, r - 1) &&
    free(c, r - 2);

  const visited = new Set<string>();
  const startC = Math.floor(spawn.x / TILE);
  const startR = Math.round(spawn.y / TILE);
  if (!standable(startC, startR)) return visited;
  visited.add(nodeKey(startC, startR));
  const queue: Array<[number, number]> = [[startC, startR]];
  const push = (c: number, r: number): void => {
    const key = nodeKey(c, r);
    if (!visited.has(key)) {
      visited.add(key);
      queue.push([c, r]);
    }
  };

  while (queue.length > 0) {
    const [c, r] = queue.shift()!;

    // Walk to an adjacent standable tile at the same height.
    for (const dir of [-1, 1]) {
      if (standable(c + dir, r)) push(c + dir, r);
    }

    // Jump: up to 3 tiles higher (max jump ~79 px), up to 4 tiles across.
    for (let dc = -4; dc <= 4; dc++) {
      for (let dr = 0; dr <= 3; dr++) {
        if (dc === 0 && dr === 0) continue;
        if (dr === 0 && Math.abs(dc) === 1) continue;
        const maxDc = dr === 3 ? 2 : dr === 2 ? 3 : 4;
        if (Math.abs(dc) > maxDc) continue;
        const c2 = c + dc;
        const r2 = r - dr;
        if (c2 < 0 || c2 >= width || r2 < 1) continue;
        if (!standable(c2, r2)) continue;

        // Headroom needed in the departure column to rise dr tiles.
        const needFree = dr >= 1 ? dr + 2 : Math.abs(dc) >= 3 ? 4 : 3;
        let ok = true;
        for (let k = 1; k <= needFree; k++) {
          if (!free(c, r - k)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;

        // Path over intermediate columns.
        const step = Math.sign(dc);
        for (let x = c + step; x !== c2; x += step) {
          if (dr >= 1) {
            if (!free(x, r2 - 1) || !free(x, r2 - 2)) {
              ok = false;
              break;
            }
          } else if (!free(x, r - 2) || !free(x, r - 3)) {
            // Same-height jump: a 1-tile obstacle (row r-1) can be cleared,
            // but never a 2-tile wall.
            ok = false;
            break;
          }
        }
        if (ok) push(c2, r2);
      }
    }

    // Fall off an edge onto a lower standable tile (up to 3 columns across).
    for (let dc = -3; dc <= 3; dc++) {
      if (dc === 0) continue;
      const c2 = c + dc;
      if (c2 < 0 || c2 >= width) continue;
      const step = Math.sign(dc);
      for (let r2 = r + 1; r2 <= Math.min(height - 1, r + 8); r2++) {
        if (!standable(c2, r2)) continue;
        let ok = true;
        for (let x = c + step; ; x += step) {
          for (let y = r; y <= r2 - 1; y++) {
            if (!free(x, y)) {
              ok = false;
              break;
            }
          }
          if (!ok || x === c2) break;
        }
        if (ok) push(c2, r2);
      }
    }

    for (const link of links) {
      if (c === link.from.col && r === link.from.row) {
        if (standable(link.to.col, link.to.row)) push(link.to.col, link.to.row);
      } else if (c === link.to.col && r === link.to.row) {
        if (standable(link.from.col, link.from.row)) push(link.from.col, link.from.row);
      }
    }
  }

  return visited;
}

export interface ReachabilityIssue {
  message: string;
}

export function checkCriticalReachability(
  rows: readonly string[],
  width: number,
  height: number,
  spawn: { x: number; y: number },
  links: readonly ReachLink[] = [],
): ReachabilityIssue[] {
  const issues: ReachabilityIssue[] = [];
  const nodes = computeReachableNodes(rows, width, height, spawn, links);
  const visited = (c: number, r: number): boolean => nodes.has(nodeKey(c, r));
  const solidChar = (c: number, r: number): boolean =>
    c >= 0 && c < width && r >= 0 && r < height && SOLID.has(rows[r][c]);
  const groundRowBelow = (c: number, fromRow: number): number => {
    for (let r = fromRow + 1; r < height; r++) {
      if (SOLID.has(rows[r][c])) return r;
    }
    return -1;
  };

  const cells: Array<{ ch: string; c: number; r: number }> = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const ch = rows[r][c];
      if (ch !== '.' && ch !== '#') cells.push({ ch, c, r });
    }
  }

  for (const { ch, c, r } of cells) {
    if (ch === 'G') {
      if (!visited(c, r + 1)) {
        issues.push({ message: `drapeau 'G' en (${c},${r}) inaccessible` });
      }
    } else if (ch === 'w' || ch === '1' || ch === '2') {
      const floor = r + 1;
      if (!visited(c - 1, floor) && !visited(c + 1, floor)) {
        issues.push({ message: `ordinateur '${ch}' en (${c},${r}) inaccessible` });
      }
    } else if (ch === 'X') {
      const floor = r + 1;
      if (!visited(c - 1, floor) && !visited(c + 1, floor)) {
        issues.push({ message: `ordinateur de sortie 'X' en (${c},${r}) inaccessible` });
      }
    } else if (ch === 'u') {
      const g = groundRowBelow(c, r);
      let clear = g > r;
      for (let y = Math.max(0, g - 5); y <= g - 1; y++) {
        if (solidChar(c, y)) clear = false;
      }
      if (!clear || g - r > 5 || !visited(c, g)) {
        issues.push({ message: `clé USB en (${c},${r}) inaccessible` });
      }
    } else if (ch === '=') {
      if (!visited(c, r)) {
        issues.push({ message: `plateforme '=' en (${c},${r}) inaccessible` });
      }
    } else if (ch === 's' || ch === 'r') {
      const below = r + 1 < height ? rows[r + 1][c] : '';
      if (below !== '=' || !visited(c, r + 1)) {
        issues.push({
          message: `bonus caché '${ch}' en (${c},${r}) inaccessible (grimpe au ciel requise)`,
        });
      }
    } else if (ch === '?' || ch === 'C' || ch === 'N' || ch === 'S' || ch === 'R' || ch === 'D') {
      const g = groundRowBelow(c, r);
      let clear = g > r;
      for (let y = r + 1; y <= g - 1; y++) {
        if (solidChar(c, y)) clear = false;
      }
      if (!clear || g - r > 5 || !visited(c, g)) {
        issues.push({ message: `bloc '${ch}' en (${c},${r}) impossible à frapper` });
      }
    }
  }

  return issues;
}
