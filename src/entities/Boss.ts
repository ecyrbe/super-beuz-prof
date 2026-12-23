import type Phaser from 'phaser';
import { fr } from '../i18n/fr';
import { BOSS_DEFS, bossPhaseForHp, type BossDef, type BossId } from '../systems/bossRules';
import { SCORE, type PowerUpItem } from '../systems/levelRules';
import type { EnemyKind } from './Enemy';
import type { Player } from './Player';

export type BossProjectileKind = 'exception' | 'postit' | 'mail' | 'pv' | 'bubble';
export type BossStrikeKind = 'packet' | 'deadline';
export type BossHitSource = 'stomp' | 'note' | 'star';
export type BossHitResult = 'hit' | 'blocked' | 'defeated' | 'none';
export type BossState = 'idle' | 'intro' | 'attack' | 'vulnerable' | 'hit' | 'defeated';

interface BossAttackVisual {
  tint: number;
  alpha: number;
}

interface BossAttackBehavior {
  start(): void;
  update(dtMs: number): void;
  attackVisual?: () => BossAttackVisual;
  shield?: boolean;
}

export interface BossHost {
  scene: Phaser.Scene;
  player: Player;
  arenaLeft: number;
  arenaRight: number;
  groundY: number;
  arenaTopY: number;
  spawnBossProjectile(
    kind: BossProjectileKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
  ): void;
  scheduleBossStrike(kind: BossStrikeKind, x: number, delayMs: number): void;
  spawnBossMinion(kind: EnemyKind, x: number): void;
  countBossMinions(): number;
  spawnBossPowerUp(kind: PowerUpItem, x: number, y: number): void;
  showToast(message: string, ms: number): void;
  addScore(points: number): void;
  burst(x: number, y: number, color: number, radius?: number): void;
  onBossDefeated(bossId: BossId): void;
}

const INTRO_MS: Readonly<Record<BossId, number>> = {
  ana: 1100,
  alex: 1100,
  yannick: 1100,
  alien: 1100,
  gri: 1100,
  blondasse: 1400,
};
const HIT_MS = 850;
const ARENA_WIDTH = 384;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class Boss {
  readonly id: BossId;
  readonly def: BossDef;
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  readonly maxHp: number;
  phase = 1;
  state: BossState = 'idle';
  status = '';
  vulnerable = false;
  defeated = false;
  fightStarted = false;

  private readonly host: BossHost;
  private readonly homeX: number;
  private readonly attackBehavior: BossAttackBehavior;
  private readonly hasShield: boolean;
  private readonly shieldSprite: Phaser.GameObjects.Image | null = null;
  private stateMs = 0;
  private stateDurationMs = 0;
  private invulnMs = 0;
  private cycle = 0;
  private events = new Set<string>();
  private currentAnim = '';

  constructor(host: BossHost, id: BossId, homeX: number) {
    this.host = host;
    this.id = id;
    this.def = BOSS_DEFS[id];
    this.maxHp = this.def.maxHp;
    this.hp = this.maxHp;
    this.homeX = clamp(homeX, host.arenaLeft + 26, host.arenaRight - 26);
    this.attackBehavior = this.createAttackBehavior(id);
    this.hasShield = this.attackBehavior.shield === true;

    const charId = this.def.characterId;
    this.sprite = host.scene.physics.add
      .sprite(this.homeX, host.groundY, `${charId}-side-idle-0`)
      .setOrigin(0.5, 1)
      .setDepth(7);
    this.sprite.play(`${charId}-side-idle`, true);
    this.currentAnim = `${charId}-side-idle`;
    this.sprite.setScale(this.def.scale);
    this.sprite.setFlipX(true);

    const frameW = this.sprite.frame.realWidth;
    const frameH = this.sprite.frame.realHeight;
    const bw = Math.max(8, Math.round(frameW * 0.62));
    const bh = Math.max(8, Math.round(frameH * 0.75));
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.moves = false;
    body.immovable = true;
    body.setSize(bw, bh);
    body.setOffset(Math.round((frameW - bw) / 2), frameH - bh);
    body.updateFromGameObject();

    if (this.hasShield) {
      this.shieldSprite = host.scene.add
        .image(this.homeX - 22, host.groundY - 38, 'boss-gantt')
        .setDepth(8)
        .setVisible(false);
      this.shieldSprite.setData('bossShield', true);
    }
  }

  begin(): void {
    this.fightStarted = true;
    this.defeated = false;
    this.invulnMs = 0;
    this.cycle = 0;
    this.hp = this.maxHp;
    this.phase = 1;
    this.host.scene.tweens.killTweensOf(this.sprite);
    this.sprite
      .setVisible(true)
      .setAlpha(1)
      .setAngle(0)
      .clearTint()
      .setPosition(this.homeX, this.host.groundY);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.updateFromGameObject();
    this.facePlayer();
    this.playAnim(false);
    this.setState('intro', fr.bosses.status.intro, INTRO_MS[this.id]);
  }

  reset(): void {
    this.fightStarted = false;
    this.defeated = false;
    this.vulnerable = false;
    this.invulnMs = 0;
    this.cycle = 0;
    this.hp = this.maxHp;
    this.phase = 1;
    this.state = 'idle';
    this.stateMs = 0;
    this.stateDurationMs = 0;
    this.status = '';
    this.events.clear();
    this.host.scene.tweens.killTweensOf(this.sprite);
    this.sprite
      .setVisible(true)
      .setAlpha(1)
      .setAngle(0)
      .clearTint()
      .setPosition(this.homeX, this.host.groundY);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.updateFromGameObject();
    this.facePlayer();
    this.playAnim(false);
    this.updateShield();
  }

  get isFightActive(): boolean {
    return this.fightStarted && !this.defeated;
  }

  get isInvulnerable(): boolean {
    return this.invulnMs > 0;
  }

  tryHit(_source: BossHitSource): BossHitResult {
    if (!this.fightStarted || this.defeated || this.state === 'intro' || this.state === 'idle') {
      return 'none';
    }
    if (this.invulnMs > 0) return 'blocked';
    if (!this.vulnerable) {
      this.host.burst(this.sprite.x, this.sprite.y - 24, 0xffd95e, 9);
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - 1);
    this.invulnMs = 1100;
    this.vulnerable = false;
    this.host.addScore(SCORE.bossHit);
    this.host.burst(this.sprite.x, this.sprite.y - 24, this.def.accent, 16);
    this.updateShield();

    if (this.hp <= 0) {
      this.startDefeat();
      return 'defeated';
    }

    const oldPhase = this.phase;
    this.phase = bossPhaseForHp(this.id, this.hp);
    if (this.id === 'blondasse' && this.phase !== oldPhase) {
      if (this.phase === 2) {
        this.host.showToast(fr.bosses.phase2Toast, 1500);
      } else if (this.phase === 3) {
        this.host.showToast(fr.bosses.phase3StarToast, 1600);
        this.host.spawnBossPowerUp('star', this.host.arenaLeft + 120, this.host.groundY - 28);
      }
    }

    this.setState('hit', fr.bosses.status.hit, HIT_MS);
    this.sprite.y = this.host.groundY;
    return 'hit';
  }

  update(dtMs: number): void {
    if (!this.fightStarted || this.defeated) return;
    const dt = Math.min(dtMs, 50);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - dt);
    this.stateMs += dt;

    switch (this.state) {
      case 'intro':
        this.sprite.y = this.host.groundY;
        this.facePlayer();
        this.playAnim(false);
        if (this.stateMs >= this.stateDurationMs) this.startAttack();
        break;
      case 'attack':
        this.updateAttack(dt);
        break;
      case 'vulnerable':
        this.sprite.y = this.host.groundY;
        this.facePlayer();
        this.playAnim(false);
        if (this.stateMs >= this.stateDurationMs) this.startAttack();
        break;
      case 'hit': {
        const t = Math.min(1, this.stateMs / 240);
        this.sprite.y = this.host.groundY - Math.sin(t * Math.PI) * 10;
        if (this.stateMs >= this.stateDurationMs) {
          this.sprite.y = this.host.groundY;
          this.startAttack();
        }
        break;
      }
      default:
        break;
    }

    this.updateVisuals();
    this.syncBody();
  }

  private syncBody(): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (body.enable) body.updateFromGameObject();
  }

  private setState(state: BossState, status: string, durationMs: number): void {
    this.state = state;
    this.stateMs = 0;
    this.stateDurationMs = durationMs;
    this.status = status;
    this.vulnerable = state === 'vulnerable';
    this.events.clear();
    this.sprite.setAngle(0);
  }

  private event(key: string, timeMs: number, fn: () => void): void {
    if (this.stateMs >= timeMs && !this.events.has(key)) {
      this.events.add(key);
      fn();
    }
  }

  private playAnim(moving: boolean): void {
    const key = `${this.def.characterId}-${moving ? 'walk' : 'side-idle'}`;
    if (this.currentAnim === key) return;
    this.currentAnim = key;
    this.sprite.play(key, true);
  }

  private faceDir(dir: 1 | -1): void {
    this.sprite.setFlipX(dir === -1);
  }

  private facePlayer(): void {
    this.sprite.setFlipX(this.host.player.x < this.sprite.x);
  }

  private clampArena(x: number): number {
    return clamp(x, this.host.arenaLeft + 26, this.host.arenaRight - 26);
  }

  private pickSpot(excludeX: number): number {
    const left = this.host.arenaLeft;
    const spots = [0.23, 0.41, 0.59, 0.8].map((f) => left + ARENA_WIDTH * f);
    const usable = spots.filter((x) => Math.abs(x - excludeX) > 32);
    const pool = usable.length > 0 ? usable : spots;
    return this.clampArena(pool[Math.floor(Math.random() * pool.length)]);
  }

  private updateVisuals(): void {
    const s = this.sprite;
    s.setAngle(0);
    if (this.state === 'vulnerable') {
      s.setTint(0xaef4ff);
      s.setAlpha(Math.floor(this.stateMs / 140) % 2 === 0 ? 1 : 0.62);
    } else if (this.invulnMs > 0) {
      s.setTint(0xffe27a);
      s.setAlpha(Math.floor(this.invulnMs / 80) % 2 === 0 ? 1 : 0.4);
    } else {
      const attackVisual =
        this.state === 'attack' ? this.attackBehavior.attackVisual?.() : undefined;
      if (attackVisual) {
        s.clearTint();
        s.setTint(attackVisual.tint);
        s.setAlpha(attackVisual.alpha);
      } else {
        s.clearTint();
        s.setAlpha(1);
      }
    }
    this.updateShield();
  }

  private updateShield(): void {
    const shield = this.shieldSprite;
    if (!shield) return;
    const show = this.hasShield && this.state === 'attack';
    shield.setVisible(show);
    if (show) {
      const dir = this.host.player.x < this.sprite.x ? -1 : 1;
      shield.setPosition(
        Math.round(this.sprite.x + dir * 24),
        Math.round(this.host.groundY - 38 + Math.sin(this.stateMs / 170) * 4),
      );
    }
  }

  private createAttackBehavior(id: BossId): BossAttackBehavior {
    const behaviors: Readonly<Record<BossId, BossAttackBehavior>> = {
      ana: {
        start: () => this.startStandardAttack(2500, fr.bosses.status.anaAttack),
        update: () => this.updateAnaAttack(),
      },
      alex: {
        start: () => this.startStandardAttack(3300, fr.bosses.status.alexAttack),
        update: () => this.updateAlexAttack(),
        shield: true,
      },
      yannick: {
        start: () => this.startYannickAttack(),
        update: () => this.updateYannickAttack(),
        attackVisual: () => ({ tint: 0xcdbcff, alpha: 0.55 }),
      },
      alien: {
        start: () => this.startStandardAttack(2400, fr.bosses.status.alienAttack),
        update: () => this.updateAlienAttack(),
      },
      gri: {
        start: () => this.startStandardAttack(3900, fr.bosses.status.griAttack),
        update: () => this.updateGriAttack(),
      },
      blondasse: {
        start: () => this.startBlondasseAttack(),
        update: (dtMs) => this.updateBlondasseAttack(dtMs),
        attackVisual: () => ({
          tint: this.phase === 3 ? 0xffb3c8 : this.phase === 2 ? 0xffd9c8 : 0xffffff,
          alpha: 1,
        }),
      },
    };
    return behaviors[id];
  }

  private startStandardAttack(durationMs: number, status: string): void {
    this.stateDurationMs = durationMs;
    this.status = status;
    this.playAnim(false);
    this.facePlayer();
  }

  private startYannickAttack(): void {
    this.stateDurationMs = 3000;
    this.status = fr.bosses.status.yannickAttack;
    this.teleportTo(this.pickSpot(this.sprite.x));
  }

  private startBlondasseAttack(): void {
    this.phase = bossPhaseForHp('blondasse', this.hp);
    if (this.phase === 1) {
      this.stateDurationMs = 2800;
      this.status = fr.bosses.status.blondasseP1;
    } else if (this.phase === 2) {
      this.stateDurationMs = 3350;
      this.status = fr.bosses.status.blondasseP2;
    } else {
      this.stateDurationMs = 2800;
      this.status = fr.bosses.status.blondasseP3;
    }
    this.playAnim(false);
    this.facePlayer();
  }

  private startAttack(): void {
    this.events.clear();
    this.stateMs = 0;
    this.state = 'attack';
    this.vulnerable = false;
    this.cycle += 1;
    this.sprite.setAngle(0);
    this.sprite.y = this.host.groundY;
    this.attackBehavior.start();
  }

  private startVulnerable(durationMs: number, status: string): void {
    this.sprite.y = this.host.groundY;
    this.facePlayer();
    this.playAnim(false);
    this.setState('vulnerable', status, durationMs);
  }

  private updateAttack(dt: number): void {
    this.attackBehavior.update(dt);
  }

  private updateAnaAttack(): void {
    const g = this.host.groundY;
    this.sprite.y = g - 8 - Math.sin(this.stateMs / 160) * 5;
    this.facePlayer();
    this.playAnim(false);
    const dir: 1 | -1 = this.host.player.x < this.sprite.x ? -1 : 1;
    // First-boss tuning: only two readable exceptions per cycle (one low
    // bounce, one high lob) and a Bug only every other cycle (max 1 alive).
    this.event('orb1', 500, () => this.throwException(dir, 0));
    this.event('minion', 1000, () => {
      if (this.cycle % 2 === 0 && this.host.countBossMinions() < 1) {
        this.host.spawnBossMinion('bug', this.host.arenaRight - 22);
      }
    });
    this.event('orb2', 1500, () => this.throwException(dir, 1));
    if (this.stateMs >= this.stateDurationMs) {
      this.startVulnerable(3200, fr.bosses.status.anaVulnerable);
    }
  }

  private throwException(dir: 1 | -1, variant: number): void {
    const x = this.sprite.x + dir * 10;
    const y = this.sprite.y - 24;
    if (variant === 0) {
      this.host.spawnBossProjectile('exception', x, y, dir * 88, -150);
    } else if (variant === 1) {
      this.host.spawnBossProjectile('exception', x, y, dir * 58, -250);
    } else {
      this.host.spawnBossProjectile('exception', x, y, dir * 110, -190);
    }
  }

  private updateAlienAttack(): void {
    const g = this.host.groundY;
    this.sprite.y = g - 4 - Math.sin(this.stateMs / 140) * 4;
    this.facePlayer();
    this.playAnim(false);
    const dir: 1 | -1 = this.host.player.x < this.sprite.x ? -1 : 1;
    this.event('bubble1', 700, () => this.throwBubble(dir, 0));
    this.event('bubble2', 1550, () => this.throwBubble(dir, 1));
    if (this.stateMs >= this.stateDurationMs) {
      this.startVulnerable(3200, fr.bosses.status.alienVulnerable);
    }
  }

  private updateGriAttack(): void {
    const g = this.host.groundY;
    this.sprite.y = g;
    this.facePlayer();
    this.playAnim(false);
    const dir: 1 | -1 = this.host.player.x < this.sprite.x ? -1 : 1;
    this.event('pv1', 500, () => this.throwGriPv(dir, 'low'));
    this.event('pv2', 1700, () => this.throwGriPv(dir, 'high'));
    this.event('pv3', 2900, () => this.throwGriPv(dir, 'low'));
    if (this.stateMs >= this.stateDurationMs) {
      this.startVulnerable(3000, fr.bosses.status.griVulnerable);
    }
  }

  private throwGriPv(dir: 1 | -1, lane: 'low' | 'high'): void {
    const g = this.host.groundY;
    const y = lane === 'low' ? g - 10 : g - 36;
    this.host.spawnBossProjectile('pv', this.sprite.x + dir * 12, y, dir * 52, 0);
  }

  private throwBubble(dir: 1 | -1, variant: number): void {
    const x = this.sprite.x + dir * 12;
    const y = this.sprite.y - 26;
    if (variant === 0) {
      this.host.spawnBossProjectile('bubble', x, y, dir * 72, -165);
    } else {
      this.host.spawnBossProjectile('bubble', x, y, dir * 48, -235);
    }
  }

  private updateAlexAttack(): void {
    this.sprite.y = this.host.groundY;
    this.facePlayer();
    this.playAnim(false);
    this.event('p1', 550, () => this.throwPostit());
    this.event('minion', 950, () => {
      if (this.cycle >= 2 && this.host.countBossMinions() < 1) {
        this.host.spawnBossMinion('troll', this.host.arenaRight - 24);
      }
    });
    this.event('p2', 1450, () => this.throwPostit());
    this.event('p3', 2350, () => this.throwPostit());
    if (this.stateMs >= this.stateDurationMs) {
      this.startVulnerable(3000, fr.bosses.status.alexVulnerable);
    }
  }

  private throwPostit(): void {
    const dir: 1 | -1 = this.host.player.x < this.sprite.x ? -1 : 1;
    const dx = this.host.player.x - this.sprite.x;
    let vx = clamp(dx * 0.9, -165, 165) + (Math.random() * 24 - 12);
    if (Math.abs(vx) < 40) vx = dir * 60;
    const vy = -215 - Math.random() * 30;
    this.host.spawnBossProjectile(
      'postit',
      this.sprite.x + dir * 8,
      this.sprite.y - 30,
      vx,
      vy,
    );
  }

  private updateYannickAttack(): void {
    this.sprite.y = this.host.groundY;
    this.playAnim(false);
    this.facePlayer();
    this.event('strike1', 350, () => this.yannickStrike());
    this.event('strike2', 1150, () => this.yannickStrike());
    this.event('strike3', 1950, () => this.yannickStrike());
    if (this.stateMs >= this.stateDurationMs) {
      this.sprite.y = this.host.groundY;
      this.sprite.setAlpha(1);
      this.startVulnerable(2500, fr.bosses.status.yannickVulnerable);
    }
  }

  private yannickStrike(): void {
    const px = clamp(this.host.player.x, this.host.arenaLeft + 14, this.host.arenaRight - 14);
    this.host.scheduleBossStrike('packet', px, 650);
    this.teleportTo(this.pickSpot(this.sprite.x));
  }

  private teleportTo(x: number): void {
    const oldX = this.sprite.x;
    const oldY = this.sprite.y - 24;
    this.host.burst(oldX, oldY, this.def.accent, 12);
    this.sprite.x = x;
    this.host.burst(x, this.host.groundY - 24, this.def.accent, 12);
    this.playAnim(false);
    this.facePlayer();
    this.syncBody();
  }

  private updateBlondasseAttack(dt: number): void {
    const g = this.host.groundY;
    if (this.phase === 1) {
      this.sprite.y = g;
      this.facePlayer();
      this.playAnim(false);
      this.event('m1', 360, () => this.throwMail(0));
      this.event('bug', 820, () => {
        if (this.host.countBossMinions() < 1) {
          this.host.spawnBossMinion('bug', this.host.arenaRight - 24);
        }
      });
      this.event('m2', 1250, () => this.throwMail(1));
      this.event('m3', 2050, () => this.throwMail(2));
      if (this.stateMs >= this.stateDurationMs) {
        this.startVulnerable(2500, fr.bosses.status.blondasseP1Vulnerable);
      }
      return;
    }

    if (this.phase === 2) {
      this.sprite.y = g;
      const leftEdge = this.host.arenaLeft + 30;
      const rightEdge = this.host.arenaRight - 30;
      this.event('s1', 750, () => this.scheduleDeadline());
      this.event('s2', 1700, () => this.scheduleDeadline());
      this.event('s3', 2600, () => this.scheduleDeadline());
      if (this.stateMs < 400) {
        this.faceDir(-1);
        this.playAnim(false);
      } else if (this.stateMs < 1600) {
        this.sprite.x = Math.max(leftEdge, this.sprite.x - 260 * (dt / 1000));
        this.faceDir(-1);
        this.playAnim(this.sprite.x > leftEdge);
      } else if (this.stateMs < 1900) {
        this.playAnim(false);
        this.faceDir(1);
      } else if (this.stateMs < 3300) {
        this.sprite.x = Math.min(rightEdge, this.sprite.x + 260 * (dt / 1000));
        this.faceDir(1);
        this.playAnim(this.sprite.x < rightEdge);
      } else {
        this.playAnim(false);
        this.faceDir(-1);
      }
      if (this.stateMs >= this.stateDurationMs) {
        this.startVulnerable(2400, fr.bosses.status.blondasseP2Vulnerable);
      }
      return;
    }

    // Phase 3: Furie Agile
    this.sprite.y = g;
    this.facePlayer();
    this.playAnim(false);
    this.event('m1', 300, () => {
      this.throwMail(0);
      this.throwMail(1);
    });
    this.event('bug', 750, () => {
      if (this.host.countBossMinions() < 2) {
        this.host.spawnBossMinion('bug', this.host.arenaRight - 24);
      }
    });
    this.event('s1', 1050, () => this.scheduleDeadline());
    this.event('m2', 1200, () => this.throwMail(2));
    this.event('m3', 1650, () => {
      this.throwMail(0);
      this.throwMail(1);
    });
    this.event('popup', 1750, () => {
      if (this.host.countBossMinions() < 2) {
        this.host.spawnBossMinion('popup', this.host.arenaRight - 26);
      }
    });
    this.event('s2', 2100, () => this.scheduleDeadline());
    if (this.stateMs >= this.stateDurationMs) {
      this.startVulnerable(2300, fr.bosses.status.blondasseP3Vulnerable);
    }
  }

  private scheduleDeadline(): void {
    const px = clamp(this.host.player.x, this.host.arenaLeft + 14, this.host.arenaRight - 14);
    this.host.scheduleBossStrike('deadline', px, 650);
  }

  private throwMail(variant: number): void {
    const dir: 1 | -1 = this.host.player.x < this.sprite.x ? -1 : 1;
    const x = this.sprite.x + dir * 10;
    const y = this.sprite.y - 34;
    if (variant === 0) {
      this.host.spawnBossProjectile('mail', x, y, dir * 100, -210);
    } else if (variant === 1) {
      this.host.spawnBossProjectile('mail', x, y, dir * 68, -265);
    } else {
      this.host.spawnBossProjectile('mail', x, y, dir * 125, -175);
    }
  }

  private startDefeat(): void {
    this.hp = 0;
    this.defeated = true;
    this.vulnerable = false;
    this.fightStarted = true;
    this.state = 'defeated';
    this.stateMs = 0;
    this.status = fr.bosses.status.defeated;
    this.updateShield();
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.host.addScore(SCORE.bossDefeat);
    this.host.burst(this.sprite.x, this.sprite.y - 26, this.def.accent, 30);

    const s = this.sprite;
    s.clearTint();
    s.setAlpha(1);
    this.host.scene.tweens.add({
      targets: s,
      y: s.y - 44,
      angle: 24,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => s.setVisible(false),
    });
    this.host.onBossDefeated(this.id);
  }
}
