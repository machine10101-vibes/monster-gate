import { Joiner, SKIN, pieces } from './joinery.js';
import { buildBollard, buildGangplank, buildHarborCrane, buildQuayEdge, buildRowboat } from './windwardModels.js';
import { KS } from './keepKit.js';
import { GOLD, STONE, TRIM, Wall, ashlar, block, course, shade } from './falenstineKit.js';
import { buildHall, buildMageTower } from './falenstineHalls.js';
import { buildChain, buildGatehouse, buildHarborArm, buildKeep, buildTower, buildWallPiece } from './falenstineWalls.js';
import {
  buildAltar, buildBanner, buildBannerPole, buildBed, buildBench, buildFountain, buildHearth, buildPortal, buildShelf, buildStairs, buildStall, buildStatue, buildTable, buildTelescope, buildThrone, buildTreasure,
} from './falenstineProps.js';

export { buildHall, buildHouse, buildMageTower } from './falenstineHalls.js';
export { buildChain, buildGatehouse, buildHarborArm, buildKeep, buildTower, buildWallPiece };
export {
  buildAltar, buildBanner, buildBannerPole, buildBed, buildBench, buildFountain, buildHearth, buildPortal, buildShelf, buildStairs, buildStall, buildStatue, buildTable, buildTelescope, buildThrone, buildTreasure,
};

/**
 * The models of Falenstine, gathered: homes and halls (falenstineHalls.js), walls, towers, the harbor arms and the keep
 * (falenstineWalls.js), the square's and the castle's furniture (falenstineProps.js), and here the boats and the walls of
 * the castle's floors. Every building is built with its door on +z; the city builder turns it to face its street.
 */

/** A fishing boat hauled up on the beach: the coast's shared rowboat at 6.7 m, settled a little into the sand. */
export function buildBoat() {
  return buildRowboat({ scale: 1.6, lift: 0.3, seed: 61 });
}

/**
 * The walls of one floor of the castle, from the plan's cells: dressed stone over a skirting, a painted frieze between
 * gilt lines, a pier every few steps, a coping. The terrain is the floor.
 */
export function buildFloorShell(plan, f) {
  const K = new Joiner(140 + (f.level || 0));
  const [w, d, H] = [f.x1 - f.x0, f.z1 - f.z0, 4.5];
  const cell = (x, z) => (x < 0 || z < 0 || x >= w || z >= d ? 0 : plan.cls[(f.z0 + z) * plan.W + f.x0 + x]);
  const wall = (x, z) => cell(x, z) === 10;
  const face = (o, u, len, open) => {
    const s = new Wall(o, u, len);
    if (!open) {
      K.next();
      K.of(SKIN.STONE, u).face([s.at(0, 0), s.at(len, 0), s.at(len, H), s.at(0, H)], s.n, shade(STONE[1], 0.8));
      K.of();
      return;
    }
    const seed = Math.round(o[0] * 3 + o[2] * 7);
    ashlar(K, s, 0.3, 2.9, { row: 0.65, long: 1.45, seed });
    ashlar(K, s, 3.55, H - 0.2, { row: 0.75, long: 1.6, seed: seed + 1 });
    block(K, s, 0, len, 0, 0.3, 0, 0.09, shade(TRIM, 0.86), { slope: 0.03, skip: 'an' });
    K.next();
    K.of(SKIN.PLASTER, u).face([s.at(0, 2.9, 0.02), s.at(len, 2.9, 0.02), s.at(len, 3.55, 0.02), s.at(0, 3.55, 0.02)], s.n, 0x7a2a2a, { rims: [0, 0, 0, 0] });
    for (const y of [2.86, 3.5]) block(K, s, 0, len, y, y + 0.09, 0, 0.06, GOLD, { stuff: SKIN.BRASS, skip: 'a' });
    // Lozenges of gilt along the frieze.
    const n = Math.floor(len / 1.6);
    K.of(SKIN.BRASS);
    for (let k = 0; k < n; k++) {
      const l = ((k + 0.5) / n) * len;
      K.next();
      K.face([s.at(l - 0.2, 3.225, 0.03), s.at(l, 3.06, 0.03), s.at(l + 0.2, 3.225, 0.03), s.at(l, 3.39, 0.03)], s.n, GOLD, { rims: [0, 0, 0, 0] });
    }
    K.of();
    course(K, s, H - 0.2, { h: 0.2, out: 0.12, ends: false });
    const bays = Math.floor(len / 8);
    for (let k = 1; k < bays; k++) {
      const l = (k / bays) * len;
      block(K, s, l - 0.34, l + 0.34, 0.3, 2.86, 0, 0.12, shade(STONE[2], 1), { skip: 'anf' });
      block(K, s, l - 0.42, l + 0.42, 2.62, 2.86, 0, 0.17, TRIM, { skip: 'a' });
      block(K, s, l - 0.42, l + 0.42, 0, 0.45, 0, 0.18, TRIM, { slope: 0.05, skip: 'an' });
    }
  };
  // Along each line between cells, the runs where wall meets floor (or the dark beyond).
  const runs = (n, side) => {
    const out = [];
    for (let k = 0; k <= n; k++) {
      const v = k < n ? side(k) : null;
      const last = out[out.length - 1];
      if (last && last.v === v && last.b === k) last.b = k + 1;
      else if (v != null) out.push({ v, a: k, b: k + 1 });
    }
    return out;
  };
  const look = (on, off) => (on && off !== 10 ? off === 9 || off === 11 : null);
  for (let z = 0; z < d; z++) {
    for (const { v, a, b } of runs(w, (x) => look(wall(x, z), cell(x, z + 1)))) face([a, 0, z + 1], [1, 0, 0], b - a, v);
    for (const { v, a, b } of runs(w, (x) => look(wall(x, z), cell(x, z - 1)))) face([b, 0, z], [-1, 0, 0], b - a, v);
  }
  for (let x = 0; x < w; x++) {
    for (const { v, a, b } of runs(d, (z) => look(wall(x, z), cell(x + 1, z)))) face([x + 1, 0, b], [0, 0, -1], b - a, v);
    for (const { v, a, b } of runs(d, (z) => look(wall(x, z), cell(x - 1, z)))) face([x, 0, a], [0, 0, 1], b - a, v);
  }
  // The tops of the walls, in the longest slabs that fit.
  const done = new Set();
  K.of(SKIN.STONE);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    if (!wall(x, z) || done.has(z * w + x)) continue;
    const free = (i, j) => wall(i, j) && !done.has(j * w + i);
    let [a, b] = [1, 1];
    while (a < 3 && free(x + a, z)) a++;
    while (b < 3 && Array.from({ length: a }, (_, i) => free(x + i, z + b)).every(Boolean)) b++;
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) done.add((z + j) * w + x + i);
    K.next();
    K.face([[x, H, z + b], [x + a, H, z + b], [x + a, H, z], [x, H, z]], [0, 1, 0], shade(TRIM, 0.88 + ((x * 7 + z * 3) % 5) * 0.03), { rims: [-1, -1, -1, -1] });
  }
  K.of();
  return pieces(K);
}

export function buildFalenstineModels() {
  const kinds = {};
  return {
    hall: (spec) => {
      const key = `${spec.kind}:${spec.w}:${spec.d}:${spec.h}:${spec.v || 0}:${spec.sign || ''}`;
      return (kinds[key] ||= spec.kind === 'magetower' ? buildMageTower(spec) : buildHall(spec));
    },
    wall: (len, h) => (kinds[`wall${len}:${h}`] ||= buildWallPiece(len, h)),
    tower: (r, h, roof, banner) => (kinds[`tower${r}:${h}:${roof}:${banner}`] ||= buildTower(r, h, roof, banner)),
    gatehouse: () => (kinds.gatehouse ||= buildGatehouse()),
    armWest: () => (kinds.armW ||= buildHarborArm(false)),
    armEast: () => (kinds.armE ||= buildHarborArm(true)),
    chain: () => (kinds.chain ||= buildChain()),
    keep: () => (kinds.keep ||= buildKeep()),
    stall: (c, g) => (kinds[`stall${c}${g}`] ||= buildStall(c, g)),
    fountain: () => (kinds.fountain ||= buildFountain()),
    statue: () => (kinds.statue ||= buildStatue()),
    gangway: (run, rise) => (kinds[`gangway${run}:${rise}`] ||= buildGangplank({ run, rise, wid: 1.3, seed: 3 })),
    quayEdge: (len, steps, seed) => (kinds[`quay${len}:${steps}:${seed}`] ||= buildQuayEdge({ len, steps, seed })),
    bollard: (v) => (kinds[`bollard${v}`] ||= buildBollard(v, v ? 3 : 1)),
    crane: () => (kinds.crane ||= buildHarborCrane()),
    boat: () => (kinds.boat ||= buildBoat()),
    bannerPole: (c) => (kinds[`pole${c}`] ||= buildBannerPole(c)),
    bench: () => (kinds.bench ||= buildBench()),
    table: (len, cloth) => (kinds[`table${len}${cloth}`] ||= buildTable(len, cloth)),
    throne: () => (kinds.throne ||= buildThrone()),
    shelf: () => (kinds.shelf ||= buildShelf()),
    bed: (c) => (kinds[`bed${c}`] ||= buildBed(c)),
    hearth: () => (kinds.hearth ||= buildHearth()),
    banner: (c) => (kinds[`banner${c}`] ||= buildBanner(c)),
    stairs: () => (kinds.stairs ||= buildStairs()),
    telescope: () => (kinds.telescope ||= buildTelescope()),
    treasure: () => (kinds.treasure ||= buildTreasure()),
    altar: () => (kinds.altar ||= buildAltar()),
    portal: () => (kinds.portal ||= buildPortal()),
  };
}

export { KS };
