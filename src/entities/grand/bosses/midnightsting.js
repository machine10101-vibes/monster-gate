import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, GRAND_KITS_BY_DEN } from '../../../data/grandBosses.js';
import { makeGrand } from '../brain.js';
import { POINT, buildMidnightSting, heavedFloor } from '../stingForm.js';
import { ALL, feet, left, manyBody, pair, pairJoints, right } from '../manyLegs.js';
import { LOOKS, beam, boom, chime, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { crater, shock } from '../../impactFx.js';

/**
 * Skathrix, the Midnight Sting (src/data/grandBosses.js; its body is stingForm.js). The sting comes down a good way in
 * front of it, over its own head; what stands closer it takes between its shears. It sets its tail up like a mast and
 * whips three jets of venom off the end of it; it lies low and takes the tail right round; and it goes down through the
 * floor with nothing showing but the star, and comes up where the star stops.
 */
const L = { ...LOOKS.venom, hi: 0xeadcff, hue: 0xb070ff, deep: 0x4a1c7a, chips: [0xb070ff, 0x2a3e80, 0x1c2a5e], dust: 0x6c5f96, mark: 0x120826 };
const B = GRAND_BOSSES.midnightsting;
const SK = B.skills;
const { kit, rage, ring } = GRAND_KITS.midnightsting;
const { sin, cos, abs, hypot, max, min, PI } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };

const joints = [
  ...pairJoints([['s', 'arm', 'y'], ['s', 'arm', 'x'], ['e', 'fore', 'y'], ['e', 'fore', 'x'], ['w', 'hand', 'y'], ['w', 'hand', 'x'], ['w', 'hand', 'z']]),
  ['gL', 'gripL', 'y', 1], ['gR', 'gripR', 'y', -1],
  // The tail: `t` curls each joint of it up and over, `q` takes it round to the side (above 0: to its right, as it lies out behind).
  ...[0, 1, 2, 3, 4].flatMap((k) => [[`t${k}`, `tail${k}`, 'x', 1], [`q${k}`, `tail${k}`, 'y', 1]]), ['t5', 'bulb', 'x', 1],
];
const tail = (...t) => Object.fromEntries(t.map((v, k) => [`t${k}`, v]));
const bend = (...q) => Object.fromEntries(q.map((v, k) => [`q${k}`, v]));

const STAND = {
  up: 0.12, ...left({ sy: 1.15, sx: -0.42, ey: -1.35, ex: 0.1, wy: -0.2, wx: 0.2 }), gL: 0.42,
  ...right({ sy: 1.08, sx: -0.5, ey: -1.28, ex: 0.1, wy: -0.22, wx: 0.24 }), gR: 0.3, ...tail(0.8, 0.5, 0.55, 0.6, 0.65, 0.45),
};
/** The tail thrown over its head at full stretch, with its point on the floor. */
const DOWN = tail(2.4, 0.2, 0.28, 0.32, 0.36, 0.3);

const at = new THREE.Vector3();
/** Where the point of its sting is. */
function point(m) {
  const node = m.model.parts.joint.bulb;
  node.updateWorldMatrix(true, false);
  node.localToWorld(at.set(...POINT));
  return { x: at.x, y: at.y, z: at.z };
}

/** How far out it comes up again: where World 1 will let its lunge end, never out of its own ring. */
function surfacing(m) {
  const w = m.windAt || m;
  const home = m.home || w;
  const R = GRAND_KITS_BY_DEN[B.den].inside(home.x, home.z) ? ring : { x: home.x, z: home.z, r: 10 };
  for (let d = SK.underfloor.lunge; d > 0; d -= 0.5) if (hypot(w.x + sin(w.yaw) * d - R.x, w.z + cos(w.yaw) * d - R.z) <= R.r - 2) return d;
  return 0;
}
/** When it is gone but for the star, when the star has got there, and how far down it is then (its own metres). */
const [GONE, THERE, DEEP] = [-0.72, -0.24, -4.05];
/** How far along to that place the star is, `s` seconds from the blow. */
const along = (s) => smooth((s - GONE) / (THERE - GONE));

const moves = {
  // Back on its legs with the tail wound up behind it like a spring; and over its head, to the floor.
  sting: {
    rows: [
      [-0.9, null],
      [-0.5, { up: 0.02, fwd: -0.24, pitch: -0.08, ...pair({ sy: 0.95, sx: 0.02, ey: -0.8, ex: 0.02, wy: -0.2, wx: 0.05 }), gL: 0.7, gR: 0.7, ...tail(0.62, 0.5, 0.75, 0.95, 1.05, 0.8) }],
      [-0.13, { up: -0.06, fwd: -0.4, pitch: -0.16, ...pair({ sy: 1.02, sx: 0.1, ey: -0.8, ex: 0.02, wy: -0.2, wx: 0.04 }), gL: 0.9, gR: 0.9, ...tail(0.5, 0.42, 0.85, 1.1, 1.2, 1.0) }],
      [0, { go: 0.15, up: 0.12, fwd: 0.74, pitch: 0.21, ...pair({ sy: 1.12, sx: -0.24, ey: -0.7, ex: 0.02, wy: -0.25, wx: 0.12 }), gL: 0.5, gR: 0.5, ...DOWN }, 'in'],
      [0.07, { go: 0.15, up: 0.08, fwd: 0.8, pitch: 0.25, ...pair({ sy: 1.12, sx: -0.24, ey: -0.7, ex: 0.02, wy: -0.25, wx: 0.12 }), gL: 0.5, gR: 0.5, ...DOWN, t5: 0.36 }, 'out'],
      [0.38, { go: 0.15, up: 0.1, fwd: 0.76, pitch: 0.22, ...pair({ sy: 1.1, sx: -0.22, ey: -0.75, ex: 0.02, wy: -0.25, wx: 0.12 }), gL: 0.5, gR: 0.5, ...DOWN }],
      [0.98, null],
    ],
    live(m, i) {
      if (i.hit) return;
      const q = kit.blastAt('sting', m.x, m.z, m.yaw);
      gather(m, L, { x: q.x, y: m.y + 0.4, z: q.z }, { rate: 26, r: SK.sting.r, size: 0.1, key: 'pool' });
      drip(m, L, point(m), { rate: 34, r: 0.12, size: 0.13, key: 'bead' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: 6 });
      shock(g, q.x, y + 0.06, q.z, L.hue, q.r * 1.3);
      for (let k = 0; k < 8; k++) {
        // It goes in under the floor and out from there like the rays of a star.
        const a = m.yaw + (k / 8) * TAU;
        g.vfx.streak({ x: q.x, y: y + 0.12, z: q.z }, { x: q.x + sin(a) * q.r * (k % 2 ? 0.7 : 1.05), y: y + 0.08, z: q.z + cos(a) * q.r * (k % 2 ? 0.7 : 1.05) }, { color: k % 2 ? L.hue : L.hi, width: 0.24, life: 0.5 });
      }
      thud(g, 48, 260, 0.24);
      sfx(1500, 0.3, 'triangle', 0.09, -1100);
      later(g, 0.12, () => sfx(300, 0.7, 'sawtooth', 0.05, -120));
      shake(0.66);
    },
  },
  // The tail out of the way, both arms as wide as they go and the shears wide on the ends of them.
  pincers: {
    rows: [
      [-0.75, null],
      [-0.42, { up: 0.04, fwd: -0.2, pitch: -0.06, ...pair({ sy: 1.5, sx: -0.3, ey: -0.5, ex: 0, wy: 0.05, wx: 0.12 }), gL: 0.8, gR: 0.8, ...tail(0.34, 0.24, 0.26, 0.3, 0.3, 0.3) }],
      [-0.12, { up: 0, fwd: -0.32, pitch: -0.1, ...pair({ sy: 1.72, sx: -0.36, ey: -0.2, ex: 0, wy: 0.2, wx: 0.12 }), gL: 1.05, gR: 1.05, ...tail(0.22, 0.2, 0.24, 0.26, 0.26, 0.26) }],
      [0, { up: 0.02, fwd: 0.4, pitch: 0.08, ...left({ sy: 0.26, sx: -0.1, ey: -0.56, ex: 0, wy: -0.46, wx: 0.12 }), ...right({ sy: 0.3, sx: -0.22, ey: -0.56, ex: 0, wy: -0.46, wx: 0.12 }), gL: 0, gR: 0, ...tail(0.5, 0.45, 0.5, 0.5, 0.5, 0.4) }, 'in'],
      [0.1, { up: 0, fwd: 0.46, pitch: 0.1, ...left({ sy: 0.16, sx: -0.1, ey: -0.6, ex: 0, wy: -0.5, wx: 0.12 }), ...right({ sy: 0.2, sx: -0.24, ey: -0.6, ex: 0, wy: -0.5, wx: 0.12 }), gL: -0.04, gR: -0.04, ...tail(0.6, 0.5, 0.5, 0.55, 0.55, 0.4) }, 'out'],
      // And open, and shut again.
      [0.22, { up: 0, fwd: 0.44, pitch: 0.08, ...left({ sy: 0.3, sx: -0.12, ey: -0.5, ex: 0, wy: -0.34, wx: 0.12 }), ...right({ sy: 0.34, sx: -0.24, ey: -0.5, ex: 0, wy: -0.34, wx: 0.12 }), gL: 0.5, gR: 0.5, ...tail(0.6, 0.5, 0.5, 0.55, 0.55, 0.4) }],
      [0.3, { up: 0, fwd: 0.48, pitch: 0.1, ...left({ sy: 0.18, sx: -0.1, ey: -0.6, ex: 0, wy: -0.5, wx: 0.12 }), ...right({ sy: 0.22, sx: -0.24, ey: -0.6, ex: 0, wy: -0.5, wx: 0.12 }), gL: -0.04, gR: -0.04, ...tail(0.6, 0.5, 0.5, 0.55, 0.55, 0.4) }, 'in'],
      [0.95, null],
    ],
    strike(m, { g, s, x, y, z, yaw, marks: [q], sfx, shake }) {
      const hit = kit.blastAt('pincers', x, z, yaw);
      for (const k of [-1, 1]) edge(g, L, x + sin(yaw) * 1.4, y + 1.3 + k * 0.16, z + cos(yaw) * 1.4, yaw + k * 0.55, s.r + 1.6, { sweep: 1.5, thick: 1.2, life: 0.24 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.45, light: 3 });
      for (const t of [0, 0.3]) later(g, t, () => {
        g.vfx.sparks(hit.x + sin(yaw) * 1.4, y + 1.2, hit.z + cos(yaw) * 1.4, [0xffffff, 0xc8daf4, L.hue], 22, 7, 0.09, 0.42, 7, 2);
        sfx(2300, 0.1, 'square', 0.07, -1500);
        sfx(1500, 0.14, 'sawtooth', 0.05, -900);
      });
      thud(g, 70, 420, 0.16);
      shake(0.44);
    },
  },
  // Nose on the floor and the tail straight up over it, the star swelling; then it whips across, and lets three jets go.
  venomfan: {
    rows: [
      [-1.1, null],
      [-0.6, { up: 0.06, fwd: 0.1, pitch: 0.18, ...pair({ sy: 0.6, sx: 0.04, ey: -1.2, ex: 0, wy: -0.5, wx: -0.02 }), gL: 0.1, gR: 0.1, ...tail(1.36, 0.06, 0.02, 0.02, 0.02, 0.05), ...bend(0.08) }],
      [-0.14, { up: 0.1, fwd: 0.06, pitch: 0.27, ...pair({ sy: 0.52, sx: -0.02, ey: -1.3, ex: 0, wy: -0.5, wx: -0.04 }), gL: 0, gR: 0, ...tail(1.2, 0, -0.06, -0.08, -0.1, -0.1), ...bend(-0.5, -0.12, -0.12, -0.1) }],
      [0, { up: 0.08, fwd: 0.22, pitch: 0.14, ...pair({ sy: 0.8, sx: 0.06, ey: -1.1, ex: 0, wy: -0.3, wx: 0 }), gL: 0.2, gR: 0.2, ...tail(1.3, 0.95, 0.7, 0.3, 0.02, 0), ...bend(-0.62) }, 'in'],
      [0.24, { up: 0.08, fwd: 0.24, pitch: 0.14, ...pair({ sy: 0.8, sx: 0.06, ey: -1.1, ex: 0, wy: -0.3, wx: 0 }), gL: 0.2, gR: 0.2, ...tail(1.3, 0.95, 0.72, 0.32, 0.04, 0.05), ...bend(0.62) }],
      [0.6, { up: 0.08, fwd: 0.18, pitch: 0.12, ...pair({ sy: 0.85, sx: 0.02, ey: -1.1, ex: 0, wy: -0.3, wx: 0 }), gL: 0.2, gR: 0.2, ...tail(1.2, 0.8, 0.66, 0.4, 0.2, 0.2), ...bend(0.5) }],
      [1.2, null],
    ],
    live(m, i) {
      if (i.hit) return;
      const p = point(m);
      gather(m, L, p, { rate: 46, r: 2.4, size: 0.12, key: 'fill' });
      drip(m, L, p, { rate: 20, r: 0.3, size: 0.12, key: 'over' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, point: on, sfx, shake }) {
      // The tail comes across from its right to its left, and lets go down each lane as it passes it.
      lines.forEach((a, i) => later(g, 0.01 + i * 0.08, () => {
        const from = on(1.7, 1.45, (1 - i) * 1.4);
        beam(g, L, from, { x: x + sin(a) * s.l, y: y + 0.4, z: z + cos(a) * s.l }, 1.1, 0.34);
        lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.22, k: 0.8, step: 2.6 });
        g.vfx.flash(from.x, from.y, from.z, L.hue, 4, 0.2, 12);
        sfx(520 - i * 60, 0.5, 'sawtooth', 0.08, -330);
      }));
      edge(g, L, x, y + 2.9, z, yaw, 4.4, { sweep: 1.5, thick: 0.8, life: 0.3 });
      // What it leaves on the floor goes on working at it.
      lines.forEach((a, i) => { for (const d of [5, 9, 13]) later(g, 0.4 + i * 0.08 + d * 0.02, () => rise(m, L, { x: x + sin(a) * d, y: y + 0.05, z: z + cos(a) * d }, { rate: 900, r: 1, up: 1.4, key: `fume${i}${d}` })); });
      thud(g, 60, 200, 0.18);
      shake(0.5);
    },
  },
  // Down through the floor, tail last, and along under it with only the star showing. Where the star stops, it comes up.
  underfloor: {
    rows: [
      [-1.25, null],
      [-1.02, { up: 0.1, fwd: 0.08, pitch: 0.34, ...pair({ sy: 0.5, sx: 0.5, ey: -0.6, ex: 0.2, wy: -0.2, wx: 0.2 }), gL: 0.4, gR: 0.4, ...tail(1.2, 0.1, 0.05, 0, 0, 0) }],
      [GONE, { sink: DEEP, pitch: 0, ...pair({ sy: 1.3, sx: 0.3, ey: -0.5, wy: 0 }), gL: 0.2, gR: 0.2, ...tail(1.57, 0, 0, 0, 0, 0) }],
      [THERE, { sink: DEEP, pitch: 0, ...pair({ sy: 0.6, sx: -0.6, ey: -0.6, wy: 0 }), gL: 0.6, gR: 0.6, ...tail(1.57, 0, 0, 0, 0, 0) }],
      [-0.12, { sink: -5.4, pitch: -0.5, ...pair({ sy: 0.4, sx: -0.9, ey: -0.3, wy: 0 }), gL: 0.9, gR: 0.9, ...tail(0.5, 0, 0, 0, 0, 0) }],
      [0, { sink: 0.5, pitch: -0.62, ...pair({ sy: 0.7, sx: -0.9, ey: -0.3, ex: -0.2, wy: 0.1, wx: 0.2 }), gL: 1.1, gR: 1.1, ...tail(0.1, 0.1, 0.2, 0.2, 0.2, 0.2), ...feet([0, 1, 2, 3], { up: 0.5, out: -0.1, fwd: 0.2 }) }, 'in'],
      [0.12, { sink: 0.62, pitch: -0.4, ...pair({ sy: 1, sx: -0.8, ey: -0.4, ex: -0.1, wy: 0.1, wx: 0.2 }), gL: 1.1, gR: 1.1, ...tail(0.5, 0.2, 0.3, 0.3, 0.3, 0.3), ...feet(ALL, { up: 0.3, out: 0.06 }) }, 'out'],
      [0.3, { sink: 0, up: -0.16, pitch: 0.08, ...pair({ sy: 1.4, sx: -0.12, ey: -0.6, wy: 0.05, wx: 0.05 }), gL: 0.5, gR: 0.5, ...tail(0.7, 0.4, 0.5, 0.6, 0.7, 0.5), ...feet(ALL, { out: 0.12 }) }, 'in'],
      [0.62, { up: -0.04, pitch: 0.04, ...pair({ sy: 1.35, sx: -0.2, ey: -0.8, wy: 0, wx: 0.08 }), gL: 0.5, gR: 0.5, ...feet(ALL, { out: 0.06 }) }],
      [1.15, null],
    ],
    shape(T, s, i, m) {
      if (s < GONE) return;
      const w = m.windAt || m;
      const left = max(0, surfacing(m) - ((m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw)));
      T.go += ((left * along(s)) / B.scale) * (1 - smooth((s - SK.underfloor.strike) / 0.3));
    },
    stage(put, s, { m }) {
      // The flags it lifts as it goes by under them, and the hole it comes up out of.
      const w = m.windAt || m;
      const far = surfacing(m);
      const gone = 1 - smooth((s - 0.8) / 0.5);
      const flags = (key, d, since, size, turn) => {
        const k = min(1, since / 0.12) * gone;
        if (since > 0 && k > 0.02) put(key, heavedFloor, w.x + sin(w.yaw) * d, m.y - (1 - k) * 0.5, w.z + cos(w.yaw) * d, { ry: turn, s: size, sy: size * k });
      };
      flags('dive', 1.2, s + 0.98, 1.5, 0.4);
      const n = max(1, Math.round(far / 1.7));
      for (let k = 1; k < n; k++) {
        const d = 1.2 + ((far - 1.2) * k) / n;
        flags(`run${k}`, d, along(s) * far - d + 0.5, 0.72 + (k % 2) * 0.12, k * 1.7);
      }
      flags('burst', far, s + 0.05, 2.5, 1.1);
    },
    live(m, i) {
      if (i.hit || i.at < -1.02) return;
      const d = max(1.2, along(i.at) * surfacing(m));
      const p = { x: m.x + sin(m.yaw) * d, y: m.y + 0.1, z: m.z + cos(m.yaw) * d };
      rise(m, { ...L, hi: L.dust, deep: 0x222b48 }, p, { rate: 90, r: 1.1, up: 3.4, size: 0.16, life: 0.6, g: 9, key: 'grit' });
      if (i.at > THERE) gather(m, L, p, { rate: 60, r: SK.underfloor.r, key: 'under' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      const d = surfacing(m);
      const w = m.windAt || m;
      const p = { x: w.x + sin(w.yaw) * d, z: w.z + cos(w.yaw) * d };
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1, light: 6 });
      crater(g, p.x, y, p.z, q.r * 0.9, { chips: [0x36425f, 0x515f7e, 0x1c2a5e], dust: L.dust, hot: L.hue });
      shock(g, q.x, y + 0.05, q.z, L.hi, q.r * 1.35);
      scatter(g, p.x, y + 0.6, p.z, [L.hi, L.hue, 0x74839f], 34, 7, 0.17, 1.1, 10, 7);
      later(g, 0.3, () => { thud(g, 44, 120, 0.2); g.fx.dust(p.x, y, p.z, 12, 4, L.dust); shake(0.4); });
      thud(g, 32, 190, 0.28);
      sfx(130, 0.9, 'sawtooth', 0.14, 160);
      shake(0.85);
    },
  },
  // Down low with its claws folded and the tail laid out along the floor to one side; then all the way round.
  tailsweep: {
    rows: [
      [-1.0, null],
      [-0.56, { up: -0.06, turn: -0.2, ...pair({ sy: 0.7, sx: 0, ey: -1.7, ex: 0, wy: -0.7, wx: 0.1 }), gL: 0, gR: 0, ...tail(0.12, 0.02, 0.02, 0.04, 0.06, 0.1), ...bend(-0.5, -0.2, -0.2, -0.18) }],
      [-0.15, { up: -0.12, spin: -0.4, turn: -0.3, roll: -0.05, ...pair({ sy: 0.6, sx: 0.02, ey: -1.85, ex: 0, wy: -0.8, wx: 0.1 }), gL: 0, gR: 0, ...tail(0.08, 0, 0.02, 0.04, 0.06, 0.1), ...bend(-0.85, -0.34, -0.3, -0.26) }],
      [0, { up: -0.1, spin: 1.5, turn: 0.1, roll: 0.09, ...pair({ sy: 0.7, sx: 0, ey: -1.8, ex: 0, wy: -0.8, wx: 0.1 }), gL: 0, gR: 0, ...tail(0.1, 0.03, 0.02, 0.02, 0.02, 0), ...bend(-0.34, -0.1, -0.08, -0.05) }],
      [0.2, { up: -0.1, spin: 4.5, turn: 0.1, roll: 0.09, ...pair({ sy: 0.7, sx: 0, ey: -1.8, ex: 0, wy: -0.8, wx: 0.1 }), gL: 0, gR: 0, ...tail(0.1, 0.03, 0.02, 0.02, 0.02, 0), ...bend(-0.24, -0.08, -0.06, -0.04) }],
      [0.36, { up: -0.08, spin: TAU, turn: 0.12, ...pair({ sy: 0.8, sx: -0.1, ey: -1.6, ex: 0, wy: -0.6, wx: 0.1 }), gL: 0.1, gR: 0.1, ...tail(0.16, 0.05, 0.05, 0.05, 0.05, 0), ...bend(0.3, 0.16, 0.16, 0.12) }, 'out'],
      [0.56, { up: -0.04, spin: TAU, turn: 0.04, ...pair({ sy: 0.9, sx: -0.2, ey: -1.5, ex: 0, wy: -0.4, wx: 0.1 }), gL: 0.2, gR: 0.2, ...tail(0.4, 0.25, 0.3, 0.3, 0.3, 0.2), ...bend(0.16, 0.06, 0.06, 0.04) }],
      [1.1, null],
    ],
    shape(T, s) {
      // It runs round on its toes.
      const k = clamp((s + 0.15) / 0.06, 0, 1) * clamp((0.4 - s) / 0.08, 0, 1);
      for (const j of ALL) T[`u${j}`] += max(0, sin(s * 46 + (((j >> 1) + j) % 2) * PI)) * 0.2 * k;
    },
    live(m, i) {
      const p = point(m);
      if (i.wind) drip(m, L, { ...p, y: p.y + 0.3 }, { rate: 30, r: 0.5, key: 'lash' });
      else if (i.at < 0.4) rise(m, L, { ...p, y: m.y + 0.1 }, { rate: 190, r: 0.8, up: 2.4, size: 0.12, g: 5, key: 'lash' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.26, n: 12, k: 0.45 });
      edge(g, L, x, y + 1.1, z, yaw + 0.4, s.r * 0.96, { sweep: 5.6, thick: 1.8, life: 0.36 });
      edge(g, L, x, y + 0.7, z, yaw + 2.6, s.r * 0.7, { sweep: 4.4, thick: 1, life: 0.3 });
      sfx(210, 0.5, 'sawtooth', 0.14, 220);
      later(g, 0.1, () => tone(g, 900, 0.36, 'triangle', 0.07, -600));
      thud(g, 56, 150, 0.18);
      shake(0.56);
    },
  },
};

/** What on it turns, works and shines. */
function extra(p, i, m) {
  const wound = i.atk && i.at < 0 ? clamp(1 + i.at / 1.1, 0, 1) : 0;
  const swell = i.atk === 'venomfan' ? wound * 0.75 : i.atk === 'sting' ? wound * 0.35 : 0;
  const out = i.dead ? smooth((i.u - 1.05) / 0.5) : 0;
  const star = p.joint.star;
  star.rotation.z = i.t * (1.1 + wound * 4);
  star.scale.setScalar(max(0.001, (1 + swell + sin(i.t * 2.3) * 0.04 + (i.enraged ? 0.14 : 0)) * (1 - out)));
  const chew = i.dead ? 0.1 : 0.12 + abs(sin(i.t * 2.6)) * 0.16 + wound * 0.24;
  p.joint.fangL.rotation.y = chew;
  p.joint.fangR.rotation.y = -chew;
  p.joint.fangL.rotation.x = p.joint.fangR.rotation.x = 0.1 + sin(i.t * 2.6) * 0.08;
  // The sky on its back brightens as it winds up, and goes out with it.
  m.model.glow?.color.setScalar(max(0.12, (0.9 + sin(i.t * 1.7) * 0.06 + wound * 0.16) * (1 - out * 0.88)));
}

const fall = {
  rows: [
    [0, null],
    [0.32, { up: 0.26, fwd: -0.14, pitch: -0.36, ...pair({ sy: 1, sx: -0.95, ey: -0.4, ex: -0.1, wy: 0.1, wx: 0.1 }), gL: 1.1, gR: 1, ...tail(1.3, 0.1, -0.05, -0.1, -0.1, -0.2), ...bend(-0.4, -0.1, -0.1, -0.1), ...feet([0, 1], { up: 0.4 }) }],
    [0.72, { up: 0.1, pitch: -0.08, roll: 0.14, ...left({ sy: 1.2, sx: -0.4, ey: -0.7, wy: 0.1 }), ...right({ sy: 1.1, sx: -0.7, ey: -0.5, wy: 0.1 }), gL: 0.6, gR: 0.9, ...tail(1.25, 0.1, 0.1, 0.05, 0, 0), ...bend(0.7, 0.2, 0.2, 0.1), ...feet(ALL, { out: 0.08 }) }],
    [1.1, { up: -0.35, pitch: 0.03, roll: 0.09, ...left({ sy: 1.25, sx: -0.2, ey: -0.7, wy: 0.1, wx: 0.08 }), ...right({ sy: 1.05, sx: -0.36, ey: -0.55, wy: 0, wx: 0.1 }), gL: 0.3, gR: 0.5, ...tail(0.04, 0, 0, 0.02, 0.02, 0.05), ...bend(1.0, 0.5, 0.45, 0.4, 0.3), ...feet(ALL, { out: 0.3 }) }, 'in'],
    [1.26, { up: -0.28, pitch: 0.0, roll: 0.05, ...left({ sy: 1.25, sx: -0.26, ey: -0.7, wy: 0.1, wx: 0.1 }), ...right({ sy: 1.05, sx: -0.44, ey: -0.55, wy: 0, wx: 0.12 }), gL: 0.3, gR: 0.5, ...tail(0.06, 0.02, 0, 0.02, 0.02, 0.02), ...bend(1.05, 0.52, 0.48, 0.42, 0.3), ...feet(ALL, { out: 0.28 }) }, 'out'],
    [1.5, { up: -0.35, pitch: 0.04, roll: 0.1, curl: 0.16, ...left({ sy: 1.3, sx: -0.2, ey: -0.8, wy: 0.1, wx: 0.08 }), ...right({ sy: 1.1, sx: -0.36, ey: -0.6, wy: 0, wx: 0.1 }), gL: 0.14, gR: 0.2, ...tail(0.04, 0, 0, 0.02, 0.02, 0.05), ...bend(1.08, 0.55, 0.52, 0.46, 0.34), ...feet(ALL, { out: 0.2 }) }],
  ],
  beats: [
    [0.08, (g, m, { sfx }) => { sfx(900, 0.9, 'sawtooth', 0.1, -640); }],
    [1.08, (g, m, { sfx }) => {
      shock(g, m.x, m.y + 0.05, m.z, L.hue, 5.4);
      for (let k = 0; k < 6; k++) g.fx.dust(m.x + sin(k * 1.05) * 2.6, m.y, m.z + cos(k * 1.05) * 2.6, 4, 2.2, L.dust);
      sfx(48, 0.7, 'square', 0.2, -16);
      g.shake(0.55);
    }],
    // The star goes out, all at once.
    [1.5, (g, m, { sfx }) => {
      const p = point(m);
      scatter(g, p.x, p.y + 0.3, p.z, [L.hi, L.hue, 0xffffff], 40, 5, 0.12, 1.3, 1.5, 3);
      g.vfx.flash(p.x, p.y + 0.6, p.z, L.hue, 6, 0.4, 14);
      g.vfx.ring(p.x, p.y + 0.3, p.z, { color: L.hi, r0: 0.3, r1: 3.4, life: 0.6, thick: 0.2 });
      chime(g, 420, 0.1, 4);
      sfx(1200, 0.8, 'triangle', 0.08, -900);
    }],
  ],
};

export default makeGrand('midnightsting', {
  look: L,
  height: 3.7,
  flare: [0.34, 0.16, 0.62],
  rageText: 'SKATHRIX WANTS YOU TO LOOK UP',
  head: { fwd: 0.95, up: 0.8 },
  build: buildMidnightSting,
  body: manyBody({
    type: 'midnightsting', kit, rage, scale: B.scale, dust: L.dust,
    joints, stand: STAND, moves, fall, extra,
    walk: { stride: 0.62, lift: 0.17, wide: 1.6, bob: 0.02, roll: 0.02, twist: 0.045, fast: 28 },
    // The end of a tail is behind the rest of it.
    leads: { t0: 0.05, t1: 0.04, t2: 0.03, t3: 0.02, t4: 0.01, t5: 0, q0: 0, gL: 0, gR: 0 },
    idle(T, t, { ctx }) {
      T.q0 += sin(t * 0.7) * 0.12;
      T.q2 += sin(t * 0.7 - 0.7) * 0.1;
      T.t1 += sin(t * 0.9) * 0.05;
      T.t4 += sin(t * 0.9 - 1) * 0.08;
      T.gL += max(0, sin(t * 1.3)) * 0.2;
      T.gR += max(0, sin(t * 1.3 + 2)) * 0.24;
      T.sLx += sin(t * 0.8) * 0.04;
      T.sRx += sin(t * 0.8 + 1.4) * 0.04;
      T.turn += clamp(ctx.lookSm || 0, -0.6, 0.6) * 0.2;
    },
  }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { sting: [340, 0.7, 'triangle'], pincers: [700, 0.4, 'square'], venomfan: [230, 1, 'sawtooth'], underfloor: [58, 1.1, 'sawtooth'], tailsweep: [150, 0.8, 'triangle'] },
  live(m, i) {
    // A bead gathers at the point of the sting, and falls.
    drip(m, L, point(m), { rate: i.enraged ? 7 : 2.4, r: 0.04, size: 0.1, key: 'venom' });
    if (i.enraged) rise(m, L, i.point(-0.3, 0.9), { rate: 9, r: 1.3, up: 1, size: 0.08, life: 1, key: 'sky' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
