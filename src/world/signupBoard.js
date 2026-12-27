import * as THREE from 'three';
import { shade } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { BRASS_C, IRON_C, IRON_DARK, OAK, OAK_DARK, kite, lantern, sword } from './furnish.js';

/**
 * What holds up the Colosseum's sign-up board (colosseum.js paints its face): two oak posts on stone feet, a moulded
 * frame, a sill on knees, a cornice with the arena's arms over it, and two lanterns for the light that falls on it.
 * The board stands on the ground at its middle and faces +z; `x` is how far out its posts are, and the painted face
 * runs from y0 to y1 with its front and back at z = +-deep.
 */
export function buildSignupFrame({ x: px, y0, y1, deep }) {
  const [K, G] = [new Joiner(17), new Joiner(17)];
  G.foot = 1;
  G.vary = 0;
  const wood = { stuff: SKIN.WOOD };
  const gilt = { stuff: SKIN.BRASS };
  const UP = [0, 1, 0];
  for (const s of [-1, 1]) {
    const x = s * px;
    const foot = (r, a, b, t) => K.hexa([[-r, a, -r], [r, a, -r], [r, a, r], [-r, a, r], [-r * t, b, -r * t], [r * t, b, -r * t], [r * t, b, r * t], [-r * t, b, r * t]].map(([p, q, z]) => [x + p, q, z]), 0xb7ae9e, { skip: 'n', stuff: SKIN.STONE });
    foot(0.28, -0.1, 0.22, 1);
    foot(0.28, 0.22, 0.3, 0.76);
    K.box(x - 0.17, 0.3, -0.17, x + 0.17, 0.92, 0.17, OAK_DARK, { ...wood, grain: UP, skip: 'n' });
    K.box(x - 0.14, 0.92, -0.14, x + 0.14, y1 + 0.02, 0.14, OAK, { ...wood, grain: UP, skip: 'nf' });
    for (const y of [0.36, 0.78]) K.box(x - 0.18, y, -0.18, x + 0.18, y + 0.055, 0.18, IRON_C, { stuff: SKIN.IRON });
    // The knees that carry the sill.
    for (const e of [-1, 1]) K.line([[x + e * 0.12, 0.72, 0], [x + e * 0.17, 0.9, 0], [x + e * 0.26, 1.03, 0], [x + e * 0.34, y0 - 0.12, 0]], 0.05, shade(OAK_DARK, 1.12), { sides: 6, ...wood });
    for (const f of [-1, 1]) for (const y of [1.75, 2.85, 3.95]) K.turn([x, y, f * 0.14], 'z', [[0.045, 0], [0.036, f * 0.022, BRASS_C], [0, f * 0.034, BRASS_C]], { sides: 8, ...gilt });
    // Its lantern, on an arm out of the post.
    K.bar([x, 4.06, 0.12], [x, 4.06, 0.56], 0.045, 0.05, IRON_DARK, { up: UP, stuff: SKIN.IRON });
    K.line([[x, 3.7, 0.14], [x, 3.8, 0.2], [x, 3.96, 0.34], [x, 4.04, 0.46]], 0.018, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
    const at = [x, 3.46, 0.5];
    K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.27, h: 0.47 })));
  }
  // The moulding round the painted face, on both sides, with a gilt bead inside it.
  const [ix, w] = [px - 0.14, 0.13];
  for (const f of [-1, 1]) {
    const z = (d) => f * (deep + d);
    const strip = (a, b, c, d, t, color, o) => K.box(a, b, z(-0.02), c, d, z(t), color, { ...o, skip: 'a' });
    strip(-ix, y1 - 0.2, ix, y1, 0.035, OAK_DARK, wood);
    strip(-ix, y0, ix, y0 + 0.2, 0.035, OAK_DARK, wood);
    for (const s of [-1, 1]) {
      strip(s * ix, y0 + 0.2, s * (ix - w), y1 - 0.2, 0.035, OAK_DARK, { ...wood, grain: UP });
      strip(s * (ix - w), y0 + 0.2, s * (ix - w - 0.03), y1 - 0.2, 0.022, BRASS_C, gilt);
    }
    strip(-ix + w, y1 - 0.23, ix - w, y1 - 0.2, 0.022, BRASS_C, gilt);
    strip(-ix + w, y0 + 0.2, ix - w, y0 + 0.23, 0.022, BRASS_C, gilt);
  }
  // The sill and the cornice, each oak over gilt.
  K.box(-px - 0.4, y0 - 0.08, -0.22, px + 0.4, y0, 0.22, OAK, wood);
  K.box(-px - 0.34, y0 - 0.13, -0.17, px + 0.34, y0 - 0.08, 0.17, BRASS_C, { ...gilt, skip: 'f' });
  K.box(-px - 0.24, y1, -0.17, px + 0.24, y1 + 0.07, 0.17, OAK_DARK, { ...wood, skip: 'f' });
  for (let k = 0; k < 21; k++) for (const f of [-1, 1]) K.box(-2.5 + k * 0.25 - 0.045, y1 + 0.005, f * 0.17, -2.5 + k * 0.25 + 0.045, y1 + 0.07, f * 0.205, BRASS_C, { ...gilt, skip: 'af' });
  K.box(-px - 0.34, y1 + 0.07, -0.21, px + 0.34, y1 + 0.12, 0.21, BRASS_C, { ...gilt, skip: 'f' });
  K.next();
  // Weathered to both sides so that it sheds the rain.
  const c = [px + 0.42, y1 + 0.12];
  K.hexa([[-c[0], c[1], -0.25], [c[0], c[1], -0.25], [c[0], c[1], 0.25], [-c[0], c[1], 0.25], [-c[0], c[1] + 0.05, -0.25], [c[0], c[1] + 0.05, -0.25], [c[0], c[1] + 0.05, 0.25], [-c[0], c[1] + 0.05, 0.25]], OAK, { ...wood, skip: 'f' });
  for (const f of [-1, 1]) K.next().of(SKIN.WOOD, [1, 0, 0]).face([[-c[0], c[1] + 0.05, f * 0.25], [c[0], c[1] + 0.05, f * 0.25], [c[0], c[1] + 0.13, 0], [-c[0], c[1] + 0.13, 0]], [0, 1, f * 0.3], OAK);
  K.of(SKIN.WOOD);
  for (const s of [-1, 1]) K.face([[s * c[0], c[1] + 0.05, -0.25], [s * c[0], c[1] + 0.05, 0.25], [s * c[0], c[1] + 0.13, 0]], [s, 0, 0], shade(OAK, 1.1));
  K.of();
  // Over it, two swords crossed behind a shield.
  const top = c[1] + 0.1;
  for (const s of [-1, 1]) K.in([s * 0.37, top + 0.03, s * 0.022 - 0.01], { roll: s * 1.02 }, () => sword(K, { len: 0.82, wide: 0.055 }));
  K.in([0, top - 0.04, 0.045], 0, () => kite(K, { w: 0.36, h: 0.46, paint: 0xa8322e }));
  return pieces(K, G);
}

/** The frame as meshes, ready to stand about the painted face. */
export function signupFrame(size) {
  const mats = {
    solid: withSkins(toonMaterial({ vertexColors: true })),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  return buildSignupFrame(size).map(({ geo, kind }) => {
    const mesh = new THREE.Mesh(geo, mats[kind]);
    mesh.castShadow = mesh.receiveShadow = kind === 'solid';
    return mesh;
  });
}
