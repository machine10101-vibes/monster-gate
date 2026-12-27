import { mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { go } from './cutKit.js';
import { figure } from './furnish.js';
import { Wall, archPts, archRing, ashlar, battlement, block, coneRoof, corbels, corners, course, flat, fourWalls, onWall, paving, roundBattlement, roundCorbels, roundWall, wallBanner } from './falenstineKit.js';
import { archRing as cutRing, pointedPath } from './dwarfKit.js';
import { pavilion } from './falenstineWalls.js';
import { TAU, buttress, coping, footing, gateFace, lancet, pinnacle, portcullis, trio, vault } from './castleParts.js';

/**
 * Dawnspire: the Holy Knight's castle. White marble, gilt courses, blue glass and a cross on every roof. Every piece faces
 * +z and is turned into place by `raiseKeep` (keeps.js), which also has its obstacles: the sizes each piece gives are those.
 */

const KS = 0.2;
const MARBLE = [0xece9e1, 0xe0dcd2, 0xf4f1ea, 0xd6d1c6];
const JOINT = 0xa39d8f;
const TRIM = 0xf3efe6;
const GOLD = 0xe6b94a;
const GLASS = [0x3f86e8, 0x5aa0f4, 0x7fc0ff, 0xbfe4ff];
const ROOF = [0x3c5d9a, 0x34528a, 0x4a6cae, 0x2e4a80];
const FLOOR = MARBLE.map((c) => shade(c, 0.84));
const CLOTH = 0x3a6ec8;
const O = [0, 0, 0];
const STONE = { row: 0.68, long: 1.4, tones: MARBLE, mortar: JOINT, out: 0.03 };
const LIGHT = { color: TRIM, t: 0.2, out: 0.18, trans: 3, mull: 1, lead: 0xb8923c };

/** A gilt string course. */
const gilt = (K, wall, y, o = {}) => course(K, wall, y, { h: 0.16, out: 0.1, color: GOLD, stuff: SKIN.BRASS, slope: 0.03, ...o });
/** A gilt ring round a drum. */
const giltRing = (K, r, y, out = 0.2, h = 0.34) => K.turn(O, 'y', [[r, y], [r + out * 0.7, y + h * 0.12, TRIM, SKIN.STONE], [r + out * 0.7, y + h * 0.36, TRIM, SKIN.STONE], [r + out, y + h * 0.4, GOLD, SKIN.BRASS], [r + out, y + h * 0.8, GOLD, SKIN.BRASS], [r, y + h, GOLD, SKIN.BRASS]], { sides: 28, smooth: false });

/** A gilt cross on a knop, its foot at height y0 and its head at y1, a light where its arms meet. */
function crossTop(K, G, [x, , z], y0, y1) {
  const h = y1 - y0;
  const w = h * 0.075;
  K.turn([x, y0, z], 'y', [[w * 2.6, 0], [w * 1.5, h * 0.08, GOLD], [w * 0.9, h * 0.13, GOLD], [w * 1.9, h * 0.19, GOLD], [w * 1.9, h * 0.23, GOLD], [w * 0.7, h * 0.3, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  const c = [x, y0 + h * 0.68, z];
  for (const [d, l] of [[[0, 1, 0], h * 0.32], [[0, -1, 0], h * 0.4], [[1, 0, 0], h * 0.24], [[-1, 0, 0], h * 0.24]]) {
    K.bar(c, go(c, d, l * 0.72), w, w, GOLD, { stuff: SKIN.BRASS });
    K.bar(go(c, d, l * 0.72), go(c, d, l), w * 1.1, w * 1.05, shade(GOLD, 1.06), { stuff: SKIN.BRASS, to: [2, 1.5] });
  }
  for (const s of [-1, 1]) G.turn(go(c, [0, 0, s], w * 0.45), [0, 0, s], [[w * 0.95, 0], [w * 0.6, w * 0.4, 0xfff0b0], [0, w * 0.55, 0xffffff]], { sides: 8 });
}

/** A Latin cross in gilt relief on a wall, `h` tall about (l, y). */
function crossOn(K, wall, l, y, h, d = 0.1, color = GOLD) {
  onWall(K, wall, l, y, 0, () => {
    const w = h * 0.1;
    K.box(-w / 2, -h * 0.5, 0, w / 2, h * 0.5, d, color, { stuff: SKIN.BRASS, skip: 'a' });
    K.box(-h * 0.27, h * 0.1, 0, h * 0.27, h * 0.1 + w, d + 0.012, color, { stuff: SKIN.BRASS, skip: 'a' });
    for (const [x, yy] of [[0, h * 0.5], [0, -h * 0.5], [h * 0.27, h * 0.1 + w / 2], [-h * 0.27, h * 0.1 + w / 2]]) K.turn([x, yy, 0], 'z', [[w * 1.05, 0], [w * 0.95, d * 1.2, color], [0, d * 1.5, color]], { sides: 8, stuff: SKIN.BRASS });
  });
}

/** A rose window of radius r about (l, y): petals of graded glass round a hub, a ring of roundels, gilt tracery, stone round it. */
function rose(K, G, W, wall, l, y, r, n = 12) {
  onWall(K, wall, l, y, 0, () => W.in(wall.at(l, y, 0), Math.atan2(wall.n[0], wall.n[2]), () => G.in(wall.at(l, y, 0), Math.atan2(wall.n[0], wall.n[2]), () => {
    const P = (a, q, z) => [Math.cos(a) * q, Math.sin(a) * q, z];
    W.of(SKIN.BARE);
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
      W.face([P(a, r * 0.2, 0.07), P(b, r * 0.2, 0.07), P(b, r * 0.46, 0.07), P(a, r * 0.46, 0.07)], [0, 0, 1], k % 2 ? GLASS[3] : 0xffe6a8);
      W.face([P(a, r * 0.46, 0.07), P(b, r * 0.46, 0.07), P(b, r * 0.72, 0.07), P(a, r * 0.72, 0.07)], [0, 0, 1], GLASS[k % 2 ? 2 : 1]);
      W.face([P(a, r * 0.72, 0.07), P(b, r * 0.72, 0.07), P(b, r, 0.07), P(a, r, 0.07)], [0, 0, 1], GLASS[k % 2 ? 0 : 1]);
      K.bar(P(a, r * 0.18, 0.1), P(a, r * 0.74, 0.1), 0.06, 0.1, GOLD, { up: [0, 0, 1], stuff: SKIN.BRASS });
      // The petal's round head and the roundel beyond it.
      const h = 4;
      for (let j = 0; j < h; j++) {
        const q = (i) => {
          const t = a + (b - a) * (i / h);
          return P(t, r * (0.72 + Math.sin((i / h) * Math.PI) * 0.09), 0.1);
        };
        K.bar(q(j), q(j + 1), 0.055, 0.1, GOLD, { up: [0, 0, 1], stuff: SKIN.BRASS, skip: 'nf' });
      }
      K.turn(P(a, r * 0.885, 0.06), 'z', [[r * 0.062, 0], [r * 0.105, 0, GOLD], [r * 0.105, 0.09, GOLD], [r * 0.062, 0.09, GOLD]], { sides: 8, stuff: SKIN.BRASS, smooth: false });
      G.disc(P(a, r * 0.885, 0.075), 'z', r * 0.07, k % 2 ? 0xffe6a8 : 0xe8f6ff, { sides: 8 });
    }
    K.turn([0, 0, 0], 'z', [[r * 0.24, 0.05], [r * 0.24, 0.16, GOLD], [r * 0.15, 0.17, GOLD]], { sides: n, stuff: SKIN.BRASS, smooth: false });
    G.turn([0, 0, 0], 'z', [[r * 0.16, 0.12], [r * 0.1, 0.2, 0xfff0b0], [0, 0.22, 0xffffff]], { sides: 10 });
    K.turn([0, 0, 0], 'z', [[r * 0.985, 0.04], [r * 0.985, 0.2, GOLD, SKIN.BRASS], [r * 1.06, 0.22, GOLD, SKIN.BRASS]], { sides: n * 2, smooth: false });
    // Voussoirs all the way round.
    for (let k = 0; k < n * 2; k++) {
      const g = 0.006;
      const [a, b] = [(k / (n * 2)) * TAU + g, ((k + 1) / (n * 2)) * TAU - g];
      K.next();
      K.of(SKIN.STONE).hexa([P(a, r * 1.05, 0), P(b, r * 1.05, 0), P(b, r * 1.27, 0), P(a, r * 1.27, 0), P(a, r * 1.05, 0.3), P(b, r * 1.05, 0.3), P(b, r * 1.25, 0.24), P(a, r * 1.25, 0.24)], k % 2 ? TRIM : MARBLE[1], { skip: 'n' });
    }
    K.of();
  })));
}

/** The blue cloth of the house with its white cross. */
const cloth = (K, wall, l, y, w, h, seed) => wallBanner(K, wall, l, y, w, h, {
  color: CLOTH, d: 0.22, seed, nu: 6, nv: 9,
  badge: (J, z) => {
    const b = (x0, y0, x1, y1) => J.box(x0, y0, z((x0 + x1) / 2, -(y0 + y1) / 2) - 0.02, x1, y1, z((x0 + x1) / 2, -(y0 + y1) / 2) + 0.03, 0xf2f0ea, { stuff: SKIN.CLOTH, skip: 'a' });
    b(-w * 0.055, -h * 0.68, w * 0.055, -h * 0.22);
    b(-w * 0.26, -h * 0.4, w * 0.26, -h * 0.4 + w * 0.11);
  },
});

/** A parapet along a wall on corbels: its foot at y, `h` to the crenels, merlons over it. */
function parapet(K, wall, y, { out = 0.4, h = 1, m = 1, ends = false, step = 0.85 } = {}) {
  corbels(K, wall, y, { step, w: 0.3, h: 0.52, out: out - 0.03, color: TRIM });
  const e = ends ? out : 0;
  const f = new Wall(wall.at(-e, 0, out), wall.u, wall.len + e * 2);
  block(K, f, 0, f.len, y, y + 0.28, -out - 0.1, 0.05, TRIM, { skip: 'a' });
  ashlar(K, f, y + 0.28, y + h, { ...STONE, row: 0.4, long: 1.1, seed: 5 });
  // Its inner face, and gilt along the crenels.
  K.next();
  K.of(SKIN.STONE, wall.u).face([f.at(0, y + 0.28, -0.42), f.at(f.len, y + 0.28, -0.42), f.at(f.len, y + h, -0.42), f.at(0, y + h, -0.42)], go(O, wall.n, -1), MARBLE[1]);
  K.of();
  block(K, f, -0.03, f.len + 0.03, y + h, y + h + 0.12, -0.46, 0.06, GOLD, { stuff: SKIN.BRASS, skip: 'n' });
  if (m) battlement(K, f, y + h + 0.12, { w: 0.98, gap: 0.66, h: m, thick: 0.42, color: MARBLE[0], cap: TRIM });
}

/* --------------------------------- walls --------------------------------- */

export function buildHolyWall(len, seed = 2) {
  const [K, G, W] = trio(seed + 20);
  const L = len * KS;
  const z = 1.8;
  const front = new Wall([-L / 2, 0, z], [1, 0, 0], L);
  const back = new Wall([L / 2, 0, -z], [-1, 0, 0], L);
  footing(K, front, 1.3, 0.2, MARBLE, TRIM, { seed, wide: 0, mortar: JOINT });
  footing(K, back, 1.0, 0.18, MARBLE, TRIM, { seed: seed + 1, wide: 0, mortar: JOINT });
  ashlar(K, front, 1.3, 8, { ...STONE, seed: seed + 2 });
  ashlar(K, back, 1, 8.1, { ...STONE, seed: seed + 3 });
  gilt(K, front, 2.05, { ends: false });
  gilt(K, front, 6.95, { ends: false });
  gilt(K, back, 6.7, { ends: false });
  parapet(K, front, 8);
  course(K, back, 8, { h: 0.24, out: 0.16, color: TRIM, ends: false });
  block(K, back, 0, L, 8.24, 8.8, -0.38, 0.02, MARBLE[0], { skip: 'n' });
  block(K, back, 0, L, 8.8, 8.92, -0.44, 0.08, GOLD, { stuff: SKIN.BRASS, skip: 'n' });
  paving(K, -L / 2, -z, L / 2, z + 0.1, 8.24, { tones: FLOOR, size: 1.5 });
  const n = Math.max(2, Math.round(L / 7.3));
  for (let k = 1; k < n; k++) {
    const l = (k * L) / n;
    buttress(K, front, l, [[3.6, 1.0, 0.8], [6.1, 0.82, 0.74], [7.7, 0.62, 0.66]], MARBLE, { trim: GOLD });
    pinnacle(K, [l - L / 2, 7.55, z + 0.62], 3.9, 0.42, MARBLE, { trim: GOLD });
    G.orb([l - L / 2, 11.45, z + 0.62], 0.09, 0xfff0b0, { rows: 3, sides: 6 });
    buttress(K, back, L - l, [[6.4, 0.42, 0.6]], MARBLE, { trim: GOLD, slope: 0.4 });
  }
  for (let k = 0; k < n; k++) {
    const l = ((k + 0.5) * L) / n;
    if (k % 2 === (n > 4 ? 1 : 0)) {
      lancet(K, W, front, l, 2.75, 0.95, 4.0, GLASS, { ...LIGHT, hood: true });
      for (const s of [-1, 1]) lancet(K, W, front, l + s * 1.55, 2.75, 0.8, 3.2, GLASS, LIGHT);
    } else {
      cloth(K, front, l, 7.75, 1.7, 4.9, seed + k);
      for (const s of [-1, 1]) lancet(K, W, front, l + s * 1.85, 2.75, 0.8, 3.5, GLASS, { ...LIGHT, hood: true });
    }
    // The court's side: a blind arch to each bay with a gilt cross in it.
    const b = L - l;
    archRing(K, back, archPts(b, 1.6, Math.min(4, L / n - 2.2), 4.4, 'point', 8), { t: 0.24, out: 0.16, color: TRIM, foot: true });
    crossOn(K, back, b, 3.7, 1.7, 0.08);
  }
  for (const [x, s] of [[-L / 2, -1], [L / 2, 1]]) K.of(SKIN.STONE).face([[x, 0, -z], [x, 0, z], [x, 8.3, z], [x, 8.3, -z]], [s, 0, 0], MARBLE[1]);
  K.of();
  return { parts: pieces(K, G, W), w: L, d: 18 * KS, h: 52 * KS };
}

/* -------------------------------- towers --------------------------------- */

/** A slated spire with gilt ribs and lit dormers, a cross on its point. */
function spire(K, G, W, c, y0, r, y1, { ribs = 8, dormers = 4, cross = 4, seed = 1, dy = 0.16 } = {}) {
  const flare = 0.12;
  const R = (t) => r * ((1 - t) * (1 - flare) + flare * (1 - t) ** 5);
  coneRoof(K, c, y0, r, y1, { tones: ROOF, row: 0.72, wide: 0.7, seed, inner: r - 0.5, flare });
  const P = (a, t, o) => [c[0] + Math.cos(a) * (R(t) + o), y0 + (y1 - y0) * t, c[2] + Math.sin(a) * (R(t) + o)];
  for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU;
    K.line(Array.from({ length: 9 }, (_, j) => P(a, j / 8.2, 0.1)), 0.075, GOLD, { sides: 4, stuff: SKIN.BRASS });
  }
  for (let k = 0; k < dormers; k++) {
    const a = ((k + 0.5) / dormers) * TAU;
    const [w, h] = [r * 0.3, r * 0.52];
    const y = y0 + (y1 - y0) * dy;
    const f = flat(c, R(dy) + 0.12, a, w);
    // Cheeks, a lit light, a little roof of its own.
    const deep = -r * 0.32;
    block(K, f, 0, w, y - 0.1, y + h * 0.72, deep, 0, MARBLE[0], { skip: 'an' });
    lancet(K, W, f, w / 2, y + 0.06, w * 0.46, h * 0.84, [GLASS[2], GLASS[3]], { ...LIGHT, t: 0.1, out: 0.1, trans: 1, sill: false });
    const m = f.at(w / 2, y + h * 1.32, 0.16);
    const back = f.at(w / 2, y + h * 1.32, deep - r * 0.2);
    for (const s of [0, 1]) {
      const e = f.at(s ? w + 0.14 : -0.14, y + h * 0.66, 0.16);
      const eb = f.at(s ? w + 0.14 : -0.14, y + h * 0.66, deep);
      K.next();
      K.of(SKIN.STONE).face([e, eb, back, m], [f.u[0] * (s ? 1 : -1), 0.7, f.u[2] * (s ? 1 : -1)], ROOF[s + 1], { rims: [1, 0, 1, 1] });
      K.of();
      K.bar(e, m, 0.09, 0.09, GOLD, { stuff: SKIN.BRASS });
    }
    K.next();
    K.of(SKIN.STONE).face([f.at(0, y + h * 0.7, 0.03), f.at(w, y + h * 0.7, 0.03), f.at(w / 2, y + h * 1.26, 0.03)], f.n, MARBLE[0]);
    K.of();
  }
  if (cross) crossTop(K, G, c, y1 - 0.5, y1 + cross);
}

export function buildHolyTower(seed = 1) {
  const [K, G, W] = trio(seed + 40);
  const r = 3.8;
  K.turn(O, 'y', [[4.4, 0], [4.36, 1.3, shade(MARBLE[1], 0.96)], [4.36, 1.42, GOLD, SKIN.BRASS], [3.84, 2.4, TRIM]], { sides: 28, stuff: SKIN.STONE });
  roundWall(K, O, r, 2.3, 17, { ...STONE, seed: seed + 3 });
  for (const y of [6.7, 11.5]) giltRing(K, r, y);
  [[2.95, 0], [7.6, 0.125], [12.4, 0]].forEach(([y, off], q) => {
    for (let k = 0; k < 4; k++) lancet(K, W, flat(O, r + 0.05, (k / 4 + off) * TAU, 1.8), 0.9, y, 0.85, q === 1 ? 3 : 3.2, GLASS, { ...LIGHT, hood: q === 1 });
  });
  roundCorbels(K, O, r, 17, { m: 22, out: 0.68, h: 0.8, w: 0.36, color: TRIM });
  const R = 4.55;
  K.turn(O, 'y', [[r - 0.2, 17], [R, 17, shade(TRIM, 0.8)], [R, 17.3, TRIM], [R + 0.06, 17.32, GOLD, SKIN.BRASS], [R + 0.06, 17.46, GOLD, SKIN.BRASS], [R - 0.06, 17.5, TRIM], [R - 0.62, 17.5, TRIM], [R - 0.62, 18.6, 0x3a3d48, SKIN.DARK]], { sides: 28, stuff: SKIN.STONE, smooth: false });
  roundWall(K, O, R - 0.08, 17.5, 18.5, { ...STONE, row: 0.5, long: 1, seed: 9 });
  K.turn(O, 'y', [[R - 0.04, 18.5], [R - 0.02, 18.62, GOLD, SKIN.BRASS], [R - 0.5, 18.62, GOLD, SKIN.BRASS], [R - 0.5, 17.6, MARBLE[1], SKIN.STONE]], { sides: 28, smooth: false });
  roundBattlement(K, O, R - 0.04, 18.62, { m: 14, h: 1.15, thick: 0.42, color: MARBLE[0], cap: TRIM });
  spire(K, G, W, O, 18.4, 4.02, 33.4, { cross: 3.8, seed });
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    pinnacle(K, [Math.cos(a) * R, 17.2, Math.sin(a) * R], 4.4, 0.34, MARBLE, { trim: GOLD });
  }
  return { parts: pieces(K, G, W), r: 4.4, h: 205 * KS };
}

/** A square tower with quoins, tall lights on the sides in `lit`, a parapet and a hipped roof with a cross on it. */
function squareTower(K, G, W, cx, cz, w, d, top, peak, tip, lights, { seed = 1, from = {}, bands = [], sides = ['front', 'back', 'left', 'right'], lit = sides } = {}) {
  const F = fourWalls(w, d, 0, cx, cz);
  for (const [i, s] of sides.entries()) {
    const f = F[s];
    const y0 = from[s] ?? 1.6;
    if (y0 < 2) footing(K, f, 1.6, 0.2, MARBLE, TRIM, { seed: seed + i, mortar: JOINT });
    ashlar(K, f, y0, top - 0.1, { ...STONE, seed: seed + i * 3 });
    for (const y of bands) if (y > y0) gilt(K, f, y, { h: 0.26, out: 0.12 });
    parapet(K, f, top, { out: 0.26, h: 0.62, m: 0.95, ends: true, step: 0.7 });
    if (lit.includes(s)) for (const [y, ww, h, n = 1] of lights) {
      if (y < y0) continue;
      for (let k = 0; k < n; k++) lancet(K, W, f, f.len / 2 + (k - (n - 1) / 2) * (ww + 0.52), y, ww, h, GLASS, { ...LIGHT, hood: true, trans: h > 4 ? 4 : 2 });
    }
  }
  K.in([cx, 0, cz], 0, () => corners(K, w, d, 1.6, top - 0.1, { row: 0.78, tones: [TRIM, MARBLE[1], MARBLE[0]] }));
  paving(K, cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, top + 0.3, { tones: FLOOR });
  pavilion(K, cx, cz, w - 0.5, d - 0.5, top + 0.55, peak, { tones: ROOF, row: 0.7, wide: 0.72, seed, hips: false });
  const [a, b] = [(w - 0.5) / 2, (d - 0.5) / 2];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.bar([cx + sx * a, top + 0.6, cz + sz * b], [cx, peak + 0.05, cz], 0.17, 0.14, GOLD, { stuff: SKIN.BRASS });
  crossTop(K, G, [cx, 0, cz], peak - 0.3, tip);
}

/* ------------------------------- gatehouse ------------------------------- */

export function buildHolyGate(seed = 3) {
  const [K, G, W] = trio(seed + 60);
  const way = [3.2, 5.6, 3.2];
  const top = 16.4;
  const [z0, z1] = [-4.8, 3.6];
  const orders = [[0.42, 0.12, [TRIM, MARBLE[1]]], [0.2, 0.26, GOLD, SKIN.BRASS], [0.5, 0.34, [MARBLE[2], MARBLE[0], TRIM]], [0.14, 0.42, GOLD, SKIN.BRASS]];
  K.in([0, 0, z1], 0, () => gateFace(K, 5.3, top, way, MARBLE, JOINT, orders, { seed }));
  K.in([0, 0, z0], Math.PI, () => gateFace(K, 8.4, top, way, MARBLE, JOINT, orders, { seed: seed + 5 }));
  vault(K, way, z0, z1, MARBLE, { bays: 5, rib: [TRIM, MARBLE[1]] });
  portcullis(K, way, 0.2, 6.2, { metal: 0xc09a40, tip: 0xfff0b0 });
  const front = new Wall([-5.2, 0, z1], [1, 0, 0], 10.4);
  const back = new Wall([8.4, 0, z0], [-1, 0, 0], 16.8);
  rose(K, G, W, front, 5.2, 13.25, 1.95);
  rose(K, G, W, back, 8.4, 13.25, 1.95);
  for (const s of [-1, 1]) {
    lancet(K, W, front, 5.2 + s * 3.75, 11.4, 0.72, 3.5, GLASS, LIGHT);
    for (const x of [4, 6.4]) lancet(K, W, back, 8.4 + s * x, 10.6, 0.9, 4.2, GLASS, { ...LIGHT, hood: true });
    // The sides of the body, behind the towers.
    const f = s < 0 ? new Wall([-8.4, 0, z0], [0, 0, 1], 3.7) : new Wall([8.4, 0, -1.1], [0, 0, -1], 3.7);
    ashlar(K, f, 0, top, { ...STONE, seed: seed + 9 + s });
    lancet(K, W, f, 1.7, 10.6, 0.9, 4.2, GLASS, { ...LIGHT, hood: true });
    parapet(K, f, top, { out: 0.3, h: 0.8, m: 1 });
    crossTop(K, G, [s * 3.9, 0, z1 - 0.1], top + 1.75, top + 4.4);
  }
  gilt(K, front, 10.3, { ends: false });
  gilt(K, back, 9.95, { h: 0.2 });
  parapet(K, front, top, { out: 0.3, h: 0.8, m: 1 });
  parapet(K, back, top, { out: 0.3, h: 0.8, m: 1 });
  paving(K, -8.4, z0, 8.4, z1, top + 0.3, { tones: FLOOR });
  for (const s of [-1, 1]) {
    squareTower(K, G, W, s * 7.6, 1.8, 4.5, 5.7, 23, 33, 35.9, [[12.2, 0.95, 4.8, 2], [18.9, 0.95, 3, 2]], { seed: seed + 20 + s, bands: [9.6, 17.6], from: { back: top + 0.3, [s < 0 ? 'right' : 'left']: 1.6 }, lit: ['front', 'back', s < 0 ? 'left' : 'right'] });
    const f = new Wall([s * 7.6 - 2.25, 0, 1.8 + 2.85], [1, 0, 0], 4.5);
    archRing(K, f, archPts(2.25, 2.2, 2.5, 6.4, 'point', 8), { t: 0.24, out: 0.18, color: TRIM, foot: true });
    crossOn(K, f, 2.25, 5.0, 3.2, 0.12);
  }
  return { parts: pieces(K, G, W), w: 88 * KS, d: 50 * KS, passage: 32 * KS, h: 120 * KS };
}

/* ---------------------------------- keep --------------------------------- */

export function buildHolyKeep(seed = 5) {
  const [K, G, W] = trio(seed + 80);
  const [hw, z0, z1, H, peak] = [8.9, -9.6, 9.2, 14, 23.2];
  const F = fourWalls(hw * 2, z1 - z0, 0, 0, (z0 + z1) / 2);
  const slope = (y, side) => (side ? hw * 2 : 0) + (side ? -1 : 1) * Math.max(0, ((y - H) / (peak - H)) * hw);
  // The front: a portal at the head of its steps, a rose in the gable over it.
  const way = [2.6, 6.4, 3.6];
  const orders = [[0.36, 0.1, [TRIM, MARBLE[1]]], [0.18, 0.24, GOLD, SKIN.BRASS], [0.42, 0.34, [MARBLE[2], MARBLE[0], TRIM]], [0.16, 0.44, GOLD, SKIN.BRASS], [0.36, 0.52, [TRIM, MARBLE[1]]]];
  K.in([0, 0, z1], 0, () => gateFace(K, hw, H, way, MARBLE, JOINT, orders, { seed }));
  vault(K, way, z1 - 1.7, z1, MARBLE, { bays: 2 });
  const path = pointedPath(way[0], way[1], way[2], { jamb: 7, n: 8 });
  const half = path.slice(0, 16);
  for (let k = 0; k < 15; k++) {
    const [a, b] = [half[k], half[k + 1]];
    if (b[1] < 2.9) continue;
    const t = (b[1] - 3) / 7;
    W.of(SKIN.BARE).face([[-a[0], a[1], z1 - 1.68], [a[0], a[1], z1 - 1.68], [b[0], b[1], z1 - 1.68], [-b[0], b[1], z1 - 1.68]], [0, 0, 1], mix(0xfff0c8, 0xbfe4ff, Math.min(1, Math.max(0, t))));
  }
  const inner = z1 - 1.6;
  K.bar([0, 3, inner], [0, 7.6, inner], 0.2, 0.2, TRIM, { stuff: SKIN.STONE });
  for (const s of [-1, 1]) {
    K.bar([s * 1.3, 3, inner], [s * 1.3, 7.6, inner], 0.1, 0.12, GOLD, { stuff: SKIN.BRASS });
    cutRing(K, pointedPath(1.12, 5.9, 1.7, { jamb: 1, n: 5, y0: 5.4 }), 0.14, inner - 0.06, inner + 0.08, GOLD, { cx: s * 1.3, stuff: SKIN.BRASS });
  }
  for (const y of [4.4, 5.8]) K.bar([-2.6, y, inner], [2.6, y, inner], 0.09, 0.12, GOLD, { stuff: SKIN.BRASS });
  K.turn([0, 8.35, inner], 'z', [[0.42, -0.05], [0.56, -0.05, GOLD], [0.56, 0.08, GOLD], [0.42, 0.08, GOLD]], { sides: 12, stuff: SKIN.BRASS, smooth: false });
  for (const s of [-1, 1]) for (const x of [5, 7.2]) lancet(K, W, F.front, hw + s * x, 4.4, 1, 5.9, GLASS, { ...LIGHT, hood: true, trans: 4 });
  for (const [i, f] of [F.front, F.back].entries()) {
    footing(K, new Wall(f.o, f.u, i ? hw * 2 : hw - 4.2), 1.3, 0.3, MARBLE, TRIM, { seed: seed + i, mortar: JOINT });
    if (!i) footing(K, new Wall(f.at(hw + 4.2, 0), f.u, hw - 4.2), 1.3, 0.3, MARBLE, TRIM, { seed: seed + 2, mortar: JOINT });
    if (i) ashlar(K, f, 1.3, H, { ...STONE, seed: seed + 4 });
    ashlar(K, f, H, peak, { ...STONE, seed: seed + 6 + i, shape: slope });
    gilt(K, f, H - 0.3, { h: 0.34, out: 0.16 });
    coping(K, f, H - 0.1, hw + 0.5, peak + 0.35, 0.42, 0.36, TRIM, SKIN.STONE);
    coping(K, f, H + 0.12, hw + 0.5, peak + 0.57, 0.14, 0.42, GOLD, SKIN.BRASS);
    rose(K, G, W, f, hw, 17.5, 2.15);
    crossTop(K, G, f.at(hw, 0, 0), peak + 0.3, peak + 3.4);
    for (const s of [-1, 1]) lancet(K, W, f, hw + s * 4.7, 14.6, 0.75, 2.5, GLASS, LIGHT);
  }
  for (const s of [-1, 0, 1]) lancet(K, W, F.back, hw + s * 4, 3.6, 1.5, 8 + (s ? 0 : 1), GLASS, { ...LIGHT, hood: true, trans: 5, stoneMull: true, t: 0.26 });
  for (const s of [-1, 1]) {
    const f = s < 0 ? F.left : F.right;
    const at = (z) => (s < 0 ? z - z0 : z1 - z);
    footing(K, f, 1.3, 0.3, MARBLE, TRIM, { seed: seed + 11 + s, mortar: JOINT });
    ashlar(K, f, 1.3, H, { ...STONE, seed: seed + 13 + s });
    gilt(K, f, H - 0.3, { h: 0.34, out: 0.16 });
    corbels(K, f, H - 0.3, { step: 0.8, out: 0.3, h: 0.44, color: TRIM });
    for (const z of [0, 3.9, 7.7]) lancet(K, W, f, at(z), 4.6, 1.15, 6.2, GLASS, { ...LIGHT, hood: true, trans: 4 });
    // Flying buttresses: a pier with a pinnacle, an arm that leans on the wall.
    for (const z of [1.95, 5.8]) {
      buttress(K, f, at(z), [[9.4, 0.5, 0.42], [12.6, 0.34, 0.36]], MARBLE, { trim: GOLD });
      const x = s * 11;
      const P = fourWalls(1.0, 1.0, 0, x, z);
      for (const w of Object.values(P)) ashlar(K, w, 0, 6.6, { ...STONE, long: 0.9 });
      K.box(x - 0.62, 0, z - 0.62, x + 0.62, 0.9, z + 0.62, MARBLE[1], { stuff: SKIN.STONE });
      K.box(x - 0.58, 6.5, z - 0.58, x + 0.58, 6.72, z + 0.58, GOLD, { stuff: SKIN.BRASS, keep: true });
      pinnacle(K, [x, 6.7, z], 4, 0.4, MARBLE, { trim: GOLD });
      const n = 6;
      const lo = (t) => [s * (10.6 - t * 1.5), 6 + Math.sin((t * Math.PI) / 2) * 4.2, 0];
      const hi = (t) => [s * (10.7 - t * 1.6), 7.5 + t * 3.7, 0];
      for (let k = 0; k < n; k++) {
        const [a, b] = [k / n, (k + 1) / n];
        const q = (p, e) => [p[0], p[1], z + e];
        K.next();
        K.of(SKIN.STONE).hexa([q(lo(a), -0.3), q(lo(b), -0.3), q(lo(b), 0.3), q(lo(a), 0.3), q(hi(a), -0.3), q(hi(b), -0.3), q(hi(b), 0.3), q(hi(a), 0.3)], MARBLE[k % 4]);
      }
      K.of();
      K.bar([s * 10.8, 7.55, z], [s * 8.95, 11.35, z], 0.76, 0.14, TRIM, { up: [0, 1, 0], stuff: SKIN.STONE });
    }
    // The roof, open where the lantern comes up through it.
    const e = (z, y, x) => [s * x, y, z];
    const [a, b, c, d] = [e(z0 + 0.12, H - 0.2, hw + 0.55), e(z1 - 0.12, H - 0.2, hw + 0.55), e(z1 - 0.12, peak + 0.1, 0), e(z0 + 0.12, peak + 0.1, 0)];
    K.tiles(...(s > 0 ? [b, a, d, c] : [a, b, c, d]), ROOF, { row: 0.78, wide: 0.8, thick: 0.06, stuff: SKIN.STONE, seed: seed + 30 + s, hole: (p) => Math.abs(p[0]) < 3.7 && p[2] > -4.2 && p[2] < 3.4 });
    K.next();
    K.of(SKIN.WOOD).face([a, b, e(z1 - 0.12, H - 0.2, hw), e(z0 + 0.12, H - 0.2, hw)], [0, -1, 0], 0x5a4a3a);
    K.of();
    squareTower(K, G, W, s * 11.6, -5.2, 5, 6.6, 25.4, 36.8, 40.4, [[4.6, 0.85, 4.6, 2], [13.4, 0.85, 6, 2], [21.3, 0.85, 3, 2]], { seed: seed + 40 + s, bands: [11.2, 20.4], from: { [s < 0 ? 'right' : 'left']: H - 1 }, lit: ['front', 'back', s < 0 ? 'left' : 'right'] });
  }
  for (const [p, q] of [[z0, -4.8], [4, z1]]) K.bar([0, peak + 0.2, p], [0, peak + 0.2, q], 0.34, 0.24, GOLD, { stuff: SKIN.BRASS });
  K.box(-2.6, 2.6, z1 - 1.72, 2.6, 3, z1 + 0.05, FLOOR[0], { stuff: SKIN.STONE });
  // The steps, gilt at their edges, between two cheeks with lamps on them.
  for (let k = 0; k < 5; k++) {
    const z = 11.6 - k * 0.42;
    K.box(-5.1, k * 0.6, z1, 5.1, (k + 1) * 0.6 - 0.09, z, FLOOR[k % 3], { stuff: SKIN.STONE, skip: 'n' });
    K.box(-5.1, (k + 1) * 0.6 - 0.09, z1, 5.1, (k + 1) * 0.6, z + 0.06, MARBLE[0], { stuff: SKIN.STONE });
    K.box(-5.1, (k + 1) * 0.6 - 0.07, z + 0.055, 5.1, (k + 1) * 0.6 - 0.02, z + 0.08, GOLD, { stuff: SKIN.BRASS });
  }
  for (const s of [-1, 1]) {
    K.box(s * 5.5 - 0.42, 0, z1, s * 5.5 + 0.42, 1.8, 11.65, MARBLE[1], { stuff: SKIN.STONE, keep: true });
    K.box(s * 5.5 - 0.5, 1.8, z1, s * 5.5 + 0.5, 2.0, 11.75, TRIM, { stuff: SKIN.STONE, keep: true });
    K.turn([s * 5.5, 2, 11.1], 'y', [[0.3, 0], [0.2, 0.14, GOLD], [0.1, 0.3, GOLD], [0.09, 1.1, GOLD], [0.26, 1.26, GOLD]], { sides: 9, stuff: SKIN.BRASS });
    G.orb([s * 5.5, 3.55, 11.1], [0.26, 0.32, 0.26], 0xcfeaff, { rows: 5, sides: 9 });
    K.turn([s * 5.5, 3.82, 11.1], 'y', [[0.2, 0], [0.13, 0.12, GOLD], [0, 0.42, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  }
  // The lantern over the crossing, four square, and the great spire.
  const T = fourWalls(8.6, 8.6, 0, 0, -0.4);
  for (const [i, f] of Object.values(T).entries()) {
    ashlar(K, f, 17, 34, { ...STONE, seed: seed + 60 + i });
    gilt(K, f, 30.6, { h: 0.3, out: 0.14 });
    gilt(K, f, i < 2 ? 23.4 : 20.6, { h: 0.24, out: 0.12 });
    for (const x of [-2.6, 0, 2.6]) lancet(K, W, f, 4.3 + x, 24.4, 1.25, x ? 5.2 : 5.8, GLASS, { ...LIGHT, hood: true, trans: 4, stoneMull: true });
    parapet(K, f, 34, { out: 0.34, h: 0.7, m: 1, ends: true });
  }
  K.in([0, 0, -0.4], 0, () => corners(K, 8.6, 8.6, 17, 33.9, { row: 0.85, tones: [TRIM, MARBLE[1], MARBLE[0]] }));
  paving(K, -4.3, -4.7, 4.3, 3.9, 34.3, { tones: FLOOR });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pinnacle(K, [sx * 4.4, 34.2, -0.4 + sz * 4.4], 5.2, 0.46, MARBLE, { trim: GOLD });
  spire(K, G, W, [0, 0, -0.4], 34.7, 4.25, 45.4, { ribs: 10, cross: 2.9, seed: seed + 3, dy: 0.12 });
  return { parts: pieces(K, G, W), w: 148 * KS, d: 94 * KS, bodyW: 94 * KS, h: 205 * KS, front: 58 };
}

/* ------------------------------- in the court ------------------------------- */

export function buildHolyFountain(seed = 7) {
  const [K, G] = trio(seed + 100);
  const [n, R] = [12, 5.1];
  const water = (a, b) => (a + b) % 3 === 0 ? GLASS[3] : GLASS[(a + b) % 2 + 1];
  // The basin: a kerb of twelve panels between posts, gilt along its lip.
  K.turn(O, 'y', [[R + 0.1, 0], [R + 0.1, 0.3, TRIM], [R - 0.12, 0.38, MARBLE[1]], [R - 0.12, 1.36, MARBLE[0]], [R + 0.04, 1.44, GOLD, SKIN.BRASS], [R + 0.04, 1.54, GOLD, SKIN.BRASS], [R + 0.08, 1.56, TRIM], [R + 0.08, 1.74, TRIM], [R - 0.72, 1.74, TRIM], [R - 0.72, 1.1, MARBLE[1]]], { sides: n, stuff: SKIN.STONE, smooth: false });
  for (let k = 0; k < n; k++) {
    const f = flat(O, (R - 0.12) * Math.cos(Math.PI / n), ((k + 0.5) / n) * TAU, 2.5);
    archRing(K, f, archPts(1.25, 0.5, 1.3, 0.74, 'point', 6), { t: 0.09, out: 0.07, color: TRIM, long: 2 });
    crossOn(K, f, 1.25, 0.82, 0.44, 0.05);
  }
  for (let k = 0; k < 6; k++) {
    const a = ((k * 2) / n) * TAU;
    pinnacle(K, [Math.cos(a) * (R - 0.3), 1.7, Math.sin(a) * (R - 0.3)], 2.4, 0.26, MARBLE, { trim: GOLD });
  }
  G.of(SKIN.BARE);
  // Water in rings that widen from the foot of the falls.
  for (const [r0, r1, c, y] of [[0.8, 2.3, 0xdff2ff, 1.43], [2.3, 2.75, GLASS[2], 1.42], [2.75, 3.2, GLASS[3], 1.42], [3.2, R - 0.7, GLASS[1], 1.41]]) G.turn(O, 'y', [[r1, y], [r0, y + 0.01, (j) => (j % 3 ? c : mix(c, 0xffffff, 0.3))]], { sides: 24, smooth: false });
  // The stem and its two bowls.
  K.turn(O, 'y', [[1.15, 1], [1.15, 1.7, MARBLE[1]], [0.7, 1.9, TRIM], [0.52, 2.5, MARBLE[0]], [0.5, 3.4, MARBLE[0]], [0.66, 3.5, GOLD, SKIN.BRASS], [0.66, 3.62, GOLD, SKIN.BRASS], [0.6, 3.75, MARBLE[1]], [1.6, 4.2, MARBLE[2]], [2.16, 4.72, MARBLE[0]], [2.2, 4.86, GOLD, SKIN.BRASS], [2.2, 4.98, GOLD, SKIN.BRASS], [1.98, 5, TRIM], [1.9, 4.8, MARBLE[1]]], { sides: 20, stuff: SKIN.MARBLE });
  G.turn(O, 'y', [[1.94, 4.88], [0.3, 4.9, (j) => water(j, 1)]], { sides: 20 });
  K.turn(O, 'y', [[0.44, 4.8], [0.3, 5.3, MARBLE[0]], [0.26, 6.6, MARBLE[0]], [0.36, 6.7, GOLD, SKIN.BRASS], [0.34, 6.82, GOLD, SKIN.BRASS], [0.86, 7.2, MARBLE[2]], [0.96, 7.44, GOLD, SKIN.BRASS], [0.96, 7.52, GOLD, SKIN.BRASS], [0.8, 7.5, TRIM]], { sides: 14, stuff: SKIN.MARBLE });
  G.turn(O, 'y', [[0.84, 7.46], [0.1, 7.48, GLASS[3]]], { sides: 14 });
  K.turn(O, 'y', [[0.2, 7.4], [0.14, 8.4, MARBLE[0]], [0.24, 8.5, GOLD, SKIN.BRASS], [0.12, 8.7, GOLD, SKIN.BRASS]], { sides: 9, stuff: SKIN.MARBLE });
  crossTop(K, G, O, 8.6, 11.4);
  // The falls: thin jets that bow out over each lip and run together below.
  const jets = (count, r0, y0, r1, y1, w, off) => {
    for (let k = 0; k < count; k++) {
      const a = ((k + off) / count) * TAU;
      const pts = Array.from({ length: 7 }, (_, j) => {
        const t = j / 6;
        const r = r0 + (r1 - r0) * t;
        return [Math.cos(a) * r, y0 + (0.5 * t - (y0 - y1 + 0.5) * t * t), Math.sin(a) * r];
      });
      G.line(pts, (t) => w * (0.7 + t * 0.8), (t) => (t > 0.75 ? 0xffffff : t > 0.35 ? GLASS[3] : GLASS[2]), { sides: 5, stuff: SKIN.BARE });
      G.lump([Math.cos(a) * r1, y1, Math.sin(a) * r1], [w * 3.4, w * 1.6, w * 3.4], 0xffffff, { n: 7, seed: k });
    }
  };
  jets(12, 2.15, 4.96, 2.95, 1.44, 0.085, 0.5);
  jets(8, 0.94, 7.5, 1.5, 4.92, 0.06, 0);
  jets(4, 0.2, 8.45, 0.62, 7.5, 0.045, 0.5);
  G.of();
  return { parts: pieces(K, G), r: 26 * KS };
}

/** One great wing in marble: an arm out from the shoulder and three rows of feathers hung from it. `s` is the side. */
function wing(K, u, s, tones) {
  const S = ([x, y, z]) => [x * u * s, y * u, z * u];
  const arm = [[0.1, 1.24, -0.16], [0.26, 1.62, -0.3], [0.42, 1.96, -0.36], [0.6, 2.08, -0.34]];
  const at = (t) => {
    const k = Math.min(2, Math.floor(t * 3));
    const q = t * 3 - k;
    return [0, 1, 2].map((i) => arm[k][i] + (arm[k + 1][i] - arm[k][i]) * q);
  };
  K.line(arm.map(S), (t) => u * (0.07 - t * 0.035), tones[0], { sides: 7, stuff: SKIN.MARBLE });
  for (const [row, n, l0, l1, w, z] of [[0, 11, 0.55, 1.35, 0.085, 0], [1, 9, 0.38, 0.72, 0.085, 0.035], [2, 8, 0.2, 0.36, 0.09, 0.065]]) for (let k = 0; k < n; k++) {
    const t = 0.06 + (k / (n - 1)) * 0.94;
    const a = go(at(t), [0, 0, 1], z);
    const l = l0 + (l1 - l0) * Math.sin(t * 1.75);
    const lean = 0.04 + t * 0.26;
    const d = [Math.sin(lean), -Math.cos(lean), -0.1 + t * 0.06];
    const m = go(a, d, l * 0.78);
    K.bar(S(a), S(m), w * u * 0.8, 0.02 * u, tones[(k + row) % tones.length], { up: [0, 0, 1], to: [1.25, 1], stuff: SKIN.MARBLE, skip: 'f' });
    K.bar(S(m), S(go(a, d, l)), w * u, 0.02 * u, tones[(k + row) % tones.length], { up: [0, 0, 1], to: [0.25, 0.8], stuff: SKIN.MARBLE, skip: 'n' });
  }
}

/** The Dawn's champion in marble: winged, helmed, both hands on a gilt sword set point down. */
export function buildHolyStatue(seed = 9) {
  const [K, G] = trio(seed + 120);
  const step = (w, y0, y1, c) => K.box(-w, y0, -w, w, y1, w, c, { stuff: SKIN.STONE, skip: y0 ? 'n' : '' });
  step(2.4, 0, 0.6, MARBLE[1]);
  step(2.1, 0.6, 1.1, MARBLE[0]);
  for (const f of Object.values(fourWalls(3.4, 3.4))) {
    ashlar(K, f, 1.3, 4.1, { ...STONE, row: 0.7, long: 1.15, seed });
    archRing(K, f, archPts(1.7, 1.55, 1.5, 2.2, 'point', 8), { t: 0.13, out: 0.1, color: TRIM, foot: true });
    crossOn(K, f, 1.7, 2.6, 1.4, 0.09);
  }
  K.box(-1.86, 1.1, -1.86, 1.86, 1.32, 1.86, GOLD, { stuff: SKIN.BRASS, keep: true });
  K.box(-1.95, 4.1, -1.95, 1.95, 4.4, 1.95, TRIM, { stuff: SKIN.STONE, keep: true });
  K.box(-1.8, 4.4, -1.8, 1.8, 4.6, 1.8, GOLD, { stuff: SKIN.BRASS, keep: true });
  K.box(-1.55, 4.6, -1.55, 1.55, 4.85, 1.55, MARBLE[0], { stuff: SKIN.STONE });
  K.in([0, 4.85, -0.1], 0, () => G.in([0, 4.85, -0.1], 0, () => {
    const h = 9;
    const u = h / 1.8;
    const S = (p) => [p[0] * u, p[1] * u, p[2] * u];
    const M = SKIN.MARBLE;
    figure(K, { h, skin: MARBLE[0], cloth: MARBLE[2], stuff: M, hands: [[-0.05, 1.0, 0.27], [0.05, 0.94, 0.28]], helm: MARBLE[1], belt: GOLD, cape: MARBLE[1], wide: 1.12 });
    // Harness: breastplate, tassets, pauldrons, greaves, a cross on the breast.
    K.turn(S([0, 0, 0.005]), 'y', [[0.19 * u, 0.98 * u], [0.225 * u, 1.12 * u, MARBLE[0]], [0.275 * u, 1.3 * u, MARBLE[2]], [0.24 * u, 1.41 * u, MARBLE[0]], [0.12 * u, 1.47 * u, MARBLE[0]]], { sides: 12, stuff: M, squash: 0.74 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.35;
      K.bar(S([Math.cos(a) * 0.19, 0.98, Math.sin(a) * 0.15]), S([Math.cos(a) * 0.25, 0.7, Math.sin(a) * 0.2]), 0.125 * u, 0.022 * u, MARBLE[k % 3], { up: [Math.cos(a), 0, Math.sin(a)], to: [1.15, 1], stuff: M });
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) K.turn(S([s * (0.27 + k * 0.035), 1.4 - k * 0.055, 0]), [s * 0.75, 0.65, 0], [[(0.135 - k * 0.012) * u, -0.03 * u], [(0.12 - k * 0.012) * u, 0.03 * u, MARBLE[k % 3]], [0.02 * u, 0.07 * u, MARBLE[0]]], { sides: 10, stuff: M });
      K.turn(S([s * 0.11, 0.08, 0.01]), 'y', [[0.085 * u, 0], [0.105 * u, 0.3 * u, MARBLE[0]], [0.085 * u, 0.38 * u, MARBLE[0]], [0.12 * u, 0.42 * u, GOLD, SKIN.BRASS], [0.09 * u, 0.5 * u, MARBLE[0]]], { sides: 9, stuff: M });
      G.box(...S([s * 0.04 - 0.02, 1.627, 0.112]), ...S([s * 0.04 + 0.02, 1.641, 0.124]), 0x8fd0ff);
      wing(K, u, s, [MARBLE[2], MARBLE[0], MARBLE[1]]);
      // Little gilt wings on the helm.
      for (let k = 0; k < 3; k++) K.bar(S([s * 0.12, 1.66 + k * 0.025, 0]), S([s * (0.17 + k * 0.015), 1.8 + k * 0.045, -0.07 - k * 0.03]), 0.05 * u, 0.014 * u, GOLD, { up: [s, 0, 0], to: [0.3, 1], stuff: SKIN.BRASS });
    }
    K.box(...S([-0.014, 1.16, 0.2]), ...S([0.014, 1.36, 0.222]), GOLD, { stuff: SKIN.BRASS });
    K.box(...S([-0.06, 1.27, 0.2]), ...S([0.06, 1.298, 0.224]), GOLD, { stuff: SKIN.BRASS });
    // The sword.
    const z = 0.31;
    K.orb(S([0, 1.12, z]), 0.036 * u, GOLD, { rows: 5, sides: 9, stuff: SKIN.BRASS });
    K.rod(S([0, 0.84, z]), S([0, 1.1, z]), 0.021 * u, 0x3c5a8c, { sides: 7, stuff: SKIN.LEATHER });
    K.bar(S([-0.2, 0.83, z]), S([0.2, 0.83, z]), 0.036 * u, 0.045 * u, GOLD, { stuff: SKIN.BRASS });
    for (const s of [-1, 1]) K.orb(S([s * 0.2, 0.83, z]), 0.03 * u, GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS });
    G.orb(S([0, 0.83, z + 0.025]), 0.022 * u, 0xbfe4ff, { rows: 4, sides: 7 });
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      K.next();
      K.of(SKIN.IRON, [0, 1, 0]).face([S([0, 0.82, z + f * 0.018]), S([s * 0.045, 0.82, z]), S([s * 0.034, 0.12, z]), S([0, 0.0, z + f * 0.004])], [s * 0.35, 0, f], shade(0xd2dae6, s > 0 ? 1.05 : 0.9));
      K.of();
    }
  }));
  return { parts: pieces(K, G), r: 6 * KS };
}
