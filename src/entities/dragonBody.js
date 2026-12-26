import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { drapeWing, hangWings } from './dragonSail.js';
import { settleDragon, standDragon } from './dragonMoves.js';

/**
 * The skeleton the great dragons share: the Darksycle Dragon, Volcanum and the Giant Budge Dragon, each of whom brings
 * his own carved pieces and the measure of his bones (`frame`: src/entities/darksycleForm.js, src/entities/volcanumForm.js,
 * src/entities/giantBudgeForm.js). A back in two parts, a
 * neck of five bones, a tail of eight, four legs of four and two wings of three with skin drawn between their fingers
 * (src/entities/dragonSail.js). How it moves is in src/entities/dragonMoves.js.
 *
 * Every joint is at zero as he stands at rest.
 */
const U = 0.05;

/**
 * The game's toon material, with some of its colours lit from within: the further a colour leans from one channel to
 * another ('b' over 'r' is crystal and thin skin, 'r' over 'b' is fire), the more light it gives back of its own, by
 * `userData.glow`, which his animation raises as he gathers his breath.
 */
export function litFrom(over, under, [from, to], glow, opts = {}) {
  const m = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), ...opts });
  m.userData.glow = { value: glow };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDusk = m.userData.glow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDusk;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (smoothstep(${from.toFixed(3)}, ${to.toFixed(3)}, diffuseColor.${over} - diffuseColor.${under}) * uDusk);`);
  };
  m.customProgramCacheKey = () => `dragon-${over}${under}-${from}-${to}`;
  return m;
}

/**
 * Hangs one together. `form` is his carved kind ({ geos }), `hide` and `sail` his materials. What glows has its own
 * colour whatever the light, the game's tone mapping left out, which would bleach it white; the pieces listed in `flue`
 * glow each on a material of its own, in that order, so that light can run along them (`parts.flue`). `hem` is the
 * material of what burns on his wings.
 */
export function buildDragon({ form: { geos }, frame, ways, hide, sail, flue = [], hem = null }) {
  const mat = hide;
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flues = flue.map(() => lit.clone());
  const piece = (id) => {
    const g = new THREE.Group();
    for (const k of ['solid', 'glow']) {
      if (!geos[id]?.[k]) continue;
      const m = new THREE.Mesh(geos[id][k], k === 'solid' ? mat : flues[flue.indexOf(id)] || lit);
      m.castShadow = k === 'solid';
      m.userData.sharedGeo = true;
      g.add(m);
    }
    return g;
  };
  const joint = (parent, x, y, z, ...ids) => {
    const g = new THREE.Group();
    g.position.set(x * U, y * U, z * U);
    for (const id of ids) g.add(piece(id));
    parent.add(g);
    return g;
  };
  const { at, neck: NECK, neckLie, tail: TAIL, tailLie } = frame;

  const root = new THREE.Group();
  const bodyG = joint(root, ...at.body);
  const body = piece('haunch');
  bodyG.add(body);
  const chest = joint(bodyG, ...at.chest);
  const ribs = piece('chest');
  chest.add(ribs);

  // The neck: five bones up out of the chest, each lying as it was carved.
  const necks = [];
  NECK.forEach((L, i) => {
    const was = NECK[i - 1];
    necks.push(i ? joint(necks[i - 1], 0, -Math.sin(neckLie[i - 1]) * was, Math.cos(neckLie[i - 1]) * was, `neck${i}`) : joint(chest, ...at.neck, 'neck0'));
  });
  // The first bone of the neck, and of the tail, turns about the length of him outermost: laid out on his side, they lie flat.
  necks[0].rotation.order = 'ZYX';
  const end = NECK.length - 1;
  const head = joint(necks[end], 0, -Math.sin(neckLie[end]) * NECK[end], Math.cos(neckLie[end]) * NECK[end], 'head');
  const jaw = joint(head, ...frame.jaw, 'jaw');

  const tail = [];
  tailLie.forEach((_, i) => {
    const was = TAIL[i - 1];
    tail.push(i ? joint(tail[i - 1], 0, Math.sin(tailLie[i - 1]) * was, -Math.cos(tailLie[i - 1]) * was, i < TAIL.length ? `tail${i}` : 'blade') : joint(bodyG, ...at.tail, 'tail0'));
  });
  tail[0].rotation.order = 'ZYX';

  const legs = [];
  const knees = [];
  const hocks = [];
  const paws = [];
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const B = front ? frame.fore : frame.hind;
    const [x, y, z] = front ? at.fore : at.hind;
    const hip = joint(front ? chest : bodyG, side * x, y, z, front ? 'upperArm' : 'thigh');
    // Out to the side first and then forward and back, so that a foot can be put exactly where it is wanted.
    hip.rotation.order = 'ZXY';
    const knee = joint(hip, 0, -B.upper, 0, front ? 'lowerArm' : 'shank');
    const hock = joint(knee, 0, -B.lower, 0, front ? 'palm' : 'hock');
    const paw = joint(hock, 0, -B.palm, 0, front ? 'paw' : 'foot');
    for (const g of [hip, knee, hock, paw]) g.children[0].scale.x = side;
    legs.push(hip);
    knees.push(knee);
    hocks.push(hock);
    paws.push(paw);
  }

  const wing = hangWings(chest, at.wing, piece, sail, frame.wing, hem);
  const parts = {
    body, bodyG, chest, ribs, neck: necks[0], necks, head, jaw, legs, knees, hocks, paws, tail, wing,
    wings: wing.map((w) => w.shoulder), wingsOuter: wing.map((w) => w.elbow), wingJoints: wing.map((w) => [w.elbow, w.wrist]),
    // Turned by his signature attack (src/entities/bossSpecialPoses.js): how far his front feet are off the ground, and
    // how far all four are flung out from him.
    reared: new THREE.Object3D(), splay: new THREE.Object3D(), glowMats: [lit, ...flues, ...(hem ? [hem] : [])], flue: flues, hem, mats: [mat, sail],
  };
  const model = { root, mat, parts, kin: { frame, ways }, settle: settleDragon };
  standDragon(model);
  for (const w of wing) drapeWing(w);
  return model;
}
