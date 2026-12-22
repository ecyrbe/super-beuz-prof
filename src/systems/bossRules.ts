import type { CharacterId } from '../art/sprites';

export type BossId = 'ana' | 'alex' | 'yannick' | 'alien' | 'gri' | 'blondasse';

export const BOSS_IDS: readonly BossId[] = ['ana', 'alex', 'yannick', 'alien', 'gri', 'blondasse'];

export interface BossDef {
  id: BossId;
  characterId: CharacterId;
  name: string;
  power: string;
  maxHp: number;
  phases: number;
  scale: number;
  accent: number;
}

export const BOSS_DEFS: Readonly<Record<BossId, BossDef>> = {
  ana: {
    id: 'ana',
    characterId: 'ana',
    name: 'Ana',
    power: 'Tempête d’exceptions',
    maxHp: 3,
    phases: 1,
    scale: 1.5,
    accent: 0xff5c7a,
  },
  alex: {
    id: 'alex',
    characterId: 'alex',
    name: 'Alex',
    power: 'Bouclier Gantt & pluie de post-its',
    maxHp: 3,
    phases: 1,
    scale: 1.5,
    accent: 0xffd95e,
  },
  alien: {
    id: 'alien',
    characterId: 'alien',
    name: 'Alien',
    power: 'Bulles cosmiques',
    maxHp: 3,
    phases: 1,
    scale: 1.3,
    accent: 0x47e58f,
  },
  gri: {
    id: 'gri',
    characterId: 'gri',
    name: 'Gri',
    power: 'Rafale de PV',
    maxHp: 4,
    phases: 1,
    scale: 1.6,
    accent: 0x58a6ff,
  },
  yannick: {
    id: 'yannick',
    characterId: 'yannick',
    name: 'Yannick',
    power: 'DDoS ciblé',
    maxHp: 3,
    phases: 1,
    scale: 1.5,
    accent: 0xb48cff,
  },
  blondasse: {
    id: 'blondasse',
    characterId: 'blondasse',
    name: 'La Blondasse',
    power: 'Mode Agile',
    maxHp: 6,
    phases: 3,
    scale: 1.75,
    accent: 0xffd95e,
  },
};

export function bossPhaseForHp(bossId: BossId, hp: number): number {
  if (bossId !== 'blondasse') return 1;
  if (hp >= 5) return 1;
  if (hp >= 3) return 2;
  return 3;
}
