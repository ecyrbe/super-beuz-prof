import Phaser from 'phaser';
import { CHARACTERS, type CharacterId } from '../art/sprites';
import { PLAYER_TUNING, type PlayerTuning } from '../config/constants';
import { playerScaleForPower, type PowerState } from '../systems/levelRules';
import {
  applyJumpCut,
  computeHorizontalVelocity,
  gravityFor,
  jumpSpeedFor,
} from '../systems/movementMath';

export interface PlayerInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  run: boolean;
  down: boolean;
}

const RUN_LEAN_DEG = 4.5;
const CROUCH_BODY_HEIGHT = 16;
const CROUCH_SCALE_Y = 0.62;
const RUN_DUST_INTERVAL_MS = 110;
const RUN_STREAK_INTERVAL_MS = 140;

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private readonly tuning: PlayerTuning;
  private readonly characterId: CharacterId;
  private readonly defSize: readonly [number, number];
  private crouched = false;
  private supported = false;
  private prevJumpDown = false;
  private coyoteMs = 0;
  private jumpBufferMs = 0;
  private facing: 1 | -1 = 1;
  private wasGrounded = false;
  private animKey = '';
  private scaleTween: Phaser.Tweens.Tween | null = null;
  private powerState: PowerState = 'normal';
  private baseScale = playerScaleForPower('normal');
  private invincibleMs = 0;
  private hurtMs = 0;
  private bounceGraceMs = 0;
  private leanDeg = 0;
  private runDustMs = 0;
  private runStreakMs = 0;
  private wasRunning = false;
  private guitar: Phaser.GameObjects.Image | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    tuning: PlayerTuning = PLAYER_TUNING,
    characterId: CharacterId = 'beuz',
  ) {
    const def = CHARACTERS.find((character) => character.id === characterId) ?? CHARACTERS[0];
    super(scene, x, y, `${def.id}-idle-0`);
    this.tuning = tuning;
    this.characterId = def.id;
    this.defSize = def.size;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1);
    this.setScale(this.baseScale);
    this.body.setSize(tuning.bodyWidth, tuning.bodyHeight);
    this.body.setOffset(
      Math.round((def.size[0] - tuning.bodyWidth) / 2),
      Math.max(0, def.size[1] - tuning.bodyHeight),
    );
    this.body.setMaxVelocity(10000, tuning.maxFallSpeed);
    this.setCollideWorldBounds(true);
    this.guitar = scene.add
      .image(this.x, this.y, 'beuz-guitar')
      .setOrigin(0.5, 0.5)
      .setDepth(this.depth + 0.2)
      .setVisible(false);
    this.playAnim(this.animName('idle'));
  }

  get character(): CharacterId {
    return this.characterId;
  }

  get deathFallTexture(): string {
    return this.characterId === 'beuz' ? 'beuz-side-fall-0' : `${this.characterId}-side-walk-2`;
  }

  get facingDirection(): 1 | -1 {
    return this.facing;
  }

  get currentAnimKey(): string {
    return this.animKey;
  }

  get coyoteRemainingMs(): number {
    return this.coyoteMs;
  }

  get jumpBufferRemainingMs(): number {
    return this.jumpBufferMs;
  }

  get power(): PowerState {
    return this.powerState;
  }

  get isInvincible(): boolean {
    return this.invincibleMs > 0;
  }

  get isHurtInvulnerable(): boolean {
    return this.hurtMs > 0;
  }

  get canShoot(): boolean {
    return this.powerState === 'notes';
  }

  get isCrouched(): boolean {
    return this.crouched;
  }

  setSupported(on: boolean): void {
    this.supported = on;
  }

  get invincibleRemainingMs(): number {
    return this.invincibleMs;
  }

  get hurtRemainingMs(): number {
    return this.hurtMs;
  }

  setPower(state: PowerState, instant = false): void {
    if (this.crouched && state === 'normal') this.setCrouched(false);
    const target = playerScaleForPower(state);
    const changed = target !== this.baseScale;
    this.powerState = state;
    if (!changed) return;
    this.baseScale = target;
    this.updateGuitar();
    this.scaleTween?.stop();
    if (instant) {
      this.setScale(target);
    } else {
      this.scaleTween = this.scene.tweens.add({
        targets: this,
        scaleX: target,
        scaleY: target,
        duration: 180,
        ease: 'Back.easeOut',
      });
    }
  }

  grantStar(ms: number): void {
    this.invincibleMs = Math.max(this.invincibleMs, ms);
    this.setTint(0xffe27a);
  }

  startHurtInvulnerability(ms: number): void {
    this.hurtMs = Math.max(this.hurtMs, ms);
  }

  bounce(vy: number): void {
    this.body.setVelocityY(vy);
    this.bounceGraceMs = 160;
  }

  get isRunning(): boolean {
    return this.animKey === this.animName('run');
  }

  private animName(kind: 'idle' | 'walk' | 'run' | 'jump' | 'fall'): string {
    return `${this.characterId}-${kind}`;
  }

  applyLifeReset(): void {
    this.supported = false;
    this.setCrouched(false);
    this.setPower('normal', true);
    this.invincibleMs = 0;
    this.hurtMs = 0;
    this.leanDeg = 0;
    this.runDustMs = 0;
    this.runStreakMs = 0;
    this.wasRunning = false;
    this.setAngle(0);
    this.clearTint();
    this.setAlpha(1);
    this.updateGuitar();
  }

  updateStatus(dtMs: number): void {
    if (this.invincibleMs > 0) this.invincibleMs = Math.max(0, this.invincibleMs - dtMs);
    if (this.hurtMs > 0) this.hurtMs = Math.max(0, this.hurtMs - dtMs);

    if (this.invincibleMs > 0) {
      this.setTint(0xffe27a);
      this.setAlpha(Math.floor(this.invincibleMs / 65) % 2 === 0 ? 1 : 0.45);
    } else if (this.hurtMs > 0) {
      this.clearTint();
      this.setAlpha(Math.floor(this.hurtMs / 80) % 2 === 0 ? 1 : 0.35);
    } else {
      this.clearTint();
      this.setAlpha(1);
    }
    this.updateGuitar();
  }

  private updateGuitar(): void {
    const guitar = this.guitar;
    if (!guitar) return;
    const show = this.powerState === 'notes' && this.active && this.visible;
    guitar.setVisible(show);
    if (!show) return;
    const dir = this.facing;
    const scale = this.baseScale;
    const bob = this.body.blocked.down ? Math.sin(this.scene.time.now / 140) * 0.6 : 0;
    guitar
      .setPosition(this.x + dir * 3 * scale, this.y - 8 * scale + bob)
      .setScale(scale)
      .setFlipX(dir === -1)
      .setRotation(Phaser.Math.DegToRad(this.angle) - dir * 0.35)
      .setDepth(this.depth + 0.2);
  }

  setRideState(angleDeg: number, moving: boolean): void {
    this.setAngle(angleDeg);
    this.playAnim(this.animName(moving ? 'walk' : 'idle'));
  }

  resetAt(x: number, y: number): void {
    this.supported = false;
    this.setCrouched(false);
    this.body.reset(x, y);
    this.setPosition(x, y);
    this.setVelocity(0, 0);
    this.setGravityY(0);
    this.coyoteMs = 0;
    this.jumpBufferMs = 0;
    this.prevJumpDown = false;
    this.wasGrounded = false;
    this.bounceGraceMs = 0;
    this.leanDeg = 0;
    this.runDustMs = 0;
    this.runStreakMs = 0;
    this.wasRunning = false;
    this.setAngle(0);
    this.facing = 1;
    this.setFlipX(false);
    this.playAnim(this.animName('idle'));
  }

  updateMovement(dtMs: number, input: PlayerInput): void {
    const body = this.body;
    const t = this.tuning;
    const grounded = body.blocked.down || this.supported;
    const canCrouch = this.powerState !== 'normal';
    if (!this.crouched && input.down && grounded && canCrouch) {
      this.setCrouched(true);
    } else if (this.crouched && (!input.down || !canCrouch) && this.hasHeadroom()) {
      this.setCrouched(false);
    }
    const crouched = this.crouched;

    const moveDir: -1 | 0 | 1 = input.left === input.right ? 0 : input.left ? -1 : 1;
    const vx = computeHorizontalVelocity({
      vx: body.velocity.x,
      moveDir,
      running: input.run && !crouched,
      grounded,
      dtMs,
      walkSpeed: crouched ? t.walkSpeed * 0.5 : t.walkSpeed,
      runSpeed: crouched ? t.walkSpeed * 0.5 : t.runSpeed,
      groundAccel: t.groundAccel,
      groundFriction: t.groundFriction,
      airAccel: t.airAccel,
      airDrag: t.airDrag,
    });
    body.setVelocityX(vx);

    if (moveDir !== 0) this.facing = moveDir;
    this.setFlipX(this.facing === -1);

    this.coyoteMs = grounded ? t.coyoteTimeMs : Math.max(0, this.coyoteMs - dtMs);

    if (!crouched && input.jump && !this.prevJumpDown) {
      this.jumpBufferMs = t.jumpBufferMs;
    } else {
      this.jumpBufferMs = Math.max(0, this.jumpBufferMs - dtMs);
    }
    this.prevJumpDown = input.jump;

    let jumped = false;
    if (!crouched && this.jumpBufferMs > 0 && this.coyoteMs > 0) {
      body.setVelocityY(jumpSpeedFor(t.jumpVelocity));
      this.jumpBufferMs = 0;
      this.coyoteMs = 0;
      jumped = true;
      this.pulse(0.94, 1.06);
    }

    if (this.bounceGraceMs > 0) this.bounceGraceMs = Math.max(0, this.bounceGraceMs - dtMs);
    if (body.velocity.y < 0 && this.bounceGraceMs <= 0) {
      body.setVelocityY(applyJumpCut(body.velocity.y, input.jump, t.jumpCutVelocity));
    }
    body.setGravityY(gravityFor(body.velocity.y, input.jump, t.riseGravity, t.fallGravity));

    if (grounded && !this.wasGrounded) this.pulse(1.06, 0.92);
    this.wasGrounded = grounded && !jumped;

    this.updateAnimation(grounded, jumped, vx, body.velocity.y);
    this.updateRunPresentation(grounded, crouched ? 0 : vx, dtMs);
  }

  private hasHeadroom(): boolean {
    const body = this.body;
    const left = body.left;
    const top = this.y - this.tuning.bodyHeight;
    const regionHeight = this.tuning.bodyHeight - CROUCH_BODY_HEIGHT;
    const hits = this.scene.physics.overlapRect(left, top, body.width, regionHeight, false, true);
    return hits.length === 0;
  }

  private setCrouched(on: boolean): void {
    if (this.crouched === on) return;
    this.crouched = on;
    const dedicatedCrouch = this.characterId === 'beuz';
    const scaleX = this.baseScale;
    const scaleY = on && !dedicatedCrouch ? this.baseScale * CROUCH_SCALE_Y : this.baseScale;
    this.scaleTween?.stop();
    this.setScale(scaleX, scaleY);
    const body = this.body;
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    if (on) {
      const srcW = this.tuning.bodyWidth / scaleX;
      const srcH = CROUCH_BODY_HEIGHT / scaleY;
      body.setSize(srcW, srcH, false);
      body.setOffset(
        Math.round((this.defSize[0] - srcW) / 2),
        Math.max(0, this.defSize[1] - srcH),
      );
    } else {
      body.setSize(this.tuning.bodyWidth, this.tuning.bodyHeight, false);
      body.setOffset(
        Math.round((this.defSize[0] - this.tuning.bodyWidth) / 2),
        Math.max(0, this.defSize[1] - this.tuning.bodyHeight),
      );
    }
    body.reset(this.x, this.y);
    body.setVelocity(vx, vy);
  }

  private updateRunPresentation(grounded: boolean, vx: number, dtMs: number): void {
    const speed = Math.abs(vx);
    const running = grounded && speed > this.tuning.runAnimThreshold;
    const fullRun = running && speed >= this.tuning.runSpeed * 0.85;
    const targetLean = running ? this.facing * RUN_LEAN_DEG : 0;
    const blend = Math.min(1, dtMs / 70);
    this.leanDeg += (targetLean - this.leanDeg) * blend;
    if (Math.abs(this.leanDeg) < 0.05) this.leanDeg = 0;
    if (this.leanDeg !== this.angle) this.setAngle(this.leanDeg);

    if (running) {
      if (!this.wasRunning) this.emitRunDust(2, 0.55);
      this.runDustMs += dtMs;
      while (this.runDustMs >= RUN_DUST_INTERVAL_MS) {
        this.runDustMs -= RUN_DUST_INTERVAL_MS;
        this.emitRunDust(2, 1);
      }
      if (fullRun) {
        this.runStreakMs += dtMs;
        while (this.runStreakMs >= RUN_STREAK_INTERVAL_MS) {
          this.runStreakMs -= RUN_STREAK_INTERVAL_MS;
          this.emitRunStreak();
        }
      } else {
        this.runStreakMs = 0;
      }
    } else {
      if (this.wasRunning && grounded) this.emitRunDust(2, 0.8);
      this.runDustMs = 0;
      this.runStreakMs = 0;
    }
    this.wasRunning = running;
  }

  private emitRunDust(count: number, strength: number): void {
    const dir = this.facing;
    const scale = this.baseScale;
    for (let i = 0; i < count; i++) {
      const puff = this.scene.add
        .image(
          this.x - dir * (5 * scale) + (Math.random() * 4 - 2),
          this.y - 1 - Math.random() * 2,
          'fx-dust',
        )
        .setOrigin(0.5, 1)
        .setDepth(this.depth - 0.5)
        .setAlpha(0.72 * strength)
        .setScale(scale * (0.8 + Math.random() * 0.35));
      const baseScale = puff.scaleX;
      this.scene.tweens.add({
        targets: puff,
        x: puff.x - dir * (8 + Math.random() * 8) * strength,
        y: puff.y - (3 + Math.random() * 4) * strength,
        scaleX: baseScale * (1.35 + Math.random() * 0.3),
        scaleY: baseScale * (1.35 + Math.random() * 0.3),
        alpha: 0,
        duration: 260 + Math.random() * 120,
        ease: 'Quad.out',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private emitRunStreak(): void {
    const dir = this.facing;
    const scale = this.baseScale;
    const streak = this.scene.add
      .image(
        this.x - dir * (11 * scale),
        this.y - 15 * scale + (Math.random() * 6 - 3),
        'fx-streak',
      )
      .setOrigin(0.5, 0.5)
      .setFlipX(dir > 0)
      .setDepth(this.depth - 0.6)
      .setAlpha(0.5)
      .setScale(scale * (0.85 + Math.random() * 0.3));
    this.scene.tweens.add({
      targets: streak,
      x: streak.x - dir * (14 + Math.random() * 8),
      alpha: 0,
      duration: 190 + Math.random() * 70,
      ease: 'Quad.out',
      onComplete: () => streak.destroy(),
    });
  }

  private updateAnimation(grounded: boolean, jumped: boolean, vx: number, vy: number): void {
    let key: string;
    if (!grounded || jumped) {
      key = vy < 0 ? this.animName('jump') : this.animName('fall');
    } else if (Math.abs(vx) > this.tuning.runAnimThreshold) {
      key = this.animName('run');
    } else if (Math.abs(vx) > 12) {
      key = this.animName('walk');
    } else {
      key = this.animName('idle');
    }
    if (this.crouched) {
      if (this.characterId === 'beuz') {
        key = Math.abs(vx) > 12 ? 'beuz-crouch-side' : 'beuz-crouch';
      } else {
        key = this.animName('idle');
      }
    }
    this.playAnim(key);
  }

  private playAnim(key: string): void {
    if (this.animKey === key) return;
    this.animKey = key;
    this.anims.play(key, true);
  }

  private pulse(scaleX: number, scaleY: number): void {
    if (this.crouched) return;
    this.scaleTween?.stop();
    const base = this.baseScale;
    this.setScale(base * scaleX, base * scaleY);
    this.scaleTween = this.scene.tweens.add({
      targets: this,
      scaleX: base,
      scaleY: base,
      duration: 130,
      ease: 'Quad.out',
    });
  }
}
