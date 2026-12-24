import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import { FONT_SANS } from './theme';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { VIEW_H, VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { loadSave } from '../systems/SaveSystem';
import { bindingSummaryLabel } from '../systems/keyBindings';
import { UI_OFFSET_X, UI_OFFSET_Y } from './hiDpi';
import { drawPixelPanel } from './panels';
import { CAMPAIGN_NODES, type CampaignNode } from '../worldmap/campaign';
import { formatStageCopies, formatStageScore, formatStageTime } from '../worldmap/records';


const stageBadge = (node: CampaignNode): string =>
  `${fr.worldmap.stageBadge} ${node.stageNumber} — `;

const BANNER_BADGES: Readonly<Record<CampaignNode['kind'], (node: CampaignNode) => string>> = {
  start: stageBadge,
  ending: stageBadge,
  stage: stageBadge,
  boss: (node) => {
    const boss = CHARACTERS.find((entry) => entry.id === node.boss);
    return `${fr.worldmap.bossBadge} · ${boss?.shortName ?? node.boss ?? ''} — `;
  },
};

export class LevelBanners {
  private recordBanner: Phaser.GameObjects.Container | null = null;
  private readonly scene: Phaser.Scene;
  private readonly hideToast: () => void;

  constructor(scene: Phaser.Scene, hideToast: () => void) {
    this.scene = scene;
    this.hideToast = hideToast;
  }

  showStageBanner(stageId: string, isSub: boolean): void {
    let title = '';
    if (isSub) {
      title = fr.levels.sublevelBanner;
    } else {
      const node = CAMPAIGN_NODES.find((entry) => entry.id === stageId);
      if (node) {
        const text = fr.worldmap.nodes[node.id as keyof typeof fr.worldmap.nodes];
        title = `${BANNER_BADGES[node.kind](node)}${text.title}`;
      }
    }
    const container = this.scene.add
      .container(UI_OFFSET_X, UI_OFFSET_Y)
      .setScrollFactor(0)
      .setDepth(210)
      .setAlpha(0);
    const panel = this.scene.add.graphics();
    drawPixelPanel(panel, VIEW_W / 2 - 137, 34, 274, 52);
    const titleText = this.scene.add
      .text(VIEW_W / 2, 44, title, {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        align: 'center',
        wordWrap: { width: 250 },
      })
      .setOrigin(0.5, 0);
    const bindings = loadSave().settings.keyBindings;
    const hint = this.scene.add
      .text(
        VIEW_W / 2,
        60,
        fr.levels.controlsHintFor({
          left: bindingSummaryLabel('left', bindings),
          right: bindingSummaryLabel('right', bindings),
          jump: bindingSummaryLabel('jump', bindings),
          run: bindingSummaryLabel('run', bindings),
          shoot: bindingSummaryLabel('shoot', bindings),
          interact: bindingSummaryLabel('interact', bindings),
          pause: bindingSummaryLabel('pause', bindings),
        }),
        {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.cream,
        align: 'center',
        wordWrap: { width: 254 },
        lineSpacing: 1,
      })
      .setOrigin(0.5, 0);
    container.add([panel, titleText, hint]);
    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      duration: 200,
      hold: 2500,
      yoyo: true,
    });
  }

  showNewRecord(
    elapsedMs: number,
    copies: number,
    totalCopies: number,
    score: number,
  ): void {
    this.recordBanner?.destroy(true);
    this.hideToast();

    const container = this.scene.add
      .container(UI_OFFSET_X, UI_OFFSET_Y - 6)
      .setScrollFactor(0)
      .setDepth(230)
      .setAlpha(0);

    const panel = this.scene.add.graphics();
    drawPixelPanel(panel, 72, 48, 240, 86);
    const title = this.scene.add
      .text(VIEW_W / 2, 66, fr.levels.messages.newRecord, {
        fontFamily: FONT_SANS,
        fontSize: '14px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        stroke: UI_TEXT_COLORS.outline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    const details = this.scene.add
      .text(
        VIEW_W / 2,
        89,
        `${fr.levels.messages.newRecordTime} : ${formatStageTime(elapsedMs)}  ·  ${fr.levels.messages.newRecordCopies} : ${formatStageCopies(copies)} / ${formatStageCopies(totalCopies)}`,
        {
          fontFamily: FONT_SANS,
          fontSize: '8px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
        },
      )
      .setOrigin(0.5);
    const scoreDetails = this.scene.add
      .text(
        VIEW_W / 2,
        107,
        `${fr.levels.messages.newRecordScore} : ${formatStageScore(score)}`,
        {
          fontFamily: FONT_SANS,
          fontSize: '8px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
        },
      )
      .setOrigin(0.5);
    container.add([panel, title, details, scoreDetails]);
    this.recordBanner = container;

    this.scene.tweens.add({
      targets: container,
      y: UI_OFFSET_Y,
      alpha: 1,
      duration: 240,
      ease: 'Back.out',
    });
    this.spawnConfetti();
  }

  private spawnConfetti(): void {
    const colors = [UI_COLORS.gold, UI_COLORS.pinkSoft, UI_COLORS.success, UI_COLORS.skyBlue, UI_COLORS.crimson, UI_COLORS.cream, UI_COLORS.lilac];
    const spawn = (
      x: number,
      y: number,
      targetX: number,
      targetY: number,
      delay: number,
      duration: number,
      ease: string,
      angle: number,
    ): void => {
      const piece = this.scene.add
        .rectangle(
          x + UI_OFFSET_X,
          y + UI_OFFSET_Y,
          Phaser.Math.Between(2, 4),
          Phaser.Math.Between(3, 6),
          colors[Phaser.Math.Between(0, colors.length - 1)],
        )
        .setScrollFactor(0)
        .setDepth(235)
        .setAngle(Phaser.Math.Between(-40, 40));
      this.scene.tweens.add({
        targets: piece,
        x: targetX + UI_OFFSET_X,
        y: targetY + UI_OFFSET_Y,
        angle,
        duration,
        delay,
        ease,
        onComplete: () => piece.destroy(),
      });
    };

    for (let i = 0; i < 52; i++) {
      const startX = Phaser.Math.Between(8, VIEW_W - 8);
      spawn(
        startX,
        Phaser.Math.Between(-24, -4),
        startX + Phaser.Math.Between(-36, 36),
        VIEW_H + 14,
        Phaser.Math.Between(0, 420),
        Phaser.Math.Between(1100, 1750),
        'Quad.easeIn',
        Phaser.Math.Between(-720, 720),
      );
    }
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const startX = VIEW_W / 2 + side * Phaser.Math.Between(24, 70);
      const startY = 84 + Phaser.Math.Between(-8, 12);
      spawn(
        startX,
        startY,
        startX + side * Phaser.Math.Between(45, 150),
        Phaser.Math.Between(90, 205),
        Phaser.Math.Between(0, 120),
        Phaser.Math.Between(650, 1050),
        'Quad.easeOut',
        Phaser.Math.Between(-540, 540),
      );
    }
  }

}
