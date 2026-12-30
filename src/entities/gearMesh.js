import * as THREE from 'three';
import { VoxelModel, VOXEL_GLOW, hash3, shade } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';

/**
 * How the fine-grained sculpts of forgeKit.js are drawn, in two steps:
 *
 *  1. `finishGear` paints what is finer than the sculpt: seams where two materials meet, brushed steel, wood grain.
 *  2. `gearGeometry` meshes it with normals taken from the shape around each corner instead of from the cube face, so
 *     a bevel or a round haft takes the light as one surface, with hollows darkened and edges brightened.
 *
 * Metal also carries a `shine` for `gearMaterial`, which gives it a glint that moves as the weapon does.
 */

/** Set on a voxel (with `VoxelModel.data`) that is metal whatever its colour, so a red or green steel shines too. */
export const METAL_BIT = 1 << 28;
const GLOW = VOXEL_GLOW;
const WIN = 1 << 26;

/** 2 metal (marked, or grey and bright), 1 wood or leather (warm and dull), 0 anything else. */
function material(v) {
  if (v & METAL_BIT) return 2;
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  if (sat < 0.24 && mx > 84) return 2;
  if (sat >= 0.24 && r >= g && g >= b && mx < 178) return 1;
  return 0;
}
const sum = (v) => ((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255);
const far = (a, b) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255)) > 96;

/**
 * Empty voxels all round a model being meshed, so that looking four away from any voxel never runs off the grid.
 */
const PAD = 4;

/** Paints the finest layer of a padded model in place: seams, brushed metal, grain. */
function finishGear(R, rows, seed = 0, strokes = true) {
  const { sx, sy, sz, data } = R;
  const src = data.slice();
  const around = [1, -1, sx, -sx, sx * sy, -sx * sy];
  const axis = sz >= sx && sz >= sy ? 2 : sy >= sx ? 1 : 0;
  for (let z = PAD; z < sz - PAD; z++)
    for (let y = PAD; y < sy - PAD; y++)
      for (let r = y + sy * z, x = rows.lo[r], i = x + sx * r; x <= rows.hi[r]; x++, i++) {
        const v = src[i];
        if (!v || v & GLOW) continue;
        let open = false, seam = false;
        for (const step of around) {
          const q = src[i + step];
          if (!q) open = true;
          else if (!seam && !(q & GLOW) && far(v, q) && sum(v) <= sum(q)) seam = true;
        }
        if (!open) continue;
        const kind = material(v);
        const a = (axis === 0 ? x : axis === 1 ? y : z) - PAD, u = (axis === 0 ? y : x) - PAD, w = (axis === 2 ? y : z) - PAD;
        let f = seam ? 0.8 : 1;
        // Long strokes, so that neighbours share a tone and mesh into one face.
        if (!strokes) /* the sculpt has its own */;
        else if (kind === 2) f *= 1 + (hash3(u >> 1, w >> 1, a >> 4, seed + 71) - 0.5) * 0.06;
        else if (kind === 1) f *= (1 + (hash3(u, w, a >> 4, seed + 75) - 0.5) * 0.14) * (hash3(u, w, 0, seed + 77) > 0.86 ? 0.9 : 1);
        if (f !== 1) data[i] = (v & ~0xffffff) | shade(v & 0xffffff, f);
      }
  return R;
}

const AXES = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const SHINE = [0.16, 0.04, 1];
const Q = 31;
/** Keys of faces whose shading changes across them lie above this. */
const SLOPED = 3 * 16777216;
/** How far, in voxels, a corner may slide onto the smooth surface, and in how many steps. */
const SLIDE = 0.7, NOTCH = 7;
/** How finely the way a weapon's corner faces is told apart, and how steep its softened volume is at a flat face. */
const BEARINGS = 15, STEEP = 0.26;
/** How full the first voxel under a flat face is once softened, and how far in to look for one at least as full. */
const SKIN = 0.643, DEEP = [0.6, 1.2, 2.2, 3.4];
/** Hides the hairline between two faces that meet along a third: each is drawn this much (in voxels) past its edge. */
const LAP = 0.012;

/** Weights round a corner in one plane, [u, v, weight, and its slope along u and v], for the outline of a thin edge. */
const REACH = 4;
const RIM = (() => {
  const out = [];
  let n = 0;
  for (let v = -REACH; v < REACH; v++) for (let u = -REACH; u < REACH; u++) { const a = u + 0.5, b = v + 0.5, w = Math.exp(-(a * a + b * b) / (REACH * 2)); out.push([u, v, w, (a * w) / REACH, (b * w) / REACH]); n += w; }
  return out.map(([u, v, ...w]) => [u, v, ...w.map((q) => q / n)]);
})();

/** The filled part of a padded model blurred over a few voxels each way: 1 deep inside, 0 far outside, half at a face. */
function soften({ sx, sy, sz, data }, { lo, hi }) {
  let a = new Float32Array(data.length), b = new Float32Array(data.length);
  const rows = sy * sz;
  for (let r = 0; r < rows; r++) for (let i = r * sx + lo[r], end = r * sx + hi[r]; i <= end; i++) if (data[i]) a[i] = 1;
  // Each way in turn, as far as the blur has reached: three more along the row, then into the three rows either side.
  let from = lo, to = hi;
  for (const [step, by] of [[1, 0], [sx, 1], [sx * sy, sy]]) {
    const f = new Int16Array(rows).fill(sx), t = new Int16Array(rows).fill(-1);
    for (let r = 0; r < rows; r++) {
      if (to[r] < 0) continue;
      if (!by) { f[r] = from[r] - 3; t[r] = to[r] + 3; continue; }
      for (let k = -3; k <= 3; k++) { const q = r + k * by; if (from[r] < f[q]) f[q] = from[r]; if (to[r] > t[q]) t[q] = to[r]; }
    }
    const two = step * 2, three = step * 3;
    for (let r = 0; r < rows; r++)
      for (let i = r * sx + f[r], end = r * sx + t[r]; i <= end; i++) b[i] = a[i] * 0.2860 + (a[i - step] + a[i + step]) * 0.2266 + (a[i - two] + a[i + two]) * 0.1060 + (a[i - three] + a[i + three]) * 0.0244;
    from = f; to = t;
    [a, b] = [b, a];
  }
  return a;
}

/** The first and last filled voxel of every row along x: nearly all of the box round a weapon is empty. */
function rowsOf({ sx, sy, sz, data }) {
  const rows = sy * sz, lo = new Int16Array(rows).fill(sx), hi = new Int16Array(rows).fill(-1);
  for (let r = 0, i = 0; r < rows; r++) for (let x = 0; x < sx; x++, i++) if (data[i]) { if (hi[r] < 0) lo[r] = x; hi[r] = x; }
  return { lo, hi };
}

/** What each step of a colour is in light. */
const LIT = Float64Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

/** Room for `faces` separate faces; filled from the front. */
const buffers = (faces, held) => ({ quads: 0, p: new Float32Array(faces * 12), n: new Float32Array(faces * 12), c: new Float32Array(faces * 12), s: new Float32Array(faces * 4), f: held ? new Uint8Array(faces * 16) : null, i: new Uint32Array(faces * 6) });

function toGeometry(d, shiny) {
  if (!d.quads) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.p.slice(0, d.quads * 12), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.n.slice(0, d.quads * 12), 3));
  g.setAttribute('color', new THREE.BufferAttribute(d.c.slice(0, d.quads * 12), 3));
  if (shiny) g.setAttribute('shine', new THREE.BufferAttribute(d.s.slice(0, d.quads * 4), 1));
  if (shiny && d.f) g.setAttribute('stuff', new THREE.BufferAttribute(d.f.slice(0, d.quads * 16), 4, true));
  g.setIndex(new THREE.BufferAttribute(d.i.slice(0, d.quads * 6), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * Meshes a padded model: { solid, glow }, either may be null. Origin (ox, oy, oz) in voxels becomes (0, 0, 0).
 * Neighbouring faces of one tone on one flat surface are drawn as one, and so is a run of them along a fold or a barrel.
 *
 * `held` is for weapons: every corner slides onto the smooth surface that the voxels around it describe, so a bevel or
 * a curved edge is drawn as a line and not as stairs, and each face carries what it is made of (`stuff`, see STUFF).
 */
function gearGeometry(model, rows, size, ox, oy, oz, facets = Q, held = false) {
  const { sx, sy, sz, data } = model;
  const dims = [sx, sy, sz];
  const org = [ox, oy, oz];
  const step = [1, sx, sx * sy];
  const open = (nb, glow) => !nb || (!glow && (nb & WIN) !== 0);
  // Where each of the six ways of looking at the model has faces: least and most v in every slice, least and most u in every line of it.
  const spans = AXES.map(([an]) => new Int16Array(dims[an] * 2).fill(-1));
  const edges = AXES.map(([an, , av]) => new Int16Array(dims[an] * dims[av] * 2).fill(-1));
  const ahead = AXES.map(([an, , , sign]) => sign * step[an]);
  const faces = [0, 0];
  for (let z = PAD; z < sz - PAD; z++)
    for (let y = PAD; y < sy - PAD; y++)
      for (let r = y + sy * z, x = rows.lo[r], i = x + sx * r; x <= rows.hi[r]; x++, i++) {
        const val = data[i];
        if (!val) continue;
        const glow = (val & GLOW) !== 0;
        for (let d = 0; d < 6; d++) {
          const nb = data[i + ahead[d]];
          if (nb && (glow || !(nb & WIN))) continue;
          faces[glow ? 1 : 0]++;
          const [an, au, av] = AXES[d];
          const s = an === 0 ? x : an === 1 ? y : z, u = au === 0 ? x : au === 1 ? y : z, v = av === 0 ? x : av === 1 ? y : z;
          const r = spans[d], e = edges[d], o = (s * dims[av] + v) * 2;
          if (e[o + 1] < 0) { e[o] = e[o + 1] = u; } else if (u < e[o]) e[o] = u; else if (u > e[o + 1]) e[o + 1] = u;
          if (r[s * 2 + 1] < 0) r[s * 2] = r[s * 2 + 1] = v; else if (v < r[s * 2]) r[s * 2] = v; else if (v > r[s * 2 + 1]) r[s * 2 + 1] = v;
        }
      }
  const out = { solid: buffers(faces[0], held), glow: buffers(faces[1], false) };
  // What the surface does around a grid corner: its normal (5 bits and a sign each) and how hollow it lies (0 to 7).
  // Nearer voxels count for more, so fine parts keep their own shape.
  const near = [];
  for (let k = -2; k < 2; k++) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) near.push([i + sx * (j + sy * k), i + 0.5, j + 0.5, k + 0.5, 1 / (Math.abs(i + 0.5) + Math.abs(j + 0.5) + Math.abs(k + 0.5))]);
  const corners = new Int32Array(data.length);
  const soft = held ? soften(model, rows) : null;
  // A weapon with a great many faces is told off in rounder numbers, so that more of them run together.
  const busy = Math.max(0, Math.min(1, (faces[0] - 42000) / 30000));
  const bearings = Math.round(BEARINGS - busy * 9), notches = Math.round(NOTCH - busy * 4);
  /** Whether what touches a corner is no more than two voxels thick along `t`. */
  const sheer = (id, t, u, v) => {
    for (const o of [id, id - u, id - v, id - u - v]) if ((data[o] || data[o - t]) && (data[o + t] && data[o] || data[o - t] && data[o - t * 2])) return 0;
    return 1;
  };
  /** The same for a weapon, read from its softened volume, with how far the corner slides each way: 5 bits a direction, 3 for the hollow, 4 a slide. */
  const heldCorner = (id) => {
    const X = sx, Z = sx * sy;
    const a = soft[id - 1 - X - Z], b = soft[id - X - Z], c = soft[id - 1 - Z], d = soft[id - Z], e = soft[id - 1 - X], f = soft[id - X], h = soft[id - 1], k = soft[id];
    const gx = (a + c + e + h - b - d - f - k) / 4, gy = (a + b + e + f - c - d - h - k) / 4, gz = (a + b + c + d - e - f - h - k) / 4;
    const fill = (a + b + c + d + e + f + h + k) / 8;
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const nx = gx / l, ny = gy / l, nz = gz / l;
    // On a flat face half of what is round a corner is filled. Less, and it stands out from the surface; more, and it lies in.
    // A string or a spark never fills as far as something solid does: it is held to its own middle, or it would wear away.
    let top = 0;
    for (const k of DEEP) top = Math.max(top, soft[id + Math.floor(-nx * k) + X * Math.floor(-ny * k) + Z * Math.floor(-nz * k)]);
    const slide = (fill - 0.5 * Math.min(1, top / SKIN)) / Math.max(l, STEEP);
    let dx = slide * nx, dy = slide * ny, dz = slide * nz;
    // Something a voxel or two thick keeps its body. A sheet, such as the edge of a blade, has only its outline smoothed.
    const tx = sheer(id, 1, X, Z), ty = sheer(id, X, 1, Z), tz = sheer(id, Z, 1, X);
    if (tx + ty + tz === 1) {
      const T = tx ? 1 : ty ? X : Z, U = tx ? X : 1, V = tz ? X : Z;
      let f = 0, fu = 0, fv = 0;
      for (const [u, v, w, wu, wv] of RIM) {
        const o = id + u * U + v * V;
        if (!data[o] && !data[o - T]) continue;
        f += w; fu += wu; fv += wv;
      }
      const g2 = Math.sqrt(fu * fu + fv * fv);
      const by = (f - 0.5) / Math.max(g2, STEEP) / (g2 || 1);
      const du = -fu * by, dv = -fv * by;
      if (tx) { dx *= 0.4; dy = du; dz = dv; } else if (ty) { dy *= 0.4; dx = du; dz = dv; } else { dz *= 0.4; dx = du; dy = dv; }
    } else if (tx + ty + tz) { dx *= 0.4; dy *= 0.4; dz *= 0.4; }
    const go = (v) => Math.round(Math.round((Math.max(-SLIDE, Math.min(SLIDE, v)) / SLIDE) * notches) * (NOTCH / notches)) + NOTCH;
    const pack = (v) => Math.round(Math.round(v * bearings) * (BEARINGS / bearings)) + BEARINGS;
    const hollow = Math.max(0, Math.min(7, Math.round(3 + (fill - 0.5) * 11)));
    return 1 + pack(nx) + 32 * pack(ny) + 1024 * pack(nz) + 32768 * hollow + 262144 * (go(dx) + 16 * go(dy) + 256 * go(dz));
  };
  const corner = (id) => {
    if (corners[id]) return corners[id];
    if (held) return (corners[id] = heldCorner(id));
    let nx = 0, ny = 0, nz = 0, n = 0;
    for (const q of near) {
      if (!data[id + q[0]]) continue;
      const w = q[4];
      n += w;
      nx -= q[1] * w; ny -= q[2] * w; nz -= q[3] * w;
    }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const hollow = Math.max(0, Math.min(7, Math.round(3 + (n / FULL - 0.5) * 11)));
    const pack = (v) => Math.round((Math.round((v / l) * facets) / facets) * Q) + Q;
    return (corners[id] = 1 + pack(nx) + 64 * pack(ny) + 4096 * pack(nz) + 262144 * hollow);
  };
  // A weapon never reaches past its own sculpt: hands, trails and sheaths are measured from its ends.
  const box = [0, 1, 2].map((a) => { let lo = dims[a], hi = 0; for (let i = 0; i < dims[a]; i++) if (AXES.some(([an], d) => an === a && spans[d][i * 2] >= 0)) { lo = Math.min(lo, i); hi = i + 1; } return [lo, hi]; });
  // Grain runs along the longest way: a bow is sculpted upright (y), everything else along z.
  const run = sy > sz ? ALONG_Y : 255;
  const p = [0, 0, 0], n = [0, 0, 0], g = [0, 0, 0], cave = [0, 0, 0, 0];
  // Every face is taken back out of `keys` as it is drawn, so one sheet of them serves all six ways.
  const sheet = Math.max(sx * sy, sx * sz, sy * sz);
  const keys = new Float64Array(sheet), quad = new Int32Array(sheet * 4);
  AXES.forEach(([an, au, av, sign], d) => {
    const nu = dims[au], nv = dims[av], du = step[au], dv = step[av], face = sign > 0 ? 1 : 0;
    for (let s = 0; s < dims[an]; s++) {
      const v0 = spans[d][s * 2], v1 = spans[d][s * 2 + 1], e = edges[d];
      if (v0 < 0) continue;
      const slice = s * step[an];
      for (let v = v0; v <= v1; v++)
        for (let o = (s * nv + v) * 2, u = Math.max(0, e[o]), end = e[o + 1]; u <= end; u++) {
          const i = slice + u * du + v * dv;
          const val = data[i];
          if (!val) continue;
          const glow = (val & GLOW) !== 0;
          if (!open(data[i + sign * step[an]], glow)) continue;
          const f = u + nu * v, q = f * 4;
          let flat = true;
          if (!glow || held) {
            const c = i + face * step[an];
            quad[q] = corner(c); quad[q + 1] = corner(c + du); quad[q + 2] = corner(c + du + dv); quad[q + 3] = corner(c + dv);
            flat = quad[q] === quad[q + 1] && quad[q] === quad[q + 2] && quad[q] === quad[q + 3];
          }
          // A face with a slope across it joins its neighbours only along the slope's own contour (see `run`).
          keys[f] = 1 + (val & 0xffffff) + (glow ? (flat ? 1 : 4) : flat ? 2 : 3) * 16777216;
        }
      for (let v = v0; v <= v1; v++)
        for (let o = (s * nv + v) * 2, u = Math.max(0, e[o]), end = e[o + 1]; u <= end; u++) {
          const f = u + nu * v;
          const key = keys[f];
          if (!key) continue;
          const val = data[slice + u * du + v * dv];
          const glow = (val & GLOW) !== 0;
          const q0 = quad[f * 4];
          const same = (o) => keys[o] === key && ((glow && !held) || quad[o * 4] === q0);
          let w = 1, h = 1;
          if (key > SLOPED) {
            const q = f * 4, a = quad[q], b = quad[q + 1], c = quad[q + 2], e = quad[q + 3];
            // Along u its two edges look the same, or along v: a fold of cloth, the side of a barrel. One face draws the run.
            const run = (o) => keys[o] === key && quad[o * 4] === a && quad[o * 4 + 1] === b && quad[o * 4 + 2] === c && quad[o * 4 + 3] === e;
            if (a === b && e === c) while (u + w < nu && run(f + w)) w++;
            else if (a === e && b === c) while (v + h < nv && run(f + nu * h)) h++;
          } else {
            while (u + w < nu && same(f + w)) w++;
            grow: while (v + h < nv) {
              for (let k = 0; k < w; k++) if (!same(f + k + nu * h)) break grow;
              h++;
            }
          }
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) keys[f + x + nu * y] = 0;
          const t = glow ? out.glow : out.solid;
          const base = t.quads * 4;
          const red = LIT[(val >> 16) & 255], green = LIT[(val >> 8) & 255], blue = LIT[val & 255];
          const shine = SHINE[material(val)];
          const what = held && !glow ? stuffOf(val) : 0;
          for (let k = 0; k < 4; k++) {
            p[an] = s + face; p[au] = u + CORNERS[k][0] * w; p[av] = v + CORNERS[k][1] * h;
            let m = 1;
            n[0] = n[1] = n[2] = 0;
            n[an] = sign;
            cave[k] = 0;
            if (!glow || held) {
              const c = quad[f * 4 + k] - 1;
              if (held) {
                cave[k] = (c >> 15) & 7;
                g[0] = (c & 31) / BEARINGS - 1; g[1] = ((c >> 5) & 31) / BEARINGS - 1; g[2] = ((c >> 10) & 31) / BEARINGS - 1;
                for (let a = 0; a < 3; a++) p[a] = Math.max(box[a][0], Math.min(box[a][1], p[a] + ((((c >> (18 + a * 4)) & 15) - NOTCH) / NOTCH) * SLIDE));
              } else {
                cave[k] = (c >> 18) & 7;
                g[0] = (c & 63) / Q - 1; g[1] = ((c >> 6) & 63) / Q - 1; g[2] = ((c >> 12) & 63) / Q - 1;
              }
              m = glow ? 1 : HOLLOW[cave[k]];
              const facing = held ? HELD_FACE : FACE;
              for (let a = 0; a < 3; a++) n[a] = n[a] * facing + g[a] * (1 - facing);
              const l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
              for (let a = 0; a < 3; a++) n[a] /= l;
            }
            const at = (base + k) * 3;
            for (let a = 0; a < 3; a++) { t.p[at + a] = (p[a] - org[a]) * size; t.n[at + a] = n[a]; }
            t.c[at] = red * m; t.c[at + 1] = green * m; t.c[at + 2] = blue * m;
            if (held) { p[au] += CORNERS[k][0] ? LAP : -LAP; p[av] += CORNERS[k][1] ? LAP : -LAP; for (let a = 0; a < 3; a++) t.p[at + a] = (p[a] - org[a]) * size; }
            t.s[base + k] = shine * Math.min(1, m);
            if (t.f) {
              const o = (base + k) * 4;
              t.f[o + what] = run;
              // An edge worn bright: how far this corner stands out.
              t.f[o + 3] = Math.round(Math.max(0, (3 - cave[k]) / 3) * 255);
            }
          }
          // Split the face along the lighter diagonal.
          t.i.set(cave[0] + cave[2] <= cave[1] + cave[3] ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base + 1, base + 2, base + 3, base + 1, base + 3, base], t.quads * 6);
          t.quads++;
        }
    }
  });
  return { solid: toGeometry(out.solid, true), glow: toGeometry(out.glow, false) };
}
/** How much of a corner's normal stays with its cube face, so the model still reads as carved in blocks. */
const FACE = 0.3;
/** Light in a corner, from the sharpest edge to the deepest hollow. */
const HOLLOW = [1.24, 1.16, 1.06, 1, 0.86, 0.72, 0.58, 0.5];
const FULL = (() => {
  let n = 0;
  for (let k = -2; k < 2; k++) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) n += 1 / (Math.abs(i + 0.5) + Math.abs(j + 0.5) + Math.abs(k + 0.5));
  return n;
})();
/** The same share for a weapon, whose corners lie on the smooth surface already. */
const HELD_FACE = 0.1;
/** `stuff` of a face: [metal, wood or leather, horn or stone, wear]. One of the first three is set: 1, or this if its grain runs along y. */
const ALONG_Y = 178;
/** What a face of a weapon is made of: 0 metal, 1 wood or leather, 2 horn, bone or stone. Glow has none. */
const stuffOf = (v) => {
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const kind = material(v);
  if (kind === 2) return !(v & METAL_BIT) && r - b > 16 && r >= g && g >= b ? 2 : 0;
  return kind === 1 ? 1 : 2;
};

/**
 * What the surface of a weapon is like closer than its voxels: brushed and scratched steel, the fibres of wood and the
 * pores of leather, the bands of horn. Worked out where it is drawn, from the place on the weapon, and only where the
 * eye is near enough to see it, so it costs nothing across a field.
 */
const GRAIN_GLSL = `
varying float vShine;
varying vec3 vGear;
varying vec4 vStuff;
float gearHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gearNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gearHash(i), gearHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gearHash(i + vec3(0.0, 1.0, 0.0)), gearHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(gearHash(i + vec3(0.0, 0.0, 1.0)), gearHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gearHash(i + vec3(0.0, 1.0, 1.0)), gearHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
/** How much of a grain this fine is drawn: none once two of its marks share a pixel. */
float gearSee(float px, float fine) { return 1.0 - smoothstep(0.28, 0.75, px * fine); }
/** Tone (x) and height (y) of the surface at p, metres from the grip with the grain along z; px is the size of a pixel. */
vec2 gearGrain(vec3 p, vec3 kind, float px) {
  vec2 o = vec2(0.0);
  float near = gearSee(px, 760.0), mid = gearSee(px, 240.0);
  if (mid <= 0.0) return o;
  if (kind.x > 0.0) {
    float brush = near > 0.0 ? gearNoise(vec3(p.xy * 760.0, p.z * 38.0)) - 0.5 : 0.0;
    float streak = gearNoise(vec3(p.xy * 240.0, p.z * 14.0)) - 0.5;
    float cut = gearNoise(vec3(p.x * 230.0 + p.z * 150.0, p.y * 200.0, p.z * 30.0 - p.x * 26.0));
    float scratch = smoothstep(0.76, 0.84, cut) * smoothstep(0.94, 0.85, cut);
    o += kind.x * vec2(brush * 0.16 * near + (streak * 0.20 + scratch * 0.16) * mid, brush * 0.35 * near - scratch * 0.45 * mid);
  }
  if (kind.y > 0.0) {
    float fibre = near > 0.0 ? gearNoise(vec3(p.xy * 760.0, p.z * 60.0)) - 0.5 : 0.0;
    float ring = gearNoise(vec3(p.xy * 240.0, p.z * 20.0)) - 0.5;
    float pore = gearNoise(p * vec3(330.0, 330.0, 240.0)) - 0.5;
    o += kind.y * vec2(fibre * 0.30 * near + (ring * 0.30 + pore * 0.12) * mid, fibre * 0.7 * near + (ring * 0.6 + pore * 0.5) * mid);
  }
  if (kind.z > 0.0) {
    float fleck = near > 0.0 ? gearNoise(p * vec3(620.0, 620.0, 240.0)) - 0.5 : 0.0;
    float cloud = gearNoise(p * vec3(170.0, 170.0, 60.0)) - 0.5;
    o += kind.z * vec2(fleck * 0.18 * near + cloud * 0.20 * mid, fleck * 0.6 * near + cloud * 0.5 * mid);
  }
  return o;
}
`;

/**
 * The toon material of the game with a glint on metal: a tight highlight from the sun and a soft one along edges turned
 * away from the eye. A mesh without the `shine` attribute draws as plain toon. One with `stuff` too (a weapon in the
 * hand) has the grain of what it is made of, edges worn bright, and metal that mirrors the sky and the ground.
 */
export function gearMaterial(opts = {}) {
  const m = toonMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float shine;\nattribute vec4 stuff;\nvarying float vShine;\nvarying vec3 vGear;\nvarying vec4 vStuff;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;\nvStuff = stuff;\nvGear = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${GRAIN_GLSL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 gearKind = step(vec3(0.2), vStuff.xyz);
float gearHeld = max(gearKind.x, max(gearKind.y, gearKind.z));
if (gearHeld > 0.0) {
  float gearPx = max(length(dFdx(vGear)), length(dFdy(vGear)));
  vec3 gearWear = vec3(1.0) + gearKind.x * vStuff.w * vec3(0.20, 0.20, 0.22);
  if (gearPx < 0.0032) {
    vec3 gearAt = max(vStuff.x, max(vStuff.y, vStuff.z)) < 0.85 ? vGear.xzy : vGear;
    vec2 grain = gearGrain(gearAt, gearKind, gearPx);
    diffuseColor.rgb *= 1.0 + grain.x;
    vec3 gearX = dFdx(-vViewPosition), gearY = dFdy(-vViewPosition);
    vec3 gearR1 = cross(gearY, normal), gearR2 = cross(normal, gearX);
    float gearDet = dot(gearX, gearR1);
    vec3 gearSlope = sign(gearDet) * (dFdx(grain.y) * gearR1 + dFdy(grain.y) * gearR2) * 0.0006 * smoothstep(0.2, 0.7, normal.z);
    normal = normalize(abs(gearDet) * normal - gearSlope + vec3(0.0, 0.0, 1e-12));
  }
  diffuseColor.rgb *= gearWear;
}`)
      .replace('#include <opaque_fragment>', `{
  vec3 gearN = normalize(vNormal), gearV = normalize(vViewPosition);
  if (gearHeld > 0.0) gearN = normal;
  float rim = pow(clamp(1.0 - dot(gearN, gearV), 0.0, 1.0), 3.0);
  vec3 gearR = reflect(-gearV, gearN);
  // What a polished face mirrors: pale sky above, dark ground below, seen in the camera's own frame.
  float sky = smoothstep(-0.25, 0.75, gearR.y);
  vec3 glint = reflectedLight.indirectDiffuse * (sky * 0.75 + rim * 0.9 - 0.18);
  float gloss = vShine;
  if (gearHeld > 0.0) {
    // Steel mirrors a bright band of sky over a dark skyline, and takes it in its own colour; horn has a dull polish.
    // No blade is quite flat: it wavers a little along its length, so the light runs up it as it turns.
    if (gearKind.x > 0.0) {
      vec3 gearAt = vStuff.x < 0.85 ? vGear.xzy : vGear;
      float wave = gearNoise(vec3(gearAt.xy * 34.0, gearAt.z * 9.0)) - 0.5;
      gearR = normalize(gearR + vec3(0.10, 0.95, 0.0) * wave);
      outgoingLight *= 0.74 + 0.26 * (1.0 - vShine);
    }
    float line = smoothstep(-0.2, 0.14, gearR.y), high = smoothstep(0.14, 0.9, gearR.y);
    float mirror = mix(-0.55, 1.75, line) - high * 1.2 + 1.1 * smoothstep(0.84, 0.97, dot(gearR, vec3(-0.42, 0.70, 0.58)));
    glint = reflectedLight.indirectDiffuse * (mix(sky * 0.5 - 0.1, mirror, gearKind.x) + rim * 0.9);
    gloss = max(vShine, 0.2 * gearKind.z);
  }
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      float h = max(dot(gearN, normalize(directionalLights[i].direction + gearV)), 0.0);
      glint += directionalLights[i].color * (0.10 * pow(max(h, 0.0), 18.0) + (0.16 + 0.3 * gearHeld * gearKind.x) * smoothstep(0.985, 0.998, h)) * (0.35 + diffuseColor.rgb);
    }
  #endif
  outgoingLight = max(outgoingLight + glint * gloss, vec3(0.0));
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gear';
  return m;
}

/** What glows on a weapon: its own light, but round. Deeper toward its edge, hot where it faces the eye, with one glint. */
export function glowMaterial() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlowN;\nvarying vec3 vGlowV;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlowN = normalMatrix * normal;\nvGlowV = -mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlowN;\nvarying vec3 vGlowV;')
      .replace('#include <opaque_fragment>', `{
  vec3 glowN = normalize(vGlowN + vec3(0.0, 0.0, 1e-6)), glowV = normalize(vGlowV);
  float glowF = clamp(dot(glowN, glowV), 0.0, 1.0);
  float glowS = smoothstep(0.955, 0.995, dot(glowN, normalize(vec3(-0.62, 0.74, 0.30) + glowV * 0.6)));
  outgoingLight = outgoingLight * (0.62 + 0.46 * glowF + 0.35 * glowS) + vec3(glowS * 0.10);
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gearglow';
  return m;
}

/** Meshes a sculpt that is already at the fine grain: finished on a copy, shaded by its own surface. */
export function fineMesh(r, mat, size = r.size) {
  const { sx, sy, sz, data } = r.M;
  const R = new VoxelModel(sx + PAD * 2, sy + PAD * 2, sz + PAD * 2);
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) R.data.set(data.subarray(sx * (y + sy * z), sx * (y + 1 + sy * z)), R.idx(PAD, y + PAD, z + PAD));
  const rows = rowsOf(R);
  const g = gearGeometry(finishGear(R, rows, (sx * 31 + sz) & 1023, !r.broad), rows, size, r.ox + PAD, r.oy + PAD, r.oz + PAD, r.broad ? 5 : Q, !!r.held);
  const out = new THREE.Group();
  if (g.solid) {
    const mesh = new THREE.Mesh(g.solid, mat);
    mesh.castShadow = true;
    out.add(mesh);
  }
  if (g.glow) out.add(new THREE.Mesh(g.glow, r.held ? glowMaterial() : new THREE.MeshBasicMaterial({ vertexColors: true })));
  return out;
}
