import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * The farm cow. One master grid is sculpted as a dairy cow: a deep barrel slung between square hips and high withers,
 * a dewlap, a long wedge of a head with wide ears and short upturned horns, cloven hooves, an udder and a tasselled
 * tail; she wears the farm's leather collar, a brass bell and a yellow ear tag. Then it is cut at the joints like the
 * wolf. Three coats are painted on the same beast: black and white, russet with a white face, and fawn.
 * Design units are COW.S world units; +z forward, +y up, x > 0 is the cow's left.
 */
export const COW = {
  S: 0.03,
  white: 0xf1ebdf, whiteLo: 0xd3cabb,
  horn: 0xe6dcc2, hornTip: 0x6a5c48,
  hoof: 0x2f2822, hoofHi: 0x4a4037,
  pink: 0xe0a094, pinkLo: 0xc07a72, udder: 0xe9b3a6,
  eye: 0x1a120e, eyeHi: 0x5a3a22, ink: 0x181310,
  strap: 0x6b4022, strapHi: 0x8a5630, brass: 0xd8a63c, brassHi: 0xf4d477, tag: 0xf2c93a,
};
const C = COW;
const K = 0.95;
const h = (x, y, z, s = 0) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);
/** Short hair lying down and back. */
const hair = (x, y, z, s) => hash3(Math.floor(x * 0.9), Math.floor(y * 0.4), Math.floor(z * 0.5), s);

const COATS = {
  pied: { base: 0x2b2624, lo: 0x191614, hi: 0x3c3532, muzzle: C.pink, muzzleLo: C.pinkLo, face: 'blaze' },
  russet: { base: 0x8f4526, lo: 0x6a2f19, hi: 0xa95a33, muzzle: C.pink, muzzleLo: C.pinkLo, face: 'white' },
  fawn: { base: 0xb98550, lo: 0x8d6138, hi: 0xd2a670, muzzle: 0x3a302b, muzzleLo: 0x241d1a, face: 'mealy' },
};

function sculpt(name) {
  const T = COATS[name];
  const R = new Rig(-22, -1, -35, 22, 64, 60, K);
  const white = (x, y, z) => jitter(hair(x, y, z, 3) < 0.18 ? C.whiteLo : C.white, 0.03, h(x, y, z, 4));
  const tint = (x, y, z) => {
    const s = hair(x, y, z, 5);
    // Lit along the back, darker under the belly.
    const c = mix(T.lo, T.hi, clamp((y - 18) / 34 + (s - 0.5) * 0.45, 0, 1));
    return jitter(mix(c, T.base, 0.55), 0.045, h(x, y, z, 6));
  };
  const ax = Math.abs;
  const body = (x, y, z) => {
    if (name === 'pied') {
      // Big ragged patches, different on each flank, running unbroken over the spine.
      const p = smooth2(z * 0.085 + 9, (y + x * 0.9) * 0.085 + 4, 21) + (smooth2(z * 0.3, (y + x) * 0.3, 22) - 0.5) * 0.12;
      return p > 0.47 && y > 21 ? tint(x, y, z) : white(x, y, z);
    }
    if (name === 'russet') {
      const line = 24.5 + (smooth2(z * 0.2, 2, 23) - 0.5) * 5;
      if (y < line || (z > 20 && y < 33 && ax(x) < 5.5)) return white(x, y, z);
      return tint(x, y, z);
    }
    if (y < 25 + (smooth2(z * 0.2, 5, 24) - 0.5) * 4) return jitter(mix(T.hi, C.white, 0.42), 0.03, h(x, y, z, 7));
    return tint(x, y, z);
  };
  const legCoat = (x, y, z) => {
    if (name === 'pied') return y < 17 + (h(x, 0, z, 8) - 0.5) * 3 ? white(x, y, z) : body(x, y, z);
    if (name === 'russet') return y < 13 + (h(x, 0, z, 8) - 0.5) * 3 ? white(x, y, z) : tint(x, y, z);
    return y < 14 ? jitter(T.lo, 0.05, h(x, y, z, 9)) : tint(x, y, z);
  };
  const face = (x, y, z) => {
    if (T.face === 'white') return z < 34 && ax(x) > 3 ? tint(x, y, z) : white(x, y, z);
    if (T.face === 'mealy') return z > 47.5 ? jitter(mix(T.hi, C.white, 0.55), 0.03, h(x, y, z, 10)) : z > 40 ? jitter(T.lo, 0.05, h(x, y, z, 11)) : tint(x, y, z);
    return ax(x) < 1.7 + clamp((z - 44) * 0.35, 0, 2) && y > 43 ? white(x, y, z) : tint(x, y, z);
  };

  // The barrel, slung a little low, with a shoulder at one end and square hips at the other.
  R.own('chest');
  R.ell([0, 33.5, -1], [12.4, 12.6, 19], body);
  R.ell([0, 35, 13.5], [10.6, 12.6, 10], body);
  R.ell([0, 31, 20], [7, 8.4, 6.4], body); // brisket
  R.cap([0, 45, 15], [0, 43.6, -22], 4, 4.4, body, [1.35, 0.8, 1]);
  R.ell([0, 37, -16.5], [11.4, 10.6, 9.6], body);
  for (const s of [-1, 1]) {
    R.ell([s * 6.4, 42, 12.5], [4, 5.6, 6], body); // shoulder blades
    R.ell([s * 7.8, 43.4, -13.5], [3.2, 2.8, 4.4], body); // hook bones
    R.ell([s * 5, 41, -24], [3.2, 3.6, 3], body); // pin bones
  }
  R.reown('chest', 'hips', (x, y, z) => z < -5);

  R.own('hips');
  const teat = (x, y, z) => jitter(C.udder, 0.04, h(x, y, z, 12));
  R.ell([0, 21.6, -10.5], [6.6, 4.8, 6.6], teat);
  for (const s of [-1, 1]) for (const z of [-7.6, -13]) R.cap([s * 3.2, 18, z], [s * 3.5, 15, z], 1.2, 0.8, () => C.pinkLo);

  R.own('neck');
  R.cap([0, 38.5, 18], [0, 45.5, 31.5], 9, 5.6, body, [0.78, 1.12, 1]);
  R.cap([0, 32, 21], [0, 38.5, 31], 4.6, 2, body, [0.42, 1.2, 1]); // dewlap
  // The collar round the throat, and the bell on it.
  R.stamp([0, 42, 26.5], [11, 13, 1.9], (x, y, z) => (y > 47.6 ? null : jitter(z > 26.8 ? C.strapHi : C.strap, 0.05, h(x, y, z, 13))), true);
  R.own('bell');
  R.cap([0, 33.6, 28.6], [0, 30, 29], 1.7, 2.5, (x, y, z, t, u) => (t > 0.86 ? shade(C.brass, 0.7) : x + z > 29.6 ? C.brassHi : C.brass));
  R.ell([0, 28.2, 29], [0.9, 0.9, 0.9], () => 0x4a3a22);

  R.own('head');
  R.ell([0, 48, 36], [5.6, 5.7, 6], face);
  R.cap([0, 47.6, 38], [0, 43.6, 50], 5, 3.9, face, [0.94, 1, 1]);
  for (const s of [-1, 1]) {
    R.ell([s * 4, 49.9, 39.6], [1.9, 1.7, 2.9], face); // brow
    R.ell([s * 3.7, 44.6, 38], [2.4, 3.4, 4.2], face); // cheek
  }
  // The broad wet nose.
  R.ell([0, 43.2, 51.8], [4.7, 3.4, 2.9], (x, y, z, t, u) => jitter(y < 41.6 ? T.muzzleLo : T.muzzle, 0.04, h(x, y, z, 14)));
  for (const s of [-1, 1]) {
    R.stamp([s * 2.5, 44, 54.2], [1.1, 1.2, 1.4], () => C.ink, true);
    // Large dark eyes at the side of the head, with a lit corner and a pale lid.
    R.stamp([s * 5.6, 48.1, 40.6], [2.4, 1.9, 2.2], () => (T.face === 'white' ? C.pinkLo : shade(T.lo, 0.7)), true);
    R.stamp([s * 5.7, 48.1, 40.8], [1.8, 1.35, 1.6], () => C.eye, true);
    R.stamp([s * 5.8, 48.9, 41.5], [1.4, 0.7, 0.7], () => 0xf4f0ea, true, true);
    // Short horns, out and up.
    R.cap([s * 3.6, 52, 34.6], [s * 7.4, 54.4, 35], 1.7, 1.25, (x, y, z) => jitter(C.horn, 0.04, h(x, y, z, 15)));
    R.cap([s * 7.4, 54.4, 35], [s * 8.6, 58.4, 36.4], 1.25, 0.5, (x, y, z, t) => (t > 0.6 ? C.hornTip : C.horn));
  }
  // The curl between the horns.
  R.ell([0, 53, 35.4], [3.4, 2, 3], (x, y, z, t, u) => (u > 0.8 && h(x, y, z, 16) < 0.4 ? null : T.face === 'blaze' ? white(x, y, z) : face(x, y, z)));

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('ear' + nm);
    // Wide ears, held out level like leaves.
    R.cap([s * 5.4, 50, 34], [s * 9.4, 49.2, 33], 1.6, 2.5, (x, y, z) => (z > 33.8 ? jitter(C.pink, 0.05, h(x, y, z, 17)) : tint(x, y, z)), [1, 1, 0.55]);
    R.cap([s * 9.4, 49.2, 33], [s * 13.4, 47.6, 32.4], 2.5, 0.7, (x, y, z) => (z > 33.4 ? jitter(C.pink, 0.05, h(x, y, z, 17)) : tint(x, y, z)), [1, 1, 0.55]);
    if (s > 0) R.stamp([10.6, 48.2, 33.8], [1.5, 1.9, 1.6], () => C.tag, true);

    R.own('fU' + nm);
    R.cap([s * 7, 34, 14.5], [s * 6.9, 18.5, 13.6], 5.4, 3.1, legCoat, [0.9, 1, 1]);
    R.own('fM' + nm);
    R.ell([s * 6.9, 18, 14], [2.9, 2.9, 3.1], legCoat); // knee
    R.cap([s * 6.9, 18, 13.8], [s * 6.9, 6, 13.6], 2.5, 2.2, legCoat);
    R.own('fP' + nm);
    R.ell([s * 6.9, 5.6, 13.8], [2.6, 1.8, 2.7], legCoat); // fetlock
    hoof(R, s * 6.9, 14.6);

    R.own('hU' + nm);
    R.cap([s * 7.4, 37, -18], [s * 7.8, 22.5, -13], 8, 4.4, legCoat, [0.74, 1, 1]);
    R.own('hM' + nm);
    R.cap([s * 7.8, 22.5, -13], [s * 7.2, 14.6, -21], 4, 2.6, legCoat);
    R.cap([s * 7.2, 15.8, -22.6], [s * 7.2, 13.6, -21.6], 1.8, 1.8, legCoat); // point of the hock
    R.own('hP' + nm);
    R.cap([s * 7.2, 14.6, -21], [s * 7.1, 5, -19.4], 2.6, 2.2, legCoat);
    R.ell([s * 7.1, 5.4, -19.2], [2.6, 1.8, 2.7], legCoat);
    hoof(R, s * 7.1, -18.4);
  }

  R.own('jaw');
  R.cap([0, 42.2, 38], [0, 40.2, 49.4], 3.4, 2.7, (x, y, z) => (z > 47 ? jitter(T.muzzleLo, 0.05, h(x, y, z, 18)) : face(x, y - 4, z)), [1, 0.66, 1]);

  R.own('tail1');
  R.cap([0, 45, -25], [0, 39, -28.6], 2, 1.5, body);
  R.own('tail2');
  R.cap([0, 39, -28.6], [0, 25, -29.6], 1.5, 1.1, body);
  R.own('tail3');
  R.cap([0, 25, -29.6], [0, 21, -29.6], 1.1, 1.3, body);
  R.ell([0, 16.6, -29.6], [2.5, 5.6, 2.5], (x, y, z, t, u) => (u > 0.75 && h(x, y, z, 19) < 0.45 ? null : name === 'fawn' ? jitter(T.muzzleLo, 0.1, h(x, y, z, 20)) : white(x, y, z)));

  // A sheen along the top of the back.
  R.paint((x, y, z, c, id, gx, gy, gz) => ((id === 'chest' || id === 'hips' || id === 'neck') && !R.has(gx, gy + 1, gz) && h(x, y, z, 31) < 0.16 ? shade(c, 1.12) : null));
  return R;
}

/** A cloven hoof: two dark toes with the cleft between them. */
function hoof(R, x, z) {
  for (const s of [-1, 1]) R.cap([x + s * 1.35, 3.4, z - 0.3], [x + s * 1.5, 1, z + 0.9], 1.45, 1.75, (a, y) => (y > 3.2 ? C.hoofHi : C.hoof), [0.86, 1, 1.25]);
}

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 34, 0] },
  { id: 'chest', parent: 'body', pivot: [0, 34, 0] },
  { id: 'neck', parent: 'chest', pivot: [0, 39, 17] },
  { id: 'bell', parent: 'neck', pivot: [0, 34, 28.4] },
  { id: 'head', parent: 'neck', pivot: [0, 46.5, 32.5] },
  { id: 'jaw', parent: 'head', pivot: [0, 43.4, 37] },
  { id: 'earL', parent: 'head', pivot: [5, 50, 34] },
  { id: 'earR', parent: 'head', pivot: [-5, 50, 34] },
  { id: 'fUL', parent: 'chest', pivot: [7, 34, 14.5] },
  { id: 'fML', parent: 'fUL', pivot: [6.9, 18.2, 13.7] },
  { id: 'fPL', parent: 'fML', pivot: [6.9, 6, 13.7] },
  { id: 'fUR', parent: 'chest', pivot: [-7, 34, 14.5] },
  { id: 'fMR', parent: 'fUR', pivot: [-6.9, 18.2, 13.7] },
  { id: 'fPR', parent: 'fMR', pivot: [-6.9, 6, 13.7] },
  { id: 'hips', parent: 'body', pivot: [0, 36, -5] },
  { id: 'hUL', parent: 'hips', pivot: [7.4, 36, -18] },
  { id: 'hML', parent: 'hUL', pivot: [7.8, 22.5, -13] },
  { id: 'hPL', parent: 'hML', pivot: [7.2, 14.6, -21] },
  { id: 'hUR', parent: 'hips', pivot: [-7.4, 36, -18] },
  { id: 'hMR', parent: 'hUR', pivot: [-7.8, 22.5, -13] },
  { id: 'hPR', parent: 'hMR', pivot: [-7.2, 14.6, -21] },
  { id: 'tail1', parent: 'hips', pivot: [0, 44.6, -25] },
  { id: 'tail2', parent: 'tail1', pivot: [0, 39, -28.6] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 25, -29.6] },
];

/** Planar (y, z) joint chains of a front and a hind leg, ending at the hoof that touches the ground. */
export const COW_CHAINS = {
  front: [[34, 14.5], [18.2, 13.7], [6, 13.7], [0, 15.2]],
  hind: [[36, -18], [22.5, -13], [14.6, -21], [0, -17.8]],
};

const kinds = {};
const kindOf = (coat) => (kinds[coat] ||= makeKind(sculpt(COATS[coat] ? coat : 'pied'), SPEC, C.S, { greedy: true, ao: 0.85 }));

export function buildFarmCow(coat = 'pied') {
  const k = kindOf(coat);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(k, mat);
  const parts = {
    body: g.body, chest: g.chest, hips: g.hips, neck: g.neck, head: g.head, jaw: g.jaw, bell: g.bell,
    ears: [g.earL, g.earR],
    legs: [
      { up: g.fUL, mid: g.fML, hoof: g.fPL, front: true },
      { up: g.fUR, mid: g.fMR, hoof: g.fPR, front: true },
      { up: g.hUL, mid: g.hML, hoof: g.hPL, front: false },
      { up: g.hUR, mid: g.hMR, hoof: g.hPR, front: false },
    ],
    tail: [g.tail1, g.tail2, g.tail3],
  };
  return { root, mat, parts, groups: g, coat, tris: k.tris };
}

/** Puts another coat on a cow already standing. The shapes are shared by every cow of that coat. */
export function dressCow(model, coat) {
  if (model.coat === coat || !COATS[coat]) return;
  const k = kindOf(coat);
  for (const [id, group] of Object.entries(model.groups)) {
    const mesh = group.children.find((o) => o.isMesh && o.material === model.mat);
    if (mesh && k.geos[id]?.solid) mesh.geometry = k.geos[id].solid;
  }
  model.coat = coat;
}
