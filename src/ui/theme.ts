export const FONT_SANS = 'Verdana, Geneva, sans-serif';

export function hexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}
