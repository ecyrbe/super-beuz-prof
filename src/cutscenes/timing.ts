export const CUTSCENE_TYPE_SPEED = 26;
export const CUTSCENE_HOLD_BASE_MS = 1800;
export const CUTSCENE_HOLD_PER_CHAR_MS = 20;
export const CUTSCENE_HOLD_MIN_MS = 2600;
export const CUTSCENE_HOLD_MAX_MS = 6500;

export function cutsceneReadingHoldMs(text: string): number {
  const raw = CUTSCENE_HOLD_BASE_MS + text.trim().length * CUTSCENE_HOLD_PER_CHAR_MS;
  return Math.round(Math.min(CUTSCENE_HOLD_MAX_MS, Math.max(CUTSCENE_HOLD_MIN_MS, raw)));
}
