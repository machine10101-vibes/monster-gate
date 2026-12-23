/**
 * Volcanum weapons: glassy obsidian split by glowing lava cracks, edges still
 * molten, spire horns that run purple at the root to black to a gold point,
 * ash-membrane fins, and hearth cores that throw heat you can see.
 */
import { VOLC as P } from '../data/volcanum.js';
import { J, lerp, mix, hash3, curve, tube, horn, scaleCol, veins } from './monsterKit.js';
import { HILT, prof, outline, emboss, inlay, grip, wraps, lathe, gem, tooth, shape, poly, both } from './greatswordKit.js';
import { shaft, staffGrip, band, orb, motes } from './staffKit.js';

const SPIRE = { root: P.membrane, body: P.scale, tip: P.edge };


/** Crack the dark stone of a finished piece with lava veins. */
function crack(c, test = null, o = {}) {
  veins(c, (x, y, z, col) => (test ? test(x, y, z, col) : true) && (col & 0xffffff) < 0x505060, { scale: o.scale ?? 0.11, width: o.width ?? 0.03, glow: P.glow, hot: P.glowHi, seed: o.seed ?? 601 });
}

function spirePommel(c, z, len = 8) {
  horn(c, curve((t) => [0, 0, z - t * len], len), 3, 0.5, SPIRE, { ridges: 3 });
}

/** Volcanum's wings flare out of the hearth core. The dark ribs stand proud of the violet membrane. */
function calderaGuard(c) {
  const wing = both(poly([[0, 9], [6, 8], [12, 11], [19, 10], [17, 15], [24, 17],
    [20, 21], [23, 32], [14, 26], [10, 19], [4, 16], [0, 17]]));
  const cells = shape([-24, 23, 8, 32], wing);
  for (const p of cells.values()) {
    const a = Math.abs(p.px);
    p.rib = Math.abs(p.pz - (10 + a * 0.43));
    p.lip = p.pz - a * 1.18;
  }
  emboss(c, cells, {
    layers: (p) => p.d < 1 ? 2 : p.rib < 1.6 || p.lip > 1 ? 6 : 4,
    paint: ({ d, rib, lip, x, y, z }) => {
      if (z > 28 || Math.abs(x + 0.5) > 22) return z > 29 ? P.edge : P.trim;
      if (rib < 0.65 && d > 1.25) return { c: P.glow, g: true };
      const col = d < 1 ? 0x998aa8 : d < 2 ? P.scaleLo : lip > 3 ? 0xec9536
        : rib < 1.5 || lip > 1 ? P.bladeDark : lip > -1 ? 0x9360ca : P.membrane;
      return J(col, x, y, z, 612, 0.04);
    },
  });
  // An octagonal vent, ringed in bronze. Both faces share the same heat gradient.
  const heart = shape([-9, 8, 6, 26], (x, z) => {
    const a = Math.abs(x), b = Math.abs(z - 15);
    return Math.max(a - 8, b - 9, a + b - 12);
  });
  emboss(c, heart, {
    layers: ({ d }) => d < 1 ? 6 : d < 3 ? 10 : 8,
    paint: ({ d, x, y, z }) => {
      const r = Math.abs(x + 0.5) + Math.abs(z - 15) * 0.72;
      if (r < 5.5 || (z >= 19 && Math.abs(x + 0.5) < 1.5)) return { c: r < 1.65 ? 0xfff5bd : r < 3 ? P.edge : r < 4.3 ? P.trim : 0xf13706, g: true };
      const col = d < 1 ? 0x887492 : d < 2 ? (z > 14 ? 0xffb64d : 0xbd541a) : d < 3 ? 0x633014 : P.scaleLo;
      return J(col, x, y, z, 613, 0.03);
    },
  });
}

/** Volcanum's Greatsword. A river of magma splits around a shard of glass, then rejoins at the point. */
function volcGreatsword(K) {
  const c = K.ctx();
  grip(K, c, { wrap: wraps.cord(0x78538d, P.scaleLo, 0.38, 620), ferrule: P.trim, riser: 0xce6127 });
  lathe(c, HILT.pommel - 9, HILT.pommel, prof([0, 1], [0.56, 5], [0.75, 4], [1, 3]),
    (x, y, z, q, t) => J(t < 0.16 ? P.edge : t > 0.85 ? P.trim : q > 0.77 ? 0x514469 : P.blade, x, y, z, 621, 0.04), 0.74);
  gem(c, 0, HILT.pommel - 4, 2.1, { core: P.glowHi, mid: P.glow, rim: P.belly, glint: 0xffffce }, { bezel: P.scaleLo });

  // Sweep the spire horns into the outline, so even the smallest tip joins the blade.
  const z0 = HILT.blade, z1 = 126;
  const right = prof([0, 5], [0.1, 10], [0.28, 9], [0.65, 11.6], [0.78, 11], [0.91, 7], [1, 0.6]);
  const left = prof([0, 4], [0.1, 8], [0.54, 9], [0.78, 7.5], [0.92, 4], [1, 0.2]);
  const bend = (t) => 1.8 * t ** 2;
  const cells = outline({ z0, z1, right, left, bend });
  for (const [x, z, length, width] of [[-5, 34, 14, 9], [-5, 51, 22, 12], [-5, 76, 17, 10], [-4, 94, 13, 8]]) {
    tooth(cells, x, z, [-0.71, 1], length, width);
  }
  const flow = prof([14, 0], [28, -1], [38, 1.5], [45, -1.5], [55, -0.5], [70, 0], [83, 2.5], [89, 0], [103, 3], [110, 2], [118, 5]);
  const width = prof([14, 2.8], [31, 3.1], [45, 1.8], [65, 2], [83, 1.9], [101, 1.5], [115, 1], [119, 0.75]);
  for (const p of cells.values()) {
    if (p.tag) continue;
    const a = Math.abs(p.x + 0.5 - flow(p.z));
    const split = Math.max(0, 4.6 - Math.abs(p.z - 64) * 0.32);
    p.heat = 1 - Math.abs(a - split) / width(p.z);
    p.facet = (p.z + Math.round(1.3 * Math.abs(p.off))) % 18;
  }
  emboss(c, cells, {
    layers: (p) => {
      if (p.d < 1.1) return 2;
      return p.d > 2.4 && !p.tag && p.heat < 0 ? 6 : 4;
    },
    paint: (p) => {
      const { x, y, z, d, t, heat, facet } = p;
      if (p.tag) {
        if (p.k > 0.79) return { c: p.k > 0.91 ? P.edge : P.trim, g: true };
        const col = d < 1 ? 0x8c7ca0 : d < 2 ? P.scaleLo : p.k > 0.44 ? P.membraneHi : P.membrane;
        return J(col, x, y, z, 625, 0.04);
      }
      if (p.side > 0 && d < 2.35) {
        if (d < 1) return { c: t > 0.86 ? 0xfff4c0 : mix(0xff6c0e, P.edge, t), g: true };
        return { c: mix(0x9a1310, P.glow, t), g: true };
      }
      if (heat >= 0 && z < 119) {
        const col = heat > 0.8 ? 0xffe789 : heat > 0.54 ? 0xff9913 : heat > 0.26 ? 0xff5106 : 0xe72a02;
        return { c: col, g: true };
      }
      if (d < 1.1) return J(0x776d88, x, y, z, 626, 0.035);
      if (z >= 58 && z <= 70 && Math.abs(x + 0.5) < 2.5) return x < 0 ? 0x746285 : 0x28192c;
      if (z < 116 && heat > -0.48) return J(0x872206, x, y, z, 627, 0.04);
      if (z < 116 && heat > -1) return J(P.bellyDark, x, y, z, 627, 0.04);
      const glass = facet < 1 ? 0x8e7da0 : facet < 3 ? 0x554968 : facet < 8 ? 0x393344 : facet < 13 ? 0x272133 : P.scaleLo;
      return J(glass, x, y, z, 628, 0.04);
    },
  });
  // Lava seeps into the fractures between plates, fading to red as it cools.
  for (const [z, dir, len] of [[29, 1, 7], [38, -1, 9], [46, 1, 8], [71, -1, 8], [79, 1, 7], [91, -1, 8], [100, 1, 6]]) {
    const root = Math.floor(flow(z)) + dir;
    for (let i = 1; i <= len; i++) {
      const h = z + Math.floor(i * 0.82) - (i > 3 ? 1 : 0);
      inlay(c, root + dir * i, h, { c: i < 3 ? P.trim : i < 6 ? P.glow : 0xd42a0a, g: true });
    }
  }
  calderaGuard(c);
  return { ...c.done(), greedy: true };
}

/**
 * Hearthcore Staff: three spire horns twist up round a hearth core, a ball of magma under drifting plates of
 * crust, over a crown of basalt columns. The core drips down a shaft of cracked obsidian.
 */
function volcStaff(K) {
  const c = K.ctx();
  const stone = (seed) => (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 2, seed) < 0.3 ? P.scaleHi : hash3(x, y, z >> 1, seed + 1) < 0.5 ? P.scale : P.scaleLo, x, y, z, seed + 2, 0.05);
  spirePommel(c, -14, 9);
  shaft(c, -14, 86, prof([0, 2.2], [0.1, 2], [0.86, 2], [1, 3]), stone(623));
  staffGrip(c, { wrap: (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, z, 2, 603), ferrule: P.trim, riser: P.edge });
  // Iron-dark bands, each set with embers.
  for (const z of [38, 54, 70]) band(c, z, 2, P.scaleHi, { h: 3, studs: 5, stud: { c: P.glowHi, g: true }, seed: 629 });
  // A crown of basalt columns round the socket, magma between them.
  shaft(c, 82, 90, prof([0, 3], [0.5, 3.6], [1, 4.4]), (x, y, z) => (z === 86 ? { c: P.glow, g: true } : stone(624)(x, y, z)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const h = 5 + Math.round(hash3(i, 0, 0, 630) * 6);
    const cx = Math.cos(a) * 5.2;
    const cy = Math.sin(a) * 5.2;
    tube(c, curve((t) => [cx, cy, 84 + t * h], h), 1.55, (t, d, x, y, z) => (t > 0.9 ? J(P.scaleHi, x, y, z, 631, 0.04) : stone(632 + i)(x, y, z)));
  }
  // Three spire horns, twisting as they climb: purple at the root, black, a gold point.
  for (let i = 0; i < 3; i++) {
    const a0 = i * 2.094 + 0.3;
    const R = (t) => 3.6 + Math.sin(t * 2.35) * 12.2;
    horn(c, curve((t) => [Math.cos(a0 + t * 0.9) * R(t), Math.sin(a0 + t * 0.9) * R(t), 90 + t * 36], 44), 3.5, 0.6, SPIRE, { ridges: 8, seed: 633 });
    // A lesser spur off the back of each.
    horn(c, curve((t) => [Math.cos(a0 + 0.2) * (7 + t * 7), Math.sin(a0 + 0.2) * (7 + t * 7), 96 + t * 3 - t * t * 6], 9), 1.9, 0.4, SPIRE, { ridges: 3, seed: 634 });
  }
  // The hearth core, and what runs out of it.
  orb(c, [0, 0, 111], 8.2, [0xffd040, 0xff9a14, 0xff5a0c, 0xd83406], { kind: 'crust', crust: 0x221a1c, cover: 0.6, seed: 625, glint: null });
  for (const [x, y, l] of [[2, 1, 17], [-2, -2, 12], [-1, 2, 8]]) {
    tube(c, curve((t) => [x, y, 104 - t * l], l), (t) => lerp(1.3, 0.55, t), (t) => ({ c: t < 0.3 ? 0xffb020 : P.glow, g: true }));
    K.ball(c, x, y, 104 - l - 1, 1.1, 0xffb020, true);
  }
  // Heat rising off it.
  tube(c, curve((t) => [Math.sin(t * 6) * 1.4 + 0.5, Math.cos(t * 5) * 1.2, 118 + t * 9], 10), (t) => lerp(2.4, 0.5, t), (t, d) => ({ c: t < 0.35 ? 0xffc030 : t < 0.7 ? 0xff8a14 : P.glow, g: true }));
  motes(c, [0, 0, 118], 9, 15, 16, [0xffc030, P.glow, 0xff8a14], 635, 0.6);
  crack(c, (x, y, z) => z < 84 && z > -12 && !(z >= -7 && z <= 31), { scale: 0.22, width: 0.05, seed: 626 });
  return c.done();
}

export function volcWeapons(K) {
  return {
    volcgreatsword: () => volcGreatsword(K),
    volcstaff: () => volcStaff(K),
  };
}

