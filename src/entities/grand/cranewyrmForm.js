import { both, carveEven, carveForm, ell, joinForms, toneAt, vnoise } from '../giantForm.js';
import { FOXED, INK, LIGHT, PAPER, RED, SHADE, WAX, paper, pleat, written } from './inkPaint.js';

/**
 * Thousandfold, carved: a dragon folded out of letters, and every letter of it folded first into a scale. It has a crane's legs, and a crane's long neck
 * with the red on the crown, and the ends of its wings are black as a crane's are, where they were dipped. Its wings are fans: a dozen pleats to each, hung
 * from the wrist, that lie one on another along its side until it opens them. There is no curve on it anywhere that is not made of flat pieces.
 *
 * In units of CRANE_U metres, the floor at 0 and it facing ahead (z). A link of its neck and of its tail is carved lying along z from its joint, and a pleat and
 * the arm it hangs from standing up (y) from theirs.
 */
export const CRANE_U = 0.05;
export const CRANE = {
  body: [0, 29, 0], neck: [0, 31, 13], link: 6.4, necks: 6, jaw: [0, -1.5, 2.6], eye: [3.7, 1.9, 4.4],
  wing: [6.6, 34, 7], arm: 12, pleats: 9, long: 31, thigh: [5.4, 25, -1], shank: [5.4, 15.4, -6.4], foot: [5.4, 2.2, 0.4], sole: 2.2,
  tail: [0, 29.6, -14], tails: 7, joint: 7.6,
};
const V = CRANE;
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;
const part = (o) => () => carveForm({ K: 1.9, blend: 0.6, shell: 0, core: 0x5a4c34, ...o });
const even = (o) => () => carveEven({ K: 1.9, blend: 0.6, shell: 0, core: 0x5a4c34, ...o, box: [0, ...o.box.slice(1)] });

/**
 * A folded tube along `axis`, through rows of [position, centre across it, half width, up, down], straight from one to the next, so that there is a
 * crease at every one of them and along every edge. `round`: how far its corners are cut: 0 for a kite, 1 for a box. `off` is added all over it.
 */
const fold = (tag, rows, { axis = 'z', round = 0.34, off = null, hard = true } = {}) => ({
  tag, hard,
  d(x, y, z) {
    const s = axis === 'z' ? z : y;
    const w = axis === 'z' ? y : z;
    let i = 0;
    while (i < rows.length - 2 && s > rows[i + 1][0]) i++;
    const [a, b] = [rows[i], rows[i + 1]];
    const k = max(0, min(1, (s - a[0]) / (b[0] - a[0])));
    const g = (j) => a[j] + (b[j] - a[j]) * k;
    const v = w - g(1);
    const [rx, ry] = [max(0.05, g(2)), max(0.05, v > 0 ? g(3) : g(4))];
    const [p, q] = [abs(x) / rx, abs(v) / ry];
    const d = (max(p, q, (p + q) / (1 + round)) - 1) * min(rx, ry) * 0.86;
    return max(d, a[0] - s > 0 && !i ? a[0] - s : -99, s - b[0]) - (off ? off(x, y, z) : 0);
  },
});

/**
 * Scales: sheets folded to a point, in rows, each over the gap between two of the next. `u` is round the body and `v` down it, in units, the points
 * to more of `v`. What of one shows at a place: { id, edge: how far inside the edge of it, side: which half of the fold, at: from its root to its point }.
 */
const S = { id: 0, row: 0, edge: 0, side: 0, at: 0 };
const scale = (u, v, wide = 6.6, long = 6) => {
  const r = v / long;
  let j = floor(r);
  const f = r - j;
  const over = (row) => { const a = u / wide + (row & 1) * 0.5; return [a - floor(a) - 0.5, floor(a)]; };
  // (The one a row up comes down over the top of this one, to a point.)
  let [a, n] = over(j - 1);
  const tip = (1 - abs(a) * 2) * 0.72;
  if (f < tip) { S.edge = (tip - f) * long * 0.7; j -= 1; S.at = 0.58 + f * 0.58; } else { [a, n] = over(j); S.edge = min(f - tip + 0.5, (0.5 - abs(a)) * 2) * long * 0.6; S.at = f * 0.58; }
  S.id = vnoise(n * 5.7 + 0.5, j * 3.3 + 0.5, 0.5, 1401);
  S.row = j;
  S.side = a;
  return S;
};
/** How proud of it they stand, for a body: most at their points. */
const lapped = (f, by = 0.55) => (x, y, z) => { const [u, v] = f(x, y, z); return scale(u, v).at * by; };
/** And their paint: a letter each, with its crease down it; some have been sealed, and some are old. */
const letters = (q, u, v, more = 0) => {
  const s = scale(u, v);
  if (s.edge < 0.34) return toneAt(FOXED, 0.16);
  const ramp = s.id > 0.74 ? FOXED : PAPER;
  const lean = more + 0.1 + (s.side > 0 ? 0.07 : -0.12) + (s.id - 0.5) * 0.12;
  if (abs(s.side) < 0.04) return toneAt(FOXED, 0.34);
  if (s.id > 0.84 && hypot(s.side * 6.6, (s.at - 0.66) * 7) < 1.3) return toneAt(WAX, 0.5 + 0.3 * q.ny);
  // Two lines or three of it can be seen on each, before the next one comes down over them.
  const row = s.at * 7.2;
  if (s.id > 0.34 && abs(s.side) < 0.36 - 0.1 * s.at && s.at > 0.2 && row - floor(row) < 0.34 && vnoise(u * 0.9, floor(row) * 3.1, floor(s.id * 97), 1411) < 0.62) return toneAt(INK, 0.56);
  return paper(q, lean, ramp);
};

/** Round it and down it, for a tube `r` across along z: from the top, both ways. */
const roundZ = (r, y0 = 0) => (x, y, z) => [(atan2(x, y - y0) / PI) * r * PI, 60 - z];
/** What stands up along the back of it, a corner to every fold: `z` along, from `y` up, `h` high; and its paint, dipped at the tip. */
const fin = (z0, y0, h, w = 3) => ({ tag: 'fin', hard: true, d: (x, y, z) => { const t = (y - y0 + 1) / (h + 1); const back = z - z0 + t * w * 0.9; return max((abs(x) - 0.62 * (1 - t * 0.6)) * 0.9, (abs(back) - w * (1 - t)) * 0.7, y0 - 1 - y); } });
const finned = (q, y0, h) => { const t = (q.y - y0) / h; return t > 0.6 ? toneAt(INK, 0.5 + 0.2 * abs(q.nx)) : pleat(q.y + q.z * 0.5, 1.9) > 0.84 ? toneAt(FOXED, 0.3) : paper(q, 0.12 + 0.06 * q.nx); };

const hullUV = roundZ(8.4);
const hull = even({
  box: [0, 14, -14, 16, -19, 18], K: 2.1,
  shapes: [
    // Its back, and its breast, that is a keel; and the folds it has behind its shoulders.
    fold('letters', [[-17, 1.4, 2.4, 2, 2], [-12, 0.6, 6, 5, 5.4], [-4, 0, 8.6, 6.4, 8.4], [5, 0.2, 9.4, 7, 10], [11, 1.4, 7, 6, 8], [16, 2.6, 4, 4, 4.4]], { round: 0.42, off: lapped(hullUV) }),
    ...[[-12, 5, 4.6], [-6, 6.6, 5.6], [0, 7, 6.4], [6, 7, 6]].map(([z, y, h]) => fin(z, y, h, 3)),
    fold('plain', [[-9, 5.4, 1.4, 1.6, 1.4], [0, 6.6, 2, 2.2, 2], [9, 6, 1.4, 1.6, 1.4]], { round: 0 }),
    ...both((s) => ({ tag: 'plain', hard: true, d: (x, y, z) => (abs(x - s * 6.6) / 3 + abs(y - 4.4) / 3.4 + abs(z - 6) / 6 - 1) * 2 })),
  ],
  paint: (q) => (q.tag === 'letters' ? letters(q, ...hullUV(q.x, q.y, q.z)) : q.tag === 'fin' ? finned(q, 6.4, 5.6) : pleat(q.z, 3.4) > 0.9 ? toneAt(FOXED, 0.3) : paper(q, pleat(q.z, 3.4) > 0.5 ? 0.06 : -0.1)),
});

/** A link of its neck: from the breast up they are more and more of them black, where the ink ran down. */
const neck = (i) => {
  const r = (k) => 5.4 - 0.52 * (i + k);
  const L = V.link;
  const uv = roundZ(4.4);
  return even({
    box: [0, 8, -8, 12, -4, L + 3], K: 2.1,
    shapes: [fold('letters', [[-2.2, 0, r(0) * 0.62, r(0) * 0.7, r(0) * 0.7], [0.6, 0, r(0), r(0) * 1.05, r(0) * 1.1], [L * 0.94, 0, r(1) * 0.94, r(1), r(1)], [L + 1.8, 0, r(1) * 0.6, r(1) * 0.64, r(1) * 0.64]], { round: 0.36, off: (x, y, z) => { const [u, v] = uv(x, y, z); return scale(u, v, 4.4, 4.2).at * 0.6; } }), fin(L * 0.4, r(0.5), 5.4 - 0.5 * i, 2.6)],
    paint: (q) => {
      const [u, v] = uv(q.x, q.y, q.z);
      if (q.tag === 'fin') return finned(q, r(0.5), 5.4 - 0.5 * i);
      const s = scale(u, v, 4.4, 4.2);
      // Black down the throat of it, and up round the cheeks.
      const up = (i + q.z / L) / V.necks;
      const wet = up * 1.5 - 0.5 - q.y / 9 + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5 + i * 3, 1403) - 0.5) * 0.5;
      if (wet > 0.24) return s.edge < 0.3 ? SHADE : toneAt(INK, 0.3 + 0.34 * max(0, q.ny) + (s.side > 0 ? 0.16 : 0) + (s.id - 0.5) * 0.2);
      if (s.edge < 0.26) return toneAt(FOXED, 0.16);
      return wet > 0.16 ? toneAt(INK, 0.7) : paper(q, (s.side > 0 ? 0.06 : -0.09) + (s.id - 0.5) * 0.16, s.id > 0.74 ? FOXED : PAPER);
    },
  });
};

/** Its head: a few folds, and a long mouth cut along the edge with scissors; the red on the crown; and horns, that are corners left over. */
const lip = (z) => (z < 4 ? 3.9 : 3.9 - (z - 4) * 0.2);
const teeth = (from, to, up, s) => ({ tag: 'tooth', hard: true, d: (x, y, z) => { const t = abs(((z / 2.1) % 1) - 0.5) * 2; const k = up * (y - s); return max(abs(abs(x) - lip(z) + 0.8) - 0.36, from - z, z - to, -k - 0.6, k - 2 * t * (1 - (z - from) / (to - from) * 0.4)) * 0.8; } });
const swept = (s, [x0, y0, z0], long, [out, up], r, bend) => ({ ...fold('horn', [[-long, 0, 0.1, 0.1, 0.1], [-long * 0.55, 0, r * 0.66, r * 1.2, r * 0.5], [1, 0, r, r * 1.3, r]], { round: 0 }) , s, move: (x, y, z) => { const t = max(0, z0 - z); return [x - s * (x0 + t * out), y - y0 - t * up + t * t * bend, z - z0]; } });
const moved = (f) => ({ ...f, d: (x, y, z) => f.d(...f.move(x, y, z)) });
const head = even({
  K: 2.2, box: [0, 13, -6, 17, -23, 20],
  shapes: [
    fold('face', [[-5, 0.4, 2.4, 2.6, 2.4], [-1, 0.6, 4.6, 4.2, 3], [4, 0.4, 4, 3.7, 1.7], [9, 0, 2.9, 2.3, 1.1], [14, -0.1, 1.9, 1.5, 1.1], [18.4, -1, 0.3, 0.5, 1]], { round: 0.3 }),
    fold('crown', [[-6, 4, 0.5, 0.6, 1], [-1.6, 4.2, 2.9, 2.5, 1.4], [4, 3.7, 2.6, 1.7, 1.2], [8.6, 2.1, 0.5, 0.6, 0.6]], { round: 0 }),
    ...both((s) => ({ tag: 'brow', hard: true, d: (x, y, z) => (abs(x - s * 3.5) / 0.9 + abs(y - 3.1 - (4 - z) * 0.12) / 0.9 + abs(z - 3.6) / 4.6 - 1) * 0.7 })),
    ...both((s) => ({ tag: 'face', hard: true, d: (x, y, z) => (abs(x - s * 1.5) / 0.9 + abs(y - 1.8) / 0.9 + abs(z - 13.6) / 2.2 - 1) * 0.7 })),
    ...both((s) => moved(swept(s, [2.4, 3.6, -1], 21, [0.2, 0.72], 1.7, 0.013))), ...both((s) => moved(swept(s, [4, 0.2, -1], 11, [0.5, 0.06], 1.5, 0))), ...both((s) => moved(swept(s, [3.6, 2, -1.6], 8, [0.42, 0.4], 1, 0))),
    teeth(4, 16.4, -1, -1.2),
  ],
  paint: (q) => {
    const { x, y, z, tag } = q;
    if (tag === 'crown') return abs(x) < 0.3 ? RED[1] : toneAt(RED, 0.44 + 0.3 * q.ny + (x > 0 ? 0.08 : 0) - 0.3 * q.crease);
    if (tag === 'horn') return z < (abs(x) > 6.4 || y < 3 ? -7.6 : -14) ? toneAt(INK, 0.4 + 0.3 * q.ny) : pleat(z, 3) > 0.84 ? toneAt(FOXED, 0.3) : paper(q, 0.1 + 0.1 * q.ny);
    if (tag === 'tooth') return toneAt(PAPER, 0.9);
    if (tag === 'brow') return paper(q, 0.14);
    if (q.ny < -0.7 && abs(x) < lip(z) - 1 && z > 2) return toneAt(RED, 0.24);
    // Ink round the eye and back along the cheek; the nose of it is a corner that has been handled.
    if (z > 16.2) return toneAt(INK, 0.5 + 0.3 * q.ny);
    if (z < 8 && y < 2.9 && abs(x) > 1 && y > -0.6 - (z < 2 ? 3 : 0)) return toneAt(INK, 0.34 + 0.36 * max(0, q.ny) + 0.1 * q.nz);
    if (abs(x) < 0.3 || (z > 7 && pleat(z + y * 0.4, 3.2) > 0.88)) return toneAt(FOXED, 0.34);
    return paper(q, 0.08, z > 8 ? FOXED : PAPER);
  },
});
const jaw = even({
  K: 2.2, box: [0, 5, -4.4, 3, -3, 16], shapes: [fold('face', [[-2, -0.6, 2, 0.8, 1.6], [2, -0.6, 2.9, 0.6, 1.9], [7, -0.4, 2, 0.5, 1.3], [13, -0.2, 0.7, 0.5, 1]], { round: 0.2 }), { ...teeth(4, 14.6, 1, 0), d: (x, y, z) => teeth(4, 14.6, 1, 0.1).d(x * 1.16, y, z + 2.6) }],
  paint: (q) => (q.tag === 'tooth' ? toneAt(PAPER, 0.9) : q.ny > 0.7 ? toneAt(RED, 0.3) : q.z > 11 ? toneAt(INK, 0.4) : q.z < 4 ? toneAt(INK, 0.3 + 0.2 * abs(q.nx)) : pleat(q.z, 3) > 0.86 ? toneAt(FOXED, 0.24) : paper(q, 0.04, FOXED)),
});
/** An eye: a drop of ink, with the light in it. */
const eye = part({ K: 3, box: [-1.4, 1.6, -1.8, 1.8, -1.8, 1.8], shapes: [ell('eye', [0, 0, 0], [1, 1.5, 1.7]), ell('spark', [0.8, 0.5, 0.45], [0.46, 0.62, 0.62], { hard: true })], paint: (q) => (q.tag === 'spark' ? LIGHT : q.x > 0.2 && hypot(q.y, q.z) < 1.1 ? INK[1] : 0xb07a28) });

/** The arm of a wing: folded long, with the scales down the outside of it, and the knot at the wrist that all the pleats are tied in. */
const arm = part({
  K: 2, box: [-5, 5, -3, 17, -5, 5],
  shapes: [fold('letters', [[-2, 0, 2.4, 2.2, 2.2], [3, 0, 3.6, 2.6, 2.4], [V.arm, 0, 2, 1.8, 1.8], [V.arm + 2.2, 0, 1, 1, 1]], { axis: 'y', round: 0.3, off: (x, y) => scale(x + 20, y + 30).at * 0.5 }), { tag: 'knot', hard: true, d: (x, y, z) => hypot(hypot(x, (y - V.arm) * 0.7) - 1.9, z * 0.7) - 0.8 }],
  paint: (q) => (q.tag === 'knot' ? toneAt(RED, 0.34 + 0.3 * q.nz * 0.6 + 0.2 * sin(atan2(q.x, q.y - V.arm) * 6)) : letters(q, q.x + 20 + q.z * 0.3, q.y + 30)),
});
/**
 * One pleat of a wing, folded down the middle: narrow at the wrist, and broad at the end, and the end cut to a point. It is a page; the last third of it has been
 * in the ink, and the ink has gone up it as far as it would.
 */
const at = (y) => 0.9 + 3.7 * max(0, y / V.long) ** 0.8;
const fans = part({
  K: 2, box: [-5.4, 5.4, -1, V.long + 5, -2.2, 2.6],
  shapes: [{ tag: 'page', hard: true, d: (x, y, z) => { const w = at(min(y, V.long)); const end = V.long + 3.6 * (1 - abs(x) / w) + 0.4 * sin(x * 3); return max(abs(z - 0.9 + abs(x) * 0.42) - 0.42, abs(x) - w, y - end, -y); } }],
  paint: (q) => {
    const { x, y } = q;
    const w = at(y);
    const dipped = V.long * 0.66 + 4 * (vnoise(x * 0.7, y * 0.1, 1, 1405) - 0.5) + 1.6 * sin(x * 1.9);
    if (y > dipped) return abs(x) < 0.34 ? INK[4] : y > V.long - 1.4 + 2.6 * (1 - abs(x) / w) ? INK[4] : toneAt(INK, (x > 0 ? 0.42 : 0.2) + 0.14 * vnoise(x, y * 0.2, 2, 1407));
    if (y > dipped - 1.2) return 0x3a4460;
    if (abs(x) < 0.3) return toneAt(FOXED, 0.34);
    // A page has a margin, and a red line down it.
    if (abs(abs(x) - w + 0.9) < 0.26) return toneAt(RED, 0.5);
    if (abs(x) > w - 0.5) return toneAt(FOXED, 0.5);
    if (abs(x) < w - 1.4 && y > 4 && written(x + 30, y + 10, { line: 2.1, seed: 12, tall: 0.4 })) return INK[3];
    return toneAt(PAPER, (x > 0 ? 0.74 : 0.42) + 0.16 * (vnoise(x * 0.4, y * 0.2, 1, 1409) - 0.5));
  },
});

/** Its legs: a folded thigh, and the shank of a crane: a strip rolled thin and dipped; and three toes, and one behind. */
const thigh = part({
  box: [-6, 6, -13, 6, -10, 6],
  shapes: [fold('letters', [[-10.4, -5.6, 1.5, 1.7, 1.5], [-5, -2.4, 2.7, 2.8, 2.8], [1.6, 0.6, 3.6, 4, 4.4], [4, 1, 2, 2, 2]], { axis: 'y', round: 0.3, off: (x, y, z) => { const s = scale(x * 1.2 + z + 30, 40 - y); return s.at * 0.5; } })],
  paint: (q) => letters(q, q.x * 1.2 + q.z + 30, 40 - q.y),
});
const shank = part({
  K: 2.2, box: [-3, 3, -15, 5, -7, 9.4],
  shapes: [fold('leg', [[-13.4, 6.9, 1.5, 1.6, 1.6], [-6, 3, 1.3, 1.4, 1.5], [0, 0, 2, 2.1, 2.4], [2, -0.8, 0.7, 0.8, 0.8]], { axis: 'y', round: 0.2 }), { tag: 'leg', hard: true, d: (x, y, z) => { const t = (-z - 1) / 5; return max((abs(x) + abs(y - 0.4 - t * 2.4) - 1.3 * (1 - t)) * 0.6, -t, t - 1); } }],
  paint: (q) => (pleat(q.y + q.x * 0.6, 1.9) > 0.84 ? SHADE : toneAt(INK, 0.34 + 0.24 * q.nx + 0.24 * q.nz)),
});
const claws = [[0, 8.8, 1.5], [0.66, 7.8, 1.4], [-0.66, 7.8, 1.4], [PI, 4.8, 1.2]];
const foot = part({
  K: 2.2, blend: 0.4, box: [-7, 7, -2.4, 2.6, -6, 10],
  shapes: [fold('leg', [[-1.6, 0, 1.9, 2.1, 2], [1.8, 0, 1.4, 1.5, 1.5]], { axis: 'y', round: 0.2 }), ...claws.map(([a, l, r]) => ({ tag: 'toe', hard: true, d: (x, y, z) => { const [s, c] = [sin(a), Math.cos(a)]; const [t, e] = [x * s + z * c, abs(x * c - z * s)]; return max((e / r + max(0, y + 2.2 - (1 - t / l) * 1.9) / 0.9 - 1) * 0.6, t - l, -t, -2.2 - y); } }))],
  paint: (q) => { const t = hypot(q.x, q.z); return q.tag === 'toe' && t > 6 ? toneAt(FOXED, 0.6) : pleat(t, 2) > 0.86 ? SHADE : toneAt(INK, 0.4 + 0.26 * q.ny); },
});

/** A link of its tail, and the end of it: a fan, as its wings are. */
const tail = (i) => {
  const r = (k) => 5.4 - 0.56 * (i + k);
  const L = V.joint;
  const h = 5 - 0.36 * i;
  const uv = (x, y, z) => [(atan2(x, y) / PI) * 4.4 * PI, 90 - z];
  return even({
    K: 2, box: [0, 8, -8, 12, -L - 4, 4],
    shapes: [fold('letters', [[-L - 1.6, 0, r(1) * 0.6, r(1) * 0.6, r(1) * 0.6], [-L * 0.9, 0, r(1) * 0.96, r(1), r(1)], [-0.4, 0, r(0), r(0) * 1.05, r(0)], [1.8, 0, r(0) * 0.6, r(0) * 0.66, r(0) * 0.66]], { round: 0.34, off: (x, y, z) => scale(...uv(x, y, z), 4.6, 4.4).at * 0.6 }), fin(-L * 0.4, r(0.5), h, 2.8)],
    paint: (q) => {
      if (q.tag === 'fin') return finned(q, r(0.5), h);
      const s = scale(...uv(q.x, q.y, q.z), 4.6, 4.4);
      return s.edge < 0.3 ? toneAt(FOXED, 0.16) : abs(s.side) < 0.05 ? toneAt(FOXED, 0.36) : paper(q, 0.06 + (s.side > 0 ? 0.06 : -0.1) + (s.id - 0.5) * 0.14, s.id > 0.74 ? FOXED : PAPER);
    },
  });
};
const tuft = even({
  K: 2, box: [0, 15, -3, 5, -24, 2],
  shapes: [[0, 22, 2.4], [0.3, 21, 2.3], [0.6, 18.6, 2.2], [0.92, 15, 2]].map(([a, l, w]) => ({ tag: 'blade', hard: true, d: (x, y, z) => { const [s, c] = [sin(a), Math.cos(a)]; const [t, e] = [x * s - z * c, abs(x * c + z * s)]; const half = w * min(1, t / 9, (l - t) / 4); return max(abs(y - 0.8 + e * 0.5) - 0.45, (e - half) * 0.9, -t); } })),
  paint: (q) => { const t = hypot(q.x, q.z); return t > 13 + 1.4 * sin(q.x * 2) ? toneAt(INK, 0.36 + 0.3 * q.ny) : t > 12.2 + 1.4 * sin(q.x * 2) ? RED[3] : pleat(t, 3) > 0.9 ? toneAt(FOXED, 0.4) : paper(q, 0.1); },
});

/* ------------------------------ what it lets go of ------------------------------ */

/** One of the nine hundred and ninety-nine, as they were before they were it: a body with its neck and tail up, and its two wings. */
const small = even({
  K: 2.4, box: [0, 3, -2.4, 7, -8, 8],
  shapes: [fold('p', [[-3.4, 0.6, 0.3, 0.6, 0.6], [0, 0, 1.5, 1.5, 1.7], [3.4, 0.6, 0.3, 0.6, 0.6]], { round: 0 }), { tag: 'p', hard: true, d: (x, y, z) => max(abs(x) - 0.5, abs(y - 0.4 - abs(z) * 0.72) - 0.9 + abs(z) * 0.08, abs(z) - 6.6) * 0.8 }, { tag: 'p', hard: true, d: (x, y, z) => max(abs(x) - 0.45, abs(y - 4.9 + (z - 6) * 0.55) - 0.5, abs(z - 7) - 1.2) * 0.8 }],
  paint: (q) => (q.z > 6.8 ? RED[3] : q.z < -5.6 ? INK[4] : paper(q, 0.12 + (q.ny < -0.2 ? -0.2 : 0))),
});
const smallWing = part({ K: 2.4, box: [-0.4, 8.6, -0.8, 0.8, -3.4, 3.4], shapes: [{ tag: 'p', hard: true, d: (x, y, z) => max(abs(y) - 0.3, abs(z + x * 0.1) - 2.9 * (1 - x / 9), -x, x - 8.4) }], paint: (q) => (abs(q.x - 4) < 0.24 ? toneAt(FOXED, 0.34) : q.x > 6.2 ? INK[3] : toneAt(PAPER, (q.x > 4 ? 0.52 : 0.76) + (q.ny < 0 ? -0.24 : 0))) });
/** A letter, opened out: folded twice, and not flat again yet. */
const letter = part({
  K: 1.6, box: [-5, 5, -1.6, 1.8, -7, 7], shapes: [{ tag: 'p', hard: true, d: (x, y, z) => max(abs(y - 0.8 * (pleat(z + 2.2, 8.8) - 0.5)) - 0.4, abs(x) - 4.5, abs(z) - 6.5) }],
  paint: (q) => (written(q.x + 30, q.z + 20, { line: 2, seed: 5 }) && abs(q.x) < 3.8 && abs(q.z) < 5.6 ? INK[3] : hypot(q.x - 2.8, q.z + 5) < 1.1 ? WAX[3] : toneAt(PAPER, 0.62 + 0.3 * sin(q.z * 0.9))),
});
/** And one folded as sharp as it will go. */
const dart = part({
  K: 2, box: [-4.4, 4.4, -1, 22, -4.4, 4.4],
  shapes: [{ tag: 'p', hard: true, d: (x, y, z) => { const r = y < 15 ? 3.2 * max(0, y / 15) : 3.2 * (1 - (y - 15) / 7); return max(min(abs(x), abs(z)) - 0.45, abs(x) + abs(z) - r, -y, y - 21); } }],
  paint: (q) => (q.y < 5 ? toneAt(INK, 0.5) : pleat(q.y, 5) > 0.9 ? toneAt(FOXED, 0.3) : toneAt(PAPER, abs(q.x) > abs(q.z) ? 0.44 : 0.76)),
});

const range = (n) => Array.from({ length: n }, (_, i) => i);
let made = null;
export const cranewyrmForm = () => (made ||= joinForms([], CRANE_U, [
  ['hull', hull], ...range(V.necks).map((i) => [`neck${i}`, neck(i)]), ['head', head], ['jaw', jaw], ['eyeL', eye, { twin: 'eyeR' }], ['armL', arm, { twin: 'armR' }], ['pleatL', fans, { twin: 'pleatR' }],
  ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['footL', foot, { twin: 'footR' }], ...range(V.tails).map((i) => [`tail${i}`, tail(i)]), ['tuft', tuft],
  ['small', small], ['smallWingL', smallWing, { twin: 'smallWingR' }], ['letter', letter], ['dart', dart],
]));
