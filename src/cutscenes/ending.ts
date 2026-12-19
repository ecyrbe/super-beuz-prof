import { CUTSCENE_TEXTURES } from '../art/cutsceneArt';
import { fr } from '../i18n/fr';
import type { CutsceneScript, CutsceneSpeakerId, CutsceneStep, ShowStep } from './types';

const FLOOR = 134;
const BG_SCALE = 1;
const BG_DEPTH = 6;

const BG_SLOTS: Readonly<Record<string, { x: number; y: number }>> = {
  gri: { x: 22, y: 126 },
  math: { x: 50, y: 126 },
  jojo: { x: 264, y: 128 },
  alex: { x: 294, y: 128 },
  ana: { x: 324, y: 128 },
  yannick: { x: 354, y: 128 },
  fredo: { x: 279, y: 108 },
  pierre: { x: 309, y: 108 },
  blondasse: { x: 341, y: 108 },
};

function say(speaker: CutsceneSpeakerId, text: string): CutsceneStep {
  return { type: 'say', speaker, text };
}

function idle(actor: string, spriteBase: string, x: number, y: number, depth: number): ShowStep {
  return {
    type: 'show',
    actor,
    sprite: `${spriteBase}-idle-0`,
    x,
    y,
    depth,
    anim: `${spriteBase}-idle`,
  };
}

function walkIn(
  actor: string,
  charId: string,
  fromX: number,
  toX: number,
  depth: number,
  duration = 650,
): CutsceneStep[] {
  return [
    {
      type: 'show',
      actor,
      sprite: `${charId}-side-walk-0`,
      x: fromX,
      y: FLOOR,
      anim: `${charId}-walk`,
      flip: true,
      depth,
    },
    { type: 'moveTo', actor, x: toX, duration, ease: 'Quad.out' },
    { type: 'swapSprite', actor, sprite: `${charId}-idle-0`, anim: `${charId}-idle` },
    { type: 'face', actor, flip: false },
  ];
}

/** Walk back into the small background lineup and stay visible there. */
function stepBack(
  actor: string,
  charId: string,
  facingLeft: boolean,
  duration = 620,
): CutsceneStep[] {
  const slot = BG_SLOTS[actor];
  if (!slot) throw new Error(`Missing background slot for ${actor}`);
  return [
    { type: 'swapSprite', actor, sprite: `${charId}-side-walk-0`, anim: `${charId}-walk` },
    { type: 'face', actor, flip: facingLeft },
    {
      type: 'parallel',
      steps: [
        { type: 'resize', actor, scale: BG_SCALE, duration: 480, depth: BG_DEPTH },
        { type: 'moveTo', actor, x: slot.x, y: slot.y, duration, ease: 'Quad.out' },
      ],
    },
    { type: 'swapSprite', actor, sprite: `${charId}-idle-0`, anim: `${charId}-idle` },
    { type: 'face', actor, flip: false },
  ];
}

const E = fr.cutscene.ending;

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
      x: 192,
      y: 136,
      scale: 2,
      depth: 7,
      shadow: false,
    },
    idle('maire', 'maire', 192, 112, 8),
    idle('beuz', 'beuz', 86, FLOOR, 10),
    idle('camille', 'camille-wedding', 146, FLOOR, 11),
    { type: 'wait', duration: 300 },
    say('narrator', E.narrator1),
    say('camille', E.camille1),
    say('beuz', E.beuz1),

    // Les alliés arrivent, disent leur mot, puis rejoignent le fond en plus petit.
    ...walkIn('math', 'math', 448, 300, 9),
    say('math', E.math),
    { type: 'hop', actor: 'math', height: 5, duration: 150 },
    ...stepBack('math', 'math', true),

    ...walkIn('jojo', 'jojo', 448, 300, 9),
    say('jojo', E.jojo),
    { type: 'hop', actor: 'jojo', height: 5, duration: 150 },
    ...stepBack('jojo', 'jojo', true),

    ...walkIn('fredo', 'fredo', 448, 300, 9),
    say('fredo', E.fredo),
    { type: 'hop', actor: 'fredo', height: 5, duration: 150 },
    ...stepBack('fredo', 'fredo', true),

    ...walkIn('pierre', 'pierre', 448, 300, 9),
    say('pierre', E.pierre),
    { type: 'hop', actor: 'pierre', height: 5, duration: 150 },
    ...stepBack('pierre', 'pierre', false),

    // Gri reconnaît son erreur puis s'installe au fond lui aussi.
    ...walkIn('gri', 'gri', 448, 304, 9, 700),
    say('gri', E.gri),
    { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
    say('beuz', E.beuz2),
    { type: 'hop', actor: 'gri', height: 8, duration: 160, repeat: 1 },
    ...stepBack('gri', 'gri', true, 900),

    // Les coupables viennent présenter leurs excuses, puis reculent au fond.
    {
      type: 'show',
      actor: 'blondasse',
      sprite: 'blondasse-side-walk-0',
      x: 444,
      y: FLOOR,
      scale: 1.5,
      anim: 'blondasse-walk',
      flip: true,
      depth: 12,
    },
    {
      type: 'show',
      actor: 'alex',
      sprite: 'alex-side-walk-0',
      x: 482,
      y: FLOOR,
      scale: 1.5,
      anim: 'alex-walk',
      flip: true,
      depth: 13,
    },
    {
      type: 'show',
      actor: 'ana',
      sprite: 'ana-side-walk-0',
      x: 516,
      y: FLOOR,
      scale: 1.5,
      anim: 'ana-walk',
      flip: true,
      depth: 14,
    },
    {
      type: 'show',
      actor: 'yannick',
      sprite: 'yannick-side-walk-0',
      x: 550,
      y: FLOOR,
      scale: 1.5,
      anim: 'yannick-walk',
      flip: true,
      depth: 15,
    },
    {
      type: 'parallel',
      steps: [
        { type: 'moveTo', actor: 'blondasse', x: 218, duration: 900, ease: 'Quad.out' },
        { type: 'moveTo', actor: 'alex', x: 260, duration: 950, ease: 'Quad.out' },
        { type: 'moveTo', actor: 'ana', x: 296, duration: 1000, ease: 'Quad.out' },
        { type: 'moveTo', actor: 'yannick', x: 330, duration: 1050, ease: 'Quad.out' },
      ],
    },
    { type: 'swapSprite', actor: 'blondasse', sprite: 'blondasse-idle-0', anim: 'blondasse-idle' },
    { type: 'face', actor: 'blondasse', flip: false },
    { type: 'swapSprite', actor: 'alex', sprite: 'alex-idle-0', anim: 'alex-idle' },
    { type: 'face', actor: 'alex', flip: false },
    { type: 'swapSprite', actor: 'ana', sprite: 'ana-idle-0', anim: 'ana-idle' },
    { type: 'face', actor: 'ana', flip: false },
    { type: 'swapSprite', actor: 'yannick', sprite: 'yannick-idle-0', anim: 'yannick-idle' },
    { type: 'face', actor: 'yannick', flip: false },
    say('narrator', E.apologies),
    say('blondasse', E.blondasse),
    ...stepBack('blondasse', 'blondasse', false, 760),
    say('alex', E.alex),
    ...stepBack('alex', 'alex', false),
    say('ana', E.ana),
    ...stepBack('ana', 'ana', false),
    say('yannick', E.yannick),
    ...stepBack('yannick', 'yannick', false),
    say('narrator', E.narrator2),

    // Les vœux, enfin, devant tous les invités.
    { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
    say('beuz', E.beuz3),
    { type: 'hop', actor: 'camille', height: 6, duration: 150 },
    say('camille', E.camille2),
    { type: 'hop', actor: 'maire', height: 6, duration: 150 },
    say('narrator', E.maire),
    { type: 'shake', duration: 240, intensity: 0.006 },
    { type: 'hop', actor: 'beuz', height: 10, duration: 170 },
    { type: 'hop', actor: 'camille', height: 10, duration: 170 },
    say('narrator', E.narrator3),
    { type: 'fadeOut', duration: 500 },
  ],
};
