import { describe, expect, it } from 'vitest';
import { PLAYER_TUNING } from '../src/config/constants';
import {
  applyJumpCut,
  approach,
  computeHorizontalVelocity,
  gravityFor,
  jumpSpeedFor,
  type HorizontalInput,
} from '../src/systems/movementMath';

const base: HorizontalInput = {
  vx: 0,
  moveDir: 0,
  running: false,
  grounded: true,
  dtMs: 16,
  walkSpeed: PLAYER_TUNING.walkSpeed,
  runSpeed: PLAYER_TUNING.runSpeed,
  groundAccel: PLAYER_TUNING.groundAccel,
  groundFriction: PLAYER_TUNING.groundFriction,
  airAccel: PLAYER_TUNING.airAccel,
  airDrag: PLAYER_TUNING.airDrag,
};

describe('approach', () => {
  it('moves toward the target without overshooting', () => {
    expect(approach(0, 100, 30)).toBe(30);
    expect(approach(85, 100, 30)).toBe(100);
    expect(approach(0, -100, 30)).toBe(-30);
    expect(approach(-85, -100, 30)).toBe(-100);
    expect(approach(50, 50, 30)).toBe(50);
  });
});

describe('computeHorizontalVelocity', () => {
  it('accelerates on the ground toward walk speed', () => {
    const vx = computeHorizontalVelocity({ ...base, moveDir: 1 });
    expect(vx).toBeCloseTo(PLAYER_TUNING.groundAccel * 0.016, 5);
    let v = 0;
    for (let i = 0; i < 120; i++) v = computeHorizontalVelocity({ ...base, vx: v, moveDir: 1 });
    expect(v).toBe(PLAYER_TUNING.walkSpeed);
  });

  it('reaches run speed when running and stops at run speed', () => {
    let v = 0;
    for (let i = 0; i < 120; i++) {
      v = computeHorizontalVelocity({ ...base, vx: v, moveDir: 1, running: true });
    }
    expect(v).toBe(PLAYER_TUNING.runSpeed);
  });

  it('decelerates to zero with ground friction when there is no input', () => {
    let v = PLAYER_TUNING.runSpeed;
    for (let i = 0; i < 120; i++) v = computeHorizontalVelocity({ ...base, vx: v });
    expect(v).toBe(0);
  });

  it('uses air acceleration and air drag when airborne', () => {
    const vx = computeHorizontalVelocity({ ...base, grounded: false, moveDir: -1 });
    expect(vx).toBeCloseTo(-PLAYER_TUNING.airAccel * 0.016, 5);

    const coast = computeHorizontalVelocity({ ...base, grounded: false, vx: 100, moveDir: 0 });
    expect(coast).toBeCloseTo(100 - PLAYER_TUNING.airDrag * 0.016, 5);
  });

  it('turns around using acceleration', () => {
    const vx = computeHorizontalVelocity({ ...base, vx: 100, moveDir: -1 });
    expect(vx).toBeCloseTo(100 - PLAYER_TUNING.groundAccel * 0.016, 5);
  });
});

describe('jump helpers', () => {
  it('jumpSpeedFor returns an upward (negative) velocity', () => {
    expect(jumpSpeedFor(PLAYER_TUNING.jumpVelocity)).toBe(-PLAYER_TUNING.jumpVelocity);
  });

  it('gravityFor uses rise gravity only while rising and holding jump', () => {
    expect(gravityFor(-300, true, 1400, 2100)).toBe(1400);
    expect(gravityFor(-300, false, 1400, 2100)).toBe(2100);
    expect(gravityFor(0, true, 1400, 2100)).toBe(2100);
    expect(gravityFor(200, true, 1400, 2100)).toBe(2100);
  });

  it('applyJumpCut clamps upward velocity when jump is released early', () => {
    expect(applyJumpCut(-400, false, 180)).toBe(-180);
    expect(applyJumpCut(-100, false, 180)).toBe(-100);
    expect(applyJumpCut(-400, true, 180)).toBe(-400);
    expect(applyJumpCut(250, false, 180)).toBe(250);
  });

  it('forgiving defaults: full jump apex clears 3 tiles while short hop does not', () => {
    const t = PLAYER_TUNING;
    const fullApex = (t.jumpVelocity * t.jumpVelocity) / (2 * t.riseGravity);
    expect(fullApex).toBeGreaterThan(3 * 24);
    expect(fullApex).toBeLessThan(4 * 24);

    const cutSpeed = applyJumpCut(-t.jumpVelocity, false, t.jumpCutVelocity);
    const shortApex = (cutSpeed * cutSpeed) / (2 * t.fallGravity);
    expect(shortApex).toBeLessThan(24);
  });
});
