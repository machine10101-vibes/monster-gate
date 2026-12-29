import { buildBeetleMount } from '../entities/beetleMount.js';
import { battleBeetleSteps } from '../entities/battleBeetleForm.js';
import { buildRaptorMount } from '../entities/raptorMount.js';
import { battleRaptorSteps } from '../entities/battleRaptorForm.js';
import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from '../entities/beastKit.js';
import { CREST, CREST_KINDS, CREST_LOOKS, crestGeometry } from './horseCrests.js';
import { BIT, NOSE, CROUP, GIVE, RISE, SEAT, SPEC, STIRRUP, horseSteps } from './horseForm.js';
import { BENDS, blades, bristles, gaitWeights, shields, hoofFalls, horseStrideRate, moveHorse, rigHorse, whose } from './horseMoves.js';
import { bend } from '../entities/adrift.js';

export { gaitWeights, hoofFalls, horseStrideRate, whose };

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

/** War tack for the alpha: blackened steel edged in old gold over deep crimson cloth, black leather. */
const WAR = {
  leather: 0x2a1a13, leatherHi: 0x45291d, leatherLo: 0x180e0a, leatherDeep: 0x0e0806,
  stitch: 0x9a6c1c, brass: 0x8e6018, brassHi: 0xcf9632, brassLo: 0x4c3210,
  steel: 0x343e4e, steelHi: 0x8292aa, steelLo: 0x1f2530, steelDeep: 0x0d1016,
  cloth: 0x4c0a13, clothHi: 0x74141f, clothLo: 0x29050a, trim: 0x8c5e18, trim2: 0xc48c2c,
  roll: 0x3a2a2a, rollHi: 0x5a4444, rope: 0x9a6c1c, bag: 0x2e1c14, bagHi: 0x4a2e20,
  gem: 0x9c0a18,
};

/**
 * How each kind is sculpted: `alpha` is the bigger barded stallion's build, C the coat's palette, T the tack's.
 * `crest`: the kind carries a token logo on its chest (and the painters horseCrests.js describes).
 */
const LOOKS = {
  horse: { id: 'horse', alpha: false, C: BAY, T: TACK },
  // (He carries himself like what he is: neck arched, knees up, and never quite standing still.)
  alpha: { id: 'alpha', alpha: true, C: BLACK, T: WAR, manner: { proud: 1, spring: 0.5, high: { walk: 0.5, trot: 0.55, canter: 0.15 }, habits: { stand: 2, look: 2.4, rest: 1, shake: 1.2, stamp: 1.2, toss: 1.8, snort: 1.6, round: 0.8, paw: 2, graze: 0.5, whinny: 0.8, dance: 1.2, rear: 0.9 } } },
};
/** ... and how each of the token warhorses does. */
const MANNERS = {
  // Made to run: never at rest at the line, long and low once it is off.
  dash: { proud: 0.6, stretch: 1, spring: 0.25, high: { walk: 0.2, trot: 0.35 }, wing: blades, habits: { ready: 2.4, look: 2, stand: 1.4, dance: 1.4, paw: 1.4, toss: 1.4, snort: 1.4, shake: 1, stamp: 0.8, round: 0.7, rest: 0.6, whinny: 0.7, graze: 0.4 } },
  // Slow and grand, its hair never quite still.
  solana: { proud: 1, drift: 1, hair: 1.9, spring: 0.55, high: { walk: 0.35, trot: 0.55 }, habits: { shine: 3, look: 2, stand: 1.4, toss: 1.8, round: 1.2, dance: 0.8, paw: 0.8, rest: 0.8, shake: 1, snort: 0.8, whinny: 0.8, graze: 0.4 } },
  // Hot: it stamps, paws and lashes out.
  klever: { proud: 0.8, spring: 0.65, high: { walk: 0.45, trot: 0.7, canter: 0.2 }, wing: bristles, habits: { kick: 2.2, stamp: 2, paw: 2, look: 1.8, stand: 1.4, snort: 1.6, toss: 1.4, dance: 1.2, shake: 0.8, rear: 0.5, whinny: 0.7, rest: 0.5, graze: 0.3 } },
  // Schooled for a court: high, slow steps, a bow and a levade.
  cronos: { proud: 1.1, spring: 0.75, high: { walk: 0.65, trot: 0.9, canter: 0.25 }, wing: shields, habits: { bow: 2, levade: 1.8, dance: 2.2, stand: 2, look: 1.8, snort: 0.8, shake: 0.7, toss: 0.6, paw: 0.6, rest: 0.5, whinny: 0.5, graze: 0.3 } },
};
for (const id of CREST_KINDS) LOOKS[id] = { id, alpha: true, crest: true, manner: MANNERS[id] ?? LOOKS.alpha.manner, ...CREST_LOOKS[id] };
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
  for (const id in BENDS) {
    if (!k.geos[id]) continue;
    for (const g of [k.geos[id].solid, k.geos[id].glow]) if (g) bend(g, S, BENDS[id]);
    yield id;
  }
  // A token warhorse's logo: a finer face laid on the medallion's floor, in the body's own space.
  const crest = look.crest ? crestGeometry(look.id, S) : null;
  if (crest) {
    const pivot = SPEC[0].pivot;
    k.crest = { ...crest, at: [-pivot[0] * S, (CREST.y - pivot[1]) * S, (k.crestZ - pivot[2]) * S + crest.cell] };
    k.tris += crest.tris;
    k.crest.croup = { at: [0, (k.croupY - GIVE[1]) * S + crest.cell * CROUP.scale, (CROUP.z - GIVE[2]) * S], scale: CROUP.scale };
    k.tris += crest.tris;
  }
  return k;
}
/** The mounts that are wild beasts under a saddle: how each is carved, how it is built, and the leather of its reins. */
const WILD = {
  battleraptor: { steps: battleRaptorSteps, build: buildRaptorMount, leather: 0x32160d },
  battlebeetle: { steps: battleBeetleSteps, build: buildBeetleMount, leather: 0x431616 },
};
/** Which geometry a kind wears: its own, or its look's. */
const formOf = (kind) => (WILD[kind] ? kind : lookOf(kind).id);
/** The mounts being carved, by look: whoever needs one next goes on where the last left off. */
const work = {};
/** Carves one more piece of a kind; true when it is whole. */
function carveOn(kind) {
  const id = formOf(kind);
  const step = (work[id] ??= WILD[id] ? WILD[id].steps() : carve(lookOf(kind))).next();
  if (!step.done) return false;
  kinds[id] = step.value;
  delete work[id];
  return true;
}

/** The horse's geometry, built once per kind and shared by every horse of that kind. */
export function horseKind(kind) {
  const id = formOf(kind);
  while (!kinds[id]) carveOn(kind);
  return kinds[id];
}

/**
 * Builds a kind's geometry ahead of need without holding up a frame: a piece each time the browser is idle. The first
 * waits up to `wait` ms for that; the rest follow close behind, so a device that is never idle still gets its horse
 * a couple of seconds later. Calls `done` when it is ready.
 */
export function warmHorse(kind, done = () => {}, wait = 1500) {
  const idle = (fn, timeout) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 50));
  const go = () => {
    if (!horseReady(kind) && !carveOn(kind)) return void idle(go, 60);
    done();
  };
  idle(go, wait);
}

/** True once a kind's geometry has been built (so it can be shown without a hitch). */
export const horseReady = (kind) => !!kinds[formOf(kind)];

const REIN_SEGS = 5;
const reinGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * Builds a horse. Returns { root, parts, kind, scale, tris, seat, stirrups, reins } where root stands on y = 0 facing
 * +z with the saddle's seat over the origin. `seat` and `stirrups` are in root space before the root's scale.
 */
export function buildHorseModel(kind = 'horse', opts = {}) {
  const k = horseKind(kind);
  if (WILD[kind]) {
    const m = Object.assign(WILD[kind].build(opts.scale), { kind });
    m.root.name = kind;
    return Object.assign(m, makeReins(m.root, WILD[kind].leather, m.bit));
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
        (seat.scale ? g.croup : g.body).add(mesh);
      }
    }
  }
  // Reins: two leather straps from the bit rings to the rider's hands (or over the withers), re-laid every frame.
  const { reinMat, reins } = makeReins(root, look.T.leather, (s) => {
    const [, py, pz] = k.spec.find((p) => p.id === 'head').pivot;
    return new THREE.Vector3(s * BIT[0] * S, (BIT[1] - py) * S, (BIT[2] - pz) * S);
  });
  const bodyPivot = k.spec[0].pivot;
  const poll = k.spec.find((p) => p.id === 'head').pivot;
  g.body.position.y += RISE * S;
  for (const n of ['L', 'R']) g[`bladeF${n}`].userData.own = g[`bladeF${n}`].position.clone();
  return rigHorse({
    root,
    kind: look.id,
    scale,
    tris: k.tris,
    reins,
    reinMat,
    seat: new THREE.Vector3(0, (SEAT.y + RISE) * S, SEAT.z * S),
    seatLocal: new THREE.Vector3(0, (SEAT.y - bodyPivot[1]) * S, (SEAT.z - bodyPivot[2]) * S),
    stirrups: [-1, 1].map((s) => new THREE.Vector3(s * STIRRUP.x * S, (STIRRUP.y + RISE) * S, STIRRUP.z * S)),
    rest: g.body.position.clone(),
    // Where it breathes out, in the head's own space.
    nose: new THREE.Vector3(...NOSE.map((v, i) => (v - poll[i]) * S)),
  }, g, look.manner);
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

/**
 * Poses a mount at time t: speed is the pace in metres a second (the rider's own speed) and dt moves its stride on. For what
 * else can be told in `opts` see moveHorse (horseMoves.js). Returns the seat for the rider: { y, z, pitch, roll } in root space
 * before the root's scale.
 */
export function animateHorse(model, t, dt, speed, opts = {}) {
  if (model.hull) return model.animateMount(model, opts.clock ?? t, dt, speed, opts);
  return moveHorse(model, opts.clock ?? t, dt, speed, opts);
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
    if (hand) V2.copy(hand);
    else if (model.reinRest) model.reinRest[0].localToWorld(V2.set(rein.side * model.reinRest[1], model.reinRest[2], model.reinRest[3]));
    else model.parts.body.localToWorld(V2.set(rein.side * 0.05, (SEAT.y + 9 - 118) * S, (20 + 8) * S));
    const b = root.worldToLocal(V2);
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

