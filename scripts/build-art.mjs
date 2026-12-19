import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PALETTE } from '../src/config/palette.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHARACTER_DIR = join(ROOT, 'art-src', 'characters');
const ASSET_DIR = join(ROOT, 'art-src', 'assets');
const RASTER_DIR = join(ROOT, 'src', 'art', 'sprites', 'raster');
const MANIFEST_DIR = join(ROOT, 'src', 'art', 'sprites', 'generated');
const MANIFEST_FILE = join(MANIFEST_DIR, 'rasterManifest.ts');
const MAGIC = [0x50, 0x58, 0x31, 0x00]; // "PX1\0"
const HEADER = 8;
const RASTER_SCALE = 2;

const PALETTE_CHARS = Object.keys(PALETTE);
const CHAR_TO_INDEX = new Map(PALETTE_CHARS.map((ch, index) => [ch, index + 1]));

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

const ENTRIES = Object.entries(PALETTE).map(([ch, hex]) => ({ ch, ...hexToRgb(hex) }));

function nearestChar(r, g, b) {
  let best = ENTRIES[0];
  let bestDist = Infinity;
  for (const entry of ENTRIES) {
    const dr = entry.r - r;
    const dg = entry.g - g;
    const db = entry.b - b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = entry;
    }
  }
  return best.ch;
}

function attr(svg, name) {
  const match = svg.match(new RegExp(`${name}="([^"]+)"`));
  return match ? match[1] : null;
}

function withPose(svg, pose) {
  const style = `<style>g[data-pose]{display:none}g[data-pose="${pose}"]{display:inline}</style>`;
  return svg.replace(/<svg([^>]*)>/, `<svg$1>${style}`);
}

async function renderRows(svg, pw, ph, pose) {
  const source = pose ? withPose(svg, pose) : svg;
  const { data, info } = await sharp(Buffer.from(source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const scaleX = info.width / pw;
  const scaleY = info.height / ph;
  if (!Number.isInteger(scaleX) || !Number.isInteger(scaleY)) {
    throw new Error(`rendered size ${info.width}x${info.height} is not a multiple of ${pw}x${ph}`);
  }

  const rows = [];
  for (let py = 0; py < ph; py++) {
    let row = '';
    for (let px = 0; px < pw; px++) {
      const counts = new Map();
      let transparent = 0;
      for (let sy = py * scaleY; sy < (py + 1) * scaleY; sy++) {
        for (let sx = px * scaleX; sx < (px + 1) * scaleX; sx++) {
          const idx = (sy * info.width + sx) * 4;
          if (data[idx + 3] < 128) {
            transparent++;
            continue;
          }
          const ch = nearestChar(data[idx], data[idx + 1], data[idx + 2]);
          counts.set(ch, (counts.get(ch) ?? 0) + 1);
        }
      }
      let bestCh = '.';
      let bestCount = transparent;
      for (const [ch, count] of counts) {
        if (count > bestCount) {
          bestCount = count;
          bestCh = ch;
        }
      }
      row += bestCh;
    }
    rows.push(row);
  }
  return rows;
}

/** Same rule as src/art/pixelMap.ts breatheFrame: upper body shifts down 1 px. */
function breatheRows(rows, splitRow) {
  const blank = '.'.repeat(rows[0]?.length ?? 0);
  const out = [blank];
  for (let y = 1; y < rows.length; y++) {
    if (y < splitRow) out.push(rows[y - 1]);
    else out.push(rows[y]);
  }
  return out;
}

function encodeRaster(rows) {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const out = Buffer.alloc(HEADER + width * height);
  for (let i = 0; i < MAGIC.length; i++) out[i] = MAGIC[i];
  out.writeUInt16LE(width, 4);
  out.writeUInt16LE(height, 6);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      const index = CHAR_TO_INDEX.get(ch);
      if (index === undefined) throw new Error(`Unknown palette char '${ch}'`);
      out[HEADER + y * width + x] = index;
    }
  }
  return out;
}

const outputs = [];
const emitted = new Set();

function addOutput(key, rows, source, svgWidth, svgHeight) {
  if (emitted.has(key)) throw new Error(`Duplicate sprite key '${key}'`);
  if (!/^[a-z0-9-]+$/.test(key)) throw new Error(`Unsafe sprite key '${key}'`);
  emitted.add(key);
  outputs.push({ key, rows, source, width: svgWidth, height: svgHeight });
}

async function buildCharacters() {
  const files = readdirSync(CHARACTER_DIR).filter((name) => name.endsWith('.svg')).sort();
  for (const file of files) {
    const svg = readFileSync(join(CHARACTER_DIR, file), 'utf8');
    const id = attr(svg, 'data-id') ?? file.replace(/\.svg$/, '');
    const pw = Number(attr(svg, 'data-pixel-width'));
    const ph = Number(attr(svg, 'data-pixel-height'));
    const splitRowRaw = attr(svg, 'data-split-row');
    const splitRow = splitRowRaw ? Number(splitRowRaw) : null;
    if (!pw || !ph) throw new Error(`${file}: missing data-pixel-width / data-pixel-height`);
    const framesSpec = attr(svg, 'data-frames');

    if (framesSpec) {
      for (const part of framesSpec.split(';')) {
        const [frameName, pose] = part.split('=').map((s) => s.trim());
        if (!frameName || !pose) throw new Error(`${file}: bad data-frames entry "${part}"`);
        const rows = await renderRows(svg, pw * RASTER_SCALE, ph * RASTER_SCALE, pose);
        addOutput(`${id}-${frameName}`, rows, `characters/${file}`, pw, ph);
        if (frameName === 'idle-0' && splitRow !== null) {
          addOutput(`${id}-idle-1`, breatheRows(rows, splitRow * RASTER_SCALE), `characters/${file}`, pw, ph);
        }
      }
    } else {
      const rows = await renderRows(svg, pw * RASTER_SCALE, ph * RASTER_SCALE, null);
      addOutput(`${id}-idle-0`, rows, `characters/${file}`, pw, ph);
      if (splitRow !== null) {
        addOutput(`${id}-idle-1`, breatheRows(rows, splitRow * RASTER_SCALE), `characters/${file}`, pw, ph);
      }
    }
    console.log(`${file} -> ${id} (${pw}x${ph})`);
  }
}

async function buildAssets() {
  const files = readdirSync(ASSET_DIR).filter((name) => name.endsWith('.svg')).sort();
  for (const file of files) {
    const svg = readFileSync(join(ASSET_DIR, file), 'utf8');
    const id = attr(svg, 'data-id') ?? file.replace(/\.svg$/, '');
    const pw = Number(attr(svg, 'data-pixel-width'));
    const ph = Number(attr(svg, 'data-pixel-height'));
    const splitRowRaw = attr(svg, 'data-split-row');
    const splitRow = splitRowRaw ? Number(splitRowRaw) : null;
    if (!pw || !ph) throw new Error(`${file}: missing data-pixel-width / data-pixel-height`);
    const framesSpec = attr(svg, 'data-frames');

    if (framesSpec) {
      for (const part of framesSpec.split(';')) {
        const [frameName, pose] = part.split('=').map((s) => s.trim());
        if (!frameName || !pose) throw new Error(`${file}: bad data-frames entry "${part}"`);
        const rows = await renderRows(svg, pw * RASTER_SCALE, ph * RASTER_SCALE, pose);
        addOutput(`${id}-${frameName}`, rows, `assets/${file}`, pw, ph);
        if (frameName === 'idle-0' && splitRow !== null) {
          addOutput(`${id}-idle-1`, breatheRows(rows, splitRow * RASTER_SCALE), `assets/${file}`, pw, ph);
        }
      }
    } else {
      const rows = await renderRows(svg, pw * RASTER_SCALE, ph * RASTER_SCALE, null);
      addOutput(id, rows, `assets/${file}`, pw, ph);
      if (splitRow !== null) {
        addOutput(`${id}-idle-1`, breatheRows(rows, splitRow * RASTER_SCALE), `assets/${file}`, pw, ph);
      }
    }
    console.log(`${file} -> ${id} (${pw}x${ph})`);
  }
}

await buildCharacters();
await buildAssets();

// Write binary raster files; remove stale .px files.
mkdirSync(RASTER_DIR, { recursive: true });
const keep = new Set(outputs.map((entry) => `${entry.key}.px`));
for (const existing of readdirSync(RASTER_DIR)) {
  if (existing.endsWith('.px') && !keep.has(existing)) rmSync(join(RASTER_DIR, existing));
}
for (const entry of outputs) {
  writeFileSync(join(RASTER_DIR, `${entry.key}.px`), encodeRaster(entry.rows));
}

// Generated manifest with bundled asset URLs + metadata (no pixel data in code).
mkdirSync(MANIFEST_DIR, { recursive: true });
const lines = [
  '// Generated by scripts/build-art.mjs from art-src/**/*.svg — do not edit by hand.',
  "import type { RasterEntry } from '../../rasterFormat';",
  ...outputs.map((entry, index) => `import s${index} from '../raster/${entry.key}.px?url';`),
  '',
  'export const RASTER_SPRITES: Readonly<Record<string, RasterEntry>> = {',
  ...outputs.map(
    (entry, index) =>
      `  '${entry.key}': { url: s${index}, width: ${entry.width}, height: ${entry.height}, source: '${entry.source}' },`,
  ),
  '};',
  '',
  'export const RASTER_KEYS: readonly string[] = Object.keys(RASTER_SPRITES);',
  '',
];
writeFileSync(MANIFEST_FILE, lines.join('\n'), 'utf8');
console.log(`raster: ${outputs.length} .px files + rasterManifest.ts (${outputs.length} keys)`);
