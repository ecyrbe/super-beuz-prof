import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import { FONT_SANS } from './theme';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { TITLE_TEXTURES } from '../art/titleArt';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { buildCreditsCast } from './titleLayout';
import { addArcadeText } from './titleViewHelpers';

const CREDITS_VIEW_TOP = 28;
const CREDITS_VIEW_BOTTOM = 195;
const CREDITS_SPEED = 26;

export class TitleCreditsView {
  private readonly scene: Phaser.Scene;
  private readonly overlay: Phaser.GameObjects.Container;
  private readonly nameColors: Readonly<Record<'ally' | 'hero' | 'villain' | 'semi', string>>;
  private content: Phaser.GameObjects.Container | null = null;
  private mask: Phaser.Display.Masks.GeometryMask | null = null;
  private maskShape: Phaser.GameObjects.Graphics | null = null;
  private scrollY = 0;
  private startY = 0;
  private resetY = 0;

  constructor(
    scene: Phaser.Scene,
    overlay: Phaser.GameObjects.Container,
    nameColors: Readonly<Record<'ally' | 'hero' | 'villain' | 'semi', string>>,
  ) {
    this.scene = scene;
    this.overlay = overlay;
    this.nameColors = nameColors;
    this.build();
  }

  private build(): void {
    const overlay = this.overlay;
    const viewTop = CREDITS_VIEW_TOP;
    const viewBottom = CREDITS_VIEW_BOTTOM;

    addArcadeText(this.scene, overlay, fr.credits.title, VIEW_W / 2, 16, 15, UI_TEXT_COLORS.gold);
    overlay.add(
      this.scene.add
        .text(VIEW_W / 2, VIEW_H - 9, fr.credits.hint, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
          stroke: UI_TEXT_COLORS.ink,
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );

    const content = this.scene.add.container(0, 0);
    overlay.add(content);

    let cursorY = 0;
    const centerText = (
      text: string,
      style: Phaser.Types.GameObjects.Text.TextStyle,
      gapBefore = 0,
      gapAfter = 0,
    ): Phaser.GameObjects.Text => {
      cursorY += gapBefore;
      const label = this.scene.add.text(VIEW_W / 2, Math.round(cursorY), text, style).setOrigin(0.5, 0);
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
      const label = addArcadeText(
        this.scene,
        content,
        text,
        VIEW_W / 2,
        Math.round(cursorY),
        size,
        color,
        { originY: 0 },
      );
      cursorY += label.displayHeight + gapAfter;
      return label;
    };

    arcadeText(fr.gameTitle, 18, UI_TEXT_COLORS.gold, 0, 5);
    const tagline = this.scene.add.image(VIEW_W / 2, cursorY + 17, TITLE_TEXTURES.tagline);
    content.add(tagline);
    cursorY += 34 + 12;

    fr.credits.roles.forEach((role, index) => {
      arcadeText(role.title, 11, UI_TEXT_COLORS.gold, 0, 2);
      centerText(
        role.name,
        { fontFamily: FONT_SANS, fontSize: '8px', color: UI_TEXT_COLORS.cream },
        0,
        index === fr.credits.roles.length - 1 ? 12 : 7,
      );
    });

    const heading = (text: string): void => {
      arcadeText(text, 11, UI_TEXT_COLORS.gold, 2, 5);
    };
    const line = (text: string, color: string = UI_TEXT_COLORS.cream): void => {
      centerText(text, { fontFamily: FONT_SANS, fontSize: '8px', color }, 0, 2);
    };

    heading(fr.credits.charactersHeading);
    for (const entry of buildCreditsCast()) {
      const character = CHARACTERS.find((c) => c.id === entry.id);
      if (!character) continue;
      const rowHeight = character.size[1] * 2 + 12;
      const sprite = this.scene.add
        .sprite(88, Math.round(cursorY + rowHeight - 4), `${character.id}-idle-0`)
        .setOrigin(0.5, 1)
        .setScale(2);
      sprite.play(`${character.id}-idle`);
      content.add(sprite);
      const nameText = addArcadeText(
        this.scene,
        content,
        character.shortName,
        128,
        0,
        10,
        this.nameColors[entry.group],
        { originX: 0, originY: 0 },
      );
      const roleText = this.scene.add
        .text(128, 0, character.role, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          color: UI_TEXT_COLORS.info,
          wordWrap: { width: 190 },
          lineSpacing: 2,
        })
        .setOrigin(0, 0);
      const blockHeight = nameText.displayHeight + 3 + roleText.displayHeight;
      const textTop = Math.round(cursorY + (rowHeight - blockHeight) / 2);
      nameText.y = textTop;
      roleText.y = textTop + nameText.displayHeight + 3;
      content.add(roleText);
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
    for (const text of fr.credits.thanksLines) arcadeText(text, 10, UI_TEXT_COLORS.gold, 0, 3);
    centerText(
      fr.credits.footer,
      { fontFamily: FONT_SANS, fontSize: '7px', color: UI_TEXT_COLORS.info },
      12,
      14,
    );

    const maskShape = this.scene.make.graphics({}, false);
    maskShape.fillStyle(UI_COLORS.white, 1);
    maskShape.fillRect(4, viewTop, VIEW_W - 8, viewBottom - viewTop);
    const mask = maskShape.createGeometryMask();
    content.setMask(mask);

    this.content = content;
    this.mask = mask;
    this.maskShape = maskShape;
    this.startY = viewBottom;
    this.resetY = viewTop - Math.ceil(cursorY);
    this.scrollY = viewBottom;
    content.y = this.scrollY;
  }

  update(delta: number): void {
    if (!this.content) return;
    this.scrollY -= CREDITS_SPEED * (Math.min(delta, 50) / 1000);
    if (this.scrollY <= this.resetY) {
      this.scrollY = this.startY;
    }
    this.content.y = Math.round(this.scrollY);
  }

  dispose(): void {
    this.mask?.destroy();
    this.maskShape?.destroy();
    this.mask = null;
    this.maskShape = null;
    this.content = null;
  }
}
