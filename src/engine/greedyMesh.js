import * as THREE from 'three';

/**
 * A mesher for voxel models that joins flat, evenly coloured faces into larger ones. A model with broad areas of one
 * tone can then be carved from much smaller voxels for the same drawing cost as a coarse one.
 */

const GLOW_F = 1 << 25;
const WIN_F = 1 << 26;
const SRGB_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const AO_LV = [0.5, 0.68, 0.84, 1.0];

class MeshOut {
  constructor() {
    this.np = 0;
    this.ni = 0;
    this.p = new Float32Array(3072);
    this.n = new Float32Array(3072);
    this.c = new Float32Array(3072);
    this.i = new Uint32Array(1536);
  }
  quad(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, nx, ny, nz, c0, c1, c2, c3, r, g, b, flip, sign) {
    if ((this.np + 4) * 3 > this.p.length) {
      const grow = (arr, T) => {
        const o = new T(arr.length * 2);
        o.set(arr);
        return o;
      };
      this.p = grow(this.p, Float32Array);
      this.n = grow(this.n, Float32Array);
      this.c = grow(this.c, Float32Array);
    }
    if (this.ni + 6 > this.i.length) {
      const o = new Uint32Array(this.i.length * 2);
      o.set(this.i);
      this.i = o;
    }
    const q = this.np * 3;
    const P = this.p;
    const N = this.n;
    const C = this.c;
    P[q] = x0; P[q + 1] = y0; P[q + 2] = z0;
    P[q + 3] = x1; P[q + 4] = y1; P[q + 5] = z1;
    P[q + 6] = x2; P[q + 7] = y2; P[q + 8] = z2;
    P[q + 9] = x3; P[q + 10] = y3; P[q + 11] = z3;
    for (let k = 0; k < 4; k++) {
      N[q + k * 3] = nx;
      N[q + k * 3 + 1] = ny;
      N[q + k * 3 + 2] = nz;
    }
    C[q] = r * c0; C[q + 1] = g * c0; C[q + 2] = b * c0;
    C[q + 3] = r * c1; C[q + 4] = g * c1; C[q + 5] = b * c1;
    C[q + 6] = r * c2; C[q + 7] = g * c2; C[q + 8] = b * c2;
    C[q + 9] = r * c3; C[q + 10] = g * c3; C[q + 11] = b * c3;
    const base = this.np;
    const I = this.i;
    const t = this.ni;
    if (sign > 0) {
      if (flip) { I[t] = base; I[t + 1] = base + 1; I[t + 2] = base + 2; I[t + 3] = base; I[t + 4] = base + 2; I[t + 5] = base + 3; }
      else { I[t] = base + 1; I[t + 1] = base + 2; I[t + 2] = base + 3; I[t + 3] = base + 1; I[t + 4] = base + 3; I[t + 5] = base; }
    } else if (flip) { I[t] = base; I[t + 1] = base + 2; I[t + 2] = base + 1; I[t + 3] = base; I[t + 4] = base + 3; I[t + 5] = base + 2; }
    else { I[t] = base + 1; I[t + 1] = base + 3; I[t + 2] = base + 2; I[t + 3] = base + 1; I[t + 4] = base; I[t + 5] = base + 3; }
    this.np += 4;
    this.ni += 6;
  }
  geo() {
    if (!this.np) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.np * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.np * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.np * 3), 3));
    const idx = this.i.slice(0, this.ni);
    g.setIndex(new THREE.BufferAttribute(this.np > 65535 ? idx : new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Face-culled mesher that merges coplanar, similarly coloured, unoccluded faces into larger quads. */
export function greedyBuild(m, size, ox, oy, oz, tol) {
  const sx = m.sx;
  const sy = m.sy;
  const sz = m.sz;
  const data = m.data;
  const outs = [new MeshOut(), new MeshOut(), new MeshOut()];
  const sol = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return 0;
    const v = data[x + sx * (y + sy * z)];
    return v && !(v & GLOW_F) ? 1 : 0;
  };
  const dimsA = [sx, sy, sz];
  const mx = Math.max(sx, sy, sz);
  const col = new Int32Array(mx * mx);
  const kind = new Uint8Array(mx * mx);
  const aoM = new Uint8Array(mx * mx);
  const done = new Uint8Array(mx * mx);
  for (let d = 0; d < 3; d++) {
    const ua = (d + 1) % 3;
    const va = (d + 2) % 3;
    const nu = dimsA[ua];
    const nv = dimsA[va];
    const ux = ua === 0 ? 1 : 0, uy = ua === 1 ? 1 : 0, uz = ua === 2 ? 1 : 0;
    const vx = va === 0 ? 1 : 0, vy = va === 1 ? 1 : 0, vz = va === 2 ? 1 : 0;
    const dx = d === 0 ? 1 : 0, dy = d === 1 ? 1 : 0, dz = d === 2 ? 1 : 0;
    for (let sign = 1; sign >= -1; sign -= 2) {
      const sdx = dx * sign, sdy = dy * sign, sdz = dz * sign;
      for (let s = 0; s < dimsA[d]; s++) {
        let any = false;
        const n = nu * nv;
        col.fill(-1, 0, n);
        done.fill(0, 0, n);
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const x = dx * s + ux * i + vx * j;
            const y = dy * s + uy * i + vy * j;
            const z = dz * s + uz * i + vz * j;
            const v = data[x + sx * (y + sy * z)];
            if (!v) continue;
            const isGlow = (v & GLOW_F) !== 0;
            const bx = x + sdx, by = y + sdy, bz = z + sdz;
            if (bx >= 0 && by >= 0 && bz >= 0 && bx < sx && by < sy && bz < sz) {
              const nvx = data[bx + sx * (by + sy * bz)];
              if (nvx && (isGlow || !(nvx & GLOW_F))) continue;
            }
            const cell = i + nu * j;
            col[cell] = v & 0xffffff;
            kind[cell] = isGlow ? (v & WIN_F ? 2 : 1) : 0;
            let ao = 0xff;
            if (!isGlow) {
              const sU0 = sol(bx - ux, by - uy, bz - uz);
              const sU1 = sol(bx + ux, by + uy, bz + uz);
              const sV0 = sol(bx - vx, by - vy, bz - vz);
              const sV1 = sol(bx + vx, by + vy, bz + vz);
              if (sU0 | sU1 | sV0 | sV1) {
                const c00 = sol(bx - ux - vx, by - uy - vy, bz - uz - vz);
                const c10 = sol(bx + ux - vx, by + uy - vy, bz + uz - vz);
                const c11 = sol(bx + ux + vx, by + uy + vy, bz + uz + vz);
                const c01 = sol(bx - ux + vx, by - uy + vy, bz - uz + vz);
                const a0 = sU0 && sV0 ? 0 : 3 - (sU0 + sV0 + c00);
                const a1 = sU1 && sV0 ? 0 : 3 - (sU1 + sV0 + c10);
                const a2 = sU1 && sV1 ? 0 : 3 - (sU1 + sV1 + c11);
                const a3 = sU0 && sV1 ? 0 : 3 - (sU0 + sV1 + c01);
                ao = a0 | (a1 << 2) | (a2 << 4) | (a3 << 6);
              } else {
                const c00 = sol(bx - ux - vx, by - uy - vy, bz - uz - vz);
                const c10 = sol(bx + ux - vx, by + uy - vy, bz + uz - vz);
                const c11 = sol(bx + ux + vx, by + uy + vy, bz + uz + vz);
                const c01 = sol(bx - ux + vx, by - uy + vy, bz - uz + vz);
                if (c00 | c10 | c11 | c01) ao = (3 - c00) | ((3 - c10) << 2) | ((3 - c11) << 4) | ((3 - c01) << 6);
              }
            }
            aoM[cell] = ao;
            any = true;
          }
        }
        if (!any) continue;
        const plane = s + (sign > 0 ? 1 : 0);
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const cell = i + nu * j;
            if (col[cell] < 0 || done[cell]) continue;
            const c0 = col[cell];
            const k0 = kind[cell];
            const a0 = aoM[cell];
            let w = 1;
            let h = 1;
            const r0 = (c0 >> 16) & 255;
            const g0 = (c0 >> 8) & 255;
            const b0 = c0 & 255;
            let sr = r0, sg = g0, sb = b0;
            if (a0 === 0xff) {
              let c = cell + 1;
              while (i + w < nu) {
                const cc = col[c];
                if (cc < 0 || done[c] || kind[c] !== k0 || aoM[c] !== 0xff || Math.abs(((cc >> 16) & 255) - r0) > tol || Math.abs(((cc >> 8) & 255) - g0) > tol || Math.abs((cc & 255) - b0) > tol) break;
                sr += (cc >> 16) & 255; sg += (cc >> 8) & 255; sb += cc & 255;
                w++;
                c++;
              }
              let grow = true;
              while (grow && j + h < nv) {
                const row = cell + nu * h;
                for (let t = 0; t < w; t++) {
                  const cc = col[row + t];
                  if (cc < 0 || done[row + t] || kind[row + t] !== k0 || aoM[row + t] !== 0xff || Math.abs(((cc >> 16) & 255) - r0) > tol || Math.abs(((cc >> 8) & 255) - g0) > tol || Math.abs((cc & 255) - b0) > tol) { grow = false; break; }
                }
                if (grow) {
                  for (let t = 0; t < w; t++) {
                    const cc = col[row + t];
                    sr += (cc >> 16) & 255; sg += (cc >> 8) & 255; sb += cc & 255;
                  }
                  h++;
                }
              }
              const nc = w * h;
              sr /= nc; sg /= nc; sb /= nc;
            }
            for (let jj = 0; jj < h; jj++) for (let ii = 0; ii < w; ii++) done[cell + ii + nu * jj] = 1;
            const lr = SRGB_LIN[Math.round(sr)];
            const lg = SRGB_LIN[Math.round(sg)];
            const lb = SRGB_LIN[Math.round(sb)];
            const out = outs[k0];
            const iu = i + w, jv = j + h;
            const A0 = AO_LV[a0 & 3], A1 = AO_LV[(a0 >> 2) & 3], A2 = AO_LV[(a0 >> 4) & 3], A3 = AO_LV[(a0 >> 6) & 3];
            const flip = (a0 & 3) + ((a0 >> 4) & 3) > ((a0 >> 2) & 3) + ((a0 >> 6) & 3);
            const px = (u, v) => (dx * plane + ux * u + vx * v - ox) * size;
            const py = (u, v) => (dy * plane + uy * u + vy * v - oy) * size;
            const pz = (u, v) => (dz * plane + uz * u + vz * v - oz) * size;
            out.quad(
              px(i, j), py(i, j), pz(i, j),
              px(iu, j), py(iu, j), pz(iu, j),
              px(iu, jv), py(iu, jv), pz(iu, jv),
              px(i, jv), py(i, jv), pz(i, jv),
              sdx, sdy, sdz, A0, A1, A2, A3, lr, lg, lb, flip, sign
            );
          }
        }
      }
    }
  }
  return { solid: outs[0].geo(), glow: outs[1].geo(), window: outs[2].geo() };
}
