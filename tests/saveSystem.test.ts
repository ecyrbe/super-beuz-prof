import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SAVE_KEY,
  adjustVolume,
  clearCarryOver,
  completeStage,
  createDefaultSave,
  hasProgress,
  isNewStageRecord,
  isStageCompleted,
  loadSave,
  markStarted,
  parseSave,
  recordStageResult,
  sanitizeVolume,
  startNewGame,
  updateCarryOver,
  updateSettings,
  writeSave,
  type StorageLike,
} from '../src/systems/SaveSystem';

class MemoryStorage implements StorageLike {
  readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}

describe('SaveSystem', () => {
  it('starts from sensible defaults with no progress', () => {
    const save = createDefaultSave();
    expect(save.started).toBe(false);
    expect(save.settings).toEqual(DEFAULT_SETTINGS);
    expect(save.stageRecords).toEqual({});
    expect(save.carryOver).toBeNull();
    expect(hasProgress(save)).toBe(false);
    expect(createDefaultSave().settings).not.toBe(DEFAULT_SETTINGS);
  });

  it('returns defaults when the stored data is missing or corrupt', () => {
    expect(parseSave(null)).toEqual(createDefaultSave());
    expect(parseSave(undefined)).toEqual(createDefaultSave());
    expect(parseSave('{oops')).toEqual(createDefaultSave());
    expect(parseSave('42')).toEqual(createDefaultSave());
    expect(parseSave('[]')).toEqual(createDefaultSave());
    expect(loadSave(new MemoryStorage())).toEqual(createDefaultSave());
  });

  it('normalizes missing, legacy, and future version values through the migration entry point', () => {
    const legacy = parseSave(JSON.stringify({ started: true, completedStages: ['highway'] }));
    expect(legacy.started).toBe(true);
    expect(legacy.completedStages).toEqual(['highway']);
    expect(parseSave(JSON.stringify({ version: 1, started: true })).started).toBe(true);
    expect(parseSave(JSON.stringify({ version: 99, started: true })).started).toBe(true);
    expect(parseSave(JSON.stringify({ version: 'bad', started: true })).started).toBe(true);
  });

  it('sanitizes partial or invalid fields', () => {
    const parsed = parseSave(
      JSON.stringify({
        started: 'yes',
        settings: { volume: 143, screenShake: 'true' },
      }),
    );
    expect(parsed.started).toBe(false);
    expect(parsed.settings.volume).toBe(100);
    expect(parsed.settings.screenShake).toBe(DEFAULT_SETTINGS.screenShake);

    expect(parseSave(JSON.stringify({ started: true, settings: { volume: -20 } })).settings.volume).toBe(0);
    expect(parseSave(JSON.stringify({ started: true, settings: { volume: 44 } })).settings.volume).toBe(40);
    expect(parseSave(JSON.stringify({ settings: null })).settings).toEqual(DEFAULT_SETTINGS);
  });

  it('sanitizeVolume rounds to steps and clamps between 0 and 100', () => {
    expect(sanitizeVolume(80)).toBe(80);
    expect(sanitizeVolume(76)).toBe(80);
    expect(sanitizeVolume(74)).toBe(70);
    expect(sanitizeVolume(250)).toBe(100);
    expect(sanitizeVolume(-5)).toBe(0);
    expect(sanitizeVolume('80')).toBe(DEFAULT_SETTINGS.volume);
    expect(sanitizeVolume(Number.NaN)).toBe(DEFAULT_SETTINGS.volume);
  });

  it('writes and reloads a save round-trip', () => {
    const storage = new MemoryStorage();
    const save = markStarted(updateSettings(createDefaultSave(), { volume: 50, screenShake: false }));
    expect(writeSave(save, storage)).toBe(true);
    expect(storage.getItem(SAVE_KEY)).toBeTypeOf('string');
    const loaded = loadSave(storage);
    expect(loaded.started).toBe(true);
    expect(loaded.settings).toEqual({
      volume: 50,
      screenShake: false,
      difficulty: 'standard',
      keyBindings: {},
    });
    expect(hasProgress(loaded)).toBe(true);
  });

  it('never throws when storage is unavailable or fails', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    expect(loadSave(broken)).toEqual(createDefaultSave());
    expect(writeSave(createDefaultSave(), broken)).toBe(false);
    expect(loadSave(null)).toEqual(createDefaultSave());
    expect(writeSave(createDefaultSave(), null)).toBe(false);
  });

  it('tracks completed stages immutably through save/load', () => {
    const base = createDefaultSave();
    expect(base.completedStages).toEqual([]);
    const once = completeStage(base, 'highway');
    const twice = completeStage(once, 'airport');
    expect(base.completedStages).toEqual([]);
    expect(twice.completedStages).toEqual(['highway', 'airport']);
    expect(completeStage(twice, 'highway')).toBe(twice);
    expect(isStageCompleted(twice, 'highway')).toBe(true);
    expect(isStageCompleted(twice, 'gare')).toBe(false);

    const storage = new MemoryStorage();
    writeSave(twice, storage);
    expect(loadSave(storage).completedStages).toEqual(['highway', 'airport']);

    const parsed = parseSave(
      JSON.stringify({ started: true, completedStages: ['gare', 'gare', 42, '', 'wc'] }),
    );
    expect(parsed.completedStages).toEqual(['gare', 'wc']);
    expect(parseSave(JSON.stringify({ completedStages: 'nope' })).completedStages).toEqual([]);
  });

  it('starts a new game with cleared progression but keeps settings', () => {
    const old = updateCarryOver(
      recordStageResult(
        updateSettings(markStarted(createDefaultSave()), { volume: 30, screenShake: false }),
        'highway',
        { timeMs: 42000, copies: 5 },
      ),
      { lives: 6, power: 'super', loadout: { grow: 0, note: 0 } },
    );
    const fresh = startNewGame(old);
    expect(fresh.started).toBe(true);
    expect(fresh.completedStages).toEqual([]);
    expect(fresh.stageRecords).toEqual({});
    expect(fresh.carryOver).toBeNull();
    expect(old.carryOver).toEqual({ lives: 6, power: 'super', loadout: { grow: 0, note: 0 } });
    expect(fresh.settings).toEqual({
      volume: 30,
      screenShake: false,
      difficulty: 'standard',
      keyBindings: {},
    });
    expect(old.completedStages).toEqual(['highway']);
    expect(old.stageRecords.highway).toEqual({ bestTimeMs: 42000, bestCopies: 5 });
    expect(fresh).not.toBe(old);
    expect(hasProgress(fresh)).toBe(true);
  });

  it('records the best time and best copies independently per stage', () => {
    const base = createDefaultSave();
    const first = recordStageResult(base, 'highway', { timeMs: 90000, copies: 8 });
    expect(first.completedStages).toEqual(['highway']);
    expect(first.stageRecords).toEqual({ highway: { bestTimeMs: 90000, bestCopies: 8 } });
    expect(base.stageRecords).toEqual({});

    const slowerButMoreCopies = recordStageResult(first, 'highway', { timeMs: 120000, copies: 12 });
    expect(slowerButMoreCopies.completedStages).toEqual(['highway']);
    expect(slowerButMoreCopies.stageRecords.highway).toEqual({ bestTimeMs: 90000, bestCopies: 12 });

    const fasterButFewerCopies = recordStageResult(slowerButMoreCopies, 'highway', {
      timeMs: 60000,
      copies: 3,
    });
    expect(fasterButFewerCopies.stageRecords.highway).toEqual({ bestTimeMs: 60000, bestCopies: 12 });

    const airport = recordStageResult(fasterButFewerCopies, 'airport', { timeMs: 45000, copies: 4 });
    expect(airport.stageRecords.airport).toEqual({ bestTimeMs: 45000, bestCopies: 4 });
    expect(airport.stageRecords.highway).toEqual({ bestTimeMs: 60000, bestCopies: 12 });

    const storage = new MemoryStorage();
    writeSave(airport, storage);
    expect(loadSave(storage).stageRecords).toEqual(airport.stageRecords);
  });

  it('persists and sanitizes carry-over lives, power and easy-mode layers', () => {
    const base = createDefaultSave();
    const carried = updateCarryOver(base, {
      lives: 5,
      power: 'notes',
      loadout: { grow: 2, note: 3 },
    });
    expect(carried.carryOver).toEqual({ lives: 5, power: 'notes', loadout: { grow: 2, note: 3 } });
    expect(base.carryOver).toBeNull();
    const storage = new MemoryStorage();
    writeSave(carried, storage);
    expect(loadSave(storage).carryOver).toEqual(carried.carryOver);
    expect(clearCarryOver(carried).carryOver).toBeNull();
    expect(clearCarryOver(base)).toBe(base);

    expect(
      parseSave(
        JSON.stringify({
          started: true,
          carryOver: { lives: 123.9, power: 'notes', loadout: { grow: 0, note: 0 } },
        }),
      ).carryOver,
    ).toEqual({ lives: 99, power: 'notes', loadout: { grow: 1, note: 1 } });
    expect(
      parseSave(
        JSON.stringify({
          carryOver: { lives: -3, power: 'super', loadout: { grow: 5, note: 4 } },
        }),
      ).carryOver,
    ).toEqual({ lives: 0, power: 'super', loadout: { grow: 5, note: 0 } });
    expect(
      parseSave(
        JSON.stringify({ carryOver: { lives: 4, power: 'normal', loadout: { grow: 3, note: 2 } } }),
      ).carryOver,
    ).toEqual({ lives: 4, power: 'normal', loadout: { grow: 0, note: 0 } });
    expect(parseSave(JSON.stringify({ carryOver: { lives: 'x', power: 'notes' } })).carryOver).toBeNull();
    expect(parseSave(JSON.stringify({ carryOver: [] })).carryOver).toBeNull();
    expect(parseSave(JSON.stringify({ started: true })).carryOver).toBeNull();
  });

  it('detects when a run beats the previous best time, copy count or score', () => {
    const previous = {
      bestTimeMs: 90000,
      bestCopies: 8,
      bestCopiesTotal: 30,
      bestScore: 1200,
    };
    expect(isNewStageRecord(undefined, { timeMs: 90000, copies: 8 })).toEqual({
      time: true,
      copies: true,
      score: false,
      any: true,
    });
    expect(
      isNewStageRecord(undefined, { timeMs: 50000, copies: 1, score: 0 }),
    ).toEqual({
      time: true,
      copies: true,
      score: true,
      any: true,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 120000, copies: 4, score: 800 }),
    ).toEqual({
      time: false,
      copies: false,
      score: false,
      any: false,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 90000, copies: 8, score: 1200 }),
    ).toEqual({
      time: false,
      copies: false,
      score: false,
      any: false,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 89998.6, copies: 5, score: 500 }),
    ).toEqual({
      time: true,
      copies: false,
      score: false,
      any: true,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 89999.6, copies: 5, score: 500 }),
    ).toEqual({
      time: false,
      copies: false,
      score: false,
      any: false,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 100000, copies: 9, score: 500 }),
    ).toEqual({
      time: false,
      copies: true,
      score: false,
      any: true,
    });
    expect(
      isNewStageRecord(previous, { timeMs: 120000, copies: 2, score: 1500 }),
    ).toEqual({
      time: false,
      copies: false,
      score: true,
      any: true,
    });
    expect(
      isNewStageRecord({ bestCopies: 8 }, { timeMs: 50000, copies: 1 }),
    ).toEqual({
      time: true,
      copies: false,
      score: false,
      any: true,
    });
  });

  it('keeps the best level score independently from time and copies', () => {
    const first = recordStageResult(createDefaultSave(), 'highway', {
      timeMs: 90000,
      copies: 8,
      totalCopies: 30,
      score: 1200,
    });
    expect(first.stageRecords.highway).toEqual({
      bestTimeMs: 90000,
      bestCopies: 8,
      bestCopiesTotal: 30,
      bestScore: 1200,
    });
    const weaker = recordStageResult(first, 'highway', {
      timeMs: 120000,
      copies: 4,
      totalCopies: 50,
      score: 900,
    });
    expect(weaker.stageRecords.highway).toEqual({
      bestTimeMs: 90000,
      bestCopies: 8,
      bestCopiesTotal: 30,
      bestScore: 1200,
    });
    const higherScore = recordStageResult(weaker, 'highway', {
      timeMs: 130000,
      copies: 2,
      totalCopies: 50,
      score: 1800.9,
    });
    expect(higherScore.stageRecords.highway).toEqual({
      bestTimeMs: 90000,
      bestCopies: 8,
      bestCopiesTotal: 30,
      bestScore: 1800,
    });
  });

  it('keeps the level collectible total with the best copy record', () => {
    const base = createDefaultSave();
    const first = recordStageResult(base, 'highway', { timeMs: 90000, copies: 8, totalCopies: 30 });
    expect(first.stageRecords.highway).toEqual({
      bestTimeMs: 90000,
      bestCopies: 8,
      bestCopiesTotal: 30,
    });

    const worseCopies = recordStageResult(first, 'highway', {
      timeMs: 80000,
      copies: 4,
      totalCopies: 50,
    });
    expect(worseCopies.stageRecords.highway).toEqual({
      bestTimeMs: 80000,
      bestCopies: 8,
      bestCopiesTotal: 30,
    });

    const betterCopies = recordStageResult(worseCopies, 'highway', {
      timeMs: 95000,
      copies: 12,
      totalCopies: 31,
    });
    expect(betterCopies.stageRecords.highway).toEqual({
      bestTimeMs: 80000,
      bestCopies: 12,
      bestCopiesTotal: 31,
    });

    const clamped = parseSave(
      JSON.stringify({
        started: true,
        stageRecords: { highway: { bestCopies: 5, bestCopiesTotal: 2 } },
      }),
    );
    expect(clamped.stageRecords.highway).toEqual({ bestCopies: 5, bestCopiesTotal: 5 });
  });

  it('sanitizes stage records from old or corrupted saves', () => {
    const parsed = parseSave(
      JSON.stringify({
        started: true,
        stageRecords: {
          highway: {
            bestTimeMs: 1234.6,
            bestCopies: 5.9,
            bestCopiesTotal: 30.9,
            bestScore: 987.8,
          },
          bad: {
            bestTimeMs: -4,
            bestCopies: 'nope',
            bestCopiesTotal: 'x',
            bestScore: 'x',
          },
          airport: null,
          empty: {},
          ['__proto__']: { bestTimeMs: 1 },
        },
      }),
    );
    expect(parsed.stageRecords).toEqual({
      highway: {
        bestTimeMs: 1235,
        bestCopies: 5,
        bestCopiesTotal: 30,
        bestScore: 987,
      },
    });
    expect(parseSave(JSON.stringify({ started: true })).stageRecords).toEqual({});
    expect(parseSave(JSON.stringify({ stageRecords: [] })).stageRecords).toEqual({});
    expect(parseSave(JSON.stringify({ stageRecords: 'nope' })).stageRecords).toEqual({});
  });

  it('updates settings immutably and clamps volume adjustments', () => {
    const base = createDefaultSave();
    const louder = adjustVolume(base, 10);
    expect(louder.settings.volume).toBe(90);
    expect(base.settings.volume).toBe(80);
    expect(adjustVolume(base, -1000).settings.volume).toBe(0);
    expect(adjustVolume(updateSettings(base, { volume: 100 }), 10).settings.volume).toBe(100);
    const noShake = updateSettings(base, { screenShake: false });
    expect(noShake.settings).toEqual({
      volume: 80,
      screenShake: false,
      difficulty: 'standard',
      keyBindings: {},
    });
    expect(base.settings.screenShake).toBe(true);
  });
});
