import type { Tag } from './tags';

// The player's traps as data (B-012). A trap's index here is its `kind` in the world, so keep the
// order and add new traps at the end. The simulation reads only these fields; how a trap looks is
// the view's business. A new trap that reuses a trigger and an effect is one new line here, plus
// a tool in the view.

/**
 * When a trap acts on a squirrel:
 *  - touch:  its feet are in the trap's cell, walking or in the air (not while climbing)
 *  - step:   it walks into the trap's cell
 *  - column: it is anywhere in the column above the trap (up to `reach` cells), walking or in the air
 *  - columnAll: it walks into the trap's column in any layer (B-017, Bowling Ball)
 *  - none:   the trap acts by itself every step (B-017, animals); see animalsAct in world.ts
 */
export type Trigger = 'touch' | 'step' | 'column' | 'columnAll' | 'none';

/**
 * What the trap does:
 *  - kill:     kills the squirrel
 *  - killCell: kills everything in its cell at once (walking or in the air)
 *  - fling:    throws it up and forward
 *  - blow:     lifts it and blows it one layer back (from the back layer: one forward)
 * B-017:
 *  - killWide: kills everything in its cell and the cells on both sides (Falling Log)
 *  - bounce:   throws it high, to land 3 cells ahead (Trampoline)
 *  - ramp:     throws it low and fast forward (Ramp)
 *  - bowl:     knocks everyone in the column, in every layer, forward and one layer back (Bowling Ball)
 *  - hunt:     takes one squirrel within `reach` cells, then rests `reload` (Owl)
 *  - nest:     a Rock or a step lets out a swarm that chases them (Wasp nest)
 *  - prowl:    walks the ground and takes the ones it meets, naps after a kill (Cat)
 */
export type Effect = 'kill' | 'killCell' | 'fling' | 'blow' | 'killWide' | 'bounce' | 'ramp' | 'bowl' | 'hunt' | 'nest' | 'prowl';

export interface TrapDef {
  id: string;
  name: [string, string];
  /** The packed command that places it (src/core/simInput.ts). */
  cmd: number;
  trigger: Trigger;
  effect: Effect;
  /** What it does to a squirrel, matched with the squirrel's gear in src/data/tags.ts. */
  tags: Tag[];
  /** Steps before it works again after it acted (0 = always works). */
  reload: number;
  /** Index in Squirrel.knows: what a witness of its kill learns, and what lets a squirrel hop it. -1 = never learned. */
  know: number;
  /** Cells above the trap that a `column` trigger reaches; for `hunt`, how many cells around it it hunts. */
  reach: number;
  /** B-017: it runs back and forth on a rail this many cells to the right of where it was placed. */
  rail?: number;
  /** B-017: an animal. Witnesses remember the place. B-018: Owl and Wasp nest are learned: a squirrel that knows one sneaks past it slowly, and it goes for the clueless ones first. */
  beast?: true;
}

export const TRAPS: TrapDef[] = [
  { id: 'spikes', name: ['Spikergrop', 'Spike pit'], cmd: 1, trigger: 'touch', effect: 'kill', tags: ['sharp'], reload: 0, know: 0, reach: 0 },
  { id: 'snap', name: ['Slagfelle', 'Snap trap'], cmd: 2, trigger: 'step', effect: 'killCell', tags: ['crush'], reload: 2 * 60, know: 1, reach: 0 },
  { id: 'seesaw', name: ['Vippe', 'Seesaw'], cmd: 3, trigger: 'step', effect: 'fling', tags: ['launch'], reload: 0, know: 2, reach: 0 },
  // B-012: works across layers. Never kills by itself, so there is nothing to learn about it.
  { id: 'fan', name: ['Vifte', 'Fan'], cmd: 7, trigger: 'column', effect: 'blow', tags: ['wind'], reload: 0, know: 10, reach: 8 },
  // B-017: the first two tiers of the talent tree (src/data/branches.ts).
  { id: 'saw', name: ['Sag på skinne', 'Saw on a rail'], cmd: 8, trigger: 'touch', effect: 'kill', tags: ['sharp'], reload: 0, know: 4, reach: 0, rail: 3 },
  { id: 'log', name: ['Fallende kubbe', 'Falling Log'], cmd: 9, trigger: 'step', effect: 'killWide', tags: ['crush'], reload: 4 * 60, know: 5, reach: 0 },
  { id: 'trampoline', name: ['Trampoline', 'Trampoline'], cmd: 10, trigger: 'step', effect: 'bounce', tags: ['launch'], reload: 0, know: 6, reach: 0 },
  { id: 'bowling', name: ['Bowlingkule', 'Bowling Ball'], cmd: 11, trigger: 'columnAll', effect: 'bowl', tags: ['launch'], reload: 4 * 60, know: 11, reach: 0 },
  { id: 'ramp', name: ['Rampe', 'Ramp'], cmd: 12, trigger: 'step', effect: 'ramp', tags: ['launch'], reload: 0, know: 7, reach: 0 },
  { id: 'owl', name: ['Ugle', 'Owl'], cmd: 13, trigger: 'none', effect: 'hunt', tags: ['beast'], reload: 6 * 60, know: 8, reach: 5, beast: true },
  { id: 'wasps', name: ['Vepsebol', 'Wasp nest'], cmd: 14, trigger: 'none', effect: 'nest', tags: ['beast'], reload: 10 * 60, know: 9, reach: 0, beast: true },
  { id: 'cat', name: ['Katt', 'Cat'], cmd: 15, trigger: 'none', effect: 'prowl', tags: ['beast'], reload: 0, know: -1, reach: 0, beast: true },
];

/** Index in TRAPS of the trap with this id (-1 if none). */
export function trapIndex(id: string): number {
  return TRAPS.findIndex((t) => t.id === id);
}
