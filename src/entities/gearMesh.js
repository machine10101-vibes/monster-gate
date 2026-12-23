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

/** Paints the finest layer of a model in place: seams, brushed metal, grain. */
export function finishGear(R, seed = 0) {
  const { sx, sy, sz, data } = R;
  const src = data.slice();
  const step = [1, sx, sx * sy];
  const axis = sz >= sx && sz >= sy ? 2 : sy >= sx ? 1 : 0;
  let i = 0;
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++, i++) {
        const v = src[i];
        if (!v || v & GLOW) continue;
        let open = 0, seam = false;
        const p = [x, y, z], d = [sx, sy, sz];
        for (let k = 0; k < 3; k++)
          for (let s = -1; s <= 1; s += 2) {
            const q = p[k] + s < 0 || p[k] + s >= d[k] ? 0 : src[i + s * step[k]];
            if (!q) open++;
            else if (!(q & GLOW) && far(v, q) && sum(v) <= sum(q)) seam = true;
          }
        if (!open) continue;
        const kind = material(v);
        const a = p[axis], u = axis === 0 ? y : x, w = axis === 2 ? y : z;
        let f = seam ? 0.8 : 1;
        // Long strokes, so that neighbours share a tone and mesh into one face.
        if (kind === 2) f *= 1 + (hash3(u >> 1, w >> 1, a >> 4, seed + 71) - 0.5) * 0.06;
        else if (kind === 1) f *= (1 + (hash3(u, w, a >> 4, seed + 75) - 0.5) * 0.14) * (hash3(u, w, 0, seed + 77) > 0.86 ? 0.9 : 1);
        if (f !== 1) data[i] = (v & ~0xffffff) | shade(v & 0xffffff, f);
      }
  return R;
}

const AXES = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const SHINE = [0.16, 0.04, 1];
const Q = 31;

function toGeometry(d, shiny) {
  if (!d.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
  if (shiny) g.setAttribute('shine', new THREE.Float32BufferAttribute(d.s, 1));
  g.setIndex(d.i);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * Meshes a model: { solid, glow }, either may be null. Origin (ox, oy, oz) in voxels becomes (0, 0, 0).
 * Neighbouring faces of one tone on one flat surface are drawn as one.
 */
export function gearGeometry(model, size, ox, oy, oz) {
  const { sx, sy, sz, data } = model;
  const dims = [sx, sy, sz];
  const org = [ox, oy, oz];
  const out = { solid: { p: [], n: [], c: [], s: [], i: [] }, glow: { p: [], n: [], c: [], s: [], i: [] } };
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : data[x + sx * (y + sy * z)]);
  // What the surface does around a grid corner: its normal (5 bits and a sign each) and how hollow it lies (0 to 7).
  const wx = sx + 1, wy = sy + 1;
  const corners = new Int32Array(wx * wy * (sz + 1));
  const corner = (x, y, z) => {
    const id = x + wx * (y + wy * z);
    if (corners[id]) return corners[id];
    let nx = 0, ny = 0, nz = 0, n = 0;
    for (let k = -2; k < 2; k++) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) {
      if (!at(x + i, y + j, z + k)) continue;
      // Nearer voxels count for more, so fine parts keep their own shape.
      const w = 1 / (Math.abs(i + 0.5) + Math.abs(j + 0.5) + Math.abs(k + 0.5));
      n += w;
      nx -= (i + 0.5) * w; ny -= (j + 0.5) * w; nz -= (k + 0.5) * w;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    const hollow = Math.max(0, Math.min(7, Math.round(3 + (n / FULL - 0.5) * 11)));
    const pack = (v) => Math.round((v / l) * Q) + Q;
    return (corners[id] = 1 + pack(nx) + 64 * pack(ny) + 4096 * pack(nz) + 262144 * hollow);
  };
  const col = new THREE.Color();
  const p = [0, 0, 0];
  for (const [an, au, av, sign] of AXES) {
    const nu = dims[au], nv = dims[av];
    const keys = new Float64Array(nu * nv);
    const quad = new Int32Array(nu * nv * 4);
    for (let s = 0; s < dims[an]; s++) {
      let any = false;
      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          const f = u + nu * v;
          keys[f] = 0;
          p[an] = s; p[au] = u; p[av] = v;
          const val = at(p[0], p[1], p[2]);
          if (!val) continue;
          const glow = (val & GLOW) !== 0;
          p[an] = s + sign;
          const nb = at(p[0], p[1], p[2]);
          if (nb && (glow || !(nb & WIN))) continue;
          any = true;
          let flat = true;
          if (!glow) {
            for (let k = 0; k < 4; k++) {
              p[an] = s + (sign > 0 ? 1 : 0); p[au] = u + CORNERS[k][0]; p[av] = v + CORNERS[k][1];
              quad[f * 4 + k] = corner(p[0], p[1], p[2]);
            }
            flat = quad[f * 4] === quad[f * 4 + 1] && quad[f * 4] === quad[f * 4 + 2] && quad[f * 4] === quad[f * 4 + 3];
          }
          // Faces with a slope across them stand alone: a key of their own.
          keys[f] = 1 + (val & 0xffffff) + (glow ? 1 : flat ? 2 : 3) * 16777216 + (flat || glow ? 0 : (f + 1) * 67108864);
        }
      if (!any) continue;
      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          const f = u + nu * v;
          const key = keys[f];
          if (!key) continue;
          p[an] = s; p[au] = u; p[av] = v;
          const val = at(p[0], p[1], p[2]);
          const glow = (val & GLOW) !== 0;
          const q0 = quad[f * 4];
          const same = (g) => keys[g] === key && (glow || quad[g * 4] === q0);
          let w = 1, h = 1;
          while (u + w < nu && same(f + w)) w++;
          grow: while (v + h < nv) {
            for (let k = 0; k < w; k++) if (!same(f + k + nu * h)) break grow;
            h++;
          }
          for (let dv = 0; dv < h; dv++) for (let du = 0; du < w; du++) keys[f + du + nu * dv] = 0;
          const t = glow ? out.glow : out.solid;
          const base = t.p.length / 3;
          col.setRGB(((val >> 16) & 255) / 255, ((val >> 8) & 255) / 255, (val & 255) / 255, THREE.SRGBColorSpace);
          const shine = SHINE[material(val)];
          const cave = [0, 0, 0, 0];
          for (let k = 0; k < 4; k++) {
            p[an] = s + (sign > 0 ? 1 : 0); p[au] = u + CORNERS[k][0] * w; p[av] = v + CORNERS[k][1] * h;
            t.p.push((p[0] - org[0]) * size, (p[1] - org[1]) * size, (p[2] - org[2]) * size);
            let m = 1;
            const n = [0, 0, 0];
            n[an] = sign;
            if (!glow) {
              const c = quad[f * 4 + k] - 1;
              cave[k] = Math.floor(c / 262144) & 7;
              m = HOLLOW[cave[k]];
              const g = [(c % 64) - Q, (Math.floor(c / 64) % 64) - Q, (Math.floor(c / 4096) % 64) - Q];
              for (let a = 0; a < 3; a++) n[a] = n[a] * FACE + (g[a] / Q) * (1 - FACE);
              const l = Math.hypot(n[0], n[1], n[2]) || 1;
              for (let a = 0; a < 3; a++) n[a] /= l;
            }
            t.n.push(n[0], n[1], n[2]);
            t.c.push(col.r * m, col.g * m, col.b * m);
            t.s.push(shine * Math.min(1, m));
          }
          if (cave[0] + cave[2] <= cave[1] + cave[3]) t.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else t.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
    }
  }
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
  float rim = pow(1.0 - clamp(dot(gearN, gearV), 0.0, 1.0), 3.0);
  // What a polished face mirrors: pale sky above, dark ground below, seen in the camera's own frame.
  float sky = smoothstep(-0.25, 0.75, reflect(-gearV, gearN).y);
  vec3 glint = reflectedLight.indirectDiffuse * (sky * 0.75 + rim * 0.9 - 0.18);
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      float h = max(dot(gearN, normalize(directionalLights[i].direction + gearV)), 0.0);
      glint += directionalLights[i].color * (0.10 * pow(h, 18.0) + 0.16 * smoothstep(0.985, 0.998, h)) * (0.35 + diffuseColor.rgb);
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
  const R = new VoxelModel(r.M.sx, r.M.sy, r.M.sz);
  R.data.set(r.M.data);
  const g = gearGeometry(finishGear(R, (r.M.sx * 31 + r.M.sz) & 1023), size, r.ox, r.oy, r.oz);
  const out = new THREE.Group();
  if (g.solid) {
    const mesh = new THREE.Mesh(g.solid, mat);
    mesh.castShadow = true;
    out.add(mesh);
  }
  if (g.glow) out.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  return out;
}
