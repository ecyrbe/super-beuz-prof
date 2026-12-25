import Phaser from 'phaser';
import { VIEW_W } from '../config/constants';
import { FONT_SANS, UI_TEXT_COLORS } from './theme';
import { addArcadeText } from './titleViewHelpers';

const OPTIONS_W = 324;
const OPTIONS_H = 188;
const OPTIONS_X = (VIEW_W - OPTIONS_W) / 2;
const OPTIONS_Y = 12;
const OPTIONS_ROW_FIRST = 51;
const OPTIONS_ROW_STEP = 18;

export interface OptionPanelItem<T extends string> {
  id: T;
  label: string;
  value?: string;
  valueColor?: string;
  arrows?: boolean;
}

export interface OptionPanelConfig<T extends string> {
  title: string;
  items: readonly OptionPanelItem<T>[];
  hint: string;
  help?: string;
  helpFor?: (id: T) => string;
  onHover?: (index: number) => void;
  onClick?: (index: number, pointer: Phaser.Input.Pointer) => void;
  centered?: boolean;
  titleY?: number;
  rowFirstY?: number;
}

interface OptionPanelRow<T extends string> {
  id: T;
  label: Phaser.GameObjects.Text;
  indicator: Phaser.GameObjects.Text;
  leftArrow?: Phaser.GameObjects.Text;
  rightArrow?: Phaser.GameObjects.Text;
  value?: Phaser.GameObjects.Text;
}

export class OptionPanel<T extends string> {
  private readonly config: OptionPanelConfig<T>;
  private readonly rows: OptionPanelRow<T>[] = [];
  private readonly helpText: Phaser.GameObjects.Text;
  private selected = 0;

  constructor(
    scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    config: OptionPanelConfig<T>,
  ) {
    this.config = config;

    addArcadeText(
      scene,
      parent,
      config.title,
      VIEW_W / 2,
      config.titleY ?? OPTIONS_Y + 14,
      15,
      UI_TEXT_COLORS.gold,
    );

    const rowFirstY = config.rowFirstY ?? OPTIONS_ROW_FIRST;
    config.items.forEach((item, index) => {
      const y = rowFirstY + index * OPTIONS_ROW_STEP;
      const centered = config.centered === true;
      const indicator = addArcadeText(
        scene,
        parent,
        '>',
        centered ? 0 : OPTIONS_X + 11,
        y,
        10,
        UI_TEXT_COLORS.gold,
        { originX: centered ? 0.5 : 0 },
      ).setVisible(false);
      const label = addArcadeText(
        scene,
        parent,
        item.label,
        centered ? VIEW_W / 2 : OPTIONS_X + 22,
        y,
        10,
        UI_TEXT_COLORS.cream,
        { originX: centered ? 0.5 : 0 },
      );
      if (centered) {
        indicator.setX(Math.round(VIEW_W / 2 - label.displayWidth / 2 - 10));
      }
      const row: OptionPanelRow<T> = { id: item.id, label, indicator };
      if (item.arrows) {
        row.leftArrow = addArcadeText(
          scene,
          parent,
          '<',
          OPTIONS_X + OPTIONS_W - 110,
          y,
          10,
          UI_TEXT_COLORS.cream,
        );
        row.value = addArcadeText(
          scene,
          parent,
          item.value ?? '',
          OPTIONS_X + OPTIONS_W - 60,
          y,
          9,
          item.valueColor ?? UI_TEXT_COLORS.cream,
        );
        row.rightArrow = addArcadeText(
          scene,
          parent,
          '>',
          OPTIONS_X + OPTIONS_W - 16,
          y,
          10,
          UI_TEXT_COLORS.cream,
        );
      } else if (item.value !== undefined) {
        row.value = addArcadeText(
          scene,
          parent,
          item.value,
          OPTIONS_X + OPTIONS_W - 16,
          y,
          9,
          item.valueColor ?? UI_TEXT_COLORS.cream,
          { originX: 1 },
        );
      }
      this.rows.push(row);

      const zone = scene.add
        .zone(VIEW_W / 2, y, OPTIONS_W - 12, OPTIONS_ROW_STEP - 2)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.config.onHover?.(index));
      zone.on('pointerdown', (pointer: Phaser.Input.Pointer) =>
        this.config.onClick?.(index, pointer),
      );
      parent.add(zone);
    });

    this.helpText = scene.add
      .text(VIEW_W / 2, OPTIONS_Y + OPTIONS_H - 38, config.help ?? '', {
        fontFamily: FONT_SANS,
        fontSize: '6px',
        color: UI_TEXT_COLORS.cream,
        stroke: UI_TEXT_COLORS.ink,
        strokeThickness: 1.5,
        align: 'center',
        wordWrap: { width: OPTIONS_W - 24 },
        lineSpacing: 2,
      })
      .setOrigin(0.5, 0);
    parent.add(this.helpText);

    parent.add(
      scene.add
        .text(VIEW_W / 2, OPTIONS_Y + OPTIONS_H - 11, config.hint, {
          fontFamily: FONT_SANS,
          fontSize: '7px',
          fontStyle: 'bold',
          color: UI_TEXT_COLORS.cream,
          stroke: UI_TEXT_COLORS.ink,
          strokeThickness: 1.5,
        })
        .setOrigin(0.5),
    );
  }

  get count(): number {
    return this.rows.length;
  }

  get selectedIndex(): number {
    return this.selected;
  }

  select(index: number): void {
    if (index < 0 || index >= this.rows.length) return;
    this.selected = index;
    const color = (selected: boolean): string =>
      selected ? UI_TEXT_COLORS.gold : UI_TEXT_COLORS.cream;
    this.rows.forEach((row, i) => {
      const rowColor = color(i === index);
      row.label.setColor(rowColor);
      row.indicator.setVisible(i === index).setColor(rowColor);
      row.leftArrow?.setColor(rowColor);
      row.rightArrow?.setColor(rowColor);
      row.value?.setColor(rowColor);
    });
    const id = this.rows[index].id;
    const help = this.config.helpFor?.(id) ?? this.config.help ?? '';
    this.helpText.setText(help);
  }

  setValue(id: T, text: string): void {
    const row = this.rows.find((entry) => entry.id === id);
    row?.value?.setText(text);
  }
}
