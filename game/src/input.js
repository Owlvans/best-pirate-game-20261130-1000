// input.js — keyboard helm and mouse guns. One clear job: read the player's hands.
//
// Taps are edge-triggered: a quick press must survive until the game loop reads it,
// so keydown records the press in `edges` and only `pressed()` consumes it.
// `keys` tracks what is held right now (keyup clears it).

export function makeInput(canvas) {
  const input = {
    left: false, right: false, up: false, down: false,
    mouseX: 0, mouseY: 0, mouseDown: false, clicked: false,
    keys: new Set(),   // held right now
    edges: new Set(),  // pressed since last consumed by pressed()
  };
  const keymap = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (keymap[e.key] || e.code in keymap) { input[keymap[e.code] || keymap[e.key]] = true; e.preventDefault(); }
    if (!e.repeat) input.edges.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (keymap[e.key] || e.code in keymap) input[keymap[e.code] || keymap[e.key]] = false;
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left; input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left; input.mouseY = e.clientY - r.top;
    input.mouseDown = true; input.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return input;
}

// True once for a key pressed since the last check (edge-triggered).
export function pressed(input, code) {
  if (input.edges.has(code)) { input.edges.delete(code); return true; }
  return false;
}

export function consumeClick(input) {
  if (input.clicked) { input.clicked = false; return true; }
  return false;
}
