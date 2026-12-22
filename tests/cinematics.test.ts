import { describe, expect, it } from 'vitest';
import { BACKDROP_THEMES } from '../src/art/backdrops';
import { CUTSCENE_TEXTURES } from '../src/art/cutsceneArt';
import { TILESET_PALETTES } from '../src/art/levelTiles';
import { listCutsceneIds } from '../src/cutscenes';
import {
  buildFilmPlaylist,
  inferSeenCutscenesFromProgress,
  listCinematicCards,
} from '../src/cutscenes/gallery';
import {
  createDefaultSave,
  markCutsceneSeen,
  parseSave,
  startNewGame,
} from '../src/systems/SaveSystem';

const THEME_IDS = new Set(BACKDROP_THEMES.map((theme) => theme.id));

function isValidBackdrop(texture: string): boolean {
  if (texture === CUTSCENE_TEXTURES.mariage || texture === CUTSCENE_TEXTURES.rocketCabin) {
    return true;
  }
  const match = /^bg-(.+)-sky$/.exec(texture);
  return !!match && THEME_IDS.has(match[1]);
}

describe('cinematic card gallery', () => {
  it('lists all 24 cutscenes in proper scenario order', () => {
    const cards = listCinematicCards();
    expect(cards).toHaveLength(24);
    expect(cards.map((card) => card.id)).toEqual([
      'opening-1-1',
      'intro-highway',
      'intro-airport',
      'outro-airport',
      'intro-launchpad',
      'outro-launchpad',
      'intro-rocket',
      'outro-rocket',
      'intro-bank',
      'intro-datacenter',
      'intro-gare',
      'intro-train',
      'outro-train',
      'intro-campus',
      'intro-amphi',
      'intro-chu',
      'intro-bloc',
      'outro-bloc',
      'intro-city',
      'outro-city',
      'intro-castel',
      'intro-wc',
      'outro-wc',
      'ending-wedding',
    ]);
    expect(cards.map((card) => card.id).sort()).toEqual([...listCutsceneIds()].sort());
    expect(cards.map((card) => card.order)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 1),
    );
    const ending = cards[cards.length - 1];
    expect(ending.id).toBe('ending-wedding');
    expect(ending.cardTitle).toBe('La fin');
    expect(ending.label).toBe('La fin — Le mariage à Bourg-en-Bresse');
  });

  it('gives every card a landscape thumbnail source and readable metadata', () => {
    for (const card of listCinematicCards()) {
      expect(card.label.trim().length, card.id).toBeGreaterThan(0);
      expect(card.cardTitle.trim().length, card.id).toBeGreaterThan(0);
      expect(card.badge.trim().length, card.id).toBeGreaterThan(0);
      expect(card.actLabel.trim().length, card.id).toBeGreaterThan(0);
      expect(card.location.trim().length, card.id).toBeGreaterThan(0);
      expect(card.timing.trim().length, card.id).toBeGreaterThan(0);
      expect(card.info, card.id).toContain(card.location);
      expect(isValidBackdrop(card.backdrop), `${card.id} -> ${card.backdrop}`).toBe(true);
      expect(TILESET_PALETTES[card.theme], `${card.id} -> ${card.theme}`).toBeDefined();
    }
  });

  it('distinguishes intro and outro cards that happen in the same level', () => {
    const cards = listCinematicCards();
    const byId = new Map(cards.map((card) => [card.id, card]));
    const introAirport = byId.get('intro-airport');
    const outroAirport = byId.get('outro-airport');
    expect(introAirport?.kind).toBe('intro');
    expect(outroAirport?.kind).toBe('outro');
    expect(introAirport?.actLabel).toBe('Acte 2');
    expect(outroAirport?.actLabel).toBe('Acte 2');
    expect(outroAirport?.info).toContain('Après avoir vaincu Ana');
    expect(introAirport?.info).toContain('Avant l’acte');
    expect(introAirport?.info).not.toBe(outroAirport?.info);
    expect(introAirport?.cardTitle).not.toBe(outroAirport?.cardTitle);
    expect(cards.indexOf(introAirport!)).toBeLessThan(cards.indexOf(outroAirport!));

    const introLaunchpad = byId.get('intro-launchpad');
    const outroLaunchpad = byId.get('outro-launchpad');
    expect(introLaunchpad?.backdrop).toBe('bg-launchpad-sky');
    expect(outroLaunchpad?.backdrop).toBe(CUTSCENE_TEXTURES.rocketCabin);
    expect(outroLaunchpad?.location).toContain('Fusée');
    expect(outroLaunchpad?.timing).toBe('Après l’acte');
  });
});

describe('film mode playlist', () => {
  it('plays every unlocked cutscene in scenario order and ignores locked ones', () => {
    const cards = listCinematicCards();
    expect(buildFilmPlaylist(cards, new Set())).toEqual([]);
    expect(
      buildFilmPlaylist(cards, new Set(['ending-wedding', 'intro-highway', 'outro-airport'])),
    ).toEqual(['intro-highway', 'outro-airport', 'ending-wedding']);
    const all = new Set(cards.map((card) => card.id));
    expect(buildFilmPlaylist(cards, all)).toEqual(cards.map((card) => card.id));
  });
});

describe('seen cutscene tracking', () => {
  it('marks a cutscene as seen idempotently and keeps it across New Game', () => {
    const base = createDefaultSave();
    expect(base.seenCutscenes).toEqual([]);
    const once = markCutsceneSeen(base, 'intro-highway');
    expect(once.seenCutscenes).toEqual(['intro-highway']);
    expect(base.seenCutscenes).toEqual([]);
    expect(markCutsceneSeen(once, 'intro-highway')).toBe(once);
    expect(markCutsceneSeen(once, '')).toBe(once);
    expect(markCutsceneSeen(once, 'x'.repeat(65))).toBe(once);
    const fresh = startNewGame(once);
    expect(fresh.completedStages).toEqual([]);
    expect(fresh.seenCutscenes).toEqual(['intro-highway']);
  });

  it('sanitizes seen cutscene ids from storage', () => {
    const parsed = parseSave(
      JSON.stringify({
        started: true,
        seenCutscenes: ['intro-highway', 'intro-highway', 42, '', 'x'.repeat(65), 'outro-airport'],
      }),
    );
    expect(parsed.seenCutscenes).toEqual(['intro-highway', 'outro-airport']);
    expect(parseSave(JSON.stringify({ started: true, seenCutscenes: 'nope' })).seenCutscenes).toEqual(
      [],
    );
  });

  it('infers already-seen cutscenes from legacy progress', () => {
    expect(inferSeenCutscenesFromProgress(false, [])).toEqual([]);
    expect(inferSeenCutscenesFromProgress(true, [])).toEqual(['opening-1-1']);
    expect(inferSeenCutscenesFromProgress(true, ['highway'])).toEqual([
      'opening-1-1',
      'intro-highway',
    ]);
    expect(inferSeenCutscenesFromProgress(true, ['highway', 'airport'])).toEqual([
      'opening-1-1',
      'intro-highway',
      'intro-airport',
      'outro-airport',
    ]);
    expect(inferSeenCutscenesFromProgress(true, ['launchpad'])).toEqual([
      'opening-1-1',
      'intro-launchpad',
      'outro-launchpad',
    ]);
    const allStages = [
      'highway',
      'airport',
      'launchpad',
      'rocket',
      'bank',
      'datacenter',
      'gare',
      'train',
      'campus',
      'amphi',
      'chu',
      'bloc',
      'city',
      'castel',
      'wc',
      'ending',
    ];
    expect(inferSeenCutscenesFromProgress(true, allStages)).toEqual(
      listCinematicCards().map((card) => card.id),
    );
  });
});
