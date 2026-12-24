import { UI_TEXT_COLORS } from './theme';
import type Phaser from 'phaser';

export const TITLE_LOGO_FONT = '"Arial Black", "Segoe UI", Verdana, sans-serif';
export const TITLE_LOGO_SIZE = 27;
export const TITLE_LOGO_OUTLINE = UI_TEXT_COLORS.deepPurple;
export const TITLE_LOGO_COLORS: readonly string[] = [
  UI_TEXT_COLORS.coralRed,
  UI_TEXT_COLORS.gold,
  UI_TEXT_COLORS.green,
  UI_TEXT_COLORS.blue,
  UI_TEXT_COLORS.orangeBright,
  UI_TEXT_COLORS.pink,
  UI_TEXT_COLORS.teal,
  UI_TEXT_COLORS.violet,
  UI_TEXT_COLORS.gold,
  UI_TEXT_COLORS.coralRed,
  UI_TEXT_COLORS.lime,
  UI_TEXT_COLORS.orangeBright,
  UI_TEXT_COLORS.blue,
];

export interface TitleLogoOptions {
  animate?: boolean;
  tweenSink?: Phaser.Tweens.Tween[];
  maxWidth?: number;
  colorOffset?: number;
}

export function buildTitleLogo(
  scene: Phaser.Scene,
  text: string,
  fontSize: number,
  strokeThickness: number,
  cx: number,
  cy: number,
  options: TitleLogoOptions = {},
): Phaser.GameObjects.Container {
  const holder = scene.add.container(cx, cy);
  const scale = fontSize / TITLE_LOGO_SIZE;
  const spaceAdvance = Math.round(fontSize * 0.36);
  const tracking = Math.max(1, Math.round(scale));
  const shadowX = Math.max(1, Math.round(2 * scale));
  const shadowY = Math.max(1, Math.round(3 * scale));
  const waveAmp = Math.max(1, Math.round(2 * scale));
  const bobAmp = Math.max(1, Math.round(2 * scale));
  const animate = options.animate !== false;

  interface LetterEntry {
    letter: Phaser.GameObjects.Container;
    x: number;
    index: number;
  }
  const entries: LetterEntry[] = [];
  let cursor = 0;
  let colorIndex = options.colorOffset ?? 0;
  let letterIndex = 0;

  for (const char of [...text]) {
    if (char === ' ') {
      cursor += spaceAdvance;
      continue;
    }
    const color = TITLE_LOGO_COLORS[colorIndex % TITLE_LOGO_COLORS.length];
    colorIndex += 1;
    const shadow = scene.add
      .text(shadowX, shadowY, char, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color: TITLE_LOGO_OUTLINE,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness: strokeThickness + 1,
      })
      .setOrigin(0, 0.5);
    const face = scene.add
      .text(0, 0, char, {
        fontFamily: TITLE_LOGO_FONT,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: TITLE_LOGO_OUTLINE,
        strokeThickness,
      })
      .setOrigin(0, 0.5);
    const letter = scene.add.container(cursor, 0, [shadow, face]);
    entries.push({ letter, x: cursor, index: letterIndex });
    cursor += face.displayWidth + tracking;
    letterIndex += 1;
  }

  const totalWidth = cursor - tracking;
  const startX = -totalWidth / 2;
  for (const entry of entries) {
    const waveY = Math.round(Math.sin(entry.index * 0.95) * waveAmp);
    entry.letter.setPosition(Math.round(startX + entry.x), waveY);
    entry.letter.setAngle(Math.round(Math.cos(entry.index * 0.95) * 40) / 10);
    holder.add(entry.letter);
    if (animate) {
      const bob = scene.tweens.add({
        targets: entry.letter,
        y: waveY - bobAmp,
        duration: 620,
        delay: entry.index * 55,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      options.tweenSink?.push(bob);
    }
  }

  if (options.maxWidth !== undefined && totalWidth > options.maxWidth && totalWidth > 0) {
    holder.setScale(options.maxWidth / totalWidth);
  }
  return holder;
}
