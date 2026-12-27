import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { NOISE_GLSL } from './denCraft.js';
import { vnoise } from '../data/denPlans.js';

/**
 * A den's ground and its walls as one eased skin over the grid of heights a hunter walks on: the corners where walls turn are
 * drawn in, ground that steps by less than a stride runs together, and the walls are cut into relief by their own beds and
 * hang over at the brow. The dens lay their own stone, turf or peat on it with a shader (`landMaterial`).
 */

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));

/**
 * Where the ground really stands at the corner (vx, vz) of the cell (cx, cz): cells that differ by no more than a stride run
 * into one another there, halfway between them, or down to the floor a hunter walks on. (`even`: halfway on that floor too,
 * for one that climbs.)
 */
function weldY(H, W, D, seen, cx, cz, vx, vz, even) {
  const own = H[cz * W + cx];
  const cells = [];
  for (const [ax, az] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) if (ax >= 0 && az >= 0 && ax < W && az < D) cells.push([H[az * W + ax], seen[az * W + ax] === 2]);
  cells.sort((a, b) => a[0] - b[0]);
  let run = [];
  for (const c of cells) {
    if (run.length && c[0] - run[run.length - 1][0] > 1.001) {
      if (run.some((r) => r[0] === own)) break;
      run = [];
    }
    run.push(c);
  }
  const walked = run.filter((r) => r[1]);
  if (walked.length && !even) return walked[0][0];
  const of = walked.length ? walked : run;
  return of.reduce((t, r) => t + r[0], 0) / of.length;
}

/**
 * The beds a den's walls are laid down in, bottom to top over `turn` metres and then round again. `next(k)` tells of bed k: { t
 * (how thick, in sixteenths of a metre), proud (how far it stands out), tone, kind }. `sheet()` is the pile as a shader reads
 * it, by `bedOf(y)`: [where it begins, where it ends, tone, kind].
 */
export function bedPile(turn, next) {
  const PER = 16;
  const beds = [];
  let y = 0;
  for (let k = 0; y < turn - 0.01; k++) {
    const b = next(k);
    const t = y + b.t > turn - 0.3 ? turn - y : b.t;
    beds.push({ ...b, y0: y, y1: y + t });
    y += t;
  }
  const at = new Uint8Array(turn * PER);
  beds.forEach((b, k) => at.fill(k, Math.round(b.y0 * PER), Math.round(b.y1 * PER)));
  const inTurn = (v) => ((v % turn) + turn) % turn;
  return {
    inTurn,
    bedAt: (v) => beds[at[Math.floor(inTurn(v) * PER) % at.length]],
    sheet: () => {
      const data = new Float32Array(at.length * 4);
      at.forEach((k, i) => data.set([beds[k].y0, beds[k].y1, beds[k].tone, beds[k].kind], i * 4));
      const t = new THREE.DataTexture(data, at.length, 1, THREE.RGBAFormat, THREE.FloatType);
      t.needsUpdate = true;
      return t;
    },
    glsl: `vec4 bedOf(float y){ return texture2D(uBeds, vec2((floor(mod(y, ${turn.toFixed(1)}) * ${PER.toFixed(1)}) + 0.5) / ${at.length.toFixed(1)}, 0.5)); }
      float inBed(float y, vec4 b){ return mod(y, ${turn.toFixed(1)}) - b.x; }`,
  };
}

/**
 * The skin over `H`, cut in `parts` along the den: { ground, cliff, third, put, corner }, the first two lists of { pos, nor, idx, … }. The
 * ground has `kind` (0 on the floor, 1 on a top), the walls `bed` (their height less the dip of the beds) and `side` (how far
 * below the brow, `white`, 0). `seen` marks what stands within sight of open ground (1) and that ground itself (2);
 * `bedAt(y)` gives a bed { y1, proud }, `inTurn(y)` where y lies in the turn after which the beds come round again, `dip(x, z)`
 * how far they lie down there; `brow` is what hangs over: [down, out, tip] from `lip` below the edge up. `perches` maps a
 * corner to { y, guano } (see skyrendDen.js), and `put(o, x, y, z, n, bed, below, white)` adds to the walls by hand. `corner(x, z)` tells where a
 * corner of the grid was eased to (x, z) and which way its wall faces (jx, jz, `m` how far to go out along that), `level(x, z)`
 * how high the ground is drawn there. `even` runs a floor that climbs halfway between its steps.
 */
export function easedLand({ H, W, D, ox, oz, floor, seen, bedAt, inTurn, dip, perches = new Map(), parts = 3, lip = 0.3, brow = [[lip - 0.05, 0.12, -0.3], [0.17, 0.25, 0.1], [0.05, 0.26, 0.7], [0, 0.17, 2]], swell = 0.34, even = false }) {
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const hAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? null : H[z * W + x]);
  const VW = W + 1;
  /** A step in the ground too high to run down: a cliff's face stands there. */
  const step = (a, b) => a != null && b != null && Math.abs(a - b) > 1.001;

  // Every corner of the grid that a cliff passes: where it is eased to, which way the rock faces there.
  const corners = new Map();
  const corner = (vx, vz) => {
    const key = vz * VW + vx;
    let c = corners.get(key);
    if (c) return c;
    // The four borders that meet here, each between two cells, and the way the lower of them lies.
    const nw = hAt(vx - 1, vz - 1);
    const ne = hAt(vx, vz - 1);
    const sw = hAt(vx - 1, vz);
    const se = hAt(vx, vz);
    const arms = [];
    if (step(nw, ne)) arms.push([0, -1, nw > ne ? 1 : -1, 0]);
    if (step(sw, se)) arms.push([0, 1, sw > se ? 1 : -1, 0]);
    if (step(nw, sw)) arms.push([-1, 0, 0, nw > sw ? 1 : -1]);
    if (step(ne, se)) arms.push([1, 0, 0, ne > se ? 1 : -1]);
    c = { x: vx, z: vz, jx: 0, jz: 0, m: 0 };
    if (arms.length) {
      let [ax, az, nx, nz] = [0, 0, 0, 0];
      for (const a of arms) {
        ax += a[0];
        az += a[1];
        nx += a[2];
        nz += a[3];
      }
      const l = Math.hypot(nx, nz);
      if (l > 0.1) {
        c.jx = nx / l;
        c.jz = nz / l;
      }
      if (arms.length > 1) {
        // Pulled toward the middle of its arms, less where that would take ground from a hunter.
        const out = ax * c.jx + az * c.jz;
        const k = (out > 0 ? 0.13 : 0.27) * (arms.length === 2 ? 1 : 0.6);
        c.x += ax * k + (vnoise(vx * 0.7, vz * 0.7, 934) - 0.5) * 0.2;
        c.z += az * k + (vnoise(vx * 0.7, vz * 0.7, 935) - 0.5) * 0.2;
        const deep = vnoise(vx * 0.43 + 9, vz * 0.43, 936) * 0.12;
        c.x -= c.jx * deep;
        c.z -= c.jz * deep;
      }
      let s = 0;
      for (const a of arms) s += a[2] * c.jx + a[3] * c.jz;
      c.m = l > 0.1 ? Math.min(1.35, arms.length / Math.max(0.7, s)) : 0;
      c.dip = dip(vx, vz);
      c.swell = ramp(0.62, 0.8, vnoise(vx * 0.31, vz * 0.31, 931)) * swell;
      c.soft = 0.75 + vnoise(vx * 0.6, vz * 0.6, 937) * 0.5;
      const white = perches.get(key);
      c.white = white ? white.guano : 0;
      c.whiteY = white ? white.y : 0;
    }
    corners.set(key, c);
    return c;
  };
  /** How far the rock stands out at a corner in one bed, `y` up a face that runs from `lo` to `hi`. */
  const proud = (c, bed, y, lo, hi) => {
    let p = bed.proud * c.soft + c.swell * (hi - lo > 4 ? ramp(0.75, 0.35, (y - lo) / (hi - lo)) : 0);
    if (lo > floor - 1) {
      p += 0.24 * ramp(1, 0, (y - lo) / 0.8);
      // Within a hunter's height nothing stands out further than a hunter's own half width.
      if (y < lo + 2.3) p = Math.min(p, 0.3);
    }
    return p;
  };

  const heap = (attrs) => Array.from({ length: parts }, () => ({ pos: [], nor: [], idx: [], ...Object.fromEntries(attrs.map((a) => [a, []])) }));
  const third = (z) => Math.min(parts - 1, Math.floor((z * parts) / D));

  /* The ground: one quad to a cell, its corners eased with the cliffs, a top's running out over the brow. */
  const ground = heap(['kind']);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const h = H[z * W + x];
    if (h < floor - 6) continue;
    const o = ground[third(z)];
    const base = o.pos.length / 3;
    const P = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([vx, vz]) => {
      const c = corner(vx, vz);
      let low = h;
      for (const [ax, az] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]]) low = Math.min(low, hAt(ax, az) ?? h);
      const out = h - low > 1.001 ? c.m * 0.17 : 0;
      return [c.x + c.jx * out, weldY(H, W, D, seen, x, z, vx, vz, even), c.z + c.jz * out];
    });
    for (const p of P) {
      o.pos.push(p[0] + ox, p[1] + 0.02, p[2] + oz);
      o.nor.push(0, 1, 0);
      o.kind.push(seen[z * W + x] === 2 ? 0 : 1);
    }
    if (Math.abs(P[0][1] - P[2][1]) <= Math.abs(P[1][1] - P[3][1])) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else o.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
  for (const o of ground) {
    // (A top slopes where it is run down to its neighbour.)
    for (let k = 0; k < o.pos.length; k += 12) {
      const e = [0, 1, 2].map((q) => o.pos[k + 6 + q] - o.pos[k + q]);
      const f = [0, 1, 2].map((q) => o.pos[k + 9 + q] - o.pos[k + 3 + q]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
      for (let q = 0; q < 12; q++) o.nor[k + q] = n[q % 3] / l;
    }
  }

  /* The cliffs: from corner to corner, up from bed to bed. */
  const cliff = heap(['bed', 'side']);
  const put = (o, x, y, z, n, bed, below, white) => {
    o.pos.push(x + ox, y, z + oz);
    o.nor.push(...n);
    o.bed.push(bed);
    o.side.push(below, white, 0);
    return o.pos.length / 3 - 1;
  };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let d = 0; d < 4; d++) {
    const lo = hAt(x, z);
    const [dx, dz] = DIRS[d];
    const hi = hAt(x + dx, z + dz);
    if (hi == null || hi - lo <= 1.001 || hi < floor - 5) continue;
    const near = seen[z * W + x] > 0;
    const o = cliff[third(z)];
    // Its two ends, left and right as one faces it from the low side.
    const ex = -dz;
    const ez = dx;
    const mx = x + 0.5 + dx * 0.5;
    const mz = z + 0.5 + dz * 0.5;
    const ends = [-1, 1].map((s) => {
      const vx = Math.round(mx + (ex * s) / 2);
      const vz = Math.round(mz + (ez * s) / 2);
      const c = corner(vx, vz);
      const foot = Math.max(weldY(H, W, D, seen, x, z, vx, vz, even), floor - 13) - 0.14;
      const top = weldY(H, W, D, seen, x + dx, z + dz, vx, vz, even) + 0.02;
      return { c, foot, top };
    });
    const [A, B] = ends;
    let fx = -(B.c.z - A.c.z);
    let fz = B.c.x - A.c.x;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    if (fx * dx + fz * dz > 0) {
      fx = -fx;
      fz = -fz;
    }
    for (const e of ends) {
      // Light turns round a corner that is not too sharp.
      const t = ramp(0.55, 0.85, e.c.jx * fx + e.c.jz * fz);
      const nx = fx + (e.c.jx - fx) * t;
      const nz = fz + (e.c.jz - fz) * t;
      const l = Math.hypot(nx, nz) || 1;
      e.nx = nx / l;
      e.nz = nz / l;
    }
    // Heights up the face: [y, how far out, which way the light tips] at each end.
    const rows = [];
    const row = (u, bed, lift, tip) => rows.push(ends.map((e) => {
      const y = Math.max(e.foot, Math.min(e.top - lip, u + e.c.dip));
      return [y, Math.max(0.02, proud(e.c, bed, y, e.foot, e.top) + lift), tip];
    }));
    if (near) {
      let u = Math.min(A.foot - A.c.dip, B.foot - B.c.dip);
      const end = Math.max(A.top - lip - A.c.dip, B.top - lip - B.c.dip);
      while (u < end - 0.001) {
        const bed = bedAt(u + 0.001);
        const u1 = Math.max(u + 0.03, u + bed.y1 - inTurn(u + 0.001));
        row(u, bed, -0.05, -0.4);
        row(u1, bed, 0, 0.3);
        u = u1 + 0.0005;
      }
    } else {
      row(-99, bedAt(0), 0, 0);
      row(999, bedAt(0), 0, 0);
    }
    // What hangs over the brow.
    for (const [down, out, tip] of brow) rows.push(ends.map((e) => [e.top - down, out, tip]));
    let last = null;
    for (const r of rows) {
      const at = ends.map((e, k) => {
        const [y, p, tip] = r[k];
        const s = e.c.m * p;
        const l = Math.hypot(1, tip);
        const w = e.c.white * (y < e.c.whiteY + 0.1 ? sat(1 - (e.c.whiteY - y) / 3.6) : 0);
        return put(o, e.c.x + e.c.jx * s, y, e.c.z + e.c.jz * s, [e.nx / l, tip / l, e.nz / l], y - e.c.dip, e.top - y, w);
      });
      if (last && (r[0][0] - last.r[0][0] > 1e-4 || r[1][0] - last.r[1][0] > 1e-4 || Math.abs(r[0][1] - last.r[0][1]) + Math.abs(r[1][1] - last.r[1][1]) > 0.01)) o.idx.push(last.at[0], at[1], at[0], last.at[0], last.at[1], at[1]);
      last = { at, r };
    }
  }
  /** How high the ground is drawn at (x, z), in the cell it lies in. */
  const level = (x, z) => {
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    const [u, v] = [x - cx, z - cz];
    const y = (i, j) => weldY(H, W, D, seen, cx, cz, cx + i, cz + j, even);
    return (y(0, 0) * (1 - u) + y(1, 0) * u) * (1 - v) + (y(0, 1) * (1 - u) + y(1, 1) * u) * v;
  };
  return { ground, cliff, third, put, corner, level };
}

/** A picture of numbers, four to a point, that a shader reads between its points. */
export function dataSheet(data, w, h) {
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** For `landMaterial`'s shaders: rgb() of a colour given in 0 to 255, `aa` the size of a pixel in metres, `within` an edge one pixel wide, noise in three directions. */
const LAND_GLSL = `
  #define rgb(r, g, b) (vec3(r, g, b) / 255.0)
  vec3 lin(vec3 c){ return pow(clamp(c, 0.0, 1.0), vec3(2.2)); }
  float aa;
  float within(float d){ return clamp(0.5 - d / aa, 0.0, 1.0); }
  float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0);
    return mix(mix(mix(h31(i), h31(i + e.xyy), f.x), mix(h31(i + e.yyx), h31(i + e.xyx), f.x), f.z), mix(mix(h31(i + e.yxy), h31(i + e.xxy), f.x), mix(h31(i + e.yxx), h31(i + e.xxx), f.x), f.z), f.y); }`;

/**
 * A lit material whose colour is drawn by GLSL, for a den's ground (`walls` false) or its walls. `body` sets `col` (sRGB) and
 * may set `relief` (metres the surface stands proud, for the light), `wet` (0 to 1) and `glow` (light added), from: `w` (world
 * position), `p` (metres from the den's corner), `up` (how far the face looks up), and `top` on the ground or `bed` and `side`
 * on walls (see `easedLand`). `head` is GLSL before it; `uniforms` are declared by their value.
 */
export function landMaterial({ key, walls = false, ox, oz, uniforms = {}, head = '', body, side = THREE.FrontSide }) {
  const material = toonMaterial({ side });
  const kind = (v) => (v?.isTexture ? 'sampler2D' : v?.isVector3 || v?.isColor ? 'vec3' : v?.isVector2 ? 'vec2' : 'float');
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld_; varying vec3 vUp_; ${walls ? 'attribute float aBed; attribute vec3 aSide; varying float vBed; varying vec3 vSide;' : 'attribute float aTop; varying float vTop;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWorld_ = (modelMatrix * vec4(transformed, 1.0)).xyz; vUp_ = normal; ${walls ? 'vBed = aBed; vSide = aSide;' : 'vTop = aTop;'}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld_; varying vec3 vUp_; ${walls ? 'varying float vBed; varying vec3 vSide;' : 'varying float vTop;'}
        ${Object.entries(uniforms).map(([k, u]) => `uniform ${kind(u.value)} ${k};`).join(' ')}
        ${NOISE_GLSL}
        ${LAND_GLSL}
        ${head}`)
      .replace('#include <map_fragment>', `
        aa = max(max(length(dFdx(vWorld_)), length(dFdy(vWorld_))), 1e-4) * 0.8;
        vec3 col = vec3(0.5); float relief = 0.0; float wet = 0.0; vec3 glow = vec3(0.0);
        { vec3 w = vWorld_; vec2 p = w.xz - vec2(${ox.toFixed(1)}, ${oz.toFixed(1)}); float up = normalize(vUp_).y;
          ${walls ? 'float bed = vBed; vec3 side = vSide;' : 'float top = vTop;'}
          ${body} }
        diffuseColor.rgb = lin(col);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(relief), dFdy(relief));
          vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
          normal = normalize(abs(det) * normal - g * clamp(1.4 - aa * 18.0, 0.0, 1.0)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  material.customProgramCacheKey = () => `land-${key}-${walls ? 'walls' : 'ground'}`;
  return material;
}

/** Meshes of `easedLand`'s ground or walls, one to each part that holds anything. */
export function landMeshes(list, name, material, { walls = false } = {}) {
  return list.filter((o) => o.idx.length).map((o) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    for (const [from, attr, n] of walls ? [['bed', 'aBed', 1], ['side', 'aSide', 3]] : [['kind', 'aTop', 1]]) geo.setAttribute(attr, new THREE.Float32BufferAttribute(o[from], n));
    geo.setIndex(o.idx);
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    m.castShadow = walls;
    return m;
  });
}

/** What a den of W by D cells tells its shaders of the lie of the land, as pictures read by linear steps. */
export function gridSheets(W, D) {
  /** Distances from points of a cell to the cells round it that `is` true of, up to `most`: call with (x, z) in that cell. */
  function nearest(most, is) {
    const n = Math.ceil(most);
    const list = [];
    let last = -1;
    return (cx, cz, x, z) => {
      const key = cz * W + cx;
      if (key !== last) {
        last = key;
        list.length = 0;
        for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (is(cx + i, cz + j)) list.push(cx + i, cz + j);
      }
      let best = most;
      for (let k = 0; k < list.length; k += 2) best = Math.min(best, Math.hypot(Math.max(list[k] - x, 0, x - list[k] - 1), Math.max(list[k + 1] - z, 0, z - list[k + 1] - 1)));
      return best;
    };
  }
  /** A sheet of `per` points to the metre over the whole den: `at(cx, cz, x, z)` gives four numbers 0 to 1. */
  function sheetOf(per, at) {
    const w = W * per + 1;
    const h = D * per + 1;
    const data = new Uint8Array(w * h * 4);
    for (let cz = 0; cz < D; cz++) for (let cx = 0; cx < W; cx++) for (let j = 0; j < per + (cz === D - 1); j++) for (let i = 0; i < per + (cx === W - 1); i++) {
      const v = at(cx, cz, cx + (i + 0.01) / per, cz + (j + 0.01) / per);
      if (v) for (let k = 0; k < 4; k++) data[((cz * per + j) * w + cx * per + i) * 4 + k] = sat(v[k]) * 255;
    }
    return dataSheet(data, w, h);
  }
  const uvOf = (per) => `(p * ${(+per).toFixed(1)} + 0.5) / vec2(${(W * per + 1).toFixed(1)}, ${(D * per + 1).toFixed(1)})`;
  return { nearest, sheetOf, uvOf };
}

/** Bog moss in cushions: each its own green, gold or wine red, dark in the gaps between them. `t` 0 to 1 how well it grows here. */
export const MOSS_LAND = `
  vec3 mossOf(vec2 p, float t, out float rise){
    vec2 q = p + (vec2(vn(p * 1.9), vn(p * 1.9 + 9.0)) - 0.5) * 0.6;
    vec2 big = plates(q * 1.9); vec2 small = plates(q * 6.5 + 4.0);
    float dome = smoothstep(0.0, 0.42, big.x) * 0.62 + smoothstep(0.0, 0.5, small.x) * 0.38;
    float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); vec2 r = mat2(0.8, 0.6, -0.6, 0.8) * p;
    float star = vn(r * 23.0) * 0.5 + vn(r.yx * 47.0 + 3.0) * 0.5;
    float kind = vn(p * 0.75 + 17.0) * 0.72 + vn(p * 2.6 + 5.0) * 0.28 + (big.y - 0.5) * 0.12;
    vec3 c = mix(rgb(50.0, 74.0, 34.0), rgb(84.0, 104.0, 42.0), smoothstep(0.25, 0.5, kind)); c = mix(c, rgb(122.0, 128.0, 54.0), smoothstep(0.52, 0.78, kind));
    c = mix(c, rgb(112.0, 58.0, 40.0), smoothstep(0.74, 0.84, vn(p * 0.62 + 51.0) + (big.y - 0.5) * 0.16) * 0.7);
    c *= 0.74 + 0.26 * dome; c *= 1.0 + (star - 0.5) * 0.34 * fine;
    rise = dome * 0.07 + star * 0.006;
    return c * (0.8 + 0.2 * t); }`;
