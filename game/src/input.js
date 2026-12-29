// Keyboard and mouse: aim with the mouse, weight with the wheel, turn with
// Q/E, deliver with Space, sweep by holding S or the mouse button down.

import { SHOT } from './config.js';

export function clampAim(aim) {
  aim.angle = Math.max(-SHOT.maxAimAngle, Math.min(SHOT.maxAimAngle, aim.angle));
  aim.speed = Math.max(SHOT.minSpeed, Math.min(SHOT.maxSpeed, aim.speed));
  aim.broomY = Math.tan(aim.angle) * 21;
  return aim;
}

export function attachInput(canvas, handlers) {
  const keys = new Set();

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    handlers.onAimPointer(x, y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    handlers.onPointerDown();
  });
  canvas.addEventListener('pointerup', () => handlers.onPointerUp());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.onWeightWheel(event.deltaY);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    if (!keys.has(key)) handlers.onKeyDown(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    handlers.onKeyUp(key);
  });

  return {
    isDown: (key) => keys.has(key),
    // Fine aim and weight from held keys, applied once per frame.
    pollAim(aim, dt) {
      let changed = false;
      if (keys.has('a') || keys.has('arrowleft')) { aim.angle += 0.028 * dt; changed = true; }
      if (keys.has('d') || keys.has('arrowright')) { aim.angle -= 0.028 * dt; changed = true; }
      if (keys.has('w') || keys.has('arrowup')) { aim.speed += 1.7 * dt; changed = true; }
      if (keys.has('s') || keys.has('arrowdown')) { aim.speed -= 1.7 * dt; changed = true; }
      if (changed) clampAim(aim);
      return changed;
    },
  };
}
