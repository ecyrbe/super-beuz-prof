import { describe, expect, it } from 'vitest';
import { CheatSequence } from '../src/ui/CheatSequence';

const SEQUENCE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'b', 'a'] as const;

describe('CheatSequence', () => {
  it('completes only on the full sequence, case-insensitively for letters', () => {
    const cheat = new CheatSequence(SEQUENCE);
    expect(cheat.feed('ArrowUp')).toBe(false);
    expect(cheat.feed('ArrowUp')).toBe(false);
    expect(cheat.feed('ArrowDown')).toBe(false);
    expect(cheat.feed('B')).toBe(false);
    expect(cheat.feed('A')).toBe(true);
    expect(cheat.feed('a')).toBe(false);
  });

  it('restarts on a mismatch and can restart from the first key', () => {
    const cheat = new CheatSequence(SEQUENCE);
    cheat.feed('ArrowUp');
    cheat.feed('ArrowDown');
    expect(cheat.feed('ArrowUp')).toBe(false);
    expect(cheat.feed('ArrowUp')).toBe(false);
    expect(cheat.feed('ArrowDown')).toBe(false);
    expect(cheat.feed('b')).toBe(false);
    expect(cheat.feed('a')).toBe(true);
    cheat.feed('ArrowUp');
    cheat.reset();
    expect(cheat.feed('a')).toBe(false);
  });
});
