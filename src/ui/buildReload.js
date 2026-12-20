/**
 * The "New version available, reload?" banner. It used to sit 18px from the bottom of the screen, on top of the
 * hotbar. It now sits just above whatever the bottom bar is (hotbar, skill buttons, touch controls, the first-run
 * tutorial card).
 */

/** Gap between the banner and the bar under it, in CSS pixels. */
export const RELOAD_GAP = 10;

/**
 * Distance from the viewport bottom to place the banner at, given the tops of the bottom-bar elements on screen.
 * Elements that are hidden or off screen report no top (or a top below the viewport) and are ignored.
 */
export function reloadBannerBottom(viewportHeight, barTops = [], gap = RELOAD_GAP) {
  const h = Number(viewportHeight) || 0;
  const tops = barTops.map(Number).filter((t) => Number.isFinite(t) && t > 0 && t < h);
  if (!tops.length) return gap;
  return Math.round(h - Math.min(...tops) + gap);
}

/** Bottom-bar elements the banner must stay clear of. */
export const BOTTOM_BAR_IDS = ['center-bottom', 'hotbar', 'cast-buttons', 'touch-btns', 'skill-hotbar', 'first-run'];

/**
 * On the title and hunter camp there is no hotbar, and the bottom of the screen holds Back and Create Hunter: the
 * banner goes to the top-right corner there (`at-camp`). In a hunt it sits above the bottom bar.
 */
export function placeReloadBanner(btn, doc = document, win = window, { hunting = true } = {}) {
  if (!btn) return;
  btn.classList.toggle('at-camp', !hunting);
  if (!hunting) {
    btn.style.bottom = '';
    return;
  }
  const tops = [];
  for (const id of BOTTOM_BAR_IDS) {
    const el = doc.getElementById(id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) tops.push(r.top);
  }
  btn.style.bottom = `${reloadBannerBottom(win.innerHeight, tops)}px`;
}
