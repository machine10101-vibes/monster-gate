import { VoxelModel } from '../engine/voxel.js';

/**
 * Weapons sculpted in the game's coarse voxels (1.5 cm) are drawn at the grain of the forged ones (about half a
 * centimetre). Their steps are read as the surface they stand for: the solid is blurred, cut again where it is half
 * full, and painted with the colour most of what is round each new voxel has. The sculpt itself is not changed.
 */
const GRAIN = 0.0058;
/** The most faces a weapon may have at the finer grain before it is given less of it. */
const FACES = 78000;
const RGB = 0xffffff;
const apart = (a, b) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));

/** For each of the F³ new voxels in an old one, how much each of the 27 old ones round it counts (a quadratic spline). */
const splines = [0, 1, 2, 3].map((F) => {
  const line = [];
  for (let k = 0; k < F; k++) { const t = (k + 0.5) / F; line.push([(1 - t) * (1 - t) / 2, 0.75 - (t - 0.5) * (t - 0.5), (t * t) / 2]); }
  const out = new Float32Array(F * F * F * 27);
  let i = 0;
  for (const z of line) for (const y of line) for (const x of line) for (const c of z) for (const b of y) for (const a of x) out[i++] = a * b * c;
  return out;
});

/** The filled part of a sculpt with `pad` empty cells round it, its speckle settled into a few flat colours. */
function settle({ M }, pad, keen = 17) {
  const { sx, sy, sz, data } = M;
  const lo = [sx, sy, sz], hi = [-1, -1, -1];
  for (let z = 0, i = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) if (data[i]) {
    if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z;
    if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z;
  }
  const dims = [0, 1, 2].map((a) => hi[a] - lo[a] + 1 + pad * 2);
  const [X, Y, Z] = dims, XY = X * Y;
  const src = new Uint32Array(X * Y * Z);
  for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) src[x - lo[0] + pad + X * (y - lo[1] + pad) + XY * (z - lo[2] + pad)] = data[x + sx * (y + sy * z)];
  const out = new Uint32Array(src.length), open = new Uint8Array(src.length);
  let faces = 0;
  const palette = [];
  for (let i = XY; i < src.length - XY; i++) {
    const v = src[i];
    if (!v) continue;
    for (const s of [1, -1, X, -X, XY, -XY]) if (!src[i + s]) open[i]++;
    faces += open[i];
    // A painter speckles a plain colour voxel by voxel. The mean of the like ones round it is the colour it meant.
    let r = 0, g = 0, b = 0, n = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = src[i + dx + dy * X + dz * XY];
      if (!q || (q & ~RGB) !== (v & ~RGB) || apart(q, v) > keen * 2.6) continue;
      r += (q >> 16) & 255; g += (q >> 8) & 255; b += q & 255; n++;
    }
    const c = (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n);
    let best = null, near = keen;
    for (const p of palette) { if (p.flags !== (v & ~RGB)) continue; const d = apart(p.c, c); if (d < near) { near = d; best = p; } }
    if (!best) palette.push((best = { c, flags: v & ~RGB }));
    out[i] = best.c | best.flags;
  }
  return { dims, lo, data: out, open, faces };
}

/** The same weapon at the fine grain, as { M, ox, oy, oz, size, fine, bowString }. One already as fine comes back with its own voxels. */
export function remaster(r) {
  const pad = 2;
  let c = settle(r, pad);
  let F = Math.max(1, Math.min(3, Math.round(r.size / GRAIN)));
  // A busy one is told in fewer colours, so that more of its faces run together.
  if (F === 2 && c.faces * 4 > 40000) c = settle(r, pad, 34);
  while (F > 1 && c.faces * F * F > FACES) F--;
  const [X, Y, Z] = c.dims, XY = X * Y, cells = c.data.length;
  // It keeps to the box of the old one: hands, trails and sheaths are measured from its ends.
  const cut = pad * F;
  const M = new VoxelModel(X * F - cut * 2, Y * F - cut * 2, Z * F - cut * 2);
  const out = { ...r, M, ox: (r.ox - c.lo[0] + pad) * F - cut, oy: (r.oy - c.lo[1] + pad) * F - cut, oz: (r.oz - c.lo[2] + pad) * F - cut, size: r.size / F, fine: true };
  M.hot = r.M.hot;
  // Long shallow steps, as down a blade, need a longer look: along the weapon only, so nothing thin is lost.
  const long = Z >= Y ? XY : X;
  const full = new Float32Array(cells), far = new Float32Array(cells);
  for (let i = 0; i < cells; i++) full[i] = c.data[i] ? 1 : 0;
  for (let k = -4; k <= 4; k++) { const g = (5 - Math.abs(k)) / 25, s = k * long; for (let i = Math.max(0, -s), n = Math.min(cells, cells - s); i < n; i++) far[i] += full[i + s] * g; }
  const near = [];
  for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) near.push(x + X * y + XY * z);
  // The old voxels at the surface, and how full each new voxel in them is.
  const W = splines[F], F3 = F * F * F;
  const rim = [], peak = new Float32Array(cells);
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1, i = 1 + X * y + XY * z; x < X - 1; x++, i++) {
    let n = 0;
    for (let k = 0; k < 27; k++) n += full[i + near[k]];
    if (n === 27) peak[i] = 1;
    if (n) rim.push(i);
  }
  const level = new Float32Array(rim.length * F3);
  rim.forEach((i, j) => {
    if (peak[i]) { level.fill(1, j * F3, j * F3 + F3); return; }
    let most = 0;
    for (let s = 0; s < F3; s++) {
      let q = 0, f = 0;
      for (let k = 0, w = s * 27; k < 27; k++, w++) { const at = i + near[k]; q += W[w] * full[at]; f += W[w] * far[at]; }
      q += Math.max(-0.2, Math.min(0.2, f - q));
      level[j * F3 + s] = q;
      if (q > most) most = q;
    }
    peak[i] = most;
  });
  const seen = new Uint32Array(8), weight = new Float32Array(8);
  rim.forEach((i, j) => {
    const cz = (i / XY) | 0, cy = ((i - cz * XY) / X) | 0, cx = i - cz * XY - cy * X;
    const own = c.data[i];
    // Half full is the surface of something thick. A rod or a sheet one voxel through never gets as full: half of its most.
    let most = 0;
    for (let k = 0; k < 27; k++) if (peak[i + near[k]] > most) most = peak[i + near[k]];
    const line = 0.5 * Math.min(1, most);
    for (let s = 0; s < F3; s++) {
      const q = level[j * F3 + s];
      const x = s % F, y = ((s / F) | 0) % F, z = (s / F / F) | 0;
      if (q < line && !(own && F === 3 && s === 13)) continue;
      let best = own;
      if (q < 0.97) {
        // Colours vote by nearness, those on the outside counting most, and like colours vote together.
        const px = (x + 0.5) / F - 0.5, py = (y + 0.5) / F - 0.5, pz = (z + 0.5) / F - 0.5;
        const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz), fx = px - ix, fy = py - iy, fz = pz - iz;
        let m = 0, top = 0;
        for (let k = 0; k < 8; k++) {
          const at = i + ix + (k & 1) + X * (iy + ((k >> 1) & 1)) + XY * (iz + (k >> 2));
          const v = c.data[at];
          if (!v) continue;
          const g = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy) * (k & 4 ? fz : 1 - fz) * (c.open[at] ? 3 : 1) + 1e-4;
          let n = 0;
          while (n < m && seen[n] !== v) n++;
          if (n === m) { seen[m] = v; weight[m++] = 0; }
          weight[n] += g;
        }
        for (let n = 0; n < m; n++) if (weight[n] > top) { top = weight[n]; best = seen[n]; }
      }
      const at = [cx * F + x - cut, cy * F + y - cut, cz * F + z - cut];
      if (best && at[0] >= 0 && at[1] >= 0 && at[2] >= 0 && at[0] < M.sx && at[1] < M.sy && at[2] < M.sz) M.data[M.idx(...at)] = best;
    }
  });
  return out;
}
