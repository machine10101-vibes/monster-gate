import { CAS_TILE } from '../data/casindora.js';
import { buildFishCrates, buildMooringLine, buildPierPiece, buildPotStack, buildRopeCoil, buildRowboat, pierLamps } from './windwardModels.js';

/**
 * Casindora's landings: a jetty laid from the shared pier pieces out over the sea or a lake, at whatever angle the
 * shore lies, with a rowboat made fast alongside and goods on the planks. The deck is told to the stream
 * (ctx.deck), so hunters walk on the boards; it leaves with its tile.
 */

export const JETTY = { piece: 4, count: 3, wid: 3, rise: 0.8 };
const LEN = JETTY.piece * JETTY.count;
/** How far the landward end is let into the shore. */
const ROOT = 3;

/**
 * Landings that stand away from their village, on the nearest shore: continent cells to start from and the way to
 * the water. Gullhaven's houses stand inland; its jetty is down on the cove.
 */
export const COVE_LANDINGS = [{ id: 'gullhaven', X: 18.66 * CAS_TILE, Z: 3.86 * CAS_TILE, a: 0, reach: 40 }];

const made = new Map();
const once = (key, make) => {
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
};

/** A jetty length on the 0.1 m waterline grid of its models, built once each. */
function piece(waterline, opts) {
  const w = Math.round(waterline * 10) / 10;
  return once(`${w}|${JSON.stringify(opts)}`, () => buildPierPiece({ len: JETTY.piece, wid: JETTY.wid, drop: 3.6, waterline: w, ...opts }));
}

/**
 * The best place for a jetty near (lx, lz): the direction whose shore is nearest and has open water under the whole
 * length and width of the jetty beyond it. Returns the shoreline point, the way out and the water level, or null.
 */
export function jettySite(o, lx, lz, { from, to, angles = 48, a0 = 0, spread = Math.PI * 2 }) {
  const wet = (x, z) => o.inTile(x, z) && (o.data.kind[o.idx(x, z)] === 1 || o.data.kind[o.idx(x, z)] === 2);
  let best = null;
  for (let k = 0; k < angles; k++) {
    const a = a0 + (angles > 1 ? (k / angles) * spread : 0);
    const ux = Math.cos(a), uz = Math.sin(a);
    for (let d = from; d < to && (!best || d < best.d); d++) {
      const x = lx + ux * d, z = lz + uz * d;
      if (!o.inTile(x, z)) break;
      if (!wet(x, z)) continue;
      let open = true;
      for (let t = 2; open && t <= LEN - ROOT + 3; t++) for (const s of [-4, -2, 0, 2, 4]) if (!wet(x + ux * t - uz * s, z + uz * t + ux * s)) { open = false; break; }
      if (open) best = { x, z, a, d, w: o.data.water[o.idx(x, z)] };
      break;
    }
  }
  return best;
}

/**
 * Lay a jetty whose planks start ROOT m back from the shoreline point `site`. `boat`: the side the rowboat lies on
 * (-1 or 1, 0 for none) and `scheme` its paint. Returns its record { id, x, z, a, w, y, len }.
 */
export function layJetty(o, id, site, { boat = 1, scheme = 'plain', seed = 1 } = {}) {
  const ux = Math.cos(site.a), uz = Math.sin(site.a);
  // Along the jetty (t) and across it (s, to the right looking out), in tile cells.
  const X = (t, s = 0) => site.x + ux * (t - ROOT) - uz * s;
  const Z = (t, s = 0) => site.z + uz * (t - ROOT) + ux * s;
  const shore = o.yAt(X(0), Z(0));
  const y = Math.min(site.w + 1.4, Math.max(site.w + JETTY.rise, shore + 0.1));
  const waterline = site.w - y;
  const rot = -site.a;
  const P = JETTY.piece;
  const hz = JETTY.wid / 2;
  const at = [
    { shore: true, seed: seed + 3 },
    boat ? { berth: boat, tie: [true, true], seed: seed + 5 } : { seed: seed + 5, bird: 1 },
    { head: true, seed: seed + 7 },
  ];
  const lights = [];
  at.forEach((opts, i) => {
    const t = P * (i + 0.5);
    o.put(piece(waterline, opts), X(t), Z(t), rot, 1, { y });
    // One light for each pair of lamps, between them.
    const [lamp] = pierLamps({ len: P, wid: JETTY.wid, ...opts });
    if (lamp) lights.push({ x: o.WX + X(t + lamp[0]), y: y + lamp[1], z: o.WZ + Z(t + lamp[0]), color: 0xffc766 });
  });
  for (let t = -2; t <= LEN + 1; t += 2) o.claim(X(t), Z(t), 2.5);
  const goods = (parts, t, s, turn, r) => {
    o.put(parts, X(t, s), Z(t, s), rot + turn, 1, { y });
    if (r) o.ctx.circle(o.WX + X(t, s), o.WZ + Z(t, s), r);
  };
  const free = boat ? -boat : 1;
  goods(once('crates', () => buildFishCrates(4)), P * 1.45, free * 0.85, 0.15, 0.55);
  goods(once('pots', () => buildPotStack(6)), P * 0.95, free * 0.95, Math.PI / 2, 0.6);
  goods(once('coil', () => buildRopeCoil(5)), LEN - 1.4, free * 0.7, 0, 0);
  if (boat) {
    // The rowboat lies along the berth, bow to sea, a line from each bollard to her stem and stern.
    const bt = P * 1.5, bs = boat * (hz + 1.35);
    o.put(once(`boat|${scheme}`, () => buildRowboat({ scale: 1.2, seed: 21, scheme })), X(bt, bs), Z(bt, bs), rot, 1, { y: site.w });
    for (const e of [-1, 1]) {
      const from = [bt + e * 1.6, boat * (hz - 0.3)], to = [bt + e * 2.1, bs - boat * 0.2];
      const run = Math.hypot(to[0] - from[0], to[1] - from[1]), rise = site.w + 0.45 - y - 0.25;
      // The line's own angle, in the jetty's frame, then turned with it.
      o.put(once(`line|${run.toFixed(1)}|${rise.toFixed(1)}`, () => buildMooringLine(run, rise, 0.12)), X(...from), Z(...from), rot - Math.atan2(to[1] - from[1], to[0] - from[0]), 1, { y: y + 0.25 });
    }
  }
  const jetty = { id, x: o.WX + X(0), z: o.WZ + Z(0), a: site.a, w: site.w, y, len: LEN, hw: hz, lights };
  o.ctx.deck?.(jetty);
  return jetty;
}

/** Lay the cove landings of one tile: its corner is at continent cell (X0, Z0). */
export function dressCoveLandings(o, X0, Z0) {
  for (const c of COVE_LANDINGS) {
    const lx = c.X - X0, lz = c.Z - Z0;
    if (!o.inTile(lx, lz)) continue;
    const site = jettySite(o, lx, lz, { from: 0, to: c.reach, angles: 1, a0: c.a });
    if (site) layJetty(o, c.id, site, { boat: 1, scheme: 'sky', seed: 9 });
  }
}

/** The deck of a jetty under a world point, or null. */
export function jettyFloor(jetties, x, z) {
  for (const j of jetties) {
    const ox = x - j.x, oz = z - j.z;
    if (Math.abs(ox) > j.len + 2 || Math.abs(oz) > j.len + 2) continue;
    const ux = Math.cos(j.a), uz = Math.sin(j.a);
    const t = ox * ux + oz * uz, s = -ox * uz + oz * ux;
    // Kept a hand inside the rope rails, and short of the rail across the head.
    if (t >= 0 && t <= j.len - 0.75 && Math.abs(s) <= j.hw - 0.05) return j.y;
  }
  return null;
}

