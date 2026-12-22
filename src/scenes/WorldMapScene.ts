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
import { buildSymmetricNavigation, type SpatialDirection } from '../worldmap/navigation';
import { buildTitleLogo } from '../ui/titleLogo';
import { setRoute } from '../ui/routes';

const CITY_NAVIGATION = buildSymmetricNavigation(
  CITIES.map((city) => ({ id: city.id, x: city.x, y: city.y })),
  {
    leftToRight: ['chateaubriant', 'nantes', 'paris', 'lyon', 'bourg'],
  },
);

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

interface WalkSegment {
  ax: number;
  ay: number;
  cx: number;
  cy: number;
  bx: number;
  by: number;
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
  private walker!: Phaser.GameObjects.Container;
  private walkerSprite!: Phaser.GameObjects.Sprite;
  private walkerTween: Phaser.Tweens.Tween | null = null;
  private restingPositions = new Map<number, { x: number; y: number }>();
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
    this.buildWalker();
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
    const current = CITIES[this.selectedCityIndex];
    if (!current) return;
    const nextId = CITY_NAVIGATION[current.id]?.[direction];
    if (!nextId || nextId === current.id) return;
    const nextIndex = CITIES.findIndex((city) => city.id === nextId);
    if (nextIndex < 0) return;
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

  private walkerCharacter() {
    return CHARACTERS.find((character) => character.id === this.save.selectedCharacter) ?? CHARACTERS[0];
  }

  private walkerFootprint(): { halfW: number; bodyH: number } {
    const character = this.walkerCharacter();
    return {
      halfW: (character.size[0] * 0.45) / 2 + 0.4,
      bodyH: character.size[1] * 0.45 + 0.7,
    };
  }

  private buildWalker(): void {
    const character = this.walkerCharacter();
    const container = this.add.container(0, 0).setDepth(30).setVisible(false);
    const shadowW = Math.max(8, character.size[0] * 0.45);
    const shadow = this.add.ellipse(0, 0.8, shadowW, 2.6, 0x1f1830, 0.22);
    const sprite = this.add
      .sprite(0, 0, `${character.id}-side-walk-0`)
      .setOrigin(0.5, 1)
      .setScale(0.45);
    container.add([shadow, sprite]);
    this.walker = container;
    this.walkerSprite = sprite;
  }

  private stopWalker(): void {
    if (this.walkerTween) {
      this.walkerTween.stop();
      this.walkerTween = null;
    }
    this.walkerSprite?.anims.stop();
    this.walker?.setVisible(false);
  }

  private walkerRestingPosition(): { x: number; y: number } {
    const index = this.mode === 'france' ? this.selectedCityIndex : this.selectedActIndex;
    const cached = this.restingPositions.get(index);
    if (cached) return cached;
    const pos = this.selectedPosition();
    const isCity = this.mode === 'france';
    return {
      x: pos.x + (isCity ? 10.5 : 16.5),
      y: pos.y + (isCity ? 1.5 : 2),
    };
  }

  private computeRestingSpot(
    target: { x: number; y: number },
    isCity: boolean,
    labelRects: Array<{ left: number; right: number; top: number; bottom: number }>,
    circles: Array<{ x: number; y: number; r: number }>,
    occupied: Array<{ left: number; right: number; top: number; bottom: number }>,
  ): { x: number; y: number } {
    const { halfW, bodyH } = this.walkerFootprint();
    const bottomPad = 1.5;
    const rectsOverlap = (
      a: { left: number; right: number; top: number; bottom: number },
      b: { left: number; right: number; top: number; bottom: number },
    ): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const valid = (x: number, y: number): boolean => {
      const body = {
        left: x - halfW,
        right: x + halfW,
        top: y - bodyH,
        bottom: y + bottomPad,
      };
      if (body.left < 3 || body.right > PANEL_X - 4) return false;
      if (body.top < TOP_BAR_H + 3 || body.bottom > VIEW_H - 3) return false;
      if (labelRects.some((rect) => rectsOverlap(body, rect))) return false;
      if (occupied.some((rect) => rectsOverlap(body, rect))) return false;
      for (const circle of circles) {
        const nearestX = Math.min(body.right, Math.max(body.left, circle.x));
        const nearestY = Math.min(body.bottom, Math.max(body.top, circle.y));
        if (Math.hypot(nearestX - circle.x, nearestY - circle.y) < circle.r) return false;
      }
      return true;
    };
    let best: { x: number; y: number } | null = null;
    let bestCost = Infinity;
    const minRadius = isCity ? 6 : 11;
    for (let dx = -40; dx <= 40; dx += 2) {
      for (let dy = -18; dy <= 32; dy += 2) {
        const x = target.x + dx;
        const y = target.y + dy;
        if (Math.hypot(dx, dy) < minRadius) continue;
        if (!valid(x, y)) continue;
        const cost =
          Math.hypot(dx, dy) +
          (dx < 0 ? 4 : 0) +
          (dy < 0 ? 2 : 0) +
          (Math.abs(dy) > Math.abs(dx) ? 1.5 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { x, y };
        }
      }
    }
    return best ?? { x: target.x + (isCity ? 10.5 : 16.5), y: target.y + (isCity ? 1.5 : 2) };
  }

  private precomputeRestingPositions(): void {
    const map = new Map<number, { x: number; y: number }>();
    const labelRects: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    const circles: Array<{ x: number; y: number; r: number }> = [];
    const occupied: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    for (const view of this.views) {
      circles.push({
        x: view.x,
        y: view.y,
        r: view.kind === 'city' ? 6.2 : 11.5,
      });
      const bounds =
        view.kind === 'city' ? view.titleLogo?.getBounds() : view.label?.getBounds();
      if (bounds) {
        labelRects.push({
          left: bounds.x - 2,
          right: bounds.x + bounds.width + 2,
          top: bounds.y - 2,
          bottom: bounds.y + bounds.height + 2,
        });
      }
    }
    for (const view of this.views) {
      const spot = this.computeRestingSpot(
        { x: view.x, y: view.y },
        view.kind === 'city',
        labelRects,
        circles,
        occupied,
      );
      map.set(view.index, spot);
      const footprint = this.walkerFootprint();
      occupied.push({
        left: spot.x - (footprint.halfW + 2),
        right: spot.x + (footprint.halfW + 2),
        top: spot.y - (footprint.bodyH + 2),
        bottom: spot.y + 3.5,
      });
    }
    this.restingPositions = map;
  }

  private placeWalkerBesideCurrent(): void {
    const rest = this.walkerRestingPosition();
    this.walker.setPosition(rest.x, rest.y).setVisible(true);
    const character = this.walkerCharacter();
    this.walkerSprite
      .setTexture(`${character.id}-idle-0`)
      .play(`${character.id}-idle`, true)
      .setFlipX(false);
  }

  private sampleWalkPath(segments: readonly WalkSegment[]): Array<{ x: number; y: number }> {
    const samples: Array<{ x: number; y: number }> = [];
    const steps = 18;
    for (const segment of segments) {
      for (let i = 0; i <= steps; i++) {
        if (samples.length > 0 && i === 0) continue;
        const t = i / steps;
        const inv = 1 - t;
        samples.push({
          x:
            inv * inv * segment.ax +
            2 * inv * t * segment.cx +
            t * t * segment.bx,
          y:
            inv * inv * segment.ay +
            2 * inv * t * segment.cy +
            t * t * segment.by,
        });
      }
    }
    return samples;
  }

  private walkBeuzAlong(segments: readonly WalkSegment[]): void {
    const wasVisible = this.walker.visible;
    const startX = this.walker.x;
    const startY = this.walker.y;
    this.stopWalker();
    const rest = this.walkerRestingPosition();
    const target = this.selectedPosition();
    const markerR = this.mode === 'france' ? 6.2 : 11.5;
    const clearance = markerR + 6;
    const rawSamples = this.sampleWalkPath(segments);
    const pointSegmentDistance = (
      px: number,
      py: number,
      ax: number,
      ay: number,
      bx: number,
      by: number,
    ): number => {
      const vx = bx - ax;
      const vy = by - ay;
      const lengthSq = vx * vx + vy * vy;
      const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lengthSq)) : 0;
      return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
    };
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
      if (wasVisible) this.placeWalkerBesideCurrent();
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
    this.walker.setPosition(first.x, first.y).setVisible(true);
    const character = this.walkerCharacter();
    this.walkerSprite
      .setTexture(`${character.id}-side-walk-0`)
      .setFlipX(false)
      .play(`${character.id}-walk`, true);
    this.walkerTween = this.tweens.add({
      targets: state,
      t: 1,
      duration,
      ease: 'Sine.inOut',
      onUpdate: () => {
        const target = state.t * total;
        let index = 1;
        while (index < cumulative.length - 1 && cumulative[index] < target) index++;
        const start = cumulative[index - 1];
        const end = cumulative[index];
        const ratio = end > start ? (target - start) / (end - start) : 0;
        const from = samples[index - 1];
        const to = samples[index];
        const x = from.x + (to.x - from.x) * ratio;
        const y = from.y + (to.y - from.y) * ratio;
        if (Math.abs(x - lastX) > 0.05) this.walkerSprite.setFlipX(x < lastX);
        lastX = x;
        this.walker.setPosition(x, y);
      },
      onComplete: () => {
        this.walkerTween = null;
        const character = this.walkerCharacter();
        this.walkerSprite
          .setTexture(`${character.id}-idle-0`)
          .play(`${character.id}-idle`, true)
          .setFlipX(false);
      },
    });
  }

  private overviewWalkPath(fromIndex: number, toIndex: number): WalkSegment[] {
    const order = CITY_ROUTE.slice(0, -1).map((id) => cityById(id));
    const count = order.length;
    const fromRoute = order.findIndex((city) => city.id === CITIES[fromIndex]?.id);
    const toRoute = order.findIndex((city) => city.id === CITIES[toIndex]?.id);
    if (fromRoute < 0 || toRoute < 0 || fromRoute === toRoute) return [];
    const edges: WalkSegment[] = [];
    for (let i = 0; i < count; i++) {
      const a = order[i];
      const b = order[(i + 1) % count];
      const offset = CITY_SEGMENT_OFFSETS[`${a.id}->${b.id}`] ?? [0, 0];
      edges.push({
        ax: a.x,
        ay: a.y,
        cx: (a.x + b.x) / 2 + offset[0],
        cy: (a.y + b.y) / 2 + offset[1],
        bx: b.x,
        by: b.y,
      });
    }
    const forward = (toRoute - fromRoute + count) % count;
    const backward = count - forward;
    const path: WalkSegment[] = [];
    if (forward <= backward) {
      for (let step = 0; step < forward; step++) {
        path.push(edges[(fromRoute + step) % count]);
      }
    } else {
      for (let step = 0; step < backward; step++) {
        const edge = edges[(fromRoute - 1 - step + count) % count];
        path.push({
          ax: edge.bx,
          ay: edge.by,
          cx: edge.cx,
          cy: edge.cy,
          bx: edge.ax,
          by: edge.ay,
        });
      }
    }
    return path;
  }

  private actWalkPath(city: CityDef, fromAct: number, toAct: number): WalkSegment[] {
    const acts = cityActs(city);
    const low = Math.min(fromAct, toAct);
    const high = low + 1;
    const a = acts[low]?.node;
    const b = acts[high]?.node;
    if (!a || !b) return [];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = 6 * (low % 2 === 0 ? 1 : -1);
    const cx = (a.x + b.x) / 2 + (-dy / len) * bend;
    const cy = (a.y + b.y) / 2 + (dx / len) * bend;
    if (toAct > fromAct) {
      return [{ ax: a.x, ay: a.y, cx, cy, bx: b.x, by: b.y }];
    }
    return [{ ax: b.x, ay: b.y, cx, cy, bx: a.x, by: a.y }];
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
    this.stopWalker();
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
    this.precomputeRestingPositions();
    this.placeWalkerBesideCurrent();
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
    const previousCity = this.selectedCityIndex;
    const previousAct = this.selectedActIndex;
    if (this.mode === 'france') {
      if (kind !== 'city') return;
      this.selectedCityIndex = Phaser.Math.Clamp(index, 0, CITIES.length - 1);
    } else {
      if (kind !== 'act') return;
      const count = CITIES[this.selectedCityIndex].acts.length;
      this.selectedActIndex = Phaser.Math.Clamp(index, 0, count - 1);
    }
    const changed =
      kind === 'city'
        ? this.selectedCityIndex !== previousCity
        : this.selectedActIndex !== previousAct;
    const path = changed
      ? kind === 'city'
        ? this.overviewWalkPath(previousCity, this.selectedCityIndex)
        : this.actWalkPath(
            CITIES[this.selectedCityIndex],
            previousAct,
            this.selectedActIndex,
          )
      : [];
    const pos = this.selectedPosition();
    this.marker.setPosition(pos.x, pos.y);
    for (const view of this.views) this.refreshView(view);
    this.refreshInfo();
    if (changed) this.walkBeuzAlong(path);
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
