import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { burn, light, standing } from './hellguard.js';
import { CROWN_AT, hellMarshalForm, MARSHAL_AT, MARSHAL_BONES, SHEATH, TROPHIES_AT } from './hellMarshalForm.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U } from './plateForm.js';

/**
 * How Malgrath goes about it (his body is src/entities/hellMarshalForm.js, the way any man moves src/entities/man.js). At his ease he
 * stands very straight, his hand on the hilt of the Fang; when somebody comes for him he draws it and turns its point on them. He
 * brings the waved sword down from over his head, shuts sword and Fang on you from either side, or rears back as a ram does and brings
 * his brow down with all of him behind it. He made others kneel, and will not do it himself: struck down, his legs give and he stands up
 * again; the fire in his crown goes up twice as high and out; the face falls off him; and he goes over backward, all of a piece.
 */
const { sin, abs, max, min, PI, exp } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: -0.02, twist: 0.1, turn: 0.05, crouch: 0.01, rx: 0.4, ry: -0.09, rz: 0.56, re: -1.39, rb: -0.54, ra: 0.43, rr: 0.28, lx: 0.83, ly: 0.28, lz: 0.57, le: -1.75, sp: 0.63, sy: -0.02, sr: -0.08, x0: -0.07, z0: 0.08, x1: 0.08, z1: -0.08, hx: 0.04 });
const UP = stance({ lean: 0.18, twist: 0.3, turn: 0.18, crouch: 0.1, rx: -0.16, ry: -0.56, rz: 0.48, re: -1.63, rb: -0.58, ra: 0.26, lx: 0.34, ly: -0.19, lz: 1.43, le: -2.1, sp: -2.41, sy: -0.26, sr: 0.35, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.22, hx: 0.16, rr: 0.18 }, CALM);
/** His horns down before him, and both his blades back out of the way of them. */
const RAM = stance({ lean: 0.62, tip: 0.14, twist: 0.1, turn: 0.06, crouch: 0.22, rx: 0.8, ry: 0.79, rz: -0.01, re: -1.03, rb: 2.87, ra: 0.5, lx: 0.9, ly: -1, lz: 0, le: -0.97, z0: 0.34, z1: -0.4, hx: 0.6, sp: 0.37, sy: -0.9, sr: -1.07 }, UP);
const CHARGE = stance({ lean: 0.74, crouch: 0.18, rx: 0.8, ry: 0.82, rz: -0.01, re: -1.07, rb: 2.94, ra: 0.56, lx: 0.87, ly: -0.13, lz: 0.42, le: -0.67, sp: 0.94, sy: -0.46, sr: -0.78 }, RAM);
const HIGH = stance({ lean: -0.18, tip: -0.06, twist: 0.2, turn: 0.06, crouch: 0.03, rx: -2.01, ry: 0.05, rz: -0.53, re: -1, rb: -2.48, ra: 0.09, lx: 0.47, ly: -0.41, lz: 0.9, le: -1.65, z0: 0.16, z1: -0.16, hx: -0.24, rr: -0.35, sp: -0.58, sy: 0.13, sr: -0.69 }, UP);
const DRIVE = stance({ lean: 0.62, tip: 0.2, twist: -0.12, turn: -0.06, crouch: 0.36, rx: -1.58, ry: -1.34, rz: -0.05, re: -1.15, rb: 0.79, ra: 0.14, lx: 0.9, ly: -1.17, lz: 0.32, le: -1.49, z0: 0.42, z1: -0.4, hx: -0.04, rr: 1.26, sp: 0.54, sy: -0.58, sr: -0.99 }, UP);

export const HELL_MARSHAL_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['cleave', 'reap', 'butt'],
  run: { lean: 0.32, twist: 0.26, turn: 0.04, crouch: 0.07, hx: 0.14 },
  habits: [
    // He sends his company down the hall with a fling of his arm; he looks down at the Fang and remembers; he rolls his neck under the weight of the horns.
    (C) => { const k = smooth(min(1, 2.4 * sin(C.into * PI))); return { lx: lerp(CALM.lx, -1.42, k), ly: lerp(CALM.ly, 0, k), lz: lerp(CALM.lz, 0.5, k), le: lerp(CALM.le, -0.22, k), sp: lerp(CALM.sp, 0, k), sy: lerp(CALM.sy, 0, k), sr: lerp(CALM.sr, 0, k), hy: -0.4 * k, hx: -0.06 * k, twist: 0.1 + 0.16 * k, lean: -0.02 + 0.06 * k }; },
    (C) => { const k = smooth(min(1, 1.7 * sin(C.into * PI))); return { hy: -0.5 * k, hx: 0.04 + 0.42 * k, hz: 0.1 * k, lean: -0.02 + 0.1 * k, twist: 0.1 - 0.12 * k }; },
    (C) => { const k = sin(C.into * PI); const a = C.into * 6.3; return { hx: 0.04 + 0.3 * k * sin(a + 0.6), hz: 0.3 * k * sin(a * 2 - 0.9), hy: 0.16 * k * sin(a), lean: -0.02 }; },
  ],
  blows: {
    // Up over his head and down through whoever it is, with a step behind it.
    cleave: [
      stance({ lean: -0.14, tip: -0.04, twist: 0.7, turn: 0.32, crouch: 0.06, rx: -1.88, ry: -0.43, rz: 0, re: -1.42, rb: -2.65, ra: 1.06, lx: 0.12, ly: -0.26, lz: 0.76, le: -1.99, z0: 0.2, z1: -0.26, hx: -0.06, rr: 0.18, sp: 0.91, sy: 1.3, sr: -0.75 }, UP),
      stance({ lean: 0.5, tip: 0.14, twist: -0.5, turn: -0.22, crouch: 0.24, fwd: 0.06, rx: -0.52, ry: -0.17, rz: -0.56, re: -1.57, rb: 1.07, ra: 0.1, lx: 0.23, ly: -0.98, lz: 0.22, le: -1.56, z0: 0.46, z1: -0.36, hx: 0.06, rr: -0.47, sp: 0.72, sy: 0.08, sr: -0.36 }, UP), { swing: 0.22, late: 0.05, past: 0.1, hold: 0.32, back: 0.58 },
    ],
    // Both flung wide, and shut on whoever stands between them.
    reap: [
      stance({ lean: -0.16, tip: -0.04, twist: 0.12, turn: 0.04, crouch: 0.1, rx: -1.13, ry: 0.62, rz: 1.16, re: -1.85, rb: -0.98, ra: 1.32, lx: -1.6, ly: -0.6, lz: 1.42, le: -1.37, z0: 0.16, z1: -0.2, hx: 0, rr: 1.15, sp: -0.32, sy: -0.78, sr: -0.92 }, UP),
      stance({ lean: 0.4, tip: 0.1, twist: -0.16, turn: -0.06, crouch: 0.2, fwd: 0.08, rx: -1.03, ry: -0.16, rz: -0.84, re: -1.15, rb: 0.28, ra: -0.9, lx: -1.77, ly: 0.76, lz: -0.48, le: -1.45, z0: 0.42, z1: -0.34, hx: 0.06, rr: 0.85, sp: 0.46, sy: -0.7, sr: 1.28 }, UP), { swing: 0.2, late: 0.03, past: 0.08, hold: 0.3, back: 0.56 },
    ],
    // Up on his toes with his head thrown back; and down, brow first.
    butt: [
      stance({ lean: -0.34, tip: -0.12, twist: 0.06, turn: 0, crouch: 0, fwd: -0.14, rx: 0.8, ry: 0.9, rz: -0.33, re: -1.82, rb: 1.39, ra: 1.4, lx: 0.83, ly: -1.01, lz: -0.04, le: -1.73, z0: -0.1, z1: -0.3, hx: -0.62, sp: 1.13, sy: 0.48, sr: 0.06 }, UP),
      stance({ lean: 0.8, tip: 0.3, twist: 0, turn: 0, crouch: 0.26, fwd: 0.24, rx: -0.57, ry: 0.9, rz: 1.05, re: -0.14, rb: -1.04, ra: 1.4, lx: 0.69, ly: -0.48, lz: 0.59, le: -1.06, z0: 0.56, z1: -0.46, hx: 0.9, sp: 1.24, sy: -0.28, sr: -0.69 }, UP), { swing: 0.19, late: 0, past: 0.06, hold: 0.32, back: 0.58 },
    ],
    // The tour of his forge: he charges, horns down, and he drives the sword into the floor and the fire runs from it.
    rush: [RAM, CHARGE, { swing: 0.12, past: 0.04, hold: 0.5, back: 0.55 }],
    hellfire: [HIGH, DRIVE, { swing: 0.22, past: 0.05, hold: 0.55, back: 0.6 }],
  },
  stagger: stance({ lean: -0.18, twist: -0.24, turn: -0.08, crouch: 0.12, rx: 0.8, ry: 0.53, rz: 0.38, re: -2.01, rb: -0.25, ra: 0.47, lx: -0.01, ly: 0.51, lz: 1.1, le: -1.21, z0: 0.2, z1: -0.36, hx: 0.28, hz: 0.14, sp: -0.59, sy: 0.11, sr: -0.69 }, UP),
  beat: { breaths: 1.1, every: 4.6 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.8 + 0.02, -0.9, 0.8), z: clamp(lr * 0.9 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 38, damp: 6.2 });
    swing(m, 'horns', p.trophies, dt, { x: min(-0.02, p.legR.rotation.x * 0.7) - p.hip.rotation.x - max(0, fb) * 0.2, z: 0.06 + lr * 1.4, stiff: 80, damp: 4.2 });
    swing(m, 'fang', p.belt, dt, { x: -p.hip.rotation.x * 0.6 + fb * 0.25, z: lr * 0.5, stiff: 120, damp: 9, rest: SHEATH.turn });
    draw(m, (m.man?.up ?? 0) > 0.3 || s != null);
    burn(m, dt, s, wind);
    // The fire in his crown: low as he stands, up as he comes on, and it leaps as a blow gathers.
    const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
    const to = lerp(0.78, 1, m.man?.up ?? 0) + 0.6 * up;
    m.crown = (m.crown ?? to) + (to - (m.crown ?? to)) * soon(dt, up ? 12 : 3);
    standing(m, dt, 'crown', p.crown, p.crowns, m.crown);
  },
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const F = m.model.fighter;
    const [OUT, OVER] = [0.98, 1.3];
    const D = (m.stands ||= { from: JOINTS.map((k) => p[k].quaternion.clone()), hip: p.hip.position.clone(), fire: m.fire ?? 0.9, crown: m.crown ?? 0.9, lies: bulk(p) });
    // His legs give; he gets up again; and with nothing left in him he goes over.
    const give = smooth(clamp(u / 0.3, 0, 1)) * (1 - ramp(0.42, 0.8, u));
    const tall = ramp(0.45, 0.85, u);
    const w = clamp((u - OVER) / 0.55, 0, 1);
    const over = w * w * (1.4 - 0.4 * w) - (u > OVER + 0.55 ? exp(-(u - OVER - 0.55) * 10) * abs(sin((u - OVER - 0.55) * 16)) * 0.025 : 0);
    const limp = ramp(OVER + 0.3, OVER + 0.75, u);
    const shake = 0.02 * sin(u * 57) * tall * (1 - ramp(OUT - 0.1, OUT, u));
    light(m, u < OUT ? lerp(D.fire, 1.9, tall) * (0.88 + 0.12 * sin(u * 43) * sin(u * 29)) : 1.9 * (1 - ramp(OUT, OUT + 0.22, u)));
    const k = smooth(clamp(u / 0.26, 0, 1));
    const T = {
      hip: [0.1 * give, 0, 0], body: [0.42 * give - 0.1 * tall * (1 - limp), 0, shake], head: [lerp(0.5 * give - 0.32 * tall, 0.3, ramp(OUT, OVER, u)), side * 0.16 * limp, shake],
      armL: [lerp(-0.35 * give + 0.22 * tall, 0.1, limp), 0, lerp(-0.32 - 0.12 * tall, -0.95, limp)], elbowL: [lerp(-0.7, -0.22, limp) + 0.2 * tall * (1 - limp), 0, 0],
      armR: [lerp(-0.5 * give + 0.22 * tall, 0.04, limp), 0, lerp(0.32 + 0.12 * tall, 0.8, limp)], elbowR: [lerp(-0.7, -0.3, limp) + 0.2 * tall * (1 - limp), 0, 0],
      legL: [-1.05 * give - 0.02, 0, -0.1], kneeL: [1.75 * give + 0.03 + 0.1 * limp, 0, 0], footL: [-0.7 * give + 0.2 * limp, 0, 0],
      legR: [-0.5 * give - 0.14 * limp, 0, 0.1], kneeR: [1.55 * give + 0.03 + 0.3 * limp, 0, 0], footR: [-0.7 * give + 0.2 * limp, 0, 0],
    };
    JOINTS.forEach((name, i) => {
      p[name].rotation.set(...T[name]);
      p[name].quaternion.slerpQuaternions(D.from[i], p[name].quaternion.clone(), k);
    });
    const { root } = m.model;
    p.hip.position.lerpVectors(D.hip, F.at, k);
    root.rotation.set(-over * PI * 0.46, 0, side * 0.05 * over);
    root.position.set(0, -F.at.y, 0);
    root.position.y += under(m.obj, D.lies);
    m.lets ||= [
      { o: p.hand, at: 0.3, v: [0.7, 0.3, 0.7], spin: [0.9, 0.3, -1.6], lie: 'side', bounce: 0.24 },
      ...(p.shield.visible ? [{ o: p.shield, at: OUT + 0.08, v: [-0.4, 0.2, 0.3], spin: [0.8, 0.4, 1], lie: 'side', bounce: 0.3 }] : []),
      { o: p.face, at: OUT + 0.04, v: [side * 0.1, 0.5, 1.5], spin: [-1.4, side * 0.3, 0], lie: 'flat', bounce: 0.3 },
    ];
    fallApart(m, u, m.lets, onHit);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42 * (1 - 0.6 * limp));
    const crown = u < OUT ? lerp(D.crown, 2, tall) : 2 * (1 - ramp(OUT, OUT + 0.16, u));
    if (u < OUT + 0.3) standing(m, dt, 'crown', p.crown, p.crowns, crown);
    else p.crown.visible = false;
    // His cape is under him as he comes down on it.
    const flat = ramp(0.2, 1, over);
    p.cape.rotation.x += (lerp(-0.4 * give + 0.05, -0.1, max(flat, w)) - p.cape.rotation.x) * soon(dt, 14);
    p.cape.rotation.z += (0 - p.cape.rotation.z) * soon(dt, 6);
    p.cape.scale.z = 1 - 0.6 * flat;
    p.trophies.rotation.set(-p.legR.rotation.x * 0.3 - 0.5 * flat, 0, 0.1 + 0.5 * flat);
    p.skirts.scale.z = 1 - 0.35 * flat;
    for (const d of F.drapes) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: 0, open: 0 });
  },
};
const JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];
/** What he can stand or lie on: [joint, x, y, z, radius]. */
const bulk = (p) => [
  [p.body, 0, 9 * U, -3.4 * U, 6.2 * U], [p.hip, 0, 0, -1.6 * U, 5.6 * U], [p.capL, 1 * U, 0, 0, 5.4 * U], [p.capR, -1 * U, 0, 0, 5.4 * U],
  ...[p.footL, p.footR].flatMap((g) => [[g, 0, -2.3 * U, -1.6 * U, 0.5 * U], [g, 0, -2 * U, 4.6 * U, 0.7 * U]]), ...[p.elbowL, p.elbowR].map((g) => [g, 0, -4 * U, 0, 3.4 * U]),
];

/** The Fang is at his belt or in his hand. */
function draw(m, out) {
  const p = m.model.parts;
  p.shield.visible = out;
  p.worn.visible = !out;
}

export function buildHellMarshal() {
  const model = buildKnight(hellMarshalForm(), {
    kind: HELL_MARSHAL_KIND, burns: true, bones: MARSHAL_BONES, held: 'sword', shield: 'fang', second: true, at: MARSHAL_AT, edge: [6, 44],
    hem: { stiff: 48, damp: 6 }, cloths: { cape: { top: -2, wide: 0.5, stiff: 32, damp: 5.2, behind: true } },
    extra(p, hang) {
      p.cape = hang(p.body, MARSHAL_AT.cape, 'cape');
      p.face = hang(p.head, [0, 0, 0], 'face');
      p.trophies = hang(p.hip, TROPHIES_AT, 'trophies');
      p.belt = hang(p.hip, SHEATH.at, 'sheath');
      p.worn = hang(p.belt, [0, 0, 0], 'fang');
      p.crown = new THREE.Group();
      p.crown.position.fromArray(CROWN_AT).multiplyScalar(U);
      p.head.add(p.crown);
      p.crowns = [0, 1, 2].map((i) => hang(p.crown, [0, 0, 0], `fire${i}`));
    },
  });
  // The blade of the Fang is below his fist, not over it.
  model.fighter.second.way = -1;
  const still = { model, t: 0 };
  // The horns and the crown are a load for any man: he has the head for them.
  model.parts.head.scale.setScalar(1.13);
  light(still, 0.82);
  model.parts.belt.rotation.set(...SHEATH.turn);
  draw(still, false);
  standing(still, 0, 'crown', model.parts.crown, model.parts.crowns, 0.78);
  return model;
}
