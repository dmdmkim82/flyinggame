/* =========================================================================
 * RED FRONT — Input
 * Keyboard state with arrow / WASD movement, space to fire, P to pause,
 * Enter to start / restart. Also exposes a simple "just pressed" edge test.
 * ====================================================================== */
(function (global) {
  'use strict';

  const down = Object.create(null);
  const pressedThisFrame = Object.create(null);

  const MAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'fire',
    Enter: 'start', NumpadEnter: 'start',
    KeyP: 'pause', Escape: 'pause',
  };

  function bind() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      const a = MAP[e.code];
      if (a) {
        if (!down[a]) pressedThisFrame[a] = true;
        down[a] = true;
        if (a === 'fire' || a === 'pause' || a === 'start' ||
            e.code.startsWith('Arrow') || e.code === 'Space') {
          e.preventDefault();
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      const a = MAP[e.code];
      if (a) down[a] = false;
    });
    window.addEventListener('blur', () => { for (const k in down) down[k] = false; });
  }

  const Input = {
    bind,
    isDown: (a) => !!down[a],
    // edge-triggered: true once per physical press
    justPressed(a) {
      if (pressedThisFrame[a]) { return true; }
      return false;
    },
    // call at end of each frame
    endFrame() { for (const k in pressedThisFrame) pressedThisFrame[k] = false; },
    // allow touch / on-screen buttons to inject state
    set(a, v) { if (v && !down[a]) pressedThisFrame[a] = true; down[a] = !!v; },
  };

  global.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
