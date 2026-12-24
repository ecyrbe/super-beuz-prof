import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import Phaser from 'phaser';
import { MAP_BG_TEXTURE, MAP_WAVE_MARKS } from '../art/mapArt';
import { CHARACTERS } from '../art/sprites';
import { VIEW_H, VIEW_W } from '../config/constants';
import { setupFixedHiDpiCamera } from '../ui/hiDpi';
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
import {
  actWalkPath,
  curveSegment,
  dottedCurvePoints,
  overviewWalkPath,
  type WalkSegment,
} from '../worldmap/mapPaths';
import { MapHud, MAP_PANEL_X as PANEL_X, MAP_TOP_BAR_H as TOP_BAR_H } from '../worldmap/MapHud';
import { drawMapWaves } from '../worldmap/mapWaves';
import { MapMarkers } from '../worldmap/MapMarkers';
import { MapWalker } from '../worldmap/MapWalker';
import { cityText, nodeText } from '../worldmap/mapText';
import { buildSymmetricNavigation, type SpatialDirection } from '../worldmap/navigation';
import { precomputeRestingSpots } from '../worldmap/walkerPlacement';
import { buildTitleLogo } from '../ui/titleLogo';
import { setRoute } from '../ui/routes';

const CITY_ROUTE_POINTS = CITY_ROUTE.slice(0, -1).map((id) => {
  const city = cityById(id);
  return { id: city.id, x: city.x, y: city.y };
});
const CITY_NAVIGATION = buildSymmetricNavigation(
  CITIES.map((city) => ({ id: city.id, x: city.x, y: city.y })),
  {
    leftToRight: ['chateaubriant', 'nantes', 'paris', 'lyon', 'bourg'],
  },
);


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
  private markers!: MapMarkers;
  private keys!: MapKeys;
  private pathG!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Container;
  private markerRing!: Phaser.GameObjects.Graphics;
  private markerArrow!: Phaser.GameObjects.Graphics;
  private bg!: Phaser.GameObjects.Image;
  private overviewScale = 0.25;
  private bgDim!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.Graphics;
  private walker!: MapWalker;
  private restingPositions = new Map<number, { x: number; y: number }>();
  private hud!: MapHud;
  private endingOpen = false;
  private transitioning = false;
  private cityTitleLogo: Phaser.GameObjects.Container | null = null;
  private cityTitleTweens: Phaser.Tweens.Tween[] = [];
  private cityTitleId: CityId | null = null;

  constructor() {
    super(SCENE_KEYS.worldMap);
  }

  create(data: MapData = {}): void {
    setRoute('map');
    this.save = loadSave();
    if (!this.save.started) {
      this.save = markStarted(this.save);
      writeSave(this.save);
    }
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
    this.walker = new MapWalker(this, {
      character: () => this.walkerCharacter(),
      selectedPosition: () => this.selectedPosition(),
      restingPosition: () => this.walkerRestingPosition(),
      markerRadius: () => (this.mode === 'france' ? 6.2 : 11.5),
    });
    this.buildMarker();
    this.hud = new MapHud(this);
    this.markers = new MapMarkers(this, {
      mode: () => this.mode,
      selectedCityIndex: () => this.selectedCityIndex,
      selectedActIndex: () => this.selectedActIndex,
      completedStages: () => this.save.completedStages,
      canInteract: () => !this.endingOpen && !this.transitioning,
      select: (kind, index) => this.selectItem(kind, index),
      activate: () => this.activate(),
    });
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
    const pressed = justPressedAny;

    if (this.endingOpen) {
      if (pressed(this.keys.confirm) || pressed(this.keys.back)) {
        this.endingOpen = false;
        setRoute('slots');
        this.scene.start(SCENE_KEYS.saveSlots);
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
      setRoute('slots');
      this.cameras.main.fadeOut(180, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start(SCENE_KEYS.saveSlots);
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
    drawMapWaves(g, MAP_WAVE_MARKS, timeMs);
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

  private precomputeRestingPositions(): void {
    const items = this.markers.views.map((view) => {
      const bounds =
        view.kind === 'city' ? view.titleLogo?.getBounds() : view.label?.getBounds();
      return {
        index: view.index,
        kind: view.kind,
        x: view.x,
        y: view.y,
        label: bounds
          ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
          : null,
      };
    });
    this.restingPositions = precomputeRestingSpots(items, this.walkerFootprint(), {
      left: 3,
      right: PANEL_X - 4,
      top: TOP_BAR_H + 3,
      bottom: VIEW_H - 3,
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

  private rebuildForMode(): void {
    this.walker.stop();
    this.markers.clear();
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

    for (const item of items) this.markers.create(item);
    const pos = this.selectedPosition();
    this.marker.setPosition(pos.x, pos.y);
    this.markers.refreshAll();
    this.refreshInfo();
    this.precomputeRestingPositions();
    this.walker.placeBesideCurrent();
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
    segment: WalkSegment,
    color: number,
    alpha: number,
    radius: number,
  ): void {
    const g = this.pathG;
    for (const point of dottedCurvePoints(segment)) {
      g.fillStyle(0x1f1830, 0.5);
      g.fillCircle(point.x + 0.6, point.y + 0.7, radius + 0.7);
      g.fillStyle(color, alpha);
      g.fillCircle(point.x, point.y, radius);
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
      this.drawDottedCurve(
        curveSegment(a.x, a.y, b.x, b.y, offset),
        color,
        alpha,
        radius,
      );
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
      const segment = actWalkPath(acts.map(({ node }) => node), i, i + 1)[0];
      if (!segment) continue;
      this.drawDottedCurve(segment, color, alpha, radius);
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
    this.hud.setTitleX(Math.round(8 + bounds.width + 4));
  }

  private refreshInfo(): void {
    const completed = this.save.completedStages;
    this.hud.setProgress(
      `${completedStageCount(completed)} / ${stageCount()} ${fr.worldmap.progressUnit}`,
    );

    if (this.mode === 'france') {
      const city = CITIES[this.selectedCityIndex];
      const info = cityText(city.id);
      const status = cityStatus(city, completed);
      this.clearCityTitleLogo();
      this.hud.setTitle(fr.worldmap.title, '#ffd95e', 8);
      this.hud.setHint(fr.worldmap.navHintOverview);
      this.hud.setRecordsVisible(false);
      this.hud.setRecords('');
      this.hud.setBadge(fr.worldmap.cityBadge);
      this.hud.setStatus(cityStatusWord(status), cityStatusColor(status));
      this.hud.setInfo(info.name, info.desc, '#fff6d8');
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
      this.hud.setInfoActs(lines);
      return;
    }

    const city = CITIES[this.selectedCityIndex];
    const cityInfo = cityText(city.id);
    this.showCityTitleLogo(city.id, cityInfo.name);
    this.hud.setTitle(`— ${fr.worldmap.cityZoomLabel}`, '#fff6d8');
    this.hud.setHint(fr.worldmap.navHintCity);
    this.hud.setInfoActs(null);

    const act = cityActs(city)[this.selectedActIndex];
    const node = act.node;
    const info = nodeText(node.id);
    const status = nodeStatus(act.globalIndex, CAMPAIGN_NODES, completed);
    const showRecords = node.kind === 'stage' || node.kind === 'boss';
    this.hud.setRecordsVisible(showRecords);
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
      this.hud.setRecords(
        `${fr.worldmap.bestTimeLabel} : ${formatStageTime(record?.bestTimeMs)}
${fr.worldmap.bestCopiesLabel} : ${copiesPart}
${fr.worldmap.bestScoreLabel} : ${formatStageScore(record?.bestScore)}`,
      );
    } else {
      this.hud.setRecords('');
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
    this.hud.setBadge(badgeText);

    if (node.kind === 'start') {
      this.hud.setStatus(fr.worldmap.statusStart, '#ffd95e');
    } else if (status === 'completed') {
      this.hud.setStatus(fr.worldmap.statusCompleted, '#3ddc84');
    } else if (status === 'available') {
      this.hud.setStatus(fr.worldmap.statusAvailable, '#ffd95e');
    } else {
      this.hud.setStatus(fr.worldmap.statusLocked, '#9aa3b8');
    }

    if (status === 'locked') {
      const prevInfo = nodeText(CAMPAIGN_NODES[act.globalIndex - 1].id);
      this.hud.setInfo(info.title, `${fr.worldmap.lockedHint}${prevInfo.title}`, '#9aa3b8');
    } else if (node.kind === 'boss' && status !== 'completed') {
      this.hud.setInfo(info.title, fr.worldmap.bossMysteryDesc, '#fff6d8');
    } else {
      this.hud.setInfo(info.title, info.desc, '#fff6d8');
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
        ? overviewWalkPath(
            CITY_ROUTE_POINTS,
            CITY_SEGMENT_OFFSETS,
            CITIES[previousCity].id,
            CITIES[this.selectedCityIndex].id,
          )
        : actWalkPath(
            cityActs(CITIES[this.selectedCityIndex]).map((act) => act.node),
            previousAct,
            this.selectedActIndex,
          )
      : [];
    const pos = this.selectedPosition();
    this.marker.setPosition(pos.x, pos.y);
    this.markers.refreshAll();
    this.refreshInfo();
    if (changed) this.walker.walk(path);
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
        this.scene.start(SCENE_KEYS.cutscene, {
          cutsceneId: introId,
          nextScene: SCENE_KEYS.level,
          nextSceneData: { stageId: node.id, fresh: true },
        });
      } else {
        this.scene.start(SCENE_KEYS.level, { stageId: node.id, fresh: true });
      }
    });
  }

  private denySelection(): void {
    const view = this.markers.views[this.selectedActIndex];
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
    this.markers.refreshAll();
    this.refreshInfo();
    this.endingOpen = true;
    this.cameras.main.fadeOut(220, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (getCutscene(ENDING_CUTSCENE_ID)) {
        this.scene.start(SCENE_KEYS.cutscene, {
          cutsceneId: ENDING_CUTSCENE_ID,
          nextScene: SCENE_KEYS.saveSlots,
        });
      } else {
        setRoute('slots');
        this.scene.start(SCENE_KEYS.saveSlots);
      }
    });
  }
}
