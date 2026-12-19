import { fr } from '../i18n/fr';
import { listCutsceneIds, OPENING_CUTSCENE_ID, introCutsceneId, outroCutsceneId, getCutscene } from './index';
import { ENDING_CUTSCENE_ID } from './index';
import { STAGE_OUTROS } from './index';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import { CAMPAIGN_NODES, isPlayableNode } from '../worldmap/campaign';

export type ReviewCutsceneKind = 'opening' | 'intro' | 'outro' | 'ending';

export interface ReviewCutscene {
  id: string;
  label: string;
  kind: ReviewCutsceneKind;
}

function nodeTitle(nodeId: string): string {
  const nodes = fr.worldmap.nodes as Record<string, { title: string }>;
  return nodes[nodeId]?.title ?? nodeId;
}

export function listReviewCutscenes(): ReviewCutscene[] {
  const items: ReviewCutscene[] = [];
  const seen = new Set<string>();
  const add = (id: string, label: string, kind: ReviewCutsceneKind): void => {
    if (seen.has(id) || !getCutscene(id)) return;
    seen.add(id);
    items.push({ id, label, kind });
  };

  add(OPENING_CUTSCENE_ID, fr.cutsceneReview.opening, 'opening');
  for (const node of CAMPAIGN_NODES) {
    if (!isPlayableNode(node)) continue;
    add(introCutsceneId(node.id), `${fr.cutsceneReview.introPrefix}${nodeTitle(node.id)}`, 'intro');
  }
  for (const node of CAMPAIGN_NODES) {
    if (node.kind === 'boss') {
      const bossName = BOSS_DEFS[node.boss as BossId]?.name ?? node.boss ?? '';
      add(
        outroCutsceneId(node.id),
        `${fr.cutsceneReview.outroPrefix}${fr.cutsceneReview.outroMiddle}${bossName}`,
        'outro',
      );
    } else if (STAGE_OUTROS[node.id]) {
      add(
        outroCutsceneId(node.id),
        `${fr.cutsceneReview.outroPrefix}${nodeTitle(node.id)}`,
        'outro',
      );
    }
  }
  add(ENDING_CUTSCENE_ID, fr.cutsceneReview.ending, 'ending');

  // Safety net: never hide a registered cutscene from the review gallery.
  for (const id of listCutsceneIds()) {
    add(id, id, 'intro');
  }
  return items;
}
