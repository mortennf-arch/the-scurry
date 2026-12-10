import { L } from '../i18n';
import { emptyActions, type ActionState, type InputDevice } from './actions';

export interface KeyLayout {
  id: string;
  label: string;
  left: string[]; right: string[]; up: string[]; down: string[];
  a: string[]; b: string[];
  pause: string[]; debug: string[]; back: string[];
  tools: string[]; restart: string[];
  /** Step the aimed layer: towards the front, towards the back. */
  layerFront: string[]; layerBack: string[];
  /** Turn the camera left/right; put it back. */
  turnLeft: string[]; turnRight: string[]; turnReset: string[];
  /** Show/hide the route lines. */
  routes: string[];
  /** Fast forward on/off (B-016). */
  fast: string[];
}

// KeyboardEvent.code values are physical key positions, so the layouts work on Norwegian keyboards too.
export const LAYOUT_A: KeyLayout = {
  id: 'kbA', label: L('Tastatur A (WASD + mellomrom)', 'Keyboard A (WASD + space)'),
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], a: ['Space'], b: ['ShiftLeft'],
  pause: ['Escape', 'KeyP'], debug: ['F2'], back: ['Escape'],
  tools: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'], restart: ['KeyR'],
  layerFront: ['KeyQ'], layerBack: ['KeyE'],
  turnLeft: ['KeyZ'], turnRight: ['KeyX'], turnReset: ['KeyC'], routes: ['KeyV'], fast: ['KeyF'],
};

export const LAYOUT_B: KeyLayout = {
  id: 'kbB', label: L('Tastatur B (piler + enter)', 'Keyboard B (arrows + enter)'),
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], a: ['Enter', 'NumpadEnter'], b: ['ShiftRight'],
  pause: [], debug: [], back: ['Backspace'], tools: [], restart: [], layerFront: [], layerBack: [], turnLeft: [], turnRight: [], turnReset: [], routes: [], fast: [],
};

/** Key state, once for the whole page; every layout reads from it. */
class KeyTracker {
  readonly down = new Set<string>();
  readonly pressed = new Set<string>();
  private readonly gameKeys = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (this.gameKeys.has(e.code)) e.preventDefault(); // no page scrolling on arrows/space
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  register(codes: string[]): void { for (const c of codes) this.gameKeys.add(c); }

  /** Takes this layout's key presses since the last poll (one key may serve two actions, like Escape). */
  take(codes: string[]): Set<string> {
    const out = new Set<string>();
    for (const c of codes) if (this.pressed.delete(c)) out.add(c);
    return out;
  }
}

let tracker: KeyTracker | null = null;

export class KeyboardDevice implements InputDevice {
  readonly id: string;
  readonly label: string;
  private readonly keys: KeyTracker;

  constructor(private readonly layout: KeyLayout) {
    this.id = layout.id;
    this.label = layout.label;
    this.keys = tracker ??= new KeyTracker();
    const l = layout;
    this.keys.register([...l.left, ...l.right, ...l.up, ...l.down, ...l.a, ...l.b, ...l.debug, ...l.back, ...l.tools, ...l.restart, ...l.layerFront, ...l.layerBack, ...l.turnLeft, ...l.turnRight, ...l.turnReset, ...l.routes, ...l.fast]);
  }

  poll(): ActionState {
    const l = this.layout;
    const held = (codes: string[]) => codes.some((c) => this.keys.down.has(c));
    const a = emptyActions();
    a.moveX = (held(l.right) ? 1 : 0) - (held(l.left) ? 1 : 0);
    a.moveY = (held(l.down) ? 1 : 0) - (held(l.up) ? 1 : 0);
    a.a = held(l.a);
    a.b = held(l.b);
    a.navX = a.moveX;
    a.navY = a.moveY;
    const pressed = this.keys.take([...l.a, ...l.back, ...l.pause, ...l.debug, ...l.tools, ...l.restart, ...l.layerFront, ...l.layerBack, ...l.turnReset, ...l.routes, ...l.fast]);
    const hit = (codes: string[]) => codes.some((c) => pressed.has(c));
    a.accept = hit(l.a);
    a.back = hit(l.back);
    a.pause = hit(l.pause);
    a.debug = hit(l.debug);
    a.restart = hit(l.restart);
    a.layerStep = (hit(l.layerBack) ? 1 : 0) - (hit(l.layerFront) ? 1 : 0);
    a.orbitX = ((held(l.turnRight) ? 1 : 0) - (held(l.turnLeft) ? 1 : 0)) * 4; // held keys turn like a slow drag
    a.orbitReset = hit(l.turnReset);
    a.routes = hit(l.routes);
    a.fast = hit(l.fast);
    l.tools.forEach((c, i) => { if (pressed.has(c)) a.tool = i + 1; });
    return a;
  }
}
