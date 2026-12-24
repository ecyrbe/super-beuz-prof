import { sanitizeDifficulty, type Difficulty, type PowerLoadout } from './difficulty';
import { sanitizeKeyBindings, type KeyBindings } from './keyBindings';
import type { PowerState } from './levelRules';
import {
  isCharacterUnlocked,
  sanitizePlayableCharacter,
  type PlayableCharacterId,
} from './roster';

export const SAVE_KEY = 'super-beuz-prof-save-v1';
export const SAVE_SLOTS_KEY = 'super-beuz-prof-save-slots-v1';
export const SAVE_SLOTS_VERSION = 1;
export const SAVE_SLOT_COUNT = 6;
export const SAVE_VERSION = 1;
export type SaveMigration = (record: Record<string, unknown>) => Record<string, unknown>;
const SAVE_MIGRATIONS: Readonly<Record<number, SaveMigration>> = {};
export const VOLUME_STEP = 10;

export interface GameSettings {
  volume: number;
  screenShake: boolean;
  difficulty: Difficulty;
  keyBindings: KeyBindings;
}

export interface StageRecord {
  bestTimeMs?: number;
  bestCopies?: number;
  bestCopiesTotal?: number;
  bestScore?: number;
}

export interface StageResult {
  timeMs: number;
  copies: number;
  totalCopies?: number;
  score?: number;
}

export interface CarryOver {
  lives: number;
  power: PowerState;
  loadout: PowerLoadout;
}

export interface SaveData {
  version: number;
  started: boolean;
  settings: GameSettings;
  completedStages: string[];
  seenCutscenes: string[];
  stageRecords: Record<string, StageRecord>;
  carryOver: CarryOver | null;
  selectedCharacter: PlayableCharacterId;
  cheatUnlockedAll: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  volume: 80,
  screenShake: true,
  difficulty: 'standard',
  keyBindings: {},
};

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    started: false,
    settings: { ...DEFAULT_SETTINGS, keyBindings: {} },
    completedStages: [],
    seenCutscenes: [],
    stageRecords: {},
    carryOver: null,
    selectedCharacter: 'beuz',
    cheatUnlockedAll: false,
  };
}

function sanitizeLayers(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(99, Math.floor(value));
}

function sanitizeCarryOver(raw: unknown): CarryOver | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.lives !== 'number' || !Number.isFinite(rec.lives)) return null;
  const lives = Math.min(99, Math.max(0, Math.floor(rec.lives)));
  const power: PowerState =
    rec.power === 'super' || rec.power === 'notes' ? rec.power : 'normal';
  const rawLoadout =
    typeof rec.loadout === 'object' && rec.loadout !== null && !Array.isArray(rec.loadout)
      ? (rec.loadout as Record<string, unknown>)
      : {};
  const loadout: PowerLoadout = {
    grow: sanitizeLayers(rawLoadout.grow),
    note: sanitizeLayers(rawLoadout.note),
  };
  if (power === 'normal') {
    loadout.grow = 0;
    loadout.note = 0;
  } else if (power === 'super') {
    loadout.note = 0;
  } else {
    loadout.grow = Math.max(1, loadout.grow);
    loadout.note = Math.max(1, loadout.note);
  }
  return { lives, power, loadout };
}

function sanitizeStageRecords(raw: unknown): Record<string, StageRecord> {
  const records: Record<string, StageRecord> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return records;
  for (const [stageId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (
      !stageId ||
      stageId.length > 64 ||
      stageId === '__proto__' ||
      stageId === 'constructor' ||
      stageId === 'prototype'
    ) {
      continue;
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
    const rec = value as Record<string, unknown>;
    const clean: StageRecord = {};
    if (
      typeof rec.bestTimeMs === 'number' &&
      Number.isFinite(rec.bestTimeMs) &&
      rec.bestTimeMs >= 0
    ) {
      clean.bestTimeMs = Math.round(rec.bestTimeMs);
    }
    if (typeof rec.bestCopies === 'number' && Number.isFinite(rec.bestCopies) && rec.bestCopies >= 0) {
      clean.bestCopies = Math.floor(rec.bestCopies);
    }
    if (
      typeof rec.bestCopiesTotal === 'number' &&
      Number.isFinite(rec.bestCopiesTotal) &&
      rec.bestCopiesTotal >= 0
    ) {
      clean.bestCopiesTotal = Math.floor(rec.bestCopiesTotal);
    }
    if (typeof rec.bestScore === 'number' && Number.isFinite(rec.bestScore) && rec.bestScore >= 0) {
      clean.bestScore = Math.floor(rec.bestScore);
    }
    if (
      clean.bestCopies !== undefined &&
      clean.bestCopiesTotal !== undefined &&
      clean.bestCopiesTotal < clean.bestCopies
    ) {
      clean.bestCopiesTotal = clean.bestCopies;
    }
    if (
      clean.bestTimeMs !== undefined ||
      clean.bestCopies !== undefined ||
      clean.bestCopiesTotal !== undefined ||
      clean.bestScore !== undefined
    ) {
      records[stageId] = clean;
    }
  }
  return records;
}

export function sanitizeVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_SETTINGS.volume;
  const stepped = Math.round(value / VOLUME_STEP) * VOLUME_STEP;
  return Math.min(100, Math.max(0, stepped));
}

export function migrateSaveRecord(record: Record<string, unknown>): Record<string, unknown> {
  const rawVersion = record.version;
  const version =
    typeof rawVersion === 'number' && Number.isFinite(rawVersion)
      ? Math.floor(rawVersion)
      : SAVE_VERSION;
  let migrated = record;
  for (let current = Math.max(1, Math.min(version, SAVE_VERSION)); current < SAVE_VERSION; current++) {
    const migrate = SAVE_MIGRATIONS[current];
    if (migrate) migrated = migrate(migrated);
  }
  return migrated;
}

export function parseSave(raw: string | null | undefined): SaveData {
  if (!raw) return createDefaultSave();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createDefaultSave();
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return createDefaultSave();
  }
  const record = migrateSaveRecord(parsed as Record<string, unknown>);
  const rawSettings =
    typeof record.settings === 'object' && record.settings !== null && !Array.isArray(record.settings)
      ? (record.settings as Record<string, unknown>)
      : {};
  const rawCompleted = Array.isArray(record.completedStages) ? record.completedStages : [];
  const completedStages = [
    ...new Set(
      rawCompleted.filter(
        (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64,
      ),
    ),
  ];
  const rawSeen = Array.isArray(record.seenCutscenes) ? record.seenCutscenes : [];
  const seenCutscenes = [
    ...new Set(
      rawSeen.filter(
        (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64,
      ),
    ),
  ];
  const cheatUnlockedAll = record.cheatUnlockedAll === true;
  const selectedCandidate = sanitizePlayableCharacter(record.selectedCharacter);
  return {
    version: SAVE_VERSION,
    started: record.started === true,
    settings: {
      volume: sanitizeVolume(rawSettings.volume),
      screenShake:
        typeof rawSettings.screenShake === 'boolean'
          ? rawSettings.screenShake
          : DEFAULT_SETTINGS.screenShake,
      difficulty: sanitizeDifficulty(rawSettings.difficulty),
      keyBindings: sanitizeKeyBindings(rawSettings.keyBindings),
    },
    completedStages,
    seenCutscenes,
    stageRecords: sanitizeStageRecords(record.stageRecords),
    carryOver: sanitizeCarryOver(record.carryOver),
    selectedCharacter: isCharacterUnlocked(
      selectedCandidate,
      completedStages,
      cheatUnlockedAll,
    )
      ? selectedCandidate
      : 'beuz',
    cheatUnlockedAll,
  };
}

export function browserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadSave(storage: StorageLike | null = browserStorage()): SaveData {
  if (!storage) return createDefaultSave();
  try {
    return parseSave(storage.getItem(SAVE_KEY));
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(data: SaveData, storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    syncActiveSlot(data, storage);
    return true;
  } catch {
    return false;
  }
}

export interface SaveSlot {
  name: string;
  save: SaveData;
  updatedAt: number;
}

export interface SaveSlotStore {
  version: number;
  activeSlot: number | null;
  slots: Array<SaveSlot | null>;
}

export function createEmptySlotStore(): SaveSlotStore {
  return {
    version: SAVE_SLOTS_VERSION,
    activeSlot: null,
    slots: Array.from({ length: SAVE_SLOT_COUNT }, () => null),
  };
}

function sanitizeSlotName(value: unknown, index: number): string {
  if (typeof value !== 'string') return `Partie ${index + 1}`;
  const trimmed = value.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : `Partie ${index + 1}`;
}

type SlotStoreMigration = (record: Record<string, unknown>) => Record<string, unknown>;
const SLOT_STORE_MIGRATIONS: Readonly<Record<number, SlotStoreMigration>> = {};

function migrateSlotStoreRecord(record: Record<string, unknown>): Record<string, unknown> {
  const rawVersion = record.version;
  const version =
    typeof rawVersion === 'number' && Number.isFinite(rawVersion)
      ? Math.floor(rawVersion)
      : SAVE_SLOTS_VERSION;
  let migrated = record;
  for (
    let current = Math.max(1, Math.min(version, SAVE_SLOTS_VERSION));
    current < SAVE_SLOTS_VERSION;
    current++
  ) {
    const migrate = SLOT_STORE_MIGRATIONS[current];
    if (migrate) migrated = migrate(migrated);
  }
  return migrated;
}

export function parseSlotStore(raw: string | null | undefined): SaveSlotStore | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const record = migrateSlotStoreRecord(parsed as Record<string, unknown>);
  const rawSlots = Array.isArray(record.slots) ? record.slots : [];
  const store = createEmptySlotStore();
  for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
    const rawSlot = rawSlots[i];
    if (typeof rawSlot !== 'object' || rawSlot === null || Array.isArray(rawSlot)) continue;
    const rec = rawSlot as Record<string, unknown>;
    if (typeof rec.save !== 'object' || rec.save === null || Array.isArray(rec.save)) continue;
    store.slots[i] = {
      name: sanitizeSlotName(rec.name, i),
      save: parseSave(JSON.stringify(rec.save)),
      updatedAt:
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt)
          ? Math.max(0, Math.floor(rec.updatedAt))
          : 0,
    };
  }
  const active = record.activeSlot;
  if (
    typeof active === 'number' &&
    Number.isInteger(active) &&
    active >= 0 &&
    active < SAVE_SLOT_COUNT &&
    store.slots[active]
  ) {
    store.activeSlot = active;
  }
  return store;
}

export function readSlotStore(
  storage: StorageLike | null = browserStorage(),
): SaveSlotStore | null {
  if (!storage) return null;
  try {
    return parseSlotStore(storage.getItem(SAVE_SLOTS_KEY));
  } catch {
    return null;
  }
}

export function writeSlotStore(
  store: SaveSlotStore,
  storage: StorageLike | null = browserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_SLOTS_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function loadSlotStore(
  storage: StorageLike | null = browserStorage(),
): SaveSlotStore {
  if (!storage) return createEmptySlotStore();
  const existing = readSlotStore(storage);
  if (existing) return existing;
  const store = createEmptySlotStore();
  let legacy: SaveData;
  try {
    legacy = parseSave(storage.getItem(SAVE_KEY));
  } catch {
    legacy = createDefaultSave();
  }
  if (
    legacy.started ||
    legacy.completedStages.length > 0 ||
    legacy.seenCutscenes.length > 0
  ) {
    store.slots[0] = { name: 'Partie 1', save: legacy, updatedAt: Date.now() };
    store.activeSlot = 0;
    writeSlotStore(store, storage);
  }
  return store;
}

function syncActiveSlot(data: SaveData, storage: StorageLike): void {
  const store = readSlotStore(storage);
  if (!store || store.activeSlot === null) return;
  const slot = store.slots[store.activeSlot];
  if (!slot) return;
  store.slots[store.activeSlot] = { ...slot, save: data, updatedAt: Date.now() };
  writeSlotStore(store, storage);
}

export function hasProgress(save: SaveData): boolean {
  return save.started;
}

export function markStarted(save: SaveData): SaveData {
  return { ...save, started: true };
}

export function startNewGame(save: SaveData): SaveData {
  return {
    ...save,
    started: true,
    completedStages: [],
    stageRecords: {},
    carryOver: null,
    selectedCharacter: save.cheatUnlockedAll ? save.selectedCharacter : 'beuz',
  };
}

export function markCutsceneSeen(save: SaveData, cutsceneId: string): SaveData {
  if (!cutsceneId || cutsceneId.length > 64 || save.seenCutscenes.includes(cutsceneId)) return save;
  return { ...save, seenCutscenes: [...save.seenCutscenes, cutsceneId] };
}

export function setSelectedCharacter(
  save: SaveData,
  characterId: PlayableCharacterId,
): SaveData {
  if (!isCharacterUnlocked(characterId, save.completedStages, save.cheatUnlockedAll)) {
    return save;
  }
  if (save.selectedCharacter === characterId) return save;
  return { ...save, selectedCharacter: characterId };
}

export function toggleCheatUnlockAll(save: SaveData): SaveData {
  const cheatUnlockedAll = !save.cheatUnlockedAll;
  const selectedCharacter = isCharacterUnlocked(
    save.selectedCharacter,
    save.completedStages,
    cheatUnlockedAll,
  )
    ? save.selectedCharacter
    : 'beuz';
  return { ...save, cheatUnlockedAll, selectedCharacter };
}

export function updateCarryOver(save: SaveData, carryOver: CarryOver): SaveData {
  const clean = sanitizeCarryOver(carryOver);
  return clean ? { ...save, carryOver: clean } : { ...save, carryOver: null };
}

export function clearCarryOver(save: SaveData): SaveData {
  return save.carryOver === null ? save : { ...save, carryOver: null };
}

export function updateSettings(save: SaveData, patch: Partial<GameSettings>): SaveData {
  return {
    ...save,
    settings: {
      volume: patch.volume === undefined ? save.settings.volume : sanitizeVolume(patch.volume),
      screenShake:
        patch.screenShake === undefined ? save.settings.screenShake : patch.screenShake,
      difficulty:
        patch.difficulty === undefined
          ? save.settings.difficulty
          : sanitizeDifficulty(patch.difficulty),
      keyBindings:
        patch.keyBindings === undefined
          ? save.settings.keyBindings
          : sanitizeKeyBindings(patch.keyBindings),
    },
  };
}

export function adjustVolume(save: SaveData, delta: number): SaveData {
  return updateSettings(save, { volume: save.settings.volume + delta });
}

export function isStageCompleted(save: SaveData, stageId: string): boolean {
  return save.completedStages.includes(stageId);
}

export function completeStage(save: SaveData, stageId: string): SaveData {
  if (save.completedStages.includes(stageId)) return save;
  return { ...save, completedStages: [...save.completedStages, stageId] };
}

export interface NewStageRecord {
  time: boolean;
  copies: boolean;
  score: boolean;
  any: boolean;
}

export function isNewStageRecord(
  previous: StageRecord | undefined,
  result: StageResult,
): NewStageRecord {
  const timeMs =
    Number.isFinite(result.timeMs) && result.timeMs >= 0 ? Math.round(result.timeMs) : undefined;
  const copies =
    Number.isFinite(result.copies) && result.copies >= 0 ? Math.floor(result.copies) : undefined;
  const score =
    result.score !== undefined && Number.isFinite(result.score) && result.score >= 0
      ? Math.floor(result.score)
      : undefined;
  const time =
    timeMs !== undefined && (previous?.bestTimeMs === undefined || timeMs < previous.bestTimeMs);
  const copiesBest =
    copies !== undefined &&
    (previous?.bestCopies === undefined || copies > previous.bestCopies);
  const scoreBest =
    score !== undefined && (previous?.bestScore === undefined || score > previous.bestScore);
  return {
    time,
    copies: copiesBest,
    score: scoreBest,
    any: time || copiesBest || scoreBest,
  };
}

export function recordStageResult(save: SaveData, stageId: string, result: StageResult): SaveData {
  if (!stageId) return save;
  const previous = save.stageRecords[stageId] ?? {};
  const timeMs =
    Number.isFinite(result.timeMs) && result.timeMs >= 0 ? Math.round(result.timeMs) : undefined;
  const copies =
    Number.isFinite(result.copies) && result.copies >= 0 ? Math.floor(result.copies) : undefined;
  const totalCopies =
    result.totalCopies !== undefined &&
    Number.isFinite(result.totalCopies) &&
    result.totalCopies >= 0
      ? Math.floor(result.totalCopies)
      : undefined;
  const bestTimeMs =
    timeMs === undefined
      ? previous.bestTimeMs
      : previous.bestTimeMs === undefined
        ? timeMs
        : Math.min(previous.bestTimeMs, timeMs);
  const score =
    result.score !== undefined && Number.isFinite(result.score) && result.score >= 0
      ? Math.floor(result.score)
      : undefined;
  const bestCopies =
    copies === undefined
      ? previous.bestCopies
      : previous.bestCopies === undefined
        ? copies
        : Math.max(previous.bestCopies, copies);
  const bestScore =
    score === undefined
      ? previous.bestScore
      : previous.bestScore === undefined
        ? score
        : Math.max(previous.bestScore, score);
  let bestCopiesTotal = previous.bestCopiesTotal;
  const isBestOrEqual =
    copies !== undefined && (previous.bestCopies === undefined || copies >= previous.bestCopies);
  if (isBestOrEqual && totalCopies !== undefined) {
    bestCopiesTotal = Math.max(totalCopies, bestCopies ?? totalCopies);
  }
  if (bestCopies !== undefined && bestCopiesTotal !== undefined && bestCopiesTotal < bestCopies) {
    bestCopiesTotal = bestCopies;
  }
  const record: StageRecord = {};
  if (bestTimeMs !== undefined) record.bestTimeMs = bestTimeMs;
  if (bestCopies !== undefined) record.bestCopies = bestCopies;
  if (bestCopies !== undefined && bestCopiesTotal !== undefined) {
    record.bestCopiesTotal = bestCopiesTotal;
  }
  if (bestScore !== undefined) record.bestScore = bestScore;
  const hasRecord =
    bestTimeMs !== undefined || bestCopies !== undefined || bestScore !== undefined;
  const completedStages = save.completedStages.includes(stageId)
    ? save.completedStages
    : [...save.completedStages, stageId];
  return {
    ...save,
    completedStages,
    stageRecords: hasRecord ? { ...save.stageRecords, [stageId]: record } : save.stageRecords,
  };
}
