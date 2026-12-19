/**
 * Walks a road the way a hunter does, for the terrain tests: from each waypoint to the next over road cells only,
 * never up a step higher than a hunter climbs. Roads bend through their authored points, so a test that samples
 * the straight line between two of them walks off the road; this follows the road itself.
 *
 * `lands` are built lands ({ kind, x0, z0, data: { H, pathMask } }), `size` the tile width in cells, and `path` a
 * list of [kind, localX, localZ] waypoints. Returns the steepest step and highest point of the route found, and
 * throws when two waypoints are not joined by road, or only by a long way round.
 */
export function walkRoad(lands, size, path, { reach = 8, maxStep = 1.01 } = {}) {
  const landAt = (gx, gz) => lands.find((l) => gx >= l.x0 && gz >= l.z0 && gx < l.x0 + size && gz < l.z0 + size);
  const cell = (gx, gz) => {
    const l = landAt(gx, gz);
    if (!l) return null;
    const i = (gz - l.z0) * size + (gx - l.x0);
    return { h: l.data.H[i], road: l.data.pathMask[i] > 0 };
  };
  const world = ([kind, x, z]) => {
    const l = lands.find((q) => q.kind === kind);
    if (!l) throw new Error(`no land ${kind}`);
    return [l.x0 + x, l.z0 + z];
  };
  const nearestRoad = (p, label) => {
    let best = null;
    for (let dz = -reach; dz <= reach; dz++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const c = cell(p[0] + dx, p[1] + dz);
        const d = Math.hypot(dx, dz);
        if (c?.road && (!best || d < best.d)) best = { x: p[0] + dx, z: p[1] + dz, d };
      }
    }
    if (!best) throw new Error(`${label}: no road within ${reach} of ${p[0]},${p[1]}`);
    return best;
  };
  let worst = 0;
  let high = 0;
  for (let n = 0; n < path.length - 1; n++) {
    const label = `${path[n][0]}→${path[n + 1][0]}`;
    const a = world(path[n]);
    const b = world(path[n + 1]);
    const from = nearestRoad(a, label);
    const to = nearestRoad(b, label);
    const pad = 24;
    const x0 = Math.min(a[0], b[0]) - pad;
    const x1 = Math.max(a[0], b[0]) + pad;
    const z0 = Math.min(a[1], b[1]) - pad;
    const z1 = Math.max(a[1], b[1]) + pad;
    const key = (x, z) => `${x},${z}`;
    const came = new Map([[key(from.x, from.z), null]]);
    const queue = [[from.x, from.z]];
    let found = false;
    for (let q = 0; q < queue.length && !found; q++) {
      const [x, z] = queue[q];
      const here = cell(x, z);
      for (let dz = -1; dz <= 1 && !found; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const nx = x + dx;
          const nz = z + dz;
          if (nx < x0 || nx > x1 || nz < z0 || nz > z1 || came.has(key(nx, nz))) continue;
          const next = cell(nx, nz);
          if (!next?.road || Math.abs(next.h - here.h) > maxStep) continue;
          came.set(key(nx, nz), [x, z]);
          if (nx === to.x && nz === to.z) {
            found = true;
            break;
          }
          queue.push([nx, nz]);
        }
      }
    }
    if (!found) throw new Error(`${label}: no walkable road from ${a[0]},${a[1]} to ${b[0]},${b[1]}`);
    let steps = 0;
    let at = [to.x, to.z];
    let last = null;
    while (at) {
      const h = cell(at[0], at[1]).h;
      if (last !== null) worst = Math.max(worst, Math.abs(h - last));
      high = Math.max(high, h);
      last = h;
      steps++;
      at = came.get(key(at[0], at[1]));
    }
    const straight = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (steps > straight * 1.6 + 16) throw new Error(`${label}: the road goes ${steps} cells round for ${straight.toFixed(0)} across`);
  }
  return { worst, high };
}
