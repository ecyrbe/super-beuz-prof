import { UI_COLORS } from '../ui/theme';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { fr } from '../i18n/fr';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type {
  HighwaySectionDef,
  LevelDefinition,
  TrafficVehicleDef,
} from '../levels/types';

interface TrafficRuntime {
  def: TrafficVehicleDef;
  sprite: Phaser.Physics.Arcade.Image;
  hp: number;
  alive: boolean;
}

interface RocketRuntime {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  speed: number;
}

export interface LevelVehicleHost {
  scene: Phaser.Scene;
  player(): Player;
  enemies(): readonly Enemy[];
  trafficGroup(): Phaser.Physics.Arcade.StaticGroup;
  hudSetPrompt(text: string | null): void;
  leftDown(): boolean;
  rightDown(): boolean;
  runDown(): boolean;
  interactPressed(): boolean;
  shootPressed(): boolean;
  isDying(): boolean;
  clock(): number;
  worldW(): number;
  characterId(): string;
  addScore(points: number): void;
  defeatEnemy(enemy: Enemy): void;
  ensureTexture(
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ): void;
}

export class LevelVehicle {
  section: HighwaySectionDef | null = null;
  active = false;
  transition: 'enter' | 'exit' | null = null;
  blocker: Phaser.Physics.Arcade.Image | null = null;
  private vehicleX = 0;
  private vehicleSpeed = 0;
  private vehicleCooldownMs = 0;
  private vehicleTraffic: TrafficRuntime[] = [];
  private vehicleRockets: RocketRuntime[] = [];
  private vehicleCar: Phaser.GameObjects.Image | null = null;
  private vehicleDriver: Phaser.GameObjects.Sprite | null = null;
  private vehicleFacing: 1 | -1 = 1;
  private vehicleTurning = false;
  private vehicleBoosting = false;
  private vehicleDustMs = 0;
  private vehicleStreakMs = 0;
  private readonly scene: Phaser.Scene;
  private readonly host: LevelVehicleHost;

  constructor(scene: Phaser.Scene, host: LevelVehicleHost) {
    this.scene = scene;
    this.host = host;
  }

  private ensureHighwayTextures(): void {
    this.host.ensureTexture('mech-rocket', 14, 6, (g) => {
      g.fillStyle(UI_COLORS.deepPurple, 1);
      g.fillRoundedRect(2, 0, 12, 6, 2);
      g.fillStyle(UI_COLORS.cream, 1);
      g.fillRoundedRect(3, 1, 9, 4, 2);
      g.fillStyle(UI_COLORS.crimson, 1);
      g.fillRect(4, 1, 3, 4);
      g.fillStyle(UI_COLORS.gold, 1);
      g.fillTriangle(0, 1, 4, 3, 0, 5);
    });
  }

  build(level: LevelDefinition, isSub: boolean): void {
    if (isSub) return;
    const section = level.highway;
    if (!section) return;
    this.ensureHighwayTextures();
    this.section = section;
    this.vehicleX = section.carX;
    this.vehicleSpeed = 0;
    this.vehicleCooldownMs = 0;
    this.transition = null;
    this.vehicleFacing = 1;
    this.vehicleTurning = false;
    const carTextures = ['traffic-car', 'traffic-car-blue', 'traffic-car-violet'];
    const vanTextures = ['traffic-van', 'traffic-van-gold', 'traffic-van-pink'];
    let carColor = 0;
    let vanColor = 0;
    this.vehicleTraffic = section.traffic.map((def) => {
      const textures = def.kind === 'van' ? vanTextures : carTextures;
      const color = def.kind === 'van' ? vanColor++ : carColor++;
      const sprite = this.host.trafficGroup().create(
        def.x,
        def.y,
        textures[color % textures.length],
      ) as Phaser.Physics.Arcade.Image;
      sprite.setOrigin(0.5, 1).setDepth(4);
      sprite.refreshBody();
      return { def, sprite, hp: def.hp, alive: true };
    });
    this.vehicleCar = this.scene.add
      .image(section.carX, section.roadY, 'car-beuz')
      .setOrigin(0.5, 1)
      .setDepth(6);
    const def = CHARACTERS.find((character) => character.id === this.host.characterId()) ?? CHARACTERS[0];
    const driverScale = Math.min(22 / def.size[1], 18 / def.size[0]);
    this.vehicleDriver = this.scene.add
      .sprite(section.carX - 4, section.roadY - 5, `${def.id}-idle-0`)
      .setOrigin(0.5, 1)
      .setScale(driverScale)
      .setDepth(5.95)
      .setVisible(false);
    if (this.scene.anims.exists(`${def.id}-idle`)) this.vehicleDriver.play(`${def.id}-idle`);
    this.blocker = this.scene.physics.add
      .staticImage(section.carX, section.roadY - 14, 'car-beuz')
      .setVisible(false);
  }

  private syncVehicleBlocker(enabled: boolean): void {
    const blocker = this.blocker;
    const section = this.section;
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
    const flash = this.scene.add.circle(x, cy, big ? 10 : 7, UI_COLORS.cream, 0.95).setDepth(depth);
    this.scene.tweens.add({
      targets: flash,
      scale: big ? 3 : 2,
      alpha: 0,
      duration: big ? 220 : 160,
      ease: 'Quad.out',
      onComplete: () => flash.destroy(),
    });
    const ring = this.scene.add
      .circle(x, cy, big ? 9 : 6, UI_COLORS.gold, 0)
      .setStrokeStyle(big ? 2.5 : 1.5, UI_COLORS.gold, 0.9)
      .setDepth(depth);
    this.scene.tweens.add({
      targets: ring,
      scale: big ? 4.2 : 2.6,
      alpha: 0,
      duration: big ? 340 : 230,
      ease: 'Cubic.out',
      onComplete: () => ring.destroy(),
    });
    const colors = [UI_COLORS.gold, UI_COLORS.orangeBright, UI_COLORS.danger, UI_COLORS.cream];
    const count = big ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (i % 2 ? 0.3 : 0);
      const dist = (big ? 22 : 14) * (0.55 + ((i * 7) % 5) / 5);
      const puff = this.scene.add
        .circle(x, cy, big ? 5 + (i % 3) : 3 + (i % 2), colors[i % colors.length], 0.95)
        .setDepth(depth);
      this.scene.tweens.add({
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
      const smoke = this.scene.add
        .image(x + (i % 2 ? 8 : -8), cy - 4, 'fx-dust')
        .setOrigin(0.5, 1)
        .setDepth(depth)
        .setTint(i % 2 ? UI_COLORS.purpleDark : UI_COLORS.smoke)
        .setScale(big ? 1.8 : 1.2)
        .setAlpha(0.85);
      this.scene.tweens.add({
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
        const piece = this.scene.add
          .rectangle(x, cy, 3 + (i % 3), 2 + (i % 2), i % 2 ? UI_COLORS.deepPurple : UI_COLORS.crimson)
          .setDepth(depth);
        this.scene.tweens.add({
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
      this.scene.cameras.main.shake(160, 0.006);
    }
  }

  runOverEnemies(): void {
    const section = this.section;
    if (!section || !this.active) return;
    for (const enemy of [...this.host.enemies()]) {
      if (!enemy.active || enemy.dead) continue;
      if (
        Math.abs(enemy.x - this.vehicleX) <= 30 &&
        enemy.y >= section.roadY - 30 &&
        enemy.y <= section.roadY + 12
      ) {
        this.host.defeatEnemy(enemy);
      }
    }
  }

  updateInteraction(): boolean {
    if (
      !this.section ||
      this.active ||
      this.transition ||
      this.host.isDying()
    ) {
      return false;
    }
    const section = this.section;
    const dx = Math.abs(this.host.player().x - this.vehicleX);
    const dy = Math.abs(this.host.player().y - section.roadY);
    if (dx > 54 || dy > 20) return false;
    this.host.hudSetPrompt(fr.levels.prompts.enterCar);
    if (this.host.interactPressed()) {
      this.enterVehicle();
      return true;
    }
    return true;
  }

  private chooseExitSide(carX: number): number {
    const minX = 16;
    const maxX = this.host.worldW() - 16;
    const candidates = this.host.leftDown()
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
    const section = this.section;
    if (!section || this.active || this.transition) return;
    const player = this.host.player();
    player.setSupported(false);
    player.body.setVelocity(0, 0);
    player.body.enable = false;
    this.syncVehicleBlocker(false);
    this.transition = 'enter';
    this.host.hudSetPrompt(null);
    player.play(`${player.character}-jump`, true);
    const startX = player.x;
    const startY = player.y;
    const seatX = this.vehicleX - 4 * this.vehicleFacing;
    const seatY = section.roadY - 5;
    const state = { t: 0 };
    this.scene.tweens.add({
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
        if (this.vehicleDriver && this.scene.anims.exists(`${player.character}-idle`)) {
          this.vehicleDriver.play(`${player.character}-idle`, true);
        }
        this.active = true;
        this.transition = null;
        this.vehicleSpeed = 0;
        this.vehicleBoosting = false;
        this.vehicleDustMs = 0;
        this.vehicleStreakMs = 0;
        this.vehicleCooldownMs = 0;
        if (this.vehicleCar) {
          this.scene.cameras.main.startFollow(this.vehicleCar, false, 0.14, 0.14);
          this.scene.cameras.main.setDeadzone(60, 80);
        }
      },
    });
  }

  private exitVehicle(): void {
    const section = this.section;
    if (!section) return;
    this.active = false;
    this.transition = 'exit';
    this.vehicleSpeed = 0;
    this.vehicleBoosting = false;
    this.vehicleCar?.setRotation(0);
    this.host.hudSetPrompt(null);
    this.vehicleDriver?.setVisible(false).stop();
    for (const rocket of this.vehicleRockets) rocket.image.destroy();
    this.vehicleRockets = [];
    const carX = this.vehicleX;
    const exitX = this.chooseExitSide(carX);
    const seatX = carX - 4 * this.vehicleFacing;
    const seatY = section.roadY - 5;
    const player = this.host.player();
    player.setSupported(false);
    player.setAngle(0);
    player.setPosition(seatX, seatY);
    player.setVisible(true);
    player.play(`${player.character}-jump`, true);
    this.scene.cameras.main.startFollow(player, false, 0.14, 0.14);
    this.scene.cameras.main.setDeadzone(60, 80);
    const state = { t: 0 };
    this.scene.tweens.add({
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
        this.transition = null;
      },
    });
  }

  private syncVehicleVisual(yOffset = 0): void {
    const section = this.section;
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
    const section = this.section;
    if (!section) return;
    for (const dir of [-1, 1]) {
      const puff = this.scene.add
        .image(carX + dir * 14, section.roadY - 2, 'fx-dust')
        .setOrigin(0.5, 1)
        .setDepth(5)
        .setAlpha(0.7)
        .setScale(1.1);
      this.scene.tweens.add({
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
    const section = this.section;
    const car = this.vehicleCar;
    if (!section || !car) return;
    const visual = this.vehicleBoosting && boosting && Math.abs(this.vehicleSpeed) > 60;
    if (!visual) {
      this.vehicleDustMs = 0;
      this.vehicleStreakMs = 0;
      return;
    }
    const dir = this.vehicleFacing;
    const t = this.host.clock();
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
    const section = this.section;
    if (!section) return;
    for (let i = 0; i < count; i++) {
      const puff = this.scene.add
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
      this.scene.tweens.add({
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
    const section = this.section;
    if (!section) return;
    const streak = this.scene.add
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
    this.scene.tweens.add({
      targets: streak,
      x: streak.x - dir * (20 + Math.random() * 12),
      alpha: 0,
      duration: 200 + Math.random() * 80,
      ease: 'Quad.out',
      onComplete: () => streak.destroy(),
    });
  }

  private beginTurn(newFacing: 1 | -1): void {
    const section = this.section;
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
    this.scene.tweens.add({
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
        if (this.active) this.vehicleDriver?.setVisible(true);
        this.spawnTurnDust(this.vehicleX);
      },
    });
  }

  private fireVehicleRocket(): void {
    const section = this.section;
    if (!section) return;
    const dir = this.vehicleFacing;
    this.vehicleCooldownMs = 360;
    const rx = this.vehicleX + dir * 28;
    const image = this.scene.add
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
            this.host.addScore(200);
            const sprite = traffic.sprite;
            this.scene.tweens.add({
              targets: sprite,
              y: sprite.y - 10,
              alpha: 0,
              angle: 18,
              duration: 260,
              onComplete: () => sprite.destroy(),
            });
          } else {
            traffic.sprite.setTint(UI_COLORS.gold);
            this.scene.time.delayedCall(90, () => {
              if (traffic.sprite.active) traffic.sprite.clearTint();
            });
          }
          break;
        }
      }
      if (!hit) {
        for (const enemy of this.host.enemies()) {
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
            this.host.defeatEnemy(enemy);
            break;
          }
        }
      }
      if (!hit && (rocket.x > this.host.worldW() + 40 || rocket.x < -40)) {
        rocket.image.destroy();
        this.vehicleRockets.splice(i, 1);
      }
    }
  }

  update(dt: number): void {
    const section = this.section;
    if (!section) return;
    const dtS = dt / 1000;
    this.host.hudSetPrompt(fr.levels.prompts.driveCar);
    this.vehicleCooldownMs = Math.max(0, this.vehicleCooldownMs - dt);
    this.updateVehicleRockets(dtS);
    if (this.vehicleTurning) {
      this.vehicleBoosting = false;
      return;
    }
    if (this.host.interactPressed()) {
      this.exitVehicle();
      return;
    }
    const left = this.host.leftDown();
    const right = this.host.rightDown();
    const desiredDir: 1 | -1 | 0 = right ? 1 : left ? -1 : 0;
    const needsTurn = desiredDir !== 0 && desiredDir !== this.vehicleFacing;
    const boosting =
      this.host.runDown() && desiredDir !== 0 && !needsTurn;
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
    if (this.host.shootPressed() && this.vehicleCooldownMs <= 0) {
      this.fireVehicleRocket();
    }
  }

}
