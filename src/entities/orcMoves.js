import * as THREE from 'three';
import { lerp, ramp, soon } from './beastMoves.js';
import { blowTime, strokeOf } from './blow.js';
import { drape } from './drape.js';
import { dropHeld, fallFighter, makeFighter, poseFighter, stance, strokePose } from './fighterMoves.js';
import { monsterEvents } from './monsterDice.js';
import { strokesOf } from './serverAnim.js';

/**
 * How the orcs of the camps go about it (their bodies are in src/entities/orc.js, the way any fighter moves in
 * src/entities/fighterMoves.js). The scout is quick and never still, low behind his cleaver; the warrior carries his axe on
 * his shoulder and brings it down with both hands and all his weight; the warlock leans on his staff, bent over what he
 * holds in his other hand.
 */
const { sin, cos, PI, min, max } = Math;
const U = 0.032;

const SCOUT = stance({ lean: 0.17, twist: -0.16, turn: -0.06, crouch: 0.075, rx: -0.05, rz: 0.3, re: -1.0, rb: -0.3, ra: 0.1, lx: -0.12, lz: 0.26, le: -0.75, x0: -0.05, z0: -0.1, x1: 0.05, z1: 0.12, hx: -0.02 });
/** Out hunting he goes lower, the blade before him and the other hand out for his balance. */
const SCOUT_UP = stance({ lean: 0.27, twist: -0.3, turn: -0.12, crouch: 0.115, rx: -0.3, rz: 0.36, re: -1.15, rb: -0.5, ra: 0.05, lx: -0.2, lz: 0.5, le: -1.05, z0: -0.17, z1: 0.17 }, SCOUT);
const WARRIOR = stance({ lean: 0.03, twist: 0.12, turn: 0.04, crouch: 0.035, rx: -0.12, rz: 0.2, re: -1.78, rb: -2.28, lx: 0.02, lz: 0.2, le: -0.42, x0: -0.08, z0: 0.08, x1: 0.08, z1: -0.08 });
const WARRIOR_UP = stance({ lean: 0.14, twist: 0.36, turn: 0.18, crouch: 0.075, rx: -0.12, rz: 0.12, re: -1.02, rb: -0.92, two: 1, lx: -0.8, lz: 0, le: -0.9, z0: 0.17, z1: -0.17 }, WARRIOR);
const WARLOCK = stance({ lean: 0.2, twist: 0.06, crouch: 0.05, rx: -0.3, rz: 0.42, re: -0.9, rb: -1.6, lx: -0.12, lz: 0.16, le: -1.05, lw: -0.1, x0: -0.02, x1: 0.05, z1: 0.07, hx: 0.05 });
const WARLOCK_UP = stance({ lean: 0.27, twist: -0.12, turn: -0.06, crouch: 0.085, rx: -0.45, rz: 0.36, re: -0.85, rb: -1.45, lx: -0.5, lz: 0.4, le: -1.2, lw: -0.25, z0: -0.1, z1: 0.14 }, WARLOCK);

const CHOP = { swing: 0.17, past: 0.12, hold: 0.22, back: 0.5 };
const KIND = {
  orcscout: {
    calm: SCOUT, up: SCOUT_UP,
    run: { lean: 0.42, rx: 0.35, rz: 0.3, re: -1.1, rb: -0.35, crouch: 0.1, twist: 0, turn: 0 },
    // He sniffs the wind, tries the edge of his blade, and looks behind him.
    habits: [
      (C) => ({ hx: -0.32 + 0.05 * sin(C.into * 40), lean: 0.24, crouch: 0.1 }),
      (C) => ({ rx: -0.75, re: -1.35, rb: -1.35, rz: -0.12, lx: -0.85, le: -1.5, lz: -0.18, hx: 0.3, hy: 0.1 + 0.05 * sin(C.into * 24), twist: 0 }),
      { crouch: 0.17, lean: 0.36, hx: -0.12, lx: -0.7, le: -0.3, lz: 0.1 },
    ],
    strokes: [
      // The hack: over the shoulder and down across him.
      [stance({ lean: -0.05, twist: 0.85, turn: 0.3, tip: -0.06, crouch: 0.12, rx: -2.45, rz: 0.4, re: -1.2, rb: -2.75, rr: 0.25, lx: -1.25, lz: 0.2, le: -0.4, z0: 0.16, z1: -0.16, jaw: 0.12, hx: -0.05 }, SCOUT),
        stance({ lean: 0.52, twist: -0.62, turn: -0.28, tip: 0.12, crouch: 0.13, rx: -1.25, rz: -0.3, re: -0.2, rb: 0.42, ra: -0.35, rr: 0.5, lx: 0.65, lz: 0.55, le: -0.75, z0: -0.24, z1: 0.36, jaw: 0.42, hx: 0.05 }, SCOUT), CHOP],
      // The backhand, up from his other hip.
      [stance({ lean: 0.3, twist: -0.95, turn: -0.3, crouch: 0.16, rx: -0.95, rz: -0.75, re: -1.5, rb: 0.25, ra: -1.1, rr: -1.4, lx: 0.45, lz: 0.4, le: -0.9, z0: -0.1, z1: 0.2, jaw: 0.1 }, SCOUT),
        stance({ lean: 0.2, twist: 0.7, turn: 0.32, crouch: 0.1, rx: -1.55, rz: 0.6, re: -0.18, rb: -0.2, ra: 0.5, rr: -1.4, lx: -0.8, lz: 0.5, le: -0.6, z0: 0.3, z1: -0.1, jaw: 0.42 }, SCOUT), { swing: 0.17, late: 0.07, past: 0.16, hold: 0.22, back: 0.5 }],
      // The stab, with his whole length behind it.
      [stance({ lean: 0.12, twist: 0.7, turn: 0.35, crouch: 0.18, fwd: -0.08, rx: 0.42, rz: 0.12, re: -1.95, rb: -0.12, lx: -1.3, lz: 0.05, le: -0.25, z0: 0.14, z1: -0.24, jaw: 0.08 }, SCOUT),
        stance({ lean: 0.42, twist: -0.75, turn: -0.4, crouch: 0.2, fwd: 0.12, rx: -1.95, rz: -0.08, re: -0.06, rb: 0.05, lx: 0.75, lz: 0.6, le: -0.35, z0: -0.34, z1: 0.46, jaw: 0.42 }, SCOUT), { swing: 0.14, late: 0.01, past: 0.07, hold: 0.24, back: 0.5 }],
    ],
    beat: { breaths: 2.3, every: 2.6 },
    fall: { way: 1, flat: 0.45, drop: { to: [0.75, 0.95], turn: 0.5, over: PI / 2 } },
  },
  orcwarrior: {
    calm: WARRIOR, up: WARRIOR_UP,
    run: { lean: 0.3, twist: 0.1, turn: 0, rx: -0.05, rz: 0.12, re: -1.35, rb: -1.35, crouch: 0.06 },
    // He rolls his neck, hefts the axe on his shoulder, and stands it before him to lean on.
    habits: [
      (C) => ({ hz: 0.3 * sin(C.into * 9), hx: 0.1, lean: 0.06 }),
      (C) => { const h = Math.abs(sin(C.into * PI * 3)); return { rx: -0.12 - 0.3 * h, re: -1.78 + 0.1 * h, rb: -2.28 + 0.4 * h, crouch: 0.035 + 0.03 * (1 - h) }; },
      { lean: -0.06, hx: -0.18, lz: 0.42, le: -1.3, lx: 0.2, twist: 0.2 },
    ],
    strokes: [
      // The felling blow: right up over his head, on his toes, and down to the ground.
      [stance({ lean: -0.28, tip: -0.1, twist: 0.3, turn: 0.12, crouch: -0.005, rx: -2.72, rz: -0.12, re: -0.85, rb: -3.3, two: 1, z0: 0.2, z1: -0.16, jaw: 0.4, hx: 0.12 }, WARRIOR),
        stance({ lean: 0.72, tip: 0.24, twist: -0.18, turn: -0.08, crouch: 0.11, fwd: -0.04, rx: -1.45, rz: -0.2, re: -0.12, rb: 0.72, two: 1, z0: 0.22, z1: -0.22, jaw: 0.3, hx: 0.1 }, WARRIOR), { swing: 0.2, past: 0.09, hold: 0.34, back: 0.55 }],
      // The reaper: all the way round from behind him, at the height of a hunter's ribs.
      [stance({ lean: 0.14, twist: 1.15, turn: 0.5, crouch: 0.13, rx: -1.0, rz: 0.55, re: -0.7, rb: -0.2, ra: 0.9, rr: 1.35, two: 1, z0: 0.24, z1: -0.2, jaw: 0.12, x1: 0.14 }, WARRIOR),
        stance({ lean: 0.34, twist: -1.05, turn: -0.5, crouch: 0.13, rx: -1.4, rz: -0.35, re: -0.22, rb: 0.12, ra: -0.7, rr: 1.5, two: 1, z0: -0.12, z1: 0.26, jaw: 0.4, x1: 0.1 }, WARRIOR), { swing: 0.23, late: 0.1, past: 0.13, hold: 0.3, back: 0.55 }],
    ],
    beat: { breaths: 1.6, every: 3.6 },
    fall: { way: 1, flat: 0.46, knees: 0.5, down: 0.95, drop: { to: [0.95, 0.35], turn: 0.25, over: PI / 2, from: 0.16, long: 0.5 } },
  },
  orcwarlock: {
    calm: WARLOCK, up: WARLOCK_UP,
    run: { lean: 0.4, rx: -0.55, rb: -1.25, lx: -0.35, le: -1.3, crouch: 0.09 },
    // He mutters over his open hand, and he lifts his head to listen.
    habits: [
      (C) => ({ lx: -0.72 + 0.06 * sin(C.into * 17), ly: 0.25, le: -1.55, lz: -0.05, lw: -0.4, hx: 0.34, hy: -0.35, jaw: 0.08 + 0.08 * sin(C.into * 60) }),
      { hx: -0.24, lean: 0.1, hz: 0.14, rb: -1.6 },
      (C) => ({ rx: -0.72, re: -0.85, rb: -1.35 + 0.1 * sin(C.into * 12), hx: -0.12, hy: 0.3 }),
    ],
    strokes: [
      // He gathers it over his head and flings it from the shoulder.
      [stance({ lean: -0.1, tip: -0.05, twist: -0.5, turn: -0.2, crouch: 0.05, rx: -0.95, rz: 0.4, re: -0.6, rb: -1.5, lx: -2.35, lz: 0.45, le: -0.75, lw: -0.5, z0: 0.12, z1: -0.1, jaw: 0.22, hx: -0.12, hy: -0.12 }, WARLOCK),
        stance({ lean: 0.42, tip: 0.1, twist: 0.55, turn: 0.25, crouch: 0.14, rx: -0.15, rz: 0.55, re: -0.7, rb: -1.35, lx: -1.6, lz: -0.12, le: -0.08, lw: 0.35, z0: 0.34, z1: -0.14, jaw: 0.45, hx: 0 }, WARLOCK), { swing: 0.15, late: 0.01, past: 0.14, hold: 0.3, back: 0.55 }],
    ],
    beat: { breaths: 1.8, every: 3.2 },
    fall: { way: -1, flat: 0.45, drop: { to: [0.8, -0.7], turn: 2.7 } },
  },
};
/** What each holds: how it lies in the fist, and where the other hand takes it. */
const HELD = {
  orcscout: (p) => ({ node: p.hand, off: -PI / 2, roll: 'y', way: -1, grip: 0 }),
  orcwarrior: (p) => ({ node: p.hand, off: PI / 2, roll: 'y', way: 1, grip: 0.42, span: [0.24, 0.62], palm: 0.1, out: 0.55 }),
  orcwarlock: (p) => ({ node: p.hand, off: PI / 2, roll: 'y', way: 1, grip: 0.3, slide: 0.5 }),
};
export const ORCS = Object.keys(KIND);

/** Stands a finished orc (its ankles and wrists cut: src/entities/limbJoints.js) on its feet, ready to move. */
export function fightingOrc(type, model) {
  const p = model.parts;
  const skirt = [];
  p.cloth.traverse((o) => { if (o.isMesh) skirt.push(o); });
  const robe = type === 'orcwarlock';
  makeFighter(model, {
    weapon: HELD[type](p), jaw: p.chin, ears: p.ears, hip: p.body.parent, wide: 0.02,
    drapes: skirt.map((mesh) => drape(mesh, { top: -(robe ? 4 : 2) * U, legs: [-6.2 * U, 6.2 * U], stiff: robe ? 60 : 90, damp: robe ? 6.5 : 9 })),
    lift: robe ? 0.12 : 0.17, stride: robe ? 0.86 : 1, swing: type === 'orcwarrior' ? 0.8 : 1,
  });
  standOrc(type, model);
  return model;
}

/** The way it stands in the codex and wherever nothing moves it. */
function standOrc(type, model) {
  const { calm } = KIND[type];
  const still = { model, type, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0 };
  poseFighter(still, 1, calm, { t: 0, rate: 60 });
}

const _hand = new THREE.Vector3();
/** Its pose this frame. */
export function poseOrc(m, dt, { t, hk = 0, look = 0 }) {
  const O = KIND[m.type];
  const p = m.model.parts;
  const st = m.state || 'idle';
  const s = blowTime(m);
  const B = (m.orc ||= { up: 0, orb: 0 });
  const calmly = /^(idle|wander)$/.test(st);
  B.up += ((calmly ? 0 : 1) - B.up) * soon(dt, 5);
  const stand = {};
  for (const k in O.calm) stand[k] = lerp(O.calm[k], O.up[k], B.up);
  const n = strokeOf(m, strokesOf(m.type)) % O.strokes.length;
  const how = O.strokes[n];
  const hot = s != null && s < (how[2].hold ?? 0.24) + (how[2].back ?? 0.5);
  const T = hot ? strokePose(stand, how, s, m.blow.wind) : stand;
  const C = poseFighter(m, dt, T, {
    t, hk, look, calm: hot ? 0 : 1, rate: hot ? 16 + 60 * ramp(-m.blow.wind * 0.6, -0.2, s) : 10, habits: O.habits, run: O.run, slouch: 0.08, ...O.beat,
  });

  if (p.orb) {
    /* The fel fire: it gathers in his palm, draws breath as it is about to go, and is gone with the throw. */
    const wind = m.blow?.wind || 0.8;
    const got = hot && s < 0 ? ramp(-wind, -wind * 0.25, s) : 0;
    const muse = calmly && B.up < 0.3 && C.what * 0.999 * 4 < 1 ? 0.34 * (m.fighting.habit || 0) : 0;
    const size = max(got * (1 + 0.28 * ramp(-0.22, 0, s ?? 0)), muse);
    B.orb += (size - B.orb) * soon(dt, size < B.orb ? 30 : 16);
    if (hot && s >= 0) B.orb = 0;
    p.orb.visible = B.orb > 0.02;
    if (p.orb.visible) {
      p.orb.scale.setScalar(B.orb * (1 + sin(t * 31) * 0.06 + sin(t * 47) * 0.04));
      p.orb.rotation.set(t * 2.1, t * 3.4, 0);
      p.orb.getWorldPosition(_hand);
      m.game?.vfx?.glowNow?.(_hand.x, _hand.y, _hand.z, 0x5ee82c, 0.6 + B.orb * 1.7, 0.85 * min(1, B.orb + 0.2));
      // Sparks run in to it from the air about him.
      for (const { R } of monsterEvents(m, 'fel', 26, got > 0.1)) {
        const a = R() * PI * 2;
        const h = R() * 1.2 - 0.6;
        const r = 0.5 + R() * 0.5;
        m.game?.fx?.emit?.(_hand.x + cos(a) * r, _hand.y + h, _hand.z + sin(a) * r, (-cos(a) * r) / 0.34, -h / 0.34, (-sin(a) * r) / 0.34, R() < 0.4 ? 0xdcffb4 : 0x5ee82c, 0.04 + R() * 0.04, 0.34, 0);
      }
    }
  }
  return 0;
}

/** Struck down: the knees go, then the rest of him, and what he held rings on the ground beside him. */
export function fallOrc(m, dt, u, side) {
  const O = KIND[m.type].fall;
  const p = m.model.parts;
  if (p.orb) p.orb.visible = false;
  const F = fallFighter(m, dt, u, side, O);
  dropHeld(m, p.hand, dt, u, { ...O.drop, to: [O.drop.to[0], O.drop.to[1]] });
  return F;
}
