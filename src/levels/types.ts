import type { BackdropTheme } from '../art/backdrops';
import type { LevelTheme } from '../art/levelTiles';
import type { BossId } from '../systems/bossRules';

export interface Point {
  x: number;
  y: number;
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
  backdrop: BackdropTheme;
  theme: LevelTheme;
  rows: readonly string[];
  width: number;
  height: number;
  spawn: Point;
  timeLimit: number;
  sublevels: readonly SublevelDefinition[];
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
