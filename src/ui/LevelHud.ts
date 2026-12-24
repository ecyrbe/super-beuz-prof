import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import { FONT_SANS } from './theme';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import {
  UI_OFFSET_X,
  UI_OFFSET_Y,
  VIEW_H,
  VIEW_W,
} from '../config/constants';
import { fr } from '../i18n/fr';
import type { Difficulty, PowerLoadout } from '../systems/difficulty';
import type { PowerState } from '../systems/levelRules';
import { drawPixelPanel } from './panels';

const POWER_COLORS: Readonly<Record<PowerState, string>> = {
  normal: UI_TEXT_COLORS.cream,
  super: UI_TEXT_COLORS.gold,
  notes: UI_TEXT_COLORS.pinkPower,
};


export interface LevelHudRun {
  copies: number;
  lectures: number;
  usbKeys: number;
  score: number;
  lives: number;
  character: string;
  difficulty: Difficulty;
  loadout: PowerLoadout;
}

export interface LevelHudBoss {
  def: { name: string; power: string };
  fightStarted: boolean;
  defeated: boolean;
  status: string;
  vulnerable: boolean;
  hp: number;
  maxHp: number;
}

export class LevelHud {
  private readonly scene: Phaser.Scene;
  private readonly bossHudPanel: Phaser.GameObjects.Graphics;
  private readonly bossHudPips: Phaser.GameObjects.Graphics;
  private readonly bossNameText: Phaser.GameObjects.Text;
  private readonly bossStatusText: Phaser.GameObjects.Text;
  private readonly promptText: Phaser.GameObjects.Text;
  private readonly toastText: Phaser.GameObjects.Text;
  private readonly copiesText: Phaser.GameObjects.Text;
  private readonly lecturesText: Phaser.GameObjects.Text;
  private readonly keysText: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text;
  private readonly powerText: Phaser.GameObjects.Text;
  private readonly timerText: Phaser.GameObjects.Text;
  private toastHideAt = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const bar = scene.add
      .graphics()
      .setScrollFactor(0)
      .setPosition(UI_OFFSET_X, UI_OFFSET_Y)
      .setDepth(200);
    bar.fillStyle(UI_COLORS.ink, 0.84);
    bar.fillRect(0, 0, VIEW_W, 22);
    bar.fillStyle(UI_COLORS.gold, 0.45);
    bar.fillRect(0, 22, VIEW_W, 1);

    const iconY = 11;
    scene.add
      .image(12 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'collect-copy')
      .setScrollFactor(0)
      .setDepth(201);
    scene.add
      .image(46 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'collect-lecture')
      .setScrollFactor(0)
      .setDepth(201);
    scene.add
      .image(80 + UI_OFFSET_X, iconY + UI_OFFSET_Y, 'item-usb')
      .setScrollFactor(0)
      .setDepth(201);

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: FONT_SANS,
      fontSize: '7px',
      fontStyle: 'bold',
      color: UI_TEXT_COLORS.cream,
    };
    const label = (x: number, text: string): Phaser.GameObjects.Text =>
      scene.add
        .text(x + UI_OFFSET_X, iconY + UI_OFFSET_Y, text, style)
        .setOrigin(0, 0.5)
        .setScrollFactor(0)
        .setDepth(201);

    this.copiesText = label(19, 'x0');
    this.lecturesText = label(53, 'x0');
    this.keysText = label(87, 'x0');
    this.scoreText = label(112, '');
    this.livesText = label(174, '');
    this.powerText = label(216, '');
    this.timerText = label(VIEW_W - 6, '').setOrigin(1, 0.5);

    this.bossHudPanel = scene.add
      .graphics()
      .setScrollFactor(0)
      .setPosition(UI_OFFSET_X, UI_OFFSET_Y)
      .setDepth(206)
      .setVisible(false);
    drawPixelPanel(this.bossHudPanel, VIEW_W / 2 - 122, 25, 244, 36);
    this.bossHudPips = scene.add
      .graphics()
      .setScrollFactor(0)
      .setPosition(UI_OFFSET_X, UI_OFFSET_Y)
      .setDepth(208)
      .setVisible(false);
    this.bossNameText = scene.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 33 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(207)
      .setText('')
      .setVisible(false);
    this.bossStatusText = scene.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 52 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.sky,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(207)
      .setVisible(false);

    this.promptText = scene.add
      .text(VIEW_W / 2 + UI_OFFSET_X, VIEW_H - 26 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        backgroundColor: UI_TEXT_COLORS.inkD8,
        padding: { x: 5, y: 3 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205)
      .setVisible(false);

    this.toastText = scene.add
      .text(VIEW_W / 2 + UI_OFFSET_X, 108 + UI_OFFSET_Y, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
        backgroundColor: UI_TEXT_COLORS.inkE0,
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(215)
      .setVisible(false);
  }

  setPrompt(text: string | null): void {
    if (text === null) {
      this.promptText.setVisible(false);
      return;
    }
    this.promptText.setText(text).setVisible(true).setAlpha(1);
  }

  showToast(message: string, ms: number): void {
    this.toastText.setText(message).setVisible(true).setAlpha(1);
    this.toastHideAt = this.scene.time.now + ms;
  }

  hideToast(): void {
    this.toastText.setVisible(false);
  }

  updateToast(time: number): void {
    if (this.toastText.visible && time >= this.toastHideAt) {
      this.toastText.setVisible(false);
    }
  }

  update(
    run: LevelHudRun,
    power: PowerState,
    timeLeftMs: number,
    boss: LevelHudBoss | null,
  ): void {
    this.copiesText.setText(`x${run.copies}`);
    this.lecturesText.setText(`x${run.lectures}`);
    this.keysText
      .setText(`x${run.usbKeys}`)
      .setColor(run.usbKeys > 0 ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.markerGrey);
    this.scoreText.setText(`${fr.levels.hud.score} ${String(run.score).padStart(6, '0')}`);
    this.livesText.setText(`${fr.levels.hud.lives} x${run.lives}`);
    const shortName =
      CHARACTERS.find((character) => character.id === run.character)?.shortName ?? 'Beuz';
    const superLabel =
      run.character === 'beuz' ? fr.levels.hud.powerSuper : `Super ${shortName}`;
    const normalLabel =
      run.character === 'beuz' ? fr.levels.hud.powerNormal : shortName;
    const labels: Readonly<Record<PowerState, string>> = {
      normal: normalLabel,
      super: superLabel,
      notes: fr.levels.hud.powerNotes,
    };
    let powerLabel = labels[power];
    if (run.difficulty === 'easy') {
      if (power === 'notes' && run.loadout.note > 1) {
        powerLabel = `${powerLabel} x${run.loadout.note}`;
      } else if (power === 'super' && run.loadout.grow > 1) {
        powerLabel = `${powerLabel} x${run.loadout.grow}`;
      }
    }
    this.powerText.setText(powerLabel).setColor(POWER_COLORS[power]);
    const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
    this.timerText
      .setText(`${fr.levels.hud.time} ${String(secs).padStart(3, '0')}`)
      .setColor(secs <= 20 ? UI_TEXT_COLORS.dangerBright : UI_TEXT_COLORS.cream);
    this.updateBossHud(boss);
  }

  private updateBossHud(boss: LevelHudBoss | null): void {
    const show = !!boss && boss.fightStarted && !boss.defeated;
    this.bossHudPanel.setVisible(show);
    this.bossHudPips.setVisible(show);
    this.bossNameText.setVisible(show);
    this.bossStatusText.setVisible(show);
    if (!show || !boss) return;

    this.bossNameText.setText(`${boss.def.name} · ${boss.def.power}`);
    this.bossStatusText
      .setText(boss.status)
      .setColor(boss.vulnerable ? UI_TEXT_COLORS.sky : UI_TEXT_COLORS.gold);
    const g = this.bossHudPips;
    g.clear();
    const pipW = 12;
    const pipH = 4;
    const gap = 3;
    const count = boss.maxHp;
    const total = count * pipW + (count - 1) * gap;
    let x = Math.round(VIEW_W / 2 - total / 2);
    const y = 42;
    for (let i = 0; i < count; i++) {
      g.fillStyle(UI_COLORS.deepPurple, 1);
      g.fillRect(x - 1, y - 1, pipW + 2, pipH + 2);
      g.fillStyle(i < boss.hp ? (boss.hp <= 2 ? UI_COLORS.danger : UI_COLORS.gold) : UI_COLORS.purpleDark, 1);
      g.fillRect(x, y, pipW, pipH);
      x += pipW + gap;
    }
  }
}
