export interface HorizontalInput {
  vx: number;
  moveDir: -1 | 0 | 1;
  running: boolean;
  grounded: boolean;
  dtMs: number;
  walkSpeed: number;
  runSpeed: number;
  groundAccel: number;
  groundFriction: number;
  airAccel: number;
  airDrag: number;
}

export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return current;
}

export function computeHorizontalVelocity(input: HorizontalInput): number {
  const dtSeconds = input.dtMs / 1000;
  if (input.moveDir !== 0) {
    const target = input.moveDir * (input.running ? input.runSpeed : input.walkSpeed);
    const accel = input.grounded ? input.groundAccel : input.airAccel;
    return approach(input.vx, target, accel * dtSeconds);
  }
  const decel = input.grounded ? input.groundFriction : input.airDrag;
  return approach(input.vx, 0, decel * dtSeconds);
}

export function gravityFor(vy: number, jumpHeld: boolean, riseGravity: number, fallGravity: number): number {
  return vy < 0 && jumpHeld ? riseGravity : fallGravity;
}

export function applyJumpCut(vy: number, jumpHeld: boolean, jumpCutVelocity: number): number {
  if (jumpHeld || vy >= 0) return vy;
  return Math.max(vy, -jumpCutVelocity);
}

export function jumpSpeedFor(jumpVelocity: number): number {
  return -jumpVelocity;
}
