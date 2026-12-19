import { powerAfterHit, powerAfterItem, type PowerState } from './levelRules';

export type Difficulty = 'easy' | 'standard' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'standard', 'hard'];

export interface PowerLoadout {
  grow: number;
  note: number;
}

export interface PickupResult {
  power: PowerState;
  loadout: PowerLoadout;
}

export interface DamageResult extends PickupResult {
  lostLife: boolean;
}

export function sanitizeDifficulty(value: unknown): Difficulty {
  return value === 'easy' || value === 'hard' ? value : 'standard';
}

export function difficultyStartLives(difficulty: Difficulty): number {
  return difficulty === 'hard' ? 2 : 3;
}

/** Carry remaining lives to the next level, never below the difficulty's normal starting lives. */
export function carriedStartLives(
  difficulty: Difficulty,
  carriedLives: number | null | undefined,
): number {
  const base = difficultyStartLives(difficulty);
  const carried =
    typeof carriedLives === 'number' && Number.isFinite(carriedLives)
      ? Math.max(0, Math.floor(carriedLives))
      : 0;
  return Math.min(99, Math.max(base, carried));
}

export function collectibleThreshold(difficulty: Difficulty): number {
  return difficulty === 'hard' ? 100 : 50;
}

/** Hard mode: deterministic half of the reward blocks become simple collectibles. */
export function isHardRewardDowngraded(col: number, row: number): boolean {
  return (col + row) % 2 === 1;
}

export function createLoadout(): PowerLoadout {
  return { grow: 0, note: 0 };
}

export function powerFromLoadout(loadout: PowerLoadout): PowerState {
  if (loadout.note > 0) return 'notes';
  if (loadout.grow > 0) return 'super';
  return 'normal';
}

export function applyGrowPickup(
  difficulty: Difficulty,
  currentPower: PowerState,
  loadout: PowerLoadout,
): PickupResult {
  if (difficulty !== 'easy') {
    return { power: powerAfterItem(currentPower, 'coffee'), loadout };
  }
  const next = { ...loadout, grow: loadout.grow + 1 };
  return { power: powerFromLoadout(next), loadout: next };
}

export function applyNotePickup(
  difficulty: Difficulty,
  currentPower: PowerState,
  loadout: PowerLoadout,
): PickupResult {
  if (difficulty !== 'easy') {
    return { power: powerAfterItem(currentPower, 'note'), loadout };
  }
  // A Note also gives the baseline grown layer underneath (classic notes → super).
  const next = { grow: Math.max(loadout.grow, 1), note: loadout.note + 1 };
  return { power: powerFromLoadout(next), loadout: next };
}

export function applyDamage(
  difficulty: Difficulty,
  currentPower: PowerState,
  loadout: PowerLoadout,
): DamageResult {
  if (difficulty !== 'easy') {
    const hit = powerAfterHit(currentPower);
    return { power: hit.power, loadout, lostLife: hit.lostLife };
  }
  const next = { ...loadout };
  if (next.note > 0) {
    next.note -= 1;
  } else if (next.grow > 1) {
    next.grow -= 1;
  } else if (next.grow === 1) {
    next.grow = 0;
  } else {
    return { power: powerFromLoadout(next), loadout: next, lostLife: true };
  }
  return { power: powerFromLoadout(next), loadout: next, lostLife: false };
}
