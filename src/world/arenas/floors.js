import { fbm, hash2 } from '../../engine/voxel.js';
import { crestOf } from './crests.js';
import { field } from './floor.js';
import { blend, clamp, dim, lean, plates, rgb, TAU, worn } from './paint.js';

/**
 * The five floors, pixel by pixel. Each is a function of its arena that measures what it needs once and gives back
 * `at`, asked for every pixel: { c: colour, e: its own light if it has any, h: how high it stands, in metres, soft: true
 * where a boot would leave a print }, and `marks`, single things laid over it (see src/world/arenas/floor.js).
 */

const ringAt = (d, at, wide) => Math.abs(d - at) < wide / 2;
/** Which of `n` parts of a circle this is, and how far through it. */
const partOf = (a, n, turn = 0) => { const k = (a / TAU) * n + turn + n * 2; const i = Math.floor(k); return [i % n, k - i]; };
/** Metres to the nearer side of that part, at distance d. */
const sideOf = (f, d, n) => (Math.min(f, 1 - f) * d * TAU) / n;
const rayAt = (a, d, n, wide, turn = 0) => sideOf(partOf(a, n, turn)[1], d, n) < wide / 2;
/** Grass a pixel wide and a few high, dark at the root and bright at the tip. */
function blades(px, pz, seed) {
  const long = 4 + Math.floor(hash2(px, Math.floor(pz / 9), seed) * 5);
  const t = (((pz + Math.floor(hash2(px, 1, seed) * 9)) % long) + long) % long / long;
  return 0.74 + (1 - t) * 0.44 * (0.6 + hash2(px, pz >> 2, seed + 1) * 0.6);
}

const CRIMSON = rgb(0xb5342a);
const AZURE = rgb(0x2f66c4);
const GOLD = rgb(0xe0b04a);
const teamOf = (z) => (z > 0 ? CRIMSON : AZURE);

/** A key pattern running along a band: `u` cells along it, `v` cells up. */
const KEY = ['########', '.......#', '.#####.#', '.#...#.#', '.#.###.#', '.#.....#', '.#######'];
const keyAt = (u, v) => v >= 0 && v < 7 && KEY[Math.floor(v)][((Math.floor(u) % 8) + 8) % 8] === '#';

/** Prints of boots along a curve, left and right in turn. `curve(t)` gives [x, z] in metres for t from 0 to 1. */
function prints(curve, steps, look) {
  const out = [];
  for (let k = 0; k < steps; k++) {
    const [x, z] = curve(k / steps);
    const [x1, z1] = curve((k + 0.5) / steps);
    const a = Math.atan2(z1 - z, x1 - x);
    const s = (k % 2 ? 1 : -1) * 0.15;
    out.push({ x: x - Math.sin(a) * s, z: z + Math.cos(a) * s, a, l: 0.17, w: 0.075, h: -0.016, ...look });
    out.push({ x: x - Math.sin(a) * s - Math.cos(a) * 0.17, z: z + Math.cos(a) * s - Math.sin(a) * 0.17, a, l: 0.07, w: 0.065, h: -0.014, ...look });
  }
  return out;
}
const soft = (p) => p.soft;
/** The ways fighters walk: in from each gate, round the middle, and across it. Turned half way for the other team. */
const WAYS = [
  [(t) => [Math.sin(t * 5) * 1.1 + 0.6, 14.2 - t * 8], 15],
  [(t) => { const a = 1.2 + t * 2.1; const d = 9.6 + Math.sin(t * 7) * 0.7; return [Math.cos(a) * d, Math.sin(a) * d]; }, 30],
  [(t) => { const a = -0.5 + t * 1.5; const d = 14.4 - t * 3.2; return [Math.cos(a) * d, Math.sin(a) * d]; }, 24],
];
const walked = (look) => WAYS.flatMap(([curve, n]) => [...prints(curve, n, look), ...prints((t) => curve(t).map((v) => -v), n, look)]);
/** `n` things strewn between two circles, `make(k, h)` giving each its look; h(q) is a number of its own from 0 to 1. */
const strewn = (n, from, to, seed, make) => Array.from({ length: n }, (_, k) => {
  const h = (q) => hash2(k, q, seed);
  const a = h(91) * TAU;
  const d = Math.sqrt(from * from + h(92) * (to * to - from * from));
  return { x: Math.cos(a) * d, z: Math.sin(a) * d, a: h(93) * TAU, h: 0, k: 1, ...make(k, h) };
});

/**
 * What every floor has: the walk of slabs under the wall, each team's colours laid before its own gate with its beast on
 * them, and the line it is called to. `cover(p, out)` may lay sand, snow or grass back over any of it.
 */
function paving(p, out, { slab, joint, cover }) {
  const { x, z, d, a } = p;
  let r = out;
  if (d > 17.9) {
    const outer = d > 18.72;
    const [d0, d1, n] = outer ? [18.72, 20.4, 52] : [18.0, 18.72, 72];
    const [i, f] = partOf(a, n, outer ? 0.5 : 0);
    const edge = d < 18 ? 0 : Math.min(sideOf(f, d, n), d - d0, d1 - d);
    const id = hash2(i, outer ? 1 : 0, 14);
    const crack = id > 0.72 && Math.abs((f - 0.5) * 1.6 + (d - (d0 + d1) / 2) * (id - 0.86) * 8 + Math.sin(d * 17) * 0.05) < 0.03;
    r = edge < 0.035 || crack
      ? { c: rgb(joint), h: 0 }
      : { c: dim(rgb(slab), 0.88 + id * 0.2), h: worn(edge - 0.03, 0.09, 0.03) + lean(f, d - d0, id, 0.12) };
  }
  const off = Math.abs(x);
  const far = Math.abs(z);
  if (far > 14.96 && off < 1.95 && d < 19.8) {
    const t = teamOf(z);
    const [u, v] = [(z > 0 ? x : -x) / 1.2, -(far - 16.75) / 1.2];
    const m = Math.hypot(u, v);
    const h = off > 1.62 || far < 15.2 ? worn(Math.min(1.95 - off, off - 1.62 + (far < 15.2 ? 9 : 0), far - 14.96), 0.07, 0.03) : 0;
    let c;
    let up = h;
    if (off > 1.62 || far < 15.2) c = Math.abs(((far * 3.2 + (far < 15.2 ? off * 3.2 : 0)) % 1) - 0.5) < 0.12 ? rgb(0x8a6424) : GOLD;
    else if (off > 1.5) c = dim(t, 0.5);
    else if (m < 1.12) {
      const mark = m < 0.94 ? crestOf(z > 0)(u, v) : 0;
      c = m > 1.0 ? GOLD : mark === 1 ? rgb(0xf2cc6a) : mark === 2 ? rgb(0xc08c30) : mark === 3 ? dim(t, 0.42) : m > 0.94 ? dim(t, 0.4) : dim(t, 0.86);
      up = m > 1.0 ? 0.02 : mark === 1 ? 0.022 : mark === 2 ? 0.012 : 0;
    } else {
      // Tiles laid on the slant, two shades of the team's colour, chevrons in gold pointing the way in.
      const [q, w] = [(off + far) * 2.1, (off - far) * 2.1 + 90];
      c = dim(t, (Math.floor(q) + Math.floor(w)) % 2 ? 1.06 : 0.86);
      if (Math.min(q % 1, w % 1) < 0.07) c = dim(t, 0.6);
      const chev = Math.abs(((far - 15) % 0.9) - 0.2 - off * 0.45);
      if (far > 18 && off < 1.3 && chev < 0.09) c = rgb(0xf2cc6a);
    }
    r = { c, h: up };
  } else if (ringAt(d, 14.9, 0.5) && far > 12.2 && off > 1.95) {
    const e = Math.abs(d - 14.9);
    r = { c: e < 0.1 ? dim(teamOf(z), 1.05) : e < 0.13 ? rgb(0x6a4a1a) : rgb(0xd9a93e), h: worn(0.25 - e, 0.06, 0.025) };
  }
  return cover?.(p, r) || r;
}

/* ---------------------------------------------------- the Grand Coliseum: raked sand round a sun of marble ---------------------------------------------------- */

export function grand() {
  const patch = field((x, z) => fbm(x * 0.22 + 9, z * 0.22, 6, 3), 2);
  const churn = field((x, z) => fbm(x * 0.8, z * 0.8, 8, 3));
  const warp = field((x, z) => fbm(x * 0.35, z * 0.35, 5, 2) * 7, 2);
  const lift = field((x, z) => fbm(x * 0.55 + 3, z * 0.55, 4, 3) * 0.16);
  const sand = ({ x, z, d, stand, px, pz }) => {
    const old = patch(x, z);
    const trod = churn(x, z);
    let c = blend(rgb(0xe4bd76), rgb(0xc6954f), old * 1.5 - 0.3);
    // Raked in long arcs before the games, and trodden out since.
    const raked = clamp((0.6 - trod) * 6);
    const line = Math.sin(d * 13 + warp(x, z));
    if (hash2(px, pz, 3) > 0.988) c = hash2(px, pz, 4) > 0.5 ? rgb(0xf8e6b8) : rgb(0xa27c46);
    return { c: dim(c, 1 - (1 - raked) * 0.07 + line * 0.035 * raked), h: line * 0.011 * raked + lift(x, z) + 0.09 * Math.exp(-Math.max(0, stand) / 0.22), soft: true };
  };
  const drift = (p) => (p.d - 19.1) * 0.5 + churn(p.x + 7, p.z) * 1.3 - 0.62;
  const at = (p) => {
    const { x, z, d, a } = p;
    let out;
    if (d < 5.2) {
      // The sun the Champion stands on: rays of gold and team colours let into marble, a key pattern running round it.
      const row = Math.floor(d / 0.62);
      const [i, f] = partOf(a, 12 + row * 4, row * 0.5);
      const edge = Math.min(sideOf(f, d, 12 + row * 4), d - row * 0.62, (row + 1) * 0.62 - d);
      const id = hash2(i, row, 9);
      const vein = Math.abs(fbm(x * 1.7 + id * 40, z * 1.7, 10, 2) - 0.5) < 0.018;
      out = edge < 0.022 ? { c: rgb(0xa8987a), h: 0 } : { c: dim(vein ? rgb(0xc9c0b0) : blend(rgb(0xf2ecde), rgb(0xd8cfba), id), 1), h: worn(edge, 0.06, 0.016) + lean(x, z, id, 0.03) };
      if (d < 4.24) {
        const long = 1 - (d - 1.7) / 2.4;
        const [, r1] = partOf(a, 12, 0.5);
        const [, r2] = partOf(a, 12);
        const e1 = 0.8 * long - Math.abs(r1 - 0.5) * d * (TAU / 12);
        const e2 = 0.4 * (1 - (d - 1.7) / 2.0) - Math.abs(r2 - 0.5) * d * (TAU / 12);
        if (e1 > 0 && d > 1.8) out = { c: e1 < 0.05 ? rgb(0x9a7226) : Math.abs(r1 - 0.5) < 0.012 ? rgb(0xfbe49a) : r1 > 0.5 ? rgb(0xe2b54c) : rgb(0xc8952f), h: worn(e1, 0.12, 0.03) };
        else if (e2 > 0) out = { c: e2 < 0.045 ? rgb(0xf0ce74) : dim(teamOf(z), r2 > 0.5 ? 1.08 : 0.82), h: worn(e2, 0.05, 0.012) };
      } else {
        const v = (4.96 - d) / 0.082;
        const [, k] = partOf(a, 46);
        out = d > 4.96 || d < 4.38
          ? { c: d > 5.1 ? rgb(0x8a6a34) : rgb(0xd9a93e), h: worn(Math.min(5.2 - d, d < 4.38 ? d - 4.24 : 9), 0.05, 0.022) }
          : keyAt(k * 8, v) ? { c: rgb(0xf0cc6c), h: 0.012 } : { c: rgb(0x274a7c), h: 0 };
      }
      // Sand has got in over the edge of it.
      if (d > 3.4 && churn(x, z) * 1.25 + (d - 5.2) * 0.42 > 0.7) out = sand(p);
    } else if (ringAt(d, 12.6, 0.72) && churn(x + 20, z) < 0.6) {
      // An older ring, waves in black and white stone, showing where the sand has worn thin.
      const e = 0.36 - Math.abs(d - 12.6);
      const [, k] = partOf(a, 64);
      const wave = Math.sin(k * TAU) * 0.1;
      const chip = hash2(Math.floor(a * d * 8), Math.floor(d * 8), 11);
      out = e < 0.09 ? { c: rgb(0xe9dfc8), h: 0.02 } : { c: dim(d - 12.6 > wave ? rgb(0xefe6d2) : rgb(0x5f4a34), 0.86 + chip * 0.2), h: chip * 0.006 };
      if (churn(x + 20, z) > 0.57) out = { ...sand(p), h: 0.05 + churn(x + 20, z) * 0.1 };
    } else out = sand(p);
    return paving(p, out, { slab: 0xdcc79a, joint: 0x8f7344, cover: (q, r) => (q.d > 17.6 && drift(q) > 0 ? { ...sand(q), h: lift(q.x, q.z) + Math.min(0.12, drift(q) * 0.5) } : r) });
  };
  const PETAL = [rgb(0xc8323a), rgb(0xe8606a), rgb(0xf4ead8)];
  const marks = [
    ...walked({ c: rgb(0xb08646), k: 0.35, on: soft }),
    // The ruts of the chariots that opened the day.
    ...[15.7, 16.5].flatMap((d) => Array.from({ length: 150 }, (_, k) => { const a = (k / 150) * TAU; return { x: Math.cos(a) * (d + Math.sin(a * 3) * 0.2), z: Math.sin(a) * (d + Math.sin(a * 3) * 0.2), a: a + TAU / 4, l: 0.36, w: 0.09, h: -0.014, c: rgb(0xb58a4a), k: 0.4, on: soft }; })),
    ...strewn(170, 5.4, 18.6, 21, (k, h) => { const s = 0.05 + h(1) * 0.07; return { l: s * 1.3, w: s, h: 0.03 + s * 0.3, c: [rgb(0xb89a68), rgb(0x9c8050), rgb(0xe4d2a4)][k % 3], on: soft }; }),
    // Flowers thrown in from the stands.
    ...strewn(260, 13.4, 19.3, 22, (k, h) => ({ l: 0.09, w: 0.05, h: 0.012, c: PETAL[Math.floor(h(1) * 3)] })),
  ];
  return { at, marks };
}

/* ---------------------------------------------------- the Molten Crucible: cooled rock, iron over the fire ---------------------------------------------------- */

export function crucible() {
  const rough = field((x, z) => fbm(x * 1.3, z * 1.3, 42, 3) * 0.12);
  const warm = field((x, z) => Math.max(0, fbm(x * 0.2, z * 0.2, 43, 2) - 0.58) * 5, 2);
  const flow = field((x, z) => fbm(x * 0.4, z * 0.4, 46, 2) * 9, 2);
  const ash = field((x, z) => fbm(x * 0.6 + 5, z * 0.6, 47, 3));
  const rivet = (u, v) => Math.hypot(u, v) < 0.055;
  /** Plate of tread iron: raised lozenges, turn about. */
  const tread = (x, z) => { const [u, v] = [x * 5, z * 5]; const s = (Math.floor(u) + Math.floor(v)) & 1; const [f, g] = [(u - Math.floor(u)) - 0.5, (v - Math.floor(v)) - 0.5]; return Math.abs(s ? f + g : f - g) < 0.17 && Math.abs(s ? f - g : f + g) < 0.62; };
  const at = (p) => {
    const { x, z, d, a, pit, px, pz } = p;
    let out;
    const [edge, id, ox, oz] = plates(x, z, 1.35, 41);
    const heat = Math.max(0, 1 - Math.abs(pit) / 2.6) + warm(x, z);
    // Rock that ran and stopped: slabs of it, each with the ropes it cooled in.
    const rope = Math.sin(ox * 9 + oz * 4 * (id - 0.5) + flow(x, z) * 1.6) * clamp((id - 0.35) * 3);
    if (edge < 0.075) {
      const k = clamp(heat);
      out = k > 0.22 ? { c: rgb(0x1c0c08), e: blend(rgb(0x3a0a02), edge < 0.035 ? rgb(0xffa030) : rgb(0xe85a0c), k * (0.55 + hash2(px, pz, 44) * 0.45)), h: -0.02 } : { c: rgb(0x100e12), h: -0.02 };
    } else {
      out = { c: dim(blend(rgb(0x504a52), rgb(0x302d35), id), 0.98 + rope * 0.05), h: worn(edge - 0.06, 0.12, 0.045) + rough(x, z) + rope * 0.008 + lean(ox, oz, id, 0.09) };
      if (heat > 0.5 && edge < 0.17) out.c = blend(out.c, rgb(0x7a2c14), (heat - 0.5) * 0.8);
      if (ash(x, z) > 0.62) { out.c = blend(out.c, rgb(0x8c8482), clamp((ash(x, z) - 0.62) * 7)); out.soft = true; }
      if (hash2(px, pz, 48) > 0.9988) out.e = [255, 130, 30];
    }
    // Iron walks laid out from the bridges to the wall, and round the ring of fire.
    const lane = Math.min(Math.abs(x), Math.abs(z));
    const along = Math.max(Math.abs(x), Math.abs(z));
    if (lane < 1.15 && d > 7.9 && d < 17.9 && pit > 0.62) {
      const k = (along - 7.9) / 1.7;
      const e = Math.min(1.15 - lane, (k - Math.floor(k)) * 1.7, (1 - k + Math.floor(k)) * 1.7);
      const bolt = rivet(lane - 0.96, Math.min((k - Math.floor(k)), 1 - (k - Math.floor(k))) * 1.7 - 0.17) || rivet(lane - 0.96, (k - Math.floor(k) - 0.5) * 1.7);
      out = e < 0.03 ? { c: rgb(0x0f0d10), h: 0 } : { c: bolt ? rgb(0x9a9ca6) : lane > 0.8 ? rgb(0x47444c) : tread(x, z) ? rgb(0x7c7a84) : rgb(0x55525b), h: worn(e, 0.05, 0.03) + (bolt ? 0.03 : lane > 0.8 ? 0.008 : tread(x, z) ? 0.012 : 0) };
      if (ash(x + 9, z) > 0.56) out.c = blend(out.c, rgb(0x6a4030), 0.45);
    }
    if (pit < 0.62) {
      // The kerb of the fire: iron, bolted down, painted for the careful.
      const [, f] = partOf(a, 72, d * 0.6);
      const [, g] = partOf(a, 36);
      const bolt = rivet(pit - 0.55, sideOf(g, d, 36));
      out = pit < 0.12 ? { c: rgb(0x2a1a16), e: [130, 40, 8], h: 0 }
        : pit < 0.46 ? { c: f < 0.5 ? rgb(0xc88f2c) : rgb(0x2c292e), h: worn(Math.min(pit - 0.1, 0.48 - pit), 0.07, 0.04) }
          : { c: bolt ? rgb(0xa4a6b0) : rgb(0x3f3c44), h: worn(0.62 - pit, 0.05, 0.02) + (bolt ? 0.03 : 0) };
      if (hash2(px >> 1, pz >> 1, 49) > 0.86 && pit > 0.12) out.c = dim(out.c, 0.72);
    } else if (d > 5 && d < 8.3) {
      // The bridges: heavy grating, and the light of it coming up between the bars.
      const [u, v] = [((px % 6) + 6) % 6, ((pz % 6) + 6) % 6];
      const bar = u < 2 || v < 2;
      out = bar ? { c: u < 2 && v < 2 ? rgb(0x85838e) : rgb(0x67646e), h: (u < 2 && v < 2 ? 0.03 : 0.02) } : { c: rgb(0x241a1a), e: v > 3 ? [170, 62, 10] : [112, 30, 5], h: 0 };
    }
    if (d < 5) {
      // The master smith's own floor: a great cogged wheel of iron, and the sign of the forge let into it in gold and fire.
      const [i, f] = partOf(a, 24);
      const row = d < 3.05 ? 0 : 1;
      const seam = Math.min(sideOf(f, d, 24), Math.abs(d - 3.05));
      out = seam < 0.03 ? { c: rgb(0x141216), h: 0 } : { c: dim(blend(rgb(0x5d5a64), rgb(0x45424a), hash2(i, row, 45)), 0.97 + hash2(px, pz >> 2, 50) * 0.08), h: worn(seam, 0.05, 0.02) };
      const cog = 4.62 + (Math.abs(f - 0.5) < 0.27 ? 0.24 : 0);
      if (d > cog) out = { c: rgb(0x1a171b), h: -0.03, e: d > cog + 0.06 && d < 4.96 ? [96, 26, 6] : null };
      else if (d > 4.26) out = { c: rivet(d - 4.44, sideOf(partOf(a, 24, 0.5)[1], d, 24)) ? rgb(0xf0ce74) : rgb(0x6f6c77), h: worn(Math.min(cog - d, d - 4.26), 0.05, 0.035) };
      // Six tongues of flame round the anvil.
      const w = Math.abs(partOf(a, 6, 0.5)[1] - 0.5) * d * (TAU / 6);
      const t = (d - 2.2) / 1.95;
      if (t > 0 && t < 1) {
        const tongue = 0.62 * Math.sin((0.2 + t * 0.8) * Math.PI) ** 0.8 - w;
        if (tongue > 0) out = tongue < 0.07 ? { c: rgb(0xe8b24a), h: 0.03 } : tongue < 0.17 ? { c: rgb(0x1e1512), h: 0 } : { c: rgb(0xe8862a), e: blend([255, 190, 80], [190, 50, 8], t * 1.2), h: 0 };
      }
      if (ringAt(d, 2.05, 0.16)) out = { c: rgb(0xe8b24a), h: 0.02 };
    }
    return paving(p, out, { slab: 0x56515a, joint: 0x121014, cover: (q, r) => (q.d > 18.7 && ash(q.x, q.z) + (q.d - 19.4) * 0.3 > 0.56 ? { c: dim(blend(rgb(0x5c5654), rgb(0x8c8482), ash(q.x * 1.3, q.z)), 0.94 + hash2(q.px, q.pz, 51) * 0.1), h: ash(q.x, q.z) * 0.25, soft: true } : r) });
  };
  const marks = [
    ...strewn(230, 8.4, 19, 23, (k, h) => { const s = 0.05 + h(1) * 0.09; return { l: s * 1.4, w: s, h: 0.03 + s * 0.4, c: [rgb(0x2a272e), rgb(0x5a545c), rgb(0x3c3840)][k % 3] }; }),
    ...walked({ c: rgb(0x4c4644), k: 0.55, on: soft }),
  ];
  return { at, marks };
}

/* ---------------------------------------------------- Frostfang Rink: black ice, and what is under it ---------------------------------------------------- */

export function frostfang() {
  const deep = field((x, z) => fbm(x * 0.12 + 3, z * 0.12, 51, 3), 2);
  const bend = field((x, z) => fbm(x * 0.3, z * 0.3, 52, 2) * 2, 2);
  const hair = field((x, z) => fbm(x * 0.55, z * 0.55, 54, 3), 8);
  const heap = field((x, z) => fbm(x * 0.6, z * 0.6, 57, 3));
  const wind = field((x, z) => fbm(x * 0.35, z * 0.9, 58, 2) * 6, 2);
  const snow = ({ x, z, px, pz }, deepness) => ({
    c: dim(blend(rgb(0xe6eff9), rgb(0xbfd4ea), heap(x + 11, z) * 1.6 - 0.4), hash2(px, pz, 59) > 0.985 ? 1.08 : 1),
    h: Math.min(0.24, deepness * 0.42) + Math.sin(z * 9 + x * 3 + wind(x, z)) * 0.008 + heap(x, z) * 0.1,
    soft: true,
  });
  const drift = ({ x, z, d, stand }) => Math.max(1 - stand / 0.95, (d - 16.4) / 1.7) + (heap(x, z) - 0.5) * 1.25;
  /** Something very long lies under the ice, and has for an age: its spine, its ribs, its skull. Half the ring each. */
  const beast = (a, d) => {
    const t = ((a + TAU + 0.35) % Math.PI) / Math.PI;
    const run = 9.2 + Math.sin(t * 9) * 0.9;
    const off = d - run;
    if (t < 0.06 || t > 0.94) return 0;
    if (t < 0.15) { const w = 0.62 * Math.sin(((t - 0.05) / 0.1) * Math.PI * 0.8); return Math.abs(off) < w ? (Math.abs(off + 0.16) < 0.12 && t > 0.095 && t < 0.112 ? 0 : 1) : 0; }
    const size = 1 - (t - 0.15) / 0.8;
    const [, f] = partOf(a, 104);
    if (Math.abs(off) < 0.1 + size * 0.1) return f > 0.16 ? 1 : 0.4;
    const rib = Math.abs(off) < 0.3 + size * 1.25 && t > 0.2 && t < 0.8;
    const lag = (f + Math.abs(off) * 0.55) % 1;
    return rib && lag < 0.24 ? 0.8 : 0;
  };
  const at = (p) => {
    const { x, z, d, a, pit } = p;
    const w = deep(x, z);
    let c = blend(rgb(0x2f78b2), rgb(0x8ecbea), w * 1.7 - 0.36);
    let h = 0;
    const [edge, id] = plates(x + bend(x, z), z, 4.6, 53);
    c = dim(c, 0.93 + id * 0.13);
    const under = d > 6 && d < 13 ? beast(a, d) : 0;
    if (under) c = blend(c, rgb(0x1c4f80), 0.46 * under);
    // Great cracks healed white, their sides going down into the dark; then the hairlines.
    if (edge < 0.05) { c = rgb(0xf6fcff); h = 0.02; }
    else if (edge < 0.28) c = blend(rgb(0xd6f0fc), c, clamp((edge - 0.04) * 4.4) * 0.75 + 0.2);
    const line = Math.abs(hair(x, z) - 0.5);
    if (line < 0.008) c = blend(c, rgb(0xffffff), 0.7);
    else if (line < 0.03) c = blend(c, rgb(0xd0ecfa), 0.25);
    // The rink's painted rings, a dashed line half way, a wolf's track in the middle of it all.
    const paint = (hex, k = 0.86) => { c = blend(c, rgb(hex), k); };
    if (ringAt(d, 4.75, 0.34)) paint(0x1d4b92);
    else if (ringAt(d, 5.12, 0.1) || ringAt(d, 4.38, 0.1)) paint(0xf2f8ff);
    if (ringAt(d, 12.6, 0.3)) paint(partOf(a, 60)[1] < 0.55 ? 0x1d4b92 : 0xf2f8ff, 0.8);
    if (Math.abs(z) < 0.2 && d > 5.3 && d < 17.8) paint(Math.abs(z) > 0.14 ? 0xf2f8ff : 0xb8342e);
    if (d < 4.3 && d > 1.9) {
      const [, f] = partOf(a, 8, 0.5);
      const u = Math.abs(f - 0.5) * d * (TAU / 8);
      const t = (d - 2.15) / 1.95;
      if (t > 0 && t < 1 && u < 0.36 * Math.sin((0.12 + t * 0.88) * Math.PI)) paint(u < 0.07 ? 0x9fd6f4 : 0x2560ae, 0.9);
    }
    if (pit < 0.62) {
      // Rotten at the edge of the open water: broken plates of it tilted up, white where they snapped.
      const [e, n, qx, qz] = plates(x, z, 0.5, 60);
      c = pit < 0.09 || e < 0.05 ? rgb(0xffffff) : blend(rgb(0xe4f6ff), rgb(0x9ad4ee), n);
      h = 0.05 + lean(qx, qz, n, 0.7);
    }
    // Somebody sweeps the way in.
    const lying = Math.abs(x) < 2.1 && Math.abs(z) > 14 && d < 18.6 ? 0 : drift(p);
    const out = lying > 0.3 ? snow(p, lying - 0.3) : { c, h };
    return paving(p, out, { slab: 0xcfe4f4, joint: 0x7fa8c8, cover: (q, r) => (q.d > (Math.abs(q.x) < 2.1 && Math.abs(q.z) > 14 ? 18.6 : 17.2) && drift(q) > 0.62 ? snow(q, drift(q) - 0.62) : r) });
  };
  const white = rgb(0xf4fbff);
  const hard = (q) => !q.soft;
  const cuts = [];
  for (let k = 0; k < 26; k++) {
    // Skates: long curves, two blades to each.
    const [cx, cz, r, a0] = [(hash2(k, 1, 24) - 0.5) * 20, (hash2(k, 2, 24) - 0.5) * 20, 1.6 + hash2(k, 3, 24) * 5, hash2(k, 4, 24) * TAU];
    for (let q = 0; q < 16; q++) for (const s of [0, 0.13]) { const a = a0 + q * (0.34 / r); cuts.push({ x: cx + Math.cos(a) * (r + s), z: cz + Math.sin(a) * (r + s), a: a + TAU / 4, l: 0.2, w: 0.036, h: 0, c: white, k: 0.62, on: hard }); }
  }
  const marks = [
    ...cuts,
    // Breath of the lake, caught rising: stacks of white coins.
    ...strewn(90, 5.6, 16.4, 25, () => ({})).flatMap((m, k) => Array.from({ length: 3 + (k % 4) }, (_, q) => ({ ...m, x: m.x + q * 0.07, z: m.z - q * 0.09, l: 0.05 + hash2(k, q, 26) * 0.11, w: 0.04 + hash2(k, q, 27) * 0.09, c: white, k: 0.34 + q * 0.07, on: hard }))),
    ...walked({ c: rgb(0xb4cfe6), k: 0.6, on: soft }),
  ];
  return { at, marks };
}

/* ---------------------------------------------------- the Verdant Ruins: a temple floor the jungle has nearly finished with ---------------------------------------------------- */

/** Signs cut in some of the flags, on a grid of seven: a spiral, an eye, a snake, a hand of dots. */
const GLYPHS = [
  ['#######', '#.....#', '#.###.#', '#.#.#.#', '#.#...#', '#.#####', '#......'],
  ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  ['##...##', '.#...#.', '.##.##.', '..#.#..', '.##.##.', '.#...#.', '##...##'],
  ['#.#.#.#', '.......', '#######', '#.....#', '#.###.#', '#.....#', '#######'],
];

export function verdant() {
  const wild = field((x, z) => fbm(x * 0.28 + 4, z * 0.28, 61, 3));
  const tone = field((x, z) => fbm(x * 0.9, z * 0.9, 63, 2));
  const pits = field((x, z) => fbm(x * 2.2, z * 2.2, 65, 2) * 0.05, 8);
  const lost = field((x, z) => fbm(x * 0.7, z * 0.7, 69, 2));
  const grass = ({ x, z, px, pz }, k = 1) => ({ c: dim(blend(rgb(0x3f8034), rgb(0x86ba4e), tone(x, z) * 1.6 - 0.3), blades(px, pz, 64) * k), h: 0.05 + tone(x, z) * 0.12, soft: true });
  const green = ({ x, z, d, stand }) => wild(x, z) + Math.max(0, 0.32 - stand * 0.3) + Math.max(0, (d - 16.4) * 0.12);
  const at = (p) => {
    const { x, z, d, a, pit, px, pz } = p;
    // Flags laid square, some split, some sunk, moss along every joint.
    const size = 1.3;
    const row = Math.floor(z / size + 40);
    const u = x / size + 40 + (row % 2) * 0.5;
    const i = Math.floor(u);
    const [f, g] = [(u - i) * size, (z / size + 40 - row) * size];
    const id = hash2(i, row, 62);
    const split = id > 0.62 ? Math.abs((f - size / 2) * (id - 0.5) * 3 + (g - size / 2) + Math.sin(f * 7) * 0.05) : 9;
    const edge = Math.min(f, size - f, g, size - g, split + 0.02);
    let out;
    const moss = hash2(px >> 1, pz >> 1, 66);
    if (edge < 0.05 + moss * 0.05) out = moss > 0.3 ? { ...grass(p, 0.82), h: 0.012 } : { c: rgb(0x4c4a34), h: 0 };
    else {
      out = { c: dim(blend(rgb(0x98a388), rgb(0x76816c), id), 0.97 + hash2(px, pz, 65) * 0.06), h: worn(edge - 0.05, 0.1, 0.035) + pits(x, z) + lean(f - 0.6, g - 0.6, id, 0.11) };
      const sign = GLYPHS[Math.floor(hash2(i, row, 74) * 14)];
      const [gu, gv] = [Math.floor((f - 0.3) / 0.1), Math.floor((g - 0.3) / 0.1)];
      if (sign && gu >= 0 && gu < 7 && gv >= 0 && gv < 7 && sign[gv][gu] === '#') { out.c = dim(out.c, 0.66); out.h -= 0.022; }
      if (moss > 0.55 && hash2(Math.floor(x * 1.5), Math.floor(z * 1.5), 67) > 0.76) out.c = blend(out.c, rgb(0x5d8a3e), 0.65);
    }
    // What is left of a floor of jade and gold: petals of it round the tree, a border of steps.
    if (d < 6.3 && d > 1.4 && lost(x, z) > 0.42) {
      const chip = 0.94 + hash2(px >> 1, pz >> 1, 70) * 0.12;
      let c = null;
      let h = 0.02;
      if (d > 5.56) { const [n, k] = partOf(a, 40); const v = (d - 5.62) / 0.6; const e = Math.min(6.3 - d, d - 5.56); c = e < 0.07 ? rgb(0xd8b04e) : v > Math.abs(k - 0.5) * 2 ? rgb(0x2f8f7c) : n % 2 ? rgb(0xc85a3c) : rgb(0xe8dcb8); h = worn(e, 0.05, 0.02); }
      else if (ringAt(d, 4.0, 0.2)) c = rgb(0xd8b04e);
      else if (d > 4.1) {
        const [, k] = partOf(a, 12);
        const e = 0.36 * Math.sin(((d - 4.1) / 1.46) * Math.PI) - Math.abs(k - 0.5);
        c = e > 0.22 ? rgb(0xf0cf72) : e > 0.05 ? rgb(0x4fc0a2) : e > 0 ? rgb(0xd8b04e) : rgb(0x54665a);
        h = e > 0 ? worn(e, 0.1, 0.025) : 0;
      } else { const [n, k] = partOf(a, 16); const e = sideOf(k, d, 16); c = e < 0.03 ? rgb(0x3c4a3c) : n % 2 ? rgb(0x3fa48c) : rgb(0x8f9a80); h = worn(e, 0.06, 0.02); }
      out = { c: dim(c, chip), h: h + pits(x, z) };
    }
    // The jungle floor takes it all back in patches, and always round the feet of things.
    const g2 = green(p);
    if (g2 > 0.62) out = grass(p);
    else if (g2 > 0.585) out = { c: dim(grass(p).c, 0.6), h: 0.02 };
    if (pit < 0.72) {
      const [e, q, qx, qz] = plates(x, z, 0.46, 73);
      out = e < 0.05 ? { c: rgb(0x46582f), h: 0 } : { c: dim(rgb(0xb0baa0), 0.8 + q * 0.28), h: worn(e, 0.09, 0.05) + lean(qx, qz, q, 0.4) + Math.max(0, 0.3 - pit) * 0.1 };
      if (pit > 0.5 && q > 0.4) out = grass(p, 0.92);
    }
    return paving(p, out, { slab: 0x98a388, joint: 0x46582f, cover: (q, r) => (green(q) > 0.74 && q.d > 17 ? grass(q) : r) });
  };
  const FALL = [rgb(0xd8b84a), rgb(0xb8702c), rgb(0x9ccc58), rgb(0x5f9a3c)];
  const BLOOM = [rgb(0xfadc5e), rgb(0xffffff), rgb(0xf078aa), rgb(0xb48cf0)];
  const roots = [];
  for (let k = 0; k < 9; k++) {
    // Roots of the old tree, a long way from it still.
    let [x, z, a] = [Math.cos(k * 0.7 + 0.3) * 1.7, Math.sin(k * 0.7 + 0.3) * 1.7, k * 0.7 + 0.3];
    const n = 16 + Math.floor(hash2(k, 1, 28) * 16);
    for (let q = 0; q < n; q++) {
      const w = 0.17 * (1 - q / n) + 0.035;
      roots.push({ x, z, a, l: 0.24, w, h: 0.05 + w * 0.5, c: rgb(q % 3 ? 0x6b4c30 : 0x5c4028), k: 1 });
      a += (hash2(k, q, 29) - 0.5) * 0.9;
      x += Math.cos(a) * 0.2;
      z += Math.sin(a) * 0.2;
    }
  }
  const marks = [
    ...roots,
    ...strewn(420, 1.9, 19.4, 30, (k, h) => ({ l: 0.1 + h(1) * 0.05, w: 0.05, h: 0.014, c: FALL[Math.floor(h(2) * 4)], k: 0.95 })),
    ...strewn(150, 3, 19.4, 31, (k, h) => ({ h: 0.03, l: 0.075, w: 0.075, c: BLOOM[Math.floor(h(1) * 4)], on: soft })).flatMap((m) => [m, { ...m, l: 0.03, w: 0.03, c: rgb(0xf0a030) }]),
  ];
  return { at, marks };
}

/* ---------------------------------------------------- Gravehollow: turf, cobbles, and a clock of bone ---------------------------------------------------- */

export function gravehollow(arena) {
  const wild = field((x, z) => fbm(x * 0.25 + 7, z * 0.25, 81, 3));
  const tone = field((x, z) => fbm(x * 0.9, z * 0.9, 82, 2));
  const lift = field((x, z) => fbm(x * 0.6, z * 0.6, 92, 3) * 0.3);
  const turf = ({ x, z, px, pz }) => ({ c: dim(blend(rgb(0x414d46), rgb(0x6c7c5e), tone(x, z) * 1.6 - 0.3), blades(px, pz, 83)), h: lift(x, z), soft: true });
  const BONE = rgb(0xcfc6ae);
  const at = (p) => {
    const { x, z, d, a, stand, pit, px, pz } = p;
    // The cobbled way from gate to gate, round the reaper and across.
    const lane = Math.min(Math.abs(x) - 1.7, Math.abs(z) - 1.2, Math.abs(d - 4.2) - 1.5, Math.abs(d - 12.6) - 0.9) + (wild(x, z) - 0.5) * 1.3;
    let out;
    if (lane < 0) {
      const [edge, id, ox, oz] = plates(x, z, 0.62, 87);
      out = edge < 0.05
        ? { c: tone(x, z) > 0.52 ? dim(turf(p).c, 0.7) : rgb(0x211f29), h: 0 }
        : { c: dim(blend(rgb(0x757388), rgb(0x555266), id), 0.96 + hash2(px, pz, 88) * 0.08), h: 0.055 * Math.sqrt(clamp(edge / 0.26)) + lean(ox, oz, id, 0.16) };
      if (id > 0.93 && edge > 0.12) out.c = blend(out.c, rgb(0x5d7a62), 0.5);
    } else {
      out = turf(p);
      if (lane < 0.14) out.c = dim(out.c, 0.66);
    }
    // A clock of bone let into the ground under Death's feet, its hours burning, its hand on the last of them.
    if (d < 5.5) {
      const chip = 0.95 + hash2(px >> 1, pz >> 1, 90) * 0.1;
      if (ringAt(d, 5.24, 0.34) || ringAt(d, 3.66, 0.2)) {
        const outer = d > 4.5;
        const [n, k] = partOf(a, outer ? 40 : 28);
        const e = Math.min(sideOf(k, d, outer ? 40 : 28), outer ? 0.17 - Math.abs(d - 5.24) : 0.1 - Math.abs(d - 3.66));
        out = e < 0.02 ? { c: rgb(0x3a352e), h: 0 } : { c: dim(BONE, (0.88 + hash2(n, 1, 93) * 0.18) * chip), h: worn(e, 0.06, 0.035) };
      } else if (d > 3.7 && d < 5.1) {
        const [i, f] = partOf(a, 24);
        const e = sideOf(f, d, 24);
        out = e < 0.022 ? { c: rgb(0x17151e), h: 0 } : { c: dim(blend(rgb(0x3f3b4b), rgb(0x302d3a), hash2(i, 1, 89)), chip), h: worn(e, 0.05, 0.02) };
        const [n, k] = partOf(a, 12, 0.5);
        const off = Math.abs(k - 0.5) * d * (TAU / 12);
        const strokes = [3, 1, 2][n % 3];
        const s = strokes === 1 ? off : strokes === 2 ? Math.abs(off - 0.1) : Math.min(off, Math.abs(off - 0.17));
        if (s < 0.045 && d > 3.98 && d < 4.86) out = { c: rgb(0x6affc4), e: [40, 190, 130], h: 0 };
        else if (s < 0.09 && d > 3.93 && d < 4.91) out = { c: rgb(0x14121b), h: -0.02 };
      } else if (d <= 3.7) {
        const [i, f] = partOf(a, 10);
        const e = Math.min(sideOf(f, d, 10), Math.abs(d - 2.75));
        out = e < 0.025 ? { c: rgb(0x17151e), h: 0 } : { c: dim(blend(rgb(0x474356), rgb(0x373444), hash2(i, d > 2.75 ? 1 : 0, 94)), chip), h: worn(e, 0.06, 0.022) };
        const [, k] = partOf(a, 5);
        const star = Math.abs(d * Math.cos((k - 0.5) * (TAU / 5)) - 2.62);
        if (star < 0.05 || ringAt(d, 3.4, 0.07)) out = { c: rgb(0x4ad8a0), e: [28, 146, 100], h: 0 };
        else if (star < 0.1) out = { c: rgb(0x14121b), h: -0.02 };
      }
    }
    // Earth thrown up where it was dug, and heaped over whoever is still down there.
    const dug = pit < 0.7 ? 1 - pit / 0.7 : 0;
    if (dug > 0.12 + tone(x * 1.7, z) * 0.3) out = { c: dim(blend(rgb(0x6a5240), rgb(0x46362a), tone(z, x) * 1.4 - 0.2), 0.86 + hash2(px, pz, 91) * 0.28), h: 0.16 * Math.sin(dug * Math.PI) + hash2(px >> 1, pz >> 1, 95) * 0.02, soft: true };
    else if (stand < 0.45 && out.soft) { out.c = blend(out.c, rgb(0x4a3f34), 0.55); out.h += 0.09 * Math.exp(-Math.max(0, stand) / 0.2); }
    return paving(p, out, { slab: 0x6f6b82, joint: 0x211f29, cover: (q, r) => (q.d > 17.4 && wild(q.x, q.z) + (q.d - 18.4) * 0.08 > 0.6 ? turf(q) : r) });
  };
  const FALL = [rgb(0x8a5a30), rgb(0xa87436), rgb(0x6c4430), rgb(0xb89a4a)];
  const bones = strewn(26, 6, 18.4, 32, () => ({ on: soft })).flatMap((m) => [
    { ...m, l: 0.17, w: 0.035, h: 0.025, c: BONE },
    ...[-1, 1].map((s) => ({ ...m, x: m.x + Math.cos(m.a) * 0.17 * s, z: m.z + Math.sin(m.a) * 0.17 * s, l: 0.055, w: 0.06, h: 0.03, c: BONE })),
  ]);
  const marks = [
    ...arena.obstacles.filter((o) => o.piece === 'tomb').map((o) => ({ x: o.x + Math.sin(o.a || 0) * 2, z: o.z + Math.cos(o.a || 0) * 2, a: Math.PI / 2 - (o.a || 0), l: 1.1, w: 0.62, h: 0.2, c: rgb(0x4f4034), k: 0.72, on: soft })),
    ...bones,
    ...strewn(460, 5.6, 19.4, 33, (k, h) => ({ l: 0.09 + h(1) * 0.05, w: 0.05, h: 0.014, c: FALL[Math.floor(h(2) * 4)], k: 0.95 })),
    ...strewn(60, 6, 19, 34, (k, h) => ({ l: 0.07, w: 0.07, h: 0.035, c: h(1) > 0.5 ? rgb(0xc8d8c0) : rgb(0x9a86c8), on: soft })),
    ...walked({ c: rgb(0x3a3630), k: 0.5, on: soft }),
  ];
  return { at, marks };
}
