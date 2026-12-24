import { makeGrand } from '../brain.js';
import { buildSuited } from '../suitRig.js';
import { LOOKS, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { P } from '../track.js';
import { geyser } from '../../impactFx.js';

/**
 * Ser Aldric Vane, the Bleeding Knight: the first of Castle Sangrave's household, on his feet in the gatehouse where he
 * was left (src/data/grandBosses.js). He fights as he prayed, slowly and from the knees up, with the Weeping Oath in both
 * hands: he cuts wide, he runs a man down as he would at the lists, he puts the point in the floor and the floor bleeds,
 * he breaks his oath over his knee and the ring of it knocks a hall down, and he throws what runs off the blade.
 */
const L = LOOKS.blood;
/** Low and square, the sword across him, point to the left and up. */
const STAND = P({ lean: 0.08, twist: 0.12, rx: -0.5, rz: 0.28, re: -0.95, rb: -0.42, rr: 0.1, lx: -0.5, lz: 0.1, le: -0.9, grip: 1, ll: -0.2, lr: 0.22, kl: 0.18, kr: 0.2, crouch: 0.05, hx: 0.04 });

const moves = {
  // The great sword goes back over his right shoulder and comes through at the height of a man's belt.
  redcleave: {
    rows: [
      [-0.85, null],
      [-0.56, P({ lean: -0.06, twist: -0.75, roll: 0.06, rx: -1.5, rz: 0.62, re: -1.25, rb: -2.3, lx: -1.5, le: -0.9, grip: 1, ll: -0.34, lr: 0.3, kl: 0.2, kr: 0.42, crouch: 0.12, hy: 0.5 })],
      [-0.16, P({ lean: -0.1, twist: -0.95, roll: 0.1, rx: -1.75, rz: 0.72, re: -1.3, rb: -2.55, lx: -1.6, le: -0.8, grip: 1, ll: -0.36, lr: 0.34, kl: 0.16, kr: 0.5, crouch: 0.16, hy: 0.6 })],
      [0, P({ lean: 0.34, twist: 0.1, roll: -0.05, rx: -1.2, rz: 0.1, re: -0.35, rb: 0.12, rr: 0.7, lx: -1.25, le: -0.4, grip: 1, ll: -0.62, lr: 0.5, kl: 0.5, kr: 0.3, crouch: 0.2, fwd: 0.14 }), 'in'],
      [0.12, P({ lean: 0.4, twist: 0.95, roll: -0.12, rx: -0.95, rz: -0.55, re: -0.3, rb: 0.42, rr: 1.0, lx: -0.8, lz: 0.4, le: -0.5, grip: 0.9, ll: -0.66, lr: 0.52, kl: 0.55, kr: 0.34, crouch: 0.22, fwd: 0.18, hy: -0.4 }), 'out'],
      [0.36, P({ lean: 0.34, twist: 1.0, roll: -0.12, rx: -0.9, rz: -0.6, re: -0.35, rb: 0.5, rr: 0.9, lx: -0.8, lz: 0.4, le: -0.6, grip: 0.9, ll: -0.6, lr: 0.5, kl: 0.5, kr: 0.34, crouch: 0.2, fwd: 0.16, hy: -0.3 })],
      [0.78, null],
    ],
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.72);
      edge(g, L, at.x, at.y, at.z, yaw, 7.4, { sweep: 2.7, thick: 2.2, life: 0.3 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      thud(g, 52, 240, 0.2);
      later(g, 0.05, () => sfx(1100, 0.16, 'sawtooth', 0.05, -800));
      shake(0.5);
    },
  },
  // The point goes level under his arm and he runs, as he would with a lance.
  tilt: {
    rows: [
      [-0.95, null],
      [-0.6, P({ lean: 0.16, twist: -0.5, rx: 0.42, rz: 0.36, re: -1.5, rb: 0.04, aim: 1, ay: -0.1, lx: -0.75, lz: 0.2, le: -1.2, grip: 1, ll: -0.5, lr: 0.42, kl: 0.5, kr: 0.55, crouch: 0.24, fwd: -0.16, hx: -0.1, hy: 0.35 })],
      [-0.14, P({ lean: 0.24, twist: -0.62, rx: 0.55, rz: 0.36, re: -1.6, rb: 0.06, aim: 1, ay: -0.08, lx: -0.65, lz: 0.2, le: -1.3, grip: 1, ll: -0.55, lr: 0.5, kl: 0.6, kr: 0.62, crouch: 0.3, fwd: -0.22, hx: -0.16, hy: 0.42 })],
      [0, P({ lean: 0.52, twist: 0.34, rx: -0.9, rz: 0.12, re: -0.6, rb: 0.03, aim: 1, lx: -1.0, le: -0.7, grip: 1, crouch: 0.14, fwd: 0.2, hx: -0.4 }), 'in'],
      [0.42, P({ lean: 0.56, twist: 0.4, rx: -1.2, rz: 0.1, re: -0.2, rb: 0.03, aim: 1, lx: -1.2, le: -0.3, grip: 1, crouch: 0.12, fwd: 0.24, hx: -0.44 })],
      [0.62, P({ lean: 0.3, twist: 0.3, rx: -1.1, rz: 0.14, re: -0.4, rb: -0.1, aim: 0.8, lx: -1.0, le: -0.5, grip: 1, ll: -0.55, lr: 0.4, kl: 0.55, kr: 0.2, crouch: 0.2, fwd: 0.1, hx: -0.2 }), 'out'],
      [1.0, null],
    ],
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.8, s.l, s.w, { secs: 0.4, k: 0.55 });
      thud(g, 46, 130, 0.22);
      for (let k = 0; k < 4; k++) later(g, 0.06 + k * 0.11, () => { sfx(74, 0.12, 'square', 0.12, -30); shake(0.18); });
    },
  },
  // On one knee, the sword stood on its point; both hands lean on it, and it goes into the floor to the cross.
  bleedground: {
    rows: [
      [-1.15, null],
      [-0.76, P({ lean: -0.1, rx: -2.35, rz: 0.12, re: -0.55, rb: 1.5, aim: 1, lx: -2.3, le: -0.6, grip: 1, ll: -0.16, lr: 0.2, kl: 0.14, kr: 0.2, hx: -0.3 })],
      [-0.2, P({ lean: -0.16, rx: -2.6, rz: 0.12, re: -0.5, rb: 1.5, aim: 1, lx: -2.5, le: -0.5, grip: 1, ll: -0.18, lr: 0.24, kl: 0.14, kr: 0.24, up: 0.03, hx: -0.4 })],
      [0, P({ lean: 0.36, rx: -1.15, rz: 0.1, re: -0.75, rb: 1.5, aim: 1, lx: -1.15, le: -0.75, grip: 1, ll: -1.35, lr: 0.32, kl: 1.42, kr: 1.58, hx: 0.42 }), 'in'],
      [0.5, P({ lean: 0.42, rx: -1.1, rz: 0.1, re: -0.7, rb: 1.5, aim: 1, lx: -1.1, le: -0.7, grip: 1, ll: -1.38, lr: 0.32, kl: 1.45, kr: 1.62, hx: 0.55 })],
      [1.05, null],
    ],
    live(m, i) {
      if (i.at < -0.05) gather(m, L, i.point(0.4, 1.3), { rate: 20, r: 3 });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      const at = point(0.56);
      boom(g, L, at.x, y, at.z, 2, { k: 0.5, light: 3 });
      marks.forEach((q, i) => later(g, 0.03 + i * 0.04, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i ? 0 : 4 });
        geyser(g, q.x, q.y, q.z, q.r * 0.8, { color: L.hue, foam: L.hi, tall: 1.15 });
      }));
      thud(g, 40, 90, 0.24);
      later(g, 0.12, () => sfx(210, 0.7, 'triangle', 0.09, -120));
      shake(0.62);
    },
  },
  // He holds the sword out flat before him, as a man does to swear on it, and brings it down across his knee.
  brokenoath: {
    rows: [
      [-1.15, null],
      [-0.72, P({ lean: -0.04, rx: -1.35, rz: 0.5, re: -0.5, rb: 0, rr: 1.5, aim: 1, ay: -1.45, lx: -1.35, lz: 0.5, le: -0.5, grip: 0.6, ll: -0.1, lr: 0.14, kl: 0.1, kr: 0.14, hx: 0.3 })],
      [-0.24, P({ lean: -0.14, rx: -2.3, rz: 0.55, re: -0.4, rb: 0, rr: 1.5, aim: 1, ay: -1.45, lx: -2.3, lz: 0.55, le: -0.4, grip: 0.6, ll: -1.0, lr: 0.12, kl: 1.3, kr: 0.2, hx: -0.3 })],
      [0, P({ lean: 0.42, rx: -1.0, rz: 0.45, re: -0.5, rb: 0, rr: 1.5, aim: 1, ay: -1.45, lx: -1.0, lz: 0.45, le: -0.5, grip: 0.6, ll: -1.1, lr: 0.3, kl: 1.0, kr: 0.44, crouch: 0.1, hx: 0.36 }), 'in'],
      [0.16, P({ lean: 0.2, rx: -1.1, rz: 1.0, re: -0.3, rb: -0.3, rr: 0.6, aim: 0.8, ay: -0.9, lx: -1.1, lz: 1.15, le: -0.3, ll: -0.5, lr: 0.34, kl: 0.5, kr: 0.4, crouch: 0.14, hx: -0.1 }), 'out'],
      [0.52, P({ lean: 0.12, rx: -0.9, rz: 1.1, re: -0.4, rb: -0.5, rr: 0.3, aim: 0.5, ay: -0.5, lx: -0.9, lz: 1.2, le: -0.4, ll: -0.42, lr: 0.34, kl: 0.4, kr: 0.36, crouch: 0.12, hx: -0.2 })],
      [1.0, null],
    ],
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.5, 0.7);
      scatter(g, at.x, at.y, at.z, [0xffffff, L.hi, L.hue], 26, 7, 0.12, 0.8, 7, 3);
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.16, n: 12, k: 0.6 });
      thud(g, 58, 420, 0.22);
      later(g, 0.03, () => sfx(1480, 0.9, 'triangle', 0.1, -900));
      shake(0.55);
    },
  },
  // Three cuts in one breath, and what is on the blade leaves it.
  crescent: {
    rows: [
      [-1.0, null],
      [-0.66, P({ lean: 0.1, twist: 0.85, rx: -0.7, rz: -0.5, re: -1.1, rb: 0.3, rr: -0.8, lx: -0.7, lz: 0.4, le: -0.9, grip: 1, ll: -0.4, lr: 0.3, kl: 0.4, kr: 0.3, crouch: 0.16, hy: -0.4 })],
      [-0.16, P({ lean: 0.12, twist: 1.1, rx: -0.6, rz: -0.6, re: -1.25, rb: 0.5, rr: -0.9, lx: -0.6, lz: 0.45, le: -1.0, grip: 1, ll: -0.42, lr: 0.32, kl: 0.42, kr: 0.36, crouch: 0.2, hy: -0.6 })],
      [0, P({ lean: 0.2, twist: 0, rx: -1.45, rz: 0.2, re: -0.3, rb: 0.05, rr: -0.8, lx: -1.3, le: -0.5, grip: 0.9, ll: -0.55, lr: 0.46, kl: 0.4, kr: 0.26, crouch: 0.16, fwd: 0.1 }), 'in'],
      [0.12, P({ lean: 0.12, twist: -0.95, roll: 0.1, rx: -1.6, rz: 0.95, re: -0.25, rb: -0.35, rr: -0.7, lx: -1.1, lz: 0.1, le: -0.9, grip: 0.5, ll: -0.5, lr: 0.5, kl: 0.34, kr: 0.3, crouch: 0.14, fwd: 0.12, hy: 0.4 }), 'out'],
      [0.42, P({ lean: 0.1, twist: -0.9, roll: 0.1, rx: -1.5, rz: 1.0, re: -0.3, rb: -0.4, rr: -0.6, lx: -1.0, lz: 0.1, le: -0.9, grip: 0.5, ll: -0.46, lr: 0.48, kl: 0.32, kr: 0.3, crouch: 0.14, fwd: 0.1, hy: 0.3 })],
      [0.9, null],
    ],
    strike(m, { g, s, x, y, z, yaw, lines, point, shake }) {
      const at = point(0.26, 0.74);
      edge(g, L, at.x, at.y, at.z, yaw, 6.6, { sweep: 2.6, thick: 1.8, life: 0.28 });
      // Three crescents fly, each down its own line.
      for (const a of lines) {
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.34, k: 0.36, tear: false, streak: false });
        for (let k = 1; k <= 5; k++) {
          later(g, k * 0.055, () => {
            const d = (s.l * k) / 5 - 2;
            g.vfx.slashArc(x + Math.sin(a) * d, y + 0.9, z + Math.cos(a) * d, a, { radius: 2.4, thick: 1.1, sweep: 1.5, color: k === 5 ? L.hi : L.hue, life: 0.16 });
          });
        }
      }
      thud(g, 70, 520, 0.16);
      tone(g, 900, 0.3, 'sawtooth', 0.05, -700);
      shake(0.4);
    },
  },
};

export default makeGrand('bleedingknight', {
  look: L,
  height: 2.35,
  rageText: 'THE OATH BREAKS AGAIN',
  build: () => buildSuited({
    armor: { helm: 'vaneset', chest: 'vaneset', arms: 'vaneset', legs: 'vaneset', boots: 'vaneset', cape: 'vanecape' },
    look: { skin: 0xb8a8a4, hairStyle: 'bald', eye: 0xd01428, tunic: 0x8c1628, sleeve: 0x8c1628, pants: 0x4a0a18, boots: 0x3a3642 },
    // Longer in the leg than any hunter, and smaller in the head: a knight on a tomb.
    form: { shoulders: 1.1, head: [0.94, 0.94, 0.94], chest: [1.02, 1.05, 1], arm: [1, 1.04, 1], fore: [1, 1.04, 1], thigh: [1, 1.24, 1], shin: [1, 1.2, 1], foot: [1.02, 1, 1] },
    right: { kind: 'vanegreatsword', s: 1.12 },
    haft: -0.17,
  }),
  man: {
    stand: STAND,
    walk: { stride: 0.42, knee: 0.7, arm: 0.12, twist: 0.12, roll: 0.05, lean: 0.05, bob: 0.02 },
    moves,
    idle(T, t) {
      // He breathes through the visor, and now and then his chin goes down on his chest.
      const nod = Math.max(0, Math.sin(t * 0.42) - 0.72) * 2.2;
      T.hx += nod * 0.5;
      T.lean += nod * 0.1;
      T.rb += nod * 0.12;
    },
  },
  tones: { redcleave: [150, 0.4, 'sawtooth'], bleedground: [96, 0.7, 'triangle'], brokenoath: [220, 0.6, 'triangle'], crescent: [190, 0.4, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // He has never stopped bleeding.
    drip(m, L, i.point(0.12, 1.06, -0.1), { rate: 5, r: 0.4 });
    if (i.enraged) rise(m, L, i.point(0, 0.2), { rate: 16, r: 1.2 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
