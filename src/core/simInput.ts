// What one player tells the simulation in one step, packed into one integer. The simulation only
// ever sees this packed form, never mouse pixels: the view turns the pointer into a level cell,
// and that cell is what goes in. Same cells in, same game out, on every screen size.
// Bits: command 3, cell x 7, cell y 6, layer 2, then 4 more command bits (B-017), so old tapes
// (commands 0-7) pack the same.

export const Cmd = {
  None: 0,
  PlaceSpikes: 1,
  PlaceSnap: 2,
  PlaceSeesaw: 3,
  DropStone: 4,
  Release: 5, // end the preparation early and let the scurry go
  Dig: 6,     // turn a dirt cell into air (B-010)
  PlaceFan: 7, // B-012
  // B-017: 8-15 place the new traps (TrapDef.cmd), then:
  Build: 16,   // Wall: turn an air cell into dirt
  Pick: 17,    // at the start: cx = branch, cy = 0 primary / 1 secondary, cz = first-tier node (0 or 1)
  Buy: 18,     // between waves: cx = branch, cy = tier, cz = node (0 or 1)
  Whistle: 19, // the animals go for the squirrel nearest this cell
} as const;
export type Cmd = (typeof Cmd)[keyof typeof Cmd];

export interface SimInput { cmd: number; cx: number; cy: number; cz: number }

export const NO_INPUT = 0;

export function pack(s: SimInput): number {
  return (s.cmd & 7) | ((s.cx & 127) << 3) | ((s.cy & 63) << 10) | ((s.cz & 3) << 16) | (((s.cmd >> 3) & 15) << 18);
}

export function unpack(n: number): SimInput {
  return { cmd: (n & 7) | (((n >> 18) & 15) << 3), cx: (n >> 3) & 127, cy: (n >> 10) & 63, cz: (n >> 16) & 3 };
}
