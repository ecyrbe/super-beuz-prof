import { UI_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import Phaser from 'phaser';
import { SHARED_TILES, levelTileKey } from '../art/levelTiles';
import { TITLE_TEXTURES } from '../art/titleArt';
import { PLAYER_TUNING, TILE, VIEW_H } from '../config/constants';
import { getCutscene, outroCutsceneId } from '../cutscenes';
import { Enemy, type EnemyKind } from '../entities/Enemy';
import { Player, type PlayerInput } from '../entities/Player';
import { fr } from '../i18n/fr';
import { LevelBossArena } from '../levels/LevelBossArena';
import { LevelMechanisms } from '../levels/LevelMechanisms';
import { LevelPickups } from '../levels/LevelPickups';
import { LevelVehicle } from '../levels/LevelVehicle';
import { levelCollectibleTotal } from '../levels/collectibles';
import { getLevel } from '../levels/stages';
import type {
  LevelDefinition,
  ShooterDef,
  SublevelDefinition,
} from '../levels/types';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import {
  SCORE,
  gatheredCopies,
  type PowerState,
} from '../systems/levelRules';
import { isEnemyStompContact } from '../systems/enemyStomp';
import { actionKeyCodes, type KeyAction } from '../systems/keyBindings';
import {
  applyDamage,
  carriedStartLives,
  createLoadout,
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
import { LevelBanners } from '../ui/LevelBanners';
import { LevelHud } from '../ui/LevelHud';
import {
  CAMERA_SCROLL_X,
  CAMERA_SCROLL_Y,
  RENDER_SCALE,
  UI_OFFSET_X,
  UI_OFFSET_Y,
  setLogicalCameraScroll,
} from '../ui/hiDpi';
import { buildTitleLogo } from '../ui/titleLogo';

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

interface RoomCellContext {
  ch: string;
  r: number;
  c: number;
  x: number;
  y: number;
  key: string;
  rows: readonly string[];
}

interface ShooterRuntime {
  def: ShooterDef;
  sprite: Phaser.Physics.Arcade.Sprite;
  nextShotAt: number;
  flashMs: number;
  dead: boolean;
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
const HURT_INVULN_MS = 1500;
const BOSS_RESPAWN_OFFSET = 30;
const GOAL_FLAG_W = 132;
const GOAL_FLAG_H = 46;
const ENEMY_CHAR: Readonly<Record<string, EnemyKind>> = { e: 'bug', t: 'troll', p: 'popup' };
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
  private mechanisms!: LevelMechanisms;
  private pickups!: LevelPickups;
  private shooterGroup!: Phaser.Physics.Arcade.Group;
  private shooterProjectileGroup!: Phaser.Physics.Arcade.Group;
  private trafficGroup!: Phaser.Physics.Arcade.StaticGroup;
  private shooterRuntimes: ShooterRuntime[] = [];
  private vehicle!: LevelVehicle;
  private enemies: Enemy[] = [];
  private computers: ComputerSlot[] = [];
  private goal: { x: number; topY: number; bottomY: number } | null = null;
  private goalFlag: Phaser.GameObjects.Container | null = null;
  private goalSequence = false;

  private bossArena!: LevelBossArena;
  private bossOutroPending = false;
  private bossOutroTimer: Phaser.Time.TimerEvent | null = null;

  private pauseGuardMs = 0;
  private transitioning = false;
  private dying = false;
  private deathFx: Phaser.GameObjects.Container | null = null;
  private stageComplete = false;
  private hud!: LevelHud;
  private banners!: LevelBanners;

  private readonly roomTileHandlers: Readonly<
    Record<string, (cell: RoomCellContext) => void>
  > = {
    '#': (cell) => {
      const above = cell.r > 0 ? cell.rows[cell.r - 1][cell.c] : null;
      const tex = levelTileKey(this.theme, above === '#' ? 'ground' : 'ground-top');
      this.solids.create(cell.x, cell.y, tex);
    },
    '=': (cell) => {
      this.solids.create(cell.x, cell.y, levelTileKey(this.theme, 'platform'));
    },
    '?': (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    C: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    N: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    S: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    R: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    B: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    D: (cell) => this.pickups.buildBlock(cell.c, cell.r, cell.ch, cell.x, cell.y, cell.key),
    '^': (cell) => {
      this.hazards.create(cell.x, cell.y, SHARED_TILES.spikes);
    },
    G: (cell) => {
      const baseY = (cell.r + 1) * TILE;
      this.add.image(cell.x, baseY, SHARED_TILES.goal).setOrigin(0.5, 1).setDepth(-1);
      this.goalFlag = this.createGoalFlag(
        cell.x - GOAL_FLAG_W / 2 - 2,
        baseY - 104,
      ).setDepth(1);
      this.goal = { x: cell.x, topY: baseY - 110, bottomY: baseY };
    },
    w: (cell) => this.buildComputer(cell.r, cell.ch, cell.x, cell.y),
    X: (cell) => this.buildComputer(cell.r, cell.ch, cell.x, cell.y),
    '1': (cell) => this.buildComputer(cell.r, cell.ch, cell.x, cell.y),
    '2': (cell) => this.buildComputer(cell.r, cell.ch, cell.x, cell.y),
    o: (cell) => this.spawnRoomCollectible(cell),
    m: (cell) => this.spawnRoomCollectible(cell),
    u: (cell) => this.spawnRoomCollectible(cell),
    s: (cell) => this.spawnRoomCollectible(cell),
    r: (cell) => this.spawnRoomCollectible(cell),
    e: (cell) => this.spawnRoomEnemy(cell),
    t: (cell) => this.spawnRoomEnemy(cell),
    p: (cell) => this.spawnRoomEnemy(cell),
  };

  private readonly computerPrompts: Readonly<
    Record<ComputerSlot['kind'], (run: RunState) => string>
  > = {
    exit: () => fr.levels.prompts.exitSublevel,
    plain: () => fr.levels.prompts.noPort,
    usb: (run) =>
      run.sublevelUsed
        ? fr.levels.prompts.sublevelUsed
        : run.usbKeys > 0
          ? fr.levels.prompts.useUsb
          : fr.levels.prompts.needUsb,
  };

  private readonly computerActions: Readonly<
    Record<ComputerSlot['kind'], (slot: ComputerSlot) => void>
  > = {
    exit: () => this.exitSublevel(),
    plain: () => this.hud.showToast(fr.levels.prompts.noPort, 900),
    usb: (slot) => {
      if (this.run.sublevelUsed) {
        this.hud.showToast(fr.levels.messages.sublevelAlreadyUsed, 1200);
      } else if (this.run.usbKeys <= 0) {
        this.hud.showToast(fr.levels.messages.noKey, 1100);
      } else {
        this.run.usbKeys -= 1;
        this.run.sublevelUsed = true;
        this.enterSublevel(slot.subIndex);
      }
    },
  };

  constructor() {
    super(SCENE_KEYS.level);
  }

  create(data: LevelSceneData = {}): void {
    const stageId = data.stageId ?? 'highway';
    const mainLevel = getLevel(stageId);
    if (!mainLevel) {
      this.scene.start(SCENE_KEYS.worldMap);
      return;
    }
    this.stageId = stageId;
    this.mainLevel = mainLevel;
    this.transitioning = false;
    this.dying = false;
    this.deathFx = null;
    this.stageComplete = false;
    this.enemies = [];
    this.computers = [];
    this.goal = null;
    this.goalFlag = null;
    this.goalSequence = false;
    this.bossOutroPending = false;
    this.bossOutroTimer = null;
    this.pauseGuardMs = 0;
    this.shooterRuntimes = [];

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
    this.pickups = new LevelPickups(this, {
      scene: this,
      run: () => this.run,
      player: () => this.player,
      hudShowToast: (message, ms) => this.hud.showToast(message, ms),
      addScore: (points) => this.addScore(points),
      defeatEnemy: (enemy) => this.defeatEnemy(enemy),
      syncRunFromPlayer: () => this.syncRunFromPlayer(),
      stageId: () => this.stageId,
      theme: () => this.theme,
      solids: () => this.solids,
      clearCell: (col, row) => {
        this.grid[row][col] = '.';
      },
      worldW: () => this.worldW,
      worldH: () => this.worldH,
      bossFightActive: () => this.bossArena.fightActive,
      arenaLeft: () => this.bossArena.arenaLeft,
    });
    this.mechanisms = new LevelMechanisms(this, this.theme);
    this.shooterGroup = this.physics.add.group({ allowGravity: true });
    this.shooterProjectileGroup = this.physics.add.group({ allowGravity: false });
    this.trafficGroup = this.physics.add.staticGroup();

    this.buildRoom();
    if (!this.isSub) this.mechanisms.build(this.mainLevel);
    this.buildShooters();
    this.vehicle = new LevelVehicle(this, {
      scene: this,
      player: () => this.player,
      enemies: () => this.enemies,
      trafficGroup: () => this.trafficGroup,
      hudSetPrompt: (text) => this.hud.setPrompt(text),
      leftDown: () => this.keys.left.some((key) => key.isDown),
      rightDown: () => this.keys.right.some((key) => key.isDown),
      runDown: () => this.keys.run.some((key) => key.isDown),
      interactPressed: () => Phaser.Input.Keyboard.JustDown(this.keys.interact),
      shootPressed: () => Phaser.Input.Keyboard.JustDown(this.keys.shoot),
      isDying: () => this.dying,
      clock: () => this.mechanisms.clock,
      worldW: () => this.worldW,
      characterId: () => this.run.character,
      addScore: (points) => this.addScore(points),
      defeatEnemy: (enemy) => this.defeatEnemy(enemy),
      ensureTexture: (key, width, height, draw) =>
        this.mechanisms.ensureTexture(key, width, height, draw),
    });
    this.vehicle.build(this.mainLevel, this.isSub);

    this.player = new Player(
      this,
      this.spawnPoint.x,
      this.spawnPoint.y,
      PLAYER_TUNING,
      this.run.character,
    );
    this.applyRunStateToPlayer();
    this.physics.add.collider(this.player, this.solids, (_playerObj, solidObj) => {
      this.pickups.handlePlayerSolid(solidObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.enemiesGroup, this.solids);
    this.physics.add.collider(this.enemiesGroup, this.trafficGroup);
    this.physics.add.collider(this.pickups.powerups, this.solids);
    this.physics.add.collider(this.pickups.noteGroup, this.solids, (noteObj) => {
      this.pickups.handleNoteSolid(noteObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.enemiesGroup, this.mechanisms.group);
    this.physics.add.collider(this.pickups.powerups, this.mechanisms.group);
    this.physics.add.collider(this.pickups.noteGroup, this.mechanisms.group, (noteObj) => {
      this.pickups.handleNoteSolid(noteObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.collider(this.shooterGroup, this.solids);
    this.physics.add.collider(this.shooterGroup, this.mechanisms.group);
    this.physics.add.collider(this.shooterProjectileGroup, this.solids, (proj) => {
      const image = proj as Phaser.Physics.Arcade.Image;
      if (image.active) image.destroy();
    });
    this.physics.add.collider(this.shooterProjectileGroup, this.mechanisms.group, (proj) => {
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
    this.physics.add.overlap(this.pickups.noteGroup, this.shooterGroup, (noteObj, shooterObj) => {
      const note = noteObj as Phaser.Physics.Arcade.Image;
      if (!note.active) return;
      note.destroy();
      this.defeatShooter(shooterObj as Phaser.Physics.Arcade.Sprite);
    });

    this.physics.add.collider(this.player, this.trafficGroup);
    if (this.vehicle.blocker) this.physics.add.collider(this.player, this.vehicle.blocker);
    this.physics.add.overlap(this.player, this.pickups.collectGroup, (_playerObj, itemObj) => {
      this.pickups.collectItem(itemObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.hazards, () => {
      this.damagePlayer();
    });
    this.physics.add.overlap(this.player, this.enemiesGroup, (_playerObj, enemyObj) => {
      this.handleEnemy(enemyObj as Enemy);
    });
    this.physics.add.overlap(this.player, this.pickups.powerups, (_playerObj, itemObj) => {
      this.pickups.collectPowerUp(itemObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.pickups.noteGroup, this.enemiesGroup, (noteObj, enemyObj) => {
      this.pickups.handleNoteHitsEnemy(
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
    this.hud = new LevelHud(this);
    this.banners = new LevelBanners(this, () => this.hud.hideToast());
    this.bossArena = new LevelBossArena(this, {
      scene: this,
      player: () => this.player,
      run: () => this.run,
      worldW: () => this.worldW,
      worldH: () => this.worldH,
      solids: () => this.solids,
      pickups: () => this.pickups,
      enemies: () => this.enemies,
      enemiesGroup: () => this.enemiesGroup,
      hudShowToast: (message, ms) => this.hud.showToast(message, ms),
      addScore: (points) => this.addScore(points),
      damagePlayer: (fromX) => this.damagePlayer(fromX),
      transitioning: () => this.transitioning,
      stageComplete: () => this.stageComplete,
      keysJumpDown: () => this.keys.jump.some((key) => key.isDown),
      ensureBossTime: () => this.ensureBossTime(),
      onBossDefeated: (id) => this.onBossDefeated(id),
      ensurePlatformTexture: (width, height) =>
        this.mechanisms.ensurePlatformTexture(width, height),
      setEnemies: (list) => {
        this.enemies = list;
      },
    });
    if (!this.isSub && mainLevel.boss) this.bossArena.setup(mainLevel);
    if (data.startAtBoss && this.bossArena.boss && !this.run.bossDefeated) {
      this.player.resetAt(
        this.bossArena.arenaLeft + BOSS_RESPAWN_OFFSET,
        this.bossArena.arenaGroundY,
      );
      const cam = this.cameras.main;
      cam.stopFollow();
      setLogicalCameraScroll(cam, this.bossArena.arenaLeft, this.worldH - VIEW_H);
    }
    this.hud.update(this.run, this.player.power, this.timeLeftMs, this.bossArena.boss);
    if (!data.spawnOverride && !data.startAtBoss) this.banners.showStageBanner(this.stageId, this.isSub);
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    if (!this.dying) this.player.updateStatus(dt);
    this.hud.update(this.run, this.player.power, this.timeLeftMs, this.bossArena.boss);
    this.hud.updateToast(time);

    if (
      this.dying ||
      this.stageComplete ||
      this.transitioning ||
      this.goalSequence ||
      this.bossArena.introActive
    ) {
      return;
    }

    this.pickups.updateCooldown(dt);
    this.pauseGuardMs = Math.max(0, this.pauseGuardMs - dt);
    if (
      this.pauseGuardMs <= 0 &&
      (Phaser.Input.Keyboard.JustDown(this.keys.pause) ||
        Phaser.Input.Keyboard.JustDown(this.keys.back))
    ) {
      this.openPause();
      return;
    }

    this.mechanisms.advance(dt);
    if (this.vehicle.transition) {
      this.updateTimer(dt);
      return;
    }
    if (this.vehicle.active) {
      this.updateEnemies(dt);
      this.updateShooters(dt);
      this.updateShooterProjectiles(dt);
      this.pickups.updateNotes(dt);
      this.pickups.updatePowerUps();
      this.updateTimer(dt);
      this.vehicle.update(dt);
      if (this.vehicle.active) this.vehicle.runOverEnemies();
      return;
    }
    this.mechanisms.update(this.player, this.vehicle.active);
    this.mechanisms.applyPlatformSupport(this.player, this.vehicle.active || this.dying);

    const input: PlayerInput = {
      left: this.keys.left.some((k) => k.isDown),
      right: this.keys.right.some((k) => k.isDown),
      jump: this.keys.jump.some((k) => k.isDown),
      down: this.keys.down.some((k) => k.isDown),
      run: this.keys.run.some((k) => k.isDown),
    };
    this.player.updateMovement(dt, input);
    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot)) this.pickups.tryShoot();

    this.updateEnemies(dt);
    this.updateShooters(dt);
    this.updateShooterProjectiles(dt);
    this.pickups.updateNotes(dt);
    this.pickups.updatePowerUps();
    this.updateTimer(dt);
    this.bossArena.update(dt);
    this.bossArena.updateHazards(dt, time);

    if (this.stageComplete || this.transitioning) return;

    if (!this.vehicle.updateInteraction()) this.updateComputerInteraction();
    if (this.vehicle.transition) return;

    if (this.player.y > this.worldH + 60) {
      this.loseLife();
      return;
    }
    this.checkGoal();
  }

  private ensureShooterTextures(): void {
    this.mechanisms.ensureTexture('mech-shooter', 16, 14, (g) => {
      g.fillStyle(UI_COLORS.deepPurple, 1);
      g.fillRoundedRect(1, 3, 13, 10, 2);
      g.fillStyle(UI_COLORS.indigo, 1);
      g.fillRect(3, 5, 9, 5);
      g.fillStyle(UI_COLORS.blueMid, 1);
      g.fillRect(9, 1, 6, 4);
      g.fillStyle(UI_COLORS.danger, 1);
      g.fillCircle(9, 8, 2);
      g.fillStyle(UI_COLORS.parchment, 1);
      g.fillRect(1, 12, 13, 2);
    });
    this.mechanisms.ensureTexture('mech-projectile', 10, 6, (g) => {
      g.fillStyle(UI_COLORS.deepPurple, 1);
      g.fillRoundedRect(0, 0, 10, 6, 2);
      g.fillStyle(UI_COLORS.danger, 1);
      g.fillRoundedRect(1, 1, 8, 4, 2);
      g.fillStyle(UI_COLORS.creamWarm, 1);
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
    if (this.vehicle.active) return;
    for (const runtime of this.shooterRuntimes) {
      if (runtime.dead || !runtime.sprite.active) continue;
      if (this.mechanisms.clock >= runtime.nextShotAt) {
        if (this.isPlayerNearShooter(runtime.def)) {
          runtime.flashMs = 260;
          runtime.sprite.setTint(UI_COLORS.danger);
          runtime.nextShotAt = this.mechanisms.clock + runtime.def.intervalMs;
        } else {
          runtime.nextShotAt = this.mechanisms.clock + 300;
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

  private spawnRoomCollectible(cell: RoomCellContext): void {
    if (!this.run.collected.has(cell.key)) {
      this.pickups.spawnCollectible(cell.ch, cell.x, cell.y + 1, cell.key, cell.c);
    }
  }

  private spawnRoomEnemy(cell: RoomCellContext): void {
    const kind = ENEMY_CHAR[cell.ch] ?? 'bug';
    const enemy = new Enemy(this, cell.x, (cell.r + 1) * TILE, kind);
    enemy.setDepth(4);
    this.enemiesGroup.add(enemy);
    (enemy.body as Phaser.Physics.Arcade.Body).setGravityY(1300);
    this.enemies.push(enemy);
  }

  private buildRoom(): void {
    const rows = this.roomDef.rows;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        const handler = this.roomTileHandlers[ch];
        if (!handler) continue;
        handler({
          ch,
          r,
          c,
          x: c * TILE + TILE / 2,
          y: r * TILE + TILE / 2,
          key: `${this.roomKey}:${c},${r}`,
          rows,
        });
      }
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
    g.fillStyle(UI_COLORS.nightOverlay, 0.35);
    g.fillPoints(
      outer.map((point) => ({ x: point.x, y: point.y + 2 })),
      true,
    );
    g.fillStyle(UI_COLORS.deepPurple, 1);
    g.fillPoints(outer, true);
    g.fillStyle(UI_COLORS.gold, 1);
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
    g.fillStyle(UI_COLORS.blueSoft, 1);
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
    g.fillStyle(UI_COLORS.cyanSoft, 0.45);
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
      g.fillStyle(UI_COLORS.deepPurple, 1);
      g.fillCircle(w / 2 + 1, ry, 2.4);
      g.fillStyle(UI_COLORS.grayBlueLight, 1);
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
      if (enemy.getData('bossMinion') === true && this.bossArena.boss) {
        const minX = this.bossArena.arenaLeft + 14;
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
    this.hud.update(this.run, this.player.power, this.timeLeftMs, this.bossArena.boss);
    const gameOver = this.run.lives <= 0;
    if (gameOver) writeSave(clearCarryOver(loadSave()));

    this.dying = true;
    this.physics.pause();
    this.player.body.setVelocity(0, 0);
    this.hud.setPrompt(null);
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
        g.lineStyle(1.5, UI_COLORS.gold, 0.95);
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
    if (this.bossArena.boss && this.bossArena.reached) {
      if (!this.bossArena.boss.defeated) this.bossArena.resetForRespawn();
      respawnX = this.bossArena.arenaLeft + BOSS_RESPAWN_OFFSET;
      respawnY = this.bossArena.arenaGroundY;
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
    this.hud.showToast(fr.levels.messages.gameOver, 1400);
    this.transitioning = true;
    this.time.delayedCall(750, () => {
      this.cameras.main.fadeOut(220, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        activeRun = null;
        this.scene.start(SCENE_KEYS.worldMap, { focusStageId: this.stageId });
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
    if (this.bossArena.boss && !this.bossArena.boss.defeated) return;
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
    this.hud.setPrompt(null);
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
    this.hud.update(this.run, this.player.power, this.timeLeftMs, this.bossArena.boss);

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
      this.banners.showNewRecord(elapsedMs, copies, totalCopies, score);
    } else {
      this.hud.showToast(fr.levels.messages.levelComplete, 1200);
    }
    this.time.delayedCall(delayMs, () => {
      this.cameras.main.fadeOut(240, 13, 17, 26);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        activeRun = null;
        const mapData = { focusStageId: this.stageId };
        const outroId = this.isSub ? undefined : this.mainLevel.outro;
        if (outroId && getCutscene(outroId)) {
          this.scene.start(SCENE_KEYS.cutscene, {
            cutsceneId: outroId,
            nextScene: SCENE_KEYS.worldMap,
            nextSceneData: mapData,
          });
        } else {
          this.scene.start(SCENE_KEYS.worldMap, mapData);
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
      this.hud.setPrompt(null);
      return;
    }
    this.hud.setPrompt(this.computerPrompts[near.kind](this.run));

    if (!Phaser.Input.Keyboard.JustDown(this.keys.interact)) return;
    this.computerActions[near.kind](near);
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
      this.scene.start(SCENE_KEYS.level, { stageId: this.stageId, room: index });
    });
  }

  private exitSublevel(): void {
    if (this.transitioning || !this.isSub) return;
    this.syncRunFromPlayer();
    this.transitioning = true;
    this.cameras.main.fadeOut(140, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.level, {
        stageId: this.stageId,
        room: 'main',
        spawnOverride: this.run.returnPoint ?? undefined,
      });
    });
  }

  private openPause(): void {
    if (this.transitioning || this.stageComplete || this.goalSequence || this.dying) return;
    this.syncRunFromPlayer();
    this.scene.launch(SCENE_KEYS.pause, { parentKey: SCENE_KEYS.level });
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
      this.scene.start(SCENE_KEYS.worldMap, { focusStageId: this.stageId });
    });
  }

  private ensureBossTime(): void {
    this.timeLeftMs = Math.max(this.timeLeftMs, 120000);
    if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
  }

  private addScore(points: number): void {
    this.run.score += points;
  }

  private onBossDefeated(bossId: BossId): void {
    this.bossArena.fightActive = false;
    this.bossArena.introActive = false;
    this.run.bossDefeated = true;
    writeSave(completeStage(loadSave(), this.stageId));
    this.bossArena.setWallEnabled(false);
    this.bossArena.lowerGate();
    this.bossArena.clearHazards();
    this.bossArena.clearMinions();
    this.bossArena.restoreCamera();
    this.bossArena.burst(
      this.bossArena.arenaLeft + 180,
      this.bossArena.arenaGroundY - 36,
      UI_COLORS.gold,
      34,
    );
    this.hud.showToast(fr.bosses.victory(BOSS_DEFS[bossId].name), 1800);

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
        this.scene.start(SCENE_KEYS.cutscene, {
          cutsceneId: outroId,
          nextScene: SCENE_KEYS.level,
          nextSceneData: {
            stageId: this.stageId,
            spawnOverride: {
              x: this.bossArena.arenaLeft + BOSS_RESPAWN_OFFSET,
              y: this.bossArena.arenaGroundY,
            },
          },
        });
      });
    });
  }


}
