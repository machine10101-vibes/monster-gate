import { feather, fur } from './coat.js';
import { clamp01, ell, horn, path, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { leafBy } from './briarPaint.js';

/**
 * What the gryphons of the Thunderhold Aerie are made of: a chick's grey down, slate feathers with pale hems, a white
 * breast, a lion's fur the colour of ash with darker dapples, gold scales, claws like flint, and pin feathers still in
 * their copper sheaths with the storm's own light caught at the tips. For the Stormfledgling (src/entities/stormfledglingForm.js)
 * and for Skyrend (src/entities/skyrendForm.js).
 */
const { abs, floor, max, sqrt } = Math;

export const DOWN = [0x3c4054, 0x565c72, 0x787f95, 0x9ca3b4, 0xc0c6d0, 0xe2e6ea];
export const SLATE = [0x0e1626, 0x1a2840, 0x2a3e5e, 0x3e5a80, 0x5c7ca4, 0x8ca8c8];
export const WHITE = [0x8490a8, 0xaab6c8, 0xccd6e0, 0xe6ecf0, 0xfafbfa];
export const ASH = [0x36302e, 0x544c48, 0x776d66, 0x9a9088, 0xbcb2a8, 0xdad2c8];
export const DAPPLE = [0x1e1a1e, 0x322c30, 0x4a4244, 0x625856];
export const CLOUD = [0x20202e, 0x343448, 0x4e4e68, 0x6e6e8c, 0x9494b2, 0xc0c0d6];
export const GOLD = [0x4a2806, 0x7a4a0a, 0xaa7210, 0xd49a1e, 0xf0c040, 0xffe48c];
export const FLINT = [0x0e0c14, 0x1c1a24, 0x322e3c, 0x545060, 0x8a8696];
export const COPPER = [0x3c1406, 0x68280c, 0x9a4818, 0xc87234, 0xf0a868];
/** The inside of a mouth, and the soft yellow corners of one that is still fed. */
export const MOUTH = [0x3a0c14, 0x641822, 0x923038, 0xb8545a];
export const GAPE = [0xb87c1c, 0xe0ac38, 0xf8d872, 0xfff0b4];
export const INK = 0x0c0e18;
export const BOLT = [0x2a6cf0, 0x62aeff, 0xa8dcff, 0xecf8ff].map((c) => c | GLOW);

export const frac = (v) => v - floor(v);
export const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.54, top: 0.26, fold: 0.3, mottle: 0.12, size: 2.6, seed: 12, ...o }) + more);
export const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** Down in soft broken clumps, lying `run` back and `round` across. */
export const down = (q, run, round, { ramp = DOWN, size = 2.7, wide = 1.8, lip = 0.8, more = 0, seed = 21 } = {}) => fur(q, run, round, { ramp, size, wide, lip, more: more + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 22) - 0.5) * 0.24, tip: 0.2, seed });
/** Feathers in rows, each with a dark shaft and a pale hem, as a young bird's are. */
export function plumes(q, run, round, { ramp = SLATE, size = 2.5, wide = 1.9, lip = 0.46, more = 0, seed = 23, hem = 0.3, light } = {}) {
  const f = feather(run / size, round / wide, seed);
  if (q.d > 0.06 + lip * f.at * (0.5 + 0.5 * f.mid)) return 0;
  const tone = f.at > 0.8 || (f.at > 0.5 && f.mid < 0.2) ? hem : f.at < 0.3 ? -0.14 : f.mid > 0.8 ? -0.1 : 0;
  return toneAt(ramp, lit(q, more + tone + (f.id - 0.5) * 0.18, light));
}
/** A lion cub's coat: short ash-grey fur, dappled where the dapples of the grown beast's bars will be. */
export function ash(q, run, round, { more = 0, seed = 24, dapples = 1, size = 1.7, wide = 1, lip = 0.3, spots = 1, light } = {}) {
  const n = vnoise(run / (1.9 * spots), round / (1.7 * spots), 3, 25);
  const ramp = n > 1 - 0.34 * dapples ? DAPPLE : ASH;
  return fur(q, run, round, { ramp, size, wide, lip, more: more + (ramp === DAPPLE ? 0.1 : 0.02), tip: 0.12, seed, light });
}
/** A lock of down standing off it: dark at the root, pale at the point. */
export const tuftPaint = (q, ramp = DOWN, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(0.2 + q.shape.along(q.x, q.y, q.z) * 0.56 + q.ny * 0.2 - q.crease * 0.16 + more)));
/** A leg in scales: broad plates down the front of it, a pebbled skin behind. `at` is how far down it a point is, in units. */
export function scales(q, at, { size = 1.05, lip = 0.16, more = 0 } = {}) {
  const f = frac(at / size);
  if (q.d > (q.nz > 0.2 ? lip * f : 0)) return 0;
  if (q.nz > 0.2) return toneAt(GOLD, lit(q, more + (f < 0.24 ? -0.32 : 0.02 + f * 0.12)));
  return toneAt(GOLD, lit(q, more - 0.12 + (vnoise(q.x * 1.8, q.y * 1.8, q.z * 1.8, 26) - 0.5) * 0.4));
}
/** A claw: flint, with the light along its back. */
export const claw = (q) => (q.d > 0 ? 0 : toneAt(FLINT, clamp01(0.22 + q.ny * 0.34 + abs(q.nx) * 0.12 + (q.shape.along?.(q.x, q.y, q.z) ?? 0) * 0.16)));

/**
 * A feather coming through at `p` along `d`, `len` long: a copper sheath, the vane breaking out of it (flat the way `n`
 * faces, `wide` to each side), and a spark at its tip if `spark`. Paint what is tagged so with `quill`.
 */
export function pin(p, d, len, { wide = 0.9, n = [1, 0, 0], sheath = 0.5, r = 0.56, spark = 0.46, bend = [0, 0, 0] } = {}) {
  const l = sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) || 1;
  const at = (t) => p.map((v, i) => v + (d[i] / l) * len * t + bend[i] * t * t);
  return [
    path('sheath', [at(-0.1), at(sheath * 0.5), at(sheath)], r, r * 0.8, { hard: true }),
    Object.assign(leafBy(at(sheath * 0.8), at(1), wide, n), { tag: 'vane', k: p[2] * 3 + p[0] }),
    ...(spark ? [ell('spark', at(1), spark, { hard: true })] : []),
  ];
}
/** A grown vane: slate, banded with white, and black at the tip, its shaft copper. */
export function quill(q) {
  if (q.d > 0) return 0;
  if (q.tag === 'spark') return BOLT[q.ny > 0.2 ? 3 : 2];
  const t = q.shape.along(q.x, q.y, q.z);
  if (q.tag === 'sheath') return toneAt(COPPER, clamp01(0.36 + q.ny * 0.26 + abs(q.nx) * 0.1 + (frac(t * 4) < 0.2 ? -0.24 : 0.04)));
  return t > 0.84 ? INK : t > 0.6 && t < 0.76 ? toneAt(WHITE, lit(q, 0.1)) : toneAt(SLATE, lit(q, -0.06 + t * 0.12 + (frac((q.shape.k || 0) * 0.37) - 0.5) * 0.16));
}
/** Locks of down over a round body at `c`, `r` across each way: `n` of them on the +x side, lying back; `keep(p)` says where. */
export function locks(n, c, r, { len = 3.4, thick = 1.15, seed = 0, keep = () => true, tag = 'tuft', out = 0.62 } = {}) {
  const all = [];
  for (let i = 0; all.length < n && i < n * 6; i++) {
    const y = 1 - 2 * frac(i * 0.618034 + seed * 0.27);
    const a = frac(i * 0.754878 + seed * 0.41) * Math.PI;
    const w = sqrt(max(0, 1 - y * y));
    const d = [Math.sin(a) * w, y, Math.cos(a) * w];
    const p = c.map((v, k) => v + d[k] * r[k] * 0.92);
    if (!keep(p, d)) continue;
    const long = len * (0.75 + 0.5 * frac(i * 0.377));
    all.push(horn(tag, p, [d[0] * out, d[1] * out + 0.06, d[2] * out - 0.72], long, thick * (0.8 + 0.4 * frac(i * 0.531)), [0, -long * 0.16, 0]));
  }
  return all;
}
