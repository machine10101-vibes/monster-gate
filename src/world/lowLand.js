import * as THREE from 'three';
import { reachOf } from './denCraft.js';
import { easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { vnoise } from '../data/denPlans.js';

/**
 * The land under Noreldin's two smaller instances (src/data/lowDens.js) as one eased skin of ground and walls: what the
 * Rimewake (rimeLand.js) and the Dry Cistern (cisternLand.js) share. Each gives its beds and its two shaders.
 *
 * What their shaders are given, beside easedLand.js's own: in `uLay` how far the nearest wall is (r, times `FAR` metres), how
 * well trodden the ground is (g) and how high the floor lies there (b, 0 to 1 over `RISE` from `FLOOR`); in `uLit` the lamps;
 * and on a wall `side.y`, 1 but by the way in and round the water, and `side.z`, how many metres along its hall it is.
 */

const LAY = 4;
const LIT = 2;
/** The farthest the first sheet tells of a wall, in metres. */
export const FAR = 2.5;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
export const f1 = (v) => v.toFixed(1);

/** The measures of a den `V` as its shaders use them. */
export function measures(V) {
  const FLOOR = Math.min(...V.rooms.map((r) => r.h));
  const RISE = Math.max(...V.rooms.map((r) => r.h)) - FLOOR;
  const { uvOf } = gridSheets(V.w, V.d);
  const room = (id) => V.rooms.find((q) => q.id === id);
  return {
    FLOOR,
    RISE,
    /** Reads the sheets on the ground: `lay`, `lamp`, `edge`. */
    GROUND_IN: `vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; float edge = lay.x * ${f1(FAR)}; float low = 1.0 - step(0.5, top);`,
    /** And on a wall: `lay`, `lamp`, `foot` (metres over the floor before it), `u` (along it). */
    WALL_IN: `vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; float foot = w.y - ${f1(FLOOR)} - lay.z * ${f1(RISE)}; float u = side.z;`,
    /** Metres from the middle of a room. */
    from: (id) => `length(p - vec2(${f1(room(id).x)}, ${f1(room(id).z)}))`,
    /** The middle of a room. */
    mid: (id) => `vec2(${f1(room(id).x)}, ${f1(room(id).z)})`,
  };
}

/** What a wall at (x, z) runs along, a round hall, a square one or a way: gives the metres along it of any point near there. */
function wallLine(V, lines, x, z) {
  let best = 1e9;
  let along = null;
  for (const r of V.rooms) {
    const [hw, hd] = r.box || [r.r, r.r];
    const [dx, dz] = [Math.abs(x - r.x) - hw, Math.abs(z - r.z) - hd];
    const off = r.square || r.box ? Math.abs(Math.max(dx, dz)) : Math.abs(Math.hypot(x - r.x, z - r.z) - r.r);
    if (off >= best) continue;
    best = off;
    if (r.square || r.box) {
      const across = dz > dx;
      along = (px, pz) => (across ? px - r.x : pz - r.z);
      continue;
    }
    const mid = Math.atan2(z - r.z, x - r.x);
    along = (px, pz) => {
      const a = Math.atan2(pz - r.z, px - r.x) - mid;
      return (mid + Math.atan2(Math.sin(a), Math.cos(a))) * r.r;
    };
  }
  for (const { A, B, hw, L, dx, dz } of lines) {
    const s = (x - A.x) * dx + (z - A.z) * dz;
    if (s < A.r - 1 || s > L - B.r + 1) continue;
    const off = Math.abs(Math.abs((z - A.z) * dx - (x - A.x) * dz) - hw);
    if (off < best) {
      best = off;
      along = (px, pz) => (px - A.x) * dx + (pz - A.z) * dz;
    }
  }
  return along;
}

/** Tells every wall how far along its hall it is. */
function measure(V, lines, cliff) {
  const { ox: OX, oz: OZ } = V;
  for (const o of cliff) {
    let along = null;
    let bare = 0;
    let last = Infinity;
    for (let i = 0; i < o.pos.length / 3; i += 2) {
      const [x, y, z] = [o.pos[i * 3] - OX, o.pos[i * 3 + 1], o.pos[i * 3 + 2] - OZ];
      const [x1, z1] = [o.pos[i * 3 + 3] - OX, o.pos[i * 3 + 5] - OZ];
      if (y < last - 0.01) {
        along = wallLine(V, lines, (x + x1) / 2, (z + z1) / 2);
        bare = z > V.rooms[0].z || z < V.rooms.at(-1).z ? 0 : 1;
      }
      last = y;
      for (const [j, a, b] of [[i, x, z], [i + 1, x1, z1]]) {
        o.side[j * 3 + 1] = bare;
        o.side[j * 3 + 2] = along(a, b);
      }
    }
  }
}

/** The heights as they are drawn: behind the first of it the rock climbs in broad shelves with nothing on them a single stride across, and none higher than the camera is told. */
function shelves(V, H, near, reach, { wet, block }) {
  const { w: W, d: D } = V;
  const L = H.slice();
  const nine = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (reach[i] < 2 || wet[i] || block?.[i]) continue;
    nine.length = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) nine.push(H[i + j * W + k] - near[i + j * W + k]);
    nine.sort((a, b) => a - b);
    L[i] = near[i] + 2.6 + 2.5 * Math.max(0, Math.floor((Math.min(nine[4], H[i] - near[i]) - 2.6) / 2.5 + 0.01));
  }
  return L;
}

/** Runs the flat ground of a part together along its rows: a run of cells where nothing bends is one square. */
function runTogether(o) {
  const at = (k, v) => o.pos.slice((k * 4 + v) * 3, (k * 4 + v) * 3 + 3);
  const flat = (k) => {
    const [a, b, c, d] = [0, 1, 2, 3].map((v) => at(k, v));
    return o.kind[k * 4] === 1 && a[0] === b[0] && c[0] === d[0] && a[2] === d[2] && b[2] === c[2] && a[1] === b[1] && b[1] === c[1] && c[1] === d[1] ? [a[0], d[0], a[1], a[2]] : null;
  };
  const idx = [];
  for (let k = 0; k < o.pos.length / 12; k++) {
    let last = k;
    for (let end = flat(k); end; ) {
      const next = (last + 1) * 12 < o.pos.length ? flat(last + 1) : null;
      if (!next || next[0] !== end[1] || next[2] !== end[2] || next[3] !== end[3]) break;
      last += 1;
      end = next;
    }
    if (last > k) idx.push(k * 4, k * 4 + 1, last * 4 + 2, k * 4, last * 4 + 2, last * 4 + 3);
    else idx.push(...o.idx.slice(k * 6, k * 6 + 6));
    k = last;
  }
  o.idx = idx;
}

/**
 * The land of the den `V` (see `land` in wardedDen.js): `rock` its beds (easedLand.js's `bedPile`), `dip(x, z)` how they lie, `brow`
 * and `swell` the shape of its walls, `head`, `ground` and `walls` its shaders. Returns its meshes.
 */
export function buildLowLand(V, { rock, dip = () => 0, brow, lip = 0.34, swell = 0.4, head, ground, walls }, { H, P, near, time, lampAt }) {
  const { w: W, d: D, ox, oz, kind: key } = V;
  const { FLOOR, RISE } = measures(V);
  const { nearest, sheetOf } = gridSheets(W, D);
  const { open, wet, block } = P;
  const lines = V.tunnels.map(([a, b, hw]) => {
    const [A, B] = [a, b].map((id) => V.rooms.find((r) => r.id === id));
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    return { A, B, hw, L, dx: (B.x - A.x) / L, dz: (B.z - A.z) / L };
  });
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const reach = reachOf(open, W, D);
  // What is built on the floor (`def.blocks`) stands on floor like the rest.
  const seen = Uint8Array.from(reach, (r, i) => (open[i] || block?.[i] ? 2 : r < 6 || wet[i] ? 1 : 0));
  const L = shelves(V, H, near, reach, P);
  const skin = easedLand({ H: L, W, D, ox, oz, floor: FLOOR, seen, bedAt: rock.bedAt, inTurn: rock.inTurn, dip, parts: 6, lip, brow, swell });
  measure(V, lines, skin.cliff);
  skin.ground.forEach(runTogether);
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : L[cell(x, z)] > own + 1.001));
  const wayOff = (x, z) => lines.reduce((d, { A, L: len, dx, dz }) => {
    const s = Math.max(0, Math.min(len, (x - A.x) * dx + (z - A.z) * dz));
    return Math.min(d, Math.hypot(x - A.x - dx * s, z - A.z - dz * s));
  }, 9);
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    const base = (Math.max(near[i], FLOOR) - FLOOR) / RISE;
    if (!seen[i]) return [1, 0, base, 1];
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, ramp(3.6, 0.6, wayOff(x, z) + (vnoise(x * 0.36, z * 0.36, 645) - 0.5) * 3), base, 1];
    own = L[i];
    return [higher(cx, cz, x, z) / FAR, 0, base, 1];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, z).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uTime: time };
  const groundMat = landMaterial({ key, ox, oz, uniforms, head, body: ground });
  const wallMat = landMaterial({ key, walls: true, ox, oz, uniforms: { ...uniforms, uBeds: { value: rock.sheet() } }, head: `${rock.glsl}${head}`, body: walls, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, `${key}-skin`, groundMat), ...landMeshes(skin.cliff, `${key}-walls`, wallMat, { walls: true })];
}
