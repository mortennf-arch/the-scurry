import { LEVEL1 } from '../data/level1';
import { MATERIALS } from '../data/materials';
import { TRAPS } from '../data/traps';
import { BRANCHES, SECONDARY_TIERS, TIER_COST, nodeNum, nodeOf } from '../data/branches';
import { GEAR } from '../data/gear';
import { reactions, type Tag } from '../data/tags';
import { SIM_DT } from '../config';
import { nextRandom } from './rng';
import { chooseLayer } from './routes';
import { Cmd, unpack } from './simInput';

// The game logic. It knows nothing about three.js, the screen or input devices: it takes the world
// and one packed input per player, and moves the world one fixed step on. Everything that matters
// to the game lives in the World object (plain data, no classes), so it can be hashed, copied for
// a rewind and replayed exactly. Drawing reads the world; it never changes it.
//
// Coordinates: sim units, x to the right, y DOWN, origin at the top left of the level. A squirrel's
// (x, y) is the middle of its feet. The level is a grid of CELL-sized cells, LAYERS deep: layer 0 is
// the front, layer 2 the back. Movement is smooth in x and y; the layer is a whole number, and
// changing layer is a move of its own that takes time (state 'cross'). Depth on screen is the view's
// business; here a layer is just an index.

/** Rules that the simulation reads. Changing one changes every replay: bump TAPE_RULES when you do. */
export const RULES = {
  cell: 40,
  gravity: 1200,
  walkSpeed: 60,
  climbSpeed: 50,
  deadlyFall: 220,       // a fall from higher than this kills
  halfWidth: 12,         // squirrel body: 24 wide
  height: 20,
  prepSteps: 20 * 60,    // preparation time before the first wave
  waves: 3,
  perWave: 10,
  spawnEvery: 45,        // steps between squirrels in a wave
  wavePause: 5 * 60,     // B-015: the next wave comes this long after the last one is all dead or home, so escapees teach it
  trapBudget: 9,
  crossSteps: 40,        // steps a squirrel takes to move to a neighbouring layer
  layerReach: 120,       // a layer apart counts as this far, for who sees a death
  stoneCooldown: 3 * 60,
  stoneRadius: 18,
  stoneLife: 90,         // steps a stone lies on the ground before it is cleared away
  flingUp: 560,          // seesaw launch speed, plus up to flingUpVar (on flat ground most survive)
  flingUpVar: 160,
  flingSide: 110,
  flingSideVar: 90,
  witnessRange: 220,     // a living squirrel this close to a trap death learns that trap kind (layers count, see layerReach)
  hopSpeed: 360,         // upward speed of the hop over a known trap
  hopStretch: 60,        // extra upward speed per extra trap in the row being hopped
  maxLevel: 6,           // how deep a squirrel's knowledge of one trap kind can go
  comboWindow: 4 * 60,   // a death within this many steps of another trap's touch is a combo
  digBudget: 20,         // cells the player may dig per round (B-010)
  descendSpeed: 22,      // a squirrel that knows falls climbs down a deadly drop this slowly
  diggerAt: 2,           // the flock sends Diggers once it knows falls this deep
  diggerEvery: 4,        // then every this-many-th squirrel is a Digger
  digWork: 75,           // steps a Digger works on one cell before it gives way
  dangerCost: 900,       // a remembered death on a stretch makes it this many steps dearer (B-011)
  willSpread: 240,       // each squirrel adds up to this many steps of its own will to each choice
  unknownCost: 140,      // B-016: steps per column the flock guesses for a stretch nobody has reported (a known one is about 100)
  seenMax: 8,            // places one squirrel can remember having seen a death
  sawMax: 16,            // deaths one squirrel can report home (B-012: the flock counts them to make gear)
  fanLift: 540,          // upward speed a fan gives (B-012): rises 3 cells, room to reach the next layer back
  fanRest: 120,          // steps after a gust before a fan catches the same squirrel walking again (no ping-pong between two fans)
  fanLiftFar: 130,       // percent of fanLift for squirrels the wind takes far (light ones): high enough for two layers
  driftShow: 12,         // steps the view takes to show a squirrel drifting to another layer
  // B-017: talent points. A squirrel that knows something (a trap, falls, gear) is worth cleverPoints;
  // a clueless one is worth naivePoints, less naiveDrop for every clueless one the same cause killed
  // before, down to naiveMin. So one kill zone pays less and less, and letting the flock learn pays.
  cleverPoints: 300,
  naivePoints: 100,
  naiveDrop: 25,
  naiveMin: 25,
  comboPoints: 150,
  popUpReload: 3 * 60,   // Pop-up spikes: steps before the pit can catch the next hopper
  bounceUp: 620,         // Trampoline: upward speed (higher than this from flat ground would kill)
  bounceCells: 3,        // ...and it lands this many cells ahead
  rampUp: 260,           // Ramp: a low, fast throw
  rampSide: 300,
  bowlUp: 420,           // Bowling Ball: how hard it knocks them up and forward
  bowlSide: 160,
  sawSpeed: 80,          // Saw on a rail, sim units per second
  aimCells: 6,           // Aimed Seesaw: how far ahead it looks for a trap to throw them at
  swarmLife: 8 * 60,     // Wasp nest: how long a swarm chases
  swarmSpeed: 95,
  swarmStings: 3,        // ...and goes home after this many stings
  catSpeed: 45,
  catNap: 3 * 60,        // a Cat sleeps at least this long after a kill...
  catNapVar: 4 * 60,     // ...plus up to this much more
  whistleTime: 5 * 60,
  // B-018: what the simulations found.
  sneakSpeed: 25,        // percent of walking speed for a squirrel sneaking past an animal it knows
  swarmSees: 3 * 40,     // a squirrel that knows wasps sneaks while a swarm is this close
  owlPatience: 2,        // with only knowing squirrels in reach, an Owl waits this many rests before it takes one
  bodiesTeach: 2,        // B-019: a wave that all died teaches the flock every cause that killed this many of it
  cagedAfter: 30 * 60,   // a squirrel that has not got closer to home than ever before for this long is caught (B-019)
} as const;

/** How many layers deep every level is. */
export const LAYERS = 3;

/** Index into TRAPS (src/data/traps.ts). */
export const TrapKind = { Spikes: 0, Snap: 1, Seesaw: 2, Fan: 3, Saw: 4, Log: 5, Trampoline: 6, Bowling: 7, Ramp: 8, Owl: 9, Wasps: 10, Cat: 11 } as const;
export type TrapKind = (typeof TrapKind)[keyof typeof TrapKind];

/** How a squirrel died: a trap's kind (index into TRAPS), or one of these. */
export const Cause = { Spikes: 0, Snap: 1, Seesaw: 2, Fall: 100, Stone: 101, Void: 102, Caught: 103 } as const;
export type Cause = (typeof Cause)[keyof typeof Cause];

/**
 * What a squirrel (and the flock) can know, one entry each in Squirrel.knows and World.memory: the
 * three deadly trap kinds (TrapDef.know), then falls (B-010), then Saw, Falling Log, Trampoline and
 * Ramp (B-017), then Owl and Wasp nest (B-018).
 */
export const KNOW_KINDS = 12;
/** B-018: knowing these animals (index into knows) makes a squirrel sneak past them. */
export const KNOW_OWL = 8;
export const KNOW_WASPS = 9;
/** B-020: a squirrel that knows these braces (Fan) or ducks (Bowling Ball) while walking through them. */
export const KNOW_FAN = 10;
export const KNOW_BOWLING = 11;
export const KNOW_FALL = 3;

/** The knowledge a death of this cause teaches its witnesses (index into knows), or -1. */
export function knowOf(cause: number): number {
  if (cause === Cause.Fall) return KNOW_FALL;
  return cause >= 0 && cause < TRAPS.length ? TRAPS[cause].know : -1;
}

/** The tags of a cause of death, for the flock's count of what its escapees saw (B-012). */
export function causeTags(cause: number): readonly Tag[] {
  if (cause === Cause.Fall || cause === Cause.Void) return ['fall'];
  if (cause === Cause.Stone) return ['crush'];
  return cause >= 0 && cause < TRAPS.length ? TRAPS[cause].tags : [];
}

export type SquirrelState = 'walk' | 'climb' | 'descend' | 'dig' | 'air' | 'cross' | 'dead' | 'safe';

export interface Squirrel {
  id: number;
  wave: number;
  x: number; y: number; vx: number; vy: number;
  /** Layer, 0 = front. While crossing it flips from crossFrom to crossTo halfway. */
  z: number;
  dir: 1 | -1;
  state: SquirrelState;
  /** Highest point (smallest y) since the squirrel last stood on ground; the fall is measured from here. */
  peakY: number;
  /**
   * What it knows, per trap kind (index = TrapKind): 0 = nothing, n = it hops a row of up to n
   * traps of that kind. Index 3 is falls: 1 or more = it climbs down a deadly drop instead of
   * jumping (state 'descend').
   */
  knows: number[];
  /** Step at which it last learned something (-1 = never); the view flashes on it. */
  learnStep: number;
  /** Ids of the traps it is hopping over right now; they cannot touch it until it lands. */
  hop: number[];
  /** The last trap that touched it without killing it, for combos. */
  touchKind: number; touchStep: number;
  cause: number; deadStep: number; combo: boolean;
  /** Crossing to a neighbouring layer: from, to, steps done, and the feet height at both ends. */
  crossFrom: number; crossTo: number; crossT: number; crossY0: number; crossY1: number;
  /** Column of the crossing it last used or passed up, so it decides once per crossing. */
  lastCross: number;
  /** A Digger carries a spade: at a deadly drop it digs its way down instead (B-010). */
  digger: boolean;
  /** Steps worked on the cell under its feet (state 'dig'). */
  digT: number;
  /** Cells (z * cols + column) where it saw a death; the flock learns them if it gets home (B-011). */
  seen: number[];
  /** Cells (z * cols + column) it has walked through; the flock knows them if it gets home (B-016). */
  trail: number[];
  /** Ids of the squirrels it saw die; reported home if it escapes, and the flock makes gear from them (B-012). */
  saw: number[];
  /** Gear it carries (index into GEAR, src/data/gear.ts), -1 = none. */
  gear: number;
  /** Step its gear was torn off (-1 = never); the view throws the bits. */
  gearLost: number;
  /** Its parachute is open: it falls slowly and the fall does not count. */
  glide: boolean;
  /**
   * Layer it is drifting to through the air (blown by a fan, or steering a parachute), -1 = none.
   * It moves one layer at a time, as soon as there is room there. driftFrom/driftStep: the last
   * such move, for the view.
   */
  driftTo: number; driftFrom: number; driftStep: number;
  /** A fan has blown it and it has not landed since; the same gust does not catch it twice. */
  blown: boolean;
  /**
   * Cell (z * cols + column) of the trap that last moved it (a Seesaw throw, a Fan gust), -1 = none.
   * If it dies of that in a combo, witnesses remember this place too, not only where it died (B-013).
   */
  touchPlace: number;
  /** B-017: talent points its death gave (0 while alive); the view shows them where it died. */
  worth: number;
  /** B-018: born knowing something (the flock's memory when it was sent): only that makes a kill clever. */
  born: boolean;
  /** B-018: sneaking past an animal it knows (slow, unseen by it first). */
  sneak: boolean;
  /** B-019: the closest it has been to home (see homeDist) and when; no closer for cagedAfter = caught. */
  best: number; bestStep: number;
}

export interface Trap {
  id: number; kind: TrapKind; cx: number; cy: number; cz: number; reload: number; firedStep: number;
  /** B-017: step it was placed; where it is now (a Saw on its rail, a Cat on the prowl; an Owl: where it last struck), which way it goes, and steps of rest (a Cat's nap). */
  placed: number; x: number; y: number; dir: number; rest: number;
}
/** A Wasp nest's swarm (B-017): flies straight at the nearest squirrel and stings. */
export interface Swarm { id: number; x: number; y: number; z: number; life: number; kind: number; stings: number }
export interface Stone { id: number; x: number; y: number; z: number; vy: number; resting: number }

export type Phase = 'prep' | 'run' | 'done';

export interface World {
  step: number;
  rng: number;
  phase: Phase;
  /** Steps since the scurry was released. */
  runStep: number;
  /** runStep at which the current wave began; and when the next one begins (-1 = once this one is done, B-015). */
  waveStart: number; waveAt: number;
  cols: number; rows: number; layers: number;
  /** One cell per (layer, row, column): the index of its material in MATERIALS (src/data/materials.ts). */
  cells: number[];
  /** Goes up by one every time a cell changes, so the view knows when to rebuild the ground. */
  terrainRev: number;
  /** Cells the player may still dig this round. */
  digsLeft: number;
  /**
   * The flock's memory of places, per (layer, column): how many deaths there it has heard of from
   * squirrels that got home. Makes that stretch dearer on the route map (B-011).
   */
  danger: number[];
  /**
   * The ways the flock knows, per (layer, column): 1 once a squirrel that walked there got home
   * (B-016). A stretch the flock does not know is a gamble: its real length is not known.
   */
  known: number[];
  spawn: { x: number; y: number; z: number };
  goals: { cx: number; cy: number; cz: number }[];
  nextId: number;
  spawned: number;
  squirrels: Squirrel[];
  traps: Trap[];
  budget: number;
  stones: Stone[];
  stoneReady: number;         // step at which the next stone may drop
  /** The flock's memory: the deepest knowledge of each kind that has escaped (see Squirrel.knows). */
  memory: number[];
  /** B-019: what the flock learned from the bodies of the last wave, if it all died (know kinds). */
  bodies: number[];
  /** Ids of the dead whose death an escapee has reported home (B-012); the flock makes gear from these. */
  reported: number[];
  kills: number; combos: number; escaped: number;
  /** B-017 talent tree: the branches picked, [primary, secondary] (index into BRANCHES, -1 = not yet), and the nodes taken (nodeNum). */
  branches: number[]; nodes: number[];
  /** Step the preparation time began: once both branches are picked (-1 = not yet). */
  prepAt: number;
  /** Talent points earned in the round, and spent on nodes. */
  points: number; spent: number;
  /** Clueless squirrels killed so far per cause (pointSlot): each one more is worth less. */
  naive: number[];
  /** Per (layer, column): oil on the ground (Greasy Snap), a chute to the next layer (Dig Through). */
  oil: number[]; chute: number[];
  swarms: Swarm[];
  /** The Whistle: the animals go for the squirrel nearest this point until whistleUntil (-1 = off). */
  whistleX: number; whistleY: number; whistleZ: number; whistleUntil: number;
  /**
   * Sandbox for testing (B-014): waves without end, no limit on traps or digging. Only present when
   * on, so worlds and hashes of normal rounds are unchanged.
   */
  sandbox?: true;
}

const C = RULES.cell;

/** Cell values, as indices into MATERIALS. */
export const Cell = { Air: 0, Dirt: 1, Crossing: 2, Bedrock: 3 } as const;
const SOLID = MATERIALS.map((m) => m.solid);
const DIGGABLE = MATERIALS.map((m) => m.diggable);

export function createWorld(seed: number, _players: number, sandbox = false): World {
  const layers = LEVEL1.length, rows = LEVEL1[0].length, cols = LEVEL1[0][0].length;
  const cells: number[] = [];
  let spawn = { x: C / 2, y: 0, z: 0 };
  const goals: World['goals'] = [];
  LEVEL1.forEach((layer, z) => layer.forEach((line, r) => [...line].forEach((ch, c) => {
    const m = MATERIALS.findIndex((mat) => mat.char === ch);
    cells.push(m < 0 ? Cell.Air : m); // S and G stand in air
    if (ch === 'S') spawn = { x: c * C + C / 2, y: (r + 1) * C, z };
    if (ch === 'G') goals.push({ cx: c, cy: r, cz: z });
  })));
  const w: World = {
    step: 0, rng: seed | 0, phase: 'prep', runStep: 0, waveStart: 0, waveAt: 0, cols, rows, layers, cells, terrainRev: 0, digsLeft: RULES.digBudget, danger: new Array(layers * cols).fill(0), known: new Array(layers * cols).fill(0), spawn, goals,
    nextId: 1, spawned: 0, squirrels: [], traps: [], budget: RULES.trapBudget, stones: [], stoneReady: 0,
    memory: new Array(KNOW_KINDS).fill(0), bodies: [], reported: [], kills: 0, combos: 0, escaped: 0,
    branches: [-1, -1], nodes: [], prepAt: -1, points: 0, spent: 0, naive: new Array(TRAPS.length + 4).fill(0),
    oil: new Array(layers * cols).fill(0), chute: new Array(layers * cols).fill(0), swarms: [],
    whistleX: 0, whistleY: 0, whistleZ: 0, whistleUntil: -1,
  };
  if (sandbox) {
    // Everything that gives a trap or tool is there from the start; rules are switched on and off for free.
    w.sandbox = true;
    w.prepAt = 0;
    BRANCHES.forEach((b, i) => b.tiers.forEach((tier, t) => tier.forEach((n, c) => { if (n.gives) w.nodes.push(nodeNum(i, t, c)); })));
  }
  return w;
}

/** Squirrels in a whole round: waves × perWave, or no end in the sandbox. */
export function roundTotal(w: World): number {
  return w.sandbox ? Infinity : RULES.waves * RULES.perWave;
}

/** The cell value at (column, row, layer); outside the level is air (above/below) or bedrock (sides). */
export function cellAt(w: World, cx: number, cy: number, cz: number): number {
  if (cx < 0 || cx >= w.cols) return Cell.Bedrock;
  if (cy < 0 || cy >= w.rows || cz < 0 || cz >= w.layers) return Cell.Air;
  return w.cells[(cz * w.rows + cy) * w.cols + cx];
}

/** Solid at a point in a layer? Outside the sides counts as solid (walls); above and below the level is air. */
export function solidAt(w: World, x: number, y: number, z: number): boolean {
  return SOLID[cellAt(w, Math.floor(x / C), Math.floor(y / C), z)];
}

export function cellSolid(w: World, cx: number, cy: number, cz: number): boolean {
  return SOLID[cellAt(w, cx, cy, cz)];
}

/** Every change to the level goes through here, so the view (and later the route map) can rebuild. */
function setCell(w: World, cx: number, cy: number, cz: number, value: number): void {
  if (cx < 0 || cx >= w.cols || cy < 0 || cy >= w.rows || cz < 0 || cz >= w.layers) return;
  w.cells[(cz * w.rows + cy) * w.cols + cx] = value;
  w.terrainRev++;
}

/** Is this cell made of something that can be dug (inside the level)? */
export function diggable(w: World, cx: number, cy: number, cz: number): boolean {
  if (cx < 0 || cx >= w.cols || cy < 0 || cy >= w.rows || cz < 0 || cz >= w.layers) return false;
  return DIGGABLE[cellAt(w, cx, cy, cz)];
}

/**
 * Can the player dig this cell now? Diggable, digs left, and not the ground under a trap or a goal
 * (they would hang in the air).
 */
export function canDig(w: World, cx: number, cy: number, cz: number): boolean {
  if (w.phase === 'done' || (w.digsLeft <= 0 && !w.sandbox) || !diggable(w, cx, cy, cz)) return false;
  if (!ownsTool(w, 'dig') || (w.phase === 'prep' && w.prepAt < 0)) return false;
  if (w.goals.some((g) => g.cx === cx && g.cy === cy - 1 && g.cz === cz)) return false;
  return !w.traps.some((t) => t.cx === cx && t.cy === cy - 1 && t.cz === cz);
}

/** Can the player build a Wall (B-017) in this cell? Air, digs left, no trap, goal, spawn or squirrel in it. */
export function canBuild(w: World, cx: number, cy: number, cz: number): boolean {
  if (w.phase === 'done' || (w.digsLeft <= 0 && !w.sandbox) || !ownsTool(w, 'wall')) return false;
  if (cx < 0 || cx >= w.cols || cy < 1 || cy >= w.rows || cz < 0 || cz >= w.layers || cellSolid(w, cx, cy, cz)) return false;
  if (cellAt(w, cx, cy, cz) === Cell.Crossing || w.goals.some((g) => g.cx === cx && g.cy === cy && g.cz === cz)) return false;
  if (cz === w.spawn.z && Math.abs(cx * C + C / 2 - w.spawn.x) < C * 1.5) return false;
  if (w.traps.some((t) => t.cx === cx && t.cy === cy && t.cz === cz)) return false;
  return !w.squirrels.some((s) => s.state !== 'dead' && s.state !== 'safe' && s.z === cz && Math.floor(s.x / C) === cx && Math.floor((s.y - 1) / C) === cy);
}

/** A cell a squirrel can stand in: not solid, ground under it. Traps go here; the view aims at these. */
export function standable(w: World, cx: number, cy: number, cz: number): boolean {
  if (cx < 0 || cx >= w.cols || cy < 0 || cy >= w.rows || cz < 0 || cz >= w.layers) return false;
  return !cellSolid(w, cx, cy, cz) && cellSolid(w, cx, cy + 1, cz);
}

/**
 * Can a trap of this kind go in this cell? The player has it (B-017), standable, not on a goal or
 * by the spawn, no trap there, budget left. A Saw needs flat ground for its whole rail.
 */
export function canPlace(w: World, cx: number, cy: number, cz: number, kind = 0): boolean {
  if (w.phase === 'done' || (w.budget <= 0 && !w.sandbox)) return false;
  if (w.phase === 'prep' && w.prepAt < 0) return false;
  if (!TRAPS[kind] || !ownsTool(w, TRAPS[kind].id)) return false;
  for (let i = 0; i <= (TRAPS[kind].rail ?? 0); i++) if (!standable(w, cx + i, cy, cz)) return false;
  if (w.goals.some((g) => g.cx === cx && g.cy === cy && g.cz === cz)) return false;
  if (cz === w.spawn.z && Math.abs(cx * C + C / 2 - w.spawn.x) < C) return false;
  return !w.traps.some((t) => t.cx === cx && t.cy === cy && t.cz === cz);
}

export function canDropStone(w: World): boolean {
  return w.phase === 'run' && w.step >= w.stoneReady;
}

// ---------- talent tree (B-017) ----------

/** Has the player taken the node with this id? */
export function hasNode(w: World, id: string): boolean {
  return w.nodes.some((n) => nodeOf(n)?.id === id);
}

/** Can the player use this trap or tool (a trap id, 'dig', 'wall', 'whistle')? From a picked branch's base, or a node taken. */
export function ownsTool(w: World, id: string): boolean {
  if (w.sandbox) return true;
  if (w.branches.some((b) => b >= 0 && BRANCHES[b].base.includes(id))) return true;
  return w.nodes.some((n) => nodeOf(n)?.gives === id);
}

/** Talent points the player can spend now. */
export function pointsLeft(w: World): number {
  return w.points - w.spent;
}

/** Can the player pick this branch for this slot (0 primary, 1 secondary) now? Only before anything is placed or dug. */
export function canPick(w: World, branch: number, slot: number): boolean {
  if (w.sandbox || w.phase !== 'prep' || slot < 0 || slot > 1 || !BRANCHES[branch]) return false;
  if (w.traps.length > 0 || w.digsLeft !== RULES.digBudget) return false;
  if (slot === 0 && !BRANCHES[branch].primary) return false;
  return w.branches[1 - slot] !== branch;
}

/** How many tiers this branch has for the player: all for the primary, SECONDARY_TIERS for the secondary, 0 if not picked. */
export function tiersOf(w: World, branch: number): number {
  if (w.sandbox) return BRANCHES[branch].tiers.length;
  if (w.branches[0] === branch) return BRANCHES[branch].tiers.length;
  if (w.branches[1] === branch) return Math.min(SECONDARY_TIERS, BRANCHES[branch].tiers.length);
  return 0;
}

/** The node taken at this tier of this branch (0 or 1), or -1. */
export function takenAt(w: World, branch: number, tier: number): number {
  if (w.nodes.includes(nodeNum(branch, tier, 0))) return 0;
  if (w.nodes.includes(nodeNum(branch, tier, 1))) return 1;
  return -1;
}

/** Can the player buy this node now? Between waves, the tier before it taken, nothing taken at this tier, points enough. */
export function canBuy(w: World, branch: number, tier: number, choice: number): boolean {
  if (!BRANCHES[branch] || tier < 1 || tier >= tiersOf(w, branch) || choice < 0 || choice > 1) return false;
  if (w.sandbox) return true; // the sandbox switches nodes on and off for free
  if (w.phase !== 'run' || !betweenWaves(w)) return false;
  if (takenAt(w, branch, tier - 1) < 0 || takenAt(w, branch, tier) >= 0) return false;
  return pointsLeft(w) >= TIER_COST[tier];
}

/** Cause of death -> its slot in World.naive. */
function pointSlot(cause: number): number {
  return cause < 100 ? cause : TRAPS.length + cause - 100;
}

/**
 * Did the flock teach this squirrel anything before it was sent (B-018: not what it saw on the way),
 * or give it gear (even torn) or a spade? Then its death is a clever kill. Counting what it learned
 * on the way made a kill zone pay 3x after its first victim (the simulations of 07.12).
 */
export function isClever(s: Squirrel): boolean {
  return s.born || s.gear >= 0 || s.gearLost >= 0 || s.digger;
}

/** The trap whose cell a squirrel's feet are in, if any. */
function trapUnder(w: World, s: Squirrel): Trap | undefined {
  const cx = Math.floor(s.x / C), cy = Math.floor((s.y - 1) / C);
  return w.traps.find((t) => t.cy === cy && t.cz === s.z && (TRAPS[t.kind].rail ? Math.abs(s.x - t.x) < RULES.halfWidth + 8 : t.cx === cx));
}

/** The column a trap is in now (a Saw moves along its rail). */
function trapCol(t: Trap): number {
  return TRAPS[t.kind].rail ? Math.floor(t.x / C) : t.cx;
}

function kill(w: World, s: Squirrel, cause: number): void {
  s.state = 'dead';
  s.cause = cause;
  s.deadStep = w.step;
  s.vx = 0; s.vy = 0;
  s.combo = s.touchKind >= 0 && s.touchKind !== cause && w.step - s.touchStep <= RULES.comboWindow;
  w.kills++;
  if (s.combo) w.combos++;
  // B-017: talent points. A clever squirrel is worth more; the same cause killing clueless ones pays less each time.
  const slot = pointSlot(cause);
  // A repeated combo on clueless squirrels tapers off the same way.
  let p: number = RULES.cleverPoints + (s.combo ? RULES.comboPoints : 0);
  // B-019: a caught squirrel only ends a stuck wave; a cage is not a clever kill.
  if (cause === Cause.Caught) { s.combo = false; p = 0; }
  else if (!isClever(s)) {
    const n = w.naive[slot]++;
    p = Math.max(RULES.naiveMin, RULES.naivePoints - RULES.naiveDrop * n) + (s.combo ? Math.max(RULES.naiveMin, RULES.comboPoints - RULES.naiveDrop * n) : 0);
  }
  w.points += p;
  s.worth = p;
  witness(w, s);
}

/**
 * Pillar 1, "the flock remembers", in its simplest form:
 *  1. A living squirrel within witnessRange of a trap death learns that trap KIND (not that one
 *     trap), one level deeper than the victim knew it: seeing a clueless squirrel die teaches
 *     level 1, seeing one that knew level 1 die anyway teaches level 2, and so on.
 *  2. A squirrel at level n hops a row of up to n traps of that kind (see tryHop). So a longer
 *     row still kills, but each extra trap only buys a few more deaths before they adapt.
 *  3. Knowledge only reaches the rest of the flock when a squirrel that knows escapes: from then
 *     on every new squirrel is born knowing (World.memory). So a witness is worth hunting down.
 * Falls teach too (B-010), since the player now digs the holes: a squirrel that knows falls climbs
 * down a deadly drop slowly instead of jumping, and once the flock knows falls diggerAt deep it
 * sends Diggers. Rocks still teach nothing; the rock is the one tool that always works.
 */
function witness(w: World, victim: Squirrel): void {
  const kind = knowOf(victim.cause);
  // An animal's kill (B-017) teaches no trick, but the witnesses remember the place and report it.
  const beast = (victim.cause >= 0 && victim.cause < TRAPS.length && TRAPS[victim.cause].beast === true) || victim.cause === Cause.Caught; // B-019: a cage too
  if (kind < 0 && !beast) return;
  const r = RULES.witnessRange;
  // A fall is seen where it started (at the edge), not at the bottom of the hole.
  const vy = kind === KNOW_FALL ? victim.peakY : victim.y;
  // Everyone near remembers the place (B-011), whatever they already knew about the trap. In a
  // combo they also remember where it started, the trap that sent it there (B-013): otherwise the
  // flock would avoid the place of death and walk straight back into the Fan that blew it there.
  const place = victim.z * w.cols + Math.floor(victim.x / C);
  const start = victim.combo && victim.touchPlace >= 0 && victim.touchPlace !== place ? victim.touchPlace : -1;
  for (const o of w.squirrels) {
    if (o.state === 'dead' || o.state === 'safe' || o.seen.includes(place)) continue;
    const dx = o.x - victim.x, dy = o.y - vy, dz = (o.z - victim.z) * RULES.layerReach;
    if (dx * dx + dy * dy + dz * dz > r * r) continue;
    if (o.seen.length < RULES.seenMax) o.seen.push(place);
    if (start >= 0 && !o.seen.includes(start) && o.seen.length < RULES.seenMax) o.seen.push(start);
    if (o.saw.length < RULES.sawMax) o.saw.push(victim.id);
  }
  learn(w, victim, kind, vy);
  // B-017: in a combo they also learn the trap that sent it there, if it can be learned (an Aimed
  // Seesaw throwing them into a pit gets hopped too), so no combo works the same way for ever.
  if (victim.combo && victim.touchKind >= 0 && TRAPS[victim.touchKind].know >= 0) learn(w, victim, TRAPS[victim.touchKind].know, vy);
}

/** Witnesses of a death learn this kind one level deeper than the victim knew it. */
function learn(w: World, victim: Squirrel, kind: number, vy: number): void {
  if (kind < 0) return;
  const r = RULES.witnessRange;
  const level = Math.min(RULES.maxLevel, victim.knows[kind] + 1);
  for (const o of w.squirrels) {
    if (o.state === 'dead' || o.state === 'safe' || o.knows[kind] >= level) continue;
    if (kind === KNOW_FALL && o.state === 'air') continue; // already falling: too late to learn that one
    const dx = o.x - victim.x, dy = o.y - vy, dz = (o.z - victim.z) * RULES.layerReach;
    if (dx * dx + dy * dy + dz * dz <= r * r) { o.knows[kind] = level; o.learnStep = w.step; }
  }
}

function trapAt(w: World, cx: number, cy: number, cz: number): Trap | undefined {
  return w.traps.find((t) => trapCol(t) === cx && t.cy === cy && t.cz === cz);
}

/**
 * A walking squirrel about to step into a trap of a kind it knows hops over it, and over the
 * traps of that kind right behind it, as many as its level allows. This also covers stepping off
 * a ledge onto a known trap below. It lands in the cell after the ones it cleared; whatever waits
 * there (a longer row, another kind, a drop) still gets it. Returns true if it took off.
 */
function tryHop(w: World, s: Squirrel): boolean {
  const here = Math.floor(s.x / C);
  const next = Math.floor((s.x + s.dir * (RULES.halfWidth + 2)) / C);
  if (next === here || next < 0 || next >= w.cols) return false;
  // The row it would end up on: this one, or the floor below if the ground ends here.
  let cy = Math.floor((s.y - 1) / C);
  while (cy < w.rows - 1 && !cellSolid(w, next, cy + 1, s.z)) cy++;
  const first = trapAt(w, next, cy, s.z);
  // B-020: Fan and Bowling Ball are known too, but a hop would only put it in the air above them.
  const trig = first ? TRAPS[first.kind].trigger : 'none';
  const know = first && trig !== 'column' && trig !== 'columnAll' ? TRAPS[first.kind].know : -1;
  if (!first || know < 0 || s.knows[know] === 0) return false;
  const ids = [first.id];
  while (ids.length < s.knows[know]) {
    const t = trapAt(w, next + s.dir * ids.length, cy, s.z);
    if (!t || t.kind !== first.kind) break;
    ids.push(t.id);
  }
  const farEdge = s.dir === 1 ? (next + ids.length) * C : (next - ids.length + 1) * C;
  const up = RULES.hopSpeed + (ids.length - 1) * RULES.hopStretch;
  const airTime = (2 * up) / RULES.gravity; // time back down to take-off height
  s.hop = ids;
  s.state = 'air';
  s.peakY = s.y;
  s.vy = -up;
  s.vx = (s.dir * (Math.abs(farEdge - s.x) + RULES.halfWidth + 6)) / airTime;
  return true;
}

function applyCommand(w: World, packed: number): void {
  const { cmd, cx, cy, cz } = unpack(packed);
  if (cmd === Cmd.Pick && canPick(w, cx, cy)) { pick(w, cx, cy, cz); return; }
  if (cmd === Cmd.Buy && canBuy(w, cx, cy, cz)) { buy(w, cx, cy, cz); return; }
  if (cmd === Cmd.Release && w.phase === 'prep' && w.prepAt >= 0) { w.phase = 'run'; return; }
  // During the round, space sends the next wave now instead of waiting (B-015).
  if (cmd === Cmd.Release && w.phase === 'run' && betweenWaves(w)) { w.waveAt = w.runStep; return; }
  const kind = TRAPS.findIndex((d) => d.cmd === cmd);
  if (kind >= 0 && canPlace(w, cx, cy, cz, kind)) {
    w.traps.push({ id: w.nextId++, kind: kind as TrapKind, cx, cy, cz, reload: 0, firedStep: -1, placed: w.step, x: cx * C + C / 2, y: (cy + 1) * C, dir: 1, rest: 0 });
    if (!w.sandbox) w.budget--;
  }
  if (cmd === Cmd.Build && canBuild(w, cx, cy, cz)) {
    setCell(w, cx, cy, cz, Cell.Dirt);
    if (!w.sandbox) w.digsLeft--;
  }
  if (cmd === Cmd.Whistle && w.phase === 'run' && ownsTool(w, 'whistle')) {
    w.whistleX = cx * C + C / 2; w.whistleY = (cy + 1) * C; w.whistleZ = cz;
    w.whistleUntil = w.step + RULES.whistleTime;
  }
  if (cmd === Cmd.DropStone && canDropStone(w) && cx < w.cols && cz < w.layers) {
    w.stones.push({ id: w.nextId++, x: cx * C + C / 2, y: -RULES.stoneRadius, z: cz, vy: 0, resting: 0 });
    w.stoneReady = w.step + RULES.stoneCooldown;
  }
  if (cmd === Cmd.Dig && canDig(w, cx, cy, cz)) {
    setCell(w, cx, cy, cz, Cell.Air);
    if (!w.sandbox) w.digsLeft--;
    // B-017 Roadworks: Deep Dig takes the cell below too; Dig Through makes the hole a chute to the next layer.
    if (hasNode(w, 'deepDig') && cy + 1 < w.rows && diggable(w, cx, cy + 1, cz)) setCell(w, cx, cy + 1, cz, Cell.Air);
    if (hasNode(w, 'digThrough')) w.chute[cz * w.cols + cx] = 1;
  }
}

/** Picks a branch for a slot, with its first-tier node; a branch picked before in that slot is dropped. */
function pick(w: World, branch: number, slot: number, choice: number): void {
  const old = w.branches[slot];
  if (old >= 0) w.nodes = w.nodes.filter((n) => Math.floor(n / 10) !== old);
  w.branches[slot] = branch;
  w.nodes.push(nodeNum(branch, 0, choice & 1));
  if (w.prepAt < 0 && w.branches[0] >= 0 && w.branches[1] >= 0) w.prepAt = w.step;
}

/** Takes a node for its tier's price. In the sandbox it switches the node on or off for free. */
function buy(w: World, branch: number, tier: number, choice: number): void {
  const n = nodeNum(branch, tier, choice);
  if (w.sandbox) { w.nodes = w.nodes.includes(n) ? w.nodes.filter((x) => x !== n) : [...w.nodes, n]; return; }
  w.nodes.push(n);
  w.spent += TIER_COST[tier];
}

/** All of the current wave is out, and more waves are to come. */
export function betweenWaves(w: World): boolean {
  return w.spawned % RULES.perWave === 0 && w.spawned < roundTotal(w);
}

/**
 * B-019: when a whole wave died and nobody got home to tell, the flock finds the bodies: every
 * cause that killed at least bodiesTeach of them is learned one level deeper than the flock knew it,
 * and the places where they lie count as dangerous. Weaker than an escapee: no routes, no gear,
 * one level per wave. A combo body counts for the trap that sent it there too (B-020).
 */
function learnFromBodies(w: World, wave: number): void {
  w.bodies = [];
  const ofWave = w.squirrels.filter((s) => s.wave === wave);
  if (ofWave.length === 0 || ofWave.some((s) => s.state === 'safe')) return;
  const count = new Array(w.memory.length).fill(0);
  const places = new Set<number>();
  for (const s of ofWave) {
    const k = knowOf(s.cause);
    if (k >= 0) count[k]++;
    // B-020: the body of a combo also shows what sent it there (a Fan, a Bowling Ball...).
    const sent = s.combo && s.touchKind >= 0 ? TRAPS[s.touchKind].know : -1;
    if (sent >= 0 && sent !== k) count[sent]++;
    places.add(s.z * w.cols + Math.floor(s.x / C));
  }
  for (const key of places) w.danger[key]++; // and where they lie is dangerous
  for (let k = 0; k < count.length; k++) {
    if (count[k] < RULES.bodiesTeach) continue;
    w.memory[k]++;
    w.bodies.push(k);
  }
}

/**
 * Waves (B-015): the next wave waits until every squirrel of the last one is dead or home, then
 * wavePause more, so what the escapees saw reaches it. Space sends it at once (waveAt).
 */
function spawnSquirrels(w: World): void {
  if (w.spawned >= roundTotal(w)) return;
  const wave = Math.floor(w.spawned / RULES.perWave);
  const inWave = w.spawned % RULES.perWave;
  if (inWave === 0) {
    if (w.waveAt < 0 && w.squirrels.every((s) => s.state === 'dead' || s.state === 'safe')) {
      w.waveAt = w.runStep + RULES.wavePause;
      learnFromBodies(w, wave - 1);
    }
    if (w.waveAt < 0 || w.runStep < w.waveAt) return;
    w.waveStart = w.runStep;
    w.waveAt = -1;
  } else if (w.runStep !== w.waveStart + inWave * RULES.spawnEvery) return;
  const digger = w.memory[KNOW_FALL] >= RULES.diggerAt && w.spawned % RULES.diggerEvery === 0;
  // The best gear the flock has made so far, carried by every g.every-th squirrel (not Diggers).
  let gear = -1;
  GEAR.forEach((g, i) => { if (reportedCount(w, g.answers) >= g.after) gear = i; });
  if (digger || (gear >= 0 && w.spawned % GEAR[gear].every !== 1)) gear = -1;
  w.squirrels.push({
    id: w.nextId++, wave, x: w.spawn.x, y: w.spawn.y, z: w.spawn.z, vx: 0, vy: 0, dir: 1, state: 'air', peakY: w.spawn.y,
    knows: w.memory.slice(), learnStep: -1, hop: [], touchKind: -1, touchStep: 0, cause: -1, deadStep: -1, combo: false,
    crossFrom: 0, crossTo: 0, crossT: 0, crossY0: 0, crossY1: 0, lastCross: -1, digger, digT: 0, seen: [],
    trail: [], saw: [], gear, gearLost: -1, glide: false, driftTo: -1, driftFrom: 0, driftStep: -1, blown: false, touchPlace: -1, worth: 0,
    born: w.memory.some((k) => k > 0), sneak: false, best: 1e9, bestStep: w.step,
  });
  w.spawned++;
}

/** Deaths reported home whose cause has this tag (B-012). */
export function reportedCount(w: World, tag: Tag): number {
  let n = 0;
  for (const id of w.reported) {
    const v = w.squirrels.find((o) => o.id === id);
    if (v && causeTags(v.cause).includes(tag)) n++;
  }
  return n;
}

/** The tags of what a squirrel carries. */
function gearTags(s: Squirrel): readonly Tag[] {
  return s.gear >= 0 ? GEAR[s.gear].tags : [];
}

/** Can it glide down (an intact parachute)? */
function glider(s: Squirrel): boolean {
  return s.gear >= 0 && GEAR[s.gear].glide > 0;
}

/** Traps whose throw gets the kill when the fall kills (not a combo). */
const THROWS = ['fling', 'bounce', 'ramp'];

function land(w: World, s: Squirrel): void {
  s.y = Math.floor(s.y / C) * C;
  s.vx = 0; s.vy = 0;
  s.hop = [];
  s.glide = false;
  s.driftTo = -1;
  s.blown = false;
  if (s.y - s.peakY > RULES.deadlyFall) {
    // A deadly fall right after a seesaw throw is the seesaw's kill, not a combo.
    const thrown = s.touchKind >= 0 && THROWS.includes(TRAPS[s.touchKind].effect) && w.step - s.touchStep <= RULES.comboWindow;
    kill(w, s, thrown ? s.touchKind : Cause.Fall);
    return;
  }
  s.state = 'walk';
  s.peakY = s.y;
}

/**
 * Standing in the middle of a crossing cell it has not decided on yet, a squirrel picks a layer:
 * stay, or one of the neighbouring layers that has a crossing in the same column. It picks the
 * cheapest way home on the route map (time plus remembered danger, plus a little will of its own;
 * see routes.ts). Returns true if it set off.
 */
function tryCross(w: World, s: Squirrel): boolean {
  const cx = Math.floor(s.x / C), cy = Math.floor((s.y - 1) / C);
  if (cx === s.lastCross || cellAt(w, cx, cy, s.z) !== Cell.Crossing) return false;
  const mid = cx * C + C / 2;
  if (Math.abs(s.x - mid) > RULES.walkSpeed * SIM_DT) return false;
  s.lastCross = cx;
  const options = [s.z];
  for (const dz of [-1, 1]) {
    const z = s.z + dz;
    for (let r = cy - 3; r <= cy + 3; r++) if (cellAt(w, cx, r, z) === Cell.Crossing && standable(w, cx, r, z)) { options.push(z); break; }
  }
  const to = chooseLayer(w, s, cx, options, () => nextRandom(w));
  if (to === s.z) return false;
  let ry = cy - 3;
  while (cellAt(w, cx, ry, to) !== Cell.Crossing) ry++;
  s.state = 'cross';
  s.x = mid;
  s.crossFrom = s.z; s.crossTo = to; s.crossT = 0;
  s.crossY0 = s.y; s.crossY1 = (ry + 1) * C;
  return true;
}

function moveSquirrel(w: World, s: Squirrel): void {
  const hw = RULES.halfWidth;
  if (s.state === 'walk') {
    if (!solidAt(w, s.x, s.y + 1, s.z)) { s.state = 'air'; s.peakY = s.y; return; }
    if (tryCross(w, s)) return;
    // B-017 Greasy Snap: on oil it slides, twice as fast, and can neither hop nor stop at an edge.
    const oily = w.oil[s.z * w.cols + Math.floor(s.x / C)] > 0;
    if (!oily && tryHop(w, s)) return;
    const ahead = s.x + s.dir * (hw + 1);
    if (Math.floor(ahead / C) < 0 || Math.floor(ahead / C) >= w.cols) { s.dir = s.dir === 1 ? -1 : 1; return; }
    // A squirrel with a parachute just jumps (B-012); it will glide down.
    if (!glider(s) && !oily && atDeadlyEdge(w, s, ahead)) {
      const cx = Math.floor(s.x / C), cy = Math.floor(s.y / C);
      if (s.digger && diggable(w, cx, cy, s.z)) { s.state = 'dig'; s.digT = 0; return; }
      // A Digger at work here: wait for the stairs rather than climb down the wall it is digging away.
      if (w.squirrels.some((o) => o.state === 'dig' && o.z === s.z && Math.abs(Math.floor(o.x / C) - cx) <= 1)) return;
      if (s.knows[KNOW_FALL] > 0) {
        // Over the edge, hugging the wall it came from.
        s.x = (s.dir === 1 ? (cx + 1) * C : cx * C) + s.dir * (hw + 1);
        s.state = 'descend';
        return;
      }
    }
    if (solidAt(w, ahead, s.y - 1, s.z)) { s.state = 'climb'; return; }
    s.x += s.dir * RULES.walkSpeed * SIM_DT * (oily ? 2 : s.sneak ? RULES.sneakSpeed / 100 : 1);
  } else if (s.state === 'descend') {
    // Climbing down slowly. If the wall it holds is dug away, it falls from where it is.
    if (!solidAt(w, s.x - s.dir * (hw + 2), s.y + 1, s.z)) { s.state = 'air'; s.peakY = s.y; return; }
    s.y += RULES.descendSpeed * SIM_DT;
    s.peakY = s.y;
    if (solidAt(w, s.x, s.y, s.z)) { s.y = Math.floor(s.y / C) * C; s.state = 'walk'; }
  } else if (s.state === 'dig') {
    // A Digger works on the cell under its feet; when it gives way, it drops one cell and goes on.
    const cx = Math.floor(s.x / C), cy = Math.floor(s.y / C);
    if (!diggable(w, cx, cy, s.z)) { s.state = 'walk'; return; } // dug away by the player, or bedrock
    if (++s.digT >= RULES.digWork) { setCell(w, cx, cy, s.z, Cell.Air); s.state = 'air'; s.peakY = s.y; }
  } else if (s.state === 'cross') {
    s.crossT++;
    s.y = s.crossY0 + ((s.crossY1 - s.crossY0) * s.crossT) / RULES.crossSteps;
    if (s.crossT * 2 >= RULES.crossSteps) s.z = s.crossTo;
    if (s.crossT >= RULES.crossSteps) { s.y = s.crossY1; s.state = 'walk'; s.peakY = s.y; }
  } else if (s.state === 'climb') {
    if (solidAt(w, s.x, s.y - RULES.height - 1, s.z)) { s.dir = s.dir === 1 ? -1 : 1; s.state = 'air'; s.peakY = s.y; return; }
    s.y -= RULES.climbSpeed * SIM_DT;
    if (!solidAt(w, s.x + s.dir * (hw + 1), s.y - 1, s.z)) {
      // Over the top: step onto the ledge.
      s.y = Math.round(s.y / C) * C;
      s.x += s.dir * (hw + 2);
      s.state = 'walk';
      s.peakY = s.y;
    }
  } else if (s.state === 'air') {
    s.vy += RULES.gravity * SIM_DT;
    // The parachute opens once it has dropped a cell (not on small steps, not mid-hop): slow fall,
    // and a silk one picks the layer it likes best below.
    if (glider(s) && s.hop.length === 0 && s.vy > GEAR[s.gear].glide && (s.glide || s.y - s.peakY > C)) {
      if (!s.glide) { s.glide = true; if (GEAR[s.gear].steer) s.driftTo = steerLayer(w, s); }
      s.vy = GEAR[s.gear].glide;
    }
    // B-017 Dig Through: falling down a dug chute, it drops into the layer in front (from the front layer: behind).
    if (s.driftTo < 0 && s.vy > 0 && s.y - s.peakY > C / 2 && w.chute[s.z * w.cols + Math.floor(s.x / C)] > 0) s.driftTo = s.z > 0 ? s.z - 1 : s.z + 1;
    drift(w, s);
    const nx = s.x + s.vx * SIM_DT;
    if (solidAt(w, nx + Math.sign(s.vx) * hw, s.y - 1, s.z)) s.vx = 0; else s.x = nx;
    if (s.vy < 0 && solidAt(w, s.x, s.y - RULES.height + s.vy * SIM_DT, s.z)) s.vy = 0; // bump the head
    s.y += s.vy * SIM_DT;
    s.peakY = s.glide ? s.y : Math.min(s.peakY, s.y);
    if (s.vy > 0 && solidAt(w, s.x, s.y, s.z)) land(w, s);
    else if (s.y > w.rows * C + 200) kill(w, s, Cause.Void);
  }
}

/** In the air, it moves one layer towards driftTo as soon as there is room for it there. */
function drift(w: World, s: Squirrel): void {
  if (s.driftTo < 0 || s.driftTo === s.z) return;
  const nz = s.z + (s.driftTo > s.z ? 1 : -1);
  if (solidAt(w, s.x, s.y - 1, nz) || solidAt(w, s.x, s.y - RULES.height, nz)) return;
  s.driftFrom = s.z;
  s.z = nz;
  s.driftStep = w.step;
}

/**
 * A silk parachute steers: the layer (its own or a neighbour) with the least remembered danger
 * and no deadly trap where it would land, plus a little will of its own. Landing in nothing
 * (the void) is out.
 */
function steerLayer(w: World, s: Squirrel): number {
  const cx = Math.floor(s.x / C), cy = Math.floor((s.y - 1) / C);
  let best = s.z, bestPrice = Infinity;
  for (let z = Math.max(0, s.z - 1); z <= Math.min(w.layers - 1, s.z + 1); z++) {
    let r = Math.max(0, cy);
    while (r < w.rows && !cellSolid(w, cx, r + 1, z)) r++;
    if (r >= w.rows - 1) continue;
    let price = (z === s.z ? 0 : RULES.crossSteps) + nextRandom(w) * RULES.willSpread;
    for (let c = cx - 1; c <= cx + 3; c++) {
      const key = z * w.cols + c;
      if (c >= 0 && c < w.cols) price += ((w.danger[key] ?? 0) + (s.seen.includes(key) ? 1 : 0)) * RULES.dangerCost;
    }
    const t = trapAt(w, cx, r, z);
    if (t && TRAPS[t.kind].effect.startsWith('kill')) price += RULES.dangerCost;
    if (price < bestPrice) { bestPrice = price; best = z; }
  }
  return best;
}

/**
 * Column traps (a Fan) catch a squirrel that walks into their cell, or one in the air anywhere in
 * the column above them (up to `reach` cells), in their layer. They lift it and blow it to another
 * layer: a walker keeps walking forward through the air, one in the air goes straight up. What the
 * wind does besides follows from the tags (src/data/tags.ts): it tears paper and takes light things
 * twice as far. One gust per flight: it is not caught again until it has landed.
 */
function columnTraps(w: World, s: Squirrel): void {
  if (s.state !== 'walk' && (s.state !== 'air' || s.blown)) return;
  if (s.state === 'walk' && s.touchKind >= 0 && TRAPS[s.touchKind].trigger === 'column' && w.step - s.touchStep < RULES.fanRest) return;
  const cx = Math.floor(s.x / C), row = Math.floor((s.y - 1) / C);
  for (const t of w.traps) {
    const d = TRAPS[t.kind];
    if (d.trigger !== 'column' || t.cx !== cx || t.cz !== s.z || row > t.cy) continue;
    if (s.state === 'walk' ? row !== t.cy : row < t.cy - d.reach) continue;
    // B-020: a walker that knows the Fan braces against it; a Strong Fan takes knowing it twice.
    if (s.state === 'walk' && s.knows[KNOW_FAN] >= (hasNode(w, 'strongFan') ? 2 : 1)) continue;
    if (reactions(d.tags, gearTags(s)).includes('tear')) { s.gear = -1; s.gearLost = w.step; s.glide = false; }
    const far = reactions(d.tags, gearTags(s)).includes('far') || hasNode(w, 'strongFan');
    // Blow towards the back; the back layer blows forward, since there is nothing behind it.
    const dz = t.cz < w.layers - 1 ? 1 : -1;
    s.driftTo = Math.max(0, Math.min(w.layers - 1, t.cz + dz * (far ? 2 : 1)));
    s.vx = s.state === 'walk' ? s.dir * RULES.walkSpeed : 0;
    s.state = 'air';
    s.blown = true;
    s.vy = -RULES.fanLift * (far ? RULES.fanLiftFar / 100 : 1);
    s.peakY = Math.min(s.peakY, s.y); // a lift does not undo a fall already begun
    s.touchKind = t.kind;
    s.touchStep = w.step;
    s.touchPlace = t.cz * w.cols + t.cx;
    t.firedStep = w.step;
    return;
  }
}

/**
 * Is the squirrel at the edge of a drop that would kill it? `ahead` is the point just in front of
 * it; the drop is measured in that column, down to the first solid cell.
 */
function atDeadlyEdge(w: World, s: Squirrel, ahead: number): boolean {
  if (solidAt(w, ahead, s.y + 1, s.z)) return false;
  const cx = Math.floor(ahead / C);
  let cy = Math.floor(s.y / C);
  while (cy < w.rows && !cellSolid(w, cx, cy, s.z)) cy++;
  return cy * C - s.y > RULES.deadlyFall;
}

/**
 * The trap in a squirrel's cell acts on it, by the trap's data (src/data/traps.ts): its trigger
 * says when, its effect says what. Column traps act in columnTraps instead.
 */
function trapsAct(w: World, s: Squirrel): void {
  if (s.state === 'dead' || s.state === 'safe' || s.state === 'climb' || s.state === 'descend') return;
  if (popUp(w, s)) return;
  const t = trapUnder(w, s);
  if (!t || s.hop.includes(t.id)) return;
  const d = TRAPS[t.kind];
  if (d.trigger === 'column' || d.trigger === 'columnAll' || d.trigger === 'none' || (d.reload > 0 && t.reload > 0)) return;
  if (d.trigger === 'step' && s.state !== 'walk') return;
  const throwIt = (up: number, side: number) => {
    s.state = 'air';
    s.vy = -up;
    s.vx = side;
    s.peakY = s.y;
    s.touchKind = t.kind;
    s.touchStep = w.step;
    s.touchPlace = t.cz * w.cols + t.cx;
  };
  if (d.effect === 'kill') {
    kill(w, s, t.kind);
  } else if (d.effect === 'killCell' || d.effect === 'killWide') {
    // The jaws shut on everything in the cell; a falling log takes the cells on both sides too.
    const wide = d.effect === 'killWide' ? 1 : 0;
    for (const o of w.squirrels) {
      if ((o.state !== 'walk' && o.state !== 'air') || o.hop.includes(t.id) || o.z !== t.cz || Math.floor((o.y - 1) / C) !== t.cy) continue;
      if (Math.abs(Math.floor(o.x / C) - t.cx) <= wide) kill(w, o, t.kind);
    }
    // B-017 Greasy Snap: the snap leaves oil on its cell and the ones beside it.
    if (d.id === 'snap' && hasNode(w, 'greasy')) for (let c = Math.max(0, t.cx - 1); c <= Math.min(w.cols - 1, t.cx + 1); c++) w.oil[t.cz * w.cols + c] = 1;
  } else if (d.effect === 'fling') {
    const up = RULES.flingUp + nextRandom(w) * RULES.flingUpVar;
    let side = s.dir * (RULES.flingSide + nextRandom(w) * RULES.flingSideVar);
    // B-017 Aimed Seesaw: it throws them at the nearest trap ahead instead.
    if (hasNode(w, 'aimSeesaw')) {
      for (let k = 1; k <= RULES.aimCells; k++) {
        const target = w.traps.find((o) => o !== t && o.cz === t.cz && o.cx === t.cx + s.dir * k && TRAPS[o.kind].trigger !== 'none');
        if (target) { side = (target.cx * C + C / 2 - s.x) / ((2 * up) / RULES.gravity); break; }
      }
    }
    throwIt(up, side);
  } else if (d.effect === 'bounce') {
    throwIt(RULES.bounceUp, (s.dir * RULES.bounceCells * C) / ((2 * RULES.bounceUp) / RULES.gravity));
  } else if (d.effect === 'ramp') {
    throwIt(RULES.rampUp, s.dir * RULES.rampSide);
  }
  if (d.reload > 0) t.reload = d.reload;
  t.firedStep = w.step;
}

/**
 * B-017 Pop-up spikes: a Spike pit catches a squirrel hopping over it (it knew the pit), then needs
 * popUpReload to set again. Returns true if it killed.
 */
function popUp(w: World, s: Squirrel): boolean {
  if (s.state !== 'air' || s.hop.length === 0 || !hasNode(w, 'popUp')) return false;
  const cx = Math.floor(s.x / C);
  for (const id of s.hop) {
    const p = w.traps.find((o) => o.id === id);
    if (!p || p.kind !== TrapKind.Spikes || p.cx !== cx || p.cz !== s.z || p.reload > 0) continue;
    p.reload = RULES.popUpReload;
    p.firedStep = w.step;
    kill(w, s, p.kind);
    return true;
  }
  return false;
}

/**
 * B-017 Bowling Ball: a squirrel walking into its column, in any layer, sets it rolling into the
 * screen. It knocks everyone in that column up and forward, and one layer back (the back layer:
 * only forward). It kills nothing itself; what it knocks them into does.
 */
function bowl(w: World, s: Squirrel): void {
  if (s.state !== 'walk') return;
  const cx = Math.floor(s.x / C);
  const t = w.traps.find((o) => TRAPS[o.kind].trigger === 'columnAll' && o.cx === cx && o.reload === 0);
  if (!t) return;
  t.reload = TRAPS[t.kind].reload;
  t.firedStep = w.step;
  for (const o of w.squirrels) {
    if ((o.state !== 'walk' && o.state !== 'air') || Math.floor(o.x / C) !== cx) continue;
    if (o.state === 'walk' && o.knows[KNOW_BOWLING] > 0) continue; // B-020: it ducks and the ball rolls over it
    o.state = 'air';
    o.vy = -RULES.bowlUp;
    o.vx = o.dir * RULES.bowlSide;
    o.peakY = Math.min(o.peakY, o.y);
    o.hop = [];
    if (o.z < w.layers - 1) o.driftTo = o.z + 1;
    o.touchKind = t.kind;
    o.touchStep = w.step;
    o.touchPlace = t.cz * w.cols + t.cx;
  }
}

/** The living squirrels an animal can go for. */
function prey(w: World): Squirrel[] {
  return w.squirrels.filter((s) => s.state !== 'dead' && s.state !== 'safe' && s.state !== 'cross');
}

/** With the Whistle blowing, the one nearest the whistle among these; else -1. */
function whistled(w: World, list: Squirrel[]): number {
  if (w.whistleUntil < w.step || list.length === 0) return -1;
  let best = -1, bestD = Infinity;
  list.forEach((s, i) => {
    const dx = s.x - w.whistleX, dy = s.y - w.whistleY, dz = (s.z - w.whistleZ) * RULES.layerReach;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** Lets a Wasp nest's swarm out (B-017), if the nest is ready. */
function releaseSwarm(w: World, t: Trap): void {
  if (t.reload > 0) return;
  t.reload = TRAPS[t.kind].reload;
  t.firedStep = w.step;
  w.swarms.push({ id: w.nextId++, x: t.cx * C + C / 2, y: (t.cy + 1) * C - C / 2, z: t.cz, life: RULES.swarmLife, kind: t.kind, stings: 0 });
}

/**
 * B-017 Wildlife: animals act by themselves every step. An Owl takes one squirrel within reach
 * (one it picks itself, or the whistled one), then rests. A Wasp nest lets out its swarm when a
 * squirrel steps on it (a Rock does it too, see moveStones); the swarm flies at the nearest one.
 * A Cat prowls its floor, turns at walls and edges, and naps after each kill.
 */
function animalsAct(w: World): void {
  for (const t of w.traps) {
    const d = TRAPS[t.kind];
    if (d.effect === 'hunt' && t.reload === 0) {
      const tx = t.cx * C + C / 2, ty = (t.cy + 1) * C, reach = d.reach * C;
      const all = prey(w).filter((s) => Math.abs(s.z - t.cz) <= 1 && Math.abs(s.x - tx) <= reach && Math.abs(s.y - ty) <= reach);
      if (all.length === 0) { t.rest = 0; continue; }
      // B-018: it goes for the clueless; the ones that know it sneak, and it only takes one of them
      // after waiting owlPatience rests in vain. Good against owls, never safe.
      let near = all.filter((s) => s.knows[KNOW_OWL] === 0);
      if (near.length === 0) {
        if (++t.rest < TRAPS[t.kind].reload * RULES.owlPatience) continue;
        near = all;
      }
      t.rest = 0;
      let i = whistled(w, near);
      if (i < 0) i = Math.min(near.length - 1, Math.floor(nextRandom(w) * near.length));
      t.x = near[i].x; t.y = near[i].y;
      t.reload = d.reload;
      t.firedStep = w.step;
      kill(w, near[i], t.kind);
    } else if (d.effect === 'nest') {
      if (t.reload === 0 && w.squirrels.some((s) => s.state === 'walk' && s.z === t.cz && Math.floor(s.x / C) === t.cx && Math.floor((s.y - 1) / C) === t.cy)) releaseSwarm(w, t);
    } else if (d.effect === 'prowl') {
      if (t.rest > 0) { t.rest--; continue; }
      if (w.whistleUntil >= w.step && w.whistleZ === t.cz && Math.abs(w.whistleX - t.x) > C / 2) t.dir = w.whistleX > t.x ? 1 : -1;
      else if (w.step % 120 === 0 && nextRandom(w) < 0.25) t.dir = -t.dir; // a cat does what it likes
      const nx = t.x + t.dir * RULES.catSpeed * SIM_DT;
      const col = Math.floor((nx + t.dir * 10) / C);
      if (col < 0 || col >= w.cols || cellSolid(w, col, t.cy, t.cz) || !cellSolid(w, col, t.cy + 1, t.cz)) t.dir = -t.dir;
      else t.x = nx;
      const victim = w.squirrels.find((s) => (s.state === 'walk' || s.state === 'climb' || s.state === 'descend') && s.z === t.cz && Math.abs(s.x - t.x) < 20 && Math.floor((s.y - 1) / C) === t.cy);
      if (victim) {
        t.rest = RULES.catNap + Math.floor(nextRandom(w) * RULES.catNapVar);
        t.firedStep = w.step;
        kill(w, victim, t.kind);
      }
    }
  }
  // Swarms fly straight at the nearest squirrel (or the whistled one), change layer when close, and sting.
  for (const sw of w.swarms) {
    sw.life--;
    const reachable = prey(w).filter((s) => Math.abs(s.z - sw.z) <= 1);
    // B-018: it chases the clueless first; the ones that know wasps sneak and are only chased when nobody else is left.
    const clueless = reachable.filter((s) => s.knows[KNOW_WASPS] === 0);
    const list = clueless.length ? clueless : reachable;
    if (list.length === 0) continue;
    let i = whistled(w, list);
    if (i < 0) {
      let bestD = Infinity;
      list.forEach((s, k) => {
        const dx = s.x - sw.x, dy = s.y - sw.y, dz = (s.z - sw.z) * RULES.layerReach;
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd < bestD) { bestD = dd; i = k; }
      });
    }
    const target = list[i];
    const dx = target.x - sw.x, dy = target.y - RULES.height / 2 - sw.y;
    const dist = Math.max(1, Math.abs(dx) + Math.abs(dy));
    const step = RULES.swarmSpeed * SIM_DT;
    sw.x += (dx / dist) * Math.min(step, dist);
    sw.y += (dy / dist) * Math.min(step, dist);
    if (target.z !== sw.z && Math.abs(dx) < C) sw.z = target.z;
    if (target.z === sw.z && Math.abs(dx) < 16 && Math.abs(dy) < 18) {
      kill(w, target, sw.kind);
      if (++sw.stings >= RULES.swarmStings) sw.life = 0;
    }
  }
  w.swarms = w.swarms.filter((sw) => sw.life > 0);
}

/**
 * B-018: a squirrel that knows an animal sneaks while it is near: within reach of an Owl that is
 * ready to strike, or within swarmSees of a swarm. Sneaking is slow, so it is an easy mark for
 * everything else.
 */
function sneaking(w: World, s: Squirrel): boolean {
  if (s.knows[KNOW_OWL] > 0) {
    for (const t of w.traps) {
      const d = TRAPS[t.kind];
      if (d.effect !== 'hunt' || t.reload > 0 || Math.abs(s.z - t.cz) > 1) continue;
      if (Math.abs(s.x - (t.cx * C + C / 2)) <= d.reach * C && Math.abs(s.y - (t.cy + 1) * C) <= d.reach * C) return true;
    }
  }
  // B-020: bracing in a Fan's column or ducking in a Bowling Ball's column looks (and walks) the same.
  if (s.state === 'walk' && (s.knows[KNOW_FAN] > 0 || s.knows[KNOW_BOWLING] > 0)) {
    const cx = Math.floor(s.x / C), row = Math.floor((s.y - 1) / C);
    for (const t of w.traps) {
      if (t.cx !== cx) continue;
      const d = TRAPS[t.kind];
      if (d.know === KNOW_FAN && s.knows[KNOW_FAN] > 0 && t.cz === s.z && t.cy === row) return true;
      if (d.know === KNOW_BOWLING && s.knows[KNOW_BOWLING] > 0) return true;
    }
  }
  if (s.knows[KNOW_WASPS] > 0) {
    for (const sw of w.swarms) if (Math.abs(s.z - sw.z) <= 1 && Math.abs(s.x - sw.x) <= RULES.swarmSees && Math.abs(s.y - sw.y) <= RULES.swarmSees) return true;
  }
  return false;
}

/** How far a squirrel is from the nearest goal: columns, plus a little for the layer. */
function homeDist(w: World, s: Squirrel): number {
  const col = Math.floor(s.x / C);
  let d = 1e9;
  for (const g of w.goals) d = Math.min(d, Math.abs(col - g.cx) * 4 + Math.abs(s.z - g.cz));
  return d;
}

/**
 * B-018/B-019: a squirrel that has not got closer to home than ever before for cagedAfter is stuck
 * in a cage the player built (walls, a pen it paces back and forth in, a Trampoline it keeps
 * bouncing on): it counts as caught, so the wave and the round can end. Pacing does not count as
 * progress, only a new closest point does.
 */
function caged(w: World, s: Squirrel): boolean {
  const d = homeDist(w, s);
  if (d < s.best) { s.best = d; s.bestStep = w.step; return false; }
  return w.step - s.bestStep >= RULES.cagedAfter;
}

/** A Saw on a rail runs back and forth over its cells (B-017). */
function moveTraps(w: World): void {
  for (const t of w.traps) {
    const rail = TRAPS[t.kind].rail;
    if (!rail) continue;
    const span = rail * C, d = ((w.step - t.placed) * RULES.sawSpeed * SIM_DT) % (2 * span);
    const nx = t.cx * C + C / 2 + (d <= span ? d : 2 * span - d);
    t.dir = nx >= t.x ? 1 : -1;
    t.x = nx;
  }
}

function moveStones(w: World): void {
  const r = RULES.stoneRadius;
  for (const st of w.stones) {
    if (st.resting > 0) { st.resting++; continue; }
    st.vy += RULES.gravity * SIM_DT;
    st.y += st.vy * SIM_DT;
    for (const s of w.squirrels) {
      if (s.state === 'dead' || s.state === 'safe' || s.z !== st.z) continue;
      if (Math.abs(s.x - st.x) < r + RULES.halfWidth && st.y + r > s.y - RULES.height && st.y - r < s.y) kill(w, s, Cause.Stone);
    }
    if (solidAt(w, st.x, st.y + r, st.z)) {
      st.y = Math.floor((st.y + r) / C) * C - r; st.vy = 0; st.resting = 1;
      // B-017: a Rock that lands on or next to a Wasp nest lets the swarm out.
      for (const t of w.traps) if (TRAPS[t.kind].effect === 'nest' && t.cz === st.z && Math.abs(t.cx * C + C / 2 - st.x) < C * 1.5 && Math.abs((t.cy + 1) * C - (st.y + r)) < C * 1.5) releaseSwarm(w, t);
    }
    else if (st.y > w.rows * C + 200) st.resting = RULES.stoneLife;
  }
  w.stones = w.stones.filter((st) => st.resting < RULES.stoneLife);
}

export function stepWorld(world: World, inputs: number[]): void {
  const w = world;
  for (const input of inputs) applyCommand(w, input);
  // The preparation time runs once both branches are picked (B-017).
  if (w.phase === 'prep' && w.prepAt >= 0 && w.step - w.prepAt >= RULES.prepSteps) w.phase = 'run';
  if (w.phase !== 'prep') {
    spawnSquirrels(w);
    for (const t of w.traps) if (t.reload > 0) t.reload--;
    moveTraps(w);
    animalsAct(w);
    for (const s of w.squirrels) {
      if (s.state === 'dead' || s.state === 'safe') continue;
      s.sneak = sneaking(w, s);
      moveSquirrel(w, s);
      if (caged(w, s)) { kill(w, s, Cause.Caught); continue; }
      const key = s.z * w.cols + Math.max(0, Math.min(w.cols - 1, Math.floor(s.x / C)));
      if (s.trail[s.trail.length - 1] !== key && !s.trail.includes(key)) s.trail.push(key);
      trapsAct(w, s);
      columnTraps(w, s);
      bowl(w, s);
      const cx = Math.floor(s.x / C), cy = Math.floor((s.y - 1) / C);
      if ((s.state === 'walk' || s.state === 'climb') && w.goals.some((g) => g.cx === cx && g.cy === cy && g.cz === s.z)) {
        s.state = 'safe';
        w.escaped++;
        for (let k = 0; k < w.memory.length; k++) w.memory[k] = Math.max(w.memory[k], s.knows[k]); // the whole flock now knows
        for (const key of s.seen) w.danger[key]++; // ...and where it is dangerous
        for (const id of s.saw) if (!w.reported.includes(id)) w.reported.push(id);
        for (const key of s.trail) w.known[key] = 1; // ...and the way it came (B-016) // ...and who died, so it can make gear
      }
    }
    moveStones(w);
    w.runStep++;
    if (w.phase === 'run' && w.spawned >= roundTotal(w) && w.squirrels.every((s) => s.state === 'dead' || s.state === 'safe')) w.phase = 'done';
  }
  w.step++;
}

/**
 * The round's score: the talent points earned (B-017). Clever kills count most, combos count
 * extra, and the same trap killing clueless squirrels pays less each time. Letting none escape is
 * no longer a bonus by itself: letting some learn and then outsmarting them pays more.
 */
export function score(w: World): number {
  return w.points;
}
