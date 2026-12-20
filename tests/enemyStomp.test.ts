import { describe, expect, it } from 'vitest';
import { isEnemyStompContact } from '../src/systems/enemyStomp';

const base = {
  feet: 288,
  prevFeet: 288,
  vy: 0,
  enemyTop: 276,
  prevEnemyTop: 276,
  enemyBottom: 288,
  enemyHeight: 12,
};

describe('enemy stomp contact rules', () => {
  it('stomps when coming from above even while rising or barely moving', () => {
    expect(
      isEnemyStompContact({ ...base, feet: 279, prevFeet: 270, vy: -80 }),
    ).toBe(true);
    expect(isEnemyStompContact({ ...base, feet: 288, prevFeet: 274, vy: 300 })).toBe(true);
  });

  it('stomps deep falling contacts at ground level (hopping enemies / fast landings)', () => {
    expect(
      isEnemyStompContact({ ...base, feet: 288, prevFeet: 280, vy: 300 }),
    ).toBe(true);
    expect(
      isEnemyStompContact({
        ...base,
        enemyTop: 270,
        prevEnemyTop: 278,
        enemyBottom: 282,
        feet: 282,
        prevFeet: 268,
        vy: 260,
      }),
    ).toBe(true);
  });

  it('still hurts grounded side collisions and rising hits from below', () => {
    expect(isEnemyStompContact({ ...base, feet: 288, prevFeet: 288, vy: 0 })).toBe(false);
    expect(
      isEnemyStompContact({ ...base, feet: 298, prevFeet: 308, vy: -200 }),
    ).toBe(false);
  });

  it('does not stomp an airborne enemy hit from the lower side while falling', () => {
    expect(
      isEnemyStompContact({
        ...base,
        enemyTop: 100,
        prevEnemyTop: 100,
        enemyBottom: 112,
        feet: 115,
        prevFeet: 120,
        vy: 300,
      }),
    ).toBe(false);
  });
});
