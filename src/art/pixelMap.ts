export type PixelMap = readonly string[];

export function mapWidth(map: PixelMap): number {
  return map[0]?.length ?? 0;
}

export function mapHeight(map: PixelMap): number {
  return map.length;
}

export function validateMap(
  name: string,
  map: PixelMap,
  palette: Readonly<Record<string, string>>,
): string[] {
  const errors: string[] = [];
  if (map.length === 0) return [`${name}: empty map`];
  const width = map[0].length;
  map.forEach((row, y) => {
    if (row.length !== width) {
      errors.push(`${name}: row ${y} has length ${row.length}, expected ${width}`);
    }
    for (const ch of row) {
      if (ch !== '.' && !(ch in palette)) {
        errors.push(`${name}: row ${y} has unknown palette char '${ch}'`);
      }
    }
  });
  return errors;
}

export function flipH(map: PixelMap): PixelMap {
  return map.map((row) => [...row].reverse().join(''));
}

export function replaceRows(map: PixelMap, replacements: Readonly<Record<number, string>>): PixelMap {
  return map.map((row, y) => replacements[y] ?? row);
}

export function composeMaps(...parts: readonly PixelMap[]): PixelMap {
  return parts.flatMap((part) => [...part]);
}

export function breatheFrame(map: PixelMap, splitRow: number): PixelMap {
  const blank = '.'.repeat(map[0]?.length ?? 0);
  const out: string[] = [blank];
  for (let y = 1; y < map.length; y++) {
    if (y < splitRow) out.push(map[y - 1]);
    else out.push(map[y]);
  }
  return out;
}

export function drawMap(
  ctx: CanvasRenderingContext2D,
  map: PixelMap,
  palette: Readonly<Record<string, string>>,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
): void {
  for (let y = 0; y < map.length; y++) {
    const row = map[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(offsetX + x * scale, offsetY + y * scale, scale, scale);
    }
  }
}

export function drawMapToCanvas(
  canvas: HTMLCanvasElement,
  map: PixelMap,
  palette: Readonly<Record<string, string>>,
  scale = 1,
): void {
  canvas.width = mapWidth(map) * scale;
  canvas.height = mapHeight(map) * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMap(ctx, map, palette, scale);
}
