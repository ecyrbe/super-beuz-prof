import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { fadeToScene } from '../ui/sceneTransition';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { CheatSequence } from '../ui/CheatSequence';
import {
  CARD_GAP,
  CARD_W,
  SPRITE_BOTTOM,
  TrophyCardView,
  characterDef,
} from '../ui/TrophyCardView';
import Phaser from 'phaser';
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
} from '../systems/roster';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { setRoute } from '../ui/routes';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from '../ui/titleLogo';

const ROW1_Y = 26;
const ROW2_Y = 99;
const ROW1_COUNT = 6;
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

interface TrophyKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

function nodeTitle(stageId: string): string {
  const nodes = fr.worldmap.nodes as Record<string, { title: string }>;
  return nodes[stageId]?.title ?? stageId;
}

export class TrophyRoomScene extends Phaser.Scene {
  private save!: SaveData;
  private keys!: TrophyKeys;
  private views: TrophyCardView[] = [];
  private selected = 0;
  private transitioning = false;
  private progressText!: Phaser.GameObjects.Text;
  private cheatBadge!: Phaser.GameObjects.Text;
  private detailText!: Phaser.GameObjects.Text;
  private readonly cheat = new CheatSequence(CHEAT_SEQUENCE);
  private suppressInputUntil = 0;

  constructor() {
    super(SCENE_KEYS.trophyRoom);
  }

  create(): void {
    setRoute('trophies');
    this.save = loadSave();
    this.views = [];
    this.transitioning = false;
    this.cheat.reset();
    this.suppressInputUntil = 0;
    this.selected = Math.max(
      0,
      PLAYABLE_CHARACTER_IDS.indexOf(this.save.selectedCharacter),
    );

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.background);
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
    const pressed = justPressedAny;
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
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.ink, 0.72)
      .setOrigin(0, 0)
      .setDepth(-5);
  }

  private buildHeader(): void {
    this.add
      .text(8, 12, fr.trophyRoom.title, {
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

    this.cheatBadge = this.add
      .text(VIEW_W / 2, 12, fr.trophyRoom.cheatInactive, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5.5px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.mutedLight,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, UI_TEXT_COLORS.dark, 0, true, true)
      .setDepth(51);

    this.progressText = this.add
      .text(VIEW_W - 8, 12, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.8,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(1, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true)
      .setDepth(51);

    this.add
      .rectangle(VIEW_W / 2, 22, VIEW_W - 16, 1, UI_COLORS.gold, 0.35)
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
      this.views.push(
        new TrophyCardView(this, id, index, x, y, {
          isTransitioning: () => this.transitioning,
          onSelect: (selectedIndex) => this.select(selectedIndex),
          onActivate: () => this.activate(),
        }),
      );
    }
  }

  private buildFooter(): void {
    this.detailText = this.add
      .text(VIEW_W / 2, 172, '', {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.8,
        padding: { x: 2, y: 1 },
        align: 'center',
        wordWrap: { width: VIEW_W - 28 },
        lineSpacing: 2,
      })
      .setOrigin(0.5, 0)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true)
      .setDepth(50);

    this.add
      .text(VIEW_W / 2, VIEW_H - 9, fr.trophyRoom.navHint, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.5,
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.shadow, 0, true, true)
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
    if (this.cheat.feed(event.key)) this.toggleCheatByCode();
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
          color: wasActive ? UI_TEXT_COLORS.deepPurple : UI_TEXT_COLORS.outline,
          backgroundColor: wasActive ? UI_TEXT_COLORS.info : UI_TEXT_COLORS.gold,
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
    this.cheatBadge.setColor(this.save.cheatUnlockedAll ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.mutedLight);
    this.cheatBadge.setAlpha(this.save.cheatUnlockedAll ? 1 : 0.85);
    this.views.forEach((view, index) => {
      const isUnlocked = isCharacterUnlocked(
        view.id,
        completed,
        this.save.cheatUnlockedAll,
      );
      view.refresh(
        isUnlocked,
        index === this.selected,
        isUnlocked && this.save.selectedCharacter === view.id,
      );
    });
    this.refreshDetail();
  }

  private refreshDetail(): void {
    const id = PLAYABLE_CHARACTER_IDS[this.selected];
    const def = characterDef(id);
    const completed = this.save.completedStages;
    if (!isCharacterUnlocked(id, completed, this.save.cheatUnlockedAll)) {
      const bossStage = bossStageForCharacter(id);
      const hint = bossStage
        ? fr.trophyRoom.lockedBoss(nodeTitle(bossStage))
        : fr.trophyRoom.lockedFinish;
      this.detailText
        .setColor(UI_TEXT_COLORS.info)
        .setText(`${fr.trophyRoom.lockedBadge} · ${hint}`);
      return;
    }
    if (this.save.selectedCharacter === id) {
      this.detailText
        .setColor(UI_TEXT_COLORS.success)
        .setText(`${def.name} — ${fr.trophyRoom.equipped}`);
      return;
    }
    this.detailText
      .setColor(UI_TEXT_COLORS.cream)
      .setText(`${def.name} — ${fr.trophyRoom.equipHint}`);
  }

  private backToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    fadeToScene(this, SCENE_KEYS.title, { route: 'menu', duration: 160 });
  }
}
