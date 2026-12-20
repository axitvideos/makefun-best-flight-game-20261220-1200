// Keyboard and mouse input. Keys are tracked as a set; one-shot actions
// (pause, camera, flaps...) are queued for the main loop to consume.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0.5, y: 0.5, down: false, active: false };
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) / r.width;
      this.mouse.y = (e.clientY - r.top) / r.height;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerdown', () => { this.mouse.down = true; this.pressed.add('click'); });
    addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }

  // Consume a one-shot press; returns true once per physical press.
  take(name) {
    if (!this.pressed.has(name)) return false;
    this.pressed.delete(name);
    return true;
  }

  clearPressed() { this.pressed.clear(); }

  // Pitch and roll axes in -1..1. ArrowDown / S climbs, like pulling a
  // stick; holding the mouse button steers toward the pointer instead.
  axes() {
    let pitch = 0, roll = 0;
    if (this.down('arrowdown', 's')) pitch += 1;
    if (this.down('arrowup', 'w')) pitch -= 1;
    if (this.down('arrowleft', 'a')) roll -= 1;
    if (this.down('arrowright', 'd')) roll += 1;
    if (this.mouse.down && this.mouse.active) {
      roll = clampAxis((this.mouse.x - 0.5) * 2.6);
      pitch = clampAxis((this.mouse.y - 0.5) * 2.6);
    }
    return { pitch, roll };
  }
}

function clampAxis(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
