import { HAIR, SKIN, joinElf, lights } from './elfForm.js';
import { clamp01, path, toneAt, vnoise } from './giantForm.js';
import { cloth, lit, metal } from './manForm.js';
import { solid } from './plateForm.js';

/**
 * What the elves of the Sunless Court wear, over the elf of src/entities/elfForm.js: they have not stood in the light for so long
 * that their skin has gone to ash and their hair to white. Midnight silk, black lacquer and bright silver, a violet light in their
 * eyes and in their steel, and on all of them the Court's own mark: a black sun with a ring of silver round it.
 */
const { abs, atan2, floor, hypot, max, sin, PI } = Math;
/** Metres to a unit: they are as tall as a tall man, not as the elves of the forest are. */
export const COURT_U = 0.041;

export const ASHEN = [0x1a1624, 0x2c2738, 0x443e52, 0x5f586f, 0x7b748b, 0x9a94a8];
export const WHITE = [0x5c6278, 0x868ca0, 0xacb1c1, 0xcfd3dd, 0xeaecf2, 0xffffff];
export const MIDNIGHT = [0x06070d, 0x0c0e18, 0x141726, 0x1e2236, 0x2d324b, 0x474e6e];
export const LACQUER = [0x0a080c, 0x16121a, 0x241e29, 0x383040, 0x564b60, 0x8b8098];
export const SILVER = [0x2a2e3b, 0x4a5061, 0x747b8d, 0xa2a8b7, 0xced3dd, 0xf6f8fc];
export const SILK = [0x1b0a30, 0x30124c, 0x481d6e, 0x642d90, 0x8344b1, 0xa768d0];
/** The light of their eyes, deeper than that of their steel. */
export const GAZE = lights([0x3a10a0, 0x6a1ee8, 0x8a3cff, 0xa65cff, 0xe2ccff]);
export const LIGHT = lights([0x2c1184, 0x5b2ce0, 0x966aff, 0xcbb2ff, 0xf5eeff]);

/** Takes the colour out of the skin and the hair of one of the elf's own pieces: what is left of his skin is `skin`. */
export function bleach(skin) {
  const to = new Map([...SKIN.map((c, i) => [c, skin[i]]), ...HAIR.map((c, i) => [c, WHITE[i]]), [0x2a1236, 0x2b1f38]]);
  const swap = (c) => to.get(c) ?? c;
  return (f) => ({ ...f, core: swap(f.core), paint: (q) => swap(f.paint(q)) });
}
export const pale = bleach(ASHEN);
export const joinCourt = (P, once, twins, dye = pale) => joinElf(P, once, twins, { unit: COURT_U, dye });

export const silver = (q, more = 0) => metal(SILVER, q, more);
/** Lacquer: nearly black, with a hard light along the top of it. */
export const lacquer = (q, more = 0, ramp = LACQUER) => {
  const l = q.nx * 0.24 + q.ny * 0.72 + q.nz * 0.46;
  return toneAt(ramp, lit(q, more + max(0, l - 0.6) * 0.9, { base: 0.4, top: 0.24, front: 0.1, fold: 0.36, mottle: 0.06 }));
};
export const night = (q, more = 0) => cloth(MIDNIGHT, q, more);
export const silk = (q, more = 0) => cloth(SILK, q, more);

/** The mark of the Court at (u, v), `r` from its middle to the ends of its rays: 'sun' on the black of it, 'ring', 'ray', or null off it. */
export function blackSun(u, v, r, rays = 12) {
  const d = hypot(u, v) / r;
  if (d > 1) return null;
  if (d < 0.42) return 'sun';
  if (d < 0.6) return 'ring';
  const a = (((atan2(u, v) / (2 * PI)) * rays + rays + 0.5) % 1) - 0.5;
  return abs(a) < 0.3 * (1 - (d - 0.6) / 0.4) + 0.06 && d > 0.68 ? 'ray' : null;
}
/** The same worked in silver thread on `ground`. */
export const sunC = (u, v, r, thread = SILVER[3], black = LACQUER[0], rays = 12) => {
  const at = blackSun(u, v, r, rays);
  return at === 'sun' ? black : at ? thread : 0;
};

/** Small plates of lacquer laced together, row over row: `at(q)` is how the painter knows them. `step` a row's height, `broad` a plate's breadth. */
export const laced = (s, out, f, { step = 1.7, broad = 1.15, lip = 0.26, from = 0 } = {}) => {
  const row = (y) => (y - from) / step;
  const base = solid('laced', s, out, f);
  return {
    ...base,
    d: (x, y, z) => base.d(x, y, z) - lip * (1 - (row(y) - floor(row(y)))),
    scale: (x, y, z) => { const r = floor(row(y)); const u = (atan2(x, z) * hypot(x, z)) / broad + (r % 2) * 0.5; return [u - floor(u), row(y) - r]; },
  };
};
/** Paint for them: a dark line between one and the next, and the violet cord that holds each up. */
export function lacedC(q) {
  if (q.shape.edge(q.x, q.y, q.z) < 0.42) return silver(q, -0.06);
  if (q.shape.deep(q.x, q.y, q.z) > 0.9) return LACQUER[0];
  const [u, v] = q.shape.scale(q.x, q.y, q.z);
  if (u < 0.17) return LACQUER[0];
  if (v > 0.62 && v < 0.94 && abs(u - 0.58) < 0.24) return SILK[4];
  return lacquer(q, v < 0.24 ? 0.2 : 0);
}

/**
 * A sabre of the Court, its grip at the origin, its point up along y and its edge to the front (+z): `long` from fist to point,
 * `back` how far its point is swept, `wide` its breadth at the guard, `keen` how far across it (up to 1) the bright edge begins. There is a groove of light down the flat of it.
 */
export function sabre({ long = 28, back = 3.4, wide = 0.92, grip = 4.4, disc = 1.9, steel = SILVER, spine = LACQUER, dark = 0, runes = 0, keen = 0.55 } = {}) {
  const way = (y) => clamp01((y - 1.1) / (long - 1.1));
  const mid = (t) => -back * t ** 1.9 + 0.5 * sin(PI * t) * 0.6;
  // It is cut off to its point from the back of the last tenth of it.
  const broad = (t) => wide * (1 - 0.18 * t) * (t < 0.9 ? 1 : 1 - ((t - 0.9) / 0.1) ** 1.6 * 0.96);
  const blade = {
    tag: 'steel', hard: true, across: (y, z) => (z - mid(way(y))) / max(0.1, broad(way(y))), way,
    d(x, y, z) {
      const t = way(y);
      const u = (z - mid(t)) / max(0.1, broad(t));
      const thick = u < 0 ? 0.36 : max(0.06, 0.36 - 0.3 * u);
      return max(abs(x) - thick, (abs(z - mid(t)) - broad(t)) * 0.85, 1 - y, y - long);
    },
  };
  return {
    K: 2.6, box: [-max(2.4, disc + 0.2), max(2.4, disc + 0.2), -grip - 3.4, long + 0.2, -back - max(1.6, wide + 0.5), max(2.6, disc + 0.2)], blend: 0.3, core: SILVER[1], skin: 1.8,
    shapes: [
      blade,
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(x) - 0.55, abs(z) - wide - 0.12, abs(y - 1.7) - 0.7) },
      { tag: 'disc', hard: true, d: (x, y, z) => max(hypot(x, z) - disc * (1 - 0.12 * abs(sin(atan2(x, z) * 4))), abs(y - 0.75) - 0.3) },
      path('grip', [[0, -grip, 0.35], [0, -grip * 0.4, 0], [0, 0.7, 0]], 0.58, 0.62, { hard: true }),
      path('cap', [[0, -grip + 0.2, 0.35], [0, -grip - 0.7, 0.45]], 0.72, 0.6, { hard: true }),
      // A tassel of violet silk.
      path('tassel', [[0, -grip - 0.7, 0.45], [0, -grip - 1.9, 0.9], [0, -grip - 3.2, 0.9]], 0.24, 0.62, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'collar': case 'cap': return silver(q, 0.04);
        case 'disc': { const r = hypot(x, z) / disc; return r > 0.8 ? silver(q, 0.1) : r > 0.62 ? LIGHT[1] : LACQUER[1]; }
        case 'tassel': return silk(q, 0.14 + 0.2 * sin(atan2(x, z) * 5));
        // Wound crosswise, so that the white under it shows in lozenges.
        case 'grip': { const a = atan2(x, z) / PI; return abs((((y * 0.62 + a + 20) % 1) + 1) % 1 - 0.5) + abs((((y * 0.62 - a + 20) % 1) + 1) % 1 - 0.5) < 0.42 ? WHITE[3] : SILK[2]; }
        default: {
          const u = q.shape.across(y, z);
          const t = q.shape.way(y);
          if (u < -0.44) return toneAt(spine, 0.5 + 0.3 * vnoise(y * 0.5, 0, 0, 3));
          if (y > 3.2 && t < 0.86 && abs(u + 0.14) < 0.27) {
            // The groove, lit; with `runes`, broken by them.
            if (!runes || (((y / runes) % 1) + 1) % 1 > 0.3) return LIGHT[t < 0.2 ? 1 : 2];
          }
          if (u > keen) return steel[5];
          // The line where it was hardened runs in waves.
          return u > keen - 0.35 + 0.12 * sin(y * 1.7) ? steel[4] : toneAt(steel, clamp01((dark || 0.56) + (x > 0 ? 0.06 : -0.06) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.2));
        }
      }
    },
  };
}
