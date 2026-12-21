/**
 * The pop-up that offers Low graphics after the game page restarted on this device (see systems/playRun.js).
 * Shown before the world is built, so a tap on Low loads the game at Low from the start. Only the player's tap
 * changes the graphics; the game never lowers them by itself.
 */

/** Ask the player. Resolves 'low' or 'keep'. */
export function askLowGraphics(doc = typeof document !== 'undefined' ? document : null, { withdraw = null } = {}) {
  return new Promise((resolve) => {
    if (!doc?.createElement || !doc.body) { resolve('keep'); return; }
    const box = doc.createElement('div');
    box.id = 'low-gfx';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'low-gfx-title');
    box.innerHTML = '<div class="low-gfx-card">'
      + '<b id="low-gfx-title">Monster Gate restarted on this device</b>'
      + '<p>Your browser closed the game, most likely because it ran out of memory. Low graphics use much less and can keep it running.</p>'
      + '<button type="button" class="start" id="low-gfx-low">Use Low graphics</button>'
      + '<button type="button" id="low-gfx-keep">Keep my graphics</button>'
      + '<small>You can change this any time in Settings.</small>'
      + '</div>';
    let answered = false;
    const done = (pick) => { if (answered) return; answered = true; box.remove(); resolve(pick); };
    // Withdrawn without an answer: the restart turned out not to be one (a duplicated tab whose original answered late).
    withdraw?.then?.(() => done('withdrawn'));
    box.querySelector('#low-gfx-low').addEventListener('click', () => done('low'));
    box.querySelector('#low-gfx-keep').addEventListener('click', () => done('keep'));
    doc.body.appendChild(box);
  });
}
