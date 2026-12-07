// Keyboard + mouse input. Movement: WASD or arrows. Pass/tackle: J or left click.
// Shoot: hold K, Space or right mouse, release to strike. Switch player: L or Tab.
// Menus: arrows/WASD + Enter, or click. Esc pauses / goes back. M mutes.

export class Input {
  constructor(canvas, toLogical) {
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false, rightDown: false, clicked: false };
    this.toLogical = toLogical;
    this.pressed = new Set();

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    canvas.addEventListener('mousemove', (e) => {
      const p = this.toLogical(e.clientX, e.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = this.toLogical(e.clientX, e.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) this.mouse.rightDown = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      const p = this.toLogical(t.clientX, t.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.down = true; this.mouse.clicked = true;
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      const p = this.toLogical(t.clientX, t.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
    }, { passive: true });
    canvas.addEventListener('touchend', () => { this.mouse.down = false; });
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }
  hit(...names) { return names.some((n) => this.pressed.has(n)); }

  /** Per-step snapshot for the match sim. Call endStep() after consuming. */
  matchInput() {
    let moveX = 0; let moveY = 0;
    if (this.down('a', 'arrowleft')) moveX -= 1;
    if (this.down('d', 'arrowright')) moveX += 1;
    if (this.down('w', 'arrowup')) moveY -= 1;
    if (this.down('s', 'arrowdown')) moveY += 1;
    const mag = Math.hypot(moveX, moveY);
    if (mag > 0) { moveX /= mag; moveY /= mag; }
    return {
      moveX, moveY,
      sprint: this.down('shift'),
      passPressed: this.hit('j') || this.mouse.clicked,
      shootHeld: this.down('k', ' ') || this.mouse.rightDown,
      switchPressed: this.hit('l', 'tab'),
    };
  }

  /** Aim snapshot for penalty / free-kick scenes (goal-relative 0..1). */
  aimInput(goalView) {
    return {
      aimX: Math.min(1.05, Math.max(-0.05, (this.mouse.x - goalView.x) / goalView.width)),
      aimY: Math.min(1.05, Math.max(-0.05, (this.mouse.y - goalView.y) / goalView.height)),
      shootHeld: this.mouse.down || this.down('k', ' '),
    };
  }

  endStep() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
