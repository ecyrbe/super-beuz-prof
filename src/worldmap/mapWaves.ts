import { UI_COLORS } from '../ui/theme';
import type Phaser from 'phaser';
import type { MapWaveMark } from '../art/mapArt';

export function drawMapWaves(
  g: Phaser.GameObjects.Graphics,
  marks: readonly MapWaveMark[],
  timeMs: number,
): void {
  g.clear();
  const t = timeMs / 1000;
  const segments = 6;
  for (const wave of marks) {
    const phase = wave.phase;
    const drift = Math.sin(t * 0.85 + phase) * 1.8;
    const bob = Math.sin(t * 1.8 + phase * 1.2) * 1.0;
    const crest = wave.height * (0.85 + 0.15 * Math.sin(t * 2.2 + phase * 0.8));
    const alpha = 0.28 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.5 + phase));
    g.lineStyle(0.8, UI_COLORS.white, alpha);
    g.beginPath();
    const ox = wave.x + drift;
    const oy = wave.y + bob;
    g.moveTo(ox, oy);
    for (let i = 1; i <= segments; i++) {
      const u = i / segments;
      g.lineTo(ox + wave.width * u, oy - Math.sin(Math.PI * u) * crest);
    }
    g.strokePath();
  }
}
