import Phaser from 'phaser';
import { SHARED_TILES, TILESET_PALETTES, levelTileKey } from '../art/levelTiles';
import { CHARACTERS } from '../art/sprites';
import { TITLE_TEXTURES } from '../art/titleArt';
import { PLAYER_TUNING, TILE, VIEW_H, VIEW_W } from '../config/constants';
import { getCutscene, outroCutsceneId } from '../cutscenes';
import {
  Boss,
  type BossHost,
  type BossProjectileKind,
  type BossStrikeKind,
} from '../entities/Boss';
import { Enemy, type EnemyKind } from '../entities/Enemy';
import { Player, type PlayerInput } from '../entities/Player';
import { fr } from '../i18n/fr';
import { levelCollectibleTotal } from '../levels/collectibles';
import { getLevel } from '../levels/stages';
import type {
  ElevatorDef,
  HighwaySectionDef,
  LevelDefinition,
  MovingPlatformDef,
  RotatingPlatformDef,
  ShooterDef,
  SublevelDefinition,
  TrafficVehicleDef,
} from '../levels/types';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import {
  SCORE,
  blockContent,
  gatheredCopies,
  type BlockContent,
  type PowerState,
  type PowerUpItem,
} from '../systems/levelRules';
import { isEnemyStompContact } from '../systems/enemyStomp';
import {
  actionKeyCodes,
  bindingSummaryLabel,
  type KeyAction,
} from '../systems/keyBindings';
import {
  applyDamage,
  applyGrowPickup,
  applyNotePickup,
  carriedStartLives,
  collectibleThreshold,
  createLoadout,
  isHardRewardDowngraded,
  type Difficulty,
  type PowerLoadout,
} from '../systems/difficulty';

import {
  clearCarryOver,
  completeStage,
  isNewStageRecord,
  loadSave,
  recordStageResult,
  updateCarryOver,
  writeSave,
  type CarryOver,
} from '../systems/SaveSystem';
import type { PlayableCharacterId } from '../systems/roster';
import { drawPixelPanel } from '../ui/panels';
import {
  CAMERA_SCROLL_X,
  CAMERA_SCROLL_Y,
  RENDER_SCALE,
  UI_OFFSET_X,
  UI_OFFSET_Y,
  setLogicalCameraScroll,
} from '../ui/hiDpi';
import { CAMPAIGN_NODES } from '../worldmap/campaign';
import { formatStageCopies, formatStageScore, formatStageTime } from '../worldmap/records';
import { buildTitleLogo } from '../ui/titleLogo';

const FONT_SANS = 'Verdana, Geneva, sans-serif';

function hexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

type RoomKind = 'main' | number;

interface LevelSceneData {
  stageId?: string;
  fresh?: boolean;
  startAtBoss?: boolean;
  room?: RoomKind;
  spawnOverride?: { x: number; y: number };
}

interface ComputerSlot {
  kind: 'usb' | 'plain' | 'exit';
  subIndex: number;
  cx: number;
  bottomY: number;
}

interface BlockMeta {
  col: number;
  row: number;
  content: BlockContent | null;
  fragile?: boolean;
}

interface PendingStrike {
  x: number;
  at: number;
  kind: BossStrikeKind;
  marker: Phaser.GameObjects.Rectangle;
}

interface MovingPlatformView {
  def: MovingPlatformDef;
  image: Phaser.Physics.Arcade.Image;
  x: number;
  y: number;
}

interface ElevatorView {
  def: ElevatorDef;
  image: Phaser.Physics.Arcade.Image;
  x: number;
  y: number;
}

interface RotatorView {
  def: RotatingPlatformDef;
  image: Phaser.Physics.Arcade.Image;
  x: number;
  y: number;
}

interface ShooterRuntime {
  def: ShooterDef;
  sprite: Phaser.Physics.Arcade.Sprite;
  nextShotAt: number;
  flashMs: number;
  dead: boolean;
}

interface TrafficRuntime {
  def: TrafficVehicleDef;
  sprite: Phaser.GameObjects.Image;
  hp: number;
  alive: boolean;
}

interface RocketRuntime {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  speed: number;
}

interface RunState {
  stageId: string;
  character: PlayableCharacterId;
  lives: number;
  score: number;
  copies: number;
  lectures: number;
  usbKeys: number;
  sublevelUsed: boolean;
  power: PowerState;
  invincibleMs: number;
  hurtMs: number;
  collected: Set<string>;
  usedBlocks: Set<string>;
  brokenBricks: Set<string>;
  bonusLivesGiven: number;
  mainTimeLeftMs: number;
  returnPoint: { x: number; y: number } | null;
  bossDefeated: boolean;
  difficulty: Difficulty;
  loadout: PowerLoadout;
}

interface Keys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  run: Phaser.Input.Keyboard.Key[];
  shoot: Phaser.Input.Keyboard.Key;
  interact: Phaser.Input.Keyboard.Key;
  back: Phaser.Input.Keyboard.Key;
  pause: Phaser.Input.Keyboard.Key;
}

const SOLID_CHARS = new Set(['#', '=', '?', 'C', 'N', 'S', 'R', 'B', 'D', 'w', '1', '2', 'X']);
const BLOCK_CHARS = new Set(['?', 'C', 'N', 'S', 'R', 'B', 'D']);
const HURT_INVULN_MS = 1500;
const STAR_MS = 8000;
const NOTE_SPEED = 240;
const NOTE_BOUNCE = 240;
const NOTE_LIFETIME_MS = 1800;
const SHOOT_COOLDOWN_MS = 240;
const BOSS_TRIGGER_OFFSET = 28;
const BOSS_RESPAWN_OFFSET = 30;
const BOSS_GATE_OFFSET = 10;
const BOSS_GATE_WIDTH = 20;
const BOSS_GATE_HEIGHT = VIEW_H - TILE;
const BOSS_CAMERA_PAN_MS = 900;
const BOSS_INTRO_MS = 2500;
const GOAL_FLAG_W = 132;
const GOAL_FLAG_H = 46;
const ENEMY_CHAR: Readonly<Record<string, EnemyKind>> = { e: 'bug', t: 'troll', p: 'popup' };
const POWER_BY_CONTENT: Readonly<Record<Exclude<BlockContent, '?'>, PowerUpItem>> = {
  C: 'coffee',
  N: 'note',
  S: 'star',
  R: 'rtt',
};
const POWER_TEXTURE: Readonly<Record<PowerUpItem, string>> = {
  coffee: 'power-coffee',
  note: 'power-note',
  star: 'power-star',
  rtt: 'power-rtt',
};

let activeRun: RunState | null = null;

function carryLoadout(
  carryOver: CarryOver | null,
  difficulty: Difficulty,
  power: PowerState,
): PowerLoadout {
  if (difficulty !== 'easy' || power === 'normal') return createLoadout();
  const loadout = { ...(carryOver?.loadout ?? createLoadout()) };
  if (loadout.grow < 1) loadout.grow = 1;
  if (power === 'super') loadout.note = 0;
  if (power === 'notes' && loadout.note < 1) loadout.note = 1;
  return loadout;
}

function createRun(
  stageId: string,
  mainTimeLimitMs: number,
  difficulty: Difficulty,
  carryOver: CarryOver | null = null,
  character: PlayableCharacterId = 'beuz',
): RunState {
  const power: PowerState = carryOver?.power ?? 'normal';
  return {
    stageId,
    character,
    difficulty,
    loadout: carryLoadout(carryOver, difficulty, power),
    lives: carriedStartLives(difficulty, carryOver?.lives),
    score: 0,
    copies: 0,
    lectures: 0,
    usbKeys: 0,
    sublevelUsed: false,
    power,
    invincibleMs: 0,
    hurtMs: 0,
    collected: new Set<string>(),
    usedBlocks: new Set<string>(),
    brokenBricks: new Set<string>(),
    bonusLivesGiven: 0,
    mainTimeLeftMs: mainTimeLimitMs,
    returnPoint: null,
    bossDefeated: false,
  };
}

export class LevelScene extends Phaser.Scene {
  private run!: RunState;
  private stageId = 'highway';
  private mainLevel!: LevelDefinition;
  private roomDef!: LevelDefinition | SublevelDefinition;
  private theme = 'campus' as LevelDefinition['theme'];
  private backdrop = 'campus' as LevelDefinition['backdrop'];
  private grid: string[][] = [];
  private roomKey = 'main';
  private isSub = false;
  private worldW = 0;
  private worldH = 0;
  private roomTimeLimitMs = 0;
  private timeLeftMs = 0;
  private spawnPoint = { x: 0, y: 0 };

  private player!: Player;
  private keys!: Keys;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.StaticGroup;
  private enemiesGroup!: Phaser.Physics.Arcade.Group;
  private collectGroup!: Phaser.Physics.Arcade.Group;
  private powerups!: Phaser.Physics.Arcade.Group;
  private noteGroup!: Phaser.Physics.Arcade.Group;
  private mechanismGroup!: Phaser.Physics.Arcade.Group;
  private shooterGroup!: Phaser.Physics.Arcade.Group;
  private shooterProjectileGroup!: Phaser.Physics.Arcade.Group;
  private trafficGroup!: Phaser.Physics.Arcade.StaticGroup;
  private mechanismClockMs = 0;
  private movingViews: MovingPlatformView[] = [];
  private elevatorViews: ElevatorView[] = [];
  private rotatorViews: RotatorView[] = [];
  private shooterRuntimes: ShooterRuntime[] = [];
  private vehicleSection: HighwaySectionDef | null = null;
  private vehicleActive = false;
  private vehicleX = 0;
  private vehicleSpeed = 0;
  private vehicleCooldownMs = 0;
  private vehicleTraffic: TrafficRuntime[] = [];
  private vehicleRockets: RocketRuntime[] = [];
  private vehicleCar: Phaser.GameObjects.Image | null = null;
  private vehicleDriver: Phaser.GameObjects.Sprite | null = null;
  private vehicleBlocker: Phaser.Physics.Arcade.Image | null = null;
  private vehicleTransition: 'enter' | 'exit' | null = null;
  private vehicleFacing: 1 | -1 = 1;
  private vehicleTurning = false;
  private vehicleBoosting = false;
  private vehicleDustMs = 0;
  private vehicleStreakMs = 0;
  private enemies: Enemy[] = [];
  private blocks = new Map<string, Phaser.Physics.Arcade.Image>();
  private blockMeta = new Map<string, BlockMeta>();
  private computers: ComputerSlot[] = [];
  private goal: { x: number; topY: number; bottomY: number } | null = null;
  private goalFlag: Phaser.GameObjects.Container | null = null;
  private goalSequence = false;

  private boss: Boss | null = null;
  private arenaLeft = 0;
  private arenaGroundY = 0;
  private bossWall: Phaser.GameObjects.Rectangle | null = null;
  private bossGate: Phaser.GameObjects.Container | null = null;
  private bossTitle: Phaser.GameObjects.Container | null = null;
  private bossIntroActive = false;
  private bossProjectiles: Phaser.Physics.Arcade.Group | null = null;
  private bossFalling: Phaser.Physics.Arcade.Group | null = null;
  private bossStrikes: PendingStrike[] = [];
  private bossFightActive = false;
  private bossReached = false;
  private bossOutroPending = false;
  private bossOutroTimer: Phaser.Time.TimerEvent | null = null;
  private bossContactGraceMs = 0;
  private bossHudPanel!: Phaser.GameObjects.Graphics;
  private bossHudPips!: Phaser.GameObjects.Graphics;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossStatusText!: Phaser.GameObjects.Text;

  private shootCooldownMs = 0;
  private pauseGuardMs = 0;
  private transitioning = false;
  private dying = false;
  private deathFx: Phaser.GameObjects.Container | null = null;
  private stageComplete = false;
  private recordBanner: Phaser.GameObjects.Container | null = null;
  private promptText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private toastHideAt = 0;
  private copiesText!: Phaser.GameObjects.Text;
  private lecturesText!: Phaser.GameObjects.Text;
  private keysText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private powerText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;

  constructor() {
    super('LevelScene');
  }

  create(data: LevelSceneData = {}): void {
    const stageId = data.stageId ?? 'highway';
    const mainLevel = getLevel(stageId);
    if (!mainLevel) {
      this.scene.start('WorldMapScene');
      return;
    }
    this.stageId = stageId;
    this.mainLevel = mainLevel;
    this.transitioning = false;
    this.dying = false;
    this.deathFx = null;
    this.stageComplete = false;
    this.recordBanner = null;
    this.enemies = [];
    this.blocks = new Map();
    this.blockMeta = new Map();
    this.computers = [];
    this.goal = null;
    this.goalFlag = null;
    this.goalSequence = false;
    this.boss = null;
    this.bossWall = null;
    this.bossGate = null;
    this.bossTitle = null;
    this.bossIntroActive = false;
    this.bossProjectiles = null;
    this.bossFalling = null;
    this.bossStrikes = [];
    this.bossFightActive = false;
    this.bossReached = false;
    this.bossOutroPending = false;
    this.bossOutroTimer = null;
    this.bossContactGraceMs = 0;
    this.shootCooldownMs = 0;
    this.pauseGuardMs = 0;
    this.mechanismClockMs = 0;
    this.movingViews = [];
    this.elevatorViews = [];
    this.rotatorViews = [];
    this.shooterRuntimes = [];
    this.vehicleSection = null;
    this.vehicleActive = false;
    this.vehicleX = 0;
    this.vehicleSpeed = 0;
    this.vehicleCooldownMs = 0;
    this.vehicleTraffic = [];
    this.vehicleRockets = [];
    this.vehicleCar = null;
    this.vehicleDriver = null;
    this.vehicleBlocker = null;
    this.vehicleTransition = null;
    this.vehicleFacing = 1;
    this.vehicleTurning = false;

    if (!activeRun || activeRun.stageId !== stageId || data.fresh) {
      const save = loadSave();
      activeRun = createRun(
        stageId,
        mainLevel.timeLimit * 1000,
        save.settings.difficulty,
        save.carryOver,
        save.selectedCharacter,
      );
    }
    this.run = activeRun;

    const room = data.room ?? 'main';
    let isSub = typeof room === 'number';
    let subDef: SublevelDefinition | undefined =
      typeof room === 'number' ? mainLevel.sublevels[room] : undefined;
    if (isSub && !subDef) isSub = false;
    this.isSub = isSub;

    if (isSub && subDef) {
      this.roomDef = subDef;
      this.roomKey = subDef.id;
      this.theme = 'archive';
      this.backdrop = 'datacenter';
      this.roomTimeLimitMs = subDef.timeLimit * 1000;
      this.timeLeftMs = this.roomTimeLimitMs;
    } else {
      this.roomDef = mainLevel;
      this.roomKey = 'main';
      this.theme = mainLevel.theme;
      this.backdrop = mainLevel.backdrop;
      this.roomTimeLimitMs = mainLevel.timeLimit * 1000;
      this.timeLeftMs = this.run.mainTimeLeftMs;
    }

    this.spawnPoint = data.spawnOverride
      ? { x: data.spawnOverride.x, y: data.spawnOverride.y }
      : { x: this.roomDef.spawn.x, y: this.roomDef.spawn.y };

    this.grid = this.roomDef.rows.map((row) => row.split(''));
    this.worldW = this.roomDef.width * TILE;
    this.worldH = this.roomDef.height * TILE;

    this.physics.world.setBounds(0, 0, this.worldW, this.worldH + 260);

    this.add
      .image(UI_OFFSET_X, UI_OFFSET_Y, `bg-${this.backdrop}-sky`)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-20);
    this.add
      .image(UI_OFFSET_X, UI_OFFSET_Y, `bg-${this.backdrop}-far`)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-15);

    this.solids = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();
    this.enemiesGroup = this.physics.add.group();
    this.collectGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.powerups = this.physics.add.group({ allowGravity: true });
    this.noteGroup = this.physics.add.group({ allowGravity: true });
    this.mechanismGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.shooterGroup = this.physics.add.group({ allowGravity: true });
    this.shooterProjectileGroup = this.physics.add.group({ allowGravity: false });
    this.trafficGroup = this.physics.add.staticGroup();

    this.buildRoom();
    this.buildMechanisms();
    this.buildShooters();
    this.buildHighwaySection();

    this.player = new Player(
      this,
      this.spawnPoint.x,
      this.spawnPoint.y,
      PLAYER_TUNING,
      this.run.character,
    );
    this.applyRunStateToPlayer();
    this.physics.add.collider(this.player, this.solids, (_playerObj, solidObj) => {
      this.handlePlayerSolid(solidObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.enemiesGroup, this.solids);
    this.physics.add.collider(this.enemiesGroup, this.trafficGroup);
    this.physics.add.collider(this.powerups, this.solids);
    this.physics.add.collider(this.noteGroup, this.solids, (noteObj) => {
      this.handleNoteSolid(noteObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.enemiesGroup, this.mechanismGroup);
    this.physics.add.collider(this.powerups, this.mechanismGroup);
    this.physics.add.collider(this.noteGroup, this.mechanismGroup, (noteObj) => {
      this.handleNoteSolid(noteObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.shooterGroup, this.solids);
    this.physics.add.collider(this.shooterGroup, this.mechanismGroup);
    this.physics.add.collider(this.shooterProjectileGroup, this.solids, (proj) => {
      const image = proj as Phaser.Physics.Arcade.Image;
      if (image.active) image.destroy();
    });
    this.physics.add.collider(this.shooterProjectileGroup, this.mechanismGroup, (proj) => {
      const image = proj as Phaser.Physics.Arcade.Image;
      if (image.active) image.destroy();
    });
    this.physics.add.overlap(this.player, this.shooterGroup, (_playerObj, shooterObj) => {
      this.handleShooterContact(shooterObj as Phaser.Physics.Arcade.Sprite);
    });
    this.physics.add.overlap(this.player, this.shooterProjectileGroup, (_playerObj, projObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Image;
      if (!proj.active) return;
      proj.destroy();
      this.damagePlayer();
    });
    this.physics.add.overlap(this.noteGroup, this.shooterGroup, (noteObj, shooterObj) => {
      const note = noteObj as Phaser.Physics.Arcade.Image;
      if (!note.active) return;
      note.destroy();
      this.defeatShooter(shooterObj as Phaser.Physics.Arcade.Sprite);
    });

    this.physics.add.collider(this.player, this.trafficGroup);
    if (this.vehicleBlocker) this.physics.add.collider(this.player, this.vehicleBlocker);
    this.physics.add.overlap(this.player, this.collectGroup, (_playerObj, itemObj) => {
      this.collectItem(itemObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.hazards, () => {
      this.damagePlayer();
    });
    this.physics.add.overlap(this.player, this.enemiesGroup, (_playerObj, enemyObj) => {
      this.handleEnemy(enemyObj as Enemy);
    });
    this.physics.add.overlap(this.player, this.powerups, (_playerObj, itemObj) => {
      this.collectPowerUp(itemObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.noteGroup, this.enemiesGroup, (noteObj, enemyObj) => {
      this.handleNoteHitsEnemy(
        noteObj as Phaser.Physics.Arcade.Image,
        enemyObj as Enemy,
      );
    });

    this.cameras.main.setZoom(RENDER_SCALE);
    this.cameras.main.setScroll(CAMERA_SCROLL_X, CAMERA_SCROLL_Y);
    this.cameras.main.setBounds(0, 0, this.worldW, this.worldH);
    this.cameras.main.startFollow(this.player, false, 0.14, 0.14);
    this.cameras.main.setDeadzone(60, 80);
    this.cameras.main.fadeIn(180, 13, 17, 26);

    this.setupKeys();
    this.buildHud();
    if (!this.isSub && mainLevel.boss) this.setupBossArena();
    if (data.startAtBoss && this.boss && !this.run.bossDefeated) {
      this.player.resetAt(this.arenaLeft + BOSS_RESPAWN_OFFSET, this.arenaGroundY);
      const cam = this.cameras.main;
      cam.stopFollow();
      setLogicalCameraScroll(cam, this.arenaLeft, this.worldH - VIEW_H);
    }
    this.updateHud();
    if (!data.spawnOverride && !data.startAtBoss) this.showBanner();
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    if (!this.dying) this.player.updateStatus(dt);
    this.updateHud();
    this.updateToast(time);

    if (
      this.dying ||
      this.stageComplete ||
      this.transitioning ||
      this.goalSequence ||
      this.bossIntroActive
    ) {
      return;
    }

    this.shootCooldownMs = Math.max(0, this.shootCooldownMs - dt);
    this.pauseGuardMs = Math.max(0, this.pauseGuardMs - dt);
    if (
      this.pauseGuardMs <= 0 &&
      (Phaser.Input.Keyboard.JustDown(this.keys.pause) ||
        Phaser.Input.Keyboard.JustDown(this.keys.back))
    ) {
      this.openPause();
      return;
    }

    this.mechanismClockMs += dt;
    if (this.vehicleTransition) {
      this.updateTimer(dt);
      return;
    }
    if (this.vehicleActive) {
      this.updateEnemies(dt);
      this.updateShooters(dt);
      this.updateShooterProjectiles(dt);
      this.updateNotes(dt);
      this.updatePowerUps();
      this.updateTimer(dt);
      this.updateVehicle(dt);
      if (this.vehicleActive) this.runOverEnemiesWithVehicle();
      return;
    }
    this.updateMechanisms();
    this.applyPlatformSupport();

    const input: PlayerInput = {
      left: this.keys.left.some((k) => k.isDown),
      right: this.keys.right.some((k) => k.isDown),
      jump: this.keys.jump.some((k) => k.isDown),
      down: this.keys.down.some((k) => k.isDown),
      run: this.keys.run.some((k) => k.isDown),
    };
    this.player.updateMovement(dt, input);
    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot)) this.tryShoot();

    this.updateEnemies(dt);
    this.updateShooters(dt);
    this.updateShooterProjectiles(dt);
    this.updateNotes(dt);
    this.updatePowerUps();
    this.updateTimer(dt);
    this.updateBoss(dt);
    this.updateBossHazards(dt, time);

    if (this.stageComplete || this.transitioning) return;

    if (!this.updateVehicleInteraction()) this.updateComputerInteraction();
    if (this.vehicleTransition) return;

    if (this.player.y > this.worldH + 60) {
      this.loseLife();
      return;
    }
    this.checkGoal();
  }

  private pingPong(
    from: number,
    to: number,
    speed: number,
    pauseMs: number,
    phase: number,
    timeMs: number,
  ): number {
    const dist = Math.abs(to - from);
    if (dist <= 0 || speed <= 0) return from;
    const travel = (dist / speed) * 1000;
    const pause = Math.max(0, pauseMs);
    const cycle = 2 * (travel + pause);
    let t = (((timeMs + phase * cycle) % cycle) + cycle) % cycle;
    if (t < pause) return from;
    t -= pause;
    if (t < travel) return from + (to - from) * (t / travel);
    t -= travel;
    if (t < pause) return to;
    t -= pause;
    return to + (from - to) * (t / travel);
  }

  private rotatorPosition(
    def: RotatingPlatformDef,
    timeMs: number,
  ): { x: number; y: number } {
    const omega = (def.speedDeg * Math.PI) / 180;
    const angle = def.phase + (timeMs / 1000) * omega;
    return {
      x: def.cx + Math.cos(angle) * def.radius - def.length / 2,
      y: def.cy + Math.sin(angle) * def.radius - def.thickness / 2,
    };
  }

  private ensureMechanismTexture(
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ): void {
    if (this.textures.exists(key)) return;
    const g = this.add.graphics();
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  private ensurePlatformTexture(width: number, height: number): string {
    const key = `mech-platform-${this.theme}-${width}x${height}`;
    const palette = TILESET_PALETTES[this.theme];
    const edge = hexColor(palette.platformEdge);
    const body = hexColor(palette.platform);
    const top = hexColor(palette.platformTop);
    const rivet = hexColor(palette.rivet);
    this.ensureMechanismTexture(key, width, height, (g) => {
      g.fillStyle(edge, 1);
      g.fillRect(0, 0, width, height);
      g.fillStyle(body, 1);
      g.fillRect(2, 2, width - 4, height - 4);
      g.fillStyle(top, 1);
      g.fillRect(2, 2, width - 4, 3);
      g.fillStyle(edge, 1);
      g.fillRect(2, height - 4, width - 4, 2);
      g.fillStyle(rivet, 1);
      for (let x = 5; x < width - 4; x += 14) g.fillRect(x, Math.round(height / 2) - 2, 2, 3);
    });
    return key;
  }

  private buildMechanisms(): void {
    if (this.isSub) return;
    for (const def of this.mainLevel.movingPlatforms ?? []) {
      const key = this.ensurePlatformTexture(def.width, def.height);
      const x = this.pingPong(def.fromX, def.toX, def.speed, def.pauseMs, def.phase, 0);
      const image = this.mechanismGroup.create(x, def.y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.movingViews.push({ def, image, x, y: def.y });
    }
    for (const def of this.mainLevel.elevators ?? []) {
      const key = this.ensurePlatformTexture(def.width, def.height);
      const y = this.pingPong(def.yBottom, def.yTop, def.speed, def.pauseMs, def.phase, 0);
      const image = this.mechanismGroup.create(def.x, y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.elevatorViews.push({ def, image, x: def.x, y });
    }
    for (const def of this.mainLevel.rotatingPlatforms ?? []) {
      const key = this.ensurePlatformTexture(def.length, def.thickness);
      const pos = this.rotatorPosition(def, 0);
      const image = this.mechanismGroup.create(pos.x, pos.y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.rotatorViews.push({ def, image, x: pos.x, y: pos.y });
    }
  }

  private isStandingOn(px: number, py: number, pw: number): boolean {
    if (this.vehicleActive) return false;
    const body = this.player.body;
    if (!body.enable) return false;
    return Math.abs(body.bottom - py) <= 5 && body.right > px + 1 && body.left < px + pw - 1;
  }

  private shiftPlayerBody(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const body = this.player.body;
    body.position.x += dx;
    body.position.y += dy;
    body.updateCenter();
    this.player.x += dx;
    this.player.y += dy;
    body.prevFrame.x += dx;
    body.prevFrame.y += dy;
  }

  private carryPlayer(dx: number, dy: number): void {
    this.shiftPlayerBody(dx, dy);
  }

  private applyPlatformSupport(): void {
    if (this.vehicleActive || this.dying) {
      this.player.setSupported(false);
      return;
    }
    const body = this.player.body;
    if (!body.enable) {
      this.player.setSupported(false);
      return;
    }
    let supported = false;
    const trySupport = (px: number, py: number, pw: number): void => {
      if (supported) return;
      const horizontal = body.right > px + 1 && body.left < px + pw - 1;
      if (!horizontal || body.velocity.y < -5) return;
      const gap = body.bottom - py;
      if (gap < -2 || gap > 16) return;
      if (gap > 2 && body.velocity.y <= 0) return;
      if (Math.abs(gap) > 0.01) {
        this.shiftPlayerBody(0, -gap);
      }
      body.setVelocityY(0);
      supported = true;
    };
    for (const view of this.movingViews) trySupport(view.x, view.y, view.def.width);
    for (const view of this.elevatorViews) trySupport(view.x, view.y, view.def.width);
    for (const view of this.rotatorViews) trySupport(view.x, view.y, view.def.length);
    this.player.setSupported(supported);
  }

  private updateMechanisms(): void {
    for (const view of this.movingViews) {
      const nextX = this.pingPong(
        view.def.fromX,
        view.def.toX,
        view.def.speed,
        view.def.pauseMs,
        view.def.phase,
        this.mechanismClockMs,
      );
      const dx = nextX - view.x;
      if (dx === 0) continue;
      const riding = this.isStandingOn(view.x, view.y, view.def.width);
      view.x = nextX;
      view.image.setX(nextX);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.carryPlayer(dx, 0);
    }
    for (const view of this.elevatorViews) {
      const nextY = this.pingPong(
        view.def.yBottom,
        view.def.yTop,
        view.def.speed,
        view.def.pauseMs,
        view.def.phase,
        this.mechanismClockMs,
      );
      const dy = nextY - view.y;
      if (dy === 0) continue;
      const riding = this.isStandingOn(view.x, view.y, view.def.width);
      view.y = nextY;
      view.image.setY(nextY);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.carryPlayer(0, dy);
    }
    for (const view of this.rotatorViews) {
      const next = this.rotatorPosition(view.def, this.mechanismClockMs);
      const dx = next.x - view.x;
      const dy = next.y - view.y;
      if (dx === 0 && dy === 0) continue;
      const riding = this.isStandingOn(view.x, view.y, view.def.length);
      view.x = next.x;
      view.y = next.y;
      view.image.setPosition(view.x, view.y);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.carryPlayer(dx, dy);
    }
  }

  private ensureShooterTextures(): void {
    this.ensureMechanismTexture('mech-shooter', 16, 14, (g) => {
      g.fillStyle(0x1f1830, 1);
      g.fillRoundedRect(1, 3, 13, 10, 2);
      g.fillStyle(0x4b3d9e, 1);
      g.fillRect(3, 5, 9, 5);
      g.fillStyle(0x3f7cc9, 1);
      g.fillRect(9, 1, 6, 4);
      g.fillStyle(0xff5c7a, 1);
      g.fillCircle(9, 8, 2);
      g.fillStyle(0xd6d1c3, 1);
      g.fillRect(1, 12, 13, 2);
    });
    this.ensureMechanismTexture('mech-projectile', 10, 6, (g) => {
      g.fillStyle(0x1f1830, 1);
      g.fillRoundedRect(0, 0, 10, 6, 2);
      g.fillStyle(0xff5c7a, 1);
      g.fillRoundedRect(1, 1, 8, 4, 2);
      g.fillStyle(0xfff0c8, 1);
      g.fillRect(3, 2, 4, 2);
    });
  }

  private buildShooters(): void {
    if (this.isSub) return;
    const shooters = this.mainLevel.shooters ?? [];
    if (shooters.length === 0) return;
    this.ensureShooterTextures();
    for (const def of shooters) {
      const sprite = this.shooterGroup.create(def.x, def.y, 'mech-shooter') as Phaser.Physics.Arcade.Sprite;
      sprite.setOrigin(0.5, 1).setDepth(5).setFlipX(def.dir < 0);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(12, 12);
      body.setOffset(2, 2);
      body.setGravityY(1300);
      this.shooterRuntimes.push({
        def,
        sprite,
        nextShotAt: def.phaseMs,
        flashMs: 0,
        dead: false,
      });
    }
  }

  private isPlayerNearShooter(def: ShooterDef): boolean {
    const dx = this.player.x - def.x;
    return dx * def.dir >= -16 && Math.abs(dx) <= def.range + 70 && Math.abs(this.player.y - def.y) <= 90;
  }

  private updateShooters(dt: number): void {
    if (this.vehicleActive) return;
    for (const runtime of this.shooterRuntimes) {
      if (runtime.dead || !runtime.sprite.active) continue;
      if (this.mechanismClockMs >= runtime.nextShotAt) {
        if (this.isPlayerNearShooter(runtime.def)) {
          runtime.flashMs = 260;
          runtime.sprite.setTint(0xff5c7a);
          runtime.nextShotAt = this.mechanismClockMs + runtime.def.intervalMs;
        } else {
          runtime.nextShotAt = this.mechanismClockMs + 300;
        }
      }
      if (runtime.flashMs > 0) {
        runtime.flashMs -= dt;
        if (runtime.flashMs <= 0) {
          runtime.sprite.clearTint();
          this.spawnShooterProjectile(runtime.def);
        }
      }
    }
  }

  private spawnShooterProjectile(def: ShooterDef): void {
    const proj = this.shooterProjectileGroup.create(
      def.x + def.dir * 9,
      def.y - 9,
      'mech-projectile',
    ) as Phaser.Physics.Arcade.Image;
    proj.setDepth(7).setFlipX(def.dir < 0);
    const body = proj.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocityX(def.dir * def.speed);
    proj.setData('dir', def.dir).setData('traveled', 0).setData('range', def.range);
  }

  private updateShooterProjectiles(dt: number): void {
    for (const child of [...this.shooterProjectileGroup.getChildren()]) {
      const proj = child as Phaser.Physics.Arcade.Image;
      if (!proj.active) continue;
      const speed = Math.abs((proj.body as Phaser.Physics.Arcade.Body).velocity.x) || 82;
      const next = (proj.getData('traveled') as number) + speed * (dt / 1000);
      proj.setData('traveled', next);
      const range = proj.getData('range') as number;
      if (next >= range || proj.x < -20 || proj.x > this.worldW + 20 || proj.y > this.worldH + 20) {
        proj.destroy();
      }
    }
  }

  private handleShooterContact(sprite: Phaser.Physics.Arcade.Sprite): void {
    const runtime = this.shooterRuntimes.find((entry) => entry.sprite === sprite);
    if (!runtime || runtime.dead || !sprite.active) return;
    if (this.player.isInvincible) {
      this.defeatShooter(sprite);
      return;
    }
    const pb = this.player.body;
    const sb = sprite.body as Phaser.Physics.Arcade.Body;
    const stomp = isEnemyStompContact({
      feet: pb.bottom,
      prevFeet: pb.prev.y + pb.height,
      vy: pb.velocity.y,
      enemyTop: sb.top,
      prevEnemyTop: sb.prev.y,
      enemyBottom: sb.bottom,
      enemyHeight: sb.height,
    });
    if (stomp) {
      this.defeatShooter(sprite);
      const held = this.keys.jump.some((k) => k.isDown);
      this.player.bounce(held ? -330 : -270);
    }
  }

  private defeatShooter(sprite: Phaser.Physics.Arcade.Sprite): void {
    const runtime = this.shooterRuntimes.find((entry) => entry.sprite === sprite);
    if (!runtime || runtime.dead) return;
    runtime.dead = true;
    runtime.sprite.clearTint();
    (runtime.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    runtime.sprite.setVelocity(0, 0);
    this.addScore(200);
    this.tweens.add({
      targets: runtime.sprite,
      y: runtime.sprite.y - 6,
      alpha: 0,
      duration: 220,
      onComplete: () => runtime.sprite.destroy(),
    });
  }

  private ensureHighwayTextures(): void {
    this.ensureMechanismTexture('mech-rocket', 14, 6, (g) => {
      g.fillStyle(0x1f1830, 1);
      g.fillRoundedRect(2, 0, 12, 6, 2);
      g.fillStyle(0xfff6d8, 1);
      g.fillRoundedRect(3, 1, 9, 4, 2);
      g.fillStyle(0xe02358, 1);
      g.fillRect(4, 1, 3, 4);
      g.fillStyle(0xffd95e, 1);
      g.fillTriangle(0, 1, 4, 3, 0, 5);
    });
  }

  private buildHighwaySection(): void {
    if (this.isSub) return;
    const section = this.mainLevel.highway;
    if (!section) return;
    this.ensureHighwayTextures();
    this.vehicleSection = section;
    this.vehicleX = section.carX;
    this.vehicleSpeed = 0;
    this.vehicleCooldownMs = 0;
    this.vehicleTransition = null;
    this.vehicleFacing = 1;
    this.vehicleTurning = false;
    const carTextures = ['traffic-car', 'traffic-car-blue', 'traffic-car-violet'];
    const vanTextures = ['traffic-van', 'traffic-van-gold', 'traffic-van-pink'];
    let carColor = 0;
    let vanColor = 0;
    this.vehicleTraffic = section.traffic.map((def) => {
      const textures = def.kind === 'van' ? vanTextures : carTextures;
      const color = def.kind === 'van' ? vanColor++ : carColor++;
      const sprite = this.trafficGroup.create(
        def.x,
        def.y,
        textures[color % textures.length],
      ) as Phaser.Physics.Arcade.Image;
      sprite.setOrigin(0.5, 1).setDepth(4);
      sprite.refreshBody();
      return { def, sprite, hp: def.hp, alive: true };
    });
    this.vehicleCar = this.add
      .image(section.carX, section.roadY, 'car-beuz')
      .setOrigin(0.5, 1)
      .setDepth(6);
    const def = CHARACTERS.find((character) => character.id === this.run.character) ?? CHARACTERS[0];
    const driverScale = Math.min(22 / def.size[1], 18 / def.size[0]);
    this.vehicleDriver = this.add
      .sprite(section.carX - 4, section.roadY - 5, `${def.id}-idle-0`)
      .setOrigin(0.5, 1)
      .setScale(driverScale)
      .setDepth(5.95)
      .setVisible(false);
    if (this.anims.exists(`${def.id}-idle`)) this.vehicleDriver.play(`${def.id}-idle`);
    this.vehicleBlocker = this.physics.add
      .staticImage(section.carX, section.roadY - 14, 'car-beuz')
      .setVisible(false);
  }

  private syncVehicleBlocker(enabled: boolean): void {
    const blocker = this.vehicleBlocker;
    const section = this.vehicleSection;
    if (!blocker || !section) return;
    const body = blocker.body as Phaser.Physics.Arcade.StaticBody;
    if (!enabled) {
      body.enable = false;
      return;
    }
    blocker.setPosition(this.vehicleX, section.roadY - 14);
    blocker.refreshBody();
    body.enable = true;
  }

  private spawnVehicleExplosion(x: number, y: number, big: boolean): void {
    const cy = y - (big ? 12 : 9);
    const depth = 9;
    const flash = this.add.circle(x, cy, big ? 10 : 7, 0xfff6d8, 0.95).setDepth(depth);
    this.tweens.add({
      targets: flash,
      scale: big ? 3 : 2,
      alpha: 0,
      duration: big ? 220 : 160,
      ease: 'Quad.out',
      onComplete: () => flash.destroy(),
    });
    const ring = this.add
      .circle(x, cy, big ? 9 : 6, 0xffd95e, 0)
      .setStrokeStyle(big ? 2.5 : 1.5, 0xffd95e, 0.9)
      .setDepth(depth);
    this.tweens.add({
      targets: ring,
      scale: big ? 4.2 : 2.6,
      alpha: 0,
      duration: big ? 340 : 230,
      ease: 'Cubic.out',
      onComplete: () => ring.destroy(),
    });
    const colors = [0xffd95e, 0xff9a3d, 0xff5c7a, 0xfff6d8];
    const count = big ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (i % 2 ? 0.3 : 0);
      const dist = (big ? 22 : 14) * (0.55 + ((i * 7) % 5) / 5);
      const puff = this.add
        .circle(x, cy, big ? 5 + (i % 3) : 3 + (i % 2), colors[i % colors.length], 0.95)
        .setDepth(depth);
      this.tweens.add({
        targets: puff,
        x: x + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist * 0.8 - (big ? 8 : 4),
        scale: big ? 0.35 : 0.5,
        alpha: 0,
        duration: big ? 420 + ((i * 30) % 140) : 280 + ((i * 20) % 100),
        ease: 'Quad.out',
        onComplete: () => puff.destroy(),
      });
    }
    const smokeCount = big ? 5 : 2;
    for (let i = 0; i < smokeCount; i++) {
      const smoke = this.add
        .image(x + (i % 2 ? 8 : -8), cy - 4, 'fx-dust')
        .setOrigin(0.5, 1)
        .setDepth(depth)
        .setTint(i % 2 ? 0x39324f : 0x8f96a8)
        .setScale(big ? 1.8 : 1.2)
        .setAlpha(0.85);
      this.tweens.add({
        targets: smoke,
        x: smoke.x + (i % 2 ? 18 : -18) * (0.5 + (i % 3) * 0.25),
        y: smoke.y - (big ? 28 : 16),
        scale: big ? 3.4 : 2.2,
        alpha: 0,
        duration: big ? 650 + ((i * 50) % 150) : 380,
        ease: 'Quad.out',
        onComplete: () => smoke.destroy(),
      });
    }
    if (big) {
      for (let i = 0; i < 8; i++) {
        const angle = Math.PI + (Math.PI * i) / 7;
        const piece = this.add
          .rectangle(x, cy, 3 + (i % 3), 2 + (i % 2), i % 2 ? 0x1f1830 : 0xe02358)
          .setDepth(depth);
        this.tweens.add({
          targets: piece,
          x: x + Math.cos(angle) * (26 + (i % 4) * 8),
          y: cy + Math.sin(angle) * (24 + (i % 3) * 8) - 10,
          angle: (i % 2 ? 1 : -1) * (120 + ((i * 37) % 180)),
          alpha: 0,
          duration: 420 + ((i * 35) % 180),
          ease: 'Quad.out',
          onComplete: () => piece.destroy(),
        });
      }
      this.cameras.main.shake(160, 0.006);
    }
  }

  private runOverEnemiesWithVehicle(): void {
    const section = this.vehicleSection;
    if (!section || !this.vehicleActive) return;
    for (const enemy of [...this.enemies]) {
      if (!enemy.active || enemy.dead) continue;
      if (
        Math.abs(enemy.x - this.vehicleX) <= 30 &&
        enemy.y >= section.roadY - 30 &&
        enemy.y <= section.roadY + 12
      ) {
        this.defeatEnemy(enemy);
      }
    }
  }

  private updateVehicleInteraction(): boolean {
    if (
      !this.vehicleSection ||
      this.vehicleActive ||
      this.vehicleTransition ||
      this.dying
    ) {
      return false;
    }
    const section = this.vehicleSection;
    const dx = Math.abs(this.player.x - this.vehicleX);
    const dy = Math.abs(this.player.y - section.roadY);
    if (dx > 54 || dy > 20) return false;
    this.promptText.setText(fr.levels.prompts.enterCar).setVisible(true).setAlpha(1);
    if (Phaser.Input.Keyboard.JustDown(this.keys.interact)) {
      this.enterVehicle();
      return true;
    }
    return true;
  }

  private chooseExitSide(carX: number): number {
    const minX = 16;
    const maxX = this.worldW - 16;
    const candidates = this.keys.left.some((key) => key.isDown)
      ? [carX - 36, carX + 36]
      : [carX + 36, carX - 36];
    for (const raw of candidates) {
      const x = Phaser.Math.Clamp(raw, minX, maxX);
      if (Math.abs(x - carX) < 30) continue;
      const blocked = this.vehicleTraffic.some(
        (traffic) =>
          traffic.alive && Math.abs(x - traffic.def.x) < traffic.def.width / 2 + 8,
      );
      if (!blocked) return x;
    }
    return Phaser.Math.Clamp(carX + 36, minX, maxX);
  }

  private enterVehicle(): void {
    const section = this.vehicleSection;
    if (!section || this.vehicleActive || this.vehicleTransition) return;
    const player = this.player;
    player.setSupported(false);
    player.body.setVelocity(0, 0);
    player.body.enable = false;
    this.syncVehicleBlocker(false);
    this.vehicleTransition = 'enter';
    this.promptText.setVisible(false);
    player.play(`${player.character}-jump`, true);
    const startX = player.x;
    const startY = player.y;
    const seatX = this.vehicleX - 4 * this.vehicleFacing;
    const seatY = section.roadY - 5;
    const state = { t: 0 };
    this.tweens.add({
      targets: state,
      t: 1,
      duration: 340,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const x = Phaser.Math.Linear(startX, seatX, state.t);
        const y =
          Phaser.Math.Linear(startY, seatY, state.t) -
          Math.sin(Math.PI * state.t) * 30;
        player.setPosition(x, y);
      },
      onComplete: () => {
        player.setVisible(false);
        player.setPosition(seatX, seatY);
        this.syncVehicleVisual();
        this.vehicleDriver?.setVisible(true);
        if (this.vehicleDriver && this.anims.exists(`${player.character}-idle`)) {
          this.vehicleDriver.play(`${player.character}-idle`, true);
        }
        this.vehicleActive = true;
        this.vehicleTransition = null;
        this.vehicleSpeed = 0;
        this.vehicleBoosting = false;
        this.vehicleDustMs = 0;
        this.vehicleStreakMs = 0;
        this.vehicleCooldownMs = 0;
        if (this.vehicleCar) {
          this.cameras.main.startFollow(this.vehicleCar, false, 0.14, 0.14);
          this.cameras.main.setDeadzone(60, 80);
        }
      },
    });
  }

  private exitVehicle(): void {
    const section = this.vehicleSection;
    if (!section) return;
    this.vehicleActive = false;
    this.vehicleTransition = 'exit';
    this.vehicleSpeed = 0;
    this.vehicleBoosting = false;
    this.vehicleCar?.setRotation(0);
    this.promptText.setVisible(false);
    this.vehicleDriver?.setVisible(false).stop();
    for (const rocket of this.vehicleRockets) rocket.image.destroy();
    this.vehicleRockets = [];
    const carX = this.vehicleX;
    const exitX = this.chooseExitSide(carX);
    const seatX = carX - 4 * this.vehicleFacing;
    const seatY = section.roadY - 5;
    const player = this.player;
    player.setSupported(false);
    player.setAngle(0);
    player.setPosition(seatX, seatY);
    player.setVisible(true);
    player.play(`${player.character}-jump`, true);
    this.cameras.main.startFollow(player, false, 0.14, 0.14);
    this.cameras.main.setDeadzone(60, 80);
    const state = { t: 0 };
    this.tweens.add({
      targets: state,
      t: 1,
      duration: 380,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const x = Phaser.Math.Linear(seatX, exitX, state.t);
        const y =
          Phaser.Math.Linear(seatY, section.roadY, state.t) -
          Math.sin(Math.PI * state.t) * 34;
        player.setPosition(x, y);
      },
      onComplete: () => {
        player.resetAt(exitX, section.roadY);
        player.setVisible(true);
        player.body.enable = true;
        this.syncVehicleBlocker(true);
        this.vehicleTransition = null;
      },
    });
  }

  private syncVehicleVisual(yOffset = 0): void {
    const section = this.vehicleSection;
    if (!section) return;
    this.vehicleCar
      ?.setPosition(this.vehicleX, section.roadY - yOffset)
      .setScale(1, 1)
      .setFlipX(this.vehicleFacing < 0)
      .setRotation(0);
    this.vehicleDriver?.setPosition(
      this.vehicleX - 4 * this.vehicleFacing,
      section.roadY - 5,
    );
  }

  private spawnTurnDust(carX: number): void {
    const section = this.vehicleSection;
    if (!section) return;
    for (const dir of [-1, 1]) {
      const puff = this.add
        .image(carX + dir * 14, section.roadY - 2, 'fx-dust')
        .setOrigin(0.5, 1)
        .setDepth(5)
        .setAlpha(0.7)
        .setScale(1.1);
      this.tweens.add({
        targets: puff,
        x: puff.x + dir * 10,
        y: puff.y - 7,
        alpha: 0,
        scaleX: 1.8,
        scaleY: 1.8,
        duration: 260,
        ease: 'Quad.out',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private updateVehicleRunPresentation(dt: number, boosting: boolean): void {
    const section = this.vehicleSection;
    const car = this.vehicleCar;
    if (!section || !car) return;
    const visual = this.vehicleBoosting && boosting && Math.abs(this.vehicleSpeed) > 60;
    if (!visual) {
      this.vehicleDustMs = 0;
      this.vehicleStreakMs = 0;
      return;
    }
    const dir = this.vehicleFacing;
    const t = this.mechanismClockMs;
    car.setRotation(Phaser.Math.DegToRad(dir * 3.2) + Math.sin(t / 48) * 0.015);
    const rumble = Math.abs(Math.sin(t / 58));
    car.y -= rumble;
    this.vehicleDriver?.setY(section.roadY - 5 - rumble);
    this.vehicleDustMs += dt;
    while (this.vehicleDustMs >= 110) {
      this.vehicleDustMs -= 110;
      this.emitVehicleDust(dir, 2);
    }
    this.vehicleStreakMs += dt;
    while (this.vehicleStreakMs >= 140) {
      this.vehicleStreakMs -= 140;
      this.emitVehicleStreak(dir);
    }
  }

  private emitVehicleDust(dir: 1 | -1, count: number): void {
    const section = this.vehicleSection;
    if (!section) return;
    for (let i = 0; i < count; i++) {
      const puff = this.add
        .image(
          this.vehicleX - dir * 14 + (Math.random() * 6 - 3),
          section.roadY - 1 - Math.random() * 2,
          'fx-dust',
        )
        .setOrigin(0.5, 1)
        .setDepth(5)
        .setAlpha(0.72)
        .setScale(1.15 + Math.random() * 0.35);
      const baseScale = puff.scaleX;
      this.tweens.add({
        targets: puff,
        x: puff.x - dir * (11 + Math.random() * 9),
        y: puff.y - (4 + Math.random() * 4),
        scaleX: baseScale * (1.35 + Math.random() * 0.3),
        scaleY: baseScale * (1.35 + Math.random() * 0.3),
        alpha: 0,
        duration: 260 + Math.random() * 120,
        ease: 'Quad.out',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private emitVehicleStreak(dir: 1 | -1): void {
    const section = this.vehicleSection;
    if (!section) return;
    const streak = this.add
      .image(
        this.vehicleX - dir * (26 + Math.random() * 6),
        section.roadY - 8 - Math.random() * 12,
        'fx-streak',
      )
      .setOrigin(0.5, 0.5)
      .setFlipX(dir > 0)
      .setDepth(5.5)
      .setAlpha(0.55)
      .setScale(1.4 + Math.random() * 0.4);
    this.tweens.add({
      targets: streak,
      x: streak.x - dir * (20 + Math.random() * 12),
      alpha: 0,
      duration: 200 + Math.random() * 80,
      ease: 'Quad.out',
      onComplete: () => streak.destroy(),
    });
  }

  private beginTurn(newFacing: 1 | -1): void {
    const section = this.vehicleSection;
    const car = this.vehicleCar;
    if (!section || !car || this.vehicleTurning || newFacing === this.vehicleFacing) return;
    const fromFacing = this.vehicleFacing;
    this.vehicleTurning = true;
    this.vehicleBoosting = false;
    this.vehicleSpeed = 0;
    car.setRotation(0);
    this.vehicleDriver?.setVisible(false);
    this.spawnTurnDust(this.vehicleX);
    const state = { t: 0 };
    this.tweens.add({
      targets: state,
      t: 1,
      duration: 320,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = state.t;
        const sx = Math.max(0.05, Math.abs(Math.cos(Math.PI * t)));
        car.setScale(sx, 1);
        car.setPosition(this.vehicleX, section.roadY - Math.sin(Math.PI * t) * 5);
        if (t >= 0.5 && this.vehicleFacing === fromFacing) {
          this.vehicleFacing = newFacing;
          car.setFlipX(newFacing < 0);
        }
      },
      onComplete: () => {
        this.vehicleFacing = newFacing;
        this.vehicleTurning = false;
        this.syncVehicleVisual();
        if (this.vehicleActive) this.vehicleDriver?.setVisible(true);
        this.spawnTurnDust(this.vehicleX);
      },
    });
  }

  private fireVehicleRocket(): void {
    const section = this.vehicleSection;
    if (!section) return;
    const dir = this.vehicleFacing;
    this.vehicleCooldownMs = 360;
    const rx = this.vehicleX + dir * 28;
    const image = this.add
      .image(rx, section.roadY - 14, 'mech-rocket')
      .setOrigin(0.5, 0.5)
      .setDepth(7)
      .setFlipX(dir < 0);
    this.vehicleRockets.push({
      image,
      x: rx,
      y: section.roadY - 14,
      speed: dir * 320,
    });
  }

  private updateVehicleRockets(dtS: number): void {
    for (let i = this.vehicleRockets.length - 1; i >= 0; i--) {
      const rocket = this.vehicleRockets[i];
      rocket.x += rocket.speed * dtS;
      rocket.image.setPosition(rocket.x, rocket.y);
      let hit = false;
      for (const traffic of this.vehicleTraffic) {
        if (!traffic.alive) continue;
        const leftEdge = traffic.def.x - traffic.def.width / 2;
        const rightEdge = traffic.def.x + traffic.def.width / 2;
        if (rocket.x >= leftEdge && rocket.x <= rightEdge + 6) {
          traffic.hp -= 1;
          rocket.image.destroy();
          this.vehicleRockets.splice(i, 1);
          hit = true;
          this.spawnVehicleExplosion(traffic.def.x, traffic.def.y, traffic.hp <= 0);
          if (traffic.hp <= 0) {
            traffic.alive = false;
            const body = traffic.sprite.body as Phaser.Physics.Arcade.StaticBody;
            if (body) body.enable = false;
            this.addScore(200);
            const sprite = traffic.sprite;
            this.tweens.add({
              targets: sprite,
              y: sprite.y - 10,
              alpha: 0,
              angle: 18,
              duration: 260,
              onComplete: () => sprite.destroy(),
            });
          } else {
            traffic.sprite.setTint(0xffd95e);
            this.time.delayedCall(90, () => {
              if (traffic.sprite.active) traffic.sprite.clearTint();
            });
          }
          break;
        }
      }
      if (!hit) {
        for (const enemy of this.enemies) {
          if (!enemy.active || enemy.dead) continue;
          const eb = enemy.body as Phaser.Physics.Arcade.Body;
          if (
            rocket.x >= enemy.x - eb.halfWidth - 4 &&
            rocket.x <= enemy.x + eb.halfWidth + 4 &&
            rocket.y >= eb.top - 4 &&
            rocket.y <= eb.bottom + 4
          ) {
            rocket.image.destroy();
            this.vehicleRockets.splice(i, 1);
            hit = true;
            this.spawnVehicleExplosion(enemy.x, enemy.y, false);
            this.defeatEnemy(enemy);
            break;
          }
        }
      }
      if (!hit && (rocket.x > this.worldW + 40 || rocket.x < -40)) {
        rocket.image.destroy();
        this.vehicleRockets.splice(i, 1);
      }
    }
  }

  private updateVehicle(dt: number): void {
    const section = this.vehicleSection;
    if (!section) return;
    const dtS = dt / 1000;
    this.promptText.setText(fr.levels.prompts.driveCar).setVisible(true).setAlpha(1);
    this.vehicleCooldownMs = Math.max(0, this.vehicleCooldownMs - dt);
    this.updateVehicleRockets(dtS);
    if (this.vehicleTurning) {
      this.vehicleBoosting = false;
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.interact)) {
      this.exitVehicle();
      return;
    }
    const left = this.keys.left.some((key) => key.isDown);
    const right = this.keys.right.some((key) => key.isDown);
    const desiredDir: 1 | -1 | 0 = right ? 1 : left ? -1 : 0;
    const needsTurn = desiredDir !== 0 && desiredDir !== this.vehicleFacing;
    const boosting =
      this.keys.run.some((key) => key.isDown) && desiredDir !== 0 && !needsTurn;
    this.vehicleBoosting = boosting;
    const target =
      desiredDir === 0 || needsTurn ? 0 : desiredDir > 0 ? (boosting ? 225 : 150) : boosting ? -125 : -80;
    const rate = boosting ? 360 : 260;
    this.vehicleSpeed += Phaser.Math.Clamp(
      target - this.vehicleSpeed,
      -rate * dtS,
      rate * dtS,
    );
    if (target === 0 && Math.abs(this.vehicleSpeed) < 4) this.vehicleSpeed = 0;
    if (needsTurn && Math.abs(this.vehicleSpeed) <= 8) {
      this.vehicleSpeed = 0;
      this.beginTurn(desiredDir);
    }
    if (this.vehicleTurning) return;

    const minX = section.driveStartX + 24;
    const maxX = section.driveEndX - 24;
    let nextX = this.vehicleX + this.vehicleSpeed * dtS;
    let blocked = false;
    for (const traffic of this.vehicleTraffic) {
      if (!traffic.alive) continue;
      const leftEdge = traffic.def.x - traffic.def.width / 2;
      const rightEdge = traffic.def.x + traffic.def.width / 2;
      if (nextX + 22 > leftEdge + 2 && nextX - 22 < rightEdge - 2) {
        if (this.vehicleSpeed > 0) nextX = Math.min(nextX, leftEdge - 22);
        else if (this.vehicleSpeed < 0) nextX = Math.max(nextX, rightEdge + 22);
        blocked = true;
      }
    }
    if (nextX < minX) {
      nextX = minX;
      if (this.vehicleSpeed < 0) this.vehicleSpeed = 0;
    }
    if (nextX > maxX) {
      nextX = maxX;
      if (this.vehicleSpeed > 0) this.vehicleSpeed = 0;
    }
    if (blocked) this.vehicleSpeed = 0;
    this.vehicleX = Phaser.Math.Clamp(nextX, minX, maxX);
    this.syncVehicleVisual();
    this.updateVehicleRunPresentation(dt, boosting);
    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot) && this.vehicleCooldownMs <= 0) {
      this.fireVehicleRocket();
    }
  }

  private buildRoom(): void {
    const rows = this.roomDef.rows;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        const x = c * TILE + TILE / 2;
        const y = r * TILE + TILE / 2;
        const key = `${this.roomKey}:${c},${r}`;

        if (ch === '#') {
          const above = r > 0 ? rows[r - 1][c] : null;
          const tex = levelTileKey(this.theme, above === '#' ? 'ground' : 'ground-top');
          this.solids.create(x, y, tex);
        } else if (ch === '=') {
          this.solids.create(x, y, levelTileKey(this.theme, 'platform'));
        } else if (BLOCK_CHARS.has(ch)) {
          this.buildBlock(c, r, ch, x, y, key);
        } else if (ch === '^') {
          this.hazards.create(x, y, SHARED_TILES.spikes);
        } else if (ch === 'G') {
          const baseY = (r + 1) * TILE;
          this.add.image(x, baseY, SHARED_TILES.goal).setOrigin(0.5, 1).setDepth(-1);
          this.goalFlag = this.createGoalFlag(
            x - GOAL_FLAG_W / 2 - 2,
            baseY - 104,
          ).setDepth(1);
          this.goal = { x, topY: baseY - 110, bottomY: baseY };
        } else if (ch === 'w' || ch === 'X' || ch === '1' || ch === '2') {
          this.buildComputer(r, ch, x, y);
        } else if (
          ch === 'o' ||
          ch === 'm' ||
          ch === 'u' ||
          ch === 's' ||
          ch === 'r'
        ) {
          if (!this.run.collected.has(key)) {
            const tex =
              ch === 'o'
                ? 'collect-copy'
                : ch === 'm'
                  ? 'collect-lecture'
                  : ch === 'u'
                    ? 'item-usb'
                    : ch === 's'
                      ? 'power-star'
                      : 'power-rtt';
            const kind =
              ch === 'o'
                ? 'copy'
                : ch === 'm'
                  ? 'lecture'
                  : ch === 'u'
                    ? 'usb'
                    : ch === 's'
                      ? 'star'
                      : 'rtt';
            const item = this.collectGroup.create(
              x,
              y + 1,
              tex,
            ) as Phaser.Physics.Arcade.Image;
            const body = item.body as Phaser.Physics.Arcade.Body;
            body.setAllowGravity(false);
            body.setImmovable(true);
            item.setDepth(5).setData('kind', kind).setData('key', key);
            this.tweens.add({
              targets: item,
              y: item.y - 2,
              duration: 650 + (c % 4) * 60,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          }
        } else if (ch === 'e' || ch === 't' || ch === 'p') {
          const kind = ENEMY_CHAR[ch] ?? 'bug';
          const enemy = new Enemy(this, x, (r + 1) * TILE, kind);
          enemy.setDepth(4);
          this.enemiesGroup.add(enemy);
          (enemy.body as Phaser.Physics.Arcade.Body).setGravityY(1300);
          this.enemies.push(enemy);
        }
      }
    }
  }

  private buildBlock(
    c: number,
    r: number,
    ch: string,
    x: number,
    y: number,
    key: string,
  ): void {
    if (ch === 'B' || ch === 'D') {
      const fragile = ch === 'D';
      if (this.run.brokenBricks.has(key)) {
        if (fragile) this.spawnUsbKey(x, y);
        return;
      }
      const img = this.solids.create(
        x,
        y,
        levelTileKey(this.theme, 'brick'),
      ) as Phaser.Physics.Arcade.Image;
      img.setData('blockKey', key);
      this.blocks.set(key, img);
      this.blockMeta.set(key, { col: c, row: r, content: null, fragile });
      return;
    }
    const used = this.run.usedBlocks.has(key);
    const tex = used ? SHARED_TILES.questionUsed : SHARED_TILES.question;
    const img = this.solids.create(x, y, tex) as Phaser.Physics.Arcade.Image;
    if (!used) {
      img.setData('blockKey', key);
      this.blocks.set(key, img);
      this.blockMeta.set(key, {
        col: c,
        row: r,
        content: blockContent(ch) ?? '?',
      });
    }
  }

  private createGoalFlag(cx: number, topY: number): Phaser.GameObjects.Container {
    const w = GOAL_FLAG_W;
    const h = GOAL_FLAG_H;
    const container = this.add.container(cx, topY);
    const g = this.add.graphics();
    const outer = [
      { x: -w / 2, y: 0 },
      { x: -w / 2 + 13, y: h / 2 },
      { x: -w / 2, y: h },
      { x: w / 2, y: h },
      { x: w / 2, y: 0 },
    ];
    g.fillStyle(0x070a12, 0.35);
    g.fillPoints(
      outer.map((point) => ({ x: point.x, y: point.y + 2 })),
      true,
    );
    g.fillStyle(0x1f1830, 1);
    g.fillPoints(outer, true);
    g.fillStyle(0xffd95e, 1);
    g.fillPoints(
      [
        { x: -w / 2 + 4, y: 3 },
        { x: -w / 2 + 16, y: h / 2 },
        { x: -w / 2 + 4, y: h - 3 },
        { x: w / 2 - 3, y: h - 3 },
        { x: w / 2 - 3, y: 3 },
      ],
      true,
    );
    g.fillStyle(0x4f8fd8, 1);
    g.fillPoints(
      [
        { x: -w / 2 + 7, y: 6 },
        { x: -w / 2 + 19, y: h / 2 },
        { x: -w / 2 + 7, y: h - 6 },
        { x: w / 2 - 6, y: h - 6 },
        { x: w / 2 - 6, y: 6 },
      ],
      true,
    );
    g.fillStyle(0x7fc7ee, 0.45);
    g.fillPoints(
      [
        { x: -w / 2 + 10, y: 8 },
        { x: -w / 2 + 22, y: 8 },
        { x: w / 2 - 8, y: 8 },
        { x: w / 2 - 8, y: 19 },
        { x: -w / 2 + 17, y: 19 },
      ],
      true,
    );
    for (const ry of [8, h - 8]) {
      g.fillStyle(0x1f1830, 1);
      g.fillCircle(w / 2 + 1, ry, 2.4);
      g.fillStyle(0xc2c8d6, 1);
      g.fillCircle(w / 2 + 1, ry, 1.2);
    }
    container.add(g);

    const title = buildTitleLogo(this, fr.gameTitle, 10, 1.5, 4, 15, {
      animate: false,
      maxWidth: 100,
    });
    container.add(title);

    if (this.textures.exists(TITLE_TEXTURES.tagline)) {
      const tagline = this.add.image(4, 32, TITLE_TEXTURES.tagline).setOrigin(0.5);
      const taglineScale = Math.min(1, 96 / Math.max(1, tagline.displayWidth));
      tagline.setScale(taglineScale);
      container.add(tagline);
    }
    return container;
  }

  private buildComputer(r: number, ch: string, x: number, y: number): void {
    if (ch === 'w') {
      this.solids.create(x, y, 'computer-plain');
      this.computers.push({ kind: 'plain', subIndex: -1, cx: x, bottomY: (r + 1) * TILE });
    } else if (ch === 'X') {
      this.solids.create(x, y, 'computer-exit');
      this.computers.push({ kind: 'exit', subIndex: -1, cx: x, bottomY: (r + 1) * TILE });
    } else {
      const subIndex = ch === '1' ? 0 : 1;
      const hasSub = ch === '1' && this.mainLevel.sublevels.length > 0;
      this.solids.create(x, y, hasSub ? 'computer-usb' : 'computer-plain');
      this.computers.push({
        kind: hasSub ? 'usb' : 'plain',
        subIndex,
        cx: x,
        bottomY: (r + 1) * TILE,
      });
    }
  }

  private applyRunStateToPlayer(): void {
    this.player.setPower(this.run.power, true);
    if (this.run.invincibleMs > 0) this.player.grantStar(this.run.invincibleMs);
    if (this.run.hurtMs > 0) this.player.startHurtInvulnerability(this.run.hurtMs);
  }

  private syncRunFromPlayer(): void {
    this.run.power = this.player.power;
    this.run.invincibleMs = this.player.invincibleRemainingMs;
    this.run.hurtMs = this.player.hurtRemainingMs;
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const bindings = loadSave().settings.keyBindings;
    const keysFor = (action: KeyAction): Phaser.Input.Keyboard.Key[] =>
      actionKeyCodes(action, bindings).map((code) => kb.addKey(code));
    this.keys = {
      left: keysFor('left'),
      right: keysFor('right'),
      jump: keysFor('jump'),
      down: keysFor('down'),
      run: keysFor('run'),
      shoot: keysFor('shoot')[0],
      interact: keysFor('interact')[0],
      back: kb.addKey('ESC'),
      pause: keysFor('pause')[0],
    };
  }

  private solidAt(col: number, row: number): boolean {
    if (row < 0 || row >= this.grid.length) return false;
    if (col < 0 || col >= this.grid[row].length) return false;
    return SOLID_CHARS.has(this.grid[row][col]);
  }

  private updateEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      if (enemy.y > this.worldH + 80) {
        enemy.destroy();
        continue;
      }
      enemy.updateEnemy(dt, (col, row) => this.solidAt(col, row));
      if (enemy.getData('bossMinion') === true && this.boss) {
        const minX = this.arenaLeft + 14;
        const maxX = this.worldW - 14;
        if (enemy.x < minX) {
          enemy.x = minX;
          enemy.turnAround();
        } else if (enemy.x > maxX) {
          enemy.x = maxX;
          enemy.turnAround();
        }
      }
    }
  }

  private tryShoot(): void {
    if (!this.player.canShoot || this.shootCooldownMs > 0) return;
    const live = this.noteGroup.getChildren().filter((child) => child.active).length;
    if (live >= 2) return;
    this.shootCooldownMs = SHOOT_COOLDOWN_MS;
    const dir = this.player.facingDirection;
    const body = this.player.body;
    const sx = this.player.x + dir * 10;
    const sy = body.center.y;
    const note = this.noteGroup.create(sx, sy, 'note-shot') as Phaser.Physics.Arcade.Image;
    const nb = note.body as Phaser.Physics.Arcade.Body;
    nb.setSize(6, 6);
    nb.setGravityY(1100);
    nb.setVelocity(dir * NOTE_SPEED, -80);
    note.setDepth(6).setData('dir', dir).setData('expire', NOTE_LIFETIME_MS);
  }

  private updateNotes(dt: number): void {
    for (const child of [...this.noteGroup.getChildren()]) {
      const note = child as Phaser.Physics.Arcade.Image;
      if (!note.active) continue;
      const remain = (note.getData('expire') as number) - dt;
      note.setData('expire', remain);
      if (remain <= 0 || note.y > this.worldH + 40 || note.y < -40) {
        note.destroy();
      }
    }
  }

  private handleNoteSolid(note: Phaser.Physics.Arcade.Image): void {
    if (!note.active) return;
    const body = note.body as Phaser.Physics.Arcade.Body;
    if (!body.enable) return;
    let dir = note.getData('dir') as number;
    if (body.blocked.left) dir = 1;
    else if (body.blocked.right) dir = -1;
    note.setData('dir', dir);
    body.setVelocityX(dir * NOTE_SPEED);
    if (body.blocked.down) body.setVelocityY(-NOTE_BOUNCE);
    else if (body.blocked.up) body.setVelocityY(30);
  }

  private handleNoteHitsEnemy(
    note: Phaser.Physics.Arcade.Image,
    enemy: Enemy,
  ): void {
    if (!note.active || !enemy.active || enemy.dead) return;
    note.destroy();
    this.defeatEnemy(enemy);
  }

  private updatePowerUps(): void {
    for (const child of this.powerups.getChildren()) {
      const item = child as Phaser.Physics.Arcade.Image;
      if (!item.active) continue;
      const body = item.body as Phaser.Physics.Arcade.Body;
      if (!body.enable) continue;
      const kind = item.getData('kind') as PowerUpItem;
      let dir = item.getData('dir') as number;
      if (body.blocked.left) dir = 1;
      else if (body.blocked.right) dir = -1;
      if (this.bossFightActive) {
        const minX = this.arenaLeft + 12;
        const maxX = this.worldW - 12;
        if (item.x < minX) {
          item.x = minX;
          body.updateFromGameObject();
          dir = 1;
        } else if (item.x > maxX) {
          item.x = maxX;
          body.updateFromGameObject();
          dir = -1;
        }
      }
      item.setData('dir', dir);
      const speed = kind === 'star' ? 72 : 46;
      body.setVelocityX(dir * speed);
      if (kind === 'star' && body.blocked.down) body.setVelocityY(-255);
      if (item.y > this.worldH + 40) item.destroy();
    }
  }

  private collectItem(item: Phaser.Physics.Arcade.Image): void {
    if (!item.active) return;
    const kind = item.getData('kind') as 'copy' | 'lecture' | 'usb' | 'star' | 'rtt';
    const key = item.getData('key') as string;
    this.tweens.killTweensOf(item);
    item.destroy();
    this.run.collected.add(key);
    if (kind === 'usb') {
      this.run.usbKeys += 1;
      this.showToast(fr.levels.messages.usbKeyFound, 1400);
    } else if (kind === 'copy') {
      this.run.copies += 1;
      this.addScore(SCORE.collectible);
      this.checkCollectibleBonus();
    } else if (kind === 'lecture') {
      this.run.lectures += 1;
      this.addScore(SCORE.collectible);
      this.checkCollectibleBonus();
    } else if (kind === 'star') {
      this.player.grantStar(STAR_MS);
      this.addScore(SCORE.bonusPickup);
      this.showToast(fr.levels.messages.invincible, 1300);
    } else {
      this.run.lives = Math.min(99, this.run.lives + 1);
      this.addScore(SCORE.bonusPickup);
      this.showToast(fr.levels.messages.lifeUp, 1100);
    }
  }

  private checkCollectibleBonus(): void {
    const total = this.run.copies + this.run.lectures;
    const extra = Math.floor(total / collectibleThreshold(this.run.difficulty));
    if (extra > this.run.bonusLivesGiven) {
      this.run.lives = Math.min(99, this.run.lives + (extra - this.run.bonusLivesGiven));
      this.run.bonusLivesGiven = extra;
      this.showToast(fr.levels.messages.bonusLife, 1400);
    }
  }

  private collectPowerUp(item: Phaser.Physics.Arcade.Image): void {
    if (!item.active) return;
    const kind = item.getData('kind') as PowerUpItem;
    item.destroy();
    this.addScore(SCORE.powerup);
    if (kind === 'coffee' || kind === 'note') {
      const result =
        kind === 'coffee'
          ? applyGrowPickup(this.run.difficulty, this.player.power, this.run.loadout)
          : applyNotePickup(this.run.difficulty, this.player.power, this.run.loadout);
      this.run.loadout = result.loadout;
      this.player.setPower(result.power);
    } else if (kind === 'star') {
      this.player.grantStar(STAR_MS);
      this.showToast(fr.levels.messages.invincible, 1300);
    } else {
      this.run.lives = Math.min(99, this.run.lives + 1);
      this.showToast(fr.levels.messages.lifeUp, 1100);
    }
    this.syncRunFromPlayer();
  }

  private handlePlayerSolid(solid: Phaser.Physics.Arcade.Image): void {
    if (!this.player.body.touching.up) return;
    const key = solid.getData('blockKey') as string | undefined;
    if (!key) return;
    this.bumpBlock(key);
  }

  private bumpBlock(key: string): void {
    const meta = this.blockMeta.get(key);
    const img = this.blocks.get(key);
    if (!meta || !img) return;

    if (meta.content === null) {
      if (meta.fragile) {
        if (this.player.power === 'normal') {
          this.bumpTween(img);
          this.showToast(fr.levels.messages.needGrownForPlatform, 1100);
          return;
        }
        this.breakBrick(key, meta, img);
        return;
      }
      const canBreak = this.player.power !== 'normal' || this.player.isInvincible;
      if (!canBreak) {
        this.bumpTween(img);
        return;
      }
      this.breakBrick(key, meta, img);
      return;
    }

    if (this.run.usedBlocks.has(key)) return;
    this.run.usedBlocks.add(key);
    this.blockMeta.delete(key);
    this.blocks.delete(key);
    img.setData('blockKey', null);
    img.setTexture(SHARED_TILES.questionUsed);
    this.bumpTween(img);

    if (
      meta.content === '?' ||
      (this.run.difficulty === 'hard' && isHardRewardDowngraded(meta.col, meta.row))
    ) {
      this.spawnBlockCollectible(img);
    } else {
      this.spawnPowerUp(POWER_BY_CONTENT[meta.content], img);
    }
  }

  private bumpTween(img: Phaser.Physics.Arcade.Image): void {
    const baseY = (img.getData('baseY') as number | undefined) ?? img.y;
    img.setData('baseY', baseY);
    this.tweens.killTweensOf(img);
    img.setY(baseY);
    this.tweens.add({
      targets: img,
      y: baseY - 5,
      duration: 70,
      yoyo: true,
    });
  }

  private breakBrick(key: string, meta: BlockMeta, img: Phaser.Physics.Arcade.Image): void {
    const dropX = img.x;
    const dropY = img.y;
    this.run.brokenBricks.add(key);
    this.blocks.delete(key);
    this.blockMeta.delete(key);
    this.grid[meta.row][meta.col] = '.';
    this.tweens.killTweensOf(img);
    img.destroy();
    this.addScore(SCORE.brickBreak);
    if (meta.fragile) this.spawnUsbKey(dropX, dropY);
  }

  private spawnUsbKey(x: number, y: number): void {
    const key = `${this.stageId}:usb-key`;
    if (this.run.collected.has(key)) return;
    const exists = this.collectGroup.getChildren().some((child) => {
      const item = child as Phaser.Physics.Arcade.Image;
      return item.active && item.getData('key') === key;
    });
    if (exists) return;
    const item = this.collectGroup.create(x, y, 'item-usb') as Phaser.Physics.Arcade.Image;
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    item.setDepth(5).setData('kind', 'usb').setData('key', key);
    this.tweens.add({
      targets: item,
      y: item.y - 3,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private spawnBlockCollectible(img: Phaser.Physics.Arcade.Image): void {
    const makeLecture = this.run.lectures < this.run.copies;
    const tex = makeLecture ? 'collect-lecture' : 'collect-copy';
    if (makeLecture) this.run.lectures += 1;
    else this.run.copies += 1;
    this.addScore(SCORE.blockCollectible);
    const pop = this.add.image(img.x, img.y - 14, tex).setDepth(8);
    this.tweens.add({
      targets: pop,
      y: pop.y - 24,
      alpha: 0,
      duration: 430,
      ease: 'Quad.out',
      onComplete: () => pop.destroy(),
    });
    this.checkCollectibleBonus();
  }

  private spawnPowerUp(kind: PowerUpItem, img: Phaser.Physics.Arcade.Image): void {
    const dir = this.player.x <= img.x ? 1 : -1;
    const item = this.powerups.create(
      img.x,
      img.y - TILE / 2,
      POWER_TEXTURE[kind],
    ) as Phaser.Physics.Arcade.Image;
    item.setOrigin(0.5, 1).setDepth(6).setAlpha(0);
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setSize(item.width, item.height);
    body.reset(item.x, item.y);
    body.setGravityY(1100);
    body.setVelocity(dir * 60, -170);
    item.setData('kind', kind).setData('dir', dir);
    this.tweens.add({ targets: item, alpha: 1, duration: 160 });
  }

  private handleEnemy(enemy: Enemy): void {
    if (
      !enemy.active ||
      enemy.dead ||
      this.transitioning ||
      this.stageComplete ||
      this.goalSequence
    ) {
      return;
    }
    if (this.player.isInvincible) {
      this.defeatEnemy(enemy);
      return;
    }
    const pb = this.player.body;
    const eb = enemy.body;
    const stomp = isEnemyStompContact({
      feet: pb.bottom,
      prevFeet: pb.prev.y + pb.height,
      vy: pb.velocity.y,
      enemyTop: eb.top,
      prevEnemyTop: eb.prev.y,
      enemyBottom: eb.bottom,
      enemyHeight: eb.height,
    });
    if (stomp) {
      this.defeatEnemy(enemy);
      const held = this.keys.jump.some((k) => k.isDown);
      this.player.bounce(held ? -330 : -270);
      return;
    }
    this.damagePlayer(enemy.x);
  }

  private defeatEnemy(enemy: Enemy): void {
    if (enemy.dead) return;
    this.addScore(enemy.points);
    enemy.defeat();
  }

  private damagePlayer(fromX?: number): void {
    if (this.transitioning || this.stageComplete || this.goalSequence || this.dying) return;
    if (this.player.isInvincible || this.player.isHurtInvulnerable) return;
    const result = applyDamage(this.run.difficulty, this.player.power, this.run.loadout);
    this.run.loadout = result.loadout;
    if (result.lostLife) {
      this.loseLife();
      return;
    }
    this.player.setPower(result.power);
    this.player.startHurtInvulnerability(HURT_INVULN_MS);
    const dir =
      fromX !== undefined ? (this.player.x < fromX ? -1 : 1) : -this.player.facingDirection;
    this.player.bounce(-190);
    this.player.body.setVelocityX(dir * 120);
    this.syncRunFromPlayer();
  }

  private loseLife(): void {
    if (this.transitioning || this.stageComplete || this.goalSequence || this.dying) return;
    if (this.bossOutroTimer) {
      this.bossOutroTimer.remove(false);
      this.bossOutroTimer = null;
    }
    this.bossOutroPending = false;
    this.run.lives = Math.max(0, this.run.lives - 1);
    this.updateHud();
    const gameOver = this.run.lives <= 0;
    if (gameOver) writeSave(clearCarryOver(loadSave()));

    this.dying = true;
    this.physics.pause();
    this.player.body.setVelocity(0, 0);
    this.promptText.setVisible(false);
    this.playDeathAnimation(gameOver);
  }

  private playDeathAnimation(gameOver: boolean): void {
    const player = this.player;
    player.applyLifeReset();
    player.anims.stop();
    player.play(`${this.player.character}-idle`, true);
    const view = this.cameras.main.worldView;
    if (view.width > 0 && view.height > 0) {
      player.setPosition(
        Phaser.Math.Clamp(player.x, view.left + 20, view.right - 20),
        Phaser.Math.Clamp(player.y, view.top + 34, view.bottom - 16),
      );
    }
    const startX = player.x;
    const mouthY = player.y - player.displayHeight * 0.56;

    this.deathFx?.destroy(true);
    const fx = this.add.container(0, 0).setDepth(9);
    this.deathFx = fx;
    const g = this.add.graphics();
    fx.add(g);

    const staffLength = 86;
    const offsets = [-5, -2.5, 0, 2.5, 5];
    const segments = 32;
    const anim = { t: 0 };
    const wave = { phase: 0 };
    const waveAt = (t: number): number =>
      Math.sin(t * 10 - wave.phase) * 3 * Math.min(1, t * 3);
    const pointAt = (t: number, offset = 0): { x: number; y: number } => ({
      x: startX + offset + waveAt(t),
      y: mouthY - t * staffLength,
    });

    interface LiveNote {
      image: Phaser.GameObjects.Image;
      t: number;
      lane: number;
    }
    const liveNotes: LiveNote[] = [];
    const noteSpecs = [
      { t: 0.12, lane: -5, texture: 'power-note' as const },
      { t: 0.31, lane: 2.5, texture: 'note-shot' as const },
      { t: 0.5, lane: -2.5, texture: 'power-note' as const },
      { t: 0.69, lane: 5, texture: 'note-shot' as const },
      { t: 0.88, lane: 0, texture: 'power-note' as const },
    ];
    const spawned = new Set<number>();

    const drawStaff = (): void => {
      g.clear();
      const progress = anim.t;
      if (progress > 0) {
        const steps = Math.max(1, Math.ceil(progress * segments));
        g.lineStyle(1.5, 0xffd95e, 0.95);
        for (const offset of offsets) {
          g.beginPath();
          for (let i = 0; i <= steps; i++) {
            const t = Math.min(progress, i / segments);
            const p = pointAt(t, offset + waveAt(t));
            if (i === 0) g.moveTo(p.x, p.y);
            else g.lineTo(p.x, p.y);
          }
          g.strokePath();
        }
      }
      for (const live of liveNotes) {
        const p = pointAt(live.t, live.lane + waveAt(live.t));
        live.image.setPosition(
          p.x,
          p.y + Math.sin(wave.phase * 2 + live.t * 10) * 1.1,
        );
      }
    };

    const spawnNotes = (progress: number): void => {
      noteSpecs.forEach((spec, index) => {
        if (spawned.has(index) || progress < spec.t) return;
        spawned.add(index);
        const pos = pointAt(spec.t, spec.lane + waveAt(spec.t));
        const note = this.add
          .image(pos.x, pos.y, spec.texture)
          .setScale(0.2)
          .setAngle(Phaser.Math.Between(-18, 18));
        fx.add(note);
        liveNotes.push({ image: note, t: spec.t, lane: spec.lane });
        const targetScale = spec.texture === 'power-note' ? 1.35 : 1.65;
        this.tweens.add({
          targets: note,
          scaleX: targetScale,
          scaleY: targetScale,
          duration: 200,
          ease: 'Back.easeOut',
        });
      });
    };

    this.tweens.add({
      targets: anim,
      t: 1,
      duration: 820,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        spawnNotes(anim.t);
        drawStaff();
      },
      onComplete: () => {
        spawnNotes(1);
        drawStaff();
        this.dropBeuzAfterSong(gameOver, fx);
      },
    });
    this.tweens.add({
      targets: wave,
      phase: Math.PI * 2,
      duration: 760,
      repeat: -1,
      onUpdate: drawStaff,
    });
    fx.setData('deathWave', wave);
    fx.setData('deathAnim', anim);
  }

  private dropBeuzAfterSong(gameOver: boolean, fx: Phaser.GameObjects.Container): void {
    this.tweens.add({ targets: fx, alpha: 0, duration: 420, ease: 'Quad.easeIn' });
    this.player.anims.stop();
    this.player.setTexture(this.player.deathFallTexture);
    this.player.setFlipX(this.player.facingDirection === -1);
    const dropTargetY = this.worldH + 120;
    const distance = Math.max(40, dropTargetY - this.player.y);
    const duration = Phaser.Math.Clamp(360 + distance * 1.1, 440, 700);
    this.tweens.add({
      targets: this.player,
      y: dropTargetY,
      duration,
      ease: 'Quad.easeIn',
      onComplete: () => {
        const wave = fx.getData('deathWave') as { phase: number } | undefined;
        const anim = fx.getData('deathAnim') as { t: number } | undefined;
        if (wave) this.tweens.killTweensOf(wave);
        if (anim) this.tweens.killTweensOf(anim);
        if (this.deathFx === fx) this.deathFx = null;
        fx.destroy(true);
        if (gameOver) this.finishGameOverAfterDeath();
        else this.respawnAfterDeath();
      },
    });
  }

  private respawnAfterDeath(): void {
    this.dying = false;
    this.physics.resume();
    let respawnX = this.spawnPoint.x;
    let respawnY = this.spawnPoint.y;
    if (this.boss && this.bossReached) {
      if (!this.boss.defeated) this.resetBossFightForRespawn();
      respawnX = this.arenaLeft + BOSS_RESPAWN_OFFSET;
      respawnY = this.arenaGroundY;
    }
    this.player.applyLifeReset();
    this.run.loadout = createLoadout();
    this.player.startHurtInvulnerability(HURT_INVULN_MS);
    this.player.resetAt(respawnX, respawnY);
    this.timeLeftMs = this.roomTimeLimitMs;
    if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
    this.syncRunFromPlayer();
  }

  private finishGameOverAfterDeath(): void {
    this.showToast(fr.levels.messages.gameOver, 1400);
    this.transitioning = true;
    this.time.delayedCall(750, () => {
      this.cameras.main.fadeOut(220, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        activeRun = null;
        this.scene.start('WorldMapScene', { focusStageId: this.stageId });
      });
    });
  }

  private updateTimer(dt: number): void {
    this.timeLeftMs = Math.max(0, this.timeLeftMs - dt);
    if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
    if (this.timeLeftMs <= 0) {
      this.timeLeftMs = this.roomTimeLimitMs;
      if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
      this.loseLife();
    }
  }

  private checkGoal(): void {
    if (this.isSub || this.stageComplete || !this.goal) return;
    if (this.boss && !this.boss.defeated) return;
    if (this.bossOutroPending) return;
    const pb = this.player.body;
    if (
      Math.abs(this.player.x - this.goal.x) <= 14 &&
      pb.bottom >= this.goal.topY &&
      pb.top <= this.goal.bottomY
    ) {
      this.startGoalSequence();
    }
  }

  private startGoalSequence(): void {
    if (!this.goal || this.goalSequence || this.stageComplete || this.transitioning) return;
    this.goalSequence = true;
    this.promptText.setVisible(false);
    this.player.body.setVelocity(0, 0);
    const goal = this.goal;
    const flag = this.goalFlag;
    if (!flag) {
      this.completeLevel();
      return;
    }
    this.tweens.add({
      targets: flag,
      y: goal.bottomY - GOAL_FLAG_H - 4,
      duration: 680,
      ease: 'Sine.easeIn',
    });
    this.tweens.add({
      targets: flag,
      angle: { from: -4, to: 4 },
      duration: 130,
      yoyo: true,
      repeat: 4,
      ease: 'Sine.easeInOut',
    });
    this.time.delayedCall(700, () => this.beuzTakesFlag());
  }

  private beuzTakesFlag(): void {
    if (this.stageComplete || this.transitioning) return;
    this.player.anims.play(`${this.player.character}-idle`, true);
    this.player.setFlipX(false);
    this.player.setAngle(0);
    this.player.body.setVelocity(0, 0);
    const flag = this.goalFlag;
    if (flag) {
      this.tweens.killTweensOf(flag);
      const targetY = this.player.y - this.player.displayHeight - GOAL_FLAG_H;
      flag.setAngle(0).setDepth(this.player.depth + 5);
      this.tweens.add({
        targets: flag,
        x: this.player.x,
        y: targetY,
        duration: 280,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: flag,
            y: targetY - 5,
            duration: 220,
            yoyo: true,
            repeat: 2,
            ease: 'Sine.easeInOut',
          });
        },
      });
    }
    this.time.delayedCall(650, () => this.completeLevel());
  }

  private completeLevel(): void {
    if (this.stageComplete || this.transitioning) return;
    this.stageComplete = true;
    this.transitioning = true;
    this.addScore(SCORE.goal);
    this.player.body.setVelocity(0, 0);
    this.syncRunFromPlayer();
    this.updateHud();

    const elapsedMs = Math.round(
      Math.max(0, this.mainLevel.timeLimit * 1000 - this.run.mainTimeLeftMs),
    );
    const copies = gatheredCopies(this.run.copies, this.run.lectures);
    const totalCopies = levelCollectibleTotal(this.mainLevel, this.run.difficulty);
    const score = this.run.score;
    const save = loadSave();
    const newRecord = isNewStageRecord(save.stageRecords[this.stageId], {
      timeMs: elapsedMs,
      copies,
      totalCopies,
      score,
    });
    writeSave(
      updateCarryOver(
        recordStageResult(save, this.stageId, {
          timeMs: elapsedMs,
          copies,
          totalCopies,
          score,
        }),
        this.captureCarryOver(),
      ),
    );

    const delayMs = newRecord.any ? 2300 : 1000;
    if (newRecord.any) {
      this.showNewRecord(elapsedMs, copies, totalCopies, score);
    } else {
      this.showToast(fr.levels.messages.levelComplete, 1200);
    }
    this.time.delayedCall(delayMs, () => {
      this.cameras.main.fadeOut(240, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        activeRun = null;
        const mapData = { focusStageId: this.stageId };
        const outroId = this.isSub ? undefined : this.mainLevel.outro;
        if (outroId && getCutscene(outroId)) {
          this.scene.start('CutsceneScene', {
            cutsceneId: outroId,
            nextScene: 'WorldMapScene',
            nextSceneData: mapData,
          });
        } else {
          this.scene.start('WorldMapScene', mapData);
        }
      });
    });
  }

  private captureCarryOver(): CarryOver {
    this.syncRunFromPlayer();
    return {
      lives: this.run.lives,
      power: this.run.power,
      loadout: { ...this.run.loadout },
    };
  }

  private showNewRecord(
    elapsedMs: number,
    copies: number,
    totalCopies: number,
    score: number,
  ): void {
    this.recordBanner?.destroy(true);
    this.toastText.setVisible(false);

    const container = this.add
      .container(UI_OFFSET_X, UI_OFFSET_Y - 6)
      .setScrollFactor(0)
      .setDepth(230)
      .setAlpha(0);

    const panel = this.add.graphics();
    drawPixelPanel(panel, 72, 48, 240, 86);
    const title = this.add
      .text(VIEW_W / 2, 66, fr.levels.messages.newRecord, {
        fontFamily: FONT_SANS,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd95e',
        stroke: '#2b2140',
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    const details = this.add
      .text(
        VIEW_W / 2,
        89,
        `${fr.levels.messages.newRecordTime} : ${formatStageTime(elapsedMs)}  ·  ${fr.levels.messages.newRecordCopies} : ${formatStageCopies(copies)} / ${formatStageCopies(totalCopies)}`,
        {
          fontFamily: FONT_SANS,
          fontSize: '8px',
          fontStyle: 'bold',
          color: '#fff6d8',
        },
      )
      .setOrigin(0.5);
    const scoreDetails = this.add
      .text(
        VIEW_W / 2,
        107,
        `${fr.levels.messages.newRecordScore} : ${formatStageScore(score)}`,
        {
          fontFamily: FONT_SANS,
          fontSize: '8px',
          fontStyle: 'bold',
          color: '#fff6d8',
        },
      )
      .setOrigin(0.5);
    container.add([panel, title, details, scoreDetails]);
    this.recordBanner = container;

    this.tweens.add({
      targets: container,
      y: UI_OFFSET_Y,
      alpha: 1,
      duration: 240,
      ease: 'Back.out',
    });
    this.spawnConfetti();
  }

  private spawnConfetti(): void {
    const colors = [0xffd95e, 0xff8fb0, 0x3ddc84, 0x7fb7ee, 0xe02358, 0xfff6d8, 0xc79cff];
    const spawn = (
      x: number,
      y: number,
      targetX: number,
      targetY: number,
      delay: number,
      duration: number,
      ease: string,
      angle: number,
    ): void => {
      const piece = this.add
        .rectangle(
          x + UI_OFFSET_X,
          y + UI_OFFSET_Y,
          Phaser.Math.Between(2, 4),
          Phaser.Math.Between(3, 6),
          colors[Phaser.Math.Between(0, colors.length - 1)],
        )
        .setScrollFactor(0)
        .setDepth(235)
        .setAngle(Phaser.Math.Between(-40, 40));
      this.tweens.add({
        targets: piece,
        x: targetX + UI_OFFSET_X,
        y: targetY + UI_OFFSET_Y,
        angle,
        duration,
        delay,
        ease,
        onComplete: () => piece.destroy(),
      });
    };

    for (let i = 0; i < 52; i++) {
      const startX = Phaser.Math.Between(8, VIEW_W - 8);
      spawn(
        startX,
        Phaser.Math.Between(-24, -4),
        startX + Phaser.Math.Between(-36, 36),
        VIEW_H + 14,
        Phaser.Math.Between(0, 420),
        Phaser.Math.Between(1100, 1750),
        'Quad.easeIn',
        Phaser.Math.Between(-720, 720),
      );
    }
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const startX = VIEW_W / 2 + side * Phaser.Math.Between(24, 70);
      const startY = 84 + Phaser.Math.Between(-8, 12);
      spawn(
        startX,
        startY,
        startX + side * Phaser.Math.Between(45, 150),
        Phaser.Math.Between(90, 205),
        Phaser.Math.Between(0, 120),
        Phaser.Math.Between(650, 1050),
        'Quad.easeOut',
        Phaser.Math.Between(-540, 540),
      );
    }
  }

  private updateComputerInteraction(): void {
    let near: ComputerSlot | null = null;
    for (const comp of this.computers) {
      if (
        Math.abs(this.player.x - comp.cx) <= 30 &&
        Math.abs(this.player.y - comp.bottomY) <= 28
      ) {
        near = comp;
        break;
      }
    }
    if (!near) {
      this.promptText.setVisible(false);
      return;
    }
    let text: string;
    if (near.kind === 'exit') text = fr.levels.prompts.exitSublevel;
    else if (near.kind === 'plain') text = fr.levels.prompts.noPort;
    else if (this.run.sublevelUsed) text = fr.levels.prompts.sublevelUsed;
    else text = this.run.usbKeys > 0 ? fr.levels.prompts.useUsb : fr.levels.prompts.needUsb;
    this.promptText.setText(text).setVisible(true).setAlpha(1);

    if (!Phaser.Input.Keyboard.JustDown(this.keys.interact)) return;
    if (near.kind === 'exit') {
      this.exitSublevel();
    } else if (near.kind === 'plain') {
      this.showToast(fr.levels.prompts.noPort, 900);
    } else if (this.run.sublevelUsed) {
      this.showToast(fr.levels.messages.sublevelAlreadyUsed, 1200);
    } else if (this.run.usbKeys <= 0) {
      this.showToast(fr.levels.messages.noKey, 1100);
    } else {
      this.run.usbKeys -= 1;
      this.run.sublevelUsed = true;
      this.enterSublevel(near.subIndex);
    }
  }

  private enterSublevel(index: number): void {
    if (this.transitioning || this.isSub) return;
    const sub = this.mainLevel.sublevels[index];
    if (!sub) return;
    this.syncRunFromPlayer();
    this.run.returnPoint = { x: this.player.x, y: this.player.y };
    this.run.mainTimeLeftMs = this.timeLeftMs;
    this.transitioning = true;
    this.cameras.main.fadeOut(140, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('LevelScene', { stageId: this.stageId, room: index });
    });
  }

  private exitSublevel(): void {
    if (this.transitioning || !this.isSub) return;
    this.syncRunFromPlayer();
    this.transitioning = true;
    this.cameras.main.fadeOut(140, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('LevelScene', {
        stageId: this.stageId,
        room: 'main',
        spawnOverride: this.run.returnPoint ?? undefined,
      });
    });
  }

  private openPause(): void {
    if (this.transitioning || this.stageComplete || this.goalSequence || this.dying) return;
    this.syncRunFromPlayer();
    this.scene.launch('PauseScene', { parentKey: 'LevelScene' });
    this.scene.pause();
  }

  resumeFromPause(): void {
    this.input.keyboard?.resetKeys();
    this.pauseGuardMs = 180;
    this.scene.resume();
  }

  quitFromPause(): void {
    this.input.keyboard?.resetKeys();
    this.pauseGuardMs = 180;
    this.scene.resume();
    this.quitToMap();
  }

  private quitToMap(): void {
    if (this.transitioning) return;
    if (this.bossOutroTimer) {
      this.bossOutroTimer.remove(false);
      this.bossOutroTimer = null;
    }
    this.bossOutroPending = false;
    this.transitioning = true;
    writeSave(updateCarryOver(loadSave(), this.captureCarryOver()));
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      activeRun = null;
      this.scene.start('WorldMapScene', { focusStageId: this.stageId });
    });
  }

  private addScore(points: number): void {
    this.run.score += points;
  }

  private buildHud(): void {
    const bar = this.add.graphics().setScrollFactor(0).setPosition(UI_OFFSET_X, UI_OFFSET_Y).setDepth(200);
    bar.fillStyle(0x0d111a, 0.84);
    bar.fillRect(0, 0, VIEW_W, 22);
    bar.fillStyle(0xffd95e, 0.45);
    bar.fillRect(0, 22, VIEW_W, 1);

    const iconY = 11;
    this.add.image(12 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'collect-copy').setScrollFactor(0).setDepth(201);
    this.add.image(46 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'collect-lecture').setScrollFactor(0).setDepth(201);
    this.add.image(80 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'item-usb').setScrollFactor(0).setDepth(201);

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: FONT_SANS,
      fontSize: '7px',
      fontStyle: 'bold',
      color: '#fff6d8',
    };
    const label = (x: number, text: string): Phaser.GameObjects.Text =>
      this.add
        .text(x + UI_OFFSET_X, iconY + UI_OFFSET_Y, text, style)
        .setOrigin(0, 0.5)
        .setScrollFactor(0)
        .setDepth(201);

    this.copiesText = label(19, 'x0');
    this.lecturesText = label(53, 'x0');
    this.keysText = label(87, 'x0');
    this.scoreText = label(112, '');
    this.livesText = label(174, '');
    this.powerText = label(216, '');
    this.timerText = label(VIEW_W - 6, '').setOrigin(1, 0.5);

    this.bossHudPanel = this.add.graphics().setScrollFactor(0).setPosition(UI_OFFSET_X, UI_OFFSET_Y).setDepth(206).setVisible(false);
    drawPixelPanel(this.bossHudPanel, VIEW_W / 2 - 122, 25, 244, 36);
    this.bossHudPips = this.add.graphics().setScrollFactor(0).setPosition(UI_OFFSET_X, UI_OFFSET_Y).setDepth(208).setVisible(false);
    this.bossNameText = this.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 33 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#ffd95e',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(207)
      .setText('')
      .setVisible(false);
    this.bossStatusText = this.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 52 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#9be8ff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(207)
      .setVisible(false);

    this.promptText = this.add
      .text(VIEW_W / 2 + UI_OFFSET_X, VIEW_H - 26 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#ffd95e',
        backgroundColor: '#0d111ad8',
        padding: { x: 5, y: 3 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205)
      .setVisible(false);

    this.toastText = this.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 108 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#ffd95e',
        backgroundColor: '#0d111ae0',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(215)
      .setVisible(false);
  }

  private updateHud(): void {
    const run = this.run;
    this.copiesText.setText(`x${run.copies}`);
    this.lecturesText.setText(`x${run.lectures}`);
    this.keysText.setText(`x${run.usbKeys}`).setColor(run.usbKeys > 0 ? '#ffd95e' : '#6f7890');
    this.scoreText.setText(`${fr.levels.hud.score} ${String(run.score).padStart(6, '0')}`);
    this.livesText.setText(`${fr.levels.hud.lives} x${run.lives}`);
    const power = this.player.power;
    const shortName =
      CHARACTERS.find((character) => character.id === run.character)?.shortName ?? 'Beuz';
    const superLabel =
      run.character === 'beuz' ? fr.levels.hud.powerSuper : `Super ${shortName}`;
    const normalLabel =
      run.character === 'beuz' ? fr.levels.hud.powerNormal : shortName;
    let powerLabel: string =
      power === 'notes'
        ? fr.levels.hud.powerNotes
        : power === 'super'
          ? superLabel
          : normalLabel;
    if (run.difficulty === 'easy') {
      if (power === 'notes' && run.loadout.note > 1) powerLabel = `${powerLabel} x${run.loadout.note}`;
      else if (power === 'super' && run.loadout.grow > 1) powerLabel = `${powerLabel} x${run.loadout.grow}`;
    }
    this.powerText
      .setText(powerLabel)
      .setColor(power === 'normal' ? '#fff6d8' : power === 'super' ? '#ffd95e' : '#ff8fd0');
    const secs = Math.max(0, Math.ceil(this.timeLeftMs / 1000));
    this.timerText
      .setText(`${fr.levels.hud.time} ${String(secs).padStart(3, '0')}`)
      .setColor(secs <= 20 ? '#ff5c7a' : '#fff6d8');
    this.updateBossHud();
  }

  private updateBossHud(): void {
    const boss = this.boss;
    const show = !!boss && boss.fightStarted && !boss.defeated;
    this.bossHudPanel.setVisible(show);
    this.bossHudPips.setVisible(show);
    this.bossNameText.setVisible(show);
    this.bossStatusText.setVisible(show);
    if (!show || !boss) return;

    this.bossNameText.setText(`${boss.def.name} · ${boss.def.power}`);
    this.bossStatusText
      .setText(boss.status)
      .setColor(boss.vulnerable ? '#9be8ff' : '#ffd95e');
    const g = this.bossHudPips;
    g.clear();
    const pipW = 12;
    const pipH = 4;
    const gap = 3;
    const count = boss.maxHp;
    const total = count * pipW + (count - 1) * gap;
    let x = Math.round(VIEW_W / 2 - total / 2);
    const y = 42;
    for (let i = 0; i < count; i++) {
      g.fillStyle(0x1f1830, 1);
      g.fillRect(x - 1, y - 1, pipW + 2, pipH + 2);
      g.fillStyle(i < boss.hp ? (boss.hp <= 2 ? 0xff5c7a : 0xffd95e) : 0x39324f, 1);
      g.fillRect(x, y, pipW, pipH);
      x += pipW + gap;
    }
  }

  private showToast(message: string, ms: number): void {
    this.toastText.setText(message).setVisible(true).setAlpha(1);
    this.toastHideAt = this.time.now + ms;
  }

  private updateToast(time: number): void {
    if (this.toastText.visible && time >= this.toastHideAt) {
      this.toastText.setVisible(false);
    }
  }

  private showBanner(): void {
    let title = '';
    if (this.isSub) {
      title = fr.levels.sublevelBanner;
    } else {
      const node = CAMPAIGN_NODES.find((entry) => entry.id === this.stageId);
      if (node) {
        const text = fr.worldmap.nodes[node.id as keyof typeof fr.worldmap.nodes];
        let badge = `${fr.worldmap.stageBadge} ${node.stageNumber} — `;
        if (node.kind === 'boss') {
          const boss = CHARACTERS.find((entry) => entry.id === node.boss);
          badge = `${fr.worldmap.bossBadge} · ${boss?.shortName ?? node.boss ?? ''} — `;
        }
        title = `${badge}${text.title}`;
      }
    }
    const container = this.add
      .container(UI_OFFSET_X, UI_OFFSET_Y)
      .setScrollFactor(0)
      .setDepth(210)
      .setAlpha(0);
    const panel = this.add.graphics();
    drawPixelPanel(panel, VIEW_W / 2 - 137, 34, 274, 52);
    const titleText = this.add
      .text(VIEW_W / 2, 44, title, {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#ffd95e',
        align: 'center',
        wordWrap: { width: 250 },
      })
      .setOrigin(0.5, 0);
    const bindings = loadSave().settings.keyBindings;
    const hint = this.add
      .text(
        VIEW_W / 2,
        60,
        fr.levels.controlsHintFor({
          left: bindingSummaryLabel('left', bindings),
          right: bindingSummaryLabel('right', bindings),
          jump: bindingSummaryLabel('jump', bindings),
          run: bindingSummaryLabel('run', bindings),
          shoot: bindingSummaryLabel('shoot', bindings),
          interact: bindingSummaryLabel('interact', bindings),
          pause: bindingSummaryLabel('pause', bindings),
        }),
        {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: '#fff6d8',
        align: 'center',
        wordWrap: { width: 254 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 0);
    container.add([panel, titleText, hint]);
    this.tweens.add({
      targets: container,
      alpha: 1,
      duration: 200,
      hold: 2500,
      yoyo: true,
    });
  }

  private setupBossArena(): void {
    const bossId = this.mainLevel.boss;
    if (!bossId || this.run.bossDefeated) return;
    this.arenaLeft = this.worldW - VIEW_W;
    this.arenaGroundY = this.worldH - 2 * TILE;
    if (bossId === 'blondasse') {
      const refugeWidth = 2 * TILE;
      const refugeHeight = 8;
      const refugeTop = 214;
      const refugeTexture = this.ensurePlatformTexture(refugeWidth, refugeHeight);
      const refuge = this.physics.add.staticImage(
        this.arenaLeft + 12 * TILE + refugeWidth / 2,
        refugeTop + refugeHeight / 2,
        refugeTexture,
      );
      refuge.setDepth(-0.5);
      const refugeBody = refuge.body as Phaser.Physics.Arcade.StaticBody;
      refugeBody.checkCollision.down = false;
      refugeBody.checkCollision.left = false;
      refugeBody.checkCollision.right = false;
      this.physics.add.collider(this.player, refuge);
    }

    this.bossProjectiles = this.physics.add.group({ allowGravity: true });
    this.bossFalling = this.physics.add.group({ allowGravity: true });
    this.physics.add.collider(this.bossProjectiles, this.solids, (projObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Image;
      if (!proj.active || proj.getData('kind') !== 'bubble') return;
      const bounces = (proj.getData('bounces') as number) ?? 0;
      if (bounces >= 1) this.popBubble(proj);
      else proj.setData('bounces', bounces + 1);
    });
    this.physics.add.collider(this.bossFalling, this.solids);
    this.physics.add.overlap(this.player, this.bossProjectiles, (_playerObj, projObj) => {
      this.onBossProjectileHit(projObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.bossFalling, (_playerObj, hazObj) => {
      this.onBossFallingHit(hazObj as Phaser.Physics.Arcade.Image);
    });

    const gateX = this.arenaLeft + BOSS_GATE_OFFSET;
    const wall = this.add.rectangle(
      gateX,
      this.worldH / 2,
      8,
      this.worldH,
      0x000000,
      0,
    );
    this.physics.add.existing(wall, true);
    (wall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.bossWall = wall;
    this.physics.add.collider(this.player, wall);
    this.bossGate = this.createBossGate(gateX);

    const host: BossHost = {
      scene: this,
      player: this.player,
      arenaLeft: this.arenaLeft,
      arenaRight: this.worldW,
      groundY: this.arenaGroundY,
      arenaTopY: this.worldH - VIEW_H,
      spawnBossProjectile: (kind, x, y, vx, vy) =>
        this.spawnBossProjectile(kind, x, y, vx, vy),
      scheduleBossStrike: (kind, x, delayMs) => this.scheduleBossStrike(kind, x, delayMs),
      spawnBossMinion: (kind, x) => this.spawnBossMinion(kind, x),
      countBossMinions: () => this.countBossMinions(),
      spawnBossPowerUp: (kind, x, y) => this.spawnBossPowerUpAt(kind, x, y),
      showToast: (message, ms) => this.showToast(message, ms),
      addScore: (points) => this.addScore(points),
      burst: (x, y, color, radius = 14) => this.bossBurst(x, y, color, radius),
      onBossDefeated: (id) => this.onBossDefeated(id),
    };

    const homeX = this.arenaLeft + 10.5 * TILE;
    this.boss = new Boss(host, bossId, homeX);
    this.boss.sprite.setVisible(false);
    (this.boss.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.physics.add.overlap(this.player, this.boss.sprite, () => this.handleBossTouch());
    this.physics.add.overlap(this.boss.sprite, this.noteGroup, (_bossObj, noteObj) => {
      this.handleBossNote(noteObj as Phaser.Physics.Arcade.Image);
    });
  }

  private createBossGate(gateX: number): Phaser.GameObjects.Container {
    const gate = this.add
      .container(gateX, this.arenaGroundY + BOSS_GATE_HEIGHT)
      .setDepth(8)
      .setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0x0d111a, 0.3);
    g.fillRect(-BOSS_GATE_WIDTH / 2, -BOSS_GATE_HEIGHT, BOSS_GATE_WIDTH, BOSS_GATE_HEIGHT);
    for (let y = -12; y >= -BOSS_GATE_HEIGHT + 8; y -= 30) {
      g.fillStyle(0x151221, 1);
      g.fillRect(-BOSS_GATE_WIDTH / 2, y - 2, BOSS_GATE_WIDTH, 4);
      g.fillStyle(0x4a3f6b, 1);
      g.fillRect(-BOSS_GATE_WIDTH / 2, y - 1, BOSS_GATE_WIDTH, 2);
    }
    for (const x of [-8, -4, 0, 4, 8]) {
      g.fillStyle(0x151221, 1);
      g.fillRect(x - 1, -BOSS_GATE_HEIGHT, 2, BOSS_GATE_HEIGHT);
      g.fillStyle(0x6b5b9b, 1);
      g.fillRect(x - 1, -BOSS_GATE_HEIGHT, 1, BOSS_GATE_HEIGHT);
      g.fillStyle(0xffd95e, 1);
      g.fillTriangle(x - 2, -BOSS_GATE_HEIGHT, x + 2, -BOSS_GATE_HEIGHT, x, -BOSS_GATE_HEIGHT - 5);
    }
    g.fillStyle(0xffd95e, 0.85);
    g.fillRect(-BOSS_GATE_WIDTH / 2, -5, BOSS_GATE_WIDTH, 2);
    gate.add(g);
    return gate;
  }

  private setBossWallEnabled(enabled: boolean): void {
    if (!this.bossWall) return;
    (this.bossWall.body as Phaser.Physics.Arcade.StaticBody).enable = enabled;
  }

  private raiseBossGate(instant = false): void {
    const gate = this.bossGate;
    if (!gate) return;
    this.tweens.killTweensOf(gate);
    gate.setVisible(true);
    if (instant) {
      gate.setY(this.arenaGroundY);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const puff = this.add
        .image(
          this.arenaLeft + BOSS_GATE_OFFSET + (Math.random() * BOSS_GATE_WIDTH - BOSS_GATE_WIDTH / 2),
          this.arenaGroundY - 1,
          'fx-dust',
        )
        .setOrigin(0.5, 1)
        .setDepth(7)
        .setAlpha(0.8)
        .setScale(1.1 + Math.random() * 0.4);
      this.tweens.add({
        targets: puff,
        x: puff.x + (Math.random() * 14 - 7),
        y: puff.y - (5 + Math.random() * 5),
        alpha: 0,
        scaleX: puff.scaleX * 1.5,
        scaleY: puff.scaleY * 1.5,
        duration: 380 + Math.random() * 140,
        ease: 'Quad.out',
        onComplete: () => puff.destroy(),
      });
    }
    this.tweens.add({
      targets: gate,
      y: this.arenaGroundY,
      duration: 560,
      ease: 'Cubic.easeOut',
    });
  }

  private lowerBossGate(): void {
    const gate = this.bossGate;
    if (!gate) return;
    this.tweens.killTweensOf(gate);
    this.tweens.add({
      targets: gate,
      y: this.arenaGroundY + BOSS_GATE_HEIGHT,
      duration: 380,
      ease: 'Cubic.easeIn',
      onComplete: () => gate.setVisible(false),
    });
  }

  private showBossIntroTitle(bossName: string, bossPower: string): void {
    this.bossTitle?.destroy(true);
    const container = this.add
      .container(UI_OFFSET_X, UI_OFFSET_Y + 8)
      .setScrollFactor(0)
      .setDepth(225)
      .setAlpha(0)
      .setScale(0.97);
    const band = this.add.graphics();
    band.fillStyle(0x0d111a, 0.24);
    band.fillRect(0, 0, VIEW_W, VIEW_H);
    band.fillStyle(0x0d111a, 0.9);
    band.fillRect(0, 64, VIEW_W, 88);
    band.fillStyle(0xffd95e, 0.9);
    band.fillRect(0, 64, VIEW_W, 1);
    band.fillRect(0, 151, VIEW_W, 1);
    band.fillStyle(0xffd95e, 0.3);
    band.fillRect(0, 67, VIEW_W, 1);
    band.fillRect(0, 148, VIEW_W, 1);
    const kicker = this.add
      .text(VIEW_W / 2, 75, fr.bosses.prepare, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#fff6d8',
      })
      .setOrigin(0.5, 0);
    const name = this.add
      .text(VIEW_W / 2, 89, bossName, {
        fontFamily: FONT_SANS,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffd95e',
        stroke: '#2b2140',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);
    const power = this.add
      .text(VIEW_W / 2, 121, bossPower, {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#fff6d8',
        align: 'center',
        wordWrap: { width: 290 },
      })
      .setOrigin(0.5, 0);
    const crown = this.add
      .text(VIEW_W / 2, 135, fr.worldmap.bossBadge, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#ff8fb0',
      })
      .setOrigin(0.5, 0);
    container.add([band, kicker, name, power, crown]);
    this.bossTitle = container;
    this.tweens.add({
      targets: container,
      alpha: 1,
      y: UI_OFFSET_Y,
      scaleX: 1,
      scaleY: 1,
      duration: 280,
      hold: 1650,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.bossTitle === container) this.bossTitle = null;
        container.destroy(true);
      },
    });
  }

  private panCameraToBossArena(): void {
    const cam = this.cameras.main;
    cam.stopFollow();
    const startX = cam.scrollX + UI_OFFSET_X;
    const startY = cam.scrollY + UI_OFFSET_Y;
    const targetX = this.arenaLeft;
    const targetY = this.worldH - VIEW_H;
    if (Math.abs(startX - targetX) < 1 && Math.abs(startY - targetY) < 1) {
      setLogicalCameraScroll(cam, targetX, targetY);
      return;
    }
    const state = { t: 0 };
    this.tweens.add({
      targets: state,
      t: 1,
      duration: BOSS_CAMERA_PAN_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        setLogicalCameraScroll(
          cam,
          Phaser.Math.Linear(startX, targetX, state.t),
          Phaser.Math.Linear(startY, targetY, state.t),
        );
      },
      onComplete: () => setLogicalCameraScroll(cam, targetX, targetY),
    });
  }

  private updateBoss(dtMs: number): void {
    const boss = this.boss;
    if (!boss) return;
    if (this.bossContactGraceMs > 0) {
      this.bossContactGraceMs = Math.max(0, this.bossContactGraceMs - dtMs);
    }
    if (this.transitioning || this.stageComplete) return;
    if (
      !boss.defeated &&
      !this.bossFightActive &&
      !this.bossIntroActive &&
      this.player.x >= this.arenaLeft + BOSS_TRIGGER_OFFSET
    ) {
      this.startBossFight(this.bossReached);
    }
    boss.update(dtMs);
  }

  private startBossFight(retry = false): void {
    const boss = this.boss;
    if (!boss || boss.defeated || this.bossFightActive) return;
    this.bossFightActive = true;
    this.bossReached = true;
    this.bossContactGraceMs = 0;
    this.timeLeftMs = Math.max(this.timeLeftMs, 120000);
    if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
    this.setBossWallEnabled(true);

    if (retry) {
      this.raiseBossGate(true);
      boss.begin();
      this.spawnBossPowerUpAt('coffee', this.arenaLeft + 56, this.arenaGroundY - 24);
      return;
    }

    this.bossIntroActive = true;
    this.player.body.setVelocity(0, 0);
    this.player.setFlipX(false);
    this.player.anims.play(`${this.player.character}-idle`, true);
    this.raiseBossGate();
    this.panCameraToBossArena();
    this.showBossIntroTitle(boss.def.name, boss.def.power);
    this.time.delayedCall(BOSS_INTRO_MS, () => {
      this.bossIntroActive = false;
      if (!this.boss || this.boss.defeated || this.transitioning || this.stageComplete) return;
      const cam = this.cameras.main;
      cam.setBounds(this.arenaLeft, 0, VIEW_W, this.worldH);
      setLogicalCameraScroll(cam, this.arenaLeft, this.worldH - VIEW_H);
      this.boss.begin();
      this.bossBurst(
        this.boss.sprite.x,
        this.boss.sprite.y - 30,
        this.boss.def.accent,
        26,
      );
      this.cameras.main.shake(140, 0.002);
      this.spawnBossPowerUpAt('coffee', this.arenaLeft + 56, this.arenaGroundY - 24);
    });
  }

  private restoreArenaCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    cam.startFollow(this.player, false, 0.14, 0.14);
    cam.setDeadzone(60, 80);
  }

  private resetBossFightForRespawn(): void {
    this.bossFightActive = false;
    this.bossContactGraceMs = 0;
    this.setBossWallEnabled(true);
    this.raiseBossGate(true);
    this.clearBossHazards();
    this.clearBossMinions();
    if (this.powerups) {
      for (const child of [...this.powerups.getChildren()]) {
        const item = child as Phaser.Physics.Arcade.Image;
        if (item.active && item.getData('bossSpawned') === true) {
          this.tweens.killTweensOf(item);
          item.destroy();
        }
      }
    }
    this.boss?.reset();
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.setBounds(this.arenaLeft, 0, VIEW_W, this.worldH);
    setLogicalCameraScroll(cam, this.arenaLeft, this.worldH - VIEW_H);
  }

  private onBossDefeated(bossId: BossId): void {
    this.bossFightActive = false;
    this.bossIntroActive = false;
    this.run.bossDefeated = true;
    writeSave(completeStage(loadSave(), this.stageId));
    this.setBossWallEnabled(false);
    this.lowerBossGate();
    this.clearBossHazards();
    this.clearBossMinions();
    this.restoreArenaCamera();
    this.bossBurst(this.arenaLeft + 180, this.arenaGroundY - 36, 0xffd95e, 34);
    this.showToast(fr.bosses.victory(BOSS_DEFS[bossId].name), 1800);

    const outroId = outroCutsceneId(this.stageId);
    if (!getCutscene(outroId)) return;
    this.bossOutroPending = true;
    this.bossOutroTimer = this.time.delayedCall(1700, () => {
      this.bossOutroTimer = null;
      if (this.transitioning || this.stageComplete) return;
      this.bossOutroPending = false;
      this.syncRunFromPlayer();
      this.transitioning = true;
      this.cameras.main.fadeOut(220, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('CutsceneScene', {
          cutsceneId: outroId,
          nextScene: 'LevelScene',
          nextSceneData: {
            stageId: this.stageId,
            spawnOverride: {
              x: this.arenaLeft + BOSS_RESPAWN_OFFSET,
              y: this.arenaGroundY,
            },
          },
        });
      });
    });
  }

  private clearBossHazards(): void {
    for (const pending of this.bossStrikes) {
      this.tweens.killTweensOf(pending.marker);
      pending.marker.destroy();
    }
    this.bossStrikes = [];
    if (this.bossProjectiles) {
      for (const child of [...this.bossProjectiles.getChildren()]) child.destroy();
    }
    if (this.bossFalling) {
      for (const child of [...this.bossFalling.getChildren()]) child.destroy();
    }
  }

  private clearBossMinions(): void {
    for (const enemy of this.enemies) {
      if (enemy.active && enemy.getData('bossMinion') === true) {
        this.enemiesGroup.remove(enemy, false);
        enemy.destroy();
      }
    }
    this.enemies = this.enemies.filter((enemy) => enemy.active || !enemy.getData('bossMinion'));
  }

  private countBossMinions(): number {
    return this.enemies.filter(
      (enemy) => enemy.active && !enemy.dead && enemy.getData('bossMinion') === true,
    ).length;
  }

  private spawnBossMinion(kind: EnemyKind, x: number): void {
    if (!this.boss) return;
    const cx = Phaser.Math.Clamp(x, this.arenaLeft + 20, this.worldW - 20);
    const enemy = new Enemy(this, cx, this.arenaGroundY, kind);
    enemy.setDepth(4).setData('bossMinion', true);
    this.enemiesGroup.add(enemy);
    (enemy.body as Phaser.Physics.Arcade.Body).setGravityY(1300);
    this.enemies.push(enemy);
  }

  private spawnBossPowerUpAt(kind: PowerUpItem, x: number, y: number): void {
    if (!this.powerups) return;
    const dir = this.player.x <= x ? -1 : 1;
    const item = this.powerups.create(x, y, POWER_TEXTURE[kind]) as Phaser.Physics.Arcade.Image;
    item.setOrigin(0.5, 1).setDepth(6).setAlpha(0);
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setSize(item.width, item.height);
    body.reset(item.x, item.y);
    body.setGravityY(1000);
    body.setVelocity(dir * 40, -150);
    item.setData('kind', kind).setData('dir', dir).setData('bossSpawned', true);
    this.tweens.add({ targets: item, alpha: 1, duration: 180 });
  }

  private spawnBossProjectile(
    kind: BossProjectileKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
  ): void {
    if (!this.bossProjectiles) return;
    const tex =
      kind === 'bubble'
        ? 'boss-bubble-0'
        : kind === 'exception'
          ? 'boss-exception'
          : kind === 'pv'
            ? 'boss-pv'
            : kind === 'postit'
              ? 'boss-postit'
              : 'boss-mail';
    const proj = this.bossProjectiles.create(x, y, tex) as Phaser.Physics.Arcade.Image;
    proj.setDepth(6);
    const body = proj.body as Phaser.Physics.Arcade.Body;
    const ratio = kind === 'bubble' ? 0.82 : kind === 'pv' ? 0.8 : 0.72;
    const sizeW = Math.max(6, Math.round(proj.width * ratio));
    const sizeH = Math.max(6, Math.round(proj.height * ratio));
    body.setSize(sizeW, sizeH);
    const gravity =
      kind === 'pv'
        ? 0
        : kind === 'bubble'
          ? 260
          : kind === 'exception'
            ? 700
            : kind === 'postit'
              ? 520
              : 620;
    const bounce =
      kind === 'pv'
        ? 0
        : kind === 'bubble'
          ? 0.5
          : kind === 'exception'
            ? 0.78
            : kind === 'postit'
              ? 0.5
              : 0.68;
    body.setAllowGravity(kind !== 'pv');
    body.setGravityY(gravity);
    body.setBounce(bounce, bounce);
    body.setVelocity(vx, vy);
    proj
      .setData('kind', kind)
      .setData('expire', kind === 'pv' ? 6500 : 4200)
      .setData('animMs', kind === 'bubble' ? Math.floor(Math.random() * 330) : 0)
      .setData('bounces', 0);
  }

  private scheduleBossStrike(kind: BossStrikeKind, x: number, delayMs: number): void {
    if (!this.bossFalling) return;
    const cx = Phaser.Math.Clamp(x, this.arenaLeft + 12, this.worldW - 12);
    const top = Math.max(0, this.worldH - VIEW_H);
    const groundY = this.arenaGroundY;
    const h = Math.max(24, groundY - top);
    const color = kind === 'deadline' ? 0xff5c7a : 0xb48cff;
    const width = kind === 'deadline' ? 18 : 12;
    const marker = this.add.rectangle(cx, top + h / 2, width, h, color, 0.22).setDepth(3);
    this.tweens.add({
      targets: marker,
      alpha: 0.07,
      duration: 170,
      yoyo: true,
      repeat: -1,
    });
    this.bossStrikes.push({ x: cx, at: this.time.now + delayMs, kind, marker });
  }

  private spawnBossFalling(kind: BossStrikeKind, x: number): void {
    if (!this.bossFalling) return;
    const top = Math.max(0, this.worldH - VIEW_H);
    const tex = kind === 'deadline' ? 'boss-deadline' : 'boss-packet';
    const spr = this.bossFalling.create(x, top + 10, tex) as Phaser.Physics.Arcade.Image;
    spr.setDepth(6);
    const body = spr.body as Phaser.Physics.Arcade.Body;
    const sizeW = Math.max(6, Math.round(spr.width * 0.72));
    const sizeH = Math.max(6, Math.round(spr.height * 0.72));
    body.setSize(sizeW, sizeH);
    body.setGravityY(kind === 'deadline' ? 850 : 1000);
    body.setVelocityY(kind === 'deadline' ? 90 : 120);
    spr.setData('expire', 3200).setData('kind', kind);
  }

  private updateBossHazards(dtMs: number, time: number): void {
    if (!this.boss) return;
    for (let i = this.bossStrikes.length - 1; i >= 0; i--) {
      const pending = this.bossStrikes[i];
      if (time >= pending.at) {
        this.tweens.killTweensOf(pending.marker);
        pending.marker.destroy();
        this.bossStrikes.splice(i, 1);
        this.spawnBossFalling(pending.kind, pending.x);
      }
    }
    if (this.bossProjectiles) {
      for (const child of [...this.bossProjectiles.getChildren()]) {
        const img = child as Phaser.Physics.Arcade.Image;
        if (!img.active) continue;
        const expire = (img.getData('expire') as number) - dtMs;
        img.setData('expire', expire);
        if (img.getData('kind') === 'bubble') {
          const animMs = (img.getData('animMs') as number) + dtMs;
          img.setData('animMs', animMs);
          const frameKey = `boss-bubble-${Math.floor(animMs / 110) % 3}`;
          if (img.texture.key !== frameKey) img.setTexture(frameKey);
        }
        if (
          expire <= 0 ||
          img.x < this.arenaLeft - 24 ||
          img.x > this.worldW + 24 ||
          img.y > this.worldH + 30
        ) {
          if (img.getData('kind') === 'bubble') this.popBubble(img);
          else img.destroy();
        }
      }
    }
    if (this.bossFalling) {
      for (const child of [...this.bossFalling.getChildren()]) {
        const img = child as Phaser.Physics.Arcade.Image;
        if (!img.active) continue;
        const body = img.body as Phaser.Physics.Arcade.Body;
        const expire = (img.getData('expire') as number) - dtMs;
        img.setData('expire', expire);
        if (expire <= 0 || body.blocked.down || img.y > this.arenaGroundY + 4) {
          this.bossBurst(
            img.x,
            Math.min(img.y, this.arenaGroundY - 8),
            0xffd95e,
            9,
          );
          img.destroy();
        }
      }
    }
  }

  private onBossProjectileHit(proj: Phaser.Physics.Arcade.Image): void {
    if (!proj.active) return;
    const px = proj.x;
    if (proj.getData('kind') === 'bubble') this.popBubble(proj);
    else proj.destroy();
    this.damagePlayer(px);
  }

  private popBubble(proj: Phaser.Physics.Arcade.Image): void {
    if (!proj.active) return;
    const x = proj.x;
    const y = proj.y;
    proj.destroy();
    this.spawnBubblePop(x, y);
  }

  private spawnBubblePop(x: number, y: number): void {
    this.bossBurst(x, y, 0x47e58f, 16);
    this.bossBurst(x, y, 0x7fb7ee, 11);
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const distance = 12 + Math.random() * 10;
      const droplet = this.add
        .image(x, y, `boss-bubble-${i % 3}`)
        .setDepth(9)
        .setAlpha(0.85)
        .setScale(0.7 + Math.random() * 0.35);
      this.tweens.add({
        targets: droplet,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance - 4,
        scaleX: 0.22,
        scaleY: 0.22,
        alpha: 0,
        duration: 280 + Math.random() * 120,
        ease: 'Quad.out',
        onComplete: () => droplet.destroy(),
      });
    }
  }

  private onBossFallingHit(haz: Phaser.Physics.Arcade.Image): void {
    if (!haz.active) return;
    const hx = haz.x;
    haz.destroy();
    this.damagePlayer(hx);
  }

  private handleBossTouch(): void {
    const boss = this.boss;
    if (
      !boss ||
      !boss.fightStarted ||
      boss.defeated ||
      this.transitioning ||
      this.stageComplete
    ) {
      return;
    }
    // Intro and post-hit reactions are always safe to touch.
    if (
      boss.state === 'intro' ||
      boss.state === 'hit' ||
      boss.isInvulnerable ||
      this.bossContactGraceMs > 0
    ) {
      return;
    }
    const pb = this.player.body;
    const bb = boss.sprite.body as Phaser.Physics.Arcade.Body;
    if (this.player.isInvincible) {
      const result = boss.tryHit('star');
      if (result === 'hit' || result === 'defeated') this.bossContactGraceMs = 650;
      return;
    }
    const falling = pb.velocity.y > 20;
    const stomp = falling && pb.bottom <= bb.top + 16;
    if (stomp) {
      const result = boss.tryHit('stomp');
      if (result === 'blocked') {
        this.player.bounce(-210);
        this.bossContactGraceMs = 300;
      } else if (result === 'hit' || result === 'defeated') {
        this.player.bounce(this.keys.jump.some((key) => key.isDown) ? -310 : -260);
        // Stay safe while bouncing away from the boss we just hit.
        this.bossContactGraceMs = 700;
      }
      return;
    }
    // A vulnerable boss is harmless to touch: jumping over/through it never hurts.
    if (boss.vulnerable) return;
    this.damagePlayer(boss.sprite.x);
  }

  private handleBossNote(note: Phaser.Physics.Arcade.Image): void {
    const boss = this.boss;
    if (
      !note.active ||
      !boss ||
      !boss.fightStarted ||
      boss.defeated ||
      this.transitioning ||
      this.stageComplete
    ) {
      return;
    }
    note.destroy();
    boss.tryHit('note');
  }

  private bossBurst(x: number, y: number, color: number, radius = 14): void {
    const g = this.add.graphics().setDepth(9);
    g.fillStyle(color, 0.28);
    g.fillCircle(0, 0, radius * 0.55);
    g.lineStyle(2, color, 0.9);
    g.strokeCircle(0, 0, radius * 0.55);
    g.setPosition(x, y);
    this.tweens.add({
      targets: g,
      scaleX: 2.2,
      scaleY: 2.2,
      alpha: 0,
      duration: 280,
      ease: 'Quad.out',
      onComplete: () => g.destroy(),
    });
  }
}
