import * as THREE from 'three';
import { NOISE_GLSL } from './denCraft.js';
import { bedPile, dataSheet, easedLand, landMaterial, landMeshes } from './easedLand.js';
import { SURFACE_GLSL } from './waterDetail.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { QUAGMAW_DEN as V } from '../data/quagmawDen.js';

/**
 * The land of the Drowned Fen: banks of cut peat with the moss hanging over their brows, the silt under the water, the landing
 * and its peat cutting, all one skin over the den's grid of heights; and the bog water that lies on it, with the mist. What
 * stands on it is in fenProps.js, where in quagmawDen.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR, water: WATER } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);

/** The peat as it was laid down: black sodden beds, mats of old root that stand proud of them, thin partings of grey silt. */
const PEAT = bedPile(20, (k) => {
  const r = (i) => seedHash(0xfe11, k, i);
  const mat = k % 3 === 1;
  const silt = k % 7 === 5;
  return { t: silt ? 0.125 : mat ? 0.1875 + Math.floor(r(1) * 3) * 0.0625 : 0.375 + Math.floor(r(1) * 7) * 0.0625, tone: r(2), kind: silt ? 1 : mat ? 0.5 : 0, proud: silt ? 0.03 : mat ? 0.13 + r(3) * 0.08 : 0.05 + r(3) * 0.09 };
});
const dip = (x, z) => vnoise(x * 0.09, z * 0.09, 341) * 1.6;
/** Moss hangs further over the brow than turf does. */
const BROW = [[0.4, 0.08, -0.5], [0.26, 0.2, -0.1], [0.12, 0.31, 0.3], [0.03, 0.26, 1], [0, 0.14, 2.4]];

/* ------------------------------------------------ what lies where ------------------------------------------------ */

const LAY = 4;
const WET = 3;
const GLOW = 2;
/** The farthest the first sheet tells of a wall or an edge, and the second of a shore, in metres. */
const FAR = 2.5;
const OUT = 4;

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
const uvOf = (per) => `(p * ${f1(per)} + 0.5) / vec2(${f1(W * per + 1)}, ${f1(D * per + 1)})`;

/* ------------------------------------------------ how it is drawn ------------------------------------------------ */

/** Bog moss in cushions: each its own green, gold or wine red, dark in the gaps between them. `t` 0 to 1 how well it grows here. */
const MOSS_GLSL = `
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
    return c * (0.8 + 0.2 * t); }
  /** Peat: black where it is wet, a warm brown where it has dried, with the threads of what it was. */
  vec3 peatOf(vec3 w, float tone, out float rise){
    float grit = n3(w * 17.0); float lump = n3(w * vec3(3.1, 4.4, 3.1)); float thread = n3(w * vec3(5.0, 46.0, 5.0));
    vec3 c = mix(rgb(46.0, 35.0, 27.0), rgb(86.0, 64.0, 45.0), smoothstep(0.1, 0.9, tone + (lump - 0.5) * 0.5));
    c *= 0.86 + 0.28 * lump; c *= 1.0 + (thread - 0.5) * 0.3 * clamp(1.5 - aa * 30.0, 0.0, 1.0); c *= 0.94 + 0.12 * grit;
    rise = lump * 0.05 + thread * 0.012 + grit * 0.006;
    return c; }
  vec3 lampOn(vec2 p){ return texture2D(uLamp, ${uvOf(GLOW)}).rgb * 2.0; }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)});
  float edge = lay.x * ${f1(FAR)}; float mid = vn(p * 0.45 + 32.0); float ragged = vn(p * 2.4 + 3.0) * 0.6 + vn(p * 7.3) * 0.4;
  float rp; float rm; vec3 peat = peatOf(vec3(p.x, 0.0, p.y), 0.35 + mid * 0.4, rp);
  vec3 lamp = lampOn(p);
  if (top < 0.5 && lay.w < 0.5) {
    // The bed of the fen: silt combed by the slow water, paler in the shallows, drowned leaves and weed on it.
    float out_ = lay.z * ${f1(OUT)};
    float comb = sin((p.y + vn(p * 0.7) * 1.4 + p.x * 0.3) * 9.0) * 0.5 + 0.5;
    col = mix(rgb(142.0, 130.0, 88.0), rgb(84.0, 86.0, 58.0), smoothstep(0.0, 3.0, out_)) * (0.8 + 0.3 * mid);
    col *= 0.93 + 0.1 * comb; relief = comb * 0.012;
    col = mix(col, peat * 1.4, smoothstep(0.55, 0.7, vn(p * 0.6 + 8.0)) * 0.6);
    vec2 pl = plates(p * 4.4); float leaf = step(0.8, pl.y) * smoothstep(0.12, 0.16, pl.x);
    col = mix(col, mix(rgb(96.0, 62.0, 34.0), rgb(140.0, 104.0, 54.0), fract(pl.y * 31.0)), leaf * 0.7);
    col = mix(col, rgb(62.0, 92.0, 48.0), smoothstep(0.6, 0.74, vn(p * 0.9 + 21.0) + (ragged - 0.5) * 0.3) * 0.55);
    col *= mix(0.55, 1.0, smoothstep(0.0, 0.9, edge));
  } else {
    float t = lay.y + (ragged - 0.5) * 0.45;
    vec3 moss = mossOf(p, lay.y, rm);
    // Needles, dead sedge and twigs trodden into the peat.
    vec2 g = p * 5.0; vec2 id = floor(g); float luck = h21(id + 14.0); float turn = luck * 40.0; vec2 q = fract(g) - 0.5; q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q / 5.0;
    float straw = step(0.55, luck) * within(max(abs(q.x) - 0.075, abs(q.y) - 0.006));
    peat = mix(peat, rgb(150.0, 122.0, 74.0) * (0.7 + 0.5 * fract(luck * 17.0)), straw * 0.75);
    if (top < 0.5) {
      // The cutting: bare black peat, scored where the spade went in, row behind row.
      float cut_ = smoothstep(0.0, 0.35, min(min(p.x - 46.7, 52.4 - p.x), min(p.y - 165.8, 174.3 - p.y)) + (ragged - 0.5) * 0.5);
      vec2 c = vec2(p.x + vn(vec2(p.y * 0.8, 3.0)) * 0.2, p.y + vn(vec2(p.x * 0.7, 8.0)) * 0.2) / vec2(0.62, 0.36); c.x += step(0.5, fract(c.y * 0.5)) * 0.5; vec2 e = min(fract(c), 1.0 - fract(c)) * vec2(0.62, 0.36);
      float score = within(min(e.x, e.y) - 0.012);
      peat = mix(peat, peat * (0.66 + 0.2 * h21(floor(c))), cut_); peat *= 1.0 - score * cut_ * 0.55; rp -= score * cut_ * 0.02;
      t = mix(t, 0.0, cut_);
      wet = cut_ * smoothstep(0.45, 0.6, vn(p * 1.3 + 40.0)) * 0.7;
    }
    float on = smoothstep(0.36, 0.44, t);
    col = mix(peat, moss, on); relief = mix(rp, rm + 0.03, on);
    col *= 1.0 - 0.3 * (1.0 - on) * smoothstep(0.24, 0.36, t);
    // Dark where a wall or a step up stands behind, and on the wet rim where the water laps.
    float ao = top > 0.5 ? lay.z * ${f1(FAR)} : edge;
    col *= mix(0.55, 1.0, smoothstep(0.0, 1.1, ao));
    float rim = 1.0 - smoothstep(0.02, 0.14, w.y - ${WATER.toFixed(2)} + (ragged - 0.5) * 0.06);
    col = mix(col, col * vec3(0.5, 0.52, 0.5), rim); wet = max(wet, rim);
    if (top > 0.5) col *= 1.12;
  }
  glow = lin(col) * lamp * 0.2 + wet * lamp * lamp * 0.035;
  col *= 0.82 + 0.3 * dot(lamp, vec3(0.333));`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); bool mat = b.w > 0.25 && b.w < 0.75; bool silt = b.w > 0.75;
  float along_ = w.x * 0.8 + w.z * 0.6; float drift = vn(w.xz * 0.35 + b.x * 5.0); float lump = n3(w * vec3(2.2, 3.4, 2.2));
  float rise; col = peatOf(w, (silt ? 0.6 : mat ? 0.75 : 0.12 + b.z * 0.5) + (drift - 0.5) * 0.5, rise); relief = rise;
  if (mat) { // Old roots matted together: pale threads crossing.
    float th = abs(vn(vec2(along_ * 3.0, w.y * 16.0)) - 0.5); float t2 = abs(vn(vec2(along_ * 6.5 + 9.0, w.y * 22.0 + along_ * 3.0)) - 0.5);
    float on = max(within((th - 0.05) * 0.2), within((t2 - 0.045) * 0.14)) * clamp(1.5 - aa * 24.0, 0.0, 1.0);
    col = mix(col, rgb(128.0, 98.0, 64.0), on * 0.62); relief += on * 0.02; }
  if (silt) col = mix(col, rgb(116.0, 110.0, 90.0) * (0.8 + 0.4 * lump), 0.75);
  // A dark seam under every bed, ragged, and the lumps that have fallen out of the wall.
  float seam = within(inn - 0.03 - (lump - 0.5) * 0.08); col *= 1.0 - seam * 0.45; relief -= seam * 0.03;
  col *= 1.0 - smoothstep(0.2, 0.0, inn) * 0.18;
  float pit = smoothstep(0.7, 0.78, n3(w * vec3(1.5, 2.2, 1.5) + 11.0)); col *= 1.0 - pit * 0.4; relief -= pit * 0.06;
  // Water seeping down the face from the beds, black and shining, rust beside it.
  float run = vn(vec2(along_ * 2.2, 7.0)) * 0.65 + vn(vec2(along_ * 7.0, w.y * 0.35)) * 0.35; float seep = smoothstep(0.6, 0.72, run);
  col = mix(col, col * 0.55, seep * 0.8); wet = seep * 0.7;
  col = mix(col, rgb(122.0, 72.0, 34.0), smoothstep(0.52, 0.6, run) * (1.0 - seep) * 0.32 * smoothstep(0.4, 0.6, drift));
  // Moss on every ledge, and what hangs from the brow: long, uneven, pale at its tips.
  float rm; vec2 q = vec2(along_, w.y * 1.3 + w.x * 0.4); vec3 moss = mossOf(q, 1.0, rm);
  float shelf = smoothstep(0.25, 0.6, up) * smoothstep(0.42, 0.56, vn(w.xz * 1.1 + 5.0) + (lump - 0.5) * 0.4);
  col = mix(col, moss, shelf * 0.9); relief = mix(relief, rm, shelf);
  float hangs = 0.2 + 0.5 * smoothstep(0.35, 0.75, vn(vec2(along_ * 1.3, 2.0))) + 0.34 * vn(vec2(along_ * 9.0, 5.0)) + 0.16 * vn(vec2(along_ * 23.0, 9.0));
  float hang = side.x - hangs; float on = within(hang);
  vec3 beard = mix(moss, rgb(110.0, 136.0, 62.0) * (0.7 + 0.5 * vn(vec2(along_ * 26.0, w.y * 2.0))), smoothstep(0.12, 0.4, side.x)); beard *= 1.0 - 0.3 * smoothstep(-0.05, -0.4, hang) * smoothstep(0.1, 0.3, side.x);
  col *= 1.0 - 0.42 * within(hang - 0.12); col = mix(col, beard, on); relief = mix(relief, rm * 0.6 + 0.03, on); wet *= 1.0 - on;
  // The tide line: black and slimed under it, a pale crust of dried weed over it.
  float foot = w.y - ${WATER.toFixed(2)} + (lump - 0.5) * 0.18;
  col = mix(col, col * vec3(0.52, 0.6, 0.48), smoothstep(0.55, 0.12, foot)); wet = max(wet, smoothstep(0.32, 0.1, foot));
  col = mix(col, rgb(104.0, 116.0, 66.0), smoothstep(0.05, 0.0, abs(foot - 0.36)) * smoothstep(0.45, 0.6, vn(vec2(along_ * 2.4, 1.0))) * 0.5);
  // Lighter low down, where the lanterns reach; dark toward the roof.
  col *= mix(1.15, 0.8, smoothstep(1.0, 9.0, foot));
  vec3 lamp = lampOn(p) * mix(1.0, 0.35, smoothstep(2.0, 7.5, foot));
  glow = lin(col) * lamp * 0.3 + wet * lamp * lamp * 0.03;
  col *= 0.95 + 0.4 * dot(lamp, vec3(0.333));`;

/**
 * The fen's land. `o` tells of the plan (see quagmawDen.js): H (what is drawn), open, wetCell, dry, walk, pool, mire, bank (how
 * far into the peat a cell lies), shore (how far out on the water), `sunk` places [x, z] over which the water is clear, and
 * `lampAt(x, z)` the light that falls there. Returns { meshes, water, mists, corner, time, rage }.
 */
export function buildFenLand({ H, open, wetCell, dry, walk, pool, mire, bank, shore, sunk, lampAt, fog }) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const seen = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) seen[i] = open[i] ? 2 : bank[i] < 9 ? 1 : 0;
  const skin = easedLand({ H, W, D, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: PEAT.bedAt, inTurn: PEAT.inTurn, dip, parts: 5, lip: 0.4, brow: BROW });

  /* The sheets. */
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || !open[cell(x, z)]);
  const land = nearest(OUT, (x, z) => !wetCell(x, z));
  let own = 0;
  const lower = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : H[cell(x, z)] < own - 1.001));
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : H[cell(x, z)] > own + 1.001));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    const mid = vnoise(x * 0.21, z * 0.21, 311) * 0.75 + vnoise(x * 0.6, z * 0.6, 312) * 0.25;
    if (open[i]) {
      const firm = dry[i] || walk[i];
      return [wall(cx, cz, x, z) / FAR, dry[i] ? ramp(0.3, 0.62, mid) * 0.9 : walk[i] ? 0.5 : 0, firm ? 0 : land(cx, cz, x, z) / OUT, firm ? 1 : 0];
    }
    if (!seen[i]) return [1, 0.6, 1, 1];
    own = H[i];
    // Moss right out over the edges, bare peat in patches behind.
    const d = lower(cx, cz, x, z);
    return [d / FAR, Math.max(ramp(0.32, 0.56, mid), ramp(0.9, 0.3, d)), higher(cx, cz, x, z) / FAR, 1];
  });
  const lamps = sheetOf(GLOW, (cx, cz, x, z) => [...lampAt(OX + x, OZ + z).map((v) => v / 2), 1]);
  // (Smoothed between the middles of cells, so depth has no steps in it.)
  const deepAt = (x, z) => {
    let [far, deep] = [0, 0];
    const [bx, bz] = [Math.floor(x - 0.5), Math.floor(z - 0.5)];
    const [u, v] = [x - 0.5 - bx, z - 0.5 - bz];
    for (const [i, j, k] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
      const c = cell(bx + i, bz + j);
      if (c < 0 || !wetCell(bx + i, bz + j)) continue;
      far += Math.min(12, shore[c]) * k;
      if (pool[c] || mire[c]) deep += k;
    }
    return Math.min(1, (far / 7) * 0.55 + deep * 0.55);
  };
  const bog = sheetOf(WET, (cx, cz, x, z) => {
    if (!wetCell(cx, cz)) return [0, deepAt(x, z), 0, 0];
    let clear = 0;
    for (const [sx, sz] of sunk) clear = Math.max(clear, 1 - Math.hypot(OX + x - sx, OZ + z - sz) / 3.8);
    const lair = Math.max(0, 1 - Math.hypot(OX + x - V.nest.x, OZ + z - V.nest.z) / 17);
    return [land(cx, cz, x, z) / OUT, deepAt(x, z), Math.min(1, clear * 1.5), lair * lair];
  });

  const uniforms = { uLay: { value: lay }, uLamp: { value: lamps }, uBeds: { value: PEAT.sheet() } };
  const groundMat = landMaterial({ key: 'fen', ox: OX, oz: OZ, uniforms, head: MOSS_GLSL, body: GROUND });
  const wallMat = landMaterial({ key: 'fen', walls: true, ox: OX, oz: OZ, uniforms, head: `${PEAT.glsl}${MOSS_GLSL}`, body: WALLS, side: THREE.DoubleSide });
  const meshes = [...landMeshes(skin.ground, 'quagmaw-ground', groundMat), ...landMeshes(skin.cliff, 'quagmaw-peat', wallMat, { walls: true })];

  /* The water: one sheet over every wet cell and a cell into the banks round it, a strip to each run of them. */
  const pos = [];
  const idx = [];
  const near = (x, z) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (wetCell(x + i, z + j)) return true;
    return false;
  };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!near(x, z)) continue;
    let e = x;
    while (e < W && e - x < 12 && near(e, z)) e++;
    const n = pos.length / 3;
    for (const [cx, cz] of [[x, z], [x, z + 1], [e, z + 1], [e, z]]) pos.push(OX + cx, WATER, OZ + cz);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    x = e - 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const time = { value: 0 };
  const rage = { value: 0 };
  const sheets = { uTime: time, uBog: { value: bog }, uLamp: uniforms.uLamp };
  const water = new THREE.Mesh(geo, waterMaterial({ ...sheets, uRage: rage, uFog: { value: new THREE.Color(fog) } }));
  water.name = 'quagmaw-water';
  water.renderOrder = 3;
  const mists = [[0.55, 0.2, 1], [1.5, 0.1, -0.7]].map(([lift, amount, drift], k) => {
    const mist = new THREE.Mesh(geo, mistMaterial(sheets, lift, amount, drift));
    mist.name = 'quagmaw-mist';
    mist.renderOrder = 4 + k;
    return mist;
  });
  return { meshes, water, mists, corner: skin.corner, time, rage };
}

/* ------------------------------------------------ the water ------------------------------------------------ */

const SHEET_VERT = `
  uniform float uLift; varying vec3 vW; varying float vDist;
  void main(){ vec4 w = modelMatrix * vec4(position.x, position.y + uLift, position.z, 1.0); vW = w.xyz; vDist = distance(cameraPosition, w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const SHEET_HEAD = `
  varying vec3 vW; varying float vDist; uniform float uTime; uniform sampler2D uBog; uniform sampler2D uLamp;
  ${NOISE_GLSL}
  vec3 lampOn(vec2 p){ return texture2D(uLamp, ${uvOf(GLOW)}).rgb * 2.0; }`;

/**
 * Bog water: the colour of strong tea and clear over the silt of the shallows, jade out on the open water (light enough that a
 * hunter in dark armour and the hydra's dark back stand out on it), near black only in the pools. A slow swell bends what it
 * mirrors: the dark roof, and every lantern and wisp near it, drawn out in broken streaks. Duckweed lies along the banks leaf by
 * leaf and in thin drifts on the cavern's water; rings lap off the banks and spread where gas breaks the surface; pools of pale
 * light fall through the roof and drift; marsh-light wells up out of the mire where the hydra lies; and over each drowned
 * thing the water is clear. All worked from World 1's clock.
 */
function waterMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...uniforms, uLift: { value: 0 } },
    vertexShader: SHEET_VERT,
    fragmentShader: `
      uniform float uRage; uniform vec3 uFog;
      ${SURFACE_GLSL}
      ${SHEET_HEAD}
      /** Leaves of duckweed over \`cover\` of the water: how much of one is here (x) and its luck (y). */
      vec2 leaves(vec2 p, float per, float cover, float aa){
        vec2 g = p * per; vec2 id = floor(g); float luck = h21(id + 3.0);
        vec2 o = fract(g) - 0.5 - (vec2(h21(id + 7.0), h21(id + 9.0)) - 0.5) * 0.4;
        float on = clamp(0.5 - (length(o) - 0.2 - 0.18 * h21(id + 5.0)) / max(aa * per, 0.02), 0.0, 1.0) * step(1.0 - cover, luck);
        return mix(vec2(on, h21(id + 11.0)), vec2(cover * 0.34, 0.5), smoothstep(0.25, 0.9, aa * per)); }
      void main(){
        vec2 p = vW.xz - vec2(${f1(OX)}, ${f1(OZ)}); float t = uTime;
        float aa = max(length(dFdx(p)), length(dFdy(p))) * 0.8;
        vec4 bog = texture2D(uBog, ${uvOf(WET)});
        float shore = bog.x * ${f1(OUT)}; float deep = bog.y; float clear = bog.z; float lair = bog.w;
        // The swell, and which way the surface leans.
        vec3 r = waterRipple(p * 0.62, t * 0.3, clamp(1.2 - aa * 9.0, 0.0, 1.0) * 0.5);
        float calm = 0.05 + 0.05 * smoothstep(0.2, 2.5, shore);
        vec3 n = normalize(vec3(-r.y * calm, 1.0, -r.z * calm)); vec3 eye = normalize(cameraPosition - vW);
        float fres = 0.04 + 0.96 * pow(max(1.0 - max(dot(n, eye), 0.0), 0.0), 4.0);
        float a = vn(p * 0.35 + vec2(t * 0.05, t * 0.03)); float b = vn(p * 0.9 - vec2(t * 0.07, -t * 0.04));
        // How open the water is here: 0 in the shallows and the narrow fen, 1 out on the cavern's water.
        float wide = smoothstep(0.3, 0.52, deep);
        vec3 col = mix(vec3(0.15, 0.2, 0.085), vec3(0.075, 0.175, 0.135), smoothstep(0.0, 0.5, deep));
        col = mix(col, vec3(0.024, 0.07, 0.075), smoothstep(0.62, 1.0, deep));
        col *= 0.78 + 0.32 * a + 0.22 * r.x;
        // Pools of pale light that fall through the roof on to the open water and drift, and slow shoals of murk between them.
        float shaft = smoothstep(0.5, 0.7, vn(p * 0.085 + vec2(t * 0.006, -t * 0.004)) * 0.8 + vn(p * 0.33 + 2.7) * 0.2);
        col += vec3(0.075, 0.115, 0.08) * shaft * (0.65 + 0.35 * b) * wide;
        col += vec3(0.02, 0.07, 0.055) * smoothstep(0.42, 0.8, vn(p * 0.22 - vec2(t * 0.02, t * 0.012))) * deep;
        // What it mirrors: the dark roof, paler where light comes through it, and the lamps, sought along the way a ray leaves the water.
        vec3 ray = reflect(-eye, n); vec2 far_ = ray.xz / max(ray.y, 0.22);
        vec3 lamp = lampOn(p); vec3 seen = lampOn(p + far_ * 1.1) * 0.6 + lampOn(p + far_ * 2.4) * 0.4;
        col = mix(col, vec3(0.05, 0.085, 0.066) + vec3(0.08, 0.13, 0.1) * shaft, clamp(fres * 1.6, 0.0, 0.7));
        float gleam = smoothstep(0.42, 0.95, r.x + 0.28 * r.z - 0.12 * r.y);
        col += seen * (0.05 + 0.1 * a + 0.42 * gleam) + seen * seen * gleam * 0.16 + lamp * 0.03;
        col += vec3(0.16, 0.36, 0.28) * smoothstep(0.72, 1.12, r.x + 0.4 * r.z) * (0.2 + 0.4 * shaft + 0.2 * wide);
        // Rings lapping off whatever stands in the water, and the line of silt and froth they leave there.
        float lap = smoothstep(2.0, 0.15, shore); float wave = sin(shore * 9.0 - t * 1.5 + a * 6.0 + b * 3.0);
        col += vec3(0.24, 0.38, 0.29) * smoothstep(0.78, 1.0, wave) * lap * 0.34;
        float froth = smoothstep(0.2, 0.0, shore - 0.1 * b) * smoothstep(0.35, 0.62, vn(p * 5.0 + vec2(t * 0.08, 0.0)) + 0.2 * wave);
        col = mix(col, vec3(0.34, 0.36, 0.2), froth * 0.6);
        // Rings spreading where a bubble of gas breaks the open water: one to each patch of it, somewhere new each time.
        vec2 g = floor(p / 3.4); vec2 f = p / 3.4 - g; float gs = h21(g + 11.0); float turn = t * (0.14 + gs * 0.1) + gs * 7.0; float cyc = floor(turn); float ph = turn - cyc;
        vec2 mid = 0.32 + 0.36 * vec2(h21(g + cyc * 0.37), h21(g.yx + cyc * 0.61 + 5.0)); float gd = distance(f, mid) * 3.4;
        float drop = (smoothstep(0.07, 0.0, abs(gd - ph * 1.05)) + 0.5 * smoothstep(0.05, 0.0, abs(gd - ph * 0.55))) * (1.0 - ph) * step(0.4, h21(g + cyc + 2.0));
        col += vec3(0.26, 0.44, 0.36) * drop * 0.45 * smoothstep(0.2, 0.4, deep);
        // The marsh-light under the mire: a glow from below, and slow bright veins of gas moving through it.
        float vein = smoothstep(0.06, 0.0, abs(vn(p * 0.42 + r.yz * 0.05 + vec2(t * 0.03, -t * 0.022)) - 0.5)) * (0.6 + 0.4 * sin(t * 0.9 + a * 6.0));
        vec3 gas = mix(vec3(0.07, 0.36, 0.28), vec3(0.9, 0.35, 0.05), uRage);
        col += gas * lair * (0.36 + 0.6 * vein); col += vec3(0.9, 0.35, 0.05) * uRage * (gleam * 0.4 + smoothstep(0.7, 1.0, wave) * lap * 0.4 + 0.04);
        // Over a drowned thing the water is clear, and pale with the silt round it.
        col = mix(col, vec3(0.18, 0.27, 0.2), clear * 0.2);
        // Duckweed: rafts along the banks and thin drifts on the open water, dull and never thick (the marks of an attack are bright
        // green, and must not be mistaken for it), and none over the mire. It rides the swell, and is lit like anything that floats.
        vec2 q = p + r.yz * 0.02 + vec2(sin(t * 0.21 + p.y * 0.4), cos(t * 0.17 + p.x * 0.4)) * 0.05;
        float field = vn(q * 0.5) * 0.75 + vn(q * 1.7 + 3.1) * 0.25 + smoothstep(2.4, 0.3, shore) * 0.24;
        float raft = smoothstep(0.62, 0.84, field) * smoothstep(0.55, 0.3, deep); float strew = smoothstep(0.66, 0.8, vn(vec2(q.x * 0.15, q.y * 0.5) + 9.0)) * wide * (1.0 - smoothstep(0.1, 0.45, lair)) * smoothstep(0.9, 0.7, deep) * 0.4;
        float cover = max(raft * 0.9, strew); vec2 l1 = leaves(q, 9.0, cover, aa); vec2 l2 = leaves(q + 4.3, 15.0, cover * 0.8, aa); vec2 leaf = l1.x > l2.x ? l1 : l2;
        vec3 green = mix(vec3(0.1, 0.16, 0.035), vec3(0.24, 0.31, 0.085), leaf.y) * (0.8 + lamp * 0.35);
        col = mix(col, green, leaf.x);
        col = mix(col, uFog, smoothstep(26.0, 84.0, vDist) * 0.9);
        float alpha = mix(0.58, 0.92, smoothstep(0.0, 0.7, deep)) - smoothstep(0.5, 0.0, shore) * 0.3 - clear * 0.45 + fres * 0.3;
        gl_FragColor = vec4(col, clamp(max(alpha, max(leaf.x, froth * 0.7)), 0.0, 1.0));
      }`,
  });
}

/** Marsh mist lying on the water in a drifting sheet: thin where the fen is narrow, gathering over the open water, lit by what shines up into it. */
function mistMaterial(sheets, lift, amount, drift) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...sheets, uLift: { value: lift }, uAmt: { value: amount }, uDrift: { value: drift } },
    vertexShader: SHEET_VERT,
    fragmentShader: `
      uniform float uAmt; uniform float uDrift;
      ${SHEET_HEAD}
      void main(){
        vec2 p = vW.xz - vec2(${f1(OX)}, ${f1(OZ)}); float t = uTime * uDrift;
        float m = vn(p * 0.11 + vec2(t * 0.04, -t * 0.03)) * 0.6 + vn(p * 0.29 - vec2(t * 0.06, t * 0.01)) * 0.4;
        float a = smoothstep(0.38, 0.8, m) * smoothstep(0.3, 2.4, texture2D(uBog, ${uvOf(WET)}).x * ${f1(OUT)}) * uAmt * smoothstep(2.0, 7.0, vDist);
        gl_FragColor = vec4(mix(vec3(0.30, 0.44, 0.36), vec3(0.50, 0.80, 0.66), m) + lampOn(p) * 0.44, a);
      }`,
  });
}
