import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { listReviewCutscenes, type ReviewCutscene } from '../cutscenes/review';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { setupFixedHiDpiCamera } from '../ui/hiDpi';
import { drawPixelPanel } from '../ui/panels';

const FONT_SERIF = 'Georgia, "Times New Roman", serif';

const COLUMNS = 2;
const LIST_TOP = 40;
const ROW_STEP = 15.5;
const COL_X = [18, 196];

interface ReviewData {
  focusId?: string;
}

interface ReviewKeys {
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  back: Phaser.Input.Keyboard.Key[];
}

export class CutsceneReviewScene extends Phaser.Scene {
  private entries: ReviewCutscene[] = [];
  private index = 0;
  private rows = 9;
  private keys!: ReviewKeys;
  private highlight!: Phaser.GameObjects.Rectangle;
  private labels: Phaser.GameObjects.Text[] = [];
  private transitioning = false;

  constructor() {
    super(SCENE_KEYS.cutsceneReview);
  }

  create(data: ReviewData = {}): void {
    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.inkSoft);
    this.entries = listReviewCutscenes();
    this.rows = Math.ceil(this.entries.length / COLUMNS);
    this.labels = [];
    this.transitioning = false;
    this.index = Math.max(
      0,
      data.focusId ? this.entries.findIndex((entry) => entry.id === data.focusId) : 0,
    );

    const g = this.add.graphics();
    drawPixelPanel(g, 6, 6, VIEW_W - 12, VIEW_H - 12);

    this.add
      .text(VIEW_W / 2, 18, fr.cutsceneReview.title, {
        fontFamily: FONT_SERIF,
        fontSize: '13px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0.5);
    this.add.rectangle(VIEW_W / 2, 28, VIEW_W - 36, 1, UI_COLORS.gold, 0.4).setOrigin(0.5);
    this.add
      .text(VIEW_W / 2, VIEW_H - 15, fr.cutsceneReview.hint, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.subtleMuted,
      })
      .setOrigin(0.5);

    this.highlight = this.add
      .rectangle(0, 0, 168, 15, UI_COLORS.gold)
      .setOrigin(0.5)
      .setDepth(1);

    this.entries.forEach((entry, i) => {
      const col = Math.floor(i / this.rows);
      const row = i % this.rows;
      const x = COL_X[col] ?? COL_X[0];
      const y = LIST_TOP + row * ROW_STEP;
      const style: Phaser.Types.GameObjects.Text.TextStyle = {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: entry.kind === 'outro' ? UI_TEXT_COLORS.danger : entry.kind === 'intro' ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.gold,
      };
      const label = this.add
        .text(x + 6, y, entry.label, style)
        .setOrigin(0, 0.5)
        .setDepth(2);
      this.labels.push(label);

      const zone = this.add
        .zone(x + 82, y, 166, 15)
        .setInteractive({ useHandCursor: true })
        .setDepth(3);
      zone.on('pointerover', () => {
        if (!this.transitioning) this.select(i);
      });
      zone.on('pointerdown', () => {
        if (this.transitioning) return;
        this.select(i);
        this.playSelected();
      });
    });

    this.setupKeys();
    this.select(this.index);
    this.cameras.main.fadeIn(180, 13, 17, 26);
  }

  update(): void {
    if (this.transitioning) return;
    const pressed = justPressedAny;

    if (pressed(this.keys.back)) {
      this.transitioning = true;
      this.scene.start(SCENE_KEYS.title);
      return;
    }
    if (pressed(this.keys.confirm)) {
      this.playSelected();
      return;
    }
    if (pressed(this.keys.up)) this.move(-1, 0);
    else if (pressed(this.keys.down)) this.move(1, 0);
    else if (pressed(this.keys.left)) this.move(0, -1);
    else if (pressed(this.keys.right)) this.move(0, 1);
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

  private move(dRow: number, dCol: number): void {
    const col = Math.floor(this.index / this.rows);
    const row = this.index % this.rows;
    if (dCol !== 0) {
      const nextCol = Phaser.Math.Clamp(col + dCol, 0, COLUMNS - 1);
      const candidate = nextCol * this.rows + row;
      if (candidate < this.entries.length) this.select(candidate);
      return;
    }
    const nextRow = row + dRow;
    if (nextRow < 0 || nextRow >= this.rows) return;
    const candidate = col * this.rows + nextRow;
    if (candidate < this.entries.length) this.select(candidate);
  }

  private select(index: number): void {
    this.index = Phaser.Math.Clamp(index, 0, this.entries.length - 1);
    const col = Math.floor(this.index / this.rows);
    const row = this.index % this.rows;
    const x = COL_X[col] ?? COL_X[0];
    const y = LIST_TOP + row * ROW_STEP;
    this.highlight.setPosition(x + 82, y);
    this.labels.forEach((label, i) => {
      if (i === this.index) label.setColor(UI_TEXT_COLORS.outline);
      else {
        const entry = this.entries[i];
        label.setColor(
          entry.kind === 'outro' ? UI_TEXT_COLORS.danger : entry.kind === 'intro' ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.gold,
        );
      }
    });
  }

  private playSelected(): void {
    if (this.transitioning) return;
    const entry = this.entries[this.index];
    if (!entry) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(160, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.cutscene, {
        cutsceneId: entry.id,
        nextScene: SCENE_KEYS.cutsceneReview,
        nextSceneData: { focusId: entry.id },
      });
    });
  }
}
