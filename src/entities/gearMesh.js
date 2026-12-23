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
 * Empty voxels all round a model being meshed, so that looking two away from any voxel never runs off the grid.
 */
const PAD = 2;

/** Paints the finest layer of a padded model in place: seams, brushed metal, grain. */
function finishGear(R, seed = 0, strokes = true) {
  const { sx, sy, sz, data } = R;
  const src = data.slice();
  const around = [1, -1, sx, -sx, sx * sy, -sx * sy];
  const axis = sz >= sx && sz >= sy ? 2 : sy >= sx ? 1 : 0;
  for (let z = PAD; z < sz - PAD; z++)
    for (let y = PAD; y < sy - PAD; y++)
      for (let x = PAD, i = x + sx * (y + sy * z); x < sx - PAD; x++, i++) {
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

/** Room for `faces` separate faces; filled from the front. */
const buffers = (faces) => ({ quads: 0, p: new Float32Array(faces * 12), n: new Float32Array(faces * 12), c: new Float32Array(faces * 12), s: new Float32Array(faces * 4), i: new Uint32Array(faces * 6) });

function toGeometry(d, shiny) {
  if (!d.quads) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.p.slice(0, d.quads * 12), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.n.slice(0, d.quads * 12), 3));
  g.setAttribute('color', new THREE.BufferAttribute(d.c.slice(0, d.quads * 12), 3));
  if (shiny) g.setAttribute('shine', new THREE.BufferAttribute(d.s.slice(0, d.quads * 4), 1));
  g.setIndex(new THREE.BufferAttribute(d.i.slice(0, d.quads * 6), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * Meshes a padded model: { solid, glow }, either may be null. Origin (ox, oy, oz) in voxels becomes (0, 0, 0).
 * Neighbouring faces of one tone on one flat surface are drawn as one, and so is a run of them along a fold or a barrel.
 */
function gearGeometry(model, size, ox, oy, oz, facets = Q) {
  const { sx, sy, sz, data } = model;
  const dims = [sx, sy, sz];
  const org = [ox, oy, oz];
  const step = [1, sx, sx * sy];
  const open = (nb, glow) => !nb || (!glow && (nb & WIN) !== 0);
  // Where each of the six ways of looking at the model has faces, slice by slice: least and most u, least and most v.
  const spans = AXES.map(([an]) => new Int32Array(dims[an] * 4).fill(-1));
  const faces = [0, 0];
  for (let z = PAD; z < sz - PAD; z++)
    for (let y = PAD; y < sy - PAD; y++)
      for (let x = PAD, i = x + sx * (y + sy * z); x < sx - PAD; x++, i++) {
        const val = data[i];
        if (!val) continue;
        const glow = (val & GLOW) !== 0;
        for (let d = 0; d < 6; d++) {
          const [an, au, av, sign] = AXES[d];
          if (!open(data[i + sign * step[an]], glow)) continue;
          faces[glow ? 1 : 0]++;
          const s = (an === 0 ? x : an === 1 ? y : z) * 4, u = au === 0 ? x : au === 1 ? y : z, v = av === 0 ? x : av === 1 ? y : z, r = spans[d];
          if (r[s] < 0) { r[s] = r[s + 1] = u; r[s + 2] = r[s + 3] = v; continue; }
          if (u < r[s]) r[s] = u; else if (u > r[s + 1]) r[s + 1] = u;
          if (v < r[s + 2]) r[s + 2] = v; else if (v > r[s + 3]) r[s + 3] = v;
        }
      }
  const out = { solid: buffers(faces[0]), glow: buffers(faces[1]) };
  // What the surface does around a grid corner: its normal (5 bits and a sign each) and how hollow it lies (0 to 7).
  // Nearer voxels count for more, so fine parts keep their own shape.
  const near = [];
  for (let k = -2; k < 2; k++) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) near.push([i + sx * (j + sy * k), i + 0.5, j + 0.5, k + 0.5, 1 / (Math.abs(i + 0.5) + Math.abs(j + 0.5) + Math.abs(k + 0.5))]);
  const corners = new Int32Array(data.length);
  const corner = (id) => {
    if (corners[id]) return corners[id];
    let nx = 0, ny = 0, nz = 0, n = 0;
    for (const q of near) {
      if (!data[id + q[0]]) continue;
      const w = q[4];
      n += w;
      nx -= q[1] * w; ny -= q[2] * w; nz -= q[3] * w;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    const hollow = Math.max(0, Math.min(7, Math.round(3 + (n / FULL - 0.5) * 11)));
    const pack = (v) => Math.round((Math.round((v / l) * facets) / facets) * Q) + Q;
    return (corners[id] = 1 + pack(nx) + 64 * pack(ny) + 4096 * pack(nz) + 262144 * hollow);
  };
  const col = new THREE.Color();
  const p = [0, 0, 0], n = [0, 0, 0], g = [0, 0, 0], cave = [0, 0, 0, 0];
  AXES.forEach(([an, au, av, sign], d) => {
    const nu = dims[au], nv = dims[av], du = step[au], dv = step[av], face = sign > 0 ? 1 : 0;
    const keys = new Float64Array(nu * nv);
    const quad = new Int32Array(nu * nv * 4);
    for (let s = 0; s < dims[an]; s++) {
      const [u0, u1, v0, v1] = spans[d].subarray(s * 4, s * 4 + 4);
      if (u0 < 0) continue;
      const slice = s * step[an];
      for (let v = v0; v <= v1; v++)
        for (let u = u0; u <= u1; u++) {
          const i = slice + u * du + v * dv;
          const val = data[i];
          if (!val) continue;
          const glow = (val & GLOW) !== 0;
          if (!open(data[i + sign * step[an]], glow)) continue;
          const f = u + nu * v, q = f * 4;
          let flat = true;
          if (!glow) {
            const c = i + face * step[an];
            quad[q] = corner(c); quad[q + 1] = corner(c + du); quad[q + 2] = corner(c + du + dv); quad[q + 3] = corner(c + dv);
            flat = quad[q] === quad[q + 1] && quad[q] === quad[q + 2] && quad[q] === quad[q + 3];
          }
          // A face with a slope across it joins its neighbours only along the slope's own contour (see `run`).
          keys[f] = 1 + (val & 0xffffff) + (glow ? 1 : flat ? 2 : 3) * 16777216;
        }
      for (let v = v0; v <= v1; v++)
        for (let u = u0; u <= u1; u++) {
          const f = u + nu * v;
          const key = keys[f];
          if (!key) continue;
          const val = data[slice + u * du + v * dv];
          const glow = (val & GLOW) !== 0;
          const q0 = quad[f * 4];
          const same = (o) => keys[o] === key && (glow || quad[o * 4] === q0);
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
          col.setRGB(((val >> 16) & 255) / 255, ((val >> 8) & 255) / 255, (val & 255) / 255, THREE.SRGBColorSpace);
          const shine = SHINE[material(val)];
          for (let k = 0; k < 4; k++) {
            p[an] = s + face; p[au] = u + CORNERS[k][0] * w; p[av] = v + CORNERS[k][1] * h;
            let m = 1;
            n[0] = n[1] = n[2] = 0;
            n[an] = sign;
            cave[k] = 0;
            if (!glow) {
              const c = quad[f * 4 + k] - 1;
              cave[k] = (c >> 18) & 7;
              m = HOLLOW[cave[k]];
              g[0] = (c & 63) - Q; g[1] = ((c >> 6) & 63) - Q; g[2] = ((c >> 12) & 63) - Q;
              for (let a = 0; a < 3; a++) n[a] = n[a] * FACE + (g[a] / Q) * (1 - FACE);
              const l = Math.hypot(n[0], n[1], n[2]) || 1;
              for (let a = 0; a < 3; a++) n[a] /= l;
            }
            const at = (base + k) * 3;
            for (let a = 0; a < 3; a++) { t.p[at + a] = (p[a] - org[a]) * size; t.n[at + a] = n[a]; }
            t.c[at] = col.r * m; t.c[at + 1] = col.g * m; t.c[at + 2] = col.b * m;
            t.s[base + k] = shine * Math.min(1, m);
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

/**
 * The toon material of the game with a glint on metal: a tight highlight from the sun and a soft one along edges turned
 * away from the eye. A mesh without the `shine` attribute draws as plain toon.
 */
export function gearMaterial(opts = {}) {
  const m = toonMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float shine;\nvarying float vShine;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShine;')
      .replace('#include <opaque_fragment>', `{
  vec3 gearN = normalize(vNormal), gearV = normalize(vViewPosition);
  float rim = pow(clamp(1.0 - dot(gearN, gearV), 0.0, 1.0), 3.0);
  // What a polished face mirrors: pale sky above, dark ground below, seen in the camera's own frame.
  float sky = smoothstep(-0.25, 0.75, reflect(-gearV, gearN).y);
  vec3 glint = reflectedLight.indirectDiffuse * (sky * 0.75 + rim * 0.9 - 0.18);
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      float h = max(dot(gearN, normalize(directionalLights[i].direction + gearV)), 0.0);
      glint += directionalLights[i].color * (0.10 * pow(max(h, 0.0), 18.0) + 0.16 * smoothstep(0.985, 0.998, h)) * (0.35 + diffuseColor.rgb);
    }
  #endif
  outgoingLight = max(outgoingLight + glint * vShine, vec3(0.0));
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gear';
  return m;
}

/** Meshes a sculpt that is already at the fine grain: finished on a copy, shaded by its own surface. */
export function fineMesh(r, mat, size = r.size) {
  const { sx, sy, sz, data } = r.M;
  const R = new VoxelModel(sx + PAD * 2, sy + PAD * 2, sz + PAD * 2);
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) R.data.set(data.subarray(sx * (y + sy * z), sx * (y + 1 + sy * z)), R.idx(PAD, y + PAD, z + PAD));
  const g = gearGeometry(finishGear(R, (sx * 31 + sz) & 1023, !r.broad), size, r.ox + PAD, r.oy + PAD, r.oz + PAD, r.broad ? 5 : Q);
  const out = new THREE.Group();
  if (g.solid) {
    const mesh = new THREE.Mesh(g.solid, mat);
    mesh.castShadow = true;
    out.add(mesh);
  }
  if (g.glow) out.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  return out;
}
