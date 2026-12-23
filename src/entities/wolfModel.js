import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * Timberfang Wolf. One master grid is sculpted and painted as a grey timber wolf: a charcoal
 * saddle down the back, grizzled grey flanks warming to tawny on the legs and behind the ears,
 * cream throat, belly, inner legs and muzzle, a shaggy ruff round the neck and shoulders, and a
 * bushy tail carried low with a black tip. Then it is cut at the joints like the tiger.
 * Design units are WOLF.S world units; +z forward, +y up, x > 0 is the wolf's left.
 */
export const WOLF = {
  S: 0.03,
  saddle: 0x34322f,
  saddleHi: 0x4d4a45,
  grey: 0x8c8780,
  greyHi: 0xaaa399,
  greyLo: 0x6c6862,
  tawny: 0xa8875e,
  tawnyLo: 0x86694a,
  cream: 0xe8dfcf,
  creamLo: 0xc8bca8,
  black: 0x151311,
  lip: 0x2a2421,
  nose: 0x1b1816,
  eye: 0xe9a21a,
  eyeHi: 0xffd860,
  tooth: 0xf2ead6,
  pink: 0x8e3440,
  pinkHi: 0xbf5662,
  claw: 0x2a2622,
};
const C = WOLF;
const K = 0.9;
const h = (x, y, z, s = 0) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);
/** Guard hairs: long thin streaks running down and back, so the coat reads as fur, not felt. */
const streak = (x, y, z, s) => hash3(Math.floor(x * 0.9), Math.floor(y * 0.3), Math.floor(z * 0.55), s);

const cream = (x, y, z, lo = 0) => jitter(lo ? C.creamLo : C.cream, 0.035, h(x, y, z, 5));
const ink = (x, y, z) => jitter(C.black, 0.2, h(x, y, z, 6));

/** Grizzled grey: the agouti banding of a wolf's guard hairs, lighter tips over darker roots. */
function grizzle(x, y, z, tone) {
  const s = streak(x, y, z, 3);
  const base = mix(C.greyLo, C.greyHi, clamp(tone * 0.7 + s * 0.45, 0, 1));
  return jitter(s > 0.86 ? shade(base, 0.72) : s < 0.1 ? C.cream : base, 0.04, h(x, y, z, 4));
}

function saddle(x, y, z) {
  const s = streak(x, y, z, 7);
  return jitter(s > 0.7 ? C.saddleHi : s < 0.12 ? C.greyLo : C.saddle, 0.05, h(x, y, z, 8));
}

/** Back line height along the body (design units): high at the withers, dipping at the loin. */
const backY = (z) => 46 - clamp((16 - z) * 0.05, 0, 2.4) + (z < -10 ? (z + 10) * 0.08 : 0);

function bodyCoat(x, y, z) {
  const ax = Math.abs(x);
  const tone = smooth2(x * 0.12 + z * 0.1, y * 0.15, 7);
  // Pale underside: throat, chest and the tucked belly.
  const belly = 31.5 + clamp((z - 8) * 0.25, -1.5, 4) + (smooth2(z * 0.2, 3, 9) - 0.5) * 2.5;
  if (y < belly) return cream(x, y, z, y < belly - 3 ? 1 : 0);
  if (y < belly + 1.6 && h(x, y, z, 10) < 0.5) return cream(x, y, z, 0);
  // Charcoal saddle over the back, ragged at its edge.
  const top = backY(z);
  const saddleTo = top - 6.5 - ax * 0.35 + (smooth2(z * 0.22, x * 0.2, 11) - 0.5) * 3.5;
  if (y > saddleTo && z < 22) return saddle(x, y, z);
  if (y > saddleTo - 1.4 && z < 22 && h(x, y, z, 12) < 0.45) return saddle(x, y, z);
  // Flanks warm toward tawny low down at the shoulder and thigh.
  if (y < belly + 6 && (z > 6 || z < -12) && streak(x, y, z, 13) < 0.55) return jitter(C.tawny, 0.05, h(x, y, z, 14));
  return grizzle(x, y, z, tone);
}

function legCoat(x, y, z, s, cx, front) {
  const inner = s * x < cx - 2.2;
  if (inner || y < 7) return cream(x, y, z, y < 4 ? 0 : 1);
  // A dark pencil stripe down the front of the foreleg, as timber wolves have.
  if (front && z > 15.6 && y < 22 && y > 8 && h(x, y, z, 15) < 0.85) return jitter(C.tawnyLo, 0.05, h(x, y, z, 16));
  if (y > 22) return grizzle(x, y, z, 0.45);
  return jitter(streak(x, y, z, 17) < 0.6 ? C.tawny : C.grey, 0.05, h(x, y, z, 18));
}

function headCoat(x, y, z) {
  const ax = Math.abs(x);
  // Pale mask: cheeks, the sides of the muzzle and the brow spots.
  if (z > 44 && y < 43.2) return cream(x, y, z, 0);
  if (ax > 4.6 && y < 44.5 && z > 32) return cream(x, y, z, ax > 6.2 ? 1 : 0);
  if (z > 38 && z < 42 && ax > 1.6 && ax < 4.4 && y > 47.6 && y < 49) return cream(x, y, z, 0);
  // Darker bridge of the nose and crown.
  if (z > 41 && ax < 2.2 && y > 44) return jitter(mix(C.saddleHi, C.grey, clamp((z - 41) / 12, 0, 1)), 0.05, h(x, y, z, 19));
  if (y > 49 && ax < 4) return saddle(x, y, z);
  return grizzle(x, y, z, 0.55 + smooth2(x * 0.2, z * 0.2, 20) * 0.3);
}

function tailCoat(x, y, z, tipFrom) {
  if (y < tipFrom) return ink(x, y, z);
  // A dark saddle over the root, a dark streak down the top, grizzled grey elsewhere.
  if (z > -30 && y > 40) return saddle(x, y, z);
  if (Math.abs(x) < 1.6 && y > 41.5 + (z + 24) * 1.1 + 1.5 && h(x, y, z, 21) < 0.7) return saddle(x, y, z);
  return grizzle(x, y, z, 0.5);
}

/** Leaves a ragged outer shell so ruff, britches and tail read as shaggy fur. */
const rough = (fn, thr, cut, seed) => (x, y, z, t, u) => (u > cut && h(x, y, z, seed) < thr ? null : fn(x, y, z));

function sculpt(snow = false) {
  const R = new Rig(-15, 0, -52, 15, 62, 58, snow ? 1.12 : K);

  // Deep narrow chest, tucked waist, lean hips: built for running all night.
  R.own('chest');
  R.ell([0, 36.5, 12], [8.6, 11.4, 12.5], bodyCoat);
  R.ell([0, 40.5, 15.5], [10.4, 10.6, 9.5], rough(bodyCoat, 0.45, 0.82, 22)); // shoulder ruff
  R.ell([0, 38.4, -3], [7.4, 8.4, 12.5], bodyCoat);
  R.cap([0, 44.2, 18], [0, 42.8, -20], 4.6, 4.4, bodyCoat, [1.2, 0.9, 1]);
  R.ell([0, 38.4, -16], [8.4, 9.2, 9.6], bodyCoat);
  for (const s of [-1, 1]) R.ell([s * 6.6, 34.5, -18], [4.6, 9.4, 8.4], rough(bodyCoat, 0.4, 0.84, 23)); // britches
  R.reown('chest', 'hips', (x, y, z) => z < 1);

  R.own('neck');
  R.cap([0, 40, 19], [0, 44, 29.5], 9.4, 7.2, rough(bodyCoat, 0.42, 0.78, 24));
  for (const s of [-1, 1]) R.ell([s * 4.6, 38.5, 24], [5.2, 7.4, 6], rough((x, y, z) => (y < 37 ? cream(x, y, z, 0) : grizzle(x, y, z, 0.6)), 0.4, 0.75, 25));

  R.own('head');
  R.ell([0, 45.6, 35.5], [6.8, 6.2, 7], headCoat);
  for (const s of [-1, 1]) {
    R.ell([s * 5.4, 42.8, 34.5], [3.4, 4.2, 5.2], rough(headCoat, 0.4, 0.8, 26));
    R.ell([s * 2.9, 48, 39.4], [2.6, 1.5, 2.8], headCoat);
  }
  R.cap([0, 45.4, 39.5], [0, 43.4, 51.5], 3.7, 2.5, headCoat, [1, 0.86, 1]);
  R.ell([0, 43.6, 52.4], [1.9, 1.5, 1.5], (x, y, z, t, u) => (u > 0.6 ? C.nose : shade(C.nose, 1.4)));
  R.ell([0, 44.6, 52.9], [0.9, 0.4, 0.5], () => 0x3a3632);
  for (const s of [-1, 1]) {
    // Lip line and upper fangs.
    R.cap([s * 2.6, 42.2, 41], [s * 1.8, 41.6, 51.4], 0.6, 0.5, () => C.lip);
    R.cap([s * 2.1, 41.6, 49.4], [s * 2.2, 39.2, 49.8], 0.9, 0.25, () => C.tooth);
    for (let k = 0; k < 3; k++) R.cap([s * (0.6 + k * 0.5), 41.4, 51.4], [s * (0.6 + k * 0.5), 40.4, 51.4], 0.45, 0.25, () => C.tooth);
    // Almond amber eyes set at a slant under a dark brow, with the dark tear line below.
    R.stamp([s * 3.9, 46.4, 41.4], [2.3, 1.6, 1.9], () => C.black, true);
    R.stamp([s * 4.0, 46.5, 41.8], [1.6, 1.05, 1.4], (x, y, z, u) => (u > 0.5 ? C.eye : C.eyeHi), true, true);
    R.stamp([s * 4.25, 46.5, 42.4], [0.55, 0.9, 0.8], () => C.black, true, false);
    R.stamp([s * 4.4, 44.9, 42.6], [0.7, 1.4, 1.2], () => C.lip, true);
  }

  for (const s of [-1, 1]) {
    R.own('ear' + (s > 0 ? 'L' : 'R'));
    // Tall pointed ears: grizzled backs with a tawny rim, pale fur inside.
    R.cap([s * 4.6, 49.2, 33.4], [s * 5.8, 57, 32.6], 3.7, 0.5, (x, y, z, t, u) => {
      if (t > 0.82) return ink(x, y, z);
      if (z > 33.6 && u < 0.62) return t > 0.6 ? jitter(C.greyLo, 0.05, h(x, y, z, 26)) : cream(x, y, z, 1);
      return u > 0.78 ? jitter(C.tawny, 0.05, h(x, y, z, 27)) : saddle(x, y, z);
    }, [1, 1, 0.5]);
  }

  R.own('jaw');
  R.cap([0, 41, 37.5], [0, 40.6, 50.4], 3.1, 2.1, (x, y, z) => cream(x, y, z, 0), [1, 0.62, 1]);
  for (const s of [-1, 1]) {
    R.cap([s * 1.9, 41.2, 48.6], [s * 2.0, 43.2, 48.8], 0.8, 0.22, () => C.tooth);
    for (let k = 0; k < 3; k++) R.cap([s * (1.2 + k * 0.4), 41.2, 46 - k * 2.4], [s * (1.2 + k * 0.4), 42.2, 46 - k * 2.4], 0.4, 0.2, () => C.tooth);
  }
  // Inside the mouth: a pink tongue on the jaw, black lip edges, and a dark palate on the head above it.
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id !== 'jaw' || c === C.tooth || R.has(gx, gy + 1, gz)) return null;
    if (Math.abs(x) < 1.3) return C.pinkHi;
    return Math.abs(x) < 2.1 ? C.pink : C.lip;
  });
  R.paint((x, y, z, c, id, gx, gy, gz) => (id === 'head' && c !== C.tooth && z > 38 && z < 52 && Math.abs(x) < 3 && y < 43 && !R.has(gx, gy - 1, gz) ? (Math.abs(x) < 1.6 ? 0x5a2228 : C.lip) : null));

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('fU' + nm);
    R.cap([s * 6.2, 34, 15], [s * 6.4, 22, 14], 5.4, 3.7, (x, y, z) => legCoat(x, y, z, s, 6.4, true));
    R.own('fM' + nm);
    R.cap([s * 6.4, 22, 14], [s * 6.4, 9, 15.6], 3.5, 2.5, (x, y, z) => legCoat(x, y, z, s, 6.4, true));
    R.own('fP' + nm);
    R.cap([s * 6.4, 9, 15.6], [s * 6.4, 3.4, 17], 2.5, 2.4, (x, y, z) => legCoat(x, y, z, s, 6.4, true));
    R.ell([s * 6.4, 2.3, 18.6], [3, 2.3, 3.8], (x, y, z, t, u) => cream(x, y, z, u > 0.8 ? 1 : 0));
    for (let k = -1; k <= 1; k++) R.cap([s * 6.4 + k * 1.5, 1.3, 21.6], [s * 6.4 + k * 1.6, 0.6, 23.2], 0.8, 0.3, () => C.claw);

    R.own('hU' + nm);
    R.cap([s * 6.6, 36, -17], [s * 7.1, 24, -10], 7, 4.2, (x, y, z) => legCoat(x, y, z, s, 6.8, false), [0.9, 1, 1]);
    R.own('hM' + nm);
    R.cap([s * 7.1, 24, -10], [s * 6.6, 12, -21], 3.6, 2.5, (x, y, z) => legCoat(x, y, z, s, 6.8, false));
    R.own('hP' + nm);
    R.cap([s * 6.6, 12, -21], [s * 6.4, 4, -19.6], 2.5, 2.4, (x, y, z) => legCoat(x, y, z, s, 6.8, false));
    R.ell([s * 6.4, 2.3, -17.4], [2.9, 2.3, 3.6], (x, y, z, t, u) => cream(x, y, z, u > 0.8 ? 1 : 0));
    for (let k = -1; k <= 1; k++) R.cap([s * 6.4 + k * 1.5, 1.3, -14.6], [s * 6.4 + k * 1.6, 0.6, -13], 0.8, 0.3, () => C.claw);
  }

  // A brush of a tail carried low, thickening before it tapers to a black tip.
  R.own('tail1');
  R.cap([0, 41.5, -24], [0, 36, -32.5], 3.4, 4.4, rough((x, y, z) => tailCoat(x, y, z, -99), 0.4, 0.82, 28));
  R.own('tail2');
  R.cap([0, 36, -32.5], [0, 29, -38.5], 4.4, 4.7, rough((x, y, z) => tailCoat(x, y, z, -99), 0.42, 0.8, 29));
  R.own('tail3');
  R.cap([0, 29, -38.5], [0, 21.5, -42], 4.7, 1.4, rough((x, y, z) => tailCoat(x, y, z, 24.5), 0.42, 0.8, 30));

  if (snow) {
    // Layer the ruff over the shoulder, keeping each lock on its moving joint.
    for (const s of [-1, 1]) {
      R.own('chest');
      for (let j = 0; j < 6; j++) {
        const y = 47 - j * 2.7, x = 8 + Math.sin(j * 0.62) * 2;
        R.cap([s * (x - 1), y, 18], [s * (x + 3), y - 4, 9 - j % 2 * 3], 3, 0.35,
          (x, y, z, t) => t > 0.58 ? cream(x, y, z) : saddle(x, y, z));
      }
      R.own('neck');
      for (let j = 0; j < 4; j++) {
        R.cap([s * 6, 47 - j * 3, 26], [s * (11 + j * 0.6), 44 - j * 4, 19], 2.9, 0.24,
          (x, y, z, t) => t < 0.4 ? grizzle(x, y, z, 0.25) : cream(x, y, z));
      }
      R.own('head');
      for (let j = 0; j < 3; j++) {
        R.cap([s * 5, 47 - j * 2, 38], [s * (9 + j), 48 - j * 4, 31], 2.3, 0.2,
          (x, y, z, t) => j === 1 && t < 0.7 ? saddle(x, y, z) : cream(x, y, z));
      }
      R.cap([s * 2.4, 47.4, 42], [s * 6.4, 49, 38], 0.9, 1.25, ink);
      R.cap([s * 2.3, 41.9, 49.6], [s * 2.6, 38, 50.4], 1, 0.23, () => C.tooth);
      R.stamp([s * 4.45, 46.55, 42], [1.65, 1.05, 1.7], () => C.black, true);
      R.stamp([s * 4.65, 46.6, 42.25], [1.45, 0.72, 1.55], () => C.eye, true, true);
    }
  }

  // Light from above: a slight sheen on top surfaces of the back.
  R.paint((x, y, z, c, id, gx, gy, gz) => ((id === 'chest' || id === 'hips' || id === 'neck') && !R.has(gx, gy + 1, gz) && h(x, y, z, 31) < 0.1 ? shade(c, 1.12) : null));
  return R;
}

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 33, 0] },
  { id: 'chest', parent: 'body', pivot: [0, 36, 2] },
  { id: 'neck', parent: 'chest', pivot: [0, 40, 19] },
  { id: 'head', parent: 'neck', pivot: [0, 44, 30] },
  { id: 'jaw', parent: 'head', pivot: [0, 41.2, 37] },
  { id: 'earL', parent: 'head', pivot: [4.4, 49.6, 33.6] },
  { id: 'earR', parent: 'head', pivot: [-4.4, 49.6, 33.6] },
  { id: 'fUL', parent: 'chest', pivot: [6.2, 34, 15] },
  { id: 'fML', parent: 'fUL', pivot: [6.4, 22, 14] },
  { id: 'fPL', parent: 'fML', pivot: [6.4, 9, 15.6] },
  { id: 'fUR', parent: 'chest', pivot: [-6.2, 34, 15] },
  { id: 'fMR', parent: 'fUR', pivot: [-6.4, 22, 14] },
  { id: 'fPR', parent: 'fMR', pivot: [-6.4, 9, 15.6] },
  { id: 'hips', parent: 'body', pivot: [0, 37, 0] },
  { id: 'hUL', parent: 'hips', pivot: [6.6, 36, -17] },
  { id: 'hML', parent: 'hUL', pivot: [7.1, 24, -10] },
  { id: 'hPL', parent: 'hML', pivot: [6.6, 12, -21] },
  { id: 'hUR', parent: 'hips', pivot: [-6.6, 36, -17] },
  { id: 'hMR', parent: 'hUR', pivot: [-7.1, 24, -10] },
  { id: 'hPR', parent: 'hMR', pivot: [-6.6, 12, -21] },
  { id: 'tail1', parent: 'hips', pivot: [0, 41.5, -24] },
  { id: 'tail2', parent: 'tail1', pivot: [0, 36, -32.5] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 29, -38.5] },
];

/** Planar (y, z) joint chains of a front and a hind leg, ending at the pad that touches the ground. */
export const WOLF_CHAINS = {
  front: [[34, 15], [22, 14], [9, 15.6], [0.2, 18.6]],
  hind: [[36, -17], [24, -10], [12, -21], [0.2, -17.4]],
};
export const WOLF_UNIT = C.S;

let kind = null;
export function buildTimberWolf() {
  if (!kind) kind = makeKind(sculpt(), SPEC, C.S);
  return wolfFrom(kind);
}

let iceKind = null;
/**
 * Giant Snow Wolf: the same wolf, grown huge in the cold and coated in white. The timber wolf's coat is
 * re-dyed by how light it is: the dark saddle becomes slate-blue, the grey flanks frost-white, the cream
 * pure snow, with rime glinting blue through it; the amber eyes burn ice-blue.
 */
export function buildGiantSnowWolf() {
  if (!iceKind) {
    iceKind = makeKind(sculpt(true), SPEC, C.S, { greedy: true, ao: 0.72, innerDepth: 2, inner: 0x2c3a4c });
    frostCoat(iceKind);
  }
  return wolfFrom(iceKind);
}

const FROST = {
  dark: new THREE.Color(0x0a162b),
  slate: new THREE.Color(0x294465),
  frost: new THREE.Color(0xd6e6f4),
  snow: new THREE.Color(0xf8fbff),
  rime: new THREE.Color(0x9fd8ff),
  eye: new THREE.Color(0x15eaff),
  eyeHi: new THREE.Color(0xe6fbff),
};

function frostCoat(k) {
  const tmp = new THREE.Color();
  for (const geo of Object.values(k.geos)) {
    if (!geo) continue;
    for (const kk of ['solid', 'glow']) {
      const attr = geo[kk]?.getAttribute('color');
      if (!attr) continue;
      // The copy is this wolf's own, so the timber wolf keeps its coat.
      geo[kk] = geo[kk].clone();
      const col = geo[kk].getAttribute('color');
      for (let v = 0; v < col.count; v++) {
        const r = col.getX(v);
        const g = col.getY(v);
        const b = col.getZ(v);
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (kk === 'glow') tmp.copy(l > 0.5 ? FROST.eyeHi : FROST.eye);
        else if (l < 0.012) tmp.copy(FROST.dark);
        else {
          const t = Math.min(1, Math.max(0, (l - 0.02) / 0.5));
          if (t < 0.35) tmp.copy(FROST.slate).lerp(FROST.frost, (t / 0.35) ** 1.65);
          else tmp.copy(FROST.frost).lerp(FROST.snow, (t - 0.35) / 0.65);
          // Rime in the fur: a blue cast on some of the coat, the same vertices every time.
          if (((v * 2654435761) >>> 0) % 7 === 0) tmp.lerp(FROST.rime, 0.35);
        }
        col.setXYZ(v, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
    }
  }
}

function wolfFrom(k) {
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups } = instantiate(k, mat);
  const g = groups;
  const parts = {
    body: g.body,
    chest: g.chest,
    hips: g.hips,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    ears: [g.earL, g.earR],
    legs: [
      { up: g.fUL, mid: g.fML, paw: g.fPL, front: true },
      { up: g.fUR, mid: g.fMR, paw: g.fPR, front: true },
      { up: g.hUL, mid: g.hML, paw: g.hPL, front: false },
      { up: g.hUR, mid: g.hMR, paw: g.hPR, front: false },
    ],
    tail: [g.tail1, g.tail2, g.tail3],
  };
  return { root, mat, parts, tris: k.tris };
}
