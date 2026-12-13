/**
 * Volcanum weapons: glassy obsidian split by glowing lava cracks, edges still
 * molten, spire horns that run purple at the root to black to a gold point,
 * ash-membrane fins, and hearth cores that throw heat you can see.
 */
import { VOLC as P } from '../data/volcanum.js';
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, scaleCol, membrane, bowShape, crossbowShape, pathBlade, veins } from './monsterKit.js';
import { HILT, prof, outline, emboss, inlay, grip, wraps, lathe, gem, tooth, shape, poly, both } from './greatswordKit.js';
import { shaft, staffGrip, band, orb, motes } from './staffKit.js';

const SPIRE = { root: P.membrane, body: P.scale, tip: P.edge };

/** Glassy obsidian with molten edges and an optional lava channel down the middle. */
function obsidian(p, o = {}) {
  const { fuller = 0, molten = true, seed = 600 } = o;
  const { ed, u, x, y, z, top, bot, t } = p;
  if (molten && ed < 1.1) return { c: P.glowHi, g: true };
  if (molten && ed < 2) return { c: P.glow, g: true };
  if (fuller && u < fuller && t > 0.05 && t < 0.9) {
    if (!(top || bot)) return P.bellyDark;
    const crust = hash3(x >> 1, 0, z >> 1, seed) < 0.22;
    return crust ? J(P.belly, x, y, z, seed + 1, 0.05) : { c: hash3(x, y, z, seed + 2) < 0.35 ? P.glowHi : P.glow, g: true };
  }
  const facet = hash3(Math.floor((x + 50 + z * 0.4) / 4), Math.floor((z - x * 0.5) / 6), y > 0 ? 1 : 0, seed + 3);
  const base = facet < 0.14 ? P.scaleHi : facet < 0.6 ? P.blade : P.scale;
  return J(shade(base, top ? 1.12 : 0.85), x, y, z, seed + 4, 0.04);
}

/** Crack the dark stone of a finished piece with lava veins. */
function crack(c, test = null, o = {}) {
  veins(c, (x, y, z, col) => (test ? test(x, y, z, col) : true) && (col & 0xffffff) < 0x505060, { scale: o.scale ?? 0.11, width: o.width ?? 0.03, glow: P.glow, hot: P.glowHi, seed: o.seed ?? 601 });
}

/** Molten core: hot centre, cooling crust plates with glowing seams. */
function hearth(c, p, r, seed = 602) {
  tube(c, [p], r, (t, d, x, y, z) => {
    if (d < 0.55) return { c: d < 0.3 ? 0xfff2c0 : P.glowHi, g: true };
    if (d < 0.8) return { c: P.glow, g: true };
    const plate = hash3(x >> 1, y >> 1, z >> 1, seed) < 0.55;
    return plate ? J(P.belly, x, y, z, seed + 1, 0.05) : { c: P.glow, g: true };
  });
}

/** Hilt of black cinder scale with an ember ring. */
function cinderGrip(K, c, z0, z1, r) {
  K.rod(c, z0, z1, r, (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, z, 2, 603));
  for (const z of [z0, z1]) K.rod(c, z, z, r + 0.45, (x, y, zz) => J(P.trim, x, y, zz, 604, 0.04));
}

function spirePommel(c, z, len = 8) {
  horn(c, curve((t) => [0, 0, z - t * len], len), 3, 0.5, SPIRE, { ridges: 3 });
}

/** Horn guard the colour of cooling magma: glowing at the root, cooling to black. */
function magmaHorns(c, z, span, rise, r = 2.6) {
  for (const dir of [-1, 1]) {
    tube(c, curve((t) => [dir * (2 + t * span), 0, z + t * rise * t + Math.sin(t * Math.PI) * 2], span + rise), (t) => lerp(r, 0.6, t), (t, d, x, y, zz) => {
      if (t < 0.3) return { c: t < 0.15 ? P.glowHi : P.glow, g: true };
      if (t < 0.5) return J(P.belly, x, y, zz, 605, 0.05);
      return J(t > 0.88 ? P.edge : P.scale, x, y, zz, 606, 0.04);
    });
  }
}

function volcSword(K) {
  const c = K.ctx();
  cinderGrip(K, c, -6, 10, 2.1);
  spirePommel(c, -7);
  K.rod(c, 10, 14, 3.4, (x, y, z) => J(z === 12 ? P.trim : P.scale, x, y, z, 607, 0.04));
  magmaHorns(c, 12, 10, 8);
  sweep(c, {
    z0: 15, z1: 96,
    right: (t) => 5.6 * (1 - t ** 2.1) + 0.4,
    left: (t) => 3.6 * (1 - t ** 1.5) + 0.4,
    bend: (t) => 8 * t ** 2.1,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => obsidian(p, { fuller: 0.2 }),
  });
  crack(c, (x, y, z) => z > 16);
  return c.done();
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

function volcDual(K) {
  const c = K.ctx();
  cinderGrip(K, c, -4, 8, 1.8);
  spirePommel(c, -5, 5);
  K.rod(c, 9, 11, 3, (x, y, z) => J(P.trim, x, y, z, 611, 0.04));
  // A hooked talon blade, the edge weeping a thread of lava.
  pathBlade(c, {
    x0: 0, z0: 11, a0: 0.1, len: 56, turn: 1.25, side: -1,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 5.2 * (1 - f ** 1.6) + 0.5,
    paint: (p) => obsidian(p),
  });
  for (const [x, z] of [[-6, 30], [-5, 44], [-2, 56]]) tube(c, curve((t) => [x, -1, z - t * 4], 4), (t) => lerp(0.9, 0.4, t), () => ({ c: P.glow, g: true }));
  crack(c, (x, y, z) => z > 12, { seed: 612 });
  return c.done();
}

/** Caldera Maul: a volcano of a head, each striking face a crater holding the hearth core. */
function volcHammer(K) {
  const c = K.ctx();
  K.haft(c, K.THEMES.volcanum, -14, 62, 2, P.scaleLo, 0);
  cinderGrip(K, c, -12, 26, 2.3);
  spirePommel(c, -15, 9);
  for (let z = 50; z <= 84; z++)
    for (let y = -10; y <= 10; y++)
      for (let x = -13; x <= 12; x++) {
        const ax = Math.abs(x + 0.5);
        // Two cones meeting at the haft: wide at the striking faces.
        const rad = 6 + ax * 0.32 + (hash3(x >> 1, y >> 1, z >> 1, 613) - 0.5) * 1.6;
        const r = Math.hypot(y + 0.5, (z - 67) * 0.9);
        if (r > rad || ax > 12.5) continue;
        const crater = ax > 10.5 && r < rad - 2.4;
        if (crater) continue;
        const rim = ax > 10.5;
        c.set(x, y, z, rim ? J(P.scaleHi, x, y, z, 614, 0.05) : scaleCol(P.scaleLo, P.scale, P.scaleHi, x, y, z, 3, 615));
      }
  for (const dir of [-1, 1]) {
    hearth(c, [dir * 11, 0, 67], 6.2, 616 + dir);
    // Lava rivulets down the flanks.
    for (const [y, z] of [[9, 62], [-9, 72], [6, 76], [-7, 58]]) tube(c, curve((t) => [dir * (10 - t * 6), y * (1 - t * 0.15), z - t * 6], 8), 0.9, () => ({ c: P.glow, g: true }));
  }
  horn(c, curve((t) => [Math.sin(t * 1.8) * 2, 0, 82 + t * 22], 22), 4, 0.6, SPIRE, { ridges: 5 });
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (4 + t * 5), 0, 80 + t * 12], 12), 2.4, 0.5, SPIRE, { ridges: 3 });
  crack(c, (x, y, z) => z >= 50, { seed: 617 });
  return c.done();
}

/** Spire Lance: a twisted spire-horn head on a lava-veined shaft. */
function volcSpear(K) {
  const c = K.ctx();
  K.rod(c, -30, 104, 2, (x, y, z) => J(((x + y + z) & 7) === 0 ? P.scaleHi : P.scale, x, y, z, 618, 0.05));
  cinderGrip(K, c, -6, 30, 2.25);
  spirePommel(c, -30, 8);
  K.rod(c, 98, 104, 3.4, (x, y, z) => J(z === 101 ? P.trim : P.scale, x, y, z, 619, 0.04));
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    horn(c, curve((t) => [Math.cos(ang) * (3 + t * 4), Math.sin(ang) * (3 + t * 4), 102 + t * 9], 10), 1.8, 0.4, SPIRE, { ridges: 2 });
  }
  // The spire: a tall twisting horn, glowing seam spiralling up it.
  tube(c, curve((t) => [Math.sin(t * 3) * 1.2, Math.cos(t * 3) * 1.2, 104 + t * 48], 48), (t) => lerp(5.2, 0.6, t ** 0.9), (t, d, x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const seam = Math.abs(((ang + t * 14) % (Math.PI * 2 / 3) + Math.PI * 2) % (Math.PI * 2 / 3) - 1) < 0.22 && d > 0.6 && t < 0.85;
    if (seam) return { c: P.glow, g: true };
    if (t > 0.86) return J(P.edge, x, y, z, 620, 0.02);
    return J(t < 0.2 ? mix(P.membrane, P.scale, t / 0.2) : d > 0.8 ? P.scaleHi : P.scale, x, y, z, 621, 0.04);
  });
  crack(c, (x, y, z) => z > -28 && z < 98, { scale: 0.22, width: 0.05, seed: 622 });
  return c.done();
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

/** Emberfang Wand: a talon-thin wand with a drop of lava caught at the tip. */
function volcWand(K) {
  const c = K.ctx();
  cinderGrip(K, c, -6, 20, 1.8);
  spirePommel(c, -7, 5);
  K.rod(c, 21, 24, 2.6, (x, y, z) => J(P.trim, x, y, z, 627, 0.04));
  tube(c, curve((t) => [-Math.round(t * t * 6), 0, 24 + t * 30], 30), (t) => lerp(2.4, 0.8, t), (t, d, x, y, z) => {
    if (d > 0.82 && t > 0.1 && t < 0.92) return { c: t > 0.6 ? P.glowHi : P.glow, g: (x + z) % 3 === 0 };
    return J(t > 0.92 ? P.edge : mix(P.claw, P.scale, 0.55), x, y, z, 628, 0.04);
  });
  // Teardrop of lava hanging at the tip.
  tube(c, curve((t) => [-6, 0, 56 + t * 6], 6), (t) => Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.2)) * 3.2 + 0.3, (t, d) => ({ c: d < 0.5 ? 0xfff2c0 : t > 0.6 ? P.glowHi : P.glow, g: true }));
  for (const [x, y, z] of [[-10, 2, 64], [-3, -3, 66], [-7, 3, 68]]) K.ball(c, x, y, z, 0.9, P.glowHi, true);
  return c.done();
}

/** Cinder Shortbow: black cracked limbs strung with heated sinew. */
function volcShortbow(K) {
  const L = 32;
  const limbZ = (a) => -Math.round(14 * a ** 1.5) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * 7) : 0);
  return bowShape(K, {
    L,
    grip: 5,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < 0.6 ? 2.4 : 1.7, dz: g ? 4 : 3 }),
    paint: ({ a, x, y, z, grip }) => {
      if (grip) return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 3, z + 4, y, 2, 629);
      if (Math.abs(y) % 5 === 0 && a > 0.2) return { c: P.glow, g: true };
      return J(a > 0.9 ? P.edge : (Math.abs(y) & 1) ? P.scale : P.blade, x, y, z, 630, 0.04);
    },
    tips: (c, dir, y, z) => horn(c, curve((t) => [0, y + dir * t * 7, z + 1 + t * 4], 8), 1.9, 0.4, SPIRE, { ridges: 2 }),
    decor: (c) => hearth(c, [0, 0, 4], 2.4, 631),
    string: { color: P.glowHi, glow: true },
  });
}

/** Spire Wingbow: spire-horn limbs with ash-membrane wings. */
function volcLongbow(K) {
  const L = 44;
  const limbZ = (a) => -Math.round(21 * a ** 1.6) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.3 * 8) : 0);
  return bowShape(K, {
    L,
    grip: 6,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : Math.max(1.3, 2.8 * (1 - a) + 0.8), dz: g ? 4 : 3 }),
    paint: ({ a, x, y, z, k, grip }) => {
      if (grip) return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 3, z + 4, y, 2, 632);
      if (a < 0.25) return J(mix(P.membrane, P.scale, a / 0.25), x, y, z, 633, 0.04);
      if (a > 0.9) return J(P.edge, x, y, z, 634, 0.02);
      if (k === 2 && Math.abs(y) % 4 === 0) return { c: P.glow, g: true };
      return J(Math.floor(Math.abs(y) / 3) % 3 === 0 ? P.scaleHi : P.scale, x, y, z, 635, 0.04);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        for (let k = 6; k <= 34; k++) {
          const zc = limbZ(k / L) + 2;
          const reach = Math.round(Math.sin(((k - 6) / 28) * Math.PI) * 10 - (k % 7 < 3 ? 0 : 2));
          for (let q = 1; q <= reach; q++) c.set(0, dir * k, zc + q, k % 7 === 1 ? P.scale : q === reach ? P.membraneHi : J(P.membrane, k, q, dir, 636, 0.05));
        }
      }
      hearth(c, [0, 0, 4], 2.6, 637);
    },
    string: { color: P.glowHi, glow: true },
  });
}

/** Magmalock: cinder-scale stock, spire-horn prods and a lump of lava on the rail. */
function volcCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => (pistol ? scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 10, z, 2, 638) : scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 4, z, 2, 639)),
    prod: (a) => ({ z: 60 - 8 * a ** 1.6 + (a > 0.85 ? ((a - 0.85) / 0.15) * 4 : 0), th: a < 0.2 ? 6 : a < 0.7 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z, q }) => {
      if (a > 0.9) return J(P.edge, x, y, z, 640, 0.02);
      if (a < 0.22) return J(mix(P.membrane, P.scale, a / 0.22), x, y, z, 641, 0.04);
      if (q === 1 && y === 0 && x % 4 === 0) return { c: P.glow, g: true };
      return J(Math.floor(Math.abs(x) / 3) % 3 === 0 ? P.scaleHi : P.scale, x, y, z, 642, 0.04);
    },
    stringCol: P.glowHi,
    stringGlow: true,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(P.trim, x, z, 0, 643, 0.04));
      hearth(c, [0, 5, 40], 2.6, 644);
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 56; z <= 64; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, J(Math.abs(x + 0.5) > 3.5 ? P.trim : P.scaleHi, x, y, z, 645, 0.04));
      }
      for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (4 + t * 3), 3 + t * 4, 58 - t * 14], 16), 2.2, 0.5, SPIRE, { ridges: 4 });
      membrane(c, 18, 44, () => -2, (t) => -2 - Math.sin(t * Math.PI) * 6, 0, { body: P.membrane, edge: P.membraneHi, vein: P.scale }, { vein: 5 });
      membrane(c, 18, 44, () => 1, (t) => 1 + Math.sin(t * Math.PI) * 6, 0, { body: P.membrane, edge: P.membraneHi, vein: P.scale }, { vein: 5 });
      horn(c, curve((t) => [0, 0, -11 - t * 6], 6), 3.2, 1.2, SPIRE, { ridges: 2 });
      crack(c, (x, y, z) => z < 56 && z > -10, { scale: 0.2, width: 0.045, seed: 646 });
    },
  });
}

/** Ashfall Scythe: a great talon blade on a spire-horn haft, lava pooled at the joint. */
function volcScythe(K) {
  const c = K.ctx();
  tube(c, curve((t) => [0, 0, -14 + t * 106], 106), (t) => lerp(2.3, 2, t), (t, d, x, y, z) => J(z % 9 === 0 ? P.scaleHi : t < 0.15 ? mix(P.membrane, P.scale, t / 0.15) : P.scale, x, y, z, 647, 0.04));
  cinderGrip(K, c, -10, 22, 2.25);
  cinderGrip(K, c, 40, 54, 2.25);
  spirePommel(c, -15, 8);
  K.rod(c, 84, 94, 3.6, (x, y, z) => J(z === 89 ? P.trim : P.scale, x, y, z, 648, 0.04));
  hearth(c, [0, 0, 96], 4.2, 649);
  pathBlade(c, {
    x0: -2, z0: 94, a0: -1.15, len: 58, turn: -1.85, side: -1,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 13 * (1 - f ** 1.3) + 0.6,
    paint: (p) => obsidian(p, { fuller: 0 }),
  });
  // Ash membrane flag trailing from the socket.
  membrane(c, 70, 88, () => 3, (t) => 3 + Math.sin(t * Math.PI) * 9 + t * 2, 0, { body: P.membrane, edge: P.membraneHi, vein: P.scale }, { vein: 4 });
  crack(c, (x, y, z) => z > 80, { seed: 650 });
  return c.done();
}

export function volcWeapons(K) {
  return {
    volcsword: () => volcSword(K),
    volcgreatsword: () => volcGreatsword(K),
    volcdual: () => volcDual(K),
    volchammer: () => volcHammer(K),
    volcspear: () => volcSpear(K),
    volcstaff: () => volcStaff(K),
    volcwand: () => volcWand(K),
    volcshortbow: () => volcShortbow(K),
    volcbow: () => volcLongbow(K),
    volccrossbow: () => volcCrossbow(K),
    volcscythe: () => volcScythe(K),
  };
}

