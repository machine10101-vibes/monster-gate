import { Vector3 } from 'three';
import { ramp } from './beastMoves.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { fade, gather } from './elfRig.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { SLAG_AT, slagmasterForm } from './slagmasterForm.js';

/**
 * How Gorrim, the Slagmaster, goes about it (his body is src/entities/slagmasterForm.js): heavy on his feet, the axe up on the
 * side of his iron arm, the crucible slopping on his back. He takes the axe in both hands to bring it down like a hammer on an
 * anvil, or throws it across him at the end of the iron arm, and either way the slag leaps out of the pot behind him.
 */
const { sin, cos, max, min, PI } = Math;

const hitch = (into) => (into > 0.36 && into < 0.72 ? sin(((into - 0.36) / 0.36) * 2 * PI) ** 2 : 0);
const slap = (into) => max(0, sin(into * 34)) ** 2 * ramp(0.12, 0.2, into) * (1 - ramp(0.8, 0.9, into));
const blown = (into) => ramp(0.2, 0.4, into) * (1 - ramp(0.68, 0.84, into));

const CALM = stance({ lean: 0.06, twist: 0.04, turn: 0.05, crouch: 0.03, rx: 0.57, ry: -0.1, rz: 0.77, re: -1.38, rb: -1.24, ra: 0.26, rr: -0.6, lx: 0.1, ly: 0.2, lz: 0.42, le: -0.7, x0: -0.08, z0: 0.06, x1: 0.08, z1: -0.06, hx: 0.04 });
const UP = stance({ lean: 0.22, twist: 0.24, turn: 0.16, crouch: 0.14, rx: 0.24, ry: -0.2, rz: 1.12, re: -1.88, rb: -0.33, ra: 0.28, rr: 0.48, lx: -0.4, ly: 0.2, lz: 0.62, le: -1.3, x0: -0.08, z0: 0.22, x1: 0.1, z1: -0.22, hx: -0.02, hy: -0.2 }, CALM);

export const SLAG_KIND = {
  calm: CALM, up: UP,
  plain: ['overhead', 'side'],
  run: { lean: 0.36, twist: 0.2, turn: 0, crouch: 0.08 },
  habits: [
    // He turns the axe over to look at its other edge; hitches the crucible up his back; slaps out his apron where it smoulders; and throws back his head and blows smoke through the grate.
    (C) => ({ lean: 0.04, twist: 0.1, rr: -0.6 - 1.1 * ramp(0.2, 0.4, C.into) * (1 - ramp(0.7, 0.9, C.into)), hx: 0.1, hy: -0.4, hz: 0.12 * sin(C.into * 9) }),
    (C) => ({ crouch: 0.05 + 0.1 * hitch(C.into), lean: 0.1 + 0.16 * hitch(C.into), hx: 0.12 - 0.2 * hitch(C.into), hy: 0.2 * sin(C.into * 6) }),
    (C) => ({ lean: 0.3, twist: 0.2, crouch: 0.12, lx: -0.5 - 0.16 * slap(C.into), ly: 0.3, lz: -0.16 - 0.1 * slap(C.into), le: -0.95 + 0.6 * slap(C.into), hx: 0.34, hy: 0.06 }),
    (C) => { const k = blown(C.into); return { lean: 0.06 - 0.16 * k, hx: 0.04 - 0.42 * k, jaw: 0.7 * k, rb: -1.24 + 0.14 * k, lx: 0.1 - 0.1 * k, lz: 0.42 + 0.2 * k }; },
  ],
  blows: {
    overhead: [
      stance({ lean: -0.22, tip: -0.08, twist: 0.45, turn: 0.2, crouch: 0.02, rx: -1.29, ry: 0.31, rz: -1.12, re: -1.04, rb: -2.06, ra: 1.08, rr: -0.08, two: 1, z0: 0.2, z1: -0.2, hx: -0.1, hy: -0.4, jaw: 0.3 }, UP),
      stance({ lean: 0.6, tip: 0.2, twist: -0.2, turn: -0.1, crouch: 0.22, fwd: 0.06, rx: -1.54, ry: 0.38, rz: -0.37, re: -0.04, rb: 0.81, ra: 0.25, rr: -0.53, two: 1, z0: 0.38, z1: -0.28, hx: -0.22, hy: 0.1, jaw: 0.5 }, UP), { swing: 0.17, late: 0.02, past: 0.03, hold: 0.36, back: 0.6 },
    ],
    side: [
      stance({ lean: 0.1, twist: 1, turn: 0.45, crouch: 0.2, fwd: -0.04, rx: -0.49, ry: 0.95, rz: 0.3, re: -2.2, rb: -0.75, ra: 0.39, rr: 1.18, lx: -0.9, ly: 0.3, lz: 0.5, le: -1.2, z0: 0.3, z1: -0.24, hy: -0.8, hx: 0.06, jaw: 0.1 }, UP),
      stance({ lean: 0.24, twist: -0.75, turn: -0.35, crouch: 0.2, fwd: 0.08, rx: -0.56, ry: -0.33, rz: 0.03, re: -1.68, rb: -0.07, ra: 0.01, rr: 1.53, lx: 0.3, ly: -0.1, lz: 1, le: -1, z0: 0.1, z1: 0.28, hy: 0.4, hx: -0.06, jaw: 0.45 }, UP), { swing: 0.2, late: 0.04, past: 0.16, hold: 0.28, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.1, rx: 0.9, ry: 0.69, rz: -0.03, re: -1.91, rb: -0.77, ra: 0.56, rr: 0.27, lx: -0.69, ly: -0.3, lz: 0.9, le: -1.1, z0: 0.2, z1: -0.3, hx: 0.24, jaw: 0.35 }, CALM),
  beat: { breaths: 1.6, every: 3.8, slouch: 0.08 },
  fall: { way: 1, flat: 0.62, knees: 0.62, down: 1.2, drop: { from: 0.05, to: [1.2, 0.5], turn: 0.6, over: PI / 2, long: 0.5 } },
  each(m, dt, C, s, wind, blow) {
    gather(m, dt, s, wind);
    const [fb, lr] = hangings(m, dt, C);
    const { parts: p } = m.model;
    // The pot swings on its harness, heavy and late.
    const up = habitOf(m, 1) * hitch(C.into - 0.03);
    swing(m, 'crucible', p.crucible, dt, { x: max(0, fb) * 0.4 + C.pace * 0.05 * max(0, sin(C.a * 2)) ** 2 + 0.12 * up, z: lr * 0.4 + C.pace * 0.06 * sin(C.a), stiff: 64, damp: 6 });
    p.crucible.position.y = (SLAG_AT.crucible[1] + 1.4 * up) * DWARF_U;
    work(m, s, wind, blow, C);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    fade(m, dt);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    p.beard.rotation.set(0.12 * over - 0.4 * ramp(0.75, 0.95, u) * (1 - ramp(0.95, 1.4, u)), 0, 0.12 * over * (m.deadSide || 1));
    p.jaw.rotation.x = 0.28 * over;
    p.crucible.rotation.set(0.24 * ramp(0.5, 0.9, u) * (1 - ramp(0.95, 1.2, u)), 0, 0.1 * over * (m.deadSide || 1));
    // The slag runs out of it over his head, onto the floor.
    const g = m.game;
    if (g?.fx?.emit) for (const { R } of monsterEvents(m, 'spill', 46, u > 0.7 && u < 1.7)) {
      p.crucible.localToWorld(_v.set((R() - 0.5) * 9 * DWARF_U, SLAG_AT.slag[1] * DWARF_U, (SLAG_AT.slag[2] + (R() - 0.5) * 7) * DWARF_U));
      g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.7, 0.2 + R() * 0.4, 0.5 + R() * 0.9, HOT[(R() * 3) | 0], 0.06 + R() * 0.06, 0.9, -7);
    }
  },
};
/** How far over he has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === SLAG_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const HOT = [0xffb45a, 0xff7a22, 0xc8420e];
const EDGE = [SLAG_AT.head[1] - 6, SLAG_AT.head[1] + 5];
const _v = new Vector3();

/** What the fire on him does: the pipes smoke, the edges spit, and the slag leaps out of the pot as he strikes. */
function work(m, s, wind, blow, C) {
  const { parts: p } = m.model;
  const g = m.game;
  if (!g?.fx?.emit) return;
  const k = m.baseScale || 1;
  for (const { R } of monsterEvents(m, 'pipes', s != null ? 9 : 4, true)) {
    p.crucible.localToWorld(_v.set((R() < 0.5 ? -1 : 1) * SLAG_AT.pipe[0] * DWARF_U, SLAG_AT.pipe[1] * DWARF_U, SLAG_AT.pipe[2] * DWARF_U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, 0.7 + R() * 0.7, (R() - 0.5) * 0.3, R() < 0.34 ? 0xff7a22 : R() < 0.5 ? 0x3a3234 : 0x241e20, (0.05 + R() * 0.05) * k, 0.8, 0.5);
  }
  if (s == null) {
    // Sparks out of his apron; a gout of smoke, with fire in it, out of the mask.
    for (const { R } of monsterEvents(m, 'slaps', 26, habitOf(m, 2) > 0.5 && slap(C.into) > 0.6)) {
      p.skirts.localToWorld(_v.set(-0.12 + (R() - 0.5) * 0.24, -0.36, 0.4));
      g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 0.5 + R() * 0.8, (R() - 0.5) * 1.2, HOT[(R() * 3) | 0], 0.04 + R() * 0.03, 0.5, -3);
    }
    for (const { R } of monsterEvents(m, 'blows', 34, habitOf(m, 3) > 0.5 && blown(C.into) > 0.6)) {
      p.jaw.localToWorld(_v.set((R() - 0.5) * 0.1, -0.05, 0.22));
      const [x, z] = [sin(m.vyaw), cos(m.vyaw)];
      g.fx.emit(_v.x, _v.y, _v.z, x * 0.9 + (R() - 0.5) * 0.5, 0.9 + R() * 0.6, z * 0.9 + (R() - 0.5) * 0.5, R() < 0.3 ? 0xff7a22 : R() < 0.5 ? 0x4a4042 : 0x2c2628, (0.06 + R() * 0.07) * k, 0.8, 0.6);
    }
    return;
  }
  const hot = s < 0 ? s > -wind * 0.7 : s < 0.2;
  for (const { R } of monsterEvents(m, 'forge', s < 0 ? 14 : 60, hot)) {
    p.hand.localToWorld(_v.set(0, (EDGE[0] + R() * (EDGE[1] - EDGE[0])) * DWARF_U, (R() < 0.5 ? -9.4 : 9.4) * DWARF_U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 0.4 + R() * 0.8, (R() - 0.5) * 0.8, R() < 0.4 ? 0xffd890 : 0xff6a1a, 0.04 + R() * 0.04, 0.45, 1.8);
  }
  if (s >= 0 && s < 0.2 && m.rang !== m.stateN) {
    m.rang = m.stateN;
    p.crucible.localToWorld(_v.set(0, SLAG_AT.slag[1] * DWARF_U, SLAG_AT.slag[2] * DWARF_U));
    g.fx.burst?.(_v.x, _v.y, _v.z, HOT, 14, 3, 0.07, 0.7);
    if (blow === 'overhead') {
      p.hand.localToWorld(_v.set(0, SLAG_AT.head[1] * DWARF_U, 9 * DWARF_U));
      g.fx.dust?.(_v.x, m.y, _v.z, 7, 1.6, 0x8a8078);
      g.fx.burst?.(_v.x, m.y + 0.14, _v.z, [0xffb45a, 0xff6a1a, 0xfff0c0], 18, 3.4, 0.06, 0.5);
    }
  }
}

const LOOK = {
  kind: SLAG_KIND, at: SLAG_AT, held: 'axe', skirts: 'skirts', skirtTop: -1, edge: EDGE, weapon: { grip: -0.28, palm: 0.02, out: 0.8, span: [-0.46, -0.12] }, hem: { stiff: 80, damp: 8, wide: 0.2 },
  extra(p, hang) {
    p.crucible = hang(p.body, SLAG_AT.crucible, 'crucible');
  },
};

export function buildSlagmaster() {
  const model = buildDwarf(slagmasterForm(), LOOK);
  // The heat of it is its own colour, not what the light makes of it.
  model.fire.toneMapped = false;
  return model;
}
