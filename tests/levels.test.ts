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

describe('génération des 15 niveaux', () => {
  it('garde les niveaux principaux sobres en collectibles et les sous-niveaux secrets riches', () => {
    const countCollectibles = (rows: readonly string[]): number =>
      rows.reduce(
        (sum, row) => sum + [...row].filter((ch) => ch === 'o' || ch === 'm').length,
        0,
      );
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id)!;
      const main = countCollectibles(level.rows);
      const hidden = level.sublevels.reduce((sum, sub) => sum + countCollectibles(sub.rows), 0);
      expect(main, cfg.id).toBeGreaterThanOrEqual(25);
      expect(main, cfg.id).toBeLessThanOrEqual(50);
      expect(hidden, cfg.id).toBeGreaterThanOrEqual(50);
      expect(hidden, cfg.id).toBeGreaterThan(main);
    }
  });

  it('expose une arène de test propre sans ennemi, tireur ni piège', () => {
    const arena = getLevel('test-arena')!;
    expect(arena).toBeDefined();
    expect(listLevelIds()).not.toContain('test-arena');
    expect(arena.rows.every((row) => /^[.#]+$/.test(row))).toBe(true);
    expect(arena.shooters).toEqual([]);
    expect(arena.sublevels).toEqual([]);
    expect(arena.rotatingPlatforms ?? []).toEqual([]);
    expect(arena.movingPlatforms ?? []).toEqual([]);
    expect(arena.elevators ?? []).toEqual([]);
    expect(arena.boss).toBeUndefined();
    expect(arena.highway).toBeUndefined();
  });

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
    expect(signature.size).toBe(15);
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

  it('répartit les actes par type de niveau et expose les mécanismes dédiés', () => {
    const expectedKinds: Record<string, string> = {
      highway: 'highway',
      airport: 'terraces',
      launchpad: 'machines',
      rocket: 'classic',
      bank: 'classic',
      datacenter: 'machines',
      gare: 'classic',
      train: 'machines',
      campus: 'terraces',
      amphi: 'classic',
      chu: 'classic',
      bloc: 'classic',
      city: 'terraces',
      castel: 'classic',
      wc: 'machines',
    };
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level, cfg.id).toBeDefined();
      if (!level) continue;
      expect(level.kind, cfg.id).toBe(expectedKinds[cfg.id]);
      expect((level.shooters ?? []).length, cfg.id).toBe(cfg.shooters ?? 0);
      expect(level.sublevels, cfg.id).toHaveLength(1);
    }
    for (const id of ['launchpad', 'datacenter']) {
      const level = getLevel(id)!;
      expect(level.movingPlatforms!.length, id).toBeGreaterThanOrEqual(1);
      expect(level.rotatingPlatforms!.length, id).toBeGreaterThanOrEqual(1);
      expect(level.elevators!.length, id).toBeGreaterThanOrEqual(1);
      expect(level.links!.length, id).toBeGreaterThanOrEqual(3);
      for (const mover of level.movingPlatforms!) {
        expect(mover.toX, id).toBeGreaterThan(mover.fromX);
      }
      expect(level.elevators![0].yBottom, id).toBeGreaterThan(level.elevators![0].yTop);
      for (const rotator of level.rotatingPlatforms!) {
        expect(rotator.radius, id).toBeGreaterThan(0);
        expect(rotator.speedDeg, id).toBeGreaterThan(0);
      }
    }
    const launchpad = getLevel('launchpad')!;
    expect(launchpad.movingPlatforms).toHaveLength(1);
    expect(launchpad.rotatingPlatforms).toHaveLength(3);
    expect(launchpad.elevators).toHaveLength(1);
    expect(launchpad.links).toHaveLength(3);
    const launchRotators = launchpad.rotatingPlatforms!;
    expect(launchRotators.map((rotator) => rotator.cx)).toEqual([1838, 1956, 2074]);
    expect(launchRotators.map((rotator) => rotator.cy)).toEqual([293, 269, 245]);
    for (const rotator of launchRotators) {
      expect(rotator.radius).toBe(14);
      expect(rotator.speedDeg).toBe(140);
    }
    const launchWorstClimb =
      launchRotators[0].cy + launchRotators[0].radius - launchRotators[0].thickness / 2 -
      (launchRotators[1].cy - launchRotators[1].radius - launchRotators[1].thickness / 2);
    expect(launchWorstClimb).toBe(52);
    const launchWorstEdgeGap =
      launchRotators[1].cx - launchRotators[0].cx + 2 * launchRotators[0].radius - launchRotators[0].length;
    expect(launchWorstEdgeGap).toBe(98);
    for (const [c, r] of [
      [76, 11],
      [77, 11],
      [79, 10],
      [81, 9],
      [83, 10],
      [85, 9],
      [86, 9],
    ]) {
      expect(launchpad.rows[r][c], `launchpad copie (${c},${r})`).toBe('o');
    }
    const datacenter = getLevel('datacenter')!;
    expect(datacenter.movingPlatforms).toHaveLength(2);
    expect(datacenter.rotatingPlatforms).toHaveLength(1);
    expect(datacenter.elevators).toHaveLength(1);
    expect(datacenter.links).toHaveLength(4);
    const dcRotator = datacenter.rotatingPlatforms![0];
    expect([dcRotator.cx, dcRotator.cy, dcRotator.radius, dcRotator.length, dcRotator.speedDeg]).toEqual([
      600, 282, 34, 5 * 24, 72,
    ]);
    expect(datacenter.movingPlatforms!.map((mover) => [mover.fromX, mover.toX])).toEqual([
      [56 * 24, 76 * 24 - 3 * 24],
      [120 * 24, 130 * 24 - 3 * 24],
    ]);
    for (const [c, r] of [
      [19, 11],
      [20, 11],
      [22, 10],
      [25, 9],
      [27, 10],
      [29, 9],
      [30, 9],
    ]) {
      expect(datacenter.rows[r][c], `datacenter copie (${c},${r})`).toBe('o');
    }
    expect(datacenter.elevators![0].yTop).toBe(6 * 24);
    expect(launchpad.elevators![0].yTop).toBe(7 * 24);
    const wc = getLevel('wc')!;
    expect(wc.kind).toBe('machines');
    expect(wc.width).toBe(270);
    expect(wc.boss).toBe('blondasse');
    expect(wc.movingPlatforms).toHaveLength(3);
    expect(wc.rotatingPlatforms).toHaveLength(3);
    expect(wc.elevators).toHaveLength(1);
    expect(wc.links).toHaveLength(5);
    expect(wc.rotatingPlatforms!.map((rotator) => [rotator.cx, rotator.cy, rotator.radius, rotator.speedDeg])).toEqual([
      [476, 293, 16, 120],
      [600, 277, 16, 120],
      [724, 261, 16, 120],
    ]);
    expect(wc.movingPlatforms!.map((mover) => [mover.fromX, mover.toX])).toEqual([
      [54 * 24, 70 * 24 - 3 * 24],
      [102 * 24, 114 * 24 - 3 * 24],
      [146 * 24, 154 * 24 - 3 * 24],
    ]);
    expect(wc.elevators![0].yTop).toBe(8 * 24);
    expect(wc.elevators![0].yBottom).toBe(12 * 24);
    for (const [c, r] of [
      [19, 11],
      [20, 11],
      [22, 10],
      [25, 9],
      [27, 10],
      [29, 9],
      [30, 9],
    ]) {
      expect(wc.rows[r][c], `wc copie (${c},${r})`).toBe('o');
    }
    const train = getLevel('train')!;
    expect(train.kind).toBe('machines');
    expect(train.width).toBe(224);
    expect(train.boss).toBe('gri');
    expect(train.movingPlatforms).toHaveLength(3);
    expect(train.rotatingPlatforms).toHaveLength(3);
    expect(train.elevators).toHaveLength(1);
    expect(train.links).toHaveLength(5);
    expect(train.rotatingPlatforms!.map((rotator) => rotator.cx)).toEqual([476, 600, 724]);
    expect(train.movingPlatforms!.map((mover) => [mover.fromX, mover.toX])).toEqual([
      [58 * 24, 72 * 24 - 3 * 24],
      [100 * 24, 114 * 24 - 3 * 24],
      [140 * 24, 154 * 24 - 3 * 24],
    ]);
    expect(datacenter.rows).not.toEqual(launchpad.rows);
    expect(train.rows).not.toEqual(wc.rows);
    expect(datacenter.movingPlatforms![0].fromX).not.toBe(launchpad.movingPlatforms![0].fromX);
    expect(
      new Set(STAGE_CONFIGS.map((cfg) => getLevel(cfg.id)!.rows.join('|'))).size,
    ).toBe(STAGE_CONFIGS.length);
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id)!;
      let col = -1;
      for (let r = 0; r < level.height && col < 0; r++) {
        const c = level.rows[r].indexOf('G');
        if (c >= 0) col = c;
      }
      expect(col, cfg.id).toBeGreaterThanOrEqual(0);
      for (let r = 0; r < level.height; r++) {
        for (let c = col + 1; c < level.width; c++) {
          expect(['o', 'm'], `${cfg.id} collectible après le drapeau (${c},${r})`).not.toContain(
            level.rows[r][c],
          );
        }
      }
      if (level.kind !== 'classic') {
        for (let r = 0; r < level.height; r++) {
          for (let c = col - 1; c < level.width; c++) {
            expect(['o', 'm'], `${cfg.id} collectible final (${c},${r})`).not.toContain(
              level.rows[r][c],
            );
          }
        }
      }
    }
    for (const cfg of STAGE_CONFIGS) {
      if (cfg.kind === 'classic') continue;
      const level = getLevel(cfg.id)!;
      const enemyCols: number[] = [];
      for (let r = 0; r < level.height; r++) {
        for (let c = 0; c < level.width; c++) {
          if ('etp'.includes(level.rows[r][c])) enemyCols.push(c);
        }
      }
      enemyCols.sort((a, b) => a - b);
      expect(enemyCols.length, cfg.id).toBeGreaterThanOrEqual(6);
      expect(enemyCols.length, cfg.id).toBeLessThanOrEqual(cfg.kind === 'highway' ? 12 : 8);
      for (let i = 1; i < enemyCols.length; i++) {
        expect(enemyCols[i] - enemyCols[i - 1], `${cfg.id} ennemis trop proches`).toBeGreaterThanOrEqual(4);
      }
    }
    const highway = getLevel('highway')!;
    expect(highway.highway, 'highway').toBeDefined();
    expect(highway.highway!.traffic.length).toBeGreaterThanOrEqual(5);
    expect(highway.highway!.driveEndX).toBeGreaterThan(highway.highway!.driveStartX);
    expect(highway.highway!.carX).toBeGreaterThan(highway.highway!.driveStartX + 24);
    expect(highway.highway!.carX).toBeLessThan(highway.highway!.driveEndX - 24);
    const roadRow = Math.round(highway.highway!.roadY / 24);
    const startCol = Math.floor(highway.highway!.driveStartX / 24);
    const endCol = Math.floor((highway.highway!.driveEndX - 1) / 24);
    for (let c = startCol; c <= endCol; c++) {
      expect(highway.rows[roadRow][c], `route ${c}`).toBe('#');
    }
    const goalCol = highway.width - 5;
    highway.rows.forEach((row, r) => {
      for (let c = goalCol; c < highway.width; c++) {
        expect(row[c], `collectible après le drapeau (${c},${r})`).not.toMatch(/[om]/);
      }
    });
    // Four roadside bonus platforms above the road with reward blocks.
    for (const content of ['C', 'N', 'S', 'R']) {
      expect(highway.rows.join('')).toContain(content);
    }
    expect([...highway.rows.join('')].filter((ch) => ch === '=').length).toBeGreaterThanOrEqual(16);
  });

  it('builds sky climbs with hidden bonus pickups only on classic levels', () => {
    const skyConfigs = STAGE_CONFIGS.filter(
      (cfg) => (cfg.kind ?? 'classic') === 'classic' && (cfg.sky ?? 0) > 0,
    );
    expect(skyConfigs.map((cfg) => cfg.id)).toEqual(['bank', 'amphi', 'chu', 'castel']);
    for (const cfg of STAGE_CONFIGS) {
      const level = getLevel(cfg.id);
      expect(level).toBeDefined();
      if (!level) continue;
      const bonus = level.rows
        .join('')
        .split('')
        .filter((ch) => ch === 's' || ch === 'r').length;
      if ((cfg.kind ?? 'classic') === 'classic') expect(bonus, cfg.id).toBe(cfg.sky ?? 0);
      else expect(bonus, cfg.id).toBe(0);
      expect(validateLevel(level), cfg.id).toEqual([]);
    }
    for (const cfg of skyConfigs) {
      const level = getLevel(cfg.id);
      if (!level) continue;
      let topPlatforms = 0;
      let bonusCells = 0;
      let row2Collectibles = 0;
      for (let c = 0; c < level.width; c++) {
        if (level.rows[4][c] === '=') {
          topPlatforms += 1;
          if (level.rows[3][c] === 's' || level.rows[3][c] === 'r') bonusCells += 1;
        }
        if (level.rows[2][c] === 'o' || level.rows[2][c] === 'm') row2Collectibles += 1;
      }
      expect(topPlatforms, cfg.id).toBeGreaterThanOrEqual((cfg.sky ?? 0) * 2);
      expect(bonusCells, cfg.id).toBe(cfg.sky ?? 0);
      expect(row2Collectibles, cfg.id).toBeGreaterThanOrEqual(cfg.sky ?? 0);
      const all = level.rows.join('');
      expect(all).toContain('s');
      if ((cfg.sky ?? 0) >= 2) expect(all).toContain('r');
    }
  });
});
