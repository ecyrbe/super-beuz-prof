import { UI_COLORS, UI_TEXT_COLORS } from './theme';
import { FONT_SANS } from './theme';
import Phaser from 'phaser';
import { FAR_LAYER_WIDTH } from '../art/backdrops';
import { CHARACTERS } from '../art/sprites';
import { TITLE_GROUND_SURFACE, TITLE_TEXTURES } from '../art/titleArt';
import { VIEW_W } from '../config/constants';
import { fr } from '../i18n/fr';
import { RENDER_SCALE } from './hiDpi';
import { buildTitleLineup, estimateNameWidth } from './titleLayout';
import { buildTitleLogo, TITLE_LOGO_SIZE } from './titleLogo';

const LOGO_STROKE = 4;
const GROUND_Y = 184;
const BASELINE_Y = 187;
const NAME_Y = 196;
const NAME_FONT_SIZE = 9;
const FLYING_GRI = {
  baseY: 102,
  bobAmplitude: 5,
  bobSpeed: 0.0021,
  margin: 36,
  oneWayMs: 12000,
  labelOffsetY: 13,
} as const;

interface LineupActor {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  nameLabel: Phaser.GameObjects.Text;
  order: number;
}

interface Petal {
  image: Phaser.GameObjects.Image;
  baseX: number;
  phase: number;
  sway: number;
  swaySpeed: number;
  speed: number;
  flutter: number;
  baseScale: number;
}

export class TitleStageView {
  readonly logoContainer: Phaser.GameObjects.Container;
  private readonly scene: Phaser.Scene;
  private readonly nameColors: Readonly<Record<'ally' | 'hero' | 'villain' | 'semi', string>>;
  private farLayer!: Phaser.GameObjects.Image;
  private lineupActors: LineupActor[] = [];
  private flyingGri: { sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text } | null =
    null;
  private flyingGriOffset = 0;
  private petals: Petal[] = [];

  constructor(
    scene: Phaser.Scene,
    nameColors: Readonly<Record<'ally' | 'hero' | 'villain' | 'semi', string>>,
  ) {
    this.scene = scene;
    this.nameColors = nameColors;
    this.buildBackdrop();
    this.buildLogo();
    this.logoContainer = this.createdLogo;
    this.buildFlyingGri();
    this.buildLineup();
    this.flyingGriOffset = -this.scene.time.now;
  }

  private createdLogo!: Phaser.GameObjects.Container;
  private buildBackdrop(): void {

    this.scene.add.image(0, 0, 'bg-campus-sky').setOrigin(0, 0).setDepth(-20);
    this.farLayer = this.scene.add.image(0, 0, 'bg-campus-far').setOrigin(0, 0).setDepth(-15);
    const span = FAR_LAYER_WIDTH - VIEW_W;
    this.scene.tweens.add({
      targets: this.farLayer,
      x: -span,
      duration: 52000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.createPetals();
  }

  private createPetals(): void {

    const colors = [UI_COLORS.paper, UI_COLORS.gold, UI_COLORS.paper, UI_COLORS.crimson, UI_COLORS.tealBright, UI_COLORS.gold];
    for (let i = 0; i < 16; i++) {
      const baseScale = i % 5 === 0 ? 2 : 1;
      const image = this.scene.add
        .image(
          Math.random() * VIEW_W,
          Math.random() * (GROUND_Y - 12),
          TITLE_TEXTURES.petal,
        )
        .setDepth(5)
        .setTint(colors[i % colors.length])
        .setAlpha(0.5 + Math.random() * 0.35)
        .setScale(baseScale);
      this.petals.push({
        image,
        baseX: image.x,
        phase: Math.random() * Math.PI * 2,
        sway: 4 + Math.random() * 8,
        swaySpeed: 0.0007 + Math.random() * 0.0009,
        speed: 9 + Math.random() * 12,
        flutter: 0.002 + Math.random() * 0.002,
        baseScale,
      });
    }
  }

  private updatePetals(time: number, delta: number): void {

    const seconds = Math.min(delta, 50) / 1000;
    for (const petal of this.petals) {
      const image = petal.image;
      let y = image.y + petal.speed * seconds;
      if (y > GROUND_Y + 8) {
        y = -6;
        petal.baseX = Math.random() * VIEW_W;
        petal.phase = Math.random() * Math.PI * 2;
      }
      image.y = y;
      image.x = petal.baseX + Math.sin(petal.phase + time * petal.swaySpeed) * petal.sway;
      image.scaleX =
        petal.baseScale * Math.max(0.3, Math.abs(Math.cos(petal.phase + time * petal.flutter)));
    }
  }


  private buildLogo(): void {

    const container = this.scene.add.container(0, 0).setDepth(15);
    const letters = buildTitleLogo(
      this.scene,
      fr.gameTitle,
      TITLE_LOGO_SIZE,
      LOGO_STROKE,
      VIEW_W / 2,
      24,
    );
    container.add(letters);
    const tagline = this.scene.add.image(VIEW_W / 2, 59, TITLE_TEXTURES.tagline);
    container.add(tagline);
    this.createdLogo = container;
  }

  private buildFlyingGri(): void {

    const griName = CHARACTERS.find((character) => character.id === 'gri')?.shortName ?? 'Gri';
    const sprite = this.scene.add
      .sprite(-FLYING_GRI.margin, FLYING_GRI.baseY, 'gri-fly-0')
      .setDepth(6)
      .setAlpha(0);
    sprite.play('gri-fly');
    const label = this.scene.add
      .text(-FLYING_GRI.margin, FLYING_GRI.baseY + FLYING_GRI.labelOffsetY, griName, {
        fontFamily: FONT_SANS,
        fontSize: '7px',
        fontStyle: 'bold',
        color: this.nameColors.semi,
      })
      .setOrigin(0.5)
      .setShadow(RENDER_SCALE, RENDER_SCALE, UI_TEXT_COLORS.plumInk, 0, true, true)
      .setDepth(7)
      .setAlpha(0);
    this.scene.tweens.add({ targets: [sprite, label], alpha: 1, duration: 400, delay: 650 });
    this.flyingGri = { sprite, label };
  }

  private updateFlyingGri(time: number): void {

    if (!this.flyingGri) return;
    const t = Math.max(0, time + this.flyingGriOffset);
    const cycle = (t % (FLYING_GRI.oneWayMs * 2)) / FLYING_GRI.oneWayMs;
    const goingRight = cycle < 1;
    const progress = goingRight ? cycle : 2 - cycle;
    const travel = VIEW_W + FLYING_GRI.margin * 2;
    const x = -FLYING_GRI.margin + progress * travel;
    const y = FLYING_GRI.baseY + Math.sin(t * FLYING_GRI.bobSpeed) * FLYING_GRI.bobAmplitude;
    const { sprite, label } = this.flyingGri;
    sprite.setPosition(Math.round(x), Math.round(y));
    sprite.setFlipX(!goingRight);
    label.setPosition(Math.round(x), Math.round(y) + FLYING_GRI.labelOffsetY);
  }

  private buildLineup(): void {

    this.scene.add
      .image(0, GROUND_Y - TITLE_GROUND_SURFACE, TITLE_TEXTURES.ground)
      .setOrigin(0, 0)
      .setDepth(8);

    const measureCtx = document.createElement('canvas').getContext('2d');
    const measureName = (name: string): number => {
      if (!measureCtx) return estimateNameWidth(name, NAME_FONT_SIZE);
      measureCtx.font = `bold ${NAME_FONT_SIZE}px ${FONT_SANS}`;
      return measureCtx.measureText(name).width;
    };
    const slots = buildTitleLineup(VIEW_W, measureName);
    const centerOut = [...slots].sort(
      (a, b) => Math.abs(a.x - VIEW_W / 2) - Math.abs(b.x - VIEW_W / 2),
    );
    const orderOf = new Map(centerOut.map((slot, index) => [slot.id, index]));

    for (const slot of slots) {
      const shadow = this.scene.add
        .ellipse(slot.x, BASELINE_Y - 1, Math.round(slot.width * 0.72), 4, UI_COLORS.deepPurple, 0.22)
        .setDepth(9)
        .setAlpha(0);
      const sprite = this.scene.add
        .sprite(slot.x, BASELINE_Y + 6, `${slot.id}-idle-0`)
        .setOrigin(0.5, 1)
        .setDepth(10)
        .setAlpha(0);
      sprite.play(`${slot.id}-idle`);
      const nameLabel = this.scene.add
        .text(slot.x, NAME_Y, slot.name, {
          fontFamily: FONT_SANS,
          fontSize: `${NAME_FONT_SIZE}px`,
          fontStyle: 'bold',
          color: this.nameColors[slot.group],
        })
        .setOrigin(0.5)
        .setShadow(RENDER_SCALE, RENDER_SCALE, UI_TEXT_COLORS.plumInk, 0, true, true)
        .setDepth(12)
        .setAlpha(0);
      this.lineupActors.push({
        sprite,
        shadow,
        nameLabel,
        order: orderOf.get(slot.id) ?? 0,
      });
    }
  }



  update(time: number, delta: number): void {
    this.updatePetals(time, delta);
    this.updateFlyingGri(time);
  }

  playIntro(): void {
    const logo = this.logoContainer;
    logo.setAlpha(0);
    logo.y = -30;
    this.scene.tweens.add({
      targets: logo,
      y: 0,
      alpha: 1,
      duration: 460,
      delay: 60,
      ease: 'Back.easeOut',
    });
    for (const actor of this.lineupActors) {
      const delay = 280 + actor.order * 45;
      this.scene.tweens.add({
        targets: actor.sprite,
        y: BASELINE_Y,
        alpha: 1,
        duration: 360,
        delay,
        ease: 'Back.easeOut',
      });
      this.scene.tweens.add({
        targets: actor.shadow,
        alpha: 1,
        duration: 200,
        delay: delay + 120,
      });
      this.scene.tweens.add({
        targets: actor.nameLabel,
        alpha: 1,
        duration: 220,
        delay: delay + 160,
      });
    }
  }
}
