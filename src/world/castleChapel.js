import { curve } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { wheel } from './furnish.js';
import {
  ASH, BONE, EMBER, GILT, JET, LINEN, MARBLE, OAK, ROSE, SILVER, SKIN, TAU, UP, VELVET, WAX, Z,
  blade, crescent, cross, deathHead, fine, framed, go, h1, hash3, inlay, mix, pick, pieces, sawn, shade, shank, steps, string, stroke, sub, taper, thorns, tome, trio, unit,
} from './castleKit.js';

/** The chapel of Castle Sangrave, the bones under it and the bells over it. */

const [WOOD, BRASS, IRON, CLOTH, STONE, MARB] = [SKIN.WOOD, SKIN.BRASS, SKIN.IRON, SKIN.CLOTH, SKIN.STONE, SKIN.MARBLE];
const X = [1, 0, 0];

/* ------------------------------------------------------------ the chapel ------------------------------------------------------------ */

/** Three metres of a pew `w` deep on the floor, its back to +x: who sits in it looks to -x. Runs along z. */
export function buildPew(seed = 1, w = 2) {
  const [K, G] = trio(seed + 5);
  const b = w / 2;
  const deep = w > 1.5;
  // The ends, sawn to a line that rises from the book rest to the back, a carved head on each.
  const E = deep
    ? [[-b, 0], [b, 0], [b, 1.34], [b - 0.06, 1.46], [b - 0.2, 1.48], [b - 0.3, 1.36], [b - 0.36, 1.04], [b - 0.6, 0.84], [-0.1, 0.8], [-0.5, 0.92], [-b + 0.06, 1.06], [-b, 0.98]]
    : [[-b, 0], [b, 0], [b, 1.34], [b - 0.06, 1.46], [b - 0.2, 1.48], [b - 0.3, 1.36], [b - 0.36, 1.02], [b - 0.58, 0.84], [-b + 0.06, 0.86], [-b, 0.78]];
  for (const s of [-1, 1]) {
    const at = (x, y, d) => [x, y, s * (1.36 + d)];
    sawn(K, E, at, -0.02, 0.12, OAK[3], { edge: OAK[4], skip: (k) => k === 0 });
    // A wheel of tracery sunk in each.
    const [cx, r] = [b * 0.12, 0.23];
    inlay(K, steps(9, (t) => [cx + Math.cos(t * TAU * 0.9) * r, 0.46 + Math.sin(t * TAU * 0.9) * r]), (x, y) => at(x, y, 0.123), [0, 0, s], OAK[1], { stuff: WOOD });
    crescent(K, at(cx, 0.46, 0.122), [s, 0, 0], UP, 0.15, OAK[5], { deep: 0.02, n: 6, stuff: WOOD });
    K.turn([b - 0.16, 1.47, s * 1.42], 'y', [[0.09, 0], [0.05, 0.03, SILVER[3]], [0.085, 0.07, SILVER[4]], [0.07, 0.09, SILVER[4]], [0, 0.085, SILVER[2]]], { sides: 6, stuff: BRASS });
  }
  const seat = deep ? 0.25 : 0;
  for (const [x0, x1] of [[-0.35, 0.02], [0.03, 0.4]]) K.box(seat + x0, 0.48, -1.36, seat + x1, 0.55, 1.36, OAK[pick([2, 3], Math.round(x0 * 9), seed)], { stuff: WOOD, grain: 'z', skip: 'nac' });
  // The cushion, tied down at each place.
  shell(K, 3, 8, (i, j) => [seat - 0.31 + i * 0.18, 0.55 + (i % 3 ? (j % 2 ? 0.1 : 0.055) : 0.01), -1.3 + j * 0.325], (i, j) => VELVET[i === 1 ? 4 : 3], { stuff: CLOTH, smooth: 0.8 });
  // Panels of the back between their rails.
  const x = b - 0.16;
  K.boards([x - 0.035, 0.26, 1.36], [0, 0, -2.72], [0, 1.06, 0], 1, 0.05, () => OAK[2], { gap: 0, both: true, skip: '' });
  for (let k = 0; k < 5; k++) { const z = -1.28 + k * 0.64; for (const s of [-1, 1]) K.bar([x + s * 0.045, 0.26, z], [x + s * 0.045, 1.32, z], 0.1, 0.04, OAK[3], { up: X, skip: s > 0 ? 'nfa' : 'nfc' }); }
  K.box(x - 0.08, 1.3, -1.36, x + 0.08, 1.42, 1.36, OAK[4], { stuff: WOOD, grain: 'z', skip: 'ac' });
  K.box(x - 0.06, 0.12, -1.36, x + 0.06, 0.26, 1.36, OAK[3], { stuff: WOOD, grain: 'z', skip: 'nac' });
  if (deep) {
    // The rail in front with the books on it, the board to kneel on.
    K.box(-b + 0.02, 0.1, -1.36, -b + 0.1, 0.94, 1.36, OAK[2], { stuff: WOOD, grain: 'z', skip: 'nfac' });
    K.box(-b, 0.94, -1.36, -b + 0.4, 1.0, 1.36, OAK[4], { stuff: WOOD, grain: 'z', skip: 'ac' });
    K.box(-b + 0.3, 0.1, -1.36, -b + 0.62, 0.17, 1.36, OAK[1], { stuff: WOOD, grain: 'z', skip: 'nac' });
    shell(K, 2, 6, (i, j) => [-b + 0.31 + i * 0.15, 0.17 + (i === 1 ? 0.08 : 0), -1.34 + j * 0.447], (i) => VELVET[i ? 2 : 3], { stuff: CLOTH, smooth: 0.8 });
    for (let k = 0; k < 4; k++) if (h1(k, seed) > 0.3) tome(K, [-b + 0.21, 1.0, -1.1 + k * 0.7], (h1(k, seed, 3) - 0.5) * 0.7, 0.2, 0.26, 0.07, k % 2 ? JET[3] : VELVET[2]);
  }
  taper(K, G, [b - 0.16, 1.55, 1.42], 0.15, 0.036, { sides: 5 });
  return pieces(K, G);
}

/** A candlestick for an altar: h to its pan. */
function stick(K, [x, y, z], h, ramp = SILVER) {
  K.turn([x, y, z], 'y', [[0.1, 0], [0.085, 0.03, ramp[3]], [0.03, 0.06, ramp[4]], [0.045, h * 0.5, ramp[3]], [0.025, h * 0.62, ramp[4]], [0.085, h - 0.02, ramp[4]], [0, h, ramp[2]]], { sides: 7, stuff: BRASS });
}
/** The altar: black marble under white linen, the house's crescent over it in silver thorns, candles by the score. Five metres across, back to -z. */
export function buildAltar(seed = 1) {
  const [K, G] = trio(seed + 9);
  // Two steps of black marble edged in white.
  for (const [y, w, d] of [[0, 3.1, 2.2], [0.2, 2.75, 1.8]]) {
    string(K, w * 2, d + 0.7, y, 0.2, 0, MARBLE[3], { z: (d - 0.7) / 2, slope: 0.12, under: false, stuff: MARB });
    const n = Math.round((w * 2 - 0.3) / 0.8);
    for (let k = 0; k < n; k++) {
      const [a, b] = [-w + 0.15 + ((w * 2 - 0.3) * k) / n, -w + 0.15 + ((w * 2 - 0.3) * (k + 1)) / n];
      K.next();
      K.of(MARB).face([[a, y + 0.203, 0.6], [b, y + 0.203, 0.6], [b, y + 0.203, d - 0.14], [a, y + 0.203, d - 0.14]], UP, JET[2 + (k % 2)], { rims: [0, -1, 1, -1] });
    }
    K.of();
  }
  // The table: a chest with five niches in its front, a slab on it.
  K.box(-2.1, 0.4, 0.1, 2.1, 1.3, 1.16, JET[2], { stuff: MARB, skip: 'nfa' });
  string(K, 4.2, 1.06, 0.4, 0.12, 0.06, JET[4], { z: 0.63, slope: 0.6, under: false, stuff: MARB });
  string(K, 4.3, 1.2, 1.3, 0.2, 0.05, JET[4], { z: 0.65, slope: 0.25, stuff: MARB });
  for (const x of [-1.8, 1.8]) {
    inlay(K, [[-0.2, 0.58], [0.2, 0.58], [0.2, 0.9], [0.14, 1.05], [0, 1.18], [-0.14, 1.05], [-0.2, 0.9]], (a, b) => [x + a, b, 1.165], Z, VELVET[1], { stuff: MARB });
    stroke(K, [[-0.2, 0.58], [-0.2, 0.9], [-0.14, 1.05], [0, 1.18], [0.14, 1.05], [0.2, 0.9], [0.2, 0.58]], 0.04, (a, b) => [x + a, b, 1.172], Z, SILVER[4], { stuff: BRASS });
    crescent(K, [x, 0.84, 1.166], X, UP, 0.11, SILVER[4], { deep: 0.02, n: 6 });
  }
  // Its linen: over the top, and down before in folds to a hem of silver lace, a crimson fall in the middle.
  K.next();
  K.of(CLOTH);
  for (const [a, b, c] of [[-1.5, -0.32, LINEN[5]], [-0.32, 0.32, VELVET[3]], [0.32, 1.5, LINEN[5]]]) K.face([[a, 1.505, 0.06], [b, 1.505, 0.06], [b, 1.505, 1.3], [a, 1.505, 1.3]], UP, c);
  K.of();
  const hem = (x) => 0.78 + Math.abs(((x + 9) % 0.5) - 0.25) * 0.4;
  shell(K, 24, 3, (i, j) => { const x = -1.5 + i / 8; const y = [hem(x), hem(x) + 0.12, 1.2, 1.505][j]; return [x, y, 1.31 + (j < 3 ? 0.03 + Math.cos(x * Math.PI * 4) * 0.025 * (j < 2 ? 1 : 0.5) : 0)]; }, (i, j) => (j === 0 ? SILVER[4] : i > 9 && i < 14 ? VELVET[3] : LINEN[i % 2 ? 4 : 5]), { stuff: CLOTH, side: -1, smooth: 0.7 });
  crescent(K, [0, 1.12, 1.36], X, UP, 0.15, SILVER[5], { deep: 0.01, n: 7 });
  // Behind it five gabled panels in gilt, one of the house painted in each.
  K.box(-2.5, 0.4, -0.66, 2.5, 1.9, -0.2, JET[1], { stuff: WOOD, skip: 'nfa' });
  for (let k = 0; k < 5; k++) {
    const x = -2 + k;
    const high = 2.18 + (2 - Math.abs(k - 2)) * 0.12;
    const P = (e) => [[x - 0.5 + e, 0.5 + e], [x + 0.5 - e, 0.5 + e], [x + 0.5 - e, high - 0.36 - e * 0.4], [x, high + 0.12 - e * 1.3], [x - 0.5 + e, high - 0.36 - e * 0.4]];
    framed(K, P, [[0, -0.5], [0, -0.16, GILT[2]], [0.04, -0.12, GILT[4]], [0.09, -0.19, GILT[3]]]);
    inlay(K, P(0.085), (a, b) => [a, b, -0.192], Z, k === 2 ? GILT[3] : GILT[2], { stuff: BRASS });
    const at = (d) => (a, b) => [x + a, b, -0.19 + d];
    const robe = [VELVET[3], 0x2c4a7c, JET[3], 0x5a3a78, VELVET[3]][k];
    inlay(K, steps(9, (t) => [Math.cos(t * TAU * 0.9) * 0.17, 1.74 + Math.sin(t * TAU * 0.9) * 0.17]), at(0.004), Z, GILT[5], { stuff: BRASS });
    inlay(K, [[-0.26, 0.62], [0.26, 0.62], [0.2, 1.2], [0.24, 1.44], [0.08, 1.58], [-0.08, 1.58], [-0.24, 1.44], [-0.2, 1.2]], at(0.008), Z, robe);
    inlay(K, [[-0.02, 0.62], [0.26, 0.62], [0.2, 1.2], [0.24, 1.44], [0.08, 1.58], [0.02, 1.2]], at(0.012), Z, shade(robe, 0.7));
    inlay(K, [[-0.05, 1.56], [0.05, 1.56], [0.085, 1.72], [0.05, 1.85], [-0.05, 1.85], [-0.085, 1.72]], at(0.016), Z, LINEN[3], { stuff: SKIN.BARE });
    inlay(K, [[-0.12, 1.3], [0, 1.42], [0.12, 1.3], [0, 1.24]], at(0.018), Z, LINEN[2], { stuff: SKIN.BARE });
    for (const s of [-1, 1]) stroke(K, [[s * 0.04, 1.745], [s * 0.012, 1.745]], 0.018, at(0.02), Z, JET[0], { stuff: SKIN.BARE });
    // Leaves up the gable, a spike between it and the next.
    K.of(BRASS);
    for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { K.next(); blade(K, [x + s * (0.34 - q * 0.17), high - 0.2 + q * 0.17, -0.14], unit([s * 0.5, 1, 0.3]), Z, 0.18, 0.12, GILT[4], 0.3); }
    K.of();
    if (k < 4) K.turn([x + 0.5, high - 0.5, -0.16], 'y', [[0.06, 0], [0.05, 0.3, GILT[3]], [0.075, 0.34, GILT[4]], [0, 0.72, GILT[4]]], { sides: 5, stuff: BRASS });
  }
  // The crescent in its ring of thorns.
  crescent(K, [0, 3.05, -0.46], X, UP, 0.6, SILVER[5], { deep: 0.14, n: 12, open: 0.62 });
  thorns(K, [0, 3.05, -0.42], X, UP, 0.8, SILVER[3], { n: 12, w: 0.055, long: 0.22 });
  K.bar([0, 2.4, -0.4], [0, 2.52, -0.4], 0.12, 0.1, SILVER[3], { stuff: BRASS, skip: 'nf', up: Z });
  for (const [x, h] of [[-1.9, 0.5], [-1.55, 0.34], [-1.2, 0.62], [1.2, 0.62], [1.55, 0.34], [1.9, 0.5]]) { stick(K, [x, 1.5, 0.36], 0.2 + h * 0.3); taper(K, G, [x, 1.69 + h * 0.3, 0.36], h * 0.75, 0.045, { sides: 5, run: false }); }
  // The floor candles have run together at either hand.
  for (const s of [-1, 1]) {
    K.of(SKIN.BONE).mound(s * 2.36, 1.34, 0.42, 0.07, [WAX[0], WAX[1]], { seed: seed + s, rings: 2, sides: 10, y: 0.2, rough: 0.5, hem: 0 });
    K.of();
    for (let k = 0; k < 9; k++) taper(K, G, [s * 2.12 + s * (k % 3) * 0.24 + (h1(k, seed, 3) - 0.5) * 0.08, 0.22, 1.1 + Math.floor(k / 3) * 0.24 + (h1(k, seed, 4) - 0.5) * 0.08], 0.2 + h1(k, seed, s > 0 ? 1 : 0) * 0.4, 0.05, { sides: 5, run: false });
  }
  // The book, and the cup.
  K.in([-0.72, 1.52, 0.62], { yaw: 0.2, pitch: -0.5 }, () => {
    for (const s of [-1, 1]) {
      shell(K, 3, 1, (i, j) => [s * i * 0.095, 0.05 + [0, 0.045, 0.03, 0][i], 0.18 - j * 0.36], (i) => LINEN[i === 0 ? 3 : 5], { stuff: SKIN.BARE, side: s < 0 ? -1 : 1, smooth: 0.6 });
      for (let k = 0; k < 4; k++) K.face([[s * 0.06, 0.099, -0.12 + k * 0.07], [s * 0.24, 0.084, -0.12 + k * 0.07], [s * 0.24, 0.084, -0.1 + k * 0.07], [s * 0.06, 0.099, -0.1 + k * 0.07]], UP, JET[3], { stuff: SKIN.BARE });
    }
    K.box(-0.31, 0, -0.2, 0.31, 0.05, 0.2, VELVET[2], { stuff: SKIN.LEATHER, skip: 'n' });
  });
  K.turn([0.62, 1.5, 0.66], 'y', [[0.13, 0], [0.1, 0.03, GILT[3]], [0.03, 0.08, GILT[4]], [0.055, 0.16, GILT[3]], [0.03, 0.22, GILT[4]], [0.11, 0.3, GILT[4]], [0.14, 0.46, GILT[4]], [0.12, 0.42, GILT[2]], [0, 0.41, 0x7a0c1c]], { sides: 9, stuff: BRASS });
  return pieces(K, G);
}

/** A censer of silver on three chains, `l` metres under where it hangs (y 0): coals in it. */
export function buildCenser(l = 3.4) {
  const [K, G] = trio(31);
  K.turn([0, -0.1, 0], 'y', [[0.05, 0], [0.06, 0.03, SILVER[4]], [0.025, 0.1, SILVER[4]]], { sides: 5, stuff: BRASS });
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094;
    const e = [Math.cos(a) * 0.3, -l + 0.05, Math.sin(a) * 0.3];
    fine(K, [Math.cos(a) * 0.04, -0.09, Math.sin(a) * 0.04], e, 0.19, SILVER[3]);
    K.orb(e, 0.035, SILVER[4], { rows: 3, sides: 5, stuff: BRASS });
  }
  // A bowl with a foot, a lid with lights cut in it like a little spire.
  K.turn([0, -l - 0.33, 0], 'y', [[0.05, 0], [0.13, 0.02, SILVER[3]], [0.05, 0.08, SILVER[2]], [0.2, 0.15, SILVER[2]], [0.31, 0.29, SILVER[3]], [0.33, 0.35, SILVER[5]], [0.3, 0.38, SILVER[4]], [0.27, 0.52, SILVER[3]], [0.13, 0.66, SILVER[3]], [0.14, 0.69, SILVER[5]], [0.08, 0.72, SILVER[4]], [0, 0.94, SILVER[4]]], { sides: 9, stuff: BRASS });
  for (let k = 0; k < 9; k++) {
    const a = ((k + 0.5) / 9) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (t, r, y) => [c * r - s * t, y - l, s * r + c * t];
    G.next();
    G.face([at(-0.035, 0.277, 0.08), at(0.035, 0.277, 0.08), at(0.03, 0.263, 0.17), at(0, 0.247, 0.215), at(-0.03, 0.263, 0.17)], [c, 0.3, s], k % 2 ? EMBER : 0xff9a3c, { stuff: SKIN.BARE });
  }
  return pieces(K, G);
}

/** A rack of votive lights, some burnt down: along x, back to -z. */
export function buildVotives(seed = 1) {
  const [K, G] = trio(seed + 20);
  // Iron ends that go up in steps, a scroll and the house's crescent over the last.
  for (const x of [-1.1, 1.1]) {
    K.bar([x, 0, 0.42], [x, 0.5, 0.42], 0.06, 0.06, JET[3], { stuff: IRON, skip: 'nf' });
    K.bar([x, 0, -0.45], [x, 1.55, -0.45], 0.06, 0.06, JET[3], { up: Z, stuff: IRON, skip: 'na' });
    K.bar([x, 0.16, 0.42], [x, 0.16, -0.45], 0.045, 0.045, JET[2], { up: UP, stuff: IRON, skip: 'nfa' });
    K.bar([x, 0.44, 0.42], [x, 1.24, -0.45], 0.06, 0.05, JET[4], { up: UP, stuff: IRON, skip: 'nfa' });
    K.turn([x, 1.55, -0.45], 'y', [[0.05, 0], [0.03, 0.06, JET[4]], [0, 0.26, JET[5]]], { sides: 4, stuff: IRON });
  }
  K.line(curve([[-1.1, 1.5, -0.45], [-0.6, 1.62, -0.45], [-0.3, 1.45, -0.45], [0, 1.4, -0.45], [0.3, 1.45, -0.45], [0.6, 1.62, -0.45], [1.1, 1.5, -0.45]], 2), 0.024, JET[4], { sides: 4, stuff: IRON, ends: false });
  crescent(K, [0, 1.66, -0.47], X, UP, 0.19, SILVER[4], { deep: 0.04, n: 7 });
  for (let r = 0; r < 4; r++) {
    const [y, z] = [0.55 + r * 0.26, 0.42 - r * 0.28];
    K.box(-1.1, y - 0.05, z - 0.12, 1.1, y, z + 0.12, r % 2 ? JET[4] : JET[3], { stuff: IRON, grain: 'x', skip: 'na' });
    let last = -9;
    for (let k = 0; k < 9; k++) if (h1(k + r * 9, seed) > 0.14) {
      const x = -0.96 + k * 0.24;
      const h = 0.08 + h1(k, seed, r) * 0.2;
      // Some stand in a cup of red glass; wax has gone over the edge under others.
      if ((k + r) % 4 === 1) K.turn([x, y, z], 'y', [[0.045, 0], [0.066, 0.1, ROSE[2]]], { sides: 5, stuff: SKIN.ICE });
      taper(K, G, [x, y, z], h, 0.045, { sides: 5, run: false, fire: 0.16 });
      if (k - last > 2 && h1(k, seed, r + 9) > 0.45) { last = k; K.bar([x, y + 0.004, z + 0.125], [x, y - 0.07 - h1(k, seed, 7) * 0.09, z + 0.13], 0.085, 0.02, WAX[1], { to: [0.3, 1], up: Z, stuff: SKIN.BONE, skip: 'nfa' }); }
    }
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ bones ------------------------------------------------------------ */

const bone = (k, s, i = 0) => mix(BONE[2 + Math.floor(h1(k, s, i) * 3)], BONE[3], 0.4);

/** Skulls and long bones laid up in a niche as neatly as wine, 2.4 m of it. Back to -z. */
export function buildSkulls(seed = 1, w = 2.4, tall = 2.8) {
  const [K, G] = trio(seed + 3);
  const h = w / 2;
  K.vary = 0.04;
  K.face([[-h + 0.18, 0, -0.06], [h - 0.18, 0, -0.06], [h - 0.18, tall - 0.2, -0.06], [-h + 0.18, tall - 0.2, -0.06]], Z, 0x17130f, { stuff: SKIN.DARK });
  // Piers of stone at either hand and a slab over.
  const n = Math.round((tall - 0.24) / 0.42);
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const [a, b] = [((tall - 0.24) * k) / n, ((tall - 0.24) * (k + 1)) / n];
    K.box(s * (h - 0.1) - 0.1, a + 0.006, -0.3, s * (h - 0.1) + 0.1, b, 0.44 - (k % 2) * 0.02, pick([ASH[2], ASH[3], ASH[3], mix(ASH[3], ASH[4], 0.4)], k, seed, s + 3), { stuff: STONE, grain: 'x', skip: 'nfa' });
  }
  string(K, w - 0.06, 0.74, tall - 0.24, 0.1, 0.0, ASH[3], { z: 0.1, slope: 0 });
  string(K, w - 0.06, 0.74, tall - 0.14, 0.14, 0.03, ASH[4], { z: 0.1, slope: 0.4 });
  const rows = Math.floor((tall - 0.3) / 0.39);
  for (let r = 0; r < rows; r++) {
    const y = 0.02 + r * 0.39;
    if (r % 3 === 2) {
      // Thigh bones laid end on, two knuckles to each.
      for (let k = 0; k < 9; k++) for (let j = 0; j < 2; j++) {
        const c = bone(k, seed, r * 3 + j);
        const [x, yy, z] = [-h + 0.3 + (k + (j ? 0.12 : 0)) * ((w - 0.62) / 8), y + 0.09 + j * 0.185, 0.2 + h1(k, seed, r + j) * 0.08];
        const t = h1(k, seed, 30 + j) * 3;
        for (const q of [-1, 1]) K.orb([x + Math.cos(t) * q * 0.04, yy + Math.sin(t) * q * 0.035, z], [0.074, 0.076, 0.12], shade(c, q > 0 ? 1 : 0.9), { rows: 3, sides: 6, stuff: SKIN.BONE });
      }
      continue;
    }
    for (let k = 0; k < 6; k++) {
      const x = -h + 0.38 + (k + (r % 2) * 0.12) * ((w - 0.76) / 5) * 0.98;
      deathHead(K, [x, y + 0.19 + (h1(k, seed, r + 11) - 0.5) * 0.02, 0.12], 0.178, (h1(k, seed, r + 5) - 0.5) * 0.6, bone(k, seed, r), { pitch: (h1(k, seed, r + 6) - 0.5) * 0.24, roll: (h1(k, seed, r + 7) - 0.5) * 0.3, half: true });
    }
  }
  for (const [x, z, l] of [[-h + 0.14, 0.2, 0.12], [h - 0.16, 0.24, 0.07]]) { taper(K, G, [x, tall, z], l, 0.058, { sides: 6 }); K.bar([x, tall + 0.004, 0.46], [x, tall - 0.24, 0.51], 0.09, 0.03, WAX[1], { to: [0.4, 1], up: Z, stuff: SKIN.BONE, skip: 'na' }); }
  return pieces(K, G);
}

/** A drift of bones against a wall, a few skulls on it. Back to -z. */
export function buildBoneHeap(seed = 1, w = 1.4) {
  const [K] = trio(seed + 14);
  const at = (x, z) => 0.62 * Math.max(0, 1 - Math.hypot(x / w, (z + 0.4) / 1.2)) ** 0.7;
  shell(K, 10, 5, (i, j) => {
    const rag = i % 10 && j % 5 ? 1 : 0.86 + hash3(i, j, seed, 1952) * 0.26;
    const x = (i / 5 - 1) * w * 0.9 * rag;
    const z = -0.1 + (-0.5 + j * 0.25) * (1 - (i / 5 - 1) ** 2 * 0.6) * rag;
    return [x, i % 10 && j % 5 ? Math.max(0.02, at(x, z) - 0.07 + hash3(i, j, seed, 1951) * 0.09) : 0, z];
  }, null, { stuff: SKIN.EARTH, smooth: 0.6, paint: (i, j) => shade(BONE[0], 0.6 + hash3(i, j, seed, 1950) * 0.3) });
  // Broken ones every way, whole ones over them.
  for (let k = 0; k < 40; k++) {
    const [x, z] = [(h1(k, seed, 20) - 0.5) * 1.9 * w, -0.5 + h1(k, seed, 21) * 1.2];
    const [t, l] = [h1(k, seed, 22) * TAU, 0.1 + h1(k, seed, 23) * 0.1];
    const y = Math.max(0.03, at(x, z) + 0.01);
    K.bar([x, y, z], [x + Math.cos(t) * l, Math.max(0.03, at(x + Math.cos(t) * l, z + Math.sin(t) * l) + 0.02 + h1(k, seed, 24) * 0.07), z + Math.sin(t) * l], 0.05, 0.045, bone(k, seed, 12), { to: [0.7, 0.8], up: UP, stuff: SKIN.BONE, skip: 'na' });
  }
  for (let k = 0; k < 11; k++) {
    const [x, z] = [(h1(k, seed) - 0.5) * 1.6 * w, -0.4 + h1(k, seed, 1) * 0.95];
    const t = h1(k, seed, 2) * 3.14;
    const l = 0.19 + h1(k, seed, 3) * 0.13;
    const [c, s] = [Math.cos(t) * l, Math.sin(t) * l];
    const p = (a, b) => [x + a, Math.max(0.05, at(x + a, z + b) + 0.07), z + b];
    shank(K, p(-c, -s), p(c, s), 0.032, bone(k, seed, 4), 4);
  }
  // Half a chest of ribs standing out of it, and its spine.
  const o = (h1(9, seed) - 0.5) * w * 0.6;
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const z = 0.02 + k * 0.1;
    const y = at(o, z) - 0.02;
    K.line([[o + s * 0.02, y, z], [o + s * (0.17 - k * 0.012), y + 0.09, z + 0.02], [o + s * (0.19 - k * 0.014), y + 0.24, z + 0.03], [o + s * 0.07, y + 0.33 - k * 0.018, z + 0.05]], (q) => 0.02 - q * 0.008, bone(k, seed, s + 8), { sides: 3, stuff: SKIN.BONE, ends: false });
  }
  for (let k = 0; k < 5; k++) {
    const [x, z] = [(k - 2) * w * 0.36 + (h1(k, seed, 5) - 0.5) * 0.3, 0.05 + (h1(k, seed, 6) - 0.4) * 0.5];
    deathHead(K, [x, at(x, z) + 0.13, z], 0.172, (h1(k, seed, 8) - 0.5) * 1.8, bone(k, seed, 9), { pitch: (h1(k, seed, 10) - 0.4) * 0.7, roll: (h1(k, seed, 11) - 0.5) * 1.1, jaw: k % 2 === 0 });
  }
  return pieces(K);
}

/** A light made of what was to hand: skulls and thigh bones in a ring, a candle on each. Hangs from y 0. */
export function buildBoneLamp(seed = 1) {
  const [K, G] = trio(seed + 8);
  for (let k = 0; k < 6; k++) {
    const [a, b] = [k * 1.0472, (k + 1) * 1.0472];
    const on = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r];
    // Two bones cross under each length of the ring, bound where they meet.
    shank(K, on(a + 0.08, 1.2, -2.34), on(b - 0.08, 1.1, -2.42), 0.045, bone(k, seed, 1), 4);
    shank(K, on(a + 0.1, 1.08, -2.44), on(b - 0.1, 1.2, -2.33), 0.042, bone(k, seed, 2), 4);
    const mid = on((a + b) / 2, 0.99, -2.385);
    K.turn([mid[0], mid[1] - 0.075, mid[2]], 'y', [[0.08, 0], [0.08, 0.15, OAK[5]]], { sides: 5, stuff: SKIN.ROPE });
    const s = on(a, 1.18, -2.22);
    deathHead(K, s, 0.18, Math.PI / 2 - a, bone(k, seed, 3), { jaw: true, pitch: 0.08 });
    K.bar([s[0] * 1.03, -2.09, s[2] * 1.03], [s[0] * 1.12, -2.24 - h1(k, seed, 7) * 0.08, s[2] * 1.12], 0.07, 0.03, WAX[1], { to: [0.5, 0.6], stuff: SKIN.BONE, skip: 'n' });
    taper(K, G, [s[0] * 0.97, -2.075, s[2] * 0.97], 0.16 + h1(k, seed, 4) * 0.08, 0.04, { sides: 5, run: false });
    shank(K, on(a, 1.02, -2.28), on(a, 0.18, -1.24), 0.036, bone(k, seed, 5), 4);
  }
  // A skull looks down out of the middle; over it a spine goes up to the hook.
  deathHead(K, [0, -1.42, 0.02], 0.22, 0.4, BONE[4], { jaw: true, pitch: 0.5 });
  for (let k = 0; k < 7; k++) {
    const y = -1.24 + k * 0.176;
    K.turn([0, y, 0], 'y', [[0.045, 0], [0.085, 0.03, bone(k, seed, 6)], [0.075, 0.11, bone(k, seed, 6)], [0.045, 0.14, bone(k, seed, 6)]], { sides: 5, stuff: SKIN.BONE });
    const a = 0.4 + k * 0.05;
    for (const q of [0, Math.PI]) K.bar([Math.cos(a + q) * 0.05, y + 0.06, Math.sin(a + q) * 0.05], [Math.cos(a + q) * 0.15, y + 0.03, Math.sin(a + q) * 0.15], 0.035, 0.03, bone(k, seed, 6), { to: [0.4, 0.5], stuff: SKIN.BONE, skip: 'nf' });
  }
  return pieces(K, G);
}

/** Whoever built the house, on their own tomb: two metres by six, hands folded, a hound at the feet. Lies along z, the head to -z. */
export function buildTomb(seed = 1) {
  const [K] = trio(seed + 2);
  K.vary = 0.03;
  string(K, 1.84, 5.84, 0, 0.24, 0.08, ASH[3], { slope: 0.4, under: false });
  K.box(-0.8, 0.24, -2.8, 0.8, 1.0, 2.8, MARBLE[1], { stuff: MARB, skip: 'nf' });
  // Mourners stand in an arcade all round it.
  const niche = (place, n, k) => {
    inlay(K, [[-0.25, 0.3], [0.25, 0.3], [0.25, 0.66], [0, 0.93], [-0.25, 0.66]], (a, b) => place(a, b, 0.004), n, JET[2], { stuff: SKIN.DARK });
    stroke(K, [[-0.27, 0.27], [-0.27, 0.66], [0, 0.96], [0.27, 0.66], [0.27, 0.27]], 0.06, (a, b) => place(a, b, 0.045), n, MARBLE[3], { stuff: MARB });
    const c = MARBLE[h1(k, seed) > 0.5 ? 3 : 4];
    const lean = (h1(k, seed, 1) - 0.5) * 0.06;
    K.next();
    K.of(MARB);
    const [A, B, C] = [[[-0.12, 0.3, 0.01], [0, 0.3, 0.1], [0.12, 0.3, 0.01]], [[-0.1 + lean, 0.62, 0.01], [lean, 0.62, 0.075], [0.1 + lean, 0.62, 0.01]], [lean, 0.7, 0.03]].map((q) => (Array.isArray(q[0]) ? q.map((p) => place(...p)) : place(...q)));
    for (const q of [0, 1]) { const o = go(n, sub(A[q ? 2 : 0], A[1]), 3); K.face([A[q], A[q + 1], B[q + 1], B[q]], o, shade(c, q ? 0.86 : 1)); K.face([B[q], B[q + 1], C], o, shade(c, q ? 0.9 : 1.04)); }
    K.of();
    const e = place(lean * 1.4, 0.74, 0.045);
    K.orb(e, 0.06, c, { rows: 3, sides: 5, stuff: MARB });
  };
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++) niche((a, b, d) => [s * (0.8 + d), b, -2.45 + k * 0.7 - s * a], [s, 0, 0], k + s * 9);
    for (let k = 0; k < 2; k++) niche((a, b, d) => [(k - 0.5) * 0.76 + s * a, b, s * (2.8 + d)], [0, 0, s], k + s * 19);
  }
  string(K, 1.84, 5.84, 0.98, 0.18, 0.05, SILVER[3], { slope: 0.4, stuff: BRASS });
  K.face([[-0.8, 1.165, -2.8], [0.8, 1.165, -2.8], [0.8, 1.165, 2.8], [-0.8, 1.165, 2.8]], UP, JET[3], { stuff: MARB, rims: [1, 1, 1, 1] });
  const y = 1.165;
  const tone = (t, q, n) => mix(MARBLE[2], MARBLE[5], Math.max(0, Math.min(1, 0.4 + n[1] * 0.5)));
  // The one who lies there: a gown in long folds to the feet, a mantle, the head on a cushion with tassels.
  shell(K, 4, 4, (i, j) => { const e = Math.min(i, 4 - i, 1) * Math.min(j, 4 - j, 1); return [(i / 2 - 1) * (0.52 - (j === 2 ? 0.05 : 0)), y + 0.08 + e * 0.14, -2.56 + j * 0.18]; }, () => VELVET[3], { stuff: CLOTH, smooth: 0.8 });
  for (const s of [-1, 1]) { K.box(s * 0.26 - 0.26, y, -2.56, s * 0.26 + 0.26, y + 0.08, -1.84, VELVET[2], { stuff: CLOTH, skip: 'nf' + (s > 0 ? 'd' : 'b') }); for (const z of [-2.58, -1.82]) K.orb([s * 0.54, y + 0.08, z], 0.055, GILT[3], { rows: 3, sides: 5, stuff: BRASS }); }
  const N = 12;
  const R = [[-1.92, 0.12, 0.1], [-1.76, 0.34, 0.2], [-1.4, 0.46, 0.3], [-0.9, 0.42, 0.28], [-0.5, 0.36, 0.22], [0.1, 0.42, 0.26], [0.9, 0.46, 0.28], [1.6, 0.48, 0.3], [1.92, 0.44, 0.36]];
  shell(K, N, R.length - 1, (i, j) => {
    const [z, rx, ry] = R[j];
    const a = (i / N) * Math.PI;
    const f = j > 3 ? Math.sin(i * 2.4) * 0.035 * Math.min(1, (j - 3) / 3) : 0;
    return [Math.cos(a) * (rx + f), y + Math.sin(a) * (ry + f), z];
  }, null, { stuff: MARB, side: -1, smooth: 0.85, paint: (i, j) => mix(MARBLE[1], MARBLE[5], Math.max(0, Math.min(1, 0.62 + (j > 3 ? Math.sin(i * 2.4) * 0.34 : 0.1)))) });
  K.next();
  K.of(MARB);
  K.face(steps(N, (t) => { const a = t * Math.PI; const f = Math.sin(t * N * 2.4) * 0.035; return [Math.cos(a) * (0.44 + f), y + Math.sin(a) * (0.36 + f), 1.92]; }), Z, MARBLE[2]);
  K.of();
  for (const s of [-1, 1]) {
    limb(K, [[s * 0.4, y + 0.24, -1.66], [s * 0.5, y + 0.26, -1.24], [s * 0.36, y + 0.34, -0.94], [s * 0.09, y + 0.4, -1.04]], (t) => 0.13 - t * 0.05, tone, { sides: 7, capA: MARBLE[3], stuff: MARB });
    // Hands together, the fingers to the chin; feet under the hem.
    K.hexa([[0, 0.36, -1.0], [s * 0.05, 0.36, -1.0], [s * 0.05, 0.42, -1.04], [0, 0.42, -1.04], [0, 0.52, -1.24], [s * 0.026, 0.52, -1.24], [s * 0.03, 0.56, -1.22], [0, 0.56, -1.22]].map(([a, b, c]) => [a, b + y, c]), MARBLE[5], { stuff: MARB });
    limb(K, [[s * 0.16, y + 0.14, 1.86], [s * 0.17, y + 0.3, 1.96], [s * 0.18, y + 0.44, 1.98]], (t) => 0.09 - t * 0.04, MARBLE[3], { sides: 6, capB: MARBLE[4], stuff: MARB });
  }
  // The face looks up; hair about it, a crown.
  const h = y + 0.4;
  K.orb([0, h, -2.14], [0.155, 0.17, 0.2], MARBLE[4], { rows: 5, sides: 9, stuff: MARB });
  K.hexa([[-0.022, h + 0.15, -2.1], [0.022, h + 0.15, -2.1], [0.022, h + 0.15, -2.18], [-0.022, h + 0.15, -2.18], [-0.02, h + 0.205, -2.09], [0.02, h + 0.205, -2.09], [0.012, h + 0.17, -2.18], [-0.012, h + 0.17, -2.18]], MARBLE[5], { stuff: MARB, skip: 'n' });
  for (const s of [-1, 1]) K.face([[s * 0.03, h + 0.158, -2.17], [s * 0.1, h + 0.135, -2.165], [s * 0.1, h + 0.13, -2.185], [s * 0.03, h + 0.153, -2.19]], UP, MARBLE[0], { stuff: SKIN.DARK });
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) K.line([[s * 0.08, h + 0.1 - k * 0.05, -2.3], [s * (0.17 + k * 0.02), h - 0.02 - k * 0.06, -2.18], [s * (0.22 + k * 0.05), h - 0.16 - k * 0.03, -1.96]], (t) => 0.05 - t * 0.025, MARBLE[2 + (k % 2)], { sides: 4, stuff: MARB, ends: false });
  K.turn([0, h, -2.26], [0, 0.35, -1], [[0.18, 0], [0.19, 0.08, GILT[4]], [0.165, 0.08, GILT[2]]], { sides: 10, stuff: BRASS });
  for (let k = 0; k < 5; k++) { const a = Math.PI * (0.1 + k * 0.2); K.turn([Math.cos(a) * 0.185, h + Math.sin(a) * 0.17 + 0.03, -2.33], [Math.cos(a) * 0.2, 0.3 + Math.sin(a) * 0.2, -1], [[0.03, 0], [0, 0.11, GILT[5]]], { sides: 4, stuff: BRASS }); }
  // A sword laid down the gown.
  const sy = y + 0.33;
  K.hexa([[-0.055, sy - 0.05, -0.62], [0.055, sy - 0.05, -0.62], [0.02, sy - 0.04, 1.4], [-0.02, sy - 0.04, 1.4], [-0.012, sy + 0.02, -0.62], [0.012, sy + 0.02, -0.62], [0.006, sy, 1.36], [-0.006, sy, 1.36]], SILVER[4], { stuff: BRASS, skip: 'n' });
  K.bar([-0.24, sy, -0.64], [0.24, sy, -0.64], 0.07, 0.07, SILVER[5], { stuff: BRASS });
  // The hound curled at the feet, its head on its paws.
  limb(K, curve([[-0.46, y + 0.1, 2.2], [-0.4, y + 0.17, 2.46], [0, y + 0.2, 2.52], [0.36, y + 0.18, 2.42], [0.46, y + 0.2, 2.22]], 2), (t) => 0.1 + Math.sin(t * Math.PI) * 0.1, tone, { sides: 8, capA: MARBLE[3], stuff: MARB });
  limb(K, [[0.46, y + 0.22, 2.26], [0.4, y + 0.24, 2.12], [0.24, y + 0.2, 2.06], [0.08, y + 0.16, 2.06]], (t) => [0.11, 0.13, 0.08, 0.055][Math.round(t * 3)], tone, { sides: 7, capA: MARBLE[3], capB: MARBLE[1], stuff: MARB });
  for (const q of [2.02, 2.18]) K.line([[0.42, y + 0.32, q], [0.46, y + 0.36, q], [0.5, y + 0.22, q]], (t) => 0.035 - t * 0.01, MARBLE[3], { sides: 4, stuff: MARB });
  return pieces(K);
}

/* ------------------------------------------------------------ the belfry ------------------------------------------------------------ */

const BRONZE = [0x2c1f14, 0x4c3620, 0x6e5230, 0x8e6c3e, 0xb08a52, 0xd2ae72];
const GREEN = [0x3f6e60, 0x5c8a78, 0x74a290];
/** How far a bell comes out `t` of the way down it (0 the crown, 1 the lip), of its own radius. */
const bellSide = (t) => (t < 0.1 ? 0.3 + t * 2.4 : t < 0.72 ? 0.54 + (t - 0.1) * 0.24 : 0.69 + ((t - 0.72) / 0.28) ** 1.7 * 0.31);

/** A bell `r` metres at the lip, hung from y 0 by its crown: bands, the house's thorns round it, its tongue under it. */
export function buildBell(seed = 1, r = 2.2) {
  const [K] = trio(seed + 70);
  K.vary = 0.02;
  const tall = r * 1.7;
  const top = -0.55;
  const N = r > 1.6 ? 32 : 24;
  // Green where the wet ran down it, wider the lower it got.
  const skin = (t, c) => (j) => {
    const a = (j / N) * TAU;
    const run = 0.4 + Math.sin(a * 2 + seed * 1.7) * 0.2 + Math.sin(a * 5 + seed * 2.3) * 0.16 + (hash3(j, Math.round(t * 20), seed, 1972) - 0.5) * 0.12;
    return shade(mix(c, GREEN[1], Math.max(0, Math.min(0.8, (run + t * 0.2 - 0.36) * 1.7))), 0.96 + hash3(j, Math.round(t * 20), seed, 1973) * 0.08);
  };
  const P = [];
  const put = (t, out, c) => P.push([bellSide(t) * r + out, top - tall * t, c == null ? undefined : skin(t, c)]);
  P.push([0, top + 0.05 * r]);
  P.push([0.2 * r, top + 0.03 * r, skin(0, BRONZE[4])]);
  put(0, 0, BRONZE[4]);
  put(0.045, 0.02 * r, BRONZE[4]);
  put(0.1, 0, BRONZE[4]);
  const b = 0.016 * r;
  put(0.125, 0, BRONZE[3]); put(0.13, b, BRONZE[5]); put(0.155, b, BRONZE[5]); put(0.16, 0, BRONZE[5]);
  put(0.31, 0, BRONZE[2]); put(0.315, b, BRONZE[5]); put(0.33, b, BRONZE[5]); put(0.335, 0, BRONZE[5]);
  put(0.645, 0, BRONZE[3]); put(0.65, b, BRONZE[5]); put(0.68, b, BRONZE[5]); put(0.685, 0, BRONZE[5]);
  put(0.78, 0, BRONZE[3]); put(0.86, 0, BRONZE[3]); put(0.94, 0, BRONZE[4]); put(0.99, b * 0.4, BRONZE[5]);
  P.push([r * 0.95, top - tall, BRONZE[4]]);
  // From the crown down: turned about the axis that points down.
  const down = (Q) => Q.map(([a, y, c]) => [a, -y, c]);
  K.turn([0, 0, 0], [0, -1, 0], down(P), { sides: N, stuff: BRASS });
  K.turn([0, 0, 0], [0, -1, 0], down([[r * 0.95, top - tall], [r * 0.82, top - tall * 0.9, BRONZE[2]], [r * 0.62, top - tall * 0.72, BRONZE[1]], [r * 0.5, top - tall * 0.2, BRONZE[0]], [0, top - tall * 0.1, BRONZE[0]]]), { sides: N, stuff: BRASS, inside: true });
  // Thorns cast in the band under its shoulder, and the crescent four times about its waist.
  const at = (a, t, d) => { const R = bellSide(t) * r + d; return [Math.cos(a) * R, top - tall * t, Math.sin(a) * R]; };
  K.next();
  K.of(BRASS);
  const m = Math.round(N * 0.75);
  for (let k = 0; k < m; k++) {
    const [a, e] = [(k / m) * TAU, TAU / m];
    const out = [Math.cos(a), 0.1, Math.sin(a)];
    K.face([at(a - e * 0.3, 0.29, 0.012), at(a + e * 0.12, 0.29, 0.03), at(a + e * 0.4, 0.185, 0.018)], out, BRONZE[5]);
    K.face([at(a + e * 0.12, 0.29, 0.03), at(a + e * 0.3, 0.29, 0.012), at(a + e * 0.4, 0.185, 0.018)], out, BRONZE[4]);
  }
  K.of();
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + 0.4;
    const n = [Math.cos(a), 0, Math.sin(a)];
    crescent(K, at(a, 0.49, -0.01), [n[2], 0, -n[0]], UP, r * 0.15, BRONZE[5], { deep: 0.05, n: 8 });
  }
  // The loops of the crown, and the tongue.
  for (let k = 0; k < 3; k++) {
    const a = k * 1.0472;
    K.line([-1, -0.92, -0.5, 0.5, 0.92, 1].map((q, i) => [Math.cos(a) * q * 0.32, [-0.56, -0.24, -0.06, -0.06, -0.24, -0.56][i], Math.sin(a) * q * 0.32]), 0.075, skin(0.2, BRONZE[4])(k), { sides: 6, stuff: BRASS, ends: false });
  }
  const low = top - tall - 0.3;
  K.rod([0, low, 0], [0, top - tall * 0.14, 0], 0.06, JET[3], { sides: 6, ends: '', stuff: IRON });
  K.turn([0, low - 0.34, 0], 'y', [[0, 0], [0.12, 0.02, JET[3]], [0.28, 0.2, JET[3]], [0.3, 0.36, JET[4]], [0.2, 0.52, JET[4]], [0.08, 0.66, JET[4]]], { sides: 9, stuff: IRON });
  return pieces(K);
}

/** The oak that carries the great bell: two beams and a headstock seven metres across, iron at every joint. Its underside is at y 0. */
export function buildBellFrame() {
  const [K] = trio(55);
  const strap = (p0, p1, up, w, t) => K.bar(p0, p1, w, t, JET[4], { up, stuff: IRON });
  const bolt = (p, n) => K.turn(p, n, [[0.055, 0], [0.045, 0.035, JET[4]], [0, 0.045, JET[5]]], { sides: 5, stuff: IRON });
  for (const s of [-1, 1]) {
    // Each beam is scarfed of two lengths.
    K.box(-7, 0.1, s * 1.9 - 0.3, -0.35, 0.7, s * 1.9 + 0.3, OAK[3], { stuff: WOOD, grain: 'x', skip: '' });
    K.box(-0.34, 0.1, s * 1.9 - 0.29, 7, 0.69, s * 1.9 + 0.29, OAK[2], { stuff: WOOD, grain: 'x', skip: '' });
    for (const x of [-1.75, -0.7, 0.05, 1.75]) {
      const o = 0.335;
      strap([x, 0.08, s * 1.9 + o], [x, 0.72, s * 1.9 + o], Z, 0.16, 0.05);
      strap([x, 0.08, s * 1.9 - o], [x, 0.72, s * 1.9 - o], Z, 0.16, 0.05);
      strap([x, 0.72, s * 1.9 - 0.36], [x, 0.72, s * 1.9 + 0.36], UP, 0.16, 0.05);
      for (const q of [-1, 1]) bolt([x, 0.4, s * 1.9 + q * 0.36], [0, 0, q]);
    }
    // Plates the headstock's pins turn in, and braces up to it.
    K.box(-0.5, 0.7, s * 1.9 - 0.26, 0.5, 0.82, s * 1.9 + 0.26, JET[3], { stuff: IRON });
    for (const q of [-1, 1]) K.bar([q * 1.5, 0.66, s * 1.9], [q * 0.44, 1.2, s * 1.9], 0.24, 0.24, OAK[3], { up: Z });
  }
  for (const x of [-5.4, 5.4]) {
    K.box(x - 0.24, -0.02, -2.4, x + 0.24, 0.12, 2.4, OAK[2], { stuff: WOOD, grain: 'z', skip: '' });
    K.box(x - 0.2, 0.7, -2.4, x + 0.2, 0.92, 2.4, OAK[3], { stuff: WOOD, grain: 'z', skip: '' });
    for (const s of [-1, 1]) for (const q of [-1, 1]) K.turn([x + q * 0.1, 0.92, s * 1.9], 'y', [[0.05, 0], [0.04, 0.05, JET[4]], [0, 0.06, JET[5]]], { sides: 5, stuff: IRON });
  }
  // The headstock: one great baulk, its edges struck off, hooped with iron.
  const H = (e) => [[-0.44 + e, 0.72], [0.44 - e, 0.72], [0.44, 0.72 + e], [0.44, 1.38 - e], [0.44 - e, 1.38], [-0.44 + e, 1.38], [-0.44, 1.38 - e], [-0.44, 0.72 + e]];
  sawn(K, H(0.1), (a, b, d) => [a, b, d], -2.3, 2.3, OAK[3], { edge: OAK[3] });
  for (const z of [-1.5, -0.5, 0.5, 1.5]) sawn(K, H(0.1).map(([a, b]) => [a * 1.07, (b - 1.05) * 1.07 + 1.05]), (a, b, d) => [a, b, d], z - 0.09, z + 0.09, JET[4], { stuff: IRON });
  for (const x of [-0.24, 0.24]) K.line([[x, 0.5, 0], [x, -0.1, 0]], 0.05, JET[4], { sides: 5, stuff: IRON });
  // The wheel its rope runs on.
  K.in([0.62, 0.86, 0], 0, () => wheel(K, { r: 0.85, wide: 0.16, spokes: 8, wood: OAK[5], tyre: OAK[4], axis: 'x', hub: 0.14 }));
  return pieces(K);
}

/** Rope as thick as a wrist let fall in a coil, its tail lying where it fell. */
export function buildRope(seed = 1) {
  const [K] = trio(seed + 60);
  const lay = (pts, r, a = BONE[2], b = shade(BONE[2], 0.88)) => K.line(pts, r, (t, j) => ((j + Math.round(t * (pts.length - 1))) % 5 < 2 ? b : a), { sides: 5, stuff: SKIN.ROPE });
  const P = [];
  const turns = 3.6;
  const n = 58;
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * turns;
    const a = t * TAU + seed;
    const R = 0.62 - t * 0.035 + (h1(Math.floor(t), seed) - 0.5) * 0.06 * Math.min(1, (t % 1) * 4);
    const c = [(h1(Math.floor(t), seed, 2) - 0.5) * 0.12, (h1(Math.floor(t), seed, 3) - 0.5) * 0.12];
    P.push([Math.cos(a) * R + c[0] * (t % 1), 0.08 + t * 0.125, Math.sin(a) * R + c[1] * (t % 1)]);
  }
  lay(P, 0.08);
  // The tail, and its frayed end.
  const e = P[0];
  const f = unit([e[0], 0, e[2]]);
  const s = [-f[2], 0, f[0]];
  const T = curve([e, go(go(e, s, -0.28), f, 0), go(go(e, s, -0.5), f, -0.03), go(go(e, s, -0.68), f, -0.02)], 3).map(([x, , z]) => [x, 0.075, z]);
  lay(T, 0.075);
  const [q, d] = [T[T.length - 1], unit(sub(T[T.length - 1], T[T.length - 2]))];
  for (let k = 0; k < 6; k++) { const g = unit(go(go(d, unit(cross(d, UP)), (k - 2.5) * 0.24), UP, -0.1 + (k % 3) * 0.14)); K.bar(q, go(q, g, 0.16), 0.045, 0.03, BONE[2 + (k % 2)], { to: [0.2, 0.3], stuff: SKIN.ROPE, skip: 'nf' }); }
  // The woollen grip of it, crimson and white, lies over the coil.
  const W = curve([P[n], [P[n][0] * 0.3, 0.55, P[n][2] * 0.3], [-P[n][0] * 0.5, 0.5, -P[n][2] * 0.62]], 4);
  K.line(W, (t) => 0.1 + Math.sin(t * Math.PI) * 0.03, (t) => (Math.floor(t * 8) % 2 ? VELVET[3] : LINEN[3]), { sides: 6, stuff: CLOTH });
  return pieces(K);
}
