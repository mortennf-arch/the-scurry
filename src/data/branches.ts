// The player's talent tree as data (B-017). Each branch is a department of the Municipal Office of
// Small Nuisances. At the start of a run the player picks a primary branch (all its tiers) and a
// secondary one (its first two tiers), and the first-tier node of each. Every tier is a fork: two
// nodes, take one and the other is gone for the run. Nodes are rules, not percentages: a node
// either gives a trap or tool, or switches on a rule the simulation checks by its id.
// Talent points come from clever kills (src/core/world.ts, killPoints) and buy the next tier
// between waves. Only tiers 1–2 exist so far; the full map of all eight branches and five tiers is
// the working doc linked from docs/GDD.md.

export interface NodeDef {
  /** Rule id the simulation checks (hasNode), or the id of the trap it gives. */
  id: string;
  name: [string, string];
  /** One line for the player: what it does. */
  text: [string, string];
  /** The trap (id in src/data/traps.ts) or tool this node gives. */
  gives?: string;
}

export interface BranchDef {
  id: string;
  name: [string, string];
  /** The department, for the flavour. */
  dept: string;
  /** What the branch is for, one line. */
  role: [string, string];
  /** Traps (ids in src/data/traps.ts) or tools ('dig') that come with the branch. */
  base: string[];
  /** Can it be the primary branch (it can kill on its own)? */
  primary: boolean;
  /** tiers[t] = [A, B]; tier 0 is picked for free at the start. */
  tiers: [NodeDef, NodeDef][];
}

/** Talent points a tier costs (tier 0 is free, picked at the start). */
export const TIER_COST = [0, 300, 600, 900, 1200];
/** How many tiers a secondary branch has. */
export const SECONDARY_TIERS = 2;

export const BRANCHES: BranchDef[] = [
  {
    id: 'mechanical', name: ['Mekanisk', 'Mechanical'], dept: 'Department of Engineering',
    role: ['Dreper pålitelig på ett punkt', 'Kills reliably, on one spot'],
    base: ['spikes', 'snap'], primary: true,
    tiers: [
      [
        { id: 'saw', gives: 'saw', name: ['Sag på skinne', 'Saw on a rail'], text: ['Går fram og tilbake over 4 ruter', 'Runs back and forth over 4 cells'] },
        { id: 'log', gives: 'log', name: ['Fallende kubbe', 'Falling Log'], text: ['Knuser alle i tre ruter når noen tråkker på den', 'Crushes everyone in three cells when stepped on'] },
      ],
      [
        { id: 'popUp', name: ['Sprett-pigger', 'Pop-up spikes'], text: ['Spike pit tar også den som hopper over (hvert 3. s)', 'Spike pit also gets the ones hopping over it (every 3 s)'] },
        { id: 'greasy', name: ['Fettet slagfelle', 'Greasy Snap'], text: ['Snap trap smører olje rundt seg: der glir de, og kan verken hoppe eller stoppe', 'Snap trap leaves oil around it: there they slide, and can neither hop nor stop'] },
      ],
    ],
  },
  {
    id: 'kinetic', name: ['Kinetisk', 'Kinetic'], dept: 'Applied Momentum',
    role: ['Flytter ekorn inn i andre feller', 'Moves squirrels into other traps'],
    base: ['seesaw', 'fan'], primary: true,
    tiers: [
      [
        { id: 'trampoline', gives: 'trampoline', name: ['Trampoline', 'Trampoline'], text: ['Spretter dem høyt, de lander 3 ruter fram', 'Bounces them high; they land 3 cells ahead'] },
        { id: 'bowling', gives: 'bowling', name: ['Bowlingkule', 'Bowling Ball'], text: ['Ruller inn i skjermen gjennom alle tre lagene i én kolonne', 'Rolls into the screen through all three layers of one column'] },
      ],
      [
        { id: 'strongFan', name: ['Sterk vifte', 'Strong Fan'], text: ['Fan blåser alle to lag', 'Fan blows everyone two layers'] },
        { id: 'aimSeesaw', name: ['Siktet vippe', 'Aimed Seesaw'], text: ['Seesaw kaster dem mot nærmeste felle foran (innen 6 ruter)', 'Seesaw throws them at the nearest trap ahead (within 6 cells)'] },
      ],
    ],
  },
  {
    id: 'roadworks', name: ['Veiarbeid', 'Roadworks'], dept: 'Roadworks and Unnecessary Holes',
    role: ['Endrer brettet for godt', 'Changes the level for good'],
    base: ['dig'], primary: true,
    tiers: [
      [
        { id: 'wall', gives: 'wall', name: ['Mur', 'Wall'], text: ['Bygg en rute med jord (bruker graving)', 'Build a cell of dirt (uses a dig)'] },
        { id: 'ramp', gives: 'ramp', name: ['Rampe', 'Ramp'], text: ['Sender dem lavt og fort framover', 'Sends them forward, low and fast'] },
      ],
      [
        { id: 'deepDig', name: ['Dyp graving', 'Deep Dig'], text: ['Graver to ruter ned per klikk', 'Digs two cells down per click'] },
        { id: 'digThrough', name: ['Grav gjennom', 'Dig Through'], text: ['Hull du graver, slipper dem ut i laget foran', 'Holes you dig drop them into the layer in front'] },
      ],
    ],
  },
  {
    id: 'wildlife', name: ['Dyrestell', 'Wildlife'], dept: 'Wildlife Management',
    role: ['Ting med egen vilje', 'Things with a will of their own'],
    base: [], primary: true,
    tiers: [
      [
        { id: 'owl', gives: 'owl', name: ['Ugle', 'Owl'], text: ['Tar ett ekorn i nærheten hvert 6. s; velger selv hvem', 'Takes one squirrel nearby every 6 s; picks whom itself'] },
        { id: 'wasps', gives: 'wasps', name: ['Vepsebol', 'Wasp nest'], text: ['Treff det med Rock eller tråkk på det: svermen jager dem i 8 s', 'Hit it with a Rock or step on it: the swarm chases them for 8 s'] },
      ],
      [
        { id: 'cat', gives: 'cat', name: ['Katt', 'Cat'], text: ['Vandrer langs bakken og tar dem den møter; sover etter hvert drap', 'Prowls the ground and takes the ones it meets; naps after each kill'] },
        { id: 'whistle', gives: 'whistle', name: ['Fløyte', 'Whistle'], text: ['Klikk: dyrene dine går etter ekornet nærmest der i 5 s', 'Click: your animals go for the squirrel nearest there for 5 s'] },
      ],
    ],
  },
];

/** Node number for the world: branch * 10 + tier * 2 + choice. */
export function nodeNum(branch: number, tier: number, choice: number): number {
  return branch * 10 + tier * 2 + choice;
}

export function nodeOf(num: number): NodeDef | undefined {
  const b = BRANCHES[Math.floor(num / 10)];
  const r = num % 10;
  return b?.tiers[Math.floor(r / 2)]?.[r % 2];
}
