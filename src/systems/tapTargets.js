/**
 * Clicking and tapping things in the world: everything a hunter can use answers a tap the way it answers a click.
 *
 * Creatures come first (targeting.js), then a slain body, a place to use (crates, portals, forges, stalls, chests,
 * campfires), then something to gather (gather.js clickTarget). A mouse click opens bodies with the right button.
 */

/** A tap on a place this near, but out of reach, says so. Farther off it is only a tap on the view. */
export const TAP_SEE_RANGE = 16;

/**
 * How a click ray passes an upright shape standing at (x, y, z), h tall: { gap, t }, the closest they come and how far
 * along the ray that is. `ray` is { origin, direction } with a direction of length 1.
 */
export function rayGap(ray, { x, y, z }, h) {
  const { origin: o, direction: d } = ray;
  const wx = o.x - x;
  const wy = o.y - y;
  const wz = o.z - z;
  const flat = 1 - d.y * d.y;
  const along = d.x * wx + d.y * wy + d.z * wz;
  // Closest point on the upright line to the ray, kept to the shape's height, then closest point on the ray to that.
  let up = flat > 1e-6 ? (wy - along * d.y) / flat : 0;
  up = Math.max(0, Math.min(h, up));
  const t = Math.max(0, up * d.y - along);
  return { gap: Math.hypot(wx + d.x * t, wy + d.y * t - up, wz + d.z * t), t };
}

/** The shape under the ray: `rows` are { x, y, z, h, r }. The most squarely hit wins, the nearer of two alike. */
export function shapeUnderRay(rows, ray) {
  let best = null;
  let bs = Infinity;
  for (const row of rows) {
    const { gap, t } = rayGap(ray, row, row.h);
    if (gap > row.r || t <= 0) continue;
    const score = gap / row.r + t * 0.02;
    if (score < bs) {
      bs = score;
      best = row;
    }
  }
  return best;
}

/** Every place here that F uses, each with where it is, what draws it (or its shape), its reach and what it opens. */
export function places(g) {
  const w = g.world;
  if (w.realm === 'colosseum') return [];
  const out = [];
  const add = (spot, reach, name, use, more = {}) => {
    if (spot) out.push({ x: spot.x, y: spot.y ?? 0, z: spot.z, reach, name, use, obj: spot.group || spot.obj || null, ...more });
  };
  if (w.realm === 'rift') {
    const chest = w.rift?.chest;
    if (chest?.ready && !chest.looted) add(chest, 2.4, 'the rift chest', () => g.lootRift());
    return out;
  }
  for (const s of g.gather?.fires || []) {
    if (s.life >= 2) add({ x: s.x, y: s.y, z: s.z }, 2.6, 'the campfire', () => g.openCooking(), { h: 0.9, r: 0.8 });
  }
  if (w.realm !== 'over') return out;
  for (const c of w.storageCrates?.() || []) add(c, 4.2, 'the storage crate', () => g.openStorage());
  for (const s of w.teleports || []) add(s, 4.2, s.name, () => g.attunePortal(s));
  for (const s of w.smelters || []) add(s, 4.2, s.name || 'the forge', () => g.useStation({ kind: 'smelt', spot: s }));
  for (const s of w.anvils || []) add(s, 4.2, s.name || 'the anvil', () => g.useStation({ kind: 'anvil', spot: s }));
  add(w.colosseumBoard, 4.2, 'the Colosseum board', () => g.openColosseumBoard());
  add(w.waygate, 3.6, 'the Waygate', () => g.openWaygate());
  // The stalls are built into their buildings, so they answer by shape.
  add(w.market, 3.4, "Dalla's Market", () => g.openMarket(), { obj: null, h: 2.2, r: 1.2 });
  for (const a of [w.alchemy, w.gilantreAlchemy, w.falenstine?.stations?.alchemy]) {
    add(a, 3.4, a?.name || "Lira's Alchemy", () => g.openAlchemy(), { obj: null, h: 1.6, r: 1.1 });
  }
  return out;
}

/** The place the ray lands on within `range` of the hunter, with `d`, how far off it is; or null. */
export function placeUnderRay(g, caster, range) {
  const P = g.player.pos;
  let best = null;
  for (const p of places(g)) {
    const d = Math.hypot(P.x - p.x, P.z - p.z);
    if (d > Math.max(p.reach, range)) continue;
    let t = null;
    if (p.obj) {
      if (p.obj.visible !== false) t = caster.intersectObject(p.obj, true)[0]?.distance ?? null;
    } else {
      const hit = rayGap(caster.ray, p, p.h);
      if (hit.gap <= p.r && hit.t > 0) t = hit.t;
    }
    if (t !== null && (!best || t < best.t)) best = { ...p, d, t };
  }
  return best;
}

/**
 * A left click (tap false) or a tap (tap true) on the view. Returns what answered: 'creature', 'body', 'place',
 * 'fish', 'node' or null. A left click on a crate, portal, forge, anvil or the board is answered by the attack click
 * (Game.clickStorage and the rest), and one on the stalls, the Waygate, a chest or a campfire by Game.clickPlace.
 */
export function pressWorld(g, x, y, tap) {
  const hit = g.targeting.pick(x, y);
  const take = () => {
    g.targeting.select(hit.kind, hit.ref);
    return 'creature';
  };
  // A living monster wins even on a near miss: in a fight the player means it, not the tree behind it.
  if (hit && (hit.direct || hit.kind === 'monster')) return take();
  if (!g.player.dead) {
    if (tap) {
      const body = g.pickBody(x, y);
      if (body) {
        g.openBody(body);
        return 'body';
      }
      const place = placeUnderRay(g, g.ray, TAP_SEE_RANGE);
      if (place) {
        if (place.d <= place.reach) place.use();
        else g.hud.toast(`Move closer to use ${place.name}.`, 1600);
        return 'place';
      }
    }
    // With a mouse the click that swings is the same click: in a fight it names no trees.
    const node = g.gather.clickTarget(g.ray.ray, { fishOnly: !tap && !!g.targeting.attackTarget() });
    if (node) return node;
  }
  return hit ? take() : null;
}

/**
 * Safari sends a click after a tap, to whatever is under the finger by then: a window the tap just opened. Drops that
 * one click, unless a new press has begun.
 */
export function dropGhostClick(win = window, ms = 450) {
  let timer = null;
  const off = () => {
    win.removeEventListener('click', stop, { capture: true });
    win.removeEventListener('pointerdown', off, { capture: true });
    clearTimeout(timer);
  };
  const stop = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    off();
  };
  win.addEventListener('click', stop, { capture: true });
  win.addEventListener('pointerdown', off, { capture: true });
  timer = setTimeout(off, ms);
}
