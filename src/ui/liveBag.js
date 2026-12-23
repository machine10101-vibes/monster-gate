/**
 * Keeps an open window that lists what the hunter carries up to date: a fish that comes off the fire, a stack of ore,
 * a harvested part or a guild master's airdrop shows at once, without closing the window and opening it again.
 */
export const LIVE_BAG_MS = 250;

/** Whether a pointer is held down right now. Redrawing the cell under a press would lose the tap. */
let pressed = false;
export const pressHeld = () => pressed;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { pressed = true; }, true);
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { pressed = false; }, true);
}

/** Everything the bag and the storage box draw, as one string: it changes exactly when one of them has to be redrawn. */
export function bagSign(game) {
  const pr = game.progress;
  const d = pr.data || {};
  return JSON.stringify([
    game.gold, game.sel, game.player?.maxHp,
    d.goods, d.materials, d.crafted, d.weapon, d.armor, d.enchants, d.upgrades,
    d.storage, d.storageTabs,
    pr.level?.('cooking'), pr.level?.('spirit'),
    (game.items || []).map((it) => it && [it.id, it.count]),
    (game.baseItems || []).map((it) => it && [it.id, it.count]),
  ]);
}

/**
 * Calls `refresh` when what the hunter carries has changed since the window last drew it. While a pointer is
 * down, or `busy()` is true (a drag, a name being typed), the redraw waits and comes on the first tick after it.
 * The window calls `drawn()` whenever it paints, so its own actions are not drawn twice.
 */
export function watchBag(game, refresh, busy = () => false) {
  let sign = bagSign(game);
  const tick = () => {
    if (pressed || busy()) return;
    const now = bagSign(game);
    if (now === sign) return;
    sign = now;
    refresh();
  };
  const timer = setInterval(tick, LIVE_BAG_MS);
  return { tick, drawn: () => { sign = bagSign(game); }, stop: () => clearInterval(timer) };
}
