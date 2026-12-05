import { VOLCANO_DEN } from './volcanoDen.js';
import { ICE_DEN } from './iceDen.js';
import { planVolcanoDen, planIceDen } from './denPlans.js';

/**
 * Ceiling spikes. While a den's lord fights hunters in its chamber it shakes the roof and brings spikes down
 * from it: Volcanum drops stalactites of obsidian, the Ravenous Snow Yeti King drops icicles. A circle marks
 * each one, it falls, it shatters on the floor, and a hunter still inside the circle is hurt. Below half health
 * the lord calls them more often, and more at once. The first spike for each hunter falls where they are heading.
 *
 * World 1 runs them (server/world.js `tickCeilingSpikes`): it picks each volley from the lord's state and the
 * hunters in the chamber, tells every hunter nearby (`ceiling_spikes`), and judges the hits itself, through the
 * same path as the lord's own blows. Every screen draws the same spikes in the same places at the same moment
 * (src/world/volcanoSpikes.js); no browser rolls a volley of its own.
 */
export const CEILING_SPIKES = {
  radius: 1.8,
  warn: 1.4,
  fall: 0.45,
  from: 26,
  dmg: 9,
  knock: 9,
  rest: 2.4,
  cooldown: [7, 10],
  enragedCooldown: [4.5, 6.5],
  count: [3, 4],
  enragedCount: [5, 6],
  reach: 34,
  firstDelay: 3,
  /** Seconds between one spike of a volley and the next. */
  stagger: 0.16,
  /** How far ahead of a running hunter the first spike lands, in seconds of their run. */
  lead: 0.7,
  /** A hunter higher than this above the floor (mid-leap) is over the spike as it shatters. */
  headroom: 2.5,
  /** One more spike for every hunter past the first, up to this many in a volley. */
  maxCount: 8,
};

const C = CEILING_SPIKES;

/** The dens whose roof can fall, and who calls it down. */
export const CEILING_DENS = {
  volcano: { boss: 'volcanum', area: VOLCANO_DEN.chamber, floor: VOLCANO_DEN.floor, plan: planVolcanoDen, blocked: 'lava' },
  ice: { boss: 'yetiking', area: ICE_DEN.hall, floor: ICE_DEN.floor, plan: planIceDen, blocked: 'deep' },
};

/** The den whose roof this lord brings down, or null. */
export function ceilingOf(bossType) {
  for (const [kind, d] of Object.entries(CEILING_DENS)) if (d.boss === bossType) return kind;
  return null;
}

const walkers = {};
const BOUNDS = { volcano: VOLCANO_DEN, ice: ICE_DEN };

/** Open ground in the den, from the same floor plan the den is built from (no lava, no crevasse, no wall). */
export function ceilingGround(kind) {
  if (walkers[kind]) return walkers[kind];
  const d = CEILING_DENS[kind];
  const V = BOUNDS[kind];
  if (!d) return null;
  const plan = d.plan();
  const blocked = plan[d.blocked];
  const walkable = (x, z) => {
    const lx = Math.floor(x - V.ox);
    const lz = Math.floor(z - V.oz);
    if (lx < 0 || lz < 0 || lx >= V.w || lz >= V.d) return false;
    const i = lz * V.w + lx;
    return plan.open[i] === 1 && blocked[i] === 0;
  };
  walkers[kind] = { walkable };
  return walkers[kind];
}

/** True while (x, z) is inside the lord's chamber, where the roof can fall on a hunter. */
export function inCeilingChamber(kind, x, z) {
  const A = CEILING_DENS[kind]?.area;
  return !!A && Math.hypot(x - A.x, z - A.z) < A.r + 1;
}

/** Where a volley falls for one hunter: one ahead of them, the rest scattered around them on open ground, never on the lord. */
export function spikeTargets(den, P, lead, boss, n, rng = Math.random) {
  return volleyTargets(den, [{ x: P.x, z: P.z, lead }], boss, n, rng);
}

/**
 * Where a volley falls for every hunter in the chamber: first one ahead of each hunter (where they are heading),
 * then the rest scattered around them in turn, all on open ground, never within 4 of the lord, and spaced so there
 * is room to dodge.
 */
export function volleyTargets(den, hunters, boss, n, rng = Math.random) {
  const out = [];
  const ok = (x, z) => den.walkable(x, z)
    && Math.hypot(x - boss.x, z - boss.z) > 4
    && out.every((q) => Math.hypot(q.x - x, q.z - z) > 2.6);
  for (const P of hunters) {
    if (out.length >= n) break;
    const ax = P.x + (P.lead?.x || 0);
    const az = P.z + (P.lead?.z || 0);
    if (ok(ax, az)) out.push({ x: ax, z: az });
    else if (ok(P.x, P.z)) out.push({ x: P.x, z: P.z });
  }
  for (let tries = 0; tries < 60 * Math.max(1, hunters.length) && out.length < n && hunters.length; tries++) {
    const P = hunters[tries % hunters.length];
    const a = rng() * Math.PI * 2;
    const r = 2.4 + rng() * 5.2;
    const x = P.x + Math.cos(a) * r;
    const z = P.z + Math.sin(a) * r;
    if (ok(x, z)) out.push({ x, z });
  }
  return out;
}

const pick = ([a, b], rng) => a + rng() * (b - a);
const r2 = (v) => Math.round(v * 100) / 100;

/** Below half health the lord calls them more often, and more at once. */
export function ceilingEnraged(boss) {
  return boss.hp < boss.maxHp * 0.5;
}

/** Seconds to the next volley. */
export function ceilingCooldown(boss, rng = Math.random) {
  return pick(ceilingEnraged(boss) ? C.enragedCooldown : C.cooldown, rng);
}

/**
 * Roll one volley: `hunters` are [{ x, z, lead: { x, z } }] in the chamber. Returns the spikes as
 * [{ x, z, delay, rot, scale }]: where each lands, how long after the roar its circle shows, and how its mesh is
 * turned and sized (so it looks the same on every screen too).
 */
export function rollVolley(kind, boss, hunters, rng = Math.random) {
  const ground = ceilingGround(kind);
  if (!ground || !hunters.length) return [];
  const base = Math.round(pick(ceilingEnraged(boss) ? C.enragedCount : C.count, rng));
  const n = Math.min(C.maxCount, base + hunters.length - 1);
  return volleyTargets(ground, hunters, boss, n, rng).map((q, k) => ({
    x: r2(q.x),
    z: r2(q.z),
    delay: r2(k * C.stagger),
    rot: r2(rng() * Math.PI * 2),
    scale: r2(0.9 + rng() * 0.5),
  }));
}

/** World 1 time (ms) a spike of a volley rolled at `at` shatters on the floor. */
export function spikeImpactAt(at, spike) {
  return at + (spike.delay + C.warn) * 1000;
}

/** True when the spike shattering at (spike.x, spike.z) catches a hunter standing at (x, y, z). */
export function underSpike(spike, x, y, z, floor) {
  return Math.hypot(x - spike.x, z - spike.z) < C.radius && (!Number.isFinite(y) || y < floor + C.headroom);
}

/** The volley on the wire: `[x, z, delay, rot, scale]` per spike. */
export function packVolley(spikes) {
  return spikes.map((s) => [s.x, s.z, s.delay, s.rot, s.scale]);
}

/**
 * A `ceiling_spikes` message as a screen may draw it, or null. Unknown dens, missing numbers, too many spikes,
 * spikes outside the den's own map and absurd delays are refused.
 */
export function cleanVolley(msg) {
  const kind = typeof msg?.den === 'string' && CEILING_DENS[msg.den] ? msg.den : null;
  const at = Number(msg?.at);
  if (!kind || !Number.isFinite(at) || !Array.isArray(msg.s) || !msg.s.length || msg.s.length > C.maxCount) return null;
  const V = BOUNDS[kind];
  const spikes = [];
  for (const row of msg.s) {
    if (!Array.isArray(row) || row.length !== 5 || !row.every((v) => Number.isFinite(Number(v)))) return null;
    const [x, z, delay, rot, scale] = row.map(Number);
    if (x < V.ox || z < V.oz || x >= V.ox + V.w || z >= V.oz + V.d) return null;
    if (delay < 0 || delay > 2 || scale < 0.5 || scale > 2) return null;
    spikes.push({ x, z, delay, rot, scale });
  }
  return { id: msg.id == null ? null : String(msg.id), den: kind, at, spikes };
}
