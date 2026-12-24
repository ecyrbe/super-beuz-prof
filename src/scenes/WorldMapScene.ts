import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { fadeToScene } from '../ui/sceneTransition';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { VIEW_H } from '../config/constants';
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
  type CampaignNode,
  type CampaignNodeStatus,
  type NodeLabelSide,
} from '../worldmap/campaign';
import {
  CITIES,
  CITY_ROUTE,
  cityActs,
  cityById,
  cityOfAct,
  cityStatus,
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
import { MapBackground } from '../worldmap/MapBackground';
import { MapMarkers } from '../worldmap/MapMarkers';
import { MapWalker } from '../worldmap/MapWalker';
import { cityText, nodeText } from '../worldmap/mapText';
import { WorldMapNavigation } from '../worldmap/WorldMapNavigation';
import type { SpatialDirection } from '../worldmap/navigation';
import { precomputeRestingSpots } from '../worldmap/walkerPlacement';
import { buildTitleLogo } from '../ui/titleLogo';
import { setRoute } from '../ui/routes';

const CITY_ROUTE_POINTS = CITY_ROUTE.slice(0, -1).map((id) => {
  const city = cityById(id);
  return { id: city.id, x: city.x, y: city.y };
});


const CITY_SEGMENT_OFFSETS: Readonly<Record<string, readonly [number, number]>> = {
  'bourg->lyon': [10, 6],
  'lyon->paris': [-14, 0],
  'paris->nantes': [0, -12],
  'nantes->chateaubriant': [12, 0],
  'chateaubriant->bourg': [0, 30],
};

const CITY_STATUS_WORDS: Readonly<Record<CityStatus, string>> = {
  completed: fr.worldmap.statusCompleted,
  in_progress: fr.worldmap.statusInProgress,
  available: fr.worldmap.statusAvailable,
  locked: fr.worldmap.statusLocked,
};

const CITY_STATUS_COLORS: Readonly<Record<CityStatus, string>> = {
  completed: UI_TEXT_COLORS.success,
  in_progress: UI_TEXT_COLORS.gold,
  available: UI_TEXT_COLORS.gold,
  locked: UI_TEXT_COLORS.muted,
};

const NODE_STATUS_WORDS: Readonly<Record<CampaignNodeStatus, string>> = {
  completed: fr.worldmap.statusCompleted,
  available: fr.worldmap.statusAvailable,
  locked: fr.worldmap.statusLocked,
};

const NODE_STATUS_LABELS: Readonly<Record<'start' | CampaignNodeStatus, string>> = {
  start: fr.worldmap.statusStart,
  completed: fr.worldmap.statusCompleted,
  available: fr.worldmap.statusAvailable,
  locked: fr.worldmap.statusLocked,
};

const NODE_STATUS_COLORS: Readonly<Record<'start' | CampaignNodeStatus, string>> = {
  start: UI_TEXT_COLORS.gold,
  completed: UI_TEXT_COLORS.success,
  available: UI_TEXT_COLORS.gold,
  locked: UI_TEXT_COLORS.muted,
};

const NODE_BADGES: Readonly<
  Record<CampaignNode['kind'], (node: CampaignNode, status: CampaignNodeStatus) => string>
> = {
  start: () => fr.worldmap.startBadge,
  ending: () => fr.worldmap.endingBadge,
  boss: (node, status) => {
    if (status === 'completed') {
      const boss = CHARACTERS.find((entry) => entry.id === node.boss);
      return `${fr.worldmap.bossBadge} · ${boss?.shortName ?? node.boss ?? ''}`;
    }
    return fr.worldmap.bossBadge;
  },
  stage: (node) => `${fr.worldmap.stageBadge} ${node.stageNumber ?? ''}`,
};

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
  private navigation!: WorldMapNavigation;
  private markers!: MapMarkers;

  private get mode(): 'france' | 'city' {
    return this.navigation.mode;
  }

  private set mode(value: 'france' | 'city') {
    this.navigation.mode = value;
  }

  private get selectedCityIndex(): number {
    return this.navigation.selectedCityIndex;
  }

  private set selectedCityIndex(value: number) {
    this.navigation.selectedCityIndex = value;
  }

  private get selectedActIndex(): number {
    return this.navigation.selectedActIndex;
  }

  private set selectedActIndex(value: number) {
    this.navigation.selectedActIndex = value;
  }
  private keys!: MapKeys;
  private pathG!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Container;
  private markerRing!: Phaser.GameObjects.Graphics;
  private markerArrow!: Phaser.GameObjects.Graphics;
  private background!: MapBackground;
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
    this.navigation = new WorldMapNavigation();

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.skyBackground);
    this.background = new MapBackground(this);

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
    this.background.animate(this.mode === 'city' ? CITIES[this.selectedCityIndex] : null, true);
    this.cameras.main.fadeIn(260, 13, 17, 26);
  }

  update(time: number, delta: number): void {
    void delta;
    this.background.update(time);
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
      fadeToScene(this, SCENE_KEYS.saveSlots, { route: 'slots' });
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
    const nextIndex = this.navigation.adjacentCity(direction);
    if (nextIndex === null) return;
    this.selectItem('city', nextIndex);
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
      ring.lineStyle(2.2, UI_COLORS.outline, 0.75);
      ring.strokeCircle(0, 0, 13);
      ring.lineStyle(1.4, UI_COLORS.gold, 1);
      ring.strokeCircle(0, 0, 11);
      arrow.fillStyle(UI_COLORS.outline, 1);
      arrow.fillTriangle(-5, -40, 5, -40, 0, -31);
      arrow.fillStyle(UI_COLORS.gold, 1);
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
      g.fillStyle(UI_COLORS.deepPurple, 0.5);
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
      let color: number = UI_COLORS.violet;
      let alpha = 0.9;
      let radius = 1.4;
      if (state.done) {
        color = UI_COLORS.orange;
        alpha = 1;
        radius = 2.1;
      } else if (state.open) {
        color = UI_COLORS.yellowBright;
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
      let color: number = UI_COLORS.violet;
      let alpha = 0.9;
      let radius = 1.4;
      if (bDone) {
        color = UI_COLORS.orange;
        alpha = 1;
        radius = 2.1;
      } else if (aDone) {
        color = UI_COLORS.yellowBright;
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
      this.hud.setTitle(fr.worldmap.title, UI_TEXT_COLORS.gold, 8);
      this.hud.setHint(fr.worldmap.navHintOverview);
      this.hud.setRecordsVisible(false);
      this.hud.setRecords('');
      this.hud.setBadge(fr.worldmap.cityBadge);
      this.hud.setStatus(CITY_STATUS_WORDS[status], CITY_STATUS_COLORS[status]);
      this.hud.setInfo(info.name, info.desc, UI_TEXT_COLORS.cream);
      const lines = cityActs(city).map(({ node, globalIndex }) => {
        const st = nodeStatus(globalIndex, CAMPAIGN_NODES, completed);
        const label = nodeText(node.id).label;
        const word = node.kind === 'start' ? fr.worldmap.startBadge : NODE_STATUS_WORDS[st];
        return `${label} — ${word}`;
      });
      this.hud.setInfoActs(lines);
      return;
    }

    const city = CITIES[this.selectedCityIndex];
    const cityInfo = cityText(city.id);
    this.showCityTitleLogo(city.id, cityInfo.name);
    this.hud.setTitle(`— ${fr.worldmap.cityZoomLabel}`, UI_TEXT_COLORS.cream);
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

    this.hud.setBadge(NODE_BADGES[node.kind](node, status));
    const statusKey = node.kind === 'start' ? 'start' : status;
    this.hud.setStatus(NODE_STATUS_LABELS[statusKey], NODE_STATUS_COLORS[statusKey]);

    if (status === 'locked') {
      const prevInfo = nodeText(CAMPAIGN_NODES[act.globalIndex - 1].id);
      this.hud.setInfo(info.title, `${fr.worldmap.lockedHint}${prevInfo.title}`, UI_TEXT_COLORS.muted);
    } else if (node.kind === 'boss' && status !== 'completed') {
      this.hud.setInfo(info.title, fr.worldmap.bossMysteryDesc, UI_TEXT_COLORS.cream);
    } else {
      this.hud.setInfo(info.title, info.desc, UI_TEXT_COLORS.cream);
    }
  }

  private selectItem(kind: 'city' | 'act', index: number): void {
    const previousCity = this.selectedCityIndex;
    const previousAct = this.selectedActIndex;
    if (this.mode === 'france') {
      if (kind !== 'city') return;
      this.navigation.selectCity(index);
    } else {
      if (kind !== 'act') return;
      this.navigation.selectAct(index);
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
    this.navigation.enterCity(cityIndex, this.save.completedStages);
    const city = CITIES[this.selectedCityIndex];
    this.rebuildForMode();
    this.background.animate(city);
  }

  private exitCity(): void {
    if (this.mode !== 'city') return;
    this.navigation.exitCity();
    this.rebuildForMode();
    this.background.animate(null);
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
