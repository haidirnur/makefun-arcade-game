// Keyboard + mouse state, in the game's own logical coordinates (960x720).
// The canvas is scaled to the window; this module converts pointer positions
// back into field space so aiming is exact at any window size.
import { FIELD } from './config.js';

export const keys = new Set();

/** Mouse position in field coordinates, plus whether the button is held. */
export const mouse = { x: FIELD.width / 2, y: 0, down: false, clicked: false, moved: false };

function toField(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

export function bindInput(canvas, onAction) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      onAction(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toField(canvas, event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toField(canvas, event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    onAction('click');
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function turnDirection() {
  const left = keys.has('ArrowLeft') || keys.has('a');
  const right = keys.has('ArrowRight') || keys.has('d');
  return (right ? 1 : 0) - (left ? 1 : 0);
}

export function ringDirection() {
  const up = keys.has('ArrowUp') || keys.has('w');
  const down = keys.has('ArrowDown') || keys.has('s');
  return (down ? 1 : 0) - (up ? 1 : 0);
}

export function firing() {
  return keys.has(' ') || mouse.down;
}
