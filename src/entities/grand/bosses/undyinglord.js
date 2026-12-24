import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { flame, forge, lit, met, prof, tone as shaded } from '../../forgeKit.js';
import { monsterEvents } from '../../monsterDice.js';
import { C, step, velvet, wrapT } from '../castleKit.js';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, beam, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { EASED, P, along, but, sample } from '../track.js';
import { drapeWings, fly, nightCloak, swarm } from '../nightWings.js';
import { talon } from '../wear/sangrave.js';

/**
 * Lord Vorkhail Sangrave, the Undying, at the far end of his own table (src/data/grandBosses.js). He was a good lord, and
 * he has kept the manners. He salutes, and bows, and the bow reaches five metres; he draws the cloak across his face
 * and is mist, and is behind you; he strikes the Long Table and it goes six ways; he throws the cloak open and lets them
 * out; and he raises the cup to the hall, and everything in the hall that bleeds comes to it.
 */
const L = LOOKS.bats;
const B = LOOKS.blood;
const TAU = Math.PI * 2;
const { sin, cos, min, max, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const soft = (u) => u * u * (3 - 2 * u);
const stance = (m) => m.windAt || m;

/* ------------------------------ what he brings into the hall ------------------------------ */

const OAK = [0x21161a, 0x3e2a26, 0x5e4034];
const upright = (sculpt, size) => () => {
  const g = meshGear(sculpt(size), gearMaterial());
  g.rotation.x = -PI / 2;
  const o = new THREE.Group();
  o.add(g);
  return o;
};
const oak = (x, z) => shaded(OAK[1], step(0.9 + (Math.floor(z / 7) & 1) * 0.16 + (wrapT(x + z * 3, 23) < 11 ? 0.08 : 0), 0.08));
/** A branch of candles, standing at (x, y) on `z`. */
function candles(f, x, y, z) {
  f.lathe(z, z + 13, prof([z, 4], [z + 1.6, 3.4], [z + 3, 1.2], [z + 13, 1.2]), met(C.silverMid), { cx: x, cy: y });
  f.tube([[x - 7, y, z + 13], [x - 5, y, z + 9.6], [x, y, z + 8.6], [x + 5, y, z + 9.6], [x + 7, y, z + 13]], 1, met(C.silverHi));
  for (const [k, h] of [[-7, 13], [0, 13], [7, 13]]) {
    f.lathe(z + h, z + h + 7, 1.4, C.wax, { cx: x + k, cy: y });
    flame(f, x + k, y, z + h + 7, 4.6, 1.2, [0xf08a24, C.candle, C.candleHi], { seed: k + 9 });
  }
}
/** The Long Table, laid: it stands across him, two and a half metres of it to either side. */
export const table = upright(() => {
  const f = forge({ K: 1, x: 58, y: 15, z: [0, 52] });
  f.fill(-56, -13, 22, 56, 13, 27, (x, y, z) => (z > 25.6 && Math.abs(y) < 6.4 ? (Math.abs(y) > 5.4 ? met(C.silverMid) : velvet(x, 0.2)) : Math.abs(y) > 11.8 || Math.abs(x) > 54.8 ? OAK[2] : z < 23 ? OAK[0] : oak(x, y)));
  // The runner hangs over each end of it, and there is a carved leg under every place where two would sit.
  for (const k of [-1, 1]) f.fill(k > 0 ? 55.6 : -57.6, -6.4, 10, k > 0 ? 57.6 : -55.6, 6.4, 27, (x, y, z) => (z < 10 + Math.abs(y) * 0.8 ? null : z < 11.4 + Math.abs(y) * 0.8 ? met(C.silverMid) : velvet(y, 0.5)));
  for (const x of [-44, 0, 44]) {
    f.lathe(3, 22, prof([3, 4], [8, 3], [13, 5.4], [18, 3.4], [22, 6]), (z, a) => (Math.abs(z - 13) < 0.8 ? OAK[2] : shaded(OAK[1], wrapT(a * 1.9, 1) < 0.3 ? 0.8 : 1.1)), { cx: x });
    f.fill(x - 4, -12, 0, x + 4, 12, 4, (q, y, z) => (z > 4 - Math.abs(y) * 0.14 ? null : z > 3 - Math.abs(y) * 0.14 ? OAK[2] : OAK[0]));
  }
  for (const x of [-27, 27]) candles(f, x, 0, 27);
  for (const x of [-46, -36, -14, 14, 36, 46]) for (const k of [-1, 1]) {
    f.lathe(27, 28.4, 4.4, (z, a, q) => met(q > 0.78 ? C.silverHi : C.silver), { cx: x, cy: k * 9.4 });
    if (x % 4) f.lathe(27, 34, prof([27, 2], [28.4, 0.8], [30.4, 0.8], [32, 2], [34, 2.2]), (z, a, q) => (z > 33 && q < 0.7 ? lit(C.blood) : met(C.silverHi)), { cx: x + 5.6, cy: k * 8 });
  }
  return f.done({ size: 0.062 });
});
/** A sixth of it, broken off: splinters at one end, what was standing on it still standing on it. */
export const broken = upright(() => {
  const f = forge({ K: 1, x: 24, y: 15, z: [0, 52] });
  f.fill(-23, -13, 22, 20, 13, 27, (x, y, z) => {
    const jag = -19 + Math.abs(wrapT(y * 1.3 + z * 0.4, 7) - 3.5) * 3;
    if (x < jag) return null;
    return x < jag + 1.6 ? 0xb08a64 : z > 25.6 && Math.abs(y) < 6.4 ? (Math.abs(y) > 5.4 ? met(C.silverMid) : velvet(x, 0.2)) : Math.abs(y) > 11.8 || x > 18.8 ? OAK[2] : z < 23 ? OAK[0] : oak(x, y);
  });
  f.lathe(3, 22, prof([3, 4], [8, 3], [13, 5.4], [18, 3.4], [22, 6]), (z, a) => (Math.abs(z - 13) < 0.8 ? OAK[2] : shaded(OAK[1], wrapT(a * 1.9, 1) < 0.3 ? 0.8 : 1.1)), { cx: 8 });
  f.fill(4, -12, 0, 12, 12, 4, (q, y, z) => (z > 4 - Math.abs(y) * 0.14 ? null : z > 3 - Math.abs(y) * 0.14 ? OAK[2] : OAK[0]));
  candles(f, 6, 0, 27);
  for (const k of [-1, 1]) f.lathe(27, 28.4, 4.4, (z, a, q) => met(q > 0.78 ? C.silverHi : C.silver), { cx: -8, cy: k * 9.4 });
  return f.done({ size: 0.062 });
});

/** The cup the bargain was drunk from: stem in the fist, and what is in it stands up. */
export function sculptCup() {
  const f = forge({ K: 1.6, x: 11, y: 11, z: [-12, 34] });
  f.lathe(-11, 19, prof([-11, 5.4], [-9.6, 4.6], [-7, 1.8], [1, 1.6], [3, 2.8], [5, 1.8], [8, 6.4], [13, 8.6], [19, 9.2]), (z, a, q) => {
    if (z > 11 && q < 0.84) return z > 17.6 ? lit(q < 0.5 ? 0xff4a44 : C.blood) : C.bloodDeep;
    if (z > 18 || Math.abs(z - 3) < 0.7 || z < -9.8) return met(0xf8faff);
    if (z > 15) return wrapT(a * 2.546, 1) < 0.34 ? lit(0xe41c36) : met(C.silverMid);
    return met(z > 14.2 ? C.silverHi : wrapT(a * 1.273, 1) < 0.12 ? C.silverHi : C.silver);
  });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, [c, s] = [cos(a), sin(a)]; f.tube([[c * 2, s * 2, 5], [c * 8, s * 8, 7.4], [c * 10, s * 10, 14], [c * 9.4, s * 9.4, 20.6]], [1.1, 0.35], talon); }
  flame(f, 0, 0, 17, 14, 5.6, [0xa60e24, 0xff3a40, 0xffc4b4], { lean: 1, seed: 5 });
  return f.done();
}

/** The light of the heart in his breast: red in the middle and nothing at the rim. */
function heartLight() {
  const g = new THREE.RingGeometry(0, 0.24, 20, 4);
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) {
    const k = max(0, 1 - Math.hypot(g.attributes.position.array[i], g.attributes.position.array[i + 1]) / 0.24) ** 2;
    c.set([k * 0.8, k * 0.08, k * 0.07], i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  o.name = 'heart';
  return o;
}

const FLOCK = 50;
const flock = () => swarm(FLOCK);

/* ------------------------------ how he moves ------------------------------ */

/** Straight-backed, the sword let down beside him in one hand as if it weighed nothing, the other laid on his heart. */
const STAND = P({ lean: -0.04, twist: 0.22, rx: 0.02, rz: 0.42, re: -0.3, rb: 0.36, aim: 1, ay: 0.85, rr: 0.3, lx: -0.62, lz: -0.12, le: -1.55, ll: -0.14, lr: 0.18, kl: 0.06, kr: 0.1, open: 0.16, hx: -0.02, hy: -0.12 });

const RAISED = P({ lean: -0.24, twist: 0.16, rx: -2.75, rz: -0.2, re: -0.4, rb: -2.05, aim: 1, lx: -2.65, le: -0.45, grip: 1, ll: -0.4, lr: 0.36, kl: 0.14, kr: 0.16, up: 0.05, open: 0.7, hx: -0.3 });
const STRUCK = P({ lean: 0.68, twist: 0.08, rx: -1.05, rz: -0.24, re: -0.2, rb: 0.42, aim: 1, lx: -1.05, le: -0.25, grip: 1, ll: -0.8, lr: 0.56, kl: 0.72, kr: 0.4, crouch: 0.22, fwd: 0.14, open: 1, hx: -0.1 });
const BOW = P({ lean: 0.56, twist: 0.7, roll: -0.08, rx: -1.0, rz: -0.35, re: -0.12, rb: 0.16, aim: 1, ay: -0.95, rr: 1.4, lx: 0.75, lz: 0.85, le: -0.25, ll: -0.95, lr: 0.62, kl: 0.72, kr: 0.2, crouch: 0.3, fwd: 0.2, open: 0.8, hx: 0.3, hy: -0.3 });
const WRAP = P({ lean: 0.16, twist: 0.62, roll: 0.06, rx: 0.3, rz: 0.5, re: -0.4, rb: 0.24, aim: 1, ay: 2.5, rr: 1.4, lx: -1.75, lz: -0.6, le: -1.35, ll: -0.55, lr: 0.5, kl: 0.4, kr: 0.36, crouch: 0.16, open: -1, hx: 0.12, hy: -0.5 });
const THRUST = P({ lean: 0.44, twist: 0.42, rx: -1.5, rz: 0.06, re: -0.08, rb: 0.02, aim: 1, ay: 0, lx: 0.6, lz: 0.95, le: -0.3, ll: -0.9, lr: 0.6, kl: 0.7, kr: 0.2, crouch: 0.24, fwd: 0.16, open: 0.95, hx: -0.3, hy: -0.3 });
const HELD = P({ lean: 0.5, twist: 0, rx: -0.95, rz: -0.55, re: -1.8, rb: -1.3, aim: 1, ay: 0.7, lx: -0.95, lz: -0.55, le: -1.85, ll: -0.24, lr: 0.28, kl: 0.5, kr: 0.54, crouch: 0.3, open: -0.92, hx: 0.55 });
const OUT = P({ lean: -0.28, twist: 0, rx: -0.75, rz: 1.35, re: -0.08, rb: -0.35, aim: 1, ay: 1.25, rr: 0.4, lx: -0.75, lz: 1.4, le: -0.08, ll: -0.42, lr: 0.4, kl: 0.3, kr: 0.3, crouch: 0.14, open: 1.15, hx: -0.5 });
const TOAST = P({ lean: -0.14, twist: -0.24, rx: 0.1, rz: 0.75, re: -0.2, rb: 0.36, aim: 1, ay: 1.3, rr: 0.4, lx: -2.6, lz: 0.22, le: -0.3, ll: -0.2, lr: 0.24, kl: 0.06, kr: 0.12, open: 0.65, hx: -0.4, hy: 0.24 });
const DRINK = P({ lean: -0.36, twist: 0.1, rx: 0.15, rz: 1.0, re: -0.15, rb: 0.3, aim: 1, ay: 1.45, rr: 0.4, lx: -1.0, lz: -0.36, le: -1.95, ll: -0.42, lr: 0.3, kl: 0.3, kr: 0.34, crouch: 0.1, fwd: -0.08, open: 1.05, hx: -0.5 });

/** Bats across the hall: `path(i, o)` puts one there and says its size; none when there is nothing to show. */
function bats(put, m, path, n, s) {
  const root = put('flock', flock, 0, 0, 0);
  if (root) fly(root, n, path, s);
}

const moves = {
  // The salute, blade upright before his face; the foot goes back; and he bows, with the sword still in his hand.
  courtesy: {
    rows: [
      [-0.9, null],
      [-0.6, P({ lean: -0.06, twist: 0, rx: -1.1, rz: -0.3, re: -1.55, rb: -1.55, aim: 1, ay: 0, lx: 0.5, lz: 0.2, le: -1.2, ll: 0, lr: 0.02, open: 0, hx: 0.06 })],
      [-0.4, P({ lean: -0.08, twist: 0, rx: -1.15, rz: -0.3, re: -1.55, rb: -1.6, aim: 1, ay: 0, lx: 0.5, lz: 0.2, le: -1.2, ll: 0, lr: 0.02, open: 0, hx: 0.1 })],
      [-0.13, P({ lean: 0.04, twist: -0.95, roll: 0.06, rx: -1.0, rz: 1.05, re: -0.5, rb: -0.2, aim: 1, ay: 2.1, rr: 1.4, lx: -1.1, lz: 0.3, le: -0.5, ll: -0.5, lr: 0.5, kl: 0.3, kr: 0.44, crouch: 0.16, open: 0.3, hx: -0.1, hy: 0.7 })],
      [0, but(BOW, { twist: -0.05, rx: -1.45, rz: 0.1, ay: 0.1, lean: 0.4, hx: 0 }), 'in'],
      [0.12, BOW, 'out'],
      [0.44, but(BOW, { lean: 0.66, hx: 0.5, open: 0.5 })],
      [1.0, null],
    ],
    strike(m, { g, x, y, z, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.7);
      edge(g, B, at.x, at.y, at.z, yaw, 9.4, { sweep: 2.7, thick: 2.8, life: 0.32 });
      later(g, 0.05, () => edge(g, L, at.x, at.y - 0.5, at.z, yaw, 8.2, { sweep: 2.4, thick: 1.6, life: 0.3 }));
      boom(g, B, q.x, q.y, q.z, q.r, { k: 1 });
      for (let k = -2; k <= 2; k++) {
        const a = yaw + k * 0.3;
        later(g, 0.03 + (k + 2) * 0.02, () => g.vfx.sparks(x + sin(a) * 8.6, y + 0.5, z + cos(a) * 8.6, [B.hi, B.hue, 0xffffff], 9, 5, 0.12, 0.6, 9, 3));
      }
      thud(g, 46, 260, 0.22);
      later(g, 0.04, () => sfx(1300, 0.24, 'sawtooth', 0.06, -900));
      shake(0.6);
    },
  },
  // The cloak goes across his face, and comes down on nothing. The nothing goes down the hall, and he steps out of it.
  throughmist: {
    rows: [
      [-0.95, null],
      [-0.52, WRAP],
      [-0.1, but(WRAP, { lean: 0.3, crouch: 0.28, kl: 0.5, kr: 0.54, hx: 0.42 })],
      [0, but(WRAP, { lean: 0.42, crouch: 0.32, kl: 0.6, kr: 0.6, hx: 0.5 }), 'in'],
      [0.24, but(THRUST, { up: 0.3, rx: -0.6, re: -1.6, twist: -0.5, open: 0 })],
      [0.38, but(THRUST, { rx: -0.7, re: -1.7, twist: -0.6, open: 0.2 })],
      [0.5, THRUST, 'in'],
      [0.8, but(THRUST, { lean: 0.38, open: 0.8 })],
      [1.35, null],
    ],
    // Gone, from here to there.
    gone: [0.05, 0.4],
    stage(put, s, { m }) {
      if (s < -0.02 || s > 0.75) return;
      const at = stance(m);
      const [fx, fz] = [sin(at.yaw), cos(at.yaw)];
      bats(put, m, (i, o) => {
        // They stream along with what he has become, out round it and in.
        const u = clamp((s - 0.02) / 0.42), lag = (i % 6) * 0.05;
        const d = soft(clamp(u - lag * 0.6)) * 12 + 0.5 - (i % 6) * 0.35, a = i * 2.4 + s * 9;
        const r = 0.5 + 1.3 * sin(min(1, s / 0.5) * PI) + (i % 3) * 0.2 + max(0, s - 0.42) * 9;
        const side = cos(a) * r, up = 2 + sin(a) * r * 0.8 + max(0, s - 0.42) * 7;
        o.position.set(at.x + fx * d + fz * side, m.y + max(0.5, up), at.z + fz * d - fx * side);
        o.rotation.set(-0.1, at.yaw + sin(a) * 0.3, cos(a) * 0.4);
        return (0.9 + (i % 4) * 0.16) * clamp((0.75 - s) / 0.16) * clamp((s + 0.02) / 0.08);
      }, 30, s);
    },
    live(m, i) {
      const smoke = (key, rate, p, up = 1.4) => { for (const { R } of monsterEvents(m, key, rate)) m.game.vfx.plume(p.x + (R() - 0.5) * 2.4, p.y + R() * 1.4, p.z + (R() - 0.5) * 2.4, { color: [L.deep, L.dust, 0x3a0814], count: 1, spread: 0.7, out: 0.9, up, size: 1.5, life: 1, grow: 2, alpha: 0.6, lift: 0.8 }); };
      if (i.wind) smoke('mist', 10 + max(0, i.at + 0.6) * 40, i.point(0, 0.1));
      else if (i.at < 0.46) smoke('mistrun', 70, i.point(0, 0.5), 0.4);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.8, s.l, s.w, { secs: 0.4, k: 0.5, tear: false, streak: false });
      g.vfx.plume(x, y + 1.4, z, { color: [L.deep, L.dust, 0x3a0814], count: 14, spread: 1.4, out: 2.6, up: 1.8, size: 1.6, life: 0.9, grow: 2.2, alpha: 0.7 });
      tone(g, 180, 0.5, 'sawtooth', 0.12, 420);
      const [ex, ez] = [x + sin(yaw) * (s.l - 4), z + cos(yaw) * (s.l - 4)];
      later(g, 0.42, () => {
        // He is behind them, and the sword is already through.
        g.vfx.plume(ex, y + 1.6, ez, { color: [L.deep, L.dust, 0x3a0814], count: 12, spread: 1.4, out: 3.2, up: 1.6, size: 1.5, life: 0.9, grow: 2.2, alpha: 0.65 });
      });
      later(g, 0.5, () => {
        const a = { x: ex + sin(yaw) * 1, y: y + 3, z: ez + cos(yaw) * 1 };
        beam(g, B, a, { x: ex + sin(yaw) * 7, y: y + 2.6, z: ez + cos(yaw) * 7 }, 1.1, 0.3);
        boom(g, B, ex + sin(yaw) * 5, y, ez + cos(yaw) * 5, 2.4, { k: 0.8 });
        thud(g, 50, 300, 0.2);
        sfx(1400, 0.2, 'sawtooth', 0.06, -800);
        shake(0.5);
      });
    },
  },
  // The table comes up out of the floor before him, laid for the house. He brings the sword down on the middle of it.
  longtable: {
    rows: [
      [-1.2, null],
      [-0.86, P({ lean: -0.1, twist: -0.1, rx: -0.4, rz: 0.6, re: -0.5, rb: 0.2, aim: 1, ay: 1.2, lx: -1.75, lz: 0.5, le: -0.2, ll: -0.24, lr: 0.28, kl: 0.1, kr: 0.14, open: 0.4, hx: 0.14, hy: -0.1 })],
      [-0.36, RAISED],
      [-0.12, but(RAISED, { lean: -0.32, rb: -2.25, up: 0.09, open: 0.85, hx: -0.4 })],
      [0, STRUCK, 'in'],
      [0.1, but(STRUCK, { lean: 0.76, crouch: 0.3 }), 'out'],
      [0.55, but(STRUCK, { lean: 0.62, open: 0.8 })],
      [1.3, null],
    ],
    stage(put, s, { m, windS }) {
      const at = stance(m), u = s / windS;
      const [fx, fz] = [sin(at.yaw), cos(at.yaw)];
      if (s < 0) {
        const k = soft(clamp((u + 0.92) / 0.34));
        if (k > 0) put('table', table, at.x + fx * 3.7, m.y - (1 - k) * 3.4, at.z + fz * 3.7, { ry: at.yaw });
        return;
      }
      if (s > 1.35) return;
      GRAND_KITS.undyinglord.kit.lines('longtable', at.yaw).forEach((a, k) => {
        // Each sixth goes off down its own line, end over end, and slides, and goes down into the floor again.
        const w = 1 - (1 - clamp(s / (0.44 + (k % 3) * 0.04))) ** 2, d = 2.4 + w * (12.6 - (k % 2) * 1.6);
        const hop = max(0, sin(clamp(s / 0.4) * PI)) * (1.5 + (k % 3) * 0.5), sink = soft(clamp((s - 0.85) / 0.45)) * 3.2;
        put(`bit${k}`, broken, at.x + sin(a) * d, m.y + hop - sink + 0.05, at.z + cos(a) * d, { ry: a + PI / 2 + PI + w * (k % 2 ? 0.7 : -0.8), rz: (1 - w) * 0.8 * (k % 2 ? 1 : -1) + 0.12, rx: (k % 2 ? 1 : -1) * (hop * 0.5 + 0.1) });
      });
    },
    live(m, i) {
      if (i.at < -0.1) gather(m, B, i.point(0.1, 2.9), { rate: 24, r: 2.4 });
      if (i.at < -0.6) rise(m, L, i.point(1.4, 0.05), { rate: 40, r: 2.4, up: 1.4, size: 0.14, key: 'laid' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      const [bx, bz] = [x + sin(yaw) * 3.6, z + cos(yaw) * 3.6];
      boom(g, B, bx, y, bz, 3, { k: 1.4, light: 6 });
      g.vfx.streak({ x: bx, y: y + 7, z: bz }, { x: bx, y: y + 0.2, z: bz }, { color: B.hi, width: 2.4, life: 0.2 });
      g.vfx.debris(bx, y + 1.4, bz, { color: [OAK[1], OAK[2], 0xb08a64, C.silverHi], count: 34, speed: 9, up: 7, size: [0.08, 0.34], spread: 3, life: 2.6 });
      for (const a of lines) lane(g, B, x, y, z, a, 2, s.l, s.w, { secs: 0.3, k: 0.4 });
      thud(g, 34, 110, 0.28);
      later(g, 0.05, () => sfx(620, 0.4, 'square', 0.07, -420));
      for (let k = 0; k < 6; k++) later(g, 0.1 + k * 0.05, () => tone(g, 1500 + ((k * 5) % 7) * 170, 0.2, 'triangle', 0.05, -300));
      shake(0.8);
    },
  },
  // He shuts himself up in the cloak until it moves by itself. Then he opens it.
  letthemout: {
    rows: [
      [-1.2, null],
      [-0.72, but(HELD, { lean: 0.3, crouch: 0.16, hx: 0.3 })],
      [-0.14, but(HELD, { lean: 0.62, crouch: 0.38, kl: 0.62, kr: 0.66, hx: 0.7 })],
      [0, OUT, 'in'],
      [0.14, but(OUT, { lean: -0.36, rz: 1.45, lz: 1.5, open: 1.25, hx: -0.62 }), 'out'],
      [0.7, but(OUT, { lean: -0.22 })],
      [1.45, null],
    ],
    body(p, s) {
      // Something in there wants to be let out.
      if (s > -0.75 && s < 0) p.hip.rotation.y = sin(s * 70) * 0.03 * (s + 0.75);
    },
    stage(put, s, { m }) {
      if (s < -0.02 || s > 1.05) return;
      const at = stance(m), { kit } = GRAND_KITS.undyinglord, sk = kit.skills.letthemout, lanes = kit.lines('letthemout', at.yaw);
      const u = s + 0.02;
      bats(put, m, (i, o) => {
        // Ten to a lane, one behind another, all of them out in the time the blow takes.
        const k = i % 5, n = Math.floor(i / 5), a = lanes[k];
        const d = (u - n * 0.045) * 30;
        if (d < 0 || d > sk.l + 1) return 0;
        const off = sin(i * 1.9 + s * 10) * min(1, d / 5) * 0.75, y = 2.7 + (1.1 - 2.7) * clamp(d / 6) + sin(i * 2.7 + s * 12) * 0.45;
        const [sx, sz] = [sin(a), cos(a)];
        o.position.set(at.x + sx * (d + 0.8) + sz * off, m.y + y, at.z + sz * (d + 0.8) - sx * off);
        o.rotation.set(0.05, a + cos(i * 1.9 + s * 10) * 0.18, sin(i + s * 11) * 0.45);
        return (1.35 + (i % 4) * 0.2) * clamp(d / 2 + 0.3) * clamp((sk.l + 1 - d) / 2);
      }, FLOCK, s);
    },
    live(m, i) {
      if (i.wind) gather(m, L, i.point(0.1, 0.9), { rate: 34, r: 4, size: 0.14 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.4, 1.1);
      g.vfx.plume(at.x, at.y, at.z, { color: [L.deep, L.dust, 0x3a0814], count: 12, spread: 1.4, out: 3.4, up: 1, size: 1.4, life: 0.8, grow: 2.2, alpha: 0.6 });
      g.vfx.flash(at.x, at.y, at.z, B.hue, 6, 0.4, 18);
      lines.forEach((a, k) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.6, k: 0.42, tear: false, streak: false });
        for (let q = 1; q < 5; q++) later(g, q * 0.12, () => { const d = (s.l * q) / 5; g.vfx.slashArc(x + sin(a) * d, y + 0.9, z + cos(a) * d, a, { radius: 1.7, thick: 0.7, sweep: 1.6, color: (q + k) % 2 ? 0xe01830 : L.hi, life: 0.2 }); });
      });
      thud(g, 64, 460, 0.18);
      for (let k = 0; k < 7; k++) later(g, k * 0.09, () => sfx(1800 + ((k * 3) % 5) * 240, 0.12, 'triangle', 0.05, -700));
      shake(0.45);
    },
  },
  // To the house. The cup goes up; and as he puts it to his mouth the floor all round runs in to him.
  drink: {
    rows: [
      [-1.3, null],
      [-0.86, but(TOAST, { lx: -1.55, lz: 0.05, le: -0.55, lean: 0.06, open: 0.3, hx: 0.1, hy: 0 })],
      [-0.4, TOAST],
      [-0.12, but(TOAST, { lx: -2.75, open: 0.8, lean: -0.2, hx: -0.5 })],
      [0, DRINK, 'in'],
      [0.5, but(DRINK, { lean: -0.44, le: -2.02, hx: -0.62, open: 1.15 })],
      [0.8, P({ lean: 0.1, twist: 0.3, rx: 0.1, rz: 0.7, re: -0.2, rb: 0.36, aim: 1, ay: 1.2, rr: 0.4, lx: -0.7, lz: 0.9, le: -0.3, ll: -0.24, lr: 0.24, kl: 0.1, kr: 0.12, open: 0.5, hx: 0.15 })],
      [1.45, null],
    ],
    live(m, i) {
      if (!i.wind) return;
      const cup = cupAt(m);
      m.game.vfx?.glowNow?.(cup.x, cup.y + 0.3, cup.z, B.hue, 1.6 + i.wk * 1.6, 0.5 + i.wk * 0.4);
      // The floor begins to run while it is still in the air.
      for (const { R } of monsterEvents(m, 'called', 40)) {
        const a = R() * TAU, d = 5 + R() * 9, at = i.point(0, 0);
        m.game.fx.emit(at.x + sin(a) * d, at.y + 0.15, at.z + cos(a) * d, -sin(a) * d * 0.5, 0.5, -cos(a) * d * 0.5, [B.hi, B.hue, B.deep][(R() * 3) | 0], 0.13, 0.7, 0);
      }
    },
    strike(m, { g, s, x, y, z, head, sfx, shake }) {
      const cup = head();
      // Rings that go inward.
      for (let k = 0; k < 3; k++) g.vfx.ring(x, y + 0.14 + k * 0.06, z, { color: k === 1 ? B.hi : B.hue, r0: s.r, r1: s.r0 * 0.8, life: 0.5, thick: 0.3 - k * 0.06, delay: k * 0.12 });
      hoop(g, B, x, y, z, s.r0, s.r, { secs: 0.1, n: 12, k: 0.45, heave: false });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + 0.2, r = k % 2 ? s.r - 1 : (s.r + s.r0) / 2;
        later(g, (k % 4) * 0.06, () => {
          const [px, pz] = [x + sin(a) * r, z + cos(a) * r], [qx, qz] = [x + sin(a) * s.r0 * 0.7, z + cos(a) * s.r0 * 0.7];
          g.vfx.streak({ x: px, y: y + 0.3, z: pz }, { x: qx, y: y + 0.9, z: qz }, { color: k % 3 ? B.hue : B.hi, width: 0.55, life: 0.36 });
          later(g, 0.1, () => g.vfx.streak({ x: qx, y: y + 0.9, z: qz }, cup, { color: B.hi, width: 0.24, life: 0.34 }));
        });
      }
      g.vfx.flash(cup.x, cup.y, cup.z, B.hue, 7, 0.6, 20);
      thud(g, 40, 90, 0.24);
      sfx(520, 0.8, 'sawtooth', 0.1, -440);
      later(g, 0.3, () => { tone(g, 70, 0.5, 'sine', 0.2, -20); shake(0.4); });
      shake(0.5);
    },
  },
};

/** What hangs on a joint that is the man and not the armour. */
function bare(joint) {
  const out = [];
  (function look(o) {
    if (o.userData.trophy) return;
    if (o.isMesh) out.push(o);
    o.children.forEach(look);
  })(joint);
  return out;
}

const V = new THREE.Vector3();
const cupAt = (m) => m.model.parts.cup.getWorldPosition(V);

/** On one knee behind the sword, and the cloak shuts on him by itself; and there is nobody in it. */
const FALL = [
  [0, null],
  [0.5, P({ lean: -0.3, twist: 0.2, rx: -0.4, rz: 0.9, re: -0.4, rb: 0.2, aim: 1, ay: 1, lx: -1.0, lz: -0.3, le: -1.7, ll: -0.4, lr: 0.3, kl: 0.4, kr: 0.6, crouch: 0.16, open: 1, hx: -0.5 }), 'out'],
  [1.1, P({ lean: 0.3, rx: -1.15, rz: 0.1, re: -0.85, rb: 1.5, aim: 1, lx: -1.15, le: -0.85, grip: 1, ll: -1.35, lr: 0.32, kl: 1.42, kr: 1.58, open: 0.7, hx: 0.1 }), 'in'],
  [1.9, P({ lean: 0.5, rx: -1.1, rz: 0.1, re: -0.75, rb: 1.5, aim: 1, lx: -1.1, le: -0.75, grip: 1, ll: -1.38, lr: 0.32, kl: 1.45, kr: 1.62, open: -0.8, hx: 0.7 })],
];

const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const T1 = new THREE.Quaternion();

export default makeGrand('undyinglord', {
  look: L,
  flare: [0.5, 0.04, 0.08],
  height: 2.8,
  rageText: 'THE HOUSE IS STILL HUNGRY',
  build: () => buildSuited({
    armor: { helm: 'sangraveset', chest: 'sangraveset', arms: 'sangraveset', legs: 'sangraveset', boots: 'sangraveset' },
    look: { skin: 0xb8b0b8, hairStyle: 'bald', eye: 0xd01428, tunic: 0x8c1628, sleeve: 0x8c1628, pants: 0x2a2430, boots: 0x2a2534 },
    // Twice as long in the leg as he is broad, and the head on him small and high.
    form: { shoulders: 1.12, head: [0.92, 0.94, 0.92], chest: [1.02, 1.08, 1], arm: [1, 1.12, 1], fore: [1, 1.12, 1], thigh: [0.96, 1.5, 0.96], shin: [0.96, 1.42, 0.96], foot: [1.02, 1, 1.04] },
    right: { kind: 'sangravegreatsword', s: 1.1 },
    haft: -0.24,
    extras(parts, H) {
      // Nobody will see his face, or his feet, or his hands: what is shut up in the steel is left out.
      for (const j of [H.head, H.ankleL, H.ankleR]) for (const q of bare(j)) q.removeFromParent();
      // Nor does he carry a shield, or anything across his back.
      for (const spare of [H.shieldG, H.shieldBack, H.backTrophy]) spare.clear();
      parts.wings = nightCloak(H);
      parts.heart = heartLight();
      parts.heart.position.set(0, 0.36, 0.36);
      H.upper.add(parts.heart);
      const cup = new THREE.Group();
      const g = meshGear(sculptCup(), gearMaterial());
      g.rotation.x = -PI / 2;
      cup.add(g);
      cup.visible = false;
      cup.name = 'cup';
      H.offhand.add(cup);
      parts.cup = cup;
    },
  }),
  man: {
    stand: STAND,
    // He does not hurry, and the cloak goes with him.
    walk: { stride: 0.46, knee: 0.5, arm: 0.05, twist: 0.08, roll: 0.02, lean: 0.03, bob: 0, pace: 1.9 },
    moves,
    idle(T, t) {
      T.open += sin(t * 0.7) * 0.05;
      // Now and then he inclines his head to someone.
      const k = max(0, sin(t * 0.38) - 0.7) * 3.2;
      T.hx += k * 0.22;
      T.hy += k * 0.26;
      T.lean += k * 0.05;
    },
    extra(p, i, m) {
      let { T } = i;
      if (i.dead) {
        // What the shared rig leaves as it was in life: the cloak, and both hands on the sword.
        T = sample(FALL, STAND, i.u, 1, 1);
        for (const k of EASED) i.sp[k] = T[k];
      }
      // Twice, and a rest; quicker when he is angry, and when he is down not at all.
      const u = ((i.t || 0) * (m?.enraged ? 1.5 : 0.95)) % 1, beat = max(0, 1 - Math.abs(u - 0.1) * 11) + max(0, 1 - Math.abs(u - 0.3) * 12) * 0.7;
      p.heart.scale.setScalar(i.dead ? max(0.02, 0.8 - i.u * 0.5) : 0.8 + beat * 0.7);
      drapeWings(p.wings, { open: T.open || 0, lean: i.sp.lean, go: i.running ? 0 : i.gait || 0, t: i.t || 0, c: i.c || 0 });
      const gone = !i.dead && moves[i.atk]?.gone;
      p.hip.visible = !(gone && i.at > gone[0] && i.at < gone[1]);
      const holds = !i.dead && i.atk === 'drink' ? soft(clamp((i.at / i.windS + 0.98) / 0.16)) * (1 - soft(clamp((i.at - 0.7) / 0.2))) : 0;
      p.cup.visible = holds > 0.02;
      if (p.cup.visible) {
        // It stays the way up it was, until he tips it.
        p.cup.parent.getWorldQuaternion(Q).invert();
        p.hip.parent.getWorldQuaternion(T1);
        const tip = along([[-0.1, 0], [0.06, 0.9, 'in'], [0.5, 1.35], [0.8, 0.5]], i.at, i.windS, 1.3);
        p.cup.quaternion.copy(Q.multiply(T1).multiply(T1.setFromEuler(E.set(-tip, 0, 0))));
        p.cup.scale.setScalar(max(0.03, holds) * 1.45);
      }
    },
    fall: FALL,
    last(m, at) {
      const g = m.game;
      // They go up into the roof; what is left is a cloak and a sword.
      g.vfx.plume(at.x, m.y + 1.4, at.z, { color: [L.deep, L.dust, 0x3a0814], count: 18, spread: 1.8, out: 2.4, up: 4.4, size: 1.6, life: 1.6, grow: 2.2, alpha: 0.6, lift: 1.8 });
      scatter(g, at.x, m.y + 2, at.z, [B.hi, B.hue, C.silverHi], 44, 6, 0.16, 1.8, 3, 6);
      for (let k = 0; k < 8; k++) later(g, k * 0.11, () => tone(g, 1500 + ((k * 3) % 7) * 160, 0.14, 'triangle', 0.05, 500));
      later(g, 0.6, () => tone(g, 82, 2.2, 'triangle', 0.18, -20));
    },
  },
  tones: { courtesy: [220, 0.5, 'triangle'], throughmist: [120, 0.9, 'sawtooth'], longtable: [65, 1.0, 'sawtooth'], letthemout: [300, 1.0, 'sawtooth'], drink: [98, 1.2, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The dark comes along the floor with him.
    if ((i.at !== null || i.enraged) && m.model.parts.hip.visible) for (const { R } of monsterEvents(m, 'hem', i.enraged ? 9 : 6)) {
      const p = i.point(-0.3, 0.02);
      m.game.vfx?.plume?.(p.x + (R() - 0.5) * 3.6, p.y + 0.15, p.z + (R() - 0.5) * 3.6, { color: [L.deep, L.dust], count: 1, spread: 0.6, out: 0.5, up: 0.4, size: 1.1, life: 1.5, grow: 1.9, alpha: 0.4 });
    }
    if (i.enraged) { rise(m, B, i.point(0, 1.0), { rate: 18, r: 1.6, up: 2 }); drip(m, B, i.point(0.1, 1.0), { rate: 6, r: 0.6 }); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
