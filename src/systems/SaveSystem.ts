import { sanitizeDifficulty, type Difficulty, type PowerLoadout } from './difficulty';
import { sanitizeKeyBindings, type KeyBindings } from './keyBindings';
import type { PowerState } from './levelRules';
import {
  isCharacterUnlocked,
  sanitizePlayableCharacter,
  type PlayableCharacterId,
} from './roster';

export const SAVE_KEY = 'super-beuz-prof-save-v1';
export const SAVE_VERSION = 1;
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
  const record = parsed as Record<string, unknown>;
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
    return true;
  } catch {
    return false;
  }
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
