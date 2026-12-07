// input.js — keyboard + mouse, nothing else.
// One job: turn raw events into a plain object the game loop reads.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    clicked: false, // consumed by the loop once per click (shoot)
    pressed: new Set(), // keys pressed since last read, consumed by the loop
  };

  const KEYMAP = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    KeyW: 'up',
    KeyA: 'left',
    KeyS: 'down',
    KeyD: 'right',
    Space: 'pass',
    KeyJ: 'shoot',
    KeyK: 'through',
    KeyX: 'tackle',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    Tab: 'switch',
    KeyQ: 'switch',
    Enter: 'confirm',
    KeyR: 'restart',
    KeyM: 'mute',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!input.keys.has(action)) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    input.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  return input;
}

// Read + clear the one-shot presses (switch, confirm, restart, tackle...).
export function takePressed(input) {
  const out = new Set(input.pressed);
  input.pressed.clear();
  return out;
}

export function takeClick(input) {
  const was = input.clicked;
  input.clicked = false;
  return was;
}
