import { Cell, KNOW_FALL, RULES, cellAt, cellSolid, standable, type Squirrel, type World } from './world';
import { GEAR } from '../data/gear';

// The route map (B-011): the level boiled down to the places where the scurry has a choice, and
// the stretches between them. Squirrels still walk by the rules in world.ts; the map only decides
// what they do at a crossing (stay, or change layer), and it is what the player sees as route lines.
//
// Nodes are crossing cells a squirrel can stand in (the only places it chooses), plus the spawn.
// From each node, a walker is traced to the right, cell by cell, the way a squirrel would go:
// climb a wall, step on, drop down. The trace ends at the next crossing or a goal. That gives a
// stretch with a time cost and the cells it runs through. Changing layer at a crossing is a move
// of its own. The map depends only on the cells, so it is rebuilt when terrainRev changes (digging)
// and never stored in the world: same cells, same map, in every browser.
//
// Choosing: the price of a way home is its time plus the danger the flock remembers on it
// (World.danger, cells where a death was seen by a squirrel that later escaped), plus a seeded
// bit of will per squirrel, so the scurry splits instead of marching as one.

export interface Stretch {
  z: number;
  /** Start column (a crossing, or the spawn) and end column (a crossing or a goal). */
  from: number; to: number;
  /** End is a goal (no further choice). */
  home: boolean;
  /** Time to walk it, in steps, for a squirrel that does not know falls / one that does. */
  cost: [number, number];
  /** Has a drop that kills a squirrel that does not know falls. */
  deadly: boolean;
  /** The path for drawing: points in sim units (x, y = feet), and the column each leg ends in. */
  points: [number, number][];
  cols: number[];
}

export interface CrossMove { c: number; z0: number; z1: number; y0: number; y1: number }

export interface RouteMap {
  stretches: Stretch[];
  crosses: CrossMove[];
  /** Stretch starting at (layer, column), by key z * cols + c. */
  byStart: Map<number, Stretch>;
}

// world.ts imports this file and this file imports world.ts, so RULES is read inside functions,
// never at load time.
const DROP = 8; // steps per cell dropped (fast)

const cache = new WeakMap<World, { rev: number; map: RouteMap }>();

export function routeMap(w: World): RouteMap {
  const hit = cache.get(w);
  if (hit && hit.rev === w.terrainRev) return hit.map;
  const map = buildMap(w);
  cache.set(w, { rev: w.terrainRev, map });
  return map;
}

/** A crossing cell a squirrel can stand in: the places where it chooses. */
function isNode(w: World, cx: number, cy: number, z: number): boolean {
  return cellAt(w, cx, cy, z) === Cell.Crossing && standable(w, cx, cy, z);
}

function buildMap(w: World): RouteMap {
  const C = RULES.cell;
  const stretches: Stretch[] = [];
  const crosses: CrossMove[] = [];
  const byStart = new Map<number, Stretch>();
  const add = (z: number, c: number, cy: number) => {
    const s = trace(w, z, c, cy);
    if (s) { stretches.push(s); byStart.set(z * w.cols + c, s); }
  };
  add(w.spawn.z, Math.floor(w.spawn.x / C), dropRow(w, Math.floor(w.spawn.x / C), Math.floor(w.spawn.y / C) - 1, w.spawn.z));
  for (let z = 0; z < w.layers; z++) for (let c = 0; c < w.cols; c++) for (let r = 0; r < w.rows; r++) {
    if (!isNode(w, c, r, z)) continue;
    add(z, c, r);
    // Moves to the next layer back, drawn once per pair (squirrels take them both ways).
    if (z + 1 < w.layers) for (let r2 = r - 3; r2 <= r + 3; r2++) if (isNode(w, c, r2, z + 1)) {
      crosses.push({ c, z0: z, z1: z + 1, y0: (r + 1) * C, y1: (r2 + 1) * C });
      break;
    }
  }
  return { stretches, crosses, byStart };
}

/** Row a squirrel ends up standing in when it drops from row cy in column cx. */
function dropRow(w: World, cx: number, cy: number, z: number): number {
  let r = cy;
  while (r < w.rows - 1 && !cellSolid(w, cx, r + 1, z)) r++;
  return r;
}

/**
 * Walks an ideal squirrel to the right from (column c, standing in row cy, layer z), the way the
 * rules in world.ts move one, until it reaches a crossing or a goal. Returns null for a dead end
 * (a wall it cannot get over, or the bottom of the level).
 */
function trace(w: World, z: number, c: number, cy: number): Stretch | null {
  const C = RULES.cell;
  const WALK = Math.round((C / RULES.walkSpeed) * 60);       // steps per cell walked
  const CLIMB = Math.round((C / RULES.climbSpeed) * 60);     // per cell climbed
  const DESCEND = Math.round((C / RULES.descendSpeed) * 60); // per cell climbed down
  let x = c, r = cy, cost0 = 0, cost1 = 0, deadly = false;
  const points: [number, number][] = [[x * C + C / 2, (r + 1) * C]];
  const cols: number[] = [];
  const leg = (px: number, py: number, col: number) => { points.push([px, py]); cols.push(col); };
  for (let guard = 0; guard < w.cols * 2; guard++) {
    const n = x + 1;
    if (n >= w.cols) return null;
    const edge = n * C;
    // Climb the wall in front, if there is one.
    let climbed = 0;
    while (cellSolid(w, n, r, z)) {
      if (cellSolid(w, x, r - 1, z)) return null; // head against the ceiling: it turns back
      r--; climbed++;
    }
    if (climbed) { leg(edge - 2, (r + 1 + climbed) * C, x); leg(edge - 2, (r + 1) * C, x); }
    cost0 += climbed * CLIMB; cost1 += climbed * CLIMB;
    // Step on, and drop to the ground in the next column.
    const r1 = dropRow(w, n, r, z);
    if (r1 >= w.rows - 1 && !cellSolid(w, n, r1 + 1, z)) return null;
    const drop = r1 - r;
    if (drop > 0) {
      leg(edge + 2, (r + 1) * C, n);
      leg(edge + 2, (r1 + 1) * C, n);
      if (drop * C > RULES.deadlyFall) { deadly = true; cost1 += drop * DESCEND; } else cost1 += drop * DROP;
      cost0 += drop * DROP;
    }
    r = r1; x = n;
    cost0 += WALK; cost1 += WALK;
    leg(x * C + C / 2, (r + 1) * C, x);
    const home = w.goals.some((g) => g.cx === x && g.cy === r && g.cz === z);
    if (home || isNode(w, x, r, z)) return { z, from: c, to: x, home, cost: [cost0, cost1], deadly, points, cols };
  }
  return null;
}

/** Does the flock know this stretch (every column of it walked by a squirrel that got home, B-016)? */
export function knownStretch(w: World, s: Stretch): boolean {
  for (let c = s.from + 1; c <= s.to; c++) if (!w.known[s.z * w.cols + c]) return false;
  return true;
}

/**
 * What the flock thinks a stretch takes, in steps: its real time if the flock knows it, else a
 * guess from its length alone (B-016). Unknown ways all look alike, so the first wave spreads out
 * on its own will, and later waves follow the ways escapees found.
 */
function timeOf(w: World, s: Stretch, g: 0 | 1): number {
  return knownStretch(w, s) ? s.cost[g] : (s.to - s.from) * RULES.unknownCost;
}

/** Remembered danger on a stretch, in steps: every death the flock remembers in its columns. */
function danger(w: World, s: Stretch, seen: number[]): number {
  let n = 0;
  for (let c = s.from + 1; c <= s.to; c++) {
    const key = s.z * w.cols + c;
    n += w.danger[key] ?? 0;
    if (seen.includes(key)) n++;
  }
  return n * RULES.dangerCost;
}

/**
 * Price of getting home from the crossing at (layer z, column c) by walking on in that layer
 * (no change here), for a squirrel of group g (0: does not know falls, 1: does). Further crossings
 * on the way are taken at their best. `seen` adds the squirrel's own memory to the flock's.
 */
function priceOn(w: World, map: RouteMap, z: number, c: number, g: 0 | 1, seen: number[], depth = 0): number {
  const s = map.byStart.get(z * w.cols + c);
  if (!s || depth > w.cols) return Infinity;
  const here = timeOf(w, s, g) + danger(w, s, seen);
  if (s.home) return here;
  return here + priceAt(w, map, s.z, s.to, g, seen, depth + 1);
}

/** Best price home from a crossing: stay in the layer, or change to a neighbouring one. */
function priceAt(w: World, map: RouteMap, z: number, c: number, g: 0 | 1, seen: number[], depth: number): number {
  let best = priceOn(w, map, z, c, g, seen, depth);
  for (const m of map.crosses) {
    if (m.c !== c) continue;
    const to = m.z0 === z ? m.z1 : m.z1 === z ? m.z0 : -1;
    if (to >= 0) best = Math.min(best, RULES.crossSteps + priceOn(w, map, to, c, g, seen, depth));
  }
  return best;
}

/**
 * The layer a squirrel picks at the crossing in column c: its own (`options[0]`) or a neighbour.
 * Each option's price is the cheapest way home from there, plus a seeded bit of will.
 */
export function chooseLayer(w: World, s: Squirrel, c: number, options: number[], rnd: () => number): number {
  const map = routeMap(w);
  // Group 1 gets down deadly drops: it climbs down, digs down, or glides (B-012).
  const g: 0 | 1 = s.knows[KNOW_FALL] > 0 || s.digger || (s.gear >= 0 && GEAR[s.gear].glide > 0) ? 1 : 0;
  let best = options[0], bestPrice = Infinity;
  for (const z of options) {
    const price = (z === s.z ? 0 : RULES.crossSteps) + priceOn(w, map, z, c, g, s.seen) + rnd() * RULES.willSpread;
    if (price < bestPrice) { bestPrice = price; best = z; }
  }
  return best;
}
