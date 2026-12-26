import { ramp, soon } from './beastMoves.js';
import { layAlong } from './boneFall.js';
import { COURT_U } from './courtForm.js';
import { buildElf, fade, gather, stream, trappings } from './elfRig.js';
import { stance, swing } from './man.js';
import { EDGE, GUARD_AT, GUARD_BONES, LOCK, sunlessGuardForm } from './sunlessGuardForm.js';

/**
 * How Vael, the Shadowguard, goes about it (the body is src/entities/sunlessGuardForm.js): a sentinel, feet apart and the great
 * sabre upright in both hands, still but for the plume and the cape. Nothing is hurried. A blow is one long step and the whole
 * weight behind it, down from over the helm or right round from behind, and then the sabre is upright again.
 */
const { sin, max, min, PI } = Math;

const CALM = stance({ lean: -0.03, twist: 0.1, turn: 0.06, crouch: 0.01, rx: -1.09, rz: -0.5, re: -0.24, rb: -1.43, two: 1, x0: -0.05, z0: 0.04, x1: 0.05, z1: -0.04, hx: 0.04, hy: -0.06, ry: -0.62, ra: 0.9 });
const UP = stance({ lean: 0.08, twist: 0.24, turn: 0.16, crouch: 0.09, rx: -1.12, rz: -0.45, re: -0.24, rb: -0.91, two: 1, x0: -0.03, z0: 0.24, x1: 0.05, z1: -0.24, hx: 0.02, hy: -0.22, ry: -0.58, ra: 0.45 }, CALM);

export const GUARD_KIND = {
  calm: CALM, up: UP,
  plain: ['overhead', 'side'],
  run: { lean: 0.3, twist: 0.2, turn: 0.06, crouch: 0.08, hx: -0.04 },
  habits: [
    // Looks slowly from one side of the hall to the other; lifts the sabre before the mask; looks back at the throne.
    (C) => ({ hy: 0.6 * sin(C.into * 1.1), hx: 0.04 }),
    (C) => ({ rx: -0.9, re: -1.5, hx: 0.16, lean: 0.04 }),
    (C) => ({ hy: 0.95, twist: -0.3, turn: -0.15, hx: -0.04 }),
  ],
  blows: {
    // From over the helm to the floor.
    overhead: [
      stance({ lean: -0.18, tip: -0.06, twist: 0.1, turn: 0, crouch: 0.02, rx: -2.05, rz: -0.5, re: -1.13, rb: -2.79, two: 1, x0: -0.03, z0: 0.26, x1: 0.05, z1: -0.24, hx: -0.04, hy: 0, ry: -0.39, ra: 0.46 }, UP),
      stance({ lean: 0.56, tip: 0.16, twist: 0, turn: 0, crouch: 0.25, fwd: 0.06, rx: -1.56, rz: -0.29, re: -0.12, rb: 0.23, two: 1, x0: -0.04, z0: 0.5, x1: 0.05, z1: -0.38, hx: -0.18, hy: 0, ry: -0.42, ra: 0.09 }, UP), { swing: 0.17, late: 0.02, past: 0.05, hold: 0.36, back: 0.62 },
    ],
    // Right round from behind, at the height of a man's chest.
    side: [
      stance({ lean: 0.18, twist: 0.95, turn: 0.55, crouch: 0.2, fwd: -0.06, rx: -0.25, rz: -0.3, re: -1.51, rb: -2.43, two: 1, x0: -0.02, z0: 0.24, x1: 0.05, z1: -0.34, hx: 0, hy: -0.95, ry: -0.19, ra: 1.25 }, UP),
      stance({ lean: 0.26, twist: -0.6, turn: -0.35, crouch: 0.2, fwd: 0.06, rx: -1.77, rz: -0.5, re: -0.12, rb: -0.38, two: 1, x0: -0.03, z0: 0.46, x1: 0.05, z1: -0.36, hx: -0.04, hy: 0.55, ry: -0.88, ra: -0.24 }, UP), { swing: 0.17, late: 0.02, past: 0.16, hold: 0.34, back: 0.62 },
    ],
  },
  stagger: stance({ lean: -0.14, twist: 0.32, turn: 0.14, crouch: 0.12, rx: -0.9, re: -0.12, rb: -1.14, two: 1, z0: 0.16, z1: -0.34, hx: 0.16, hy: -0.4, ry: -0.21, rz: -0.47, ra: 0.32 }, CALM),
  beat: { breaths: 1.1, every: 5, slouch: 0 },
  // Whichever way Vael goes, it is not on to the spikes.
  fall: { way: 1, flat: 0.3, knees: 0.8, down: 1.35, pose: (over, side) => ({ by: (side > 0 ? 0.22 : 0.18) * over }), drop: { from: 0.5, to: [1, 0.7], turn: -0.5, over: PI / 2 } },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    gather(m, dt, s, wind);
    const [fb, lr] = trappings(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    stream(m, 'plume', p.plume, dt, { back: 0.16 - (lean + p.head.rotation.x) * 0.9 + fb * 1.1, side: lr * 1.4 - p.head.rotation.z, least: -0.1, flap: min(0.5, C.pace * 0.5) });
    swing(m, 'cape', p.cape, dt, { x: 0.05 - lean * 0.85 + fb * 0.9, z: lr * 0.6, stiff: 36, damp: 5.5 });
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    const k = soon(dt, 8);
    fade(m, dt);
    // The skirt gives under the cape, and the cape settles over it.
    p.skirts.scale.z += (1 - 0.45 * over - p.skirts.scale.z) * k;
    const down = ramp(1.1, 1.6, u);
    p.cape.rotation.x += (0.12 * over * (1 - down) - 0.16 * down - p.cape.rotation.x) * k;
    p.plume.forEach((o, i) => { o.rotation.x += ((i ? 0 : -p.head.rotation.x) * over - o.rotation.x) * k; o.rotation.z += ((i ? -0.15 : -0.5) * over * (m.deadSide || 1) - o.rotation.z) * k; });
    if (over > 0.5) p.plume.forEach((o) => layAlong(m, o));
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  },
};

const LOOK = {
  kind: GUARD_KIND, at: GUARD_AT, unit: COURT_U, bones: GUARD_BONES, fists: true, held: 'sabre', skirts: 'skirts', skirtTop: -1.4, edge: EDGE, weapon: { grip: -0.24, span: [-0.32, -0.15], out: 0.6 }, hem: { stiff: 52, damp: 6.5 },
  cloths: { cape: { top: -2, wide: 0.3, stiff: 34, damp: 5.5, behind: true } },
  gait: { stride: 1.02, lift: 0.14, swing: 0.7 },
  extra(p, hang) {
    p.bust = p.head.children.find((o) => o.isMesh);
    p.cape = hang(p.body, GUARD_AT.cape, 'cape');
    p.plume = [];
    for (const i of [0, 1, 2]) p.plume.push(hang(p.plume[i - 1] || p.head, i ? [0, -LOCK, 0] : GUARD_AT.plume, `plume${i}`));
    const [x, y, z] = GUARD_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'pauldron');
    p.capL = hang(p.body, [-x, y, z], 'mantleL');
  },
};

export function buildSunlessGuard() {
  return buildElf(sunlessGuardForm(), LOOK);
}
