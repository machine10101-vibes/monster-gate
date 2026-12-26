import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { holdOn } from './fighterMoves.js';
import { buildKnight, kneeling, plates, stance } from './knightRig.js';
import { ribbons } from './lightbearer.js';
import { swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { light, shine, upright } from './throneguard.js';
import { dawnMarshalForm, MARSHAL_AT, MARSHAL_BONES } from './dawnMarshalForm.js';

/**
 * How Ser Aurelion, the Dawn Marshal, goes about it (his body is src/entities/dawnMarshalForm.js, the way any man moves
 * src/entities/man.js): he stands with one fist on his hip and the Daystar upright beside him, and never hurries. In both hands it goes the
 * sun's own ways: up from behind him, round, and from over his head to the floor; the star in it drinks in light as a blow gathers and
 * flares as it lands. He does not fall. He goes down on one knee at his staff, his crown slides from his bowed head, the star he has kept lit
 * gutters and goes out, and he stays there.
 */
const { sin, cos, max, min, PI } = Math;

const CALM = stance({ lean: -0.04, twist: 0.06, turn: 0.04, crouch: 0, rx: 0.26, ry: 0.17, rz: 0.34, re: -1.22, rb: -1.47, ra: 0.07, rr: 1.26, lx: 0.3, ly: 0.7, lz: 0.72, le: -1.5, two: 0, x0: -0.02, z0: 0.05, x1: 0.03, z1: -0.04, hx: 0.02 });
const UP = stance({ lean: 0.12, twist: 0.42, turn: 0.3, crouch: 0.09, rx: 0.24, ry: -0.72, rz: 0.38, re: -1.61, rb: -0.59, ra: -0.18, rr: 0.84, lx: -0.8, ly: 0, lz: 0, le: -0.7, two: 1, x0: -0.06, z0: 0.22, x1: 0.08, z1: -0.22, hx: 0 }, CALM);
/** Its butt off the floor, to be knocked on it; leaning over it as he bows; and his other hand lifted to the star. */
const LIFT = stance({ lean: -0.07, rx: 0.54, ry: 0, rz: 0.74, re: -1.63, rb: -1.61, ra: 0.06, rr: 0.78 }, CALM);
const BOW = stance({ lean: 0.17, tip: 0.05, crouch: 0.012, hx: 0.4, lx: -0.72, ly: 0.75, lz: 0.05, le: -1.92, rx: 0.22, ry: 0.29, rz: 0.28, re: -1.41, rb: -1.51, ra: 0.13, rr: 1.33 }, CALM);
const TEND = stance({ lean: -0.02, twist: 0.42, turn: 0.1, hx: -0.4, hy: -0.5, lx: -1.9, ly: 0.7, lz: -0.1, le: -0.7, rx: -0.26, ry: -0.2, rz: 0.15, re: -0.81, rb: -1.47, ra: -0.04, rr: 1.35 }, CALM);
/** The Daystar held up over him as high as he can reach. */
const NOON = stance({ lean: -0.12, tip: -0.04, twist: 0.1, turn: 0.05, crouch: -0.005, rx: -1.34, ry: -0.4, rz: -0.27, re: -1.84, rb: -1.57, ra: 0.36, rr: 1.33, lx: -0.2, ly: 0, lz: 0.75, le: -0.6, two: 0, z0: 0.12, z1: -0.12, hx: -0.34 }, UP);

/** The stance `k` of the way from one to another. */
const between = (a, b, k) => Object.fromEntries(Object.keys(b).map((n) => [n, lerp(a[n] ?? 0, b[n], k)]));

export const MARSHAL_KIND = {
  calm: CALM, up: UP,
  /** What World 1's one plain attack may be, its commonest first. */
  plain: ['smash', 'rise', 'sweep'],
  run: { lean: 0.22, twist: 0.38, turn: 0.1, crouch: 0.06 },
  habits: [
    // He calls the hall to order, three knocks of the staff; he looks down one side of the chapel and the other; he lifts his hand to the star
    // as a man does who trims a lamp; he bows, his fist on his heart.
    (C) => between(CALM, LIFT, max(0, sin(C.into * 18.8 - 1.2)) ** 2),
    (C) => { const k = clamp(1.8 * sin(C.into * 6.3), -1, 1); return { hy: 0.85 * k, hx: -0.02, twist: 0.06 - 0.12 * k }; },
    (C) => ({ ...TEND, ly: TEND.ly + 0.1 * sin(C.into * 9), le: TEND.le - 0.1 * sin(C.into * 11) }),
    (C) => between(CALM, BOW, smooth(clamp(1.6 * sin(C.into * PI), 0, 1))),
  ],
  blows: {
    // From its height to the floor.
    smash: [
      stance({ lean: -0.22, tip: -0.08, twist: 0.36, turn: 0.14, crouch: 0.02, rx: -1.94, ry: -1.23, rz: 0.07, re: -1.72, rb: -1.96, ra: 1.4, rr: 0.56, z0: 0.24, z1: -0.2, hx: -0.1 }, UP),
      stance({ lean: 0.56, tip: 0.18, twist: -0.14, turn: -0.08, crouch: 0.17, fwd: 0.03, rx: -0.93, ry: -0.31, rz: -0.4, re: -1.21, rb: 1.33, ra: 0.24, rr: -0.12, z0: 0.48, z1: -0.34, hx: 0 }, UP), { swing: 0.2, past: 0.05, hold: 0.36, back: 0.6 },
    ],
    // It comes up from the floor behind him, before him, and over his left shoulder.
    rise: [
      stance({ lean: 0.34, tip: 0.1, twist: 0.98, turn: 0.5, crouch: 0.17, rx: 0.43, ry: -0.56, rz: 0.99, re: -1.9, rb: 1.98, ra: 1.05, rr: -0.65, z0: 0.3, z1: -0.24, hx: -0.12 }, UP),
      stance({ lean: -0.12, tip: -0.05, twist: -0.6, turn: -0.32, crouch: 0, fwd: 0.05, rx: -0.29, ry: -0.01, rz: -0.46, re: -1.71, rb: -1.02, ra: -0.21, rr: -0.46, z0: 0.16, z1: 0.04, u1: 0.03, hx: -0.16 }, UP), { swing: 0.24, late: 0.05, past: 0.12, hold: 0.3, back: 0.6 },
    ],
    // Backhanded, from behind his left shoulder round to his right, level.
    sweep: [
      stance({ lean: 0.08, twist: -0.86, turn: -0.44, crouch: 0.14, rx: 0.06, ry: -0.73, rz: 0.37, re: -2.1, rb: -0.34, ra: -0.52, rr: -1.21, z0: -0.1, z1: 0.24, hx: 0, hy: 0.4 }, UP),
      stance({ lean: 0.24, twist: 0.9, turn: 0.4, crouch: 0.17, rx: -1.17, ry: -1.38, rz: -0.04, re: -1.05, rb: 0.84, ra: 0.59, rr: 0.01, z0: 0.28, z1: -0.22, hx: 0, hy: -0.3 }, UP), { swing: 0.24, late: 0.08, past: 0.14, hold: 0.3, back: 0.6 },
    ],
    // The tour of his hall: he holds the star up, and its light comes down where he looks.
    smite: [NOON, stance({ lean: 0.1, crouch: 0.07, rx: -1.35, re: -0.7, rb: -1.3, hx: 0.04 }, NOON), { swing: 0.18, past: 0.06, hold: 0.5, back: 0.55 }],
  },
  stagger: stance({ lean: -0.22, twist: -0.18, turn: -0.06, crouch: 0.1, rx: -0.3, ry: 0, rz: 0.5, re: -1.0, rb: -0.95, ra: 0.3, rr: 0.8, two: 0, lx: -0.5, ly: 0, lz: 0.75, le: -0.9, z0: 0.18, z1: -0.34, hx: 0.24 }, CALM),
  beat: { breaths: 1.6, every: 4.6 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const [fb, lr] = plates(m, dt, C);
    cloth(m, dt, fb, lr, [-0.9, 0.8]);
    ribbons(m, dt, fb, lr);
    shine(m, dt, s, wind);
    kindle(m, dt, s, wind);
    p.crown.rotation.set(0, 0, 0);
  },
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const OUT = 1.45;
    // The star goes down by fits and starts, and the lights on him with it.
    const flick = u < OUT ? max(0, sin(u * 23) * sin(u * 37 + 1)) : 0;
    const left = 1 - ramp(0.35, OUT, u);
    light(m, lerp(0.14, m.fire ?? 0.9, left) + 0.35 * flick * left);
    const lit = max(0.001, (0.2 + 0.8 * left) * (1 + 0.3 * flick) * (1 - ramp(OUT, OUT + 0.25, u)));
    p.star.scale.setScalar(lit);
    p.star.rotation.y += dt * (0.4 + 3 * left);
    p.star.visible = u < OUT + 0.25;
    burn(m.model, 0.35 + 0.8 * left + 0.5 * flick);

    const bow = ramp(0.45, 1.1, u);
    const slack = ramp(OUT - 0.05, OUT + 0.45, u);
    const k = kneeling(m, u, {
      body: [0.12 + 0.2 * bow + 0.1 * slack, 0, side * 0.03 * slack], head: [0.1 + 0.52 * bow + 0.08 * slack, 0, side * 0.1 * bow],
      armR: [lerp(-1.25, -0.42, slack), 0, lerp(0.05, 0.22, slack)], elbowR: [lerp(-0.75, -0.3, slack), 0, 0], armL: [lerp(-1.1, -0.62, slack), lerp(0, 0.2, slack), 0], elbowL: [lerp(-0.7, -1.1, slack), 0, 0],
    });
    if (p.hand.parent !== m.obj) {
      upright(m, k, PI / 2);
      holdOn(m, { down: 0, two: k * (1 - slack) });
    }
    m.lets ||= [
      { o: p.crown, at: 0.98, v: [-0.5, 0.5, 0.9], spin: [2.6, 0, side * -1.4], lie: 'top', bounce: 0.34 },
      // It topples forward past the crown, the ring flat to the floor.
      { o: p.hand, at: OUT, v: [0.15, 0, 0.3], spin: [2.2, 0, side * -0.2], lie: 'side', bounce: 0.14, soft: p.ribbons },
    ];
    fallApart(m, u, m.lets, onHit);
    ribbons(m, dt, 0, 0);
    if (p.hand.parent === m.obj) for (const o of p.ribbons) layAlong(m, o);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
    // His cape settles round him.
    p.cape.rotation.x += (-0.24 - 0.2 * bow - p.cape.rotation.x) * soon(dt, 9);
    p.cape.rotation.z += (0 - p.cape.rotation.z) * soon(dt, 6);
    p.cape.scale.y = 1 - 0.34 * k;
    swing(m, 'plume', p.plume, dt, { x: -0.6 * (0.3 + 0.8 * bow), z: 0, stiff: 50, damp: 5 });
  },
};

/** His cape hangs straight down however he leans, and the plume a little late in what his head does. */
function cloth(m, dt, fb, lr, [least, most]) {
  const p = m.model.parts;
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const roll = p.hip.rotation.z + p.body.rotation.z;
  swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.9 + max(0, fb) * 0.7 + 0.02, least, most), z: clamp(lr * 0.8 - roll * 0.9, -0.4, 0.4), stiff: 38, damp: 6.5 });
  swing(m, 'plume', p.plume, dt, { x: min(0.5, max(0, fb) * 0.5) - (lean + p.head.rotation.x) * 0.5, z: clamp(lr * 0.9 - p.head.rotation.z, -0.4, 0.4), stiff: 58, damp: 4.4 });
}

const _at = new THREE.Vector3();
/** The star burns apart from the lights in his armour. `k` 1 is as it is painted. */
const burn = (model, k) => model.sunFire.color.setRGB(k ** 1.1, k, k ** 0.85);

/** The star turns in its ring. Light is drawn into it as a blow gathers; it flares as the blow lands, and is some time coming back to itself. */
function kindle(m, dt, s, wind) {
  const { star } = m.model.parts;
  const B = (m.arts ||= { size: 1, turn: 0 });
  const t = (m.t || 0) + (m.phase || 0);
  const calmly = /^(idle|wander)$/.test(m.state || 'idle');
  const wroth = m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1 : 0;
  const got = s != null && s < 0 ? ramp(-wind * 0.95, -wind * 0.1, s) : 0;
  const burst = s != null && s >= 0 ? 1 - ramp(0.06, 0.45, s) : 0;
  const full = (calmly ? 0.92 : 1.02) + 0.14 * wroth + 0.36 * got + 0.5 * burst;
  B.size += (full - B.size) * soon(dt, got || burst ? 16 : 3);
  B.turn += dt * (calmly ? 0.6 : 1.1) * (1 + 9 * got + 6 * burst);
  star.scale.setScalar(B.size * (1 + 0.03 * sin(t * 3.7) + 0.05 * got * sin(t * 43)));
  star.rotation.set(B.turn, 0.25 * sin(t * 0.7), 0);
  burn(m.model, (calmly ? 1.05 : 1.15) + 0.2 * wroth + 0.6 * got + 0.5 * burst);
  const glow = max(got, burst, 0.25 * wroth);
  if (glow < 0.05) return;
  const { game } = m;
  star.getWorldPosition(_at);
  game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xffd86a, 0.9 + glow * 2, 0.7 * glow);
  for (const { R } of monsterEvents(m, 'dawning', 26, got > 0.1)) {
    const a = R() * PI * 2;
    const h = R() * 1.6 - 0.8;
    const r = 0.8 + R() * 0.8;
    game?.fx?.emit?.(_at.x + cos(a) * r, _at.y + h, _at.z + sin(a) * r, (-cos(a) * r) / 0.3, -h / 0.3, (-sin(a) * r) / 0.3, R() < 0.6 ? 0xffe89a : 0x9ad8ff, 0.06 + R() * 0.05, 0.3, 0);
  }
}

export function buildDawnMarshal() {
  const sunFire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const model = buildKnight(dawnMarshalForm(), {
    kind: MARSHAL_KIND, burns: true, bones: MARSHAL_BONES, held: 'staff', at: MARSHAL_AT, edge: [21, 37], weapon: { grip: 0.62, span: [0.17, 0.72], out: 0.4 },
    hem: { stiff: 48, damp: 6 }, cloths: { cape: { top: -2, wide: 0.5, stiff: 32, damp: 5.2, behind: true } },
    extra(p, hang) {
      p.bust = p.head.children.find((o) => o.isMesh);
      p.cape = hang(p.body, MARSHAL_AT.cape, 'cape');
      p.crown = hang(p.head, MARSHAL_AT.crown, 'crown');
      p.plume = hang(p.head, MARSHAL_AT.plume, 'plume');
      p.star = hang(p.hand, MARSHAL_AT.star, 'star');
      p.ribbons = [-1, 1].map((s) => hang(p.hand, [s * 1.2, MARSHAL_AT.ribbon[1], 0], 'ribbon'));
      p.star.traverse((c) => { if (c.isMesh) c.material = sunFire; });
    },
  });
  Object.assign(model, { sunFire });
  light({ model }, 0.9);
  const still = { model, t: 0 };
  ribbons(still, 0, 0, 0);
  kindle(still, 0, null, 0.55);
  return model;
}
