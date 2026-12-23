import { describe, expect, it } from 'vitest';
import { fr } from '../src/i18n/fr';
import {
  SAVE_KEY,
  SAVE_SLOTS_KEY,
  completeStage,
  createDefaultSave,
  createEmptySlotStore,
  loadSave,
  loadSlotStore,
  markStarted,
  parseSlotStore,
  startNewGame,
  writeSave,
  writeSlotStore,
  type StorageLike,
} from '../src/systems/SaveSystem';
import {
  isEndingCompleted,
  mostAdvancedClearedLevel,
  nextUnlockedLevel,
  slotProgressLabel,
} from '../src/systems/slotSummary';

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

describe('save slots', () => {
  it('creates six empty slots and sanitizes stored slot data', () => {
    const empty = createEmptySlotStore();
    expect(empty.slots).toHaveLength(6);
    expect(empty.slots.every((slot) => slot === null)).toBe(true);
    expect(empty.activeSlot).toBeNull();

    const parsed = parseSlotStore(
      JSON.stringify({
        activeSlot: 8,
        slots: [
          { name: '  Ma partie  ', save: { started: true, completedStages: ['highway'] }, updatedAt: 12.9 },
          { name: '', save: 'nope' },
          { name: 42, save: { started: true }, updatedAt: -5 },
        ],
      }),
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.slots[0]).toEqual({
      name: 'Ma partie',
      save: expect.objectContaining({ started: true, completedStages: ['highway'] }),
      updatedAt: 12,
    });
    expect(parsed!.slots[1]).toBeNull();
    expect(parsed!.slots[2]).toEqual({
      name: 'Partie 3',
      save: expect.objectContaining({ started: true }),
      updatedAt: 0,
    });
    expect(parsed!.activeSlot).toBeNull();
    expect(parseSlotStore('{oops')).toBeNull();
    expect(parseSlotStore('[]')).toBeNull();
  });

  it('migrates a legacy save into slot 1 and keeps later writes synced', () => {
    const storage = new MemoryStorage();
    const legacy = completeStage(markStarted(createDefaultSave()), 'highway');
    storage.setItem(SAVE_KEY, JSON.stringify(legacy));
    const store = loadSlotStore(storage);
    expect(store.activeSlot).toBe(0);
    expect(store.slots[0]?.name).toBe('Partie 1');
    expect(store.slots[0]?.save.completedStages).toEqual(['highway']);
    expect(storage.getItem(SAVE_SLOTS_KEY)).toBeTypeOf('string');

    writeSave(completeStage(loadSave(storage), 'airport'), storage);
    const reloaded = loadSlotStore(storage);
    expect(reloaded.slots[0]?.save.completedStages).toEqual(['highway', 'airport']);
    expect(reloaded.slots[0]?.save.stageRecords).toEqual({});
  });

  it('keeps slot data isolated when another slot becomes active', () => {
    const storage = new MemoryStorage();
    const store = createEmptySlotStore();
    store.slots[0] = {
      name: 'Slot A',
      save: completeStage(markStarted(createDefaultSave()), 'highway'),
      updatedAt: 1,
    };
    store.slots[1] = {
      name: 'Slot B',
      save: startNewGame(createDefaultSave()),
      updatedAt: 2,
    };
    store.activeSlot = 1;
    writeSlotStore(store, storage);
    writeSave(completeStage(loadSave(storage), 'airport'), storage);

    const reloaded = loadSlotStore(storage);
    expect(reloaded.slots[0]?.save.completedStages).toEqual(['highway']);
    expect(reloaded.slots[1]?.save.completedStages).toEqual(['airport']);
  });

  it('selects the first unlocked uncompleted level as card preview', () => {
    const start = nextUnlockedLevel([]);
    expect(start.id).toBe('highway');
    expect(start.name).toBe(fr.worldmap.nodes.highway.label);
    expect(start.backdropKey).toBe('bg-highway-sky');
    expect(start.ending).toBe(false);

    const next = nextUnlockedLevel(['highway', 'airport']);
    expect(next.id).toBe('launchpad');
    expect(next.backdropKey).toBe('bg-launchpad-sky');

    const all = [
      'highway', 'airport', 'launchpad', 'rocket', 'bank', 'datacenter', 'gare', 'train',
      'campus', 'amphi', 'chu', 'bloc', 'city', 'castel', 'wc',
    ];
    const ending = nextUnlockedLevel(all);
    expect(ending.id).toBe('ending');
    expect(ending.ending).toBe(true);
    expect(ending.backdropKey).toBe('bg-mariage');
  });

  it('summarises the most advanced cleared level and ending', () => {
    expect(mostAdvancedClearedLevel([])).toBeNull();
    const level = mostAdvancedClearedLevel(['highway', 'airport', 'bank']);
    expect(level?.id).toBe('bank');
    expect(level?.name).toBe(fr.worldmap.nodes.bank.label);
    expect(slotProgressLabel(createDefaultSave())).toBe(fr.saveSlots.noLevel);

    const save = completeStage(markStarted(createDefaultSave()), 'highway');
    expect(slotProgressLabel(save)).toBe(fr.saveSlots.lastLevel(fr.worldmap.nodes.highway.label));
    const ended = completeStage(save, 'ending');
    expect(isEndingCompleted(ended)).toBe(true);
    expect(slotProgressLabel(ended)).toBe(
      fr.saveSlots.ending(fr.worldmap.nodes.highway.label),
    );
  });
});
