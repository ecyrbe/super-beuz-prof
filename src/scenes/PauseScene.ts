import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { actionKeyCodes } from '../systems/keyBindings';
import { loadSave } from '../systems/SaveSystem';
import { setupFixedHiDpiCamera } from '../ui/hiDpi';
import { OptionPanel } from '../ui/OptionPanel';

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
  private panel!: OptionPanel<'resume' | 'quit'>;
  private controlGuardMs = 0;

  constructor() {
    super(SCENE_KEYS.pause);
  }

  init(data: PauseData = {}): void {
    this.parentKey = data.parentKey ?? SCENE_KEYS.level;
  }

  create(): void {
    this.selected = 0;
    this.controlGuardMs = 180;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.transparent);

    this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.nightOverlay, 0.72)
      .setOrigin(0, 0)
      .setDepth(0);
    const overlay = this.add.container(0, 0).setDepth(1);
    this.panel = new OptionPanel<'resume' | 'quit'>(this, overlay, {
      title: fr.pause.title,
      items: [
        { id: 'resume', label: fr.pause.resume },
        { id: 'quit', label: fr.pause.quit },
      ],
      hint: fr.pause.hint,
      help: fr.pause.resumeHint,
      centered: true,
      titleY: 72,
      rowFirstY: 106,
      onHover: (index) => {
        if (this.controlGuardMs > 0) return;
        this.select(index);
      },
      onClick: (index) => {
        if (this.controlGuardMs > 0) return;
        this.select(index);
        this.activate();
      },
    });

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
    this.panel.select(index);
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
