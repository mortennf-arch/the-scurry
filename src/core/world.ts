import { LEVEL1 } from '../data/level1';
import { SIM_DT } from '../config';
import { nextRandom } from './rng';
import { Cmd, unpack } from './simInput';

// The game logic. It knows nothing about three.js, the screen or input devices: it takes the world
// and one packed input per player, and moves the world one fixed step on. Everything that matters
// to the game lives in the World object (plain data, no classes), so it can be hashed, copied for
// a rewind and replayed exactly. Drawing reads the world; it never changes it.
//
// Coordinates: sim units, x to the right, y DOWN, origin at the top left of the level. A squirrel's
// (x, y) is the middle of its feet. The level is a grid of CELL-sized cells.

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
  waveEvery: 15 * 60,    // steps from one wave's start to the next
  trapBudget: 6,
  snapReload: 2 * 60,
  stoneCooldown: 3 * 60,
  stoneRadius: 18,
  stoneLife: 90,         // steps a stone lies on the ground before it is cleared away
  flingUp: 560,          // seesaw launch speed, plus up to flingUpVar (on flat ground most survive)
  flingUpVar: 160,
  flingSide: 110,
  flingSideVar: 90,
  witnessRange: 220,     // a living squirrel this close to a trap death learns that trap kind
  hopSpeed: 360,         // upward speed of the hop over a known trap
  hopStretch: 60,        // extra upward speed per extra trap in the row being hopped
  maxLevel: 6,           // how deep a squirrel's knowledge of one trap kind can go
  comboWindow: 4 * 60,   // a death within this many steps of another trap's touch is a combo
} as const;

export const TrapKind = { Spikes: 0, Snap: 1, Seesaw: 2 } as const;
export type TrapKind = (typeof TrapKind)[keyof typeof TrapKind];

/** How a squirrel died. Trap kinds 0..2, then the rest. */
export const Cause = { Spikes: 0, Snap: 1, Seesaw: 2, Fall: 3, Stone: 4, Void: 5 } as const;
export type Cause = (typeof Cause)[keyof typeof Cause];

export type SquirrelState = 'walk' | 'climb' | 'air' | 'dead' | 'safe';

export interface Squirrel {
  id: number;
  wave: number;
  x: number; y: number; vx: number; vy: number;
  dir: 1 | -1;
  state: SquirrelState;
  /** Highest point (smallest y) since the squirrel last stood on ground; the fall is measured from here. */
  peakY: number;
  /**
   * What it knows, per trap kind (index = TrapKind): 0 = nothing, n = it hops a row of up to n
   * traps of that kind.
   */
  knows: number[];
  /** Step at which it last learned something (-1 = never); the view flashes on it. */
  learnStep: number;
  /** Ids of the traps it is hopping over right now; they cannot touch it until it lands. */
  hop: number[];
  /** The last trap that touched it without killing it, for combos. */
  touchKind: number; touchStep: number;
  cause: number; deadStep: number; combo: boolean;
}

export interface Trap { id: number; kind: TrapKind; cx: number; cy: number; reload: number; firedStep: number }
export interface Stone { id: number; x: number; y: number; vy: number; resting: number }

export type Phase = 'prep' | 'run' | 'done';

export interface World {
  step: number;
  rng: number;
  phase: Phase;
  /** Steps since the scurry was released. */
  runStep: number;
  cols: number; rows: number;
  solid: number[];            // 1 = solid, row-major
  spawn: { x: number; y: number };
  goal: { cx: number; cy: number };
  nextId: number;
  spawned: number;
  squirrels: Squirrel[];
  traps: Trap[];
  budget: number;
  stones: Stone[];
  stoneReady: number;         // step at which the next stone may drop
  /** The flock's memory: the deepest knowledge of each trap kind that has escaped (see Squirrel.knows). */
  memory: number[];
  kills: number; combos: number; escaped: number;
}

const C = RULES.cell;

export function createWorld(seed: number, _players: number): World {
  const rows = LEVEL1.length, cols = LEVEL1[0].length;
  const solid: number[] = [];
  let spawn = { x: C / 2, y: 0 }, goal = { cx: cols - 1, cy: 0 };
  LEVEL1.forEach((line, r) => [...line].forEach((ch, c) => {
    solid.push(ch === '#' ? 1 : 0);
    if (ch === 'S') spawn = { x: c * C + C / 2, y: (r + 1) * C };
    if (ch === 'G') goal = { cx: c, cy: r };
  }));
  return {
    step: 0, rng: seed | 0, phase: 'prep', runStep: 0, cols, rows, solid, spawn, goal,
    nextId: 1, spawned: 0, squirrels: [], traps: [], budget: RULES.trapBudget, stones: [], stoneReady: 0,
    memory: [0, 0, 0], kills: 0, combos: 0, escaped: 0,
  };
}

/** Solid at a point? Outside the sides counts as solid (walls); above and below the level is air. */
export function solidAt(w: World, x: number, y: number): boolean {
  const cx = Math.floor(x / C), cy = Math.floor(y / C);
  if (cx < 0 || cx >= w.cols) return true;
  if (cy < 0 || cy >= w.rows) return false;
  return w.solid[cy * w.cols + cx] === 1;
}

export function cellSolid(w: World, cx: number, cy: number): boolean {
  return solidAt(w, cx * C + C / 2, cy * C + C / 2);
}

/** Can a trap go in this cell? Empty, ground under it, not on the goal, no trap there, budget left. */
export function canPlace(w: World, cx: number, cy: number): boolean {
  if (w.phase === 'done' || w.budget <= 0) return false;
  if (cx < 0 || cx >= w.cols || cy < 0 || cy >= w.rows) return false;
  if (cellSolid(w, cx, cy) || !cellSolid(w, cx, cy + 1)) return false;
  if (cx === w.goal.cx && cy === w.goal.cy) return false;
  if (Math.abs(cx * C + C / 2 - w.spawn.x) < C) return false;
  return !w.traps.some((t) => t.cx === cx && t.cy === cy);
}

export function canDropStone(w: World): boolean {
  return w.phase === 'run' && w.step >= w.stoneReady;
}

/** The trap whose cell a squirrel's feet are in, if any. */
function trapUnder(w: World, s: Squirrel): Trap | undefined {
  const cx = Math.floor(s.x / C), cy = Math.floor((s.y - 1) / C);
  return w.traps.find((t) => t.cx === cx && t.cy === cy);
}

function kill(w: World, s: Squirrel, cause: Cause): void {
  s.state = 'dead';
  s.cause = cause;
  s.deadStep = w.step;
  s.vx = 0; s.vy = 0;
  s.combo = s.touchKind >= 0 && s.touchKind !== cause && w.step - s.touchStep <= RULES.comboWindow;
  w.kills++;
  if (s.combo) w.combos++;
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
 * Deaths by falls and rocks teach nothing; those are the player's safe tools.
 */
function witness(w: World, victim: Squirrel): void {
  if (victim.cause > Cause.Seesaw) return;
  const kind = victim.cause;
  const level = Math.min(RULES.maxLevel, victim.knows[kind] + 1);
  const r = RULES.witnessRange;
  for (const o of w.squirrels) {
    if (o.state === 'dead' || o.state === 'safe' || o.knows[kind] >= level) continue;
    const dx = o.x - victim.x, dy = o.y - victim.y;
    if (dx * dx + dy * dy <= r * r) { o.knows[kind] = level; o.learnStep = w.step; }
  }
}

function trapAt(w: World, cx: number, cy: number): Trap | undefined {
  return w.traps.find((t) => t.cx === cx && t.cy === cy);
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
  while (cy < w.rows - 1 && !cellSolid(w, next, cy + 1)) cy++;
  const first = trapAt(w, next, cy);
  if (!first || s.knows[first.kind] === 0) return false;
  const ids = [first.id];
  while (ids.length < s.knows[first.kind]) {
    const t = trapAt(w, next + s.dir * ids.length, cy);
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
  const { cmd, cx, cy } = unpack(packed);
  if (cmd === Cmd.Release && w.phase === 'prep') { w.phase = 'run'; return; }
  if (cmd >= Cmd.PlaceSpikes && cmd <= Cmd.PlaceSeesaw && canPlace(w, cx, cy)) {
    w.traps.push({ id: w.nextId++, kind: (cmd - 1) as TrapKind, cx, cy, reload: 0, firedStep: -1 });
    w.budget--;
  }
  if (cmd === Cmd.DropStone && canDropStone(w) && cx < w.cols) {
    w.stones.push({ id: w.nextId++, x: cx * C + C / 2, y: -RULES.stoneRadius, vy: 0, resting: 0 });
    w.stoneReady = w.step + RULES.stoneCooldown;
  }
}

function spawnSquirrels(w: World): void {
  const total = RULES.waves * RULES.perWave;
  if (w.spawned >= total) return;
  const wave = Math.floor(w.spawned / RULES.perWave);
  const inWave = w.spawned % RULES.perWave;
  if (w.runStep !== wave * RULES.waveEvery + inWave * RULES.spawnEvery) return;
  w.squirrels.push({
    id: w.nextId++, wave, x: w.spawn.x, y: w.spawn.y, vx: 0, vy: 0, dir: 1, state: 'air', peakY: w.spawn.y,
    knows: w.memory.slice(), learnStep: -1, hop: [], touchKind: -1, touchStep: 0, cause: -1, deadStep: -1, combo: false,
  });
  w.spawned++;
}

function land(w: World, s: Squirrel): void {
  s.y = Math.floor(s.y / C) * C;
  s.vx = 0; s.vy = 0;
  s.hop = [];
  if (s.y - s.peakY > RULES.deadlyFall) {
    // A deadly fall right after a seesaw throw is the seesaw's kill, not a combo.
    const thrown = s.touchKind === TrapKind.Seesaw && w.step - s.touchStep <= RULES.comboWindow;
    kill(w, s, thrown ? Cause.Seesaw : Cause.Fall);
    return;
  }
  s.state = 'walk';
  s.peakY = s.y;
}

function moveSquirrel(w: World, s: Squirrel): void {
  const hw = RULES.halfWidth;
  if (s.state === 'walk') {
    if (!solidAt(w, s.x, s.y + 1)) { s.state = 'air'; s.peakY = s.y; return; }
    if (tryHop(w, s)) return;
    const ahead = s.x + s.dir * (hw + 1);
    if (Math.floor(ahead / C) < 0 || Math.floor(ahead / C) >= w.cols) { s.dir = s.dir === 1 ? -1 : 1; return; }
    if (solidAt(w, ahead, s.y - 1)) { s.state = 'climb'; return; }
    s.x += s.dir * RULES.walkSpeed * SIM_DT;
  } else if (s.state === 'climb') {
    if (solidAt(w, s.x, s.y - RULES.height - 1)) { s.dir = s.dir === 1 ? -1 : 1; s.state = 'air'; s.peakY = s.y; return; }
    s.y -= RULES.climbSpeed * SIM_DT;
    if (!solidAt(w, s.x + s.dir * (hw + 1), s.y - 1)) {
      // Over the top: step onto the ledge.
      s.y = Math.round(s.y / C) * C;
      s.x += s.dir * (hw + 2);
      s.state = 'walk';
      s.peakY = s.y;
    }
  } else if (s.state === 'air') {
    s.vy += RULES.gravity * SIM_DT;
    const nx = s.x + s.vx * SIM_DT;
    if (solidAt(w, nx + Math.sign(s.vx) * hw, s.y - 1)) s.vx = 0; else s.x = nx;
    if (s.vy < 0 && solidAt(w, s.x, s.y - RULES.height + s.vy * SIM_DT)) s.vy = 0; // bump the head
    s.y += s.vy * SIM_DT;
    s.peakY = Math.min(s.peakY, s.y);
    if (s.vy > 0 && solidAt(w, s.x, s.y)) land(w, s);
    else if (s.y > w.rows * C + 200) kill(w, s, Cause.Void);
  }
}

function trapsAct(w: World, s: Squirrel): void {
  if (s.state === 'dead' || s.state === 'safe' || s.state === 'climb') return;
  const t = trapUnder(w, s);
  if (!t || s.hop.includes(t.id)) return;
  if (t.kind === TrapKind.Spikes) {
    kill(w, s, Cause.Spikes);
    t.firedStep = w.step;
  } else if (t.kind === TrapKind.Snap && t.reload === 0 && s.state === 'walk') {
    // The jaws shut on everything in the cell.
    for (const o of w.squirrels) if ((o.state === 'walk' || o.state === 'air') && !o.hop.includes(t.id) && trapUnder(w, o) === t) kill(w, o, Cause.Snap);
    t.reload = RULES.snapReload;
    t.firedStep = w.step;
  } else if (t.kind === TrapKind.Seesaw && s.state === 'walk') {
    s.state = 'air';
    s.vy = -(RULES.flingUp + nextRandom(w) * RULES.flingUpVar);
    s.vx = s.dir * (RULES.flingSide + nextRandom(w) * RULES.flingSideVar);
    s.peakY = s.y;
    s.touchKind = TrapKind.Seesaw;
    s.touchStep = w.step;
    t.firedStep = w.step;
  }
}

function moveStones(w: World): void {
  const r = RULES.stoneRadius;
  for (const st of w.stones) {
    if (st.resting > 0) { st.resting++; continue; }
    st.vy += RULES.gravity * SIM_DT;
    st.y += st.vy * SIM_DT;
    for (const s of w.squirrels) {
      if (s.state === 'dead' || s.state === 'safe') continue;
      if (Math.abs(s.x - st.x) < r + RULES.halfWidth && st.y + r > s.y - RULES.height && st.y - r < s.y) kill(w, s, Cause.Stone);
    }
    if (solidAt(w, st.x, st.y + r)) { st.y = Math.floor((st.y + r) / C) * C - r; st.vy = 0; st.resting = 1; }
    else if (st.y > w.rows * C + 200) st.resting = RULES.stoneLife;
  }
  w.stones = w.stones.filter((st) => st.resting < RULES.stoneLife);
}

export function stepWorld(world: World, inputs: number[]): void {
  const w = world;
  for (const input of inputs) applyCommand(w, input);
  if (w.phase === 'prep' && w.step >= RULES.prepSteps) w.phase = 'run';
  if (w.phase !== 'prep') {
    spawnSquirrels(w);
    for (const t of w.traps) if (t.reload > 0) t.reload--;
    for (const s of w.squirrels) {
      if (s.state === 'dead' || s.state === 'safe') continue;
      moveSquirrel(w, s);
      trapsAct(w, s);
      if ((s.state === 'walk' || s.state === 'climb') && Math.floor(s.x / C) === w.goal.cx && Math.floor((s.y - 1) / C) === w.goal.cy) {
        s.state = 'safe';
        w.escaped++;
        for (let k = 0; k < w.memory.length; k++) w.memory[k] = Math.max(w.memory[k], s.knows[k]); // the whole flock now knows
      }
    }
    moveStones(w);
    w.runStep++;
    const total = RULES.waves * RULES.perWave;
    if (w.phase === 'run' && w.spawned >= total && w.squirrels.every((s) => s.state === 'dead' || s.state === 'safe')) w.phase = 'done';
  }
  w.step++;
}

/** The round's score: every kill counts, combos count extra, and letting none escape is a big bonus. */
export function score(w: World): number {
  return w.kills * 100 + w.combos * 150 + (w.phase === 'done' && w.escaped === 0 ? 1000 : 0);
}
