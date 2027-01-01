/**
 * The sea crossing as numbers: how far the ship has sailed at each moment, how the swell lifts it, what the
 * crossing is called at each stage, and where the camera stands. No drawing here (src/world/voyageStage.js draws).
 */

/** Each crossing: its ports, its ship, how long it takes (seconds) and how much sea is sailed (metres). */
export const VOYAGE_PLANS = {
  falenstine: { from: 'pirateShore', to: 'falenstine', fromName: 'Pirate Shore', toName: 'Falenstine', vessel: 'galleon', seconds: 28, length: 560 },
  noreldin: { from: 'falenstine', to: 'pirateShore', fromName: 'Falenstine', toName: 'Pirate Shore', vessel: 'galleon', seconds: 28, length: 560 },
  gidra: { from: 'windward', to: 'hydra', fromName: 'Windward Haven', toName: 'Gidra', vessel: 'cutter', seconds: 26, length: 520 },
  gidra_return: { from: 'hydra', to: 'windward', fromName: 'Gidra', toName: 'Windward Haven', vessel: 'cutter', seconds: 26, length: 520 },
  fishing_charter: { from: 'windward', to: 'grounds', fromName: 'Windward Haven', toName: 'Fishing Grounds', vessel: 'cutter', seconds: 10, length: 230 },
  fishing_return: { from: 'grounds', to: 'windward', fromName: 'Fishing Grounds', toName: 'Windward Haven', vessel: 'cutter', seconds: 10, length: 230 },
};

export const planOf = (dest) => VOYAGE_PLANS[dest] || null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

/** Share of the crossing spent getting under way, and the same again coming in. */
const RAMP = 0.2;

/**
 * Share of the distance sailed (0..1) at share `u` of the time (0..1): the ship gathers way from the dock,
 * holds its speed over open sea and slows into the harbor. Never goes backwards.
 */
export function sailed(u) {
  const t = clamp01(u);
  const cruise = 1 / (1 - RAMP);
  if (t < RAMP) return (cruise * t * t) / (2 * RAMP);
  if (t > 1 - RAMP) {
    const r = 1 - t;
    return 1 - (cruise * r * r) / (2 * RAMP);
  }
  return cruise * (t - RAMP / 2);
}

/** Speed as a share of cruising speed (0..1) at share `u` of the time. */
export function sailSpeed(u) {
  const t = clamp01(u);
  if (t < RAMP) return t / RAMP;
  if (t > 1 - RAMP) return (1 - t) / RAMP;
  return 1;
}

/**
 * Height of the sea at a point and time. The scene's water (its shader carries the same sum) and the ship riding
 * it both use this, so the hull sits in the swell it is drawn on.
 */
export const SWELL = [
  { kx: 0.105, kz: 0.062, w: 1.05, a: 0.34, p: 0 },
  { kx: 0.047, kz: -0.168, w: 1.6, a: 0.2, p: 1.3 },
  { kx: 0.31, kz: -0.23, w: 2.5, a: 0.085, p: 4 },
];

export function swellAt(x, z, t) {
  let h = 0;
  for (const s of SWELL) h += s.a * Math.sin(s.kx * x + s.kz * z + s.w * t + s.p);
  return h;
}

/**
 * How a hull of a given length and beam sits in the swell at sea position (x, 0): its lift, its pitch (bow up
 * positive) and its roll, taken from the water under bow, stern and both sides.
 */
export function hullMotion(x, t, len, beam) {
  const bow = swellAt(x + len * 0.4, 0, t);
  const stern = swellAt(x - len * 0.4, 0, t);
  const port = swellAt(x, -beam * 0.5, t);
  const star = swellAt(x, beam * 0.5, t);
  return {
    heave: (bow + stern + port + star) / 4,
    pitch: Math.atan2(bow - stern, len * 0.8) * 0.75,
    roll: Math.atan2(star - port, beam) * 0.6,
  };
}

/** What the crossing is called at each stage, for the line over the progress bar. */
export function voyagePhase(u, plan) {
  const t = clamp01(u);
  const from = plan?.fromName || 'the dock';
  const to = plan?.toName || 'port';
  if (t < 0.1) return { id: 'cast', label: `Casting off from ${from}` };
  if (t < 0.3) return { id: 'leave', label: `${from} falls astern` };
  if (t < 0.68) return { id: 'sea', label: 'Under full sail on the open sea' };
  if (t < 0.9) return { id: 'sight', label: `${to} in sight` };
  if (t < 1) return { id: 'land', label: `Coming alongside at ${to}` };
  return { id: 'done', label: 'Landfall' };
}

/**
 * The camera through the crossing. Angles are in degrees round the ship (0 dead ahead, 90 off the starboard
 * beam, 180 dead astern); `el` is its height angle, `dist` metres from the point it looks at, `lead` how far
 * ahead of the ship's middle that point lies and `up` how high above the waterline.
 */
const SHOTS = [
  { u: 0, az: 40, el: 12, dist: 74, lead: -4, up: 8 },
  { u: 0.2, az: 96, el: 9, dist: 68, lead: 0, up: 9 },
  { u: 0.42, az: 134, el: 19, dist: 78, lead: 2, up: 9 },
  { u: 0.6, az: 112, el: 13, dist: 58, lead: 4, up: 8 },
  { u: 0.8, az: 146, el: 21, dist: 88, lead: 10, up: 9 },
  { u: 1, az: 118, el: 14, dist: 76, lead: 4, up: 8 },
];

export function cameraShot(u) {
  const t = clamp01(u);
  let i = 0;
  while (i < SHOTS.length - 2 && SHOTS[i + 1].u <= t) i += 1;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const k = smooth(clamp01((t - a.u) / (b.u - a.u)));
  const mix = (key) => a[key] + (b[key] - a[key]) * k;
  return { az: mix('az'), el: mix('el'), dist: mix('dist'), lead: mix('lead'), up: mix('up') };
}
