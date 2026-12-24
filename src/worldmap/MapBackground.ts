import { UI_COLORS } from '../ui/theme';
import Phaser from 'phaser';
import { MAP_BG_TEXTURE, MAP_WAVE_MARKS } from '../art/mapArt';
import { VIEW_H, VIEW_W } from '../config/constants';
import { drawMapWaves } from './mapWaves';
import type { CityDef } from './cities';

const CITY_ZOOM = 2.8;
const CITY_ZOOM_TARGET_X = 116;
const CITY_ZOOM_TARGET_Y = 112;

export class MapBackground {
  private readonly scene: Phaser.Scene;
  private readonly bg: Phaser.GameObjects.Image;
  private readonly bgDim: Phaser.GameObjects.Graphics;
  private readonly waves: Phaser.GameObjects.Graphics;
  private readonly overviewScale: number;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.textures.get(MAP_BG_TEXTURE).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.bg = scene.add
      .image(0, 0, MAP_BG_TEXTURE)
      .setOrigin(0, 0)
      .setDisplaySize(VIEW_W, VIEW_H)
      .setDepth(-10);
    this.overviewScale = this.bg.scaleX;
    this.bgDim = scene.add.graphics().setDepth(-9).setAlpha(0);
    this.bgDim.fillStyle(UI_COLORS.mapDim, 0.14);
    this.bgDim.fillRect(0, 0, VIEW_W, VIEW_H);
    this.waves = scene.add.graphics().setDepth(-9.5);
  }

  update(timeMs: number): void {
    const zoom = this.bg.scaleX / this.overviewScale;
    this.waves.setPosition(this.bg.x, this.bg.y).setScale(zoom);
    drawMapWaves(this.waves, MAP_WAVE_MARKS, timeMs);
  }

  animate(city: CityDef | null, instant = false): void {
    const targetScale = this.overviewScale * (city ? CITY_ZOOM : 1);
    const targetX = city ? CITY_ZOOM_TARGET_X - city.x * CITY_ZOOM : 0;
    const targetY = city ? CITY_ZOOM_TARGET_Y - city.y * CITY_ZOOM : 0;
    this.scene.tweens.killTweensOf(this.bg);
    this.scene.tweens.killTweensOf(this.bgDim);
    if (instant) {
      this.bg.setScale(targetScale).setPosition(targetX, targetY);
      this.bgDim.setAlpha(city ? 1 : 0);
      return;
    }
    this.scene.tweens.add({
      targets: this.bg,
      scaleX: targetScale,
      scaleY: targetScale,
      x: targetX,
      y: targetY,
      duration: 420,
      ease: 'Cubic.easeInOut',
    });
    this.scene.tweens.add({
      targets: this.bgDim,
      alpha: city ? 1 : 0,
      duration: 300,
    });
  }
}
