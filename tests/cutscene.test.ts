import { describe, expect, it } from 'vitest';
import { ALL_ANIMS, findAnim } from '../src/art/animations';
import { CUTSCENE_TEXTURES } from '../src/art/cutsceneArt';
import { CHARACTERS } from '../src/art/sprites';
import { hasSprite, loadSprite } from './helpers/raster';
import { mapHeight, mapWidth } from '../src/art/pixelMap';
import { OPENING_CUTSCENE_ID, getCutscene } from '../src/cutscenes';
import {
  CUTSCENE_HOLD_MAX_MS,
  CUTSCENE_HOLD_MIN_MS,
  CUTSCENE_TYPE_SPEED,
  cutsceneReadingHoldMs,
} from '../src/cutscenes/timing';
import type { CutsceneStep } from '../src/cutscenes/types';
import { fr } from '../src/i18n/fr';

function flatten(steps: readonly CutsceneStep[]): CutsceneStep[] {
  const out: CutsceneStep[] = [];
  for (const step of steps) {
    if (step.type === 'parallel') out.push(...flatten(step.steps));
    else out.push(step);
  }
  return out;
}

describe('1-1 opening cutscene script', () => {
  const script = getCutscene(OPENING_CUTSCENE_ID);
  const steps = flatten(script?.steps ?? []);

  it('is registered and starts on the wedding backdrop with fades', () => {
    expect(script).toBeDefined();
    expect(script?.id).toBe('opening-1-1');
    const first = steps[0];
    expect(first.type).toBe('setBackdrop');
    if (first.type === 'setBackdrop') {
      expect(first.texture).toBe(CUTSCENE_TEXTURES.mariage);
    }
    expect(steps.some((step) => step.type === 'fadeIn')).toBe(true);
    expect(steps.some((step) => step.type === 'fadeOut')).toBe(true);
  });

  it('references existing sprite textures and animations only', () => {
    for (const step of steps) {
      if (step.type === 'show') {
        expect(hasSprite(step.sprite), step.sprite).toBe(true);
        if (step.anim) expect(findAnim(step.anim), step.anim).toBeDefined();
      } else if (step.type === 'swapSprite') {
        expect(hasSprite(step.sprite), step.sprite).toBe(true);
        if (step.anim) expect(findAnim(step.anim), step.anim).toBeDefined();
      } else if (step.type === 'play') {
        expect(findAnim(step.anim), step.anim).toBeDefined();
      } else if (step.type === 'moveTo' && step.walkAnim) {
        expect(findAnim(step.walkAnim), step.walkAnim).toBeDefined();
      }
    }
  });

  it('only animates actors that are currently on stage', () => {
    const active = new Set<string>();
    for (const step of steps) {
      if (step.type === 'show') {
        expect(active.has(step.actor), `double show ${step.actor}`).toBe(false);
        active.add(step.actor);
      } else if (step.type === 'hide') {
        expect(active.has(step.actor), `hide unknown ${step.actor}`).toBe(true);
        active.delete(step.actor);
      } else if (
        step.type === 'moveTo' ||
        step.type === 'hop' ||
        step.type === 'play' ||
        step.type === 'face' ||
        step.type === 'swapSprite'
      ) {
        expect(active.has(step.actor), `${step.type} on missing ${step.actor}`).toBe(true);
      }
    }
  });

  it('stages La Blondasse kidnapping Camille with the Gantt chart, note and Gri', () => {
    const actorsShown = steps.filter((step) => step.type === 'show').map((step) => step.actor);
    for (const actor of [
      'estrade',
      'maire',
      'beuz',
      'camille',
      'blondasse',
      'alex',
      'ana',
      'gantt',
      'note',
      'gri',
      'preuve',
    ]) {
      expect(actorsShown, actor).toContain(actor);
    }
    const swapSprites = steps
      .filter((step) => step.type === 'swapSprite')
      .map((step) => step.sprite);
    expect(swapSprites).toContain('beuz-side-run-0');
    expect(swapSprites).toContain('blondasse-side-walk-0');
  });

  it('has French dialogue for every speaker with non-empty text', () => {
    const says = steps.filter((step) => step.type === 'say');
    expect(says.length).toBeGreaterThanOrEqual(8);
    const speakers = new Set<string>();
    const characterIds = new Set(CHARACTERS.map((c) => c.id));
    for (const step of says) {
      if (step.type !== 'say') continue;
      speakers.add(step.speaker);
      expect(step.text.trim().length, step.speaker).toBeGreaterThan(0);
      if (step.speaker !== 'narrator') {
        expect(characterIds.has(step.speaker), step.speaker).toBe(true);
      }
    }
    for (const speaker of ['narrator', 'beuz', 'camille', 'blondasse', 'alex', 'ana', 'gri']) {
      expect(speakers.has(speaker), speaker).toBe(true);
    }
  });

  it('tells the Excel-access and stolen-copies story', () => {
    const opening = fr.cutscene.opening;
    expect(opening.blondasseBurst).toContain('accès Excel');
    expect(opening.blondasseBurst).toMatch(/maniaque d’Excel/);
    expect(opening.blondasseGrab).toContain('accès Excel');
    expect(opening.alexGantt).toContain('tout est planifié');
    expect(opening.anaCopies).toContain('copies d’étudiants');
    expect(opening.anaCopies).toContain('supports de cours');
    const alexSays = steps.filter((step) => step.type === 'say' && step.speaker === 'alex');
    expect(alexSays).toHaveLength(1);
    const copiesSays = steps.filter(
      (step) => step.type === 'say' && step.text === opening.anaCopies,
    );
    expect(copiesSays).toHaveLength(1);
    if (copiesSays[0]?.type === 'say') expect(copiesSays[0].speaker).toBe('ana');
  });

  it('has Gri arrest Beuz, Beuz call it a set-up and run to save Camille, and Gri end up confused', () => {
    const opening = fr.cutscene.opening;
    expect(opening.griAccuse).toContain('en état d’arrestation');
    expect(opening.beuzComplot).toContain('coup monté');
    expect(opening.beuzComplot).toContain('sauver Camille');
    expect(opening.griReturn).toContain('en état d’arrestation');
    expect(opening.griReturn).toContain('Pourquoi personne ne m’écoute');
    const griSays = steps.filter((step) => step.type === 'say' && step.speaker === 'gri');
    expect(griSays).toHaveLength(2);
  });

  it('gives Ana a single line and has Beuz promise to rescue Camille', () => {
    const opening = fr.cutscene.opening;
    const anaSays = steps.filter((step) => step.type === 'say' && step.speaker === 'ana');
    expect(anaSays).toHaveLength(1);
    expect(opening.beuzShock).toContain('sauver');
    expect(opening.beuzShock).not.toContain('chercher');
    expect(opening.beuzComplot).toContain('sauver Camille');
  });

  it('stacks Ana’s stolen copies and lecture supports above her during her line', () => {
    const opening = fr.cutscene.opening;
    const anaLineIdx = steps.findIndex(
      (step) => step.type === 'say' && step.speaker === 'ana' && step.text === opening.anaCopies,
    );
    const grabLineIdx = steps.findIndex(
      (step) => step.type === 'say' && step.speaker === 'blondasse' && step.text === opening.blondasseGrab,
    );
    expect(anaLineIdx).toBeGreaterThanOrEqual(0);
    expect(grabLineIdx).toBeGreaterThan(anaLineIdx);
    const propShows = steps.filter(
      (step) =>
        step.type === 'show' &&
        (step.sprite === 'collect-copy' || step.sprite === 'collect-lecture'),
    );
    const copies = propShows.filter((step) => step.type === 'show' && step.sprite === 'collect-copy');
    const lectures = propShows.filter(
      (step) => step.type === 'show' && step.sprite === 'collect-lecture',
    );
    expect(copies.length).toBeGreaterThanOrEqual(4);
    expect(lectures.length).toBeGreaterThanOrEqual(2);
    for (const step of propShows) {
      if (step.type !== 'show') continue;
      expect(step.x).toBeGreaterThanOrEqual(310);
      expect(step.x).toBeLessThanOrEqual(374);
      expect(step.y).toBeLessThanOrEqual(78);
      expect(step.y).toBeGreaterThanOrEqual(30);
      expect(step.scale).toBe(2);
      expect(step.depth).toBe(20);
      expect(step.shadow).toBe(false);
      const showIdx = steps.indexOf(step);
      const hideIdx = steps.findIndex((s) => s.type === 'hide' && s.actor === step.actor);
      expect(showIdx).toBeLessThan(anaLineIdx);
      expect(hideIdx).toBeGreaterThan(anaLineIdx);
      expect(hideIdx).toBeLessThan(grabLineIdx);
    }
  });

  it('provides the wedding Camille sprite and cutscene props', () => {
    expect(hasSprite('camille-wedding-idle-0')).toBe(true);
    const wedding = loadSprite('camille-wedding-idle-0');
    expect(mapWidth(wedding)).toBe(48);
    expect(mapHeight(wedding)).toBe(68);
    expect(hasSprite('camille-wedding-idle-1')).toBe(true);
    expect(loadSprite('camille-wedding-idle-1')).not.toEqual(wedding);
    expect(findAnim('camille-wedding-idle')?.frames).toEqual([
      'camille-wedding-idle-0',
      'camille-wedding-idle-1',
    ]);
    expect(hasSprite('prop-gantt')).toBe(true);
    expect(hasSprite('prop-note')).toBe(true);
    expect(hasSprite('prop-preuve')).toBe(true);
    expect(ALL_ANIMS.some((anim) => anim.key === 'beuz-run')).toBe(true);
  });

  it('adds the French mayor and the Bourg-en-Bresse town hall sign', () => {
    expect(hasSprite('maire-idle-0')).toBe(true);
    const mayor = loadSprite('maire-idle-0');
    expect(mapWidth(mayor)).toBe(48);
    expect(mapHeight(mayor)).toBe(56);
    expect(hasSprite('maire-idle-1')).toBe(true);
    expect(loadSprite('maire-idle-1')).not.toEqual(mayor);
    expect(findAnim('maire-idle')?.frames).toEqual(['maire-idle-0', 'maire-idle-1']);
    expect(hasSprite('prop-estrade')).toBe(true);
    expect(fr.cutscene.mairieSign).toContain('Bourg-en-Bresse');
    expect(fr.cutscene.mairieSign).toContain('Mairie');
  });

  it('keeps Beuz and Camille centered in front while the mayor stands on a dais behind them', () => {
    const showOf = (actor: string) => {
      const step = steps.find((s) => s.type === 'show' && s.actor === actor);
      return step && step.type === 'show' ? step : null;
    };
    const beuz = showOf('beuz');
    const camille = showOf('camille');
    const maire = showOf('maire');
    const estrade = showOf('estrade');
    expect(beuz && camille && maire && estrade).toBeTruthy();
    if (!beuz || !camille || !maire || !estrade) return;
    expect((beuz.x + camille.x) / 2).toBe(192);
    expect(maire.x).toBe(192);
    expect(estrade.x).toBe(192);
    expect(maire.y).toBeLessThan(beuz.y);
    expect(estrade.y).toBeGreaterThan(maire.y);
    expect((maire.depth ?? 10) < (beuz.depth ?? 10)).toBe(true);
    expect((estrade.depth ?? 10) < (maire.depth ?? 10)).toBe(true);
  });
});

describe('cutscene dialogue pacing', () => {
  it('types slower and holds completed lines longer, scaling with line length', () => {
    expect(CUTSCENE_TYPE_SPEED).toBeLessThan(34);
    expect(cutsceneReadingHoldMs('Court')).toBe(CUTSCENE_HOLD_MIN_MS);
    const shortHold = cutsceneReadingHoldMs('Une phrase courte.');
    const longHold = cutsceneReadingHoldMs(
      'Une phrase beaucoup plus longue, avec plusieurs propositions et suffisamment de mots pour demander un vrai temps de lecture.',
    );
    expect(shortHold).toBeGreaterThanOrEqual(2600);
    expect(longHold).toBeGreaterThan(shortHold);
    expect(longHold).toBeGreaterThanOrEqual(4000);
    expect(cutsceneReadingHoldMs('x'.repeat(1000))).toBe(CUTSCENE_HOLD_MAX_MS);
  });
});
