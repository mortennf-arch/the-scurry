import { pack, type Cmd } from './simInput';
import { createWorld, stepWorld, type World } from './world';

// A tape is a whole play session as data: the seed, the number of players and the packed input of
// every player at every step. Because the simulation is deterministic, the tape alone rebuilds the
// whole game. That gives replays, bug reports ("send me the tape"), the determinism check and,
// later, ghosts, bots and network play. A tape is small: one number per player per step.
//
// TAPE_RULES is the version of the game rules. When a change to src/core alters how the game plays
// (on purpose), bump it, re-record or --write the expected hashes, and log it as a B-entry.

export const TAPE_RULES = 11;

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

/** A tape of made-up but repeatable input, so the determinism check has something before real tapes exist. */
export function syntheticTape(seed: number, players: number, steps: number): Tape {
  let s = seed | 0;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 13), 0x5bd1e995) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const inputs: number[][] = [];
  for (let i = 0; i < steps; i++) {
    // Now and then a command at a random cell: traps, stones, digging and an early release.
    inputs.push(Array.from({ length: players }, () => (i % 37 === 0 ? pack({ cmd: (1 + Math.floor(rnd() * 7)) as Cmd, cx: Math.floor(rnd() * 60), cy: rnd() < 0.6 ? 12 + Math.floor(rnd() * 5) : Math.floor(rnd() * 20), cz: Math.floor(rnd() * 3) }) : 0)));
  }
  return { rules: TAPE_RULES, seed, players, inputs };
}
