import { mergeActions, type ActionState, type InputDevice } from './actions';
import { GamepadDevice } from './gamepad';
import { KeyboardDevice, LAYOUT_A, LAYOUT_B } from './keyboard';
import { MouseDevice } from './mouse';

/**
 * Up to two local players. Player 1: keyboard A + gamepad 1 + mouse. Player 2: keyboard B + gamepad 2.
 * With only one player, keyboard B and gamepad 2 also drive player 1, so any device works alone.
 * Browsers only report a gamepad after one of its buttons has been pressed.
 */
export class InputManager {
  private readonly kbA = new KeyboardDevice(LAYOUT_A);
  private readonly kbB = new KeyboardDevice(LAYOUT_B);
  private readonly pads = [new GamepadDevice(0), new GamepadDevice(1)];
  private readonly mouse: MouseDevice;

  /** `area` is the element the mouse is read over (the game canvas). The mouse belongs to player 1. */
  constructor(area: HTMLElement, public players: 1 | 2 = 1) {
    this.mouse = new MouseDevice(area);
  }

  devicesFor(player: 0 | 1): InputDevice[] {
    if (this.players === 1) return [this.kbA, this.kbB, ...this.pads, this.mouse];
    return player === 0 ? [this.kbA, this.pads[0], this.mouse] : [this.kbB, this.pads[1]];
  }

  /** One poll per frame: one ActionState per player. Edge flags are consumed by the poll. */
  poll(): ActionState[] {
    const out: ActionState[] = [];
    for (let p = 0; p < this.players; p++) out.push(mergeActions(this.devicesFor(p as 0 | 1).map((d) => d.poll())));
    return out;
  }

  static padCount(): number {
    return [...(navigator.getGamepads?.() ?? [])].filter(Boolean).length;
  }
}
