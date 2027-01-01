import { clamp01, ell, path, toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, metal, skinC } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { SPORE } from '../../data/lowCasBosses.js';

/**
 * What the folk of the Undercap are made of, for the carving kit: caps and gills and pale stalk, the clothes of a village that were left out
 * ready, bark, moss, and the blue light that rot gives off. Dark to light, and painted low: the light of the game does the rest.
 */
export const RED = [0x1a0405, 0x3a0a09, 0x5c130f, 0x801d15, 0xa22c1f, 0xc24a33];
export const SPOT = [0x64522f, 0x8e7a50, 0xb29e70, 0xd0bf92, 0xe8dcb6];
export const GILLS = [0x33271a, 0x5a4830, 0x88714e, 0xae966c, 0xcdb88e];
export const FLESH = [0x543a22, 0x80603c, 0xaa865a, 0xc8a878, 0xdcc294, 0xecd9b2];
export const MOSS = [0x0e1508, 0x1c2a10, 0x30431a, 0x475f26, 0x658036, 0x88a24e];
export const BARK = [0x0f0a07, 0x20160f, 0x35271a, 0x4e3b28, 0x6c543a, 0x8e7252];
export const WOOD = [0x1a110a, 0x332213, 0x523820, 0x735030, 0x946c44, 0xb48c5e];
export const LEATHER = [0x120a06, 0x26160d, 0x402616, 0x5e3a22, 0x7e5232, 0xa0704a];
export const WOAD = [0x070d16, 0x101c2c, 0x1b2e44, 0x294460, 0x3e5f7c, 0x5e809a];
export const LINEN = [0x3e3728, 0x645a44, 0x8c8062, 0xb0a482, 0xcfc4a2, 0xe6ddc0];
export const IRON = [0x0c0e10, 0x1d2124, 0x343a3e, 0x52595c, 0x7e8684, 0xb8bcb2];
export const BRASS = [0x241608, 0x4a3010, 0x78541c, 0xa67c2e, 0xd2a84c, 0xf2d68a];
export const VIOLET = [0x0c0a24, 0x181640, 0x29265e, 0x3e3a80, 0x5c56a4, 0x8880c8];
export const FUNGUS = [0x3a1606, 0x6a2c0a, 0x9c4812, 0xc4681e, 0xe08e3c, 0xf2bc74];
/** The light: [deep, low, middle, high, the heart of it]. */
export const SHINE = [0x24459a, 0x3f7ade, 0x6ab8ff, 0xa4daff, 0xe6f7ff].map((c) => c | GLOW);
/** And a lantern's. */
export const LAMP = [0x8a3c0c, 0xd8781c, 0xffb850, 0xffe09a, 0xfff6d8].map((c) => c | GLOW);

const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const H = { hard: true };
const wrap = (v) => v - floor(v);

export const flesh = (q, more = 0, ramp = FLESH) => skinC(ramp, q, more + (vnoise(q.x * 1.4, q.y * 0.22, q.z * 1.4, 901) - 0.5) * 0.2);
export const wool = (ramp, q, more = 0) => cloth(ramp, q, more, { base: 0.46, top: 0.24, fold: 0.4, mottle: 0.1 });
export const leather = (q, more = 0) => hide(LEATHER, q, more);
export const iron = (q, more = 0) => metal(IRON, q, more + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 903) > 0.68 ? -0.14 : 0));
export const brass = (q, more = 0) => metal(BRASS, q, more);
/** Wood with the grain along `u`; `v` is across it. */
export const wood = (q, v = q.x, u = q.y, more = 0, ramp = WOOD) => toneAt(ramp, lit(q, more + (vnoise(v * 2.2, u * 0.22, floor(v), 905) - 0.5) * 0.36, { base: 0.44, top: 0.22, front: 0.1, fold: 0.34, mottle: 0.1 }));
/** Bark: split down its length, dark in the splits. */
export const bark = (q, v, u, more = 0) => { const n = abs(sin(v * 1.9 + 2.4 * vnoise(v * 0.5, u * 0.16, 2, 907))); return n < 0.24 ? BARK[0] : toneAt(BARK, lit(q, more + (n - 0.6) * 0.2, { base: 0.46, top: 0.26, fold: 0.34, mottle: 0.14 })); };
export const moss = (q, more = 0) => toneAt(MOSS, lit(q, more + (vnoise(q.x * 1.7, q.y * 1.7, q.z * 1.7, 909) - 0.5) * 0.34, { base: 0.48, top: 0.3, fold: 0.36, mottle: 0.16 }));
/** The skin of a cap: smooth, darker to the rim, with fine streaks running down from the crown. */
export const capC = (q, ramp = RED, more = 0) => toneAt(ramp, lit(q, more + (vnoise(atan2(q.x, q.z) * 7, q.y * 0.18, 3, 911) - 0.5) * 0.14, { base: 0.46, top: 0.34, front: 0.06, fold: 0.3, mottle: 0.16, size: 4 }));

/**
 * A cap on its stalk. `c`: the middle of the plane of its rim; `r`: [half across, how high, half deep]; `droop`: how far its rim hangs below that
 * plane; `up`: how far the gills go up under it at the stalk; `n`: how many gills, and `hang` how far they come down below it at the rim. Gives { dome, under(x, z), shapes(tag) }.
 */
export function capOf({ c, r, droop = 1, up = 2, n = 30, thick = 0.9, wob = 0.3, nick = null, pow = 2, bell = null, hang = 0 }) {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = r;
  const out = (x, z) => hypot((x - cx) / rx, (z - cz) / rz);
  const wave = (x, z) => { const a = atan2(x - cx, z - cz); return wob * (sin(a * 3 + 0.7) + 0.6 * sin(a * 5 + 2)); };
  /** How high the skin of it and the underside are at this distance out. */
  const top = (k) => ry * max(0, 1 - k ** pow) ** (1 / pow);
  const under = (x, z) => { const k = min(1.1, out(x, z)); return cy + up * max(0, 1 - k * k) - droop * k * k * k + wave(x, z) * k * k; };
  const body = ell('cap', [0, 0, 0], [rx, ry + droop, rz]);
  // A bell goes in above its rim, up to a small point.
  const bellAt = (y) => { const t = (y - cy + droop) / (ry + droop); return t > 1 ? -1 : t < 0 ? 1 : bell(t); };
  const dome = bell ? (x, y, z) => (out(x, z) - bellAt(y - wave(x, z) * out(x, z) ** 2)) * min(rx, rz) * 0.8 : (x, y, z) => body.d(x - cx, y - cy + droop - wave(x, z) * out(x, z) ** 2, z - cz);
  const gillAt = (x, z) => abs(wrap((atan2(x - cx, z - cz) / (2 * PI)) * n) - 0.5) * 2;
  const cutIt = nick || (() => -9);
  return {
    dome, under, out, top, gillAt,
    shapes: () => [
      { tag: 'cap', hard: true, d: (x, y, z) => max(dome(x, y, z), (under(x, z) + thick - y) * 0.8, cutIt(x, y, z)) },
      { tag: 'gill', hard: true, d: (x, y, z) => max(dome(x, y, z) + 0.6, (under(x, z) - 0.2 - hang * out(x, z) ** 2 * (0.6 + 0.4 * gillAt(x, z)) + thick * 0.9 * (1 - gillAt(x, z)) - y) * 0.7, (y - under(x, z) - thick * 1.6) * 0.8, cutIt(x, y, z)) },
    ],
    /** Flakes of its old skin left on it: [which way round, how far out 0 to 1, how big]. They stand proud. */
    spots: (list, tag = 'spot') => list.map(([a, k, s]) => {
      const [x, z] = [cx + rx * k * sin(a), cz + rz * k * cos(a)];
      let y = cy + ry + 2;
      for (let i = 0; i < 60 && dome(x, y, z) > 0.02; i++) y -= max(0.03, dome(x, y, z) * 0.7);
      return { tag, hard: true, d: (u, v, w) => { const o = hypot(u - x, (v - y) * 0.8, w - z); return o > s + 3 ? o - s : max(o - s - 0.2 * sin(atan2(u - x, w - z) * 5 + a * 9), abs(dome(u, v, w) - 0.2) - 0.45); } };
    }),
    /** A ribbon round it at the height `y`. */
    band: (tag, y, half, out2 = 0.3) => ({ tag, hard: true, d: (u, v, w) => max(abs(dome(u, v, w) - out2) - 0.5, abs(v - y - wave(u, w) * 0.4) - half) }),
  };
}
/** Its gills from below: pale on their edges, dark between. `hot`: how much light comes down through them, 0 to 1. */
export const gillC = (q, cap, { ramp = GILLS, hot = 0 } = {}) => {
  const g = cap.gillAt(q.x, q.z);
  if (hot) return g > 0.55 ? SHINE[2 + min(2, floor(hot * 2 * (1.1 - cap.out(q.x, q.z))))] : g > 0.25 ? SHINE[1] : SHINE[0];
  return g < 0.3 ? ramp[0] : toneAt(ramp, 0.3 + 0.55 * g + 0.1 * cap.out(q.x, q.z));
};

export const nub = (tag, p, r) => ell(tag, p, typeof r === 'number' ? [r, r, r] : r, H);
/** A root or a tendril from `pts`, lumpy. */
export const root = (tag, pts, r0, r1, seed = 0) => { const s = path(tag, pts, r0, r1, H); return { ...s, d: (x, y, z) => s.d(x, y, z) - 0.16 * r0 * sin(s.along(x, y, z) * 26 + seed * 3) }; };
/**
 * Shingles over `s`, a shape: `rows` of [the height of their upper edge, how long they are, how many round], each row over the next below it, and every
 * one of its own length. Gives the shape, and `at(x, y, z)`: [how far down its row that is, which one, how far across it, which row].
 */
export function shingles(tag, s, rows, { thick = 0.55, lift = 0.9, seed = 0, from = -99 } = {}) {
  const cell = (x, z, n, i) => { const a = (atan2(x, z) / (2 * PI)) * n + i * 0.5; return [floor(a), a - floor(a) - 0.5]; };
  const long = (i, c, n, l) => l * (0.74 + 0.42 * vnoise((((c % n) + n) % n) * 3.1, i * 2.7, seed, 913));
  const d = (x, y, z) => {
    const b = s.d(x, y, z);
    if (b > 4 || b < -3) return abs(b) - 1;
    let best = 9;
    for (let i = 0; i < rows.length; i++) {
      const [top, l, n] = rows[i];
      if (y > top + 1 || y < top - l * 1.3) continue;
      const [c, u] = cell(x, z, n, i);
      const L = long(i, c, n, l);
      const t = (top - y) / L;
      best = min(best, max(abs(b - lift * clamp01(t) - 0.1 * (1 - abs(u) * 2)) - thick, y - top, top - L * (1 - 0.34 * (abs(u) * 2) ** 3) - y, (abs(u) - 0.47) * 3, from - y));
    }
    return best;
  };
  const at = (x, y, z) => { for (let i = 0; i < rows.length; i++) { const [top, l, n] = rows[i]; const [c, u] = cell(x, z, n, i); const L = long(i, c, n, l); if (y <= top + 0.3 && y >= top - L) return [(top - y) / L, c, u, i]; } return [0, 0, 0, 0]; };
  return { shape: { tag, hard: true, d }, at };
}
/** A small mushroom that grows at `p` up `way`: its stalk and its cap. */
export const sprout = (p, way, high, wide, tag = 'sprout') => {
  const l = hypot(...way);
  const at = (t) => p.map((v, i) => v + (way[i] / l) * high * t);
  const [bx, by, bz] = at(1);
  return [path('stem', [at(-0.2), at(1)], wide * 0.3, wide * 0.22, H), { tag, hard: true, d: (x, y, z) => max(hypot(x - bx, (y - by) * 1.3, z - bz) - wide, (by - 0.25 * wide - y) * 0.9) }];
};

/** What a blow of theirs looks like (the shape of those in src/entities/grand/looks.js). */
const look = (stuff, hi, hue, deep, chips, dust, mark) => ({ stuff, hi, hue, deep, chips, dust, mark });
export const GLOW_LOOK = look('light', SPORE.glowHi, SPORE.glow, SPORE.glowDeep, [SPORE.glowHi, SPORE.glow, SPORE.violet], 0x7a86b0, SPORE.glowDeep);
export const PUFF_LOOK = look('steam', SPORE.white, SPORE.puff, SPORE.dust, [SPORE.puff, SPORE.brownHi, SPORE.moss], SPORE.dust, 0x4a4030);
export const MUD_LOOK = look('splash', SPORE.brownHi, 0x6a5234, 0x3a2c1c, [0x6a5234, SPORE.moss, 0x3a2c1c], 0x6a5a40, 0x2a1e12);
export const LOAM_LOOK = look('rock', SPORE.gill, SPORE.brownHi, SPORE.brownDeep, [SPORE.brown, SPORE.brownDeep, SPORE.moss], SPORE.dust, 0x1e160e);
export const CAP_LOOK = look('petals', SPORE.white, SPORE.capHi, SPORE.cap, [SPORE.cap, SPORE.white, SPORE.capHi], SPORE.dust, SPORE.capDeep);
export const VEIL_LOOK = look('petals', 0xffffff, SPORE.gill, SPORE.gillDeep, [0xffffff, SPORE.gill, SPORE.violetHi], 0xd8ccb4, 0);
export const BELL_LOOK = look('sound', 0xfff0c8, SPORE.lantern, 0x7a5424, [SPORE.brown, SPORE.lantern, SPORE.moss], SPORE.dust, 0x1e160e);
