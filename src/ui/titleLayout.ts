import { CHARACTERS, type CharacterDef, type CharacterId } from '../art/sprites';
import { VIEW_W } from '../config/constants';

export type LineupGroup = 'ally' | 'hero' | 'villain' | 'semi';

export interface LineupSlot {
  id: CharacterId;
  name: string;
  x: number;
  width: number;
  height: number;
  group: LineupGroup;
}

export interface CastEntry {
  id: CharacterId;
  name: string;
  group: LineupGroup;
}

const GROUPS: ReadonlyArray<{ group: LineupGroup; ids: readonly CharacterId[] }> = [
  { group: 'ally', ids: ['pierre', 'fredo', 'math', 'jojo'] },
  { group: 'hero', ids: ['beuz', 'camille'] },
  { group: 'villain', ids: ['alex', 'ana', 'yannick', 'blondasse'] },
];

export const CREDITS_ORDER: readonly CharacterId[] = [
  'beuz',
  'camille',
  'pierre',
  'fredo',
  'math',
  'jojo',
  'gri',
  'alex',
  'ana',
  'yannick',
  'blondasse',
];

const GROUP_OF: Readonly<Record<CharacterId, LineupGroup>> = {
  beuz: 'hero',
  camille: 'hero',
  pierre: 'ally',
  fredo: 'ally',
  math: 'ally',
  jojo: 'ally',
  gri: 'semi',
  alex: 'villain',
  ana: 'villain',
  yannick: 'villain',
  blondasse: 'villain',
  alien: 'ally',
};

const SPRITE_GAP = 4;
const NAME_GAP = 4;
const MIN_NAME_GAP = 2;
const SIDE_MARGIN = 6;
const GROUP_WEIGHT = 1.35;

const NARROW_CHARS = new Set(['i', 'l', 'j', 'I', 't', 'f', 'r', '.', ',', ':', ';', '!', "'", '’']);
const WIDE_CHARS = new Set(['m', 'w', 'M', 'W']);

export function estimateNameWidth(name: string, fontSize = 9): number {
  let em = 0;
  for (const ch of name) {
    if (ch === ' ') em += 0.32;
    else if (WIDE_CHARS.has(ch)) em += 0.95;
    else if (NARROW_CHARS.has(ch)) em += 0.42;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) em += 0.72;
    else em += 0.63;
  }
  return em * fontSize;
}

function characterOf(id: CharacterId): CharacterDef {
  const character = CHARACTERS.find((c) => c.id === id);
  if (!character) throw new Error(`Personnage inconnu : ${id}`);
  return character;
}

export function buildCreditsCast(): CastEntry[] {
  return CREDITS_ORDER.map((id) => ({
    id,
    name: characterOf(id).shortName,
    group: GROUP_OF[id],
  }));
}

export function buildTitleLineup(
  viewWidth = VIEW_W,
  measureName: (name: string) => number = estimateNameWidth,
): LineupSlot[] {
  const entries: Array<{ character: CharacterDef; group: LineupGroup; groupStart: boolean }> = [];
  GROUPS.forEach((group, groupIndex) => {
    group.ids.forEach((id, index) => {
      entries.push({
        character: characterOf(id),
        group: group.group,
        groupStart: groupIndex > 0 && index === 0,
      });
    });
  });

  const nameWidths = entries.map((entry) => measureName(entry.character.shortName));
  const computeGaps = (nameClearance: number): number[] => {
    const result: number[] = [];
    for (let i = 0; i < entries.length - 1; i++) {
      const a = entries[i].character;
      const b = entries[i + 1].character;
      const spriteGap = (a.size[0] + b.size[0]) / 2 + SPRITE_GAP;
      const nameGap = (nameWidths[i] + nameWidths[i + 1]) / 2 + nameClearance;
      result.push(Math.max(spriteGap, nameGap));
    }
    return result;
  };

  const firstEntry = entries[0];
  const lastEntry = entries[entries.length - 1];
  const firstExtent = Math.max(
    firstEntry.character.size[0] / 2,
    nameWidths[0] / 2,
  );
  const lastExtent = Math.max(
    lastEntry.character.size[0] / 2,
    nameWidths[nameWidths.length - 1] / 2,
  );
  const available = viewWidth - 2 * SIDE_MARGIN;
  let nameClearance = NAME_GAP;
  let gaps = computeGaps(nameClearance);
  // Large casts (11+ names) tighten the name clearance before anything clips.
  while (
    nameClearance > MIN_NAME_GAP &&
    firstExtent + lastExtent + gaps.reduce((sum, gap) => sum + gap, 0) > available
  ) {
    nameClearance -= 0.5;
    gaps = computeGaps(nameClearance);
  }
  const minSpan = firstExtent + lastExtent + gaps.reduce((sum, gap) => sum + gap, 0);
  const free = Math.max(0, available - minSpan);
  const weights = entries.slice(1).map((entry) => (entry.groupStart ? GROUP_WEIGHT : 1));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  let cursor = SIDE_MARGIN + firstExtent;
  const slots: LineupSlot[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (i > 0) {
      cursor += gaps[i - 1] + (free * weights[i - 1]) / totalWeight;
    }
    const character = entries[i].character;
    slots.push({
      id: character.id,
      name: character.shortName,
      x: Math.round(cursor),
      width: character.size[0],
      height: character.size[1],
      group: entries[i].group,
    });
  }
  return slots;
}
