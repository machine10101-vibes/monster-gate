import { ramp, soon } from './beastMoves.js';
import { layAlong } from './boneFall.js';
import { COURT_U } from './courtForm.js';
import { buildElf, fade, gather, stream, trappings } from './elfRig.js';
import { stance, swing } from './man.js';
import { BLADE_AT, EDGE, LOCK, sunlessBladeForm } from './sunlessBladeForm.js';

/**
 * How a Sunless Blade goes about it (the body is src/entities/sunlessBladeForm.js): straight as a rule, chin up, the free hand
 * resting at the mouth of the scabbard. The first cut comes across from there as if the sabre had only just been drawn; the
 * thrust goes in at the end of one long step; and the free hand is lent to it only to bring it straight down.
 */
const { sin, max, min, PI } = Math;

const CALM = stance({ lean: -0.03, twist: 0.12, turn: 0.1, crouch: 0, rx: 0.2, rz: 0.31, re: -0.99, rb: -0.53, ra: 0.14, lx: 0.58, ly: 0.36, lz: 0.4, le: -1.34, x0: -0.02, z0: 0.08, x1: 0.03, z1: -0.08, hx: -0.12, hy: -0.1, ry: -0.37 });
const UP = stance({ lean: 0.08, twist: -0.42, turn: -0.35, crouch: 0.1, rx: -0.48, rz: -0.02, re: -1.35, rb: -0.48, ra: 0.12, lx: 0.68, ly: 0.64, lz: 0.73, le: -1.36, x0: 0.02, z0: -0.24, x1: 0, z1: 0.28, hx: -0.06, hy: 0.36, ry: 0.18 }, CALM);

export const BLADE_KIND = {
  calm: CALM, up: UP,
  plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.36, twist: -0.1, turn: 0, rx: 0.3, rz: 0.4, re: -0.9, rb: -0.5, crouch: 0.1, hx: -0.02, hy: 0 },
  habits: [
    // Looks down the edge of it, turning it over; looks away, bored; and turns the scabbard's mouth under the thumb.
    (C) => ({ rx: -0.7, rz: 0.1, re: -1.3, rb: -0.85, ra: -0.35, rr: 0.5 * sin(C.into * 2.4), hx: 0.1, hy: -0.22, twist: 0.05 }),
    (C) => ({ hy: 0.8 - 0.25 * ramp(0.5, 0.7, C.into), hx: -0.18, hz: 0.1, twist: 0.3, turn: 0.15 }),
    (C) => ({ le: -1.1 - 0.12 * sin(C.into * 6), hx: 0.18, hy: 0.42, twist: -0.12 }),
  ],
  blows: {
    // Drawn: from the scabbard's mouth, across, and out to the other side.
    side: [
      stance({ lean: 0.3, twist: -0.8, turn: -0.4, crouch: 0.22, fwd: -0.06, rx: -0.45, ry: -0.94, rz: 0.51, re: -1.49, rb: -0.93, ra: -1.4, rr: -3.14, x0: 0.02, z0: -0.3, x1: 0, z1: 0.24, hx: -0.06, hy: 0.55 }, UP),
      stance({ lean: 0.16, twist: 0.6, turn: 0.3, crouch: 0.24, fwd: 0.1, rx: -1.24, ry: -0.54, rz: 0.44, re: -0.3, rb: 0.23, ra: 0.59, rr: -0.86, lx: 0.5, lz: 0.6, le: -0.5, x0: -0.02, z0: -0.34, x1: 0.04, z1: 0.46, hx: 0, hy: -0.35, jaw: 0.2 }, UP), { swing: 0.13, late: 0.02, past: 0.14, hold: 0.3, back: 0.5 },
    ],
    // The point, at the end of one long step, the free arm flung out behind.
    lunge: [
      stance({ lean: 0.04, twist: -0.15, turn: -0.35, crouch: 0.13, fwd: -0.12, rx: 0.73, ry: 0.06, rz: 0.29, re: -2.1, rb: 0, ra: 0.09, x0: 0.02, z0: -0.32, x1: 0, z1: 0.12, hx: -0.04, hy: 0.35 }, UP),
      stance({ lean: 0.44, twist: -0.85, turn: -0.45, crouch: 0.28, fwd: 0.24, rx: -1.91, ry: -0.45, rz: 0.7, re: -0.12, rb: 0.18, ra: 0.81, lx: 0.9, ly: 0, lz: 0.95, le: -0.15, x0: 0.03, z0: -0.47, x1: 0, z1: 0.56, hx: -0.3, hy: 0.75, jaw: 0.2 }, UP), { swing: 0.12, past: 0.05, hold: 0.32, back: 0.5 },
    ],
    // Straight down, with both hands.
    overhead: [
      stance({ lean: -0.16, tip: -0.05, twist: 0.12, turn: 0, crouch: 0.02, rx: -1.94, ry: -0.42, rz: -0.44, re: -1.49, rb: -2.78, ra: 0.47, two: 1, x0: -0.02, z0: 0.22, x1: 0.02, z1: -0.18, hx: 0, hy: 0 }, UP),
      stance({ lean: 0.5, tip: 0.14, twist: 0, turn: 0, crouch: 0.28, fwd: 0.08, rx: -0.98, ry: -0.28, rz: -0.48, re: -1.18, rb: -0.01, ra: 0.24, two: 1, x0: -0.03, z0: 0.46, x1: 0.03, z1: -0.34, hx: -0.2, hy: 0, jaw: 0.35 }, UP), { swing: 0.14, past: 0.08, hold: 0.3, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.3, turn: 0.12, crouch: 0.12, rx: -0.4, rz: 0.7, re: -0.8, rb: -0.5, ra: 0.3, lx: -0.8, ly: 0, lz: 0.1, le: -1.5, z0: 0.2, z1: -0.34, hx: 0.3, hy: 0.3, jaw: 0.3 }, CALM),
  beat: { breaths: 1.6, every: 3.6, slouch: 0 },
  fall: { way: 1, flat: 0.28, knees: 0.5, down: 1.05, drop: { from: 0.2, to: [1, 0.7], turn: -0.5, over: PI / 2 } },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    gather(m, dt, s, wind);
    const [fb, lr] = trappings(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    stream(m, 'plait', p.plait, dt, { back: 0.12 - (lean + p.head.rotation.x) * 0.9 + fb * 1.2, side: lr * 1.4 - p.head.rotation.z, least: -0.2, rest: [0, 0, 0], flap: min(0.5, C.pace * 0.5) });
    swing(m, 'cape', p.cape, dt, { x: 0.04 - lean * 0.8 + fb * 1.1, z: lr * 0.8, stiff: 44, damp: 5.5 });
    swing(m, 'scabbard', p.scabbard, dt, { x: 0.32 + 0.3 * C.run * C.pace + 1.2 * max(0, m.fighting.sp.crouch - 0.08) + fb * 0.4, z: -0.2 + lr * 0.4, stiff: 60, damp: 6 });
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    const k = soon(dt, 8);
    fade(m, dt);
    p.cape.rotation.x += (0.5 * over * (1 - ramp(0.8, 1.3, u)) - p.cape.rotation.x) * k;
    p.plait.forEach((o, i) => { o.rotation.x += ((i ? 0 : -p.head.rotation.x) * over - o.rotation.x) * k; o.rotation.z += ((i ? -0.15 : -0.55) * over * (m.deadSide || 1) - o.rotation.z) * k; });
    if (over > 0.5) p.plait.forEach((o) => layAlong(m, o));
    p.scabbard.rotation.x += (0.1 - p.scabbard.rotation.x) * k;
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  },
};

const LOOK = {
  kind: BLADE_KIND, at: BLADE_AT, unit: COURT_U, held: 'sabre', skirts: 'skirts', skirtTop: -1.4, edge: EDGE, weapon: { grip: 0 }, hem: { stiff: 58, damp: 6 },
  cloths: { cape: { top: -2, wide: 0.24, stiff: 38, damp: 5.5, behind: true } },
  gait: { stride: 1.12, lift: 0.13, swing: 0.9 },
  extra(p, hang) {
    p.bust = p.head.children.find((o) => o.isMesh);
    p.cape = hang(p.body, BLADE_AT.cape, 'cape');
    p.plait = [];
    for (const i of [0, 1, 2]) p.plait.push(hang(p.plait[i - 1] || p.head, i ? [0, -LOCK, 0] : BLADE_AT.tail, `plait${i}`));
    p.scabbard = hang(p.hip, BLADE_AT.scabbard, 'scabbard');
    const [x, y, z] = BLADE_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'pauldron');
    p.capL = hang(p.body, [-x, y, z], 'mantleL');
  },
};

export function buildSunlessBlade() {
  return buildElf(sunlessBladeForm(), LOOK);
}
