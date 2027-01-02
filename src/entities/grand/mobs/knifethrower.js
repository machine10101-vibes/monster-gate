import { Vector3 } from 'three';
import { lerp, ramp, soon } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { letFall } from '../letFall.js';
import { KNIFE, KNOT, THROW_BONES, THROW_U, knifethrowerForm } from '../knifethrowerForm.js';

/**
 * How a Blindfold Knife-Thrower goes about it (the body is src/entities/grand/knifethrowerForm.js). An ear is turned to you and not the face; the head
 * goes over, and has found you. Then it is the long arm back over the shoulder and down; or out from across the chest, flat;
 * or a whole turn on the one heel, which was always in the act, and it leaves on the way round. Another is there in the hand before you have looked.
 * Left alone they listen; send a knife up and catch it without having to see it; open both fans and bow to the house; and put out a hand for somebody who used
 * to be standing just there.
 */
const { max, min, PI, sin } = Math;
const U = THROW_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: -0.06, twist: -0.1, turn: -0.12, crouch: 0.01, rx: -0.15, ry: 0.55, rz: 0.5, re: -1.5, rb: -1.3, ra: 0.3, rr: 0.1, lx: -0.1, ly: -0.5, lz: 0.55, le: -1.35, sp: 0.35, sy: 0, sr: 0.5, x0: -0.02, z0: 0.1, x1: 0.04, z1: -0.06, hx: 0.02, hy: 0.34, hz: 0.16 });
const UP = stance({ lean: -0.02, twist: 0.5, turn: 0.42, crouch: 0.05, rx: -0.4, ry: 0.5, rz: 0.7, re: -1.7, rb: -1.5, ra: 0.3, rr: 0.1, lx: -1.15, ly: 0, lz: 0.5, le: -0.8, sp: 0.55, sy: 0, sr: 0.3, x0: -0.02, z0: 0.24, x1: 0.06, z1: -0.22, hx: 0.04, hy: 0.42, hz: 0.24 }, CALM);
const THROWN = { swing: 0.12, late: 0.02, past: 0.16, hold: 0.3, back: 0.6 };

/* ------------------------------ what they get up to, by how far into it they are, 0 to 1 ------------------------------ */

const hears = within(0.1, 0.24, 0.78, 0.92);
const turns = (u) => ramp(0.34, 0.46, u) - ramp(0.56, 0.68, u);
/** Up with one, over and over, and there it is again. */
const TOSS = [0.3, 0.62];
const tosses = within(0.08, 0.2, 0.7, 0.86);
const gives = (u) => max(0, 1 - Math.abs(u - TOSS[0]) / 0.06) - 0.7 * max(0, 1 - Math.abs(u - TOSS[1] - 0.02) / 0.05);
const opens = within(0.08, 0.24, 0.76, 0.92);
const bows = within(0.34, 0.48, 0.62, 0.74);
const finds = within(0.1, 0.34, 0.6, 0.78);
const droops = within(0.6, 0.72, 0.86, 0.96);

export const THROWER_KIND = {
  calm: CALM, up: UP, shots: ['over', 'across', 'turning'],
  run: { lean: 0.2, twist: 0, turn: 0, crouch: 0.02, rx: -0.1, ry: 0.5, rz: 0.55, re: -1.5, lx: -0.1, ly: -0.5, lz: 0.6, le: -1.4, hy: 0.1, hz: 0.1 },
  habits: [
    ({ into: u }) => { const k = hears(u); const n = turns(u); return blend(k, CALM, { lean: 0.12, twist: lerp(-0.3, 0.3, n), hx: 0.08, hy: lerp(0.75, -0.7, n), hz: lerp(0.34, -0.34, n), lx: -0.5, lz: 0.9, le: -1.9, crouch: 0.03 }); },
    ({ into: u }) => { const [k, g] = [tosses(u), gives(u)]; return blend(k, CALM, { lean: -0.1, twist: 0.1, rx: -0.75 - 0.5 * g, rz: 0.4, re: -1.35 + 0.35 * g, rb: -1.5, ra: 0.1, rr: 0, hx: -0.02, hy: -0.5, hz: -0.2, crouch: 0.02 + 0.03 * max(0, -g) }); },
    ({ into: u }) => { const [k, b] = [opens(u), bows(u)]; return blend(k, CALM, { lean: -0.12 + 0.82 * b, twist: 0, turn: 0, rx: -0.5 - 0.2 * b, rz: 1.45, re: -0.3, rb: -1.4 + 0.3 * b, ra: 0.3, rr: 0, lx: -0.5 - 0.2 * b, lz: 1.45, le: -0.3, sp: 0.1 + 0.3 * b, sy: 0, sr: 0.3, hx: -0.1 + 0.3 * b, hy: 0, hz: 0, z0: 0.16, z1: -0.1 }); },
    ({ into: u }) => { const [k, d] = [finds(u), droops(u)]; return blend(max(k, d), CALM, { lean: 0.1 + 0.08 * d, twist: lerp(0.2, 0, d), lx: lerp(-1.5, -0.1, d), ly: 0, lz: lerp(0.5, 0.2, d) + 0.05 * sin(u * 40) * k, le: lerp(-0.2, -0.5, d), sp: lerp(1.3, 2.6, d), sr: lerp(0.5, 0.1, d), hy: -0.3 * k, hx: 0.34 * d, hz: lerp(-0.2, 0.05, d), crouch: 0.02 }); },
  ],
  blows: {
    // Back over the shoulder, all the length of the arm, and down.
    over: [
      stance({ lean: -0.22, twist: 0.95, turn: 0.6, crouch: 0.1, fwd: -0.1, rx: -2.3, ry: 0, rz: 0.55, re: -1.25, rb: -2.5, ra: 0.1, rr: 0, lx: -1.5, lz: 0.1, le: -0.12, sp: 1.2, sy: 0, sr: 0.1, x0: -0.04, z0: 0.42, x1: 0.1, z1: -0.34, hx: 0.06, hy: 0.5, hz: 0.3 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: -0.55, turn: -0.2, crouch: 0.14, fwd: 0.16, rx: -1.0, ry: 0, rz: 0.06, re: -0.1, rb: 0.16, ra: -0.1, rr: 0, lx: 0.5, lz: 0.5, le: -0.9, sp: -0.4, sr: 0.9, x0: -0.06, z0: 0.56, x1: 0.1, z1: -0.46, hx: -0.06, hy: 0.4, hz: 0.1 }, UP), THROWN,
    ],
    // From the other shoulder, with the back of the hand, like somebody dealing a card.
    across: [
      stance({ lean: 0.16, twist: -0.9, turn: -0.36, crouch: 0.16, rx: -1.2, ry: 0.5, rz: -0.5, re: -1.6, rb: -0.6, ra: -1.5, rr: 1.3, lx: -0.2, lz: 1.0, le: -0.9, sp: 0.3, sr: 0.7, x0: -0.1, z0: -0.24, x1: 0.1, z1: 0.34, hx: 0.04, hy: 0.5, hz: 0.3 }, UP),
      stance({ lean: 0.14, twist: 0.6, turn: 0.3, crouch: 0.16, fwd: 0.06, rx: -1.25, ry: 0, rz: 0.62, re: -0.08, rb: 0.04, ra: 0.25, rr: 1.4, lx: 0.3, lz: 0.9, le: -0.7, sp: -0.2, sr: 0.9, x0: -0.1, z0: -0.3, x1: 0.1, z1: 0.46, hx: 0, hy: 0.3, hz: 0.1 }, UP), THROWN,
    ],
    // Once round on the heel, arms in; and out of the turn, low, from the hip.
    turning: [
      stance({ lean: -0.04, twist: 0.1, turn: 0, crouch: 0.02, rx: -0.6, ry: 0.7, rz: 0.1, re: -2.0, rb: -1.5, ra: 0, rr: 0, lx: -0.6, ly: 0.7, lz: 0, le: -2.0, sp: 0, sr: 0, x0: 0.03, z0: 0.02, x1: -0.03, z1: 0, hx: -0.06, hy: 0, hz: 0 }, UP),
      stance({ lean: 0.24, tip: 0.06, twist: -0.45, turn: -0.2, roll: 0.14, crouch: 0.24, fwd: 0.1, rx: -0.95, ry: 0, rz: 0.24, re: -0.1, rb: -0.05, ra: 0, rr: 0.8, lx: 0.1, ly: 0, lz: 1.5, le: -0.15, sp: -0.1, sr: 1.2, x0: -0.06, z0: 0.5, x1: 0.16, z1: -0.44, hx: 0, hy: 0.3, hz: 0.3 }, UP), THROWN,
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.3, turn: 0.1, crouch: 0.1, rx: -0.9, rz: 1.0, re: -0.9, rb: -1.2, ra: 0.6, lx: -1.0, lz: 1.1, le: -0.7, sp: 0.1, sr: 0.9, z0: 0.14, z1: -0.3, hx: -0.16, hy: -0.3, hz: -0.3 }, CALM),
  beat: { breaths: 1.5, every: 6.2, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const { parts: p } = m.model;
    const u = C.into ?? 0;
    const own = m.fighting?.one === THROWER_KIND.habits[1] ? min(1, m.fighting.habit || 0) : 0;
    rounds(m, dt, s, wind, blow);
    const t = clock(m);
    const [fb, side] = drift(m, C, t, 1.4);
    [p.tailA, p.tailB].forEach((o, i) => swing(m, `tail${i}`, o, dt, { x: fb + 0.1 + 0.05 * sin(t * 1.3 + i * 2) + 0.55 * (m.yawRate ? min(1, Math.abs(m.yawRate) * 0.1) : 0), z: side + (i ? 0.1 : -0.08), stiff: 34 + 8 * i, damp: 4 }));
    // The one that is for you: gone, and there again out of a cuff.
    const gone = s != null && s >= 0 && s < 0.66;
    p.gun.visible = !gone;
    p.gun.scale.setScalar(s != null && s >= 0.66 ? max(0.02, ramp(0.66, 0.8, s)) : 1);
    const k = u > TOSS[0] && u < TOSS[1] ? (u - TOSS[0]) / (TOSS[1] - TOSS[0]) : 0;
    const high = own > 0.9 && s == null ? 4 * k * (1 - k) : 0;
    p.gun.position.set(0, 34 * U * high, 0);
    p.gun.rotation.set(0, 0, high > 0 ? -2 * PI * 3 * k : 0);
  },
  fall: { way: 1, flat: 0.2, knees: 0.5, down: 0.95, gone: 2.2, drop: { from: 0.2, to: [0.95, 0.5], turn: 0.9, over: 0 } },
  fallen(m, dt, u) {
    const { parts: p } = m.model;
    letFall(m, 'fan', p.shield, u, { from: 0.16, long: 0.5, to: [-0.9, 0.04, 0.6], turn: [PI / 2, -0.7, 0], over: 0.2, spins: 1, rock: 0.16 });
    // The ends of the scarf come down after everything else has.
    [p.tailA, p.tailB].forEach((o, i) => { o.rotation.x += (lerp(-1.2, -0.1, ramp(0.5, 1.4, u)) - o.rotation.x) * soon(dt, 6); o.rotation.z += ((i ? 0.5 : -0.4) - o.rotation.z) * soon(dt, 4); });
    if (u < 1 || m.popped) return;
    m.popped = true;
    p.hand.getWorldPosition(_v);
    for (const [hz, at] of [[1480, 0.05], [1180, 0.045], [940, 0.04]]) m.game?.audio?.tone?.(hz, 0.12 + at, 'triangle', 0.03, -60);
  },
};
const _v = new Vector3();

/** Once round, between making up their mind and letting go. */
function rounds(m, dt, s, wind, blow) {
  if (blow === 'turning' && s != null) { const k = ramp(-wind * 0.72, -0.1, s); leap(m, 0.05 * sin(PI * k) ** 2, { tuck: 0.03, spin: k < 1 ? -2 * PI * k : 0 }); return; }
  const back = (m.spun || 0) * (1 - soon(dt, 9));
  m.spun = Math.abs(back) < 0.004 ? 0 : back;
}

export function buildKnifethrower() {
  const model = buildMan(knifethrowerForm(), {
    unit: U, bones: THROW_BONES, fists: true, kind: THROWER_KIND, held: 'fanR', shield: 'fanL', second: true,
    weapon: { grip: 0.1 }, gait: { stride: 0.96, lift: 0.12, wide: 0.01, swing: 0.4 },
    extra(p, hang) {
      p.gun = hang(p.hand, [0, 0, 0], 'knife');
      p.gun.userData.muzzle = [0, 0, 0];
      p.tailA = hang(p.head, [KNOT[0] + 0.5, KNOT[1] - 0.4, KNOT[2] - 0.5], 'tailA');
      p.tailB = hang(p.head, [KNOT[0] - 0.5, KNOT[1] - 0.3, KNOT[2] - 0.3], 'tailB');
    },
  });
  model.edge = [KNIFE.guard * U, KNIFE.point * U];
  return model;
}
