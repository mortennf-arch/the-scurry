import { Cmd, pack } from './simInput';
import { createWorld, stepWorld, type World } from './world';

// A tape is a whole play session as data: the seed, the number of players and the packed input of
// every player at every step. Because the simulation is deterministic, the tape alone rebuilds the
// whole game. That gives replays, bug reports ("send me the tape"), the determinism check and,
// later, ghosts, bots and network play. A tape is small: one number per player per step.
//
// TAPE_RULES is the version of the game rules. When a change to src/core alters how the game plays
// (on purpose), bump it, re-record or --write the expected hashes, and log it as a B-entry.

export const TAPE_RULES = 12;

export interface Tape {
  rules: number;
  seed: number;
  players: number;
  /** Played in the sandbox (B-014); missing = a normal round. */
  sandbox?: boolean;
  /** inputs[step][player] */
  inputs: number[][];
}

export class TapeRecorder {
  readonly tape: Tape;
  constructor(seed: number, players: number, sandbox = false) {
    this.tape = { rules: TAPE_RULES, seed, players, inputs: [] };
    if (sandbox) this.tape.sandbox = true;
  }
  push(inputs: number[]): void { this.tape.inputs.push(inputs.slice()); }
}

/** Plays a tape from the start. `onStep` sees the world after every step (for hashes or drawing). */
export function playTape(tape: Tape, onStep?: (world: World) => void): World {
  if (tape.rules !== TAPE_RULES) throw new Error(`tape rules ${tape.rules}, game rules ${TAPE_RULES}`);
  const world = createWorld(tape.seed, tape.players, tape.sandbox === true);
  for (const inputs of tape.inputs) {
    stepWorld(world, inputs);
    onStep?.(world);
  }
  return world;
}

/**
 * A tape of made-up but repeatable input, so the determinism check has something before real tapes
 * exist. It picks two branches first (B-017; odd seeds Mechanical + Kinetic, even seeds Wildlife +
 * Roadworks), then now and then sends a command at a random cell: traps, stones, digging, building,
 * buying a node, whistling and an early release.
 */
export function syntheticTape(seed: number, players: number, steps: number): Tape {
  let s = seed | 0;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 13), 0x5bd1e995) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const picks = seed % 2 === 1 ? [[0, 0, 0], [1, 1, 1]] : [[3, 0, 0], [2, 1, 0]];
  const inputs: number[][] = picks.map(([cx, cy, cz]) => Array.from({ length: players }, () => pack({ cmd: Cmd.Pick, cx, cy, cz })));
  for (let i = inputs.length; i < steps; i++) {
    inputs.push(Array.from({ length: players }, () => {
      if (i % 37 !== 0) return 0;
      const cmd = 1 + Math.floor(rnd() * 19);
      if (cmd === Cmd.Buy) return pack({ cmd, cx: Math.floor(rnd() * 4), cy: 1, cz: rnd() < 0.5 ? 0 : 1 });
      return pack({ cmd, cx: Math.floor(rnd() * 60), cy: rnd() < 0.6 ? 12 + Math.floor(rnd() * 5) : Math.floor(rnd() * 20), cz: Math.floor(rnd() * 3) });
    }));
  }
  return { rules: TAPE_RULES, seed, players, inputs };
}
