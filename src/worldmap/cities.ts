import {
  CAMPAIGN_NODES,
  indexOfStage,
  isNodeCompleted,
  isNodeUnlocked,
  nodeStatus,
  type CampaignNode,
  type CampaignNodeStatus,
  type NodeLabelSide,
} from './campaign';

export type CityId = 'bourg' | 'lyon' | 'paris' | 'nantes' | 'chateaubriant';

export type CityStatus = 'completed' | 'in_progress' | 'available' | 'locked';

export interface CityDef {
  id: CityId;
  /** Real-world coordinates (decimal degrees). */
  lon: number;
  lat: number;
  /** Projected logical coordinates on the 384x216 France map. */
  x: number;
  y: number;
  labelSide?: NodeLabelSide;
  /** Campaign act ids in play order. */
  acts: readonly string[];
}

/** Cities in campaign travel order: Bourg-en-Bresse → Lyon → Paris → Nantes → Châteaubriant. */
export const CITY_ORDER: readonly CityId[] = ['bourg', 'lyon', 'paris', 'nantes', 'chateaubriant'];

export const CITIES: readonly CityDef[] = [
  {
    id: 'bourg',
    lon: 5.2253,
    lat: 46.2058,
    x: 159,
    y: 118,
    labelSide: 'above',
    acts: ['bourg', 'ending'],
  },
  {
    id: 'lyon',
    lon: 4.8357,
    lat: 45.764,
    x: 154,
    y: 127,
    labelSide: 'below',
    acts: ['highway', 'airport', 'launchpad', 'rocket'],
  },
  {
    id: 'paris',
    lon: 2.3522,
    lat: 48.8566,
    x: 122,
    y: 68,
    labelSide: 'above',
    acts: ['bank', 'datacenter', 'gare', 'train'],
  },
  {
    id: 'nantes',
    lon: -1.5536,
    lat: 47.2184,
    x: 70,
    y: 99,
    labelSide: 'below',
    acts: ['campus', 'amphi', 'chu', 'bloc', 'city'],
  },
  {
    id: 'chateaubriant',
    lon: -1.3761,
    lat: 47.7172,
    x: 73,
    y: 90,
    labelSide: 'above',
    acts: ['castel', 'wc'],
  },
];

/** Travel route shown on the France overview (ends with the return to Bourg-en-Bresse). */
export const CITY_ROUTE: readonly CityId[] = [
  'bourg',
  'lyon',
  'paris',
  'nantes',
  'chateaubriant',
  'bourg',
];

export function cityById(id: CityId): CityDef {
  const city = CITIES.find((entry) => entry.id === id);
  if (!city) throw new Error(`Ville inconnue : ${id}`);
  return city;
}

export interface CityAct {
  node: CampaignNode;
  globalIndex: number;
  actIndex: number;
}

export function cityActs(city: CityDef): CityAct[] {
  return city.acts.map((actId, actIndex) => {
    const globalIndex = indexOfStage(CAMPAIGN_NODES, actId);
    if (globalIndex < 0) throw new Error(`Acte inconnu : ${actId}`);
    return { node: CAMPAIGN_NODES[globalIndex], globalIndex, actIndex };
  });
}

export function cityOfAct(
  actId: string,
): { city: CityDef; cityIndex: number; actIndex: number } | null {
  for (let cityIndex = 0; cityIndex < CITIES.length; cityIndex++) {
    const city = CITIES[cityIndex];
    const actIndex = city.acts.indexOf(actId);
    if (actIndex >= 0) return { city, cityIndex, actIndex };
  }
  return null;
}

export function cityIsUnlocked(city: CityDef, completed: readonly string[]): boolean {
  return cityActs(city).some((act) => isNodeUnlocked(act.globalIndex, CAMPAIGN_NODES, completed));
}

export function cityStatus(city: CityDef, completed: readonly string[]): CityStatus {
  const acts = cityActs(city);
  const playable = acts.filter((act) => act.node.kind !== 'start');
  if (playable.length > 0 && playable.every((act) => isNodeCompleted(act.node, completed))) {
    return 'completed';
  }
  if (playable.some((act) => isNodeCompleted(act.node, completed))) return 'in_progress';
  if (acts.some((act) => isNodeUnlocked(act.globalIndex, CAMPAIGN_NODES, completed))) {
    return 'available';
  }
  return 'locked';
}

export function actStatus(city: CityDef, actIndex: number, completed: readonly string[]): CampaignNodeStatus {
  const act = cityActs(city)[actIndex];
  if (!act) return 'locked';
  return nodeStatus(act.globalIndex, CAMPAIGN_NODES, completed);
}

export function defaultActIndex(city: CityDef, completed: readonly string[]): number {
  const acts = cityActs(city);
  const available = acts.find(
    (act) =>
      isNodeUnlocked(act.globalIndex, CAMPAIGN_NODES, completed) &&
      !isNodeCompleted(act.node, completed),
  );
  if (available) return available.actIndex;
  const pending = acts.find((act) => !isNodeCompleted(act.node, completed));
  if (pending) return pending.actIndex;
  return 0;
}

export function routeSegmentState(
  destination: CityId,
  completed: readonly string[],
): { done: boolean; open: boolean } {
  const destActs =
    destination === 'bourg'
      ? ['ending']
      : cityById(destination).acts;
  const nodes = destActs.map((id) => {
    const index = indexOfStage(CAMPAIGN_NODES, id);
    return { node: CAMPAIGN_NODES[index], index };
  });
  return {
    done: nodes.every(({ node }) => isNodeCompleted(node, completed)),
    open: nodes.some(({ index }) => isNodeUnlocked(index, CAMPAIGN_NODES, completed)),
  };
}
