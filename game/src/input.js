// Keyboard and mouse state, in canvas pixels. The game reads this object
// every step; screenshot scenes hand it a synthetic one instead.
export function createInput(canvas, onKey) {
  const input = {
    keys: new Set(),
    mouse: { x: 640, y: 360, down: false, clicked: false },
    mouseWorld: null,
    useTool: false,
    wheel: 0,
  };
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      if (onKey) onKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.mouse.down = false; });
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    if (e.button === 0) input.useTool = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** A still input for scripted scenes: no keys, mouse parked centre-right. */
export function idleInput() {
  return {
    keys: new Set(),
    mouse: { x: 900, y: 300, down: false, clicked: false },
    mouseWorld: null,
    useTool: false,
    wheel: 0,
  };
}
