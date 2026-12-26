import * as THREE from 'three';
import { hash3, mix, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';
import { SOBEK as C } from '../data/sobekar.js';

/**
 * Sobekar, the River King, a giant spinosaurus: a long, low crocodile skull with a notch behind its tip and a rosette of teeth at the end, a crest over
 * the eyes, an S of a neck with a throat pouch, a deep body carried level over two great hind legs, long arms with
 * three clawed fingers and a hooked thumb claw as long as a sword, a sail of skin on spines taller than a hunter down
 * his whole back, and a deep paddle of a tail with a fin along it. Slate-green hide banded dark, pale ochre belly,
 * the sail flushing from slate through orange to a blood-red rim, barred in dark blue with pale eyespots.
 *
 * Like the bear and the demons, one master grid is sculpted and cut at the joints: the head and jaw from a fine grid,
 * the rest from a coarser one. Design units are SAUR_UNIT world units; +z forward, +y up, x > 0 is its left.
 */
export const SAUR_UNIT = 0.03;
/** Sobekar stands this many times the sculpt's size: eighteen strides from snout to tail. */
export const SOBEKAR_SCALE = 2.2;

const ramp = (stops, n = 10) =>
  Array.from({ length: n }, (_, i) => {
    const f = (i / (n - 1)) * (stops.length - 1);
    const j = Math.min(stops.length - 2, Math.floor(f));
    return mix(stops[j], stops[j + 1], f - j);
  });
const h = (x, y, z, s = 0) => hash3(Math.floor(x * 3), Math.floor(y * 3), Math.floor(z * 3), s);
const at = (arr, t) => arr[clamp(Math.round(t * (arr.length - 1)), 0, arr.length - 1)];

/** Marker colours: the paint pass turns them into lit skin, feather and scale. */
const SKIN = 0x010203;
const FEATHER = 0x010204;
const BARE = 0x010205;

const TOOTH = [C.toothLo, C.tooth, C.toothHi];
const CLAW = [C.clawLo, C.claw, C.clawHi];

/**
 * How lit a surface cell is, from the shape round it: hollows and creases fall dark, swells catch the light.
 * Returns [level 0..1, up -1..1] where `up` is how far the surface faces the sky.
 */
function lit(R, gx, gy, gz, rad = 2) {
  let n = 0;
  let ny = 0;
  for (let dz = -rad; dz <= rad; dz++)
    for (let dy = -rad; dy <= rad; dy++)
      for (let dx = -rad; dx <= rad; dx++) {
        if (!R.has(gx + dx, gy + dy, gz + dz)) continue;
        n++;
        ny -= dy;
      }
  const full = (rad * 2 + 1) ** 3;
  const occ = n / full;
  const up = clamp(ny / (full * 0.24), -1, 1);
  return [0.5 + (0.5 - occ) * 2.4 + up * 0.14, up];
}

/* ================================== Sobekar ================================== */

const S_BODY_K = 1.15;
const S_HEAD_K = 2.2;

const HIP = [62, 0];
const NECK1 = [63, 52];
const NECK2 = [72, 66];
const HEADP = [80.5, 82];
const JAWP = [76.5, 88];
const SHOULDER = [51, 45];
const ELBOW = [36, 39];
const WRIST = [25.5, 51];
const KNEE = [35, 13];
const ANKLE = [15, -5];
const FOOT = [4.2, 4];
/** Tail joints along -z, the last the tip. */
export const SOBEK_TAIL_Z = [-12, -36, -60, -84, -108, -130, -154];
const TAIL_Y = (z) => 61 - Math.min(1, (-z - 12) / 60) * 5;
const TAIL_R = (z) => {
  const t = clamp((-z - 12) / 142, 0, 1);
  return 13.5 * (1 - t) ** 1.25 + 1.6;
};
const SAIL_Z0 = -26;
const SAIL_Z1 = 55;
/** Height of the sail over the back at z. */
function sailH(z) {
  const t = (z - SAIL_Z0) / (SAIL_Z1 - SAIL_Z0);
  if (t <= 0 || t >= 1) return 0;
  const dip = 1 - 0.15 * Math.exp(-(((t - 0.46) / 0.1) ** 2));
  return 52 * Math.sin(Math.PI * t) ** 0.55 * dip;
}
const BACK_Y = (z) => 75 - Math.max(0, z - 30) * 0.12;

const HIDE = ramp([C.hideLo, C.hide, C.hideMid, C.hideHi, C.hidePale], 10);
const BANDS = ramp([C.band, C.bandHi, C.hide], 10);
const BELLY = ramp([C.bellyLo, C.belly, C.bellyHi], 10);
const THROAT = ramp([C.bellyLo, C.throat, C.throatHi], 10);
const SAIL = ramp([C.sailRoot, C.sailLo, C.sail, C.sailMid, C.sailHi], 24);

/** The sail's colour at height fraction f (0 root, 1 rim) and z along the back. */
function sailCol(z, f, x, y) {
  const ray = Math.abs(((z + 300) % 6) - 3);
  if (f > 0.93) return ray < 1 ? C.sailSpine : mix(C.sailRim, C.sailHi, h(z, y, x, 41) * 0.25);
  // Eyespots: a pale disc ringed dark, four of them along the middle of the sail.
  for (const ez of [-8, 9, 26, 42]) {
    const d = Math.hypot((z - ez) / 3.6, (f - 0.62) * 9);
    if (d < 0.55) return C.sailSpot;
    if (d < 1) return C.sailBar;
  }
  if (f > 0.3 && f < 0.86 && Math.sin(z * 0.62 + f * 9) > 0.72) return mix(C.sailBar, C.sailBarHi, h(z, y, x, 42));
  let c = at(SAIL, clamp(f * 1.05 + (h(z, y, x, 43) - 0.5) * 0.08, 0, 1));
  // The spines show through the skin as darker rays, strongest at the root.
  if (ray < 0.75) c = mix(c, C.sailSpine, 0.75 - f * 0.5);
  return c;
}

function sculptSobekar(K, headOnly) {
  const R = headOnly ? new Rig(-14, 56, 60, 14, 98, 133, K) : new Rig(-34, -2, -158, 34, 134, 133, K);
  const tooth = (x, y, z, len, lean = 0, r = 0.8) => R.cap([x, y, z], [x * 0.94, y - len, z + lean], r, 0.16, (_x, _y, _z, t) => at(TOOTH, 1 - t * 0.9 + 0.1), [1, 1, 1]);

  if (!headOnly) {
    /* -------------------------------- torso -------------------------------- */
    R.own('body');
    R.ell([0, 62, -3], [13.5, 15.5, 17], SKIN);
    R.cap([0, 59, 2], [0, 57, 34], 15.5, 16.5, SKIN, [0.84, 1, 1]);
    R.ell([0, 57.5, 40], [13.2, 16.5, 14], SKIN);
    R.ell([0, 59, 49], [11.4, 13.5, 9], SKIN);
    // The keel of the back the sail stands on.
    R.cap([0, 73, -20], [0, 70.5, 52], 5.5, 4.6, SKIN, [1, 1, 1]);
    // Shoulder blades and haunches.
    for (const s of [-1, 1]) {
      R.ell([s * 10.5, 56, 44], [5.2, 9, 8], SKIN);
      R.ell([s * 10.5, 61, -1], [6.4, 11, 12], SKIN);
    }
    // Scutes: two rows of bony studs along the back, either side of the sail.
    for (let z = -24; z <= 52; z += 4.6) for (const s of [-1, 1]) R.ell([s * (5.6 + Math.sin(z * 0.3) * 0.4), BACK_Y(z) - 1.6, z], [1.7, 1.5, 2], (x, y) => (y > BACK_Y(z) - 1.4 ? C.scuteHi : C.scute));

    /* --------------------------------- sail -------------------------------- */
    R.own('sail');
    const step = 1 / K;
    for (let z = SAIL_Z0; z <= SAIL_Z1; z += step) {
      const hh = sailH(z);
      if (hh < 1) continue;
      const spine = Math.max(0, Math.cos(((z + 300) % 6 - 3) * (Math.PI / 3))) ** 4;
      const topY = BACK_Y(z) + hh + spine * 2.6;
      const y0 = BACK_Y(z) - 2;
      for (let y = y0; y <= topY; y += step) {
        const f = clamp((y - BACK_Y(z)) / hh, 0, 1.05);
        // Thicker at the root where it meets the back, a single skin at the rim.
        const half = f < 0.12 ? 2 : f < 0.5 ? 1 : 1;
        for (let k = -half; k <= half; k++) {
          if (f > 0.5 && Math.abs(k) === 1 && ((z + 300) % 6) > 1.6 && ((z + 300) % 6) < 4.4 && f < 0.96) {
            // Between the spines the skin is one cell thinner, so each spine stands proud of it.
            if (K < 1.5) continue;
          }
          R.set(k * step, y, z, f < 0.06 ? C.hide : sailCol(z, f, k, y));
        }
      }
    }

    /* --------------------------------- neck -------------------------------- */
    R.own('neck1');
    R.cap([0, NECK1[0] - 2, NECK1[1] - 4], [0, NECK2[0], NECK2[1]], 10.5, 8.4, SKIN, [0.86, 1, 1]);
    R.cap([0, 71, 50], [0, 78, 64], 3.4, 2.6, (x, y) => (y > 76 ? C.scuteHi : C.scute));
  }
  R.own('neck2');
  R.cap([0, NECK2[0], NECK2[1]], [0, HEADP[0], HEADP[1] + 1], 8.4, 6.6, SKIN, [0.84, 1, 1]);
  // The throat pouch.
  R.ell([0, 70.5, 75], [5, 5.2, 8.5], BARE);

  /* --------------------------------- head -------------------------------- */
  R.own('head');
  R.ell([0, 81.5, 88], [7.2, 6.8, 8.5], SKIN);
  // The long snout, pinched behind its tip, then the rosette.
  R.cap([0, 80.2, 92], [0, 78.6, 113], 5.6, 3.3, SKIN, [1, 0.72, 1]);
  R.cap([0, 78.6, 113], [0, 78.2, 119], 3.3, 3.0, SKIN, [1, 0.72, 1]);
  R.ell([0, 78.2, 123.5], [4.5, 2.7, 5], SKIN);
  // The crest over the eyes and the ridges that run from it down the snout.
  R.cap([0, 87, 88], [0, 85.4, 99], 2.5, 1.4, (x, y) => (y > 88.6 ? C.scuteHi : SKIN), [0.5, 1, 1]);
  for (const s of [-1, 1]) {
    R.cap([s * 5.2, 86.4, 88], [s * 4.4, 84.4, 97], 2.1, 1.3, SKIN);
    R.cap([s * 3.2, 82.6, 98], [s * 2.2, 80.6, 112], 1.2, 0.8, SKIN);
    // Cheek and jaw hinge.
    R.ell([s * 5.6, 78.5, 87], [2.6, 4, 4.5], SKIN);
  }
  // Eyes: amber, slit, under the brow.
  for (const s of [-1, 1]) {
    R.ell([s * 5.9, 83.5, 93.2], [1.0, 1.05, 1.45], (x, y, z) => (Math.abs(z - 93.2) < 0.3 ? C.pupil : y > 83.8 ? C.eyeHi : C.eye), true);
    R.cap([s * 5.6, 85, 91.4], [s * 5.4, 84.7, 95.4], 1.25, 0.9, SKIN);
    // Nostrils, set well back from the tip as his kind's are.
    R.ell([s * 3.1, 81.6, 107], [0.7, 0.6, 1.2], C.band);
  }
  // Upper teeth: conical, set outside the lower jaw as a crocodile's are; the rosette's are the longest.
  const half = (z) => (z < 113 ? 5.4 - ((z - 92) / 21) * 2.2 : z < 119 ? 3.2 : 4.2 - Math.abs(z - 123.5) * 0.25);
  for (let z = 94; z <= 127; z += 2.3) {
    const w = half(z) - 0.5;
    const len = z > 119 ? 4.6 - Math.abs(z - 123.5) * 0.3 : z > 112 ? 2.2 : 3 + Math.sin(z * 1.7) * 0.7;
    const y = 78.9 - ((z - 92) / 35) * 2.2 - (z > 119 ? 0.2 : 0);
    for (const s of [-1, 1]) tooth(s * w, y - 1.2, z, len, 0.5, z > 119 ? 0.95 : 0.8);
  }
  for (const x of [-1.6, 1.6]) tooth(x, 76.4, 127.6, 4.4, 0.8, 0.9);

  /* ---------------------------------- jaw -------------------------------- */
  R.own('jaw');
  R.cap([0, 74.8, 88], [0, 73.2, 113], 4.6, 2.6, SKIN, [1, 0.62, 1]);
  R.cap([0, 73.2, 113], [0, 73, 119], 2.6, 2.4, SKIN, [1, 0.62, 1]);
  R.ell([0, 73, 122.5], [3.6, 1.9, 4.2], SKIN);
  // Gum and tongue.
  R.cap([0, 76, 90], [0, 74.2, 118], 2.4, 1.2, (x, y, z) => (Math.abs(x) < 1.1 && z < 112 ? C.tongue : C.gum), [1, 0.5, 1]);
  for (let z = 95; z <= 125; z += 2.6) {
    const w = (z < 113 ? 4.3 - ((z - 88) / 25) * 1.9 : z < 119 ? 2.3 : 3.3 - Math.abs(z - 122.5) * 0.25) - 0.45;
    const len = z > 119 ? 3.6 : 2.4 + Math.sin(z * 2.1) * 0.5;
    const y = 75.8 - ((z - 88) / 34) * 1.7;
    for (const s of [-1, 1]) R.cap([s * w, y, z], [s * w * 0.96, y + len, z + 0.3], 0.7, 0.15, (_x, _y, _z, t) => at(TOOTH, 1 - t * 0.9 + 0.1));
  }

  if (!headOnly) {
    /* --------------------------------- tail -------------------------------- */
    for (let i = 0; i < SOBEK_TAIL_Z.length - 1; i++) {
      R.own('tail' + i);
      const z0 = SOBEK_TAIL_Z[i];
      const z1 = SOBEK_TAIL_Z[i + 1];
      // A paddle: deep and narrow, narrower still toward the tip.
      const sq = 0.62 - i * 0.055;
      R.cap([0, TAIL_Y(z0), z0 + (i ? 0 : 6)], [0, TAIL_Y(z1), z1], TAIL_R(z0), TAIL_R(z1), SKIN, [sq, 1, 1]);
      // The fin along its top and the lower one under it, in the sail's colours.
      const step = 1 / K;
      for (let z = z0; z >= z1; z -= step) {
        const t = clamp((-z - 12) / 142, 0, 1);
        const fin = 4 + 12 * Math.sin(Math.PI * clamp(t * 1.1 + 0.1, 0, 1)) ** 0.8 * (1 - t * 0.35);
        const top = TAIL_Y(z) + TAIL_R(z) - 1;
        const spine = Math.max(0, Math.cos(((z + 300) % 6 - 3) * (Math.PI / 3))) ** 4;
        for (let y = top; y <= top + fin + spine * 1.6; y += step) {
          const f = clamp((y - top) / fin, 0, 1.05);
          for (let k = -1; k <= 1; k++) if (k === 0 || f < 0.35) R.set(k * step, y, z, f < 0.1 ? C.hide : sailCol(z, 0.25 + f * 0.75, k, y));
        }
        const under = fin * 0.16;
        const bot = TAIL_Y(z) - TAIL_R(z) + 1;
        for (let y = bot; y >= bot - under; y -= step) R.set(0, y, z, C.bellyLo);
      }
    }

    /* --------------------------------- arms -------------------------------- */
    for (const s of [-1, 1]) {
      const nm = s > 0 ? 'L' : 'R';
      const ex = s * 15;
      R.own('u' + nm);
      R.ell([s * 12.5, SHOULDER[0], SHOULDER[1]], [5, 5.6, 5.4], SKIN);
      R.cap([s * 12.5, SHOULDER[0], SHOULDER[1]], [ex, ELBOW[0], ELBOW[1]], 5, 4.1, SKIN);
      R.own('f' + nm);
      R.cap([ex, ELBOW[0], ELBOW[1]], [ex, WRIST[0], WRIST[1]], 4.2, 3.1, SKIN);
      R.ell([ex, ELBOW[0] - 0.5, ELBOW[1] - 2], [3, 3, 3], SKIN);
      R.own('h' + nm);
      R.ell([ex, WRIST[0] - 1.4, WRIST[1] + 2.6], [3.6, 2.6, 4], SKIN);
      // Two long fingers, hooked claws at their ends.
      for (const [dx, len] of [[1.9, 1], [-0.4, 1.1]]) {
        const fx = ex + s * dx;
        R.cap([fx, WRIST[0] - 2, WRIST[1] + 4.5], [fx + s * dx * 0.3, WRIST[0] - 6.5 * len, WRIST[1] + 9.5 * len], 1.7, 1.2, SKIN);
        R.cap([fx + s * dx * 0.3, WRIST[0] - 6.5 * len, WRIST[1] + 9.5 * len], [fx + s * dx * 0.3, WRIST[0] - 12 * len, WRIST[1] + 10.5 * len], 1.3, 0.25, (_x, _y, _z, t) => at(CLAW, t < 0.2 ? 0.3 : t * 0.9));
      }
      // The thumb claw: a hook as long as his forearm, on the inside of the hand.
      const tx = ex - s * 2.6;
      R.cap([tx, WRIST[0] - 1.5, WRIST[1] + 3], [tx - s * 1.2, WRIST[0] - 5, WRIST[1] + 7], 2.1, 1.9, SKIN);
      const hook = [[tx - s * 1.2, WRIST[0] - 5, WRIST[1] + 7], [tx - s * 2, WRIST[0] - 10.5, WRIST[1] + 11.5], [tx - s * 2.3, WRIST[0] - 16.5, WRIST[1] + 12.5], [tx - s * 2.2, WRIST[0] - 21, WRIST[1] + 10]];
      for (let j = 0; j < 3; j++) R.cap(hook[j], hook[j + 1], 2 - j * 0.6, 1.4 - j * 0.6, (x, y, z) => at(CLAW, clamp((WRIST[0] - 4 - y) / 17, 0, 1) * 0.8 + (z > WRIST[1] + 10 ? 0.2 : 0)));
    }

    /* --------------------------------- legs -------------------------------- */
    for (const s of [-1, 1]) {
      const nm = s > 0 ? 'L' : 'R';
      const lx = s * 11.5;
      R.own('t' + nm);
      R.cap([s * 10.5, HIP[0] - 2, HIP[1] + 1], [lx, KNEE[0], KNEE[1]], 12, 8, SKIN, [0.78, 1, 1.15]);
      R.own('s' + nm);
      R.cap([lx, KNEE[0], KNEE[1]], [lx, ANKLE[0], ANKLE[1]], 7.6, 4.8, SKIN, [0.85, 1, 1.15]);
      R.ell([lx, KNEE[0], KNEE[1] + 1.5], [4.6, 4.6, 4.6], SKIN);
      R.own('m' + nm);
      R.cap([lx, ANKLE[0], ANKLE[1]], [lx, FOOT[0], FOOT[1]], 4.8, 4.2, SKIN);
      R.own('ft' + nm);
      R.ell([lx, 3.4, FOOT[1] + 2], [6, 3.4, 6.5], SKIN);
      // Three toes, the skin webbed between them, and the spur behind.
      for (const [dx, len] of [[-4.2, 0.86], [0, 1], [4.2, 0.86]]) {
        const tx = lx + dx * 1.15;
        R.cap([lx + dx * 0.5, 2.8, FOOT[1] + 4], [tx, 2.1, FOOT[1] + 15 * len], 3, 2.1, SKIN);
        R.cap([tx, 2.4, FOOT[1] + 15 * len], [tx + dx * 0.06, 0.5, FOOT[1] + 22 * len], 2, 0.3, (_x, _y, _z, t) => at(CLAW, t < 0.2 ? 0.3 : t * 0.9));
      }
      R.cap([lx - 2.4, 1.2, FOOT[1] + 8], [lx + 2.4, 1.2, FOOT[1] + 12], 3, 3, BARE, [1, 0.28, 1]);
      R.cap([lx, 3, FOOT[1] - 1], [lx - s * 1.5, 1.2, FOOT[1] - 6.5], 1.6, 0.4, (_x, _y, _z, t) => (t > 0.5 ? at(CLAW, t) : SKIN));
    }
  }

  /* --------------------------------- skin -------------------------------- */
  // Light the hide from its own shape, lay the dark bands across the back, turn everything that faces the ground to
  // pale belly, and break it all up into scales.
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (c !== SKIN && c !== BARE) return null;
    if (!R.exposed(gx, gy, gz)) return C.hide;
    let [lvl, up] = lit(R, gx, gy, gz);
    lvl += (smooth2(x * 0.3 + y * 0.2, z * 0.3 - y * 0.15, 17) - 0.5) * 0.16 + (h(x, y, z, 18) - 0.5) * 0.12;
    // Scales: a net of darker seams.
    const seam = (gx + (gy >> 1) + gz * 2) % 4 === 0 || (gy + gz) % 5 === 0;
    if (seam) lvl -= 0.07;
    if (c === BARE) return at(id.startsWith('ft') ? BELLY : THROAT, clamp(lvl, 0, 1));
    const limb = 'ufhtsm'.includes(id[0]) && !id.startsWith('tail') && id !== 'head';
    // Belly: what faces down on the trunk, neck, tail and jaw; the inside of the limbs is a shade paler.
    const down = clamp((-up - 0.12) / 0.3, 0, 1);
    if (!limb && down > 0.55) return at(id === 'jaw' || id.startsWith('neck') ? THROAT : BELLY, clamp(lvl + 0.1, 0, 1));
    // Bands across the back and down the flanks, breaking up toward the belly; rings on the tail and limbs.
    const wob = Math.sin(y * 0.16 + z * 0.05) * 1.6;
    const band = Math.sin(z * 0.3 + wob + Math.abs(x) * 0.05);
    const high = id.startsWith('tail') || limb ? 1 : clamp(up * 1.3 + 0.75, 0, 1);
    if (band > 0.62 - high * 0.25 && high > 0.25 && id !== 'head' && id !== 'jaw') return at(BANDS, clamp(lvl * 0.9, 0, 1));
    // A pale blaze where flank meets belly.
    if (!limb && down > 0.2) return mix(at(HIDE, clamp(lvl, 0, 1)), at(BELLY, clamp(lvl, 0, 1)), down);
    // Old scars on the left flank and across the snout.
    if (id === 'body' && x > 8 && Math.abs((y - 52) - (z - 18) * 0.55) < 0.7 && z > 8 && z < 30) return C.scar;
    if (id === 'body' && x > 8 && Math.abs((y - 58) - (z - 22) * 0.55) < 0.6 && z > 12 && z < 34) return C.scar;
    if (id === 'head' && Math.abs((z - 104) - x * 0.9) < 0.45 && y > 80 && x > -3.4) return C.scar;
    return at(HIDE, clamp(lvl, 0, 1));
  });
  return R;
}

function sobekarSpec() {
  const out = [
    { id: 'body', parent: null, pivot: [0, HIP[0], HIP[1]] },
    { id: 'sail', parent: 'body', pivot: [0, 74, 14] },
    { id: 'neck1', parent: 'body', pivot: [0, NECK1[0], NECK1[1]] },
    { id: 'neck2', parent: 'neck1', pivot: [0, NECK2[0], NECK2[1]] },
    { id: 'head', parent: 'neck2', pivot: [0, HEADP[0], HEADP[1]] },
    { id: 'jaw', parent: 'head', pivot: [0, JAWP[0], JAWP[1]] },
  ];
  for (let i = 0; i < SOBEK_TAIL_Z.length - 1; i++) out.push({ id: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'body', pivot: [0, TAIL_Y(SOBEK_TAIL_Z[i]), SOBEK_TAIL_Z[i]] });
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    out.push({ id: 'u' + nm, parent: 'body', pivot: [s * 12.5, SHOULDER[0], SHOULDER[1]] });
    out.push({ id: 'f' + nm, parent: 'u' + nm, pivot: [s * 15, ELBOW[0], ELBOW[1]] });
    out.push({ id: 'h' + nm, parent: 'f' + nm, pivot: [s * 15, WRIST[0], WRIST[1]] });
    out.push({ id: 't' + nm, parent: 'body', pivot: [s * 10.5, HIP[0] - 2, HIP[1] + 1] });
    out.push({ id: 's' + nm, parent: 't' + nm, pivot: [s * 11.5, KNEE[0], KNEE[1]] });
    out.push({ id: 'm' + nm, parent: 's' + nm, pivot: [s * 11.5, ANKLE[0], ANKLE[1]] });
    out.push({ id: 'ft' + nm, parent: 'm' + nm, pivot: [s * 11.5, FOOT[0], FOOT[1]] });
  }
  return out;
}

const FINE = ['head', 'jaw'];
const kinds = {};

/** Hip height in world units at scale 1, for the walk. */
export const SOBEK_HIP = HIP[0] * SAUR_UNIT;

export function buildSobekar() {
  if (!kinds.sobekar) {
    const SPEC = sobekarSpec();
    const opts = { greedy: true, innerDepth: 3, inner: C.hideLo };
    const fine = (p) => FINE.includes(p.id);
    const body = makeKind(sculptSobekar(S_BODY_K, false), SPEC.filter((p) => !fine(p)), SAUR_UNIT, opts);
    const face = makeKind(sculptSobekar(S_HEAD_K, true), SPEC.filter(fine), SAUR_UNIT, opts);
    kinds.sobekar = { spec: SPEC, geos: { ...body.geos, ...face.geos }, size: SAUR_UNIT, tris: body.tris + face.tris };
  }
  const kind = kinds.sobekar;
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat);
  // The sail has a material of its own, so it can burn when he is enraged without lighting the rest of him.
  const sailMat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), side: THREE.DoubleSide });
  g.sail.traverse((o) => {
    if (o.isMesh && o.material === mat) o.material = sailMat;
  });
  const limb = (nm, side) => ({
    arm: { up: g['u' + nm], fore: g['f' + nm], hand: g['h' + nm], side },
    leg: { up: g['t' + nm], shin: g['s' + nm], meta: g['m' + nm], foot: g['ft' + nm], side },
  });
  const L = limb('L', 1);
  const Rt = limb('R', -1);
  const parts = {
    body: g.body, sail: g.sail, neck: [g.neck1, g.neck2], head: g.head, jaw: g.jaw,
    tail: SOBEK_TAIL_Z.slice(0, -1).map((_, i) => g['tail' + i]),
    arms: [L.arm, Rt.arm], legs: [L.leg, Rt.leg],
  };
  return { root, mat, sailMat, parts, tris: kind.tris };
}
