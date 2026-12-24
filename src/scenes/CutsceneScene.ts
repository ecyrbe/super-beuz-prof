import { UI_COLORS, UI_TEXT_COLORS } from '../ui/theme';
import { SCENE_KEYS } from '../config/sceneKeys';
import { justPressedAny } from '../ui/input';
import { FONT_SANS } from '../ui/theme';
import Phaser from 'phaser';
import { CHARACTERS } from '../art/sprites';
import { getCutscene } from '../cutscenes';
import { CUTSCENE_TYPE_SPEED, cutsceneReadingHoldMs } from '../cutscenes/timing';
import type {
  CutsceneScript,
  CutsceneSpeakerId,
  CutsceneStep,
  FaceStep,
  HideStep,
  HopStep,
  MoveToStep,
  PhotoStep,
  PlayStep,
  ResizeStep,
  SetBackdropStep,
  ShowStep,
  SwapSpriteStep,
} from '../cutscenes/types';
import { fr } from '../i18n/fr';
import { loadSave, markCutsceneSeen, writeSave } from '../systems/SaveSystem';
import { drawPixelPanel } from '../ui/panels';
import { RENDER_SCALE, setupFixedHiDpiCamera } from '../ui/hiDpi';
import { VIEW_H, VIEW_W } from '../config/constants';


interface CutsceneData {
  cutsceneId?: string;
  filmPlaylist?: string[];
  filmIndex?: number;
  nextScene?: string;
  nextSceneData?: Record<string, unknown>;
}

interface Actor {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
}

interface DialogueState {
  fullText: string;
  shown: number;
  done: boolean;
  holdMs: number;
  holdTargetMs: number;
  textObj: Phaser.GameObjects.Text;
  finish: () => void;
}

interface CutsceneKeys {
  confirm: Phaser.Input.Keyboard.Key[];
  skip: Phaser.Input.Keyboard.Key[];
}

export class CutsceneScene extends Phaser.Scene {
  private script: CutsceneScript | null = null;
  private currentCutsceneId = 'opening-1-1';
  private filmPlaylist: string[] = [];
  private filmIndex = 0;
  private nextScene: string = SCENE_KEYS.testRoom;
  private nextSceneData: Record<string, unknown> | undefined;
  private actors = new Map<string, Actor>();
  private background: Phaser.GameObjects.Image | null = null;
  private farBackground: Phaser.GameObjects.Image | null = null;
  private cancellers: Array<() => void> = [];
  private skipped = false;
  private finished = false;
  private photoShowing = false;
  private dialogue: DialogueState | null = null;
  private keys!: CutsceneKeys;
  private dialogueContainer!: Phaser.GameObjects.Container;
  private portrait!: Phaser.GameObjects.Sprite;
  private portraitWell!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private dialogueText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.cutscene);
  }

  create(data: CutsceneData = {}): void {
    this.filmPlaylist = Array.isArray(data.filmPlaylist)
      ? data.filmPlaylist.filter(
          (id): id is string => typeof id === 'string' && getCutscene(id) !== undefined,
        )
      : [];
    const requestedIndex =
      typeof data.filmIndex === 'number' && Number.isFinite(data.filmIndex)
        ? Math.floor(data.filmIndex)
        : 0;
    this.filmIndex = Phaser.Math.Clamp(
      requestedIndex,
      0,
      Math.max(0, this.filmPlaylist.length - 1),
    );
    const cutsceneId =
      data.cutsceneId ??
      (this.filmPlaylist.length > 0 ? this.filmPlaylist[this.filmIndex] : 'opening-1-1');
    this.currentCutsceneId = cutsceneId;
    this.script = getCutscene(cutsceneId) ?? null;
    if (this.script) {
      const save = loadSave();
      const next = markCutsceneSeen(save, cutsceneId);
      if (next !== save) writeSave(next);
    }
    this.nextScene = data.nextScene ?? SCENE_KEYS.testRoom;
    this.nextSceneData = data.nextSceneData;
    this.actors = new Map();
    this.background = null;
    this.farBackground = null;
    this.cancellers = [];
    this.skipped = false;
    this.finished = false;
    this.photoShowing = false;
    this.dialogue = null;

    setupFixedHiDpiCamera(this);
    this.cameras.main.setBackgroundColor(UI_TEXT_COLORS.ink);
    this.buildDialogueBox();
    this.setupKeys();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      const cancels = this.cancellers.slice();
      this.cancellers = [];
      cancels.forEach((cancel) => cancel());
      this.dialogue = null;
    });

    if (!this.script) {
      this.goNext();
      return;
    }
    void this.runScript();
  }

  update(_time: number, delta: number): void {
    if (this.finished || this.skipped || this.photoShowing) return;

    const pressed = justPressedAny;

    if (pressed(this.keys.skip)) {
      this.skipCutscene();
      return;
    }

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

    if (pressed(this.keys.confirm)) {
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

  private buildDialogueBox(): void {
    const container = this.add.container(0, 0).setDepth(60).setVisible(false);
    const frame = this.add.graphics();
    drawPixelPanel(frame, 6, 136, 372, 78);
    container.add(frame);

    const well = this.add.graphics();
    drawPixelPanel(well, 10, 138, 68, 76, {
      fill: UI_COLORS.plumShadow,
      border: UI_COLORS.purpleMuted,
      shadow: false,
    });
    container.add(well);
    this.portraitWell = well;

    this.portrait = this.add.sprite(44, 212, 'beuz-idle-0').setOrigin(0.5, 1).setScale(2);
    container.add(this.portrait);

    this.nameText = this.add
      .text(88, 146, '', {
        fontFamily: FONT_SANS,
        fontSize: '10px',
        fontStyle: 'bold',
        color: UI_TEXT_COLORS.gold,
      })
      .setOrigin(0, 0);
    container.add(this.nameText);

    this.dialogueText = this.add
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
      this.filmPlaylist.length > 0
        ? fr.cutscene.filmControlsHint(this.filmIndex + 1, this.filmPlaylist.length)
        : fr.cutscene.controlsHint;
    container.add(
      this.add
        .text(372, 142, controlsHint, {
          fontFamily: FONT_SANS,
          fontSize: '6px',
          color: UI_TEXT_COLORS.subtleMuted,
        })
        .setOrigin(1, 0),
    );

    this.dialogueContainer = container;
  }

  private setupKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) throw new Error('Clavier indisponible');
    const add = (name: string) => kb.addKey(name);
    this.keys = {
      confirm: [add('ENTER'), add('SPACE')],
      skip: [add('ESC'), add('BACKSPACE')],
    };
  }

  private async runScript(): Promise<void> {
    if (!this.script) return;
    for (const step of this.script.steps) {
      if (this.skipped) return;
      await this.executeStep(step);
    }
    if (this.skipped) return;
    this.goNext();
  }

  private async executeStep(step: CutsceneStep): Promise<void> {
    if (this.skipped) return;
    switch (step.type) {
      case 'setBackdrop':
        this.setBackdrop(step);
        break;
      case 'fadeIn': {
        const duration = step.duration ?? 600;
        this.cameras.main.fadeIn(duration, 13, 17, 26);
        await this.wait(duration);
        break;
      }
      case 'fadeOut': {
        const duration = step.duration ?? 600;
        this.cameras.main.fadeOut(duration, 13, 17, 26);
        await this.wait(duration);
        break;
      }
      case 'show':
        this.showActor(step);
        break;
      case 'hide':
        this.hideActor(step);
        break;
      case 'moveTo':
        await this.moveActor(step);
        break;
      case 'resize':
        await this.resizeActor(step);
        break;
      case 'hop':
        await this.hopActor(step);
        break;
      case 'play':
        this.playAnim(step);
        break;
      case 'face':
        this.faceActor(step);
        break;
      case 'swapSprite':
        this.swapActorSprite(step);
        break;
      case 'say':
        await this.say(step.speaker, step.text);
        break;
      case 'wait':
        await this.wait(step.duration);
        break;
      case 'shake':
        await this.shake(step.duration ?? 250, step.intensity ?? 0.008);
        break;
      case 'hideDialogue':
        this.dialogueContainer.setVisible(false);
        break;
      case 'flash':
        await this.flash(step.duration ?? 420);
        break;
      case 'photo':
        await this.showPhoto(step);
        break;
      case 'parallel':
        await Promise.all(step.steps.map((subStep) => this.executeStep(subStep)));
        break;
    }
  }

  private setBackdrop(step: SetBackdropStep): void {
    this.background?.destroy();
    this.background = null;
    this.farBackground?.destroy();
    this.farBackground = null;
    if (!this.textures.exists(step.texture)) return;
    const skyMatch = /^bg-(.+)-sky$/.exec(step.texture);
    if (skyMatch) {
      const farKey = `bg-${skyMatch[1]}-far`;
      this.background = this.add
        .image(0, 0, step.texture)
        .setOrigin(0, 0)
        .setDepth(-12);
      if (this.textures.exists(farKey)) {
        this.farBackground = this.add
          .image(0, 0, farKey)
          .setOrigin(0, 0)
          .setDepth(-11);
      }
      return;
    }
    this.background = this.add.image(0, 0, step.texture).setOrigin(0, 0).setDepth(-10);
  }

  private showActor(step: ShowStep): void {
    const scale = step.scale ?? 2;
    const container = this.add.container(step.x, step.y).setDepth(step.depth ?? 10);
    if (step.shadow !== false) {
      const shadow = this.add.ellipse(0, -1, 30 * scale, 4, UI_COLORS.deepPurple, 0.22);
      container.add(shadow);
    }
    const sprite = this.add.sprite(0, 0, step.sprite).setOrigin(0.5, 1).setScale(scale);
    container.add(sprite);
    if (step.flip) sprite.setFlipX(true);
    if (step.anim) sprite.play(step.anim, true);
    this.actors.set(step.actor, { container, sprite });
  }

  private hideActor(step: HideStep): void {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    actor.container.destroy(true);
    this.actors.delete(step.actor);
  }

  private async moveActor(step: MoveToStep): Promise<void> {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    if (step.flipX !== undefined) actor.sprite.setFlipX(step.flipX);
    if (step.walkAnim) actor.sprite.play(step.walkAnim, true);
    await this.tweenAsync({
      targets: actor.container,
      x: step.x,
      ...(step.y !== undefined ? { y: step.y } : {}),
      duration: step.duration,
      ease: step.ease ?? 'Linear',
    });
  }

  private async resizeActor(step: ResizeStep): Promise<void> {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    if (step.depth !== undefined) actor.container.setDepth(step.depth);
    const duration = step.duration ?? 0;
    if (duration <= 0) {
      actor.sprite.setScale(step.scale);
      return;
    }
    await this.tweenAsync({
      targets: actor.sprite,
      scaleX: step.scale,
      scaleY: step.scale,
      duration,
      ease: 'Quad.out',
    });
  }

  private async hopActor(step: HopStep): Promise<void> {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    const baseY = actor.container.y;
    await this.tweenAsync({
      targets: actor.container,
      y: baseY - step.height,
      duration: step.duration ?? 180,
      ease: 'Quad.out',
      yoyo: true,
      repeat: step.repeat ?? 0,
    });
  }

  private playAnim(step: PlayStep): void {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    actor.sprite.play(step.anim, true);
  }

  private faceActor(step: FaceStep): void {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    actor.sprite.setFlipX(step.flip);
  }

  private swapActorSprite(step: SwapSpriteStep): void {
    const actor = this.actors.get(step.actor);
    if (!actor) return;
    actor.sprite.setTexture(step.sprite);
    if (step.anim) actor.sprite.play(step.anim, true);
    else actor.sprite.anims.stop();
  }

  private say(speaker: CutsceneSpeakerId, text: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.skipped) {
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
        const wedding = speaker === 'camille' && this.script?.camilleWedding === true;
        const portraitKey = wedding ? 'camille-wedding-idle-0' : `${speaker}-idle-0`;
        const animKey = wedding ? 'camille-wedding-idle' : `${speaker}-idle`;
        this.portrait.setVisible(true).setTexture(portraitKey);
        this.portrait.setPosition(44, 212);
        if (this.anims.exists(animKey)) this.portrait.play(animKey, true);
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
        this.cancellers = this.cancellers.filter((c) => c !== cancel);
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
      this.cancellers.push(cancel);
    });
  }

  private speakerColor(speaker: CutsceneSpeakerId): string {
    if (speaker === 'narrator') return UI_TEXT_COLORS.muted;
    if (speaker === 'beuz' || speaker === 'camille') return UI_TEXT_COLORS.gold;
    if (
      speaker === 'alex' ||
      speaker === 'ana' ||
      speaker === 'blondasse' ||
      speaker === 'yannick' ||
      speaker === 'gri'
    ) {
      return UI_TEXT_COLORS.danger;
    }
    return UI_TEXT_COLORS.allyCream;
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.skipped) {
        resolve();
        return;
      }
      let done = false;
      const cancel = (): void => {
        timer.remove(false);
        finish();
      };
      const finish = (): void => {
        if (done) return;
        done = true;
        this.cancellers = this.cancellers.filter((c) => c !== cancel);
        resolve();
      };
      const timer = this.time.delayedCall(ms, finish);
      this.cancellers.push(cancel);
    });
  }

  private tweenAsync(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => {
      if (this.skipped) {
        resolve();
        return;
      }
      let done = false;
      const cancel = (): void => {
        tween.stop();
        finish();
      };
      const finish = (): void => {
        if (done) return;
        done = true;
        this.cancellers = this.cancellers.filter((c) => c !== cancel);
        resolve();
      };
      const tween = this.tweens.add({ ...config, onComplete: finish });
      this.cancellers.push(cancel);
    });
  }

  private async flash(duration = 420): Promise<void> {
    const overlay = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.creamWhite, 1)
      .setOrigin(0, 0)
      .setDepth(130)
      .setAlpha(0);
    const quickRise = 25;
    const quickHold = 20;
    const quickFall = 70;
    const gap = 85;
    const rise = Math.min(70, duration * 0.2);
    const hold = Math.min(60, duration * 0.15);
    const fall = Math.max(80, duration - rise - hold);
    try {
      await this.tweenAsync({ targets: overlay, alpha: 1, duration: quickRise, ease: 'Quad.out' });
      await this.wait(quickHold);
      await this.tweenAsync({ targets: overlay, alpha: 0, duration: quickFall, ease: 'Quad.in' });
      await this.wait(gap);
      await this.tweenAsync({ targets: overlay, alpha: 1, duration: rise, ease: 'Quad.out' });
      await this.wait(hold);
      await this.tweenAsync({ targets: overlay, alpha: 0, duration: fall, ease: 'Quad.in' });
    } finally {
      overlay.destroy();
    }
  }

  private async showPhoto(step: PhotoStep): Promise<void> {
    this.dialogueContainer.setVisible(false);
    if (!this.textures.exists(step.texture)) {
      await this.wait(step.holdMs ?? 3600);
      return;
    }
    this.photoShowing = true;
    this.textures.get(step.texture).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const photoW = 318;
    const photoH = (photoW * 941) / 1672;
    const border = 7;
    const cardW = photoW + border * 2;
    const cardH = 210;
    const targetY = (VIEW_H - cardH) / 2 + cardH / 2;
    const top = -cardH / 2;
    const captionY = top + border + photoH;

    const shadow = this.add.rectangle(3, 5, cardW, cardH, UI_COLORS.ink, 0.55);
    const frame = this.add
      .rectangle(0, 0, cardW, cardH, UI_COLORS.creamPure, 1)
      .setStrokeStyle(1, UI_COLORS.sand, 1);
    const photo = this.add
      .image(-cardW / 2 + border, top + border, step.texture)
      .setOrigin(0, 0)
      .setDisplaySize(photoW, photoH);
    const title = step.title
      ? this.add
          .text(0, captionY + 1, step.title, {
            fontFamily: FONT_SANS,
            fontSize: '11px',
            fontStyle: 'bold',
            color: UI_TEXT_COLORS.outline,
          })
          .setOrigin(0.5, 0)
          .setAlpha(0)
      : null;
    const subtitle = step.subtitle
      ? this.add
          .text(0, captionY + 14.5, step.subtitle, {
            fontFamily: FONT_SANS,
            fontSize: '7px',
            fontStyle: 'bold',
            color: UI_TEXT_COLORS.purpleMuted,
          })
          .setOrigin(0.5, 0)
          .setAlpha(0)
      : null;
    const card = this.add
      .container(VIEW_W / 2, targetY - 34)
      .setDepth(110)
      .setAlpha(0)
      .setScale(0.82)
      .setRotation(-0.14);
    card.add([shadow, frame, photo, ...(title ? [title] : []), ...(subtitle ? [subtitle] : [])]);

    const dim = this.add
      .rectangle(0, 0, VIEW_W, VIEW_H, UI_COLORS.ink, 1)
      .setOrigin(0, 0)
      .setDepth(100)
      .setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 0.72, duration: 600, ease: 'Sine.easeOut' });
    this.tweens.add({
      targets: card,
      y: targetY,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      duration: 1300,
      ease: 'Back.easeOut',
    });
    this.tweens.add({ targets: card, alpha: 1, duration: 300, ease: 'Sine.easeOut' });
    const captions = [title, subtitle].filter((text): text is Phaser.GameObjects.Text => text !== null);
    if (captions.length > 0) {
      this.tweens.add({
        targets: captions,
        alpha: 1,
        duration: 500,
        delay: 850,
        ease: 'Sine.easeOut',
      });
    }
    await this.wait(1400);
    await this.waitForPhotoDismiss();
  }

  private waitForPhotoDismiss(): Promise<void> {
    return new Promise((resolve) => {
      if (this.skipped || this.finished) {
        this.photoShowing = false;
        resolve();
        return;
      }
      let settled = false;
      const keyboard = this.input.keyboard;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        keyboard?.off('keydown', onKey);
        this.input.off('pointerdown', onPointer);
        this.cancellers = this.cancellers.filter((entry) => entry !== cancelSelf);
        this.photoShowing = false;
        keyboard?.resetKeys();
        resolve();
      };
      const onKey = (event: KeyboardEvent): void => {
        if (event.repeat) return;
        finish();
      };
      const onPointer = (): void => finish();
      const cancelSelf = (): void => finish();
      keyboard?.on('keydown', onKey);
      this.input.on('pointerdown', onPointer);
      this.cancellers.push(cancelSelf);
    });
  }

  private shake(duration: number, intensity: number): Promise<void> {
    this.cameras.main.shake(duration, intensity);
    return this.wait(duration);
  }

  private skipCutscene(): void {
    if (this.skipped || this.finished) return;
    this.skipped = true;
    this.dialogueContainer.setVisible(false);
    const cancels = this.cancellers.slice();
    this.cancellers = [];
    cancels.forEach((cancel) => cancel());
    this.dialogue = null;
    if (this.finished) return;
    this.finished = true;
    this.cameras.main.fadeOut(260, 13, 17, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.filmPlaylist.length > 0) {
        this.scene.start(this.nextScene, {
          ...(this.nextSceneData ?? {}),
          focusId: this.currentCutsceneId,
        });
      } else {
        this.scene.start(this.nextScene, this.nextSceneData);
      }
    });
  }

  private goNext(): void {
    if (this.finished) return;
    this.finished = true;
    this.skipped = true;
    const cancels = this.cancellers.slice();
    this.cancellers = [];
    cancels.forEach((cancel) => cancel());
    this.dialogue = null;
    if (this.filmPlaylist.length > 0 && this.filmIndex + 1 < this.filmPlaylist.length) {
      const nextIndex = this.filmIndex + 1;
      this.scene.start(SCENE_KEYS.cutscene, {
        cutsceneId: this.filmPlaylist[nextIndex],
        filmPlaylist: this.filmPlaylist,
        filmIndex: nextIndex,
        nextScene: this.nextScene,
        nextSceneData: this.nextSceneData,
      });
      return;
    }
    this.scene.start(this.nextScene, this.nextSceneData);
  }
}
