import Phaser from 'phaser';
import {
  CAMERA_SCROLL_X,
  CAMERA_SCROLL_Y,
  RENDER_SCALE,
  RENDER_H,
  RENDER_W,
  UI_OFFSET_X,
  UI_OFFSET_Y,
} from '../config/constants';

export { CAMERA_SCROLL_X, CAMERA_SCROLL_Y, RENDER_H, RENDER_SCALE, RENDER_W, UI_OFFSET_X, UI_OFFSET_Y };

type Text = Phaser.GameObjects.Text;
type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

let installed = false;

function scalePx(value: unknown, factor: number): unknown {
  if (typeof value === 'number') return value * factor;
  if (typeof value === 'string') {
    return value.replace(/(-?\d+(?:\.\d+)?)px/g, (_m, n: string) => `${Number(n) * factor}px`);
  }
  return value;
}

function doubleStyle(style?: TextStyle): TextStyle | undefined {
  if (!style) return style;
  const out: Record<string, unknown> = { ...style };
  if (out.fontSize !== undefined) out.fontSize = scalePx(out.fontSize, RENDER_SCALE);
  if (typeof out.lineSpacing === 'number') out.lineSpacing *= RENDER_SCALE;
  if (typeof out.strokeThickness === 'number') out.strokeThickness *= RENDER_SCALE;
  if (out.padding && typeof out.padding === 'object') {
    const pad = out.padding as { x?: number; y?: number; left?: number; right?: number; top?: number; bottom?: number };
    out.padding = {
      ...pad,
      x: (pad.x ?? 0) * RENDER_SCALE,
      y: (pad.y ?? 0) * RENDER_SCALE,
      left: pad.left === undefined ? undefined : pad.left * RENDER_SCALE,
      right: pad.right === undefined ? undefined : pad.right * RENDER_SCALE,
      top: pad.top === undefined ? undefined : pad.top * RENDER_SCALE,
      bottom: pad.bottom === undefined ? undefined : pad.bottom * RENDER_SCALE,
    };
  }
  if (out.wordWrap && typeof out.wordWrap === 'object') {
    const wrap = out.wordWrap as { width?: number; useAdvancedWrap?: boolean };
    if (typeof wrap.width === 'number') out.wordWrap = { ...wrap, width: wrap.width * RENDER_SCALE };
  }
  for (const key of ['shadowOffsetX', 'shadowOffsetY', 'shadowBlur']) {
    if (typeof out[key] === 'number') out[key] = (out[key] as number) * RENDER_SCALE;
  }
  return out as TextStyle;
}

/** All Phaser Text objects are created at 2× font size then displayed at scale 0.5 → crisp 2× text. */
export function installHiDpiTextFactory(): void {
  if (installed) return;
  installed = true;
  const proto = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
    text: (x: number, y: number, text: string, style?: TextStyle) => Text;
  };
  const original = proto.text;
  proto.text = function (this: Phaser.GameObjects.GameObjectFactory, x, y, text, style) {
    const obj = original.call(this, x, y, text, doubleStyle(style));
    obj.setScale(1 / RENDER_SCALE);
    return obj;
  };
  // Layout helpers read displayWidth/displayHeight instead of unscaled text width/height.
}

export function setupFixedHiDpiCamera(scene: Phaser.Scene): void {
  const cam = scene.cameras.main;
  cam.setZoom(RENDER_SCALE);
  cam.setScroll(CAMERA_SCROLL_X, CAMERA_SCROLL_Y);
}

export function setLogicalCameraScroll(cam: Phaser.Cameras.Scene2D.Camera, x: number, y: number): void {
  cam.setScroll(x - UI_OFFSET_X, y - UI_OFFSET_Y);
}
