import { Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { hangForm } from '../formRig.js';
import { ell, path } from '../giantForm.js';
import { toneAt, vnoise } from './paint.js';
import { reachFor } from './puppet.js';

/**
 * What grows on everything that has lain long enough in the Bone Choir (src/entities/gidra/bone.js): branches of coral, barnacles, kelp, rotten cloth, and the
 * ribs of things. Shapes for the carving kit, written where they are on the whole body; and the paint that says how long it has been down there.
 */
/** More of what it is all made of, for the painters of src/entities/gidra/paint.js: wet black leather, oilskin, the skin of the drowned. */
export const MURK = [0x060708, 0x0e1112, 0x181c1c, 0x272d2b, 0x3c4440, 0x5a645c];
export const OIL = [0x100f08, 0x211d0e, 0x383015, 0x54481f, 0x766630, 0x9c8a4c];
export const DROWNED = [0x1e2822, 0x38463a, 0x566656, 0x788872, 0x9caa8e, 0xc2ccae];
export const ABYSS = [0x0a0709, 0x181014, 0x291b20, 0x3e2b30, 0x5a4244, 0x7e625e];
/** A tooth, a claw, a spine: dark at its root and pale to its point. */
export const pointed = (ramp, more = 0) => (q) => toneAt(ramp, 0.2 + 0.62 * (q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0.6) + q.ny * 0.08 + q.nx * 0.08 + more);
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const norm = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const frame = (d) => { const w = norm(d); const u = norm(cross(abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w)); return [u, cross(w, u), w]; };

/** A branch of coral at `p` along `d`, `len` high and `r` thick at its foot, forking into `n`; `seed` turns it. */
export function coral(tag, p, d, len, r, { n = 3, seed = 0, wide = 0.62 } = {}) {
  const [u, v, w] = frame(d);
  const at = (a, out, up) => p.map((c, i) => c + w[i] * up + (u[i] * cos(a) + v[i] * sin(a)) * out);
  const fork = len * 0.42;
  return [
    path(tag, [at(0, 0, -r), at(0, 0, fork)], r, r * 0.8, { hard: true }),
    ...Array.from({ length: n }, (_, i) => {
      const a = seed * 1.7 + (i / n) * TAU;
      const tall = len * (0.84 + 0.2 * sin(seed * 3 + i * 2.1));
      return path(tag, [at(a, 0, fork * (0.7 + 0.24 * (i % 2))), at(a, len * wide * 0.4, fork + (tall - fork) * 0.42), at(a + 0.3, len * wide * 0.52, tall)], r * 0.74, r * 0.5, { hard: true });
    }),
  ];
}

/** Barnacles: little broken cones with a hole in the top, `list` of [[x, y, z], [which way it stands], size]. */
export const barnacles = (tag, list) => list.map(([p, d, r]) => {
  const w = norm(d);
  const h = r * 1.15;
  return {
    tag, hard: true,
    d(x, y, z) {
      const [a, b, c] = [x - p[0], y - p[1], z - p[2]];
      const t = a * w[0] + b * w[1] + c * w[2];
      const far = sqrt(max(0, a * a + b * b + c * c - t * t));
      return max((far - r * (1 - 0.42 * max(0, t) / h)) * 0.9, -t - r, t - h, t > h * 0.45 ? r * 0.36 - far : -1);
    },
    along: (x, y, z) => ((x - p[0]) * w[0] + (y - p[1]) * w[1] + (z - p[2]) * w[2]) / h,
    mouth: (x, y, z) => { const c = [x - p[0], y - p[1], z - p[2]]; const t = c[0] * w[0] + c[1] * w[1] + c[2] * w[2]; return t > h * 0.1 && hypot(...c) ** 2 - t * t < (r * 0.44) ** 2; },
  };
});

/** A strand of kelp from `a` to `b`, `w` wide and waving; it narrows to its end. */
export function strand(tag, a, b, w, { face = [0, 0, 1], wave = 0.7, n = 1.5, thick = 0.42, seed = 0, tip = 0.25 } = {}) {
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const u = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const s = norm(cross(u, face));
  const f = cross(s, u);
  return {
    tag, hard: true,
    along: (x, y, z) => ((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / l,
    d(x, y, z) {
      const [p, q, r] = [x - a[0], y - a[1], z - a[2]];
      const k = (p * u[0] + q * u[1] + r * u[2]) / l;
      const c = min(1, max(0, k));
      const wide = w * (1 - (1 - tip) * c * c) * (0.86 + 0.14 * sin(c * 21 + seed * 5));
      return max(abs(p * s[0] + q * s[1] + r * s[2] - wave * 0.5 * sin(c * n * TAU + seed * 2)) - wide, abs(p * f[0] + q * f[1] + r * f[2] - wave * sin(c * n * 5 + seed)) - thick, -k * l, (k - 1) * l);
    },
  };
}

/**
 * A skirt, a cape or a sleeve of cloth hung round the line (`cx`, `cz`): from `y0` down to `y1`, `a0` its half widths [x, z] at the top and `a1` at the hem. `open` is how much of it
 * is missing, in radians to either side of `at` (0: straight ahead), `folds` how many it falls in, `deep` how deep, `torn` how far the hem is eaten up.
 */
export function skirt(tag, { cx = 0, cz = 0, cz1 = cz, y0, y1, a0, a1, open = 0, at = 0, folds = 9, deep = 0.5, torn = 3, thick = 0.5, seed = 0, pow = 1 }) {
  return {
    tag, hard: true,
    along: (x, y) => (y0 - y) / (y0 - y1),
    d(x, y, z) {
      const k = (y0 - y) / (y0 - y1);
      const c = min(1, max(0, k)) ** pow;
      const [p, q] = [x - cx, z - (cz + (cz1 - cz) * c)];
      const t = atan2(p, q);
      const wave = sin(t * folds + seed + c * 0.8) * deep * c;
      const [rx, rz] = [a0[0] + (a1[0] - a0[0]) * c + wave, a0[1] + (a1[1] - a0[1]) * c + wave];
      const r = sqrt((p / rx) ** 2 + (q / rz) ** 2);
      let d = abs(r - 1) * min(rx, rz) * 0.92 - thick;
      if (open) { let o = abs(((t - at + PI * 3) % TAU) - PI); o = (open - o) * sqrt(p * p + q * q); d = max(d, o); }
      const hem = torn * (0.5 + 0.5 * sin(t * 5.3 + seed * 3)) * (0.5 + 0.5 * sin(t * 13 + seed));
      return max(d, y - y0, y1 + hem - y);
    },
  };
}

/** Fingers closed round a pole that runs through `c` along z, and the palm behind it: `s` its side (1 left). */
export const fist = (tag, [x, y, z], r, s = 1) => [
  ell(tag, [x + s * r * 0.35, y + r * 0.45, z - r * 0.1], [r * 0.95, r * 1.05, r * 1.25]),
  ...[-0.95, -0.32, 0.32, 0.95].map((k, i) => path(tag, [[x + s * r * 0.9, y - r * 0.1, z + k * r], [x + s * r * 0.35, y - r * 0.95, z + k * r], [x - s * r * 0.6, y - r * 0.72, z + k * r]], r * (i ? 0.36 : 0.32), r * 0.3, { hard: true })),
  path(tag, [[x - s * r * 0.3, y + r * 0.7, z + r * 0.7], [x - s * r * 0.8, y, z + r * 0.9]], r * 0.4, r * 0.34, { hard: true }),
];

/** A rib: from the spine at `a`, out by `w` and round to `b`. */
export const rib = (tag, a, b, w, r, { r1 = 0.55, drop = 0.3 } = {}) => path(tag, [a, [a[0] + w * 0.75, a[1] + (b[1] - a[1]) * drop * 0.3, a[2] + (b[2] - a[2]) * 0.2], [max(a[0], b[0]) + w, a[1] + (b[1] - a[1]) * (drop + 0.2), a[2] + (b[2] - a[2]) * 0.55], b], r, r * r1, { hard: true });

/** Weed and slime over whatever it is, thickest on what faces up; `much` of it. */
export const slimed = (ramp, under, { much = 0.5, size = 2.6, seed = 5, when = null } = {}) => (q) => {
  if ((!when || when(q)) && vnoise(q.x / size, q.y / (size * 1.5), q.z / size, seed) + q.ny * 0.16 > 1.06 - much) return toneAt(ramp, 0.36 + q.ny * 0.26 + (vnoise(q.x, q.y, q.z, seed + 2) - 0.5) * 0.5 - q.crease * 0.2);
  return under(q);
};
/** Small holes eaten in it: `into` what colour. */
export const bored = (into, under, { size = 1.1, much = 0.18, seed = 15 } = {}) => (q) => (vnoise(q.x / size, q.y / size, q.z / size, seed) < much ? into : under(q));
/** Coral: pale at the growing tips. */
export const coralled = (ramp, more = 0) => (q) => { const k = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0.4; return toneAt(ramp, 0.24 + k * 0.42 + q.ny * 0.16 + more + (floor(q.y * 1.3 + q.x * 2.1 + q.z) % 3 ? 0 : 0.1) - q.crease * 0.14); };
/** A barnacle: chalk, ridged, and dark down its mouth. */
export const barnacled = (ramp) => (q) => (q.shape.mouth(q.x, q.y, q.z) ? ramp[0] : toneAt(ramp, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.42 + q.ny * 0.14 + (floor((q.x + q.z) * 2.2) % 2 ? 0.1 : -0.06)));

const V = new Vector3();
const FIRE = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** One carved piece of a body by itself, for src/entities/grand/stage.js to put into the hall: made when it is first wanted. */
export const thing = (spec, id) => () => { const o = new Group(); hangForm(spec().carved, spec().U, undefined, FIRE).joint(o, [0, 0, 0], id); return o; };


/** What hangs about it is kept out of the floor: `list` of [joint, where its end is from the joint (units), how long it is (units), to swing it up about x, or 0 to draw it up]. */
export function clears(m, U, list) {
  const size = m.obj.scale.y || 1;
  for (const [id, at, long] of list) {
    const o = m.model.parts[id];
    o.updateWorldMatrix(true, false);
    const deep = (m.y + 0.04 - o.localToWorld(V.set(...at).multiplyScalar(U)).y) / size;
    if (!(deep > 0)) continue;
    if (long) o.rotation.x += Math.sign(long) * min(1.2, deep / (abs(long) * U)); else o.position.y += deep;
    o.updateMatrixWorld(true);
  }
}

const W = new Vector3();
const POLE = new Vector3();
const Q = new Quaternion();
/**
 * Many little legs with their knees in the air, as a crab's are: each foot stays where it was put until the body has gone too far from it, and then it is put down
 * again a little ahead, one set of them waiting for the other. Called from `tick`. `legs`: [[hip, knee, toe, [x, y, z] of the toe as it is carved], ...], left and right
 * by turns, front to back; `step` how far the body may go from a foot (units), `high` how high it is picked up. Off the floor (`free`) or dead, they are left as the pose has them.
 */
export function scuttle(m, dt, k, legs, U, { step = 4, high = 2.4, secs = 0.13 } = {}) {
  const { p } = k;
  const size = m.obj.scale.y || 1;
  const body = m.model.body;
  m.model.root.updateMatrixWorld(true);
  if (k.dead || k.v('free') > 0.5) { m.pup.feet = null; return; }
  const home = m.model.where[body.name];
  const F = (m.pup.feet ||= legs.map(() => ({ x: 0, z: 0, fx: 0, fz: 0, u: 1, set: false })));
  const reach = step * U * size;
  const [vx, vz] = [m.avx || 0, m.avz || 0];
  const moving = [0, 1].map((n) => F.some((f, i) => f.u < 1 && (((i >> 1) + i) & 1) === n));
  body.getWorldQuaternion(Q);
  const level = new Quaternion(0, Q.y, 0, Q.w).normalize();
  legs.forEach(([hip, knee, toe, [x, y, z]], i) => {
    const f = F[i];
    const set = ((i >> 1) + i) & 1;
    body.localToWorld(W.set((x - home[0]) * U, (y - home[1]) * U, (z - home[2]) * U));
    const [wx, wz] = [W.x + vx * secs, W.z + vz * secs];
    const far = hypot(wx - f.x, wz - f.z);
    if (!f.set || far > reach * 6) Object.assign(f, { x: wx, z: wz, u: 1, set: true });
    else if (f.u === 1 && far > reach && (!moving[1 - set] || far > reach * 2)) { Object.assign(f, { fx: f.x, fz: f.z, u: 0 }); moving[set] = true; }
    if (f.u < 1) { f.u = min(1, f.u + dt / secs); const e = f.u * f.u * (3 - 2 * f.u); f.x = f.fx + (wx - f.fx) * e; f.z = f.fz + (wz - f.fz) * e; }
    const g = m.game?.world?.heightAt?.(f.x, f.z);
    const floor_ = Number.isFinite(g) ? min(m.y + 0.6 * size, max(m.y - 0.6 * size, g)) : m.y;
    W.set(f.x, floor_ + y * U * size + sin(f.u * PI) * high * U * size, f.z);
    POLE.set(x * 0.5, 9, 0).normalize().transformDirection(body.matrixWorld);
    reachFor(p[hip], p[knee], p[toe], W.clone(), POLE, 1);
    // Flat on the floor, and pointing the way the body does.
    p[toe].quaternion.copy(p[toe].parent.getWorldQuaternion(Q).invert()).multiply(level);
  });
}
