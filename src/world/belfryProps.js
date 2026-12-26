import { vnoise } from '../data/denPlans.js';
import { AMBER, BARE, GILT, GLASS, GREEN, IRON, JOINT, LEAD, LINE, RUST, SEA, SKIN, TAU, TOLD, TRIM, VERDI, WEED, WET, along, apex, band, bell, both, clip, cross, crust, curve, cut, drift, glazing, go, gothic, gothicPath, hash3, lerp3, mix, moss, pair, pane, pick, roundAt, roundel, shade, shaft, shipLamp, starfish, strand, sub, taper, tuft, unit, weed } from './drownedKit.js';
import { archRing, block, lash, loft, ngon, rect, rubble } from './dwarfKit.js';
import { figure, kite, sword } from './furnish.js';
import { anchor, coil, lobsterPot, mesh } from './quayKit.js';

/**
 * The drowned church under Wreckers Strand and what the sea has carried into it: the piers, windows, tombs, saints, bells
 * and organ of the Sunken Belfry (src/world/bellwardenDen.js), and the boats, nets and anchors that went down off the shore
 * above. Shaped by seed alone. What they share is in src/world/drownedKit.js, what grows on them in src/world/seaProps.js.
 */

/* ------------------------------------------------------------ windows ------------------------------------------------------------ */

/**
 * A torn wall of laid stone, from x0 to x1 and z0 to z1: `edge(a, b)` is half the way through it between those two heights (0
 * for none), `top(x)` how high it still stands, `trim` a convex outline its stones are cut to over `free`. With `back` it is
 * seen from behind too.
 */
function laid(K, { x0, x1, h, z0, z1, row, long, edge, top, trim = null, free = () => 1e9, back = false, seed = 1 }) {
  const n = Math.round(h / row);
  const old = [K.stuff, K.grain];
  K.of(SKIN.STONE, 'x');
  for (let r = 0; r < n; r++) {
    const [y0, y1] = [(r * h) / n, ((r + 1) * h) / n];
    const w = edge(y0, y1);
    for (const [a, b] of w > 0 ? [[x0, -w], [w, x1]] : [[x0, x1]]) {
      const stones = [];
      for (let x = a, k = 0; x < b - 1e-4; k++) {
        let e = x + long * (k === 0 && r % 2 ? 0.55 : 0.76 + hash3(r, k + Math.round(a), seed, 861) * 0.48);
        if (e > b - long * 0.42) e = b;
        const m = (x + e) / 2;
        let P = (y0 + y1) / 2 < top(m) ? [[x, y0], [e, y0], [e, y1], [x, y1]] : null;
        if (P && trim && y1 > free(m)) P = clip(P, trim);
        stones.push({ P, c: shade(mix(pick(SEA, r * 40 + k + Math.round(a), seed), 0x4f6d50, Math.max(0, 0.6 - y0 * 0.16)), 0.92), p: z1 + hash3(r, k, seed, 862) * 0.05 });
        x = e;
      }
      stones.forEach(({ P, c, p }, k) => {
        if (!P) return;
        K.next();
        const m = P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length], [0, 0]);
        const rims = P.map(() => -1);
        K.face(P.map(([x, y]) => [x, y, p]), [0, 0, 1], c, { rims });
        if (back) K.face(P.map(([x, y]) => [x, y, z0]), [0, 0, -1], c, { rims });
        P.forEach((u, i) => {
          const v = P[(i + 1) % P.length];
          const f = [(u[0] + v[0]) / 2 - m[0], (u[1] + v[1]) / 2 - m[1], 0];
          // Its bed, and an end that has a neighbour, are never seen.
          if (Math.abs(u[1] - y0) + Math.abs(v[1] - y0) < 1e-3 && r) return;
          if (Math.abs(u[0] - v[0]) < 1e-3 && stones[k + Math.sign(f[0])]?.P) return;
          if (Math.abs(u[1] - y1) + Math.abs(v[1] - y1) < 1e-3 && top(m[0]) > y1 + row && y1 < h - row && edge(y1, y1 + row) <= w + 0.3) return;
          K.face([[...u, z0], [...v, z0], [...v, p], [...u, p]], f, shade(c, 1.04), { rims: [1, 0, 1, 0] });
        });
      });
    }
  }
  [K.stuff, K.grain] = old;
}

/** Where a lancet's glass is, for the light that falls through it: [metres up, half its width]. */
export const LANCET = { y: 5.4, half: 1.75 };

/** Tall lancet windows in the wall of the nave, two lights under a pierced head, in a stepped and moulded reveal. Faces +z. */
export function buildLancet(seed = 1) {
  const [K, G, done] = pair(seed);
  const S = SKIN.STONE;
  // The sill, sloped to throw the wet off, on a row of small corbels.
  K.of(S);
  for (let k = 0; k < 4; k++) {
    const [a, b] = [-2.87 + k * 1.435 + 0.006, -2.87 + (k + 1) * 1.435 - 0.006];
    K.next();
    const c = shade(pick(SEA, k, seed), 1.04);
    K.hexa([[a, 0.42, -0.1], [a, 0.42, 0.72], [a, 0.62, 0.92], [a, 1.04, -0.1], [b, 0.42, -0.1], [b, 0.42, 0.72], [b, 0.62, 0.92], [b, 1.04, -0.1]], c, { skip: 'd' });
  }
  for (let k = 0; k < 6; k++) {
    const x = -2.4 + k * 0.96;
    K.next();
    K.hexa([[x - 0.17, 0, -0.1], [x - 0.17, 0, 0.12], [x - 0.17, 0.42, 0.6], [x - 0.17, 0.42, -0.1], [x + 0.17, 0, -0.1], [x + 0.17, 0, 0.12], [x + 0.17, 0.42, 0.6], [x + 0.17, 0.42, -0.1]], pick(SEA, k + 9, seed), { skip: 'cd' });
  }
  // Two orders of the reveal: cut blocks with a tooth on every other one, then a shaft that runs up into a roll.
  const reveal = [[2.24, 0.385, 1.0], [1.92, 0.33, 0.5]].map(([R, w, z]) => [gothicPath(R, 5.75, 1.6, { jamb: 6, n: 8, y0: 0.8 }), w, z]);
  for (const [k, [P, w, z]] of reveal.entries()) {
    const at = archRing(K, P, w, k ? 0.05 : -0.12, z, k ? SEA.map((c) => shade(c, 0.9)) : SEA.map((c) => shade(c, 1.12)), { proud: k ? 0 : 0.03 });
    if (!k) at.forEach(({ at: [x, y] }, i) => {
      if (y < 5.7 || i % 2) return;
      const c = [x, y, 1.16];
      const q = [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]].map(([a, b]) => [x + a, y + b, 1.0]);
      K.next();
      q.forEach((p, j) => K.face([p, q[(j + 1) % 4], c], sub(lerp3(p, q[(j + 1) % 4], 0.5), [x, y, 0.95]), TRIM, { stuff: S }));
    });
  }
  for (const s of [-1, 1]) shaft(K, s * 2.1, 0.62, 0.9, 5.78, 0.12, TRIM, { rings: 1, sides: 9 });
  K.line(gothicPath(2.1, 5.75, 1.6, { jamb: 1, n: 8, y0: 5.7 }).map(([x, y]) => [x, y, 0.62]), 0.11, (t) => shade(TRIM, 0.92 + (Math.floor(t * 18) % 2) * 0.1), { sides: 7, stuff: S });
  // Glass in the head between the two lights and the wheel over them.
  K.of(SKIN.IRON).face(gothicPath(1.93, 5.75, 1.6, { jamb: 1, n: 7, y0: 0.9 }).map(([x, y]) => [x, y, 0.1]), [0, 0, 1], 0x3b4a4a, { stuff: S });
  const lost = (x, y) => vnoise(x * 1.6 + 9, y * 1.6, seed + 3) > 0.74;
  glazing(K, G, gothicPath(1.86, 5.75, 1.6, { jamb: 1, n: 7, y0: 5.74 }), 0.105, { edge: 0, back: false, seed: seed + 7, tones: ['deep', 'deep', 'blue', 'violet'] });
  for (const s of [-1, 1]) {
    const i = (seed * 2 + (s > 0 ? 1 : 0)) % 6;
    const P = gothicPath(0.8, 5.0, 1.5, { jamb: 1, n: 5, y0: 0.98 }).map(([x, y]) => [x + s * 0.96, y]);
    glazing(K, G, P, 0.14, { seed: seed * 2 + s, gone: lost, tales: [[TOLD[i], s * 0.96, 2.36, 0.58], [TOLD[(i + 3) % 6], s * 0.96, 4.4, 0.58]] });
    archRing(K, gothicPath(0.78, 5.0, 1.5, { jamb: 4, n: 5, y0: 0.98 }), 0.16, 0.1, 0.46, SEA.map((c) => shade(c, 1.1)), { cx: s * 0.96 });
    for (const y of [2.98 + 0.1, 5.1]) K.rod([s * 0.96 - 0.8, y, 0.2], [s * 0.96 + 0.8, y, 0.2], 0.024, IRON, { sides: 4, stuff: SKIN.IRON, ends: '' });
  }
  shaft(K, 0, 0.42, 0.95, 5.06, 0.09, TRIM, { sides: 7, from: 0, to: 0.5 });
  // The wheel: six petals round a sun.
  const c = [0, 7.42];
  const on = (r, a) => [Math.cos(a) * r, c[1] + Math.sin(a) * r];
  K.disc([0, c[1], 0.13], 'z', 0.86, LEAD, { sides: 18, stuff: SKIN.IRON });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const tone = k % 2 ? GLASS.red : GLASS.violet;
    pane(G, [on(0.36, a - 0.4), on(0.84, a - 0.42), on(0.86, a), on(0.36, a)], 0.15, tone);
    pane(G, [on(0.36, a), on(0.86, a), on(0.84, a + 0.42), on(0.36, a + 0.4)], 0.15, shade(tone, 0.86));
    pane(G, [on(0.17, a - 0.5), on(0.33, a - 0.5), on(0.33, a + 0.5), on(0.17, a + 0.5)], 0.15, GLASS.gold, 0.014);
    K.bar([...on(0.34, a + 0.524), 0.36], [...on(0.86, a + 0.524), 0.36], 0.08, 0.18, TRIM, { stuff: S, up: [0, 0, 1], skip: 'nfd' });
  }
  pane(G, Array.from({ length: 8 }, (_, k) => on(0.14, (k / 8) * TAU)), 0.15, GLASS.pale, 0);
  K.turn([0, c[1], 0.1], 'z', [[1.02, 0], [1.02, 0.38, SEA[1]], [0.94, 0.44, TRIM], [0.84, 0.36, TRIM], [0.84, 0.03, SEA[3]]], { sides: 20, stuff: S });
  K.of();
  weed(K, [-1.6, 0.98, 0.66], { n: 7, len: 0.8, w: 0.12, wide: 1.6, seed });
  weed(K, [1.7, 0.98, 0.66], { n: 5, len: 0.6, w: 0.12, wide: 1.1, seed: seed + 5 });
  weed(K, [2.1, 5.9, 0.98], { n: 3, len: 1.3, w: 0.13, wide: 0.4, seed: seed + 6 });
  for (const [x, a] of [[-1.7, 0.6], [1.2, 0.8], [2.4, 0.3]]) moss(K, [x, 0.78, 0.6], [a, 0.2], seed + Math.round(x * 3), 0.1);
  crust(K, (a, b) => [[-2.6 + a * 5.2, 0.48 + b * 0.12, 0.76 + b * 0.12], [0, -0.4, 1]], 10, 0.06, seed);
  return done();
}

/** The great east window: metres to the middle of its rose, its radius, half the opening and its height, for the light in it. */
export const EAST = { y: 10.35, r: 4.2, half: 6.6, top: 16.2 };

/**
 * The great window at the church's east end: a wheel of coloured glass in the head of a pointed arch, and under it the
 * four tall lights the sea came in by, broken out to stumps with the glass still in their corners. Faces +z.
 */
export function buildEastWindow(seed = 1) {
  const [K, G, done] = pair(seed);
  const S = SKIN.STONE;
  const { y: Y, half: R } = EAST;
  const spring = 5.1;
  const arch = (r, jamb = 7, n = 11) => gothicPath(r, spring, 1.55, { jamb, n });
  // The wall round it, its top torn away.
  const top = (x) => 17.7 - (Math.abs(x) / 15) ** 2 * 7.8 + (vnoise(x * 0.6 + 40, 3, seed) - 0.5) * 4.5 + (vnoise(x * 2.7 + 90, 5, seed) - 0.5) * 1.2;
  laid(K, { x0: -15, x1: 15, h: 18.9, z0: -0.6, z1: 0.42, row: 0.86, long: 1.6, top, seed, edge: (y0, y1) => Math.max(0, gothic(R + 1.2, y1 - spring, 1.55)) });
  // Buttresses up it with sloped set-offs, and a blind lancet between each pair.
  for (const s of [-1, 1]) {
    for (const [x, h] of [[9.9, 13.2], [13.2, 9.6]]) {
      let y = 0;
      for (let k = 0; y < h; k++) {
        const d = 1.06 - Math.floor((y / h) * 3) * 0.16;
        const y1 = Math.min(h, y + 0.92 + hash3(k, x, seed, 855) * 0.3);
        K.box(s * x - 0.58, y + 0.006, 0.4, s * x + 0.58, y1 - 0.006, d, shade(mix(pick(SEA, k + x, seed), 0x4f6d50, Math.max(0, 0.55 - y * 0.16)), 1.06), { stuff: S, skip: 'zyY' });
        const next = 1.06 - Math.floor((y1 / h) * 3) * 0.16;
        if (next < d || y1 >= h) K.hexa([[s * x - 0.64, y1 - 0.02, 0.4], [s * x - 0.64, y1 - 0.02, d + 0.06], [s * x - 0.6, y1 + 0.34, next - 0.02], [s * x - 0.6, y1 + 0.34, 0.4], [s * x + 0.64, y1 - 0.02, 0.4], [s * x + 0.64, y1 - 0.02, d + 0.06], [s * x + 0.6, y1 + 0.34, next - 0.02], [s * x + 0.6, y1 + 0.34, 0.4]], TRIM, { stuff: S, skip: 'd' });
        y = y1;
      }
    }
    const P = gothicPath(0.72, 7.8, 1.5, { jamb: 4, n: 4, y0: 3.3 });
    K.face(P.map(([x, y]) => [x + s * 11.55, y, 0.56]), [0, 0, 1], 0x33464a, { stuff: S });
    archRing(K, P, 0.26, 0.4, 0.8, SEA.map((c) => shade(c, 1.12)), { cx: s * 11.55 });
    shaft(K, s * 11.55, 0.6, 3.3, 7.9, 0.1, TRIM, { sides: 7, rings: 1, from: 0, to: 0.5 });
    K.box(s * 11.55 - 1.0, 3.0, 0.4, s * 11.55 + 1.0, 3.3, 0.92, TRIM, { stuff: S, skip: 'z', keep: true });
  }
  // Four orders of moulding, each set back from the last: teeth on the outer, rolls on the next, a shaft in every angle.
  [[1.35, 1.2, 1.1], [0.9, 0.9, 0.9], [0.45, 0.6, 1.08], [0, 0.3, 0.94]].forEach(([r, z, up], k) => {
    const at = archRing(K, arch(R + r), 0.45, k === 3 ? -0.6 : z - 0.32, z, SEA.map((c) => shade(c, up)), { proud: k === 2 ? 0.05 : 0 });
    if (k === 0) at.forEach(({ at: [x, y] }, i) => {
      if (y < spring || i % 2) return;
      const q = [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]].map(([a, b]) => [x + a, y + b, z]);
      K.next();
      q.forEach((p, j) => K.face([p, q[(j + 1) % 4], [x, y, z + 0.2]], sub(lerp3(p, q[(j + 1) % 4], 0.5), [x, y, z - 0.1]), TRIM, { stuff: S }));
    });
    if (k === 1 || k === 3) K.line(arch(R + r + 0.42, 1, 11).filter(([, y]) => y >= spring).map(([x, y]) => [x, y, z + 0.02]), 0.12, (t) => shade(TRIM, 0.92 + (Math.floor(t * 24) % 2) * 0.1), { sides: 6, stuff: S });
    if (k < 3) for (const s of [-1, 1]) shaft(K, s * (R + r - 0.02), z - 0.18, 0, spring + 0.1, 0.17, TRIM, { rings: 1, sides: 8 });
  });
  // The rose: rim, a ring of twenty-four small lights, twelve petals, an eye.
  const on = (r, a) => [Math.cos(a) * r, Y + Math.sin(a) * r];
  K.turn([0, Y, -0.3], 'z', [[4.5, 0], [4.5, 0.75, SEA[1]], [4.32, 1.0, TRIM], [4.05, 1.05, TRIM], [3.94, 0.8, SEA[0]], [3.94, 0.72, SEA[3]], [2.98, 0.72, SEA[1]], [2.98, 0, SEA[3]]], { sides: 36, stuff: S });
  for (let k = 0; k < 24; k++) {
    const [x, y] = on(3.47, ((k + 0.5) / 24) * TAU);
    K.turn([x, y, 0.42], 'z', [[0.44, 0], [0.42, 0.12, TRIM], [0.33, 0.1, TRIM], [0.31, 0, SEA[3]]], { sides: 9, stuff: S });
    pane(G, Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 9) * TAU) * 0.31, y + Math.sin((i / 9) * TAU) * 0.31]), 0.45, k % 2 ? GLASS.gold : GLASS.red, 0);
  }
  // Half the width of a petal `r` out from the middle.
  const PETAL = [[1.05, 0.02], [1.2, 0.09], [1.6, 0.24], [2.0, 0.4], [2.35, 0.5], [2.65, 0.47], [2.88, 0.3], [2.98, 0.02]];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const side = (i, s) => {
      const [r, w] = PETAL[i];
      return on(Math.hypot(r, w), a + s * Math.atan2(w, r));
    };
    const next = (i, s) => {
      const [r, w] = PETAL[i];
      return on(Math.hypot(r, w), a + TAU / 12 + s * Math.atan2(w, r));
    };
    // The stone between this petal and the next, with the sides that are seen through them.
    K.next();
    for (let i = 0; i < PETAL.length - 1; i++) {
      const [p, q, u, v] = [side(i, 1), side(i + 1, 1), next(i + 1, -1), next(i, -1)];
      K.face([[...p, 0.56], [...v, 0.56], [...u, 0.56], [...q, 0.56]], [0, 0, 1], shade(SEA[k % 4], 1.1), { stuff: S });
      const mid = on((PETAL[i][0] + PETAL[i + 1][0]) / 2, a);
      for (const [m, n, c] of [[p, q, mid], [v, u, on((PETAL[i][0] + PETAL[i + 1][0]) / 2, a + TAU / 12)]]) K.face([[...m, 0.56], [...n, 0.56], [...n, -0.2], [...m, -0.2]], [c[0] - (m[0] + n[0]) / 2, c[1] - (m[1] + n[1]) / 2, 0], SEA[3], { stuff: S });
    }
    const ring = [...PETAL.map((_, i) => side(i, 1)), ...PETAL.map((_, i) => side(PETAL.length - 1 - i, -1))];
    K.line([...ring, ring[0]].map(([x, y]) => [x, y, 0.57]), 0.06, TRIM, { sides: 4, stuff: S, ends: false });
    // Two petals are gone, and the sky is in them.
    if (k === 7) continue;
    const tone = [GLASS.green, GLASS.blue, GLASS.violet][k % 3];
    for (let i = 0; i < PETAL.length - 1; i++) {
      if (k === 8 && i > 2) continue;
      const m = [on(PETAL[i][0], a), on(PETAL[i + 1][0], a)];
      for (const s of [-1, 1]) {
        const P = [m[0], side(i, s), side(i + 1, s), m[1]];
        K.face(P.map((p) => [...p, -0.03]), [0, 0, 1], LEAD, { stuff: SKIN.IRON });
        pane(G, P, -0.01, i > 4 ? GLASS.pale : shade(tone, (s > 0 ? 1 : 0.84) * (i % 2 ? 1 : 0.9)), 0.022);
      }
    }
  }
  K.turn([0, Y, -0.2], 'z', [[1.12, 0.76], [1.12, 0.94, SEA[1]], [1.0, 1.0, TRIM], [0.86, 0.9, TRIM], [0.84, 0.3, SEA[3]]], { sides: 20, stuff: S });
  roundel(K, G, 'bell', 0, Y, 0.86, 0.12);
  // The spandrels beside it, half their diamonds still in the leads, and the stone that edges them.
  archRing(K, arch(R - 0.42, 3, 11), 0.42, -0.3, 0.45, SEA.map((c) => shade(c, 0.96)), {});
  const head = arch(R - 0.42, 1, 10);
  for (let j = 0; j < 22; j++) for (let i = -10; i <= 10; i++) {
    const [x, y] = [(i + (j % 2) / 2) * 0.62, 6.9 + j * 0.42];
    const P = clip([[x - 0.31, y], [x, y - 0.42], [x + 0.31, y], [x, y + 0.42]], head);
    if (!P || Math.hypot(x, y - Y) < 4.7 || vnoise(x * 1.3 + 30, y * 1.3, seed) < 0.4) continue;
    K.face(P.map((p) => [...p, -0.03]), [0, 0, 1], LEAD, { stuff: SKIN.IRON });
    pane(G, P, -0.01, shade(hash3(i, j, 1, seed) > 0.5 ? GLASS.green : GLASS.deep, 0.84 + hash3(i, j, 2, seed) * 0.24), 0.035);
  }
  // Under it the four lights: a transom, mullions snapped off short with their other ends still hanging, glass in the corners.
  for (let k = 0; k < 4; k++) {
    const [a, b] = [-R + k * 3.3, -R + (k + 1) * 3.3];
    const y = 6.24 - (k === 0 || k === 3 ? 0.36 : 0);
    K.box(a, y, -0.3, b, y + 0.86, 0.45, SEA[k], { stuff: S, skip: 'zxX', keep: true });
    K.bar([a, y + 0.06, 0.48], [b, y + 0.06, 0.48], 0.14, 0.14, TRIM, { stuff: S, skip: 'nf' });
    K.bar([a, y + 0.84, 0.48], [b, y + 0.84, 0.48], 0.18, 0.12, TRIM, { stuff: S, skip: 'nf' });
    // What is left of its pointed head: a cusp in each corner.
    for (const [x, s] of [[a, 1], [b, -1]]) {
      const w = 0.7 + hash3(k, s, 3, seed) * 0.6;
      cut(K, [[0.2, 0], [w, 0], [0.5, -0.36], [0.2, -0.9]], (p, q, d) => [x + s * p, y + q, d], -0.2, 0.3, shade(SEA[1], 1.08), { stuff: S });
      // Glass the leads still hold in its corners.
      for (const [high, P] of [[1, [[0.24, y], [0.24, y - 1.0 - hash3(k, s, 4, seed) * 1.3], [0.7 + w * 0.9, y]]], [0, [[0.24, 0.1], [0.6 + w * 0.4, 0.1], [0.24, 0.8 + hash3(k, s, 5, seed) * 1.6]]]]) {
        const Q = P.map(([p, q]) => [x + s * p, q]);
        const field = s > 0 ? Q : Q.reverse();
        for (let j = 0; j < 14; j++) for (let i = 0; i < 6; i++) {
          const [px, py] = [x + s * (0.1 + (i + (j % 2) / 2) * 0.4), high ? y - j * 0.27 : 0.1 + j * 0.27];
          const D = clip([[px - 0.2, py], [px, py - 0.27], [px + 0.2, py], [px, py + 0.27]], field);
          if (!D) continue;
          K.face(D.map((p) => [...p, -0.03]), [0, 0, 1], LEAD, { stuff: SKIN.IRON });
          pane(G, D, -0.01, i ? [GLASS.blue, GLASS.green, GLASS.deep, GLASS.violet][Math.floor(hash3(k * 9 + i, j, s + high * 3, seed) * 4)] : j % 2 ? GLASS.gold : GLASS.red, 0.026);
        }
      }
    }
    if (!k) continue;
    const [up, down] = [[3.15, 1.65, 4.05][k - 1], [1.35, 0.6, 1.8][k - 1]];
    const broken = (h, z, seedling) => ngon(8, 0.3, h, { rz: 0.46, x: a, z: 0.12, spin: 0.5 }).map(([p, q, w], i) => [p, q + z * hash3(i, k, seedling, 856) * 0.7, w]);
    loft(K, [ngon(8, 0.36, 0, { rz: 0.52, x: a, z: 0.12, spin: 0.5 }), ngon(8, 0.3, 0.3, { rz: 0.46, x: a, z: 0.12, spin: 0.5 }), ngon(8, 0.3, up * 0.55, { rz: 0.46, x: a, z: 0.12, spin: 0.5 }), broken(up, 1, 1)], (q, j) => shade(SEA[(q + k) % 4], j % 2 ? 1.1 : 0.98), { stuff: S });
    loft(K, [broken(y - down, -1, 2), ngon(8, 0.3, y + 0.1, { rz: 0.46, x: a, z: 0.12, spin: 0.5 })], (q, j) => shade(SEA[k], j % 2 ? 1.1 : 0.98), { stuff: S, ends: 'a' });
    crust(K, roundAt([a, 0, 0.12], 0.36, 0.3, up * 0.6, 0, Math.PI), 7, 0.07, seed + k);
    tuft(K, [a, 0, 0.5], { n: 6, len: 0.7, w: 0.12, seed: seed + k, from: 0, to: 3.14 });
  }
  // Weed in the joints of the wall, thickest where the tide stood.
  for (let k = 0; k < 40; k++) {
    const s = k % 2 ? 1 : -1;
    const x = s * (8.8 + hash3(k, seed, 3, 857) * 6);
    const y = k < 22 ? 0.8 + hash3(k, seed, 4, 857) * 2.4 : Math.min(top(x) - 0.4, 4 + hash3(k, seed, 4, 857) * 9);
    const on = [9.9, 13.2].some((b) => Math.abs(Math.abs(x) - b) < 0.62) ? 1.08 : 0.5;
    if (Math.abs(Math.abs(x) - 11.55) < 1.1 && y > 3) continue;
    weed(K, [x, y, on], { n: k < 22 ? 7 : 4, len: k < 22 ? 0.9 : 1.6, w: 0.17, wide: k < 22 ? 1.2 : 0.6, seed: seed * 5 + k });
  }
  for (let k = 0; k < 14; k++) {
    const x = (k - 6.5) * 2.1;
    if (Math.abs(x) > R + 1.4) tuft(K, [x, 0, 0.62], { n: 5, len: 0.8, w: 0.13, seed: seed + k, from: 0.1, to: 3.04 });
    const [px, py] = [x * 0.98, Math.abs(x) > 7 ? 4 + hash3(k, seed, 1, 857) * 5 : 7.05];
    weed(K, [px, py, 0.62], { n: 5, len: 0.9 + hash3(k, seed, 2, 857) * 1.2, w: 0.14, wide: 0.8, seed: seed * 3 + k });
  }
  return done();
}

/* ------------------------------------------------------------ the church ------------------------------------------------------------ */

/**
 * A pier of the nave: eight shafts bound round a core, on a moulded base, the tide's crust round its waist, and at its
 * head the leaves it was carved with and the ribs that sprang from them. `ribs`: [angle, metres still standing].
 */
export function buildPier(seed = 1, tall = 62, ribs = [[0, 5], [1.57, 3], [3.14, 2], [4.71, 3]], broken = false) {
  const [K, , done] = pair(seed);
  const U = 0.125;
  const top = tall * U;
  const r = (a, b = 0) => hash3(a, b, seed, 850);
  /** Stone, greener the nearer it is to the floor. */
  const stone = (k, y, up = 1) => shade(mix(pick(SEA, k, seed), 0x4f6d50, Math.max(0, 0.75 - y * 0.26)), up);
  // The base: three steps of an eight-sided plinth, and the roll its shafts stand on.
  const oct = (R, y) => ngon(8, R / Math.cos(Math.PI / 8), y, { spin: 0.5 });
  loft(K, [oct(1.83, 0), oct(1.83, 0.42), oct(1.76, 0.5), oct(1.66, 0.52), oct(1.66, 0.74), oct(1.58, 0.8), oct(1.56, 0.82)], (k, j) => stone(j + k, k * 0.1, k === 1 || k === 4 ? 1.16 : 1), { ends: 'b' });
  K.turn([0, 0.82, 0], 'y', [[1.54, 0], [1.6, 0.08, TRIM], [1.6, 0.18, TRIM], [1.46, 0.26, TRIM], [1.42, 0.31, SEA[0]]], { sides: 24, stuff: SKIN.STONE });
  // Core and shafts, drum on drum; the last ones of a broken pier end each at its own height.
  const y0 = 1.13;
  const end = broken ? top - 2.2 : top;
  K.turn([0, y0, 0], 'y', [[1.1, 0], [1.1, end - y0, (j) => shade(SEA[3], 0.72 + (j % 3) * 0.05)]], { sides: 16, stuff: SKIN.STONE, smooth: false });
  const lay = (a, b) => {
    const n = Math.max(1, Math.round((b - a) / 0.92));
    return Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n + 0.006, a + ((b - a) * (k + 1)) / n - 0.006]);
  };
  const bands = [3.5, 6.25].filter((y) => y < end - 0.4);
  const stops = [y0, ...bands.flatMap((y) => [y, y + 0.375]), end];
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const c = [Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2];
    const o = { sides: 7, stuff: SKIN.STONE, from: s / 8 - 0.34, to: s / 8 + 0.34 };
    for (let q = 0; q < stops.length; q += 2) for (const [p, y] of lay(stops[q], stops[q + 1])) K.turn([c[0], p, c[2]], 'y', [[0.36, 0], [0.36, y - p, stone(s * 7 + Math.round(p * 5), p)]], o);
    if (broken) {
      const h = 0.25 + r(s, 1) * 0.95;
      loft(K, [ngon(8, 0.36, end, { x: c[0], z: c[2] }), ngon(8, 0.35, end + h, { x: c[0], z: c[2] }).map(([x, y, z], k) => [x, y + (r(s * 9 + k, 2) - 0.5) * 0.34 - (c[0] * x + c[2] * z) * 0.05, z])], stone(s + 60, end));
    }
  }
  if (broken) loft(K, [ngon(10, 1.1, end - 0.05), ngon(10, 1.0, end + 0.5).map(([x, y, z], k) => [x, y + (r(k, 3) - 0.3) * 0.7, z]), ngon(10, 0.4, end + 0.75, { x: 0.2 })], (k, j) => shade(SEA[(j + k) % 4], 0.84));
  // Rings of stone that bind them.
  for (const y of bands) K.turn([0, y, 0], 'y', [[1.46, 0], [1.6, 0.05, SEA[1]], [1.6, 0.13, TRIM], [1.52, 0.17, SEA[0]], [1.52, 0.22, SEA[0]], [1.6, 0.26, SEA[1]], [1.6, 0.34, TRIM], [1.46, 0.385, SEA[2]]], { sides: 20, stuff: SKIN.STONE });
  if (!broken) {
    // The capital: two tiers of leaves that curl over under an eight-sided slab.
    K.turn([0, top, 0], 'y', [[1.5, -0.1], [1.6, -0.03, TRIM], [1.5, 0.05, TRIM], [1.26, 0.1, SEA[3]], [1.3, 0.5, SEA[3]], [1.55, 0.86, SEA[3]]], { sides: 20, stuff: SKIN.STONE });
    for (let k = 0; k < 28; k++) {
      const up = k >= 14;
      const a = ((k + (up ? 0.5 : 0)) / 14) * TAU;
      const f = [Math.cos(a), 0, Math.sin(a)];
      const p = (R, y) => [f[0] * R, top + y, f[2] * R];
      const h = up ? 0.34 : 0.04;
      strand(K, [p(1.3, h), p(1.36, h + 0.2), p(1.5, h + 0.38), p(1.72, h + 0.45), p(1.78, h + 0.34), p(1.68, h + 0.27)], 0.5, up ? TRIM : shade(TRIM, 0.9), go(f, [0, 1, 0], -0.35), { back: false, stuff: SKIN.STONE, tip: 0.5 });
      strand(K, [p(1.5, h + 0.38), p(1.72, h + 0.455), p(1.785, h + 0.34)], 0.36, shade(TRIM, 1.06), go(f, [0, 1, 0], 1.2), { back: false, stuff: SKIN.STONE, tip: 0.6 });
    }
    loft(K, [oct(1.66, top + 0.86), oct(1.8, top + 0.94), oct(1.8, top + 1.06), oct(1.74, top + 1.125)], (k, j) => shade(TRIM, 0.96 + ((j + k) % 3) * 0.05), { ends: 'b' });
  }
  // The ribs: moulded stones, each with its joint, as far along their arch as they still stand.
  if (!broken) for (const [a, metres] of ribs) {
    const [f, s] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const at = (k) => {
      const q = (k / 62) * 1.45;
      const n = unit([Math.cos(q) * 0.5 + 0.5, Math.sin(q), 0]);
      return { p: go(go([0, 0, 0], f, (9 + 34 * (1 - Math.cos(q))) * U), [0, 1, 0], top + (8 + 40 * Math.sin(q)) * U), n: go(go([0, 0, 0], f, -Math.sin(q) * 0.86), [0, 1, 0], Math.max(0.5, Math.cos(q))) };
    };
    // Its section: a flat back, sides that draw in, a roll along the edge that is seen from below.
    const cut4 = [[0.5, 0.55], [0.5, 0.05], [0.4, -0.1], [0.4, -0.3], [0.22, -0.42], [0.13, -0.62], [-0.13, -0.62], [-0.22, -0.42], [-0.4, -0.3], [-0.4, -0.1], [-0.5, 0.05], [-0.5, 0.55]];
    const long = metres / U;
    const n = Math.max(1, Math.round(long / 8));
    for (let k = 0; k < n; k++) {
      const ring = (q, last) => {
        const { p, n: up } = at(q);
        const g = unit(up);
        const t = unit(cross(s, g));
        return cut4.map(([w, h], i) => go(go(go(p, s, w), g, h), t, last ? (r(i + k * 13, Math.round(a * 10) + 4) - 0.5) * 0.5 - h * 0.3 : 0));
      };
      const e = (long * (k + 1)) / n;
      loft(K, [ring((long * k) / n + 0.1, false), ring(e - 0.1, k === n - 1)], (q, j) => shade(pick(SEA, k + Math.round(a * 7), seed), [1, 0.94, 0.86, 1, 0.9, 1.14, 1.14, 1.14, 0.9, 1, 0.86, 0.94][j]), { ends: k === n - 1 ? 'b' : '', sharp: 0.7 });
      if (hash3(k, Math.round(a * 9), seed, 851) > 0.35) {
        const { p } = at((long * (k + 0.5)) / n);
        const w = hash3(k, Math.round(a * 9), seed, 852) > 0.5 ? 1 : -1;
        weed(K, go(go(p, s, w * 0.42), [0, 1, 0], -0.1), { n: 4, len: 0.9 + r(k, 6) * 0.9, w: 0.13, wide: 0.5, side: f, out: go([0, 0, 0], s, w), seed: seed * 7 + k + Math.round(a * 10), back: true });
      }
    }
  }
  // What the tide left: weed round the foot of it, barnacles at its waist.
  for (let k = 0; k < 8; k++) {
    const a = ((k + r(k, 7) * 0.6) / 8) * TAU;
    tuft(K, [Math.cos(a) * 1.72, 0.5 * (k % 2), Math.sin(a) * 1.72], { n: 6, len: 0.6 + r(k, 8) * 0.5, w: 0.13, seed: seed * 9 + k, from: a - 1.3, to: a + 1.3 });
    moss(K, [Math.cos(a + 0.3) * 1.62, 0.8, Math.sin(a + 0.3) * 1.62], [0.3 + r(k, 12) * 0.2, 0.26], seed * 5 + k, 0.1);
    weed(K, [Math.cos(a + 0.36) * 1.66, 0.8, Math.sin(a + 0.36) * 1.66], { n: 5, len: 0.6, w: 0.14, wide: 0.7, side: [-Math.sin(a + 0.36), 0, Math.cos(a + 0.36)], out: [Math.cos(a + 0.36), 0, Math.sin(a + 0.36)], off: 0.1, seed: seed * 17 + k });
    const b = (Math.round(r(k, 9) * 7) / 8) * TAU;
    crust(K, (u, v) => {
      const q = b + (u - 0.5) * 1.9;
      const n = [Math.cos(q), 0.1, Math.sin(q)];
      return [[Math.cos(b) * 1.2 + n[0] * 0.355, 1.2 + (u + v) * 0.6 * (0.5 + r(k, 10)), Math.sin(b) * 1.2 + n[2] * 0.355], n];
    }, broken ? 6 : 5, 0.07, seed * 11 + k);
    weed(K, [Math.cos(b + 0.39) * 1.34, 2.3 + r(k, 11) * 0.8, Math.sin(b + 0.39) * 1.34], { n: 3, len: 0.7, w: 0.12, wide: 0.2, side: [-Math.sin(b + 0.39), 0, Math.cos(b + 0.39)], out: [Math.cos(b + 0.39), 0, Math.sin(b + 0.39)], off: 0.06, seed: seed * 13 + k });
  }
  return done();
}

/** The door of the church, at the end of the tunnel: a pointed arch in stepped orders, a saint on each side, its gable broken. `half` the opening, metres. */
export function buildPortal(half, seed = 1) {
  const [K, G, done] = pair(seed);
  const S = SKIN.STONE;
  const spring = 3.64;
  const arch = (r, jamb = 5, n = 10) => gothicPath(half + r, spring, 1.2, { jamb, n });
  const peak = spring + apex(half + 1.68, 1.2);
  const [H, out] = [peak + 4.7, half + 4.2];
  const slope = (x) => H - 0.8 - Math.abs(x) * 1.18 - (x > 0 ? Math.max(0, vnoise(x * 0.72 + 30, 2, seed) * 3.7 - 0.8) : 0);
  const wall = (x) => 6.0 + vnoise(x * 0.86 + 50, 7, seed) * 2.8;
  laid(K, {
    x0: -out, x1: out, h: H, z0: -0.7, z1: 0.66, row: 0.95, long: 1.75, seed, back: true,
    edge: (y0, y1) => Math.max(0, gothic(half + 1.1, y1 - spring, 1.2)),
    top: (x) => Math.max(slope(x) + 0.6, wall(x)), trim: [[-(H - 0.8) / 1.18, 0], [(H - 0.8) / 1.18, 0], [0, H - 0.8]], free: wall,
  });
  // Seen from both sides: the orders, the wheel and the weed are there front and back.
  for (const back of [0, 1]) K.in([0, 0, 0], back * Math.PI, () => {
    const m = back ? -1 : 1;
    [[1.26, 1.12, 1.12], [0.84, 0.91, 0.88], [0.42, 0.7, 1.08], [0, 0.49, 0.94]].forEach(([r, z, up], k) => {
      const at = archRing(K, arch(r), 0.42, k % 3 ? z - 0.24 : 0, z, SEA.map((c) => shade(c, up)), { proud: k === 2 ? 0.05 : 0 });
      if (!k) at.forEach(({ at: [x, y] }, i) => {
        if (y < spring || i % 2) return;
        const q = [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]].map(([a, b]) => [x + a, y + b, z]);
        K.next();
        q.forEach((p, j) => K.face([p, q[(j + 1) % 4], [x, y, z + 0.17]], sub(lerp3(p, q[(j + 1) % 4], 0.5), [x, y, z - 0.1]), TRIM, { stuff: S }));
      });
      if (k === 1 || k === 3) K.line(arch(r + 0.39, 1, 10).filter(([, y]) => y >= spring).map(([x, y]) => [x, y, z + 0.02]), 0.11, (t) => shade(TRIM, 0.92 + (Math.floor(t * 20) % 2) * 0.1), { sides: 6, stuff: S });
      if (k < 3) for (const s of [-1, 1]) shaft(K, s * (half + r - 0.02), z - 0.12, 0, spring + 0.1, 0.15, TRIM, { rings: 1, sides: 8 });
    });
    // A small wheel of glass in the gable.
    const c = [0, peak + 1.4, 0.72];
    K.turn(c, 'z', [[1.12, 0], [1.12, 0.16, SEA[1]], [1.0, 0.24, TRIM], [0.86, 0.16, TRIM], [0.84, 0.02, SEA[3]]], { sides: 18, stuff: S });
    K.disc([0, c[1], 0.735], 'z', 0.88, LEAD, { sides: 18, stuff: SKIN.IRON });
    G.in([0, 0, 0], back * Math.PI, () => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const on = (r, q) => [Math.cos(q) * r, c[1] + Math.sin(q) * r];
        for (const s of [-1, 1]) pane(G, [on(0.36, a), on(0.84, a), on(0.84, a + s * 0.42), on(0.36, a + s * 0.4)], 0.75, shade(GLASS.green, s > 0 ? 1 : 0.8));
        pane(G, [on(0.18, a - 0.5), on(0.33, a - 0.5), on(0.33, a + 0.5), on(0.18, a + 0.5)], 0.75, GLASS.blue, 0.014);
        K.bar([...on(0.34, a + 0.524), 0.86], [...on(0.86, a + 0.524), 0.86], 0.08, 0.14, TRIM, { stuff: S, up: [0, 0, 1], skip: 'nfd' });
      }
      pane(G, Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU) * 0.15, c[1] + Math.sin((k / 8) * TAU) * 0.15]), 0.75, GLASS.pale, 0);
    });
    for (let k = 0; k < 5; k++) {
      const x = (k - 2) * (half * 0.5) + 0.4;
      const y = slope(x * m);
      if (y > peak - 1 || Math.abs(x) > half + 1.9) weed(K, [x, Math.abs(x) > half + 1.9 ? wall(x * m) - 0.6 : peak + 0.6 - Math.abs(x) * 0.7, Math.abs(x) > half + 1.9 ? 0.76 : 1.16], { n: 5, len: 1.4, w: 0.14, wide: 0.9, seed: seed * 7 + k + back * 9 });
    }
    for (const s of [-1, 1]) {
      weed(K, [s * (half + 3.4), wall(s * m * (half + 3.4)) - 0.5, 0.76], { n: 6, len: 1.8, w: 0.15, wide: 1.2, seed: seed + s * 3 + back });
      crust(K, (a, b) => [[s * (half + 0.2 + a * 1.4), 0.5 + b * 1.1, 1.13], [0, 0, 1]], 9, 0.07, seed + s + back * 5);
      for (let k = 0; k < 4; k++) tuft(K, [s * (half + 0.4 + k * 1.1), 0, k ? 0.9 : 1.2], { n: 5, len: 0.7, w: 0.12, seed: seed * 5 + k + s * 4 + back * 9, from: 0.1, to: 3.04 });
    }
  });
  // The gable's coping with its crockets, whole down one side and torn off the other.
  const [foot, tip] = [[-(H - 0.8 - wall(-half - 2)) / 1.18, wall(-half - 2), 0], [0, H - 0.8, 0]];
  const n = 7;
  for (let k = 0; k < n + 2; k++) {
    const down = k >= n;
    const [a, b] = down ? [lerp3([-foot[0], foot[1], 0], tip, 1 - (k - n) / n), lerp3([-foot[0], foot[1], 0], tip, 1 - (k - n + 1) / n)].map(([x, y, z]) => [x, y, z]) : [lerp3(foot, tip, k / n), lerp3(foot, tip, (k + 1) / n)];
    if (down && slope(b[0]) < b[1] - 0.7) break;
    K.bar(lerp3(a, b, 0.01), lerp3(a, b, 0.99), 1.6, 0.3, shade(TRIM, 0.94 + (k % 3) * 0.05), { stuff: S, up: [down ? 0.76 : -0.76, 0.64, 0] });
    const m = go(lerp3(a, b, 0.5), [down ? 0.76 : -0.76, 0.64, 0], 0.16);
    // A bud on each length of it, front and back.
    for (const z of [-0.52, 0.52]) K.turn([m[0], m[1], z], [down ? 0.6 : -0.6, 0.8, 0], [[0.13, 0], [0.09, 0.1, TRIM], [0.24, 0.24, TRIM], [0.26, 0.32, TRIM], [0.1, 0.4, TRIM], [0, 0.5, TRIM]], { sides: 6, stuff: S });
  }
  K.turn([0, H - 0.86, 0], 'y', [[0.36, 0], [0.3, 0.3, TRIM], [0.42, 0.42, TRIM], [0.2, 0.56, TRIM], [0.24, 0.8, SEA[1]], [0.1, 0.86, SEA[1]]], { sides: 8, stuff: S });
  for (const s of [-1, 1]) both(K, G, [s * (half + 2.94), 0, 1.36], 0, () => effigy(K, G, 4.4, s > 0 ? 'net' : 'lamp', seed + (s > 0 ? 1 : 0)));
  return done();
}

/** A robed saint in worn stone, `h` tall from its plinth to its hood, facing +z: `bears` a sword, a bell, a net or a lamp. */
function effigy(K, G, h, bears, seed) {
  const u = h / 36;
  const [stone, fold, pale] = [pick(SEA, 1, seed), shade(pick(SEA, 1, seed), 0.8), shade(TRIM, 1.02)];
  const p = (x, y, z) => [x * u, y * u, z * u];
  loft(K, [ngon(8, 7.4 * u, 0, { spin: 0.5 }), ngon(8, 7.4 * u, 1.2 * u, { spin: 0.5 }), ngon(8, 6.6 * u, 1.8 * u, { spin: 0.5 }), ngon(8, 6.6 * u, 2.6 * u, { spin: 0.5 })], (k, j) => shade(pick(SEA, j + k, seed + 3), k ? 1.1 : 0.94));
  // The robe, in folds that open toward its hem.
  const N = 18;
  const ring = ([rx, rz, y, deep, z = 0]) => Array.from({ length: N }, (_, k) => {
    const a = (k / N) * TAU;
    const q = 1 + (k % 2 ? -deep : deep * 0.4) + Math.sin(k * 2.7 + seed) * deep * 0.3;
    return p(Math.cos(a) * rx * q, y + (y < 3.4 ? Math.sin(k * 1.9 + seed) * 0.12 : 0), Math.sin(a) * rz * q + z);
  });
  loft(K, [[5.9, 5.3, 2.6, 0.16, 0.3], [5.3, 4.6, 9, 0.14], [4.6, 3.7, 17, 0.1], [4.7, 3.4, 23, 0.06], [4.3, 3.0, 26.6, 0.03], [2.3, 2.0, 29, 0]].map(ring), (k, j) => (j % 2 ? stone : fold), { ends: '', sharp: 0.96 });
  // A mantle over its shoulders, open in front, and the hood it runs up into.
  const open = { from: 0.37, to: 1.13, stuff: SKIN.STONE, sides: 14 };
  K.turn(p(0, 0, -0.2), 'y', [[7.2, 3.2], [6.7, 12, (j) => (j % 2 ? stone : fold)], [6.4, 21, (j) => (j % 2 ? stone : shade(fold, 1.06))], [5.3, 26.4, stone], [3.1, 29, stone], [3.0, 32, shade(stone, 1.04)], [2.4, 34.8, shade(stone, 1.04)], [0.9, 36, shade(stone, 1.06)]].map(([a, b, c]) => [a * u, b * u, c]), { ...open, squash: 0.8 });
  // The face in it: brow, nose, closed eyes, a grave mouth.
  K.orb(p(0, 31.9, 0.7), [2.0 * u, 2.75 * u, 2.0 * u], pale, { rows: 7, sides: 10, stuff: SKIN.STONE });
  K.of(SKIN.STONE);
  K.bar(p(0, 32.6, 2.55), p(0, 31.2, 3.05), 0.62 * u, 0.5 * u, shade(pale, 1.05));
  for (const s of [-1, 1]) {
    K.bar(p(s * 0.3, 32.75, 2.62), p(s * 1.4, 32.65, 2.15), 0.34 * u, 0.36 * u, pale);
    K.bar(p(s * 0.45, 32.2, 2.66), p(s * 1.15, 32.15, 2.32), 0.16 * u, 0.24 * u, shade(stone, 0.5));
  }
  K.bar(p(-0.6, 30.3, 2.5), p(0.6, 30.3, 2.5), 0.24 * u, 0.2 * u, shade(stone, 0.55));
  K.of();
  // The halo, gilded still, with its rays.
  K.turn(p(0, 32.6, -2.7), 'z', [[4.7, 0], [5.6, 0, GILT], [5.6, 0.5, GILT], [4.7, 0.5, GILT], [4.7, 0, shade(GILT, 0.7)]].map(([a, b, c]) => [a * u, b * u, c]), { sides: 18, stuff: SKIN.BRASS });
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    const q = (b, R) => p(Math.cos(b) * R, 32.6 + Math.sin(b) * R, -2.3);
    K.next();
    K.face([q(a - 0.12, 4.7), q(a + 0.12, 4.7), q(a, 3.2)], [0, 0, 1], shade(GILT, 0.9 + (k % 2) * 0.16), { stuff: SKIN.BRASS });
  }
  // Wide sleeves, and hands closed on what it bears.
  for (const s of [-1, 1]) {
    K.line([p(s * 4.2, 26, 0), p(s * 5.7, 21.5, 0.8), p(s * 4.9, 18.2, 3.1), p(s * 2.2, 17.8, 4.9)], (t) => (2.0 + Math.sin(t * 3) * 0.5) * u, (t, j) => (j % 2 ? stone : fold), { sides: 8, stuff: SKIN.STONE });
    strand(K, [p(s * 3.4, 17.6, 4.9), p(s * 3.9, 14.6, 4.7), p(s * 4.1, 11.6, 4.9)], 2.9 * u, fold, [s * 0.4, 0, 1], { stuff: SKIN.STONE, tip: 0.5 });
    K.orb(p(s * 1.1, 17.9, 5.7), [1.1 * u, 1.25 * u, 1.1 * u], pale, { rows: 5, sides: 7, stuff: SKIN.STONE });
  }
  if (bears === 'sword') K.in(p(0, 20.6, 6.7), { roll: Math.PI }, () => sword(K, { len: 17.4 * u, blade: mix(IRON, 0x8fa39c, 0.5), hilt: GILT, grip: 0x3a2c22, wide: 1.7 * u }));
  if (bears === 'lamp') both(K, G, [0, 0, 0], 0, () => shipLamp(K, G, p(0, 24.6, 6.6), 6.6 * u, GREEN));
  if (bears === 'bell') {
    K.rod(p(-2.2, 18.2, 6.6), p(2.2, 18.2, 6.6), 0.4 * u, WET[0], { sides: 6, stuff: SKIN.WOOD });
    bell(K, p(0, 17, 6.6), 0.42 * u, { seed });
  }
  if (bears === 'net') {
    // A net gathered in its hands, the catch still in it.
    const at = (a, b) => {
      const R = [0.5, 1.6, 2.5, 2.2, 0.2][b];
      return p(Math.cos((a / 7) * TAU) * R, 18.6 - b * 2.5, 6.8 + Math.sin((a / 7) * TAU) * R * 0.7);
    };
    for (let k = 0; k < 7; k++) for (const s of [0, 1]) K.line([0, 1, 2, 3, 4].map((b) => at(k + (s ? 1 : -1) * (b % 2) * 0.5, b)), 0.16 * u, LINE, { sides: 3, ends: false });
    for (let k = 0; k < 4; k++) K.orb(p([0.4, -0.7, 0.2, -0.2][k], 15 - k * 1.7, 6.9 + (k % 2) * 0.4), [1.5 * u, 0.7 * u, 0.6 * u], [0x8fb0a8, 0xa8b8a0][k % 2], { rows: 4, sides: 6, stuff: SKIN.BARE });
  }
  crust(K, (a, b) => {
    const q = 0.4 + a * 2.4;
    return [p(Math.cos(q) * 5.7, 3 + b * 5, Math.sin(q) * 5.0), [Math.cos(q), 0.1, Math.sin(q)]];
  }, 14, 0.6 * u, seed);
  weed(K, p(4.6, 25, 2.6), { n: 4, len: 9 * u, w: 1.0 * u, wide: 3 * u, out: [0.5, 0, 0.9], seed });
  weed(K, p(-4.4, 14, 4.2), { n: 3, len: 7 * u, w: 1.0 * u, wide: 2.6 * u, out: [-0.4, 0, 0.9], seed: seed + 5 });
}

/** A saint for a niche of the nave, five metres tall, in its canopy of tracery. Its back to -z. */
export function buildSaint(seed = 1) {
  const [K, G, done] = pair(seed);
  // The niche behind it, laid up in courses.
  K.box(-1.14, 0, -0.95, 1.14, 0.3, 0.42, SEA[3], { stuff: SKIN.STONE, skip: 'z' });
  K.stones([-1.0, 0.3, -0.6], [2.0, 0, 0], [0, 4.0, 0], SEA.map((c) => shade(c, 0.8)), { row: 0.5, long: 0.8, out: 0.02, mortar: JOINT, seed });
  for (const s of [-1, 1]) K.stones(s > 0 ? [1.02, 0.3, -0.6] : [-1.02, 0.3, -0.95], [0, 0, s * -0.35], [0, 3.9, 0], SEA, { row: 0.5, long: 0.5, out: 0.02, mortar: JOINT, seed });
  // Shafts at its sides, pinnacles on them, a gable over it with a pierced head.
  const head = gothicPath(0.86, 3.9, 1.25, { jamb: 1, n: 5, y0: 3.86 });
  archRing(K, head, 0.2, -0.9, -0.3, SEA.map((c) => shade(c, 1.12)), {});
  K.face([[-0.86, 3.86, -0.62], [0.86, 3.86, -0.62], [0, 4.98, -0.62]], [0, 0, 1], shade(SEA[3], 0.62), { stuff: SKIN.STONE });
  for (const s of [-1, 1]) {
    shaft(K, s * 1.02, -0.4, 0.3, 4.22, 0.14, TRIM, { rings: 1 });
    K.turn([s * 1.02, 4.22, -0.42], 'y', [[0.24, 0], [0.24, 0.42, SEA[1]], [0.3, 0.46, TRIM], [0.3, 0.52, TRIM], [0, 1.34, SEA[2]]], { sides: 4, spin: 0.125, smooth: false, stuff: SKIN.STONE });
    // The gable's edge, with its crockets.
    const [a, b] = [[s * 1.12, 4.3, -0.5], [0, 5.52, -0.5]];
    K.bar(a, b, 0.44, 0.16, TRIM, { stuff: SKIN.STONE, up: [s * 0.7, 0.7, 0] });
    for (let k = 1; k < 4; k++) K.orb(go(lerp3(a, b, k / 4), [s * 0.7, 0.7, 0], 0.13), [0.09, 0.11, 0.12], shade(TRIM, 1.05), { rows: 4, sides: 6, stuff: SKIN.STONE });
    K.face([[s * 0.98, 4.35, -0.44], [s * 0.35, 4.72, -0.44], [0, 5.42, -0.44]], [0, 0, 1], SEA[1], { stuff: SKIN.STONE });
  }
  K.turn([0, 5.46, -0.48], 'y', [[0.17, 0], [0.13, 0.12, TRIM], [0.24, 0.24, TRIM], [0.08, 0.34, TRIM], [0.05, 0.56, TRIM]], { sides: 6, stuff: SKIN.STONE });
  K.orb([0, 6.1, -0.48], 0.12, GILT, { rows: 5, sides: 8, stuff: SKIN.BRASS });
  both(K, G, [0, 0.3, 0.04], 0, () => effigy(K, G, 3.7, ['sword', 'bell', 'net', 'lamp'][seed % 4], seed));
  for (const [x, z] of [[-0.95, 0.2], [0.98, 0.24], [0.5, -0.4]]) moss(K, [x, 0.3, z], [0.26, 0.2], seed + Math.round(x * 9), 0.08);
  tuft(K, [-1.0, 0.28, 0.2], { n: 6, len: 0.6, w: 0.1, seed });
  tuft(K, [0.96, 0.28, 0.3], { n: 5, len: 0.45, w: 0.1, seed: seed + 3 });
  weed(K, [0.1, 0.3, 0.43], { n: 9, len: 0.34, w: 0.12, wide: 2.1, seed: seed + 2, off: 0.01 });
  weed(K, [-0.95, 4.2, -0.24], { n: 3, len: 0.9, w: 0.1, wide: 0.2, seed: seed + 8 });
  return done();
}

/** A chest tomb, a knight in stone on its lid with a hound at the feet, blind arches down its side. Along x, its good side to +z. */
export function buildTomb(seed = 1) {
  const [K, , done] = pair(seed);
  const S = SKIN.STONE;
  block(K, -2.62, 0, -1.36, 2.62, 0.2, 1.36, SEA[3], { b: 0.05 });
  block(K, -2.42, 0.2, -1.18, 2.42, 0.36, 1.18, SEA[0], { b: 0.06 });
  // The chest: a slab of dark stone, and before it an arcade with a painted shield in each bay.
  K.box(-2.14, 0.36, -0.92, 2.14, 1.44, 0.92, shade(SEA[3], 0.6), { stuff: S, skip: 'yY' });
  const bays = (n, half, frame) => K.in(...frame, () => {
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * half * 2;
      const P = gothicPath(half * 0.7, 0.98, 1.3, { jamb: 1, n: 3, y0: 0.44 });
      archRing(K, P, half * 0.18, -0.05, 0.05, TRIM, { cx: x });
      K.face([[x - half, 1.38, 0.01], [x, 1.38, 0.01], [x, 1.02 + apex(half * 0.88, 1.3), 0.01], [x - half * 0.6, 1.2, 0.01], [x - half, 1.0, 0.01]], [0, 0, 1], SEA[1], { stuff: S });
      K.face([[x + half, 1.38, 0.01], [x, 1.38, 0.01], [x, 1.02 + apex(half * 0.88, 1.3), 0.01], [x + half * 0.6, 1.2, 0.01], [x + half, 1.0, 0.01]], [0, 0, 1], SEA[1], { stuff: S });
      const c = [GILT, VERDI[2], 0x8c3c34][(k + seed) % 3];
      cut(K, [[-0.17, 0.17], [0.17, 0.17], [0.17, -0.02], [0.1, -0.16], [0, -0.25], [-0.1, -0.16], [-0.17, -0.02]], (a, b, d) => [x + a, 0.86 + b, d], -0.04, 0.02, c, { stuff: SKIN.BRASS, back: false });
      cut(K, [[-0.03, 0.17], [0.03, 0.17], [0.03, -0.22], [-0.03, -0.22]], (a, b, d) => [x + a, 0.86 + b, d], 0.02, 0.03, (k + seed) % 3 ? TRIM : 0x8c3c34, { stuff: S, back: false, sides: false });
    }
    for (let k = 0; k <= n; k++) shaft(K, (k - n / 2) * half * 2, 0.03, 0.36, 1.42, 0.05, TRIM, { sides: 6, from: 0, to: 0.5 });
  });
  bays(6, 0.355, [[0, 0, 0.93], 0]);
  bays(6, 0.355, [[0, 0, -0.93], Math.PI]);
  bays(2, 0.45, [[-2.15, 0, 0], -Math.PI / 2]);
  bays(2, 0.45, [[2.15, 0, 0], Math.PI / 2]);
  // The lid, with a hollow under its edge.
  loft(K, [rect(4.4, 1.96, 1.42), rect(4.72, 2.22, 1.54), rect(4.84, 2.32, 1.56), rect(4.84, 2.32, 1.7), rect(4.72, 2.2, 1.76)], (k) => (k === 2 ? TRIM : SEA[1]), { stuff: S });
  // The knight, head to -x on a cushion, hands together.
  K.in([-1.66, 1.76, 0], 0, () => {
    loft(K, [rect(0.6, 0.94, 0, 0.08), rect(0.74, 1.06, 0.1, 0.1), rect(0.6, 0.92, 0.2, 0.1)], shade(TRIM, 0.94), { stuff: S });
    for (const [x, z] of [[-0.36, -0.52], [0.36, -0.52], [-0.36, 0.52], [0.36, 0.52]]) K.orb([x, 0.08, z], 0.07, GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
  });
  K.in([1.66, 2.06, 0], { yaw: Math.PI / 2, pitch: -Math.PI / 2 }, () => {
    figure(K, { h: 3.42, skin: SEA[2], cloth: SEA[1], hands: [[-0.035, 1.2, 0.3], [0.035, 1.2, 0.3]], helm: shade(TRIM, 0.92), belt: GILT, wide: 1.04 });
    // His surcoat's cross.
    K.of(S);
    K.face([[-0.06, 1.95, 0.262], [0.06, 1.95, 0.262], [0.08, 2.72, 0.33], [-0.08, 2.72, 0.33]], [0, 0, 1], TRIM);
    K.face([[-0.27, 2.4, 0.27], [0.27, 2.4, 0.27], [0.27, 2.54, 0.285], [-0.27, 2.54, 0.285]], [0, 0, 1], TRIM);
    K.of();
  });
  K.in([-0.4, 1.94, 0.86], { pitch: -0.95, roll: 0.12 }, () => kite(K, { w: 0.84, h: 1.05, paint: 0x7a302c, rim: GILT, badge: null }));
  K.in([-0.98, 1.83, -0.62], { roll: -Math.PI / 2 }, () => K.in([0, 0, 0], Math.PI / 2, () => sword(K, { len: 2.3, blade: mix(IRON, 0x9aaaa4, 0.45), hilt: GILT, grip: 0x3a2c22, wide: 0.15 })));
  // The hound, its nose on its paws.
  const h = shade(SEA[2], 1.02);
  K.orb([2.06, 1.94, -0.12], [0.22, 0.2, 0.42], h, { rows: 6, sides: 9, stuff: S });
  K.orb([2.06, 1.98, 0.4], [0.15, 0.15, 0.19], shade(h, 1.06), { rows: 5, sides: 8, stuff: S });
  K.bar([2.06, 1.95, 0.5], [2.06, 1.88, 0.76], 0.13, 0.12, h, { stuff: S, to: [0.7, 0.7] });
  for (const s of [-1, 1]) {
    cut(K, [[0, 0], [0.13, -0.04], [0.1, -0.2], [0.02, -0.16]], (a, b, d) => [2.06 + s * (0.13 + d), 2.06 + b, 0.3 + a], 0, 0.035, shade(h, 0.82), { stuff: S });
    K.bar([2.06 + s * 0.13, 1.81, 0.3], [2.06 + s * 0.12, 1.81, 0.8], 0.09, 0.09, h, { stuff: S });
  }
  K.line([[2.06, 1.9, -0.5], [2.2, 1.84, -0.66], [2.28, 1.82, -0.44]], 0.045, h, { sides: 5, stuff: S });
  crust(K, (a, b) => [[1.7 - (seed % 3) * 1.3 + a * 0.9, 1.76, 0.62 + b * 0.46], [0, 1, 0.1]], 9, 0.06, seed);
  crust(K, (a, b) => [[-2.3 + a * 4.6, 0.2, 1.22 + b * 0.12], [0, 1, 0.2]], 10, 0.05, seed + 1);
  weed(K, [-2.0, 1.78, 1.17], { n: 6, len: 1.1, w: 0.12, wide: 0.7, seed });
  weed(K, [1.4, 1.78, 1.17], { n: 4, len: 0.6, w: 0.1, wide: 0.5, seed: seed + 4 });
  weed(K, [0.6, 1.78, -1.17], { n: 4, len: 0.8, w: 0.1, wide: 0.6, side: [-1, 0, 0], out: [0, 0, -1], seed: seed + 6 });
  for (const [x, y, z, a, b] of [[-2.2, 1.76, 0.86, 0.34, 0.24], [1.5, 1.76, -0.9, 0.5, 0.2], [1.2, 1.76, 0.96, 0.4, 0.15], [-1.5, 0.2, 1.24, 0.6, 0.12], [1.1, 0.2, 1.24, 0.8, 0.12], [2.5, 0.2, 0.3, 0.12, 0.7], [-2.5, 0.2, -0.4, 0.12, 0.6], [-0.4, 0.2, -1.24, 0.9, 0.12]]) moss(K, [x, y, z], [a, b], seed + Math.round(x * 9), 0.06);
  for (const x of [-1.9, -0.6, 0.8, 2.0]) tuft(K, [x + (hash3(Math.round(x * 5), seed, 1, 854) - 0.5) * 0.6, 0.1, 1.38], { n: 5, len: 0.42, w: 0.1, seed: seed + Math.round(x * 5), from: 0.2, to: 2.9 });
  return done();
}

/** The organ: ranks of pipes in a carved case, green with the sea, its keys under weed. Ten metres tall, its back to -z. */
export function buildOrgan(seed = 1) {
  const [K, , done] = pair(seed);
  const W = SKIN.WOOD;
  const oak = (k, up = 1) => shade(pick(WET, k, seed), up * (0.94 + hash3(k, seed, 1, 858) * 0.14));
  // The case: a frame of stiles and rails, a pointed panel let into every bay.
  K.box(-4.36, 0, -0.1, 4.36, 3.38, 1.56, shade(WET[1], 0.8), { stuff: W, skip: 'zyY' });
  const front = (n, x0, x1, y0, y1, frame, k0) => K.in(...frame, () => {
    const w = (x1 - x0) / n;
    for (let k = 0; k < n; k++) {
      const [x, h] = [x0 + (k + 0.5) * w, y1 - y0];
      archRing(K, gothicPath(w * 0.34, y0 + h * 0.52, 1.3, { jamb: 1, n: 3, y0: y0 + 0.12 }), 0.07, 0, 0.09, oak(k + k0, 1.24), { cx: x, stuff: W });
      cut(K, [[x - w * 0.3, y0 + 0.12], [x + w * 0.3, y0 + 0.12], [x + w * 0.3, y0 + h * 0.52], [x, y0 + h * 0.74], [x - w * 0.3, y0 + h * 0.52]], (a, b, d) => [a, b, d], 0, 0.03, oak(k + k0 + 9, 0.9), { back: false, sides: false });
      for (const s of [-1, 1]) K.orb([x + s * w * 0.27, y1 - 0.2, 0.05], [0.075, 0.075, 0.04], GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
    }
    for (let k = 0; k <= n; k++) K.box(x0 + k * w - 0.07, y0, 0, x0 + k * w + 0.07, y1, 0.13, oak(k + k0 + 20, 1.1), { stuff: W, skip: 'zyY' });
    for (const y of [y0, y1 - 0.1]) K.box(x0 - 0.07, y, 0, x1 + 0.07, y + 0.12, 0.16, oak(k0 + 30, 1.16), { stuff: W, skip: 'z', keep: true });
  });
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-4.36, -1.9] : [1.9, 4.36];
    front(3, a, b, 0.1, 1.66, [[0, 0, 1.56], 0], 40 + s);
    front(3, a, b, 1.74, 3.3, [[0, 0, 1.56], 0], 80 + s);
    front(2, -0.8, 0.8, 0.1, 1.66, [[s * 4.36, 0, 0.74], (s * Math.PI) / 2], 120 + s);
    front(2, -0.8, 0.8, 1.74, 3.3, [[s * 4.36, 0, 0.74], (s * Math.PI) / 2], 160 + s);
  }
  front(4, -1.82, 1.82, 2.2, 3.3, [[0, 0, 1.56], 0], 200);
  // The console: two rows of keys under a music desk, stops at each side, a board of pedals and the bench.
  for (const [y, z, k] of [[1.17, 2.72, 0], [1.56, 2.32, 1]]) {
    K.box(-1.82, y, 1.6, 1.82, y + 0.28, z, oak(210 + k, 1.05), { stuff: W, skip: 'z', keep: true });
    for (const s of [-1, 1]) K.box(s * 1.72 - 0.1, y + 0.28, 1.6, s * 1.72 + 0.1, y + 0.46, z, oak(212 + k, 1.14), { stuff: W, skip: 'zy', keep: true });
    for (let i = 0; i < 24; i++) {
      const [a, b] = [-1.6 + i * 0.1333, -1.6 + (i + 1) * 0.1333 - 0.008];
      const down = hash3(i, k, seed, 859) > 0.86 ? 0.03 : 0;
      K.box(a, y + 0.28 - down, z - 0.42, b, y + 0.34 - down, z - 0.03, shade(0xd9d3bd, 0.9 + hash3(i, k, 2, 859) * 0.14), { stuff: SKIN.BONE, skip: 'yz' });
      if ([1, 2, 4, 5, 6].includes(i % 7)) K.box(a - 0.035, y + 0.33, z - 0.42, a + 0.035, y + 0.38, z - 0.18, 0x231d1a, { stuff: W, skip: 'yz' });
    }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) K.turn([s * (1.3 + (k % 2) * 0.22), 2.02, 1.62 + Math.floor(k / 2) * 0.17], 'y', [[0.03, 0], [0.03, 0.08, oak(3)], [0.055, 0.1, 0xd9d3bd, SKIN.BONE], [0.04, 0.14, 0xd9d3bd, SKIN.BONE]], { sides: 6, stuff: W });
    K.turn([s * 1.62, 0, 2.6], 'y', [[0.12, 0], [0.12, 0.12, oak(5)], [0.06, 0.2, oak(5)], [0.1, 0.55, oak(6)], [0.06, 0.92, oak(5)], [0.12, 1.02, oak(5)], [0.12, 1.17, oak(5)]], { sides: 8, stuff: W });
    K.box(s * 1.18 - 0.07, 0, 2.76, s * 1.18 + 0.07, 0.68, 3.08, oak(220 + s), { stuff: W, skip: 'yY' });
  }
  K.boards([-1.34, 0.77, 3.13], [2.68, 0, 0], [0, 0, -0.42], 2, 0.08, (k) => oak(230 + k, 1.12), { skip: '' });
  for (let i = 0; i < 13; i++) K.box(-1.3 + i * 0.2, 0.08, 1.7, -1.3 + i * 0.2 + 0.11, 0.14, 2.62, oak(240 + i, i % 2 ? 0.7 : 1.1), { stuff: W, skip: 'yz' });
  K.in([0, 1.96, 1.72], { pitch: -0.24 }, () => K.boards([-0.6, 0, 0], [1.2, 0, 0], [0, 0.62, 0], 3, 0.04, (k) => oak(250 + k, 1.1), {}));
  // The great cornice between case and pipes.
  loft(K, [rect(8.86, 1.8, 3.36, 0, 0, 0.72), rect(9.1, 1.92, 3.46, 0, 0, 0.78), rect(9.1, 1.92, 3.56, 0, 0, 0.78), rect(9.32, 2.04, 3.64, 0, 0, 0.84), rect(9.32, 2.04, 3.77, 0, 0, 0.84)], (k, j) => (k === 1 ? GILT : oak(260 + j, 1.12)), { stuff: W, skip: (k, j) => j === 0 });
  for (let i = 0; i < 30; i++) K.box(-4.46 + i * 0.3, 3.46, 1.74, -4.46 + i * 0.3 + 0.14, 3.57, 1.83, shade(GILT, 0.92 + (i % 3) * 0.08), { stuff: SKIN.BRASS, skip: 'z', keep: true });
  // Pipes: a foot drawn to a point, a dark mouth under a gilded lip, a rim at the top; the metal bare where weed has rubbed it.
  const pipe = (x, z, r, tall, k) => {
    const y = 3.77;
    const foot = 0.78;
    const tone = VERDI[Math.floor(hash3(k, seed, 1, 860) * 4)];
    const bare = (at) => (j) => (hash3(j, k * 5 + at, seed, 863) > 0.7 ? mix(tone, BARE, 0.7) : shade(tone, 0.94 + hash3(j, k, at, 863) * 0.12));
    const lean = (hash3(k, seed, 3, 860) - 0.5) * 0.02;
    K.in([x, y, z], { roll: lean }, () => {
      const sides = r > 0.2 ? 12 : 8;
      K.turn([0, 0, 0], 'y', [[r * 0.32, 0], [r, foot, tone], [r, tall * 0.4, bare(1)], [r, tall * 0.56, bare(2)], [r, tall * 0.8, bare(3)], [r, tall - r * 0.5, tone], [r * 1.1, tall - r * 0.4, shade(tone, 1.2)], [r * 1.1, tall, shade(tone, 1.2)], [r * 0.9, tall, shade(tone, 1.1)], [r * 0.86, tall - r * 0.6, 0x0d1c1a]], { sides, stuff: SKIN.BRASS });
      const [w, m, f] = [r * 0.56, foot + 0.1, r + 0.02];
      K.next();
      K.of(SKIN.BRASS);
      K.face([[-w, m, f], [w, m, f], [w, m + r * 0.55, f], [-w, m + r * 0.55, f]], [0, 0, 1], 0x0b1211);
      K.face([[-w, m + r * 0.55, f], [w, m + r * 0.55, f], [0, m + r * 2, f + 0.01]], [0, 0, 1], GILT);
      K.face([[-w, m, f], [w, m, f], [w * 0.5, m - r * 0.8, r * 0.78 + 0.03], [-w * 0.5, m - r * 0.8, r * 0.78 + 0.03]], [0, -0.3, 1], shade(GILT, 0.86));
      for (const s of [-1, 1]) K.bar([s * w, m, f], [s * w, m + r * 0.56, f], r * 0.12, r * 0.24, shade(tone, 1.2), { skip: 'nf', up: [0, 0, 1] });
      K.of();
    });
  };
  const towers = [[0, 5.98, 0.37], [-3.64, 4.94, 0.37], [3.64, 4.94, 0.37], [-1.82, 3.9, 0.24], [1.82, 3.9, 0.24]];
  towers.forEach(([x, tall, r], t) => {
    for (let k = -1; k <= 1; k++) {
      const fell = hash3(Math.round(x / 0.13) + 38, k + 3, 1, seed) > 0.86;
      pipe(x + k * (r * 2 + 0.05), k ? 1.06 : 1.4, r, tall - Math.abs(k) * 0.65 - (fell ? 1.8 : 0), t * 3 + k + 1);
    }
    // Its gabled head, carved and gilded, on brackets at its sides.
    const [y, w] = [3.77 + tall - 0.42, r * 3 + 0.12];
    for (const s of [-1, 1]) {
      K.box(x + s * w - 0.07, 3.77, 0.62, x + s * w + 0.07, y + 0.1, 0.8, oak(270 + t * 2 + s, 1.06), { stuff: W, skip: 'yY' });
      K.bar([x + s * (w + 0.1), y + 0.1, 1.2], [x, y + 0.92, 1.2], 0.98, 0.12, shade(GILT, 0.92), { stuff: SKIN.BRASS, up: [s * 0.6, 0.8, 0] });
      for (let k = 1; k < 3; k++) K.orb([x + s * (w + 0.1) * (1 - k / 3), y + 0.18 + (k / 3) * 0.82, 1.62], [0.075, 0.1, 0.09], GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
    }
    cut(K, [[-w, 0], [w, 0], [0, 0.8]], (a, b, d) => [x + a, y + 0.08 + b, d], 0.8, 1.56, oak(280 + t, 0.92), { back: false, sides: false });
    for (const [q, h] of [[0, 0.3], [-0.42, 0.16], [0.42, 0.16]]) K.turn([x + q * w, y + 0.1 + h, 1.55], 'z', [[0.17, 0], [0.17, 0.05, GILT], [0.1, 0.06, GILT], [0.09, 0.02, oak(285)]], { sides: 8, stuff: SKIN.BRASS });
    K.box(x - w - 0.12, y, 0.72, x + w + 0.12, y + 0.14, 1.66, shade(GILT, 0.98), { stuff: SKIN.BRASS, skip: 'z', keep: true });
    K.turn([x, y + 0.94, 1.2], 'y', [[0.08, 0], [0.13, 0.08, GILT], [0.05, 0.16, GILT], [0, 0.42 * (tall > 5 ? 0.8 : 1), GILT]], { sides: 6, stuff: SKIN.BRASS });
  });
  [[-2.73, 2.6, 3.12], [-0.98, 3.5, 4.16], [0.98, 4.16, 3.5], [2.73, 3.12, 2.6]].forEach(([x, a, b], t) => {
    for (let k = 0; k < 3; k++) pipe(x + (k - 1) * 0.25 + (Math.abs(x) < 1 ? Math.sign(x) * 0.32 : 0), 0.96, 0.105, a + (b - a) * (k / 2), 20 + t * 3 + k);
  });
  // Weed over one shoulder of it, and over the keys.
  weed(K, [-2.9, 3.78, 1.88], { n: 16, len: 2.3, w: 0.16, wide: 3.0, seed });
  weed(K, [3.2, 3.78, 1.88], { n: 5, len: 0.8, w: 0.13, wide: 1.2, seed: seed + 1 });
  weed(K, [-0.9, 1.52, 2.74], { n: 6, len: 0.7, w: 0.12, wide: 1.1, seed: seed + 2 });
  weed(K, [-3.64, 9.1, 1.5], { n: 3, len: 1.6, w: 0.12, wide: 0.7, seed: seed + 3, off: 0.2 });
  for (const [x, z, a] of [[-3.4, 1.5, 0.7], [-2.2, 1.64, 0.5], [2.9, 1.6, 0.4]]) moss(K, [x, 3.77, z], [a, 0.2], seed + Math.round(x), 0.1);
  crust(K, (a, b) => [[(a < 0.5 ? -4.3 : 1.95) + (a % 0.5) * 4.8, 0.06 + b * b * 1.1, 1.7], [0, 0, 1]], 34, 0.055, seed);
  for (const x of [-4.2, -2.8, 2.3, 3.9]) tuft(K, [x, 0, 1.72], { n: 5, len: 0.6, w: 0.11, seed: seed + Math.round(x), from: 0.2, to: 2.9 });
  return done();
}

/** A pew of black oak, carved ends, some of its back stove in, one end sunk in the silt: 4.8 m along x, facing -z. */
export function buildPew(seed = 1) {
  const [K, , done] = pair(seed);
  const tilt = seed % 2 ? 1 : -1;
  const oak = (k) => shade(pick(WET, k, seed), 0.94 + hash3(k, seed, 2, 840) * 0.16);
  K.in([0, 0.06, 0], { roll: 0.072 * tilt }, () => {
    K.boards([-2.14, 0.8, 0.34], [4.28, 0, 0], [0, 0, -0.86], 3, 0.06, oak, { warp: 0.008, skip: 'nf' });
    K.bar([-2.14, 0.69, -0.47], [2.14, 0.69, -0.47], 0.05, 0.14, oak(4), { stuff: SKIN.WOOD, skip: 'nf' });
    for (const x of [-0.72, 0.72]) cut(K, [[-0.44, 0], [0.32, 0], [0.32, 0.72], [-0.36, 0.72]], (z, y, d) => [x + d, y, z], -0.04, 0.04, shade(oak(7), 0.8), { back: true });
    // The back: upright boards in a frame, stove in where the middle was.
    const gone = (x) => x > -0.52 - hash3(seed, 1, 1, 841) * 0.3 && x < 0.5 + hash3(seed, 2, 1, 841) * 0.6;
    for (let k = 0; k < 20; k++) {
      const x = -2.1 + k * 0.21;
      const [a, b] = [0.86, gone(x + 0.1) ? 0.96 + hash3(k, seed, 3, 841) * 0.42 : 1.56];
      const slant = gone(x + 0.1) ? (hash3(k, seed, 4, 841) - 0.5) * 0.24 : 0;
      cut(K, [[x + 0.006, a], [x + 0.204, a], [x + 0.204, b + slant], [x + 0.006, b - slant]], (p, q, d) => [p, q, d], 0.38, 0.42, oak(k + 10));
    }
    let run = null;
    for (let k = 0; k <= 20; k++) {
      const x = -2.1 + k * 0.21;
      if (k < 20 && !gone(x + 0.1)) run ??= x;
      else if (run != null) {
        K.bar([run - 0.03, 1.6, 0.41], [x + 0.03, 1.6, 0.41], 0.16, 0.11, shade(oak(k + 40), 1.16), { stuff: SKIN.WOOD });
        K.bar([run, 0.93, 0.35], [x, 0.93, 0.35], 0.03, 0.12, oak(k + 50), { stuff: SKIN.WOOD, skip: 'nf' });
        run = null;
      }
    }
    // Its ends: a shoulder in front, the back's height behind, a poppy head carved over it.
    for (const s of [-1, 1]) {
      const at = (z, y, d) => [s * (2.14 + d), y, z];
      const c = oak(60 + s);
      for (const P of [[[-0.66, 0], [0.66, 0], [0.66, 0.98], [-0.58, 0.98], [-0.66, 0.9]], [[0.1, 0.98], [0.66, 0.98], [0.66, 1.62], [0.56, 1.76], [0.3, 1.76], [0.2, 1.5]]]) cut(K, P, at, 0, 0.2, c);
      cut(K, [[-0.5, 0.14], [0.5, 0.14], [0.5, 0.84], [0, 0.96], [-0.5, 0.84]], at, 0.2, 0.225, shade(c, 0.8), { back: false });
      for (const z of [-0.25, 0.25]) cut(K, [[z - 0.2, 0.2], [z + 0.2, 0.2], [z + 0.2, 0.6], [z, 0.8], [z - 0.2, 0.6]], at, 0.225, 0.25, shade(c, 1.12), { back: false });
      K.turn(at(0.42, 1.74, 0.1), 'y', [[0.1, 0], [0.15, 0.04, c], [0.07, 0.1, c]], { sides: 8, stuff: SKIN.WOOD });
      for (const [z, y, r, h, lean] of [[0, 0.1, 0.12, 0.4, 0], [-0.13, 0.08, 0.1, 0.24, -0.9], [0.13, 0.08, 0.1, 0.24, 0.9]]) {
        const [cs, sn] = [Math.cos(lean), Math.sin(lean)];
        cut(K, [[-r * 0.4, 0], [r * 0.4, 0], [r, h * 0.45], [0, h], [-r, h * 0.45]], (a, b, d) => at(0.42 + z + a * cs + b * sn, 1.74 + y - a * sn + b * cs, d), 0.05, 0.15, shade(c, 1.2));
      }
      crust(K, (a, b) => [at(-0.55 + a * 1.1, 0.06 + b * b * 0.5, 0.2), [s, 0, 0]], 6, 0.045, seed * 3 + s);
    }
  });
  // Weed the tide left over the back of it.
  for (let k = 0; k < 4; k++) {
    const x = [-1.75, -1.15, 1.35, 1.85][k] + (hash3(k, seed, 5, 841) - 0.5) * 0.3;
    const y = 0.06 + x * 0.072 * tilt;
    for (const z of [1, -1]) weed(K, [x, 1.68 + y, 0.41 + z * 0.08], { n: 3, len: 0.5 + hash3(k, seed, 6, 841) * 0.4, wide: 0.24, out: [0, 0, z], seed: seed * 9 + k * 2 + z, back: false });
  }
  return done();
}

/** The altar, up its three steps: a gilded triptych of the bell going down, a cloth of weed, candles that burn green. Faces +z, 9.7 m wide. */
export function buildAltar(seed = 1) {
  const [K, G, done] = pair(seed);
  const S = SKIN.STONE;
  for (let k = 0; k < 3; k++) {
    const [w, z, y] = [4.875 - k * 0.625, 2.5 - k * 0.625, k * 0.375];
    // Each step is laid in lengths with a worn lip over a hollow.
    for (let i = 0; i < 6; i++) {
      const [a, b] = [-w + (i * w) / 3, -w + ((i + 1) * w) / 3];
      const c = shade(mix(pick(SEA, i + k * 7, seed), 0x56745a, k ? 0.1 : 0.34), 1.02);
      K.hexa([[a + 0.006, y, -2.25], [a + 0.006, y, z - 0.07], [a + 0.006, y + 0.24, z - 0.07], [a + 0.006, y + 0.24, -2.25], [b - 0.006, y, -2.25], [b - 0.006, y, z - 0.07], [b - 0.006, y + 0.24, z - 0.07], [b - 0.006, y + 0.24, -2.25]], shade(c, 0.86), { stuff: S, skip: `ac${i ? 'n' : ''}${i < 5 ? 'f' : ''}d` });
      K.hexa([[a + 0.006, y + 0.24, -2.25], [a + 0.006, y + 0.24, z], [a + 0.006, y + 0.375, z - 0.02], [a + 0.006, y + 0.375, -2.25], [b - 0.006, y + 0.24, -2.25], [b - 0.006, y + 0.24, z], [b - 0.006, y + 0.375, z - 0.02], [b - 0.006, y + 0.375, -2.25]], shade(c, 1.1), { stuff: S, skip: `d${i ? 'n' : ''}${i < 5 ? 'f' : ''}` });
    }
  }
  // The table: a carved front of small arches under a thick slab.
  K.box(-2.87, 1.125, -1.24, 2.87, 2.5, 0.2, shade(SEA[3], 0.72), { stuff: S, skip: 'yY' });
  for (let k = 0; k < 6; k++) {
    const x = -2.4 + k * 0.96;
    const P = gothicPath(0.36, 1.86, 1.4, { jamb: 2, n: 4, y0: 1.2 });
    archRing(K, P, 0.13, 0.16, 0.36, SEA.map((c) => shade(c, 1.12)), { cx: x });
    for (const s of [-1, 1]) K.face([[x + s * 0.48, 2.5, 0.27], [x, 2.5, 0.27], [x, 2.36, 0.27], [x + s * 0.3, 2.16, 0.27], [x + s * 0.48, 1.86, 0.27]], [0, 0, 1], SEA[k % 4], { stuff: S });
  }
  for (let k = 0; k < 7; k++) shaft(K, -2.88 + k * 0.96, 0.33, 1.125, 2.5, 0.08, TRIM, { sides: 7, from: 0, to: 0.5 });
  loft(K, [rect(5.8, 1.62, 2.48, 0, 0, -0.44), rect(6.25, 2.0, 2.62, 0, 0, -0.38), rect(6.25, 2.0, 2.82, 0, 0, -0.38), rect(6.17, 1.92, 2.875, 0, 0, -0.38)], (k) => shade(TRIM, k === 1 ? 1.06 : 0.94), { stuff: S });
  // A cloth of dark red over it, gold along its hem.
  const fold = (i, y) => 0.68 + Math.sin(i * 1.9) * 0.035 * (3 - y) + (3 - y) * 0.02;
  K.cloth(14, 6, (i, j) => {
    const x = -1.62 + i * 0.2314;
    return j === 0 ? [x, 2.89, -0.2] : j === 1 ? [x, 2.895, 0.6] : [x, 2.86 - (j - 2) * 0.27, fold(i, 2.86 - (j - 2) * 0.27)];
  }, (i, j) => (j === 5 || i === 0 || i === 13 ? GILT : i % 2 ? 0x7a2038 : 0x8c2a42), { out: [0, 0, 1], thin: 0, seams: true });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) K.face([[a * 0.03 - b * 0.03, 2.3 + b * 0.03 + a * 0.03, 0.77], [a * 0.03 + b * 0.03, 2.3 + b * 0.03 - a * 0.03, 0.77], [a * 0.27 + b * 0.12, 2.3 + b * 0.27 - a * 0.12, 0.77], [a * 0.27 - b * 0.12, 2.3 + b * 0.27 + a * 0.12, 0.77]], [0, 0, 1], GILT, { stuff: SKIN.CLOTH, rims: [0, 1, 1, 1] });
  for (let i = 0; i < 15; i++) K.rod([-1.62 + i * 0.2314, 1.79, 0.72], [-1.62 + i * 0.2314, 1.66, 0.73], [0.02, 0.035], GILT, { sides: 4, stuff: SKIN.ROPE, ends: '' });
  // The triptych: three painted panels under pointed heads, in frames of gilded wood.
  const field = (P, z, bandsOf) => {
    for (const [y0, y1, c] of bandsOf) {
      const Q = clip([[-3, y0], [3, y0], [3, y1], [-3, y1]], P);
      if (Q) K.face(Q.map(([x, y]) => [x, y, z]), [0, 0, 1], c, { stuff: SKIN.PLASTER });
    }
  };
  const paint = (P, z, c, stuff = SKIN.PLASTER) => K.face(P.map(([x, y]) => [x, y, z]), [0, 0, 1], c, { stuff });
  const wave = (x0, x1, y, h, z, c, n = 6) => {
    for (let k = 0; k < n; k++) {
      const [a, b] = [x0 + ((x1 - x0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n];
      paint([[a, y], [b, y], [(a + b) / 2 + 0.05, y + h]], z, k % 2 ? c : shade(c, 1.12));
    }
  };
  for (const [x, R, spring] of [[0, 1.5, 5.0], [-2.625, 1.0, 4.25], [2.625, 1.0, 4.25]]) K.in([x, 0, 0], x ? -Math.sign(x) * 0.14 : 0, () => {
    const P = gothicPath(R - 0.1, spring, 1.5, { jamb: 1, n: 6, y0: 3.08 });
    const high = spring + apex(R - 0.1, 1.5);
    K.of(SKIN.WOOD).box(-R, 2.875, -1.62, R, 3.12, -0.98, shade(GILT, 0.86), { stuff: SKIN.BRASS, skip: 'z' });
    archRing(K, gothicPath(R - 0.13, spring, 1.5, { jamb: 4, n: 7, y0: 3.08 }), 0.3, -1.6, -1.0, [GILT, shade(GILT, 0.88), shade(GILT, 1.08)], { stuff: SKIN.BRASS });
    K.line(gothicPath(R + 0.02, spring, 1.5, { jamb: 1, n: 7, y0: 3.1 }).map(([a, b]) => [a, b, -0.98]), 0.05, shade(GILT, 1.12), { sides: 5, stuff: SKIN.BRASS });
    // Leaves up its head and a flower at the point.
    const out = gothicPath(R + 0.17, spring, 1.5, { jamb: 1, n: 6, y0: spring - 0.1 });
    out.forEach(([a, b], k) => {
      if (k && k < out.length - 1 && k !== (out.length - 1) / 2) K.orb([a + Math.sign(a) * 0.05, b + 0.05, -1.25], [0.1, 0.12, 0.1], GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
    });
    K.turn([0, spring + apex(R + 0.17, 1.5) - 0.06, -1.25], 'y', [[0.1, 0], [0.18, 0.12, GILT], [0.08, 0.2, GILT], [0.14, 0.3, GILT], [0, 0.42, GILT]], { sides: 7, stuff: SKIN.BRASS });
    if (!x) {
      // The bell going down through the water, light falling on it, rings going out from it.
      field(P, -1.34, [[3, 3.5, 0x0c2a4a], [3.5, 3.95, 0x12395c], [3.95, 4.45, 0x1a5070], [4.45, 4.95, 0x2a6d82], [4.95, 5.4, 0x3a8a90], [5.4, high, 0xe8c878]]);
      for (const [a, b] of [[-0.7, -0.2], [-0.12, 0.16], [0.3, 0.8]]) paint(clip([[a * 0.3, 5.4], [b * 0.3, 5.4], [b * 1.5, 3.1], [a * 1.5, 3.1]].reverse(), P) ?? [[0, 5.4], [0.1, 5.4], [0.05, 5.3]], -1.33, 0x3d8a96);
      wave(-1.2, 1.2, 5.36, 0.14, -1.325, 0x9adccc, 7);
      for (const [r, c] of [[1.02, 0x9fe6da], [0.76, 0x6fc4c4]]) K.turn([0, 4.4, -1.325], 'z', [[r + 0.05, 0], [r + 0.04, 0.02, c], [r - 0.04, 0.02, c]], { sides: 22, stuff: SKIN.PLASTER });
      K.in([0, 5.02, -1.3], { roll: 0.16 }, () => {
        const c = [0xf0c24e, 0xd8a03a, 0xffdf86];
        paint([[-0.16, 0], [-0.34, -0.3], [0, -0.3], [0, 0]], 0.01, c[0]);
        paint([[0.16, 0], [0, 0], [0, -0.3], [0.34, -0.3]], 0.01, c[1]);
        paint([[-0.34, -0.33], [-0.42, -0.84], [0, -0.84], [0, -0.33]], 0.01, c[0]);
        paint([[0.34, -0.33], [0, -0.33], [0, -0.84], [0.42, -0.84]], 0.01, c[1]);
        paint([[-0.42, -0.87], [-0.64, -1.14], [0, -1.14], [0, -0.87]], 0.01, c[2]);
        paint([[0.42, -0.87], [0, -0.87], [0, -1.14], [0.64, -1.14]], 0.01, c[0]);
        K.orb([0.02, -1.22, 0.02], [0.11, 0.1, 0.04], 0x6b4a1c, { rows: 4, sides: 7, stuff: SKIN.BRASS });
      });
    } else {
      // At its sides a boat under a low sun, going out and coming home.
      field(P, -1.34, [[3, 4.1, 0x1a5a6c], [4.1, 4.6, 0xb0583a], [4.6, 5.0, 0x96413a], [5.0, high, 0x6e2f3c]]);
      paint(Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.33 - x * 0.1, 4.62 + Math.sin((k / 12) * TAU) * 0.33]), -1.33, 0xffd76a);
      for (const [y, c] of [[4.02, 0x2a8a96], [3.6, 0x216e80], [3.2, 0x8ac8c0]]) wave(-0.84, 0.84, y, 0.16, -1.32 + (4.02 - y) * 0.02, c);
      K.in([x > 0 ? 0.06 : -0.1, 0, 0], 0, () => {
        paint([[-0.44, 4.34], [-0.28, 4.08], [0.3, 4.08], [0.46, 4.34]], -1.305, 0x3a2416);
        paint([[-0.025, 4.34], [0.025, 4.34], [0.02, 5.1], [-0.02, 5.1]], -1.305, 0x3a2416);
        paint([[0.05, 5.04], [0.05, 4.42], [x > 0 ? 0.42 : 0.36, 4.42]], -1.305, 0xe8dcc0);
      });
    }
  });
  // Candles on the table and down the steps, and the wax of all the others.
  for (const [x, z, h] of [[-2.55, -0.02, 1.0], [-2.1, 0.2, 0.62], [2.2, 0.1, 0.88], [2.68, -0.14, 1.12], [-2.3, -0.5, 0.75]]) {
    K.turn([x, 2.875, z], 'y', [[0.15, 0], [0.17, 0.05, GILT], [0.07, 0.12, GILT], [0.16, 0.2, GILT], [0.12, 0.2, GILT]], { sides: 8, stuff: SKIN.BRASS });
    taper(K, G, [x, 3.05, z], h, 0.1, GREEN, { size: 0.32, seed: Math.round(x * 7) });
  }
  for (let k = 0; k < 12; k++) {
    const x = -4.1 + k * 0.7 + hash3(k, 1, 1, seed) * 0.25;
    if (Math.abs(x) < 1.35) continue;
    const step = k % 3 === 0 ? 0 : 1;
    if (Math.abs(x) > (step ? 4.1 : 4.7)) continue;
    taper(K, G, [x, step ? 0.75 : 0.375, step ? 1.55 : 2.18], 0.36 + hash3(k, 2, 1, seed) * 0.6, 0.1 + hash3(k, 3, 1, seed) * 0.03, hash3(k, 4, 1, seed) > 0.14 ? GREEN : null, { size: 0.3, seed: k });
  }
  for (const [x, y, z, a, b] of [[-3.9, 0.375, 1.9, 0.5, 0.2], [4.3, 0.375, 1.2, 0.3, 0.6], [3.1, 0.75, 1.5, 0.5, 0.2], [-3.4, 0.75, 0.8, 0.3, 0.5], [-4.4, 0.375, 0.2, 0.3, 0.7]]) moss(K, [x, y, z], [a, b], seed + Math.round(x), 0.07);
  weed(K, [-2.6, 2.86, 0.63], { n: 7, len: 0.9, w: 0.12, wide: 1.0, seed });
  weed(K, [2.5, 2.86, 0.63], { n: 5, len: 1.2, w: 0.12, wide: 0.7, seed: seed + 3 });
  weed(K, [-3.8, 0.36, 2.5], { n: 8, len: 0.34, w: 0.13, wide: 2.0, seed: seed + 5 });
  weed(K, [2.9, 0.36, 2.5], { n: 9, len: 0.34, w: 0.13, wide: 2.6, seed: seed + 7 });
  crust(K, (a, b) => [[-4.7 + a * 9.4, 0.05 + b * 0.16, 2.44], [0, 0, 1]], 18, 0.06, seed);
  for (const x of [-4.5, -2.4, 1.2, 4.4]) tuft(K, [x, 0, 2.5], { n: 5, len: 0.45, w: 0.1, seed: seed + Math.round(x * 3), from: 0.2, to: 2.9 });
  return done();
}

/** Candles in a crown of iron, come down with its chain: 4.6 m, some of them still lit, and green. */
export function buildChandelier(seed = 1) {
  const [K, G, done] = pair(seed);
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  band(K, [0, 0.2, 0], 2.2, 0.14, 0.24, IRON, { sides: 36 });
  band(K, [0, 0.36, 0], 2.25, 0.08, 0.05, GILT, { sides: 36, stuff: SKIN.BRASS });
  band(K, [0, 0.82, 0], 1.26, 0.12, 0.16, IRON, { sides: 24 });
  // A cresting of points round the great ring, gilded once.
  for (let k = 0; k < 36; k++) {
    const a = ((k + 0.5) / 36) * TAU;
    if (hash3(k, seed, 1, 842) < 0.12) continue;
    const o = [Math.cos(a), 0, Math.sin(a)];
    const P = [at(a - 0.05, 2.27, 0.43), at(a + 0.05, 2.27, 0.43), at(a, 2.3, 0.62)];
    K.face(P, o, k % 2 ? GILT : shade(GILT, 0.84), { stuff: SKIN.BRASS });
    K.face(P, go([0, 0, 0], o, -1), shade(GILT, 0.6), { stuff: SKIN.BRASS });
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    K.line([at(a, 2.12, 0.36), at(a, 1.8, 0.66), at(a, 1.26, 0.9), at(a, 0.7, 1.16), at(a, 0.1, 1.38)], 0.06, k % 2 ? IRON : mix(IRON, RUST, 0.4), { sides: 6, stuff: SKIN.IRON });
    K.turn(at(a, 1.26, 0.8), 'y', [[0.12, 0], [0.15, 0.06, GILT, SKIN.BRASS], [0.15, 0.16, GILT, SKIN.BRASS], [0.07, 0.24, GILT, SKIN.BRASS]], { sides: 7 });
    // A twisted stay from ring to ring.
    K.rod(at(a + 0.26, 2.16, 0.42), at(a, 1.3, 0.86), 0.025, RUST, { sides: 4, stuff: SKIN.IRON, ends: '' });
    K.rod(at(a - 0.26, 2.16, 0.42), at(a, 1.3, 0.86), 0.025, RUST, { sides: 4, stuff: SKIN.IRON, ends: '' });
  }
  K.orb([0, 1.34, 0], 0.26, mix(IRON, RUST, 0.25), { rows: 7, sides: 12, stuff: SKIN.IRON });
  band(K, [0, 1.29, 0], 0.27, 0.06, 0.09, GILT, { sides: 12, stuff: SKIN.BRASS });
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    const lost = hash3(k, 3, 1, seed) < 0.2;
    const [x, y, z] = at(a, 2.2, 0.44);
    K.turn([x, y, z], 'y', [[0.05, 0], [0.05, 0.1, VERDI[3], SKIN.BRASS], [0.2, 0.15, VERDI[1], SKIN.BRASS], [0.23, 0.2, BARE, SKIN.BRASS], [0.19, 0.2, BARE, SKIN.BRASS], [0, 0.17, VERDI[3], SKIN.BRASS]], { sides: 10 });
    if (lost) K.rod([x, y + 0.16, z], [x, y + 0.32, z], [0.025, 0.006], IRON, { sides: 4, stuff: SKIN.IRON, ends: '' });
    else taper(K, G, [x, y + 0.17, z], 0.4 + (k % 3) * 0.1, 0.095, k % 3 ? GREEN : null, { size: 0.32, seed: k });
  }
  // The chain it hung by, run out from the crown of it over the floor.
  K.chain(Array.from({ length: 9 }, (_, k) => [0.2 + k * 0.3, Math.max(0.1, 1.62 - k * 0.19 + Math.sin(k) * 0.05), 0.3 + k * 0.22]), 0.34, mix(IRON, RUST, 0.35));
  weed(K, [-1.6, 0.46, 1.62], { n: 5, len: 0.4, wide: 0.6, side: [0.7, 0, 0.7], out: [-0.7, 0, 0.7], seed: 3, back: true });
  weed(K, [0.8, 0.46, -2.14], { n: 4, len: 0.4, wide: 0.5, out: [0.3, 0, -0.95], seed: 5, back: true });
  crust(K, (a) => [at(1.9 + a * 1.4, 2.28, 0.32), [Math.cos(1.9 + a * 1.4), 0.2, Math.sin(1.9 + a * 1.4)]], 9, 0.05, seed);
  return done();
}

/* ------------------------------------------------------------ bells ------------------------------------------------------------ */

/** Blocks of the vault come down: ashlar, a length of moulded rib, a carved boss with a face in leaves. */
export function buildRubble(seed = 1) {
  const [K, , done] = pair(seed);
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  const S = SKIN.STONE;
  for (let k = 0; k < 12; k++) {
    const a = k * 0.82 + r(k);
    const d = k > 8 ? 0.3 + r(k) * 0.4 : (5 + hash3(k, 2, 2, seed) * 9) * 0.125;
    const [w, h, l] = [0.32 + hash3(k, 3, 1, seed) * 0.32, 0.22 + hash3(k, 4, 1, seed) * 0.16, 0.26 + hash3(k, 5, 1, seed) * 0.16];
    K.in([Math.cos(a) * d, h * 0.8 + (k > 8 ? 0.36 + (k - 9) * 0.14 : 0), Math.sin(a) * d], { pitch: r(k + 20) * 0.8, yaw: r(k + 30) * 3, roll: r(k + 40) * 0.8 }, () => {
      // Squared once: one corner is broken off, or the edge still has its moulding.
      const c = shade(pick(SEA, k, seed), 0.84 + hash3(k, 6, 1, seed) * 0.32);
      const b = 0.04;
      const P = (x, z, y) => [[-x + b, -z], [x - b, -z], [x, -z + b], [x, z - b - (k % 3 ? 0 : l * 0.7)], [x - b - (k % 3 ? 0 : w * 0.8), z], [-x + b, z], [-x, z - b], [-x, -z + b]].map(([p, q]) => [p, y, q]);
      loft(K, [P(w - b, l - b, -h), P(w, l, -h + b), ...(k % 3 === 1 ? [P(w, l, h * 0.2), P(w - 0.1, l - 0.1, h * 0.36), P(w - 0.1, l - 0.1, h * 0.55), P(w, l, h * 0.7)] : []), P(w, l, h - b), P(w - b, l - b, h)], (q, j) => shade(c, 0.94 + ((q + j) % 3) * 0.05), { ends: 'ab', stuff: S });
    });
  }
  // The rib: three moulded lengths of it, end to end as they fell.
  const line = [[-1.88, 0.28, 0.88], [-0.95, 0.5, 1.1], [-0.86, 0.52, 1.12], [0.1, 0.52, 1.36], [0.22, 0.46, 1.36], [1.14, 0.3, 1.54]];
  const prof = [[-0.27, -0.24], [0.27, -0.24], [0.27, 0.02], [0.17, 0.08], [0.17, 0.16], [0.09, 0.3], [-0.09, 0.3], [-0.17, 0.16], [-0.17, 0.08], [-0.27, 0.02]];
  for (let k = 0; k < 6; k += 2) {
    const [A, B] = [line[k], line[k + 1]];
    const s = unit(cross(sub(B, A), [0, 1, 0]));
    const up = cross(s, unit(sub(B, A)));
    const ring = (p, q) => prof.map(([x, y], i) => go(go(go(p, s, x), up, y), unit(sub(B, A)), q * (hash3(i, k, seed, 853) - 0.5) * 0.24));
    loft(K, [ring(A, 1), ring(B, 1)], (q, j) => shade(k % 4 ? SEA[1] : TRIM, [0.7, 0.96, 0.84, 1, 0.94, 1.1, 0.94, 1, 0.84, 0.96][j]), { ends: 'ab', stuff: S, sharp: 0.75 });
  }
  if (seed % 2) K.in([0.88, 0.66, 1.02], { pitch: -0.5, yaw: 0.25 }, () => {
    // A green man: a face with leaves growing from it, on the round of the boss.
    K.turn([0, 0, -0.3], 'z', [[0.4, 0], [0.56, 0.1, SEA[0]], [0.56, 0.24, TRIM], [0.44, 0.3, SEA[1]], [0, 0.3, SEA[3]]], { sides: 14, stuff: S });
    K.orb([0, 0, 0], [0.26, 0.33, 0.2], TRIM, { rows: 7, sides: 10, stuff: S });
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU + 0.28;
      const f = [Math.cos(a), Math.sin(a), 0];
      const q = (R, z) => [f[0] * R, f[1] * R, z];
      strand(K, [q(0.24, 0.06), q(0.36, 0.14), q(0.5, 0.12), q(0.6, 0.0)], 0.24, k % 2 ? SEA[2] : SEA[1], go(f, [0, 0, 1], 2), { back: false, stuff: S });
    }
    K.of(S);
    K.bar([0, 0.07, 0.17], [0, -0.07, 0.235], 0.08, 0.07, shade(TRIM, 1.05));
    for (const s of [-1, 1]) {
      K.bar([s * 0.03, 0.1, 0.185], [s * 0.18, 0.13, 0.13], 0.05, 0.05, TRIM);
      K.orb([s * 0.095, 0.045, 0.165], 0.036, 0x33413f, { rows: 4, sides: 6 });
    }
    K.bar([-0.09, -0.14, 0.17], [0.09, -0.14, 0.17], 0.05, 0.04, 0x33413f);
    K.of();
  });
  rubble(K, [0, 0, 0], [1.8, 1.5], 9, 0.16, SEA, seed);
  crust(K, (a, b) => [[1.0 + a * 0.5, 0.12 + b * 0.2, -0.5 + b * 0.5], [0.5, 0.8, 0]], 7, 0.06, seed);
  for (let k = 0; k < 7; k++) {
    const [x, z] = [(hash3(k, 8, 1, seed) - 0.5) * 3.2, (hash3(k, 9, 1, seed) - 0.5) * 2.6];
    tuft(K, [x, 0.05 + Math.max(0, 0.5 - Math.hypot(x, z) * 0.3), z], { n: 5, len: 0.5, w: 0.11, seed: seed * 3 + k });
  }
  for (let k = 0; k < 4; k++) moss(K, [(hash3(k, 10, 1, seed) - 0.5) * 3, 0, (hash3(k, 11, 1, seed) - 0.5) * 3], [0.5, 0.4], seed + k, 0.16);
  return done();
}

/* ------------------------------------------------------------ bells ------------------------------------------------------------ */

/** Small bells hung on driftwood by whoever still prays down here: three on a frame, rags of weed, candles under them. 3.4 m tall. */
export function buildBellFrame(seed = 1) {
  const [K, G, done] = pair(seed);
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  for (const s of [-1, 1]) {
    drift(K, [[s * 1.74, -0.1, 0], [s * 1.62, 0.9, r(s + 1) * 0.12], [s * 1.55, 1.8, r(s + 4) * 0.2], [s * 1.46, 3.36, r(s + 7) * 0.16]], 0.2, 0.14, WET[s > 0 ? 2 : 0]);
    drift(K, [[s * 1.95, -0.08, 0.74], [s * 1.83, 0.6, 0.5], [s * 1.56, 1.34, 0.08]], 0.12, 0.1, WET[1]);
    lash(K, [s * 1.49, 2.98, 0], [-s * 0.05, 1, 0], 0.17, 3, { color: LINE, thick: 0.035 });
    lash(K, [s * 1.58, 1.3, 0.04], [s * 0.1, 1, -0.1], 0.19, 2, { color: LINE, thick: 0.03 });
    rubble(K, [s * 1.76, 0, 0.12], 0.34, 7, 0.19, SEA, seed + s);
    crust(K, roundAt([s * 1.7, 0, 0], 0.19, 0.2, 0.8), 8, 0.045, seed * 5 + s);
  }
  drift(K, [[-1.98, 2.94, 0], [-0.9, 3.12, 0.03], [0, 3.2 + r(5) * 0.2, 0], [1, 3.1, -0.02], [2.08, 2.96, 0]], 0.17, 0.13, WET[2]);
  for (const [x, y, k, i] of [[-0.86, 2.72, 0.62, 0], [0.11, 2.62, 0.9, 1], [1.01, 2.76, 0.5, 2]]) {
    const s = 0.108 * k;
    bell(K, [x, y, 0], s, { sides: i === 1 ? 16 : 12, fine: i === 1, seed: seed * 3 + i });
    // Its loops slung on the beam by turns of rope.
    lash(K, [x, 3.14, 0.01], [1, 0, 0], 0.17, 3, { color: LINE, thick: 0.03 });
    for (const d of [-0.05, 0.05]) K.line([[x + d, 3.0, 0.1], [x + d * 0.6, y + s * 1.9, 0.04]], 0.028, LINE, { sides: 4, ends: false });
  }
  taper(K, G, [-0.32, 0, 0.43], 0.43, 0.11, AMBER, { size: 0.26, seed });
  taper(K, G, [0.43, 0, 0.32], 0.28, 0.11, AMBER, { size: 0.24, seed: seed + 1 });
  taper(K, G, [0.06, 0, 0.6], 0.14, 0.09, null, { seed: seed + 2 });
  for (let k = 0; k < 7; k++) weed(K, [-1.74 + k * 0.58, 3.02 + (k > 1 && k < 5 ? 0.08 : 0), 0.13], { n: 2, len: 0.4 + hash3(k, 1, 1, seed) * 0.7, w: 0.08, wide: 0.12, seed: seed * 11 + k, back: true });
  tuft(K, [-1.36, 0, 0.3], { n: 5, len: 0.4, seed });
  tuft(K, [1.44, 0, 0.36], { n: 5, len: 0.5, seed: seed + 4 });
  starfish(K, [-1.5, 0.2, 0.52], [0, 1, 0.3], 0.13, 0xd06a3c, seed);
  return done();
}

/** The letters round a bell, each a few straight strokes in a cell 0.6 wide and one high. */
const LETTERS = {
  V: [[-0.3, 1, 0, 0], [0, 0, 0.3, 1]], O: [[-0.28, 0.2, -0.28, 0.8], [-0.28, 0.8, 0, 1], [0, 1, 0.28, 0.8], [0.28, 0.8, 0.28, 0.2], [0.28, 0.2, 0, 0], [0, 0, -0.28, 0.2]],
  X: [[-0.3, 0, 0.3, 1], [-0.3, 1, 0.3, 0]], M: [[-0.32, 0, -0.28, 1], [-0.28, 1, 0, 0.4], [0, 0.4, 0.28, 1], [0.28, 1, 0.32, 0]], A: [[-0.3, 0, 0, 1], [0, 1, 0.3, 0], [-0.17, 0.38, 0.17, 0.38]],
  R: [[-0.26, 0, -0.26, 1], [-0.26, 1, 0.24, 0.8], [0.24, 0.8, -0.26, 0.5], [-0.06, 0.55, 0.28, 0]], I: [[0, 0, 0, 1]], S: [[0.26, 0.9, -0.22, 0.8], [-0.22, 0.8, 0.22, 0.3], [0.22, 0.3, -0.26, 0.08]], '+': [[-0.24, 0.5, 0.24, 0.5], [0, 0.2, 0, 0.8]],
};

/** A great bell, fallen: on its side in the silt, cracked up from the lip, its clapper out like a tongue. 3 m. */
export function buildFallenBell(seed = 1) {
  const [K, , done] = pair(seed);
  const s = 0.223;
  const [x0, y0, tall] = [-1.56, 1.56, 0.24 / 0.223];
  const B = bell(K, [x0, y0, 0], s, { axis: [-1, 0, 0], sides: 28, fine: true, deep: true, tongue: false, crown: false, tall, seed });
  /** A place on it: `v` of its fourteen parts down from the crown, `a` round it from the top toward +z, `h` off it. */
  const on = (v, a, h = 0) => {
    const r = B.r(v) + h;
    return [x0 + v * s * tall, y0 + Math.cos(a) * r, Math.sin(a) * r];
  };
  const way = (a) => [0, Math.cos(a), Math.sin(a)];
  // The crack: a black mouth that narrows as it climbs from the lip, bright bronze along its edges.
  const line = [[13.7, 0.98, 0.075], [12.2, 1.1, 0.06], [10.9, 1.0, 0.055], [9.4, 1.2, 0.045], [8.4, 1.1, 0.036], [6.8, 1.27, 0.024], [5.8, 1.2, 0]];
  K.of(SKIN.BRASS);
  for (let k = 0; k < line.length - 1; k++) for (const [w, h, c] of [[1.7, 0.05, BARE], [1, 0.058, 0x0a1614]]) {
    const [[v0, a0, w0], [v1, a1, w1]] = [line[k], line[k + 1]];
    K.face([on(v0, a0 - w0 * w, h), on(v0, a0 + w0 * w, h), on(v1, a1 + w1 * w + 0.004, h), on(v1, a1 - w1 * w - 0.004, h)], way((a0 + a1) / 2), c);
  }
  // Letters round its waist, cast proud and gilded.
  const text = '+VOX+MARIS+VOX+MARIS';
  [...text].forEach((ch, i) => {
    const a = -1.75 + (i / text.length) * 4.6;
    if (Math.abs(a - 1.22) < 0.1) return;
    for (const [p0, q0, p1, q1] of LETTERS[ch]) {
      const d = unit([p1 - p0, q1 - q0, 0]);
      const at = (p, q, e) => on(6.9 - (q + d[0] * e) * 1.9, a - (p - d[1] * e) * 0.3, 0.03);
      K.next();
      K.face([at(p0, q0, 0.07), at(p1, q1, 0.07), at(p1, q1, -0.07), at(p0, q0, -0.07)], way(a), GILT);
    }
  });
  K.of();
  // The loops of its crown, and a stub of the beam it hung from still bolted in them.
  for (const z of [-0.26, 0.26]) K.line([0, 0.2, 0.5, 0.8, 1].map((t) => [x0 + 0.08 - Math.sin(t * Math.PI) * 0.62, y0 + 0.34 - t * 0.68, z * (1 + Math.sin(t * Math.PI) * 0.3)]), 0.12, VERDI[2], { sides: 7, stuff: SKIN.BRASS, ends: false });
  K.bar([-1.98, y0 + 0.02, -0.72], [-2.0, y0 - 0.04, 0.66], 0.26, 0.26, WET[0], { stuff: SKIN.WOOD, up: [0, 1, 0] });
  for (const z of [-0.52, 0.48]) K.box(-2.14, y0 - 0.17, z - 0.06, -1.84, y0 + 0.17, z + 0.06, IRON, { stuff: SKIN.IRON, keep: true });
  // The clapper.
  K.line([[-0.7, 1.54, 0], [0.3, 1.3, 0.06], [0.98, 0.95, 0.16], [2.0, 0.46, 0.36]], (t) => 0.1 + t * 0.05, mix(IRON, RUST, 0.4), { sides: 7, stuff: SKIN.IRON });
  K.orb([2.22, 0.38, 0.4], [0.36, 0.33, 0.33], mix(IRON, RUST, 0.2), { rows: 7, sides: 10, stuff: SKIN.IRON });
  // The silt it lies in, and what has settled on it.
  K.of(SKIN.EARTH);
  K.mound(0, 0, [2.85, 2.0], 0.42, [0x6d7665, 0x7c8571, 0x8c947e], { seed, rings: 4, sides: 22, rough: 0.2 });
  K.of();
  rubble(K, [0.2, 0.1, 0.2], [2.5, 1.7], 13, 0.16, SEA, seed + 2);
  for (let k = 0; k < 6; k++) {
    const v = 3.4 + k * 1.05;
    const p = on(v, 0.08 + (k % 2) * 0.2, 0.03);
    const pts = [0, 0.22, 0.5, 0.8].map((t) => on(v + Math.sin(k + t * 3) * 0.3, 0.08 + (k % 2) * 0.2 + t * (0.8 + hash3(k, seed, 1, 843) * 0.7), 0.04 + t * 0.02));
    strand(K, pts, 0.17, pick(WEED, k, seed), way(0.5), { back: false });
    strand(K, [0, 0.3, 0.7].map((t) => on(v + 0.4, -t * 0.9, 0.04)), 0.14, pick(WEED, k + 9, seed), way(-0.4), { back: false });
    if (k % 2) strand(K, [p, on(v + 1, 0.4, 0.05), on(v + 1.7, 0.9, 0.05)], 0.12, pick(WEED, k + 20, seed), way(0.5), { back: false });
  }
  crust(K, (a, b) => [on(5.5 + a * 7, 1.5 + b * 0.55, 0), way(1.5 + b * 0.55)], 26, 0.075, seed);
  crust(K, (a, b) => [on(9 + a * 4, -1.0 - b * 0.7, 0), way(-1.0 - b * 0.7)], 12, 0.07, seed + 1);
  tuft(K, [-1.1, 0.2, 1.3], { n: 7, len: 0.6, seed });
  tuft(K, [1.2, 0.1, -1.6], { n: 6, len: 0.55, seed: seed + 3 });
  starfish(K, on(11.2, 0.42, 0.05), way(0.42), 0.2, 0xd8703a, 0.4);
  return done();
}

/* ------------------------------------------------------------ the boats ------------------------------------------------------------ */

/** A fishing boat run aground, over on her side: lapped planks and her painted top strake, ribs bare where the sea has been in, mast down across her with its rag of sail and net. About 7 m along x. */
export function buildWreck(seed = 1) {
  const [K, , done] = pair(seed);
  const W = SKIN.WOOD;
  const paint = [0x35697d, 0x8f3d31, 0x44795a][seed % 3];
  const rnd = (a, b = 0) => hash3(a, b, seed, 870);
  // Her shape: half her width and the height of a point `v` of the way from keel to rail, at x.
  const at = (x, v, s, out = 0) => {
    const t = (x + 3.64) / 7.15;
    const beam = 1.48 * Math.sin(Math.min(1, 0.2 + t * 0.94) * Math.PI) ** 0.55;
    const keel = Math.max(0, t - 0.7) ** 2 * 7.8;
    const rail = 1.95 + (t - 0.4) ** 2 * 2.1;
    return [x, keel + (rail - keel) * v, s * (Math.max(0.05, beam * Math.sqrt(Math.min(1, v * 1.3 + 0.03))) + out)];
  };
  const X = [-3.64, -3.1, -2.5, -1.9, -1.3, -0.7, -0.1, 0.5, 1.1, 1.7, 2.3, 2.8, 3.2, 3.48];
  K.in([0, 0.13, 0.65], { pitch: -0.36 }, () => {
    const N = 6;
    // Is there still planking here? The seaward side is the worse for it.
    const gone = (i, k, s) => k < N - 1 && k > 0 && (s < 0 ? vnoise(X[i] * 1.1 + 9, k * 0.62 + 3, seed) > 0.53 : vnoise(X[i] * 1.0 + 9, k * 0.5 + 9, seed) > 0.62);
    for (const s of [-1, 1]) for (let k = 0; k < N; k++) for (let i = 0; i < X.length - 1; i++) {
      if (gone(i, k, s)) continue;
      const [v0, v1] = [k / N, (k + 1) / N];
      // Each strake laps over the one below; where the next length is missing its end is broken off short.
      const rag = (j, e) => (j >= 0 && j < X.length - 1 && gone(j, k, s) ? e * (0.1 + rnd(i, k * 3 + s) * 0.3) : 0);
      const [a, b] = [X[i] + rag(i - 1, -1), X[i + 1] + rag(i + 1, 1)];
      const P = [at(a, v0, s, 0.05), at(b, v0, s, 0.05), at(b, v1, s, 0.005), at(a, v1, s, 0.005)];
      const Q = P.map((p, q) => at(p[0], q < 2 ? v0 : v1, s, -0.035));
      const run = Math.floor((i + k * 2) / 4);
      let c = shade(pick(WET, run * 7 + k + (s > 0 ? 50 : 0), seed), 0.98 + rnd(run, k + 20) * 0.22);
      if (k === N - 1) c = shade(mix(paint, WET[2], rnd(i, s + 30) > 0.78 ? 0.6 : 0.08), 0.94 + rnd(run, 31) * 0.14);
      else if (k < 2) c = mix(c, 0x4d6040, 0.34);
      const out = sub(lerp3(P[0], P[2], 0.5), [lerp3(P[0], P[2], 0.5)[0], 1.3, 0]);
      K.next();
      K.of(W, 'x');
      K.face(P, out, c, { rims: [1, rag(i + 1, 1) ? 1 : 0, 0, rag(i - 1, -1) ? 1 : 0] });
      K.face(Q, go([0, 0, 0], out, -1), shade(c, k === N - 1 ? 0.7 : 0.74), { rims: [-1, 0, -1, 0] });
      K.face([P[0], P[1], Q[1], Q[0]], [0, -1, 0], shade(c, 0.6));
      if (rag(i + 1, 1)) K.face([P[1], P[2], Q[2], Q[1]], [1, 0, 0], shade(c, 1.2), { stuff: SKIN.END, grain: [0, 1, 0] });
      if (rag(i - 1, -1)) K.face([P[0], P[3], Q[3], Q[0]], [-1, 0, 0], shade(c, 1.2), { stuff: SKIN.END, grain: [0, 1, 0] });
    }
    K.of();
    // Rail, rubbing strake, keel, stem.
    for (const s of [-1, 1]) for (let i = 0; i < X.length - 1; i++) {
      K.bar(at(X[i], 1.02, s, -0.02), at(X[i + 1], 1.02, s, -0.02), 0.17, 0.09, shade(WET[2], 1.16 + (i % 3) * 0.05), { stuff: W, skip: 'nf' });
      K.bar(at(X[i], 5 / 6, s, 0.05), at(X[i + 1], 5 / 6, s, 0.05), 0.06, 0.08, shade(paint, 0.62), { stuff: W, skip: 'nf' });
    }
    for (let i = 0; i < X.length - 1; i++) K.bar(go(at(X[i], 0, 0), [0, 1, 0], -0.08), go(at(X[i + 1], 0, 0), [0, 1, 0], -0.08), 0.14, 0.2, WET[1], { stuff: W, skip: 'nf' });
    K.line([[3.3, 0.6, 0], [3.5, 1.2, 0], [3.58, 2.1, 0], [3.56, 3.0, 0]], (t) => 0.13 - t * 0.02, (t, j) => (j % 2 ? WET[0] : WET[3]), { sides: 6, stuff: W });
    band(K, [3.57, 2.52, 0], 0.13, 0.03, 0.08, RUST, { sides: 8 });
    // Ribs, fitted inside her skin.
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) K.line([0.05, 0.22, 0.42, 0.66, 1].map((v) => at(-3.2 + k * 0.84, v, s, -0.09)), 0.055, shade(WET[3], 0.96 + rnd(k, 40) * 0.2), { sides: 4, stuff: W });
    // Her flat stern, with the irons a rudder hung on.
    for (let k = 0; k < 5; k++) {
      const [a, b] = [k / 5, (k + 1) / 5 - 0.012];
      const P = [at(-3.64, a, -1), at(-3.64, a, 1), at(-3.64, b, 1), at(-3.64, b, -1)];
      K.next();
      for (const s of [-1, 1]) K.face(P.map(([x, y, z]) => [x + s * 0.03, y, z]), [s, 0, 0], shade(k === 4 ? paint : pick(WET, k, seed), s > 0 ? 0.7 : 1), { stuff: W, grain: [0, 0, 1], rims: [1, 1, 1, 1] });
    }
    for (const y of [0.55, 1.35]) K.box(-3.8, y, -0.05, -3.6, y + 0.1, 0.05, RUST, { stuff: SKIN.IRON, keep: true });
    // Thwarts across her and boards along her bottom.
    for (const [x, c] of [[-1.56, 0], [0, 1], [1.56, 2]]) K.boards([x, 1.44, 1.16], [0, 0, -2.32], [0.3, 0, 0], 2, 0.06, (k) => shade(WET[(c + k) % 4], 1.12), { warp: 0.01 });
    K.boards([-2.8, 0.34, 0.42], [3.6, 0, 0], [0, 0, -0.84], 4, 0.04, (k) => shade(WET[k], 0.9), { ragged: 0.9, both: false });
    for (let k = 0; k < 2; k++) crust(K, (a, b) => [at(-2.6 + a * 5.2, 0.1 + b * 0.4, 1, 0.05), [0, -0.5, 1]], 13, 0.055, seed * 3 + k);
    for (let k = 0; k < 8; k++) weed(K, at(-2.9 + k * 0.72, 0.36 + rnd(k, 50) * 0.3, 1, 0.05), { n: 3, len: 0.5 + rnd(k, 51) * 0.3, w: 0.1, wide: 0.4, out: [0, -0.2, 1], seed: seed * 7 + k });
  });
  // The mast down across her, and its yard with the last of a sail on it.
  drift(K, [[-1.04, 1.5, -0.52], [0.78, 2.24, 0.78], [2.4, 2.64, 1.76], [3.86, 2.84, 2.52]], 0.17, 0.1, WET[2]);
  for (const t of [0.3, 0.62]) band(K, lerp3([-1.04, 1.5, -0.52], [3.86, 2.84, 2.52], t), 0.15, 0.03, 0.1, RUST, { sides: 8, axis: unit([4.9, 1.34, 3.04]) });
  const [y0, y1] = [[-0.35, 2.42, 1.42], [3.95, 2.68, 2.86]];
  drift(K, [y0, lerp3(y0, y1, 0.5), y1], 0.09, 0.07, WET[0]);
  lash(K, [3.5, 2.7, 2.6], unit(sub(y1, y0)), 0.17, 4, { color: LINE, thick: 0.03 });
  const [nu, nv] = [11, 6];
  K.cloth(nu, nv, (i, j) => {
    const [u, v] = [i / nu, j / nv];
    const p = lerp3(lerp3(y0, y1, 0.16), lerp3(y0, y1, 0.97), u);
    const fold = Math.sin(i * 1.7 + v * 1.4) * 0.13 * (0.3 + v);
    const drop = 1.9 + Math.sin(u * 5 + seed) * 0.34;
    return [p[0] - 0.32 * fold, Math.max(0.05 + 0.03 * (i % 2), p[1] - v * drop), p[2] + 0.95 * fold + v * v * 0.24];
  }, (i, j) => (j > 1 && vnoise(i * 0.55 + 3, j * 0.7, seed + 11) > 0.62 ? null : shade((i % 4 === 1 ? 0x9a5a44 : 0xc2baa0), 0.84 + rnd(i, 60) * 0.16)), { out: [-0.3, 0, 0.95], thin: 0.012, seams: true });
  for (let k = 0; k < 5; k++) {
    const p = lerp3(y0, y1, 0.2 + k * 0.18);
    lash(K, p, unit(sub(y1, y0)), 0.095, 1, { color: LINE, thick: 0.028 });
  }
  // The net run out over her side, floats along its foot.
  mesh(K, (u, v) => {
    const x = -1.9 + u * 2.1 - v * 0.28 + u * v * 0.3;
    const w = Math.sin(v * Math.PI * 0.5);
    return [x + Math.sin(v * 5 + u * 4) * 0.03, 1.62 - v * 1.5 - Math.sin(u * 7) * 0.04 * v, 1.06 + w * 1.45 + Math.sin(u * 6 + v * 3) * 0.05];
  }, [2.1, 2.3], 0x857a56, { cell: 0.34, r: 0.018, floats: null });
  for (let k = 0; k < 3; k++) {
    const c = [-1.56 + k * 0.78, 0.2, 2.5 + (k % 2) * 0.13];
    K.orb(c, 0.2, [0x3f9c86, 0x57b7a4, 0x2f8478][k], { rows: 7, sides: 10, stuff: SKIN.ICE });
    for (let q = 0; q < 3; q++) K.line(Array.from({ length: 7 }, (_, i) => [c[0] + Math.sin((i / 6) * Math.PI) * Math.cos(q * 2.09) * 0.21, c[1] + Math.cos((i / 6) * Math.PI) * 0.21, c[2] + Math.sin((i / 6) * Math.PI) * Math.sin(q * 2.09) * 0.21]), 0.014, LINE, { sides: 3, ends: false });
  }
  K.in([-2.7, 0.03, 1.95], 0.4, () => K.boards([-0.7, 0.05, 0.1], [1.4, 0, 0], [0, 0, -0.2], 1, 0.05, WET[2], { ragged: 0.3 }));
  for (const [x, z] of [[-2.9, 1.2], [0.6, 1.5], [2.1, 1.0], [-1.0, -1.1]]) tuft(K, [x, 0, z], { n: 5, len: 0.5, w: 0.1, seed: seed + Math.round(x * 3) });
  return done();
}

/**
 * The bow of a great ship, come in through the wall of the church: her planking and two wales, the beak under her
 * bowsprit, the drowned lady she was named for holding up a lamp, an anchor still at the cathead. She comes out along +z,
 * her keel at the floor.
 */
export function buildProw(seed = 1) {
  const [K, G, done] = pair(seed);
  const W = SKIN.WOOD;
  const rnd = (a, b = 0) => hash3(a, b, seed, 871);
  const at = (z, v, s, out = 0) => {
    const t = Math.min(1, z / 9.3);
    const keel = t ** 3 * 3.3;
    const full = 3.9 * Math.sqrt(Math.max(0, 1 - t ** (1.7 + v * 1.4)));
    const wide = full * Math.sin(Math.min(1, v * 1.5 + 0.1) * Math.PI * 0.5) * (1 - Math.max(0, v - 0.72) * 0.34);
    return [s * (wide + out), keel + (6.3 + 1.35 * t * t - keel) * v, z + out * t * t * 0.7];
  };
  const Z = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4, 6.3, 7.1, 7.8, 8.4, 8.85, 9.15, 9.3];
  const N = 14;
  const TEAL = [0x2c6468, 0x357278, 0x25565c];
  const port = (i, k) => k === 9 && (i === 1 || i === 4 || i === 7);
  const gone = (i, k, s) => k > 1 && k < 9 && k !== 7 && i < 11 && vnoise(Z[i] * 0.72 + 4, k * 0.36 + s * 9 + 20, seed) > 0.71;
  for (const s of [-1, 1]) {
    for (let k = 0; k < N; k++) for (let i = 0; i < Z.length - 1; i++) {
      const [v0, v1] = [k / N, (k + 1) / N];
      const q = (z, v, o) => at(z, v, s, o);
      const mid = at((Z[i] + Z[i + 1]) / 2, (v0 + v1) / 2, s);
      const out = go(sub(mid, [0, mid[1] + (0.5 - Math.min(0.5, v0)) * 1.6, mid[2] - (i / 13) * 2]), [0, 0, 1], 0.1);
      if (gone(i, k, s) || port(i, k)) {
        // Through the hole: the dark of her hold.
        K.next();
        K.face([q(Z[i], v0, -0.42), q(Z[i + 1], v0, -0.42), q(Z[i + 1], v1, -0.42), q(Z[i], v1, -0.42)], out, port(i, k) ? 0x0c0d0e : 0x1b1511, { stuff: W, grain: [0, 0, 1] });
        continue;
      }
      const rag = (j, e) => (j >= 0 && j < Z.length - 1 && gone(j, k, s) ? e * (0.12 + rnd(i * 20 + k, s) * 0.4) : 0);
      const [a, b] = [Z[i] + rag(i - 1, -1), Z[i + 1] + rag(i + 1, 1)];
      const run = Math.floor((i + k * 3) / 4);
      let c = shade(pick(WET, run * 9 + k + (s > 0 ? 70 : 0), seed), 0.9 + rnd(run, k + 20) * 0.24);
      if (k > 10) c = shade(TEAL[(run + k) % 3], 0.92 + rnd(run, k + 40) * 0.2);
      else if (k < 5) c = mix(c, 0x46603e, 0.42 - k * 0.07);
      const P = [q(a, v0, 0.035), q(b, v0, 0.035), q(b, v1, 0), q(a, v1, 0)];
      K.next();
      K.of(W, 'z');
      K.face(P, out, c, { rims: [-1, (i + k * 2) % 4 === 3 ? -1 : 0, -1, (i + k * 2) % 4 === 0 ? -1 : 0] });
      for (const [e, z] of [[1, b], [-1, a]]) if (rag(i + e, 1)) K.face([q(z, v0, 0.035), q(z, v1, 0), q(z, v1, -0.14), q(z, v0, -0.11)], [0, 0, e], shade(c, 1.24), { stuff: SKIN.END, grain: [0, 1, 0] });
      if (gone(i, k + 1, s)) K.face([P[3], P[2], q(b, v1, -0.14), q(a, v1, -0.14)], [0, 1, 0], shade(c, 1.1));
      if (gone(i, k - 1, s)) K.face([P[0], P[1], q(b, v0, -0.12), q(a, v0, -0.12)], [0, -1, 0], shade(c, 0.6));
      if (k > 10) K.face([q(a, v0, -0.1), q(b, v0, -0.1), q(b, v1, -0.12), q(a, v1, -0.12)], go([0, 0, 0], out, -1), shade(WET[k % 4], 0.86), { rims: [-1, 0, -1, 0] });
    }
    K.of();
    // Frames, seen where her planks are gone.
    for (let i = 0; i < 9; i++) K.line([0.12, 0.3, 0.46, 0.64].map((v) => at(0.45 + i * 0.9, v, s, -0.22)), 0.13, shade(WET[1], 0.9 + rnd(i, 60) * 0.2), { sides: 4, stuff: W, ends: false });
    // The wales, one of black oak and one carved and gilded, and her rail.
    for (let i = 0; i < Z.length - 1; i++) {
      K.bar(at(Z[i], 0.52, s, 0.06), at(Z[i + 1], 0.52, s, 0.06), 0.2, 0.36, shade(WET[1], 0.76), { stuff: W, skip: 'nfc' });
      K.bar(at(Z[i], 0.745, s, 0.05), at(Z[i + 1], 0.745, s, 0.05), 0.18, 0.26, GILT, { stuff: SKIN.BRASS, skip: 'nf' });
      K.bar(at(Z[i], 1.01, s, -0.06), at(Z[i + 1], 1.01, s, -0.06), 0.36, 0.14, shade(WET[2], 1.14), { stuff: W, skip: 'nf' });
      if (i < 10) for (let q = 0; q < 2; q++) {
        const p = at(Z[i] + 0.22 + q * 0.44, 0.745, s, 0.16);
        K.turn(p, unit([s, 0, i * 0.05]), [[0.1, 0], [0.09, 0.03, shade(GILT, 1.14)], [0, 0.06, shade(GILT, 1.2)]], { sides: 6, stuff: SKIN.BRASS });
      }
    }
    // Ports with their lids up.
    for (const i of [1, 4, 7]) {
      const [a, b] = [Z[i] + 0.04, Z[i + 1] - 0.04];
      const [p, q, u, v] = [at(a, 9 / N, s, 0.06), at(b, 9 / N, s, 0.06), at(b, 10 / N, s, 0.06), at(a, 10 / N, s, 0.06)];
      for (const [m, n] of [[p, q], [q, u], [v, p]]) K.bar(m, n, 0.12, 0.12, shade(WET[2], 0.9), { stuff: W });
      const lift = (w) => [w[0] + s * 0.5, w[1] + 0.2, w[2]];
      K.next();
      K.of(W, 'z');
      K.face([v, u, lift(u), lift(v)], [s * 0.2, 1, 0], TEAL[0], { rims: [1, 1, 1, 1] });
      K.face([v, u, lift(u), lift(v)].map(([x, y, z]) => [x, y - 0.06, z]), [0, -1, 0], 0x7a2c26, { rims: [1, 1, 1, 1] });
      K.face([lift(v), lift(u), go(lift(u), [0, 1, 0], -0.06), go(lift(v), [0, 1, 0], -0.06)], [s, 0, 0], shade(TEAL[0], 1.2));
      K.of();
    }
    crust(K, (a, b) => {
      const p = at(a * 8, 0.08 + b * 0.3, s, 0.04);
      return [p, [s, -0.5, 0.2]];
    }, 34, 0.085, seed + s);
    for (let k = 0; k < 13; k++) {
      const z = 0.4 + rnd(k, 70 + s) * 7.6;
      weed(K, at(z, k < 8 ? 0.36 + rnd(k, 72 + s) * 0.12 : 0.74, s, 0.12), { n: 4, len: 0.8 + rnd(k, 74 + s) * 0.8, w: 0.14, wide: 0.7, side: [0, 0, 1], out: [s, -0.15, 0.1], seed: seed * 5 + k + s * 40 });
    }
    // Head rails sweeping in under the bowsprit, the cathead, a stay.
    K.line([[s * 1.35, 6.45, 8.7], [s * 0.95, 6.2, 9.4], [s * 0.5, 6.12, 10.0], [s * 0.08, 6.25, 10.65]], (t) => 0.17 - t * 0.05, (t, j) => shade(GILT, j % 2 ? 0.9 : 1.05), { sides: 6, stuff: SKIN.BRASS });
    K.line([[s * 1.2, 5.6, 8.75], [s * 0.7, 5.45, 9.4], [s * 0.1, 5.6, 10.1]], (t) => 0.13 - t * 0.04, shade(GILT, 0.8), { sides: 6, stuff: SKIN.BRASS });
    for (let k = 0; k < 3; k++) K.bar([s * (1.15 - k * 0.36), 6.3 - k * 0.04, 9.05 + k * 0.42], [s * (1.0 - k * 0.32), 5.52, 9.0 + k * 0.38], 0.1, 0.1, WET[2], { stuff: W });
    K.bar([s * 1.8, 7.35, 7.5], [s * 3.1, 7.5, 8.45], 0.36, 0.4, WET[0], { stuff: W, to: [0.86, 0.86] });
    K.disc([s * 3.115, 7.5, 8.465], unit([s * 1.3, 0.15, 0.95]), 0.13, GILT, { sides: 8, stuff: SKIN.BRASS });
    K.line([[s * 2.1, 7.5, 6.6], [s * 1.3, 7.75, 8.6], [s * 0.6, 8.3, 10.8], [0, 9.2, 13.2]], 0.05, LINE, { sides: 4, ends: false });
  }
  // Her deck, some of its boards gone.
  for (let i = 0; i < Z.length - 2; i++) for (let k = 0; k < 9; k++) {
    if (vnoise(k * 0.5 + 3, Z[i] * 0.7, seed + 2) > 0.7) continue;
    const [a, b] = [at(Z[i], 0.765, 1, -0.12), at(Z[i + 1], 0.765, 1, -0.12)];
    const u = (q) => (q / 9) * 2 - 1;
    K.next();
    K.face([[a[0] * u(k), a[1], a[2]], [a[0] * u(k + 1), a[1], a[2]], [b[0] * u(k + 1), b[1], b[2]], [b[0] * u(k), b[1], b[2]]], [0, 1, 0], shade(pick(WET, k * 5 + (i >> 1), seed), 1.1), { stuff: W, grain: [0, 0, 1], rims: [0, -1, 0, -1] });
  }
  // Stem, beak and bowsprit.
  K.line([[0, -0.3, 6.6], [0, 0.35, 7.8], [0, 1.3, 8.72], [0, 3.3, 9.45], [0, 5.7, 9.62], [0, 7.3, 9.45]], (t) => 0.34 - t * 0.04, (t, j) => shade(WET[j % 2 ? 0 : 3], 0.92), { sides: 7, stuff: W });
  for (let k = 0; k < 4; k++) band(K, lerp3([0, 1.9, 9.02], [0, 5.0, 9.58], k / 3), 0.35, 0.03, 0.1, RUST, { sides: 9 });
  K.line([[0, 5.2, 9.6], [0, 5.7, 10.3], [0, 6.2, 10.9], [0, 7.1, 11.3]], (t) => 0.36 - t * 0.18, (t, j) => shade(GILT, j % 2 ? 0.84 : 1.04), { sides: 7, stuff: SKIN.BRASS });
  drift(K, [[0, 7.2, 7.5], [0, 8.35, 10.7], [0, 9.42, 13.75]], 0.35, 0.21, WET[2]);
  for (const t of [0.42, 0.56, 0.86]) lash(K, lerp3([0, 7.2, 7.5], [0, 9.42, 13.75], t), unit([0, 2.22, 6.25]), 0.33 - t * 0.08, 4, { color: LINE, thick: 0.055 });
  K.line(Array.from({ length: 6 }, (_, k) => [0, 8.05 - Math.sin((k / 5) * Math.PI) * 0.1 - k * 0.42, 10 - k * 0.1]), 0.05, LINE, { sides: 4, ends: false });
  // The lady under it: hair and gown streaming back along the beak, a lamp held up before her.
  const skin = 0xe0d4b8;
  const gown = [0x2f8488, 0x3b9a9a, 0x266c74];
  const N2 = 14;
  const ring = (y, z, rx, rz, tilt, deep) => Array.from({ length: N2 }, (_, k) => {
    const a = (k / N2) * TAU;
    const q = 1 + (k % 2 ? -deep : deep * 0.4);
    return [Math.cos(a) * rx * q, y + Math.sin(a) * tilt, z + Math.sin(a) * rz * q];
  });
  loft(K, [ring(3.1, 10.05, 0.34, 0.3, 0.2, 0.2), ring(3.8, 10.5, 0.52, 0.46, 0.2, 0.16), ring(4.6, 11.0, 0.52, 0.46, 0.16, 0.12), ring(5.2, 11.35, 0.4, 0.34, 0.1, 0.06), ring(5.42, 11.45, 0.36, 0.3, 0.08, 0.02)], (k, j) => shade(gown[(j + k) % 2], j % 2 ? 1.1 : 0.84), { stuff: SKIN.CLOTH, ends: 'a', sharp: 0.96 });
  loft(K, [ring(5.4, 11.45, 0.38, 0.32, 0.08, 0), ring(5.8, 11.62, 0.5, 0.42, 0.06, 0), ring(6.14, 11.68, 0.46, 0.36, 0.04, 0), ring(6.36, 11.66, 0.2, 0.18, 0, 0)], (k, j) => (k === 2 ? skin : shade(gown[1], j % 2 ? 1.06 : 0.94)), { stuff: SKIN.CLOTH, sharp: 0.9 });
  K.line(ring(5.42, 11.45, 0.4, 0.34, 0.08, 0).concat([ring(5.42, 11.45, 0.4, 0.34, 0.08, 0)[0]]), 0.055, GILT, { sides: 4, stuff: SKIN.BRASS, ends: false });
  K.rod([0, 6.32, 11.68], [0, 6.62, 11.78], 0.13, skin, { sides: 8, stuff: W, ends: '' });
  K.orb([0, 6.9, 11.86], [0.28, 0.37, 0.3], skin, { rows: 8, sides: 12, stuff: W });
  K.of(W);
  K.bar([0, 6.98, 12.12], [0, 6.84, 12.2], 0.075, 0.06, shade(skin, 1.05));
  for (const s of [-1, 1]) {
    K.bar([s * 0.05, 7.02, 12.14], [s * 0.18, 7.0, 12.06], 0.05, 0.04, 0x6a3c1c);
    K.orb([s * 0.105, 6.93, 12.115], [0.045, 0.028, 0.03], 0x29434a, { rows: 4, sides: 6 });
  }
  K.bar([-0.07, 6.72, 12.13], [0.07, 6.72, 12.13], 0.04, 0.035, 0xa85a4c);
  K.of();
  for (let k = 0; k < 9; k++) {
    const a = Math.PI + ((k - 4) / 4) * 1.75;
    const o = [Math.sin(a), 0, Math.cos(a)];
    K.line([[o[0] * 0.05, 7.24, 11.8], [o[0] * 0.3, 7.04, 11.84 + o[2] * 0.27], [o[0] * 0.36, 6.6, 11.72 + o[2] * 0.24], [o[0] * 0.44, 5.9, 11.4 + o[2] * 0.2], [o[0] * 0.4 + Math.sin(k) * 0.1, 5.2, 10.9 + o[2] * 0.1]], (t) => 0.115 - t * 0.06, shade(k % 2 ? 0x8a5228 : 0x74421f, 1), { sides: 5, stuff: SKIN.ROPE });
  }
  K.turn([0, 7.1, 11.84], [0, 1, -0.22], [[0.31, 0], [0.33, 0.03, GILT], [0.33, 0.1, GILT], [0.3, 0.12, GILT]], { sides: 12, stuff: SKIN.BRASS });
  for (let k = 0; k < 5; k++) K.orb([Math.sin((k - 2) * 0.5) * 0.33, 7.24 + (k === 2 ? 0.06 : 0), 11.8 + Math.cos((k - 2) * 0.5) * 0.33], 0.05, GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
  const arm = (pts) => {
    K.line(pts, (t) => 0.13 - t * 0.045, skin, { sides: 7, stuff: W });
    K.orb(pts[pts.length - 1], 0.1, skin, { rows: 5, sides: 7, stuff: W });
    K.orb(pts[0], 0.17, gown[0], { rows: 5, sides: 8, stuff: SKIN.CLOTH });
  };
  arm([[0.44, 6.12, 11.68], [0.8, 6.26, 12.22], [0.46, 6.98, 12.82]]);
  arm([[-0.44, 6.12, 11.68], [-0.74, 5.54, 11.86], [-0.2, 5.62, 12.1]]);
  shipLamp(K, G, [0.42, 7.98, 12.9], 0.98, GREEN);
  K.line([[0.45, 7.0, 12.86], [0.62, 7.4, 12.9], [0.42, 7.98, 12.9]], 0.025, VERDI[1], { sides: 4, stuff: SKIN.BRASS });
  // The anchor at her side, hung from the cathead by its ring.
  K.in([3.15, 6.5, 8.55], { yaw: 0.16, size: 3.3 }, () => anchor(K, 0, 0, 0));
  K.chain([[3.06, 7.3, 8.42], [3.12, 6.95, 8.5], [3.15, 6.62, 8.55]], 0.3, mix(IRON, RUST, 0.4));
  weed(K, [3.15, 6.0, 8.68], { n: 4, len: 1.3, w: 0.12, wide: 0.6, seed, back: true });
  return done();
}

/** Half the frames of a boat turned over the way, keel up: the ribs she had, a few planks, her lantern still lit and swinging under it. `half`, metres. */
export function buildKeelArch(half, seed = 1) {
  const [K, G, done] = pair(seed);
  const W = SKIN.WOOD;
  const r = (k) => (hash3(k, 7, 3, seed) - 0.5) * 2;
  const rib = (s, z) => curve([[s * (half + 0.12), -0.36, z], [s * (half + 0.42), 1.75, z], [s * (half + 0.08), 3.62, z], [s * half * 0.72, 5.25, z], [s * half * 0.36, 6.25, z], [0, 6.75, z]], 2);
  for (const [z, w] of [[0, 0.56], [-1.375, 0.48], [1.375, 0.48]]) for (const s of [-1, 1]) {
    const whole = rib(s, z);
    // Fore and aft frames have each lost the head of one side.
    const pts = z * s > 0 || !z ? whole : whole.slice(0, 7);
    for (let k = 0; k < pts.length - 1; k++) {
      const c = shade(pick(WET, (k >> 1) + Math.round(z * 3) + s * 9, seed), 0.92 + hash3(k, s + 2, Math.round(z * 2) + 5, seed) * 0.2);
      K.bar(pts[k], pts[k + 1], w * 0.86, w, k < 3 ? mix(c, 0x4d6040, 0.3) : c, { stuff: W, up: [s, 0.6, 0], skip: k === pts.length - 2 ? 'n' : 'nf', end: 0x8a6a48 });
      if (k % 2 === 1 && k < 9) for (const e of [-1, 1]) K.turn(go(pts[k], [0, 0, e], w * 0.43), [0, 0, e], [[0.07, 0], [0.06, 0.05, 0x8a6a48, SKIN.END], [0, 0.055, 0x8a6a48, SKIN.END]], { sides: 6 });
    }
  }
  // The keel along the top of them, its scarf pinned, and a stringer down each side.
  K.bar([0, 7.02, -2.15], [0, 7.12, 0.1], 0.66, 0.66, WET[0], { stuff: W });
  K.bar([0, 7.12, 0.02], [0, 6.96, 2.15], 0.6, 0.62, WET[2], { stuff: W });
  for (const z of [-0.26, 0.26]) K.box(-0.36, 6.76, z - 0.07, 0.36, 7.48, z + 0.07, mix(IRON, RUST, 0.6), { stuff: SKIN.IRON, keep: true });
  for (const s of [-1, 1]) {
    const pts = rib(s, 0);
    for (let k = 0; k < 7; k++) {
      if (hash3(k, s + 2, 4, seed) < 0.3) continue;
      const f = (0.24 + k * 0.1) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(f));
      const p = lerp3(pts[i], pts[i + 1], f - i);
      const d = unit(sub(pts[i + 1], pts[i]));
      const n = [s * Math.abs(d[1]), Math.abs(d[0]), 0];
      const [z0, z1] = [-1.62 + hash3(k, s + 2, 5, seed) * 1.12, 1.75 - hash3(k, s + 2, 6, seed) * 1.25];
      const o = go(go(p, n, 0.36), d, -0.3);
      K.boards([o[0], o[1], z0], [0, 0, z1 - z0], go([0, 0, 0], d, 0.6), 2, 0.09, (q) => shade(pick(WET, k * 3 + q + s, seed), 1.1), { ragged: 0.5, warp: 0.02 });
    }
    rubble(K, [s * (half + 0.36), 0, 0], [0.55, 1.35], 12, 0.36, SEA, seed + s);
    crust(K, (a, b) => [[s * (half + 0.02), 0.3 + b * 0.9, -1.375 + Math.round(a * 2) * 1.375 + (a * 7 % 1 - 0.5) * 0.3], [-s, 0, 0]], 16, 0.06, seed + s);
    crust(K, (a, b) => [[s * (half + 0.2 + a * 0.36), 0.3 + b * 1.1, 1.625], [0, 0, 1]], 9, 0.06, seed + s + 4);
    for (const z of [-1.4, 0, 1.5]) tuft(K, [s * (half - 0.05), 0, z], { n: 6, len: 0.6, w: 0.12, seed: seed + Math.round(z) + s * 3 });
  }
  // Her lantern on its chain.
  K.chain([[0, 6.8, 0], [0, 6.0, 0], [0, 5.24, 0]], 0.3, mix(IRON, RUST, 0.3));
  shipLamp(K, G, [0, 5.26, 0], 1.62);
  // A net let down on one side, weed on all of it.
  const side = seed % 2 ? 1 : -1;
  mesh(K, (u, v) => {
    const x = half * (0.4 + u * 0.46);
    return [side * (x + v * 0.14 * Math.sin(u * 5 + seed)), 6.1 - u * 1.62 - v * (1.5 + Math.sin(u * Math.PI) * 0.7), 0.42 + v * 0.22 + Math.sin(u * 8 + v * 3) * 0.06];
  }, [2.7, 2.0], 0x857a56, { cell: 0.36, r: 0.02, floats: 'foot' });
  for (let k = 0; k < 9; k++) {
    const x = r(k + 40) * half * 0.8;
    const z = [-1.375, 0, 1.375][k % 3];
    weed(K, [x, 6.35 - Math.abs(x) * 0.2 - (Math.abs(x) / half) ** 2 * 1.2, z + 0.24], { n: 4, len: 0.9 + hash3(k, 4, 1, seed) * 0.9, w: 0.12, wide: 0.4, seed: seed * 5 + k, back: true });
  }
  return done();
}

/** The jawbones of a whale, stood on end and lashed at the top, a bell hung between them. `half`, metres. */
export function buildJawArch(half, seed = 1) {
  const [K, G, done] = pair(seed);
  const B = SKIN.BONE;
  const [old, pale] = [0xb5aa8a, 0xddd4b8];
  for (const s of [-1, 1]) {
    const pts = curve([[s * (half + 0.12), -0.45, 0], [s * (half + 0.62), 1.75, 0], [s * (half + 0.32), 4.0, 0], [s * half * 0.7, 6.25, 0], [s * half * 0.26, 7.5, 0], [-s * 0.38, 8.12, 0]], 3);
    // One long bone: thick at the hinge, a ridge down its outer edge, drawn out thin where the two are bound.
    const N = 10;
    const rings = pts.map((p, k) => {
      const d = unit(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
      const n = unit([d[1], -d[0], 0]);
      const t = k / (pts.length - 1);
      const R = 0.62 - t * 0.35 + Math.exp(-((t - 0.02) ** 2) * 240) * 0.1;
      return Array.from({ length: N }, (_, j) => {
        const a = (j / N) * TAU;
        const q = R * (1 + (j === 0 ? 0.16 : j === 5 ? -0.1 : 0) + (hash3(k, j, s + 2, 872) - 0.5) * 0.06);
        return go(go(p, go([0, 0, 0], n, s), Math.cos(a) * q * 1.06), [0, 0, 1], Math.sin(a) * q * 0.88);
      });
    });
    loft(K, rings, (k, j) => shade(mix(old, pale, Math.min(1, k * 0.09 + (j % 3) * 0.12)), k < 2 ? 0.84 : 0.94 + hash3(k, j, seed, 873) * 0.1), { stuff: B, ends: 'b', sharp: 0.6 });
    // The hinge and the horn of bone over it.
    K.orb([s * (half + 0.34), 0.28, 0], [0.74, 0.8, 0.66], old, { rows: 7, sides: 12, stuff: B });
    loft(K, [[0.36, 0.24, 1.0, 0.5], [0.34, 0.22, 1.7, 0.86], [0.24, 0.16, 2.3, 1.04], [0.1, 0.08, 2.86, 1.12]].map(([a, b, y, x]) => ngon(8, a, y, { rz: b, x: s * (half + x) })), (k, j) => shade(pale, 0.86 + ((j + k) % 3) * 0.07), { stuff: B });
    rubble(K, [s * (half + 0.3), 0, 0.12], [0.85, 0.8], 11, 0.4, SEA, seed + s);
    crust(K, (a, b) => {
      const q = 0.5 + a * 2.2;
      return [[s * (half + 0.36) + Math.cos(q) * 0.6, 0.7 + b * 1.1, Math.sin(q) * 0.53], [Math.cos(q), 0, Math.sin(q)]];
    }, 20, 0.075, seed + s);
    for (const [x, z] of [[-0.5, 0.7], [0.8, 0.5], [0.4, -0.8]]) tuft(K, [s * (half + 0.3) + x, 0, z], { n: 6, len: 0.6, w: 0.12, seed: seed + Math.round(x * 9) + s });
    // What the sailors who raised it cut in the bone: a wave down its length, a fish, a cross, a boat.
    const on = (t, a, h = 0.012) => {
      const f = t * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(f));
      const p = lerp3(pts[i], pts[i + 1], f - i);
      const d = unit(sub(pts[i + 1], pts[i]));
      const R = (0.62 - t * 0.35) * 0.9;
      return go(go(p, [s * d[1], -s * d[0], 0], a), [0, 0, 1], Math.sqrt(Math.max(0.01, R * R - a * a * 0.72)) + h);
    };
    const mark = (P) => K.line(P.map(([t, a]) => on(t, a)), 0.022, 0x5b4c36, { sides: 3, stuff: SKIN.BARE, ends: false });
    mark(Array.from({ length: 15 }, (_, k) => [0.3 + k * 0.03, Math.sin(k * 1.57) * 0.1 + 0.16]));
    mark([[0.32, -0.12], [0.35, -0.02], [0.39, -0.08], [0.41, -0.18], [0.39, -0.26], [0.35, -0.22], [0.32, -0.12], [0.3, -0.03]]);
    mark([[0.32, -0.12], [0.3, -0.2]]);
    mark([[0.47, -0.12], [0.55, -0.12]]);
    mark([[0.52, -0.02], [0.52, -0.22]]);
    mark([[0.61, -0.02], [0.6, -0.12], [0.61, -0.22]]);
    mark([[0.605, -0.12], [0.67, -0.12], [0.62, -0.02]]);
  }
  // The lashing at its head, and the bell on its rope.
  for (let k = 0; k < 5; k++) K.turn([0, 7.36 + k * 0.17, 0], [0.04 * (k % 2 ? 1 : -1), 1, 0], [[0.62, -0.08], [0.74, -0.03, LINE], [0.74, 0.04, shade(LINE, 1.1)], [0.62, 0.08, LINE]], { sides: 14, stuff: SKIN.ROPE, squash: 0.62 });
  for (const s of [-1, 1]) K.line([[s * 0.5, 7.2, 0.3], [0, 7.6, 0.5], [-s * 0.5, 8.1, 0.3]], 0.055, LINE, { sides: 5 });
  K.line([[0, 7.4, 0], [0, 6.24, 0]], 0.06, (t, j) => shade(LINE, j % 2 ? 1 : 0.86), { sides: 6, ends: false });
  K.line([[0.16, 7.3, 0.36], [0.26, 6.7, 0.42], [0.2, 6.3, 0.4]], 0.035, LINE, { sides: 4 });
  bell(K, [0, 6.08, 0], 0.115, { sides: 18, fine: true, tongue: false, seed });
  // A green light where its tongue was.
  K.rod([0, 4.7, 0], [0, 4.36, 0], 0.045, VERDI[3], { sides: 5, stuff: SKIN.BRASS, ends: '' });
  K.turn([0, 4.0, 0], 'y', [[0, -0.06], [0.1, -0.03, VERDI[1]], [0.13, 0.04, VERDI[2]]], { sides: 8, stuff: SKIN.BRASS });
  K.turn([0, 4.3, 0], 'y', [[0.14, 0], [0.12, 0.06, VERDI[2]], [0, 0.1, VERDI[1]]], { sides: 8, stuff: SKIN.BRASS });
  G.orb([0, 4.18, 0], [0.15, 0.17, 0.15], GREEN[1], { rows: 6, sides: 9 });
  for (let k = 0; k < 8; k++) {
    const s = k % 2 ? 1 : -1;
    const x = s * half * (0.24 + (k >> 1) * 0.18);
    weed(K, [x, 7.42 - Math.abs(x) * 0.26 - (Math.abs(x) / half) ** 2 * 0.9, 0.22], { n: 4, len: 1.0 + hash3(k, 1, 4, seed) * 1.0, w: 0.13, wide: 0.4, seed: seed * 7 + k, back: true });
  }
  return done();
}

/* ------------------------------------------------------------ what the fishermen left ------------------------------------------------------------ */

export const STORM_Y = 2.72;

/** A ship's lantern on a driftwood post, a coil of rope and a crust of shells at its foot. */
export function buildStormLamp(seed = 1) {
  const [K, G, done] = pair(seed);
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  const post = [[-0.32, -0.1, 0], [-0.24 + r(1) * 0.16, 1.27, r(2) * 0.16], [-0.31 + r(3) * 0.1, 2.6, 0], [-0.36, 3.56, 0]];
  drift(K, post, 0.18, 0.12, WET[seed % 2 ? 2 : 0]);
  drift(K, [[-0.5, 3.24, 0], [0.06, 3.42, 0], [0.52, 3.36, 0]], 0.1, 0.075, WET[1]);
  drift(K, [[-0.3, 2.6, 0], [0.08, 3.34, 0]], 0.07, 0.06, WET[1]);
  lash(K, [-0.35, 3.3, 0], [0, 1, 0], 0.14, 3, { color: LINE, thick: 0.032 });
  lash(K, [-0.29, 1.72, 0], [0, 1, 0], 0.165, 4, { color: LINE, thick: 0.034 });
  K.line([[-0.29, 1.66, 0.18], [-0.24, 1.4, 0.22], [-0.27, 1.2, 0.2]], 0.026, LINE, { sides: 4 });
  shipLamp(K, G, [0.36, 3.12, 0], 0.88);
  K.line([[0.36, 3.42, 0.02], [0.39, 3.3, 0], [0.36, 3.12, 0]], 0.022, IRON, { sides: 4, stuff: SKIN.IRON });
  rubble(K, [-0.28, 0, 0.04], [0.36, 0.32], 8, 0.21, SEA, seed);
  coil(K, 0.32, 0, 0.25, 0.32, { layers: 3 });
  crust(K, roundAt([-0.31, 0, 0], 0.18, 0.2, 0.95), 12, 0.045, seed);
  weed(K, [-0.24, 1.66, 0.17], { n: 4, len: 0.75, wide: 0.24, seed, back: true });
  tuft(K, [-0.52, 0.05, 0.3], { n: 5, len: 0.42, seed });
  return done();
}

/** Lobster pots in a heap, a coil of line, and glass floats in their nets with a light in them. */
export function buildPots(seed = 1) {
  const [K, G, done] = pair(seed);
  const lay = (x, y, z, yaw, k) => K.in([x, y, z], { yaw, size: 1.62 }, () => lobsterPot(K, 0, 0, 0, 0.88, seed + k, 'x'));
  lay(-0.6, 0, -0.6, 0.06, 1);
  lay(0.5, 0, 0.3, 1.62, 2);
  if (seed % 3) lay(-0.35, 0.66, -0.45, 1.3, 3);
  if (seed % 2) lay(-0.7, 0, 0.7, -0.1, 4);
  for (const [x, z, r, c] of [[0.8, -0.9, 0.3, 0x46b8f0], [1.1, -0.4, 0.2, 0x3fd8b0]]) {
    G.orb([x, r, z], r * 0.93, shade(c, 0.72), { rows: 8, sides: 10, to: 0.5 });
    G.orb([x, r, z], r * 0.93, c, { rows: 8, sides: 10, from: 0.5 });
    // Its net: strands from pole to pole and three rounds of them.
    for (let k = 0; k < 5; k++) K.line(Array.from({ length: 7 }, (_, i) => {
      const [p, a] = [(i / 6) * Math.PI, (k / 5) * TAU + (i / 6) * 0.9];
      return [x + Math.sin(p) * Math.cos(a) * r, r + Math.cos(p) * r, z + Math.sin(p) * Math.sin(a) * r];
    }), r * 0.06, LINE, { sides: 3, ends: false });
    band(K, [x, r, z], r * 0.98, r * 0.1, r * 0.07, LINE, { sides: 10, stuff: SKIN.ROPE });
    K.orb([x, r * 2, z], r * 0.16, LINE, { rows: 3, sides: 6, stuff: SKIN.ROPE });
  }
  coil(K, 0.7, 0, 1.1, 0.46, { layers: 3 });
  K.line([[0.86, 0.05, 0.62], [0.7, 0.05, 0.2], [0.95, 0.04, -0.1], [1.06, 0.34, -0.38]], 0.03, LINE, { sides: 4 });
  tuft(K, [-1.2, 0, 0.1], { n: 5, len: 0.4, seed });
  starfish(K, [0.15, 0.02, -0.95], [0, 1, 0], 0.15, 0xc85c44, seed);
  crust(K, (a, b) => [[-1.15 + a * 1.1, 0.05, -1.05 + b * 0.05], [0, 0.4, -1]], 6, 0.04, seed);
  return done();
}

/** Nets hung to dry along the rock, two poles and a rope, floats down the edge. Its back to -z, 4.2 m wide. */
export function buildNetRack(seed = 1) {
  const [K, , done] = pair(seed);
  for (const [x, k] of [[-1.88, 0], [1.72, 1]]) {
    drift(K, [[x, 0, 0], [x + 0.07 * Math.sin(seed), 1.6, 0.02], [x + 0.05 * Math.sin(seed + 3), 3.56, 0]], 0.13, 0.09, WET[k * 2]);
    lash(K, [x + 0.04, 3.1, 0], [0, 1, 0], 0.11, 3, { color: LINE, thick: 0.03 });
    rubble(K, [x, 0, 0.12], [0.24, 0.1], 5, 0.15, SEA, seed + k, { from: 0, to: 0.5 });
  }
  const top = (u) => 3.08 - Math.sin(u * Math.PI) * 0.52;
  K.line(along([0, 0, 0], [1, 0, 0], 8).map(([u]) => [-1.86 + u * 3.6, top(u) + 0.02, 0.07]), 0.034, LINE, { sides: 5, ends: false });
  // It is drawn up at one side, and lies out from the rock at its foot.
  const at = (u, v) => {
    const long = 1.75 + 0.75 * Math.sin(u * 4.2 + seed * 1.9);
    return [-1.78 + u * 3.44 + Math.sin(v * 3 + u * 5) * 0.04, top(u) - v * long, 0.1 + Math.sin(u * 11 + v * 2.4) * 0.07 * (0.4 + v) + v * 0.16];
  };
  mesh(K, at, [3.44, 2.1], seed % 2 ? 0x6f7f5c : 0x7d7250, { cell: 0.38, r: 0.019, floats: null });
  for (let k = 0; k < 6; k++) {
    const p = at((k + 0.5) / 6, 1);
    K.orb([p[0], p[1] - 0.09, p[2] + 0.02], [0.1, 0.09, 0.1], [0xd8703a, 0x3a9a80, 0xe8dcc0][k % 3], { rows: 5, sides: 8, stuff: SKIN.WOOD });
  }
  for (let k = 0; k < 5; k++) weed(K, at(0.1 + k * 0.2, 0.1 + hash3(k, seed, 1, 844) * 0.5), { n: 2, len: 0.45, w: 0.08, wide: 0.12, seed: seed * 5 + k, back: false });
  starfish(K, go(at(0.36, 0.5), [0, 0, 1], 0.03), [0, 0.1, 1], 0.13, 0xe08a5c, seed);
  return done();
}

/** A great iron anchor, fluke down, its chain run out over the stones. 3.6 m. */
export function buildAnchor(seed = 1) {
  const [K, , done] = pair(seed);
  const metal = mix(IRON, RUST, 0.45);
  const I = SKIN.IRON;
  const shank = unit([1.2, 2.9, 0]);
  const at = (t) => go([-0.6, 0.12, 0], shank, t);
  K.next();
  K.of(I);
  K.bar(at(0), at(3.14), 0.26, 0.3, metal, { to: [0.66, 0.66], stuff: I, up: [1, -0.4, 0] });
  // Its ring, through the eye of it.
  K.line(Array.from({ length: 13 }, (_, k) => go(go(at(3.32), shank, Math.cos((k / 12) * TAU) * 0.27), [shank[1], -shank[0], 0], Math.sin((k / 12) * TAU) * 0.27)), 0.055, mix(IRON, RUST, 0.2), { sides: 6, stuff: I, ends: false });
  // The stock: two halves of oak hooped together across the shank.
  for (const s of [-1, 1]) K.bar(go(at(2.72), [0, 0, 1], 0), go(at(2.72), [0, 0, s], 0.98), 0.26, 0.26, WET[s > 0 ? 0 : 2], { to: [0.62, 0.62], stuff: SKIN.WOOD, up: shank, skip: 'n' });
  for (const z of [-0.62, -0.26, 0.26, 0.62]) K.in(at(2.72), { roll: -0.393 }, () => K.turn([0, 0, z - 0.035], 'z', [[0.17 - Math.abs(z) * 0.06, 0], [0.195 - Math.abs(z) * 0.06, 0, IRON, I], [0.195 - Math.abs(z) * 0.06, 0.07, IRON, I], [0.17 - Math.abs(z) * 0.06, 0.07, IRON, I]], { sides: 4, spin: 0.125, smooth: false }));
  // Arms and flukes.
  const arm = [[-1.42, 1.34, 0], [-1.28, 0.78, 0], [-0.98, 0.36, 0], [-0.58, 0.14, 0], [-0.1, 0.06, 0], [0.42, 0.2, 0], [0.92, 0.56, 0]];
  K.line(arm, (t) => 0.17 - Math.abs(t - 0.5) * 0.14, metal, { sides: 6, stuff: I });
  for (const [p, f, o] of [[[-1.36, 1.1, 0], unit([-0.2, 1, 0]), [1, 0.2, 0]], [[0.72, 0.44, 0], unit([0.75, 0.62, 0]), [-0.62, 0.75, 0]]]) {
    const q = (a, b, d) => go(go(go(p, f, b), [0, 0, 1], a), o, 0.06 + d);
    cut(K, [[-0.1, -0.34], [0.1, -0.34], [0.3, 0.02], [0, 0.46], [-0.3, 0.02]], q, 0, 0.06, IRON, { stuff: I });
  }
  const pts = Array.from({ length: 13 }, (_, k) => [0.86 + k * 0.085 + Math.sin(k) * 0.1, Math.max(0.09, 3.0 - k * 0.52), 0.1 + Math.max(0, k - 5) * 0.2]);
  K.chain(pts, 0.32, mix(IRON, RUST, 0.6));
  rubble(K, [-0.05, 0, 0], [1.0, 0.5], 12, 0.26, SEA, seed);
  crust(K, (a, b) => [[-0.52 + b * 0.3, 0.3 + b * 0.75, 0.15], [-0.2, 0, 1]], 11, 0.055, seed);
  crust(K, (a) => [[-1.2 + a * 0.5, 0.75 - a * 0.42, 0.1], [0, 0.2, 1]], 6, 0.05, seed + 3);
  weed(K, [0.36, 2.44, 0.12], { n: 4, len: 0.95, wide: 0.2, seed, back: true });
  weed(K, [0.52, 2.62, 0.7], { n: 3, len: 0.6, wide: 0.1, side: [0, 0, 1], out: [1, 0, 0], seed: seed + 1, back: true });
  tuft(K, [-0.2, 0, 0.62], { n: 6, len: 0.5, seed });
  return done();
}

/** A candle set afloat on a bit of planking, for somebody. */
export function buildVotive(seed = 1) {
  const [K, G, done] = pair(seed);
  K.boards([-0.41, 0.085, 0.25], [0.82, 0, 0], [0, 0, -0.5], 3, 0.06, (k) => shade(pick(WET, k, seed), 1.1), { ragged: 0.14, both: false, warp: 0.012 });
  taper(K, G, [0.02, 0.08, 0], 0.16 + (seed % 3) * 0.08, 0.075, GREEN, { size: 0.22, sides: 6, seed });
  if (seed === 2) for (const [x, z, a] of [[-0.27, 0.14, 0.4], [-0.2, -0.13, 2.1], [0.25, 0.1, 4]]) strand(K, [0, 0.05, 0.1].map((t) => [x + Math.cos(a) * t, 0.098 + t * 0.3, z + Math.sin(a) * t]), 0.09, 0xf0a0b4, [0, 1, 0], { back: false });
  return done();
}
