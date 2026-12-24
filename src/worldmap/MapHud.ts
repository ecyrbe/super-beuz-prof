import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { drawPixelPanel } from '../ui/panels';


export const MAP_TOP_BAR_H = 18;
export const MAP_PANEL_X = 244;
const PANEL_Y = 24;
const PANEL_W = 134;
const PANEL_H = 186;
const PANEL_CENTER = MAP_PANEL_X + PANEL_W / 2;

export class MapHud {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly progressText: Phaser.GameObjects.Text;
  private readonly infoBadge: Phaser.GameObjects.Text;
  private readonly infoStatus: Phaser.GameObjects.Text;
  private readonly infoTitle: Phaser.GameObjects.Text;
  private readonly infoDesc: Phaser.GameObjects.Text;
  private readonly infoActs: Phaser.GameObjects.Text;
  private readonly infoRecordsRule: Phaser.GameObjects.Rectangle;
  private readonly infoRecords: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const top = scene.add.graphics().setDepth(100);
    top.fillStyle(UI_COLORS.mapTopBar, 0.95);
    top.fillRect(0, 0, VIEW_W, MAP_TOP_BAR_H);
    const rainbow = [UI_COLORS.coralRed, UI_COLORS.gold, UI_COLORS.green, UI_COLORS.blue, UI_COLORS.orangeDeep, UI_COLORS.pink, UI_COLORS.teal];
    const stripW = VIEW_W / rainbow.length;
    rainbow.forEach((color, index) => {
      top.fillStyle(color, 0.95);
      top.fillRect(Math.floor(index * stripW), MAP_TOP_BAR_H, Math.ceil(stripW), 1.5);
    });

    this.titleText = scene.add
      .text(8, MAP_TOP_BAR_H / 2, fr.worldmap.title, {
        fontFamily: FONT_SANS,
        fontSize: '9px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0, 0.5)
      .setDepth(101);

    this.progressText = scene.add
      .text(VIEW_W - 8, MAP_TOP_BAR_H / 2, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
      })
      .setOrigin(1, 0.5)
      .setDepth(101);

    const panel = scene.add.graphics().setDepth(100);
    drawPixelPanel(panel, MAP_PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

    this.infoBadge = scene.add
      .text(MAP_PANEL_X + 8, PANEL_Y + 12, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.danger,
      })
      .setOrigin(0, 0.5)
      .setDepth(101);

    this.infoStatus = scene.add
      .text(MAP_PANEL_X + PANEL_W - 8, PANEL_Y + 12, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(1, 0.5)
      .setDepth(101);

    scene.add
      .rectangle(PANEL_CENTER, PANEL_Y + 21, PANEL_W - 16, 1, UI_COLORS.gold, 0.4)
      .setOrigin(0.5)
      .setDepth(101);

    this.infoTitle = scene.add
      .text(MAP_PANEL_X + 8, PANEL_Y + 27, '', {
        fontFamily: FONT_SANS,
        fontSize: '9px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.cream,
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setDepth(101);

    this.infoDesc = scene.add
      .text(MAP_PANEL_X + 8, PANEL_Y + 52, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        color: UI_TEXT_COLORS.cream,
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setDepth(101);

    this.infoActs = scene.add
      .text(MAP_PANEL_X + 8, PANEL_Y + 100, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.info,
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setDepth(101);

    this.infoRecordsRule = scene.add
      .rectangle(PANEL_CENTER, PANEL_Y + 120, PANEL_W - 16, 1, UI_COLORS.gold, 0.35)
      .setOrigin(0.5)
      .setDepth(101)
      .setVisible(false);

    this.infoRecords = scene.add
      .text(MAP_PANEL_X + 8, PANEL_Y + 125, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setDepth(101)
      .setVisible(false);

    this.hintText = scene.add
      .text(PANEL_CENTER, PANEL_Y + PANEL_H - 8, fr.worldmap.navHintOverview, {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.hint,
        align: 'center',
        wordWrap: { width: PANEL_W - 16 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 1)
      .setDepth(101);
  }

  setProgress(text: string): void {
    this.progressText.setText(text);
  }

  setTitle(text: string, color: string, x?: number): void {
    this.titleText.setText(text).setColor(color);
    if (x !== undefined) this.titleText.setX(x);
  }

  setTitleX(x: number): void {
    this.titleText.setX(x);
  }

  setHint(text: string): void {
    this.hintText.setText(text);
  }

  setBadge(text: string): void {
    this.infoBadge.setText(text);
  }

  setStatus(text: string, color: string): void {
    this.infoStatus.setText(text).setColor(color);
  }

  setInfo(title: string, description: string, descriptionColor: string): void {
    this.infoTitle.setText(title);
    this.infoDesc.setColor(descriptionColor).setText(description);
    this.infoDesc.setY(PANEL_Y + 27 + this.infoTitle.displayHeight + 5);
  }

  setInfoActs(lines: readonly string[] | null): void {
    if (lines === null) {
      this.infoActs.setVisible(false);
      return;
    }
    this.infoActs
      .setVisible(true)
      .setText(lines.join('\n'))
      .setY(this.infoDesc.y + this.infoDesc.displayHeight + 6);
  }

  setRecordsVisible(visible: boolean): void {
    this.infoRecordsRule.setVisible(visible);
    this.infoRecords.setVisible(visible);
  }

  setRecords(text: string): void {
    this.infoRecords.setText(text);
  }
}
