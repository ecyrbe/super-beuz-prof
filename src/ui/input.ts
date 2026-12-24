import Phaser from 'phaser';

export function isKeyDown(keys: readonly Phaser.Input.Keyboard.Key[]): boolean {
  return keys.some((key) => key.isDown);
}

export function justPressedAny(keys: readonly Phaser.Input.Keyboard.Key[]): boolean {
  return keys.some((key) => Phaser.Input.Keyboard.JustDown(key));
}
