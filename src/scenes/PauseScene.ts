import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { actionKeyCodes } from '../systems/keyBindings';
import { loadSave, type SaveData } from '../systems/SaveSystem';
import { setupFixedHiDpiCamera } from '../ui/hiDpi';
import { OptionPanel } from '../ui/OptionPanel';
import { TitleOptionsView } from '../ui/TitleOptionsView';

type PauseAction = 'resume' | 'options' | 'quit';

const PAUSE_ITEMS: ReadonlyArray<{ id: PauseAction; label: string }> = [
  { id: 'resume', label: fr.pause.resume },
  { id: 'options', label: fr.options.title },
  { id: 'quit', label: fr.pause.quit },
];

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
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  resume: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

export class PauseScene extends Phaser.Scene {
  private parentKey: string = SCENE_KEYS.level;
  private keys!: PauseKeys;
  private selected = 0;
  private panel!: OptionPanel<PauseAction>;
  private menuContainer!: Phaser.GameObjects.Container;
  private optionsView: TitleOptionsView | null = null;
  private optionsContainer: Phaser.GameObjects.Container | null = null;
  private optionsPanelMode: 'options' | 'controls' = 'options';
  private save!: SaveData;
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
    this.save = loadSave();
    this.optionsView = null;
    this.optionsContainer = null;
    this.optionsPanelMode = 'options';

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.transparent);

    this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.nightOverlay, 0.72)
      .setOrigin(0, 0)
      .setDepth(0);
    this.menuContainer = this.add.container(0, 0).setDepth(1);
    this.panel = new OptionPanel<PauseAction>(this, this.menuContainer, {
      title: fr.pause.title,
      items: PAUSE_ITEMS,
      hint: fr.pause.hint,
      help: fr.pause.resumeHint,
      centered: true,
      titleY: 68,
      rowFirstY: 100,
      onHover: (index) => {
        if (this.controlGuardMs > 0 || this.optionsView) return;
        this.select(index);
      },
      onClick: (index) => {
        if (this.controlGuardMs > 0 || this.optionsView) return;
        this.select(index);
        this.activate();
      },
    });

    this.setupKeys();
    this.select(0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.disposeOptionsOverlay());
  }

  update(_time: number, delta: number): void {
    if (this.controlGuardMs > 0) {
      this.controlGuardMs = Math.max(0, this.controlGuardMs - delta);
      return;
    }
    const pressed = justPressedAny;

    if (this.optionsView) {
      this.updateOptions(pressed);
      return;
    }

    if (pressed(this.keys.resume)) {
      this.resumeGame();
      return;
    }
    const count = PAUSE_ITEMS.length;
    if (pressed(this.keys.up)) {
      this.select((this.selected - 1 + count) % count);
    } else if (pressed(this.keys.down)) {
      this.select((this.selected + 1) % count);
    } else if (pressed(this.keys.confirm)) {
      this.activate();
    }
  }

  private updateOptions(
    pressed: (keys: readonly Phaser.Input.Keyboard.Key[]) => boolean,
  ): void {
    const view = this.optionsView;
    if (!view || view.isCapturing) return;

    if (this.optionsPanelMode === 'options') {
      const count = view.optionCount;
      if (pressed(this.keys.up)) {
        view.selectOption((view.optionsIndex - 1 + count) % count);
      } else if (pressed(this.keys.down)) {
        view.selectOption((view.optionsIndex + 1) % count);
      } else if (pressed(this.keys.left)) {
        view.applyOptionAction(view.optionsIndex, 'left');
      } else if (pressed(this.keys.right)) {
        view.applyOptionAction(view.optionsIndex, 'right');
      } else if (pressed(this.keys.confirm)) {
        view.applyOptionAction(view.optionsIndex, 'confirm');
      } else if (pressed(this.keys.back)) {
        this.closeOptionsOverlay();
      }
      return;
    }

    const count = view.controlCount;
    if (pressed(this.keys.up)) {
      view.selectControlRow((view.controlsIndex - 1 + count) % count);
    } else if (pressed(this.keys.down)) {
      view.selectControlRow((view.controlsIndex + 1) % count);
    } else if (pressed(this.keys.confirm)) {
      view.applyControlAction(view.controlsIndex, 'confirm');
    } else if (pressed(this.keys.back)) {
      this.openOptionsOverlay();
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
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      confirm: [add('ENTER'), add('SPACE')],
      resume: [add('ESC'), ...pauseKeys],
      back: [add('ESC'), add('BACKSPACE')],
    };
  }

  private select(index: number): void {
    this.selected = index;
    this.panel.select(index);
  }

  private activate(): void {
    const action = PAUSE_ITEMS[this.selected]?.id;
    if (action === 'resume') this.resumeGame();
    else if (action === 'options') this.openOptionsOverlay();
    else if (action === 'quit') this.quitToMap();
  }

  private ensureOptionsView(): TitleOptionsView {
    if (!this.optionsView) {
      this.optionsView = new TitleOptionsView(this, {
        save: () => this.save,
        setSave: (save) => {
          this.save = save;
        },
        panelMode: () => this.optionsPanelMode,
        onOpenControls: () => this.openControlsOverlay(),
        onShowOptions: () => this.openOptionsOverlay(),
        onClose: () => this.closeOptionsOverlay(),
      });
    }
    return this.optionsView;
  }

  private resetOptionsOverlay(): void {
    this.optionsView?.reset();
    this.optionsContainer?.destroy(true);
    this.optionsContainer = null;
  }

  private disposeOptionsOverlay(): void {
    this.optionsView?.dispose();
    this.optionsView = null;
    this.optionsContainer?.destroy(true);
    this.optionsContainer = null;
  }

  private openOptionsOverlay(): void {
    const view = this.ensureOptionsView();
    this.resetOptionsOverlay();
    this.menuContainer.setVisible(false);
    this.optionsPanelMode = 'options';
    this.optionsContainer = this.add.container(0, 0).setDepth(2);
    view.buildOptions(this.optionsContainer);
  }

  private openControlsOverlay(): void {
    const view = this.ensureOptionsView();
    this.resetOptionsOverlay();
    this.menuContainer.setVisible(false);
    this.optionsPanelMode = 'controls';
    this.optionsContainer = this.add.container(0, 0).setDepth(2);
    view.buildControls(this.optionsContainer);
  }

  private closeOptionsOverlay(): void {
    this.disposeOptionsOverlay();
    this.menuContainer.setVisible(true);
    this.select(this.selected);
    this.controlGuardMs = 100;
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
