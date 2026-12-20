import { TILE } from '../config/constants';
import type { LevelDefinition } from './types';

const WIDTH = 40;
const HEIGHT = 14;
const GROUND_ROW = 12;

const rows = Array.from({ length: HEIGHT }, (_, row) =>
  row >= GROUND_ROW ? '#'.repeat(WIDTH) : '.'.repeat(WIDTH),
);

export const TEST_ARENA_LEVEL: LevelDefinition = {
  id: 'test-arena',
  kind: 'classic',
  backdrop: 'campus',
  theme: 'campus',
  rows,
  width: WIDTH,
  height: HEIGHT,
  spawn: { x: 3 * TILE + TILE / 2, y: GROUND_ROW * TILE },
  timeLimit: 600,
  sublevels: [],
  links: [],
  shooters: [],
};
