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
 */
export type Trigger = 'touch' | 'step' | 'column';

/**
 * What the trap does:
 *  - kill:     kills the squirrel
 *  - killCell: kills everything in its cell at once (walking or in the air)
 *  - fling:    throws it up and forward
 *  - blow:     lifts it and blows it one layer back (from the back layer: one forward)
 */
export type Effect = 'kill' | 'killCell' | 'fling' | 'blow';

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
  /** Cells above the trap that a `column` trigger reaches. */
  reach: number;
}

export const TRAPS: TrapDef[] = [
  { id: 'spikes', name: ['Spikergrop', 'Spike pit'], cmd: 1, trigger: 'touch', effect: 'kill', tags: ['sharp'], reload: 0, know: 0, reach: 0 },
  { id: 'snap', name: ['Slagfelle', 'Snap trap'], cmd: 2, trigger: 'step', effect: 'killCell', tags: ['crush'], reload: 2 * 60, know: 1, reach: 0 },
  { id: 'seesaw', name: ['Vippe', 'Seesaw'], cmd: 3, trigger: 'step', effect: 'fling', tags: ['launch'], reload: 0, know: 2, reach: 0 },
  // B-012: works across layers. Never kills by itself, so there is nothing to learn about it.
  { id: 'fan', name: ['Vifte', 'Fan'], cmd: 7, trigger: 'column', effect: 'blow', tags: ['wind'], reload: 0, know: -1, reach: 8 },
];
