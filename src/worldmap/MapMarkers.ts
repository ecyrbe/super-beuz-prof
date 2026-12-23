import Phaser from 'phaser';
import { RENDER_SCALE } from '../ui/hiDpi';
import { buildTitleLogo } from '../ui/titleLogo';
import { CAMPAIGN_NODES, nodeStatus, type NodeLabelSide } from './campaign';
import { CITIES, cityActs, cityStatus } from './cities';
import { cityText, nodeText } from './mapText';

const FONT_SANS = 'Verdana, Geneva, sans-serif';

function labelOffset(
  side: NodeLabelSide,
  dist: number,
): { x: number; y: number; ox: number; oy: number } {
  if (side === 'below') return { x: 0, y: dist, ox: 0.5, oy: 0 };
  if (side === 'above') return { x: 0, y: -dist, ox: 0.5, oy: 1 };
  if (side === 'left') return { x: -dist, y: 0, ox: 1, oy: 0.5 };
  return { x: dist, y: 0, ox: 0, oy: 0.5 };
}

export interface MapMarkerView {
  kind: 'city' | 'act';
  index: number;
  x: number;
  y: number;
  container: Phaser.GameObjects.Container;
  badge: Phaser.GameObjects.Graphics;
  pulse?: Phaser.GameObjects.Graphics;
  pulseTween?: Phaser.Tweens.Tween | null;
  text: Phaser.GameObjects.Text;
  label: Phaser.GameObjects.Text | null;
  titleLogo?: Phaser.GameObjects.Container;
  labelTweens: Phaser.Tweens.Tween[];
}

export interface MapMarkerItem {
  kind: 'city' | 'act';
  index: number;
  x: number;
  y: number;
  labelSide: NodeLabelSide;
}

export interface MapMarkerHost {
  mode(): 'france' | 'city';
  selectedCityIndex(): number;
  selectedActIndex(): number;
  completedStages(): readonly string[];
  canInteract(): boolean;
  select(kind: 'city' | 'act', index: number): void;
  activate(): void;
}

export class MapMarkers {
  readonly views: MapMarkerView[] = [];
  private readonly scene: Phaser.Scene;
  private readonly host: MapMarkerHost;

  constructor(scene: Phaser.Scene, host: MapMarkerHost) {
    this.scene = scene;
    this.host = host;
  }

  clear(): void {
    for (const view of this.views) {
      for (const tween of view.labelTweens) tween.stop();
      view.pulseTween?.stop();
      view.pulseTween = null;
      view.container.destroy(true);
    }
    this.views.length = 0;
  }

  refreshAll(): void {
    for (const view of this.views) this.refreshView(view);
  }

  create(item: MapMarkerItem): void {
    const scene = this.scene;
    const container = scene.add.container(item.x, item.y).setDepth(10);
    const shadow =
      item.kind === 'city'
        ? scene.add.ellipse(0, 4, 13, 3, 0x2b2140, 0.22)
        : scene.add.ellipse(0, 9, 22, 6, 0x2b2140, 0.22);
    const badge = scene.add.graphics();
    const pulse = item.kind === 'city' ? scene.add.graphics() : undefined;
    const text = scene.add
      .text(0, 0, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#2b2140',
      })
      .setOrigin(0.5);
    container.add(pulse ? [shadow, pulse, badge, text] : [shadow, badge, text]);
    const labelTweens: Phaser.Tweens.Tween[] = [];
    let label: Phaser.GameObjects.Text | null = null;
    let titleLogo: Phaser.GameObjects.Container | undefined;

    if (item.kind === 'city') {
      const cityId = CITIES[item.index].id;
      const name = cityText(cityId).name;
      titleLogo = buildTitleLogo(scene, name, 7, 1.3, 0, 0, {
        maxWidth: cityId === 'bourg' ? 64 : 74,
        tweenSink: labelTweens,
        colorOffset: item.index * 3,
      });
      const bounds = titleLogo.getBounds();
      const dist = 8;
      let lx = 0;
      let ly = 0;
      if (item.labelSide === 'below') {
        ly = dist + bounds.height / 2;
      } else if (item.labelSide === 'above') {
        ly = -dist - bounds.height / 2;
      } else if (item.labelSide === 'left') {
        lx = -dist - bounds.width / 2;
      } else {
        lx = dist + bounds.width / 2;
      }
      titleLogo.setPosition(Math.round(lx), Math.round(ly));
      container.add(titleLogo);
    } else {
      const offset = labelOffset(item.labelSide, 10);
      const city = CITIES[this.host.selectedCityIndex()];
      const actId = city.acts[item.index] ?? '';
      label = scene.add
        .text(offset.x, offset.y, nodeText(actId).label, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          fontStyle: 'bold',
          color: '#2b2140',
          stroke: '#fbf8f0',
          strokeThickness: 2,
        })
        .setOrigin(offset.ox, offset.oy);
      container.add(label);
    }

    const zone =
      item.kind === 'city'
        ? scene.add.zone(0, 1, 24, 22)
        : scene.add.zone(0, 1, 44, 36);
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (this.host.canInteract()) this.host.select(item.kind, item.index);
    });
    zone.on('pointerdown', () => {
      if (!this.host.canInteract()) return;
      this.host.select(item.kind, item.index);
      this.host.activate();
    });
    container.add(zone);

    this.views.push({
      kind: item.kind,
      index: item.index,
      x: item.x,
      y: item.y,
      container,
      badge,
      pulse,
      pulseTween: null,
      text,
      label,
      titleLogo,
      labelTweens,
    });
  }

  private refreshView(view: MapMarkerView): void {
    const g = view.badge;
    g.clear();
    const completed = this.host.completedStages();

    if (view.kind === 'city') {
      const city = CITIES[view.index];
      const status = cityStatus(city, completed);
      const selected =
        this.host.mode() === 'france' && view.index === this.host.selectedCityIndex();
      g.fillStyle(selected ? 0xffe9a8 : 0xfff6d8, 1);
      g.fillCircle(0, 0, 2.5);
      if (view.pulse) {
        view.pulse.clear();
        view.pulse.fillStyle(selected ? 0xe63946 : 0x6f7890, 1);
        view.pulse.fillCircle(0, 0, 4.0);
        if (selected) {
          view.pulse.lineStyle(0.8, 0x1f1830, 0.85);
          view.pulse.strokeCircle(0, 0, 4.0);
          if (!view.pulseTween) {
            view.pulse.setScale(1);
            view.pulseTween = this.scene.tweens.add({
              targets: view.pulse,
              scaleX: 1.18,
              scaleY: 1.18,
              duration: 680,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          }
        } else {
          view.pulseTween?.stop();
          view.pulseTween = null;
          view.pulse.setScale(1);
        }
      }
      view.text.setText('');
      if (view.titleLogo) {
        view.titleLogo.setAlpha(status === 'locked' && !selected ? 0.62 : 1);
        view.titleLogo.setScale(selected ? 1.07 : 1);
      }
      return;
    }

    const city = CITIES[this.host.selectedCityIndex()];
    const act = cityActs(city)[view.index];
    const node = act.node;
    const status = nodeStatus(act.globalIndex, CAMPAIGN_NODES, completed);
    const selected =
      this.host.mode() === 'city' && view.index === this.host.selectedActIndex();

    const stageRings = [0x58a6ff, 0xff8a3d, 0x45d9c8, 0x4fd67f, 0xff6fb0, 0xb48cff];
    const ring =
      node.kind === 'boss'
        ? 0xe02358
        : node.kind === 'start' || node.kind === 'ending'
          ? 0xffd95e
          : stageRings[(node.stageNumber ?? 1) % stageRings.length];
    const fill =
      status === 'completed'
        ? 0xffd95e
        : status === 'available'
          ? 0xe6fbff
          : 0x8b86a8;
    g.fillStyle(0x1f1830, 0.34);
    g.fillCircle(0.9, 1.7, 10);
    g.fillStyle(ring, 1);
    g.fillCircle(0, 0, 9.4);
    g.fillStyle(fill, 1);
    g.fillCircle(0, 0, 7.2);

    if (node.kind === 'boss') {
      g.fillStyle(0x5b1638, 1);
      g.fillRect(-6, -12, 12, 4);
      g.fillRect(-7, -16, 3, 4);
      g.fillRect(-2, -18, 4, 6);
      g.fillRect(4, -16, 3, 4);
      g.fillStyle(0xffd95e, 1);
      g.fillRect(-5, -11, 10, 2);
      g.fillRect(-6, -15, 2, 3);
      g.fillRect(-1, -17, 2, 5);
      g.fillRect(5, -15, 2, 3);
      g.fillStyle(0x45d9c8, 1);
      g.fillRect(-1, -10, 2, 2);
    }

    if (selected) {
      g.lineStyle(1.4, 0xfff27a, 1);
      g.strokeCircle(0, 0, 10.6);
    }

    if (status === 'locked') {
      view.text.setText('');
      g.fillStyle(0x39324f, 1);
      g.fillRect(-4, -1, 8, 6);
      g.fillRect(-3, -4, 2, 3);
      g.fillRect(1, -4, 2, 3);
      g.fillRect(-1, -5, 2, 1);
      g.fillStyle(0xd6d1c3, 1);
      g.fillRect(-1, 1, 2, 2);
    } else if (node.kind === 'start' || node.kind === 'ending') {
      view.text.setFontSize(9 * RENDER_SCALE).setText('♥').setColor('#a21440');
    } else {
      view.text.setFontSize(8 * RENDER_SCALE).setText(String(node.stageNumber ?? '')).setColor('#1f1830');
    }

    if (view.label) {
      if (selected) {
        view.label.setColor('#ffe45c').setStroke('#2b2140', 2.5);
      } else if (status === 'locked') {
        view.label.setColor('#6f7890').setStroke('#fbf8f0', 2);
      } else {
        view.label.setColor('#2b2140').setStroke('#fbf8f0', 2);
      }
    }

    if (status === 'available' && !selected) {
      g.lineStyle(1.2, 0x45d9c8, 0.9);
      g.strokeCircle(0, 0, 10.2);
    }
  }
}
