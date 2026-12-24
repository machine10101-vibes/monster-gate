import * as THREE from 'three';
import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { P, along } from '../track.js';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { meshGear } from '../../humanoid.js';
import { gearMaterial } from '../../gearMesh.js';
import { chain, forge, lit, met, prof, tone } from '../../forgeKit.js';
import { O, feather, lamplight, plate, step, wrapT } from '../orreryKit.js';
import { glaze, glyph, pan, weight } from '../wear/weigher.js';
import { clamp } from '../../../engine/voxel.js';

/**
 * Justicar Oramund, the Weigher, Keeper of the sixth hall of the Starfall Orrery (src/data/grandBosses.js): a dwarf as
 * broad as he is tall, who bound his own eyes so that nobody could say he had looked. He goes by weight. He has a gavel
 * the size of a barrel in the one hand and a balance in the other, with a heart in one pan of it and a feather in the
 * other; and whatever he does, that tips first. What he calls for comes down on chains out of the roof.
 */
const B = LOOKS.brass, LAMP = LOOKS.lamp, IRON = LOOKS.iron;
const KIT = GRAND_KITS.weigher.kit, SK = KIT.skills;
const TAU = Math.PI * 2;
/** A place `out` to his weapon side of (x, z) and `ahead` of it. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });

/* ------------------------------ what he calls for ------------------------------ */

/** A sculpt that stands up: its z is the way up, its -y the way it looks. */
const upright = (f) => { const g = new THREE.Group(), m = meshGear(f.done(), gearMaterial()); m.rotation.x = -Math.PI / 2; g.add(m); return g; };
const U = 0.015;

/** One pan of the great scales, heaped, on its chain: it stands on its own floor. */
const greatPan = () => {
  const f = forge({ K: 1, x: 44, y: 44, z: [-2, 170] });
  pan(f, 0, 0, 0, 41, [0, 0, 78], { deep: 10, thin: 1.7, wall: 2.4, load: (g, z) => {
    const heap = [[-13, 9, 13, 0], [14, 7, 11, 3], [1, -15, 12, 7], [-22, -12, 7, 5], [23, -12, 7.5, 9], [2, 24, 8, 1]];
    for (const [x, y, r, mark] of heap) weight(g, x, y, z, r, { mark, col: mark % 2 ? [O.brassLo, O.brassMid, O.brassHi] : undefined });
  } });
  f.orb(0, 0, 80, 5, 5, 5, (x, y, z) => met(z > 1 ? O.brassHi : O.brass));
  chain(f, [[0, 0, 84], [0, 0, 126], [0, 0, 168]], O.brass, 4);
  return upright(f);
};
/** A weight with his mark on it. */
const aWeight = (mark, col) => () => {
  const f = forge({ K: 1.2, x: 22, y: 22, z: [-1, 56] });
  weight(f, 0, 0, 0, 20, { h: 33, mark, col });
  return upright(f);
};
const steelWeight = aWeight(3), brassWeight = aWeight(7, [O.brassLo, O.brass, O.brassHi]), leastWeight = aWeight(8);
/** The long rule, on its edge: fifths and tens cut down the face of it. */
const longRule = () => {
  const f = forge({ K: 2, x: 54, y: 3, z: [0, 7] });
  f.fill(-52, -1.3, 0, 52, 1.3, 6, (x, y, z) => {
    const e = 52 - Math.abs(x);
    if (e < 1.1 || z > 5.1) return met(O.brassWhite);
    if (z < 0.8) return met(O.brassLo);
    const n = Math.floor((x + 52) / 2.6), long = n % 5 === 0;
    if (Math.abs(y) > 0.8 && wrapT(x + 52, 2.6) < 0.8 && z > (long ? 1.7 : 3.4)) return long ? lit(0xcfe6ff) : met(O.nightLo);
    return met(tone(n % 10 < 5 ? O.brassMid : O.brass, 1));
  });
  return upright(f);
};
/** What his gavel leaves: his seal, flat on the floor, with the scales level in the middle of it. */
const seal = () => {
  const f = forge({ K: 1.6, x: 42, y: 2, z: [-42, 42] });
  f.fill(-41, 0, -41, 41, 1, 41, (x, y, z) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x);
    if (d > 41) return null;
    if (d > 39.4 || Math.abs(d - 30) < 0.8) return met(O.brassWhite);
    if (d > 30) {
      // Letters round the rim, read from outside it.
      const n = Math.floor((a / TAU) * 20 + 10), u = wrapT((a / TAU) * 20 + 10, 1) * 5.2 - 1.1, v = 5 - (d - 31.6) / 1.35;
      return glyph(n, u, v) ? lamplight(0.9) : met(step(n % 2 ? 1 : 0, 1) ? O.brass : O.brassMid);
    }
    const u = Math.abs(x), post = u < 1.5 && z > -19 && z < 20, foot = u < 9 - (z - 18) * -0.4 && z > 17.5 && z < 20.5;
    const bar = Math.abs(z + 14 - u * 0.04) < 1.3 && u < 21, cord = Math.abs(Math.abs(u - 19) - (z + 13) * 0.3) < 0.7 && z > -13 && z < 4;
    const dish = z > 3.4 && Math.hypot(u - 19, z - 3.4) < 6.4;
    if (post || foot || bar || cord || dish || Math.hypot(x, z + 19) < 3) return lamplight(0.95);
    return glaze(x * 0.7, z * 0.7, d > 27 ? 0.8 : 1);
  });
  return meshGear(f.done(), gearMaterial());
};
/** One letter of a sentence, in light, flat on the floor and read by whoever stands in the way of it. */
const LETTERS = [0, 1, 2, 5, 7, 9].map((mark) => () => {
  const f = forge({ K: 1.4, x: 10, y: 2, z: [-14, 14] });
  f.fill(-7.5, 0, -12.5, 7.5, 1.6, 12.5, (x, y, z) => {
    const u = (x + 7.5) / 5, v = (z + 12.5) / 5;
    if (!glyph(mark, 3 - u, v)) return null;
    return y > 0.7 ? lamplight(0.95) : met(O.brassHi);
  });
  return meshGear(f.done(), gearMaterial());
});

/* ------------------------------ his body ------------------------------ */

/** The balance in his hand, in pieces: what he holds it by, the beam, and a pan for either end. */
const REACH = 27, LOW = 25;
const hanger = () => {
  const f = forge({ K: 1.6, x: 8, y: 6, z: [-20, 8] });
  f.tube([[-5, 0, 1], [-4.4, 0, 4.4], [0, 0, 6], [4.4, 0, 4.4], [5, 0, 1], [4, 0, -3], [0, 0, -5]], 1.15, (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brassMid));
  f.tube([[0, 0, -5], [0, 0, -14]], 1.2, met(O.brassMid), { curve: false });
  plate(f, 0, 0, -14, 5, 1.5, [0, -1, 0], (u, v, q, r) => (r > 4 ? met(O.brassHi) : Math.abs(q) < 0.5 ? met(O.brass) : Math.abs(u) < 0.5 && v > 0 ? O.steelLo : O.creamHi));
  return upright(f);
};
const beamPiece = () => {
  const f = forge({ K: 1.6, x: 31, y: 4, z: [-6, 6] });
  f.fill(-REACH - 1, -1.6, -4, REACH + 1, 1.6, 4, (x, y, z) => {
    const t = Math.abs(x) / REACH, m = 1.2 - t * t * 1.4, h = 2.3 - t * 1.3;
    if (t > 1 || Math.abs(z - m) > h || Math.abs(y) > 1.5 - t * 0.6) return null;
    return met(z > m + h - 0.8 ? O.steelHi : wrapT(Math.abs(x) + 0.4, 5.4) < 0.8 ? O.steelLo : O.steelMid);
  });
  for (const k of [-1, 1]) f.orb(k * REACH, 0, 0, 2, 2, 2, (x, y, z) => met(z > 0 ? O.brassWhite : O.brassMid));
  return upright(f);
};
const handPan = (load) => () => {
  const f = forge({ K: 1.6, x: 13, y: 13, z: [-LOW - 3, 14] });
  pan(f, 0, 0, -LOW, 10.5, [0, 0, -1], { deep: 3.2, thin: 0.6, wall: 1.2, load });
  return upright(f);
};
const heartPan = handPan((f, z) => {
  f.fill(-7, -4, z, 7, 4, z + 13, (x, y, q) => {
    const u = Math.abs(x) / 5.6, v = (q - z - 7) / 6, d = u * u + (v - 0.62 * Math.sqrt(u)) ** 2 + (y / 3.4) ** 2;
    return d > 1 ? null : d > 0.72 && v > 0.5 ? lit(0xff9a7a) : v > 0.1 ? 0xc8303a : 0x8a1624;
  });
});
const featherPan = handPan((f, z) => feather(f, [[-7, 0, z + 1], [-2, 0, z + 3], [4, 0, z + 9], [6.6, 0, z + 17]], 3.4, { flat: 1, thin: 0.6, cols: [O.silverHi, 0xe8edf8, 0xffffff], notch: 0.5 }));

/** A beard to his belt, cut square, in three locks with a brass band and a brass weight to the end of each. */
const beard = () => {
  const f = forge({ K: 1.4, x: 17, y: 20, z: [-36, 6] });
  f.fill(-14, -18, -33, 14, 4, 4, (x, y, z) => {
    const t = clamp(-z / 31, 0, 1), w = 8.6 + Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.6) * 3.6, u = x / w;
    if (Math.abs(u) > 1) return null;
    // It comes out over the breastplate and falls straight from there.
    const q = y + Math.sin(Math.min(1, t * 2.1) * Math.PI / 2) * 8.4, n = Math.floor((u + 1) * 1.5), lock = wrapT((u + 1) * 1.5, 1) - 0.5, r = Math.sqrt(Math.max(0, 1 - (lock * 2.1) ** 2));
    const end = -31 + (n === 1 ? -1.6 : 0);
    if (q < -(1.6 + r * 3) * (1 - t * 0.15) || q > 1.8 || z < end || (z < end + 4 && r < 0.42)) return null;
    if (z < end + 4.4) return met(z > end + 3.4 || z < end + 0.9 ? O.brassHi : O.brassMid);
    if (Math.abs(z + 14.6) < 1.8) return met(Math.abs(z + 14.6) > 1 ? O.brassHi : O.brassMid);
    const strand = Math.sin(x * 1.9 + Math.sin(z * 0.24) * 1.6 + z * 0.12);
    return tone(strand > 0.5 ? 0xe2deda : strand < -0.6 ? 0x8a868a : 0xb8b4b4, step(1.04 - t * 0.1) * (r < 0.5 ? 0.82 : 1));
  });
  return upright(f);
};

const HANDLE = -0.075;
function build() {
  return buildSuited({
    armor: { helm: 'weigherset', chest: 'weigherset', arms: 'weigherset', legs: 'weigherset', boots: 'weigherset' },
    look: { skin: 0xc89a78, hairStyle: 'bald', eye: 0xfff6da, tunic: 0x22305e, sleeve: 0x22305e, pants: 0x22305e, boots: 0x2a3140 },
    // A dwarf: most of him is shoulders.
    form: { shoulders: 1.4, hips: 1.34, head: [1.16, 1.12, 1.16], chest: [1.34, 1.02, 1.3], arm: [1.3, 0.94, 1.3], fore: [1.34, 0.94, 1.34], hand: [1.34, 1.3, 1.34], thigh: [1.36, 0.74, 1.36], shin: [1.36, 0.72, 1.36], foot: [1.34, 1.12, 1.24] },
    right: { kind: 'oramundhammer', s: 1.72 },
    haft: -0.24,
    extras(parts, H) {
      // The balance on his crown tips with the one in his hand: it turns on its knife edge.
      const helms = [];
      H.head.traverse((o) => { if (o.userData.trophy === 'head') helms.push(o); });
      const crown = new THREE.Group();
      crown.position.y = 31 * U;
      for (const c of [...helms[1].children]) { c.position.y -= 31 * U; crown.add(c); }
      helms[1].add(crown);
      parts.crown = crown;

      const scales = () => {
        const g = new THREE.Group(), bar = new THREE.Group();
        g.add(hanger(), bar);
        bar.position.y = -14 * U;
        bar.add(beamPiece());
        const ends = [heartPan(), featherPan()];
        g.add(...ends);
        return { g, bar, ends };
      };
      const held = parts.held = scales();
      held.g.position.y = HANDLE;
      H.wristL.add(held.g);
      // Put away: hung at his belt with the beam folded down his thigh.
      const kept = parts.kept = scales();
      kept.g.scale.setScalar(0.72);
      kept.g.position.set(-0.36, 0.02, 0.06);
      kept.g.rotation.y = -1.1;
      hang(kept, 1.2);
      H.hip.add(kept.g);

      const chin = parts.beard = new THREE.Group();
      chin.position.set(0, 0.03, 0.25);
      chin.add(beard());
      H.head.add(chin);
    },
  });
}

/** Lays the beam over by `tilt` (above 0: down on his weapon side) and hangs a pan plumb from either end of it. */
function hang({ bar, ends }, tilt, sway = 0) {
  bar.rotation.z = -tilt;
  ends.forEach((o, i) => {
    const k = i ? -1 : 1;
    o.position.set(k * REACH * U * Math.cos(tilt), -14 * U - k * REACH * U * Math.sin(tilt), 0);
    o.rotation.set(sway, 0, 0);
  });
}

/* ------------------------------ how he moves ------------------------------ */

/** Set down like a safe: the gavel upright at his side, the balance held out before him. */
const STAND = P({ lean: 0.04, twist: 0.1, rx: -0.12, rz: 0.72, re: -1.45, rb: -1.72, lx: -1.3, lz: 0.26, le: -0.62, ll: -0.16, lr: 0.18, kl: 0.14, kr: 0.16, crouch: 0.03, hx: 0.08, hy: -0.2, open: 0.15 });

const moves = {
  // He holds the balance out, and it goes the one way, and then the other. The gavel comes down on that.
  verdict: {
    rows: [
      [-1.0, null],
      [-0.66, P({ lean: -0.04, twist: 0.1, rx: -1.1, rz: 0.9, re: -1.6, rb: -1.9, lx: -1.75, lz: 0.1, le: -0.2, ll: -0.2, lr: 0.22, kl: 0.16, kr: 0.2, hx: -0.12, open: -1 })],
      [-0.36, P({ lean: -0.14, twist: 0.3, rx: -2.2, rz: 0.5, re: -0.9, rb: -2.2, lx: -1.8, lz: 0.08, le: -0.15, ll: -0.24, lr: 0.26, kl: 0.2, kr: 0.26, hx: -0.12, open: 1 })],
      [-0.1, P({ lean: -0.26, twist: 0.36, rx: -2.85, rz: 0.36, re: -0.7, rb: -2.65, lx: -1.6, lz: 0.16, le: -0.3, ll: -0.7, lr: 0.34, kl: 0.95, kr: 0.36, fwd: -0.16, hx: -0.1, open: 1.3 })],
      [0, P({ lean: 0.56, twist: -0.3, rx: -1.1, rz: 0.08, re: -0.06, rb: 0.1, aim: 1, ay: 0, lx: -0.3, lz: 1.0, le: -0.8, ll: -0.9, lr: 0.62, kl: 0.8, kr: 0.2, crouch: 0.08, fwd: 0.42, hx: 0, open: 1.3 }), 'in'],
      [0.09, P({ lean: 0.5, twist: -0.3, rx: -1.2, rz: 0.08, re: -0.1, rb: 0.02, aim: 1, ay: 0, lx: -0.3, lz: 1.0, le: -0.8, ll: -0.9, lr: 0.62, kl: 0.8, kr: 0.2, crouch: 0.06, fwd: 0.42, hx: 0, open: 1.2 }), 'out'],
      [0.4, P({ lean: 0.52, twist: -0.28, rx: -1.12, rz: 0.08, re: -0.08, rb: 0.08, aim: 1, ay: 0, lx: -0.4, lz: 0.9, le: -0.8, ll: -0.88, lr: 0.6, kl: 0.78, kr: 0.2, crouch: 0.07, fwd: 0.4, hx: 0.05, open: 1 })],
      [0.95, null],
    ],
    stage(put, s, { m, wrote }) {
      if (s < 0 || s > 1.1) return;
      const q = KIT.blastAt('verdict', ...from(m)), k = clamp(s / 0.07, 0, 1), gone = clamp((s - 0.75) / 0.35, 0, 1);
      put('seal', seal, q.x, m.y + 0.05 - gone * 0.12, q.z, { ry: from(m)[2], s: (SK.verdict.r / (41 * U)) * (1.25 - 0.25 * k) });
      void wrote;
    },
    live(m, i) {
      if (i.at < -0.05) gather(m, B, i.point(-0.35, 2.3, -0.4), { rate: 22, r: 1.8 });
    },
    strike(m, { g, yaw, marks: [q], sfx, shake }) {
      boom(g, B, q.x, q.y, q.z, q.r, { k: 1.1, light: 6 });
      // The rim of the seal, struck: a ray for every hour of it.
      for (let n = 0; n < 12; n++) {
        const a = yaw + (n / 12) * TAU, r0 = q.r * 0.55, r1 = q.r * 1.02;
        beam(g, LAMP, { x: q.x + Math.sin(a) * r0, y: q.y + 0.2, z: q.z + Math.cos(a) * r0 }, { x: q.x + Math.sin(a) * r1, y: q.y + (n % 3 ? 0.4 : 1.3), z: q.z + Math.cos(a) * r1 }, 0.16, 0.3);
      }
      g.vfx.ring(q.x, q.y + 0.3, q.z, { color: LAMP.hue, r0: q.r * 0.3, r1: q.r * 1.1, life: 0.6, thick: 0.12, delay: 0.06 });
      thud(g, 40, 190, 0.26);
      chime(g, 392, 0.08, 3);
      later(g, 0.12, () => sfx(56, 0.4, 'square', 0.12, -20));
      shake(0.7);
    },
  },

  // His arms are the beam: down on the one side, down on the other, and then both.
  scalestip: {
    rows: [
      [-1.1, null],
      [-0.78, P({ rx: -0.2, rz: 1.4, re: -0.1, rb: -0.05, aim: 1, ay: 1.45, lx: -0.2, lz: 1.4, le: -0.1, ll: -0.1, lr: 0.1, kl: 0.2, kr: 0.2, crouch: 0.05, hx: -0.15, open: 0 })],
      [-0.52, P({ roll: -0.26, rx: -0.2, rz: 1.85, re: -0.05, rb: -0.36, aim: 1, ay: 1.45, lx: -0.2, lz: 0.85, le: -0.1, ll: -0.1, lr: 0.2, kl: 0.5, kr: 0.12, crouch: 0.08, side: -0.1, hx: -0.1, hy: 0.3, open: -1.2 })],
      [-0.26, P({ roll: 0.26, rx: -0.2, rz: 0.95, re: -0.05, rb: 0.2, aim: 1, ay: 1.45, lx: -0.2, lz: 1.9, le: -0.05, ll: -0.1, lr: 0.2, kl: 0.12, kr: 0.5, crouch: 0.08, side: 0.1, hx: -0.1, hy: -0.3, open: 1.2 })],
      [-0.1, P({ lean: -0.12, rx: -0.3, rz: 2.0, re: -0.05, rb: -0.5, aim: 1, ay: 1.4, lx: -0.3, lz: 2.0, le: -0.05, ll: -0.1, lr: 0.1, kl: 0.1, kr: 0.1, up: 0.06, hx: -0.3, open: 0 })],
      [0, P({ lean: 0.22, rx: -0.4, rz: 0.9, re: -0.05, rb: 0.14, aim: 1, ay: 1.36, lx: -0.4, lz: 0.86, le: -0.05, ll: -0.7, lr: -0.5, kl: 1.2, kr: 1.1, crouch: 0.12, hx: 0.05, open: 0 }), 'in'],
      [0.42, P({ lean: 0.2, rx: -0.4, rz: 0.92, re: -0.05, rb: 0.12, aim: 1, ay: 1.36, lx: -0.4, lz: 0.9, le: -0.05, ll: -0.66, lr: -0.46, kl: 1.1, kr: 1.0, crouch: 0.1, hx: 0, open: 0.1 })],
      [1.05, null],
    ],
    stage(put, s, { m, windS, wrote }) {
      const [x, z, yaw] = from(m), [left, right, ahead] = KIT.spots('scalestip', x, z, yaw);
      // Down on their chains, one over the other by turns as he tips; then both, all at once. The chains take them back.
      const up = s < 0 ? null : s < 0.42 ? Math.abs(Math.sin((s / 0.14) * Math.PI)) * 0.3 * Math.exp(-s * 9) : 15 * clamp((s - 0.42) / 0.75, 0, 1) ** 2;
      if (s < 1.17) for (const [key, q, rows] of [['left', left, [[-1.1, 15], [-0.78, 4], [-0.52, 2.3], [-0.26, 5.6], [-0.1, 5], [0, 0, 'in']]], ['right', right, [[-1.1, 15], [-0.78, 4], [-0.52, 5.6], [-0.26, 2.3], [-0.1, 5], [0, 0, 'in']]]]) {
        put(key, greatPan, q.x, m.y + (up ?? along(rows, s, windS, wrote)), q.z, { ry: yaw + s * 0.2, s: (q.r * 0.97) / (41 * U) });
      }
      const f = -s / 0.5;
      if (f < 1 && s < 0.9) put('one', steelWeight, ahead.x, m.y + (f > 0 ? 15 * (1 - (1 - f) ** 2) : 0), ahead.z, { ry: yaw, s: 5.6 * clamp((0.9 - s) / 0.2, 0, 1) });
    },
    live(m, i) {
      if (i.at < 0) for (const q of KIT.spots('scalestip', ...from(m))) rise(m, B, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 9, r: q.r, up: 0.8, key: `pan${Math.round(q.r * 10)}` });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => {
        boom(g, n === 2 ? IRON : B, q.x, q.y, q.z, q.r, { k: n === 2 ? 1 : 0.7, light: 3 });
        g.vfx.debris(q.x, q.y + 0.6, q.z, { color: n === 2 ? IRON.chips : B.chips, count: 9, speed: 5, up: 7, size: [0.12, 0.34], spread: q.r * 0.5, life: 2.4, dust: B.dust });
        g.vfx.plume(q.x, q.y + 0.1, q.z, { color: [B.dust], count: 8, spread: q.r * 0.6, out: 3, up: 0.8, size: 1, life: 1, grow: 2.2, ring: true, alpha: 0.4 });
      });
      thud(g, 38, 240, 0.26);
      chime(g, 294, 0.1, 4);
      later(g, 0.1, () => sfx(180, 0.5, 'triangle', 0.1, -60));
      shake(0.7);
    },
  },

  // The rule is laid across from wall to wall, and the flat of the gavel drives it.
  measure: {
    rows: [
      [-0.9, null],
      [-0.5, P({ lean: 0.18, twist: 0.7, rx: -0.95, rz: 0.75, re: -0.4, rb: 0.06, rr: 1.57, aim: 1, ay: 1.7, grip: 1, lx: -1.0, le: -0.5, ll: -0.5, lr: 0.4, kl: 0.6, kr: 0.6, crouch: 0.12, hx: 0.05, hy: -0.4 })],
      [-0.12, P({ lean: 0.24, twist: 0.95, rx: -0.95, rz: 0.95, re: -0.4, rb: 0.02, rr: 1.57, aim: 1, ay: 2.25, grip: 1, lx: -1.0, le: -0.5, ll: -0.6, lr: 0.44, kl: 0.75, kr: 0.8, crouch: 0.18, fwd: -0.1, hx: 0.05, hy: -0.6 })],
      [0, P({ lean: 0.3, twist: 0, rx: -1.0, rz: 0.1, re: -0.1, rb: 0.16, rr: 1.57, aim: 1, ay: 0.2, grip: 1, lx: -1.0, le: -0.4, ll: -0.75, lr: 0.6, kl: 0.8, kr: 0.4, crouch: 0.16, fwd: 0.2, hx: 0 }), 'in'],
      [0.13, P({ lean: 0.24, twist: -0.85, rx: -1.0, rz: -0.6, re: -0.3, rb: 0.08, rr: 1.57, aim: 1, ay: -1.7, grip: 1, lx: -1.0, le: -0.4, ll: -0.78, lr: 0.6, kl: 0.8, kr: 0.4, crouch: 0.15, fwd: 0.26, hx: 0, hy: 0.4 }), 'out'],
      [0.36, P({ lean: 0.2, twist: -1.0, rx: -1.05, rz: -0.66, re: -0.4, rb: 0, rr: 1.57, aim: 1, ay: -2.05, grip: 1, lx: -1.0, le: -0.4, ll: -0.72, lr: 0.56, kl: 0.72, kr: 0.36, crouch: 0.13, fwd: 0.22, hx: 0, hy: 0.4 })],
      [0.9, null],
    ],
    stage(put, s, { m, windS, wrote }) {
      const [x, z, yaw] = from(m), { w, l } = SK.measure;
      // It grows out to its length either way as he draws back, and goes out ahead of him down the strip.
      const out = clamp((s / (windS / wrote) + 0.62) / 0.4, 0, 1), far = s < 0 ? 0.9 : 0.9 + (l - 1.1) * (1 - (1 - clamp(s / 0.3, 0, 1)) ** 2.2), gone = clamp((s - 0.46) / 0.3, 0, 1);
      if (!(out > 0) || gone >= 1) return;
      const q = beside(x, z, yaw, far, 0), k = w / (104 * U);
      put('rule', longRule, q.x, m.y + 0.02 - gone * 1.2, q.z, { ry: yaw, s: 9, sx: k * (1 - (1 - out) ** 2), sy: 11, sz: 11 });
    },
    live(m, i) {
      if (i.at < 0) for (const k of [-1, 1]) rise(m, LAMP, { ...beside(...from(m), 1, k * SK.measure.w * 0.46), y: m.y + 0.2 }, { rate: 16, r: 0.4, up: 2, key: `end${k}` });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = beside(x, z, yaw, 0.6, 0);
      edge(g, B, at.x, y + 1.1, at.z, yaw, s.l * 0.72, { sweep: 2.9, thick: 1.9 });
      // Its lines are left on the floor, a long one to every third.
      for (let n = 1; n <= 7; n++) later(g, n * 0.036, () => {
        const w = s.w * (n % 3 ? 0.4 : 0.5), a = beside(x, z, yaw, (s.l * n) / 7, -w), b = beside(x, z, yaw, (s.l * n) / 7, w);
        beam(g, n % 3 ? LAMP : B, { x: a.x, y: y + 0.14, z: a.z }, { x: b.x, y: y + 0.14, z: b.z }, n % 3 ? 0.2 : 0.42, 0.44);
      });
      for (const k of [-1, 0, 1]) {
        const c = beside(x, z, yaw, 0, k * s.w * 0.34);
        lane(g, B, c.x, y, c.z, yaw, 1, s.l, s.w * 0.3, { secs: 0.28, k: 0.4, streak: false, tear: k === 0 });
      }
      thud(g, 50, 330, 0.2);
      sfx(300, 0.34, 'sawtooth', 0.08, -200);
      shake(0.5);
    },
  },

  // The balance goes up as high as he can reach. Everything else comes down.
  balance: {
    rows: [
      [-1.2, null],
      [-0.8, P({ lean: 0.16, rx: -0.5, rz: 0.7, re: -1.5, rb: -1.6, aim: 1, lx: -1.2, lz: 0.05, le: -1.5, ll: -0.3, lr: 0.1, kl: 0.6, kr: 0.5, crouch: 0.12, hx: 0.25, open: -0.9 })],
      [-0.4, P({ lean: -0.12, roll: 0.06, rx: -0.7, rz: 0.8, re: -1.5, rb: -1.66, aim: 1, lx: -2.95, lz: 0.1, le: -0.12, ll: -0.14, lr: 0.16, kl: 0.1, kr: 0.12, hx: -0.4, open: 0.9 }), 'out'],
      [-0.1, P({ lean: -0.18, roll: 0.08, rx: -1.0, rz: 0.8, re: -1.6, rb: -1.7, aim: 1, lx: -3.05, lz: 0.08, le: -0.04, ll: -0.5, lr: 0.16, kl: 0.9, kr: 0.08, up: 0.05, hx: -0.5, open: -0.3 })],
      [0, P({ lean: 0.16, rx: -0.1, rz: 0.6, re: -0.2, rb: -1.5, aim: 1, ay: 0, lx: -2.5, lz: 0.34, le: -0.75, ll: -0.55, lr: 0.3, kl: 0.8, kr: 0.6, crouch: 0.16, hx: 0, open: 1.7 }), 'in'],
      [0.44, P({ lean: 0.12, rx: -0.12, rz: 0.6, re: -0.24, rb: -1.52, aim: 1, ay: 0, lx: -2.6, lz: 0.3, le: -0.6, ll: -0.5, lr: 0.28, kl: 0.7, kr: 0.5, crouch: 0.13, hx: -0.05, open: 1.3 })],
      [1.05, null],
    ],
    stage(put, s, { m }) {
      if (s > 1.1) return;
      const [x, z, yaw] = from(m), { r0, r } = SK.balance;
      for (let n = 0; n < 15; n++) {
        // Six inside, nine out; the smaller ones a moment behind the others in the air, and all of them down as it lands.
        const near = n < 6, a = yaw + (near ? (n + 0.5) / 6 : (n - 6) / 9) * TAU, d = near ? r0 + 1.75 : r - 1.5, high = 13 + (n % 3) * 3;
        const f = -s / (0.46 + (n % 3) * 0.04);
        if (f >= 1) continue;
        const y = f > 0 ? high * (1 - (1 - f) ** 2) : Math.abs(Math.sin(clamp(s / 0.13, 0, 1) * Math.PI)) * 0.4;
        put(`w${n}`, [steelWeight, brassWeight, leastWeight][n % 3], x + Math.sin(a) * d, m.y + y, z + Math.cos(a) * d, { ry: a, rz: f > 0 ? 0 : Math.sin(clamp(s / 0.3, 0, 1) * Math.PI) * 0.12, s: (near ? 3.7 : 4.6) * clamp((1.1 - s) / 0.3, 0, 1) });
      }
    },
    live(m, i) {
      if (i.at < 0) gather(m, LAMP, i.point(0.1, 2.5, 0.55), { rate: 24, r: 2 });
      rise(m, LAMP, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 18, r: SK.balance.r0 * 0.9, up: 1.4, key: 'safe' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, B, x, y, z, s.r0, s.r, { n: 9, k: 0.6 });
      // Level ground: nothing falls on this side of the line.
      g.vfx.ring(x, y + 0.1, z, { color: LAMP.hue, r0: s.r0 * 0.96, r1: s.r0, life: 0.9, thick: 0.1 });
      for (let n = 0; n < 15; n++) {
        const near = n < 6, a = yaw + (near ? (n + 0.5) / 6 : (n - 6) / 9) * TAU, d = near ? s.r0 + 1.75 : s.r - 1.5;
        later(g, (n % 5) * 0.022, () => {
          scatter(g, x + Math.sin(a) * d, y + 0.3, z + Math.cos(a) * d, B.chips, 7, 4.4, 0.12, 0.8, 9, 5);
          if (n % 2) g.vfx.crack(x + Math.sin(a) * d, z + Math.cos(a) * d, 1.6, { life: 3 });
          if (!(n % 4)) sfx(90 - n * 2, 0.3, 'square', 0.09, -30);
        });
      }
      thud(g, 42, 210, 0.24);
      chime(g, 523, 0.09, 4);
      shake(0.65);
    },
  },

  // He leaves the ground, which nobody expects of him, and passes it on all four walls at once.
  sentence: {
    rows: [
      [-1.2, null],
      [-0.78, P({ lean: 0.4, rx: -0.8, rz: 0.14, re: -0.7, rb: 0.2, aim: 1, grip: 1, lx: -0.9, le: -0.8, ll: -0.8, lr: -0.6, kl: 1.4, kr: 1.3, crouch: 0.16, hx: 0.2 })],
      [-0.34, P({ lean: -0.16, rx: -2.8, rz: 0.1, re: -0.35, rb: -1.75, aim: 1, grip: 1, lx: -2.7, le: -0.3, ll: -0.7, lr: -0.4, kl: 1.3, kr: 1.4, up: 0.95, hx: -0.35 }), 'out'],
      [-0.12, P({ lean: -0.36, rx: -2.95, rz: 0.1, re: -0.8, rb: -2.7, aim: 1, grip: 1, lx: -2.8, le: -0.6, ll: -0.3, lr: 0.3, kl: 1.5, kr: 1.7, up: 1.15, hx: -0.2 })],
      [0, P({ lean: 0.62, rx: -0.95, rz: 0.06, re: -0.12, rb: -0.02, aim: 1, grip: 1, lx: -0.95, le: -0.2, ll: -1.15, lr: -0.85, kl: 1.75, kr: 1.6, crouch: 0.1, hx: 0.1 }), 'in'],
      [0.5, P({ lean: 0.58, rx: -0.95, rz: 0.06, re: -0.16, rb: -0.02, aim: 1, grip: 1, lx: -0.95, le: -0.2, ll: -1.1, lr: -0.8, kl: 1.68, kr: 1.52, crouch: 0.1, hx: 0.2 })],
      [1.15, null],
    ],
    stage(put, s, { m }) {
      if (s < 0 || s > 1.25) return;
      const [x, z, yaw] = from(m), { l } = SK.sentence;
      KIT.lines('sentence', yaw).forEach((a, k) => {
        for (let n = 0; n < 6; n++) {
          const t = s - n * 0.045, d = 2.7 + ((l - 3.4) * n) / 5;
          if (t < 0) continue;
          const pop = clamp(t / 0.08, 0, 1), gone = clamp((s - 0.85) / 0.35, 0, 1);
          put(`l${k}.${n}`, LETTERS[(n * 5 + k * 2) % 6], x + Math.sin(a) * d, m.y + 0.06 + Math.sin(pop * Math.PI) * 0.7 - gone * 0.12, z + Math.cos(a) * d, { ry: a, s: 6.2 * (1.3 - pop * 0.3), sy: 7 * (1 - gone) + 0.01 });
        }
      });
    },
    live(m, i) {
      if (i.at < 0) gather(m, LAMP, i.point(-0.2, 2.6), { rate: 26, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      const c = beside(x, z, yaw, 1.9, 0);
      boom(g, B, c.x, y, c.z, 2.8, { k: 1, light: 6 });
      lines.forEach((a) => {
        lane(g, LAMP, x, y, z, a, 1.2, s.l, s.w, { secs: 0.3, k: 0.36 });
        // Ruled either side, as a line of writing is.
        for (const k of [-1, 1]) {
          const p = beside(x, z, a, 1.6, k * s.w * 0.48), q = beside(x, z, a, s.l, k * s.w * 0.48);
          beam(g, B, { x: p.x, y: y + 0.12, z: p.z }, { x: q.x, y: y + 0.12, z: q.z }, 0.2, 0.55);
        }
      });
      thud(g, 36, 170, 0.28);
      for (let n = 0; n < 5; n++) later(g, n * 0.05, () => sfx(700 - n * 60, 0.12, 'square', 0.05, -120));
      chime(g, 330, 0.1, 4);
      shake(0.8);
    },
  },
};
/** Where the attack is struck from: it follows him for the first of the windup and is then where it was. */
function from(m) { const at = m.windAt || m; return [at.x, at.z, at.yaw]; }
for (const [k, v] of Object.entries(moves)) {
  // What a track of its own needs to stretch as the body's does.
  const { stage } = v, wrote = SK[k].wind;
  if (stage) v.stage = (put, s, i) => stage(put, s, { ...i, wrote });
}

const Q = new THREE.Quaternion(), N = new THREE.Quaternion();
export default makeGrand('weigher', {
  look: B,
  height: 2.05,
  rageText: 'THE HEART WEIGHS MORE',
  pal: { tele: 0xf0c050, arc: { color: B.hue, hot: B.hi } },
  build,
  man: {
    stand: STAND,
    walk: { stride: 0.4, knee: 0.6, arm: 0.06, twist: 0.1, roll: 0.1, lean: 0.05, bob: 0.015, pace: 2 },
    moves,
    idle(T, t) {
      // He listens to it. It goes down by a hair, and his head goes after.
      const k = Math.sin(t * 0.8) * 0.7 + Math.sin(t * 2.1) * 0.3;
      T.open += k * 0.55;
      T.hy += k * 0.12;
      T.roll += k * 0.02;
      T.lx += Math.sin(t * 0.8 + 0.6) * 0.05;
    },
    extra(p, i, m) {
      const H = p.suit, T = i.T;
      const putAway = (T.grip || 0) > 0.4;
      p.held.g.visible = !putAway;
      p.kept.g.visible = putAway;
      const tilt = clamp((T.open || 0) * 0.3, -0.52, 0.52);
      const k = Math.min(1, i.dt * 10);
      p.tilt = (p.tilt ?? tilt) + (tilt - (p.tilt ?? tilt)) * k;
      const swing = Math.sin(i.t * 2.3) * 0.04 + Math.sin(i.c || 0) * 0.16 * (i.gait || 0);
      if (!putAway) {
        // It hangs plumb from the fist, whatever the arm is doing, and square to where he faces.
        H.wristL.updateWorldMatrix(true, false);
        H.wristL.getWorldQuaternion(N).invert();
        p.hip.parent.getWorldQuaternion(Q);
        p.held.g.quaternion.copy(N).multiply(Q);
        hang(p.held, p.tilt, swing);
      }
      p.crown.rotation.z = -p.tilt * 0.5;
      // The beard keeps to his chest when his head goes back, and lifts off it when his chin comes down.
      const lift = clamp(-(p.head.rotation.x || 0) - i.sp.lean * 0.5, -0.5, 0.6);
      p.beard.rotation.x += (lift - p.beard.rotation.x) * k;
      p.beard.rotation.z = Math.sin(i.c || 0) * 0.05 * (i.gait || 0);
      void m;
    },
  },
  tones: { verdict: [150, 0.7, 'square'], scalestip: [196, 0.8, 'triangle'], measure: [130, 0.6, 'sawtooth'], balance: [262, 0.9, 'triangle'], sentence: [98, 0.9, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    rise(m, LAMP, i.point(0.5, 0.9, 0.6), { rate: i.enraged ? 12 : 3, r: 0.4, up: 0.7, key: 'pans' });
    if (i.enraged) rise(m, B, i.point(0, 0.2), { rate: 14, r: 0.7, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
void prof;
