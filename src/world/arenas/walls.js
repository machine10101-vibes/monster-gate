import { fbm, hash2, valueNoise } from '../../engine/dice.js';
import { crestOf, eagle, lion } from './crests.js';
import { blend, clamp, courses, dim, lean, plates, rgb, TAU, worn } from './pigment.js';

/**
 * The face of the wall round the sand in each coliseum, carved in paint: one length of it, asked at u metres from its
 * middle and v from its foot, answering { c, h, e } (see `sheet` in src/world/arenas/paint.js). Then the cloth hung on it.
 */

/** Metres long and high; the plinth is under it and the coping over it. */
export const WALL = { w: 10.6, h: 2.55, foot: 0.45 };
/** How far u is from the middle of its bay of `n` metres, and which bay. */
const every = (u, n) => { const k = Math.floor(u / n + 0.5); return [u - k * n, k + 100]; };
/** Metres from u to the middle of the nearest of a row of things `n` metres apart. */
const nigh = (u, n) => Math.abs(u - Math.round(u / n) * n);
/** Leaves overlapping, `size` metres each: how far in from its edge this is, which leaf, and how far up it. */
function leaves(u, v, size, seed) {
  let best = [-1, 0, 0];
  for (const lay of [0, 1, 2]) {
    const [a, b] = [u / size + lay * 0.37, v / size + lay * 0.61];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const id = hash2(i, j * 3 + lay, seed);
    const t = (id - 0.5) * 2.2;
    const [x, y] = [a - i - 0.5, b - j - 0.5];
    const [p, q] = [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    // Pointed at both ends, broadest a little above the middle, and hanging down.
    const s = (q + 0.62) / 1.24;
    const e = s > 0 && s < 1 ? 0.36 * Math.sin(s ** 0.8 * Math.PI) - Math.abs(p) : -1;
    if (e > 0 && lay + e > best[0]) best = [lay + e, id, s, Math.abs(p)];
  }
  return best;
}
/** Everything is darkest up under the coping and down in the corner of the plinth. */
const lit = (out, v) => { out.c = dim(out.c, 0.66 + 0.34 * Math.min(1, (WALL.h - v) / 0.42) * (0.75 + 0.25 * Math.min(1, v / 0.3))); return out; };

/** Marble and gold: a run of pilasters, a lion, crossed swords or an eagle in the panel between each two. */
function grand(u, v) {
  const [du, k] = every(u, 1.76);
  const off = Math.abs(du);
  const chip = valueNoise(u * 9, v * 9, 41);
  const stone = (hex, h = 0) => ({ c: dim(rgb(hex), 0.96 + chip * 0.07), h });
  if (v > 2.12) {
    // The frieze: laurel leaves, two and two, between fillets of gold.
    if (v > 2.44 || v < 2.18) return { c: rgb(0xe2b24c), h: 0.05 };
    const [x, n] = every(u, 0.2);
    const y = v - 2.31;
    const leaf = 0.07 - Math.abs(y - (n % 2 ? 0.045 : -0.045) - x * (n % 2 ? 0.35 : -0.35));
    return leaf > 0.025 ? { c: rgb(0xd9a63e), h: 0.04 } : stone(0x9a4032);
  }
  if (off > 0.7) {
    const p = 0.88 - off;
    if (v < 0.22 || v > 1.92) return stone(0xf0e9da, 0.08);
    if (v < 0.3 || v > 1.86) return { c: rgb(0xd9a63e), h: 0.07 };
    return stone(0xeee6d4, 0.05 - (Math.abs((p % 0.09) - 0.045) < 0.018 ? 0.03 : 0));
  }
  const e = Math.min(0.7 - off, v - 0.2, 2.0 - v);
  if (e < 0) return stone(0xe0c792, 0.02);
  if (e < 0.09) return stone(0xf0e9da, worn(e, 0.05, 0.05));
  const [x, y] = [du / 0.56, (v - 1.1) / 0.6];
  const m = Math.hypot(du, v - 1.1);
  const field = stone(k % 3 === 1 ? 0xb06a48 : 0x4f6f8e, -0.03);
  if (k % 3 === 1) {
    // Crossed swords over a round shield.
    for (const s of [-1, 1]) {
      const [p, q] = [(du * s + (v - 1.1)) * 0.707, (du * -s + (v - 1.1)) * 0.707];
      if (Math.abs(q) < 0.045 && p > -0.5 && p < 0.62) return { c: p < -0.28 ? rgb(0x7a4a26) : rgb(0xf0ead8), h: 0.03 };
      if (Math.abs(p + 0.27) < 0.035 && Math.abs(q) < 0.16) return { c: rgb(0xe2b24c), h: 0.035 };
    }
    return m < 0.36 ? { c: m > 0.29 || m < 0.09 ? rgb(0xe2b24c) : rgb(0xd8cdb8), h: 0.012 } : field;
  }
  if (m < 0.62) {
    const mark = (k % 3 ? eagle : lion)(x, y);
    if (mark) return { c: mark === 1 ? rgb(0xf6efdf) : mark === 2 ? rgb(0xd6c9ae) : rgb(0x6a5a44), h: [0, 0.05, 0.03, 0][mark] };
    return m > 0.55 ? { c: rgb(0xe2b24c), h: 0.03 } : field;
  }
  return field;
}

/** Riveted plate over black brick: ribs, gratings with the furnace behind them, a hazard band along the foot. */
function crucible(u, v) {
  const [du, k] = every(u, 1.33);
  const off = Math.abs(du);
  const rust = fbm(u * 1.6, v * 2.2, 42, 3);
  const plate = (hex, h) => ({ c: blend(rgb(hex), rgb(0x6a3a22), clamp((rust - 0.52) * 3)), h });
  if (v < 0.3) return Math.abs((((u + v) * 2.4) % 1 + 1) % 1 - 0.5) < 0.25 ? { c: dim(rgb(0xc08a2a), 0.8 + rust * 0.4), h: 0.03 } : { c: rgb(0x26232a), h: 0.03 };
  if (v < 0.36 || v > 2.3) return plate(0x5d5a64, 0.05 + (v > 2.38 && Math.hypot((((u * 3.6) % 1 + 1) % 1 - 0.5) / 3.6, v - 2.46) < 0.045 ? 0.05 : 0));
  if (off > 0.55) {
    const bolt = Math.hypot(off - 0.665, (((v * 2.6) % 1) - 0.5) / 2.6) < 0.05;
    return bolt ? { c: rgb(0xa6a7b0), h: 0.12 } : plate(0x56535d, 0.08);
  }
  if (k % 2) {
    // A grating: fire banked up behind it.
    const e = Math.min(0.5 - off, v - 0.52, 2.12 - v);
    if (e < 0) return plate(0x484550, 0.02);
    if (e < 0.08) return { c: rgb(0x7c7a84), h: worn(e, 0.05, 0.06) };
    const bar = Math.max(0.024 - nigh(u, 0.15), 0.028 - nigh(v - 0.04, 0.34));
    if (bar > 0) return { c: dim(rgb(0x3a3640), 0.8 + bar * 14), h: Math.sqrt(bar / 0.028) * 0.02 };
    const heat = clamp(1.25 - (v - 0.5) / 1.5 + (fbm(u * 4, v * 3, 43, 2) - 0.5) * 0.9);
    return { c: rgb(0x2a120a), h: 0, e: blend([70, 14, 4], heat > 0.75 ? [255, 206, 96] : [232, 96, 18], heat * 1.1) };
  }
  // The sign of the smiths: a hammer, struck into the plate, its edges still hot.
  const [x, y] = [off, v - 1.3];
  const shape = Math.max(Math.min(0.36 - x, 0.13 - Math.abs(y - 0.3)), Math.min(0.055 - x, y > -0.5 && y < 0.3 ? 1 : -1));
  if (shape > 0) return { c: dim(rgb(0xd09a3a), 0.9 + rust * 0.3), h: 0.05 };
  if (shape > -0.05) return { c: rgb(0x2a120a), h: 0, e: [190, 66, 10] };
  const [e] = courses(u, v, 0.62, 0.3, 44);
  return e < 0.025 ? { c: rgb(0x100e12), h: -0.02 } : { c: dim(rgb(0x3c3842), 0.85 + rust * 0.4), h: worn(e, 0.06, 0.03) };
}

/** Blocks of lake ice, a band of signs in them that burn blue, snow hanging over from the top. */
function frostfang(u, v) {
  const over = 0.5 + fbm(u * 0.9, 1, 45, 3) * 0.55 - 0.18 + Math.max(0, hash2(Math.floor(u * 5), 1, 46) - 0.6) * 0.5;
  const hang = WALL.h - v - over;
  if (hang < 0) return { c: blend(rgb(0xe2ecf8), rgb(0xb2cae2), clamp(0.5 + hang * 1.4) * 0.9), h: 0.1 + Math.min(0, hang) * 0.05 };
  if (hang < 0.09) return { c: rgb(0x9fc4e0), h: 0.03 };
  const [e, id, x, y] = courses(u, v, 1.25, 0.62, 47);
  if (e < 0.03) return { c: rgb(0xdff2fc), h: 0 };
  const depth = clamp(0.25 + id * 0.35 + (x * 0.5 + y) * 0.55);
  const c = blend(rgb(0x2f6f9e), rgb(0x9cd2ec), depth);
  const crack = Math.abs(fbm(u * 1.4 + id * 9, v * 1.4, 48, 3) - 0.5);
  // Every third block has a sign in it.
  if (id > 0.62) {
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const kind = Math.floor(id * 97) % 3;
    const on = kind === 0 ? Math.abs(r - 0.17) < 0.028 || (r < 0.17 && Math.abs(x) < 0.028)
      : kind === 1 ? r < 0.22 && Math.abs(Math.sin(a * 3)) * r < 0.03
        : Math.abs(Math.abs(x) - 0.12 - Math.max(0, y) * 0.4) < 0.03 && Math.abs(y) < 0.2;
    if (on) return { c: rgb(0xbdf0ff), h: -0.03, e: [70, 170, 220] };
    if (r < 0.32) return { c: dim(c, 0.78), h: 0 };
  }
  return { c: crack < 0.012 ? rgb(0xe8f8ff) : c, h: worn(e - 0.03, 0.07, 0.05) + lean(x, y, id, 0.1) };
}

/** A serpent the whole way round, cut in green stone, its feathers in jade and gold; the jungle coming over the top of it. */
function verdant(u, v) {
  const vine = fbm(u * 0.8 + 3, 2, 51, 3) * 2.6 - 0.62;
  const over = vine - (WALL.h - v);
  if (over > 0) {
    const [e, leaf, s, off] = leaves(u, v, 0.17, 52);
    // Thin at its hem, with the stone showing between the last of them.
    if (e >= 0 && (over > 0.2 || leaf > 0.75 - over * 3)) {
      const flower = leaf > 0.965 && over > 0.1;
      const c = flower ? rgb([0xff8ab8, 0xffdc5a, 0xffffff][Math.floor(leaf * 9973) % 3]) : blend(rgb(0x2f7434), rgb(0x8cc052), leaf);
      return { c: dim(c, (0.72 + (Math.floor(e) / 2) * 0.3 + s * 0.14) * (off < 0.02 ? 1.16 : 1)), h: 0.05 + Math.floor(e) * 0.022 + (e % 1) * 0.05 };
    }
    if (over > 0.2) return { c: rgb(0x1d3d20), h: 0.02 };
  }
  const [e, id, x, y] = courses(u, v, 0.95, 0.42, 56);
  const moss = fbm(u * 1.8, v * 1.8, 57, 3) + (0.5 - v) * 0.16;
  const block = (hex, h) => (moss > 0.6 ? { c: dim(blend(rgb(0x4e7d33), rgb(0x86b552), valueNoise(u * 26, v * 26, 58)), 0.94), h: h + 0.02 } : { c: dim(rgb(hex), 0.9 + id * 0.18), h });
  if (v < 0.42 || v > 2.12) {
    // Steps and spirals above and below.
    const [du] = every(u, 0.62);
    const w = v < 0.42 ? v : v - 2.12;
    const step = Math.floor(clamp(1 - Math.abs(du) / 0.31) * 4) / 4;
    return w < 0.05 || w > 0.38 ? block(0xb4bea4, 0.05) : w < step * 0.36 ? block(0x4fa890, 0.035) : block(0x5d6a58, -0.01);
  }
  const wave = 1.27 + Math.sin((u * TAU) / 5.3) * 0.42;
  const slope = Math.cos((u * TAU) / 5.3) * 0.42 * (TAU / 5.3);
  const d = (v - wave) / Math.sqrt(1 + slope * slope);
  if (Math.abs(d) < 0.23) {
    const s = u * 5.5 + (Math.floor(d * 9) % 2) * 0.5;
    const scale = Math.hypot(((s % 1) + 1) % 1 - 0.5, ((d * 9) % 1 + 1) % 1 - 0.5);
    if (Math.abs(d) > 0.18) return block(0xd2a848, 0.05);
    return d < -0.06 ? block(Math.floor(u * 8) % 2 ? 0xd8cfae : 0xb8ae8c, 0.07) : { c: dim(rgb(0x3f9f86), 0.8 + scale * 0.6), h: 0.1 - Math.abs(d) * 0.2 + scale * 0.04 };
  }
  const plume = Math.abs(d) - 0.23;
  if (d > 0 && plume < 0.24 && Math.abs((((u * 4 - plume * 1.6) % 1) + 1) % 1 - 0.5) < 0.36 - plume) return block(plume > 0.15 ? 0xc85a3c : 0x57b496, 0.035);
  return e < 0.03 ? { c: rgb(0x3f4c35), h: -0.02 } : block(0x828e78, worn(e, 0.07, 0.03) + lean(x, y, id, 0.08));
}

/** Pointed niches cut in the slate, somebody in every one of them; bones stacked in the spaces left. */
function gravehollow(u, v) {
  const [du, k] = every(u, 1.33);
  const off = Math.abs(du);
  const slate = (hex, h) => ({ c: dim(rgb(hex), 0.93 + valueNoise(u * 11, v * 11, 61) * 0.14), h });
  if (v > 2.28 || v < 0.24) return slate(0x7c7890, v > 2.28 ? 0.06 : 0.05);
  const spring = 1.42;
  const arch = (w) => (v < spring ? w - off : w - Math.hypot(off + w * 0.55, (v - spring) * 1.0) / 1.55 * 1.0 - (v - spring) * 0.2);
  const inside = arch(0.42);
  if (v > 0.34 && inside > 0) {
    // Dark at the back, and what stands there: a skull with a light in it, or a hooded one holding a candle.
    const back = { c: blend(rgb(0x0f0d15), rgb(0x24212e), clamp(1 - inside * 3)), h: -0.06 };
    if (k % 2) {
      const r = Math.hypot(du * 1.05, v - 1.38);
      if (r < 0.2) return Math.hypot(off - 0.085, v - 1.36) < 0.05 ? { c: rgb(0x1a3a30), h: -0.03, e: [70, 220, 160] } : off < 0.02 && v < 1.3 ? { c: rgb(0x2a2530), h: 0 } : { c: rgb(0xd6cdb4), h: 0.06 - r * 0.2 };
      if (off < 0.11 && v > 1.1 && v < 1.22) return { c: Math.floor(u * 26) % 2 ? rgb(0xc4bba2) : rgb(0x6a6456), h: 0.03 };
      if (v < 1.08 && v > 0.42 && off < 0.31) {
        const rib = ((v * 9) % 1);
        if (off < 0.035) return { c: rgb(0xcfc6ae), h: 0.03 };
        return v > 0.66 && rib < 0.5 && off < 0.3 - (1.08 - v) * 0.12 ? { c: rgb(0xb8af98), h: 0.02 } : v < 0.56 && off < 0.2 ? { c: rgb(0xc4bba2), h: 0.02 } : back;
      }
      return back;
    }
    const wide = 0.12 + (1.62 - v) * 0.2;
    if (v < 1.66 && off < wide) {
      if (Math.hypot(du, (v - 1.42) * 0.8) < 0.09) return { c: rgb(0x0c0a12), h: -0.04 };
      if (Math.hypot(du, v - 0.98) < 0.05) return { c: rgb(0xd8ffe8), h: 0.04, e: [120, 235, 180] };
      if (Math.abs(du) < 0.04 && v < 0.94 && v > 0.8) return { c: rgb(0xe0d6bc), h: 0.05 };
      return { c: dim(rgb(0x5a566e), 0.7 + Math.abs(Math.sin(du * 24)) * 0.5), h: 0.05 - off * 0.12 };
    }
    return back;
  }
  if (v > 0.34 && inside > -0.1) return slate(0x8c88a2, 0.05 - Math.abs(inside + 0.05) * 0.4);
  if (v < 0.34) return slate(0x55526a, 0.02);
  if (v > 1.86 || off < 0.55) {
    const [e, id, x, y] = courses(u, v, 0.7, 0.34, 62);
    return e < 0.028 ? { c: rgb(0x1f1d29), h: -0.02 } : { c: dim(rgb(0x504d62), 0.84 + id * 0.3), h: worn(e, 0.07, 0.03) + lean(x, y, id, 0.08) };
  }
  // Long bones laid like firewood, a skull among them now and then.
  const [d, id] = plates(u, v, 0.15, 63);
  if (id > 0.9) return { c: d < 0.02 ? rgb(0x17141d) : rgb(0xd8d0b8), h: 0.05 };
  return d < 0.025 ? { c: rgb(0x17141d), h: -0.03 } : { c: dim(rgb(0xb4ab94), 0.68 + id * 0.4), h: worn(d, 0.05, 0.05) };
}

const FACES = { grand, crucible, frostfang, verdant, gravehollow };
export const wallAt = (id) => (u, v) => lit(FACES[id](u, v), v);

/* ---------------------------------------------------- cloth ---------------------------------------------------- */

export const BANNER = { w: 1.8, h: 2.75, per: 52 };
const CROWN = (u, v) => {
  const x = Math.abs(u);
  if (v > -0.42 && v < -0.2 && x < 0.62) return Math.abs((x * 5) % 1 - 0.5) < 0.2 && Math.abs(v + 0.31) < 0.06 ? 3 : 1;
  const tip = x < 0.2 ? 0.62 - x * 2.6 : x < 0.62 ? 0.42 - Math.abs(x - 0.42) * 2.6 : -1;
  if (v >= -0.2 && v < Math.max(-0.12, tip)) return v > tip - 0.14 ? 1 : 2;
  return Math.hypot(x - (x > 0.25 ? 0.42 : 0), v - (x > 0.25 ? 0.5 : 0.72)) < 0.08 ? 1 : 0;
};

/** A banner's cloth: `hex` its colour, folds let into it, `beast` on it in gold thread, its foot cut in a swallow's tail. */
export function clothAt(hex, beast) {
  const { w, h } = BANNER;
  const gold = (k = 1) => dim(rgb(0xe8bd52), k);
  return (u, v) => {
    const x = Math.abs(u);
    const foot = 0.06 + (w / 2 - x) * 0.62;
    if (v < foot || x > w / 2 - 0.03) return null;
    const fold = Math.sin(u * 7.5 + 0.8 + Math.sin(v * 1.3) * 0.5) * 0.035 * (0.45 + 0.55 * (1 - v / h));
    // A fringe along the foot, thread by thread.
    if (v < foot + 0.12) { const strand = nigh(u, 0.055); return v < foot + 0.1 && strand > 0.021 ? null : { c: gold(v > foot + 0.1 ? 0.66 : 0.9 - strand * 8), h: fold }; }
    const e = Math.min(w / 2 - 0.03 - x, (v - foot - 0.12) * 0.85, h - v);
    if (e < 0.075) return { c: gold(0.8 + 0.24 * Math.min(1, nigh(u + v, 0.07) / 0.02)), h: fold + 0.012 * Math.min(1, nigh(u + v, 0.07) / 0.02) };
    if (e < 0.12) return { c: dim(rgb(hex), 0.5), h: fold };
    if (e < 0.155) return { c: gold(0.86), h: fold };
    const mark = beast(u / 0.68, (v - 1.68) / 0.68);
    if (mark) return { c: mark === 3 ? dim(rgb(hex), 0.36) : gold([0, 1.06, 0.74][mark]), h: fold + (mark === 1 ? 0.018 : 0) };
    // Diamonds woven in the ground, a shade apart.
    const [p, q] = [((u + v) * 2.6 + 90) % 1, ((u - v) * 2.6 + 90) % 1];
    const weave = Math.min(p, 1 - p, q, 1 - q) < 0.07 ? 0.8 : p > 0.42 && p < 0.58 && q > 0.42 && q < 0.58 ? 1.35 : 1;
    return { c: dim(rgb(hex), weave), h: fold };
  };
}
export const teamCloth = (team, hex) => clothAt(hex, crestOf(team === 0));
export const lordCloth = (hex) => clothAt(hex, CROWN);

/* ---------------------------------------------------- the deck over a gate ---------------------------------------------------- */

export const DECK = { w: 6.4, h: 2.5 };
/** The roof of a gatehouse, for whoever looks down on it: flags, a runner in the team's colours, a trapdoor. */
export function deckAt(stone, joint, team) {
  return (u, v) => {
    const e = Math.min(DECK.w / 2 - Math.abs(u), v, DECK.h - v);
    if (e < 0.2) return { c: dim(rgb(stone), 1.16), h: worn(e, 0.05, 0.05) };
    if (Math.abs(u) < 0.62 && Math.abs(v - 1.25) < 0.62) {
      const f = 0.62 - Math.max(Math.abs(u), Math.abs(v - 1.25));
      if (f < 0.08) return { c: rgb(0x6a6d78), h: 0.05 };
      if (Math.hypot(u, v - 0.95) < 0.13 && Math.hypot(u, v - 0.95) > 0.06) return { c: rgb(0xb8bcc8), h: 0.07 };
      return Math.abs(Math.abs(u) - 0.36) < 0.05 ? { c: rgb(0x6a6d78), h: 0.05 } : { c: dim(rgb(0x7a5130), 0.8 + hash2(Math.floor(v * 5), 1, 71) * 0.35), h: ((v * 5) % 1) < 0.12 ? 0 : 0.03 };
    }
    if (Math.abs(v - 1.25) < 0.5) {
      const f = 0.5 - Math.abs(v - 1.25);
      return { c: f < 0.07 ? rgb(0xe0b04a) : dim(rgb(team), Math.abs(((u * 2.2 + 90) % 1) - 0.5) + Math.abs(v - 1.25) < 0.3 ? 1.2 : 0.86), h: 0.03 };
    }
    const [d, id, x, y] = courses(u, v, 0.9, 0.55, 72);
    return d < 0.03 ? { c: rgb(joint), h: 0 } : { c: dim(rgb(stone), 0.84 + id * 0.24), h: worn(d, 0.07, 0.03) + lean(x, y, id, 0.08) };
  };
}

/* ---------------------------------------------------- the way in, and the pennants ---------------------------------------------------- */

export const PASSAGE = { w: 3.6, h: 3.9 };
/** The way out under the stands, seen through the portcullis: vault after vault going back into the dark, a torch in each. */
export function passageAt(stone, light) {
  const fire = rgb(light);
  return (u, v) => {
    // How far down it this is: each ring of the vault is the last one drawn smaller.
    const [x, y] = [u / 1.75, (v - 1.15) / 2.35];
    const r = y > 0 ? Math.hypot(x, y) : Math.max(Math.abs(x), -y / 0.49);
    const deep = clamp(1 / Math.max(0.16, r) / 6.2);
    const run = 1 / Math.max(0.16, r) * 2.2;
    if (r < 0.2) return { c: dim(fire, 0.5), h: 0, e: dim(fire, 0.42 * (1 - r * 2)) };
    const [f, n] = [run % 1, Math.floor(run)];
    const floor = y < 0 && -y / 0.49 >= Math.abs(x);
    const side = !floor && y < 0.35 && y > 0.0 && Math.abs(Math.abs(x) - r * 0.97) < 0.05;
    if (side && f > 0.42 && f < 0.6) return { c: fire, h: 0, e: fire };
    const near = Math.exp(-(((f - 0.5) * 3) ** 2)) * (floor ? 0.5 : 1);
    const c = dim(rgb(stone), (f < 0.16 ? 0.62 : 0.36 + hash2(Math.floor(run * 6), Math.floor(Math.atan2(y, x) * 7), n) * 0.12) * (1 - deep * 0.55));
    return { c, h: 0, e: dim(blend(c, fire, 0.35), 0.16 + near * 0.3) };
  };
}

export const PENNANT = { w: 2.7, h: 1.5 };
/** A tower's pennant, long and cut in a swallow's tail, `beast` near the pole. */
export function pennantAt(hex, beast) {
  const { w, h } = PENNANT;
  return (u, v) => {
    const [x, y] = [u + w / 2, v - h / 2];
    const tall = h / 2 - x * 0.075;
    const tail = w - Math.max(0, 0.72 - Math.abs(y) * 1.15);
    const e = Math.min(tall - Math.abs(y), (tail - x) * 0.8);
    if (e < 0) return null;
    if (x < 0.1) return { c: rgb(0xe8dcc0), h: 0.02 };
    if (e < 0.09) return { c: rgb(0xe8bd52), h: 0.02 };
    const mark = beast((x - 0.86) / 0.52, y / 0.52);
    if (mark) return { c: mark === 3 ? dim(rgb(hex), 0.36) : dim(rgb(0xe8bd52), [0, 1.06, 0.74][mark]), h: 0 };
    return { c: dim(rgb(hex), (Math.abs(y) < 0.1 && x > 1.5 ? 1.5 : 1) * (0.94 + Math.sin(x * 4.4) * 0.08)), h: 0 };
  };
}
export const teamPennant = (team, hex) => pennantAt(hex, crestOf(team === 0));
export const lordPennant = (hex) => pennantAt(hex, CROWN);
