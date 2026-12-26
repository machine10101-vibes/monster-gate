import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { DEMON_AT, demonKnightForm } from './demonKnightForm.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice } from './monsterDice.js';
import { KNIGHT_BONES, KNIGHT_U } from './plateForm.js';

/**
 * How the Demon Knight goes about it (his body is src/entities/demonKnightForm.js, the way any man moves
 * src/entities/man.js): a great weight of iron, and in no hurry. He comes on behind his shield with the sword up at his
 * shoulder, and everything that hangs on him swings and settles after each step. There is nothing in the suit but fire:
 * struck down he goes to one knee, it burns out of him, and the plates come down where he knelt.
 */
const { sin, abs, max, min, PI } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: 0.03, twist: 0.12, turn: 0.06, crouch: 0.025, rx: -0.02, rz: 0.42, re: -1.15, rb: -0.88, ra: 0.24, lx: -0.12, ly: 0.35, lz: 0.34, le: -1.15, sy: -0.42, sp: 0.02, x0: -0.05, z0: 0.08, x1: 0.06, z1: -0.08, hx: 0.04 });
const UP = stance({ lean: 0.16, twist: 0.42, turn: 0.26, crouch: 0.1, rx: -0.25, rz: 0.58, re: -1.15, rb: -0.68, ra: 0.06, lx: -0.7, ly: 0.55, lz: 0.2, le: -1.0, sy: -0.12, sp: 0.04, x0: -0.04, z0: 0.22, x1: 0.07, z1: -0.2, hx: 0.03 }, CALM);
/** Down behind the shield, the sword drawn back beside him. */
const RAM = stance({ lean: 0.5, tip: 0.12, twist: 0.3, turn: 0.2, crouch: 0.2, rx: 0.5, rz: 0.5, re: -1.15, rb: -0.35, ra: 0.5, lx: -1.0, ly: 0.75, lz: 0.05, le: -0.95, sy: 0.05, sp: 0.12, z0: 0.34, z1: -0.4, hx: -0.16 }, UP);
/** The sword up over his head in the fist that holds it, his shield out to the side. */
const HIGH = stance({ lean: -0.18, tip: -0.06, twist: 0.3, turn: 0.1, crouch: 0.03, rx: -2.85, rz: 0.16, re: -0.35, rb: -1.75, ra: 0, lx: -0.5, ly: 0.2, lz: 0.85, le: -0.9, sy: -0.75, z0: 0.14, z1: -0.14, hx: -0.25 }, UP);

export const DEMON_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['cleave', 'hew', 'bash'],
  run: { lean: 0.24, twist: 0.12, turn: 0, rx: 0.02, rz: 0.48, re: -1.05, rb: -0.5, ra: 0, lx: -0.6, ly: 0.5, lz: 0.2, le: -1.05, crouch: 0.07 },
  habits: [
    // He looks along the edge of his sword, turning it; he lowers his shield and looks out over the ash; he knocks the
    // flat of the blade on the rim of the shield, twice, for whoever is listening.
    (C) => ({ rx: -0.85, rz: -0.05, re: -1.25, rb: -0.8, ra: -0.3, rr: 1.1 * sin(C.into * 9), hx: 0.12, hy: 0.24, twist: -0.05 }),
    (C) => ({ lx: 0.1, lz: 0.42, le: -0.6, sy: -0.7, hx: -0.08, hy: 0.62 * sin(C.into * 6.5), lean: -0.02, twist: 0.02 }),
    (C) => { const k = abs(sin(C.into * 17)); return { rx: -0.85, rz: -0.1 - 0.12 * k, re: -1.15, rb: -0.7 + 0.12 * k, ra: -0.55 - 0.35 * k, lx: -0.62, ly: 0.7, lz: 0.05, le: -1.1, sy: 0.2, hy: 0.1, twist: 0.12 - 0.1 * k }; },
  ],
  blows: {
    // Across, from behind his shoulder to beyond the shield, which swings out of the way of it.
    cleave: [
      stance({ lean: 0.02, twist: 1.1, turn: 0.48, crouch: 0.13, rx: -1.35, rz: 1.0, re: -0.95, rb: -0.75, ra: 0.75, rr: 1.3, lx: -1.0, ly: 0.4, lz: 0.1, le: -0.8, sy: 0.1, z0: 0.28, z1: -0.24 }, UP),
      stance({ lean: 0.32, twist: -0.95, turn: -0.42, crouch: 0.2, rx: -1.35, rz: -0.3, re: -0.16, rb: 0.14, ra: -0.85, rr: 1.45, lx: 0.35, ly: 0.2, lz: 0.75, le: -0.7, sy: -1.15, z0: 0.1, z1: 0.26 }, UP), { swing: 0.2, late: 0.08, past: 0.14, hold: 0.28, back: 0.55 },
    ],
    hew: [
      stance({ lean: -0.2, tip: -0.06, twist: 0.55, turn: 0.22, crouch: 0.07, rx: -2.6, rz: 0.36, re: -1.0, rb: -2.6, lx: -1.05, ly: 0.4, lz: 0.2, le: -0.7, sy: 0, z0: 0.26, z1: -0.2, hx: 0.02 }, UP),
      stance({ lean: 0.54, tip: 0.16, twist: -0.42, turn: -0.22, crouch: 0.2, rx: -1.25, rz: -0.12, re: -0.2, rb: 0.5, ra: -0.1, lx: 0.3, ly: 0.2, lz: 0.7, le: -0.9, sy: -0.9, z0: 0.46, z1: -0.32, hx: 0.05 }, UP), { swing: 0.2, past: 0.09, hold: 0.32, back: 0.55 },
    ],
    // His whole weight behind the shield, straight out from the shoulder.
    bash: [
      stance({ lean: 0.04, twist: -0.62, turn: -0.3, crouch: 0.2, fwd: -0.1, rx: -0.3, rz: 0.7, re: -1.4, rb: -1.1, lx: 0.12, ly: 0.3, lz: 0.3, le: -1.75, sy: 0.2, sp: 0, z0: 0.12, z1: -0.24 }, UP),
      stance({ lean: 0.42, tip: 0.12, twist: 0.85, turn: 0.4, crouch: 0.2, fwd: 0.16, rx: 0.35, rz: 0.75, re: -1.0, rb: -0.5, lx: -1.75, ly: 0.12, lz: -0.05, le: -0.16, sy: 0.05, sp: -0.06, z0: 0.52, z1: -0.42, hx: -0.02 }, UP), { swing: 0.16, late: 0.02, past: 0.07, hold: 0.26, back: 0.5 },
    ],
    // The tour of his ground: he charges behind the shield, and he drives the sword into the earth and the fire runs from it.
    rush: [RAM, stance({ lean: 0.62, crouch: 0.16, lx: -1.3, le: -0.6 }, RAM), { swing: 0.12, past: 0.04, hold: 0.5, back: 0.55 }],
    hellfire: [
      HIGH,
      stance({ lean: 0.62, tip: 0.2, twist: -0.1, turn: -0.05, crouch: 0.36, rx: -1.0, rz: -0.1, re: -0.5, rb: 1.05, ra: 0, lx: 0.1, ly: 0.2, lz: 0.75, le: -1.0, sy: -0.9, z0: 0.42, z1: -0.4, hx: -0.1 }, UP), { swing: 0.22, past: 0.05, hold: 0.55, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: -0.3, turn: -0.1, crouch: 0.13, rx: -0.5, rz: 0.75, re: -0.8, rb: -0.7, ra: 0.4, lx: -0.9, ly: 0.4, lz: 0.4, le: -0.8, sy: 0.1, z0: 0.2, z1: -0.34, hx: 0.25 }, CALM),
  beat: { breaths: 1.3, every: 4.2 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = drift(m, C, m.t);
    // The caps of his shoulders go half way with his arms, and jump on their straps with each step.
    const jolt = C.pace * max(0, sin(C.a * 2)) ** 3 * 0.05 + clamp((m.fighting?.sag.v || 0) * 0.02, -0.08, 0.08);
    for (const [cap, arm, k] of [[p.capL, p.armL, 1], [p.capR, p.armR, -1]]) {
      cap.quaternion.identity().slerp(arm.quaternion, 0.42);
      cap.rotateZ(k * jolt);
    }
    // The plates over his thighs are pushed up by them, and fall back.
    for (const [key, plate, leg] of [['tasL', p.tasL, p.legL], ['tasR', p.tasR, p.legR]]) swing(m, key, plate, dt, { x: min(0.1, leg.rotation.x * 0.9) - 0.03 + max(0, fb) * 0.2, z: leg.rotation.z * 0.6 + lr * 0.2, stiff: 260, damp: 17 });
    burn(m, dt, s, wind);
  },
  /** The fire goes out of him, and there was nothing else in there. */
  apart(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const R = m.boneFall ? null : monsterDice(m, 'apart');
    const D = (m.comes ||= (() => {
      const r = () => R() - 0.5;
      const rigid = (o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, bounce: 0.2, ...more });
      const pose = (o) => [o, o.quaternion.clone()];
      return { y: p.hip.position.y, z: p.hip.position.z, from: [p.hip, p.body, p.head, p.armL, p.elbowL, p.armR, p.elbowR, p.hand, p.legL, p.kneeL, p.footL, p.legR, p.kneeR, p.footR].map(pose), list: [
        rigid(p.hand, 0.9, [1.1 + r() * 0.3, 0.9, 0.7], [1.2, 1.6, -1.6], 'flat', { bounce: 0.3 }),
        rigid(p.shield, 0.86, [-1.2 + r() * 0.3, 0.9, 0.6], [-2.4, 0.5, 0.8], 'flat', { bounce: 0.24 }),
        rigid(p.capL, 1, [-2.1 + r() * 0.4, 2.1, r()], [0.8, r(), 5.4], 'top'), rigid(p.capR, 1.0, [2.1, 2.3, -0.5 + r()], [-0.8, r(), -5.2], 'top'),
        rigid(p.elbowL, 1.02, [-1.3 + r() * 0.4, 1.1, 0.9], [3, 2 * r(), 2], 'long'), rigid(p.elbowR, 1.0, [1.5 + r() * 0.3, 1.0, 0.8], [3, 2 * r(), -2], 'long'),
        rigid(p.armL, 1.05, [-1.4, 0.9, r() - 0.5], [2, r(), 3], 'long'), rigid(p.armR, 1.04, [1.5, 0.9, r() - 0.5], [2, r(), -3], 'long'),
        rigid(p.head, 1.02, [side * 0.7 + r() * 0.4, 3.2, 1.7], [4.6, 0.4, side * -1.4], 'roll', { bounce: 0.36, r: 0.3 }),
        rigid(p.tasL, 1.08, [-1.3, 0.8, 0.6], [2, 0, 2], 'flat'), rigid(p.tasR, 1.08, [1.4, 0.8, 0.5], [2, 0, -2], 'flat'),
        rigid(p.body, 1.1, [r() * 0.4, 0.8, -0.3], [-1.2, 0, side * -0.6], 'flat', { bounce: 0.14 }),
        rigid(p.footL, 1.16, [-0.4, 0.2, 0.6], [0.5, 0, 1], 'top'), rigid(p.kneeL, 1.16, [-0.7, 0.4, 0.7], [1.4, 0, 1], 'long'), rigid(p.legL, 1.18, [-0.8, 0.4, 0.3], [-1.6, 1, 1], 'long'),
        rigid(p.footR, 1.17, [0.5, 0.2, -0.5], [0.4, 0.3, 0], 'top'), rigid(p.kneeR, 1.17, [0.7, 0.3, -0.3], [1.2, 0, -1], 'long'), rigid(p.legR, 1.2, [0.8, 0.4, 0], [-1.6, -1, -1], 'long'),
        rigid(p.hip, 1.2, [0, 0, 0.3], [2, 0.4, 0], 'flat', { bounce: 0.1 }),
      ] };
    })());
    if (u < 1.22) kneel(m, D, u);
    // The fire leaps out of every split in him, and is gone.
    const out = u < 0.85 ? 1 + 1.6 * smooth(u / 0.85) : 2.6 * (1 - ramp(0.85, 1.25, u));
    light(m, out * (0.85 + 0.15 * sin(u * 43) * sin(u * 29)));
    return fallApart(m, u, D.list, onHit);
  },
};

/** Each foot as it comes down, like a dropped anvil. */
function tread(m, L) {
  const g = m.game;
  if (!g?.fx?.dust || m.model.walk.speed < 1) return;
  g.fx.dust(L.x, L.y, L.z, 2, 0.9, 0x7a706a);
  const P = g.player?.pos;
  if (P && Math.hypot(P.x - m.x, P.z - m.z) < 10) g.shake?.(0.03);
}

/** His fire: low as he stands, higher as he comes on, and it blazes as a blow gathers. Shared, as all he does is. */
function burn(m, dt, s, wind) {
  const t = m.t + (m.phase || 0);
  const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const to = (calm ? 0.72 : 0.92) + 0.75 * up + (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 0.3 : 0);
  m.fire = (m.fire ?? to) + (to - (m.fire ?? to)) * soon(dt, up ? 14 : 4);
  light(m, m.fire * (1 + 0.07 * sin(t * 7.3) + 0.05 * sin(t * 12.1 + 1) + 0.04 * sin(t * 19.7)));
}
/** `k` 1 is as it is painted: less goes red and dark, more goes to white. */
function light(m, k) {
  const a = clamp(k, 0, 1.9);
  m.model.fire.color.setRGB(a ** 0.7, a, a ** 1.25);
}

const _to = [];
/** One knee down, the sword's point on the ground before him, his head going down on his chest. */
function kneel(m, D, u) {
  const p = m.model.parts;
  const k = smooth(clamp(u / 0.5, 0, 1));
  const bow = ramp(0.45, 1, u);
  const shake = u > 0.5 ? sin(u * 61) * 0.012 * bow : 0;
  const T = m.model.fighter.H;
  _to.length = 0;
  _to.push([0.1, 0, 0], [0.22 + 0.32 * bow + shake, 0.12, 0], [0.25 + 0.45 * bow, 0.1, shake * 2], [-0.3, 0.3, -0.45], [-1.15 + 0.2 * bow, 0, 0], [-0.75, 0, 0.25], [-0.55, 0, 0], [PI / 2 + 0.75 + 0.35 * bow, 0, 0], [-1.52, 0, -0.1], [1.45, 0, 0], [0, 0, 0], [0.04, 0, 0.1], [1.62, 0, 0], [1.05, 0, 0]);
  D.from.forEach(([o, q], i) => {
    if (o.parent === m.obj) return;
    o.rotation.set(..._to[i]);
    o.quaternion.slerpQuaternions(q, o.quaternion.clone(), i > 7 ? k : smooth(clamp(k * 1.1 - 0.05, 0, 1)));
  });
  // His weight goes down until something of him is on the ground.
  p.hip.position.z = lerp(D.z, D.z - T * 0.12, k);
  p.hip.position.y = D.y * lerp(1, 0.42, k);
  p.hip.position.y += under(m.obj, (D.balls ||= balls(p)));
  // The cloth heaps up under him.
  p.skirts.scale.y = 1 - 0.4 * k;
}
const balls = (p) => [...[p.kneeL, p.kneeR].map((g) => [g, 0, 0.6 * U, 0.6 * U, 3.7 * U]), ...[p.footL, p.footR].flatMap((g) => [[g, 0, -2.3 * U, -1.6 * U, 0.5 * U], [g, 0, -2 * U, 5.4 * U, 0.6 * U]])];

export function buildDemonKnight() {
  const model = buildMan(demonKnightForm(), {
    kind: DEMON_KIND, unit: KNIGHT_U, bones: KNIGHT_BONES, fists: true, burns: true, held: 'sword', shield: 'shield', skirts: 'skirts', skirtTop: -2.5,
    weapon: { grip: 0 }, hem: { stiff: 52, damp: 6 },
    extra(p, hang) {
      const at = ([x, y, z], s) => [x * s, y, z];
      for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
        p[`cap${k}`] = hang(p.body, at(DEMON_AT.pauldron, s), `pauldron${k}`);
        p[`tas${k}`] = hang(p.hip, at(DEMON_AT.tasset, s), `tasset${k}`);
      }
    },
  });
  model.fire.color.setRGB(0.8, 0.72, 0.66);
  model.walk.tread = tread;
  // Where the edge of his sword begins and ends, up from his fist, in metres.
  model.edge = [3.5 * U, 32 * U];
  model.parts.strikers = [{ node: model.parts.hand, kind: 'blade' }];
  return model;
}
