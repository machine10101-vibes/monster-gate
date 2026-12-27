import { Vector3 } from 'three';
import { ramp } from './beastMoves.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { DWARF_U } from './dwarfForm.js';
import { fade, gather } from './elfRig.js';
import { BREAKER_AT, ironbreakerForm } from './ironbreakerForm.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How a Blackrock Ironbreaker goes about it (his body is src/entities/ironbreakerForm.js): he stands his watch with the axe
 * up beside him and a fist before his belt. When it comes to blows the plate on his left shoulder goes first: he hews across
 * from behind it, lends the axe his other hand to bring it straight down, or puts his chin on his chest and comes through you
 * behind the plate.
 */
const { sin, abs, max, PI } = Math;

const CALM = stance({ lean: -0.02, twist: 0.08, turn: 0.05, crouch: 0.02, rx: 0.49, ry: 0.28, rz: 0.13, re: -1.49, rb: -1.01, ra: -0.04, rr: 0.09, lx: 0.28, ly: 0.21, lz: 0.51, le: -1.48, x0: -0.05, z0: 0.05, x1: 0.05, z1: -0.05, hx: 0.05 });
const UP = stance({ lean: 0.14, twist: 0.55, turn: 0.3, crouch: 0.13, rx: 0.24, ry: 0.15, rz: 0.23, re: -2.2, rb: -0.91, ra: -0.17, rr: 0.24, lx: 0.02, ly: 0.35, lz: 1.14, le: -1.97, x0: -0.03, z0: 0.24, x1: 0.06, z1: -0.24, hx: 0.04, hy: -0.5 }, CALM);

export const BREAKER_KIND = {
  calm: CALM, up: UP,
  plain: ['side', 'overhead', 'lunge'],
  run: { lean: 0.32, twist: 0.4, turn: 0, crouch: 0.08, hy: -0.3 },
  habits: [
    // He tries the edge with his thumb; pulls at his beard and grumbles; raps his fist on his breastplate; and stretches his back till it cracks.
    (C) => ({ lean: 0.04, twist: 0.15, rx: -0.11, ry: -0.34, rz: 0.24, re: -1.59, rb: -0.96, ra: -0.38, rr: -0.94, lx: -1.35, ly: 0.43, lz: -0.21, le: -0.81 - 0.07 * sin(C.into * 7), hx: 0.12, hy: 0.24 }),
    (C) => ({ lx: -1.13 + 0.12 * sin(C.into * 5), ly: 0.58, lz: -0.21, le: -0.99 - 0.18 * sin(C.into * 5), hx: 0.1, hy: -0.12, jaw: 0.08 + 0.08 * max(0, sin(C.into * 13)) }),
    (C) => { const k = abs(sin(C.into * 9)); return { twist: 0.25, lx: -0.29 - 0.12 * k, ly: 0.4, lz: 0.39 + 0.25 * k, le: -1.67 + 0.25 * k, hx: -0.12, hy: -0.2 }; },
    (C) => { const k = ramp(0.1, 0.5, C.into) * (1 - ramp(0.75, 1.1, C.into)); return { lean: -0.02 - 0.16 * k, rx: -0.29, ry: 0.59, rz: 1.38, re: -2.16, rb: -0.83, ra: -0.32, rr: 1.34, lx: -1.05, ly: -0.52, lz: 1.39, le: -1.72, hx: -0.24 * k, jaw: 0.3 * k }; },
  ],
  blows: {
    // Across, from as far back as he can wind himself to well past his other side.
    side: [
      stance({ lean: 0.12, twist: 1.1, turn: 0.5, crouch: 0.18, fwd: -0.04, rx: -1.72, ry: 1.2, rz: -0.14, re: -2.2, rb: -1.48, ra: -0.02, rr: -0.17, lx: -0.28, ly: -0.11, lz: 0.37, le: -2.2, z0: 0.26, z1: -0.24, hy: -0.95, hx: 0.06, jaw: 0.1 }, UP),
      stance({ lean: 0.24, twist: -0.7, turn: -0.35, crouch: 0.2, fwd: 0.08, rx: -0.89, ry: -0.09, rz: -0.15, re: -1.63, rb: 0.02, ra: 0.13, rr: 1.34, lx: 0.27, ly: -0.11, lz: 1, le: -1.56, z0: 0.1, z1: 0.28, hy: 0.45, hx: -0.06, jaw: 0.45 }, UP), { swing: 0.19, late: 0.05, past: 0.16, hold: 0.28, back: 0.6 },
    ],
    // Straight down with both hands, into the floor.
    overhead: [
      stance({ lean: -0.22, tip: -0.08, twist: 0.5, turn: 0.2, crouch: 0.02, rx: -1.89, ry: -0.24, rz: -0.6, re: -0.33, rb: -2.75, ra: 0.74, rr: -0.32, two: 1, z0: 0.2, z1: -0.2, hx: -0.1, hy: -0.5, jaw: 0.3 }, UP),
      stance({ lean: 0.6, tip: 0.22, twist: -0.2, turn: -0.1, crouch: 0.3, fwd: 0.06, rx: -1.68, ry: 0.39, rz: -0.28, re: -0.08, rb: 0.31, ra: 0.23, rr: -0.65, two: 1, z0: 0.38, z1: -0.32, hx: -0.22, hy: 0.1, jaw: 0.5 }, UP), { swing: 0.17, late: 0.02, past: 0.03, hold: 0.34, back: 0.6 },
    ],
    // Through you: the plate first, his chin behind it and the axe trailing.
    lunge: [
      stance({ lean: 0.28, twist: 0.35, turn: 0.3, crouch: 0.26, fwd: -0.12, rx: 0.16, ry: 0.87, rz: 0.26, re: -1.92, rb: -1.11, ra: 1.5, rr: 0.36, lx: -0.23, ly: 0.5, lz: 1.09, le: -2.05, z0: 0.2, z1: -0.3, hx: 0.2, hy: -0.5 }, UP),
      stance({ lean: 0.56, tip: 0.04, twist: 0.72, turn: 0.45, crouch: -0.06, fwd: 0.22, side: -0.04, rx: 0.28, ry: 0.73, rz: 0.41, re: -1.54, rb: -1.02, ra: 1.5, rr: 0.39, lx: -0.43, ly: 0.21, lz: 1.14, le: -2.2, z0: 0.46, z1: -0.34, hx: 0.1, hy: -0.7, jaw: 0.4 }, UP), { swing: 0.16, late: 0.02, past: 0.08, hold: 0.3, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: 0.3, turn: 0.1, crouch: 0.1, rx: -0.09, ry: 0.4, rz: 0.45, re: -1.94, rb: -1.11, ra: -0.01, rr: 0.43, lx: -0.69, ly: -0.66, lz: 0.83, le: -1.66, z0: 0.2, z1: -0.3, hx: 0.24, jaw: 0.35 }, CALM),
  beat: { breaths: 1.4, every: 3.8, slouch: 0.08 },
  fall: { way: 1, flat: 0.62, knees: 0.62, down: 1.15, drop: { from: 0.05, to: [1.1, 0.5], turn: 0.6, over: PI / 2, long: 0.5 } },
  each(m, dt, C, s, wind, blow) {
    gather(m, dt, s, wind);
    hangings(m, dt, C);
    const g = m.game;
    if (s == null || !g?.fx?.emit) return;
    const { hand } = m.model.parts;
    // The edge spits as he gathers himself; it leaves sparks in the air behind it, and strikes them out of the ground.
    const hot = s < 0 ? s > -wind * 0.7 : s < 0.2 && blow !== 'lunge';
    for (const { R } of monsterEvents(m, 'forge', s < 0 ? 14 : 60, hot)) {
      hand.localToWorld(_v.set(0, (EDGE[0] + R() * (EDGE[1] - EDGE[0])) * DWARF_U, 9.4 * DWARF_U));
      g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 0.4 + R() * 0.8, (R() - 0.5) * 0.8, R() < 0.4 ? 0xffd890 : 0xff6a1a, 0.04 + R() * 0.03, 0.45, 1.8);
    }
    if (s >= 0 && s < 0.2 && m.rang !== m.stateN) {
      m.rang = m.stateN;
      if (blow === 'overhead') {
        hand.localToWorld(_v.set(0, BREAKER_AT.head[1] * DWARF_U, 9 * DWARF_U));
        g.fx.dust?.(_v.x, m.y, _v.z, 5, 1.2, 0x8a8078);
        g.fx.burst?.(_v.x, m.y + 0.12, _v.z, [0xffb45a, 0xff6a1a, 0xfff0c0], 12, 2.8, 0.05, 0.45);
      } else if (blow === 'lunge') {
        m.model.parts.capL.localToWorld(_v.set(-0.2, -0.1, 0.2));
        g.fx.burst?.(_v.x, _v.y, _v.z, [0xffe8b0, 0xd59f50, 0xffffff], 8, 2.4, 0.045, 0.35);
        g.fx.dust?.(m.x, m.y, m.z, 4, 1, 0x8a8078);
      }
    }
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    fade(m, dt);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    p.beard.rotation.set(0.12 * over - 0.4 * ramp(0.75, 0.95, u) * (1 - ramp(0.95, 1.4, u)), 0, 0.12 * over * (m.deadSide || 1));
    p.jaw.rotation.x = 0.28 * over;
  },
};
const EDGE = [BREAKER_AT.head[1] - 7, BREAKER_AT.head[1] + 5];
const _v = new Vector3();

const LOOK = {
  kind: BREAKER_KIND, at: BREAKER_AT, held: 'axe', skirts: 'skirts', skirtTop: -1, edge: [BREAKER_AT.head[1] - 6, BREAKER_AT.head[1] + 5], weapon: { grip: -0.25, palm: 0.02, out: 0.8, span: [-0.4, -0.12] }, hem: { stiff: 90, damp: 8, wide: 0.2 },
};

export function buildIronbreaker() {
  const model = buildDwarf(ironbreakerForm(), LOOK);
  // The heat of it is its own colour, not what the light makes of it.
  model.fire.toneMapped = false;
  return model;
}
