import { CUTSCENE_TEXTURES } from '../art/cutsceneArt';
import { fr } from '../i18n/fr';
import type { CutsceneScript, CutsceneSpeakerId, CutsceneStep, ShowStep } from './types';

const STAGE_LEFT_EDGE = -40;
const STAGE_RIGHT_EDGE = 424;

function stageSlot(x: number, y: number, scale: number, depth: number) {
  return { x, y, scale, depth };
}

export const WEDDING_STAGE_SLOTS = {
  beuz: stageSlot(121.6, 142.5, 2.4, 20),
  camille: stageSlot(262.4, 142.5, 2.4, 21),
  alien: stageSlot(192, 142.5, 1.02, 22),
  maire: stageSlot(192, 142, 2.4, 19),
  estrade: stageSlot(192, 154, 1.4, 15),
  pierre: stageSlot(15, 98, 1, 16),
  gri: stageSlot(48, 98, 1, 16),
  ana: stageSlot(334, 98, 1, 16),
  alex: stageSlot(366, 98, 1, 16),
  math: stageSlot(31, 116, 1, 17),
  fredo: stageSlot(64, 116, 1, 17),
  yannick: stageSlot(322, 116, 1, 17),
  jojo: stageSlot(47, 134, 1, 18),
  blondasse: stageSlot(350, 134, 1, 18),
} as const;

type GuestId = 'pierre' | 'gri' | 'math' | 'fredo' | 'jojo' | 'alex' | 'ana' | 'yannick' | 'blondasse';

function say(speaker: CutsceneSpeakerId, text: string): CutsceneStep {
  return { type: 'say', speaker, text };
}

function idleAt(
  actor: string,
  spriteBase: string,
  slot: { x: number; y: number; scale: number; depth: number },
): ShowStep {
  return {
    type: 'show',
    actor,
    sprite: `${spriteBase}-idle-0`,
    x: slot.x,
    y: slot.y,
    scale: slot.scale,
    depth: slot.depth,
    anim: `${spriteBase}-idle`,
  };
}

function walkIn(actor: GuestId, side: 'left' | 'right', duration = 620): CutsceneStep[] {
  const slot = WEDDING_STAGE_SLOTS[actor];
  const fromX = side === 'left' ? STAGE_LEFT_EDGE : STAGE_RIGHT_EDGE;
  return [
    {
      type: 'show',
      actor,
      sprite: `${actor}-side-walk-0`,
      x: fromX,
      y: slot.y,
      scale: slot.scale,
      anim: `${actor}-walk`,
      flip: side === 'right',
      depth: slot.depth,
    },
    { type: 'moveTo', actor, x: slot.x, y: slot.y, duration, ease: 'Quad.out' },
    { type: 'swapSprite', actor, sprite: `${actor}-idle-0`, anim: `${actor}-idle` },
    { type: 'face', actor, flip: false },
  ];
}

const E = fr.cutscene.ending;
const S = WEDDING_STAGE_SLOTS;

export const ENDING_WEDDING: CutsceneScript = {
  id: 'ending-wedding',
  camilleWedding: true,
  steps: [
    { type: 'setBackdrop', texture: CUTSCENE_TEXTURES.mariage },
    { type: 'fadeIn', duration: 500 },
    {
      type: 'show',
      actor: 'estrade',
      sprite: 'prop-estrade',
      ...S.estrade,
      shadow: false,
    },
    idleAt('maire', 'maire', S.maire),
    idleAt('beuz', 'beuz', S.beuz),
    idleAt('camille', 'camille-wedding', S.camille),
    idleAt('alien', 'alien', S.alien),
    { type: 'wait', duration: 300 },
    say('narrator', E.narrator1),
    say('camille', E.camille1),
    say('beuz', E.beuz1),

    { type: 'hideDialogue' },
    ...walkIn('math', 'left'),
    say('math', E.math),
    { type: 'hop', actor: 'math', height: 5, duration: 150 },

    { type: 'hideDialogue' },
    ...walkIn('jojo', 'left'),
    say('jojo', E.jojo),
    { type: 'hop', actor: 'jojo', height: 5, duration: 150 },

    { type: 'hideDialogue' },
    ...walkIn('fredo', 'left'),
    say('fredo', E.fredo),
    { type: 'hop', actor: 'fredo', height: 5, duration: 150 },

    { type: 'hideDialogue' },
    ...walkIn('pierre', 'left'),
    say('pierre', E.pierre),
    { type: 'hop', actor: 'pierre', height: 5, duration: 150 },

    { type: 'hideDialogue' },
    ...walkIn('gri', 'left', 700),
    say('gri', E.gri),
    { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
    say('beuz', E.beuz2),
    { type: 'hop', actor: 'gri', height: 8, duration: 160, repeat: 1 },

    { type: 'hideDialogue' },
    ...walkIn('alex', 'right'),
    say('narrator', E.apologies),
    say('alex', E.alex),

    { type: 'hideDialogue' },
    ...walkIn('ana', 'right'),
    say('ana', E.ana),

    { type: 'hideDialogue' },
    ...walkIn('yannick', 'right'),
    say('yannick', E.yannick),

    { type: 'hideDialogue' },
    ...walkIn('blondasse', 'right', 700),
    say('blondasse', E.blondasse),
    say('narrator', E.narrator2),

    { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
    say('beuz', E.beuz3),
    { type: 'hop', actor: 'camille', height: 6, duration: 150 },
    say('camille', E.camille2),
    { type: 'hop', actor: 'maire', height: 6, duration: 150 },
    say('narrator', E.maire),
    { type: 'shake', duration: 240, intensity: 0.006 },
    { type: 'hop', actor: 'beuz', height: 10, duration: 170 },
    { type: 'hop', actor: 'camille', height: 10, duration: 170 },
    say('narrator', E.smile),

    { type: 'hideDialogue' },
    { type: 'wait', duration: 900 },
    { type: 'flash', duration: 420 },
    { type: 'wait', duration: 800 },
    {
      type: 'photo',
      texture: 'wedding-photo',
      title: E.theEnd,
      subtitle: E.photoThanks,
    },
    { type: 'fadeOut', duration: 500 },
  ],
};
