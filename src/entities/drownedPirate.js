import { Vector3 } from 'three';
import { clamp, ramp, smooth, soon } from './beastMoves.js';
import { comeApart } from './boneMan.js';
import { layAlong } from './boneFall.js';
import { giveChains, hangChains } from './chainHang.js';
import { DROWNED, drownedPirateForm, KEDGE } from './drownedPirateForm.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { MAN_U } from './manForm.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the Drowned Deckhand goes about it (his body is src/entities/drownedPirateForm.js, the way any man moves
 * src/entities/man.js): as if the water were still over him. He leans into every step and his head comes after it, his weed
 * hangs in the air and is slow to settle, and he hauls the ship's anchor about in both hands: down out of the air, or right
 * round him and back, the chain running after it. Struck down, it takes him to the bottom.
 */
const { sin, cos, max, min, floor, PI } = Math;
const _v = new Vector3();

const CALM = stance({ lean: 0.14, twist: 0.12, turn: 0.08, crouch: 0.05, rx: -0.38, ry: -0.38, rz: 0.05, re: -1.07, rb: -0.95, ra: 0.65, two: 1, x0: -0.05, z0: 0.07, x1: 0.05, z1: -0.07, hx: 0.12, hz: 0.12, rr: -1.79 });
const UP = stance({ lean: 0.28, twist: 0.3, turn: 0.18, crouch: 0.12, rx: -0.76, ry: -0.88, rz: 0.15, re: -0.93, rb: -0.43, ra: 0.97, two: 1, x0: -0.05, z0: 0.2, x1: 0.07, z1: -0.18, hx: -0.02, hz: 0.08, rr: -1.14 }, CALM);
/** Each swing of the round ends where the next one starts. */
const ACROSS = stance({ lean: 0.3, twist: -0.92, turn: -0.42, crouch: 0.18, rx: -0.54, ry: 0.24, rz: -0.26, re: -1.2, rb: 0.15, ra: -0.38, rr: 1.02, two: 1, z0: 0.08, z1: 0.24, jaw: 0.4, hy: 0.35, hx: 0 }, UP);
const BACK = stance({ lean: 0.24, twist: 0.9, turn: 0.42, crouch: 0.18, rx: -1.11, ry: 0.18, rz: -0.5, re: -0.12, rb: -0.14, ra: 0.13, rr: 1.04, two: 1, z0: 0.3, z1: -0.16, jaw: 0.4, hy: -0.3, hx: 0 }, UP);

export const DROWNED_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.4, twist: 0.1, turn: 0, crouch: 0.08 },
  habits: [
    // He brings up some of the sea; he looks at his empty hand; he lets his head go over to one side, and listens to the water.
    (C) => ({ lean: 0.42 + 0.05 * sin(C.into * 17), hx: 0.34, jaw: 0.45, crouch: 0.09 }),
    (C) => ({ two: 0, lx: -1.25, ly: 0.2, lz: 0.05, le: -1.15, lw: -0.5 + 0.3 * sin(C.into * 9), hx: 0.3, hy: 0.32, hz: 0.2 }),
    (C) => ({ hz: 0.46 * smooth(C.into * 2), hy: -0.5, hx: -0.08, twist: -0.05, lean: 0.08, jaw: 0.16 }),
  ],
  blows: {
    // The tide coming in: up over his head, up on his toes, and all of it down at once.
    smash: [
      stance({ lean: -0.3, tip: -0.1, twist: 0.16, turn: 0.06, crouch: -0.02, rx: -1.51, ry: -0.64, rz: -0.32, re: -1.46, rb: -3.03, ra: 0.37, two: 1, z0: 0.26, u0: 0.1, z1: -0.14, jaw: 0.45, hx: -0.24, hz: 0, rr: -0.61 }, UP),
      stance({ lean: 0.72, tip: 0.24, twist: -0.06, turn: 0, crouch: 0.32, fwd: 0.06, rx: -1.2, ry: -0.1, rz: -0.29, re: -0.12, rb: 1.4, ra: 0.06, two: 1, z0: 0.46, z1: -0.34, jaw: 0.5, hx: -0.12, hz: 0, rr: -0.35 }, UP), { swing: 0.2, late: 0.04, past: 0.06, hold: 0.36, back: 0.6 },
    ],
    combo: [
      stance({ lean: 0.06, twist: 1.0, turn: 0.46, crouch: 0.14, rx: -0.28, ry: 0.27, rz: -0.48, re: -1.25, rb: -1, ra: 0.92, rr: 0.51, two: 1, z0: 0.28, z1: -0.2, jaw: 0.2, hy: -0.5 }, UP), ACROSS, { swing: 0.21, late: 0.07, past: 0.16, hold: 0.26, back: 0.6 },
    ],
    back: [stance({ twist: -1.05 }, ACROSS), BACK, { swing: 0.2, late: 0.07, past: 0.16, hold: 0.26, back: 0.6 }],
    chop: [
      stance({ lean: -0.16, tip: -0.05, twist: 0.6, turn: 0.26, crouch: 0.06, rx: -0.8, ry: -1.01, rz: 1.09, re: -1.72, rb: -1.44, ra: 1.4, two: 1, z0: 0.22, z1: -0.16, jaw: 0.4, rr: 0.35 }, UP),
      stance({ lean: 0.58, tip: 0.18, twist: -0.36, turn: -0.18, crouch: 0.24, rx: -0.99, ry: -0.37, rz: -0.02, re: -0.51, rb: 0.3, ra: 0.37, two: 1, z0: 0.42, z1: -0.3, jaw: 0.5, hx: -0.06, rr: 0.11 }, UP), { swing: 0.19, late: 0.04, past: 0.08, hold: 0.3, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.32, twist: 0.4, turn: 0.12, crouch: 0.1, rx: -0.6, rz: 0.4, re: -0.8, rb: -0.7, two: 0, lx: -0.7, lz: 1.0, le: -0.5, z0: 0.2, z1: -0.34, hx: -0.4, hz: 0.34, jaw: 0.5 }, CALM),
  beat: { breaths: 0, every: 4.2, slouch: 0.06 },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    // A swell goes through him, whatever he is doing, and his head rides it late.
    const swell = [sin(t * 0.9) + 0.4 * sin(t * 1.7 + 1), sin(t * 0.7 + 2) + 0.4 * sin(t * 1.3)];
    const slack = s == null ? 1 : 0.25;
    p.body.rotation.z += (0.022 * swell[0] + 0.075 * sin(C.a) * C.pace) * slack;
    p.body.rotation.x += (0.018 * swell[1] + 0.05 * sin(C.a * 2) * C.pace) * slack;
    p.head.rotation.z += (0.05 * sin(t * 0.9 - 0.9) - 0.13 * sin(C.a - 0.7) * C.pace) * slack;
    p.head.rotation.x += (0.03 * sin(t * 0.7 + 1) + 0.06 * sin(C.a * 2 - 0.9) * C.pace) * slack;
    p.jaw.rotation.x = max(p.jaw.rotation.x, 0.08 + 0.05 * sin(t * 1.1));
    // His weed hangs as it did under water: it goes with him late, lifts when he comes down, and is slow to settle.
    const sink = clamp(-(m.fighting?.sag.v || 0) * 0.05 + (m.fighting?.G?.rise || 0) * 2, -0.3, 0.6);
    const back = 0.24 * min(1, Math.hypot(m.avx || 0, m.avz || 0) / 3);
    const float = (k) => 0.09 * sin(t * 0.8 + k) + 0.05 * sin(t * 1.45 + k * 2.3);
    const plumb = p.head.rotation.x + p.body.rotation.x + p.hip.rotation.x;
    const over = p.head.rotation.z + p.body.rotation.z;
    const soft = { stiff: 17, damp: 4.2 };
    swing(m, 'mane', p.mane, dt, { x: clamp(back + 0.12 + float(0) + sink - min(0, plumb) * 0.9 - max(0, plumb) * 0.35, -0.12, 1.1), z: lr - over * 0.7 + float(3), ...soft });
    swing(m, 'hankL', p.hankL, dt, { x: back * 1.2 + float(1) - plumb * 0.55 + fb, z: clamp(-0.1 + lr - over * 0.6 + float(4) - sink * 0.5, -0.9, 0.1), ...soft });
    swing(m, 'hankR', p.hankR, dt, { x: back * 1.2 + float(2) - plumb * 0.55 + fb, z: clamp(0.1 + lr - over * 0.6 + float(5) + sink * 0.5, -0.1, 0.9), ...soft });
    swing(m, 'beard', p.beard, dt, { x: clamp(-plumb * 0.8 - p.jaw.rotation.x * 0.7 + back * 0.6 + float(6) - sink, -1.1, 0.35), z: lr - over * 0.6 + float(7), stiff: 22, damp: 4.4 });
    swing(m, 'tassel', p.tassel, dt, { x: -plumb * 0.6 + fb, z: lr * 1.6 - over * 0.8 + float(8) * 0.6, stiff: 26, damp: 3.6 });
    swing(m, 'lantern', p.lantern, dt, { x: -p.hip.rotation.x + fb * 1.4, z: lr * 1.8 - 0.06, stiff: 62, damp: 3.4 });
    // The light in him, and in the lantern, comes up as he gathers himself.
    const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
    const hot = (m.deep = (m.deep ?? 0) + ((C.still ? 0 : 0.15) + 0.75 * up - (m.deep ?? 0)) * soon(dt, 12));
    const wave = 0.5 + 0.5 * sin(t * 1.9 + sin(t * 0.7));
    p.eyes.scale.setScalar(0.9 + 0.08 * wave + 0.16 * hot);
    p.lamp.scale.setScalar(0.84 + 0.12 * wave + 0.16 * hot);
    water(m, C, s, blow);
  },
  /** The anchor goes down, and he goes down after it; the light in the lantern is the last of him to go out. */
  apart(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const F = comeApart(m, dt, u, (piece, r) => [
      piece(p.hand, 0.1, [0.2 + r() * 0.2, 0.3, 0.9], [2.4, 0, r()], 'side', { bounce: 0.14, big: true }),
      piece(p.lantern, 0.46, [-0.9 + r() * 0.3, 0.9, 0.5], [2, 1, 3], 'long', { bounce: 0.4 }),
      piece(p.handL, 0.26, [-0.5, 0.5, 0.8 + r() * 0.4], [4 * r(), 4, 5], 'flat'), piece(p.elbowL, 0.28, [-0.5 + r() * 0.3, 0.3, 0.7], [3, 2 * r(), 3], 'long'), piece(p.armL, 0.36, [-0.8, 0.5, -0.1 + r() * 0.4], [2, r(), 4], 'long'),
      piece(p.handR, 0.36, [0.5, 0.5, 0.7 + r() * 0.4], [4 * r(), -4, 5], 'flat'), piece(p.elbowR, 0.38, [0.6 + r() * 0.3, 0.4, 0.5], [3, 2 * r(), -3], 'long'), piece(p.armR, 0.44, [0.8, 0.5, r() * 0.4], [2, r(), -4], 'long'),
      piece(p.jaw, 0.62, [side * 0.3, 1, 1], [6, 2, 1], 'top', { bounce: 0.3, soft: [p.beard] }),
      piece(p.head, 0.58, [side * 0.7 + r() * 0.3, 1.4, 0.9], [4, 0.6, side * -2.2], 'roll', { bounce: 0.34, r: 0.18, soft: [p.mane, p.hankL, p.hankR, p.tassel] }),
      piece(p.footL, 0.34, [-0.4, 0.2, 0.2], [1, 0, 2], 'top'), piece(p.kneeL, 0.34, [-0.6, 0.3, 0.6], [1.6, 0, 1.4], 'long', { bounce: 0.4 }), piece(p.legL, 0.42, [-0.5, 0.2, 0.3], [-2, 1, 1], 'long'),
      piece(p.footR, 0.48, [0.3, 0.1, 0.5], [0.6, 0.4, 0], 'top'), piece(p.kneeR, 0.48, [0.45, 0.2, 0.2], [1.5, 0, -1], 'long'), piece(p.legR, 0.52, [0.5, 0.2, 0], [-2, -1, -1], 'long'),
      piece(p.body, 0.52, [r() * 0.3, 0.2, 0.35], [2.6, 0, side * -0.5], 'flat', { bounce: 0.1 }), piece(p.hip, 0.54, [0, 0, -0.1], [-1.2, 0.4, 0], 'flat', { bounce: 0.1 }),
    ], onHit);
    const f = soon(dt, 5);
    const loose = (m.loose ||= [p.mane, p.beard, p.hankL, p.hankR, p.tassel].map((o) => ({ o, x: o.rotation.x, y: o.rotation.y, z: o.rotation.z })));
    const far = 0.4 * ramp(0.1, 0.5, u);
    [0.9 * ramp(0.1, 0.5, u) - 0.7 * ramp(0.8, 1.5, u), -1 * ramp(0.1, 0.5, u) + 0.8 * ramp(0.8, 1.5, u), far, far, 0].forEach((x, i) => {
      const L = loose[i];
      L.x += (x - L.x) * f;
      L.o.rotation.set(L.x, L.y, L.z);
      layAlong(m, L.o);
    });
    const gone = (a, b) => max(0.001, 1 - ramp(a, b, u)) * (0.92 + 0.08 * sin(floor(u * 30) * 7.7));
    p.eyes.scale.setScalar(gone(0.5, 1.1));
    p.lamp.scale.setScalar(gone(1.5, 1.9));
    // What the sea had left in him runs out.
    const g = m.game;
    for (const { R } of monsterEvents(m, 'out', 46, u > 0.3 && u < 1)) g.fx.emit?.(m.x + (R() - 0.5) * 0.7, m.y + 0.3 + R() * 0.8 * (1 - u), m.z + (R() - 0.5) * 0.7, (R() - 0.5) * 2, R() * 1.2, (R() - 0.5) * 2, WATER[(R() * 3) | 0], 0.05 + R() * 0.05, 0.6, 9);
    hangChains(m, dt);
    const k = ramp(1.9, 2.55, u);
    for (const j of p.links) j.scale.setScalar(max(0.001, 1 - k * k));
    return F;
  },
};

const WATER = [0x9adcee, 0xd8f6ff, 0x4a9cb4];
/** What runs off him: drops from the weed and the anchor; some of the sea, when he brings it up; and a wave where the anchor lands. */
function water(m, C, s, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { head, hand } = m.model.parts;
  const from = (o, x, y, z) => o.localToWorld(_v.set(x * MAN_U, y * MAN_U, z * MAN_U));
  for (const { R } of monsterEvents(m, 'drip', 3)) {
    if (R() < 0.5) from(head, (R() - 0.5) * 7, -6 * R(), R() < 0.5 ? 3 : -4);
    else from(hand, (R() - 0.5) * 2, KEDGE.crown - 4 - R() * 5, (R() - 0.5) * 12);
    g.fx.emit(_v.x, _v.y, _v.z, 0, 0, 0, WATER[(R() * 3) | 0], 0.035 + R() * 0.02, 0.6, 9);
  }
  const { fighting: B } = m;
  const sick = B?.one === DROWNED_KIND.habits[0] && B.habit > 0.6;
  for (const { R } of monsterEvents(m, 'sick', 34, sick)) {
    if (R() > 0.5 + 0.5 * sin((C.into || 0) * 17)) continue;
    from(head, (R() - 0.5) * 2, 0.6, 3.4);
    const v = 0.9 + R() * 0.7;
    g.fx.emit(_v.x, _v.y, _v.z, sin(m.yaw) * v, -0.4, cos(m.yaw) * v, WATER[(R() * 3) | 0], 0.04 + R() * 0.04, 0.6, 9);
  }
  if (s == null) return;
  for (const { R } of monsterEvents(m, 'haul', 26, s > -0.24 && s < 0.12)) {
    from(hand, (R() - 0.5) * 3, KEDGE.crown - R() * 6, (R() - 0.5) * 12);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 0.6 + R(), (R() - 0.5) * 1.4, WATER[(R() * 3) | 0], 0.05 + R() * 0.04, 0.55, 8);
  }
  if ((blow === 'smash' || blow === 'chop') && s >= 0 && s < 0.2 && m.rang !== `${m.stateN}${blow}`) {
    m.rang = `${m.stateN}${blow}`;
    from(hand, 0, KEDGE.crown, 0);
    const [x, z] = [_v.x, _v.z];
    g.fx.dust?.(x, m.y, z, 5, 1.3, 0x7f9a9c);
    g.fx.burst?.(x, m.y + 0.12, z, WATER, 18, 3.4, 0.06, 0.5);
  }
}

export function buildDrownedPirate() {
  const model = buildMan(drownedPirateForm(), {
    kind: DROWNED_KIND, held: 'kedge', fists: true, skirts: 'skirts', skirtTop: -1, jaw: DROWNED.jaw, hem: { stiff: 40, damp: 5 },
    weapon: { grip: -0.19, span: [-0.25, -0.13], palm: 0.02, out: 0.7 }, gait: { lift: 0.12, stride: 0.96, swing: 0.7 },
    extra(p, hang) {
      p.eyes = hang(p.head, DROWNED.eyes, 'eyes');
      for (const k of ['mane', 'hankL', 'hankR', 'tassel']) p[k] = hang(p.head, DROWNED[k], k);
      p.beard = hang(p.jaw, DROWNED.beard, 'beard');
      p.lantern = hang(p.hip, DROWNED.lantern, 'lantern');
      p.lamp = hang(p.lantern, DROWNED.lamp, 'lamp');
      p.links = Array.from({ length: KEDGE.lengths }, () => hang(p.hip, [0, 0, 0], 'chain'));
    },
  });
  const { parts: p, settle } = model;
  giveChains(model, [{ from: p.hand, at: [0, (KEDGE.ring - 1.3) * MAN_U, 0], joints: p.links, length: KEDGE.length * MAN_U, thick: 0.035 }]);
  model.settle = (m, dt) => {
    settle(m, dt);
    hangChains(m, dt);
  };
  const still = { model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0 };
  poseMan(still, 1, { t: 0 });
  for (let i = 0; i < 20; i++) hangChains(still, 0.05);
  // Wherever he is put, it is hung afresh.
  for (const c of model.chains) c.p = null;
  return model;
}
