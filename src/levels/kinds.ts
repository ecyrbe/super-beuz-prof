import { TILE } from '../config/constants';
import { collectShooters, generateSublevel, mulberry32, type StageConfig } from './builder';
import type {
  ElevatorDef,
  HighwaySectionDef,
  LevelDefinition,
  MovingPlatformDef,
  ReachLink,
  RotatingPlatformDef,
  ShooterDef,
  SublevelDefinition,
  TrafficVehicleDef,
} from './types';

const HEIGHT = 14;
const BASE = 12;

interface Scratch {
  width: number;
  height: number;
  grid: string[][];
  reserved: Set<string>;
}

function createScratch(width: number): Scratch {
  return {
    width,
    height: HEIGHT,
    grid: Array.from({ length: HEIGHT }, () => Array.from({ length: width }, () => '.')),
    reserved: new Set(),
  };
}

function cellKey(c: number, r: number): string {
  return `${c},${r}`;
}

function reserveRect(s: Scratch, c0: number, c1: number, r0: number, r1: number): void {
  for (let r = Math.max(0, r0); r <= Math.min(s.height - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(s.width - 1, c1); c++) {
      s.reserved.add(cellKey(c, r));
    }
  }
}

function isFree(s: Scratch, c: number, r: number): boolean {
  return (
    c >= 0 &&
    c < s.width &&
    r >= 0 &&
    r < s.height &&
    s.grid[r][c] === '.' &&
    !s.reserved.has(cellKey(c, r))
  );
}

function place(s: Scratch, c: number, r: number, ch: string): boolean {
  if (!isFree(s, c, r)) return false;
  s.grid[r][c] = ch;
  return true;
}

function rowStrings(s: Scratch): string[] {
  return s.grid.map((line) => line.join(''));
}

function sublevelFor(cfg: StageConfig): SublevelDefinition[] {
  return [generateSublevel(cfg.id, 0, cfg.seed + 131, cfg.backdrop)];
}

function fillColumnBlock(s: Scratch, c: number, top: number): void {
  for (let r = top; r < s.height; r++) s.grid[r][c] = '#';
}

function placeEnemies(
  s: Scratch,
  groundRow: ReadonlyArray<number | null>,
  columns: readonly number[],
  count: number,
): void {
  const types = ['e', 't', 'p', 'e', 't', 'p', 'e', 't'];
  const eligible = columns.filter((c) => {
    if (c <= 5 || c >= s.width - 6) return false;
    const g = groundRow[c];
    return (
      g !== null &&
      g !== undefined &&
      isFree(s, c, g - 1) &&
      isFree(s, c, g - 2)
    );
  });
  if (eligible.length === 0) return;

  const minCol = eligible[0];
  const maxCol = eligible[eligible.length - 1];
  const picked: number[] = [];
  const farEnough = (c: number, gap: number): boolean =>
    picked.every((p) => Math.abs(p - c) >= gap);
  for (let i = 0; i < count; i++) {
    const target = minCol + ((i + 0.5) / count) * (maxCol - minCol);
    let chosen = -1;
    for (const gap of [6, 4, 2, 1]) {
      let best = -1;
      let bestDist = Infinity;
      for (const c of eligible) {
        if (picked.includes(c) || !farEnough(c, gap)) continue;
        const distance = Math.abs(c - target);
        if (distance < bestDist) {
          bestDist = distance;
          best = c;
        }
      }
      if (best >= 0) {
        chosen = best;
        break;
      }
    }
    if (chosen >= 0) picked.push(chosen);
  }
  if (picked.length < count) {
    for (const c of eligible) {
      if (picked.length >= count) break;
      if (!picked.includes(c)) picked.push(c);
    }
  }
  picked.sort((a, b) => a - b);
  picked.slice(0, count).forEach((c, index) => {
    const g = groundRow[c] as number;
    place(s, c, g - 1, types[index % types.length]);
  });
}

const CELL_SOLID = new Set(['#', '=', '?', 'C', 'N', 'S', 'R', 'B', 'D', '^', 'w', '1', '2', 'X']);

function fillGroundCollectibles(
  s: Scratch,
  groundRow: ReadonlyArray<number | null>,
  columns: readonly number[],
  skip: (c: number, g: number) => boolean = () => false,
  spacing = 5,
): void {
  let slot = 0;
  let placed = 0;
  for (const c of columns) {
    const g = groundRow[c];
    if (g === null || skip(c, g)) continue;
    if (s.grid[g - 1][c] !== '.' || g - 2 < 0 || CELL_SOLID.has(s.grid[g - 2][c])) continue;
    const currentSlot = slot;
    slot += 1;
    if (currentSlot % spacing !== 0) continue;
    s.grid[g - 1][c] = placed % 2 === 0 ? 'o' : 'm';
    if (placed % 4 === 0 && s.grid[g - 2][c] === '.') {
      s.grid[g - 2][c] = placed % 2 === 0 ? 'm' : 'o';
    }
    placed += 1;
  }
  let platformIndex = 0;
  for (let r = 1; r < s.height; r++) {
    for (let c = 0; c < s.width; c++) {
      if (skip(c, s.height)) continue;
      if (s.grid[r][c] === '=' && s.grid[r - 1][c] === '.') {
        if (platformIndex % 2 === 0) {
          s.grid[r - 1][c] = platformIndex % 4 === 0 ? 'o' : 'm';
        }
        platformIndex += 1;
      }
    }
  }
}

function addBlock(s: Scratch, c: number, row: number, ch: string): boolean {
  if (!place(s, c, row, ch)) return false;
  reserveRect(s, c, c, row - 2, row + 2);
  return true;
}

function addPlatform(s: Scratch, c0: number, row: number, len: number): boolean {
  for (let k = 0; k < len; k++) {
    if (!isFree(s, c0 + k, row) || !isFree(s, c0 + k, row - 1) || !isFree(s, c0 + k, row - 2)) {
      return false;
    }
  }
  for (let k = 0; k < len; k++) place(s, c0 + k, row, '=');
  reserveRect(s, c0 - 3, c0 + len + 2, row - 2, row - 2);
  return true;
}

function addComputerAt(s: Scratch, c: number, ground: number): boolean {
  if (!place(s, c, ground - 1, '1')) return false;
  reserveRect(s, c - 2, c + 2, ground - 6, ground - 1);
  return true;
}

function addKeyRow(s: Scratch, start: number, ground: number): boolean {
  const row = ground - 4;
  if (row < 1) return false;
  for (let dx = 0; dx < 5; dx++) {
    if (!isFree(s, start + dx, row)) return false;
  }
  for (let dx = 0; dx < 5; dx++) {
    place(s, start + dx, row, dx === 2 ? 'D' : 'B');
  }
  reserveRect(s, start - 1, start + 5, ground - 6, ground - 1);
  return true;
}

export function generateMachinesStage(cfg: StageConfig): LevelDefinition {
  if (cfg.id === 'datacenter') return generateDatacenterStage(cfg);
  if (cfg.id === 'wc') return generateWcStage(cfg);
  if (cfg.id === 'train') return generateTrainStage(cfg);
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);
  const fill = (c0: number, c1: number, top: number): void => {
    for (let c = c0; c <= c1; c++) {
      groundRow[c] = top;
      fillColumnBlock(s, c, top);
    }
  };
  fill(0, 9, 12);
  fill(12, 34, 12);
  fill(49, 74, 12);
  fill(88, 103, 12);
  fill(104, width - 1, 7);

  const spawnCol = 3;
  const goalCol = width - 5;
  s.grid[6][goalCol] = 'G';

  addKeyRow(s, 24, 12);
  addComputerAt(s, 6, 12);
  addComputerAt(s, 68, 12);
  addComputerAt(s, width - 14, 7);
  reserveRect(s, 100, 106, 3, 11);

  const blockRow = 8;
  ['C', 'N', 'S', 'R', '?', '?'].forEach((ch, i) => place(s, 51 + i, blockRow, ch));

  addPlatform(s, 13, 10, 3);
  addPlatform(s, 60, 10, 3);
  addPlatform(s, 90, 10, 3);
  addPlatform(s, 108, 5, 3);

  place(s, 95, 11, '^');

  const allCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(rowStrings(s), width, HEIGHT, cfg.shooters ?? 1);
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(s, groundRow, allCols.filter((c) => !nearShooter(c)), 7);
  fillGroundCollectibles(
    s,
    groundRow,
    allCols,
    (c) => c <= 5 || c >= goalCol - 1 || nearShooter(c),
  );

  const pitCopies: ReadonlyArray<readonly [number, number]> = [
    [76, 11],
    [77, 11],
    [79, 10],
    [81, 9],
    [83, 10],
    [85, 9],
    [86, 9],
  ];
  for (const [c, r] of pitCopies) place(s, c, r, 'o');

  const rows = rowStrings(s);

  const mover: MovingPlatformDef = {
    id: 'shuttle-1',
    fromX: 35 * TILE,
    toX: 49 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 72,
    pauseMs: 650,
    phase: 0.15,
    link: { from: { col: 34, row: 12 }, to: { col: 49, row: 12 } },
  };
  const rotatorLink: ReachLink = { from: { col: 74, row: 12 }, to: { col: 88, row: 12 } };
  const rotatorLength = 2 * TILE;
  const rotatorRadius = 14;
  const rotatorThickness = 10;
  const rotatorBaseCy = 12 * TILE + rotatorThickness / 2;
  const rotatorSpecs: Array<{ cx: number; cy: number; phase: number }> = [
    { cx: 1838, cy: rotatorBaseCy, phase: Math.PI },
    { cx: 1956, cy: rotatorBaseCy - 24, phase: 0 },
    { cx: 2074, cy: rotatorBaseCy - 48, phase: Math.PI },
  ];
  const rotators: RotatingPlatformDef[] = rotatorSpecs.map((spec, index) => ({
    id: `rotator-${index + 1}`,
    cx: spec.cx,
    cy: spec.cy,
    radius: rotatorRadius,
    length: rotatorLength,
    thickness: rotatorThickness,
    speedDeg: 140,
    phase: spec.phase,
    link: rotatorLink,
  }));
  const elevator: ElevatorDef = {
    id: 'elevator-1',
    x: 102 * TILE,
    yTop: 7 * TILE,
    yBottom: 12 * TILE,
    width: 2 * TILE,
    height: 12,
    speed: 52,
    pauseMs: 700,
    phase: 0,
    link: { from: { col: 102, row: 12 }, to: { col: 104, row: 7 } },
  };
  const links: ReachLink[] = [mover.link, rotatorLink, elevator.link];
  const sublevels = sublevelFor(cfg);
  return {
    id: cfg.id,
    kind: 'machines',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels,
    links,
    movingPlatforms: [mover],
    rotatingPlatforms: rotators,
    elevators: [elevator],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

function generateDatacenterStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);
  const fill = (c0: number, c1: number, top: number): void => {
    for (let c = c0; c <= c1; c++) {
      groundRow[c] = top;
      fillColumnBlock(s, c, top);
    }
  };
  fill(0, 17, 12);
  fill(32, 55, 12);
  fill(76, 119, 12);
  fill(130, 175, 12);
  fill(176, width - 1, 6);

  const spawnCol = 3;
  const goalCol = width - 5;
  s.grid[5][goalCol] = 'G';

  addComputerAt(s, 6, 12);
  addComputerAt(s, 40, 12);
  addComputerAt(s, width - 14, 6);
  addKeyRow(s, 80, 12);
  ['C', 'N', 'S', 'R', '?', '?'].forEach((ch, i) => place(s, 112 + i, 8, ch));

  addPlatform(s, 48, 10, 3);
  addPlatform(s, 92, 10, 3);
  addPlatform(s, 136, 10, 3);
  addPlatform(s, 184, 4, 3);
  place(s, 142, 11, '^');

  const pitCopies: ReadonlyArray<readonly [number, number]> = [
    [19, 11],
    [20, 11],
    [22, 10],
    [25, 9],
    [27, 10],
    [29, 9],
    [30, 9],
  ];
  for (const [c, r] of pitCopies) place(s, c, r, 'o');

  const allCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(rowStrings(s), width, HEIGHT, cfg.shooters ?? 1);
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(s, groundRow, allCols.filter((c) => !nearShooter(c)), 7);
  fillGroundCollectibles(
    s,
    groundRow,
    allCols,
    (c) => c <= 5 || c >= goalCol - 1 || nearShooter(c),
  );
  const rows = rowStrings(s);

  const rotatorLink: ReachLink = { from: { col: 17, row: 12 }, to: { col: 32, row: 12 } };
  const rotator: RotatingPlatformDef = {
    id: 'rotator-datacenter-1',
    cx: 600,
    cy: 282,
    radius: 34,
    length: 5 * TILE,
    thickness: 10,
    speedDeg: 72,
    phase: Math.PI,
    link: rotatorLink,
  };
  const mover: MovingPlatformDef = {
    id: 'shuttle-datacenter-1',
    fromX: 56 * TILE,
    toX: 76 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 88,
    pauseMs: 500,
    phase: 0.35,
    link: { from: { col: 55, row: 12 }, to: { col: 76, row: 12 } },
  };
  const mover2: MovingPlatformDef = {
    id: 'shuttle-datacenter-2',
    fromX: 120 * TILE,
    toX: 130 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 80,
    pauseMs: 450,
    phase: 0.6,
    link: { from: { col: 119, row: 12 }, to: { col: 130, row: 12 } },
  };
  const elevator: ElevatorDef = {
    id: 'elevator-datacenter-1',
    x: 174 * TILE,
    yTop: 6 * TILE,
    yBottom: 12 * TILE,
    width: 2 * TILE,
    height: 12,
    speed: 60,
    pauseMs: 600,
    phase: 0.25,
    link: { from: { col: 174, row: 12 }, to: { col: 176, row: 6 } },
  };
  const links: ReachLink[] = [mover.link, mover2.link, rotatorLink, elevator.link];
  return {
    id: cfg.id,
    kind: 'machines',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links,
    movingPlatforms: [mover, mover2],
    rotatingPlatforms: [rotator],
    elevators: [elevator],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

function generateWcStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);
  const fill = (c0: number, c1: number, top: number): void => {
    for (let c = c0; c <= c1; c++) {
      groundRow[c] = top;
      fillColumnBlock(s, c, top);
    }
  };
  fill(0, 17, 12);
  fill(32, 53, 12);
  fill(70, 101, 12);
  fill(114, 145, 12);
  fill(154, width - 1, 12);
  fill(180, 192, 8);

  const spawnCol = 3;
  const goalCol = width - 5;
  const arenaZoneStart = width - 18;
  s.grid[11][goalCol] = 'G';
  reserveRect(s, arenaZoneStart, width - 1, 0, 11);

  addComputerAt(s, 6, 12);
  addComputerAt(s, 44, 12);
  addComputerAt(s, 186, 8);
  addKeyRow(s, 158, 12);
  ['C', 'N', 'S', 'R', '?', '?'].forEach((ch, i) => place(s, 122 + i, 8, ch));

  addPlatform(s, 36, 10, 3);
  addPlatform(s, 84, 10, 3);
  addPlatform(s, 132, 10, 3);
  addPlatform(s, 212, 10, 3);
  place(s, 222, 11, '^');

  const pitCopies: ReadonlyArray<readonly [number, number]> = [
    [19, 11],
    [20, 11],
    [22, 10],
    [25, 9],
    [27, 10],
    [29, 9],
    [30, 9],
  ];
  for (const [c, r] of pitCopies) place(s, c, r, 'o');

  const allCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(
    rowStrings(s),
    width,
    HEIGHT,
    cfg.shooters ?? 2,
    arenaZoneStart - 7,
  );
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(
    s,
    groundRow,
    allCols.filter((c) => c < arenaZoneStart && !nearShooter(c)),
    7,
  );
  fillGroundCollectibles(
    s,
    groundRow,
    allCols,
    (c) => c <= 5 || c >= arenaZoneStart || nearShooter(c),
    7,
  );

  const rows = rowStrings(s);

  const rotatorLink: ReachLink = { from: { col: 17, row: 12 }, to: { col: 32, row: 12 } };
  const rotatorThickness = 10;
  const rotatorBaseCy = 12 * TILE + rotatorThickness / 2;
  const rotatorSpecs: Array<{ cx: number; cy: number; phase: number }> = [
    { cx: 476, cy: rotatorBaseCy, phase: 0 },
    { cx: 600, cy: rotatorBaseCy - 16, phase: Math.PI },
    { cx: 724, cy: rotatorBaseCy - 32, phase: 0 },
  ];
  const rotators: RotatingPlatformDef[] = rotatorSpecs.map((spec, index) => ({
    id: `rotator-wc-${index + 1}`,
    cx: spec.cx,
    cy: spec.cy,
    radius: 16,
    length: 2 * TILE,
    thickness: rotatorThickness,
    speedDeg: 120,
    phase: spec.phase,
    link: rotatorLink,
  }));
  const shuttle1: MovingPlatformDef = {
    id: 'shuttle-wc-1',
    fromX: 54 * TILE,
    toX: 70 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 84,
    pauseMs: 450,
    phase: 0.2,
    link: { from: { col: 53, row: 12 }, to: { col: 70, row: 12 } },
  };
  const shuttle2: MovingPlatformDef = {
    id: 'shuttle-wc-2',
    fromX: 102 * TILE,
    toX: 114 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 76,
    pauseMs: 400,
    phase: 0.55,
    link: { from: { col: 101, row: 12 }, to: { col: 114, row: 12 } },
  };
  const shuttle3: MovingPlatformDef = {
    id: 'shuttle-wc-3',
    fromX: 146 * TILE,
    toX: 154 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 92,
    pauseMs: 350,
    phase: 0.8,
    link: { from: { col: 145, row: 12 }, to: { col: 154, row: 12 } },
  };
  const elevator: ElevatorDef = {
    id: 'elevator-wc-1',
    x: 178 * TILE,
    yTop: 8 * TILE,
    yBottom: 12 * TILE,
    width: 2 * TILE,
    height: 12,
    speed: 56,
    pauseMs: 500,
    phase: 0.3,
    link: { from: { col: 178, row: 12 }, to: { col: 180, row: 8 } },
  };
  const links: ReachLink[] = [
    shuttle1.link,
    shuttle2.link,
    shuttle3.link,
    rotatorLink,
    elevator.link,
  ];
  return {
    id: cfg.id,
    kind: 'machines',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links,
    movingPlatforms: [shuttle1, shuttle2, shuttle3],
    rotatingPlatforms: rotators,
    elevators: [elevator],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

function generateTrainStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);
  const fill = (c0: number, c1: number, top: number): void => {
    for (let c = c0; c <= c1; c++) {
      groundRow[c] = top;
      fillColumnBlock(s, c, top);
    }
  };
  fill(0, 17, 12);
  fill(32, 57, 12);
  fill(72, 99, 12);
  fill(114, 139, 12);
  fill(154, width - 1, 12);
  fill(186, 196, 8);

  const spawnCol = 3;
  const goalCol = width - 5;
  const arenaZoneStart = width - 18;
  s.grid[11][goalCol] = 'G';
  reserveRect(s, arenaZoneStart, width - 1, 0, 11);

  addComputerAt(s, 6, 12);
  addComputerAt(s, 44, 12);
  addComputerAt(s, 190, 8);
  addKeyRow(s, 124, 12);
  ['C', 'N', 'S', 'R', '?', '?'].forEach((ch, i) => place(s, 82 + i, 8, ch));

  addPlatform(s, 10, 10, 3);
  addPlatform(s, 48, 10, 3);
  addPlatform(s, 90, 10, 3);
  addPlatform(s, 130, 10, 3);
  place(s, 118, 11, '^');

  for (const [c, r] of [
    [20, 11],
    [22, 10],
    [25, 9],
    [28, 9],
    [30, 10],
  ]) {
    place(s, c, r, 'o');
  }

  const allCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(
    rowStrings(s),
    width,
    HEIGHT,
    cfg.shooters ?? 1,
    arenaZoneStart - 7,
  );
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(
    s,
    groundRow,
    allCols.filter((c) => c < arenaZoneStart && !nearShooter(c)),
    7,
  );
  fillGroundCollectibles(
    s,
    groundRow,
    allCols,
    (c) => c <= 5 || c >= arenaZoneStart || nearShooter(c),
    7,
  );

  const rows = rowStrings(s);

  const shuttle1: MovingPlatformDef = {
    id: 'shuttle-train-1',
    fromX: 58 * TILE,
    toX: 72 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 86,
    pauseMs: 420,
    phase: 0.2,
    link: { from: { col: 57, row: 12 }, to: { col: 72, row: 12 } },
  };
  const shuttle2: MovingPlatformDef = {
    id: 'shuttle-train-2',
    fromX: 100 * TILE,
    toX: 114 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 78,
    pauseMs: 380,
    phase: 0.55,
    link: { from: { col: 99, row: 12 }, to: { col: 114, row: 12 } },
  };
  const shuttle3: MovingPlatformDef = {
    id: 'shuttle-train-3',
    fromX: 140 * TILE,
    toX: 154 * TILE - 3 * TILE,
    y: 12 * TILE,
    width: 3 * TILE,
    height: 12,
    speed: 92,
    pauseMs: 340,
    phase: 0.8,
    link: { from: { col: 139, row: 12 }, to: { col: 154, row: 12 } },
  };
  const rotatorLink: ReachLink = { from: { col: 17, row: 12 }, to: { col: 32, row: 12 } };
  const rotatorThickness = 10;
  const rotatorSpecs: Array<{ cx: number; cy: number; phase: number }> = [
    { cx: 476, cy: 12 * TILE + rotatorThickness / 2, phase: 0 },
    { cx: 600, cy: 12 * TILE + rotatorThickness / 2 - 16, phase: Math.PI },
    { cx: 724, cy: 12 * TILE + rotatorThickness / 2 - 32, phase: 0 },
  ];
  const rotators: RotatingPlatformDef[] = rotatorSpecs.map((spec, index) => ({
    id: `rotator-train-${index + 1}`,
    cx: spec.cx,
    cy: spec.cy,
    radius: 16,
    length: 2 * TILE,
    thickness: rotatorThickness,
    speedDeg: 126,
    phase: spec.phase,
    link: rotatorLink,
  }));
  const elevator: ElevatorDef = {
    id: 'elevator-train-1',
    x: 184 * TILE,
    yTop: 8 * TILE,
    yBottom: 12 * TILE,
    width: 2 * TILE,
    height: 12,
    speed: 58,
    pauseMs: 460,
    phase: 0.3,
    link: { from: { col: 184, row: 12 }, to: { col: 186, row: 8 } },
  };
  const links: ReachLink[] = [
    shuttle1.link,
    shuttle2.link,
    shuttle3.link,
    rotatorLink,
    elevator.link,
  ];
  return {
    id: cfg.id,
    kind: 'machines',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links,
    movingPlatforms: [shuttle1, shuttle2, shuttle3],
    rotatingPlatforms: rotators,
    elevators: [elevator],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

export function generateRocketStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);
  const fill = (c0: number, c1: number, top: number): void => {
    for (let c = c0; c <= c1; c++) {
      groundRow[c] = top;
      fillColumnBlock(s, c, top);
    }
  };
  fill(0, 17, 12);
  fill(21, 48, 12);
  fill(52, 79, 12);
  fill(83, 110, 12);
  fill(114, 141, 12);
  fill(145, width - 1, 12);

  const spawnCol = 3;
  const goalCol = width - 5;
  const arenaZoneStart = width - 18;
  s.grid[11][goalCol] = 'G';
  reserveRect(s, arenaZoneStart, width - 1, 0, 11);

  addComputerAt(s, 6, 12);
  addComputerAt(s, 42, 12);
  addComputerAt(s, 170, 12);
  addKeyRow(s, 34, 12);
  ['C', 'N', 'S', 'R', '?', '?'].forEach((ch, i) => place(s, 64 + i, 8, ch));

  addPlatform(s, 10, 10, 3);
  addPlatform(s, 24, 10, 3);
  addPlatform(s, 58, 10, 3);
  addPlatform(s, 90, 10, 3);
  addPlatform(s, 122, 10, 3);
  addPlatform(s, 152, 10, 3);
  place(s, 100, 11, '^');

  const allCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(
    rowStrings(s),
    width,
    HEIGHT,
    cfg.shooters ?? 2,
    arenaZoneStart - 7,
  );
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(
    s,
    groundRow,
    allCols.filter((c) => c < arenaZoneStart && !nearShooter(c)),
    8,
  );
  fillGroundCollectibles(
    s,
    groundRow,
    allCols,
    (c) => c <= 5 || c >= arenaZoneStart || nearShooter(c),
  );

  const rows = rowStrings(s);
  return {
    id: cfg.id,
    kind: 'classic',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links: [],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

export function generateTerracesStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const rng = mulberry32(cfg.seed);
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(null);

  const startWidth = 24;
  const endWidth = 18;
  const gap = 2;
  const middleCount = 8;
  const remaining = width - startWidth - endWidth - (middleCount + 1) * gap;
  const middleWidths = Array.from(
    { length: middleCount },
    (_, i) => Math.floor(remaining / middleCount) + (i < remaining % middleCount ? 1 : 0),
  );
  const tops: number[] = [12];
  let top = 12;
  for (let i = 0; i < middleCount; i++) {
    const options = [-2, -1, 1, 2].filter((d) => top + d >= 8 && top + d <= 12);
    let delta = options[Math.floor(rng() * options.length)] ?? 0;
    if (i < 4) {
      const up = options.filter((d) => d < 0);
      if (up.length > 0) delta = up[Math.floor(rng() * up.length)];
    }
    top += delta;
    tops.push(top);
  }
  const bossArenaStart = cfg.boss ? width - 18 : -1;
  const endOptions = [-2, -1, 1, 2].filter((d) => top + d >= 8 && top + d <= 12);
  const endTop = cfg.boss ? 12 : top + (endOptions[Math.floor(rng() * endOptions.length)] ?? 1);
  const allWidths = [startWidth, ...middleWidths, endWidth];
  const segTops = [...tops, endTop];

  const segments: Array<{ start: number; end: number; top: number }> = [];
  let cursor = 0;
  for (let i = 0; i < allWidths.length; i++) {
    const segStart = cursor;
    const segEnd = cursor + allWidths[i] - 1;
    const segTop = i === allWidths.length - 1 ? endTop : segTops[i];
    segments.push({ start: segStart, end: segEnd, top: segTop });
    for (let c = segStart; c <= segEnd; c++) {
      groundRow[c] = segTop;
      fillColumnBlock(s, c, segTop);
    }
    cursor = segEnd + 1 + gap;
  }

  const spawnCol = 3;
  const goalCol = width - 5;
  const goalTop = groundRow[goalCol] ?? 8;
  s.grid[goalTop - 1][goalCol] = 'G';
  if (cfg.boss) reserveRect(s, bossArenaStart, width - 1, 0, 11);

  const compSegments = cfg.boss ? [0, 4, segments.length - 2] : [0, 4, segments.length - 1];
  for (const idx of compSegments) {
    const seg = segments[idx];
    const col =
      idx === 0
        ? seg.start + 15
        : idx === segments.length - 1
          ? seg.start + 4
          : Math.floor((seg.start + seg.end) / 2);
    addComputerAt(s, col, seg.top);
  }

  const keySeg = segments[1];
  addKeyRow(s, keySeg.start + 4, keySeg.top);

  let platformsPlaced = 0;
  for (let si = 0; si < segments.length; si++) {
    if (platformsPlaced >= 4) break;
    if (cfg.boss && si === segments.length - 1) continue;
    const seg = segments[si];
    const row = seg.top - 2;
    for (let c = seg.start + 5; c <= seg.end - 7; c++) {
      if (addPlatform(s, c, row, 3)) {
        platformsPlaced += 1;
        break;
      }
    }
  }

  const blockSegs = [2, 3, 5, 6, 7, 8];
  const blockChars = ['C', 'N', 'S', 'R', '?', '?'];
  blockSegs.forEach((segIdx, i) => {
    const seg = segments[segIdx];
    if (!seg) return;
    const row = seg.top - 4;
    if (row < 1) return;
    for (let c = seg.start + 4; c <= seg.end - 4; c++) {
      if (addBlock(s, c, row, blockChars[i])) break;
    }
  });

  let spikePlaced = false;
  for (let si = 0; si < segments.length; si++) {
    if (spikePlaced) break;
    if (cfg.boss && si === segments.length - 1) continue;
    const seg = segments[si];
    for (let c = seg.start + 5; c <= seg.end - 5; c++) {
      let ok = true;
      for (let x = c - 2; x <= c + 2 && ok; x++) {
        for (let y = seg.top - 6; y <= seg.top - 1; y++) {
          if (!isFree(s, x, y)) {
            ok = false;
            break;
          }
        }
      }
      if (!ok) continue;
      place(s, c, seg.top - 1, '^');
      spikePlaced = true;
      break;
    }
  }

  const groundCols = Array.from({ length: width }, (_, i) => i);
  const shooters: ShooterDef[] = collectShooters(
    rowStrings(s),
    width,
    HEIGHT,
    cfg.shooters ?? 1,
    cfg.boss ? bossArenaStart - 7 : undefined,
  );
  const shooterCols = new Set(shooters.map((sh) => Math.floor(sh.x / TILE)));
  const nearShooter = (c: number): boolean =>
    shooterCols.has(c) || shooterCols.has(c - 1) || shooterCols.has(c + 1);
  placeEnemies(
    s,
    groundRow,
    groundCols.filter((c) => (!cfg.boss || c < bossArenaStart) && !nearShooter(c)),
    6,
  );
  fillGroundCollectibles(
    s,
    groundRow,
    groundCols,
    (c) =>
      c <= 5 ||
      (cfg.boss ? c >= bossArenaStart : c >= goalCol - 1) ||
      nearShooter(c),
  );

  const rows = rowStrings(s);
  return {
    id: cfg.id,
    kind: 'terraces',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links: [],
    shooters,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

export function generateHighwayStage(cfg: StageConfig): LevelDefinition {
  const width = cfg.width;
  const s = createScratch(width);
  const groundRow: Array<number | null> = new Array(width).fill(BASE);
  for (let c = 0; c < width; c++) fillColumnBlock(s, c, BASE);

  const spawnCol = 3;
  const goalCol = width - 5;
  s.grid[BASE - 1][goalCol] = 'G';

  const driveStartCol = 27;
  const driveEndCol = width - 26;
  const driveStartX = driveStartCol * TILE;
  const driveEndX = driveEndCol * TILE;
  const carStartX = 29 * TILE + 12;
  const roadY = BASE * TILE;

  addKeyRow(s, 14, BASE);
  addComputerAt(s, 9, BASE);
  addComputerAt(s, 23, BASE);
  addComputerAt(s, width - 15, BASE);
  ['?', '?', 'B', 'B'].forEach((ch, i) => place(s, width - 12 + i, BASE - 4, ch));

  const bonusStarts = [36, 66, 96, 126];
  const rewards = ['C', 'N', 'S', 'R'];
  bonusStarts.forEach((col, index) => {
    if (addPlatform(s, col, 9, 4)) place(s, col + 1, 5, rewards[index]);
  });

  [47, 77, 107, 137].forEach((col, index) => {
    place(s, col, BASE - 1, ['e', 't', 'p', 'e'][index]);
  });

  const onFootCols = [
    ...Array.from({ length: driveStartCol }, (_, i) => i),
    ...Array.from({ length: width - driveEndCol - 1 }, (_, i) => driveEndCol + 1 + i),
  ];
  placeEnemies(s, groundRow, onFootCols, 6);
  fillGroundCollectibles(
    s,
    groundRow,
    onFootCols,
    (c) => c <= 5 || c >= goalCol - 1,
    2,
  );

  const traffic: TrafficVehicleDef[] = [];
  const waveCols = [51, 81, 111, 141, 155];
  for (let wave = 0; wave < waveCols.length; wave++) {
    const center = waveCols[wave] * TILE;
    const count = wave % 2 === 0 ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const kind: 'car' | 'van' =
        (wave === 1 && j === 0) || (wave === 2 && j === 1) || (wave === 4 && j === 0)
          ? 'van'
          : 'car';
      const widthPx = kind === 'van' ? 46 : 38;
      const heightPx = kind === 'van' ? 26 : 20;
      traffic.push({
        x: center + (j - (count - 1) / 2) * 46,
        y: roadY,
        width: widthPx,
        height: heightPx,
        hp: kind === 'van' ? 2 : 1,
        kind,
      });
    }
  }
  const highway: HighwaySectionDef = {
    carX: carStartX,
    driveStartX,
    driveEndX,
    roadY,
    traffic,
  };
  const rows = rowStrings(s);
  const shooters = collectShooters(rows, width, HEIGHT, cfg.shooters ?? 0);
  return {
    id: cfg.id,
    kind: 'highway',
    backdrop: cfg.backdrop,
    theme: cfg.backdrop,
    rows,
    width,
    height: HEIGHT,
    spawn: { x: (spawnCol + 0.5) * TILE, y: BASE * TILE },
    timeLimit: cfg.timeLimit ?? 220,
    sublevels: sublevelFor(cfg),
    links: [],
    shooters,
    highway,
    boss: cfg.boss,
    outro: cfg.outro,
  };
}

export function generateStageForKind(cfg: StageConfig): LevelDefinition {
  switch (cfg.kind ?? 'classic') {
    case 'machines':
      return generateMachinesStage(cfg);
    case 'terraces':
      return generateTerracesStage(cfg);
    case 'highway':
      return generateHighwayStage(cfg);
    default:
      throw new Error('classic stages use builder.generateStage');
  }
}
