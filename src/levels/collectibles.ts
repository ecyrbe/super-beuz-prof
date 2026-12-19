import { isHardRewardDowngraded, type Difficulty } from '../systems/difficulty';
import type { LevelDefinition } from './types';

function countRows(rows: readonly string[], difficulty: Difficulty): number {
  let total = 0;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === 'o' || ch === 'm' || ch === '?') {
        total += 1;
      } else if (
        difficulty === 'hard' &&
        (ch === 'C' || ch === 'N' || ch === 'S' || ch === 'R') &&
        isHardRewardDowngraded(c, r)
      ) {
        total += 1;
      }
    }
  }
  return total;
}

/** Total paper collectibles obtainable on a level: static copies + lecture materials, question blocks and Hard-mode downgraded rewards. */
export function levelCollectibleTotal(
  level: LevelDefinition,
  difficulty: Difficulty = 'standard',
): number {
  let total = countRows(level.rows, difficulty);
  for (const sub of level.sublevels) total += countRows(sub.rows, difficulty);
  return total;
}
