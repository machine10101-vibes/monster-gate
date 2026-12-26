// Cooking on a campfire: two forked stakes and an iron spit over the logs, with the very fish the hunter is cooking on
// it. The hunter takes the raw fish out of the bag at their side, slides it on and turns the crank until it is done; it
// browns as it goes round. Then it comes off by hand, is held up, and goes in the bag, as a fish does at the water
// (src/systems/catchHaul.js, the 'serve' stroke).
//
// Everything is worked out from the figure and its stroke (`gAnim`: { name: 'cook' | 'serve', u, dip, fish, at }), which
// rides in the act every screen gets (src/net/hunterAct.js), so the cook's own screen and everyone else's draw the same
// rotisserie with the same code. Looks only: what is cooked, burnt and learnt is decided in src/systems/gather.js.
import * as THREE from 'three';
import { VoxelModel, clamp, hash3, jitter, lerp, shade } from '../engine/voxel.js';
import { smooth01 } from '../engine/motion.js';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { meshFrom } from '../entities/humanoid.js';
import { solveArm } from '../entities/hunterArms.js';
import { COOK_AT, SERVE_AT, catchHand, cooksByHand, fishBag, heldFish } from './catchHaul.js';

const span = (u, a, b) => smooth01(clamp((u - a) / (b - a), 0, 1));
const TAU = Math.PI * 2;

/**
 * The rotisserie, in blocks. The spit runs across in front of the cook, `y` up, on stakes `half` to either side; the
 * crank is at the cook's right hand, so that end is turned `slant` toward them. It stands over the cook's side of the
 * fire, `near` in front of them, where their hands reach it.
 */
export const SPIT = { y: 0.92, half: 0.57, arm: 0.67, grip: 0.735, r: 0.085, slant: 0.34, near: 0.77, room: 0.92, girth: 0.62 };

/** How far through its browning a fish is (0 raw, 1 done) at `u` of the 'cook' stroke. */
export const doneness = (u) => clamp((u - COOK_AT.seat) / (1 - COOK_AT.seat), 0, 1);

/** How far round the spit has been turned at a stroke. It comes to rest as it started, crank down. */
export function spitTurn(a) {
  if (a?.name !== 'cook') return 0;
  const t = doneness(a.u);
  return TAU * COOK_AT.turns * lerp(t, smooth01(t), 0.45);
}

/** The body at the crank: down to the bag for the fish, then leaning in over the fire. */
export function cookPose(u) {
  const { bag, seat } = COOK_AT;
  const at = span(u, bag, seat);
  const turn = Math.sin(spitTurn({ name: 'cook', u }));
  return {
    armR: -1,
    armRz: 0.1,
    armL: lerp(-0.6, -0.5, at),
    armLz: 0.1,
    lean: lerp(0.14, 0.34, at) + 0.03 * turn,
    torsoYaw: lerp(-0.14, 0, at) + 0.05 * turn,
    legL: 0.5,
    legR: -0.3,
    crouch: 0.1,
    headPitch: lerp(0.4, 0.3, at),
    headYaw: lerp(-0.5, 0, at),
  };
}

/** The body taking it off: in over the spit, up with the fish, eyes on it, then down to the bag. */
export function servePose(u, spill = false) {
  const { grab, high, look, over, stow } = SERVE_AT;
  const up = span(u, grab, high);
  const down = span(u, look, over);
  const home = span(u, stow, 1);
  const bag = down * (1 - home);
  return {
    armR: lerp(-1, -0.3, up),
    armRz: 0.1,
    armL: -0.6,
    armLz: 0.12,
    lean: lerp(lerp(0.36, -0.12, up), 0.12, down),
    torsoYaw: lerp(0.1 * (1 - up), -0.02, up) - (spill ? 0 : 0.14) * down,
    legL: lerp(0.5, 0.32, up),
    legR: -0.3,
    crouch: lerp(0.1, 0.02, up) + 0.04 * bag,
    headPitch: lerp(lerp(0.3, -0.34, up), 0.42, down),
    headYaw: -0.42 * up * (1 - down) - (spill ? 0.1 : 0.55) * down,
  };
}

/* ------------------------------------ the rotisserie ------------------------------------ */

const CELL = 0.017;
const BARK = [0x6e4a2a, 0x5c3d22, 0x7d5733];
const CUT = 0xc79a62;
const CORD = 0xc9b27a;
const IRON = 0x565b66;
const ink = (c, x, y, z, s) => jitter(c, 0.1, hash3(x, y, z, s));

/** A stake cut from a branch, its fork cradling the spit. Its foot is a little under the ground, for a fire on a slope. */
function stakeModel(seed) {
  const H = Math.round(SPIT.y / CELL);
  const FOOT = 6;
  const X = 11;
  const Z = 17;
  const M = new VoxelModel(X, H + FOOT + 9, Z);
  const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const cx = lerp(x0, x1, k);
      const cy = lerp(y0, y1, k);
      const cz = lerp(z0, z1, k);
      const r = lerp(r0, r1, k);
      for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let z = Math.floor(cz - r); z <= cz + r; z++) {
        if (x < 0 || z < 0 || x >= X || z >= Z || Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > r) continue;
        const y = Math.round(cy);
        const c = BARK[(hash3(x, y >> 2, z, seed) * 3) | 0];
        M.set(x, y, z, ink(i >= n - 1 && r1 < 1.6 ? CUT : shade(c, z > cz ? 0.9 : 1.1), x, y, z, seed + 1));
      }
    }
  };
  const cx = X / 2;
  const cz = Z / 2;
  const top = H + FOOT;
  const bend = (hash3(seed, 1, 2, 5) - 0.5) * 1.6;
  limb(cx + bend, 0, cz - 0.6, cx - bend * 0.5, top * 0.5, cz + 0.5, 2.2, 1.9);
  limb(cx - bend * 0.5, top * 0.5, cz + 0.5, cx, top - 3, cz, 1.9, 1.8);
  // The fork: the spit lies in its crook.
  limb(cx, top - 4, cz, cx, top + 5, cz - 5.2, 1.7, 1.2);
  limb(cx, top - 4, cz, cx, top + 7, cz + 4.6, 1.7, 1.2);
  // A few turns of cord under the fork, so it does not split.
  for (let y = top - 9; y <= top - 6; y++) for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) {
    const r = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (r > 1.6 && r <= 2.7) M.set(x, y, z, ink(y & 1 ? CORD : shade(CORD, 0.72), x, y, z, 9));
  }
  return [M, cx, top, cz];
}

/** The iron spit, pointed at the left end, with the crank and its wooden grip at the right. Its axis is x at the origin. */
function barModel() {
  const c = 0.0145;
  const L = Math.round((SPIT.half + 0.12) / c);
  const R = Math.round(SPIT.grip / c) + 5;
  const D = Math.round(SPIT.r / c);
  const mid = D + 3;
  const M = new VoxelModel(L + R + 1, mid * 2 + 1, 7);
  const at = (x, y, z, col) => M.set(x + L, y + mid, z + 3, ink(col, x, y, z, 21));
  const arm = Math.round(SPIT.arm / c);
  for (let x = -L; x <= arm; x++) {
    const tip = x < -L + 5;
    for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (tip ? y || z : y && z) continue;
      at(x, y, z, y > 0 ? shade(IRON, 1.35) : y < 0 ? shade(IRON, 0.72) : IRON);
    }
  }
  // Collars where it turns in the forks.
  for (const s of [-1, 1]) for (let x = -1; x <= 1; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    if (Math.abs(y) + Math.abs(z) <= 3) at(s * Math.round((SPIT.half - 0.05) / c) + x, y, z, shade(IRON, 0.85));
  }
  for (let y = -D; y <= 1; y++) for (let x = arm - 1; x <= arm; x++) for (let z = -1; z <= 1; z++) at(x, y, z, shade(IRON, z ? 0.8 : 1.15));
  for (let x = arm; x < R; x++) for (let y = -2; y <= 1; y++) for (let z = -2; z <= 1; z++) {
    if ((y === -2 || y === 1) && (z === -2 || z === 1)) continue;
    at(x, y - D, z, x >= R - 1 || x <= arm + 1 ? 0x3f2a18 : shade(0x9a6b3a, y > 0 ? 1.15 : 0.92));
  }
  return [M, c, L + 0.5, mid + 0.5, 3.5];
}

let parts = null;
/** The stakes and the bar, built once: every rotisserie is a copy of them. */
function spitParts() {
  if (parts) return parts;
  const mat = withSkins(toonMaterial({ vertexColors: true }));
  const stakes = [3, 8].map((seed, i) => {
    const [M, ox, oy, oz] = stakeModel(seed);
    const g = meshFrom(M, ox, oy, oz, mat, CELL);
    g.position.set((i ? 1 : -1) * SPIT.half, SPIT.y, 0);
    return g;
  });
  const [B, size, ox, oy, oz] = barModel();
  parts = { stakes, bar: meshFrom(B, ox, oy, oz, mat, size) };
  return parts;
}

/* ---------------------------------------- the fish ---------------------------------------- */

const spare = new Map();
const SHADES = 14;

/** A raw fish that can brown: its own colours, between those of the raw catch and of the cooked one. */
function makeFood(id) {
  const root = heldFish(id);
  const meshes = [];
  const done = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  heldFish(`cooked_${id}`)?.traverse((o) => o.isMesh && done.push(o.geometry.attributes.color.array));
  const skins = meshes.map((mesh, i) => {
    const raw = mesh.geometry.attributes.color.array;
    const pos = mesh.geometry.attributes.position.array;
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
    // It browns in patches, not all at once.
    const late = new Float32Array(raw.length / 3);
    for (let v = 0; v < late.length; v++) {
      const f = (v >> 2) * 12;
      late[v] = 0.6 * hash3(Math.floor(pos[f] * 11), Math.floor(pos[f + 1] * 11), Math.floor(pos[f + 2] * 11), 37);
    }
    return { mesh, raw, done: done[i]?.length === raw.length ? done[i] : raw, late };
  });
  let shown = 0;
  const paint = (k) => {
    const step = Math.round(clamp(k, 0, 1) * SHADES);
    if (step === shown) return;
    shown = step;
    for (const s of skins) {
      const out = s.mesh.geometry.attributes.color;
      for (let v = 0; v < s.late.length; v++) {
        const w = clamp((step / SHADES) * 1.6 - s.late[v], 0, 1);
        for (let c = v * 3; c < v * 3 + 3; c++) out.array[c] = s.raw[c] + (s.done[c] - s.raw[c]) * w;
      }
      out.needsUpdate = true;
    }
  };
  return { id, root, paint, len: root.userData.len, wide: root.userData.wide };
}

const takeFood = (id) => spare.get(id)?.pop() || makeFood(id);
function putBack(food) {
  if (!food) return;
  food.root.parent?.remove(food.root);
  if (!spare.has(food.id)) spare.set(food.id, []);
  spare.get(food.id).push(food);
}

/* ----------------------------------- on a hunter's figure ----------------------------------- */

const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const ALONG = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
const FLAT = new THREE.Quaternion();
const SWING = new THREE.Vector3(-0.56, 0.52, 0.5);
const STEAM = [0xf4efe6, 0xcfc8bc];
const EMBER = [0xffb43a, 0xff7a1e];

/** The rotisserie this hunter is cooking at, put where it stands; null while they are not at one. */
function setUp(body) {
  if (!cooksByHand(body)) return null;
  const a = body.gAnim;
  const scene = body.game?.scene;
  if (!scene) return null;
  let s = body.spit;
  if (!s) {
    const p = spitParts();
    const root = new THREE.Group();
    root.name = 'rotisserie';
    const bar = new THREE.Group();
    bar.position.y = SPIT.y;
    bar.add(p.bar.clone());
    root.add(...p.stakes.map((g) => g.clone()), bar);
    scene.add(root);
    s = body.spit = { root, bar, w: 0, food: null, step: -1, seat: null, l: 0, r: 0, left: new THREE.Vector3(), right: new THREE.Vector3() };
  }
  const raw = a.fish.replace(/^(cooked|burnt)_/, '');
  if (s.food?.id !== raw) {
    putBack(s.food);
    s.food = takeFood(raw);
    s.bar.add(s.food.root);
    const { len, wide } = s.food;
    // A crab is broad and flat: it goes on from claw to claw. Everything else goes on from head to tail.
    const flat = wide > len * 2;
    const fit = Math.min(1, SPIT.room / (flat ? wide : len), SPIT.girth / (flat ? len : wide));
    s.seat = {
      fit,
      q: flat ? FLAT : ALONG,
      p: flat ? new THREE.Vector3(0, (len / 2) * fit, 0) : new THREE.Vector3((-len / 2) * fit, 0, 0),
      h: new THREE.Vector3(flat ? -0.2 : Math.max(-0.2, (-len / 2) * fit + 0.04), 0.05, 0),
      // In the world: where its grip end is, how it lies, its middle, and where the hand takes hold.
      grip: new THREE.Vector3(), turn: new THREE.Quaternion(), mid: new THREE.Vector3(), hand: new THREE.Vector3(),
    };
  }
  // Over the fire if this screen knows where it burns, or in front of the cook, where it would be.
  let dx = body.facing.x;
  let dz = body.facing.z;
  let y = body.pos.y;
  let far = 1.1;
  if (Array.isArray(a.at)) {
    const d = Math.hypot(a.at[0] - body.pos.x, a.at[2] - body.pos.z);
    if (d > 0.3 && d < 4) {
      dx = (a.at[0] - body.pos.x) / d;
      dz = (a.at[2] - body.pos.z) / d;
      y = a.at[1];
      far = d;
    }
  }
  const out = far - clamp(far - SPIT.near, 0, 0.42);
  s.root.position.set(body.pos.x + dx * out, y, body.pos.z + dz * out);
  s.root.rotation.y = Math.atan2(dx, dz) + SPIT.slant;
  const { seat } = s;
  Q.setFromAxisAngle(UP, s.root.rotation.y);
  const world = (v, to) => {
    to.copy(v).applyQuaternion(Q).add(s.root.position);
    to.y += SPIT.y;
  };
  world(seat.p, seat.grip);
  world(seat.h, seat.hand);
  world(V.set(0, 0, 0), seat.mid);
  seat.turn.copy(Q).multiply(seat.q);
  return s;
}

/** The crank's grip in the world, `turn` round from hanging straight down. */
function crankAt(s, turn, out) {
  out.set(SPIT.grip, -SPIT.r * Math.cos(turn), -SPIT.r * Math.sin(turn)).applyAxisAngle(UP, s.root.rotation.y).add(s.root.position);
  out.y += SPIT.y;
  return out;
}

/** Put the hands where the cooking needs them, once the rest of the body is posed: the right on the crank, the left on the fish. */
export function reachSpit(body, dt) {
  const on = setUp(body);
  const s = on || body.spit;
  if (!s) return;
  const m = body.model;
  let l = 0;
  let r = 0;
  if (on) {
    const a = body.gAnim;
    const u = a.u;
    const { mouth } = fishBag(m);
    m.upper.worldToLocal(V.copy(s.seat.hand));
    if (a.name === 'serve') {
      l = 1;
      r = 1 - span(u, 0.02, SERVE_AT.grab + 0.06);
      catchHand(u, mouth, a.dip > 0.5, s.left, SERVE_AT, V);
    } else {
      const { bag, seat } = COOK_AT;
      // Into the bag for it, out and round in front of the shoulder, and on to the spit; back for it as it comes ready.
      l = u < 0.5 ? 1 - span(u, seat + 0.01, seat + 0.14) : 0.55 * span(u, 0.9, 1);
      r = span(u, bag, seat + 0.03);
      const k = u < 0.5 ? span(u, bag * 0.7, seat) : 1;
      s.left.set(
        (1 - k) ** 2 * mouth.x + 2 * k * (1 - k) * SWING.x + k * k * V.x,
        (1 - k) ** 2 * (mouth.y + 0.05) + 2 * k * (1 - k) * SWING.y + k * k * V.y,
        (1 - k) ** 2 * mouth.z + 2 * k * (1 - k) * SWING.z + k * k * V.z,
      );
    }
    m.upper.worldToLocal(crankAt(s, spitTurn(a), s.right));
  }
  // The hands ease on and off, whichever moment the cook starts or is called away.
  s.l += clamp(l - s.l, -dt * 9, dt * 9);
  s.r += clamp(r - s.r, -dt * 9, dt * 9);
  if (s.l > 0.001) solveArm(m.armL, m.elbowL, m.offhand, V.copy(s.left).sub(m.armL.position), smooth01(s.l), -1);
  if (s.r > 0.001) solveArm(m.armR, m.elbowR, m.hand, V.copy(s.right).sub(m.armR.position), smooth01(s.r), 1);
}

/** Take a figure's rotisserie out of the world. */
export function dropSpit(body) {
  const s = body?.spit;
  if (!s) return;
  putBack(s.food);
  s.root.parent?.remove(s.root);
  body.spit = null;
}

/** Each frame of a figure, after it is posed: its rotisserie, and the fish turning on it. */
export function tickSpit(body, dt) {
  const s = body.spit;
  if (!s) return;
  const on = cooksByHand(body);
  // The stakes go into the ground as the cook kneels to it, and are pulled up again on leaving.
  s.w = clamp(s.w + (on ? dt : -dt) * 4.5, 0, 1);
  if (s.w <= 0 && !on) {
    dropSpit(body);
    return;
  }
  s.root.visible = body.obj.visible !== false;
  s.root.scale.y = Math.max(0.01, smooth01(s.w));
  if (!on) return;
  const a = body.gAnim;
  const u = a.u;
  const { food, seat } = s;
  const turn = spitTurn(a);
  s.bar.rotation.x = turn;
  // Off the spit it is the cooked fish in the hand (tickCatch).
  food.root.visible = a.name === 'cook';
  if (a.name !== 'cook') {
    s.step = -1;
    return;
  }
  food.paint(doneness(u));
  const { bag, seat: set } = COOK_AT;
  const go = food.root;
  go.position.copy(seat.p);
  go.quaternion.copy(seat.q);
  go.scale.setScalar(seat.fit);
  const k = span(u, set - 0.045, set);
  if (k < 1) {
    // Still in the hand: it hangs from it as it comes out of the bag, and is turned to go on the spit.
    s.root.scale.y = 1;
    s.root.updateMatrixWorld(true);
    body.model.offhand.getWorldPosition(V);
    V.y += 0.05;
    go.position.lerpVectors(s.bar.worldToLocal(V), seat.p, k);
    body.pivot.getWorldQuaternion(Q);
    s.bar.getWorldQuaternion(Q2).invert().multiply(Q);
    go.quaternion.slerpQuaternions(Q2, seat.q, span(u, bag, set));
    const out = span(u, bag * 0.55, bag * 1.7);
    go.scale.setScalar(Math.max(0.001, out * seat.fit));
  }
  // Steam off it, and the fat that drips and flares: so many for every step of the stroke, the same on every screen.
  const step = Math.floor(u * 48);
  const fx = body.game?.fx;
  if (fx?.emit && s.root.visible && u > set && step !== s.step) {
    const R = (n) => hash3(step, n, 5, 83);
    // Along the spit, as it stands.
    X_AXIS.set(1, 0, 0).applyAxisAngle(UP, s.root.rotation.y);
    const off = (R(1) - 0.5) * 0.7 * Math.min(food.len, SPIT.room);
    const x = seat.mid.x + X_AXIS.x * off;
    const z = seat.mid.z + X_AXIS.z * off;
    if (step % 2 === 0) fx.emit(x, seat.mid.y + 0.12, z, (R(2) - 0.5) * 0.25, 0.55 + R(3) * 0.3, (R(4) - 0.5) * 0.25, STEAM[(step >> 1) & 1], 0.032 + 0.022 * doneness(u), 0.7, -0.5);
    if (step % 5 === 2 && u > 0.35) {
      for (let i = 0; i < 3; i++) fx.emit(x, seat.mid.y - 0.36, z, (R(5 + i) - 0.5) * 1.1, 1.1 + R(8 + i), (R(11 + i) - 0.5) * 1.1, EMBER[i & 1], 0.035, 0.4, 3);
    }
  }
  s.step = step;
}
