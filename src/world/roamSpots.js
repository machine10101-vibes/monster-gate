/**
 * Roam spots: a few places round a monster's post it may amble to while no hunter is near (server/monsterMotion.js).
 * World 1 knows nothing of the land, so the spots are sampled here from the built world and kept as data
 * (server/roam-spots.js, made by scripts/gen-roam-spots.mjs). A spot is kept only if the whole straight path from the
 * post to it is dry, walkable, clear of walls, trees and buildings, and close to the post's own height, so a monster
 * walking out and back never wades, climbs or walks through anything.
 */

/** How far out a spot may lie (units), and the step a path is checked at. */
export const ROAM_MAX = 6;
export const ROAM_MIN = 1.6;
const STEP = 0.5;

/**
 * `post` is { x, z, y }. `ground.at(x, z)` gives { ok, y } (ok: dry, walkable, not a town); `ground.clear(x, z)`
 * says no wall, tree or building stands there. Returns up to `max` spots [[x, z], …], spread round the post.
 */
export function sampleRoamSpots(post, ground, { max = 6, angles = 16, reach = ROAM_MAX, maxRise = 0.9, stepRise = 0.45 } = {}) {
  const found = [];
  for (let k = 0; k < angles; k++) {
    const a = (k / angles) * Math.PI * 2;
    const sx = Math.sin(a);
    const sz = Math.cos(a);
    let last = null;
    let prevY = post.y;
    for (let r = STEP; r <= reach + 1e-6; r += STEP) {
      const x = post.x + sx * r;
      const z = post.z + sz * r;
      const g = ground.at(x, z);
      if (!g?.ok || !Number.isFinite(g.y) || Math.abs(g.y - post.y) > maxRise || Math.abs(g.y - prevY) > stepRise || !ground.clear(x, z)) break;
      prevY = g.y;
      last = r;
    }
    // Pull a step back from whatever stopped the path, so the spot is not right against it.
    const r = last == null ? 0 : Math.min(last, reach) - (last < reach ? STEP : 0);
    if (r >= ROAM_MIN) found.push({ a, r, x: post.x + sx * r, z: post.z + sz * r });
  }
  // Spread round the post: each next spot is the one furthest (by angle) from those already chosen, far ones first.
  const chosen = [];
  const pool = [...found].sort((p, q) => q.r - p.r);
  while (chosen.length < max && pool.length) {
    let best = 0;
    let bestGap = -1;
    pool.forEach((p, i) => {
      const gap = chosen.length ? Math.min(...chosen.map((c) => Math.abs(Math.atan2(Math.sin(p.a - c.a), Math.cos(p.a - c.a))))) : p.r;
      if (gap > bestGap + 1e-9) {
        bestGap = gap;
        best = i;
      }
    });
    chosen.push(pool.splice(best, 1)[0]);
  }
  return chosen.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]);
}

/** The roam spots of a post from the generated table, only if the post still stands where they were sampled. */
export function roamSpotsFor(table, id, x, z) {
  const row = table?.[id];
  if (!row || Math.hypot(row[0] - x, row[1] - z) > 0.25) return null;
  return row[2];
}
