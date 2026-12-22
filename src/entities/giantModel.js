import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { hash3, shade, smoothstep } from '../engine/voxel.js';
import { buildPirateRig } from './pirates.js';
import { GLOW, carve, cell, ell, se } from './piratePaint.js';

/**
 * The giants of the Titan's Fold and the cinderkin of the Emberdeep. They stand on the swordsman's skeleton
 * (src/entities/pirates.js), so they walk, wind up and strike as fighting men do, but nothing of the swordsman is
 * left on it: every piece is carved here, as a body of its own.
 *
 * One-Eyed Brute          a cyclops in a kilt of stitched hide with a club that was a tree.
 * One-Eyed Hurler         leaner, a headband over its brow and a boulder always in its left hand.
 * Brakk, the Herdmaster   a ram's skull for a helm, a mantle of fleeces and an iron-hooked crook cut from an ash.
 * Mogra, the Stone-Seer   grey as rock, her eye ringed in white clay, a staff of standing stone and a seeing-stone.
 * Urgoth, the Cyclops King  twice his giants' size: a crown beaten out of shields, tusks banded in copper, one
 *                         burning eye and a whole oak for a club.
 *
 * Cinder Thrall           black crust over molten rock, fire in every seam, a fist grown into an obsidian blade.
 * Ember Caster            thinner, its head an open flame, a ball of fire in its left hand.
 * Skorr, the Furnace Warden  slag banded in iron, a grate for a face, fire on its shoulders and a basalt maul.
 * Ashara, the Flamecaller  robed in hanging ash under a crown of flame, a brand of black glass and a white sun.
 * Kharzul, the Magma Lord  a colossus of living fire bound in bands of black rock: a basalt mask, horns of flame,
 *                         burning shoulders, a skirt of stone plates and a maul of spiked obsidian.
 */
const rigOf = (tag, extras) => () => {
  const model = buildPirateRig(false, { tag: 'gx', extras: (parts, piece) => extras(parts, (key, make) => piece(`${tag}-${key}`, make)) });
  // What burns on them (an eye, a seam of fire) is drawn in its own colour: the screen's tone curve would bleach it.
  model.root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
  });
  return model;
};

export const buildCyclopsBrute = rigOf('cb', bruteExtras);
export const buildCyclopsHurler = rigOf('ch', hurlerExtras);
export const buildHerdmaster = rigOf('hm', herdmasterExtras);
export const buildStoneSeer = rigOf('ss', seerExtras);
export const buildCyclopsKing = rigOf('ck', kingExtras);
export const buildCinderThrall = rigOf('ct', thrallExtras);
export const buildEmberCaster = rigOf('ec', casterExtras);
export const buildFurnaceWarden = rigOf('fw', wardenExtras);
export const buildFlamecaller = rigOf('fc', flamecallerExtras);
export const buildMagmaLord = rigOf('ml', lordExtras);

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const BONE = [0xc9bf9f, 0xd9cfb4, 0xe6dcc2, 0xf1e8d2];
const COPPER = [0x8a4a22, 0xa85c2a, 0xc47234, 0xdc8c44];
const WOOD = [0x3e2c1c, 0x4a3522, 0x574028, 0x664c30];
const BARK = [0x2e2118, 0x38281c, 0x443222];
const PELT = [0x33261c, 0x403024, 0x4e3c2c, 0x5e4a36];
const IRON = [0x3a3c42, 0x464850, 0x54565e, 0x64666e];
const ROCK = [0x5e5248, 0x6e6156, 0x7c6e62, 0x8c7e70];
const HIDE = [0x4a3420, 0x5a4028, 0x6a4c30, 0x7a5a3a];
const FLEECE = [0xb8a888, 0xcfc0a0, 0xe2d6b8, 0xf0e8d0];
const CLAY = 0xf2ecdc;
const EYE = 0xffc83a;
const EYE_HI = 0xfff2b0;

const CRUST = [0x161214, 0x1e181a, 0x2a2224, 0x38302f];
const CRUST_HI = 0x54474a;
const ASH = [0x4a4446, 0x5a5456, 0x6a6266, 0x7c7478];
const FIRE = 0xff6a12;
const FIRE_HI = 0xffd66a;
const FIRE_DEEP = 0xc42a06;
const WHITE = 0xfff4c8;
const OBS = [0x0e0a12, 0x16101c, 0x201828, 0x2e2438];
const OBS_HI = 0x5a4c78;

const SKIN = {
  brute: [0xa8784e, 0xb98a5e, 0xc79868, 0xd6a878],
  hurler: [0x9c7c5c, 0xac8c6a, 0xba9a78, 0xc8a886],
  herd: [0x9a6644, 0xaa744e, 0xb8825a, 0xc69066],
  seer: [0x86827c, 0x96928c, 0xa4a09a, 0xb2aea8],
  king: [0x8e6a4a, 0x9e7854, 0xae8660, 0xbe946c],
};

const tone = (arr, x, y, z, s) => arr[Math.min(arr.length - 1, Math.floor(hash3(x >> 1, y >> 1, z >> 1, s) * arr.length))];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** True inside a horn from (px, py, pz) along the unit vector n, `L` long and `r` thick at its root. */
function inHorn(x, y, z, px, py, pz, nx, ny, nz, L, r) {
  const rx = x - px;
  const ry = y - py;
  const rz = z - pz;
  const along = rx * nx + ry * ny + rz * nz;
  if (along < 0 || along > L) return false;
  return Math.hypot(rx - nx * along, ry - ny * along, rz - nz * along) <= r * (1 - along / L) + 0.3;
}

function hang(parent, piece, key, make, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x * S, y * S, z * S);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/**
 * A build: how broad and deep the trunk is, how thick the limbs, and where the shoulders and hips sit.
 * Lengths are the skeleton's own (the elbow 13 below the shoulder, the hand 13.5 below that; the knee 21 below
 * the hip, the sole 22 below that), so every pose made for the swordsman still fits.
 */
const BUILD = {
  giant: { W: 13, D: 8.4, belly: 1, arm: 5, leg: 6, shoulderX: 18, legX: 7, neck: 5 },
  lean: { W: 11.5, D: 7.2, belly: 0.4, arm: 4.3, leg: 5.2, shoulderX: 16, legX: 6.2, neck: 4.4 },
  king: { W: 14, D: 9.2, belly: 1.2, arm: 5.6, leg: 6.6, shoulderX: 19.5, legX: 7.6, neck: 5.6 },
  cinder: { W: 11, D: 6.8, belly: 0, arm: 4.2, leg: 4.8, shoulderX: 15.5, legX: 5.8, neck: 4 },
  thin: { W: 9.4, D: 5.8, belly: 0, arm: 3.4, leg: 4, shoulderX: 13.5, legX: 5, neck: 3.4 },
  slag: { W: 13.5, D: 8.6, belly: 0.3, arm: 5.4, leg: 6.2, shoulderX: 19, legX: 7.2, neck: 5 },
  lord: { W: 14, D: 8.8, belly: 0, arm: 5.6, leg: 6.2, shoulderX: 20, legX: 7.4, neck: 5.2 },
};

/**
 * The six shapes of a body. Each painter asks `skin(part, dx, dy, dz, x, y, z, surf)` for the colour of a voxel
 * inside the shape: `part` names the piece, (dx, dy, dz) are units from its pivot (for the trunk, `dy` is height
 * above the hips), and `surf` is true within a voxel or so of the outside.
 */
function bodyPainters(B, skin) {
  const { W, D } = B;
  const trunk = (dx, yo, dz, g = 0) => {
    const ax = Math.abs(dx);
    if (yo >= 26 && yo < 31.5) return se(dx, dz, B.neck + g, B.neck * 0.92 + g, 2.6);
    if (yo < -3 || yo >= 29) return false;
    if (yo > 28.5 - Math.max(0, ax - W * 0.42) * 0.36 + g) return false;
    const hw = W * (0.76 + 0.24 * smoothstep(3, 20, yo)) + g;
    const hd = D * (0.84 + 0.16 * smoothstep(6, 18, yo)) + g;
    if (se(dx, dz, yo < 2 ? hw * 0.9 : hw, yo < 2 ? hd * 0.92 : hd, 2.6)) return true;
    return B.belly > 0 && ell(dx, yo - 9, dz - D * 0.3, W * 0.8 + g, 8 * B.belly + g, D * (0.8 + 0.3 * B.belly) + g);
  };
  const torso = () => carve([-(W + 3), W + 3, -6, 33, -(D + 3), D + 6], (dx, uy, dz, x, y, z) => {
    const yo = uy + 2;
    if (!trunk(dx, yo, dz)) return 0;
    return skin('torso', dx, yo, dz, x, y, z, !trunk(dx, yo, dz, -1));
  });
  const limb = (part, top, len, r0, r1, bulge, end) => () => carve([-(r0 + 3.5), r0 + 3.5, -(len + 6), top + 2, -(r0 + 3.5), r0 + 8], (dx, uy, dz, x, y, z) => {
    const shape = (g) => {
      // The joint at the top, the shaft, and what is at the end of it (a fist or a foot).
      if (ell(dx, uy, dz, r0 * 1.06 + g, top + g, r0 * 1.06 + g)) return true;
      if (uy <= 0 && uy > -len) {
        const t = -uy / len;
        const r = r0 + (r1 - r0) * t + bulge * Math.sin(Math.PI * Math.min(1, t * 1.15)) + g;
        if (r > 0 && se(dx, dz, r, r, 2.4)) return true;
      }
      return end(dx, uy, dz, g);
    };
    if (!shape(0)) return 0;
    return skin(part, dx, uy, dz, x, y, z, !shape(-1));
  });
  const a = B.arm;
  const l = B.leg;
  const none = () => false;
  const fist = (dx, uy, dz, g) => ell(dx, uy + 13.5, dz, a * 0.98 + g, a * 0.98 + g, a * 1.04 + g);
  const foot = (dx, uy, dz, g) => uy <= -17 && uy > -22 && se(dx, dz - l * 0.42, l * 0.86 + g, l * 1.42 + g, 2.8) && uy < -17 + (2.6 - Math.max(0, dz - l * 0.3) * 0.28) * 1.9;
  return {
    torso,
    upperArm: limb('upperArm', a * 1.15, 13.6, a, a * 0.9, a * 0.06, none),
    foreArm: limb('foreArm', a * 0.92, 11.5, a * 0.86, a * 0.8, a * 0.2, fist),
    thigh: limb('thigh', l * 1.02, 21.6, l * 1.04, l * 0.86, l * 0.04, none),
    shin: limb('shin', l * 0.86, 19.5, l * 0.84, l * 0.72, l * 0.12, foot),
  };
}

/**
 * Takes the swordsman off the skeleton and puts this body on it. Nothing of a joint is scaled, so nothing shears
 * as a limb turns; the shoulders and hips move out to where the broader trunk has them.
 */
function rebody(parts, piece, B, skin, head) {
  const strip = (group, ...keep) => {
    for (const ch of [...group.children]) if (!keep.includes(ch)) group.remove(ch);
  };
  strip(parts.body, parts.head, parts.armL, parts.armR);
  strip(parts.head, parts.hat, parts.knot);
  for (const g of [parts.hat, parts.knot, parts.clothL, parts.clothR, parts.sword, parts.kneeL, parts.kneeR]) g.clear();
  strip(parts.armL, parts.elbowL);
  strip(parts.armR, parts.elbowR);
  strip(parts.elbowL, parts.handL);
  strip(parts.elbowR, parts.handR);
  strip(parts.legL, parts.kneeL);
  strip(parts.legR, parts.kneeR);
  const P = bodyPainters(B, skin);
  parts.body.add(piece('torso', P.torso));
  parts.head.add(piece('head', head));
  for (const [side, arm, elbow, leg, knee] of [[-1, parts.armL, parts.elbowL, parts.legL, parts.kneeL], [1, parts.armR, parts.elbowR, parts.legR, parts.kneeR]]) {
    arm.position.x = side * B.shoulderX * S;
    leg.position.x = side * B.legX * S;
    arm.add(piece('upperArm', P.upperArm));
    elbow.add(piece('foreArm', P.foreArm));
    leg.add(piece('thigh', P.thigh));
    knee.add(piece('shin', P.shin));
  }
  parts.build = B;
}

/**
 * Half of something hung from the hips (the rig swings each half with its leg): a kilt, a robe, a skirt of
 * stone plates. A shell from the waist to `len` below it, flaring by `flare`, open down the front.
 */
function skirt(B, side, len, flare, paint, ragged = 1) {
  const { W, D } = B;
  return carve(side < 0 ? [-(W + flare + 2), 0, -(len + 1), 3, -(D + flare + 3), D + flare + 3] : [0, W + flare + 2, -(len + 1), 3, -(D + flare + 3), D + flare + 3], (dx, uy, dz, x, y, z) => {
    const h = -uy;
    if (h < -2 || h > len) return 0;
    const t = clamp01(h / len);
    const hw = W * 0.74 + flare * t;
    const hd = D * 0.84 + flare * t;
    if (!se(dx, dz, hw + 1.2, hd + 1.2, 2.6) || se(dx, dz, hw, hd, 2.6)) return 0;
    if (dz > 0 && Math.abs(dx) < 0.8 + t * 1.6) return 0;
    if (ragged && t > 0.82 && cell(dx, 0, dz, 2.2, 91) < (t - 0.82) * 5 * ragged) return 0;
    return paint(dx, h, dz, x, y, z, t);
  });
}
function hangSkirt(parts, piece, key, len, flare, paint, ragged = 1) {
  parts.clothL.add(piece(`${key}-1`, () => skirt(parts.build, -1, len, flare, paint, ragged)));
  parts.clothR.add(piece(`${key}1`, () => skirt(parts.build, 1, len, flare, paint, ragged)));
}

/* ------------------------------------------------------------ the cyclopes ------------------------------------------------------------ */

/** A cyclops's skin: sun-browned and scarred, a belt, bindings on the forearms and fur boots. */
function cyclopsSkin(ramp, { strap = false, scars = 3, bands = HIDE, harness = false, paint = false } = {}) {
  return (part, dx, dy, dz, x, y, z, surf) => {
    if (!surf) return ramp[0];
    if (part === 'torso') {
      // A broad belt with a buckle of bone, and the top of the kilt under it.
      if (dy >= 2.5 && dy < 7) {
        if (dz > 0 && Math.abs(dx) < 2.6 && dy >= 3 && dy < 6.5) return tone(BONE, x, y, z, 12);
        return dy < 3.3 || dy > 6.2 ? shade(tone(HIDE, x, y, z, 13), 0.7) : tone(HIDE, x, y, z, 13);
      }
      if (dy < 2.5) return shade(tone(HIDE, x, y, z, 14), 0.9);
      // A strap over the right shoulder to a bag of boulders.
      if (strap && Math.abs(dy - (17.5 - (dx + 2.5) * 0.95)) < 1.7) return tone(HIDE, x, y, z, 15);
      // Old scars across the chest and belly, and the shadow under the chest.
      for (let k = 0; k < scars; k++) {
        const sx = (hash3(k, 1, 0, 61) - 0.5) * 14;
        const sy = 9 + hash3(k, 2, 0, 61) * 14;
        if (dz > 0 && Math.abs(dy - sy - (dx - sx) * 0.7) < 0.42 && Math.abs(dx - sx) < 3.2) return shade(ramp[0], 0.72);
      }
      if (harness) {
        // Two broad straps crossed over the chest and the back, studded with copper.
        for (const k of [-1, 1]) {
          const off = dy - (18 + k * dx * 0.55);
          if (dy > 7.5 && Math.abs(off) < 1.7) {
            if (Math.abs(off) > 1.2) return shade(HIDE[0], 0.62);
            return Math.abs(off) < 0.6 && Math.floor((dx + 40) / 1.9) % 2 === 0 ? tone(COPPER, x, y, z, 23) : tone(HIDE, x, y, z, 24);
          }
        }
      }
      if (paint && dz > 0) {
        // Three strokes of white clay drawn down over the heart with the fingers.
        for (const k of [0, 1, 2]) if (Math.abs(dx + 7.6 - k * 1.9 - (dy - 20) * 0.18) < 0.55 && dy > 19.6 - k * 0.5 && dy < 24.4 - k * 0.4 && cell(dx, dy, 0, 0.9, 25) > 0.12) return CLAY;
      }
      const front = dz > 0;
      // The shadow under the chest, the line down the middle of it, and the belly's muscle under old fat.
      if (front && Math.abs(dy - 17) < 0.5 && Math.abs(dx) > 1 && Math.abs(dx) < 9) return shade(ramp[0], 0.82);
      if (front && Math.abs(dx) < 0.5 && dy > 9 && dy < 23) return shade(ramp[0], 0.86);
      if (front && Math.abs(dx) < 5.4 && (Math.abs(dy - 10.4) < 0.4 || Math.abs(dy - 13.4) < 0.4)) return shade(ramp[0], 0.9);
      if (front && Math.abs(dx) < 0.9 && Math.abs(dy - 8.2) < 0.7) return shade(ramp[0], 0.7);
      // The spine and the shoulder blades behind.
      if (!front && dz < -2 && (Math.abs(dx) < 0.5 && dy > 7 && dy < 25)) return shade(ramp[0], 0.8);
      if (!front && dz < -2 && Math.abs(Math.hypot(Math.abs(dx) - 6, (dy - 19) * 0.8) - 3.6) < 0.4 && dy < 21) return shade(ramp[0], 0.86);
      // Lit from above: the chest and shoulders catch it, the belly's underside does not.
      const lit = 0.88 + 0.16 * smoothstep(4, 24, dy) + (front && dy > 18 && dy < 24 && Math.abs(Math.abs(dx) - 5.5) < 3.2 ? 0.05 : 0);
      return shade(tone(ramp, x, y, z, 16), lit * (dz < -2 ? 0.92 : 1));
    }
    if (part === 'foreArm') {
      if (dy <= -4.5 && dy > -10.5) return Math.floor((dy + 20) / 1.5) % 2 ? tone(bands, x, y, z, 17) : shade(tone(bands, x, y, z, 17), 0.75);
      // Knuckles.
      if (dy < -15 && dz > 2 && Math.floor((dx + 10) / 1.6) % 2) return shade(tone(ramp, x, y, z, 18), 0.86);
    }
    if (part === 'upperArm') {
      // War paint: bands of white clay round the arm.
      if (paint && (Math.abs(dy + 5) < 0.7 || Math.abs(dy + 7.4) < 0.7) && cell(dx, dy, dz, 0.9, 26) > 0.14) return CLAY;
      // The swell of the muscle catches the light; the crook of the elbow is dark.
      if (dy < -11.5) return shade(tone(ramp, x, y, z, 22), 0.84);
      if (dy > -7 && dy < -2) return shade(tone(ramp, x, y, z, 22), 1.06);
    }
    if (part === 'thigh') {
      if (dy < -19) return shade(tone(ramp, x, y, z, 22), 0.84);
      if (dz > 2 && dy > -14 && dy < -5 && Math.abs(dx) < 2.6) return shade(tone(ramp, x, y, z, 22), 1.06);
    }
    if (part === 'shin') {
      // Fur boots bound with thongs, bare toes.
      if (dy <= -8 && dy > -19.5) return Math.abs(dy + 12) < 0.6 || Math.abs(dy + 16.5) < 0.6 ? shade(tone(HIDE, x, y, z, 19), 0.7) : tone(FLEECE, x, y, z, 20);
      if (dy <= -19.5 && dz > 5.5 && Math.floor((dx + 10) / 1.7) % 2) return shade(tone(ramp, x, y, z, 21), 0.8);
    }
    return shade(tone(ramp, x, y, z, 22), dz < -1.5 ? 0.93 : 1);
  };
}

/**
 * A cyclops's head: heavy-jawed, one great eye under a brow like a lintel, tusks up from the lower jaw.
 *   tusks   how long they are; `copper` bands them
 *   lid     how far the lid is down over the eye (0 wide open)
 *   clay    a ring of white clay painted round the eye
 *   helm    'ram' a ram's skull with curled horns, 'crown' a crown beaten out of shields, 'band' a hide headband,
 *           'knot' a knot of black hair
 */
function cyclopsHead(ramp, { tusks = 3.2, copper = false, clay = false, helm = 'knot', eye = EYE } = {}) {
  const skull = (dx, yr, dz, g = 0) => yr >= -1.5 && (ell(dx, yr - 7.4, dz - 0.2, 7.7 + g, 7.9 + g, 7.3 + g) || ell(dx, yr - 2.4, dz - 1.4, 6.5 + g, 4.4 + g, 6.4 + g));
  const EY = 7;
  return carve([-15, 15, -3, 24, -11, 13], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    // Tusks, up and a little out from the corners of the mouth.
    for (let k = 0; k <= 6; k++) {
      const s = k / 6;
      const cx = 3.6 + s * 0.8;
      const cy = 2 + s * tusks;
      const r = 1.05 * (1 - s * 0.75);
      if ((ax - cx) ** 2 + (yr - cy) ** 2 + (dz - 6.4 - s * 0.9) ** 2 <= r * r) return copper && Math.abs(s - 0.35) < 0.12 ? tone(COPPER, x, y, z, 31) : tone(BONE, x, y, z, 32);
    }
    if (helm === 'ram') {
      // The ram's skull sits over the crown, its horns curling down past the jaw and forward.
      for (let k = 0; k <= 14; k++) {
        const s = k / 14;
        const a = -0.5 + s * 4.6;
        const cy = 9.5 + Math.cos(a) * 4.6 * (1 - s * 0.25);
        const cz = -1 - Math.sin(a) * 4.6 * (1 - s * 0.25);
        const cx = 8.6 + s * 2.2;
        const r = 2.3 * (1 - s * 0.7);
        if ((ax - cx) ** 2 + (yr - cy) ** 2 + (dz - cz) ** 2 <= r * r) return Math.floor(s * 22) % 2 ? tone(BONE, x, y, z, 33) : shade(tone(BONE, x, y, z, 33), 0.8);
      }
      if (yr >= 9.6 && skull(dx, yr, dz, 1.5) && !skull(dx, yr, dz, 0.1)) return dz > 4 && ax < 1 ? shade(BONE[0], 0.7) : tone(BONE, x, y, z, 34);
      // The skull's long nose comes down between the brows.
      if (ax < 1.7 && yr >= 8.6 && yr < 11 && dz > 6.6 && dz < 9.4) return tone(BONE, x, y, z, 35);
    }
    if (helm === 'crown') {
      // Six shields beaten flat and riveted to a band, each a different metal and each with its boss.
      const a = Math.atan2(dx, dz);
      const r = Math.hypot(dx, dz);
      const seg = ((a / (Math.PI / 3)) % 1 + 1) % 1;
      const n = Math.floor((a + Math.PI) / (Math.PI / 3));
      const metal = n % 2 ? COPPER : IRON;
      const mid = Math.abs(seg - 0.5);
      const top = 12.2 + 5.6 * (1 - mid * 2) ** 0.7;
      if (yr >= 10.2 && yr < 12.2 && r >= 6.9 && r < 8.6) return Math.abs(yr - 11.2) < 0.5 && Math.floor((a + Math.PI) * 5) % 2 ? tone(COPPER, x, y, z, 36) : tone(IRON, x, y, z, 36);
      // A spearhead riveted up behind each shield.
      if (mid < 0.085 * (1 - (yr - top) / 4.2) && yr >= top - 0.5 && yr < top + 4 && r >= 6.5 && r < 7.7) return shade(tone(IRON, x, y, z, 36), 1.2);
      if (yr >= 12.2 && yr < top && r >= 6.6 - (yr - 12.2) * 0.1 && r < 8.3 - (yr - 12.2) * 0.12) {
        if (mid < 0.12 && Math.abs(yr - 14.2) < 1.1) return dz > 0 && Math.abs(dx) < 1.6 ? (Math.abs(yr - 14.2) < 0.5 ? EYE_HI : EYE) | GLOW : tone(BONE, x, y, z, 37);
        // Rivets round the rim of each shield, and a dent or two.
        if (Math.abs(mid - 0.36) < 0.05 && Math.floor(yr * 1.2) % 2) return shade(tone(metal, x, y, z, 38), 1.3);
        if (cell(dx, yr, dz, 2.2, 38) < 0.08) return shade(tone(metal, x, y, z, 38), 0.72);
        return yr > top - 0.9 ? shade(tone(metal, x, y, z, 38), 1.15) : tone(metal, x, y, z, 38);
      }
    }
    if (helm === 'knot') {
      if (ell(dx, yr - 16.2, dz + 1.5, 2.5, 2.8, 2.5) || (yr >= 13.6 && yr < 15 && Math.hypot(dx, dz + 1.5) < 1.6)) return yr < 15 ? tone(HIDE, x, y, z, 39) : 0x16100c;
    }
    if (!skull(dx, yr, dz)) {
      // Ears, and the lintel of the brow.
      if (ell(ax - 7.7, yr - 6.6, dz + 0.4, 1.5, 2.4, 1.7)) return shade(tone(ramp, x, y, z, 41), 0.9);
      if (ell(dx, yr - 10, dz - 5.4, 6.8, 1.7, 3.4)) return shade(tone(ramp, x, y, z, 42), 0.78);
      if (ell(dx, yr - 4.4, dz - 7.6, 1.9, 1.7, 1.8)) return shade(tone(ramp, x, y, z, 43), 0.9);
      return 0;
    }
    if (helm === 'band' && yr >= 10.6 && yr < 12.6 && !skull(dx, yr, dz, -1)) return tone(HIDE, x, y, z, 44);
    if (dz > 4.2) {
      // The eye: a pupil, an iris that burns, the white, and the socket round it.
      const r = Math.hypot(dx, yr - EY);
      if (r < 0.95) return 0x1a0c04;
      if (r < 2.05) return (r < 1.45 ? EYE_HI : eye) | GLOW;
      if (r < 2.75) return 0xf4ecd0;
      if (r < 3.45) return shade(ramp[0], 0.7);
      if (clay && r < 4.9 && cell(dx, yr, 0, 0.8, 45) > 0.14) return CLAY;
      // The mouth, set in a scowl, with a row of square teeth.
      if (yr >= 1.4 && yr < 2.5 && ax < 4.4) return Math.floor((dx + 12) / 1.2) % 2 && yr > 1.9 ? tone(BONE, x, y, z, 46) : 0x2a1410;
    }
    return shade(tone(ramp, x, y, z, 47), dz < -1 || yr < 1 ? 0.92 : 1);
  });
}

/** A kilt of stitched hides, patched, with a ragged hem; `fleece` makes it of sheepskins. */
const kilt = (fleece = false) => (dx, h, dz, x, y, z, t) => {
  if (fleece) return cell(dx, h, dz, 3.4, 51) < 0.3 ? shade(tone(FLEECE, x, y, z, 52), 0.82) : tone(FLEECE, x, y, z, 52);
  const patch = cell(dx + h * 0.3, h, dz, 5, 53);
  if (Math.abs(((h + dx * 0.2) % 5) - 2.5) > 2.2) return shade(HIDE[0], 0.6);
  return shade(tone(HIDE, x, y, z, 54), 0.85 + patch * 0.3 - t * 0.1);
};

/**
 * A club that was a tree, carved where the cutlass is (the grip at the fist, the trunk up the blade's line).
 * `len` long and `r` thick at the head; `iron` hoops it; `roots` leaves the root ball on, bound in iron.
 */
function paintClub(len, r, { iron = false, roots = false } = {}) {
  return carve([-(r + 6), r + 6, -11, len + 12, -(r + 6), r + 6], (ux, uy, uz, x, y, z) => {
    const d = Math.hypot(ux, uz);
    const rr = 1.25 + (r - 1.25) * smoothstep(5, len * 0.7, uy);
    if (roots && uy > len - 4) {
      // The roots, splayed and broken short.
      const a = Math.atan2(ux, uz);
      for (let k = 0; k < 6; k++) {
        const ra = (k / 6) * Math.PI * 2 + 0.3;
        const s = clamp01((uy - (len - 4)) / 10);
        const out = r * 0.5 + s * (r + 3);
        const da = Math.abs(((a - ra + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da < 0.34 && Math.abs(d - out) < 1.9 * (1 - s * 0.6) && uy < len + 9 - (k % 3) * 2) return tone(BARK, x, y, z, 61);
      }
      if (uy < len + 3 && d < r * 0.95) return tone(WOOD, x, y, z, 62);
    }
    if (roots) {
      // Tusks of what he has killed driven into the head of it, and bands of copper below the iron.
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26 + 0.5;
        const py = len * (0.66 + (k % 3) * 0.08);
        if (inHorn(ux, uy, uz, Math.sin(a) * r * 0.8, py, Math.cos(a) * r * 0.8, Math.sin(a) * 0.86, 0.5, Math.cos(a) * 0.86, r * 1.0, 1.5)) return d > r * 1.5 ? BONE[3] : tone(BONE, x, y, z, 60);
      }
      if (d <= rr + 0.5 && d > rr - 1 && (Math.abs(uy - len * 0.4) < 0.9 || Math.abs(uy - len * 0.46) < 0.9)) return Math.floor((Math.atan2(ux, uz) + Math.PI) * 4) % 2 ? tone(COPPER, x, y, z, 60) : shade(tone(COPPER, x, y, z, 60), 0.75);
    }
    if (uy < -9 || uy > len) return 0;
    if (d > rr) {
      // Stubs of branches up the trunk.
      if (uy > len * 0.45 && uy < len - 2 && d < rr + 2.2 && cell(Math.atan2(ux, uz) * 3, uy, 0, 3.6, 63) < 0.16) return tone(BARK, x, y, z, 64);
      // Spikes through the iron hoops.
      if (iron && d < rr + 2.6 && Math.abs(((uy - len * 0.55) % 7) - 1) < 0.7 && uy > len * 0.5 && Math.floor((Math.atan2(ux, uz) + Math.PI) * 1.6) % 2) return tone(IRON, x, y, z, 65);
      return 0;
    }
    if (uy < -7.4) return tone(BARK, x, y, z, 66);
    // Bound in hide where it is held.
    if (uy >= -5 && uy < 8) return Math.floor((uy + 5) / 1.6) % 2 ? tone(HIDE, x, y, z, 67) : shade(tone(HIDE, x, y, z, 67), 0.7);
    if (iron && uy > len * 0.5 && Math.abs(((uy - len * 0.55) % 7) - 1) < 1.1) return tone(IRON, x, y, z, 68);
    if (uy > len - 1.2) return d < rr - 1 ? (Math.floor(d * 1.4) % 2 ? WOOD[3] : WOOD[1]) : tone(BARK, x, y, z, 69);
    // Bark in long ridges, split here and there to the pale wood.
    if (d > rr - 1) return cell(Math.atan2(ux, uz) * 4, uy * 0.25, 0, 1.6, 70) < 0.12 ? WOOD[3] : Math.floor((Math.atan2(ux, uz) + Math.PI) * 5) % 2 ? tone(BARK, x, y, z, 70) : shade(tone(BARK, x, y, z, 70), 1.25);
    return tone(WOOD, x, y, z, 71);
  });
}

/** Brakk's crook: a whole young ash, its head bent round into a hook and shod with iron. */
function paintCrook() {
  const L = 52;
  return carve([-3, 3, -11, L + 12, -4, 13], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    // The hook: round and over toward the front, in the plane of the stroke.
    const hr = Math.hypot(uy - L, uz - 5);
    const ha = Math.atan2(uy - L, uz - 5);
    if (ax < 1.5 && Math.abs(hr - 5) < 1.55 && ha > -0.9) return ha < 0.5 && uz > 5 ? tone(IRON, x, y, z, 72) : tone(WOOD, x, y, z, 73);
    if (ax < 1.1 && uz > 7.6 && uz < 11.4 && Math.abs(uy - (L - 4.6 - (uz - 9) * 0.9)) < 1.3) return tone(IRON, x, y, z, 74);
    if (uy < -9 || uy > L || Math.hypot(ux, uz) > 1.5) return 0;
    if (uy < -7) return tone(IRON, x, y, z, 75);
    if (uy >= -5 && uy < 9) return Math.floor((uy + 5) / 1.6) % 2 ? tone(HIDE, x, y, z, 76) : shade(tone(HIDE, x, y, z, 76), 0.7);
    if (Math.abs(uy - 30) < 1 || Math.abs(uy - 44) < 1) return tone(BONE, x, y, z, 77);
    return tone(WOOD, x, y, z, 78);
  });
}

/** Mogra's staff: a splinter of standing stone on an ash haft, cut with the eye. */
function paintStoneStaff() {
  const L = 44;
  return carve([-5, 5, -11, L + 16, -5, 5], (ux, uy, uz, x, y, z) => {
    const d = Math.hypot(ux, uz);
    if (uy >= L - 2) {
      const t = (uy - L + 2) / 16;
      if (t > 1) return 0;
      const w = 3.6 * (1 - t ** 1.6 * 0.8);
      if (Math.abs(ux) > w * 0.7 || Math.abs(uz) > w) return 0;
      const r = Math.hypot(ux * 0, uy - L - 6, uz);
      if (Math.abs(ux) > w * 0.7 - 0.8 && r < 2.6 && r > 1.5) return EYE | GLOW;
      if (Math.abs(ux) > w * 0.7 - 0.8 && r < 0.8) return EYE_HI | GLOW;
      return tone(ROCK, x, y, z, 81);
    }
    if (uy < -9 || d > 1.3) return 0;
    if (uy >= -5 && uy < 8) return Math.floor((uy + 5) / 1.6) % 2 ? tone(HIDE, x, y, z, 82) : shade(tone(HIDE, x, y, z, 82), 0.7);
    return tone(WOOD, x, y, z, 83);
  });
}

/** A boulder; `eye` cuts a burning eye in its face (the Stone-Seer's seeing-stone). */
function paintRock(r, eye = false, seed = 85) {
  return carve([-(r + 2), r + 2, -(r + 2), r + 2, -(r + 2), r + 2], (dx, dy, dz, x, y, z) => {
    const lump = r + (cell(dx, dy, dz, r * 0.55, seed) - 0.5) * r * 0.42;
    if (!ell(dx, dy, dz, lump + 0.6, lump - 0.3, lump + 0.3)) return 0;
    if (eye && dz > 0) {
      const d = Math.hypot(dx, dy);
      if (d < r * 0.2) return EYE_HI | GLOW;
      if (d > r * 0.34 && d < r * 0.54) return EYE | GLOW;
    }
    return tone(ROCK, x, y, z, seed + 1);
  });
}

/** A collar of knucklebones round the neck. */
function paintCollar(r, tusks = false) {
  return carve([-(r + 4), r + 4, tusks ? -9 : -3, 3, -(r + 4), r + 5], (dx, dy, dz, x, y, z) => {
    const d = Math.hypot(dx, dz);
    if (tusks && dz > 0) {
      // Tusks taken from lesser kings hang from it down the chest, the longest in the middle.
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.3;
        const L = 7.4 - Math.abs(k) * 1.1;
        if (inHorn(dx, dy, dz, Math.sin(a) * (r + 0.6), -0.6, Math.cos(a) * (r + 0.6), Math.sin(a) * 0.12, -0.96, 0.24, L, 1.25)) return dy > -1.6 ? tone(COPPER, x, y, z, 86) : tone(BONE, x, y, z, 87);
      }
    }
    if (Math.abs(d - r) > 1.5 || Math.abs(dy) > 1.5) return 0;
    const k = Math.floor((Math.atan2(dx, dz) + Math.PI) * r * 0.42);
    return k % 2 ? tone(BONE, x, y, z, 87) : Math.abs(dy) < 0.6 && Math.abs(d - r) < 0.7 ? tone(HIDE, x, y, z, 88) : 0;
  });
}

/** A mantle of fleeces over the shoulders and down the back. */
function paintMantle(B, len, paint) {
  const { W, D } = B;
  return carve([-(W + 5), W + 5, -(len + 1), 5, -(D + 5), D + 5], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (yr >= -2 && yr < 3.5) {
      // Across both shoulders and round the back of the neck.
      const r = Math.hypot(dx / 1.5, dz + 1);
      if (r >= B.neck + 0.6 && r < B.neck + 6.2 && cell(dx, yr, dz, 1.8, 92) > 0.1) return paint(dx, -yr, dz, x, y, z, 0);
    }
    if (yr >= 0 || yr < -len || dz > -D * 0.35) return 0;
    const t = -yr / len;
    const w = W * 0.95 + t * 2.4;
    if (ax > w) return 0;
    const zc = -(D + 1.6) + (ax / w) ** 2 * 3 - t * 1.4;
    if (Math.abs(dz - zc) > 0.9) return 0;
    if (t > 0.9 && cell(dx, 0, 0, 2.4, 93) < (t - 0.9) * 9) return 0;
    return paint(dx, -yr, dz, x, y, z, t);
  });
}

/** A ring of horns round a limb (a bracer's spikes): `n` of them `L` long out from radius `r`, on a band of `band`. */
function paintSpikeRing(r, n, L, band, spike, glow = false) {
  return carve([-(r + L + 1), r + L + 1, -3, 3, -(r + L + 1), r + L + 1], (dx, dy, dz, x, y, z) => {
    const d = Math.hypot(dx, dz);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.4;
      if (inHorn(dx, dy, dz, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a), 0.18, Math.cos(a), L, 1.15)) return d > r + L * 0.6 ? shade(tone(spike, x, y, z, 201), 1.2) : tone(spike, x, y, z, 201);
    }
    if (Math.abs(dy) > 2.2 || d < r - 1.1 || d > r + 0.7) return 0;
    if (glow && Math.abs(dy) < 0.5) return seamFire(dx, dy, dz);
    return Math.abs(dy) > 1.5 ? shade(tone(band, x, y, z, 202), 1.25) : tone(band, x, y, z, 202);
  });
}

/** A shield strapped on as armour: a dished round of iron with a copper rim, a boss and a spike. `r` across. */
function paintShieldPlate(r, spike = 0) {
  return carve([-(r + 2), r + 2, -(r + 2), r + 2, -3, 4 + spike], (dx, dy, dz, x, y, z) => {
    const d = Math.hypot(dx, dy);
    if (spike && inHorn(dx, dy, dz, 0, 0, 1.6, 0, 0, 1, spike, 1.3)) return tone(BONE, x, y, z, 203);
    if (d > r) return 0;
    const dish = 1.9 * (1 - (d / r) ** 2);
    if (dz > dish + 0.6 || dz < dish - 1) return d < r * 0.3 && dz <= dish + 1.7 && dz >= dish ? shade(tone(COPPER, x, y, z, 204), 1.2) : 0;
    if (d > r - 1.2) return Math.floor((Math.atan2(dx, dy) + Math.PI) * r * 0.5) % 2 ? tone(COPPER, x, y, z, 205) : shade(tone(COPPER, x, y, z, 205), 0.8);
    // Beaten iron, with the cuts it has taken.
    if (Math.abs(dy - dx * 0.6 - 1) < 0.4 && d < r * 0.8) return shade(IRON[0], 0.6);
    return shade(tone(IRON, x, y, z, 206), 0.9 + 0.25 * (dy / r));
  });
}

/** A skull for a buckle: some lesser giant's, one socket in the middle of it. */
function paintSkullBuckle(r) {
  return carve([-(r + 2), r + 2, -(r + 3), r + 2, -2, r], (dx, dy, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (!(ell(dx, dy - 0.6, dz, r, r * 0.92, r * 0.62) || ell(dx, dy + r * 0.62, dz, r * 0.62, r * 0.6, r * 0.5))) return 0;
    if (dz < 0) return shade(BONE[0], 0.7);
    if (Math.hypot(dx, dy - 0.9) < r * 0.36) return 0x1a0c04;
    if (dy < -r * 0.7 && Math.floor((dx + 10) / 1.1) % 2) return shade(BONE[0], 0.55);
    if (ax < 0.5 && dy < -0.6 && dy > -r * 0.6) return shade(BONE[0], 0.6);
    return shade(tone(BONE, x, y, z, 207), 0.86 + 0.2 * smoothstep(-r, r, dy));
  });
}

function cyclopsRig(parts, piece, build, skinKey, headOpts, skinOpts = {}) {
  const ramp = SKIN[skinKey];
  rebody(parts, piece, BUILD[build], cyclopsSkin(ramp, skinOpts), () => cyclopsHead(ramp, headOpts));
  parts.eyes = parts.head;
}

function bruteExtras(parts, piece) {
  cyclopsRig(parts, piece, 'giant', 'brute', { helm: 'knot' });
  hangSkirt(parts, piece, 'kilt', 19, 2.4, kilt());
  parts.sword.add(piece('club', () => paintClub(34, 4.4)));
}

function hurlerExtras(parts, piece) {
  cyclopsRig(parts, piece, 'lean', 'hurler', { helm: 'band', tusks: 2.4 }, { strap: true, scars: 1 });
  hangSkirt(parts, piece, 'kilt', 17, 2, kilt());
  // A sling-bag of boulders at the left hip, and the next one always in the left hand: the same arm throws it.
  parts.bag = hang(parts.body, piece, 'bag', () => paintRock(4.6, false, 95), 11.5, 2, -1.5);
  parts.gun = hang(parts.handL, piece, 'rock', () => paintRock(3.3), 0, -2.6, 0.6);
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

function herdmasterExtras(parts, piece) {
  cyclopsRig(parts, piece, 'giant', 'herd', { helm: 'ram', tusks: 4 }, { scars: 4, harness: true });
  parts.head.scale.setScalar(1.12);
  hang(parts.body, piece, 'boss', () => paintShieldPlate(3.4), 0, 18, BUILD.giant.D + 0.4);
  for (const elbow of [parts.elbowL, parts.elbowR]) hang(elbow, piece, 'bracer', () => paintSpikeRing(BUILD.giant.arm * 0.92, 5, 3, HIDE, BONE), 0, -7.4, 0);
  hangSkirt(parts, piece, 'fleece', 20, 2.8, kilt(true));
  parts.cape = hang(parts.body, piece, 'mantle', () => paintMantle(BUILD.giant, 20, kilt(true)), 0, 25.5, 0);
  parts.sword.add(piece('crook', paintCrook));
  parts.staff = 22;
}

function seerExtras(parts, piece) {
  cyclopsRig(parts, piece, 'lean', 'seer', { helm: 'band', clay: true, tusks: 2.2 }, { scars: 0, bands: BONE, paint: true });
  parts.head.scale.setScalar(1.1);
  hangSkirt(parts, piece, 'robe', 30, 3.2, (dx, h, dz, x, y, z, t) => (Math.abs(h - 26) < 1 ? CLAY : shade(tone(ROCK, x, y, z, 97), 0.7 + cell(dx, 0, dz, 3, 98) * 0.2 - t * 0.1)), 0.6);
  parts.collar = hang(parts.body, piece, 'collar', () => paintCollar(7.2, true), 0, 25.6, 0.4);
  parts.sword.add(piece('stonestaff', paintStoneStaff));
  parts.staff = 20;
  // The seeing-stone turns over her open left hand; she sends it down the line she has marked.
  parts.gun = hang(parts.handL, piece, 'seeingstone', () => paintRock(3.6, true, 99), 0, -4.6, 0.6);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}

function kingExtras(parts, piece) {
  cyclopsRig(parts, piece, 'king', 'king', { helm: 'crown', tusks: 5.2, copper: true }, { scars: 7, bands: COPPER, harness: true, paint: true });
  const B = BUILD.king;
  // A king's head is a size too big for his shoulders.
  parts.head.scale.setScalar(1.3);
  hangSkirt(parts, piece, 'kilt', 21, 3, kilt());
  // Where the straps cross, a shield boss with an eye of amber; a skull for a buckle; shields for a shoulder and knees.
  hang(parts.body, piece, 'boss', () => paintShieldPlate(4.2), 0, 18, B.D + 0.5);
  hang(parts.body, piece, 'buckle', () => paintSkullBuckle(3.6), 0, 4.8, B.D * 1.32);
  const pauldron = hang(parts.body, piece, 'pauldron', () => paintShieldPlate(7.4, 5), -(B.shoulderX + 2.2), 27.5, 0);
  pauldron.rotation.set(-Math.PI / 2, 0, 0.95);
  for (const [side, elbow, knee] of [[-1, parts.elbowL, parts.kneeL], [1, parts.elbowR, parts.kneeR]]) {
    hang(elbow, piece, 'bracer', () => paintSpikeRing(B.arm * 0.92, 6, 3.6, COPPER, BONE), 0, -7.4, 0);
    hang(knee, piece, 'kneecap', () => paintShieldPlate(4.4, 2.4), 0, 0.5, B.leg * 0.86);
    void side;
  }
  parts.cape = hang(parts.body, piece, 'mantle', () => paintMantle(BUILD.king, 24, (dx, h, dz, x, y, z) => (cell(dx, h, dz, 2.2, 56) < 0.28 ? shade(tone(PELT, x, y, z, 57), 0.8) : tone(PELT, x, y, z, 57))), 0, 25.5, 0);
  parts.collar = hang(parts.body, piece, 'collar', () => paintCollar(8.4, true), 0, 25.4, 0.4);
  parts.sword.add(piece('oak', () => paintClub(46, 5.4, { iron: true, roots: true })));
  parts.shouldered = true;
  // The boulder he tears out of the floor: hidden until he does (src/entities/areaBossAI.js moves it).
  parts.boulder = hang(parts.hip.parent, piece, 'boulder', () => paintRock(7));
  parts.boulder.visible = false;
}

/* ------------------------------------------------------------ the cinderkin ------------------------------------------------------------ */

/** Plates of crust with seams between them: true on a seam. The plates are a few units across and never square. */
function seam(dx, dy, dz, size = 4.4, s = 0) {
  const big = size * 1.45;
  const u = dx + Math.sin(dy * 0.4 + s) * 1.3 + Math.sin(dz * 0.5) * 0.8;
  const v = dy + Math.sin(dz * 0.45 + dx * 0.3 + s) * 1.4;
  const w = dz + Math.sin(dx * 0.5 + dy * 0.25) * 1.0;
  // A brick bond: each course of plates is set half a plate along from the one under it.
  const row = Math.floor(v / big);
  const uu = u + (row % 2 ? big * 0.5 : 0);
  const ww = w + (row % 2 ? 0 : big * 0.5);
  const near = (a) => {
    const f = a / big - Math.floor(a / big);
    return f * big < 0.62;
  };
  return near(v) || (near(uu) && Math.abs(dz) > Math.abs(dx) * 0.5) || (near(ww) && Math.abs(dx) > Math.abs(dz) * 0.5);
}
const molten = (dx, dy, dz, s = 0) => {
  const k = cell(dx + dy * 0.4, dy, dz, 3.4, 110 + s);
  return (k < 0.12 ? WHITE : k < 0.46 ? FIRE_HI : k > 0.86 ? FIRE_DEEP : FIRE) | GLOW;
};
const seamFire = (dx, dy, dz) => (cell(dx, dy, dz, 4, 111) < 0.22 ? FIRE_HI : cell(dx, dy, dz, 4, 112) < 0.2 ? FIRE_DEEP : FIRE) | GLOW;
const crust = (x, y, z, s) => tone(CRUST, x, y, z, s);

/**
 * The cinderkin's skin.
 *   'crust'   black plates over the fire, which shows in every seam and in a wound of it over the heart
 *   'banded'  the other way about: a body of living fire bound in bands of black rock
 * `iron` hoops the limbs and belts the trunk in black iron.
 */
function cinderSkin(mode, { iron = false, plate = 4.4 } = {}) {
  return (part, dx, dy, dz, x, y, z, surf) => {
    if (!surf) return CRUST[0];
    if (mode === 'banded') {
      if (part === 'torso') {
        // Shoulders and collar of rock, a belt of it, and ribs of it across the fire.
        if (dy > 23.5 - Math.abs(dx) * 0.12 || dy < 5.5) return seam(dx, dy, dz, plate, 1) ? seamFire(dx, dy, dz) : crust(x, y, z, 121);
        const ph = (dy - 5.5) % 6.2;
        const top = 2.3 - (dz > 0 ? Math.max(0, 5 - Math.abs(dx)) * 0.5 : 0);
        // Each rib is lit along its upper edge and split here and there; the fire is darkest in its shadow.
        if (ph < top) return ph > top - 0.6 ? CRUST_HI : cell(dx * 0.5, dy * 3, dz * 0.5, 2.6, 122) < 0.1 ? seamFire(dx, dy, dz) : shade(crust(x, y, z, 123), ph < 0.5 ? 0.8 : 1);
        if (ph > 5.6 || ph < top + 0.5) return FIRE_DEEP | GLOW;
        return molten(dx, dy, dz, 1);
      }
      if (part === 'upperArm' || part === 'foreArm' || part === 'thigh') {
        // Fists and joints of rock; bands of it down the limb.
        if (part === 'foreArm' && dy < -11.2) return seam(dx, dy, dz, 3.4, 2) ? seamFire(dx, dy, dz) : crust(x, y, z, 124);
        if (dy > 0.5) return seam(dx, dy, dz, plate, 3) ? seamFire(dx, dy, dz) : crust(x, y, z, 125);
        const ph = (-dy + (part === 'foreArm' ? 1.5 : 0)) % 4.6;
        if (ph < 2.4) return ph < 0.55 ? CRUST_HI : cell(dx * 0.5, dy * 3, dz * 0.5, 2.6, 126) < 0.1 ? seamFire(dx, dy, dz) : shade(crust(x, y, z, 127), ph > 1.9 ? 0.8 : 1);
        if (ph < 2.95 || ph > 4.1) return FIRE_DEEP | GLOW;
        return molten(dx, dy, dz, 2);
      }
      // The shins have cooled: he stands on rock.
      return seam(dx, dy, dz, plate, 4) ? seamFire(dx, dy, dz) : crust(x, y, z, 128);
    }
    if (iron) {
      if (part === 'torso' && ((dy >= 3 && dy < 6.5) || Math.abs(dy - 19.5) < 1.4)) return Math.floor((dx + 30) / 2.2) % 3 === 0 && dz > 0 ? shade(tone(IRON, x, y, z, 131), 1.25) : tone(IRON, x, y, z, 131);
      if ((part === 'foreArm' && (Math.abs(dy + 3.5) < 1.3 || Math.abs(dy + 9.5) < 1.3)) || (part === 'shin' && (Math.abs(dy + 4) < 1.3 || Math.abs(dy + 14) < 1.3)) || (part === 'upperArm' && Math.abs(dy + 8) < 1.3)) return tone(IRON, x, y, z, 132);
    }
    // The wound over the heart, where the crust has not closed.
    if (part === 'torso' && dz > 0 && ell(dx, dy - 17, 0, 4.6, 5.4, 1)) return seam(dx, dy, dz, 2.6, 5) ? crust(x, y, z, 133) : molten(dx, dy, dz, 3);
    if (seam(dx, dy, dz, plate, 6)) return seamFire(dx, dy, dz);
    return cell(dx, dy, dz, 2.4, 134) < 0.08 ? CRUST_HI : crust(x, y, z, 135);
  };
}

/** A tongue of flame rising from (cx, cy, cz): `h` tall and `r` thick at its foot, leaning as it climbs. */
function flameAt(dx, dy, dz, cx, cy, cz, h, r, lean = 0, s = 0) {
  const t = (dy - cy) / h;
  if (t < -0.12 || t > 1) return 0;
  const tt = Math.max(0, t);
  const wob = Math.sin(tt * 5 + s) * r * 0.32 * tt;
  const rr = r * (1 - tt ** 0.85) + 0.42;
  const d = Math.hypot(dx - cx - wob - lean * tt * h, dz - cz - Math.cos(tt * 4 + s) * r * 0.24 * tt);
  if (d > rr) return 0;
  // Hottest at the core and the foot, cooling to the tip and the edge.
  const heat = (1 - d / rr) * 0.55 + (1 - tt) * 0.55;
  return (heat > 0.85 ? WHITE : heat > 0.58 ? FIRE_HI : heat > 0.3 ? FIRE : FIRE_DEEP) | GLOW;
}

/**
 * A cinderkin's head.
 *   'skull'   a skull of crust, fire in its eyes and behind its teeth, a ruff of flame at the back
 *   'flame'   an open flame over a jaw of crust, with two pits for eyes
 *   'grate'   an iron cap and a furnace grate for a face, the fire showing between the bars
 *   'crown'   a narrow face of crust under a crown of seven flames
 *   'mask'    a mask of basalt over a skull of fire: slanted eyes, a jagged maw, two great horns of flame
 */
function cinderHead(kind) {
  const skull = (dx, yr, dz, g = 0) => yr >= -1 && (ell(dx, yr - 6.6, dz, 6.2 + g, 6.8 + g, 6.2 + g) || ell(dx, yr - 2, dz - 1, 5 + g, 3.6 + g, 5.2 + g));
  const big = kind === 'mask';
  return carve(big ? [-20, 20, -3, 34, -12, 12] : [-13, 13, -3, 30, -11, 11], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    let f = 0;
    if (kind === 'flame') {
      f = flameAt(dx, yr, dz, 0, 5, 0, 19, 6.2, 0, 1) || flameAt(dx, yr, dz, -3.4, 5, 1, 13, 3.6, -0.1, 2) || flameAt(dx, yr, dz, 3.6, 5, -1, 14, 3.8, 0.1, 3) || flameAt(dx, yr, dz, 0.5, 6, -3.4, 12, 3.4, 0, 4);
      // Two pits for eyes, dark in the fire.
      if (f && dz > 2.5 && yr >= 8.4 && yr < 10.2 && ax >= 1.3 && ax < 3.3) return 0x2a0e04;
      if (yr < 6.4 && skull(dx, Math.min(yr, 4), dz)) return !skull(dx, Math.min(yr, 4), dz, -1) && seam(dx, yr, dz, 3, 7) ? seamFire(dx, yr, dz) : crust(x, y, z, 141);
      return f;
    }
    if (kind === 'crown') {
      for (let k = 0; k < 7 && !f; k++) {
        const a = (k / 7) * Math.PI * 2;
        f = flameAt(dx, yr, dz, Math.sin(a) * 4.2, 11, Math.cos(a) * 4.2 - 0.4, k % 2 ? 9 : 13, 2.3, Math.sin(a) * 0.05, k);
      }
      if (f) return f;
    }
    if (kind === 'skull') {
      f = flameAt(dx, yr, dz, 0, 10.5, -2.4, 10, 3.4, 0, 1) || flameAt(dx, yr, dz, -3.2, 9.5, -3.2, 7, 2.4, -0.1, 2) || flameAt(dx, yr, dz, 3.2, 9.5, -3.2, 8, 2.4, 0.1, 3);
      if (f) return f;
    }
    if (kind === 'mask') {
      // The horns: flame swept out and up from the temples, and a crest of it over the crown.
      // Two horns of black glass sweep out and up from the temples and curl in at the tips, fire in their rings.
      for (let k = 0; k <= 16; k++) {
        const s = k / 16;
        const cx = 6.6 + Math.sin(s * 2.5) * 6.6;
        const cy = 8.4 + s * 17;
        const cz = -0.6 - s * 2.4;
        const r = 2.7 * (1 - s * 0.82) + 0.35;
        if ((ax - cx) ** 2 + (yr - cy) ** 2 + (dz - cz) ** 2 <= r * r) return k % 4 === 2 && s < 0.8 ? FIRE | GLOW : (ax - cx > r * 0.4 ? OBS_HI : tone(OBS, x, y, z, 140));
      }
      for (const side of [-1, 1]) {
        f = f || flameAt(dx, yr, dz, side * 4.6, 11, -2.6, 17, 3.2, side * 0.16, side + 2) || flameAt(dx, yr, dz, side * 2.4, 12, 1, 10, 2.2, side * 0.08, side + 5);
      }
      f = f || flameAt(dx, yr, dz, 0, 12.5, -1, 15, 3.4, 0, 9) || flameAt(dx, yr, dz, 0, 11, -5, 11, 3.2, 0, 11);
      if (f) return f;
    }
    if (kind === 'grate' && yr >= 9.4 && skull(dx, yr, dz, 1.5) && !skull(dx, yr, dz, 0.1)) return Math.abs(yr - 10.2) < 0.7 ? shade(tone(IRON, x, y, z, 142), 1.2) : tone(IRON, x, y, z, 142);
    if (!skull(dx, yr, dz)) {
      if (kind === 'mask') {
        // The mask stands proud of the skull, with a brow that juts and cheek plates swept back.
        if (dz > 1.5 && skull(dx, yr, dz, 1.5) && yr >= 3.6 && !(yr >= 6.2 - ax * 0.22 && yr < 8 - ax * 0.1 && ax >= 1.5 && ax < 4.6)) return seam(dx, yr, dz, 3.6, 8) ? CRUST_HI : crust(x, y, z, 143);
        if (ell(dx, yr - 9.6, dz - 5.2, 6, 1.6, 3)) return yr > 10.2 ? CRUST_HI : crust(x, y, z, 144);
        // A ridge up the middle of the brow, and fangs of basalt hung down over the fire of the mouth.
        if (ax < 1 && yr >= 9 && yr < 14.5 && dz > 3 && skull(dx, yr, dz, 2.6)) return yr > 13.4 ? CRUST_HI : crust(x, y, z, 144);
        if (dz > 2.5 && yr >= 0.8 && yr < 3.6 && skull(dx, yr, dz, 1.5) && Math.floor((dx + 20.6) / 1.2) % 2 === 0 && yr > 3.4 - (2.6 - Math.abs(ax - 2.4) * 0.5)) return tone(OBS, x, y, z, 148);
        // A chin of rock under them.
        if (dz > 1 && yr >= -1 && yr < 0.9 && skull(dx, yr + 1.2, dz, 1.4) && ax < 4.2) return crust(x, y, z, 149);
      }
      return 0;
    }
    const surf = !skull(dx, yr, dz, -1);
    if (kind === 'mask') {
      // Behind the mask the eyes are white-hot.
      if (dz > 3 && yr >= 6 - ax * 0.22 && yr < 8.2 - ax * 0.1 && ax >= 1.3 && ax < 4.8) return WHITE | GLOW;
      return molten(dx, yr, dz, 4);
    }
    if (dz > 3.6 && surf) {
      if (kind === 'grate') {
        // The bars of the grate, and the furnace behind them.
        if (yr >= 1.4 && yr < 9 && ax < 4.8) return Math.floor((dx + 12) / 1.5) % 2 || Math.abs(yr - 5.2) < 0.6 ? tone(IRON, x, y, z, 145) : molten(dx, yr, dz, 5);
      } else {
        if (yr >= 6.2 - ax * 0.2 && yr < 7.7 - ax * 0.1 && ax >= 1.3 && ax < 4.2) return (ax < 3.2 ? FIRE_HI : FIRE) | GLOW;
        if (yr >= 1.6 && yr < 3.5 && ax < 3.6) return Math.floor((dx + 12) / 1.15) % 2 && yr > 2.4 ? crust(x, y, z, 146) : FIRE | GLOW;
      }
    }
    if (surf && seam(dx, yr, dz, 3.4, 9)) return seamFire(dx, yr, dz);
    return crust(x, y, z, 147);
  });
}

/** A crag of rock over the shoulder with fire standing on it. */
function paintCrag(side, r, flames = 3, iron = false, spikes = 0) {
  return carve([-(r * 2.4 + 5), r * 2.4 + 5, -4, r + 20, -(r * 1.7 + 4), r * 1.7 + 4], (dx, dy, dz, x, y, z) => {
    for (let k = 0; k < flames; k++) {
      const f = flameAt(dx, dy, dz, side * (k - (flames - 1) / 2) * r * 0.55 + side * 1.2, r * 0.7, (k % 2 ? -1 : 1) * r * 0.28, r * (1.5 + (k % 2) * 0.6), r * 0.42, side * 0.12, k + side);
      if (f) return f;
    }
    // Horns of black glass thrust out of it, away from the neck.
    for (let k = 0; k < spikes; k++) {
      const a = (k - (spikes - 1) / 2) * 0.62;
      if (inHorn(dx, dy, dz, side * r * 0.5, r * 0.1, Math.sin(a) * r * 0.6, side * Math.cos(a) * 0.86, 0.34, Math.sin(a) * 0.86, r * (1.25 - Math.abs(a) * 0.3), r * 0.3)) return Math.hypot(dx - side * r * 0.5, dz) > r * 1.1 ? OBS_HI : tone(OBS, x, y, z, 150);
    }
    if (dy < -2.5) return 0;
    const lump = r + (cell(dx, dy, dz, r * 0.5, 151) - 0.5) * r * 0.5;
    if (!ell(dx - side * 1.2, dy + 1, dz, lump + 1.2, lump * 0.8, lump)) return 0;
    if (iron && Math.abs(dy - 1) < 1.1) return tone(IRON, x, y, z, 152);
    return seam(dx, dy, dz, 3.6, 10) ? seamFire(dx, dy, dz) : crust(x, y, z, 153);
  });
}

/** A fist grown into a blade of obsidian, carved where the cutlass is (the edge toward +z). */
function paintObsidianBlade(len = 30) {
  return carve([-3, 3, -6, len + 4, -5, 9], (ux, uy, uz, x, y, z) => {
    if (uy < -4 || uy > len) return 0;
    const t = clamp01(uy / len);
    const edge = 2.2 + 4.6 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** 0.7 * (1 - t * 0.35);
    const chip = (cell(uy, 0, 0, 2.4, 161) - 0.5) * 1.6;
    if (uz > edge + chip || uz < -2.2 + t * 2 || Math.abs(ux) > 1.3 * (1 - t * 0.5) * (1 - Math.max(0, uz) / (edge + 1.5) * 0.6)) return 0;
    if (uz > edge + chip - 1.1) return (t > 0.6 ? FIRE_HI : FIRE) | GLOW;
    if (seam(ux, uy, uz, 5, 11)) return FIRE_DEEP | GLOW;
    return tone([0x0e0a12, 0x16101c, 0x201828, 0x2e2438], x, y, z, 162);
  });
}

/**
 * A maul, carved where the cutlass is: a beam for a haft and a block of basalt for a head, fire in its cracks.
 * `spikes` studs the head with horns of obsidian (the Magma Lord's).
 */
function paintMaul(len, hw, { spikes = false, iron = true } = {}) {
  const Y0 = len - hw * 1.1;
  const Y1 = len + hw * 1.1;
  const my = (Y0 + Y1) / 2;
  return carve([-(hw * 2 + 6), hw * 2 + 6, -17, Y1 + hw * 1.4 + 7, -(hw * 2.8 + 6), hw * 2.8 + 6], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const az = Math.abs(uz);
    const lump = (cell(ux, uy, uz, hw * 0.6, 171) - 0.5) * hw * 0.3;
    const inHead = (g) => ell(ux, uy - my, uz, hw + lump + g, hw * 1.08 + lump + g, hw * 1.45 + lump + g);
    if (spikes) {
      // Horns of obsidian out of the head: one each way along the stroke, one up, four round the waist.
      const horn = (px, py, pz, nx, ny, nz, L, r) => inHorn(ux, uy, uz, px, py, pz, nx, ny, nz, L, r);
      if (horn(0, -9.5, 0, 0, -1, 0, 6, 1.6)) return tone(OBS, x, y, z, 172);
      for (const [nx, ny, nz, L] of [[0, 0, 1, hw * 1.5], [0, 0, -1, hw * 1.5], [0, 1, 0, hw * 1.3], [1, 0, 0, hw * 1.1], [-1, 0, 0, hw * 1.1], [0.7, 0.7, 0, hw], [-0.7, 0.7, 0, hw]]) {
        if (horn(nx * hw * 0.8, my + ny * hw * 0.8, nz * hw * 1.2, nx, ny, nz, L, hw * 0.34)) return Math.hypot(ux, uy - my, uz) > hw * 1.9 ? OBS_HI : tone(OBS, x, y, z, 172);
      }
    }
    if (inHead(0)) {
      if (inHead(-1)) return CRUST[0];
      if (iron && Math.abs(az - hw * 0.72) < 1) return tone(IRON, x, y, z, 173);
      return seam(ux, uy, uz, hw * 0.62, 12) ? seamFire(ux, uy, uz) : crust(x, y, z, 174);
    }
    if (spikes && uy < my) {
      // Collars of rock up the haft, each with a ring of fire let into it.
      for (const cy of [12, len * 0.5, Y0 - 5]) if (Math.abs(uy - cy) < 1.6 && Math.hypot(ux, uz) < 2.9) return Math.abs(uy - cy) < 0.5 ? seamFire(ux, uy, uz) : crust(x, y, z, 179);
    }
    if (uy < -10 || uy >= my || Math.hypot(ux, uz) > 1.7) return 0;
    if (uy < -7.6) return tone(IRON, x, y, z, 175);
    if (uy >= -5 && uy < 10) return Math.floor((uy + 5) / 1.7) % 2 ? crust(x, y, z, 176) : CRUST_HI;
    if (Math.abs(uy - len * 0.5) < 1 || uy > Y0 - 3) return tone(IRON, x, y, z, 177);
    return ax < 0.7 && az < 0.7 ? FIRE_DEEP | GLOW : tone([0x241c1c, 0x2e2424, 0x3a2e2c], x, y, z, 178);
  });
}

/** A brand of black glass, burning at its tip. */
function paintBrand() {
  const L = 40;
  return carve([-5, 5, -11, L + 16, -5, 5], (ux, uy, uz, x, y, z) => {
    const f = flameAt(ux, uy, uz, 0, L - 1, 0, 14, 3.2, 0, 3);
    if (f) return f;
    if (uy < -9 || uy > L || Math.hypot(ux, uz) > 1.25 - Math.max(0, uy - L + 8) * 0.06) return 0;
    if (uy >= -5 && uy < 8) return Math.floor((uy + 5) / 1.6) % 2 ? tone(ASH, x, y, z, 181) : shade(tone(ASH, x, y, z, 181), 0.7);
    return cell(uy, 0, 0, 3, 182) < 0.25 ? FIRE_DEEP | GLOW : tone([0x0e0a12, 0x16101c, 0x201828], x, y, z, 183);
  });
}

/** A ball of fire: white at the heart; `sun` rays it. */
function paintFireOrb(r, sun = false) {
  return carve([-(r + 3), r + 3, -(r + 3), r + 3, -(r + 3), r + 3], (dx, dy, dz) => {
    const d = Math.hypot(dx, dy, dz);
    if (d <= r) return (d < r * 0.5 ? WHITE : d < r * 0.8 ? FIRE_HI : FIRE) | GLOW;
    if (sun && d < r + 2.6) {
      const a = Math.atan2(dy, dx);
      if (Math.abs(dz) < 0.8 && Math.abs((((a / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) < 0.16) return FIRE_HI | GLOW;
    }
    return 0;
  });
}

/** A ball of molten rock scooped from the floor (the Magma Lord's `meteor`). */
function paintMeteor(r) {
  return carve([-(r + 2), r + 2, -(r + 2), r + 2, -(r + 2), r + 2], (dx, dy, dz, x, y, z) => {
    const lump = r + (cell(dx, dy, dz, r * 0.5, 191) - 0.5) * r * 0.36;
    if (!ell(dx, dy, dz, lump, lump, lump)) return 0;
    if (ell(dx, dy, dz, lump - 1.1, lump - 1.1, lump - 1.1)) return FIRE | GLOW;
    return seam(dx, dy, dz, r * 0.7, 13) || cell(dx, dy, dz, 2.6, 192) < 0.3 ? molten(dx, dy, dz, 6) : crust(x, y, z, 193);
  });
}

const ashRobe = (dx, h, dz, x, y, z, t) => {
  if (t > 0.86) return (t > 0.94 ? FIRE_HI : FIRE) | GLOW;
  const fold = 0.8 + 0.3 * smoothstep(-1, 1, Math.sin(Math.atan2(dx, dz) * 9 + t * 2));
  return shade(tone(ASH, x, y, z, 195), fold * (1 - t * 0.25));
};
const stoneSkirt = (dx, h, dz, x, y, z, t) => {
  // Plates of basalt hung from the belt, fire between them and along the hem.
  const a = Math.atan2(dx, dz);
  const k = (((a / (Math.PI / 5)) % 1) + 1) % 1;
  if (Math.abs(k - 0.5) > 0.42) return molten(dx, h, dz, 7);
  if (t > 0.93 - Math.abs(k - 0.5) * 0.5) return 0;
  return seam(dx, h, dz, 5, 14) ? seamFire(dx, h, dz) : crust(x, y, z, 197);
};

/** The Magma Lord's heart: a well of white fire in his chest, ringed in basalt and gripped by four claws of black glass. */
function paintCore(r) {
  return carve([-(r + 3), r + 3, -(r + 3), r + 3, -2, 5], (dx, dy, dz, x, y, z) => {
    const d = Math.hypot(dx, dy);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      if (inHorn(dx, dy, dz, Math.sin(a) * (r + 1.6), Math.cos(a) * (r + 1.6), 1.2, -Math.sin(a) * 0.8, -Math.cos(a) * 0.8, 0.6, r * 0.95, 1.5)) return dz > 2.6 ? OBS_HI : tone(OBS, x, y, z, 211);
    }
    if (d > r + 1.6 || dz < -1.5) return 0;
    if (d > r - 0.4) {
      if (dz > 2.2 - (d - r) * 0.8) return 0;
      // The ring, cut with eight marks that burn.
      return dz > 1 && Math.abs((((Math.atan2(dx, dy) / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) < 0.14 ? FIRE_HI | GLOW : dz > 1.4 ? CRUST_HI : crust(x, y, z, 212);
    }
    if (dz > 0.6) return 0;
    return (d < r * 0.34 ? WHITE : d < r * 0.66 ? FIRE_HI : cell(dx, dy, 0, 1.6, 213) < 0.3 ? FIRE_DEEP : FIRE) | GLOW;
  });
}

/** Horns of black glass up the spine, the tallest between the shoulders. */
function paintSpine(D) {
  return carve([-3, 3, 0, 30, -(D + 11), -(D - 2)], (dx, dy, dz, x, y, z) => {
    for (let k = 0; k < 5; k++) {
      const py = 7 + k * 4.4;
      const L = 4.5 + k * 1.3;
      if (inHorn(dx, dy, dz, 0, py, -(D - 1.5), 0, 0.42, -0.9, L, 1.7)) return dz < -(D + L * 0.55) ? OBS_HI : k % 2 && dz > -(D + 0.6) ? FIRE | GLOW : tone(OBS, x, y, z, 214);
    }
    return 0;
  });
}

function cinderRig(parts, piece, build, mode, head, opts = {}) {
  rebody(parts, piece, BUILD[build], cinderSkin(mode, opts), () => cinderHead(head));
  parts.flames = [];
}

function thrallExtras(parts, piece) {
  cinderRig(parts, piece, 'cinder', 'crust', 'skull');
  parts.sword.add(piece('blade', () => paintObsidianBlade(30)));
}

function casterExtras(parts, piece) {
  cinderRig(parts, piece, 'thin', 'crust', 'flame', { plate: 3.6 });
  parts.flames.push(parts.head);
  // The ball of fire rides under its open left hand, where a gunner holds a pistol: the same arm throws it.
  parts.gun = hang(parts.handL, piece, 'orb', () => paintFireOrb(2.6), 0, -3.6, 0.4);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

function wardenExtras(parts, piece) {
  cinderRig(parts, piece, 'slag', 'crust', 'grate', { iron: true, plate: 5.2 });
  parts.head.scale.setScalar(1.12);
  parts.pauldron = hang(parts.body, piece, 'crag1', () => paintCrag(1, 6.2, 3, true, 2), BUILD.slag.shoulderX, 25, 0);
  parts.pauldronL = hang(parts.body, piece, 'crag-1', () => paintCrag(-1, 6.2, 3, true, 2), -BUILD.slag.shoulderX, 25, 0);
  hang(parts.body, piece, 'core', () => paintCore(3.4), 0, 14, BUILD.slag.D - 0.2);
  for (const elbow of [parts.elbowL, parts.elbowR]) hang(elbow, piece, 'cuff', () => paintSpikeRing(BUILD.slag.arm * 0.95, 5, 3.4, IRON, IRON), 0, -6.5, 0);
  parts.sword.add(piece('maul', () => paintMaul(34, 6)));
}

function flamecallerExtras(parts, piece) {
  cinderRig(parts, piece, 'thin', 'crust', 'crown', { plate: 3.8 });
  parts.head.scale.setScalar(1.1);
  // A gorget of black glass thorns, and a coal burning at her breast.
  hang(parts.body, piece, 'gorget', () => paintSpikeRing(BUILD.thin.neck + 1.6, 8, 3.2, ASH, OBS, true), 0, 26, 0);
  hang(parts.body, piece, 'core', () => paintCore(2.4), 0, 18, BUILD.thin.D - 0.3);
  hangSkirt(parts, piece, 'robe', 36, 4.2, ashRobe, 0.5);
  parts.cape = hang(parts.body, piece, 'shawl', () => paintMantle(BUILD.thin, 26, ashRobe), 0, 25.5, 0);
  parts.sword.add(piece('brand', paintBrand));
  parts.staff = 18;
  // The white sun turns over her open left hand; she sends its fire down the line she has marked.
  parts.gun = hang(parts.handL, piece, 'sun', () => paintFireOrb(3.2, true), 0, -4.8, 0.4);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}

function lordExtras(parts, piece) {
  cinderRig(parts, piece, 'lord', 'banded', 'mask', { plate: 5 });
  const B = BUILD.lord;
  parts.head.scale.setScalar(1.28);
  hangSkirt(parts, piece, 'tassets', 24, 3.6, stoneSkirt, 0);
  parts.pauldron = hang(parts.body, piece, 'crag1', () => paintCrag(1, 8.4, 4, false, 3), B.shoulderX, 26, 0);
  parts.pauldronL = hang(parts.body, piece, 'crag-1', () => paintCrag(-1, 8.4, 4, false, 3), -B.shoulderX, 26, 0);
  // The heart of the mountain in his chest, horns up his spine, and cuffs of spiked rock at wrist and knee.
  hang(parts.body, piece, 'core', () => paintCore(4.6), 0, 17, B.D - 0.4);
  hang(parts.body, piece, 'spine', () => paintSpine(B.D));
  for (const [elbow, knee] of [[parts.elbowL, parts.kneeL], [parts.elbowR, parts.kneeR]]) {
    hang(elbow, piece, 'cuff', () => paintSpikeRing(B.arm * 0.95, 6, 4.6, CRUST, OBS, true), 0, -8.6, 0);
    hang(knee, piece, 'greave', () => paintSpikeRing(B.leg * 0.92, 5, 3.4, CRUST, OBS, true), 0, -1, 0);
  }
  parts.flames.push(parts.pauldron, parts.pauldronL);
  parts.sword.add(piece('maul', () => paintMaul(42, 7.4, { spikes: true, iron: false })));
  parts.shouldered = true;
  // The ball of molten rock he scoops out of the floor: hidden until he does (src/entities/areaBossAI.js moves it).
  parts.boulder = hang(parts.hip.parent, piece, 'meteor', () => paintMeteor(7));
  parts.boulder.visible = false;
}
