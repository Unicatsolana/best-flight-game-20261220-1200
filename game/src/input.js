// input.js — keyboard and mouse. Arrows or A/D bank, W/S throttle,
// Up/Down pitch, F drops cargo, R restarts the sortie.
'use strict';

const input = {
  turn: 0, pitch: 0, throttleUp: false, throttleDown: false,
  mouseTurn: 0, mousePitch: 0, dropQueued: false, restartQueued: false,
  started: false,
};
const keysDown = new Set();

addEventListener('keydown', (event) => {
  keysDown.add(event.code);
  input.started = true;
  if (event.code === 'KeyF') input.dropQueued = true;
  if (event.code === 'KeyR') input.restartQueued = true;
  if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
});
addEventListener('keyup', (event) => keysDown.delete(event.code));
addEventListener('pointermove', (event) => {
  if (event.buttons !== 1) return;
  input.mouseTurn = Math.max(-1, Math.min(1, (event.movementX || 0) * 0.05));
  input.mousePitch = Math.max(-1, Math.min(1, -(event.movementY || 0) * 0.04));
  input.started = true;
});
addEventListener('pointerdown', () => { input.started = true; });

function pollInput() {
  input.turn = (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0)
    - (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0);
  input.pitch = (keysDown.has('ArrowUp') ? 1 : 0) - (keysDown.has('ArrowDown') ? 1 : 0);
  input.throttleUp = keysDown.has('KeyW') || keysDown.has('ShiftLeft');
  input.throttleDown = keysDown.has('KeyS') || keysDown.has('ControlLeft');
  input.mouseTurn *= 0.86;
  input.mousePitch *= 0.86;
}
