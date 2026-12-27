import { Quaternion, Vector3 } from 'three';
import { OGRE } from '../data/cyclopsKing.js';
import { lerp, ramp, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { CYC_U } from './cyclopsForm.js';
import { HURLER_AT, HURLER_BONES, LOOSE, ROCK_R, cyclopsHurlerForm } from './cyclopsHurlerForm.js';
import { buildCyclops, close, hangings, watch } from './cyclopsRig.js';
import { fade } from './elfRig.js';
import { stance, swing } from './man.js';

/**
 * How the One-Eyed Hurler goes about it (his body is src/entities/cyclopsHurlerForm.js): he leans into the straps of a creel of
 * boulders with the next one hanging from his right hand. He throws over his head, stepping through and folding after it, or slings
 * it flat from behind his knee with his whole back; then feels over his shoulder for another before he looks at you again.
 */
const { sin, max, min } = Math;

/** How the throw goes, by seconds from the stone leaving his hand: he feels behind him, has hold of the next, and has brought it round. */
const NEXT = [0.34, 0.74, 0.84, 1.2];
const THROW = { swing: 0.26, late: 0.1, past: 0.12, hold: 0.22, back: 0.42 };
const CALM = stance({ lean: 0.24, twist: -0.06, crouch: 0.03, rx: 0.41, ry: 0.08, rz: 0.36, re: -1.04, rb: 0.37, ra: -0.35, lx: 0.2, ly: 0.07, lz: 0.26, le: -0.9, x0: -0.06, z0: 0.05, x1: 0.06, z1: -0.06, hx: 0.02 });
const UP = stance({ lean: 0.3, twist: -0.3, turn: -0.2, crouch: 0.12, rx: -0.66, ry: 1.5, rz: 1.22, re: -2.3, rb: -1.02, ra: 0.6, lx: -0.64, ly: -0.08, lz: -0.14, le: -1.5, z0: 0.24, z1: -0.2, x0: -0.08, x1: 0.08, hy: 0.2, jaw: 0.08 }, CALM);
/** His hand over his shoulder, in the creel. */
const REACH = stance({ lean: 0.42, twist: -0.1, turn: 0, crouch: 0.06, rx: -3.14, ry: -0.86, rz: 0.37, re: -1.73, rb: -1.1, ra: 0.52, lx: -0.12, ly: 0.18, lz: 0.37, le: -1.66, hy: 0.1 }, UP);

/** Two throws of the stone straight up from his palm: how high it is, and how far his arm has gone down for it or up after it. */
const TOSS = [0.36, 0.56];
const AIR = 0.15;
function toss(into) {
  let [high, arm] = [0, 0];
  for (const at of TOSS) {
    const u = (into - at) / AIR;
    if (u > 0 && u < 1) high = 4 * u * (1 - u);
    // Down first, up with it, and down again under its weight.
    arm += 0.9 * ramp(-0.42, -0.2, u) * (1 - ramp(-0.16, 0.02, u)) - 0.5 * ramp(-0.12, 0.04, u) * (1 - ramp(0.2, 0.6, u)) + ramp(0.94, 1.06, u) * (1 - ramp(1.1, 1.34, u)) * (at === TOSS[1] ? 1 : 0.6);
  }
  return { high, arm };
}
/** Hitching the creel up his back, twice. */
const hitch = (into) => [0.36, 0.52].reduce((n, at) => n + ramp(at, at + 0.035, into) * (1 - ramp(at + 0.05, at + 0.12, into)), 0);

export const HURLER_KIND = {
  calm: CALM, up: UP,
  shots: ['over', 'round'],
  run: { lean: 0.44, twist: -0.1, turn: 0, crouch: 0.08 },
  habits: [
    // He tosses the stone in his palm; turns it about before his eye; shades the eye and looks along the horizon; and hitches the creel higher.
    (C) => { const { arm } = toss(C.into); return { lean: 0.16 + 0.03 * arm, twist: -0.1, crouch: 0.03 + 0.03 * arm, rx: -0.11 + 0.1 * arm, ry: 0.06, rz: 0.19, re: -1.77 + 0.3 * arm, rb: -1.1 - 0.2 * arm, ra: 0.13, hx: 0.12 - 0.24 * toss(C.into).high, hy: 0.24 }; },
    (C) => ({ lean: 0.2, rx: -0.63, ry: -0.2, rz: 0.08, re: -1.39 - 0.1 * ramp(0.3, 0.7, C.into), rb: -0.99, ra: 0.02 + 0.5 * sin(C.into * 9), hx: 0.12, hy: 0.16, hz: 0.12 * sin(C.into * 12) }),
    (C) => { const turn = sin((C.into - 0.2) * 9); return { lean: 0.06, twist: -0.06 + 0.2 * turn, lx: -0.88, ly: 0.68, lz: 0.89, le: -1.82, hx: -0.04, hy: 0.5 * turn }; },
    (C) => { const up = hitch(C.into); return { lean: 0.52 - 0.12 * up, crouch: 0.14 - 0.12 * up, lx: -0.2, le: -1.5, lz: 0.34 + 0.12 * up, rz: 0.4 + 0.1 * up, hx: 0.06 }; },
  ],
  blows: {
    // Back over his front foot, which leaves the ground, his other hand out at whoever it is for; and all of him goes after it.
    over: [
      stance({ lean: -0.2, twist: 0.86, turn: 0.5, crouch: 0.1, z0: 0.55, u0: 0.24, z1: -0.3, rx: -2.2, ry: 0.75, rz: 1.31, re: -2.19, rb: 0.99, ra: -0.5, lx: -0.51, ly: -0.19, lz: 0.91, le: -1.5, hy: -0.8, jaw: 0.1 }, UP),
      stance({ lean: 0.67, twist: -0.21, turn: -0.4, crouch: 0.18, z0: 0.5, z1: -0.4, u1: 0.1, rx: -1.59, ry: -0.7, rz: -0.39, re: -0.82, rb: 0.34, ra: 0.6, lx: 0.9, ly: -0.71, lz: 0.06, le: -1.86, hy: 0.2, jaw: 0.5 }, UP), THROW,
    ],
    // Wound right round behind his knee, and round with his whole back.
    round: [
      stance({ lean: -0.06, twist: 1.14, turn: 0.55, crouch: 0.2, z0: 0.3, z1: -0.3, rx: -0.33, ry: 1.5, rz: 0.63, re: -1.73, rb: 0.92, ra: -0.37, lx: 0.25, ly: -0.49, lz: 0.27, le: -2.2, hy: -0.8 }, UP),
      stance({ lean: -0.01, twist: -0.44, turn: -0.5, crouch: 0.12, z0: 0.3, z1: -0.3, rx: -0.66, ry: -1.49, rz: 1.07, re: -1.37, rb: -0.66, ra: 0.6, lx: 0.9, ly: -0.83, lz: 0.06, le: -1.99, hy: 0.3, jaw: 0.5 }, UP), THROW,
    ],
  },
  // Struck, he claps his free hand over the eye.
  stagger: stance({ lean: -0.1, twist: 0.35, crouch: 0.08, z0: 0.18, z1: -0.28, hx: 0.26, hy: -0.2, jaw: 0.4, rx: 0.89, ry: 0.6, rz: 0.09, re: -1.46, rb: -1.06, ra: 0.05, lx: -0.79, ly: 0.72, lz: 0.55, le: -1.94 }, CALM),
  beat: { breaths: 1.7, every: 4, slouch: 0.08 },
  fall: { way: 1, flat: 0.5, knees: 0.5, down: 1.05 },
  // Everyone counts from the same throw, whatever World 1 has him do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = m.thrown == null ? 0 : ramp(NEXT[0], NEXT[1], m.thrown) * (1 - ramp(NEXT[2], NEXT[3], m.thrown));
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], REACH[q], k);
  },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    const [fb, lr] = hangings(m, dt, C);
    const sp = m.fighting.sp;
    p.handR.rotation.set(sp.rb, 0, sp.ra);
    p.rock.visible = m.thrown == null || m.thrown > NEXT[1];
    const [tosses, looks, shades, hitches] = [0, 1, 2, 3].map((n) => habitOf(m, n));
    const up = hitches * hitch(C.into);
    juggle(m, tosses > 0.9 ? toss(C.into).high * TOSSED : 0);
    load(m, dt, C, up, s);
    swing(m, 'tails', p.tails, dt, { x: fb * 1.4 - p.head.rotation.x * 0.5, z: lr * 1.4, stiff: 40, damp: 3 });
    watch(m, dt, C, s, wind, { hk: max(C.hk, m.state === 'stagger' ? 1 : 0), lid: max(0.45 * looks, 0.4 * shades), at: looks > 0.4 ? [-0.1, 0.24] : tosses > 0.4 ? [-0.3, 0.3 - 0.5 * toss(C.into).high] : null });
    tread(m, s);
  },
  // He goes down on his face, and what he carried comes down on him and rolls.
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    const side = m.deadSide || 1;
    fade(m, dt);
    close(m, dt, u);
    p.bag.rotation.set(TILT + 0.3 * ramp(0.5, 0.95, u) * (1 - ramp(1, 1.25, u)) - 0.12 * ramp(1, 1.25, u), 0, 0.16 * over * side);
    swing(m, 'tails', p.tails, dt, { x: -0.5 * over, z: 0.2 * over * side, stiff: 40, damp: 5 });
    if (p.rock.visible) m.lets ||= [{ o: p.rock, at: 0.12, v: [1.7, 0.5, 0.5], spin: [3, 0, -7], lie: 'roll', big: true, r: ROCK_R * CYC_U, bounce: 0.2 }];
    m.lets ||= [];
    if (u > 1 && !m.spilt) {
      m.spilt = true;
      const more = p.loose.map((o, i) => ({ o, at: 1.02 + i * 0.07, v: [(i ? 0.9 : -0.6) + side * 0.1, 0.9 + 0.3 * i, 1.7 - 0.5 * i], spin: [8, 0, i ? -6 : 4], lie: 'roll', big: true, r: ROCK_R * CYC_U * LOOSE[i][3], bounce: 0.28 }));
      if (m.boneFall) m.boneFall.all.push(...more.map((q) => ({ ...q, free: false })));
      else m.lets = more;
    }
    if (m.lets.length) fallApart(m, u, m.lets, (q, hard) => { if (hard > 1.2) { q.o.getWorldPosition(_v); m.game?.fx?.dust?.(_v.x, m.y, _v.z, 5, 1.4, OGRE.dust); } });
  },
};
/** How far over he has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === HURLER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const _v = new Vector3();
const _q = new Quaternion();
const _w = new Quaternion();
/** How the creel lies on his back: its foot a little out from him. */
const TILT = 0.02;
/** How high he tosses it, metres of the model. */
const TOSSED = 0.3;

/** The stone this frame: in his palm, or `high` above it. */
function juggle(m, high) {
  const { rock, handR } = m.model.parts;
  rock.position.set(...HURLER_AT.rock).multiplyScalar(CYC_U);
  rock.rotation.x = high ? rock.rotation.x + 0.06 : rock.rotation.x * 0.8;
  if (!high) return;
  m.obj.updateWorldMatrix(true, true);
  rock.position.add(_v.set(0, high, 0).applyQuaternion(m.obj.getWorldQuaternion(_w)).applyQuaternion(handR.getWorldQuaternion(_q).invert()));
}
/** The creel knocks against his back as he treads, swings as he throws, and the two on top of it jump. */
function load(m, dt, C, up, s) {
  const { bag, loose } = m.model.parts;
  const kick = s != null && s > -0.1 && s < 0.3 ? 0.2 : 0;
  swing(m, 'bag', bag, dt, { x: kick - 0.12 * up + C.pace * 0.05 * max(0, sin(C.a * 2)) ** 2, z: C.pace * 0.06 * sin(C.a), stiff: 130, damp: 11, rest: [TILT, 0, 0] });
  bag.position.y = (HURLER_AT.bag[1] + 1.3 * up) * CYC_U;
  const jolt = (m.jolts ||= loose.map(() => ({ x: 0, v: 0 })));
  loose.forEach((o, i) => {
    const y = max(0, spring(jolt[i], C.pace * 1.1 * max(0, sin(C.a * 2 - 0.4 - i * 0.5)) ** 3 + 1.8 * up + (kick ? 0.8 : 0), 190, 11, dt));
    o.position.y = (LOOSE[i][1] + y) * CYC_U;
  });
}
/** The dust his front foot comes down in as he throws; the grit off the stone is the shot's own (src/entities/pirateAI.js). */
function tread(m, s) {
  if (s == null || s < -0.06 || s > 0.3 || m.thumped === m.stateN) return;
  m.thumped = m.stateN;
  m.model.parts.footL.getWorldPosition(_v);
  m.game?.fx?.dust?.(_v.x, m.y, _v.z, 7, 1.8, OGRE.dust);
}

const LOOK = {
  kind: HURLER_KIND, at: HURLER_AT, bones: HURLER_BONES, held: null, skirts: 'skirts', skirtTop: -1, hem: { stiff: 60, damp: 6, wide: 0.2 },
  extra(p, hang) {
    p.bag = hang(p.body, HURLER_AT.bag, 'bag');
    p.bag.rotation.x = TILT;
    p.loose = LOOSE.map(([x, y, z, k], i) => {
      const o = hang(p.bag, [x, y, z], 'rock');
      o.scale.setScalar(k);
      o.rotation.set(i * 2 + 1, i * 3, 1);
      return o;
    });
    p.tails = hang(p.head, HURLER_AT.tails, 'tails');
    p.rock = hang(p.handR, HURLER_AT.rock, 'rock');
    p.gun = p.rock;
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildCyclopsHurler() {
  const model = buildCyclops(cyclopsHurlerForm(), LOOK);
  // The arm with the stone in it swings no further than if it held a weapon.
  model.fighter.carry = 0.3;
  return model;
}
