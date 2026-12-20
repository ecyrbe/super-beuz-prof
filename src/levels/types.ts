import type { BackdropTheme } from '../art/backdrops';
import type { LevelTheme } from '../art/levelTiles';
import type { BossId } from '../systems/bossRules';

export type LevelKind = 'classic' | 'machines' | 'terraces' | 'highway';

export interface Point {
  x: number;
  y: number;
}

export interface GridNode {
  col: number;
  row: number;
}

export interface ReachLink {
  from: GridNode;
  to: GridNode;
}

export interface MovingPlatformDef {
  id: string;
  fromX: number;
  toX: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  pauseMs: number;
  phase: number;
  link: ReachLink;
}

export interface RotatingPlatformDef {
  id: string;
  /** Centre of the circular path followed by the platform's centre of gravity. */
  cx: number;
  cy: number;
  /** Radius of the circular path (px). The platform stays horizontal. */
  radius: number;
  length: number;
  thickness: number;
  /** Angular speed around the circle (deg/s). */
  speedDeg: number;
  /** Starting angle on the circle (radians). */
  phase: number;
  link: ReachLink;
}

export interface ElevatorDef {
  id: string;
  x: number;
  yTop: number;
  yBottom: number;
  width: number;
  height: number;
  speed: number;
  pauseMs: number;
  phase: number;
  link: ReachLink;
}

export interface ShooterDef {
  id: string;
  x: number;
  y: number;
  dir: 1 | -1;
  intervalMs: number;
  speed: number;
  range: number;
  phaseMs: number;
}

export interface TrafficVehicleDef {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  kind: 'car' | 'van';
}

export interface HighwaySectionDef {
  carX: number;
  driveStartX: number;
  driveEndX: number;
  roadY: number;
  traffic: readonly TrafficVehicleDef[];
}

export interface SublevelDefinition {
  id: string;
  parentId: string;
  title: string;
  rows: readonly string[];
  width: number;
  height: number;
  spawn: Point;
  timeLimit: number;
}

export interface LevelDefinition {
  id: string;
  kind: LevelKind;
  backdrop: BackdropTheme;
  theme: LevelTheme;
  rows: readonly string[];
  width: number;
  height: number;
  spawn: Point;
  timeLimit: number;
  sublevels: readonly SublevelDefinition[];
  links?: readonly ReachLink[];
  movingPlatforms?: readonly MovingPlatformDef[];
  rotatingPlatforms?: readonly RotatingPlatformDef[];
  elevators?: readonly ElevatorDef[];
  shooters?: readonly ShooterDef[];
  highway?: HighwaySectionDef;
  boss?: BossId;
  outro?: string;
}

export const LEVEL_CHARS: ReadonlySet<string> = new Set([
  '.',
  '#',
  '=',
  '?',
  'C',
  'N',
  'S',
  'R',
  'B',
  'D',
  '^',
  'G',
  'o',
  'm',
  'u',
  'e',
  't',
  'p',
  '1',
  '2',
  'w',
  'X',
  's',
  'r',
]);
