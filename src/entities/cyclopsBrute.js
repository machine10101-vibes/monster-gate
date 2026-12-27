import { Vector3 } from 'three';
import { OGRE } from '../data/cyclopsKing.js';
import { ramp } from './beastMoves.js';
import { BRUTE_AT, cyclopsBruteForm } from './cyclopsBruteForm.js';
import { CYC_U } from './cyclopsForm.js';
import { buildCyclops, close, dangle, hangings, watch } from './cyclopsRig.js';
import { fade } from './elfRig.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the One-Eyed Brute goes about it (his body is src/entities/cyclopsBruteForm.js): a rolling, flat-footed walk with one arm
 * swinging at his knee and the tree up beside him. He draws the tree right back round behind him and brings it across, and is
 * carried round after it; or takes it in both hands, leans back until his belly leads, and drops it on whatever is there.
 */
const { sin, max, min, PI } = Math;

/** Rubbing round and round, or up and down: -1 to 1, while he is at it. */
const rub = (into, fast) => sin(into * fast) * ramp(0.26, 0.34, into) * (1 - ramp(0.66, 0.74, into));
const yawn = (into) => ramp(0.2, 0.42, into) * (1 - ramp(0.66, 0.82, into));

const CALM = stance({ lean: 0.1, twist: 0.06, turn: 0.04, crouch: 0.03, rx: 0.09, ry: -0.17, rz: 0.41, re: -1.17, rb: -0.55, ra: 0.55, rr: 0.68, lx: 0.05, ly: 0.28, lz: 0.33, le: -0.35, x0: -0.08, z0: 0.05, x1: 0.08, z1: -0.06, hx: 0.02 });
const UP = stance({ lean: 0.26, twist: 0.2, turn: 0.12, crouch: 0.12, rx: 0.03, ry: -0.06, rz: 0.53, re: -1.65, rb: -0.42, ra: 0.43, rr: 0.99, lx: 0, ly: 0.24, lz: 0.7, le: -1.02, x0: -0.1, z0: 0.2, x1: 0.1, z1: -0.2, hx: -0.06, hy: -0.14, jaw: 0.1 }, CALM);

export const BRUTE_KIND = {
  calm: CALM, up: UP,
  plain: ['side', 'overhead'],
  run: { lean: 0.4, twist: 0.12, turn: 0, crouch: 0.07 },
  habits: [
    // He scratches his belly; grinds the heel of his fist into his eye; looks along the tree to see how straight it is; and yawns until the teeth show at the back.
    (C) => ({ lean: 0, hx: 0.22, hy: -0.1, lx: -0.23 + 0.05 * rub(C.into, 40), ly: 0.98 + 0.1 * rub(C.into, 80), lz: 0.36, le: -1.03 - 0.16 * rub(C.into, 40), lw: 0.3 }),
    (C) => ({ lean: 0.12, hx: 0.16, hz: 0.12 + 0.08 * rub(C.into, 34), lx: -1.23, ly: 0.77 + 0.05 * rub(C.into, 34), lz: 0.21, le: -1.51 + 0.05 * rub(C.into, 34) }),
    (C) => ({ lean: 0.18, twist: 0.24, rx: -0.38, ry: -0.47, rz: 0.13, re: -1.69, rb: -0.6, ra: 0.18, rr: -0.11 + 0.7 * rub(C.into, 11), hx: 0.02, hy: -0.32, hz: -0.14 }),
    (C) => { const k = yawn(C.into); return { lean: 0.1 - 0.22 * k, hx: 0.02 - 0.34 * k, jaw: 0.5 * k, rx: 0.09 - 0.37 * k, ry: -0.17 + 0.54 * k, rz: 0.41 + 0.26 * k, re: -1.17 - 0.59 * k, ra: 0.55 - 0.37 * k, lx: 0.05 - 1.1 * k, ly: 0.28 - 0.2 * k, lz: 0.33 + 1.2 * k, le: -0.35 - 1 * k }; },
  ],
  blows: {
    side: [
      stance({ lean: 0.12, twist: 1, turn: 0.45, crouch: 0.14, rx: 0.51, ry: 0.3, rz: 1.41, re: -1.99, rb: -1.04, ra: 1.5, rr: 0.85, lx: 0.55, ly: -0.47, lz: 0.66, le: -2.04, hy: -0.8 }, UP),
      stance({ lean: 0.55, twist: -0.97, turn: -0.4, crouch: 0.14, rx: -0.89, ry: -0.27, rz: 0.04, re: -0.99, rb: -0.09, ra: -0.18, rr: 2.18, lx: 0.09, ly: -0.59, lz: 0.31, le: -1.52, hy: 0.4, jaw: 0.4 }, UP), { swing: 0.2, late: 0.04, past: 0.2, hold: 0.24, back: 0.6 },
    ],
    overhead: [
      stance({ lean: -0.36, tip: 0.02, twist: 0.19, crouch: 0, two: 1, rx: -2.44, ry: -0.88, rz: -0.54, re: -0.64, rb: -3.4, ra: 1.45, rr: -0.7, jaw: 0.4, ly: -0.79 }, UP),
      stance({ lean: 0.72, tip: 0.23, twist: -0.12, crouch: 0.19, two: 1, rx: -1.88, ry: -0.26, rz: -0.28, re: -0.15, rb: 1.15, ra: -0, rr: -0.39, jaw: 0.5, ly: 0.04 }, UP), { swing: 0.17, late: 0.02, past: 0.03, hold: 0.36, back: 0.6 },
    ],
  },
  // Struck, he claps his fist over the eye: it is the only one he has.
  stagger: stance({ lean: -0.2, twist: -0.3, turn: -0.1, crouch: 0.08, rx: 0.9, ry: -0.12, rz: 1.03, re: -1.36, rb: -1.04, ra: 0.8, rr: 0.22, lx: -1.61, ly: 1.04, lz: -0.25, le: -1.03, z0: 0.18, z1: -0.28, hx: 0.16, jaw: 0.4 }, CALM),
  beat: { breaths: 1.5, every: 4, slouch: 0.08 },
  fall: { way: -1, flat: 0.55, knees: 0.5, down: 1.15, drop: { from: 0.05, to: [1.2, 0.3], turn: 0.7, over: PI / 2, long: 0.5 } },
  each(m, dt, C, s, wind, blow) {
    const [fb, lr] = hangings(m, dt, C);
    dangle(m, 'trophy', dt, fb, lr);
    const [rubs, aims, yawns] = [1, 2, 3].map((n) => habitOf(m, n));
    watch(m, dt, C, s, wind, { hk: max(C.hk, m.state === 'stagger' ? 1 : 0), lid: max(rubs, 0.6 * aims, 0.85 * yawns * yawn(C.into)), at: aims > 0.4 ? [0.34, 0.1] : null });
    landed(m, s, blow);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    fade(m, dt);
    close(m, dt, u);
    p.capL.quaternion.identity().slerp(p.armL.quaternion, 0.36);
    p.trophy.rotation.set(0.5 * over, 0, 0.3 * over);
    // The ground knows about it.
    if (u > 1.12 && !m.deadFlags?.thud && m.game?.fx) {
      (m.deadFlags ||= {}).thud = 1;
      p.body.localToWorld(_v.set(0, 0, 0));
      m.game.fx.dust?.(_v.x, m.y, _v.z, 14, 2.6, OGRE.dust);
    }
  },
};
/** How far over he has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === BRUTE_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const _v = new Vector3();
const LEAF = [0x568c28, 0x86b53c, 0x33611a];

/** What his blows do to the floor, and to the last twig on the tree: it sheds as he swings it. */
function landed(m, s, blow) {
  const { parts: p } = m.model;
  const g = m.game;
  if (!g?.fx?.emit || s == null) return;
  for (const { R } of monsterEvents(m, 'leaves', 26, s > -0.16 && s < 0.22)) {
    p.hand.localToWorld(_v.set((4 + R()) * CYC_U, (20 + R() * 4) * CYC_U, (3 + R()) * CYC_U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 2, 0.4 + R(), (R() - 0.5) * 2, LEAF[(R() * 3) | 0], 0.06 + R() * 0.04, 1.3, -2.2);
  }
  if (s < 0.03 || s > 0.3 || m.thumped === m.stateN || blow !== 'overhead') return;
  m.thumped = m.stateN;
  p.hand.localToWorld(_v.set(0, 18 * CYC_U, 0));
  g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.4, OGRE.dust);
  g.fx.burst?.(_v.x, m.y + 0.2, _v.z, [OGRE.rock, OGRE.rockHi, OGRE.dust], 16, 3.6, 0.11, 0.7);
}

const LOOK = {
  kind: BRUTE_KIND, at: BRUTE_AT, held: 'club', skirts: 'skirts', skirtTop: -1, edge: BRUTE_AT.club, weapon: { grip: -0.22, palm: 0.02, out: 0.8, span: [-0.34, -0.16] }, hem: { stiff: 70, damp: 7, wide: 0.2 },
  extra(p, hang) {
    p.capL = hang(p.body, BRUTE_AT.bear, 'bear');
    p.trophy = hang(p.hip, BRUTE_AT.trophy, 'trophy');
  },
};
export const buildCyclopsBrute = () => buildCyclops(cyclopsBruteForm(), LOOK);
