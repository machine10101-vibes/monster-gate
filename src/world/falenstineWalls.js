import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_DARK, OAK_DARK, barrel, crate } from './furnish.js';
import {
  DEVICE, GOLD, PALE_STONE, ROOFS, ROOF_STUFF, STONE, TRIM, Wall, archPts, archRing, arrowLoop, ashlar, battlement, block, coneRoof, corbels, corners,
  course, finial, flag, flat, fourWalls, onWall, paving, roundBattlement, roundCorbels, roundWall, shade, stoneDoor, stoneWindow, strip, wallBanner,
} from './falenstineKit.js';

/**
 * Falenstine's walls and strongholds: the curtain wall and its round towers, the gatehouses, the two arms of the harbor
 * with the chain between them, and the castle keep. Laid stone by stone (falenstineKit.js), in metres.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];

/** The Joiners of a piece: what is solid, what glows and what is lit from within. */
export const trio = (seed) => {
  const [K, G, W] = [new Joiner(seed), new Joiner(seed), new Joiner(seed)];
  for (const J of [G, W]) {
    J.foot = 1;
    J.vary = 0;
  }
  return [K, G, W];
};

/** A battered foot of big stones under a wall, from the ground to height h, standing `out` before it. */
function foot(K, wall, h, out, { tones = STONE, seed = 1 } = {}) {
  const low = new Wall(wall.at(-out, 0, out), wall.u, wall.len + out * 2);
  ashlar(K, low, 0, h - 0.16, { row: 0.5, long: 1.4, tones: tones.map((c) => shade(c, 0.93)), seed, out: 0.02 });
  K.next();
  K.of(SKIN.STONE, wall.u).face([low.at(0, h - 0.16, 0.03), low.at(low.len, h - 0.16, 0.03), wall.at(wall.len, h, 0), wall.at(0, h, 0)], [wall.n[0], 1, wall.n[2]], shade(TRIM, 0.96), { rims: [1, 1, 0, 1] });
  K.of();
}

/** A straight curtain-wall piece, `len` units long (x), 3 deep, `h` high, crenellated, with a walkway. */
export function buildWallPiece(len, h = 8, thick = 3) {
  const K = new Joiner(Math.round(len * 4) + h * 7);
  const z = thick / 2;
  const e = 0.16;
  const faces = [new Wall([0, 0, z - e], [1, 0, 0], len), new Wall([len, 0, -z + e], [-1, 0, 0], len)];
  faces.forEach((f, i) => {
    foot(K, new Wall(f.at(e, 0), f.u, len - e * 2), 1.2, e - 0.03, { seed: 3 + i });
    ashlar(K, f, 1.2, h - 0.12, { row: 0.5, long: 1.05, seed: 11 + i });
    if (h > 6) course(K, f, h * 0.56, { h: 0.16, out: 0.09, ends: false });
    corbels(K, f, h - 0.1, { step: 0.8, out: e - 0.02, h: 0.36 });
    block(K, f, 0, len, h - 0.12, h + 0.26, 0, e, TRIM, { skip: 'a' });
    battlement(K, new Wall(f.at(0.35, 0, e - 0.03), f.u, len - 0.7), h + 0.26, { h: 0.99, thick: 0.44, out: 0.03 });
    for (let l = 3; l < len - 1.5; l += 6) arrowLoop(K, f, i ? len - l : l, h - 2.5, 1.4, { cut: h > 6 });
  });
  paving(K, 0, -z + 0.02, len, z - 0.02, h + 0.261, { size: 1.5, tones: STONE.map((c) => shade(c, 0.86)) });
  K.of(SKIN.STONE);
  for (const [x, s] of [[0, -1], [len, 1]]) K.face([[x, 0, -z + 0.03], [x, 0, z - 0.03], [x, h, z - e], [x, h, -z + e]], [s, 0, 0], shade(STONE[1], 0.92));
  K.of();
  return pieces(K);
}

/** A round tower with a conical roof and a banner, `r` units across the half. */
export function buildTower(r = 3.2, h = 14, roof = 'blue', banner = true) {
  const [K, G, W] = trio(Math.round(r * 10 + h));
  const O = [0, 0, 0];
  const tones = ROOFS[roof] || ROOFS.blue;
  K.turn(O, 'y', [[r + 0.24, 0], [r + 0.22, 0.75, shade(STONE[1], 0.94)], [r, 1.15, TRIM]], { sides: 24, stuff: SKIN.STONE });
  roundWall(K, O, r, 1.1, h, { seed: 7 + Math.round(r * 5) });
  const band = (y, o = 0.12, hh = 0.2) => K.turn(O, 'y', [[r, y], [r + o, y + hh * 0.3, TRIM], [r + o, y + hh * 0.75, TRIM], [r, y + hh, TRIM]], { sides: 24, stuff: SKIN.STONE, smooth: false });
  band(h * 0.52);
  roundCorbels(K, O, r, h + 0.02, { m: Math.round(r * 5), out: 0.28, h: 0.46 });
  // The fighting gallery: a parapet on its brackets, open between the merlons, the roof above it.
  const R = r + 0.3;
  K.turn(O, 'y', [[r - 0.1, h], [R, h, shade(TRIM, 0.8)], [R, h + 0.24, TRIM], [R - 0.06, h + 0.3, TRIM]], { sides: 24, stuff: SKIN.STONE, smooth: false });
  roundWall(K, O, R - 0.07, h + 0.3, h + 0.95, { row: 0.33, long: 0.8, seed: 23 });
  K.turn(O, 'y', [[R - 0.05, h + 0.95], [R - 0.5, h + 0.95, TRIM], [R - 0.5, h + 1.85, 0x2a2420, SKIN.DARK]], { sides: 24, stuff: SKIN.STONE, smooth: false });
  roundBattlement(K, O, R - 0.04, h + 0.95, { m: Math.max(8, Math.round(r * 3.4)), h: 0.86, thick: 0.36, share: 0.58 });
  for (let k = 0; k < 4; k++) for (const [i, y] of [h * 0.35, h * 0.7].entries()) stoneWindow(K, W, flat(O, r + 0.03, (k / 4) * TAU, 1.4), 0.7, y - 0.1, 0.62, 1.4, { t: 0.18, trans: 1, mull: 1, n: 4, hood: i === 1 });
  coneRoof(K, O, h + 1.8, r + 0.38, h + 7.3, { tones, stuff: ROOF_STUFF[roof] ?? SKIN.STONE, seed: 5, inner: R - 0.52 });
  if (banner) {
    K.turn([0, h + 6.95, 0], 'y', [[0.3, 0], [0.2, 0.3, GOLD], [0.1, 0.5, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    flag(K, [0, 0, 0], h + 7.2, h + 10.5, { w: 2.1, h: 1.6, color: 0xb02a2a, seed: r * 3 });
  } else finial(K, O, h + 7, h + 8.2);
  return pieces(K, G, W);
}

/** A square pavilion roof of tiles over a block, its eaves at y0, its point at y1. */
export function pavilion(K, cx, cz, w, d, y0, y1, { tones = ROOFS.blue, stuff = SKIN.STONE, row = 0.5, wide = 0.55, seed = 1, wood = OAK_DARK, hips = true } = {}) {
  const [a, b] = [w / 2, d / 2];
  const top = [cx, y1, cz];
  const P = [[cx - a, y0, cz + b], [cx + a, y0, cz + b], [cx + a, y0, cz - b], [cx - a, y0, cz - b]];
  for (let k = 0; k < 4; k++) {
    const [p, q] = [P[k], P[(k + 1) % 4]];
    K.tiles(p, q, top, top, tones, { row, wide, thick: 0.055, stuff, seed: seed + k });
    if (hips) K.bar(p, top, 0.16, 0.1, shade(tones[0], 0.76), { up: UP, stuff });
  }
  K.next();
  K.of(SKIN.WOOD).face(P, [0, -1, 0], shade(wood, 0.8));
  K.of();
}

/** The north gatehouse: two towers and a raised portcullis between them. 20 wide (x), both faces dressed. */
export function buildGatehouse(width = 20, h = 12) {
  const [K, G, W] = trio(width + h);
  const e = 0.15;
  const [tw, td, top] = [7, 8, h + 2];
  const cx = width / 2 - tw / 2;
  for (const s of [-1, 1]) {
    const F = fourWalls(tw - e * 2, td - e * 2, 0, s * cx, 0);
    const outer = s < 0 ? F.left : F.right;
    const inner = s < 0 ? F.right : F.left;
    for (const [i, f] of [F.front, F.back, outer, inner].entries()) {
      const pass = i === 3;
      if (!pass) foot(K, f, 1.5, e - 0.03, { seed: 5 + i });
      ashlar(K, f, pass ? 0 : 1.5, top - 0.2, { row: 0.55, long: 1.1, seed: 31 + i + s });
      corbels(K, f, top - 0.18, { step: 0.85, out: e + 0.02, h: 0.4 });
      course(K, f, top - 0.2, { h: 0.45, out: e });
      if (!pass) course(K, f, h * 0.42, { h: 0.2, out: 0.1 });
      battlement(K, new Wall(f.at(0, 0, e - 0.02), f.u, f.len), top + 0.25, { h: 1, thick: 0.46 });
      if (pass) continue;
      const m = f.len / 2;
      arrowLoop(K, f, m, 2.4, 1.6, { w: 0.2, t: 0.24 });
      stoneWindow(K, W, f, m - 1.25, 6.4, 0.85, 1.9, { head: 'point', hood: true });
      stoneWindow(K, W, f, m + 1.25, 6.4, 0.85, 1.9, { head: 'point', hood: true });
      stoneWindow(K, W, f, m, 10.1, 1.1, 2.1, { head: 'point', stoneMull: true });
    }
    K.in([s * cx, 0, 0], 0, () => corners(K, tw - e * 2, td - e * 2, 1.4, top - 0.25, { row: 0.72 }));
    paving(K, s * cx - tw / 2 + 0.1, -td / 2 + 0.1, s * cx + tw / 2 - 0.1, td / 2 - 0.1, top + 0.24, { tones: STONE.map((c) => shade(c, 0.86)) });
    // The watch's hut on the platform, under its own spire.
    roundWall(K, [s * cx, 0, 0], 2.1, top + 0.24, top + 0.9, { row: 0.33, long: 0.8 });
    coneRoof(K, [s * cx, 0, 0], top + 0.75, 2.75, h + 7, { inner: 2, seed: 3 + s });
    finial(K, [s * cx, 0, 0], h + 6.6, h + 7.2, { r: 0.1 });
  }
  // The passage: an arch over the road between two walls, a portcullis drawn up in it.
  const [z0, z1] = [-2.5, 1.5];
  const [wide, crown] = [width - tw * 2, 9];
  const arc = archPts(0, 0, wide, crown, 'round', 12).slice(1, -1);
  const front = new Wall([-wide / 2, 0, z1], [1, 0, 0], wide);
  const back = new Wall([wide / 2, 0, z0], [-1, 0, 0], wide);
  for (const f of [front, back]) {
    const m = wide / 2;
    K.of(SKIN.STONE, f.u);
    for (let k = 1; k < arc.length; k++) {
      const [a, b] = [arc[k - 1], arc[k]];
      K.next();
      K.face([f.at(m + a[0], a[1], 0.02), f.at(m + b[0], b[1], 0.02), f.at(m + b[0], crown, 0.02), f.at(m + a[0], crown, 0.02)].filter((p, i) => !(i > 1 && Math.abs((i === 2 ? b : a)[1] - crown) < 1e-6)), f.n, STONE[k % 4]);
    }
    K.of();
    archRing(K, f, arc.map(([x, y]) => [m + x, y]), { t: 0.5, out: 0.2, back: 0.02, foot: true });
    ashlar(K, f, crown, top - 0.2, { row: 0.55, long: 1, seed: 77 });
    corbels(K, f, top - 0.18, { step: 0.8, out: 0.17, h: 0.4 });
    course(K, f, top - 0.2, { h: 0.45, out: e, ends: false });
    battlement(K, new Wall(f.at(0.3, 0, e - 0.02), f.u, f.len - 0.6), top + 0.25, { h: 1, thick: 0.46 });
    for (const x of [-1.9, 1.9]) wallBanner(K, f, m + x, 13.2, 1.3, 3, { d: 0.24, seed: 3 + x, nu: 8, nv: 9 });
    onWall(K, f, m, 11.2, 0.16, () => DEVICE.arms(K, 1.9, 0x1f3a5f));
  }
  K.of(SKIN.STONE, [0, 0, 1]);
  for (let k = 1; k < arc.length; k++) {
    const [a, b] = [arc[k - 1], arc[k]];
    K.next();
    K.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], [-(a[0] + b[0]) / 2, 6 - (a[1] + b[1]) / 2 - 0.01, 0], shade(STONE[k % 4], 0.78), { rims: [0, -1, 0, -1] });
  }
  K.of();
  paving(K, -wide / 2, z0, wide / 2, z1, top + 0.24, { tones: STONE.map((c) => shade(c, 0.86)) });
  const bars = 9;
  for (let k = 0; k < bars; k++) {
    const x = -2.6 + (5.2 * k) / (bars - 1);
    const y = 6 + Math.sqrt(9 - x * x);
    K.bar([x, y, 0.9], [x, 6.75, 0.9], 0.13, 0.13, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
    K.bar([x, 6.75, 0.9], [x, 6.4, 0.9], 0.13, 0.13, 0x565b66, { stuff: SKIN.IRON, to: [0.1, 0.1], skip: 'nf' });
  }
  for (const y of [7, 7.7, 8.4]) {
    const x = Math.sqrt(9 - (y - 6) ** 2);
    K.bar([-x, y, 0.9], [x, y, 0.9], 0.11, 0.18, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
  }
  return pieces(K, G, W);
}

/** A cannon's mouth in an embrasure, its foot centred at (l, y). */
function gunPort(K, wall, l, y, w = 1.2, h = 1.7) {
  const pts = archPts(l, y, w, h, 'round', 4);
  K.next();
  K.of(SKIN.DARK).face(pts.map((p) => wall.at(p[0], p[1], 0.06)), wall.n, 0x14131a);
  K.of();
  archRing(K, wall, pts, { t: 0.28, out: 0.14, back: 0.04 });
  block(K, wall, l - w / 2 - 0.35, l + w / 2 + 0.35, y - 0.24, y, 0, 0.17, TRIM, { slope: 0.05 });
  K.turn(wall.at(l, y + h * 0.42, 0), wall.n, [[0.27, 0.05], [0.25, 0.09, 0x3a3d44], [0.32, 0.1, 0x3a3d44], [0.32, 0.16, 0x4a4e56], [0.17, 0.17, 0x565b66], [0.15, 0.07, 0x101014, SKIN.DARK], [0, 0.07, 0x101014, SKIN.DARK]], { sides: 9, stuff: SKIN.IRON, smooth: false });
}

/** A harbor arm: a solid fort 20 by 33 units with a crenellated top, ending in a round tower (the `tip`). */
export function buildHarborArm(lighthouse = false) {
  const [K, G, W] = trio(lighthouse ? 92 : 91);
  const [w, d, H] = [20, 33.2, 9.2];
  const e = 0.16;
  const F = fourWalls(w - e * 2, d - e * 2, 0, 0, d / 2);
  for (const [i, f] of [F.front, F.back, F.left, F.right].entries()) {
    foot(K, f, 1.7, e - 0.03, { seed: 9 + i });
    ashlar(K, f, 1.7, H - 0.15, { row: 0.6, long: 1.3, seed: 41 + i });
    course(K, f, 6.4, { h: 0.22, out: 0.1 });
    corbels(K, f, H - 0.12, { step: 0.95, out: e, h: 0.42, w: 0.3 });
    course(K, f, H - 0.15, { h: 0.55, out: e, slope: 0 });
    battlement(K, new Wall(f.at(0, 0, e - 0.02), f.u, f.len), H + 0.4, { h: 1.2, w: 1.25, gap: 0.95, thick: 0.6 });
    if (i === 1) continue;
    const spots = i === 0 ? [4.4, 9.84, 15.3] : [4, 9.6, 15.2, 20.8, 26.4].map((z) => (i === 2 ? z - e : f.len - z + e));
    for (const l of spots) gunPort(K, f, l, 3.3);
    for (let k = 0; k < spots.length - 1; k++) arrowLoop(K, f, (spots[k] + spots[k + 1]) / 2, 7, 1.3, { cut: false });
  }
  K.in([0, 0, d / 2], 0, () => corners(K, w - e * 2, d - e * 2, 1.6, H - 0.2, { row: 0.76, long: 1.1, short: 0.6 }));
  paving(K, -w / 2 + 0.1, 0.1, w / 2 - 0.1, d - 0.1, H + 0.39, { size: 2.2, tones: STONE.map((c) => shade(c, 0.86)) });
  // What the garrison keeps on the deck: guns run in from the wall, shot, powder, a hatch down.
  for (const [x, z, a] of [[-6.2, 7, -TAU / 4], [6.2, 12.4, TAU / 4], [-6.2, 18, -TAU / 4], [6.2, 23.6, TAU / 4]]) K.in([x, H + 0.4, z], a, () => {
    for (const s of [-1, 1]) {
      K.bar([s * 0.34, 0.42, -0.8], [s * 0.34, 0.5, 0.75], 0.14, 0.34, 0x6b4325, { up: UP, stuff: SKIN.WOOD });
      for (const q of [-0.55, 0.5]) K.turn([s * 0.41, 0.24, q], 'x', [[0.07, s * 0.12], [0.24, s * 0.12, 0x5a3a20], [0.24, 0, 0x4a2e18]].slice().sort((m, n) => (m[1] - n[1])), { sides: 10, stuff: SKIN.WOOD, smooth: false });
    }
    K.bar([-0.42, 0.46, 0.35], [0.42, 0.46, 0.35], 0.12, 0.12, OAK_DARK, { stuff: SKIN.WOOD });
    K.turn([0, 0.86, 0], 'z', [[0, -1.12], [0.12, -1.06, 0x3a3d44], [0.08, -0.96, 0x3a3d44], [0.29, -0.86, 0x3a3d44], [0.28, -0.5, 0x3a3d44], [0.24, 0.2, 0x43464e], [0.19, 1.1, 0x3a3d44], [0.25, 1.16, 0x4a4e56], [0.25, 1.28, 0x4a4e56], [0.13, 1.29, 0x4a4e56], [0.12, 1.2, 0x101014, SKIN.DARK], [0, 1.2, 0x101014, SKIN.DARK]], { sides: 12, stuff: SKIN.IRON });
  });
  for (const [x, z] of [[-7.6, 9.6], [7.6, 9.8], [-7.6, 20.8], [7.6, 21]]) {
    let k = 0;
    for (const [n, y] of [[3, 0], [2, 1], [1, 2]]) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) K.orb([x + (a - (n - 1) / 2) * 0.32, H + 0.55 + y * 0.23, z + (b - (n - 1) / 2) * 0.32], 0.16, k++ % 3 ? 0x34373e : 0x3f434b, { rows: 4, sides: 7, stuff: SKIN.IRON });
  }
  for (const [x, z, r] of [[-8, 4, 0.42], [-7.1, 3.6, 0.42], [8, 16.6, 0.42], [-8, 25.4, 0.42]]) K.in([x, H + 0.4, z], x + z, () => barrel(K, { r, h: 1 }));
  for (const [x, z, a] of [[7.7, 4.2, 0.2], [7.9, 5.6, -0.1], [-7.8, 14.6, 0.15]]) K.in([x, H + 0.4, z], a, () => crate(K, { w: 1, h: 0.9 }));
  K.in([0, H + 0.4, 10], 0, () => {
    for (const s of [-1, 1]) {
      K.box(s * 1.5 - 0.17, 0, -1.6, s * 1.5 + 0.17, 0.36, 1.6, TRIM, { stuff: SKIN.STONE });
      K.box(-1.33, 0, s * 1.43 - 0.17, 1.33, 0.36, s * 1.43 + 0.17, TRIM, { stuff: SKIN.STONE });
      K.boards([s < 0 ? -1.33 : 0.02, 0.34, 1.26], [0, 0, -2.52], [1.31, 0, 0], 4, 0.07, (q) => shade(0x6b4325, 0.94 + (q % 3) * 0.06), { up: UP });
      for (const z of [-0.8, 0.8]) K.box(s < 0 ? -1.33 : 0.3, 0.34, z - 0.06, s < 0 ? -0.3 : 1.33, 0.43, z + 0.06, IRON_DARK, { stuff: SKIN.IRON });
    }
  });
  // The tower at the tip.
  const O = [0, 0, 30];
  const [r, y1] = [2.6, H + 14];
  K.turn([0, H + 0.38, 30], 'y', [[r + 0.25, 0], [r + 0.22, 0.6, shade(STONE[1], 0.94)], [r, 0.9, TRIM]], { sides: 20, stuff: SKIN.STONE });
  roundWall(K, O, r, H + 1.2, y1, { row: 0.55, seed: 51 });
  for (const y of [H + 5.2, H + 9.8]) K.turn(O, 'y', [[r, y], [r + 0.12, y + 0.07, TRIM], [r + 0.12, y + 0.18, TRIM], [r, y + 0.24, TRIM]], { sides: 20, stuff: SKIN.STONE, smooth: false });
  stoneDoor(K, flat(O, r + 0.03, -TAU / 4, 2), 1, H + 0.4, 1.2, 2.5, { orders: 1, pair: false });
  for (let k = 0; k < 4; k++) for (const y of [H + 6.6, H + 11]) stoneWindow(K, W, flat(O, r + 0.05, (k / 4 + 0.125) * TAU, 1.3), 0.65, y, 0.6, 1.4, { t: 0.18, n: 4, trans: 1 });
  roundCorbels(K, O, r, y1, { m: 14, out: 0.34, h: 0.5 });
  if (lighthouse) {
    const y2 = y1 + 4;
    K.turn(O, 'y', [[r - 0.2, y1], [r + 0.36, y1, shade(TRIM, 0.8)], [r + 0.36, y1 + 0.3, TRIM], [1.7, y1 + 0.32, shade(STONE[1], 0.9)]], { sides: 20, stuff: SKIN.STONE, smooth: false });
    for (let k = 0; k < 4; k++) K.turn(O, 'y', [[1.68 - k * 0.05, y1 + 0.3 + (k * 3.7) / 4], [1.63 - k * 0.05, y1 + 0.3 + ((k + 1) * 3.7) / 4, k % 2 ? 0xb02a2a : 0xf4efe4]], { sides: 18, stuff: SKIN.PLASTER });
    stoneWindow(K, W, flat(O, 1.62, TAU / 4, 1), 0.5, y1 + 1.4, 0.5, 1.2, { t: 0.14, n: 4, trans: 1 });
    // The gallery and its rail, the great lamp, its cap.
    K.turn(O, 'y', [[1.4, y2 - 0.35], [2.16, y2, IRON_DARK], [2.16, y2 + 0.16, 0x474b54], [0.9, y2 + 0.18, 0x3a3d44]], { sides: 18, stuff: SKIN.IRON, smooth: false });
    for (const y of [y2 + 0.5, y2 + 0.85]) K.turn(O, 'y', [[2.05, y], [2.11, y, IRON_DARK], [2.11, y + 0.06, IRON_DARK], [2.05, y + 0.06, IRON_DARK], [2.05, y, IRON_DARK]], { sides: 18, stuff: SKIN.IRON, smooth: false });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      K.bar([Math.cos(a) * 2.08, y2 + 0.16, 30 + Math.sin(a) * 2.08], [Math.cos(a) * 2.08, y2 + 0.95, 30 + Math.sin(a) * 2.08], 0.06, 0.06, IRON_DARK, { stuff: SKIN.IRON });
    }
    K.turn(O, 'y', [[1.12, y2 + 0.16], [1.12, y2 + 0.8, 0x474b54], [0.9, y2 + 0.8, 0x565b66]], { sides: 12, stuff: SKIN.IRON, smooth: false });
    G.turn(O, 'y', [[0.94, y2 + 0.8], [0.94, y2 + 3.2, 0xffe9a0]], { sides: 12, smooth: false });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      K.bar([Math.cos(a) * 0.98, y2 + 0.8, 30 + Math.sin(a) * 0.98], [Math.cos(a) * 0.98, y2 + 3.2, 30 + Math.sin(a) * 0.98], 0.07, 0.07, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
    }
    K.turn(O, 'y', [[0.9, y2 + 3.18], [1.45, y2 + 3.2, IRON_DARK, SKIN.IRON], [1.38, y2 + 3.4, 0x34449a], [1.02, y2 + 4.1, 0x2a3a8a], [0.45, y2 + 4.75, 0x34449a], [0.12, y2 + 4.95, 0x2a3a8a]], { sides: 12, stuff: SKIN.IRON });
    finial(K, O, y2 + 4.85, y2 + 5.75, { r: 0.12 });
  } else {
    const R = r + 0.36;
    K.turn(O, 'y', [[r - 0.1, y1], [R, y1, shade(TRIM, 0.8)], [R, y1 + 0.24, TRIM], [R - 0.06, y1 + 0.28, TRIM], [R - 0.5, y1 + 0.28, TRIM], [R - 0.5, y1 + 1, 0x2a2420, SKIN.DARK]], { sides: 20, stuff: SKIN.STONE, smooth: false });
    roundBattlement(K, O, R - 0.04, y1 + 0.28, { m: 10, h: 0.7, thick: 0.36 });
    coneRoof(K, O, y1 + 0.92, r + 0.36, y1 + 7.2, { seed: 8, inner: R - 0.52 });
    flag(K, O, y1 + 7, y1 + 10.8, { w: 2.6, h: 2, color: 0xb02a2a, seed: 4 });
  }
  return pieces(K, G, W);
}

/** A chain across the channel, `len` units, hanging in a shallow curve: great links, flat and on edge by turns. */
export function buildChain(len = 36) {
  const K = new Joiner(17);
  K.foot = 1;
  const n = Math.round(len / 0.9);
  const at = (t) => [(t - 0.5) * len, 1.62 - Math.sin(t * Math.PI) * 1, -0.1];
  const size = (len / n) * 1.32;
  const t = 0.13;
  const w = 0.24;
  for (let k = 0; k < n; k++) {
    const c = at((k + 0.5) / n);
    const d = at((k + 0.6) / n);
    const l = Math.hypot(d[0] - c[0], d[1] - c[1]);
    const f = [(d[0] - c[0]) / l, (d[1] - c[1]) / l, 0];
    const s = k % 2 ? [0, 0, 1] : [-f[1], f[0], 0];
    const P = (a, b) => [c[0] + f[0] * a + s[0] * b, c[1] + f[1] * a + s[1] * b, c[2] + s[2] * b];
    const h = size / 2;
    const tone = [0x3f434b, 0x4a4e56, 0x363940][k % 3];
    const o = { stuff: SKIN.IRON, skip: 'nf' };
    for (const q of [-1, 1]) {
      K.bar(P(-h * 0.62, q * w), P(h * 0.62, q * w), t, t, tone, o);
      K.bar(P(q * h * 0.6, -w - t * 0.4), P(q * h, -w * 0.3), t, t, shade(tone, 1.05), o);
      K.bar(P(q * h * 0.6, w + t * 0.4), P(q * h, w * 0.3), t, t, shade(tone, 0.95), o);
    }
  }
  return pieces(K);
}

/* ------------------------------------- the castle ------------------------------------- */

/** The keep: three storeys, four corner towers, a central tower, a portal on +z, banners. 52 by 50 units. */
export function buildKeep() {
  const [K, G, W] = trio(111);
  const [w, d, H] = [52, 50, 22];
  const tones = PALE_STONE;
  const trim = 0xc2bcae;
  const F = fourWalls(w, d);
  const rows = [2.4, 10, 17.4];
  for (const [i, f] of [F.front, F.back, F.right, F.left].entries()) {
    foot(K, new Wall(f.at(2, 0), f.u, f.len - 4), 1.7, 0.3, { tones, seed: 60 + i });
    ashlar(K, f, 1.7, H, { row: 0.8, long: 1.7, tones, mortar: 0x9b9687, seed: 61 + i, out: 0.045, gap: 0.05 });
    for (const y of [7.6, 15.2]) for (const g of i === 0 && y < 10 ? [new Wall(f.o, f.u, f.len / 2 - 6), new Wall(f.at(f.len / 2 + 6, 0), f.u, f.len / 2 - 6)] : [f]) {
      course(K, g, y, { h: 0.5, out: 0.36, color: trim, slope: 0.16, ends: false });
      course(K, g, y - 0.24, { h: 0.24, out: 0.2, color: shade(trim, 0.92), slope: 0, ends: false });
    }
    corbels(K, f, H, { step: 1.3, w: 0.42, h: 0.75, out: 0.42, color: trim });
    course(K, f, H, { h: 0.9, out: 0.42, color: trim, slope: 0.1 });
    battlement(K, new Wall(f.at(-0.2, 0, 0.36), f.u, f.len + 0.4), H + 0.9, { w: 1.6, gap: 1.25, h: 1.4, thick: 0.7, color: tones[3], out: 0.08 });
    // Bays: a buttress between each pair of windows, in three stages.
    const n = i < 2 ? 7 : 6;
    const at = (k) => f.len / 2 + (k - (n - 1) / 2) * (i < 2 ? 6 : 6.4);
    for (let k = 0; k < n; k++) rows.forEach((y, row) => {
      if (i === 0 && row < 2 && Math.abs(at(k) - f.len / 2) < 8) return;
      stoneWindow(K, W, f, at(k), y, row === 1 ? 1.7 : 1.4, row === 1 ? 3.7 : 3.1, { head: 'point', t: 0.32, out: 0.24, color: trim, mull: 1, trans: row === 1 ? 3 : 2, n: 6, stoneMull: true, hood: row === 1 });
    });
    for (let k = 0; k <= n; k++) {
      const l = at(k - 0.5);
      if (i === 0 && Math.abs(l - f.len / 2) < 9.5) continue;
      for (const [y0, y1, o] of [[0, 7.5, 0.75], [7.5, 15, 0.55], [15, H - 0.6, 0.36]]) block(K, f, l - 0.6, l + 0.6, y0, y1, 0, o, shade(tones[1], 0.98), { slope: 0.7, skip: 'an' });
    }
  }
  paving(K, -w / 2, -d / 2, w / 2, d / 2, H + 0.88, { size: 4, tones: tones.map((c) => shade(c, 0.82)) });
  // The great hall's roof stands on the deck, inside the wall walk.
  const hall = 36;
  for (const f of Object.values(fourWalls(hall, hall, H + 0.86, 0, -1.6))) {
    ashlar(K, f, 0, 2.1, { row: 0.7, long: 1.7, tones, mortar: 0x9b9687, seed: 67, out: 0.045, gap: 0.05 });
    course(K, f, 1.8, { h: 0.35, out: 0.25, color: trim });
    for (let k = 0; k < 7; k++) stoneWindow(K, W, f, hall / 2 + (k - 3) * 4.6, 0.45, 1.1, 1.05, { t: 0.2, out: 0.18, color: trim, trans: 0, mull: 1, n: 4 });
  }
  pavilion(K, 0, -1.6, hall + 1, hall + 1, H + 2.95, H + 11.4, { row: 1, wide: 1.15, seed: 90 });
  // Corner towers.
  const tower = (O, r, y0, y1, yt, { m = 20, seed = 1, lights = [], cone = 8.8 } = {}) => {
    roundWall(K, O, r, y0, y1, { row: 0.8, long: 1.5, tones, mortar: 0x9b9687, seed, out: 0.045, gap: 0.05 });
    roundCorbels(K, O, r, y1 + 0.05, { m, out: 0.5, h: 0.8, w: 0.4, color: trim });
    const R = r + 0.6;
    K.turn(O, 'y', [[r - 0.2, y1], [R, y1, shade(trim, 0.8)], [R, y1 + 0.42, trim], [R - 0.08, y1 + 0.5, trim], [R - 0.75, y1 + 0.5, trim], [R - 0.75, y1 + 1.4, 0x2a2420, SKIN.DARK]], { sides: 24, stuff: SKIN.STONE, smooth: false });
    roundBattlement(K, O, R - 0.06, y1 + 0.5, { m: Math.round(R * 2.6), h: 0.85, thick: 0.5, color: tones[3], cap: trim });
    coneRoof(K, O, y1 + 1.25, R + 0.05, yt, { row: 0.72, wide: 0.75, seed, inner: R - 0.78, flare: 0.14, thick: 0.09 });
    for (const [a, y, ww, hh] of lights) stoneWindow(K, W, flat(O, r + 0.05, a, 2.6), 1.3, y, ww, hh, { head: 'point', t: 0.24, out: 0.22, color: trim, stoneMull: hh > 3, trans: 2 });
  };
  for (const [k, [sx, sz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    const O = [sx * 25.2, 0, sz * 24.2];
    const face = [Math.atan2(sz, 0), Math.atan2(0, sx)];
    K.turn(O, 'y', [[3.75, 0], [3.7, 1.4, shade(tones[1], 0.94)], [3.4, 2, trim]], { sides: 24, stuff: SKIN.STONE });
    for (const y of [7.6, 15.2, 22]) K.turn(O, 'y', [[3.4, y], [3.65, y + 0.12, trim], [3.65, y + 0.36, trim], [3.4, y + 0.5, trim]], { sides: 24, stuff: SKIN.STONE, smooth: false });
    tower(O, 3.4, 1.8, H + 10, H + 20, { seed: 70 + k, lights: face.flatMap((a) => [3, 10.4, 17.8, 25].map((y) => [a, y, 1, 2.6])) });
    K.turn([O[0], H + 19.4, O[2]], 'y', [[0.42, 0], [0.3, 0.5, GOLD], [0.14, 0.9, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    flag(K, O, H + 19.9, H + 25.2, { w: 3.4, h: 2.6, seed: k, r: 0.12 });
  }
  // The great tower in the middle.
  const M = [0, 0, -1.6];
  tower(M, 5.6, H + 0.8, H + 14, H + 28.6, { m: 30, seed: 80, lights: [0, 1, 2, 3].flatMap((a) => [H + 9.6].map((y) => [(a / 4) * TAU, y, 1.6, 3.4])) });
  K.turn(M, 'y', [[5.6, H + 8.8], [5.9, H + 8.94, trim], [5.9, H + 9.2, trim], [5.6, H + 9.4, trim]], { sides: 28, stuff: SKIN.STONE, smooth: false });
  K.turn([0, H + 27.6, -1.6], 'y', [[0.6, 0], [0.45, 0.7, GOLD], [0.2, 1.3, GOLD]], { sides: 9, stuff: SKIN.BRASS });
  flag(K, M, H + 28.4, H + 36.4, { w: 5.4, h: 4.6, seed: 5, r: 0.17 });
  // The great portal: a pointed arch of four orders under a gable, double doors, banners, the steps.
  const f = F.front;
  const m = w / 2;
  const door = stoneDoor(K, f, m, 1.6, 6.6, 9.4, { head: 'point', wood: 0x54341e, orders: 4, t: 0.42, out: 0.3, deep: 0.34, color: trim, plank: 0.55, n: 12, key: false });
  const [gw, gy, gz] = [door.w / 2 + 0.9, 1.6 + door.h - 2.2, door.out];
  for (const s of [-1, 1]) {
    // The gable's two rakes, and a pinnacle to each side.
    strip(K, f, [m + s * gw, gy], [m, gy + 4.6], 0.5, 0, gz + 0.25, trim, { stuff: SKIN.STONE });
    const x = m + s * (gw + 0.45);
    block(K, f, x - 0.6, x + 0.6, 0, gy, 0, gz + 0.3, shade(tones[1], 1), { skip: 'an' });
    onWall(K, f, x, gy, (gz + 0.3) / 2, () => {
      K.box(-0.75, 0, -0.75, 0.75, 0.4, 0.75, trim, { stuff: SKIN.STONE });
      K.turn([0, 0.4, 0], 'y', [[0.75, 0], [0, 3.4, trim]], { sides: 4, spin: 0.125, stuff: SKIN.STONE, smooth: false });
      K.orb([0, 3.75, 0], 0.2, GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS });
    });
  }
  onWall(K, f, m, gy + 2.6, 0.2, () => DEVICE.arms(K, 2.6, 0x1f3a5f));
  finial(K, f.at(m, 0, 0.5), gy + 4.4, gy + 6.4, { r: 0.24 });
  K.of(SKIN.STONE, [1, 0, 0]);
  for (let k = 0; k < 6; k++) {
    const x = 6 + k * 0.45;
    const y = 1.6 - k * 0.265;
    for (const s of [-1, 1]) K.box(s < 0 ? -x : 0.005, 0, d / 2, s < 0 ? -0.005 : x, y, d / 2 + 0.45 + k * 0.47, shade(0xcdc8bb, 0.96 + ((k + (s > 0 ? 1 : 0)) % 2) * 0.05), { stuff: SKIN.STONE, skip: 'an' });
  }
  K.of();
  for (const x of [-9, 9]) wallBanner(K, f, m + x, 20.6, 2.6, 17, { d: 0.62, nu: 8, nv: 14, seed: x, hem: 'swallow' });
  return pieces(K, G, W);
}

