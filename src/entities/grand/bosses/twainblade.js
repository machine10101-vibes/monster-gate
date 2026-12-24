import * as THREE from 'three';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, beam, boom, chime, gather, lane, later, rise, scatter, thud } from '../looks.js';
import { P, along } from '../track.js';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { buildHeld, meshGear } from '../../humanoid.js';
import { gearMaterial } from '../../gearMesh.js';
import { buildTrophies } from '../../weaponModels.js';
import { forge } from '../../forgeKit.js';
import { starlight, sunlight, wrapT } from '../orreryKit.js';
import { clamp } from '../../../engine/voxel.js';

/**
 * Vaelis Twainblade, Keeper of the fourth hall of the Starfall Orrery (src/data/grandBosses.js): one elf in two halves
 * that never closed. His right is the sun's and his left is the moon's, and each has a sword of its own. He fights as two
 * would who had practised it: what the one opens the other shuts. He crosses them, he goes through a hunter and is
 * standing behind them, he turns with both held out, he brings both down as one star and it breaks into halves, and he
 * throws them, because they come back.
 */
const S = LOOKS.star, SUN = LOOKS.sun, MOON = LOOKS.moon;
const KIT = GRAND_KITS.twainblade.kit;
/** A side of him by its number: 1 the sun's (his weapon hand, +x of the model), -1 the moon's. */
const sideOf = (k) => (k > 0 ? SUN : MOON);
/** A place `out` to his weapon side of (x, z) and `ahead` of it. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });

/* ------------------------------ what he throws ------------------------------ */

/** A star of eight points, the four long ones a sword's length: gold to one side of it and silver to the other. It faces along z. */
const starHalf = (k) => {
  const f = forge({ K: 1.5, x: 26, y: 5, z: [-26, 26] });
  f.fill(k > 0 ? 0 : -25, -4, -25, k > 0 ? 25 : 0, 4, 25, (x, y, z) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x), n = (a / (Math.PI * 2)) * 8, w = Math.abs(wrapT(n + 0.5, 1) - 0.5) * 2;
    const r = 4 + (Math.round(n) & 1 ? 8 : 20) * (1 - w) ** 2.4;
    return d > r || Math.abs(y) > 3.4 * (1 - d / r) + 0.5 ? null : (k > 0 ? sunlight : starlight)(1 - d / (r * 1.15));
  });
  const g = new THREE.Group(), half = meshGear(f.done(), gearMaterial());
  half.rotation.x = -Math.PI / 2;
  g.add(half);
  return g;
};
const sunHalf = () => starHalf(1), moonHalf = () => starHalf(-1);
/** A sword let go of, about the middle of its length and lying flat. */
const thrown = (kind) => { const g = new THREE.Group(), b = buildHeld(kind); b.position.z = -0.42; g.add(b); return g; };
const dawn = () => thrown('vaelisdual'), dusk = () => thrown('vaelisdusk');

/* ------------------------------ his body ------------------------------ */

/** The left of each limb's piece, where the hunter's rig has hung the right one twice (src/entities/humanoid.js). */
const moonside = new Map();
function partSides(H) {
  const pieces = ['arms', 'legs', 'boots'].flatMap((slot) => buildTrophies('twainset', slot));
  const first = (o) => { let g = null; o.traverse((q) => { if (!g && q.isMesh) g = q.geometry; }); return g; };
  const hung = (root, at) => { let g = null; root.traverse((o) => { if (o.userData.trophy === at) g = o; }); return g; };
  for (const { at, r } of pieces) {
    const [R, L] = ['shoulder', 'forearm', 'hand'].includes(at) ? [H.armR, H.armL] : [H.legR, H.legL];
    const mine = hung(L, at);
    if (!r.left || !mine || first(mine) !== first(hung(R, at))) continue;
    if (!moonside.has(at)) moonside.set(at, meshGear(r.left, gearMaterial()));
    mine.clear();
    for (const c of moonside.get(at).children) {
      const own = c.clone();
      own.userData.sharedGeo = true;
      if (own.material.isMeshBasicMaterial) own.material.toneMapped = false;
      mine.add(own);
    }
  }
}

const NAPE = 0.56;
function build() {
  return buildSuited({
    armor: { helm: 'twainset', chest: 'twainset', arms: 'twainset', legs: 'twainset', boots: 'twainset' },
    look: { skin: 0xe8dcd0, hairStyle: 'bald', eye: 0xffe9a0, tunic: 0x2a2838, sleeve: 0x2a2838, pants: 0x2a2838, boots: 0x2a2838 },
    // An elf: long in the leg, narrow, and small in the head.
    form: { shoulders: 1, hips: 0.92, head: [0.92, 0.92, 0.92], chest: [0.96, 1.03, 0.96], arm: [0.86, 1.08, 0.86], fore: [0.86, 1.08, 0.86], hand: [0.88, 0.88, 0.88], thigh: [0.9, 1.24, 0.9], shin: [0.9, 1.22, 0.9], foot: [0.92, 1, 0.98] },
    right: { kind: 'vaelisdual', s: 1.24 },
    left: { kind: 'vaelisdusk', s: 1.24 },
    extras(parts, H) {
      partSides(H);
      // The mirrored blade is turned the other way about, to have its edge down too.
      parts.suit.left.rotation.z = Math.PI / 2;
      // The two tails hang from the nape, not from the belt.
      const tails = new THREE.Group();
      tails.position.set(0, NAPE, -0.24);
      for (const c of [...H.backTrophy.children]) { c.position.y -= NAPE; c.position.z += 0.24; tails.add(c); }
      H.backTrophy.add(tails);
      parts.tails = tails;
    },
  });
}

const Q = new THREE.Quaternion(), N = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** The left's blade held to a line of its own, as `aim` holds the right's: `yaw` round toward his left, `k` how far. */
function aimLeft(p, pitch, yaw, roll, k) {
  if (!(k > 0.001)) return;
  const H = p.suit;
  H.wristL.getWorldQuaternion(N).invert();
  p.hip.parent.getWorldQuaternion(Q);
  N.multiply(Q).multiply(Q.setFromEuler(E.set(pitch, -yaw, -roll)));
  H.offhand.quaternion.slerp(N, Math.min(1, k));
}

/* ------------------------------ how he moves ------------------------------ */

/** Side on, up on his toes: Dusk out before him and Dawn held back over the shoulder. */
const STAND = P({ lean: 0.05, twist: 0.42, rx: -0.75, rz: 1.0, re: -1.5, rb: -2.0, lx: -1.12, lz: 0.16, le: -0.55, wl: -0.3, ll: -0.34, lr: 0.32, kl: 0.3, kr: 0.36, crouch: 0.05, hy: -0.2 });
/** Seconds into the throw that each blade is back in its hand. */
const CAUGHT = 0.62;

/** Both blades to a line of their own: [seconds, how far], and the pitch and spread they are held at. */
const leftLine = (rows) => (p, s, i) => {
  const of = (n) => along(rows.map(([at, v]) => [at, v[n]]), s, i.windS, i.wrote);
  aimLeft(p, of(0), of(1), of(2), of(3));
};

const moves = {
  // Both arms out wide, and shut: Dawn from the right and Dusk from the left, through the same hunter at the same time.
  crosscut: {
    rows: [
      [-0.75, null],
      [-0.44, P({ lean: -0.1, twist: 0, rx: -1.5, rz: 1.35, re: -0.7, rb: -2.2, lx: -1.5, lz: 1.35, le: -0.7, wl: -2.2, ll: -0.3, lr: 0.28, kl: 0.4, kr: 0.36, crouch: 0.12, fwd: -0.1, hx: 0.1 })],
      [-0.12, P({ lean: -0.18, twist: 0, rx: -1.62, rz: 1.62, re: -0.85, rb: -2.5, lx: -1.62, lz: 1.62, le: -0.85, wl: -2.5, ll: -0.34, lr: 0.3, kl: 0.5, kr: 0.44, crouch: 0.18, fwd: -0.18, hx: 0.16 })],
      [0, P({ lean: 0.34, rx: -1.45, rz: 0.1, re: -0.2, rb: -0.1, aim: 1, ay: 0.1, lx: -1.35, lz: 0.1, le: -0.2, wl: 0, ll: -0.85, lr: 0.62, kl: 0.72, kr: 0.2, crouch: 0.14, fwd: 0.42, hx: -0.1 }), 'in'],
      [0.1, P({ lean: 0.44, rx: -1.15, rz: -0.72, re: -0.2, rb: 0.5, aim: 1, ay: -1.1, lx: -1.0, lz: -0.72, le: -0.25, wl: 0.5, ll: -0.95, lr: 0.7, kl: 0.85, kr: 0.2, crouch: 0.16, fwd: 0.5, hx: -0.2 }), 'out'],
      [0.32, P({ lean: 0.4, rx: -1.1, rz: -0.76, re: -0.25, rb: 0.56, aim: 1, ay: -1.2, lx: -0.95, lz: -0.76, le: -0.3, wl: 0.56, ll: -0.9, lr: 0.66, kl: 0.8, kr: 0.2, crouch: 0.15, fwd: 0.48, hx: -0.16 })],
      [0.68, null],
    ],
    body: leftLine([[-0.12, [0, 0, 0, 0]], [0, [-0.1, 0.1, 0, 1]], [0.1, [0.5, -1.1, 0, 1]], [0.36, [0.56, -1.2, 0, 1]], [0.62, [0, 0, 0, 0]]]),
    live(m, i) {
      if (i.at < -0.1) for (const k of [1, -1]) gather(m, sideOf(k), i.point(-0.2, 1.7, -k * 0.95), { rate: 12, r: 1.4, key: `cut${k}` });
    },
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.5, 0.85);
      // An X in the air: down from his right in gold and down from his left in silver.
      for (const k of [1, -1]) {
        const L = sideOf(k);
        g.vfx.slashArc(at.x, at.y, at.z, yaw, { radius: 5.4, thick: 2, sweep: 2.5, color: L.hue, hot: L.hi, tilt: k * 0.66, flip: -k, life: 0.3 });
        g.vfx.slashArc(at.x, at.y + 0.06, at.z, yaw, { radius: 5.2, thick: 0.6, sweep: 2.3, color: L.hi, hot: 0xffffff, tilt: k * 0.66, flip: -k, life: 0.22, delay: 0.03 });
        beam(g, L, point(1.6, 2.1, -k * 1.7), point(2.5, 0.12, k * 1.7), 0.42, 0.34);
        const f = beside(q.x, q.z, yaw, 0.6, -k * 1.5);
        scatter(g, f.x, q.y + 0.5, f.z, [L.hi, L.hue], 14, 5, 0.1, 0.7, 4, 3);
      }
      boom(g, S, q.x, q.y, q.z, q.r, { k: 0.6 });
      thud(g, 80, 700, 0.15);
      sfx(1300, 0.16, 'sawtooth', 0.05, -900);
      later(g, 0.05, () => sfx(1750, 0.16, 'sawtooth', 0.05, -1200));
      shake(0.42);
    },
  },

  // Down on his toes with both swords out behind him; then he is on the other side of whoever it was.
  passing: {
    rows: [
      [-0.85, null],
      [-0.5, P({ lean: 0.62, twist: 0.2, rx: 0.5, rz: 0.5, re: -0.3, rb: 2.3, lx: 0.5, lz: 0.5, le: -0.3, wl: 2.3, ll: -0.9, lr: 0.75, kl: 1.0, kr: 0.6, crouch: 0.2, fwd: -0.1, hx: -0.5 })],
      [-0.12, P({ lean: 0.82, twist: 0.26, rx: 0.8, rz: 0.55, re: -0.25, rb: 2.5, lx: 0.8, lz: 0.55, le: -0.25, wl: 2.5, ll: -1.1, lr: 0.95, kl: 1.3, kr: 0.8, crouch: 0.28, fwd: -0.24, hx: -0.66 })],
      [0, P({ lean: 0.66, twist: 0.1, rx: 0.2, rz: 0.9, re: -0.2, rb: 1.9, lx: 0.2, lz: 0.9, le: -0.2, wl: 1.9, crouch: 0.12, fwd: 0.1, hx: -0.5 }), 'in'],
      [0.16, P({ lean: 0.5, twist: -0.1, rx: -1.4, rz: 0.5, re: -0.2, rb: 0.1, aim: 1, ay: 0.5, lx: -1.4, lz: 0.5, le: -0.2, wl: 0.1, crouch: 0.1, fwd: 0.2, hx: -0.4 })],
      [0.32, P({ lean: 0.34, twist: 0, rx: -1.3, rz: 1.5, re: -0.1, rb: 0.1, aim: 1, ay: 1.5, lx: -1.3, lz: 1.5, le: -0.1, wl: 0.1, crouch: 0.14, fwd: 0.16, hx: -0.2 })],
      [0.56, P({ lean: 0.2, twist: 0, rx: -1.1, rz: 1.45, re: -0.15, rb: 0.2, aim: 1, ay: 1.8, lx: -1.1, lz: 1.45, le: -0.15, wl: 0.2, ll: -0.7, lr: 0.6, kl: 0.8, kr: 0.3, crouch: 0.16, fwd: 0.1, hx: 0.3 }), 'out'],
      [0.98, null],
    ],
    body: leftLine([[0, [0, 0, 0, 0]], [0.16, [0.1, 0.5, 0, 1]], [0.32, [0.1, 1.5, 0, 1]], [0.6, [0.2, 1.8, 0, 1]], [0.86, [0, 0, 0, 0]]]),
    live(m, i) {
      if (i.at < 0) for (const k of [1, -1]) rise(m, sideOf(k), i.point(-0.9, 0.5, -k * 0.5), { rate: 14, r: 0.5, up: 0.7, key: `run${k}` });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // Two lines run out beside each other, and what was between them is cut twice.
      for (const k of [1, -1]) {
        const L = sideOf(k), a = beside(x, z, yaw, 0, k * 0.85);
        lane(g, L, a.x, y, a.z, yaw, 0.6, s.l, s.w * 0.4, { secs: 0.34, k: 0.34, tear: k > 0 });
        for (let n = 1; n <= 4; n++) later(g, n * 0.075, () => {
          const q = beside(x, z, yaw, (s.l * n) / 4 - 1.4, 0);
          g.vfx.slashArc(q.x, y + 1.3, q.z, yaw, { radius: 2.5, thick: 0.9, sweep: 2.1, color: L.hue, hot: L.hi, tilt: k * 0.5, flip: -k, life: 0.2 });
        });
      }
      const end = beside(x, z, yaw, s.l, 0);
      later(g, 0.34, () => { g.vfx.ring(end.x, y + 0.15, end.z, { color: S.hue, r0: 0.4, r1: s.w, life: 0.4, thick: 0.3 }); sfx(1900, 0.5, 'triangle', 0.08, -200); });
      thud(g, 64, 900, 0.14);
      sfx(520, 0.4, 'sawtooth', 0.07, 900);
      shake(0.36);
    },
  },

  // Wound up tight with his arms round himself; then round, and round again, with both of them held out.
  twinwheel: {
    rows: [
      [-0.95, null],
      [-0.56, P({ lean: 0.18, twist: 0.85, rx: -1.2, rz: -0.75, re: -1.1, rb: 0.2, aim: 1, ay: -1.5, lx: -1.0, lz: -0.75, le: -1.1, wl: 0.3, ll: -0.4, lr: 0.34, kl: 0.7, kr: 0.7, crouch: 0.26, hx: 0.3, spin: 0.35 })],
      [-0.12, P({ lean: 0.24, twist: 1.15, rx: -1.15, rz: -0.85, re: -1.25, rb: 0.3, aim: 1, ay: -1.9, lx: -0.95, lz: -0.85, le: -1.25, wl: 0.4, ll: -0.44, lr: 0.38, kl: 0.8, kr: 0.8, crouch: 0.32, hx: 0.4, spin: 0.6 })],
      [0, P({ lean: 0.06, twist: 0.2, rx: -1.35, rz: 1.45, re: -0.08, rb: 0.02, aim: 1, ay: 1.4, lx: -1.35, lz: 1.45, le: -0.08, wl: 0.02, ll: -0.2, lr: 0.3, kl: 0.24, kr: 0.9, crouch: 0.1, spin: -0.7 }), 'in'],
      [0.46, P({ lean: 0.04, twist: -0.1, rx: -1.35, rz: 1.5, re: -0.05, rb: 0.02, aim: 1, ay: 1.45, lx: -1.35, lz: 1.5, le: -0.05, wl: 0.02, ll: -0.15, lr: 0.25, kl: 0.2, kr: 1.1, crouch: 0.08, spin: -11.2 }), 'out'],
      [0.66, P({ lean: 0.2, twist: -0.35, rx: -1.0, rz: 1.2, re: -0.3, rb: 0.3, aim: 0.8, ay: 1.5, lx: -1.0, lz: 1.2, le: -0.3, wl: 0.3, ll: -0.5, lr: 0.5, kl: 0.7, kr: 0.5, crouch: 0.22, spin: -12.4 })],
      [1.05, null],
    ],
    body: leftLine([[-0.95, [0, 0, 0, 0]], [-0.56, [0.3, -1.5, 0, 1]], [-0.12, [0.4, -1.9, 0, 1]], [0, [0.02, 1.4, 0, 1]], [0.46, [0.02, 1.45, 0, 1]], [0.66, [0.3, 1.5, 0, 0.8]], [0.95, [0, 0, 0, 0]]]),
    live(m, i) {
      if (i.at < 0) gather(m, S, i.point(0, 1.1), { rate: 24, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // A wheel of two rims, half of each: gold runs into silver and silver into gold.
      for (let n = 0; n < 4; n++) later(g, n * 0.11, () => {
        for (const k of [1, -1]) {
          const L = sideOf(k), a = yaw + (k > 0 ? 0 : Math.PI) - n * 2.1;
          g.vfx.slashArc(x, y + 1.9 - n * 0.32, z, a, { radius: s.r * (0.72 + n * 0.09), thick: 1.7, sweep: 2.9, color: L.hue, hot: L.hi, flip: -1, life: 0.3 });
        }
        sfx(700 + n * 180, 0.14, 'sawtooth', 0.05, -300);
      });
      g.vfx.ring(x, y + 0.12, z, { color: S.hue, r0: 0.8, r1: s.r * 1.04, life: 0.5, thick: 0.26 });
      g.vfx.flash(x, y + 1.4, z, S.hi, 4, 0.3, 14);
      for (let n = 0; n < 10; n++) {
        const L = sideOf(n & 1 ? 1 : -1), a = yaw + (n / 10) * Math.PI * 2;
        later(g, (n % 5) * 0.05, () => {
          scatter(g, x + Math.sin(a) * s.r * 0.8, y + 0.5, z + Math.cos(a) * s.r * 0.8, [L.hi, L.hue], 5, 3.4, 0.1, 0.7, 2, 2.4);
          g.vfx.prism(x + Math.sin(a) * s.r * 0.86, y, z + Math.cos(a) * s.r * 0.86, { w: 0.5, h: 2.2, color: L.hue, core: L.hi, rise: 0.05, hold: 0.08, fall: 0.3, taper: 0.2, alpha: 0.7, kind: 'light' });
        });
      }
      thud(g, 58, 420, 0.16);
      shake(0.45);
    },
  },

  // He goes up with the two swords together over his head and a star between them, and comes down with one in each half.
  bothhalves: {
    rows: [
      [-1.15, null],
      [-0.74, P({ lean: 0.16, rx: -1.0, rz: 0.1, re: -1.4, rb: -1.3, aim: 1, ay: -0.1, lx: -1.0, lz: 0.1, le: -1.4, wl: -1.3, ll: -0.2, lr: 0.2, kl: 0.9, kr: 0.9, crouch: 0.42, hx: 0.3 })],
      [-0.3, P({ lean: -0.14, rx: -2.95, rz: -0.06, re: -0.12, rb: -1.6, aim: 1, lx: -2.95, lz: -0.06, le: -0.12, wl: -1.6, ll: -0.35, lr: 0.5, kl: 0.9, kr: 0.9, up: 0.85, hx: -0.6 }), 'out'],
      [-0.12, P({ lean: -0.22, rx: -3.0, rz: -0.06, re: -0.2, rb: -1.75, aim: 1, lx: -3.0, lz: -0.06, le: -0.2, wl: -1.75, ll: -0.3, lr: 0.6, kl: 1.1, kr: 1.2, up: 1.0, hx: -0.5 })],
      [0, P({ lean: 0.62, rx: -1.0, rz: 0.75, re: -0.1, rb: 0.62, aim: 1, ay: 0.9, lx: -1.0, lz: 0.75, le: -0.1, wl: 0.62, ll: -1.25, lr: 0.5, kl: 1.35, kr: 1.2, crouch: 0.16, hx: 0.1 }), 'in'],
      [0.42, P({ lean: 0.66, rx: -0.95, rz: 0.95, re: -0.1, rb: 0.56, aim: 1, ay: 1.15, lx: -0.95, lz: 0.95, le: -0.1, wl: 0.56, ll: -1.28, lr: 0.5, kl: 1.4, kr: 1.24, crouch: 0.16, hx: 0.2 })],
      [0.95, null],
    ],
    body: leftLine([[-1.15, [0, 0, 0, 0]], [-0.74, [-1.3, -0.1, 0, 1]], [-0.3, [-1.6, 0, 0, 1]], [-0.12, [-1.75, 0, 0, 1]], [0, [0.62, 0.9, 0, 1]], [0.42, [0.56, 1.15, 0, 1]], [0.8, [0, 0, 0, 0]]]),
    stage(put, s, i) {
      const { m } = i, at = m.windAt || m;
      if (s < 0) {
        // It grows where the points meet.
        const k = clamp((s + i.windS * 0.72) / (i.windS * 0.5), 0, 1), up = along([[-0.74, 2.3], [-0.3, 3.95], [-0.12, 4.1], [0, 0.9]], s, i.windS, i.wrote);
        const q = beside(m.x, m.z, m.yaw, s > -0.1 ? 0.4 : 0.05, 0);
        for (const h of [1, -1]) put(`star${h}`, h > 0 ? sunHalf : moonHalf, q.x, m.y + up * 1.75, q.z, { ry: m.yaw, rz: s * 2.4, s: k * 4 * (1 + Math.sin(i.t * 30) * 0.05) });
        return;
      }
      // And breaks: a half of it down each of the four lanes, gold and silver by turns.
      const k = clamp(s / 0.34, 0, 1), far = 1 + (KIT.skills.bothhalves.l - 1.4) * (1 - (1 - k) ** 1.7), gone = clamp((0.6 - s) / 0.22, 0, 1);
      KIT.lines('bothhalves', at.yaw).forEach((a, n) => {
        put(`half${n}`, n & 1 ? moonHalf : sunHalf, at.x + Math.sin(a) * far, m.y + 1.3, at.z + Math.cos(a) * far, { ry: a + Math.PI / 2, rx: 0.55, rz: -s * 17, s: 3.6 * gone });
      });
    },
    live(m, i) {
      if (i.at < -0.15) for (const k of [1, -1]) gather(m, sideOf(k), i.point(0, 2.7, -k * 0.2), { rate: 16, r: 2, key: `join${k}` });
    },
    strike(m, { g, s, x, y, z, lines, shake }) {
      boom(g, S, x, y, z, 3, { k: 0.8, light: 6 });
      lines.forEach((a, n) => lane(g, n & 1 ? MOON : SUN, x, y, z, a, 1.2, s.l, s.w, { secs: 0.32, k: 0.42 }));
      thud(g, 46, 300, 0.22);
      chime(g, 880, 0.09, 4);
      shake(0.6);
    },
  },

  // Both of them back over his shoulders, and thrown: out along the two sides, across, and home up the middle.
  bladetoss: {
    rows: [
      [-0.95, null],
      [-0.54, P({ lean: -0.14, twist: 0, rx: -2.3, rz: 0.6, re: -1.5, rb: -2.7, lx: -2.3, lz: 0.6, le: -1.5, wl: -2.7, ll: -0.5, lr: 0.4, kl: 0.4, kr: 0.6, crouch: 0.1, fwd: -0.12, hx: -0.1 })],
      [-0.1, P({ lean: -0.3, twist: 0, rx: -2.6, rz: 0.66, re: -1.75, rb: -3.1, lx: -2.6, lz: 0.66, le: -1.75, wl: -3.1, ll: -0.7, lr: 0.44, kl: 0.9, kr: 0.66, crouch: 0.12, fwd: -0.22, hx: 0 })],
      [0, P({ lean: 0.42, rx: -1.5, rz: 0.36, re: -0.12, rb: 0, lx: -1.5, lz: 0.36, le: -0.12, wl: 0, ll: -0.8, lr: 0.62, kl: 0.6, kr: 0.24, crouch: 0.12, fwd: 0.3, hx: -0.3 }), 'in'],
      [0.14, P({ lean: 0.5, rx: -0.95, rz: 0.72, re: -0.1, rb: 0.3, lx: -0.95, lz: 0.72, le: -0.1, wl: 0.3, ll: -0.84, lr: 0.66, kl: 0.66, kr: 0.24, crouch: 0.14, fwd: 0.34, hx: -0.4 }), 'out'],
      [0.44, P({ lean: 0.02, rx: -1.35, rz: 0.5, re: -0.4, rb: -0.7, lx: -1.35, lz: 0.5, le: -0.4, wl: -0.7, ll: -0.42, lr: 0.4, kl: 0.4, kr: 0.36, crouch: 0.08, fwd: 0.1, hx: 0 })],
      [CAUGHT, P({ lean: -0.1, rx: -1.5, rz: 0.44, re: -0.55, rb: -0.9, lx: -1.5, lz: 0.44, le: -0.55, wl: -0.9, ll: -0.36, lr: 0.36, kl: 0.3, kr: 0.34, crouch: 0.06, fwd: -0.06, hx: 0.05 })],
      [0.8, P({ lean: -0.06, rx: -0.9, rz: 0.95, re: -0.9, rb: -1.7, lx: -0.9, lz: 0.95, le: -0.9, wl: -1.7, ll: -0.34, lr: 0.34, kl: 0.3, kr: 0.34, crouch: 0.06, hx: 0.05 })],
      [1.15, null],
    ],
    stage(put, s, i) {
      if (s <= 0 || s >= CAUGHT) return;
      const { m } = i, at = m.windAt || m, k = KIT.skills.bladetoss;
      for (const h of [1, -1]) {
        // Out along its own side, and home up the middle by way of the far end.
        const out = s < 0.32, t = out ? s / 0.32 : (s - 0.32) / (CAUGHT - 0.32);
        const far = out ? 1.6 + (k.l - 2) * (1 - (1 - t) ** 1.6) : k.l - 0.4 + (1.7 - k.l) * t ** 1.4;
        const a = at.yaw + h * k.spread * (out ? 1 : (1 - t) ** 2.2);
        put(`thrown${h}`, h > 0 ? dawn : dusk, at.x + Math.sin(a) * far, m.y + 1.5 + Math.sin(t * Math.PI) * 0.25, at.z + Math.cos(a) * far, { ry: -h * s * 34, rx: 0.34, s: 3.1 });
      }
    },
    live(m, i) {
      if (i.at < 0) for (const k of [1, -1]) rise(m, sideOf(k), i.point(-0.35, 1.9, -k * 0.55), { rate: 12, r: 0.3, up: 0.8, key: `cock${k}` });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const [left, mid, right] = lines;
      for (const [a, L] of [[left, MOON], [right, SUN]]) {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.3, k: 0.3, tear: false });
        for (let n = 1; n <= 5; n++) later(g, n * 0.055, () => {
          const d = (s.l * n) / 5 - 1;
          g.vfx.slashArc(x + Math.sin(a) * d, y + 1.4, z + Math.cos(a) * d, a, { radius: 1.8, thick: 0.6, sweep: 4.4, color: L.hue, hot: L.hi, flip: L === SUN ? -1 : 1, life: 0.2 });
        });
      }
      later(g, 0.32, () => {
        lane(g, S, x + Math.sin(mid) * s.l, y, z + Math.cos(mid) * s.l, mid + Math.PI, 0.4, s.l - 1.6, s.w, { secs: 0.28, k: 0.3, tear: false });
        sfx(620, 0.3, 'sawtooth', 0.05, 700);
      });
      later(g, CAUGHT, () => { sfx(1500, 0.3, 'triangle', 0.09, -100); sfx(1130, 0.3, 'triangle', 0.07, -80); });
      thud(g, 90, 640, 0.12);
      sfx(480, 0.34, 'sawtooth', 0.07, 800);
      shake(0.3);
    },
  },
};
for (const [k, v] of Object.entries(moves)) {
  // What a track of its own needs to stretch as the body's does.
  const { body, stage } = v, wrote = KIT.skills[k].wind;
  if (body) v.body = (p, s, i, m) => body(p, s, { ...i, wrote }, m);
  if (stage) v.stage = (put, s, i) => stage(put, s, { ...i, wrote });
}

export default makeGrand('twainblade', {
  look: S,
  height: 2.4,
  rageText: 'THE TWO HALVES AGREE ON YOU',
  pal: { arc: { color: SUN.hue, hot: S.hi } },
  build,
  man: {
    stand: STAND,
    walk: { stride: 0.56, knee: 0.8, arm: 0.1, twist: 0.08, roll: 0.03, lean: 0.12, bob: 0.03, pace: 2.6 },
    moves,
    idle(T, t) {
      // They take it in turns: now the one leads and now the other, and his head goes over to whichever has the word.
      const k = Math.sin(t * 0.7), turn = Math.sign(k) * Math.min(1, Math.abs(k) * 2.4);
      T.roll += turn * 0.05;
      T.side += turn * 0.03;
      T.hy += turn * 0.22;
      T.rb += Math.max(0, turn) * 0.3;
      T.wl -= Math.max(0, -turn) * 0.35;
      T.lz += Math.max(0, -turn) * 0.2;
    },
    fall: [
      [0, null],
      [0.4, P({ lean: -0.2, rx: -0.6, rz: 1.1, re: -0.3, rb: 0.3, lx: -0.6, lz: 1.1, le: -0.3, wl: 0.3, ll: 0.1, lr: 0, kl: 1.0, kr: 0.9, hx: -0.5 })],
      [0.95, P({ lean: 0.36, rx: -0.3, rz: 0.5, re: -0.3, rb: 1.2, lx: -0.3, lz: 0.5, le: -0.3, wl: 1.2, ll: 0.1, lr: 0, kl: 1.6, kr: 1.55, hx: 0.5 }), 'in'],
      [1.5, P({ lean: 0.1, rx: -1.0, rz: 1.35, re: -0.2, rb: -0.1, lx: -1.0, lz: 1.35, le: -0.2, wl: -0.1, ll: 0.12, lr: 0.12, kl: 0.4, kr: 0.36, hx: -0.2, tip: 1.42, up: 0.16 }), 'in'],
    ],
    extra(p, i) {
      const H = p.suit;
      // A hand is empty while what it threw is in the air.
      const away = !i.dead && i.atk === 'bladetoss' && i.at > 0 && i.at < CAUGHT;
      H.right.visible = H.left.visible = !away;
      const back = clamp(0.04 - i.sp.lean * 0.75 + (i.gait || 0) * 0.35 + (i.running ? 0.75 : 0) + Math.sin(i.t * 1.7) * 0.03, -0.1, 1.3);
      const k = Math.min(1, i.dt * 8);
      p.tails.rotation.x += (back - p.tails.rotation.x) * k;
      p.tails.rotation.z = Math.sin(i.t * 1.2) * 0.03 + Math.sin(i.c || 0) * 0.05 * (i.gait || 0);
    },
  },
  tones: { crosscut: [420, 0.4, 'triangle'], passing: [260, 0.5, 'sawtooth'], twinwheel: [330, 0.6, 'triangle'], bothhalves: [520, 0.9, 'triangle'], bladetoss: [380, 0.5, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Warm on the one side of him and cold on the other, always.
    for (const k of [1, -1]) rise(m, sideOf(k), i.point(0, 0.3, -k * 0.4), { rate: i.enraged ? 11 : 3, r: 0.4, up: 0.9, key: `side${k}` });
    if (i.enraged) rise(m, S, i.point(0.1, 0.9), { rate: 10, r: 0.15, up: 1.8, key: 'seam' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
