import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import Phaser from 'phaser';
import { TILESET_PALETTES, type LevelTheme } from '../art/levelTiles';
import { CHARACTERS, type CharacterDef } from '../art/sprites';
import { hexColor } from './theme';
import { RENDER_SCALE } from './hiDpi';
import { TITLE_LOGO_FONT, TITLE_LOGO_OUTLINE } from './titleLogo';
import type { PlayableCharacterId } from '../systems/roster';

export const CARD_W = 48;
export const CARD_H = 68;
export const CARD_GAP = 6;
export const SPRITE_BOTTOM = 51.5;
const WINDOW_X = 4.5;
const WINDOW_Y = 14;
const WINDOW_W = 39;
const WINDOW_H = 38;
const CARD_THEME: Readonly<Record<PlayableCharacterId, LevelTheme>> = {
  beuz: 'campus',
  camille: 'wc',
  pierre: 'bank',
  fredo: 'gare',
  math: 'amphi',
  jojo: 'castel',
  gri: 'train',
  alex: 'tower',
  ana: 'datacenter',
  yannick: 'highway',
  blondasse: 'bloc',
  alien: 'rocket',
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
  alien: 3,
};

export function characterDef(id: PlayableCharacterId): CharacterDef {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0];
}

function cardNumber(index: number): string {
  return `N°${String(index + 1).padStart(2, '0')}`;
}

export interface TrophyCardHost {
  isTransitioning(): boolean;
  onSelect(index: number): void;
  onActivate(): void;
}

export class TrophyCardView {
  readonly id: PlayableCharacterId;
  readonly index: number;
  readonly baseY: number;
  readonly container: Phaser.GameObjects.Container;
  readonly glow: Phaser.GameObjects.Graphics;
  readonly frame: Phaser.GameObjects.Graphics;
  readonly sheen: Phaser.GameObjects.Graphics;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly lock: Phaser.GameObjects.Graphics;
  readonly badge: Phaser.GameObjects.Graphics;
  readonly number: Phaser.GameObjects.Text;
  readonly name: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private readonly host: TrophyCardHost;

  constructor(
    scene: Phaser.Scene,
    id: PlayableCharacterId,
    index: number,
    x: number,
    y: number,
    host: TrophyCardHost,
  ) {
    this.scene = scene;
    this.host = host;
    const def = characterDef(id);
    const container = this.scene.add.container(x, y).setDepth(5 + index);

    const glow = this.scene.add.graphics();
    glow.fillStyle(UI_COLORS.gold, 1);
    glow.fillRoundedRect(-4, -4, CARD_W + 8, CARD_H + 8, 8);
    glow.setVisible(false);
    this.scene.tweens.add({
      targets: glow,
      alpha: { from: 0.18, to: 0.5 },
      duration: 560,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const frame = this.scene.add.graphics();

    const sheen = this.scene.add.graphics();
    sheen.fillStyle(UI_COLORS.white, 1);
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
    this.scene.tweens.add({
      targets: sheen,
      alpha: { from: 0.08, to: 0.3 },
      duration: 820,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const sprite = this.scene.add
      .sprite(CARD_W / 2, SPRITE_BOTTOM, `${id}-idle-0`)
      .setOrigin(0.5, 1)
      .setScale(Math.min(34 / def.size[0], 37.5 / def.size[1]));

    const lock = this.scene.add.graphics();
    this.drawLock(lock);
    lock.setVisible(false);

    const badge = this.scene.add.graphics();
    this.drawEquippedBadge(badge);
    badge.setVisible(false);

    const number = this.scene.add
      .text(5.8, 8.2, cardNumber(index), {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '5px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.2,
        padding: { x: 1, y: 1 },
      })
      .setOrigin(0, 0.5)
      .setShadow(1, 1, UI_TEXT_COLORS.dark, 0, true, true);

    const name = this.scene.add
      .text(CARD_W / 2, CARD_H - 8.7, def.shortName, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: 1.4,
        padding: { x: 1, y: 1 },
      })
      .setOrigin(0.5, 0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE + 1, UI_TEXT_COLORS.dark, 0, true, true);

    const zone = this.scene.add
      .zone(CARD_W / 2, CARD_H / 2, CARD_W, CARD_H)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      if (!this.host.isTransitioning()) this.host.onSelect(index);
    });
    zone.on('pointerdown', () => {
      if (this.host.isTransitioning()) return;
      this.host.onSelect(index);
      this.host.onActivate();
    });

    container.add([glow, frame, sheen, sprite, lock, badge, number, name, zone]);
    this.id = id;
    this.index = index;
    this.baseY = y;
    this.container = container;
    this.glow = glow;
    this.frame = frame;
    this.sheen = sheen;
    this.sprite = sprite;
    this.lock = lock;
    this.badge = badge;
    this.number = number;
    this.name = name;
  }

  refresh(unlocked: boolean, selected: boolean, equipped: boolean): void {
    this.drawCardFrame(selected, unlocked);
    this.glow.setVisible(selected);
    this.sheen.setVisible(selected && unlocked);

    if (unlocked) {
      this.sprite.setVisible(true).setAlpha(1).clearTint();
      this.sprite.play(`${this.id}-idle`, true);
      this.lock.setVisible(false);
    } else {
      this.sprite.anims.stop();
      this.sprite.setVisible(false);
      this.lock.setVisible(true);
    }

    this.badge.setVisible(equipped);
    this.number.setColor(unlocked ? UI_TEXT_COLORS.cream : UI_TEXT_COLORS.lockedText);
    this.name.setText(unlocked ? characterDef(this.id).shortName : '???');
    this.name.setColor(
      selected
        ? UI_TEXT_COLORS.gold
        : equipped
          ? UI_TEXT_COLORS.success
          : unlocked
            ? UI_TEXT_COLORS.cream
            : UI_TEXT_COLORS.lockedMuted,
    );

    const targetY = selected ? this.baseY - 3 : this.baseY;
    if (this.container.y !== targetY) {
      this.scene.tweens.killTweensOf(this.container);
      this.scene.tweens.add({
        targets: this.container,
        y: targetY,
        duration: 120,
        ease: 'Quad.out',
      });
    }
    this.container.setDepth(selected ? 30 : 5 + this.index);
  }


  private drawLock(lock: Phaser.GameObjects.Graphics): void {
    const cx = CARD_W / 2;
    const cy = 31.5;
    lock.clear();
    lock.fillStyle(UI_COLORS.panel, 0.78);
    lock.fillCircle(cx, cy, 9);
    lock.fillStyle(UI_COLORS.gold, 1);
    lock.fillRoundedRect(cx - 5.5, cy - 1, 11, 9, 2);
    lock.fillRect(cx - 4.2, cy - 8, 2.2, 8);
    lock.fillRect(cx + 2, cy - 8, 2.2, 8);
    lock.fillRect(cx - 2, cy - 10, 4, 2.4);
    lock.fillStyle(UI_COLORS.deepPurple, 1);
    lock.fillCircle(cx, cy + 2.5, 1.6);
    lock.fillRect(cx - 0.9, cy + 3, 1.8, 3.2);
  }

  private drawEquippedBadge(badge: Phaser.GameObjects.Graphics): void {
    const cx = 40.6;
    const cy = 16.4;
    badge.clear();
    badge.fillStyle(UI_COLORS.panel, 1);
    badge.fillCircle(cx, cy, 6.2);
    badge.fillStyle(UI_COLORS.greenBright, 1);
    badge.fillCircle(cx, cy, 5);
    badge.lineStyle(1.6, UI_COLORS.white, 1);
    badge.beginPath();
    badge.moveTo(cx - 2.4, cy + 0.2);
    badge.lineTo(cx - 0.6, cy + 1.9);
    badge.lineTo(cx + 2.6, cy - 1.8);
    badge.strokePath();
  }

  private drawCardFrame(selected: boolean, unlocked: boolean): void {
    const palette = TILESET_PALETTES[CARD_THEME[this.id]];
    const accent = hexColor(palette.platform);
    const accentTop = hexColor(palette.platformTop);
    const edge = hexColor(palette.platformEdge);
    const g = this.frame;
    const border = selected ? UI_COLORS.gold : unlocked ? accent : UI_COLORS.slateDeep;

    g.clear();
    g.fillStyle(UI_COLORS.shadow, 0.42);
    g.fillRoundedRect(1.5, 2, CARD_W, CARD_H, 5);
    g.fillStyle(UI_COLORS.panelDark, 1);
    g.fillRoundedRect(0, 0, CARD_W, CARD_H, 5);
    g.lineStyle(2, border, 1);
    g.strokeRoundedRect(1.5, 1.5, CARD_W - 3, CARD_H - 3, 4);
    g.fillStyle(unlocked ? UI_COLORS.panelBlue : UI_COLORS.panelSlate, 1);
    g.fillRoundedRect(3, 3, CARD_W - 6, CARD_H - 6, 3);

    g.fillStyle(unlocked ? accent : UI_COLORS.slateMuted, 1);
    g.fillRoundedRect(3, 3, CARD_W - 6, 10.5, { tl: 3, tr: 3, bl: 0, br: 0 });
    g.fillStyle(UI_COLORS.white, unlocked ? 0.2 : 0.08);
    g.fillRect(4.5, 4.2, CARD_W - 9, 1.2);

    if (unlocked) {
      g.fillStyle(accentTop, 1);
      g.fillRoundedRect(WINDOW_X, WINDOW_Y, WINDOW_W, WINDOW_H, 2);
      g.fillStyle(UI_COLORS.white, 0.28);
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
      g.fillStyle(UI_COLORS.slateDark, 1);
      g.fillRoundedRect(WINDOW_X, WINDOW_Y, WINDOW_W, WINDOW_H, 2);
      g.fillStyle(UI_COLORS.slateMid, 0.75);
      g.fillCircle(CARD_W / 2, 34, 15);
      g.lineStyle(1, UI_COLORS.slateDeep, 0.8);
      g.strokeRoundedRect(WINDOW_X + 0.5, WINDOW_Y + 0.5, WINDOW_W - 1, WINDOW_H - 1, 2);
    }

    g.fillStyle(UI_COLORS.panel, 1);
    g.fillRoundedRect(3, 52.5, CARD_W - 6, 12.5, { tl: 0, tr: 0, bl: 3, br: 3 });
    g.fillStyle(unlocked ? accent : UI_COLORS.slateMuted, 1);
    g.fillRect(4.5, 52.8, CARD_W - 9, 1);

    const pipColor = unlocked ? UI_COLORS.cream : UI_COLORS.slateLocked;
    const cy = 8.2;
    for (let i = 0; i < CARD_RARITY[this.id]; i++) {
      const cx = CARD_W - 7 - i * 4;
      g.fillStyle(pipColor, unlocked ? 1 : 0.7);
      g.fillTriangle(cx, cy - 1.7, cx + 1.5, cy, cx, cy + 1.7);
      g.fillTriangle(cx, cy - 1.7, cx - 1.5, cy, cx, cy + 1.7);
    }

    if (selected) {
      g.lineStyle(1, UI_COLORS.cream, 0.55);
      g.strokeRoundedRect(4.4, 4.4, CARD_W - 8.8, CARD_H - 8.8, 2.2);
    }
  }


}
