import * as THREE from 'three';
import { hash3 } from '../../engine/voxel.js';
import { instantiate } from '../beastKit.js';
import { METAL_BIT, fineMesh, gearMaterial } from '../gearMesh.js';
import { both, carveForm, ell, hoop, lathe, path, slab, sleeves, vnoise } from '../giantForm.js';
import { GLOW } from '../piratePaint.js';
import { O } from './orreryKit.js';
import { legOf } from './fourLegs.js';

/**
 * Korvaus, the Brass Bull, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is his left. A design
 * unit is S metres at his own size; the game scales him up (GRAND_BOSSES).
 *
 * A bull the size of a barn door: a great hump of riveted plate over the shoulders and another over the haunches, and
 * between them the drum of a boiler with the fire showing through its ribs. A chimney is bent back over each shoulder, a
 * rank of steam whistles stands down his spine, a gauge is let into each flank, a wheel turns on every joint and a
 * piston drives every leg. The plate has gone straw, violet and blue where the furnace has been at it.
 */
const S = 0.05;

/* ------------------------------------------------------------ the metals of the Orrery's beasts ------------------------------------------------------------ */

const TAU = Math.PI * 2;
export const mod = (v, n) => ((v % n) + n) % n;
/** Which colours are metal, and take the glint the hunters' own armour has. */
const METALS = new Set([
  O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi, O.brassWhite, O.copperLo, O.copper, O.copperHi, O.steelLo, O.steel, O.steelMid, O.steelHi,
  O.blued, O.bluedHi, O.straw, O.silverLo, O.silver, O.silverMid, O.silverHi,
]);
/** Adds colours to them. */
export const alloy = (...c) => { for (const v of c.flat()) METALS.add(v); return c.flat(); };
export const IRON = alloy(0x17161a, 0x26252c, 0x3b3a44, 0x5a5966);
/** What steel and brass turn as they are heated: straw, bronze, violet, blue. */
export const TEMPER = alloy(0xc99a48, 0xa8662f, 0x7c4a78, 0x3f4f9c, 0x5f8fd8);
const BRASS = [O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi];

/** One tone of a metal, broad and flat: the light on it is the mesh's own, so all it is given is wear. `k` lifts it or lowers it a tone. */
export const metal = (ramp, q, k = 0, size = 6, seed = 0) => {
  const n = vnoise(q.x / size, q.y / size, q.z / size, 700 + seed);
  const i = ramp.length / 2 - 0.1 + k + (n > 0.7 ? 1 : n < 0.24 ? -1 : 0) - (q.crease > 0.55 ? 1.2 : 0);
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(i)))];
};
export const brass = (q, k = 0, seed = 0) => metal(BRASS, q, k, 6, seed);
/** Brass that has been in the fire: `h` from 0, cold, to 1, blue. */
export const tempered = (q, h, k = 0, seed = 0) => {
  const v = h + (vnoise(q.x / 3, q.y / 3, q.z / 3, 720 + seed) - 0.5) * 0.22;
  return v < 0.16 ? brass(q, k, seed) : TEMPER[v < 0.34 ? 0 : v < 0.48 ? 1 : v < 0.66 ? 2 : v < 0.9 ? 3 : 4];
};
/** The light behind the plates, by how hot it is there: 0 dull red to 1 white. */
export const fire = (h) => (h > 0.86 ? 0xfff2c0 : h > 0.64 ? 0xffd060 : h > 0.42 ? 0xff9a2c : h > 0.2 ? 0xe85a14 : 0x9a2c0a) | GLOW;
/** Whether (u, v) is on the head of a rivet: one every `gap` along u, `r` across. */
export const riveted = (u, v, gap, r = 0.75) => { const a = mod(u, gap) - gap / 2; return a * a + v * v < r * r; };

/** Meshes a creature's joints as the hunters' armour is meshed: `spec` lists { id, parent, pivot, make }. */
export function forgedKind(spec, size) {
  const geos = {};
  let tris = 0;
  const blank = new THREE.MeshLambertMaterial();
  for (const p of spec) {
    const r = p.make?.();
    if (!r) continue;
    const { data } = r.M;
    for (let i = 0; i < data.length; i++) if (data[i] && !(data[i] & GLOW) && METALS.has(data[i] & 0xffffff)) data[i] |= METAL_BIT;
    const geo = { solid: null, glow: null, window: null };
    for (const q of fineMesh({ M: r.M, ox: r.ox, oy: r.oy, oz: r.oz, broad: true }, blank, size / r.res).children) {
      geo[q.material === blank ? 'solid' : 'glow'] = q.geometry;
      tris += q.geometry.index.count / 3;
    }
    geos[p.id] = geo;
  }
  return { spec, geos, size, tris };
}
/** Fire and glass keep their own colour: the screen's tone curve would bleach them. */
export const fireMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** A creature out of its kind: { root, groups, mat }. */
export function forged(kind) {
  const mat = gearMaterial({ emissive: new THREE.Color(0) });
  return { ...instantiate(kind, mat, fireMat), mat };
}

/**
 * A toothed wheel turning about x (or z), to hang on a joint: `r` across, `teeth` round it, `spokes` in it, `thick` half
 * its breadth. `face(q, d, a)` may paint what is inside its rim.
 */
export function wheel({ r, teeth = Math.round(r * 2.4), spokes = 5, thick = 1, axis = 'x', K = 2, ramp = BRASS, hub = 0.24, deep = Math.min(1.5, r * 0.2), face = null }) {
  const polar = (x, y, z) => (axis === 'x' ? [Math.hypot(y, z), Math.atan2(z, y), x] : [Math.hypot(x, y), Math.atan2(x, y), z]);
  const b = r + 0.6;
  const t = thick + 0.8;
  const rim = r - deep;
  const inner = rim - Math.max(1.1, r * 0.17);
  return carveForm({
    K, box: axis === 'x' ? [-t, t, -b, b, -b, b] : [-b, b, -b, b, -t, t], core: ramp[1],
    shapes: [{
      tag: 'wheel', hard: true, d(x, y, z) {
        const [d, a, w] = polar(x, y, z);
        const tooth = mod((a / TAU) * teeth, 1);
        const top = tooth < 0.52 ? r : rim;
        const web = spokes && d < inner && d > r * hub ? Math.max(0, Math.min(mod((a / TAU) * spokes, 1), 1 - mod((a / TAU) * spokes, 1)) * (TAU / spokes) * d - Math.max(0.8, r * 0.1)) : 0;
        return Math.max(d - top, Math.abs(w) - (d < r * hub ? thick + 0.7 : d > inner ? thick : thick * 0.6), web);
      },
    }],
    paint(q) {
      if (q.d > 0) return 0;
      const [d, a] = polar(q.x, q.y, q.z);
      if (d < r * hub) return d < r * hub * 0.45 ? ramp[1] : ramp[Math.min(ramp.length - 1, 4)];
      const own = face?.(q, d, a);
      if (own) return own;
      return d > rim ? ramp[ramp.length - 1] : d > inner ? ramp[Math.max(0, ramp.length - 3)] : ramp[Math.max(0, ramp.length - 2)];
    },
  });
}
/** A piston's two halves, hung from their ends: the cylinder down from its pin, the bright rod up from its own. */
export const cylinder = (len, r, seed = 0) => carveForm({
  K: 1.8, box: [-r - 1, r + 1, -len - 1, r + 1, -r - 1, r + 1], core: O.brassLo,
  shapes: [lathe('drum', [0, 0.6, 0], [[0, r * 0.7], [1, r], [len - 0.4, r]], 'y'), lathe('ring', [0, -len + 2, 0], [[0, r + 0.7], [1.5, r + 0.7]], 'y'), lathe('ring', [0, -1.4, 0], [[0, r + 0.6], [1.1, r + 0.6]], 'y'), ell('pin', [0, 0, 0], [r + 0.9, 1.2, 1.2], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? O.brassHi : q.tag === 'pin' ? IRON[2] : metal([O.copperLo, O.copper, O.copperHi], q, 0, 5, seed)),
});
export const rod = (len, r) => carveForm({
  K: 1.8, box: [-r - 1.6, r + 1.6, -r - 1.6, len, -r - 1.6, r + 1.6], core: O.steelLo,
  shapes: [path('rod', [[0, 0, 0], [0, len, 0]], r, r, { hard: true }), ell('eye', [0, 0, 0], [r + 0.8, r + 1.2, r + 1.2], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? O.brassMid : O.steelHi),
});

/* ------------------------------------------------------------ the boiler and the plate over it ------------------------------------------------------------ */

const BODY = [0, 31, 0];
const NECK = [0, 38, 18];
const HEAD = [0, 36.6, 30];
const JAW = [0, 30, 34];
/** Where the plates over the shoulders end and those over the haunches begin: the drum lies bare between. */
const FORE = 2;
const HIND = -13;
/** A shape cut off square at a plane across him. */
const cutBehind = (s, z0) => ({ ...s, hard: true, d: (x, y, z) => Math.max(s.d(x, y, z), z0 - z) });
const cutBefore = (s, z0) => ({ ...s, hard: true, d: (x, y, z) => Math.max(s.d(x, y, z), z - z0) });

const drumY = 32;
function body() {
  const shapes = [
    lathe('drum', [0, drumY, -20], [[0, 10], [4, 11.4], [26, 11.8], [30, 11.2]], 'z'),
    cutBehind(ell('fore', [0, 35, 11.4], [13.2, 14.4, 13.8]), FORE),
    cutBehind(ell('fore', [0, 45.6, 9.2], [9.4, 9, 11.6]), FORE),
    cutBefore(ell('hind', [0, 32.6, -17.6], [12, 11.6, 11.4]), HIND),
    // The ridge down his back, and the ash-pan under him.
    path('ridge', [[0, 52.6, 15], [0, 54, 8.6], [0, 50.4, 2.4], [0, 45, -3], [0, 44.2, -13], [0, 43.6, -19], [0, 38.8, -27.4]], 1.9, 1.5, { hard: true }),
    slab('pan', [0, 20.6, -5.4], [6.4, 2.2, 8.6], 1.2),
    ...[-1, 1].map((s) => slab('pan', [s * 6.2, 23, -5.4], [1.2, 1.6, 8.6], 0.6, { rot: [0, 0, s * -0.5] })),
    // The furnace door in his breast, a gauge on each flank, and what the chimneys stand in.
    lathe('door', [0, 29.6, 21.2], [[0, 7.2], [3.2, 7.2]], 'z'),
    ...both((s) => [
      lathe('gauge', [s > 0 ? 11.4 : -13, 41.2, -5.4], [[0, 3.6], [1.6, 3.6]], 'x'),
      ell('socket', [s * 8.4, 46.6, 7.4], [3.8, 2.4, 3.8], { hard: true }),
    ]),
  ];
  return carveForm({
    K: 1.6, pivot: BODY, box: [-15, 15, 17, 58, -31, 27], shapes, shell: 1.5, blend: 2, core: O.brassLo, paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'ridge') return d > 0 ? 0 : mod(z, 4) < 0.7 ? O.brassLo : mod(z, 4) < 2.2 && y > 44 ? O.brassHi : brass(q, -1);
      if (tag === 'pan') return d > 0 ? 0 : riveted(z, y - 21, 3) ? IRON[3] : IRON[mod(z, 3) < 0.8 ? 0 : 1];
      if (tag === 'socket') return d > 0 ? 0 : IRON[2];
      if (tag === 'door') {
        const r = Math.hypot(x, y - 29.6);
        const bolt = riveted(Math.atan2(x, y - 29.6) * 6.1, r - 6.1, 2.95, 0.8);
        if (r > 5) return d > (bolt ? 0.9 : 0) ? 0 : bolt ? O.brassHi : IRON[2];
        if (Math.abs(mod(x + 1.2, 2.4) - 1.2) < 0.62 || Math.abs(y - 29.6) < 0.5) return d > 0.7 ? 0 : IRON[1];
        return d > 0 ? 0 : fire(0.95 - (y - 24.6) / 11 + (vnoise(x * 0.5, y * 0.4, z, 5) - 0.5) * 0.4);
      }
      if (tag === 'gauge') {
        const r = Math.hypot(y - 41.2, z + 5.4);
        if (r > 2.9) return d > 0.5 ? 0 : O.brassHi;
        if (d > 0) return 0;
        const a = Math.atan2(z + 5.4, y - 41.2);
        return r > 1.9 && Math.abs(a) < 2.3 && mod(a, 0.46) < 0.2 ? (a * Math.sign(x) < -1.2 ? 0xb8281c : O.nightLo) : O.creamHi;
      }
      const a = Math.atan2(x, y - drumY);
      if (tag === 'drum') {
        const side = Math.abs(a) > 0.62 && Math.abs(a) < 2.35;
        if (side && z > HIND && z < FORE) {
          // The fire behind the ribs: white at the grate, dull red under the crown of the boiler.
          if (mod(z + 0.6, 3.1) < 1.35) return d > 1.3 ? 0 : d > 0.7 ? tempered(q, 0.5 + (Math.abs(a) - 0.6) * 0.34, 0) : IRON[1];
          return d > 0 ? 0 : fire(0.2 + (Math.abs(a) - 0.6) * 0.42 + (vnoise(x * 0.3, y * 0.3, z * 0.55, 6) - 0.5) * 0.7);
        }
        // The crown and the keel, strapped.
        const off = mod(z - 0.4 + 3.1, 6.2) - 3.1;
        if (Math.abs(off) < 0.9 && z > HIND && z < FORE) {
          const bolt = riveted(a * 12, off, 3.2, 0.8);
          return d > (bolt ? 1.3 : 0.7) ? 0 : bolt ? O.brassHi : O.copper;
        }
        return d > 0 ? 0 : tempered(q, 0.5 - Math.abs(Math.abs(a) - 0.6) * 0.5, -0.4, 2);
      }
      // The two great shells: a rolled edge, rivets inside it, and the colours the heat has left.
      const edge = tag === 'fore' ? z - FORE : HIND - z;
      const run = Math.atan2(x, y - 34) * 13;
      if (edge < 1.6) return d > 0.9 ? 0 : d > 0.3 ? O.brassMid : O.brass;
      if (edge > 2.4 && edge < 4.2 && riveted(run, edge - 3.3, 3.4, 0.95)) return d > 0.8 ? 0 : O.brassHi;
      if (d > 0) return 0;
      // Plates: a seam over the shoulder and one round it.
      const seam = tag === 'fore' ? Math.abs(z - 13.4 - (y - 34) * 0.12) : Math.abs(z + 23 + (y - 34) * 0.1);
      if (seam < 0.42) return O.brassLo;
      if (seam < 2.2 && seam > 0.9 && riveted(run, seam - 1.55, 4, 0.72)) return O.brassHi;
      return tempered(q, 0.86 - edge * 0.1, 0.3, tag === 'fore' ? 1 : 3);
    },
  });
}

/** Five whistles on a pipe down the spine, tall to short. They shriek before he blows. */
const WHISTLES = [0, 46.6, -5.4];
const PIPE = [[2.6, 9.4], [0, 8], [-2.6, 6.7], [-5.2, 5.6], [-7.8, 4.6]];
const whistles = () => carveForm({
  K: 2, pivot: WHISTLES, box: [-3, 3, 44, 60, -16, 0], core: O.copperLo,
  shapes: [
    path('main', [[0, 46.8, -1.2], [0, 46.6, -14.6]], 1.2, 1.2, { hard: true }),
    ...PIPE.map(([dz, h]) => ({ ...lathe('pipe', [0, 47 + h, WHISTLES[2] + dz], [[0, 1.15], [h, 1.15]], 'y'), top: 47 + h })),
    ...PIPE.map(([dz, h]) => ({ ...lathe('cap', [0, 47.6 + h, WHISTLES[2] + dz], [[0, 0.7], [0.8, 1.6], [1.6, 1.6]], 'y'), top: 47 + h })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'main') return mod(q.z, 2.6) < 0.6 ? O.brassHi : O.copper;
    if (q.tag === 'cap') return O.brassHi;
    const v = q.shape.top - q.y;
    return v > 2.4 && v < 3.6 && Math.abs(q.x) < 1.6 ? IRON[0] : v > 3.6 && v < 4.3 ? O.brassHi : metal([O.copperLo, O.copper, O.copperHi], q, 0.2, 5);
  },
});

/** A chimney, bent back from the shoulder, blued at the mouth. */
const STACK = [8.4, 46.6, 7.4];
const stack = (s) => {
  const pts = [[s * 8.4, 45.4, 7.4], [s * 9.6, 52, 6.6], [s * 11.2, 58, 3.4], [s * 12.4, 63.4, -1.6]];
  const dir = [s * 1.2, 5.4, -5];
  const l = Math.hypot(...dir);
  const [ux, uy, uz] = dir.map((v) => v / l);
  const [mx, my, mz] = pts[3];
  /** Distance along the mouth's own axis, and off it. */
  const mouth = (x, y, z) => {
    const v = (x - mx) * ux + (y - my) * uy + (z - mz) * uz;
    return [v, Math.sqrt(Math.max(0, (x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 - v * v))];
  };
  return carveForm({
    K: 1.7, pivot: [s * STACK[0], STACK[1], STACK[2]], box: [Math.min(s * 5, s * 18), Math.max(s * 5, s * 18), 44, 70, -9, 12], core: IRON[0],
    shapes: [
      path('pipe', pts, 2.5, 2.3, { hard: true }),
      { tag: 'mouth', hard: true, d(x, y, z) { const [v, r] = mouth(x, y, z); return Math.max(r - (v > 1.6 ? 4 : 2.6 + Math.max(0, v + 1.4) * 0.5), -v - 2, v - 2.8, v > 0.6 ? 2.5 - r : -9); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'mouth') { const [v, r] = mouth(q.x, q.y, q.z); return v > 0.4 && r < 2.8 ? (v < 1.3 ? fire(0.3) : IRON[0]) : v > 1.5 ? O.copperHi : TEMPER[3]; }
      const t = q.shape.along(q.x, q.y, q.z);
      return mod(t * 4 + 0.12, 1) < 0.14 ? O.copperHi : t < 0.62 ? metal(IRON, q, 0.3, 5, 15) : tempered(q, 0.4 + (t - 0.62) * 1.1, 0, 5);
    },
  });
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const neck = () => carveForm({
  K: 1.6, pivot: NECK, box: [-13, 13, 21, 53, 10, 38], core: O.brassLo, shell: 0.8,
  shapes: [sleeves('collar', [[0, 38, 14.4], [0, 38.2, 23], [0, 36.4, 31.6]], 11.4, 8, 4, 1.3), path('crest', [[0, 49, 13], [0, 48.2, 21], [0, 45.4, 30]], 2.1, 1.7, { hard: true }), path('throat', [[0, 28.6, 31], [0, 26.6, 25], [0, 25.4, 19]], 2.6, 2.2, { hard: true })],
  paint(q) {
    const { x, y, d, tag } = q;
    if (tag === 'crest') return d > 0 ? 0 : mod(q.z, 2.6) < 0.7 ? O.copperLo : O.copperHi;
    if (tag === 'throat') return d > 0 ? 0 : mod(q.z, 2.2) < 0.8 ? IRON[1] : O.copper;
    const v = mod(q.shape.along(x, y, q.z) * 4, 1);
    if (v > 0.84) return d > 0.5 ? 0 : O.brassMid;
    if (v > 0.5 && v < 0.74 && riveted(Math.atan2(x, y - 37) * 10, (v - 0.62) * 5.6, 3.6, 0.8)) return d > 0.6 ? 0 : O.brassHi;
    return d > 0 ? 0 : v < 0.12 ? O.brassLo : brass(q, -0.3, 4);
  },
});

const HORN = [6.6, 42.4, 31.6];
function head() {
  const shapes = [
    ell('skull', [0, 37.6, 33.6], [7.2, 7.4, 7.2]),
    path('skull', [[0, 37, 35], [0, 31, 40.6], [0, 27.4, 44]], 6.4, 4.7),
    // A plate down the face, and the bolts that hold it.
    path('blaze', [[0, 44.4, 35.4], [0, 39.6, 41.4], [0, 32.4, 46]], 2.7, 2.2, { hard: true, flat: 1.25 }),
    ell('nose', [0, 27, 46.2], [4.9, 3.7, 2.7]),
    // The curls between his horns.
    ...[[0, 44.6, 36.2], [-2.8, 45, 34.6], [2.8, 45, 34.6], [-1.5, 46.4, 32.6], [1.5, 46.4, 32.6], [-4.2, 45.6, 32], [4.2, 45.6, 32], [0, 47, 30]].map((c) => ell('curl', c, [1.8, 1.7, 1.8], { hard: true })),
    ...both((s) => [
      ell('skull', [s * 4.8, 34, 36.8], [3, 4.4, 4.2]),
      path('brow', [[s * 2.6, 41.4, 40], [s * 5.4, 40.6, 38.6], [s * 7.6, 38.6, 35]], 1.6, 1.1, { hard: true }),
      ell('boss', [s * 6, 42.6, 32], [3.2, 3, 3.2], { hard: true }),
      // Ears: leaves of thin plate, low and out behind the horns.
      ell('ear', [s * 11, 37.4, 29.6], [4.6, 2, 1.2], { hard: true, rot: [0.2, s * -0.35, s * -0.2] }),
      ell('nostril', [s * 2.7, 27.6, 48], [1.4, 1.15, 1], { hard: true }),
    ]),
    slab('teeth', [0, 24.4, 43.8], [3, 0.9, 2.2], 0.4),
  ];
  return carveForm({
    K: 2, pivot: HEAD, box: [-17, 17, 22, 50, 25, 50], shapes, shell: 0, blend: 1.8, core: O.brassLo, paint(q) {
      const { x, y, z, d, tag } = q;
      if (d > 0) return 0;
      const ax = Math.abs(x);
      if (tag === 'teeth') return mod(x, 1.5) < 0.35 ? O.brassLo : O.creamHi;
      if (tag === 'curl') return q.ny + q.nz * 0.5 > 0.55 ? O.copperHi : O.copper;
      if (tag === 'nostril') return Math.hypot(ax - 2.7, y - 27.6) < 0.95 ? fire(0.5) : IRON[0];
      if (tag === 'ear') return q.nz > 0.35 && Math.abs(y - 37.4 + (ax - 11) * 0.2) < 0.9 ? O.copperLo : brass(q, 0.4, 6);
      if (tag === 'boss') return IRON[2];
      if (tag === 'brow') return q.ny > 0.3 ? O.brassHi : O.brassMid;
      if (tag === 'blaze') return riveted(y, ax - 1.9, 3.4, 0.62) ? O.brassHi : ax > 2.9 ? O.copperLo : O.copper;
      // His eyes: two slots with the fire behind them.
      if (ax > 4 && y > 35.4 && y < 39 && z > 35.6 && z < 40.6) {
        const u = z - 38;
        const r = Math.hypot(u / 2, (y - 37.2 + u * 0.28) / 1.15);
        if (r < 1) return r < 0.55 ? fire(0.95) : fire(0.6);
        if (r < 1.5) return IRON[0];
      }
      if (tag === 'nose') return IRON[q.ny > 0.2 ? 2 : 1];
      if (Math.abs(z - 40.4 + (y - 31) * 0.55) < 0.4) return O.brassLo;
      return tempered(q, (z - 41) * 0.09, 0.2, 7);
    },
  });
}
/** A horn as long as a man: iron at the root, brass rings on it, and a point worn bright. */
const horn = (s) => carveForm({
  K: 1.9, pivot: [s * HORN[0], HORN[1], HORN[2]], box: [Math.min(s * 5, s * 30), Math.max(s * 5, s * 30), 39, 64, 28, 49], core: IRON[1],
  shapes: [path('horn', [[s * 6.4, 42.4, 31.6], [s * 12.6, 43, 31], [s * 19, 44.8, 32.4], [s * 24.2, 49, 36], [s * 26, 55, 40.6], [s * 24.6, 60.6, 45]], 3.2, 0.35, { hard: true, pow: 1.25 })],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    if (t < 0.09 || Math.abs(t - 0.2) < 0.02 || Math.abs(t - 0.3) < 0.02) return O.brassMid;
    return t > 0.88 ? O.brassWhite : t > 0.72 ? O.straw : t > 0.5 ? O.creamLo : mod(t * 34, 1) < 0.3 ? IRON[1] : IRON[2];
  },
});
const jaw = () => carveForm({
  K: 2, pivot: JAW, box: [-7, 7, 19, 33, 31, 49], shell: 0, blend: 1.4, core: IRON[0],
  shapes: [path('jaw', [[0, 28.6, 35], [0, 24.6, 40], [0, 23.2, 44.4]], 4.1, 3, { flat: 1.12 }), slab('teeth', [0, 25.6, 44.6], [2.5, 1, 1.2], 0.4)],
  paint: (q) => (q.d > 0 || (q.tag === 'jaw' && q.y > 26.4 && q.ny > 0.5 && q.d > -0.6) ? 0 : q.tag === 'teeth' ? (mod(q.x, 1.4) < 0.3 ? O.brassLo : O.creamHi) : q.ny > 0.55 && Math.abs(q.x) < 2.6 ? fire(0.4) : Math.abs(q.z - 40) < 0.4 ? O.brassLo : brass(q, -0.3, 8)),
});
const RING = [0, 25.4, 48.6];
const noseRing = () => carveForm({
  K: 2.2, pivot: RING, box: [-5, 5, 16, 28, 46, 51], core: O.brassMid, shapes: [hoop('ring', [0, 21.8, 48.6], 3.1, 0.85, 'z')],
  paint: (q) => (q.d > 0 ? 0 : q.nz * 0.6 + q.ny > 0.3 ? O.brassHi : O.brassMid),
});

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

export const LEGS = [1, -1].flatMap((s) => [
  { id: s > 0 ? 'fl' : 'fr', side: s, front: true, hip: [s * 10.4, 35, 12.4], knee: [s * 12, 24.4, 8.8], hock: [s * 12.2, 14.4, 12.2], paw: [s * 12.2, 5, 12.8] },
  { id: s > 0 ? 'bl' : 'br', side: s, front: false, hip: [s * 9.4, 33, -17.4], knee: [s * 11.4, 23.6, -12.4], hock: [s * 11.8, 14.4, -21], paw: [s * 11.8, 5, -18.4] },
]);
/** The box round a limb from `a` to `b`: `pad` below it on each axis, and then above (the same if not given). */
export const around = (a, b, pad) => {
  const lo = a.map((v, i) => Math.min(v, b[i]) - pad[i]);
  const hi = a.map((v, i) => Math.max(v, b[i]) + (pad[i + 3] ?? pad[i]));
  return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
};

/** The shoulder or the haunch: a great cast plate with the leg coming out from under it. */
function upper({ side: s, front, hip, knee }) {
  const shapes = front
    ? [ell('plate', [hip[0] + s * 1, hip[1] + 0.4, hip[2] - 0.4], [4.6, 10.4, 8.6]), path('limb', [[hip[0] + s * 0.6, 30, 10.6], knee], 5.6, 4.3), ell('limb', [knee[0], knee[1] + 0.6, knee[2] - 0.8], [4, 4, 4.4])]
    : [ell('plate', [hip[0] + s * 1, hip[1] + 0.6, hip[2] + 0.4], [4.8, 11, 9.4]), path('limb', [[hip[0] + s * 1, 29, -15.6], knee], 6.4, 4.2), ell('limb', [knee[0], knee[1], knee[2] + 0.8], [4, 4.2, 4.2])];
  return carveForm({
    K: 1.6, pivot: hip, box: around(hip, knee, [7, 6, 11, 8, 14, 12]), shapes, blend: 2, shell: 0.9, core: O.brassLo, paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'plate') {
        const a = Math.atan2(z - hip[2], y - hip[1]);
        const r = Math.hypot((y - hip[1]) / 10.6, (z - hip[2]) / 9);
        if (r > 0.88 && (x - hip[0]) * s > 0) return d > 0.7 ? 0 : O.brassMid;
        if (r > 0.6 && r < 0.86 && (x - hip[0]) * s > 1 && riveted(a * 7, (r - 0.75) * 9, 2.75, 0.8)) return d > 0.7 ? 0 : O.brassHi;
        return d > 0 ? 0 : tempered(q, 0.24 + (front ? hip[2] - z : z - hip[2]) * 0.085, 0, front ? 9 : 10);
      }
      if (Math.abs(y - knee[1] - 4.8) < 0.8) return d > 0.6 ? 0 : O.brassMid;
      return d > 0 ? 0 : metal(IRON, q, 0.4, 5, 11);
    },
  });
}
/** The forearm (or the gaskin): plate over iron, with a bolt at the joint. */
function lower({ side: s, front, knee, hock }) {
  const shapes = [path('limb', [knee, [(knee[0] + hock[0]) / 2, (knee[1] + hock[1]) / 2, (knee[2] + hock[2]) / 2 + (front ? -0.4 : 1)], hock], front ? 3.9 : 4.2, 2.9), ell('joint', hock, [3.4, 3.2, 3.4]), lathe('bolt', [knee[0] - (s < 0 ? 5 : -2.6), knee[1], knee[2]], [[0, 1.9], [2.4, 1.9]], 'x')];
  return carveForm({
    K: 1.8, pivot: knee, box: around(knee, hock, [5.4, 4, 6]), shapes, blend: 1.4, shell: 0.8, core: IRON[0], paint(q) {
      const { y, d, tag } = q;
      if (tag === 'bolt') return d > 0 ? 0 : O.brassHi;
      if (tag === 'joint') return d > 0 ? 0 : Math.abs(q.nx) > 0.78 ? O.brassMid : metal(IRON, q, 0.4, 5, 12);
      const t = (knee[1] - y) / (knee[1] - hock[1]);
      if (t > 0.14 && t < 0.84 && q.nz > (front ? -0.35 : -0.2)) return d > 0.8 ? 0 : t < 0.22 || t > 0.76 ? O.brassMid : brass(q, -0.4, 13);
      return d > 0 ? 0 : metal(IRON, q, 0, 5, 12);
    },
  });
}
/** The cannon: a steel shaft in two brass collars, and a tendon behind it. */
const cannon = ({ hock, paw }) => carveForm({
  K: 1.9, pivot: hock, box: around(hock, paw, [4.4, 1.6, 4.4, 4.4, 2.6, 4.4]), core: IRON[0], shell: 0, blend: 1,
  shapes: [path('shaft', [hock, paw], 2.7, 2.4), path('tendon', [[hock[0], hock[1] - 1, hock[2] - 2.4], [paw[0], paw[1] + 1, paw[2] - 2.4]], 1, 0.9, { hard: true }), ...[0.3, 0.86].map((t) => lathe('collar', [hock[0] + (paw[0] - hock[0]) * t, hock[1] + (paw[1] - hock[1]) * t + 0.8, hock[2] + (paw[2] - hock[2]) * t], [[0, 3.3], [1.5, 3.3]], 'y'))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'collar' ? O.brass : q.tag === 'tendon' ? O.copper : metal([O.steelLo, O.steel, O.steelMid], q, 0, 5, 14)),
});
/** A cloven hoof, shod in black iron. */
const hoof = ({ paw: [x, y, z] }) => carveForm({
  K: 1.9, pivot: [x, y, z], box: [x - 6, x + 6, 0, y + 3, z - 5, z + 9], core: IRON[0], shell: 0, blend: 0.9,
  shapes: [
    path('pastern', [[x, y, z], [x, 3.4, z + 1.4]], 3, 3.2), lathe('coronet', [x, 4.9, z + 1.2], [[0, 3.9], [1.3, 4.3]], 'y'),
    ...both((s) => [{ tag: 'claw', hard: true, d(px, py, pz) {
      // Each claw flares to the floor and comes to a point ahead.
      const u = (px - x) * s;
      return Math.max(0.42 - u, u - 4.9 + py * 0.28 + Math.max(0, pz - z - 3) * 0.42, py - 3.9, -py, z - 3.4 - pz, pz - z - 7.4 + py * 0.5 + u * 0.5);
    } }, ell('dew', [x + s * 1.7, 4.4, z - 3], [1.1, 1.3, 1.1], { hard: true })]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coronet' ? O.brassMid : q.tag === 'claw' ? (q.y < 1.1 ? IRON[3] : IRON[q.y < 2.2 ? 0 : 1]) : q.tag === 'dew' ? IRON[1] : IRON[2]),
});

/* ------------------------------------------------------------ the tail, and putting him together ------------------------------------------------------------ */

const TAIL = [[0, 40.4, -27], [0, 32.8, -32], [0, 24, -33.6], [0, 15.2, -33.8]];
const tail = (i) => carveForm({
  K: 1.8, pivot: TAIL[i], box: around(TAIL[i], TAIL[i + 1], [4, i === 2 ? 8 : 2, 4, 4, 3, 4]), core: O.copperLo,
  shapes: [sleeves('cable', [TAIL[i], TAIL[i + 1]], 1.7 - i * 0.16, 1.5 - i * 0.16, 5, 0.6), ...(i === 2 ? [ell('tuft', [0, 12.6, -33.8], [2.4, 5.4, 2.4], { hard: true }), lathe('band', [0, 17.2, -33.8], [[0, 1.9], [1.8, 2.1]], 'y')] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tuft' ? (hash3(Math.floor(q.x * 1.2), 0, Math.floor(q.z * 1.2), 31) > 0.5 ? O.brassHi : O.copper) : q.tag === 'band' ? O.brassHi : mod(q.shape.along(q.x, q.y, q.z) * 5, 1) > 0.7 ? O.brassMid : IRON[2]),
});

/** A wheel on every shoulder and haunch. */
const WHEELS = LEGS.map((L) => ({ id: `wheel_${L.id}`, r: L.front ? 7.4 : 6.6, at: [L.hip[0] + L.side * 5.9, L.hip[1] + 0.6, L.hip[2] + (L.front ? -0.4 : 0.4)] }));
/** A piston from high on the shell to low on each limb. */
const RAMS = LEGS.map((L) => ({ leg: L.id, a: L.front ? [L.side * 13.6, 45.4, 4.6] : [L.side * 12.8, 43, -9], b: L.front ? [L.side * 5.2, -9.6, -4.6] : [L.side * 5.4, -8.6, 4.6] }));

const SPEC = [
  { id: 'body', parent: null, pivot: BODY, make: body },
  { id: 'whistles', parent: 'body', pivot: WHISTLES, make: whistles },
  ...[1, -1].map((s) => ({ id: `stack${s}`, parent: 'body', pivot: [s * STACK[0], STACK[1], STACK[2]], make: () => stack(s) })),
  { id: 'neck', parent: 'body', pivot: NECK, make: neck },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  { id: 'ring', parent: 'head', pivot: RING, make: noseRing },
  ...[1, -1].map((s) => ({ id: `horn${s}`, parent: 'head', pivot: [s * HORN[0], HORN[1], HORN[2]], make: () => horn(s) })),
  ...[1, -1].map((s) => ({
    id: `needle${s}`, parent: 'body', pivot: [s * 13.3, 41.2, -5.4],
    make: () => carveForm({ K: 3, box: [-0.6, 0.6, -1, 2.8, -0.8, 0.8], core: 0xb8281c, shapes: [slab('needle', [0, 1, 0], [0.34, 1.6, 0.34], 0.1), ell('needle', [0, 0, 0], 0.62)], paint: (q) => (q.d > 0 ? 0 : 0xb8281c) }),
  })),
  ...WHEELS.map((w) => ({ id: w.id, parent: 'body', pivot: w.at, make: () => wheel({ r: w.r, thick: 0.9 }) })),
  ...[0, 1, 2].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: TAIL[i], make: () => tail(i) })),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => upper(L) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => lower(L) },
    { id: `${L.id}c`, parent: `${L.id}l`, pivot: L.hock, make: () => cannon(L) },
    { id: `${L.id}p`, parent: `${L.id}c`, pivot: L.paw, make: () => hoof(L) },
    { id: `${L.id}cyl`, parent: 'body', pivot: BODY, make: () => cylinder(9.6, 1.6) },
    { id: `${L.id}rod`, parent: 'body', pivot: BODY, make: () => rod(9, 0.85) },
  ]),
];

let kind = null;
export function buildBrassBull() {
  kind ||= forgedKind(SPEC, S);
  const { root, groups: g, mat } = forged(kind);
  const legs = LEGS.map((L) => legOf(L, { u: g[`${L.id}u`], l: g[`${L.id}l`], c: g[`${L.id}c`], p: g[`${L.id}p`] }, BODY));
  const parts = {
    unit: S, body: g.body, at: [BODY[1], BODY[2]], neck: [g.neck], head: g.head, jaw: g.jaw, tail: [g.tail0, g.tail1, g.tail2],
    haunch: [2, -17.4], withers: [4, 12.4], legs, eyes: g.head,
    rams: RAMS.map((r) => ({ leg: legs.find((l) => l.id === r.leg), a: [r.a[0], r.a[1] - BODY[1], r.a[2]], b: r.b, cyl: g[`${r.leg}cyl`], rod: g[`${r.leg}rod`] })),
    stacks: [g.stack1, g['stack-1']], whistles: g.whistles, ring: g.ring, needles: [g.needle1, g['needle-1']],
    wheels: WHEELS.map((w) => ({ g: g[w.id], turn: 7 / w.r })),
    strikers: [{ node: g.horn1, kind: 'blade' }, { node: g['horn-1'], kind: 'blade' }, ...legs.map((l) => ({ node: l.p, kind: 'claw' }))],
  };
  return { root, mat, parts, tris: kind.tris };
}
