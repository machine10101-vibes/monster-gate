import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { NOISE_GLSL } from './denCraft.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from './volcanoDen.js';
import { SKYREND_DEN as V } from '../data/skyrendDen.js';

/**
 * The chalk of the Thunderhold Aerie: the floor a hunter walks on, the cliffs and their turfed tops, all one skin over the
 * den's grid of heights. The cliffs' line is eased from cell to cell and they are cut into relief by their own beds; two
 * sheets say where turf, puddles, soot, droppings and litter lie; and the shader draws the stone itself.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR, wall: WALL } = V;

/** The beds of the chalk come round again every so many metres of height. */
const TURN = 32;
/**
 * The beds, bottom to top over that turn: soft beds a stride or so thick in three tones, and between them thin hard bands
 * that the weather has left standing proud as ledges. The faces are cut and the stone is toned from this one list.
 */
const BEDS = (() => {
  const beds = [];
  let y = 0;
  for (let k = 0; y < TURN - 0.01; k++) {
    const hard = k % 5 === 2;
    let t = hard ? 0.3125 + Math.floor(seedHash(0xc11f, k, 1) * 3) * 0.0625 : 0.5 + Math.floor(seedHash(0xc11f, k, 1) * 14) * 0.0625;
    if (y + t > TURN - 0.4) t = TURN - y;
    const r = seedHash(0xc11f, k, 3);
    beds.push({ y0: y, y1: y + t, hard, tone: seedHash(0xc11f, k, 2), proud: hard ? 0.26 + r * 0.16 : r > 0.9 ? 0.16 : 0.05 + r * 0.05, flint: !hard && k % 5 === 1 });
    y += t;
  }
  return beds;
})();
const PER = 16;
const BED_AT = (() => {
  const a = new Uint8Array(TURN * PER);
  BEDS.forEach((b, k) => {
    for (let i = Math.round(b.y0 * PER); i < Math.round(b.y1 * PER); i++) a[i] = k;
  });
  return a;
})();
const round = (y) => ((y % TURN) + TURN) % TURN;
/** The bed at height y of the pile (`y` less the dip there), and how far up in its turn that is. */
export const bedAt = (y) => BEDS[BED_AT[Math.floor(round(y) * PER) % BED_AT.length]];
export const inTurn = round;
/** How far the beds have dipped at (x, z): gently across the den, so courses run on from face to face. */
export const cliffDip = (x, z) => vnoise(x * 0.07, z * 0.07, 301) * 2.4 + x * 0.02;

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ramp = (a, b, v) => sat((v - a) / (b - a));

/**
 * Where the ground really stands at the corner (vx, vz) of the cell (cx, cz): cells that differ by no more than a stride run
 * into one another there, halfway between them, or down to the floor a hunter walks on.
 */
function weldY(H, seen, cx, cz, vx, vz) {
  const own = H[cz * W + cx];
  const cells = [];
  for (const [ax, az] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) if (ax >= 0 && az >= 0 && ax < W && az < D) cells.push([H[az * W + ax], seen[az * W + ax] === 2]);
  cells.sort((a, b) => a[0] - b[0]);
  let run = [];
  for (const c of cells) {
    if (run.length && c[0] - run[run.length - 1][0] > 1.001) {
      if (run.some((r) => r[0] === own)) break;
      run = [];
    }
    run.push(c);
  }
  const floor = run.find((r) => r[1]);
  return floor ? floor[0] : run.reduce((t, r) => t + r[0], 0) / run.length;
}

/* ------------------------------------------------ the shape ------------------------------------------------ */

/**
 * The skin itself: { floor, cliffs }, each a list of meshes, one for every third of the den. `seen` marks what stands
 * within sight of open ground; `perches` maps a face to the ledge a fledgling roosts on (see the den).
 */
export function buildAerieSkin(H, seen, perches, floorMat, cliffMat) {
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const hAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? null : H[z * W + x]);
  const VW = W + 1;
  /** A step in the ground too high to run down: a cliff's face stands there. */
  const step = (a, b) => a != null && b != null && Math.abs(a - b) > 1.001;

  // Every corner of the grid that a cliff passes: where it is eased to, which way the rock faces there.
  const corners = new Map();
  const corner = (vx, vz) => {
    const key = vz * VW + vx;
    let c = corners.get(key);
    if (c) return c;
    // The four borders that meet here, each between two cells, and the way the lower of them lies.
    const nw = hAt(vx - 1, vz - 1);
    const ne = hAt(vx, vz - 1);
    const sw = hAt(vx - 1, vz);
    const se = hAt(vx, vz);
    const arms = [];
    if (step(nw, ne)) arms.push([0, -1, nw > ne ? 1 : -1, 0]);
    if (step(sw, se)) arms.push([0, 1, sw > se ? 1 : -1, 0]);
    if (step(nw, sw)) arms.push([-1, 0, 0, nw > sw ? 1 : -1]);
    if (step(ne, se)) arms.push([1, 0, 0, ne > se ? 1 : -1]);
    c = { x: vx, z: vz, jx: 0, jz: 0, m: 0 };
    if (arms.length) {
      let [ax, az, nx, nz] = [0, 0, 0, 0];
      for (const a of arms) {
        ax += a[0];
        az += a[1];
        nx += a[2];
        nz += a[3];
      }
      const l = Math.hypot(nx, nz);
      if (l > 0.1) {
        c.jx = nx / l;
        c.jz = nz / l;
      }
      if (arms.length > 1) {
        // Pulled toward the middle of its arms, less where that would take ground from a hunter.
        const out = ax * c.jx + az * c.jz;
        const k = (out > 0 ? 0.13 : 0.27) * (arms.length === 2 ? 1 : 0.6);
        c.x += ax * k + (vnoise(vx * 0.7, vz * 0.7, 934) - 0.5) * 0.2;
        c.z += az * k + (vnoise(vx * 0.7, vz * 0.7, 935) - 0.5) * 0.2;
        const deep = vnoise(vx * 0.43 + 9, vz * 0.43, 936) * 0.12;
        c.x -= c.jx * deep;
        c.z -= c.jz * deep;
      }
      let s = 0;
      for (const a of arms) s += a[2] * c.jx + a[3] * c.jz;
      c.m = l > 0.1 ? Math.min(1.35, arms.length / Math.max(0.7, s)) : 0;
      c.dip = cliffDip(vx, vz);
      c.swell = ramp(0.62, 0.8, vnoise(vx * 0.31, vz * 0.31, 931)) * 0.34;
      c.soft = 0.75 + vnoise(vx * 0.6, vz * 0.6, 937) * 0.5;
      const white = perches.get(key);
      c.white = white ? white.guano : 0;
      c.whiteY = white ? white.y : 0;
    }
    corners.set(key, c);
    return c;
  };
  const LIP = 0.3;
  /** How far the rock stands out at a corner in one bed, `y` up a face that runs from `lo` to `hi`. */
  const proud = (c, bed, y, lo, hi) => {
    let p = bed.proud * c.soft + c.swell * (hi - lo > 4 ? ramp(0.75, 0.35, (y - lo) / (hi - lo)) : 0);
    if (lo > FLOOR - 1) {
      p += 0.24 * ramp(1, 0, (y - lo) / 0.8);
      // Within a hunter's height nothing stands out further than a hunter's own half width.
      if (y < lo + 2.3) p = Math.min(p, 0.3);
    }
    return p;
  };

  const THIRDS = 3;
  const heap = (attrs) => Array.from({ length: THIRDS }, () => ({ pos: [], nor: [], idx: [], ...Object.fromEntries(attrs.map((a) => [a, []])) }));
  const third = (z) => Math.min(THIRDS - 1, Math.floor((z * THIRDS) / D));

  /* The ground: one quad to a cell, its corners eased with the cliffs, a top's running out over the brow. */
  const ground = heap(['kind']);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const h = H[z * W + x];
    if (h < FLOOR - 6) continue;
    const o = ground[third(z)];
    const base = o.pos.length / 3;
    const P = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([vx, vz]) => {
      const c = corner(vx, vz);
      let low = h;
      for (const [ax, az] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]]) low = Math.min(low, hAt(ax, az) ?? h);
      const out = h - low > 1.001 ? c.m * 0.17 : 0;
      return [c.x + c.jx * out, weldY(H, seen, x, z, vx, vz), c.z + c.jz * out];
    });
    for (const p of P) {
      o.pos.push(p[0] + OX, p[1] + 0.02, p[2] + OZ);
      o.nor.push(0, 1, 0);
      o.kind.push(seen[z * W + x] === 2 ? 0 : 1);
    }
    if (Math.abs(P[0][1] - P[2][1]) <= Math.abs(P[1][1] - P[3][1])) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else o.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
  for (const o of ground) {
    // (A top slopes where it is run down to its neighbour.)
    for (let k = 0; k < o.pos.length; k += 12) {
      const e = [0, 1, 2].map((q) => o.pos[k + 6 + q] - o.pos[k + q]);
      const f = [0, 1, 2].map((q) => o.pos[k + 9 + q] - o.pos[k + 3 + q]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
      for (let q = 0; q < 12; q++) o.nor[k + q] = n[q % 3] / l;
    }
  }

  /* The cliffs: from corner to corner, up from bed to bed. */
  const cliff = heap(['bed', 'side']);
  const put = (o, x, y, z, n, bed, below, white) => {
    o.pos.push(x + OX, y, z + OZ);
    o.nor.push(...n);
    o.bed.push(bed);
    o.side.push(below, white, 0);
    return o.pos.length / 3 - 1;
  };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let d = 0; d < 4; d++) {
    const lo = hAt(x, z);
    const [dx, dz] = DIRS[d];
    const hi = hAt(x + dx, z + dz);
    if (hi == null || hi - lo <= 1.001 || hi < FLOOR - 5) continue;
    const near = seen[z * W + x] > 0;
    const o = cliff[third(z)];
    // Its two ends, left and right as one faces it from the low side.
    const ex = -dz;
    const ez = dx;
    const mx = x + 0.5 + dx * 0.5;
    const mz = z + 0.5 + dz * 0.5;
    const ends = [-1, 1].map((s) => {
      const vx = Math.round(mx + (ex * s) / 2);
      const vz = Math.round(mz + (ez * s) / 2);
      const c = corner(vx, vz);
      const foot = Math.max(weldY(H, seen, x, z, vx, vz), FLOOR - 13) - 0.14;
      const top = weldY(H, seen, x + dx, z + dz, vx, vz) + 0.02;
      return { c, foot, top };
    });
    const [A, B] = ends;
    let fx = -(B.c.z - A.c.z);
    let fz = B.c.x - A.c.x;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    if (fx * dx + fz * dz > 0) {
      fx = -fx;
      fz = -fz;
    }
    for (const e of ends) {
      // Light turns round a corner that is not too sharp.
      const t = ramp(0.55, 0.85, e.c.jx * fx + e.c.jz * fz);
      const nx = fx + (e.c.jx - fx) * t;
      const nz = fz + (e.c.jz - fz) * t;
      const l = Math.hypot(nx, nz) || 1;
      e.nx = nx / l;
      e.nz = nz / l;
    }
    // Heights up the face: [y, how far out, which way the light tips] at each end.
    const rows = [];
    const row = (u, bed, lift, tip) => rows.push(ends.map((e) => {
      const y = Math.max(e.foot, Math.min(e.top - LIP, u + e.c.dip));
      return [y, Math.max(0.02, proud(e.c, bed, y, e.foot, e.top) + lift), tip];
    }));
    if (near) {
      let u = Math.min(A.foot - A.c.dip, B.foot - B.c.dip);
      const end = Math.max(A.top - LIP - A.c.dip, B.top - LIP - B.c.dip);
      while (u < end - 0.001) {
        const bed = bedAt(u + 0.001);
        const u1 = Math.max(u + 0.03, u + bed.y1 - round(u + 0.001));
        row(u, bed, -0.05, -0.4);
        row(u1, bed, 0, 0.3);
        u = u1 + 0.0005;
      }
    } else {
      row(-99, BEDS[0], 0, 0);
      row(999, BEDS[0], 0, 0);
    }
    // The sod that hangs over the brow.
    for (const [down, out, tip] of [[LIP - 0.05, 0.12, -0.3], [0.17, 0.25, 0.1], [0.05, 0.26, 0.7], [0, 0.17, 2]]) rows.push(ends.map((e) => [e.top - down, out, tip]));
    let last = null;
    for (const r of rows) {
      const at = ends.map((e, k) => {
        const [y, p, tip] = r[k];
        const s = e.c.m * p;
        const l = Math.hypot(1, tip);
        const w = e.c.white * (y < e.c.whiteY + 0.1 ? sat(1 - (e.c.whiteY - y) / 3.6) : 0);
        return put(o, e.c.x + e.c.jx * s, y, e.c.z + e.c.jz * s, [e.nx / l, tip / l, e.nz / l], y - e.c.dip, e.top - y, w);
      });
      if (last && (r[0][0] - last.r[0][0] > 1e-4 || r[1][0] - last.r[1][0] > 1e-4 || Math.abs(r[0][1] - last.r[0][1]) + Math.abs(r[1][1] - last.r[1][1]) > 0.01)) o.idx.push(last.at[0], at[1], at[0], last.at[0], last.at[1], at[1]);
      last = { at, r };
    }
  }
  // The ledges where fledglings roost: a lip of the hard bed, rounded, dying back into the wall below.
  for (const p of perches.values()) {
    if (!p.ledge) continue;
    const [x, z, dx, dz] = p.ledge;
    const o = cliff[third(Math.floor(z))];
    const dip = cliffDip(x, z);
    const N = 7;
    const rings = [[0, 0.02, 2], [0, 1, 1.2], [-0.1, 1.05, 0.1], [-0.3, 0.98, -0.3], [-0.42, 0.62, -0.8], [-0.95, 0.2, -0.5]];
    const at = rings.map(([y, r, tip]) => Array.from({ length: N + 1 }, (_, k) => {
      const a = (k / N) * Math.PI;
      const j = 1 + (seedHash(0x1ed6, k, Math.round(x * 7 + z)) - 0.5) * 0.24;
      const [s, t] = [Math.cos(a) * 0.8 * r * j, Math.sin(a) * 0.72 * r * j - 0.08];
      const l = Math.hypot(1, tip);
      return put(o, x - dx * t + dz * s, p.y + y, z - dz * t - dx * s, [(-dx * Math.sin(a) + dz * Math.cos(a)) / l, tip / l, (-dz * Math.sin(a) - dx * Math.cos(a)) / l], p.y + y - dip, 9, 1);
    }));
    for (let r = 1; r < rings.length; r++) for (let k = 0; k < N; k++) o.idx.push(at[r - 1][k], at[r][k], at[r][k + 1], at[r - 1][k], at[r][k + 1], at[r - 1][k + 1]);
  }

  const mesh = (o, name, material, attrs) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    for (const [key, attr, n] of attrs) geo.setAttribute(attr, new THREE.Float32BufferAttribute(o[key], n));
    geo.setIndex(o.idx);
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    m.castShadow = name === 'skyrend-chalk-strata';
    return m;
  };
  return {
    floor: ground.filter((o) => o.idx.length).map((o) => mesh(o, 'skyrend-painted-ground', floorMat, [['kind', 'aTop', 1]])),
    cliffs: cliff.filter((o) => o.idx.length).map((o) => mesh(o, 'skyrend-chalk-strata', cliffMat, [['bed', 'aBed', 1], ['side', 'aSide', 3]])),
  };
}

/* ------------------------------------------------ what lies where ------------------------------------------------ */

/** Texels to the metre of the two sheets. */
const LAY = 4;
const MARK = 8;
/** The farthest the first sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;

function dataSheet(data, w, h) {
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * How the ground lies: [how far from a wall, or from the edge of a top; turf; how scoured by feet and talons, or how far
 * from a step up on a top; how deep the rain stands].
 */
export function layOf(open, hall, H, puddles) {
  const w = W * LAY + 1;
  const h = D * LAY + 1;
  const data = new Uint8Array(w * h * 4);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const rx = V.ring.x - OX;
  const rz = V.ring.z - OZ;
  const ex = V.eyrie.x - OX;
  const ez = V.eyrie.z - OZ;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const near = [];
  const lines = V.path.slice(1).map(([bx, bz], k) => [...V.path[k], bx, bz]);
  const segDist = (x, z, [ax, az, bx, bz]) => {
    const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    const t = sat(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l);
    return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
  };
  for (let cz = 0; cz < D; cz++) for (let cx = 0; cx < W; cx++) {
    const ci = cz * W + cx;
    const top = H[ci];
    if (top < FLOOR - 6) continue;
    const floor = open[ci] === 1;
    near.length = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const ni = cell(cx + i, cz + j);
      const nh = ni < 0 ? WALL : H[ni];
      const kind = floor ? (ni < 0 || !open[ni] ? 1 : 0) : nh < top - 1.001 ? 1 : nh > top + 1.001 ? 2 : 0;
      if (kind) near.push(cx + i, cz + j, kind);
    }
    const inArena = Math.hypot(cx + 0.5 - hx, cz + 0.5 - hz) < V.hall.r - 3;
    for (let tz = 0; tz <= LAY; tz++) for (let tx = 0; tx <= LAY; tx++) {
      // (A seam between a floor and a top is told for the floor.)
      const o = ((cz * LAY + tz) * w + cx * LAY + tx) * 4;
      if ((tx % LAY === 0 || tz % LAY === 0) && !floor && data[o + 3] === 1) continue;
      const x = cx + tx / LAY;
      const z = cz + tz / LAY;
      let dA = FAR;
      let dB = FAR;
      for (let n = 0; n < near.length; n += 3) {
        const d = Math.hypot(Math.max(near[n] - x, 0, x - near[n] - 1), Math.max(near[n + 1] - z, 0, z - near[n + 1] - 1));
        if (near[n + 2] === 1) dA = Math.min(dA, d);
        else dB = Math.min(dB, d);
      }
      const mid = vnoise(x * 0.45, z * 0.45, 32);
      let turf;
      let third;
      let wet = 0;
      if (floor) {
        let worn = 0;
        for (const l of lines) worn = Math.max(worn, 1 - segDist(x, z, l) / 3.4);
        const rr = Math.hypot(x - rx, z - rz) + (vnoise(Math.atan2(z - rz, x - rx) * 5 + 20, 3, 33) - 0.5) * 1.3;
        third = Math.max(worn * 0.8, hall[ci] ? ramp(23.2, 21.6, rr) : 0);
        // Thin wet turf out to the cliffs, none round the nest or on the way in; in the galleries only in corners.
        turf = hall[ci]
          ? ramp(25.6, 27.6, rr + (mid - 0.5) * 2.6) * ramp(8.5, 11, Math.hypot(x - ex, z - ez)) * (1 - ramp(0.25, 0.6, worn)) * ramp(0.2, 0.75, dA + mid * 0.4)
          : ramp(0.55, 0.78, vnoise(x * 0.27, z * 0.27, 38)) * ramp(1.7, 0.5, dA) * (1 - ramp(0.1, 0.4, worn));
        for (const [qx, qz, qr, qs] of puddles) {
          if (Math.abs(x - qx) > qr * 1.6 + 1 || Math.abs(z - qz) > qr * 1.6 + 1) continue;
          const d = Math.hypot(x - qx, z - qz) + (vnoise(x * 1.1 + qs, z * 1.1, 60) - 0.5) * qr * 0.9;
          wet = Math.max(wet, ramp(qr + 0.3, qr * 0.35, d));
        }
      } else {
        // Bare along every edge where the turf has slumped away, on outcrops, and on low broken ground.
        let bare = Math.max(ramp(0.5 + mid * 0.55, 0.12 + mid * 0.3, dA), ramp(0.69, 0.76, vnoise(x * 0.21 + 7, z * 0.21, 76)) * 0.95);
        if (top < FLOOR + 1.2 || inArena) bare = Math.max(bare, 0.75 + mid * 0.5);
        turf = 1 - sat(bare);
        third = dB / FAR;
      }
      data[o] = (dA / FAR) * 255;
      data[o + 1] = sat(turf) * 255;
      data[o + 2] = sat(third) * 255;
      data[o + 3] = Math.max(wet * 255, floor ? 1 : 0);
    }
  }
  return dataSheet(data, w, h);
}

/**
 * The marks on it, by `sites` ({ kind, x, z, seed, … }, see the den): [soot; droppings; gouges; litter]. `on` 1 keeps a mark
 * to the floor, 0 to the tops.
 */
export function marksOf(open, H, sites) {
  const w = W * MARK;
  const h = D * MARK;
  const data = new Uint8Array(w * h * 4);
  const rx = V.ring.x - OX;
  const rz = V.ring.z - OZ;
  const add = (fx, fz, ch, v, on) => {
    const px = Math.floor(fx * MARK);
    const pz = Math.floor(fz * MARK);
    if (px < 0 || pz < 0 || px >= w || pz >= h || v <= 0) return;
    const ci = Math.floor(pz / MARK) * W + Math.floor(px / MARK);
    if (H[ci] < FLOOR - 6 || open[ci] !== on) return;
    const o = (pz * w + px) * 4 + ch;
    data[o] = Math.max(data[o], sat(v) * 255);
  };
  // What is swept to the edge of the ring where Skyrend fights.
  for (let pz = Math.floor((rz - 28) * MARK); pz < (rz + 28) * MARK; pz++) for (let px = Math.floor((rx - 28) * MARK); px < (rx + 28) * MARK; px++) {
    const [x, z] = [(px + 0.5) / MARK, (pz + 0.5) / MARK];
    const rr = Math.hypot(x - rx, z - rz) + (vnoise(Math.atan2(z - rz, x - rx) * 5 + 20, 3, 33) - 0.5) * 1.3;
    if (rr > 23.4 && rr < 27.6) add(x, z, 3, ramp(23.4, 24.6, rr) * ramp(27.6, 25.6, rr) * 0.8, 1);
  }
  const round_ = (s, r, ch, f) => {
    const n = Math.ceil(r * MARK);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) add(s.x + i / MARK, s.z + j / MARK, ch, f(Math.hypot(i, j) / n, Math.atan2(j, i)), s.on ?? 1);
  };
  for (const s of sites) {
    if (s.kind === 'scorch') round_(s, s.r, 0, (d, a) => {
      // A star of soot the rain has half washed out.
      const ray = 1 - Math.abs(Math.sin(a * 3.5 + s.seed + Math.sin(d * 7 + s.seed) * 0.5));
      return ramp(1, 0.25, d / (0.3 + ray ** 3 * 0.7)) * s.strength * 1.7;
    });
    else if (s.kind === 'burn') round_(s, s.r, 0, (d) => ramp(1.05, 0.3, d));
    else if (s.kind === 'guano') round_(s, s.r, 1, (d, a) => ramp(1.05, 0.35, d / (0.4 + Math.abs(Math.sin(a * 2.5 + s.seed)) * 0.6)));
    else if (s.kind === 'rake') {
      // Three talon gouges, side by side.
      const [ca, sa] = [Math.cos(s.a), Math.sin(s.a)];
      for (let q = -1; q <= 1; q++) {
        const n = (s.len - Math.abs(q) * 2) * 2;
        for (let k = 0; k <= n; k++) {
          const along = (k / 2 + Math.abs(q)) / 8;
          const across = q * 0.4 + Math.sin(k * 0.12) * 0.07;
          add(s.x + ca * along - sa * across, s.z + sa * along + ca * across, 2, Math.sin(((k + 0.5) / (n + 1)) * Math.PI) ** 0.5, 1);
        }
      }
    }
  }
  return dataSheet(data, w, h);
}

/* ------------------------------------------------ the stone ------------------------------------------------ */

const PALETTE = `
  #define rgb(r, g, b) (vec3(r, g, b) / 255.0)
  vec3 lin(vec3 c){ return pow(clamp(c, 0.0, 1.0), vec3(2.2)); }
  float aa;
  float within(float d){ return clamp(0.5 - d / aa, 0.0, 1.0); }`;

/** Wind-bent turf: tussocks, blades combed one way, thrift, campion and vetch in drifts. `p` in metres. */
const TURF = `
  vec3 turfOf(vec2 p, float mid){
    vec2 q = vec2(p.x * 0.85 + p.y * 0.52, p.y * 0.85 - p.x * 0.52);
    float lee = vn(q * vec2(0.9, 0.25) + 71.0);
    float fine = clamp(1.3 - aa * 22.0, 0.0, 1.0);
    float blade = vn(q * vec2(9.0, 34.0) + vn(p * 3.0) * 2.0);
    float tuss = vn(p * 2.3 + 5.0);
    float t = lee * 0.5 + mid * 0.3 + (tuss - 0.5) * 0.45 + (blade - 0.5) * 0.5 * fine;
    vec3 c = mix(rgb(76.0, 98.0, 58.0), rgb(98.0, 120.0, 70.0), smoothstep(0.2, 0.55, t));
    c = mix(c, rgb(134.0, 150.0, 88.0), smoothstep(0.5, 0.85, t));
    c *= 0.9 + 0.16 * smoothstep(0.3, 0.7, tuss);
    float drift = smoothstep(0.58, 0.7, vn(p * 0.3 + 4.0));
    vec2 g = p * 3.6; vec2 id = floor(g); float luck = h21(id + 74.0);
    float r = length(fract(g) - 0.3 - 0.4 * vec2(h21(id), h21(id + 9.0))) / 3.6;
    float on = step(0.62, luck) * drift * within(r - 0.05 * (0.6 + 0.5 * h21(id + 2.0)));
    vec3 bloom = luck > 0.74 ? mix(rgb(204.0, 112.0, 148.0), rgb(236.0, 170.0, 196.0), smoothstep(0.05, 0.0, r)) : luck > 0.67 ? rgb(238.0, 238.0, 226.0) : rgb(222.0, 196.0, 92.0);
    return mix(c, bloom, on); }`;

const FLOOR_GLSL = `
  /** Worn slabs: how far to the nearest joint (x), the slab's own number (y), and which way that joint lies (zw). */
  vec4 slabsOf(vec2 p, float G, float seed){
    vec2 i = floor(p / G); float a = 99.0; float b = 99.0; float id = 0.0; vec2 da = vec2(0.0); vec2 db = vec2(0.0);
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(float(x), float(z));
      vec2 d = p - (c + 0.18 + 0.64 * vec2(h21(c + seed), h21(c + seed + 7.0))) * G; vec2 e = abs(d);
      float l = max(e.x, e.y) * 0.55 + (e.x + e.y) * 0.32;
      if (l < a) { b = a; db = da; a = l; da = d; id = h21(c + seed + 13.0); } else if (l < b) { b = l; db = d; } }
    return vec4(b - a, id, normalize(da - db + 1e-4)); }
  /** Broken stones lying about: x how much of one is here, y its light, z its luck. \`many\` 0 to 1. */
  vec3 rubbleOf(vec2 p, float size, float many){
    vec2 g = p / size; vec2 i = floor(g); vec3 best = vec3(0.0, 0.0, 0.0);
    for (int z = 0; z <= 1; z++) for (int x = 0; x <= 1; x++) {
      vec2 c = floor(g - 0.5) + vec2(float(x), float(z)); float luck = h21(c + 51.0);
      if (luck > many) continue;
      vec2 d = g - c - 0.5 - 0.5 * (vec2(h21(c + 3.0), h21(c + 8.0)) - 0.5);
      float turn = h21(c + 5.0) * 6.28; d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d;
      float r = 0.2 + 0.24 * h21(c + 6.0);
      vec2 e = abs(d) * vec2(1.0, 1.35); float sd = (max(max(e.x, e.y), (e.x + e.y) * 0.72) - r) * size;
      float on = within(sd); float lit = 0.72 + 0.5 * smoothstep(-0.3, 0.3, dot(g - c - 0.5, vec2(-0.6, -0.8)));
      if (on > best.x) best = vec3(on, lit, h21(c + 12.0));
      else best.y = min(best.y == 0.0 ? 1.0 : best.y, 1.0); }
    return best; }
  vec3 floorOf(vec2 p, vec4 lay, vec4 mark, float top, out float wet, out float relief){
    float mid = vn(p * 0.45 + 32.0); float grit = vn(p * 13.0); float fine = vn(p * 41.0);
    float broad = vn(p * 0.11 + 31.0); float ragged = vn(p * 2.4 + 3.0) * 0.6 + vn(p * 7.3) * 0.4;
    wet = 0.0;
    float edge = lay.x * ${FAR.toFixed(1)};
    float scoured = top > 0.5 ? 0.0 : lay.z;
    // The slabs, their joints eaten wider here and there; one in three has shattered into smaller pieces.
    vec2 bent = p + (vec2(vn(p * 0.9), vn(p * 0.9 + 17.0)) - 0.5) * 0.7 + (vec2(vn(p * 4.0), vn(p * 4.0 + 9.0)) - 0.5) * 0.14;
    vec4 s = slabsOf(bent, top > 0.5 ? 1.5 : 2.3, 41.0);
    float hair = 9.0; if (s.y > 0.7) hair = slabsOf(bent * 1.1 + 5.0, 0.85, 57.0).x;
    float v = 0.83 + s.y * 0.17 + (broad - 0.5) * 0.14 + scoured * 0.1 + (grit - 0.5) * 0.08 + (fine - 0.5) * 0.07;
    vec3 c = mix(rgb(212.0, 200.0, 174.0), rgb(206.0, 202.0, 188.0), max(top, s.y * 0.6)) * v;
    float gap = 0.045 * (0.4 + 1.2 * ragged) * (1.0 - scoured * 0.55);
    c *= 1.0 + 0.1 * within(s.x - gap - 0.09) * (dot(s.zw, vec2(-0.6, -0.8)) > 0.0 ? 1.0 : -0.8);
    float joint = within(s.x - gap);
    c = mix(c, rgb(104.0, 97.0, 86.0) * (0.8 + 0.4 * grit), joint * 0.88);
    c *= 1.0 - 0.3 * within(hair - 0.02) * (1.0 - scoured * 0.5);
    relief = -joint * 0.03 + s.y * 0.01 + grit * 0.012 + ragged * 0.02;
    // Shells and flint chips bedded in the chalk.
    vec2 g = p * 1.9; vec2 id = floor(g); float luck = h21(id + 21.0);
    vec2 q = fract(g) - 0.3 - 0.4 * vec2(h21(id + 1.0), h21(id + 2.0)); float turn = luck * 90.0; q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q / 1.9;
    c = mix(c, rgb(86.0, 92.0, 106.0) * (0.8 + 0.5 * step(0.0, q.x)), step(0.86, luck) * within(max(abs(q.x) * 1.2, abs(q.y) * 2.0) + q.x * 0.3 - 0.045));
    // Damp in the lee, bluer; lichen creeping out from the foot of the walls.
    float damp = smoothstep(0.56, 0.74, vn(p * 0.2 + 9.0)) * (1.0 - scoured * 0.7) * (1.0 - top);
    c *= 1.0 - damp * vec3(0.2, 0.15, 0.08);
    float green = smoothstep(0.45, 0.8, vn(p * 0.33 + 36.0) + (grit - 0.5) * 0.3) * smoothstep(2.3, 0.5, edge) * (1.0 - scoured) * (1.0 - top);
    c = mix(c, mix(rgb(112.0, 132.0, 100.0), rgb(170.0, 162.0, 98.0), step(0.62, vn(p * 5.0))), green * 0.5 * smoothstep(0.3, 0.6, ragged));
    // Dust ground out by the fight, scuffed round with it, and the dirty band at the ring's edge.
    float rr = length(p - vec2(RING_X, RING_Z)) + (vn(vec2(atan(p.y - RING_Z, p.x - RING_X) * 5.0 + 20.0, 3.0)) - 0.5) * 1.3;
    if (top < 0.5 && rr < 27.0 && p.y < RING_Z + 29.0) {
      float scuff = sin(rr * 2.6 + vn(p * 0.3 + 37.0) * 5.0);
      c *= 1.0 - 0.07 * smoothstep(0.6, 1.0, scuff) * smoothstep(0.4, 0.6, vn(p * vec2(1.3, 1.3))) * step(rr, 22.0);
      c *= 1.0 - 0.3 * smoothstep(21.2, 22.4, rr) * smoothstep(25.6, 24.2, rr) * (0.7 + 0.5 * mid); }
    // Talon gouges: a dark cut, a pale lip of thrown chalk.
    float cut_ = smoothstep(0.42, 0.6, mark.z + (grit - 0.5) * 0.12);
    c = mix(c, rgb(240.0, 236.0, 224.0), smoothstep(0.1, 0.24, mark.z) * 0.5);
    c = mix(c, rgb(112.0, 106.0, 96.0), cut_ * 0.85); relief -= cut_ * 0.03;
    // Turf, its hem frayed, a rim of dark soil under it.
    float t = lay.y + (ragged - 0.5) * 0.5;
    vec3 grass = turfOf(p, mid);
    c = mix(c, rgb(112.0, 96.0, 70.0) * (0.8 + 0.4 * grit), smoothstep(0.3, 0.42, t));
    float sod = smoothstep(0.42, 0.42 + max(0.05, aa * 2.0), t);
    c = mix(c, grass * (0.7 + 0.3 * smoothstep(0.42, 0.62, t)), sod); relief += sod * (0.05 + 0.03 * vn(p * 9.0));
    // Soot: washed thin at its edge.
    float soot = mark.x * (0.75 + 0.6 * ragged);
    vec3 burnt = top > 0.5 ? mix(rgb(116.0, 104.0, 62.0), rgb(38.0, 36.0, 40.0), smoothstep(0.25, 0.8, soot)) : mix(c * 0.72, rgb(46.0, 44.0, 52.0), smoothstep(0.25, 0.9, soot));
    c = mix(c, burnt, smoothstep(0.08, 0.35, soot) * 0.92);
    // Scree at the foot of the walls and what is swept out of the ring: each stone with its shadow beside it.
    float many = max(mark.w, smoothstep(1.5, 0.15, edge) * (0.25 + mid * 0.6) * (1.0 - top) * 0.9) * (1.0 - sod * 0.7);
    if (many > 0.02) for (int k = 0; k < 2; k++) {
      float size = k == 0 ? 0.16 : 0.34; vec2 o = p + float(k) * 3.7;
      vec3 sh = rubbleOf(o - size * 0.16, size, many * (k == 0 ? 0.8 : 0.5));
      c *= 1.0 - 0.45 * sh.x;
      vec3 r = rubbleOf(o, size, many * (k == 0 ? 0.8 : 0.5));
      vec3 tone = r.z > 0.84 ? rgb(88.0, 94.0, 108.0) : r.z > 0.4 ? rgb(230.0, 226.0, 212.0) : rgb(192.0, 186.0, 168.0);
      c = mix(c, tone * r.y * (0.9 + 0.2 * grit), r.x); }
    // Droppings: a thick middle, thin runs.
    float white = smoothstep(0.35, 0.5, mark.y + (ragged - 0.5) * 0.5);
    c = mix(c, rgb(240.0, 240.0, 230.0) * (0.86 + 0.14 * grit), white * 0.92);
    // The shadow of the wall at its foot, or of the step up behind.
    float ao = top > 0.5 ? lay.z * ${FAR.toFixed(1)} : edge;
    c *= mix(vec3(0.6, 0.6, 0.62), vec3(1.0), smoothstep(0.0, 1.25, ao));
    // Rain puddles: a dark wet rim, then water that deepens toward the middle.
    float deep = top > 0.5 ? 0.0 : lay.w + (ragged - 0.5) * 0.16;
    c *= mix(vec3(1.0), vec3(0.74, 0.77, 0.82), smoothstep(0.08, 0.2, deep));
    wet = smoothstep(0.24, 0.3, deep);
    c = mix(c, mix(c * vec3(0.6, 0.68, 0.76), rgb(40.0, 54.0, 78.0), smoothstep(0.26, 0.8, deep)), wet);
    relief *= 1.0 - wet;
    return c; }`;

const CLIFF_GLSL = `
  uniform sampler2D uBeds;
  float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0);
    return mix(mix(mix(h31(i), h31(i + e.xyy), f.x), mix(h31(i + e.yyx), h31(i + e.xyx), f.x), f.z), mix(mix(h31(i + e.yxy), h31(i + e.xxy), f.x), mix(h31(i + e.yxx), h31(i + e.xxx), f.x), f.z), f.y); }
  vec3 cliffOf(vec3 w, float bedY, vec3 side, float up, out float relief){
    float y = mod(bedY, ${TURN.toFixed(1)});
    vec4 b = texture2D(uBeds, vec2((floor(y * ${PER.toFixed(1)}) + 0.5) / ${(TURN * PER).toFixed(1)}, 0.5));
    float inn = y - b.x; float thick = b.y - b.x; bool hard = b.w > 0.75; bool flinty = b.w > 0.25 && b.w < 0.75;
    float id = b.x * 3.0;
    vec3 q = w + (vec3(n3(w * 1.3), n3(w * 1.3 + 20.0), n3(w * 1.3 + 40.0)) - 0.5) * 0.5;
    float lump = n3(q * vec3(1.6, 3.2, 1.6)); float knob = n3(q * vec3(4.5, 7.0, 4.5)); float grit = n3(w * 21.0);
    // Its tone: each bed has its own, drifting along the wall, paler in the hard bands.
    float drift = vn(w.xz * 0.35 + id * 7.0);
    float tone = hard ? 2.3 + drift * 0.6 : 0.2 + b.z * 2.1 + (drift - 0.5) * 0.9;
    vec3 c = mix(rgb(169.0, 160.0, 138.0), rgb(198.0, 190.0, 167.0), clamp(tone, 0.0, 1.0));
    c = mix(c, rgb(220.0, 214.0, 197.0), clamp(tone - 1.0, 0.0, 1.0)); c = mix(c, rgb(240.0, 236.0, 224.0), clamp(tone - 2.0, 0.0, 1.0));
    c *= 0.88 + lump * 0.14 + knob * 0.09 + (grit - 0.5) * 0.08;
    relief = lump * 0.07 + knob * 0.03 + grit * 0.006;
    // The seam under each bed, ragged, heavier under a hard band; a thin parting or two inside a thick one.
    float rag = (knob - 0.5) * 0.09;
    float seam = within(inn - (hard ? 0.07 : 0.04) - rag);
    c *= 1.0 - seam * (hard ? 0.46 : 0.32); relief -= seam * 0.03;
    c *= 1.0 - smoothstep(0.22, 0.0, inn) * (hard ? 0.2 : 0.1);
    if (!hard && thick > 0.85) { float part = min(abs(inn - thick * 0.4 - rag * 1.4), abs(inn - thick * 0.72 + rag * 1.2));
      float p1 = within(part - 0.012) * smoothstep(0.4, 0.55, vn(w.xz * 0.8 + id)); c *= 1.0 - p1 * 0.3; relief -= p1 * 0.015; }
    // Joints: cracks that stand upright through a bed or two.
    float crack = abs(vn(q.xz * 1.15 + floor(id * 0.37) * 5.0) - 0.5);
    float cr = within((crack - 0.012) * 0.55) * smoothstep(0.42, 0.56, vn(w.xz * 0.5 + id * 3.0)); c *= 1.0 - cr * 0.42; relief -= cr * 0.03;
    // Rain: grey weeping down the face, paler runs where it has washed clean.
    float streak = vn(w.xz * 2.1 + 7.0) * 0.6 + vn(w.xz * 6.5) * 0.4; float reach = 0.55 + 0.45 * n3(w * vec3(0.6, 0.25, 0.6));
    c *= 1.0 - smoothstep(0.58, 0.8, streak) * 0.24 * reach; c *= 1.0 + smoothstep(0.36, 0.2, streak) * 0.09;
    // Flint: a course of dark nodules low in the bed, each with a pale rind and rust weeping below it.
    if (flinty && inn < 0.6) { vec2 g = w.xz * 2.0; float d = 9.0; float lk = 0.0;
      for (int k = 0; k < 4; k++) { vec2 e = floor(g - 0.5) + vec2(float(k - (k / 2) * 2), float(k / 2)); float luck = h21(e + id);
        vec2 o = (g - e - 0.5 - 0.4 * (vec2(h21(e + 2.0), h21(e + 5.0)) - 0.5)) * 0.5;
        float s = length(vec3(o * 0.72, (inn - 0.19 - 0.06 * luck) * 1.5)) - (0.05 + 0.09 * luck) * step(0.42, luck);
        if (s < d) { d = s; lk = luck; } }
      d += (knob - 0.5) * 0.05;
      c = mix(c, c * vec3(0.86, 0.72, 0.56), smoothstep(0.1, 0.0, d) * smoothstep(0.2, 0.05, inn) * 0.6);
      c = mix(c, rgb(226.0, 220.0, 204.0), within(d - 0.014) * 0.7);
      c = mix(c, mix(rgb(60.0, 66.0, 80.0), rgb(116.0, 124.0, 142.0), smoothstep(0.35, 0.8, knob * 0.6 + lk * 0.4)), within(d)); relief += within(d) * 0.03; }
    // Pocks.
    c *= 1.0 - 0.3 * smoothstep(0.8, 0.86, n3(w * 9.0 + 3.0));
    // Higher up it is cleaner; at the foot damp and green.
    float foot = w.y - ${FLOOR.toFixed(1)};
    c *= 0.93 + clamp(foot, 0.0, 14.0) * 0.007;
    float damp = smoothstep(1.7, 0.1, foot + (lump - 0.5) * 1.4) * step(-0.6, foot);
    c = mix(c, c * vec3(0.66, 0.78, 0.6), damp * 0.8);
    // Ledges: washed white, moss and a little turf where dust has settled.
    float flat_ = smoothstep(0.45, 0.8, up);
    c = mix(c, c * 1.16, flat_);
    c = mix(c, mix(rgb(96.0, 116.0, 70.0), rgb(132.0, 148.0, 88.0), knob), flat_ * smoothstep(0.48, 0.62, vn(w.xz * 0.8 + 3.0) + (grit - 0.5) * 0.3) * 0.85);
    // White under a roost, in runs.
    float white = side.y * smoothstep(0.35, 0.62, vn(w.xz * 5.0 + 11.0) * 0.6 + side.y * 0.5 + (knob - 0.5) * 0.3);
    c = mix(c, rgb(246.0, 246.0, 238.0), clamp(white * 1.3, 0.0, 0.94));
    // The sod over the brow: blades hanging, soil under them, roots reaching down.
    float hang = side.x - 0.16 - 0.16 * vn(w.xz * 2.6) - 0.12 * vn(w.xz * 13.0);
    c = mix(c, rgb(92.0, 74.0, 52.0) * (0.75 + 0.5 * knob), within(hang - 0.1 - 0.1 * vn(w.xz * 7.0)));
    c = mix(c, turfOf(w.xz + w.y, drift) * (0.72 + 0.28 * smoothstep(0.0, -0.2, hang)), within(hang));
    // Where lightning has burnt it.
    float soot = side.z * (0.7 + 0.6 * knob);
    c = mix(c, mix(rgb(70.0, 68.0, 76.0), rgb(34.0, 32.0, 40.0), smoothstep(0.3, 0.9, soot)) * (0.75 + 0.5 * lump), smoothstep(0.12, 0.5, soot) * 0.95);
    return c; }`;

/**
 * The two materials: { floor, cliff }. Both answer the storm: far lightning washes over whatever stands high (cliffs and
 * tops, not the floor a hunter fights on) from the side it flashed on, and puddles hold a moving piece of sky and wink with
 * every flash. `storm` is { flash, dir, time }, uniforms the den drives; `land` is { lay, marks }, the two sheets above, which may
 * be drawn after the materials are made. The cliff's also dresses the rocks of the kind 'chalk' in skyrendProps.js.
 */
export function aerieMaterials(storm, land) {
  const beds = new Float32Array(TURN * PER * 4);
  for (let i = 0; i < TURN * PER; i++) {
    const b = BEDS[BED_AT[i]];
    beds.set([b.y0, b.y1, b.tone, b.hard ? 1 : b.flint ? 0.5 : 0], i * 4);
  }
  const bedSheet = new THREE.DataTexture(beds, TURN * PER, 1, THREE.RGBAFormat, THREE.FloatType);
  bedSheet.needsUpdate = true;
  const make = (floor) => {
    const material = toonMaterial(floor ? {} : { side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uStormFlash: storm.flash, uStormDir: storm.dir, uStormT: storm.time, uLay: land.lay, uMarks: land.marks, uBeds: { value: bedSheet } });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWorld_; varying vec3 vUp_; ${floor ? 'attribute float aTop; varying float vTop;' : 'attribute float aBed; attribute vec3 aSide; varying float vBed; varying vec3 vSide;'}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\nvWorld_ = (modelMatrix * vec4(transformed, 1.0)).xyz; vUp_ = normal; ${floor ? 'vTop = aTop;' : 'vBed = aBed; vSide = aSide;'}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWorld_; varying vec3 vUp_; uniform float uStormFlash; uniform vec3 uStormDir; uniform float uStormT;
          ${floor ? 'varying float vTop; uniform sampler2D uLay; uniform sampler2D uMarks;' : 'varying float vBed; varying vec3 vSide;'}
          #define RING_X ${(V.ring.x - OX).toFixed(3)}
          #define RING_Z ${(V.ring.z - OZ).toFixed(3)}
          ${NOISE_GLSL}
          ${PALETTE}
          ${TURF}
          ${floor ? FLOOR_GLSL : CLIFF_GLSL}`)
        .replace('#include <map_fragment>', `
          aa = max(max(length(dFdx(vWorld_)), length(dFdy(vWorld_))), 1e-4) * 0.8;
          float relief_; float wet_ = 0.0;
          ${floor ? `vec2 p_ = vWorld_.xz - vec2(${OX.toFixed(1)}, ${OZ.toFixed(1)});
          diffuseColor.rgb = lin(floorOf(p_, texture2D(uLay, (p_ * ${LAY.toFixed(1)} + 0.5) / vec2(${(W * LAY + 1).toFixed(1)}, ${(D * LAY + 1).toFixed(1)})), texture2D(uMarks, p_ / vec2(${W.toFixed(1)}, ${D.toFixed(1)})), vTop, wet_, relief_));`
    : 'diffuseColor.rgb = lin(cliffOf(vWorld_, vBed, vSide, normalize(vUp_).y, relief_));'}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(relief_), dFdy(relief_));
            vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx); float det = dot(sx, r1);
            vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
            normal = normalize(abs(det) * normal - g * clamp(1.4 - aa * 18.0, 0.0, 1.0)); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float high = smoothstep(${(FLOOR + 1.2).toFixed(1)}, ${(FLOOR + 7).toFixed(1)}, vWorld_.y);
            float toward = max(dot(normal, uStormDir), 0.0);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(0.62, 0.78, 1.0) * uStormFlash * high * (0.3 + 0.7 * toward);
            if (wet_ > 0.02) {
              vec2 q = vWorld_.xz;
              float sky = vn(q * 0.9 + vec2(uStormT * 0.35, uStormT * 0.2)) * 0.6 + vn(q * 2.3 - vec2(uStormT * 0.5, 0.0)) * 0.4;
              // Rain rings: each patch of water is struck in its own time.
              vec2 cellId = floor(q * 1.6);
              float beat = uStormT * 0.9 + h21(cellId); float ph = fract(beat);
              vec2 hit = 0.3 + 0.4 * vec2(h21(cellId + floor(beat)), h21(cellId - floor(beat) + 9.0));
              float ringD = abs(length(fract(q * 1.6) - hit) - ph * 0.3);
              float ring = (1.0 - smoothstep(0.0, 0.035, ringD)) * (1.0 - ph) * step(ph, 0.94);
              totalEmissiveRadiance += wet_ * (vec3(0.30, 0.38, 0.52) * (0.03 + 0.5 * sky * sky * sky) + vec3(0.5, 0.58, 0.7) * ring * 0.3 + vec3(0.62, 0.78, 1.0) * uStormFlash * 0.22);
            } }`);
    };
    material.customProgramCacheKey = () => `aerie-${floor ? 'floor' : 'cliff'}`;
    return material;
  };
  return { floor: make(true), cliff: make(false) };
}
