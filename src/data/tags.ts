// Tags (B-012): the words that make traps and gear meet by rule instead of by special code. A trap
// carries tags for what it does to a squirrel (src/data/traps.ts); a squirrel carries the tags of
// the gear it wears (src/data/gear.ts). When a trap touches a squirrel, every line in REACTIONS
// whose `by` is on the trap and whose `on` is on the squirrel applies. So a new trap with `wind`
// works on everything `light` at once, gear we have not thought of yet included. The simulation
// reads only these lines, never a trap's or a piece of gear's name.

export type Tag =
  // what traps and falls do
  | 'sharp' | 'crush' | 'launch' | 'wind' | 'fall' | 'beast'
  // what gear is
  | 'light' | 'paper' | 'silk';

/**
 * What happens when a trap's tag meets a squirrel's tag:
 *  - tear: the gear that carries the tag is destroyed (the squirrel goes on without it)
 *  - far:  the trap moves the squirrel twice as far (for wind: two layers instead of one)
 */
export type Reaction = 'tear' | 'far';

export interface ReactionRule { by: Tag; on: Tag; does: Reaction }

export const REACTIONS: ReactionRule[] = [
  { by: 'wind', on: 'paper', does: 'tear' }, // a fan rips a paper parachute
  { by: 'wind', on: 'light', does: 'far' },  // ...and blows anything light two layers
];

/** The reactions between a trap's tags and a squirrel's tags, in REACTIONS order. */
export function reactions(by: readonly Tag[], on: readonly Tag[]): Reaction[] {
  return REACTIONS.filter((r) => by.includes(r.by) && on.includes(r.on)).map((r) => r.does);
}
