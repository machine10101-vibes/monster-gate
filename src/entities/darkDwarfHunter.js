import { Vector3 } from 'three';
import { ramp, soon } from './beastMoves.js';
import { HALF, HUNTER_AT, NOCK, TIP, darkDwarfHunterForm } from './darkDwarfHunterForm.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the Dark Dwarf Hunter goes about it (his body is src/entities/darkDwarfHunterForm.js): low and quiet, the crossbow across
 * him in both hands. He shoots from his cheek, or drops to one knee to do it; the string leaps forward, and he hauls it back
 * and lays another bolt on before he takes a step. Left alone he reads the ground, tries the wind, or looks along the bow.
 */
const { sin, cos, hypot, atan2, max } = Math;

const CALM = stance({ lean: 0.1, twist: 0.37, turn: 0.2, crouch: 0.06, rx: -0.48, ry: -1.26, rz: 0.17, re: -1.11, rb: -0.12, ra: 0.38, rr: 0.45, two: 1, lx: -0.3, lz: 0.2, le: -1.1, x0: -0.05, z0: 0.12, x1: 0.05, z1: -0.1, hy: -0.45, hx: 0.05 });
const UP = stance({ lean: 0.2, twist: 0.46, turn: 0.26, crouch: 0.14, rx: -1.01, ry: -1.3, rz: -0.06, re: -1.39, rb: -0.17, ra: 0.4, rr: 0.77, two: 1, z0: 0.24, z1: -0.2, x0: -0.05, x1: 0.08, hy: -0.6, hx: 0.02 }, CALM);

/** Where along the stock his left hand has hold of it, in metres from his right. */
const HOLD = 0.3;
/** How the shot goes, by seconds from the moment the bolt leaves: the string lies slack, he takes hold of it, it is drawn again, his hand is back where it was. */
const LOOSED = [0.3, 0.42, 0.68, 0.84];

export const HUNTER_KIND = {
  calm: CALM, up: UP,
  plain: ['cheek', 'knee'],
  run: { lean: 0.36, twist: 0.4, turn: 0.1, crouch: 0.1 },
  habits: [
    // He puts his fingers to the ground and reads it; he lifts his chin and tries the wind; he looks along the bow.
    (C) => ({ two: 0, crouch: 0.36, lean: 0.6, tip: 0.08, turn: 0, lx: -0.85, ly: 0.1, lz: 0.05, le: -0.25 + 0.07 * sin(C.into * 9), hx: 0.3 - 0.8 * ramp(0.55, 0.75, C.into), hy: 0.05, z0: 0.16, z1: -0.24 }),
    (C) => ({ hx: -0.24, hy: -0.1 + 0.5 * sin(C.into * 6.3), hz: 0.12, lean: 0.03, crouch: 0.02 }),
    (C) => ({ hx: 0.2 + 0.03 * sin(C.into * 13), hy: -0.55, hz: -0.24, lean: 0.16 }),
  ],
  blows: {
    cheek: [
      stance({ lean: 0.1, tip: 0.02, twist: 0.39, turn: 0.32, crouch: 0.12, rx: -1.61, ry: -1.19, rz: -0.14, re: -1.45, rb: -0.38, ra: -0.18, rr: 1.1, two: 1, z0: 0.32, z1: -0.24, hx: 0.08, hy: -0.7, hz: -0.22, jaw: 0.02 }, UP),
      stance({ lean: -0.06, tip: -0.04, twist: 0.8, turn: 0.38, crouch: 0.12, fwd: -0.04, rx: -1.72, ry: -1.27, rz: -0.34, re: -1.36, rb: -0.99, ra: -0.29, rr: 1.25, two: 1, z0: 0.3, z1: -0.28, hx: 0.02, hy: -0.7, hz: -0.1, jaw: 0.2 }, UP), { swing: 0.03, past: 0.05, hold: 0.2, back: 0.7 },
    ],
    // Down on his right knee, his left elbow over the other.
    knee: [
      stance({ lean: 0.2, tip: 0.03, twist: 0.27, turn: 0.3, crouch: 0.46, rx: -1.12, ry: -0.95, rz: -0.04, re: -1.64, rb: -0.08, ra: 0.26, rr: 0.64, two: 1, z0: 0.4, z1: -0.6, u1: 0.1, hx: 0.06, hy: -0.7, hz: -0.2, jaw: 0.02 }, UP),
      stance({ lean: 0.04, tip: -0.02, twist: 0.7, turn: 0.36, crouch: 0.46, fwd: -0.03, rx: -1.63, ry: -1.06, rz: -0.49, re: -1.23, rb: -0.76, ra: -0.25, rr: 0.85, two: 1, z0: 0.4, z1: -0.6, u1: 0.1, hx: 0.02, hy: -0.7, hz: -0.1, jaw: 0.2 }, UP), { swing: 0.03, past: 0.05, hold: 0.24, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.6, turn: 0.2, crouch: 0.1, two: 1, z0: 0.2, z1: -0.28, hx: 0.26, jaw: 0.35, rx: -0.19, ry: -1.4, rz: 0.54, re: -1.1, rb: -0.16, ra: 0.65, rr: 0.71 }, CALM),
  beat: { breaths: 1.8, every: 2.8, slouch: 0.1 },
  fall: { way: 1, flat: 0.5, knees: 0.42, down: 0.95, drop: { from: 0.04, to: [0.95, 0.35], turn: 0.5, over: 0, long: 0.42 } },
  each(m, dt, C, s) {
    hangings(m, dt, C);
    shoot(m, s);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    p.beard.rotation.set(0.1 * over - 0.45 * ramp(0.72, 0.92, u) * (1 - ramp(0.92, 1.35, u)), 0, 0.14 * over * (m.deadSide || 1));
    p.jaw.rotation.x = 0.26 * over;
    // He lies on his face, and the bear's hide over him.
    p.cloak.rotation.x += (-0.24 * over - p.cloak.rotation.x) * soon(dt, 9);
    p.cloak.rotation.z += (0 - p.cloak.rotation.z) * soon(dt, 6);
  },
};

/** The string and the bolt, `s` seconds after the shot: `at` how far up the stock the string is held, `hand` where his left hand is. */
export function bowAt(s) {
  const [slack, grip, drawn, done] = LOOSED;
  const [from, to] = NOCK;
  const held = HOLD / DWARF_U;
  if (s == null || s < 0 || s >= done) return { at: from, hand: held, bolt: true };
  // It flies forward and shivers.
  const back = ramp(grip, drawn, s);
  const at = s < grip ? to + 0.7 * cos(s * 120) * Math.exp(-s * 16) - (to - from) * max(0, 1 - s / 0.02) : to + (from - to) * back;
  const hand = s < slack ? held : s < grip ? held + (to - held) * ramp(slack, grip, s) : s < drawn ? at : from + (held - from) * ramp(drawn, done, s);
  return { at, hand, bolt: s > drawn + 0.05 };
}
const _v = new Vector3();
function shoot(m, s) {
  const { parts: p, fighter: F } = m.model;
  const { at, hand, bolt } = bowAt(s);
  // His hand is put on the stock before this is run: it is there one frame later.
  F.weapon.grip = hand * DWARF_U;
  lay(p, at);
  p.bolt.visible = bolt;
  const g = m.game;
  if (!g?.fx?.emit || !bolt) return;
  // The head of the bolt smoulders green.
  for (const { R } of monsterEvents(m, 'poison', s != null && s < 0 ? 14 : 3, true)) {
    p.muzzle.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 0.08, _v.y, _v.z + (R() - 0.5) * 0.08, (R() - 0.5) * 0.2, 0.25 + R() * 0.3, (R() - 0.5) * 0.2, R() < 0.4 ? 0xecffe2 : 0x4be262, 0.025 + R() * 0.02, 0.5, -0.4);
  }
}
/** Each half of the string from the end of the bow to where it is held. */
function lay(p, at) {
  for (const [o, side] of [[p.stringL, -1], [p.stringR, 1]]) {
    const [x, y] = [-side * TIP[0], at - TIP[1]];
    o.rotation.z = atan2(-x, y);
    o.scale.y = hypot(x, y) / HALF;
  }
}

const LOOK = {
  kind: HUNTER_KIND, at: HUNTER_AT, held: 'crossbow', skirts: 'skirts', skirtTop: -1, weapon: { grip: HOLD, palm: 0.02, out: 0.8, span: [0.1, 0.62] }, hem: { stiff: 74, damp: 7, wide: 0.2 },
  cloths: { cloak: { top: -2.5, wide: 0.2, stiff: 44, damp: 6, behind: true } },
  gait: { lift: 0.14 },
  extra(p, hang) {
    p.cloak = hang(p.body, HUNTER_AT.cloak, 'cloak');
    p.gun = p.hand;
    p.muzzle = hang(p.hand, HUNTER_AT.mouth, null);
    p.muzzle.name = 'muzzle';
    p.bolt = hang(p.hand, [0, NOCK[0], HUNTER_AT.high - 0.2], 'bolt');
    for (const [k, s] of [['stringL', -1], ['stringR', 1]]) p[k] = hang(p.hand, [s * TIP[0], TIP[1], HUNTER_AT.high], 'string');
    lay(p, NOCK[0]);
  },
};

export function buildDarkDwarfHunter() {
  return buildDwarf(darkDwarfHunterForm(), LOOK);
}
