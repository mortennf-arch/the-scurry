import type { Tag } from './tags';

// The flock's gear as data (B-012). Gear is the flock's answer to what its escapees saw: when
// enough deaths with the tag in `answers` have been reported home, the flock makes the gear, and
// every `every`-th new squirrel carries it. Later lines answer the same tag better, and win once
// they are earned (homemade first, then better). Gear gives a move and carries tags, and the tags
// are its weaknesses (src/data/tags.ts): a paper parachute saves a squirrel from a fall, and a fan
// tears it. Abilities a squirrel is born with or learns use the same idea; all of it is visible
// to the player in B-012.

export interface GearDef {
  id: string;
  name: [string, string];
  /** The kind of death it answers: deaths with this tag reported home count towards it. */
  answers: Tag;
  /** Reported deaths needed before the flock makes it. */
  after: number;
  /** Every this-many-th new squirrel carries it. */
  every: number;
  /** What it is made of; the tags traps react to. */
  tags: Tag[];
  /** Fall speed with it open, sim units per second (0 = it does not glide). */
  glide: number;
  /** While gliding, it can drift to a neighbouring layer it likes better (no crossing needed). */
  steer: boolean;
}

export const GEAR: GearDef[] = [
  { id: 'paperChute', name: ['Papirfallskjerm', 'Paper parachute'], answers: 'fall', after: 3, every: 3, tags: ['light', 'paper'], glide: 70, steer: false },
  { id: 'silkChute', name: ['Silkefallskjerm', 'Silk parachute'], answers: 'fall', after: 6, every: 3, tags: ['light', 'silk'], glide: 60, steer: true },
];
