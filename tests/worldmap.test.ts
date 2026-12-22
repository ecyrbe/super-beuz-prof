import { describe, expect, it } from 'vitest';
import { BACKDROP_THEMES } from '../src/art/backdrops';
import { GEO_FRANCE, type MapPolygon } from '../src/art/franceGeo';
import { CHARACTERS } from '../src/art/sprites';
import { fr } from '../src/i18n/fr';
import { completeStage, createDefaultSave } from '../src/systems/SaveSystem';
import {
  CAMPAIGN_NODES,
  MAP_WORLD,
  completedStageCount,
  defaultFocusIndex,
  indexOfStage,
  isNodeUnlocked,
  nodeStatus,
  stageCount,
} from '../src/worldmap/campaign';
import { formatStageCopies, formatStageScore, formatStageTime } from '../src/worldmap/records';
import {
  CITIES,
  CITY_ORDER,
  CITY_ROUTE,
  actStatus,
  cityActs,
  cityById,
  cityIsUnlocked,
  cityOfAct,
  cityStatus,
  defaultActIndex,
  routeSegmentState,
} from '../src/worldmap/cities';

function pointInPolygon(x: number, y: number, polygon: MapPolygon): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

describe('campaign definition', () => {
  it('follows the full scenario route in order', () => {
    expect(CAMPAIGN_NODES.map((node) => node.id)).toEqual([
      'bourg',
      'highway',
      'airport',
      'launchpad',
      'rocket',
      'bank',
      'datacenter',
      'gare',
      'train',
      'campus',
      'amphi',
      'chu',
      'bloc',
      'city',
      'castel',
      'wc',
      'ending',
    ]);
  });

  it('maps each stage to its backdrop, boss and number', () => {
    const backdrops: Record<string, string> = {
      bourg: 'mariage',
      highway: 'highway',
      airport: 'airport',
      launchpad: 'launchpad',
      rocket: 'rocket',
      bank: 'bank',
      datacenter: 'datacenter',
      gare: 'gare',
      train: 'train',
      campus: 'campus',
      amphi: 'amphi',
      chu: 'hospital',
      bloc: 'bloc',
      city: 'city',
      castel: 'castel',
      wc: 'wc',
      ending: 'mariage',
    };
    const themeIds = new Set<string>(BACKDROP_THEMES.map((theme) => theme.id));
    for (const node of CAMPAIGN_NODES) {
      expect(node.backdrop, node.id).toBe(backdrops[node.id]);
      if (node.backdrop !== 'mariage') {
        expect(themeIds.has(node.backdrop), node.id).toBe(true);
      }
    }
    const bosses = CAMPAIGN_NODES.filter((node) => node.kind === 'boss').map((node) => [
      node.id,
      node.boss,
    ]);
    expect(bosses).toEqual([
      ['airport', 'ana'],
      ['rocket', 'alien'],
      ['train', 'gri'],
      ['bloc', 'alex'],
      ['city', 'yannick'],
      ['wc', 'blondasse'],
    ]);
    const characterIds = new Set<string>(CHARACTERS.map((c) => c.id));
    for (const node of CAMPAIGN_NODES) {
      if (node.boss) expect(characterIds.has(node.boss), node.id).toBe(true);
      else expect(node.boss, node.id).toBeUndefined();
    }
    const numbered = CAMPAIGN_NODES.filter((node) => node.stageNumber !== undefined);
    expect(numbered.map((node) => node.stageNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it('lays act nodes inside the city-view map area with complete French text', () => {
    expect(new Set(CAMPAIGN_NODES.map((node) => node.id)).size).toBe(CAMPAIGN_NODES.length);
    const texts = fr.worldmap.nodes as Record<
      string,
      { label: string; title: string; desc: string }
    >;
    for (const node of CAMPAIGN_NODES) {
      expect(node.x, node.id).toBeGreaterThanOrEqual(20);
      expect(node.x, node.id).toBeLessThanOrEqual(230);
      expect(node.y, node.id).toBeGreaterThanOrEqual(30);
      expect(node.y, node.id).toBeLessThanOrEqual(196);
      expect(node.labelSide === undefined || ['above', 'below', 'left', 'right'].includes(node.labelSide)).toBe(true);
      const text = texts[node.id];
      expect(text, node.id).toBeDefined();
      expect(text.label.length, node.id).toBeGreaterThan(0);
      expect(text.title.length, node.id).toBeGreaterThan(0);
      expect(text.desc.length, node.id).toBeGreaterThan(0);
    }
    expect(Object.keys(texts).sort()).toEqual(CAMPAIGN_NODES.map((node) => node.id).sort());
    expect(Object.keys(fr.worldmap.cities).sort()).toEqual([...CITY_ORDER].sort());
  });
});

describe('cities on the France map', () => {
  it('has exactly the five story cities in travel order', () => {
    expect(CITIES.map((city) => city.id)).toEqual([
      'bourg',
      'lyon',
      'paris',
      'nantes',
      'chateaubriant',
    ]);
    expect(CITY_ROUTE).toEqual([
      'bourg',
      'lyon',
      'paris',
      'nantes',
      'chateaubriant',
      'bourg',
    ]);
  });

  it('places every city at its real geographic position on the France outline', () => {
    // Equirectangular projection used by the map background generator.
    const project = (lon: number, lat: number): [number, number] => {
      const cos = Math.cos((46.225 * Math.PI) / 180);
      return [122 + (lon - 2.385) * cos * 18.91, 118 - (lat - 46.225) * 18.91];
    };
    const expected: Record<string, { lon: number; lat: number }> = {
      bourg: { lon: 5.2253, lat: 46.2058 },
      lyon: { lon: 4.8357, lat: 45.764 },
      paris: { lon: 2.3522, lat: 48.8566 },
      nantes: { lon: -1.5536, lat: 47.2184 },
      chateaubriant: { lon: -1.3761, lat: 47.7172 },
    };
    for (const city of CITIES) {
      expect(city.lon, city.id).toBeCloseTo(expected[city.id].lon, 3);
      expect(city.lat, city.id).toBeCloseTo(expected[city.id].lat, 3);
      const [px, py] = project(city.lon, city.lat);
      expect(Math.abs(city.x - px), `${city.id} x`).toBeLessThanOrEqual(1);
      expect(Math.abs(city.y - py), `${city.id} y`).toBeLessThanOrEqual(1);
      const inside = GEO_FRANCE.some((polygon) => pointInPolygon(city.x, city.y, polygon));
      expect(inside, `${city.id} (${city.x}, ${city.y})`).toBe(true);
      expect(city.x).toBeGreaterThanOrEqual(20);
      expect(city.x).toBeLessThanOrEqual(232);
      expect(city.y).toBeGreaterThanOrEqual(30);
      expect(city.y).toBeLessThanOrEqual(190);
    }
    const paris = cityById('paris');
    const lyon = cityById('lyon');
    const bourg = cityById('bourg');
    const nantes = cityById('nantes');
    const chateaubriant = cityById('chateaubriant');
    expect(paris.y).toBeLessThan(lyon.y); // Paris is north of Lyon
    expect(paris.x).toBeLessThan(lyon.x); // and west of Lyon
    expect(nantes.x).toBeLessThan(paris.x); // Nantes is west of Paris
    expect(chateaubriant.y).toBeLessThan(nantes.y); // Châteaubriant is north of Nantes
    expect(bourg.x).toBeGreaterThan(lyon.x); // Bourg-en-Bresse is north-east of Lyon
    expect(bourg.y).toBeLessThan(lyon.y);
  });

  it('groups all campaign acts into the cities exactly once and in order', () => {
    const all = CITIES.flatMap((city) => city.acts);
    expect([...all].sort()).toEqual(CAMPAIGN_NODES.map((node) => node.id).sort());
    expect(new Set(all).size).toBe(all.length);
    expect(cityById('bourg').acts).toEqual(['bourg', 'ending']);
    expect(cityById('lyon').acts).toEqual(['highway', 'airport', 'launchpad', 'rocket']);
    expect(cityById('paris').acts).toEqual(['bank', 'datacenter', 'gare', 'train']);
    expect(cityById('nantes').acts).toEqual(['campus', 'amphi', 'chu', 'bloc', 'city']);
    expect(cityById('chateaubriant').acts).toEqual(['castel', 'wc']);
    // Within each city, acts keep their global progression order.
    for (const city of CITIES) {
      const globalIndices = cityActs(city).map((act) => act.globalIndex);
      const sorted = [...globalIndices].sort((a, b) => a - b);
      expect(globalIndices, city.id).toEqual(sorted);
    }
    expect(cityOfAct('highway')).toMatchObject({ cityIndex: 1, actIndex: 0 });
    expect(cityOfAct('ending')).toMatchObject({ cityIndex: 0, actIndex: 1 });
    expect(cityOfAct('nope')).toBeNull();
  });
});

describe('campaign progression', () => {
  const nodes = CAMPAIGN_NODES;

  it('starts with the prologue done and only the highway available', () => {
    const save = createDefaultSave();
    expect(nodeStatus(0, nodes, save.completedStages)).toBe('completed');
    expect(nodeStatus(1, nodes, save.completedStages)).toBe('available');
    for (let i = 2; i < nodes.length; i++) {
      expect(nodeStatus(i, nodes, save.completedStages), nodes[i].id).toBe('locked');
    }
    expect(isNodeUnlocked(0, nodes, save.completedStages)).toBe(true);
    expect(isNodeUnlocked(2, nodes, save.completedStages)).toBe(false);
    expect(defaultFocusIndex(nodes, save.completedStages)).toBe(1);
    expect(stageCount(nodes)).toBe(15);
    expect(completedStageCount(save.completedStages, nodes)).toBe(0);
  });

  it('unlocks stages one by one along the route', () => {
    let save = createDefaultSave();
    const order = nodes.filter((node) => node.kind === 'stage' || node.kind === 'boss');
    order.forEach((node, index) => {
      const nodeIndex = indexOfStage(nodes, node.id);
      expect(nodeStatus(nodeIndex, nodes, save.completedStages), node.id).toBe('available');
      save = completeStage(save, node.id);
      expect(nodeStatus(nodeIndex, nodes, save.completedStages), node.id).toBe('completed');
      expect(completedStageCount(save.completedStages, nodes)).toBe(index + 1);
      const next = nodes[nodeIndex + 1];
      if (next && next.kind !== 'ending') {
        expect(nodeStatus(nodeIndex + 1, nodes, save.completedStages), next.id).toBe('available');
      }
    });
    expect(nodeStatus(nodes.length - 1, nodes, save.completedStages)).toBe('available');
    expect(defaultFocusIndex(nodes, save.completedStages)).toBe(nodes.length - 1);
    const finished = completeStage(save, 'ending');
    expect(nodeStatus(nodes.length - 1, nodes, finished.completedStages)).toBe('completed');
    expect(completedStageCount(finished.completedStages, nodes)).toBe(15);
  });

  it('computes city status and default acts as the campaign advances', () => {
    const completed: string[] = [];
    expect(cityStatus(cityById('bourg'), completed)).toBe('available');
    expect(cityStatus(cityById('lyon'), completed)).toBe('available');
    expect(cityStatus(cityById('paris'), completed)).toBe('locked');
    expect(cityStatus(cityById('nantes'), completed)).toBe('locked');
    expect(cityStatus(cityById('chateaubriant'), completed)).toBe('locked');
    expect(cityIsUnlocked(cityById('lyon'), completed)).toBe(true);
    expect(cityIsUnlocked(cityById('paris'), completed)).toBe(false);
    expect(defaultActIndex(cityById('lyon'), completed)).toBe(0);
    expect(defaultActIndex(cityById('paris'), completed)).toBe(0);
    expect(actStatus(cityById('lyon'), 0, completed)).toBe('available');
    expect(actStatus(cityById('lyon'), 1, completed)).toBe('locked');

    completed.push('highway');
    expect(cityStatus(cityById('lyon'), completed)).toBe('in_progress');
    expect(defaultActIndex(cityById('lyon'), completed)).toBe(1);

    completed.push('airport');
    expect(cityStatus(cityById('lyon'), completed)).toBe('in_progress');
    expect(defaultActIndex(cityById('lyon'), completed)).toBe(2);
    expect(cityStatus(cityById('paris'), completed)).toBe('locked');
    completed.push('launchpad');
    expect(cityStatus(cityById('lyon'), completed)).toBe('in_progress');
    expect(defaultActIndex(cityById('lyon'), completed)).toBe(3);
    expect(cityStatus(cityById('paris'), completed)).toBe('locked');
    completed.push('rocket');
    expect(cityStatus(cityById('lyon'), completed)).toBe('completed');
    expect(cityStatus(cityById('paris'), completed)).toBe('available');

    completed.push('bank', 'datacenter');
    expect(cityStatus(cityById('paris'), completed)).toBe('in_progress');
    completed.push('gare');
    expect(cityStatus(cityById('paris'), completed)).toBe('in_progress');
    expect(defaultActIndex(cityById('paris'), completed)).toBe(3);
    completed.push('train');
    expect(cityStatus(cityById('paris'), completed)).toBe('completed');

    completed.push('campus', 'amphi', 'chu', 'bloc', 'city', 'castel', 'wc');
    expect(cityStatus(cityById('nantes'), completed)).toBe('completed');
    expect(cityStatus(cityById('chateaubriant'), completed)).toBe('completed');
    expect(cityStatus(cityById('bourg'), completed)).toBe('available');
    expect(defaultActIndex(cityById('bourg'), completed)).toBe(1);
    expect(actStatus(cityById('bourg'), 1, completed)).toBe('available');

    completed.push('ending');
    expect(cityStatus(cityById('bourg'), completed)).toBe('completed');
  });

  it('colors the overview route according to the destination acts', () => {
    const save = createDefaultSave();
    expect(routeSegmentState('lyon', save.completedStages)).toEqual({ done: false, open: true });
    expect(routeSegmentState('paris', save.completedStages)).toEqual({ done: false, open: false });
    expect(routeSegmentState('bourg', save.completedStages)).toEqual({ done: false, open: false });

    let done = completeStage(save, 'highway');
    expect(routeSegmentState('lyon', done.completedStages)).toEqual({ done: false, open: true });
    done = completeStage(done, 'airport');
    expect(routeSegmentState('lyon', done.completedStages)).toEqual({ done: false, open: true });
    expect(routeSegmentState('paris', done.completedStages)).toEqual({ done: false, open: false });
    done = completeStage(done, 'launchpad');
    expect(routeSegmentState('lyon', done.completedStages)).toEqual({ done: false, open: true });
    expect(routeSegmentState('paris', done.completedStages)).toEqual({ done: false, open: false });
    done = completeStage(done, 'rocket');
    expect(routeSegmentState('lyon', done.completedStages)).toEqual({ done: true, open: true });
    expect(routeSegmentState('paris', done.completedStages)).toEqual({ done: false, open: true });

    for (const id of ['bank', 'datacenter', 'gare', 'train', 'campus', 'amphi', 'chu', 'bloc', 'city', 'castel', 'wc']) {
      done = completeStage(done, id);
    }
    expect(routeSegmentState('bourg', done.completedStages)).toEqual({ done: false, open: true });
    done = completeStage(done, 'ending');
    expect(routeSegmentState('bourg', done.completedStages)).toEqual({ done: true, open: true });
  });

  it('keeps later stages locked if progression skips ahead', () => {
    const save = createDefaultSave();
    expect(nodeStatus(2, nodes, save.completedStages)).toBe('locked');
    expect(isNodeUnlocked(3, nodes, save.completedStages)).toBe(false);
    const finished = completeStage(completeStage(save, 'highway'), 'airport');
    expect(nodeStatus(2, nodes, finished.completedStages)).toBe('completed');
    expect(nodeStatus(3, nodes, finished.completedStages)).toBe('available');
    expect(nodeStatus(4, nodes, finished.completedStages)).toBe('locked');
    expect(indexOfStage(nodes, 'gare')).toBe(7);
    expect(indexOfStage(nodes, 'train')).toBe(8);
    expect(indexOfStage(nodes, 'nope')).toBe(-1);
  });

  it('keeps map world dimensions consistent', () => {
    expect(MAP_WORLD).toEqual({ width: 384, height: 216 });
    expect(fr.worldmap.cities.bourg.name).toBe('Bourg-en-Bresse');
    expect(fr.worldmap.cities.lyon.name).toBe('Lyon');
    expect(fr.worldmap.cities.paris.name).toBe('Paris');
    expect(fr.worldmap.cities.nantes.name).toBe('Nantes');
    expect(fr.worldmap.cities.chateaubriant.name).toBe('Châteaubriant');
  });

  it('formats scoreboard times and copy counts', () => {
    expect(formatStageTime(undefined)).toBe('--:--');
    expect(formatStageTime(-1)).toBe('--:--');
    expect(formatStageTime(0)).toBe('00:00');
    expect(formatStageTime(65432)).toBe('01:05');
    expect(formatStageTime(600000)).toBe('10:00');
    expect(formatStageCopies(undefined)).toBe('--');
    expect(formatStageCopies(0)).toBe('0');
    expect(formatStageCopies(12)).toBe('12');
    expect(formatStageScore(undefined)).toBe('--');
    expect(formatStageScore(0)).toBe('0');
    expect(formatStageScore(1250)).toBe('1250');
    expect(fr.worldmap.bestTimeLabel).toBe('Meilleur temps');
    expect(fr.worldmap.bestCopiesLabel).toBe('Nb de copies');
    expect(fr.worldmap.bestScoreLabel).toBe('Meilleur score');
  });
});
