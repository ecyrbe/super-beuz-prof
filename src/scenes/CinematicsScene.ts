import Phaser from 'phaser';
import { ensureCutsceneThumbnail } from '../art/cutsceneThumbs';
import { TILESET_PALETTES } from '../art/levelTiles';
import { VIEW_H, VIEW_W } from '../config/constants';
import {
  buildFilmPlaylist,
  inferSeenCutscenesFromProgress,
  listCinematicCards,
  type CinematicCard,
  type CinematicKind,
} from '../cutscenes/gallery';
import { fr } from '../i18n/fr';
import { loadSave, writeSave, type SaveData } from '../systems/SaveSystem';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { setRoute } from '../ui/routes';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const CARD_W = 84;
const CARD_H = 46;
const COLS = 4;
const GAP_X = 7;
const GAP_Y = 6;
const GRID_TOP = 26;
const GRID_BOTTOM = 182;
const ROW_PAD_TOP = 5;
const WIN_X = 5;
const WIN_Y = 4;
const WIN_W = 74;
const WIN_H = 28;
const PLATE_Y = 5.8;
const PLATE_H = 7.6;
const PLATE_RIGHT = 78.8;
const NUMBER_PLATE_W = 22;
const WHEEL_SCROLL_FACTOR = 0.3;

interface CardView {
  entry: CinematicCard;
  index: number;
  baseY: number;
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  frame: Phaser.GameObjects.Graphics;
  thumb: Phaser.GameObjects.Image;
  sheen: Phaser.GameObjects.Graphics;
  overlay: Phaser.GameObjects.Graphics;
  lock: Phaser.GameObjects.Graphics;
  number: Phaser.GameObjects.Text;
  badge: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
}

interface CinematicData {
  focusId?: string;
}

interface CinematicKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  film: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

function hexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function orderLabel(order: number): string {
  return `N°${String(order).padStart(2, '0')}`;
}

function badgeWidth(kind: CinematicKind): number {
  return kind === 'opening' || kind === 'ending' ? 28 : 21;
}

function badgeColor(kind: CinematicKind): string {
  if (kind === 'intro') return '#7ef0e4';
  if (kind === 'outro') return '#ff9ab8';
  return '#ffd95e';
}

export class CinematicsScene extends Phaser.Scene {
  private save!: SaveData;
  private cards: CinematicCard[] = [];
  private views: CardView[] = [];
  private seen = new Set<string>();
  private selected = 0;
  private keys!: CinematicKeys;
  private transitioning = false;
  private progressText!: Phaser.GameObjects.Text;
  private filmButton!: Phaser.GameObjects.Text;
  private detailTitle!: Phaser.GameObjects.Text;
  private detailInfo!: Phaser.GameObjects.Text;
  private gridMask!: Phaser.Display.Masks.GeometryMask;
  private scrollBar!: Phaser.GameObjects.Graphics;
  private scrollY = 0;
  private minScroll = 0;
  private contentBottom = GRID_TOP;
  private wheelAccum = 0;

  constructor() {
    super('CinematicsScene');
  }

  create(data: CinematicData = {}): void {
    setRoute('cutscenes');
    this.save = loadSave();
    this.mergeLegacySeen();
    this.cards = listCinematicCards();
    this.views = [];
    this.transitioning = false;
    this.scrollY = 0;
    this.minScroll = 0;
    this.wheelAccum = 0;
    this.selected = this.initialSelection(data.focusId);

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor('#151a26');
    this.buildBackdrop();
    this.buildHeader();
    this.buildCards();
    this.buildFooter();
    this.setupKeys();
    this.ensureSelectedVisible();
    this.refreshAll();
    this.cameras.main.fadeIn(180, 13, 17, 26);
  }

  update(): void {
    if (this.transitioning) return;
    const pressed = (list: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      list.some((key) => Phaser.Input.Keyboard.JustDown(key));
    const row = Math.floor(this.selected / COLS);
    const col = this.selected % COLS;
    const rowCount = Math.ceil(this.cards.length / COLS);

    if (pressed(this.keys.back)) {
      this.backToTitle();
      return;
    }
    if (pressed(this.keys.film)) {
      this.startFilm();
      return;
    }
    if (pressed(this.keys.confirm)) {
      this.playSelected();
      return;
    }
    if (pressed(this.keys.left)) {
      this.select(row * COLS + ((col - 1 + COLS) % COLS));
      return;
    }
    if (pressed(this.keys.right)) {
      this.select(row * COLS + ((col + 1) % COLS));
      return;
    }
    if (pressed(this.keys.up)) {
      this.select(((row - 1 + rowCount) % rowCount) * COLS + col);
      return;
    }
    if (pressed(this.keys.down)) {
      this.select(((row + 1) % rowCount) * COLS + col);
    }
  }

  private mergeLegacySeen(): void {
    const inferred = inferSeenCutscenesFromProgress(
      this.save.started,
      this.save.completedStages,
    );
    const missing = inferred.filter((id) => !this.save.seenCutscenes.includes(id));
    if (missing.length > 0) {
      this.save = {
        ...this.save,
        seenCutscenes: [...this.save.seenCutscenes, ...missing],
      };
      writeSave(this.save);
    }
    this.seen = new Set(this.save.seenCutscenes);
  }

  private initialSelection(focusId: string | undefined): number {
    if (focusId) {
      const focused = this.cards.findIndex((card) => card.id === focusId);
      if (focused >= 0) return focused;
    }
    for (let i = this.cards.length - 1; i >= 0; i--) {
      if (this.seen.has(this.cards[i].id)) return i;
    }
    return 0;
  }

  private buildBackdrop(): void {
    this.add.image(0, 0, 'bg-campus-sky').setOrigin(0, 0).setDepth(-20);
    this.add.image(0, 0, 'bg-campus-far').setOrigin(0, 0).setDepth(-15);
    this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, 0x0d111a, 0.72)
      .setOrigin(0, 0)
      .setDepth(-5);
  }

  private buildHeader(): void {
    this.add
      .text(8, 12, fr.cinematics.title, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd95e',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 2.2,
        padding: { x: 3, y: 2 },
      })
      .setOrigin(0, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true)
      .setDepth(51);

    this.filmButton = this.add
      .text(VIEW_W / 2, 12, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6.2px',
        fontStyle: 'bold',
        color: '#ffd95e',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.6,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, '#05070d', 0, true, true)
      .setDepth(52)
      .setInteractive({ useHandCursor: true });
    this.filmButton.on('pointerover', () => {
      if (this.transitioning) return;
      if (this.unlockedIds().length > 0) this.filmButton.setColor('#fff6d8');
    });
    this.filmButton.on('pointerout', () => this.refreshFilmButton());
    this.filmButton.on('pointerdown', () => this.startFilm());

    this.progressText = this.add
      .text(VIEW_W - 8, 12, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.8,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(1, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true)
      .setDepth(51);

    this.add
      .rectangle(VIEW_W / 2, 21, VIEW_W - 16, 1, 0xffd95e, 0.35)
      .setOrigin(0.5)
      .setDepth(50);
  }

  private buildCards(): void {
    const total = COLS * CARD_W + (COLS - 1) * GAP_X;
    const gridX = Math.round((VIEW_W - total) / 2);
    const maskShape = this.make.graphics({}, false);
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRect(0, GRID_TOP, VIEW_W, GRID_BOTTOM - GRID_TOP);
    this.gridMask = maskShape.createGeometryMask();

    this.cards.forEach((entry, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const x = gridX + col * (CARD_W + GAP_X);
      const y = GRID_TOP + ROW_PAD_TOP + row * (CARD_H + GAP_Y);
      const view = this.createCard(entry, index, x, y);
      view.container.setMask(this.gridMask);
      this.views.push(view);
    });

    const rows = Math.ceil(this.cards.length / COLS);
    const rowStep = CARD_H + GAP_Y;
    const visibleRows = Math.max(1, Math.floor((GRID_BOTTOM - GRID_TOP) / rowStep));
    const lastBaseY = GRID_TOP + ROW_PAD_TOP + Math.max(0, rows - 1) * rowStep;
    this.contentBottom = lastBaseY + CARD_H;
    this.minScroll = -Math.max(0, rows - visibleRows) * rowStep;
    this.scrollBar = this.add.graphics().setDepth(48);
  }

  private createCard(
    entry: CinematicCard,
    index: number,
    x: number,
    y: number,
  ): CardView {
    const thumbKey = ensureCutsceneThumbnail(this, entry.backdrop);
    const container = this.add.container(x, y).setDepth(5 + index);

    const glow = this.add.graphics();
    glow.fillStyle(0xffd95e, 1);
    glow.fillRoundedRect(-3, -3, CARD_W + 6, CARD_H + 6, 5.5);
    glow.setVisible(false);
    this.tweens.add({
      targets: glow,
      alpha: { from: 0.18, to: 0.5 },
      duration: 560,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const frame = this.add.graphics();

    const thumb = this.add
      .image(WIN_X, WIN_Y, thumbKey)
      .setOrigin(0, 0)
      .setDisplaySize(WIN_W, WIN_H);

    const sheen = this.add.graphics();
    sheen.fillStyle(0xffffff, 1);
    sheen.fillTriangle(24, WIN_Y + 1, 38, WIN_Y + 1, 12, WIN_Y + WIN_H - 1);
    sheen.fillTriangle(48, WIN_Y + 1, 56, WIN_Y + 1, 32, WIN_Y + WIN_H - 1);
    sheen.setAlpha(0.12).setVisible(false);
    this.tweens.add({
      targets: sheen,
      alpha: { from: 0.08, to: 0.3 },
      duration: 820,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const overlay = this.add.graphics();

    const lock = this.add.graphics();
    this.drawLock(lock);
    lock.setVisible(false);

    const number = this.add
      .text(7.5, PLATE_Y + PLATE_H / 2, orderLabel(entry.order), {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6.2px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.3,
        padding: { x: 1, y: 0 },
      })
      .setOrigin(0, 0.5)
      .setShadow(1, 1, '#05070d', 0, true, true);

    const badge = this.add
      .text(PLATE_RIGHT - badgeWidth(entry.kind) / 2, PLATE_Y + PLATE_H / 2, entry.badge, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5.4px',
        fontStyle: 'bold',
        color: badgeColor(entry.kind),
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.2,
        padding: { x: 1, y: 0 },
      })
      .setOrigin(0.5, 0.5);

    const name = this.add
      .text(CARD_W / 2, 39.5, entry.cardTitle, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6.8px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 1, y: 0 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, '#05070d', 0, true, true);

    const zone = this.add
      .zone(CARD_W / 2, CARD_H / 2, CARD_W, CARD_H)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (!this.transitioning) this.select(index);
    });
    zone.on('pointerdown', () => {
      if (this.transitioning) return;
      this.select(index);
      this.playSelected();
    });

    container.add([
      glow,
      frame,
      thumb,
      sheen,
      overlay,
      lock,
      number,
      badge,
      name,
      zone,
    ]);
    return {
      entry,
      index,
      baseY: y,
      container,
      glow,
      frame,
      thumb,
      sheen,
      overlay,
      lock,
      number,
      badge,
      name,
    };
  }

  private drawLock(lock: Phaser.GameObjects.Graphics): void {
    const cx = CARD_W / 2;
    const cy = WIN_Y + WIN_H / 2;
    lock.clear();
    lock.fillStyle(0x0f1422, 0.8);
    lock.fillCircle(cx, cy, 9.5);
    lock.fillStyle(0xffd95e, 1);
    lock.fillRoundedRect(cx - 5.8, cy - 0.9, 11.6, 9.2, 2.2);
    lock.fillRect(cx - 4.4, cy - 7.8, 2.4, 7.5);
    lock.fillRect(cx + 2, cy - 7.8, 2.4, 7.5);
    lock.fillRect(cx - 2, cy - 9.9, 4, 2.5);
    lock.fillStyle(0x1f1830, 1);
    lock.fillCircle(cx, cy + 2.4, 1.6);
    lock.fillRect(cx - 0.9, cy + 3, 1.8, 3.2);
  }

  private drawCardFrame(view: CardView, selected: boolean, unlocked: boolean): void {
    const palette = TILESET_PALETTES[view.entry.theme];
    const accent = hexColor(palette.platform);
    const accentTop = hexColor(palette.platformTop);
    const edge = hexColor(palette.platformEdge);
    const g = view.frame;
    const border = selected ? 0xffd95e : unlocked ? accent : 0x3d4966;

    g.clear();
    g.fillStyle(0x05070d, 0.42);
    g.fillRoundedRect(1.5, 2, CARD_W, CARD_H, 5.5);
    g.fillStyle(0x0f1320, 1);
    g.fillRoundedRect(0, 0, CARD_W, CARD_H, 5.5);
    g.fillStyle(unlocked ? 0x1a2236 : 0x151b29, 1);
    g.fillRoundedRect(3, 3, CARD_W - 6, CARD_H - 6, 4);

    if (unlocked) {
      g.fillStyle(accentTop, 1);
      g.fillRoundedRect(WIN_X, WIN_Y, WIN_W, WIN_H, {
        tl: 3.2,
        tr: 3.2,
        bl: 0,
        br: 0,
      });
    } else {
      g.fillStyle(0x222b42, 1);
      g.fillRoundedRect(WIN_X, WIN_Y, WIN_W, WIN_H, {
        tl: 3.2,
        tr: 3.2,
        bl: 0,
        br: 0,
      });
      g.fillStyle(0x2c3853, 0.8);
      g.fillCircle(CARD_W / 2, WIN_Y + WIN_H / 2, 14.5);
      g.fillStyle(0x3a4765, 0.7);
      for (let yy = WIN_Y + 3; yy <= WIN_Y + WIN_H - 3; yy += 5.5) {
        for (let xx = WIN_X + 4; xx <= WIN_X + WIN_W - 4; xx += 9) {
          g.fillRect(xx, yy, 1.8, 1.8);
        }
      }
    }

    g.fillStyle(0x0f1422, 1);
    g.fillRoundedRect(3, WIN_Y + WIN_H, CARD_W - 6, CARD_H - 3 - (WIN_Y + WIN_H), {
      tl: 0,
      tr: 0,
      bl: 4,
      br: 4,
    });
    g.fillStyle(unlocked ? accent : 0x34405a, 1);
    g.fillRect(5, WIN_Y + WIN_H, CARD_W - 10, 1.2);

    const o = view.overlay;
    o.clear();
    o.lineStyle(2, border, 1);
    o.strokeRoundedRect(1.4, 1.4, CARD_W - 2.8, CARD_H - 2.8, 4.8);
    if (unlocked) {
      o.lineStyle(1, edge, 0.7);
      o.strokeRoundedRect(WIN_X + 0.45, WIN_Y + 0.45, WIN_W - 0.9, WIN_H - 0.9, 2.8);
    }
    if (selected) {
      o.lineStyle(1, 0xfff6d8, 0.58);
      o.strokeRoundedRect(4.5, 4.5, CARD_W - 9, CARD_H - 9, 2.8);
    }
    o.fillStyle(0x0f1422, 0.86);
    o.fillRoundedRect(7, PLATE_Y, NUMBER_PLATE_W, PLATE_H, 2.2);
    if (unlocked) {
      const bw = badgeWidth(view.entry.kind);
      o.fillStyle(0x0f1422, 0.86);
      o.fillRoundedRect(PLATE_RIGHT - bw, PLATE_Y, bw, PLATE_H, 2.2);
    }
  }

  private buildFooter(): void {
    const panelY = 185;
    this.add
      .rectangle(0, panelY, VIEW_W, VIEW_H - panelY, 0x0d111a, 0.92)
      .setOrigin(0, 0)
      .setDepth(44);
    this.add
      .rectangle(VIEW_W / 2, panelY, VIEW_W - 16, 1, 0xffd95e, 0.45)
      .setOrigin(0.5, 0)
      .setDepth(46);

    this.detailTitle = this.add
      .text(VIEW_W / 2, panelY + 1, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#ffd95e',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 1, y: 0 },
        align: 'center',
        wordWrap: { width: VIEW_W - 16 },
      })
      .setOrigin(0.5, 0)
      .setShadow(1, 1, '#170d28', 0, true, true)
      .setDepth(50);

    this.detailInfo = this.add
      .text(VIEW_W / 2, panelY + 10, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5.4px',
        fontStyle: 'bold',
        color: '#c5ecff',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.2,
        padding: { x: 1, y: 0 },
        align: 'center',
        lineSpacing: 0,
        wordWrap: { width: VIEW_W - 14 },
      })
      .setOrigin(0.5, 0)
      .setShadow(1, 1, '#170d28', 0, true, true)
      .setDepth(50);

    this.add
      .text(VIEW_W / 2, VIEW_H - 4.5, fr.cinematics.navHint, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5.4px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.2,
        padding: { x: 1, y: 0 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, '#170d28', 0, true, true)
      .setDepth(50);
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      up: [add('UP'), add('W'), add('Z')],
      down: [add('DOWN'), add('S')],
      confirm: [add('ENTER'), add('SPACE')],
      film: [add('F')],
      back: [add('ESC'), add('BACKSPACE')],
    };
    this.input.on(
      'wheel',
      (_pointer: Phaser.Input.Pointer, _objects: unknown[], _dx: number, dy: number) => {
        if (this.transitioning || dy === 0) return;
        const rowStep = CARD_H + GAP_Y;
        this.wheelAccum += -dy * WHEEL_SCROLL_FACTOR;
        if (Math.abs(this.wheelAccum) >= rowStep / 2) {
          this.scrollBy(Math.sign(this.wheelAccum) * rowStep);
          this.wheelAccum = 0;
        }
      },
    );
  }

  private unlockedIds(): string[] {
    return buildFilmPlaylist(this.cards, this.seen);
  }

  private refreshFilmButton(): void {
    const count = this.unlockedIds().length;
    this.filmButton.setText(fr.cinematics.filmButton(count));
    this.filmButton.setColor(count > 0 ? '#ffd95e' : '#8b86a8');
  }

  private startFilm(): void {
    if (this.transitioning) return;
    const playlist = this.unlockedIds();
    if (playlist.length === 0) {
      const toast = this.add
        .text(VIEW_W / 2, 160, fr.cinematics.filmEmpty, {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: '6.5px',
          fontStyle: 'bold',
          color: '#2b2140',
          backgroundColor: '#ffd95e',
          padding: { x: 5, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(80);
      this.tweens.add({
        targets: toast,
        alpha: 0,
        delay: 1800,
        duration: 350,
        onComplete: () => toast.destroy(),
      });
      return;
    }
    this.transitioning = true;
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('CutsceneScene', {
        cutsceneId: playlist[0],
        filmPlaylist: playlist,
        filmIndex: 0,
        nextScene: 'CinematicsScene',
        nextSceneData: { focusId: playlist[playlist.length - 1] },
      });
    });
  }

  private select(index: number): void {
    this.selected = Phaser.Math.Clamp(index, 0, this.cards.length - 1);
    this.ensureSelectedVisible();
    this.refreshAll();
  }

  private ensureSelectedVisible(): void {
    const rowStep = CARD_H + GAP_Y;
    const totalRows = Math.ceil(this.cards.length / COLS);
    const visibleRows = Math.max(1, Math.floor((GRID_BOTTOM - GRID_TOP) / rowStep));
    const maxScrollRow = Math.max(0, totalRows - visibleRows);
    const row = Math.floor(this.selected / COLS);
    let topRow = Math.round(-this.scrollY / rowStep);
    if (row < topRow) topRow = row;
    else if (row >= topRow + visibleRows) topRow = row - visibleRows + 1;
    topRow = Phaser.Math.Clamp(topRow, 0, maxScrollRow);
    this.scrollY = -topRow * rowStep;
  }

  private scrollBy(delta: number): void {
    if (this.minScroll >= 0) return;
    const rowStep = CARD_H + GAP_Y;
    const next = Phaser.Math.Clamp(this.scrollY + delta, this.minScroll, 0);
    const snapped = Phaser.Math.Clamp(Math.round(next / rowStep) * rowStep, this.minScroll, 0);
    if (snapped === this.scrollY) return;
    this.scrollY = snapped;
    this.applyScrollPositions();
    this.drawScrollbar();
  }

  private applyScrollPositions(): void {
    this.views.forEach((view, index) => {
      const targetY = view.baseY + this.scrollY - (index === this.selected ? 2 : 0);
      if (view.container.y !== targetY) {
        this.tweens.killTweensOf(view.container);
        view.container.setY(targetY);
      }
    });
  }

  private drawScrollbar(): void {
    const g = this.scrollBar;
    if (!g) return;
    g.clear();
    if (this.minScroll >= 0) return;
    const trackX = VIEW_W - 5;
    const trackY = GRID_TOP + 2;
    const trackH = GRID_BOTTOM - GRID_TOP - 4;
    const firstTop = GRID_TOP + ROW_PAD_TOP;
    const contentH = Math.max(1, this.contentBottom - firstTop);
    const thumbH = Math.max(16, (trackH * trackH) / contentH);
    const progress = -this.scrollY / -this.minScroll;
    const thumbY = trackY + (trackH - thumbH) * Phaser.Math.Clamp(progress, 0, 1);
    g.fillStyle(0x0f1422, 0.72);
    g.fillRoundedRect(trackX, trackY, 3, trackH, 1.5);
    g.fillStyle(0xffd95e, 0.9);
    g.fillRoundedRect(trackX, thumbY, 3, thumbH, 1.5);
  }

  private playSelected(): void {
    if (this.transitioning) return;
    const card = this.cards[this.selected];
    if (!card) return;
    if (!this.seen.has(card.id)) {
      const view = this.views[this.selected];
      if (view) {
        const baseX = view.container.x;
        this.tweens.add({
          targets: view.container,
          x: baseX + 2,
          duration: 50,
          yoyo: true,
          repeat: 2,
          onComplete: () => view.container.setX(baseX),
        });
      }
      return;
    }
    this.transitioning = true;
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('CutsceneScene', {
        cutsceneId: card.id,
        nextScene: 'CinematicsScene',
        nextSceneData: { focusId: card.id },
      });
    });
  }

  private refreshAll(): void {
    const seenCount = this.unlockedIds().length;
    this.progressText.setText(fr.cinematics.progress(seenCount, this.cards.length));
    this.refreshFilmButton();
    this.views.forEach((view, index) => this.refreshCard(view, index));
    this.refreshDetail();
    this.drawScrollbar();
  }

  private refreshCard(view: CardView, index: number): void {
    const isUnlocked = this.seen.has(view.entry.id);
    const isSelected = index === this.selected;

    this.drawCardFrame(view, isSelected, isUnlocked);
    view.glow.setVisible(isSelected);
    view.sheen.setVisible(isSelected && isUnlocked);
    view.thumb.setVisible(isUnlocked);
    view.lock.setVisible(!isUnlocked);
    view.badge.setVisible(isUnlocked);
    view.number.setColor(isUnlocked ? '#fff6d8' : '#cfd6e8');
    view.name.setText(isUnlocked ? view.entry.cardTitle : '???');
    view.name.setColor(
      isSelected ? '#ffd95e' : isUnlocked ? '#fff6d8' : '#8f9ab5',
    );

    const targetY = view.baseY + this.scrollY - (isSelected ? 2 : 0);
    if (view.container.y !== targetY) {
      this.tweens.killTweensOf(view.container);
      this.tweens.add({
        targets: view.container,
        y: targetY,
        duration: 110,
        ease: 'Quad.out',
      });
    }
    view.container.setDepth(isSelected ? 30 : 5 + index);
  }

  private refreshDetail(): void {
    const card = this.cards[this.selected];
    if (!card) return;
    if (!this.seen.has(card.id)) {
      this.detailTitle
        .setColor('#9aa3b8')
        .setText(`${orderLabel(card.order)} · ${fr.cinematics.lockedTitle}`);
      this.detailInfo
        .setColor('#c5ecff')
        .setText(`${fr.cinematics.lockedHint} : ${card.actLabel} · ${card.location}`);
      return;
    }
    this.detailTitle.setColor('#ffd95e').setText(`${orderLabel(card.order)} · ${card.label}`);
    this.detailInfo.setColor('#c5ecff').setText(card.info);
  }

  private backToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    setRoute('menu');
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('TitleScene');
    });
  }
}
