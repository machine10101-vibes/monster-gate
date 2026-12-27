import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { CAS_DENS, planDen } from '../data/casindoraDens.js';
import { SANGRAVE } from '../data/grandBosses.js';
import { SHAPE_GLSL, lightShafts, lin, mistSheet, pourSheet } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import * as B from './castleProps.js';

/**
 * Castle Sangrave, under the Sable Gatehouse in the eastern woods (CAS_DENS.sangrave, src/data/grandDens.js): a whole
 * castle that went down into the wood three hundred years ago and has kept its table laid ever since.
 *
 *   the halls    dark ashlar in true courses, black oak, tarnished silver, oxblood velvet, and candles in their hundreds;
 *                moonlight in the ward, the garden and the belfry, where there can be no moon
 *   the doors    a pair of them in a pointed arch across the way out of each hall, a red glass over them that watches,
 *                which swing open when those who keep that hall are down
 *   the table    laid across the head of the last hall, the high seat in the middle of it, two runnels down the floor
 *                to the door behind the seat and what is kept there
 *
 * Whatever is built on the floor (`blocks`) is filled to its edges by a model, so that what stops a hunter is what is
 * seen. The rest stands at the walls, off the ways and the rings.
 */
const V = CAS_DENS.sangrave;
const RED = 0xff3048;
const CANDLE = 0xffb060;
const HEARTH = 0xff8a40;
const MOON = 0x90b4ff;
const PALE = 0xb8d0ff;
const ROSE = 0xff5a78;

/** Candlelight on dark stone; the last hall the colour of wine held up to a candle. */
const MOOD = { fog: 0x1e1622, bg: 0x08060b, near: 26, far: 90, sky: 0xe6e0f4, ground: 0x7a6250, hemi: 1.3, sun: 0xffe2bc, sunI: 0.9 };
const MOOD_LORD = { fog: 0x34101c, bg: 0x0e0408, near: 34, far: 118, sky: 0xffe4d0, ground: 0x9a5a48, hemi: 1.36, sun: 0xffd8b0, sunI: 1.1 };
const NIGHT = { fog: 0x18243e, bg: 0x060a16, near: 28, far: 96, sky: 0xc4d6ff, ground: 0x4a5a70, hemi: 1.34, sun: 0xc8dcff, sunI: 1.15 };
const MOODS = {
  ward: { ...NIGHT, fog: 0x14283a, ground: 0x3c5a68, hemi: 1.28 },
  garden: NIGHT,
  belfry: { ...NIGHT, fog: 0x1c2440, ground: 0x5a5a70 },
  larder: { ...MOOD, fog: 0x1c2a34, sky: 0xd4ecff, ground: 0x5c6a70, sun: 0xdcecff },
  scullery: { ...MOOD, fog: 0x2c1a16, sky: 0xffecd4, ground: 0x94684a, hemi: 1.36 },
  chapel: { ...MOOD, fog: 0x261430, sky: 0xe8d8ff, ground: 0x74485a },
  ossuary: { ...MOOD, fog: 0x262420, sky: 0xf4ecd8, ground: 0x807460 },
  dungeon: { ...MOOD, fog: 0x161e1c, sky: 0xd4e4d8, ground: 0x5c6050, hemi: 1.24 },
  oubliette: { ...MOOD, fog: 0x121a1a, sky: 0xccdcd8, ground: 0x4e5850, hemi: 1.2 },
  hall: { ...MOOD, fog: 0x2a1a18, sky: 0xfff0dc, ground: 0x98704c, hemi: 1.38 },
  ballroom: { ...MOOD, fog: 0x2e2420, sky: 0xfff4e0, ground: 0xa08258, hemi: 1.4 },
  mirrors: { ...MOOD, fog: 0x222c40, sky: 0xe4eeff, ground: 0x7a7c94 },
  library: { ...MOOD, fog: 0x1e2226, sky: 0xf0ecdc, ground: 0x7a6a50 },
  archive: { ...MOOD, fog: 0x181c26, sky: 0xdce0f0, ground: 0x5e5c64, hemi: 1.24 },
  font: { ...MOOD_LORD, fog: 0x460c18, bg: 0x160306, sky: 0xffccc4, ground: 0xb03a44 },
};

/** The floor of each hall that has walls, by its cells: [x0, x1, z0, z1]. */
const EDGE = Object.fromEntries(V.rooms.map((r) => {
  const [hx, hz] = [r.rx || r.r, r.rz || r.r];
  return [r.id, [Math.ceil(r.x - hx - 0.5), Math.floor(r.x + hx + 0.5), Math.ceil(r.z - hz - 0.5), Math.floor(r.z + hz + 0.5)]];
}));

/* ------------------------------------------------------------ what is built on the floor ------------------------------------------------------------ */

/** The cells of one kind of thing, a piece at a time: { x, z (its middle), w, d (its size), n, k (which piece) }. */
function pieces(kind) {
  const P = planDen(V);
  const want = V.blockKinds.indexOf(kind) + 1;
  const seen = new Uint8Array(P.block.length);
  const out = [];
  for (let i = 0; i < P.block.length; i++) {
    if (P.block[i] !== want || seen[i]) continue;
    const todo = [i];
    const cells = [];
    seen[i] = 1;
    while (todo.length) {
      const j = todo.pop();
      cells.push([j % V.w, Math.floor(j / V.w)]);
      for (const n of [j - 1, j + 1, j - V.w, j + V.w]) if (P.block[n] === want && !seen[n]) { seen[n] = 1; todo.push(n); }
    }
    const xs = cells.map((c) => c[0]);
    const zs = cells.map((c) => c[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...zs), Math.max(...zs) + 1];
    out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, x0, x1, z0, z1, n: cells.length, cells, k: out.length });
  }
  return out;
}

/** A piece cut into squares of two, runs of two and single cells: { x, z, w, d }. */
function squares(cells) {
  const left = new Set(cells.map(([x, z]) => `${x},${z}`));
  const has = (x, z) => left.has(`${x},${z}`);
  const out = [];
  for (const [w, d] of [[2, 2], [2, 1], [1, 2], [1, 1]]) for (const [x, z] of [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    let all = true;
    for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) all = all && has(x + a, z + b);
    if (!all) continue;
    for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) left.delete(`${x + a},${z + b}`);
    out.push({ x: x + w / 2, z: z + d / 2, w, d });
  }
  return out;
}

const roomAt = (x, z) => V.rooms.find(({ id }) => { const [a, b, c, d] = EDGE[id]; return x >= a && x < b && z >= c && z < d; })?.id;

/* ------------------------------------------------------------ the models ------------------------------------------------------------ */

/** Every model of the castle, each made the first time something asks for it. */
const shelf = new Map();
const M = (name, ...args) => {
  const key = `${name}|${JSON.stringify(args)}`;
  if (!shelf.has(key)) shelf.set(key, B[name](...args));
  return shelf.get(key);
};

/** What moves: { g, ... } filled by `dress`, driven by `tick`. */
const moving = [];

/* ------------------------------------------------------------ the dressing ------------------------------------------------------------ */

function dress(h) {
  moving.length = 0;
  const put = (parts, x, z, yaw = 0, y = 0, scale = 1, pitch = 0, roll = 0) => h.put(parts, x, h.sample(x, z) + y, z, yaw, scale, pitch, roll);
  const wallUsed = [];
  h.wallUsed = wallUsed;
  /** Where a room's wall is, `u` along it: the place `out` metres off it, and the way it faces. */
  const at = (id, side, u, out) => {
    const [x0, x1, z0, z1] = EDGE[id];
    if (side === 'n') return [u, z0 + out, 0];
    if (side === 's') return [u, z1 - out, Math.PI];
    return side === 'w' ? [x0 + out, u, Math.PI / 2] : [x1 - out, u, -Math.PI / 2];
  };
  /** A wall behind (x, z) from end to end, no door in it. */
  const backed = (x, z, yaw, half) => {
    for (let t = -half; t <= half + 0.01; t += half) if (h.isOpen(Math.floor(x - Math.sin(yaw) * 0.9 + Math.cos(yaw) * t), Math.floor(z - Math.cos(yaw) * 0.9 - Math.sin(yaw) * t))) return false;
    return true;
  };
  /** Stands a thing `r` across against a wall, if there is room for it off the ways. */
  const stand = (id, side, u, r, parts, { out = r, scale = 1, solid = r * 0.8, gap = 0.7, up = 0, then } = {}) => {
    const [x, z, yaw] = at(id, side, u, out);
    if (!h.claim(x, z, r, { solid, gap })) return false;
    if (parts) put(parts, x, z, yaw, up, scale);
    wallUsed.push([x, z, r + 0.6]);
    then?.(x, h.sample(x, z), z, yaw);
    return true;
  };
  /** A long thing against a wall, `w` along it and `d` out from it: circles all along it, if the whole of it is clear. */
  const range = (id, side, u, w, d, parts, { then, gap = 0.9 } = {}) => {
    const [x, z, yaw] = at(id, side, u, d / 2);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const n = Math.max(2, Math.ceil(w / (d * 0.8)));
    const spots = Array.from({ length: n }, (_, k) => (k + 0.5) / n * w - w / 2).map((t) => [x + c * t, z - s * t]);
    if (!backed(...at(id, side, u, 0), w / 2) || spots.some(([a, b]) => !h.isOpen(Math.floor(a), Math.floor(b)) || h.way(a, b) < d / 2 + gap)) return false;
    for (const [a, b] of spots) h.hold(a, b, d / 2, d / 2);
    const [bx, bz] = at(id, side, u, 0.02);
    put(parts, bx, bz, yaw);
    wallUsed.push([x, z, w / 2 + 0.4]);
    then?.(x, h.sample(x, z), z, yaw);
    return true;
  };
  /** Hangs a thing on a wall, `y` up, if there is a wall there. */
  const hang = (id, side, u, parts, y, { half = 0.8, out = 0.06, scale = 1, then } = {}) => {
    const [x, z, yaw] = at(id, side, u, out);
    if (!backed(...at(id, side, u, 0), half)) return false;
    const [ix, iz] = at(id, side, u, 0.5);
    const fy = h.sample(ix, iz);
    h.put(parts, x, fy + y, z, yaw, scale);
    wallUsed.push([x, z, half + 0.3]);
    then?.(ix, fy + y, iz, yaw);
    return true;
  };
  /** Something let down on a chain over a hunter's head: it goes when it is between them and the camera. */
  const over = (parts, x, z, y, { r = 1.6, yaw = 0, drop = 0, scale = 1, swing = null, label = 'sangrave-hung' } = {}) => {
    const fy = h.sample(x, z);
    const g = h.model(parts);
    g.name = label;
    g.scale.setScalar(scale);
    g.position.set(h.OX + x, fy + y, h.OZ + z);
    g.rotation.y = yaw;
    h.group.add(g);
    const line = [];
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) line.push([h.OX + x + dx * 0.8, fy + y - drop, h.OZ + z + dz * 0.8]);
    line.push([h.OX + x, fy + y - drop * 0.4, h.OZ + z]);
    h.sights.push({ g, line });
    if (swing) moving.push({ g, x: h.OX + x, z: h.OZ + z, ...swing });
    return g;
  };
  const glow = (x, y, z, r = 1.2, color = CANDLE, k = 0.22) => h.halo(x, y, z, r, color, k, 0.15);

  /** The stands of candles, which are everywhere. */
  const candelabrum = (id, side, u, more = {}) => stand(id, side, u, 0.7, M('buildCandelabrum', 1 + (Math.round(u) & 1)), { solid: 0.5, ...more, then: (x, y, z) => { h.lamp(x, 2.4, z, more.color ?? CANDLE, 7, 0.9); glow(x, y + 2.3, z, 1.7); } });
  const candles = (id, side, u, w = 0.55) => stand(id, side, u, 0.6, M('buildCandles', 1 + (Math.round(u * 3) % 3), 7, w), { solid: 0.4, then: (x, y, z) => { h.lamp(x, 1.2, z, CANDLE, 5.5, 0.8); glow(x, y + 0.7, z); } });
  const chandelier = (x, z, y = 6.4, r = 1.5) => { over(M('buildWheel', 1, r), x, z, y, { r, drop: 2, label: 'sangrave-chandelier', swing: { sway: 0.012, rate: 0.7 } }); h.shed(x, z, CANDLE, 10, 1.05); glow(x, h.sample(x, z) + y - 1.7, z, 2.6, CANDLE, 0.2); };
  const crystal = (x, z, y = 7, r = 2.4) => { over(M('buildCrystal', 1, 2.4), x, z, y, { r, scale: r / 2.4, drop: 2.6, label: 'sangrave-crystal', swing: { sway: 0.01, rate: 0.55, turn: 0.05 } }); h.shed(x, z, 0xffd8a0, 14, 1.15); glow(x, h.sample(x, z) + y - 2, z, 4.2, 0xffdca8, 0.2); };
  const brazier = (id, side, u, more = {}) => stand(id, side, u, 0.9, M('buildBrazier', 1), { solid: 0.7, ...more, then: (x, y, z) => h.fire(x, y + 1.1, z, 0.8, 1.1) });
  /** What lies along a hall's north wall: { from, to, step, each(u, k) } leaving the door out. */
  const along = (from, to, step, each) => { for (let u = from, k = 0; u <= to + 0.01; u += step, k++) each(u, k); };

  blocks(h, { put, over, glow, crystal });

  /* the Sunken Gate: the porch is lit, and somebody is expected */
  for (const s of [-1, 1]) {
    stand('gatehouse', 'n', 150 + s * 5.6, 0.8, M('buildCandelabrum', 1), { solid: 0.6, then: (x, y, z) => { h.lamp(x, 2.4, z, CANDLE, 8, 1.1); glow(x, y + 2.3, z, 2); } });
    hang('gatehouse', 'n', 150 + s * 7.6, M('buildBanner', 0, 1), 6.4, { half: 0.7 });
    candles('gatehouse', s < 0 ? 'w' : 'e', 391.5);
    candles('gatehouse', s < 0 ? 'w' : 'e', 396.5);
    stand('gatehouse', s < 0 ? 'w' : 'e', 400.4, 1.2, M('buildFallen', 1 + (s > 0)), { solid: 0.9 });
    stand('gatehouse', s < 0 ? 'w' : 'e', 394, 0.9, M('buildBriar', 1), { solid: 0.6 });
    stand('gatehouse', s < 0 ? 'w' : 'e', 388.6, 0.8, M('buildArmour', 1 + (s > 0)), { solid: 0.6 });
  }
  if (h.claim(153.4, 390.6, 0.5, { solid: 0.4, gap: 0.6 })) { put(M('buildCardStand'), 153.4, 390.6, -0.5); h.lamp(153.4, 1.6, 390.6, CANDLE, 4.5, 0.9); glow(153.7, h.sample(153.4, 390.6) + 1.5, 390.6, 0.8); }
  h.shed(150, 396, CANDLE, 10, 0.9);

  /* the Barbican: a wall to come round, the knight's ground, and four fires on it */
  for (const s of [-1, 1]) {
    for (const [u, k] of [[7, 0], [12.5, 3]]) hang('barbican', 'n', 150 + s * u, M('buildBanner', k, 2, 1.7, 4.4), 7, { half: 0.9 });
    for (const u of [9.7, 15.4]) stand('barbican', 'n', 150 + s * u, 0.9, M('buildArmour', u > 12 ? 2 : 1), { solid: 0.7 });
    stand('barbican', s < 0 ? 'w' : 'e', 354, 1.1, M('buildStatue', 1), { solid: 0.9 });
    stand('barbican', s < 0 ? 'w' : 'e', 366.6, 1.3, M('buildFallen', 2, 1.6), { solid: 1 });
    stand('barbican', s < 0 ? 'w' : 'e', 350, 1.1, M('buildBriar', 2, 2, 2.2), { solid: 0.8 });
    brazier('barbican', s < 0 ? 'w' : 'e', 370.2);
    stand('barbican', s < 0 ? 'w' : 'e', 341.4, 1, M('buildBriar', 1), { solid: 0.7 });
    stand('barbican', 's', 150 + s * 7, 0.9, M('buildBrazier', 1), { solid: 0.7, then: (x, y, z) => h.fire(x, y + 1.1, z, 0.8, 1.1) });
  }
  h.shed(150, 354, CANDLE, 18, 0.7);

  drowned(h, { put, stand, hang, glow, over });

  /* the Kennels */
  for (const u of [68, 77, 86.4, 95.4]) stand('kennels', 'n', u, 1.5, M('buildRun', 1 + (u & 1)), { out: 0.4, solid: 0, then: (x, y, z) => { h.solid(x, z + 0.3, 0.8); } });
  along(59, 97, 9.6, (u, k) => hang('kennels', 'n', u, M('buildBanner', 3, k + 1, 1.3, 2.8), 6.6, { half: 0.6 }));
  for (const [x, z] of [[60, 300], [66, 296.4], [74, 294.4], [87, 294.6], [96, 298], [60, 314], [70, 318], [80, 316.6], [90, 318], [97, 313]]) put(M('buildStraw', 1 + ((x + z) & 1), 1.7), x, z, x);
  for (const [x, z] of [[64, 298], [79, 293.4], [92, 296], [63, 317], [85, 318.4], [97, 301]]) put(M('buildBones', 1 + (x & 1)), x, z, x * 1.7);
  brazier('kennels', 'n', 82.6);
  brazier('kennels', 'n', 63.8);
  brazier('kennels', 's', 69.4);
  brazier('kennels', 's', 89);
  stand('kennels', 'w', 293.4, 1.1, M('buildStatue', 3), { solid: 0.9 });
  stand('kennels', 'w', 318.6, 1.1, M('buildStatue', 3), { solid: 0.9 });
  stand('kennels', 'e', 317.6, 1.1, M('buildStatue', 3), { solid: 0.9 });
  hang('kennels', 'w', 299, M('buildShackles', 1), 0);
  chandelier(66, 306, 6.6);
  chandelier(90, 306, 6.6);

  /* the Black Stables */
  along(22, 40, 3.4, (u, k) => range('stables', 'n', u + 0.6, 3.4, 1.1, M('buildStalls', k % 2), { then: (x, y, z, yaw) => { if (k % 3 !== 1) put(M('buildHorseHead', k % 2), x, z - 0.1, yaw, 1.34); } }));
  along(299, 314, 3.6, (u, k) => range('stables', 'w', u, 3.4, 1.1, M('buildStalls', (k + 1) % 2), { then: (x, y, z, yaw) => { if (k % 2 === 0) put(M('buildHorseHead', k % 2), x - 0.1, z, yaw, 1.34); } }));
  stand('stables', 'e', 298, 1.3, M('buildHay', 1), { solid: 1.1 });
  stand('stables', 'e', 314.6, 1.3, M('buildHay', 2), { solid: 1.1 });
  hang('stables', 'e', 301, M('buildTack', 1), 0, { half: 1 });
  hang('stables', 'e', 311, M('buildTack', 2), 0, { half: 1 });
  stand('stables', 's', 25.4, 1.6, M('buildHorse', 1), { solid: 1.2, out: 1.8 });
  for (const [x, z] of [[25, 301], [36, 300], [27, 309], [36, 312], [38, 305]]) put(M('buildStraw', 1 + (x & 1), 1.5), x, z, x);
  chandelier(26.4, 306, 6.2);
  chandelier(36, 306, 6.2);

  /* the Larder: what a house of three hundred years puts by */
  for (const [x, z] of [[207, 294.6], [215, 294.6], [223, 294.6], [231, 294.6], [208, 317.6], [217, 317.6], [226, 317.6], [234, 317.6]]) {
    const g = over(M('buildHookRail', 1 + ((x + z) & 1)), x, z, 0, { r: 2.6, drop: -3, label: 'sangrave-hooks' });
    g.position.y += 0.6;
  }
  along(202.4, 243, 5.1, (u, k) => stand('larder', 'n', u, 1.1, k % 3 === 0 ? M('buildCasks', k % 2, k) : k % 3 === 1 ? M('buildHide', k) : M('buildIce', k), { out: k % 3 === 1 ? 0.3 : 1.1, solid: 0.9, gap: 0.5 }));
  for (const [side, u, parts] of [['w', 292.4, M('buildIce', 1)], ['w', 296, M('buildCasks', 0, 2)], ['w', 317, M('buildCasks', 1, 3)], ['w', 320.6, M('buildIce', 2)], ['e', 292, M('buildCasks', 1, 1)], ['e', 296.2, M('buildIce', 3)], ['e', 318, M('buildCasks', 0, 4)]]) stand('larder', side, u, 1.2, parts, { solid: 1 });
  for (const [x, z] of [[212, 300], [228, 312], [235, 300], [206, 312]]) h.lamp(x, 4.4, z, 0xa0d8ff, 11, 0.95);
  for (const [u, side] of [[206.2, 'n'], [221.6, 'n'], [234.6, 'n']]) h.lamp(u, 3, EDGE.larder[2] + 2, CANDLE, 7, side ? 0.9 : 0);
  h.group.add(mistSheet({ x: h.OX + 200, y: h.sample(222, 306) + 0.25, z: h.OZ + 288, w: 44, d: 36 }, { from: 0x4a6a7c, to: 0xc4e4f4, k: 0.2 }, h.time, 'sangrave-cold'));

  /* the Scullery */
  range('scullery', 'n', 269, 5, 1.6, M('buildRange', 1), { then: (x, y, z) => { h.fire(x, y + 0.5, z - 0.2, 1.7, 1.2, { r: 11, k: 1.5 }); } });
  hang('scullery', 'n', 263.4, M('buildPans', 1), 3.6, { half: 1.4 });
  hang('scullery', 'n', 274.6, M('buildPans', 2), 3.6, { half: 1.4 });
  along(298.4, 303, 2.8, (u, k) => range('scullery', 'e', u, 2.6, 0.7, M('buildShelves', k)));
  range('scullery', 'w', 299, 2.6, 0.7, M('buildShelves', 2));
  range('scullery', 'w', 312.4, 2.6, 0.7, M('buildShelves', 3));
  range('scullery', 'e', 311, 2.6, 0.7, M('buildShelves', 1));
  stand('scullery', 'e', 314.6, 1.2, M('buildCasks', 0, 5));
  stand('scullery', 'n', 260, 1.2, M('buildCasks', 1, 6));
  stand('scullery', 'n', 278, 1, M('buildCasks', 0, 7));
  candles('scullery', 's', 264);
  candles('scullery', 's', 275);
  chandelier(269, 306, 5.8);
  h.shed(269, 300, HEARTH, 9, 0.8);

  garden(h, { put, stand, hang, glow });
  chapel(h, { put, stand, hang, glow, over, range, candelabrum });

  /* the Ossuary */
  along(16.2, 32, 2.6, (u, k) => range('ossuary', 'n', u, 2.4, 0.9, M('buildSkulls', k % 3)));
  along(230.6, 246, 2.6, (u, k) => { range('ossuary', 'w', u, 2.4, 0.9, M('buildSkulls', (k + 1) % 3)); range('ossuary', 'e', u, 2.4, 0.9, M('buildSkulls', (k + 2) % 3)); });
  for (const [side, u] of [['s', 18], ['s', 30], ['w', 246.4], ['s', 24]]) stand('ossuary', side, u, 1, M('buildBoneHeap', 1 + (u & 1)), { solid: 0.7 });
  over(M('buildBoneLamp', 1), 24, 238, 6, { r: 1, drop: 1.6, swing: { sway: 0.02, rate: 0.8 } });
  h.lamp(24, 4, 238, CANDLE, 10, 1.1);
  for (const u of [19, 29]) candles('ossuary', 'n', u, 0.8);
  candles('ossuary', 's', 21);
  candles('ossuary', 's', 27);

  /* the Dungeon: cells down both sides, their grilles half up */
  for (const x of [234.5, 243.5]) for (const [z, s] of [[224.8, -1], [251.2, 1]]) {
    const g = over(M('buildGrille', 7), x, z, 0, { r: 3, drop: -3.4, label: 'sangrave-grille' });
    g.position.y += 0.1;
    put(M('buildStraw', 1 + (x & 1), 1.8), x + 1, z + s * 2.4, x);
    put(M('buildBones', 1), x - 1.4, z + s * 1.6, x);
  }
  for (const u of [222, 234, 243.6, 252]) hang('dungeon', 'n', u, M('buildShackles', 1 + (u & 1)), 0, { half: 0.8 });
  stand('dungeon', 'e', 228, 1.5, M('buildRack', 1), { out: 1.6, solid: 1.2 });
  stand('dungeon', 'e', 246.6, 1, M('buildMaiden'), { solid: 0.8 });
  stand('dungeon', 'e', 249.4, 0.8, M('buildBlock'), { solid: 0.6 });
  stand('dungeon', 'w', 224, 1, M('buildCasks', 0, 8), { solid: 0.8 });
  stand('dungeon', 'w', 230.4, 1, M('buildBoneHeap', 1), { solid: 0.7 });
  stand('dungeon', 'w', 252.4, 1, M('buildBoneHeap', 2), { solid: 0.7 });
  for (const [side, u] of [['n', 226], ['n', 251.6], ['s', 224.4], ['s', 251.8], ['w', 246]]) brazier('dungeon', side, u);
  for (const [x, z] of [[222, 238], [238, 232], [238, 244]]) h.shed(x, z, 0xffa860, 13, 0.75);

  /* the Oubliette */
  for (const [side, u] of [['n', 271], ['n', 281], ['e', 232], ['e', 244]]) hang('oubliette', side, u, M('buildShackles', 1 + (u & 1)), 0, { half: 0.8 });
  for (const [side, u] of [['n', 268.4], ['e', 246], ['s', 280]]) stand('oubliette', side, u, 1, M('buildBoneHeap', 1 + (u & 1)), { solid: 0.7 });
  for (const [side, u] of [['n', 276], ['s', 271.4], ['e', 238]]) candles('oubliette', side, u, 0.8);
  for (const [x, z] of [[271, 233], [281, 243], [270, 244]]) put(M('buildStraw', 1, 1.6), x, z, x);
  h.lamp(276, 3.4, 238, 0x90e0c0, 9, 0.8);

  /* the Great Hall: two fires, four tables, and everybody who ever sat at them on the walls */
  for (const s of [-1, 1]) {
    range('hall', 'n', 150 + s * 15, 7, 1.6, M('buildHearth', 7, 1 + (s > 0)), { then: (x, y, z) => { h.fire(x, y + 0.4, z - 0.2, 2.4, 1.9, { r: 14, k: 1.7 }); h.shed(x, z + 4, HEARTH, 11, 0.8); } });
    for (const [u, k] of [[6.6, 0], [9.6, 2], [20.6, 1]]) hang('hall', 'n', 150 + s * u, M('buildBanner', k, 3, 1.7, 4.6), 7.3, { half: 0.9 });
    for (const u of [24, 27.6]) hang('hall', 'n', 150 + s * u, M('buildPortrait', Math.round(u + s)), 4.4, { half: 0.9 });
    for (const [u, k] of [[146, 0], [153, 1], [171, 1], [178, 0]]) hang('hall', s < 0 ? 'w' : 'e', u, M('buildTapestry', k), 6, { half: 1.4 });
    for (const u of [26, 7.4]) stand('hall', 'n', 150 + s * u, 0.8, M('buildArmour', 1 + (u > 20)), { solid: 0.6 });
    for (const u of [149.6, 174.6]) candelabrum('hall', s < 0 ? 'w' : 'e', u);
    for (const [x, z] of [[11, 151], [11, 171.5], [21, 161.4]]) chandelier(150 + s * x, z, 7, 1.7);
    candelabrum('hall', 's', 150 + s * 7);
    candelabrum('hall', 's', 150 + s * 27);
  }
  h.shed(150, 162, CANDLE, 18, 0.7);

  /* the Ballroom */
  crystal(72, 162, 9.2, 2.8);
  for (const [x, z] of [[58, 145], [86, 145], [54, 173], [90, 173]]) crystal(x, z, 7, 1.7);
  along(50.4, 94, 5.2, (u, k) => { if (k % 2 === 0) hang('ballroom', 'n', u, M('buildDrapes', 3.2, 6), 7, { half: 1.6 }); else hang('ballroom', 'n', u, M('buildGlass', k, 1.5, 4.6), 1, { half: 1 }); });
  along(144, 182, 6.2, (u, k) => { for (const side of ['w', 'e']) hang('ballroom', side, u, k % 2 ? M('buildPortrait', 30 + k) : M('buildDrapes', 3.2, 5.4), k % 2 ? 4 : 6.2, { half: 1.6 }); });
  for (const [side, u] of [['n', 53], ['n', 63.4], ['n', 80.6], ['n', 91], ['w', 150], ['w', 174], ['e', 150], ['e', 174], ['s', 56], ['s', 68], ['s', 76], ['s', 88]]) candelabrum('ballroom', side, u, { gap: 0.4 });
  for (const [side, u, k] of [['w', 142.4, 0], ['e', 142.4, 2], ['w', 181.4, 2], ['e', 181.4, 0]]) stand('ballroom', side, u, 1.1, M('buildStatue', k), { solid: 0.9 });
  h.shed(72, 162, 0xffd8a0, 20, 0.7);

  /* the Gallery of Mirrors */
  along(15.6, 35, 2.3, (u, k) => hang('mirrors', 'n', u, M('buildGlass', k % 4, 1.4, 4.4), 0.6, { half: 0.8 }));
  along(153, 172, 3.2, (u, k) => { hang('mirrors', 'w', u, k % 2 ? M('buildGlass', k, 1.4, 4) : M('buildDrapes', 2, 5), k % 2 ? 0.6 : 5.6, { half: 0.8 }); hang('mirrors', 'e', u, k % 2 ? M('buildDrapes', 2, 5) : M('buildGlass', k + 1, 1.4, 4), k % 2 ? 5.6 : 0.6, { half: 0.8 }); });
  for (const [side, u] of [['n', 17], ['n', 25], ['n', 33], ['s', 18], ['s', 32], ['w', 171]]) candelabrum('mirrors', side, u, { gap: 0.4, color: 0xd8e4ff });
  crystal(25, 162, 7, 1.5);
  h.shed(25, 162, 0xc8d8ff, 14, 0.8);

  library(h, { put, stand, hang, glow, over, range, candles, chandelier, along });
  belfry(h, { put, glow, over });
  throne(h, { put, stand, hang, glow, over, crystal, candelabrum });
}

/** Fills everything that is built on the floor with what it is, to its edges. */
function blocks(h, { put, over, glow }) {
  /** A pier as high as the hall: it goes when it is in the way, and its foot stays to show what a hunter walks into. */
  const pier = (parts, foot, x, z, tall) => {
    put(foot, x, z, 0, 0, 0.97);
    const g = over(parts, x, z, 0, { r: 1.6, drop: -tall * 0.94, label: 'sangrave-pier' });
    const line = h.sights.at(-1).line;
    const [gx, gy, gz] = g.position.toArray();
    for (const k of [0.3, 0.5, 0.7]) line.push([gx, gy + tall * k, gz]);
  };
  /* hedges */
  for (const p of pieces('hedge')) for (const [k, c] of squares(p.cells).entries()) {
    const kind = Math.floor(hash3(c.x * 2, k, c.z * 2, 21) * 3) + 1;
    if (c.w === 2 && c.d === 2) put(M('buildHedge', kind, 2, 2, 2.2 + (kind % 2) * 0.12), c.x, c.z);
    else if (c.w + c.d === 3) put(M('buildHedge', 3 + kind, 1, 2, 2.2, 5), c.x, c.z, c.w === 2 ? Math.PI / 2 : 0);
    else put(M('buildHedge', 7, 1, 1, 2.2, 4), c.x, c.z);
  }
  /* walls */
  for (const p of pieces('stone')) {
    if (p.w > p.d) for (let x = p.x0 + 1, k = 0; x < p.x1; x += 2, k++) {
      const near = Math.abs(x - 150) < 5;
      const far = Math.abs(x - 150) > 17;
      put(M('buildRampart', near || far ? 4 : 1 + (k % 3), near || far ? 1 : 0), x, p.z, (near && x > 150) || (far && x < 150) ? Math.PI : 0);
    } else {
      put(M('buildCellWall', 1), p.x, p.z, p.z < 238 ? 0 : Math.PI);
      const z = p.z + (p.z < 238 ? 3 : -3);
      h.lamp(p.x, 2.6, z, CANDLE, 6.5, 0.9);
      glow(p.x, h.sample(p.x, z) + 2.5, p.z + (p.z < 238 ? 2.7 : -2.7), 1.3);
    }
  }
  /* piers */
  for (const p of pieces('pillar')) {
    const id = roomAt(p.x, p.z);
    const y = h.sample(p.x, p.z);
    if (id === 'ballroom') put(M('buildColumn', 1 + (p.k % 3), 0.76, 6), p.x, p.z, p.k);
    else if (id === 'barbican') {
      put(M('buildPier', 5, 3, 2, 2.9, { lit: false }), p.x, p.z);
      put(M('buildBrazier', 1), p.x, p.z, 0, 2.9, 1.35);
      h.fire(p.x, y + 4.4, p.z, 1.2, 1.8, { r: 13, k: 1.5 });
    } else if (id === 'belfry') pier(M('buildPier', 6, 2.8, 2.8, 8.6, { ribs: 0.7 }), M('buildPlinth', 2.8, 2.8), p.x, p.z, 8.6);
    else {
      const tall = id === 'throne' ? 8.6 : id === 'hall' ? 7.4 : 6.8;
      pier(M('buildPier', 1, p.w, p.d, tall), M('buildPlinth', p.w, p.d), p.x, p.z, tall);
      for (const s of [-1, 1]) h.lamp(p.x, 3, p.z + s * (p.d / 2 + 0.8), CANDLE, 5.5, 0.6);
    }
  }
  /* tables */
  for (const p of pieces('table')) {
    const id = roomAt(p.x, p.z);
    if (id === 'hall') {
      const n = Math.floor(p.d / 2);
      const from = p.z - n + 1;
      for (let k = 0; k < n; k++) put(M('buildFeast', (k + p.k) % 4), p.x, from + k * 2, (k + p.k) % 2 ? Math.PI : 0);
      for (let z = p.z0 + 3; z < p.z1; z += 5) { h.shed(p.x, z, CANDLE, 6, 0.85); glow(p.x, h.sample(p.x, z) + 1.7, z, 1.8); }
    } else if (id === 'larder') put(M('buildButcher', p.k % 3), p.x, p.z, p.z > 306 ? Math.PI : 0);
    else for (let k = 0; k < p.w / 2; k++) put(M('buildBench', k % 4), p.x0 + 1 + k * 2, p.z);
  }
  /* pews: four lengths to a row */
  for (const p of pieces('pew')) for (let z = p.z0 + 1.5; z < p.z1; z += 3) put(M('buildPew', 1 + (Math.floor(z) & 1), p.w), p.x, z);
  /* stacks, glasses and mangers */
  for (const p of pieces('case')) {
    const id = roomAt(p.x, p.z);
    if (id === 'stables') for (const z of [p.z0 + 2.5, p.z0 + 7.5]) put(M('buildManger', z > p.z ? 2 : 1), p.x, z);
    else if (id === 'mirrors') for (let z = p.z0 + 1.5; z < p.z1; z += 3) { put(M('buildMirrorRun', 1 + (Math.floor(z) & 1)), p.x, z, (Math.floor(z / 3) & 1) * Math.PI); }
    else if (id === 'archive') for (let z = p.z0 + 1.5; z < p.z1; z += 3) put(M('buildStack', 20 + (Math.floor(z) & 1), p.w, 3, 3.6, { chained: true }), p.x, z);
    else if (p.w > p.d) put(M('buildStack', 9, 1, 3, 2.6), p.x, p.z, Math.PI / 2);
    else put(M('buildStack', 1 + (p.k % 4), 2, 5, 3.2, { silk: p.k % 4 > 1 }), p.x, p.z);
  }
  /* cages */
  for (const p of pieces('cage')) {
    const id = roomAt(p.x, p.z);
    if (id === 'kennels') put(M('buildPen', 1 + (p.k & 1), p.w, p.d), p.x, p.z, p.z > 306 ? Math.PI : 0);
    else if (id === 'dungeon') put(M('buildCage', 1 + (p.k & 1)), p.x, p.z, p.z > 238 ? Math.PI : 0);
    else put(M('buildOubliette'), p.x, p.z);
  }
  /* the tomb nobody is in */
  for (const p of pieces('tomb')) put(M('buildTomb', 1), p.x, p.z);
}

/** The Drowned Ward: what the water has, and the ways kept up out of it. */
function drowned(h, { put, stand, hang, glow }) {
  const y = h.sample(150, 306);
  const water = y - 0.35;
  const sunk = (parts, x, z, up, yaw = 0, scale = 1, pitch = 0, roll = 0) => h.put(parts, x, water + up, z, yaw, scale, pitch, roll);
  // The coach went in with its horses in the traces.
  sunk(M('buildCoach', 1), 141.4, 298, -1, 0.5, 1, -0.1, 0.16);
  // Those who stood round the lawn, to the waist.
  for (const [x, z, k, turn] of [[159, 298, 1, 0], [130, 285, 0, 0.6], [142, 283, 1, 0.2], [158, 283, 1, -0.2], [170, 285, 0, -0.6], [129, 295, 0, 0.9], [171, 295, 0, -0.9], [130, 313.6, 1, 0.8], [170, 313.6, 1, -0.8], [141, 315, 0, 0.3], [159, 315, 0, -0.3]]) sunk(M('buildStatue', k), x, z, -2.3, turn, 1.3, 0, ((x * 7) % 5 - 2) * 0.03);
  for (const [x, z, k] of [[134, 316, 1], [167, 317, 2], [126.8, 289, 2], [173, 304, 1]]) sunk(M('buildDeadTree', 1, 5), x, z, -0.7, x);
  for (const [x, z, k] of [[144.6, 312, 1], [156, 310.6, 2], [139, 285.6, 2], [162, 294, 1], [128, 306, 1], [172, 300 + 8, 2]]) sunk(M('buildFallen', k, 1.6), x, z, -0.5, x);
  for (const b of h.brinks()) {
    if (!b.deck || b.wet !== 4) continue;
    put(M('buildKerb', b.n > 0.86 ? 2 : b.n > 0.5 ? 1 : 0, 1), b.x, b.z, b.yaw);
  }
  // Lanterns at the corners of the causeways, in the water's edge.
  for (const [x, z] of [[146.4, 309.4], [153.6, 309.4], [146.4, 320.4], [153.6, 320.4], [132, 309], [168, 309], [146, 293.6], [154, 293.6], [132, 287], [168, 287], [146.4, 280.6], [153.6, 280.6]]) {
    if (h.isOpen(Math.floor(x), Math.floor(z))) continue;
    h.put(M('buildLanternPost', 1), x, water - 0.6, z, x < 150 ? Math.PI / 2 : -Math.PI / 2);
    h.lamp(x, y - h.sample(x, z) + 2.6, z, CANDLE, 8, 1);
    glow(x, water + 2.7, z, 1.7);
  }
  for (const x of [129, 134.6, 140, 160, 165.4, 171]) hang('ward', 'n', x, M('buildLancet', 0, 1 + (x & 1), 5), 1, { half: 0.9 });
  for (const s of ['w', 'e']) for (const u of [284, 293, 307, 316]) hang('ward', s, u, M('buildLancet', 0, 1, 4.4), 0.8, { half: 0.9 });
  h.group.add(mistSheet({ x: h.OX + 125, y: water + 0.35, z: h.OZ + 279, w: 50, d: 42 }, { from: 0x2c4a60, to: 0xa8ccdc, k: 0.24 }, h.time, 'sangrave-ward-mist'));
  h.group.add(lightShafts([h.OX + 156, y + 15, h.OZ + 276], [h.OX + 150, y, h.OZ + 298], [[1.6, 4.4, 0], [0.9, 2.6, 7], [0.9, 2.6, -8]], PALE, 0.12, h.time, 'sangrave-ward-moon'));
  h.lamp(150, 5, 298, MOON, 13, 1);
  for (const [x, z] of [[134, 290], [166, 290], [134, 306], [166, 306], [150, 312]]) h.shed(x, z, MOON, 13, 0.75);
}

/** The Red Garden: three hedges round the Huntress's lawn, under a moon that is a lamp. */
function garden(h, { put, stand, hang, glow }) {
  const [x0, x1, z0, z1] = EDGE.garden;
  const y = h.sample(150, 232);
  // The false moon hangs from the roof over the north wall, where nobody can come at it.
  h.one('sangrave-moon', M('buildMoon', 3.2), 137, y + 9.4, z0 - 0.4, 0.2);
  h.halo(137, y + 9.4, z0 + 0.6, 9, PALE, 0.34, 0.02);
  h.group.add(lightShafts([h.OX + 138, y + 11, h.OZ + z0 + 1], [h.OX + 150, y, h.OZ + 232], [[2.4, 7.5, 0], [1, 3, 7], [1, 3, -8]], PALE, 0.13, h.time, 'sangrave-moonlight'));
  h.lamp(150, 7, 232, PALE, 20, 1.15);
  for (const [x, z] of [[130, 214], [170, 214], [130, 250], [170, 250], [150, 210], [150, 254], [126, 232], [174, 232]]) h.shed(x, z, MOON, 15, 0.8);
  // An arch of roses over every gap: the hedges are { k, x, z, hw, hd }, and a gap is where two of them end in line.
  const P = planDen(V);
  const isHedge = (x, z) => V.blockKinds[P.block[z * V.w + x] - 1] === 'hedge';
  const gaps = [];
  for (let z = z0 + 2; z < z1 - 2; z++) for (let x = x0 + 2; x < x1 - 2; x++) {
    if (!isHedge(x, z) && isHedge(x - 1, z)) { let n = 1; while (n < 7 && !isHedge(x + n, z)) n++; if (n >= 3 && n < 6 && !isHedge(x + 1, z - 2) && !isHedge(x + 1, z + 2)) gaps.push([x + n / 2, z + 0.5, 0, n]); }
    if (!isHedge(x, z) && isHedge(x, z - 1)) { let n = 1; while (n < 7 && !isHedge(x, z + n)) n++; if (n >= 3 && n < 6 && !isHedge(x - 2, z + 1) && !isHedge(x + 2, z + 1)) gaps.push([x + 0.5, z + n / 2, Math.PI / 2, n]); }
  }
  h.gaps = gaps;
  const made = [];
  for (const [x, z, yaw, n] of gaps) {
    if (made.some(([a, b]) => Math.hypot(a - x, b - z) < 3)) continue;
    made.push([x, z]);
    const g = h.one('sangrave-rose-arch', M('buildRoseArch', 1 + (made.length & 1), n), x + (yaw ? 0.5 : 0), h.sample(x, z), z + (yaw ? 0 : 0.5), yaw);
    const [cx, cz] = [h.OX + x, h.OZ + z];
    h.sights.push({ g, line: [-2, 0, 2].map((t) => [cx + Math.cos(yaw) * t, y + 3.2, cz - Math.sin(yaw) * t]) });
    glow(x, y + 2.6, z, 1.8, ROSE, 0.14);
  }
  // Outside the last hedge.
  for (const [side, u, k] of [['n', 124, 2], ['n', 176, 2], ['s', 124, 0], ['s', 176, 0]]) stand('garden', side, u, 1.1, M('buildStatue', k), { solid: 0.9, gap: 0.5 });
  for (const [side, u] of [['n', 131], ['n', 143], ['n', 157], ['n', 164], ['n', 170], ['w', 212], ['w', 222], ['w', 243], ['w', 252], ['e', 212], ['e', 222], ['e', 243], ['e', 252], ['s', 134], ['s', 143], ['s', 157], ['s', 166]]) {
    const k = Math.floor(u) % 3;
    stand('garden', side, u, 1, k === 0 ? M('buildTopiary', 1, 2) : k === 1 ? M('buildBriar', 2, 2, 2.2) : M('buildTopiary', 2, 1.8, 2.6), { solid: 0.8, gap: 0.5 });
  }
  for (const [side, u] of [['w', 206], ['e', 206], ['w', 257], ['e', 257], ['s', 129], ['s', 171]]) stand('garden', side, u, 0.7, M('buildLanternPost', 1), { solid: 0.4, gap: 0.5, then: (x, yy, z) => { h.lamp(x, 2.6, z, CANDLE, 7, 0.9); glow(x, yy + 3, z, 1.7); } });
  for (const x of [127, 147 + 14, 167, 173]) hang('garden', 'n', x, M('buildLancet', 0, 1, 5), 1.2, { half: 0.9 });
  for (const [x, z] of [[150, 232], [138, 222], [162, 242]]) h.motes(x, y + 0.4, z, { r: 9, rise: 4, n: 26, color: 0xff8098, size: 0.07, speed: 0.07, sway: 1.6 });
}

/** The Chapel of the Long Night: an altar at the west end, a rose window over it, everything lit for a service. */
function chapel(h, { put, stand, hang, glow, over, candelabrum }) {
  const [x0] = EDGE.chapel;
  const y = h.sample(60, 238);
  // It stands out from the wall: the way down to the Ossuary is behind it.
  const ax = x0 + 2.7;
  put(M('buildAltar', 1), ax, 238, Math.PI / 2);
  for (let t = -2.5; t <= 2.5; t += 1.25) h.hold(ax + 0.9, 238 + t, 1, 0.9);
  h.lamp(ax + 3, 3, 238, CANDLE, 11, 1.3);
  glow(ax + 1.4, y + 2.4, 238, 3.6);
  // Over that door a black arch, the rose window filling the head of it.
  const head = new THREE.Group();
  head.name = 'sangrave-rose-window';
  const rose = h.model(M('buildRoseWindow', 2.7));
  rose.position.set(0, 4.75, 0);
  rose.scale.setScalar(0.78);
  head.add(h.model(M('buildFontDoor', 3)), rose);
  head.position.set(h.OX + x0 + 0.4, y, h.OZ + 238);
  head.rotation.y = Math.PI / 2;
  h.group.add(head);
  h.sights.push({ g: head, line: [-3.4, -1.7, 0, 1.7, 3.4].map((t) => [h.OX + x0 + 0.4, y + 5, h.OZ + 238 + t]) });
  h.halo(x0 + 1, y + 4.8, 238, 5, RED, 0.26, 0.05);
  h.group.add(lightShafts([h.OX + x0 + 1, y + 8, h.OZ + 238], [h.OX + 62, y, h.OZ + 238], [[1.4, 3.4, 0], [0.7, 1.8, 2.6], [0.7, 1.8, -2.8]], 0xff7088, 0.13, h.time, 'sangrave-rose-light'));
  h.shed(60, 238, RED, 9, 0.6);
  for (let u = 53, k = 0; u < 94; u += 5.4, k++) {
    if (hang('chapel', 'n', u, M('buildLancet', 1, 1 + (k % 3), 5), 1.2, { half: 0.9 })) {
      const [lx, lz] = [u, EDGE.chapel[2]];
      h.halo(lx, y + 4, lz + 0.8, 2.6, k % 2 ? 0x8a70ff : ROSE, 0.2);
      h.shed(lx, lz + 3, k % 2 ? 0x8a70ff : ROSE, 6, 0.7);
    }
    if (k < 8) stand('chapel', 'n', u + 2.7, 0.9, k % 2 ? M('buildVotives', 1 + (k % 3)) : M('buildStatue', k % 4 ? 2 : 0), { solid: 0.7, then: (x, yy, z) => { if (k % 2) { h.lamp(x, 1.4, z + 0.6, CANDLE, 6, 1); glow(x, yy + 1.2, z + 0.3, 1.7); } } });
  }
  for (const s of [-1, 1]) {
    stand('chapel', 'w', 238 + s * 5.4, 0.8, M('buildCandelabrum', 1), { solid: 0.6, then: (x, yy, z) => { h.lamp(x, 2.4, z, CANDLE, 8, 1); glow(x, yy + 2.3, z, 2); } });
    stand('chapel', 'w', 238 + s * 10, 1.1, M('buildStatue', 2), { solid: 0.9 });
    hang('chapel', 'w', 238 + s * 7.9, M('buildBanner', 1, 4, 1.7, 4), 6, { half: 0.9 });
    hang('chapel', 'e', 238 + s * 9, M('buildTapestry', s > 0 ? 1 : 0), 6, { half: 1.4 });
    candelabrum('chapel', 'e', 238 + s * 5.4);
    over(M('buildCenser', 3.4), 73.4, 238 + s * 5.6, 8, { r: 0.6, drop: 3.2, label: 'sangrave-censer', swing: { sway: 0.26, rate: 1.3, off: s } });
  }
  for (const u of [56, 66, 76, 88]) stand('chapel', 's', u, 0.8, M('buildVotives', 1 + (u & 1)), { solid: 0.6, then: (x, yy, z) => { h.lamp(x, 1.4, z - 0.6, CANDLE, 6, 0.9); glow(x, yy + 1.2, z, 1.5); } });
  for (const [x, z] of [[64, 238], [86, 230], [86, 246], [64, 250], [64, 226]]) h.shed(x, z, CANDLE, 12, 0.75);
}

/** The Library under its silk, and the Shut Archive, where every shelf is chained. */
function library(h, { put, hang, glow, over, range, candles, chandelier, along }) {
  along(205.6, 251, 3.1, (u, k) => range('library', 'n', u, 3, 1, M('buildWallBooks', k % 3)));
  along(143, 183, 3.1, (u, k) => { range('library', 'e', u, 3, 1, M('buildWallBooks', (k + 1) % 3)); range('library', 'w', u, 3, 1, M('buildWallBooks', k % 3)); });
  // Her webs, from stack to stack overhead, and what she keeps in them.
  for (const [x, z, r, k] of [[218, 145, 4, 1], [234, 145.4, 4, 2], [216, 179, 4, 2], [232, 178, 4, 1], [242, 162, 4, 1], [213, 163, 4, 2]]) over(M('buildWeb', k, r), x, z, 6, { r, drop: 0.4, yaw: x, label: 'sangrave-web', swing: { sway: 0.012, rate: 0.9 } });
  for (const [x, z, k] of [[226, 150.4, 1], [241.6, 149, 2], [208.6, 150, 2], [224, 174, 1], [240, 173.6, 2], [207, 172, 1]]) over(M('buildCocoon', k), x, z, 7.6, { r: 0.6, drop: 3.6, label: 'sangrave-cocoon', swing: { sway: 0.03, rate: 0.8, off: k } });
  for (const [side, u] of [['s', 208], ['s', 216], ['s', 224], ['s', 232], ['s', 240], ['s', 248]]) candles('library', side, u, 0.8);
  for (const [x, z] of [[218, 155], [238, 155], [218, 169], [238, 169]]) chandelier(x, z, 6.6);
  for (const [x, z] of [[212, 150], [228, 150], [243, 150], [212, 174], [228, 174], [243, 174]]) { h.lamp(x, 3.4, z, 0xffc888, 8, 0.85); }
  h.shed(228, 162, 0xd8e8d0, 18, 0.6);

  along(265.8, 285, 3.1, (u, k) => range('archive', 'n', u, 3, 1, M('buildWallBooks', 3 + (k % 2), true)));
  along(153, 172, 3.1, (u, k) => range('archive', 'e', u, 3, 1, M('buildWallBooks', 3 + (k % 2), true)));
  for (const [side, u] of [['s', 267], ['s', 275], ['s', 283], ['w', 155], ['w', 169]]) candles('archive', side, u, 0.8);
  for (const [x, z] of [[272, 156], [278, 168], [283, 160], [267, 168]]) { h.lamp(x, 3, z, 0xc8d4ff, 8.5, 0.85); }
  hang('archive', 'w', 157, M('buildTapestry', 1), 6, { half: 1.4 });
  over(M('buildWheel', 1, 1.5), 272.4, 162, 6.2, { r: 1.5, drop: 2, swing: { sway: 0.012, rate: 0.7 } });
  glow(272.4, h.sample(272, 162) + 4.4, 162, 2.4);
  h.shed(275, 162, CANDLE, 13, 0.7);
}

/** The Belfry: one bell still up, the rest where they fell. */
function belfry(h, { put, glow, over }) {
  const [cx, cz] = [150, 106];
  const y = h.sample(cx, cz);
  const TOP = 10.6;
  const frame = over(M('buildBellFrame'), cx, cz, TOP, { r: 6, drop: 0, label: 'sangrave-bell-frame' });
  const bell = over(M('buildBell', 1, 2.2), cx, cz, TOP + 0.4, { r: 2.4, drop: 3.6, label: 'sangrave-great-bell', swing: { sway: 0.11, rate: 0.9, bell: true } });
  // The frame and what hangs in it go together.
  const line = [...h.sights.find((s) => s.g === frame).line, ...h.sights.find((s) => s.g === bell).line];
  for (const s of h.sights) if (s.g === frame || s.g === bell) s.line = line;
  // The fallen, on their sides or their lips, against the walls between the piers.
  const room = h.room.belfry;
  for (const [turn, r, tip, k] of [[0.02, 1.5, 0, 1], [2.36, 1.3, 1, 2], [Math.PI, 1.6, 1, 1], [0.78, 1.2, 1, 3], [-0.78, 1.3, 0, 2], [-2.36, 1.1, 1, 3]]) h.stand(room, turn, 2.4, r * 1.05, (lx, fy, lz, yaw) => {
    const tall = r * 1.7 + 0.55;
    if (tip) h.put(M('buildBell', k, r), lx + Math.sin(yaw) * -tall * 0.5, fy + r * 0.72, lz + Math.cos(yaw) * -tall * 0.5, yaw, 1, -1.35);
    else h.put(M('buildBell', k, r), lx, fy + tall - 0.12, lz, yaw, 1, 0, 0.05);
    h.lamp(lx + Math.sin(yaw) * 1.8, 2, lz + Math.cos(yaw) * 1.8, CANDLE, 6, 0.6);
  }, { solid: r, gap: 1 });
  for (const turn of [0.4, 1.2, 1.95, 2.8, -0.35, -1.15, -2, -2.8]) h.stand(room, turn, 1.2, 0.9, (lx, fy, lz, yaw) => put(M('buildRope', 1 + (turn > 0)), lx, lz, yaw + turn), { solid: 0.5, gap: 1 });
  for (const turn of [0.6, 2.54, -0.6, -2.54, 1.05, 2.1]) h.stand(room, turn, 1.1, 0.7, (lx, fy, lz, yaw) => { h.put(M('buildCandelabrum', 1), lx, fy, lz, yaw); h.lamp(lx, 2.4, lz, CANDLE, 7, 0.9); glow(lx, fy + 2.3, lz, 1.8); }, { solid: 0.5, gap: 0.6 });
  h.group.add(lightShafts([h.OX + cx + 5, y + 18, h.OZ + cz - 12], [h.OX + cx, y, h.OZ + cz], [[1.6, 5, 0], [0.8, 2.4, 6], [0.8, 2.4, -7]], PALE, 0.13, h.time, 'sangrave-belfry-moon'));
  h.lamp(cx, 6, cz, PALE, 18, 1);
  h.shed(cx, cz, MOON, 20, 0.6);
  h.motes(cx, y + 1, cz, { r: 10, rise: 7, n: 40, color: 0xc8d8f8, size: 0.06, speed: 0.05, sway: 1.2 });
}

/** The Long Table laid across the head of the last hall, the high seat, the runnels, the door behind it and the Font. */
function throne(h, { put, stand, hang, glow, over, crystal, candelabrum }) {
  const y = h.sample(150, 52);
  const [x0, x1, z0, z1] = EDGE.throne;
  const long = 31.6;
  put(M('buildHighSeat'), 150, long, 0);
  for (const dx of [-0.9, 0, 0.9]) h.hold(150 + dx, long, 1.4, 0.95);
  h.halo(150, y + 5.2, long + 0.2, 4.2, RED, 0.24, 0.1);
  h.lamp(150, 4, long + 3, CANDLE, 11, 1.2);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const x = 150 + s * (5.4 + k * 2);
      put(M('buildFeast', (k + (s > 0 ? 2 : 0)) % 4), x, long, Math.PI / 2 + (k % 2) * Math.PI);
      for (const dz of [-1, 1]) h.hold(x, long + dz, 1.1, 1.05);
      if (k % 3 === 1) { h.lamp(x, 2, long + 2, CANDLE, 8, 1.1); glow(x, y + 1.8, long, 2.2); }
    }
    // Banners as tall as the hall, down both sides.
    for (let z = 34, k = 0; z < z1 - 1; z += 5.6, k++) hang('throne', s < 0 ? 'w' : 'e', z, M('buildBanner', k % 3, 5, 2.1, 5.6), 6.3, { half: 1 });
    for (const z of [35, 46, 57, 68]) {
      // One on the face of every pier, and gone when the pier is.
      const hung = over(M('buildBanner', 0, 6, 1.7, 5.4), 150 + s * 24.5, z + 2.1, 7.6, { label: 'sangrave-pier-banner' });
      const near = h.sights.find(({ g }) => g.name === 'sangrave-pier' && Math.hypot(g.position.x - hung.position.x, g.position.z - hung.position.z) < 3);
      if (near) h.sights.at(-1).line = near.line;
      h.lamp(150 + s * 22, 3, z + 1, CANDLE, 9, 0.8);
    }
    for (const u of [40.5, 51.5, 62.5]) candelabrum('throne', s < 0 ? 'w' : 'e', u);
    stand('throne', 'n', 150 + s * 6.4, 0.8, M('buildCandelabrum', 1), { solid: 0.6, out: 0.7, gap: 0.3, then: (x, yy, z) => { h.lamp(x, 2.4, z, CANDLE, 7, 1); glow(x, yy + 2.3, z, 1.8); } });
    for (const [u, k] of [[8.6, 1], [14.2, 1], [19.8, 1], [25.4, 1]]) hang('throne', 'n', 150 + s * u, M('buildLancet', k, 1 + (Math.floor(u) & 1), 5.4), 1.4, { half: 1, then: (x, yy, z) => { h.halo(x, yy + 3, z, 2.6, RED, 0.2); h.shed(x, z + 2, RED, 6, 0.7); } });
    for (const u of [11.4, 17, 22.6]) hang('throne', 'n', 150 + s * u, M('buildBanner', 0, 5, 1.6, 5.4), 7.4, { half: 0.9 });
    for (const [u, k] of [[11, 1], [19, 2]]) stand('throne', 's', 150 + s * u, 1.1, M('buildStatue', k), { solid: 0.9 });
    crystal(150 + s * 13, 44, 8.4, 2);
    crystal(150 + s * 13, 62, 8.4, 2);
  }
  crystal(150, 53, 9.6, 2.8);
  // The lips of the runnels, and light off what is in them.
  for (const b of h.brinks()) if (b.wet === 2 && b.z < 76) put(M('buildLip', b.n > 0.8 ? 1 : 0), b.x, b.z, b.yaw, -0.06);
  for (const s of [-1, 1]) for (const z of [40, 47, 54, 61]) h.shed(150 + s * 20, z, RED, 5, 0.75);
  for (const [x, z] of [[150, 44], [150, 62], [135, 53], [165, 53]]) h.shed(x, z, CANDLE, 15, 0.75);
  // The door stands open on the dark: it is a way, and nothing is across it.
  const door = h.one('sangrave-font-door', M('buildFontDoor', 3), 150, y, z0 + 0.3);
  h.sights.push({ g: door, line: [-3.4, -1.7, 0, 1.7, 3.4].map((t) => [h.OX + 150 + t, y + 5, h.OZ + z0]) });
  h.halo(150, y + 1.2, z0 - 3, 3.6, RED, 0.26, 0.15);

  /* the Font: a bare room, a basin, and what feeds it */
  const [, , f0] = EDGE.font;
  const fy = h.sample(150, 20);
  const falls = [];
  for (const dx of [-4.6, 0, 4.6]) {
    const x = 150 + dx;
    h.put(M('buildSpout'), x, fy + 0.6, f0 + 0.3, 0, dx ? 0.9 : 1.25);
    falls.push({ x: h.OX + x, y: fy - (dx ? 0 : 0.55), z: h.OZ + f0 + (dx ? 1.4 : 1.8), yaw: 0, w: dx ? 0.4 : 0.8, h: dx ? 2.2 : 3.4, out: dx ? 0.3 : 1 });
  }
  h.group.add(pourSheet(falls, 'blood', h.time, 'sangrave-font-falls'));
  h.lamp(150, 3, 13, RED, 11, 1.35);
  h.halo(150, fy + 0.4, 13, 5, RED, 0.24, 0.12);
  h.motes(150, fy + 0.2, 13, { r: 3.4, rise: 3.6, n: 30, color: 0xff5068, size: 0.07, speed: 0.12, sway: 0.7 });
  for (const s of [-1, 1]) stand('font', s < 0 ? 'w' : 'e', 19.4, 0.6, M('buildCandles', 1, 7), { solid: 0.4, then: (x, yy, z) => { h.lamp(x, 1.2, z, CANDLE, 5.5, 0.8); glow(x, yy + 0.7, z); } });
}

/** What the walls themselves carry: half-shafts at even steps, a light between them, briar where the wood has come through. */
function walls(h, s) {
  const id = roomAt(s.x + s.nx, s.z + s.nz);
  const free = (r) => !(h.wallUsed || []).some(([x, z, w]) => Math.hypot(x - s.x - s.nx * 0.5, z - s.z - s.nz * 0.5) < w + r);
  const [px, pz] = [s.x + s.nx * 0.5, s.z + s.nz * 0.5];
  if (['ossuary', 'library', 'archive', 'mirrors'].includes(id)) return;
  const u = Math.floor(s.nz ? s.x : s.z);
  const bay = s.nz ? u - 150 : u;
  if (id && id !== 'belfry' && id !== 'font' && ((bay % 7) + 7) % 7 === 3 && free(0.3) && s.room(s.x, s.z, 3)) {
    h.put(M('buildShaft', 1, 5.8), px, s.base, pz, s.yaw);
    return;
  }
  if (((bay % 7) + 7) % 7 === 0 && free(0.1) && s.room(s.x, s.z, id ? 3 : 5)) {
    h.put(M('buildSconce', 1), px, s.base + 2.2, pz, s.yaw);
    const [lx, lz] = [px + s.nx * 0.9, pz + s.nz * 0.9];
    h.lamp(lx, 2.6, lz, id === 'font' ? RED : CANDLE, 6, 0.75);
    h.halo(px + s.nx * 0.5, s.base + 2.8, pz + s.nz * 0.5, 1.3, CANDLE, 0.2, 0.15);
    return;
  }
  if (id === 'belfry' && s.n < 0.2 && free(0.4) && s.room(s.x, s.z, 4)) h.put(M('buildLancet', 0, 1, 5), px, s.base + 1.4, pz, s.yaw);
}

/** What swings: the great bell, the censers, the chandeliers a little. */
function tick(t) {
  for (const { g, sway, rate, off = 0, turn, bell, x } of moving) {
    const a = Math.sin(t * rate + x * 0.7 + off * 1.5) * sway;
    if (bell) g.rotation.x = a;
    else { g.rotation.z = a; g.rotation.x = Math.cos(t * rate * 0.8 + x) * sway * 0.5; }
    if (turn) g.rotation.y = t * turn;
  }
}

/** Cut halls: low between the camera and a floor, climbing beyond it. */
function rise({ x, z, cavern }, foot, shelf) {
  for (let d = 1; d <= 5; d++) if (cavern(x, z - d)) return foot;
  for (let d = 1; d <= 7; d++) if (cavern(x, z + d)) return foot + shelf * (d > 3 ? 5 : 4);
  return foot + shelf * 3;
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const C = Object.fromEntries(Object.entries({
  ash: 0x716872, dark: 0x4e4852, trod: 0x8a7e80, rock: 0x4a4450, high: 0x5a5262, moss: 0x4c5a4a, slime: 0x34463e, blood: 0x401018,
  gravel: 0x8a8690, lawn: 0x3c5e42, sward: 0x567c50, straw: 0x8a7650, tile: 0x8c96a0, brick: 0x8e6450, oak: 0x7a5236, parquet: 0x94683e, marble: 0xb0a8a0, jet: 0x3c3846, veined: 0x54444e, bone: 0x9a8c74, wine: 0x5c4048,
}).map(([k, v]) => [k, lin(v)]));
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const FLOOR = {
  way: [C.ash, C.dark, TILE.SAND], gatehouse: [C.ash, C.moss, TILE.SAND], barbican: [C.ash, C.dark, TILE.SAND], ward: [C.ash, C.moss, TILE.MOSS_STONE],
  kennels: [C.straw, C.ash, TILE.SAND], stables: [C.straw, C.dark, TILE.SAND], larder: [C.tile, C.ash, TILE.SAND], scullery: [C.brick, C.ash, TILE.SAND],
  garden: [C.gravel, C.ash, TILE.GRAVEL], chapel: [C.ash, C.wine, TILE.SAND], ossuary: [C.bone, C.ash, TILE.SAND], dungeon: [C.dark, C.slime, TILE.SAND],
  oubliette: [C.dark, C.slime, TILE.MOSS_STONE], hall: [C.trod, C.ash, TILE.SAND], ballroom: [C.marble, C.marble, TILE.SAND], mirrors: [C.marble, C.tile, TILE.SAND],
  library: [C.parquet, C.oak, TILE.SAND], archive: [C.oak, C.dark, TILE.SAND], belfry: [C.ash, C.dark, TILE.SAND], throne: [C.jet, C.veined, TILE.SAND], font: [C.wine, C.blood, TILE.SAND],
};

/** Each hall has its own floor, trodden pale down the middle of the ways; the walls are one stone from end to end, in courses. */
function paint({ x, z, open, foot, wet, kind, up, way, n, patch, block }) {
  if (wet) return { tile: TILE.STONE, rgb: wet === 2 ? C.blood : C.slime };
  if (!open && !block) {
    const k = (0.86 + (Math.floor(z / 2) + Math.floor(x / 3)) % 3 * 0.05 + n * 0.05) * (1 + clamp01((up - 4) / 8) * 0.15);
    return { tile: TILE.BRICK, rgb: mix3(C.rock, C.high, clamp01(up / 9)).map((c) => c * k), gain: 1.2 };
  }
  const [a, b, tile] = FLOOR[kind] || FLOOR.way;
  let rgb = mix3(a, b, clamp01(patch * 1.7 - 0.5));
  if (kind === 'garden') {
    // Gravel between the hedges, a lawn in the middle.
    const r = Math.max(Math.abs(x + 0.5 - 150), Math.abs(z + 0.5 - 232));
    if (r < 13.5 || block) return { tile: TILE.SAND, rgb: mix3(C.sward, C.lawn, patch * 0.8), gain: 1.2 };
  } else if (!['ballroom', 'mirrors', 'throne', 'font', 'library', 'archive'].includes(kind)) rgb = mix3(rgb, C.trod, 0.4 * Math.max(0, 1 - way / 3));
  if (foot) rgb = rgb.map((c) => c * 0.72);
  return { tile, rgb: rgb.map((c) => c * (0.94 + n * 0.08)), gain: 1.25 };
}

const HEAD = `
  ${SHAPE_GLSL}
  /** What has fallen on a floor, one thing no longer than \`room\` to a square of \`s\` metres, in \`many\` of all squares: metres from its middle, turned as it lies, and its number (above 1 where there is none). */
  vec3 fallen(vec2 q, float s, float many, float room){ vec2 g = floor(q / s); float id = h21(g + 3.7);
    vec2 f = (fract(q / s) - 0.5) * s - (vec2(h21(g + 5.7), h21(g + 8.3)) - 0.5) * (s - room);
    return vec3(turned(h21(g) * 6.2832) * f, id < many ? id / many : 2.0); }
  /** A petal off the hedges lying cupped on the ground: how much of it is here, how its cup is lit, and its shadow. */
  vec3 petal(vec2 q, float many){ vec3 f = fallen(q, 0.42, many, 0.26); if (f.z > 1.0) return vec3(0.0);
    float d = length(f.xy * vec2(1.0, 1.15 + 3.0 * f.x)) - 0.09 + 0.03 * smoothstep(0.035, 0.0, abs(f.y)) * smoothstep(0.0, -0.08, f.x);
    return vec3(within(d), 0.55 + 0.75 * smoothstep(-0.07, 0.07, f.y + f.x * 0.3), smoothstep(0.05, -0.02, d - 0.01)); }
  /** A carpet's pile: trodden here and there, and its threads from close to. */
  float pile(vec2 q){ return (0.8 + 0.34 * vn(q * 0.8 + 3.0)) * (0.9 + 0.2 * vn(q * vec2(7.0, 2.4))) * (0.62 + 0.5 * weave(q, 15.0)); }
  /** The house's crescent, \`r\` across its half, lying open to +y. */
  float crescent(vec2 v, float r){ return within(max(length(v) - r, r * 0.86 - length(v - vec2(0.0, r * 0.42)))); }
`;

/** Drawn over it: every hall's own floor, true to the half metre, and the courses and bond of the walls. */
const SKIN = `
  vec2 L = vW.xz - uO; aa = max(fwidth(L.x), fwidth(L.y));
  #define IN(x0, x1, z0, z1) (L.x > x0 && L.x < x1 && L.y > z0 && L.y < z1)
  // The lines of a bond: courses h high of blocks w long, every other one set half over.
  #define BOND(q, w, h) (max(step(fract((q).y / (h)), 0.09 / (h)), step(fract((q).x / (w) + 0.5 * mod(floor((q).y / (h)), 2.0)), 0.08 / (w))))
  if (kind < 0.5) {
    vec2 q = L;
    float worn = 0.5 + 0.5 * vn(q * 0.35);
    if (IN(48.0, 96.0, 140.0, 184.0)) {
      // The dancing floor: a rose of marble in the middle, two colours of it everywhere else, and the lights in it.
      vec2 c = q - vec2(72.0, 162.0); float r = length(c); float a = atan(c.y, c.x);
      float chk = mod(floor((q.x + q.y) / 2.4) + floor((q.x - q.y) / 2.4), 2.0);
      dark = 0.72 * chk;
      if (r < 13.4) {
        float star = r * (1.0 + 0.55 * abs(fract(a * 1.2732) - 0.5) * 2.0);
        float s2 = r * (1.0 + 0.8 * abs(fract(a * 1.2732 + 0.5) - 0.5) * 2.0);
        dark = r > 12.4 ? 0.8 : r > 11.8 ? 0.1 : star < 11.4 ? 0.12 : 0.6;
        if (s2 < 8.0) { dark = 0.7; col = vec3(0.16, 0.02, 0.03); }
        if (r < 3.2) { dark = r > 2.7 ? 0.1 : 0.75; if (length(c - vec2(0.7, 0.0)) > 1.9 && r < 2.3) { dark = 0.2; col = vec3(0.3, 0.24, 0.12); } }
        if (abs(r - 12.1) < 0.12) { col = vec3(0.3, 0.2, 0.06); dark = 0.5; }
      }
      float wave = vn(q * 0.45 + vec2(uTime * 0.05, 3.0)) * vn(q * vec2(1.6, 0.4) - uTime * 0.04);
      col += vec3(0.3, 0.22, 0.12) * smoothstep(0.3, 0.55, wave) * (0.5 + heat * 0.5);
      dark = max(dark, 0.45 * step(min(fract((q.x + q.y) / 2.4), fract((q.x - q.y) / 2.4)), 0.035));
    } else if (IN(14.0, 36.0, 151.0, 173.0)) {
      float d1 = mod(floor(q.x / 1.0) + floor(q.y / 1.0), 2.0);
      dark = 0.6 * d1; col = vec3(0.05, 0.07, 0.12) * smoothstep(0.4, 0.7, vn(q * 0.7 + uTime * 0.05));
    } else if (IN(119.0, 181.0, 140.0, 184.0)) {
      // Great flags, a border, and the runner down to the doors.
      float cx = abs(q.x - 150.0); float cz = abs(q.y - 162.0);
      dark = 0.4 * BOND(q, 2.4, 1.6) + 0.16 * step(0.62, h21(floor(vec2(q.x / 2.4 + 0.5 * mod(floor(q.y / 1.6), 2.0), q.y / 1.6))));
      vec2 inlay = abs(fract(vec2(cx - 4.4, cz) / 4.8) - 0.5) * 4.8; if (cx > 4.0 && inlay.x + inlay.y < 0.55) { dark = inlay.x + inlay.y < 0.32 ? 1.0 : 0.75; col = inlay.x + inlay.y < 0.32 ? vec3(0.3, 0.03, 0.05) * (0.6 + heat * 0.4) : vec3(0.0); }
      if (cx > 29.0 && cx < 29.4 || cz > 20.0 && cz < 20.4) dark = max(dark, 0.7);
      if (cx < 2.6) {
        dark = 1.0; float edge = step(2.1, cx) * step(cx, 2.35); float knot = step(abs(fract(q.y / 2.0) - 0.5) * 2.0 + cx, 0.8);
        col = max(edge, knot) > 0.5 ? vec3(0.5, 0.3, 0.1) : vec3(0.42, 0.03, 0.055);
        col *= pile(q) * (0.58 + heat * 0.52);
      } else if (cz < 2.2 && cx > 2.6) { dark = 1.0; col = (step(1.75, cz) * step(cz, 1.95) > 0.5 ? vec3(0.44, 0.26, 0.08) : vec3(0.34, 0.024, 0.045)) * pile(q.yx) * (0.63 + heat * 0.52); }
    } else if (IN(122.0, 178.0, 28.0, 76.0)) {
      // Black marble inlaid with silver, the runner, and the house's crescent in the middle of the Lord's ground.
      vec2 c = q - vec2(150.0, 54.0); float r = length(c); float cx = abs(c.x);
      float alt = mod(floor(q.x / 2.0) + floor(q.y / 2.0), 2.0); vec2 e2 = abs(fract(q / 2.0) - 0.5);
      dark = 0.4 * alt;
      float vein = smoothstep(0.03, 0.0, abs(vn(q * 0.55 + vn(q * 0.8) * 1.4) - 0.5)); col = vec3(0.1, 0.09, 0.1) * vein * (1.0 - alt * 0.6) * (0.4 + heat * 0.5);
      if (max(e2.x, e2.y) > 0.47) { dark = 0.7; col = vec3(0.0); }
      if (min(1.0 - e2.x * 2.0, 1.0 - e2.y * 2.0) < 0.17 && e2.x + e2.y > 0.88) { dark = 1.0; col = vec3(0.2, 0.19, 0.21) * (0.5 + heat * 0.5); }
      float silver = step(abs(r - 17.4), 0.14) + step(abs(r - 16.6), 0.06);
      float a = atan(c.y, c.x); float ray = step(abs(fract(a * 3.8197) - 0.5), 0.045) * step(9.6, r) * step(r, 16.4);
      float moon = step(r, 8.0) * step(6.4, length(c + vec2(0.0, 2.6)));
      float thorn = step(abs(r - 9.2), 0.12) + step(abs(r - 9.2 - 0.5 * step(0.5, fract(a * 5.0))), 0.08) * step(abs(r - 9.2), 0.6);
      if (cx < 2.6 && r > 9.8) {
        float edge = step(2.1, cx) * step(cx, 2.35);
        // Silver at its hems, thorns inside them, and a crescent worked in darker silk at every third metre.
        float thorns = within(max(abs(cx - 1.86) - 0.1 * (1.0 - fract(q.y * 1.6)), abs(fract(q.y * 1.6) - 0.5) - 0.46)); float sign = crescent(vec2(c.x, (0.5 - fract(q.y / 3.0)) * 3.0), 0.72);
        dark = 1.0; col = (edge > 0.5 ? vec3(0.3, 0.27, 0.27) : mix(vec3(0.32, 0.013, 0.032), vec3(0.13, 0.004, 0.014), max(thorns, sign))) * pile(q) * (0.63 + heat * 0.52);
      } else {
        float k = min(1.0, silver + ray * 0.7 + thorn);
        if (k > 0.0) { dark = 1.0; col = vec3(0.4, 0.38, 0.42) * (0.55 + heat * 0.5) * k; }
        if (moon > 0.5) { dark = 1.0; col = vec3(0.42, 0.015, 0.04) * (0.75 + 0.25 * sin(uTime * 0.8 - r * 0.4)) * (0.84 + 0.34 * vn(q * 1.4 + vec2(vn(q * 1.1 + uTime * 0.06) * 2.0, uTime * 0.05))); }
      }
    } else if (IN(142.0, 158.0, 6.0, 22.0)) {
      vec2 c = q - vec2(150.0, 13.0); float r = length(c); float a = atan(c.y, c.x);
      dark = 0.4 * step(fract(r / 1.4), 0.08) + 0.3 * step(abs(fract(a * 2.5465 + 0.5 * mod(floor(r / 1.4), 2.0)) - 0.5), 0.03 / max(r * 0.1, 0.1) * 0.12);
      float cut = step(abs(c.x), 0.3) * step(0.0, c.y) + step(abs(r - 6.2), 0.16);
      if (cut > 0.0) { dark = 1.0; col = vec3(0.5, 0.012, 0.03) * (0.6 + 0.4 * sin(uTime * 1.1 - r)); }
    } else if (IN(45.0, 95.0, 220.0, 256.0)) {
      // Small flags set on the slant, a long carpet up to the altar, coloured light lying under the windows.
      vec2 s = vec2(q.x + q.y, q.x - q.y) * 0.7071;
      dark = 0.36 * step(min(fract(s.x / 1.3), fract(s.y / 1.3)), 0.07) + 0.22 * mod(floor(s.x / 1.3) + floor(s.y / 1.3), 2.0);
      float cz = abs(q.y - 238.0);
      if (cz < 2.0 && q.x > 48.0) { dark = 1.0; col = (step(1.5, cz) * step(cz, 1.75) > 0.5 ? vec3(0.44, 0.27, 0.09) : abs(cz - 1.2) < 0.1 || (cz < 0.7 && abs(fract(q.x / 3.0) - 0.5) * 3.0 + cz < 0.7) ? vec3(0.42, 0.08, 0.13) : vec3(0.3, 0.02, 0.075)) * pile(q.yx) * (0.68 + heat * 0.52); }
      float bay = (q.x - 53.0) / 5.4; float pane = abs(fract(bay + 0.5) - 0.5) * 5.4;
      if (q.y > 222.0 && q.y < 228.5 && pane < 1.0 - max(0.0, (q.y - 227.0) * 0.6) && fract(q.y / 1.1) > 0.1 && abs(pane) > 0.07) col += (mod(floor(bay + 0.5) + floor(q.y / 1.1), 2.0) > 0.5 ? vec3(0.2, 0.02, 0.05) : vec3(0.06, 0.05, 0.24)) * 0.8;
    } else if (IN(120.0, 180.0, 202.0, 262.0)) {
      vec2 c = abs(q - vec2(150.0, 232.0)); float r = max(c.x, c.y); float fall = 0.11;
      if (r < 13.5) {
        float round = length(q - vec2(150.0, 232.0)); fall = 0.07;
        // Turf, mown in stripes that lie one way and then the other, and the blades of it that catch the light.
        float turf = vn(q * 0.8) * 0.45 + vn(q * 2.7) * 0.33 + vn(q * vec2(9.0, 4.0)) * 0.22;
        dark = 0.26 * smoothstep(0.47, 0.53, abs(fract((q.x + q.y) / 4.0) - 0.5) * 2.0) + 0.2 * smoothstep(0.62, 0.36, turf);
        col = vec3(0.035, 0.075, 0.035) * smoothstep(0.5, 0.75, turf) * (0.5 + heat);
        float fine = clamp(1.5 - aa * 40.0, 0.0, 1.0);
        for (int k = 0; k < 3; k++) {
          vec3 f = fallen(q + float(k) * 7.13, 0.2, 0.75, 0.16); float blade = within(max(abs(f.x + f.y * f.y * 3.0) - 0.011 * (1.0 - f.y * 9.0), abs(f.y) - 0.09)) * step(f.z, 1.0) * fine;
          if (k == 0) dark = max(dark, 0.42 * blade); else col += vec3(0.045, 0.1, 0.045) * blade * (0.5 + 0.5 * f.z) * (0.5 + heat);
        }
        if (abs(round - 9.6) < 0.5 || (min(c.x, c.y) < 0.8 && round > 9.6)) {
          // A path of small flags, the grass grown up between them.
          float luck; float flag = 1.0 - setts(q, 0.8, luck); float moss = smoothstep(0.55, 0.72, vn(q * 2.1 + 40.0));
          flag *= 1.0 - 0.7 * moss; dark = mix(dark, 0.95, flag); col = mix(col, vec3(0.5, 0.51, 0.58) * (0.8 + 0.35 * luck) * (0.86 + 0.28 * vn(q * 5.0)) * (0.55 + heat * 0.6), flag);
        }
      } else dark = 0.24 * smoothstep(0.35, 0.75, vn(q * 1.3) * 0.6 + vn(q * 3.4) * 0.4);
      // What has dropped off the hedges.
      vec3 rose = petal(q, fall); dark = max(dark, 0.45 * rose.z); dark = mix(dark, 1.0, rose.x); col = mix(col, vec3(0.62, 0.03, 0.09) * rose.y * (0.6 + heat * 0.6), rose.x);
    } else if (IN(204.0, 252.0, 140.0, 184.0) || IN(264.0, 286.0, 151.0, 173.0)) {
      // Oak blocks laid herringbone.
      float w = 0.6; vec2 s = q; float col1 = floor(s.x / (w * 2.0)); float slope = mod(col1, 2.0) > 0.5 ? 1.0 : -1.0;
      float v = s.y + slope * (fract(s.x / (w * 2.0)) - 0.5) * w * 2.0;
      dark = max(0.4 * step(fract(v / w), 0.14), 0.3 * step(fract(s.x / (w * 2.0)), 0.07)); dark = max(dark, 0.26 * step(0.6, h21(vec2(col1, floor(v / w)))));
      if (IN(208.0, 248.0, 157.5, 166.5)) {
        // A carpet somebody chose.
        vec2 e = min(q - vec2(208.0, 157.5), vec2(248.0, 166.5) - q); float m = min(e.x, e.y); vec2 g = abs(fract(q / 3.0) - 0.5);
        dark = 1.0; col = (m < 0.3 ? vec3(0.4, 0.26, 0.1) : m < 0.9 ? vec3(0.05, 0.14, 0.16) : g.x + g.y < 0.2 ? vec3(0.45, 0.3, 0.12) : g.x + g.y < 0.4 ? vec3(0.08, 0.18, 0.18) : vec3(0.32, 0.045, 0.06)) * pile(q.yx) * (0.63 + heat * 0.62);
      }
    } else if (IN(200.0, 244.0, 288.0, 324.0)) {
      dark = 0.42 * step(min(fract(q.x), fract(q.y)), 0.1) + 0.12 * step(0.7, h21(floor(q)));
      // Two gutters to the pit, a grating at every fourth yard, and what a mop has left.
      float gy = abs(abs(q.y - 306.0) - 6.5); if (gy < 0.35 && q.x < 239.0) { dark = 0.85; col = vec3(0.13, 0.01, 0.018) * (0.7 + 0.5 * smoothstep(0.4, 0.6, vn(q * vec2(0.6, 3.0) - vec2(uTime * 0.25, 0.0)))); }
      vec2 gr = vec2(abs(fract(q.x / 8.0) - 0.5) * 8.0, gy); if (max(gr.x, gr.y) < 0.8) { dark = 0.95; col = max(gr.x, gr.y) > 0.62 || fract(q.x * 3.0) < 0.4 ? vec3(0.05, 0.055, 0.065) : vec3(0.0); }
      float mop = smoothstep(0.6, 0.78, vn(q * 0.3 + 20.0)); dark = max(dark, 0.3 * mop); col += vec3(0.035, 0.004, 0.008) * mop * smoothstep(0.35, 0.6, vn(q * vec2(0.7, 3.4)));
      vec2 rc = q - vec2(220.0, 306.0); if (abs(length(rc) - 12.6) < 0.18) dark = max(dark, 0.5);
    } else if (IN(258.0, 280.0, 295.0, 317.0)) dark = 0.44 * BOND(q, 0.8, 0.4);
    else if (IN(56.0, 100.0, 288.0, 324.0) || IN(20.0, 42.0, 295.0, 317.0)) {
      // Setts, and straw trodden into them: thick at the walls, worn through where they run.
      vec2 a = plates(q * 1.15); dark = max(0.46 * step(a.x, 0.07), 0.26 * a.y);
      float deep = vn(q * 0.24 + 5.0) * 0.75 + vn(q * 0.8) * 0.35; float mat = smoothstep(0.5, 0.95, deep);
      col = vec3(0.13, 0.09, 0.032) * mat * (0.4 + 0.8 * vn(q * vec2(6.0, 2.2))) * (0.5 + heat * 0.6); dark = max(dark, 0.4 * mat);
      for (int k = 0; k < 4; k++) {
        vec3 f = fallen(turned(float(k) * 0.8) * q + float(k) * 3.7, 0.52, clamp(deep * 1.7 - 0.35, 0.04, 1.0), 0.46); if (f.z > 1.0) continue;
        f.x += (f.y * f.y - 0.02) * (f.z - 0.5) * 1.4; float half_ = 0.14 + 0.09 * fract(f.z * 9.0);
        dark = max(dark, 0.4 * within(max(abs(f.x + 0.03) - 0.03, abs(f.y) - half_))); float stalk = within(max(abs(f.x) - 0.017, abs(f.y) - half_));
        dark = mix(dark, 1.0, stalk); col = mix(col, mix(vec3(0.5, 0.33, 0.11), vec3(0.95, 0.72, 0.34), fract(f.z * 7.0)) * (0.55 + heat * 0.6), stalk);
      }
    } else if (IN(14.0, 34.0, 228.0, 248.0)) {
      // Laid with the ends of long bones.
      vec2 b = q / 0.62 + vec2(0.5 * mod(floor(q.y / 0.62), 2.0), 0.0); vec2 f = (fract(b) - 0.5) * 0.62; vec2 id = floor(b); vec2 g = turned(h21(id) * 6.2832) * f;
      // Two knuckles to an end, a groove between them, each its own size and its own brown; earth in between.
      float big = 0.88 + 0.16 * h21(id + 2.0); vec2 lobe = vec2(length(g - vec2(0.11, 0.0) * big) - 0.18 * big, length(g + vec2(0.13, 0.02) * big) - 0.155 * big);
      float near2 = clamp(0.5 + (lobe.y - lobe.x) / 0.16, 0.0, 1.0); float end = mix(lobe.y, lobe.x, near2) - 0.08 * near2 * (1.0 - near2); float on = within(end);
      float lit = smoothstep(-0.2, 0.2, dot(f, vec2(-0.6, -0.8))); float groove = smoothstep(0.045, 0.0, abs(g.x)) * smoothstep(-0.02, -0.08, end);
      dark = mix(0.56 + 0.2 * vn(q * 5.0), 0.05 + 0.3 * h21(id + 4.0) + 0.3 * (1.0 - lit) + 0.4 * groove + 0.3 * smoothstep(-0.05, 0.0, end), on);
      col = vec3(0.075, 0.062, 0.042) * on * lit * smoothstep(0.0, -0.09, end) * (0.4 + heat * 0.6);
    } else if (length(L - vec2(150.0, 106.0)) < 19.5 && L.y > 87.0) {
      vec2 c = q - vec2(150.0, 106.0); float r = length(c); float a = atan(c.y, c.x);
      float ring = floor(r / 1.8); float n = max(6.0, ring * 6.0);
      dark = 0.42 * max(step(fract(r / 1.8), 0.06), step(fract((a / 6.2832 + 0.5) * n + h21(vec2(ring, 3.0))) * r * 6.2832 / n, 0.1));
      // The hours, cut round where the great bell hangs.
      float hour = fract((a / 6.2832 + 0.5) * 12.0 + 0.5) - 0.5; float third = step(mod(floor((a / 6.2832 + 0.5) * 12.0 + 0.5), 3.0), 0.5);
      dark = max(dark, 0.75 * within((abs(hour) * r * 0.5236 / mix(0.1, 0.3, third) + abs(r - 11.7) / mix(0.7, 0.95, third) - 1.0) * 0.1));
      if (length(c) < 2.6) { dark = max(dark, 0.55 * step(1.9, length(c))); }
    } else if (IN(131.0, 169.0, 339.0, 377.0)) {
      dark = 0.42 * BOND(q, 2.0, 1.2) + 0.16 * step(0.6, h21(floor(vec2(q.x / 2.0 + 0.5 * mod(floor(q.y / 1.2), 2.0), q.y / 1.2))));
      vec2 c = q - vec2(150.0, 354.0); float r = length(c);
      if (abs(r - 12.6) < 0.35 || (r < 6.2 && length(c - vec2(0.0, -2.0)) > 5.0)) { dark = 0.8; col = vec3(0.2, 0.03, 0.045) * (0.6 + 0.4 * worn); }
      else if (abs(r - 11.9) < 0.1 || abs(r - 13.3) < 0.1) { dark = 0.7; col = vec3(0.12, 0.115, 0.13); }
    } else if (IN(205.0, 255.0, 220.0, 256.0) || IN(266.0, 286.0, 228.0, 248.0)) {
      dark = 0.5 * BOND(q, 1.6, 1.0) + 0.2 * step(0.55, h21(floor(vec2(q.x / 1.6 + 0.5 * mod(floor(q.y), 2.0), q.y))));
      float wetf = smoothstep(0.55, 0.7, vn(q * 0.4 + 9.0)); dark = max(dark, wetf * 0.5); col = vec3(0.02, 0.05, 0.045) * wetf * smoothstep(0.5, 0.7, vn(q * 1.6 + uTime * 0.03));
      // A drain down the middle of it, and the headsman's ground ruled off.
      if (L.x < 255.0) {
        float gy = abs(q.y - 238.0); if (gy < 0.45) { dark = 0.95; col = gy > 0.3 || fract(q.x * 2.2) < 0.4 ? vec3(0.05, 0.05, 0.052) : vec3(0.05, 0.004, 0.008); }
        float r = length(q - vec2(237.0, 238.0)); if (abs(r - 12.4) < 0.3) { dark = 0.85; col = vec3(0.13, 0.02, 0.025); }
        // Where the block has stood for three hundred years.
        vec2 d = abs(q - vec2(237.0, 238.0)); if (gy > 0.45 && d.x < 1.3 && d.y < 1.3 || abs(r - 3.0) < 0.12) dark = max(dark, 0.6);
      }
    } else {
      dark = 0.4 * BOND(q, 1.6, 1.0) + 0.16 * step(0.6, h21(floor(vec2(q.x / 1.6 + 0.5 * mod(floor(q.y), 2.0), q.y))));
      if (way < 1.2 && !IN(124.0, 176.0, 278.0, 322.0)) { dark = 0.9; col = (way > 0.9 ? vec3(0.36, 0.21, 0.07) : vec3(0.32, 0.022, 0.045) * (0.4 + 0.6 * worn)) * pile(q) * (0.68 + heat * 0.62); }
    }
  } else if (kind < 1.5) {
    // A string of it standing proud, stones here and there of a darker bed, and damp up from the foot.
    dark = 0.2 * step(0.66, h21(floor(vec2(p.x / 1.5 + 0.5 * mod(floor(p.y / 0.62), 2.0), p.y / 0.62))));
    float band = step(abs(p.y - 5.0), 0.16); if (band > 0.5) { dark = 0.0; col = vec3(0.05, 0.043, 0.05) * (0.4 + heat); }
    dark = max(dark, 0.5 * step(abs(p.y - 4.76), 0.09));
    dark = max(dark, 0.4 * smoothstep(1.1, 0.0, p.y));
  } else dark = 0.3 * step(min(fract(p.x / 1.6), fract(p.y / 1.6)), 0.06);
`;

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

/** One pair of doors: black oak strapped with iron, a pointed arch before them on two clustered piers, a red glass at its head. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const frame = new THREE.Group();
  frame.name = `sangrave-doors-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  const leaves = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.x = side * w.half;
    const leaf = h.model(M('buildDoorLeaf', 3.9, 6.4, side > 0));
    leaf.scale.x = (w.half / 3.9) * -side;
    // A mirrored leaf is turned over instead, so that its faces still look out.
    if (side > 0) { leaf.scale.x = w.half / 3.9; leaf.rotation.y = Math.PI; }
    hinge.add(leaf);
    frame.add(hinge);
    return hinge;
  });
  // The arch stands clear of the doors, so that it can step out of the camera's way.
  const gate = M('buildGateway');
  const arch = new THREE.Group();
  arch.name = 'sangrave-gateway';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  arch.add(h.model(gate.parts));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: RED, fog: false, toneMapped: false }));
  eye.scale.z = 1.2;
  eye.position.y = gate.eye;
  arch.add(eye);
  h.group.add(frame, arch);
  h.halo(ax, y + gate.eye, az, 2.4, RED, 0.3, 0.1);
  for (const side of [-1, 1]) {
    h.hold(...at(side * 5.6, -w.mouth), 1.6, 1.25);
    h.lamp(...((p) => [p[0], 3, p[1]])(at(side * 5.6, -w.mouth - 1.4)), CANDLE, 6, 0.9);
    const [bx, bz] = at(side * 8, -w.mouth - 0.6);
    if (h.claim(bx, bz, 0.8, { solid: 0.6, gap: 0 })) {
      h.put(M('buildBrazier', 1), bx, y, bz, yaw);
      h.fire(bx, y + 1.1, bz, 0.8, 1.1);
    }
  }
  return {
    frame,
    eye,
    arch,
    top: gate.top,
    /** `shut` 1 the doors to, 0 folded back against the walls beyond. */
    set(shut) {
      const a = (1 - Math.max(0, Math.min(1, shut))) * 1.62;
      leaves[0].rotation.y = -a;
      leaves[1].rotation.y = a;
    },
  };
}

/** Castle Sangrave as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildCastleSangrave(world, buildCasDen) {
  const font = V.rooms.at(-1);
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: SANGRAVE,
    mood: MOOD,
    moodBoss: MOOD_LORD,
    moods: MOODS,
    dress,
    walls,
    paint,
    rise,
    tick,
    skin: { head: HEAD, body: SKIN, uniforms: { uO: { value: new THREE.Vector2(V.ox, V.oz) } } },
    ward,
    seat: { x: font.x, z: font.z, hw: 8, hd: 8 },
    words: {
      opens: 'The door opens by itself',
      again: (name) => `${name}: those who keep it have risen, and the door is shut.`,
      held: (_name, left) => `The door is held shut from within. ${left} who keep it still stand${left === 1 ? 's' : ''}.`,
    },
    color: RED,
    dust: 0xc8b890,
    light: CANDLE,
  });
}
