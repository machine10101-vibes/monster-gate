import { Joiner, SKIN, pieces } from './joinery.js';
import { hash3, mix, shade } from '../engine/voxel.js';

/** A low crib of cut wood over tinder and banked coals: two logs along, two across, charred where they meet the heat. */

const HEAT = [0xbe2509, 0xff5811, 0xff7a1c, 0xffb32e];
const CHAR = 0x1f1614;
const TAU = Math.PI * 2;
const SIDES = 9;
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];

export function fireBed(wood) {
  const [K, G] = [new Joiner(61), new Joiner(61)];
  G.foot = 1;
  G.vary = 0;
  bed(K);
  log(K, G, wood, 0.18, -0.178, 0.137, 0.55, 0.113, 31);
  log(K, G, wood, 0.06, 0.178, 0.141, 0.525, 0.118, 42);
  log(K, G, wood, 1.8, -0.215, 0.328, 0.48, 0.098, 53);
  log(K, G, wood, 1.38, 0.21, 0.325, 0.495, 0.095, 64);
  // Banked coals between the logs, some gone to ash, some white hot.
  for (let k = 0; k < 34; k++) {
    const [a, b, c] = [hash3(k, 1, 1, 65), hash3(k, 2, 1, 65), hash3(k, 3, 1, 65)];
    const r = 0.04 + Math.sqrt(b) * 0.38;
    const size = 0.024 + c * 0.022;
    const p = [Math.cos(a * TAU) * r, Math.max(size * 1.25, 0.062 - r * 0.09 + size * 0.6), Math.sin(a * TAU) * r];
    const live = r < 0.36 && k % 4 !== 2;
    if (live) G.chunk(p, size, HEAT[Math.min(3, Math.floor(c * 2.2 + (0.3 - r) * 7))], { n: 4, seed: k, stuff: SKIN.BARE });
    else K.chunk(p, size, [0x2a201e, 0x473a36, 0x7d6f66][k % 3], { n: 4, seed: k, stuff: SKIN.STONE });
  }
  // Unburnt ends of kindling pushed in under the crib.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + hash3(k, 4, 1, 65) * 0.6;
    const out = 0.4 + hash3(k, 5, 1, 65) * 0.12;
    const d = [Math.cos(a), 0, Math.sin(a)];
    K.rod(add([0, 0.022, 0], d, out), add([0, 0.075, 0], d, 0.12), [0.013, 0.01], mix(wood.barkHi, CHAR, 0.25), { sides: 4, ends: 'a', stuff: SKIN.ROUGH });
  }
  return pieces(K, G);
}

/** The ash, thin and pale at its broken edge, dark and heaped at the middle. */
function bed(K) {
  const n = 18;
  const rim = Array.from({ length: n }, (_, k) => 0.42 + hash3(k, 0, 0, 66) * 0.11);
  const rings = [[1, 0], [0.86, 0.022, 0x8a7b70], [0.62, 0.04, 0x55463f], [0.34, 0.058, 0x2e2422], [0, 0.066, 0x211919]];
  const at = (q, k) => {
    const a = (k / n) * TAU;
    const r = rim[k % n] * rings[q][0];
    return [Math.cos(a) * r, rings[q][1] + (q && q < 4 ? (hash3(k % n, q, 1, 66) - 0.5) * 0.01 : 0), Math.sin(a) * r];
  };
  K.of(SKIN.EARTH);
  for (let q = 1; q < rings.length; q++) for (let k = 0; k < n; k++) {
    if (k % 6 === 0) K.next();
    const c = shade(rings[q][2], 0.86 + hash3(k, q, 2, 66) * 0.28);
    const [a, b, d, e] = [at(q - 1, k), at(q - 1, k + 1), at(q, k + 1), at(q, k)];
    K.face(q === rings.length - 1 ? [a, b, d] : [a, b, d, e], [0, 1, 0], c, { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/** One log lying `turn` round, `side` off the middle and `lift` up, `half` its length: bark in ridges, rings in its cut ends. */
function log(K, G, wood, turn, side, lift, half, r, seed) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const f = [c, 0.035, s];
  const o = [-s * side, lift, c * side];
  const at = (x, q, out = r) => add(add(add(o, f, x), [-s, 0, c], Math.cos(q) * out), [0, 1, 0], Math.sin(q) * out);
  const heat = (x, q) => {
    const p = at(x, q);
    return Math.max(0, Math.min(1, 1.62 - Math.hypot(p[0], p[2]) / 0.33 - (Math.sin(q) > 0.5 && lift > 0.2 ? 0.12 : 0)));
  };
  const spin = hash3(seed, 1, 1, 67) * 0.7;
  const q = (j) => ((j + spin) / SIDES) * TAU;
  const cuts = [-1, -0.84, -0.7, -0.57, -0.44, -0.3, -0.12, 0.08, 0.27, 0.42, 0.55, 0.69, 0.84, 1].map((t, k, all) => (k && k < all.length - 1 ? t + (hash3(k, seed, 2, 67) - 0.5) * 0.06 : t) * half);
  const thick = (k, j) => r * (0.95 + hash3(k >> 2, j % SIDES, seed, 68) * 0.1);
  K.next();
  K.of(SKIN.ROUGH, f);
  for (let j = 0; j < SIDES; j++) {
    const ridge = hash3(j, seed, 3, 67);
    for (let k = 1; k < cuts.length; k++) {
      const [x0, x1] = [cuts[k - 1], cuts[k]];
      const [q0, q1, m] = [q(j), q(j + 1), q(j + 0.5)];
      const hot = heat((x0 + x1) / 2, m) * (0.9 + ridge * 0.2);
      let tone = mix(mix(wood.bark, wood.barkHi, ridge * 0.6 + hash3(j, k, seed, 69) * 0.4), CHAR, hot * 0.94);
      if (hot > 0.55 && Math.sin(m) > 0.3 && hash3(j, k, seed, 70) > 0.55) tone = mix(tone, 0x8a7b70, 0.3);
      const out = [-s * Math.cos(m), Math.sin(m), c * Math.cos(m)];
      K.face([at(x0, q0, thick(k - 1, j)), at(x1, q0, thick(k, j)), at(x1, q1, thick(k, j + 1)), at(x0, q1, thick(k - 1, j + 1))], out, tone, { rims: [ridge > 0.5 ? -1 : 0, 0, 0, 0] });
    }
    // Where the bark has split over the fire, the heart glows through in long cracks.
    const m = q(j + 0.5);
    const out = [-s * Math.cos(m), Math.sin(m), c * Math.cos(m)];
    const mid = Math.cos(Math.PI / SIDES) * r * 1.03 + 0.005;
    for (let i = 0; i < 2; i++) {
      const x = (i - 0.5) * half * 0.5 + (hash3(i, j, seed, 71) - 0.5) * half * 0.5;
      const long = 0.1 + hash3(i, j, seed, 72) * 0.13;
      const hot = Math.min(heat(x, m), heat(x + long, m) + 0.2);
      if (hot < 0.45 || hash3(i, j, seed, 74) > 0.72) continue;
      const line = [0, 0.22, 0.45, 0.7, 1].map((t, n) => [x + long * t, m + (hash3(n, j, seed + i, 73) - 0.5) * 0.36, n % 4 ? 0.03 + hot * 0.05 : 0.004]);
      G.next();
      for (let n = 1; n < line.length; n++) {
        const [[xa, qa, wa], [xb, qb, wb]] = [line[n - 1], line[n]];
        G.face([at(xa, qa - wa, mid), at(xb, qb - wb, mid), at(xb, qb + wb, mid), at(xa, qa + wa, mid)], out, HEAT[n % 3 && hot > 0.7 ? 3 : 1 + (n % 2)]);
      }
    }
  }
  for (const e of [-1, 1]) {
    const d = [f[0] * e, f[1] * e, f[2] * e];
    K.of(SKIN.END, d);
    const x = e * half;
    K.turn(add(o, f, x), d, [[r * 0.97, 0], [r * 0.86, 0.004, shade(wood.barkHi, 0.8)], [r * 0.6, 0.006, wood.cut], [r * 0.54, 0.006, mix(wood.ring, wood.cut, 0.45)], [r * 0.26, 0.006, shade(wood.cut, 0.9)], [0, 0.006, wood.heart]], { sides: SIDES, smooth: false, stuff: SKIN.WOOD });
  }
  K.of();
}
