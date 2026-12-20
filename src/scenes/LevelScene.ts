import Phaser from 'phaser';
import { SHARED_TILES, levelTileKey } from '../art/levelTiles';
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
import type { LevelDefinition, SublevelDefinition } from '../levels/types';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import {
  SCORE,
  blockContent,
  gatheredCopies,
  type BlockContent,
  type PowerState,
  type PowerUpItem,
} from '../systems/levelRules';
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

type RoomKind = 'main' | number;

interface LevelSceneData {
  stageId?: string;
  fresh?: boolean;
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
const BOSS_TRIGGER_OFFSET = 24;
const BOSS_RESPAWN_OFFSET = 10;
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

    this.buildRoom();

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
    this.physics.add.collider(this.powerups, this.solids);
    this.physics.add.collider(this.noteGroup, this.solids, (noteObj) => {
      this.handleNoteSolid(noteObj as Phaser.Physics.Arcade.Image);
    });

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
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.cameras.main.setDeadzone(60, 80);
    this.cameras.main.fadeIn(180, 13, 17, 26);

    this.setupKeys();
    this.buildHud();
    if (!this.isSub && mainLevel.boss) this.setupBossArena();
    this.updateHud();
    if (!data.spawnOverride) this.showBanner();
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    if (!this.dying) this.player.updateStatus(dt);
    this.updateHud();
    this.updateToast(time);

    if (this.dying || this.stageComplete || this.transitioning || this.goalSequence) return;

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

    const input: PlayerInput = {
      left: this.keys.left.some((k) => k.isDown),
      right: this.keys.right.some((k) => k.isDown),
      jump: this.keys.jump.some((k) => k.isDown),
      run: this.keys.run.some((k) => k.isDown),
    };
    this.player.updateMovement(dt, input);
    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot)) this.tryShoot();

    this.updateEnemies(dt);
    this.updateNotes(dt);
    this.updatePowerUps();
    this.updateTimer(dt);
    this.updateBoss(dt);
    this.updateBossHazards(dt, time);

    if (this.stageComplete || this.transitioning) return;

    this.updateComputerInteraction();

    if (this.player.y > this.worldH + 60) {
      this.loseLife();
      return;
    }
    this.checkGoal();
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
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      jump: [add('SPACE'), add('UP'), add('W'), add('Z')],
      run: [add('SHIFT')],
      shoot: add('X'),
      interact: add('E'),
      back: add('ESC'),
      pause: add('P'),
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
    const falling = pb.velocity.y > 20;
    const stomp = falling && pb.bottom <= eb.top + Math.max(8, eb.height * 0.65);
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
    const hint = this.add
      .text(VIEW_W / 2, 60, fr.levels.controlsHint, {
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

    this.bossProjectiles = this.physics.add.group({ allowGravity: true });
    this.bossFalling = this.physics.add.group({ allowGravity: true });
    this.physics.add.collider(this.bossProjectiles, this.solids);
    this.physics.add.collider(this.bossFalling, this.solids);
    this.physics.add.overlap(this.player, this.bossProjectiles, (_playerObj, projObj) => {
      this.onBossProjectileHit(projObj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.bossFalling, (_playerObj, hazObj) => {
      this.onBossFallingHit(hazObj as Phaser.Physics.Arcade.Image);
    });

    const wall = this.add.rectangle(
      this.arenaLeft - 4,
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
    this.physics.add.overlap(this.player, this.boss.sprite, () => this.handleBossTouch());
    this.physics.add.overlap(this.noteGroup, this.boss.sprite, (noteObj) => {
      this.handleBossNote(noteObj as Phaser.Physics.Arcade.Image);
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
      this.player.x >= this.arenaLeft + BOSS_TRIGGER_OFFSET
    ) {
      this.startBossFight();
    }
    boss.update(dtMs);
  }

  private startBossFight(): void {
    const boss = this.boss;
    if (!boss || boss.defeated || this.bossFightActive) return;
    this.bossFightActive = true;
    this.bossReached = true;
    this.bossContactGraceMs = 0;
    this.timeLeftMs = Math.max(this.timeLeftMs, 120000);
    if (!this.isSub) this.run.mainTimeLeftMs = this.timeLeftMs;
    boss.begin();
    this.spawnBossPowerUpAt('coffee', this.arenaLeft + 56, this.arenaGroundY - 24);
    if (this.bossWall) {
      (this.bossWall.body as Phaser.Physics.Arcade.StaticBody).enable = true;
    }
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.setBounds(this.arenaLeft, 0, VIEW_W, this.worldH);
    setLogicalCameraScroll(cam, this.arenaLeft, this.worldH - VIEW_H);
    this.showToast(`${boss.def.name} · ${boss.def.power}`, 1600);
  }

  private restoreArenaCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(60, 80);
  }

  private resetBossFightForRespawn(): void {
    this.bossFightActive = false;
    this.bossContactGraceMs = 0;
    if (this.bossWall) {
      (this.bossWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    }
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
    this.restoreArenaCamera();
  }

  private onBossDefeated(bossId: BossId): void {
    this.bossFightActive = false;
    this.run.bossDefeated = true;
    if (this.bossWall) {
      (this.bossWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    }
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
      kind === 'exception' ? 'boss-exception' : kind === 'postit' ? 'boss-postit' : 'boss-mail';
    const proj = this.bossProjectiles.create(x, y, tex) as Phaser.Physics.Arcade.Image;
    proj.setDepth(6);
    const body = proj.body as Phaser.Physics.Arcade.Body;
    const sizeW = Math.max(6, Math.round(proj.width * 0.72));
    const sizeH = Math.max(6, Math.round(proj.height * 0.72));
    body.setSize(sizeW, sizeH);
    const gravity = kind === 'exception' ? 700 : kind === 'postit' ? 520 : 620;
    const bounce = kind === 'exception' ? 0.78 : kind === 'postit' ? 0.5 : 0.68;
    body.setGravityY(gravity);
    body.setBounce(bounce, bounce);
    body.setVelocity(vx, vy);
    proj.setData('kind', kind).setData('expire', 4200);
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
        if (
          expire <= 0 ||
          img.x < this.arenaLeft - 24 ||
          img.x > this.worldW + 24 ||
          img.y > this.worldH + 30
        ) {
          img.destroy();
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
    proj.destroy();
    this.damagePlayer(px);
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
