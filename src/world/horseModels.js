import { buildTuskBeetle, tuskBeetleKind } from '../entities/varkarnModel.js';
import { animate as animateBeetle } from '../entities/tuskbeetleAI.js';
import { buildSickleRaptor, raptorKind } from '../entities/sobekarModel.js';
import { animate as animateSickle } from '../entities/sickleRaptorAI.js';
import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from '../entities/beastKit.js';
import { CREST, CREST_KINDS, CREST_LOOKS, crestGeometry } from './horseCrests.js';
import { BIT, CROUP, SEAT, SPEC, STIRRUP, horseSteps } from './horseForm.js';

/**
 * Riding horses from the Gilantre stable: a bay saddle horse and the alpha, a bigger black stallion in barding.
 * The token warhorses (Dash, Solana, Klever, Cronos: horseCrests.js) are the alpha in a token's colours, with its
 * logo on a medallion at the centre of the chestplate.
 *
 * horseForm.js carves them in centimetres, joint by joint: body and saddle, neck, head, ears, three bones per leg and
 * a three-piece tail. This file holds their palettes, puts the pieces together, and moves them.
 *
 * Design space: +z forward, +y up, x > 0 is the horse's left, hooves on y = 0. The saddle's seat sits at z = 0, so a
 * hunter standing at the horse's origin is sitting in the saddle.
 */
export const HORSE_KINDS = ['horse', 'alpha', ...CREST_KINDS, 'battleraptor', 'battlebeetle'];

/** World units per design unit (1 cm). */
const S = 0.01;
/** The alpha is the same horse grown a size larger. */
const ALPHA_SCALE = 1.12;

/* ------------------------------------------------------------------ */
/* Palettes                                                           */
/* ------------------------------------------------------------------ */

/** Bay: red-brown body, black points (mane, tail, lower legs), a blaze and two white hind socks. */
const BAY = {
  coat: 0x7d4628, coatHi: 0xa8673d, coatLo: 0x4a2716, coatDeep: 0x2c160b,
  point: 0x1b1512, pointHi: 0x3d3029, pointLo: 0x0d0a08,
  white: 0xf3eee4, whiteLo: 0xd6cdbd, pink: 0xc69c92, pinkLo: 0x9a7870,
  muzzle: 0x3b2e28, muzzleHi: 0x5c4a41, nostril: 0x140d0a, lip: 0x271d19,
  hoof: 0x2e2723, hoofHi: 0x4b3f37, hoofPale: 0xc2a77f, hoofPaleLo: 0x9b8361, sole: 0x3b332c,
  eye: 0x140b06, iris: 0x4c2a13, irisHi: 0x8a5426, lid: 0x1b130f, glint: 0xfff8ec,
  earIn: 0x8c6c5c, chestnut: 0x2b2119, ergot: 0x2f2720, mane: 0x18130f, maneHi: 0x46372d,
};

/** The alpha: jet black with a blue sheen and a dusky muzzle. */
const BLACK = {
  coat: 0x23222a, coatHi: 0x454856, coatLo: 0x111015, coatDeep: 0x09090b,
  point: 0x121116, pointHi: 0x34343e, pointLo: 0x070709,
  white: 0xe8e4dc, whiteLo: 0xc9c2b6, pink: 0x5c4c4c, pinkLo: 0x3e3234,
  muzzle: 0x1d1a1d, muzzleHi: 0x34303a, nostril: 0x060506, lip: 0x121012,
  hoof: 0x1d1b1c, hoofHi: 0x38353a, hoofPale: 0x3b3739, hoofPaleLo: 0x2a2729, sole: 0x2a2626,
  eye: 0x0a0605, iris: 0x5a2410, irisHi: 0x9a4a1c, lid: 0x0b0a0c, glint: 0xfff4e0,
  earIn: 0x3a3842, chestnut: 0x1a181b, ergot: 0x1c1a1c, mane: 0x0e0d10, maneHi: 0x3a3b46,
};

/** Riding tack: oiled saddle leather, brass and a green wool blanket. */
const TACK = {
  leather: 0x6c3c22, leatherHi: 0x8f5733, leatherLo: 0x472516, leatherDeep: 0x2e170c,
  stitch: 0xdcb67e, brass: 0xc9a045, brassHi: 0xf2d47c, brassLo: 0x8a6a28,
  steel: 0xa9adb5, steelHi: 0xdadde3, steelLo: 0x676b73,
  cloth: 0x2c5a40, clothHi: 0x3e7656, clothLo: 0x1c3e2b, trim: 0xe8d8aa, trim2: 0x9d3027,
  roll: 0x8b6a48, rollHi: 0xab8962, rope: 0xcbb07c, bag: 0x5e3520, bagHi: 0x7d4a2d,
};

/** War tack for the alpha: blued steel plate edged in gold over crimson cloth, black leather. */
const WAR = {
  leather: 0x2a1a13, leatherHi: 0x45291d, leatherLo: 0x180e0a, leatherDeep: 0x0e0806,
  stitch: 0xcfa13a, brass: 0xd1a43c, brassHi: 0xf4d67e, brassLo: 0x8e6624,
  steel: 0x8c919b, steelHi: 0xcbd0d8, steelLo: 0x545860, steelDeep: 0x33353b,
  cloth: 0x7d1622, clothHi: 0xa22a35, clothLo: 0x4d0b14, trim: 0xd9b04a, trim2: 0xf0d27a,
  roll: 0x3a2a2a, rollHi: 0x5a4444, rope: 0xcfa13a, bag: 0x2e1c14, bagHi: 0x4a2e20,
};

/**
 * How each kind is sculpted: `alpha` is the bigger barded stallion's build, C the coat's palette, T the tack's.
 * `crest`: the kind carries a token logo on its chest (and the painters horseCrests.js describes).
 */
const LOOKS = {
  horse: { id: 'horse', alpha: false, C: BAY, T: TACK },
  alpha: { id: 'alpha', alpha: true, C: BLACK, T: WAR },
};
for (const id of CREST_KINDS) LOOKS[id] = { id, alpha: true, crest: true, ...CREST_LOOKS[id] };
/** The look of a kind; anything unknown is the riding horse. */
const lookOf = (kind) => (Object.prototype.hasOwnProperty.call(LOOKS, kind) ? LOOKS[kind] : LOOKS.horse);

/* ------------------------------------------------------------------ */
/* Rig                                                                */
/* ------------------------------------------------------------------ */

const kinds = {};
let sharedMat = null;
let crestGlowMat = null;
/** Turns the logo's face (+z) up, its top (+y) forward and its right to the horse's right as seen from behind. */
const CROUP_TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));

/** A horse's geometry, carved a piece at every `next()`. */
function* carve(look) {
  const k = yield* horseSteps(look, S);
  // A token warhorse's logo: a finer face laid on the medallion's floor, in the body's own space.
  const crest = look.crest ? crestGeometry(look.id, S) : null;
  if (crest) {
    const pivot = SPEC[0].pivot;
    k.crest = { ...crest, at: [-pivot[0] * S, (CREST.y - pivot[1]) * S, (k.crestZ - pivot[2]) * S + crest.cell] };
    k.tris += crest.tris;
    k.crest.croup = { at: [-pivot[0] * S, (k.croupY - pivot[1]) * S + crest.cell * CROUP.scale, (CROUP.z - pivot[2]) * S], scale: CROUP.scale };
    k.tris += crest.tris;
  }
  return k;
}
/** The horses being carved, by look: whoever needs one next goes on where the last left off. */
const work = {};
/** Carves one more piece of a look; true when the horse is whole. */
function carveOn(look) {
  const step = (work[look.id] ??= carve(look)).next();
  if (!step.done) return false;
  kinds[look.id] = step.value;
  delete work[look.id];
  return true;
}

/** The horse's geometry, built once per kind and shared by every horse of that kind. */
export function horseKind(kind) {
  if (kind === 'battlebeetle') return kinds.battlebeetle ??= tuskBeetleKind(true);
  if (kind === 'battleraptor') return kinds.battleraptor ??= raptorKind(true);
  const look = lookOf(kind);
  while (!kinds[look.id]) carveOn(look);
  return kinds[look.id];
}

/**
 * Builds a kind's geometry ahead of need without holding up a frame: a piece each time the browser is idle. The first
 * waits up to `wait` ms for that; the rest follow close behind, so a device that is never idle still gets its horse
 * a couple of seconds later. Calls `done` when it is ready.
 */
export function warmHorse(kind, done = () => {}, wait = 1500) {
  const idle = (fn, timeout) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 50));
  const go = () => {
    if (!horseReady(kind)) {
      if (kind === 'battlebeetle' || kind === 'battleraptor') horseKind(kind);
      else if (!carveOn(lookOf(kind))) return void idle(go, 100);
    }
    done();
  };
  idle(go, wait);
}

/** True once a kind's geometry has been built (so it can be shown without a hitch). */
export const horseReady = (kind) => !!kinds[HORSE_KINDS.includes(kind) ? kind : lookOf(kind).id];

const REIN_SEGS = 5;
const reinGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * Builds a horse. Returns { root, parts, kind, scale, tris, seat, stirrups, reins } where root stands on y = 0 facing
 * +z with the saddle's seat over the origin. `seat` and `stirrups` are in root space before the root's scale.
 */
export function buildHorseModel(kind = 'horse', opts = {}) {
  const k = horseKind(kind);
  if (kind === 'battleraptor' || kind === 'battlebeetle') {
    const beetle = kind === 'battlebeetle';
    const m = beetle ? buildTuskBeetle(true) : buildSickleRaptor(true);
    m.animateMount = beetle ? animateBeetle : animateSickle;
    m.kind = kind;
    m.root.name = kind;
    m.scale = (beetle ? 1 : 1.19) * (opts.scale || 1);
    m.root.scale.setScalar(m.scale);
    m.seat = beetle ? new THREE.Vector3(0, 1.3, 0) : new THREE.Vector3(0, 1.31, 0.12);
    m.seatLocal = m.seat.clone().sub(m.parts.body.position);
    m.stirrups = [-1, 1].map(s => beetle ? new THREE.Vector3(s * 0.60, 0.65, 0.2) : new THREE.Vector3(s * 0.24, 0.78, 0.24));
    m.phase = 0;
    m.motion = { model: { parts: m.parts }, state: 'idle' };
    return Object.assign(m, makeReins(m.root, 0x502622, s => beetle ? new THREE.Vector3(s * 0.31, -0.1, 0.36) : new THREE.Vector3(s * 0.135, -0.03, 0.09)));
  }
  if (!sharedMat) sharedMat = toonMaterial({ vertexColors: true });
  const { root, groups: g } = instantiate(k, opts.material || sharedMat);
  const look = lookOf(kind);
  const scale = (look.alpha ? ALPHA_SCALE : 1) * (opts.scale || 1);
  root.name = `horse-${look.id}`;
  root.scale.setScalar(scale);
  if (k.crest) {
    if (!crestGlowMat) crestGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const kk of ['solid', 'glow']) {
      if (!k.crest[kk]) continue;
      for (const seat of [k.crest, k.crest.croup]) {
        if (!seat) continue;
        const mesh = new THREE.Mesh(k.crest[kk], kk === 'solid' ? opts.material || sharedMat : crestGlowMat);
        mesh.name = `${seat === k.crest ? 'crest' : 'croup'}-${kk}`;
        mesh.position.set(seat.at[0], seat.at[1], seat.at[2]);
        // The croup's logo lies face up, its top toward the head: upright to a rider (or a camera) behind.
        if (seat.scale) {
          mesh.quaternion.copy(CROUP_TURN);
          mesh.scale.setScalar(seat.scale);
        }
        mesh.userData.sharedGeo = true;
        mesh.castShadow = false;
        g.body.add(mesh);
      }
    }
  }
  const legs = [
    { up: g.legFL, low: g.lowFL, foot: g.footFL, front: true, side: 1 },
    { up: g.legFR, low: g.lowFR, foot: g.footFR, front: true, side: -1 },
    { up: g.legBL, low: g.lowBL, foot: g.footBL, front: false, side: 1 },
    { up: g.legBR, low: g.lowBR, foot: g.footBR, front: false, side: -1 },
  ];
  const parts = { body: g.body, neck: g.neck, head: g.head, earL: g.earL, earR: g.earR, tail: g.tail, tail2: g.tail2, tail3: g.tail3, legs };
  // Reins: two leather straps from the bit rings to the rider's hands (or over the withers), re-laid every frame.
  const { reinMat, reins } = makeReins(root, look.T.leather, (s) => {
    const [, py, pz] = k.spec.find((p) => p.id === 'head').pivot;
    return new THREE.Vector3(s * BIT[0] * S, (BIT[1] - py) * S, (BIT[2] - pz) * S);
  });
  const bodyPivot = k.spec[0].pivot;
  return {
    root,
    parts,
    kind: look.id,
    scale,
    tris: k.tris,
    reins,
    reinMat,
    seat: new THREE.Vector3(0, SEAT.y * S, SEAT.z * S),
    seatLocal: new THREE.Vector3(0, (SEAT.y - bodyPivot[1]) * S, (SEAT.z - bodyPivot[2]) * S),
    stirrups: [-1, 1].map((s) => new THREE.Vector3(s * STIRRUP.x * S, STIRRUP.y * S, STIRRUP.z * S)),
    rest: { bodyY: g.body.position.y, bodyZ: g.body.position.z },
    phase: 0,
    gait: { walk: 0, trot: 0, canter: 0, gallop: 0 },
  };
}

function makeReins(root, color, bit) {
  const reinMat = new THREE.MeshLambertMaterial({ color });
  const reins = [-1, 1].map((s) => {
    const segs = [];
    for (let i = 0; i < REIN_SEGS; i++) {
      const m = new THREE.Mesh(reinGeo, reinMat);
      m.castShadow = false;
      m.userData.sharedGeo = true;
      root.add(m);
      segs.push(m);
    }
    return { side: s, segs, bit: bit(s) };
  });
  return { reinMat, reins };
}

/** Frees what a horse owns outright (its rein material); geometry is shared and stays. */
export function disposeHorseModel(model) {
  model?.root?.parent?.remove(model.root);
  model?.reinMat?.dispose?.();
  model?.mat?.dispose?.();
}

/* ------------------------------------------------------------------ */
/* Gaits                                                              */
/* ------------------------------------------------------------------ */

/**
 * Footfall offsets in a stride (front left, front right, hind left, hind right), the share of the stride each hoof
 * is on the ground, how far the legs reach and how high they fold.
 */
const GAITS = {
  walk: { off: [0.25, 0.75, 0, 0.5], duty: 0.64, reach: 0.27, foldF: 0.85, foldB: 0.55, bob: 0.012, pitch: 0.012, nod: 0.07 },
  trot: { off: [0, 0.5, 0.5, 0], duty: 0.44, reach: 0.36, foldF: 1.25, foldB: 0.8, bob: 0.03, pitch: 0.01, nod: 0.025 },
  canter: { off: [0.62, 0.3, 0.3, 0], duty: 0.38, reach: 0.48, foldF: 1.45, foldB: 0.9, bob: 0.045, pitch: 0.07, nod: 0.1 },
  gallop: { off: [0.62, 0.5, 0.12, 0], duty: 0.29, reach: 0.6, foldF: 1.65, foldB: 1.0, bob: 0.05, pitch: 0.085, nod: 0.12 },
};

/** Strides a second at a pace (m/s): stride length grows with speed, so the beat quickens slowly. */
export function horseStrideRate(speed) {
  const v = Math.max(0, speed);
  if (v < 0.05) return 0;
  return 0.55 + Math.min(v, 2) * 0.22 + Math.max(0, Math.min(v, 6) - 2) * 0.13 + Math.max(0, v - 6) * 0.075;
}

/** The blend of gaits at a pace, each weight 0..1 summing to 1 (all 0 at a standstill). */
export function gaitWeights(speed) {
  const v = Math.max(0, speed);
  const w = { walk: 0, trot: 0, canter: 0, gallop: 0 };
  if (v < 0.15) return w;
  const band = (a, b) => clamp((v - a) / (b - a), 0, 1);
  const t1 = band(2.2, 3.2);
  const t2 = band(5, 6.2);
  const t3 = band(10, 12);
  w.walk = 1 - t1;
  w.trot = t1 * (1 - t2);
  w.canter = t2 * (1 - t3);
  w.gallop = t3;
  return w;
}

/**
 * How many hooves came down as the stride ran on from phase `from` to phase `to` (a frame apart), in the gait the
 * horse is mostly in: the beat for hoof sounds and the dust a running horse throws.
 */
export function hoofFalls(model, from, to) {
  if (model.animateMount) return Number(to < from || (from < 0.5 && to >= 0.5));
  const gw = model.gait;
  let gait = null;
  let most = 0.25;
  for (const name of Object.keys(GAITS)) {
    if (gw[name] > most) {
      most = gw[name];
      gait = name;
    }
  }
  if (!gait) return 0;
  const span = (((to - from) % 1) + 1) % 1;
  if (span <= 0 || span > 0.5) return 0;
  let n = 0;
  for (const off of GAITS[gait].off) {
    // A hoof lands as its stance begins: where the stride's phase plus the hoof's offset comes round to 0.
    const into = (((1 - off - from) % 1) + 1) % 1;
    if (into > 0 && into <= span) n++;
  }
  return n;
}

const ease = (t) => t * t * (3 - 2 * t);

/** One leg's angles at phase u of its own cycle for a gait: { up, low, foot } (radians, +x turns the hoof back). */
function legPose(u, g, front) {
  const D = g.duty;
  if (u < D) {
    // Stance: the hoof is planted and the body passes over it.
    const s = u / D;
    const up = -g.reach * (1 - 2 * s);
    const sink = Math.sin(s * Math.PI) * (front ? 0.18 : 0.22);
    return { up, low: front ? 0 : sink * 0.4, foot: -sink, planted: 1 };
  }
  // Swing: folded up and carried forward.
  const s = (u - D) / (1 - D);
  const up = g.reach * (1 - 2 * ease(s));
  const fold = Math.pow(Math.sin(s * Math.PI), 0.85);
  return front ? { up, low: fold * g.foldF, foot: fold * g.foldF * 0.55, planted: 0 } : { up, low: -fold * g.foldB, foot: fold * g.foldB * 1.05, planted: 0 };
}

/**
 * Poses a horse at time t. speed is the pace in metres a second (the rider's own speed); dt moves its stride on.
 * opts: { turn (rad/s), graze 0..1 (head to the ground), still (no idle fidgets) }.
 * Returns the seat for the rider: { y, z, pitch, roll } in root space before the root's scale.
 */
export function animateHorse(model, t, dt, speed, opts = {}) {
  if (model.animateMount) {
    const body = model.parts.body;
    const { rootY } = model.animateMount(model.motion, dt, { t, spd: speed, mounted: true });
    body.position.y = model.seat.y - model.seatLocal.y + rootY;
    model.phase = (model.motion.step / (2 * Math.PI)) % 1;
    const seat = (model.seatOut ??= new THREE.Vector3());
    seat.copy(model.seatLocal).applyQuaternion(body.quaternion).add(body.position);
    seat.pitch = body.rotation.x;
    seat.roll = body.rotation.z;
    return seat;
  }
  const p = model.parts;
  const rest = model.rest;
  const v = Math.max(0, speed);
  const w = gaitWeights(v);
  // Blend weights eased over time so a change of gait is a transition, not a cut.
  const gw = model.gait;
  const kk = Math.min(1, dt * 6);
  let sum = 0;
  for (const name of Object.keys(gw)) {
    gw[name] += (w[name] - gw[name]) * kk;
    sum += gw[name];
  }
  const move = clamp(sum, 0, 1);
  const still = 1 - move;
  model.phase = (model.phase + horseStrideRate(v) * dt) % 1;
  const ph = model.phase;

  // Legs: each gait's pose, blended by weight; at rest the legs stand square with an idle shift of weight.
  const shift = Math.sin(t * 0.31 + model.scale * 3) * 0.035 * still;
  const stamp = opts.still ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.23 + 1.3)), 40) * still;
  for (let i = 0; i < 4; i++) {
    const leg = p.legs[i];
    let up = 0;
    let low = 0;
    let foot = 0;
    for (const name of Object.keys(GAITS)) {
      const wt = gw[name];
      if (wt < 0.001) continue;
      const g = GAITS[name];
      const lp = legPose((ph + g.off[i]) % 1, g, leg.front);
      up += lp.up * wt;
      low += lp.low * wt;
      foot += lp.foot * wt;
    }
    if (still > 0.001) {
      // Standing: weight rocks from side to side; now and then a forefoot is lifted and set down (a stamp).
      const rock = leg.front ? shift * leg.side : -shift * leg.side * 0.6;
      up += rock * still;
      if (leg.front && leg.side > 0) {
        up += -stamp * 0.25;
        low += stamp * 1.1;
        foot += stamp * 0.6;
      }
      // A resting hind leg: cocked at the hock, the toe tipped.
      if (!leg.front && leg.side < 0) {
        const cock = clamp(Math.sin(t * 0.07 + 2) * 2, 0, 1) * still * (opts.still ? 0 : 1);
        low += -cock * 0.35;
        foot += cock * 0.55;
        up += cock * 0.06;
      }
    }
    leg.up.rotation.x = up;
    leg.low.rotation.x = low;
    // Keep a planted hoof flat on the ground whatever the leg above it is doing.
    leg.foot.rotation.x = foot - (up + low) * (1 - Math.min(1, Math.abs(low) * 1.2));
  }

  // Body: the beat of the gait lifts and rocks it; at rest it breathes.
  let bob = 0;
  let pitch = 0;
  let nod = 0;
  for (const name of Object.keys(GAITS)) {
    const wt = gw[name];
    if (wt < 0.001) continue;
    const g = GAITS[name];
    const twoBeat = name === 'walk' || name === 'trot';
    const wave = twoBeat ? Math.abs(Math.sin(ph * Math.PI * 2)) : 0.5 + 0.5 * Math.sin(ph * Math.PI * 2 - 0.6);
    bob += (wave - 0.5) * g.bob * wt;
    pitch += Math.sin(ph * Math.PI * 2 + (twoBeat ? 0 : 0.4)) * g.pitch * wt;
    nod += Math.sin(ph * Math.PI * 2 * (twoBeat ? 2 : 1) + 1.2) * g.nod * wt;
  }
  const breath = Math.sin(t * 1.6 + model.scale) * still;
  p.body.position.y = rest.bodyY + bob + breath * 0.004;
  p.body.position.z = rest.bodyZ;
  p.body.rotation.x = pitch;
  const lean = clamp((opts.turn || 0) * -0.035 * clamp(v / 6, 0, 1), -0.12, 0.12);
  p.body.rotation.z = lean + shift * 0.4;
  p.body.scale.set(1 + breath * 0.008, 1, 1);

  // Neck and head: carried higher at a walk, stretched forward at a gallop; at rest it looks about or grazes.
  const graze = clamp(opts.graze || 0, 0, 1);
  const look = opts.still ? 0 : (Math.sin(t * 0.21 + 1) * 0.6 + Math.sin(t * 0.53) * 0.4) * still;
  const reach = gw.gallop * 0.22 + gw.canter * 0.1 - gw.walk * 0.02;
  p.neck.rotation.x = reach + nod * 0.6 - pitch * 0.5 + graze * 1.05 + breath * 0.01;
  p.neck.rotation.y = look * 0.22 * (1 - graze) + (opts.turn || 0) * 0.05 * move;
  p.head.rotation.x = -reach * 0.6 + nod * 0.4 + graze * 0.35 + Math.sin(t * 0.4) * 0.03 * still;
  p.head.rotation.y = look * 0.25 * (1 - graze);
  p.head.rotation.z = look * 0.05;
  // Ears: pricked forward on the move, flicking about at rest.
  const flick = (o) => Math.pow(Math.max(0, Math.sin(t * 0.9 + o)), 30);
  p.earL.rotation.x = -0.1 * move + flick(0.4) * 0.5 - (opts.flat || 0) * 0.8;
  p.earR.rotation.x = -0.1 * move + flick(2.3) * 0.5 - (opts.flat || 0) * 0.8;
  p.earL.rotation.z = -flick(0.4) * 0.4 + still * 0.1 * Math.sin(t * 0.3);
  p.earR.rotation.z = flick(2.3) * 0.4 - still * 0.1 * Math.sin(t * 0.37);

  // Tail: lifted and streaming at speed, swishing at flies when standing.
  const swish = Math.sin(t * 2.4) * Math.pow(Math.max(0, Math.sin(t * 0.27)), 6) * still;
  const lift = gw.gallop * 0.55 + gw.canter * 0.35 + gw.trot * 0.2 + gw.walk * 0.05;
  p.tail.rotation.x = lift + Math.sin(ph * Math.PI * 4) * 0.04 * move;
  p.tail.rotation.y = swish * 0.5 + Math.sin(t * 1.3) * 0.03 * move;
  p.tail2.rotation.x = lift * 0.55 + Math.sin(ph * Math.PI * 4 - 0.8) * 0.08 * move;
  p.tail2.rotation.y = swish * 0.45;
  p.tail3.rotation.x = lift * 0.5 + Math.sin(ph * Math.PI * 4 - 1.6) * 0.1 * move;
  p.tail3.rotation.y = swish * 0.35 + Math.sin(t * 1.9) * 0.05 * move;

  // The seat, where the body's motion has put it.
  const sl = model.seatLocal;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sy = sl.y * cp - sl.z * sp;
  const sz = sl.y * sp + sl.z * cp;
  const out = model.seatOut || (model.seatOut = { y: 0, z: 0, pitch: 0, roll: 0 });
  out.y = p.body.position.y + sy;
  out.z = p.body.position.z + sz;
  out.pitch = pitch;
  out.roll = p.body.rotation.z;
  return out;
}

const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const V4 = new THREE.Vector3();
const V5 = new THREE.Vector3();
const ZAXIS = new THREE.Vector3(0, 0, 1);

/**
 * Lays the reins from the bit rings to the rider's hands (world positions, [left, right]: the horse's left is +x);
 * a rein with no hand on it drapes over the withers to the pommel. Call after the horse and the rider are posed.
 */
export function layReins(model, hands = null) {
  const root = model.root;
  root.updateMatrixWorld(true);
  for (const rein of model.reins) {
    const a = model.parts.head.localToWorld(V1.copy(rein.bit));
    root.worldToLocal(a);
    // A rein with no hand on it drapes over the withers to the pommel.
    const hand = hands?.[rein.side > 0 ? 0 : 1];
    const b = root.worldToLocal(hand ? V2.copy(hand) : model.parts.body.localToWorld(model.kind === 'battlebeetle' ? V2.set(rein.side * 0.14, 0.81, 0.30) : model.kind === 'battleraptor' ? V2.set(rein.side * 0.08, 0.35, 0.30) : V2.set(rein.side * 0.05, (SEAT.y + 9 - 118) * S, (20 + 8) * S)));
    const span = a.distanceTo(b);
    const sag = Math.max(0.02, 0.62 - span) * 0.35 + 0.03;
    const prev = V5.copy(a);
    for (let i = 1; i <= REIN_SEGS; i++) {
      const u = i / REIN_SEGS;
      const q = V3.copy(a).lerp(b, u);
      q.y -= Math.sin(u * Math.PI) * sag;
      const seg = rein.segs[i - 1];
      const len = prev.distanceTo(q);
      seg.position.copy(prev).lerp(q, 0.5);
      seg.scale.set(0.014 / model.scale, 0.006 / model.scale, len + 0.004);
      // Aimed in the root's own space from this frame's points (lookAt would read last frame's matrices).
      if (len > 1e-6) seg.quaternion.setFromUnitVectors(ZAXIS, V4.copy(q).sub(prev).divideScalar(len));
      prev.copy(q);
    }
  }
}

