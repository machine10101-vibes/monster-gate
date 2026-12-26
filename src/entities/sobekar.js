import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { SOBEKAR_RAGE, SOBEKAR_SKILLS } from '../data/sobekar.js';
import { stateClock } from './beastMove.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon } from './beastMoves.js';
import { blowTime, worldBlow } from './blow.js';
import { litFrom } from './dragonBody.js';
import { tone } from './dragonPaint.js';
import { drawFins, layRib, makeFins } from './finSail.js';
import { hangForm } from './formRig.js';
import { FLUSH, PADDLE, RIM, SAIL, SOBEK_FORM, SPINES, SOBEK_U as U, sobekarForm } from './sobekarForm.js';
import { buildTheropod, carryTheropod, fallTheropod, REST } from './theropod.js';

/**
 * Sobekar, the River King, hung together, and how he goes: the pieces of src/entities/sobekarForm.js on the rig of the great
 * two-legged beasts (src/entities/theropod.js), with a throat that fills, and two sheets of living skin drawn over him
 * afresh each frame: the sail on his back, and the paddle of his tail.
 *
 * He is slow and very heavy until he strikes. His neck comes out like a heron's; his arms scythe across him one after the
 * other; he goes right round on one foot with his tail held out. The sail is never still. It ripples as he breathes, leans
 * out of a turn, stands up and spreads when he means something by it, and lies down along his back when he rolls.
 *
 * What he does is in src/entities/sobekarAI.js. A pose is a handful of numbers: those of theropod.js, and his own (OWN).
 */
const { sin, cos, abs, min, max, floor, hypot, PI } = Math;
const TAU = PI * 2;
const AT_IT = /wind|snap|rake|tail|torrent|quake|roar|recover/;

/* ------------------------------------------------------------ the sail and the paddle ------------------------------------------------------------ */

const DYE = [0x0d1626, 0x16243e, 0x213862, 0x2f5188];
const BONE = [0x15201e, 0x2a3a35, 0x4a5c50, 0x8a8a68];
/** The eyes on his sail: [how far along it, 0 to 1, how far up it, how big, in units]. */
const EYES = [[0.165, 0.62, 2.3], [0.345, 0.73, 3], [0.53, 0.6, 2.4], [0.7, 0.73, 2.8], [0.865, 0.6, 2]];
const speck = (a, b, c) => hash3(a, b, c, 93) - 0.5;
const ALONG = 36;

/** What the sail is dyed at `f` of the way along it and `v` of the way up. */
function dyed(f, v, tall, a, b) {
  for (const [ex, ey, r] of EYES) {
    const d = hypot((f - ex) * ALONG, (v - ey) * tall) / r;
    if (d < 0.34) return DYE[0];
    if (d < 0.74) return d < 0.52 ? 0xe8b850 : 0xf4e2a8;
    if (d < 1.06) return DYE[1];
  }
  // Barred like a tiger, each bar slanting back and drawn out thin toward the rim.
  const s = f * ALONG + v * 3.4 + sin(v * 5.2 + f * 9) * 0.5;
  const c = floor(s / 4.1);
  const off = abs(s / 4.1 - c - 0.5);
  const to = 0.66 + hash3(c, 2, 1, 94) * 0.24;
  if (v > 0.06 && v < to && off < (0.19 + hash3(c, 1, 1, 94) * 0.07) * (1 - (v / to) ** 2)) return tone(DYE, 0.3 + v * 0.6 + speck(a, b, 3) * 0.2);
  return tone(FLUSH, 0.06 + v ** 0.85 * 0.9 + speck(a, b, 4) * 0.09);
}
function sailSkin({ p, u, v, i, j, hem }) {
  const tall = lerp(SAIL[p][3], SAIL[p + 1][3], u);
  if (hem || (1 - v) * tall < 1.1) return speck(p * 6 + i, 1, 0) > 0.2 ? 0x6f0d0e : RIM;
  return dyed((p + u) / (SPINES - 1), v, tall, p * 6 + i, j);
}
const CANE = [0x140c0a, 0x2c1610, 0x54260f, 0x8a4416, 0xb87434];
/** The spines in it, bare at the tips. */
const spine = ({ t, r }) => (t > 0.94 ? BONE[3] : tone(CANE, 0.1 + t * 0.72 + speck(r, floor(t * 14), 8) * 0.1));
function paddleSkin({ p, u, v, i, j, hem }) {
  if (hem) return RIM;
  const s = p + u + v * 1.1;
  if ((s * 0.36) % 1 < 0.4 && v < 0.8) return tone(DYE, 0.1 + v * 0.42 + speck(p * 3 + i, j, 5) * 0.16);
  return v < 0.52 ? tone(FLUSH, 0.02 + v * 0.5 + speck(p * 3 + i, j, 6) * 0.12) : tone(FLUSH, 0.14 + v * 0.62 + speck(p * 3 + i, j, 6) * 0.12);
}
const ray = ({ t, r }) => tone(BONE, 0.1 + t * 0.5 + speck(r, floor(t * 9), 7) * 0.14);
const taper = (a, b) => (t) => (a + (b - a) * t) * U;
/** The first ray of the paddle that has one under the tail as well. */
const UNDER = 6;

const M = Array.from({ length: 9 }, () => new THREE.Matrix4());
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
/** Lays one rib from (x, y, z) of joint `at`, in units, along (dx, dy, dz) of it, bent by (bx, by, bz) of the beast's own space at its tip. */
function rib(fin, r, at, x, y, z, dx, dy, dz, len, bx = 0, by = 0, bz = 0) {
  _p.set(x * U, y * U, z * U).applyMatrix4(at);
  _d.set(dx, dy, dz).normalize().transformDirection(at);
  layRib(fin, r, _p.x, _p.y, _p.z, _d.x, _d.y, _d.z, len * U, bx, by, bz);
}
/**
 * The skin of him where it is now. `S`: { t, fan 0 to 1 stood up and spread, fold 0 to 1 laid down along his back, lean to his
 * left, turn (which way he is turning), whip (how fast his tail is going to his right), droop -1 to 1 hanging to one side, go,
 * ground { x, y, d } the floor under one that lies on it: (x, y) is up, and d how far off it his feet would be }.
 */
export function drawSkin(model, S) {
  const { parts: p } = model;
  const { fins } = p;
  const [hips, chest] = M;
  p.body.updateMatrix();
  hips.copy(p.body.matrix);
  p.chest.updateMatrix();
  chest.multiplyMatrices(hips, p.chest.matrix);
  p.tail.forEach((s, i) => {
    s.updateMatrix();
    M[2 + i].multiplyMatrices(i ? M[1 + i] : hips, s.matrix);
  });
  const { sail, paddle, keel } = fins.of;
  const last = SAIL.length - 1;
  SAIL.forEach(([on, z, y, tall], r) => {
    const at = r / last;
    const wave = sin(S.t * (1.25 + 1.4 * S.fan) - r * 0.46) * (0.028 + 0.03 * S.go + 0.035 * S.fan);
    const side = clamp(S.lean * 0.3 - S.turn * (0.5 - at) * 0.24 - S.turn * 0.05 + wave, -0.6, 0.6) * (1 - S.fold) + S.droop * (0.5 + 0.3 * at);
    // They stand like the fingers of a hand, and close like them.
    const back = lerp((at - 0.42) * lerp(0.5, 0.86, S.fan) + 0.04 * sin(S.t * 0.9 - r * 0.3), 1.32 + at * 0.06, S.fold) + 0.06 * S.go;
    const len = tall * (0.965 + 0.05 * S.fan + 0.05 * hash3(r, 1, 1, 95)) * (r === 5 ? 0.92 : r === 13 ? 0.94 : 1);
    rib(sail, r, on ? chest : hips, 0, y - 0.6, z, sin(side), cos(side) * cos(back), -cos(side) * sin(back), len, side * 0.22 + wave * 0.8, -0.03 - 0.16 * abs(S.droop), -0.05 - 0.03 * S.go);
  });
  PADDLE.forEach(([i, z, R, len], r) => {
    const at = M[2 + i];
    const far = r / (PADDLE.length - 1);
    const flap = clamp(S.whip * 0.05, -0.5, 0.5) * (0.4 + far) + sin(S.t * 1.7 - r * 0.42) * 0.05 + S.droop * 0.5;
    const back = 0.42 + far * 0.5 - S.fan * 0.12;
    rib(paddle, r, at, 0, R * 0.8, z, flap * 0.6, cos(back), -sin(back), len, flap * 0.5, 0, 0);
    if (r >= UNDER) rib(keel, r - UNDER, at, 0, -R * 0.8, z, flap * 0.6, -cos(back), -sin(back), len * lerp(0.34, 0.8, ramp(0.3, 0.9, far)), flap * 0.5, 0, 0);
  });
  if (S.ground) for (const { pts, joints: J } of fins.fins) for (let i = 0; i < pts.length; i += 3) {
    const { x, y, d } = S.ground;
    const sunk = 0.02 + 0.012 * (floor(i / 3 / J) % 3) - (pts[i] * x + pts[i + 1] * y + d);
    if (!(sunk > 0)) continue;
    pts[i] += x * sunk;
    pts[i + 1] += y * sunk;
  }
  drawFins(fins);
}

const NONE = { x: 0, y: 0, z: 0, e: 0, h: 0 };
/** An arm: hung half bent before his breast with the hook of it turned in, and whatever the pose adds to that. */
function holdArm(arm, open, grab, swing, k) {
  const { up, fore, hand, side } = arm;
  const q = arm.pose || NONE;
  ease(up, 0.36 - 0.8 * open + swing + q.x, side * (0.1 + q.y), side * (0.14 + 0.7 * open + q.z), k);
  ease(fore, -1.3 + 0.3 * open + q.e, 0, 0, k);
  ease(hand, 0.3 - 0.3 * open + q.h, 0, side * -0.12, k);
}

export function buildSobekar() {
  const form = sobekarForm();
  const model = buildTheropod(form, SOBEK_FORM, U, { stand: 4.4, wide: 0.9, arm: holdArm, feet: { lift: 0.17, soft: 0.03, stride: 1, hang: 0.35, roll: 0.75, busy: AT_IT, air: /^deathroll$/ } });
  const { root, mat, parts: p } = model;
  p.pouch = hangForm(form, U, mat).joint(p.nape, SOBEK_FORM.pouch, 'pouch');
  const sailMat = litFrom('r', 'b', [0.06, 0.5], 0.1, { side: THREE.DoubleSide });
  p.fins = makeFins([
    { id: 'sail', ribs: SAIL.length, u: 5, v: 38, dip: 0.024, hem: 0.03, joints: 8, thick: taper(0.4, 0.15), skin: sailSkin, horn: spine },
    { id: 'paddle', ribs: PADDLE.length, u: 2, v: 8, dip: 0.12, hem: 0.1, joints: 4, thick: taper(0.4, 0.14), skin: paddleSkin, horn: ray },
    { id: 'keel', ribs: PADDLE.length - UNDER, u: 2, v: 6, dip: 0.12, hem: 0.12, joints: 4, thick: taper(0.36, 0.14), skin: paddleSkin, horn: ray },
  ], sailMat, sailMat);
  p.fins.mesh.name = 'sail';
  root.add(p.fins.mesh);
  p.bust = p.head;
  p.bustYaw = 0.7;
  p.strikers = [{ node: p.jaw, kind: 'jaws' }, ...p.arms.map((a) => ({ node: a.hand, kind: 'claw' })), { node: p.tail[4], kind: 'tail' }];
  Object.assign(model, { sailMat, mats: [mat, sailMat], tris: form.tris });
  drawSkin(model, { ...FLAT, t: 1 });
  return model;
}
const FLAT = { t: 0, fan: 0, fold: 0, lean: 0, turn: 0, whip: 0, droop: 0, go: 0 };

/* ------------------------------------------------------------ his poses ------------------------------------------------------------ */

/**
 * On top of the numbers of src/entities/theropod.js: each arm from how it hangs, `l` his left and `r` his right: x (back), y,
 * z (out), e (his elbow straightens), h his hand. `fan`, `fold` and `lean` are the sail's, `gulp` how full his throat is,
 * `tuck` his legs drawn up under him. Everything before the blow lands is written for a windup of 0.55 s (src/entities/blow.js).
 */
const OWN = { lx: 0, ly: 0, lz: 0, le: 0, lh: 0, rx: 0, ry: 0, rz: 0, re: 0, rh: 0, fan: 0, fold: 0, lean: 0, gulp: 0, tuck: 0 };
const arms = (x, z, e, h = 0) => ({ lx: x, lz: z, le: e, lh: h, rx: x, rz: z, re: e, rh: h });

/** Drawn back like a heron, and out. */
const SNAP = [
  [-0.55, {}],
  [-0.3, { low: 0.6, pitch: -0.2, fwd: -0.3, neck: -0.5, head: -0.08, jaw: 0.75, tail: -0.05, fan: 0.4, ...arms(0.3, 0.1, -0.3) }, 'out'],
  [-0.1, { low: 1.4, pitch: -0.26, fwd: -0.38, neck: -0.62, head: -0.04, jaw: 1.05, tail: -0.05, fan: 0.6, ...arms(0.4, 0.1, -0.4) }],
  [0, { low: 5.6, pitch: 0.2, fwd: 0.6, out: 0.86, neck: 0.1, jaw: 0.03, tail: 0.34, fan: 0.2, Rz: 0.5, Lz: -0.2, ...arms(-0.5, 0.4, 0.3) }, 'in'],
  [0.1, { low: 6, pitch: 0.22, fwd: 0.64, out: 0.88, neck: 0.12, jaw: 0.0, tail: 0.34, fan: 0.2, Rz: 0.5, Lz: -0.2, ...arms(-0.4, 0.3, 0.2) }],
  [0.44, { low: 4, pitch: 0.06, fwd: 0.4, out: 0.4, neck: -0.12, head: -0.1, jaw: 0.04, tail: 0.1, Rz: 0.4 }],
  [0.66, { low: 2, pitch: -0.04, fwd: 0.16, neck: -0.2, head: -0.16, jaw: 0.3, Rz: 0.2 }],
  [1.2, {}],
];
/** Both arms thrown wide; the right one across, and then the left. */
const RAKE = [
  [-0.55, {}],
  [-0.3, { low: -0.8, pitch: -0.34, fwd: -0.26, neck: 0.12, head: 0.1, jaw: 0.6, twist: -0.12, fan: 0.7, rx: -1.5, rz: 1.2, re: 0.5, rh: -0.5, lx: -1.3, lz: 1.1, le: 0.4, lh: -0.5 }, 'out'],
  [-0.11, { low: -1, pitch: -0.4, fwd: -0.3, neck: 0.14, head: 0.12, jaw: 0.8, twist: -0.34, fan: 0.9, rx: -1.7, rz: 1.45, re: 0.5, rh: -0.6, lx: -1.3, lz: 1.1, le: 0.4, lh: -0.5 }],
  [0, { low: 3.4, pitch: 0.02, fwd: 0.24, neck: 0.08, head: 0.04, jaw: 0.5, twist: 0.06, fan: 0.6, rx: -1.45, rz: 0.12, re: 0.85, rh: -0.1, lx: -1.5, lz: 1.25, le: 0.4, lh: -0.5, Lz: 0.3 }, 'in'],
  [0.08, { low: 4.4, pitch: 0.08, fwd: 0.32, neck: 0.04, jaw: 0.4, twist: 0.36, fan: 0.5, rx: -1.0, rz: -0.62, re: 0.7, rh: 0.4, lx: -1.6, lz: 1.35, le: 0.4, lh: -0.6, Lz: 0.36 }, 'out'],
  [0.17, { low: 3.6, pitch: 0.02, fwd: 0.34, neck: 0.04, jaw: 0.6, twist: 0.34, fan: 0.5, rx: -0.6, rz: -0.4, re: 0.4, rh: 0.3, lx: -1.7, lz: 1.45, le: 0.5, lh: -0.6, Lz: 0.36 }],
  [0.3, { low: 5, pitch: 0.1, fwd: 0.5, neck: 0.02, jaw: 0.5, twist: -0.06, fan: 0.4, rx: -0.2, rz: 0.1, re: 0.1, lx: -1.45, lz: 0.12, le: 0.85, lh: -0.1, Lz: 0.36, Rz: 0.3 }, 'in'],
  [0.38, { low: 5.8, pitch: 0.14, fwd: 0.56, jaw: 0.4, twist: -0.38, fan: 0.3, lx: -0.95, lz: -0.62, le: 0.7, lh: 0.4, Lz: 0.36, Rz: 0.36 }, 'out'],
  [0.56, { low: 4.4, pitch: 0.08, fwd: 0.44, jaw: 0.4, twist: -0.24, lx: -0.5, lz: -0.3, le: 0.3, lh: 0.2, Lz: 0.3, Rz: 0.3 }],
  [1.25, {}],
];
/** How long before the tail comes to its mark he begins to turn, and how long he takes to go right round. */
export const TURN = [0.32, 0.74];
const TAIL = [
  [-0.55, {}],
  [-0.34, { low: 3, twist: -0.36, wag: -0.6, roll: -0.05, neck: 0.1, yaw: 0.6, jaw: 0.5, tail: -0.1, lean: -0.5 }, 'out'],
  [-0.22, { low: 3.4, twist: -0.44, wag: -0.8, roll: -0.06, neck: 0.1, yaw: 0.66, jaw: 0.6, tail: -0.12, lean: -0.6 }],
  [-0.09, { low: 2.6, twist: 0.1, wag: -1.5, roll: 0.05, jaw: 1, out: 0.3, tail: -0.3, lean: 0.9, Lx: -0.2, Ry: 0.3, Rz: 0.12, ...arms(-0.6, 0.7, 0.4) }],
  [0.12, { low: 2.4, twist: 0.24, wag: -1.35, roll: 0.06, jaw: 1, out: 0.4, tail: -0.34, lean: 1, Lx: -0.2, Ry: 0.34, Rz: 0.2, ...arms(-0.6, 0.8, 0.4) }],
  [0.3, { low: 2.6, twist: 0.2, wag: -0.4, roll: 0.03, jaw: 0.8, out: 0.2, tail: -0.14, lean: 0.4, Lx: -0.12, Ry: 0.14, Rz: 0.1, ...arms(-0.4, 0.4, 0.3) }],
  [0.44, { low: 4, twist: 0.2, wag: 0.8, jaw: 0.5, lean: -0.4 }, 'out'],
  [0.66, { low: 2, wag: 0.4, jaw: 0.34, lean: 0.1 }],
  [1.2, {}],
];
/** Down with his chin on the water, one foot raking the mud; and then all of him, flat out. */
const LOW = { low: 6, pitch: 0.06, out: 0.86, neck: 0.12, tail: 0.24, fold: 0.16, ...arms(0.5, 0.2, -0.4) };
const RUSH = [
  [-0.55, {}],
  [-0.42, { ...LOW, low: 4, fwd: -0.2, jaw: 0.4, Rz: 0.3 }, 'out'],
  [-0.35, { ...LOW, fwd: -0.24, jaw: 0.5, Ry: 0.36, Rz: 0.5, Rt: 0.5 }],
  [-0.28, { ...LOW, fwd: -0.2, jaw: 0.5, Rz: -0.6, Rt: 0.3 }, 'in'],
  [-0.2, { ...LOW, fwd: -0.24, jaw: 0.6, Ry: 0.36, Rz: 0.5, Rt: 0.5 }],
  [-0.12, { ...LOW, fwd: -0.3, jaw: 0.6, Rz: -0.7, Rt: 0.3 }, 'in'],
  [-0.02, { ...LOW, low: 7, fwd: -0.4, jaw: 0.7, Rz: -0.7 }],
  [0.1, { ...LOW, low: 5, fwd: 0.3, jaw: 1, fold: 0.3 }, 'out'],
  [0.6, { ...LOW, low: 5, fwd: 0.3, jaw: 0.95, fold: 0.3 }],
  [0.74, { low: 4, pitch: -0.1, fwd: -0.1, out: 0.3, neck: -0.2, jaw: 0.5, tail: -0.1, fan: 0.7 }, 'out'],
  [1.4, {}],
];
/** Three great swallows with his head back; then the river comes up out of him. */
const REAR = { low: 0.4, pitch: -0.24, fwd: -0.2, neck: -0.62, head: -0.3, tail: -0.06, fan: 0.6, ...arms(-0.1, 0.4, 0.1) };
const POUR = { low: 4.2, pitch: 0.05, fwd: 0.24, out: 0.7, neck: 0, head: 0.06, jaw: 1.02, tail: 0.24, fan: 1, Rz: 0.4, ...arms(-0.6, 0.7, 0.2) };
const TORRENT = [
  [-0.55, {}],
  [-0.42, { ...REAR, jaw: 0.7, gulp: 0.2 }, 'out'],
  [-0.36, { ...REAR, head: -0.2, jaw: 0.04, gulp: 0.4 }],
  [-0.28, { ...REAR, jaw: 0.7, gulp: 0.4 }],
  [-0.22, { ...REAR, head: -0.2, jaw: 0.04, gulp: 0.75 }],
  [-0.15, { ...REAR, jaw: 0.6, gulp: 0.75 }],
  [-0.09, { ...REAR, neck: -0.7, head: -0.14, jaw: 0.02, gulp: 1.1 }],
  [0, { ...POUR, gulp: 1.1 }, 'in'],
  [0.8, { ...POUR, low: 4.8, gulp: 0.1 }],
  [1.0, { low: 5, pitch: 0.12, out: 0.5, neck: 0.3, head: 0.2, jaw: 0.5, tail: 0.1 }],
  [1.6, {}],
];
/** Up on his hind legs with his tail for a third, and down on both fists. */
const UP = { low: -1.6, pitch: -0.74, fwd: -0.3, neck: 0.5, head: 0.34, jaw: 0.7, tail: 0.1, fan: 1, Lz: 0.1, Rz: -0.1, ...arms(-2.3, 0.3, 0.6, -0.5) };
const DOWN = { low: 5.6, pitch: 0.24, fwd: 0.4, neck: -0.34, head: -0.16, jaw: 0.9, tail: 0.3, fan: 0.4, ...arms(-1.5, 0.12, 0.72, 0.4) };
const QUAKE = [
  [-0.55, {}],
  [-0.44, { low: 4.6, pitch: 0.12, fwd: -0.2, neck: 0.2, jaw: 0.3, ...arms(0.3, 0.3, 0) }],
  [-0.2, { ...UP, jaw: 0.5 }, 'out'],
  [-0.08, { ...UP, pitch: -0.8, low: -1.8, jaw: 0.9 }],
  [0, DOWN, 'in'],
  [0.1, { ...DOWN, low: 7.2, pitch: 0.28, ...arms(-1.5, 0.2, 0.36, 0.5) }, 'out'],
  [0.4, { ...DOWN, low: 5.6, jaw: 0.5, neck: -0.1, fan: 0.1 }],
  [1.3, {}],
];
/** Coiled down over it, the sail coming alight; and then the whole valley hears. */
const BELLOW = { low: 2.4, pitch: -0.16, neck: -0.3, out: 0.36, head: -0.44, jaw: 1.36, tail: 0.12, fan: 1.3, gulp: 0.7, ...arms(-1.0, 1.05, 0.5, -0.5) };
const ROAR = [
  [-0.55, {}],
  [-0.34, { low: 6.6, pitch: 0.16, fwd: -0.2, neck: 0.4, out: 0.2, head: 0.22, yaw: 0.36, tilt: 0.24, jaw: 0.05, wag: 0.7, fold: 0.1, gulp: 0.4, ...arms(0.5, 0.1, -0.5) }, 'out'],
  [-0.07, { low: 7.6, pitch: 0.18, fwd: -0.26, neck: 0.42, out: 0.2, head: 0.24, yaw: 0.4, tilt: 0.28, jaw: 0.02, wag: 0.8, fold: 0.16, gulp: 0.9, ...arms(0.6, 0.1, -0.6) }],
  [0.05, BELLOW, 'out'],
  [0.74, { ...BELLOW, gulp: 0.3 }],
  [0.95, { low: 3, neck: 0.1, out: 0.3, jaw: 0.5, fan: 0.5 }],
  [1.6, {}],
];
/** How low his middle is as he rolls, in units: the middle of the roll (BODY in src/entities/bossSpecialPoses.js) as well. */
export const ROLL_LOW = 17;
export const ROLL_MID = (SOBEK_FORM.hips[1] - ROLL_LOW) * U;
const SPUN = { low: ROLL_LOW, out: 1.06, neck: 0, jaw: 0.3, tail: 0, fold: 1, tuck: 1, ...arms(0.9, -0.1, -0.7) };
const DEATHROLL = [
  [-0.55, {}],
  [-0.36, { low: 5, pitch: -0.06, fwd: -0.3, neck: -0.3, jaw: 1, fan: 0.6, ...arms(0.2, 0.2, 0) }, 'out'],
  [-0.14, { low: 10, pitch: 0.04, out: 0.7, neck: 0, jaw: 1.1, fold: 0.6, tail: 0.1, ...arms(0.6, 0, -0.5) }],
  [0, { ...SPUN, low: 14, jaw: 1.1, tuck: 0.6, fold: 0.9 }],
  [0.12, { ...SPUN, jaw: 0.1 }],
  [0.86, SPUN],
  [1.08, { low: 9, pitch: -0.06, out: 0.3, neck: -0.2, jaw: 0.7, fold: 0.3, ...arms(0, 0.3, 0.2) }],
  [1.8, {}],
];
export const POSES = { snap: SNAP, rake: RAKE, tail: TAIL, rush: RUSH, torrent: TORRENT, quake: QUAKE, roar: ROAR, deathroll: DEATHROLL };

/* What he does as he stands about: he noses along the bottom, or lifts his head and tastes the air, or shows his sail. */
const NOSE = { low: 5, pitch: 0.2, out: 0.8, neck: 0.12, head: 0.06, jaw: 0.2, tail: 0.24, gulp: 0.16 };
const SCENT = { low: -0.4, pitch: -0.12, neck: -0.4, head: -0.24, jaw: 0.34, gulp: 0.3 };
const SHOW = { low: 1, pitch: -0.04, neck: -0.24, head: 0.12, jaw: 0.6, fan: 1.2, gulp: 0.6, tail: -0.06, ...arms(-0.3, 0.4, 0.2) };
/** As he catches sight of a hunter, and when he is half dead: a breath, and out. */
const DRAW = { low: 1.6, pitch: -0.2, neck: -0.42, head: -0.16, jaw: 0.4, gulp: 0.8, fan: 0.5 };

/** The blow he is in: { name, s: seconds from its landing, wind }, or null. Once a frame. */
export function actOf(m, dt) {
  const bt = stateClock(m, dt);
  const c = m.special;
  if (c && !c.broken) return { name: 'deathroll', s: c.s, wind: c.wind };
  const b = worldBlow(m);
  if (b) return { name: POSES[b.name] ? b.name : 'snap', s: blowTime(m), wind: b.wind };
  // By himself, on the landing tour: read off the state he is in.
  const st = String(m.state || '');
  const next = st.endsWith('wind') ? st.slice(0, -4) : null;
  const S = SOBEKAR_SKILLS[next || st];
  if (S) {
    m.lastAct = next || st;
    const wind = S.wind / (m.enraged || m.hp < m.maxHp / 2 ? SOBEKAR_RAGE : 1);
    return { name: next || st, s: next ? min(-1e-4, bt - wind) : bt, wind };
  }
  if (st === 'recover' && m.lastAct) return { name: m.lastAct, s: SOBEKAR_SKILLS[m.lastAct].strike + bt, wind: 1 };
  return null;
}

const mix = (P, pose, k) => {
  for (const n in pose) P[n] = lerp(P[n] || 0, pose[n], k);
};
const roundAt = (s) => clamp((s + TURN[0]) / TURN[1], 0, 1);
const eased = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);

/** His pose this frame. Returns { act, round: how far round he has turned with his tail out, in radians, cry: 0 to 1 as he roars at a hunter }. */
export function poseSobekar(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.king ||= { P: {}, v: { ...REST, ...OWN }, does: 0, cry: 9, spent: m.hp < m.maxHp * 0.5, low: 0, out: 0, yaw: 0, calm: true, fan: 0, fold: 0, lean: 0, gulp: 0, turn: 0 });
  const st = m.state || 'idle';
  const calm = /^(idle|wander|stand)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 1, every: 4.8 });
  C.t = t;
  const { pace, run, a } = C;
  const act = actOf(m, dt);
  const P = act ? poseAt(POSES[act.name], act.s, act.wind, B.P) : B.P;
  if (!act) for (const n in P) P[n] = 0;
  // One first seen in the middle of a blow comes into it by degrees, and does not turn.
  if (act && (B.s == null || act.s < B.s - 0.2)) Object.assign(B, { whole: act.s < -TURN[0], seen: 0 });
  B.s = act ? act.s : null;
  if (act && !B.whole) {
    B.seen += dt;
    for (const n in P) P[n] *= ramp(0, 0.4, B.seen) * (/^[LR][xyzt]$/.test(n) ? 0 : 1);
  }

  /* He roars as he sees something to kill, and at the roof when he is half dead. */
  if (B.calm && !calm && !act && m.serverAuthoritative && !(t - B.last < 14)) B.cry = 0;
  if (!B.spent && m.hp < m.maxHp * 0.5) Object.assign(B, { spent: true, cry: act ? 9 : 0 });
  const cried = B.cry === 0;
  if (cried) B.last = t;
  B.calm = calm;
  if (B.cry < 2) B.cry += dt;
  const into = act ? 9 : B.cry;
  const draw = ramp(0, 0.34, into) * (1 - ramp(0.38, 0.52, into));
  const cry = ramp(0.38, 0.52, into) * (1 - ramp(1.35, 1.8, into));
  mix(P, DRAW, draw);
  mix(P, BELLOW, cry * 0.9);

  /* His habits. */
  let habit = 0;
  const G = glance(m, t + 20, 8);
  if (calm) {
    const way = G.what < 0.3 ? NOSE : G.what < 0.55 ? SCENT : G.what > 0.76 ? SHOW : null;
    B.habit = way || B.habit;
    habit = way ? ramp(0.04, 0.2, G.into) * (1 - ramp(0.56, 0.72, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 4);
  const own = B.does > 0.004 && B.habit && !act ? B.habit : null;
  if (own && cry + draw < 0.01) mix(P, own, B.does);

  const v = B.v;
  for (const n in v) v[n] = 0;
  for (const n in P) v[n] = P[n];

  /* Between blows, hunting: his head goes down and out before him, and the faster he goes the lower. */
  const hunting = !calm && !act ? 1 - max(cry, draw) : 0;
  B.low += (hunting * 1.6 - B.low) * soon(dt, 4);
  B.out += (hunting * lerp(0.34, 0.6, run) - B.out) * soon(dt, 4);
  v.low += B.low + 0.6;
  v.out += B.out + 0.12 * (act ? 0 : 1);
  v.neck += 0.08 * B.out - hk * 0.2 - 0.1 * C.high * C.still * (calm ? 1 - B.does : 0) + sin(2 * a + 0.4) * 0.05 * pace;
  v.pitch += 0.02 * hunting - hk * 0.06;
  v.head += 0.1 + hk * 0.14 + 0.02 * C.breath;
  B.yaw += (C.yaw - B.yaw) * soon(dt, 3.5);
  v.yaw += B.yaw * 1.1 * (1 - B.does * 0.6) * (act ? 0.3 : 1) - hk * 0.16;
  v.tilt += C.tilt + sin(a) * 0.05 * pace;
  // As he roars, or pours the river out of himself, all of him shakes; and what he has hold of he worries as a crocodile does.
  const on = (name, from, to) => (act?.name === name && B.whole ? ramp(from, from + 0.07, act.s) * (1 - ramp(to - 0.12, to, act.s)) : 0);
  const loud = max(cry, on('roar', 0, 0.8));
  const pour = on('torrent', 0, 0.9);
  v.head += sin(t * 47) * (loud * 0.03 + pour * 0.012);
  v.neck += sin(t * 41 + 1) * (loud * 0.02 + pour * 0.012);
  v.yaw += sin(t * 5.2) * loud * 0.16;
  const worry = on('snap', 0.05, 0.5);
  v.yaw += worry * sin((act?.s || 0) * 25) * 0.34;
  v.tilt += worry * sin((act?.s || 0) * 25 + 1) * 0.5;
  v.tail += 0.04;
  const pant = C.tired * (0.12 + 0.06 * C.breath);
  v.jaw = max(v.jaw * 0.86 + loud * 0.04 * sin(t * 39), act ? 0 : max(pant, 0.1 + 0.05 * sin(t * 0.9) + hunting * 0.16), hk * 0.5);

  // He turns on one foot, and the other comes round with it.
  const round = act?.name === 'tail' && B.whole ? roundAt(act.s) : 0;
  const turning = round > 0 && round < 1 ? 1 : 0;
  for (const L of W.legs) L.held = turning;
  p.arms.forEach((arm, i) => {
    const s = i ? 'r' : 'l';
    const q = (arm.pose ||= { ...NONE });
    for (const n in q) q[n] = v[s + n];
    q.x -= hk * 0.3;
    q.z += hk * 0.2;
  });
  for (const arm of p.arms) if (arm.was != null) arm.fore.rotation.x = arm.was;
  carryTheropod(m, dt, C, v, { hit: !!act, stiff: act ? 0.9 : 0.55 });
  if (v.tuck < 0.5) for (const arm of p.arms) offFloor(m.model, arm);

  /* Rolling, his legs are drawn up against him and work like a swimming frog's. */
  if (v.tuck > 0.01) W.legs.forEach((L, i) => {
    const kick = sin((act?.s || 0) * 20 + i * PI) * 0.24;
    const go = (o, x) => o.quaternion.slerp(_q.setFromEuler(_e.set(x, 0, 0)), clamp(v.tuck, 0, 1));
    go(L.hip, -0.7 + kick);
    go(L.knee, 1.6 - kick);
    go(L.foot, -1.2);
    if (L.toes) go(L.toes, 0.7);
  });

  /* His throat: it fills as he drinks, and flutters as a crocodile's does when he is hot. */
  B.gulp += (v.gulp - B.gulp) * soon(dt, act ? 24 : 6);
  const full = B.gulp + 0.05 * sin(t * 13) * (0.3 + C.tired + 0.6 * (own === SCENT ? B.does : 0)) + 0.05 * C.breath;
  p.pouch.scale.set(1 + 0.42 * full, 1 + 0.62 * full, 1 + 0.2 * full);

  /* The sail. */
  const k = soon(dt, act ? 18 : 5);
  const hot = (m.sailHeat || 0) * 0.35;
  for (const [n, to] of [['fan', v.fan + (act ? 0 : 0.16 * hunting + 0.1 * C.breath) + hot - 0.3 * hk], ['fold', v.fold + 0.12 * run * pace], ['lean', v.lean + sin(a) * 0.12 * pace], ['turn', clamp(m.yawRate || 0, -2.4, 2.4) + (turning ? 2.6 : 0)]]) B[n] += (to - B[n]) * k;
  drawSkin(m.model, { t, fan: clamp(B.fan, -0.3, 1.4), fold: clamp(B.fold, 0, 1), lean: B.lean, turn: B.turn, whip: m.carried.wag.v + (turning ? -9 : 0), droop: 0, go: pace });
  return { act, whole: B.whole, round: round < 1 ? eased(round) * TAU : 0, cry, cried, loud };
}
const TIPS = [[-1.05, -9.6, 1], [0.9, -7.8, -0.4], [0.2, -7.4, -1.6]];
/** His arms are long: stooping, he bends them at the elbow until his claws only rest on the ground. */
function offFloor(model, arm, floorAt = 0) {
  const { fore, hand, side } = arm;
  arm.was = fore.rotation.x;
  const { chest, body } = model.parts;
  for (const o of [body, chest, arm.up, hand]) o.updateMatrix();
  M[0].multiplyMatrices(body.matrix, chest.matrix).multiply(arm.up.matrix);
  for (let i = 0; i < 9; i++) {
    fore.updateMatrix();
    M[1].multiplyMatrices(M[0], fore.matrix).multiply(hand.matrix);
    const e = M[1].elements;
    let low = 1e9;
    for (const [x, y, z] of TIPS) low = min(low, (e[1] * x * side + e[5] * y + e[9] * z) * U + e[13]);
    if (low > floorAt + 0.07) return;
    fore.rotation.x -= 0.03 + clamp((floorAt + 0.07 - low) * 0.7, 0, 0.3);
  }
}
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** How many seconds he takes to go over. */
export const OVER = 1.25;
/** Struck down. `roll` is how far over on his side the whole of him is turned. Returns how far he is off the ground. */
export function fallSobekar(m, dt, u, side, roll) {
  const up = fallTheropod(m, dt, u, side, { over: OVER, lie: 8.2, out: 8.6, hop: 6, sag: 0.34, gather: 0.44 });
  const { parts: p } = m.model;
  const f = falling(u, OVER);
  // The arm that is under him is folded in beneath his breast.
  p.arms.forEach((arm) => Object.assign((arm.pose ||= { ...NONE }), NONE, arm.side === side ? null : { z: -0.75 * f.over, e: -0.5 * f.over, h: 0.4 * f.over }));
  if (f.over < 0.5) for (const arm of p.arms) offFloor(m.model, arm, -up);
  p.pouch.scale.lerp(_p.set(0.9, 0.7, 1), soon(dt, 3));
  // The sail goes up with the last breath in him, and then lies where it falls.
  const last = ramp(0, 0.4, u) * (1 - ramp(0.5, 1.1, u));
  drawSkin(m.model, { ...FLAT, t: u * 2, fan: last * 1.2, fold: 0.34 * f.limp, whip: 0, droop: -side * 0.7 * ramp(0.7, 1.7, u), ground: { x: sin(roll), y: cos(roll), d: up } });
  return up;
}

const _w = new THREE.Vector3();
/** Where his jaws are, in the world: `ahead` 0 at the hinge of them and 1 at his snout. */
export function mouthOf(m, ahead = 0.8, out = _w) {
  return m.model.parts.head.localToWorld(out.set(0, -2.2 * U, (3 + 17 * ahead) * U));
}
