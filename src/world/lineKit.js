import { fbm, clamp, lerp, smoothstep } from '../engine/voxel.js';

/**
 * Lines across a continent, shared by its terrain generators (casindoraTerrain.js, gidraTerrain.js): smoothed courses in
 * cells, how far a point is from one, and a river's levels from its spring to the sea. All of it hangs on the drawn
 * points alone, so every player gets the same line.
 */

/** Cells in one tile: lines are drawn in tiles and kept in cells. */
const T = 144;

function chaikin(pts, rounds = 3) {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** A polyline in cells, resampled every `step` cells, with its length along and a bounding box. */
export function makeLine(src, rounds = 3, step = 1) {
  const sm = chaikin(src.map(([u, v]) => [u * T, v * T]), rounds);
  const pts = [sm[0]];
  for (let i = 1; i < sm.length; i++) {
    const [ax, az] = pts[pts.length - 1];
    const [bx, bz] = sm[i];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / step);
    for (let k = 1; k <= n; k++) pts.push([ax + ((bx - ax) * k * step) / len, az + ((bz - az) * k * step) / len]);
    if (len - n * step > 0.05 || i === sm.length - 1) pts.push([bx, bz]);
  }
  const s = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const [x, z] of pts) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return { pts, s, len: s[s.length - 1], box: [x0, z0, x1, z1] };
}

/**
 * A river's course with its bends put in: the authored line swings from side to side as running water does,
 * wider swings on a wider river, and not at all at its two ends, so it still leaves its lake or spring and
 * reaches its mouth where it was drawn. `seed` keeps every river's bends its own; the same for every player.
 * It keeps its drawn course past each point of `held` ([x, z] in cells).
 */
export function wander(line, amp, seed, held = []) {
  const n = line.pts.length;
  if (n < 8 || amp <= 0) return line;
  const pts = line.pts.map(([x, z], i) => {
    const a = line.pts[Math.max(0, i - 3)];
    const b = line.pts[Math.min(n - 1, i + 3)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = line.s[i];
    let ease = smoothstep(0, 46, s) * smoothstep(0, 46, line.len - s);
    for (const [fx, fz] of held) ease = Math.min(ease, smoothstep(14, 64, Math.hypot(x - fx, z - fz)));
    const swing = Math.sin(s * 0.062 + seed) + 0.45 * Math.sin(s * 0.151 + seed * 2.7) + 0.25 * Math.sin(s * 0.023 + seed * 0.6);
    const off = swing * amp * ease;
    return [x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off];
  });
  const s = new Float32Array(n);
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    if (i) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    x0 = Math.min(x0, pts[i][0]);
    z0 = Math.min(z0, pts[i][1]);
    x1 = Math.max(x1, pts[i][0]);
    z1 = Math.max(z1, pts[i][1]);
  }
  return { pts, s, len: s[n - 1], box: [x0, z0, x1, z1] };
}

/** Nearest point on a line to (x, z): distance, distance along, and the segment index. */
export function nearestOn(line, x, z, reach) {
  const [bx0, bz0, bx1, bz1] = line.box;
  if (x < bx0 - reach || x > bx1 + reach || z < bz0 - reach || z > bz1 + reach) return null;
  let best = reach;
  let bs = 0;
  let bi = -1;
  const p = line.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0];
    const az = p[i][1];
    const dx = p[i + 1][0] - ax;
    const dz = p[i + 1][1] - az;
    // A cheap reject: segments are about a cell long.
    if (Math.abs(x - ax) > best + 2 || Math.abs(z - az) > best + 2) continue;
    const l2 = dx * dx + dz * dz || 1e-6;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      bs = line.s[i] + (line.s[i + 1] - line.s[i]) * t;
      bi = i;
    }
  }
  return bi < 0 ? null : { d: best, s: bs, i: bi };
}

/** Value of a profile (one entry per resampled point) at distance `s` along its line. */
export function profileAt(line, prof, s) {
  const st = line.s;
  let lo = 0;
  let hi = st.length - 1;
  if (s <= 0) return prof[0];
  if (s >= st[hi]) return prof[hi];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (st[m] <= s) lo = m;
    else hi = m;
  }
  const t = (s - st[lo]) / (st[hi] - st[lo] || 1);
  return prof[lo] + (prof[hi] - prof[lo]) * t;
}

/**
 * A river along `line`: its level from the ground it runs over (`groundAt(x, z)`: its height `h` and whether it is in a
 * `lake`), never rising from the source to the sea, its width, where it lies in a lake, and its waterfalls. `from` and
 * `to` are the lakes it leaves and fills.
 */
export function runRiver(r, line, groundAt, { from = null, to = null, seaLevel }) {
  const n = line.pts.length;
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) raw[i] = groundAt(line.pts[i][0], line.pts[i][1]).h;
  const inLake = (l, x, z) => l && Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.12;
  const level = new Float32Array(n);
  let cur = from ? from.level : r.source ?? raw[0] - 0.6;
  for (let i = 0; i < n; i++) {
    const [x, z] = line.pts[i];
    // In the lake it leaves, the river is the lake; in the lake it fills, it is that lake.
    if (inLake(from, x, z)) cur = from.level;
    else cur = Math.min(cur, raw[i] - 0.55);
    if (to) cur = Math.max(cur, to.level);
    cur = Math.max(cur, seaLevel);
    level[i] = cur;
  }
  // A run of steep steps that falls far is a waterfall: hold the top to the lip and drop sheer. Anything less is
  // rapids, eased along the bed.
  const falls = [];
  for (let i = 1; i < n; ) {
    if (level[i - 1] - level[i] < 0.2) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < n && level[j] - level[j + 1] >= 0.2) j++;
    const top = level[i - 1];
    const bottom = level[j];
    if (top - bottom >= 1.4) {
      const lip = Math.min(j, i + Math.floor((j - i) / 2));
      for (let k = i; k < lip; k++) level[k] = top;
      for (let k = lip; k <= j; k++) level[k] = bottom;
      falls.push({ i0: lip - 1, i1: lip, top, bottom });
    }
    i = j + 1;
  }
  const isFall = new Uint8Array(n);
  for (const f of falls) for (let k = Math.max(0, f.i0 - 2); k <= Math.min(n - 1, f.i1 + 2); k++) isFall[k] = 1;
  const smooth = new Float32Array(level);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 1; i < n - 1; i++) {
      if (isFall[i]) continue;
      smooth[i] = Math.min(smooth[i - 1], (smooth[i - 1] + smooth[i] * 2 + smooth[i + 1]) / 4);
    }
  }
  for (let i = 1; i < n; i++) smooth[i] = Math.min(smooth[i], smooth[i - 1]);
  const width = new Float32Array(n);
  for (let i = 0; i < n; i++) width[i] = lerp(r.w[0], r.w[1], Math.sqrt(line.s[i] / line.len)) * (0.9 + 0.2 * fbm(line.pts[i][0] * 0.03, line.pts[i][1] * 0.03, 51, 2));
  // Where the course lies in a lake (the one it leaves or fills): no ribbon is drawn there, the lake is.
  const inLakeAt = new Uint8Array(n);
  for (let i = 0; i < n; i++) inLakeAt[i] = groundAt(line.pts[i][0], line.pts[i][1]).lake ? 1 : 0;
  const river = { ...r, line, level: smooth, width, inLake: inLakeAt, falls: [] };
  for (const f of falls) {
    const [ax, az] = line.pts[f.i0];
    const [bx, bz] = line.pts[f.i1];
    const fall = { river: r.id, name: r.name, x: (ax + bx) / 2, z: (az + bz) / 2, top: f.top, bottom: f.bottom, dx: bx - ax, dz: bz - az, half: width[f.i1], s: line.s[f.i1] };
    const l = Math.hypot(fall.dx, fall.dz) || 1;
    fall.dx /= l;
    fall.dz /= l;
    river.falls.push(fall);
  }
  return river;
}

/**
 * How far every cell of a rectangle is from the nearest of some lines: `d` the distance, `s` how far along, `k` which line
 * (-1 out of reach of all). `reachOf(line)` is how far out from it to look.
 */
export function rasterLines(lines, reachOf, X0, Z0, w, h) {
  const n = w * h;
  const field = { d: new Float32Array(n).fill(1e9), s: new Float32Array(n), k: new Int16Array(n).fill(-1) };
  lines.forEach((ln, li) => {
    const L = ln.line;
    const reach = reachOf(ln);
    const [bx0, bz0, bx1, bz1] = L.box;
    if (bx1 + reach < X0 || bx0 - reach > X0 + w || bz1 + reach < Z0 || bz0 - reach > Z0 + h) return;
    const p = L.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0];
      const az = p[i][1];
      const ex = p[i + 1][0];
      const ez = p[i + 1][1];
      const xa = Math.max(X0, Math.floor(Math.min(ax, ex) - reach));
      const xb = Math.min(X0 + w - 1, Math.ceil(Math.max(ax, ex) + reach));
      const za = Math.max(Z0, Math.floor(Math.min(az, ez) - reach));
      const zb = Math.min(Z0 + h - 1, Math.ceil(Math.max(az, ez) + reach));
      if (xa > xb || za > zb) continue;
      const dx = ex - ax;
      const dz = ez - az;
      const l2 = dx * dx + dz * dz || 1e-6;
      const sl = L.s[i + 1] - L.s[i];
      for (let z = za; z <= zb; z++) {
        const pz = z + 0.5;
        for (let x = xa; x <= xb; x++) {
          const px = x + 0.5;
          const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
          const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
          const j = (z - Z0) * w + (x - X0);
          if (d < field.d[j] && d < reach) {
            field.d[j] = d;
            field.s[j] = L.s[i] + sl * t;
            field.k[j] = li;
          }
        }
      }
    }
  });
  return field;
}
