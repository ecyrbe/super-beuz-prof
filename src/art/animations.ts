import type Phaser from 'phaser';
import type { CharacterId } from './sprites';

export type AnimLabelKey =
  | 'animIdle'
  | 'animSideIdle'
  | 'animWalk'
  | 'animRun'
  | 'animJump'
  | 'animFall'
  | 'animCrouch'
  | 'animCrouchSide'
  | 'animFly';

export interface AnimDef {
  key: string;
  labelKey: AnimLabelKey;
  frames: readonly string[];
  frameRate: number;
  repeat: number;
}

export const BEUZ_ANIMS: readonly AnimDef[] = [
  {
    key: 'beuz-idle',
    labelKey: 'animIdle',
    frames: ['beuz-idle-0', 'beuz-idle-1'],
    frameRate: 2.5,
    repeat: -1,
  },
  {
    key: 'beuz-walk',
    labelKey: 'animWalk',
    frames: ['beuz-side-walk-0', 'beuz-side-walk-1', 'beuz-side-walk-2', 'beuz-side-walk-3'],
    frameRate: 9,
    repeat: -1,
  },
  {
    key: 'beuz-run',
    labelKey: 'animRun',
    frames: ['beuz-side-run-0', 'beuz-side-run-1', 'beuz-side-run-2', 'beuz-side-run-3'],
    frameRate: 13,
    repeat: -1,
  },
  {
    key: 'beuz-jump',
    labelKey: 'animJump',
    frames: ['beuz-side-jump-0'],
    frameRate: 1,
    repeat: 0,
  },
  {
    key: 'beuz-fall',
    labelKey: 'animFall',
    frames: ['beuz-side-fall-0'],
    frameRate: 1,
    repeat: 0,
  },
  {
    key: 'beuz-crouch',
    labelKey: 'animCrouch',
    frames: ['beuz-crouch-0'],
    frameRate: 1,
    repeat: 0,
  },
  {
    key: 'beuz-crouch-side',
    labelKey: 'animCrouchSide',
    frames: ['beuz-side-crouch-0'],
    frameRate: 1,
    repeat: 0,
  },
];

const NPC_IDS: readonly CharacterId[] = [
  'math',
  'camille',
  'jojo',
  'fredo',
  'pierre',
  'gri',
  'alex',
  'ana',
  'blondasse',
  'yannick',
  'alien',
];

export const NPC_IDLE_ANIMS: readonly AnimDef[] = NPC_IDS.map((id) => ({
  key: `${id}-idle`,
  labelKey: 'animIdle',
  frames: [`${id}-idle-0`, `${id}-idle-1`],
  frameRate: 2.5,
  repeat: -1,
}));

export const NPC_SIDE_IDLE_ANIMS: readonly AnimDef[] = NPC_IDS.map((id) => ({
  key: `${id}-side-idle`,
  labelKey: 'animSideIdle',
  frames: [`${id}-side-idle-0`, `${id}-side-idle-1`],
  frameRate: 2.5,
  repeat: -1,
}));

export const NPC_WALK_ANIMS: readonly AnimDef[] = NPC_IDS.map((id) => ({
  key: `${id}-walk`,
  labelKey: 'animWalk',
  frames: [
    `${id}-side-walk-0`,
    `${id}-side-walk-1`,
    `${id}-side-walk-2`,
    `${id}-side-walk-3`,
  ],
  frameRate: 9,
  repeat: -1,
}));

export const NPC_PLAYER_ANIMS: readonly AnimDef[] = NPC_IDS.flatMap((id) => [
  {
    key: `${id}-run`,
    labelKey: 'animRun',
    frames: [
      `${id}-side-walk-0`,
      `${id}-side-walk-1`,
      `${id}-side-walk-2`,
      `${id}-side-walk-3`,
    ],
    frameRate: 13,
    repeat: -1,
  },
  {
    key: `${id}-jump`,
    labelKey: 'animJump',
    frames: [`${id}-side-walk-1`],
    frameRate: 1,
    repeat: 0,
  },
  {
    key: `${id}-fall`,
    labelKey: 'animFall',
    frames: [`${id}-side-walk-2`],
    frameRate: 1,
    repeat: 0,
  },
]);

export const CUTSCENE_ANIMS: readonly AnimDef[] = [
  {
    key: 'camille-wedding-idle',
    labelKey: 'animIdle',
    frames: ['camille-wedding-idle-0', 'camille-wedding-idle-1'],
    frameRate: 2.5,
    repeat: -1,
  },
  {
    key: 'maire-idle',
    labelKey: 'animIdle',
    frames: ['maire-idle-0', 'maire-idle-1'],
    frameRate: 2.5,
    repeat: -1,
  },
  {
    key: 'gri-fly',
    labelKey: 'animFly',
    frames: ['gri-fly-0', 'gri-fly-1'],
    frameRate: 8,
    repeat: -1,
  },
];

export const ALL_ANIMS: readonly AnimDef[] = [
  ...BEUZ_ANIMS,
  ...NPC_IDLE_ANIMS,
  ...NPC_SIDE_IDLE_ANIMS,
  ...NPC_WALK_ANIMS,
  ...NPC_PLAYER_ANIMS,
  ...CUTSCENE_ANIMS,
];

export function idleAnimKey(characterId: CharacterId): string {
  return `${characterId}-idle`;
}

export function findAnim(key: string): AnimDef | undefined {
  return ALL_ANIMS.find((anim) => anim.key === key);
}

export function registerAnimations(scene: Phaser.Scene): void {
  for (const anim of ALL_ANIMS) {
    if (scene.anims.exists(anim.key)) continue;
    scene.anims.create({
      key: anim.key,
      frames: anim.frames.map((frameKey) => ({ key: frameKey })),
      frameRate: anim.frameRate,
      repeat: anim.repeat,
    });
  }
}
