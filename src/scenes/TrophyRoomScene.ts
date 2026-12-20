import Phaser from 'phaser';
import { TILESET_PALETTES, type LevelTheme } from '../art/levelTiles';
import { CHARACTERS, type CharacterDef } from '../art/sprites';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import {
  loadSave,
  setSelectedCharacter,
  toggleCheatUnlockAll,
  writeSave,
  type SaveData,
} from '../systems/SaveSystem';
import {
  PLAYABLE_CHARACTER_IDS,
  bossStageForCharacter,
  isCharacterUnlocked,
  unlockedCharacterIds,
  type PlayableCharacterId,
} from '../systems/roster';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { setRoute } from '../ui/routes';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const CARD_W = 48;
const CARD_H = 68;
const CARD_GAP = 6;
const ROW1_Y = 26;
const ROW2_Y = 99;
const ROW1_COUNT = 6;
const WINDOW_X = 4.5;
const WINDOW_Y = 14;
const WINDOW_W = 39;
const WINDOW_H = 38;
const SPRITE_BOTTOM = 51.5;
const CARD_THEME: Readonly<Record<PlayableCharacterId, LevelTheme>> = {
  beuz: 'campus',
  camille: 'wc',
  pierre: 'bank',
  fredo: 'gare',
  math: 'amphi',
  jojo: 'castel',
  gri: 'city',
  alex: 'tower',
  ana: 'datacenter',
  yannick: 'highway',
  blondasse: 'bloc',
};
const CARD_RARITY: Readonly<Record<PlayableCharacterId, number>> = {
  beuz: 3,
  camille: 3,
  pierre: 2,
  fredo: 2,
  math: 2,
  jojo: 2,
  gri: 2,
  alex: 3,
  ana: 3,
  yannick: 3,
  blondasse: 3,
};
const CHEAT_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const;

interface CardView {
  id: PlayableCharacterId;
  index: number;
  baseY: number;
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  frame: Phaser.GameObjects.Graphics;
  sheen: Phaser.GameObjects.Graphics;
  sprite: Phaser.GameObjects.Sprite;
  lock: Phaser.GameObjects.Graphics;
  badge: Phaser.GameObjects.Graphics;
  number: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
}

interface TrophyKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

function characterDef(id: PlayableCharacterId): CharacterDef {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0];
}

function hexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function nodeTitle(stageId: string): string {
  const nodes = fr.worldmap.nodes as Record<string, { title: string }>;
  return nodes[stageId]?.title ?? stageId;
}

function cardNumber(index: number): string {
  return `N°${String(index + 1).padStart(2, '0')}`;
}

export class TrophyRoomScene extends Phaser.Scene {
  private save!: SaveData;
  private keys!: TrophyKeys;
  private views: CardView[] = [];
  private selected = 0;
  private transitioning = false;
  private progressText!: Phaser.GameObjects.Text;
  private cheatBadge!: Phaser.GameObjects.Text;
  private detailText!: Phaser.GameObjects.Text;
  private cheatProgress = 0;
  private suppressInputUntil = 0;

  constructor() {
    super('TrophyRoomScene');
  }

  create(): void {
    setRoute('trophies');
    this.save = loadSave();
    this.views = [];
    this.transitioning = false;
    this.cheatProgress = 0;
    this.suppressInputUntil = 0;
    this.selected = Math.max(
      0,
      PLAYABLE_CHARACTER_IDS.indexOf(this.save.selectedCharacter),
    );

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor('#151a26');
    this.buildBackdrop();
    this.buildHeader();
    this.buildCards();
    this.buildFooter();
    this.setupKeys();
    this.input.keyboard?.on('keydown', this.handleCheatKey, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', this.handleCheatKey, this);
    });
    this.refreshAll();
    this.cameras.main.fadeIn(180, 13, 17, 26);
  }

  update(): void {
    if (this.transitioning || this.time.now < this.suppressInputUntil) return;
    const pressed = (list: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      list.some((key) => Phaser.Input.Keyboard.JustDown(key));
    const count = PLAYABLE_CHARACTER_IDS.length;

    if (pressed(this.keys.back)) {
      this.backToTitle();
      return;
    }
    if (pressed(this.keys.confirm)) {
      this.activate();
      return;
    }
    if (pressed(this.keys.left)) {
      this.select((this.selected - 1 + count) % count);
      return;
    }
    if (pressed(this.keys.right)) {
      this.select((this.selected + 1) % count);
      return;
    }
    if (pressed(this.keys.up)) {
      if (this.selected >= ROW1_COUNT) this.select(this.selected - ROW1_COUNT);
      return;
    }
    if (pressed(this.keys.down)) {
      if (this.selected < ROW1_COUNT) {
        this.select(Math.min(count - 1, this.selected + ROW1_COUNT));
      }
    }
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
      .text(8, 12, fr.trophyRoom.title, {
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

    this.cheatBadge = this.add
      .text(VIEW_W / 2, 12, fr.trophyRoom.cheatInactive, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5.5px',
        fontStyle: 'bold',
        color: '#aeb9d6',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, '#05070d', 0, true, true)
      .setDepth(51);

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
      .rectangle(VIEW_W / 2, 22, VIEW_W - 16, 1, 0xffd95e, 0.35)
      .setOrigin(0.5)
      .setDepth(50);
  }

  private buildCards(): void {
    for (let index = 0; index < PLAYABLE_CHARACTER_IDS.length; index++) {
      const id = PLAYABLE_CHARACTER_IDS[index];
      let x: number;
      let y: number;
      if (index < ROW1_COUNT) {
        const total = ROW1_COUNT * CARD_W + (ROW1_COUNT - 1) * CARD_GAP;
        x = Math.round((VIEW_W - total) / 2) + index * (CARD_W + CARD_GAP);
        y = ROW1_Y;
      } else {
        const col = index - ROW1_COUNT;
        const count = PLAYABLE_CHARACTER_IDS.length - ROW1_COUNT;
        const total = count * CARD_W + (count - 1) * CARD_GAP;
        x = Math.round((VIEW_W - total) / 2) + col * (CARD_W + CARD_GAP);
        y = ROW2_Y;
      }
      this.views.push(this.createCard(id, index, x, y));
    }
  }

  private createCard(
    id: PlayableCharacterId,
    index: number,
    x: number,
    y: number,
  ): CardView {
    const def = characterDef(id);
    const container = this.add.container(x, y).setDepth(5 + index);

    const glow = this.add.graphics();
    glow.fillStyle(0xffd95e, 1);
    glow.fillRoundedRect(-4, -4, CARD_W + 8, CARD_H + 8, 8);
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

    const sheen = this.add.graphics();
    sheen.fillStyle(0xffffff, 1);
    sheen.fillTriangle(
      WINDOW_X + 7,
      WINDOW_Y + 0.5,
      WINDOW_X + 15,
      WINDOW_Y + 0.5,
      WINDOW_X + 3,
      WINDOW_Y + WINDOW_H - 0.5,
    );
    sheen.fillTriangle(
      WINDOW_X + 19,
      WINDOW_Y + 0.5,
      WINDOW_X + 25,
      WINDOW_Y + 0.5,
      WINDOW_X + 13,
      WINDOW_Y + WINDOW_H - 0.5,
    );
    sheen.setAlpha(0.12).setVisible(false);
    this.tweens.add({
      targets: sheen,
      alpha: { from: 0.08, to: 0.3 },
      duration: 820,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const sprite = this.add
      .sprite(CARD_W / 2, SPRITE_BOTTOM, `${id}-idle-0`)
      .setOrigin(0.5, 1)
      .setScale(Math.min(34 / def.size[0], 37.5 / def.size[1]));

    const lock = this.add.graphics();
    this.drawLock(lock);
    lock.setVisible(false);

    const badge = this.add.graphics();
    this.drawEquippedBadge(badge);
    badge.setVisible(false);

    const number = this.add
      .text(5.8, 8.2, cardNumber(index), {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.2,
        padding: { x: 1, y: 1 },
      })
      .setOrigin(0, 0.5)
      .setShadow(1, 1, '#05070d', 0, true, true);

    const name = this.add
      .text(CARD_W / 2, CARD_H - 8.7, def.shortName, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 1, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#05070d', 0, true, true);

    const zone = this.add
      .zone(CARD_W / 2, CARD_H / 2, CARD_W, CARD_H)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (!this.transitioning) this.select(index);
    });
    zone.on('pointerdown', () => {
      if (this.transitioning) return;
      this.select(index);
      this.activate();
    });

    container.add([glow, frame, sheen, sprite, lock, badge, number, name, zone]);
    return { id, index, baseY: y, container, glow, frame, sheen, sprite, lock, badge, number, name };
  }

  private drawLock(lock: Phaser.GameObjects.Graphics): void {
    const cx = CARD_W / 2;
    const cy = 31.5;
    lock.clear();
    lock.fillStyle(0x0f1422, 0.78);
    lock.fillCircle(cx, cy, 9);
    lock.fillStyle(0xffd95e, 1);
    lock.fillRoundedRect(cx - 5.5, cy - 1, 11, 9, 2);
    lock.fillRect(cx - 4.2, cy - 8, 2.2, 8);
    lock.fillRect(cx + 2, cy - 8, 2.2, 8);
    lock.fillRect(cx - 2, cy - 10, 4, 2.4);
    lock.fillStyle(0x1f1830, 1);
    lock.fillCircle(cx, cy + 2.5, 1.6);
    lock.fillRect(cx - 0.9, cy + 3, 1.8, 3.2);
  }

  private drawEquippedBadge(badge: Phaser.GameObjects.Graphics): void {
    const cx = 40.6;
    const cy = 16.4;
    badge.clear();
    badge.fillStyle(0x0f1422, 1);
    badge.fillCircle(cx, cy, 6.2);
    badge.fillStyle(0x2fd47a, 1);
    badge.fillCircle(cx, cy, 5);
    badge.lineStyle(1.6, 0xffffff, 1);
    badge.beginPath();
    badge.moveTo(cx - 2.4, cy + 0.2);
    badge.lineTo(cx - 0.6, cy + 1.9);
    badge.lineTo(cx + 2.6, cy - 1.8);
    badge.strokePath();
  }

  private drawCardFrame(view: CardView, selected: boolean, unlocked: boolean): void {
    const palette = TILESET_PALETTES[CARD_THEME[view.id]];
    const accent = hexColor(palette.platform);
    const accentTop = hexColor(palette.platformTop);
    const edge = hexColor(palette.platformEdge);
    const g = view.frame;
    const border = selected ? 0xffd95e : unlocked ? accent : 0x3d4966;

    g.clear();
    g.fillStyle(0x05070d, 0.42);
    g.fillRoundedRect(1.5, 2, CARD_W, CARD_H, 5);
    g.fillStyle(0x0f1320, 1);
    g.fillRoundedRect(0, 0, CARD_W, CARD_H, 5);
    g.lineStyle(2, border, 1);
    g.strokeRoundedRect(1.5, 1.5, CARD_W - 3, CARD_H - 3, 4);
    g.fillStyle(unlocked ? 0x1a2236 : 0x151b29, 1);
    g.fillRoundedRect(3, 3, CARD_W - 6, CARD_H - 6, 3);

    g.fillStyle(unlocked ? accent : 0x34405a, 1);
    g.fillRoundedRect(3, 3, CARD_W - 6, 10.5, { tl: 3, tr: 3, bl: 0, br: 0 });
    g.fillStyle(0xffffff, unlocked ? 0.2 : 0.08);
    g.fillRect(4.5, 4.2, CARD_W - 9, 1.2);

    if (unlocked) {
      g.fillStyle(accentTop, 1);
      g.fillRoundedRect(WINDOW_X, WINDOW_Y, WINDOW_W, WINDOW_H, 2);
      g.fillStyle(0xffffff, 0.28);
      g.fillCircle(CARD_W / 2, 34, 15.5);
      g.fillStyle(edge, 0.18);
      g.fillRoundedRect(WINDOW_X, WINDOW_Y + WINDOW_H - 7, WINDOW_W, 7, {
        tl: 0,
        tr: 0,
        bl: 2,
        br: 2,
      });
      g.lineStyle(1, edge, 0.65);
      g.strokeRoundedRect(WINDOW_X + 0.5, WINDOW_Y + 0.5, WINDOW_W - 1, WINDOW_H - 1, 2);
    } else {
      g.fillStyle(0x222b42, 1);
      g.fillRoundedRect(WINDOW_X, WINDOW_Y, WINDOW_W, WINDOW_H, 2);
      g.fillStyle(0x2c3853, 0.75);
      g.fillCircle(CARD_W / 2, 34, 15);
      g.lineStyle(1, 0x3d4966, 0.8);
      g.strokeRoundedRect(WINDOW_X + 0.5, WINDOW_Y + 0.5, WINDOW_W - 1, WINDOW_H - 1, 2);
    }

    g.fillStyle(0x0f1422, 1);
    g.fillRoundedRect(3, 52.5, CARD_W - 6, 12.5, { tl: 0, tr: 0, bl: 3, br: 3 });
    g.fillStyle(unlocked ? accent : 0x34405a, 1);
    g.fillRect(4.5, 52.8, CARD_W - 9, 1);

    const pipColor = unlocked ? 0xfff6d8 : 0x5b6888;
    const cy = 8.2;
    for (let i = 0; i < CARD_RARITY[view.id]; i++) {
      const cx = CARD_W - 7 - i * 4;
      g.fillStyle(pipColor, unlocked ? 1 : 0.7);
      g.fillTriangle(cx, cy - 1.7, cx + 1.5, cy, cx, cy + 1.7);
      g.fillTriangle(cx, cy - 1.7, cx - 1.5, cy, cx, cy + 1.7);
    }

    if (selected) {
      g.lineStyle(1, 0xfff6d8, 0.55);
      g.strokeRoundedRect(4.4, 4.4, CARD_W - 8.8, CARD_H - 8.8, 2.2);
    }
  }

  private buildFooter(): void {
    this.detailText = this.add
      .text(VIEW_W / 2, 172, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '7px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.8,
        padding: { x: 2, y: 1 },
        align: 'center',
        wordWrap: { width: VIEW_W - 28 },
        lineSpacing: 2,
      })
      .setOrigin(0.5, 0)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true)
      .setDepth(50);

    this.add
      .text(VIEW_W / 2, VIEW_H - 9, fr.trophyRoom.navHint, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.5,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true)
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
      back: [add('ESC'), add('BACKSPACE')],
    };
  }

  private handleCheatKey(event: KeyboardEvent): void {
    if (this.transitioning || event.repeat) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const expected = CHEAT_SEQUENCE[this.cheatProgress];
    if (key === expected) {
      this.cheatProgress += 1;
      if (this.cheatProgress >= CHEAT_SEQUENCE.length) {
        this.cheatProgress = 0;
        this.toggleCheatByCode();
      }
      return;
    }
    this.cheatProgress = key === CHEAT_SEQUENCE[0] ? 1 : 0;
  }

  private toggleCheatByCode(): void {
    const wasActive = this.save.cheatUnlockedAll;
    this.save = toggleCheatUnlockAll(this.save);
    writeSave(this.save);
    this.input.keyboard?.resetKeys();
    this.suppressInputUntil = this.time.now + 250;
    if (wasActive) {
      this.cameras.main.flash(200, 140, 190, 255);
    } else {
      this.cameras.main.flash(220, 255, 224, 128);
    }
    this.refreshAll();
    const toast = this.add
      .text(
        VIEW_W / 2,
        188,
        wasActive ? fr.trophyRoom.cheatDisabled : fr.trophyRoom.cheatEnabled,
        {
          fontFamily: TITLE_LOGO_FONT,
          fontSize: '6.5px',
          fontStyle: 'bold',
          color: wasActive ? '#1f1830' : '#2b2140',
          backgroundColor: wasActive ? '#c5ecff' : '#ffd95e',
          padding: { x: 5, y: 3 },
        },
      )
      .setOrigin(0.5)
      .setDepth(80);
    this.tweens.add({
      targets: toast,
      alpha: 0,
      delay: 3200,
      duration: 400,
      onComplete: () => toast.destroy(),
    });
    for (const view of this.views) {
      this.tweens.killTweensOf(view.sprite);
      view.sprite.setPosition(CARD_W / 2, SPRITE_BOTTOM);
      if (!wasActive) {
        this.tweens.add({
          targets: view.sprite,
          y: SPRITE_BOTTOM - 3,
          duration: 130,
          yoyo: true,
          ease: 'Quad.out',
        });
      } else if (view.lock.visible) {
        this.tweens.add({
          targets: view.sprite,
          x: CARD_W / 2 + 2,
          duration: 50,
          yoyo: true,
          repeat: 2,
          ease: 'Quad.out',
          onComplete: () => view.sprite.setX(CARD_W / 2),
        });
      }
    }
  }

  private select(index: number): void {
    this.selected = Phaser.Math.Clamp(index, 0, PLAYABLE_CHARACTER_IDS.length - 1);
    this.refreshAll();
  }

  private activate(): void {
    const id = PLAYABLE_CHARACTER_IDS[this.selected];
    if (!isCharacterUnlocked(id, this.save.completedStages, this.save.cheatUnlockedAll)) {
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
    const next = setSelectedCharacter(this.save, id);
    if (next !== this.save) {
      this.save = next;
      writeSave(this.save);
      const view = this.views[this.selected];
      if (view) {
        this.tweens.killTweensOf(view.sprite);
        view.sprite.setPosition(CARD_W / 2, SPRITE_BOTTOM);
        this.tweens.add({
          targets: view.sprite,
          y: SPRITE_BOTTOM - 3,
          duration: 120,
          yoyo: true,
          ease: 'Quad.out',
        });
      }
    }
    this.refreshAll();
  }

  private refreshAll(): void {
    const completed = this.save.completedStages;
    const unlocked = unlockedCharacterIds(completed, this.save.cheatUnlockedAll);
    this.progressText.setText(
      fr.trophyRoom.progress(unlocked.length, PLAYABLE_CHARACTER_IDS.length),
    );
    this.cheatBadge.setText(
      this.save.cheatUnlockedAll ? fr.trophyRoom.cheatActive : fr.trophyRoom.cheatInactive,
    );
    this.cheatBadge.setColor(this.save.cheatUnlockedAll ? '#ffd95e' : '#aeb9d6');
    this.cheatBadge.setAlpha(this.save.cheatUnlockedAll ? 1 : 0.85);
    this.views.forEach((view, index) => this.refreshCard(view, index));
    this.refreshDetail();
  }

  private refreshCard(view: CardView, index: number): void {
    const completed = this.save.completedStages;
    const isUnlocked = isCharacterUnlocked(
      view.id,
      completed,
      this.save.cheatUnlockedAll,
    );
    const isSelected = index === this.selected;
    const isEquipped = isUnlocked && this.save.selectedCharacter === view.id;

    this.drawCardFrame(view, isSelected, isUnlocked);
    view.glow.setVisible(isSelected);
    view.sheen.setVisible(isSelected && isUnlocked);

    if (isUnlocked) {
      view.sprite.setAlpha(1).clearTint();
      view.sprite.play(`${view.id}-idle`, true);
      view.lock.setVisible(false);
    } else {
      view.sprite.anims.stop();
      view.sprite.setTexture(`${view.id}-idle-0`);
      view.sprite.setAlpha(0.28).setTint(0x26334f);
      view.lock.setVisible(true);
    }

    view.badge.setVisible(isEquipped);
    view.number.setColor(isUnlocked ? '#fff6d8' : '#cfd6e8');
    view.name.setText(isUnlocked ? characterDef(view.id).shortName : '???');
    view.name.setColor(
      isSelected
        ? '#ffd95e'
        : isEquipped
          ? '#3ddc84'
          : isUnlocked
            ? '#fff6d8'
            : '#8f9ab5',
    );

    const targetY = isSelected ? view.baseY - 3 : view.baseY;
    if (view.container.y !== targetY) {
      this.tweens.killTweensOf(view.container);
      this.tweens.add({
        targets: view.container,
        y: targetY,
        duration: 120,
        ease: 'Quad.out',
      });
    }
    view.container.setDepth(isSelected ? 30 : 5 + index);
  }

  private refreshDetail(): void {
    const id = PLAYABLE_CHARACTER_IDS[this.selected];
    const def = characterDef(id);
    const completed = this.save.completedStages;
    if (!isCharacterUnlocked(id, completed, this.save.cheatUnlockedAll)) {
      const bossStage = bossStageForCharacter(id);
      const hint = bossStage
        ? fr.trophyRoom.lockedBoss(def.shortName, nodeTitle(bossStage))
        : fr.trophyRoom.lockedFinish;
      this.detailText
        .setColor('#c5ecff')
        .setText(`${def.name} — ${fr.trophyRoom.lockedBadge} · ${hint}`);
      return;
    }
    if (this.save.selectedCharacter === id) {
      this.detailText
        .setColor('#3ddc84')
        .setText(`${def.name} — ${fr.trophyRoom.equipped}`);
      return;
    }
    this.detailText
      .setColor('#fff6d8')
      .setText(`${def.name} — ${fr.trophyRoom.equipHint}`);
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
