export type PowerState = 'normal' | 'super' | 'notes';
export type PowerUpItem = 'coffee' | 'note' | 'star' | 'rtt';
export type BlockContent = '?' | 'C' | 'N' | 'S' | 'R';

export interface HitResult {
  power: PowerState;
  lostLife: boolean;
}

export const SCORE = {
  collectible: 10,
  blockCollectible: 10,
  brickBreak: 50,
  powerup: 1000,
  goal: 500,
  bossHit: 1000,
  bossDefeat: 5000,
  bonusPickup: 500,
  enemy: {
    bug: 100,
    troll: 200,
    popup: 150,
  },
} as const;

export const COLLECTIBLE_BONUS_THRESHOLD = 50;

export function powerAfterHit(power: PowerState): HitResult {
  if (power === 'notes') return { power: 'super', lostLife: false };
  if (power === 'super') return { power: 'normal', lostLife: false };
  return { power: 'normal', lostLife: true };
}

export function powerAfterItem(power: PowerState, item: 'coffee' | 'note'): PowerState {
  if (item === 'note') return 'notes';
  if (power === 'notes') return 'notes';
  return 'super';
}

export function isTallPower(power: PowerState): boolean {
  return power !== 'normal';
}

// Beuz starts tiny (small hitbox) and grows to his designed/normal size when
// powered up (Super Beuz / Note de musique), like classic small vs super Mario.
export const SMALL_BEAU_SCALE = 0.65;
export const GROWN_BEAU_SCALE = 1;

export function playerScaleForPower(power: PowerState): number {
  return isTallPower(power) ? GROWN_BEAU_SCALE : SMALL_BEAU_SCALE;
}

export function extraLivesForCollectibles(collected: number): number {
  return Math.floor(collected / COLLECTIBLE_BONUS_THRESHOLD);
}

/** All paper collectibles gathered by Beuz: student copies + lecture materials. */
export function gatheredCopies(copies: number, lectures: number): number {
  const a = Number.isFinite(copies) && copies > 0 ? Math.floor(copies) : 0;
  const b = Number.isFinite(lectures) && lectures > 0 ? Math.floor(lectures) : 0;
  return a + b;
}

export function blockContent(item: string): BlockContent | null {
  if (item === '?') return '?';
  if (item === 'C' || item === 'N' || item === 'S' || item === 'R') return item;
  return null;
}
