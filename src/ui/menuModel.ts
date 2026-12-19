export interface MenuEntry {
  enabled: boolean;
}

export function moveMenuSelection(
  entries: readonly MenuEntry[],
  current: number,
  delta: 1 | -1,
): number {
  const count = entries.length;
  if (count === 0) return 0;
  const start = Math.min(count - 1, Math.max(0, current));
  let index = start;
  for (let step = 0; step < count; step++) {
    index = (index + delta + count) % count;
    if (entries[index].enabled) return index;
  }
  return start;
}
