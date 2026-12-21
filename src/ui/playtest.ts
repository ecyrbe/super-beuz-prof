import { getLevel } from '../levels/stages';

export interface PlaytestTarget {
  stageId: string;
  startAtBoss: boolean;
}

export function parsePlaytestTarget(params: URLSearchParams): PlaytestTarget | null {
  const bossStageId = params.get('boss');
  if (bossStageId) {
    const level = getLevel(bossStageId);
    if (level?.boss) return { stageId: bossStageId, startAtBoss: true };
  }
  const levelId = params.get('level');
  if (levelId && getLevel(levelId)) return { stageId: levelId, startAtBoss: false };
  return null;
}
