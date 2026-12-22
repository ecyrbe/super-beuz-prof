import { describe, expect, it } from 'vitest';
import { hasSprite, loadSprite } from './helpers/raster';
import { getLevel, STAGE_CONFIGS } from '../src/levels/stages';
import { validateLevel } from '../src/levels/validate';
import { BOSS_DEFS, BOSS_IDS, bossPhaseForHp } from '../src/systems/bossRules';
import { CAMPAIGN_NODES } from '../src/worldmap/campaign';

const EXPECTED_BOSS_BY_ACT: Readonly<Record<string, string>> = {
  airport: 'ana',
  rocket: 'alien',
  train: 'gri',
  bloc: 'alex',
  city: 'yannick',
  wc: 'blondasse',
};

describe('boss rules', () => {
  it('defines six distinct bosses and powers', () => {
    expect([...BOSS_IDS].sort()).toEqual(['alex', 'alien', 'ana', 'blondasse', 'gri', 'yannick']);
    const powers = new Set<string>();
    for (const id of BOSS_IDS) {
      const def = BOSS_DEFS[id];
      expect(def.id).toBe(id);
      expect(def.characterId).toBe(id);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.power.length).toBeGreaterThan(0);
      powers.add(def.power);
      expect(def.maxHp).toBeGreaterThanOrEqual(3);
      expect(def.phases).toBeGreaterThanOrEqual(1);
      expect(def.scale).toBeGreaterThan(1);
    }
    expect(powers.size).toBe(6);
    expect(BOSS_DEFS.ana.maxHp).toBe(3);
    expect(BOSS_DEFS.alex.maxHp).toBe(3);
    expect(BOSS_DEFS.yannick.maxHp).toBe(3);
    expect(BOSS_DEFS.alien.maxHp).toBe(3);
    expect(BOSS_DEFS.alien.phases).toBe(1);
    expect(BOSS_DEFS.gri.maxHp).toBe(4);
    expect(BOSS_DEFS.gri.phases).toBe(1);
    expect(BOSS_DEFS.gri.power).toContain('PV');
    expect(BOSS_DEFS.blondasse.maxHp).toBe(6);
    expect(BOSS_DEFS.blondasse.phases).toBe(3);
  });

  it('maps each boss to the right campaign act', () => {
    const bossActs = CAMPAIGN_NODES.filter((node) => node.kind === 'boss');
    expect(bossActs.map((node) => [node.id, node.boss])).toEqual([
      ['airport', 'ana'],
      ['rocket', 'alien'],
      ['train', 'gri'],
      ['bloc', 'alex'],
      ['city', 'yannick'],
      ['wc', 'blondasse'],
    ]);
    for (const node of CAMPAIGN_NODES) {
      if (node.kind !== 'stage' && node.kind !== 'boss') continue;
      const level = getLevel(node.id);
      expect(level).toBeDefined();
      if (!level) continue;
      expect(level.boss).toBe(EXPECTED_BOSS_BY_ACT[node.id]);
      if (node.kind === 'boss') expect(level.boss).toBe(node.boss);
    }
    expect(STAGE_CONFIGS.filter((cfg) => cfg.boss).map((cfg) => cfg.boss)).toEqual([
      'ana',
      'alien',
      'gri',
      'alex',
      'yannick',
      'blondasse',
    ]);
  });

  it('computes La Blondasse phases from remaining HP', () => {
    expect(bossPhaseForHp('blondasse', 6)).toBe(1);
    expect(bossPhaseForHp('blondasse', 5)).toBe(1);
    expect(bossPhaseForHp('blondasse', 4)).toBe(2);
    expect(bossPhaseForHp('blondasse', 3)).toBe(2);
    expect(bossPhaseForHp('blondasse', 2)).toBe(3);
    expect(bossPhaseForHp('blondasse', 1)).toBe(3);
    for (const id of ['ana', 'alex', 'yannick', 'alien', 'gri'] as const) {
      for (let hp = 1; hp <= 3; hp++) expect(bossPhaseForHp(id, hp)).toBe(1);
    }
  });

  it('gives every boss act a clean, flat 16-column arena', () => {
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      if (!level || !cfg.boss) continue;
      expect(validateLevel(level)).toEqual([]);
      const arenaStart = level.width - 16;
      for (let c = arenaStart - 2; c < level.width; c++) {
        let ground = -1;
        for (let r = 0; r < level.height; r++) {
          if (level.rows[r][c] === '#') {
            ground = r;
            break;
          }
        }
        expect(ground, `${cfg.id} col ${c}`).toBe(12);
        for (let r = 0; r < 12; r++) {
          expect('=?#CNSRBw12X^eotp'.includes(level.rows[r][c]), `${cfg.id} (${c},${r})`).toBe(false);
        }
      }
      const goalCol = level.width - 5;
      expect(level.rows[11][goalCol]).toBe('G');
    }
  });

  it('ships boss projectile and shield sprites', () => {
    for (const key of [
      'boss-exception',
      'boss-postit',
      'boss-mail',
      'boss-packet',
      'boss-deadline',
      'boss-gantt',
    ]) {
      expect(hasSprite(key), key).toBe(true);
      const map = loadSprite(key);
      expect(map[0].length).toBeGreaterThan(4);
      expect(map.length).toBeGreaterThan(4);
    }
  });
});
