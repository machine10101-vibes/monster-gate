import * as THREE from 'three';
import { buildHeld, buildHumanoid } from '../humanoid.js';
import { solveArm } from '../hunterArms.js';
import { gearMaterial } from '../gearMesh.js';
import { bendBowString, gripRoll } from '../weaponModels.js';
import { HIP_Y } from '../pirates.js';
import { S as RIG } from '../../data/pirates.js';
import { clamp } from '../../engine/voxel.js';

/**
 * The people who hold the Starfall Orrery and Castle Sangrave wear, piece for piece, the armour they leave behind: the
 * hunter's own body (src/entities/humanoid.js) dressed in the suit from the catalogue, with its joints named as the
 * swordsman's rig names them (src/entities/pirateAI.js poseRig), so the bosses' key tracks (track.js) pose it.
 *
 * `o`: {
 *   armor   what it wears, by slot, as the hunter's (set ids; a shield is held on the left arm)
 *   look    the body beneath: skin, hair, hairStyle, eye, beard, ears, hat, hatColor, tunic, sleeve, pants, boots, seed
 *   form    { chest, arm, fore, hand, thigh, shin, foot, head } each [x, y, z] how much larger that part is, and
 *           { shoulders, hips } how much further apart its arms and legs are set
 *   right, left   what each hand holds: a held kind, or { kind, s, z } for one `s` as large, held `z` further along it
 *   haft    where along the right hand's weapon the left one takes it, in metres from the first (below 0: toward the pommel)
 *   extras(parts, rig)   what no hunter has: a halo, a bell, a second cloak
 * }
 */
const GROUPS = ['upper', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'legL', 'legR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'hand', 'heldSlot', 'offhand', 'shieldG', 'backSlot', 'hipSlot', 'shieldBack', 'capeG', 'quiverG', 'neckG', 'bookG'];
const ONE = [1, 1, 1];
const SOLE = 0.12;

export function buildSuited(o) {
  const form = o.form || {};
  const H = buildHumanoid({ hero: true, style: 'real', hd: true, shared: true, ...o.look, armor: o.armor });
  const joints = new Set(GROUPS.map((n) => H[n]));
  // Everything but the hot metal, the glass and the lamps glows as this does, so a blow flashes the whole of it.
  const mat = gearMaterial();
  const keep = (root) => root.traverse((q) => {
    if (!q.isMesh) return;
    q.castShadow = !q.material.isMeshBasicMaterial;
    if (q.material.isMeshBasicMaterial) return;
    // The suit is drawn from its own painting (armorSurface.js), and only flashes with the rest.
    if (q.material.look) (q.material = q.material.clone()).emissive = mat.emissive;
    else q.material = mat;
  });

  /** Makes what hangs straight from a joint larger or smaller, and leaves the joints below it as they are. */
  const swell = (joint, by = ONE) => {
    if (by.every((v) => v === 1)) return;
    const g = new THREE.Group();
    g.scale.set(...by);
    for (const c of [...joint.children]) if (!joints.has(c)) g.add(c);
    joint.add(g);
  };
  const put = (n, by) => { for (const side of ['L', 'R']) swell(H[n + side], by); };
  swell(H.upper, form.chest);
  swell(H.head, form.head);
  put('arm', form.arm);
  put('elbow', form.fore);
  put('wrist', form.hand);
  put('leg', form.thigh);
  put('knee', form.shin);
  put('ankle', form.foot);
  const long = (part) => (form[part] || ONE)[1];
  for (const s of ['L', 'R']) {
    H[`elbow${s}`].position.y *= long('arm');
    H[`wrist${s}`].position.y *= long('fore');
    H[`knee${s}`].position.y *= long('thigh');
    H[`ankle${s}`].position.y *= long('shin');
    H[`arm${s}`].position.x *= form.shoulders || 1;
    H[`leg${s}`].position.x *= form.hips || 1;
  }
  const c = (form.chest || ONE)[1];
  for (const g of [H.head, H.armL, H.armR, H.capeG, H.neckG]) g.position.y *= c;
  const legs = -(H.kneeL.position.y + H.ankleL.position.y) + SOLE * long('foot');

  // The swordsman's rig poses the hips about one height; these legs may be longer than his.
  const root = new THREE.Group();
  const hip = new THREE.Group();
  root.add(hip);
  hip.position.y = HIP_Y * RIG;
  hip.add(H.hip);
  H.hip.position.y = legs - HIP_Y * RIG;

  const arm = (slot, what, flip) => {
    if (!what) return null;
    const { kind, s = 1, z = 0 } = typeof what === 'string' ? { kind: what } : what;
    const g = buildHeld(kind);
    g.rotation.z = gripRoll(kind);
    g.position.z = z;
    g.scale.setScalar(s);
    if (flip) g.scale.x *= -1;
    slot.add(g);
    return g;
  };
  const right = arm(H.heldSlot, o.right, false);
  const left = arm(H.offhand, o.left, true);
  if (o.armor.shield) {
    H.shieldG.visible = true;
    H.shieldBack.visible = false;
  }
  H.backTrophy.visible = !o.armor.cape;
  H.hipSlot.visible = false;

  const spare = () => new THREE.Group();
  let string = null;
  right?.traverse((q) => { if (q.name === 'bowString') string = q; });
  const parts = {
    hip, body: H.upper, head: H.head, hat: spare(), knot: spare(), clothL: spare(), clothR: spare(),
    armL: H.armL, armR: H.armR, elbowL: H.elbowL, elbowR: H.elbowR, handL: H.offhand, handR: H.hand,
    legL: H.legL, legR: H.legR, kneeL: H.kneeL, kneeR: H.kneeR, cape: o.armor.cape ? H.capeG : null,
    // What strikes, for the light its edge leaves (src/entities/strikeFx.js): a bow does not.
    sword: right && !string ? H.heldSlot : null,
    blades: left ? [H.offhand] : null,
    suit: { ...H, legs, sole: SOLE * long('foot'), haft: o.haft ?? -0.2, string, stringY: 0, right, left },
  };
  o.extras?.(parts, H);
  keep(root);
  if (string) {
    parts.suit.arrow = o.arrow?.() || null;
    if (parts.suit.arrow) {
      parts.suit.arrow.visible = false;
      H.heldSlot.add(parts.suit.arrow);
    }
  }
  return { root, mat, parts };
}

const Z = new THREE.Vector3(0, 0, 1);
const V = new THREE.Vector3();
const D = new THREE.Vector3();
const NOCK = new THREE.Vector3();
const Q = new THREE.Quaternion();
const W = new THREE.Quaternion();
const N = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const NONE = new THREE.Quaternion();

/** The glove goes part of the way with what it holds, and what it holds the rest: a fist turned right round is no fist. */
function shareWrist(wrist, hand, most = 0.8) {
  D.copy(Z).applyQuaternion(hand);
  Q.setFromUnitVectors(Z, D);
  const turn = 2 * Math.acos(clamp(Math.abs(Q.w), 0, 1));
  const k = turn > 1e-3 ? Math.min(0.5, most / turn) : 0;
  wrist.quaternion.copy(NONE).slerp(Q, k);
  return Q.copy(wrist.quaternion).invert().multiply(hand);
}

/**
 * What the rig's own pose leaves out, once poseRig has laid it: the weapon held to its line (`aim`, with `ay` its yaw),
 * the second hand on the haft (`grip`) or the string (`draw`), the wrists between fist and forearm.
 */
export function finishSuit(p, T, dt) {
  const H = p.suit;
  // The right hand's weapon, as the pose has it, in the forearm's frame.
  W.copy(p.handR.quaternion);
  if (T.aim > 0.001) {
    p.elbowR.getWorldQuaternion(N).invert();
    p.hip.parent.getWorldQuaternion(Q);
    E.set(T.rb, T.ay || 0, T.rr);
    N.multiply(Q).multiply(Q.setFromEuler(E));
    W.slerp(N, Math.min(1, T.aim));
  }
  H.hand.quaternion.copy(shareWrist(H.wristR, W));
  if (H.left || H.shieldG.visible) {
    // What the left hand carries: `wl` is its pitch, as `rb` is the other's.
    if (H.left) {
      E.set(clamp(T.wl - p.armL.rotation.x - p.elbowL.rotation.x, -2.6, 2.6), 0, 0);
      W.setFromEuler(E);
      H.offhand.quaternion.copy(shareWrist(H.wristL, W));
    } else {
      E.set(clamp(T.wl, -0.8, 0.8), 0, 0);
      H.wristL.quaternion.setFromEuler(E);
    }
  } else if (!(T.grip > 0.01) && !(T.draw > 0.01)) {
    // An empty hand hangs from its wrist a little.
    const a = p.armL.rotation.x + p.elbowL.rotation.x;
    E.set(clamp(-a * 0.16, -0.3, 0.3), 0, 0);
    H.wristL.quaternion.slerp(W.setFromEuler(E), Math.min(1, dt * 12));
    H.offhand.quaternion.copy(NONE);
  }
  if (T.grip > 0.01) {
    H.heldSlot.updateWorldMatrix(true, false);
    H.heldSlot.localToWorld(V.set(0, 0, H.haft));
    H.upper.worldToLocal(V).sub(p.armL.position);
    H.wristL.quaternion.slerp(NONE, T.grip);
    solveArm(p.armL, p.elbowL, H.offhand, V, Math.min(1, T.grip), -1);
    // The fist closes along the haft, as far as a wrist turns.
    p.elbowL.updateWorldMatrix(true, false);
    p.elbowL.getWorldQuaternion(N).invert();
    H.heldSlot.getWorldQuaternion(Q);
    D.copy(Z).applyQuaternion(Q).applyQuaternion(N);
    if (D.z < 0) D.negate();
    Q.setFromUnitVectors(Z, D);
    const turn = 2 * Math.acos(clamp(Math.abs(Q.w), 0, 1));
    H.wristL.quaternion.slerp(Q, T.grip * (turn > 1e-3 ? Math.min(1, 0.9 / turn) : 0));
  }
  if (H.string) drawBow(p, T);
}

/** The string comes back with the left hand, the arrow on it; let go, it goes home. */
function drawBow(p, T) {
  const H = p.suit;
  const s = H.string;
  const [tx, ty, tz] = s.userData.top;
  const by = s.userData.bottom[1];
  const pull = clamp(T.draw, 0, 1.1);
  NOCK.set(tx, (ty + by) / 2 + 0.03, tz - pull * 0.62);
  if (pull > 0.02) {
    s.parent.updateWorldMatrix(true, false);
    s.parent.localToWorld(V.copy(NOCK));
    H.upper.worldToLocal(V).sub(p.armL.position);
    H.wristL.quaternion.copy(NONE);
    solveArm(p.armL, p.elbowL, H.offhand, V, Math.min(1, pull * 5), -1);
  }
  bendBowString(s, pull > 0.02 ? NOCK : null);
  const a = H.arrow;
  if (!a) return;
  a.visible = pull > 0.05;
  if (!a.visible) return;
  // From the string to its rest just over the grip.
  a.position.copy(NOCK).applyMatrix4(s.parent.matrix);
  D.set(0.03, NOCK.y - 0.02, 0.05).applyMatrix4(s.parent.matrix).sub(a.position).normalize();
  a.quaternion.setFromUnitVectors(Z, D);
}

/**
 * Keeps the feet to the floor. Each ankle lies flat under the weight and lets its toes trail as the foot comes up; the
 * body rides as high as the lower foot holds it. Returns how far to raise the body for that.
 */
export function plantFeet(p, dt, { tip = 0, air = 0 } = {}) {
  const H = p.suit;
  const at = [];
  const y0 = p.hip.position.y + H.hip.position.y;
  for (const s of ['L', 'R']) {
    const a = p[`leg${s}`].rotation.x;
    const b = a + p[`knee${s}`].rotation.x;
    const thigh = -p[`knee${s}`].position.y;
    const shin = -H[`ankle${s}`].position.y;
    const y = y0 - Math.cos(a) * thigh - Math.cos(b) * shin;
    const z = -Math.sin(a) * thigh - Math.sin(b) * shin;
    at.push({ b, y: y * Math.cos(tip) - z * Math.sin(tip), z, foot: H[`ankle${s}`] });
  }
  const low = Math.min(at[0].y, at[1].y);
  const k = 1 - Math.exp(-dt * 26);
  let sole = Infinity;
  for (const f of at) {
    const up = clamp((f.y - low) / 0.1, 0, 1);
    const flat = -f.b - tip;
    let want = flat + (f.z < 0 ? up * 0.7 : -up * 0.25);
    want += (flat * 0.45 + 0.45 - want) * air;
    f.foot.rotation.x += (clamp(want, -0.9, 0.95) - f.foot.rotation.x) * k;
    const r = f.foot.rotation.x + f.b + tip;
    // Heel and toe, from the ankle.
    sole = Math.min(sole, f.y - Math.cos(r) * H.sole + Math.sin(r) * 0.1, f.y - Math.cos(r) * H.sole - Math.sin(r) * 0.2);
  }
  return -sole;
}
