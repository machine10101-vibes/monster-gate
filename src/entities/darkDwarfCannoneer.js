import { Vector3 } from 'three';
import { ramp } from './beastMoves.js';
import { CANNONEER_AT, darkDwarfCannoneerForm } from './darkDwarfCannoneerForm.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the Dark Dwarf Cannoneer goes about it (his body is src/entities/darkDwarfCannoneerForm.js): his left side to you, his feet
 * wide and the cannon low across him in both hands. He fires it from the hip, or heaves it up beside his cheek and sights
 * down it; either way it throws him back on his heels, and he has to haul it down again.
 */
const { sin, abs } = Math;

const CALM = stance({ lean: 0.02, twist: 0.44, turn: 0.2, crouch: 0.03, rx: -0.71, ry: -1.4, rz: -0.02, re: -1.01, rb: -0.2, ra: 0.33, two: 1, lx: -0.3, lz: 0.2, le: -1.1, x0: -0.05, z0: 0.1, x1: 0.05, z1: -0.08, hy: -0.5, hx: 0.03, rr: 0.63 });
const UP = stance({ lean: 0.14, twist: 0.42, turn: 0.26, crouch: 0.1, rx: -1.14, ry: -1.09, rz: -0.38, re: -1.03, rb: -0.28, ra: 0.23, two: 1, z0: 0.22, z1: -0.18, x0: -0.05, x1: 0.08, hy: -0.6, hx: 0.02, rr: 0.52 }, CALM);

export const CANNONEER_KIND = {
  calm: CALM, up: UP,
  plain: ['hip', 'sight'],
  run: { lean: 0.26, twist: 0.45, turn: 0.1, crouch: 0.07 },
  habits: [
    // He looks along the barrel and sniffs at it; he shakes his powder flask by his ear; he hitches the cannon up and spits.
    (C) => ({ hx: 0.24, hy: -0.3 + 0.12 * sin(C.into * 6), hz: 0.18, lean: 0.12 }),
    (C) => ({ two: 0, lx: -1.5, ly: 0.5, lz: 0.3 + 0.1 * sin(C.into * 40), le: -2, hz: -0.2, hy: -0.75, hx: 0.05 }),
    (C) => { const k = abs(sin(C.into * 9)); return { crouch: 0.05 - 0.05 * k, lean: 0.02 - 0.08 * k, hy: 0.35, jaw: 0.28 * k }; },
  ],
  blows: {
    // From the hip: he sets his feet and leans on it.
    hip: [
      stance({ lean: 0.26, tip: 0.06, twist: 0.44, turn: 0.34, crouch: 0.2, rx: -0.92, ry: -0.94, rz: -0.31, re: -1.21, rb: -0.17, ra: 0.27, two: 1, z0: 0.36, z1: -0.26, hx: 0.06, hy: -0.7, jaw: 0.05, rr: 0.19 }, UP),
      stance({ lean: -0.3, tip: -0.12, twist: 0.95, turn: 0.46, crouch: 0.08, fwd: -0.1, rx: -1.13, ry: -1.18, rz: -0.5, re: -0.9, rb: -1, ra: 0.08, two: 1, z0: 0.3, z1: -0.34, u0: 0.05, hx: -0.12, hy: -0.75, jaw: 0.55, rr: 0.61 }, UP), { swing: 0.035, past: 0.1, hold: 0.16, back: 0.62 },
    ],
    // Up beside his cheek: he closes one eye and sights down it.
    sight: [
      stance({ lean: 0.06, tip: 0.02, twist: 0.26, turn: 0.32, crouch: 0.1, rx: -1.09, ry: -0.76, rz: -0.17, re: -1.6, rb: -0.05, ra: 0.05, two: 1, z0: 0.32, z1: -0.24, hx: 0.08, hy: -0.7, hz: -0.22, jaw: 0.02, rr: 0.49 }, UP),
      stance({ lean: -0.36, tip: -0.16, twist: 1.0, turn: 0.5, crouch: 0.12, fwd: -0.12, rx: -1.48, ry: -0.92, rz: -0.5, re: -1.08, rb: -1.2, ra: -0.29, two: 1, z0: 0.26, z1: -0.38, u0: 0.07, hx: -0.2, hy: -0.6, jaw: 0.6, rr: 0.8 }, UP), { swing: 0.035, past: 0.12, hold: 0.18, back: 0.62 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.7, turn: 0.2, crouch: 0.1, two: 1, z0: 0.2, z1: -0.28, hx: 0.26, jaw: 0.35, rx: -0.91, ry: -1.28, rz: -0.24, re: -0.87, rb: -0.89, ra: 0.33, rr: 0.59 }, CALM),
  beat: { breaths: 1.6, every: 3.6, slouch: 0.1 },
  fall: { way: 1, flat: 0.5, knees: 0.6, down: 1.1, drop: { from: 0.04, to: [0.32, 0.95], turn: -0.35, over: 0, long: 0.42 } },
  each(m, dt, C) {
    hangings(m, dt, C);
    smoulder(m);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    // His beard is pushed up under his chin as he comes down on it.
    p.beard.rotation.set(-1.1 * ramp(0.7, 1.1, u), 0, 0.2 * over);
    p.jaw.rotation.x = 0.1 * over;
    if (u < 1.6) smoulder(m);
  },
};

const _v = new Vector3();
/** The match in his beard, and a thread of smoke from each end of it. */
function smoulder(m) {
  const fx = m.game?.vfx;
  if (!fx?.puff) return;
  for (const { R, k } of monsterEvents(m, 'match', 2.6, true)) {
    m.model.parts.beard.localToWorld(_v.fromArray(CANNONEER_AT.coals[k % 2]).multiplyScalar(DWARF_U));
    fx.puff(_v.x, _v.y, _v.z, (R() - 0.5) * 0.1, 0.35, (R() - 0.5) * 0.1, 0x9a96a0, 0.05, 1, { alpha: 0.3, grow: 2.6 });
  }
}

const LOOK = {
  kind: CANNONEER_KIND, at: CANNONEER_AT, held: 'cannon', skirts: 'skirts', skirtTop: -1, weapon: { grip: 0.25, palm: 0.02, out: 0.8, span: [0.16, 0.27] }, hem: { stiff: 80, damp: 8, wide: 0.2 },
  extra(p, hang) {
    p.gun = p.hand;
    p.muzzle = hang(p.hand, CANNONEER_AT.mouth, null);
    p.muzzle.name = 'muzzle';
  },
};

export function buildDarkDwarfCannoneer() {
  return buildDwarf(darkDwarfCannoneerForm(), LOOK);
}
