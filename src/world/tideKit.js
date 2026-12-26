import { carve } from './carveKit.js';
import { both, crust, weed } from './drownedKit.js';
import { horn } from './dragonBones.js';
import { SKIN, along, clamp, cross, go, hash3, limb, mix, noise3, shade, sub, unit } from './formKit.js';

/**
 * What the pieces of the drowned temple share (tideProps.js): its pale stone and green bronze, shapes that melt into one
 * another to be carved out of the stone, and the sea-dragons' heads.
 */

/** Pale stone the sea has had for a thousand years, dark to light; bronze gone green; the gold that never does. */
export const STONE = [0x24363c, 0x3a5258, 0x567076, 0x779094, 0x9fb4b2, 0xc8d4cb, 0xe6ebdf];
export const BRONZE = [0x173630, 0x245248, 0x3a7a6a, 0x5aa48e, 0x90ceb4];
export const GOLD = [0x5a3c10, 0x8a6218, 0xba8a26, 0xe2b440, 0xffe08a];
export const KELP = [0x1a3826, 0x2a5634, 0x44783e];
export const LAMP = [0x22a6d8, 0x6fe2ff, 0xdcfbff];
/** The tone at `t` (0 to 1) along a list of them. */
export const ramp = (P, t) => {
  const u = clamp(t, 0, 1) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(u));
  return mix(P[i], P[i + 1], u - i);
};
export const stone = (t) => ramp(STONE, t);

/** Carved stone at p, facing n: lit from above, blotched, green with the tide's weed below `line`, crusted at it. */
export function worn(p, n, seed, more = 0, line = -1e9) {
  const v = noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3, seed) - 0.5;
  const c = stone(0.5 + n[1] * 0.2 + n[2] * 0.05 + v * 0.36 + more);
  const low = p[1] - line + v * 1.5;
  if (low > 0.3) return c;
  return low > 0 ? mix(c, 0xb9b6a0, 0.4) : mix(c, KELP[v > 0 ? 2 : 1], clamp(0.35 - low * 0.5, 0, 0.72));
}
export const bronze = (t, a = 0, b = 0, seed = 1) => ramp(BRONZE, t + (hash3(a, b, seed, 740) - 0.5) * 0.24);

/* ------------------------------------------------------------ shapes to carve ------------------------------------------------------------ */

/** About how far (x, y, z) is from the face of an egg about c, `r` its half sizes. */
export const egg = ([x0, y0, z0], [a, b, c]) => {
  const m = Math.min(a, b, c);
  return (x, y, z) => (Math.hypot((x - x0) / a, (y - y0) / b, (z - z0) / c) - 1) * m;
};
/** The same for a rod from p (`r0` thick) to q (`r1`). */
export const rod = (p, q, r0, r1 = r0) => {
  const d = sub(q, p);
  const l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
  return (x, y, z) => {
    const t = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2]) / l, 0, 1);
    return Math.hypot(x - p[0] - d[0] * t, y - p[1] - d[1] * t, z - p[2] - d[2] * t) - r0 - (r1 - r0) * t;
  };
};
/** Shapes run together, softened over `k` metres where they meet. */
export const melt = (k, ...S) => (x, y, z) => {
  let v = S[0](x, y, z);
  for (let i = 1; i < S.length; i++) {
    const w = S[i](x, y, z);
    const h = Math.max(k - Math.abs(v - w), 0) / k;
    v = Math.min(v, w) - h * h * k * 0.25;
  }
  return v;
};
/** Where a line from p along d first meets the face of a field, and how it faces there. */
export function meet(field, p, d, far = 6) {
  const f = unit(d);
  let t = 0;
  for (let k = 0; k < 80 && t < far; k++) {
    const v = field(...go(p, f, t));
    if (v < 0.004) break;
    t += Math.max(0.01, v * 0.7);
  }
  const q = go(p, f, t);
  const e = 0.02;
  const n = [0, 1, 2].map((i) => {
    const o = [0, 0, 0];
    o[i] = e;
    return field(q[0] + o[0], q[1] + o[1], q[2] + o[2]) - field(q[0] - o[0], q[1] - o[1], q[2] - o[2]);
  });
  return [q, unit(n)];
}

/* ------------------------------------------------------------ blades and heads ------------------------------------------------------------ */

/** A blade standing on p: `d` the way it points and how long, `e` the way it is wide and half how wide, ridged down its middle. */
export function blade(K, p, d, e, thick, color, { stuff = SKIN.BRASS, tip = shade(color, 1.4) } = {}) {
  K.next();
  const n = unit(cross(d, e));
  const [a, b, m] = [go(p, e, 1), go(p, e, -1), go(p, d, 1)];
  for (const s of [-1, 1]) {
    const r = go(go(p, d, 0.12), n, s * thick);
    K.face([a, m, r], go(n.map((v) => v * s), e, 0.4), mix(color, tip, 0.3), { stuff, tones: [0.9, 1.3, 1] });
    K.face([r, m, b], go(n.map((v) => v * s), e, -0.4), shade(color, 0.86), { stuff, tones: [1, 1.3, 0.8] });
  }
}

/**
 * A sea-dragon's head in stone at `at`, its muzzle toward +z before `turn`: skull, brow, long jaws open by `gape`, teeth,
 * ringed horns `swept` back or standing up, a frill of green bronze behind the jaw and eyes that are lit. About 2.4 m long at size 1.
 */
export function dragonHead(K, G, at, turn, { gape = 1, seed = 1, line = -1e9, step = 0.13, throat = false, swept = 1 } = {}) {
  const drop = 0.08 + gape * 0.14;
  const skull = [egg([0, 0.2, 0.5], [0.56, 0.58, 0.74]), rod([0, 0.22, 0.8], [0, 0.04, 2.06], 0.44, 0.27), egg([0, 0.2, 2.16], [0.25, 0.2, 0.22]), rod([0, 0.34, 0.9], [0, 0.26, 2.0], 0.24, 0.12)];
  for (const s of [-1, 1]) skull.push(rod([s * 0.27, 0.66, 0.5], [s * 0.36, 0.42, 1.36], 0.17, 0.08), egg([s * 0.4, 0.0, 0.5], [0.24, 0.32, 0.36]), egg([s * 0.15, 0.3, 2.14], [0.1, 0.09, 0.14]));
  const jaw = rod([0, -0.34, 0.45], [0, -0.52 - drop, 1.78], 0.31, 0.17);
  const chin = egg([0, -0.56 - drop, 1.84], [0.2, 0.16, 0.18]);
  const head = melt(0.16, ...skull);
  const field = (x, y, z) => Math.min(head(x, y, z), melt(0.14, jaw, chin)(x, y, z), rod([0, -0.02, 0.1], [0, -0.2, 0.62], 0.4, 0.3)(x, y, z));
  both(K, G, at, turn, () => {
    carve(K, field, [-0.95, -1.35, -0.4, 0.95, 1.1, 2.6], {
      step, smooth: 0.72, stuff: SKIN.STONE, seed,
      color: (p, n) => {
        const within = Math.abs(p[0]) < 0.36 && p[2] > 0.5 && p[2] < 1.9 && p[1] < 0.02 && p[1] > -0.6 - drop * (p[2] - 0.4) * 0.8;
        if (within && ((n[1] < -0.5 && p[1] > -0.35) || (n[1] > 0.5 && p[1] < -0.2) || p[2] < 0.75)) return throat && p[2] < 1 ? 0x0c1a20 : mix(0x2a3a44, 0x5a4452, 0.4);
        // Plates down its nose and cheeks, each lit at its lip.
        const row = p[2] * 3.4 + Math.abs(p[0]) * 1.7 - p[1] * 0.8 + (hash3(Math.round(p[0] * 5), Math.round(p[1] * 5), seed, 742) - 0.5) * 0.5;
        const f = row - Math.floor(row);
        return worn(p, n, seed, f * 0.18 - 0.09, line);
      },
    });
    for (const s of [-1, 1]) {
      // The eye under its brow, a dark lid about it.
      K.of(SKIN.STONE).orb([s * 0.4, 0.33, 0.98], [0.13, 0.17, 0.21], STONE[0], { rows: 4, sides: 8 });
      G.orb([s * 0.455, 0.33, 1.02], [0.1, 0.115, 0.15], 0x7ffcff, { rows: 4, sides: 7 });
      G.orb([s * 0.5, 0.35, 1.05], [0.06, 0.06, 0.07], 0xe8ffff, { rows: 3, sides: 6 });
      K.of(SKIN.STONE).orb([s * 0.16, 0.36, 2.27], [0.045, 0.04, 0.05], STONE[0], { rows: 3, sides: 6 });
      horn(K, (t) => [s * (0.3 + t * 0.42 - t * t * 0.1), 0.58 + Math.sin(t * 1.9) * (1.3 - swept * 0.68), 0.34 - t * 1.75 * swept], 0.17, [STONE[2], STONE[6]], { rings: 12, sides: 7, seed: seed + s });
      horn(K, (t) => [s * (0.52 + t * 0.62), 0.18 + t * 0.3 + t * t * 0.1, 0.26 - t * 0.9 * swept], 0.1, [STONE[2], STONE[5]], { rings: 7, sides: 6, seed: seed + s + 5 });
      // Teeth, long at the front, and the lower ones between them.
      for (let i = 0; i < 5; i++) {
        const z = 1.0 + i * 0.245;
        const x = 0.33 - i * 0.034;
        limb(K, along((t) => [s * (x - t * 0.03), -0.09 - t * (0.2 + (i === 4 ? 0.12 : 0)), z + t * 0.03], 2), (t) => 0.052 * (1 - t) + 0.006, STONE[6], { sides: 5, stuff: SKIN.BONE });
        if (i < 4) {
          const y = -0.34 - 0.18 * ((z - 0.45) / 1.33) - drop * ((z - 0.45) / 1.33) + 0.2 - i * 0.02;
          limb(K, along((t) => [s * (0.2 - i * 0.02 + t * 0.02), y - 0.02 + t * 0.2, z + 0.12], 2), (t) => 0.042 * (1 - t) + 0.005, STONE[5], { sides: 5, stuff: SKIN.BONE });
        }
      }
      // The frill behind the jaw: spines, and the web hung between them.
      const spine = [[0.62, 0.62], [0.2, 0.86], [-0.24, 0.84], [-0.62, 0.62]].map(([y, l]) => [[s * 0.5, y * 0.42 - 0.02, 0.2], [s * (0.5 + l * (1.05 - swept * 0.27)), y * 1.05 - 0.05, 0.2 - l * 0.86 * swept]]);
      spine.forEach(([a, b], k) => {
        K.line([a, b], (t) => 0.045 * (1 - t * 0.7), BRONZE[3], { sides: 5, stuff: SKIN.BRASS });
        if (!k) return;
        const [c, d] = spine[k - 1];
        const web = [a, go(a, sub(b, a), 0.9), go(go(a, sub(b, a), 0.36), sub(go(c, sub(d, c), 0.36), go(a, sub(b, a), 0.36)), 0.5), go(c, sub(d, c), 0.9), c];
        web[2] = go(go(web[1], sub(web[3], web[1]), 0.5), sub(a, b), 0.26);
        const n = [s * 0.75, 0, 0.66];
        for (const e of [1, -1]) K.face(web, n.map((v) => v * e), e > 0 ? BRONZE[2] : BRONZE[1], { stuff: SKIN.BRASS, tones: [0.7, 1.35, 1.2, 1.35, 0.7] });
      });
    }
    // Blades down its brow and nose.
    for (let i = 0; i < 4; i++) blade(K, [0, 0.72 - i * 0.075, 0.1 + i * 0.36], [0, 0.42 - i * 0.07, -0.34], [0, 0, 0.13], 0.04, BRONZE[2]);
  });
}

/** Weed and barnacles where the tide stands on the round of something: about c, `r` thick, between y0 and y1. */
export function tideline(K, c, r, y0, y1, seed, { weeds = 5, shells = 10, len = 0.7, from = 0, turn = Math.PI * 2 } = {}) {
  for (let k = 0; k < weeds; k++) {
    const q = from + ((k + hash3(k, 1, seed, 741) * 0.7) / weeds) * turn;
    const out = [Math.cos(q), 0, Math.sin(q)];
    weed(K, [c[0] + out[0] * r, c[1] + y0 + (y1 - y0) * hash3(k, 2, seed, 741), c[2] + out[2] * r], { n: 4, len: len * (0.7 + hash3(k, 3, seed, 741) * 0.6), w: 0.1, wide: 0.42, side: [-out[2], 0, out[0]], out, seed: seed * 11 + k });
  }
  if (shells) crust(K, (a, b) => {
    const q = from + a * turn;
    return [[c[0] + Math.cos(q) * r * 0.97, c[1] + y0 - 0.3 + (y1 - y0 + 0.4) * b, c[2] + Math.sin(q) * r * 0.97], [Math.cos(q), 0.1, Math.sin(q)]];
  }, shells, 0.06, seed);
}
