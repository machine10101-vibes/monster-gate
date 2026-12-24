import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { makeGrand } from '../brain.js';
import { PIPE, SPOUT, buildTideCrab } from '../crabForm.js';
import { ALL, feet, left, manyBody, pair, pairJoints, right } from '../manyLegs.js';
import { LOOKS, beam, boom, drip, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { geyser, shock, wave } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';

/**
 * Brachyon, the Tide Engine (src/data/grandBosses.js; its body is crabForm.js): the pump that brought the sea in under the
 * Orrery and never was told to stop. It comes on side-first, as crabs do. What is in reach goes between the gate and the
 * hammer; what is not it runs over sideways; it beats the floor until the sea comes up through it, drops its whole weight
 * and sends the tide out in a ring, and opens its shutters and empties the bilge down the hall.
 */
const L = LOOKS.brine;
const B = GRAND_BOSSES.tidecrab;
const { kit, rage } = GRAND_KITS.tidecrab;
const { sin, cos, abs, min, max, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const joints = [
  ...pairJoints([['s', 'arm', 'y'], ['s', 'arm', 'x'], ['s', 'arm', 'z'], ['e', 'fore', 'y'], ['e', 'fore', 'x'], ['w', 'hand', 'y'], ['w', 'hand', 'x'], ['w', 'hand', 'z']]),
  // How far each claw is open: the gate's inner leaf swings in, the hammer comes up off its anvil.
  ['gL', 'gripL', 'y', -1], ['gR', 'gripR', 'x', -1],
  ['jaw', 'lipL', 'y', 1], ['jaw', 'lipR', 'y', -1],
  ['eyex', 'eyeL', 'x', 1], ['eyex', 'eyeR', 'x', 1], ['eyey', 'eyeL', 'y', 1], ['eyey', 'eyeR', 'y', 1],
  ['hx', 'house', 'x', 1], ['hz', 'house', 'z', 1],
];
/** The gate held across its front like a shield, the hammer cocked over it. */
const STAND = {
  pitch: 0.03, jaw: 0.06,
  ...left({ sy: 1.08, sx: -0.06, ey: -1.42, ex: 0, wy: -0.72, wx: 0.04 }), gL: 0.16,
  ...right({ sy: 1.12, sx: -0.16, ey: -1.4, ex: -0.1, wy: -0.36, wx: -0.16 }), gR: 0.2,
};

const moves = {
  // Up and back with both claws thrown wide; then in from either side until gate meets hammer.
  clamp: {
    rows: [
      [-0.8, null],
      [-0.46, { up: 0.12, fwd: -0.22, pitch: -0.24, jaw: 0.3, eyex: -0.2, ...left({ sy: 1.2, sx: -0.34, ey: -0.35, ex: -0.1, wy: 0.1 }), gL: 0.7, ...right({ sy: 1.2, sx: -0.4, ey: -0.35, ex: -0.1, wy: 0.1 }), gR: 0.5, ...feet([0, 1], { up: 0.1, out: 0.1 }) }],
      [-0.13, { up: 0.16, fwd: -0.3, pitch: -0.32, jaw: 0.45, eyex: -0.26, ...left({ sy: 1.42, sx: -0.4, ey: -0.12, ex: -0.1, wy: 0.24 }), gL: 1.05, ...right({ sy: 1.42, sx: -0.5, ey: -0.12, ex: -0.1, wy: 0.24 }), gR: 0.8, ...feet([0, 1], { up: 0.24, out: 0.16 }) }],
      [0, { up: -0.06, fwd: 0.42, pitch: 0.12, jaw: 0, eyex: 0.1, ...left({ sy: 0.24, sx: -0.12, ey: -0.5, wy: -0.42 }), gL: 0.1, ...right({ sy: 0.24, sx: -0.14, ey: -0.42, wy: -0.4, wx: -0.02 }), gR: 0, ...feet([0, 1], { fwd: 0.12 }) }, 'in'],
      [0.1, { up: -0.1, fwd: 0.46, pitch: 0.15, eyex: 0.14, ...left({ sy: 0.14, sx: -0.1, ey: -0.5, wy: -0.42 }), gL: 0, ...right({ sy: 0.16, sx: -0.12, ey: -0.42, wy: -0.4 }), gR: 0, ...feet([0, 1], { fwd: 0.12 }) }, 'out'],
      [0.42, { up: -0.08, fwd: 0.4, pitch: 0.12, eyex: 0.1, ...left({ sy: 0.2, sx: -0.12, ey: -0.54, wy: -0.42 }), gL: 0.05, ...right({ sy: 0.22, sx: -0.14, ey: -0.46, wy: -0.4 }), gR: 0.06, ...feet([0, 1], { fwd: 0.12 }) }],
      [0.9, null],
    ],
    strike(m, { g, y, marks: [q], point, sfx, shake }) {
      const at = point(2.35, 0.8);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      g.vfx.sparks(at.x, at.y, at.z, [LOOKS.brass.hi, LOOKS.brass.hue, 0xffffff], 30, 8, 0.1, 0.5, 8, 2);
      g.vfx.flash(at.x, at.y + 0.4, at.z, LOOKS.brass.hi, 5, 0.18, 12);
      for (const k of [-1, 1]) wave(g, at.x, y, at.z, Math.atan2(at.x - m.x, at.z - m.z) + k * PI * 0.5, 0.6, q.r, { w: 2.2, color: L.hue, foam: L.hi, secs: 0.16, tall: 0.5 });
      thud(g, 44, 300, 0.24);
      sfx(720, 0.7, 'square', 0.09, -260);
      shake(0.6);
    },
  },
  // Round side-on, its legs bunched under it, the hammer out ahead; and over them, all eight legs going.
  scuttle: {
    rows: [
      [-1.0, null],
      [-0.6, { spin: 1.32, up: -0.12, side: 0.16, roll: -0.12, ...left({ sy: 0.85, sx: 0.1, ey: -1.5, wy: -0.8 }), ...right({ sy: 1.5, sx: -0.5, ey: -0.7, wy: -0.3, wx: -0.2 }), gR: 0.3, eyey: -0.9 }],
      [-0.12, { spin: PI / 2, up: -0.2, side: 0.34, roll: -0.2, ...left({ sy: 0.8, sx: 0.12, ey: -1.6, wy: -0.85 }), ...right({ sy: 1.62, sx: -0.62, ey: -0.9, wy: -0.4, wx: -0.3 }), gR: 0.45, eyey: -1.1, ...feet([1, 3, 5, 7], { out: -0.16 }) }],
      [0, { spin: PI / 2, up: -0.02, side: -0.34, roll: 0.16, ...left({ sy: 0.8, sx: 0.06, ey: -1.5, wy: -0.8 }), ...right({ sy: 1.56, sx: -0.06, ey: -0.12, wy: 0 }), gR: 0, eyey: -1.1 }, 'in'],
      [0.5, { spin: PI / 2, up: 0, side: -0.3, roll: 0.13, ...left({ sy: 0.8, sx: 0.06, ey: -1.5, wy: -0.8 }), ...right({ sy: 1.52, sx: -0.06, ey: -0.1, wy: 0 }), gR: 0, eyey: -1.1 }],
      [0.68, { spin: PI / 2, up: -0.14, side: 0.2, roll: -0.12, ...left({ sy: 1, sx: 0, ey: -1.4, wy: -0.8 }), ...right({ sy: 1.4, sx: 0.05, ey: -0.4, wy: -0.2 }), eyey: -0.6 }, 'out'],
      [1.2, null],
    ],
    live(m, i) {
      if (i.hit) rise(m, L, i.point(0, 0.1), { rate: 60, r: B.scale * 1.7, up: 3.2, size: 0.13, life: 0.6, g: 7, key: 'spray' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      wave(g, x, y, z, yaw, 1.5, s.l, { w: s.w * 0.8, color: L.hue, foam: L.hi, secs: 0.46, tall: 0.8 });
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.46, k: 0.4 });
      thud(g, 46, 120, 0.22);
      for (let k = 0; k < 7; k++) later(g, 0.02 + k * 0.07, () => { sfx(110 + (k % 2) * 40, 0.07, 'square', 0.1, -40); shake(0.16); });
    },
  },
  // Both claws go up over the pump house and come down on the floor like handles; the sea answers.
  blowhole: {
    rows: [
      [-1.2, null],
      [-0.72, { up: 0.02, fwd: -0.14, pitch: -0.12, ...left({ sy: 0.5, sx: -1.15, ey: -0.42, ex: -0.3, wy: -0.1, wx: 0.1 }), gL: 0.3, ...right({ sy: 0.5, sx: -1.15, ey: -0.42, ex: -0.3, wy: -0.1, wx: 0.1 }), gR: 0.3, eyex: -0.3 }],
      [-0.16, { up: 0.06, fwd: -0.2, pitch: -0.2, ...left({ sy: 0.44, sx: -1.42, ey: -0.4, ex: -0.36, wy: -0.1, wx: 0 }), gL: 0.4, ...right({ sy: 0.44, sx: -1.42, ey: -0.4, ex: -0.36, wy: -0.1, wx: 0 }), gR: 0.5, eyex: -0.4 }],
      [0, { up: -0.24, fwd: 0.14, pitch: 0.26, ...left({ sy: 0.52, sx: -0.3, ey: -0.3, ex: 0.02, wy: -0.1, wx: 0.02 }), gL: 0, ...right({ sy: 0.52, sx: -0.32, ey: -0.3, ex: 0.02, wy: -0.1, wx: 0.04 }), gR: 0, eyex: 0.2 }, 'in'],
      [0.5, { up: -0.24, fwd: 0.12, pitch: 0.22, ...left({ sy: 0.52, sx: -0.26, ey: -0.3, ex: 0.02, wy: -0.1, wx: 0.02 }), gL: 0, ...right({ sy: 0.52, sx: -0.28, ey: -0.3, ex: 0.02, wy: -0.1, wx: 0.04 }), gR: 0, eyex: -0.3 }],
      [1.15, null],
    ],
    live(m, i) {
      if (!i.wind) return;
      const u = clamp(1 + i.at / B.skills.blowhole.wind, 0, 1);
      kit.spots('blowhole', m.x, m.z, m.yaw).forEach((q, k) => {
        rise(m, L, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 6 + u * 20, r: q.r * (0.4 + u * 0.5), up: 0.8 + u * 1.8, size: 0.1, key: `well${k}` });
      });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      for (const side of [-1, 1]) {
        const at = point(1.9, 0, side * 1.2);
        shock(g, at.x, y + 0.05, at.z, L.hue, 2.4);
        scatter(g, at.x, y + 0.2, at.z, L.chips, 14, 5, 0.13, 0.8, 9, 4);
      }
      marks.forEach((q, i) => later(g, 0.02 + i * 0.045, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.5, light: i ? 0 : 4 });
        geyser(g, q.x, q.y, q.z, q.r, { color: L.hue, foam: L.hi, tall: 1.7 });
        tone(g, 90 + i * 14, 0.5, 'sawtooth', 0.07, 120);
      }));
      thud(g, 40, 170, 0.24);
      sfx(300, 0.9, 'sawtooth', 0.07, 260);
      shake(0.62);
    },
  },
  // Up on the points of its toes with everything folded in; then it lets go, and lies flat.
  lowtide: {
    rows: [
      [-1.2, null],
      [-0.84, { up: -0.2, gather: 0.08, ...left({ sy: 1.0, sx: 0.1, ey: -1.7, wy: -0.8 }), ...right({ sy: 1.0, sx: 0.1, ey: -1.7, wy: -0.8 }), gL: 0, gR: 0 }],
      [-0.4, { up: 0.42, gather: 0.36, pitch: -0.04, ...left({ sy: 0.7, sx: -0.5, ey: -1.9, wy: -0.8 }), ...right({ sy: 0.7, sx: -0.5, ey: -1.9, wy: -0.8 }), gL: 0, gR: 0, eyex: 0.3 }],
      [-0.12, { up: 0.5, gather: 0.4, pitch: -0.06, ...left({ sy: 0.66, sx: -0.62, ey: -1.95, wy: -0.8 }), ...right({ sy: 0.66, sx: -0.62, ey: -1.95, wy: -0.8 }), gL: 0, gR: 0, eyex: 0.36 }],
      [0, { up: -0.5, ...left({ sy: 1.35, sx: -0.2, ey: -0.1, wy: 0.05 }), ...right({ sy: 1.35, sx: -0.2, ey: -0.1, wy: 0.05 }), gL: 0.9, gR: 0.5, ...feet(ALL, { out: 0.12 }), eyex: -0.2 }, 'in'],
      [0.12, { up: -0.56, ...left({ sy: 1.42, sx: -0.24, ey: -0.06, wy: 0.05 }), ...right({ sy: 1.42, sx: -0.24, ey: -0.06, wy: 0.05 }), gL: 1, gR: 0.4, ...feet(ALL, { out: 0.14 }), eyex: -0.3 }, 'out'],
      [0.56, { up: -0.5, ...left({ sy: 1.38, sx: -0.2, ey: -0.12, wy: 0 }), ...right({ sy: 1.38, sx: -0.2, ey: -0.12, wy: 0 }), gL: 0.8, gR: 0.3, ...feet(ALL, { out: 0.12 }), eyex: -0.1 }],
      [1.2, null],
    ],
    live(m, i) {
      if (i.wind) gather(m, L, i.point(0, 0.2), { rate: 30, r: B.scale * 2.6, size: 0.12, key: 'ebb' });
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.2, n: 14, k: 0.55 });
      for (let k = 0; k < 8; k++) wave(g, x, y, z, (k / 8) * PI * 2, s.r0 * 0.8, s.r, { w: 5, color: L.hue, foam: L.hi, secs: 0.3, tall: 0.75 });
      for (const [a, u, l] of SPOUT) {
        const at = { x: x + (sin(m.yaw) * a + cos(m.yaw) * l) * B.scale, z: z + (cos(m.yaw) * a - sin(m.yaw) * l) * B.scale };
        g.vfx.sparks(at.x, y + u * B.scale * 0.7, at.z, [L.hi, L.hue], 10, 2, 0.11, 0.9, 11, 7);
      }
      thud(g, 34, 84, 0.26);
      sfx(520, 0.8, 'triangle', 0.06, -320);
      shake(0.75);
    },
  },
  // Head down and hind end up, claws laid back out of the way; the shutters fly open and the bilge goes.
  bilgejet: {
    rows: [
      [-1.15, null],
      [-0.66, { up: 0.04, fwd: -0.24, pitch: 0.2, jaw: 0.5, ...left({ sy: 1.9, sx: -0.1, ey: -0.3, wy: 0.1 }), ...right({ sy: 1.9, sx: -0.1, ey: -0.3, wy: 0.1 }), gL: 0.1, gR: 0.1, ...feet([6, 7], { fwd: -0.1 }) }],
      [-0.14, { up: 0.1, fwd: -0.34, pitch: 0.28, jaw: 0.95, ...left({ sy: 2.1, sx: -0.16, ey: -0.2, wy: 0.2 }), ...right({ sy: 2.1, sx: -0.16, ey: -0.2, wy: 0.2 }), gL: 0, gR: 0, ...feet([6, 7], { fwd: -0.12 }) }],
      [0, { up: -0.12, fwd: 0.06, pitch: -0.02, jaw: 1.75, ...left({ sy: 1.72, sx: 0.12, ey: -0.1, wy: 0.3 }), ...right({ sy: 1.72, sx: 0.12, ey: -0.1, wy: 0.3 }), gL: 0.3, gR: 0.2, ...feet([6, 7], { fwd: -0.12 }) }, 'in'],
      [0.12, { up: -0.12, fwd: -0.3, pitch: -0.06, jaw: 1.85, ...left({ sy: 1.62, sx: 0.16, ey: -0.1, wy: 0.3 }), ...right({ sy: 1.62, sx: 0.16, ey: -0.1, wy: 0.3 }), gL: 0.3, gR: 0.2, ...feet([6, 7], { fwd: -0.12 }) }, 'out'],
      [0.78, { up: -0.14, fwd: -0.38, pitch: -0.02, jaw: 1.7, ...left({ sy: 1.66, sx: 0.14, ey: -0.12, wy: 0.3 }), ...right({ sy: 1.66, sx: 0.14, ey: -0.12, wy: 0.3 }), gL: 0.2, gR: 0.2, ...feet([6, 7], { fwd: -0.12 }) }],
      [1.35, null],
    ],
    body(p, s) {
      // It shakes on its legs for as long as the bilge is running.
      if (s < 0 || s > 0.8) return;
      p.body.position.y += sin(s * 74) * 0.012;
      p.body.rotation.z += sin(s * 61) * 0.012;
    },
    live(m, i) {
      const mouth = i.point(PIPE[0] + 0.1, PIPE[1]);
      if (i.wind) gather(m, L, mouth, { rate: 40, r: 2.6, key: 'suck' });
      if (!i.hit || i.at > 0.78) return;
      const l = B.skills.bilgejet.l;
      const [s, c] = [sin(m.yaw), cos(m.yaw)];
      for (const { R } of monsterEvents(m, 'jet', 24)) {
        const [a, b] = [(R() - 0.5) * 0.6, (R() - 0.5) * 0.4];
        beam(i.g, L, { x: mouth.x, y: mouth.y + b, z: mouth.z }, { x: m.x + s * l + c * a * 3, y: m.y + 0.4 + b * 2, z: m.z + c * l - s * a * 3 }, 1.5 + R() * 0.7, 0.16);
        const d = 3 + R() * (l - 4);
        i.g.vfx.sparks(m.x + s * d + c * a * 2, m.y + 0.4, m.z + c * d - s * a * 2, [L.hi, L.hue], 6, 3, 0.12, 0.6, 9, 3.5, 0.4);
      }
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const mouth = point(PIPE[0], PIPE[1]);
      lane(g, L, x, y, z, yaw, 2.4, s.l, s.w, { secs: 0.3, k: 0.7 });
      wave(g, x, y, z, yaw, 2.4, s.l, { w: s.w * 1.1, color: L.hue, foam: L.hi, secs: 0.34, tall: 0.9 });
      g.vfx.flash(mouth.x, mouth.y, mouth.z, L.hue, 6, 0.4, 16);
      thud(g, 48, 210, 0.22);
      sfx(240, 0.9, 'sawtooth', 0.12, -90);
      later(g, 0.4, () => shake(0.24));
      shake(0.5);
    },
  },
};

/** What on it turns, pumps and looks about. */
function extra(p, i, m) {
  const E = (m.engine ||= { turn: 0, run: 0, pump: 0 });
  const wound = i.atk && i.at < 0 ? clamp(1 + i.at / 1.2, 0, 1) : 0;
  const want = i.dead ? 0 : i.atk ? (i.at < 0 ? 2 + wound * 13 : 9) : 0.7 + i.W.w * 1.4 + (i.enraged ? 1.6 : 0);
  E.run += (want - E.run) * min(1, i.dt * (i.dead ? 1.3 : 5));
  E.turn += E.run * i.dt;
  E.pump += E.run * i.dt * 1.6;
  p.joint.wheel.rotation.y = E.turn;
  p.home ||= [p.joint.pistonL.position.y, p.joint.pistonR.position.y];
  p.joint.pistonL.position.y = p.home[0] + sin(E.pump) * 0.12 - 0.04;
  p.joint.pistonR.position.y = p.home[1] - sin(E.pump) * 0.12 - 0.04;
  // The lamps go to whoever it is after; the house rattles on its bolts.
  const sway = i.dead ? 0 : 1;
  p.joint.eyeL.rotation.y += i.look * 0.8 - (m.facing || 0) + sin(i.t * 0.9) * 0.08 * sway;
  p.joint.eyeR.rotation.y += i.look * 0.8 - (m.facing || 0) + sin(i.t * 1.1 + 1) * 0.08 * sway;
  p.joint.eyeL.rotation.z = -0.1 + sin(i.t * 1.3) * 0.05 * sway;
  p.joint.eyeR.rotation.z = 0.1 - sin(i.t * 1.3 + 0.7) * 0.05 * sway;
  p.joint.house.rotation.z += sin(E.pump * 2) * 0.004 * min(6, E.run);
  if (i.dead) {
    const k = clamp((i.u - 0.6) / 0.5, 0, 1);
    p.joint.eyeL.rotation.x = 0.7 * k;
    p.joint.eyeR.rotation.x = 0.9 * k;
  }
}

const fall = {
  rows: [
    [0, null],
    [0.35, { up: 0.24, pitch: -0.3, roll: 0.1, ...left({ sy: 0.9, sx: -1.0, ey: -0.6, wy: 0.2 }), ...right({ sy: 0.9, sx: -1.1, ey: -0.6, wy: 0.2 }), gL: 1, gR: 0.8, jaw: 1, ...feet([0, 1], { up: 0.3 }) }],
    [0.8, { up: 0.1, pitch: -0.1, roll: -0.16, ...left({ sy: 1.1, sx: -0.4, ey: -0.5, wy: 0 }), ...right({ sy: 1.1, sx: -0.5, ey: -0.5, wy: 0 }), gL: 0.8, gR: 0.5, jaw: 1.2, ...feet(ALL, { out: 0.12 }) }],
    [1.12, { up: -0.62, pitch: 0.05, roll: 0.07, hx: 0.05, hz: -0.1, ...left({ sy: 1.15, sx: -0.16, ey: -0.2, wy: -0.1, wz: 0.3 }), ...right({ sy: 1.2, sx: -0.22, ey: -0.2, wy: -0.1 }), gL: 0.6, gR: 0.1, jaw: 1.5, ...feet(ALL, { out: 0.34 }) }, 'in'],
    [1.3, { up: -0.56, pitch: 0.03, roll: 0.05, hx: 0.03, hz: -0.07, ...left({ sy: 1.15, sx: -0.24, ey: -0.2, wy: -0.1, wz: 0.3 }), ...right({ sy: 1.2, sx: -0.32, ey: -0.2, wy: -0.1 }), gL: 0.55, gR: 0.1, jaw: 1.4, ...feet(ALL, { out: 0.34 }) }, 'out'],
    [1.5, { up: -0.63, pitch: 0.05, roll: 0.08, hx: 0.06, hz: -0.12, ...left({ sy: 1.15, sx: -0.18, ey: -0.2, wy: -0.1, wz: 0.3 }), ...right({ sy: 1.2, sx: -0.22, ey: -0.2, wy: -0.1 }), gL: 0.5, gR: 0, jaw: 1.5, ...feet(ALL, { out: 0.36 }) }],
  ],
  beats: [
    [0.1, (g, m, { sfx }) => { sfx(260, 1.1, 'sawtooth', 0.12, -200); }],
    [1.1, (g, m, { sfx }) => {
      shock(g, m.x, m.y + 0.05, m.z, L.hue, 6);
      for (let k = 0; k < 6; k++) g.fx.dust(m.x + sin(k * 1.05) * 3, m.y, m.z + cos(k * 1.05) * 3, 4, 2.4, L.dust);
      scatter(g, m.x, m.y + 1, m.z, L.chips, 30, 6, 0.16, 1.1, 10, 4);
      sfx(40, 0.9, 'square', 0.24, -14);
      sfx(520, 0.9, 'square', 0.09, -330);
      g.shake(0.7);
    }],
    // What sea is left in it comes out of every spout.
    [1.5, (g, m) => {
      for (const [a, u, l] of SPOUT) {
        const at = { x: m.x + (sin(m.yaw) * a + cos(m.yaw) * l) * B.scale, z: m.z + (cos(m.yaw) * a - sin(m.yaw) * l) * B.scale };
        geyser(g, at.x, m.y + max(0.2, u * B.scale - 1.4), at.z, 0.8, { color: L.hue, foam: L.hi, tall: 0.5 });
      }
    }],
    [2.0, (g, m, { sfx }) => sfx(66, 0.8, 'triangle', 0.12, -30)],
  ],
};

const strikes = Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike]));

export default makeGrand('tidecrab', {
  look: L,
  height: 2.75,
  flare: [0.12, 0.32, 0.42],
  rageText: 'BRACHYON OPENS EVERY VALVE',
  head: { fwd: PIPE[0], up: PIPE[1] },
  build: buildTideCrab,
  body: manyBody({
    type: 'tidecrab', kit, rage, scale: B.scale, dust: L.dust,
    joints, stand: STAND, moves, fall, extra,
    walk: { stride: 0.62, lift: 0.2, wide: 1.8, bob: 0.03, roll: 0.03, twist: 0.02, face: 0.95, fast: 24 },
    leads: { gL: 0, gR: 0, jaw: 0.03 },
    idle(T, t) {
      // The hammer lifts and settles; the gate works on its hinge; the mouth never stops.
      T.sRx += sin(t * 0.9) * 0.05;
      T.gR += max(0, sin(t * 0.9 + 1)) * 0.14;
      T.gL += max(0, sin(t * 0.6)) * 0.12;
      T.jaw += abs(sin(t * 2.2)) * 0.07;
    },
  }),
  strikes,
  tones: { clamp: [180, 0.6, 'square'], scuttle: [90, 0.8, 'sawtooth'], blowhole: [130, 1, 'sawtooth'], lowtide: [70, 1.1, 'triangle'], bilgejet: [54, 1.1, 'sawtooth'] },
  live(m, i) {
    // It weeps from its spouts, and steams when it is driven.
    SPOUT.forEach(([a, u, l], k) => drip(m, L, i.point(a, u, -l), { rate: i.enraged ? 7 : 3, r: 0.12, key: `spout${k}` }));
    if (i.enraged || i.wind) {
      for (const { R } of monsterEvents(m, 'boil', i.enraged ? 9 : 5)) {
        const at = i.point(-0.1, 2.2);
        i.g.vfx.puff(at.x + (R() - 0.5) * 1.4, at.y, at.z + (R() - 0.5) * 1.4, (R() - 0.5) * 0.6, 1.6 + R(), (R() - 0.5) * 0.6, 0xe6eef4, 0.5 + R() * 0.4, 1.1, { alpha: 0.45, grow: 2.2 });
      }
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
