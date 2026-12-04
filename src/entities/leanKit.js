import * as THREE from 'three';
import { Rig } from './beastKit.js';

/**
 * A lean mesher for beast-kit rigs carved at high resolution. It cuts each part out of the master grid exactly
 * as `Rig.extract` does (the part plus a one voxel collar of its neighbours) and lights it with the same
 * per-vertex ambient occlusion as `VoxelModel.build`, but:
 *   - coplanar faces with the same colour and the same shading are merged into one quad, so a hide painted in
 *     tiles a few voxels wide costs a fraction of the triangles;
 *   - the cut faces deep inside the body, where one part is sawn from the next, are painted one flat shadow
 *     colour and so merge into a handful of quads. They only ever show as the dark inside of a joint.
 * The result has the same shape as `makeKind`'s, so `instantiate` takes it unchanged.
 */
const GLOW = 1 << 25;
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AO_LEVELS = [0.5, 0.68, 0.84, 1.0];
const FLAT = 1 << 26;

/** Cells of the master grid at least `depth` voxels (6-connected) from open air. */
function deepCells(rig, depth) {
  const { sx, sy, sz, data } = rig;
  let cur = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) cur[i] = data[i] ? 1 : 0;
  for (let n = 1; n < depth; n++) {
    const nxt = new Uint8Array(data.length);
    for (let z = 1; z < sz - 1; z++)
      for (let y = 1; y < sy - 1; y++)
        for (let x = 1; x < sx - 1; x++) {
          const i = x + sx * (y + sy * z);
          if (cur[i] && cur[i - 1] && cur[i + 1] && cur[i - sx] && cur[i + sx] && cur[i - sx * sy] && cur[i + sx * sy]) nxt[i] = 1;
        }
    cur = nxt;
  }
  return cur;
}

function toGeometry(d) {
  if (!d.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
  g.setIndex(d.i);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

function extractLean(rig, id, pivot, size, deep, core, inner, keep, softAO, bare, keepOwner) {
  const oi = rig.ids.indexOf(id);
  if (oi < 0) return null;
  const { sx, sy, sz, data, owner, k } = rig;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  const mine = [];
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        if (!data[i] || owner[i] !== oi) continue;
        mine.push(x, y, z);
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (z < z0) z0 = z;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
        if (z > z1) z1 = z;
      }
  if (!mine.length) return null;
  // Local grid with a two voxel rim: one for the collar, one of guaranteed air.
  x0 -= 2; y0 -= 2; z0 -= 2;
  const dim = [x1 - x0 + 3, y1 - y0 + 3, z1 - z0 + 3];
  const [lx, ly] = dim;
  const loc = new Int32Array(dim[0] * dim[1] * dim[2]); // voxel value, 0 = not in this part
  const body = new Uint8Array(loc.length); // 1 = the master grid is filled here, 2 = and deep inside the body
  const L = (x, y, z) => x + lx * (y + ly * z);
  for (let z = 0; z < dim[2]; z++)
    for (let y = 0; y < dim[1]; y++)
      for (let x = 0; x < dim[0]; x++) {
        const gx = x + x0, gy = y + y0, gz = z + z0;
        if (gx < 0 || gy < 0 || gz < 0 || gx >= sx || gy >= sy || gz >= sz) continue;
        const i = gx + sx * (gy + sy * gz);
        if (data[i]) body[L(x, y, z)] = core && core[i] ? 3 : deep[i] ? 2 : 1;
      }
  const reach = bare ? 0 : 1;
  for (let n = 0; n < mine.length; n += 3)
    for (let dz = -reach; dz <= reach; dz++)
      for (let dy = -reach; dy <= reach; dy++)
        for (let dx = -reach; dx <= reach; dx++) {
          const gx = mine[n] + dx, gy = mine[n + 1] + dy, gz = mine[n + 2] + dz;
          if (gx < 0 || gy < 0 || gz < 0 || gx >= sx || gy >= sy || gz >= sz) continue;
          const v = data[gx + sx * (gy + sy * gz)];
          if (v) loc[L(gx - x0, gy - y0, gz - z0)] = v;
        }

  const solidAt = (x, y, z) => {
    const v = loc[L(x, y, z)];
    return v && !(v & GLOW) ? 1 : 0;
  };
  const out = { solid: { p: [], n: [], c: [], i: [] }, glow: { p: [], n: [], c: [], i: [] } };
  const col = new THREE.Color();
  const s = size / k;
  const org = [pivot[0] * k - rig.x0 - x0, pivot[1] * k - rig.y0 - y0, pivot[2] * k - rig.z0 - z0];
  const pos = [0, 0, 0];

  for (const fd of FACES) {
    const a = fd.n.findIndex((v) => v !== 0);
    const ua = fd.u.findIndex((v) => v !== 0);
    const va = fd.v.findIndex((v) => v !== 0);
    const nu = dim[ua];
    const nv = dim[va];
    const keyC = new Int32Array(nu * nv);
    const keyA = new Uint8Array(nu * nv);
    for (let sl = 1; sl < dim[a] - 1; sl++) {
      keyC.fill(0);
      let any = false;
      for (let j = 1; j < nv - 1; j++)
        for (let i = 1; i < nu - 1; i++) {
          pos[a] = sl; pos[ua] = i; pos[va] = j;
          const [x, y, z] = pos;
          const v = loc[L(x, y, z)];
          if (!v) continue;
          const bx = x + fd.n[0], by = y + fd.n[1], bz = z + fd.n[2];
          const nvx = loc[L(bx, by, bz)];
          const isGlow = (v & GLOW) !== 0;
          if (nvx && (isGlow || !(nvx & GLOW))) continue;
          const m = i + nu * j;
          any = true;
          let here = keep || isGlow || nvx || !body[L(bx, by, bz)] ? 0 : body[L(x, y, z)];
          // a face against a part that swings clear (the socket a jaw leaves in the neck) can come into view
          if (here && keepOwner[owner[bx + x0 + sx * (by + y0 + sy * (bz + z0))]]) here = 0;
          if (here === 3) continue;
          if (here === 2) {
            keyC[m] = inner | (1 << 24) | FLAT;
            keyA[m] = 255;
            continue;
          }
          let ao = 255;
          if (!isGlow) {
            ao = 0;
            for (let c = 0; c < 4; c++) {
              const su = CORNERS[c][0], sv = CORNERS[c][1];
              const s1 = solidAt(bx + su * fd.u[0], by + su * fd.u[1], bz + su * fd.u[2]);
              const s2 = solidAt(bx + sv * fd.v[0], by + sv * fd.v[1], bz + sv * fd.v[2]);
              const cc = solidAt(bx + su * fd.u[0] + sv * fd.v[0], by + su * fd.u[1] + sv * fd.v[1], bz + su * fd.u[2] + sv * fd.v[2]);
              let lv = s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
              if (softAO && lv === 2) lv = 3;
              ao |= lv << (c * 2);
            }
          }
          keyC[m] = (v & 0xffffff) | (1 << 24) | (isGlow ? GLOW : 0);
          keyA[m] = ao;
        }
      if (!any) continue;
      for (let j = 1; j < nv - 1; j++)
        for (let i = 1; i < nu - 1; i++) {
          const m = i + nu * j;
          const kc = keyC[m];
          if (!kc) continue;
          const ka = keyA[m];
          const aos = [ka & 3, (ka >> 2) & 3, (ka >> 4) & 3, (ka >> 6) & 3];
          // A run may only grow along an axis the shading does not change along, so the merged quad shades the same.
          const uFree = aos[0] === aos[1] && aos[3] === aos[2];
          const vFree = aos[0] === aos[3] && aos[1] === aos[2];
          let w = 1;
          if (uFree) while (keyC[m + w] === kc && keyA[m + w] === ka) w++;
          let hgt = 1;
          if (vFree && (w === 1 || uFree)) {
            for (;;) {
              const r = m + nu * hgt;
              let ok = true;
              for (let q = 0; q < w; q++) if (keyC[r + q] !== kc || keyA[r + q] !== ka) { ok = false; break; }
              if (!ok) break;
              hgt++;
            }
          }
          for (let q = 0; q < hgt; q++) keyC.fill(0, m + nu * q, m + nu * q + w);
          const isGlow = (kc & GLOW) !== 0;
          const target = isGlow ? out.glow : out.solid;
          col.setRGB(((kc >> 16) & 255) / 255, ((kc >> 8) & 255) / 255, (kc & 255) / 255, THREE.SRGBColorSpace);
          const base = target.p.length / 3;
          for (let c = 0; c < 4; c++) {
            pos[a] = sl + (fd.n[a] > 0 ? 1 : 0);
            pos[ua] = CORNERS[c][0] < 0 ? i : i + w;
            pos[va] = CORNERS[c][1] < 0 ? j : j + hgt;
            target.p.push((pos[0] - org[0]) * s, (pos[1] - org[1]) * s, (pos[2] - org[2]) * s);
            target.n.push(fd.n[0], fd.n[1], fd.n[2]);
            const mul = isGlow ? 1 : AO_LEVELS[aos[c]];
            target.c.push(col.r * mul, col.g * mul, col.b * mul);
          }
          if (aos[0] + aos[2] > aos[1] + aos[3]) target.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else target.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
    }
  }
  return { solid: toGeometry(out.solid), glow: toGeometry(out.glow) };
}

/**
 * `makeKind` for a high-resolution rig. spec: [{ id, parent, pivot }] listed parent first.
 * `innerDepth`: cut faces at least this many voxels inside the body are flattened to `inner`.
 * `cullDepth`: cut faces at least this many voxels inside are left out altogether (0 keeps them all). Safe where
 *   parts turn about the middle of their buried end, so a joint never opens that far.
 * `keep`: ids of parts that swing wide enough to show their cut faces (a jaw); they keep every face and its paint.
 * `bare`: ids of parts cut without the one voxel collar of their neighbours. For parts that pull right away from
 *   each other (a jaw from a skull), where the collar would come away as a skin of the other part's voxels.
 * `softAO`: only creases are shaded, not every one-voxel step, which lets far more faces merge.
 */
export function makeLeanKind(rig, spec, size, { innerDepth = 3, cullDepth = 0, inner = 0x241410, keep = [], bare = [], softAO = false } = {}) {
  const deep = deepCells(rig, innerDepth);
  const core = cullDepth > 0 ? deepCells(rig, cullDepth) : null;
  const keepOwner = rig.ids.map((id) => keep.includes(id));
  const geos = {};
  let tris = 0;
  for (const p of spec) {
    const geo = extractLean(rig, p.id, p.pivot, size, deep, core, inner & 0xffffff, keep.includes(p.id), softAO, bare.includes(p.id), keepOwner);
    geos[p.id] = geo;
    if (geo) for (const kk of ['solid', 'glow']) if (geo[kk]) tris += geo[kk].index.count / 3;
  }
  return { spec, geos, size, tris };
}

/**
 * A Rig that only asks its painters about the skin. Solid shapes are filled all the way through, and at high
 * resolution nearly every voxel of an ellipsoid or capsule is buried where no one will ever see it: those get one
 * flat `core` colour instead of a call to the colour function, which is most of the cost of sculpting.
 * `skin`: how many voxels deep the painters are still asked.
 */
export class LeanRig extends Rig {
  constructor(x0, y0, z0, x1, y1, z1, k = 1, { skin = 5, core = 0x241410 } = {}) {
    super(x0, y0, z0, x1, y1, z1, k);
    this.skin = skin;
    this.core = core;
  }

  ell(c, r, fn, glow = false) {
    if (typeof fn !== 'function') return super.ell(c, r, fn, glow);
    const rmin = this.R(typeof r === 'number' ? r : Math.min(r[0], r[1], r[2])) * this.k;
    const { skin, core } = this;
    return super.ell(c, r, (x, y, z, t, u) => ((1 - u) * rmin > skin ? core : fn(x, y, z, t, u)), glow);
  }

  cap(a, b, ra, rb, fn, squash = [1, 1, 1], glow = false) {
    if (typeof fn !== 'function') return super.cap(a, b, ra, rb, fn, squash, glow);
    const q = Math.min(squash[0], squash[1], squash[2]) * this.k;
    const r0 = this.R(ra) * q;
    const r1 = this.R(rb) * q;
    const { skin, core } = this;
    return super.cap(a, b, ra, rb, (x, y, z, t, u) => ((1 - u) * (r0 + (r1 - r0) * t) > skin ? core : fn(x, y, z, t, u)), squash, glow);
  }
}
