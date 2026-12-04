import { hash3, jitter, shade, mix, clamp } from '../engine/voxel.js';

/** Voxel sculpting helpers shared by the Demon Knight, the Holy Knight and their gear. */
export const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
export const pick = (pal, x, y, z, s = 0) => pal[Math.floor(hash3(x, y, z, s) * pal.length) % pal.length];

export function frontZ(M, x, y) {
  for (let z = M.sz - 1; z >= 0; z--) if (M.has(x, y, z)) return z;
  return -1;
}
export function backZ(M, x, y) {
  for (let z = 0; z < M.sz; z++) if (M.has(x, y, z)) return z;
  return -1;
}
export function topY(M, x, z) {
  for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) return y;
  return -1;
}
export function botY(M, x, z) {
  for (let y = 0; y < M.sy; y++) if (M.has(x, y, z)) return y;
  return -1;
}
export const colorAt = (M, x, y, z) => M.get(x, y, z) & 0xffffff;

export const ell = (M, cx, cy, cz, rx, ry, rz, fn, glow = false) => M.ellipsoid(cx, cy, cz, rx, ry, rz, fn, glow);

/** Tapered cone from (x,y,z) along a direction. fn(x,y,z,t) gives the colour. */
export function spike(M, x, y, z, dx, dy, dz, len, r0, fn, r1 = 0.45, glow = false) {
  const n = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / n;
  const uy = dy / n;
  const uz = dz / n;
  const steps = Math.ceil(len * 2);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const r = r0 + (r1 - r0) * t;
    const px = x + ux * len * t;
    const py = y + uy * len * t;
    const pz = z + uz * len * t;
    const R = Math.ceil(r) + 1;
    for (let iz = Math.floor(pz) - R; iz <= Math.floor(pz) + R; iz++)
      for (let iy = Math.floor(py) - R; iy <= Math.floor(py) + R; iy++)
        for (let ix = Math.floor(px) - R; ix <= Math.floor(px) + R; ix++) {
          const d = Math.hypot(ix + 0.5 - px, iy + 0.5 - py, iz + 0.5 - pz);
          if (d <= Math.max(r, 0.55)) M.set(ix, iy, iz, typeof fn === 'function' ? fn(ix, iy, iz, t) : fn, glow);
        }
  }
}

/** Smooth tube through control points [x,y,z], radius tapering r0 -> r1. */
export function tube(M, pts, r0, r1, fn, glow = false) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    seg.push(d);
    total += d;
  }
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(seg[i - 1] * 2));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const u = (run + seg[i - 1] * t) / total;
      const r = Math.max(0.55, r0 + (r1 - r0) * u);
      const px = a[0] + (b[0] - a[0]) * t;
      const py = a[1] + (b[1] - a[1]) * t;
      const pz = a[2] + (b[2] - a[2]) * t;
      const R = Math.ceil(r) + 1;
      for (let iz = Math.floor(pz) - R; iz <= Math.floor(pz) + R; iz++)
        for (let iy = Math.floor(py) - R; iy <= Math.floor(py) + R; iy++)
          for (let ix = Math.floor(px) - R; ix <= Math.floor(px) + R; ix++) {
            if (Math.hypot(ix + 0.5 - px, iy + 0.5 - py, iz + 0.5 - pz) <= r) M.set(ix, iy, iz, typeof fn === 'function' ? fn(ix, iy, iz, u) : fn, glow);
          }
    }
    run += seg[i - 1];
  }
}

/** Recolours voxels in rows y0..y1 that touch air sideways. Wraps a trim ring around a limb or plate. */
export function skin(M, y0, y1, fn, pred = null) {
  const hits = [];
  for (let y = y0; y <= y1; y++)
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        if (!M.has(x, y, z)) continue;
        if (M.has(x + 1, y, z) && M.has(x - 1, y, z) && M.has(x, y, z + 1) && M.has(x, y, z - 1)) continue;
        if (!pred || pred(x, y, z)) hits.push([x, y, z]);
      }
  for (const [x, y, z] of hits) M.set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
}

/** Recolours every voxel of a region (predicate) that touches air in any direction. */
export function edgeOf(M, region, fn) {
  const hits = [];
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        if (!M.has(x, y, z) || !region(x, y, z)) continue;
        const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !M.has(x + a, y + b, z + c));
        if (open) hits.push([x, y, z]);
      }
  for (const [x, y, z] of hits) M.set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
}

/** Plus-shaped cross lying on a z plane. Returns nothing; glow voxels with a bright core. */
export function crossAt(M, cx, cy, z, o) {
  const { up = 4, down = 4, side = 3, t = 2, hy = 0, col, core = null, glow = true, zOf = null } = o;
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const half = t / 2;
  const put = (x, y, c) => {
    const zz = zOf ? zOf(x, y) : z;
    if (zz < 0) return;
    M.set(x, y, zz, c, glow);
  };
  for (let y = y0 - down; y <= y0 + up; y++)
    for (let x = x0 - Math.ceil(half); x <= x0 + Math.ceil(half) - (t % 2 ? 0 : 1); x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > half) continue;
      put(x, y, core && Math.abs(dx) < 0.9 && t > 2 ? core : col);
    }
  for (let y = y0 + hy - Math.ceil(half) + 1; y <= y0 + hy + Math.ceil(half) - 1 + (t % 2 ? 0 : 0); y++)
    for (let x = x0 - side; x <= x0 + side; x++) {
      const dy = y + 0.5 - (y0 + hy + 0.5);
      if (Math.abs(dy) > half) continue;
      put(x, y, core && Math.abs(dy) < 0.9 && t > 2 ? core : col);
    }
}

/**
 * Diamond plate inlay on the front face: a raised gold rim, a flat base, and an optional glowing cross.
 * Follows whatever surface the voxels already form.
 */
export function inlay(M, cx, cy, hw, hh, o) {
  const { base, rim, rimHi = rim, cross = null, zOfs = 1, shape = 'diamond', seed = 0 } = o;
  const thick = 1.5 / Math.min(hw, hh);
  const zAt = (x, y) => frontZ(M, x, y);
  for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh); y++)
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
      const ux = Math.abs(x + 0.5 - cx) / hw;
      const uy = Math.abs(y + 0.5 - cy) / hh;
      const u = shape === 'diamond' ? ux + uy : Math.max(ux, uy);
      if (u > 1) continue;
      const z = zAt(x, y);
      if (z < 0) continue;
      const edge = u > 1 - thick;
      if (edge) M.set(x, y, z + zOfs, ((x + y) & 1) === 0 ? J(rimHi, x, y, z, seed + 1, 0.04) : J(rim, x, y, z, seed + 2, 0.04));
      else if (base) M.set(x, y, z, typeof base === 'function' ? base(x, y, z) : base);
    }
  if (cross) {
    crossAt(M, cx, cy, 0, { ...cross, zOf: (x, y) => zAt(x, y) });
    // A soft halo of light spilling from the cross across the plate inside the rim.
    if (cross.halo) {
      for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh); y++)
        for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
          const ux = Math.abs(x + 0.5 - cx) / hw;
          const uy = Math.abs(y + 0.5 - cy) / hh;
          if ((shape === 'diamond' ? ux + uy : Math.max(ux, uy)) > 1 - thick * 1.4) continue;
          const z = zAt(x, y);
          const GLOW_BIT = 1 << 25;
          const lit = (gx, gy, gz) => (M.get(gx, gy, gz) & GLOW_BIT) !== 0;
          if (z < 0 || lit(x, y, z)) continue;
          let near = false;
          for (let dy = -1; dy <= 1 && !near; dy++)
            for (let dx = -1; dx <= 1 && !near; dx++) {
              const zz = zAt(x + dx, y + dy);
              if (zz >= 0 && lit(x + dx, y + dy, zz)) near = true;
            }
          if (near) M.set(x, y, z, cross.halo, true);
        }
    }
  }
}

export { shade, mix, clamp };

/* ------------------------------------------------------------------ */
/* Atlas mesher for the high-detail knights                            */
/* ------------------------------------------------------------------ */
const A_GLOW = 1 << 25;
const A_WIN = 1 << 26;
const A_AO = [0.5, 0.68, 0.84, 1];
const A_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  A_LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const A_ENC = new Uint8Array(4097);
for (let i = 0; i <= 4096; i++) {
  const l = i / 4096;
  A_ENC[i] = Math.round((l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255);
}
const aLit = (c, m) => (A_ENC[(A_LIN[(c >> 16) & 255] * m * 4096 + 0.5) | 0] << 16) | (A_ENC[(A_LIN[(c >> 8) & 255] * m * 4096 + 0.5) | 0] << 8) | A_ENC[(A_LIN[c & 255] * m * 4096 + 0.5) | 0];

/**
 * Meshes voxel models into few triangles: coplanar faces merge into large quads
 * whatever their colours, and every voxel face keeps its own colour (with its
 * ambient occlusion baked in) as one texel of a shared atlas texture. Glowing
 * voxels stay vertex-coloured so their material can pulse.
 *
 *   const baker = new AtlasBaker();
 *   const part = baker.add(model, size, ox, oy, oz);   // optional rows y0 <= y < y1
 *   const texture = baker.bake(THREE);                 // fills part.solid / part.glow
 */
export class AtlasBaker {
  constructor(width = 1024) {
    this.W = width;
    this.px = [];
    this.rects = [];
    this.parts = [];
  }

  add(M, size, ox, oy, oz, y0 = 0, y1 = M.sy) {
    const { sx, sy, sz, data } = M;
    y0 = Math.max(0, y0);
    y1 = Math.min(sy, y1);
    const at = (x, y, z) => (x < 0 || z < 0 || x >= sx || z >= sz || y < y0 || y >= y1 ? 0 : data[x + sx * (y + sy * z)]);
    const sol = (x, y, z) => {
      const v = at(x, y, z);
      return v && !(v & A_GLOW) ? 1 : 0;
    };
    const lo = [sx, sy, sz];
    const hi = [-1, -1, -1];
    for (let z = 0; z < sz; z++)
      for (let y = y0; y < y1; y++)
        for (let x = 0; x < sx; x++) {
          if (!data[x + sx * (y + sy * z)]) continue;
          if (x < lo[0]) lo[0] = x;
          if (x > hi[0]) hi[0] = x;
          if (y < lo[1]) lo[1] = y;
          if (y > hi[1]) hi[1] = y;
          if (z < lo[2]) lo[2] = z;
          if (z > hi[2]) hi[2] = z;
        }
    const part = { p: [], n: [], i: [], r: [], gp: [], gn: [], gc: [], gi: [], solid: null, glow: null };
    this.parts.push(part);
    if (hi[0] < 0) return part;
    const org = [ox, oy, oz];
    const dim = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
    const stride = [1, sx, sx * sy];
    // One pass over the box sorts every open face into its direction and slice.
    const buckets = [];
    for (let f = 0; f < 6; f++) {
      const row = [];
      for (let k = 0; k < dim[f >> 1]; k++) row.push([]);
      buckets.push(row);
    }
    const hidden = (v, nb) => nb && ((v & A_GLOW) !== 0 || !(nb & A_GLOW) || !(nb & A_WIN));
    for (let z = lo[2]; z <= hi[2]; z++)
      for (let y = lo[1]; y <= hi[1]; y++) {
        let i = lo[0] + sx * (y + sy * z);
        for (let x = lo[0]; x <= hi[0]; x++, i++) {
          const v = data[i];
          if (!v) continue;
          if (!hidden(v, x + 1 < sx ? data[i + 1] : 0)) buckets[0][x - lo[0]].push(x, y, z);
          if (!hidden(v, x > 0 ? data[i - 1] : 0)) buckets[1][x - lo[0]].push(x, y, z);
          if (!hidden(v, y + 1 < y1 ? data[i + sx] : 0)) buckets[2][y - lo[1]].push(x, y, z);
          if (!hidden(v, y > y0 ? data[i - sx] : 0)) buckets[3][y - lo[1]].push(x, y, z);
          if (!hidden(v, z + 1 < sz ? data[i + stride[2]] : 0)) buckets[4][z - lo[2]].push(x, y, z);
          if (!hidden(v, z > 0 ? data[i - stride[2]] : 0)) buckets[5][z - lo[2]].push(x, y, z);
        }
      }
    const pos = [0, 0, 0];
    for (let d = 0; d < 3; d++) {
      const ua = (d + 1) % 3;
      const va = (d + 2) % 3;
      const nu = dim[ua];
      const nv = dim[va];
      const mask = new Int32Array(nu * nv);
      const U = [0, 0, 0];
      const Vv = [0, 0, 0];
      const D = [0, 0, 0];
      U[ua] = 1;
      Vv[va] = 1;
      for (let sign = 1; sign >= -1; sign -= 2) {
        D[d] = sign;
        const rows = buckets[d * 2 + (sign > 0 ? 0 : 1)];
        for (let k = 0; k < rows.length; k++) {
          const list = rows[k];
          if (!list.length) continue;
          const s = lo[d] + k;
          let i0 = nu;
          let i1 = -1;
          let j0 = nv;
          let j1 = -1;
          for (let q = 0; q < list.length; q += 3) {
            pos[0] = list[q];
            pos[1] = list[q + 1];
            pos[2] = list[q + 2];
            const ci = pos[ua] - lo[ua];
            const cj = pos[va] - lo[va];
            if (ci < i0) i0 = ci;
            if (ci > i1) i1 = ci;
            if (cj < j0) j0 = cj;
            if (cj > j1) j1 = cj;
            const v = data[pos[0] + sx * (pos[1] + sy * pos[2])];
            if (v & A_GLOW) {
              mask[ci + nu * cj] = (v & 0xffffff) | A_GLOW | (1 << 24);
              continue;
            }
            const bx = pos[0] + D[0];
            const by = pos[1] + D[1];
            const bz = pos[2] + D[2];
            const u0 = sol(bx - U[0], by - U[1], bz - U[2]);
            const u1 = sol(bx + U[0], by + U[1], bz + U[2]);
            const v0 = sol(bx - Vv[0], by - Vv[1], bz - Vv[2]);
            const v1 = sol(bx + Vv[0], by + Vv[1], bz + Vv[2]);
            const c00 = sol(bx - U[0] - Vv[0], by - U[1] - Vv[1], bz - U[2] - Vv[2]);
            const c10 = sol(bx + U[0] - Vv[0], by + U[1] - Vv[1], bz + U[2] - Vv[2]);
            const c11 = sol(bx + U[0] + Vv[0], by + U[1] + Vv[1], bz + U[2] + Vv[2]);
            const c01 = sol(bx - U[0] + Vv[0], by - U[1] + Vv[1], bz - U[2] + Vv[2]);
            const m =
              (A_AO[u0 && v0 ? 0 : 3 - (u0 + v0 + c00)] + A_AO[u1 && v0 ? 0 : 3 - (u1 + v0 + c10)] + A_AO[u1 && v1 ? 0 : 3 - (u1 + v1 + c11)] + A_AO[u0 && v1 ? 0 : 3 - (u0 + v1 + c01)]) / 4;
            mask[ci + nu * cj] = aLit(v & 0xffffff, m) | (1 << 24);
          }
          const plane = s + (sign > 0 ? 1 : 0);
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) {
              const c = mask[i + nu * j];
              if (!c) continue;
              const glow = (c & A_GLOW) !== 0;
              let w = 1;
              let h = 1;
              if (glow) {
                while (i + w <= i1 && mask[i + w + nu * j] === c) w++;
                grow: while (j + h <= j1) {
                  for (let q = 0; q < w; q++) if (mask[i + q + nu * (j + h)] !== c) break grow;
                  h++;
                }
              } else {
                const W = this.W;
                while (i + w <= i1 && w < W) {
                  const m = mask[i + w + nu * j];
                  if (!m || m & A_GLOW) break;
                  w++;
                }
                grow2: while (j + h <= j1 && h < W) {
                  for (let q = 0; q < w; q++) {
                    const m = mask[i + q + nu * (j + h)];
                    if (!m || m & A_GLOW) break grow2;
                  }
                  h++;
                }
              }
              const P = glow ? part.gp : part.p;
              const Nn = glow ? part.gn : part.n;
              const I = glow ? part.gi : part.i;
              const base = P.length / 3;
              pos[d] = plane;
              for (let q = 0; q < 4; q++) {
                pos[ua] = lo[ua] + i + (q === 1 || q === 2 ? w : 0);
                pos[va] = lo[va] + j + (q >= 2 ? h : 0);
                P.push((pos[0] - org[0]) * size, (pos[1] - org[1]) * size, (pos[2] - org[2]) * size);
                Nn.push(D[0], D[1], D[2]);
              }
              if (sign > 0) I.push(base, base + 1, base + 2, base, base + 2, base + 3);
              else I.push(base, base + 2, base + 1, base, base + 3, base + 2);
              if (glow) {
                const r = A_LIN[(c >> 16) & 255];
                const g = A_LIN[(c >> 8) & 255];
                const bl = A_LIN[c & 255];
                for (let q = 0; q < 4; q++) part.gc.push(r, g, bl);
              } else {
                part.r.push(this.rects.length);
                this.rects.push({ w, h, off: this.px.length, x: 0, y: 0 });
                for (let b2 = 0; b2 < h; b2++) for (let a2 = 0; a2 < w; a2++) this.px.push(mask[i + a2 + nu * (j + b2)] & 0xffffff);
              }
              for (let b2 = 0; b2 < h; b2++) mask.fill(0, i + nu * (j + b2), i + w + nu * (j + b2));
            }
        }
        D[d] = 0;
      }
    }
    return part;
  }

  /** Packs every face into one texture and finishes the geometries. Pass the THREE namespace. */
  bake(THREE) {
    const W = this.W;
    const order = this.rects.map((_, k) => k).sort((a, b) => this.rects[b].h - this.rects[a].h || a - b);
    let x = 0;
    let y = 0;
    let shelf = 0;
    for (const k of order) {
      const r = this.rects[k];
      if (x + r.w > W) {
        x = 0;
        y += shelf;
        shelf = 0;
      }
      r.x = x;
      r.y = y;
      x += r.w;
      if (r.h > shelf) shelf = r.h;
    }
    let H = 64;
    while (H < y + shelf) H *= 2;
    const img = new Uint8Array(W * H * 4);
    for (const r of this.rects)
      for (let b = 0; b < r.h; b++)
        for (let a = 0; a < r.w; a++) {
          const c = this.px[r.off + a + r.w * b];
          const o = (r.x + a + W * (r.y + b)) * 4;
          img[o] = (c >> 16) & 255;
          img[o + 1] = (c >> 8) & 255;
          img[o + 2] = c & 255;
          img[o + 3] = 255;
        }
    const tex = new THREE.DataTexture(img, W, H, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    const e = 0.02;
    const geo = (p, n, i, extra, name) => {
      if (!p.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute(name, new THREE.Float32BufferAttribute(extra, name === 'uv' ? 2 : 3));
      g.setIndex(i);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    };
    for (const part of this.parts) {
      const uv = [];
      for (const k of part.r) {
        const r = this.rects[k];
        const u0 = (r.x + e) / W;
        const u1 = (r.x + r.w - e) / W;
        const v0 = (r.y + e) / H;
        const v1 = (r.y + r.h - e) / H;
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      }
      part.solid = geo(part.p, part.n, part.i, uv, 'uv');
      part.glow = geo(part.gp, part.gn, part.gi, part.gc, 'color');
      part.p = part.n = part.i = part.r = part.gp = part.gn = part.gc = part.gi = null;
    }
    this.px = null;
    return tex;
  }
}
