import Phaser from 'phaser';
import { MAP_BG_TEXTURE, MAP_WAVE_MARKS } from '../art/mapArt';
import { CHARACTERS } from '../art/sprites';
import { VIEW_H, VIEW_W } from '../config/constants';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { ENDING_CUTSCENE_ID, getCutscene, introCutsceneId } from '../cutscenes';
import { fr } from '../i18n/fr';
import { levelCollectibleTotal } from '../levels/collectibles';
import { getLevel } from '../levels/stages';
import {
  completeStage,
  loadSave,
  markStarted,
  writeSave,
  type SaveData,
} from '../systems/SaveSystem';
import { drawPixelPanel } from '../ui/panels';
import {
  CAMPAIGN_NODES,
  completedStageCount,
  defaultFocusIndex,
  isNodeCompleted,
  isNodeUnlocked,
  isPlayableNode,
  nodeStatus,
  stageCount,
  type NodeLabelSide,
} from '../worldmap/campaign';
import {
  CITIES,
  CITY_ROUTE,
  cityActs,
  cityById,
  cityOfAct,
  cityStatus,
  defaultActIndex,
  routeSegmentState,
  type CityDef,
  type CityId,
  type CityStatus,
} from '../worldmap/cities';
import { formatStageCopies, formatStageScore, formatStageTime } from '../worldmap/records';
import { pickSpatialNeighbor, type SpatialDirection } from '../worldmap/navigation';
import { buildTitleLogo } from '../ui/titleLogo';
import { setRoute } from '../ui/routes';

const FONT_SANS = 'Verdana, Geneva, sans-serif';

const TOP_BAR_H = 18;
const PANEL_X = 244;
const PANEL_Y = 24;
const PANEL_W = 134;
const PANEL_H = 186;
const PANEL_CENTER = PANEL_X + PANEL_W / 2;

const CITY_ZOOM = 2.8;
const CITY_ZOOM_TARGET_X = 116;
const CITY_ZOOM_TARGET_Y = 112;

const CITY_SEGMENT_OFFSETS: Readonly<Record<string, readonly [number, number]>> = {
  'bourg->lyon': [10, 6],
  'lyon->paris': [-14, 0],
  'paris->nantes': [0, -12],
  'nantes->chateaubriant': [12, 0],
  'chateaubriant->bourg': [0, 30],
};

type NodeText = { label: string; title: string; desc: string };
type CityText = { name: string; desc: string };

function nodeText(nodeId: string): NodeText {
  const nodes = fr.worldmap.nodes as Record<string, NodeText>;
  return nodes[nodeId] ?? { label: nodeId, title: nodeId, desc: '' };
}

function cityText(cityId: CityId): CityText {
  const cities = fr.worldmap.cities as Record<string, CityText>;
  return cities[cityId] ?? { name: cityId, desc: '' };
}

function cityStatusWord(status: CityStatus): string {
  switch (status) {
    case 'completed':
      return fr.worldmap.statusCompleted;
    case 'in_progress':
      return fr.worldmap.statusInProgress;
    case 'available':
      return fr.worldmap.statusAvailable;
    case 'locked':
      return fr.worldmap.statusLocked;
  }
}

function cityStatusColor(status: CityStatus): string {
  if (status === 'completed') return '#3ddc84';
  if (status === 'locked') return '#9aa3b8';
  return '#ffd95e';
}

function labelOffset(
  side: NodeLabelSide,
  dist: number,
): { x: number; y: number; ox: number; oy: number } {
  if (side === 'below') return { x: 0, y: dist, ox: 0.5, oy: 0 };
  if (side === 'above') return { x: 0, y: -dist, ox: 0.5, oy: 1 };
  if (side === 'left') return { x: -dist, y: 0, ox: 1, oy: 0.5 };
  return { x: dist, y: 0, ox: 0, oy: 0.5 };
}

interface MapItemView {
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

interface MapKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

interface MapData {
  focusStageId?: string;
}

export class WorldMapScene extends Phaser.Scene {
  private save!: SaveData;
  private mode: 'france' | 'city' = 'france';
  private selectedCityIndex = 0;
  private selectedActIndex = 0;
  private views: MapItemView[] = [];
  private keys!: MapKeys;
  private pathG!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Container;
  private markerRing!: Phaser.GameObjects.Graphics;
  private markerArrow!: Phaser.GameObjects.Graphics;
  private bg!: Phaser.GameObjects.Image;
  private overviewScale = 0.25;
  private bgDim!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.Graphics;
  private titleText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private infoBadge!: Phaser.GameObjects.Text;
  private infoStatus!: Phaser.GameObjects.Text;
  private infoTitle!: Phaser.GameObjects.Text;
  private infoDesc!: Phaser.GameObjects.Text;
  private infoActs!: Phaser.GameObjects.Text;
  private infoRecordsRule!: Phaser.GameObjects.Rectangle;
  private infoRecords!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private endingOpen = false;
  private transitioning = false;
  private cityTitleLogo: Phaser.GameObjects.Container | null = null;
  private cityTitleTweens: Phaser.Tweens.Tween[] = [];
  private cityTitleId: CityId | null = null;

  constructor() {
    super('WorldMapScene');
  }

  create(data: MapData = {}): void {
    setRoute('map');
    this.save = loadSave();
    if (!this.save.started) {
      this.save = markStarted(this.save);
      writeSave(this.save);
    }
    this.views = [];
    this.endingOpen = false;
    this.transitioning = false;
    this.cityTitleLogo = null;
    this.cityTitleTweens = [];
    this.cityTitleId = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clearCityTitleLogo());
    this.mode = 'france';
    this.selectedCityIndex = 0;
    this.selectedActIndex = 0;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor('#83bdd5');
    this.textures.get(MAP_BG_TEXTURE).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.bg = this.add
      .image(0, 0, MAP_BG_TEXTURE)
      .setOrigin(0, 0)
      .setDisplaySize(VIEW_W, VIEW_H)
      .setDepth(-10);
    this.overviewScale = this.bg.scaleX;
    this.bgDim = this.add.graphics().setDepth(-9).setAlpha(0);
    this.bgDim.fillStyle(0x1b1440, 0.14);
    this.bgDim.fillRect(0, 0, VIEW_W, VIEW_H);
    this.waves = this.add.graphics().setDepth(-9.5);

    this.pathG = this.add.graphics().setDepth(2);
    this.buildMarker();
    this.buildHud();
    this.setupKeys();

    const focus = data.focusStageId ? cityOfAct(data.focusStageId) : null;
    if (focus) {
      this.mode = 'city';
      this.selectedCityIndex = focus.cityIndex;
      this.selectedActIndex = focus.actIndex;
    } else {
      const focusActId =
        CAMPAIGN_NODES[defaultFocusIndex(CAMPAIGN_NODES, this.save.completedStages)].id;
      const location = cityOfAct(focusActId);
      this.selectedCityIndex = location ? location.cityIndex : 0;
      this.selectedActIndex = 0;
    }

    this.rebuildForMode();
    this.animateBackground(this.mode === 'city' ? CITIES[this.selectedCityIndex] : null, true);
    this.cameras.main.fadeIn(260, 13, 17, 26);
  }

  update(time: number, delta: number): void {
    void delta;
    this.updateWaves(time);
    const pressed = (list: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      list.some((key) => Phaser.Input.Keyboard.JustDown(key));

    if (this.endingOpen) {
      if (pressed(this.keys.confirm) || pressed(this.keys.back)) {
        this.endingOpen = false;
        setRoute('menu');
        this.scene.start('TitleScene');
      }
      return;
    }
    if (this.transitioning) return;

    if (pressed(this.keys.back)) {
      if (this.mode === 'city') {
        this.exitCity();
        return;
      }
      this.transitioning = true;
      setRoute('menu');
      this.cameras.main.fadeOut(180, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('TitleScene');
      });
      return;
    }

    if (this.mode === 'france') {
      const direction: SpatialDirection | null = pressed(this.keys.left)
        ? 'left'
        : pressed(this.keys.right)
          ? 'right'
          : pressed(this.keys.up)
            ? 'up'
            : pressed(this.keys.down)
              ? 'down'
              : null;
      if (direction) {
        this.navigateCities(direction);
        return;
      }
      if (pressed(this.keys.confirm)) {
        this.activate();
      }
      return;
    }

    const actCount = CITIES[this.selectedCityIndex].acts.length;
    if (pressed(this.keys.left) || pressed(this.keys.up)) {
      this.selectItem('act', Math.max(0, this.selectedActIndex - 1));
    } else if (pressed(this.keys.right) || pressed(this.keys.down)) {
      this.selectItem('act', Math.min(actCount - 1, this.selectedActIndex + 1));
    } else if (pressed(this.keys.confirm)) {
      this.activate();
    }
  }

  private navigateCities(direction: SpatialDirection): void {
    const points = CITIES.map((city, index) => ({ index, x: city.x, y: city.y }));
    const nextIndex = pickSpatialNeighbor(points, this.selectedCityIndex, direction);
    if (nextIndex === null || nextIndex === this.selectedCityIndex) return;
    this.selectItem('city', nextIndex);
  }


  private updateWaves(timeMs: number): void {
    const g = this.waves;
    if (!g) return;
    const zoom = this.bg.scaleX / this.overviewScale;
    g.setPosition(this.bg.x, this.bg.y).setScale(zoom);
    g.clear();
    const t = timeMs / 1000;
    const segments = 6;
    for (const wave of MAP_WAVE_MARKS) {
      const phase = wave.phase;
      const drift = Math.sin(t * 0.85 + phase) * 1.8;
      const bob = Math.sin(t * 1.8 + phase * 1.2) * 1.0;
      const crest = wave.height * (0.85 + 0.15 * Math.sin(t * 2.2 + phase * 0.8));
      const alpha = 0.28 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.5 + phase));
      g.lineStyle(0.8, 0xffffff, alpha);
      g.beginPath();
      const ox = wave.x + drift;
      const oy = wave.y + bob;
      g.moveTo(ox, oy);
      for (let i = 1; i <= segments; i++) {
        const u = i / segments;
        g.lineTo(ox + wave.width * u, oy - Math.sin(Math.PI * u) * crest);
      }
      g.strokePath();
    }
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      up: [add('UP'), add('W'), add('Z')],
      down: [add('DOWN'), add('S')],
      confirm: [add('ENTER'), add('SPACE')],
      back: [add('ESC'), add('BACKSPACE')],
    };
  }

  private animateBackground(city: CityDef | null, instant = false): void {
    const targetScale = this.overviewScale * (city ? CITY_ZOOM : 1);
    const targetX = city ? CITY_ZOOM_TARGET_X - city.x * CITY_ZOOM : 0;
    const targetY = city ? CITY_ZOOM_TARGET_Y - city.y * CITY_ZOOM : 0;
    this.tweens.killTweensOf(this.bg);
    this.tweens.killTweensOf(this.bgDim);
    if (instant) {
      this.bg.setScale(targetScale).setPosition(targetX, targetY);
      this.bgDim.setAlpha(city ? 1 : 0);
      return;
    }
    this.tweens.add({
      targets: this.bg,
      scaleX: targetScale,
      scaleY: targetScale,
      x: targetX,
      y: targetY,
      duration: 420,
      ease: 'Cubic.easeInOut',
    });
    this.tweens.add({
      targets: this.bgDim,
      alpha: city ? 1 : 0,
      duration: 300,
    });
  }

  private buildMarker(): void {
    const marker = this.add.container(0, 0).setDepth(25);
    this.markerRing = this.add.graphics();
    this.markerArrow = this.add.graphics();
    marker.add([this.markerRing, this.markerArrow]);
    this.tweens.add({
      targets: this.markerRing,
      scaleX: 1.12,
      scaleY: 1.12,
      alpha: 0.55,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: this.markerArrow,
      y: -1.5,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.marker = marker;
  }

  private styleMarker(): void {
    const ring = this.markerRing;
    const arrow = this.markerArrow;
    ring.clear();
    ring.setVisible(this.mode !== 'france');
    arrow.clear();
    arrow.setVisible(this.mode !== 'france');
    if (this.mode !== 'france') {
      ring.lineStyle(2.2, 0x2b2140, 0.75);
      ring.strokeCircle(0, 0, 13);
      ring.lineStyle(1.4, 0xffd95e, 1);
      ring.strokeCircle(0, 0, 11);
      arrow.fillStyle(0x2b2140, 1);
      arrow.fillTriangle(-5, -40, 5, -40, 0, -31);
      arrow.fillStyle(0xffd95e, 1);
      arrow.fillTriangle(-3, -38, 3, -38, 0, -32);
    }
  }

  private buildHud(): void {
    const top = this.add.graphics().setDepth(100);
    top.fillStyle(0x241b4d, 0.95);
    top.fillRect(0, 0, VIEW_W, TOP_BAR_H);
    const rainbow = [0xff5a5a, 0xffd95e, 0x4fd67f, 0x58a6ff, 0xff8a3d, 0xff6fb0, 0x45d9c8];
    const stripW = VIEW_W / rainbow.length;
    rainbow.forEach((color, index) => {
      top.fillStyle(color, 0.95);
      top.fillRect(Math.floor(index * stripW), TOP_BAR_H, Math.ceil(stripW), 1.5);
    });

    this.titleText = this.add
      .text(8, TOP_BAR_H / 2, fr.worldmap.title, {
        fontFamily: FONT_SANS,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffd95e',
      })
      .setOrigin(0, 0.5)
      
      .setDepth(101);

    this.progressText = this.add
      .text(VIEW_W - 8, TOP_BAR_H / 2, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#fff6d8',
      })
      .setOrigin(1, 0.5)
      
      .setDepth(101);

    const panel = this.add.graphics().setDepth(100);
    drawPixelPanel(panel, PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

    this.infoBadge = this.add
      .text(PANEL_X + 8, PANEL_Y + 12, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#ff9ab5',
      })
      .setOrigin(0, 0.5)
      
      .setDepth(101);

    this.infoStatus = this.add
      .text(PANEL_X + PANEL_W - 8, PANEL_Y + 12, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#ffd95e',
      })
      .setOrigin(1, 0.5)
      
      .setDepth(101);

    this.add
      .rectangle(PANEL_CENTER, PANEL_Y + 21, PANEL_W - 16, 1, 0xffd95e, 0.4)
      .setOrigin(0.5)
      
      .setDepth(101);

    this.infoTitle = this.add
      .text(PANEL_X + 8, PANEL_Y + 27, '', {
        fontFamily: FONT_SANS,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff6d8',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      
      .setDepth(101);

    this.infoDesc = this.add
      .text(PANEL_X + 8, PANEL_Y + 52, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: '#fff6d8',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      
      .setDepth(101);

    this.infoActs = this.add
      .text(PANEL_X + 8, PANEL_Y + 100, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: '#c5ecff',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      
      .setDepth(101);

    this.infoRecordsRule = this.add
      .rectangle(PANEL_CENTER, PANEL_Y + 120, PANEL_W - 16, 1, 0xffd95e, 0.35)
      .setOrigin(0.5)
      .setDepth(101)
      .setVisible(false);

    this.infoRecords = this.add
      .text(PANEL_X + 8, PANEL_Y + 125, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#ffd95e',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setDepth(101)
      .setVisible(false);

    this.hintText = this.add
      .text(PANEL_CENTER, PANEL_Y + PANEL_H - 8, fr.worldmap.navHintOverview, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: '#c3cde8',
        align: 'center',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 1)
      
      .setDepth(101);
  }

  private rebuildForMode(): void {
    for (const view of this.views) {
      for (const tween of view.labelTweens) tween.stop();
      view.pulseTween?.stop();
      view.pulseTween = null;
      view.container.destroy(true);
    }
    this.views = [];
    this.pathG.clear();
    this.styleMarker();

    interface ItemDef {
      kind: 'city' | 'act';
      index: number;
      x: number;
      y: number;
      labelSide: NodeLabelSide;
    }
    const items: ItemDef[] = [];

    if (this.mode === 'france') {
      CITIES.forEach((city, index) => {
        items.push({
          kind: 'city',
          index,
          x: city.x,
          y: city.y,
          labelSide: city.labelSide ?? 'below',
        });
      });
      this.drawOverviewRoute();
    } else {
      const city = CITIES[this.selectedCityIndex];
      const acts = cityActs(city);
      acts.forEach((act, actIndex) => {
        items.push({
          kind: 'act',
          index: actIndex,
          x: act.node.x,
          y: act.node.y,
          labelSide: act.node.labelSide ?? 'below',
        });
      });
      this.drawCityActPath(city);
    }

    for (const item of items) this.createMarkerView(item);
    const pos = this.selectedPosition();
    this.marker.setPosition(pos.x, pos.y);
    for (const view of this.views) this.refreshView(view);
    this.refreshInfo();
  }

  private createMarkerView(item: {
    kind: 'city' | 'act';
    index: number;
    x: number;
    y: number;
    labelSide: NodeLabelSide;
  }): void {
    const container = this.add.container(item.x, item.y).setDepth(10);
    const shadow =
      item.kind === 'city'
        ? this.add.ellipse(0, 4, 13, 3, 0x2b2140, 0.22)
        : this.add.ellipse(0, 9, 22, 6, 0x2b2140, 0.22);
    const badge = this.add.graphics();
    const pulse = item.kind === 'city' ? this.add.graphics() : undefined;
    const text = this.add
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
      titleLogo = buildTitleLogo(this, name, 7, 1.3, 0, 0, {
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
      label = this.add
        .text(offset.x, offset.y, nodeText(this.selectedActId(item.index)).label, {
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
        ? this.add.zone(0, 1, 24, 22)
        : this.add.zone(0, 1, 44, 36);
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (!this.endingOpen && !this.transitioning) this.selectItem(item.kind, item.index);
    });
    zone.on('pointerdown', () => {
      if (this.endingOpen || this.transitioning) return;
      this.selectItem(item.kind, item.index);
      this.activate();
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

  private selectedActId(actIndex: number): string {
    const city = CITIES[this.selectedCityIndex];
    return city.acts[actIndex] ?? '';
  }

  private selectedPosition(): { x: number; y: number } {
    if (this.mode === 'france') {
      const city = CITIES[this.selectedCityIndex];
      return { x: city.x, y: city.y };
    }
    const node = cityActs(CITIES[this.selectedCityIndex])[this.selectedActIndex].node;
    return { x: node.x, y: node.y };
  }

  private drawDottedCurve(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    offset: readonly [number, number],
    color: number,
    alpha: number,
    radius: number,
  ): void {
    const g = this.pathG;
    const cx = (ax + bx) / 2 + offset[0];
    const cy = (ay + by) / 2 + offset[1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const dots = Math.max(3, Math.round(len / 7));
    for (let k = 1; k < dots; k++) {
      const t = k / dots;
      const inv = 1 - t;
      const px = inv * inv * ax + 2 * inv * t * cx + t * t * bx;
      const py = inv * inv * ay + 2 * inv * t * cy + t * t * by;
      g.fillStyle(0x1f1830, 0.5);
      g.fillCircle(px + 0.6, py + 0.7, radius + 0.7);
      g.fillStyle(color, alpha);
      g.fillCircle(px, py, radius);
    }
  }

  private drawOverviewRoute(): void {
    for (let i = 0; i < CITY_ROUTE.length - 1; i++) {
      const a = cityById(CITY_ROUTE[i]);
      const b = cityById(CITY_ROUTE[i + 1]);
      const state = routeSegmentState(CITY_ROUTE[i + 1], this.save.completedStages);
      let color = 0xb48cff;
      let alpha = 0.9;
      let radius = 1.4;
      if (state.done) {
        color = 0xff9a2e;
        alpha = 1;
        radius = 2.1;
      } else if (state.open) {
        color = 0xffe45c;
        alpha = 1;
        radius = 1.8;
      }
      const offset = CITY_SEGMENT_OFFSETS[`${a.id}->${b.id}`] ?? [0, 0];
      this.drawDottedCurve(a.x, a.y, b.x, b.y, offset, color, alpha, radius);
    }
  }

  private drawCityActPath(city: CityDef): void {
    const acts = cityActs(city);
    for (let i = 0; i < acts.length - 1; i++) {
      const a = acts[i].node;
      const b = acts[i + 1].node;
      const aDone = isNodeCompleted(a, this.save.completedStages);
      const bDone = isNodeCompleted(b, this.save.completedStages);
      let color = 0xb48cff;
      let alpha = 0.9;
      let radius = 1.4;
      if (bDone) {
        color = 0xff9a2e;
        alpha = 1;
        radius = 2.1;
      } else if (aDone) {
        color = 0xffe45c;
        alpha = 1;
        radius = 1.8;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const bend = 6 * (i % 2 === 0 ? 1 : -1);
      this.drawDottedCurve(
        a.x,
        a.y,
        b.x,
        b.y,
        [(-dy / len) * bend, (dx / len) * bend],
        color,
        alpha,
        radius,
      );
    }
  }

  private refreshView(view: MapItemView): void {
    const g = view.badge;
    g.clear();
    const completed = this.save.completedStages;

    if (view.kind === 'city') {
      const city = CITIES[view.index];
      const status = cityStatus(city, completed);
      const selected = this.mode === 'france' && view.index === this.selectedCityIndex;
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
            view.pulseTween = this.tweens.add({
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

    const city = CITIES[this.selectedCityIndex];
    const act = cityActs(city)[view.index];
    const node = act.node;
    const status = nodeStatus(act.globalIndex, CAMPAIGN_NODES, completed);
    const selected = this.mode === 'city' && view.index === this.selectedActIndex;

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

  private clearCityTitleLogo(): void {
    for (const tween of this.cityTitleTweens) tween.stop();
    this.cityTitleTweens = [];
    if (this.cityTitleLogo) {
      this.cityTitleLogo.destroy(true);
      this.cityTitleLogo = null;
    }
    this.cityTitleId = null;
  }

  private showCityTitleLogo(cityId: CityId, name: string): void {
    if (this.cityTitleId === cityId && this.cityTitleLogo) return;
    this.clearCityTitleLogo();
    const cityIndex = CITIES.findIndex((city) => city.id === cityId);
    const logo = buildTitleLogo(this, name, 8, 1.4, 0, 0, {
      maxWidth: 120,
      tweenSink: this.cityTitleTweens,
      colorOffset: Math.max(0, cityIndex) * 3,
    });
    const bounds = logo.getBounds();
    logo.setPosition(Math.round(8 + bounds.width / 2), TOP_BAR_H / 2).setDepth(102);
    this.cityTitleLogo = logo;
    this.cityTitleId = cityId;
    this.titleText.setX(Math.round(8 + bounds.width + 4));
  }

  private refreshInfo(): void {
    const completed = this.save.completedStages;
    this.progressText.setText(
      `${completedStageCount(completed)} / ${stageCount()} ${fr.worldmap.progressUnit}`,
    );

    if (this.mode === 'france') {
      const city = CITIES[this.selectedCityIndex];
      const info = cityText(city.id);
      const status = cityStatus(city, completed);
      this.clearCityTitleLogo();
      this.titleText.setText(fr.worldmap.title).setColor('#ffd95e').setX(8);
      this.hintText.setText(fr.worldmap.navHintOverview);
      this.infoRecordsRule.setVisible(false);
      this.infoRecords.setVisible(false).setText('');
      this.infoBadge.setText(fr.worldmap.cityBadge);
      this.infoStatus.setText(cityStatusWord(status)).setColor(cityStatusColor(status));
      this.infoTitle.setText(info.name);
      this.infoDesc.setColor('#fff6d8').setText(info.desc);
      this.infoDesc.setY(PANEL_Y + 27 + this.infoTitle.displayHeight + 5);
      const lines = cityActs(city).map(({ node, globalIndex }) => {
        const st = nodeStatus(globalIndex, CAMPAIGN_NODES, completed);
        const label = nodeText(node.id).label;
        let word: string;
        if (node.kind === 'start') word = fr.worldmap.startBadge;
        else if (st === 'completed') word = fr.worldmap.statusCompleted;
        else if (st === 'available') word = fr.worldmap.statusAvailable;
        else word = fr.worldmap.statusLocked;
        return `${label} — ${word}`;
      });
      this.infoActs
        .setVisible(true)
        .setText(lines.join('\n'))
        .setY(this.infoDesc.y + this.infoDesc.displayHeight + 6);
      return;
    }

    const city = CITIES[this.selectedCityIndex];
    const cityInfo = cityText(city.id);
    this.showCityTitleLogo(city.id, cityInfo.name);
    this.titleText.setText(`— ${fr.worldmap.cityZoomLabel}`).setColor('#fff6d8');
    this.hintText.setText(fr.worldmap.navHintCity);
    this.infoActs.setVisible(false);

    const act = cityActs(city)[this.selectedActIndex];
    const node = act.node;
    const info = nodeText(node.id);
    const status = nodeStatus(act.globalIndex, CAMPAIGN_NODES, completed);
    const showRecords = node.kind === 'stage' || node.kind === 'boss';
    this.infoRecordsRule.setVisible(showRecords);
    this.infoRecords.setVisible(showRecords);
    if (showRecords) {
      const record = this.save.stageRecords[node.id];
      const level = getLevel(node.id);
      const fallbackTotal = level
        ? levelCollectibleTotal(level, this.save.settings.difficulty)
        : undefined;
      const total = record?.bestCopiesTotal ?? fallbackTotal;
      const copiesPart =
        total === undefined
          ? formatStageCopies(record?.bestCopies)
          : `${formatStageCopies(record?.bestCopies)} / ${formatStageCopies(total)}`;
      this.infoRecords.setText(
        `${fr.worldmap.bestTimeLabel} : ${formatStageTime(record?.bestTimeMs)}\n${fr.worldmap.bestCopiesLabel} : ${copiesPart}\n${fr.worldmap.bestScoreLabel} : ${formatStageScore(record?.bestScore)}`,
      );
    } else {
      this.infoRecords.setText('');
    }

    let badgeText: string;
    if (node.kind === 'start') badgeText = fr.worldmap.startBadge;
    else if (node.kind === 'ending') badgeText = fr.worldmap.endingBadge;
    else if (node.kind === 'boss') {
      if (status === 'completed') {
        const boss = CHARACTERS.find((c) => c.id === node.boss);
        badgeText = `${fr.worldmap.bossBadge} · ${boss?.shortName ?? node.boss ?? ''}`;
      } else {
        badgeText = fr.worldmap.bossBadge;
      }
    } else {
      badgeText = `${fr.worldmap.stageBadge} ${node.stageNumber ?? ''}`;
    }
    this.infoBadge.setText(badgeText);
    this.infoTitle.setText(info.title);
    this.infoDesc.setY(PANEL_Y + 27 + this.infoTitle.displayHeight + 5);

    if (node.kind === 'start') {
      this.infoStatus.setText(fr.worldmap.statusStart).setColor('#ffd95e');
    } else if (status === 'completed') {
      this.infoStatus.setText(fr.worldmap.statusCompleted).setColor('#3ddc84');
    } else if (status === 'available') {
      this.infoStatus.setText(fr.worldmap.statusAvailable).setColor('#ffd95e');
    } else {
      this.infoStatus.setText(fr.worldmap.statusLocked).setColor('#9aa3b8');
    }

    if (status === 'locked') {
      const prevInfo = nodeText(CAMPAIGN_NODES[act.globalIndex - 1].id);
      this.infoDesc.setColor('#9aa3b8').setText(`${fr.worldmap.lockedHint}${prevInfo.title}`);
    } else if (node.kind === 'boss' && status !== 'completed') {
      this.infoDesc.setColor('#fff6d8').setText(fr.worldmap.bossMysteryDesc);
    } else {
      this.infoDesc.setColor('#fff6d8').setText(info.desc);
    }
  }

  private selectItem(kind: 'city' | 'act', index: number): void {
    if (this.mode === 'france') {
      if (kind !== 'city') return;
      this.selectedCityIndex = Phaser.Math.Clamp(index, 0, CITIES.length - 1);
    } else {
      if (kind !== 'act') return;
      const count = CITIES[this.selectedCityIndex].acts.length;
      this.selectedActIndex = Phaser.Math.Clamp(index, 0, count - 1);
    }
    const pos = this.selectedPosition();
    this.marker.setPosition(pos.x, pos.y);
    for (const view of this.views) this.refreshView(view);
    this.refreshInfo();
  }

  private enterCity(cityIndex: number): void {
    if (this.mode !== 'france' || this.endingOpen || this.transitioning) return;
    this.mode = 'city';
    this.selectedCityIndex = Phaser.Math.Clamp(cityIndex, 0, CITIES.length - 1);
    const city = CITIES[this.selectedCityIndex];
    this.selectedActIndex = defaultActIndex(city, this.save.completedStages);
    this.rebuildForMode();
    this.animateBackground(city);
  }

  private exitCity(): void {
    if (this.mode !== 'city') return;
    this.mode = 'france';
    this.rebuildForMode();
    this.animateBackground(null);
  }

  private activate(): void {
    if (this.transitioning || this.endingOpen) return;
    if (this.mode === 'france') {
      this.enterCity(this.selectedCityIndex);
      return;
    }
    const city = CITIES[this.selectedCityIndex];
    const act = cityActs(city)[this.selectedActIndex];
    const node = act.node;
    if (!isNodeUnlocked(act.globalIndex, CAMPAIGN_NODES, this.save.completedStages)) {
      this.denySelection();
      return;
    }
    if (node.kind === 'start') return;
    if (node.kind === 'ending') {
      this.openEnding();
      return;
    }
    if (!isPlayableNode(node)) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(180, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const introId = introCutsceneId(node.id);
      if (getCutscene(introId)) {
        this.scene.start('CutsceneScene', {
          cutsceneId: introId,
          nextScene: 'LevelScene',
          nextSceneData: { stageId: node.id, fresh: true },
        });
      } else {
        this.scene.start('LevelScene', { stageId: node.id, fresh: true });
      }
    });
  }

  private denySelection(): void {
    const view = this.views[this.selectedActIndex];
    if (!view) return;
    const baseX = view.x;
    this.tweens.add({
      targets: view.container,
      x: baseX + 2,
      duration: 50,
      yoyo: true,
      repeat: 2,
      onComplete: () => view.container.setX(baseX),
    });
  }

  private openEnding(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.save = completeStage(this.save, 'ending');
    writeSave(this.save);
    if (this.mode === 'city') this.drawCityActPath(CITIES[this.selectedCityIndex]);
    else this.drawOverviewRoute();
    for (const view of this.views) this.refreshView(view);
    this.refreshInfo();
    this.endingOpen = true;
    this.cameras.main.fadeOut(220, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (getCutscene(ENDING_CUTSCENE_ID)) {
        this.scene.start('CutsceneScene', {
          cutsceneId: ENDING_CUTSCENE_ID,
          nextScene: 'TitleScene',
        });
      } else {
        setRoute('menu');
        this.scene.start('TitleScene');
      }
    });
  }
}
