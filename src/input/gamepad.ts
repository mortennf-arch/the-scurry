import { L } from '../i18n';
import { emptyActions, type ActionState, type InputDevice } from './actions';

// Standard Gamepad API mapping (Xbox layout as reference).
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const STICK_DEADZONE = 0.25;

/** A stick axis with the deadzone cut out and the rest rescaled to 0..1, so small drift is ignored. */
function axis(v: number | undefined): number {
  const x = v ?? 0;
  return Math.abs(x) < STICK_DEADZONE ? 0 : Math.sign(x) * (Math.abs(x) - STICK_DEADZONE) / (1 - STICK_DEADZONE);
}

export class GamepadDevice implements InputDevice {
  readonly id: string;
  readonly label: string;
  private prev = new Set<number>();

  constructor(readonly index: number) {
    this.id = `pad${index}`;
    this.label = L(`Kontroller ${index + 1}`, `Gamepad ${index + 1}`);
  }

  poll(): ActionState {
    const a = emptyActions();
    const pad = navigator.getGamepads?.()[this.index];
    if (!pad) return a;
    const isDown = (i: number) => { const b = pad.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
    const now = new Set<number>();
    pad.buttons.forEach((_, i) => isDown(i) && now.add(i));
    const edge = (i: number) => now.has(i) && !this.prev.has(i);

    // D-pad wins over the stick when both are used.
    const dx = (isDown(BTN.RIGHT) ? 1 : 0) - (isDown(BTN.LEFT) ? 1 : 0);
    const dy = (isDown(BTN.DOWN) ? 1 : 0) - (isDown(BTN.UP) ? 1 : 0);
    a.moveX = dx !== 0 ? dx : axis(pad.axes[0]);
    a.moveY = dy !== 0 ? dy : axis(pad.axes[1]);
    a.a = isDown(BTN.A) || isDown(BTN.RT);
    a.b = isDown(BTN.B) || isDown(BTN.LT);
    a.navX = dx !== 0 ? dx : Math.abs(pad.axes[0] ?? 0) > 0.5 ? Math.sign(pad.axes[0]) : 0;
    a.navY = dy !== 0 ? dy : Math.abs(pad.axes[1] ?? 0) > 0.6 ? Math.sign(pad.axes[1]) : 0;
    a.accept = edge(BTN.A);
    a.back = edge(BTN.B);
    a.pause = edge(BTN.START);
    a.debug = isDown(BTN.LB) && edge(BTN.BACK);
    this.prev = now;
    return a;
  }
}
