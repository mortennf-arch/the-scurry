// What a level cell can be made of (B-010). A cell's value in World.cells is its index in this
// list, and the level files use `char`. A new material is a new line here; the simulation reads
// only these flags, never a material's name. Colours belong to the view (src/view).

export interface Material {
  id: string;
  /** The character for it in the level files (src/data/level*.ts). */
  char: string;
  /** Squirrels stand on it and cannot walk through it. */
  solid: boolean;
  /** The player's Dig tool and Diggers can turn it into air. */
  diggable: boolean;
}

export const MATERIALS: Material[] = [
  { id: 'air', char: '.', solid: false, diggable: false },
  { id: 'dirt', char: '#', solid: true, diggable: true },
  // Air a squirrel may change layer from (B-005); keeps value 2 from before materials existed.
  { id: 'crossing', char: '+', solid: false, diggable: false },
  { id: 'bedrock', char: 'X', solid: true, diggable: false },
];
