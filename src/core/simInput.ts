// What one player tells the simulation in one step, packed into one integer. The simulation only
// ever sees this packed form, never mouse pixels: the view turns the pointer into a level cell,
// and that cell is what goes in. Same cells in, same game out, on every screen size.
// Bits: command 3, cell x 7, cell y 6.

export const Cmd = {
  None: 0,
  PlaceSpikes: 1,
  PlaceSnap: 2,
  PlaceSeesaw: 3,
  DropStone: 4,
  Release: 5, // end the preparation early and let the scurry go
} as const;
export type Cmd = (typeof Cmd)[keyof typeof Cmd];

export interface SimInput { cmd: Cmd; cx: number; cy: number }

export const NO_INPUT = 0;

export function pack(s: SimInput): number {
  return (s.cmd & 7) | ((s.cx & 127) << 3) | ((s.cy & 63) << 10);
}

export function unpack(n: number): SimInput {
  return { cmd: (n & 7) as Cmd, cx: (n >> 3) & 127, cy: (n >> 10) & 63 };
}
