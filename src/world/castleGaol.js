import { shell } from './formKit.js';
import {
  ASH, BONE, GILT, JET, OAK, RUST, SILVER, SKIN, TAU, UP, Z,
  crescent, fine, h1, inlay, links, mix, moss, pieces, sawn, shade, steps, stroke, trio, unit,
} from './castleKit.js';

/** The dungeon of Castle Sangrave: its cages, the grilles of its cells, the oubliette, and the tools of the man who kept it. */

const [WOOD, IRON, STONE] = [SKIN.WOOD, SKIN.IRON, SKIN.STONE];
const X = [1, 0, 0];
/** Iron that has stood in the damp: here and there gone to rust. */
const rusty = (c, k, seed) => (h1(k, seed, 41) > 0.66 ? mix(c, RUST[2], 0.3 + h1(k, seed, 42) * 0.4) : shade(c, 0.94 + h1(k, seed, 43) * 0.12));
/** A rivet's head on p, standing out along `n`. */
const rivet = (K, p, n, r = 0.03, c = JET[5]) => K.turn(p, n, [[r, 0], [r * 0.6, r * 0.7, c], [0, r * 0.8, c]], { sides: 4, stuff: IRON, smooth: false });
/** Straw trodden flat: `n` stalks where `at(k)` puts them. */
const straw = (K, n, seed, at, l = 0.2) => {
  for (let k = 0; k < n; k++) {
    const p = at(k);
    const a = h1(k, seed, 51) * TAU;
    K.bar(p, [p[0] + Math.cos(a) * l, p[1] + 0.012, p[2] + Math.sin(a) * l], 0.022, 0.012, GILT[2 + (k % 3)], { stuff: SKIN.STRAW, skip: 'nfa', up: UP });
  }
};

/** A cage hung from the vault till it nearly touches, big enough for two, its door open: boards, a blanket, what was left behind. A chain goes up from it. */
export function buildCage(seed = 1) {
  const [K, G] = trio(seed + 720);
  const [a, b] = [1.82, 1.36];
  const n = 22;
  const on = (t, q, y) => [Math.cos(t) * a * q, y, Math.sin(t) * b * q];
  // The floor: boards inside an iron tray.
  K.turn([0, 0, 0], 'y', [[a * 1.01, 0], [a * 1.04, 0.05, JET[3]], [a * 1.04, 0.21, JET[4]], [a * 0.92, 0.23, JET[4]], [a * 0.92, 0.2, JET[2]]], { sides: n, squash: b / a, stuff: IRON, smooth: false });
  K.disc([0, 0.2, 0], 'y', a * 0.93, (k) => OAK[2 + ((k * 3 + seed) % 3)], { sides: n, boards: 10, squash: b / a, stuff: WOOD });
  // The bars: every second one runs on over the top to the crown, the rest end above the hoop in a spike.
  const dome = (t, q) => on(t, 0.96 * Math.cos(q * 1.5), 2.3 + Math.sin(q * 1.5) * 1.12);
  for (let k = 0; k < n; k++) {
    const t = (k / n) * TAU;
    const c = rusty(JET[4], k, seed);
    const door = k > 3 && k < 7;
    if (k % 2 === 0) K.line([...(door ? [] : [on(t, 0.96, 0.2), on(t, 0.96, 1.2)]), on(t, 0.96, 2.3), ...steps(5, (q) => dome(t, (q * 5 + 1) / 6)).slice(0, 5), dome(t, 0.94)], 0.044, c, { sides: 5, stuff: IRON, ends: false });
    else if (!door) {
      K.rod(on(t, 0.96, 0.2), on(t, 0.96, 2.34), 0.044, c, { sides: 5, stuff: IRON, ends: '' });
      K.turn(on(t, 0.96, 2.38), 'y', [[0.044, 0], [0.075, 0.06, JET[4]], [0, 0.3, SILVER[2]]], { sides: 4, stuff: IRON });
    }
    if (!door) rivet(K, on(t, 0.995, 1.16), [Math.cos(t) * b, 0, Math.sin(t) * a], 0.045);
    rivet(K, on(t, 0.995, 2.32), [Math.cos(t) * b, 0, Math.sin(t) * a], 0.045);
  }
  // Its two hoops; the lower one leaves the doorway open.
  const hoop = (y, from, to, sides) => K.turn([0, y, 0], 'y', [[a * 0.94, 0], [a, 0, JET[2]], [a, 0.12, JET[4]], [a * 0.94, 0.12, JET[5]], [a * 0.94, 0, JET[3]]], { sides, from, to, squash: b / a, stuff: IRON, smooth: false });
  hoop(1.1, 7 / n, 1 + 3 / n, 18);
  hoop(2.26, 0, 1, n);
  // The door swings in on the bar beside it.
  const h = on((7 / n) * TAU, 0.96, 0);
  K.in([h[0], 0.26, h[2]], 0.95, () => {
    for (const y of [0.04, 0.86, 1.9]) K.bar([0, y, 0], [0.98, y, 0], 0.09, 0.05, JET[4], { up: Z, stuff: IRON });
    for (let k = 0; k < 6; k++) K.rod([0.05 + k * 0.176, 0, 0], [0.05 + k * 0.176, 1.96, 0], 0.036, rusty(JET[4], k + 30, seed), { sides: 5, stuff: IRON, ends: 'b' });
    K.box(0.7, 0.8, -0.06, 0.96, 1.1, 0.06, JET[3], { stuff: IRON });
    K.box(0.8, 0.9, 0.06, 0.86, 1, 0.075, SILVER[3], { stuff: IRON, skip: 'a' });
    K.turn([0.94, 0.74, 0.02], 'z', [[0.07, 0], [0.09, 0, SILVER[3]], [0.09, 0.03, SILVER[3]], [0.07, 0.03, SILVER[3]]], { sides: 8, stuff: IRON, smooth: false });
  });
  // The crown, and the chain it hangs by.
  K.turn([0, 3.3, 0], 'y', [[0.2, 0], [0.24, 0.06, SILVER[2]], [0.2, 0.2, SILVER[3]], [0.07, 0.3, SILVER[4]], [0, 0.31, SILVER[4]]], { sides: 9, stuff: IRON });
  links(K, [0, 3.58, 0], [0, 5.4, 0], 0.36, JET[4], { thick: 0.12 });
  // Straw, a blanket in a heap, a dish, somebody's boots.
  straw(K, 14, seed, (k) => [(h1(k, seed, 1) - 0.5) * 2.4, 0.206, (h1(k, seed, 2) - 0.5) * 1.5]);
  const wool = seed % 2 ? [0x5a4a5c, 0x6c5a70] : [0x4a5444, 0x5c6854];
  shell(K, 8, 6, (i, j) => {
    const [u, v] = [i / 4 - 1, j / 3 - 1];
    const e = i % 8 && j % 6 ? 1 : 0;
    return [-0.55 + u * 0.66 + (h1(j, seed, 3) - 0.5) * 0.12, 0.215 + e * (0.05 + Math.abs(Math.sin(u * 5 + v * 2.4 + seed)) * 0.13 * (1.2 - Math.abs(v))), -0.2 + v * 0.46 + (h1(i, seed, 4) - 0.5) * 0.1];
  }, (i) => (i % 3 === 1 ? BONE[1] : wool[i & 1]), { stuff: SKIN.CLOTH, smooth: 0.5 });
  K.turn([0.8, 0.2, -0.3], 'y', [[0.12, 0], [0.2, 0.11, SILVER[2]], [0.17, 0.1, SILVER[1]], [0.1, 0.03, JET[3]], [0, 0.03, JET[3]]], { sides: 9, stuff: IRON });
  for (const [x, yaw] of [[0.42, 0.1], [0.68, -0.35]]) K.in([x, 0.2, 0.28], yaw, () => {
    K.of(SKIN.LEATHER);
    shell(K, 6, 3, (i, j) => {
      const q = (i / 6) * TAU;
      const [w, l0, l1, y] = [[0.075, 0.09, 0.24, 0], [0.08, 0.09, 0.22, 0.07], [0.062, 0.08, 0.07, 0.13], [0.07, 0.085, 0.075, 0.36]][j];
      return [Math.cos(q) * w, y, Math.sin(q) * (Math.sin(q) > 0 ? l1 : l0)];
    }, (i, j) => OAK[j < 1 ? 1 : 3], { wrap: true, side: 1, stuff: SKIN.LEATHER });
    K.of();
    K.disc([0, 0.33, 0], 'y', 0.066, JET[0], { sides: 6, stuff: SKIN.DARK });
  });
  return pieces(K, G);
}

/** The mouth of the oubliette: four metres of kerb round a hole with a grille over it, a light a long way down; a winch stands over one side. */
export function buildOubliette() {
  const seed = 5;
  const [K, G] = trio(740);
  // Two courses and a coping, each laid across the joints of the one under it.
  const course = (P, spin, sides) => K.turn([0, 0, 0], 'y', P, { sides, spin, staves: true, stuff: STONE, smooth: false });
  course([[1.9, 0], [1.9, 0.02, ASH[1]], [1.94, 0.04, ASH[2]], [1.94, 0.22, ASH[2]], [1.91, 0.24, ASH[1]]], 0, 20);
  course([[1.91, 0.24], [1.94, 0.26, ASH[2]], [1.94, 0.44, ASH[3]]], 0.025, 20);
  course([[1.93, 0.44], [2, 0.46, ASH[2]], [2, 0.55, ASH[4]], [1.95, 0.6, ASH[5]], [1.52, 0.6, ASH[4]], [1.47, 0.56, ASH[4]], [1.46, 0.34, ASH[2]], [1.46, 0.05, ASH[0]]], 0.0125, 22);
  // The shaft as it is seen from over it: one ring of stone inside another, and at the foot of it a gleam on water.
  G.turn([0, 0.05, 0], 'y', [[1.46, 0], [1.24, 0, 0x0a0c10], [0.98, 0, 0x0a1214], [0.74, 0, 0x0e2a2a], [0.52, 0, 0x174c46], [0.3, 0, 0x2c8a78], [0, 0, 0x6ad8bc]], { sides: 14, stuff: SKIN.BARE });
  // The grille is stapled into the kerb; a hatch in the middle of it lifts.
  for (let k = -4; k <= 4; k++) {
    const w = Math.sqrt(Math.max(0, 2.2 - (k * 0.32) ** 2));
    const x = k * 0.32;
    for (const [p, q] of Math.abs(k) < 2 ? [[-w, -0.36], [0.36, w]] : [[-w, w]]) K.bar([x, 0.5, p], [x, 0.5, q], 0.085, 0.07, rusty(JET[4], k + 9, seed), { stuff: IRON, skip: 'nfa' });
    if (k % 2 === 0) for (const [p, q] of k ? [[-w, w]] : [[-w, -0.36], [0.36, w]]) K.bar([p, 0.48, x], [q, 0.48, x], 0.09, 0.05, rusty(JET[3], k + 20, seed), { stuff: IRON, skip: 'nfa' });
  }
  for (const s of [-1, 1]) {
    K.bar([s * 0.36, 0.51, -0.4], [s * 0.36, 0.51, 0.4], 0.1, 0.09, JET[4], { stuff: IRON, skip: 'a' });
    K.bar([-0.31, 0.51, s * 0.36], [0.31, 0.51, s * 0.36], 0.1, 0.09, JET[4], { stuff: IRON, skip: 'nfa' });
    K.bar([s * 0.12, 0.51, -0.32], [s * 0.12, 0.51, 0.32], 0.07, 0.05, SILVER[1], { stuff: IRON, skip: 'nfa' });
    K.rod([-0.36 + (s > 0 ? 0.52 : 0), 0.56, 0.42], [-0.16 + (s > 0 ? 0.52 : 0), 0.56, 0.42], 0.035, JET[5], { sides: 5, stuff: IRON });
  }
  K.box(-0.3, 0.485, -0.045, 0.3, 0.535, 0.045, SILVER[1], { stuff: IRON, skip: 'nbd' });
  // The ring the hook takes, and the lock.
  K.turn([0, 0.62, -0.36], 'x', [[0.08, -0.02], [0.12, -0.02, JET[5]], [0.12, 0.02, JET[5]], [0.08, 0.02, JET[5]], [0.08, -0.02, JET[3]]], { sides: 8, stuff: IRON, smooth: false });
  K.box(-0.44, 0.53, -0.1, -0.34, 0.64, 0.1, SILVER[2], { stuff: IRON, skip: 'n' });
  // The winch: two pairs of legs trod into the stone, a drum with a ratchet, a crank at either end.
  for (const s of [-1, 1]) {
    const x = s * 1.3;
    for (const z of [-1.3, -0.5]) {
      K.bar([x, 0.58, z], [x * 0.94, 3, -0.9 + (z + 0.9) * 0.1], 0.16, 0.13, OAK[2 + (z > -1 ? 1 : 0)], { up: X, stuff: WOOD, skip: 'n' });
      K.box(x - 0.13, 0.6, z - 0.12, x + 0.13, 0.7, z + 0.12, JET[4], { stuff: IRON, skip: 'n' });
    }
    K.bar([x * 0.98, 1.4, -1.2], [x * 0.98, 1.4, -0.6], 0.09, 0.12, OAK[3], { stuff: WOOD });
    K.box(x * 0.94 - 0.12, 2.78, -1.05, x * 0.94 + 0.12, 3.02, -0.75, JET[3], { stuff: IRON });
    K.turn([s * 0.6, 2.9, -0.9], X, (s > 0 ? [0, 0.06] : [-0.06, 0]).flatMap((x, k) => (k ? [[0.34, x, OAK[4]], [0, x, OAK[3]]] : [[0, x], [0.34, x, OAK[3]]])), { sides: 10, stuff: WOOD, smooth: false });
    K.bar([s * 1.36, 2.9, -0.9], [s * 1.36, 2.9 - s * 0.42, -0.9 + 0.12], 0.06, 0.08, JET[4], { up: X, stuff: IRON });
    K.rod([s * 1.36, 2.9 - s * 0.4, -0.79], [s * 1.62, 2.9 - s * 0.4, -0.79], 0.045, OAK[4], { sides: 6, stuff: WOOD });
  }
  K.rod([-1.38, 2.9, -0.9], [1.38, 2.9, -0.9], 0.075, OAK[3], { sides: 8, stuff: WOOD, ends: 'ab' });
  // The chain wound on it, turn beside turn.
  K.turn([-0.58, 2.9, -0.9], X, Array.from({ length: 17 }, (_, k) => [k % 2 ? 0.25 : 0.19, (k / 16) * 1.16, k % 2 ? JET[4] : JET[3]]), { sides: 10, stuff: IRON, smooth: false });
  links(K, [0, 2.86, -0.66], [0, 0.86, -0.4], 0.24, rusty(JET[4], 2, seed), { thick: 0.13 });
  K.line([[0, 0.9, -0.4], [0, 0.78, -0.42], [0, 0.68, -0.36], [0, 0.7, -0.28], [0, 0.78, -0.27]], (t) => 0.036 * (1.15 - t * 0.5), SILVER[3], { sides: 5, stuff: IRON });
  // Damp has got into the north side; a bowl that was sent down comes up as it went.
  for (const [q, r, s] of [[3.5, 0.24, 1], [4.1, 0.17, 2], [2.7, 0.14, 3], [0.4, 0.15, 4]]) moss(K, [Math.cos(q) * 1.76, 0.605, Math.sin(q) * 1.76], r, s, 0.05);
  K.turn([1.1, 0.6, 1.36], 'y', [[0.09, 0], [0.17, 0.1, OAK[4]], [0.14, 0.095, OAK[5]], [0.08, 0.03, OAK[1]], [0, 0.03, OAK[1]]], { sides: 9, stuff: WOOD });
  return pieces(K, G);
}

/** A grille of a cell, run half up into its slot, `w` across; it hangs from y 4.6 to 2.4. */
export function buildGrille(w = 7) {
  const [K, G] = trio(760);
  const h = w / 2;
  const n = Math.round(w * 2);
  for (let k = 0; k <= n; k++) {
    const x = -h + 0.06 + (k / n) * (w - 0.12);
    const c = rusty(JET[4], k, 7);
    K.rod([x, 2.42, 0], [x, 4.52, 0], 0.056, c, { sides: 5, stuff: IRON, ends: '' });
    K.turn([x, 2.44, 0], [0, -1, 0], [[0.056, 0], [0.085, 0.05, SILVER[2]], [0, 0.26, SILVER[3]]], { sides: 4, stuff: IRON, smooth: false });
    // A collar where it goes through each bar.
    for (const y of [2.8, 3.6]) K.turn([x, y - 0.03, 0], 'y', [[0.05, 0], [0.095, 0.02, c], [0.095, 0.18, JET[5]], [0.05, 0.2, JET[5]]], { sides: 4, spin: 0.125, stuff: IRON, smooth: false });
    if (k < n) for (const s of [-1, 1]) K.of(IRON).face([[x + 0.13, 2.94, s * 0.02], [x + (w - 0.12) / n - 0.13, 2.94, s * 0.02], [x + (w - 0.12) / n / 2, 3.2, 0]], [0, 0, s], SILVER[1]);
  }
  K.of();
  for (const y of [2.8, 3.6]) K.box(-h, y, -0.045, h, y + 0.14, 0.045, JET[3], { stuff: IRON });
  // The beam of the slot, strapped with iron.
  K.box(-h, 4.5, -0.2, h, 4.8, 0.2, OAK[2], { stuff: WOOD });
  for (const s of [-1, 0, 1]) K.box(s * (h - 0.36) - 0.09, 4.48, -0.215, s * (h - 0.36) + 0.09, 4.815, 0.215, JET[4], { stuff: IRON });
  return pieces(K, G);
}

/** The rack: a bed of oak with a roller and a wheel at each end. Along x. */
export function buildRack(seed = 1) {
  const [K, G] = trio(seed + 770);
  for (const s of [-1, 1]) {
    for (const z of [-0.5, 0.5]) K.box(s * 1.3 - 0.1, 0, z - 0.1, s * 1.3 + 0.1, 1.04, z + 0.1, OAK[2], { stuff: WOOD });
    K.box(s * 1.3 - 0.06, 0.18, -0.4, s * 1.3 + 0.06, 0.3, 0.4, OAK[1], { stuff: WOOD, skip: 'nf' });
    K.box(-1.4, 0.56, s * 0.52 - 0.06, 1.4, 0.74, s * 0.52 + 0.06, OAK[3], { stuff: WOOD });
  }
  K.bar([-1.24, 0.24, 0], [1.24, 0.24, 0], 0.1, 0.12, OAK[1], { stuff: WOOD, skip: 'nf' });
  K.boards([-1.12, 0.72, 0.44], [2.24, 0, 0], [0, 0, -0.88], 4, 0.06, (k) => OAK[3 + ((k + seed) % 2)], { gap: 0.02, warp: 0.008, ragged: 0.04, skip: 'bd' });
  for (const s of [-1, 1]) {
    const x = s * 1.3;
    // The roller with its rope wound on, then the wheel: spokes to pull on, a ratchet and its pawl.
    K.turn([x, 0.88, -0.62], 'z', [[0, 0], [0.12, 0, OAK[4]], [0.12, 0.2, OAK[4]], [0.155, 0.21, BONE[2]], [0.155, 0.4, BONE[3]], [0.12, 0.41, OAK[4]], [0.12, 0.83, OAK[4]], [0.155, 0.84, BONE[2]], [0.155, 1.03, BONE[3]], [0.12, 1.04, OAK[4]], [0.12, 1.24, OAK[4]]], { sides: 9, stuff: WOOD, smooth: false });
    K.turn([x, 0.88, 0.62], 'z', [[0.2, 0], [0.2, 0.05, JET[4]], [0.11, 0.05, JET[4]], [0.1, 0.13, JET[3]], [0, 0.14, JET[4]]], { sides: 10, stuff: IRON, smooth: false });
    for (let k = 0; k < 6; k++) {
      const q = k * 1.047 + 0.2;
      const at = (r) => [x + Math.cos(q) * r, 0.88 + Math.sin(q) * r, 0.71];
      K.rod(at(0.08), at(0.3), 0.032, JET[4], { sides: 4, stuff: IRON, ends: '' });
      K.turn(at(0.28), [Math.cos(q), Math.sin(q), 0], [[0.03, 0], [0.05, 0.07, OAK[4]], [0, 0.16, OAK[4]]], { sides: 5, stuff: WOOD });
    }
    K.bar([x - s * 0.34, 0.76, 0.655], [x - s * 0.17, 0.98, 0.655], 0.05, 0.05, SILVER[2], { up: Z, stuff: IRON, skip: 'nfc' });
    for (const z of [-0.315, 0.315]) {
      K.bar([s * 1.2, 0.96, z], [s * 0.94, 0.8, z], 0.036, 0.036, BONE[3], { stuff: SKIN.ROPE, skip: 'nf' });
      // A cuff, open.
      K.turn([s * 0.86, 0.83, z - 0.045], 'z', [[0.075, 0], [0.1, 0, JET[5]], [0.1, 0.09, JET[4]], [0.075, 0.09, JET[5]], [0.075, 0, JET[2]]], { sides: 8, from: 0.03, to: 0.92, stuff: IRON, smooth: false });
    }
  }
  return pieces(K, G);
}

/** The headsman's block, an axe stood in it, a basket before it with nothing in it but straw. Faces +z. */
export function buildBlock() {
  const [K, G] = trio(780);
  K.boards([-0.7, 0.12, 1.1], [1.4, 0, 0], [0, 0, -1.6], 6, 0.12, (k) => OAK[2 + ((k * 2) % 3)], { gap: 0.014, ragged: 0.03, both: false });
  // Cut from one butt, waisted, hollowed on top for a neck.
  const dip = steps(4, (t) => { const q = -Math.PI / 2 + (t - 0.5) * 2 * 1.02; return [Math.cos(q) * 0.27, 1.05 + Math.sin(q) * 0.27]; }).reverse();
  const side = [[0.42, 0.12], [0.42, 0.38], [0.37, 0.46], [0.37, 0.66], [0.42, 0.73], [0.42, 0.92]];
  const P = [...side, ...dip, ...side.slice().reverse().map(([x, y]) => [-x, y])];
  sawn(K, P, (x, y, d) => [x, y, d], -0.28, 0.3, OAK[3], { edge: OAK[4], skip: (k) => k === P.length - 1 });
  K.box(-0.385, 0.5, -0.295, 0.385, 0.61, 0.315, JET[4], { stuff: IRON });
  for (const x of [-0.28, 0, 0.28]) rivet(K, [x, 0.555, 0.315], Z, 0.035, SILVER[2]);
  // Old cuts across the lip of it.
  for (const [x, l] of [[-0.36, 0.2], [-0.31, 0.12], [0.33, 0.16]]) stroke(K, [[x, -0.1], [x + 0.03, -0.1 + l]], 0.012, (u, v) => [u, 0.923, v], UP, OAK[1], { stuff: WOOD });
  // The basket, woven, and its straw.
  K.turn([0, 0.12, 0.74], 'y', [[0.23, 0], [0.265, 0.09, (j) => OAK[j % 2 ? 5 : 3]], [0.295, 0.18, (j) => OAK[j % 2 ? 3 : 5]], [0.315, 0.27, (j) => OAK[j % 2 ? 5 : 3]]], { sides: 12, stuff: SKIN.STRAW, smooth: false });
  K.turn([0, 0.38, 0.74], 'y', [[0.31, 0], [0.345, 0.02, GILT[3]], [0.33, 0.06, GILT[4]], [0.28, 0.04, GILT[2]], [0.27, -0.06, OAK[1]]], { sides: 12, stuff: SKIN.ROPE });
  K.disc([0, 0.34, 0.74], 'y', 0.28, GILT[2], { sides: 8, stuff: SKIN.STRAW });
  straw(K, 14, 3, (k) => [(h1(k, 1, 5) - 0.5) * 0.4 - 0.05, 0.35 + h1(k, 1, 6) * 0.06, 0.68 + (h1(k, 1, 7) - 0.5) * 0.3], 0.17);
  // The axe: a long ash haft, a bearded head with a bright edge.
  K.line([[0.36, 0.86, 0], [0.43, 1.2, -0.02], [0.53, 1.7, -0.07], [0.62, 2.1, -0.1]], (t) => 0.036 + Math.max(0, t - 0.8) * 0.06, OAK[5], { sides: 6, stuff: WOOD });
  const head = [[0.5, 1.16], [0.5, 1.02], [0.36, 1.0], [0.24, 0.9], [0.14, 0.87], [0.12, 1.1], [0.15, 1.33], [0.24, 1.24], [0.36, 1.18]];
  sawn(K, head, (x, y, d) => [x, y, d], -0.035, 0.035, SILVER[2], { stuff: IRON, skip: (k) => k > 3 && k < 6 });
  K.of(IRON);
  for (const s of [-1, 1]) for (const [p, q] of [[4, 5], [5, 6]]) K.face([[...head[p], s * 0.035], [...head[q], s * 0.035], [head[q][0] - 0.07, head[q][1] * 1.01 - 0.011, 0], [head[p][0] - 0.07, head[p][1] * 1.01 - 0.011, 0]], [-0.4, 0, s], SILVER[5]);
  K.of();
  return pieces(K, G);
}

/** An iron maiden, one door of it ajar on the dark: 2.6 m. Back to -z. */
export function buildMaiden() {
  const [K, G] = trio(790);
  const wide = (y) => (y < 1.8 ? 0.42 + ((y - 0.2) / 1.6) * 0.16 : 0.58);
  const N = 12;
  const oval = { squash: 0.74, stuff: IRON };
  K.turn([0, 0, 0], 'y', [[0.62, 0], [0.62, 0.13, JET[2]], [0.56, 0.2, JET[4]], [0.4, 0.2, JET[3]]], { sides: N * 2, smooth: false, ...oval });
  // The body lacks one quarter: the door that stands open.
  const rows = [0.2, 0.6, 1, 1.4, 1.8];
  K.turn([0, 0, 0], 'y', rows.map((y) => [wide(y), y, JET[3]]), { sides: 9, from: 0.25, to: 1, ...oval });
  K.turn([0, 0, 0], 'y', rows.map((y) => [wide(y) - 0.05, y, y > 1 ? JET[0] : JET[1]]).reverse(), { sides: 9, from: 0.25, to: 1, ...oval });
  K.disc([0, 0.205, 0], 'y', 0.4, JET[0], { sides: 12, stuff: SKIN.DARK, squash: 0.74 });
  for (const [q, n] of [[0.25, [1, 0, 0]], [1, Z]]) K.of(IRON).face([[0, 0], [1, 0], [1, 1], [0, 1]].map(([e, t]) => { const y = 0.2 + t * 1.6; const r = wide(y) - e * 0.05; return [Math.cos(q * TAU) * r, y, Math.sin(q * TAU) * r * 0.74]; }), n, SILVER[1]);
  K.of();
  // Shoulders, neck, and the head: a woman's, quite calm.
  K.turn([0, 0, 0], 'y', [[0.45, 1.8], [0.6, 1.8, JET[2]], [0.6, 1.86, SILVER[1]], [0.54, 1.98, JET[3]], [0.36, 2.09, JET[3]], [0.19, 2.15, JET[3]], [0.16, 2.24, JET[4]]], { sides: 14, ...oval });
  K.orb([0, 2.42, 0], [0.26, 0.29, 0.24], JET[4], { rows: 6, sides: 12, stuff: IRON, from: 0.12 });
  const face = (x, y) => [x, y, 0.232 * Math.sqrt(Math.max(0, 1 - (x / 0.26) ** 2 - ((y - 2.42) / 0.29) ** 2)) + 0.012];
  for (const s of [-1, 1]) {
    inlay(K, [[0.045, 2.44], [0.11, 2.415], [0.165, 2.445], [0.11, 2.47]].map(([x, y]) => [s * x, y]), face, Z, JET[0], { stuff: SKIN.DARK });
    stroke(K, [[0.04, 2.49], [0.11, 2.515], [0.175, 2.48]].map(([x, y]) => [s * x, y]), 0.016, face, Z, SILVER[2], { stuff: IRON });
    K.of(IRON).face([[0, 2.47, 0.24], [0, 2.36, 0.292], [s * 0.035, 2.35, 0.236]], [s, 0, 1], SILVER[1]);
  }
  inlay(K, [[-0.05, 2.292], [0, 2.278], [0.05, 2.292], [0, 2.312]], face, Z, JET[0], { stuff: SKIN.DARK });
  // Her veil, drawn close and pinned with the sign of the house.
  shell(K, 9, 4, (i, j) => { const q = Math.PI * (-0.78 + (i / 9) * 1.56) - Math.PI / 2; const [r, y] = [[0.36, 2.02], [0.31, 2.2], [0.3, 2.42], [0.25, 2.6], [0.02, 2.72]][j]; return [Math.cos(q) * r * (j < 4 ? 1.02 : 1), y, Math.sin(q) * r * 0.9 - 0.015]; }, (i) => (i % 2 ? SILVER[0] : JET[4]), { stuff: IRON, side: 1, smooth: 0.4 });
  crescent(K, [0, 2.6, 0.215], X, unit([0, 1, -0.5]), 0.055, SILVER[4], { deep: 0, n: 5 });
  // Straps, riveted.
  const strap = (y, from, to, sides) => K.turn([0, 0, 0], 'y', [[wide(y) , y - 0.05], [wide(y) + 0.022, y - 0.05, SILVER[1]], [wide(y) + 0.026, y + 0.05, SILVER[1]], [wide(y), y + 0.05, SILVER[2]]], { sides, from, to, smooth: false, ...oval });
  for (const y of [0.34, 0.96, 1.58]) { strap(y, 0.25, 1, 9); for (const q of [0.3, 0.42, 0.58]) rivet(K, [Math.cos(q * TAU) * (wide(y) + 0.02), y, Math.sin(q * TAU) * (wide(y) + 0.02) * 0.74], [Math.cos(q * TAU), 0, Math.sin(q * TAU)], 0.03, SILVER[4]); }
  // The open leaf hangs from the side of it, its spikes turned in; there are more in the back.
  const [c, e] = [Math.cos(1.25), Math.sin(1.25)];
  const leaf = (q, y, r) => { const [x, z] = [Math.cos(q) * r - wide(y), Math.sin(q) * r * 0.74]; return [wide(y) + 0.02 + x * c + z * e, y, z * c - x * e]; };
  const Q = Math.PI / 2;
  shell(K, 3, 4, (i, j) => leaf((i / 3) * Q, rows[j], wide(rows[j])), (i, j) => (j === 1 ? SILVER[1] : JET[3]), { stuff: IRON, side: 1, smooth: 0.6 });
  shell(K, 3, 4, (i, j) => leaf((i / 3) * Q, rows[j], wide(rows[j]) - 0.05), () => JET[2], { stuff: IRON, side: -1, smooth: 0.6 });
  K.next();
  K.of(IRON);
  for (let j = 0; j < 4; j++) K.face([leaf(Q, rows[j], wide(rows[j])), leaf(Q, rows[j + 1], wide(rows[j + 1])), leaf(Q, rows[j + 1], wide(rows[j + 1]) - 0.05), leaf(Q, rows[j], wide(rows[j]) - 0.05)], [0.2, 0, 1], SILVER[2]);
  for (let i = 0; i < 3; i++) K.face([leaf((i / 3) * Q, 1.8, 0.58), leaf(((i + 1) / 3) * Q, 1.8, 0.58), leaf(((i + 1) / 3) * Q, 1.8, 0.53), leaf((i / 3) * Q, 1.8, 0.53)], UP, SILVER[2]);
  K.of();
  const spike = (p, q) => K.turn(p, [q[0] - p[0], 0, q[2] - p[2]], [[0.032, -0.01], [0, 0.17, SILVER[4]]], { sides: 4, stuff: IRON });
  for (const y of [0.5, 0.9, 1.3, 1.65]) for (const q of [0.3, 0.7]) spike(leaf(q * Q, y, wide(y) - 0.05), leaf(q * Q, y, wide(y) - 0.3));
  for (const y of [0.7, 1.1, 1.5]) for (const q of [-1.9, -1.25]) { const r = wide(y) - 0.05; spike([Math.cos(q) * r, y, Math.sin(q) * r * 0.74], [0, y, 0]); }
  return pieces(K, G);
}

/** Shackles on a wall, and what a long time in them is counted with. Back to -z. */
export function buildShackles(seed = 1) {
  const [K, G] = trio(seed + 800);
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    K.box(x - 0.12, 2.24, 0, x + 0.12, 2.46, 0.04, rusty(JET[3], s + 3, seed), { stuff: IRON, skip: 'a' });
    for (const a of [-1, 1]) rivet(K, [x + a * 0.08, 2.35 + a * 0.07, 0.04], Z, 0.026, SILVER[2]);
    K.bar([x, 2.36, 0.02], [x, 2.3, 0.12], 0.05, 0.05, JET[5], { stuff: IRON, skip: 'n' });
    const l = 0.7 + h1(s + 2, seed) * 0.5;
    fine(K, [x, 2.32, 0.1], [x, 2.22 - l, 0.09], 0.15, rusty(JET[5], s + 7, seed), { stuff: IRON });
    // One is shut; the other was got open.
    const open = (s > 0) === (seed % 2 > 0);
    K.turn([x, 2.09 - l, 0.03], 'z', [[0.115, 0], [0.16, 0, SILVER[1]], [0.16, 0.12, SILVER[2]], [0.115, 0.12, SILVER[3]], [0.115, 0, JET[1]]].slice(1), { sides: 9, from: open ? 0.3 : 0, to: open ? 1.08 : 1, stuff: IRON, smooth: false });
  }
  // Fives, scratched one after another.
  const P = (a, b) => [a, b, 0.012];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) {
    const y = 0.6 + k * 0.32;
    const j = (q) => (h1(k * 5 + i, seed, 60 + q) - 0.5) * 0.04;
    if (i === 4 && k === 3 && seed % 2) continue;
    stroke(K, i < 4 ? [[-0.28 + i * 0.09 + j(1), y + 0.2 + j(2)], [-0.28 + i * 0.09 + j(3), y + j(4)]] : [[-0.36, y + 0.02 + j(1)], [0.06, y + 0.17 + j(2)]], 0.026, P, Z, BONE[3], { stuff: STONE });
  }
  return pieces(K, G);
}
