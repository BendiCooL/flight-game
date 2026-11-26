// input.js — keyboard and mouse, one place. Arrow keys or WASD fly the plane,
// Shift/Ctrl work the throttle, Space brakes. The mouse steers too: move it
// off-centre and the plane banks toward it, which also makes the title screen
// and menus clickable.

/** Live input state, read every frame by the game loop. */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0, mouseY: 0, mouseActive: false,
    clicked: null, // {x, y} of the last mouse click, consumed by the game
    pitch: 0, roll: 0,
    throttleUp: false, throttleDown: false, brake: false,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    input.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });

  /** Refresh the derived axes from keys and mouse; call once per frame. */
  input.poll = (W, H) => {
    const k = input.keys;
    let pitch = 0;
    let roll = 0;
    if (k.has('ArrowUp') || k.has('w')) pitch += 1;
    if (k.has('ArrowDown') || k.has('s')) pitch -= 1;
    if (k.has('ArrowLeft') || k.has('a')) roll -= 1;
    if (k.has('ArrowRight') || k.has('d')) roll += 1;
    // The mouse steers when no arrow key is held: bank toward its offset.
    if (input.mouseActive && pitch === 0 && roll === 0) {
      const dx = (input.mouseX - W / 2) / (W / 2);
      const dy = (input.mouseY - H / 2) / (H / 2);
      if (Math.abs(dx) > 0.12) roll = Math.max(-1, Math.min(1, dx * 1.4));
      if (Math.abs(dy) > 0.12) pitch = Math.max(-1, Math.min(1, -dy * 1.4));
    }
    input.pitch = pitch;
    input.roll = roll;
    input.throttleUp = k.has('Shift') || k.has('e') || k.has('+') || k.has('=');
    input.throttleDown = k.has('Control') || k.has('q') || k.has('-') || k.has('_');
    input.brake = k.has(' ');
  };

  /** True once when a key was pressed since the last check. */
  input.pressed = (key) => {
    if (input.keys.has(key)) {
      input.keys.delete(key);
      return true;
    }
    return false;
  };

  /** True once when the canvas was clicked inside a rectangle. */
  input.clickedIn = (x, y, w, h) => {
    if (!input.clicked) return false;
    const c = input.clicked;
    if (c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h) {
      input.clicked = null;
      return true;
    }
    return false;
  };

  input.consumeClick = () => {
    input.clicked = null;
  };

  return input;
}
