import { fr } from '../i18n/fr';
import type { CityId } from './cities';

export type NodeText = { label: string; title: string; desc: string };
export type CityText = { name: string; desc: string };

export function nodeText(nodeId: string): NodeText {
  const nodes = fr.worldmap.nodes as Record<string, NodeText>;
  return nodes[nodeId] ?? { label: nodeId, title: nodeId, desc: '' };
}

export function cityText(cityId: CityId): CityText {
  const cities = fr.worldmap.cities as Record<string, CityText>;
  return cities[cityId] ?? { name: cityId, desc: '' };
}
