// Keyboard and pointer input. Presses are queued as events and taken once by the loop, so
// a press between two frames is never lost and never counted twice. Pointer positions arrive
// already converted to logical playfield coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const SUBMIT = new Set(['Enter']);
const UNDO = new Set(['Backspace']);
const CLEAR = new Set(['Escape']);
const HINT = new Set(['KeyH']);

export function createInput(canvas, toLogical) {
  let actions = 0;
  const events = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (SUBMIT.has(event.code)) events.push({ type: 'submit' });
    else if (UNDO.has(event.code)) events.push({ type: 'undo' });
    else if (CLEAR.has(event.code)) events.push({ type: 'clear' });
    else if (HINT.has(event.code)) events.push({ type: 'hint' });
    else if (/^Key[A-Z]$/.test(event.code)) events.push({ type: 'letter', letter: event.code.slice(3) });
    else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing here holds keys, so
  // there is nothing to let go of on blur.
  canvas.addEventListener('pointerdown', (event) => {
    const [x, y] = toLogical(event.clientX, event.clientY);
    events.push({ type: 'point', x, y });
    event.preventDefault();
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer and key events since the last call, in order. */
    takeEvents() {
      return events.splice(0, events.length);
    },
  };
}
