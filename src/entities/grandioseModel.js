import * as THREE from 'three';
import { litFrom } from './dragonBody.js';
import { hangWings } from './dragonSail.js';
import { tone } from './dragonPaint.js';
import { makeFins } from './finSail.js';
import { ARM, BACK, BACK_R, FIN, GRAND_U as U, JAW, NECK, WING, grandioseForm } from './grandioseForm.js';
import { FLUKE, SAIL, standSerpent } from './grandioseMoves.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto, hung together: the pieces of src/entities/grandioseForm.js on their
 * joints, a neck of six bones up out of his shoulders and a back of eleven behind them; two great wings, two webbed hands, and
 * the fins drawn over it all. How he moves is in src/entities/grandioseMoves.js. +z is forward, +y is up.
 */
export const GRAND_S = U;
const { abs } = Math;
const { LEAF, RIM, NACRE, LAMP } = FIN;
const frac = (v) => v - Math.floor(v);

/** The skin of a fin: dark at the root and bright out toward the hem, veined, and pale along the edge of it. */
const skin = ({ p, u, v, j, hem }) => {
  if (hem) return RIM;
  return tone(LEAF, 0.06 + v * 0.86 + abs(u - 0.5) * 0.14 + (frac(Math.sin((p + j * 7) * 12.9) * 437.5) - 0.5) * 0.08);
};
const ribbed = ({ t }) => (t > 0.86 ? LAMP[t > 0.95 ? 3 : 2] : tone(NACRE, 0.16 + t * 0.7));
const taper = (r0, r1) => (t) => (r0 + (r1 - r0) * t) * U;

const WINGS = {
  ...WING, long: [33, 36, 31, 23], wide: [-0.1, 0.36, 0.82, 1.3], shut: [0.02, 0.1, 0.18, 0.26], flank: [6, -3, -21], web: [4, 7], apron: [5, 7], torn: 0,
  thick: (t) => 0.62 - 0.44 * t,
  skin: ({ p, i, j, u, v }) => (j === 6 ? RIM : tone(LEAF, 0.05 + v * 0.84 + abs(u - 0.5) * 0.16 + (frac(Math.sin((p * 5 + i * 3 + j) * 12.9) * 437.5) - 0.5) * 0.09)),
  horn: ({ j }) => (j > 7 ? LAMP[2] : tone(NACRE, 0.14 + j * 0.085)),
};

export function buildGrandiose() {
  const { geos, tris } = grandioseForm();
  const mat = litFrom('b', 'r', [0.5, 0.95], 0.1);
  const sheet = litFrom('b', 'r', [0.16, 0.6], 0.24, { side: THREE.DoubleSide });
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const piece = (id) => {
    const g = new THREE.Group();
    for (const k of ['solid', 'glow']) {
      if (!geos[id]?.[k]) continue;
      const o = new THREE.Mesh(geos[id][k], k === 'solid' ? mat : lamps);
      o.castShadow = k === 'solid';
      o.userData.sharedGeo = true;
      g.add(o);
    }
    return g;
  };
  const joint = (parent, x, y, z, id) => {
    const g = new THREE.Group();
    g.position.set(x * U, y * U, z * U);
    if (id) g.add(piece(id));
    parent.add(g);
    return g;
  };
  const root = new THREE.Group();
  const hub = joint(root, 0, 0, 0, 's0');
  const necks = [];
  NECK.forEach((_, i) => necks.push(i ? joint(necks[i - 1], 0, 0, NECK[i - 1], `neck${i}`) : joint(hub, 0, 1.2, 1.4, 'neck0')));
  const head = joint(necks[NECK.length - 1], 0, 0, NECK[NECK.length - 1], 'head');
  const jaw = joint(head, ...JAW, 'jaw');
  const segs = [hub];
  for (let i = 1; i < BACK_R.length - 1; i++) segs.push(joint(segs[i - 1], 0, 0, -BACK, `s${i}`));
  for (const g of segs) g.rotation.order = 'YXZ';
  const fluke = joint(segs[segs.length - 1], 0, 0, -BACK, 'fluke');
  const arms = [1, -1].map((s) => {
    const id = s > 0 ? 'L' : 'R';
    const a = joint(hub, s * 5.8, -3.6, -4.4, `arm${id}`);
    const f = joint(a, 0, -ARM.upper, 0, `fore${id}`);
    return { a, f, h: joint(f, 0, -ARM.fore, 0, `hand${id}`) };
  });
  // The wings are measured in the great dragons' unit (src/entities/dragonSail.js).
  const rack = joint(hub, 0, 0, 0);
  rack.scale.setScalar(U / 0.05);
  const wing = hangWings(rack, [6.6, 3.4, -1.6], piece, sheet, WINGS, lamps);
  const fins = makeFins([
    { id: 'sail', ribs: SAIL, u: 2, v: 5, dip: 0.3, thick: taper(0.62, 0.16), skin, horn: ribbed },
    { id: 'keel', ribs: 10, u: 1, v: 3, dip: 0.24, thick: taper(0.46, 0.14), skin, horn: ribbed },
    { id: 'fluke', ribs: FLUKE.length, u: 3, v: 6, dip: 0.2, thick: taper(0.72, 0.18), skin, horn: ribbed },
    { id: 'frill', ribs: 12, u: 3, v: 5, dip: 0.24, web: (p) => p !== 5, thick: taper(0.62, 0.16), skin, horn: ribbed },
    { id: 'feeler', ribs: 4, web: false, joints: 13, thick: taper(0.58, 0.12), skin: null, horn: ({ t }) => (t > 0.7 ? LAMP[t > 0.85 ? 3 : 2] : tone(LEAF, 0.3 + t * 0.7)) },
    { id: 'beard', ribs: 5, u: 1, v: 3, dip: 0.2, thick: taper(0.42, 0.13), skin, horn: ribbed },
    { id: 'pelvic', ribs: 8, u: 2, v: 4, dip: 0.2, web: (p) => p !== 3, thick: taper(0.6, 0.16), skin, horn: ribbed },
  ], sheet, lamps);
  root.add(fins.mesh);
  const parts = {
    hub, body: hub, neck: necks[0], necks, head, jaw, segs, fluke, arms, wing, fins, bust: head,
    wings: wing.map((w) => w.shoulder), wingJoints: wing.map((w) => [w.elbow, w.wrist]), glowMats: [lamps], mats: [mat, sheet],
  };
  const model = { root, mat, parts, tris };
  standSerpent(model);
  return model;
}
