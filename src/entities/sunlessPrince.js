import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { COURT_U } from './courtForm.js';
import { buildElf, clock, lit, stream, trappings } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { stance, swing } from './man.js';
import { EDGE, LOCK, PRINCE_AT, PRINCE_BONES, sunlessPrinceForm } from './sunlessPrinceForm.js';

/**
 * How Prince Noctyr goes about it (his body is src/entities/sunlessPrinceForm.js, what each attack does src/entities/darkPrinceAI.js).
 * He does not hurry and he does not stoop. The sabre lies easy in one hand and the black sun turns over the other; he walks as
 * if the hall were empty, and when he strikes it is one line from his heel to the point. The sun goes where he sends it: before
 * his palm for the lance, high over the hall for the eclipse, on the pommel when he drives the sabre into the floor.
 */
const { sin, cos, max, min, PI } = Math;
const U = COURT_U;

const CALM = stance({ lean: -0.05, twist: 0.14, turn: 0.1, crouch: 0.005, rx: 0.02, ry: -0.2, rz: 0.3, re: -0.8, rb: -0.5, ra: 0.3, lx: -0.12, ly: 0.1, lz: 0.26, le: -1.32, x0: -0.04, z0: 0.1, x1: 0.05, z1: -0.08, hx: -0.05, hy: 0.04 });
const UP = stance({ lean: 0.04, twist: 0.34, turn: 0.24, crouch: 0.05, rx: -0.15, ry: -0.25, rz: 0.42, re: -1.05, rb: -0.42, ra: 0.2, lx: -0.55, ly: 0.05, lz: 0.34, le: -1.15, x0: -0.05, z0: 0.24, x1: 0.07, z1: -0.2, hx: -0.02, hy: -0.22 }, CALM);
/** His left arm, held out of the way of the sabre, with the sun in the hand of it. */
const ASIDE = { lx: -0.35, ly: 0, lz: 0.95, le: -0.5 };

const coil = stance({ lean: 0.3, tip: 0.1, twist: 0.95, turn: 0.5, crouch: 0.26, rx: -0.28, rz: 0.38, re: -2.1, rb: 0.3, ra: 0.8, rr: 1.96, lx: -1.0, lz: 0.2, le: -1.2, z0: 0.3, z1: -0.3, hy: -0.7, hx: 0, ry: 0.9 }, UP);
const whirling = stance({ lean: 0.14, twist: -0.2, turn: -0.08, crouch: 0.12, rx: -3, rz: 1.2, re: -2.09, rb: -2.33, ra: 1.03, rr: 0.01, lx: -0.7, lz: 1.35, le: -0.2, x0: 0.08, z0: 0.08, x1: 0.06, z1: -0.2, u1: 0.16, hy: 0.1, hx: -0.04, ry: 0.9 }, UP);
const bow = stance({ lean: 0.52, tip: 0.16, twist: 0.5, turn: 0.2, crouch: 0.16, rx: 0.5, rz: 0.75, re: -0.2, rb: -0.1, ra: 1.0, lx: -1.1, ly: 0.6, lz: -0.1, le: -1.5, z0: 0.34, z1: -0.3, hy: 0, hx: 0.3 }, UP);
/** The Phantom Waltz, for src/entities/bossSpecialPoses.js: coiled low, twice round with the blade held out flat, and he comes out of it with a bow. */
export const WALTZ = () => [[-1.15, null], [-0.55, coil], [-0.08, coil], [0.04, whirling, 'out'], [0.76, whirling], [0.94, bow, 'out'], [1.25, bow], [1.85, null]];

export const PRINCE_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.16, twist: 0.2, turn: 0.06, crouch: 0.08, rx: 0.25, rz: 0.5, re: -0.65, rb: -0.36, ra: 0.45, lx: -0.3, lz: 0.42, le: -1.0, hx: -0.04 },
  habits: [
    // He lifts the sun to his eyes and looks into it; he looks down the edge of the sabre; he looks away down the hall, and waits.
    (C) => ({ lx: -1.05, ly: 0.35, lz: 0.2, le: -1.72, hx: 0.06, hy: -0.4, hz: -0.14 + 0.04 * sin(C.into * 5), twist: 0.3 }),
    (C) => ({ rx: -1.15, ry: -0.35, rz: 0.12, re: -1.15, rb: -1.05, ra: -0.25, hy: 0.34, hx: 0.04 + 0.05 * sin(C.into * 9), hz: 0.12, twist: -0.06 }),
    (C) => ({ hy: 0.75 * sin(C.into * 1.6 + 0.5), hx: -0.16, lean: -0.1, lx: 0.05, lz: 0.42, le: -1.1 }),
  ],
  blows: {
    // From as high as he can reach to the floor, one long step after it.
    rend: [
      stance({ lean: -0.24, tip: -0.08, twist: 0.36, turn: 0.18, crouch: 0, rx: -2.75, rz: 0.2, re: -0.55, rb: -2.35, ...ASIDE, z0: 0.3, u0: 0.12, z1: -0.2, hx: -0.14 }, UP),
      stance({ lean: 0.6, tip: 0.2, twist: -0.42, turn: -0.2, crouch: 0.28, fwd: 0.08, rx: -1.2, rz: 0.06, re: -0.1, rb: 0.2, ra: 0, lx: 0.75, lz: 0.75, le: -0.4, z0: 0.54, z1: -0.42, hx: -0.16, hy: 0.2 }, UP), { swing: 0.18, late: 0.02, past: 0.06, hold: 0.32, back: 0.6 },
    ],
    // Once round on his heel, the blade held out and the sun at the end of his other arm.
    crescent: [coil, whirling, { swing: 0.2, late: 0, past: 0.04, hold: 0.44, back: 0.5 }],
    // The sun is drawn in to his breast, and goes out down the line from a straight arm.
    lance: [
      stance({ lean: -0.1, tip: -0.03, twist: 0.8, turn: 0.42, crouch: 0.1, fwd: -0.06, rx: 0.3, rz: 0.6, re: -0.9, rb: -0.5, ra: 0.6, lx: -1.42, ly: 0.2, lz: 0.5, le: -0.7, z0: 0.3, z1: -0.28, hx: 0, hy: -0.62 }, UP),
      stance({ lean: 0.2, tip: 0.08, twist: 0.95, turn: 0.5, crouch: 0.17, fwd: 0.1, rx: 0.55, rz: 0.75, re: -0.6, rb: -0.35, ra: 0.75, lx: -1.55, ly: 0, lz: 0.86, le: -0.03, z0: 0.5, z1: -0.36, hx: -0.04, hy: -0.7 }, UP), { swing: 0.1, late: 0, past: 0.05, hold: 0.3, back: 0.55 },
    ],
    // Low, the sabre back past his left hip; and when he is there again it has already gone through.
    shadowstep: [
      stance({ lean: 0.42, tip: 0.14, twist: -0.75, turn: -0.4, crouch: 0.32, fwd: -0.04, rx: -0.49, ry: -0.27, rz: -0.48, re: -1.58, rb: 1.48, ra: -1.29, rr: 3.14, lx: -0.6, lz: 0.5, le: -1.3, z0: -0.3, z1: 0.4, hx: -0.2, hy: 0.6 }, UP),
      stance({ lean: 0.4, tip: 0.12, twist: 0.7, turn: 0.35, crouch: 0.26, fwd: 0.1, rx: -0.34, rz: 0.48, re: -1.49, rb: -1.52, ra: 1.4, rr: 3.1, lx: -0.7, lz: 0.5, le: -0.9, z0: 0.5, z1: -0.46, hx: -0.14, hy: -0.5, ry: 0 }, UP), { swing: 0.16, late: 0.02, past: 0.14, hold: 0.42, back: 0.55 },
    ],
    // The sun goes up from his hand until it hangs over the hall, and he pulls it down.
    eclipse: [
      stance({ lean: -0.16, tip: -0.05, twist: 0.2, turn: 0.1, crouch: -0.01, rx: 0.2, rz: 0.7, re: -0.4, rb: 0.1, ra: 0.8, lx: -2.8, ly: 0, lz: 0.24, le: -0.16, z0: 0.12, z1: -0.1, hx: -0.4, hy: -0.1 }, UP),
      stance({ lean: 0.24, tip: 0.08, twist: -0.24, turn: -0.1, crouch: 0.2, rx: 0.35, rz: 0.95, re: -0.4, rb: 0, ra: 1.0, lx: -0.9, ly: 0, lz: 0.85, le: -0.6, z0: 0.24, z1: -0.24, hx: 0.05, hy: 0 }, UP), { swing: 0.16, late: 0.02, past: 0.1, hold: 0.36, back: 0.6 },
    ],
    // The sabre turned over in both hands, point down, and driven into the floor.
    nightfall: [
      stance({ lean: -0.22, tip: -0.08, twist: 0.04, turn: 0, crouch: -0.01, rx: -2.1, rz: -0.2, re: -0.7, rb: 1.57, ra: 0, two: 1, z0: 0.14, z1: -0.14, hx: -0.34, hy: 0 }, UP),
      stance({ lean: 0.5, tip: 0.22, twist: 0, turn: 0, crouch: 0.42, fwd: 0.02, rx: -0.95, rz: -0.4, re: -1.2, rb: 1.57, ra: 0, two: 1, z0: 0.36, z1: -0.36, hx: 0.05, hy: 0 }, UP), { swing: 0.2, late: 0, past: 0.02, hold: 0.72, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.4, turn: 0.16, crouch: 0.1, rx: -0.4, rz: 0.75, re: -0.8, rb: -0.5, ra: 0.4, lx: -0.7, lz: 0.85, le: -0.9, z0: 0.18, z1: -0.36, hx: 0.2, hy: 0.2 }, UP),
  beat: { breaths: 1.2, every: 4.8, slouch: 0.02 },
  fall: { way: 1, flat: 0.3, knees: 0.85, down: 1.6, drop: { from: 0.5, to: [1.1, 0.8], turn: -0.5, over: PI / 2 } },
  each, fallen,
};

/** How far round he is in the crescent, `s` seconds from its landing: a quarter as the blow lands. */
export const whirl = (s) => -2 * PI * smooth(clamp((s + 0.2) / 0.62, 0, 1));

const bodyOf = (m) => (m.prince ||= { hot: 0.8, rage: 0, sun: 0.8, at: new THREE.Vector3(), up: 0, turn: 0, palm: [-0.05, -1.45] });
const rageOf = (m) => (m.enraged || m.hp < m.maxHp / 2 ? 1 : 0);

function each(m, dt, C, s, wind, blow) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const calm = /^(idle|wander|stand)$/.test(m.state || 'idle');
  const gathered = s != null && s < 0.1 ? ramp(-(wind || 0.6), -0.05, s) : s != null ? 1 - ramp(0.1, 0.6, s) : 0;
  B.rage += (rageOf(m) - B.rage) * soon(dt, 1.6);
  B.hot += ((calm ? 0.78 : 0.9) + 0.3 * B.rage + 0.7 * gathered - B.hot) * soon(dt, gathered ? 12 : 4);
  lit(m.model, B.hot * (1 + 0.05 * sin(t * 2.1) + 0.06 * B.rage * sin(t * 9)));

  const [fb, lr] = trappings(m, dt, C);
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const nod = lean + p.head.rotation.x;
  const round = s != null && blow === 'crescent' ? ramp(-0.15, 0.1, s) * (1 - ramp(0.36, 0.7, s)) : m.special && m.state !== 'recover' ? 0.8 : 0;
  const rush = s != null && blow === 'shadowstep' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.45, 0.8, s)) : 0;
  stream(m, 'mane', p.mane, dt, { back: min(0.75 - nod, 0.3 - nod * 0.85 + max(0, fb) * 0.8 + 0.5 * round + 0.3 * rush), side: lr * 1.2 - p.head.rotation.z, least: 0.12, rest: [0, -0.12, -0.08], flap: min(0.5, C.pace * 0.3 + round * 0.4) });
  p.forelocks.forEach((o, i) => swing(m, `lock${i}`, o, dt, { x: clamp(-nod * 0.95 + max(0, fb) * 0.4 - 0.06, -0.9, 0.6), z: clamp(-(p.head.rotation.z + p.body.rotation.z) + lr * 0.7 + (i ? 0.05 : -0.05) * (1 + 8 * round), -0.6, 0.6), stiff: 56 + i * 6, damp: 5 }));
  swing(m, 'cape', p.cape, dt, { x: min(0.8 - lean, 0.05 - lean * 0.85 + fb * 0.8 + 0.55 * round + 0.25 * rush), z: lr * 0.5, stiff: 34, damp: 5.5 });
  sunOf(m, dt, s, wind, blow, calm);
}

/** How his left hand is turned: [bent at the wrist, rolled about the arm]. It lies open, palm up; or is held up flat before him. */
const PALM = { up: [-0.05, -1.45], out: [-1.35, 0], high: [-1.1, 0], loose: [0.2, -0.4] };
const _m = new THREE.Matrix4();
const _to = new THREE.Vector3();
const _v = new THREE.Vector3();
/** Where the black sun is, in the model's own metres, and how large. */
function sunOf(m, dt, s, wind, blow, calm) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const { orb } = p;
  const pull = s != null && s < 0 ? ramp(-wind * 0.95, -wind * 0.15, s) : 0;
  const after = s != null && s >= 0;

  const both = (s != null && blow === 'nightfall' && s < 1) ? 1 : 0;
  const how = s != null && blow === 'lance' && s < 0.5 ? PALM.out : s != null && blow === 'eclipse' && s < 0.05 ? PALM.high : both ? PALM.loose : PALM.up;
  for (const i of [0, 1]) B.palm[i] += (how[i] - B.palm[i]) * soon(dt, s == null ? 8 : 18);
  if (!both) p.handL.rotation.set(B.palm[0], B.palm[1], 0);

  /* Over his palm; and from there wherever he sends it. */
  _to.fromArray(PRINCE_AT.palm).multiplyScalar(U).applyMatrix4(placeOf(p.handL, root, _m));
  _to.y += 0.05 + 0.014 * sin(t * 1.7);
  let size = (calm ? 0.85 : 1) + 0.2 * B.rage;
  let quick = 0;
  if (s != null && blow === 'lance') {
    // It swells before his hand, and is gone down the line.
    if (after && s < 0.55) size = 0;
    else if (!after) { size += 0.9 * pull; _to.z += 0.12 * pull; }
    quick = after ? 60 : 16;
  } else if (s != null && blow === 'eclipse') {
    const up = after ? 1 - ramp(0.12, 0.3, s) : smooth(ramp(-wind * 0.86, -wind * 0.2, s));
    _to.lerp(_v.set(0, 90 * U + 0.05 * sin(t * 3), 10 * U), up);
    size = after ? (s < 0.14 ? 6.2 : s < 0.75 ? 0 : size) : size + 3.6 * up;
    quick = after ? 16 : 14;
  } else if (both) {
    // On the pommel: it goes down through the blade into the floor.
    _to.set(0, -10.5 * U, 0).applyMatrix4(placeOf(p.hand, root, _m));
    size = after ? (s < 0.95 ? 0 : size) : size + 0.5 * pull;
    quick = after ? 20 : 14;
  }
  B.sun += (size - B.sun) * soon(dt, quick || 4);
  B.at.lerp(_to, B.set ? soon(dt, quick ? 40 : 22) : 1);
  B.set = true;
  orb.position.copy(B.at);
  orb.visible = B.sun > 0.03;
  orb.scale.setScalar(max(0.01, B.sun * (1 + 0.02 * sin(t * 4.3) + 0.04 * pull * sin(t * 37))));
  B.turn += dt * (0.9 + 5 * pull + 0.8 * B.rage);
  // Its fire stands round it as you see it from before him; the ring goes round the other way.
  p.corona.rotation.set(0.22 * sin(t * 0.6), 0.35 * sin(t * 0.43), -B.turn);
  p.corona.scale.setScalar(1 + 0.08 * sin(t * 3.1) + 0.12 * pull);
  p.orbit.rotation.set(0.5 + 0.25 * sin(t * 0.8), B.turn * 1.4, 0.35 * cos(t * 0.7));
  if (orb.visible && (pull > 0.05 || (after && B.sun > 1.6))) {
    orb.getWorldPosition(_v);
    m.game?.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0x9a4cff, (0.5 + 0.5 * B.sun) * (m.baseScale || 1), 0.6 * max(pull, 0.5));
  }
}

/** What goes with him: the light, the sun over his hand, and the crown off his head. */
function fallen(m, dt, u, { over, side = 1 }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const k = soon(dt, 8);
  // The sun is the first to go. It swells, and closes on nothing.
  root.updateMatrix();
  const D = (m.shed ||= { sun: p.orb.position.clone().applyMatrix4(root.matrix), size: B.sun });
  const gone = ramp(0.35, 0.75, u);
  p.orb.position.copy(D.sun);
  p.orb.position.y += 0.25 * ramp(0, 0.7, u);
  p.orb.position.applyMatrix4(_m.copy(root.matrix).invert());
  p.orb.scale.setScalar(max(0.001, (D.size + 1.3 * ramp(0, 0.35, u)) * (1 - gone)));
  p.orb.visible = gone < 0.99;
  p.corona.rotation.z -= dt * (3 + 14 * gone);
  B.hot = max(0.05, 1.5 * (1 - ramp(0.3, 1.9, u)));
  lit(m.model, 0.12 + B.hot);

  for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, lerp(0.42, 0.2, over));
  p.skirts.scale.z += (1 - 0.45 * over - p.skirts.scale.z) * k;
  const down = ramp(1.35, 1.85, u);
  p.cape.rotation.x += (0.12 * over * (1 - down) - 0.14 * down - p.cape.rotation.x) * k;
  p.mane.forEach((o, i) => { o.rotation.x += ((i ? 0.02 : 0.1 - p.head.rotation.x) * over - o.rotation.x) * k; o.rotation.z += ((i ? -0.1 : -0.35) * over * side - o.rotation.z) * k; });
  p.forelocks.forEach((o, i) => { o.rotation.x += (-0.5 * over - o.rotation.x) * k; o.rotation.z += ((i ? 0.5 : -0.5) * over - o.rotation.z) * k; });
  if (over > 0.5) p.mane.forEach((o) => layAlong(m, o));
  m.lets ||= [{ o: p.crown, at: 1.15, v: [side * 0.9, 0.7, 1.5], spin: [3, 0, -side * 1.6], lie: 'top', bounce: 0.3, big: true }];
  fallApart(m, u, m.lets);
}

const LOOK = {
  kind: PRINCE_KIND, at: PRINCE_AT, unit: U, bones: PRINCE_BONES, held: 'sabre', skirts: 'skirts', skirtTop: -1.4, edge: EDGE, weapon: { grip: -0.17, span: [-0.24, -0.1], out: 0.6 }, hem: { stiff: 48, damp: 6.5 },
  cloths: { cape: { top: -2, wide: 0.4, stiff: 30, damp: 5.2, behind: true } },
  gait: { stride: 0.97, lift: 0.13, swing: 0.6 },
  extra(p, hang) {
    // What a portrait of him is of.
    p.bust = p.head.children.find((o) => o.isMesh);
    p.crown = hang(p.head, [0, 0, 0], 'crown');
    p.cape = hang(p.body, PRINCE_AT.cape, 'cape');
    p.mane = [];
    for (const i of [0, 1, 2]) p.mane.push(hang(p.mane[i - 1] || p.head, i ? [0, -LOCK, 0] : PRINCE_AT.mane, `mane${i}`));
    const [fx, fy, fz] = PRINCE_AT.forelock;
    p.forelocks = [hang(p.head, [-fx, fy, fz], 'forelockL'), hang(p.head, [fx, fy, fz], 'forelockR')];
    const [x, y, z] = PRINCE_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'pauldronR');
    p.capL = hang(p.body, [-x, y, z], 'pauldronL');
    p.orb = hang(p.hip.parent, [-9, 38, 9], 'orb');
    p.corona = hang(p.orb, [0, 0, 0], 'corona');
    p.orbit = hang(p.orb, [0, 0, 0], 'orbit');
    // What he throws goes from there.
    p.gun = p.orb;
  },
};

export function buildSunlessPrince() {
  const model = buildElf(sunlessPrinceForm(), LOOK);
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind|rend|crescent|lance|shadowstep|eclipse|nightfall|phantomwaltz|recover|stagger/;
  return model;
}
