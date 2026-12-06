// Game code only ever sees these abstract actions, never keys or buttons. That is what lets a
// keyboard and a gamepad (and later key rebinding, bots and replays) all drive the same game.
// Rename and add actions to fit the game; keep the split between held and edge-triggered ones.

export interface ActionState {
  moveX: number;     // -1 (left) .. 1 (right); analog sticks give values in between
  moveY: number;     // -1 (up) .. 1 (down)
  a: boolean;        // main button, held (fire, jump ...)
  b: boolean;        // second button, held
  pause: boolean;    // edge-triggered: true for one poll
  debug: boolean;    // edge-triggered: opens the F2 tuning panel
  // Menus follow the direction pressed, independent of the game controls.
  navX: number;
  navY: number;
  accept: boolean;   // edge-triggered
  back: boolean;     // edge-triggered
  // Pointer (mouse). The view turns it into a level cell; the simulation never sees pixels.
  pointerX: number;  // -1 (left) .. 1 (right) of the game area, NaN when there is no pointer
  pointerY: number;  // -1 (bottom) .. 1 (top)
  use: boolean;      // edge-triggered: use the selected tool at the pointer
  stone: boolean;    // edge-triggered: drop a stone at the pointer, whatever tool is selected
  tool: number;      // edge-triggered: 1..9 picks a tool, 0 = no pick
  toolCycle: number; // edge-triggered: -1 / 1 steps through the tools
  layerStep: number; // edge-triggered: -1 (towards the front) / 1 (towards the back) steps the aimed layer
  orbitX: number;    // camera turn since the last poll (pixels of drag), presentation only
  orbitY: number;
  orbitReset: boolean; // edge-triggered: camera back to its default angle
  routes: boolean;   // edge-triggered: show/hide the route lines (B-011)
  fast: boolean;     // edge-triggered: fast forward on/off (B-016), presentation only
  restart: boolean;  // edge-triggered
}

export const emptyActions = (): ActionState => ({
  moveX: 0, moveY: 0, a: false, b: false, pause: false, debug: false, navX: 0, navY: 0, accept: false, back: false,
  pointerX: NaN, pointerY: NaN, use: false, stone: false, tool: 0, toolCycle: 0, layerStep: 0, orbitX: 0, orbitY: 0, orbitReset: false, routes: false, fast: false, restart: false,
});

/** A source of actions: one keyboard layout or one gamepad. */
export interface InputDevice {
  readonly id: string;
  readonly label: string;
  poll(): ActionState;
}

/** Several devices for the same player: the strongest direction wins, buttons are OR-ed. */
export function mergeActions(states: ActionState[]): ActionState {
  const out = emptyActions();
  const big = (x: number, y: number) => (Math.abs(y) > Math.abs(x) ? y : x);
  for (const s of states) {
    out.moveX = big(out.moveX, s.moveX);
    out.moveY = big(out.moveY, s.moveY);
    out.navX = big(out.navX, s.navX);
    out.navY = big(out.navY, s.navY);
    out.a ||= s.a; out.b ||= s.b; out.pause ||= s.pause; out.debug ||= s.debug;
    out.accept ||= s.accept; out.back ||= s.back;
    if (!Number.isNaN(s.pointerX)) { out.pointerX = s.pointerX; out.pointerY = s.pointerY; }
    out.use ||= s.use; out.stone ||= s.stone; out.restart ||= s.restart;
    out.tool ||= s.tool; out.toolCycle ||= s.toolCycle; out.layerStep ||= s.layerStep;
    out.orbitX += s.orbitX; out.orbitY += s.orbitY; out.orbitReset ||= s.orbitReset; out.routes ||= s.routes; out.fast ||= s.fast;
  }
  return out;
}
