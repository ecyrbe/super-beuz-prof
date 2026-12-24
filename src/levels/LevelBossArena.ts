import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { TILE, VIEW_H, VIEW_W } from '../config/constants';
import { Boss, type BossHost, type BossProjectileKind, type BossStrikeKind } from '../entities/Boss';
import { Enemy, type EnemyKind } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { fr } from '../i18n/fr';
import type { LevelDefinition } from './types';
import type { BossId } from '../systems/bossRules';
const BOSS_TRIGGER_OFFSET = 28;
const BOSS_GATE_OFFSET = 10;
const BOSS_GATE_WIDTH = 20;
const BOSS_GATE_HEIGHT = VIEW_H - TILE;
const BOSS_CAMERA_PAN_MS = 900;
const BOSS_INTRO_MS = 2500;

import { setLogicalCameraScroll, UI_OFFSET_X, UI_OFFSET_Y } from '../ui/hiDpi';

interface BossArenaSetup {
  refuge?: { widthTiles: number; height: number; top: number; offsetTiles: number };
}

const BOSS_ARENA_SETUPS: Readonly<Partial<Record<BossId, BossArenaSetup>>> = {
  blondasse: { refuge: { widthTiles: 2, height: 8, top: 214, offsetTiles: 12 } },
};

interface ProjectileConfig {
  texture: string;
  ratio: number;
  gravity: number;
  bounce: number;
  allowGravity: boolean;
  expire: number;
  animated: boolean;
}

const PROJECTILE_CONFIGS: Readonly<Record<BossProjectileKind, ProjectileConfig>> = {
  bubble: {
    texture: 'boss-bubble-0',
    ratio: 0.82,
    gravity: 260,
    bounce: 0.5,
    allowGravity: true,
    expire: 4200,
    animated: true,
  },
  exception: {
    texture: 'boss-exception',
    ratio: 0.72,
    gravity: 700,
    bounce: 0.78,
    allowGravity: true,
    expire: 4200,
    animated: false,
  },
  pv: {
    texture: 'boss-pv',
    ratio: 0.8,
    gravity: 0,
    bounce: 0,
    allowGravity: false,
    expire: 6500,
    animated: false,
  },
  postit: {
    texture: 'boss-postit',
    ratio: 0.72,
    gravity: 520,
    bounce: 0.5,
    allowGravity: true,
    expire: 4200,
    animated: false,
  },
  mail: {
    texture: 'boss-mail',
    ratio: 0.72,
    gravity: 620,
    bounce: 0.68,
    allowGravity: true,
    expire: 4200,
    animated: false,
  },
};

interface StrikeConfig {
  markerColor: number;
  markerWidth: number;
  texture: string;
  gravity: number;
  velocityY: number;
}

const STRIKE_CONFIGS: Readonly<Record<BossStrikeKind, StrikeConfig>> = {
  deadline: {
    markerColor: UI_COLORS.danger,
    markerWidth: 18,
    texture: 'boss-deadline',
    gravity: 850,
    velocityY: 90,
  },
  packet: {
    markerColor: UI_COLORS.violet,
    markerWidth: 12,
    texture: 'boss-packet',
    gravity: 1000,
    velocityY: 120,
  },
};

interface PendingStrike {
  x: number;
  at: number;
  kind: BossStrikeKind;
  marker: Phaser.GameObjects.Rectangle;
}

export interface LevelBossPickups {
  noteGroup: Phaser.Physics.Arcade.Group;
  spawnBossPowerUp(kind: 'coffee' | 'note' | 'star' | 'rtt', x: number, y: number): void;
  clearBossPowerUps(): void;
}

export interface LevelBossHost {
  scene: Phaser.Scene;
  player(): Player;
  run(): { bossDefeated: boolean };
  worldW(): number;
  worldH(): number;
  solids(): Phaser.Physics.Arcade.StaticGroup;
  pickups(): LevelBossPickups;
  enemies(): Enemy[];
  enemiesGroup(): Phaser.Physics.Arcade.Group;
  hudShowToast(message: string, ms: number): void;
  addScore(points: number): void;
  damagePlayer(fromX?: number): void;
  transitioning(): boolean;
  stageComplete(): boolean;
  keysJumpDown(): boolean;
  ensureBossTime(): void;
  onBossDefeated(bossId: import('../systems/bossRules').BossId): void;
  ensurePlatformTexture(width: number, height: number): string;
  setEnemies(list: Enemy[]): void;
}

export class LevelBossArena {
  boss: Boss | null = null;
  arenaLeft = 0;
  arenaGroundY = 0;
  fightActive = false;
  introActive = false;
  reached = false;
  private bossWall: Phaser.GameObjects.Rectangle | null = null;
  private bossGate: Phaser.GameObjects.Container | null = null;
  private bossTitle: Phaser.GameObjects.Container | null = null;
  private bossProjectiles: Phaser.Physics.Arcade.Group | null = null;
  private bossFalling: Phaser.Physics.Arcade.Group | null = null;
  private bossStrikes: PendingStrike[] = [];
  private bossContactGraceMs = 0;
  private readonly scene: Phaser.Scene;
  private readonly host: LevelBossHost;

  constructor(scene: Phaser.Scene, host: LevelBossHost) {
    this.scene = scene;
    this.host = host;
  }

  setup(mainLevel: LevelDefinition): void {
    const bossId = mainLevel.boss;
    if (!bossId || this.host.run().bossDefeated) return;
    this.arenaLeft = this.host.worldW() - VIEW_W;
    this.arenaGroundY = this.host.worldH() - 2 * TILE;
    const arenaSetup = BOSS_ARENA_SETUPS[bossId];
    if (arenaSetup?.refuge) {
      const config = arenaSetup.refuge;
      const refugeWidth = config.widthTiles * TILE;
      const refugeHeight = config.height;
      const refugeTop = config.top;
      const refugeTexture = this.host.ensurePlatformTexture(refugeWidth, refugeHeight);
      const refuge = this.scene.physics.add.staticImage(
        this.arenaLeft + config.offsetTiles * TILE + refugeWidth / 2,
        refugeTop + refugeHeight / 2,
        refugeTexture,
      );
      refuge.setDepth(-0.5);
      const refugeBody = refuge.body as Phaser.Physics.Arcade.StaticBody;
      refugeBody.checkCollision.down = false;
      refugeBody.checkCollision.left = false;
      refugeBody.checkCollision.right = false;
      this.scene.physics.add.collider(this.host.player(), refuge);
    }

    this.bossProjectiles = this.scene.physics.add.group({ allowGravity: true });
    this.bossFalling = this.scene.physics.add.group({ allowGravity: true });
    this.scene.physics.add.collider(this.bossProjectiles, this.host.solids(), (projObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Image;
      if (!proj.active || proj.getData('kind') !== 'bubble') return;
      const bounces = (proj.getData('bounces') as number) ?? 0;
      if (bounces >= 1) this.popBubble(proj);
      else proj.setData('bounces', bounces + 1);
    });
    this.scene.physics.add.collider(this.bossFalling, this.host.solids());
    this.scene.physics.add.overlap(this.host.player(), this.bossProjectiles, (_playerObj, projObj) => {
      this.onBossProjectileHit(projObj as Phaser.Physics.Arcade.Image);
    });
    this.scene.physics.add.overlap(this.host.player(), this.bossFalling, (_playerObj, hazObj) => {
      this.onBossFallingHit(hazObj as Phaser.Physics.Arcade.Image);
    });

    const gateX = this.arenaLeft + BOSS_GATE_OFFSET;
    const wall = this.scene.add.rectangle(
      gateX,
      this.host.worldH() / 2,
      8,
      this.host.worldH(),
      UI_COLORS.black,
      0,
    );
    this.scene.physics.add.existing(wall, true);
    (wall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.bossWall = wall;
    this.scene.physics.add.collider(this.host.player(), wall);
    this.bossGate = this.createBossGate(gateX);

    const host: BossHost = {
      scene: this.scene,
      player: this.host.player(),
      arenaLeft: this.arenaLeft,
      arenaRight: this.host.worldW(),
      groundY: this.arenaGroundY,
      arenaTopY: this.host.worldH() - VIEW_H,
      spawnBossProjectile: (kind, x, y, vx, vy) =>
        this.spawnBossProjectile(kind, x, y, vx, vy),
      scheduleBossStrike: (kind, x, delayMs) => this.scheduleBossStrike(kind, x, delayMs),
      spawnBossMinion: (kind, x) => this.spawnBossMinion(kind, x),
      countBossMinions: () => this.countBossMinions(),
      spawnBossPowerUp: (kind, x, y) => this.host.pickups().spawnBossPowerUp(kind, x, y),
      showToast: (message, ms) => this.host.hudShowToast(message, ms),
      addScore: (points) => this.host.addScore(points),
      burst: (x, y, color, radius = 14) => this.burst(x, y, color, radius),
      onBossDefeated: (id) => this.host.onBossDefeated(id),
    };

    const homeX = this.arenaLeft + 10.5 * TILE;
    this.boss = new Boss(host, bossId, homeX);
    this.boss.sprite.setVisible(false);
    (this.boss.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.scene.physics.add.overlap(this.host.player(), this.boss.sprite, () => this.handleTouch());
    this.scene.physics.add.overlap(this.boss.sprite, this.host.pickups().noteGroup, (_bossObj, noteObj) => {
      this.handleNote(noteObj as Phaser.Physics.Arcade.Image);
    });
  }

  private createBossGate(gateX: number): Phaser.GameObjects.Container {
    const gate = this.scene.add
      .container(gateX, this.arenaGroundY + BOSS_GATE_HEIGHT)
      .setDepth(8)
      .setVisible(false);
    const g = this.scene.add.graphics();
    g.fillStyle(UI_COLORS.ink, 0.3);
    g.fillRect(-BOSS_GATE_WIDTH / 2, -BOSS_GATE_HEIGHT, BOSS_GATE_WIDTH, BOSS_GATE_HEIGHT);
    for (let y = -12; y >= -BOSS_GATE_HEIGHT + 8; y -= 30) {
      g.fillStyle(UI_COLORS.gateDark, 1);
      g.fillRect(-BOSS_GATE_WIDTH / 2, y - 2, BOSS_GATE_WIDTH, 4);
      g.fillStyle(UI_COLORS.gateMid, 1);
      g.fillRect(-BOSS_GATE_WIDTH / 2, y - 1, BOSS_GATE_WIDTH, 2);
    }
    for (const x of [-8, -4, 0, 4, 8]) {
      g.fillStyle(UI_COLORS.gateDark, 1);
      g.fillRect(x - 1, -BOSS_GATE_HEIGHT, 2, BOSS_GATE_HEIGHT);
      g.fillStyle(UI_COLORS.gateLight, 1);
      g.fillRect(x - 1, -BOSS_GATE_HEIGHT, 1, BOSS_GATE_HEIGHT);
      g.fillStyle(UI_COLORS.gold, 1);
      g.fillTriangle(x - 2, -BOSS_GATE_HEIGHT, x + 2, -BOSS_GATE_HEIGHT, x, -BOSS_GATE_HEIGHT - 5);
    }
    g.fillStyle(UI_COLORS.gold, 0.85);
    g.fillRect(-BOSS_GATE_WIDTH / 2, -5, BOSS_GATE_WIDTH, 2);
    gate.add(g);
    return gate;
  }

  setWallEnabled(enabled: boolean): void {
    if (!this.bossWall) return;
    (this.bossWall.body as Phaser.Physics.Arcade.StaticBody).enable = enabled;
  }

  private raiseBossGate(instant = false): void {
    const gate = this.bossGate;
    if (!gate) return;
    this.scene.tweens.killTweensOf(gate);
    gate.setVisible(true);
    if (instant) {
      gate.setY(this.arenaGroundY);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const puff = this.scene.add
        .image(
          this.arenaLeft + BOSS_GATE_OFFSET + (Math.random() * BOSS_GATE_WIDTH - BOSS_GATE_WIDTH / 2),
          this.arenaGroundY - 1,
          'fx-dust',
        )
        .setOrigin(0.5, 1)
        .setDepth(7)
        .setAlpha(0.8)
        .setScale(1.1 + Math.random() * 0.4);
      this.scene.tweens.add({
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
    this.scene.tweens.add({
      targets: gate,
      y: this.arenaGroundY,
      duration: 560,
      ease: 'Cubic.easeOut',
    });
  }

  lowerGate(): void {
    const gate = this.bossGate;
    if (!gate) return;
    this.scene.tweens.killTweensOf(gate);
    this.scene.tweens.add({
      targets: gate,
      y: this.arenaGroundY + BOSS_GATE_HEIGHT,
      duration: 380,
      ease: 'Cubic.easeIn',
      onComplete: () => gate.setVisible(false),
    });
  }

  private showBossIntroTitle(bossName: string, bossPower: string): void {
    this.bossTitle?.destroy(true);
    const container = this.scene.add
      .container(UI_OFFSET_X, UI_OFFSET_Y + 8)
      .setScrollFactor(0)
      .setDepth(225)
      .setAlpha(0)
      .setScale(0.97);
    const band = this.scene.add.graphics();
    band.fillStyle(UI_COLORS.ink, 0.24);
    band.fillRect(0, 0, VIEW_W, VIEW_H);
    band.fillStyle(UI_COLORS.ink, 0.9);
    band.fillRect(0, 64, VIEW_W, 88);
    band.fillStyle(UI_COLORS.gold, 0.9);
    band.fillRect(0, 64, VIEW_W, 1);
    band.fillRect(0, 151, VIEW_W, 1);
    band.fillStyle(UI_COLORS.gold, 0.3);
    band.fillRect(0, 67, VIEW_W, 1);
    band.fillRect(0, 148, VIEW_W, 1);
    const kicker = this.scene.add
      .text(VIEW_W / 2, 75, fr.bosses.prepare, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
      })
      .setOrigin(0.5, 0);
    const name = this.scene.add
      .text(VIEW_W / 2, 89, bossName, {
        fontFamily: FONT_SANS,
        fontSize: '20px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        stroke: UI_TEXT_COLORS.outline,
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);
    const power = this.scene.add
      .text(VIEW_W / 2, 121, bossPower, {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        align: 'center',
        wordWrap: { width: 290 },
      })
      .setOrigin(0.5, 0);
    const crown = this.scene.add
      .text(VIEW_W / 2, 135, fr.worldmap.bossBadge, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.pinkSoft,
      })
      .setOrigin(0.5, 0);
    container.add([band, kicker, name, power, crown]);
    this.bossTitle = container;
    this.scene.tweens.add({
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
    const cam = this.scene.cameras.main;
    cam.stopFollow();
    const startX = cam.scrollX + UI_OFFSET_X;
    const startY = cam.scrollY + UI_OFFSET_Y;
    const targetX = this.arenaLeft;
    const targetY = this.host.worldH() - VIEW_H;
    if (Math.abs(startX - targetX) < 1 && Math.abs(startY - targetY) < 1) {
      setLogicalCameraScroll(cam, targetX, targetY);
      return;
    }
    const state = { t: 0 };
    this.scene.tweens.add({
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

  update(dtMs: number): void {
    const boss = this.boss;
    if (!boss) return;
    if (this.bossContactGraceMs > 0) {
      this.bossContactGraceMs = Math.max(0, this.bossContactGraceMs - dtMs);
    }
    if (this.host.transitioning() || this.host.stageComplete()) return;
    if (
      !boss.defeated &&
      !this.fightActive &&
      !this.introActive &&
      this.host.player().x >= this.arenaLeft + BOSS_TRIGGER_OFFSET
    ) {
      this.startBossFight(this.reached);
    }
    boss.update(dtMs);
  }

  private startBossFight(retry = false): void {
    const boss = this.boss;
    if (!boss || boss.defeated || this.fightActive) return;
    this.fightActive = true;
    this.reached = true;
    this.bossContactGraceMs = 0;
    this.host.ensureBossTime();
    this.setWallEnabled(true);

    if (retry) {
      this.raiseBossGate(true);
      boss.begin();
      this.host.pickups().spawnBossPowerUp('coffee', this.arenaLeft + 56, this.arenaGroundY - 24);
      return;
    }

    this.introActive = true;
    this.host.player().body.setVelocity(0, 0);
    this.host.player().setFlipX(false);
    this.host.player().anims.play(`${this.host.player().character}-idle`, true);
    this.raiseBossGate();
    this.panCameraToBossArena();
    this.showBossIntroTitle(boss.def.name, boss.def.power);
    this.scene.time.delayedCall(BOSS_INTRO_MS, () => {
      this.introActive = false;
      if (!this.boss || this.boss.defeated || this.host.transitioning() || this.host.stageComplete()) return;
      const cam = this.scene.cameras.main;
      cam.setBounds(this.arenaLeft, 0, VIEW_W, this.host.worldH());
      setLogicalCameraScroll(cam, this.arenaLeft, this.host.worldH() - VIEW_H);
      this.boss.begin();
      this.burst(
        this.boss.sprite.x,
        this.boss.sprite.y - 30,
        this.boss.def.accent,
        26,
      );
      this.scene.cameras.main.shake(140, 0.002);
      this.host.pickups().spawnBossPowerUp('coffee', this.arenaLeft + 56, this.arenaGroundY - 24);
    });
  }

  restoreCamera(): void {
    const cam = this.scene.cameras.main;
    cam.setBounds(0, 0, this.host.worldW(), this.host.worldH());
    cam.startFollow(this.host.player(), false, 0.14, 0.14);
    cam.setDeadzone(60, 80);
  }

  resetForRespawn(): void {
    this.fightActive = false;
    this.bossContactGraceMs = 0;
    this.setWallEnabled(true);
    this.raiseBossGate(true);
    this.clearHazards();
    this.clearMinions();
    this.host.pickups().clearBossPowerUps();
    this.boss?.reset();
    const cam = this.scene.cameras.main;
    cam.stopFollow();
    cam.setBounds(this.arenaLeft, 0, VIEW_W, this.host.worldH());
    setLogicalCameraScroll(cam, this.arenaLeft, this.host.worldH() - VIEW_H);
  }

  clearHazards(): void {
    for (const pending of this.bossStrikes) {
      this.scene.tweens.killTweensOf(pending.marker);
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

  clearMinions(): void {
    for (const enemy of this.host.enemies()) {
      if (enemy.active && enemy.getData('bossMinion') === true) {
        this.host.enemiesGroup().remove(enemy, false);
        enemy.destroy();
      }
    }
    this.host.setEnemies(this.host.enemies().filter((enemy) => enemy.active || !enemy.getData('bossMinion')));
  }

  private countBossMinions(): number {
    return this.host.enemies().filter(
      (enemy) => enemy.active && !enemy.dead && enemy.getData('bossMinion') === true,
    ).length;
  }

  private spawnBossMinion(kind: EnemyKind, x: number): void {
    if (!this.boss) return;
    const cx = Phaser.Math.Clamp(x, this.arenaLeft + 20, this.host.worldW() - 20);
    const enemy = new Enemy(this.scene, cx, this.arenaGroundY, kind);
    enemy.setDepth(4).setData('bossMinion', true);
    this.host.enemiesGroup().add(enemy);
    (enemy.body as Phaser.Physics.Arcade.Body).setGravityY(1300);
    this.host.enemies().push(enemy);
  }

  private spawnBossProjectile(
    kind: BossProjectileKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
  ): void {
    if (!this.bossProjectiles) return;
    const config = PROJECTILE_CONFIGS[kind];
    const proj = this.bossProjectiles.create(x, y, config.texture) as Phaser.Physics.Arcade.Image;
    proj.setDepth(6);
    const body = proj.body as Phaser.Physics.Arcade.Body;
    const sizeW = Math.max(6, Math.round(proj.width * config.ratio));
    const sizeH = Math.max(6, Math.round(proj.height * config.ratio));
    body.setSize(sizeW, sizeH);
    body.setAllowGravity(config.allowGravity);
    body.setGravityY(config.gravity);
    body.setBounce(config.bounce, config.bounce);
    body.setVelocity(vx, vy);
    proj
      .setData('kind', kind)
      .setData('expire', config.expire)
      .setData('animMs', config.animated ? Math.floor(Math.random() * 330) : 0)
      .setData('bounces', 0);
  }

  private scheduleBossStrike(kind: BossStrikeKind, x: number, delayMs: number): void {
    if (!this.bossFalling) return;
    const cx = Phaser.Math.Clamp(x, this.arenaLeft + 12, this.host.worldW() - 12);
    const top = Math.max(0, this.host.worldH() - VIEW_H);
    const groundY = this.arenaGroundY;
    const h = Math.max(24, groundY - top);
    const config = STRIKE_CONFIGS[kind];
    const marker = this.scene.add
      .rectangle(cx, top + h / 2, config.markerWidth, h, config.markerColor, 0.22)
      .setDepth(3);
    this.scene.tweens.add({
      targets: marker,
      alpha: 0.07,
      duration: 170,
      yoyo: true,
      repeat: -1,
    });
    this.bossStrikes.push({ x: cx, at: this.scene.time.now + delayMs, kind, marker });
  }

  private spawnBossFalling(kind: BossStrikeKind, x: number): void {
    if (!this.bossFalling) return;
    const top = Math.max(0, this.host.worldH() - VIEW_H);
    const config = STRIKE_CONFIGS[kind];
    const spr = this.bossFalling.create(x, top + 10, config.texture) as Phaser.Physics.Arcade.Image;
    spr.setDepth(6);
    const body = spr.body as Phaser.Physics.Arcade.Body;
    const sizeW = Math.max(6, Math.round(spr.width * 0.72));
    const sizeH = Math.max(6, Math.round(spr.height * 0.72));
    body.setSize(sizeW, sizeH);
    body.setGravityY(config.gravity);
    body.setVelocityY(config.velocityY);
    spr.setData('expire', 3200).setData('kind', kind);
  }

  updateHazards(dtMs: number, time: number): void {
    if (!this.boss) return;
    for (let i = this.bossStrikes.length - 1; i >= 0; i--) {
      const pending = this.bossStrikes[i];
      if (time >= pending.at) {
        this.scene.tweens.killTweensOf(pending.marker);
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
          img.x > this.host.worldW() + 24 ||
          img.y > this.host.worldH() + 30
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
          this.burst(
            img.x,
            Math.min(img.y, this.arenaGroundY - 8),
            UI_COLORS.gold,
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
    this.host.damagePlayer(px);
  }

  private popBubble(proj: Phaser.Physics.Arcade.Image): void {
    if (!proj.active) return;
    const x = proj.x;
    const y = proj.y;
    proj.destroy();
    this.spawnBubblePop(x, y);
  }

  private spawnBubblePop(x: number, y: number): void {
    this.burst(x, y, UI_COLORS.bubbleGreen, 16);
    this.burst(x, y, UI_COLORS.skyBlue, 11);
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const distance = 12 + Math.random() * 10;
      const droplet = this.scene.add
        .image(x, y, `boss-bubble-${i % 3}`)
        .setDepth(9)
        .setAlpha(0.85)
        .setScale(0.7 + Math.random() * 0.35);
      this.scene.tweens.add({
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
    this.host.damagePlayer(hx);
  }

  handleTouch(): void {
    const boss = this.boss;
    if (
      !boss ||
      !boss.fightStarted ||
      boss.defeated ||
      this.host.transitioning() ||
      this.host.stageComplete()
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
    const pb = this.host.player().body;
    const bb = boss.sprite.body as Phaser.Physics.Arcade.Body;
    if (this.host.player().isInvincible) {
      const result = boss.tryHit('star');
      if (result === 'hit' || result === 'defeated') this.bossContactGraceMs = 650;
      return;
    }
    const falling = pb.velocity.y > 20;
    const stomp = falling && pb.bottom <= bb.top + 16;
    if (stomp) {
      const result = boss.tryHit('stomp');
      if (result === 'blocked') {
        this.host.player().bounce(-210);
        this.bossContactGraceMs = 300;
      } else if (result === 'hit' || result === 'defeated') {
        this.host.player().bounce(this.host.keysJumpDown() ? -310 : -260);
        // Stay safe while bouncing away from the boss we just hit.
        this.bossContactGraceMs = 700;
      }
      return;
    }
    // A vulnerable boss is harmless to touch: jumping over/through it never hurts.
    if (boss.vulnerable) return;
    this.host.damagePlayer(boss.sprite.x);
  }

  handleNote(note: Phaser.Physics.Arcade.Image): void {
    const boss = this.boss;
    if (
      !note.active ||
      !boss ||
      !boss.fightStarted ||
      boss.defeated ||
      this.host.transitioning() ||
      this.host.stageComplete()
    ) {
      return;
    }
    note.destroy();
    boss.tryHit('note');
  }

  burst(x: number, y: number, color: number, radius = 14): void {
    const g = this.scene.add.graphics().setDepth(9);
    g.fillStyle(color, 0.28);
    g.fillCircle(0, 0, radius * 0.55);
    g.lineStyle(2, color, 0.9);
    g.strokeCircle(0, 0, radius * 0.55);
    g.setPosition(x, y);
    this.scene.tweens.add({
      targets: g,
      scaleX: 2.2,
      scaleY: 2.2,
      alpha: 0,
      duration: 280,
      ease: 'Quad.out',
      onComplete: () => g.destroy(),
    });
  }}
