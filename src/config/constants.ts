export const TILE = 24;
export const VIEW_W = 384;
export const VIEW_H = 216;

export const RENDER_SCALE = 2;
export const RENDER_W = VIEW_W * RENDER_SCALE;
export const RENDER_H = VIEW_H * RENDER_SCALE;
export const CAMERA_SCROLL_X = -((RENDER_SCALE - 1) * VIEW_W) / 2;
export const CAMERA_SCROLL_Y = -((RENDER_SCALE - 1) * VIEW_H) / 2;
export const UI_OFFSET_X = ((RENDER_SCALE - 1) * VIEW_W) / 2;
export const UI_OFFSET_Y = ((RENDER_SCALE - 1) * VIEW_H) / 2;

export const COLORS = {
  background: '#151a26',
  panel: '#0d111a',
  text: '#f7f5ee',
  textDim: '#9aa3b8',
  accent: '#e4b63f',
  good: '#3ddc84',
  debug: '#ff5c8a',
} as const;

export const PLAYER_TUNING = {
  walkSpeed: 110,
  runSpeed: 190,
  groundAccel: 1200,
  groundFriction: 1400,
  airAccel: 800,
  airDrag: 250,
  jumpVelocity: 470,
  riseGravity: 1400,
  fallGravity: 2100,
  maxFallSpeed: 650,
  jumpCutVelocity: 180,
  coyoteTimeMs: 100,
  jumpBufferMs: 130,
  runAnimThreshold: 140,
  bodyWidth: 14,
  bodyHeight: 28,
  bodyOffsetX: 5,
  bodyOffsetY: 6,
} as const;

export type PlayerTuning = typeof PLAYER_TUNING;

export const DEBUG_TOGGLE_KEY = 'F3';
