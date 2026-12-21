import type { CharacterId } from '../art/sprites';

export type CutsceneSpeakerId = CharacterId | 'narrator';

export interface SetBackdropStep {
  type: 'setBackdrop';
  texture: string;
}

export interface FadeStep {
  type: 'fadeIn' | 'fadeOut';
  duration?: number;
}

export interface ShowStep {
  type: 'show';
  actor: string;
  sprite: string;
  x: number;
  y: number;
  scale?: number;
  anim?: string;
  flip?: boolean;
  depth?: number;
  shadow?: boolean;
}

export interface ResizeStep {
  type: 'resize';
  actor: string;
  scale: number;
  duration?: number;
  depth?: number;
}

export interface HideStep {
  type: 'hide';
  actor: string;
}

export interface MoveToStep {
  type: 'moveTo';
  actor: string;
  x: number;
  y?: number;
  duration: number;
  ease?: string;
  walkAnim?: string;
  flipX?: boolean;
}

export interface HopStep {
  type: 'hop';
  actor: string;
  height: number;
  duration?: number;
  repeat?: number;
}

export interface PlayStep {
  type: 'play';
  actor: string;
  anim: string;
}

export interface FaceStep {
  type: 'face';
  actor: string;
  flip: boolean;
}

export interface SwapSpriteStep {
  type: 'swapSprite';
  actor: string;
  sprite: string;
  anim?: string;
}

export interface SayStep {
  type: 'say';
  speaker: CutsceneSpeakerId;
  text: string;
}

export interface WaitStep {
  type: 'wait';
  duration: number;
}

export interface ShakeStep {
  type: 'shake';
  duration?: number;
  intensity?: number;
}

export interface HideDialogueStep {
  type: 'hideDialogue';
}

export interface FlashStep {
  type: 'flash';
  duration?: number;
}

export interface PhotoStep {
  type: 'photo';
  texture: string;
  title?: string;
  subtitle?: string;
  holdMs?: number;
}

export interface ParallelStep {
  type: 'parallel';
  steps: CutsceneStep[];
}

export type CutsceneStep =
  | SetBackdropStep
  | FadeStep
  | ShowStep
  | HideStep
  | MoveToStep
  | ResizeStep
  | HopStep
  | PlayStep
  | FaceStep
  | SwapSpriteStep
  | SayStep
  | WaitStep
  | ShakeStep
  | HideDialogueStep
  | FlashStep
  | PhotoStep
  | ParallelStep;

export interface CutsceneScript {
  id: string;
  camilleWedding?: boolean;
  steps: readonly CutsceneStep[];
}
