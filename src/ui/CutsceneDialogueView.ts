import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { RENDER_SCALE } from './hiDpi';
import { UI_COLORS, UI_TEXT_COLORS, FONT_SANS } from './theme';
import { drawPixelPanel } from './panels';
import { fr } from '../i18n/fr';
import { CUTSCENE_TYPE_SPEED, cutsceneReadingHoldMs } from '../cutscenes/timing';
import type { CutsceneSpeakerId } from '../cutscenes/types';

const SPEAKER_COLORS: Readonly<Record<CutsceneSpeakerId, string>> = {
  narrator: UI_TEXT_COLORS.muted,
  beuz: UI_TEXT_COLORS.gold,
  camille: UI_TEXT_COLORS.gold,
  alex: UI_TEXT_COLORS.danger,
  ana: UI_TEXT_COLORS.danger,
  blondasse: UI_TEXT_COLORS.danger,
  yannick: UI_TEXT_COLORS.danger,
  gri: UI_TEXT_COLORS.danger,
  math: UI_TEXT_COLORS.allyCream,
  jojo: UI_TEXT_COLORS.allyCream,
  fredo: UI_TEXT_COLORS.allyCream,
  pierre: UI_TEXT_COLORS.allyCream,
  alien: UI_TEXT_COLORS.allyCream,
};

interface DialogueState {
  fullText: string;
  shown: number;
  done: boolean;
  holdMs: number;
  holdTargetMs: number;
  textObj: Phaser.GameObjects.Text;
  finish: () => void;
}

export interface CutsceneDialogueHost {
  scene: Phaser.Scene;
  addCanceller(cancel: () => void): void;
  removeCanceller(cancel: () => void): void;
  isSkipped(): boolean;
}

export class CutsceneDialogueView {
  private readonly scene: Phaser.Scene;
  private readonly host: CutsceneDialogueHost;
  private readonly dialogueContainer: Phaser.GameObjects.Container;
  private readonly portrait: Phaser.GameObjects.Sprite;
  private readonly portraitWell: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly dialogueText: Phaser.GameObjects.Text;
  private dialogue: DialogueState | null = null;

  constructor(
    host: CutsceneDialogueHost,
    options: { filmIndex: number; filmPlaylistLength: number },
  ) {
    this.scene = host.scene;
    this.host = host;
    const scene = host.scene;
    const container = scene.add.container(0, 0).setDepth(60).setVisible(false);
    const frame = scene.add.graphics();
    drawPixelPanel(frame, 6, 136, 372, 78);
    container.add(frame);

    const well = scene.add.graphics();
    drawPixelPanel(well, 10, 138, 68, 76, {
      fill: UI_COLORS.plumShadow,
      border: UI_COLORS.purpleMuted,
      shadow: false,
    });
    container.add(well);
    this.portraitWell = well;

    this.portrait = scene.add.sprite(44, 212, 'beuz-idle-0').setOrigin(0.5, 1).setScale(2);
    container.add(this.portrait);

    this.nameText = scene.add
      .text(88, 146, '', {
        fontFamily: FONT_SANS,
        fontSize: '10px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0, 0);
    container.add(this.nameText);

    this.dialogueText = scene.add
      .text(88, 161, '', {
        fontFamily: FONT_SANS,
        fontSize: '8px',
        color: UI_TEXT_COLORS.cream,
        lineSpacing: 2,
        wordWrap: { width: 280 },
      })
      .setOrigin(0, 0);
    container.add(this.dialogueText);

    const controlsHint =
      options.filmPlaylistLength > 0
        ? fr.cutscene.filmControlsHint(options.filmIndex + 1, options.filmPlaylistLength)
        : fr.cutscene.controlsHint;
    container.add(
      scene.add
        .text(372, 142, controlsHint, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          color: UI_TEXT_COLORS.subtleMuted,
        })
        .setOrigin(1, 0),
    );

    this.dialogueContainer = container;
  }

  hide(): void {
    this.dialogueContainer.setVisible(false);
  }

  update(delta: number, confirmPressed: boolean): void {
    const dialogue = this.dialogue;
    if (!dialogue) return;

    if (!dialogue.done) {
      dialogue.shown = Math.min(
        dialogue.fullText.length,
        dialogue.shown + (delta / 1000) * CUTSCENE_TYPE_SPEED,
      );
      if (dialogue.shown >= dialogue.fullText.length) {
        dialogue.done = true;
        dialogue.shown = dialogue.fullText.length;
        dialogue.holdMs = 0;
      }
      dialogue.textObj.setText(dialogue.fullText.slice(0, Math.floor(dialogue.shown)));
    } else {
      dialogue.holdMs += delta;
    }

    if (confirmPressed) {
      if (!dialogue.done) {
        dialogue.done = true;
        dialogue.shown = dialogue.fullText.length;
        dialogue.holdMs = 0;
        dialogue.textObj.setText(dialogue.fullText);
      } else {
        dialogue.finish();
      }
    } else if (dialogue.done && dialogue.holdMs >= dialogue.holdTargetMs) {
      dialogue.finish();
    }
  }

  say(speaker: CutsceneSpeakerId, text: string, camilleWedding = false): Promise<void> {
    return new Promise((resolve) => {
      if (this.host.isSkipped()) {
        resolve();
        return;
      }
      this.dialogueContainer.setVisible(true);
      if (speaker === 'narrator') {
        this.portraitWell.setVisible(false);
        this.portrait.setVisible(false);
        this.portrait.anims.stop();
        this.nameText.setVisible(false);
        this.nameText.setText('');
        this.dialogueText.setPosition(20, 155);
        this.dialogueText.setWordWrapWidth(344 * RENDER_SCALE);
      } else {
        this.portraitWell.setVisible(true);
        const character = CHARACTERS.find((c) => c.id === speaker);
        const wedding = speaker === 'camille' && camilleWedding;
        const portraitKey = wedding ? 'camille-wedding-idle-0' : `${speaker}-idle-0`;
        const animKey = wedding ? 'camille-wedding-idle' : `${speaker}-idle`;
        this.portrait.setVisible(true).setTexture(portraitKey);
        this.portrait.setPosition(44, 212);
        if (this.scene.anims.exists(animKey)) this.portrait.play(animKey, true);
        else this.portrait.anims.stop();
        this.nameText
          .setVisible(true)
          .setText(character?.shortName ?? speaker)
          .setColor(this.speakerColor(speaker));
        this.nameText.setPosition(88, 146);
        this.dialogueText.setPosition(88, 161);
        this.dialogueText.setWordWrapWidth(280 * RENDER_SCALE);
      }
      this.dialogueText.setText('');

      let finished = false;
      const finish = (): void => {
        if (finished) return;
        finished = true;
        this.host.removeCanceller(cancel);
        this.dialogue = null;
        resolve();
      };
      const cancel = (): void => {
        finish();
      };
      this.dialogue = {
        fullText: text,
        shown: 0,
        done: false,
        holdMs: 0,
        holdTargetMs: cutsceneReadingHoldMs(text),
        textObj: this.dialogueText,
        finish,
      };
      this.host.addCanceller(cancel);
    });
  }

  private speakerColor(speaker: CutsceneSpeakerId): string {
    return SPEAKER_COLORS[speaker];
  }
}
