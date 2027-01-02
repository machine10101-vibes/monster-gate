import { hash2 } from '../engine/voxel.js';
import { GID_TILE } from '../data/gidra.js';
import { GID_ROADS, GID_SETTLEMENTS } from '../data/gidraSettlements.js';
import { makeLine } from './lineKit.js';

/**
 * The plan of every settlement on Gidra, worked out from src/data/gidraSettlements.js: where its streets are paved, where
 * each house, stall and lamp stands and which way it faces, and where its people can stand. It hangs on the data alone, so
 * the ground (gidraTerrain.js), the dressing (gidraTowns.js) and World 1 read the same town, and every player sees it.
 *
 * Places are in cells from the settlement's middle, x east and z south. A piece turned by `rot` has its front (+z) to
 * (sin rot, cos rot).
 */

const T = GID_TILE;
const RAD = Math.PI / 180;

/**
 * How much room each model takes: `b` what it covers, roof and all, [x0, z0, x1, z1]; `f` its walls, where a hunter is
 * stopped ([x0, z0, x1, z1], a round's radius, or posts [[x, z, r]...]; 0 is walked through). One entry, or one for each
 * of its kinds; `o` marks one that covers a round, not a square. tests/gidra-settlements.test.js holds them to the models.
 */
const H = (f, b, o = false) => ({ f, b, o });
export const ROOM = {
  blossomHouse: [H([-3.4, -2.8, 3.4, 2.8], [-4.8, -4.1, 4.8, 4.7]), H([-4, -3.3, 4, 3.3], [-5.4, -4.6, 5.4, 4.6]), H([-4.6, -2.7, 4.6, 2.7], [-6, -4, 6, 4.6]), H([-3, -3, 3, 3], [-4.3, -4.3, 4.3, 5])],
  harbourHouse: [H([-3.5, -2.9, 3.5, 2.9], [-3.9, -3.2, 3.9, 3.2]), H([-3, -3.5, 3, 3.5], [-3.3, -3.9, 3.3, 4.6]), H([-4.5, -3, 4.5, 3], [-4.9, -3.3, 4.9, 3.3])],
  mudHouse: [H([-3.2, -3.2, 3.2, 3.2], [-4.2, -4.1, 4.2, 4.1]), H([-4.2, -3.1, 5.1, 3.3], [-5.2, -4, 6.1, 4.2]), H([-3.7, -2.8, 4.2, 2.8], [-4.7, -3.7, 4.8, 3.7])],
  granary: H(1.3, [-1.9, -1.9, 1.9, 1.9]),
  heartHouse: [H([-3.4, -3, 3.4, 3], [-3.8, -3.3, 3.8, 3.4]), H([-3, -3.7, 3, 3.7], [-3.3, -4.1, 3.3, 4.1]), H([-4.4, -3, 4.4, 3.2], [-4.8, -3.3, 4.8, 4.7])],
  mapleHouse: [H([-4.2, -3.7, 4.2, 3.7], [-4.2, -3.8, 4.2, 3.8]), H([-3.8, -4.3, 3.8, 4.3], [-4, -4.5, 4, 6]), H([-4.8, -3.3, 4.8, 3.3], [-5.5, -3.9, 5.5, 3.9])],
  jadeHouse: [H([-3.1, -2.6, 3.1, 3.4], [-4.7, -4.2, 4.7, 5.6]), H([-3.9, -3.2, 3.9, 3.2], [-5.4, -4.7, 5.4, 4.7]), H([-2.6, -2.6, 2.6, 3.4], [-4.2, -4.2, 4.2, 5.5])],
  domeHouse: [H(3, [-3, -3, 3, 3.3]), H([-3.8, -2.9, 3.8, 2.9], [-3.8, -2.9, 3.8, 3.2]), H(3.1, [-3.2, -3.2, 3.2, 3.5])],
  capHouse: [H(2.2, [-3.8, -3.8, 3.8, 3.8]), H(2.7, [-4.3, -4.2, 4.3, 4.2]), H(2.1, [-3.8, -3.7, 3.8, 3.7]), H(2.2, [-3.8, -3.8, 3.8, 3.8])],
  coralHouse: [H([-3.1, -2.9, 3.1, 2.9], [-3.7, -3.4, 3.7, 5.8]), H(2.7, [-4, -4, 4, 5.4]), H([-3.8, -2.6, 3.8, 2.6], [-4.3, -3, 4.3, 5.4])],
  croftHouse: [H([-4.1, -3.6, 4.1, 3.6], [-4.1, -3.6, 4.1, 3.6]), H([-3.4, -3.6, 3.4, 3.6], [-3.4, -3.6, 3.4, 3.6]), H([-5.1, -3.6, 5.1, 3.6], [-5.1, -3.6, 5.1, 3.6])],
  prismHouse: [H(3.2, [-3.4, -3.4, 3.4, 3.4]), H(3.6, [-3.8, -3.8, 3.8, 3.8]), H(2.9, [-3.1, -3.1, 3.1, 3.1])],
  ribTent: [H([-2.7, -3.2, 2.7, 2.6], [-3.1, -3.5, 3.1, 3.5]), H([-3, -4, 3, 3.3], [-3.4, -4.3, 3.4, 4.3]), H([-2.4, -2.6, 2.4, 2], [-2.8, -2.8, 2.8, 2.8])],
  yurt: [H(2.7, [-2.7, -2.7, 2.7, 2.8]), H(3.3, [-3.3, -3.3, 3.3, 3.4]), H(2.4, [-2.4, -2.4, 2.4, 2.5])],
  campTent: H([-1.9, -1.9, 1.9, 1.7], [-2.4, -2.1, 2.4, 2.1]),
  rosePagoda: H([-5.6, -5.6, 5.6, 5.6], [-6.6, -6.6, 6.6, 7.2]),
  jadeTower: H([-5, -5, 5, 5], [-6, -6, 6, 6.6]),
  petalGate: H([[-3.4, 0, 0.5], [3.4, 0, 0.5]], [-5.2, -0.5, 5.2, 0.5]),
  ninthLight: H(3.9, [-3.9, -3.8, 3.9, 5.1]),
  lionHall: H([-9.6, -7.6, 9.6, 7.6], [-10.2, -8.1, 10.2, 8.1]),
  heartKeep: H(5.3, [-5.3, -5.3, 5.3, 6.5]),
  longLodge: H([-6, -5.4, 6, 5.2], [-6.8, -6, 6.8, 8.1]),
  opalDome: H(7.9, [-8.3, -8.3, 8.3, 8.3]),
  broch: H(5.2, [-5.2, -5.2, 5.2, 5.7]),
  hearth: H(1.5, [-2.9, -2.9, 2.9, 2.9], true),
  stall: H([-1.7, -0.8, 1.7, 0.9], [-1.8, -1, 1.8, 1.6]),
  lamp: H(0.3, [-0.5, -0.4, 0.9, 0.4]),
  banner: H(0.3, [-0.3, -0.3, 0.9, 0.3]),
  well: H(1.2, [-1.5, -1.1, 1.5, 1.1]),
  koi: H(1, [-1.25, -1.2, 1.25, 1.2], true), // for each cell of its radius
  sunPillar: H([-2.1, -2.1, 2.1, 2.1], [-2.2, -2.2, 2.2, 2.2]),
  rack: H([-1.7, -0.3, 1.7, 0.3], [-1.8, -0.4, 1.8, 0.4]),
  stakes: H([-3, -0.35, 3, 0.35], [-3, -0.35, 3, 0.35]),
  goods: H(0.9, [-1.3, -0.9, 1.3, 0.9]),
  wagon: H([-2, -1, 2.2, 1], [-2.3, -1.1, 3.8, 1.8]),
  board: H(0.8, [-1.2, -1, 1.2, 1]),
  bed: H([-1.5, -0.7, 1.5, 0.7], [-1.6, -0.8, 1.6, 0.8]),
  seat: H([-0.9, -0.2, 0.9, 0.2], [-1, -0.25, 1, 0.25]),
  trays: H([-1.6, -0.5, 1.6, 0.5], [-1.7, -0.5, 1.7, 0.6]),
  warHut: [H([-2.9, -2.3, 2.9, 2.3], [-3.4, -2.8, 3.4, 3.2]), H(2.5, [-3, -3, 3, 3.2]), H([-2.9, -2.3, 2.9, 2.3], [-3.4, -2.8, 3.4, 3.2]), H(2.5, [-3, -3, 3, 3.2])],
  duskTent: H(2, [-2.5, -2.5, 2.5, 2.6]),
  duskLamp: H(0.3, [-0.5, -0.5, 0.5, 0.5]),
  blackFlag: H(0.6, [-1, -0.9, 2, 0.9]),
  'C.dwarfHouses': [H([-3.2, -2.6, 3.2, 2.6], [-3.4, -2.7, 3.5, 2.8]), H([-3.4, -2.7, 3.5, 2.7], [-3.6, -2.9, 3.8, 2.8]), H([-4, -3.1, 4, 3.1], [-4.3, -3.3, 4.4, 3.3]), H([-3.1, -3.2, 3.1, 3.1], [-3.3, -3.4, 3.3, 3.3]), H([-3.5, -2.5, 3.8, 2.6], [-3.7, -2.6, 4.1, 2.8])],
  'C.greatForge': H([-4.4, -2.9, 4.4, 2.9], [-4.5, -3, 4.5, 3]),
  'C.runeStones': H([-1, -0.5, 1, 0.6], [-1.2, -0.7, 1.2, 0.8]),
  'C.brazier': H(0.7, [-1, -1, 1, 1]),
  'C.orePiles': H(1.9, [-2.5, -2.2, 2.7, 2.4]),
  'C.carts': H([-1.1, -1.5, 1.1, 1.5], [-1.3, -1.8, 1.3, 1.8]),
  'C.blocks': H([-1.9, -1.1, 1.9, 1.3], [-2, -1.3, 2, 1.5]),
  'C.timber': H([-2, -1, 2, 1.1], [-2.1, -1.2, 2.1, 1.3]),
  'C.crane': H(1, [-1, -1, 1, 1]),
  'C.tents': H(2, [-2.5, -2.1, 2.5, 2.3]),
  'C.mineEntrance': H([-4.1, -3, 4.1, 1], [-4.3, -3.2, 4.5, 2.2]),
  'C.cairns': H(0.9, [-1.2, -1, 1.2, 1.2]),
  'T.fishRack': H([-3.2, -0.6, 3.2, 0.6], [-3.4, -1, 3.4, 1]),
  'T.rowboats': H([-1, -2.8, 1, 2.5], [-1.2, -3.2, 1.2, 2.8]),
  'T.cyclopsHuts': H(4.4, [-5, -4.7, 5.1, 5.5]),
  'T.spit': H([[-4.5, 0, 0.6], [4.5, 0, 0.6], [0, 0, 1]], [-5.6, -1.3, 5.7, 1.3]),
  'T.eyeTotem': H(1.4, [-1.6, -1.6, 1.7, 1.7]),
  'T.boneArch': H([[-3.6, 0, 0.9], [3.6, 0, 0.9]], [-4.2, -3.1, 4.3, 3.1]),
  'T.boulders': H(2.1, [-2.6, -2.5, 3, 2.7]),
  'M.orcFire': H(0.8, [-0.8, -0.8, 0.8, 0.8]),
  'M.orcTotem': H(0.5, [-0.5, -0.4, 0.5, 0.4]),
  'M.orcRack': H([-0.8, -0.2, 0.8, 0.2], [-0.8, -0.3, 0.8, 0.3]),
  'M.orcHide': H([-0.7, -0.1, 0.7, 0.2], [-0.7, -0.2, 0.7, 0.3]),
  'M.orcBones': H(0, [-0.5, -0.5, 0.5, 0.5]),
  'M.orcBanner': H(0.3, [-0.8, -0.3, 0.8, 0.4]),
  'M.orcCross': H([-0.8, -0.2, 0.8, 0.2], [-0.8, -0.3, 0.8, 0.3]),
};
/** The room of one piece: its model's, for its kind, a pond's by its radius. */
export function roomOf(model, which) {
  const r = ROOM[model];
  if (!r) throw new Error('no room set for ' + model);
  if (model === 'koi') return { f: which + 0.3, b: r.b.map((v) => v * which), o: true };
  return Array.isArray(r) ? r[which % r.length] : r;
}

/** How wide the ease from a settlement's level ground out to the land is, in cells. */
export const PAD_EDGE = 15;
/** A street's half width where it does not say. */
const LANE = { city: 2.1, town: 1.9, village: 1.6, camp: 1.5, hostile: 1.5 };

const roadLines = GID_ROADS.map((r) => ({ ...r, line: makeLine(r.pts, 3, 1) }));
/** The roads, smoothed, in cells: the ground lays them and the town plans take them as streets. */
export const gidRoadLines = () => roadLines;

/** A street's points a cell apart. */
function course(lane, square) {
  if (lane.pts) {
    const u = lane.pts.map(([x, z]) => [x / T, z / T]);
    return makeLine(u, 3, 1).pts;
  }
  const [r, a0, a1] = lane.ring ? [lane.ring, 0, 360] : lane.arc;
  const n = Math.ceil((r * (a1 - a0) * RAD) / 1);
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = (a0 + ((a1 - a0) * k) / n) * RAD;
    return [square[0] + Math.sin(a) * r, square[1] + Math.cos(a) * r];
  });
}

function segDist(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1e-6;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/** Work out one settlement. */
function lay(town) {
  const R = town.r;
  const cx = town.u * T;
  const cz = town.v * T;
  const [sx, sz, sr] = town.square;
  const plan = { town, x: cx, z: cz, r: R, lanes: [], pieces: [], lamps: [], doors: [], stalls: [], clash: [] };

  /* The streets: the roads that come in, cut at the edge, then the town's own. */
  for (const road of roadLines) {
    let run = [];
    const runs = [];
    for (const [x, z] of road.line.pts) {
      if (Math.hypot(x - cx, z - cz) < R + 3) run.push([x - cx, z - cz]);
      else if (run.length) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length) runs.push(run);
    for (const pts of runs) if (pts.length > 3) plan.lanes.push({ pts, half: road.half, road: road.id, row: true });
  }
  for (const lane of town.lanes || []) plan.lanes.push({ pts: course(lane, town.square), half: lane.half || LANE[town.kind], row: lane.row !== false });

  /* Two grids over it, a cell to a square: how far each is from paving, and what has been built on. */
  const n = R * 2 + 9;
  const o = R + 4;
  plan.n = n;
  plan.o = o;
  const pave = new Float32Array(n * n).fill(99);
  // The grid's squares are the ground's own cells, so its middle is moved to a whole cell.
  const ox = Math.floor(cx) - o;
  const oz = Math.floor(cz) - o;
  plan.ox = ox;
  plan.oz = oz;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pave[j * n + i] = Math.hypot(ox + i + 0.5 - cx - sx, oz + j + 0.5 - cz - sz) - sr;
  for (const { pts, half } of plan.lanes) {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k];
      const reach = half + 7;
      for (let j = Math.max(0, Math.floor(cz + az - reach - oz)); j <= Math.min(n - 1, cz + az + reach - oz); j++) {
        for (let i = Math.max(0, Math.floor(cx + ax - reach - ox)); i <= Math.min(n - 1, cx + ax + reach - ox); i++) {
          const d = segDist(ox + i + 0.5 - cx, oz + j + 0.5 - cz, pts[k], pts[k + 1]) - half;
          if (d < pave[j * n + i]) pave[j * n + i] = d;
        }
      }
    }
  }
  plan.pave = pave;
  const built = new Uint8Array(n * n);
  plan.built = built;
  const cell = (x, z) => Math.floor(cz + z - oz) * n + Math.floor(cx + x - ox);

  /** The points over a turned box, half a cell apart, and the box itself grown by `grow`. */
  const over = ({ b, o: round }, x, z, rot, s, grow) => {
    const c = Math.cos(rot);
    const k = Math.sin(rot);
    const out = [];
    const x0 = b[0] * s - grow;
    const x1 = b[2] * s + grow;
    const z0 = b[1] * s - grow;
    const z1 = b[3] * s + grow;
    const nx = Math.max(1, Math.ceil((x1 - x0) / 0.6));
    const nz = Math.max(1, Math.ceil((z1 - z0) / 0.6));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const lx = x0 + ((x1 - x0) * i) / nx;
      const lz = z0 + ((z1 - z0) * j) / nz;
      if (round && Math.hypot(lx, lz) > b[2] * s + grow) continue;
      out.push([x + lx * c + lz * k, z - lx * k + lz * c]);
    }
    return out;
  };
  /** May a piece stand there? `street`: how far it must keep from paving (null: it may stand on it). `own`: a house whose eaves it may stand under. */
  const free = (pts, street, own = 0) => {
    for (const [x, z] of pts) {
      if (Math.hypot(x, z) > R + 2.5) return false;
      const i = cell(x, z);
      if ((built[i] && built[i] !== own) || (street !== null && pave[i] < street)) return false;
    }
    return true;
  };
  const onLane = (pts) => {
    for (const { pts: line, half, row } of plan.lanes) if (row) for (const [x, z] of pts) for (let k = 0; k < line.length; k += 2) if (Math.hypot(x - line[k][0], z - line[k][1]) < half + 0.2) return true;
    return false;
  };
  const put = (model, which, x, z, rot, s = 1, grow = 0.25, mark = 1) => {
    const room = roomOf(model, which);
    for (const [px, pz] of over(room, x, z, rot, s, grow)) if (Math.hypot(px, pz) < o - 1) built[cell(px, pz)] = mark;
    const piece = { m: model, v: which, x, z, rot, s };
    plan.pieces.push(piece);
    return piece;
  };

  /* What stands at a given place. */
  for (const [model, which, x, z, deg, s = 1] of town.set || []) {
    const pts = over(roomOf(model, which), x, z, deg * RAD, s, 0);
    if (!free(pts, null) || (model !== 'hearth' && Math.hypot(x - sx, z - sz) > 2 && onLane(pts))) plan.clash.push([model, x, z]);
    put(model, which, x, z, deg * RAD, s);
  }
  /* What stands round the square, shifted along it until it is off the streets. */
  for (const [model, kinds, radius, first] of town.round || []) {
    kinds.forEach((which, k) => {
      const a0 = first + (k * 360) / kinds.length;
      for (let t = 0; t < 180; t++) {
        const step = Math.floor(t / 3);
        const a = (a0 + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 4) * RAD;
        const far = radius + (model === 'stall' ? [0, 1.3, -1][t % 3] : 0);
        const x = sx + Math.sin(a) * far;
        const z = sz + Math.cos(a) * far;
        const pts = over(roomOf(model, which), x, z, a + Math.PI, 1, 0.3);
        if (!free(pts, null) || onLane(pts)) continue;
        const p = put(model, which, x, z, a + Math.PI, 1, 0.5);
        if (model === 'stall') plan.stalls.push(p);
        return;
      }
      plan.clash.push([model, which, 'round']);
    });
  }
  /* A gate, or a pair of posts, over each road that comes in. */
  if (town.gateway) {
    const [model, which, at] = town.gateway;
    for (const { pts, half, road } of plan.lanes) {
      if (!road) continue;
      for (const list of [pts, [...pts].reverse()]) {
        // Only where it comes in from outside.
        if (Math.hypot(...list[0]) < R - 1) continue;
        const k = list.findIndex(([x, z]) => Math.hypot(x, z) < at);
        if (k < 2) continue;
        const [x, z] = list[k];
        const [bx, bz] = list[Math.min(list.length - 1, k + 3)];
        const rot = Math.atan2(x - bx, z - bz);
        if (model === 'petalGate') put(model, which, x, z, rot);
        else for (const side of [-1, 1]) put(model, which, x + Math.cos(rot) * side * (half + 1.1), z - Math.sin(rot) * side * (half + 1.1), rot + (side < 0 ? Math.PI : 0));
      }
    }
  }
  /* A wall round it, open where a street goes out. */
  if (town.fence) {
    const [model, , at, len] = town.fence;
    const count = Math.round((Math.PI * 2 * at) / len);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const x = Math.sin(a) * at;
      const z = Math.cos(a) * at;
      const pts = over(roomOf(model, 0), x, z, a, 1, 0);
      if (free(pts, 0.4)) put(model, k % 3, x, z, a, 1, 0.1);
    }
  }

  /* The houses: down both sides of every street, each in the first plot it fits. */
  const seed = Math.round(cx * 3 + cz);
  const kinds = (town.homes || []).flatMap(([model, count]) => Array.from({ length: count }, (_, v) => [model, v]));
  let made = 0;
  const paths = [];
  const build = (model, v, x, z, rot) => {
    const p = put(model, v, x, z, rot, 1, 0.45, 10 + made);
    const { b, f } = roomOf(model, v);
    p.home = true;
    plan.doors.push({ x: x + Math.sin(rot) * (b[3] + 0.5), z: z + Math.cos(rot) * (b[3] + 0.5), rot, home: p, side: typeof f === 'number' ? [-f, f] : [f[0], f[2]], mark: 10 + made });
    made++;
  };
  const walk = (pts, half, side) => {
    for (let k = 1; k < pts.length - 1 && made < town.houses; k++) {
      const [x, z] = pts[k];
      const [ax, az] = pts[Math.max(0, k - 2)];
      const [bx, bz] = pts[Math.min(pts.length - 1, k + 2)];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      // Out from the street, to one side of it.
      const nx = (-(bz - az) / l) * side;
      const nz = ((bx - ax) / l) * side;
      const rot = Math.atan2(-nx, -nz);
      for (let t = 0; t < kinds.length; t++) {
        const [model, v] = kinds[(Math.floor(hash2(made * 7 + seed, side * 3 + k * 0.01, 71) * kinds.length) + t) % kinds.length];
        const room = roomOf(model, v);
        const { b } = room;
        const off = half + 1.2 + b[3];
        const hx = x + nx * off;
        const hz = z + nz * off;
        if (!free(over(room, hx, hz, rot, 1, 0.5), -0.3)) continue;
        build(model, v, hx, hz, rot);
        k += Math.floor(b[2] * 1.4);
        break;
      }
    }
  };
  if (kinds.length && town.houses) {
    // Round the square first, then down each street from it.
    if (sr > 3) {
      const rim = course({ ring: sr - 0.5 }, town.square);
      walk(rim, 0.5, 1);
    }
    for (const lane of plan.lanes) {
      if (!lane.row) continue;
      const pts = Math.hypot(...lane.pts[0]) > Math.hypot(...lane.pts[lane.pts.length - 1]) ? [...lane.pts].reverse() : lane.pts;
      for (const side of [-1, 1]) walk(pts, lane.half, side);
    }
    // Then the plots behind: nearest the streets first, each house turned to the paving and joined to it by a path.
    const plots = [];
    for (let z = -R; z <= R; z += 1.5) for (let x = -R; x <= R; x += 1.5) {
      if (Math.hypot(x, z) > R - 2) continue;
      const d = pave[cell(x, z)];
      if (d > 3 && d < 16) plots.push([d, x, z]);
    }
    plots.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
    for (const [d, x, z] of plots) {
      if (made >= town.houses) break;
      if (built[cell(x, z)]) continue;
      // The nearest paved cell, looked for along the ways round.
      let way = null;
      for (let a = 0; a < 48; a++) {
        const ux = Math.sin((a / 48) * Math.PI * 2);
        const uz = Math.cos((a / 48) * Math.PI * 2);
        for (let t = d - 1; t < d + 3; t += 0.5) {
          if (Math.hypot(x + ux * t, z + uz * t) > R || pave[cell(x + ux * t, z + uz * t)] > 0) continue;
          if (!way || t < way.t) way = { t, rot: Math.atan2(ux, uz), ux, uz };
          break;
        }
      }
      if (!way) continue;
      for (let t = 0; t < kinds.length; t++) {
        const [model, v] = kinds[(Math.floor(hash2(x + seed, z, 79) * kinds.length) + t) % kinds.length];
        const room = roomOf(model, v);
        if (!free(over(room, x, z, way.rot, 1, 0.5), -0.3)) continue;
        // Its path has to be open.
        const from = room.b[3] + 0.6;
        let open = true;
        for (let q = from; q < way.t && open; q += 0.5) for (const w of [-0.8, 0, 0.8]) if (built[cell(x + way.ux * q + way.uz * w, z + way.uz * q - way.ux * w)]) open = false;
        if (!open) continue;
        build(model, v, x, z, way.rot);
        if (way.t - from > 1) paths.push([[x + way.ux * from, z + way.uz * from], [x + way.ux * (way.t + 0.5), z + way.uz * (way.t + 0.5)]]);
        for (let q = from; q < way.t; q += 0.5) for (const w of [-0.6, 0, 0.6]) built[cell(x + way.ux * q + way.uz * w, z + way.uz * q - way.ux * w)] = 2;
        break;
      }
    }
  }
  // The paths to those doors are trodden into the ground like the streets.
  for (const [p0, p1] of paths) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = segDist(ox + i + 0.5 - cx, oz + j + 0.5 - cz, p0, p1) - 0.85;
    if (d < pave[j * n + i]) pave[j * n + i] = d;
  }
  plan.houses = made;

  /* Lamps down the streets, first one side and then the other, and round the square. */
  if (town.kind !== 'hostile') {
    const lampAt = (x, z, rot) => {
      const pts = over(roomOf('lamp', 0), x, z, rot, 1, 0.1);
      if (!free(pts, null) || plan.pave[cell(x, z)] < -0.2 || plan.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 7.5)) return false;
      plan.lamps.push(put('lamp', 0, x, z, rot, 1, 0.1));
      return true;
    };
    const every = town.kind === 'city' ? 10 : 11;
    for (const { pts, half } of plan.lanes) {
      let side = 1;
      let last = -4;
      for (let k = 2; k < pts.length - 2; k++) {
        if (k - last < every) continue;
        const [x, z] = pts[k];
        const [ax, az] = pts[k - 2];
        const [bx, bz] = pts[k + 2];
        const l = Math.hypot(bx - ax, bz - az) || 1;
        for (const sd of [side, -side]) {
          const nx = (-(bz - az) / l) * sd;
          const nz = ((bx - ax) / l) * sd;
          // Its arm reaches over the street.
          if (!lampAt(x + nx * (half + 0.75), z + nz * (half + 0.75), Math.atan2(nz, -nx))) continue;
          side = -sd;
          last = k;
          break;
        }
      }
    }
    if (sr > 6) for (let k = 0; k < 8; k++) {
      const a = (k / 8 + 0.06) * Math.PI * 2;
      lampAt(sx + Math.sin(a) * (sr + 0.8), sz + Math.cos(a) * (sr + 0.8), Math.atan2(Math.cos(a), -Math.sin(a)));
    }
  }

  /* By each door, one or two of the things its people keep there. */
  const yards = town.yards || [];
  plan.doors.forEach((d, k) => {
    for (const side of [-1, 1]) {
      const at = k * 2 + (side > 0 ? 1 : 0);
      if (!yards.length || hash2(k * 5 + seed, side, 73) < 0.18) continue;
      for (let t = 0; t < yards.length; t++) {
        const [model, which] = yards[(at + t) % yards.length];
        const room = roomOf(model, which);
        const { b } = room;
        // Against its side wall, under the eaves, a little forward or back.
        const c = Math.cos(d.rot);
        const k0 = Math.sin(d.rot);
        let done = false;
        const u = side < 0 ? d.side[0] - b[3] - 0.15 : d.side[1] - b[1] + 0.15;
        for (const w of [0.6, -0.8, 1.8]) {
          const x = d.home.x + u * c + w * k0;
          const z = d.home.z - u * k0 + w * c;
          const rot = d.rot + (side * Math.PI) / 2;
          if (!free(over(room, x, z, rot, 1, 0.05), -0.2, d.mark)) continue;
          put(model, which, x, z, rot, 1, 0.15, d.mark);
          done = true;
          break;
        }
        if (done) break;
      }
    }
  });
  return plan;
}

const plans = new Map();
/** One settlement's plan, worked out the first time it is asked for. */
export function townPlan(id) {
  if (!plans.has(id)) plans.set(id, lay(GID_SETTLEMENTS.find((s) => s.id === id)));
  return plans.get(id);
}

/** The settlement whose level ground, or the ease round it, (X, Z) lies on (continent cells): { town, d } or null. */
export function townAt(X, Z, more = PAD_EDGE) {
  for (const town of GID_SETTLEMENTS) {
    const d = Math.hypot(X - town.u * T, Z - town.v * T);
    if (d < town.r + more) return { town, d };
  }
  return null;
}

/** How far a cell is from a settlement's paving (negative on it); 99 off its plan. */
export function paveAt(plan, X, Z) {
  const i = Math.floor(X) - plan.ox;
  const j = Math.floor(Z) - plan.oz;
  return i < 0 || j < 0 || i >= plan.n || j >= plan.n ? 99 : plan.pave[j * plan.n + i];
}

/** Is a cell built on, or within a cell of something that is? */
export function builtAt(plan, X, Z) {
  const i = Math.floor(X) - plan.ox;
  const j = Math.floor(Z) - plan.oz;
  return i >= 0 && j >= 0 && i < plan.n && j < plan.n && plan.built[j * plan.n + i] > 0;
}

/** The circles and straight boxes that stop a hunter at a piece: { c: [[x, z, r]], b: [[x, z, hw, hd]] }, from the middle. */
export function wallsOf(piece) {
  const { f } = roomOf(piece.m, piece.v);
  const { x, z, rot, s } = piece;
  const out = { c: [], b: [] };
  if (!f) return out;
  if (typeof f === 'number') {
    out.c.push([x, z, f * s]);
    return out;
  }
  const c = Math.cos(rot);
  const k = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * k, z - lx * k + lz * c];
  if (Array.isArray(f[0])) {
    for (const [lx, lz, r] of f) out.c.push([...at(lx * s, lz * s), r * s]);
    return out;
  }
  const [x0, z0, x1, z1] = f.map((v) => v * s);
  const [mx, mz] = at((x0 + x1) / 2, (z0 + z1) / 2);
  const hw = (x1 - x0) / 2;
  const hd = (z1 - z0) / 2;
  const q = Math.round(rot / (Math.PI / 2));
  if (Math.abs(rot - q * (Math.PI / 2)) < 0.03) {
    out.b.push(q % 2 ? [mx, mz, hd, hw] : [mx, mz, hw, hd]);
    return out;
  }
  // Turned to the street: a box cannot be turned, so its walls are a row of rounds, with one or two to fill it.
  const r = Math.min(1.2, hw, hd);
  const nx = Math.max(1, Math.ceil((hw - r) / r));
  const nz = Math.max(1, Math.ceil((hd - r) / r));
  const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    if (i > 0 && i < nx && j > 0 && j < nz) continue;
    out.c.push([...at(mid[0] + (hw - r) * ((2 * i) / nx - 1), mid[1] + (hd - r) * ((2 * j) / nz - 1)), r]);
  }
  const inner = Math.min(hw, hd) - r;
  if (inner > r) out.c.push([mx, mz, inner]);
  return out;
}
