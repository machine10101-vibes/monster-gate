import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { placeOf } from './fighterMoves.js';
import { flicker, HELL_BONES } from './hellForm.js';
import { HELLGUARD_AT, hellguardForm } from './hellguardForm.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { KNIGHT_U } from './plateForm.js';

/**
 * How the Throneguard of Hellspire goes about it (his body is src/entities/hellguardForm.js, the way any man moves
 * src/entities/man.js): like the bull he is made as. He stands square behind his shield with the edge of his cleaver before
 * him, paws the ground and tosses his horns; he comes on at a charge with his head down; and he hews from far behind him,
 * comes up with the blade from the floor, or sweeps the shield aside and puts his horns into you.
 */
const { sin, abs, max, PI, exp, sqrt } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: 0.08, twist: 0.1, turn: 0.05, crouch: 0.03, rx: -0.05, rz: 0.45, re: -0.28, rb: -0.61, ra: 0.8, lx: 0.05, ly: 0.3, lz: 0.42, le: -0.95, sy: -0.55, sp: 0.02, x0: -0.09, z0: 0.1, x1: 0.1, z1: -0.08, hx: 0.02, ry: -1.01, rr: -0.31 });
const UP = stance({ lean: 0.26, twist: 0.5, turn: 0.3, crouch: 0.13, rx: 0.36, rz: 0.84, re: -1.57, rb: -0.71, ra: -0.06, lx: -0.8, ly: 0.5, lz: 0.2, le: -1.0, sy: -0.1, sp: 0.04, x0: -0.08, z0: 0.28, x1: 0.1, z1: -0.24, hx: 0.12, ry: -0.47, rr: -0.01 }, CALM);
/** Down behind the shield and the horns, as he charges. */
const RAM = stance({ lean: 0.56, tip: 0.1, twist: 0.34, turn: 0.2, crouch: 0.22, rx: 0.57, rz: -0.21, re: -1.48, rb: 1.77, ra: 0.89, lx: -1.0, ly: 0.75, lz: 0.05, le: -0.95, sy: 0.05, sp: 0.12, z0: 0.36, z1: -0.42, hx: 0.12, ry: 0.9, rr: 1.81 }, UP);
const CHARGE = stance({ lean: 0.66, crouch: 0.17, lx: -1.3, le: -0.6, hx: 0.02, rx: 0.5, ry: 0.83, rz: -0.17, re: -1.49, rb: 2.02, ra: 0.92, rr: 2.08 }, RAM);
/** The cleaver up over his head, its edge to the fore. */
const HIGH = stance({ lean: -0.16, tip: -0.06, twist: 0.4, turn: 0.1, crouch: 0.03, rx: -1.72, rz: 0.54, re: -1.41, rb: -1.82, ra: 0.86, lx: -0.5, ly: 0.2, lz: 0.85, le: -0.9, sy: -0.75, z0: 0.16, z1: -0.16, hx: -0.2, ry: -0.42, rr: 0.88 }, UP);
const DRIVE = stance({ lean: 0.62, tip: 0.2, twist: -0.1, turn: -0.05, crouch: 0.36, rx: -0.68, ry: -0.26, rz: -0.11, re: -1.33, rb: 1.19, ra: 0.22, rr: -0.05, lx: 0.1, ly: 0.2, lz: 0.75, le: -1.0, sy: -0.9, z0: 0.42, z1: -0.4, hx: -0.1 }, UP);

export const HELLGUARD_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['cleave', 'rise', 'gore'],
  run: { lean: 0.42, twist: 0.4, turn: 0.04, rx: 0.36, ry: -0.47, rz: 0.84, re: -1.57, rb: -0.71, ra: -0.06, rr: -0.01, lx: -0.7, ly: 0.55, lz: 0.2, le: -1.05, crouch: 0.09, hx: 0.06 },
  habits: [
    // He paws the ground, his head down; he tosses his horns; he looks along the hall, one way and the other.
    (C) => { const k = 0.5 - 0.5 * sin(C.into * 12.5 + 1.4); return { z1: 0.14 - 0.5 * k, crouch: 0.06, lean: 0.24, hx: 0.42 + 0.05 * k, twist: 0.04, fwd: 0.02 }; },
    (C) => { const k = sin(C.into * 8.4); return { hx: -0.16 + 0.42 * max(0, -k), hz: 0.24 * k, hy: 0.22 * k, lean: 0.03 }; },
    (C) => { const k = clamp(1.8 * sin(C.into * 6.3), -1, 1); return { hy: 0.75 * k, hx: 0.04, twist: 0.1 - 0.08 * k }; },
  ],
  blows: {
    // Drawn well back behind him, level, and hewn right across.
    cleave: [
      stance({ lean: 0.06, twist: 1.1, turn: 0.52, crouch: 0.15, rx: 0.08, rz: 1.2, re: -2.04, rb: -1.48, ra: 1.24, rr: 0.1, lx: -1.0, ly: 0.4, lz: 0.1, le: -0.8, sy: 0.1, z0: 0.3, z1: -0.26, ry: -0.02 }, UP),
      stance({ lean: 0.34, twist: -0.7, turn: -0.3, crouch: 0.21, rx: -0.55, rz: -0.51, re: -1.28, rb: 0.3, ra: -0.45, rr: 0.68, lx: 0.35, ly: 0.2, lz: 0.75, le: -0.7, sy: -1.15, z0: 0.1, z1: 0.28, ry: 0.19 }, UP), { swing: 0.21, late: 0.08, past: 0.14, hold: 0.3, back: 0.55 },
    ],
    // From the floor behind him, up across and over his left shoulder.
    rise: [
      stance({ lean: 0.4, tip: 0.08, twist: 0.95, turn: 0.42, crouch: 0.24, rx: -0.15, rz: -0.19, re: -0.76, rb: 0.57, ra: 0.68, rr: 0.41, lx: -0.9, ly: 0.5, lz: 0.1, le: -0.9, sy: 0.05, z0: 0.34, z1: -0.28, hx: 0, ry: 0.9 }, UP),
      stance({ lean: -0.1, tip: -0.03, twist: -0.55, turn: -0.26, crouch: 0.04, rx: -0.9, rz: -0.55, re: -1.34, rb: -0.77, ra: -0.62, rr: 1.14, lx: 0.3, ly: 0.2, lz: 0.75, le: -0.8, sy: -1.0, z0: 0.24, z1: -0.1, hx: -0.12, ry: 0.25 }, UP), { swing: 0.2, late: 0.04, past: 0.1, hold: 0.32, back: 0.55 },
    ],
    // The shield flung wide, his head down to his chest, and both horns up through whatever is there.
    gore: [
      stance({ lean: 0.72, tip: 0.2, twist: 0.1, turn: 0.06, crouch: 0.27, fwd: -0.1, rx: 0.46, rz: -0.09, re: -1.61, rb: 2.12, ra: 0.84, lx: 0.2, ly: 0.2, lz: 0.9, le: -0.9, sy: -0.9, z0: 0.24, z1: -0.34, hx: 0.5, ry: 0.9, rr: 2.16 }, UP),
      stance({ lean: 0.2, tip: -0.02, twist: -0.12, turn: -0.08, crouch: 0.1, fwd: 0.2, rx: 0.73, rz: 0.25, re: -0.54, rb: 2.27, ra: 0.8, lx: 0.45, ly: 0.2, lz: 1.05, le: -0.7, sy: -1.1, z0: 0.56, z1: -0.46, hx: -0.55, hz: -0.14, ry: 0.88, rr: 2.33 }, UP), { swing: 0.17, past: 0.08, hold: 0.28, back: 0.52 },
    ],
    // The tour of his hall: he charges, and he drives the cleaver into the floor and the fire runs from it.
    rush: [RAM, CHARGE, { swing: 0.12, past: 0.04, hold: 0.5, back: 0.55 }],
    hellfire: [HIGH, DRIVE, { swing: 0.22, past: 0.05, hold: 0.55, back: 0.6 }],
  },
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.13, rx: 0.8, rz: 0.26, re: -1.38, rb: 0.59, ra: 0.14, lx: -0.9, ly: 0.4, lz: 0.4, le: -0.8, sy: 0.1, z0: 0.2, z1: -0.36, hx: 0.3, hz: 0.12, ry: 0.83, rr: 0.6 }, CALM),
  beat: { breaths: 1.2, every: 4.4 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.8 + 0.02, -0.9, 0.8), z: clamp(lr * 0.9 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 40, damp: 6.5 });
    burn(m, dt, s, wind);
  },
  /**
   * The fire roars up in him and he goes down on both knees, his horns sinking; it goes out, and what is left is a weight of iron: it
   * goes over on its face, and the helm breaks off and rolls.
   */
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const F = m.model.fighter;
    const OVER = 1.0;
    const D = (m.stands ||= { from: JOINTS.map((k) => p[k].quaternion.clone()), hip: p.hip.position.clone(), fire: m.fire ?? 0.9, lies: bulk(p) });
    light(m, u < 0.4 ? lerp(D.fire, 1.9, u / 0.4) : 1.9 * (1 - ramp(0.45, 1.2, u)) * (0.85 + 0.15 * sin(u * 43) * sin(u * 29)));
    const k = smooth(clamp(u / 0.46, 0, 1));
    const w = clamp((u - OVER) / 0.5, 0, 1);
    const over = w * w * (1.4 - 0.4 * w) - (u > OVER + 0.5 ? exp(-(u - OVER - 0.5) * 10) * abs(sin((u - OVER - 0.5) * 16)) * 0.03 : 0);
    const loose = ramp(OVER + 0.05, OVER + 0.5, u);
    const bow = ramp(0.35, OVER, u);
    const T = {
      hip: [lerp(-0.04, 0.02, loose), 0, 0], body: [lerp(0.1 + 0.3 * bow, 0.05, loose), 0, side * 0.04 * loose], head: [lerp(-0.1 + 0.75 * bow, -0.5, loose), side * 0.3 * loose, side * 0.1 * bow],
      armL: [lerp(0.05 - 0.2 * bow, -2.75, loose), 0, lerp(-0.3, -0.45, loose)], elbowL: [lerp(-0.5, -0.3, loose), 0, 0],
      armR: [lerp(0.05 - 0.2 * bow, 0.12, loose), 0, lerp(0.3, 0.6, loose)], elbowR: [lerp(-0.45, -0.12, loose), 0, 0],
      legL: [lerp(-0.08, 0.02, loose), 0, -0.13], kneeL: [lerp(1.62, 0.12, loose), 0, 0], footL: [lerp(1.05, 0.95, loose), 0, 0],
      legR: [lerp(-0.08, 0.04, loose), 0, 0.13], kneeR: [lerp(1.62, 0.3, loose), 0, 0], footR: [lerp(1.05, 0.9, loose), 0, 0],
    };
    JOINTS.forEach((name, i) => {
      p[name].rotation.set(...T[name]);
      p[name].quaternion.slerpQuaternions(D.from[i], p[name].quaternion.clone(), k);
    });
    const { root } = m.model;
    p.hip.position.lerpVectors(D.hip, F.at, k);
    root.rotation.set(over * PI * 0.47, 0, side * -0.04 * over);
    root.position.set(0, -F.at.y, 0);
    root.position.y += under(m.obj, D.lies);
    m.lets ||= [
      { o: p.shield, at: 0.62, v: [-0.9, 0.5, 0.9], spin: [-1.6, 0.5, 0.6], lie: 'flat', bounce: 0.2 },
      { o: p.hand, at: 0.8, v: [0.9, 0.5, 0.5], spin: [1.4, 0.8, -1.2], lie: 'side', bounce: 0.24 },
      { o: p.head, at: OVER + 0.44, v: [side * 0.8, 1.7, 1.5], spin: [2.6, side * 0.8, side * -1.2], lie: 'top', bounce: 0.24, r: 0.42 },
    ];
    fallApart(m, u, m.lets, onHit);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42 * (1 - 0.6 * loose));
    // His cape comes down over his back after him.
    const flat = ramp(0.2, 1, over);
    p.cape.rotation.x += (lerp(-p.body.rotation.x, -0.1 + 0.42 * sin(PI * clamp(w * 1.1, 0, 1)), ramp(0, 0.3, over)) - p.cape.rotation.x) * soon(dt, 9);
    p.cape.rotation.z += (0 - p.cape.rotation.z) * soon(dt, 6);
    p.cape.scale.z = 1 - 0.55 * flat;
    p.skirts.scale.y = 1 - 0.4 * k * (1 - loose);
    p.skirts.scale.z = 1 - 0.35 * flat;
    for (const d of F.drapes) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: 0, open: 0 });
  },
};
const JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];

/** What he can kneel or lie on: [joint, x, y, z, radius]. */
const bulk = (p) => [
  [p.body, 0, 8.6 * U, 3.6 * U, 4 * U], [p.body, 0, 1 * U, 1.4 * U, 3.6 * U], [p.hip, 0, -2 * U, 1.6 * U, 4 * U], [p.capL, 1 * U, 0, 0, 5.6 * U], [p.capR, -1 * U, 0, 0, 5.6 * U],
  ...[p.footL, p.footR].flatMap((g) => [[g, 0, -2.3 * U, -1.6 * U, 0.5 * U], [g, 0, -2 * U, 4.6 * U, 0.7 * U]]), ...[p.kneeL, p.kneeR].map((g) => [g, 0, 0.6 * U, 0.6 * U, 4 * U]),
];

/** His fire: a bed of coals as he stands, higher as he comes on, and it roars as a blow gathers. */
export function burn(m, dt, s, wind) {
  const t = m.t + (m.phase || 0);
  const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const to = (calm ? 0.74 : 0.92) + 0.75 * up + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.3 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  // It is drawn by a slow bellows, and flickers.
  light(m, m.fire * (1 + 0.09 * sin(t * 1.9) + 0.05 * sin(t * 12.1 + 1) + 0.04 * sin(t * 19.7)));
}
/** `k` 1 is as it is painted: less goes red and dark, more goes to white. */
export function light(m, k) {
  const a = clamp(k, 0, 1.9);
  m.model.fire.color.setRGB(a ** 0.7, a, a ** 1.25);
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _at = new THREE.Vector3();
const _v = new THREE.Vector3();
/**
 * A fire that stands on one of them at the joint `o`, drawn as one of `three` flames by turns, `size` times as tall as it was carved. It stands up
 * straight however he moves, and leans back from the way it goes. `off`: how far its flicker is from another's.
 */
export function standing(m, dt, key, o, three, size, off = 0) {
  const { root } = m.model;
  const t = (m.t || 0) + (m.phase || 0);
  flicker(three, t + off);
  placeOf(o.parent, root, _m);
  _at.setFromMatrixPosition(_m);
  const was = ((m.flameAt ||= {})[key] ||= _at.clone());
  const v = _v.copy(_at).sub(was).multiplyScalar(dt > 0 ? 1 / dt : 0);
  was.copy(_at);
  const pace = m.model.walk?.speed || 0;
  swing(m, key, o, dt, { x: clamp(-v.z * 0.2 - pace * 0.09, -1, 1), z: clamp(v.x * 0.2, -1, 1), stiff: 90, damp: 9 });
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  o.quaternion.premultiply(_q);
  o.visible = size > 0.05;
  const i = off ? 1 : 0;
  o.scale.set(max(0.05, sqrt(size)) * (1 + 0.05 * sin(t * 23 + i)), max(0.05, size) * (1 + 0.08 * sin(t * 17 + 2 * i)), max(0.05, sqrt(size)));
}

export function buildHellguard() {
  const model = buildKnight(hellguardForm(), {
    kind: HELLGUARD_KIND, burns: true, bones: HELL_BONES, held: 'sword', shield: 'shield', at: HELLGUARD_AT, edge: [4, 34],
    hem: { stiff: 48, damp: 6 }, cloths: { cape: { top: -2, wide: 0.5, stiff: 32, damp: 5.2, behind: true } },
    extra: (p, hang) => { p.cape = hang(p.body, HELLGUARD_AT.cape, 'cape'); },
  });
  light({ model }, 0.82);
  return model;
}
