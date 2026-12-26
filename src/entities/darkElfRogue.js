import { clamp, ramp, soon } from './beastMoves.js';
import { EDGE, LAP, ROGUE_AT, darkElfRogueForm } from './darkElfRogueForm.js';
import { buildElf, leap, stream, trappings } from './elfRig.js';
import { dropHeld } from './fighterMoves.js';
import { stance } from './man.js';

/**
 * How the Dark Elf Rogue goes about it (his body is src/entities/darkElfRogueForm.js): bent low between two daggers that are
 * never still, the ends of his scarf after him. Between fights he looks over his shoulder, hones one blade on the other and
 * tries the point of it.
 */
const { sin, min, PI } = Math;

const CALM = stance({ lean: 0.16, twist: 0.2, turn: 0.1, crouch: 0.07, rx: 0.08, rz: 0.3, re: -1.2, rb: -0.62, ra: 0.2, lx: -0.1, lz: 0.32, le: -1.15, sp: 0.92, sy: -0.24, sr: 0, x0: -0.05, z0: 0.1, x1: 0.05, z1: -0.1, hx: 0 });
const UP = stance({ lean: 0.42, twist: 0.34, turn: 0.22, crouch: 0.18, rx: -0.1, rz: 0.56, re: -1.5, rb: -0.5, ra: 0.16, lx: -0.85, lz: 0.42, le: -1.15, sp: 0.98, sy: -0.06, sr: 0.1, x0: -0.07, z0: 0.24, x1: 0.09, z1: -0.24, hx: -0.06 }, CALM);

export const ROGUE_KIND = {
  calm: CALM, up: UP,
  plain: ['cross', 'whirl', 'pounce'],
  run: { lean: 0.62, twist: 0, turn: 0, rx: 0.42, rz: 0.52, re: -1.55, rb: -0.35, ra: 0.3, lx: 0.42, lz: 0.52, le: -1.55, sp: 1.1, sy: -0.35, crouch: 0.12 },
  habits: [
    // He looks behind him, over one shoulder and then the other; hones one blade on the other; and tries the point of it.
    (C) => ({ twist: 0.5 - 1.1 * ramp(0.45, 0.6, C.into), hy: 0.95 - 1.9 * ramp(0.42, 0.56, C.into), hx: 0.05, crouch: 0.1 }),
    (C) => ({ rx: -0.62, rz: -0.12, re: -1.25, rb: -0.7, ra: -0.55, lx: -0.7 + 0.12 * sin(C.into * 25), lz: -0.05, le: -1.05 - 0.16 * sin(C.into * 25), sp: 0.95, sy: 0.75, hx: 0.24, hy: -0.05, twist: 0, turn: 0 }),
    (C) => ({ rx: -0.75, rz: 0.02, re: -1.5, rb: -1.05, ra: -0.1, rr: 0.8 * sin(C.into * 9), hx: 0.12, hy: -0.2, hz: 0.12, lx: 0.12, le: -0.95, twist: 0.1 }),
  ],
  blows: {
    // Both from wide open to crossed before him, like shears.
    cross: [
      stance({ lean: 0.02, tip: -0.04, twist: 0.1, turn: 0, crouch: 0.1, rx: -0.55, rz: 1.5, re: -0.75, rb: -0.25, ra: 1.15, rr: -1.4, lx: -0.55, lz: 1.5, le: -0.75, sp: 1.25, sy: -1.2, sr: 1.4, z0: 0.2, z1: -0.2, hx: -0.12 }, UP),
      stance({ lean: 0.58, tip: 0.14, twist: 0, turn: 0, crouch: 0.22, fwd: 0.08, rx: -1.25, rz: -0.42, re: -0.35, rb: 0.08, ra: -0.75, rr: -1.4, lx: -1.05, ly: 0.2, lz: -0.62, le: -0.4, sp: 1.62, sy: 1.15, sr: 1.4, z0: 0.46, z1: -0.34, hx: -0.12 }, UP), { swing: 0.15, late: 0.02, past: 0.1, hold: 0.22, back: 0.45 },
    ],
    // Up and right round in the air, both blades out, the first one through as he comes about.
    whirl: [
      stance({ lean: 0.1, twist: 0.85, turn: 0.35, crouch: 0.16, rx: -0.75, rz: 0.75, re: -1.1, rb: -0.05, ra: 0.75, rr: -1.4, lx: -0.9, lz: 0.35, le: -1.35, sp: 1.45, sy: 0.6, sr: 1.4, z0: 0.12, z1: -0.12, hx: 0 }, UP),
      stance({ lean: 0.34, twist: -0.62, turn: -0.3, crouch: 0.26, rx: -1.35, rz: 0.3, re: -0.2, rb: 0.1, ra: -0.35, rr: -1.4, lx: -0.3, lz: 1.25, le: -0.35, sp: 1.55, sy: -1.35, sr: 1.4, z0: 0.3, z1: -0.34, hx: -0.12 }, UP), { swing: 0.2, late: 0.04, past: 0.12, hold: 0.24, back: 0.45 },
    ],
    // Off the ground with both of them over his head, and down on top of whoever is there.
    pounce: [
      stance({ lean: -0.22, tip: -0.1, twist: 0, turn: 0, crouch: 0.02, rx: -2.75, rz: 0.24, re: -0.85, rb: -2.5, ra: 0, lx: -2.75, lz: 0.24, le: -0.85, sp: -0.85, sy: 0, sr: 0, z0: 0.1, z1: -0.14, hx: 0.05 }, UP),
      stance({ lean: 0.78, tip: 0.2, twist: 0, turn: 0, crouch: 0.3, fwd: 0.06, rx: -1.0, rz: 0.06, re: -0.2, rb: 0.62, ra: -0.05, lx: -1.0, lz: 0.06, le: -0.2, sp: 2.15, sy: 0.05, sr: 0, z0: 0.4, z1: -0.36, hx: -0.3 }, UP), { swing: 0.15, past: 0.08, hold: 0.26, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: 0.35, turn: 0.12, crouch: 0.14, rx: -0.4, rz: 0.95, re: -0.7, rb: -0.5, ra: 0.6, lx: -0.7, lz: 0.9, le: -0.7, sp: 0.75, sy: -0.8, z0: 0.24, z1: -0.36, hx: 0.3 }, CALM),
  beat: { breaths: 2.4, every: 2.5 },
  fall: { way: -1, flat: 0.29, knees: 0.4, down: 0.84, drop: { from: 0.1, to: [1.0, 0.35], turn: 0.9, over: PI / 2 } },
  each(m, dt, C, s, wind, blow) {
    // How far through the air he is: he leaves the ground as he winds up, and is down on it as the blow lands.
    const from = min(wind, 0.42);
    const u = s == null || blow === 'cross' ? 0 : clamp((s + from) / (from + 0.03), 0, 1);
    const up = 4 * u * (1 - u);
    leap(m, (blow === 'pounce' ? 0.42 : 0.24) * up, { tuck: blow === 'pounce' ? 0.26 : 0.16, spin: blow === 'whirl' && u < 1 ? -PI * 2 * ramp(0.12, 1, u) : 0 });
    const [fb, lr] = trappings(m, dt, C);
    trail(m, dt, C, fb, lr - (blow === 'whirl' ? 1.1 * up : 0), up);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p, fighter: F } = m.model;
    dropHeld(m, p.shield, dt, u, { from: 0.16, to: [-0.95, 0.15], turn: -0.6, over: PI / 2, weapon: F.second, as: 'droppedToo' });
    // The ends of his scarf are flung up as he goes over, and lie out on the ground past his head.
    const up = PI * 0.5 * ramp(0.08, 0.45, u) + PI * 0.52 * over;
    p.ends.forEach((links, k) => links.forEach((o, i) => {
      o.rotation.x += ((i ? 0.03 : up) - o.rotation.x) * soon(dt, 22);
      o.rotation.z += ((k ? -0.4 : 0.3) * over * (i ? -0.35 : 1) - o.rotation.z) * soon(dt, 6);
    }));
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  },
};

/** The two ends of his scarf: down his back as he stands, straight out behind him as he runs. */
function trail(m, dt, C, fb, lr, up) {
  const p = m.model.parts;
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const flap = min(1, C.pace * 0.8 + up * 0.6);
  p.ends.forEach((links, k) => stream(m, `end${k}`, links, dt, { back: 0.2 - lean * 0.55 + fb * 2.1 + up * 1.1, side: lr * 1.3 + (k ? -0.06 : 0.05), least: 0.2, rest: [0, -0.1, -0.05], flap, at: k * 1.9 }));
}

const LOOK = {
  kind: ROGUE_KIND, at: ROGUE_AT, held: 'dagger', shield: 'dagger', second: true, fists: true, skirts: 'skirts', skirtTop: -1.5, edge: EDGE, weapon: { grip: 0 }, hem: { stiff: 52, damp: 5.5 },
  gait: { stride: 1.12, lift: 0.18, swing: 0.8 },
  extra(p, hang) {
    p.ends = ROGUE_AT.ends.map((at) => {
      const links = [];
      for (const i of [0, 1, 2]) links.push(hang(links[i - 1] || p.body, i ? [0, -LAP, 0] : at, `strip${i}`));
      return links;
    });
    const [x, y, z] = ROGUE_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'pauldronR');
    p.capL = hang(p.body, [-x, y, z], 'pauldronL');
  },
};

export function buildDarkElfRogue() {
  return buildElf(darkElfRogueForm(), LOOK);
}
