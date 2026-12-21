import { describe, expect, it } from 'vitest';
import { parsePlaytestTarget } from '../src/ui/playtest';

describe('preview playtest links', () => {
  it('resolves direct level and boss-fight query parameters', () => {
    expect(parsePlaytestTarget(new URLSearchParams(''))).toBeNull();
    expect(parsePlaytestTarget(new URLSearchParams('level=highway'))).toEqual({
      stageId: 'highway',
      startAtBoss: false,
    });
    expect(parsePlaytestTarget(new URLSearchParams('level=rocket'))).toEqual({
      stageId: 'rocket',
      startAtBoss: false,
    });
    expect(parsePlaytestTarget(new URLSearchParams('boss=rocket'))).toEqual({
      stageId: 'rocket',
      startAtBoss: true,
    });
    expect(parsePlaytestTarget(new URLSearchParams('boss=wc'))).toEqual({
      stageId: 'wc',
      startAtBoss: true,
    });
    expect(parsePlaytestTarget(new URLSearchParams('boss=highway'))).toBeNull();
    expect(parsePlaytestTarget(new URLSearchParams('level=nope'))).toBeNull();
  });
});
