import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { fadeToScene } from '../ui/sceneTransition';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '../config/constants';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { fr } from '../i18n/fr';
import { loadSave, type SaveData } from '../systems/SaveSystem';
import { moveMenuSelection } from '../ui/menuModel';
import { TitleCreditsView } from '../ui/TitleCreditsView';
import { TitleOptionsView } from '../ui/TitleOptionsView';
import { disposeOverlay } from '../ui/titleViewHelpers';
import { TitleStageView } from '../ui/TitleStageView';
import { parseRouteHash, previewUrl, setRoute, type AppRoute } from '../ui/routes';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const NAME_COLOR_BY_GROUP: Record<'ally' | 'hero' | 'villain' | 'semi', string> = {
  ally: UI_TEXT_COLORS.allyCream,
  hero: UI_TEXT_COLORS.gold,
  villain: UI_TEXT_COLORS.danger,
  semi: UI_TEXT_COLORS.blueLight,
};
const FOOTER_H = 12;
const FOOTER_Y = VIEW_H - FOOTER_H;

const MENU_W = 170;
const MENU_ROW_FIRST = 76;
const MENU_ROW_STEP = 14;
const MENU_ROW_H = 13.5;

type MainMenuId = 'play' | 'trophies' | 'cinematics' | 'options' | 'credits';
type PanelMode = 'menu' | 'options' | 'controls' | 'credits';
interface MainMenuItem {
  id: MainMenuId;
  label: string;
  enabled: boolean;
  y: number;
}

interface TitleKeys {
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

export class TitleScene extends Phaser.Scene {
  private save!: SaveData;
  private keys!: TitleKeys;
  private transitioning = false;
  private panelMode: PanelMode = 'menu';
  private mainItems: MainMenuItem[] = [];
  private mainIndex = 0;
  private rowLabels: Phaser.GameObjects.Text[] = [];
  private rowIndicators: Phaser.GameObjects.Text[] = [];
  private rowZones: Phaser.GameObjects.Zone[] = [];
  private menuContainer!: Phaser.GameObjects.Container;
  private overlay: Phaser.GameObjects.Container | null = null;
  private stage!: TitleStageView;
  private optionsView!: TitleOptionsView;
  private creditsView: TitleCreditsView | null = null;

  constructor() {
    super(SCENE_KEYS.title);
  }

  create(): void {
    if (window.location.hash === '#test') {
      this.scene.start(SCENE_KEYS.testRoom);
      return;
    }

    this.save = loadSave();
    this.transitioning = false;
    this.panelMode = 'menu';
    this.mainIndex = 0;
    this.overlay = null;
    this.mainItems = [];
    this.rowLabels = [];
    this.rowIndicators = [];
    this.rowZones = [];
    this.creditsView = null;
    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.background);
    this.stage = new TitleStageView(this, NAME_COLOR_BY_GROUP);
    this.optionsView = new TitleOptionsView(this, {
      save: () => this.save,
      setSave: (save) => {
        this.save = save;
      },
      panelMode: () => this.panelMode,
      onOpenControls: () => this.openKeyboardBindings(),
      onShowOptions: () => this.openOptions(),
      onClose: () => this.closeOverlay(),
    });
    this.buildMainMenu();
    this.buildFooter();
    this.setupKeys();
    this.playIntro();

    const route = parseRouteHash(window.location.hash);
    const routeActions: Partial<Record<AppRoute, () => void>> = {
      options: () => this.openOptions(),
      credits: () => this.openCredits(),
    };
    const routeAction = routeActions[route];
    if (routeAction) routeAction();
    else setRoute('menu');

    this.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, this.handleFullscreenChange, this);
    this.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.handleFullscreenChange, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.optionsView?.dispose();
      this.scale.off(Phaser.Scale.Events.ENTER_FULLSCREEN, this.handleFullscreenChange, this);
      this.scale.off(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.handleFullscreenChange, this);
      this.creditsView?.dispose();
      this.creditsView = null;
    });
  }

  update(time: number, delta: number): void {
    this.stage.update(time, delta);
    this.creditsView?.update(delta);
    if (this.transitioning) return;
    if (this.panelMode === 'controls' && this.optionsView.isCapturing) return;

    const pressed = justPressedAny;

    if (this.panelMode === 'menu') {
      if (pressed(this.keys.up)) {
        this.selectMain(moveMenuSelection(this.mainItems, this.mainIndex, -1));
      } else if (pressed(this.keys.down)) {
        this.selectMain(moveMenuSelection(this.mainItems, this.mainIndex, 1));
      } else if (pressed(this.keys.confirm)) {
        this.activateMain();
      }
      return;
    }

    if (this.panelMode === 'options') {
      const view = this.optionsView;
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
        this.closeOverlay();
      }
      return;
    }

    if (this.panelMode === 'controls') {
      const view = this.optionsView;
      const count = view.controlCount;
      if (pressed(this.keys.up)) {
        view.selectControlRow((view.controlsIndex - 1 + count) % count);
      } else if (pressed(this.keys.down)) {
        view.selectControlRow((view.controlsIndex + 1) % count);
      } else if (pressed(this.keys.confirm)) {
        view.applyControlAction(view.controlsIndex, 'confirm');
      } else if (pressed(this.keys.back)) {
        this.openOptions();
      }
      return;
    }

    if (pressed(this.keys.confirm) || pressed(this.keys.back)) {
      this.closeOverlay();
    }
  }

  private buildMainMenu(): void {
    const menuContainer = this.add.container(0, 0).setDepth(20);
    this.menuContainer = menuContainer;

    const ids: readonly MainMenuId[] = [
      'play',
      'trophies',
      'cinematics',
      'options',
      'credits',
    ];
    const labels: Record<MainMenuId, string> = {
      play: fr.titleMenu.play,
      trophies: fr.titleMenu.trophies,
      cinematics: fr.titleMenu.cinematics,
      options: fr.titleMenu.options,
      credits: fr.titleMenu.credits,
    };
    this.mainItems = ids.map((id, index) => ({
      id,
      label: labels[id],
      enabled: true,
      y: MENU_ROW_FIRST + index * MENU_ROW_STEP,
    }));

    this.rowLabels = [];
    this.rowZones = [];
    this.mainItems.forEach((item, index) => {
      const label = this.add
        .text(VIEW_W / 2, item.y, item.label, {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: item.enabled ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.disabled,
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: 2.4,
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true);
      const indicator = this.add
        .text(Math.round(VIEW_W / 2 - label.displayWidth / 2 - 8), item.y, '>', {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.gold,
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: 2.4,
          padding: { x: 2, y: 2 },
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true)
        .setVisible(false);
      menuContainer.add([label, indicator]);
      this.rowIndicators.push(indicator);
      this.rowLabels.push(label);

      const zone = this.add
        .zone(VIEW_W / 2, item.y, MENU_W, MENU_ROW_H)
        .setInteractive({ useHandCursor: item.enabled });
      zone.on('pointerover', () => {
        if (this.panelMode !== 'menu' || !item.enabled || this.transitioning) return;
        this.selectMain(index);
      });
      zone.on('pointerdown', () => {
        if (this.panelMode !== 'menu' || !item.enabled || this.transitioning) return;
        this.selectMain(index);
        this.activateMain();
      });
      menuContainer.add(zone);
      this.rowZones.push(zone);
    });

    this.selectMain(0);
  }

  private buildFooter(): void {
    const g = this.add.graphics().setDepth(25);
    g.fillStyle(UI_COLORS.ink, 0.88);
    g.fillRect(0, FOOTER_Y, VIEW_W, FOOTER_H);
    g.fillStyle(UI_COLORS.gold, 0.35);
    g.fillRect(0, FOOTER_Y, VIEW_W, 1);

    this.add
      .text(VIEW_W / 2, FOOTER_Y + FOOTER_H / 2, fr.titleNavHint, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.add
      .text(VIEW_W - 6, FOOTER_Y + FOOTER_H / 2, fr.titleVersionNote, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: UI_TEXT_COLORS.muted,
      })
      .setOrigin(1, 0.5)
      .setDepth(26);

    const preview = this.add
      .text(6, FOOTER_Y + FOOTER_H / 2, fr.titlePreviewHint, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: UI_TEXT_COLORS.muted,
      })
      .setOrigin(0, 0.5)
      .setDepth(26)
      .setInteractive({ useHandCursor: true });
    preview.on('pointerover', () => preview.setColor(UI_TEXT_COLORS.gold));
    preview.on('pointerout', () => preview.setColor(UI_TEXT_COLORS.muted));
    preview.on('pointerdown', () => {
      window.location.href = previewUrl();
    });
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      up: [add('UP'), add('Z'), add('W')],
      down: [add('DOWN'), add('S')],
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      confirm: [add('ENTER'), add('SPACE')],
      back: [add('ESC'), add('BACKSPACE')],
    };
  }

  private playIntro(): void {
    this.stage.playIntro();
    this.menuContainer.setAlpha(0);
    this.menuContainer.y = 10;
    this.tweens.add({
      targets: this.menuContainer,
      y: 0,
      alpha: 1,
      duration: 300,
      delay: 420,
      ease: 'Quad.out',
    });
  }

  private selectMain(index: number): void {
    if (index < 0 || index >= this.mainItems.length) return;
    this.mainIndex = index;
    const baseScale = 1 / RENDER_SCALE;
    this.rowLabels.forEach((label, i) => {
      const item = this.mainItems[i];
      const selected = i === index && item.enabled;
      label.setText(item.label);
      label.setColor(selected ? UI_TEXT_COLORS.gold : item.enabled ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.disabled);
      const indicator = this.rowIndicators[i];
      indicator?.setVisible(selected);
      const targetScale = selected ? baseScale * 1.08 : baseScale;
      for (const target of indicator ? [label, indicator] : [label]) {
        this.tweens.killTweensOf(target);
        if (Math.abs(target.scaleX - targetScale) > 0.001) {
          this.tweens.add({
            targets: target,
            scaleX: targetScale,
            scaleY: targetScale,
            duration: 120,
            ease: 'Quad.out',
          });
        }
      }
    });
  }

  private activateMain(): void {
    const item = this.mainItems[this.mainIndex];
    if (!item || !item.enabled) return;
    switch (item.id) {
      case 'play':
        this.openSaveSlots();
        break;
      case 'trophies':
        this.openTrophyRoom();
        break;
      case 'cinematics':
        this.openCinematics();
        break;
      case 'options':
        this.openOptions();
        break;
      case 'credits':
        this.openCredits();
        break;
    }
  }

  private openTrophyRoom(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    fadeToScene(this, SCENE_KEYS.trophyRoom, { route: 'trophies' });
  }

  private openCinematics(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    fadeToScene(this, SCENE_KEYS.cinematics, { route: 'cutscenes' });
  }

  private openSaveSlots(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    fadeToScene(this, SCENE_KEYS.saveSlots, { route: 'slots' });
  }

  private beginOverlay(dimAlpha = 0.5): Phaser.GameObjects.Container {
    this.menuContainer.setVisible(false);
    this.rowZones.forEach((zone) => zone.disableInteractive());
    const overlay = this.add.container(0, 0).setDepth(30);
    const dim = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.ink, dimAlpha)
      .setOrigin(0, 0)
      .setInteractive();
    overlay.add(dim);
    this.overlay = overlay;
    return overlay;
  }

  private teardownOverlay(): void {
    disposeOverlay(this.overlay, this.optionsView, this.creditsView);
    this.overlay = null;
    this.creditsView = null;
  }

  private closeOverlay(): void {
    this.teardownOverlay();
    this.stage.logoContainer.setVisible(true);
    this.menuContainer.setVisible(true);
    this.rowZones.forEach((zone, i) =>
      zone.setInteractive({ useHandCursor: this.mainItems[i]?.enabled ?? true }),
    );
    this.panelMode = 'menu';
    setRoute('menu');
    this.selectMain(this.mainIndex);
  }

  private openOptions(): void {
    this.teardownOverlay();
    setRoute('options');
    this.panelMode = 'options';
    const overlay = this.beginOverlay(0.72);
    this.stage.logoContainer.setVisible(false);
    this.optionsView.buildOptions(overlay);
  }

  private openKeyboardBindings(): void {
    this.teardownOverlay();
    setRoute('options');
    this.panelMode = 'controls';
    const overlay = this.beginOverlay(0.82);
    this.stage.logoContainer.setVisible(false);
    this.optionsView.buildControls(overlay);
  }

  private handleFullscreenChange(): void {
    if (this.panelMode === 'options') this.optionsView?.refreshOptionValues();
  }

  private openCredits(): void {
    setRoute('credits');
    this.panelMode = 'credits';
    const overlay = this.beginOverlay(0.72);
    this.stage.logoContainer.setVisible(false);
    this.creditsView = new TitleCreditsView(this, overlay, NAME_COLOR_BY_GROUP);
  }
}
