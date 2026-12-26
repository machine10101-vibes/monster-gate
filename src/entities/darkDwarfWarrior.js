import { Vector3 } from 'three';
import { ramp } from './beastMoves.js';
import { WARRIOR_AT, darkDwarfWarriorForm } from './darkDwarfWarriorForm.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the Dark Dwarf Warrior goes about it (his body is src/entities/darkDwarfWarriorForm.js): planted wide, both hands on
 * the hammer and his chin down behind his beard. He brings it over and down, swings it across him from the hip, or fetches
 * it up off the ground under your chin.
 */
const { sin, abs, max, PI } = Math;

const CALM = stance({ lean: 0.03, twist: 0.1, turn: 0.05, crouch: 0.03, rx: -1.01, ry: -0.64, rz: -0.17, re: -0.6, rb: -0.46, ra: 1.27, two: 1, lx: -0.3, lz: 0.2, le: -1.1, x0: -0.05, z0: 0.05, x1: 0.05, z1: -0.05, hx: 0.05 });
const UP = stance({ lean: 0.2, twist: 0.26, turn: 0.16, crouch: 0.12, rx: -1.24, ry: 0.09, rz: -0.46, re: -0.12, rb: -0.87, ra: 0.23, two: 1, z0: 0.2, z1: -0.16, x0: -0.04, x1: 0.08, hx: 0.02 }, CALM);

export const WARRIOR_KIND = {
  calm: CALM, up: UP,
  plain: ['smash', 'sweep', 'rise'],
  run: { lean: 0.3, twist: 0.1, turn: 0, crouch: 0.07 },
  habits: [
    // He strokes his beard; he beats his breastplate and growls; he hefts the hammer twice to feel the weight of it.
    (C) => ({ two: 0, lx: -0.75, ly: 0.5, lz: 0.05, le: -1.95 + 0.22 * sin(C.into * 9), hx: 0.12, hy: 0.22 }),
    (C) => { const k = abs(sin(C.into * 14)); return { two: 0, lx: -0.62, ly: 0.75, lz: 0.32 + 0.3 * k, le: -1.75, hx: -0.18, jaw: 0.24 + 0.1 * k, lean: -0.04 }; },
    (C) => { const k = max(0, sin(C.into * 11)); return { rx: CALM.rx - 0.22 * k, crouch: 0.05 - 0.04 * k, hx: 0.02 - 0.1 * k }; },
  ],
  blows: {
    smash: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.3, turn: 0.1, crouch: 0.02, rx: -2.94, ry: -1.26, rz: -0.5, re: -0.85, rb: -1.34, ra: 0.83, two: 1, z0: 0.14, z1: -0.16, jaw: 0.3, hx: -0.16, rr: -1.23 }, UP),
      stance({ lean: 0.7, tip: 0.24, twist: -0.12, turn: 0, crouch: 0.34, rx: -0.82, ry: -1.4, rz: 1.19, re: -1.12, rb: 1.37, ra: 0.99, two: 1, z0: 0.36, z1: -0.3, jaw: 0.5, hx: -0.24, rr: 1.36 }, UP), { swing: 0.16, past: 0.03, hold: 0.34, back: 0.6 },
    ],
    sweep: [
      stance({ lean: 0.08, twist: 1.0, turn: 0.46, crouch: 0.16, rx: -1.32, ry: -0.39, rz: -0.5, re: -0.56, rb: -1.75, ra: 1.4, rr: 0.04, two: 1, z0: 0.28, z1: -0.2, hy: -0.55, jaw: 0.1 }, UP),
      stance({ lean: 0.24, twist: -0.85, turn: -0.4, crouch: 0.2, rx: -0.8, ry: -0.31, rz: 0.36, re: -2.1, rb: 0.23, ra: 0.16, rr: 1.6, two: 1, z0: 0.08, z1: 0.26, hy: 0.4, jaw: 0.45 }, UP), { swing: 0.19, late: 0.06, past: 0.16, hold: 0.28, back: 0.6 },
    ],
    rise: [
      stance({ lean: 0.5, tip: 0.1, twist: 0.85, turn: 0.4, crouch: 0.3, rx: -1.56, ry: -0.33, rz: -0.5, re: -0.39, rb: 1.36, ra: 0.57, two: 1, z0: 0.3, z1: -0.24, hx: -0.3, hy: -0.5, jaw: 0.1 }, UP),
      stance({ lean: -0.2, tip: -0.06, twist: -0.25, turn: -0.1, crouch: -0.02, rx: -1.41, ry: 0.19, rz: -0.43, re: -0.41, rb: -1.11, ra: -0.05, two: 1, z0: 0.26, z1: -0.1, u1: 0, hx: -0.32, jaw: 0.5, rr: -0.71 }, UP), { swing: 0.19, late: 0.02, past: 0.14, hold: 0.26, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.35, turn: 0.12, crouch: 0.08, rx: -0.6, rz: 0.6, re: -0.8, rb: -1.1, two: 0, lx: -0.9, lz: 0.85, le: -0.8, z0: 0.2, z1: -0.28, hx: 0.26, jaw: 0.35 }, CALM),
  beat: { breaths: 1.5, every: 3.4, slouch: 0.1 },
  fall: { way: -1, flat: 0.5, knees: 0.45, down: 0.95, drop: { from: 0.18, to: [1.15, 0.5], turn: 0.6, over: PI / 2, long: 0.5 } },
  each(m, dt, C, s, wind, blow) {
    hangings(m, dt, C);
    const g = m.game;
    if (s == null || !g?.fx?.emit) return;
    // The fire in the hammer spits as he gathers it up; it strikes sparks and dust out of the ground.
    const { hand } = m.model.parts;
    for (const { R } of monsterEvents(m, 'forge', 16, s < 0 && s > -wind * 0.7)) {
      hand.localToWorld(_v.set((R() - 0.5) * 0.3, (WARRIOR_AT.head[1] + (R() - 0.5) * 6) * DWARF_U, (R() - 0.5) * 0.6));
      g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.7, 0.5 + R(), (R() - 0.5) * 0.7, R() < 0.4 ? 0xffd890 : 0xff7a22, 0.04 + R() * 0.03, 0.5, 1.5);
    }
    if (blow === 'smash' && s >= 0 && s < 0.2 && m.rang !== m.stateN) {
      m.rang = m.stateN;
      hand.localToWorld(_v.set(0, WARRIOR_AT.head[1] * DWARF_U, 0));
      g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.2, 0x8a8078);
      g.fx.burst?.(_v.x, m.y + 0.12, _v.z, [0xffb45a, 0xff7a22, 0xfff0c0], 10, 2.8, 0.05, 0.4);
    }
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    hangCaps(p);
    // His beard is thrown up over his chin and settles on his chest.
    p.beard.rotation.set(0.12 * over - 0.5 * ramp(0.75, 0.95, u) * (1 - ramp(0.95, 1.4, u)), 0, 0.12 * over * (m.deadSide || 1));
    p.jaw.rotation.x = 0.28 * over;
  },
};
const _v = new Vector3();
const hangCaps = (p) => { for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4); };

const LOOK = {
  kind: WARRIOR_KIND, at: WARRIOR_AT, held: 'hammer', skirts: 'skirts', skirtTop: -1, edge: [WARRIOR_AT.head[1] - 4, WARRIOR_AT.head[1] + 4], weapon: { grip: -0.25, palm: 0.02, out: 0.8, span: [-0.48, -0.15] }, hem: { stiff: 90, damp: 8, wide: 0.2 },
};

export function buildDarkDwarfWarrior() {
  return buildDwarf(darkDwarfWarriorForm(), LOOK);
}
