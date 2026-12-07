// Keyboard and mouse state for the browser layer. poll() turns held keys
// into the input object the match engine understands; clicks are consumed
// one at a time by the UI screens.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false, clicked: false, released: false };
    this.shootWasDown = false;
    this.passQueued = false;
    this.tackleQueued = false;
    this.switchQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'x') this.passQueued = true;
      if (k === 'c' || k === 'tab') {
        this.switchQueued = true;
        this.tackleQueued = true;
      }
      if (k === 'escape' || k === 'p') this.pauseQueued = true;
      if (k === 'm') this.muteQueued = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    const toLocal = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };
    this.canvas.addEventListener('mousemove', (e) => {
      const p = toLocal(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      const p = toLocal(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      if (this.mouse.down) this.mouse.released = true;
      this.mouse.down = false;
    });
  }

  takeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  takePause() {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }

  takeMute() {
    const v = this.muteQueued;
    this.muteQueued = false;
    return v;
  }

  // Build the per-step input for the match engine.
  poll() {
    const k = this.keys;
    let mx = 0;
    let my = 0;
    if (k.has('a') || k.has('arrowleft')) mx -= 1;
    if (k.has('d') || k.has('arrowright')) mx += 1;
    if (k.has('w') || k.has('arrowup')) my -= 1;
    if (k.has('s') || k.has('arrowdown')) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
    }
    const shootDown = k.has(' ') || this.mouse.down;
    const released = this.shootWasDown && !shootDown;
    this.shootWasDown = shootDown;
    const out = {
      mx,
      my,
      sprint: k.has('shift'),
      shootHeld: shootDown,
      shootReleased: released,
      pass: this.passQueued,
      tackle: this.tackleQueued,
      switchPlayer: this.switchQueued,
      aimX: this.mouse.x,
      aimY: this.mouse.y,
    };
    this.passQueued = false;
    this.tackleQueued = false;
    this.switchQueued = false;
    return out;
  }
}
