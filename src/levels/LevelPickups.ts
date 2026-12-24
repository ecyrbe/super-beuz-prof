import Phaser from 'phaser';
import { TILE } from '../config/constants';
import { SHARED_TILES, levelTileKey } from '../art/levelTiles';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { fr } from '../i18n/fr';
import type { LevelDefinition } from './types';
import type { Difficulty, PowerLoadout } from '../systems/difficulty';
import {
  applyGrowPickup,
  applyNotePickup,
  collectibleThreshold,
  isHardRewardDowngraded,
} from '../systems/difficulty';
import {
  SCORE,
  blockContent,
  type BlockContent,
  type PowerUpItem,
} from '../systems/levelRules';

const STAR_MS = 8000;
const NOTE_SPEED = 240;
const NOTE_BOUNCE = 240;
const NOTE_LIFETIME_MS = 1800;
const SHOOT_COOLDOWN_MS = 240;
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

const POWER_SPEEDS: Readonly<Record<PowerUpItem, number>> = {
  coffee: 46,
  note: 46,
  star: 72,
  rtt: 46,
};

type CollectibleVisual = {
  kind: 'copy' | 'lecture' | 'usb' | 'star' | 'rtt';
  texture: string;
};

const COLLECTIBLE_VISUALS: Readonly<Record<string, CollectibleVisual>> = {
  o: { kind: 'copy', texture: 'collect-copy' },
  m: { kind: 'lecture', texture: 'collect-lecture' },
  u: { kind: 'usb', texture: 'item-usb' },
  s: { kind: 'star', texture: 'power-star' },
  r: { kind: 'rtt', texture: 'power-rtt' },
};

export interface BlockMeta {
  col: number;
  row: number;
  content: BlockContent | null;
  fragile?: boolean;
}

export interface LevelPickupsRun {
  collected: Set<string>;
  usedBlocks: Set<string>;
  brokenBricks: Set<string>;
  copies: number;
  lectures: number;
  usbKeys: number;
  lives: number;
  bonusLivesGiven: number;
  difficulty: Difficulty;
  loadout: PowerLoadout;
}

export interface LevelPickupsHost {
  scene: Phaser.Scene;
  run(): LevelPickupsRun;
  player(): Player;
  hudShowToast(message: string, ms: number): void;
  addScore(points: number): void;
  defeatEnemy(enemy: Enemy): void;
  syncRunFromPlayer(): void;
  stageId(): string;
  theme(): LevelDefinition['theme'];
  solids(): Phaser.Physics.Arcade.StaticGroup;
  clearCell(col: number, row: number): void;
  worldW(): number;
  worldH(): number;
  bossFightActive(): boolean;
  arenaLeft(): number;
}

export class LevelPickups {
  readonly collectGroup: Phaser.Physics.Arcade.Group;
  readonly powerups: Phaser.Physics.Arcade.Group;
  readonly noteGroup: Phaser.Physics.Arcade.Group;
  private readonly scene: Phaser.Scene;
  private readonly host: LevelPickupsHost;
  private readonly blocks = new Map<string, Phaser.Physics.Arcade.Image>();
  private readonly blockMeta = new Map<string, BlockMeta>();
  private shootCooldownMs = 0;

  constructor(scene: Phaser.Scene, host: LevelPickupsHost) {
    this.scene = scene;
    this.host = host;
    this.collectGroup = scene.physics.add.group({ allowGravity: false, immovable: true });
    this.powerups = scene.physics.add.group({ allowGravity: true });
    this.noteGroup = scene.physics.add.group({ allowGravity: true });
  }

  updateCooldown(dt: number): void {
    this.shootCooldownMs = Math.max(0, this.shootCooldownMs - dt);
  }

  spawnCollectible(char: string, x: number, y: number, key: string, col: number): void {
    const visual = COLLECTIBLE_VISUALS[char] ?? COLLECTIBLE_VISUALS.r;
    const item = this.collectGroup.create(x, y, visual.texture) as Phaser.Physics.Arcade.Image;
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    item.setDepth(5).setData('kind', visual.kind).setData('key', key);
    this.scene.tweens.add({
      targets: item,
      y: item.y - 2,
      duration: 650 + (col % 4) * 60,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  clearBossPowerUps(): void {
    for (const child of [...this.powerups.getChildren()]) {
      const item = child as Phaser.Physics.Arcade.Image;
      if (item.active && item.getData('bossSpawned') === true) {
        this.scene.tweens.killTweensOf(item);
        item.destroy();
      }
    }
  }

  spawnBossPowerUp(kind: PowerUpItem, x: number, y: number): void {
    const player = this.host.player();
    const dir = player.x <= x ? -1 : 1;
    const item = this.powerups.create(x, y, POWER_TEXTURE[kind]) as Phaser.Physics.Arcade.Image;
    item.setOrigin(0.5, 1).setDepth(6).setAlpha(0);
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setSize(item.width, item.height);
    body.reset(item.x, item.y);
    body.setGravityY(1000);
    body.setVelocity(dir * 40, -150);
    item.setData('kind', kind).setData('dir', dir).setData('bossSpawned', true);
    this.scene.tweens.add({ targets: item, alpha: 1, duration: 180 });
  }

  tryShoot(): void {
    if (!this.host.player().canShoot || this.shootCooldownMs > 0) return;
    const live = this.noteGroup.getChildren().filter((child) => child.active).length;
    if (live >= 2) return;
    this.shootCooldownMs = SHOOT_COOLDOWN_MS;
    const dir = this.host.player().facingDirection;
    const body = this.host.player().body;
    const sx = this.host.player().x + dir * 10;
    const sy = body.center.y;
    const note = this.noteGroup.create(sx, sy, 'note-shot') as Phaser.Physics.Arcade.Image;
    const nb = note.body as Phaser.Physics.Arcade.Body;
    nb.setSize(6, 6);
    nb.setGravityY(1100);
    nb.setVelocity(dir * NOTE_SPEED, -80);
    note.setDepth(6).setData('dir', dir).setData('expire', NOTE_LIFETIME_MS);
  }

  updateNotes(dt: number): void {
    for (const child of [...this.noteGroup.getChildren()]) {
      const note = child as Phaser.Physics.Arcade.Image;
      if (!note.active) continue;
      const remain = (note.getData('expire') as number) - dt;
      note.setData('expire', remain);
      if (remain <= 0 || note.y > this.host.worldH() + 40 || note.y < -40) {
        note.destroy();
      }
    }
  }

  handleNoteSolid(note: Phaser.Physics.Arcade.Image): void {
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

  handleNoteHitsEnemy(
    note: Phaser.Physics.Arcade.Image,
    enemy: Enemy,
  ): void {
    if (!note.active || !enemy.active || enemy.dead) return;
    note.destroy();
    this.host.defeatEnemy(enemy);
  }

  updatePowerUps(): void {
    for (const child of this.powerups.getChildren()) {
      const item = child as Phaser.Physics.Arcade.Image;
      if (!item.active) continue;
      const body = item.body as Phaser.Physics.Arcade.Body;
      if (!body.enable) continue;
      const kind = item.getData('kind') as PowerUpItem;
      let dir = item.getData('dir') as number;
      if (body.blocked.left) dir = 1;
      else if (body.blocked.right) dir = -1;
      if (this.host.bossFightActive()) {
        const minX = this.host.arenaLeft() + 12;
        const maxX = this.host.worldW() - 12;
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
      const speed = POWER_SPEEDS[kind];
      body.setVelocityX(dir * speed);
      if (kind === 'star' && body.blocked.down) body.setVelocityY(-255);
      if (item.y > this.host.worldH() + 40) item.destroy();
    }
  }

  collectItem(item: Phaser.Physics.Arcade.Image): void {
    if (!item.active) return;
    const kind = item.getData('kind') as 'copy' | 'lecture' | 'usb' | 'star' | 'rtt';
    const key = item.getData('key') as string;
    this.scene.tweens.killTweensOf(item);
    item.destroy();
    this.host.run().collected.add(key);
    if (kind === 'usb') {
      this.host.run().usbKeys += 1;
      this.host.hudShowToast(fr.levels.messages.usbKeyFound, 1400);
    } else if (kind === 'copy') {
      this.host.run().copies += 1;
      this.host.addScore(SCORE.collectible);
      this.checkCollectibleBonus();
    } else if (kind === 'lecture') {
      this.host.run().lectures += 1;
      this.host.addScore(SCORE.collectible);
      this.checkCollectibleBonus();
    } else if (kind === 'star') {
      this.host.player().grantStar(STAR_MS);
      this.host.addScore(SCORE.bonusPickup);
      this.host.hudShowToast(fr.levels.messages.invincible, 1300);
    } else {
      this.host.run().lives = Math.min(99, this.host.run().lives + 1);
      this.host.addScore(SCORE.bonusPickup);
      this.host.hudShowToast(fr.levels.messages.lifeUp, 1100);
    }
  }

  private checkCollectibleBonus(): void {
    const total = this.host.run().copies + this.host.run().lectures;
    const extra = Math.floor(total / collectibleThreshold(this.host.run().difficulty));
    if (extra > this.host.run().bonusLivesGiven) {
      this.host.run().lives = Math.min(99, this.host.run().lives + (extra - this.host.run().bonusLivesGiven));
      this.host.run().bonusLivesGiven = extra;
      this.host.hudShowToast(fr.levels.messages.bonusLife, 1400);
    }
  }

  collectPowerUp(item: Phaser.Physics.Arcade.Image): void {
    if (!item.active) return;
    const kind = item.getData('kind') as PowerUpItem;
    item.destroy();
    this.host.addScore(SCORE.powerup);
    if (kind === 'coffee' || kind === 'note') {
      const result =
        kind === 'coffee'
          ? applyGrowPickup(this.host.run().difficulty, this.host.player().power, this.host.run().loadout)
          : applyNotePickup(this.host.run().difficulty, this.host.player().power, this.host.run().loadout);
      this.host.run().loadout = result.loadout;
      this.host.player().setPower(result.power);
    } else if (kind === 'star') {
      this.host.player().grantStar(STAR_MS);
      this.host.hudShowToast(fr.levels.messages.invincible, 1300);
    } else {
      this.host.run().lives = Math.min(99, this.host.run().lives + 1);
      this.host.hudShowToast(fr.levels.messages.lifeUp, 1100);
    }
    this.host.syncRunFromPlayer();
  }

  handlePlayerSolid(solid: Phaser.Physics.Arcade.Image): void {
    if (!this.host.player().body.touching.up) return;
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
        if (this.host.player().power === 'normal') {
          this.bumpTween(img);
          this.host.hudShowToast(fr.levels.messages.needGrownForPlatform, 1100);
          return;
        }
        this.breakBrick(key, meta, img);
        return;
      }
      const canBreak = this.host.player().power !== 'normal' || this.host.player().isInvincible;
      if (!canBreak) {
        this.bumpTween(img);
        return;
      }
      this.breakBrick(key, meta, img);
      return;
    }

    if (this.host.run().usedBlocks.has(key)) return;
    this.host.run().usedBlocks.add(key);
    this.blockMeta.delete(key);
    this.blocks.delete(key);
    img.setData('blockKey', null);
    img.setTexture(SHARED_TILES.questionUsed);
    this.bumpTween(img);

    if (
      meta.content === '?' ||
      (this.host.run().difficulty === 'hard' && isHardRewardDowngraded(meta.col, meta.row))
    ) {
      this.spawnBlockCollectible(img);
    } else {
      this.spawnPowerUp(POWER_BY_CONTENT[meta.content], img);
    }
  }

  private bumpTween(img: Phaser.Physics.Arcade.Image): void {
    const baseY = (img.getData('baseY') as number | undefined) ?? img.y;
    img.setData('baseY', baseY);
    this.scene.tweens.killTweensOf(img);
    img.setY(baseY);
    this.scene.tweens.add({
      targets: img,
      y: baseY - 5,
      duration: 70,
      yoyo: true,
    });
  }

  private breakBrick(key: string, meta: BlockMeta, img: Phaser.Physics.Arcade.Image): void {
    const dropX = img.x;
    const dropY = img.y;
    this.host.run().brokenBricks.add(key);
    this.blocks.delete(key);
    this.blockMeta.delete(key);
    this.host.clearCell(meta.col, meta.row);
    this.scene.tweens.killTweensOf(img);
    img.destroy();
    this.host.addScore(SCORE.brickBreak);
    if (meta.fragile) this.spawnUsbKey(dropX, dropY);
  }

  private spawnUsbKey(x: number, y: number): void {
    const key = `${this.host.stageId()}:usb-key`;
    if (this.host.run().collected.has(key)) return;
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
    this.scene.tweens.add({
      targets: item,
      y: item.y - 3,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private spawnBlockCollectible(img: Phaser.Physics.Arcade.Image): void {
    const makeLecture = this.host.run().lectures < this.host.run().copies;
    const tex = makeLecture ? 'collect-lecture' : 'collect-copy';
    if (makeLecture) this.host.run().lectures += 1;
    else this.host.run().copies += 1;
    this.host.addScore(SCORE.blockCollectible);
    const pop = this.scene.add.image(img.x, img.y - 14, tex).setDepth(8);
    this.scene.tweens.add({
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
    const dir = this.host.player().x <= img.x ? 1 : -1;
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
    this.scene.tweens.add({ targets: item, alpha: 1, duration: 160 });
  }

  buildBlock(
    c: number,
    r: number,
    ch: string,
    x: number,
    y: number,
    key: string,
  ): void {
    if (ch === 'B' || ch === 'D') {
      const fragile = ch === 'D';
      if (this.host.run().brokenBricks.has(key)) {
        if (fragile) this.spawnUsbKey(x, y);
        return;
      }
      const img = this.host.solids().create(
        x,
        y,
        levelTileKey(this.host.theme(), 'brick'),
      ) as Phaser.Physics.Arcade.Image;
      img.setData('blockKey', key);
      this.blocks.set(key, img);
      this.blockMeta.set(key, { col: c, row: r, content: null, fragile });
      return;
    }
    const used = this.host.run().usedBlocks.has(key);
    const tex = used ? SHARED_TILES.questionUsed : SHARED_TILES.question;
    const img = this.host.solids().create(x, y, tex) as Phaser.Physics.Arcade.Image;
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

}
