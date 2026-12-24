import { UI_TEXT_COLORS } from './theme';
import Phaser from 'phaser';
import { RENDER_SCALE } from './hiDpi';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from './titleLogo';

export interface ArcadeTextOptions {
  originX?: number;
  originY?: number;
  compact?: boolean;
}

export function addArcadeText(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  options: ArcadeTextOptions = {},
): Phaser.GameObjects.Text {
  const compact = options.compact === true;
  const item = scene.add
    .text(x, y, text, {
      fontFamily: TITLE_LOGO_FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: TITLE_LOGO_OUTLINE,
      strokeThickness: compact ? Math.max(1.3, size * 0.2) : Math.max(1.6, size * 0.22),
      padding: compact ? { x: 2, y: 0 } : { x: 3, y: 2 },
    })
    .setOrigin(options.originX ?? 0.5, options.originY ?? 0.5)
    .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true);
  parent.add(item);
  return item;
}

export interface DisposableOverlayView {
  dispose(): void;
}

export function disposeOverlay(
  overlay: Phaser.GameObjects.Container | null,
  ...views: Array<DisposableOverlayView | null | undefined>
): void {
  for (const view of views) view?.dispose();
  overlay?.destroy(true);
}
