/**
 * The "New version available, reload?" banner. In a hunt it sits at the top centre, clear of the hotbar, the
 * stamina bar and the tutorial card (#726, src/style.css). On the title and hunter camp the top centre holds the
 * Monster Gate title, so it goes to the top-right corner there (`at-camp`).
 */
export function placeReloadBanner(btn, { hunting = true } = {}) {
  if (!btn) return;
  btn.classList.toggle('at-camp', !hunting);
}
