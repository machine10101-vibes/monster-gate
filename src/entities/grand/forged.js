import * as THREE from 'three';
import { instantiate } from '../beastKit.js';
import { METAL_BIT, fineMesh, gearMaterial } from '../gearMesh.js';
import { carveForm, vnoise } from '../giantForm.js';
import { GLOW } from '../piratePaint.js';
import { O } from './orreryKit.js';

/**
 * What the Orrery's beasts of brass and steel share: their metals, toothed wheels, and how their joints are meshed. The Brass Bull used to live here;
 * he has files of his own now (korvausForm.js, korvaus.js).
 */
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
const BRASS = [O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi];

/** One tone of a metal, broad and flat: the light on it is the mesh's own, so all it is given is wear. `k` lifts it or lowers it a tone. */
export const metal = (ramp, q, k = 0, size = 6, seed = 0) => {
  const n = vnoise(q.x / size, q.y / size, q.z / size, 700 + seed);
  const i = ramp.length / 2 - 0.1 + k + (n > 0.7 ? 1 : n < 0.24 ? -1 : 0) - (q.crease > 0.55 ? 1.2 : 0);
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(i)))];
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
/** The box round a limb from `a` to `b`: `pad` below it on each axis, and then above (the same if not given). */
export const around = (a, b, pad) => {
  const lo = a.map((v, i) => Math.min(v, b[i]) - pad[i]);
  const hi = a.map((v, i) => Math.max(v, b[i]) + (pad[i + 3] ?? pad[i]));
  return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
};
