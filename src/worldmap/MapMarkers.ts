import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { RENDER_SCALE } from '../ui/hiDpi';
import { buildTitleLogo } from '../ui/titleLogo';
import {
  CAMPAIGN_NODES,
  nodeStatus,
  type CampaignNodeStatus,
  type NodeLabelSide,
} from './campaign';
import { CITIES, cityActs, cityStatus } from './cities';
import { cityText, nodeText } from './mapText';


const LABEL_OFFSETS: Readonly<
  Record<NodeLabelSide, (dist: number) => { x: number; y: number; ox: number; oy: number }>
> = {
  below: (dist) => ({ x: 0, y: dist, ox: 0.5, oy: 0 }),
  above: (dist) => ({ x: 0, y: -dist, ox: 0.5, oy: 1 }),
  left: (dist) => ({ x: -dist, y: 0, ox: 1, oy: 0.5 }),
  right: (dist) => ({ x: dist, y: 0, ox: 0, oy: 0.5 }),
};

const CITY_LABEL_POSITIONS: Readonly<
  Record<NodeLabelSide, (bounds: { width: number; height: number }, dist: number) => { x: number; y: number }>
> = {
  below: (bounds, dist) => ({ x: 0, y: dist + bounds.height / 2 }),
  above: (bounds, dist) => ({ x: 0, y: -dist - bounds.height / 2 }),
  left: (bounds, dist) => ({ x: -dist - bounds.width / 2, y: 0 }),
  right: (bounds, dist) => ({ x: dist + bounds.width / 2, y: 0 }),
};

const STAGE_RING_COLORS = [
  UI_COLORS.blue,
  UI_COLORS.orangeDeep,
  UI_COLORS.teal,
  UI_COLORS.green,
  UI_COLORS.pink,
  UI_COLORS.violet,
] as const;

const NODE_KIND_RINGS: Readonly<Partial<Record<'boss' | 'start' | 'ending', number>>> = {
  boss: UI_COLORS.crimson,
  start: UI_COLORS.gold,
  ending: UI_COLORS.gold,
};

const STATUS_FILLS: Readonly<Record<CampaignNodeStatus, number>> = {
  completed: UI_COLORS.gold,
  available: UI_COLORS.ice,
  locked: UI_COLORS.greyPurple,
};

const ACT_LABEL_STYLES: Readonly<
  Record<'selected' | CampaignNodeStatus, { color: string; stroke: string; width: number }>
> = {
  selected: { color: UI_TEXT_COLORS.yellowBright, stroke: UI_TEXT_COLORS.outline, width: 2.5 },
  completed: { color: UI_TEXT_COLORS.outline, stroke: UI_TEXT_COLORS.paper, width: 2 },
  available: { color: UI_TEXT_COLORS.outline, stroke: UI_TEXT_COLORS.paper, width: 2 },
  locked: { color: UI_TEXT_COLORS.markerGrey, stroke: UI_TEXT_COLORS.paper, width: 2 },
};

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
        ? scene.add.ellipse(0, 4, 13, 3, UI_COLORS.outline, 0.22)
        : scene.add.ellipse(0, 9, 22, 6, UI_COLORS.outline, 0.22);
    const badge = scene.add.graphics();
    const pulse = item.kind === 'city' ? scene.add.graphics() : undefined;
    const text = scene.add
      .text(0, 0, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.outline,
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
      const pos = CITY_LABEL_POSITIONS[item.labelSide](titleLogo.getBounds(), 8);
      titleLogo.setPosition(Math.round(pos.x), Math.round(pos.y));
      container.add(titleLogo);
    } else {
      const offset = LABEL_OFFSETS[item.labelSide](10);
      const city = CITIES[this.host.selectedCityIndex()];
      const actId = city.acts[item.index] ?? '';
      label = scene.add
        .text(offset.x, offset.y, nodeText(actId).label, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.outline,
          stroke: UI_TEXT_COLORS.paper,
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
      g.fillStyle(selected ? UI_COLORS.yellowPastel : UI_COLORS.cream, 1);
      g.fillCircle(0, 0, 2.5);
      if (view.pulse) {
        view.pulse.clear();
        view.pulse.fillStyle(selected ? UI_COLORS.markerRed : UI_COLORS.markerGrey, 1);
        view.pulse.fillCircle(0, 0, 4.0);
        if (selected) {
          view.pulse.lineStyle(0.8, UI_COLORS.deepPurple, 0.85);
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

    const kindRing =
      node.kind === 'boss' || node.kind === 'start' || node.kind === 'ending'
        ? NODE_KIND_RINGS[node.kind]
        : undefined;
    const ring =
      kindRing ?? STAGE_RING_COLORS[(node.stageNumber ?? 1) % STAGE_RING_COLORS.length];
    const fill = STATUS_FILLS[status];
    g.fillStyle(UI_COLORS.deepPurple, 0.34);
    g.fillCircle(0.9, 1.7, 10);
    g.fillStyle(ring, 1);
    g.fillCircle(0, 0, 9.4);
    g.fillStyle(fill, 1);
    g.fillCircle(0, 0, 7.2);

    if (node.kind === 'boss') {
      g.fillStyle(UI_COLORS.wineDark, 1);
      g.fillRect(-6, -12, 12, 4);
      g.fillRect(-7, -16, 3, 4);
      g.fillRect(-2, -18, 4, 6);
      g.fillRect(4, -16, 3, 4);
      g.fillStyle(UI_COLORS.gold, 1);
      g.fillRect(-5, -11, 10, 2);
      g.fillRect(-6, -15, 2, 3);
      g.fillRect(-1, -17, 2, 5);
      g.fillRect(5, -15, 2, 3);
      g.fillStyle(UI_COLORS.teal, 1);
      g.fillRect(-1, -10, 2, 2);
    }

    if (selected) {
      g.lineStyle(1.4, UI_COLORS.highlightYellow, 1);
      g.strokeCircle(0, 0, 10.6);
    }

    if (status === 'locked') {
      view.text.setText('');
      g.fillStyle(UI_COLORS.purpleDark, 1);
      g.fillRect(-4, -1, 8, 6);
      g.fillRect(-3, -4, 2, 3);
      g.fillRect(1, -4, 2, 3);
      g.fillRect(-1, -5, 2, 1);
      g.fillStyle(UI_COLORS.parchment, 1);
      g.fillRect(-1, 1, 2, 2);
    } else if (node.kind === 'start' || node.kind === 'ending') {
      view.text.setFontSize(9 * RENDER_SCALE).setText('♥').setColor(UI_TEXT_COLORS.heartRed);
    } else {
      view.text.setFontSize(8 * RENDER_SCALE).setText(String(node.stageNumber ?? '')).setColor(UI_TEXT_COLORS.deepPurple);
    }

    if (view.label) {
      const style = ACT_LABEL_STYLES[selected ? 'selected' : status];
      view.label.setColor(style.color).setStroke(style.stroke, style.width);
    }

    if (status === 'available' && !selected) {
      g.lineStyle(1.2, UI_COLORS.teal, 0.9);
      g.strokeCircle(0, 0, 10.2);
    }
  }
}
