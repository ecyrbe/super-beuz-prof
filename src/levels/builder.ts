import type { BackdropTheme } from '../art/backdrops';
import { TILE } from '../config/constants';
import { fr } from '../i18n/fr';
import type { BossId } from '../systems/bossRules';
import type {
  LevelDefinition,
  LevelKind,
  ShooterDef,
  SublevelDefinition,
} from './types';

export type StageStyle = 'bridges' | 'towers' | 'stairs' | 'floating' | 'mixed' | 'hills';

export interface StageConfig {
  id: string;
  backdrop: BackdropTheme;
  width: number;
  seed: number;
  kind?: LevelKind;
  shooters?: number;
  style?: StageStyle;
  groundVar?: number;
  pits?: number;
  platforms?: number;
  blocks?: number;
  spikes?: number;
  enemies?: number;
  enemyWeights?: readonly [number, number, number];
  sublevels: number;
  contents?: readonly string[];
  timeLimit?: number;
  boss?: BossId;
  outro?: string;
  sky?: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface Pit {
  start: number;
  end: number;
}

interface PlatformInfo {
  x: number;
  row: number;
  len: number;
}

const MAIN_HEIGHT = 14;
const MAIN_BASE_ROW = 12;
export const ARENA_COLS = 16;
const DEFAULT_CONTENTS: readonly string[] = ['C', 'N', 'S', 'R', '?', '?', '?', '?'];

function pickWeighted(rng: () => number, weights: readonly number[]): number {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (total <= 0) return 0;
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= Math.max(0, weights[i]);
    if (roll <= 0) return i;
  }
  return weights.length - 1;
}

function generatorPits(
  rng: () => number,
  width: number,
  count: number,
  groundTop: Array<number | null>,
): Pit[] {
  const pits: Pit[] = [];
  const base = MAIN_BASE_ROW;
  for (let attempt = 0; attempt < count * 8 && pits.length < count; attempt++) {
    const pitWidth = rng() < 0.6 ? 2 : 3;
    const start = 24 + Math.floor(rng() * Math.max(1, width - 64));
    const end = start + pitWidth - 1;
    if (end > width - 28) continue;
    if (pits.some((p) => start <= p.end + 12 && end >= p.start - 12)) continue;
    const left = groundTop[start - 1];
    if (left === null) continue;
    const level = Math.min(left, base);
    for (let x = start - 4; x < start; x++) if (x >= 12) groundTop[x] = level;
    for (let x = end + 1; x <= end + 4; x++) if (x < width - 12) groundTop[x] = level;
    for (let x = start; x <= end; x++) groundTop[x] = null;
    pits.push({ start, end });
  }
  return pits;
}

export function generateStage(cfg: StageConfig): LevelDefinition {
  const rng = mulberry32(cfg.seed);
  const width = cfg.width;
  const height = MAIN_HEIGHT;
  const base = MAIN_BASE_ROW;
  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '.'),
  );
  const groundTop: Array<number | null> = new Array(width).fill(base);
  const clearZones = new Set<string>();
  const zoneKey = (x: number, y: number): string => `${x},${y}`;

  const inBounds = (x: number, y: number): boolean =>
    x >= 0 && x < width && y >= 0 && y < height;

  const isOpen = (x: number, y: number): boolean => {
    if (!inBounds(x, y)) return false;
    if (grid[y][x] !== '.') return false;
    if (clearZones.has(zoneKey(x, y))) return false;
    const g = groundTop[x];
    if (g !== null && y >= g) return false;
    return true;
  };
  const place = (x: number, y: number, ch: string): boolean => {
    if (!isOpen(x, y)) return false;
    grid[y][x] = ch;
    return true;
  };
  const reserveZone = (x0: number, x1: number, y0: number, y1: number): void => {
    for (let y = Math.max(0, y0); y <= y1; y++) {
      for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x++) {
        clearZones.add(zoneKey(x, y));
      }
    }
  };
  const topAt = (x: number): number | null => groundTop[clamp(x, 0, width - 1)];

  // ---- Terrain profile (gentle steps up to 2 tiles) ----
  const groundVar = clamp(cfg.groundVar ?? 2, 0, 2);
  const minRow = base - groundVar;
  let row = base;
  let c = 12;
  while (c < width - 14) {
    const segLen = 7 + Math.floor(rng() * 11);
    if (c > 16 && rng() < 0.55) {
      const step = rng() < 0.5 ? -1 : 1;
      row = clamp(row + step * (1 + Math.floor(rng() * 2)), minRow, base);
    }
    const end = Math.min(width - 14, c + segLen);
    for (; c < end; c++) groundTop[c] = row;
  }
  for (let x = width - 14; x < width; x++) groundTop[x] = base;
  for (let x = 0; x < 12; x++) groundTop[x] = base;
  // Boss stages reserve a flat 16-column arena (the last screen) plus a short
  // flat approach; nothing but the goal flag may be placed there.
  const arenaStartCol = width - ARENA_COLS;
  if (cfg.boss) {
    for (let x = Math.max(12, arenaStartCol - 2); x < width; x++) groundTop[x] = base;
  }

  const pitCount = cfg.pits ?? Math.round(width / 45);
  const pits = generatorPits(rng, width, pitCount, groundTop);

  // ---- Goal & spawn ----
  const goalCol = width - 5;
  place(goalCol, (topAt(goalCol) ?? base) - 1, 'G');
  const spawnCol = 3;
  if (cfg.boss) reserveZone(arenaStartCol - 2, width - 1, 0, base - 1);

  // ---- USB computers with generous, reserved clear zones ----
  interface ComputerSlot {
    col: number;
    row: number;
    kind: 'usb' | 'plain';
    subIndex: number;
  }
  const computers: ComputerSlot[] = [];
  const findFlatCol = (target: number, used: number[]): number => {
    let best = -1;
    let bestDist = 9999;
    for (let x = 15; x < width - 16; x++) {
      const g = groundTop[x];
      if (g === null) continue;
      let flat = true;
      for (let dx = -2; dx <= 2; dx++) {
        if (groundTop[x + dx] !== g) {
          flat = false;
          break;
        }
      }
      if (!flat) continue;
      if (used.some((u) => Math.abs(u - x) < 12)) continue;
      if (!isOpen(x, g - 1)) continue;
      const d = Math.abs(x - target);
      if (d < bestDist) {
        bestDist = d;
        best = x;
      }
    }
    return best;
  };
  const addComputer = (target: number, kind: 'usb' | 'plain', subIndex: number): void => {
    const used = computers.map((comp) => comp.col);
    const col = findFlatCol(target, used);
    if (col < 0) return;
    const g = groundTop[col]!;
    const ch = kind === 'usb' ? String(subIndex + 1) : 'w';
    if (!place(col, g - 1, ch)) return;
    computers.push({ col, row: g - 1, kind, subIndex });
    // Keep a 5-column-wide, 6-row-tall air box around every computer so
    // normal and grown Beuz can always approach, jump onto/over it and land.
    reserveZone(col - 2, col + 2, g - 6, g - 1);
  };
  const subCount = Math.min(1, Math.max(0, cfg.sublevels));
  const usbTargets = [0.25, 0.47, 0.69];
  const usbPortCount = subCount > 0 ? usbTargets.length : 0;
  for (let i = 0; i < usbPortCount; i++) {
    addComputer(Math.round(width * usbTargets[i]), 'usb', 0);
  }

  // ---- Hidden USB key: middle brick of a five-brick row (grown Beuz only) ----
  let keyCluster: { start: number; end: number; row: number } | null = null;
  if (subCount > 0) {
    const backtrack = cfg.seed % 2 === 0;
    const targetKeyCol = Math.round(width * (backtrack ? 0.84 : 0.56));
    const targetStart = targetKeyCol - 2;
    const maxStart = cfg.boss ? width - 24 : width - 7;
    let bestStart = -1;
    let bestDist = 9999;
    for (let x = 15; x <= maxStart; x++) {
      const g = groundTop[x];
      if (g === null) continue;
      const rowY = g - 4;
      if (rowY < 2) continue;
      let ok = true;
      for (let col = x - 1; col <= x + 5 && ok; col++) {
        if (groundTop[col] !== g) {
          ok = false;
          break;
        }
        for (let y = g - 6; y <= g - 1; y++) {
          if (clearZones.has(zoneKey(col, y)) || grid[y][col] !== '.') {
            ok = false;
            break;
          }
        }
      }
      if (!ok) continue;
      const d = Math.abs(x - targetStart);
      if (d < bestDist) {
        bestDist = d;
        bestStart = x;
      }
    }
    if (bestStart >= 0) {
      const g = groundTop[bestStart]!;
      const rowY = g - 4;
      for (let dx = 0; dx < 5; dx++) {
        place(bestStart + dx, rowY, dx === 2 ? 'D' : 'B');
      }
      keyCluster = { start: bestStart, end: bestStart + 4, row: rowY };
      reserveZone(bestStart - 1, bestStart + 5, g - 6, g - 1);
    }
  }

  // ---- Sky climbs: zig-zag platform ladders hiding a cache up high ----
  // Each climb is a 6-column-wide air shaft (4-column footprint + approach
  // column) reserved so later obstacles never block it. Steps climb rows
  // 10 → 8 → 6 with single pads, then a 2-tile top platform at row 4
  // (48 px step-ups; grown Beuz headroom verified by the reachability BFS).
  // The top platform hides a bonus pickup (Star or RTT) + stacked collectibles.
  const skyCount = cfg.sky ?? 0;
  const skyShafts: Array<{ x0: number; x1: number }> = [];
  let skyPlaced = 0;
  if (skyCount > 0) {
    const canBuildSky = (x0: number): boolean => {
      if (x0 - 1 < 0 || x0 + 4 >= width) return false;
      for (let x = x0 - 1; x <= x0 + 4; x++) {
        if (groundTop[x] !== base) return false;
      }
      for (let x = x0 - 1; x <= x0 + 4; x++) {
        for (let y = 2; y <= base - 1; y++) {
          if (!isOpen(x, y)) return false;
        }
      }
      return true;
    };
    for (let s = 0; s < skyCount; s++) {
      let anchor = -1;
      for (let attempt = 0; attempt < 120 && anchor < 0; attempt++) {
        const cand = 16 + Math.floor(rng() * Math.max(1, width - 40));
        if (canBuildSky(cand)) anchor = cand;
      }
      for (let cand = 16; cand <= width - 22 && anchor < 0; cand++) {
        if (canBuildSky(cand)) anchor = cand;
      }
      if (anchor < 0) continue;
      const x0 = anchor;
      // Lower pads: (col +0,row 10), (+1,8), (+2,6).
      for (let i = 0; i < 3; i++) {
        place(x0 + i, 10 - i * 2, '=');
      }
      // Top platform at row 4 (cols +3,+4) - high enough to feel like the sky,
      // low enough to stay clear of the HUD once the camera scrolls up.
      place(x0 + 3, 4, '=');
      place(x0 + 4, 4, '=');
      // Walk-through collectibles on the way up.
      for (let i = 0; i < 3; i++) {
        place(x0 + i, 9 - i * 2, rng() < 0.55 ? 'o' : 'm');
      }
      // Hidden cache on the top platform: bonus pickup + collectible + stacked one.
      place(x0 + 3, 3, skyPlaced % 2 === 0 ? 's' : 'r');
      place(x0 + 4, 3, rng() < 0.55 ? 'o' : 'm');
      place(x0 + 4, 2, rng() < 0.55 ? 'o' : 'm');
      reserveZone(x0 - 1, x0 + 4, 2, base - 1);
      skyShafts.push({ x0: x0 - 1, x1: x0 + 4 });
      skyPlaced += 1;
    }
  }

  // ---- Floating platforms ----
  const platforms: PlatformInfo[] = [];
  const tryPlatform = (x: number, rowY: number, len: number): boolean => {
    if (x < 13 || x + len > width - 12 || rowY < 2) return false;
    const gRef = groundTop[x];
    if (gRef === null) return false;
    // Stay over a single flat ground stretch (plus one column margin on each
    // side) so platforms never create ceilings above a ground step or pit.
    for (let k = x - 1; k <= x + len; k++) {
      if (groundTop[k] !== gRef) return false;
    }
    if (rowY > gRef - 2) return false;
    for (let k = 0; k < len; k++) {
      const col = x + k;
      if (!isOpen(col, rowY)) return false;
      // Landing headroom for grown Beuz (2 free tiles above the platform).
      if (!isOpen(col, rowY - 1) || !isOpen(col, rowY - 2)) return false;
      // No platform stacked within two rows below (would leave < 48 px).
      if (rowY + 1 < height && grid[rowY + 1][col] === '=') return false;
      if (rowY + 2 < height && grid[rowY + 2][col] === '=') return false;
    }
    for (let k = 0; k < len; k++) place(x + k, rowY, '=');
    platforms.push({ x, row: rowY, len });
    // Low platforms (48 px top, only 24 px underneath) block the ground path:
    // reserve clear jump corridors on both sides so grown Beuz can always hop
    // onto them (no block/spike may be placed in the approach columns).
    if (rowY === gRef - 2) {
      reserveZone(x - 1, x - 1, gRef - 4, gRef - 1);
      reserveZone(x + len, x + len, gRef - 4, gRef - 1);
    }
    return true;
  };
  const platformCount = cfg.platforms ?? Math.round(width / 26);
  const styles: readonly StageStyle[] = ['bridges', 'towers', 'stairs', 'floating'];
  for (let pi = 0; pi < platformCount * 10 && platforms.length < platformCount; pi++) {
    const style: StageStyle =
      cfg.style && cfg.style !== 'mixed' && cfg.style !== 'hills'
        ? cfg.style
        : cfg.style === 'hills'
          ? rng() < 0.5
            ? 'stairs'
            : 'floating'
          : styles[Math.floor(rng() * styles.length)];
    const anchor = 14 + Math.floor(rng() * Math.max(1, width - 38));
    if (style === 'stairs') {
      const g = topAt(anchor) ?? base;
      const r0 = g - 2;
      const dir = rng() < 0.5 ? 1 : -1;
      let chainOk = true;
      for (let s = 0; s < 3 && chainOk; s++) {
        const sx = anchor + dir * s * 4;
        chainOk = tryPlatform(sx, r0 - s * 2, 3);
      }
    } else if (style === 'towers') {
      const g = topAt(anchor) ?? base;
      const r0 = g - 2;
      let chainOk = tryPlatform(anchor, r0, 4);
      if (chainOk) chainOk = tryPlatform(anchor + 5, r0 - 2, 4);
      if (chainOk) tryPlatform(anchor + 10, r0, 3);
    } else if (style === 'bridges') {
      const len = 5 + Math.floor(rng() * 4);
      const g = topAt(anchor) ?? base;
      tryPlatform(anchor, Math.max(2, g - 2), len);
    } else {
      const g = topAt(anchor) ?? base;
      const rowY = Math.max(2, g - 2);
      const len = 3 + Math.floor(rng() * 3);
      tryPlatform(anchor, rowY, len);
    }
  }

  // ---- Question / brick block clusters ----
  const contents = cfg.contents ?? DEFAULT_CONTENTS;
  const blockClusters = cfg.blocks ?? Math.max(contents.length, 6);
  const templates: ReadonlyArray<ReadonlyArray<readonly [number, string]>> = [
    [[0, 'c']],
    [
      [-1, 'b'],
      [0, 'c'],
      [1, 'b'],
    ],
    [
      [-1, 'q'],
      [0, 'c'],
      [1, 'q'],
    ],
    [
      [0, 'c'],
      [1, 'b'],
    ],
    [
      [-1, 'b'],
      [0, 'c'],
      [1, 'b'],
      [2, 'b'],
    ],
  ];
  const tryBlockCluster = (
    center: number,
    content: string,
    template: ReadonlyArray<readonly [number, string]>,
  ): boolean => {
    const g = groundTop[center];
    if (g === null) return false;
    const rowY = g - 4;
    if (rowY < 1) return false;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const [dx] of template) {
      minX = Math.min(minX, center + dx);
      maxX = Math.max(maxX, center + dx);
    }
    if (minX - 1 < 0 || maxX + 1 >= width) return false;
    // Flat ground with one column margin on each side: a block never hangs
    // above a ground step or pit.
    for (let x = minX - 1; x <= maxX + 1; x++) {
      if (groundTop[x] !== g) return false;
    }
    for (const [dx] of template) {
      const col = center + dx;
      if (!isOpen(col, rowY)) return false;
      if (rowY + 1 < height && grid[rowY + 1][col] === '=') return false;
      if (rowY + 2 < height && grid[rowY + 2][col] === '=') return false;
    }
    for (const [dx, kind] of template) {
      const ch = kind === 'c' ? content : kind === 'b' ? 'B' : '?';
      place(center + dx, rowY, ch);
    }
    return true;
  };
  for (let i = 0; i < blockClusters; i++) {
    const target = Math.round(16 + ((i + 0.5) / blockClusters) * (width - 34));
    const content = contents[i % contents.length] ?? '?';
    const template = templates[i % templates.length];
    let placed = false;
    for (let attempt = 0; attempt < 30 && !placed; attempt++) {
      const center = clamp(target + (Math.floor(rng() * 11) - 5), 14, width - 17);
      placed = tryBlockCluster(center, content, template);
    }
    for (let attempt = 0; attempt < width * 2 && !placed; attempt++) {
      const center = 14 + Math.floor(rng() * Math.max(1, width - 28));
      placed = tryBlockCluster(center, content, template);
    }
  }

  // ---- Spikes (with a wide, solid-free jump box above, clear of pits) ----
  const spikeGroups = cfg.spikes ?? Math.round(width / 60);
  let spikePitMargin = 4;
  let spikeGroupGap = 4;
  const spikeRanges: Pit[] = [];
  const lowPlatformApproach = new Set<number>();
  for (const p of platforms) {
    const pg = groundTop[p.x];
    if (pg !== null && p.row === pg - 2) {
      lowPlatformApproach.add(p.x - 1);
      lowPlatformApproach.add(p.x + p.len);
    }
  }
  const isSpikeOpen = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const g = groundTop[x];
    if (g === null || y >= g) return false;
    return grid[y][x] === '.';
  };
  const canPlaceSpike = (col: number, len: number, g: number): boolean => {
    const end = col + len - 1;
    if (col - 2 < 0 || end + 2 >= width) return false;
    if (
      pits.some(
        (pit) => col <= pit.end + spikePitMargin && end >= pit.start - spikePitMargin,
      )
    ) {
      return false;
    }
    if (
      spikeRanges.some(
        (range) => col <= range.end + spikeGroupGap && end >= range.start - spikeGroupGap,
      )
    ) {
      return false;
    }
    if (computers.some((comp) => col <= comp.col + 2 && end >= comp.col - 2)) {
      return false;
    }
    if (keyCluster && col <= keyCluster.end + 2 && end >= keyCluster.start - 2) {
      return false;
    }
    if (skyShafts.some((shaft) => col <= shaft.x1 && end >= shaft.x0)) return false;
    for (let x = col; x <= end; x++) {
      if (lowPlatformApproach.has(x)) return false;
    }
    for (let x = col - 1; x <= end + 1; x++) {
      if (groundTop[x] !== g) return false;
    }
    for (let x = col - 2; x <= end + 2; x++) {
      for (let y = Math.max(0, g - 6); y <= g - 2; y++) {
        if (!isSpikeOpen(x, y)) return false;
      }
    }
    for (let x = col; x <= end; x++) {
      if (!isSpikeOpen(x, g - 1)) return false;
    }
    return true;
  };
  const placeSpikeGroup = (col: number, len: number, g: number): void => {
    for (let k = 0; k < len; k++) place(col + k, g - 1, '^');
    spikeRanges.push({ start: col, end: col + len - 1 });
    spikesPlaced += 1;
  };
  let spikesPlaced = 0;
  const placeSpikesPhase = (attempts: number): void => {
    for (let attempt = 0; attempt < attempts && spikesPlaced < spikeGroups; attempt++) {
      const col = 16 + Math.floor(rng() * Math.max(1, width - 40));
      const g = groundTop[col];
      if (g === null) continue;
      const len = rng() < 0.55 ? 1 : 2;
      if (!canPlaceSpike(col, len, g)) continue;
      placeSpikeGroup(col, len, g);
    }
    if (spikesPlaced < spikeGroups) {
      const span = Math.max(1, width - 32);
      for (let offset = 0; offset < span && spikesPlaced < spikeGroups; offset++) {
        const col = 16 + ((offset * 41) % span);
        const g = groundTop[col];
        if (g === null) continue;
        const len = spikesPlaced % 2 === 0 ? 2 : 1;
        if (canPlaceSpike(col, len, g)) placeSpikeGroup(col, len, g);
      }
    }
  };
  placeSpikesPhase(spikeGroups * 80);
  if (spikesPlaced < spikeGroups) {
    spikePitMargin = 3;
    spikeGroupGap = 3;
    placeSpikesPhase(spikeGroups * 40);
  }

  // ---- Enemies ----
  const enemyCount = cfg.enemies ?? Math.round(width / 15);
  const weights = cfg.enemyWeights ?? [1, 1, 1];
  const enemyChars = ['e', 't', 'p'] as const;
  const enemySequence: string[] = [];
  if (enemyCount >= 3) enemySequence.push('e', 't', 'p');
  while (enemySequence.length < enemyCount) {
    enemySequence.push(enemyChars[pickWeighted(rng, weights)]);
  }
  for (const ch of enemySequence) {
    let placed = false;
    for (let attempt = 0; attempt < 36 && !placed; attempt++) {
      if (platforms.length > 0 && rng() < 0.32) {
        const p = platforms[Math.floor(rng() * platforms.length)];
        if (p.len >= 3) {
          const col = p.x + 1 + Math.floor(rng() * (p.len - 2));
          if (place(col, p.row - 1, ch)) {
            placed = true;
            break;
          }
        }
      }
      const col = 14 + Math.floor(rng() * Math.max(1, width - 30));
      const g = groundTop[col];
      if (g === null) continue;
      if (groundTop[col - 1] !== g || groundTop[col + 1] !== g) continue;
      if (place(col, g - 1, ch)) placed = true;
    }
  }

  // ---- Collectibles (homework copies + lecture materials) ----
  const placeCollectible = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const ch = rng() < 0.55 ? 'o' : 'm';
    return place(x, y, ch);
  };

  for (const p of platforms) {
    for (let k = 0; k < p.len; k++) {
      if (k === Math.floor(p.len / 2)) placeCollectible(p.x + k, p.row - 1);
    }
  }
  for (const pit of pits) {
    const ref = groundTop[pit.start - 1] ?? base;
    const span = pit.end - pit.start + 1;
    for (let i = 0; i < span; i++) {
      if (i % 2 !== 0) continue;
      const arc = Math.round(Math.sin(((i + 1) / (span + 1)) * Math.PI) * 1.4);
      placeCollectible(pit.start + i, ref - 2 - arc);
    }
  }
  // Ground collectibles sit at foot level (row g-1): tiny Beuz picks them up
  // simply by walking. Only the upper item of a vertical pair needs a jump.
  const placeGroundCollectible = (x: number, g: number): void => {
    if (x < 0 || x >= width || groundTop[x] !== g) return;
    if (!isOpen(x, g - 1) || !isOpen(x, g - 2)) return;
    if (!place(x, g - 1, rng() < 0.55 ? 'o' : 'm')) return;
    if (rng() < 0.12 && isOpen(x, g - 2)) place(x, g - 2, rng() < 0.55 ? 'o' : 'm');
  };
  for (let x = 10; x < width - 8; x++) {
    if (rng() > 0.18) continue;
    const g = groundTop[x];
    if (g === null) continue;
    if (groundTop[x - 1] !== g || groundTop[x + 1] !== g) continue;
    placeGroundCollectible(x, g);
    if (rng() < 0.15) placeGroundCollectible(x + 1, g);
  }

  // ---- Commit ground tiles ----
  for (let x = 0; x < width; x++) {
    const g = groundTop[x];
    if (g === null) continue;
    for (let y = g; y < height; y++) grid[y][x] = '#';
  }

  const rows = grid.map((line) => line.join(''));
  const spawn = {
    x: (spawnCol + 0.5) * TILE,
    y: (topAt(spawnCol) ?? base) * TILE,
  };

  const sublevels: SublevelDefinition[] = [];
  for (let i = 0; i < subCount; i++) {
    sublevels.push(generateSublevel(cfg.id, i, cfg.seed + 131 * (i + 1), cfg.backdrop));
  }

  return {
    id: cfg.id,
    kind: 'classic',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height,
    spawn,
    timeLimit: cfg.timeLimit ?? 220,
    sublevels,
    shooters: collectShooters(rows, width, height, cfg.shooters ?? 0),
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

export function generateSublevel(
  parentId: string,
  index: number,
  seed: number,
  _parentBackdrop: BackdropTheme,
): SublevelDefinition {
  const rng = mulberry32(seed);
  const width = 56 + index * 6;
  const height = 10;
  const base = 8;
  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '.'),
  );
  const groundTop: number[] = new Array(width).fill(base);

  const isOpen = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    if (grid[y][x] !== '.') return false;
    return y < groundTop[x];
  };
  const place = (x: number, y: number, ch: string): boolean => {
    if (!isOpen(x, y)) return false;
    grid[y][x] = ch;
    return true;
  };

  // Two exit computers at the real edges of the archive room: one right at the
  // entrance (left edge) and one at the far end (right edge) so the player
  // never has to backtrack after looting the room.
  place(1, base - 1, 'X');
  place(width - 2, base - 1, 'X');
  const spawnCol = 3;

  // Reward blocks: one unique column each so every reward is bumpable from
  // the ground below (no stacked/blocked blocks, no platform in the way).
  const rewards = ['R', 'C', 'S', 'N', '?', '?', '?', '?'];
  const blockCols = new Set<number>();
  for (let i = 0; i < rewards.length; i++) {
    const rowY = base - 4 + (i % 2 === 0 ? 0 : 1);
    let placed = false;
    for (let attempt = 0; attempt < 80 && !placed; attempt++) {
      const col = 12 + Math.floor(rng() * Math.max(1, width - 18));
      if (blockCols.has(col)) continue;
      if (place(col, rowY, rewards[i])) {
        blockCols.add(col);
        placed = true;
      }
    }
    for (let col = 12; col <= width - 5 && !placed; col++) {
      if (blockCols.has(col)) continue;
      if (place(col, rowY, rewards[i])) {
        blockCols.add(col);
        placed = true;
      }
    }
  }

  // Platforms: never in a reward column, always with landing headroom.
  const tryPlatform = (start: number, rowY: number, len: number): boolean => {
    if (start < 10 || start + len > width - 2 || rowY < 2) return false;
    for (let k = 0; k < len; k++) {
      const col = start + k;
      if (!isOpen(col, rowY)) return false;
      if (!isOpen(col, rowY - 1) || !isOpen(col, rowY - 2)) return false;
      if (rowY + 1 < height && grid[rowY + 1][col] === '=') return false;
      if (rowY + 2 < height && grid[rowY + 2][col] === '=') return false;
      for (let r = 0; r < height; r++) {
        if ('?CSNRB'.includes(grid[r][col])) return false;
      }
    }
    for (let k = 0; k < len; k++) place(start + k, rowY, '=');
    return true;
  };
  for (let pi = 0; pi < 8; pi++) {
    const start = 12 + Math.floor(rng() * Math.max(1, width - 26));
    const rowY = base - 2 - (pi % 2);
    const len = 3 + Math.floor(rng() * 3);
    tryPlatform(start, rowY, len);
  }

  // Collectibles: on platforms (jumping onto the platform is already required)
  // and at foot level on the ground (walk-through even for tiny Beuz). Only
  // the upper item of a vertical pair needs a small jump.
  const collectibleAt = (x: number, y: number): void => {
    if (!isOpen(x, y)) return;
    place(x, y, rng() < 0.5 ? 'o' : 'm');
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (grid[y][x] === '=' && y - 1 >= 0) collectibleAt(x, y - 1);
    }
  }
  const placeGroundCollectible = (x: number): void => {
    if (!isOpen(x, base - 1) || !isOpen(x, base - 2)) return;
    if (!place(x, base - 1, rng() < 0.5 ? 'o' : 'm')) return;
    if (rng() < 0.55 && isOpen(x, base - 2)) {
      place(x, base - 2, rng() < 0.5 ? 'o' : 'm');
    }
  };
  for (let x = 9; x < width - 4; x++) {
    if (rng() < 0.85) placeGroundCollectible(x);
  }

  // Commit ground.
  for (let x = 0; x < width; x++) {
    for (let y = groundTop[x]; y < height; y++) grid[y][x] = '#';
  }

  return {
    id: `${parentId}-${String.fromCharCode(97 + index)}`,
    parentId,
    title: fr.levels.sublevelTitle,
    rows: grid.map((line) => line.join('')),
    width,
    height,
    spawn: { x: (spawnCol + 0.5) * TILE, y: base * TILE },
    timeLimit: 120,
  };
}

const SHOOTER_SOLID = new Set(['#', '=', '?', 'C', 'N', 'S', 'R', 'B', 'D', 'w', '1', '2', 'X']);

export function collectShooters(
  rows: readonly string[],
  width: number,
  height: number,
  count: number,
  maxCol?: number,
): ShooterDef[] {
  const out: ShooterDef[] = [];
  if (count <= 0) return out;
  const used: number[] = [];
  const highest = Math.min(width - 21, maxCol ?? width - 21);
  const span = Math.max(1, highest - 16 + 1);
  for (let attempt = 0; attempt < width * 4 && out.length < count; attempt++) {
    const c = 16 + ((attempt * 37 + 11) % span);
    if (c > highest) continue;
    if (used.some((u) => Math.abs(u - c) < 9)) continue;
    let g = -1;
    for (let r = 0; r < height; r++) {
      if (rows[r][c] === '#') {
        g = r;
        break;
      }
    }
    if (g < 5 || g >= height) continue;
    if (rows[g - 1][c] !== '.' || rows[g - 2][c] !== '.') continue;
    let dir: 1 | -1 | 0 = 0;
    for (const d of [-1, 1] as const) {
      let clear = true;
      for (let k = 1; k <= 6; k++) {
        const x = c + d * k;
        if (
          x < 0 ||
          x >= width ||
          rows[g][x] !== '#' ||
          SHOOTER_SOLID.has(rows[g - 1][x]) ||
          SHOOTER_SOLID.has(rows[g - 2][x])
        ) {
          clear = false;
          break;
        }
      }
      if (clear) {
        dir = d;
        break;
      }
    }
    if (!dir) continue;
    used.push(c);
    out.push({
      id: `shooter-${out.length + 1}`,
      x: (c + 0.5) * TILE,
      y: g * TILE,
      dir,
      intervalMs: 1700 + (c % 4) * 160,
      speed: 82,
      range: 6 * TILE,
      phaseMs: 450 + out.length * 350,
    });
  }
  return out;
}
