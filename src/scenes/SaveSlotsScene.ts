import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { fadeToScene } from '../ui/sceneTransition';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { ensureBackdropPreview } from '../art/cutsceneThumbs';
import { OPENING_CUTSCENE_ID } from '../cutscenes';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import {
  createDefaultSave,
  loadSave,
  loadSlotStore,
  markStarted,
  startNewGame,
  writeSave,
  writeSlotStore,
  type SaveSlot,
  type SaveSlotStore,
} from '../systems/SaveSystem';
import { nextUnlockedLevel } from '../systems/slotSummary';
import { completedStageCount, stageCount } from '../worldmap/campaign';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { drawPixelPanel } from '../ui/panels';
import { setRoute } from '../ui/routes';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const CARD_W = 116;
const CARD_H = 86;
const CARD_GAP_X = 6;
const CARD_GAP_Y = 2;
const COLS = 3;
const ROWS = 2;
const GRID_X = 12;
const GRID_Y = 27;
const WIN_X = 4;
const WIN_Y = 3;
const WIN_W = 108;
const WIN_H = 44;
const FOOTER_H = 12;
const MODAL_W = 280;
const MODAL_H = 72;
const MAX_NAME_LENGTH = 20;

interface SlotKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
  remove: Phaser.Input.Keyboard.Key[];
  rename: Phaser.Input.Keyboard.Key[];
}

interface SlotCardView {
  index: number;
  baseY: number;
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  frame: Phaser.GameObjects.Graphics;
  preview: Phaser.GameObjects.Image;
  overlays: Phaser.GameObjects.Graphics;
  tag: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  next: Phaser.GameObjects.Text;
  progress: Phaser.GameObjects.Text;
  footer: Phaser.GameObjects.Text;
  active: Phaser.GameObjects.Text;
  remove: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Rectangle;
}

interface NameEdit {
  index: number;
  value: string;
  mode: 'new' | 'rename';
  originalName: string;
}

export class SaveSlotsScene extends Phaser.Scene {
  private store!: SaveSlotStore;
  private keys!: SlotKeys;
  private cards: SlotCardView[] = [];
  private selected = 0;
  private transitioning = false;
  private suppressInputUntil = 0;
  private nameEdit: NameEdit | null = null;
  private deleteConfirm: number | null = null;
  private modal: Phaser.GameObjects.Container | null = null;
  private modalBody: Phaser.GameObjects.Text | null = null;
  private nameKeyListener: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    super(SCENE_KEYS.saveSlots);
  }

  create(): void {
    setRoute('slots');
    this.store = loadSlotStore();
    this.cards = [];
    this.transitioning = false;
    this.nameEdit = null;
    this.deleteConfirm = null;
    this.modal = null;
    this.modalBody = null;
    this.suppressInputUntil = 0;
    this.selected = this.store.activeSlot ?? 0;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.background);
    this.buildBackdrop();
    this.buildHeader();
    this.buildCards();
    this.buildFooter();
    this.setupKeys();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.detachNameListener());
    this.refreshAll();
    this.cameras.main.fadeIn(180, 13, 17, 26);
    this.suppressInputUntil = this.time.now + 180;
  }

  update(): void {
    if (this.transitioning || this.nameEdit || this.time.now < this.suppressInputUntil) return;
    const pressed = justPressedAny;

    if (this.deleteConfirm !== null) {
      if (pressed(this.keys.confirm)) this.confirmDelete();
      else if (pressed(this.keys.back)) this.cancelDelete();
      return;
    }

    if (pressed(this.keys.back)) {
      this.backToTitle();
      return;
    }
    if (pressed(this.keys.confirm)) {
      this.activateSelected();
      return;
    }
    if (pressed(this.keys.remove)) {
      this.requestDelete(this.selected);
      return;
    }
    if (pressed(this.keys.rename)) {
      if (this.store.slots[this.selected]) this.beginRename(this.selected);
      return;
    }
    const row = Math.floor(this.selected / COLS);
    const col = this.selected % COLS;
    if (pressed(this.keys.left)) {
      this.select(row * COLS + ((col + COLS - 1) % COLS));
      return;
    }
    if (pressed(this.keys.right)) {
      this.select(row * COLS + ((col + 1) % COLS));
      return;
    }
    if (pressed(this.keys.up)) {
      this.select(((row + ROWS - 1) % ROWS) * COLS + col);
      return;
    }
    if (pressed(this.keys.down)) {
      this.select(((row + 1) % ROWS) * COLS + col);
    }
  }

  private buildBackdrop(): void {
    this.add.image(0, 0, 'bg-campus-sky').setOrigin(0, 0).setDepth(-20);
    this.add.image(0, 0, 'bg-campus-far').setOrigin(0, 0).setDepth(-15);
    this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.ink, 0.78)
      .setOrigin(0, 0)
      .setDepth(-5);
  }

  private buildHeader(): void {
    this.add
      .text(12, 11, fr.saveSlots.title, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 2.2,
        padding: { x: 3, y: 2 },
      })
      .setOrigin(0, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true)
      .setDepth(51);

    this.add
      .text(VIEW_W - 12, 11, fr.saveSlots.subtitle, {
        fontFamily: FONT_SANS,
        fontSize: '6.5px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.hint,
      })
      .setOrigin(1, 0.5)
      .setDepth(51);

    this.add
      .rectangle(VIEW_W / 2, 21, VIEW_W - 24, 1, UI_COLORS.gold, 0.35)
      .setOrigin(0.5)
      .setDepth(50);
  }

  private buildCards(): void {
    for (let index = 0; index < 6; index++) {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const x = GRID_X + col * (CARD_W + CARD_GAP_X);
      const y = GRID_Y + row * (CARD_H + CARD_GAP_Y);
      this.cards.push(this.createCard(index, x, y));
    }
  }

  private createCard(index: number, x: number, y: number): SlotCardView {
    const container = this.add.container(x, y).setDepth(5 + index);
    const glow = this.add.graphics();
    glow.fillStyle(UI_COLORS.gold, 1);
    glow.fillRoundedRect(-3, -3, CARD_W + 6, CARD_H + 6, 7);
    glow.setVisible(false);
    this.tweens.add({
      targets: glow,
      alpha: { from: 0.18, to: 0.5 },
      duration: 560,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    container.add(glow);
    const frame = this.add.graphics();
    container.add(frame);

    const initialPreview = nextUnlockedLevel([]);
    const preview = this.add
      .image(WIN_X, WIN_Y, ensureBackdropPreview(this, initialPreview.backdropKey, WIN_W, WIN_H))
      .setOrigin(0, 0)
      .setDisplaySize(WIN_W, WIN_H);
    container.add(preview);

    const overlays = this.add.graphics();
    container.add(overlays);

    const zone = this.add
      .rectangle(0, 0, CARD_W, CARD_H, UI_COLORS.black, 0)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
      this.select(index);
    });
    zone.on('pointerdown', () => {
      if (this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
      this.select(index);
      this.activateSelected();
    });
    container.add(zone);

    const tag = this.add
      .text(WIN_X + 6, WIN_Y + 7.5, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0, 0.5);
    const active = this.add
      .text(WIN_X + WIN_W - 6, WIN_Y + 7.5, fr.saveSlots.activeBadge, {
        fontFamily: FONT_SANS,
        fontSize: '5.2px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.success,
      })
      .setOrigin(1, 0.5);
    const name = this.add
      .text(CARD_W / 2, 55, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
      })
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    name.on('pointerover', () => {
      if (this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
      if (!this.store.slots[index]) return;
      this.select(index);
      name.setColor(UI_TEXT_COLORS.gold);
    });
    name.on('pointerout', () => {
      if (this.store.slots[index]) name.setColor(UI_TEXT_COLORS.cream);
    });
    name.on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData,
      ) => {
        event.stopPropagation();
        if (this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
        if (!this.store.slots[index]) return;
        this.select(index);
        this.beginRename(index);
      },
    );
    const next = this.add
      .text(7, 66, '', {
        fontFamily: FONT_SANS,
        fontSize: '5.8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0, 0.5);
    const progress = this.add
      .text(7, 67.5, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.info,
      })
      .setOrigin(0, 0.5);
    const footer = this.add
      .text(7, 79.5, '', {
        fontFamily: FONT_SANS,
        fontSize: '5.4px',
        color: UI_TEXT_COLORS.muted,
      })
      .setOrigin(0, 0.5);
    const remove = this.add
      .text(CARD_W - 7, 79.5, fr.saveSlots.delete, {
        fontFamily: FONT_SANS,
        fontSize: '5.4px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.danger,
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    remove.on('pointerover', () => remove.setColor(UI_TEXT_COLORS.gold));
    remove.on('pointerout', () => remove.setColor(UI_TEXT_COLORS.danger));
    remove.on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData,
      ) => {
        event.stopPropagation();
        if (this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
        this.select(index);
        this.requestDelete(index);
      },
    );
    container.add([tag, active, name, next, progress, footer, remove]);

    return {
      index,
      baseY: y,
      container,
      glow,
      frame,
      preview,
      overlays,
      tag,
      name,
      next,
      progress,
      footer,
      active,
      remove,
      zone,
    };
  }

  private buildFooter(): void {
    const y = VIEW_H - FOOTER_H;
    const g = this.add.graphics().setDepth(40);
    g.fillStyle(UI_COLORS.ink, 0.9);
    g.fillRect(0, y, VIEW_W, FOOTER_H);
    g.fillStyle(UI_COLORS.gold, 0.35);
    g.fillRect(0, y, VIEW_W, 1);
    this.add
      .text(VIEW_W / 2, y + FOOTER_H / 2, fr.saveSlots.navHint, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
      })
      .setOrigin(0.5)
      .setDepth(41);
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      left: [add('LEFT'), add('A'), add('Q')],
      right: [add('RIGHT'), add('D')],
      up: [add('UP'), add('Z'), add('W')],
      down: [add('DOWN'), add('S')],
      confirm: [add('ENTER'), add('SPACE')],
      back: [add('ESC')],
      remove: [add('DELETE')],
      rename: [add('F2')],
    };
  }

  private select(index: number): void {
    this.selected = Phaser.Math.Clamp(index, 0, 5);
    this.refreshAll();
  }

  private refreshAll(): void {
    for (const card of this.cards) this.refreshCard(card);
  }

  private truncate(text: string, maxChars: number): string {
    return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
  }

  private refreshCard(card: SlotCardView): void {
    const selected = card.index === this.selected;
    const slot = this.store.slots[card.index];
    const previewInfo = nextUnlockedLevel(slot?.save.completedStages ?? []);

    if (slot) {
      card.preview
        .setTexture(ensureBackdropPreview(this, previewInfo.backdropKey, WIN_W, WIN_H))
        .setDisplaySize(WIN_W, WIN_H)
        .setVisible(true);
    } else {
      card.preview.setVisible(false);
    }

    const g = card.frame;
    g.clear();
    g.fillStyle(UI_COLORS.shadow, 0.5);
    g.fillRoundedRect(1.5, 2.5, CARD_W, CARD_H, 6);
    g.fillStyle(UI_COLORS.cardBackground, 1);
    g.fillRoundedRect(0, 0, CARD_W, CARD_H, 6);
    g.fillStyle(UI_COLORS.panelDeep, 1);
    g.fillRoundedRect(WIN_X - 1, WIN_Y - 1, WIN_W + 2, WIN_H + 2, 3);
    if (!slot) {
      g.fillStyle(UI_COLORS.cardPattern, 0.9);
      for (let yy = WIN_Y + 5; yy < WIN_Y + WIN_H - 3; yy += 5.5) {
        for (let xx = WIN_X + 5; xx < WIN_X + WIN_W - 4; xx += 7.5) {
          g.fillRect(xx, yy, 1.4, 1.4);
        }
      }
    }

    const o = card.overlays;
    o.clear();
    if (slot) {
      o.fillStyle(UI_COLORS.panelDeep, 0.88);
      o.fillRoundedRect(WIN_X + 2, WIN_Y + 2, 27, 11, 2.5);
    }
    if (slot && this.store.activeSlot === card.index) {
      const badgeW = card.active.displayWidth + 6;
      o.fillStyle(UI_COLORS.panelDeep, 0.88);
      o.fillRoundedRect(WIN_X + WIN_W - 3 - badgeW, WIN_Y + 2, badgeW, 11, 2.5);
    }
    o.lineStyle(1, selected ? UI_COLORS.gold : UI_COLORS.cardBorder, selected ? 1 : 0.9);
    o.strokeRoundedRect(0.9, 0.9, CARD_W - 1.8, CARD_H - 1.8, 6);
    if (slot) {
      o.lineStyle(1, selected ? UI_COLORS.gold : UI_COLORS.previewBorder, 0.75);
      o.strokeRoundedRect(WIN_X, WIN_Y, WIN_W, WIN_H, 2.5);
    } else {
      o.lineStyle(1.2, selected ? UI_COLORS.gold : UI_COLORS.previewBorderMuted, selected ? 0.95 : 0.8);
      o.strokeRoundedRect(WIN_X, WIN_Y, WIN_W, WIN_H, 2.5);
      const cx = WIN_X + WIN_W / 2;
      const cy = WIN_Y + WIN_H / 2;
      const emptyAccent = selected ? UI_COLORS.gold : UI_COLORS.mutedBlue;
      o.lineStyle(1.6, emptyAccent, 0.95);
      o.strokeCircle(cx, cy, 8);
      o.fillStyle(emptyAccent, 0.95);
      o.fillRect(cx - 1, cy - 5, 2, 10);
      o.fillRect(cx - 5, cy - 1, 10, 2);
    }

    card.glow.setVisible(selected);
    const targetY = card.baseY - (selected ? 2 : 0);
    if (card.container.y !== targetY) {
      this.tweens.killTweensOf(card.container);
      this.tweens.add({
        targets: card.container,
        y: targetY,
        duration: 110,
        ease: 'Quad.out',
      });
    }
    card.container.setDepth(selected ? 30 : 5 + card.index);
    card.active.setVisible(!!slot && this.store.activeSlot === card.index);

    if (card.name.input) card.name.input.enabled = !!slot;

    if (!slot) {
      card.tag.setVisible(false);
      card.name.setText(fr.saveSlots.empty).setColor(selected ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.mutedLight);
      card.next.setVisible(false);
      card.progress
        .setVisible(true)
        .setText(fr.saveSlots.emptyHint)
        .setColor(UI_TEXT_COLORS.yellowPastel);
      card.footer.setVisible(false);
      card.remove.setVisible(false);
      return;
    }

    const done = completedStageCount(slot.save.completedStages);
    card.tag
      .setVisible(true)
      .setText(fr.saveSlots.progress(done, stageCount()))
      .setColor(selected ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.cream);
    card.name.setText(this.truncate(slot.name, 18)).setColor(UI_TEXT_COLORS.cream);
    card.next
      .setVisible(true)
      .setText(
        previewInfo.ending
          ? fr.saveSlots.endingLevel(previewInfo.name)
          : fr.saveSlots.nextLevel(previewInfo.name),
      )
      .setColor(UI_TEXT_COLORS.yellowPastel);
    card.progress.setVisible(false);
    card.footer.setText(fr.saveSlots.playHint).setVisible(true);
    card.remove.setVisible(true);
  }

  private activateSelected(): void {
    const slot = this.store.slots[this.selected];
    if (slot) this.playExistingSlot(this.selected, slot);
    else this.beginNameEdit(this.selected);
  }

  private playExistingSlot(index: number, slot: SaveSlot): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.store.activeSlot = index;
    writeSlotStore(this.store);
    writeSave(markStarted(slot.save));
    this.leaveToWorldMap(false);
  }

  private leaveToWorldMap(withIntro: boolean): void {
    setRoute('map');
    this.cameras.main.fadeOut(190, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (withIntro) {
        this.scene.start(SCENE_KEYS.cutscene, {
          cutsceneId: OPENING_CUTSCENE_ID,
          nextScene: SCENE_KEYS.worldMap,
        });
      } else {
        this.scene.start(SCENE_KEYS.worldMap);
      }
    });
  }

  private beginNameEdit(index: number): void {
    const defaultName = fr.saveSlots.namePlaceholder(index + 1);
    this.nameEdit = { index, value: '', mode: 'new', originalName: '' };
    this.buildModal(fr.saveSlots.nameTitle(index + 1), fr.saveSlots.nameHint);
    this.updateNameModal(defaultName);
    this.attachNameListener();
  }

  private beginRename(index: number): void {
    const slot = this.store.slots[index];
    if (!slot || this.transitioning || this.nameEdit || this.deleteConfirm !== null) return;
    this.nameEdit = { index, value: '', mode: 'rename', originalName: slot.name };
    this.buildModal(fr.saveSlots.renameTitle(index + 1), fr.saveSlots.nameHint);
    this.updateNameModal(slot.name);
    this.attachNameListener();
  }

  private updateNameModal(placeholder: string): void {
    if (!this.modalBody || !this.nameEdit) return;
    const hasValue = this.nameEdit.value.length > 0;
    this.modalBody
      .setText(`${hasValue ? this.nameEdit.value : placeholder}▌`)
      .setColor(hasValue ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.muted);
  }

  private attachNameListener(): void {
    this.detachNameListener();
    this.nameKeyListener = (event: KeyboardEvent) => {
      if (!this.nameEdit) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.cancelNameEdit();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.confirmNameEdit();
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.nameEdit.value = this.nameEdit.value.slice(0, -1);
        this.updateNameModal(this.nameEditPlaceholder(this.nameEdit));
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1 || this.nameEdit.value.length >= MAX_NAME_LENGTH) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.nameEdit.value += event.key;
      this.updateNameModal(this.nameEditPlaceholder(this.nameEdit));
    };
    window.addEventListener('keydown', this.nameKeyListener, true);
  }

  private nameEditPlaceholder(edit: NameEdit): string {
    return edit.mode === 'rename'
      ? edit.originalName
      : fr.saveSlots.namePlaceholder(edit.index + 1);
  }

  private detachNameListener(): void {
    if (this.nameKeyListener) {
      window.removeEventListener('keydown', this.nameKeyListener, true);
      this.nameKeyListener = null;
    }
  }

  private cancelNameEdit(): void {
    this.nameEdit = null;
    this.detachNameListener();
    this.closeModal();
    this.suppressInputUntil = this.time.now + 160;
  }

  private confirmNameEdit(): void {
    const edit = this.nameEdit;
    if (!edit) return;
    const fallback =
      edit.mode === 'rename'
        ? edit.originalName
        : fr.saveSlots.namePlaceholder(edit.index + 1);
    const name = (edit.value.trim() || fallback).slice(0, 24);
    this.nameEdit = null;
    this.detachNameListener();
    this.closeModal();
    this.suppressInputUntil = this.time.now + 160;

    if (edit.mode === 'rename') {
      const slot = this.store.slots[edit.index];
      if (slot) {
        this.store.slots[edit.index] = { ...slot, name, updatedAt: Date.now() };
        writeSlotStore(this.store);
      }
      this.refreshAll();
      return;
    }

    const base =
      this.store.activeSlot !== null && this.store.slots[this.store.activeSlot]
        ? this.store.slots[this.store.activeSlot]!.save
        : loadSave();
    const fresh = startNewGame(base);
    this.store.slots[edit.index] = { name: name.slice(0, 24), save: fresh, updatedAt: Date.now() };
    this.store.activeSlot = edit.index;
    writeSlotStore(this.store);
    writeSave(fresh);
    this.transitioning = true;
    this.leaveToWorldMap(true);
  }

  private requestDelete(index: number): void {
    const slot = this.store.slots[index];
    if (!slot || this.transitioning || this.deleteConfirm !== null) return;
    this.deleteConfirm = index;
    this.buildModal(
      fr.saveSlots.deleteTitle(index + 1),
      `${fr.saveSlots.deleteBody(slot.name)}\n${fr.saveSlots.deleteConfirm}`,
    );
  }

  private cancelDelete(): void {
    this.deleteConfirm = null;
    this.closeModal();
    this.suppressInputUntil = this.time.now + 160;
  }

  private confirmDelete(): void {
    const index = this.deleteConfirm;
    if (index === null) return;
    this.deleteConfirm = null;
    this.closeModal();
    const wasActive = this.store.activeSlot === index;
    this.store.slots[index] = null;
    if (wasActive) this.store.activeSlot = null;
    writeSlotStore(this.store);
    if (wasActive) {
      const current = loadSave();
      const fresh = createDefaultSave();
      fresh.settings = {
        ...current.settings,
        keyBindings: { ...current.settings.keyBindings },
      };
      writeSave(fresh);
    }
    this.suppressInputUntil = this.time.now + 160;
    this.refreshAll();
  }

  private buildModal(title: string, body: string): void {
    this.closeModal();
    const x = (VIEW_W - MODAL_W) / 2;
    const y = (VIEW_H - MODAL_H) / 2;
    const container = this.add.container(0, 0).setDepth(60);
    const dim = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.shadow, 0.62)
      .setOrigin(0, 0);
    const panel = this.add.graphics();
    drawPixelPanel(panel, x, y, MODAL_W, MODAL_H);
    const titleText = this.add
      .text(VIEW_W / 2, y + 13, title, {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        align: 'center',
      })
      .setOrigin(0.5);
    this.modalBody = this.add
      .text(VIEW_W / 2, y + 39, body, {
        fontFamily: FONT_SANS,
        fontSize: '6.5px',
        color: UI_TEXT_COLORS.cream,
        align: 'center',
        wordWrap: { width: MODAL_W - 20 },
        lineSpacing: 3,
      })
      .setOrigin(0.5);
    container.add([dim, panel, titleText, this.modalBody]);
    this.modal = container;
  }

  private closeModal(): void {
    this.modal?.destroy(true);
    this.modal = null;
    this.modalBody = null;
  }

  private backToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.detachNameListener();
    fadeToScene(this, SCENE_KEYS.title, { route: 'menu' });
  }
}
