import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const html = readFileSync(join(DIST, 'index.html'), 'utf8');

writeFileSync(join(DIST, '404.html'), html);

const previewDir = join(DIST, 'preview');
mkdirSync(previewDir, { recursive: true });
writeFileSync(
  join(previewDir, 'index.html'),
  html.replace('<head>', '<head>\n    <base href="../" />'),
);

console.log('GitHub Pages fallbacks written: dist/404.html, dist/preview/index.html');
