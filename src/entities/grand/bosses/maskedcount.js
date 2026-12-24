import * as THREE from 'three';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, boom, chime, gather, lane, later, rise, scatter, thud } from '../looks.js';
import { P, along } from '../track.js';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { buildHeld, meshGear } from '../../humanoid.js';
import { gearMaterial } from '../../gearMesh.js';
import { forge, met, tone } from '../../forgeKit.js';
import { C, drape, noise, step, wrapT } from '../castleKit.js';
import { ribbon, vizard } from '../wear/vey.js';
import { monsterEvents } from '../../monsterDice.js';
import { clamp } from '../../../engine/voxel.js';

/**
 * Lucent Vey, the Count of Masks, in the ballroom of Castle Sangrave (src/data/grandBosses.js): a slender duellist who
 * has not sat down since the music stopped. The Compliment is in his right hand and the Reply in his left, half a cloak
 * hangs off the one shoulder, and the faces of everybody who has danced with him go round him, still in time. Each
 * attack is a figure of the dance: it has an opening, a step, and an end, and he holds the end.
 */
const W = LOOKS.waltz, S = LOOKS.silver, ROSE = LOOKS.rose;
const KIT = GRAND_KITS.maskedcount.kit, SK = KIT.skills;
const TAU = Math.PI * 2, Q = new THREE.Quaternion(), V = new THREE.Vector3();
/** Where the attack is struck from: it follows him for the first of the windup and is then where it was. */
const from = (m) => { const at = m.windAt || m; return [at.x, at.z, at.yaw]; };
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });
/** A sculpt stood up: its z is the way up, its -y the way it looks. */
const upright = (f) => { const g = new THREE.Group(), m = meshGear(f.done(), gearMaterial()); m.rotation.x = -Math.PI / 2; g.add(m); return g; };
const COAT = { lo: 0x1a161f, mid: 0x322c3a, hi: 0x4a4254 }, SCARLET = { lo: 0x7c0e1e, mid: 0xb81a2e, hi: 0xe04054 };
const EDGE = met(0xd6dbea), LEAD = met(C.silverMid);

/* ------------------------------ those he has danced with ------------------------------ */

/** Each has a colour, an opinion, and a ribbon to it. */
const FACES = [
  { smile: 1, skin: 0xf2eff2, lip: 0xb81a2e, silk: SCARLET.mid },
  { smile: -1, skin: 0x3a3444, lip: 0xd6dbea, silk: 0x8a90a8, tint: 0, eye: 0xf4f0ff },
  { smile: 1, skin: met(0xd8a048), lip: 0x5a2a10, silk: 0xf0c060, tint: 0 },
  { smile: 1, skin: 0xb81a2e, lip: 0x1a0a10, silk: 0x2a2030, tint: 0xf0505c },
  { smile: -1, skin: met(0xa8b4d4), lip: 0x3a4468, silk: 0x5a6aa8, tint: 0, tear: true },
  { smile: 1, skin: 0xe8d2a8, lip: 0x7a3a2a, silk: 0x4f8a72 },
];
const face = ({ silk, ...o }) => () => {
  const f = forge({ K: 1.25, x: 15, y: [-9, 9], z: [-24, 16] });
  vizard(f, [0, 0, 0], 13, { ...o, thick: 0.18 });
  // The ribbons it was tied on with.
  for (const k of [-1, 1]) {
    f.orb(k * 9.6, -1.4, 1, 1.8, 1.4, 1.8, LEAD);
    ribbon(f, [[k * 9.8, 0, 1], [k * 12, 2.6, -6], [k * 9.4, 4.6, -13], [k * 12, 3, -21]], 3, (t) => [Math.cos(t * 5), Math.sin(t * 5) * 0.6, 0.2], { r: 0.85, cols: [silk, tone(silk, 1.2), tone(silk, 0.8)] });
  }
  return upright(f);
};
const MASKS = FACES.map(face);

/** One of them entire: a cloak, a hat and a face, and nobody in it. */
const guest = ({ silk, ...o }) => () => {
  const f = forge({ K: 0.9, x: 27, y: [-24, 26], z: [0, 128] });
  const r = (z) => (z > 84 ? 15.4 - ((z - 84) / 8) ** 2 * 5.4 : 14.6 + ((84 - z) / 84) ** 1.7 * 9);
  f.lathe(0, 92, (z) => r(z), (z, a, q, x, y) => {
    const n = Math.sin(a * 9 + Math.sin(z * 0.05) * 1.4), front = Math.abs(wrapT(a + Math.PI / 2 + Math.PI, TAU) - Math.PI), open = 0.12 + (1 - z / 92) * 0.5;
    if (z < 5 + n * 3.4 + noise(a * 6, 0, 0, 1, 91) * 3) return null;
    if (q < 0.84 + n * 0.05) return front < open + 0.3 ? null : tone(silk, 0.8);
    if (front < open) return null;
    if (front < open + 0.1) return EDGE;
    return tone(n > 0.6 ? COAT.hi : n < -0.6 ? COAT.lo : COAT.mid, step(0.8 + z / 300));
  });
  // Its breast, its collar, its face and its hat.
  f.lathe(26, 92, (z) => 6 + z * 0.06, (z, a, q, x, y) => (Math.abs(x) < 0.9 ? EDGE : tone(silk, step(0.7 + z / 260))), { cy: -2 });
  f.lathe(86, 99, (z) => 9 + (z - 86) * 0.42, (z, a, q, x, y) => (y < -4 || q < 0.8 ? null : z > 97.6 ? EDGE : q < 0.9 ? silk : COAT.mid));
  f.orb(0, 1, 103, 10, 10, 11, COAT.lo);
  vizard(f, [0, -6.4, 103], 13, { ...o, thick: 0.3 });
  f.fill(-25, -24, 111, 25, 24, 126, (x, y, z) => {
    const sides = [Math.PI / 3, Math.PI, -Math.PI / 3], d = Math.cbrt(sides.reduce((s, a) => s + Math.max(0, x * Math.sin(a) - y * Math.cos(a)) ** 3, 0)), e = Math.hypot(x, y);
    if (z < 113) return d < 14 ? COAT.lo : null;
    if (e < 11 * Math.sqrt(Math.max(0, 1 - ((z - 113) / 12) ** 2))) return z < 115.4 ? tone(silk, 1) : COAT.mid;
    const o2 = d - 13 - (z - 113) * 0.2, tall = 115 + 9 * Math.max(0, (d / Math.max(1, e) - 0.62) / 0.38) ** 0.6;
    return o2 < 0 || o2 > 1.8 || z > tall ? null : tall - z < 1.5 ? EDGE : COAT.mid;
  });
  return upright(f);
};
const GUESTS = [0, 3, 4, 2].map((n) => guest(FACES[n]));
/** The Compliment, held by nobody: its point along +z, the middle of it at the origin. */
const lone = () => { const g = new THREE.Group(), b = buildHeld('veydual'); b.position.z = -0.5; g.add(b); return g; };

/* ------------------------------ his body ------------------------------ */

/** Half a cloak, hung from the left shoulder by a cord. */
const cloak = () => {
  const f = forge({ K: 0.95, x: 24, y: [-66, 5], z: [-14, 6] });
  drape(f, {
    top: 9, bot: 17, length: 62, folds: 0.62, deep: 1.7, thick: 1.6, curve: 2.6, flow: 3,
    len: (x, u) => 62 - (u + 1) * 7,
    paint: (p) => (p.edge < 1.3 ? EDGE : p.z > 0 ? tone(p.fold > 0.5 ? SCARLET.hi : p.fold < -0.5 ? SCARLET.lo : SCARLET.mid, step(1.02 - p.t * 0.1)) : p.edge > 2.4 && p.edge < 3.2 ? met(C.silverDim) : tone(p.fold > 0.6 ? COAT.hi : p.fold < -0.6 ? COAT.lo : COAT.mid, step(1.1 - p.t * 0.16))),
  });
  f.tube([[-8.6, 0, -2], [0, 1.6, -1], [8.6, 0, -2]], 1.5, (t) => met(wrapT(t * 12, 1) < 0.4 ? C.silverDim : 0xffffff));
  const g = new THREE.Group(); g.add(meshGear(f.done(), gearMaterial())); return g;
};
/** How far out, how high and how large each of the six goes round him. */
const ROUND = [[1.24, 0.5, 1], [1.36, 0.86, 0.8], [1.22, 0.3, 0.86], [1.34, 0.66, 0.94], [1.24, 0.96, 0.78], [1.32, 0.36, 0.9]];

function build() {
  return buildSuited({
    armor: { helm: 'veyset', chest: 'veyset', arms: 'veyset', legs: 'veyset', boots: 'veyset' },
    look: { skin: 0xead8d4, hair: 0x211c26, hairStyle: 'bald', eye: 0xe02c44, tunic: COAT.mid, sleeve: COAT.mid, pants: COAT.mid, boots: COAT.mid },
    // All leg, and drawn in at the waist.
    form: { shoulders: 0.92, hips: 0.88, head: [0.86, 0.9, 0.9], chest: [0.88, 1.04, 0.88], arm: [0.76, 1.1, 0.76], fore: [0.8, 1.12, 0.8], hand: [0.8, 0.8, 0.8], thigh: [0.8, 1.32, 0.8], shin: [0.82, 1.28, 0.82], foot: [0.86, 0.9, 0.96] },
    right: { kind: 'veydual', s: 1.36 },
    left: { kind: 'veyreply', s: 1.24 },
    extras(parts, H) {
      H.shieldG.clear();
      const cape = parts.half = new THREE.Group();
      cape.add(cloak());
      cape.position.set(-0.17, 0.6, -0.2);
      cape.rotation.y = -0.34;
      H.upper.add(cape);
      const about = parts.about = new THREE.Group();
      about.position.y = 0.34;
      parts.masks = ROUND.map(([, , s], n) => { const g = new THREE.Group(); g.add(MASKS[n]()); g.scale.setScalar(s); about.add(g); return g; });
      parts.hip.add(about);
    },
  });
}

/* ------------------------------ how he moves ------------------------------ */

/** On guard, as it is taught: side on, the point out low, the other hand up behind him. */
const STAND = P({ lean: -0.05, twist: -0.5, rx: -0.85, rz: 0.3, re: -0.62, rb: -0.24, aim: 1, ay: 0.06, lx: -0.7, lz: 1.35, le: -1.3, wl: -1.9, ll: 0.3, lr: -0.32, kl: 0.24, kr: 0.2, crouch: 0.03, hy: 0.42 });
const LINES = KIT.lines('flourish', 0);

const moves = {
  // A salute; and out of the salute five cuts from one side of the room to the other, each a finger's breadth from the last.
  flourish: {
    rows: [
      [-0.8, null],
      [-0.5, P({ lean: -0.1, twist: -0.12, rx: -1.35, rz: -0.12, re: -1.5, rb: -1.55, aim: 1, lx: 0.3, lz: 0.5, le: -0.5, wl: 0.4, ll: 0.04, lr: 0, kl: 0, kr: 0, up: 0.03, hx: 0.12 })],
      [-0.14, P({ lean: -0.14, twist: 0.72, rx: -1.7, rz: -0.72, re: -1.2, rb: -0.5, aim: 1, ay: -1.9, lx: 0.5, lz: 1.0, le: -0.3, wl: 0.3, ll: 0.3, lr: -0.4, kl: 0.6, kr: 0.2, crouch: 0.12, fwd: -0.14, hy: -0.3 })],
      [0, P({ lean: 0.2, twist: 0.1, rx: -1.5, rz: -0.1, re: -0.1, rb: 0, aim: 1, ay: -0.55, lx: 0.2, lz: 1.3, le: -0.3, wl: -0.5, ll: 0.5, lr: -0.8, kl: 0.2, kr: 0.7, crouch: 0.12, fwd: 0.3 }), 'in'],
      [0.2, P({ lean: 0.16, twist: -0.75, rx: -1.45, rz: 0.75, re: -0.06, rb: -0.1, aim: 1, ay: 0.85, lx: -0.6, lz: 1.5, le: -0.5, wl: -1.2, ll: 0.6, lr: -0.8, kl: 0.1, kr: 0.6, crouch: 0.1, fwd: 0.34, hy: 0.3 }), 'out'],
      // And held, the point high.
      [0.42, P({ lean: -0.16, twist: -0.8, rx: -2.3, rz: 0.8, re: -0.2, rb: -1.0, aim: 1, ay: 0.8, lx: -1.4, lz: 1.2, le: -1.3, wl: -2.4, ll: 0.7, lr: -0.12, kl: 0.5, kr: 0, up: 0.05, fwd: 0.24, hx: -0.12, hy: 0.6 })],
      [0.95, null],
    ],
    stage(put, s, { m }) {
      // The other four, and one more for the look of it, going out along the lines one after another.
      const [x, z, yaw] = from(m), { l } = SK.flourish;
      LINES.forEach((a, n) => {
        const t = (s - n * 0.03) / 0.3;
        if (t <= 0 || t >= 1) return;
        const d = 1.6 + (l - 3) * (1 - (1 - t) ** 2.4), y = yaw + a;
        put(`f${n}`, lone, x + Math.sin(y) * d, m.y + 1.5 - t * 0.5, z + Math.cos(y) * d, { ry: y, rx: 0.06, rz: t * 9, sx: 2 * (1 - t ** 5), sy: 2 * (1 - t ** 5), sz: 2.6 });
      });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => {
        lane(g, n % 2 ? ROSE : W, x, y, z, a, 1, s.l, s.w, { secs: 0.16, step: 0.02, k: 0.35, tear: false });
        later(g, n * 0.035, () => {
          const at = (d, up) => ({ x: x + Math.sin(a) * d, y: y + up, z: z + Math.cos(a) * d });
          g.vfx.streak(at(1.2, 1.5), at(s.l, 0.9), { color: S.hi, width: 0.22, life: 0.3 });
          g.vfx.slashArc(at(s.l * 0.5, 0).x, y + 1.2, at(s.l * 0.5, 0).z, a, { radius: 2.4, thick: 0.6, sweep: 1.7, color: W.hue, hot: 0xffffff, tilt: n % 2 ? 0.6 : -0.6, flip: n % 2 ? 1 : -1, life: 0.24 });
          sfx(1200 + n * 170, 0.1, 'triangle', 0.09, -300);
        });
      });
      thud(g, 90, 1500, 0.12);
      shake(0.3);
    },
  },

  // He puts his hand to his heart, fifteen paces off, and then he is not fifteen paces off.
  compliment: {
    rows: [
      [-0.75, null],
      [-0.46, P({ lean: 0.34, twist: -0.1, rx: 0.5, rz: 0.7, re: -0.3, rb: 0.7, aim: 1, ay: 0.7, lx: -0.9, lz: -0.5, le: -1.9, wl: -2.8, ll: -0.42, lr: 0.3, kl: 0, kr: 0.5, crouch: 0.08, fwd: -0.1, hx: 0.24 })],
      [-0.12, P({ lean: -0.12, twist: -0.6, rx: 0.36, rz: 0.4, re: -1.8, rb: 0, aim: 1, ay: 0, lx: -0.6, lz: 1.5, le: -1.6, wl: -2.6, ll: 0.3, lr: -0.6, kl: 1.0, kr: 0.8, crouch: 0.26, fwd: -0.3, hy: 0.5 })],
      [0, P({ lean: 0.42, twist: -0.95, rx: -1.72, rz: 0.12, re: 0, rb: 0.02, aim: 1, ay: 0, lx: 0.5, lz: 1.2, le: -0.1, wl: 0.6, ll: 1.0, lr: -1.3, kl: 0.06, kr: 1.1, crouch: 0.3, fwd: 0.5, hx: -0.3, hy: 0.85 }), 'in'],
      [0.34, P({ lean: 0.46, twist: -0.98, rx: -1.72, rz: 0.12, re: 0, rb: 0.02, aim: 1, ay: 0, lx: 0.6, lz: 1.3, le: -0.1, wl: 0.6, ll: 1.05, lr: -1.36, kl: 0.06, kr: 1.14, crouch: 0.33, fwd: 0.56, hx: -0.32, hy: 0.88 })],
      [0.6, P({ lean: -0.1, twist: -0.4, rx: -1.4, rz: 0.1, re: -1.4, rb: -1.5, aim: 1, lx: 0.2, lz: 0.9, le: -0.5, wl: 0, ll: 0.3, lr: -0.1, kl: 0.2, kr: 0, hx: 0.1, hy: 0.3 })],
      [1.05, null],
    ],
    stage(put, s, { m }) {
      // Their faces lie along the way he went, turned to look after him.
      if (s < 0 || s > 0.7) return;
      const [x, z, yaw] = from(m);
      for (let n = 0; n < 6; n++) {
        const d = 1.5 + n * 2.1, t = clamp((s - n * 0.02) / 0.5, 0, 1), q = beside(x, z, yaw, d, n % 2 ? 1.1 : -1.1);
        if (t > 0) put(`c${n}`, MASKS[n], q.x, m.y + 1.5 + Math.sin(t * Math.PI) * 0.5, q.z, { ry: yaw + (n % 2 ? -1 : 1) * (Math.PI / 2 - t), rz: (n % 2 ? 1 : -1) * t * 0.6, s: 2 * Math.sin(Math.min(1, t * 1.1) * Math.PI) });
      }
    },
    live(m, i) { if (i.at < 0) gather(m, S, i.point(1.3, 1.1, 0.2), { rate: 24, r: 1.6 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = (d, up, out = 0) => { const q = beside(x, z, yaw, d, out); return { x: q.x, y: y + up, z: q.z }; };
      lane(g, W, x, y, z, yaw, 0.5, s.l, s.w, { secs: 0.12, k: 0.6, tear: false });
      g.vfx.streak(at(0.6, 1.3), at(s.l, 1.3), { color: 0xffffff, width: 0.5, life: 0.3 });
      for (const k of [-1, 1]) g.vfx.streak(at(1, 1.1, k * 0.7), at(s.l - 1.6, 1.25, k * 0.3), { color: ROSE.hue, width: 0.16, life: 0.4 });
      g.vfx.flash(at(s.l - 1, 1.3).x, y + 1.3, at(s.l - 1, 1.3).z, S.hue, 5, 0.18, 12);
      const e = at(s.l - 0.6, 1.3); g.vfx.sparks(e.x, e.y, e.z, [0xffffff, S.hue, ROSE.hue], 22, 6, 0.1, 0.5, 6, 2, 0.5);
      sfx(1800, 0.3, 'triangle', 0.14, -900);
      thud(g, 110, 1900, 0.16);
      shake(0.4);
    },
  },

  // He takes hold of nobody, and turns, and turns; and whoever is in the way has been danced with.
  waltz: {
    rows: [
      [-0.95, null],
      [-0.6, P({ lean: -0.12, twist: 0.1, roll: 0.1, rx: -1.35, rz: 0.55, re: -1.1, rb: -0.5, aim: 1, ay: -0.9, lx: -1.5, lz: 1.3, le: -0.5, wl: -1.9, ll: 0.2, lr: -0.1, kl: 0.1, kr: 0, up: 0.06, hx: -0.14, hy: -0.5, spin: 0 })],
      [-0.2, P({ lean: 0.1, twist: 0.4, roll: 0.16, rx: -1.1, rz: 0.2, re: -1.3, rb: -0.2, aim: 1, ay: -1.4, lx: -1.2, lz: 0.6, le: -1.2, wl: -1.2, ll: -0.3, lr: 0.4, kl: 0.7, kr: 0.6, crouch: 0.16, hy: -0.4, spin: -0.7 })],
      [0, P({ lean: -0.06, twist: -0.1, rx: -1.45, rz: 1.45, re: -0.05, rb: 0.1, aim: 0, lx: -1.45, lz: 1.45, le: -0.05, wl: -1.5, ll: 0.2, lr: -0.3, kl: 0.8, kr: 0, up: 0.1, hx: -0.1, spin: TAU * 0.6 }), 'in'],
      [0.36, P({ lean: -0.1, twist: -0.1, rx: -1.5, rz: 1.5, re: -0.05, rb: 0.1, aim: 0, lx: -1.5, lz: 1.5, le: -0.05, wl: -1.5, ll: 1.0, lr: -0.1, kl: 1.5, kr: 0, up: 0.14, hx: -0.16, spin: TAU * 2 }), 'out'],
      // Down on the one foot, the skirts still going.
      [0.56, P({ lean: 0.2, twist: 0.3, rx: -2.4, rz: 0.7, re: -0.4, rb: -1.3, aim: 1, lx: 0.4, lz: 1.2, le: -0.3, wl: 0.5, ll: 0.7, lr: -0.4, kl: 0.5, kr: 0.6, crouch: 0.12, hx: -0.1, hy: -0.3, spin: TAU * 2 })],
      [1.0, P({ ...STAND, spin: TAU * 2 })],
    ],
    stage(put, s, { m, windS }) {
      // Four couples' worth of partners go round the floor with him.
      const [x, z, yaw] = from(m), q = KIT.blastAt('waltz', x, z, yaw), t = clamp(1 + s / windS, 0, 1), gone = clamp((s - 0.4) / 0.4, 0, 1);
      if (t < 0.15 || gone >= 1) return;
      const up = clamp((t - 0.15) / 0.3, 0, 1), turn = s < 0 ? (t ** 2) * 2.2 : 2.2 + 4.4 * (1 - (1 - clamp(s / 0.7, 0, 1)) ** 2);
      GUESTS.forEach((make, n) => {
        const a = (n / 4) * TAU + turn + yaw, d = SK.waltz.r * 0.72;
        put(`w${n}`, make, q.x + Math.sin(a) * d, m.y + Math.abs(Math.sin(turn * 3 + n)) * 0.12, q.z + Math.cos(a) * d, { ry: a + turn * 2.4, rz: 0.08, s: 1.45 * up * (1 - gone), sy: 1.45 * up * (1 - gone * 0.6) });
      });
    },
    live(m, i) { const q = KIT.blastAt('waltz', ...from(m)); if (i.at < 0.5) rise(m, W, { x: q.x, y: m.y + 0.2, z: q.z }, { rate: 26, r: SK.waltz.r * 0.9, up: 1.4 }); },
    strike(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, W, q.x, q.y, q.z, q.r, { k: 0.8, crack: false });
      for (let n = 0; n < 6; n++) later(g, n * 0.06, () => {
        const a = yaw + n * 2.1;
        g.vfx.slashArc(q.x, q.y + 0.7 + (n % 3) * 0.6, q.z, a, { radius: q.r * (0.62 + (n % 3) * 0.17), thick: 1.3, sweep: 2.8, color: n % 2 ? ROSE.hue : S.hue, hot: 0xffffff, tilt: (n % 2 ? 1 : -1) * 0.16, flip: 1, life: 0.3 });
        // One, two, three.
        sfx([392, 587, 587][n % 3], 0.16, 'triangle', n % 3 ? 0.07 : 0.13, 0);
      });
      scatter(g, q.x, q.y + 1.4, q.z, [ROSE.hue, 0xffffff, ROSE.hi], 26, 5, 0.12, 1.1, 2.4, 3.4);
      thud(g, 70, 700, 0.16);
      shake(0.45);
    },
  },

  // He covers his face. When he takes the hand away there are four more of him, and they have all drawn.
  everymask: {
    rows: [
      [-1.1, null],
      [-0.72, P({ lean: 0.16, twist: 0.3, rx: -0.9, rz: -0.35, re: -1.9, rb: -1.6, aim: 1, ay: -0.6, lx: -1.5, lz: -0.4, le: -1.6, wl: -1.7, ll: 0.08, lr: -0.04, kl: 0.3, kr: 0.3, crouch: 0.08, hx: 0.36 })],
      [-0.16, P({ lean: 0.24, twist: 0.36, rx: -1.0, rz: -0.44, re: -2.0, rb: -1.7, aim: 1, ay: -0.7, lx: -1.6, lz: -0.46, le: -1.7, wl: -1.7, ll: 0.1, lr: -0.06, kl: 0.6, kr: 0.5, crouch: 0.16, hx: 0.42 })],
      [0, P({ lean: -0.24, twist: -0.06, rx: -1.2, rz: 1.5, re: -0.1, rb: -0.5, aim: 1, ay: 1.5, lx: -1.2, lz: 1.5, le: -0.1, wl: -2.0, ll: 0.3, lr: -0.34, kl: 0, kr: 0, up: 0.06, hx: -0.3 }), 'out'],
      [0.4, P({ lean: -0.28, twist: -0.06, rx: -1.35, rz: 1.55, re: -0.1, rb: -0.6, aim: 1, ay: 1.5, lx: -1.35, lz: 1.55, le: -0.1, wl: -2.2, ll: 0.32, lr: -0.36, kl: 0, kr: 0, up: 0.05, hx: -0.36 })],
      [0.95, null],
    ],
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), gone = clamp((s - 0.45) / 0.35, 0, 1);
      if (gone >= 1) return;
      KIT.spots('everymask', x, z, yaw).forEach((q, n) => {
        const up = clamp((s + windS * (0.8 - n * 0.08)) / (windS * 0.3), 0, 1), e = up * (2 - up);
        if (up <= 0) return;
        // Up through the floor with a turn, a breath, and down on the one knee behind the point.
        const mid = beside(x, z, yaw, 4, 0), a = Math.atan2(mid.x - q.x, mid.z - q.z) + (1 - e) * 5, hit = clamp((s + 0.1) / 0.1, 0, 1), y = m.y - (1 - e) * 2.6 - hit * 0.3 - gone * 2.8;
        put(`e${n}`, GUESTS[n], q.x - Math.sin(a) * 0.9 * (1 - hit), y, q.z - Math.cos(a) * 0.9 * (1 - hit), { ry: a, rx: -0.16 * (1 - hit) + hit * 0.36, s: 1.5 });
        const b = beside(q.x, q.z, a, 0.9 + hit * 0.7, 0.9);
        put(`b${n}`, lone, b.x, y + 2.5 - hit * 1.3, b.z, { ry: a, rx: -1.2 + hit * 2.1, s: 1.9 });
      });
    },
    live(m, i) { if (i.at < 0) KIT.spots('everymask', ...from(m)).forEach((q, n) => rise(m, n % 2 ? ROSE : S, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 9, r: q.r * 0.8, up: 1.4, key: `e${n}` })); },
    strike(m, { g, marks, yaw, sfx, shake }) {
      marks.forEach((q, n) => later(g, n * 0.03, () => {
        boom(g, n % 2 ? ROSE : W, q.x, q.y, q.z, q.r, { k: 0.7, light: 3 });
        for (const k of [-1, 1]) g.vfx.slashArc(q.x, q.y + 1.1, q.z, yaw + [1.4, -1.4, Math.PI, 0][n % 4], { radius: q.r * 0.9, thick: 0.9, sweep: 2.4, color: S.hue, hot: 0xffffff, tilt: k * 0.7, flip: k, life: 0.26 });
        sfx([784, 659, 523, 440][n], 0.3, 'triangle', 0.1, -120);
      }));
      thud(g, 60, 900, 0.18);
      shake(0.5);
    },
  },

  // Up on his toes with both arms over him, for the applause; and the bow. Everything the sweep of his arm goes over is cut.
  lastbow: {
    rows: [
      [-1.1, null],
      [-0.6, P({ lean: -0.26, twist: 0, rx: -2.8, rz: 0.5, re: -0.2, rb: -1.5, aim: 1, lx: -2.8, lz: 0.5, le: -0.2, wl: -3.0, ll: 0.06, lr: -0.04, kl: 0, kr: 0, up: 0.1, hx: -0.4 })],
      [-0.2, P({ lean: -0.32, twist: 0.3, rx: -2.5, rz: -0.2, re: -0.7, rb: -1.0, aim: 1, ay: -1.2, lx: -2.6, lz: 0.9, le: -0.3, wl: -2.7, ll: 0.1, lr: -0.06, kl: 0, kr: 0, up: 0.12, hx: -0.4 })],
      [0, P({ lean: 0.72, twist: -0.3, rx: -1.3, rz: 1.1, re: -0.1, rb: 0.2, aim: 1, ay: 1.0, lx: 0.6, lz: 0.9, le: -0.4, wl: 1.0, ll: 0.6, lr: -0.6, kl: 0.6, kr: 0, crouch: 0.12, hx: 0.3 }), 'in'],
      [0.14, P({ lean: 1.02, twist: -0.5, rx: -0.3, rz: 1.5, re: -0.1, rb: 0.1, aim: 1, ay: 1.9, lx: 0.9, lz: 1.0, le: -0.5, wl: 1.1, ll: 0.84, lr: -0.74, kl: 0.9, kr: 0, crouch: 0.18, hx: 0.36 }), 'out'],
      [0.6, P({ lean: 1.08, twist: -0.5, rx: -0.2, rz: 1.5, re: -0.1, rb: 0.1, aim: 1, ay: 2.0, lx: 0.95, lz: 1.0, le: -0.5, wl: 1.1, ll: 0.86, lr: -0.76, kl: 0.94, kr: 0, crouch: 0.19, hx: 0.42 })],
      [1.2, null],
    ],
    stage(put, s, { m, windS }) {
      // Eight blades stand round the floor and come down with him, points out, and go the whole way round.
      const [x, z, yaw] = from(m), { r0, r } = SK.lastbow, up = clamp((s + windS * 0.85) / (windS * 0.45), 0, 1), gone = clamp((s - 0.55) / 0.35, 0, 1);
      if (up <= 0 || gone >= 1) return;
      const down = clamp((s + 0.14) / 0.14, 0, 1), turn = s < 0 ? 0.5 * clamp(1 + s / windS, 0, 1) : 0.5 + 3 * (1 - (1 - clamp(s / 0.6, 0, 1)) ** 2), d = r0 + (r - r0) * (0.34 + down * 0.14);
      for (let n = 0; n < 8; n++) {
        const a = yaw + (n / 8) * TAU + turn;
        put(`r${n}`, lone, x + Math.sin(a) * d, m.y + (up * (2 - up) * 5 - 2.4) * (1 - down) + 0.8 * down, z + Math.cos(a) * d, { ry: a, rx: -Math.PI / 2 * (1 - down) + 0.03, rz: turn * 2, s: 4.2 * (1 - gone) });
        if (n % 2 === 0) put(`m${n}`, MASKS[n / 2 + (n > 4 ? 1 : 0)], x + Math.sin(a + 0.39) * (r - 0.8), m.y + 2 - down * 0.7, z + Math.cos(a + 0.39) * (r - 0.8), { ry: a + 0.39 + Math.PI, rx: down * 0.9, s: 3.4 * up * (1 - gone) });
      }
    },
    live(m, i) { if (i.at < 0.6) rise(m, ROSE, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 14, r: SK.lastbow.r0 * 0.9, up: 1.1, key: 'safe' }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (const [r, L] of [[s.r0, S], [s.r, ROSE]]) g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: r - 0.2, r1: r + 0.2, life: 0.6, thick: 0.2 });
      for (let n = 0; n < 9; n++) later(g, (n % 3) * 0.07, () => {
        const a = yaw + n * (TAU / 9) * 2, R = s.r0 + (s.r - s.r0) * [0.36, 0.68, 0.98][n % 3];
        g.vfx.slashArc(x, y + 0.7 + (n % 3) * 0.24, z, a, { radius: R, thick: 1.9, sweep: 2.5, color: n % 2 ? ROSE.hue : S.hue, hot: 0xffffff, flip: -1, life: 0.36 });
      });
      for (let n = 0; n < 12; n++) { const a = yaw + (n / 12) * TAU, d = (s.r0 + s.r) / 2; scatter(g, x + Math.sin(a) * d, y + 0.8, z + Math.cos(a) * d, [ROSE.hue, 0xffffff, ROSE.deep], 5, 3, 0.12, 0.9, 3, 2.4); }
      chime(g, 523, 0.12, 4);
      sfx(1500, 0.5, 'triangle', 0.12, -1100);
      thud(g, 60, 1200, 0.16);
      shake(0.45);
    },
  },
};

export default makeGrand('maskedcount', {
  look: W,
  height: 2.4,
  rageText: 'THE NEXT ONE IS FASTER',
  pal: { tele: 0xff5a70, arc: { color: S.hue, hot: 0xffffff } },
  build,
  man: {
    stand: STAND,
    // Heel and toe, across one another, as if there were a line chalked on the floor.
    walk: { stride: 0.5, knee: 0.5, arm: 0.12, twist: 0.12, roll: 0.05, lean: 0.03, bob: 0.03, pace: 2.6 },
    moves,
    idle(T, t) {
      // In three: he sways on the one, conducts on the two and the three, and now and then looks along the blade.
      const b = t * 2.1, look = clamp(Math.sin(t * 0.42) * 4 - 2.8, 0, 1);
      T.side += Math.sin(b) * 0.035;
      T.roll += Math.sin(b) * 0.05;
      T.lx += Math.sin(b * 1.5) * 0.16;
      T.le += Math.sin(b * 3) * 0.08;
      T.rb += Math.sin(b * 1.5 + 1) * 0.06 - 1.1 * look;
      T.re -= 0.8 * look;
      T.hx += 0.1 * look;
      T.hy -= 0.3 * look;
      T.kl += Math.max(0, Math.sin(b * 1.5)) * 0.14;
    },
    // One hand to the mask, a last figure, and a bow that he does not come up from.
    fall: [
      [0, null],
      [0.36, P({ lean: -0.3, twist: 0.3, rx: -0.4, rz: 0.9, re: -0.4, rb: 0.4, aim: 1, ay: 0.6, lx: -1.7, lz: -0.3, le: -1.7, wl: -1.8, ll: -0.2, lr: 0.3, kl: 0.3, kr: 0.5, crouch: 0.1, hx: -0.4 })],
      [0.95, P({ lean: 0.9, twist: -0.4, rx: -0.3, rz: 1.4, re: -0.1, rb: 0.2, aim: 1, ay: 1.7, lx: -0.9, lz: -0.4, le: -1.9, wl: -2.6, ll: 0.8, lr: -0.7, kl: 0.9, kr: 0, crouch: 0.18, hx: 0.4 })],
      [1.4, P({ lean: 1.0, twist: -0.3, rx: -0.3, rz: 1.2, re: -0.2, rb: 0.24, aim: 1, ay: 1.6, lx: -0.7, lz: -0.3, le: -1.7, wl: -2.2, ll: 0.5, lr: -1.0, kl: 1.7, kr: 1.4, crouch: 0.3, hx: 0.6 })],
      [1.95, P({ lean: 0.24, twist: -0.1, rx: -1.8, rz: 0.9, re: -0.2, rb: -1.5, aim: 1, ay: 0.7, lx: -0.6, lz: 0.6, le: -0.6, wl: -1.5, ll: 0.12, lr: 0, kl: 0.2, kr: 0.4, hx: 0, hy: 0.5, tip: 1.42, up: 0.2 }), 'in'],
    ],
    extra(p, i, m) {
      // Falling, the rig leaves the left hand's weapon where it was; it is laid down with him here.
      if (i.dead && m.pose) m.pose.wl = along([[0, -1.9], [0.36, -1.8], [0.95, -2.6], [1.4, -2.2], [1.95, -1.5]], i.u);
      const t = i.dead ? m.workT ?? 0 : (m.workT = i.t), k = Math.min(1, i.dt * 7);
      // The half cloak: out on the turn, back on the step.
      const turn = clamp(Math.abs((i.sp.spin || 0) - (p.wasSpin || 0)) / Math.max(1e-3, i.dt) / 9, 0, 1);
      p.wasSpin = i.sp.spin || 0;
      const back = 0.1 + (i.gait || 0) * 0.36 + turn * 1.15 + Math.max(0, i.sp.fwd || 0) * 0.9 + Math.sin(t * 1.6) * 0.03 - i.sp.lean * 0.7;
      p.half.rotation.x += (clamp(back, -0.4, 1.3) - p.half.rotation.x) * k;
      p.half.rotation.z = Math.sin(t * 1.05) * 0.04 + turn * 0.2;
      // The faces go round him in time; where an attack has a use for them they are lent to it; when he falls they do.
      const lent = i.atk === 'compliment' || i.atk === 'lastbow' ? clamp(Math.min((i.at + i.windS) / 0.3, (1.3 - i.at) / 0.4), 0, 1) : 0;
      p.about.rotation.set(0, -(i.sp.spin || 0), 0);
      let floor = 0;
      if (i.dead) {
        p.hip.updateWorldMatrix(true, false);
        p.about.quaternion.copy(p.hip.getWorldQuaternion(Q)).invert();
        floor = (m.y + 0.12 - p.about.getWorldPosition(V).y) / p.hip.getWorldScale(new THREE.Vector3()).y;
      }
      p.masks.forEach((g, n) => {
        const [out, up, s] = ROUND[n], a = (n / 6) * TAU + t * 0.7 + Math.sin(t * 2.1) * 0.12, drop = i.dead ? clamp((i.u - 0.3 - n * 0.12) * 1.7, 0, 1) ** 2 : 0;
        g.position.set(Math.sin(a) * out, (up + Math.sin(t * 2.1 + n * 1.05) * 0.06) * (1 - drop) + floor * drop, Math.cos(a) * out);
        g.rotation.set(-drop * 1.45, a, Math.sin(t * 2.1 + n) * 0.16);
        g.scale.setScalar(Math.max(0.001, s * (1 - lent)));
      });
    },
  },
  tones: { flourish: [988, 0.5, 'triangle'], compliment: [784, 0.5, 'triangle'], waltz: [392, 0.8, 'triangle'], everymask: [330, 0.8, 'sine'], lastbow: [523, 0.9, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Petals. Nobody has ever found where he keeps them.
    for (const { R } of monsterEvents(m, 'petal', i.enraged ? 9 : 3)) {
      const q = i.point((R() - 0.5) * 1.2, 0.9 + R() * 0.7, (R() - 0.5) * 1.2);
      i.g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 1.2, 0.3 + R() * 0.5, (R() - 0.5) * 1.2, [ROSE.hue, 0xffffff, ROSE.deep][(R() * 3) | 0], 0.1, 1.5, 1.1);
    }
    if (i.enraged) rise(m, ROSE, i.point(0, 0.2), { rate: 14, r: 0.9, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
