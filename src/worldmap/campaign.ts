import type { BackdropTheme } from '../art/backdrops';
import type { CharacterId } from '../art/sprites';

export const MAP_WORLD = { width: 384, height: 216 } as const;

export type CampaignNodeKind = 'start' | 'stage' | 'boss' | 'ending';
export type CampaignNodeStatus = 'completed' | 'available' | 'locked';
export type CampaignBackdrop = BackdropTheme | 'mariage';
export type NodeLabelSide = 'above' | 'below' | 'left' | 'right';

export interface CampaignNode {
  id: string;
  kind: CampaignNodeKind;
  x: number;
  y: number;
  backdrop: CampaignBackdrop;
  boss?: CharacterId;
  stageNumber?: number;
  labelSide?: NodeLabelSide;
}

// Act positions are local coordinates inside the zoomed-in city view (384x216),
// while the cities themselves live at their real geographic positions on the France map.
export const CAMPAIGN_NODES: readonly CampaignNode[] = [
  { id: 'bourg', kind: 'start', x: 88, y: 104, backdrop: 'mariage' },
  { id: 'highway', kind: 'stage', x: 80, y: 108, backdrop: 'highway', stageNumber: 1 },
  { id: 'airport', kind: 'boss', x: 158, y: 122, backdrop: 'airport', boss: 'ana', stageNumber: 2 },
  {
    id: 'launchpad',
    kind: 'stage',
    x: 210,
    y: 80,
    backdrop: 'launchpad',
    stageNumber: 3,
    labelSide: 'above',
  },
  {
    id: 'rocket',
    kind: 'boss',
    x: 222,
    y: 134,
    backdrop: 'rocket',
    boss: 'alien',
    stageNumber: 4,
    labelSide: 'below',
  },
  { id: 'bank', kind: 'stage', x: 66, y: 86, backdrop: 'bank', stageNumber: 5 },
  { id: 'datacenter', kind: 'stage', x: 122, y: 66, backdrop: 'datacenter', stageNumber: 6 },
  { id: 'gare', kind: 'stage', x: 180, y: 122, backdrop: 'gare', stageNumber: 7 },
  {
    id: 'train',
    kind: 'boss',
    x: 140,
    y: 148,
    backdrop: 'train',
    boss: 'gri',
    stageNumber: 8,
    labelSide: 'below',
  },
  { id: 'campus', kind: 'stage', x: 64, y: 94, backdrop: 'campus', stageNumber: 9 },
  { id: 'amphi', kind: 'stage', x: 122, y: 70, backdrop: 'amphi', stageNumber: 10 },
  { id: 'chu', kind: 'stage', x: 68, y: 146, backdrop: 'hospital', stageNumber: 11 },
  { id: 'bloc', kind: 'boss', x: 130, y: 168, backdrop: 'bloc', boss: 'alex', stageNumber: 12 },
  { id: 'city', kind: 'boss', x: 186, y: 126, backdrop: 'city', boss: 'yannick', stageNumber: 13 },
  { id: 'castel', kind: 'stage', x: 90, y: 100, backdrop: 'castel', stageNumber: 14 },
  { id: 'wc', kind: 'boss', x: 166, y: 112, backdrop: 'wc', boss: 'blondasse', stageNumber: 15 },
  { id: 'ending', kind: 'ending', x: 170, y: 104, backdrop: 'mariage' },
];

export function isPlayableNode(node: CampaignNode): boolean {
  return node.kind === 'stage' || node.kind === 'boss';
}

export function isNodeCompleted(node: CampaignNode, completed: readonly string[]): boolean {
  return node.kind === 'start' || completed.includes(node.id);
}

export function isNodeUnlocked(
  index: number,
  nodes: readonly CampaignNode[],
  completed: readonly string[],
): boolean {
  if (index <= 0) return true;
  if (isNodeCompleted(nodes[index], completed)) return true;
  return isNodeCompleted(nodes[index - 1], completed);
}

export function nodeStatus(
  index: number,
  nodes: readonly CampaignNode[],
  completed: readonly string[],
): CampaignNodeStatus {
  if (isNodeCompleted(nodes[index], completed)) return 'completed';
  return isNodeUnlocked(index, nodes, completed) ? 'available' : 'locked';
}

export function stageCount(nodes: readonly CampaignNode[] = CAMPAIGN_NODES): number {
  return nodes.filter(isPlayableNode).length;
}

export function completedStageCount(
  completed: readonly string[],
  nodes: readonly CampaignNode[] = CAMPAIGN_NODES,
): number {
  return nodes.filter((node) => isPlayableNode(node) && completed.includes(node.id)).length;
}

export function defaultFocusIndex(
  nodes: readonly CampaignNode[],
  completed: readonly string[],
): number {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (isPlayableNode(node) && isNodeUnlocked(i, nodes, completed) && !isNodeCompleted(node, completed)) {
      return i;
    }
  }
  return Math.max(0, nodes.length - 1);
}

export function indexOfStage(
  nodes: readonly CampaignNode[],
  stageId: string | undefined,
): number {
  if (!stageId) return -1;
  return nodes.findIndex((node) => node.id === stageId);
}
