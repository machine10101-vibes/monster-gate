/**
 * How a body on the swordsman's rig (src/entities/pirateAI.js: pirates, elves, dwarves, giants, demons, tomb guards and
 * the kings) carries a blow from one pose to the next.
 *
 * A stroke is not every joint turning at once. The hips and the back go first, the shoulder follows, the elbow opens
 * after it, and the wrist, with the weapon's weight on it, comes round last and fastest. It is on its mark at 0, the
 * moment World 1 lands the blow (src/entities/blow.js), runs a little past it, and settles.
 */
const BODY = new Set(['lean', 'twist', 'roll', 'crouch', 'll', 'lr', 'kl', 'kr']);
const FORE = new Set(['re', 'le']);
const BLADE = new Set(['rb', 'rr']);
const HEAD = new Set(['hx', 'hy']);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => u * u * (3 - 2 * u);
const over = (a, b, k) => {
  const out = {};
  for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
};

/** How long before the blow lands the weapon starts down: a heavy one takes longer. */
export const SWING = 0.17;

/**
 * How much of each pose shows, `s` seconds from the moment the blow lands (`wind` seconds after it began to be wound
 * up): a function of the part of the body ('body', 'head', 'arm', 'fore', 'blade') that gives the shares of the stance
 * he keeps between blows, of the top of the windup and of where the stroke leaves him.
 *
 * `swing` seconds of stroke, `past` how far past the mark the weapon carries, `hold` how long he stays down in it,
 * `back` how long he takes to come up again (0: he is left where the stroke ended), and `late` how long after the mark
 * the stroke has run its length: a cut across is in the middle of its path as it lands, not at the end of it.
 */
export function strokeAt(s, wind, { swing = SWING, past = 0.14, hold = 0.24, back = 0.5, late = 0.035 } = {}) {
  s -= late;
  wind += late;
  const lead = Math.min(swing, wind * 0.45);
  if (s < -lead) {
    const u = clamp((s + wind) / Math.max(1e-3, wind - lead), 0, 1);
    // First a small gather the wrong way (the knees give, the weapon dips), then up; and it goes on creeping back at
    // the top, so he is never quite still.
    const dip = u < 0.24 ? Math.sin((u / 0.24) * Math.PI) * 0.09 : 0;
    const up = smooth(clamp((u - 0.1) / 0.62, 0, 1)) * (1 + 0.05 * clamp((u - 0.72) / 0.28, 0, 1));
    return (part) => (part === 'head' ? [1 - up, up, 0] : [1 - up - dip, up, dip]);
  }
  if (s < hold) {
    const u = (s + lead) / lead;
    // After the mark the weapon's weight drags the arm on past it, and the body rocks after them and comes to rest.
    const t = Math.max(0, s);
    const ring = t > 0 ? Math.exp(-t * 11) * Math.sin(t * 26) * past : 0;
    return (part) => {
      let v;
      if (part === 'body') v = 1 - Math.pow(1 - clamp(u * 1.3, 0, 1), 2.2) + ring * 0.6;
      else if (part === 'head') v = smooth(clamp(u * 1.2, 0, 1)) + ring * 0.6;
      else if (part === 'blade') v = 0.9 * Math.pow(clamp((u - 0.18) / 0.82, 0, 1), 2.3) + 0.1 * clamp(t / 0.045, 0, 1) + ring * 1.25;
      else if (part === 'fore') v = Math.pow(clamp((u - 0.08) / 0.92, 0, 1), 1.9) + ring;
      else v = Math.pow(clamp(u, 0, 1), 1.45) + ring;
      return [-0.05 * (1 - v), 1.05 * (1 - v), v];
    };
  }
  if (!back) return () => [0, 0, 1];
  // Coming up: the legs and the back first, the arm after, and the weapon dragged up last.
  const u = clamp((s - hold) / back, 0, 1);
  return (part) => {
    const v = part === 'body' || part === 'head' ? smooth(clamp(u * 1.25, 0, 1)) : part === 'blade' ? smooth(clamp((u - 0.22) / 0.78, 0, 1)) : smooth(clamp((u - 0.1) / 0.9, 0, 1));
    return [v, 0, 1 - v];
  };
}

const partOf = (k) => (BODY.has(k) ? 'body' : HEAD.has(k) ? 'head' : BLADE.has(k) ? 'blade' : FORE.has(k) ? 'fore' : 'arm');

/** The stroke on the swordsman's rig, from `stand` by `coil` to `end`. */
export function swingPose(stand, coil, end, s, wind, how = {}) {
  const share = strokeAt(s, wind, how);
  const out = {};
  for (const k of Object.keys(stand)) {
    const [a, b, c] = share(partOf(k));
    out[k] = stand[k] * a + coil[k] * b + end[k] * c;
  }
  // The knees give as he starts to gather it.
  out.crouch += Math.sin(clamp((s + wind) / Math.max(0.05, wind * 0.3), 0, 1) * Math.PI) * 0.07;
  return out;
}

/** How each kind of boss's attack is swung (src/entities/areaBossAI.js names the kinds). */
const HOWS = {
  slam: { swing: 0.26, past: 0.09, hold: 0.42 },
  sweep: { swing: 0.3, late: 0.15, past: 0.14, hold: 0.3 },
  rush: { swing: 0.18, past: 0.05, late: 0.02 },
  stomp: { swing: 0.2, past: 0.08, hold: 0.4 },
  cast: { swing: 0.14, past: 0.16, late: 0.02, hold: 0.4 },
  // The courts of Hollowmere and the Loomdeep (src/entities/greatBossAI.js): both hands across, a turn on the spot, a
  // long point, an arm like a whip, and what is hauled up out of the floor.
  rake: { swing: 0.24, late: 0.1, past: 0.16, hold: 0.32 },
  whirl: { swing: 0.22, late: 0, past: 0.04 },
  thrust: { swing: 0.16, late: 0.01, past: 0.07, hold: 0.38 },
  lash: { swing: 0.2, late: 0.03, past: 0.2, hold: 0.32 },
  raise: { swing: 0.24, late: 0.02, past: 0.08, hold: 0.5 },
};

/**
 * Where a boss is in an attack, for the two functions above: World 1's word of it, or his own state's clock (`bt`
 * seconds into it) where nothing else drives him. `info` has the attack's `wind` and `strike` seconds and his `state`.
 */
export function attackClock(told, s, { state, bt, wind, strike }) {
  if (told) return [s, told.wind];
  return [state === 'wind' ? Math.min(-1e-4, bt - wind) : state === 'hit' ? bt : strike + bt, wind];
}
export const howOf = (kind, strike = 0.5) => {
  const h = HOWS[kind] || HOWS.cast;
  // What carries him forward, or round, is held for as long as he goes; the rest are held as long as the blow lasts, at most.
  return { ...h, hold: kind === 'rush' || kind === 'whirl' ? strike : Math.min(Math.max(h.hold, strike * 0.8), 0.75), back: 0.6 };
};

/** How far round he is in a whirl, `s` seconds from the moment it lands: twice, and he is already turning as it does. */
export function turning(s, strike) {
  const off = 0.2;
  return -smooth(clamp((s + off) / (off + strike * 0.92), 0, 1)) * Math.PI * 4;
}

/**
 * A shot or a thrown spell: drawn up to the aim early, held there breathing while it gathers, let go at 0 with a kick
 * that dies away.
 */
export function castPose(stand, aim, kick, s, wind, { hold = 0.4, back = 0.55 } = {}) {
  if (s < 0) {
    const u = clamp((s + wind) / wind, 0, 1);
    const up = smooth(clamp(u / 0.42, 0, 1));
    const out = over(stand, aim, up);
    // It draws back a little as it is about to go, and trembles with what it holds.
    const pull = smooth(clamp((u - 0.6) / 0.4, 0, 1));
    out.lean += (aim.lean - kick.lean) * 0.35 * pull;
    out.crouch += 0.05 * pull;
    out.lx += Math.sin(s * 47) * 0.012 * pull;
    out.le += -0.22 * pull;
    return out;
  }
  if (s < hold) {
    const k = Math.exp(-s * 7) * clamp(s / 0.035, 0, 1);
    return over(aim, kick, k * 1.15);
  }
  return over(aim, stand, smooth(clamp((s - hold) / back, 0, 1)));
}
