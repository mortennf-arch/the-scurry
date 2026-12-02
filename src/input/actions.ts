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
}

export const emptyActions = (): ActionState => ({
  moveX: 0, moveY: 0, a: false, b: false, pause: false, debug: false, navX: 0, navY: 0, accept: false, back: false,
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
  }
  return out;
}
