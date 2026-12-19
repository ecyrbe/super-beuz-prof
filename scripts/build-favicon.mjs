import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const svg = readFileSync(join(ROOT, 'public', 'favicon.svg'));

const sizes = [16, 32, 48];
const pngs = [];
for (const size of sizes) {
  const buf = await sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();
  pngs.push({ size, buf });
  writeFileSync(join(ROOT, 'public', `favicon-${size}x${size}.png`), buf);
}

const apple = await sharp(svg, { density: 384 }).resize(180, 180).png().toBuffer();
writeFileSync(join(ROOT, 'public', 'apple-touch-icon.png'), apple);

const count = pngs.length;
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(count, 4);
const entries = [];
let offset = 6 + 16 * count;
for (const { size, buf } of pngs) {
  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(buf.length, 8);
  entry.writeUInt32LE(offset, 12);
  entries.push(entry);
  offset += buf.length;
}
writeFileSync(
  join(ROOT, 'public', 'favicon.ico'),
  Buffer.concat([header, ...entries, ...pngs.map((entry) => entry.buf)]),
);

console.log('Favicon assets written to public/');
