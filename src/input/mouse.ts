import { L } from '../i18n';
import { emptyActions, type ActionState, type InputDevice } from './actions';

// The mouse as an action source. Left button uses the selected tool, right button drops a stone,
// the wheel steps through the tools, dragging with the middle button turns the camera. The position is reported relative to the game area (-1..1),
// so the view can turn it into a level cell whatever the window size.

export class MouseDevice implements InputDevice {
  readonly id = 'mouse';
  readonly label = L('Mus', 'Mouse');
  private x = NaN;
  private y = NaN;
  private left = false;
  private right = false;
  private wheel = 0;
  private middle = false;
  private dx = 0;
  private dy = 0;

  constructor(area: HTMLElement) {
    area.addEventListener('pointermove', (e) => {
      const r = area.getBoundingClientRect();
      this.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      if (this.middle) { this.dx += e.movementX; this.dy += e.movementY; }
    });
    area.addEventListener('pointerleave', () => { this.x = NaN; this.y = NaN; });
    area.addEventListener('pointerdown', (e) => {
      if (e.button === 0) this.left = true;
      if (e.button === 2) this.right = true;
      if (e.button === 1) { this.middle = true; e.preventDefault(); }
    });
    window.addEventListener('pointerup', (e) => { if (e.button === 1) this.middle = false; });
    area.addEventListener('contextmenu', (e) => e.preventDefault());
    area.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }

  poll(): ActionState {
    const a = emptyActions();
    a.pointerX = this.x;
    a.pointerY = this.y;
    a.use = this.left;
    a.stone = this.right;
    a.toolCycle = Math.sign(this.wheel);
    a.orbitX = this.dx;
    a.orbitY = this.dy;
    this.dx = this.dy = 0;
    this.left = this.right = false;
    this.wheel = 0;
    return a;
  }
}
