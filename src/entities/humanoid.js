import * as THREE from 'three';
import { VoxelModel, hash3, jitter, shade, mix, clamp, RNG } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { BUDGE } from '../data/budge.js';
import { buildRelicModel } from './relicModels.js';
import { painterFor, PAINTER_SETS } from './armorSets.js';
import { DARK } from '../data/darksycle.js';
import { ARM_MAP, LEG_MAP, REAL, carryArmor, carryChest, quiverStrap, realArm, realLeg, realTorso, trimTorso } from './hunterReal.js';
import { quiverLook } from './quivers.js';
import { gearDetail, markGear, GEAR_BIT } from './gearDetail.js';
import { greedyMesh } from './greedyMesh.js';
import { fineMesh, gearMaterial } from './gearMesh.js';
import { density, finishArmor, fitArm, fitCasque, fitHelm, fitLeg, fitTorso, limbPiece, partingRow, sculptGauntlet, laySmooth, smoothField, softenNormals, underTone } from './armorFit.js';
import { PaintStack, armorMaterial, armorMeshes, meshSculpt, wornGeometry } from './armorSurface.js';
import { cropped, recut } from './armorRecut.js';
import { dressFinish, madeOf, sculptFinish } from './armorFinish.js';
import { seatTrophy } from './trophySeat.js';
import { CELL, sculptHead, fineFeatures } from './hunterHead.js';
import { ARM_FORM, ARM_FORM_ARMORED, LEG_FORM, TORSO_DEPTH, fistIsBare, roundPart, sculptFist, sculptOpenHand } from './hunterForm.js';
import { GRAND_OFFHAND } from './grand/wardrobe.js';
import { buildWeaponVoxels, buildShieldModel, buildBookModel, buildNecklaceModel, buildCapeModel, buildQuiverModel, buildTrophies, isRegalia, DUAL_KINDS, HIP_WEAPONS, addBowString, placeSheath } from './weaponModels.js';
import { POTION_STYLES, bottleHeight, paintPotion, potionGlass, potionStyle } from '../world/potionModels.js';

const legFlags = (armor, id) => ({ legs: armor?.legs === id, boots: armor?.boots === id });

export const S = 0.03;

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

function slice(model, y0, y1) {
  const out = new VoxelModel(model.sx, model.sy, model.sz);
  for (let z = 0; z < model.sz; z++)
    for (let y = Math.max(0, y0); y < Math.min(model.sy, y1); y++)
      for (let x = 0; x < model.sx; x++) out.data[out.idx(x, y, z)] = model.data[model.idx(x, y, z)];
  return out;
}

/** Splits a limb at a joint row: an upper piece pivoting at the root and a lower piece pivoting at the joint. */
export function splitLimb(model, ox, oy, oz, mat, joint) {
  const upper = meshFrom(slice(model, joint, model.sy), ox, oy, oz, mat);
  const lower = meshFrom(slice(model, 0, joint + 1), ox, joint, oz, mat);
  lower.scale.set(0.975, 1, 0.975);
  return { upper, lower };
}

/**
 * Doubles a voxel model's resolution and rounds off its outer edges: a sub-voxel
 * on the corner of a solid block is dropped when two of its sides face open air.
 * Thin details (a strap, an eye, a hair spike) are left whole.
 */
export function refine(M) {
  const { sx, sy, sz, data } = M;
  const R = new VoxelModel(sx * 2, sy * 2, sz * 2);
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : data[x + sx * (y + sy * z)]);
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const v = data[x + sx * (y + sy * z)];
        if (!v) continue;
        const x0 = !at(x - 1, y, z);
        const x1 = !at(x + 1, y, z);
        const y0 = !at(x, y - 1, z);
        const y1 = !at(x, y + 1, z);
        const z0 = !at(x, y, z - 1);
        const z1 = !at(x, y, z + 1);
        const thinX = x0 && x1;
        const thinY = y0 && y1;
        const thinZ = z0 && z1;
        for (let dz = 0; dz < 2; dz++)
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++) {
              const open = (!thinX && (dx ? x1 : x0)) + (!thinY && (dy ? y1 : y0)) + (!thinZ && (dz ? z1 : z0));
              if (open >= 2) continue;
              const X = x * 2 + dx;
              const Y = y * 2 + dy;
              const Z = z * 2 + dz;
              let out = v;
              if (!(v & GLOW_BIT)) {
                // Fine grain, lit top edges and shaded undersides read as material and depth up close.
                let f = 1 + (hash3(X, Y, Z, 41) - 0.5) * 0.07;
                if (dy && y1) f *= 1.07;
                else if (!dy && y0) f *= 0.9;
                if (f !== 1) out = (v & ~0xffffff) | shade(v & 0xffffff, f);
              }
              R.data[R.idx(X, Y, Z)] = out;
            }
      }
  return R;
}

/** Mesh a voxel model, at double resolution with rounded edges when `hd` is set. */
function meshPart(model, ox, oy, oz, mat, hd, post, soft = false, skin = null, hold = null) {
  if (!hd) {
    // GEAR_BIT only matters to the fine pass.
    for (let i = 0; i < model.data.length; i++) model.data[i] &= ~GEAR_BIT;
    return meshFrom(model, ox, oy, oz, mat);
  }
  const R = refine(model);
  // Worn armour (voxels flagged by markGear) gets the fine detail pass.
  gearDetail(R, { masked: true });
  post?.(R);
  // The corner shadow that picks out every step of a block is eased on a part lit as a curve.
  const g = meshFrom(R, ox * 2, oy * 2, oz * 2, mat, S / 2, soft ? 0.45 : 1);
  // A sculpted head is lit as the round thing it is, not as the steps it is built from.
  if (soft) {
    const D = density(R);
    const field = skinField(R, skin, hold);
    for (const o of g.children) {
      if (o.material !== mat) continue;
      softenNormals(o.geometry, D, R, ox * 2, oy * 2, oz * 2, S / 2);
      laySmooth(o.geometry, field, ox * 2, oy * 2, oz * 2, S / 2);
    }
  }
  return g;
}

/**
 * Splits a limb into three pieces at two joint rows: the root piece pivots at
 * the top, the middle at `joint` (elbow or knee), the end at `end` (wrist or
 * ankle). Each piece overlaps the next by a row so bent joints stay closed.
 */
function splitLimb3(model, ox, oy, oz, mat, joint, end, hd, tipPost, form) {
  // `form(R, row0, tip)` shapes each refined piece. A slice keeps its rows where they were in the limb, so `row0` is 0.
  const upper = meshPart(slice(model, joint, model.sy), ox, oy, oz, mat, hd, form && ((R) => form(R, 0, false)));
  const mid = meshPart(slice(model, end, joint + 1), ox, joint, oz, mat, hd, form && ((R) => form(R, 0, false)));
  const tip = meshPart(slice(model, 0, end + 1), ox, end, oz, mat, hd, form || tipPost ? (R) => (form?.(R, 0, true), tipPost?.(R)) : null);
  mid.scale.set(0.975, 1, 0.975);
  tip.scale.set(0.96, 1, 0.96);
  return { upper, lower: mid, tip };
}

/** Light, wear and fine detail for armour already laid out on the body (armorFit.js). Returns the part's density. */
/** Whether a voxel's colour is the hunter's skin, in any of the shades the sculpting and the light give it. */
function skinTest(skin) {
  const r = (skin >> 16) & 255;
  const g = (skin >> 8) & 255;
  const b = skin & 255;
  return (v) => {
    const vr = (v >> 16) & 255;
    const vg = (v >> 8) & 255;
    const vb = v & 255;
    // The same hue, lighter or darker: the channels keep their proportion to the skin's.
    const k = (vr + vg + vb) / (r + g + b || 1);
    return k > 0.55 && k < 1.3 && Math.abs(vr - r * k) + Math.abs(vg - g * k) + Math.abs(vb - b * k) < 26;
  };
}

function finishFit(R) {
  const D = density(R);
  R.fit?.settle();
  finishArmor(R, D);
  gearDetail(R, { masked: true, fitted: true });
  return D;
}

/** How far the smoothing goes on worn armour: enough to take the stairs out of its outline and leave its emblems crisp. */
const WORN = 0.9;

/** The smoothed surface of a head: its skin is the slope it stands for; hair and the drawn features keep their edges. */
function skinField(R, skin, hold) {
  const bare = skinTest(skin);
  return smoothField(R, (v) => (v & GEAR_BIT ? (v & GLOW_BIT ? 0 : WORN) : bare(v & 0xffffff) ? 1 : 0), 4, 0.8, hold);
}

/**
 * Mesh a fitted part, or a piece `R` cut from one (`whole`), lit as a curve and laid on its smoothed surface (`field`:
 * smoothField of the whole part). Its armour is drawn from the painting it was laid out from (armorSurface.js).
 */
function meshFitted(R, D, ox, oy, oz, mat, field, whole = R) {
  return armorMeshes(wornGeometry(R, { whole, field, stack: mat.look.stack, D, ox: ox * 2, oy: oy * 2, oz: oz * 2, size: S / 2 }), mat);
}

/** The limb `R` with its end below row `y1` already sculpted, so its surface runs into the hand it will be joined to. */
function withTip(R, y1, sculpt) {
  const W = new VoxelModel(R.sx, R.sy, R.sz);
  W.data.set(R.data);
  sculpt(W);
  for (let i = 0; i < W.data.length; i++) if (Math.floor(i / R.sx) % R.sy >= y1) W.data[i] = R.data[i];
  return W;
}

/** splitLimb3 for a fitted limb `R` (fine resolution): each piece ends in a round joint inside its neighbour. */
function splitFitted(R, D, ox, oy, oz, mat, joint, end, tipPost, field, whole = null) {
  const part = partingRow(R, joint * 2);
  // An uneven cuff has a few voxels over that row that nothing above holds up: they go with the cuff.
  const cuff = [];
  if (part > joint * 2) for (let z = 0; z < R.sz; z++) for (let x = 0; x < R.sx; x++) {
    let y = part + 3;
    while (y >= part && R.has(x, y, z)) y--;
    for (; y >= part; y--) if (R.has(x, y, z)) cuff.push(R.idx(x, y, z));
  }
  let above = R;
  if (cuff.length) {
    above = new VoxelModel(R.sx, R.sy, R.sz);
    above.data.set(R.data);
    for (const i of cuff) above.data[i] = 0;
  }
  const piece = (y0, y1, caps, pivot, post, slim) => {
    const P = limbPiece(y0 === part ? above : R, y0, y1, caps, [ox * 2, oz * 2], slim, whole && { M: whole, y: end * 2 });
    if (y1 === part) for (const i of cuff) P.data[i] = R.data[i];
    post?.(P);
    // Away from the joints the surface is the whole limb's, so its light runs unbroken from piece to piece.
    let d = D;
    if (post) d = density(P);
    else {
      d = D.slice();
      if (y0 > 0) density(P, 2, d, y0 - 7, y0);
      if (y1 < P.sy) density(P, 2, d, y1, y1 + 7);
    }
    // Each piece is laid on the limb's surface, and the round end inside its joint, which shows when it bends, grows out
    // of that. A hand the limb was not measured with (the open one) has a surface of its own.
    return meshFitted(P, d, ox, pivot, oz, mat, post && post !== tipPost ? smoothField(P, () => 1, 2, 0.6) : smoothField(P, () => 1, 4, 0.95, null, field), R);
  };
  return { upper: piece(part, R.sy, ['bottom'], oy), lower: piece(end * 2, part, ['top', 'bottom'], joint, null, tipPost ? 0.7 : 1), tip: piece(0, end * 2, ['top'], end, tipPost), piece };
}

export const ELBOW_Y = 12;
/** Where a worn quiver's middle sits on the upper body (metres) and how far its mouth leans toward the left shoulder. */
export const QUIVER_SLING = { x: -0.01, y: 0.33, lean: 0.45 };
/** Where a worn necklace sits on the upper body (in body voxels) and the size of its own voxels. */
export const NECKLACE = { y: 12.6, z: 6.4, size: 0.0056 };
export const KNEE_Y = 12;
/** Wrist and ankle rows in the limb grids: the hand sits below the wrist, the foot below the ankle. */
export const WRIST_Y = 7;
export const ANKLE_Y = 4;

const GEAR_HD_LIMIT = 20000;

/**
 * Mesh a weapon, shield, book or necklace sculpt ({ M, ox, oy, oz, size }) at
 * double its sculpted resolution, with rounded edges and the fine detail pass.
 */
export function meshGear(r, mat, size = r.size) {
  // Sculpts from forgeKit.js are drawn at the fine grain to begin with and shaded by their own surface.
  if (r.fine) return fineMesh(r, mat, size);
  // Dense, opaque lava channels can share faces and hide the solid geometry underneath.
  const mesh = r.greedy ? greedyMesh : meshFrom;
  let seed = 0;
  let solid = 0;
  for (let i = 0; i < r.M.data.length; i++) {
    if (!r.M.data[i]) continue;
    solid++;
    if (i % 97 === 0) seed = (seed * 31 + (r.M.data[i] & 0xffff)) | 0;
  }
  // The very largest sculpts are already dense with fine parts; doubling them costs more than it shows.
  const out = solid > GEAR_HD_LIMIT ? mesh(r.M, r.ox, r.oy, r.oz, mat, size) : mesh(gearDetail(refine(r.M), { seed: seed & 1023 }), r.ox * 2, r.oy * 2, r.oz * 2, mat, size / 2);
  // Fire and burning eyes keep their own colour (see `hot` in weaponsMagma.js).
  if (r.M.hot) out.traverse((o) => { if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false; });
  return out;
}

/**
 * Mesh a sculpted piece of armour ({ M, ox, oy, oz, size }): a shield, a book, a cape, a ring, the plates of a fine suit.
 * It is drawn by its own painting (armorSurface.js). `made` tells what it is made of (madeOf in armorFinish.js); one of
 * cloth (`soft`) is cut less fine, since none of it is flat. It shares the hurt flash of the hunter whose material `like` is.
 */
export function meshArmor(r, { made, size = r.size, like = null, fine = r.fine, soft = false, kept = false } = {}) {
  const { M, x, y, z } = cropped(r.M);
  const cells = M.sx * M.sy * M.sz;
  const k = fine ? 1 : cells < RECUT / 27 && !soft ? 3 : cells < RECUT / 8 ? 2 : 1;
  const T = sculptFinish(M, made);
  const out = meshSculpt({ M: k > 1 ? recut(T, k) : T, ox: (r.ox - x) * k, oy: (r.oy - y) * k, oz: (r.oz - z) * k }, { size: size / k, like, kept, stair: k });
  if (r.M.hot) out.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.material.toneMapped = false; });
  for (const { geometry: { userData } } of out.children) {
    // In the voxels of the sculpt as it came, or not at all.
    if (k > 1) delete userData.of;
    else if (M !== r.M) userData.of = userData.of.map((i) => i % M.sx + x + r.M.sx * (((i / M.sx) | 0) % M.sy + y + r.M.sy * (((i / (M.sx * M.sy)) | 0) + z)));
  }
  return out;
}
/** The most voxels the box of a sculpt may hold when it is cut again. */
const RECUT = 1.2e6;

export function meshFrom(model, ox, oy, oz, mat, size = S, ao = 1) {
  const g = model.build(size, ox, oy, oz, ao);
  const grp = new THREE.Group();
  for (const kind of ['solid', 'glow']) {
    if (!g[kind]) continue;
    const mesh = new THREE.Mesh(g[kind], kind === 'solid' ? mat : new THREE.MeshBasicMaterial({ vertexColors: true }));
    mesh.castShadow = kind === 'solid';
    mesh.receiveShadow = false;
    grp.add(mesh);
  }
  return grp;
}

const GLOW_BIT = 1 << 25;

/**
 * Relief pass for armor: voxels a painter added or recoloured get lit tops,
 * crisp convex edges and shadowed undersides so plates read as raised shapes.
 */
export function relief(M, before) {
  const { sx, sy, sz, data } = M;
  const empty = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz || data[x + sx * (y + sy * z)] === 0;
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        const v = data[i];
        if (!v || v === before[i] || v & GLOW_BIT) continue;
        const up = empty(x, y + 1, z);
        const dn = empty(x, y - 1, z);
        const n = up + dn + empty(x + 1, y, z) + empty(x - 1, y, z) + empty(x, y, z + 1) + empty(x, y, z - 1);
        let f = 1;
        if (up) f *= 1.1;
        else if (dn && n === 1) f *= 0.9;
        if (n >= 2) f *= 1.05;
        if (f !== 1) data[i] = (v & ~0xffffff) | shade(v & 0xffffff, f);
      }
}

export const HERO = {
  skin: 0xd8a070, hair: 0x3a281c, hairStyle: 'messy', tunic: 0x3d2c22, tunicLight: 0x4d392c,
  pants: 0x2f221b, boots: 0x2b2019, metal: 0x8a8b91, metalDark: 0x4b4c52, strap: 0x5d4332, hero: true, seed: 3,
};

const HOT_WEAR = new Set(['magmaset', 'cyclopsset', 'urgothmantle', 'dawnspiremantle', 'shadowkingshroud']);

export function buildHumanoid(o = {}) {
  const c = { ...HERO, ...o };
  const seed = c.seed;
  // Hunters (the player, other players, the camp lineup) get the finer, rounded model; NPCs ask for it up close.
  const hd = c.hd ?? !!c.hero;
  const stack = new PaintStack();
  const mat = armorMaterial(stack);
  const skinShade = shade(c.skin, 0.84);
  // How far the smoothing goes on each thing worn: all the way on cloth, leather and skin, a little on a buckle or a stud.
  const metals = [c.metal, c.metalDark].map((m) => skinTest(m));
  const soft = (v) => (v & GLOW_BIT ? 0 : v & GEAR_BIT ? WORN : metals.some((is) => is(v & 0xffffff)) ? 0.35 : 1);
  const need = (part) => !c.parts || c.parts.includes(part);
  // The realistic body (hunterReal.js): same joints and sockets, human proportions.
  const real = c.style === 'real';
  const armTop = real ? REAL.arm.top : 22;
  const elbowY = real ? REAL.arm.elbow : ELBOW_Y;
  const legTop = real ? REAL.leg.top : 24;
  const kneeY = real ? REAL.leg.knee : KNEE_Y;
  // The middle of a limb on its grid. The left one is laid out mirrored, so its middle is on the other side.
  const armOx = (side) => (side > 0 ? 6.5 : 7.5);
  const legOx = armOx;
  // For each fitted part, its surface now and (worked out only when something is mounted on it) before it was fitted.
  const seats = {};
  let torso = new THREE.Group();
  let head = new THREE.Group();
  let makeArm = () => ({ upper: new THREE.Group(), lower: new THREE.Group(), tip: new THREE.Group() });
  let makeLeg = () => ({ upper: new THREE.Group(), lower: new THREE.Group(), tip: new THREE.Group() });

  /* --------------------------- torso --------------------------- */
  if (need('torso')) {
    const T = new VoxelModel(26, 56, 18);
    const OY = 16;
    const ty = (y) => y + OY;
    const tunicFn = (x, y, z) => {
      const weave = (y + (x >> 1)) % 3 === 0 ? 0.92 : 1;
      return shade(J(c.tunic, x, y, z, seed, 0.07), weave);
    };
    T.box(5, ty(0), 5, 21, ty(18), 13, (x, y, z) => tunicFn(x, y - OY, z));
    T.box(7, ty(17), 4, 19, ty(21), 14, (x, y, z) => shade(J(c.hero ? 0x2c231c : shade(c.tunic, 0.8), x, y, z, seed, 0.08), (y + z) % 3 === 0 ? 0.88 : 1));
    T.box(6, ty(17), 5, 20, ty(18), 13, (x, y, z) => J(shade(c.tunic, 0.7), x, y, z, seed, 0.06));
    T.box(8, ty(20), 5, 18, ty(22), 13, (x, y, z) => J(c.hero ? 0x261e18 : shade(c.tunic, 0.75), x, y, z, seed, 0.07));

    if (c.hero || c.vest) {
      const strapCol = (x, y, z) => J(c.strap, x, y, z, seed, 0.07);
      for (let y = 2; y <= 17; y++) {
        const xcA = 13 - 5 + ((17 - y) / 15) * 10;
        const xcB = 13 + 5 - ((17 - y) / 15) * 10;
        for (const [xc, back] of [[xcA, false], [xcB, false], [xcA, true], [xcB, true]]) {
          const xi = Math.round(xc - 1);
          const z = back ? 4 : 13;
          for (let k = 0; k < 3; k++) {
            const col = k === 1 ? strapCol(xi + k, y, z) : shade(strapCol(xi + k, y, z), 0.8);
            T.set(xi + k, ty(y), z, col);
          }
        }
      }
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d <= 3) {
            const ring = d >= 2;
            const col = ring ? J(c.metal, dx, dy, 1, seed, 0.05) : 0x25252b;
            T.set(13 + dx, ty(10 + dy), 14, col);
            T.set(13 + dx, ty(10 + dy), 4 - 1 + 0, ring ? J(c.metal, dx, dy, 2, seed, 0.05) : 0x25252b);
          }
        }
      T.set(13, ty(10), 14, 0x1a1a1e);
    }

    if (c.hero || c.belt) {
      T.box(4, ty(1), 4, 22, ty(5), 14, (x, y, z) => {
        const stitch = (x + z) % 4 === 0 ? 1.15 : 1;
        return shade(J(0x2b1f17, x, y, z, seed, 0.08), stitch);
      });
      T.box(4, ty(4), 4, 22, ty(5), 14, (x, y, z) => J(0x3a2a1f, x, y, z, seed, 0.06));
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 5; x++) {
          const ring = x === 0 || x === 4 || y === 0 || y === 4;
          T.set(11 + x, ty(0) + y, 14, ring ? J(c.metal, x, y, 3, seed, 0.05) : 0x1a1410);
          if (ring) T.set(11 + x, ty(0) + y, 15, shade(c.metal, 1.1));
        }
    }
    if (c.apron) {
      T.box(8, ty(-6), 13, 18, ty(14), 14, (x, y, z) => J(c.apron, x, y, z, seed, 0.06));
      T.box(8, ty(14), 13, 10, ty(18), 14, c.apron);
      T.box(16, ty(14), 13, 18, ty(18), 14, c.apron);
    }

    if (c.hero) {
      T.box(12, ty(2), 2, 20, ty(5), 4, (x, y, z) => J(0x3a2a1f, x, y, z, seed, 0.08));
    }
    const tSnap = T.data.slice();
    painterFor(c.armor?.chest)?.paintChest(T, ty);
    if (hd && real) dressFinish(T, tSnap, c.armor?.chest);
    // A worn quiver's strap crosses the chest over whatever is worn there.
    const strap = quiverLook(c.armor?.quiver)?.strap;
    // Every hunter's body is laid out by the tailor's map (armorFit.js), dressed in a set or not: one human shape.
    if (hd && real) {
      const N = new VoxelModel(26, 56, 18);
      const under = c.armor?.chest ? underTone(T, tSnap, ty(1), ty(17), 0.5) : null;
      // With a gorget or high collar on, the class's own cowl is only seen in the gap round the neck, and takes the set's tone.
      let collar = 0;
      for (let i = 0; i < T.data.length; i++) if (T.data[i] !== tSnap[i] && Math.floor(i / T.sx) % T.sy >= ty(18)) collar++;
      // The class's belt or sash is worn as it is over a set that paints none; behind a set's own belt it takes its tone.
      let girt = 0;
      for (let x = 6; x < 20; x++) for (let y = ty(1); y < ty(4); y++) if ([13, 14].some((z) => T.has(x, y, z) && T.data[T.idx(x, y, z)] !== tSnap[T.idx(x, y, z)])) girt++;
      const belted = girt > 10;
      const cowl = realTorso(N, ty, { ...c, pants: c.armor?.legs ? shade(under ?? c.pants, 0.8) : c.pants, ...(under === null ? {} : { tunic: under, ownTunic: c.tunic, sash: belted ? shade(under, 1.25) : undefined, beltTone: belted ? shade(under, 0.8) : undefined, cowlTone: collar > 120 ? shade(under, 0.7) : undefined }) }, seed, !!c.armor?.chest, true);
      const R = fitTorso(T, tSnap, refine(N), OY, c.armor?.chest ? REAL.chestSqueeze : REAL.bareSqueeze, shade(under ?? c.tunic, 0.6), c.armor?.chest ? '' : ['mage', 'folk'].includes(c.kit) ? 'skirt' : 'seat');
      seats.torso = {
        now: { M: R, f: 2, row0: OY },
        was: () => {
          carryChest(T, tSnap, N);
          const O = refine(N);
          roundPart(O, { power: 2.6, depth: TORSO_DEPTH, row0: -OY });
          return { M: O, f: 2, row0: OY, k: 1 };
        },
      };
      trimTorso(R, OY, c, cowl, seed, !!c.armor?.chest);
      if (strap) quiverStrap(R, (y) => y + OY * 2, strap, seed, 2);
      const field = smoothField(R, soft);
      torso = meshFitted(R, finishFit(R), 13, OY, 9, mat, field);
    } else if (real) {
      relief(T, tSnap);
      const N = new VoxelModel(26, 56, 18);
      realTorso(N, ty, c, seed, !!c.armor?.chest);
      const nSnap = N.data.slice();
      if (c.armor?.chest) carryChest(T, tSnap, N);
      if (strap) quiverStrap(N, ty, strap, seed);
      markGear(N, nSnap);
      torso = meshPart(N, 13, OY, 9, mat, hd, (R) => roundPart(R, { power: 2.6, depth: TORSO_DEPTH, row0: -OY }));
    } else {
      relief(T, tSnap);
      if (strap) quiverStrap(T, ty, strap, seed);
      markGear(T, tSnap);
      torso = meshPart(T, 13, OY, 9, mat, hd);
    }
  }

  /* ---------------------------- head --------------------------- */
  if (need('head')) {
    const H = new VoxelModel(20, 24, 20);
    const HC = 10;
    const rowY = (r) => r + 1;
    const headSkin = (x, y, z) => {
      const cx = Math.abs(x - 9.5) / 6;
      return shade(J(c.skin, x, y, z, seed + 1, 0.05), 1 - cx * cx * 0.12 - (y < 3 ? 0.04 : 0));
    };
    H.box(4, rowY(0), 4, 16, rowY(12), 16, headSkin);
    // The hd realistic body (hunters, and NPCs up close) gets a sculpted human head (hunterHead.js) in place of the
    // block's bare skin and painted-on face. A cyclops or tusks keep their own drawn head; elf ears stay on the sculpted one.
    const sculpt = hd && real && c.eyes !== 'one' && !c.tusks;
    const skinSnap = sculpt ? H.data.slice() : null;
    if (!sculpt) {
      H.box(3, rowY(4), 9, 4, rowY(7), 11, (x, y, z) => shade(J(c.skin, x, y, z, 4, 0.05), 0.9));
      H.box(16, rowY(4), 9, 17, rowY(7), 11, (x, y, z) => shade(J(c.skin, x, y, z, 5, 0.05), 0.9));
    }
    const fz = 15;
    const col = (cc) => 4 + cc;
    const eyeWhite = 0xf0ecdf;
    const eyeIris = c.eye ?? 0x2a1c12;
    const lash = shade(c.hair, 0.55);
    // A cyclops has one great eye in the middle of the brow; everyone else has two.
    const EYES = c.eyes === 'one' || sculpt ? [] : [2, 7];
    for (const x0 of EYES) {
      H.set(col(x0), rowY(5), fz, eyeWhite);
      H.set(col(x0 + 1), rowY(5), fz, eyeWhite);
      H.set(col(x0 + 2), rowY(5), fz, eyeIris);
      for (let k = 0; k < 3; k++) H.set(col(x0 + k), rowY(6), fz, lash);
      H.set(col(x0 + 1), rowY(5), fz, eyeWhite);
    }
    if (c.eyes === 'one') {
      for (let cc = 3; cc <= 8; cc++) for (let r = 4; r <= 6; r++) {
        const edge = (cc === 3 || cc === 8) && r !== 5;
        if (edge) continue;
        H.set(col(cc), rowY(r), fz, cc >= 5 && cc <= 6 && r >= 4 && r <= 6 ? (r === 5 ? 0x140c08 : eyeIris) : eyeWhite);
      }
      for (let cc = 3; cc <= 8; cc++) H.set(col(cc), rowY(7), fz, lash);
    }
    const browCol = shade(c.hair, 0.7);
    if (sculpt) {
      // The sculpt pass draws the face.
    } else if (c.hero) {
      for (const [cc, r] of [[1, 8], [2, 8], [3, 7], [4, 7], [7, 7], [8, 7], [9, 8], [10, 8]]) {
        H.set(col(cc), rowY(r), fz, browCol);
        H.set(col(cc), rowY(r), fz - 1, browCol);
      }
      H.set(col(3), rowY(8), fz, browCol);
      H.set(col(8), rowY(8), fz, browCol);
    } else if (c.eyes === 'one') {
      for (const cc of [2, 3, 4, 5, 6, 7, 8, 9]) H.set(col(cc), rowY(8), fz, browCol);
    } else {
      for (const cc of [2, 3, 4, 7, 8, 9]) H.set(col(cc), rowY(7), fz, browCol);
    }
    const mouth = c.hero ? 0x7a4630 : 0x8a4a3a;
    if (!sculpt) {
      for (let r = 3; r <= 4; r++)
        for (let cc = 5; cc <= 6; cc++) H.set(col(cc), rowY(r), fz + 1, r === 3 ? shade(c.skin, 0.88) : shade(c.skin, 1.04));
      H.set(col(5), rowY(2), fz, skinShade);
      H.set(col(6), rowY(2), fz, skinShade);
      for (let cc = 4; cc <= 7; cc++) H.set(col(cc), rowY(1), fz, mouth);
    }
    if (!c.hero) {
      H.set(col(3), rowY(2), fz, mouth);
      H.set(col(8), rowY(2), fz, mouth);
    }
    // Tusks: two ivory points up from the lower jaw, past the lip (orcs).
    if (c.tusks) {
      for (const cc of [3, 8]) {
        H.set(col(cc), rowY(1), fz + 1, 0xeee4c8);
        H.set(col(cc), rowY(2), fz + 1, 0xeee4c8);
        H.set(col(cc), rowY(3), fz + 1, 0xfaf2dc);
      }
    }
    if (c.beard && !sculpt) {
      for (let r = 0; r <= 3; r++) for (let cc = 2; cc <= 9; cc++) if (!(r === 1 && cc >= 4 && cc <= 7)) H.set(col(cc), rowY(r), fz + (r === 0 ? 0 : 0), J(c.hair, cc, r, 1, seed, 0.1));
    }

    const hairPal = [shade(c.hair, 0.78), c.hair, shade(c.hair, 1.18), shade(c.hair, 0.92)];
    const hairAt = (x, y, z) => hairPal[Math.floor(hash3(x >> 1, y >> 1, z >> 1, seed + 6) * 4)];
    const style = c.armor?.helm ? 'bald' : c.hairStyle;
    if (style && style !== 'bald') {
      const messy = style === 'messy';
      const topR = messy ? 5.4 : 4.4;
      for (let z = 1; z < 19; z++)
        for (let y = rowY(6); y < 24; y++)
          for (let x = 1; x < 19; x++) {
            const dx = (x + 0.5 - 10) / 7.8;
            const dy = (y - rowY(10)) / topR;
            const dz = (z + 0.5 - 10) / 7.8;
            const n = hash3(x, y, z, seed + 9);
            const d = dx * dx + dy * dy * (y >= rowY(10) ? 1 : 0.0) + dz * dz;
            const inHead = x >= 4 && x < 16 && z >= 4 && z < 16 && y < rowY(12) + (messy ? 0 : 0);
            const isTop = y >= rowY(10);
            const onSide = (x <= 4 || x >= 15) && y >= rowY(7);
            const onBack = z <= 5 && y >= rowY(2 + (c.hairLen || 0 ? 0 : 3));
            const inBlob = isTop ? d <= 1 + (n - 0.5) * (messy ? 0.75 : 0.35) : false;
            const sideBlob = (x <= 3 || x >= 16) && y >= rowY(6) && z >= 4 && z < 16 && d <= 1.15;
            if (isTop && inBlob && !(z >= 13 && y < rowY(10))) {
              if (y < rowY(12) && inHead && z >= 14 && x >= 4 && x < 16) {
                H.set(x, y, z, hairAt(x, y, z));
              } else {
                H.set(x, y, z, hairAt(x, y, z));
              }
            } else if (inHead && onSide && !(z >= 12 && y < rowY(9))) {
              H.set(x, y, z, hairAt(x, y, z));
            } else if (inHead && onBack) {
              H.set(x, y, z, hairAt(x, y, z));
            } else if (sideBlob && messy && n > 0.45) {
              H.set(x, y, z, hairAt(x, y, z));
            }
          }
      for (let cc = 0; cc < 12; cc++) {
        const jag = hash3(cc, 1, 1, seed + 2);
        const depth = cc === 0 || cc === 11 ? 4 : jag > 0.62 ? 2 : jag > 0.28 ? 3 : 1;
        for (let r = 12 - depth; r <= 11; r++) {
          H.set(col(cc), rowY(r), fz, hairAt(col(cc), rowY(r), fz));
          H.set(col(cc), rowY(r), fz - 1, hairAt(col(cc), rowY(r), fz - 1));
        }
      }
      if (messy) {
        const rng = new RNG(seed * 7);
        for (let i = 0; i < 26; i++) {
          const a = rng.range(0, Math.PI * 2);
          const rr = rng.range(2, 6.5);
          const x = Math.round(10 + Math.cos(a) * rr);
          const z = Math.round(10 + Math.sin(a) * rr);
          for (let y = rowY(10); y < 24; y++) {
            if (H.has(x, y, z) && !H.has(x, y + 1, z)) {
              for (let k = 1; k <= rng.int(1, 2); k++) H.set(x, y + k, z, hairAt(x, y + k, z));
              break;
            }
          }
        }
      }
      if (c.hairLen) {
        for (let y = rowY(0) - c.hairLen; y < rowY(8); y++)
          for (let x = 4; x < 16; x++) for (let z = 3; z < 6; z++) H.set(x, y, z, hairAt(x, y, z));
      }
    }
    // Pointed elven ears: up and back from the side of the head, skin coloured, in front of the hair.
    if (c.ears === 'elf') {
      for (const s of [-1, 1]) {
        const bx = s < 0 ? 3 : 16;
        for (let k = 0; k < 4; k++) {
          const x = bx + s * k;
          for (let y = rowY(5) + k; y < rowY(8) + Math.round(k * 1.4); y++) {
            if (k === 3 && y < rowY(8)) continue;
            H.set(x, y, 9, k === 0 ? skinShade : c.skin);
            if (k < 2) H.set(x, y, 10, skinShade);
          }
        }
      }
    }
    if (c.hat === 'straw') {
      for (let z = 0; z < 20; z++)
        for (let x = 0; x < 20; x++) {
          const d = Math.hypot(x + 0.5 - 10, z + 0.5 - 10);
          if (d <= 9.6) H.set(x, rowY(11), z, J(0xdcb45c, x, 11, z, seed, 0.08));
          if (d <= 6.4) for (let y = rowY(12); y < rowY(15); y++) H.set(x, y, z, J(0xe2bd66, x, y, z, seed, 0.08));
          if (d <= 6.6 && d > 5.5) H.set(x, rowY(12), z, 0xb83a2e);
        }
    }
    if (c.hat === 'cap') {
      for (let z = 3; z < 17; z++)
        for (let x = 3; x < 17; x++) {
          const dx = (x + 0.5 - 10) / 6.8;
          const dz = (z + 0.5 - 10) / 6.8;
          for (let y = rowY(10); y < rowY(14); y++) {
            const dy = (y - rowY(10)) / 3.4;
            if (dx * dx + dy * dy + dz * dz <= 1) H.set(x, y, z, J(c.hatColor || 0x2f6f4f, x, y, z, seed, 0.06));
          }
        }
      for (let x = 5; x < 15; x++) for (let z = 15; z < 18; z++) H.set(x, rowY(11), z, J(shade(c.hatColor || 0x2f6f4f, 0.85), x, 11, z, seed, 0.05));
    }
    if (c.hat === 'crown') {
      // A circlet of gold with five points and a jewel at the front.
      const gold = c.hatColor || 0xe6b73c;
      for (let z = 3; z < 17; z++)
        for (let x = 3; x < 17; x++) {
          const d = Math.hypot(x + 0.5 - 10, z + 0.5 - 10);
          if (d > 7.2 || d < 5.4) continue;
          H.set(x, rowY(11), z, J(gold, x, 11, z, seed, 0.04));
          const a = Math.atan2(z + 0.5 - 10, x + 0.5 - 10);
          if (Math.sin(a * 5) > 0.55) for (let k = 1; k < 4; k++) H.set(x, rowY(11) + k, z, J(shade(gold, 1 + k * 0.04), x, 11 + k, z, seed, 0.03));
        }
      H.set(10, rowY(11), 17, 0xd02a3a);
      H.set(10, rowY(11) + 1, 17, 0xd02a3a);
    }
    if (c.hat === 'hood') {
      const col = c.hatColor || 0x3a2458;
      for (let z = 2; z < 18; z++)
        for (let x = 2; x < 18; x++) {
          const dx = (x + 0.5 - 10) / 7.4;
          const dz = (z + 0.5 - 9.2) / 7.6;
          const r = dx * dx + dz * dz;
          if (r > 1) continue;
          const h = Math.round((1 - Math.sqrt(r)) * 7);
          for (let k = 0; k < h; k++) H.set(x, rowY(11) + k, z, J(col, x, k, z, seed, 0.06));
        }
      for (let y = rowY(5); y < rowY(12); y++)
        for (let x = 4; x < 16; x++)
          for (let z = 2; z < 6; z++) H.set(x, y, z, J(shade(col, 0.9), x, y, z, seed, 0.05));
    }
    // Hair lies flat under a hat or an open helm, so nobody is shaved bald by putting one on.
    if (sculpt && c.armor?.helm && c.hairStyle !== 'bald' && painterFor(c.armor.helm)) {
      for (let z = 4; z < 16; z++)
        for (let y = rowY(3); y < rowY(12); y++)
          for (let x = 4; x < 16; x++) {
            const r = y - rowY(0);
            const side = (x === 4 || x === 15) && z < 13 && r >= (z < 8 ? 4 : z < 11 ? 7 : 6);
            if (r >= 10 || side || z === 4) H.set(x, y, z, shade(J(c.hair, x, y, z, seed, 0.09), (x + z) % 3 === 0 ? 0.88 : 1));
          }
    }
    const hSnap = H.data.slice();
    const helm = painterFor(c.armor?.helm);
    helm?.paintHelm(H, rowY);
    if (hd && real) dressFinish(H, hSnap, c.armor?.helm);
    const fitted = sculpt && !!helm;
    if (!fitted) relief(H, hSnap);
    // What each block cell holds, for the sculpt: bare skin, hair, or something worn.
    let cells = null;
    if (sculpt) {
      cells = new Uint8Array(H.data.length);
      for (let i = 0; i < cells.length; i++) {
        // Under a fitted helm the whole head is sculpted, but for what the helm's painter cut away.
        const v = fitted && H.data[i] ? hSnap[i] : H.data[i];
        if (!v) cells[i] = hSnap[i] ? CELL.OTHER : CELL.EMPTY;
        else if (v === skinSnap[i]) cells[i] = CELL.SKIN;
        else cells[i] = v === hSnap[i] && !c.hat ? CELL.HAIR : CELL.OTHER;
      }
    }
    if (!fitted) markGear(H, hSnap);
    const face = (R) => {
      const F = fz * 2 + 1;
      const put = (x, y, z, col) => {
        if (R.has(x, y, z)) R.set(x, y, z, col);
      };
      // A catch-light in each eye, and the lower lid a shade darker.
      for (const x0 of EYES) {
        const ix = col(x0 + 2) * 2;
        const iy = rowY(5) * 2;
        put(ix, iy + 1, F, 0xfff8ea);
        for (let k = 0; k < 6; k++) put(col(x0) * 2 + k, iy, F, shade(R.get?.(col(x0) * 2 + k, iy, F) ?? eyeWhite, 0.86));
      }
      // Lips: a darker parting line over a lighter lower lip.
      for (let cc = 4; cc <= 7; cc++) {
        for (let k = 0; k < 2; k++) {
          put(col(cc) * 2 + k, rowY(1) * 2 + 1, F, shade(mouth, 0.72));
          put(col(cc) * 2 + k, rowY(1) * 2, F, shade(mouth, 1.18));
        }
      }
      // A touch of warmth on the cheeks.
      for (const cc of [2, 3, 8, 9]) for (let k = 0; k < 2; k++) put(col(cc) * 2 + k, rowY(3) * 2 + 1, F, mix(c.skin, 0xd05a4a, 0.14));
    };
    const sculpted = (R) => {
      sculptHead(R, cells, { skin: c.skin, hair: c.hair, eye: c.eye, beard: c.beard, seed, rowY0: rowY(0) });
      // Ears lie flat inside a relic's casque.
      if (c.armor?.helm?.startsWith('relic')) for (const x of [7, 8, 31, 32]) for (let z = 0; z < R.sz; z++) for (let y = 0; y < R.sy; y++) R.clear(x, y, z);
      return R;
    };
    if (fitted) {
      const B = new VoxelModel(H.sx, H.sy, H.sz);
      for (let i = 0; i < B.data.length; i++) if (H.data[i]) B.data[i] = hSnap[i];
      const K = refine(B);
      sculpted(K);
      const far = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
      const R = fitHelm(H, hSnap, K, rowY(0), (v) => far(v, c.hair) < far(v, c.skin));
      seats.head = { now: { M: R, f: 2, row0: rowY(0) }, was: { M: H, f: 1, row0: rowY(0), k: 1 } };
      const field = skinField(R, c.skin, fineFeatures(rowY(0)));
      head = meshFitted(R, finishFit(R), HC, rowY(0), HC, mat, field);
    } else head = meshPart(H, HC, rowY(0), HC, mat, hd, sculpt ? sculpted : c.armor?.helm ? null : face, !!sculpt, c.skin, fineFeatures(rowY(0)));
    if (c.armor?.helm?.startsWith('relic')) {
      const crown = buildRelicModel(c.armor.helm);
      if (crown) {
        const worn = pieceFor(c.armor.helm, mat, () => meshArmor(crown, { kept: true, made: madeOf(c.armor.helm) }));
        if (sculpt) fitCasque(worn);
        head.add(worn);
      }
    }
    if (real) head.scale.setScalar(REAL.headScale);
  }

  /* ---------------------------- arms --------------------------- */
  if (need('armL') || need('armR')) {
    makeArm = (side) => {
      const A = new VoxelModel(14, 30, 14);
      const mx = (x) => (side > 0 ? x : 13 - x);
      const set = (x, y, z, col, g) => A.set(mx(x), y, z, col, g);
      const fillBox = (x0, y0, z0, x1, y1, z1, fn) => {
        for (let z = z0; z < z1; z++)
          for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
      };
      const sleeve = c.sleeve ?? c.tunic;
      fillBox(4, 3, 4, 9, 7, 10, (x, y, z) => shade(J(c.skin, x, y, z, seed + 2, 0.05), y === 3 ? 0.88 : 1));
      if (c.hero || c.bracer) {
        fillBox(4, 7, 4, 9, 14, 10, (x, y, z) => J(0x372820, x, y, z, seed, 0.07));
        fillBox(3, 7, 3, 10, 9, 11, (x, y, z) => J(0x2a1f18, x, y, z, seed, 0.07));
        for (let z = 3; z < 11; z++)
          for (let x = 3; x < 10; x++) {
            if ((x === 3 || x === 9 || z === 3 || z === 10) && (x + z) % 2 === 0) set(x, 11, z, J(c.metal, x, 11, z, seed, 0.05));
            if (x === 3 || x === 9 || z === 3 || z === 10) set(x, 12, z, J(c.metalDark, x, 12, z, seed, 0.05));
          }
        set(6, 10, 10, c.metal);
        set(7, 10, 10, c.metal);
      } else {
        fillBox(4, 7, 4, 9, 14, 10, (x, y, z) => J(sleeve, x, y, z, seed, 0.07));
        fillBox(3, 7, 3, 10, 8, 11, (x, y, z) => J(shade(sleeve, 0.8), x, y, z, seed, 0.07));
      }
      fillBox(3, 14, 3, 10, 22, 11, (x, y, z) => shade(J(sleeve, x, y, z, seed, 0.07), (y + (x >> 1)) % 3 === 0 ? 0.92 : 1));
      if (c.hero) {
        fillBox(3, 17, 3, 10, 18, 11, (x, y, z) => J(c.strap, x, y, z, seed, 0.07));
        const leather = (x, y, z) => J(0x3b2a20, x, y, z, seed, 0.09);
        fillBox(3, 21, 3, 10, 23, 11, leather);
        fillBox(2, 23, 2, 11, 25, 12, leather);
        fillBox(3, 25, 3, 10, 27, 11, leather);
        fillBox(10, 21, 3, 12, 26, 11, (x, y, z) => leather(x, y, z));
        for (let y = 21; y < 26; y++)
          for (let z = 2; z < 12; z++) {
            const edge = (y + z) % 2 === 0;
            set(12, y, z, edge ? J(c.metal, y, z, 12, seed, 0.05) : leather(12, y, z));
          }
        for (let z = 3; z < 11; z += 3) set(10, 26, z, J(c.metal, z, 26, 0, seed, 0.05));
        for (let x = 3; x < 10; x++) set(x, 24, 11, (x % 3 === 0) ? c.metal : leather(x, 24, 11));
        for (let x = 3; x < 10; x++) set(x, 24, 2, (x % 3 === 0) ? c.metal : leather(x, 24, 2));
      } else {
        fillBox(3, 20, 3, 10, 24, 11, (x, y, z) => J(shade(sleeve, 1.05), x, y, z, seed, 0.07));
      }
      const aSnap = A.data.slice();
      painterFor(c.armor?.arms)?.paintArm(A, set);
      if (hd && real) {
        dressFinish(A, aSnap, c.armor?.arms);
        const under = c.armor?.arms ? underTone(A, aSnap, 8, 27, 0.2) : null;
        // A bracer that stops short of the elbow leaves it bare; anything longer is worn over a full sleeve.
        let short = 0;
        for (let y = 10; y < 14; y++) if (A.get(6, y, 10) === aSnap[A.idx(6, y, 10)] && A.get(6, y, 9) === aSnap[A.idx(6, y, 9)]) short++;
        const N = realArm(side, c.armor?.arms ? { ...c, sleeve: under ?? c.sleeve, longSleeve: short < 2 } : c, seed, !!c.armor?.arms);
        // A gauntlet painted over the hand gets fingers of its own; a hand left bare is sculpted as a closed fist.
        const bare = fistIsBare(A, aSnap, side);
        const R = fitArm(A, aSnap, refine(N), side, ARM_MAP, bare, !c.armor?.arms);
        if (side > 0) seats.armR = {
          now: { M: R, f: 2, row0: 0 },
          was: () => {
            carryArmor(A, aSnap, N, 'arm');
            const O = refine(N);
            roundPart(O, { form: ARM_FORM_ARMORED, core: true });
            return { M: O, f: 2, row0: 0, k: 0.975 };
          },
        };
        if (!bare) sculptGauntlet(R, side);
        const fist = bare ? (P) => sculptFist(P, side, c.skin) : null;
        // The fingers of a fist are fine, and give less than the arm.
        const whole = fist && withTip(R, WRIST_Y * 2, fist);
        const field = whole ? smoothField(whole, soft, 5, 0.95, (x, y) => (y < WRIST_Y * 2 - 1 ? 0.6 : 1)) : smoothField(R, soft);
        const D = finishFit(R);
        const limb = splitFitted(R, D, armOx(side), armTop, 7, mat, elbowY, WRIST_Y, fist, field, whole);
        // The same hand opened, shown in place of the fist while a caster gestures (Player.poseHandsAndFeet).
        limb.open = limb.piece(0, WRIST_Y * 2, ['top'], WRIST_Y, (P) => sculptOpenHand(P, side, c.skin));
        limb.open.visible = false;
        return limb;
      }
      relief(A, aSnap);
      const knuckles = (R) => {
        // Finger lines across the fist, front and back, below the knuckle row.
        for (let z = 0; z < R.sz; z++)
          for (let y = 6; y < 12; y++)
            for (const x of [10, 13, 16]) {
              if (!R.has(x, y, z)) continue;
              const front = !R.has(x, y, z + 1) || !R.has(x, y, z - 1);
              if (front) R.set(x, y, z, shade(c.skin, y < 8 ? 0.8 : 0.86));
            }
      };
      if (real) {
        const N = realArm(side, c, seed, !!c.armor?.arms);
        const nSnap = N.data.slice();
        if (c.armor?.arms) carryArmor(A, aSnap, N, 'arm');
        markGear(N, nSnap);
        if (!hd) return splitLimb3(N, armOx(side), armTop, 7, mat, elbowY, WRIST_Y, hd, null);
        // A bare hand is sculpted as a closed fist; a gauntlet is only rounded like the rest of the arm.
        const bare = fistIsBare(N, nSnap, side);
        const form = (R, row0, tip) => roundPart(R, { form: c.armor?.arms ? ARM_FORM_ARMORED : ARM_FORM, core: !!c.armor?.arms, row0, from: tip && bare ? WRIST_Y * 2 : 0 });
        const limb = splitLimb3(N, armOx(side), armTop, 7, mat, elbowY, WRIST_Y, hd, bare ? (R) => sculptFist(R, side, c.skin) : null, form);
        // The same hand opened, shown in place of the fist while a caster gestures (Player.poseHandsAndFeet).
        const openForm = (R) => roundPart(R, { form: c.armor?.arms ? ARM_FORM_ARMORED : ARM_FORM, core: !!c.armor?.arms, row0: 0, from: WRIST_Y * 2 });
        limb.open = meshPart(slice(N, 0, WRIST_Y + 1), armOx(side), WRIST_Y, 7, mat, hd, (R) => (openForm(R), sculptOpenHand(R, side, c.skin)));
        limb.open.scale.set(0.96, 1, 0.96);
        limb.open.visible = false;
        return limb;
      }
      markGear(A, aSnap);
      return splitLimb3(A, 6.5, 22, 7, mat, ELBOW_Y, WRIST_Y, hd, c.armor?.arms ? null : knuckles);
    };
  }

  /* ---------------------------- legs --------------------------- */
  if (need('legL') || need('legR')) {
    makeLeg = (side) => {
      const L = new VoxelModel(14, 30, 16);
      const mx = (x) => (side > 0 ? x : 13 - x);
      const set = (x, y, z, col, g) => L.set(mx(x), y, z, col, g);
      const fillBox = (x0, y0, z0, x1, y1, z1, fn) => {
        for (let z = z0; z < z1; z++)
          for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
      };
      const boot = (x, y, z) => J(c.boots, x, y, z, seed, 0.08);
      fillBox(3, 1, 3, 10, 9, 10, boot);
      fillBox(3, 0, 3, 10, 1, 10, (x, y, z) => J(0x16110d, x, y, z, seed, 0.05));
      fillBox(3, 0, 10, 10, 1, 13, 0x16110d);
      fillBox(3, 1, 10, 10, 4, 13, boot);
      fillBox(4, 4, 10, 9, 5, 12, boot);
      fillBox(3, 7, 3, 10, 10, 10, (x, y, z) => J(0x4a3527, x, y, z, seed, 0.07));
      fillBox(2, 9, 2, 11, 11, 11, (x, y, z) => J(c.hero ? 0x4a3527 : shade(c.boots, 1.25), x, y, z, seed, 0.07));
      if (c.hero) {
        for (let y = 4; y < 7; y++) for (let z = 4; z < 8; z++) if ((y + z) % 2 === 0) set(10, y, z, J(c.metal, y, z, 3, seed, 0.05));
        set(5, 8, 10, c.metal);
        set(6, 8, 10, c.metal);
        set(7, 8, 10, c.metal);
      }
      fillBox(3, 11, 3, 10, 24, 10, (x, y, z) => shade(J(c.pants, x, y, z, seed, 0.07), (y + z) % 3 === 0 ? 0.92 : 1));
      if (c.hero) {
        fillBox(3, 13, 10, 10, 18, 11, (x, y, z) => J(0x4a3527, x, y, z, seed, 0.08));
        for (let x = 5; x <= 7; x++) set(x, 15, 11, c.metal);
        set(6, 16, 11, c.metalDark);
        fillBox(2, 19, 2, 11, 21, 11, (x, y, z) => J(0x4a3527, x, y, z, seed, 0.08));
        set(5, 20, 11, c.metal);
        set(6, 20, 11, c.metal);
        for (let y = 18; y < 23; y++) for (let z = 3; z < 10; z++) if (z % 2 === 0 && y % 2 === 0) set(10, y, z, J(c.metal, y, z, 5, seed, 0.06));
      }
      const lSnap = L.data.slice();
      if (c.armor?.legs || c.armor?.boots || (hd && real)) {
        if (c.armor?.legs || c.armor?.boots) for (const id of PAINTER_SETS) {
          const was = hd && real && (c.armor.legs === id || c.armor.boots === id) ? L.data.slice() : null;
          painterFor(id).paintLeg(set, legFlags(c.armor, id));
          if (was) dressFinish(L, was, id);
        }
        if (hd && real) {
          const pants = c.armor?.legs ? underTone(L, lSnap, 12, 26) : null;
          const boots = c.armor?.boots ? underTone(L, lSnap, 1, 9) : null;
          const N = realLeg(side, { ...c, pants: pants ?? c.pants, boots: boots ?? c.boots }, seed, { legs: !!c.armor?.legs, boots: !!c.armor?.boots }, true);
          const R = fitLeg(L, lSnap, refine(N), side, LEG_MAP, c.armor?.legs ? '' : c.kit === 'mage' && !c.armor?.chest ? 'robe' : 'cloth');
          if (side > 0) seats.legR = {
            now: { M: R, f: 2, row0: 0 },
            was: () => {
              carryArmor(L, lSnap, N, 'leg');
              for (let z = 0; z < N.sz; z++) for (let y = 0; y < N.sy; y++) for (let x = 0; x < REAL.legInner; x++) N.clear(x, y, z);
              const O = refine(N);
              roundPart(O, { form: LEG_FORM });
              return { M: O, f: 2, row0: 0, k: 0.97 };
            },
          };
          const field = smoothField(R, soft);
          return splitFitted(R, finishFit(R), legOx(side), legTop, 6.5, mat, kneeY, ANKLE_Y, null, field);
        }
        relief(L, lSnap);
      }
      if (real) {
        const N = realLeg(side, c, seed, { legs: !!c.armor?.legs, boots: !!c.armor?.boots });
        const nSnap = N.data.slice();
        if (c.armor?.legs || c.armor?.boots) carryArmor(L, lSnap, N, 'leg');
        // Wraps, straps and plates stop short of the inner thigh, so the legs stand apart.
        for (let z = 0; z < N.sz; z++) for (let y = 0; y < N.sy; y++) for (let x = 0; x < REAL.legInner; x++) N.clear(mx(x), y, z);
        markGear(N, nSnap);
        return splitLimb3(N, legOx(side), legTop, 6.5, mat, kneeY, ANKLE_Y, hd, null, hd ? (R, row0) => roundPart(R, { form: LEG_FORM, row0 }) : null);
      }
      markGear(L, lSnap);
      return splitLimb3(L, 6.5, 24, 6.5, mat, KNEE_Y, ANKLE_Y, hd);
    };
  }

  /* ---------------------------- rig ---------------------------- */
  const root = new THREE.Group();
  const hip = new THREE.Group();
  hip.position.y = legTop * S;
  root.add(hip);
  const upper = new THREE.Group();
  hip.add(upper);
  const headG = new THREE.Group();
  headG.position.y = (real ? REAL.headY : 19) * S;
  headG.add(head);
  upper.add(headG);

  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const armX = real ? REAL.armX : 10.7;
  armL.position.set(-armX * S, 17 * S, 0);
  armR.position.set(armX * S, 17 * S, 0);
  const elbowL = new THREE.Group();
  const elbowR = new THREE.Group();
  elbowL.position.y = -(armTop - elbowY) * S;
  elbowR.position.y = -(armTop - elbowY) * S;
  const aL = makeArm(-1);
  const aR = makeArm(1);
  armL.add(aL.upper, elbowL);
  armR.add(aR.upper, elbowR);
  elbowL.add(aL.lower);
  elbowR.add(aR.lower);
  // Each wrist carries the fist and its equipment sockets.
  const wristL = new THREE.Group();
  const wristR = new THREE.Group();
  wristL.position.y = -(elbowY - WRIST_Y) * S;
  wristR.position.y = -(elbowY - WRIST_Y) * S;
  wristL.add(aL.tip);
  wristR.add(aR.tip);
  if (aL.open) wristL.add(aL.open);
  if (aR.open) wristR.add(aR.open);
  elbowL.add(wristL);
  elbowR.add(wristR);
  upper.add(armL, armR);

  const backSlot = new THREE.Group();
  // The torso and chest armor share this local frame with the carry slot.
  const torsoBounds = new THREE.Box3().setFromObject(torso);
  // The neck stands above the shoulders but is no part of the chest a hand has to keep clear of.
  if (real) torsoBounds.max.y = Math.min(torsoBounds.max.y, 23 * S);
  const backZ = Math.min(-0.18, torsoBounds.min.z);
  upper.add(torso);
  backSlot.position.set(0, 0.38, backZ - 0.018);
  upper.add(backSlot);
  // A cape hangs from the shoulders down the back. It pivots at the collar so it can flare when running,
  // and anything carried on the back (a sheathed weapon, the shield) moves out to sit over it.
  const capeG = new THREE.Group();
  capeG.position.set(0, (real ? 17.4 : 17) * S, backZ + 0.035);
  upper.add(capeG);
  // How far back anything slung on the back has to sit: off the torso, or over the cape.
  let backRest = torsoBounds.min.z;
  if (c.armor?.cape) {
    const cm = buildCapeModel(c.armor.cape);
    if (cm) {
      const mesh = cm.fine ? fineTrophy(cm, madeOf(c.armor.cape)) : pieceFor(c.armor.cape, mat, () => meshArmor(cm, { kept: true, soft: true, made: madeOf(c.armor.cape) }));
      mesh.traverse((o) => (o.castShadow = true));
      capeG.add(mesh);
      backSlot.position.z -= 0.07;
      backRest = Math.min(backRest, capeG.position.z + new THREE.Box3().setFromObject(mesh).min.z);
    }
  }
  // A quiver is slung across the back, over any cape, with its mouth behind the left shoulder, where the drawing
  // hand reaches for the next arrow, and its foot by the right hip. A weapon or shield carried on the back rests on it.
  const quiverG = new THREE.Group();
  upper.add(quiverG);
  if (c.armor?.quiver) {
    const qm = buildQuiverModel(c.armor.quiver);
    if (qm) {
      const mesh = pieceFor(c.armor.quiver, mat, () => meshArmor(qm, { kept: true, made: madeOf(c.armor.quiver) }));
      mesh.traverse((o) => (o.castShadow = true));
      const depth = new THREE.Box3().setFromObject(mesh);
      quiverG.add(mesh);
      // Resting on the back, or just clear of the cape so the cape can still stir under it.
      const z = backRest - (c.armor?.cape ? 0.012 : 0.006) - depth.max.z;
      quiverG.rotation.z = QUIVER_SLING.lean;
      quiverG.position.set(QUIVER_SLING.x, QUIVER_SLING.y, z);
      // Whatever is carried on the back rests on the quiver.
      backSlot.position.z = Math.min(backSlot.position.z, z + depth.min.z - 0.006);
    }
  }
  // Placed against the hips and thigh once the legs are on (fitHipSlot).
  const hipSlot = new THREE.Group();
  hip.add(hipSlot);
  const shieldBack = new THREE.Group();
  shieldBack.position.y = 0.32;
  // Keep the Ironhide and Tidescale crowns upright on the reversed back mount.
  if (c.armor?.shield === 'varkarnset' || c.armor?.shield === 'grandioseset') shieldBack.rotation.y = Math.PI;
  shieldBack.rotation.x = -Math.PI / 2;
  // The back mount faces the opposite way. Keep directional shield designs upright.
  if (c.armor?.shield === 'adamite' || c.armor?.shield === 'rune' || c.armor?.shield === 'dragonite') shieldBack.rotation.y = Math.PI;
  if (c.armor?.shield) {
    // The back mount reverses local Z relative to the wrist. Keep the tapered iron tip down.
    if (c.armor.shield === 'iron') shieldBack.rotation.y = Math.PI;
    shieldBack.add(buildThemedShield(c.armor.shield, mat));
    const bounds = new THREE.Box3().setFromObject(shieldBack);
    shieldBack.position.z = backSlot.position.z - bounds.max.z;
    shieldBack.userData.restZ = shieldBack.position.z;
    shieldBack.userData.backBounds = bounds.translate(new THREE.Vector3(0, 0, shieldBack.position.z));
  }
  upper.add(shieldBack);

  const legL = new THREE.Group();
  const legR = new THREE.Group();
  const legX = real ? REAL.legX : 4.1;
  legL.position.set(-legX * S, 0, 0);
  legR.position.set(legX * S, 0, 0);
  const kneeL = new THREE.Group();
  const kneeR = new THREE.Group();
  kneeL.position.y = -(legTop - kneeY) * S;
  kneeR.position.y = -(legTop - kneeY) * S;
  const lL = makeLeg(-1);
  const lR = makeLeg(1);
  legL.add(lL.upper, kneeL);
  legR.add(lR.upper, kneeR);
  kneeL.add(lL.lower);
  kneeR.add(lR.lower);
  // Ankles carry the feet, so a foot can roll from heel to toe.
  const ankleL = new THREE.Group();
  const ankleR = new THREE.Group();
  ankleL.position.y = -(kneeY - ANKLE_Y) * S;
  ankleR.position.y = -(kneeY - ANKLE_Y) * S;
  ankleL.add(lL.tip);
  ankleR.add(lR.tip);
  kneeL.add(ankleL);
  kneeR.add(ankleR);
  hip.add(legL, legR);
  fitHipSlot(hipSlot, hip, torso, legL);

  const handY = -(17.3 - (22 - WRIST_Y)) * S; // the fist is the same in both bodies
  const hand = new THREE.Group();
  hand.position.set(0, handY, 0);
  wristR.add(hand);
  const heldSlot = new THREE.Group();
  hand.add(heldSlot);

  const shieldG = new THREE.Group();
  // The fist sits behind the shield's central grip, with the forearm bracing
  // its back. Keep the shield on the wrist so it follows the blocking hand.
  shieldG.position.set(0, -0.07, 0.09);
  shieldG.rotation.x = Math.PI / 2;
  wristL.add(shieldG);
  const offhand = new THREE.Group();
  offhand.position.set(0, handY, 0);
  wristL.add(offhand);
  if (c.hero || c.armor?.shield) {
    shieldG.add(c.armor?.shield ? buildThemedShield(c.armor.shield, mat) : buildShield(mat));
    if (c.armor?.shield === 'grandioseset') {
      // Centre the swivel on the fist. The clearance must follow the shield
      // normal as the wrist turns, or the claws pierce the pearl in guard.
      shieldG.position.set(0, -0.096, 0);
      shieldG.children[0].position.y += 0.18;
    }
    shieldG.visible = false;
    if (c.armor?.shield === 'rune' || c.armor?.shield === 'dragonite') {
      // Rotate about the fist and keep the engraved face clear as the wrist bends.
      shieldG.position.set(0, -0.096, 0);
      shieldG.children[0].position.y += 0.16;
    }
    if (isRegalia(c.armor?.arms) || isRegalia(c.armor?.shield)) {
      // The same for a sculpted gauntlet, whose plates and claws stand further off the arm.
      const y = shieldG.children[0].position.y;
      shieldG.position.set(0, -0.096, 0);
      shieldG.children[0].position.y = Math.max(y, isRegalia(c.armor?.arms) ? 0.2 : 0.12);
    }
  }
  const bookG = new THREE.Group();
  bookG.position.set(0, handY, 0);
  wristL.add(bookG);
  if (c.armor?.book) {
    const bm = buildBookModel(c.armor.book);
    const bg = pieceFor(`book ${c.armor.book}`, mat, () => meshArmor(bm, { kept: true, made: madeOf(c.armor.book, 'book') }));
    bg.rotation.set(-0.55, 0, 0);
    bg.position.set(0.01, -0.03, 0.12);
    bookG.add(bg);
  }

  // A necklace: the chain round the neck, the pendant hanging on the chest.
  const neckG = new THREE.Group();
  neckG.position.set(0, NECKLACE.y * S, NECKLACE.z * S);
  upper.add(neckG);
  if (c.armor?.neck) {
    const nm = buildNecklaceModel(c.armor.neck, true);
    if (nm) neckG.add(nm.fine ? fineTrophy(nm, madeOf(c.armor.neck)) : pieceFor(c.armor.neck, mat, () => meshArmor(nm, { kept: true, size: NECKLACE.size, made: madeOf(c.armor.neck) })));
  }

  // Monster trophies: the horns, fins, crystals, fur and claws of the monster each worn piece was made from.
  const backTrophy = new THREE.Group();
  backTrophy.visible = !c.armor?.shield && !c.armor?.cape && !quiverG.children.length;
  upper.add(backTrophy);
  const trophyJoints = {
    head: [[headG, 'head']],
    chest: [[upper, 'torso']],
    back: [[backTrophy, 'torso']],
    shoulder: [[armR, 'armR'], [armL, 'armL']],
    forearm: [[elbowR, 'armR'], [elbowL, 'armL']],
    hand: [[wristR, 'armR'], [wristL, 'armL']],
    thigh: [[legR, 'legR'], [legL, 'legL']],
    knee: [[kneeR, 'legR'], [kneeL, 'legL']],
    foot: [[ankleR, 'legR'], [ankleL, 'legL']],
  };
  const outfit = ['helm', 'chest', 'arms', 'legs', 'boots'].map((slot) => c.armor?.[slot] || '').join();
  const coat = [];
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) {
    if (!c.armor?.[slot]) continue;
    for (const [n, t] of buildTrophies(c.armor[slot], slot).entries()) {
      trophyJoints[t.at].forEach(([joint, part], i) => {
        if (!need(part)) return;
        if (t.r.fine && t.at === 'chest') coat.push(t.r);
        // Already sculpted three times finer than the body, so they are meshed as they are.
        const g = t.r.fine ? fineTrophy(t.r, madeOf(c.armor[slot]), c.shared) : meshArmor(t.r, { like: mat, fine: true, made: madeOf(c.armor[slot]) });
        g.userData.trophy = t.at;
        g.traverse((o) => (o.castShadow = true));
        const on = seats[trophyJoints[t.at][0][1]];
        // A fine piece (regalia.js) is a shell of its own, made to the joint and not to the paint under it.
        if (on && !t.r.fine) seatTrophy(g, t.r, t.at, on, S * (t.at === 'head' ? REAL.headScale : 1), `${c.armor[slot]} ${slot} ${n} ${outfit}`);
        // Sculpted for the realistic body; the older, larger head needs them a size up.
        if (t.at === 'head' && !real) g.scale.setScalar(1 / REAL.headScale);
        if (i === 1) g.scale.x *= -1;
        joint.add(g);
      });
    }
  }
  // A suit sculpted whole is thicker than the body under it: a cape, a necklace and whatever is carried on the back
  // hang on the suit. A cape lies out over a skirt that is wider than the shoulders, and is cut a little fuller.
  if (coat.length) {
    const reach = (side, lo, hi) => Math.max(0, ...coat.map((r) => coatReach(r, side, lo, hi)));
    neckG.position.z = Math.max(neckG.position.z, reach('front', 0.24, 0.45) + 0.03);
    const carry = Math.max(0, reach('back', 0.1, 0.5) + backZ);
    for (const g of [quiverG, backSlot, shieldBack]) g.position.z -= carry;
    if (capeG.children.length) {
      const top = capeG.position.y, at = reach('back', top - 0.14, top + 0.04), seat = capeG.children[0];
      capeG.position.z = Math.min(capeG.position.z, -at - 0.004);
      let lean = 0;
      for (let h = 0.16; h < 0.92; h += 0.06) lean = Math.max(lean, Math.atan2(reach('back', top - h - 0.06, top - h) - at, h));
      seat.rotation.x += Math.min(0.42, lean);
      seat.scale.x *= 1.16;
    }
  }

  stack.close();
  root.traverse((o) => {
    if (o.isMesh) o.frustumCulled = true;
  });
  // The fire in Cindercrust Plate and the eyes on Herdking Hide keep their own colour, like the weapons made with
  // them (`hot` in weaponsMagma.js): the screen's tone curve would bleach them to peach.
  if (c.armor && Object.values(c.armor).some((id) => HOT_WEAR.has(id))) {
    root.traverse((o) => { if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false; });
  }
  return { hipY: legTop * S, thigh: (legTop - kneeY) * S, shin: kneeY * S, root, torso, torsoBounds, neckG, hip, upper, head: headG, armL, armR, elbowL, elbowR, wristL, wristR, fistL: aL.tip, fistR: aR.tip, openL: aL.open || null, openR: aR.open || null, legL, legR, kneeL, kneeR, ankleL, ankleR, hand, heldSlot, backSlot, hipSlot, shieldBack, shieldG, offhand, bookG, backTrophy, capeG, quiverG, mat };
}

/** The other blade of a pair: most are two of the same, a few are not. */
const otherOf = (kind) => GRAND_OFFHAND[kind] || kind;
export function buildOffhand(kind) {
  const twin = buildHeld(otherOf(kind));
  twin.scale.x = -1;
  twin.traverse((object) => { object.castShadow = true; });
  return twin;
}

export function syncCarriedWeapon(model, kind) {
  const { backSlot, hipSlot, shieldBack } = model;
  backSlot.clear();
  hipSlot.clear();
  const shieldBounds = shieldBack.userData.backBounds;
  if (shieldBounds) shieldBack.position.z = shieldBack.userData.restZ;
  // Back spines and fins make way for anything carried on the back.
  if (model.backTrophy) model.backTrophy.visible = !shieldBounds && !model.quiverG?.children.length && (!kind || HIP_WEAPONS.has(kind));
  if (!kind) return;

  const weapon = buildHeld(kind);
  weapon.traverse((object) => { object.castShadow = true; });
  const bounds = placeSheath(weapon, kind, hipSlot.userData.drop);
  (HIP_WEAPONS.has(kind) ? hipSlot : backSlot).add(weapon);
  if (bounds && DUAL_KINDS.has(kind)) {
    const other = otherOf(kind);
    const twin = other === kind ? weapon.clone() : buildHeld(other);
    weapon.position.x -= 0.12;
    bounds.min.x -= 0.12;
    bounds.max.x += 0.12;
    if (other === kind) twin.position.x += 0.12;
    else {
      // The other blade is stowed as the first is, and the two of them sit midway on the back together.
      twin.traverse((object) => { object.castShadow = true; });
      const beside = placeSheath(twin, kind, hipSlot.userData.drop);
      twin.position.x += 0.12;
      bounds.max.x -= 0.24;
      bounds.union(beside.translate(new THREE.Vector3(0.12, 0, 0)));
      const off = (bounds.min.x + bounds.max.x) / 2;
      weapon.position.x -= off;
      twin.position.x -= off;
      bounds.min.x -= off;
      bounds.max.x -= off;
    }
    backSlot.add(twin);
  }
  if (bounds && shieldBounds) {
    bounds.translate(backSlot.position);
    if (bounds.intersectsBox(shieldBounds)) {
      shieldBack.position.z -= shieldBounds.max.z - bounds.min.z + 0.012;
    }
  }
}

/**
 * Where a carried weapon rests: its slot, and the grip's place and turn within
 * it. Stows the weapon to measure it; the caller syncs the carry slots after.
 */
export function carriedGrip(model, kind) {
  if (!kind) return null;
  syncCarriedWeapon(model, kind);
  const slot = HIP_WEAPONS.has(kind) ? model.hipSlot : model.backSlot;
  const [weapon, twin] = slot.children;
  if (!weapon) return null;
  const grip = { slot, pos: weapon.position.clone(), quat: weapon.quaternion.clone(), twin: twin ? twin.position.clone() : null, meet: null };
  // A hip scabbard is brought forward to meet the hand, then settles back behind the thigh.
  // The hand and the hilt meet in front of the left hip, clear of whatever is worn on the chest.
  if (slot === model.hipSlot) grip.meet = new THREE.Vector3(-0.1, 0.08, model.torsoBounds.max.z + 0.11).sub(slot.position).sub(grip.pos);
  return grip;
}

/**
 * Where a one-handed sword or mace hangs: from the belt on the left hip, a little in front of the hip joint so the
 * hilt sits ahead of the hanging hand, and against whatever is worn there (belt, skirt, tassets or leg armor).
 * The slot's x is that outer face; `userData.drop` is how far below the belt the ground is.
 */
const HIP_HANG = { y: 0.03, z: 0.18, belt: 0.12 };
const HIP_TO_LOCAL = new THREE.Matrix4();
const HIP_MESH = new THREE.Matrix4();
const HIP_V = new THREE.Vector3();
const HIP_BOX = new THREE.Box3();

function fitHipSlot(slot, hip, torso, leg) {
  hip.updateWorldMatrix(true, true);
  HIP_TO_LOCAL.copy(hip.matrixWorld).invert();
  let side = 0;
  let ground = 0;
  // The torso reaches the shoulders, so only what hangs below the belt counts.
  torso.traverse((o) => {
    const pos = o.isMesh && o.geometry?.attributes.position;
    if (!pos) return;
    HIP_MESH.multiplyMatrices(HIP_TO_LOCAL, o.matrixWorld);
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    HIP_BOX.copy(o.geometry.boundingBox).applyMatrix4(HIP_MESH);
    if (HIP_BOX.min.y >= HIP_HANG.belt || HIP_BOX.min.x >= side) return;
    for (let i = 0; i < pos.count; i++) {
      HIP_V.fromBufferAttribute(pos, i).applyMatrix4(HIP_MESH);
      if (HIP_V.y < HIP_HANG.belt && HIP_V.x < side) side = HIP_V.x;
    }
  });
  leg.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    HIP_BOX.copy(o.geometry.boundingBox).applyMatrix4(HIP_MESH.multiplyMatrices(HIP_TO_LOCAL, o.matrixWorld));
    side = Math.min(side, HIP_BOX.min.x);
    ground = Math.min(ground, HIP_BOX.min.y);
  });
  slot.position.set(side, HIP_HANG.y, HIP_HANG.z);
  slot.userData.drop = HIP_HANG.y - ground;
}

/** The pieces last meshed. A hunter carries two of a shield, one on the arm and one on the back, and is built again at every change. */
const pieces = new Map();
const PIECES_KEPT = 12;

/** The piece called `key` for the hunter whose material `mat` is: a copy of the one that `mesh` makes. */
function pieceFor(key, mat, mesh) {
  const src = pieces.get(key) || mesh();
  pieces.delete(key);
  pieces.set(key, src);
  if (pieces.size > PIECES_KEPT) pieces.delete(pieces.keys().next().value);
  const g = cloneHeld(src);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    if (o.material.isMeshBasicMaterial) return;
    // Hurt, it flashes with the rest of them.
    o.material = o.material.clone();
    o.material.emissive = mat.emissive;
  });
  return g;
}

const buildThemedShield = (setId, mat) => pieceFor(`shield ${setId}`, mat, () => meshArmor(buildShieldModel(setId), { kept: true, made: madeOf(setId, 'shield') }));

function buildShield(mat) {
  return buildThemedShield('iron', mat);
}

/* ------------------------------------------------------------------ */
/* Held items                                                          */
/* ------------------------------------------------------------------ */

/**
 * A piece of fine armour (regalia.js), meshed once and copied for each hunter who wears it. The boss it is taken from
 * wears the one it was meshed as (`shared`): there is only ever one of him, and it is a heavy thing to have twice.
 */
const fineCache = new WeakMap();
function fineTrophy(r, made, shared = false) {
  if (!fineCache.has(r)) {
    const g = meshArmor(r, { kept: true, made });
    // Sculpted with its height along z and its front at -y.
    if (r.stand) g.rotation.x = -Math.PI / 2;
    // Hellfire and sunlight keep their own colour.
    g.traverse((o) => { if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false; });
    fineCache.set(r, g);
  }
  if (!shared) return cloneHeld(fineCache.get(r));
  const own = fineCache.get(r).clone(true);
  own.traverse((o) => { if (o.isMesh) o.userData.sharedGeo = true; });
  return own;
}

/** How far a sculpted cuirass or robe stands out in 'front' or at the 'back' between two heights, along its middle. */
const coats = new WeakMap();
const COAT_STEP = 0.04;
function coatReach(r, side, lo, hi) {
  if (!coats.has(r)) {
    const { M, size } = r, bands = { front: {}, back: {} };
    for (let k = 0; k < M.sz; k++) for (let j = 0; j < M.sy; j++) for (let i = 0; i < M.sx; i++) {
      if (!M.data[M.idx(i, j, k)] || Math.abs(i - r.ox) * size > 0.12) continue;
      const band = Math.floor(((k - r.oz) * size) / COAT_STEP), y = (j - r.oy) * size, to = y < 0 ? bands.front : bands.back;
      to[band] = Math.max(to[band] || 0, Math.abs(y));
    }
    coats.set(r, bands);
  }
  let out = 0;
  for (let b = Math.floor(lo / COAT_STEP); b <= Math.floor(hi / COAT_STEP); b++) out = Math.max(out, coats.get(r)[side][b] || 0);
  return out;
}

const heldCache = {};

function cloneHeld(src) {
  const g = src.clone(true);
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry = o.geometry.clone();
    o.material.look?.stack?.hold(o.geometry);
  });
  return g;
}

/** Held bottle kinds: the hotbar potions, the larger health potions and the flasks of the grand instances (named for their goods). */
export const POTION_HELD = new Set(Object.keys(POTION_STYLES));

/**
 * A potion in the hand: the bottle from src/world/potionModels.js at half-voxel detail, standing along the hand's
 * +z from just above the grip, inside a see-through glass shell unless it is a metal one.
 */
function buildHeldPotion(kind, mat) {
  const res = 2;
  const foot = 3 * res;
  const st = potionStyle(kind);
  const half = 5 * res + 1;
  const M = new VoxelModel(half * 2 + 1, half * 2 + 1, foot + Math.ceil(bottleHeight(st) * res) + 2);
  paintPotion((a, b, h, c, glow) => M.set(half + a, half + b, foot + h, c, glow), kind, { res, glass: 'shell' });
  const g = meshFrom(M, half, half, 0, mat, S / res);
  if (st.metal) return g;
  const glass = potionGlass(kind, S);
  const stand = new THREE.Group();
  stand.rotation.x = Math.PI / 2;
  stand.position.z = (foot / res) * S;
  stand.add(glass);
  g.add(stand);
  return g;
}

export function buildHeld(kind) {
  if (heldCache[kind]) return cloneHeld(heldCache[kind]);
  const themed = buildWeaponVoxels(kind);
  const mat = themed?.fine ? gearMaterial() : toonMaterial({ vertexColors: true });
  if (themed) {
    const g = meshGear(themed, mat);
    if (themed.bowString) addBowString(g, themed.bowString);
    heldCache[kind] = g;
    return cloneHeld(g);
  }
  if (POTION_HELD.has(kind)) {
    const g = buildHeldPotion(kind, mat);
    heldCache[kind] = g;
    return cloneHeld(g);
  }
  const M = new VoxelModel(16, 16, 56);
  const cx = 8;
  const cy = 8;
  const set = (x, y, z, c, glow = false) => M.set(cx + x, cy + y, z, c, glow);
  const wood = (x, y, z) => J(0x7a4e2c, x, y, z, 2, 0.08);
  if (kind === 'torch') {
    for (let z = 0; z < 24; z++) for (let x = 0; x <= 1; x++) for (let y = 0; y <= 1; y++) set(x - 1, y - 1, z, wood(x, y, z));
    for (let z = 22; z < 26; z++) for (let x = -2; x <= 1; x++) for (let y = -2; y <= 1; y++) set(x, y, z, 0x3e4046);
    for (let z = 26; z < 31; z++) for (let x = -1; x <= 0; x++) for (let y = -1; y <= 0; y++) set(x, y, z, z < 29 ? 0xff7a1a : 0xffcf4a, true);
    set(0, 0, 31, 0xfff1b0, true);
  } else if (kind === 'smithhammer') {
    // A smith's cross-peen hammer: a leather-wrapped ash handle and a dark steel head, its face worn bright.
    for (let z = -2; z < 14; z++) for (let x = -1; x <= 0; x++) for (let y = -1; y <= 0; y++) set(x, y, z, z < 5 ? J(0x5a3a22, x, y, z, 3, 0.1) : wood(x, y, z));
    for (let x = -1; x <= 0; x++) for (let y = -1; y <= 0; y++) set(x, y, -3, 0x3a2416);
    for (let z = 13; z < 18; z++) for (let x = -4; x <= 5; x++) for (let y = -2; y <= 1; y++) {
      const peen = x >= 3 && (z === 13 || z === 17);
      if (peen) continue;
      const face = x <= -4;
      set(x, y, z, face ? J(0xd6dce4, x, y, z, 4, 0.04) : J(0x4a4e56, x, y, z, 5, 0.08));
    }
    for (let z = 14; z < 17; z++) for (let y = -2; y <= 1; y++) set(6, y, z, J(0x6a707a, 6, y, z, 6, 0.06));
  } else if (kind === 'stone') {
    for (let z = 2; z < 9; z++) for (let x = -3; x <= 2; x++) for (let y = -3; y <= 2; y++) if (Math.hypot(x + 0.5, y + 0.5, z - 5.5) < 3.8) set(x, y, z, J(0x8d939a, x, y, z, 7, 0.1));
  }
  const g = meshFrom(M, cx, cy, 0, mat);
  heldCache[kind] = g;
  return cloneHeld(g);
}

export { clamp, mix };
