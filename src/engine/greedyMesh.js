import * as THREE from 'three';
import { RIM_REACH, SKIN, stuffOf } from './skins.js';

/**
 * A mesher for voxel models that joins flat, evenly coloured faces into larger ones. A model with broad areas of one
 * tone can then be carved from much smaller voxels for the same drawing cost as a coarse one.
 *
 * A joined face is a piece of something: a plank, a brick, a hoop. Each one is told what it is made of, which way its
 * grain runs, and which of its sides are worn corners or joints with the next piece (skins.js draws all that).
 */

const GLOW_F = 1 << 25;
const WIN_F = 1 << 26;
const SRGB_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const AO_LV = [0.5, 0.68, 0.84, 1.0];
/** Whole pieces are kept shorter than a rim's distance can tell (in metres). */
const LONGEST = 12;
const FAR = 32767;
const rim = (d) => Math.round((Math.min(d, RIM_REACH) / RIM_REACH) * 32767);

/** Stuffs whose grain follows the length of the piece. */
const GRAINED = new Uint8Array(32);
for (const id of [SKIN.WOOD, SKIN.ROUGH, SKIN.STRAW, SKIN.CLOTH, SKIN.BONE, SKIN.ROPE]) GRAINED[id] = 1;

class MeshOut {
  constructor(skins) {
    this.np = 0;
    this.ni = 0;
    this.p = new Float32Array(3072);
    this.n = new Float32Array(3072);
    this.c = new Float32Array(3072);
    this.s = skins ? new Float32Array(3072) : null;
    this.r = skins ? new Int16Array(4096) : null;
    this.i = new Uint32Array(1536);
  }
  /** Room for one more face; its first vertex. */
  room() {
    if ((this.np + 4) * 3 > this.p.length) {
      const grow = (arr, T) => {
        const o = new T(arr.length * 2);
        o.set(arr);
        return o;
      };
      this.p = grow(this.p, Float32Array);
      this.n = grow(this.n, Float32Array);
      this.c = grow(this.c, Float32Array);
      if (this.s) {
        this.s = grow(this.s, Float32Array);
        this.r = grow(this.r, Int16Array);
      }
    }
    if (this.ni + 6 > this.i.length) {
      const o = new Uint32Array(this.i.length * 2);
      o.set(this.i);
      this.i = o;
    }
    return this.np;
  }
  quad(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, nx, ny, nz, c0, c1, c2, c3, r, g, b, flip, sign) {
    this.room();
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
    if (this.s) {
      g.setAttribute('aSkin', new THREE.BufferAttribute(this.s.slice(0, this.np * 3), 3));
      g.setAttribute('aRim', new THREE.BufferAttribute(this.r.slice(0, this.np * 4), 4, true));
    }
    const idx = this.i.slice(0, this.ni);
    g.setIndex(new THREE.BufferAttribute(this.np > 65535 ? idx : new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Every voxel's stuff, and the axis its grain runs along (the longest run of its own piece). */
function readStuff(m, tol) {
  const { sx, sy, sz, data } = m;
  const n = data.length;
  const stuff = new Uint8Array(n);
  let grained = false;
  for (let i = 0; i < n; i++) {
    const v = data[i];
    if (!v || v & GLOW_F) continue;
    stuff[i] = m.skin?.[i] ? m.skin[i] - 1 : stuffOf(v);
    if (GRAINED[stuff[i]]) grained = true;
  }
  const grain = new Uint8Array(n);
  const best = new Uint8Array(n);
  if (!grained) return { stuff, grain, best };
  const step = [1, sx, sx * sy];
  const dims = [sx, sy, sz];
  // Along x and z before y, so that a square piece lies flat; hanging cloth falls first.
  for (const d of [0, 2, 1]) {
    const st = step[d];
    const len = dims[d];
    const a = step[(d + 1) % 3];
    const b = step[(d + 2) % 3];
    const na = dims[(d + 1) % 3];
    const nb = dims[(d + 2) % 3];
    for (let j = 0; j < nb; j++) {
      for (let i = 0; i < na; i++) {
        const base = i * a + j * b;
        let from = 0;
        while (from < len) {
          const k0 = base + from * st;
          const s0 = stuff[k0];
          let to = from + 1;
          if (GRAINED[s0]) {
            const c0 = data[k0];
            while (to < len) {
              const k = base + to * st;
              if (stuff[k] !== s0 || !near(data[k], c0, tol)) break;
              to++;
            }
            let run = Math.min(255, to - from);
            if (s0 === SKIN.CLOTH && d === 1 && run > 2) run = 255;
            for (let t = from; t < to; t++) {
              const k = base + t * st;
              if (run > best[k]) {
                best[k] = run;
                grain[k] = d;
              }
            }
          }
          from = to;
        }
      }
    }
  }
  if (m.grain) for (let i = 0; i < n; i++) if (m.grain[i]) grain[i] = m.grain[i] - 1;
  return { stuff, grain, best };
}

const near = (a, b, tol) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) <= tol && Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) <= tol && Math.abs((a & 255) - (b & 255)) <= tol;
/** Do two pieces that touch differ enough to have a joint between them? */
const joined = (a, b) => near(a, b, 8 + (Math.max((a >> 16) & 255, (a >> 8) & 255, a & 255) >> 4));

/**
 * Face-culled mesher that merges coplanar, similarly coloured faces into larger quads. `skins: false` leaves out what
 * the pieces are made of. `cullBelow` skips the bottom layer's downward faces, `cullGlow` lets glowing voxels hide the
 * faces behind them (see VoxelModel.build).
 */
export function greedyBuild(m, size, ox, oy, oz, tol = 9, { skins = true, cullBelow = false, cullGlow = false } = {}) {
  const sx = m.sx;
  const sy = m.sy;
  const sz = m.sz;
  const data = m.data;
  const outs = [new MeshOut(skins), new MeshOut(false), new MeshOut(false)];
  const { stuff, grain, best } = skins ? readStuff(m, tol) : {};
  const most = Math.max(1, Math.floor(LONGEST / size));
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
  // What lies at each side of a cell in its own plane, two bits a side: nothing to show, a corner, a joint.
  const side = new Uint8Array(mx * mx);
  const make = new Uint8Array(mx * mx);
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
        if (cullBelow && d === 1 && sign < 0 && s === 0) continue;
        let any = false;
        const n = nu * nv;
        col.fill(-1, 0, n);
        done.fill(0, 0, n);
        side.fill(0, 0, n);
        make.fill(0, 0, n);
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
              if (nvx && (isGlow || !(nvx & GLOW_F) || (cullGlow && !(nvx & WIN_F)))) continue;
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
            if (skins && !isGlow) make[cell] = stuff[x + sx * (y + sy * z)] | (grain[x + sx * (y + sy * z)] << 5);
            any = true;
          }
        }
        if (!any) continue;
        const plane = s + (sign > 0 ? 1 : 0);
        if (skins) {
          for (let j = 0, cell = 0; j < nv; j++) {
            for (let i = 0; i < nu; i++, cell++) {
              if (col[cell] < 0 || kind[cell]) continue;
              let q = 0;
              for (let t = 0; t < 4; t++) {
                const i2 = i + (t === 0 ? -1 : t === 1 ? 1 : 0);
                const j2 = j + (t === 2 ? -1 : t === 3 ? 1 : 0);
                const inside = i2 >= 0 && j2 >= 0 && i2 < nu && j2 < nv;
                const c2 = inside ? cell + (i2 - i) + (j2 - j) * nu : -1;
                if (c2 >= 0 && col[c2] >= 0) {
                  if (!kind[c2] && ((make[c2] & 31) !== (make[cell] & 31) || !joined(col[cell], col[c2]))) q |= 2 << (t * 2);
                } else if (c2 >= 0 && data[dx * s + ux * i2 + vx * j2 + sx * (dy * s + uy * i2 + vy * j2 + sy * (dz * s + uz * i2 + vz * j2))]) {
                  continue;
                } else if (uy * i2 + vy * j2 >= 0 || d === 1) q |= 1 << (t * 2);
              }
              side[cell] = q;
            }
          }
        }
        // May a cell be joined to the next: shaded evenly along the way, nothing between them, and the same rims beside.
        const alongU = (c) => aoM[c] === 0xff || (((aoM[c] ^ (aoM[c] >> 2)) & 3) === 0 && (((aoM[c] >> 4) ^ (aoM[c] >> 6)) & 3) === 0);
        const alongV = (c) => aoM[c] === 0xff || (((aoM[c] ^ (aoM[c] >> 6)) & 3) === 0 && (((aoM[c] >> 2) ^ (aoM[c] >> 4)) & 3) === 0);
        const like = (c, c0, a0, k0, k1) => {
          const cc = col[c];
          return cc >= 0 && !done[c] && kind[c] === k0 && aoM[c] === a0 && make[c] === k1 && near(cc, c0, tol);
        };
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const cell = i + nu * j;
            if (col[cell] < 0 || done[cell]) continue;
            const c0 = col[cell];
            const k0 = kind[cell];
            const a0 = aoM[cell];
            const m0 = make[cell];
            let w = 1;
            let h = 1;
            let sr = (c0 >> 16) & 255, sg = (c0 >> 8) & 255, sb = c0 & 255;
            if (alongU(cell)) {
              // Sides across the way must be bare between two cells; the sides along it the same for both.
              while (i + w < nu && w < most) {
                const c = cell + w;
                if (!like(c, c0, a0, k0, m0) || side[c - 1] & 12 || side[c] & 3 || (side[c] ^ side[cell]) & 0xf0) break;
                sr += (col[c] >> 16) & 255; sg += (col[c] >> 8) & 255; sb += col[c] & 255;
                w++;
              }
            }
            if (alongV(cell)) {
              let grow = true;
              while (grow && j + h < nv && h < most) {
                const row = cell + nu * h;
                const last = row + w - 1;
                if ((side[row] ^ side[cell]) & 3 || (side[last] ^ side[cell + w - 1]) & 12) break;
                for (let t = 0; t < w; t++) {
                  const c = row + t;
                  if (!like(c, c0, a0, k0, m0) || side[c - nu] & 0xc0 || side[c] & 0x30 || (side[c] ^ side[row]) & 0xc0) { grow = false; break; }
                  if (t && (side[c - 1] & 12 || side[c] & 3)) { grow = false; break; }
                }
                if (grow) {
                  for (let t = 0; t < w; t++) {
                    const cc = col[row + t];
                    sr += (cc >> 16) & 255; sg += (cc >> 8) & 255; sb += cc & 255;
                  }
                  h++;
                }
              }
            }
            const nc = w * h;
            for (let jj = 0; jj < h; jj++) for (let ii = 0; ii < w; ii++) done[cell + ii + nu * jj] = 1;
            const lr = SRGB_LIN[Math.round(sr / nc)];
            const lg = SRGB_LIN[Math.round(sg / nc)];
            const lb = SRGB_LIN[Math.round(sb / nc)];
            const out = outs[k0];
            const iu = i + w, jv = j + h;
            const A0 = AO_LV[a0 & 3], A1 = AO_LV[(a0 >> 2) & 3], A2 = AO_LV[(a0 >> 4) & 3], A3 = AO_LV[(a0 >> 6) & 3];
            const flip = (a0 & 3) + ((a0 >> 4) & 3) > ((a0 >> 2) & 3) + ((a0 >> 6) & 3);
            const px = (u, v) => (dx * plane + ux * u + vx * v - ox) * size;
            const py = (u, v) => (dy * plane + uy * u + vy * v - oy) * size;
            const pz = (u, v) => (dz * plane + uz * u + vz * v - oz) * size;
            if (out.s) {
              const at = out.room();
              let id = m0 & 31;
              let g = m0 >> 5;
              // A face across the grain shows sawn ends where the piece is a good deal longer than it is thick; a stout
              // block is boarded over instead.
              if (GRAINED[id] && g === d) {
                const x = dx * s + ux * i + vx * j, y = dy * s + uy * i + vy * j, z2 = dz * s + uz * i + vz * j;
                if ((id === SKIN.WOOD || id === SKIN.ROUGH) && best[x + sx * (y + sy * z2)] >= 2.4 * Math.max(w, h)) id = SKIN.END;
                else g = h > w || (h === w && va !== 1) ? va : ua;
              }
              // Each piece is cut from its own part of the sheet.
              const luck = Math.imul((c0 & 0xfcfcfc) ^ (id * 0x9e37), 0x9e3779b1);
              const ou = ((luck >>> 8) & 255) / 64;
              const ov = ((luck >>> 16) & 255) / 64;
              const swap = GRAINED[id] ? g === va : ua === 1;
              const S = out.s;
              const R = out.r;
              const a = side[cell];
              const z = side[cell + (w - 1) + nu * (h - 1)];
              const kinds = [a & 3, (z >> 2) & 3, (a >> 4) & 3, (z >> 6) & 3];
              const W = w * size;
              const H = h * size;
              for (let k = 0; k < 4; k++) {
                const eu = k === 1 || k === 2 ? 1 : 0;
                const ev = k > 1 ? 1 : 0;
                const pu = (i + eu * w) * size;
                const pv = (j + ev * h) * size;
                S[(at + k) * 3] = (swap ? pv : pu) + ou;
                S[(at + k) * 3 + 1] = (swap ? pu : pv) + ov;
                S[(at + k) * 3 + 2] = id;
                const away = [eu * W, (1 - eu) * W, ev * H, (1 - ev) * H];
                for (let t = 0; t < 4; t++) R[(at + k) * 4 + t] = kinds[t] === 0 ? FAR : kinds[t] === 1 ? rim(away[t]) : -2 - rim(away[t]);
              }
            }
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
