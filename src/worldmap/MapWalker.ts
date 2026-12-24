import { UI_COLORS } from '../ui/theme';
import Phaser from 'phaser';
import {
  pointSegmentDistance,
  sampleWalkPath,
  type PathPoint,
  type WalkSegment,
} from './mapPaths';

export interface MapWalkerCharacter {
  id: string;
  size: readonly [number, number];
}

export interface MapWalkerHost {
  character(): MapWalkerCharacter;
  selectedPosition(): PathPoint;
  restingPosition(): PathPoint;
  markerRadius(): number;
}

export class MapWalker {
  readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly scene: Phaser.Scene;
  private readonly host: MapWalkerHost;
  private tween: Phaser.Tweens.Tween | null = null;

  constructor(scene: Phaser.Scene, host: MapWalkerHost) {
    this.scene = scene;
    this.host = host;
    const character = host.character();
    const container = scene.add.container(0, 0).setDepth(30).setVisible(false);
    const shadowW = Math.max(8, character.size[0] * 0.45);
    const shadow = scene.add.ellipse(0, 0.8, shadowW, 2.6, UI_COLORS.deepPurple, 0.22);
    const sprite = scene.add
      .sprite(0, 0, `${character.id}-side-walk-0`)
      .setOrigin(0.5, 1)
      .setScale(0.45);
    container.add([shadow, sprite]);
    this.container = container;
    this.sprite = sprite;
  }

  stop(): void {
    if (this.tween) {
      this.tween.stop();
      this.tween = null;
    }
    this.sprite.anims.stop();
    this.container.setVisible(false);
  }

  placeBesideCurrent(): void {
    const rest = this.host.restingPosition();
    this.container.setPosition(rest.x, rest.y).setVisible(true);
    const character = this.host.character();
    this.sprite
      .setTexture(`${character.id}-idle-0`)
      .play(`${character.id}-idle`, true)
      .setFlipX(false);
  }

  walk(segments: readonly WalkSegment[]): void {
    const wasVisible = this.container.visible;
    const startX = this.container.x;
    const startY = this.container.y;
    this.stop();
    const rest = this.host.restingPosition();
    const target = this.host.selectedPosition();
    const clearance = this.host.markerRadius() + 6;
    const rawSamples = sampleWalkPath(segments);
    let trim = rawSamples.length - 1;
    while (trim > 0) {
      const cut = rawSamples[trim];
      const farEnough = Math.hypot(cut.x - target.x, cut.y - target.y) >= clearance;
      const clearsTarget =
        pointSegmentDistance(target.x, target.y, cut.x, cut.y, rest.x, rest.y) >= clearance;
      if (farEnough && clearsTarget) break;
      trim--;
    }
    const samples = rawSamples.slice(0, trim + 1).map((point) => ({ x: point.x, y: point.y }));
    const cut = samples[samples.length - 1];
    const finalClears =
      cut !== undefined &&
      pointSegmentDistance(target.x, target.y, cut.x, cut.y, rest.x, rest.y) >= clearance;
    if (!finalClears) {
      const radius = clearance;
      const startAngle = cut ? Math.atan2(cut.y - target.y, cut.x - target.x) : 0;
      const endAngle = Math.atan2(rest.y - target.y, rest.x - target.x);
      let delta = endAngle - startAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const arcSteps = Math.max(4, Math.ceil((Math.abs(delta) * radius) / 5));
      for (let step = 1; step < arcSteps; step++) {
        const angle = startAngle + (delta * step) / arcSteps;
        samples.push({
          x: target.x + Math.cos(angle) * radius,
          y: target.y + Math.sin(angle) * radius,
        });
      }
    }
    samples.push({ x: rest.x, y: rest.y });
    if (samples.length < 2) {
      if (wasVisible) this.placeBesideCurrent();
      return;
    }
    if (wasVisible && Math.hypot(startX - samples[0].x, startY - samples[0].y) > 0.05) {
      samples.unshift({ x: startX, y: startY });
    }
    const cumulative = [0];
    for (let i = 1; i < samples.length; i++) {
      cumulative.push(
        cumulative[i - 1] +
          Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y),
      );
    }
    const total = cumulative[cumulative.length - 1];
    if (total < 1) return;
    const duration = Phaser.Math.Clamp((total / 150) * 1000, 280, 900);
    const state = { t: 0 };
    const first = samples[0];
    let lastX = first.x;
    this.container.setPosition(first.x, first.y).setVisible(true);
    const character = this.host.character();
    this.sprite
      .setTexture(`${character.id}-side-walk-0`)
      .setFlipX(false)
      .play(`${character.id}-walk`, true);
    this.tween = this.scene.tweens.add({
      targets: state,
      t: 1,
      duration,
      ease: 'Sine.inOut',
      onUpdate: () => {
        const targetDistance = state.t * total;
        let index = 1;
        while (index < cumulative.length - 1 && cumulative[index] < targetDistance) index++;
        const start = cumulative[index - 1];
        const end = cumulative[index];
        const ratio = end > start ? (targetDistance - start) / (end - start) : 0;
        const from = samples[index - 1];
        const to = samples[index];
        const x = from.x + (to.x - from.x) * ratio;
        const y = from.y + (to.y - from.y) * ratio;
        if (Math.abs(x - lastX) > 0.05) this.sprite.setFlipX(x < lastX);
        lastX = x;
        this.container.setPosition(x, y);
      },
      onComplete: () => {
        this.tween = null;
        const current = this.host.character();
        this.sprite
          .setTexture(`${current.id}-idle-0`)
          .play(`${current.id}-idle`, true)
          .setFlipX(false);
      },
    });
  }
}
