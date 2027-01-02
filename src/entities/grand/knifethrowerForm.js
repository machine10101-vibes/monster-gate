import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { boot, fist, foreArm, lit, shin, skull, thigh, trunk, upperArm, worked } from '../manForm.js';
import { BROWN, CREAM, GREASE, NIGHT, PLUM, RED, TEAL, gilt, iron, leather, pale, spangled, wool } from './showPaint.js';
import { cord, nub } from './squibPaint.js';

/**
 * A Blindfold Knife-Thrower, carved in pieces over the kit's man and drawn out long: nobody in the company is as tall, or as thin. Sleeves like lanterns with a
 * garter on each, a waistcoat sewn all over with spangles, a red sash with an apple hung in it, and tight dark trousers with a gilt line down the
 * side. There is a red silk scarf over the eyes, and the two ends of it go down to the waist behind. A fan of four knives in either hand, and
 * a fifth in the right one that is for you. (How they go about it: src/entities/grand/mobs/knifethrower.js.)
 */
const { abs, atan2, cos, floor, hypot, max, sin } = Math;
export const THROW_U = 0.036;
const U = THROW_U;
export const THROW_BONES = { hip: 28.4, waist: 1.2, neck: [0, 14.8, 0.2], shoulder: [5.5, 12.3, -0.1], arm: 9.4, grip: 10.6, wrist: 9, leg: [2.3, 0, 0], thigh: 13.2, shin: 12.4, sole: 2.8 };
const H = { hard: true };

/* ------------------------------ the trunk ------------------------------ */

const BODY = trunk('shirt', 0.74, 0.76).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.97, z) }));
const shirt = (x, y, z) => BODY.reduce((d, o) => Math.min(d, o.d(x, y, z)), 9);
const open = (y) => 0.3 + 2.3 * clamp01((y - 5.6) / 6.4);
/** A strap of spare ones, from the left shoulder to the right hip. */
const strap = (x, y) => x * 0.72 + (y - 5.6) * 0.66;
const SPARE = [[-2.9, 9.4], [-1.1, 7.4], [0.7, 5.4], [2.4, 3.4]];
const chest = () => ({
  K: 2.4, box: [-6.6, 6.6, -3, 16.6, -4.8, 6], blend: 0.7, core: CREAM[0],
  shapes: [
    ...BODY, path('skin', [[0, 12.4, -0.3], [0, 16, 0.2]], 1.75, 1.6), ...both((s) => ell('shirt', [s * 4.7, 12, -0.1], [1.7, 1.5, 1.8])),
    { tag: 'vest', hard: true, d: (x, y, z) => max(abs(shirt(x, y, z) - 0.3) - 0.42, y - 12.6 + 0.16 * abs(x), abs(x) - 5.3, z > 0 ? max(open(y) - abs(x), -2.2 - y - 0.5 * abs(x)) : -2 - y) },
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(shirt(x, y, z) - 0.9) - 0.34, abs(strap(x, y)) - 0.8, y - 13) },
    ...SPARE.flatMap(([x, y]) => [path('haft', [[x + 0.5, y + 1.5, 4.5], [x - 0.1, y - 0.5, 4.7]], 0.42, 0.36, H), path('blade', [[x - 0.1, y - 0.5, 4.7], [x - 0.8, y - 2.7, 4.5]], 0.5, 0.2, { hard: true, flat: 0.5 })]),
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x, z + 0.1) - 2.35 - 0.16 * (y - 13)) - 0.36, abs(y - 13.6) - 1, z > 0 ? 0.7 - abs(x) : -9) },
    ...both((s) => ell('bow', [s * 1.2, 12.6, 2.9], [1.15, 0.7, 0.45], { hard: true, rot: [0, 0, s * 0.35] })), nub('bow', [0, 12.5, 3.1], 0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return pale(q);
    if (tag === 'strap') return leather(q, 0.08);
    if (tag === 'haft') return wool(RED, q, 0.1);
    if (tag === 'blade') return iron(q, 0.3);
    if (tag === 'bow') return wool(NIGHT, q, 0.14);
    if (tag === 'vest') {
      if (z > 0 && abs(x) < open(y) + 0.5) return gilt(q, 0.06);
      if (y > 11.9 - 0.16 * abs(x) || abs(x) > 4.75) return gilt(q, -0.04);
      return z < -1.2 ? wool(PLUM, q, 0.06) : spangled(TEAL, q, atan2(x, z) * 4.4 + 30, y + 20, 1.05, 0.1);
    }
    return tag === 'collar' ? wool(GREASE, q, 0.06) : wool(GREASE, q, 0 + 0.08 * sin(y * 2.4) * (abs(x) < 0.3 ? 2 : 0.6));
  },
});

const WAIST = loft('sash', 'y', [[-3.4, 0, 0, 3.9, 3, 3.1], [-0.6, 0, 0.1, 3.85, 2.9, 2.9], [2.6, 0, 0.1, 3.75, 2.8, 2.7]]);
const hips = () => ({
  K: 2.3, box: [-5.4, 7.2, -13, 3.6, -4.8, 5], blend: 0.6, core: NIGHT[0],
  shapes: [
    loft('hose', 'y', [[-5, 0, 0, 3.7, 2.5, 3], [-1.4, 0, 0, 3.95, 2.9, 3.3], [1.6, 0, 0.1, 3.7, 2.8, 2.8]]),
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(WAIST.d(x, y, z) - 0.42 - 0.12 * sin(y * 4.2 + x * 0.3)) - 0.5, abs(y - 0.1 - 0.08 * x) - 2.1) },
    // Its two ends, at the right hip; and the apple.
    path('sash', [[4, 0.4, 1.6], [4.9, -2.4, 1.9], [5.3, -6.6, 1.5], [5.6, -11.2, 1.7]], 0.9, 1.25, { hard: true, flat: 0.45 }), path('sash', [[3.9, 0.4, 0.6], [4.8, -3, 0.2], [5, -8, -0.4]], 0.85, 1.1, { hard: true, flat: 0.45 }), ell('sash', [4.2, 0.2, 1.3], [0.9, 1.1, 1.1], H),
    path('string', [[-3.6, -0.6, 1.7], [-4.3, -2.6, 2]], 0.2, 0.2, H), ell('apple', [-4.3, -4, 2], [1.35, 1.25, 1.35], H), path('stalk', [[-4.3, -3, 2], [-4.2, -2.3, 2.1]], 0.2, 0.16, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'sash') return y < -10.2 || (x > 4 && y < -7.2 && q.z < 0.4) ? gilt(q, 0) : wool(RED, q, 0.14 * sin(y * 4.2 + x * 0.3) + 0.08);
    if (tag === 'apple') return hypot(x + 5, q.z - 2.6) < 0.5 ? CREAM[2] : toneAt(RED, lit(q, 0.14));
    if (tag === 'stalk' || tag === 'string') return BROWN[2];
    return wool(NIGHT, q, -0.04);
  },
});

/* ------------------------------ the head ------------------------------ */

/** The scarf, from over the brow to the bridge of the nose, and where the knot of it is. */
export const KNOT = [0.3, 5.3, -4.5];
const band = (x, y, z) => abs(y - 4.75 - 0.1 * max(0, -z) + 0.03 * x);
const SKULL = skull({ nose: 0.9, brow: 0.6, wide: 0.84 });
const face = (x, y, z) => SKULL.reduce((d, o) => (o.tag === 'skin' ? Math.min(d, o.d(x, y, z)) : d), 9);
const head = () => ({
  K: 2.9, box: [-5, 5, -2.4, 12.6, -6.8, 6], blend: 0.7, core: 0x62423a,
  shapes: [
    ...SKULL, ell('skin', [0, 1.1, 2], [1.3, 1.1, 1.2]), path('lip', [[-1.15, 1.95, 3.15], [0, 1.85, 3.6], [1.15, 1.95, 3.15]], 0.3, 0.3, H),
    { tag: 'scarf', hard: true, d: (x, y, z) => max(abs(face(x, y, z) - 0.34 - 0.1 * sin(y * 5 + x)) - 0.42, band(x, y, z) - 1.28) },
    worked(ell('scarf', [KNOT[0], KNOT[1], KNOT[2]], [1.3, 1, 0.9], H), (x, y) => 0.12 * sin(x * 4 + y * 3)),
    // Black hair, brushed straight up off the forehead and back, with a white lock in it; and tied at the neck.
    worked(loft('hair', 'z', [[-5.2, 0, 5.6, 2.2, 3.3, 2.6], [-3.4, 0, 6, 3.1, 4, 3.4], [-0.6, 0, 6.6, 3.15, 4.1, 2], [2, 0, 7.6, 2.9, 3.6, 1.1], [3.5, 0, 8.8, 2.1, 2, 1]]), (x, y, z) => 0.16 * sin(x * 3.2 + z * 0.5)),
    ...both((s) => path('hair', [[s * 2.75, 6, 1.2], [s * 2.95, 3.6, 0.9], [s * 2.7, 2.6, 1.2]], 0.5, 0.2, H)), path('hair', [[0, 3.6, -4.2], [0, 1.2, -4.8], [0.4, -1.6, -4.5]], 1.1, 0.4, H),
    ...both((s) => hoop('ring', [s * 2.95, 2.5, -0.2], 0.5, 0.18, 'x', H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'scarf') return wool(RED, q, 0.16 + 0.16 * sin(y * 5 + x));
    if (tag === 'hair') return abs(x - 0.9 - 0.06 * z) < 0.42 && y > 6.5 ? CREAM[3] : wool(NIGHT, q, 0.22 * sin(x * 3.2 + z * 0.5) - 0.08);
    if (tag === 'lip') return RED[3];
    if (tag === 'ring') return gilt(q, 0.16);
    // A black spot, for the look of it.
    if (tag === 'skin' && hypot(x + 1.5, y - 1.4) < 0.26 && z > 2) return NIGHT[0];
    return pale(q, tag === 'ear' ? -0.06 : 0.02);
  },
});
/** An end of the scarf, hanging from the knot; `long` of it. */
export const TAILS = [13.4, 10.6];
const tail = (long, k) => () => carveForm({
  K: 2.2, box: [-2.8, 2.8, -long - 1, 1, -2.2, 2.2], blend: 0.2, core: RED[1],
  shapes: [{ tag: 'scarf', hard: true, d: (x, y, z) => { const t = -y / long; const w = 0.7 + 0.95 * clamp01(t * 1.6); return max((abs(z + 0.5 * sin(t * 7 + k) * clamp01(t * 3) + 0.2 * sin(x * 3)) - 0.34) * 0.8, abs(x - 0.3 * sin(t * 5 + k)) - w, y - 0.4, -long - y + 0.6 * x * (k ? 1 : -1)); } }],
  paint: (q) => (q.d > 0 ? 0 : -q.y > long - 1.5 ? (abs(q.y + long - 1.3) < 0.24 ? RED[1] : gilt(q, 0.04)) : wool(RED, q, 0.12 + 0.1 * sin(q.x * 3))),
});

/* ------------------------------ arms and legs ------------------------------ */

const puff = (y0, y1, r) => (x, y, z) => { const t = clamp01((y - y1) / (y0 - y1)); return r * sin(Math.PI * t) ** 0.8 * (1 + 0.12 * sin(atan2(x, z) * 8)); };
const arm = (s) => () => ({
  K: 2.2, box: [-4.2, 4.2, -11, 3, -4.2, 4.2], blend: 0.6, core: CREAM[0],
  shapes: [...upperArm('shirt', s, 0.66).map((o) => worked({ ...o, d: (x, y, z) => o.d(x, y * 0.86, z) }, puff(1.5, -8.6, 1.15))), hoop('garter', [0, -5.6, 0], 2.55, 0.44, 'y', { h: 1.5, hard: true }), nub('rose', [s * 2.7, -5.6, 0.6], 0.8)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'garter' ? wool(RED, q, 0.1) : q.tag === 'rose' ? gilt(q, 0.1) : wool(GREASE, q, 0.04 + 0.16 * sin(atan2(q.x, q.z) * 8))),
});
const fore = () => ({
  K: 2.3, box: [-4, 4, -11, 2.4, -4, 4], blend: 0.5, core: CREAM[0],
  shapes: [...foreArm('skin', 0.72).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.86, z) })), worked(loft('shirt', 'y', [[-7.4, 0, 0, 1.4, 1.5, 1.5], [-3, 0, 0, 1.8, 1.9, 1.8], [1.4, 0, 0, 1.6, 1.7, 1.7]]), puff(1.4, -7.4, 1.5)), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.5) - 0.42, abs(y + 8.2) - 1) }, ...both((s) => nub('stud', [s * 0.3, -8.2, 1.8], 0.3))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? pale(q) : q.tag === 'cuff' ? (abs(q.y + 8.2) > 0.66 ? gilt(q, 0.04) : spangled(TEAL, q, atan2(q.x, q.z) * 1.9 + 10, q.y + 20, 0.9, 0.1)) : q.tag === 'stud' ? gilt(q, 0.1) : wool(GREASE, q, 0.04 + 0.16 * sin(atan2(q.x, q.z) * 8))),
});
const hand = (s) => () => ({ K: 2.6, box: [-2.8, 2.8, -2.4, 2.8, -2.8, 3], blend: 0.4, core: 0x62423a, shapes: fist(s, 0.98), paint: (q) => (q.d > 0 ? 0 : pale(q, q.tag === 'finger' ? 0.06 : 0)) });
/** The gilt line, down the outside. */
const hose = (s) => (q) => (q.d > 0 ? 0 : q.x * s > 0.4 && abs(q.z - 0.1) < 0.5 ? gilt(q, 0) : wool(NIGHT, q, -0.04));
const thighT = (s) => () => ({ K: 2, box: [-3.6, 3.6, -14.6, 2.2, -3.8, 3.8], blend: 0.8, core: NIGHT[0], shapes: thigh('hose', s, 0.84).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.834, z) })), paint: hose(s) });
const shinT = (s) => () => ({ K: 2.1, box: [-3, 3, -12.8, 2.2, -3.2, 3.2], blend: 0.6, core: NIGHT[0], shapes: shin('hose', 0.86).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.83, z) })), paint: hose(s) });
const foot = (s) => () => ({
  K: 2.2, box: [-3, 3, -3, 2.6, -3, 7.2], blend: 0.6, core: NIGHT[0], shapes: [...boot(s, { toe: 5.8, wide: 0.82 }), ...both((k) => path('spat', [[k * 1.4, 1.4, 0.4], [k * 1.3, -0.6, 1.8]], 0.5, 0.4, H)), slab('buckle', [0, -0.2, 2.1], [0.8, 0.6, 0.35], 0.3, { rot: [-0.7, 0, 0] })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? RED[1] : q.tag === 'buckle' ? gilt(q, 0.14) : q.tag === 'spat' ? wool(CREAM, q, -0.06) : leatherNight(q)),
});
const leatherNight = (q) => toneAt(NIGHT, lit(q, 0, { base: 0.36, top: 0.4 }));

/* ------------------------------ the knives ------------------------------ */

/** One of them: the end of its handle, its guard and its point; and how the four in a fan lie, by how far round and how far forward. */
export const KNIFE = { butt: -2, guard: 3, point: 12.6 };
export const FAN = [[-0.74, -0.45], [-0.38, 0.35], [0.38, -0.35], [0.74, 0.45]];
/** Everything of a knife, turned `a` about the fist and set `z` before it. */
function knifeAt(a, z0) {
  const [c, s] = [cos(a), sin(a)];
  const turned = (o) => ({ ...o, hard: true, d: (x, y, z) => o.d(x * c - y * s, x * s + y * c, z - z0) });
  const half = (y) => 0.98 * Math.sqrt(clamp01((KNIFE.point - y) / 6.5)) * (0.6 + 0.4 * clamp01((y - KNIFE.guard) / 4.4));
  return [
    turned({ tag: 'blade', d: (x, y, z) => max((abs(x) - half(y)) * 0.8, abs(z) + 0.24 * abs(x) - 0.42, KNIFE.guard - y, y - KNIFE.point) }),
    turned({ tag: 'guard', d: (x, y, z) => max(abs(x) - 1.3, abs(y - KNIFE.guard) - 0.38, abs(z) - 0.5) }),
    turned({ tag: 'haft', d: (x, y, z) => max(hypot(x, z) - 0.52 - 0.07 * sin(y * 5), y - KNIFE.guard, KNIFE.butt - y) }), turned({ tag: 'guard', d: (x, y, z) => hypot(x, y - KNIFE.butt, z) - 0.72 }),
  ];
}
function steel(q) {
  const { tag } = q;
  if (tag === 'haft') return cord(q, hypot(q.x, q.y) * 1.3, 0, RED);
  if (tag === 'guard') return gilt(q, 0.06);
  const r = hypot(q.x, q.y);
  return r > 11.2 ? 0xa4a4b0 : iron(q, -0.04 + 0.22 * vnoise(q.x * 2, r * 0.5, 3, 921));
}
const fan = (side) => () => carveForm({ K: 2.7, box: [-10.2, 10.2, -3, 13, -1.8, 1.8], blend: 0.05, core: 0x313138, shapes: FAN.flatMap(([a, z]) => knifeAt(a * side, z)), paint: (q) => (q.d > 0 ? 0 : steel(q)) });
const knife = () => ({ K: 2.7, box: [-1.9, 1.9, -3.2, 13, -1.4, 1.4], blend: 0.05, core: 0x313138, shapes: knifeAt(0, 0), paint: (q) => (q.d > 0 ? 0 : steel(q)) });

let form = null;
export function knifethrowerForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())], ['tailA', tail(TAILS[0], 0)], ['tailB', tail(TAILS[1], 2)],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thighT(s)())], [`shin${k}`, () => carveForm(shinT(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['fanR', fan(1)], ['fanL', fan(-1)], ['knife', () => carveForm(knife())],
  ]));
}
