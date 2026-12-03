import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';
import { GRAND as C } from './grandiosePalette.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto: a long sea-serpent body in ten jointed segments, four short
 * flipper-claws, small translucent sea-green wing fins down both sides, a row of large nacre spikes along the
 * spine, teal and deep-blue scales edged in silver, a pale belly, glowing eyes, a finned crest and a long finned
 * tail. +z forward, +y up. Design unit 1 = S world units.
 */
export const GRAND_S = 0.06;
const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);

/** Scales: teal and deep blue in noisy bands, each scale row edged in silver; pale belly below. */
function scales(cy, r) {
  return (x, y, z) => {
    const v = (y - cy) / r;
    if (v < -0.45) return jitter(((z + 40) % 3.2) < 0.8 ? C.bellyLo : C.belly, 0.04, h(x, y, z, 81));
    const edge = ((Math.floor(z * 0.55) + Math.floor(y * 0.5 + x * 0.2)) & 1) === 0 && ((z * 0.55) % 1 < 0.3);
    if (edge) return jitter(C.silver, 0.05, h(x, y, z, 82));
    const n = smooth2(x * 0.15 + z * 0.08, y * 0.2, 83);
    const base = v > 0.55 ? C.deep : n > 0.62 ? C.scaleHi : n < 0.3 ? C.scaleLo : C.scale;
    return jitter(base, 0.06, h(x, y, z, 84));
  };
}
const nacre = (x, y, z, t) => jitter(mix(t > 0.6 ? C.nacreHi : C.nacre, C.nacrePink, h(x, y, z, 85) * 0.35), 0.03, h(x, y, z, 86));
const fin = (x, y, z) => jitter((Math.round(x + z) % 4 === 0) ? C.finHi : C.fin, 0.06, h(x, y, z, 87));

/** A flat fan of fin: ribs from base outward, webbing between, built from thin capsules. */
function finFan(R, base, dirs, len, glow = false) {
  for (const d of dirs) R.cap(base, [base[0] + d[0] * len, base[1] + d[1] * len, base[2] + d[2] * len], 0.7, 0.3, () => C.finHi);
  for (let i = 0; i < dirs.length - 1; i++) {
    for (let t = 0.15; t <= 1; t += 0.12) {
      const a = dirs[i];
      const b = dirs[i + 1];
      const p = [base[0] + a[0] * len * t, base[1] + a[1] * len * t, base[2] + a[2] * len * t];
      const q = [base[0] + b[0] * len * t, base[1] + b[1] * len * t, base[2] + b[2] * len * t];
      R.cap(p, q, 0.5, 0.5, fin, [1, 1, 1], glow);
    }
  }
}

/** Ten body segments, front to back: [z0, z1, radius0, radius1]. Head and neck rise ahead of them. */
export const SEGS = [];
{
  let z = 18;
  for (let i = 0; i < 10; i++) {
    const len = 14 - i * 0.3;
    const r0 = Math.max(1.6, 7 - Math.max(0, i - 1) * 0.62);
    const r1 = Math.max(1.2, 7 - Math.max(0, i) * 0.62);
    SEGS.push([z, z - len, r0, r1]);
    z -= len;
  }
}
const CY = 8;

function sculpt() {
  const R = new Rig(-24, -4, -132, 24, 46, 64, 1);

  // Neck: rises from the body, a little narrower, spikes continuing up it.
  R.own('neck');
  R.cap([0, CY, 18], [0, CY + 14, 34], 6.4, 5.2, scales(CY + 7, 6));
  for (let t = 0.1; t < 0.95; t += 0.28) R.cap([0, CY + 6 + t * 14, 18 + t * 16], [0, CY + 13 + t * 14, 14 + t * 16], 1.6, 0.3, nacre);

  // Head: a long draconic skull with a finned crest, glowing eyes and a row of teeth.
  R.own('head');
  const HY = CY + 15;
  R.ell([0, HY + 1, 37], [5.6, 4.6, 6], scales(HY, 5));
  R.cap([0, HY, 40], [0, HY - 1, 54], 4.4, 2.6, scales(HY - 1, 4), [1.1, 0.7, 1]);
  R.box(-3.2, HY - 3.4, 42, 3.2, HY - 2.6, 54, () => C.mouth);
  for (const s of [1, -1]) {
    R.ell([s * 3.4, HY + 2.4, 41], [1.5, 1.1, 1.6], () => C.eye, true);
    R.set(s * 4.4, HY + 2.6, 41.5, C.foam, true);
    R.cap([s * 1.4, HY + 3.6, 38.5], [s * 2.6, HY + 4.4, 44], 0.8, 0.5, () => C.deep); // brow
    for (let z = 43; z <= 53; z += 1.7) R.cap([s * (3.2 - (z - 43) * 0.1), HY - 3, z], [s * (3.2 - (z - 43) * 0.1), HY - 4.6, z + 0.3], 0.5, 0.15, () => C.tooth);
    // Side fins of the crest: swept back from the cheeks.
    finFan(R, [s * 4.8, HY + 1, 35], [[s * 0.7, 0.5, -0.5], [s * 0.9, 0.1, -0.45], [s * 0.85, -0.3, -0.45]], 7);
    R.ell([s * 1, HY, 54.4], [0.6, 0.5, 0.5], () => C.deep);
  }
  // Crest: a tall central fin with three nacre horns at its front.
  finFan(R, [0, HY + 4.4, 36], [[0, 1, 0.35], [0, 1, -0.2], [0, 0.6, -0.8]], 9);
  for (const [dz, l] of [[2, 6], [-1, 8], [-4, 6]]) R.cap([0, HY + 4, 38 + dz], [0, HY + 4 + l, 34 + dz], 1.2, 0.3, nacre);

  R.own('jaw');
  R.cap([0, HY - 3.6, 37], [0, HY - 4.2, 52], 3.8, 2.2, scales(HY - 6, 3), [1.1, 0.6, 1]);
  R.box(-2.6, HY - 3.6, 42, 2.6, HY - 3, 51, () => C.mouth);
  for (const s of [1, -1]) for (let z = 42; z <= 51; z += 1.8) R.cap([s * (2.6 - (z - 42) * 0.08), HY - 3.4, z], [s * (2.6 - (z - 42) * 0.08), HY - 1.8, z + 0.2], 0.5, 0.15, () => C.tooth);

  // Body segments: each its own joint for the swim undulation. Large nacre spikes on the back, wing fins on the
  // sides of segments 1-4, fin frills along the tail.
  SEGS.forEach(([z0, z1, r0, r1], i) => {
    R.own(`s${i}`);
    R.cap([0, CY, z0], [0, CY, z1], r0, r1, scales(CY, (r0 + r1) / 2), [1.05, 0.92, 1]);
    const zm = (z0 + z1) / 2;
    const rm = (r0 + r1) / 2;
    if (i < 8) {
      const L = Math.max(3, 10 - i * 0.9);
      R.cap([0, CY + rm * 0.8, zm + 2], [0, CY + rm * 0.8 + L, zm - L * 0.45], Math.max(1, rm * 0.32), 0.3, nacre);
      if (i < 6) for (const s of [1, -1]) R.cap([s * rm * 0.45, CY + rm * 0.7, zm - 4], [s * rm * 0.6, CY + rm * 0.7 + L * 0.4, zm - 6], 0.8, 0.2, nacre);
    } else {
      finFan(R, [0, CY + rm * 0.7, zm + 3], [[0, 1, 0.2], [0, 1, -0.6], [0, 0.4, -1]], 5);
    }
    if (i >= 1 && i <= 4) {
      for (const s of [1, -1]) {
        R.own(`w${i}${s > 0 ? 'L' : 'R'}`);
        finFan(R, [s * rm * 0.9, CY + rm * 0.3, zm + 2], [[s, 0.45, 0.25], [s, 0.25, -0.35], [s * 0.85, 0, -0.8]], 7 - i * 0.6, true);
      }
    }
    if (i === 9) {
      // The tail fluke: a broad vertical fin.
      R.own('fluke');
      finFan(R, [0, CY, z1 + 1], [[0, 1, -0.6], [0, 0.4, -1], [0, -0.3, -1], [0, -0.8, -0.6]], 11, true);
    }
  });

  // Four short limbs: a stubby arm to a webbed flipper-claw with three pale talons.
  const limb = (id, s, z) => {
    R.own(id);
    R.cap([s * 5, CY - 2, z], [s * 9, CY - 5, z + 1.5], 2, 1.6, scales(CY - 3, 2));
    R.ell([s * 9.8, CY - 6, z + 3], [2.4, 0.9, 2.8], fin);
    for (const d of [-1, 0, 1]) R.cap([s * (9.8 + d * 0.9), CY - 6, z + 5], [s * (10 + d * 1.4), CY - 6.6, z + 7.2], 0.5, 0.2, () => C.claw);
  };
  limb('FL', 1, SEGS[0][1] + 4);
  limb('FR', -1, SEGS[0][1] + 4);
  limb('BL', 1, SEGS[4][1] + 4);
  limb('BR', -1, SEGS[4][1] + 4);
  return R;
}

const SPEC = (() => {
  const HY = CY + 15;
  const s = [
    { id: 's0', parent: null, pivot: [0, CY, SEGS[0][0]] },
    { id: 'neck', parent: 's0', pivot: [0, CY, 18] },
    { id: 'head', parent: 'neck', pivot: [0, HY, 34] },
    { id: 'jaw', parent: 'head', pivot: [0, HY - 3.4, 38] },
  ];
  for (let i = 1; i < SEGS.length; i++) s.push({ id: `s${i}`, parent: `s${i - 1}`, pivot: [0, CY, SEGS[i][0]] });
  for (let i = 1; i <= 4; i++) for (const side of ['L', 'R']) s.push({ id: `w${i}${side}`, parent: `s${i}`, pivot: [(side === 'L' ? 1 : -1) * 5, CY + 2, (SEGS[i][0] + SEGS[i][1]) / 2 + 2] });
  s.push({ id: 'fluke', parent: 's9', pivot: [0, CY, SEGS[9][1] + 1] });
  s.push({ id: 'FL', parent: 's0', pivot: [5, CY - 2, SEGS[0][1] + 4] });
  s.push({ id: 'FR', parent: 's0', pivot: [-5, CY - 2, SEGS[0][1] + 4] });
  s.push({ id: 'BL', parent: 's4', pivot: [5, CY - 2, SEGS[4][1] + 4] });
  s.push({ id: 'BR', parent: 's4', pivot: [-5, CY - 2, SEGS[4][1] + 4] });
  return s;
})();

let kind = null;
export function buildGrandiose() {
  if (!kind) kind = makeKind(sculpt(), SPEC, GRAND_S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat);
  const parts = {
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    body: g.s0,
    segs: SEGS.map((_, i) => g[`s${i}`]),
    wings: [1, 2, 3, 4].map((i) => [g[`w${i}L`], g[`w${i}R`]]),
    fluke: g.fluke,
    legs: [g.FL, g.FR, g.BL, g.BR],
  };
  return { root, mat, parts, tris: kind.tris };
}
