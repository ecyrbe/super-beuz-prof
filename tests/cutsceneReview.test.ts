import { describe, expect, it } from 'vitest';
import { listCutsceneIds } from '../src/cutscenes';
import { listReviewCutscenes } from '../src/cutscenes/review';
import { fr } from '../src/i18n/fr';

describe('cutscene review gallery', () => {
  it('lists every registered cutscene exactly once with a readable label', () => {
    const review = listReviewCutscenes();
    expect(review.length).toBe(24);
    expect(new Set(review.map((entry) => entry.id)).size).toBe(24);
    expect(review.map((entry) => entry.id).sort()).toEqual([...listCutsceneIds()].sort());
    for (const entry of review) {
      expect(entry.label.trim().length).toBeGreaterThan(0);
    }
    expect(review[0].id).toBe('opening-1-1');
    expect(review[review.length - 1].id).toBe('ending-wedding');
  });

  it('orders intros by campaign and outros with boss names', () => {
    const review = listReviewCutscenes();
    const intros = review.filter((entry) => entry.kind === 'intro').map((entry) => entry.id);
    expect(intros).toEqual([
      'intro-highway',
      'intro-airport',
      'intro-launchpad',
      'intro-rocket',
      'intro-bank',
      'intro-datacenter',
      'intro-gare',
      'intro-train',
      'intro-campus',
      'intro-amphi',
      'intro-chu',
      'intro-bloc',
      'intro-city',
      'intro-castel',
      'intro-wc',
    ]);
    const outros = review.filter((entry) => entry.kind === 'outro');
    expect(outros.map((entry) => entry.id)).toEqual([
      'outro-airport',
      'outro-launchpad',
      'outro-rocket',
      'outro-train',
      'outro-bloc',
      'outro-city',
      'outro-wc',
    ]);
    expect(outros[0].label).toContain('Ana');
    expect(outros[1].label).toContain('pas de tir');
    expect(outros[2].label).toContain('Alien');
    expect(outros[3].label).toContain('Gri');
    expect(outros[4].label).toContain('Alex');
    expect(outros[5].label).toContain('Yannick');
    expect(outros[6].label).toContain('La Blondasse');
    expect(review.some((entry) => entry.label === fr.cutsceneReview.ending)).toBe(true);
  });
});
