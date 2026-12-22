import { describe, expect, it } from 'vitest';
import { findAnim } from '../src/art/animations';
import { CHARACTERS } from '../src/art/sprites';
import {
  PLAYABLE_CHARACTER_IDS,
  bossStageForCharacter,
  isCharacterUnlocked,
  isGameFinished,
  sanitizePlayableCharacter,
  unlockedCharacterIds,
  type PlayableCharacterId,
} from '../src/systems/roster';
import {
  createDefaultSave,
  parseSave,
  setSelectedCharacter,
  startNewGame,
  toggleCheatUnlockAll,
} from '../src/systems/SaveSystem';
import { CAMPAIGN_NODES, isPlayableNode } from '../src/worldmap/campaign';
import { hasSprite } from './helpers/raster';

describe('trophy room roster', () => {
  it('contains exactly the twelve story characters, Beuz first', () => {
    expect(PLAYABLE_CHARACTER_IDS[0]).toBe('beuz');
    expect([...PLAYABLE_CHARACTER_IDS].sort()).toEqual(CHARACTERS.map((c) => c.id).sort());
    expect(PLAYABLE_CHARACTER_IDS).toHaveLength(12);
    expect(bossStageForCharacter('ana')).toBe('airport');
    expect(bossStageForCharacter('alex')).toBe('bloc');
    expect(bossStageForCharacter('yannick')).toBe('city');
    expect(bossStageForCharacter('blondasse')).toBe('wc');
    expect(bossStageForCharacter('alien')).toBe('rocket');
    expect(bossStageForCharacter('gri')).toBe('train');
    expect(bossStageForCharacter('beuz')).toBeNull();
    expect(bossStageForCharacter('camille')).toBeNull();
  });

  it('starts with only Beuz unlocked, then unlocks each boss by beating that boss act', () => {
    expect(unlockedCharacterIds([])).toEqual(['beuz']);
    expect(isCharacterUnlocked('beuz', [])).toBe(true);
    for (const id of ['camille', 'pierre', 'fredo', 'math', 'jojo', 'gri', 'ana', 'alex', 'yannick', 'blondasse', 'alien'] as const) {
      expect(isCharacterUnlocked(id, []), id).toBe(false);
    }
    expect(unlockedCharacterIds(['airport'])).toEqual(['beuz', 'ana']);
    expect(unlockedCharacterIds(['airport', 'bloc'])).toEqual(['beuz', 'alex', 'ana']);
    expect(unlockedCharacterIds(['city'])).toEqual(['beuz', 'yannick']);
    expect(unlockedCharacterIds(['wc'])).toEqual(['beuz', 'blondasse']);
    expect(unlockedCharacterIds(['rocket'])).toEqual(['beuz', 'alien']);
    expect(unlockedCharacterIds(['train'])).toEqual(['beuz', 'gri']);
    expect(isCharacterUnlocked('camille', ['airport', 'rocket', 'bloc', 'city', 'wc'])).toBe(false);
  });

  it('unlocks every character when the game is finished', () => {
    expect(isGameFinished([])).toBe(false);
    expect(isGameFinished(['ending'])).toBe(true);
    const allStages = CAMPAIGN_NODES.filter(isPlayableNode).map((node) => node.id);
    expect(isGameFinished(allStages)).toBe(true);
    expect(unlockedCharacterIds(['ending'])).toEqual([...PLAYABLE_CHARACTER_IDS]);
    expect(unlockedCharacterIds(allStages)).toEqual([...PLAYABLE_CHARACTER_IDS]);
  });

  it('only equips unlocked characters and resets the hero on New Game', () => {
    const base = createDefaultSave();
    expect(base.selectedCharacter).toBe('beuz');
    expect(setSelectedCharacter(base, 'ana')).toBe(base);
    const afterAirport = { ...base, completedStages: ['airport'] };
    const asAna = setSelectedCharacter(afterAirport, 'ana');
    expect(asAna.selectedCharacter).toBe('ana');
    expect(asAna.completedStages).toEqual(['airport']);
    expect(setSelectedCharacter(asAna, 'beuz').selectedCharacter).toBe('beuz');
    expect(setSelectedCharacter(asAna, 'camille')).toBe(asAna);
    const fresh = startNewGame(asAna);
    expect(fresh.selectedCharacter).toBe('beuz');
    expect(fresh.completedStages).toEqual([]);
  });

  it('hidden cheat toggles unlock-all on and off without erasing earned progress', () => {
    expect(isCharacterUnlocked('ana', [], true)).toBe(true);
    expect(unlockedCharacterIds([], true)).toEqual([...PLAYABLE_CHARACTER_IDS]);
    const base = createDefaultSave();
    expect(base.cheatUnlockedAll).toBe(false);
    const cheated = toggleCheatUnlockAll(base);
    expect(cheated.cheatUnlockedAll).toBe(true);
    expect(unlockedCharacterIds(cheated.completedStages, cheated.cheatUnlockedAll)).toEqual([
      ...PLAYABLE_CHARACTER_IDS,
    ]);

    const asAna = setSelectedCharacter(cheated, 'ana');
    expect(asAna.selectedCharacter).toBe('ana');
    const reverted = toggleCheatUnlockAll(asAna);
    expect(reverted.cheatUnlockedAll).toBe(false);
    expect(reverted.completedStages).toEqual([]);
    expect(reverted.selectedCharacter).toBe('beuz');
    expect(unlockedCharacterIds(reverted.completedStages, reverted.cheatUnlockedAll)).toEqual([
      'beuz',
    ]);

    const earned = { ...base, completedStages: ['airport'] };
    const earnedCheated = toggleCheatUnlockAll(earned);
    const earnedAsAna = setSelectedCharacter(earnedCheated, 'ana');
    const earnedReverted = toggleCheatUnlockAll(earnedAsAna);
    expect(earnedReverted.cheatUnlockedAll).toBe(false);
    expect(earnedReverted.selectedCharacter).toBe('ana');
    expect(unlockedCharacterIds(earnedReverted.completedStages, earnedReverted.cheatUnlockedAll)).toEqual([
      'beuz',
      'ana',
    ]);

    const asCamille = setSelectedCharacter(earnedCheated, 'camille');
    expect(asCamille.selectedCharacter).toBe('camille');
    expect(toggleCheatUnlockAll(asCamille).selectedCharacter).toBe('beuz');

    const fresh = startNewGame(asAna);
    expect(fresh.completedStages).toEqual([]);
    expect(fresh.cheatUnlockedAll).toBe(true);
    expect(fresh.selectedCharacter).toBe('ana');
    expect(startNewGame(setSelectedCharacter(base, 'ana')).selectedCharacter).toBe('beuz');

    const parsed = parseSave(
      JSON.stringify({
        started: true,
        cheatUnlockedAll: true,
        selectedCharacter: 'blondasse',
      }),
    );
    expect(parsed.cheatUnlockedAll).toBe(true);
    expect(parsed.selectedCharacter).toBe('blondasse');
    expect(parseSave(JSON.stringify({ started: true, cheatUnlockedAll: 'yes' })).cheatUnlockedAll).toBe(
      false,
    );
    expect(
      parseSave(JSON.stringify({ started: true, cheatUnlockedAll: true, selectedCharacter: 'gri' }))
        .selectedCharacter,
    ).toBe('gri');
  });

  it('sanitizes saved selection and falls back to Beuz if the character is locked', () => {
    expect(sanitizePlayableCharacter('ana')).toBe('ana');
    expect(sanitizePlayableCharacter('inconnu')).toBe('beuz');
    expect(sanitizePlayableCharacter(42)).toBe('beuz');
    expect(
      parseSave(JSON.stringify({ started: true, completedStages: ['airport'], selectedCharacter: 'ana' }))
        .selectedCharacter,
    ).toBe('ana');
    expect(
      parseSave(JSON.stringify({ started: true, completedStages: [], selectedCharacter: 'ana' }))
        .selectedCharacter,
    ).toBe('beuz');
    expect(
      parseSave(JSON.stringify({ started: true, selectedCharacter: 'camille' })).selectedCharacter,
    ).toBe('beuz');
    expect(
      parseSave(JSON.stringify({ started: true, completedStages: ['ending'], selectedCharacter: 'gri' }))
        .selectedCharacter,
    ).toBe('gri');
  });

  it('gives every playable character idle, walk, run, jump and fall animations with sprites', () => {
    for (const id of PLAYABLE_CHARACTER_IDS as readonly PlayableCharacterId[]) {
      for (const kind of ['idle', 'walk', 'run', 'jump', 'fall'] as const) {
        const anim = findAnim(`${id}-${kind}`);
        expect(anim, `${id}-${kind}`).toBeDefined();
        if (!anim) continue;
        expect(anim.frames.length, `${id}-${kind}`).toBeGreaterThan(0);
        for (const frame of anim.frames) {
          expect(hasSprite(frame), `${id}-${kind}: ${frame}`).toBe(true);
        }
      }
    }
  });
});
