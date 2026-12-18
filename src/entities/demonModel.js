import * as THREE from 'three';
import { hash3, mix, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * The demons of the volcanic wastes: the Lesser Demon and the Greater Demon.
 *
 * Both are one sculpt at two builds. A man-shaped body of red skin over corded muscle, long arms that hang past the
 * thigh and end in black claws as long as the hand, a heavy brow over burning eyes, pointed ears, and two long
 * fangs that hang over the lower lip. Each wrist is locked in an iron shackle, and from each shackle a length of
 * broken chain drags along the ground behind it. The Lesser Demon is lean, with short horns swept back over the
 * skull. The Greater Demon is half as tall again (GREATER_DEMON_SCALE), deeper red, far heavier through the chest
 * and shoulders, with great horns that curve out and up, bone spurs on its shoulders and spine, and thicker chain.
 *
 * Like the bear, one master grid is sculpted and cut at the joints: the head and jaw from a fine grid (HEAD_K), the
 * rest from a coarser one (BODY_K). Each chain is five jointed lengths, so demonAI.js can hang it from the wrist and
 * lay the rest of it along the ground. Design units are DEMON_UNIT world units; +z forward, +y up, x > 0 is its left.
 */
export const DEMON_UNIT = 0.03;
export const GREATER_DEMON_SCALE = 1.5;
const HEAD_K = 2.3;
const BODY_K = 1.5;

const ramp = (stops, n = 10) =>
  Array.from({ length: n }, (_, i) => {
    const f = (i / (n - 1)) * (stops.length - 1);
    const j = Math.min(stops.length - 2, Math.floor(f));
    return mix(stops[j], stops[j + 1], f - j);
  });

const IRON = [0x17181c, 0x26282e, 0x393c45, 0x52565f, 0x74787f];
const RUST = [0x4a2414, 0x6b3a1e];
const TOOTH = [0xb9a988, 0xdcd0b0, 0xf4eeda];
const CLOTH = [0x120e0d, 0x1d1614, 0x2b201c, 0x3a2b24];

export const DEMON = {
  lesser: {
    big: false,
    bulk: 1,
    skin: ramp([0x300809, 0x5c0f0e, 0x8e1814, 0xbd271b, 0xe04a30]),
    soot: 0x2a0d0d,
    sootK: 0.45,
    horn: [0x161112, 0x2a2020, 0x4a3a34, 0x8b7a66, 0xc9b99a],
    claw: [0x0f0c0d, 0x1a1415, 0x2c2322, 0x5a4a42, 0x9a8a78],
    eye: 0xffd23a,
    eyeHot: 0xfff3b0,
    mouth: 0x24060a,
    gum: 0x6a1420,
  },
  greater: {
    big: true,
    bulk: 1.28,
    skin: ramp([0x1c0506, 0x3c0809, 0x5e0d0c, 0x80130f, 0xa52216]),
    soot: 0x140707,
    sootK: 0.8,
    horn: [0x0e0b0c, 0x1c1516, 0x32282a, 0x5c4c44, 0x9a8a72],
    claw: [0x0a0809, 0x141011, 0x241c1c, 0x4a3d38, 0x86766a],
    eye: 0xff8a1c,
    eyeHot: 0xffe08a,
    mouth: 0x1a0407,
    gum: 0x4f0e18,
  },
};
/** The colours a demon bursts into when struck or slain. */
export const DEMON_COLORS = { lesser: [0xc22a1c, 0x6e1311, 0x26282e], greater: [0x981a13, 0x4c0b0c, 0x26282e] };

/* Joints, in design units. Only the widths change with the build, so both demons share one skeleton in profile. */
const HIP_Y = 34;
const KNEE = [18.5, 1.2];
const ANKLE = [4.5, -0.6];
const SHOULDER_Y = 55.2;
const ELBOW = [40, -0.6];
const WRIST = [27.5, 1];
const NECK = [60.6, 1.4];
const JAW_PIVOT = [63.3, 4.4];
/** One length of chain (three links), and how many lengths hang from each shackle. */
export const CHAIN_SEG = 7.8;
export const CHAIN_SEGS = 5;
const CHAIN_Y = 29.6;
const CHAIN_Z = -1.2;

/** Planar (y, z) joint chain of a leg, ending at the sole. */
export const DEMON_LEG = [[HIP_Y, 0], KNEE, ANKLE, [0, 2.4]];

/** Marks skin while it is being shaped; the last pass turns every marked voxel into lit, shaded skin. */
const SKIN = 0xfe01fd;

function sculpt(P, K) {
  const b = P.bulk;
  const big = P.big;
  const R = new Rig(-34 * b, -16, -22, 34 * b, 96, 24, K);
  const h = (x, y, z, s) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);
  const tone = (pal, n) => pal[clamp(Math.round(n), 0, pal.length - 1)];
  const iron = (x, y, z) => (h(x, y, z, 31) < 0.09 ? RUST[h(x, y, z, 32) < 0.5 ? 0 : 1] : tone(IRON, 1.4 + (h(x, y, z, 33) - 0.5) * 1.6 + clamp((y % 3) * 0.2, 0, 0.5)));
  const horn = (x, y, z, t) => tone(P.horn, t * (P.horn.length - 1) + (Math.floor(t * 14) % 2 ? -0.6 : 0.3) + (h(x, y, z, 35) - 0.5) * 0.7);
  const claw = (x, y, z, t) => tone(P.claw, t * (P.claw.length - 1) + (h(x, y, z, 36) - 0.5) * 0.6);
  const cloth = (x, y, z) => tone(CLOTH, 1.5 + (hash3(Math.floor(x * 1.1), 0, Math.floor(z), 37) - 0.5) * 2 + (h(x, y, z, 38) - 0.5));
  /** A swept horn or spur through three points, tapering to a point. */
  const sweep = (p0, p1, p2, r0, r1, fn, n = 12) => {
    let prev = p0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const p = [0, 1, 2].map((k) => u * u * p0[k] + 2 * u * t * p1[k] + t * t * p2[k]);
      const t0 = (i - 1) / n;
      R.cap(prev, p, r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t, (x, y, z, tt) => fn(x, y, z, t0 + (t - t0) * tt));
      prev = p;
    }
  };

  /* ------------------------------ trunk ------------------------------ */
  R.own('body');
  R.ell([0, 35, 0], [7.6 * b, 4.8, 5.3 * b], SKIN); // pelvis
  for (const s of [-1, 1]) R.ell([s * 3.6 * b, 33.6, -2.6 * b], [3.6 * b, 3.6, 3.2 * b], SKIN);

  R.own('chest');
  R.cap([0, 37, 0], [0, 45.5, 0.3], 5.7 * b, 6.7 * b, SKIN, [1.16, 1, 0.84]); // waist
  R.ell([0, 50.2, 0.1], [9.7 * b, 7.2, 6.1 * b], SKIN); // ribcage
  R.ell([0, 57.2, -1.6], [7.2 * b, 3.1, 4.2 * b], SKIN); // traps
  for (const s of [-1, 1]) {
    R.ell([s * 4.5 * b, 52.4, 4.3 * b], [4.7 * b, 3.7, 2.5 * b], SKIN); // pectoral
    R.cap([s * 7.4 * b, 52, -1.4], [s * 5.4 * b, 43, -0.8], 3.5 * b, 2.2 * b, SKIN); // lat
    R.ell([s * 4.4 * b, 54, -4.6 * b], [4.2 * b, 4.4, 2.4 * b], SKIN); // shoulder blade
    // Three rows of gut muscle and the saw-edged ribs beside them.
    for (let i = 0; i < 3; i++) R.ell([s * 2 * b, 39.6 + i * 3, 4.7 * b - i * 0.1], [1.9 * b, 1.45, 1.5], SKIN);
    for (let i = 0; i < 3; i++) R.ell([s * (6.2 - i * 0.5) * b, 44 + i * 1.9, 3.1 * b], [1.5 * b, 0.7, 2.1], SKIN);
  }
  R.cap([0, 57, 0.4], [0, NECK[0] + 0.9, NECK[1] + 0.4], 3.5 * b, 3.1 * (big ? 1.14 : 1), SKIN); // neck
  // The knobs of the spine stand out down the back; on the Greater Demon they have grown into bone spurs.
  for (let i = 0; i < 7; i++) {
    const y = 39.5 + i * 2.7;
    const z = -(5.2 + Math.sin((i / 6) * Math.PI) * 1.2) * b;
    R.ell([0, y, z], [1.05, 1.1, 1.2], SKIN);
    if (big && i > 1) sweep([0, y, z], [0, y + 1, z - 2.2], [0, y + 2.6 + i * 0.25, z - 3.6 - i * 0.25], 1.05, 0.3, horn, 5);
  }

  /* ------------------------ belt and loincloth ------------------------ */
  // A rope of twisted hide round the hips; the cloth hangs from it front and back, torn to rags at the hem.
  R.own('body');
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    R.ell([Math.sin(a) * 7.9 * b, 37.1 + Math.sin(a * 2) * 0.35, Math.cos(a) * 5.6 * b], [1.15, 1.2, 1.15], i % 4 === 0 ? CLOTH[0] : CLOTH[3 - (i % 2)]);
  }
  for (const [id, fz] of [['clothF', 5.5 * b], ['clothB', -5.7 * b]]) {
    R.own(id);
    const half = (id === 'clothF' ? 4.1 : 5.2) * b;
    for (let x = -half; x <= half; x += 1 / K) {
      const hem = 21.5 + hash3(Math.floor(x * 0.8), 2, id === 'clothF' ? 1 : 2, 39) * 6.5 + Math.abs(x / half) ** 2 * 3;
      const bow = (1 - (x / half) ** 2) * 0.9 * Math.sign(fz);
      for (let y = hem; y <= 37; y += 1 / K) {
        const z = fz + bow + ((37 - y) / 16) * 0.8 * Math.sign(fz);
        R.set(x, y, z, cloth(x, y, z));
        R.set(x, y, z + Math.sign(fz) / K, cloth(x, y, z + 1));
      }
    }
  }

  /* ------------------------------- legs ------------------------------- */
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'L' : 'R';
    const kx = s * 5.4 * b;
    const ax = s * 5.2 * b;
    R.own('t' + nm);
    R.cap([s * 5 * b, HIP_Y, 0], [kx, KNEE[0], KNEE[1]], 4.7 * b, 3.4 * b, SKIN);
    R.ell([s * 5.3 * b, 27, 2.3], [3.5 * b, 6, 3.1 * b], SKIN); // quad
    R.ell([s * 5.4 * b, 26, -2.6], [3.1 * b, 5.4, 2.6 * b], SKIN); // hamstring
    R.own('s' + nm);
    R.cap([kx, KNEE[0], KNEE[1]], [ax, ANKLE[0], ANKLE[1]], 3.3 * b, 2.2 * b, SKIN);
    R.ell([kx, KNEE[0] + 0.2, KNEE[1] + 2.5], [2.2 * b, 2.1, 1.6], SKIN); // kneecap
    R.ell([s * 5.3 * b, 13, -2], [2.9 * b, 4.6, 2.7 * b], SKIN); // calf
    R.own('ft' + nm);
    R.ell([ax, 2.9, -1.2], [2.3 * b, 2.6, 2.4 * b], SKIN); // heel
    R.ell([ax, 1.9, 2.6], [2.9 * b, 1.9, 4.8], SKIN); // the long foot
    for (let i = -1; i <= 1; i++) {
      const tx = ax + i * 1.9 * b;
      R.ell([tx, 1.5, 6.6 - Math.abs(i) * 0.6], [1.05 * b, 1.4, 1.7], SKIN);
      R.cap([tx, 1.7, 7.6 - Math.abs(i) * 0.6], [tx + i * 0.3, 0.5, 10.6 - Math.abs(i) * 0.6], 0.85 * b, 0.3, claw);
    }
  }

  /* ------------------------------- arms ------------------------------- */
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'L' : 'R';
    const sx = s * 11.2 * b;
    const ex = s * 12.8 * b;
    R.own('u' + nm);
    R.ell([s * 11.4 * b, 55, 0], [3.9 * b, 4.2, 4.1 * b], SKIN); // deltoid
    R.cap([sx, 54, 0], [ex, ELBOW[0], ELBOW[1]], 3.6 * b, 2.9 * b, SKIN);
    R.ell([ex - s * 0.5, 47, 1.7], [2.7 * b, 4.3, 2.6 * b], SKIN); // biceps
    R.ell([ex - s * 0.3, 46, -2], [2.5 * b, 4.4, 2.3 * b], SKIN); // triceps
    if (big) {
      // Bone spurs through the shoulder.
      sweep([s * 12 * b, 58, 0], [s * 14.5 * b, 62, -0.5], [s * 13.6 * b, 67, -1.5], 1.9, 0.35, horn, 8);
      sweep([s * 13.6 * b, 56.6, -2], [s * 17 * b, 58.6, -3], [s * 18.2 * b, 62.4, -4], 1.4, 0.3, horn, 7);
    }
    R.own('f' + nm);
    R.cap([ex, ELBOW[0], ELBOW[1]], [ex, WRIST[0], WRIST[1]], 3.1 * b, 2.3 * b, SKIN);
    R.ell([ex, 36, -0.2], [3 * b, 4.4, 3.1 * b], SKIN); // forearm
    R.ell([ex, ELBOW[0] + 0.3, ELBOW[1] - 2.2], [1.7 * b, 1.8, 1.6], SKIN); // elbow
    // The shackle: a broad iron band with a raised rim top and bottom, riveted, and a staple for the chain.
    const cr = 3.5 * b;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const cx = ex + Math.sin(a) * cr;
      const cz = 0.4 + Math.cos(a) * cr;
      R.cap([cx, 28.4, cz], [cx, 31.6, cz], 0.95, 0.95, iron);
      for (const y of [28.2, 31.8]) R.ell([ex + Math.sin(a) * (cr + 0.45), y, 0.4 + Math.cos(a) * (cr + 0.45)], 0.85, IRON[i % 5 === 0 ? 3 : 2]);
      if (i % 8 === 2) R.ell([ex + Math.sin(a) * (cr + 0.9), 30, 0.4 + Math.cos(a) * (cr + 0.9)], 0.7, IRON[4]);
    }
    const ax = ex + s * (cr + 1.3);
    R.ell([ax, CHAIN_Y + 0.5, CHAIN_Z], [1.3, 1.5, 1.3], IRON[1]);

    R.own('h' + nm);
    R.ell([ex, 24.6, 1.4], [2.5 * b, 3.1, 1.9 * b], SKIN); // palm
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 1.3 * b;
      const len = 1 - Math.abs(i - 1.4) * 0.09;
      const k0 = [ex + o, 22.6, 1.6];
      const k1 = [ex + o * 1.2, 22.6 - 3.8 * len, 2.7];
      R.cap(k0, k1, 0.95 * b, 0.8 * b, SKIN);
      // The claws: as long as the hand, hooked forward to a pale point.
      sweep(k1, [k1[0] + o * 0.1, k1[1] - 4.4 * len, 3], [k1[0] + o * 0.2, k1[1] - 8.4 * len, 6], 0.86 * b, 0.26, claw, 8);
    }
    const t0 = [ex - s * 2.3 * b, 24.8, 2.4];
    const t1 = [ex - s * 3.3 * b, 22, 3.9];
    R.cap(t0, t1, 0.95 * b, 0.8 * b, SKIN);
    sweep(t1, [t1[0] - s * 0.3, 19.6, 5], [t1[0] - s * 0.3, 16.4, 7.2], 0.82 * b, 0.26, claw, 6);

    /* The chain: three links to a length, each link turned a quarter to the one before. */
    const lw = big ? 1.5 : 1.25; // half the width of a link
    const lt = big ? 0.62 : 0.5; // the thickness of its iron
    const pitch = CHAIN_SEG / 3;
    for (let j = 0; j < CHAIN_SEGS; j++) {
      R.own('c' + nm + j);
      for (let q = 0; q < 3; q++) {
        const n = j * 3 + q;
        const cy = CHAIN_Y - (n + 0.5) * pitch;
        const flat = n % 2 === 0;
        const last = n === CHAIN_SEGS * 3 - 1;
        const col = IRON[1 + ((n * 7) % 3)];
        for (let i = 0; i < 12; i++) {
          // The last link was wrenched open when the chain broke.
          if (last && i >= 5 && i <= 7) continue;
          const a0 = (i / 12) * Math.PI * 2;
          const a1 = ((i + 1) / 12) * Math.PI * 2;
          const pt = (a) => {
            const w = Math.sin(a) * lw;
            return [ax + (flat ? w : 0), cy + Math.cos(a) * (pitch * 0.5 + lt * 0.7), CHAIN_Z + (flat ? 0 : w)];
          };
          R.cap(pt(a0), pt(a1), lt, lt, (x, y, z) => (h(x, y, z, 41) < 0.1 ? RUST[0] : col));
        }
      }
    }
  }

  /* ------------------------------- head ------------------------------- */
  const hs = big ? 1.16 : 1.1;
  R.scaled(hs, [0, NECK[0], NECK[1]], () => {
    R.own('head');
    R.ell([0, 66, 3], [4.9, 5.4, 5.4], SKIN); // skull
    R.ell([0, 64.7, 6.1], [4, 3.6, 2.9], SKIN); // face
    for (const s of [-1, 1]) {
      R.ell([s * 3.4, 64.6, 6.2], [1.7, 1.5, 1.9], SKIN); // cheekbone
      // The brow: one heavy ridge each side, dragged down to a scowl over the nose.
      R.cap([s * 0.5, 67, 8.5], [s * 4.3, 68.6, 6.4], 1.3, 1.15, SKIN);
      // Long pointed ears, swept back.
      R.cap([s * 4.5, 66, 2.6], [s * 8.6, 69.8, 0.2], 1.6, 0.4, SKIN, [1, 1, 0.5]);
    }
    R.ell([0, 65.1, 8.7], [1.15, 1.6, 1.2], SKIN); // nose
    R.ell([0, 63.4, 7.6], [3.1, 1.5, 1.9], SKIN); // upper lip
    // The roof of the mouth, dark behind the teeth.
    R.ell([0, 62.5, 6.4], [2.6, 0.9, 2.6], P.mouth);

    R.own('jaw');
    R.ell([0, 60.6, 5.6], [3.3, 1.7, 3], SKIN);
    R.ell([0, 59.8, 7.4], [1.9, 1.4, 1.5], SKIN); // a long pointed chin
    R.ell([0, 61.6, 6.2], [2.5, 0.8, 2.4], P.mouth);
    R.ell([0, 61.5, 5.6], [1.6, 0.7, 2.2], P.gum); // tongue
    // A short fang at each corner of the lower jaw.
    for (const s of [-1, 1]) R.cap([s * 2.35, 61.7, 7.6], [s * 2.45, 63.5, 7.9], 0.5, 0.2, (x, y, z, t) => TOOTH[t > 0.5 ? 2 : 1]);

    R.own('head');
    // Upper teeth, and the two long fangs that hang over the lower lip.
    R.cap([-2.4, 62.45, 8.7], [2.4, 62.45, 8.7], 0.42, 0.42, P.mouth); // the dark line of the mouth
    for (const s of [-1, 1]) R.cap([s * 1.9, 62.9, 9.2], [s * 1.75, 58.6, 9.9], 0.6, 0.2, (x, y, z, t) => TOOTH[t < 0.2 ? 0 : t < 0.6 ? 1 : 2]);
    // Eyes: slits of fire deep under the brow.
    for (const s of [-1, 1]) {
      R.ell([s * 2.15, 66.2, 8.2], [1.3, 0.85, 0.9], 0x120405);
      R.ell([s * 2.2, 66.2, 8.6], [0.95, 0.5, 0.6], P.eye, true);
      R.ell([s * 2.0, 66.2, 8.9], [0.4, 0.4, 0.4], P.eyeHot, true);
    }
    // Horns.
    for (const s of [-1, 1]) {
      if (big) {
        sweep([s * 3.4, 69.6, 3.4], [s * 11.5, 71, 2.6], [s * 10.6, 84, 6.4], 2.5, 0.34, horn, 16);
        sweep([s * 1.6, 70.6, 5.6], [s * 2.2, 73, 6.6], [s * 2.4, 75, 6], 1, 0.3, horn, 5); // a brow spur
      } else {
        sweep([s * 3.1, 70, 3.6], [s * 5.6, 75, 3.6], [s * 4.4, 80, -1.8], 1.55, 0.3, horn, 12);
      }
    }
  });

  /* -------------------------------- skin ------------------------------- */
  // Light the skin from its own shape: hollows and creases fall dark, swells and upward faces catch the light, so
  // every muscle the shapes above make reads without a line being drawn. The hands, forearms, feet and shins darken
  // to soot.
  const top = P.skin.length - 1;
  const rad = 2;
  const SOOT = [0, 1, 2, 3].map((i) => P.skin.map((c) => mix(c, P.soot, (i / 3) * P.sootK)));
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (c !== SKIN) return null;
    if (!R.exposed(gx, gy, gz)) return P.skin[2];
    let n = 0;
    let ny = 0;
    let nz = 0;
    for (let dz = -rad; dz <= rad; dz++)
      for (let dy = -rad; dy <= rad; dy++)
        for (let dx = -rad; dx <= rad; dx++) {
          if (!R.has(gx + dx, gy + dy, gz + dz)) continue;
          n++;
          ny -= dy;
          nz -= dz;
        }
    const occ = n / (rad * 2 + 1) ** 3;
    let lvl = 0.5 + (0.5 - occ) * 2.5 + (ny / 30) * 0.3 + (nz / 30) * 0.08;
    lvl += (smooth2(x * 0.33 + y * 0.21, z * 0.33 - y * 0.17, 7) - 0.5) * 0.16;
    // A little grain, so the bands of light break up instead of ringing each muscle.
    lvl += (h(x, y, z, 8) - 0.5) * 0.13;
    let soot = 0;
    if (id[0] === 'h' && id !== 'head') soot = 1;
    else if (id[0] === 'f' && id[1] !== 't') soot = clamp((ELBOW[0] - y) / 11, 0, 1);
    else if (id.startsWith('ft')) soot = 1;
    else if (id[0] === 's') soot = clamp((KNEE[0] - 2 - y) / 11, 0, 1);
    return SOOT[Math.round(soot * 3)][clamp(Math.round(lvl * top), 0, top)];
  });
  return R;
}

function spec(P) {
  const b = P.bulk;
  const out = [
    { id: 'body', parent: null, pivot: [0, HIP_Y, 0] },
    { id: 'chest', parent: 'body', pivot: [0, 38, 0] },
    { id: 'head', parent: 'chest', pivot: [0, NECK[0], NECK[1]] },
    { id: 'jaw', parent: 'head', pivot: [0, JAW_PIVOT[0], JAW_PIVOT[1]] },
    { id: 'clothF', parent: 'body', pivot: [0, 37, 5.5 * b] },
    { id: 'clothB', parent: 'body', pivot: [0, 37, -5.7 * b] },
  ];
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'L' : 'R';
    const ex = s * 12.8 * b;
    out.push({ id: 'u' + nm, parent: 'chest', pivot: [s * 11.2 * b, SHOULDER_Y, 0] });
    out.push({ id: 'f' + nm, parent: 'u' + nm, pivot: [ex, ELBOW[0], ELBOW[1]] });
    out.push({ id: 'h' + nm, parent: 'f' + nm, pivot: [ex, WRIST[0], WRIST[1]] });
    const ax = ex + s * (3.5 * b + 1.3);
    for (let j = 0; j < CHAIN_SEGS; j++) out.push({ id: 'c' + nm + j, parent: j ? 'c' + nm + (j - 1) : 'f' + nm, pivot: [ax, CHAIN_Y - j * CHAIN_SEG, CHAIN_Z] });
    out.push({ id: 't' + nm, parent: 'body', pivot: [s * 5 * b, HIP_Y, 0] });
    out.push({ id: 's' + nm, parent: 't' + nm, pivot: [s * 5.4 * b, KNEE[0], KNEE[1]] });
    out.push({ id: 'ft' + nm, parent: 's' + nm, pivot: [s * 5.2 * b, ANKLE[0], ANKLE[1]] });
  }
  return out;
}

const FINE = ['head', 'jaw'];
const kinds = {};

function build(which) {
  const P = DEMON[which];
  if (!kinds[which]) {
    const SPEC = spec(P);
    const opts = { greedy: true, innerDepth: 3, inner: P.skin[0] };
    const fine = (p) => FINE.includes(p.id);
    const body = makeKind(sculpt(P, BODY_K), SPEC.filter((p) => !fine(p)), DEMON_UNIT, opts);
    const face = makeKind(sculpt(P, HEAD_K), SPEC.filter(fine), DEMON_UNIT, opts);
    kinds[which] = { spec: SPEC, geos: { ...body.geos, ...face.geos }, size: DEMON_UNIT, tris: body.tris + face.tris };
  }
  const kind = kinds[which];
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat);
  const limb = (nm, side) => ({
    arm: { up: g['u' + nm], fore: g['f' + nm], hand: g['h' + nm], chain: Array.from({ length: CHAIN_SEGS }, (_, j) => g['c' + nm + j]), side },
    leg: { up: g['t' + nm], shin: g['s' + nm], foot: g['ft' + nm], side },
  });
  const L = limb('L', 1);
  const Rt = limb('R', -1);
  const parts = { body: g.body, chest: g.chest, head: g.head, jaw: g.jaw, cloth: [g.clothF, g.clothB], arms: [L.arm, Rt.arm], legs: [L.leg, Rt.leg] };
  // Until it is first animated the chains hang to the ground and the rest lies behind (demonAI.js lays them properly).
  for (const a of parts.arms) {
    a.chain[3].rotation.x = 1.1;
    a.chain[4].rotation.x = 0.45;
  }
  return { root, mat, parts, tris: kind.tris, which };
}

export const buildLesserDemon = () => build('lesser');
export const buildGreaterDemon = () => build('greater');
