import { ell, lock, path, plates, toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, metal, skinC } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the crew of the Rimewake is made of, for the carving kit: iron that has been under the sea, wool and fur that has frozen wet, drowned
 * skin, driftwood, and the ice over all of it. Dark to light, and painted low: the light of the game does the rest.
 */
export const SEA_IRON = [0x0b0f15, 0x1a222c, 0x303c4a, 0x4a5a6c, 0x748698, 0xaebecc];
export const BRONZE = [0x1c1206, 0x3c2a10, 0x66491e, 0x927036, 0xc09c58, 0xe6cc92];
export const GOLD = [0x3a2206, 0x6e460c, 0xa87418, 0xd8a430, 0xf4d068, 0xfff0b8];
export const PELT = [0x0f0c0b, 0x211b18, 0x382f29, 0x54483e, 0x776858, 0xa0907c];
export const WHITE_PELT = [0x3c4650, 0x65727e, 0x929fab, 0xbcc8d2, 0xdfe8ee, 0xfafdff];
export const SEAL = [0x0a0e13, 0x151c24, 0x242f3a, 0x384654, 0x526372, 0x7c90a0];
export const MADDER = [0x18080a, 0x301014, 0x4c1a1e, 0x6a282a, 0x8c4240, 0xb06a62];
export const WOAD = [0x060b12, 0x0d1722, 0x172633, 0x243848, 0x3a5262, 0x5e7a88];
export const FLAX = [0x3a3a38, 0x5c5e5a, 0x82847e, 0xa8aba2, 0xccd0c8, 0xeceee8];
export const LEATHER = [0x0e0906, 0x20150e, 0x382618, 0x543a26, 0x745438, 0x9a7854];
export const DRIFT = [0x17120e, 0x2e251d, 0x4a3e32, 0x6a5b4b, 0x8c7c69, 0xb2a48f];
export const DROWNED = [0x0f1e26, 0x1e363f, 0x35545c, 0x53767b, 0x789b9c, 0xa2bfba];
export const PALLID = [0x33424c, 0x5a6c76, 0x8898a0, 0xb2bec2, 0xd4dcdc, 0xf0f4f2];
export const ICE = [0x0a2c44, 0x174f72, 0x2f7ea4, 0x62aece, 0xa4d8ec, 0xe2f6fe];
export const HOAR = [0x56707f, 0x86a0b0, 0xb0c8d6, 0xd6e6ee, 0xf4fafd, 0xffffff];
export const TEAL = [0x0b5560, 0x1c9aa0, 0x5fe4da, 0xc6fff4];

const { abs, atan2, floor, hypot, max, sin } = Math;
export const seaIron = (q, more = 0) => metal(SEA_IRON, q, more + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 611) > 0.7 ? -0.14 : 0));
export const bronze = (q, more = 0) => metal(BRONZE, q, more);
export const gold = (q, more = 0) => metal(GOLD, q, more);
export const leather = (q, more = 0) => hide(LEATHER, q, more);
export const wool = (ramp, q, more = 0) => cloth(ramp, q, more, { base: 0.46, top: 0.22, fold: 0.4, mottle: 0.1 });
/** Wet hair, by locks: it lies in streaks down it. */
export const pelt = (q, more = 0, ramp = PELT) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.5, q.y * 0.34, q.z * 1.5, 617) - 0.5) * 0.42, { base: 0.44, top: 0.3, front: 0.06, fold: 0.34, mottle: 0.1 }));
export const seal = (q, more = 0) => toneAt(SEAL, lit(q, more + (vnoise(q.x * 0.8, q.y * 0.5, q.z * 0.8, 619) > 0.66 ? 0.16 : 0), { base: 0.42, top: 0.34, front: 0.1, fold: 0.36, mottle: 0.08 }));
/** Drowned skin: grey-blue, and darker where the blood has gone down in it. */
export const drowned = (q, more = 0) => skinC(DROWNED, q, more);
export const pallid = (q, more = 0) => skinC(PALLID, q, more);
/** Rings, row by row. */
export const rings = (q, more = 0, ramp = SEA_IRON) => { const r = floor(q.y * 1.15); const a = floor((atan2(q.x, q.z) * hypot(q.x, q.z) + r * 0.5) * 1.15); return metal(ramp, q, more - 0.06 + ((r + a) & 1 ? 0.13 : -0.07)); };
/** Planks, the grain down them; `v` across. */
export const wood = (q, v = q.x, u = q.y, more = 0, ramp = DRIFT) => toneAt(ramp, lit(q, more + (vnoise(v * 2.2, u * 0.2, floor(v), 631) - 0.5) * 0.36, { base: 0.42, top: 0.2, front: 0.12, fold: 0.34, mottle: 0.1 }));

const FACET = plates(2.1, 641, 1.5);
/** Ice: broken in planes, clear blue down in it and white where it is thin or has been struck. */
export const ice = (q, more = 0) => { const f = FACET(q.x, q.y, q.z); return f.edge < 0.16 ? ICE[5] : toneAt(ICE, lit(q, more + (f.id - 0.5) * 0.34, { base: 0.5, top: 0.3, front: 0.12, fold: 0.26, mottle: 0.05 })); };
/** What lies on top of things: `on` of it, 0 to 1; or `c`. */
export const rimed = (q, c, on = 0.5) => { const n = vnoise(q.x * 0.55, q.y * 0.55, q.z * 0.55, 643) * 0.84 + vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 647) * 0.16; return q.ny * 0.5 + n > 1.12 - on * 0.5 ? toneAt(HOAR, lit(q, 0.06, { base: 0.46, top: 0.32, front: 0.08, mottle: 0.2, size: 1 })) : c; };
export const glow = (i) => TEAL[max(0, i)] | GLOW;

/** An icicle hanging from `p`. */
export const icicle = (p, len, r = 0.5, lx = 0, lz = 0) => ({ ...path('ice', [[p[0], p[1] + r, p[2]], p, [p[0] + lx, p[1] - len, p[2] + lz]], r, 0.14, { hard: true }) });
/** `n` locks of fur: `at(i / (n - 1), i)` gives [where, how long, how thick, how it leans]. */
export const tufts = (n, at) => Array.from({ length: n }, (_, i) => lock(...at(n > 1 ? i / (n - 1) : 0, i)));
/** A plait from `pts`: the strands go over each other all the way down it. */
export const plait = (tag, pts, r0, r1, n = 9) => {
  const s = path(tag, pts, r0, r1, { hard: true });
  return { ...s, d: (x, y, z) => { const t = s.along(x, y, z); return s.d(x, y, z) - r0 * 0.24 * (abs(sin(t * n * 3.1416)) - 0.4); }, strand: (x, y, z) => { const t = s.along(x, y, z) * n; return abs(t - floor(t) - 0.5) * 2; } };
};
/** A barnacle or a rivet. */
export const nub = (tag, p, r) => ell(tag, p, [r, r, r], { hard: true });
/** What a blow of theirs looks like (the shape of those in src/entities/grand/looks.js): white water and blue ice; and the light they have down there. */
export const RIME_LOOK = { stuff: 'rock', hi: 0xf4fbff, hue: 0x9fdcf4, deep: 0x2f86b8, chips: [0xdcf6ff, 0x9fdcf4, 0x62aece], dust: 0xc4dae6, mark: 0x2f86b8 };
export const WAKE_LOOK = { stuff: 'light', hi: 0xc8fff6, hue: 0x62e8e0, deep: 0x147c86, chips: [0xc8fff6, 0x62e8e0, 0x9fdcf4], dust: 0xb8d0dc, mark: 0x147c86 };
export const BRINE_LOOK = { stuff: 'water', hi: 0xf4fbff, hue: 0x9fdcf4, deep: 0x2f86b8, chips: [0xf4fbff, 0x9fdcf4, 0x2f86b8], dust: 0xb8d0dc, mark: 0x123a50 };
