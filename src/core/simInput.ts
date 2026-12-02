import type { ActionState } from '../input/actions';

// What one player tells the simulation in one step, packed into one integer. The simulation only
// ever sees this packed form, never the raw device values: an analog stick reads 0.73 on one
// machine and 0.7300001 on another, but both pack to the same number. That is what makes replays
// and (later) network play exact. Bits: moveX 8, moveY 8, then one bit per held button.

export interface SimInput { moveX: number; moveY: number; a: boolean; b: boolean }

const q = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 127))) + 127; // 0..254

export const NO_INPUT = pack({ moveX: 0, moveY: 0, a: false, b: false });

export function pack(s: Pick<ActionState, 'moveX' | 'moveY' | 'a' | 'b'>): number {
  return q(s.moveX) | (q(s.moveY) << 8) | (s.a ? 1 << 16 : 0) | (s.b ? 1 << 17 : 0);
}

export function unpack(n: number): SimInput {
  return {
    moveX: ((n & 0xff) - 127) / 127,
    moveY: (((n >> 8) & 0xff) - 127) / 127,
    a: (n & (1 << 16)) !== 0,
    b: (n & (1 << 17)) !== 0,
  };
}
