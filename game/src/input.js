// Keyboard and pointer input. One-shot presses (start, lock, restart) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost or counted
// twice. Letter keys and clicks are delivered straight to the game as place/remove calls
// through callbacks, so the loop never has to poll them.
export const ACTION_CONFIRM = 1; // Enter / Space / click on title, summary, game over
export const ACTION_LOCK = 2; // Enter / Space while playing
export const ACTION_RESTART = 4; // R on the game-over screen
export const ACTION_BACKSPACE = 8;

export function createInput(target, hooks) {
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_BACKSPACE;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_LOCK;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
      return;
    }
    // A letter key places that letter (A-Z). The game ignores it when it cannot place.
    if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) hooks.onLetter(event.code.slice(3).toLowerCase());
      event.preventDefault();
    }
  });

  // Clicks land on the canvas in CSS pixels; main.js converts them to logical
  // playfield coordinates with the renderer's view transform.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    hooks.onPointer(event.clientX - rect.left, event.clientY - rect.top);
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
