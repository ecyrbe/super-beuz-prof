import { UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import Phaser from 'phaser';
import { BACKDROP_THEMES, type BackdropTheme } from '../art/backdrops';
import { ONEWAY_HEIGHT, TILE_TEXTURES } from '../art/tiles';
import { COLORS, DEBUG_TOGGLE_KEY, TILE, VIEW_H } from '../config/constants';
import { Player, type PlayerInput } from '../entities/Player';
import { fr } from '../i18n/fr';
import { TEST_ROOM } from '../levels/testRoom';
import { actionKeyCodes, type KeyAction } from '../systems/keyBindings';
import { completeStage, loadSave, writeSave } from '../systems/SaveSystem';
import { CAMPAIGN_NODES } from '../worldmap/campaign';
import { CAMERA_SCROLL_X, CAMERA_SCROLL_Y, RENDER_SCALE, UI_OFFSET_X, UI_OFFSET_Y } from '../ui/hiDpi';

interface TestRoomData {
  stageId?: string;
  fromMap?: boolean;
}

interface Keys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
  run: Phaser.Input.Keyboard.Key[];
  reset: Phaser.Input.Keyboard.Key;
  debug: Phaser.Input.Keyboard.Key;
  back: Phaser.Input.Keyboard.Key;
  backdrop: Phaser.Input.Keyboard.Key;
}

const SPAWN_GROUND_ROW = TEST_ROOM.spawnGroundRow;

export class TestRoomScene extends Phaser.Scene {
  private player!: Player;
  private keys!: Keys;
  private debugText!: Phaser.GameObjects.Text;
  private debugGraphic!: Phaser.GameObjects.Graphics;
  private debugVisible = false;
  private spawnPoint = { x: 0, y: 0 };
  private worldHeight = 0;
  private skyLayer!: Phaser.GameObjects.Image;
  private farLayer!: Phaser.GameObjects.Image;
  private backdropThemes: BackdropTheme[] = [];
  private backdropIndex = 0;
  private stageId: string | undefined;
  private fromMap = false;

  constructor() {
    super(SCENE_KEYS.testRoom);
  }

  init(data: TestRoomData = {}): void {
    this.stageId = data.stageId;
    this.fromMap = data.fromMap === true;
  }

  create(): void {
    const rows = TEST_ROOM.rows;
    const cols = rows[0].length;
    const worldW = cols * TILE;
    const worldH = rows.length * TILE;
    this.worldHeight = worldH;

    this.physics.world.setBounds(0, 0, worldW, worldH + 240);

    this.backdropThemes = BACKDROP_THEMES.map((t) => t.id);
    let initialTheme: BackdropTheme = TEST_ROOM.backdrop;
    if (this.fromMap && this.stageId) {
      const stageNode = CAMPAIGN_NODES.find((entry) => entry.id === this.stageId);
      if (
        stageNode &&
        stageNode.backdrop !== 'mariage' &&
        this.backdropThemes.includes(stageNode.backdrop)
      ) {
        initialTheme = stageNode.backdrop;
      }
    }
    this.backdropIndex = Math.max(0, this.backdropThemes.indexOf(initialTheme));
    const theme = this.backdropThemes[this.backdropIndex];
    this.skyLayer = this.add
      .image(UI_OFFSET_X, UI_OFFSET_Y, `bg-${theme}-sky`)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-20);
    this.farLayer = this.add
      .image(UI_OFFSET_X, UI_OFFSET_Y, `bg-${theme}-far`)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-15);

    const solids: Phaser.Physics.Arcade.Image[] = [];
    const oneWays: Phaser.Physics.Arcade.Image[] = [];

    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        const x = c * TILE + TILE / 2;
        if (ch === '#') {
          solids.push(
            this.physics.add.staticImage(x, r * TILE + TILE / 2, TILE_TEXTURES.solid),
          );
        } else if (ch === '=') {
          const img = this.physics.add.staticImage(
            x,
            r * TILE + ONEWAY_HEIGHT / 2,
            TILE_TEXTURES.oneway,
          );
          const body = img.body as Phaser.Physics.Arcade.StaticBody;
          body.checkCollision.down = false;
          body.checkCollision.left = false;
          body.checkCollision.right = false;
          oneWays.push(img);
        }
      }
    }

    this.spawnPoint = {
      x: (TEST_ROOM.spawnCol + 0.5) * TILE,
      y: SPAWN_GROUND_ROW * TILE,
    };
    this.player = new Player(this, this.spawnPoint.x, this.spawnPoint.y);
    this.player.setPower('super', true);
    this.physics.add.collider(this.player, solids);
    this.physics.add.collider(this.player, oneWays);

    this.cameras.main.setZoom(RENDER_SCALE);
    this.cameras.main.setScroll(CAMERA_SCROLL_X, CAMERA_SCROLL_Y);
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, false, 0.14, 0.14);
    this.cameras.main.setDeadzone(60, 80);

    this.createHints();
    this.createDebug();
    this.setupKeys();
  }

  update(_time: number, delta: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.debug)) this.toggleDebug();
    if (Phaser.Input.Keyboard.JustDown(this.keys.backdrop)) this.cycleBackdrop();
    if (Phaser.Input.Keyboard.JustDown(this.keys.reset)) this.respawn();
    if (Phaser.Input.Keyboard.JustDown(this.keys.back)) {
      if (this.fromMap && this.stageId) {
        const save = completeStage(loadSave(), this.stageId);
        writeSave(save);
        this.scene.start(SCENE_KEYS.worldMap, { focusStageId: this.stageId });
        return;
      }
      if (window.location.hash === '#test') {
        window.history.replaceState(null, '', window.location.pathname);
      }
      this.scene.start(SCENE_KEYS.title);
      return;
    }

    const input: PlayerInput = {
      left: this.keys.left.some((k) => k.isDown),
      right: this.keys.right.some((k) => k.isDown),
      jump: this.keys.jump.some((k) => k.isDown),
      down: false,
      run: this.keys.run.some((k) => k.isDown),
    };
    this.player.updateMovement(Math.min(delta, 50), input);

    if (this.player.y > this.worldHeight + 70) this.respawn();
    if (this.debugVisible) this.updateDebugText();
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    const bindings = loadSave().settings.keyBindings;
    const keysFor = (action: KeyAction): Phaser.Input.Keyboard.Key[] =>
      actionKeyCodes(action, bindings).map((code) => kb.addKey(code));
    this.keys = {
      left: keysFor('left'),
      right: keysFor('right'),
      jump: keysFor('jump'),
      run: keysFor('run'),
      reset: add('R'),
      debug: add(DEBUG_TOGGLE_KEY),
      back: add('ESC'),
      backdrop: add('B'),
    };
  }

  private cycleBackdrop(): void {
    this.backdropIndex = (this.backdropIndex + 1) % this.backdropThemes.length;
    const theme = this.backdropThemes[this.backdropIndex];
    this.skyLayer.setTexture(`bg-${theme}-sky`);
    this.farLayer.setTexture(`bg-${theme}-far`);
  }

  private createHints(): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Verdana, sans-serif',
      fontSize: '9px',
      color: COLORS.text,
      backgroundColor: UI_TEXT_COLORS.inkCC,
      padding: { x: 4, y: 3 },
    };
    const lines: string[] = [];
    if (this.fromMap && this.stageId) {
      const node = CAMPAIGN_NODES.find((entry) => entry.id === this.stageId);
      if (node) {
        const text = fr.worldmap.nodes[node.id as keyof typeof fr.worldmap.nodes];
        const badge =
          node.kind === 'boss' ? `${fr.worldmap.bossBadge} — ` : `${fr.worldmap.stageBadge} ${node.stageNumber} — `;
        lines.push(`${badge}${text.title}`);
      }
    }
    lines.push(
      fr.controls.move,
      fr.controls.jump,
      `${fr.controls.run}   ·   ${fr.controls.reset}`,
      `${fr.controls.backdrop}   ·   ${fr.controls.debug}   ·   ${
        this.fromMap ? fr.controls.backToMap : fr.controls.back
      }`,
    );
    this.add
      .text(6, 6, lines.join('\n'), { ...style, lineSpacing: 3 })
      .setScrollFactor(0)
      .setDepth(100);
  }

  private createDebug(): void {
    this.debugText = this.add
      .text(6 + UI_OFFSET_X, VIEW_H - 6 + UI_OFFSET_Y, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: COLORS.debug,
        backgroundColor: UI_TEXT_COLORS.inkEE,
        padding: { x: 4, y: 3 },
        lineSpacing: 2,
      })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(100);
    this.debugText.setVisible(false);

    this.debugGraphic = this.physics.world.createDebugGraphic();
    this.debugGraphic.setDepth(50);
    this.debugGraphic.setVisible(false);
  }

  private toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    this.physics.world.drawDebug = this.debugVisible;
    this.debugText.setVisible(this.debugVisible);
    this.debugGraphic.setVisible(this.debugVisible);
    if (this.debugVisible) {
      this.debugGraphic.clear();
      this.updateDebugText();
    }
  }

  private updateDebugText(): void {
    const p = this.player;
    const b = p.body;
    const lines = [
      `${fr.debug.title} — ${fr.debug.fps}: ${Math.round(this.game.loop.actualFps)}`,
      `${fr.debug.pos}: ${Math.round(p.x)}, ${Math.round(p.y)}`,
      `${fr.debug.vel}: ${Math.round(b.velocity.x)}, ${Math.round(b.velocity.y)}`,
      `${fr.debug.grounded}: ${b.blocked.down ? fr.debug.yes : fr.debug.no}`,
      `${fr.debug.coyote}: ${Math.round(p.coyoteRemainingMs)} ms   ${fr.debug.buffer}: ${Math.round(p.jumpBufferRemainingMs)} ms`,
      `${fr.debug.anim}: ${p.currentAnimKey}`,
    ];
    this.debugText.setText(lines);
  }

  private respawn(): void {
    this.player.resetAt(this.spawnPoint.x, this.spawnPoint.y);
  }
}
