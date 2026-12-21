import { describe, expect, it } from 'vitest';
import { findAnim } from '../src/art/animations';
import { mapHeight, mapWidth } from '../src/art/pixelMap';
import { CHARACTERS } from '../src/art/sprites';
import { loadSprite } from './helpers/raster';
import { VIEW_W } from '../src/config/constants';
import { moveMenuSelection } from '../src/ui/menuModel';
import {
  buildCreditsCast,
  buildTitleLineup,
  estimateNameWidth,
} from '../src/ui/titleLayout';

describe('title lineup', () => {
  const slots = buildTitleLineup(VIEW_W);

  it('shows the ground cast exactly once and keeps Gri off the lawn', () => {
    expect(slots).toHaveLength(10);
    expect(slots.some((slot) => slot.id === 'gri')).toBe(false);
    expect(new Set(slots.map((slot) => slot.id)).size).toBe(slots.length);
    for (const character of CHARACTERS) {
      if (character.id === 'gri' || character.id === 'alien') continue;
      expect(slots.some((slot) => slot.id === character.id), character.id).toBe(true);
    }
  });

  it('matches each character declared size and short name', () => {
    for (const slot of slots) {
      const character = CHARACTERS.find((c) => c.id === slot.id);
      expect([slot.width, slot.height], slot.id).toEqual([...character!.size]);
      expect(slot.name, slot.id).toBe(character!.shortName);
      expect(slot.name.length).toBeGreaterThan(0);
    }
    expect(new Set(slots.map((slot) => slot.name)).size).toBe(slots.length);
  });

  it('lays characters out left-to-right without overlap and inside the screen', () => {
    const sorted = [...slots].sort((a, b) => a.x - b.x);
    expect(sorted).toEqual(slots);
    let previousRight = 0;
    for (const slot of slots) {
      const left = slot.x - slot.width / 2;
      const right = slot.x + slot.width / 2;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(VIEW_W);
      expect(left).toBeGreaterThanOrEqual(previousRight);
      previousRight = right;
    }
  });

  it('spaces characters so the name labels fit without colliding', () => {
    for (let i = 0; i < slots.length - 1; i++) {
      const a = slots[i];
      const b = slots[i + 1];
      const required = (estimateNameWidth(a.name) + estimateNameWidth(b.name)) / 2 + 1;
      expect(b.x - a.x, `${a.name} -> ${b.name}`).toBeGreaterThanOrEqual(required);
    }
    for (const slot of slots) {
      const half = estimateNameWidth(slot.name) / 2;
      expect(slot.x - half).toBeGreaterThanOrEqual(0);
      expect(slot.x + half).toBeLessThanOrEqual(VIEW_W);
    }
  });

  it('puts Beuz and Camille first in the credits, then allies, Gri (special), then villains', () => {
    const cast = buildCreditsCast();
    expect(cast.map((entry) => entry.id)).toEqual([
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
    ]);
    expect(cast).toHaveLength(11);
    expect(cast.some((entry) => entry.id === 'alien')).toBe(false);
    expect(cast.find((entry) => entry.id === 'gri')?.group).toBe('semi');
    expect(cast.find((entry) => entry.id === 'beuz')?.group).toBe('hero');
    expect(cast.find((entry) => entry.id === 'yannick')?.group).toBe('villain');
  });

  it('groups allies, heroes and villains around the centre (Gri flies separately)', () => {
    const groups = slots.map((slot) => slot.group);
    const firstHero = groups.indexOf('hero');
    const firstVillain = groups.indexOf('villain');
    expect(groups.slice(0, firstHero).every((g) => g === 'ally')).toBe(true);
    expect(groups.slice(firstHero, firstVillain).every((g) => g === 'hero')).toBe(true);
    expect(groups.slice(firstVillain).every((g) => g === 'villain')).toBe(true);
    const heroIndex = slots.findIndex((slot) => slot.id === 'beuz');
    expect(slots[heroIndex + 1].id).toBe('camille');
    const heroes = slots.filter((slot) => slot.group === 'hero').map((slot) => slot.id);
    expect(heroes).toEqual(['beuz', 'camille']);
    expect(slots[heroIndex + 2].id).toBe('alex');
    expect(slots.slice(heroIndex + 2).every((slot) => slot.group === 'villain')).toBe(true);
    expect(slots.slice(heroIndex + 2).map((slot) => slot.id)).toEqual([
      'alex',
      'ana',
      'yannick',
      'blondasse',
    ]);
    expect(slots[slots.length - 1].id).toBe('blondasse');
  });
});

describe('flying Gri menu sprite', () => {
  it('has a dedicated horizontal flying sprite with a 2-frame flutter', () => {
    const frameA = loadSprite('gri-fly-0');
    const frameB = loadSprite('gri-fly-1');
    expect(mapWidth(frameA)).toBe(60);
    expect(mapHeight(frameA)).toBe(32);
    expect(frameB).not.toEqual(frameA);
    const anim = findAnim('gri-fly');
    expect(anim?.frames).toEqual(['gri-fly-0', 'gri-fly-1']);
    expect(anim?.repeat).toBe(-1);
  });
});

describe('menu navigation', () => {
  const items = [{ enabled: true }, { enabled: false }, { enabled: true }];

  it('moves and wraps in both directions', () => {
    expect(moveMenuSelection(items, 0, 1)).toBe(2);
    expect(moveMenuSelection(items, 2, 1)).toBe(0);
    expect(moveMenuSelection(items, 0, -1)).toBe(2);
    expect(moveMenuSelection(items, 2, -1)).toBe(0);
  });

  it('skips disabled entries', () => {
    const withDisabledMiddle = [
      { enabled: true },
      { enabled: false },
      { enabled: false },
      { enabled: true },
    ];
    expect(moveMenuSelection(withDisabledMiddle, 0, 1)).toBe(3);
    expect(moveMenuSelection(withDisabledMiddle, 3, -1)).toBe(0);
  });

  it('stays put when nothing is selectable', () => {
    expect(moveMenuSelection([{ enabled: false }, { enabled: false }], 0, 1)).toBe(0);
    expect(moveMenuSelection([], 0, 1)).toBe(0);
  });

  it('handles a single enabled entry', () => {
    const single = [{ enabled: false }, { enabled: true }, { enabled: false }];
    expect(moveMenuSelection(single, 1, 1)).toBe(1);
    expect(moveMenuSelection(single, 1, -1)).toBe(1);
  });
});
