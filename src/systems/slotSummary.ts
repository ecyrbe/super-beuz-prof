import { CUTSCENE_TEXTURES } from '../art/cutsceneArt';
import type { LevelTheme } from '../art/levelTiles';
import { fr } from '../i18n/fr';
import { CAMPAIGN_NODES, defaultFocusIndex, isPlayableNode } from '../worldmap/campaign';
import type { SaveData } from './SaveSystem';

export interface ClearedLevel {
  id: string;
  name: string;
}

export function mostAdvancedClearedLevel(completed: readonly string[]): ClearedLevel | null {
  const cleared = new Set(completed);
  for (let i = CAMPAIGN_NODES.length - 1; i >= 0; i--) {
    const node = CAMPAIGN_NODES[i];
    if (!isPlayableNode(node) || !cleared.has(node.id)) continue;
    const nodes = fr.worldmap.nodes as Record<string, { label?: string; title?: string }>;
    const text = nodes[node.id];
    return { id: node.id, name: text?.label ?? text?.title ?? node.id };
  }
  return null;
}

export function isEndingCompleted(save: SaveData): boolean {
  return save.completedStages.includes('ending');
}

export function slotProgressLabel(save: SaveData): string {
  const level = mostAdvancedClearedLevel(save.completedStages);
  if (isEndingCompleted(save)) {
    return fr.saveSlots.ending(level?.name ?? null);
  }
  if (level) return fr.saveSlots.lastLevel(level.name);
  return fr.saveSlots.noLevel;
}

export interface NextLevelPreview {
  id: string;
  name: string;
  backdropKey: string;
  theme: LevelTheme;
  ending: boolean;
}

export function nextUnlockedLevel(completed: readonly string[]): NextLevelPreview {
  const index = defaultFocusIndex(CAMPAIGN_NODES, completed);
  const node = CAMPAIGN_NODES[index] ?? CAMPAIGN_NODES[CAMPAIGN_NODES.length - 1];
  const nodes = fr.worldmap.nodes as Record<string, { label?: string; title?: string }>;
  const text = nodes[node.id];
  const ending = node.kind === 'ending';
  const backdropKey =
    node.backdrop === 'mariage' ? CUTSCENE_TEXTURES.mariage : `bg-${node.backdrop}-sky`;
  const theme: LevelTheme = node.backdrop === 'mariage' ? 'bank' : node.backdrop;
  return {
    id: node.id,
    name: text?.label ?? text?.title ?? node.id,
    backdropKey,
    theme,
    ending,
  };
}
