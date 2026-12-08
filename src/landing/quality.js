export function pickHeroQuality({
  innerWidth = 1280,
  cores = 8,
  saveData = false,
  reduced = false,
  coarse = false,
} = {}) {
  if (reduced) return { mode: 'static', bloom: false, particles: 0, silhouettes: false, dpr: 1, shadows: false };
  const mobile = coarse || innerWidth < 820;
  if (saveData || cores <= 2) {
    return { mode: 'lite', bloom: false, particles: 70, silhouettes: false, dpr: 1, shadows: false };
  }
  if (mobile || cores <= 4) {
    return { mode: 'medium', bloom: false, particles: 160, silhouettes: true, dpr: 1.25, shadows: false };
  }
  return { mode: 'full', bloom: true, particles: 420, silhouettes: true, dpr: 2, shadows: true };
}
