import { describe, expect, it } from 'vitest';
import {
  ALL_ANIMS,
  BEUZ_ANIMS,
  NPC_IDLE_ANIMS,
  NPC_SIDE_IDLE_ANIMS,
  NPC_WALK_ANIMS,
  findAnim,
  idleAnimKey,
} from '../src/art/animations';
import { BACKDROP_THEMES } from '../src/art/backdrops';
import { hasSprite } from './helpers/raster';
import { TILE } from '../src/config/constants';
import { TEST_ROOM } from '../src/levels/testRoom';

describe('animations', () => {
  it('every animation frame references an existing sprite', () => {
    for (const anim of ALL_ANIMS) {
      expect(anim.frames.length).toBeGreaterThan(0);
      for (const frame of anim.frames) {
        expect(hasSprite(frame), `${anim.key} -> ${frame}`).toBe(true);
      }
    }
  });

  it('exposes face idle + profile movement animations for Beuz', () => {
    expect(BEUZ_ANIMS.map((a) => a.key)).toEqual([
      'beuz-idle',
      'beuz-walk',
      'beuz-run',
      'beuz-jump',
      'beuz-fall',
      'beuz-crouch',
      'beuz-crouch-side',
    ]);
    expect(findAnim('beuz-idle')?.frames).toEqual(['beuz-idle-0', 'beuz-idle-1']);
    for (const key of ['beuz-walk', 'beuz-run', 'beuz-jump', 'beuz-fall']) {
      for (const frame of findAnim(key)?.frames ?? []) {
        expect(frame.startsWith('beuz-side-'), `${key} -> ${frame}`).toBe(true);
      }
    }
  });

  it('every character has a face idle animation that loops over two frames', () => {
    const ids = [
      'beuz',
      'math',
      'camille',
      'jojo',
      'fredo',
      'pierre',
      'gri',
      'alex',
      'ana',
      'blondasse',
      'yannick',
      'alien',
    ];
    for (const id of ids) {
      const anim = findAnim(idleAnimKey(id));
      expect(anim, id).toBeDefined();
      expect(anim?.frames).toEqual([`${id}-idle-0`, `${id}-idle-1`]);
      expect(anim?.repeat).toBe(-1);
    }
    expect(NPC_IDLE_ANIMS).toHaveLength(11);
  });

  it('every NPC has a profile idle and a 4-frame profile walk animation', () => {
    const ids = ['math', 'camille', 'jojo', 'fredo', 'pierre', 'gri', 'alex', 'ana', 'blondasse', 'yannick', 'alien'];
    for (const id of ids) {
      const sideIdle = findAnim(`${id}-side-idle`);
      expect(sideIdle, `${id}-side-idle`).toBeDefined();
      expect(sideIdle?.frames).toEqual([`${id}-side-idle-0`, `${id}-side-idle-1`]);
      const walk = findAnim(`${id}-walk`);
      expect(walk, `${id}-walk`).toBeDefined();
      expect(walk?.frames).toEqual([
        `${id}-side-walk-0`,
        `${id}-side-walk-1`,
        `${id}-side-walk-2`,
        `${id}-side-walk-3`,
      ]);
      expect(walk?.repeat).toBe(-1);
    }
    expect(NPC_SIDE_IDLE_ANIMS).toHaveLength(11);
    expect(NPC_WALK_ANIMS).toHaveLength(11);
  });

  it('animation keys are unique', () => {
    const keys = ALL_ANIMS.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('backdrop themes', () => {
  it('defines outdoor and interior environment themes', () => {
    expect(BACKDROP_THEMES.map((t) => t.id)).toEqual([
      'campus',
      'city',
      'hospital',
      'bank',
      'tower',
      'highway',
      'airport',
      'launchpad',
      'gare',
      'castel',
      'amphi',
      'bloc',
      'datacenter',
      'trone',
      'wc',
      'rocket',
      'train',
    ]);
  });

  it('includes the matching interior for each world and the journey backdrops', () => {
    const labels = BACKDROP_THEMES.map((t) => t.label).join(' | ');
    expect(labels).toContain('Amphi');
    expect(labels).toContain('Bloc opératoire');
    expect(labels).toContain('Centre de données');
    expect(labels).toContain('Salle du trône');
    expect(labels).toContain('CHU de Nantes');
    expect(labels).toContain('Autoroute');
    expect(labels).toContain('Aéroport');
    expect(labels).toContain('Pas de tir');
    expect(labels).toContain('Gare');
    expect(labels).toContain('Château de Châteaubriant');
    expect(labels).toContain('Fusée');
    expect(labels).toContain('TGV');
    expect(labels).toContain('WC');
    expect(labels).toContain('le trône');
  });
});

describe('test room level grid', () => {
  const rows = TEST_ROOM.rows;

  it('is a rectangular grid of 60x9 tiles', () => {
    expect(rows).toHaveLength(9);
    for (const row of rows) expect(row).toHaveLength(60);
  });

  it('has a solid spawn floor and uses only known tile chars', () => {
    expect(rows[TEST_ROOM.spawnGroundRow][TEST_ROOM.spawnCol]).toBe('#');
    expect(rows[TEST_ROOM.spawnGroundRow - 1][TEST_ROOM.spawnCol]).toBe('.');
    for (const row of rows) {
      expect(row).toMatch(/^[.#=]+$/);
    }
  });

  it('has solid ground, one-way platforms and a pit', () => {
    const all = rows.join('');
    expect(all).toContain('=');
    expect(rows[8]).toContain('.');
    expect(rows[0]).not.toContain('#');
  });

  it('uses the campus backdrop', () => {
    expect(TEST_ROOM.backdrop).toBe('campus');
  });

  it('world dimensions fit the 24px tile size', () => {
    expect(rows[0].length * TILE).toBe(1440);
    expect(rows.length * TILE).toBe(216);
  });
});
