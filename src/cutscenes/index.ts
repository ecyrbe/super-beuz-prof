import type { CutsceneScript } from './types';
import {
  BOSS_OUTROS,
  ENDING_WEDDING_CUTSCENE,
  STAGE_INTROS,
  STAGE_OUTROS,
} from './scenario';
import { OPENING_1_1 } from './world1';

export const OPENING_CUTSCENE_ID = 'opening-1-1';
export const ENDING_CUTSCENE_ID = 'ending-wedding';

export function introCutsceneId(stageId: string): string {
  return `intro-${stageId}`;
}

export function outroCutsceneId(stageId: string): string {
  return `outro-${stageId}`;
}

const CUTSCENES: Readonly<Record<string, CutsceneScript>> = {
  [OPENING_CUTSCENE_ID]: OPENING_1_1,
  [ENDING_CUTSCENE_ID]: ENDING_WEDDING_CUTSCENE,
  ...Object.fromEntries(
    Object.entries(STAGE_INTROS).map(([stageId, script]) => [introCutsceneId(stageId), script]),
  ),
  ...Object.fromEntries(
    Object.entries(BOSS_OUTROS).map(([stageId, script]) => [outroCutsceneId(stageId), script]),
  ),
  ...Object.fromEntries(
    Object.entries(STAGE_OUTROS).map(([stageId, script]) => [outroCutsceneId(stageId), script]),
  ),
};

export function getCutscene(id: string): CutsceneScript | undefined {
  return CUTSCENES[id];
}

export function listCutsceneIds(): string[] {
  return Object.keys(CUTSCENES);
}

export { BOSS_OUTROS, ENDING_WEDDING_CUTSCENE, STAGE_INTROS, STAGE_OUTROS };
