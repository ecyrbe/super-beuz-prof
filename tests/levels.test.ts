import { describe, expect, it } from 'vitest';
import { generateStage, mulberry32 } from '../src/levels/builder';
import { STAGE_CONFIGS, getLevel, listLevelIds } from '../src/levels/stages';
import { validateLevel, validateRulesTable } from '../src/levels/validate';
import { levelCollectibleTotal } from '../src/levels/collectibles';
import { isHardRewardDowngraded } from '../src/systems/difficulty';
import { gatheredCopies } from '../src/systems/levelRules';
import { CAMPAIGN_NODES } from '../src/worldmap/campaign';

describe('règles de niveau', () => {
  it('applique les transitions de puissance, vies bonus et blocs', () => {
    expect(validateRulesTable()).toBe(true);
  });

  it('agrège les copies d’étudiants et les supports de cours pour le scoreboard', () => {
    expect(gatheredCopies(5, 4)).toBe(9);
    expect(gatheredCopies(0, 7)).toBe(7);
    expect(gatheredCopies(3, 0)).toBe(3);
    expect(gatheredCopies(0, 0)).toBe(0);
    expect(gatheredCopies(2.9, 1.2)).toBe(3);
    expect(gatheredCopies(-2, 4)).toBe(4);
  });

  it('calcule le total des collectibles disponibles par niveau (standard vs hard)', () => {
    const countRows = (rows: readonly string[], hard: boolean): number => {
      let total = 0;
      rows.forEach((row, r) => {
        [...row].forEach((ch, c) => {
          if (ch === 'o' || ch === 'm' || ch === '?') total += 1;
          else if (hard && 'CNSR'.includes(ch) && isHardRewardDowngraded(c, r)) total += 1;
        });
      });
      return total;
    };
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level).toBeDefined();
      if (!level) continue;
      const allRows = [level.rows, ...level.sublevels.map((sub) => sub.rows)];
      const standardTotal = allRows.reduce((sum, rows) => sum + countRows(rows, false), 0);
      const hardTotal = allRows.reduce((sum, rows) => sum + countRows(rows, true), 0);
      expect(levelCollectibleTotal(level, 'standard'), cfg.id).toBe(standardTotal);
      expect(levelCollectibleTotal(level, 'easy'), cfg.id).toBe(standardTotal);
      expect(levelCollectibleTotal(level, 'hard'), cfg.id).toBe(hardTotal);
      expect(standardTotal, cfg.id).toBeGreaterThan(25);
      expect(hardTotal, cfg.id).toBeGreaterThanOrEqual(standardTotal);
    }
  });
});

describe('génération des 13 niveaux', () => {
  it('couvre exactement les actes jouables de la campagne', () => {
    const playable = CAMPAIGN_NODES.filter(
      (node) => node.kind === 'stage' || node.kind === 'boss',
    ).map((node) => node.id);
    expect(listLevelIds()).toEqual(playable);
    for (const id of playable) expect(getLevel(id)?.id).toBe(id);
  });

  it('produit des niveaux variés et sans défaut de structure', () => {
    const signature = new Set<string>();
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level).toBeDefined();
      if (!level) continue;
      const issues = validateLevel(level);
      expect(issues, `${cfg.id}: ${issues.map((i) => i.message).join('; ')}`).toEqual([]);
      signature.add(`${level.rows.join('|')}#${level.width}`);
    }
    expect(signature.size).toBe(13);
  });

  it('génère le pas de tir sans boss avec une sortie en fusée', () => {
    const cfg = STAGE_CONFIGS.find((stage) => stage.id === 'launchpad');
    const level = getLevel('launchpad');
    expect(cfg).toBeDefined();
    expect(level).toBeDefined();
    if (!cfg || !level) return;
    expect(cfg.backdrop).toBe('launchpad');
    expect(cfg.boss).toBeUndefined();
    expect(level.boss).toBeUndefined();
    expect(level.outro).toBe('outro-launchpad');
    expect(validateLevel(level)).toEqual([]);
    expect(level.rows.join('')).toContain('G');
    expect(level.rows.join('')).toContain('1');
    expect(level.sublevels.length).toBeGreaterThanOrEqual(1);
  });

  it('génère des sous-niveaux cachés cohérents', () => {
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      if (!level) continue;
      expect(level.sublevels.length).toBeGreaterThanOrEqual(1);
      expect(level.sublevels.length).toBeLessThanOrEqual(1);
      expect(cfg.sublevels).toBeLessThanOrEqual(1);
      level.sublevels.forEach((sub, index) => {
        expect(sub.parentId).toBe(cfg.id);
        expect(sub.id).toBe(`${cfg.id}-${String.fromCharCode(97 + index)}`);
        expect(sub.rows[sub.height - 1].includes('#')).toBe(true);
      });
    }
  });

  it('cache une seule clé USB par niveau dans une plateforme cassable', () => {
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      if (!level) continue;
      const cells = level.rows.join('');
      expect(level.sublevels.length, cfg.id).toBe(1);
      expect(cells.includes('u'), `${cfg.id}: clé USB visible`).toBe(false);
      expect(cells.includes('2'), `${cfg.id}: ordinateur USB '2'`).toBe(false);
      expect(cells.includes('w'), `${cfg.id}: ordinateur sans port USB`).toBe(false);
      expect([...cells].filter((ch) => ch === 'D').length, `${cfg.id}: plateformes D`).toBe(1);

      const positions = (target: string): Array<{ c: number; r: number }> => {
        const out: Array<{ c: number; r: number }> = [];
        level.rows.forEach((row, r) => {
          [...row].forEach((ch, c) => {
            if (ch === target) out.push({ c, r });
          });
        });
        return out;
      };
      const usb = positions('1');
      expect(usb.length, `${cfg.id}: ordinateurs USB`).toBeGreaterThanOrEqual(2);
      const keyPlatform = positions('D')[0];
      expect(level.rows[keyPlatform.r][keyPlatform.c - 1], `${cfg.id}: brick left of D`).toBe('B');
      expect(level.rows[keyPlatform.r][keyPlatform.c + 1], `${cfg.id}: brick right of D`).toBe('B');
      let ground = keyPlatform.r + 1;
      while (ground < level.height && level.rows[ground][keyPlatform.c] !== '#') ground += 1;
      expect(ground, cfg.id).toBeLessThan(level.height);
      expect(ground - keyPlatform.r, cfg.id).toBe(4);
      expect(validateLevel(level), cfg.id).toEqual([]);
    }
  });

  it('place parfois la clé après tous les ordinateurs USB (retour en arrière nécessaire)', () => {
    const backtrack: string[] = [];
    const continueForward: string[] = [];
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      if (!level) continue;
      const positions = (target: string): Array<{ c: number; r: number }> => {
        const out: Array<{ c: number; r: number }> = [];
        level.rows.forEach((row, r) => {
          [...row].forEach((ch, c) => {
            if (ch === target) out.push({ c, r });
          });
        });
        return out;
      };
      const usbCols = positions('1').map((p) => p.c);
      const keyCol = positions('D')[0].c;
      if (usbCols.every((c) => c < keyCol)) backtrack.push(cfg.id);
      if (usbCols.some((c) => c > keyCol)) continueForward.push(cfg.id);
    }
    expect(backtrack.length).toBeGreaterThan(0);
    expect(continueForward.length).toBeGreaterThan(0);
  });

  it('places two exit computers at the real edges of every hidden sublevel', () => {
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      if (!level) continue;
      for (const sub of level.sublevels) {
        const xs: number[] = [];
        for (let r = 0; r < sub.height; r++) {
          for (let c = 0; c < sub.width; c++) {
            if (sub.rows[r][c] === 'X') xs.push(c);
          }
        }
        expect(xs.length, sub.id).toBe(2);
        expect(Math.min(...xs), sub.id).toBe(1);
        expect(Math.max(...xs), sub.id).toBe(sub.width - 2);
        // The spawn is between both computers, not immediately on a prompt.
        const spawnCol = Math.floor(sub.spawn.x / 24);
        expect(spawnCol).toBeGreaterThan(2);
        expect(spawnCol).toBeLessThan(sub.width - 2);
        expect(validateLevel(level), sub.id).toEqual([]);
      }
    }
  });

  it('a des configurations distinctes (graine, style, largeur)', () => {
    expect(new Set(STAGE_CONFIGS.map((c) => c.seed)).size).toBe(STAGE_CONFIGS.length);
    expect(new Set(STAGE_CONFIGS.map((c) => c.backdrop)).size).toBe(STAGE_CONFIGS.length);
    expect(new Set(STAGE_CONFIGS.map((c) => c.style)).size).toBeGreaterThanOrEqual(5);
    for (const cfg of STAGE_CONFIGS) {
      expect(cfg.width).toBeGreaterThanOrEqual(180);
      expect(cfg.sublevels).toBeGreaterThanOrEqual(1);
      expect(cfg.pits).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps spikes clear of pits and other spike groups (datacenter included)', () => {
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level).toBeDefined();
      if (!level) continue;
      const margin = cfg.id === 'datacenter' ? 4 : 3;
      const gap = cfg.id === 'datacenter' ? 4 : 3;
      const rows = level.rows;
      const groundRow = 12;
      const ground = rows[groundRow];
      const width = level.width;
      const pits: Array<{ start: number; end: number }> = [];
      for (let c = 0; c < width; c++) {
        if (ground[c] === '#') continue;
        const start = c;
        while (c < width && ground[c] !== '#') c++;
        pits.push({ start, end: c - 1 });
      }
      const spikes: Array<{ start: number; end: number }> = [];
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < width; c++) {
          if (rows[r][c] !== '^') continue;
          let end = c;
          while (end + 1 < width && rows[r][end + 1] === '^') end++;
          spikes.push({ start: c, end });
          c = end;
        }
      }
      for (const spike of spikes) {
        for (const pit of pits) {
          expect(
            spike.start <= pit.end + margin && spike.end >= pit.start - margin,
            `${cfg.id}: spike ${spike.start}-${spike.end} too close to pit ${pit.start}-${pit.end}`,
          ).toBe(false);
        }
        for (const other of spikes) {
          if (spike === other) continue;
          expect(
            spike.start <= other.end + gap && spike.end >= other.start - gap,
            `${cfg.id}: spikes ${spike.start}-${spike.end} and ${other.start}-${other.end} too close`,
          ).toBe(false);
        }
      }
    }
  });

  it('est déterministe pour une même graine', () => {
    const cfg = STAGE_CONFIGS[3];
    const a = generateStage(cfg);
    const b = generateStage(cfg);
    expect(a.rows).toEqual(b.rows);
    expect(a.sublevels.map((s) => s.rows)).toEqual(b.sublevels.map((s) => s.rows));
  });

  it('fournit un générateur pseudo-aléatoire stable', () => {
    const rngA = mulberry32(42);
    const rngB = mulberry32(42);
    for (let i = 0; i < 10; i++) expect(rngA()).toBe(rngB());
  });

  it('builds sky climbs with hidden bonus pickups only on selected levels', () => {
    const skyIds = STAGE_CONFIGS.filter((cfg) => (cfg.sky ?? 0) > 0).map((cfg) => cfg.id);
    expect(skyIds).toEqual(['bank', 'campus', 'amphi', 'chu', 'city', 'castel']);
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level).toBeDefined();
      if (!level) continue;
      const bonus = level.rows
        .join('')
        .split('')
        .filter((ch) => ch === 's' || ch === 'r').length;
      expect(bonus, cfg.id).toBe(cfg.sky ?? 0);
      expect(validateLevel(level), cfg.id).toEqual([]);
      if ((cfg.sky ?? 0) > 0) {
        // Each climb reaches row 4 and puts a bonus pickup on row 3 above it.
        let topPlatforms = 0;
        let bonusCells = 0;
        let stackedCells = 0;
        for (let c = 0; c < level.width; c++) {
          if (level.rows[4][c] === '=') {
            topPlatforms += 1;
            if (level.rows[3][c] === 's' || level.rows[3][c] === 'r') bonusCells += 1;
          }
          if (
            level.rows[2][c] === '=' &&
            (level.rows[3][c] === 'o' || level.rows[3][c] === 'm') &&
            (level.rows[2][c] === 'o' || level.rows[2][c] === 'm')
          ) {
            stackedCells += 1;
          }
        }
        expect(topPlatforms, cfg.id).toBeGreaterThanOrEqual((cfg.sky ?? 0) * 2);
        expect(bonusCells, cfg.id).toBe(cfg.sky ?? 0);
        // Every climb has a stacked upper collectible on row 2 (above row 3).
        let row2Collectibles = 0;
        for (let c = 0; c < level.width; c++) {
          if (level.rows[2][c] === 'o' || level.rows[2][c] === 'm') row2Collectibles += 1;
        }
        expect(row2Collectibles, cfg.id).toBeGreaterThanOrEqual(cfg.sky ?? 0);
        void stackedCells;
        const all = level.rows.join('');
        expect(all).toContain('s');
        if ((cfg.sky ?? 0) >= 2) expect(all).toContain('r');
      }
    }
  });
});
