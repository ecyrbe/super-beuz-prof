import Phaser from 'phaser';
import { FAR_LAYER_WIDTH } from '../art/backdrops';
import { CHARACTERS } from '../art/sprites';
import {
  TITLE_GROUND_SURFACE,
  TITLE_TEXTURES,
} from '../art/titleArt';
import { VIEW_H, VIEW_W } from '../config/constants';
import { RENDER_SCALE, RENDER_W, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { DIFFICULTIES } from '../systems/difficulty';
import { fr } from '../i18n/fr';
import {
  adjustVolume,
  loadSave,
  updateSettings,
  writeSave,
  VOLUME_STEP,
  type SaveData,
} from '../systems/SaveSystem';
import {
  KEY_ACTIONS,
  bindingDisplayLabel,
  findKeyConflict,
  labelForKeyboardEvent,
  type KeyAction,
} from '../systems/keyBindings';
import { moveMenuSelection } from '../ui/menuModel';
import { parseRouteHash, previewUrl, setRoute } from '../ui/routes';
import {
  buildTitleLogo,
  TITLE_LOGO_FONT,
  TITLE_LOGO_OUTLINE,
  TITLE_LOGO_SIZE,
} from '../ui/titleLogo';
import {
  buildCreditsCast,
  buildTitleLineup,
  estimateNameWidth,
} from '../ui/titleLayout';

const FONT_SANS = 'Verdana, Geneva, sans-serif';
const LOGO_STROKE = 4;

const GROUND_Y = 184;
const BASELINE_Y = 187;
const NAME_Y = 196;
const NAME_FONT_SIZE = 9;
const NAME_COLOR_BY_GROUP: Record<'ally' | 'hero' | 'villain' | 'semi', string> = {
  ally: '#fff8e8',
  hero: '#ffd95e',
  villain: '#ff9ab5',
  semi: '#4da6ff',
};
const FLYING_GRI = {
  baseY: 102,
  bobAmplitude: 5,
  bobSpeed: 0.0021,
  margin: 36,
  oneWayMs: 12000,
  labelOffsetY: 13,
} as const;
const FOOTER_H = 12;
const FOOTER_Y = VIEW_H - FOOTER_H;

const MENU_W = 170;
const MENU_ROW_FIRST = 76;
const MENU_ROW_STEP = 14;
const MENU_ROW_H = 13.5;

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

const CREDITS_VIEW_TOP = 28;
const CREDITS_VIEW_BOTTOM = 195;
const CREDITS_SPEED = 26;

type MainMenuId = 'play' | 'trophies' | 'cinematics' | 'options' | 'credits';
type PanelMode = 'menu' | 'options' | 'controls' | 'credits';
type OptionId = 'difficulty' | 'fullscreen' | 'screenShake' | 'volume' | 'controls' | 'back';
type OptionAction = 'left' | 'right' | 'confirm';

interface MainMenuItem {
  id: MainMenuId;
  label: string;
  enabled: boolean;
  y: number;
}

interface LineupActor {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  nameLabel: Phaser.GameObjects.Text;
  order: number;
}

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

interface Petal {
  image: Phaser.GameObjects.Image;
  baseX: number;
  phase: number;
  sway: number;
  swaySpeed: number;
  speed: number;
  flutter: number;
  baseScale: number;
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
  private logoContainer!: Phaser.GameObjects.Container;
  private overlay: Phaser.GameObjects.Container | null = null;
  private optionsIndex = 0;
  private optionRows: OptionRowView[] = [];
  private optionHelp: Phaser.GameObjects.Text | null = null;
  private lineupActors: LineupActor[] = [];
  private flyingGri: { sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text } | null =
    null;
  private flyingGriOffset = 0;
  private petals: Petal[] = [];
  private farLayer!: Phaser.GameObjects.Image;
  private creditsContent: Phaser.GameObjects.Container | null = null;
  private creditsMask: Phaser.Display.Masks.GeometryMask | null = null;
  private creditsMaskShape: Phaser.GameObjects.Graphics | null = null;
  private creditsScrollY = 0;
  private creditsStartY = 0;
  private creditsResetY = 0;
  private creditsTweens: Phaser.Tweens.Tween[] = [];
  private controlRows: ControlRowView[] = [];
  private controlsIndex = 0;
  private capturingAction: KeyAction | null = null;
  private keyCaptureListener: ((event: KeyboardEvent) => void) | null = null;
  private controlStatus: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    if (window.location.hash === '#test') {
      this.scene.start('TestRoomScene');
      return;
    }

    this.save = loadSave();
    this.transitioning = false;
    this.panelMode = 'menu';
    this.mainIndex = 0;
    this.optionsIndex = 0;
    this.overlay = null;
    this.optionRows = [];
    this.optionHelp = null;
    this.lineupActors = [];
    this.flyingGri = null;
    this.flyingGriOffset = -this.time.now;
    this.petals = [];
    this.mainItems = [];
    this.rowLabels = [];
    this.rowIndicators = [];
    this.rowZones = [];
    this.creditsContent = null;
    this.creditsMask = null;
    this.creditsMaskShape = null;
    this.creditsScrollY = 0;
    this.creditsTweens = [];
    this.controlRows = [];
    this.controlsIndex = 0;
    this.capturingAction = null;
    this.controlStatus = null;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor('#151a26');
    this.buildBackdrop();
    this.buildLogo();
    this.buildFlyingGri();
    this.buildLineup();
    this.buildMainMenu();
    this.buildFooter();
    this.setupKeys();
    this.playIntro();

    const route = parseRouteHash(window.location.hash);
    if (route === 'options') {
      this.openOptions();
    } else if (route === 'credits') {
      this.openCredits();
    } else {
      setRoute('menu');
    }

    this.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, this.handleFullscreenChange, this);
    this.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.handleFullscreenChange, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopKeyCapture();
      this.controlRows = [];
      this.controlStatus = null;
      this.scale.off(Phaser.Scale.Events.ENTER_FULLSCREEN, this.handleFullscreenChange, this);
      this.scale.off(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.handleFullscreenChange, this);
      this.creditsMask?.destroy();
      this.creditsMaskShape?.destroy();
      this.creditsMask = null;
      this.creditsMaskShape = null;
      this.creditsContent = null;
    });
  }

  update(time: number, delta: number): void {
    this.updatePetals(time, delta);
    this.updateFlyingGri(time);
    if (this.panelMode === 'credits' && this.creditsContent) {
      this.creditsScrollY -= CREDITS_SPEED * (Math.min(delta, 50) / 1000);
      if (this.creditsScrollY <= this.creditsResetY) {
        this.creditsScrollY = this.creditsStartY;
      }
      this.creditsContent.y = Math.round(this.creditsScrollY);
    }
    if (this.transitioning) return;
    if (this.panelMode === 'controls' && this.capturingAction) return;

    const pressed = (list: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      list.some((key) => Phaser.Input.Keyboard.JustDown(key));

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
      const count = this.optionRows.length;
      if (pressed(this.keys.up)) {
        this.selectOption((this.optionsIndex - 1 + count) % count);
      } else if (pressed(this.keys.down)) {
        this.selectOption((this.optionsIndex + 1) % count);
      } else if (pressed(this.keys.left)) {
        this.applyOptionAction(this.optionsIndex, 'left');
      } else if (pressed(this.keys.right)) {
        this.applyOptionAction(this.optionsIndex, 'right');
      } else if (pressed(this.keys.confirm)) {
        this.applyOptionAction(this.optionsIndex, 'confirm');
      } else if (pressed(this.keys.back)) {
        this.closeOverlay();
      }
      return;
    }

    if (this.panelMode === 'controls') {
      const count = this.controlRows.length;
      if (pressed(this.keys.up)) {
        this.selectControlRow((this.controlsIndex - 1 + count) % count);
      } else if (pressed(this.keys.down)) {
        this.selectControlRow((this.controlsIndex + 1) % count);
      } else if (pressed(this.keys.confirm)) {
        this.applyControlAction(this.controlsIndex, 'confirm');
      } else if (pressed(this.keys.back)) {
        this.backToOptions();
      }
      return;
    }

    if (pressed(this.keys.confirm) || pressed(this.keys.back)) {
      this.closeOverlay();
    }
  }

  private buildBackdrop(): void {
    this.add.image(0, 0, 'bg-campus-sky').setOrigin(0, 0).setDepth(-20);
    this.farLayer = this.add.image(0, 0, 'bg-campus-far').setOrigin(0, 0).setDepth(-15);
    const span = FAR_LAYER_WIDTH - VIEW_W;
    this.tweens.add({
      targets: this.farLayer,
      x: -span,
      duration: 52000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.createPetals();
  }

  private createPetals(): void {
    const colors = [0xfbf8f0, 0xffd95e, 0xfbf8f0, 0xe02358, 0x36c2b8, 0xffd95e];
    for (let i = 0; i < 16; i++) {
      const baseScale = i % 5 === 0 ? 2 : 1;
      const image = this.add
        .image(
          Math.random() * VIEW_W,
          Math.random() * (GROUND_Y - 12),
          TITLE_TEXTURES.petal,
        )
        .setDepth(5)
        .setTint(colors[i % colors.length])
        .setAlpha(0.5 + Math.random() * 0.35)
        .setScale(baseScale);
      this.petals.push({
        image,
        baseX: image.x,
        phase: Math.random() * Math.PI * 2,
        sway: 4 + Math.random() * 8,
        swaySpeed: 0.0007 + Math.random() * 0.0009,
        speed: 9 + Math.random() * 12,
        flutter: 0.002 + Math.random() * 0.002,
        baseScale,
      });
    }
  }

  private updatePetals(time: number, delta: number): void {
    const seconds = Math.min(delta, 50) / 1000;
    for (const petal of this.petals) {
      const image = petal.image;
      let y = image.y + petal.speed * seconds;
      if (y > GROUND_Y + 8) {
        y = -6;
        petal.baseX = Math.random() * VIEW_W;
        petal.phase = Math.random() * Math.PI * 2;
      }
      image.y = y;
      image.x = petal.baseX + Math.sin(petal.phase + time * petal.swaySpeed) * petal.sway;
      image.scaleX =
        petal.baseScale * Math.max(0.3, Math.abs(Math.cos(petal.phase + time * petal.flutter)));
    }
  }

  private buildLogo(): void {
    const container = this.add.container(0, 0).setDepth(15);
    const letters = buildTitleLogo(
      this,
      fr.gameTitle,
      TITLE_LOGO_SIZE,
      LOGO_STROKE,
      VIEW_W / 2,
      24,
    );
    container.add(letters);
    const tagline = this.add.image(VIEW_W / 2, 59, TITLE_TEXTURES.tagline);
    container.add(tagline);
    this.logoContainer = container;
  }

  private buildFlyingGri(): void {
    const griName = CHARACTERS.find((character) => character.id === 'gri')?.shortName ?? 'Gri';
    const sprite = this.add
      .sprite(-FLYING_GRI.margin, FLYING_GRI.baseY, 'gri-fly-0')
      .setDepth(6)
      .setAlpha(0);
    sprite.play('gri-fly');
    const label = this.add
      .text(-FLYING_GRI.margin, FLYING_GRI.baseY + FLYING_GRI.labelOffsetY, griName, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: NAME_COLOR_BY_GROUP.semi,
      })
      .setOrigin(0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE, '#231437', 0, true, true)
      .setDepth(7)
      .setAlpha(0);
    this.tweens.add({ targets: [sprite, label], alpha: 1, duration: 400, delay: 650 });
    this.flyingGri = { sprite, label };
  }

  private updateFlyingGri(time: number): void {
    if (!this.flyingGri) return;
    const t = Math.max(0, time + this.flyingGriOffset);
    const cycle = (t % (FLYING_GRI.oneWayMs * 2)) / FLYING_GRI.oneWayMs;
    const goingRight = cycle < 1;
    const progress = goingRight ? cycle : 2 - cycle;
    const travel = VIEW_W + FLYING_GRI.margin * 2;
    const x = -FLYING_GRI.margin + progress * travel;
    const y = FLYING_GRI.baseY + Math.sin(t * FLYING_GRI.bobSpeed) * FLYING_GRI.bobAmplitude;
    const { sprite, label } = this.flyingGri;
    sprite.setPosition(Math.round(x), Math.round(y));
    sprite.setFlipX(!goingRight);
    label.setPosition(Math.round(x), Math.round(y) + FLYING_GRI.labelOffsetY);
  }

  private buildLineup(): void {
    this.add
      .image(0, GROUND_Y - TITLE_GROUND_SURFACE, TITLE_TEXTURES.ground)
      .setOrigin(0, 0)
      .setDepth(8);

    const measureCtx = document.createElement('canvas').getContext('2d');
    const measureName = (name: string): number => {
      if (!measureCtx) return estimateNameWidth(name, NAME_FONT_SIZE);
      measureCtx.font = `bold ${NAME_FONT_SIZE}px ${FONT_SANS}`;
      return measureCtx.measureText(name).width;
    };
    const slots = buildTitleLineup(VIEW_W, measureName);
    const centerOut = [...slots].sort(
      (a, b) => Math.abs(a.x - VIEW_W / 2) - Math.abs(b.x - VIEW_W / 2),
    );
    const orderOf = new Map(centerOut.map((slot, index) => [slot.id, index]));

    for (const slot of slots) {
      const shadow = this.add
        .ellipse(slot.x, BASELINE_Y - 1, Math.round(slot.width * 0.72), 4, 0x1f1830, 0.22)
        .setDepth(9)
        .setAlpha(0);
      const sprite = this.add
        .sprite(slot.x, BASELINE_Y + 6, `${slot.id}-idle-0`)
        .setOrigin(0.5, 1)
        .setDepth(10)
        .setAlpha(0);
      sprite.play(`${slot.id}-idle`);
      const nameLabel = this.add
        .text(slot.x, NAME_Y, slot.name, {
          fontFamily: FONT_SANS,
          fontSize: `${NAME_FONT_SIZE}px`,
          fontStyle: 'bold',
          color: NAME_COLOR_BY_GROUP[slot.group],
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE, '#231437', 0, true, true)
        .setDepth(12)
        .setAlpha(0);
      this.lineupActors.push({
        sprite,
        shadow,
        nameLabel,
        order: orderOf.get(slot.id) ?? 0,
      });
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
          color: item.enabled ? '#fff6d8' : '#8b86a8',
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: 2.4,
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true);
      const indicator = this.add
        .text(Math.round(VIEW_W / 2 - label.displayWidth / 2 - 8), item.y, '>', {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffd95e',
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: 2.4,
          padding: { x: 2, y: 2 },
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true)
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
    g.fillStyle(0x0d111a, 0.88);
    g.fillRect(0, FOOTER_Y, VIEW_W, FOOTER_H);
    g.fillStyle(0xffd95e, 0.35);
    g.fillRect(0, FOOTER_Y, VIEW_W, 1);

    this.add
      .text(VIEW_W / 2, FOOTER_Y + FOOTER_H / 2, fr.titleNavHint, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#fff6d8',
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.add
      .text(VIEW_W - 6, FOOTER_Y + FOOTER_H / 2, fr.titleVersionNote, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: '#9aa3b8',
      })
      .setOrigin(1, 0.5)
      .setDepth(26);

    const preview = this.add
      .text(6, FOOTER_Y + FOOTER_H / 2, fr.titlePreviewHint, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: '#9aa3b8',
      })
      .setOrigin(0, 0.5)
      .setDepth(26)
      .setInteractive({ useHandCursor: true });
    preview.on('pointerover', () => preview.setColor('#ffd95e'));
    preview.on('pointerout', () => preview.setColor('#9aa3b8'));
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
    this.cameras.main.fadeIn(260, 13, 17, 26);
    const logo = this.logoContainer;
    logo.setAlpha(0);
    logo.y = -30;
    this.tweens.add({
      targets: logo,
      y: 0,
      alpha: 1,
      duration: 460,
      delay: 60,
      ease: 'Back.easeOut',
    });

    for (const actor of this.lineupActors) {
      const delay = 280 + actor.order * 45;
      this.tweens.add({
        targets: actor.sprite,
        y: BASELINE_Y,
        alpha: 1,
        duration: 360,
        delay,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: actor.shadow,
        alpha: 1,
        duration: 200,
        delay: delay + 120,
      });
      this.tweens.add({
        targets: actor.nameLabel,
        alpha: 1,
        duration: 220,
        delay: delay + 160,
      });
    }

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
      label.setColor(selected ? '#ffd95e' : item.enabled ? '#fff6d8' : '#8b86a8');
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
    setRoute('trophies');
    this.cameras.main.fadeOut(180, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('TrophyRoomScene');
    });
  }

  private openCinematics(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    setRoute('cutscenes');
    this.cameras.main.fadeOut(180, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('CinematicsScene');
    });
  }

  private openSaveSlots(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    setRoute('slots');
    this.cameras.main.fadeOut(180, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('SaveSlotsScene');
    });
  }

  private beginOverlay(dimAlpha = 0.5): Phaser.GameObjects.Container {
    this.menuContainer.setVisible(false);
    this.rowZones.forEach((zone) => zone.disableInteractive());
    const overlay = this.add.container(0, 0).setDepth(30);
    const dim = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, 0x0d111a, dimAlpha)
      .setOrigin(0, 0)
      .setInteractive();
    overlay.add(dim);
    this.overlay = overlay;
    return overlay;
  }

  private stopKeyCapture(): void {
    if (this.keyCaptureListener) {
      window.removeEventListener('keydown', this.keyCaptureListener, true);
      this.keyCaptureListener = null;
    }
    if (this.capturingAction !== null) {
      this.capturingAction = null;
      this.input.keyboard?.resetKeys();
    }
  }

  private teardownOverlay(): void {
    this.stopKeyCapture();
    this.creditsTweens.forEach((tween) => tween.stop());
    this.creditsTweens = [];
    if (this.creditsMask) {
      this.creditsMask.destroy();
      this.creditsMask = null;
    }
    if (this.creditsMaskShape) {
      this.creditsMaskShape.destroy();
      this.creditsMaskShape = null;
    }
    this.creditsContent = null;
    this.creditsScrollY = 0;
    if (this.overlay) {
      this.overlay.destroy(true);
      this.overlay = null;
    }
    this.optionRows = [];
    this.optionHelp = null;
    this.controlRows = [];
    this.controlsIndex = 0;
    this.controlStatus = null;
  }

  private closeOverlay(): void {
    this.teardownOverlay();
    this.logoContainer.setVisible(true);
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
    this.optionsIndex = 0;
    this.optionRows = [];
    const overlay = this.beginOverlay(0.72);
    this.logoContainer.setVisible(false);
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
    ): Phaser.GameObjects.Text => {
      const item = this.add
        .text(tx, ty, text, {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color,
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: Math.max(1.6, size * 0.22),
          padding: { x: 3, y: 2 },
        })
        .setOrigin(originX, 0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true);
      overlay.add(item);
      return item;
    };

    arcade(fr.options.title, VIEW_W / 2, y + 14, 15, '#ffd95e');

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
      const indicator = arcade('>', x + 11, rowY, 10, '#ffd95e', 0).setVisible(false);
      const label = arcade(def.label, x + 22, rowY, 10, '#fff6d8', 0);
      const view: OptionRowView = {
        id: def.id,
        baseLabel: def.label,
        label,
        indicator,
        y: rowY,
      };
      if (def.id === 'controls') {
        view.value = arcade(fr.options.controlsOpen, x + w - 16, rowY, 9, '#c5ecff', 1);
      } else if (def.id !== 'back') {
        const leftArrow = arcade('<', x + w - 110, rowY, 10, '#fff6d8');
        const value = arcade('', x + w - 60, rowY, 9, '#fff6d8');
        const rightArrow = arcade('>', x + w - 16, rowY, 10, '#fff6d8');
        view.leftArrow = leftArrow;
        view.value = value;
        view.rightArrow = rightArrow;
      }
      this.optionRows.push(view);

      const zone = this.add
        .zone(VIEW_W / 2, rowY, w - 12, OPTIONS_ROW_STEP - 2)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (this.panelMode === 'options') this.selectOption(index);
      });
      zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.panelMode !== 'options') return;
        this.selectOption(index);
        if (def.id === 'volume' || def.id === 'difficulty') {
          this.applyOptionAction(index, pointer.x < RENDER_W / 2 ? 'left' : 'right');
        } else {
          this.applyOptionAction(index, 'confirm');
        }
      });
      overlay.add(zone);
    });

    this.optionHelp = this.add
      .text(VIEW_W / 2, y + h - 38, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: '#fff6d8',
        stroke: '#0d111a',
        strokeThickness: 1.5,
        align: 'center',
        wordWrap: { width: w - 24 },
        lineSpacing: 2,
      })
      .setOrigin(0.5, 0);
    overlay.add(this.optionHelp);

    overlay.add(
      this.add
        .text(VIEW_W / 2, y + h - 11, fr.options.hint, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          fontStyle: 'bold',
          color: '#fff6d8',
          stroke: '#0d111a',
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    this.refreshOptionValues();
    this.selectOption(0);
  }

  private refreshOptionValues(): void {
    for (const row of this.optionRows) {
      if (!row.value) continue;
      if (row.id === 'fullscreen') {
        row.value.setText(this.scale.isFullscreen ? fr.options.on : fr.options.off);
      } else if (row.id === 'screenShake') {
        row.value.setText(this.save.settings.screenShake ? fr.options.on : fr.options.off);
      } else if (row.id === 'volume') {
        row.value.setText(`${this.save.settings.volume} %`);
      } else if (row.id === 'difficulty') {
        const d = this.save.settings.difficulty;
        row.value.setText(
          d === 'easy'
            ? fr.options.difficultyEasy
            : d === 'hard'
              ? fr.options.difficultyHard
              : fr.options.difficultyStandard,
        );
      }
    }
  }

  private selectOption(index: number): void {
    if (index < 0 || index >= this.optionRows.length) return;
    this.optionsIndex = index;
    this.optionRows.forEach((row, i) => {
      const selected = i === index;
      const color = selected ? '#ffd95e' : '#fff6d8';
      row.label.setText(row.baseLabel).setColor(color);
      row.indicator.setVisible(selected).setColor(color);
      row.leftArrow?.setColor(color);
      row.rightArrow?.setColor(color);
      row.value?.setColor(color);
    });
    const row = this.optionRows[index];
    if (this.optionHelp) {
      const d = this.save.settings.difficulty;
      this.optionHelp.setText(
        row.id === 'difficulty'
          ? d === 'easy'
            ? fr.options.difficultyEasyHelp
            : d === 'hard'
              ? fr.options.difficultyHardHelp
              : fr.options.difficultyStandardHelp
          : row.id === 'controls'
            ? fr.options.controlsHelp
            : '',
      );
    }
  }

  private applyOptionAction(index: number, action: OptionAction): void {
    const row = this.optionRows[index];
    if (!row) return;
    switch (row.id) {
      case 'fullscreen':
        this.toggleFullscreen();
        break;
      case 'screenShake':
        this.save = updateSettings(this.save, {
          screenShake: !this.save.settings.screenShake,
        });
        writeSave(this.save);
        this.refreshOptionValues();
        break;
      case 'volume':
        this.save = adjustVolume(this.save, action === 'left' ? -VOLUME_STEP : VOLUME_STEP);
        writeSave(this.save);
        this.refreshOptionValues();
        break;
      case 'controls':
        if (action === 'confirm' || action === 'left' || action === 'right') {
          this.openKeyboardBindings();
        }
        break;
      case 'difficulty': {
        if (action === 'confirm') break;
        const indexNow = DIFFICULTIES.indexOf(this.save.settings.difficulty);
        const delta = action === 'left' ? -1 : 1;
        const next = DIFFICULTIES[(indexNow + delta + DIFFICULTIES.length) % DIFFICULTIES.length];
        this.save = updateSettings(this.save, { difficulty: next });
        writeSave(this.save);
        this.refreshOptionValues();
        this.selectOption(this.optionsIndex);
        break;
      }
      case 'back':
        if (action === 'confirm') this.closeOverlay();
        break;
    }
  }

  private openKeyboardBindings(): void {
    this.teardownOverlay();
    setRoute('options');
    this.panelMode = 'controls';
    this.controlsIndex = 0;
    this.controlRows = [];
    this.controlStatus = null;
    const overlay = this.beginOverlay(0.82);
    this.logoContainer.setVisible(false);

    const addText = (
      text: string,
      tx: number,
      ty: number,
      size: number,
      color: string,
      originX = 0.5,
    ): Phaser.GameObjects.Text => {
      const item = this.add
        .text(tx, ty, text, {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color,
          stroke: TITLE_LOGO_OUTLINE,
          strokeThickness: Math.max(1.3, size * 0.2),
          padding: { x: 2, y: 0 },
        })
        .setOrigin(originX, 0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true);
      overlay.add(item);
      return item;
    };

    addText(fr.options.keyBindingsTitle, VIEW_W / 2, 15, 14, '#ffd95e');
    overlay.add(
      this.add
        .text(VIEW_W / 2, 26, fr.options.keyBindingsNote, {
          fontFamily: FONT_SANS,
          fontSize: '5.8px',
          color: '#c5ecff',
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
      const indicator = addText('>', CONTROLS_X + 8, rowY, 8, '#ffd95e', 0).setVisible(false);
      const label = addText(def.label, CONTROLS_X + 18, rowY, 8, '#fff6d8', 0);
      const view: ControlRowView = {
        id: def.id,
        baseLabel: def.label,
        label,
        indicator,
        y: rowY,
      };
      if (isAction) {
        view.value = addText('', CONTROLS_X + CONTROLS_W - 18, rowY, 7.8, '#fff6d8', 1);
      }
      this.controlRows.push(view);

      const zone = this.add
        .zone(VIEW_W / 2, rowY, CONTROLS_W - 10, 13)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (this.panelMode === 'controls' && !this.capturingAction) {
          this.selectControlRow(index);
        }
      });
      zone.on('pointerdown', () => {
        if (this.panelMode !== 'controls' || this.capturingAction) return;
        this.selectControlRow(index);
        this.applyControlAction(index, 'confirm');
      });
      overlay.add(zone);
    });

    overlay.add(
      this.add
        .rectangle(VIEW_W / 2, 151, CONTROLS_W - 20, 1, 0xffd95e, 0.35)
        .setOrigin(0.5)
        .setDepth(1),
    );

    this.controlStatus = this.add
      .text(VIEW_W / 2, 186, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#9aa3b8',
        align: 'center',
        wordWrap: { width: CONTROLS_W - 16 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 0);
    overlay.add(this.controlStatus);

    overlay.add(
      this.add
        .text(VIEW_W / 2, VIEW_H - 7, fr.options.keyBindingsHint, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          fontStyle: 'bold',
          color: '#fff6d8',
          stroke: '#0d111a',
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    this.selectControlRow(0);
  }

  private refreshControlRows(): void {
    const bindings = this.save.settings.keyBindings;
    this.controlRows.forEach((row, index) => {
      const selected = index === this.controlsIndex;
      const color = selected ? '#ffd95e' : '#fff6d8';
      row.label.setText(row.baseLabel).setColor(color);
      row.indicator.setVisible(selected).setColor(color);
      if (!row.value) return;
      if (row.id === 'reset' || row.id === 'back') return;
      if (this.capturingAction === row.id) {
        row.value.setText(fr.options.keyBindingListening).setColor('#ffd95e');
      } else {
        const custom = bindings[row.id];
        row.value
          .setText(bindingDisplayLabel(row.id, bindings))
          .setColor(selected ? '#ffd95e' : custom ? '#9be8ff' : '#fff6d8');
      }
    });
  }

  private setControlStatus(text: string, color = '#9aa3b8'): void {
    this.controlStatus?.setText(text).setColor(color);
  }

  private selectControlRow(index: number): void {
    if (this.capturingAction) return;
    if (index < 0 || index >= this.controlRows.length) return;
    this.controlsIndex = index;
    this.setControlStatus('');
    this.refreshControlRows();
  }

  private applyControlAction(index: number, action: OptionAction): void {
    const row = this.controlRows[index];
    if (!row) return;
    if (row.id === 'back') {
      if (action === 'confirm') this.backToOptions();
      return;
    }
    if (row.id === 'reset') {
      if (action !== 'confirm') return;
      this.save = updateSettings(this.save, { keyBindings: {} });
      writeSave(this.save);
      this.refreshControlRows();
      this.setControlStatus(fr.options.keyBindingsResetDone, '#9be8ff');
      return;
    }
    if (action === 'confirm') this.beginKeyCapture(row.id);
  }

  private beginKeyCapture(action: KeyAction): void {
    if (this.capturingAction) return;
    this.capturingAction = action;
    this.setControlStatus(fr.options.keyBindingPrompt(fr.options.keyActions[action]), '#ffd95e');
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      const keyCode = event.keyCode || event.which;
      if (event.key === 'Escape' || keyCode === 27) {
        this.stopKeyCapture();
        this.refreshControlRows();
        this.setControlStatus(fr.options.keyBindingCancelled, '#9aa3b8');
        return;
      }
      if (!keyCode) return;
      const label = labelForKeyboardEvent(event);
      const conflict = findKeyConflict(action, keyCode, this.save.settings.keyBindings);
      this.stopKeyCapture();
      if (conflict) {
        this.refreshControlRows();
        this.setControlStatus(
          fr.options.keyBindingConflict(fr.options.keyActions[conflict]),
          '#ff8fb0',
        );
        return;
      }
      const keyBindings = {
        ...this.save.settings.keyBindings,
        [action]: { keyCode, label },
      };
      this.save = updateSettings(this.save, { keyBindings });
      writeSave(this.save);
      this.refreshControlRows();
      this.setControlStatus(
        fr.options.keyBindingSaved(fr.options.keyActions[action], label),
        '#9be8ff',
      );
    };
    this.keyCaptureListener = onKeyDown;
    window.addEventListener('keydown', onKeyDown, true);
    this.refreshControlRows();
  }

  private backToOptions(): void {
    this.teardownOverlay();
    this.openOptions();
  }

  private toggleFullscreen(): void {
    try {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    } catch {
      // Fullscreen can be refused by the browser; the label simply stays unchanged.
    }
    this.refreshOptionValues();
  }

  private handleFullscreenChange(): void {
    if (this.panelMode === 'options') this.refreshOptionValues();
  }

  private openCredits(): void {
    setRoute('credits');
    this.panelMode = 'credits';
    const overlay = this.beginOverlay(0.72);
    this.logoContainer.setVisible(false);
    const viewTop = CREDITS_VIEW_TOP;
    const viewBottom = CREDITS_VIEW_BOTTOM;

    const arcadeStyle = (
      size: number,
      color: string,
    ): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: TITLE_LOGO_FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: TITLE_LOGO_OUTLINE,
      strokeThickness: Math.max(1.6, size * 0.22),
      padding: { x: 3, y: 2 },
    });
    const withShadow = (label: Phaser.GameObjects.Text): Phaser.GameObjects.Text =>
      label.setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true);

    overlay.add(
      withShadow(
        this.add
          .text(VIEW_W / 2, 16, fr.credits.title, arcadeStyle(15, '#ffd95e'))
          .setOrigin(0.5),
      ),
    );
    overlay.add(
      this.add
        .text(VIEW_W / 2, VIEW_H - 9, fr.credits.hint, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          fontStyle: 'bold',
          color: '#fff6d8',
          stroke: '#0d111a',
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    const content = this.add.container(0, 0);
    overlay.add(content);

    let cursorY = 0;
    const centerText = (
      text: string,
      style: Phaser.Types.GameObjects.Text.TextStyle,
      gapBefore = 0,
      gapAfter = 0,
    ): Phaser.GameObjects.Text => {
      cursorY += gapBefore;
      const label = this.add.text(VIEW_W / 2, Math.round(cursorY), text, style).setOrigin(0.5, 0);
      content.add(label);
      cursorY += label.displayHeight + gapAfter;
      return label;
    };
    const arcadeText = (
      text: string,
      size: number,
      color: string,
      gapBefore = 0,
      gapAfter = 0,
    ): Phaser.GameObjects.Text => {
      cursorY += gapBefore;
      const label = withShadow(
        this.add
          .text(VIEW_W / 2, Math.round(cursorY), text, arcadeStyle(size, color))
          .setOrigin(0.5, 0),
      );
      content.add(label);
      cursorY += label.displayHeight + gapAfter;
      return label;
    };

    arcadeText(fr.gameTitle, 18, '#ffd95e', 0, 5);
    const tagline = this.add.image(VIEW_W / 2, cursorY + 17, TITLE_TEXTURES.tagline);
    content.add(tagline);
    cursorY += 34 + 12;

    fr.credits.roles.forEach((role, index) => {
      arcadeText(role.title, 11, '#ffd95e', 0, 2);
      centerText(
        role.name,
        { fontFamily: FONT_SANS, fontSize: '8px', color: '#fff6d8' },
        0,
        index === fr.credits.roles.length - 1 ? 12 : 7,
      );
    });

    const heading = (text: string): void => {
      arcadeText(text, 11, '#ffd95e', 2, 5);
    };
    const line = (text: string, color = '#fff6d8'): void => {
      centerText(text, { fontFamily: FONT_SANS, fontSize: '8px', color }, 0, 2);
    };

    heading(fr.credits.charactersHeading);
    for (const entry of buildCreditsCast()) {
      const character = CHARACTERS.find((c) => c.id === entry.id);
      if (!character) continue;
      const rowHeight = character.size[1] * 2 + 12;
      const sprite = this.add
        .sprite(88, Math.round(cursorY + rowHeight - 4), `${character.id}-idle-0`)
        .setOrigin(0.5, 1)
        .setScale(2);
      sprite.play(`${character.id}-idle`);
      content.add(sprite);
      const nameText = withShadow(
        this.add
          .text(128, 0, character.shortName, arcadeStyle(10, NAME_COLOR_BY_GROUP[entry.group]))
          .setOrigin(0, 0),
      );
      const roleText = this.add
        .text(128, 0, character.role, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          color: '#c5ecff',
          wordWrap: { width: 190 },
          lineSpacing: 2,
        })
        .setOrigin(0, 0);
      const blockHeight = nameText.displayHeight + 3 + roleText.displayHeight;
      const textTop = Math.round(cursorY + (rowHeight - blockHeight) / 2);
      nameText.y = textTop;
      roleText.y = textTop + nameText.displayHeight + 3;
      content.add([nameText, roleText]);
      cursorY += rowHeight + 2;
    }

    cursorY += 12;
    heading(fr.credits.graphicsHeading);
    for (const text of fr.credits.graphicsLines) line(text);
    cursorY += 10;
    heading(fr.credits.engineHeading);
    for (const text of fr.credits.engineLines) line(text);
    cursorY += 10;
    heading(fr.credits.thanksHeading);
    for (const text of fr.credits.thanksLines) arcadeText(text, 10, '#ffd95e', 0, 3);
    centerText(
      fr.credits.footer,
      { fontFamily: FONT_SANS, fontSize: '7px', color: '#c5ecff' },
      12,
      14,
    );

    const maskShape = this.make.graphics({}, false);
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRect(4, viewTop, VIEW_W - 8, viewBottom - viewTop);
    const mask = maskShape.createGeometryMask();
    content.setMask(mask);

    this.creditsContent = content;
    this.creditsMask = mask;
    this.creditsMaskShape = maskShape;
    this.creditsStartY = viewBottom;
    this.creditsResetY = viewTop - Math.ceil(cursorY);
    this.creditsScrollY = viewBottom;
    content.y = this.creditsScrollY;
  }
}
