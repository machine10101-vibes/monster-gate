import { carveForm, joinForms } from '../giantForm.js';

/**
 * Carving for the bodies of Gidra's raids (src/entities/gidra/puppet.js): what the sculpting kit (src/entities/giantForm.js) had no shape for, and a body
 * carved from one list. Everything is written where it is on the whole body, in its units, so a piece needs to be told nothing of the joint it hangs from.
 */
const { abs, cos, hypot, max, min, PI, sin, sqrt, ceil, floor } = Math;

const norm = (v) => { const l = hypot(...v) || 1; return v.map((a) => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A crystal: `n` flat faces round a line from `p` along `d`, `len` long and `r` across to a face, coming to a point over the last `tip` of it. `turn` rolls it
 * about that line, `r0` is how much narrower it is at its root, and `flat` squeezes it one way to a blade. The painter's `q.shape.along(x, y, z)` is how far up it a
 * place is, 0 to 1.
 */
export function shard(tag, p, d, len, r, { n = 6, tip = 0.35, turn = 0.3, r0 = 0.8, flat = 1, back = 0 } = {}) {
  const w = norm(d);
  const u = norm(cross(abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w));
  const v = cross(w, u);
  const faces = Array.from({ length: n }, (_, i) => [cos(turn + (i / n) * PI * 2), sin(turn + (i / n) * PI * 2)]);
  const from = p.map((a, i) => a - w[i] * back);
  const all = len + back;
  const lean = r / (tip * all);
  const k = 1 / sqrt(1 + lean * lean);
  const along = (x, y, z) => ((x - from[0]) * w[0] + (y - from[1]) * w[1] + (z - from[2]) * w[2]) / all;
  return {
    tag, hard: true, along,
    d(x, y, z) {
      const [a, b, c] = [x - from[0], y - from[1], z - from[2]];
      const t = (a * w[0] + b * w[1] + c * w[2]) / all;
      const s = (a * u[0] + b * u[1] + c * u[2]) / flat;
      const q = a * v[0] + b * v[1] + c * v[2];
      let far = -1e9;
      for (const [f, g] of faces) far = max(far, s * f + q * g);
      const wide = t > 1 - tip ? r * ((1 - t) / tip) : r * (r0 + (1 - r0) * min(1, max(0, t) / 0.5));
      const side = (far - wide) * (t > 1 - tip ? k : 1) * min(1, flat);
      return max(side, -t * all, (t - 1) * all);
    },
  };
}
/** Several crystals out of one root: `list` of [direction, length, r], each leaning its own way. */
export const cluster = (tag, p, list, o = {}) => list.map(([d, len, r], i) => shard(tag, p, d, len, r, { turn: i * 0.7, back: r, ...o }));

/** A flat blade or plate with a sharp edge all round it, from `a` to `b`, `w` wide at its middle and `t` thick, its flat facing `face`. `at` how far along it is widest. */
export function blade(tag, a, b, w, t, face = [0, 0, 1], { at = 0.5, root = 0.5 } = {}) {
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const u = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const s = norm(cross(u, face));
  const n = cross(s, u);
  return {
    tag, hard: true,
    along: (x, y, z) => ((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / l,
    d(x, y, z) {
      const [p, q, r] = [x - a[0], y - a[1], z - a[2]];
      const k = (p * u[0] + q * u[1] + r * u[2]) / l;
      const across = abs(p * s[0] + q * s[1] + r * s[2]);
      const off = abs(p * n[0] + q * n[1] + r * n[2]);
      const wide = k < at ? w * (root + (1 - root) * sin((max(0, k) / at) * PI / 2)) : w * sqrt(max(0, 1 - ((k - at) / (1 - at)) ** 2));
      // Thick down the middle, thin to the edge.
      return max((across - wide) * 0.8, (off - t * max(0.14, 1 - across / max(wide, 0.01))) * 0.9, -k * l, (k - 1) * l);
    },
  };
}

/** The box a piece needs: looked for from a coarse grid inwards, so that nobody has to work it out by hand. */
function boxOf(shapes, [x0, x1, y0, y1, z0, z1], more) {
  const S = 4;
  const at = (x, y, z) => { let d = 1e9; for (const s of shapes) d = min(d, s.d(x, y, z)); return d; };
  const out = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  const see = (x, y, z, h) => {
    out[0] = min(out[0], x - h); out[1] = max(out[1], x + h);
    out[2] = min(out[2], y - h); out[3] = max(out[3], y + h);
    out[4] = min(out[4], z - h); out[5] = max(out[5], z + h);
  };
  for (let x = x0 + S / 2; x < x1 + S / 2; x += S) for (let y = y0 + S / 2; y < y1 + S / 2; y += S) for (let z = z0 + S / 2; z < z1 + S / 2; z += S) {
    if (at(x, y, z) > S * 1.2 + more) continue;
    // Within one that may hold some of it: which corners of it do.
    if (x - S > out[0] && x + S < out[1] && y - S > out[2] && y + S < out[3] && z - S > out[4] && z + S < out[5]) continue;
    for (const a of [-1.5, -0.5, 0.5, 1.5]) for (const b of [-1.5, -0.5, 0.5, 1.5]) for (const c of [-1.5, -0.5, 0.5, 1.5]) if (at(x + a, y + b, z + c) < 1.1 + more) see(x + a, y + b, z + c, 0.5);
  }
  if (out[0] > out[1]) throw new Error(`nothing of ${shapes[0]?.tag} is inside the bounds`);
  return out.map((v, i) => (i % 2 ? ceil(v + 0.6 + more) : floor(v - 0.6 - more)));
}

const where = (joints, name) => joints[name]?.[1];

/**
 * A body from one list. `pieces` { name: shapes, or { shapes, K, paint, blend, shell, core, at, bounds } }, each hanging from the joint of its name (or from `at`); a pair's is its
 * left one (+x). `paint` { tag: (q) => colour }, '*' for any other. `bounds` [x0, x1, y0, y1, z0, z1] is all the room there is of it, in units. `K` how many voxels to a unit.
 */
export function bodyOf({ U, K = 2, joints, pieces, paint, bounds, blend = 1, core = 0x14101c }) {
  const list = [];
  for (const [name, piece] of Object.entries(pieces)) {
    const P = Array.isArray(piece) ? { shapes: piece } : piece;
    const pivot = P.at || where(joints, name);
    if (!pivot) throw new Error(`no joint for the piece ${name}`);
    const colours = { ...paint, ...P.paint };
    for (const q of P.shapes) if (!colours[q.tag] && !colours['*']) throw new Error(`the piece ${name} has no paint for ${q.tag}`);
    const shell = P.shell ?? 0;
    const carve = () => carveForm({
      K: P.K ?? K, pivot, blend: P.blend ?? blend, core: P.core ?? core, shell, shapes: P.shapes, box: boxOf(P.shapes, P.bounds || bounds, shell),
      paint(q) { if (q.d > 0 && !shell) return 0; return (colours[q.tag] || colours['*'])(q); },
    });
    list.push(name.includes('*') ? [name.replace('*', 'L'), carve, { twin: name.replace('*', 'R') }] : [name, carve]);
  }
  return joinForms([], U, list);
}
