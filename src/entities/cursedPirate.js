import { clamp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { CURSED, cursedPirateForm } from './cursedPirateForm.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice } from './monsterDice.js';

/**
 * How the Cursed Pirate goes about it (his body is src/entities/cursedPirateForm.js, the way any man moves
 * src/entities/man.js): bones that the curse drags along by the shoulders, a stump that he swings stiff and stamps down, a
 * skull that rattles and a jaw that will not stay shut. Struck down, he comes apart.
 */
const { sin, cos, abs, max, min, floor } = Math;

const CALM = stance({ lean: 0.1, twist: 0.1, turn: 0.06, crouch: 0.02, roll: 0.05, rx: 0.02, rz: 0.24, re: -0.95, rb: -0.42, ra: 0.1, lx: 0.02, lz: 0.2, le: -0.5, x0: -0.04, z0: 0.06, x1: 0.06, z1: -0.06, hx: 0.1, hz: -0.1 });
const UP = stance({ lean: 0.24, twist: 0.34, turn: 0.2, crouch: 0.07, roll: 0, rx: -0.55, rz: 0.42, re: -1.0, rb: -0.68, ra: 0.12, lx: -1.05, ly: 0, lz: 0.28, le: -0.6, lw: -0.5, x0: -0.04, z0: 0.18, x1: 0.06, z1: -0.18, hx: 0.02, hz: 0.06 }, CALM);
/** The first cut's end is where the second one starts, and the second one's where the third does. */
const ACROSS = stance({ lean: 0.34, twist: -0.98, turn: -0.42, crouch: 0.15, rx: -1.25, rz: -0.4, re: -0.24, rb: 0.16, ra: -0.8, rr: 1.4, lx: 0.55, ly: 0, lz: 0.8, le: -0.4, z0: 0.08, z1: 0.2, jaw: 0.45, hx: 0.05 }, UP);
const BACK = stance({ lean: 0.24, twist: 0.92, turn: 0.4, crouch: 0.14, rx: -1.3, rz: 0.75, re: -0.22, rb: 0.02, ra: 0.7, rr: -1.4, lx: -0.7, ly: 0, lz: 0.5, le: -0.6, z0: 0.28, z1: -0.14, jaw: 0.45, hx: 0.05 }, UP);

export const CURSED_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.34, twist: 0.05, turn: 0, rx: 0.2, rz: 0.4, re: -1.1, rb: -0.35, lx: -1.0, lz: 0.22, le: -0.5, lw: -0.6, crouch: 0.05 },
  habits: [
    // He pushes his jaw back where it belongs, tries his timber on the ground, and hears something out at sea.
    (C) => ({ lx: -1.75, ly: 0.35, lz: -0.02, le: -2.05, lw: -0.3, hx: 0.2, hz: 0.16 * sin(C.into * 24), jaw: max(0, 0.42 - C.into * 0.7), twist: -0.05 }),
    (C) => ({ u0: 0.1 * max(0, sin(C.into * 26)) ** 0.7, z0: 0.2, side: 0.05, hx: 0.42, hy: -0.18, lean: 0.16, lx: -0.35, le: -0.5 }),
    (C) => ({ hy: 0.95 * smooth(C.into * 1.6), hz: -0.28, hx: -0.05, lean: 0.04, twist: -0.15, lx: -1.2, ly: 0.1, lz: 0.5, le: -1.7, lw: -0.4 }),
  ],
  blows: {
    combo: [stance({ lean: 0.02, twist: 1.12, turn: 0.45, crouch: 0.1, rx: -1.5, rz: 0.95, re: -1.0, rb: -0.75, ra: 0.75, rr: 1.3, lx: -1.35, ly: 0, lz: 0.05, le: -0.35, lw: -0.6, z0: 0.24, z1: -0.2, jaw: 0.25 }, UP), ACROSS, { swing: 0.19, late: 0.07, past: 0.16, hold: 0.24, back: 0.5 }],
    back: [stance({ twist: -1.15, rx: -1.3, rz: -0.55, re: -0.9, rb: -0.1 }, ACROSS), BACK, { swing: 0.17, late: 0.06, past: 0.16, hold: 0.24, back: 0.5 }],
    chop: [
      stance({ lean: -0.18, tip: -0.06, twist: 0.55, turn: 0.22, crouch: 0.06, rx: -2.7, rz: 0.25, re: -1.05, rb: -2.75, lx: -1.15, ly: 0, lz: 0.3, le: -0.5, z0: 0.22, z1: -0.16, jaw: 0.4 }, UP),
      stance({ lean: 0.52, tip: 0.14, twist: -0.4, turn: -0.2, crouch: 0.15, rx: -1.25, rz: -0.16, re: -0.2, rb: 0.5, ra: -0.12, lx: 0.6, ly: 0, lz: 0.6, le: -0.6, z0: 0.42, z1: -0.28, jaw: 0.45, hx: 0.04 }, UP), { past: 0.1, hold: 0.26, back: 0.5 },
    ],
    // Both hands to it, up on the good leg, and down into the ground before him.
    smash: [
      stance({ lean: -0.34, tip: -0.12, twist: 0.08, turn: 0.02, crouch: -0.01, rx: -2.75, rz: -0.08, re: -0.7, rb: -2.85, ra: 0, lx: -2.7, ly: 0, lz: -0.1, le: -0.7, two: 1, z0: 0.3, u0: 0.16, x1: 0.02, z1: -0.1, jaw: 0.45, hx: -0.2, hz: 0 }, UP),
      stance({ lean: 0.72, tip: 0.24, twist: 0.02, turn: 0, crouch: 0.26, fwd: 0.06, rx: -1.12, rz: -0.12, re: -0.22, rb: 0.82, ra: 0, lx: -1.0, ly: 0, lz: 0, le: -0.4, two: 1, z0: 0.46, z1: -0.34, jaw: 0.5, hx: 0.06, hz: 0 }, UP), { swing: 0.2, late: 0.05, past: 0.1, hold: 0.36, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.36, twist: 0.35, turn: 0.1, crouch: 0.09, rx: -0.5, rz: 0.85, re: -0.6, rb: -0.35, ra: 0.5, lx: -0.6, ly: 0, lz: 1.0, le: -0.4, z0: 0.18, z1: -0.34, hx: -0.4, hz: 0.3, jaw: 0.5 }, CALM),
  beat: { breaths: 0, every: 3.9 },
  each(m, dt, C, s, wind) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    const F = m.fighting;
    swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2, stiff: 46, damp: 5 });
    swing(m, 'knot', p.knot, dt, { x: 0.25 + fb * 1.2 - p.head.rotation.x, z: lr * 1.4, stiff: 40, damp: 4.5 });
    // Nothing on him sits tight: the hat slips, the jaw knocks, the skull nods on its neck with each step.
    swing(m, 'hat', p.hat, dt, { x: clamp((F?.sag.v || 0) * -0.02, -0.14, 0.14), z: sin(C.a) * 0.05 * C.pace, stiff: 90, damp: 6, rest: [-0.13, -0.1, -0.09] });
    // The stump: he drops onto it, stiff, and heaves himself over.
    const on = max(0, -sin(C.a)) * C.pace * (1 - 0.55 * C.run);
    p.body.rotation.z += 0.1 * on;
    p.body.rotation.x += 0.05 * on;
    p.head.rotation.z -= 0.13 * on;
    p.head.rotation.x += 0.05 * sin(C.a * 2) * C.pace;
    // Now and then a shiver goes through all of it, and it chatters.
    const fit = smooth(clamp((sin(t * 0.83) - 0.72) * 5, 0, 1));
    const shake = fit * (0.35 + 0.65 * (s == null ? 1 : 0));
    p.head.rotation.y += sin(t * 47) * 0.028 * shake;
    p.head.rotation.z += sin(t * 53) * 0.03 * shake;
    p.elbowL.rotation.x += sin(t * 44) * 0.035 * shake;
    p.handL.rotation.z = sin(t * 39 + 1) * 0.07 * shake;
    p.jaw.rotation.x = max(p.jaw.rotation.x, 0.035 + (abs(sin(t * 21)) * 0.15 + 0.02) * shake);
    // The curse behind his ribs burns low, and flares as he winds up.
    const up = s == null ? 0 : s < 0 ? ramp(-(wind || 0.55), -0.05, s) : 1 - ramp(0, 0.5, s);
    const hot = (m.curse = (m.curse ?? 0) + ((C.still ? 0 : 0.12) + 0.75 * up - (m.curse ?? 0)) * soon(dt, 14));
    const lick = sin(t * 9.1) * 0.5 + sin(t * 14.7 + 1) * 0.3 + sin(t * 23.3) * 0.2;
    p.heart.scale.set(0.86 + 0.34 * hot + 0.05 * lick, 0.86 + 0.55 * hot + 0.13 * lick, 0.86 + 0.34 * hot - 0.05 * lick);
    p.heart.rotation.set(-p.body.rotation.x - p.hip.rotation.x - fb * 0.3, t * 1.4, -lr * 0.6);
    p.eyes.scale.set(1, 1 + 0.12 * lick + 0.35 * hot, 1);
  },
  /** The curse goes out of him from the ground up: his knees go, and he falls in on himself, the skull last. */
  apart(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const R = m.boneFall ? null : monsterDice(m, 'apart');
    const D = (m.comes ||= (() => {
      const r = () => R() - 0.5;
      const rigid = (o, at, v, spin, lie, more) => ({ o, at, v, spin, lie, ...more });
      return { y: p.hip.position.y, x: p.body.rotation.x, long: -p.kneeL.position.y - p.footL.position.y, legs: [[p.legL, p.kneeL, p.footL], [p.legR, p.kneeR, p.footR]].map((o) => ({ o, x: o.map((j) => j.rotation.x) })), list: [
        rigid(p.hand, 0.16, [0.7 + r() * 0.4, 1.4, 0.5], [2, 1, -3], 'flat', { bounce: 0.36 }),
        rigid(p.handL, 0.3, [-0.7, 0.8, 0.5 + r() * 0.5], [4 * r(), 5, 6], 'flat'),
        rigid(p.elbowL, 0.3, [-0.6 + r() * 0.3, 0.4, 0.5], [3, 2 * r(), 3], 'long'),
        rigid(p.armL, 0.36, [-0.8, 0.5, -0.2 + r() * 0.4], [2, r(), 4], 'long'),
        rigid(p.elbowR, 0.4, [0.6 + r() * 0.3, 0.4, 0.5], [3, 2 * r(), -3], 'long'),
        rigid(p.armR, 0.44, [0.8, 0.5, r() * 0.4], [2, r(), -4], 'long'),
        rigid(p.hat, 0.5, [side * 0.5 + r() * 0.3, 1.5, -0.8], [-3.5, 1, side * -1], 'top', { bounce: 0.15 }),
        rigid(p.jaw, 0.62, [side * 0.3, 1.2, 1], [6, 2, 1], 'top', { bounce: 0.4 }),
        rigid(p.head, 0.6, [side * 0.75 + r() * 0.3, 1.7, 0.85], [5, 0.6, side * -2.4], 'roll', { bounce: 0.42, r: 0.15 }),
        rigid(p.footL, 0.34, [-0.4, 0.2, 0.2], [1, 0, 2], 'top'), rigid(p.kneeL, 0.34, [-0.6, 0.3, 0.7], [1.6, 0, 1.4], 'long', { bounce: 0.42 }),
        rigid(p.legL, 0.42, [-0.5, 0.2, 0.3], [-2, 1, 1], 'long'),
        rigid(p.footR, 0.48, [0.3, 0.1, 0.5], [0.6, 0.4, 0], 'top'), rigid(p.kneeR, 0.48, [0.45, 0.2, 0.2], [1.5, 0, -1], 'long'),
        rigid(p.legR, 0.52, [0.5, 0.2, 0], [-2, -1, -1], 'long'),
        rigid(p.body, 0.52, [r() * 0.3, 0.2, 0.25], [2.4, 0, side * -0.5], 'flat', { bounce: 0.12 }),
        rigid(p.hip, 0.54, [0, 0, -0.1], [-1.2, 0.4, 0], 'flat', { bounce: 0.12 }),
      ] };
    })());
    // Up to then he sinks, arms dropping, and looks at what is happening to him.
    const k = ramp(0, 0.55, u);
    if (u < 0.56) {
      const f = soon(dt, 12);
      const sink = 0.34 * k * k;
      if (!m.boneFall?.all.at(-1).free) p.hip.position.y = D.y - sink;
      // What still holds of his legs folds under him, so that he sinks onto his feet and not into the ground.
      D.legs.forEach(({ o: [leg, knee, foot], x }) => {
        const bend = Math.acos(max(-1, cos(x[1] / 2) - sink / D.long));
        const more = bend - abs(x[1] / 2);
        if (leg.parent === p.hip) leg.rotation.x = x[0] - more;
        if (knee.parent === leg) knee.rotation.x = x[1] + 2 * more;
        if (foot.parent === knee) foot.rotation.x = x[2] - more;
      });
      if (!m.boneFall?.all.at(-2).free) p.body.rotation.x += (D.x + 0.1 + 0.35 * k - p.body.rotation.x) * f;
      if (u < 0.6) { p.head.rotation.x += (0.5 - p.head.rotation.x) * f; p.jaw.rotation.x += (0.5 - p.jaw.rotation.x) * f; }
      p.head.rotation.z = sin(u * 60) * 0.06;
      if (u < 0.3) p.armL.rotation.x += (-0.9 - p.armL.rotation.x) * f;
    }
    // The fire in him leaps and is gone.
    const out = u < 0.3 ? 1 + 1.2 * smooth(u / 0.3) : max(0.001, 2.2 * (1 - ramp(0.3, 0.65, u)));
    p.heart.scale.set(min(1.5, out), out, min(1.5, out));
    p.eyes.scale.setScalar(max(0.001, 1 - ramp(1.2, 1.7, u)) * (0.9 + 0.1 * sin(floor(u * 30) * 7.7)));
    return fallApart(m, u, D.list, onHit);
  },
};

export function buildCursedPirate() {
  return buildMan(cursedPirateForm(), {
    kind: CURSED_KIND, held: 'cutlass', skirts: 'skirts', skirtTop: -1.5, jaw: CURSED.jaw,
    weapon: { grip: -0.07, span: [-0.12, -0.05] },
    extra(p, hang) {
      p.hat = hang(p.head, CURSED.hat, 'hat');
      p.eyes = hang(p.head, [0, 0, 0], 'eyes');
      p.knot = hang(p.head, CURSED.knot, 'knot');
      p.sash = hang(p.hip, CURSED.sash, 'sash');
      p.heart = hang(p.body, CURSED.heart, 'heart');
    },
  });
}
