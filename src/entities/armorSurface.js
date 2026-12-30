import * as THREE from 'three';
import { VOXEL_GLOW } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { density, smoothField } from './armorFit.js';
import { ARMOR_FRAG, ARMOR_GRAIN, ARMOR_VERT, COLOR, GLINT, NORMAL } from './armorShader.js';

/**
 * The surface of armour: what is finer than the voxels it is sculpted from.
 *
 * A painted voxel face used to be one flat square of colour, so every trim, emblem and strap ended in stairs and a plate
 * was as plain at arm's length as across a field. Now a mesh keeps the painting itself, as a small volume texture, and
 * carries for every corner its place in that painting. `ArmorMaterial` (armorShader.js) looks it up for each pixel and
 * draws there what the voxels are too coarse for: straight and rounded edges where the painting has steps, bevels and
 * seams, rivets and stitches along them, and the grain of whatever the piece is made of.
 *
 * `wornGeometry` meshes what the tailor laid on a body (armorFit.js). The painting is looked up where the painter left
 * it, on his own straight grid, so a band that the fit bent and stretched still has a clean edge. `meshSculpt` does the
 * same for what stands as it was sculpted: a shield, a ring, the plates of a fine suit.
 */

/**
 * What a painted voxel is made of: four bits of `VoxelModel.data`, above the flags. The odd ones shine. PLATE is the bit
 * that marked metal before there were others (METAL_BIT in gearMesh.js).
 */
export const F = {
  PLAIN: 0, PLATE: 1, LEATHER: 2, TRIM: 3, CLOTH: 4, HAMMERED: 5, FUR: 6, SCALE: 7,
  HORN: 8, ICE: 9, WOOD: 10, SHELL: 11, FEATHER: 12, GEM: 13, STONE: 14, MAIL: 15,
};
const FINISH_SHIFT = 28;
const PAINT = ~(15 << FINISH_SHIFT);
export const FINISH_BITS = 15 << FINISH_SHIFT;
export const finishOf = (v) => v >>> FINISH_SHIFT;
export const withFinish = (v, f) => (v & PAINT) | (f << FINISH_SHIFT);

/* ------------------------------ the painting ------------------------------ */

/** One cell of the painting: its colour, with what it is made of in the lowest bits, where no eye can tell. */
function cell(out, o, v) {
  const f = finishOf(v);
  out[o] = (((v >> 16) & 255) & ~1) | (f & 1);
  out[o + 1] = (((v >> 8) & 255) & ~1) | ((f >> 1) & 1);
  out[o + 2] = ((v & 255) & ~3) | (f >> 2);
  out[o + 3] = v & VOXEL_GLOW ? 254 : 255;
}

function volume(data, sx, sy, sz, near = false) {
  const t = new THREE.Data3DTexture(data, sx, sy, sz);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = near ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = near;
  t.unpackAlignment = 4;
  t.needsUpdate = true;
  return t;
}

/** The paintings of all the parts of one hunter, stacked in one texture, which their one material reads. */
export class PaintStack {
  constructor() {
    this.parts = [];
    this.sx = this.sy = 1;
    this.sz = 1;
    this.texture = null;
    this.users = 0;
  }

  /** Reuse the worker's finished volume without re-painting every cell on the render thread. */
  static fromImage({ data, width, height, depth }) {
    const stack = new PaintStack();
    stack.texture = volume(data, width, height, depth, true);
    return stack;
  }

  /** `g` is drawn from here: once the last such geometry is let go, so is the texture. */
  hold(g) {
    this.users++;
    const free = () => {
      g.removeEventListener('dispose', free);
      if (!--this.users) this.texture?.dispose();
    };
    g.addEventListener('dispose', free);
  }

  /** Where `E` starts along z. */
  add(E) {
    const known = this.parts.find((p) => p.E === E);
    if (known) return known.z0;
    const z0 = this.sz;
    this.parts.push({ E, z0 });
    this.sx = Math.max(this.sx, E.sx);
    this.sy = Math.max(this.sy, E.sy);
    this.sz += E.sz + 2;
    return z0;
  }

  /** Once every part is in: the texture. */
  close() {
    const { sx, sy, sz } = this;
    const out = new Uint8Array(sx * sy * sz * 4);
    for (const { E, z0 } of this.parts) {
      const { data } = E;
      for (let z = 0, i = 0; z < E.sz; z++) for (let y = 0; y < E.sy; y++) for (let x = 0; x < E.sx; x++, i++) if (data[i]) cell(out, (x + sx * (y + sy * (z + z0))) * 4, data[i]);
    }
    return (this.texture = volume(out, sx, sy, sz, true));
  }
}

/* ------------------------------ meshes ------------------------------ */

/** Each face: its axis, the two axes across it (the second is up where it can be), which way it looks, and its winding. */
const WAYS = [[0, 2, 1, 1], [0, 2, 1, -1], [1, 0, 2, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** Places in the painting are kept to a 64th of a cell. */
const FINE = 64;
/** `src.w`: 2 and the way a face looks, 8 for each finish, 256 on the body the armour is worn over, 512 where the painting is not to be used. */
const code = (way, finish, bare) => 2 + way + finish * 8 + (bare ? 256 : 0);

function geometry(t, quads) {
  if (!quads) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(t.p.length === quads * 12 ? t.p : t.p.slice(0, quads * 12), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(t.n.length === quads * 16 ? t.n : t.n.slice(0, quads * 16), 4, true));
  if (t.c) g.setAttribute('color', new THREE.BufferAttribute(t.c.length === quads * 16 ? t.c : t.c.slice(0, quads * 16), 4, true));
  if (t.f) g.setAttribute('side', new THREE.BufferAttribute(t.f.length === quads * 16 ? t.f : t.f.slice(0, quads * 16), 4, true));
  if (t.s) g.setAttribute('src', new THREE.BufferAttribute(t.s.length === quads * 16 ? t.s : t.s.slice(0, quads * 16), 4));
  const Index = quads * 4 > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(quads * 6);
  for (let q = 0; q < quads; q++) {
    const o = q * 6, b = q * 4, turn = t.w[q];
    index[o] = b; index[o + 1] = b + (turn ? 2 : 1); index[o + 2] = b + (turn ? 1 : 2);
    index[o + 3] = b; index[o + 4] = b + (turn ? 3 : 2); index[o + 5] = b + (turn ? 2 : 3);
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  // The voxel each face of a sculpt was, for whoever has to tell its parts from one another (trophySeat.js).
  if (t.of) g.userData.of = t.of.slice(0, quads);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
/** The light of a glowing voxel is kept as light, not as paint: the material that draws it adds nothing to it. */
const LIGHT = new Uint16Array(256).map((_, c) => { const v = c / 255; return Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 65535); });
function glowing(t, o, v) {
  t.c[o] = LIGHT[(v >> 16) & 255]; t.c[o + 1] = LIGHT[(v >> 8) & 255]; t.c[o + 2] = LIGHT[v & 255]; t.c[o + 3] = 65535;
}
const room = (n, lit) => ({ p: new Float32Array(n * 12), n: new Int16Array(n * 16), c: lit ? new Uint16Array(n * 16) : new Uint8Array(n * 16), f: new Int8Array(n * 16), s: new Int16Array(n * 16), w: new Uint8Array(n), of: null });

/**
 * Meshes a piece `R` of a fitted part: { solid, glow }, either may be null.
 *   whole  the part as it was laid out, with `whole.fit` (armorFit.js layOut): the painting and the way back to it
 *   field  the smoothed surface it is laid on (armorFit.js smoothField)
 *   stack  the hunter's PaintStack
 *   D      how filled the space round each voxel is (armorFit.js density)
 */
export function wornGeometry(R, { whole, field, stack, D, ox, oy, oz, size }) {
  const { sx, sy, sz, data } = R;
  const step = [1, sx, sx * sy];
  const dims = [sx, sy, sz];
  const fit = whole?.fit;
  const z0 = fit ? stack.add(fit.E) : 0;
  const at = [0, 0, 0];
  const count = [0, 0];
  const open = (i, w, lit) => {
    const [an, , , sign] = WAYS[w];
    if (sign > 0 ? at[an] === dims[an] - 1 : at[an] === 0) return true;
    const nb = data[i + sign * step[an]];
    // What glows covers what lies behind it.
    return !nb || (!lit && !fit?.still && (nb & VOXEL_GLOW) !== 0);
  };
  const each = (fn) => {
    for (let z = 0, i = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) {
      const v = data[i];
      if (!v) continue;
      const lit = v & VOXEL_GLOW ? 1 : 0;
      at[0] = x; at[1] = y; at[2] = z;
      for (let w = 0; w < 6; w++) if (open(i, w, lit)) fn(i, v, lit, w, 1, 1);
    }
  };
  each((i, v, lit) => count[lit]++);
  const out = [room(count[0], false), room(count[1], true)];
  if (fit?.still) out.forEach((t, k) => { t.of = new Int32Array(count[k]); });
  count[0] = count[1] = 0;
  // The place of each corner of the surface in the painting, worked out once.
  const cy = (sx + 1) * (sy + 1);
  const places = new Float32Array(cy * (sz + 1) * 3);
  const known = new Uint8Array(cy * (sz + 1));
  const q = [0, 0, 0], p = [0, 0, 0], n = [0, 0, 0];
  const draw = (i, v, lit, w, wide, tall) => {
    const [an, au, av, sign] = WAYS[w];
    const t = out[lit];
    const f = count[lit]++;
    if (t.of) t.of[f] = i;
    const painted = fit ? fit.shows(i) : -1;
    // A face of the armour lies over what the body wears there, which shows where the armour's own edge stops short of
    // the voxel's. What was worked over since it was painted (a strap, a finger) is drawn as it is.
    const made = fit && painted !== -2 && whole.data[i] === v;
    const under = painted >= 0 && made ? fit.under(i) || v : v;
    const deep = D ? D[i] : 0.6;
    for (let k = 0; k < 4; k++) {
      const o = f * 4 + k;
      p[an] = at[an] + (sign > 0 ? 1 : 0); p[au] = at[au] + CORNERS[k][0] * wide; p[av] = at[av] + CORNERS[k][1] * tall;
      const c = p[0] + field.ex * p[1] + field.ey * p[2];
      n[0] = n[1] = n[2] = 0;
      n[an] = sign;
      const from = field.at[c] >= 0 || !field.onto ? field : field.onto;
      const a = from.at[c];
      for (let b = 0; b < 3; b++) t.f[o * 4 + b] = (a >= 0 ? from.S[a * 3 + b] : n[b]) * 127;
      if (a >= 0) {
        const s = a * 3;
        p[0] = from.P[s]; p[1] = from.P[s + 1]; p[2] = from.P[s + 2];
        const l = Math.hypot(from.N[s], from.N[s + 1], from.N[s + 2]);
        if (l > 1e-6) {
          const h = painted >= 0 ? 0.92 : from.reach[a];
          for (let b = 0; b < 3; b++) n[b] = n[b] * (1 - h) + (from.N[s + b] / l) * h;
        }
      }
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let b = 0; b < 3; b++) t.n[o * 4 + b] = (n[b] / l) * 32767;
      t.p[o * 3] = (p[0] - ox) * size; t.p[o * 3 + 1] = (p[1] - oy) * size; t.p[o * 3 + 2] = (p[2] - oz) * size;
      if (lit) glowing(t, o * 4, v);
      else { t.c[o * 4] = (under >> 16) & 255; t.c[o * 4 + 1] = (under >> 8) & 255; t.c[o * 4 + 2] = under & 255; }
      // Hollows lie in shade and what stands out catches the light.
      if (!lit) t.c[o * 4 + 3] = Math.max(0, Math.min(255, 128 * (painted >= 0 ? 1 + (0.6 - deep) * 0.9 : 1)));
      if (!known[c]) {
        known[c] = 1;
        if (fit) fit.back(p[0], p[1], p[2], q);
        else { q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; }
        places[c * 3] = q[0]; places[c * 3 + 1] = q[1]; places[c * 3 + 2] = q[2];
      }
      for (let b = 0; b < 3; b++) t.s[o * 4 + b] = Math.max(-32000, Math.min(32000, Math.round((places[c * 3 + b] + (b === 2 ? z0 : 0)) * FINE)));
      t.s[o * 4 + 3] = code(w, finishOf(under), painted < 0) + (made ? 0 : 512);
    }
    t.w[f] = (an === 0 || an === 1 ? 1 : 0) ^ (sign < 0 ? 1 : 0);
  };
  if (fit?.still) joined(R, field, D, at, open, draw); else each(draw);
  return { solid: geometry(out[0], count[0]), glow: geometry(out[1], count[1]) };
}

/**
 * Goes over the faces of a sculpt, taking those of a flat side together: where the smoothing moved nothing, one large
 * face lies exactly where the small ones would, and what is painted on it comes from the painting. Along a straight edge
 * the smoothing moved every cell alike, so there one long face does.
 */
function joined({ sx, sy, sz, data }, field, D, at, open, draw) {
  const dims = [sx, sy, sz], step = [1, sx, sx * sy], grid = [1, field.ex, field.ey];
  const moved = moves(field);
  for (let w = 0; w < 6; w++) {
    const [an, au, av, sign] = WAYS[w];
    const nu = dims[au], nv = dims[av], keys = new Int32Array(nu * nv);
    for (let s = 0; s < dims[an]; s++) {
      at[an] = s;
      let any = false;
      for (let v = 0, f = 0; v < nv; v++) for (let u = 0, i = s * step[an] + v * step[av]; u < nu; u++, f++, i += step[au]) {
        const c = data[i];
        if (!c) continue;
        at[au] = u; at[av] = v;
        const lit = c & VOXEL_GLOW ? 1 : 0;
        if (!open(i, w, lit)) continue;
        any = true;
        const o = (s + (sign > 0 ? 1 : 0)) * grid[an] + u * grid[au] + v * grid[av];
        const shade = lit + 2 * Math.round((D ? D[i] : 0) * 28);
        const flat = field.still[field.at[o]] && field.still[field.at[o + grid[au]]] && field.still[field.at[o + grid[av]]] && field.still[field.at[o + grid[au] + grid[av]]];
        keys[f] = flat ? 1 + shade : -1 - shade;
      }
      if (!any) continue;
      for (let v = 0, f = 0; v < nv; v++) for (let u = 0; u < nu; u++, f++) {
        const k = keys[f];
        if (!k) continue;
        let a = 1, b = 1;
        if (k > 0) {
          while (u + a < nu && keys[f + a] === k) a++;
          grow: while (v + b < nv) {
            for (let j = 0, o = f + nu * b; j < a; j++) if (keys[o + j] !== k) break grow;
            b++;
          }
        } else {
          const o = (s + (sign > 0 ? 1 : 0)) * grid[an] + u * grid[au] + v * grid[av], gu = grid[au], gv = grid[av];
          const m = moved[o], mu = moved[o + gu], mv = moved[o + gv];
          if (m === mu && mv === moved[o + gu + gv]) while (u + a < nu && keys[f + a] === k && moved[o + gu * (a + 1)] === m && moved[o + gu * (a + 1) + gv] === mv) a++;
          if (a === 1 && m === mv && mu === moved[o + gu + gv]) while (v + b < nv && keys[f + nu * b] === k && moved[o + gv * (b + 1)] === m && moved[o + gv * (b + 1) + gu] === mu) b++;
        }
        for (let j = 0; j < b; j++) keys.fill(0, f + nu * j, f + nu * j + a);
        at[au] = u; at[av] = v;
        const i = s * step[an] + u * step[au] + v * step[av];
        draw(i, data[i], data[i] & VOXEL_GLOW ? 1 : 0, w, a, b);
      }
    }
  }
}

/** How each corner of the surface was moved and which way it looks, as one number: alike where those are alike. */
function moves({ at, P, N, S, ex, ey }) {
  const out = new Float64Array(at.length);
  for (let c = 0; c < at.length; c++) {
    if (at[c] < 0) continue;
    const k = at[c] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1;
    const x = c % ex, y = Math.floor((c % ey) / ex), z = Math.floor(c / ey);
    let m = 0;
    for (let b = 0; b < 3; b++) m = m * 401 + Math.round((P[k + b] - (b === 0 ? x : b === 1 ? y : z)) * 30) + 200;
    for (let b = 0; b < 3; b++) m = m * 49 + Math.round((N[k + b] / l) * 7) + 24;
    out[c] = m;
  }
  return out;
}

/**
 * Gives back the girth that the smoothing took: a cord, a prong or a thorn is drawn in from all sides by it, where a stair
 * only has its corners taken off and its hollows filled. So how far the surface went in is averaged round about, and
 * where that comes to anything it is let out by as much.
 */
function plump(field) {
  const { at, P, N, ex, ey } = field;
  const n = P.length / 3, near = [1, -1, ex, -ex, ey, -ey];
  const place = new Int32Array(n), first = new Float32Array(n);
  let gone = new Float32Array(n), next = new Float32Array(n);
  for (let c = 0; c < at.length; c++) {
    const k = at[c];
    if (k < 0) continue;
    place[k] = c;
    const o = k * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1;
    first[k] = gone[k] = ((P[o] - (c % ex)) * N[o] + (P[o + 1] - Math.floor((c % ey) / ex)) * N[o + 1] + (P[o + 2] - Math.floor(c / ey)) * N[o + 2]) / l;
  }
  const bent = new Float32Array(n);
  for (let turn = 0; turn < 4; turn++) {
    for (let k = 0; k < n; k++) {
      let sum = gone[k], num = 1, most = Math.abs(first[k]);
      for (const d of near) {
        const q = at[place[k] + d];
        if (!(q >= 0)) continue;
        sum += gone[q]; num++;
        if (!turn) most = Math.max(most, Math.abs(first[q]));
      }
      next[k] = sum / num;
      if (!turn) bent[k] = Math.min(1, most * 4);
    }
    [gone, next] = [next, gone];
  }
  for (let k = 0; k < n; k++) {
    // The edge of a slab loses a little too, and is to stay crisp.
    const out = Math.min(1, -gone[k] * 1.3 - 0.26) * bent[k];
    if (out <= 0) continue;
    const o = k * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1;
    for (let c = o; c < o + 3; c++) P[c] += (N[c] / l) * out;
  }
  return field;
}

/** Corners that the smoothing hardly moved on a flat side are put back where they were: `field.still` marks them. */
function settle(field) {
  const { at, P, N, S, ex, ey } = field;
  const still = (field.still = new Uint8Array(P.length / 3));
  for (let c = 0; c < at.length; c++) {
    const k = at[c] * 3;
    if (k < 0) continue;
    const x = c % ex, y = Math.floor((c % ey) / ex), z = Math.floor(c / ey);
    if (Math.abs(P[k] - x) > 0.04 || Math.abs(P[k + 1] - y) > 0.04 || Math.abs(P[k + 2] - z) > 0.04) continue;
    const l = Math.hypot(N[k], N[k + 1], N[k + 2]), a = Math.abs(N[k]) > 0.995 * l ? 0 : Math.abs(N[k + 1]) > 0.995 * l ? 1 : Math.abs(N[k + 2]) > 0.995 * l ? 2 : -1;
    if (a < 0) continue;
    P[k] = x; P[k + 1] = y; P[k + 2] = z;
    for (let b = 0; b < 3; b++) { N[k + b] = b === a ? Math.sign(N[k + b]) : 0; S[k + b] = N[k + b]; }
    still[at[c]] = 1;
  }
  return field;
}

/* ------------------------------ materials ------------------------------ */

const NONE = volume(new Uint8Array(4), 1, 1, 1);

/** Has a material draw from the painting: `look` is { stack }, the PaintStack it lies in. */
function painted(sh, { stack }, glow) {
  const t = stack?.texture ?? NONE;
  const { width: x, height: y, depth: z } = t.image;
  sh.uniforms.armorPaint = { value: t };
  sh.uniforms.armorCells = { value: new THREE.Vector3(x, y, z) };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>${ARMOR_VERT}`)
    .replace('#include <color_vertex>', '')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvArmorPlace = src.xyz / ${FINE}.0;\nvArmorWay = src.w;\nvArmorPaint = color;\nvArmorFace = side;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>${glow ? '\n#define ARMOR_GLOW' : ''}${ARMOR_GRAIN}${ARMOR_FRAG}`)
    .replace('#include <color_fragment>', COLOR);
}

/** The toon material of the game, drawing armour from its painting. Anything else drawn with it is plain toon. */
export class ArmorMaterial extends THREE.MeshToonMaterial {
  look = {};

  onBeforeCompile(sh) {
    painted(sh, this.look, false);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', NORMAL).replace('#include <opaque_fragment>', GLINT);
  }

  customProgramCacheKey() { return 'armor'; }

  copy(m) {
    super.copy(m);
    this.look = m.look ?? this.look;
    return this;
  }
}

/** What glows on armour: it keeps its colour whatever the light. */
export class ArmorGlow extends THREE.MeshBasicMaterial {
  look = {};

  onBeforeCompile(sh) { painted(sh, this.look, true); }

  customProgramCacheKey() { return 'armor glow'; }

  copy(m) {
    super.copy(m);
    this.look = m.look ?? this.look;
    return this;
  }
}

export function armorMaterial(stack) {
  const plain = toonMaterial();
  const m = new ArmorMaterial();
  m.copy(plain);
  m.look = { stack };
  plain.dispose();
  return m;
}

/** The meshes of what `wornGeometry` made, `mat` being the hunter's ArmorMaterial. Something `kept` to be copied frees nothing. */
export function armorMeshes({ solid, glow }, mat, kept = false) {
  const { stack } = mat.look;
  const out = new THREE.Group();
  if (solid) {
    const mesh = new THREE.Mesh(solid, mat);
    mesh.castShadow = true;
    out.add(mesh);
  }
  if (glow) {
    const lamp = new ArmorGlow();
    lamp.look = { stack };
    out.add(new THREE.Mesh(glow, lamp));
  }
  if (!kept) for (const o of out.children) stack.hold(o.geometry);
  return out;
}

/** A sculpt was painted where it stands: there is no way back to look up, and no body under it. */
const asMade = (R) => ({ E: R, still: true, shows: (i) => i, under: () => 0, back: (x, y, z, w) => { w[0] = x; w[1] = y; w[2] = z; } });

/**
 * Meshes a sculpt ({ M, ox, oy, oz }) that stands as it was made, laid on its smoothed surface. `like` is the material of
 * the hunter it goes on, whose hurt flash it shares; `stair` the size of the steps it was sculpted in.
 */
export function meshSculpt(r, { size, like = null, kept = false, stair = 1 } = {}) {
  const R = { sx: r.M.sx, sy: r.M.sy, sz: r.M.sz, data: r.M.data };
  R.fit = asMade(R);
  const mat = armorMaterial(new PaintStack());
  if (like) mat.emissive = like.emissive;
  const field = settle(plump(smoothField(R, () => 1, ROUNDS + 2 * (stair - 1), SLACK + 0.35 * (stair - 1))));
  const g = wornGeometry(R, { whole: R, field, stack: mat.look.stack, D: density(R), ox: r.ox, oy: r.oy, oz: r.oz, size });
  mat.look.stack.close();
  return armorMeshes(g, mat, kept);
}
/** How often the corners of a sculpt are drawn together, and how far one may go: enough to take out stairs, not teeth. */
const ROUNDS = 4, SLACK = 0.8;
