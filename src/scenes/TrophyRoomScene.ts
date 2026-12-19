import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import {
  loadSave,
  setSelectedCharacter,
  unlockAllCharactersWithCheat,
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
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const CARD_W = 52;
const CARD_H = 68;
const CARD_GAP = 5;
const ROW1_Y = 26;
const ROW2_Y = 99;
const ROW1_COUNT = 6;
const SPRITE_SCALE = 1.45;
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
  container: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Ellipse;
  sprite: Phaser.GameObjects.Sprite;
  lock: Phaser.GameObjects.Graphics;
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

function characterDef(id: PlayableCharacterId) {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0];
}

function nodeTitle(stageId: string): string {
  const nodes = fr.worldmap.nodes as Record<string, { title: string }>;
  return nodes[stageId]?.title ?? stageId;
}

export class TrophyRoomScene extends Phaser.Scene {
  private save!: SaveData;
  private keys!: TrophyKeys;
  private views: CardView[] = [];
  private selected = 0;
  private transitioning = false;
  private progressText!: Phaser.GameObjects.Text;
  private detailText!: Phaser.GameObjects.Text;
  private cheatProgress = 0;
  private suppressInputUntil = 0;

  constructor() {
    super('TrophyRoomScene');
  }

  create(): void {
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
    this.buildBackground();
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

  private buildBackground(): void {
    const g = this.add.graphics().setDepth(-10);
    g.fillStyle(0x151d31, 1);
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle(0x1b2742, 1);
    g.fillRect(0, 18, VIEW_W, VIEW_H - 18);
    for (let x = 0; x < VIEW_W; x += 32) {
      g.fillStyle(0x223253, 0.6);
      g.fillRect(x + 2, 19, 1, VIEW_H - 19);
    }
    for (const rowY of [ROW1_Y, ROW2_Y]) {
      g.fillStyle(0x0d111a, 0.6);
      g.fillRect(12, rowY + CARD_H + 1, VIEW_W - 24, 2);
      g.fillStyle(0xffd95e, 0.6);
      g.fillRect(12, rowY + CARD_H, VIEW_W - 24, 1);
      g.fillStyle(0xff6fb0, 0.35);
      g.fillRect(12, rowY + CARD_H + 3, VIEW_W - 24, 1);
    }
    g.fillStyle(0x0d111a, 0.55);
    g.fillRect(0, VIEW_H - 24, VIEW_W, 24);
    g.fillStyle(0xffd95e, 0.4);
    g.fillRect(0, VIEW_H - 24, VIEW_W, 1);
  }

  private buildHeader(): void {
    const bar = this.add.graphics().setDepth(50);
    bar.fillStyle(0x241b4d, 0.96);
    bar.fillRect(0, 0, VIEW_W, 18);
    const rainbow = [0xff5a5a, 0xffd95e, 0x4fd67f, 0x58a6ff, 0xff8a3d, 0xff6fb0, 0x45d9c8];
    const stripW = VIEW_W / rainbow.length;
    rainbow.forEach((color, index) => {
      bar.fillStyle(color, 0.95);
      bar.fillRect(Math.floor(index * stripW), 18, Math.ceil(stripW), 1.5);
    });

    this.add
      .text(8, 9, fr.trophyRoom.title, {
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

    this.progressText = this.add
      .text(VIEW_W - 8, 9, '', {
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
    const container = this.add.container(x, y).setDepth(5);
    const shadow = this.add.ellipse(CARD_W / 2, 56, 30, 7, 0x070a12, 0.45);
    const ring = this.add
      .ellipse(CARD_W / 2, 56, 38, 11, 0x000000, 0)
      .setStrokeStyle(1.8, 0xffd95e, 1)
      .setVisible(false);
    const sprite = this.add
      .sprite(CARD_W / 2, 55, `${id}-idle-0`)
      .setOrigin(0.5, 1)
      .setScale(SPRITE_SCALE);
    const lock = this.add.graphics();
    lock.fillStyle(0xffd95e, 1);
    lock.fillRect(CARD_W / 2 - 5, 29, 10, 8);
    lock.fillRect(CARD_W / 2 - 4, 25, 2, 5);
    lock.fillRect(CARD_W / 2 + 2, 25, 2, 5);
    lock.fillRect(CARD_W / 2 - 2, 23, 4, 2);
    lock.fillStyle(0x1f1830, 1);
    lock.fillRect(CARD_W / 2 - 1, 32, 2, 3);
    const name = this.add
      .text(CARD_W / 2, CARD_H - 6, def.shortName, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: '#fff6d8',
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 1, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, '#170d28', 0, true, true);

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

    container.add([shadow, ring, sprite, lock, name, zone]);
    return { id, container, ring, sprite, lock, name };
  }

  private buildFooter(): void {
    this.detailText = this.add
      .text(VIEW_W / 2, 175, '', {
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
      .text(VIEW_W / 2, VIEW_H - 10, fr.trophyRoom.navHint, {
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
    if (this.transitioning || event.repeat || this.save.cheatUnlockedAll) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const expected = CHEAT_SEQUENCE[this.cheatProgress];
    if (key === expected) {
      this.cheatProgress += 1;
      if (this.cheatProgress >= CHEAT_SEQUENCE.length) {
        this.cheatProgress = 0;
        this.unlockAllByCheat();
      }
      return;
    }
    this.cheatProgress = key === CHEAT_SEQUENCE[0] ? 1 : 0;
  }

  private unlockAllByCheat(): void {
    const next = unlockAllCharactersWithCheat(this.save);
    if (next !== this.save) {
      this.save = next;
      writeSave(this.save);
    }
    this.suppressInputUntil = this.time.now + 250;
    this.cameras.main.flash(220, 255, 224, 128);
    this.refreshAll();
    const toast = this.add
      .text(VIEW_W / 2, 166, fr.trophyRoom.cheatUnlocked, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '7px',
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
    for (const view of this.views) {
      this.tweens.add({
        targets: view.sprite,
        y: 52,
        duration: 120,
        yoyo: true,
        ease: 'Quad.out',
      });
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
        this.tweens.add({
          targets: view.sprite,
          y: 52,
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
    const isEquipped = this.save.selectedCharacter === view.id;

    view.ring.setVisible(isSelected || isEquipped);
    if (isSelected || isEquipped) {
      view.ring.setStrokeStyle(1.8, isSelected ? 0xffd95e : 0x3ddc84, 1);
    }

    if (isUnlocked) {
      view.sprite.setAlpha(1).clearTint();
      view.sprite.play(`${view.id}-idle`, true);
      view.lock.setVisible(false);
    } else {
      view.sprite.anims.stop();
      view.sprite.setTexture(`${view.id}-idle-0`);
      view.sprite.setAlpha(0.5).setTint(0x3a4a6a);
      view.lock.setVisible(true);
    }
    view.name.setColor(
      isSelected
        ? '#ffd95e'
        : isEquipped
          ? '#3ddc84'
          : isUnlocked
            ? '#fff6d8'
            : '#8f96b8',
    );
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
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('TitleScene');
    });
  }
}
