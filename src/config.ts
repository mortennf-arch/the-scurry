// Names that belong to this game. Rename here when the game gets its name.

/** Prefix for every localStorage key, so saves from different games on the same address never mix. */
export const STORAGE = 'thescurry';

/** Reference size for the HUD and aspect ratio; the 3D view fills the window. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Fixed simulation step: the game logic always advances in steps of exactly this length. */
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
