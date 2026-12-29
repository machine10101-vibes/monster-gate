import { ell, path } from '../entities/giantForm.js';
import { GLOW } from './horseCrests.js';

/**
 * What each token warhorse wears that no other horse does, for the sculpt (horseForm.js) to put in its place:
 *   ridge(top)          down the crest of the neck, in the neck's own frame (z up it, y out of the crest; top(z) how high that is)
 *   plume()             on the poll, in the head's frame; points come through `hung`
 *   foot(cx, zf, hind)  on the fetlock of a leg whose middle is at (cx, zf)
 *   wing                a pair of their own joint over the quarters, the left one: { box, shapes }
 *   hair                how the hair round the fetlocks is cut: { n locks, y how high it begins }
 * Lengths are the horse's own centimetres. Every shape brings its paint: paint(F, q, up) a colour (GLOW drawn unlit), F the look's
 * finishes and q the point as the form kit gives it.
 */

const { PI } = Math;
const frac = (v) => v - Math.floor(v);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
/** A shape with its own paint. */
const own = (s, paint) => Object.assign(s, { tag: 'own', hard: true, paint });
/** From the poll, `up` and `fore` as the horse stands, into the head's own frame: [y, z]. */
const [COS, SIN] = [41 / Math.hypot(46, 41), 46 / Math.hypot(46, 41)];
const hung = (up, fore) => [up * COS + fore * SIN, fore * COS - up * SIN];

/* ------------------------------ Dash: everything on it swept back ------------------------------ */

/**
 * A feather of plate from `pts[0]` to the last: enamel, brighter toward its end, a white quill down it and a lit tip.
 * `r` is half its width; `tone` lets one behind another be the darker.
 */
function feather(pts, r, tone = 0, { tip = 0.84, flat = 0.3, pow = 3.4 } = {}) {
  const vane = path('own', pts, r, 0.5, { flat, hard: true, pow });
  // (Its distances are the flat way across it, or the form kit would take its middle for the depth of something thick.)
  const s = { ...vane, d: (x, y, z) => vane.d(x, y, z) * flat };
  const quill = path('', pts, 0, 0).d;
  return own(s, (F, q) => {
    const { T } = F;
    const t = s.along(q.x, q.y, q.z);
    const mid = quill(q.x, q.y, q.z) / r;
    // The tip is cut slantwise.
    if (t + mid * 0.05 > tip) return T.fin;
    if (mid * r < Math.max(0.95, r * 0.2) && t > 0.08) return 0xffffff;
    if (mid > 0.8 && t > 0.12) return T.steelDeep;
    return F.steel(q.gx ?? q.x, 130, 60, 0.34 + tone + t * 0.42 + (frac(t * 6 - mid * 0.5) < 0.24 ? -0.12 : 0));
  });
}
const dash = {
  hair: { n: 9, y: 19.5 },
  ridge(top) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const z = 11 + i * 8.6;
      const y = top(z);
      const long = 20 + Math.sin(((i + 0.8) / 7.6) * PI) * 8;
      out.push(feather([[0, y - 3, z + 3], [0, y + 6.4, z - 1], [0, y + 12.4, z - long * 0.5], [0, y + 14.4, z - long]], 4.6, i % 2 ? 0 : 0.12, { flat: 0.32 }));
    }
    return out;
  },
  plume() {
    // A comet: up between the ears, and streaming back over the neck.
    return Array.from({ length: 23 }, (_, i) => {
      const a = i * 2.39996;
      const ring = Math.sqrt((i + 0.5) / 23);
      const [px, pz] = [Math.cos(a) * ring, Math.sin(a) * ring];
      const [tall, long] = [23 - ring * 4 + h1(i, 131) * 4, 33 + h1(i, 132) * 15];
      const at = (x, up, fore) => { const [y, z] = hung(up, fore); return [px * x, y, z]; };
      const s = path('own', [
        at(1, 6.4, 5.4 + pz), at(2.2, tall * 0.68, 7 + pz * 3), at(3.8, tall, -1 + pz * 3), at(5.6, tall + 0.6, -14), at(7, tall * 0.8, -14 - long * 0.5), at(5.4, tall * 0.42, -14 - long),
      ], 1.9, 0.5, { hard: true, pow: 1.8 });
      return own(s, (F, q) => F.T.plume(s.along(q.x, q.y, q.z), h1(i * 5 + Math.floor(q.x * 0.7), 134)));
    });
  },
  foot(cx, zf) {
    // Wings at its heels.
    return [
      feather([[cx + 4.4, 16, zf + 0.6], [cx + 7.2, 23, zf - 5], [cx + 9, 30.4, zf - 10.6], [cx + 9.8, 35, zf - 15.4]], 3.1, 0.12, { flat: 0.4 }),
      feather([[cx + 4.8, 15, zf], [cx + 8, 19, zf - 7], [cx + 10, 23.4, zf - 12.6], [cx + 10.6, 26.4, zf - 17]], 3, 0, { flat: 0.4 }),
      feather([[cx + 5, 14, zf - 0.4], [cx + 8.4, 15, zf - 7], [cx + 10.2, 16.8, zf - 11.6], [cx + 10.8, 18, zf - 15.4]], 2.7, -0.1, { flat: 0.4 }),
      own(ell('own', [cx + 5.4, 16.4, zf + 1], [2, 3.1, 3.1], { hard: true }), (F, q) => (Math.hypot(q.y - 16.4, q.z - zf - 1) < 1.5 ? F.gem : F.T.brass)),
    ];
  },
  wing: {
    box: [12, 38, 118, 176, -124, -44],
    shapes: [
      feather([[20.5, 141, -54], [25.4, 150, -68], [28, 158.6, -90], [28.8, 164, -118]], 6.2, 0.14),
      feather([[21.2, 138, -55], [26.8, 143.6, -71], [29.6, 149, -91], [30.4, 152.4, -111]], 6, 0.05),
      feather([[21.8, 135, -56], [27.8, 137, -72], [30.6, 139.4, -89], [31.4, 141, -104]], 5.6, -0.05),
      feather([[22, 132, -57], [28, 130.6, -71], [30.6, 130, -84], [31.2, 130, -95]], 5, -0.14),
      own(ell('own', [21.6, 138.4, -54], [4.8, 9, 7.2], { hard: true, rot: [0.25, 0, 0] }), (F, q, up) => {
        const r = Math.hypot((q.y - 138.4) / 9, (q.z + 54) / 7.2);
        return r > 0.84 ? 0xffffff | GLOW : r > 0.72 ? F.T.steelDeep : r < 0.24 ? F.gem : r < 0.36 ? F.T.brassHi : F.steel(q.x, 130, 60, 0.6 + up * 0.35);
      }),
    ],
  },
};

export const REGALIA = { dash };
