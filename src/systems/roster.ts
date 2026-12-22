import { CAMPAIGN_NODES, isPlayableNode } from '../worldmap/campaign';

export const PLAYABLE_CHARACTER_IDS = [
  'beuz',
  'camille',
  'pierre',
  'fredo',
  'math',
  'jojo',
  'gri',
  'alex',
  'ana',
  'yannick',
  'blondasse',
  'alien',
] as const;

export type PlayableCharacterId = (typeof PLAYABLE_CHARACTER_IDS)[number];

export const BOSS_UNLOCK_STAGE: Readonly<Partial<Record<PlayableCharacterId, string>>> = {
  ana: 'airport',
  alex: 'bloc',
  yannick: 'city',
  blondasse: 'wc',
  alien: 'rocket',
  gri: 'train',
};

export function sanitizePlayableCharacter(value: unknown): PlayableCharacterId {
  return typeof value === 'string' &&
    (PLAYABLE_CHARACTER_IDS as readonly string[]).includes(value)
    ? (value as PlayableCharacterId)
    : 'beuz';
}

export function isGameFinished(completedStages: readonly string[]): boolean {
  if (completedStages.includes('ending')) return true;
  return CAMPAIGN_NODES.filter(isPlayableNode).every((node) =>
    completedStages.includes(node.id),
  );
}

export function bossStageForCharacter(characterId: PlayableCharacterId): string | null {
  return BOSS_UNLOCK_STAGE[characterId] ?? null;
}

export function isCharacterUnlocked(
  characterId: PlayableCharacterId,
  completedStages: readonly string[],
  cheatUnlockedAll = false,
): boolean {
  if (characterId === 'beuz') return true;
  if (cheatUnlockedAll) return true;
  if (isGameFinished(completedStages)) return true;
  const bossStage = BOSS_UNLOCK_STAGE[characterId];
  return !!bossStage && completedStages.includes(bossStage);
}

export function unlockedCharacterIds(
  completedStages: readonly string[],
  cheatUnlockedAll = false,
): PlayableCharacterId[] {
  return PLAYABLE_CHARACTER_IDS.filter((id) =>
    isCharacterUnlocked(id, completedStages, cheatUnlockedAll),
  );
}
