import { clamp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { offFloor } from './fighterMoves.js';
import { KEYS_AT, keepWardenForm, WARDEN_AT } from './keepWardenForm.js';
import { buildKnight, kneeling, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { monsterDice } from './monsterDice.js';
import { KNIGHT_U } from './plateForm.js';

/**
 * How the Keep Warden goes about it (his body is src/entities/keepWardenForm.js, the way any man moves
 * src/entities/man.js): the Demon Knight's sword in one fist and the Holy Knight's hammer in the other, and he strikes with
 * either, or shuts them both on you like a gate. The fire in him rises with the sword and the light with the hammer. Struck
 * down he goes to one knee, the weld down the middle of him burns through, and each half falls to its own side.
 */
const { sin, abs, max, PI } = Math;

const CALM = stance({ lean: 0.04, twist: 0.08, turn: 0.04, crouch: 0.03, rx: -0.02, rz: 0.44, re: -1.12, rb: -0.85, ra: 0.3, lx: 0.02, lz: 0.42, le: -1.15, sp: 0.72, sy: -0.34, sr: 0.06, x0: -0.06, z0: 0.05, x1: 0.06, z1: -0.05, hx: 0.05 });
const UP = stance({ lean: 0.2, twist: 0.2, turn: 0.14, crouch: 0.11, rx: -0.22, rz: 0.6, re: -1.2, rb: -0.66, ra: 0.12, lx: -0.62, lz: 0.5, le: -1.05, sp: 0.62, sy: -0.2, sr: -0.1, x0: -0.05, z0: 0.18, x1: 0.08, z1: -0.18, hx: 0.02 }, CALM);
/** His white shoulder down before him, the hammer tucked in under it and the sword trailing. */
const RAM = stance({ lean: 0.5, tip: 0.14, twist: 0.72, turn: 0.4, roll: -0.12, crouch: 0.2, rx: 0.55, rz: 0.5, re: -1.0, rb: -0.35, ra: 0.5, lx: -0.55, ly: 0.7, lz: 0.1, le: -1.75, sp: 0.35, sy: 0.5, z0: 0.34, z1: -0.4, hx: -0.18 }, UP);
/** The sword up over his head, the hammer held away from him. */
const HIGH = stance({ lean: -0.18, tip: -0.06, twist: 0.3, turn: 0.1, crouch: 0.03, rx: -2.85, rz: 0.16, re: -0.35, rb: -1.75, ra: 0, lx: -0.3, lz: 0.85, le: -0.9, sp: 0.7, sy: -0.8, z0: 0.14, z1: -0.14, hx: -0.25 }, UP);
/** The hammer up to the sky, the sword held away from him. */
const CALL = stance({ lean: -0.16, tip: -0.05, twist: -0.3, turn: -0.12, crouch: 0, rx: 0.1, rz: 0.8, re: -0.8, rb: -0.4, ra: 0.5, lx: -2.8, lz: 0.2, le: -0.3, sp: 0.02, sy: 0, z0: -0.12, z1: 0.14, hx: -0.32 }, UP);

/** What each blow is struck with: 1 the sword, -1 the hammer, 0 both. */
const WITH = { cleave: 1, hellfire: 1, rush: -0.4, smash: -1, smite: -1, shut: 0 };

export const WARDEN_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['cleave', 'smash', 'shut'],
  run: { lean: 0.26, twist: 0.08, turn: 0, rx: 0.02, rz: 0.52, re: -1.05, rb: -0.5, ra: 0.1, lx: -0.05, lz: 0.5, le: -1.15, sp: 0.85, sy: -0.25, crouch: 0.07 },
  habits: [
    // He looks to the one keep, and to the other; he weighs the one against the other; he knocks the hammer on the flat of
    // the sword, twice, and waits.
    (C) => { const k = clamp(1.6 * sin(C.into * 6.3), -1, 1); return { hy: 0.85 * k, hx: -0.05, twist: -0.16 * k, turn: -0.06 * k, lean: 0 }; },
    (C) => { const k = sin(C.into * 8.4); return { rx: -0.55 - 0.3 * k, rz: 0.5, re: -1.0, rb: -0.95, ra: 0.2, lx: -0.55 + 0.3 * k, lz: 0.5, le: -1.0, sp: 0.6, sy: -0.2, roll: 0.05 * k, hz: 0.07 * k, twist: 0, turn: 0 }; },
    (C) => { const k = abs(sin(C.into * 17)); return { rx: -0.75, rz: -0.02, re: -1.2, rb: -1.0, ra: -0.1, lx: -0.72, ly: 0.28 + 0.22 * k, lz: 0.1, le: -1.2, sp: 0.62, sy: 0.1 + 0.25 * k, sr: -0.1 - 0.4 * k, twist: 0, turn: 0, hx: 0.14 }; },
  ],
  blows: {
    // The sword, across from behind his shoulder.
    cleave: [
      stance({ lean: 0.02, twist: 1.1, turn: 0.48, crouch: 0.13, rx: -1.35, rz: 1.0, re: -0.95, rb: -0.75, ra: 0.75, rr: 1.3, lx: -0.75, lz: 0.5, le: -1.05, sp: 0.6, sy: -0.35, z0: 0.28, z1: -0.24 }, UP),
      stance({ lean: 0.32, twist: -0.95, turn: -0.42, crouch: 0.2, rx: -1.35, rz: -0.3, re: -0.16, rb: 0.14, ra: -0.85, rr: 1.45, lx: 0.45, lz: 0.75, le: -0.8, sp: 0.8, sy: -1.2, z0: 0.1, z1: 0.26 }, UP), { swing: 0.2, late: 0.08, past: 0.14, hold: 0.28, back: 0.55 },
    ],
    // The hammer, up over his left shoulder and down.
    smash: [
      stance({ lean: -0.22, tip: -0.07, twist: -0.62, turn: -0.26, crouch: 0.03, rx: -0.75, rz: 0.55, re: -1.2, rb: -0.8, ra: 0.3, lx: -2.55, lz: 0.34, le: -1.05, sp: -0.75, sy: 0, z0: -0.18, z1: 0.24, hx: 0.04 }, UP),
      stance({ lean: 0.56, tip: 0.18, twist: 0.5, turn: 0.26, crouch: 0.2, rx: 0.4, rz: 0.8, re: -0.8, rb: -0.5, ra: 0.5, lx: -1.2, lz: -0.08, le: -0.16, sp: 1.95, sy: 0.04, z0: 0.44, z1: -0.32, hx: 0.04 }, UP), { swing: 0.2, past: 0.05, hold: 0.34, back: 0.58 },
    ],
    // Both flung wide, and shut on whoever stands between them.
    shut: [
      stance({ lean: -0.2, tip: -0.05, twist: 0, turn: 0, crouch: 0.08, rx: -1.25, rz: 1.25, re: -0.55, rb: -0.5, ra: 1.0, rr: 1.3, lx: -1.25, lz: 1.25, le: -0.55, sp: 0.1, sy: -0.1, sr: 0.75, z0: 0.16, z1: -0.16, hx: 0.06 }, UP),
      stance({ lean: 0.42, tip: 0.12, twist: 0, turn: 0, crouch: 0.2, fwd: 0.06, rx: -1.25, rz: -0.12, re: -0.4, rb: 0.05, ra: -0.3, rr: 1.4, lx: -1.0, ly: 0.12, lz: -0.05, le: -0.6, sp: 0, sy: 1.75, sr: 1.4, z0: 0.4, z1: -0.34, hx: -0.02 }, UP), { swing: 0.2, late: 0.03, past: 0.08, hold: 0.3, back: 0.58 },
    ],
    // The tour of his ground: he charges behind his shoulder, calls the light down on the hammer, and drives the sword into
    // the earth so that the fire runs from it.
    rush: [RAM, stance({ lean: 0.62, crouch: 0.16, twist: 0.95, lx: -0.7 }, RAM), { swing: 0.12, past: 0.04, hold: 0.5, back: 0.55 }],
    smite: [CALL, stance({ lean: 0.2, crouch: 0.1, twist: 0.1, turn: 0.05, lx: -1.7, le: -0.3, sp: 1.0, hx: 0.02 }, CALL), { swing: 0.18, past: 0.06, hold: 0.5, back: 0.55 }],
    hellfire: [
      HIGH,
      stance({ lean: 0.62, tip: 0.2, twist: -0.1, turn: -0.05, crouch: 0.36, rx: -1.0, rz: -0.1, re: -0.5, rb: 1.05, ra: 0, lx: 0.2, lz: 0.75, le: -0.95, sp: 0.7, sy: -0.9, z0: 0.42, z1: -0.4, hx: -0.1 }, UP), { swing: 0.22, past: 0.05, hold: 0.55, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: -0.24, turn: -0.1, crouch: 0.13, rx: -0.5, rz: 0.75, re: -0.8, rb: -0.7, ra: 0.4, lx: -0.5, lz: 0.7, le: -0.9, sp: 0.5, sy: -0.6, z0: 0.2, z1: -0.34, hx: 0.25 }, CALM),
  beat: { breaths: 1.4, every: 4 },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.85 + 0.02, -0.9, 0.8), z: clamp(lr - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.45, 0.45), stiff: 42, damp: 6.5 });
    // The keys of both keeps knock against his thigh.
    swing(m, 'keys', p.keys, dt, { x: Math.min(-0.03, p.legL.rotation.x * 0.8) - p.hip.rotation.x - max(0, fb) * 0.2, z: lr * 1.6, stiff: 90, damp: 4.5 });
    burn(m, dt, s, wind, WITH[blow] ?? 0);
  },
  /** What of him the sparks run off as a blow gathers: [the thing, 1 fire or -1 light]. */
  gathers(m, blow) {
    const p = m.model.parts;
    const w = WITH[blow] ?? 0;
    return [...(w >= 0 ? [[p.sword, m.model.edge, 1]] : []), ...(w <= 0 ? [[p.shield, HAMMER_EDGE, -1]] : [])];
  },
  /** The weld goes, and there is nothing between the two halves of him. */
  apart(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const R = m.boneFall ? null : monsterDice(m, 'apart');
    const SPLIT = 1.1;
    if (!m.sundered) kneel(m, u);
    const D = (m.comes ||= (() => {
      const r = () => R() - 0.5;
      const rigid = (o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, bounce: 0.16, ...more });
      return [
        rigid(p.hand, 0.98, [1.0 + r() * 0.3, 0.9, 0.9], [1.2, 1.4, -1.4], 'side', { bounce: 0.3 }),
        rigid(p.shield, 0.94, [-1.1 + r() * 0.3, 0.8, 0.8], [1.4, 0.5, 1.6], 'side', { bounce: 0.2 }),
        // Each goes over on its own shoulder, as it knelt.
        rigid(p.hip, SPLIT, [2.2, 0.5, -0.15 + r() * 0.3], [0.1, -0.5, -1.5], 'side', { big: true }),
        rigid(p.white, SPLIT, [-2.4, 0.3, 0.1 + r() * 0.3], [0.2, 0.6, 2.7], 'side', { big: true }), rigid(p.cape, SPLIT + 0.36, [-0.5, 0.4, -0.7], [-0.6, 0, 1.2], 'flat', { bounce: 0 }),
        // What was only strapped on comes away as they land.
        rigid(p.capR, SPLIT + 0.52, [0.9, 1.6, 0.9 + r()], [2, r(), -3], 'top'), rigid(p.capL, SPLIT + 0.48, [-1, 1.7, 0.8 + r()], [2, r(), 3.4], 'top'),
        rigid(p.head, SPLIT + 0.56, [0.8, 1.3, 0.5], [1, 0.6, -2], 'side'), rigid(p.headW, SPLIT + 0.52, [-0.8, 1.5, 0.3], [1, -0.6, 2.4], 'side'),
      ];
    })());
    if (u >= SPLIT - 0.02) sunder(m);
    // The arm under each is folded in by the fall.
    for (const [arm, from, to] of m.folds || []) arm.quaternion.slerpQuaternions(from, to, ramp(SPLIT, SPLIT + 0.4, u));
    // The weld blazes from the top down, and there is a last light in each half as it falls.
    const out = u < SPLIT ? 1 + 1.3 * smooth(u / SPLIT) : 2.3 * (1 - ramp(SPLIT, SPLIT + 0.9, u)) + 0.12;
    light(m, out * (0.85 + 0.15 * sin(u * 43) * sin(u * 29)), 0);
    return fallApart(m, u, D, onHit);
  },
};

const HAMMER_EDGE = [11, 17.6].map((v) => v * KNIGHT_U);

/** Everything on the white side of him is hung from one joint of its own, where it is. */
function sunder(m) {
  const p = m.model.parts;
  if (m.sundered) return;
  m.sundered = true;
  m.obj.updateWorldMatrix(true, true);
  for (const o of [p.hipW, p.bodyW, p.headW, p.armL, p.capL, p.legL, p.tasL, p.cape, p.keys]) if (o.parent !== m.obj) p.white.attach(o);
  m.folds = [[p.armL, 0.5], [p.armR, -0.3]].map(([arm, inward]) => { const from = arm.quaternion.clone(); return [arm, from, arm.clone(false).rotateZ(inward).quaternion]; });
}

/** His fire and his light: low as he stands, and the one or the other blazes as its blow gathers. Shared, as all he does is. */
function burn(m, dt, s, wind, by) {
  const t = m.t + (m.phase || 0);
  const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const to = (calm ? 0.76 : 0.94) + 0.7 * up + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.28 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  // With nothing else to do they take turns.
  const way = s == null ? 0.35 * sin(t * 0.9) : by * up;
  m.fireWay = (m.fireWay ?? 0) + (way - (m.fireWay ?? 0)) * soon(dt, 9);
  light(m, m.fire * (1 + 0.06 * sin(t * 7.3) + 0.05 * sin(t * 12.1 + 1)), m.fireWay);
}
/** `k` 1 is as it is painted. `way`: over to the fire (1) or to the light (-1). */
function light(m, k, way) {
  const a = clamp(k, 0, 2);
  m.model.fire.color.setRGB(a ** 0.9 * (1 + 0.55 * way), a, a ** 0.9 * (1 - 0.55 * way));
}

/** One knee down, the sword's point on the ground before him and the hammer's head beside him, his head going down. */
function kneel(m, u) {
  const bow = ramp(0.45, 1, u);
  const shake = u > 0.5 ? sin(u * 61) * 0.016 * bow : 0;
  kneeling(m, u, {
    body: [0.2 + 0.24 * bow, shake, 0], head: [0.2 + 0.36 * bow, 0, shake * 2],
    armL: [-0.55, 0, -0.5], elbowL: [-0.5 + 0.1 * bow, 0, 0], armR: [-0.75, 0, 0.25], elbowR: [-0.55, 0, 0], hand: [PI / 2 + 0.75 + 0.3 * bow, 0, 0],
  });
  const { shield } = m.model.parts;
  if (shield.parent !== m.obj) {
    const T = (m.lowers ||= shield.quaternion.clone());
    shield.rotation.set(PI / 2 + 0.95 + 0.2 * bow, 0, 0);
    shield.quaternion.slerpQuaternions(T, shield.quaternion.clone(), smooth(clamp(u / 0.5, 0, 1)));
    offFloor(m, m.model.fighter.second);
  }
}

export function buildKeepWarden() {
  const model = buildKnight(keepWardenForm(), {
    kind: WARDEN_KIND, burns: true, held: 'sword', shield: 'hammer', second: true, at: WARDEN_AT, edge: [3.5, 32],
    cloths: { cape: { top: -2, wide: 0.5, stiff: 30, damp: 5, behind: true } },
    extra(p, hang) {
      p.cape = hang(p.body, WARDEN_AT.cape, 'cape');
      p.keys = hang(p.hip, KEYS_AT, 'keys');
      p.bodyW = hang(p.body, [0, 0, 0], 'chestW');
      p.headW = hang(p.head, [0, 0, 0], 'headW');
      p.hipW = hang(p.hip, [0, 0, 0], 'hipsW');
      p.white = hang(p.hip, [0, 0, 0], null);
    },
  });
  model.parts.strikers.push({ node: model.parts.shield, kind: 'blade' });
  light({ model }, 0.85, 0);
  return model;
}
