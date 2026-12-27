import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { buildKnight, kneeling, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U as U } from './plateForm.js';
import { light, shine, upright } from './throneguard.js';
import { HEAD, juggernautForm, JUG_AT, JUG_BONES } from './juggernautForm.js';

/**
 * How the Holy Juggernaut goes about it (his body is src/entities/juggernautForm.js, the way any man moves src/entities/man.js, and what
 * each attack does src/entities/throneLordAI.js). He is a castle that walks: nothing about him is quick but the last of a blow.
 */
const { sin, max, PI } = Math;

const CALM = stance({ lean: -0.03, twist: 0.08, turn: 0.05, crouch: 0, rx: -0.04, ry: 0.29, rz: 0.17, re: -0.8, rb: -1.65, ra: 0.28, rr: 0.04, lx: 0.3, ly: 0.6, lz: 0.6, le: -1.3, two: 0, x0: -0.04, z0: 0.06, x1: 0.05, z1: -0.05, hx: 0.03 });
const UP = stance({ lean: 0.12, twist: 0.34, turn: 0.2, crouch: 0.08, rx: -1.18, ry: -1.04, rz: -0.45, re: -0.49, rb: -1.23, ra: -0.14, rr: -0.7, lx: -0.8, ly: 0, lz: 0, le: -0.7, two: 1, x0: -0.08, z0: 0.2, x1: 0.1, z1: -0.2, hx: 0 }, CALM);

/** His fist on the window in his breast, his head bowed; his face lifted to the light; and the maul laid across both his hands. */
const BOW = stance({ lean: 0.12, tip: 0.03, crouch: 0.012, hx: 0.36, lx: -0.72, ly: 0.75, lz: 0.05, le: -1.9, two: 0, rx: -0.07, ry: 0.47, rz: 0.05, re: -0.98, rb: -1.66, ra: 0.29, rr: 0.24 }, CALM);
const LOOK = stance({ lean: -0.13, twist: 0.02, hx: -0.4, lx: -0.5, ly: 0, lz: 0.95, le: -0.7, two: 0, rx: 0.05, ry: 0.17, rz: 0.24, re: -0.76, rb: -1.48, ra: 0.31, rr: -0.15 }, CALM);
const WEIGH = stance({ lean: 0.02, twist: 0.22, turn: 0.08, crouch: 0.02, hx: 0.2, hy: -0.3, two: 1, rx: -1.04, ry: -1.26, rz: -0.24, re: -0.65, rb: -1.06, ra: -0.21, rr: -1.03 }, CALM);

/** The maul up to the light in both fists; back over his head; and down, with him on one knee behind it. */
const RAISED = stance({ lean: -0.18, tip: -0.05, twist: 0.04, turn: 0.02, crouch: -0.005, rx: -2.08, ry: -0.05, rz: -0.69, re: -0.12, rb: -1.74, ra: -0.01, rr: -0.54, two: 1, z0: 0.14, z1: -0.14, hx: -0.46 }, UP);
const DRAWN = stance({ lean: -0.3, tip: -0.1, twist: 0.1, turn: 0.04, crouch: 0.02, rx: -2.73, ry: -0.9, rz: -0.99, re: -0.18, rb: -2.68, ra: 0.67, rr: -0.17, two: 1, z0: 0.24, u0: 0.06, z1: -0.22, hx: -0.5 }, UP);
const FELLED = stance({ lean: 0.66, tip: 0.2, twist: 0.36, turn: 0.16, crouch: 0.4, fwd: 0.06, rx: -1.67, ry: -0.29, rz: -0.93, re: -0.12, rb: 0.18, ra: -0.31, rr: -0.18, two: 1, x0: -0.12, z0: 0.56, x1: 0.12, z1: -0.46, hx: -0.12 }, UP);
/** Heaven's Hammer, for src/entities/bossSpecialPoses.js. */
export const HEAVEN = () => [[-1.3, null], [-0.75, RAISED], [-0.42, RAISED], [-0.14, DRAWN], [0.1, FELLED, 'in'], [0.85, FELLED], [1.5, null]];

/** The stance `k` of the way from one to another. */
const between = (a, b, k) => Object.fromEntries(Object.keys(b).map((n) => [n, lerp(a[n] ?? 0, b[n], k)]));
const there = (u) => smooth(clamp(1.7 * sin(u * PI), 0, 1));

export const JUG_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.2, crouch: 0.05 },
  habits: [
    // He looks down one side of his hall and the other; bows, his fist on the window in his breast; lifts his face to the light; and tries
    // the weight of the maul.
    (C) => { const k = clamp(1.8 * sin(C.into * 6.3), -1, 1); return { hy: 0.8 * k, twist: 0.08 - 0.12 * k }; },
    (C) => between(CALM, BOW, there(C.into)),
    (C) => between(CALM, LOOK, there(C.into)),
    (C) => between(CALM, WEIGH, there(C.into)),
  ],
  blows: {
    // Up over his head, slowly; and down before him, once.
    judgment: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.1, turn: 0.04, crouch: 0.02, rx: -2.52, ry: -0.76, rz: -0.8, re: -0.23, rb: -2.32, ra: 0.5, rr: -0.06, z0: 0.24, u0: 0.06, z1: -0.22, hx: -0.16 }, UP),
      stance({ lean: 0.58, tip: 0.18, twist: 0.34, turn: 0.15, crouch: 0.26, fwd: 0.1, rx: -0.98, ry: 0.15, rz: -0.86, re: -0.12, rb: 0.6, ra: -0.69, rr: -0.69, x0: -0.1, z0: 0.52, x1: 0.1, z1: -0.38, hx: -0.14 }, UP), { swing: 0.24, late: 0.02, past: 0.05, hold: 0.42, back: 0.7 },
    ],
    // Backhanded, from behind his left shoulder all the way round, and at the end of it his left hand has let go.
    dawnsweep: [
      stance({ lean: 0.12, twist: -0.62, turn: -0.34, crouch: 0.13, rx: -0.87, ry: -0.93, rz: -0.2, re: -1.09, rb: -0.47, ra: -0.27, rr: -1.18, z0: -0.1, z1: 0.24, hx: 0, hy: 0.35 }, UP),
      stance({ lean: 0.2, twist: 0.86, turn: 0.42, crouch: 0.16, fwd: 0.03, rx: -1.13, ry: 0.21, rz: -0.27, re: -0.12, rb: 0.03, ra: 0.09, rr: -1.86, two: 0, lx: -0.2, ly: 0, lz: 1.0, le: -0.8, z0: 0.3, z1: -0.26, hx: 0, hy: -0.3 }, UP), { swing: 0.28, late: 0.1, past: 0.12, hold: 0.34, back: 0.7 },
    ],
    // His left shoulder first, his forearm up before him like the front of a ram, and the maul behind.
    crusade: [
      stance({ lean: 0.24, tip: 0.04, twist: 0.86, turn: 0.4, crouch: 0.2, fwd: -0.06, rx: 0.38, ry: -0.14, rz: 0.4, re: -1.72, rb: 3.2, ra: 1.11, rr: -1.64, two: 0, lx: -1.15, ly: 0.3, lz: 0.1, le: -1.5, z0: 0.3, z1: -0.34, hx: 0, hy: -0.55 }, UP),
      stance({ lean: 0.5, tip: 0.16, twist: 0.78, turn: 0.3, crouch: 0.12, fwd: 0.12, rx: 0.35, ry: 0.46, rz: -0.09, re: -1.24, rb: 2.5, ra: 1.37, rr: -2.46, two: 0, lx: -1.4, ly: 0.3, lz: 0.05, le: -1.35, z0: 0.4, z1: -0.4, hx: -0.1, hy: -0.5 }, UP), { swing: 0.2, late: 0.02, past: 0.04, hold: 0.56, back: 0.6 },
    ],
    // The maul held up to the light in one fist; then levelled at where it is to fall.
    smite: [
      stance({ lean: -0.14, tip: -0.04, twist: 0.12, turn: 0.05, crouch: 0, rx: -1.71, ry: -0.32, rz: -0.09, re: -0.62, rb: -1.58, ra: 0.26, rr: -0.2, two: 0, lx: -0.35, ly: 0, lz: 0.95, le: -0.6, z0: 0.14, z1: -0.14, hx: -0.4 }, UP),
      stance({ lean: 0.28, tip: 0.08, twist: -0.24, turn: -0.1, crouch: 0.12, fwd: 0.05, rx: -0.65, ry: 0.08, rz: -0.59, re: -1.89, rb: -0.42, ra: 0.08, rr: -0.78, two: 0, lx: 0.4, ly: 0, lz: 0.8, le: -0.7, z0: -0.16, z1: 0.32, hx: -0.06, hy: 0.15 }, UP), { swing: 0.2, late: 0, past: 0.06, hold: 0.5, back: 0.65 },
    ],
    // Lifted before him in both fists, and its foot driven into the floor.
    consecrate: [
      stance({ lean: -0.1, tip: -0.03, twist: 0.1, turn: 0.04, crouch: 0, rx: -1.28, ry: -0.17, rz: -0.67, re: -0.12, rb: -1.58, ra: 0.16, rr: 0.98, z0: 0.14, z1: -0.14, hx: -0.24 }, UP),
      stance({ lean: 0.2, tip: 0.06, twist: 0.12, turn: 0.05, crouch: 0.2, fwd: 0.02, rx: -1.56, ry: -0.78, rz: -0.8, re: -0.12, rb: -1.95, ra: 1.01, rr: 0.74, x0: -0.12, z0: 0.2, x1: 0.12, z1: -0.16, hx: 0.24 }, UP), { swing: 0.18, late: 0, past: 0.02, hold: 0.7, back: 0.7 },
    ],
    dawnfall: [DRAWN, FELLED, { swing: 0.24, late: 0.02, past: 0.03, hold: 0.7, back: 0.8 }],
  },
  stagger: stance({ lean: -0.2, twist: -0.16, turn: -0.06, crouch: 0.1, rx: 0.57, ry: 0.24, rz: 0.29, re: -1.61, rb: -1.4, ra: 0.49, rr: 0.06, two: 0, lx: -0.5, ly: 0, lz: 0.75, le: -0.9, z0: 0.18, z1: -0.34, hx: 0.24 }, CALM),
  beat: { breaths: 1.25, every: 5 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, CAPS);
    banners(m, dt, fb, lr);
    shine(m, dt, s, wind);
    p.halo.rotation.z += dt * 0.1;
    // His skirts heap up on the floor when he goes down.
    p.skirts.scale.y = clamp((p.hip.position.y - 0.07) / HEM, 0.6, 1);
  },
  /** He goes down on one knee beside his planted maul, his fist on the window in his breast, and bows; his spires fall, the sun from behind his head after them, and last his maul; and the light goes up out of him. */
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    light(m, u < 1.9 ? lerp(m.fire ?? 0.9, 1.75, ramp(0.1, 1.9, u)) : lerp(1.75, 0.12, ramp(1.95, 2.7, u)));
    const bow = ramp(0.55, 1.5, u);
    const slack = ramp(OUT - 0.05, OUT + 0.4, u);
    const k = kneeling(m, u, {
      body: [0.12 + 0.22 * bow, 0, side * 0.02 * bow], head: [0.06 + 0.5 * bow, 0, side * 0.06 * bow],
      armR: [lerp(-0.62 - 0.2 * bow, -0.3, slack), 0, lerp(0.4, 0.26, slack)], elbowR: [lerp(-0.8, -0.35, slack), 0, 0], armL: [-0.72 - 0.1 * bow, 0.75, -0.05], elbowL: [-1.9, 0, 0],
    });
    if (p.hand.parent !== m.obj) upright(m, k, 0.2);
    m.lets ||= [
      { o: side > 0 ? p.towerR : p.towerL, at: 0.6, v: [side * 0.5, 0.1, -0.5], spin: [-0.9, 0, side * -1.5], lie: 'long', bounce: 0.2 },
      { o: side > 0 ? p.towerL : p.towerR, at: 0.86, v: [side * -0.4, 0.1, -0.7], spin: [-1.2, 0, side * 1.3], lie: 'long', bounce: 0.2 },
      { o: p.halo, at: 1.08, v: [side * 0.3, 0.4, -1.7], spin: [-1.1, 0, side * 0.4], lie: 'flat', bounce: 0.24, tone: 420 },
      // Last of all the maul goes over, out to his right.
      { o: p.hand, at: OUT, v: [0.5, 0, 0.25], spin: [0.5, 0, -1.9], lie: 'side', bounce: 0.1, tone: 60 },
    ];
    fallApart(m, u, m.lets, onHit);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, CAPS);
    // The banners settle behind him.
    for (const o of [p.banner, p.sideL, p.sideR]) {
      o.rotation.x += (-0.2 - 0.2 * bow - o.rotation.x) * soon(dt, 9);
      o.rotation.z += (0 - o.rotation.z) * soon(dt, 6);
      o.scale.y = 1 - (o === p.banner ? 0.42 : 0.3) * k;
    }
  },
};

/** When his fist opens, in seconds from the blow that killed him. */
const OUT = 1.45;
/** How far his skirts hang below his hips, in metres. */
const HEM = 1.16;
/** How far the bastions on his shoulders go with his arms. */
const CAPS = 0.28;

/** Where the head of his maul is, in the world. */
export const maulHead = (m, out) => m.model.parts.hand.localToWorld(out.set(0, HEAD * U, 0));

/** The banners hang straight down however he leans. */
function banners(m, dt, fb, lr) {
  const p = m.model.parts;
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const roll = p.hip.rotation.z + p.body.rotation.z;
  for (const [key, o, stiff] of [['banner', p.banner, 34], ['sideL', p.sideL, 46], ['sideR', p.sideR, 46]]) swing(m, key, o, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.7 + 0.02, -0.9, 0.8), z: clamp(lr * 0.7 - roll * 0.9, -0.3, 0.3), stiff, damp: 6 });
}

export function buildHolyJuggernaut() {
  const cloth = { top: -2, wide: 0.5, stiff: 32, damp: 5.2, behind: true };
  const model = buildKnight(juggernautForm(), {
    kind: JUG_KIND, burns: true, bones: JUG_BONES, held: 'maul', at: JUG_AT, edge: [HEAD - 5, HEAD + 5], weapon: { grip: 0.45, span: [0.27, 0.62], out: 0.4, slide: 0.16 },
    hem: { stiff: 48, damp: 6 }, gait: { stride: 0.92, soft: 0.03 }, cloths: { banner: cloth, sideL: cloth, sideR: cloth },
    extra(p, hang) {
      const at = ([x, y, z], s) => [x * s, y, z];
      p.halo = hang(p.body, JUG_AT.halo, 'halo');
      p.banner = hang(p.body, JUG_AT.banner, 'banner');
      for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
        p[`tower${k}`] = hang(p.body, at(JUG_AT.turret, s), 'turret');
        p[`side${k}`] = hang(p.body, at(JUG_AT.side, s), 'side');
      }
    },
  });
  light({ model }, 0.9);
  return model;
}
