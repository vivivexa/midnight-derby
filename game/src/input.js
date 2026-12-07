// MIDNIGHT DERBY — keyboard and mouse input. The mouse aims every pass and shot; the
// keyboard moves, sprints, tackles, switches player, and restarts after full time.

import { VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edge-triggered keys consumed once per frame
    mouseX: VIEW_W / 2 + 160,
    mouseY: VIEW_H / 2,
    leftDown: false,
    leftClicked: false,
    rightDown: false,
    rightReleased: false,
    anyGesture: false,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.anyGesture = true;
    const point = toLogical(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    if (event.button === 0) {
      input.leftDown = true;
      input.leftClicked = true;
    }
    if (event.button === 2) input.rightDown = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.leftDown = false;
    if (event.button === 2) {
      input.rightDown = false;
      input.rightReleased = true;
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    input.anyGesture = true;
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  return input;
}

export function movementVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  const length = Math.hypot(x, y);
  if (length > 0) {
    x /= length;
    y /= length;
  }
  return { x, y };
}

export function consumeFrameInput(input) {
  input.pressed.clear();
  input.leftClicked = false;
  input.rightReleased = false;
}

export function wasPressed(input, key) {
  return input.pressed.has(key);
}
