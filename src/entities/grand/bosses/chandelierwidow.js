import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { makeGrand } from '../brain.js';
import { SPINNER, broodling, buildChandelierWidow, hallLight, thread } from '../widowForm.js';
import { ALL, feet, manyBody } from '../manyLegs.js';
import { LOOKS, beam, boom, chime, drip, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { crater, shock } from '../../impactFx.js';

/**
 * Veshkara, the Chandelier Widow (src/data/grandBosses.js; her body is widowForm.js). She rears and comes down on you to
 * kiss; stands up on her points, brings her back round under her until the hourglass looks at you, and throws three
 * lines of burning web; goes up on a thread and comes down on all eight needles at once; and puts her nose to the floor
 * and her back to the ceiling and lets her brood down with their candles lit. When she draws her legs in and looks up,
 * look up.
 */
const L = LOOKS.candle;
const B = GRAND_BOSSES.chandelierwidow;
const SK = B.skills;
const { kit, rage } = GRAND_KITS.chandelierwidow;
const { sin, cos, abs, hypot, max, min, PI } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };

const joints = [
  // Her back tips up over her (above 0) or round under her (below 0); her crown nods forward (above 0) and leans.
  ['bx', 'back', 'x', 1], ['by', 'back', 'y', 1], ['cx', 'crown', 'x', 1], ['cz', 'crown', 'z', 1],
  ['jaw', 'jawL', 'z', 1], ['jaw', 'jawR', 'z', -1], ['jx', 'jawL', 'x', 1], ['jx', 'jawR', 'x', 1], ['fx', 'fangL', 'x', 1], ['fx', 'fangR', 'x', 1],
  ['px', 'palpL', 'x', 1], ['px', 'palpR', 'x', 1], ['py', 'palpL', 'y', 1], ['py', 'palpR', 'y', -1],
];
const STAND = { up: 0.05, bx: 0.16, jaw: 0.04, px: 0.1, py: 0.06 };

/** Her feet at rest: [across, ahead] in metres, as widowForm.js puts them down. */
const FEET = [[22, 33], [36, 15.4], [36, -8], [25, -30]].flatMap(([x, z]) => [[x, z], [-x, z]]).map((p) => p.map((v) => v * 0.05));
/** A foot put down at an angle from straight ahead (her left counts up), `d` metres out: its part of a pose. */
function plant(j, a, d, up = 0) {
  const [rx, rz] = FEET[j];
  const out = (sin(a) * d) / rx;
  return { [`o${j}`]: (out - 1) * hypot(rx, rz), [`f${j}`]: cos(a) * d - rz * out, [`u${j}`]: up };
}
/** All eight, an eighth of a turn apart. */
const star = (d, up = 0) => Object.assign({}, ...ALL.map((j) => plant(j, (j % 2 ? -1 : 1) * ((j >> 1) + 0.5) * (PI / 4), d, up)));

const at = new THREE.Vector3();
/** Where her thread comes out of her. */
function spinner(m) {
  const node = m.model.parts.joint.back;
  node.updateWorldMatrix(true, false);
  node.localToWorld(at.set(...SPINNER));
  return { x: at.x, y: at.y, z: at.z };
}

const FALL = 0.34;
const CEILING = 9.5;
const moves = {
  // Up on her back four with the front four spread and her fangs out; and down on top of whoever it is.
  kiss: {
    rows: [
      [-0.8, null],
      [-0.44, { up: 0.28, fwd: -0.3, pitch: -0.42, bx: -0.18, jaw: 0.35, jx: -0.3, fx: -0.7, px: -0.7, py: 0.5, cx: 0.16, ...feet([0, 1], { up: 1.0, fwd: 0.1, out: 0.1 }), ...feet([2, 3], { up: 0.7, out: 0 }) }],
      [-0.13, { up: 0.4, fwd: -0.4, pitch: -0.56, bx: -0.3, jaw: 0.5, jx: -0.4, fx: -0.95, px: -0.9, py: 0.7, cx: 0.24, ...feet([0, 1], { up: 1.45, fwd: -0.1, out: 0.24 }), ...feet([2, 3], { up: 1.05, out: 0.12 }) }],
      [0, { go: 0.2, up: 0.1, fwd: 0.86, pitch: 0.42, bx: 0.5, jaw: 0, jx: 0.2, fx: 0.3, px: 0.3, cx: -0.2, ...feet([0, 1], { fwd: 0.72, out: 0.02 }), ...feet([2, 3], { fwd: 0.6 }) }, 'in'],
      [0.09, { go: 0.2, up: 0.02, fwd: 0.94, pitch: 0.48, bx: 0.56, jaw: 0, jx: 0.26, fx: 0.42, px: 0.3, cx: -0.26, ...feet([0, 1], { fwd: 0.72, out: 0.02 }), ...feet([2, 3], { fwd: 0.6 }) }, 'out'],
      [0.36, { go: 0.2, up: 0.06, fwd: 0.88, pitch: 0.42, bx: 0.46, jaw: 0.04, jx: 0.2, fx: 0.3, px: 0.3, cx: -0.14, ...feet([0, 1], { fwd: 0.72, out: 0.02 }), ...feet([2, 3], { fwd: 0.6 }) }],
      [0.95, null],
    ],
    live(m, i) {
      if (i.wind) drip(m, LOOKS.blood, i.point(0.7, 1.2), { rate: 24, r: 0.3, size: 0.1, key: 'lips' });
    },
    strike(m, { g, y, yaw, marks: [q], point, sfx, shake }) {
      const lips = point(1.85, 0.3);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.55, light: 4 });
      // Two red marks, side by side.
      for (const k of [-1, 1]) {
        const [x, z] = [lips.x + cos(yaw) * k * 0.42, lips.z - sin(yaw) * k * 0.42];
        g.vfx.ring(x, y + 0.14, z, { color: 0xff4a58, r0: 0.1, r1: 1.1, life: 0.55, thick: 0.4 });
        scatter(g, x, y + 0.4, z, [LOOKS.blood.hi, LOOKS.blood.hue], 12, 3.6, 0.11, 0.8, 9, 3.4);
      }
      for (const k of [-1, 1]) for (const d of [1.5, 0.7]) {
        const p = point(d + 0.9, 0, k * (2 - d * 0.6));
        g.vfx.crack(p.x, p.z, 0.9, { life: 3 });
        g.vfx.debris(p.x, y + 0.1, p.z, { color: LOOKS.stone.chips, count: 5, speed: 3, up: 3.6, size: [0.06, 0.16], life: 1.6 });
      }
      thud(g, 62, 380, 0.2);
      sfx(1250, 0.18, 'triangle', 0.1, -700);
      shake(0.5);
    },
  },
  // Up on her points, her back brought round between her legs until the hourglass looks ahead; three threads, alight.
  castweb: {
    rows: [
      [-1.05, null],
      [-0.55, { up: 0.86, fwd: -0.1, pitch: -0.1, bx: -1.5, gather: 0.1, jaw: 0.1, px: -0.4, cx: 0.06, ...feet([0, 1], { up: 0.5, fwd: -0.4, out: 0.1 }) }],
      [-0.13, { up: 0.94, fwd: -0.26, pitch: -0.2, bx: -1.78, gather: 0.14, jaw: 0.14, px: -0.7, cx: 0.14, ...feet([0, 1], { up: 0.95, fwd: -0.7, out: 0.24 }) }],
      [0, { up: 0.76, fwd: 0.22, pitch: 0.12, bx: -2.3, gather: 0.04, jaw: 0, px: 0.3, cx: -0.12, ...feet([0, 1], { up: 0.5, fwd: 0.6, out: -0.3 }) }, 'in'],
      [0.14, { up: 0.74, fwd: 0.28, pitch: 0.16, bx: -2.38, gather: 0.04, jaw: 0, px: 0.4, cx: -0.18, ...feet([0, 1], { up: 0.16, fwd: 0.66, out: -0.24 }) }, 'out'],
      [0.6, { up: 0.76, fwd: 0.16, pitch: 0.06, bx: -2.2, gather: 0.04, px: 0.2, cx: -0.06, ...feet([0, 1], { fwd: 0.4, out: -0.1 }) }],
      [1.25, null],
    ],
    live(m, i) {
      if (i.wind) gather(m, L, spinner(m), { rate: 34, r: 1.8, size: 0.1, key: 'spin' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const from = spinner(m);
      lines.forEach((a, i) => later(g, i * 0.035, () => {
        const far = { x: x + sin(a) * s.l, y: y + 0.14, z: z + cos(a) * s.l };
        // The thread first, and then the fire along it.
        beam(g, LOOKS.silk, from, far, 0.34, 0.5);
        for (const k of [-1, 1]) g.vfx.streak(from, { x: far.x + cos(a) * k * s.w * 0.42, y: far.y, z: far.z - sin(a) * k * s.w * 0.42 }, { color: LOOKS.silk.hue, width: 0.12, life: 0.6 });
        for (let d = 3; d < s.l; d += 2.5) {
          const [px, pz] = [x + sin(a) * d, z + cos(a) * d];
          g.vfx.streak({ x: px + cos(a) * s.w * 0.45, y: y + 0.12, z: pz - sin(a) * s.w * 0.45 }, { x: px - cos(a) * s.w * 0.45, y: y + 0.12, z: pz + sin(a) * s.w * 0.45 }, { color: LOOKS.silk.hue, width: 0.1, life: 0.6 });
        }
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.3, k: 0.6, step: 2.5, tear: false });
        sfx(1500 - i * 180, 0.3, 'triangle', 0.07, -900);
      }));
      thud(g, 90, 300, 0.12);
      later(g, 0.12, () => tone(g, 160, 0.8, 'sawtooth', 0.08, 90));
      shake(0.42);
    },
  },
  // Low, with her legs drawn in and her face turned up, and her own candles down to a blue bead. It lands.
  chandelier: {
    rows: [
      [-1.35, null],
      [-0.9, { up: -0.12, gather: 0.36, pitch: -0.26, bx: 0.06, cx: -0.12, px: -0.8, py: 0.2, ...feet([0, 1], { fwd: -0.3 }) }],
      [-0.14, { up: -0.2, gather: 0.5, pitch: -0.42, bx: 0.0, cx: -0.18, px: -1.0, py: 0.2, ...feet([0, 1], { fwd: -0.4 }) }],
      [0, { up: -0.24, gather: -0.1, pitch: 0.1, bx: 0.3, cx: 0.2, px: 0.2, py: 0.3, ...feet([0, 1], { out: 0.1 }) }, 'in'],
      [0.12, { up: -0.3, gather: -0.12, pitch: 0.12, bx: 0.36, cx: 0.28, px: 0.2, py: 0.3 }, 'out'],
      [0.55, { up: -0.2, gather: -0.08, pitch: 0.06, bx: 0.24, cx: 0.08, px: 0.1, py: 0.2 }],
      [1.2, null],
    ],
    stage(put, s, { m }) {
      const q = kit.blastAt('chandelier', ...(({ x, z, yaw }) => [x, z, yaw])(s < 0 ? m : m.windAt || m));
      // Let down a little way from the ceiling, swinging; then nobody is holding it.
      const down = smooth((s + 1.15) / 0.6);
      const drop = clamp((s + FALL) / FALL, 0, 1) ** 2;
      const gone = smooth((s - 0.75) / 0.4);
      if (down < 0.02 || gone > 0.98) return;
      const y = m.y + (CEILING - down * 2.4) * (1 - drop);
      const held = 1 - drop;
      const tilt = s > 0 ? 0.16 * smooth(s / 0.1) : 0;
      put('light', hallLight, q.x, y - gone * 1.4, q.z, { s: 3, ry: 0.6 + s * 0.2 * held, rx: sin(s * 3.2) * 0.07 * held + tilt, rz: cos(s * 2.6) * 0.07 * held - tilt * 0.7 });
      if (held > 0.99) put('chain', thread, q.x, y + 5.9, q.z, { s: 1, sx: 5, sz: 5, sy: 9 });
    },
    live(m, i) {
      if (!i.wind) return;
      const q = kit.blastAt('chandelier', m.x, m.z, m.yaw);
      drip(m, { hue: 0xf2e6cc, deep: 0xffc85a }, { x: q.x, y: m.y + 6.4, z: q.z }, { rate: 40, r: 2.8, size: 0.13, key: 'wax' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.3, light: 8 });
      crater(g, q.x, y, q.z, q.r * 0.8, { chips: [0x383440, 0x6e748a, 0xf2e6cc], dust: LOOKS.stone.dust, hot: L.hue });
      shock(g, q.x, y + 0.06, q.z, L.hi, q.r * 1.25);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.3;
        later(g, 0.03 + (k % 3) * 0.04, () => g.vfx.sparks(q.x + sin(a) * 3, y + 0.5, q.z + cos(a) * 3, [0xffffff, 0xd4e2fa, L.hi], 9, 6, 0.1, 0.7, 9, 3));
      }
      thud(g, 34, 520, 0.28);
      chime(g, 1300, 0.1, 5);
      sfx(2400, 0.7, 'triangle', 0.06, -1700);
      shake(0.9);
    },
  },
  // Up off the floor on a thread with her legs folded together over her; and down on the points of all eight.
  eightneedles: {
    still: true,
    rows: [
      [-0.95, null],
      [-0.5, { up: 0.8, spin: PI / 8, gather: 0.3, pitch: 0, bx: -0.5, px: -0.3, ...feet(ALL, { up: 0.9 }) }],
      [-0.13, { up: 1.2, spin: PI / 8, pitch: 0.02, bx: -0.86, px: -0.6, cx: 0.04, ...star(1.5, 2.75) }],
      [0, { up: -0.14, spin: PI / 8, pitch: 0.02, bx: 0.3, px: 0.2, ...star(2.42, -0.2) }, 'in'],
      [0.08, { up: -0.24, spin: PI / 8, pitch: 0.02, bx: 0.36, px: 0.2, cx: 0.1, ...star(2.42, -0.2) }, 'out'],
      [0.5, { up: -0.14, spin: PI / 8, pitch: 0.02, bx: 0.24, px: 0.1, ...star(2.36, 0) }],
      [1.1, null],
    ],
    stage(put, s, { m }) {
      // What she hangs by.
      const k = smooth((s + 0.85) / 0.25) * (1 - smooth((s + 0.12) / 0.06));
      const top = m.model.parts.joint.crown;
      if (k < 0.02) return;
      top.updateWorldMatrix(true, false);
      top.localToWorld(at.set(0, 1.3, 0));
      put('hung', thread, at.x, at.y, at.z, { s: k, sx: 1.6 * k, sz: 1.6 * k, sy: 9 });
    },
    live(m, i) {
      if (i.wind && i.at > -0.5) for (const a of kit.lines('eightneedles', m.yaw)) drip(m, LOOKS.silver, { x: m.x + sin(a) * 2.8, y: m.y + 3.4, z: m.z + cos(a) * 2.8 }, { rate: 7, r: 0.1, key: `point${Math.round(a * 10)}` });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        const d = 2.42 * B.scale;
        const p = { x: x + sin(a) * d, z: z + cos(a) * d };
        lane(g, LOOKS.silver, x, y, z, a, 2.4, s.l, s.w, { secs: 0.16, k: 0.4, step: 3 });
        shock(g, p.x, y + 0.05, p.z, i % 2 ? LOOKS.silver.hue : L.hue, 1.5);
        later(g, 0.02 + (i % 4) * 0.02, () => sfx(1900 + i * 90, 0.1, 'square', 0.035, -1200));
      });
      g.vfx.ring(x, y + 0.12, z, { color: L.hue, r0: 0.6, r1: s.l, life: 0.4, thick: 0.2 });
      g.fx.dust(x, y, z, 14, 5, LOOKS.stone.dust);
      thud(g, 46, 240, 0.24);
      shake(0.7);
    },
  },
  // Nose to the floor and her back straight up; seven threads come down from the ceiling, with a light on each.
  candlebrood: {
    rows: [
      [-1.2, null],
      [-0.72, { up: 0.12, fwd: 0.1, pitch: 0.34, bx: 0.95, by: 0, jaw: 0.1, px: 0.4, cx: -0.16, ...feet([0, 1], { up: 0.4, out: -0.1, fwd: -0.2 }), ...feet([6, 7], { out: -0.14, fwd: 0.16 }) }],
      [-0.14, { up: 0.2, fwd: 0.04, pitch: 0.44, bx: 1.12, by: 0, jaw: 0.14, px: 0.5, cx: -0.22, ...feet([0, 1], { up: 0.8, out: 0, fwd: -0.3 }), ...feet([6, 7], { out: -0.2, fwd: 0.22 }) }],
      [0, { up: -0.1, fwd: 0.26, pitch: 0.16, bx: 0.2, jaw: 0, px: 0, cx: 0.12, ...feet([0, 1], { fwd: 0.3, out: 0.06 }) }, 'in'],
      [0.12, { up: -0.16, fwd: 0.3, pitch: 0.18, bx: 0.06, jaw: 0, px: 0, cx: 0.18, ...feet([0, 1], { fwd: 0.3, out: 0.06 }) }, 'out'],
      [0.55, { up: -0.06, fwd: 0.2, pitch: 0.1, bx: 0.12, cx: 0.04, ...feet([0, 1], { fwd: 0.24 }) }],
      [1.2, null],
    ],
    body(p, s, i) {
      // She drums on the floor for them.
      if (s > -0.7 && s < -0.14) for (const [k, j] of [[0, 0], [1, 1]]) p.joint[`${j ? 'R' : 'L'}0_0`].rotation.z += abs(sin(i.t * 13 + k * PI * 0.5)) * 0.24;
    },
    stage(put, s, { m }) {
      const w = s < 0 ? m : m.windAt || m;
      kit.spots('candlebrood', w.x, w.z, w.yaw).forEach((q, k) => {
        const late = (k % 3) * 0.05;
        const down = smooth((s + 1.02 - late) / 0.62);
        const drop = clamp((s + 0.14) / 0.14, 0, 1) ** 2;
        const y = m.y + (CEILING - down * (CEILING - 2.3 - (k % 2) * 0.5)) * (1 - drop);
        const gone = 1 - smooth((s - 0.12) / 0.14);
        if (s < -1.02 + late || gone < 0.02) return;
        const sway = sin(s * 3 + k * 1.9) * 0.3 * (1 - drop);
        put(`one${k}`, broodling, q.x + sway, y, q.z + sway * 0.6, { ry: k * 1.3 + s * 1.4 * (1 - drop), rz: sway * 0.4, s: 2.2 * gone });
        if (drop < 1) put(`line${k}`, thread, q.x + sway, y + 0.9, q.z + sway * 0.6, { s: 1, sy: CEILING + 4 - y + m.y });
      });
    },
    strike(m, { g, y, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.01 + (i % 3) * 0.05, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i % 3 ? 0 : 5 });
        g.vfx.prism(q.x, y, q.z, { w: 0.9, h: 3.4, color: L.hue, core: L.hi, rise: 0.05, hold: 0.12, fall: 0.3, taper: 0.2, alpha: 0.85 });
        tone(g, 300 + i * 40, 0.4, 'sawtooth', 0.06, -180);
      }));
      thud(g, 58, 200, 0.2);
      sfx(880, 0.6, 'triangle', 0.06, -520);
      shake(0.56);
    },
  },
};

/** Eight flames, her breathing, and the hands she cannot keep still. */
function extra(p, i, m) {
  const { t } = i;
  const wound = i.atk && i.at < 0 ? clamp(1 + i.at / 1.1, 0, 1) : 0;
  // Before the great one falls her own go down to nearly nothing; as it lands they are all up again.
  const low = i.atk === 'chandelier' ? (i.at < 0 ? smooth((i.at + 1.2) / 0.5) : 1 - smooth(i.at / 0.12)) : 0;
  const high = i.atk && i.at >= 0 ? max(0, 1 - i.at / 0.5) : i.atk === 'castweb' ? wound * 0.6 : i.enraged ? 0.35 : 0;
  const swing = i.dead ? 0 : min(1, (i.W.v || 0) * 0.4);
  p.flames.forEach((f, k) => {
    const out = i.dead ? smooth((i.u - 1.05 - k * 0.07) / 0.12) : 0;
    const flick = 1 + sin(t * (9 + k * 0.7) + k * 2.1) * 0.12 + sin(t * 23 + k * 5) * 0.06;
    const tall = max(0.001, flick * (1 - low * 0.78) * (1 + high * 0.55) * (1 - out));
    f.scale.set(max(0.001, (1 - low * 0.45) * (1 + high * 0.16) * (1 - out)), tall, max(0.001, (1 - low * 0.45) * (1 + high * 0.16) * (1 - out)));
    // They lean the way they are left behind.
    f.rotation.x = -swing * 0.35 + sin(t * 3 + k) * 0.05;
    f.rotation.z = sin(t * 2.6 + k * 1.7) * 0.06;
  });
  const back = p.joint.back;
  back.scale.setScalar(1 + (i.dead ? 0 : sin(t * 1.4) * 0.012 + wound * 0.02));
  if (i.dead) {
    // Her crown comes off and goes over on its side in front of her.
    const u = clamp((i.u - 1.1) / 0.5, 0, 1);
    const c = p.joint.crown;
    c.position.set(p.crownAt.x + u * 0.5, p.crownAt.y - u * u * 0.34, p.crownAt.z + u * 1.35);
    c.rotation.x += u * u * 1.5;
    c.rotation.z += u * 0.4;
    p.uncrowned = true;
  } else if (p.uncrowned) {
    p.joint.crown.position.copy(p.crownAt);
    p.uncrowned = false;
  }
}

const fall = {
  rows: [
    [0, null],
    [0.34, { up: 0.42, fwd: -0.2, pitch: -0.5, bx: -0.3, jaw: 0.6, jx: -0.3, fx: -0.9, px: -1, py: 0.6, cx: 0.3, ...feet([0, 1], { up: 1.3, out: 0.2 }), ...feet([2, 3], { up: 0.8 }) }],
    [0.78, { up: 0.24, pitch: -0.12, roll: 0.16, bx: 0.3, jaw: 0.5, px: -0.4, cx: -0.1, cz: -0.2, ...feet([0, 1], { up: 0.3, out: -0.2 }), ...feet([4, 5], { out: 0.2 }) }],
    [1.12, { up: -0.3, pitch: 0.06, roll: 0.12, curl: 0.24, bx: -0.12, jaw: 0.3, px: 0.2, cx: 0.2, cz: -0.2 }, 'in'],
    [1.28, { up: -0.22, pitch: 0.02, roll: 0.08, curl: 0.4, bx: 0, jaw: 0.3, px: 0.1, cx: 0.1, cz: -0.1 }, 'out'],
    [1.95, { up: -0.3, pitch: 0.05, roll: 0.14, curl: 0.96, bx: -0.14, jaw: 0.2, px: 0.5, cx: 0.1, cz: -0.1 }],
  ],
  beats: [
    [0.06, (g, m, { sfx }) => { sfx(1700, 1, 'sawtooth', 0.08, -1200); }],
    [1.08, (g, m, { sfx }) => {
      shock(g, m.x, m.y + 0.05, m.z, L.hue, 5.4);
      for (let k = 0; k < 6; k++) g.fx.dust(m.x + sin(k * 1.05) * 2.8, m.y, m.z + cos(k * 1.05) * 2.8, 4, 2.2, LOOKS.stone.dust);
      sfx(50, 0.7, 'square', 0.2, -18);
      g.shake(0.55);
    }],
    [1.5, (g, m, { bodyPoint }) => {
      const p = bodyPoint(1.7, 0.4, -0.5);
      g.vfx.sparks(p.x, p.y, p.z, [L.hi, L.hue, 0xffffff], 34, 6, 0.09, 0.9, 9, 4);
      for (let k = 0; k < 5; k++) g.vfx.puff(p.x + sin(k * 1.3) * 1.2, p.y + 0.4, p.z + cos(k * 1.3) * 1.2, 0, 1.1, 0, 0xcfc8d4, 0.7, 1.6, { alpha: 0.4, grow: 2.2 });
      thud(g, 70, 900, 0.16);
      chime(g, 1100, 0.09, 4);
    }],
  ],
};

export default makeGrand('chandelierwidow', {
  look: L,
  height: 3.1,
  flare: [0.4, 0.08, 0.1],
  rageText: 'VESHKARA LIGHTS THEM ALL',
  head: { fwd: 0.72, up: 0.66 },
  build: buildChandelierWidow,
  body: manyBody({
    type: 'chandelierwidow', kit, rage, scale: B.scale, dust: LOOKS.stone.dust,
    joints, stand: STAND, moves, fall, extra,
    walk: { stride: 0.78, lift: 0.3, wide: 1.8, bob: 0.03, roll: 0.02, twist: 0.03, fast: 24 },
    leads: { bx: 0.03, cx: -0.04, cz: -0.04, jaw: 0, fx: 0 },
    idle(T, t, { ctx }) {
      T.bx += sin(t * 1.1) * 0.03;
      T.cx += sin(t * 1.3 + 1) * 0.02;
      T.cz += sin(t * 0.9) * 0.025;
      T.px += sin(t * 2.2) * 0.12;
      T.py += sin(t * 1.7) * 0.08;
      T.jaw += max(0, sin(t * 1.9)) * 0.08;
      T.turn += clamp(ctx.lookSm || 0, -0.6, 0.6) * 0.18;
      // One foot at a time, she feels the floor.
      const u = (t * 0.45) % 1;
      const j = Math.floor(t * 0.45) % 4;
      T[`u${j}`] += max(0, sin(u * PI * 3) * (u < 0.34 ? 1 : 0)) * 0.24;
    },
  }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { kiss: [620, 0.6, 'triangle'], castweb: [900, 0.8, 'sawtooth'], chandelier: [110, 1.2, 'triangle'], eightneedles: [1200, 0.6, 'square'], candlebrood: [420, 1, 'triangle'] },
  live(m, i) {
    // Wax off her crown, smoke off her candles.
    drip(m, { hue: 0xf2e6cc, deep: 0xffc85a }, i.point(0.03, 1.95), { rate: i.enraged ? 12 : 5, r: 1.6, size: 0.09, key: 'tallow' });
    if (i.enraged) rise(m, L, i.point(0.03, 2.4), { rate: 16, r: 1.8, up: 1.5, size: 0.09, life: 0.9, key: 'lit' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
