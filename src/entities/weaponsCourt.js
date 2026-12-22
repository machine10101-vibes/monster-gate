/**
 * The rare drops of the Sunless Court, the dark elves' court under the sea: ten weapons, five from each of its two
 * lords.
 *
 * Vael, the Shadowguard, is the captain of the guard, and his are a guard's issue: night-glass, which is black and
 * has no shine in it, with a thread of violet light where it cuts, fittings of dull silver worked into crescent
 * moons, violet stones and the violet plume of his helm.
 *
 * Prince Noctyr's are royal and a tier richer: eclipse glass with a violet fire round the edge, the black sun (a
 * disc with no shine at all and a ring of violet fire round its rim), bright silver spines like the points of his
 * crown, and black velvet shot with violet.
 */
import { J, lerp, clamp01, shade, mix, hash3, vnoise, sweep, curve, tube, bowShape } from './monsterKit.js';
import { HILT, prof, gem } from './greatswordKit.js';
import { SHAFT } from './staffKit.js';

const P = {
  // Night-glass is dark indigo, not black: against the bag's own dark ground a true black blade cannot be seen.
  glass: 0x2a2542, glassLo: 0x1b1830, glassHi: 0x3f3963, glassEdge: 0x5d5398, heat: 0x43297a,
  void: 0x050409, voidHi: 0x0d0b14,
  silver: 0x8c92a8, silverLo: 0x5c6178, silverHi: 0xb4b9cc, glint: 0xd6daea, white: 0xf2f3fb,
  glow: 0x9a5cff, glowLo: 0x7c3cf0, hot: 0xe0c8ff, ember: 0x6a3fb0, deep: 0x3a1f66,
  plumeLo: 0x3a1f66, plume: 0x53309a, plumeHi: 0x6a3fb0, plumeTip: 0x9470dc,
  silk: 0x2a2440, silkLo: 0x1b172c, silkHi: 0x463e68,
  velvet: 0x271f40, velvetLo: 0x18142a, thread: 0x7446c4,
  horn: 0x2c2940, hornLo: 0x1c1a2c, hornHi: 0x4c4770,
  wood: 0x2c2940, woodLo: 0x1e1b2e, woodHi: 0x403a5a,
  string: 0xa9a3c4, stringLit: 0xb07cff,
};

/** The Sunless Court theme for the shared weapon builders (hammer grips, shield and book bases). */
export const COURT_THEME = {
  wrap: P.silk, wrapLo: P.silkLo, wrapHi: P.silkHi, blade: P.glass, edge: 0xb07cff, dark: P.glassLo,
  guard: P.silver, guardHi: P.glint, glow: P.glow, glow2: P.hot, wood: P.wood, string: 0xc8a8ff,
  membrane: P.deep, membraneHi: P.ember, claw: 0xb0b6c8, horn: P.silver, hornDark: 0x555a6c,
};

const TAU = Math.PI * 2;
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((n) => n / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A line one voxel thick through pts, every voxel joined to the next face to face, so the thin end of a spine or
 * a strand of plume never breaks into loose specks. paint(t, x, y, z) colours it for t 0 -> 1 along the line.
 */
function line(c, pts, paint) {
  let last = null;
  pts.forEach((p, i) => {
    const cell = p.map(Math.floor);
    const steps = [];
    if (last) for (let k = 0; k < 3; k++) if (last[k] !== cell[k]) { last = last.slice(); last[k] = cell[k]; steps.push(last); }
    if (!steps.length) steps.push(cell);
    last = cell;
    for (const q of steps) if (!c.has(q[0], q[1], q[2])) c.set(q[0], q[1], q[2], paint(i / Math.max(1, pts.length - 1), q[0], q[1], q[2]));
  });
}

/** Drop any voxel that is not joined, face to face, to the grip at the origin. */
function tidy(c) {
  const key = (x, y, z) => x + 512 + 1024 * (y + 512 + 1024 * (z + 512));
  const seen = new Set([key(0, 0, 0)]);
  const todo = [[0, 0, 0]];
  while (todo.length) {
    const [x, y, z] = todo.pop();
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const k = key(x + dx, y + dy, z + dz);
      if (seen.has(k) || !c.has(x + dx, y + dy, z + dz)) continue;
      seen.add(k);
      todo.push([x + dx, y + dy, z + dz]);
    }
  }
  c.each((x, y, z) => { if (!seen.has(key(x, y, z))) c.clear(x, y, z); });
  return c;
}

/* ------------------------------ materials ------------------------------ */

/** Night-glass: black with no shine, broken into broad flat facets, one barely lighter than the next. */
function nightGlass(x, y, z, seed = 5000) {
  const f = Math.floor((x * 1.3 + z * 0.42) / 5) + Math.floor((z * 0.9 - x * 0.8) / 9) * 3;
  const h = hash3(f, 0, 0, seed);
  return J(h > 0.7 ? P.glassHi : h < 0.3 ? P.glassLo : P.glass, x, y, z, seed + 1, 0.015);
}

/** Silver, brushed: `bright` 0 is the guard's dull issue, 1 the polished silver of the Prince's crown. */
function silver(x, y, z, seed = 5010, bright = 0) {
  const n = vnoise(x * 0.5, y * 0.5, z * 0.5, seed);
  const col = n > 0.62 ? P.silverHi : n < 0.32 ? P.silverLo : P.silver;
  return J(bright ? mix(col, P.glint, bright * 0.6) : col, x, y, z, seed + 1, 0.03);
}

/** A voxel of the violet thread that runs down a night-glass edge: a brighter bead every few voxels. */
const thread = (z, every = 6) => ({ c: ((z % every) + every) % every === 0 ? P.hot : P.glow, g: true });

/** A voxel of violet fire: violet, deeper in places, white-hot in flecks. */
const fire = (x, y, z, seed = 5020) => {
  const h = hash3(x, y, z, seed);
  return { c: h > 0.88 ? P.hot : h > 0.5 ? P.glow : P.glowLo, g: true };
};

/** Black silk cord wound up a grip: two tones of black, a little lighter on the lit side. */
const silk = (seed = 5030) => (x, y, z) => {
  const ang = Math.atan2(y + 0.5, x + 0.5);
  const turn = Math.floor(z * 0.55 + ang * 1.05) & 1;
  return J(turn ? P.silkLo : x + y >= 0 ? P.silkHi : P.silk, x, y, z, seed, 0.04);
};

/** Black velvet shot with violet: threads of violet crossing on the bias. */
const velvet = (seed = 5040) => (x, y, z) => {
  const k = Math.round((Math.atan2(y + 0.5, x + 0.5) / Math.PI) * 5);
  const m = (v) => ((v % 5) + 5) % 5;
  if (m(z + k) === 0) return J(P.thread, x, y, z, seed, 0.05);
  if (m(z - k) === 0) return J(P.deep, x, y, z, seed + 1, 0.05);
  return J(x + y >= 0 ? P.velvet : P.velvetLo, x, y, z, seed + 2, 0.05);
};

/** A night-glass grip wound in silver wire. */
const wired = (seed = 5050) => (x, y, z) => (((z % 3) + 3) % 3 === 0 ? silver(x, y, z, seed, 0.3) : J(x + y >= 0 ? P.glassHi : P.glassLo, x, y, z, seed + 1, 0.03));

/** A grip from z0 to z1 with a silver ferrule at each end. */
function gripRod(K, c, z0, z1, r, wrap, seed = 5060, bright = 0) {
  K.rod(c, z0, z1, r, wrap);
  for (const z of [z0, z1]) K.rod(c, z, z, r + 0.45, (x, y, zz) => silver(x, y, zz, seed, bright));
}

/* ------------------------------- fittings ------------------------------ */

/**
 * A crescent moon of silver. `m` is the middle of the line between its horns, `out` points from there to the
 * belly of the moon and `side` along that line; the horns stand `half` either side of m, the belly bulges `bulge`
 * from it and is `thick` across. The moon is `th` thick through its flat at the belly and thins to the horns.
 */
function crescent(c, m, out, side, half, bulge, thick, o = {}) {
  const { th = 1.2, seed = 5070, bright = 0 } = o;
  const a = norm(out);
  const b = norm(side);
  const n = cross(a, b);
  const R = (half * half + bulge * bulge) / (2 * bulge);
  const h2 = bulge - thick;
  const r2 = (half * half + h2 * h2) / (2 * h2);
  const ca = bulge - R;
  const ci = h2 - r2;
  const lim = Math.ceil(Math.max(R, half) + bulge) + 1;
  for (let z = Math.floor(m[2] - lim); z <= m[2] + lim; z++)
    for (let y = Math.floor(m[1] - lim); y <= m[1] + lim; y++)
      for (let x = Math.floor(m[0] - lim); x <= m[0] + lim; x++) {
        const q = [x + 0.5 - m[0], y + 0.5 - m[1], z + 0.5 - m[2]];
        const pa = dot(q, a);
        const pb = dot(q, b);
        if (pa < 0) continue;
        const ro = Math.hypot(pa - ca, pb);
        const ri = Math.hypot(pa - ci, pb);
        if (ro > R || ri < r2) continue;
        const depth = Math.min(R - ro, ri - r2);
        if (Math.abs(dot(q, n)) > Math.max(0.55, Math.min(th, 0.55 + depth * 0.9))) continue;
        // Bright along the outer rim, shadowed in the hollow.
        const col = R - ro < 1 ? J(bright ? P.glint : P.silverHi, x, y, z, seed, 0.03) : ri - r2 < 0.9 ? J(P.silverLo, x, y, z, seed + 1, 0.03) : silver(x, y, z, seed + 2, bright);
        c.set(x, y, z, col);
      }
}

/** A silver spine from p along dir, bowing by `bow` over its length: grey at the root and white at the point. */
function spine(c, p, dir, len, r = 1.1, o = {}) {
  const { bow = [0, 0, 0], seed = 5080, r1 = 0.55 } = o;
  const d = norm(dir);
  const pts = curve((s) => [p[0] + d[0] * len * s + bow[0] * s * s, p[1] + d[1] * len * s + bow[1] * s * s, p[2] + d[2] * len * s + bow[2] * s * s], len);
  const paint = (s, x, y, z) => {
    if (s > 0.78) return J(P.white, x, y, z, seed, 0.02);
    if (s > 0.45) return J(P.glint, x, y, z, seed, 0.025);
    return silver(x, y, z, seed + 1, s < 0.12 ? 0 : 0.6);
  };
  tube(c, pts, (s) => lerp(r, r1, s ** 0.85), (s, q, x, y, z) => paint(s, x, y, z));
  line(c, pts, paint);
}

/** A violet plume from p along dir: a tuft of soft strands, dark at the binding and pale at the tips. */
function plume(c, p, dir, len, o = {}) {
  const { n = 8, spread = 0.42, curl = [0, 0, 0], seed = 5090, r = 1 } = o;
  const d = norm(dir);
  const u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const v = cross(d, u);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + hash3(i, 0, 0, seed) * 0.8;
    const sp = i === 0 ? 0 : spread * (0.45 + hash3(i, 1, 0, seed) * 0.75);
    const L = len * (i === 0 ? 1 : 0.6 + hash3(i, 2, 0, seed) * 0.4);
    const h = [0, 1, 2].map((k) => d[k] + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * sp);
    const pts = curve((t) => [0, 1, 2].map((k) => p[k] + h[k] * L * t + curl[k] * L * t * t), L);
    const paint = (t, x, y, z) => J(t > 0.82 ? P.plumeTip : t > 0.5 ? P.plumeHi : t > 0.18 ? P.plume : P.plumeLo, x, y, z, seed + 3 + i, 0.06);
    tube(c, pts, (t) => lerp(r, 0.6, t), (t, q, x, y, z) => paint(t, x, y, z));
    line(c, pts, paint);
  }
}

/**
 * The black sun: a lens of glass with no shine in it, R across, lying square to `n` ([0, 1, 0] for a disc on the
 * flat of a blade, [1, 0, 0] for one in the plane of a bow), and a ring of violet fire round its rim that throws
 * tongues outward, each trailing round the rim the same way. `keep(x, y, z)` may refuse a tongue voxel.
 */
function blackSun(c, p, R, o = {}) {
  const { n = [0, 1, 0], th = Math.max(1, R * 0.32), ring = 1.3, tongues = Math.round(R * 2.4), reach = R * 0.5, swirl = 0.55, seed = 5100, keep = null } = o;
  const u = n[1] ? [1, 0, 0] : [0, 1, 0];
  const cu = dot(p, u);
  const cn = Math.floor(dot(p, n));
  const cz = p[2];
  const at = (i, j, k) => [u[0] * i + n[0] * j, u[1] * i + n[1] * j, k];
  const lim = Math.ceil(R + ring) + 1;
  for (let k = Math.floor(cz - lim); k <= cz + lim; k++)
    for (let i = Math.floor(cu - lim); i <= cu + lim; i++) {
      const r = Math.hypot(i + 0.5 - cu, k + 0.5 - cz);
      if (r > R + ring) continue;
      if (r > R) {
        const h = Math.max(1, Math.round(th * 0.55));
        for (let j = -h; j < h; j++) {
          const q = at(i, cn + j, k);
          c.set(q[0], q[1], q[2], fire(i, j, k, seed).c, true);
        }
        continue;
      }
      const h = Math.max(1, Math.round(th * Math.sqrt(1 - (r / R) ** 2) + 0.35));
      for (let j = -h; j < h; j++) {
        const q = at(i, cn + j, k);
        c.set(q[0], q[1], q[2], r > R - 1.1 ? P.voidHi : P.void);
      }
    }
  for (let t = 0; t < tongues; t++) {
    const a0 = (t / tongues) * TAU + hash3(t, 0, 0, seed + 1) * 0.35;
    const len = reach * (0.3 + hash3(t, 1, 0, seed + 2) ** 1.5);
    let last = null;
    for (let s = 0; s <= len; s += 0.45) {
      const f = s / Math.max(1, reach);
      const a = a0 + swirl * f;
      const r = R + ring - 0.5 + s;
      const cell = [Math.floor(cu + Math.cos(a) * r), Math.floor(cz + Math.sin(a) * r)];
      // A step on the diagonal takes the corner too, so a tongue is all one piece.
      const steps = last && last[0] !== cell[0] && last[1] !== cell[1] ? [[last[0], cell[1]], cell] : [cell];
      last = cell;
      for (const [i, k] of steps) {
        const q = at(i, cn - (t & 1), k);
        if (c.has(q[0], q[1], q[2]) || (keep && !keep(q[0], q[1], q[2]))) continue;
        c.set(q[0], q[1], q[2], f < 0.28 ? P.glow : f < 0.62 ? P.ember : P.deep, true);
      }
    }
  }
}

/**
 * Violet fire licking off the edge of a blade drawn by sweep(): right(t) and left(t) are its half-widths and
 * bend(t) its centreline. Tongues stand up to `reach` voxels off each edge in `sides` and lean toward the point.
 */
function edgeFire(c, o) {
  const { z0, z1, right, left = right, bend = () => 0, sides = [-1, 1], reach = 2.6, from = 0.03, to = 1, lean = 0.7, seed = 5110 } = o;
  const span = z1 - z0;
  for (const s of sides)
    for (let z = Math.ceil(z0 + from * span); z <= z0 + to * span; z++) {
      const t = (z - z0) / span;
      const ex = bend(t) + s * (s > 0 ? right(t) : left(t));
      const first = s > 0 ? Math.floor(ex - 0.5) + 1 : Math.ceil(ex - 0.5) - 1;
      const nz = vnoise(z * 0.4, s * 3.7, 0.5, seed);
      const h = Math.round(reach * clamp01((nz - 0.3) / 0.55) ** 1.3 * (1 - 0.35 * t));
      for (let k = 0; k < h; k++) {
        const x = first + s * k;
        const zz = z + Math.round(k * lean);
        for (const y of k === 0 ? [-1, 0] : [(z & 1) - 1]) {
          // A tongue leans as it climbs: fill under each step so it stays one piece.
          if (k > 0 && !c.has(x - s, y, zz)) c.set(x - s, y, zz, k === 1 ? P.glow : P.ember, true);
          if (!c.has(x, y, zz)) c.set(x, y, zz, k === 0 ? P.glow : k === 1 ? P.ember : P.deep, true);
        }
      }
    }
}

/** The last lick of fire off the point of a blade that ends near (0, z1). */
function tipFire(c, z1) {
  for (let z = z1; z > z1 - 4; z--)
    for (const x of [0, -1]) {
      if (!c.has(x, 0, z)) continue;
      c.set(x, 0, z + 1, P.glow, true);
      c.set(x, 0, z + 2, P.ember, true);
      return;
    }
}

/** A violet stone at p, r across: lit from inside, white at the heart. */
function stone(K, c, p, r) {
  K.ball(c, p[0], p[1], p[2], r, (x, y, z, d) => (d < 0.45 ? P.hot : (x + y + z) & 1 ? P.glow : mix(P.glow, P.ember, 0.5)), true);
}

/* --------------------------- Vael, the Shadowguard --------------------------- */

/**
 * Shadowguard Sabre: a single curved edge of night-glass with a thread of violet along the cut, a knuckle bow of
 * dull silver worked into a crescent moon and a short violet plume hanging from the pommel.
 */
function vaelSaber(K) {
  const c = K.ctx();
  gripRod(K, c, -6, 10, 2, silk(5200), 5201);
  // A backswept silver cap for a pommel, the plume bound under it.
  K.ball(c, -0.6, 0, -8, 2.9, (x, y, z) => silver(x, y, z, 5202), false, 1, 0.85);
  K.rod(c, -10, -10, 1.6, (x, y, z) => J(P.plumeLo, x, y, z, 5203, 0.04));
  plume(c, [-0.8, 0, -10], [-0.3, 0, -1], 13, { n: 9, spread: 0.5, curl: [-0.3, 0, 0.1], seed: 5204, r: 1.1 });
  // The guard: an oval plate, and the knuckle bow a crescent moon with its horns at the guard and the pommel.
  K.rod(c, 10, 11, 3.5, (x, y, z) => silver(x, y, z, 5205));
  K.ball(c, -3.6, 0, 10.5, 1.9, (x, y, z) => silver(x, y, z, 5206, 0.3));
  crescent(c, [-1, 0, 2.2], [1, 0, 0], [0, 0, 1], 8.4, 13, 4, { th: 1.4, seed: 5207 });
  const z0 = 12, z1 = 97;
  const right = (t) => (t < 0.74 ? 4.3 + t * 1.1 : 5.11 * (1 - ((t - 0.74) / 0.26) ** 1.7)) + 0.4;
  const left = (t) => (t < 0.86 ? 2.6 : 2.6 * (1 - ((t - 0.86) / 0.14) ** 1.2)) + 0.3;
  const bend = (t) => -11 * t ** 2.1;
  sweep(c, {
    z0, z1, right, left, bend, thick: (t) => Math.round(lerp(4, 2, t)),
    paint: ({ t, u, side, ed, x, y, z, top, bot }) => {
      // A collar of dull silver where the blade leaves the guard.
      if (t < 0.045) return z === z0 + 2 ? J(P.silverLo, x, y, z, 5208, 0.03) : silver(x, y, z, 5208);
      if (side > 0 && ed < 1.1) return thread(z);
      if (side > 0 && ed < 2.3) return J(P.glassEdge, x, y, z, 5209, 0.03);
      if (side > 0 && ed < 3.6 && (top || bot)) return J(P.glassHi, x, y, z, 5209, 0.03);
      if (side < 0 && ed < 1) return J(P.glassHi, x, y, z, 5210, 0.03);
      // A narrow fuller under the back.
      if (side < 0 && u > 0.25 && u < 0.62 && (top || bot) && t > 0.07 && t < 0.66) return J(P.glassLo, x, y, z, 5211, 0.02);
      const col = nightGlass(x, y, z, 5212);
      return top || bot ? col : shade(col, 0.8);
    },
  });
  return tidy(c).done();
}

/**
 * Veilkeeper: a long straight blade of night-glass, its fuller a line of violet light, between quillons of dull
 * silver that end in crescent moons. A violet stone sits in the cross and the grip is bound in black silk.
 */
function vaelGreatsword(K) {
  const c = K.ctx();
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, silk(5220));
  for (const z of [HILT.grip0, HILT.grip1, HILT.riser, HILT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => silver(x, y, zz, 5221));
  // The pommel: a collar and a crescent moon hung horns down.
  K.rod(c, HILT.pommel - 1, HILT.pommel, 3, (x, y, z) => silver(x, y, z, 5222));
  crescent(c, [0, 0, HILT.pommel - 9], [0, 0, 1], [1, 0, 0], 5, 7.6, 3.6, { th: 1.6, seed: 5223 });
  // The cross: a boss with the stone in it, straight quillons and a moon at the end of each, horns out.
  const gz = HILT.guard + 2.5;
  K.ball(c, 0, 0, gz, 4.2, (x, y, z) => silver(x, y, z, 5224), false, 0.72, 0.8);
  for (const s of [-1, 1]) {
    tube(c, curve((t) => [s * (2 + t * 9), 0, gz], 10), (t) => lerp(2.2, 1.6, t), (t, d, x, y, z) => (Math.floor(t * 10) % 4 === 3 ? J(P.silverLo, x, y, z, 5225, 0.03) : silver(x, y, z, 5225)), false, 0.85);
    const h = norm([s * 0.8, 0, 0.6]);
    crescent(c, [s * 10.5 + h[0] * 6.4, 0, gz + h[2] * 6.4], [-h[0], 0, -h[2]], [h[2], 0, -h[0]], 5, 6.6, 3.3, { th: 1.5, seed: 5226 + s });
  }
  gem(c, 0, gz, 2.4, { core: P.hot, mid: P.glow, rim: P.ember, glint: P.white }, { bezel: P.silverHi });
  const z0 = HILT.blade, z1 = 126;
  const w = (t) => (t < 0.8 ? lerp(5.6, 4.4, t / 0.8) : 4.4 * (1 - ((t - 0.8) / 0.2) ** 1.6)) + 0.4;
  sweep(c, {
    z0, z1, right: w, left: w, thick: (t) => Math.round(lerp(6, 3, t)),
    paint: ({ t, u, side, ed, x, y, z, top, bot }) => {
      // A silver collar at the root, cut with a line.
      if (t < 0.05) return z === z0 + 3 ? J(P.silverLo, x, y, z, 5228, 0.03) : silver(x, y, z, 5228);
      if (ed < 1.05) return J(P.glassEdge, x, y, z, 5229, 0.03);
      // The fuller: a line of violet light between two dark lips.
      if ((top || bot) && t < 0.74) {
        if (u < 0.19) return thread(z, 8);
        if (u < 0.38) return J(P.glassLo, x, y, z, 5230, 0.02);
      }
      if (ed < 3.2 && (top || bot)) return J(side > 0 ? P.glassHi : P.glass, x, y, z, 5231, 0.03);
      const col = nightGlass(x, y, z, 5232);
      return top || bot ? col : shade(col, 0.8);
    },
  });
  return tidy(c).done();
}

/**
 * Duskwatch Bow: a short recurve of black horn, each limb capped in a silver crescent, a violet stone above and
 * below the grip and a tuft of violet plume tied at the upper nock.
 */
function vaelShortbow(K) {
  const L = 31;
  const limbZ = (a) => -Math.round(13 * a ** 1.5) + (a > 0.7 ? Math.round(((a - 0.7) / 0.3) ** 1.3 * 6) : 0);
  const wrap = silk(5240);
  return bowShape(K, {
    L, grip: 5,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 2.6 : a < 0.32 ? 2.8 : lerp(2.7, 1.5, (a - 0.32) / 0.68), dz: g || a < 0.72 ? 4 : 3 }),
    paint: ({ a, x, y, z, k, dz, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return wrap(x, z, ay);
      if (ay === 5 || ay === 10) return silver(x, ay, z, 5241);
      // Black horn: growth rings across the limb, a paler stripe down its back.
      if (k === dz - 1 && a > 0.34) return J(ay % 4 === 0 ? P.hornLo : P.hornHi, x, ay, z, 5242, 0.04);
      return J(ay % 4 === 0 ? P.hornHi : x >= 0 ? P.horn : P.hornLo, x, ay, z, 5243, 0.04);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        // The cap: a crescent standing on the nock, horns forward and out.
        const h = norm([0, dir * 0.62, 0.78]);
        const tip = [0, dir * (L - 0.5), limbZ(1) + 0.5];
        crescent(c, [0, tip[1] + h[1] * 5.2, tip[2] + h[2] * 5.2], [0, -h[1], -h[2]], [0, h[2], -h[1]], 4.4, 6, 3, { th: 1.4, seed: 5244 + dir });
        // The stone, showing on both sides of the riser in a silver ring.
        const sy = dir * 7.5, sz = limbZ(7.5 / L) + 0.5;
        for (let z = -3; z <= 3; z++) for (let y = -3; y <= 3; y++) {
          const d = Math.hypot(y, z);
          if (d > 2.7) continue;
          for (const x of [-4, 3]) c.set(x, sy + y, sz + z, d < 1.9 ? (d < 0.9 ? P.hot : P.glow) : silver(x, y, z, 5246), d < 1.9);
        }
      }
      // The plume tied under the upper nock.
      for (const x of [-2, -1, 0, 1]) for (let z = -1; z <= 1; z++) c.set(x, L - 4, limbZ((L - 4) / L) + z, J(P.plumeHi, x, 0, z, 5247, 0.05));
      plume(c, [0, L - 4.5, limbZ((L - 4) / L) + 1.5], [0, -0.55, 0.6], 11, { n: 8, spread: 0.45, curl: [0, -0.45, -0.1], seed: 5248, r: 0.95 });
      tidy(c);
    },
    string: { color: P.string, glow: false },
  });
}

/**
 * Veilglass Wand: a slim rod of night-glass, silver wire winding down its grip, and at the tip a silver crescent
 * cradling a violet stone that burns like a small cold star.
 */
function vaelWand(K) {
  const c = K.ctx();
  for (let z = -6; z <= 46; z++) {
    const r = z <= 14 ? 1.7 : lerp(1.5, 1.15, (z - 14) / 32);
    K.rod(c, z, z, r, (x, y, zz) => {
      const f = hash3(Math.floor((zz + x * 2) / 5), 0, 0, 5260);
      return J(f > 0.6 ? P.glassHi : x + y >= 0 ? P.glass : P.glassLo, x, y, zz, 5261, 0.02);
    });
  }
  // Silver wire, three turns to the hand's breadth, from the pommel to a ferrule above the grip.
  for (let i = 0; i <= 420; i++) {
    const z = -5 + (i / 420) * 19;
    const a = z * 0.95;
    c.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, z, J(i % 7 === 0 ? P.glint : P.silverHi, i, 0, 0, 5262, 0.04));
  }
  for (const z of [-6, 15, 30]) K.rod(c, z, z, 2.2, (x, y, zz) => silver(x, y, zz, 5263));
  K.ball(c, 0, 0, -8, 2.5, (x, y, z) => silver(x, y, z, 5264), false, 0.9);
  stone(K, c, [0, 0, -10.2], 1.3);
  // The socket and the crescent, horns up.
  for (let z = 44; z <= 48; z++) K.rod(c, z, z, lerp(1.7, 2.6, (z - 44) / 4), (x, y, zz) => silver(x, y, zz, 5265));
  crescent(c, [0, 0, 59.5], [0, 0, -1], [1, 0, 0], 5, 11.5, 4, { th: 1.5, seed: 5266 });
  // The star: a stone lit from inside, rays standing off it.
  K.ball(c, 0, 0, 55.2, 3.5, (x, y, z, d) => (d < 0.5 ? P.hot : d < 0.8 ? P.glow : (x + y + z) & 1 ? P.glow : P.ember), true);
  for (let k = 0; k < 4; k++) {
    c.set(0, 0, 58.7 + k, k < 2 ? P.hot : P.glow, true);
    if (k < 3) for (const s of [-1, 1]) c.set(0, s * (3.5 + k), 55, k < 1 ? P.hot : P.glow, true);
  }
  return tidy(c).done();
}

/**
 * Nightglass Stiletto: a needle of night-glass ground to three edges with a violet thread down each, a small
 * crescent of dull silver for a guard and a violet stone in the pommel.
 */
function vaelDagger(K) {
  const c = K.ctx();
  gripRod(K, c, -5, 8, 1.8, wired(5280), 5281);
  // The pommel: a silver cup with the stone standing out of it between four prongs.
  K.rod(c, -7, -6, 2.5, (x, y, z) => silver(x, y, z, 5282));
  stone(K, c, [0, 0, -9.3], 2.4);
  for (const [x, y] of [[-3, -1], [2, -1], [-1, -3], [-1, 2], [-3, 0], [2, 0], [0, -3], [0, 2]]) for (let z = -9; z <= -8; z++) c.set(x, y, z, J(P.silverHi, x, y, z, 5283, 0.03));
  // The guard: a crescent, horns toward the point.
  K.rod(c, 9, 10, 2.4, (x, y, z) => silver(x, y, z, 5284));
  crescent(c, [0, 0, 14.6], [0, 0, -1], [1, 0, 0], 7.4, 5.6, 3, { th: 1.3, seed: 5285 });
  // The blade: a needle of three flats meeting in three edges, one of them leading, a thread of violet down each.
  const z0 = 10, z1 = 52;
  const edges = [0, TAU / 3, -TAU / 3].map((a) => [Math.cos(a), Math.sin(a)]);
  const flats = [TAU / 6, TAU / 2, -TAU / 6].map((a) => [Math.cos(a), Math.sin(a)]);
  const tones = [P.glassHi, P.glassLo, P.glass];
  for (let z = z0; z <= z1; z++) {
    const t = (z - z0) / (z1 - z0);
    const R = lerp(5.4, 1.2, t ** 0.9);
    const face = (px, py) => {
      const out = flats.map(([fx, fy]) => px * fx + py * fy);
      const k = out.indexOf(Math.max(...out));
      return out[k] <= R / 2 + 0.3 || Math.hypot(px, py) <= 0.8 ? k : -1;
    };
    for (let y = -6; y <= 5; y++)
      for (let x = -6; x <= 5; x++) {
        const px = x + 0.5, py = y + 0.5;
        const f = face(px, py);
        if (f < 0) continue;
        // The last voxel out along each edge carries the thread; the three meet in the point.
        const lit = t > 0.94 || edges.some(([ex, ey]) => px * ex + py * ey > 0 && Math.abs(px * ey - py * ex) < 0.75 && face(px + ex, py + ey) < 0);
        if (lit) c.set(x, y, z, thread(z, 7).c, true);
        else c.set(x, y, z, J((z + f * 3) % 11 === 0 ? P.glassEdge : tones[f], x, y, z, 5286, 0.03));
      }
  }
  for (let z = z1 + 1; z <= z1 + 2; z++) c.set(0, 0, z, P.hot, true);
  // A silver collar round the root of the blade.
  K.rod(c, 11, 12, 2.2, (x, y, z) => silver(x, y, z, 5287, 0.3));
  return tidy(c).done();
}

/* ------------------------------ Prince Noctyr ------------------------------ */

/**
 * Paint for a blade of eclipse glass: violet fire along the edges in `sides`, and down the middle either a ridge
 * or, between the two fractions of its length in `fuller`, a channel of pure black.
 */
function eclipse(sides, seed, o = {}) {
  const { fuller = null, burn = 1.25, heat = 2.4 } = o;
  return ({ t, u, side, ed, x, y, z, top, bot }) => {
    const burns = sides.includes(side);
    if (burns && ed < burn) return fire(x, y, z, seed);
    if (burns && ed < heat) return J(P.heat, x, y, z, seed + 1, 0.04);
    if (!burns && ed < 1) return J(P.glassEdge, x, y, z, seed + 2, 0.03);
    if (top || bot) {
      if (fuller && t > fuller[0] && t < fuller[1]) {
        if (u < 0.17) return P.void;
        if (u < 0.33) return J(P.glassHi, x, y, z, seed + 3, 0.03);
      } else if (!fuller && u < 0.24) return J(P.glassHi, x, y, z, seed + 3, 0.03);
    }
    const col = nightGlass(x, y, z, seed + 4);
    return top || bot ? col : shade(col, 0.8);
  };
}

/**
 * Twin Eclipses (one of the pair): a leaf blade of eclipse glass with violet fire round every edge, a guard of
 * silver spines like half the Prince's crown and a black sun in the pommel.
 */
function noctyrDual(K) {
  const c = K.ctx();
  gripRod(K, c, -4, 8, 1.8, velvet(5300), 5301, 1);
  // The pommel: the black sun on a silver neck.
  K.rod(c, -6, -5, 1.5, (x, y, z) => silver(x, y, z, 5302, 1));
  blackSun(c, [0, 0, -9.5], 3.2, { th: 1.5, ring: 1.2, tongues: 9, reach: 1.7, seed: 5303 });
  // The guard: half a crown, a band bowed toward the point with spines standing off it, tallest at the ends.
  for (const s of [-1, 1]) {
    tube(c, curve((t) => [s * (1 + t * 9.2), 0, 9.6 + t * t * 2.5], 10), (t) => lerp(1.9, 1.5, t), (t, d, x, y, z) => silver(x, y, z, 5304, 1), false, 0.9);
    spine(c, [s * 4.4, 0, 10.4], [s * 0.08, 0, 1], 5, 1.25, { seed: 5305 });
    spine(c, [s * 7.3, 0, 11.2], [s * 0.2, 0, 1], 7.5, 1.4, { seed: 5306, bow: [s * 0.6, 0, 0] });
    spine(c, [s * 10.2, 0, 12], [s * 0.32, 0, 1], 10.5, 1.55, { seed: 5307, bow: [s * 1.2, 0, 0.5] });
  }
  for (const s of [-1, 1]) spine(c, [0, s * 1.6, 10], [0, s * 0.45, 1], 5, 1.1, { seed: 5308 });
  const z0 = 10, z1 = 60;
  const w = prof([0, 2.6], [0.16, 2.6], [0.52, 6.2, 0.8], [0.7, 5.6], [1, 0.3, 1.5]);
  sweep(c, { z0, z1, right: w, left: w, thick: (t) => Math.round(lerp(4, 2, t)), paint: eclipse([-1, 1], 5310, { burn: 1.1, heat: 1.9 }) });
  edgeFire(c, { z0, z1, right: w, from: 0.2, reach: 2.6, seed: 5311 });
  tipFire(c, z1);
  return tidy(c).done();
}

/**
 * Nightfall, the Dark Prince's own sword: a tall night-black blade with a violet edge that burns from the cross to
 * the point, a black sun ringed in violet fire at the heart of the hilt, and quillons of silver spines swept
 * forward like his crown.
 */
function noctyrGreatsword(K) {
  const c = K.ctx();
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, velvet(5320));
  for (const z of [HILT.grip0, HILT.grip1, HILT.riser, HILT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => silver(x, y, zz, 5321, 1));
  // The pommel: a silver knop with two spines swept back from it and a violet stone at the butt.
  K.ball(c, 0, 0, HILT.pommel - 3, 3.3, (x, y, z) => silver(x, y, z, 5322, 1), false, 1.1);
  for (const s of [-1, 1]) spine(c, [s * 2.2, 0, HILT.pommel - 3], [s * 0.75, 0, -1], 7, 1.2, { seed: 5323, bow: [s * -1.2, 0, -1] });
  stone(K, c, [0, 0, HILT.pommel - 7.2], 1.7);
  const z0 = HILT.blade, z1 = 128;
  const w = prof([0, 5.4], [0.1, 5.1], [0.6, 6.5], [0.8, 5.6], [1, 0.3, 1.5]);
  sweep(c, { z0, z1, right: w, left: w, thick: (t) => Math.round(lerp(6, 3, t)), paint: eclipse([-1, 1], 5330, { fuller: [0.1, 0.66] }) });
  edgeFire(c, { z0, z1, right: w, from: 0.1, reach: 3.6, seed: 5331 });
  tipFire(c, z1);
  // The crown: a band bowed toward the point, three spines standing forward off each arm, tallest at the ends.
  const sz = HILT.guard + 4;
  const arm = (s) => (t) => [s * (3 + t * 11), 0, sz - 1.5 + t * t * 5];
  for (const s of [-1, 1]) {
    tube(c, curve(arm(s), 16), (t) => lerp(2.7, 1.9, t), (t, d, x, y, z) => (Math.floor(t * 16) % 5 === 4 ? J(P.silverLo, x, y, z, 5332, 0.03) : silver(x, y, z, 5332, 1)), false, 0.9);
    spine(c, arm(s)(0.33), [s * 0.05, 0, 1], 6.5, 1.5, { seed: 5333, bow: [s * 0.4, 0, 0] });
    spine(c, arm(s)(0.66), [s * 0.14, 0, 1], 9.5, 1.7, { seed: 5334, bow: [s * 0.8, 0, 0.5] });
    spine(c, arm(s)(1), [s * 0.24, 0, 1], 13, 1.95, { seed: 5335, bow: [s * 1.2, 0, 1.5] });
  }
  // The black sun at the heart of the hilt, standing proud of both flats; no flame reaches down into the fist.
  K.rod(c, HILT.guard, HILT.guard + 1, 3.3, (x, y, z) => silver(x, y, z, 5337, 1));
  blackSun(c, [0, 0, sz], 5.6, { th: 3.6, ring: 1.4, tongues: 16, reach: 3.4, seed: 5338, keep: (x, y, z) => z > 5 });
  return tidy(c).done();
}

/**
 * Sunless Longbow: tall limbs of black wood inlaid with silver, each ending in a spray of silver spines, a black
 * sun ringed in violet fire set in the grip, and a string that is a thread of violet light.
 */
function noctyrBow(K) {
  const L = 49;
  const limbZ = (a) => -Math.round(22 * a ** 1.6) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.3 * 8) : 0);
  const wrap = velvet(5350);
  return bowShape(K, {
    L, grip: 6,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 2.8 : a < 0.26 ? 3 : lerp(2.8, 1.5, (a - 0.26) / 0.74), dz: g ? 4 : a < 0.26 ? 5 : a < 0.62 ? 4 : 3 }),
    paint: ({ a, x, y, z, k, dz, grip: g, hw }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return wrap(x, z, ay);
      if (ay === 6 || ay === 12 || a > 0.95) return silver(x, ay, z, 5351, 1);
      const face = Math.abs(x + 0.5) > hw - 1;
      // The inlay: a line of silver dashes down each side of the limb and studs down its back.
      if (face && k === (dz >> 1) && a > 0.27 && ay % 6 < 4) return ay % 6 === 0 ? J(P.white, x, ay, z, 5352, 0.02) : silver(x, ay, z, 5353, 1);
      if (k === dz - 1 && !face && ay % 5 === 2 && a > 0.27 && a < 0.92) return J(P.glint, x, ay, z, 5354, 0.03);
      const g2 = Math.sin(x * 1.9 + z * 0.8 + ay * 0.13);
      return J(g2 > 0.6 ? P.woodHi : g2 < -0.5 ? P.woodLo : P.wood, x, ay, z, 5355, 0.04);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        // The spray: spines fanned in the plane of the bow, two more standing out of it.
        const tip = [0, dir * (L - 1), limbZ(1) + 0.5];
        for (const [a, len] of [[-0.95, 5.5], [-0.5, 7.5], [0, 10], [0.5, 7.5], [0.95, 5.5]]) {
          const th = 0.75 + a;
          spine(c, tip, [0, dir * Math.cos(th), Math.sin(th)], len, 1.15, { seed: 5356 });
        }
        for (const s of [-1, 1]) spine(c, tip, [s * 0.55, dir * 0.6, 0.6], 4.5, 0.85, { seed: 5357 });
      }
      // The black sun in the grip, lying in the plane of the bow so it looks out of both sides.
      blackSun(c, [0, 0, 0.5], 5, { n: [1, 0, 0], th: 3.6, ring: 1.3, tongues: 14, reach: 2.8, seed: 5358 });
      tidy(c);
    },
    string: { color: P.stringLit, glow: true },
  });
}

/**
 * Staff of the Black Sun: black wood banded in silver, and at its head a crown of silver spines holding the black
 * sun, a disc with no shine in it at all and a violet fire running round its edge.
 */
function noctyrStaff(K) {
  const c = K.ctx();
  K.rod(c, SHAFT.foot, 92, 2, (x, y, z) => {
    const g = Math.sin(x * 1.9 + y * 1.1 + z * 0.13);
    return J(g > 0.6 ? P.woodHi : g < -0.5 ? P.woodLo : x + y >= 0 ? P.wood : shade(P.wood, 0.85), x, y, z, 5370, 0.04);
  });
  K.rod(c, SHAFT.grip0, SHAFT.grip1, 2.3, velvet(5371));
  for (const z of [SHAFT.grip0, SHAFT.grip1, SHAFT.riser, SHAFT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => silver(x, y, zz, 5372, 1));
  // Bands of silver up the shaft, each pair with a line of violet between.
  for (const z of [40, 54, 68]) {
    for (const k of [0, 2]) K.rod(c, z + k, z + k, 2.5, (x, y, zz) => silver(x, y, zz, 5373, 1));
    K.rod(c, z + 1, z + 1, 2.3, (x, y, zz) => J(P.ember, x, y, zz, 5374, 0.05));
  }
  // The foot: a silver shoe drawn to a point.
  for (let z = SHAFT.foot - 3; z <= SHAFT.foot + 3; z++) K.rod(c, z, z, z < SHAFT.foot ? lerp(0.8, 2.3, (z - SHAFT.foot + 3) / 3) : 2.5, (x, y, zz) => silver(x, y, zz, 5375, 1));
  // The collar: a silver socket flaring to the band of the crown, a violet bead between each pair of spines.
  for (let z = SHAFT.collar - 4; z <= 93; z++) {
    const f = (z - SHAFT.collar + 4) / 13;
    K.rod(c, z, z, lerp(2.6, 4.6, f ** 1.6), (x, y, zz) => (zz === 91 ? J(P.silverLo, x, y, zz, 5376, 0.03) : silver(x, y, zz, 5376, 1)));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    c.set(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 89, P.glow, true);
  }
  const sun = [0, 0, 113];
  const R = 9.5;
  // The crown: two tall spines up either side of the sun, lesser ones fanned between, and two claws that hold its faces.
  for (const s of [-1, 1]) {
    tube(c, curve((t) => [s * (3.5 + 11 * Math.sin(t * Math.PI * 0.6) ** 0.9), 0, 92 + t * 34], 40), (t) => lerp(2, 0.45, t ** 0.9), (t, d, x, y, z) => (t > 0.8 ? J(P.white, x, y, z, 5377, 0.02) : t > 0.5 ? J(P.glint, x, y, z, 5377, 0.025) : silver(x, y, z, 5378, 1)));
    // Points standing off the outside of each tall spine, as round the band of his crown.
    [[0.2, 6], [0.4, 5], [0.6, 4]].forEach(([t, len]) => spine(c, [s * (3.5 + 11 * Math.sin(t * Math.PI * 0.6) ** 0.9), 0, 92 + t * 34], [s * 0.85, 0, 1], len, 1.1, { seed: 5379 }));
    for (const u of [-1, 1]) spine(c, [s * 2.8, u * 2.8, 92], [s * 0.7, u * 0.75, 1], 9, 1.15, { seed: 5380, bow: [0, u * -1.5, 2] });
    tube(c, curve((t) => [0, s * (3.4 + 2.6 * Math.sin(t * Math.PI) - t * 0.8), 92 + t * 14], 16), (t) => lerp(1.3, 0.6, t), (t, d, x, y, z) => (t > 0.75 ? J(P.white, x, y, z, 5381, 0.02) : silver(x, y, z, 5381, 1)));
  }
  // A stem from the socket to the rim of the sun.
  for (let z = 93; z <= sun[2] - R + 1; z++) K.rod(c, z, z, lerp(2.4, 1.5, (z - 93) / 10), (x, y, zz) => silver(x, y, zz, 5382, 1));
  blackSun(c, sun, R, { th: 3.2, ring: 1.6, tongues: 26, reach: 5.2, swirl: 0.7, seed: 5383 });
  return tidy(c).done();
}

/**
 * Courtblade of Noctyr: a narrow duelling blade of eclipse glass with a violet fire on its edge, a swept guard of
 * silver wire set with a small black sun, and a grip of black velvet shot with violet.
 */
function noctyrBlade(K) {
  const c = K.ctx();
  gripRod(K, c, -6, 10, 1.9, velvet(5400), 5401, 1);
  // The pommel: a silver olive with a spine for a finial.
  K.ball(c, 0, 0, -8.6, 2.5, (x, y, z) => silver(x, y, z, 5402, 1), false, 1.25);
  spine(c, [0, 0, -11], [0, 0, -1], 4, 1, { seed: 5403 });
  const wire = (pts, r = 0.85, seed = 5404) => tube(c, pts, r, (t, d, x, y, z) => (hash3(x, y, z, seed) > 0.72 ? J(P.white, x, y, z, seed, 0.02) : silver(x, y, z, seed, 1)));
  // The swept guard: quillons bowed one toward the point and one toward the pommel, a knuckle bow, and two wires
  // swept from the cross out round the back of the hand to join it.
  const gz = 12.5;
  wire(curve((t) => [2 + t * 7, 0, gz + t * t * 5], 10), 1.1);
  wire(curve((t) => [-2 - t * 6.5, 0, gz - t * t * 4.5], 9), 1.1);
  K.ball(c, 9.3, 0, gz + 5.4, 1.4, (x, y, z) => J(P.white, x, y, z, 5405, 0.02));
  K.ball(c, -8.8, 0, gz - 4.8, 1.4, (x, y, z) => J(P.white, x, y, z, 5405, 0.02));
  const bow = (t) => [1.5 + 8 * Math.sin(Math.PI * (0.06 + t * 0.94)) ** 0.75, 0, lerp(gz - 1, -9, t)];
  wire(curve(bow, 28), 0.95);
  for (const s of [-1, 1]) {
    wire(curve((t) => { const e = bow(0.5); return [lerp(1.5, e[0], t), s * 5.4 * Math.sin(Math.PI * t) ** 0.8, lerp(gz - 0.5, e[2], t ** 1.2)]; }, 18), 0.8, 5406);
    wire(curve((t) => [lerp(5.5, -4.5, t), s * (1 + 3.6 * Math.sin(Math.PI * t)), gz + 2.5 + 2.5 * Math.sin(Math.PI * t)], 14), 0.75, 5407);
  }
  // The small black sun in the cross.
  K.rod(c, 10, 11, 2.7, (x, y, z) => silver(x, y, z, 5408, 1));
  blackSun(c, [0, 0, gz], 2.9, { th: 3, ring: 1.1, tongues: 8, reach: 1.6, seed: 5409, keep: (x, y, z) => z > 9 });
  const z0 = 15, z1 = 100;
  const right = (t) => (t < 0.8 ? lerp(3.3, 2.6, t / 0.8) : 2.6 * (1 - ((t - 0.8) / 0.2) ** 1.5)) + 0.3;
  const left = (t) => (t < 0.86 ? lerp(2.5, 1.9, t / 0.86) : 1.9 * (1 - ((t - 0.86) / 0.14) ** 1.3)) + 0.3;
  sweep(c, { z0, z1, right, left, thick: (t) => Math.round(lerp(4, 2, t)), paint: eclipse([1], 5410, { burn: 1.05, heat: 1.8 }) });
  edgeFire(c, { z0, z1, right, left, sides: [1], from: 0.06, reach: 2.4, seed: 5411 });
  tipFire(c, z1);
  return tidy(c).done();
}

export function courtWeapons(K) {
  return {
    vaelsaber: () => vaelSaber(K),
    vaelgreatsword: () => vaelGreatsword(K),
    vaelshortbow: () => vaelShortbow(K),
    vaelwand: () => vaelWand(K),
    vaeldagger: () => vaelDagger(K),
    noctyrdual: () => noctyrDual(K),
    noctyrgreatsword: () => noctyrGreatsword(K),
    noctyrbow: () => noctyrBow(K),
    noctyrstaff: () => noctyrStaff(K),
    noctyrblade: () => noctyrBlade(K),
  };
}
