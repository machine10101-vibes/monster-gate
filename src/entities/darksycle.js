import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { FORE, HIND, JAW, NECK, NECK_LIE, TAIL, TAIL_LIE, U, darksycleForm } from './darksycleForm.js';
import { drapeWing, hangWings } from './darksycleWing.js';
import { settleDarksycle, standDarksycle } from './darksycleAnim.js';

/**
 * The Darksycle Dragon: graphite plated body, violet wings on dark finger bones, a blue crystal crest, antlers and tail
 * blade, and a glowing heart. Matches docs/reference/darksycle-dragon.jpg. This is his skeleton: the carved pieces
 * (src/entities/darksycleForm.js) and the wings (src/entities/darksycleWing.js) on their joints. How he moves is in
 * src/entities/darksycleAnim.js.
 *
 * Every joint is at zero as he stands at rest.
 */

/**
 * The game's toon material, with crystal and thin skin lit from within: the bluer a colour, the more light it gives
 * back of its own, by `glow`, which his animation raises as he gathers his breath.
 */
function duskMaterial(glow, opts = {}) {
  const m = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), ...opts });
  m.userData.glow = { value: glow };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDusk = m.userData.glow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDusk;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (smoothstep(0.1, 0.42, diffuseColor.b - diffuseColor.r) * uDusk);');
  };
  m.customProgramCacheKey = () => 'dusk';
  return m;
}

export function buildDarksycleDragon() {
  const { geos } = darksycleForm();
  const mat = duskMaterial(0.3);
  const sailMat = duskMaterial(0.3, { side: THREE.DoubleSide });
  // The heart and the eyes keep their blue: the game's tone mapping would bleach them white.
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const piece = (id) => {
    const g = new THREE.Group();
    for (const k of ['solid', 'glow']) {
      if (!geos[id][k]) continue;
      const m = new THREE.Mesh(geos[id][k], k === 'solid' ? mat : lit);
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

  const root = new THREE.Group();
  const bodyG = joint(root, 0, 7, 0);
  const body = piece('haunch');
  bodyG.add(body);
  const chest = joint(bodyG, 0, 5, -2);
  const ribs = piece('chest');
  chest.add(ribs);

  // The neck: five bones up out of the chest, each lying as it was carved.
  const necks = [];
  NECK.forEach((L, i) => {
    const was = NECK[i - 1];
    necks.push(i ? joint(necks[i - 1], 0, -Math.sin(NECK_LIE[i - 1]) * was, Math.cos(NECK_LIE[i - 1]) * was, `neck${i}`) : joint(chest, 0, 8.4, 15.4, 'neck0'));
  });
  // The first bone of the neck, and of the tail, turns about the length of him outermost: laid out on his side, they lie flat.
  necks[0].rotation.order = 'ZYX';
  const end = NECK.length - 1;
  const head = joint(necks[end], 0, -Math.sin(NECK_LIE[end]) * NECK[end], Math.cos(NECK_LIE[end]) * NECK[end], 'head');
  const jaw = joint(head, ...JAW, 'jaw');

  const tail = [];
  TAIL_LIE.forEach((_, i) => {
    const was = TAIL[i - 1];
    tail.push(i ? joint(tail[i - 1], 0, Math.sin(TAIL_LIE[i - 1]) * was, -Math.cos(TAIL_LIE[i - 1]) * was, i < TAIL.length ? `tail${i}` : 'blade') : joint(bodyG, 0, 6.5, -20.6, 'tail0'));
  });

  tail[0].rotation.order = 'ZYX';

  const legs = [];
  const knees = [];
  const hocks = [];
  const paws = [];
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const B = front ? FORE : HIND;
    const hip = front ? joint(chest, side * 6, 0.2, 9.5, 'upperArm') : joint(bodyG, side * 5.2, 5.8, -12, 'thigh');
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

  const wing = hangWings(chest, [4.4, 8, 8], piece, sailMat);
  const parts = {
    body, bodyG, chest, ribs, neck: necks[0], necks, head, jaw, legs, knees, hocks, paws, tail, wing,
    wings: wing.map((w) => w.shoulder), wingsOuter: wing.map((w) => w.elbow), wingJoints: wing.map((w) => [w.elbow, w.wrist]),
    // Turned by his signature attack (src/entities/bossSpecialPoses.js): how far his front feet are off the ground.
    reared: new THREE.Object3D(), glowMats: [lit], mats: [mat, sailMat],
  };
  const model = { root, mat, parts, settle: settleDarksycle };
  standDarksycle(model);
  for (const w of wing) drapeWing(w);
  return model;
}
