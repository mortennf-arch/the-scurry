import { SIM_DT } from '../config';
import { M } from './dmath';
import { nextRandom } from './rng';
import { unpack } from './simInput';

// The game logic. It knows nothing about three.js, the screen or input devices: it takes the world
// and one packed input per player, and moves the world one fixed step on. Everything that matters
// to the game lives in the World object (plain data, no classes), so it can be hashed, copied for
// a rewind and replayed exactly. Drawing reads the world; it never changes it.
//
// The content below is only a grey-box placeholder (a body per player that can thrust against
// gravity), there to show the pattern. Replace it with the new game.

export interface Body { x: number; y: number; vx: number; vy: number; angle: number }

export interface World {
  step: number;
  rng: number;
  players: Body[];
  sparks: { x: number; y: number; life: number }[];
}

/** Rules that the simulation reads. Changing one changes every replay: bump TAPE_RULES when you do. */
export const RULES = { gravity: 300, thrust: 700, turn: 3.2, floor: 640, width: 1280 };

export function createWorld(seed: number, players: number): World {
  const world: World = { step: 0, rng: seed | 0, players: [], sparks: [] };
  for (let i = 0; i < players; i++) world.players.push({ x: 440 + i * 400, y: 300, vx: 0, vy: 0, angle: -Math.PI / 2 });
  return world;
}

export function stepWorld(world: World, inputs: number[]): void {
  world.players.forEach((p, i) => {
    const input = unpack(inputs[i] ?? 0);
    p.angle += input.moveX * RULES.turn * SIM_DT;
    if (input.a) {
      p.vx += M.cos(p.angle) * RULES.thrust * SIM_DT;
      p.vy += M.sin(p.angle) * RULES.thrust * SIM_DT;
      if (nextRandom(world) < 0.5) world.sparks.push({ x: p.x - M.cos(p.angle) * 18, y: p.y - M.sin(p.angle) * 18, life: 20 });
    }
    p.vy += RULES.gravity * SIM_DT;
    p.x += p.vx * SIM_DT;
    p.y += p.vy * SIM_DT;
    if (p.y > RULES.floor) { p.y = RULES.floor; p.vy = -p.vy * 0.4; p.vx *= 0.8; }
    if (p.y < 0) { p.y = 0; p.vy = 0; }
    p.x = ((p.x % RULES.width) + RULES.width) % RULES.width;
  });
  for (const s of world.sparks) s.life--;
  world.sparks = world.sparks.filter((s) => s.life > 0);
  world.step++;
}
