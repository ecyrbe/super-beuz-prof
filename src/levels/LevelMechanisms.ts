import Phaser from 'phaser';
import { TILESET_PALETTES } from '../art/levelTiles';
import type { Player } from '../entities/Player';
import type {
  ElevatorDef,
  LevelDefinition,
  MovingPlatformDef,
  RotatingPlatformDef,
} from './types';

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

function hexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export class LevelMechanisms {
  readonly group: Phaser.Physics.Arcade.Group;
  private readonly scene: Phaser.Scene;
  private readonly theme: LevelDefinition['theme'];
  private clockMs = 0;
  private movingViews: MovingPlatformView[] = [];
  private elevatorViews: ElevatorView[] = [];
  private rotatorViews: RotatorView[] = [];

  constructor(scene: Phaser.Scene, theme: LevelDefinition['theme']) {
    this.scene = scene;
    this.theme = theme;
    this.group = scene.physics.add.group({ allowGravity: false, immovable: true });
  }

  get clock(): number {
    return this.clockMs;
  }

  advance(dtMs: number): void {
    this.clockMs += dtMs;
  }

  ensureTexture(
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ): void {
    if (this.scene.textures.exists(key)) return;
    const g = this.scene.add.graphics();
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  ensurePlatformTexture(width: number, height: number): string {
    const key = `mech-platform-${this.theme}-${width}x${height}`;
    const palette = TILESET_PALETTES[this.theme];
    const edge = hexColor(palette.platformEdge);
    const body = hexColor(palette.platform);
    const top = hexColor(palette.platformTop);
    const rivet = hexColor(palette.rivet);
    this.ensureTexture(key, width, height, (g) => {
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

  build(level: LevelDefinition): void {
    for (const def of level.movingPlatforms ?? []) {
      const key = this.ensurePlatformTexture(def.width, def.height);
      const x = this.pingPong(def.fromX, def.toX, def.speed, def.pauseMs, def.phase, 0);
      const image = this.group.create(x, def.y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.movingViews.push({ def, image, x, y: def.y });
    }
    for (const def of level.elevators ?? []) {
      const key = this.ensurePlatformTexture(def.width, def.height);
      const y = this.pingPong(def.yBottom, def.yTop, def.speed, def.pauseMs, def.phase, 0);
      const image = this.group.create(def.x, y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.elevatorViews.push({ def, image, x: def.x, y });
    }
    for (const def of level.rotatingPlatforms ?? []) {
      const key = this.ensurePlatformTexture(def.length, def.thickness);
      const pos = this.rotatorPosition(def, 0);
      const image = this.group.create(pos.x, pos.y, key) as Phaser.Physics.Arcade.Image;
      image.setOrigin(0, 0).setDepth(5);
      const body = image.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.moves = false;
      body.updateFromGameObject();
      this.rotatorViews.push({ def, image, x: pos.x, y: pos.y });
    }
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

  private isStandingOn(
    player: Player,
    vehicleActive: boolean,
    px: number,
    py: number,
    pw: number,
  ): boolean {
    if (vehicleActive) return false;
    const body = player.body;
    if (!body.enable) return false;
    return Math.abs(body.bottom - py) <= 5 && body.right > px + 1 && body.left < px + pw - 1;
  }

  private shiftPlayerBody(player: Player, dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const body = player.body;
    body.position.x += dx;
    body.position.y += dy;
    body.updateCenter();
    player.x += dx;
    player.y += dy;
    body.prevFrame.x += dx;
    body.prevFrame.y += dy;
  }

  applyPlatformSupport(player: Player, blocked: boolean): void {
    if (blocked) {
      player.setSupported(false);
      return;
    }
    const body = player.body;
    if (!body.enable) {
      player.setSupported(false);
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
        this.shiftPlayerBody(player, 0, -gap);
      }
      body.setVelocityY(0);
      supported = true;
    };
    for (const view of this.movingViews) trySupport(view.x, view.y, view.def.width);
    for (const view of this.elevatorViews) trySupport(view.x, view.y, view.def.width);
    for (const view of this.rotatorViews) trySupport(view.x, view.y, view.def.length);
    player.setSupported(supported);
  }

  update(player: Player, vehicleActive: boolean): void {
    for (const view of this.movingViews) {
      const nextX = this.pingPong(
        view.def.fromX,
        view.def.toX,
        view.def.speed,
        view.def.pauseMs,
        view.def.phase,
        this.clockMs,
      );
      const dx = nextX - view.x;
      if (dx === 0) continue;
      const riding = this.isStandingOn(player, vehicleActive, view.x, view.y, view.def.width);
      view.x = nextX;
      view.image.setX(nextX);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.shiftPlayerBody(player, dx, 0);
    }
    for (const view of this.elevatorViews) {
      const nextY = this.pingPong(
        view.def.yBottom,
        view.def.yTop,
        view.def.speed,
        view.def.pauseMs,
        view.def.phase,
        this.clockMs,
      );
      const dy = nextY - view.y;
      if (dy === 0) continue;
      const riding = this.isStandingOn(player, vehicleActive, view.x, view.y, view.def.width);
      view.y = nextY;
      view.image.setY(nextY);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.shiftPlayerBody(player, 0, dy);
    }
    for (const view of this.rotatorViews) {
      const next = this.rotatorPosition(view.def, this.clockMs);
      const dx = next.x - view.x;
      const dy = next.y - view.y;
      if (dx === 0 && dy === 0) continue;
      const riding = this.isStandingOn(player, vehicleActive, view.x, view.y, view.def.length);
      view.x = next.x;
      view.y = next.y;
      view.image.setPosition(view.x, view.y);
      (view.image.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      if (riding) this.shiftPlayerBody(player, dx, dy);
    }
  }
}
