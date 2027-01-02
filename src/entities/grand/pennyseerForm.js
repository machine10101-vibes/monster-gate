import { both, carveForm, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, sheet, skinC, skull, trunk, upperArm } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BULB, CANVAS, CREAM, ENAMEL, GILT, NIGHT, PLUM, ROSE, SCARLET, SILK, TEAK, TEAL, WAX, brass, bulb, bulbC, coin, gilt, lives, moonC, moonShape, striped, tassel, velvet, wool } from './gildPaint.js';

/**
 * Madame Ninepence, the Penny Seer, carved in pieces, from where they stand on the floor: a fortune-teller's cabinet out of a penny arcade, as tall as two hunters,
 * with glass in three sides of it and the night painted on the fourth; a curtain round the foot, a striped awning with a row of bulbs, a sign that turns over and a
 * gilt moon on the top. It stands on four brass claws, each with a ball of glass in it. There is half a lady inside, of wax and wood, as far down as the table: a
 * turban with an eye on it, a shawl sewn with cards, wide sleeves, and two hands that go over the ball. (How she goes about it: src/entities/grand/pennyseer.js.)
 *
 * With her are the three long cards she lays on the floor (`past`, `present`, `future`), the small ones (`card`), the fan of them in her hand, and a `penny`.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;
const TAU = PI * 2;
export const SEER_U = 0.0305;
const U = SEER_U;
const H = { hard: true };
export const SEER = {
  box: [0, 22, 0], splay: 0.72, hip: [9.4, 21, 6.6], knee: [0, -0.4, 6.4], ankle: [0, -15.2, -1.2], sole: 5.4,
  sign: [0, 80, 11], glass: { x: 12.3, z: 9.9, lo: 36, hi: 66 },
  bust: [0, 36, -3.4], head: [0, 50.6, -3], shoulder: [5.9, 48, -3.6], arm: 8.4, fore: 7.8, ball: [0, 43.8, 4.6], slot: [-6.4, 29.4, 11.4],
  /** The crack in the lid of it that the pennies come out of. */
  lid: [0, 77, 0],
};
const V = SEER;

/* ------------------------------ what is written on it ------------------------------ */

const FONT = { D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..', N: '##.#.##.##.##.#', O: '####.##.##.####', P: '####.#####..#..', R: '##.#.###.#.##.#', S: '####..###..####', T: '###.#..#..#..#.', U: '#.##.##.##.####', Y: '#.##.#.#..#..#.' };
/** Is there ink at (u, v) of `text`, which is set about the middle: `w` across a dot of it and `h` down one. */
function inked(text, u, v, w, h) {
  const c = floor(u / w + (text.length * 4 - 1) / 2);
  const r = floor(2.5 - v / h);
  const letter = FONT[text[floor(c / 4)]];
  return !!letter && r >= 0 && r < 5 && c >= 0 && c % 4 < 3 && letter[r * 3 + (c % 4)] === '#';
}

/* ------------------------------ the cabinet ------------------------------ */

const pleat = (x, z) => 0.34 * sin((abs(x) > abs(z) * 1.24 ? z : x) * 2.1);
const WIDE = [12.6, 10.2];
const MOON = (u) => { const i = floor(u / 3.4); return [u - (i + 0.5) * 3.4, i]; };
const box = () => ({
  K: 1.7, box: [-14.6, 14.6, 20.4, 69.6, -12.4, 13], pivot: V.box, blend: 0.1, core: TEAK[1],
  shapes: [
    { tag: 'curtain', hard: true, d: (x, y, z) => max(abs(x) - 11.7 - pleat(x, z), abs(z) - 9.3 - pleat(x, z), 23 - y, y - 33) },
    slab('wood', [0, 22.6, 0], [12.6, 1, 10.2], 0.5, H), slab('gilt', [0, 23.9, 0], [12.9, 0.4, 10.5], 0.3, H), slab('moons', [0, 33.2, 0], [12.5, 1.5, 10.1], 0.2, H), slab('gilt', [0, 35.2, 0], [13.4, 0.6, 11], 0.3, H), slab('wood', [0, 34.9, 0], [12.9, 0.5, 10.5], 0.3, H),
    // A tassel at every other pleat, and a cord from one to the next.
    ...[-9, -3, 3, 9].flatMap((x) => tassel('cord', [x, 31.4, 10.3], 3.2, 0.72)), ...[-6, 0, 6].map((x) => path('cord', [[x - 3, 31.4, 10.2], [x, 29.9, 10.5], [x + 3, 31.4, 10.2]], 0.34, 0.34, H)),
    ...both((s) => [-5.4, 0, 5.4].flatMap((z) => tassel('cord', [s * 12.7, 31.4, z], 3.2, 0.72))).flat(), ...both((s) => [-2.7, 2.7].map((z) => path('cord', [[s * 12.6, 31.4, z - 2.7], [s * 12.9, 29.9, z], [s * 12.6, 31.4, z + 2.7]], 0.34, 0.34, H))).flat(),
    // Where the card comes out, and where the penny goes in.
    slab('brass', [V.slot[0], V.slot[1] - 1, 10.3], [3.2, 2.4, 0.7], 0.3, H), slab('brass', [6.4, 27.6, 10.3], [1.9, 2.9, 0.8], 0.4, H), hoop('brass', [6.4, 28.4, 11], 1.3, 0.3, 'z', H),
    // Four posts, turned like the pole of a roundabout; and the wall behind her.
    ...both((s) => both((e) => ({ tag: 'post', hard: true, d: (x, y, z) => max((hypot(x - s * 12, z - e * 9.6) - 0.95 - 0.28 * sin(atan2(x - s * 12, z - e * 9.6) * 2 + y * 0.9)) * 0.8, 35 - y, y - 66.5) }))), ...both((s) => both((e) => ell('gilt', [s * 12, 50, e * 9.6], [1.5, 0.9, 1.5], H))),
    slab('sky', [0, 51, -9.8], [11.4, 16, 0.6], 0.1, H), slab('floor', [0, 35.8, 0], [12, 0.6, 9.8], 0.1, H),
    slab('wood', [0, 67.2, 0], [13.4, 1.3, 11], 0.3, H), slab('gilt', [0, 66, 0], [13.9, 0.5, 11.5], 0.3, H), slab('gilt', [0, 68.6, 0], [14, 0.5, 11.6], 0.3, H),
    path('gilt', [[-11.4, 65.6, 10.2], [-9.6, 63.2, 10.3], [-5.8, 63.4, 10.3], [-3.8, 65.4, 10.3], [0, 63.6, 10.4], [3.8, 65.4, 10.3], [5.8, 63.4, 10.3], [9.6, 63.2, 10.3], [11.4, 65.6, 10.2]], 0.5, 0.5, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gilt' || tag === 'cord') return gilt(q, 0.02);
    if (tag === 'post') return gilt(q, 0.26 * sin(atan2(x - 12 * Math.sign(x), z - 9.6 * Math.sign(z)) * 2 + y * 0.9) - 0.04);
    if (tag === 'brass') {
      if (z > 10.4 && abs(x - V.slot[0]) < 2.4 && abs(y - V.slot[1]) < 0.5) return SILK[0];
      if (z > 10.4 && abs(x - 6.4) < 0.36 && abs(y - 28.4) < 1) return SILK[0];
      return brass(q, 0.06);
    }
    if (tag === 'curtain') return velvet(PLUM, q, 0.34 * sin((abs(q.nx) > 0.6 ? z : x) * 2.1) - 0.06 + 0.02 * (y - 28));
    if (tag === 'moons') {
      // It goes from new to old, and round to the back.
      const front = abs(q.nx) < 0.6;
      const [u, i] = MOON((front ? x : z) + 40 * 3.4 + 1.7);
      const v = y - 33.2;
      if (abs(q.ny) > 0.6 || hypot(u, v) > 1.05) return abs(v) > 1.1 ? gilt(q) : wool(TEAL, q, 0);
      const k = ((((i - 40) % 8) + 8) % 8) / 4 - 1;
      return (k < 0 ? u > (1 + 2 * k) * -1 : u < 1 - 2 * k) ? ENAMEL[4] : TEAL[0];
    }
    if (tag === 'sky') {
      if (q.nz < -0.3) return backC(q);
      if (q.nz < 0.3) return gilt(q);
      const star = vnoise(round(x / 2.2) * 3.1, round(y / 2.2) * 3.7, 1, 941) > 0.72 && hypot(x - round(x / 2.2) * 2.2, y - round(y / 2.2) * 2.2) < 0.5;
      if (star) return BULB.hi | GLOW;
      return NIGHT[y > 60 ? 1 : vnoise(x * 0.5, y * 0.7, 1, 943) > 0.56 ? 3 : 2];
    }
    if (tag === 'floor') return velvet(PLUM, q, 0.1);
    return abs(x) > 13 || vnoise(x * 0.5, y * 3, z * 0.5, 945) > 0.7 ? TEAK[1] : toneAt(PLUM, lit(q, -0.02, { base: 0.5, top: 0.2 }));
  },
});
/** The back of it, which was never meant to be seen from there: boards, and a hand with an eye in it that somebody has painted on them. */
function backC(q) {
  const { x, y } = q;
  const [u, v] = [x, y - 50];
  const fingers = [-3.9, -1.3, 1.3, 3.9].some((c, i) => abs(u - c) < 1.1 && v > 0 && v < [6.4, 8.2, 7.8, 5.8][i]);
  const hand = (hypot(u / 5.2, (v + 1.6) / 5) < 1) || fingers || (abs(u + 6 + v * 0.3) < 1.2 && v > -3.4 && v < 2.6);
  if (hand) { const e = hypot(u / 3, (v + 1.4) / 1.7); return e < 1 ? (hypot(u, v + 1.4) < 0.9 ? SILK[1] : hypot(u, v + 1.4) < 1.5 ? TEAL[3] : ENAMEL[3]) : e < 1.35 ? PLUM[1] : gilt(q, -0.08); }
  if (abs(abs(x) - 10.4) < 0.5 || abs(abs(y - 51) - 14.7) < 0.5) return gilt(q, -0.1);
  return abs(((x + 40) % 4) - 2) < 0.2 ? TEAK[0] : toneAt(PLUM, 0.34 + 0.1 * vnoise(x * 0.4, y * 2, 1, 947));
}

/* ------------------------------ the awning over it ------------------------------ */

const EAVE = [17, 14];
const LIGHTS = 22;
/** Round the edge of it, `t` 0 to 1 from the back: [x, z]. */
function eaveAt(t, [a, b] = EAVE) {
  const all = 4 * (a + b); let d = ((t % 1) + 1) % 1 * all;
  for (const [x, z, dx, dz, l] of [[0, -b, 1, 0, a], [a, -b, 0, 1, 2 * b], [a, b, -1, 0, 2 * a], [-a, b, 0, -1, 2 * b], [-a, -b, 1, 0, a]]) { if (d <= l) return [x + dx * d, z + dz * d]; d -= l; }
  return [0, -b];
}
const outAt = (x, z) => max(abs(x) / EAVE[0], abs(z) / EAVE[1]);
/** Along the edge, in stripes of it. */
const along = (x, z) => (abs(x) / EAVE[0] > abs(z) / EAVE[1] ? z : x) / 2.9;
const awning = () => ({
  K: 1.7, box: [-18, 18, 62.6, 93, -15, 15], pivot: V.box, blend: 0.1, core: TEAK[1],
  shapes: [
    { tag: 'cloth', hard: true, d: (x, y, z) => { const o = outAt(x, z); const top = 79 - 10.4 * o ** 0.8; return max(y - top, top - 1.2 - y, (o - 1) * 14) * 0.72; } },
    { tag: 'vale', hard: true, d: (x, y, z) => max(abs((outAt(x, z) - 0.985) * 14) - 0.5, y - 69.4, 65.6 - 1.5 * abs(cos(along(x, z) * PI * 0.5)) - y) },
    // The moon on the top of it, with its eye shut; and what the sign turns on.
    lathe('gilt', [0, 85, 0], [[0, 0.8], [2, 1], [3, 2.1], [4.6, 1], [6.4, 2.6], [7.4, 3.4]]), moonShape('moon', [0, 88.4, 0], 4, 0.9, 1), ...both((s) => path('gilt', [[s * 16.4, 69, 11.4], [s * 16.6, 75, 11.2], [s * 16.3, 81, 11]], 0.7, 0.6, H)), ...both((s) => ell('gilt', [s * 16.4, 81.6, 11], [1.1, 1.3, 1.1], H)),
    ...both((s) => both((e) => ell('gilt', [s * 16.4, 69.4, e * 13.4], [1.1, 1.1, 1.1], H))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gilt') return gilt(q, 0.02);
    if (tag === 'moon') return moonC(q, [0, 88.4], 4, 1, -0.06);
    const s = floor(along(x, z) + 0.5);
    if (tag === 'vale') return y < 66.4 - 1.5 * abs(cos(along(x, z) * PI * 0.5)) || y > 68.8 ? gilt(q) : wool(s & 1 ? CANVAS : PLUM, q, s & 1 ? -0.04 : 0.02);
    return q.ny < -0.3 ? PLUM[0] : striped(q, along(x, z) + 0.5, 1, PLUM, CANVAS, -0.06);
  },
});
const lights = (n) => () => ({
  K: 2, box: [-18.6, 18.6, 61.6, 65.4, -15.6, 15.6], pivot: V.box, blend: 0.1, core: BULB.mid | GLOW,
  shapes: Array.from({ length: LIGHTS }, (_, i) => i).filter((i) => i % 3 === n).map((i) => { const [x, z] = eaveAt(i / LIGHTS + 0.5 / LIGHTS, [EAVE[0] - 0.2, EAVE[1] - 0.2]); return bulb([x, 63.6, z], 1.2, lives(i, 4) || z > 10); }), paint: (q) => (q.d > 0 ? 0 : bulbC(q)),
});
/** The sign, about what it turns on: what it says, and on the other side what it says at the end. */
const sign = () => ({
  K: 3, box: [-16, 16, -4.6, 4.6, -1.2, 1.2], blend: 0.1, core: TEAK[1],
  shapes: [slab('board', [0, 0, 0], [15, 3.6, 0.5], 0.4, H), ...both((e) => path('gilt', [[-15, e * 3.6, 0], [0, e * 4, 0], [15, e * 3.6, 0]], 0.5, 0.5, H)), ...both((s) => path('gilt', [[s * 15, -3.6, 0], [s * 15.4, 0, 0], [s * 15, 3.6, 0]], 0.5, 0.5, H))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gilt') return gilt(q, 0.04);
    if (q.nz > 0.5) return inked('PENNY SEER', q.x, q.y, 0.68, 1) ? (q.y > 0 ? BULB.hi : BULB.mid) | GLOW : PLUM[1];
    return q.nz < -0.5 && inked('OUT OF ORDER', q.x, -q.y, 0.6, 0.95) ? SCARLET[3] : q.nz < -0.5 ? toneAt(CREAM, 0.5 + 0.14 * vnoise(q.x, q.y * 2, 1, 949)) : TEAK[1];
  },
});

/* ------------------------------ what it stands on ------------------------------ */

/** A leg as they turn them for a table, in brass: out, and down, and in. About its hip, and out along z. */
const upper = () => ({
  K: 1.7, box: [-3, 3, -4, 3.4, -2.8, 9.4], blend: 0.7, core: GILT[0],
  shapes: [ell('brass', [0, 0.2, 0], [2.3, 2.2, 2.3]), path('brass', [[0, 0, 0], [0, 1, 3.2], [0, -0.4, 6.4]], 2.1, 2.1), ell('brass', [0, -0.3, 6.5], [2.3, 2.5, 2.3]), ell('gem', [0, 0, 8.6], [1, 1.2, 0.8], H), hoop('ring', [0, 0, 8.3], 1.25, 0.4, 'z', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? TEAL[4] : brass(q, q.tag === 'ring' ? 0.16 : 0.02)),
});
const lower = () => ({
  K: 1.7, box: [-3, 3, -17, 2.4, -3.8, 3], blend: 0.6, core: GILT[0],
  shapes: [path('brass', [[0, 0, 0], [0, -5, 0.5], [0, -10.6, -1], [0, -15.2, -1.2]], 2, 1.15), ell('brass', [0, 0, 0.2], [2, 2.1, 2]), hoop('ring', [0, -4.4, 0.4], 1.7, 0.4, 'y', H), hoop('ring', [0, -12.6, -1.1], 1.3, 0.44, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : brass(q, q.tag === 'ring' ? 0.16 : 0.02 * (q.y + 8) + 0.1 * sin(q.y * 1.1))),
});
/** Four toes, knuckled, with nails to them, round a ball of glass. */
const claw = () => ({
  K: 2, box: [-4.6, 4.6, -5.5, 2, -4.6, 4.6], blend: 0.3, core: GILT[0],
  shapes: [
    ell('brass', [0, 0, 0], [1.7, 1.5, 1.7]), ell('glass', [0, -2.9, 0], [2.5, 2.5, 2.5], H),
    ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + PI / 4; const [x, z] = [sin(a), cos(a)]; return [path('brass', [[x * 0.8, -0.2, z * 0.8], [x * 2.9, -0.8, z * 2.9], [x * 3.4, -2.8, z * 3.4]], 0.95, 0.85), ell('brass', [x * 2.9, -0.8, z * 2.9], [1.05, 1, 1.05]), path('nail', [[x * 3.3, -2.8, z * 3.3], [x * 3.2, -4.2, z * 3.2], [x * 2.5, -5, z * 2.5]], 0.72, 0.3, H)]; }).flat(),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'glass' ? (q.ny > 0.5 ? TEAL[5] : toneAt(TEAL, lit(q, 0.16, { base: 0.5, top: 0.3 }))) : brass(q, q.tag === 'nail' ? 0.2 : 0.04)),
});

/* ------------------------------ the lady ------------------------------ */

const T = trunk('bodice', 0.8, 0.82);
const SHAWL = loft('shawl', 'y', [[5.4, 0, 0, 6.6, 4.6, 4.4], [8, 0, 0, 7, 4.9, 4.6], [11, 0, -0.2, 6.9, 4.4, 4.3], [13, 0, -0.3, 4.9, 3.3, 3.4], [14.6, 0, -0.2, 2.9, 2.5, 2.6]]);
/** How low the shawl hangs at x: to a point before her, and the fringe of it lower. */
const hem = (x) => 6 + 0.34 * abs(x);
const bust = () => ({
  K: 1.9, box: [-9, 9, -0.4, 16, -6.4, 7], blend: 0.3, core: TEAK[1],
  shapes: [
    ...T, path('skin', [[0, 12.6, -0.3], [0, 15.6, 0.3]], 1.7, 1.55),
    { ...sheet(SHAWL, 0.4), d: (x, y, z) => max(abs(SHAWL.d(x, y, z)) - 0.42, hem(x) - y, z > 0 && y > 11.6 ? 1.5 * (y - 11.6) - abs(x) : -9) },
    { tag: 'fringe', hard: true, d: (x, y, z) => max(abs(SHAWL.d(x, max(y, 5.6), z)) - 0.34, hem(x) - 2 - y, y - hem(x), 0.34 - abs(sin(x * 2.6 + z * 2.6)) * 0.9) },
    // Three of the cards are showing; and a brass hand that holds it shut.
    ...[[-3.6, 9.4, 0.16], [3.4, 9.6, -0.14], [0.2, 6.6, 0.05]].map(([x, y, r]) => slab('card', [x, y, x ? 4.5 : 5.1], [1.15, 1.6, 0.34], 0.1, { hard: true, rot: [-0.06, x * 0.1, r] })),
    ell('hand', [0, 10.6, 4.6], [1.1, 1, 0.6], H), ...[-0.9, -0.3, 0.3, 0.9].map((x) => path('hand', [[x * 0.8, 11, 4.6], [x, 12.5 - abs(x) * 0.5, 4.4]], 0.3, 0.26, H)), ell('pupil', [0, 10.5, 5.1], [0.5, 0.36, 0.3], H),
    ...both((s) => Array.from({ length: 4 }, (_, i) => coin('coin', [s * (0.9 + i * 0.9), 13.1 - 0.36 * i, 3.3 - 0.2 * i], 0.5, 0.18))).flat(),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return skinC(WAX, q, -0.06);
    if (tag === 'hand' || tag === 'coin') return brass(q, 0.14);
    if (tag === 'pupil') return SILK[1];
    if (tag === 'card') {
      const c = [[-3.6, 9.4], [3.4, 9.6], [0.2, 6.6]].findIndex(([a, b]) => hypot(x - a, y - b) < 2.1);
      const [a, b] = [[-3.6, 9.4], [3.4, 9.6], [0.2, 6.6]][max(0, c)];
      const r = hypot(x - a, y - b);
      return q.nz < 0.3 ? TEAK[2] : r < 0.6 ? [SCARLET[3], GILT[3], NIGHT[3]][max(0, c)] : r < 0.95 ? SILK[2] : toneAt(CREAM, 0.62);
    }
    if (tag === 'fringe') return gilt(q, -0.06);
    if (tag === 'shawl') return y < hem(x) + 0.7 ? gilt(q) : abs(y - hem(x) - 1.7) < 0.3 ? PLUM[3] : wool(TEAL, q, vnoise(x * 0.9, y * 0.9, z * 0.9, 951) > 0.74 ? 0.16 : -0.02);
    return velvet(PLUM, q, abs(x) < 0.4 && z > 0 ? 0.2 : 0.04);
  },
});
/** The cloth on her table, and the three little feet the ball stands on. */
const table = () => ({
  K: 1.7, box: [-8.6, 8.6, 35.8, 43, -2.4, 11], pivot: V.bust, blend: 0.1, core: TEAK[1],
  shapes: [
    { tag: 'cloth', hard: true, d: (x, y, z) => { const a = atan2(x, z - 4.4); return max((hypot(x * 0.78, z - 4.4) - 4.9 - 0.1 * (39 - y) - 0.24 * sin(a * 12)) * 0.9, 36 - y, y - 39.4); } },
    hoop('brass', [V.ball[0], 41, V.ball[2]], 1.9, 0.5, 'y', H), ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU; return path('brass', [[sin(a) * 1.9, 41, 4.6 + cos(a) * 1.9], [sin(a) * 2.9, 40.2, 4.6 + cos(a) * 2.9], [sin(a) * 2.5, 39.3, 4.6 + cos(a) * 2.5]], 0.5, 0.4, H); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? brass(q, 0.1) : q.y < 37.1 ? gilt(q) : q.ny > 0.5 && hypot(q.x * 0.78, q.z - 4.4) > 4.2 ? gilt(q, -0.1) : velvet(SCARLET, q, 0.2 * sin(atan2(q.x, q.z - 4.4) * 12))),
});
/** The ball, about its middle. There is a lit window in it, and somebody small. */
const ball = () => ({
  K: 2.6, box: [-3.2, 3.2, -3.2, 3.2, -3.2, 3.2], blend: 0.1, core: TEAL[4] | GLOW,
  shapes: [ell('ball', [0, 0, 0], [2.9, 2.9, 2.9], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (z > 1.4 && abs(x) < 0.95 && abs(y - 0.1) < 1.2) return abs(x) < 0.2 && y > -0.2 || abs(y - 0.5) < 0.18 ? TEAK[2] : hypot(x - 0.5, y + 0.7) < 0.42 ? TEAK[1] : 0xffd078 | GLOW;
    const m = vnoise(x * 0.6 + 0.6 * sin(y * 1.4), y * 0.9, z * 0.6, 953);
    return (q.ny > 0.66 ? 0xf0fbff : m > 0.6 ? 0xd4f4f4 : m > 0.42 ? 0x94d4dc : 0x5c8cc4) | GLOW;
  },
});

const lump = (p, r, tag, rot) => ell(tag, p, r, { hard: true, rot });
const TURBAN = [
  // Wound: plum and teal over and over, and the end of it tucked in at the top.
  hoop('plum', [0, 7.2, -0.4], 3.1, 1.35, 'y', H), lump([0, 9.1, -0.7], [4.5, 2, 4.5], 'teal', [0.1, 0, 0.22]), lump([0, 10.2, -0.9], [4.4, 1.9, 4.4], 'plum', [0, 0, -0.24]), lump([0.3, 11.6, -1], [3.6, 1.6, 3.6], 'teal', [0.06, 0, 0.26]), lump([0.2, 12.7, -1.1], [2.5, 1.3, 2.5], 'plum', [0, 0, -0.14]), lump([0, 13.7, -1.1], [1.1, 1, 1.1], 'gilt'),
];
const head = () => ({
  K: 2.5, box: [-5.4, 5.4, -1.6, 15, -6, 6], blend: 0.5, core: TEAK[1],
  shapes: [
    ...skull({ nose: 0.56, brow: 0.4, ears: false }), ell('skin', [0, 1.3, 2.5], [1.2, 1, 1]), ...both((s) => ell('skin', [s * 1.7, 2.9, 2.3], [1.15, 1.1, 1.05])), ...TURBAN,
    // The eye on the front of it.
    lump([0, 9.4, 3.6], [1.9, 1.25, 0.7], 'gilt'), lump([0, 9.4, 4.1], [1.4, 0.8, 0.5], 'white'), lump([0, 9.4, 4.5], [0.62, 0.66, 0.4], 'stone'), path('gilt', [[-2, 10, 3.5], [0, 10.9, 4], [2, 10, 3.5]], 0.3, 0.3, H),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.27; return [coin('coin', [sin(a) * 4, 6.6, cos(a) * 4 - 0.5], 0.46, 0.2), ...(i & 1 ? [coin('coin', [sin(a) * 4.05, 5.9, cos(a) * 4.05 - 0.45], 0.4, 0.2)] : [])]; }).flat(),
    ...both((s) => hoop('gilt', [s * 3.5, 1.9, 0], 1.1, 0.28, 'x', H)),
    // What there is of her hair, in two curls before her ears.
    ...both((s) => path('hair', [[s * 3.1, 6.2, 1.4], [s * 3.4, 3.8, 1.7], [s * 2.9, 2.2, 2.2], [s * 2.5, 2.9, 2.7]], 0.62, 0.34, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'plum') return velvet(PLUM, q, 0.1 + 0.12 * sin(y * 3 + x));
    if (tag === 'teal') return wool(TEAL, q, 0.08 + 0.12 * sin(y * 3 - x));
    if (tag === 'gilt') return gilt(q, 0.1);
    if (tag === 'coin') return brass(q, 0.2);
    if (tag === 'white') return ENAMEL[4];
    if (tag === 'stone') return 0xcfe8ff | GLOW;
    if (tag === 'hair') return toneAt(SILK, lit(q, 0.1));
    if (z > 1.2) {
      const u = abs(x);
      // Her own eyes are in there (`eyes`); round them it is painted, and painted again.
      const e = hypot((u - 1.5) / 1.3, (y - 4.4) / 0.95);
      if (e < 0.6) return SILK[2];
      if (abs(y - 4.95 - 0.3 * (u - 1.5)) < 0.22 && u > 0.6 && u < 3.1) return SILK[1];
      if (e < 1.05 && y > 4.3) return TEAL[4];
      if (abs(y - 6 + 0.3 * (u - 1.6) ** 2) < 0.24 && u > 0.6 && u < 2.9) return SILK[2];
      if (u < 0.95 && abs(y - 1.75 - 0.16 * u * u) < 0.5 - 0.3 * u) return abs(y - 1.8 - 0.16 * u * u) < 0.1 ? SCARLET[2] : SCARLET[4];
      if (hypot(u - 2.2, y - 2.9) < 0.66) return ROSE[4];
      if (hypot(x - 1.25, y - 1.3) < 0.2) return SILK[1];
    }
    // And there is a crack in the wax of it.
    return abs(x + 2.5 - 0.4 * sin(y * 1.9)) < 0.13 && y > 2 && y < 4 && z > 0 ? WAX[1] : skinC(WAX, q, 0.06);
  },
});
/** Her two eyes, which are glass, and go from side to side. */
const eyes = () => ({
  K: 3, box: [-2.5, 2.5, -0.8, 0.8, -0.9, 0.9], blend: 0.1, core: ENAMEL[2],
  shapes: both((s) => ell('eye', [s * 1.5, 0, 0], [0.84, 0.64, 0.84], H)),
  paint: (q) => { const u = abs(q.x) - 1.5; return q.d > 0 ? 0 : hypot(u, q.y) < 0.2 ? SILK[0] : hypot(u, q.y) < 0.46 ? 0x6af0e0 | GLOW : ENAMEL[5]; },
});
const lids = () => ({
  K: 3, box: [-2.6, 2.6, -0.9, 0.9, -1, 1.1], blend: 0.1, core: WAX[1],
  shapes: both((s) => ell('lid', [s * 1.5, 0.06, 0.1], [0.9, 0.74, 0.86], H)), paint: (q) => (q.d > 0 ? 0 : q.y < -0.3 ? SILK[0] : toneAt(TEAL, 0.4 + 0.2 * q.y)),
});
const arm = (s) => () => ({
  K: 1.9, box: [-4, 4, -11.6, 3, -4, 4], blend: 0.3, core: PLUM[0],
  // The sleeve is wide at the end of it, and lined; and there are coins all round that.
  shapes: [...upperArm('sleeve', s, 0.86), { tag: 'bell', hard: true, d: (x, y, z) => { const r = 1.7 + 0.16 * max(0, -3 - y) ** 1.25; return max(abs(hypot(x, z) - r - 0.16 * sin(atan2(x, z) * 7)) - 0.4, y + 3.4, -10.6 - y); } }, ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return ell('coin', [sin(a) * 3.66, -10.6, cos(a) * 3.66], [0.5, 0.5, 0.5], H); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coin' ? brass(q, 0.16) : q.tag === 'bell' && q.nx * q.x + q.nz * q.z < 0 ? wool(TEAL, q, 0.06) : q.y < -9.4 ? gilt(q) : velvet(PLUM, q, 0.06 + (q.tag === 'bell' ? 0.16 * sin(atan2(q.x, q.z) * 7) : 0))),
});
const fore = () => ({
  K: 2.1, box: [-2.4, 2.4, -8.4, 1.8, -2.4, 2.4], blend: 0.3, core: TEAK[1],
  shapes: [loft('glove', 'y', [[-7.8, 0, 0, 0.95, 1, 0.95], [-5, 0, 0, 1.15, 1.2, 1.15], [-2, 0, 0, 1.45, 1.5, 1.4], [0.6, 0, 0, 1.4, 1.4, 1.4]]), ...[-3.4, -4.5, -5.6].map((y) => hoop('bangle', [0, y, 0], 1.45 - 0.06 * (-3.4 - y), 0.3, 'y', H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bangle' ? brass(q, 0.16) : toneAt(SILK, lit(q, abs(((atan2(q.x, q.z) * 2.4 + q.y * 1.1) % 1.6) - 0.8) < 0.22 ? 0.3 : 0.06))),
});
const hand = (s) => () => ({
  K: 2.8, box: [-2.2, 2.2, -4.8, 2, -2.7, 2.8], blend: 0.3, core: TEAK[1],
  shapes: [
    path('hand', [[0, 1.6, 0], [0, 0.2, 0]], 0.9, 0.95), slab('hand', [0, -0.5, 0], [0.56, 1.2, 1.25], 0.5),
    // Long ones, and spread; and the thumb.
    ...[-1.15, -0.4, 0.4, 1.15].map((z, i) => path('finger', [[0, -1.5, z], [-s * 0.1, -2.9 + abs(i - 1.5) * 0.2, z * 1.5], [-s * 0.6, -4.3 + abs(i - 1.5) * 0.36, z * 1.8]], 0.42, 0.3, H)), path('finger', [[0, -0.2, 1.2], [-s * 0.3, -1, 2], [-s * 0.5, -1.9, 2.3]], 0.44, 0.32, H),
  ],
  // (Her knuckles were painted on.)
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hand' && q.y > -1.1 ? toneAt(SILK, lit(q, 0.1)) : q.y < -3.7 ? SCARLET[3] : abs(q.y + 2.3) < 0.15 ? WAX[1] : skinC(WAX, q, 0.06)),
});

/* ------------------------------ cards, and pennies ------------------------------ */

const backOf = (q, w, h) => (max(abs(q.x) - w, abs(q.y) - h) > -0.7 ? gilt(q, -0.04) : max(abs(q.x) - w, abs(q.y) - h) > -1.1 || abs(((q.x + q.y + 90) % 2.4) - 1.2) < 0.2 || abs(((q.x - q.y + 90) % 2.4) - 1.2) < 0.2 ? PLUM[1] : PLUM[3]);
/** A small one, standing, `way` it looks. */
export const CARD = [2.2, 3.4];
const cardShape = (dx, dy, r, tag) => slab(tag, [dx, dy, 0], [CARD[0], CARD[1], 0.4], 0.1, { hard: true, rot: [0, 0, r] });
const faceOf = (x, y, n) => { const r = hypot(x, y); return max(abs(x) - CARD[0], abs(y) - CARD[1]) > -0.36 ? GILT[3] : r < 0.9 ? [GILT[4], SCARLET[3], NIGHT[3], TEAL[3], PLUM[3]][n] : r < 1.2 ? SILK[2] : abs(x) < 0.3 && abs(abs(y) - 2.2) < 0.4 ? SCARLET[2] : toneAt(CREAM, 0.64); };
const card = () => ({ K: 2, box: [-2.5, 2.5, -4, 4, -0.5, 0.5], blend: 0.1, core: TEAK[2], shapes: [cardShape(0, 0, 0, 'card')], paint: (q) => (q.d > 0 ? 0 : q.z > 0 ? faceOf(q.x, q.y, 0) : backOf(q, ...CARD)) });
/** Five of them, held at the foot. You can see the backs of them. */
const fan = () => ({
  K: 2, box: [-6.8, 6.8, -1.6, 8.8, -1.25, 1.25], blend: 0.1, core: TEAK[2],
  shapes: [-2, -1, 0, 1, 2].map((i) => { const a = i * 0.34; return { tag: `card${i + 2}`, hard: true, d: (x, y, z) => { const [u, v] = [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; return max(abs(u) - CARD[0], abs(v - 4) - CARD[1], abs(z - 0.5 * i) - 0.2); } }; }),
  paint(q) { if (q.d > 0) return 0; const n = +q.tag[4]; const a = (n - 2) * 0.34; const p = { ...q, x: q.x * cos(a) - q.y * sin(a), y: q.x * sin(a) + q.y * cos(a) - 4 }; return backOf(p, ...CARD); },
});
/** One that lies across the floor: face up, its picture about the middle. From here `LONG.size` is how long it is. */
export const LONG = { long: 36, wide: 8.2 };
const star = (u, v, r) => { const a = atan2(u, v); return hypot(u, v) - r * (0.56 + 0.44 * abs(cos(a * 2.5)) ** 3); };
const PICTURE = {
  // An old moon, and a clock that has stopped; the eye that is looking at you; and a door with a light behind it.
  past: (u, v) => { const r = hypot(u, v); if (r < 5.4 && hypot(u - 2.4, v) > 4.3) return ENAMEL[4]; if (hypot(u - 2, v) < 2.7) return hypot(u - 2, v) > 2.2 || (abs(u - 2) < 0.34 && v < 0.3) || (abs(v) < 0.34 && u < 2.4) ? GILT[4] : NIGHT[1]; return 0; },
  present: (u, v) => { const e = abs(v) - 4.6 * cos(min(1, abs(u) / 9) * PI * 0.5); if (e > 0.6) return abs(v) < 6.4 && abs(((atan2(u, v) * 7 + 90) % 1.6) - 0.8) < 0.26 && abs(u) < 9 ? GILT[4] : 0; if (e > -0.4) return GILT[4]; const r = hypot(u, v); return r < 1.5 ? SILK[0] : r < 3.4 ? (r > 2.9 ? TEAL[1] : TEAL[4]) : ENAMEL[4]; },
  future: (u, v) => { if (abs(u) < 3.2 && abs(v) < 5.6) return abs(u) > 2.6 || abs(v) > 5 ? GILT[4] : u < -0.6 ? TEAK[2] : BULB.hi | GLOW; const a = abs(((atan2(v, u) * 5.1 + 90) % 2) - 1); return hypot(u, v) < 9 && a < 0.3 ? BULB.mid | GLOW : 0; },
};
const GROUND = { past: NIGHT[2], present: SCARLET[1], future: PLUM[2] };
const long = (name) => () => ({
  K: 1.6, box: [-36.875, 36.875, -1.25, 1.25, -8.75, 8.75], blend: 0.1, core: TEAK[2],
  shapes: [slab('card', [0, 0, 0], [LONG.long, 0.7, LONG.wide], 0.1, H)],
  paint(q) {
    if (q.d > 0) return 0;
    const [u, v] = [q.x, -q.z];
    const rim = max(abs(u) - LONG.long, abs(v) - LONG.wide);
    if (q.y < 0) return rim > -0.9 ? GILT[3] : rim > -1.6 || abs(((u + v + 90) % 5) - 2.5) < 0.4 || abs(((u - v + 90) % 5) - 2.5) < 0.4 ? PLUM[1] : PLUM[3];
    if (rim > -0.9) return toneAt(CREAM, 0.66);
    if (rim > -1.5) return GILT[3];
    const on = PICTURE[name](u, v);
    if (on) return on;
    // Stars along it, either way, smaller and smaller.
    for (let i = 0; i < 4; i++) if (star(abs(u) - 14 - i * 5.4, v, 3.4 - 0.5 * i) < 0) return i & 1 ? ENAMEL[3] : GILT[4];
    return GROUND[name];
  },
});
/** A penny: the same head on both sides of it. */
export const PENNY_R = 3.4;
const penny = () => ({
  K: 1.9, box: [-3.8, 3.8, -3.8, 3.8, -0.8, 0.8], blend: 0.1, core: 0x5c2c14,
  shapes: [lathe('coin', [0, 0, -0.5], [[0, PENNY_R * 0.94], [0.3, PENNY_R], [0.7, PENNY_R], [1, PENNY_R * 0.94]], 'z')],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, y] = [q.x * Math.sign(q.nz || 1), q.y];
    const r = hypot(x, y);
    const face = hypot((x + 0.1) / 1.3, (y - 0.4) / 1.6) < 1 || (abs(x + 0.2) < 0.8 && y < 0 && y > -2.2) || hypot(x - 1.2, y - 0.2) < 0.45;
    return abs(q.nz) < 0.5 || r > 2.9 ? 0xc87c44 : face ? 0xd89058 : 0x8a4c24;
  },
});

let form = null;
export function pennyseerForm() {
  return (form ||= joinForms([], U, [
    ['box', () => carveForm(box())], ['awning', () => carveForm(awning())], ...[0, 1, 2].map((n) => [`lights${n}`, () => carveForm(lights(n)())]), ['sign', () => carveForm(sign())], ['upper', () => carveForm(upper())], ['lower', () => carveForm(lower())], ['claw', () => carveForm(claw())],
    ['bust', () => carveForm(bust())], ['table', () => carveForm(table())], ['ball', () => carveForm(ball())], ['head', () => carveForm(head())], ['eyes', () => carveForm(eyes())], ['lids', () => carveForm(lids())],
    ['armL', () => carveForm(arm(1)())], ['armR', () => carveForm(arm(-1)())], ['fore', () => carveForm(fore())], ['handL', () => carveForm(hand(1)())], ['handR', () => carveForm(hand(-1)())],
    ['card', () => carveForm(card())], ['fan', () => carveForm(fan())], ...['past', 'present', 'future'].map((n) => [n, () => carveForm(long(n)())]), ['penny', () => carveForm(penny())],
  ]));
}
