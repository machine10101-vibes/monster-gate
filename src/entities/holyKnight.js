import { clamp, lerp, ramp, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { fallFighter, holdOn } from './fighterMoves.js';
import { HOLY_AT, holyKnightForm } from './holyKnightForm.js';
import { buildKnight, kneeling, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U } from './plateForm.js';

/**
 * How the Holy Knight goes about it (his body is src/entities/holyKnightForm.js, the way any man moves
 * src/entities/man.js): upright and unhurried, the great hammer across him in both hands and his cape behind him. The
 * crosses let into his plate shine brighter as a blow gathers. Struck down he plants the hammer and kneels at it, the light
 * goes up out of him, and he falls on his face with his cape over him.
 */
const { sin, abs, max } = Math;

const CALM = stance({ lean: 0, twist: 0.24, turn: 0.1, crouch: 0.015, rx: 0.05, ry: -0.85, rz: 0.58, re: -1.43, rb: -0.85, ra: 0.94, two: 1, lx: -0.5, lz: 0.1, le: -1.1, x0: -0.05, z0: 0.07, x1: 0.05, z1: -0.07, hx: 0.02 });
const UP = stance({ lean: 0.12, twist: 0.3, turn: 0.2, crouch: 0.08, rx: -0.15, ry: -0.81, rz: 0.28, re: -1.42, rb: -1.05, ra: 0.88, x0: -0.05, z0: 0.2, x1: 0.06, z1: -0.18, hx: 0.02 }, CALM);
const OVER = stance({ lean: -0.26, tip: -0.09, twist: 0.35, turn: 0.12, crouch: 0, rx: -2.24, ry: -0.42, rz: -0.49, re: -0.74, rb: -3.07, ra: 0.6, z0: 0.24, z1: -0.18, hx: 0.05 }, UP);
/** The hammer held up to the sky in both hands. */
const PRAY = stance({ lean: -0.14, tip: -0.05, twist: 0, turn: 0, crouch: -0.005, rx: -2.55, ry: 0, rz: -0.12, re: -0.5, rb: -1.55, ra: 0, z0: 0.12, z1: -0.12, hx: -0.34 }, UP);

export const HOLY_KIND = {
  calm: CALM, up: UP,
  plain: ['smash', 'sweep', 'rise'],
  run: { lean: 0.2, twist: 0.16, turn: 0, rb: -0.95, crouch: 0.05 },
  habits: [
    // He lifts the hammer before him and bows his head to the cross on it; he looks along the horizon; he settles the
    // weight of it in his hands.
    (C) => ({ rx: -0.95, ry: -0.35, rz: -0.1, re: -1.2, rb: -1.05, ra: 0.2, hx: 0.34 + 0.05 * sin(C.into * 6), twist: 0, turn: 0, lean: 0.04 }),
    (C) => ({ hy: 0.7 * sin(C.into * 6.3), hx: -0.06, twist: 0.05 }),
    (C) => { const k = abs(sin(C.into * 9.4)); return { rx: 0.05 - 0.16 * k, re: -1.43 + 0.08 * k, rb: -0.85 - 0.12 * k, lean: 0.02 - 0.03 * k, crouch: 0.015 + 0.012 * k }; },
  ],
  blows: {
    // Down from over his head with all of it behind him.
    smash: [OVER, stance({ lean: 0.62, tip: 0.2, twist: -0.12, turn: -0.06, crouch: 0.2, fwd: 0.03, rx: -1.25, ry: 0, rz: -0.18, re: -0.16, rb: 0.72, ra: 0, z0: 0.42, z1: -0.32, hx: 0.05 }, UP), { swing: 0.2, past: 0.05, hold: 0.36, back: 0.6 }],
    // Round from behind his right shoulder, level.
    sweep: [
      stance({ lean: 0.06, twist: 1.14, turn: 0.5, crouch: 0.12, rx: -0.92, ry: -0.79, rz: -0.18, re: -0.81, rb: -0.03, ra: 1.4, rr: 1.35, z0: 0.24, z1: -0.22 }, UP),
      stance({ lean: 0.28, twist: -1.0, turn: -0.48, crouch: 0.14, rx: -1.35, ry: 0, rz: -0.35, re: -0.24, rb: 0.02, ra: -0.7, rr: 1.5, z0: -0.1, z1: 0.26 }, UP), { swing: 0.24, late: 0.1, past: 0.12, hold: 0.3, back: 0.6 },
    ],
    // Up from beside his knee and over, off both feet.
    rise: [
      stance({ lean: 0.4, tip: 0.1, twist: 0.66, turn: 0.4, crouch: 0.22, rx: -0.42, ry: -0.33, rz: -0.27, re: -1.37, rb: 0.74, ra: 0.74, z0: 0.24, z1: -0.24, hx: -0.1 }, UP),
      stance({ lean: -0.16, tip: -0.05, twist: -0.6, turn: -0.3, crouch: -0.01, fwd: 0.05, rx: -2.1, ry: 0, rz: -0.25, re: -0.35, rb: -1.1, ra: -0.35, z0: 0.12, z1: 0.06, u1: 0.03, hx: -0.12 }, UP), { swing: 0.22, late: 0.04, past: 0.12, hold: 0.28, back: 0.6 },
    ],
    // The tour of his ground: he holds it up to the sky, and the light comes down where he looks.
    smite: [PRAY, stance({ lean: 0.2, crouch: 0.1, rx: -1.9, ry: 0, re: -0.6, rb: -1.15, hx: 0.02 }, PRAY), { swing: 0.18, past: 0.06, hold: 0.5, back: 0.55 }],
  },
  stagger: stance({ lean: -0.24, twist: -0.28, turn: -0.1, crouch: 0.12, rx: -0.7, ry: 0, rz: 0.3, re: -1.1, rb: -1.1, ra: 0.5, z0: 0.18, z1: -0.34, hx: 0.24 }, CALM),
  beat: { breaths: 1.5, every: 4.4 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    // The cape hangs straight down however he leans, blows out behind him as he goes, and swings round after a turn.
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.75 + 0.02, -0.9, 0.75), z: clamp(lr * 0.8 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 46, damp: 7.5 });
    shine(m, dt, s, wind);
  },
  /** He kneels at his hammer, and then there is no more strength in him. */
  die(m, dt, u, side, onHit) {
    const { parts: p } = m.model;
    const REST = 1.25;
    // The light goes out of him a little at a time as it goes up.
    light(m, u < 0.4 ? lerp(m.fire ?? 0.9, 1.7, u / 0.4) : lerp(1.7, 0.24, ramp(0.45, REST + 0.2, u)));
    if (u < REST) {
      const bow = ramp(0.5, REST, u);
      const k = kneeling(m, u, {
        body: [0.16 + 0.2 * bow, 0, 0], head: [0.2 + 0.5 * bow, 0, side * 0.1 * bow], armR: [-1.02 + 0.12 * bow, 0, -0.18], elbowR: [-0.5, 0, 0], armL: [-0.8, 0, 0], elbowL: [-0.9, 0, 0],
      });
      holdOn(m, { down: k, two: k });
      p.cape.rotation.x += (-0.2 - 0.24 * bow - p.cape.rotation.x) * soon(dt, 9);
      p.cape.scale.y = 1 - 0.32 * k;
      return;
    }
    m.lets ||= [{ o: p.hand, at: 0, v: [side * -0.5, 0.1, 0.35], spin: [0.5, 0, side * 0.9], lie: 'side', bounce: 0.12 }];
    fallApart(m, u - REST, m.lets, onHit);
    fallFighter(m, dt, u - REST, side, { way: 1, flat: 0.17, knees: 0.02, down: 0.62 });
    // He lies on whatever of him is lowest.
    const over = ramp(0.05, 0.5, u - REST);
    const { root } = m.model;
    root.position.y = lerp(root.position.y, 0, over);
    root.position.y += under(m.obj, (m.lies ||= bulk(p)));
    p.cape.rotation.x += (0.03 - p.cape.rotation.x) * soon(dt, 5);
    p.cape.scale.y += (0.98 - p.cape.scale.y) * soon(dt, 5);
    p.skirts.scale.y += (1 - p.skirts.scale.y) * soon(dt, 6);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  },
};

/** What he can lie on: [joint, x, y, z, radius]. */
const bulk = (p) => {
  const U = KNIGHT_U;
  return [[p.body, 0, 9 * U, 1.5 * U, 5.4 * U], [p.body, 0, 0, 0.4 * U, 4.6 * U], [p.hip, 0, -3 * U, 0.6 * U, 4.8 * U], [p.head, 0, 4 * U, 0.6 * U, 4.9 * U], [p.kneeL, 0, 0.6 * U, 0.8 * U, 3.6 * U], [p.kneeR, 0, 0.6 * U, 0.8 * U, 3.6 * U], [p.capL, -1.8 * U, 0, 0, 5.4 * U], [p.capR, 1.8 * U, 0, 0, 5.4 * U], [p.footL, 0, -1.6 * U, 5 * U, 1.3 * U], [p.footR, 0, -1.6 * U, 5 * U, 1.3 * U]];
};

/** The light in his crosses: it breathes as he stands, and blazes as a blow gathers. */
function shine(m, dt, s, wind) {
  const t = m.t + (m.phase || 0);
  const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const to = (calm ? 0.78 : 0.95) + 0.8 * up + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.25 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  light(m, m.fire * (1 + 0.1 * sin(t * 2.1)));
}
/** `k` 1 is as it is painted: less goes a deep blue and dark, more goes to white. */
function light(m, k) {
  const a = clamp(k, 0, 1.9);
  m.model.fire.color.setRGB(a ** 1.5, a ** 1.1, a ** 0.8);
}

export function buildHolyKnight() {
  const model = buildKnight(holyKnightForm(), {
    kind: HOLY_KIND, burns: true, held: 'hammer', at: HOLY_AT, edge: [12, 24], weapon: { grip: -0.4, span: [-0.62, -0.26], out: 0.35 },
    cloths: { cape: { top: -2, wide: 0.5, stiff: 34, damp: 5.5, behind: true } },
    extra: (p, hang) => { p.cape = hang(p.body, HOLY_AT.cape, 'cape'); },
  });
  light({ model }, 0.85);
  return model;
}
