// Landing a catch: the fish swings out of the water on the line (or up in the net), the hunter takes it in the left
// hand, holds it up, and puts it away in the fishing bag at their side.
//
// Everything is worked out from the figure and its stroke (`gAnim`: { name: 'catch', u, dip, fish, at }), which rides
// in the act every screen gets (src/net/hunterAct.js), so the hunter's own screen and everyone else's draw the same
// haul with the same code. Looks only: World 1 has already granted the fish by the time this plays.
//
// A fish cooked on the rotisserie (src/systems/cookSpit.js) goes the same way home: the 'serve' stroke starts at the
// spit instead of the water, and from the hand on it is this very catch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VoxelModel, clamp, hash3, jitter, lerp, shade } from '../engine/voxel.js';
import { smooth01 } from '../engine/motion.js';
import { toonMaterial } from '../engine/materials.js';
import { meshFrom } from '../entities/humanoid.js';
import { solveArm } from '../entities/hunterArms.js';
import { goodsVoxels, hasGoodsModel } from '../world/gatherModels.js';

/** How long landing a fish takes, in seconds. Shorter than any fishing spot's rest, so no cast is lost to it. */
export const CATCH_TIME = 2.8;

/** The moments of a catch, as shares of it. `dip` 1 is a catch the full bag could not take: it is let drop instead. */
export const CATCH_AT = { grab: 0.3, high: 0.46, look: 0.62, over: 0.79, sink: 0.84, stow: 0.92, unhook: 0.52 };

/** How long serving a cooked fish takes, in seconds: pulled off the spit, held up, put in the bag. */
export const SERVE_TIME = 2.2;

/** The moments of a serving, as shares of it, named as a catch's are. */
export const SERVE_AT = { grab: 0.16, high: 0.4, look: 0.6, over: 0.78, sink: 0.83, stow: 0.91, unhook: 0 };

/**
 * The moments of cooking a fish on the spit, as shares of the 'cook' stroke: the hand is in the bag for it until `bag`,
 * it is on the spit by `seat`, and goes round `turns` times until it is done.
 */
export const COOK_AT = { bag: 0.08, seat: 0.22, turns: 2 };

const momentsOf = (a) => (a.name === 'serve' ? SERVE_AT : CATCH_AT);

export const ROD_TOOLS = new Set(['fishrod', 'large_reel', 'ocean_reel']);
const FISHING_TOOLS = new Set([...ROD_TOOLS, 'fishnet', 'large_net', 'lobster_pot', 'crab_pot']);
const FISHING_ANIMS = new Set(['cast', 'wait', 'bite', 'net', 'catch']);

/** Whether a hunter is at a fishing spot with a fishing tool at work, so the catch comes to them by hand. */
export function landsByHand(body) {
  return body?.state === 'gather' && !!body.gatherReady && FISHING_ANIMS.has(body.gAnim?.name) && FISHING_TOOLS.has(body.heldKind);
}

/** Whether a hunter is at a campfire with a fish on the rotisserie, or taking it off by hand. */
export function cooksByHand(body) {
  const a = body?.gAnim;
  return body?.state === 'gather' && !!body.gatherReady && (a?.name === 'cook' || a?.name === 'serve') && hasGoodsModel(a.fish);
}

/** Whether the bag at the side is out: at the water, and at the fire. */
export const bagOut = (body) => landsByHand(body) || cooksByHand(body);

const span = (u, a, b) => smooth01(clamp((u - a) / (b - a), 0, 1));

/** The body through a catch: rod or net hauled back, chest open and eyes up at the fish, then down to the bag. */
export function catchPose(u, spill = false) {
  const { grab, high, look, over, stow } = CATCH_AT;
  const up = span(u, grab * 0.6, high);
  const down = span(u, look, over);
  const home = span(u, stow, 1);
  const haul = 1 - span(u, 0.08, grab + 0.06);
  const bag = down * (1 - home);
  return {
    armR: lerp(lerp(-1.12, -1.75, haul), -1.05, home),
    armRz: 0.12 * (1 - home),
    lean: lerp(lerp(lerp(0.02, -0.2, haul), -0.08, up), 0.1, down) * (1 - home) + 0.07 * home,
    torsoYaw: lerp(-0.12, -0.02, up * (1 - down)) - (spill ? 0 : 0.14) * bag,
    legL: 0.32,
    legR: -0.32,
    crouch: 0.03 * bag,
    // The rod leans out to its own side, clear of the fish and the face.
    rodYaw: 0.5 * up * (1 - home),
    headPitch: lerp(lerp(0.12, -0.34, up), spill ? 0.4 : 0.44, down) * (1 - home) + 0.14 * home,
    headYaw: -0.42 * up * (1 - down) - (spill ? 0.1 : 0.6) * bag,
  };
}

/* ------------------------------------ the fishing bag ------------------------------------ */

const BAG = { cell: 0.015, x: 11, y: 17, z: 22 };
const BAG_DEEP = BAG.y * BAG.cell;
const WICKER = [0xb98a4c, 0xa3763c, 0xc79a5a];
const LEATHER = 0x5e3a20;
const LEATHER_DARK = 0x452916;
const BRASS = 0xd8ac4c;
const ink = (c, x, y, z, s) => jitter(c, 0.06, hash3(x, y, z, s));

/** The woven creel, its mouth at y 0 and its back at x 0, facing out along -x. */
function creelModel() {
  const { x: X, y: Y, z: Z } = BAG;
  const M = new VoxelModel(X, Y, Z);
  for (let y = 0; y < Y; y++) {
    // Rounded at the foot and a little fuller at the middle, like a basket that has seen use.
    const tuck = y < 2 ? 2 - y : y > Y - 4 ? 1 : 0;
    for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) {
      const corner = (x < 2 ? 2 - x : 0) + (z < 2 ? 2 - z : z > Z - 3 ? z - Z + 3 : 0);
      if (x < tuck || z < tuck || z >= Z - tuck || corner > 2) continue;
      const wall = x < tuck + 2 || x >= X - 1 || z < tuck + 2 || z >= Z - tuck - 2 || y < 2 || corner > 1;
      if (!wall) continue;
      const over = (Math.floor(y / 2) + Math.floor((x + z) / 3)) % 2 === 0;
      let c = shade(WICKER[(y >> 1) % 3], over ? 1.08 : 0.76);
      if (y >= Y - 2) c = LEATHER;
      if (z >= 6 && z <= 7 || z >= Z - 8 && z <= Z - 7) c = LEATHER_DARK;
      M.set(x, y, z, ink(c, x, y, z, 61));
    }
  }
  return M;
}

function lidModel() {
  const { x: X, z: Z } = BAG;
  const M = new VoxelModel(X + 1, 5, Z);
  for (let x = 0; x <= X; x++) for (let z = 0; z < Z; z++) {
    if ((x < 1 || x > X - 1) && (z < 1 || z > Z - 2)) continue;
    const edge = x < 1 || z < 1 || z > Z - 2;
    const strap = z >= 6 && z <= 7 || z >= Z - 8 && z <= Z - 7;
    const c = edge ? LEATHER : strap ? LEATHER_DARK : shade(WICKER[(x >> 1) % 3], (x + z) % 4 < 2 ? 1.12 : 0.84);
    M.set(x, 3, z, ink(c, x, 3, z, 67));
    if (!edge && x > 2 && x < X - 1 && z > 2 && z < Z - 3) M.set(x, 4, z, ink(c, x, 4, z, 68));
  }
  // The latch: a leather tongue over the front with a brass peg.
  for (let z = 10; z <= 11; z++) for (let y = 0; y < 4; y++) M.set(0, y, z, y === 1 ? BRASS : LEATHER);
  return M;
}

const V = new THREE.Vector3();
const TO_UPPER = new THREE.Matrix4();
const VERT_M = new THREE.Matrix4();

/** The strap from the bag over the right shoulder, laid on whatever is worn on the chest and back. */
function strapGeometry(model, bagX, bagY, bagZ) {
  const RIGHT = { x: 0.15, y: 0.535 };
  const N = 9;
  const line = [];
  for (let i = 0; i <= N; i++) line.push({ x: lerp(RIGHT.x, bagX, i / N), y: lerp(RIGHT.y, bagY, i / N), front: 0.04, back: -0.04 });
  let top = 0.55;
  model.upper.updateWorldMatrix(true, true);
  TO_UPPER.copy(model.upper.matrixWorld).invert();
  model.torso.traverse((o) => {
    const pos = o.isMesh && o.geometry?.attributes.position;
    if (!pos) return;
    VERT_M.multiplyMatrices(TO_UPPER, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      V.fromBufferAttribute(pos, i).applyMatrix4(VERT_M);
      if (Math.abs(V.x - RIGHT.x) < 0.04 && Math.abs(V.z) < 0.08 && V.y < 0.68) top = Math.max(top, V.y);
      for (const p of line) {
        if (Math.abs(V.x - p.x) > 0.05 || Math.abs(V.y - p.y) > 0.05) continue;
        p.front = Math.max(p.front, V.z);
        p.back = Math.min(p.back, V.z);
      }
    }
  });
  const pts = [];
  const lay = 0.012;
  for (let i = N; i >= 0; i--) pts.push(new THREE.Vector3(line[i].x, line[i].y, i === N ? bagZ + 0.13 : line[i].front + lay));
  pts.push(new THREE.Vector3(RIGHT.x, top + lay, 0));
  for (let i = 0; i <= N; i++) pts.push(new THREE.Vector3(line[i].x, line[i].y, i === N ? bagZ - 0.13 : line[i].back - lay));
  const parts = [];
  const mid = new THREE.Vector3(0, 0.3, 0);
  const along = new THREE.Vector3();
  const out = new THREE.Vector3();
  const across = new THREE.Vector3();
  const at = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 1; i < pts.length; i++) {
    along.subVectors(pts[i], pts[i - 1]);
    const len = along.length();
    if (len < 1e-4) continue;
    along.divideScalar(len);
    at.addVectors(pts[i], pts[i - 1]).multiplyScalar(0.5);
    out.subVectors(at, mid).setX(0).addScaledVector(along, -out.dot(along)).normalize();
    across.crossVectors(along, out).normalize();
    out.crossVectors(across, along);
    const g = new THREE.BoxGeometry(0.04, 0.016, len + 0.012);
    g.deleteAttribute('uv');
    g.applyMatrix4(VERT_M.makeBasis(across, out, along).setPosition(at));
    col.setHex(i % 4 === 0 ? 0x6d4626 : LEATHER);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col.toArray(c, k * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

/** The fishing bag of a figure, built onto its body the first time it fishes. `mouth` is in the chest's frame. */
export function fishBag(model) {
  if (model.fishBag) return model.fishBag;
  // Outside whatever hangs from the belt: the hip's outer face, and a scabbard if one is worn there.
  const worn = model.hipSlot.children.length ? 0.06 : 0;
  const x = Math.min(-0.2, model.hipSlot.position.x) - worn;
  const mouth = new THREE.Vector3(x - (BAG.x * BAG.cell) / 2, 0.1, 0.03);
  const root = new THREE.Group();
  root.name = 'fishBag';
  const body = new THREE.Group();
  body.position.set(x, mouth.y, mouth.z);
  body.add(meshFrom(creelModel(), BAG.x, BAG.y, BAG.z / 2, model.mat, BAG.cell));
  const lid = new THREE.Group();
  lid.add(meshFrom(lidModel(), BAG.x + 1, 3, BAG.z / 2, model.mat, BAG.cell));
  body.add(lid);
  const strap = new THREE.Mesh(strapGeometry(model, x - 0.03, mouth.y - 0.02, mouth.z), model.mat);
  strap.castShadow = true;
  root.add(body, strap);
  root.visible = false;
  model.upper.add(root);
  model.fishBag = { root, body, lid, mouth, w: 0 };
  return model.fishBag;
}

/** How far the lid stands open (0..1) at `u` of a catch (or of a serving, `at` its moments). */
export function lidOpen(u, at = CATCH_AT) {
  return span(u, at.look, at.over - 0.03) * (1 - span(u, at.stow - 0.02, 0.97));
}

/* -------------------------------------- the left hand -------------------------------------- */

const HAND = new THREE.Vector3();
const REACH = new THREE.Vector3(-0.14, 0.42, 0.56);
const HIGH = new THREE.Vector3(-0.36, 1.04, 0.32);
const SWING = new THREE.Vector3(-0.74, 0.62, 0.42);
const DROP = new THREE.Vector3(-0.2, 0.3, 0.56);

/** Where the left hand is at `u` of a catch, in the chest's frame. A serving has its own moments, and takes the fish at `from`. */
export function catchHand(u, mouth, spill = false, out = new THREE.Vector3(), at = CATCH_AT, from = REACH) {
  const { grab, high, look, over, sink, stow } = at;
  if (u <= grab) return out.copy(from);
  if (u <= look) return out.lerpVectors(from, HIGH, span(u, grab, high));
  if (spill) return out.lerpVectors(HIGH, DROP, span(u, look, over));
  const lift = 0.24;
  if (u <= over) {
    // Out and round in front of the shoulder, not straight down through it.
    const k = span(u, look, over);
    const a = (1 - k) * (1 - k);
    const b = 2 * k * (1 - k);
    const c = k * k;
    return out.set(
      a * HIGH.x + b * SWING.x + c * mouth.x,
      a * HIGH.y + b * SWING.y + c * (mouth.y + lift),
      a * HIGH.z + b * SWING.z + c * mouth.z,
    );
  }
  // Down into the mouth with it, then up and a pat on the closed lid.
  const inTo = span(u, over, sink);
  const away = span(u, sink + 0.02, stow);
  const pat = Math.sin(clamp((u - stow) / (0.985 - stow), 0, 1) * Math.PI);
  return out.set(mouth.x, mouth.y + lerp(lift, 0.03, inTo) + 0.17 * away - 0.07 * pat, mouth.z);
}

/** How much of the left arm the catch has: it eases in from the rod and back to it. */
export const catchReach = (u) => span(u, 0.02, 0.2) * (1 - span(u, 0.95, 1));

/** Put the left hand where the catch needs it, once the rest of the body is posed. */
export function reachCatch(body) {
  const a = body.gAnim;
  if (body.state !== 'gather' || !body.gatherReady || a?.name !== 'catch') return;
  const w = catchReach(a.u);
  if (w < 0.001) return;
  const m = body.model;
  catchHand(a.u, fishBag(m).mouth, a.dip > 0.5, HAND).sub(m.armL.position);
  solveArm(m.armL, m.elbowL, m.offhand, HAND, w, -1);
}

/* ----------------------------------------- the fish ----------------------------------------- */

/**
 * How each catch is held: `down` is the way of its model that hangs from the hand, `front` the side it shows.
 * Most lie along x with the head at the low end, held by the jaw. Shells and jellies are held from above.
 */
const HOLD = {
  stingray: { front: 'y' },
  sea_turtle: { front: 'y' },
  lobster: { down: 'z', front: 'y' },
  king_crab: { down: '-y' },
  jellyfish: { down: '-y' },
};
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], '-y': [0, -1, 0] };

/** The size a catch of natural length `len` is in the hand: big fish stay bigger, but none is longer than an arm. */
export const heldLength = (len) => clamp(0.2 + len * 0.27, 0.42, 1);

const models = new Map();
let fishMat = null;

/** The model of a catch hung from its grip: grip at the origin, hanging down -y, its face to +z. `len` is its length in the hand. */
export function heldFish(id) {
  if (!hasGoodsModel(id)) return null;
  let e = models.get(id);
  if (!e) {
    fishMat ||= toonMaterial({ vertexColors: true });
    const [m, size, ox, oy, oz] = goodsVoxels(id);
    const mesh = meshFrom(m, ox, oy, oz, fishMat, size);
    const box = new THREE.Box3().setFromObject(mesh);
    // Cooked or burnt, it is held as it was raw.
    const hold = HOLD[id.replace(/^(cooked|burnt)_/, '')] || {};
    const d = new THREE.Vector3(...AXES[hold.down || 'x']);
    const n = new THREE.Vector3(...AXES[hold.front || 'z']);
    const e1 = new THREE.Vector3().crossVectors(n, d);
    const turn = new THREE.Matrix4().set(e1.x, e1.y, e1.z, 0, -d.x, -d.y, -d.z, 0, n.x, n.y, n.z, 0, 0, 0, 0, 1);
    const turned = box.clone().applyMatrix4(turn);
    const len = turned.max.y - turned.min.y;
    const wide = Math.max(turned.max.x - turned.min.x, turned.max.z - turned.min.z);
    const s = Math.min(heldLength(len) / len, 0.72 / wide);
    e = { mesh, turn, s, len: len * s, wide: wide * s };
    e.off = new THREE.Vector3((turned.min.x + turned.max.x) / 2, turned.max.y, (turned.min.z + turned.max.z) / 2).multiplyScalar(-s);
    models.set(id, e);
  }
  const g = e.mesh.clone();
  g.quaternion.setFromRotationMatrix(e.turn);
  g.scale.setScalar(e.s);
  g.position.copy(e.off);
  const root = new THREE.Group();
  root.add(g);
  root.userData = { len: e.len, wide: e.wide };
  return root;
}

const FROM = new THREE.Vector3();
const GRIP = new THREE.Vector3();
const MOUTH = new THREE.Vector3();
const TURN = new THREE.Quaternion();
const SWAY = new THREE.Quaternion();
const EUL = new THREE.Euler();
const HANG = new THREE.Quaternion();
const DRIP = [0xbfeaff, 0xffffff];
const STEAM = [0xf4efe6, 0xd9d2c6];
const SMOKE = [0x4a4643, 0x2e2b29];

/** Where the fish starts: on the hook under the float, or in the head of the net or pot. */
function haulFrom(body, a, out) {
  if (ROD_TOOLS.has(body.heldKind)) {
    if (Array.isArray(a.at) && Math.hypot(a.at[0] - body.pos.x, a.at[2] - body.pos.z) < 20) return out.set(a.at[0], a.at[1] - 0.25, a.at[2]);
    return out.set(body.pos.x + body.facing.x * 3, body.pos.y - 0.6, body.pos.z + body.facing.z * 3);
  }
  const tip = body.heldTipZ || 1;
  out.set(0, tip < 0.5 ? 0.2 : 0, tip < 0.5 ? 0 : tip * 0.82);
  return body.model.heldSlot.localToWorld(out);
}

/** Take a figure's fish out of the world. */
export function dropCatch(body) {
  if (!body?.haul) return;
  body.haul.root.parent?.remove(body.haul.root);
  body.haul = null;
}

/** Each frame of a figure, after it is posed: the bag at its side, and the fish it is landing or taking off the fire. */
export function tickCatch(body, dt) {
  const m = body.model;
  if (!m?.upper) return;
  const a = body.gAnim;
  const slung = bagOut(body);
  // The bag is slung on at the water or the fire and taken off again on leaving it.
  const kit = slung ? fishBag(m) : m.fishBag;
  if (kit) {
    kit.w = clamp(kit.w + (slung ? dt : -dt) * 5, 0, 1);
    kit.root.visible = kit.w > 0;
  }
  const serve = slung && a.name === 'serve';
  const on = slung && (serve || a.name === 'catch') && !!a.fish;
  const at = on ? momentsOf(a) : CATCH_AT;
  if (kit) {
    // Open too while the raw fish comes out of it, for the spit.
    const fetch = slung && a.name === 'cook' ? span(a.u, 0, COOK_AT.bag * 0.6) * (1 - span(a.u, COOK_AT.bag * 1.6, COOK_AT.seat)) : 0;
    const open = on && !(a.dip > 0.5) ? lidOpen(a.u, at) : fetch;
    kit.lid.rotation.z = -1.9 * open;
    const grow = smooth01(kit.w);
    // It sinks a little on its strap as the fish drops in.
    const thump = on && !(a.dip > 0.5) ? Math.sin(clamp((a.u - at.sink) / 0.1, 0, 1) * Math.PI) : 0;
    kit.root.scale.setScalar(Math.max(0.01, grow));
    kit.body.position.y = kit.mouth.y - 0.02 * thump;
    kit.body.scale.set(1 + 0.06 * thump, 1 - 0.05 * thump, 1 + 0.04 * thump);
  }
  if (!on) {
    // Moved off with the fish in hand: it is dropped into the bag at once, not left in the air.
    const h = body.haul;
    if (!h) return;
    h.left = (h.left ?? 0.22) - dt;
    if (h.left <= 0 || h.done || !kit) {
      dropCatch(body);
      return;
    }
    m.upper.localToWorld(MOUTH.copy(kit.mouth));
    h.root.position.lerp(MOUTH, Math.min(1, dt * 14));
    h.root.scale.multiplyScalar(Math.max(0, 1 - dt * 12));
    return;
  }
  const scene = body.game?.scene;
  let h = body.haul;
  if (h && (h.fish !== a.fish || a.u < h.u - 0.5 || h.left !== undefined)) {
    dropCatch(body);
    h = null;
  }
  if (!h) {
    const root = scene && heldFish(a.fish);
    if (!root) return;
    scene.add(root);
    h = body.haul = { root, fish: a.fish, u: a.u, hook: new THREE.Vector3(), from: null, drip: 0, done: false };
  }
  const { grab, high, look, over, sink, stow, unhook } = at;
  const u = a.u;
  const spill = a.dip > 0.5;
  const rod = !serve && ROD_TOOLS.has(body.heldKind);
  // Where the fish lies on the spit, while this hunter has one up.
  const seat = serve ? body.spit?.seat : null;
  body.obj.updateMatrixWorld(true);
  m.offhand.getWorldPosition(GRIP);
  GRIP.y += 0.05;
  const { len, wide } = h.root.userData;
  const p = h.root.position;
  let sx = 1;
  let sy = 1;
  const k = rod ? span(u, 0.02, grab * 0.84) : span(u, 0.06, grab);
  if (serve) {
    // Still on the spit until the hand closes on it, then away with the hand.
    const off = seat ? span(u, grab, grab + 0.07) : 1;
    if (off < 1) p.lerpVectors(seat.grip, GRIP, off);
    else p.copy(GRIP);
    sx = sy = seat ? lerp(seat.fit, 1, span(u, grab, high)) : 1;
  } else if (u < grab) {
    haulFrom(body, a, FROM);
    p.lerpVectors(FROM, GRIP, k);
    // On the line it is drawn up first and then swings in, over the edge of a dock or a ship's rail: the higher the
    // hunter stands above the water, and the longer the fish, the higher it goes.
    if (rod) {
      const drop = clamp(body.pos.y - FROM.y - 0.25, 0, 1.4);
      const lift = span(u, 0, grab * 0.5) * (1 - span(u, grab * 0.62, grab));
      p.y = lerp(FROM.y, GRIP.y, span(u, 0, grab * 0.6)) + lift * (0.45 + drop * 0.7 * len);
    }
    if (!rod) sx = sy = lerp(0.55, 1, k);
  } else p.copy(GRIP);
  h.hook.copy(p);
  h.hooked = rod && u < unhook;
  if (spill && u > look) {
    const fall = clamp((u - look - 0.05) / (over - look), 0, 1);
    p.y = lerp(GRIP.y, body.pos.y + len * 0.3, fall * fall);
    sx = sy = 1 - span(u, over, sink);
  } else if (u > look) {
    // Into the bag: what is below its mouth is packed down inside it, never out through the bottom.
    m.upper.localToWorld(MOUTH.copy(kit.mouth));
    const near = span(u, look + 0.06, over);
    const slide = span(u, sink - 0.015, stow - 0.02);
    p.y -= 0.16 * slide;
    p.x = lerp(p.x, MOUTH.x, near);
    p.z = lerp(p.z, MOUTH.z, near);
    const room = Math.max(0, p.y - (MOUTH.y - BAG_DEEP + 0.03));
    sy = lerp(1, Math.min(1, room / len), near);
    sx = lerp(1, Math.min(1, 0.2 / wide), near) * (1 - 0.6 * slide);
    if (u >= stow - 0.02) sx = 0;
  }
  h.done = sx <= 0.01;
  h.root.visible = !h.done && body.obj.visible !== false;
  h.root.scale.set(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sx));
  // It hangs from the hook or the hand and thrashes, less and less, until it goes in the bag. A cooked one only swings.
  const fight = (1 - span(u, look - 0.08, over)) * lerp(1, 0.4, span(u, grab, look)) * (serve ? 0.3 * span(u, grab, high) : 1);
  const swing = Math.sin(u * 62) * 0.34 * fight + (rod ? Math.sin(k * Math.PI) * 0.3 : 0);
  body.pivot.getWorldQuaternion(TURN);
  SWAY.setFromEuler(EUL.set((rod ? 0.5 : 0) * Math.sin(k * Math.PI), Math.sin(u * 41) * 0.5 * fight - 0.25 * span(u, grab, high), swing));
  h.root.quaternion.copy(TURN).multiply(SWAY);
  if (seat) {
    // It swings from lying along the spit to hanging from the hand.
    const turn = span(u, grab, grab + (high - grab) * 0.6);
    if (turn < 1) h.root.quaternion.slerpQuaternions(seat.turn, HANG.copy(h.root.quaternion), turn);
  }
  // Water runs off it on the way up (steam off a cooked one, smoke off a burnt one): a drop for every step of the
  // stroke, so every screen has as many.
  const step = Math.floor(u * 60);
  const fx = body.game?.fx;
  if (fx?.emit && h.root.visible && u < look && step > h.drip) {
    const r = hash3(step, len * 100, 3, 71);
    const y = p.y - len * (0.4 + 0.6 * hash3(step, 5, 9, 72));
    const x = p.x + (r - 0.5) * 0.12;
    const z = p.z + (hash3(step, 1, 2, 73) - 0.5) * 0.12;
    if (!serve) fx.emit(x, y, z, (r - 0.5) * 0.5, -0.4, 0, DRIP[step & 1], 0.045, 0.55, 9);
    else if (step % 2 === 0 && u > grab) fx.emit(x, y, z, (r - 0.5) * 0.3, 0.5, 0, (a.fish.startsWith('burnt_') ? SMOKE : STEAM)[(step >> 1) & 1], 0.05, 0.7, -0.6);
  }
  h.drip = step;
  h.u = u;
}
