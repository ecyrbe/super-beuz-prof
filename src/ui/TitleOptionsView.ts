import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import { FONT_SANS } from './theme';
import Phaser from 'phaser';
import { RENDER_W, VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { DIFFICULTIES, type Difficulty } from '../systems/difficulty';
import {
  KEY_ACTIONS,
  bindingDisplayLabel,
  findKeyConflict,
  labelForKeyboardEvent,
  type KeyAction,
} from '../systems/keyBindings';
import {
  adjustVolume,
  updateSettings,
  writeSave,
  VOLUME_STEP,
  type SaveData,
} from '../systems/SaveSystem';
import { addArcadeText } from './titleViewHelpers';

const OPTIONS_W = 324;
const OPTIONS_H = 188;
const OPTIONS_X = (VIEW_W - OPTIONS_W) / 2;
const OPTIONS_Y = 12;
const OPTIONS_ROW_FIRST = 51;
const OPTIONS_ROW_STEP = 18;
const CONTROLS_W = 336;
const CONTROLS_X = (VIEW_W - CONTROLS_W) / 2;
const CONTROLS_ROW_FIRST = 44;
const CONTROLS_ROW_STEP = 14;

export type OptionId = 'difficulty' | 'fullscreen' | 'screenShake' | 'volume' | 'controls' | 'back';

const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  easy: fr.options.difficultyEasy,
  standard: fr.options.difficultyStandard,
  hard: fr.options.difficultyHard,
};

const DIFFICULTY_HELP: Readonly<Record<Difficulty, string>> = {
  easy: fr.options.difficultyEasyHelp,
  standard: fr.options.difficultyStandardHelp,
  hard: fr.options.difficultyHardHelp,
};

const OPTION_VALUE_FORMATTERS: Readonly<
  Partial<Record<OptionId, (context: { scene: Phaser.Scene; save: SaveData }) => string>>
> = {
  fullscreen: ({ scene }) => (scene.scale.isFullscreen ? fr.options.on : fr.options.off),
  screenShake: ({ save }) => (save.settings.screenShake ? fr.options.on : fr.options.off),
  volume: ({ save }) => `${save.settings.volume} %`,
  difficulty: ({ save }) => DIFFICULTY_LABELS[save.settings.difficulty],
};

const OPTION_HELP: Readonly<
  Partial<Record<OptionId, (difficulty: Difficulty) => string>>
> = {
  difficulty: (difficulty) => DIFFICULTY_HELP[difficulty],
  controls: () => fr.options.controlsHelp,
};
export type OptionAction = 'left' | 'right' | 'confirm';

interface OptionRowView {
  id: OptionId;
  baseLabel: string;
  label: Phaser.GameObjects.Text;
  indicator: Phaser.GameObjects.Text;
  leftArrow?: Phaser.GameObjects.Text;
  rightArrow?: Phaser.GameObjects.Text;
  value?: Phaser.GameObjects.Text;
  y: number;
}

interface ControlRowView {
  id: KeyAction | 'reset' | 'back';
  baseLabel: string;
  label: Phaser.GameObjects.Text;
  indicator: Phaser.GameObjects.Text;
  value?: Phaser.GameObjects.Text;
  y: number;
}

export interface TitleOptionsHost {
  save(): SaveData;
  setSave(save: SaveData): void;
  panelMode(): string;
  onOpenControls(): void;
  onShowOptions(): void;
  onClose(): void;
}

export class TitleOptionsView {
  optionsIndex = 0;
  controlsIndex = 0;
  private optionRows: OptionRowView[] = [];
  private optionHelp: Phaser.GameObjects.Text | null = null;
  private controlRows: ControlRowView[] = [];
  private capturingAction: KeyAction | null = null;
  private keyCaptureListener: ((event: KeyboardEvent) => void) | null = null;
  private controlStatus: Phaser.GameObjects.Text | null = null;
  private readonly scene: Phaser.Scene;
  private readonly host: TitleOptionsHost;
  private readonly optionActions: Readonly<Record<OptionId, (action: OptionAction) => void>> = {
    fullscreen: () => this.toggleFullscreen(),
    screenShake: () => {
      this.host.setSave(
        updateSettings(this.host.save(), {
          screenShake: !this.host.save().settings.screenShake,
        }),
      );
      writeSave(this.host.save());
      this.refreshOptionValues();
    },
    volume: (action) => {
      this.host.setSave(
        adjustVolume(this.host.save(), action === 'left' ? -VOLUME_STEP : VOLUME_STEP),
      );
      writeSave(this.host.save());
      this.refreshOptionValues();
    },
    controls: (action) => {
      if (action === 'confirm' || action === 'left' || action === 'right') {
        this.host.onOpenControls();
      }
    },
    difficulty: (action) => {
      if (action === 'confirm') return;
      const indexNow = DIFFICULTIES.indexOf(this.host.save().settings.difficulty);
      const delta = action === 'left' ? -1 : 1;
      const next = DIFFICULTIES[(indexNow + delta + DIFFICULTIES.length) % DIFFICULTIES.length];
      this.host.setSave(updateSettings(this.host.save(), { difficulty: next }));
      writeSave(this.host.save());
      this.refreshOptionValues();
      this.selectOption(this.optionsIndex);
    },
    back: (action) => {
      if (action === 'confirm') this.host.onClose();
    },
  };
  private readonly controlActions: Readonly<Record<ControlRowView['id'], () => void>> = {
    back: () => this.host.onShowOptions(),
    reset: () => {
      this.host.setSave(updateSettings(this.host.save(), { keyBindings: {} }));
      writeSave(this.host.save());
      this.refreshControlRows();
      this.setControlStatus(fr.options.keyBindingsResetDone, UI_TEXT_COLORS.sky);
    },
    left: () => this.beginKeyCapture('left'),
    right: () => this.beginKeyCapture('right'),
    jump: () => this.beginKeyCapture('jump'),
    down: () => this.beginKeyCapture('down'),
    run: () => this.beginKeyCapture('run'),
    shoot: () => this.beginKeyCapture('shoot'),
    interact: () => this.beginKeyCapture('interact'),
    pause: () => this.beginKeyCapture('pause'),
  };

  constructor(scene: Phaser.Scene, host: TitleOptionsHost) {
    this.scene = scene;
    this.host = host;
  }

  get optionCount(): number {
    return this.optionRows.length;
  }

  get controlCount(): number {
    return this.controlRows.length;
  }

  get isCapturing(): boolean {
    return this.capturingAction !== null;
  }

  reset(): void {
    this.stopKeyCapture();
    this.optionRows = [];
    this.optionHelp = null;
    this.controlRows = [];
    this.controlsIndex = 0;
    this.controlStatus = null;
  }

  dispose(): void {
    this.reset();
  }

  buildOptions(overlay: Phaser.GameObjects.Container): void {
    this.optionsIndex = 0;
    this.optionRows = [];
    const x = OPTIONS_X;
    const y = OPTIONS_Y;
    const w = OPTIONS_W;
    const h = OPTIONS_H;

    const arcade = (
      text: string,
      tx: number,
      ty: number,
      size: number,
      color: string,
      originX = 0.5,
    ): Phaser.GameObjects.Text =>
      addArcadeText(this.scene, overlay, text, tx, ty, size, color, { originX });

    arcade(fr.options.title, VIEW_W / 2, y + 14, 15, UI_TEXT_COLORS.gold);

    const defs: ReadonlyArray<{ id: OptionId; label: string }> = [
      { id: 'difficulty', label: fr.options.difficulty },
      { id: 'fullscreen', label: fr.options.fullscreen },
      { id: 'screenShake', label: fr.options.screenShake },
      { id: 'volume', label: fr.options.volume },
      { id: 'controls', label: fr.options.controls },
      { id: 'back', label: fr.options.back },
    ];
    defs.forEach((def, index) => {
      const rowY = OPTIONS_ROW_FIRST + index * OPTIONS_ROW_STEP;
      const indicator = arcade('>', x + 11, rowY, 10, UI_TEXT_COLORS.gold, 0).setVisible(false);
      const label = arcade(def.label, x + 22, rowY, 10, UI_TEXT_COLORS.cream, 0);
      const view: OptionRowView = {
        id: def.id,
        baseLabel: def.label,
        label,
        indicator,
        y: rowY,
      };
      if (def.id === 'controls') {
        view.value = arcade(fr.options.controlsOpen, x + w - 16, rowY, 9, UI_TEXT_COLORS.info, 1);
      } else if (def.id !== 'back') {
        const leftArrow = arcade('<', x + w - 110, rowY, 10, UI_TEXT_COLORS.cream);
        const value = arcade('', x + w - 60, rowY, 9, UI_TEXT_COLORS.cream);
        const rightArrow = arcade('>', x + w - 16, rowY, 10, UI_TEXT_COLORS.cream);
        view.leftArrow = leftArrow;
        view.value = value;
        view.rightArrow = rightArrow;
      }
      this.optionRows.push(view);

      const zone = this.scene.add
        .zone(VIEW_W / 2, rowY, w - 12, OPTIONS_ROW_STEP - 2)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (this.host.panelMode() === 'options') this.selectOption(index);
      });
      zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.host.panelMode() !== 'options') return;
        this.selectOption(index);
        if (def.id === 'volume' || def.id === 'difficulty') {
          this.applyOptionAction(index, pointer.x < RENDER_W / 2 ? 'left' : 'right');
        } else {
          this.applyOptionAction(index, 'confirm');
        }
      });
      overlay.add(zone);
    });

    this.optionHelp = this.scene.add
      .text(VIEW_W / 2, y + h - 38, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.cream,
        stroke: UI_TEXT_COLORS.ink,
        strokeThickness: 1.5,
        align: 'center',
        wordWrap: { width: w - 24 },
        lineSpacing: 2,
      })
      .setOrigin(0.5, 0);
    overlay.add(this.optionHelp);

    overlay.add(
      this.scene.add
        .text(VIEW_W / 2, y + h - 11, fr.options.hint, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
          stroke: UI_TEXT_COLORS.ink,
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    this.refreshOptionValues();
    this.selectOption(0);
  }

  buildControls(overlay: Phaser.GameObjects.Container): void {
    this.controlsIndex = 0;
    this.controlRows = [];
    this.controlStatus = null;
    const addText = (
      text: string,
      tx: number,
      ty: number,
      size: number,
      color: string,
      originX = 0.5,
    ): Phaser.GameObjects.Text =>
      addArcadeText(this.scene, overlay, text, tx, ty, size, color, { originX, compact: true });

    addText(fr.options.keyBindingsTitle, VIEW_W / 2, 15, 14, UI_TEXT_COLORS.gold);
    overlay.add(
      this.scene.add
        .text(VIEW_W / 2, 26, fr.options.keyBindingsNote, {
          fontFamily: FONT_SANS,
          fontSize: '5.8px',
          color: UI_TEXT_COLORS.info,
          align: 'center',
          wordWrap: { width: CONTROLS_W - 18 },
          lineSpacing: 1,
        })
        .setOrigin(0.5, 0),
    );

    const defs: Array<{ id: ControlRowView['id']; label: string }> = [
      ...KEY_ACTIONS.map((action) => ({
        id: action as ControlRowView['id'],
        label: fr.options.keyActions[action],
      })),
      { id: 'reset', label: fr.options.keyBindingsReset },
      { id: 'back', label: fr.options.keyBindingsBack },
    ];

    defs.forEach((def, index) => {
      const isAction = def.id !== 'reset' && def.id !== 'back';
      const rowY = isAction
        ? CONTROLS_ROW_FIRST + index * CONTROLS_ROW_STEP
        : 158 + (index - KEY_ACTIONS.length) * 15;
      const indicator = addText('>', CONTROLS_X + 8, rowY, 8, UI_TEXT_COLORS.gold, 0).setVisible(false);
      const label = addText(def.label, CONTROLS_X + 18, rowY, 8, UI_TEXT_COLORS.cream, 0);
      const view: ControlRowView = {
        id: def.id,
        baseLabel: def.label,
        label,
        indicator,
        y: rowY,
      };
      if (isAction) {
        view.value = addText('', CONTROLS_X + CONTROLS_W - 18, rowY, 7.8, UI_TEXT_COLORS.cream, 1);
      }
      this.controlRows.push(view);

      const zone = this.scene.add
        .zone(VIEW_W / 2, rowY, CONTROLS_W - 10, 13)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (this.host.panelMode() === 'controls' && !this.capturingAction) {
          this.selectControlRow(index);
        }
      });
      zone.on('pointerdown', () => {
        if (this.host.panelMode() !== 'controls' || this.capturingAction) return;
        this.selectControlRow(index);
        this.applyControlAction(index, 'confirm');
      });
      overlay.add(zone);
    });

    overlay.add(
      this.scene.add
        .rectangle(VIEW_W / 2, 151, CONTROLS_W - 20, 1, UI_COLORS.gold, 0.35)
        .setOrigin(0.5)
        .setDepth(1),
    );

    this.controlStatus = this.scene.add
      .text(VIEW_W / 2, 186, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.muted,
        align: 'center',
        wordWrap: { width: CONTROLS_W - 16 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 0);
    overlay.add(this.controlStatus);

    overlay.add(
      this.scene.add
        .text(VIEW_W / 2, VIEW_H - 7, fr.options.keyBindingsHint, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
          stroke: UI_TEXT_COLORS.ink,
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    this.selectControlRow(0);
  }

  refreshOptionValues(): void {
    const context = { scene: this.scene, save: this.host.save() };
    for (const row of this.optionRows) {
      if (!row.value) continue;
      const formatter = OPTION_VALUE_FORMATTERS[row.id];
      if (formatter) row.value.setText(formatter(context));
    }
  }

  selectOption(index: number): void {
    if (index < 0 || index >= this.optionRows.length) return;
    this.optionsIndex = index;
    this.optionRows.forEach((row, i) => {
      const selected = i === index;
      const color = selected ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.cream;
      row.label.setText(row.baseLabel).setColor(color);
      row.indicator.setVisible(selected).setColor(color);
      row.leftArrow?.setColor(color);
      row.rightArrow?.setColor(color);
      row.value?.setColor(color);
    });
    const row = this.optionRows[index];
    if (this.optionHelp) {
      const help = OPTION_HELP[row.id];
      this.optionHelp.setText(help ? help(this.host.save().settings.difficulty) : '');
    }
  }

  applyOptionAction(index: number, action: OptionAction): void {
    const row = this.optionRows[index];
    if (!row) return;
    this.optionActions[row.id](action);
  }

  refreshControlRows(): void {
    const bindings = this.host.save().settings.keyBindings;
    this.controlRows.forEach((row, index) => {
      const selected = index === this.controlsIndex;
      const color = selected ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.cream;
      row.label.setText(row.baseLabel).setColor(color);
      row.indicator.setVisible(selected).setColor(color);
      if (!row.value) return;
      if (row.id === 'reset' || row.id === 'back') return;
      if (this.capturingAction === row.id) {
        row.value.setText(fr.options.keyBindingListening).setColor(UI_TEXT_COLORS.gold);
      } else {
        const custom = bindings[row.id];
        row.value
          .setText(bindingDisplayLabel(row.id, bindings))
          .setColor(selected ? UI_TEXT_COLORS.gold : custom ? UI_TEXT_COLORS.sky : UI_TEXT_COLORS.cream);
      }
    });
  }

  private setControlStatus(text: string, color: string = UI_TEXT_COLORS.muted): void {
    this.controlStatus?.setText(text).setColor(color);
  }

  selectControlRow(index: number): void {
    if (this.capturingAction) return;
    if (index < 0 || index >= this.controlRows.length) return;
    this.controlsIndex = index;
    this.setControlStatus('');
    this.refreshControlRows();
  }

  applyControlAction(index: number, action: OptionAction): void {
    const row = this.controlRows[index];
    if (!row || action !== 'confirm') return;
    this.controlActions[row.id]();
  }

  private beginKeyCapture(action: KeyAction): void {
    if (this.capturingAction) return;
    this.capturingAction = action;
    this.setControlStatus(fr.options.keyBindingPrompt(fr.options.keyActions[action]), UI_TEXT_COLORS.gold);
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      const keyCode = event.keyCode || event.which;
      if (event.key === 'Escape' || keyCode === 27) {
        this.stopKeyCapture();
        this.refreshControlRows();
        this.setControlStatus(fr.options.keyBindingCancelled, UI_TEXT_COLORS.muted);
        return;
      }
      if (!keyCode) return;
      const label = labelForKeyboardEvent(event);
      const conflict = findKeyConflict(action, keyCode, this.host.save().settings.keyBindings);
      this.stopKeyCapture();
      if (conflict) {
        this.refreshControlRows();
        this.setControlStatus(
          fr.options.keyBindingConflict(fr.options.keyActions[conflict]),
          UI_TEXT_COLORS.pinkSoft,
        );
        return;
      }
      const keyBindings = {
        ...this.host.save().settings.keyBindings,
        [action]: { keyCode, label },
      };
      this.host.setSave(updateSettings(this.host.save(), { keyBindings }));
      writeSave(this.host.save());
      this.refreshControlRows();
      this.setControlStatus(
        fr.options.keyBindingSaved(fr.options.keyActions[action], label),
        UI_TEXT_COLORS.sky,
      );
    };
    this.keyCaptureListener = onKeyDown;
    window.addEventListener('keydown', onKeyDown, true);
    this.refreshControlRows();
  }

  toggleFullscreen(): void {
    try {
      if (this.scene.scale.isFullscreen) this.scene.scale.stopFullscreen();
      else this.scene.scale.startFullscreen();
    } catch {
      // Fullscreen can be refused by the browser; the label simply stays unchanged.
    }
    this.refreshOptionValues();
  }


  private stopKeyCapture(): void {
    if (this.keyCaptureListener) {
      window.removeEventListener('keydown', this.keyCaptureListener, true);
      this.keyCaptureListener = null;
    }
    if (this.capturingAction !== null) {
      this.capturingAction = null;
      this.scene.input.keyboard?.resetKeys();
    }
  }
}
