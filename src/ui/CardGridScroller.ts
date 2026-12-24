import { UI_COLORS } from './theme';
import Phaser from 'phaser';
import { VIEW_W } from '../config/constants';

export interface CardGridConfig {
  cols: number;
  cardWidth: number;
  cardHeight: number;
  gapX: number;
  gapY: number;
  gridTop: number;
  gridBottom: number;
  rowPadTop: number;
  wheelFactor: number;
}

export interface GridScrollItem {
  container: Phaser.GameObjects.Container;
  baseY: number;
}

export interface CardGridCallbacks {
  isBlocked: () => boolean;
  onChange: () => void;
}

export class CardGridScroller {
  readonly mask: Phaser.Display.Masks.GeometryMask;
  private readonly scene: Phaser.Scene;
  private readonly config: CardGridConfig;
  private readonly callbacks: CardGridCallbacks;
  private readonly maskShape: Phaser.GameObjects.Graphics;
  private readonly scrollBar: Phaser.GameObjects.Graphics;
  private readonly gridX: number;
  private readonly rowStep: number;
  private readonly visibleRows: number;
  private readonly contentBottom: number;
  private readonly minScroll: number;
  private readonly cardCount: number;
  private readonly onWheel: (
    pointer: Phaser.Input.Pointer,
    objects: unknown[],
    dx: number,
    dy: number,
  ) => void;
  private scrollY = 0;
  private wheelAccum = 0;

  constructor(
    scene: Phaser.Scene,
    cardCount: number,
    config: CardGridConfig,
    callbacks: CardGridCallbacks,
  ) {
    this.scene = scene;
    this.config = config;
    this.callbacks = callbacks;
    this.cardCount = cardCount;
    const total = config.cols * config.cardWidth + (config.cols - 1) * config.gapX;
    this.gridX = Math.round((VIEW_W - total) / 2);
    this.rowStep = config.cardHeight + config.gapY;
    this.visibleRows = Math.max(
      1,
      Math.floor((config.gridBottom - config.gridTop) / this.rowStep),
    );
    const rows = Math.ceil(cardCount / config.cols);
    const lastBaseY =
      config.gridTop + config.rowPadTop + Math.max(0, rows - 1) * this.rowStep;
    this.contentBottom = lastBaseY + config.cardHeight;
    this.minScroll = -Math.max(0, rows - this.visibleRows) * this.rowStep;

    const maskShape = scene.make.graphics({}, false);
    maskShape.fillStyle(UI_COLORS.white, 1);
    maskShape.fillRect(0, config.gridTop, VIEW_W, config.gridBottom - config.gridTop);
    this.maskShape = maskShape;
    this.mask = maskShape.createGeometryMask();
    this.scrollBar = scene.add.graphics().setDepth(48);

    this.onWheel = (_pointer, _objects, _dx, dy) => {
      if (this.callbacks.isBlocked() || dy === 0) return;
      this.wheelAccum += -dy * this.config.wheelFactor;
      if (Math.abs(this.wheelAccum) >= this.rowStep / 2) {
        this.scrollBy(Math.sign(this.wheelAccum) * this.rowStep);
        this.wheelAccum = 0;
      }
    };
    scene.input.on('wheel', this.onWheel);
  }

  get scrollOffset(): number {
    return this.scrollY;
  }

  position(index: number): { x: number; y: number } {
    const col = index % this.config.cols;
    const row = Math.floor(index / this.config.cols);
    return {
      x: this.gridX + col * (this.config.cardWidth + this.config.gapX),
      y: this.config.gridTop + this.config.rowPadTop + row * this.rowStep,
    };
  }

  ensureVisible(row: number): void {
    const totalRows = Math.ceil(this.cardCount / this.config.cols);
    const maxScrollRow = Math.max(0, totalRows - this.visibleRows);
    let topRow = Math.round(-this.scrollY / this.rowStep);
    if (row < topRow) topRow = row;
    else if (row >= topRow + this.visibleRows) topRow = row - this.visibleRows + 1;
    topRow = Phaser.Math.Clamp(topRow, 0, maxScrollRow);
    this.scrollY = -topRow * this.rowStep;
  }

  scrollBy(delta: number): void {
    if (this.minScroll >= 0) return;
    const next = Phaser.Math.Clamp(this.scrollY + delta, this.minScroll, 0);
    const snapped = Phaser.Math.Clamp(Math.round(next / this.rowStep) * this.rowStep, this.minScroll, 0);
    if (snapped === this.scrollY) return;
    this.scrollY = snapped;
    this.callbacks.onChange();
    this.drawScrollbar();
  }

  applyPositions(items: readonly GridScrollItem[], selected: number): void {
    items.forEach((item, index) => {
      const targetY = item.baseY + this.scrollY - (index === selected ? 2 : 0);
      if (item.container.y !== targetY) {
        this.scene.tweens.killTweensOf(item.container);
        item.container.setY(targetY);
      }
    });
  }

  drawScrollbar(): void {
    const g = this.scrollBar;
    g.clear();
    if (this.minScroll >= 0) return;
    const config = this.config;
    const trackX = VIEW_W - 5;
    const trackY = config.gridTop + 2;
    const trackH = config.gridBottom - config.gridTop - 4;
    const firstTop = config.gridTop + config.rowPadTop;
    const contentH = Math.max(1, this.contentBottom - firstTop);
    const thumbH = Math.max(16, (trackH * trackH) / contentH);
    const progress = -this.scrollY / -this.minScroll;
    const thumbY = trackY + (trackH - thumbH) * Phaser.Math.Clamp(progress, 0, 1);
    g.fillStyle(UI_COLORS.panel, 0.72);
    g.fillRoundedRect(trackX, trackY, 3, trackH, 1.5);
    g.fillStyle(UI_COLORS.gold, 0.9);
    g.fillRoundedRect(trackX, thumbY, 3, thumbH, 1.5);
  }

  dispose(): void {
    this.scene.input.off('wheel', this.onWheel);
    this.mask.destroy();
    this.maskShape.destroy();
    this.scrollBar.destroy();
  }
}
