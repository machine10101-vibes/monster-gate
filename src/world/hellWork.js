import { pieces, trio } from './dwarfKit.js';
import { stonesRound } from './formKit.js';
import {
  BONE, BRASS, FIRE, HOT, IRON, MASK_EYE, PIT, RAG, ROCK, SKIN, TAU, UP, WHITE, WOOD, aim, along, bend, between, bone, burst, chain, clamp, coals, cuff, fill, flames, go, h1, hash3, heat, hoop, iron, lerp, lerp3, limb, line,
  loft, mark, mix, noise3, plane, ring, rock, round, shade, shell, skull, slung, stud, sub, tone, tusk, unit, vein,
} from './hellKit.js';

/**
 * What was made in the Hellmaw: black iron hung with chain, cages and cells, standards, the fires, the Tyrant's mask over
 * the gates and the throne at the end of it. The shared forms are in hellKit.js. Metres, y 0 the floor.
 */

const Z = [0, 0, 1];

/* ------------------------------------------------------------ iron and chain ------------------------------------------------------------ */

/** A black iron bowl on three clawed legs, horns round its rim. The fire in it is drawn apart, at 1.7 m, unless it is to be cut in with it (`lit`). */
export function buildHellBowl(seed, lit = false) {
  const [K, G] = trio(seed + 620);
  K.vary = 0.04;
  K.turn([0, 1.12, 0], 'y', [[0, 0], [0.34, 0.03, iron(0, 1, seed)], [0.66, 0.16, iron(1, 1, seed)], [0.88, 0.32, iron(2, 1, seed)], [0.92, 0.36, IRON[0]], [0.92, 0.42, IRON[0]], [0.98, 0.46, iron(3, 1, seed, 0.6)], [1, 0.58, iron(4, 1, seed, 0.66)], [0.9, 0.59, iron(5, 1, seed, 0.72)], [0.8, 0.36, iron(6, 1, seed, 0.2)]], { sides: 20, stuff: SKIN.IRON });
  // The seam under its rim glows through.
  G.next();
  for (let k = 0; k < 10; k++) {
    const [a, b] = [(k / 10) * TAU, ((k + 0.72) / 10) * TAU];
    const P = (q, y) => [Math.cos(q) * 0.945, y, Math.sin(q) * 0.945];
    G.face([P(a, 1.5), P(b, 1.5), P(b, 1.53), P(a, 1.53)], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], heat(0.22), { stuff: SKIN.BARE });
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const P = (r, y, s = 0) => [Math.cos(a) * r - Math.sin(a) * s, y, Math.sin(a) * r + Math.cos(a) * s];
    limb(K, along(bend([P(0.6, 1.34), P(0.96, 0.8), P(0.68, 0.3), P(0.92, 0.1)]), 9), (t) => 0.12 - 0.055 * Math.sin(t * Math.PI) + (t > 0.9 ? 0.02 : 0), (t, q, n, i, j) => iron(i, j, seed, 0.44 + n[1] * 0.1), { sides: 7, stuff: SKIN.IRON });
    for (const s of [-1, 0, 1]) tusk(K, [P(0.88, 0.1, s * 0.06), P(1.04, 0.12, s * 0.13), P(1.14, 0.02, s * 0.16)], 0.05, seed + k, { rings: 4, sides: 5 });
    // A ring in a boss, and a short end of chain from it.
    const q = 0.4 + k * 2.1;
    const R = (r, y) => [Math.cos(q) * r, y, Math.sin(q) * r];
    stud(K, R(0.99, 1.62), [Math.cos(q), 0, Math.sin(q)], UP, 0.07, iron(k, 3, seed, 0.6));
    chain(K, (t) => R(1.02 - t * 0.06, 1.6 - t * 0.66), 0.21, { out: () => [Math.cos(q), 0, Math.sin(q)], seed: seed + k });
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const P = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    tusk(K, [P(0.9, 1.56), P(1.2, 1.74), P(1.12, 2.18)], 0.12, seed + k, { rings: 7, sides: 6 });
  }
  coals(K, G, [0, 1.48, 0], 0.82, seed, { n: 13 });
  if (lit) flames(G, [0, 1.52, 0], 0.72, 2, seed);
  return pieces(K, G);
}

/** A pillar of the Pit's stone, four-sided and drawn in to a point of horn: a horned skull on the face of it, chain wound round it. */
export function buildPitPillar(seed, tall = 8) {
  const [K, G] = trio(seed + 630);
  K.vary = 0.04;
  const wide = (y) => 0.95 * (1.12 - 0.42 * Math.min(1, y / tall));
  const ringAt = (y, more = 0) => {
    const w = wide(y) + more;
    const c = w * 0.3;
    return [[-w + c, y, -w], [w - c, y, -w], [w, y, -w + c], [w, y, w - c], [w - c, y, w], [-w + c, y, w], [-w, y, w - c], [-w, y, -w + c]];
  };
  // Its foot shod in iron, and a band of it higher up.
  loft(K, [ringAt(0, 0.24), ringAt(0.5, 0.24), ringAt(0.62, 0.16), ringAt(0.72, 0.14), ringAt(0.76, 0.02)], (k, j) => iron(k, j, seed, 0.4 + (k === 2 ? 0.2 : 0)), { stuff: SKIN.IRON, ends: '' });
  // Courses of stone, each a little sprung from the next.
  const m = Math.round(tall / 1.3);
  for (let k = 0; k < m; k++) {
    const [y0, y1] = [lerp(0.7, tall, k / m), lerp(0.7, tall, (k + 1) / m)];
    const e = 0.05;
    const s = (h1(k, seed, 3) - 0.5) * 0.05;
    loft(K, [ringAt(y0, -0.05), ringAt(y0 + e, s), ringAt((y0 + y1) / 2, s + 0.02), ringAt(y1 - e, s), ringAt(y1, -0.05)], (i, j) => (i === 0 || i === 3 ? ROCK[0] : rock(k * 5 + i, j, seed, 0.42 + (j % 2 ? -0.05 : 0.03))), { stuff: SKIN.CLAY, ends: k === m - 1 ? 'b' : '' });
  }
  const yb = tall * 0.55;
  loft(K, [ringAt(yb - 0.14, 0.02), ringAt(yb - 0.12, 0.1), ringAt(yb + 0.12, 0.1), ringAt(yb + 0.14, 0.02)], (k, j) => iron(k + 9, j, seed, 0.48), { stuff: SKIN.IRON, ends: '' });
  for (const s of [-1, 1]) for (const x of [-0.4, 0.4]) stud(K, [x, yb, s * (wide(yb) + 0.1)], [0, 0, s], UP, 0.07, IRON[4]);
  // Chain wound up the lower half of it.
  const [ya, yz] = [1.05, tall * 0.5];
  const turns = Math.round((yz - ya) / 0.86);
  const about = (t) => {
    const y = lerp(ya, yz, t);
    const q = t * turns * TAU + seed;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const w = wide(y) + 0.09;
    const k = Math.min(w / Math.max(Math.abs(c), Math.abs(s)), (w * 1.7) / (Math.abs(c) + Math.abs(s)));
    return [c * k, y, s * k];
  };
  // Half of it at a time, so that it lies close at the corners.
  for (let k = 0; k < turns; k++) chain(K, (t) => about((k + t) / turns), 0.46, { out: (t) => { const p = about((k + t) / turns); return [p[0], 0, p[2]]; }, seed: seed + k });
  for (const s of [-1, 1]) {
    const o = wide(tall * 0.42) + 0.02;
    mark(K, G, plane([0, tall * 0.42, s * o], [s, 0, 0], unit([0, 1, s * -0.05]), [0, 0, s]), 0.36, FIRE, { d: 0.05 });
  }
  tusk(K, [[0, tall - 0.3, 0], [0.1, tall + 1, -0.1], [-0.1, tall + 2, 0.1]], 0.52, seed, { rings: 13, sides: 9 });
  for (const s of [-1, 1]) tusk(K, [[s * 0.36, tall - 0.4, 0], [s * 1.1, tall + 0.3, 0], [s * 1.24, tall + 1.4, 0.1]], 0.28, seed + s, { rings: 11, sides: 7 });
  aim(K, G, [0, tall * 0.62, 0.62], { size: 1.25 }, () => skull(K, G, { seed, horns: 1 }));
  return pieces(K, G);
}

/** A cage of iron straps with what is left of somebody in it, hung on a chain from a bent post. */
export function buildHellCage(seed) {
  const [K, G] = trio(seed + 640);
  K.vary = 0.04;
  const [cx, cy] = [1.5, 1.2];
  burst(K, G, [0.78, 0.42, 0.74], seed, { n: 12, rings: 3, splits: 3, w: 0.035, at: [-0.2, 0, 0] });
  stonesRound(K, 0.5, 6, 0.18, [ROCK[1], ROCK[2], ROCK[3]], seed, { at: [-0.2, 0.05, 0], stuff: SKIN.CLAY });
  const post = bend([[-0.2, -0.1, 0], [-0.3, 3, 0], [0, 5.2, 0], [0.8, 6.1, 0], [1.72, 6.02, 0]]);
  limb(K, along(post, 16), (t, q) => lerp(0.27, 0.14, t) * (1 - Math.abs(Math.sin(q * 2)) * 0.1), (t, q, n, k, j) => iron(k, j, seed, 0.4 + n[1] * 0.1), { sides: 8, stuff: SKIN.IRON, capB: IRON[2] });
  for (const t of [0.2, 0.52]) cuff(K, post, t, lerp(0.27, 0.14, t), 0.11, IRON[3], { sides: 10, studs: 4 });
  tusk(K, [[-0.14, 4.9, 0], [-0.72, 5.8, 0], [-0.4, 6.72, 0]], 0.22, seed, { rings: 12, sides: 7 });
  // The hook it hangs from.
  K.line([[1.5, 6, 0], [1.5, 5.82, 0], [1.6, 5.7, 0], [1.5, 5.6, 0], [1.42, 5.68, 0]], 0.05, IRON[3], { sides: 5, stuff: SKIN.IRON });
  slung(K, [1.5, 5.72, 0], [1.5, 4.36, 0], 0.4, { seed });
  // Its straps, bowed out and riveted to their hoops, gathered under a ring.
  const prof = bend([[0.8, 0.06], [0.9, 1.1], [0.78, 2.3], [0.14, 3.1]].map(([r, y]) => [r, y, 0]));
  const n = 10;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const m = 8;
    const at = (i, j) => {
      const [r, y] = prof(j / m);
      const o = r + (i % 3 ? 0.02 : -0.015);
      const w = (i < 2 ? -1 : 1) * 0.055;
      return [cx + c * o - s * w, cy + y, s * o + c * w];
    };
    shell(K, 4, m, (i, j) => at(((i % 4) + 4) % 4, j), (i, j) => iron(k, j + i, seed, i === 1 ? 0.52 : 0.34), { wrap: true, side: -1, stuff: SKIN.IRON, smooth: 0 });
  }
  for (const [y, r] of [[0.1, 0.84], [1.2, 0.94], [2.3, 0.83]]) {
    hoop(K, [cx, cy + y, 0], r, 0.12, iron(y * 3, 2, seed, 0.46), { sides: 20 });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      if (Math.sin(a) > -0.5) stud(K, [cx + Math.cos(a) * (r + 0.005), cy + y, Math.sin(a) * (r + 0.005)], [Math.cos(a), 0, Math.sin(a)], UP, 0.032, IRON[4]);
    }
  }
  K.turn([cx, cy + 3.02, 0], 'y', [[0.2, 0], [0.24, 0.06, IRON[3]], [0.14, 0.14, IRON[3]], [0.05, 0.2, IRON[2]], [0.05, 0.3, IRON[2]]], { sides: 10, stuff: SKIN.IRON });
  K.disc([cx, cy + 0.08, 0], 'y', 0.8, iron(7, 1, seed, 0.24), { sides: 14, stuff: SKIN.IRON });
  K.disc([cx, cy + 0.03, 0], [0, -1, 0], 0.8, IRON[0], { sides: 14, stuff: SKIN.IRON });
  // Somebody, sitting with their back to the bars.
  const at = (x, y, z) => [cx + x, cy + y, z];
  const spine = bend([at(0, 0.14, -0.3), at(0.02, 0.5, -0.36), at(0.02, 0.9, -0.24), at(0, 1.22, -0.08)]);
  limb(K, along(spine, 10), (t) => (Math.round(t * 10) % 2 ? 0.066 : 0.044), (t, q, m) => tone(BONE, 0.5 + m[1] * 0.1), { sides: 5, stuff: SKIN.BONE });
  for (let k = 0; k < 4; k++) {
    const p = spine(0.5 + k * 0.13);
    const w = [0.22, 0.26, 0.26, 0.2][k];
    for (const s of [-1, 1]) K.line([p, go(p, [s * w, -0.02, 0.1], 1), go(p, [s * w * 0.9, -0.08, 0.3], 1), go(p, [s * 0.04, -0.1, 0.38], 1)], 0.024, tone(BONE, 0.52 + k * 0.05), { sides: 3, stuff: SKIN.BONE, ends: false });
  }
  for (const s of [-1, 1]) {
    bone(K, at(s * 0.12, 0.17, -0.24), at(s * 0.32, 0.62, 0.16), 0.042, seed + s);
    bone(K, at(s * 0.32, 0.62, 0.16), at(s * 0.26, 0.14, 0.42), 0.036, seed + s * 2);
    bone(K, at(s * 0.27, 1.06, -0.12), at(s * 0.44, 0.72, 0.06), 0.032, seed + s * 3);
    bone(K, at(s * 0.44, 0.72, 0.06), at(s * 0.3, 0.6, 0.36), 0.028, seed + s * 4);
  }
  K.chunk(at(0, 0.19, -0.26), [0.2, 0.13, 0.13], BONE[2], { n: 8, seed, stuff: SKIN.BONE });
  aim(K, G, at(0, 1.2, 0.06), { yaw: 0.2 + h1(1, seed), pitch: 0.14, size: 0.6 }, () => skull(K, G, { seed }));
  return pieces(K, G);
}

/** A cell let into the wall: a brow of horned rock over an iron grille, and a red light behind it. Its back is to -z. */
export function buildCell(seed) {
  const [K, G] = trio(seed + 650);
  K.vary = 0.04;
  // The mouth of it, and the rock standing round that: from the left foot up over and down to the right.
  const hole = (t) => {
    const q = clamp((t - 0.24) / 0.52, 0, 1) * Math.PI;
    const up = t < 0.24 ? t / 0.24 : t > 0.76 ? (1 - t) / 0.24 : 1;
    return [-Math.cos(q) * 1.5, up * 2.45 + Math.sin(q) * 0.86];
  };
  const brow = (t) => {
    const q = clamp((t - 0.2) / 0.6, 0, 1) * Math.PI;
    const up = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
    return [-Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.7 * (2.48 - up * 0.3), up * 3.3 + Math.sin(q) ** 0.8 * 1.32];
  };
  const n = 22;
  const grid = (i, j) => {
    const t = i / n;
    const [a, b] = [hole(t), brow(t)];
    const [k, z] = [[1.02, -0.9], [1.0, 0.44], [0.84, 0.82], [0.44, 0.9], [0.1, 0.72], [0, 0.4], [0, -0.55]][j];
    const h = j > 0 && j < 5 ? (hash3(i, j, seed, 850) - 0.5) * 0.24 : 0;
    const w = k + (j > 1 && j < 5 ? (hash3(i, j, seed, 851) - 0.5) * 0.12 : 0);
    return [lerp(a[0], b[0], w), Math.max(0, lerp(a[1], b[1], w)) * (i === 0 || i === n ? 0 : 1), z + h];
  };
  shell(K, n, 6, grid, (i, j, m) => (j === 5 ? ROCK[0] : rock(i, j, seed, (j === 4 ? 0.24 : 0.42) + m[1] * 0.16)), { side: 1, stuff: SKIN.CLAY, smooth: 0.15 });
  const spot = between(grid, 6);
  for (const i of [2.4, 6.2, 15.4, 19.8]) vein(K, G, spot, Array.from({ length: 5 }, (_, q) => [i + (hash3(q, i * 10, seed, 852) - 0.5) * 1.1, 4.5 - q * 0.75]), (t) => 0.05 * (1 - t) + 0.004, (t) => heat(0.5 - t * 0.34), { lip: ROCK[0], lift: 0.03 });
  // What burns behind the grille.
  shell(G, 6, 6, (i, j) => {
    const y = (j / 6) * 3.46;
    const w = y <= 2.4 ? 1.56 : 1.56 * Math.sqrt(Math.max(0, 1 - ((y - 2.4) / 1.07) ** 2));
    return [lerp(-w, w, i / 6), y, -0.5];
  }, null, { side: -1, stuff: SKIN.BARE, paint: (i, j) => mix(0x160305, heat(0.4), clamp((1 - j / 4.4) * (0.55 + hash3(i, j, seed, 853) * 0.7), 0, 1)) });
  K.face([[-1.5, 0.02, -0.5], [1.5, 0.02, -0.5], [1.5, 0.02, 0.7], [-1.5, 0.02, 0.7]], UP, ROCK[0], { stuff: SKIN.CLAY });
  // The grille: bars beaten to points, two straps across them, a lock.
  for (const x of [-1.2, -0.72, -0.24, 0.24, 0.72, 1.2]) K.rod([x, 0, 0.55], [x, 2.5 + Math.sqrt(Math.max(0, 1 - (x / 1.5) ** 2)) * 0.8, 0.55], 0.075, iron(x * 9, 2, seed, 0.46), { sides: 6, stuff: SKIN.IRON, ends: '' });
  for (const y of [0.8, 2]) {
    K.box(-1.5, y - 0.09, 0.6, 1.5, y + 0.09, 0.67, iron(y, 3, seed, 0.54), { stuff: SKIN.IRON });
    for (const x of [-1.2, -0.72, -0.24, 0.24, 0.72, 1.2]) stud(K, [x, y, 0.67], Z, UP, 0.045, IRON[4]);
  }
  K.box(0.22, 1.08, 0.66, 0.78, 1.74, 0.78, BRASS[2], { stuff: SKIN.BRASS, skip: 'a' });
  const lock = plane([0.5, 1.41, 0.78]);
  ring(K.next(), lock, 0, 0.03, 0.14, 0.025, BRASS[4], { n: 10, stuff: SKIN.BRASS });
  fill(G.next(), lock, [...round(0, 0.05, 0.065, 8)], FIRE, { stuff: SKIN.BARE, d: 0.014 });
  fill(G, lock, [[-0.03, 0.02], [0.03, 0.02], [0.045, -0.12], [-0.045, -0.12]], FIRE, { stuff: SKIN.BARE, d: 0.013 });
  slung(K, [-1.9, 3.75, 0.98], [1.9, 3.75, 0.98], 0.42, { sag: 0.72, seed });
  for (const s of [-1, 1]) {
    tusk(K, [[s * 1.75, 4.1, 0.2], [s * 2.52, 5.1, 0.4], [s * 2.2, 6.1, 0.7]], 0.38, seed + s, { rings: 13, sides: 8 });
    tusk(K, [[s * 2.05, 0, 0.72], [s * 2.6, 1, 1], [s * 2.2, 2.04, 1.1]], 0.31, seed + s * 2, { rings: 11, sides: 7 });
    stud(K, [s * 1.9, 3.78, 0.94], Z, UP, 0.12, IRON[3]);
  }
  aim(K, G, [0, 3.62, 0.74], { size: 0.98 }, () => skull(K, G, { seed, horns: 1 }));
  return pieces(K, G);
}

/** A rack of irons: hooks, collars, a wheel and a coat of keys, hung on a frame of black timber. */
export function buildIronRack(seed) {
  const [K, G] = trio(seed + 660);
  K.vary = 0.05;
  const wood = (k, j = 0) => tone(WOOD, 0.34 + hash3(k, j, seed, 854) * 0.5);
  for (const s of [-1, 1]) limb(K, along((t) => [s * lerp(1.7, 1.5, t), t * 3.46, lerp(0.3, 0, t)], 5), (t, q) => (0.18 - t * 0.03) / Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))) / 1.12, (t, q, n, k, j) => wood(k, j), { sides: 8, stuff: SKIN.WOOD, capB: WOOD[3] });
  K.bar([-1.95, 3.1, 0.05], [1.95, 3.1, 0.05], 0.3, 0.26, WOOD[2], { stuff: SKIN.WOOD });
  K.bar([-1.72, 1.1, 0.2], [1.72, 1.1, 0.2], 0.22, 0.2, WOOD[2], { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) for (const [y, x, z] of [[3.1, 1.52, 0.18], [1.1, 1.62, 0.3]]) {
    K.box(s * x - 0.17, y - 0.05, z - 0.02, s * x + 0.17, y + 0.05, z + 0.02, iron(y, s, seed, 0.44), { stuff: SKIN.IRON, skip: 'a' });
    for (const e of [-0.11, 0.11]) stud(K, [s * x + e, y, z + 0.02], Z, UP, 0.03, IRON[4]);
  }
  // The wheel: a tyre with teeth on it, a hub, six spokes.
  const hub = [-0.9, 2.0, 0.24];
  K.turn(hub, 'z', [[0.52, -0.06], [0.68, -0.05, iron(1, 1, seed)], [0.7, 0, iron(2, 1, seed, 0.56)], [0.68, 0.05, iron(3, 1, seed)], [0.52, 0.06, iron(4, 1, seed, 0.5)], [0.52, -0.06, IRON[0]]], { sides: 18, stuff: SKIN.IRON });
  K.turn(hub, 'z', [[0.16, -0.08], [0.17, 0.08, iron(5, 1, seed)], [0.1, 0.13, iron(6, 1, seed, 0.6)], [0, 0.13, iron(7, 1, seed, 0.6)]], { sides: 9, stuff: SKIN.IRON });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.2;
    const P = (r) => [hub[0] + Math.cos(a) * r, hub[1] + Math.sin(a) * r, hub[2]];
    K.rod(P(0.14), P(0.54), 0.045, iron(k, 4, seed, 0.46), { sides: 5, stuff: SKIN.IRON, ends: '' });
    stud(K, P(0.695), [Math.cos(a), Math.sin(a), 0], Z, 0.05, IRON[4]);
  }
  K.rod([hub[0], 3, 0.2], [hub[0], 2.66, 0.24], 0.04, IRON[2], { sides: 5, stuff: SKIN.IRON, ends: '' });
  // Hooks and collars by turns, each on its length of chain.
  for (const [k, x] of [0.1, 0.5, 0.9, 1.3].entries()) {
    const end = 2.3 - (k % 2) * 0.4;
    slung(K, [x, 2.96, 0.24], [x, end, 0.24], 0.24, { seed: seed + k });
    if (k % 2) {
      const at = [x, 1.64, 0.24];
      K.turn(at, 'z', [[0.16, -0.05], [0.21, -0.05, iron(k, 5, seed)], [0.21, 0.05, iron(k, 6, seed, 0.56)], [0.16, 0.05, iron(k, 7, seed, 0.6)], [0.16, -0.05, IRON[0]]], { sides: 12, stuff: SKIN.IRON });
      K.box(x - 0.05, 1.8, 0.2, x + 0.05, 1.92, 0.28, IRON[3], { stuff: SKIN.IRON });
      for (const s of [-1, 1]) tusk(K, [[x + s * 0.2, 1.64, 0.24], [x + s * 0.24, 1.64, 0.24], [x + s * 0.3, 1.64, 0.24]], 0.035, 1, { rings: 2, sides: 4, tones: () => IRON[4], stuff: SKIN.IRON });
    } else K.line(along(bend([[x, end + 0.04, 0.24], [x, 1.8, 0.24], [x + 0.13, 1.62, 0.24], [x + 0.27, 1.72, 0.24], [x + 0.26, 1.9, 0.24]]), 9), (t) => 0.05 * (1 - t ** 3 * 0.85), iron(k, 8, seed, 0.56), { sides: 5, stuff: SKIN.IRON });
  }
  // Keys on nails along the lower rail.
  for (let k = 0; k < 5; k++) {
    const x = -1.4 + k * 0.7;
    const c = tone(BRASS, 0.5 + h1(k, seed, 6) * 0.3);
    aim(K, G, [x, 1.02, 0.34], { roll: (h1(k, seed, 7) - 0.5) * 0.3 }, () => {
      K.turn([0, -0.08, 0], 'z', [[0.055, -0.02], [0.1, -0.02, c], [0.1, 0.02, c], [0.055, 0.02, shade(c, 1.1)], [0.055, -0.02, BRASS[0]]], { sides: 8, stuff: SKIN.BRASS });
      K.rod([0, -0.17, 0], [0, -0.44, 0], 0.026, c, { sides: 5, stuff: SKIN.BRASS });
      for (const y of [-0.31, -0.4]) K.box(0.01, y - 0.025, -0.016, 0.11 - (k % 2) * 0.03, y + 0.025, 0.016, c, { stuff: SKIN.BRASS, skip: 'd' });
    });
    stud(K, [x, 1.0, 0.3], Z, UP, 0.03, IRON[3]);
  }
  return pieces(K, G);
}

/** Chains hung from over the wall's edge. Hangs from y 0, its back to -z. */
export function buildHellChains(seed) {
  const [K, G] = trio(seed + 670);
  K.vary = 0.04;
  for (let k = 0; k < 4; k++) {
    const x = -1.2 + k * 0.8 + (h1(k, seed) - 0.5) * 0.4;
    const l = 1.6 + h1(k, seed, 1) * 2.8;
    slung(K, [x, 0.12, 0.16], [x, -l, 0.2], seed % 2 ? 0.5 : 0.78, { seed: seed + k });
    if (k % 2) K.line(along(bend([[x, -l + 0.06, 0.2], [x, -l - 0.4, 0.2], [x + 0.18, -l - 0.62, 0.2], [x + 0.36, -l - 0.34, 0.2]]), 6), (t) => 0.075 * (1 - t ** 3 * 0.8), IRON[3], { sides: 5, stuff: SKIN.IRON });
    else if (seed % 2) aim(K, G, [x, -l - 0.62, 0.24], { yaw: (h1(k, seed, 4) - 0.5) * 0.8, size: 0.58 }, () => skull(K, G, { seed: seed + k, horns: k ? 0 : 1, lit: false, fine: k > 0 }));
    else {
      // A manacle, open.
      const c = [x, -l - 0.18, 0.2];
      K.turn(c, 'z', [[0.13, -0.05], [0.18, -0.05, IRON[2]], [0.18, 0.05, IRON[3]], [0.13, 0.05, IRON[3]], [0.13, -0.05, IRON[0]]], { sides: 8, from: -0.2, to: 0.66, stuff: SKIN.IRON });
    }
  }
  return pieces(K, G);
}

/** A tattered standard on a pole of horn: the mark of the Pit on red cloth. Faces +z. */
export function buildStandard(seed) {
  const [K, G] = trio(seed + 680);
  K.vary = 0.03;
  burst(K, G, [0.76, 0.36, 0.64], seed, { n: 12, rings: 3, splits: 3, w: 0.035, at: [0, 0, -0.1] });
  stonesRound(K, 0.42, 6, 0.17, [ROCK[1], ROCK[2], ROCK[3]], seed, { at: [0, 0.04, -0.1], stuff: SKIN.CLAY });
  tusk(K, [[0, -0.1, -0.1], [0.06, 2.4, -0.1], [0, 5.4, -0.1], [0, 6.42, 0]], 0.17, seed, { rings: 26, sides: 7, full: 0.4, twist: 1.4 });
  K.rod([-1.24, 5.06, 0.1], [1.24, 5.06, 0.1], 0.075, IRON[2], { sides: 7, stuff: SKIN.IRON });
  for (const x of [-0.94, -0.32, 0.32, 0.94]) K.turn([x - 0.05, 5.04, 0.1], 'x', [[0.09, 0], [0.105, 0.05, RAG[3]], [0.09, 0.1, RAG[3]]], { sides: 7, stuff: SKIN.CLOTH });
  // The cloth: a border of brass thread, its hem in rags.
  const hem = (x) => 1.06 + noise3(x * 2.4 + 9, 0, seed, 855) * 1.7 + Math.abs(x) * 0.2;
  const zAt = (x, y) => 0.14 + Math.sin(x * 4 + y * 0.8) * 0.075;
  const [nu, nv] = [14, 11];
  K.cloth(nu, nv, (i, j) => {
    const x = lerp(-1.02, 1.02, i / nu) * (1 - Math.sin((j / nv) * Math.PI) * 0.05);
    const y = lerp(5, hem(x + (i % 2) * 0.16), j / nv);
    return [x, y, zAt(x, y)];
  }, (i, j) => {
    if (j > nv - 4 + h1(i, seed, 3) * 6) return null;
    if (i === 1 || i === nu - 2) return BRASS[3];
    return j === nv - 1 ? RAG[0] : tone(RAG, 0.52 + Math.sin(((i / nu) * 2 - 1) * 4 + 1 - j * 0.3) * 0.16 - (j / nv) * 0.12);
  }, { out: Z, thin: 0.012, seams: true });
  mark(K, G, (x, y, d) => [x, 3.44 + y, zAt(x, 3.44 + y) + d], 0.52, FIRE, { d: 0.05, n: 18, groove: RAG[0] });
  for (const s of [-1, 1]) {
    tusk(K, [[s * 1.18, 5.06, 0.1], [s * 1.5, 5.28, 0.1], [s * 1.44, 5.82, 0.1]], 0.1, seed + s, { rings: 7, sides: 6 });
    K.line([[s * 0.98, 5.0, 0.18], [s * 0.98, 4.9, 0.3]], 0.03, IRON[3], { sides: 4, stuff: SKIN.IRON, ends: false });
    aim(K, G, [s * 0.98, 4.48, 0.34], { yaw: s * 0.16, size: 0.42 }, () => skull(K, G, { seed: seed + s, lit: false, horns: 0.9, fine: false }));
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ fire ------------------------------------------------------------ */

/** Black timbers stacked crosswise with the fire already in them; the flames are drawn apart. */
export function buildPyre(seed) {
  const [K, G] = trio(seed + 690);
  K.vary = 0.05;
  const ASH = [0x2a2426, 0x453c3e, 0x655a5c];
  const [n, rings] = [20, 5];
  const grid = (i, j) => {
    const q = (((i % n) + n) % n / n) * TAU;
    const o = 1 - j / rings;
    const e = 0.93 + noise3(Math.cos(q) * 2 + 7, 0, Math.sin(q) * 2 + 7, seed) * 0.14;
    return [Math.cos(q) * 2.6 * o * e, j ? 0.42 * (1 - o * o) * (0.7 + hash3(((i % n) + n) % n, j, seed, 856) * 0.6) + 0.02 : 0, Math.sin(q) * 2.6 * o * e];
  };
  shell(K, n, rings, grid, (i, j) => tone(ASH, 0.2 + hash3(i, j, seed, 857) * 0.7), { wrap: true, stuff: SKIN.EARTH, smooth: 0.5 });
  const spot = between(grid, rings);
  for (let k = 0; k < 9; k++) {
    const i = (k + h1(k, seed, 2) * 0.6) * (n / 9);
    vein(K, G, spot, Array.from({ length: 5 }, (_, q) => [i + (hash3(k, q, seed, 858) - 0.5) * 1.6, 0.5 + q * 0.85]), (t) => 0.03 + t * 0.07, (t) => heat(0.3 + t * 0.5), { lip: ASH[0], lift: 0.025 });
  }
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4 + seed;
    const o = 1.5 + h1(k, seed, 4) * 0.9;
    const s = 0.09 + h1(k, seed, 5) * 0.08;
    const on = k % 3 === 0;
    (on ? G : K).chunk([Math.cos(a) * o, 0.12 + s * 0.4 + (2.6 - o) * 0.1, Math.sin(a) * o], [s, s * 0.7, s], on ? heat(0.4 + h1(k, seed, 6) * 0.4) : 0x1c1516, { n: 6, seed: seed * 5 + k, stuff: on ? SKIN.BARE : SKIN.DARK, under: 0.4 });
  }
  for (let c = 0; c < 5; c++) for (let k = -1; k <= 1; k++) {
    const l = 2 - c * 0.24;
    const o = k * (1.1 - c * 0.12);
    const y = 0.35 + c * 0.52;
    const j = (h1(c * 3 + k, seed) - 0.5) * 0.4;
    log(K, G, c % 2 ? [[-l, y, o + j], [l, y + j * 0.3, o - j]] : [[o + j, y, -l], [o - j, y + j * 0.3, l]], 0.27, seed * 40 + c * 3 + k);
  }
  // The stake, and the chain that is still on it.
  limb(K, along((t) => [Math.sin(t * 3) * 0.05, lerp(2.4, 4.62, t), 0], 5), (t, q) => 0.23 - t * 0.02 + Math.abs(Math.cos(q * 2)) * 0.015, (t, q, m, k, j) => tone(WOOD, 0.3 + hash3(k, j, seed, 859) * 0.5), { sides: 8, stuff: SKIN.WOOD, capB: WOOD[3] });
  chain(K, (t) => [Math.cos(t * TAU * 1.5) * 0.3, 4.1 - t * 0.7, Math.sin(t * TAU * 1.5) * 0.3], 0.3, { out: (t) => [Math.cos(t * TAU * 1.5), 0, Math.sin(t * TAU * 1.5)], seed });
  chain(K, bend([[-0.3, 3.42, 0], [-0.4, 3.1, 0.3], [-0.5, 2.7, 0.62], [-0.56, 2.72, 1.02]]), 0.3, { seed: 2 });
  aim(K, G, [0, 2.76, 1.12], { pitch: -0.06, size: 0.74 }, () => skull(K, G, { seed, horns: 1 }));
  return pieces(K, G);
}
/** A log burnt to scales, the fire showing between some of them. */
function log(K, G, [a, b], r, seed) {
  const f = unit(sub(b, a));
  const side = [-f[2], 0, f[0]];
  const [nu, nv] = [8, 9];
  const at = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const q = (k / nu) * TAU;
    const w = r * (1 - (j / nv) * 0.14) * (0.92 + hash3(k, j, seed, 860) * 0.16) * (j === 0 || j === nv ? 0.86 : 1);
    return go(go(lerp3(a, b, clamp((j + (j && j < nv ? (hash3(k, j, seed, 861) - 0.5) * 0.6 : 0)) / nv, 0, 1)), side, Math.cos(q) * w), UP, Math.sin(q) * w);
  };
  const lit = (i, j) => noise3(i * 0.9 + 3, seed * 1.7, j * 0.8 + 3, 862) > 0.6;
  shell(K, nu, nv, at, (i, j) => (lit(i, j) ? null : tone(WOOD, 0.1 + hash3(i, j, seed, 863) * 0.6)), { wrap: true, stuff: SKIN.WOOD, smooth: 0.2 });
  shell(G, nu, nv, at, (i, j) => (lit(i, j) ? heat(0.14 + hash3(i, j, seed, 864) * 0.5) : null), { wrap: true, stuff: SKIN.BARE, smooth: 0.2 });
  for (const [j, s] of [[0, -1], [nv, 1]]) K.next().face(Array.from({ length: nu }, (_, i) => at(i, j)), go([0, 0, 0], f, s), WOOD[2], { stuff: SKIN.END });
}

/* ------------------------------------------------------------ the Tyrant ------------------------------------------------------------ */

/** The face over a gate, chained between the tusks: the Tyrant's own, in iron, six horns and all. Looks to +z, hangs from its middle. */
export function buildGateMask() {
  const [K, G] = trio(710);
  K.vary = 0.03;
  // Beaten out of one sheet: [y, half its width, how far forward, how far back].
  const R = [[-1.5, 0.3, 0.78, 0.2], [-1.36, 0.62, 0.9, 0.1], [-1.1, 0.78, 0.86, 0], [-0.78, 0.9, 0.84, -0.1], [-0.3, 1.06, 0.86, -0.3], [0.1, 1.22, 0.76, -0.4], [0.46, 1.28, 0.8, -0.5], [0.86, 1.16, 0.66, -0.5], [1.2, 0.86, 0.4, -0.5], [1.44, 0.42, 0.06, -0.4], [1.5, 0, -0.14, -0.14]];
  const nu = 16;
  shell(K, nu, R.length - 1, (i, j) => {
    const [y, w, f, b] = R[j];
    const q = lerp(-0.12, 1.12, i / nu) * Math.PI;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const mouth = y > -1.3 && y < -0.6 && Math.abs(c) < 0.6 ? 0.1 : 0;
    return [Math.sign(c) * Math.abs(c) ** 0.86 * w, y, s > 0 ? Math.sign(s) * s ** 0.7 * f - mouth : s * -b * 2.4];
  }, (i, j, n) => iron(i, j, 5, 0.34 + n[1] * 0.18 + n[2] * 0.06), { side: 1, stuff: SKIN.IRON, smooth: 0.6 });
  // The mouth: fire behind a row of iron-shod teeth.
  const lip = [[-0.62, -0.62], [-0.2, -0.7], [0.2, -0.7], [0.62, -0.62], [0.66, -0.9], [0.42, -1.2], [0, -1.28], [-0.42, -1.2], [-0.66, -0.9]];
  const m = (x, y, d) => [x, y, 0.9 - x * x * 0.42 + d];
  lip.forEach((p, k) => fill(G.next(), m, [[0, -0.94], p, lip[(k + 1) % lip.length]], [heat(0.5), heat(0.72), heat(0.5), heat(0.3), heat(0.3), heat(0.42), heat(0.42), heat(0.3), heat(0.3)][k], { stuff: SKIN.BARE, d: 0.02 }));
  K.line([...lip, lip[0]].map(([x, y]) => m(x, y, 0.03)), 0.07, IRON[3], { sides: 5, stuff: SKIN.IRON, ends: false });
  const ivory = (t) => tone(BONE, 0.44 + t * 0.56);
  for (const s of [-1, 1]) {
    for (const [x, h] of [[0.12, 0.22], [0.3, 0.3], [0.5, 0.42]]) tusk(K, [m(s * x, -0.66, 0.08), m(s * x, -0.66 - h * 0.5, 0.16), m(s * x * 0.98, -0.66 - h, 0.14)], 0.075, 1, { rings: 4, sides: 5, tones: ivory });
    for (const [x, h] of [[0.22, 0.26], [0.46, 0.5]]) tusk(K, [m(s * x, -1.22 + x * 0.2, 0.08), m(s * x, -1.22 + x * 0.2 + h * 0.5, 0.2), m(s * x, -1.22 + x * 0.2 + h, 0.2)], 0.08, 2, { rings: 4, sides: 5, tones: ivory });
    const M = (x, y, z) => [s * x, y, z];
    // An eye, slanted, in the dark under the brow.
    K.next().face([M(0.14, 0.06, 0.86), M(0.4, -0.04, 0.84), M(0.84, 0.16, 0.66), M(0.94, 0.42, 0.6), M(0.6, 0.42, 0.8), M(0.2, 0.24, 0.88)], [s * 0.3, 0, 1], PIT, { stuff: SKIN.DARK });
    const e = MASK_EYE.rim.map((p) => M(...p));
    e.forEach((p, k) => G.next().face([M(...MASK_EYE.mid), p, e[(k + 1) % 6]], [s * 0.3, 0, 1], [HOT, FIRE, FIRE, HOT, WHITE, WHITE][k], { stuff: SKIN.BARE }));
    limb(K, along(bend([M(0.02, 0.14, 0.98), M(0.3, 0.36, 0.96), M(0.74, 0.62, 0.8), M(1.24, 0.92, 0.38)]), 7), (t, q) => (0.12 + Math.sin(t * Math.PI) * 0.08) * (1 + Math.max(0, Math.cos(q)) * 0.3), (t, q, n, k, j) => iron(k, j, 6, 0.5 + n[1] * 0.16), { sides: 7, stuff: SKIN.IRON, smooth: 0.5 });
    limb(K, along(bend([M(0.18, -0.3, 0.92), M(0.56, -0.2, 0.84), M(0.96, -0.02, 0.52), M(1.18, 0.2, 0.1)]), 6), (t) => 0.13 - t * 0.05, (t, q, n, k, j) => iron(k, j, 7, 0.44 + n[1] * 0.16), { sides: 6, stuff: SKIN.IRON, smooth: 0.5 });
    // Rivets where the horns are let in; three horns a side.
    for (const [P, r, rings] of [[[[0.9, 0.9, 0], [2, 1.2, 0], [2.6, 2.2, 0.2]], 0.38, 15], [[[0.5, 1.2, 0], [0.9, 2.1, -0.1], [0.7, 3, 0]], 0.3, 13], [[[1, 0.1, 0], [1.8, -0.2, 0.2], [2, -0.9, 0.5]], 0.25, 10]]) {
      const { at, thick } = tusk(K, P.map(([x, y, z]) => M(x, y, z)), r, rings, { rings, sides: 8, twist: 0.5 * s });
      cuff(K, at, 0.13, thick(0.13), 0.09, IRON[3], { sides: 10, studs: 5 });
    }
    slung(K, M(1.1, 1, 0.1), M(3.2, 1.5, 0), 0.42, { sag: 0.24, seed: 4 + s });
  }
  // Its nose, broken flat.
  loft(K, [[[-0.08, 0.22, 0.86], [0.08, 0.22, 0.86], [0.05, 0.2, 1.04], [-0.05, 0.2, 1.04]], [[-0.2, -0.3, 0.86], [0.2, -0.3, 0.86], [0.12, -0.28, 1.16], [-0.12, -0.28, 1.16]], [[-0.26, -0.44, 0.84], [0.26, -0.44, 0.84], [0.14, -0.46, 1.08], [-0.14, -0.46, 1.08]]], (k, j) => iron(k, j, 8, 0.48), { stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.next().face([[s * 0.05, -0.42, 1.1], [s * 0.15, -0.42, 1.06], [s * 0.12, -0.32, 1.15]], [s * 0.2, -0.4, 1], PIT, { stuff: SKIN.DARK });
  return pieces(K, G);
}

/**
 * The Pit Throne: three steps of black rock with the fire in their joints, a seat a giant's height off the floor, arms
 * that end in horned skulls, and a back of tusks spread like a hand behind the mark of the Pit. Faces +z.
 */
export function buildPitThrone() {
  const [K, G] = trio(720);
  K.vary = 0.04;
  // Each step is paved in slabs, two of its corners struck off, the fire in every joint.
  for (const [s, [hw, y0, y1, z1, in1]] of [[6.8, 0, 0.7, 4.6, 3.5], [5.6, 0.7, 1.4, 3.5, 2.4], [4.5, 1.4, 2.1, 2.4, -3.4]].entries()) {
    const z0 = -3.4;
    const c = 0.9;
    const out = (e, y) => [[-hw + e, y, z0], [hw - e, y, z0], [hw - e, y, z1 - c], [hw - c - e * 0.4, y, z1 - e], [-hw + c + e * 0.4, y, z1 - e], [-hw + e, y, z1 - c]];
    // Its faces: a dark plinth, a course of stone, a nosing.
    loft(K, [out(0.1, y0), out(0.1, y0 + 0.12), out(0.02, y0 + 0.14), out(0.02, y0 + 0.52), out(0, y0 + 0.54), out(0, y1 - 0.04), out(0.05, y1)], (k, j) => (k < 2 ? ROCK[0] : k === 2 || k === 3 ? rock(k, j, s + 1, 0.3) : rock(k, j, s + 1, 0.52)), { stuff: SKIN.CLAY, ends: '', skip: (k, j) => j === 0 });
    // Upright joints in the course, alight, and a line of it under the nosing.
    const front = plane([0, y0, z1 - 0.02]);
    const nf = Math.round((hw - c) / 0.62);
    for (let k = 0; k < nf * 2; k++) {
      const x = lerp(-hw + c + 0.1, hw - c - 0.1, (k + 0.5) / (nf * 2));
      fill(G.next(), front, [[x - 0.4, 0.485], [x + 0.36, 0.485], [x + 0.36, 0.52], [x - 0.4, 0.52]], heat(0.16 + h1(k, s, 8) * 0.24), { d: 0.012, stuff: SKIN.BARE });
      if (k) fill(K.next(), front, [[x - 0.63, 0.15], [x - 0.59, 0.15], [x - 0.59, 0.48], [x - 0.63, 0.48]], ROCK[0], { d: 0.008, stuff: SKIN.DARK });
    }
    for (const e of [-1, 1]) {
      const wall = plane([e * (hw - 0.02), y0, 0], [0, 0, -e], UP, [e, 0, 0]);
      const m = 5;
      for (let k = 0; k < m; k++) {
        const z = lerp(z0 + 0.7, z1 - c - 0.7, k / (m - 1));
        fill(G.next(), wall, [[-e * z - 0.5, 0.485], [-e * z + 0.5, 0.485], [-e * z + 0.5, 0.52], [-e * z - 0.5, 0.52]], heat(0.12 + h1(k, s, 9 + e) * 0.24), { d: 0.012, stuff: SKIN.BARE });
      }
    }
    // The tread: one sheet of fire, and the slabs laid a finger's breadth apart over it.
    G.next().face(out(0.08, y1 - 0.005), UP, heat(0.34), { stuff: SKIN.BARE });
    slabs(K, s, hw - 0.05, y1, z0, z1 - 0.05, c, in1, [6.8, 5.6, 4.5][s + 1] ?? 0);
  }
  // The seat: iron plates between bars of it, the fire in the slots; a cushion of red hide over the edge.
  K.box(-2.5, 2.1, -2.5, 2.5, 4, 1.3, IRON[1], { stuff: SKIN.IRON, skip: 'nfa' });
  const front = plane([0, 2.1, 1.3]);
  for (let k = 0; k < 5; k++) {
    const x = -2 + k;
    K.box(x - 0.4, 2.24, 1.3, x + 0.4, 3.86, 1.36, iron(k, 1, 9, 0.38), { stuff: SKIN.IRON, skip: 'a' });
    for (const [a, b] of [[-0.3, 0.26], [0.3, 0.26], [-0.3, 1.64], [0.3, 1.64]]) stud(K, [x + a, 2.1 + b, 1.36], Z, UP, 0.06, IRON[4]);
    if (k < 4) fill(G.next(), front, [[x + 0.45, 0.2], [x + 0.55, 0.2], [x + 0.55, 1.72], [x + 0.45, 1.72]], heat(0.26), { d: 0.01, stuff: SKIN.BARE });
    if (k === 2) mark(K, G, plane([0, 3.18, 1.36]), 0.27, FIRE, { d: 0.02 });
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.box(Math.min(s * 2.5, s * 2.56), 2.24, -2 + k * 1.1, Math.max(s * 2.5, s * 2.56), 3.86, -1.1 + k * 1.1, iron(k, s + 3, 9, 0.36), { stuff: SKIN.IRON, skip: 'n' });
  loft(K, [[2.6, 1.42, 4], [2.72, 1.52, 4.08], [2.72, 1.52, 4.2], [2.6, 1.4, 4.36]].map(([w, z, y]) => [[-w, y, -2.4], [w, y, -2.4], [w, y, z], [-w, y, z]]), (k) => tone(RAG, 0.44 + k * 0.08), { stuff: SKIN.LEATHER });
  // The back: a frame of iron, red hide drawn over it in buttoned rows, the mark on it.
  K.box(-2.3, 4.2, -2.8, 2.3, 10.6, -1.86, IRON[1], { stuff: SKIN.IRON, skip: 'nc' });
  for (const s of [-1, 1]) K.box(Math.min(s * 1.94, s * 2.3), 4.3, -1.9, Math.max(s * 1.94, s * 2.3), 10.6, -1.72, iron(s, 5, 9, 0.48), { stuff: SKIN.IRON, skip: 'na' });
  K.box(-1.94, 10.2, -1.9, 1.94, 10.6, -1.72, iron(2, 5, 9, 0.48), { stuff: SKIN.IRON, skip: 'abd' });
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) stud(K, [s * 2.12, 4.8 + k * 0.92, -1.72], Z, UP, 0.09, IRON[4]);
  const [nu, nv] = [8, 12];
  const pad = (x, y) => -1.8 + 0.05 * Math.cos((x / 0.97) * TAU) * Math.cos((y / 0.98) * TAU);
  shell(K, nu, nv, (i, j) => {
    const [x, y] = [lerp(-1.94, 1.94, i / nu), lerp(4.34, 10.2, j / nv)];
    return [x, y, pad(x, y)];
  }, (i, j) => tone(RAG, 0.3 + hash3(i, j, 9, 865) * 0.12 + ((i + j) % 2) * 0.07), { side: -1, stuff: SKIN.LEATHER, smooth: 0.8 });
  mark(K, G, plane([0, 7.2, -1.7]), 1.18, HOT, { d: 0.05, n: 26 });
  for (const s of [-1, 1]) {
    const M = (P) => P.map(([x, y, z]) => [x * s, y, z]);
    // Arms: a beam of iron on a turned post, a horned skull for its end.
    loft(K, [[0.42, 0.34, -2.6], [0.5, 0.42, -2.4], [0.5, 0.42, 1], [0.4, 0.34, 1.36]].map(([w, h, z]) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [s * 2.9 + a, 4.6 + b, z])), (k, j) => iron(k, j, 10 + s, 0.42 + (j === 2 ? 0.12 : 0)), { stuff: SKIN.IRON });
    limb(K, along((t) => [s * 2.9, lerp(2.1, 4.3, t), 1.02], 8), (t) => [0.52, 0.52, 0.4, 0.3, 0.42, 0.3, 0.36, 0.44, 0.44][Math.round(t * 8)], (t, q, n, k, j) => iron(k, j, 11, 0.4 + (k === 3 || k === 4 ? 0.12 : 0)), { sides: 10, stuff: SKIN.IRON });
    aim(K, G, [s * 2.9, 4.52, 1.26], { size: 1.22 }, () => skull(K, G, { seed: 3 + s, horns: 1 }));
    // The tusks of the back, spread like a hand.
    for (const [P, r] of [[[[1.7, 9, -2.4], [2.6, 12, -2.6], [2.2, 14.6, -2]], 0.62], [[[2.2, 8, -2.5], [4.4, 10.4, -2.8], [4.7, 13, -2.1]], 0.58], [[[2.2, 6.4, -2.5], [5, 7.8, -2.8], [6.3, 10.4, -2]], 0.54], [[[2.3, 4.6, -2.6], [5.2, 5, -2.8], [7, 7, -2]], 0.48]]) {
      const { at, thick } = tusk(K, M(P), r, r * 100 + s, { rings: 20, sides: 9, twist: 0.5 * s });
      cuff(K, at, 0.14, thick(0.14), 0.14, IRON[3], { sides: 11, studs: 5 });
    }
    tusk(K, M([[5.4, 0.5, 2.6], [6.6, 2, 3], [6.2, 3.8, 3.3]]), 0.42, 7 + s, { rings: 15, sides: 8 });
    stonesRound(K, 0.52, 5, 0.2, [ROCK[1], ROCK[2]], 5 + s, { at: [s * 5.4, 0.72, 2.6], stuff: SKIN.CLAY });
    slung(K, [s * 2.2, 9.4, -1.6], [s * 4.6, 5.7, -1.9], 0.6, { sag: 0.9, seed: 12 + s });
  }
  const { at, thick } = tusk(K, [[0, 10, -2.4], [0, 13, -2.7], [0, 16, -2]], 0.66, 30, { rings: 24, sides: 10 });
  cuff(K, at, 0.36, thick(0.36), 0.16, IRON[3], { sides: 12, studs: 6 });
  aim(K, G, [0, 10, -1.72], { size: 2.3 }, () => skull(K, G, { seed: 9, horns: 1, back: 0.6 }));
  return pieces(K, G);
}
/** The slabs of one tread, `hw` half its width, in rows from its back to its front; none under the step above, whose half width is `over` and whose front is at `z2`. */
function slabs(K, s, hw, y, z0, z1, c, z2, over) {
  const rows = Math.round((z1 - z0) / 1.36);
  for (let r = 0; r < rows; r++) {
    const [a, b] = [lerp(z0, z1, r / rows) + 0.05, lerp(z0, z1, (r + 1) / rows) - 0.05];
    const n = Math.round(hw / 0.82);
    for (let k = -1; k < n; k++) {
      const o = r % 2 ? 0.5 : 0;
      const x0 = Math.max(-hw, lerp(-hw, hw, (k + o) / n));
      const x1 = Math.min(hw, lerp(-hw, hw, (k + 1 + o) / n));
      if (x1 - x0 < 0.2 || (b < z2 - 0.05 && Math.max(Math.abs(x0), Math.abs(x1)) < over - 0.05)) continue;
      const [p, q] = [x0 + 0.05, x1 - 0.05];
      // The struck corners take a bite out of the front row.
      const cut = (x, z) => Math.max(0, Math.abs(x) + z - (hw + z1 - c));
      const P = [[p, a], [q, a], [q, b - Math.min(b - a, cut(q, b))], ...(cut(q, b) > 0 && q > 0 ? [[q - Math.min(q - p, cut(q, b)), b]] : []), ...(cut(p, b) > 0 && p < 0 ? [[p + Math.min(q - p, cut(p, b)), b]] : []), [p, b - Math.min(b - a, cut(p, b))]];
      K.next().face(P.map(([x, z]) => [x, y + 0.012 + (hash3(k, r, s, 866) - 0.5) * 0.012, z]), UP, rock(k, r, s + 20, 0.42), { stuff: SKIN.CLAY, rims: P.map(() => 1) });
    }
  }
}
