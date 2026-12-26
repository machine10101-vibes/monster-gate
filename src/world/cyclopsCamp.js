import { ROPE_C, SKIN, TAU, UP, cross, go, hash3, lash, lerp3, loft, mix, ngon, pieces, pole, rubble, sag, shade, sub, trio, unit } from './dwarfKit.js';
import { skull } from './furnish.js';

/**
 * The camp of the cyclopes: huts of stitched hides on bent trunks inside a ring of boulders, a totem of stacked stones with
 * one great eye, a whole beast on the spit, and the ribs of a bigger one set up to walk under. All of it a giant's size.
 */

const HIDE = [0x8a6a48, 0x7a5c3e, 0x9a7a56, 0x6c5038, 0xa08562];
const BONE = 0xe6dabd;
const LOG = 0x6a4628;
const ROCK = [0x7a756c, 0x8c867c, 0x6e6a63, 0x827a6e];

/** Skins pieced over a grid of nu by nv, `at(u, v)` for u, v in 0..1, stitched along their seams; the hem (v = 1) torn. */
function skins(K, nu, nv, at, seed, { out, patch = [3, 2], torn = 0.4, tones = HIDE, stitch = 0.6, back = 0.42 } = {}) {
  const of = (i, j) => tones[Math.floor(hash3(Math.floor((i + (Math.floor(j / patch[1]) % 2) * 1.5) / patch[0]), Math.floor(j / patch[1]), seed, 800) * tones.length)];
  const P = (i, j) => {
    const p = at(i / nu, j / nv);
    return j === nv && torn ? go(p, unit(sub(at(i / nu, 1), at(i / nu, 0.9))), (hash3(i % nu, 7, seed, 801) - 0.5) * torn) : p;
  };
  K.cloth(nu, nv, P, of, { stuff: SKIN.LEATHER, seams: true, out, back, thin: 0.04 });
  for (let j = 0; j < nv; j++) for (let i = 1; i < nu; i++) {
    if (of(i, j) === of(i - 1, j) || hash3(i, j, seed, 802) > stitch) continue;
    const [a, b, c] = [P(i, j), P(i, j + 1), P(i + 1, j)];
    let n = unit(cross(sub(b, a), sub(c, a)));
    const m = lerp3(a, b, 0.5);
    if (n[0] * m[0] + n[2] * m[2] + n[1] * 0.3 < 0) n = go([0, 0, 0], n, -1);
    const s = unit(cross(sub(b, a), n));
    for (const t of [0.25, 0.55, 0.85]) {
      const q = go(lerp3(a, b, t), n, 0.03);
      K.bar(go(q, s, -0.13), go(go(q, s, 0.13), unit(sub(b, a)), 0.05), 0.05, 0.04, 0xcdb98e, { up: n, stuff: SKIN.ROPE, skip: 'nfa' });
    }
  }
}

/** A tusk or a rib through points, thick at its root, its point worn pale. */
const tusk = (K, pts, r0, r1, color = BONE, sides = 7) => K.line(pts, (t) => r0 + (r1 - r0) * t ** 1.2, (t, j) => shade(color, 0.86 + t * 0.16 + (j % 2) * 0.03), { sides, stuff: SKIN.BONE });

/**
 * A cyclops hut: a ring of boulders, hides stitched over bent trunks that cross out of the crown, held down with ropes and
 * hanging stones, a doorway for a giant between two tusks under a horned skull. About 9 units across and 9.75 high.
 */
export function cyclopsHut(seed = 1) {
  const [K] = trio(seed * 37 + 2);
  K.foot = 0.72;
  K.footHigh = 1.4;
  const q = (k, i) => hash3(k, i, seed, 803);
  const front = Math.PI / 2;
  const [half, top] = [0.36, 5.3];
  const poles = 9;
  const R = 4.1;
  // The skin of the dome: `a` round it, `y` up it; drawn in between the trunks, pushed out where one lies under it.
  const dome = (a, y) => {
    const t = Math.max(0, (y - 1.2) / 7.35);
    const lie = Math.abs((((a - front) / TAU) * poles + 40.5) % 1 - 0.5) * 2;
    const r = (R * Math.cos(Math.min(1, t) * 1.5) ** 0.82 + 0.12) * (1 - (0.075 - 0.05 * t) * lie) + 0.14 * Math.sin(y * 2 + seed);
    return [Math.cos(a) * r, y - lie * 0.12 * t, Math.sin(a) * r];
  };
  // Boulders heaped round the foot, open at the door.
  for (let k = 0; k < 15; k++) {
    const a = front + 0.5 + (k / 14) * (TAU - 1.0);
    const r = 0.7 + q(k, 1) * 0.3;
    const at = 4.02 - r * 0.24;
    K.chunk([Math.cos(a) * at, r * 0.72, Math.sin(a) * at], [0.98 + q(k, 2) * 0.16, r, 0.82], ROCK[k % 4], { n: 9, seed: seed * 20 + k, turn: -a, stuff: SKIN.STONE, under: 0.85 });
    if (k % 3 !== 1 && k < 14) {
      const b = a + 0.2;
      K.chunk([Math.cos(b) * (at - 0.1), 1.7 + q(k, 3) * 0.2, Math.sin(b) * (at - 0.1)], [0.66, 0.46, 0.56], ROCK[(k + 2) % 4], { n: 8, seed: seed * 40 + k, turn: b, stuff: SKIN.STONE, under: 0.8 });
    }
  }
  // Hides: a skirt parted at the door, a crown lapped over it, both held down by a rope.
  const mid = front + Math.PI;
  const back = [Math.cos(mid), 0.3, Math.sin(mid)];
  skins(K, 18, 3, (u, v) => {
    const y = top + 0.3 - v * (top - 0.9);
    return dome(front + half + u * (TAU - half * 2), y);
  }, seed, { out: [Math.cos(front + half), 0.2, Math.sin(front + half)], patch: [3, 2], torn: 0.5 });
  skins(K, 18, 4, (u, v) => {
    const p = dome(front + u * TAU, 8.5 - v * (8.5 - top));
    return [p[0] * (1 + v * 0.04), p[1] - (v === 1 ? 0.05 : 0), p[2] * (1 + v * 0.04)];
  }, seed + 5, { out: back, patch: [2, 2], torn: 0.6 });
  for (const y of [6.1, 3.0]) {
    const gap = y < top ? half + 0.05 : 0;
    const n = 18;
    K.line(Array.from({ length: n + 1 }, (_, k) => {
      const p = dome(front + gap + (k / n) * (TAU - gap * 2), y);
      return [p[0] * 1.03, p[1], p[2] * 1.03];
    }), 0.075, ROPE_C, { sides: 4, ends: false });
  }
  // Stones slung from the upper rope to keep the wind out.
  for (let k = 0; k < 6; k++) {
    const a = front + 0.72 + (k / 5) * (TAU - 1.44);
    const p = dome(a, 6.05).map((v, i) => (i === 1 ? v : v * 1.09));
    const e = dome(a, 4.3).map((v, i) => (i === 1 ? v : v * 1.12));
    K.line([p, e], 0.045, ROPE_C, { sides: 3, ends: false });
    K.chunk([e[0], e[1] - 0.2, e[2]], [0.27, 0.32, 0.25], ROCK[k % 4], { n: 7, seed: k + seed, stuff: SKIN.STONE, under: 0.9 });
    K.turn([e[0], e[1] - 0.2, e[2]], [Math.cos(a), 0, Math.sin(a)], [[0.31, -0.04], [0.34, 0, ROPE_C], [0.31, 0.04, ROPE_C]], { sides: 8, stuff: SKIN.ROPE });
  }
  // The trunks, crossing out of the crown.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + seed;
    pole(K, [Math.cos(a) * 0.55, 7.7, Math.sin(a) * 0.55], [-Math.cos(a) * 1.15, 9.45 + q(k, 6) * 0.24, -Math.sin(a) * 1.15], 0.17, shade(LOG, 0.9 + q(k, 7) * 0.3), { r1: 0.1, sides: 6, ends: 'b' });
  }
  lash(K, [0, 8.5, 0], UP, 0.52, 3, { thick: 0.09, sides: 9 });
  // The door: posts, a lintel bound to them, tusks curving in over it, a beast's skull.
  for (const s of [-1, 1]) {
    pole(K, [s * 1.5, 0, 3.86], [s * 1.36, 5.5, 3.42], 0.24, LOG, { r1: 0.19, sides: 7 });
    tusk(K, [[s * 1.95, 0.05, 4.62], [s * 2.2, 1.3, 4.98], [s * 2.18, 2.7, 5.16], [s * 1.86, 4.0, 5.12], [s * 1.36, 4.95, 4.98], [s * 0.76, 5.6, 4.84]], 0.38, 0.05, BONE, 8);
    for (const y of [0.55, 0.8]) K.turn([s * 2.06, y, 4.78], [s * 0.2, 1, 0.26], [[0.36, -0.1], [0.43, 0, ROPE_C], [0.36, 0.1, ROPE_C]], { sides: 8, stuff: SKIN.ROPE });
    K.line([[s * 2.12, 2.2, 5.05], [s * 1.7, 2.5, 4.4], [s * 1.46, 2.7, 3.66]], 0.06, ROPE_C, { sides: 4, ends: false });
    rubble(K, [s * 1.98, 0, 4.64], 0.5, 4, 0.32, ROCK, seed + s, { from: s > 0 ? -0.2 : 0.2, to: s > 0 ? 0.55 : 0.95 });
  }
  pole(K, [-2.0, 5.42, 3.6], [2.0, 5.5, 3.6], 0.25, shade(LOG, 1.1), { r1: 0.2 });
  for (const s of [-1, 1]) lash(K, [s * 1.4, 5.46, 3.56], [1, 0, 0], 0.26, 4, { thick: 0.06 });
  K.in([0, 5.35, 3.92], { size: 1.5, pitch: 0.12 }, () => skull(K, { s: 1, horns: 1.05, bone: BONE }));
  // One door hide hauled aside, and the dark within.
  K.cloth(3, 5, (i, j) => {
    const [u, t] = [i / 3, j / 5];
    const w = 0.95 - Math.sin(t * Math.PI) * 0.45;
    return [-1.36 + u * w, 5.35 - t * 5.0 + (i % 2) * 0.1, 3.52 + (i % 2 ? 0.16 : 0) + t * 0.34];
  }, (i, j) => HIDE[(j >> 1) % 2 ? 3 : 1], { stuff: SKIN.LEATHER, out: [0, 0, 1], back: 0.4, thin: 0.03, seams: true });
  K.line([[-1.5, 2.9, 3.8], [-0.95, 2.86, 3.96], [-0.7, 2.9, 3.62]], 0.06, ROPE_C, { sides: 5 });
  K.turn([0, 0.015, 0], 'y', [[3.9, 0], [0, 0.01, 0x2c241d, SKIN.EARTH]], { sides: 12 });
  // A bed of furs and a cooking pot, seen when one looks in.
  K.chunk([-1.5, 0.2, -1.2], [1.4, 0.34, 1.0], 0x5a4c3e, { n: 9, seed, stuff: SKIN.LEATHER });
  K.turn([1.0, 0.2, 0.4], 'y', [[0.35, 0], [0.6, 0.3, 0x3a3c42], [0.6, 0.62, 0x3a3c42], [0.7, 0.74, 0x4a4c52], [0.52, 0.72, 0x1c1c1e]], { sides: 9, stuff: SKIN.IRON });
  return pieces(K);
}

/** A totem of stacked stones with one great carved eye that glows, the cyclopes' mark at a camp's heart. */
export function eyeTotem(seed = 1) {
  const [K, G] = trio(seed * 41 + 3);
  K.footHigh = 1.2;
  const q = (k, i) => hash3(k, i, seed, 804);
  // Three rough drums, none quite on the last; a taller head stone.
  const stones = [[0, 2.35, 1.36, 0], [2.25, 4.55, 1.2, 1], [4.45, 6.55, 1.1, 2]];
  for (const [y0, y1, r, k] of stones) {
    const n = 9;
    const [x, z] = [(q(k, 1) - 0.5) * 0.18, (q(k, 2) - 0.5) * 0.18];
    const h = y1 - y0;
    const ring = (t, f) => ngon(n, r * f, y0 + h * t, { x, z, spin: k * 0.4 }).map((p, j) => go(p, [p[0] - x, 0, p[2] - z], (q(k * 9 + j, 3) - 0.5) * 0.14));
    loft(K, [ring(0, 0.86), ring(0.1, 1), ring(0.52, 1.05), ring(0.9, 0.97), ring(1, 0.84)], (b, j) => shade(ROCK[(k + 1) % 4], 0.92 + ((j * 3 + b) % 4) * 0.045), {});
    // A band of thumb-daubed ochre, and pits cut round it.
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5 + k * 0.4) / n) * TAU;
      if (Math.sin(a) < -0.3) continue;
      const d = [Math.cos(a), 0, Math.sin(a)];
      K.disc(go([x, y0 + h * 0.5, z], d, r * 1.07), d, 0.15, k === 1 ? 0xb8452a : 0xd8cbb0, { sides: 6, stuff: SKIN.CLAY });
    }
  }
  // The head stone, broad to the front, with the eye cut in it.
  const head = [[6.45, 0.95, 0.9], [6.65, 1.3, 1.15], [7.85, 1.46, 1.3], [8.9, 1.24, 1.12], [9.15, 1.0, 0.86]];
  loft(K, head.map(([y, x, z]) => [[-x, y, -z * 0.7], [-x * 0.5, y, -z], [x * 0.5, y, -z], [x, y, -z * 0.7], [x, y, z * 0.55], [x * 0.62, y, z], [-x * 0.62, y, z], [-x, y, z * 0.55]]), (b, j) => shade(ROCK[2], 0.98 + ((j + b) % 3) * 0.05), {});
  const c = [0.02, 7.86];
  const E = (rx, ry, z, n = 14) => Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    const s = Math.sin(a);
    return [c[0] + Math.cos(a) * rx, c[1] + Math.sign(s) * Math.abs(s) ** 1.35 * ry, z];
  });
  loft(K, [E(1.36, 0.98, 1.1), E(1.3, 0.92, 1.44), E(1.12, 0.74, 1.5), E(1.04, 0.66, 1.34)], (b, j) => shade(0x5c5852, (j < 7 ? 1.12 : 0.96) + (b === 1 ? 0.1 : 0)), { ends: '', stuff: SKIN.STONE });
  loft(K, [E(1.08, 0.7, 1.33), E(0.8, 0.52, 1.46), E(0.5, 0.34, 1.52)], 0xe9e0cd, { stuff: SKIN.BONE, sharp: -2 });
  G.turn([c[0], c[1], 1.5], 'z', [[0.52, 0], [0.5, 0.05, 0xb8280e], [0.34, 0.1, 0xe8481c], [0.2, 0.12, 0xffa040]], { sides: 12, smooth: false });
  K.turn([c[0], c[1], 1.6], 'z', [[0.21, 0], [0.12, 0.07, 0x0c0808], [0, 0.09, 0x0c0808]], { sides: 8, stuff: SKIN.DARK, squash: 1 });
  // Lashes cut standing over it, reddened with ochre, and a tear below.
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k - 2) * 0.36;
    K.bar([c[0] + Math.cos(a) * 1.16, c[1] + Math.sin(a) * 0.86, 1.3], [c[0] + Math.cos(a) * 1.5, c[1] + Math.sin(a) * 1.24, 1.16], 0.17, 0.16, 0xa83820, { up: [0, 0, 1], to: [0.4, 0.6], stuff: SKIN.CLAY });
  }
  // The crown: a splintered stone, horns bound to it, ropes of bones slung under.
  loft(K, [ngon(7, 0.98, 9.05), ngon(7, 0.86, 9.5, { spin: 0.1 }), ngon(7, 0.42, 10.2, { spin: 0.2, x: 0.08 }), ngon(7, 0.06, 10.75, { spin: 0.2, x: 0.14 })], (b, j) => shade(0x5a5650, 0.94 + (j % 3) * 0.07));
  for (const s of [-1, 1]) tusk(K, [[s * 0.7, 9.2, 0.3], [s * 1.2, 9.4, 0.42], [s * 1.44, 9.85, 0.5], [s * 1.36, 10.35, 0.52]], 0.17, 0.03);
  lash(K, [0, 9.24, 0], UP, 0.98, 2, { thick: 0.08, sides: 9 });
  const strand = sag([-1.12, 6.3, 0.62], [1.12, 6.36, 0.62], 0.5, 8).map(([x, y, z], k) => [x, y, z + Math.sin((k / 8) * Math.PI) * 0.72]);
  K.line(strand, 0.04, ROPE_C, { sides: 4, ends: false });
  for (let k = 1; k < 8; k++) {
    const p = strand[k];
    if (k === 4) K.in([p[0], p[1] - 0.52, p[2] - 0.1], 0, () => skull(K, { s: 0.52, bone: BONE }));
    else K.bar([p[0], p[1], p[2]], [p[0] + (k % 2) * 0.04, p[1] - 0.36 - (k % 2) * 0.1, p[2] + 0.02], 0.09, 0.05, shade(BONE, 0.92 + (k % 3) * 0.05), { stuff: SKIN.BONE, to: [0.5, 0.5] });
  }
  for (const [x, z, y] of [[-0.92, 1.1, 0.5], [0.98, 1.0, -0.4]]) K.in([x, 0, z], { yaw: y }, () => skull(K, { s: 0.56, bone: shade(BONE, 0.94), horns: 0.7 }));
  rubble(K, [0, 0, 0], 1.32, 9, 0.3, ROCK, seed + 9);
  return pieces(K, G);
}

/** A giant's roasting spit: two forked trunks, a whole tusked beast trussed on an iron pole, a crank to turn it. */
export function giantSpit() {
  const [K] = trio(97);
  K.foot = 0.76;
  const y = 4.62;
  for (const s of [-1, 1]) {
    const x = s * 4.75;
    pole(K, [x, 0, 0], [x, 4.2, 0], 0.3, shade(LOG, 1 + s * 0.08), { r1: 0.24, sides: 8, ends: '' });
    for (const t of [-1, 1]) pole(K, [x, 3.95, 0], [x + t * 0.72, 5.68 - (t * s > 0 ? 0 : 0.2), t * 0.1], 0.19, shade(LOG, 1.08), { r1: 0.12, sides: 7, ends: 'b' });
    lash(K, [x, 4.02, 0], UP, 0.27, 3, { thick: 0.055, sides: 8 });
    rubble(K, [x, 0, 0], 0.52, 7, 0.36, ROCK, 5 + s);
    pole(K, [x + s * 0.7, 0.05, 0.95], [x + s * 0.06, 2.6, 0.12], 0.13, shade(LOG, 0.92), { sides: 6 });
  }
  // The pole, cranked at one end.
  K.rod([-5.3, y, 0], [5.45, y, 0], 0.12, 0x4a4650, { sides: 7, stuff: SKIN.IRON });
  K.bar([5.4, y + 0.1, 0], [5.4, y - 0.95, 0.1], 0.16, 0.14, 0x4a4650, { stuff: SKIN.IRON });
  K.rod([5.32, y - 0.88, 0.1], [5.74, y - 0.88, 0.1], 0.085, 0x7a5232, { sides: 6, stuff: SKIN.WOOD });
  // The beast: haunch, belly, shoulder and neck in one, browned above, charred below, shining where the fat runs.
  const B = [[-3.0, 0.24, 0.1], [-2.8, 0.7, 0.02], [-2.25, 1.06, 0], [-1.4, 1.12, -0.05], [-0.4, 1.2, -0.12], [0.6, 1.18, -0.08], [1.4, 1.16, 0.02], [2.0, 0.98, 0.08], [2.4, 0.74, 0.12]];
  const n = 12;
  const skin = (b, j) => {
    const a = ((j + 0.5) / n) * TAU;
    const up = Math.cos(a);
    return mix(up > 0.3 ? 0xb8642a : up > -0.4 ? 0x9a4a1e : 0x5a2a14, 0x7a3416, hash3(b, j, 3, 805) * 0.5);
  };
  loft(K, B.map(([x, r, dy]) => Array.from({ length: n }, (_, j) => {
    const a = (j / n) * TAU;
    return [x, y + dy + Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.9];
  })), skin, { stuff: SKIN.LEATHER, sharp: -2, ends: 'a' });
  // Cuts scored in its side, and a slab already carved from the shoulder.
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
    const x = -1.6 + k * 0.62;
    const p = (u, v) => [x + u, y - 0.08 + v, s * (1.06 * Math.sqrt(1 - (v / 1.2) ** 2) + 0.03)];
    K.next();
    for (const [a, b] of [[-0.42, 0], [0, 0.42]]) K.face([p(a * 0.3, a), p(a * 0.3 + 0.12, a), p(b * 0.3 + 0.12, b), p(b * 0.3, b)], [0, 0, s], k % 2 ? 0xe0a070 : 0xd89060, { stuff: SKIN.LEATHER });
  }
  // Legs folded and trussed to the pole.
  for (const s of [-1, 1]) {
    K.line([[-2.3, y - 0.3, s * 0.6], [-1.7, y - 0.95, s * 0.86], [-2.6, y - 1.18, s * 0.6], [-3.35, y - 0.62, s * 0.26]], (t) => 0.42 - t * 0.27, (t) => mix(0xa85424, 0x5a2a14, t), { sides: 7, stuff: SKIN.LEATHER });
    K.line([[1.5, y - 0.4, s * 0.6], [0.9, y - 1.02, s * 0.76], [1.7, y - 1.3, s * 0.5], [2.4, y - 1.12, s * 0.26]], (t) => 0.38 - t * 0.24, (t) => mix(0xa85424, 0x5a2a14, t), { sides: 7, stuff: SKIN.LEATHER });
    K.chunk([-3.46, y - 0.55, s * 0.24], [0.2, 0.13, 0.12], 0x2c201a, { n: 6, seed: 4, stuff: SKIN.BONE });
    K.chunk([2.5, y - 1.12, s * 0.24], [0.18, 0.13, 0.12], 0x2c201a, { n: 6, seed: 5, stuff: SKIN.BONE });
  }
  for (const x of [-2.55, -0.9, 0.95, 2.1]) {
    const r = x === -2.55 ? 0.9 : x === 2.1 ? 0.95 : 1.19;
    K.turn([x, y - 0.03, 0], 'x', [[r, -0.07], [r + 0.06, 0, ROPE_C], [r, 0.07, ROPE_C]], { sides: 12, squash: 0.94, stuff: SKIN.ROPE });
  }
  // The head: snout, jaw, tusks, ears laid back.
  loft(K, [[2.3, 0.72, 0.62, 0.1], [2.9, 0.68, 0.54, 0.06], [3.35, 0.46, 0.38, -0.08], [3.86, 0.34, 0.3, -0.14], [3.96, 0.28, 0.26, -0.14]].map(([x, h, w, dy]) => ngon(8, 1, 0).map(([a, , b]) => [x, y + dy + b * h, a * w])), (b, j) => mix(0x9a4a1e, 0x6a3016, (j % 3) * 0.3), { stuff: SKIN.LEATHER, sharp: 0.4 });
  for (const s of [-1, 1]) {
    tusk(K, [[3.6, y - 0.32, s * 0.28], [3.78, y - 0.24, s * 0.52], [3.86, y + 0.12, s * 0.6]], 0.09, 0.015);
    K.face([[2.9, y + 0.6, s * 0.3], [2.62, y + 0.62, s * 0.52], [2.3, y + 1.06, s * 0.66]], [0.3, 0.3, s], 0x7a3a1a, { stuff: SKIN.LEATHER });
    K.face([[2.9, y + 0.6, s * 0.3], [2.62, y + 0.62, s * 0.52], [2.3, y + 1.06, s * 0.66]], [-0.3, -0.3, -s], 0x5a2a14, { stuff: SKIN.LEATHER });
    K.disc([3.2, y + 0.22, s * 0.46], [0.4, 0.3, s], 0.07, 0x1c120e, { sides: 6, stuff: SKIN.DARK });
    K.disc([3.985, y - 0.1, s * 0.11], 'x', 0.06, 0x2c1610, { sides: 6, stuff: SKIN.DARK });
  }
  return pieces(K);
}

/** The ribs and spine of some huge beast the giants have eaten, stood up as a way to walk under. */
export function boneArch(seed = 1) {
  const [K] = trio(seed * 43 + 5);
  K.foot = 0.72;
  const q = (k, i) => hash3(k, i, seed, 806);
  const top = 7.25;
  const n = 7;
  const spine = (x) => [x, top + 0.14 * Math.cos(x * 0.5), 0];
  // Vertebrae: a drum, a blade above, a wing to each side.
  for (let k = 0; k < 12; k++) {
    const x = -3.95 + k * 0.62;
    const p = spine(x);
    const s = 1 - Math.abs(k - 5) * 0.03;
    const tone = shade(BONE, 0.9 + q(k, 1) * 0.12);
    K.turn([p[0] - 0.22, p[1], 0], 'x', [[0, 0], [0.33 * s, 0.01, tone], [0.25 * s, 0.22, shade(tone, 0.92)], [0.33 * s, 0.43, tone], [0, 0.44, tone]], { sides: 7, stuff: SKIN.BONE });
    K.bar([p[0], p[1] + 0.15, 0], [p[0] - 0.12, 7.96 - Math.abs(k - 5) * 0.03, 0], 0.13, 0.3, tone, { up: [1, 0, 0], to: [0.6, 0.62], stuff: SKIN.BONE });
    for (const z of [-1, 1]) K.bar([p[0], p[1], z * 0.2], [p[0] - 0.08, p[1] + 0.12, z * 0.66], 0.22, 0.14, shade(tone, 0.95), { up: UP, to: [0.5, 0.5], stuff: SKIN.BONE });
  }
  // The ribs, each sprung out from the spine and down to the ground, some split, one snapped short.
  for (let k = 0; k < n; k++) {
    const x = -3.55 + k * 1.12;
    const big = 1 - Math.abs(k - 2.6) * 0.035;
    for (const s of [-1, 1]) {
      const lean = (q(k, 3 + s) - 0.5) * 0.24;
      const P = [[x, top - 0.02, s * 0.3], [x - 0.1, top - 0.02, s * 1.2 * big], [x - 0.1 + lean, 5.9, s * 2.36 * big], [x + lean, 4.2, s * 2.96 * big], [x + 0.1 + lean, 2.4, s * 3.0 * big], [x + 0.2 + lean, 0.9, s * 2.62 * big], [x + 0.26 + lean, -0.15, s * 2.24 * big]];
      const short = k === 5 && s === 1;
      const pts = short ? P.slice(0, 4) : P;
      K.line(pts, (t) => (short ? 0.23 - t * 0.05 : 0.24 - t * 0.1), (t, j) => shade(BONE, 0.88 + (j % 2) * 0.05 + (k % 3) * 0.03 - t * 0.06), { sides: 6, stuff: SKIN.BONE });
      if (!short) rubble(K, [x + 0.26 + lean, 0, s * 2.24 * big], 0.26, 3, 0.26, ROCK, k * 3 + s + seed);
    }
  }
  // The skull at the fore end, looking out, and what the giants have hung from it.
  K.in([3.55, 6.3, 0], { yaw: Math.PI / 2, pitch: 0.18, size: 1.42 }, () => skull(K, { s: 1, bone: BONE, horns: 0.9 }));
  K.line(sag([-2.4, 5.96, 2.3], [-2.4, 5.96, -2.3], 0.7, 8), 0.05, ROPE_C, { sides: 4, ends: false });
  sag([-2.4, 5.96, 2.3], [-2.4, 5.96, -2.3], 0.7, 8).slice(1, -1).forEach((p, k) => K.bar(p, [p[0], p[1] - 0.5 - (k % 2) * 0.16, p[2]], 0.12, 0.07, k % 3 === 1 ? 0x9a2c20 : shade(BONE, 0.94), { up: [1, 0, 0], to: [0.5, 0.5], stuff: k % 3 === 1 ? SKIN.LEATHER : SKIN.BONE }));
  // A hide stretched between two of the ribs.
  skins(K, 3, 4, (u, v) => {
    const a = [-0.32 + 1.12 * u - 0.98 + 0.1, 0, 0];
    const y = 6.1 - v * 2.6;
    const z = 2.3 + (6.1 - y) * 0.34 - (6.1 - y) ** 2 * 0.045;
    return [a[0], y + Math.sin(u * Math.PI) * -0.14, z + 0.12 - Math.sin(u * Math.PI) * 0.16];
  }, seed + 8, { out: [0, 0.2, 1], patch: [2, 2], torn: 0.4 });
  return pieces(K);
}
