// Seeded random numbers for the simulation (mulberry32). The state is one integer that lives in
// the world, so it is saved, hashed and replayed with everything else. Never use Math.random()
// in src/core; presentation code (particles, screen shake) may use its own, separate random.

export function nextRandom(world: { rng: number }): number {
  let t = (world.rng = (world.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
