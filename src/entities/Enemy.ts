import Phaser from 'phaser';
import { TILE } from '../config/constants';

export type EnemyKind = 'bug' | 'troll' | 'popup';

export const ENEMY_POINTS: Readonly<Record<EnemyKind, number>> = {
  bug: 100,
  troll: 200,
  popup: 150,
};

const FRAME_SIZES: Readonly<Record<EnemyKind, readonly [number, number]>> = {
  bug: [16, 11],
  troll: [16, 14],
  popup: [16, 14],
};

const BODY_SIZES: Readonly<Record<EnemyKind, readonly [number, number]>> = {
  bug: [12, 9],
  troll: [12, 12],
  popup: [12, 12],
};

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly kind: EnemyKind;
  dead = false;
  private dir: 1 | -1 = -1;
  private animMs = 0;
  private hopMs: number;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: EnemyKind) {
    super(scene, x, y, `enemy-${kind}-0`);
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    const [fw, fh] = FRAME_SIZES[kind];
    const [bw, bh] = BODY_SIZES[kind];
    this.body.setSize(bw, bh);
    this.body.setOffset((fw - bw) / 2, fh - bh);
    this.body.setGravityY(1300);
    this.body.setMaxVelocity(10000, 520);
    this.hopMs = 1100 + (Math.abs(Math.round(x)) % 700);
  }

  get points(): number {
    return ENEMY_POINTS[this.kind];
  }

  turnAround(): void {
    this.dir = this.dir === 1 ? -1 : 1;
  }

  updateEnemy(dtMs: number, solidAt: (col: number, row: number) => boolean): void {
    if (this.dead || !this.body.enable) return;
    this.animMs += dtMs;
    const body = this.body;

    if (this.kind === 'troll') {
      this.setTexture(`enemy-troll-${Math.floor(this.animMs / 170) % 2}`);
    } else if (this.kind === 'popup') {
      this.setTexture(`enemy-popup-${Math.floor(this.animMs / 90) % 2}`);
    }

    if (body.blocked.left) this.dir = 1;
    else if (body.blocked.right) this.dir = -1;

    const speed = this.kind === 'bug' ? 34 : this.kind === 'troll' ? 38 : 44;

    if (body.blocked.down) {
      const aheadX = this.x + this.dir * (body.halfWidth + 2);
      const aheadCol = Math.floor(aheadX / TILE);
      const belowRow = Math.floor((this.y + 4) / TILE);
      if (!solidAt(aheadCol, belowRow)) this.dir = this.dir === 1 ? -1 : 1;
    }

    if (this.kind === 'popup') {
      if (body.blocked.down) body.setVelocityY(-235);
    } else if (this.kind === 'troll') {
      this.hopMs -= dtMs;
      if (body.blocked.down && this.hopMs <= 0) {
        body.setVelocityY(-235);
        this.hopMs = 1700;
      }
    }
    body.setVelocityX(this.dir * speed);
  }

  defeat(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.enable = false;
    this.setVelocity(0, 0);
    this.setTexture(`enemy-${this.kind}-squashed`);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      delay: 260,
      duration: 200,
      onComplete: () => this.destroy(),
    });
  }
}
