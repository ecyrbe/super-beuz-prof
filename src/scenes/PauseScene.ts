import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { actionKeyCodes } from '../systems/keyBindings';
import { loadSave } from '../systems/SaveSystem';
import { setupFixedHiDpiCamera } from '../ui/hiDpi';
import { drawPixelPanel } from '../ui/panels';

const PANEL_X = 118;
const PANEL_Y = 64;
const PANEL_W = 148;
const PANEL_H = 88;
const ROW_Y = [99, 115] as const;
const ROW_W = 124;

interface PauseData {
  parentKey?: string;
}

interface PausableParent extends Phaser.Scene {
  resumeFromPause(): void;
  quitFromPause(): void;
}

interface PauseKeys {
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  resume: Phaser.Input.Keyboard.Key[];
}

export class PauseScene extends Phaser.Scene {
  private parentKey: string = SCENE_KEYS.level;
  private keys!: PauseKeys;
  private selected = 0;
  private labels: Phaser.GameObjects.Text[] = [];
  private highlight!: Phaser.GameObjects.Rectangle;
  private controlGuardMs = 0;

  constructor() {
    super(SCENE_KEYS.pause);
  }

  init(data: PauseData = {}): void {
    this.parentKey = data.parentKey ?? SCENE_KEYS.level;
  }

  create(): void {
    this.selected = 0;
    this.labels = [];
    this.controlGuardMs = 180;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.transparent);

    this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.nightOverlay, 0.14)
      .setOrigin(0, 0)
      .setDepth(0);

    const g = this.add.graphics().setDepth(1).setAlpha(0.48);
    drawPixelPanel(g, PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

    this.add
      .text(VIEW_W / 2, 78, fr.pause.title, {
        fontFamily: FONT_SANS,
        fontSize: '11px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.highlight = this.add
      .rectangle(VIEW_W / 2, ROW_Y[0], ROW_W, 16, UI_COLORS.gold)
      .setDepth(2);

    const options = [fr.pause.resume, fr.pause.quit];
    options.forEach((label, index) => {
      const y = ROW_Y[index];
      const text = this.add
        .text(138, y, label, {
          fontFamily: FONT_SANS,
          fontSize: '8px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
        })
        .setOrigin(0, 0.5)
        .setDepth(3);
      this.labels.push(text);

      const zone = this.add
        .zone(VIEW_W / 2, y, ROW_W, 16)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (this.controlGuardMs > 0) return;
        this.select(index);
      });
      zone.on('pointerdown', () => {
        if (this.controlGuardMs > 0) return;
        this.select(index);
        this.activate();
      });
    });

    this.add
      .text(VIEW_W / 2, 132, fr.pause.hint, {
        fontFamily: FONT_SANS,
        fontSize: '5px',
        color: UI_TEXT_COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.add
      .text(VIEW_W / 2, 142, fr.pause.resumeHint, {
        fontFamily: FONT_SANS,
        fontSize: '5px',
        color: UI_TEXT_COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.setupKeys();
    this.select(0);
  }

  update(_time: number, delta: number): void {
    if (this.controlGuardMs > 0) {
      this.controlGuardMs = Math.max(0, this.controlGuardMs - delta);
      return;
    }
    const pressed = justPressedAny;

    if (pressed(this.keys.resume)) {
      this.resumeGame();
      return;
    }
    if (pressed(this.keys.up) || pressed(this.keys.down)) {
      this.select(this.selected === 0 ? 1 : 0);
    } else if (pressed(this.keys.confirm)) {
      this.activate();
    }
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    const bindings = loadSave().settings.keyBindings;
    const pauseKeys = actionKeyCodes('pause', bindings).map((code) => kb.addKey(code));
    this.keys = {
      up: [add('UP'), add('Z'), add('W')],
      down: [add('DOWN'), add('S')],
      confirm: [add('ENTER'), add('SPACE')],
      resume: [add('ESC'), ...pauseKeys],
    };
  }

  private select(index: number): void {
    this.selected = index;
    this.highlight.setY(ROW_Y[index]);
    this.labels.forEach((label, i) => {
      label.setColor(i === index ? UI_TEXT_COLORS.outline : UI_TEXT_COLORS.cream);
    });
  }

  private activate(): void {
    if (this.selected === 0) this.resumeGame();
    else this.quitToMap();
  }

  private resumeGame(): void {
    const parent = this.scene.get(this.parentKey) as PausableParent;
    this.scene.stop();
    parent.resumeFromPause();
  }

  private quitToMap(): void {
    const parent = this.scene.get(this.parentKey) as PausableParent;
    this.scene.stop();
    parent.quitFromPause();
  }
}
