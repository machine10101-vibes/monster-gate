import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { S } from '../data/pirates.js';
import { VoxelModel } from '../engine/voxel.js';
import { greedyMesh } from './greedyMesh.js';
import { DETAIL, ARM, LEG, usePirateVariant, paintTorso, paintHead, paintJaw, paintHat, paintKnot, paintArm, paintFingers, paintLeg, paintCloth, paintSword } from './piratePaint.js';

/**
 * Pirate rig. Painted grids are meshed once per variant and cloned for every spawn, so a crowd of
 * pirates only pays for the (cheap) group clone and one toon material each.
 */
const templ = toonMaterial({ vertexColors: true });

/**
 * Voxels per rig unit: every part is carved at S / RES. Seven pirates plus six cursed pirates can
 * share a screen on a tablet, so the parts are meshed greedily (flat tones fold into single quads)
 * to keep each creature inside its triangle budget at this resolution.
 */
export const RES = DETAIL;

/** Meshes a painted part with its pivot at the origin. Geometry is shared by every clone. */
function meshOf(part) {
  const g = greedyMesh(part.M, part.ox, part.oy, part.oz, templ, S / (part.res || RES), part.flat);
  g.traverse((o) => {
    if (o.isMesh) o.userData.sharedGeo = true;
  });
  return g;
}
const CACHE = new Map();

function piece(key, make) {
  let g = CACHE.get(key);
  if (!g) {
    g = meshOf(make());
    CACHE.set(key, g);
  }
  return g.clone(true);
}

export const HIP_Y = 43;
export const ARM_X = 15;
export const LEG_X = 5.3;

const LIMBS = new Map();

function rows(M, y0, y1) {
  const out = new VoxelModel(M.sx, M.sy, M.sz);
  for (let z = 0; z < M.sz; z++)
    for (let y = Math.max(0, y0); y < Math.min(M.sy, y1); y++)
      for (let x = 0; x < M.sx; x++) out.data[out.idx(x, y, z)] = M.data[M.idx(x, y, z)];
  return out;
}

/** Splits a limb `joint` units below its pivot: the upper piece hangs from the pivot, the lower from the joint. */
function splitLimb(part, joint) {
  const jy = part.oy - joint * RES;
  const j = Math.round(jy);
  const upper = meshOf({ ...part, M: rows(part.M, j, part.M.sy) });
  const lower = meshOf({ ...part, M: rows(part.M, 0, j + 1), oy: jy });
  lower.scale.set(0.975, 1, 0.975);
  return { upper, lower };
}

function limbPieces(key, make, joint) {
  if (!LIMBS.has(key)) LIMBS.set(key, splitLimb(make(), joint));
  const p = LIMBS.get(key);
  return { upper: p.upper.clone(true), lower: p.lower.clone(true) };
}

/**
 * How a fighter on this rig holds a weapon between blows: shoulder, elbow, and the weapon's own pitch (0 level, down
 * positive), from which the wrist follows. The point is up and forward, never at the floor.
 */
export const GUARD = { rx: -0.25, rz: 0.04, re: -0.95, rb: -0.7 };
/** A weapon too heavy for that rests on the shoulder. */
export const SHOULDERED = { rx: -0.55, rz: 0.22, re: -1.5, rb: -2.25 };
/** A staff stands upright, held `parts.staff` voxels up its shaft. */
export const STAFF_PITCH = -1.5;

/** A crossbow is carried level before the body in the left hand. */
export const LEVELLED = { lx: -0.4, lz: 0.02, le: -1.05 };

/** The pose a model stands in before anything moves it: the codex, the landing page. */
function standReady(parts) {
  const g = parts.shouldered ? SHOULDERED : GUARD;
  const rb = parts.staff ? STAFF_PITCH : g.rb;
  parts.armR.rotation.set(g.rx, 0, g.rz);
  parts.elbowR.rotation.x = g.re;
  parts.handR.rotation.x = rb - g.rx - g.re;
  if (parts.staff) parts.sword.position.z = -parts.staff * S;
  if (parts.levelled) {
    parts.armL.rotation.set(LEVELLED.lx, 0, -LEVELLED.lz);
    parts.elbowL.rotation.x = LEVELLED.le;
  }
}

/**
 * `variant` dresses the same rig differently: `tag` keys its meshes, `pal` lays its tones over the pirate's own, and
 * `extras(parts, piece)` may hang more pieces on the rig (the Pirate King's beard, plume, cape and blunderbuss).
 */
export function buildPirateRig(undead, variant = null) {
  usePirateVariant(variant?.pal);
  try {
    return rig(undead, variant);
  } finally {
    usePirateVariant(null);
  }
}

function rig(undead, variant) {
  const tag = (undead ? 'u' : 'l') + (variant?.tag || '');
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const root = new THREE.Group();
  const hip = new THREE.Group();
  hip.position.y = HIP_Y * S;
  root.add(hip);

  const upper = new THREE.Group();
  hip.add(upper);
  upper.add(piece('torso' + tag, variant?.torso ?? (() => paintTorso(undead))));

  const head = new THREE.Group();
  head.position.set(0, 26.6 * S, 0.2 * S);
  head.add(piece('head' + tag, variant?.head ?? (() => paintHead(undead))));
  upper.add(head);

  let jaw = null;
  if (undead) {
    jaw = new THREE.Group();
    jaw.position.set(0, 1.5 * S, -3.4 * S);
    jaw.add(piece('jaw' + tag, () => paintJaw()));
    head.add(jaw);
  }

  const hat = new THREE.Group();
  hat.position.set(0, (undead ? 14.5 : 12.5) * S, 0.2 * S);
  hat.add(piece('hat' + tag, variant?.hat ?? (() => paintHat(undead))));
  head.add(hat);

  const knot = new THREE.Group();
  knot.position.set(5.9 * S, (undead ? 14.6 : 12.6) * S, -6.4 * S);
  knot.rotation.set(0.1, 0.5, -0.12);
  knot.add(piece('knot' + tag, () => paintKnot(undead)));
  head.add(knot);

  const arms = [];
  const swordArm = 1;
  for (const side of [-1, 1]) {
    const grip = side === swordArm;
    const { upper: au, lower: al } = limbPieces(`arm${tag}${side}${grip ? 'g' : ''}`, () => paintArm(undead, side, grip), ARM.elbow);
    const shoulder = new THREE.Group();
    shoulder.position.set(side * ARM_X * S, 22 * S, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -ARM.elbow * S;
    elbow.add(al);
    shoulder.add(au, elbow);
    const hand = new THREE.Group();
    hand.position.set(0, -(ARM.hand - ARM.elbow) * S, 0);
    elbow.add(hand);
    let fingers = null;
    if (undead && !grip) {
      fingers = new THREE.Group();
      fingers.position.set(0, -(ARM.hand + 0.1 - ARM.elbow) * S, 0);
      fingers.add(piece('fingers' + tag + side, () => paintFingers(side)));
      elbow.add(fingers);
    }
    upper.add(shoulder);
    arms.push({ shoulder, elbow, hand, fingers });
  }
  const [armL, armR] = arms;

  const sword = new THREE.Group();
  if (variant?.sword !== null) sword.add(piece('sword' + tag, variant?.sword ?? (() => paintSword(undead))));
  sword.rotation.x = Math.PI / 2;
  armR.hand.add(sword);

  const legs = [];
  for (const side of [-1, 1]) {
    const { upper: lu, lower: ll } = limbPieces(`leg${tag}${side}`, variant?.leg ?? (() => paintLeg(undead, side > 0 ? 1 : 0, variant?.bootTrim)), LEG.knee);
    const thigh = new THREE.Group();
    thigh.position.set(side * LEG_X * S, 0, 0);
    const knee = new THREE.Group();
    knee.position.y = -LEG.knee * S;
    knee.add(ll);
    thigh.add(lu, knee);
    hip.add(thigh);
    legs.push({ thigh, knee });
  }
  const [legL, legR] = legs;

  const cloths = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(0, 1 * S, 0);
    g.add(piece(`cloth${tag}${side}`, () => variant?.cloth ? variant.cloth(side) : paintCloth(undead, side)));
    hip.add(g);
    cloths.push(g);
  }

  const parts = {
    hip,
    body: upper,
    head,
    jaw,
    hat,
    knot,
    armL: armL.shoulder,
    armR: armR.shoulder,
    elbowL: armL.elbow,
    elbowR: armR.elbow,
    handL: armL.hand,
    handR: armR.hand,
    fingersL: armL.fingers,
    sword,
    legL: legL.thigh,
    legR: legR.thigh,
    kneeL: legL.knee,
    kneeR: legR.knee,
    clothL: cloths[0],
    clothR: cloths[1],
  };
  variant?.extras?.(parts, (key, make) => piece(key + tag, make));
  if (parts.sword.visible || parts.levelled) standReady(parts);

  root.traverse((o) => {
    if (o.isMesh && o.material === templ) o.material = mat;
  });
  root.scale.setScalar(1);

  return { root, mat, parts };
}

export const buildPirate = () => buildPirateRig(false);
export const buildCursedPirate = () => buildPirateRig(true);
