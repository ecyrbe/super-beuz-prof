import { CUTSCENE_TEXTURES } from '../art/cutsceneArt';
import { fr } from '../i18n/fr';
import { ENDING_WEDDING as ENDING_WEDDING_SCRIPT } from './ending';
import type {
  CutsceneScript,
  CutsceneSpeakerId,
  CutsceneStep,
  ShowStep,
} from './types';

const FLOOR = 134;

function backdrop(theme: string): CutsceneStep {
  return { type: 'setBackdrop', texture: `bg-${theme}-sky` };
}

function say(speaker: CutsceneSpeakerId, text: string): CutsceneStep {
  return { type: 'say', speaker, text };
}

function idle(
  actor: string,
  spriteBase: string,
  x: number,
  options: { y?: number; depth?: number; scale?: number; flip?: boolean; anim?: string } = {},
): ShowStep {
  return {
    type: 'show',
    actor,
    sprite: `${spriteBase}-idle-0`,
    x,
    y: options.y ?? FLOOR,
    scale: options.scale,
    anim: options.anim ?? `${spriteBase}-idle`,
    flip: options.flip,
    depth: options.depth ?? 10,
  };
}

function walkIn(
  actor: string,
  charId: string,
  fromX: number,
  toX: number,
  options: { scale?: number; depth?: number; flip?: boolean; duration?: number } = {},
): CutsceneStep[] {
  return [
    {
      type: 'show',
      actor,
      sprite: `${charId}-side-walk-0`,
      x: fromX,
      y: FLOOR,
      scale: options.scale,
      anim: `${charId}-walk`,
      flip: options.flip ?? true,
      depth: options.depth ?? 12,
    },
    {
      type: 'moveTo',
      actor,
      x: toX,
      duration: options.duration ?? 700,
      ease: 'Quad.out',
    },
    {
      type: 'swapSprite',
      actor,
      sprite: `${charId}-idle-0`,
      anim: `${charId}-idle`,
    },
    { type: 'face', actor, flip: false },
  ];
}

function walkOff(
  actor: string,
  charId: string,
  options: { x?: number; duration?: number } = {},
): CutsceneStep[] {
  return [
    { type: 'swapSprite', actor, sprite: `${charId}-side-walk-0`, anim: `${charId}-walk` },
    { type: 'face', actor, flip: false },
    { type: 'moveTo', actor, x: options.x ?? 470, duration: options.duration ?? 620, flipX: false },
    { type: 'hide', actor },
  ];
}

function griArrestGag(beuzEscape: string): CutsceneStep[] {
  const opening = fr.cutscene.opening;
  return [
    ...walkIn('gri', 'gri', 448, 334, { depth: 12, duration: 650 }),
    say('gri', opening.griAccuse),
    { type: 'hop', actor: 'beuz', height: 8, duration: 140 },
    say('beuz', beuzEscape),
    { type: 'swapSprite', actor: 'beuz', sprite: 'beuz-side-run-0', anim: 'beuz-run' },
    { type: 'moveTo', actor: 'beuz', x: 452, duration: 820, ease: 'Quad.in' },
    { type: 'hop', actor: 'gri', height: 8, duration: 160, repeat: 1 },
    say('gri', opening.griReturn),
  ];
}

function build(
  id: string,
  themeOrTexture: string,
  body: CutsceneStep[],
  options: { camilleWedding?: boolean } = {},
): CutsceneScript {
  const bg: CutsceneStep =
    themeOrTexture.startsWith('bg-')
      ? { type: 'setBackdrop', texture: themeOrTexture }
      : backdrop(themeOrTexture);
  return {
    id,
    ...(options.camilleWedding ? { camilleWedding: true } : {}),
    steps: [bg, { type: 'fadeIn', duration: 500 }, ...body, { type: 'fadeOut', duration: 500 }],
  };
}

// ---------------------------------------------------------------------------
// Stage intro cutscenes (played when entering an act from the campaign map).
// ---------------------------------------------------------------------------

const I = fr.cutscene.intros;

const INTRO_HIGHWAY = build('intro-highway', 'highway', [
  {
    type: 'show',
    actor: 'beuz',
    sprite: 'beuz-side-walk-0',
    x: -30,
    y: FLOOR,
    anim: 'beuz-walk',
    depth: 10,
  },
  { type: 'moveTo', actor: 'beuz', x: 150, duration: 700, ease: 'Quad.out' },
  { type: 'swapSprite', actor: 'beuz', sprite: 'beuz-idle-0', anim: 'beuz-idle' },
  say('narrator', I.highway.narrator),
  say('beuz', I.highway.beuz),
]);

const INTRO_AIRPORT = build('intro-airport', 'airport', [
  idle('beuz', 'beuz', 100),
  idle('ana', 'ana', 286, { depth: 11 }),
  say('narrator', I.airport.narrator),
  say('ana', I.airport.ana1),
  { type: 'hop', actor: 'beuz', height: 5, duration: 150 },
  say('beuz', I.airport.beuz),
  { type: 'hop', actor: 'ana', height: 6, duration: 150 },
  say('ana', I.airport.ana2),
]);

const INTRO_LAUNCHPAD = build('intro-launchpad', 'launchpad', [
  idle('beuz', 'beuz', 100),
  idle('pierre', 'pierre', 284, { depth: 11 }),
  say('narrator', I.launchpad.narrator),
  say('pierre', I.launchpad.pierre),
  say('beuz', I.launchpad.beuz),
]);

const INTRO_ROCKET = build('intro-rocket', CUTSCENE_TEXTURES.rocketCabin, [
  idle('beuz', 'beuz', 100),
  idle('pierre', 'pierre', 284, { depth: 11 }),
  say('narrator', I.rocket.narrator),
  say('pierre', I.rocket.pierre1),
  say('beuz', I.rocket.beuz1),
  { type: 'shake', duration: 260, intensity: 0.009 },
  { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
  say('pierre', I.rocket.pierre2),
  say('beuz', I.rocket.beuz2),
]);

const INTRO_BANK = build('intro-bank', 'bank', [
  idle('beuz', 'beuz', 100),
  idle('fredo', 'fredo', 284, { depth: 11 }),
  say('narrator', I.bank.narrator),
  say('fredo', I.bank.fredo),
  say('beuz', I.bank.beuz),
]);

const INTRO_DATACENTER = build('intro-datacenter', 'datacenter', [
  idle('beuz', 'beuz', 100),
  idle('fredo', 'fredo', 284, { depth: 11 }),
  say('narrator', I.datacenter.narrator),
  say('fredo', I.datacenter.fredo1),
  say('beuz', I.datacenter.beuz),
  say('fredo', I.datacenter.fredo2),
]);

const INTRO_GARE = build('intro-gare', 'gare', [
  idle('beuz', 'beuz', 96),
  say('narrator', I.gare.narrator),
  say('beuz', I.gare.beuz1),
  ...walkIn('gri', 'gri', 448, 300, { depth: 12, duration: 650 }),
  { type: 'hop', actor: 'beuz', height: 7, duration: 140 },
  say('gri', I.gare.gri),
  say('beuz', I.gare.beuz2),
]);

const INTRO_TRAIN = build('intro-train', 'train', [
  idle('beuz', 'beuz', 96),
  idle('gri', 'gri', 286, { depth: 11 }),
  say('narrator', I.train.narrator),
  say('gri', I.train.gri1),
  say('beuz', I.train.beuz1),
  { type: 'swapSprite', actor: 'beuz', sprite: 'beuz-side-run-0', anim: 'beuz-run' },
  { type: 'moveTo', actor: 'beuz', x: 452, duration: 820, ease: 'Quad.in' },
  say('gri', I.train.gri2),
  { type: 'hop', actor: 'gri', height: 6, duration: 160 },
]);

const INTRO_CAMPUS = build('intro-campus', 'campus', [
  idle('beuz', 'beuz', 100),
  idle('math', 'math', 284, { depth: 11 }),
  say('narrator', I.campus.narrator),
  say('math', I.campus.math),
  say('beuz', I.campus.beuz),
]);

const INTRO_AMPHI = build('intro-amphi', 'amphi', [
  idle('beuz', 'beuz', 100),
  idle('math', 'math', 284, { depth: 11 }),
  say('narrator', I.amphi.narrator),
  say('math', I.amphi.math1),
  say('beuz', I.amphi.beuz),
  say('math', I.amphi.math2),
]);

const INTRO_CHU = build('intro-chu', 'hospital', [
  idle('beuz', 'beuz', 78, { depth: 10 }),
  idle('jojo', 'jojo', 190, { depth: 11 }),
  idle('yannick', 'yannick', 302, { depth: 12 }),
  say('narrator', I.chu.narrator),
  say('jojo', I.chu.jojo),
  say('yannick', I.chu.yannick),
  say('beuz', I.chu.beuz),
]);

const INTRO_BLOC = build('intro-bloc', 'bloc', [
  idle('beuz', 'beuz', 100),
  idle('alex', 'alex', 286, { depth: 11 }),
  say('narrator', I.bloc.narrator),
  say('alex', I.bloc.alex1),
  say('beuz', I.bloc.beuz),
  { type: 'hop', actor: 'alex', height: 5, duration: 150 },
  say('alex', I.bloc.alex2),
]);

const INTRO_CITY = build('intro-city', 'city', [
  idle('beuz', 'beuz', 100),
  idle('yannick', 'yannick', 286, { depth: 11 }),
  say('narrator', I.city.narrator),
  say('beuz', I.city.beuz1),
  say('yannick', I.city.yannick),
  { type: 'hop', actor: 'beuz', height: 5, duration: 150 },
  say('beuz', I.city.beuz2),
]);

const INTRO_CASTEL = build('intro-castel', 'castel', [
  {
    type: 'show',
    actor: 'beuz',
    sprite: 'beuz-side-walk-0',
    x: 420,
    y: FLOOR,
    anim: 'beuz-walk',
    flip: true,
    depth: 10,
  },
  { type: 'moveTo', actor: 'beuz', x: 150, duration: 800, ease: 'Quad.out', flipX: true },
  { type: 'swapSprite', actor: 'beuz', sprite: 'beuz-idle-0', anim: 'beuz-idle' },
  say('narrator', I.castel.narrator1),
  say('beuz', I.castel.beuz),
  { type: 'hop', actor: 'beuz', height: 5, duration: 150 },
  say('narrator', I.castel.narrator2),
]);

const INTRO_WC = build('intro-wc', 'wc', [
  idle('beuz', 'beuz', 96),
  idle('blondasse', 'blondasse', 286, { depth: 11, scale: 1.8 }),
  say('narrator', I.wc.narrator),
  say('blondasse', I.wc.blondasse1),
  say('beuz', I.wc.beuz),
  { type: 'shake', duration: 220, intensity: 0.007 },
  say('blondasse', I.wc.blondasse2),
]);

// ---------------------------------------------------------------------------
// Post-boss victory cutscenes.
// ---------------------------------------------------------------------------

const O = fr.cutscene.outros;

const OUTRO_AIRPORT = build('outro-airport', 'airport', [
  idle('beuz', 'beuz', 90),
  idle('ana', 'ana', 262, { depth: 11 }),
  say('narrator', O.airport.narrator),
  { type: 'hop', actor: 'ana', height: 4, duration: 160 },
  say('ana', O.airport.ana),
  say('beuz', O.airport.beuz1),
  // Pierre vient pardonner à sa femme Ana, puis propose son pas de tir à Beuz.
  ...walkIn('pierre', 'pierre', -40, 178, { depth: 12, duration: 750, flip: false }),
  say('pierre', O.airport.pierre1),
  say('ana', O.airport.anaBis),
  say('beuz', O.airport.beuzLate),
  say('pierre', O.airport.pierre2),
  { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
  say('beuz', O.airport.beuz2),
  // Ana et Pierre quittent la scène avant l'arrivée de Gri, qui rejoue son refrain.
  ...walkOff('ana', 'ana', { x: 480, duration: 640 }),
  ...walkOff('pierre', 'pierre', { x: 500, duration: 640 }),
  ...griArrestGag(O.airport.griEscape),
]);

const OUTRO_LAUNCHPAD = build('outro-launchpad', CUTSCENE_TEXTURES.rocketCabin, [
  idle('beuz', 'beuz', 100),
  idle('pierre', 'pierre', 284, { depth: 11 }),
  say('narrator', O.launchpad.narrator),
  say('pierre', O.launchpad.pierre1),
  { type: 'shake', duration: 320, intensity: 0.012 },
  { type: 'hop', actor: 'beuz', height: 7, duration: 150 },
  { type: 'hop', actor: 'pierre', height: 6, duration: 160 },
  say('beuz', O.launchpad.beuz),
  say('pierre', O.launchpad.pierre2),
]);

const OUTRO_ROCKET = build('outro-rocket', CUTSCENE_TEXTURES.rocketCabin, [
  idle('beuz', 'beuz', 76),
  idle('alien', 'alien', 196, { depth: 11, scale: 1.4 }),
  idle('pierre', 'pierre', 306, { depth: 12 }),
  say('narrator', O.rocket.narrator),
  { type: 'hop', actor: 'alien', height: 8, duration: 160, repeat: 1 },
  say('alien', O.rocket.alien),
  say('pierre', O.rocket.pierre1),
  say('beuz', O.rocket.beuz),
  { type: 'shake', duration: 240, intensity: 0.008 },
  say('pierre', O.rocket.pierre2),
]);

const OUTRO_BLOC = build('outro-bloc', 'bloc', [
  idle('beuz', 'beuz', 74, { depth: 10 }),
  idle('alex', 'alex', 176, { depth: 11 }),
  say('narrator', O.bloc.narrator),
  say('alex', O.bloc.alex1),
  // Jojo arrive pour confronter Alex, puis finit par lui pardonner.
  ...walkIn('jojo', 'jojo', 448, 300, { depth: 12, duration: 650 }),
  { type: 'hop', actor: 'jojo', height: 5, duration: 150 },
  say('jojo', O.bloc.jojo),
  { type: 'hop', actor: 'alex', height: 4, duration: 160 },
  say('alex', O.bloc.alexReponse),
  say('beuz', O.bloc.beuzDemande),
  say('alex', O.bloc.alexLieu),
  say('jojo', O.bloc.jojoPardon),
  { type: 'hop', actor: 'alex', height: 5, duration: 150 },
  say('alex', O.bloc.alexMerci),
  say('beuz', O.bloc.beuz),
  // Jojo et Alex sortent avant que Gri n'entre en scène.
  ...walkOff('jojo', 'jojo', { duration: 540 }),
  ...walkOff('alex', 'alex'),
  ...griArrestGag(O.bloc.griEscape),
]);

const OUTRO_CITY = build('outro-city', 'city', [
  idle('beuz', 'beuz', 100),
  idle('yannick', 'yannick', 286, { depth: 11 }),
  say('narrator', O.city.narrator),
  { type: 'hop', actor: 'yannick', height: 4, duration: 160 },
  say('yannick', O.city.yannick1),
  say('beuz', O.city.beuz1),
  say('yannick', O.city.yannick2),
  { type: 'shake', duration: 200, intensity: 0.006 },
  say('beuz', O.city.beuz2),
  // Yannick quitte la scène avant l'arrivée de Gri.
  ...walkOff('yannick', 'yannick', { duration: 660 }),
  ...griArrestGag(O.city.griEscape),
]);

const OUTRO_TRAIN = build('outro-train', 'train', [
  idle('beuz', 'beuz', 92),
  idle('gri', 'gri', 286, { depth: 11 }),
  say('narrator', O.train.narrator),
  say('gri', O.train.gri1),
  { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
  say('beuz', O.train.beuz),
  { type: 'swapSprite', actor: 'beuz', sprite: 'beuz-side-run-0', anim: 'beuz-run' },
  { type: 'moveTo', actor: 'beuz', x: 452, duration: 820, ease: 'Quad.in' },
  { type: 'hide', actor: 'beuz' },
]);

const OUTRO_WC = build('outro-wc', 'wc', [
  idle('beuz', 'beuz', 72, { depth: 10 }),
  idle('camille', 'camille', 178, { depth: 11 }),
  idle('blondasse', 'blondasse', 302, { depth: 12, scale: 1.7 }),
  say('narrator', O.wc.narrator),
  { type: 'hop', actor: 'blondasse', height: 4, duration: 160 },
  say('blondasse', O.wc.blondasse1),
  say('camille', O.wc.camille),
  { type: 'hop', actor: 'beuz', height: 6, duration: 150 },
  say('blondasse', O.wc.blondasse2),
  // La Blondasse quitte la scène avant que Gri n'entre.
  ...walkOff('blondasse', 'blondasse', { x: 500, duration: 680 }),
  // Gri arrive avec la fausse preuve ; Camille et Beuz lui révèlent le montage de Yannick.
  ...walkIn('gri', 'gri', 448, 310, { depth: 12, duration: 700 }),
  {
    type: 'show',
    actor: 'preuve',
    sprite: 'prop-preuve',
    x: 356,
    y: 98,
    scale: 2,
    depth: 20,
    shadow: false,
  },
  say('gri', fr.cutscene.opening.griAccuse),
  { type: 'hop', actor: 'preuve', height: 4, duration: 150 },
  say('camille', O.wc.camilleVerite),
  say('beuz', O.wc.beuzVerite),
  { type: 'shake', duration: 180, intensity: 0.005 },
  { type: 'hop', actor: 'gri', height: 7, duration: 150 },
  say('gri', O.wc.griDecouverte),
  { type: 'hide', actor: 'preuve' },
  say('gri', O.wc.griExcuses),
  say('beuz', O.wc.beuz),
  say('camille', O.wc.camilleInvite),
  { type: 'hop', actor: 'gri', height: 6, duration: 150 },
  say('gri', O.wc.griInvite),
]);

// ---------------------------------------------------------------------------
// Final ending cutscene at the Bourg-en-Bresse wedding.
// ---------------------------------------------------------------------------


const ENDING_WEDDING = ENDING_WEDDING_SCRIPT;

export const STAGE_INTROS: Readonly<Record<string, CutsceneScript>> = {
  highway: INTRO_HIGHWAY,
  airport: INTRO_AIRPORT,
  launchpad: INTRO_LAUNCHPAD,
  rocket: INTRO_ROCKET,
  bank: INTRO_BANK,
  datacenter: INTRO_DATACENTER,
  gare: INTRO_GARE,
  train: INTRO_TRAIN,
  campus: INTRO_CAMPUS,
  amphi: INTRO_AMPHI,
  chu: INTRO_CHU,
  bloc: INTRO_BLOC,
  city: INTRO_CITY,
  castel: INTRO_CASTEL,
  wc: INTRO_WC,
};

export const BOSS_OUTROS: Readonly<Record<string, CutsceneScript>> = {
  airport: OUTRO_AIRPORT,
  rocket: OUTRO_ROCKET,
  train: OUTRO_TRAIN,
  bloc: OUTRO_BLOC,
  city: OUTRO_CITY,
  wc: OUTRO_WC,
};

export const STAGE_OUTROS: Readonly<Record<string, CutsceneScript>> = {
  launchpad: OUTRO_LAUNCHPAD,
};

export const ENDING_WEDDING_CUTSCENE: CutsceneScript = ENDING_WEDDING;
