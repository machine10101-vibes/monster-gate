import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { go, lerp3 } from './cutKit.js';
import { figure, flame, skull } from './furnish.js';
import { Wall, archPts, archRing, ashlar, battlement, block, coneRoof, corbels, corners, course, flat, fourWalls, onWall, paving, roundBattlement, roundCorbels, roundWall } from './falenstineKit.js';
import { pointedPath } from './dwarfKit.js';
import { TAU, buttress, footing, gateFace, horn, lancet, lavaCrack, portcullis, spike, trio, vault } from './castleParts.js';

/**
 * Hellspire: the Demon Knight's fortress. Black ashlar in iron bands, spikes on every edge, horns on every roof, lava in
 * the cracks and a gate that is also a mouth. Every piece faces +z and is turned into place by `raiseKeep` (keeps.js),
 * which also has its obstacles: the sizes each piece gives are those.
 */

const KS = 0.2;
const BLACK = [0x3a3a44, 0x31313a, 0x45454f, 0x2b2b33];
const JOINT = 0x17161b;
const TRIM = 0x50505c;
const IRON = 0x565864;
const DARK_IRON = 0x3a3b45;
const FANG = [0xd8d0bc, 0xc8bfa8, 0xe4dcc8];
const LAVA = [0xff4a14, 0xff6a1a, 0xff8a24, 0xffb236];
const GLASS = [0xff4a14, 0xff6a1a, 0xff9a2a, 0xffc85a];
const OBSIDIAN = [0x24242f, 0x1c1c26, 0x2e2e3c, 0x191920];
const HORN = [0x4a4048, 0x17141a];
const HOT = 0xff6a1a;
const O = [0, 0, 0];
const STONE = { row: 0.68, long: 1.3, tones: BLACK, mortar: JOINT, out: 0.026 };
const LIGHT = { color: TRIM, t: 0.22, out: 0.2, trans: 3, mull: 1, iron: true, sill: true };

/** An iron band along a wall, held by rivets. */
function band(K, wall, y, { h = 0.34, out = 0.1, step = 1.15, ends = false } = {}) {
  course(K, wall, y, { h, out, color: IRON, stuff: SKIN.IRON, slope: 0.02, ends });
  const n = Math.max(2, Math.round(wall.len / step));
  for (let k = 0; k < n; k++) K.turn(wall.at(((k + 0.5) / n) * wall.len, y + h / 2, out), wall.n, [[0.1, 0], [0.07, 0.06, shade(IRON, 1.35)], [0, 0.08, shade(IRON, 1.35)]], { sides: 6, stuff: SKIN.IRON });
}

/** The same round a drum of radius r about the origin of the frame. */
function hoop(K, r, y, { h = 0.36, out = 0.12, studs = 16 } = {}) {
  K.turn(O, 'y', [[r, y], [r + out, y + 0.03, IRON], [r + out, y + h - 0.03, IRON], [r, y + h, IRON]], { sides: 28, stuff: SKIN.IRON, smooth: false });
  for (let k = 0; k < studs; k++) {
    const a = ((k + 0.5) / studs) * TAU;
    spike(K, [Math.cos(a) * (r + out - 0.02), y + h / 2, Math.sin(a) * (r + out - 0.02)], 0.34, 0.09, { dir: [Math.cos(a), 0, Math.sin(a)], iron: shade(IRON, 1.15), sides: 5, collar: false });
  }
}

/** A spiked parapet on corbels along a wall. */
function parapet(K, wall, y, { out = 0.4, h = 1.05, m = 0.85, ends = false, step = 0.9, tall = 1.7, every = 1 } = {}) {
  corbels(K, wall, y, { step, w: 0.34, h: 0.56, out: out - 0.03, color: TRIM });
  const e = ends ? out : 0;
  const f = new Wall(wall.at(-e, 0, out), wall.u, wall.len + e * 2);
  block(K, f, 0, f.len, y, y + 0.3, -out - 0.1, 0.06, IRON, { skip: 'a', stuff: SKIN.IRON });
  ashlar(K, f, y + 0.3, y + h, { ...STONE, row: 0.4, long: 1, seed: 5 });
  K.next();
  K.of(SKIN.STONE, wall.u).face([f.at(0, y + 0.3, -0.44), f.at(f.len, y + 0.3, -0.44), f.at(f.len, y + h, -0.44), f.at(0, y + h, -0.44)], go(O, wall.n, -1), BLACK[1]);
  K.face([f.at(0, y + h, -0.44), f.at(f.len, y + h, -0.44), f.at(f.len, y + h, 0), f.at(0, y + h, 0)], [0, 1, 0], TRIM);
  K.of();
  const [w, gap] = [0.95, 0.7];
  battlement(K, f, y + h, { w, gap, h: m, thick: 0.44, color: BLACK[0], cap: TRIM });
  const n = Math.max(2, Math.round((f.len + gap) / (w + gap)));
  for (let k = 0; k < n; k += every) spike(K, f.at(w / 2 + (k * (f.len - w)) / (n - 1), y + h + m - 0.02, -0.22), tall, 0.17, { iron: IRON });
}

/** A horned skull in relief on a wall, embers in its sockets. */
const skullOn = (K, G, wall, l, y, s, { horns = 1, out = 0.06, jaw = true } = {}) => onWall(K, wall, l, y, out, () => G.in(wall.at(l, y, out), Math.atan2(wall.n[0], wall.n[2]), () => skull(K, { s, bone: FANG[0], eyes: 0xff3a10, G, jaw, horns, horn: 0x5a4a44 })));

/** An obsidian spire: black tiles, lava running down it in spirals between iron ribs, horns curling out at its eaves. */
function spire(K, G, c, y0, r, y1, { ribs = 8, twist = 3, tip = 4, horns = 4, reach = 2.2, rise = 4, seed = 1, wide = 0.7, row = 0.72 } = {}) {
  const flare = 0.1;
  const R = (t) => r * ((1 - t) * (1 - flare) + flare * (1 - t) ** 5);
  coneRoof(K, c, y0, r, y1, { tones: OBSIDIAN, row, wide, seed, inner: r - 0.5, flare, wood: 0x2a2226 });
  const P = (a, t, o) => [c[0] + Math.cos(a) * (R(t) + o), y0 + (y1 - y0) * t, c[2] + Math.sin(a) * (R(t) + o)];
  const n = 13;
  for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU;
    const w = 0.4 * (r / 4);
    G.of(SKIN.BARE);
    for (let j = 0; j < n; j++) {
      // A run of lava: wide where it pools, thin where it falls.
      const [t0, t1] = [0.03 + (j / n) * 0.9, 0.03 + ((j + 1) / n) * 0.9];
      const half = (t) => (w * (0.55 + 0.45 * Math.sin(t * 22 + k * 2)) * (1 - t) ** 0.5) / Math.max(0.3, R(t)) / 2;
      const q = (t, s) => P(a + t * twist + s * half(t), t, 0.105);
      G.next();
      G.face([q(t0, -1), q(t0, 1), q(t1, 1), q(t1, -1)], [Math.cos(a + t0 * twist), 0.4, Math.sin(a + t0 * twist)], LAVA[Math.floor(hash3(j, k, seed, 821) * 4)]);
    }
    G.of();
    const b = a + TAU / ribs / 2;
    K.line(Array.from({ length: 13 }, (_, j) => P(b + (j / 12.4) * twist, j / 12.4, 0.12)), (t) => 0.1 * (r / 4) * (1.2 - t * 0.7), IRON, { sides: 4, stuff: SKIN.IRON });
  }
  for (let k = 0; k < horns; k++) {
    const a = ((k + 0.5) / horns) * TAU;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const at = (q, y) => [c[0] + d[0] * q, y, c[2] + d[2] * q];
    horn(K, G, [at(r * 0.86, y0 + 0.2), at(r + reach * 0.95, y0 + rise * 0.05), at(r + reach, y0 + rise)], 0.55 * (r / 4) + 0.08, HORN, { hot: HOT });
  }
  const top = [c[0], y1 - (y1 - y0) * 0.07, c[2]];
  K.turn(top, 'y', [[r * 0.13, 0], [r * 0.16, tip * 0.09, shade(IRON, 1.15)], [r * 0.09, tip * 0.16, IRON], [r * 0.12, tip * 0.3, IRON], [r * 0.05, tip * 0.42, IRON], [0, tip * 1.05, shade(IRON, 1.3)]], { sides: 7, stuff: SKIN.IRON });
  G.orb(go(top, [0, 1, 0], tip * 0.3), [r * 0.08, r * 0.12, r * 0.08], 0xffb236, { rows: 4, sides: 7 });
}

/* --------------------------------- walls --------------------------------- */

export function buildDemonWall(len, seed = 1) {
  const [K, G, W] = trio(seed + 220);
  const L = len * KS;
  const z = 1.8;
  const front = new Wall([-L / 2, 0, z], [1, 0, 0], L);
  const back = new Wall([L / 2, 0, -z], [-1, 0, 0], L);
  footing(K, front, 1.3, 0.2, BLACK, TRIM, { seed, wide: 0, mortar: JOINT });
  footing(K, back, 1.0, 0.18, BLACK, TRIM, { seed: seed + 1, wide: 0, mortar: JOINT });
  ashlar(K, front, 1.3, 8, { ...STONE, seed: seed + 2 });
  ashlar(K, back, 1, 8.1, { ...STONE, seed: seed + 3 });
  band(K, front, 6.1);
  band(K, back, 6.4);
  parapet(K, front, 8, { every: 2 });
  course(K, back, 8, { h: 0.24, out: 0.16, color: TRIM, ends: false });
  block(K, back, 0, L, 8.24, 8.85, -0.38, 0.02, BLACK[0], { skip: 'n' });
  paving(K, -L / 2, -z, L / 2, z + 0.1, 8.25, { tones: BLACK.map((c) => shade(c, 0.86)), size: 1.5 });
  const n = Math.max(2, Math.round(L / 7.3));
  for (let k = 1; k < n; k++) {
    const l = (k * L) / n;
    buttress(K, front, l, [[3.2, 1.0, 0.8], [5.6, 0.82, 0.74], [7.6, 0.6, 0.62]], BLACK, { trim: IRON, band: SKIN.IRON });
    // A great spike over it, a pair of fangs in its breast.
    K.in([l - L / 2, 7.4, z + 0.55], 0, () => {
      K.turn(O, 'y', [[0.62, 0], [0.62, 0.3, TRIM, SKIN.STONE], [0.44, 0.42, TRIM, SKIN.STONE], [0.5, 0.6, IRON], [0.3, 1.5, IRON], [0.36, 1.62, shade(IRON, 1.2)], [0.36, 1.78, shade(IRON, 1.2)], [0.24, 1.9, IRON], [0.05, 4.1, shade(IRON, 1.3)]], { sides: 6, stuff: SKIN.IRON });
      for (let q = 0; q < 6; q++) {
        const a = ((q + 0.5) / 6) * TAU;
        spike(K, [Math.cos(a) * 0.32, 1.7, Math.sin(a) * 0.32], 0.42, 0.08, { dir: [Math.cos(a), 0.7, Math.sin(a)], sides: 5, collar: false });
      }
    });
    G.orb([l - L / 2, 11.62, z + 0.55], [0.12, 0.2, 0.12], 0xffb236, { rows: 4, sides: 6 });
    for (const s of [-1, 0, 1]) K.turn([l - L / 2 + s * 0.42, 4.55, z + 0.84], [0, -0.96, 0.28], [[0.15, 0], [0.11, 0.3, FANG[0]], [0, 0.78 - Math.abs(s) * 0.12, FANG[2]]], { sides: 6, stuff: SKIN.BONE });
    buttress(K, back, L - l, [[6.2, 0.42, 0.6]], BLACK, { trim: IRON, band: SKIN.IRON, slope: 0.4 });
  }
  for (let k = 0; k < n; k++) {
    const l = ((k + 0.5) * L) / n;
    if (k % 2 === (n > 4 ? 1 : 0)) {
      skullOn(K, G, front, l, 3.4, 1.7);
      for (const s of [-1, 1]) {
        lancet(K, W, front, l + s * 1.95, 2.5, 0.42, 2.8, GLASS, { ...LIGHT, trans: 2, mull: 0 });
        // Chains from the band to the skull's horns.
        K.chain([front.at(l + s * 1.5, 6.1, 0.16), front.at(l + s * 1.25, 5.3, 0.22), front.at(l + s * 0.9, 5.15, 0.22)], 0.16, IRON);
      }
    } else {
      for (const s of [-1, 1]) lancet(K, W, front, l + s * 0.95, 2.5, 0.42, 2.9, GLASS, { ...LIGHT, trans: 2, mull: 0 });
      lavaCrack(K, G, front, l + 2.0, 1.35, 3.6, seed * 9 + k, { w: 0.17 });
      lavaCrack(K, G, front, l - 2.1, 1.35, 2.2, seed * 9 + k + 40, { w: 0.13 });
    }
    const b = L - l;
    archRing(K, back, archPts(b, 1.6, Math.min(4, L / n - 2.2), 4.2, 'point', 8), { t: 0.24, out: 0.16, color: TRIM, foot: true });
    if (k % 2) lavaCrack(K, G, back, b + 0.3, 1.2, 3.4, seed * 11 + k, { w: 0.15 });
    else skullOn(K, G, back, b, 2.7, 1.2);
  }
  for (const [x, s] of [[-L / 2, -1], [L / 2, 1]]) K.of(SKIN.STONE).face([[x, 0, -z], [x, 0, z], [x, 8.3, z], [x, 8.3, -z]], [s, 0, 0], BLACK[1]);
  K.of();
  return { parts: pieces(K, G, W), w: L, d: 18 * KS, h: 51 * KS };
}

/* -------------------------------- towers --------------------------------- */

export function buildDemonTower(seed = 1) {
  const [K, G, W] = trio(seed + 240);
  const r = 3.8;
  K.turn(O, 'y', [[4.4, 0], [4.36, 1.3, shade(BLACK[1], 0.96)], [4.38, 1.34, IRON, SKIN.IRON], [4.36, 1.58, IRON, SKIN.IRON], [3.84, 2.4, TRIM]], { sides: 28, stuff: SKIN.STONE });
  roundWall(K, O, r, 2.3, 17, { ...STONE, seed: seed + 3 });
  hoop(K, r, 6.5);
  hoop(K, r, 11.4);
  [[2.9, 0], [7.6, 0.125], [12.4, 0]].forEach(([y, off], q) => {
    for (let k = 0; k < 4; k++) {
      lancet(K, W, flat(O, r + 0.05, (k / 4 + off) * TAU, 1.6), 0.8, y, 0.5, 3, GLASS, { ...LIGHT, trans: 2, mull: 0, hood: q === 1 });
      const f = flat(O, r - 0.02, (k / 4 + off + 0.125) * TAU, 2.4);
      if ((k + q) % 2) lavaCrack(K, G, f, 1.2, y - 0.4, 3.3, seed * 17 + q * 5 + k, { w: 0.15, d: 0.1 });
      else if (q === 1) skullOn(K, G, f, 1.2, y + 0.6, 1.3, { out: 0.05 });
    }
  });
  roundCorbels(K, O, r, 17, { m: 20, out: 0.68, h: 0.9, w: 0.4, color: TRIM });
  const R = 4.55;
  K.turn(O, 'y', [[r - 0.2, 17], [R, 17, shade(TRIM, 0.8)], [R + 0.07, 17.04, IRON, SKIN.IRON], [R + 0.07, 17.4, IRON, SKIN.IRON], [R - 0.06, 17.46, TRIM], [R - 0.62, 17.46, TRIM], [R - 0.62, 18.6, 0x1a171b, SKIN.DARK]], { sides: 28, stuff: SKIN.STONE, smooth: false });
  roundWall(K, O, R - 0.08, 17.46, 18.6, { ...STONE, row: 0.5, long: 1, seed: 9 });
  K.turn(O, 'y', [[R - 0.04, 18.6], [R - 0.5, 18.62, TRIM], [R - 0.5, 17.6, BLACK[1]]], { sides: 28, stuff: SKIN.STONE, smooth: false });
  const m = 14;
  roundBattlement(K, O, R - 0.04, 18.6, { m, h: 1.05, thick: 0.44, color: BLACK[0], cap: TRIM });
  for (let k = 0; k < m; k++) {
    const a = ((k + 0.5) / m) * TAU;
    spike(K, [Math.cos(a) * (R - 0.25), 19.6, Math.sin(a) * (R - 0.25)], 1.5, 0.16);
  }
  spire(K, G, O, 18.4, 4.0, 34.4, { tip: 5, seed });
  return { parts: pieces(K, G, W), r: 4.4, h: 197 * KS };
}

/** A square tower in iron bands with burning lights, a spiked parapet, a black spire with horns. */
function squareTower(K, G, W, cx, cz, w, d, top, peak, tip, lights, { seed = 1, from = {}, bands = [], sides = ['front', 'back', 'left', 'right'], lit = sides } = {}) {
  const F = fourWalls(w, d, 0, cx, cz);
  for (const [i, s] of sides.entries()) {
    const f = F[s];
    const y0 = from[s] ?? 1.6;
    if (y0 < 2) footing(K, f, 1.6, 0.2, BLACK, TRIM, { seed: seed + i, mortar: JOINT });
    ashlar(K, f, y0, top - 0.1, { ...STONE, seed: seed + i * 3 });
    for (const y of bands) if (y > y0) band(K, f, y, { h: 0.4, out: 0.12, ends: true });
    parapet(K, f, top, { out: 0.28, h: 0.7, m: 0.8, ends: true, step: 0.75, tall: 1.3, every: 2 });
    if (!lit.includes(s)) continue;
    for (const [y, ww, h, n = 1] of lights) if (y >= y0) for (let k = 0; k < n; k++) lancet(K, W, f, f.len / 2 + (k - (n - 1) / 2) * (ww + 0.6), y, ww, h, GLASS, { ...LIGHT, hood: true, trans: h > 4 ? 4 : 2, mull: ww > 0.8 ? 1 : 0 });
  }
  K.in([cx, 0, cz], 0, () => corners(K, w, d, 1.6, top - 0.1, { row: 0.78, tones: [TRIM, BLACK[2], shade(TRIM, 0.9)] }));
  paving(K, cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, top + 0.3, { tones: BLACK.map((c) => shade(c, 0.86)) });
  const r = Math.min(w, d) / 2 - 0.1;
  spire(K, G, [cx, 0, cz], top + 0.5, r, peak, { ribs: 6, twist: 2.2, tip, horns: 4, reach: 1.1, rise: 2.8, seed, wide: 0.6, row: 0.66 });
}

/* ------------------------------- gatehouse ------------------------------- */

/** An eye cut in the wall: a lidded almond full of fire with a slit pupil, `w` wide, the side `s` of the face it is on. */
function eye(K, G, wall, l, y, w, s) {
  onWall(K, wall, l, y, 0, () => G.in(wall.at(l, y, 0), Math.atan2(wall.n[0], wall.n[2]), () => {
    const h = w * 0.36;
    const tilt = 0.3 * s;
    const q = (x, yy, z) => [x * Math.cos(tilt) - yy * Math.sin(tilt), x * Math.sin(tilt) + yy * Math.cos(tilt), z];
    const n = 8;
    const up = (t) => Math.sin(t * Math.PI) ** 0.8 * h * 0.5;
    const lo = (t) => -(Math.sin(t * Math.PI) ** 0.9) * h * 0.62;
    const x = (t) => (t - 0.5) * w;
    G.of(SKIN.BARE);
    K.of(SKIN.STONE);
    for (let k = 0; k < n; k++) {
      const [a, b] = [k / n, (k + 1) / n];
      const mid = 1 - Math.abs((a + b) / 2 - 0.5) * 2;
      G.face([q(x(a), lo(a), 0.1), q(x(b), lo(b), 0.1), q(x(b), up(b), 0.1), q(x(a), up(a), 0.1)], [0, 0, 1], mid > 0.6 ? 0xffd05a : mid > 0.25 ? 0xff8a24 : 0xff3a10);
      // The lids: heavy above, thinner below, leaning out over the fire.
      const t = 0.42 * (w / 2.4);
      K.next();
      K.hexa([q(x(a), up(a), 0), q(x(b), up(b), 0), q(x(b), up(b) - 0.05, 0.62), q(x(a), up(a) - 0.05, 0.62), q(x(a), up(a) + t, 0), q(x(b), up(b) + t, 0), q(x(b), up(b) + t * 0.8, 0.5), q(x(a), up(a) + t * 0.8, 0.5)], BLACK[k % 3], { skip: 'a' });
      K.hexa([q(x(a), lo(a) - t * 0.7, 0), q(x(b), lo(b) - t * 0.7, 0), q(x(b), lo(b) - t * 0.5, 0.36), q(x(a), lo(a) - t * 0.5, 0.36), q(x(a), lo(a), 0), q(x(b), lo(b), 0), q(x(b), lo(b), 0.42), q(x(a), lo(a), 0.42)], BLACK[(k + 1) % 3], { skip: 'a' });
    }
    K.of(SKIN.DARK).hexa([q(-w * 0.03, -h * 0.5, 0.1), q(w * 0.03, -h * 0.5, 0.1), q(w * 0.045, 0, 0.16), q(-w * 0.045, 0, 0.16), q(-w * 0.02, h * 0.42, 0.1), q(w * 0.02, h * 0.42, 0.1), q(w * 0.03, h * 0.3, 0.16), q(-w * 0.03, h * 0.3, 0.16)], 0x140a08);
    K.of();
    G.of();
  }));
}

/** Teeth down the edge of a pointed way: long ones by its corners, short ones over its middle, each a curved cone. */
function teeth(K, [hw, spring, rise], z, { n = 11, long = 1.5, short = 0.8, lean = 0.12 } = {}) {
  const path = pointedPath(hw + 0.12, spring, rise, { jamb: 1, n: 14 }).slice(1, -1);
  for (let k = 0; k < n; k++) {
    const t = ((k + 0.5) / n) * (path.length - 1);
    const q = Math.floor(t);
    const [a, b] = [path[q], path[q + 1]];
    const p = [a[0] + (b[0] - a[0]) * (t - q), a[1] + (b[1] - a[1]) * (t - q), z];
    const edge = Math.abs(k - (n - 1) / 2) / ((n - 1) / 2);
    const l = edge > 0.55 && edge < 0.85 ? long : short * (0.85 + (k % 3) * 0.15);
    const c = FANG[k % 3];
    K.line(Array.from({ length: 6 }, (_, j) => [p[0] - Math.sign(p[0]) * lean * (j / 5) * l, p[1] + 0.12 - (j / 5) * l, z + Math.sin((j / 5) * 2.2) * 0.14 * l]), (w) => 0.2 * (l / 1.2) ** 0.4 * (1 - w) ** 0.7 + 0.012, (w) => mix(shade(c, 0.8), 0xf6eedc, w), { sides: 7, stuff: SKIN.BONE });
  }
}

export function buildDemonGate(seed = 3) {
  const [K, G, W] = trio(seed + 260);
  const way = [3.2, 5.6, 3.2];
  const top = 16.4;
  const [z0, z1] = [-4.8, 3.6];
  const orders = [[0.44, 0.14, [TRIM, BLACK[2]]], [0.18, 0.3, IRON, SKIN.IRON], [0.55, 0.42, [BLACK[0], BLACK[2], BLACK[1]]]];
  K.in([0, 0, z1], 0, () => gateFace(K, 5.3, top, way, BLACK, JOINT, orders, { seed }));
  K.in([0, 0, z0], Math.PI, () => gateFace(K, 8.4, top, way, BLACK, JOINT, orders, { seed: seed + 5 }));
  vault(K, way, z0, z1, BLACK, { bays: 5, rib: [TRIM, BLACK[2]] });
  portcullis(K, way, 0.2, 6.4, { metal: DARK_IRON, tip: 0xa8acb6 });
  teeth(K, way, z1 + 0.32, {});
  K.in([0, 0, z0], Math.PI, () => teeth(K, way, 0.3, { n: 9, long: 1.1, short: 0.7 }));
  const front = new Wall([-5.2, 0, z1], [1, 0, 0], 10.4);
  const back = new Wall([8.4, 0, z0], [-1, 0, 0], 16.8);
  // The face over the mouth: burning eyes under a brow, a ridged nose between them.
  for (const s of [-1, 1]) {
    eye(K, G, front, 5.2 + s * 2.65, 13.0, 3.1, s);
    // Brows of piled stone running up into the horns.
    for (let k = 0; k < 4; k++) {
      const [a, b] = [k / 4, (k + 1) / 4];
      const p = (t) => [s * (0.75 + t * 4.2), 13.3 + t * 1.9 + Math.sin(t * 3) * 0.25, z1];
      K.of(SKIN.STONE).bar(go(p(a), [0, 0, 1], 0.42), go(p(b), [0, 0, 1], 0.42), 0.95 - k * 0.08, 0.72 - k * 0.05, BLACK[(k * 2) % 4], { up: [0, 1, 0] });
    }
    K.of();
    for (let k = 0; k < 4; k++) spike(K, [s * (1.5 + k * 1.05), 14.25 + k * 0.42, z1 + 0.62], 0.9, 0.16, { dir: [s * 0.15, 0.8, 0.6] });
    // Tusks up out of the jambs.
    horn(K, G, [[s * 4.45, 4.3, z1 + 0.2], [s * 4.75, 4.4, z1 + 1.35], [s * 4.35, 6.9, z1 + 1.15]], 0.42, [0x8a7c68, 0xf0e8d4], { n: 9, rings: 3 });
    // The great horns.
    horn(K, G, [[s * 1.9, 16.7, 2], [s * 5.7, 18.6, 3], [s * 3.3, 26.4, 1.8]], 0.78, HORN, { hot: HOT, n: 20, sides: 9, rings: 12 });
    for (const x of [4, 6.4]) lancet(K, W, back, 8.4 + s * x, 10.4, 0.8, 4, GLASS, { ...LIGHT, hood: true, mull: 0 });
    const f = s < 0 ? new Wall([-8.4, 0, z0], [0, 0, 1], 3.7) : new Wall([8.4, 0, -1.1], [0, 0, -1], 3.7);
    ashlar(K, f, 0, top, { ...STONE, seed: seed + 9 + s });
    lancet(K, W, f, 1.7, 10.4, 0.8, 4, GLASS, { ...LIGHT, hood: true, mull: 0 });
    lavaCrack(K, G, f, 1.8, 0.3, 6, seed + 30 + s, { w: 0.2 });
    parapet(K, f, top, { out: 0.3, h: 0.8, m: 0.9 });
  }
  for (let k = 0; k < 4; k++) {
    const y = 10.55 + k * 0.85;
    const [a, b] = [0.62 - k * 0.09, 0.62 - (k + 1) * 0.09];
    const [d, e] = [1.15 - k * 0.2, 1.15 - (k + 1) * 0.2];
    K.next();
    K.of(SKIN.STONE).hexa([[-a, y, z1], [a, y, z1], [a * 0.5, y, z1 + d], [-a * 0.5, y, z1 + d], [-b, y + 0.84, z1], [b, y + 0.84, z1], [b * 0.5, y + 0.84, z1 + e], [-b * 0.5, y + 0.84, z1 + e]], BLACK[k], { skip: 'a' });
  }
  for (const s of [-1, 1]) G.of(SKIN.BARE).disc([s * 0.3, 10.72, z1 + 0.93], [s * 0.72, -0.1, 0.68], 0.13, 0xff5a14, { sides: 7 });
  G.of();
  K.of();
  band(K, back, 9.8, { h: 0.4, ends: true });
  skullOn(K, G, back, 8.4, 10.7, 3.2, { horns: 1.2 });
  parapet(K, front, top, { out: 0.34, h: 0.8, m: 0.9, tall: 1.9 });
  parapet(K, back, top, { out: 0.3, h: 0.8, m: 0.9, every: 2 });
  paving(K, -8.4, z0, 8.4, z1, top + 0.3, { tones: BLACK.map((c) => shade(c, 0.86)) });
  for (const s of [-1, 1]) {
    squareTower(K, G, W, s * 7.6, 1.8, 4.5, 5.7, 23, 33.4, 4.2, [[12.4, 1.0, 4.4], [18.8, 1.0, 2.9]], { seed: seed + 20 + s, bands: [8.6, 17.5], from: { back: top + 0.3, [s < 0 ? 'right' : 'left']: 1.6 }, lit: ['front', 'back', s < 0 ? 'left' : 'right'] });
    const f = new Wall([s * 7.6 - 2.25, 0, 1.8 + 2.85], [1, 0, 0], 4.5);
    archRing(K, f, archPts(2.25, 1.9, 2.7, 6.0, 'point', 8), { t: 0.24, out: 0.18, color: TRIM, foot: true });
    skullOn(K, G, f, 2.25, 4.0, 1.9);
    for (const x of [-0.75, 0.05, 0.8]) lavaCrack(K, G, f, 2.25 + x, 1.95, 1.9 + (x > 0.5 ? 0.6 : 0), seed + 50 + Math.round(x * 9) + s, { w: 0.13 });
  }
  return { parts: pieces(K, G, W), w: 88 * KS, d: 50 * KS, passage: 32 * KS, h: 120 * KS };
}

/* ---------------------------------- keep --------------------------------- */

export function buildDemonKeep(seed = 5) {
  const [K, G, W] = trio(seed + 280);
  const [x1, z0, z1, T1, T2, T3] = [10.4, -9, 9, 12.4, 20.8, 30];
  // Three storeys, each set back from the one under it.
  const F = fourWalls(x1 * 2, z1 - z0);
  const way = [3.0, 7.2, 3.6];
  const orders = [[0.4, 0.12, [TRIM, BLACK[2]]], [0.18, 0.28, IRON, SKIN.IRON], [0.46, 0.4, [BLACK[0], BLACK[2], BLACK[1]]], [0.4, 0.55, [TRIM, BLACK[0]]]];
  K.in([0, 0, z1], 0, () => gateFace(K, x1, T1, way, BLACK, JOINT, orders, { seed }));
  vault(K, way, z1 - 2.6, z1, BLACK, { bays: 3 });
  // Fire fills the way in, brightest at its foot, with flames standing before it.
  const half = pointedPath(way[0], way[1], way[2], { jamb: 7, n: 8 }).slice(0, 16);
  W.of(SKIN.BARE);
  for (let k = 0; k < 15; k++) {
    const [a, b] = [half[k], half[k + 1]];
    if (b[1] < 2.9) continue;
    const t = Math.min(1, Math.max(0, (b[1] - 3) / 7.5));
    W.face([[-a[0], a[1], z1 - 2.58], [a[0], a[1], z1 - 2.58], [b[0], b[1], z1 - 2.58], [-b[0], b[1], z1 - 2.58]], [0, 0, 1], mix(0xffc850, 0xd8300c, t));
  }
  K.box(-3, 2.5, z1 - 2.6, 3, 3, z1 + 0.05, BLACK[1], { stuff: SKIN.STONE });
  for (let k = 0; k < 5; k++) flame(G, [-2.1 + k * 1.05, 3, z1 - 2.0 + (k % 2) * 0.3], 2.4 + ((k * 7) % 3) * 0.6, 0.6, [0xff5a14, 0xff9a24, 0xffd860], { seed: k + 3 });
  teeth(K, [way[0], way[1], way[2]], z1 + 0.3, { n: 9, long: 1.5, short: 0.9 });
  for (const s of [-1, 1]) horn(K, G, [[s * 3.75, 3.1, z1 + 0.35], [s * 4.35, 3.4, z1 + 1.5], [s * 3.5, 6.1, z1 + 1.35]], 0.4, [0x8a7c68, 0xf0e8d4], { n: 9, rings: 3 });
  skullOn(K, G, F.front, x1, 10.9, 4.2, { horns: 1.3, out: 0.3 });
  const lights = (f, list) => list.forEach(([l, y, w, h]) => lancet(K, W, f, l, y, w, h, GLASS, { ...LIGHT, hood: true, trans: h > 4 ? 4 : 3, mull: w > 0.95 ? 1 : 0 }));
  for (const [i, f] of [F.front, F.back, F.left, F.right].entries()) {
    const m = f.len / 2;
    if (i) {
      footing(K, f, 1.4, 0.3, BLACK, TRIM, { seed: seed + i, mortar: JOINT });
      ashlar(K, f, 1.4, T1, { ...STONE, seed: seed + 4 + i });
      band(K, f, 5.2, { h: 0.42, out: 0.12 });
    } else for (const s of [-1, 1]) {
      const g = new Wall(f.at(m + (s < 0 ? -x1 : 4.7), 0), f.u, x1 - 4.7);
      footing(K, g, 1.4, 0.3, BLACK, TRIM, { seed: seed + s, wide: 0, mortar: JOINT });
      band(K, g, 11.4, { h: 0.42, out: 0.12 });
    }
    parapet(K, f, T1, { out: 0.36, h: 0.95, m: 0.95, ends: true, every: 2 });
    // Pilasters with a spike on each, burning lights between them, cracks in the wall.
    const at = i === 0 ? [-9.6, -5.6, 5.6, 9.6] : i === 1 ? [-9.6, -4.8, 0, 4.8, 9.6] : [-8.2, -2.8, 2.8, 8.2];
    for (const x of at) {
      buttress(K, f, m + x, [[5, 0.62, 0.6], [11.6, 0.44, 0.52]], BLACK, { trim: IRON, band: SKIN.IRON });
      const p = f.at(m + x, 13.6, 0.5);
      spike(K, p, 3.8, 0.34);
      for (const y of [7.4, 8.4, 9.4]) spike(K, f.at(m + x, y, 0.44), 0.55, 0.13, { dir: go([0, 0.35, 0], f.n, 1), collar: false });
    }
    if (i === 0) lights(f, [[m - 7.6, 4.6, 1.05, 5.2], [m + 7.6, 4.6, 1.05, 5.2]]);
    else if (i === 1) lights(f, [-7.2, -2.4, 2.4, 7.2].map((x) => [m + x, 5.9, 1, 4.6]));
    else lights(f, [-5.5, 0, 5.5].map((x) => [m + x, 5.9, 1, 4.6]));
    for (let k = 0; k < at.length - 1; k++) {
      const x = (at[k] + at[k + 1]) / 2;
      if (i === 0 && Math.abs(x) < 5) continue;
      for (const s of [-1, 1]) lavaCrack(K, G, f, m + x + s * 1.15, 1.5, 3.2 + hash3(k, i, s, 5) * 2.6, seed + i * 11 + k * 3 + s, { w: 0.17 });
    }
  }
  corners(K, x1 * 2, z1 - z0, 1.4, T1 - 0.1, { row: 0.78, tones: [TRIM, BLACK[2], shade(TRIM, 0.9)] });
  const floor = { tones: BLACK.map((c) => shade(c, 0.86)), size: 1.8 };
  paving(K, -x1, z0, x1, z1, T1 + 0.3, floor);
  // The second storey.
  const S = fourWalls(16, 12.4, 0, 0, -0.4);
  for (const [i, f] of Object.values(S).entries()) {
    ashlar(K, f, T1 + 0.3, T2, { ...STONE, seed: seed + 20 + i });
    band(K, f, T1 + 6.9, { h: 0.4, out: 0.12, ends: true });
    parapet(K, f, T2, { out: 0.34, h: 0.85, m: 0.9, ends: true, every: 2 });
    const n = i < 2 ? 5 : 3;
    lights(f, Array.from({ length: n }, (_, k) => [f.len / 2 + (k - (n - 1) / 2) * 2.35, 14, 1, 4.6]));
  }
  paving(K, -8, -6.6, 8, 5.8, T2 + 0.3, floor);
  // The third, and the spire on it.
  const U = fourWalls(8, 6.4, 0, 0, -1.2);
  for (const [i, f] of Object.values(U).entries()) {
    ashlar(K, f, T2 + 0.3, T3, { ...STONE, seed: seed + 30 + i });
    band(K, f, T3 - 1.4, { h: 0.4, out: 0.12, ends: true });
    parapet(K, f, T3, { out: 0.34, h: 0.7, m: 0.85, ends: true, every: 2, step: 0.8 });
    const n = i < 2 ? 3 : 2;
    lights(f, Array.from({ length: n }, (_, k) => [f.len / 2 + (k - (n - 1) / 2) * 2, 22.4, 0.95, 4.9]));
  }
  paving(K, -4, -4.4, 4, 2, T3 + 0.3, floor);
  spire(K, G, [0, 0, -1.2], T3 + 0.5, 3.3, 44.6, { ribs: 8, twist: 3.4, tip: 4.4, horns: 0, seed: seed + 3, wide: 0.62, row: 0.7 });
  for (const s of [-1, 1]) horn(K, G, [[s * 2.6, T3 + 1.2, -1.2], [s * 9.4, T3 + 2.6, -0.8], [s * 6.6, 43.4, -1.8]], 0.95, HORN, { hot: HOT, n: 22, sides: 9, rings: 13 });
  // Turrets on the corners of the first two storeys.
  const turret = (x, z, y, r, h, k) => K.in([x, 0, z], 0, () => G.in([x, 0, z], 0, () => W.in([x, 0, z], 0, () => {
    K.turn(O, 'y', [[r * 0.3, y - 3.4], [r * 0.72, y - 2.2, BLACK[1]], [r + 0.12, y - 1.3, TRIM], [r + 0.12, y - 1.1, IRON, SKIN.IRON], [r, y - 1.08, IRON, SKIN.IRON]], { sides: 16, stuff: SKIN.STONE });
    roundWall(K, O, r, y - 1.1, y + 2.3, { ...STONE, row: 0.62, long: 1.05, seed: seed + 60 + k });
    hoop(K, r, y + 2.3, { h: 0.34, out: 0.22, studs: 9 });
    for (let q = 0; q < 4; q++) lancet(K, W, flat(O, r + 0.04, (q / 4 + 0.125) * TAU, 1), 0.5, y - 0.4, 0.42, 1.9, GLASS.slice(1), { ...LIGHT, t: 0.14, out: 0.14, trans: 1, mull: 0 });
    spire(K, G, O, y + 2.62, r + 0.16, y + 2.6 + h, { ribs: 5, twist: 2, tip: 3, horns: 3, reach: 0.7, rise: 1.8, seed: seed + k, wide: 0.55, row: 0.6 });
  })));
  [[-1, -7.7], [1, -7.7], [-1, 7.7], [1, 7.7]].forEach(([s, z], k) => turret(s * 9.3, z, T1 + 0.6, 1.75, 8.6, k));
  [[-1, -5.5], [1, -5.5], [-1, 4.7], [1, 4.7]].forEach(([s, z], k) => turret(s * 6.9, z, T2 + 0.4, 1.3, 5.6, k + 4));
  // The steps, lava showing between them, two braziers in the shape of claws at their foot.
  for (let k = 0; k < 5; k++) {
    const z = 11.2 - k * 0.42;
    const w = 6.4 - k * 0.14;
    K.box(-w, k * 0.6, z1, w, (k + 1) * 0.6 - 0.1, z, BLACK[k % 3], { stuff: SKIN.STONE, skip: 'n' });
    K.box(-w - 0.05, (k + 1) * 0.6 - 0.1, z1, w + 0.05, (k + 1) * 0.6, z + 0.07, TRIM, { stuff: SKIN.STONE });
    for (let q = 0; q < 9; q++) if (hash3(q, k, seed, 831) > 0.3) {
      const x = -w + 0.5 + (q * (w * 2 - 1)) / 8;
      G.of(SKIN.BARE).box(x - 0.34, k * 0.6 + 0.08, z - 0.04, x + 0.34, k * 0.6 + 0.2, z + 0.02, LAVA[(q + k) % 4]);
    }
  }
  G.of();
  for (const s of [-1, 1]) {
    K.box(s * 7.1 - 0.5, 0, z1, s * 7.1 + 0.5, 1.9, 11.3, BLACK[0], { stuff: SKIN.STONE, keep: true });
    K.box(s * 7.1 - 0.58, 1.9, z1, s * 7.1 + 0.58, 2.1, 11.38, TRIM, { stuff: SKIN.STONE, keep: true });
    K.turn([s * 7.1, 2.1, 10.7], 'y', [[0.36, 0], [0.18, 0.22, IRON], [0.16, 0.7, IRON], [0.46, 1.0, IRON], [0.52, 1.2, IRON], [0.4, 1.2, DARK_IRON], [0.3, 1.02, 0x2a1814]], { sides: 9, stuff: SKIN.IRON });
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) / 4) * TAU;
      const q = (r, y) => [s * 7.1 + Math.cos(a) * r, y, 10.7 + Math.sin(a) * r];
      horn(K, G, [q(0.44, 3.0), q(0.95, 3.2), q(0.5, 4.2)], 0.1, [IRON, shade(IRON, 1.3)], { n: 6, rings: 1, sides: 5, stuff: SKIN.IRON });
    }
    flame(G, [s * 7.1, 3.14, 10.7], 1.5, 0.42, [0xff5a14, 0xff9a24, 0xffd860], { seed: s + 5 });
  }
  return { parts: pieces(K, G, W), w: 108 * KS, d: 100 * KS, h: 230 * KS, front: 55 };
}

/* ------------------------------- in the court ------------------------------- */

export function buildDemonFountain(seed = 7) {
  const [K, G] = trio(seed + 300);
  const [n, R] = [12, 5.1];
  K.turn(O, 'y', [[R + 0.1, 0], [R + 0.1, 0.3, TRIM], [R - 0.12, 0.38, BLACK[1]], [R - 0.12, 1.28, BLACK[0]], [R + 0.05, 1.34, IRON, SKIN.IRON], [R + 0.05, 1.52, IRON, SKIN.IRON], [R + 0.02, 1.54, TRIM], [R + 0.02, 1.66, TRIM], [R - 0.72, 1.66, BLACK[2]], [R - 0.72, 1.1, BLACK[3]]], { sides: n, stuff: SKIN.STONE, smooth: false });
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * TAU;
    const f = flat(O, (R - 0.12) * Math.cos(Math.PI / n), a, 2.5);
    if (k % 2) skullOn(K, G, f, 1.25, 0.4, 0.8, { horns: 0.9 });
    else lavaCrack(K, G, f, 1.25, 0.4, 0.85, seed + k, { w: 0.1 });
    const c = (k / n) * TAU;
    const q = (r, y) => [Math.cos(c) * r, y, Math.sin(c) * r];
    // Claws round the rim, reaching in over the fire.
    if (k % 2 === 0) horn(K, G, [q(R - 0.2, 1.5), q(R + 0.6, 3.2), q(R - 1.2, 4.5)], 0.32, HORN, { hot: HOT, n: 12, rings: 7 });
    else spike(K, q(R - 0.35, 1.64), 1.1, 0.16);
  }
  G.of(SKIN.BARE);
  for (const [r0, r1, tones, y] of [[0.7, 1.8, [0xffd870, 0xffc040], 1.47], [1.8, 3.0, [0xff9a28, 0xffb236], 1.45], [3.0, R - 0.7, [0xff5a14, 0xff7a1e], 1.43]]) G.turn(O, 'y', [[r1, y], [r0, y + 0.02, (j) => tones[(j * 7) % 3 ? 0 : 1]]], { sides: 24, smooth: false });
  // Crusts of slag afloat on it.
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4;
    const r = 1.9 + ((k * 5) % 7) * 0.33;
    K.of(SKIN.STONE).chunk([Math.cos(a) * r, 1.47, Math.sin(a) * r], [0.3 + (k % 3) * 0.1, 0.06, 0.24], 0x241d20, { n: 7, seed: k });
  }
  K.of();
  // The stem: four horned beasts' skulls back to back under an iron bowl.
  K.turn(O, 'y', [[1.3, 1], [1.2, 1.8, BLACK[1]], [0.7, 2.2, BLACK[0]], [0.62, 3.4, BLACK[2]], [0.9, 3.6, IRON, SKIN.IRON], [1.9, 4.3, IRON, SKIN.IRON], [2.02, 4.7, IRON, SKIN.IRON], [1.96, 5.0, shade(IRON, 1.2), SKIN.IRON], [1.74, 5.0, IRON, SKIN.IRON], [1.62, 4.7, DARK_IRON, SKIN.IRON]], { sides: 16, stuff: SKIN.STONE });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const at = [Math.sin(a) * 0.55, 2.0, Math.cos(a) * 0.55];
    K.in(at, a, () => G.in(at, a, () => skull(K, { s: 1.25, bone: FANG[k % 3], eyes: 0xff3a10, G, horns: 0.9, horn: 0x5a4a44 })));
    const b = a + TAU / 8;
    spike(K, [Math.cos(b) * 1.94, 4.6, Math.sin(b) * 1.94], 0.7, 0.13, { dir: [Math.cos(b), 0.5, Math.sin(b)] });
  }
  G.turn(O, 'y', [[1.7, 4.82], [0.7, 4.86, 0xff8a24], [0, 4.9, 0xffc850]], { sides: 16 });
  // What it spews: a pillar of fire, and four falls over the lip of the bowl.
  flame(G, [0, 4.8, 0], 4.8, 1.0, [0xff4a14, 0xff8a24, 0xffd870], { seed: 5, tongues: 5 });
  flame(G, [0.3, 4.8, 0.25], 2.8, 0.7, [0xff6a1a, 0xffa030, 0xffe890], { seed: 9, tongues: 4 });
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU + 0.4;
    const s = [-Math.sin(a), 0, Math.cos(a)];
    const pts = [[1.7, 4.9], [2.06, 5.04], [2.3, 4.5], [2.42, 3.4], [2.5, 2.2], [2.56, 1.46]];
    G.cloth(3, 5, (i, j) => {
      const w = (i / 3 - 0.5) * (0.62 + j * 0.05 + Math.sin(j * 2 + k) * 0.08);
      const bow = i === 0 || i === 3 ? -0.06 : 0.05;
      return go([Math.cos(a) * (pts[j][0] + bow), pts[j][1], Math.sin(a) * (pts[j][0] + bow)], s, w);
    }, (i, j) => [0xffd060, 0xff9a28, 0xff6a1a, 0xffa838, 0xffd870][(j + i * 2) % 5], { stuff: SKIN.BARE, back: 1, out: [Math.cos(a), 0, Math.sin(a)] });
    G.lump([Math.cos(a) * 2.56, 1.46, Math.sin(a) * 2.56], [0.42, 0.14, 0.42], 0xffe08a, { n: 8, seed: k });
  }
  G.of();
  return { parts: pieces(K, G), r: 26 * KS };
}

/** The lord of the place in black glass: horned, bat-winged, a burning spear in his hand, embers in his cracks. */
export function buildDemonStatue(seed = 9) {
  const [K, G] = trio(seed + 320);
  K.box(-2.4, 0, -2.4, 2.4, 0.6, 2.4, BLACK[1], { stuff: SKIN.STONE });
  for (const [i, f] of Object.values(fourWalls(3.8, 3.8)).entries()) {
    ashlar(K, f, 0.6, 2.0, { ...STONE, row: 0.7, long: 1.2, seed: seed + i });
    if (i === 0) skullOn(K, G, f, 1.9, 0.72, 1.1);
    else lavaCrack(K, G, f, 1.9, 0.65, 1.3, seed + i, { w: 0.13 });
  }
  K.box(-2.05, 2.0, -2.05, 2.05, 2.36, 2.05, IRON, { stuff: SKIN.IRON, keep: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) spike(K, [sx * 1.95, 2.3, sz * 1.95], 1.2, 0.17);
  K.of(SKIN.STONE);
  for (let k = 0; k < 9; k++) K.chunk([Math.cos(k * 2.4) * (0.4 + (k % 3) * 0.45), 2.4, Math.sin(k * 2.4) * (0.4 + (k % 3) * 0.4)], [0.5, 0.36, 0.46], OBSIDIAN[k % 4], { n: 8, seed: k });
  K.of();
  K.in([0, 2.55, -0.1], 0, () => G.in([0, 2.55, -0.1], 0, () => {
    const h = 8.6;
    const u = h / 1.8;
    const S = (p) => [p[0] * u, p[1] * u, p[2] * u];
    const M = SKIN.STONE;
    figure(K, { h, skin: 0x33333f, cloth: 0x2a2a35, stuff: M, hands: [[-0.42, 0.98, 0.26], [0.5, 1.28, 0.2]], hair: 0x22222b, belt: IRON, wide: 1.22 });
    K.turn(O, 'y', [[0.2 * u, 0.98 * u], [0.24 * u, 1.1 * u, 0x3a3a48], [0.32 * u, 1.32 * u, 0x40404f], [0.27 * u, 1.42 * u, 0x3a3a48], [0.13 * u, 1.48 * u, 0x33333f]], { sides: 12, stuff: M, squash: 0.72 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.4;
      K.bar(S([Math.cos(a) * 0.21, 0.98, Math.sin(a) * 0.16]), S([Math.cos(a) * 0.28, 0.66 + (k % 2) * 0.06, Math.sin(a) * 0.22]), 0.14 * u, 0.02 * u, k % 2 ? IRON : DARK_IRON, { up: [Math.cos(a), 0, Math.sin(a)], to: [0.5, 1], stuff: SKIN.IRON });
    }
    for (const s of [-1, 1]) {
      // Pauldrons with spikes, claws, horns, a brow, burning eyes.
      K.turn(S([s * 0.32, 1.4, 0]), [s * 0.8, 0.6, 0], [[0.17 * u, -0.04 * u], [0.15 * u, 0.03 * u, IRON], [0.06 * u, 0.09 * u, IRON], [0, 0.1 * u, IRON]], { sides: 9, stuff: SKIN.IRON });
      for (const q of [-0.07, 0.03, 0.12]) spike(K, S([s * (0.34 + q * 0.4), 1.45 - q * 0.3, q - 0.03]), 0.17 * u, 0.03 * u, { dir: [s * 0.7, 0.8, q * 2], collar: false });
      horn(K, G, [S([s * 0.07, 1.7, 0.02]), S([s * 0.4, 1.74, 0.02]), S([s * 0.27, 2.12, 0.12])], 0.055 * u, [0x5a4e52, 0x1c181c], { hot: HOT, n: 12, rings: 8 });
      K.bar(S([s * 0.012, 1.655, 0.125]), S([s * 0.09, 1.69, 0.1]), 0.03 * u, 0.03 * u, 0x40404f, { stuff: M });
      G.box(...S([s * 0.045 - 0.022, 1.625, 0.106]), ...S([s * 0.045 + 0.022, 1.645, 0.122]), 0xff4a14);
      K.turn(S([s * 0.13, 0.05, 0.02]), 'y', [[0.1 * u, 0], [0.12 * u, 0.3 * u, IRON], [0.09 * u, 0.42 * u, IRON], [0.13 * u, 0.47 * u, shade(IRON, 1.2)], [0.09 * u, 0.54 * u, IRON]], { sides: 8, stuff: SKIN.IRON });
      for (const q of [-0.04, 0, 0.04]) K.turn(S([s * 0.135 + q, 0.05, 0.2]), [q * 3, -0.15, 1], [[0.022 * u, 0], [0, 0.12 * u, FANG[1]]], { sides: 5, stuff: SKIN.BONE });
      // The wing: a bony arm, four fingers, skin stretched between them with a torn hem.
      const sh = [0.14, 1.32, -0.17];
      const wrist = [0.44, 2.0, -0.4];
      const tips = [[1.02, 1.78, -0.42], [1.05, 1.28, -0.42], [0.86, 0.84, -0.38], [0.56, 0.62, -0.32], [0.2, 0.86, -0.2]];
      const w = ([x, y, z]) => S([s * x, y, z]);
      K.line([w(sh), w([0.3, 1.62, -0.36]), w(wrist)], (t) => u * (0.05 - t * 0.018), 0x3c3c49, { sides: 7, stuff: M });
      spike(K, w(wrist), 0.2 * u, 0.03 * u, { dir: [s * 0.2, 1, 0.1], collar: false, iron: FANG[1] });
      const ray = (k, t) => {
        const a = k === 4 ? sh : wrist;
        const m = lerp3(a, tips[k], 0.5);
        const b = k === 4 ? 0 : 0.1;
        const p = [m[0] + b, m[1] + b * 0.6, m[2] - 0.06];
        return [0, 1, 2].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * p[i] + t * t * tips[k][i]);
      };
      tips.forEach((_, k) => k < 4 && K.line(Array.from({ length: 7 }, (__, j) => w(ray(k, j / 6))), (t) => u * (0.026 - t * 0.02), 0x4a4a58, { sides: 5, stuff: M }));
      for (let k = 0; k < 4; k++) {
        const n = 5;
        K.cloth(4, n, (i, j) => {
          const t = j / n;
          const a = ray(k, t * (1 - Math.sin((i / 4) * Math.PI) * 0.16 * t));
          const b = ray(k + 1, t * (1 - Math.sin((i / 4) * Math.PI) * 0.16 * t));
          const p = lerp3(a, b, i / 4);
          return w([p[0], p[1], p[2] - Math.sin((i / 4) * Math.PI) * 0.045 * t]);
        }, (i, j) => (j === n - 1 && hash3(i, k, seed, 841) > 0.72 ? null : mix(0x3a2226, 0x5a2a28, j / n)), { stuff: SKIN.LEATHER, thin: 0.03, back: 0.85 });
      }
    }
    // Embers in the breast.
    G.of(SKIN.BARE);
    const breast = new Wall(S([-0.25, 0, 0.2]), [1, 0, 0], 0.5 * u);
    lavaCrack(K, G, breast, 0.25 * u, 1.04 * u, 0.32 * u, seed + 4, { w: 0.12, d: 0.12 });
    G.of();
    // The spear.
    const top = S([0.5, 2.32, 0.24]);
    const foot = S([0.5, 0.0, 0.2]);
    K.rod(foot, S([0.5, 1.92, 0.232]), 0.021 * u, 0x3a2a2a, { sides: 7, stuff: SKIN.WOOD });
    for (const y of [0.3, 1.0, 1.5, 1.88]) K.turn(S([0.5, y, 0.2 + y * 0.0167]), 'y', [[0.02 * u, -0.02 * u], [0.034 * u, -0.012 * u, IRON], [0.034 * u, 0.012 * u, IRON], [0.02 * u, 0.02 * u, IRON]], { sides: 7, stuff: SKIN.IRON, smooth: false });
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      K.next();
      K.of(SKIN.IRON, [0, 1, 0]).face([S([0.5, 1.9, 0.232 + f * 0.022]), S([0.5 + s * 0.085, 2.0, 0.233]), S([0.5 + s * 0.05, 2.14, 0.236]), top], [s * 0.4, 0, f], shade(IRON, s > 0 ? 1.4 : 1.15));
      K.of();
      G.face([S([0.5, 1.94, 0.232 + f * 0.026]), S([0.5 + s * 0.012, 2.02, 0.234 + f * 0.024]), S([0.5, 2.24, 0.238 + f * 0.01])], [0, 0, f], 0xff7a1e);
    }
    for (const s of [-1, 1]) K.line([S([0.5 + s * 0.03, 1.88, 0.232]), S([0.5 + s * 0.15, 1.86, 0.232]), S([0.5 + s * 0.17, 1.98, 0.233])], (t) => u * 0.018 * (1 - t * 0.85), IRON, { sides: 5, stuff: SKIN.IRON });
  }));
  return { parts: pieces(K, G), r: 6 * KS };
}
