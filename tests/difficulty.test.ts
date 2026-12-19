import { describe, expect, it } from 'vitest';
import {
  DIFFICULTIES,
  applyDamage,
  applyGrowPickup,
  applyNotePickup,
  carriedStartLives,
  collectibleThreshold,
  createLoadout,
  difficultyStartLives,
  isHardRewardDowngraded,
  powerFromLoadout,
  sanitizeDifficulty,
} from '../src/systems/difficulty';
import { parseSave } from '../src/systems/SaveSystem';

describe('difficulty rules', () => {
  it('supports easy, standard and hard with standard default', () => {
    expect(DIFFICULTIES).toEqual(['easy', 'standard', 'hard']);
    expect(sanitizeDifficulty('easy')).toBe('easy');
    expect(sanitizeDifficulty('hard')).toBe('hard');
    expect(sanitizeDifficulty('nope')).toBe('standard');
    expect(sanitizeDifficulty(undefined)).toBe('standard');
    expect(parseSave(JSON.stringify({ settings: { difficulty: 'hard' } })).settings.difficulty).toBe('hard');
    expect(parseSave(JSON.stringify({ settings: { difficulty: '???' } })).settings.difficulty).toBe('standard');
  });

  it('gives hard mode fewer lives and a higher collectible bonus threshold', () => {
    expect(difficultyStartLives('easy')).toBe(3);
    expect(difficultyStartLives('standard')).toBe(3);
    expect(difficultyStartLives('hard')).toBe(2);
    expect(collectibleThreshold('easy')).toBe(50);
    expect(collectibleThreshold('standard')).toBe(50);
    expect(collectibleThreshold('hard')).toBe(100);
  });

  it('carries lives between levels while keeping the difficulty minimum', () => {
    expect(carriedStartLives('easy', 0)).toBe(3);
    expect(carriedStartLives('easy', 2)).toBe(3);
    expect(carriedStartLives('easy', 5)).toBe(5);
    expect(carriedStartLives('standard', 1)).toBe(3);
    expect(carriedStartLives('standard', 4)).toBe(4);
    expect(carriedStartLives('hard', 0)).toBe(2);
    expect(carriedStartLives('hard', 1)).toBe(2);
    expect(carriedStartLives('hard', 2)).toBe(2);
    expect(carriedStartLives('hard', 4)).toBe(4);
    expect(carriedStartLives('standard', 150)).toBe(99);
    expect(carriedStartLives('standard', undefined)).toBe(3);
    expect(carriedStartLives('hard', null)).toBe(2);
  });

  it('standard keeps the classic single-state bonuses', () => {
    let loadout = createLoadout();
    let res = applyGrowPickup('standard', 'normal', loadout);
    expect(res.power).toBe('super');
    expect(res.loadout).toEqual({ grow: 0, note: 0 });
    const again = applyGrowPickup('standard', res.power, res.loadout);
    expect(again.power).toBe('super');
    const note = applyNotePickup('standard', again.power, again.loadout);
    expect(note.power).toBe('notes');
    expect(applyDamage('standard', 'notes', loadout)).toMatchObject({ power: 'super', lostLife: false });
    expect(applyDamage('standard', 'super', loadout)).toMatchObject({ power: 'normal', lostLife: false });
    expect(applyDamage('standard', 'normal', loadout)).toMatchObject({ power: 'normal', lostLife: true });
  });

  it('easy mode stacks Grow layers as extra hit shields', () => {
    let loadout = createLoadout();
    let power = 'normal' as const;
    // Grow x2 keeps a single visual state, but stores two layers.
    for (let i = 0; i < 2; i++) {
      const r = applyGrowPickup('easy', power, loadout);
      power = r.power as typeof power;
      loadout = r.loadout;
    }
    expect(loadout).toEqual({ grow: 2, note: 0 });
    expect(power).toBe('super');
    expect(powerFromLoadout(loadout)).toBe('super');
    // First hit -> Grow x1 (still grown), second hit -> small, third -> life lost.
    let d = applyDamage('easy', power, loadout);
    expect(d).toMatchObject({ power: 'super', lostLife: false });
    loadout = d.loadout;
    expect(loadout).toEqual({ grow: 1, note: 0 });
    d = applyDamage('easy', d.power, loadout);
    expect(d).toMatchObject({ power: 'normal', lostLife: false });
    loadout = d.loadout;
    expect(loadout).toEqual({ grow: 0, note: 0 });
    d = applyDamage('easy', d.power, loadout);
    expect(d).toMatchObject({ power: 'normal', lostLife: true });
  });

  it('easy mode stacks Note layers like grow, keeping the classic notes→super base', () => {
    let loadout = createLoadout();
    let power = 'normal' as const;
    // First Note from tiny: notes + baseline grow layer underneath.
    let r = applyNotePickup('easy', power, loadout);
    power = r.power as typeof power;
    loadout = r.loadout;
    expect(power).toBe('notes');
    expect(loadout).toEqual({ grow: 1, note: 1 });
    // Note x2
    r = applyNotePickup('easy', power, loadout);
    power = r.power as typeof power;
    loadout = r.loadout;
    expect(loadout).toEqual({ grow: 1, note: 2 });
    expect(power).toBe('notes');
    // Hit1: Note x1 (still notes); Hit2: base super; Hit3: normal; Hit4: life lost.
    let d = applyDamage('easy', power, loadout);
    expect(d).toMatchObject({ power: 'notes', lostLife: false });
    expect(d.loadout).toEqual({ grow: 1, note: 1 });
    d = applyDamage('easy', d.power, d.loadout);
    expect(d).toMatchObject({ power: 'super', lostLife: false });
    expect(d.loadout).toEqual({ grow: 1, note: 0 });
    d = applyDamage('easy', d.power, d.loadout);
    expect(d).toMatchObject({ power: 'normal', lostLife: false });
    d = applyDamage('easy', d.power, d.loadout);
    expect(d).toMatchObject({ power: 'normal', lostLife: true });
  });

  it('easy mode grow pickups under Notes add grow shields without removing Notes', () => {
    let loadout = createLoadout();
    let r = applyNotePickup('easy', 'normal', loadout);
    let power = r.power;
    loadout = r.loadout;
    r = applyGrowPickup('easy', power, loadout);
    power = r.power;
    loadout = r.loadout;
    expect(power).toBe('notes');
    expect(loadout).toEqual({ grow: 2, note: 1 });
    // Hit removes the Note first (to super with Grow x2), then two grow layers.
    let d = applyDamage('easy', power, loadout);
    expect(d.power).toBe('super');
    expect(d.loadout).toEqual({ grow: 2, note: 0 });
    d = applyDamage('easy', d.power, d.loadout);
    expect(d.power).toBe('super');
    expect(d.loadout).toEqual({ grow: 1, note: 0 });
    d = applyDamage('easy', d.power, d.loadout);
    expect(d.power).toBe('normal');
  });

  it('downgrades a deterministic half of reward blocks on hard mode', () => {
    let downgraded = 0;
    let kept = 0;
    for (let col = 0; col < 20; col++) {
      for (let row = 3; row < 9; row++) {
        if (isHardRewardDowngraded(col, row)) downgraded += 1;
        else kept += 1;
      }
    }
    expect(downgraded).toBe(kept);
    expect(downgraded).toBeGreaterThan(0);
  });
});
