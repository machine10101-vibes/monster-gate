import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, worked } from '../manForm.js';
import { bronze, glow, ice, icicle, nub, rimed, seaIron, wood } from './rimePaint.js';

/**
 * Brineback, the Ice-Breaker, carved in pieces. +z is the way he faces, +y up; one unit is 0.05 m at his own size, and the game draws him larger
 * (src/data/lowBosses.js). All of him is carved where he lies, propped on his fore flippers, and every piece hangs from the joint named for it in BRINE.
 *
 * A bull walrus, and so old that there is more scar on him than hide. It lies on his neck in rolls. He has one tusk the length of a man's leg, and half of
 * the other with two bands of iron round it, which somebody was brave enough to put there. There are barnacles on his shoulders; the plates of ice
 * he came up through are frozen to his back; and in the hump of it is a harpoon that did not do what it was for, with the rope still on it.
 */
const { abs, atan2, floor, hypot, max, min, PI, sin, cos } = Math;
const TAU = PI * 2;
const H = { hard: true };
export const BRINE_U = 0.05;
export const BRINE = {
  /** The front of him turns on the same place as the back of him does: it is what he lies on. */
  body: [0, 13, -8], rump: [0, 13, -8], loin: [0, 8.6, -24], fluke: [3.4, 4, -33.6], neck: [0, 29, 12], head: [0, 39.4, 20.6], jaw: [0, 37, 25],
  arm: [16, 20, 8.4], fore: [16, 11.4, 4.4], hand: [16, 3.2, 10.6], rope: [-17.4, 21, -1.4], link: 4.3, tusk: 16.6, stump: 25.8,
  floes: [[2.6, 38.4, -2.4], [-4.4, 33.4, -9.4]],
};
const V = BRINE;

/* ------------------------------------------------------------ what he is made of ------------------------------------------------------------ */

const HIDE = [0x100d0e, 0x221b1b, 0x3a2e2b, 0x53433b, 0x6d5a4f, 0x8d786b];
const SCAR = [0x4e3430, 0x74524a, 0x9a7468, 0xbe988a];
const PAD = [0x3a2c26, 0x5c483c, 0x806855, 0xa48b74, 0xc6b096];
const TUSK = [0x453620, 0x75603c, 0xa58e60, 0xcdb98c, 0xe8dab4];
const SHELL = [0x2c3032, 0x545a5a, 0x828a86, 0xaeb4ac, 0xd4d8ce];
const NAIL = [0x1a1512, 0x3a302a, 0x625448];
export const ROPE = [0x2c2318, 0x4a3c28, 0x6c5a3e, 0x8f7a58, 0xb09c78];

/** Rolls of fat, `u` counted in rolls: broad, with a narrow deep place between one and the next. */
const roll = (u) => abs(sin(PI * u)) ** 0.45;
const wander = (x, y, z) => vnoise(x * 0.1, y * 0.1, z * 0.1, 811) * 0.9 + vnoise(x * 0.3, y * 0.3, z * 0.3, 813) * 0.24;
const rolled = (s, f, amp) => ({ ...worked(s, (x, y, z) => amp(x, y, z) * (roll(f(x, y, z)) - 1)), f });
/** Hide: dark down between the rolls, lumps on it where it is thick, and what has been cut open and shut again. */
const hideC = (q, { f = q.shape.f, scars = [], more = 0, frost = 0.16 } = {}) => {
  const { x, y, z } = q;
  for (const s of scars) { const d = s.d(x, y, z); if (d < 0.1) return toneAt(SCAR, lit(q, 0.14 + 0.1 * sin(s.along(x, y, z) * 40), { base: 0.5, mottle: 0.04 })); if (d < 0.6) return HIDE[1]; }
  const v = f ? roll(f(x, y, z)) : 1;
  const lump = vnoise(x * 0.75, y * 0.75, z * 0.75, 817) > 0.7 ? 0.13 : 0;
  const c = v < 0.5 ? HIDE[v < 0.34 ? 0 : 1] : toneAt(HIDE, lit(q, more + lump - 0.24 * (1 - v) + (vnoise(x * 0.16, y * 0.16, z * 0.16, 819) - 0.5) * 0.3, { base: 0.5, top: 0.24, front: 0.08, fold: 0.3, mottle: 0.07 }));
  return frost ? rimed(q, c, frost) : c;
};
const ropeC = (q, a) => { const v = a - floor(a); return v < 0.26 ? ROPE[0] : toneAt(ROPE, lit(q, 0.12 + (v - 0.6) * 0.3)); };

/** Comes in from `from` along `way` until it is on the skin of `d`: [where that is, which way it faces]. */
const land = (d, from, way) => {
  const p = [...from];
  const l = hypot(...way);
  for (let i = 0; i < 90; i++) { const g = d(...p); if (g < 0.04) break; for (let k = 0; k < 3; k++) p[k] += (way[k] / l) * max(0.05, g * 0.6); }
  const n = [0, 1, 2].map((k) => { const a = [...p]; const b = [...p]; a[k] += 0.4; b[k] -= 0.4; return d(...a) - d(...b); });
  const m = hypot(...n) || 1;
  return [p, n.map((v) => v / m)];
};
const barnacle = ([p, n], r) => ({ ...path('shell', [p.map((v, k) => v - n[k] * r * 0.4), p.map((v, k) => v + n[k] * r * 1.15)], r, r * 0.62, H), mouth: p.map((v, k) => v + n[k] * r * 1.75), r });
/** `n` of them, some way round (0 on top of him, towards +x) and some way along. */
const cluster = (d, cy, n, a0, z0, wa, wz, size, seed) => Array.from({ length: n }, (_, i) => {
  const [u, v] = [i * 0.618 + seed, i * 0.381 + seed * 1.7].map((w) => w - floor(w) - 0.5);
  const [a, z] = [a0 + u * wa, z0 + v * wz];
  return barnacle(land(d, [36 * sin(a), cy + 36 * cos(a), z], [-sin(a), -cos(a), 0]), size * (0.62 + 0.5 * ((i * 7) % 5) / 4));
});
const shellC = (q) => { const { mouth: [a, b, c], r } = q.shape; return hypot(q.x - a, q.y - b, q.z - c) < r * 0.72 ? SHELL[0] : toneAt(SHELL, lit(q, vnoise(q.x * 2.4, q.y * 2.4, q.z * 2.4, 821) > 0.6 ? 0.12 : -0.1)); };
/** A scar over the skin of `d`, by way of `pts`; `c` is what it goes round. */
const scarOn = (d, c, ...pts) => {
  const over = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4 + (i === pts.length - 2); k++) {
    const p = pts[i].map((v, j) => v + ((pts[i + 1][j] - v) * k) / 4);
    const way = c(p).map((v, j) => v - p[j]);
    const l = hypot(...way);
    over.push(land(d, p.map((v, j) => v - (way[j] / l) * 7), way)[0]);
  }
  return path('scar', over, 0.8, 0.5);
};

/* ------------------------------------------------------------ the front of him ------------------------------------------------------------ */

const HULL = loft('hide', 'z', [[-15, 0, 12.6, 10, 9, 11.6], [-11, 0, 13.4, 13.6, 13, 13.2], [-5, 0, 16, 15.8, 16.6, 15.6], [2, 0, 19.4, 16.8, 18.8, 18.6], [8, 0, 23, 15.8, 17.6, 17.4], [13, 0, 27, 12.8, 13.8, 14], [17, 0, 30, 9.2, 9.4, 9.4]]);
const hullF = (x, y, z) => (z - 0.22 * (y - 18) + 0.03 * abs(x)) / 5.4 + wander(x, y, z);
const SKIN = rolled(HULL, hullF, (x, y, z) => 0.7 + 0.5 * clamp01((z + 2) / 12));
const mid = (y, z = null) => (p) => [0, y, z ?? p[2]];
const HULL_SCARS = [[[15.4, 30, -2], [16.6, 25, 2], [16.4, 19, 7]], [[14.6, 31.5, 1], [16.4, 26, 5], [15.6, 21, 9.6]], [[-9, 35.4, 9], [-13.8, 30, 10], [-15.4, 24, 9]], [[6, 14, 14.6], [0, 13, 15.6], [-6, 15, 14.4]], [[13, 34, -8], [15.4, 29, -9]]].map((pts) => scarOn(SKIN.d, mid(20), ...pts));
const girth = (x, y, z) => z + 0.42 * (y - 20) + 0.06 * x;
const hull = () => ({
  K: 1.4, pivot: V.body, box: [-20.4, 20.4, -0.6, 48, -16.4, 20.6], blend: 1.6, core: HIDE[0],
  shapes: [
    SKIN, ell('hump', [0, 32, 0], [9.6, 8.2, 9]), ...both((s) => ell('hide', [s * 11.6, 21.6, 8], [6.2, 8.4, 6.4])),
    // Two turns of rope: as far as they got.
    ...[-0.8, 1.3].map((o) => ({ tag: 'rope', hard: true, d: (x, y, z) => hypot(min(HULL.d(x, y, z), ell('', [0, 32, 0], [9.6, 8.2, 9]).d(x, y, z)) - 0.35, (girth(x, y, z) + o) * 0.9) - 0.95 })), nub('rope', [-17.2, 21.4, -1.4], 1.9),
    path('iron', [[-3.6, 36, 1.6], [-5.4, 44.4, -1.4]], 0.62, 0.9, H), hoop('iron', [-5.2, 43.6, -1.1], 1.1, 0.42, 'y', { h: 1.2, hard: true }), path('haft', [[-5.2, 43.4, -1.1], [-7.6, 54, -5]], 0.95, 0.88, H),
    // What he came up through.
    ...[[[7.4, 34.6, 4], [3.6, 3, 1.1], [0.5, 0.5, -0.5]], [[-8.6, 33, -3.4], [3.6, 3.2, 1], [-0.6, -0.4, 0.5]], [[9, 29.6, -8], [3.4, 3, 1], [-0.5, 0.6, -0.7]], [[0.4, 40.6, 4.8], [3, 2.8, 0.9], [0.5, 0.1, 0.1]]].map(([c, h, rot]) => slab('ice', c, h, 0.3, { rot })),
    ell('ice', [1, 38.4, -1], [5.4, 2.6, 5]), ell('ice', [-6.6, 32.6, -6.4], [4.4, 3, 4]), ...[[-15.4, 27, -3], [-16, 26, 2], [15.6, 26.4, -5], [16.4, 25.6, 0]].map((p, i) => icicle(p, 3 + (i % 3), 0.75, p[0] * 0.02)),
    ...cluster(HULL.d, 18, 15, 1.12, 11, 0.7, 8, 1.25, 0.13), ...cluster(HULL.d, 18, 12, -1.3, 5, 0.6, 10, 1.15, 0.41), ...cluster(HULL.d, 16, 9, -1.0, -9, 0.6, 7, 1.05, 0.77),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'shell') return shellC(q);
    if (tag === 'ice') return ice(q);
    if (tag === 'iron') return seaIron(q, 0.06);
    if (tag === 'haft') return q.y > 52.4 && vnoise(q.x * 2, 0, q.z * 2, 823) > 0.5 ? 0 : wood(q, q.x + q.z, q.y, 0.06);
    if (tag === 'rope') return ropeC(q, atan2(q.x, q.y - 18) * 9 + girth(q.x, q.y, q.z) * 0.4);
    return hideC(q, { f: hullF, scars: HULL_SCARS, more: 0.12 * clamp01((q.z - 8) / 8), frost: 0.26 });
  },
});
/** Two more plates, which come off him at the last. */
const floe = (i) => () => ({
  K: 1.5, box: [-5.6, 5.6, -5, 6.4, -4, 4], blend: 0.3, core: 0x174f72,
  shapes: [{ ...slab('ice', [0, 0.6, 0], [4.6 - i, 4.4 - i * 0.6, 1.1], 0.3, { rot: [-0.35, 0.2, 0.3 - 0.7 * i] }) }, slab('ice', [1.6 - 3 * i, -1, 1.2], [2.8, 2.6, 0.9], 0.3, { rot: [-0.5, -0.3, -0.5] })],
  paint: (q) => (q.d > 0 ? 0 : rimed(q, ice(q, 0.04), 0.2)),
});

/* ------------------------------------------------------------ the back of him ------------------------------------------------------------ */

const backF = (x, y, z) => (z + 0.1 * (y - 10)) / 5 + wander(x + 40, y, z);
const RUMP = rolled(loft('hide', 'z', [[-26, 0, 8.4, 8.6, 7, 8], [-22, 0, 10, 11.2, 9.4, 9.6], [-16, 0, 11.8, 13.2, 11.8, 11.4], [-10, 0, 12.8, 13.8, 12.8, 12.4], [-5, 0, 13, 12, 11.6, 11.8], [-1, 0, 13, 7.6, 7, 8]]), backF, () => 0.75);
const LOIN = rolled(loft('hide', 'z', [[-38, 0, 3.6, 1.6, 1.6, 2.2], [-34.6, 0, 4.4, 4.2, 3.2, 3.8], [-29, 0, 6.6, 7, 5.6, 6.2], [-24, 0, 8.4, 9, 7.4, 7.8], [-20.4, 0, 9, 6, 5.6, 6]]), backF, () => 0.6);
const RUMP_SCARS = [[[10, 20, -12], [13, 14, -15], [11.6, 9, -20]], [[-6, 21.6, -13], [-10, 17.4, -18]]].map((pts) => scarOn(RUMP.d, mid(12), ...pts));
const rump = () => ({
  K: 1.4, pivot: V.rump, box: [-16, 16, -0.6, 28.4, -27.6, 0.4], blend: 1.2, core: HIDE[0],
  shapes: [RUMP, ell('ice', [3, 22.4, -14.6], [4.4, 1.8, 4]), slab('ice', [4, 23.6, -15.4], [3.2, 2.6, 0.9], 0.3, { rot: [-0.7, 0.3, -0.3] }), ...cluster(RUMP.d, 12, 11, 0.95, -18, 0.8, 8, 1, 0.29)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ice' ? ice(q) : q.tag === 'shell' ? shellC(q) : hideC(q, { f: backF, scars: RUMP_SCARS, frost: 0.2 })),
});
const loin = () => ({ K: 1.5, pivot: V.loin, box: [-10.6, 10.6, -0.6, 17.4, -40, -19.6], blend: 1.2, core: HIDE[0], shapes: [LOIN], paint: (q) => (q.d > 0 ? 0 : hideC(q, { f: backF, frost: 0.14 })) });

/** Toes with a web between them, from `at`: [which way each goes, about y; how long it is]. They lie flat. */
const webbed = (at, toes, r, thick) => {
  const [ax, ay, az] = at;
  const ends = toes.map(([a, l]) => [ax + sin(a) * l, az + cos(a) * l]);
  const bones = ends.map(([x, z], i) => path('toe', [at, [ax + (x - ax) * 0.5, ay * 0.6 + 0.5, az + (z - az) * 0.5], [x, r * 0.7, z]], r, r * 0.6, { i }));
  const lo = min(...toes.map(([a]) => a));
  const hi = max(...toes.map(([a]) => a));
  const web = { tag: 'web', d(x, y, z) {
    const [u, w] = [x - ax, z - az];
    const a = atan2(u, w);
    const l = hypot(u, w);
    const t = clamp01((a - lo) / (hi - lo)) * (toes.length - 1);
    const i = min(toes.length - 2, floor(t));
    const f = t - i;
    const long = (toes[i][1] * (1 - f) + toes[i + 1][1] * f) * (0.98 - 0.13 * sin(PI * f));
    return max(l - long, (lo - a) * l, (a - hi) * l, abs(y - lerpY(ay, l / long, r)) - thick);
  } };
  const nails = ends.map(([x, z], i) => { const [a] = toes[i]; return path('nail', [[x - sin(a) * 0.6, r * 1.2, z - cos(a) * 0.6], [x + sin(a) * 1.7, 0.4, z + cos(a) * 1.7]], 0.6, 0.22, H); });
  return [web, ...bones, ...nails];
};
const lerpY = (ay, t, r) => (t < 0.5 ? ay + (ay * 0.6 + 0.5 - ay) * t * 2 : ay * 0.6 + 0.5 + (r * 0.7 - ay * 0.6 - 0.5) * (t - 0.5) * 2);
const flipperC = (q) => (q.tag === 'nail' ? toneAt(NAIL, lit(q)) : hideC(q, { f: null, more: q.tag === 'web' ? -0.2 + 0.1 * sin(hypot(q.x, q.z) * 2) : 0.02, frost: 0.12 }));
const fluke = () => ({ K: 1.7, pivot: V.fluke, box: [-4, 18.6, -0.4, 7.4, -52, -30], blend: 0.8, core: HIDE[0], shapes: [ell('toe', [3.6, 4, -34], [3, 2.7, 3.4]), ...webbed([4, 3.6, -35], [[PI - 0.96, 13], [PI - 0.66, 12], [PI - 0.38, 11.6], [PI - 0.12, 12], [PI + 0.2, 13.4]], 1.05, 0.5)], paint: (q) => (q.d > 0 ? 0 : flipperC(q)) });

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

const armF = (x, y, z) => (y + 0.3 * z) / 4 + wander(x, y + 30, z);
const ARM = rolled(path('hide', [[11.6, 22, 8.6], [14.6, 16.4, 6.8], V.fore], 5.6, 4.7), armF, () => 0.6);
const ARM_SCARS = [scarOn(ARM.d, (p) => [14, p[1], 7], [19.6, 21, 9.6], [20.4, 15, 7])];
const arm = () => ({
  K: 1.6, pivot: V.arm, box: [5.6, 22.4, 5.4, 28, -1.6, 15], blend: 1, core: HIDE[0],
  shapes: [ARM],
  paint: (q) => (q.d > 0 ? 0 : hideC(q, { f: armF, scars: ARM_SCARS })),
});
const fore = () => ({ K: 1.7, pivot: V.fore, box: [10.6, 22.4, -0.2, 17, -1.2, 15.4], blend: 1, core: HIDE[0], shapes: [rolled(path('hide', [V.fore, [16.6, 7.4, 6.6], [16.8, 4, 10.2]], 4.8, 3.3), armF, () => 0.5)], paint: (q) => (q.d > 0 ? 0 : hideC(q, { f: armF })) });
const hand = () => ({ K: 1.8, pivot: V.hand, box: [9, 31.4, -0.4, 7.4, 6.4, 25.6], blend: 0.9, core: HIDE[0], shapes: [ell('toe', [16.8, 3.2, 10.8], [3.7, 3, 4]), ...webbed([17, 2.9, 11.4], [[-0.24, 9.4], [0.1, 11], [0.42, 11.6], [0.74, 11.2], [1.08, 9.6]], 1.25, 0.6)], paint: (q) => (q.d > 0 ? 0 : flipperC(q)) });

/* ------------------------------------------------------------ his neck and head ------------------------------------------------------------ */

const neckF = (x, y, z) => ((y - 29) * 0.62 + (z - 12) * 0.72) / 3.7 + wander(x + 9, y, z) * 0.6;
const NECK = [ell('hide', [0, 29.6, 12.6], [12.4, 10.8, 9]), ell('hide', [0, 34.4, 17], [10.6, 9, 8]), ell('hide', [0, 38.6, 20.4], [8.8, 7.6, 7])].map((s) => rolled(s, neckF, () => 1.05));
const neckD = (x, y, z) => min(...NECK.map((s) => s.d(x, y, z)));
const NECK_SCARS = [[[9.6, 38, 13.6], [10.6, 33, 18], [8.8, 28.6, 21]], [[-3, 28, 24], [3.4, 31.4, 24.4]], [[-10, 36, 15], [-9.6, 31, 20]]].map((pts) => scarOn(neckD, (p) => [0, p[1], 15], ...pts));
const neck = () => ({
  K: 1.6, pivot: V.neck, box: [-14, 14, 17.6, 47, 3, 29.6], blend: 2, core: HIDE[0],
  shapes: NECK,
  paint: (q) => (q.d > 0 ? 0 : hideC(q, { f: neckF, more: 0.05, scars: NECK_SCARS, frost: 0.2 })),
});
const EYE = [5.5, 43.4, 27.2];
const SKULL = [ell('hide', [0, 42, 24], [6.9, 6.2, 7]), ell('hide', [0, 42.4, 28.4], [4.2, 3.4, 4.6])];
const skullD = (x, y, z) => min(...SKULL.map((s) => s.d(x, y, z)));
const headF = (x, y, z) => (y - 0.5 * z) / 3 + wander(x, y, z + 60) * 0.5;
const ivory = (s, pts, r0, r1) => ({ ...path('tusk', pts, r0, r1, H), s });
/** His whiskers: quills, as stiff as a broom. */
const whiskers = both((s) => Array.from({ length: 15 }, (_, i) => {
  const [r, c] = [floor(i / 5), i % 5];
  const [a, b] = [-0.34 + c * 0.46 + 0.2 * (r & 1), 1.3 - r * 1.5];
  const p = [s * (3.4 + 3.9 * sin(a)), 38.8 + b, 31 + 3.6 * cos(a) - 0.16 * b * b];
  return path('quill', [p, [p[0] + s * (0.7 + 1.5 * sin(a)), p[1] - 1, p[2] + 1.3 * cos(a) + 0.4], [p[0] + s * (1 + 3 * sin(a)), p[1] - 3.6, p[2] + 1.7 * cos(a)]], 0.3, 0.16, H);
})).flat();
const HEAD_SCARS = [scarOn(skullD, () => [0, 42, 25], [-1, 48, 28], [-5, 45, 30], [-6.6, 41, 28])];
const head = () => ({
  K: 2, pivot: V.head, box: [-10.6, 10.6, V.tusk - 0.8, 49.6, 15.6, 38], blend: 1.2, core: HIDE[0],
  shapes: [
    rolled(SKULL[0], headF, () => 0.35), SKULL[1], ...both((s) => ell('hide', [s * 4.4, 45.2, 27.2], [2.5, 1.4, 2.6])), ...both((s) => ell('pad', [s * 3.4, 38.6, 31], [4.3, 4.1, 4])), ell('nose', [0, 42.4, 33], [2.3, 1.5, 1.4]),
    ...both((s) => ell('gum', [s * 3.3, 35.4, 31.8], [1.9, 1.5, 1.9], H)), ...whiskers,
    ivory(-1, [[-3.2, 36, 31.6], [-4.2, 29, 33.8], [-4.1, 23, 33.6], [-3.4, V.tusk, 32]], 2, 0.5), ivory(1, [[3.2, 36, 31.6], [4.1, 30, 33.4], [4.4, V.stump, 33.9]], 2, 1.75),
    // It was put on hot.
    hoop('iron', [4.24, 28.4, 33.7], 1.95, 0.5, 'y', { h: 1.5, hard: true }), hoop('iron', [3.96, 31.4, 33], 2.02, 0.42, 'y', { h: 1.1, hard: true }), slab('iron', [6.1, 29.9, 33.6], [0.35, 1.8, 0.6], 0.1), nub('stud', [4.3, 28.4, 36.1], 0.55), nub('stud', [4, 31.4, 35.4], 0.5),
    ell('ice', [-2, 47.6, 22.4], [3.4, 1.5, 3.2]), ...cluster(skullD, 42, 7, -0.75, 23.4, 0.7, 5, 0.85, 0.57),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const e = hypot((abs(x) - EYE[0]) * 0.9, y - EYE[1], (z - EYE[2]) * 0.9);
    if (tag === 'hide') { if (e < 1.15) return glow(e < 0.62 ? 3 : 2); if (e < 1.9) return HIDE[0]; }
    if (tag === 'quill') return toneAt(ROPE, 0.66 + 0.3 * sin(x * 7));
    if (tag === 'tusk') {
      if (q.shape.s > 0 && y < V.stump + 1.1 + 1.1 * sin(x * 3 + z * 2)) return y < V.stump + 0.5 * sin(x * 3 + z * 2) ? 0 : TUSK[4];
      return toneAt(TUSK, lit(q, 0.1 + 0.26 * clamp01((34 - y) / 16) - (vnoise(x * 1.6, y * 0.24, z * 1.6, 827) > 0.66 ? 0.26 : 0), { base: 0.5 }));
    }
    if (tag === 'iron') return seaIron(q, 0.02);
    if (tag === 'stud') return bronze(q, 0.12);
    if (tag === 'gum') return SCAR[1];
    if (tag === 'ice') return ice(q);
    if (tag === 'shell') return shellC(q);
    if (tag === 'nose') return hypot(abs(x) - 0.95, (y - 42.5) * 1.3) < 0.62 && z > 33 ? HIDE[0] : hideC(q, { f: null, more: 0.1, frost: 0 });
    // Pitted where each of them grows.
    if (tag === 'pad') return vnoise(x * 1.9, y * 1.9, z * 1.9, 829) > 0.72 ? PAD[0] : toneAt(PAD, lit(q, 0.02, { mottle: 0.08 }));
    return hideC(q, { f: headF, scars: HEAD_SCARS, more: 0.06 });
  },
});
const jaw = () => ({
  K: 2, pivot: V.jaw, box: [-5, 5, 30.8, 38.6, 20.6, 33.4], blend: 0.8, core: SCAR[0],
  shapes: [ell('hide', [0, 34.8, 27], [3.7, 2.3, 4.6]), ell('hide', [0, 35.4, 23.6], [4, 2.6, 3]), ell('tongue', [0, 36.6, 28], [2, 1, 3], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tongue' || (q.ny > 0.55 && q.z > 24) ? toneAt(SCAR, lit(q, -0.1)) : hideC(q, { f: null, frost: 0 })),
});

/* ------------------------------------------------------------ the end of the rope ------------------------------------------------------------ */

const strands = (last) => () => ({
  K: 1.9, box: [-2, 2, -V.link - (last ? 3 : 0.8), 0.9, -2, 2], blend: 0.2, core: ROPE[0],
  shapes: last ? [path('rope', [[0, 0, 0], [0, -V.link * 0.7, 0]], 0.92, 0.95, H), ...Array.from({ length: 6 }, (_, i) => path('end', [[0, -V.link * 0.6, 0], [0.7 * sin(i * 1.05), -V.link, 0.7 * cos(i * 1.05)], [1.4 * sin(i * 1.05), -V.link - 1.4 - (i % 3) * 0.5, 1.4 * cos(i * 1.05)]], 0.42, 0.2, H))] : [path('rope', [[0, 0, 0], [0, -V.link, 0]], 0.92, 0.92, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'end' ? toneAt(ROPE, lit(q, 0.16)) : ropeC(q, q.y * 0.55 + atan2(q.x, q.z) / TAU)),
});

let made = null;
export const brinebackForm = () => (made ||= joinForms([], BRINE_U, [
  ['hull', () => carveForm(hull())], ['floeA', () => carveForm(floe(0)())], ['floeB', () => carveForm(floe(1)())], ['rump', () => carveForm(rump())], ['loin', () => carveForm(loin())], ['flukeL', () => carveForm(fluke()), { twin: 'flukeR' }],
  ['armL', () => carveForm(arm()), { twin: 'armR' }], ['foreL', () => carveForm(fore()), { twin: 'foreR' }], ['handL', () => carveForm(hand()), { twin: 'handR' }],
  ['neck', () => carveForm(neck())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ['rope', () => carveForm(strands(false)())], ['fray', () => carveForm(strands(true)())],
]));
