import {
  BEUZ_ANIMS,
  findAnim,
  idleAnimKey,
  NPC_IDLE_ANIMS,
  NPC_SIDE_IDLE_ANIMS,
  NPC_WALK_ANIMS,
  type AnimDef,
} from '../art/animations';
import { BACKDROP_THEMES, drawBackdropPreview } from '../art/backdrops';
import { drawMapToCanvas, type PixelMap } from '../art/pixelMap';
import { CHARACTERS, RASTER_SPRITES } from '../art/sprites';
import { loadRasterPixelMaps } from '../art/sprites/rasterLoader';
import { listReviewCutscenes } from '../cutscenes/review';
import { PALETTE, PALETTE_LABELS } from '../config/palette';
import { fr } from '../i18n/fr';
import { BOSS_DEFS, type BossId } from '../systems/bossRules';
import { appBaseUrl, appQueryUrl } from '../ui/routes';
import { CAMPAIGN_NODES, isPlayableNode } from '../worldmap/campaign';
import './preview.css';

const ZOOM = 2;

const SVG_SOURCES = import.meta.glob('../../art-src/characters/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const ASSET_SVG_SOURCES = import.meta.glob('../../art-src/assets/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function spriteCanvas(map: PixelMap, scale: number): HTMLCanvasElement {
  const canvas = h('canvas', 'pixel-canvas');
  drawMapToCanvas(canvas, map, PALETTE, scale);
  return canvas;
}

function checkerFrame(...children: HTMLElement[]): HTMLDivElement {
  const frame = h('div', 'sprite-frame');
  for (const child of children) frame.append(child);
  return frame;
}

interface AnimView {
  canvas: HTMLCanvasElement;
  frames: readonly PixelMap[];
  frameRate: number;
  lastIndex: number;
}

export async function mountPreview(): Promise<void> {
  const SPRITES = await loadRasterPixelMaps();
  document.body.classList.add('preview-body');
  document.documentElement.lang = 'fr';
  document.title = fr.preview.pageTitle;

  const root = document.getElementById('game') ?? document.body;
  root.classList.add('preview-root');
  root.innerHTML = '';

  const animViews: AnimView[] = [];

  const registerAnimView = (anim: AnimDef): HTMLCanvasElement | null => {
    const frames = anim.frames
      .map((key) => SPRITES[key])
      .filter((map): map is PixelMap => map !== undefined);
    if (frames.length === 0) return null;
    const canvas = h('canvas', 'pixel-canvas');
    drawMapToCanvas(canvas, frames[0], PALETTE, ZOOM);
    animViews.push({ canvas, frames, frameRate: anim.frameRate, lastIndex: 0 });
    return canvas;
  };

  const addAnimCard = (container: HTMLElement, anim: AnimDef, metaText: string) => {
    const canvas = registerAnimView(anim);
    if (!canvas) return;
    const animCard = h('article', 'anim-card');
    animCard.append(checkerFrame(canvas), h('p', 'anim-meta', metaText));
    container.append(animCard);
  };

  const header = h('header', 'preview-header');
  const title = h('h1', 'preview-title', fr.preview.heading);
  const back = h('a', 'preview-back', fr.preview.backToGame);
  back.href = appBaseUrl();
  const note = h('p', 'preview-note', fr.preview.note);
  header.append(title, back, note);
  root.append(header);

  const playableNodes = CAMPAIGN_NODES.filter(isPlayableNode);
  const nodeCopy = fr.worldmap.nodes as Record<string, { label: string; title: string }>;
  const levelsSection = h('section', 'preview-section');
  levelsSection.append(
    h('h2', 'section-title', `${fr.preview.levelsHeading} (${playableNodes.length})`),
  );
  levelsSection.append(h('p', 'preview-note-inline', fr.preview.levelsNote));
  const levelsGrid = h('div', 'cutscene-grid');
  for (const node of playableNodes) {
    const copy = nodeCopy[node.id] ?? { label: node.id, title: node.id };
    const card = h('article', 'cutscene-card');
    card.append(
      h('h3', 'cutscene-name', copy.title),
      h('code', 'cutscene-id', `${node.id} · ${node.kind === 'boss' ? 'boss' : 'niveau'}`),
    );
    const play = h('a', 'cutscene-play', `▶ ${fr.preview.playLevel}`);
    play.href = appQueryUrl(`?level=${encodeURIComponent(node.id)}`);
    play.target = '_blank';
    play.rel = 'noopener';
    card.append(play);
    levelsGrid.append(card);
  }
  levelsSection.append(levelsGrid);
  root.append(levelsSection);

  const bossNodes = playableNodes.filter((node) => node.kind === 'boss');
  const bossesSection = h('section', 'preview-section');
  bossesSection.append(
    h('h2', 'section-title', `${fr.preview.bossFightsHeading} (${bossNodes.length})`),
  );
  bossesSection.append(h('p', 'preview-note-inline', fr.preview.bossFightsNote));
  const bossesGrid = h('div', 'cutscene-grid');
  for (const node of bossNodes) {
    const copy = nodeCopy[node.id] ?? { label: node.id, title: node.id };
    const boss = BOSS_DEFS[node.boss as BossId];
    const card = h('article', 'cutscene-card');
    card.append(
      h('h3', 'cutscene-name', `${boss?.name ?? node.boss} — ${copy.title}`),
      h('code', 'cutscene-id', `boss=${node.id} · ${boss?.power ?? ''}`),
    );
    const play = h('a', 'cutscene-play', `▶ ${fr.preview.playBoss}`);
    play.href = appQueryUrl(`?boss=${encodeURIComponent(node.id)}`);
    play.target = '_blank';
    play.rel = 'noopener';
    card.append(play);
    bossesGrid.append(card);
  }
  bossesSection.append(bossesGrid);
  root.append(bossesSection);

  const charactersSection = h('section', 'preview-section');
  charactersSection.append(h('h2', 'section-title', fr.preview.charactersHeading));
  const grid = h('div', 'character-grid');
  for (const character of CHARACTERS) {
    const base = SPRITES[character.spriteKey];
    if (!base) continue;
    const idleAnim = findAnim(idleAnimKey(character.id));
    const animated = idleAnim ? registerAnimView(idleAnim) : null;
    const staticFrame = spriteCanvas(base, 1);
    const frame = checkerFrame(...(animated ? [animated, staticFrame] : [staticFrame]));
    const name = h('h3', 'character-name', character.name);
    const role = h('p', 'character-role', character.role);
    const description = h('p', 'character-description', character.description);
    const cardEl = h('article', 'character-card');
    cardEl.append(frame, name, role, description);
    grid.append(cardEl);
  }
  charactersSection.append(grid);
  root.append(charactersSection);

  const cutsceneSection = h('section', 'preview-section');
  const cutscenes = listReviewCutscenes();
  cutsceneSection.append(
    h('h2', 'section-title', `${fr.preview.cutscenesHeading} (${cutscenes.length})`),
  );
  cutsceneSection.append(h('p', 'preview-note-inline', fr.preview.cutscenesNote));
  const reviewLink = h('a', 'cutscene-review-link', fr.preview.cutscenesOpen);
  reviewLink.href = appQueryUrl('?review=cutscenes');
  reviewLink.target = '_blank';
  reviewLink.rel = 'noopener';
  cutsceneSection.append(reviewLink);
  const cutsceneGrid = h('div', 'cutscene-grid');
  for (const entry of cutscenes) {
    const card = h('article', 'cutscene-card');
    card.append(h('h3', 'cutscene-name', entry.label));
    card.append(h('code', 'cutscene-id', entry.id));
    const play = h('a', 'cutscene-play', `▶ ${fr.preview.cutscenePlay}`);
    play.href = appQueryUrl(`?cutscene=${encodeURIComponent(entry.id)}`);
    play.target = '_blank';
    play.rel = 'noopener';
    card.append(play);
    cutsceneGrid.append(card);
  }
  cutsceneSection.append(cutsceneGrid);
  root.append(cutsceneSection);

  const assetSection = h('section', 'preview-section');
  assetSection.append(
    h(
      'h2',
      'section-title',
      `${fr.preview.assetsHeading} (${Object.values(RASTER_SPRITES).filter((m) => m.source.startsWith('assets/')).length})`,
    ),
  );
  assetSection.append(h('p', 'preview-note-inline', fr.preview.assetsNote));
  const assetGrid = h('div', 'svg-grid');
  const assetEntries = Object.entries(RASTER_SPRITES)
    .filter(([, meta]) => meta.source.startsWith('assets/'))
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [key, meta] of assetEntries) {
    const map = SPRITES[key];
    const url = ASSET_SVG_SOURCES[`../../art-src/${meta.source}`];
    if (!map || !url) continue;
    const assetCard = h('article', 'svg-card');
    assetCard.append(h('h3', 'svg-name', key));
    const compare = h('div', 'svg-compare');
    const img = h('img', 'svg-source');
    img.src = url;
    img.alt = key;
    img.loading = 'lazy';
    const arrow = h('span', 'svg-arrow', '→');
    const zoom = Math.max(1, Math.round(150 / (2 * Math.max(meta.width, meta.height))));
    const pixel = spriteCanvas(map, zoom);
    compare.append(img, arrow, pixel);
    assetCard.append(compare);
    assetCard.append(
      h(
        'p',
        'svg-caption',
        `${fr.preview.assetCaption} (×${zoom}) — ${meta.width}×${meta.height} px`,
      ),
    );
    assetGrid.append(assetCard);
  }
  assetSection.append(assetGrid);
  root.append(assetSection);

  const animSection = h('section', 'preview-section');
  animSection.append(h('h2', 'section-title', fr.preview.animationsHeading));
  const animGrid = h('div', 'anim-grid');
  for (const anim of BEUZ_ANIMS) {
    addAnimCard(animGrid, anim, `${fr.preview[anim.labelKey]} — ${anim.frameRate} i/s`);
  }
  animSection.append(animGrid);
  root.append(animSection);

  const pnjSection = h('section', 'preview-section');
  pnjSection.append(h('h2', 'section-title', fr.preview.pnjHeading));
  const pnjGrid = h('div', 'anim-grid');
  const npcName = (key: string): string => {
    const found = CHARACTERS.find((c) => key.startsWith(`${c.id}-`));
    return found ? found.name : key;
  };
  const pnjAnims: readonly AnimDef[] = [
    ...NPC_IDLE_ANIMS,
    ...NPC_SIDE_IDLE_ANIMS,
    ...NPC_WALK_ANIMS,
  ];
  const npcIds = CHARACTERS.filter((c) => c.id !== 'beuz').map((c) => c.id);
  for (const id of npcIds) {
    const wanted = [`${id}-idle`, `${id}-side-idle`, `${id}-walk`];
    for (const anim of pnjAnims) {
      if (!wanted.includes(anim.key)) continue;
      addAnimCard(pnjGrid, anim, `${npcName(anim.key)} — ${fr.preview[anim.labelKey]}`);
    }
  }
  pnjSection.append(pnjGrid);
  root.append(pnjSection);

  if (Object.keys(SVG_SOURCES).length > 0) {
    const svgSection = h('section', 'preview-section');
    svgSection.append(h('h2', 'section-title', fr.preview.svgHeading));
    svgSection.append(h('p', 'preview-note-inline', fr.preview.svgNote));
    const svgGrid = h('div', 'svg-grid');
    for (const character of CHARACTERS) {
      const frontUrl = SVG_SOURCES[`../../art-src/characters/${character.id}.svg`];
      const sideUrl = SVG_SOURCES[`../../art-src/characters/${character.id}-side.svg`];
      if (!frontUrl && !sideUrl) continue;
      const svgCard = h('article', 'svg-card');
      svgCard.append(h('h3', 'svg-name', character.name));
      const addRow = (url: string | undefined, frameKey: string, label: string) => {
        const map = SPRITES[frameKey];
        if (!url || !map) return;
        const compare = h('div', 'svg-compare');
        const img = h('img', 'svg-source');
        img.src = url;
        img.alt = `${character.name} — ${label}`;
        const arrow = h('span', 'svg-arrow', '→');
        const pixel = spriteCanvas(map, 3);
        compare.append(img, arrow, pixel);
        const caption = h('p', 'svg-caption', `${label} — SVG haute résolution → pixel art (×6)`);
        svgCard.append(compare, caption);
      };
      addRow(frontUrl, `${character.id}-idle-0`, fr.preview.svgFaceLabel);
      addRow(sideUrl, `${character.id}-side-idle-0`, fr.preview.svgSideLabel);
      svgGrid.append(svgCard);
    }
    svgSection.append(svgGrid);
    root.append(svgSection);
  }

  const start = performance.now();
  const tick = (now: number) => {
    const elapsed = Math.max(0, (now - start) / 1000);
    for (const view of animViews) {
      const index = Math.floor(elapsed * view.frameRate) % view.frames.length;
      if (index !== view.lastIndex) {
        view.lastIndex = index;
        drawMapToCanvas(view.canvas, view.frames[index], PALETTE, ZOOM);
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const backdropSection = h('section', 'preview-section');
  backdropSection.append(h('h2', 'section-title', fr.preview.backdropsHeading));
  const backdropGrid = h('div', 'backdrop-grid');
  for (const theme of BACKDROP_THEMES) {
    const backdropCard = h('article', 'backdrop-card');
    const canvas = h('canvas', 'backdrop-canvas');
    drawBackdropPreview(canvas, theme.id);
    const label = h('p', 'backdrop-label', theme.label);
    backdropCard.append(canvas, label);
    backdropGrid.append(backdropCard);
  }
  backdropSection.append(backdropGrid);
  root.append(backdropSection);

  const paletteSection = h('section', 'preview-section');
  paletteSection.append(h('h2', 'section-title', fr.preview.paletteHeading));
  const paletteGrid = h('div', 'palette-grid');
  for (const [ch, color] of Object.entries(PALETTE)) {
    const item = h('div', 'palette-item');
    const swatch = h('span', 'palette-swatch');
    swatch.style.backgroundColor = color;
    const code = h('code', 'palette-ch', ch);
    const hex = h('span', 'palette-hex', color);
    const label = h('span', 'palette-label', PALETTE_LABELS[ch] ?? '');
    item.append(swatch, code, hex, label);
    paletteGrid.append(item);
  }
  paletteSection.append(paletteGrid);
  root.append(paletteSection);
}
