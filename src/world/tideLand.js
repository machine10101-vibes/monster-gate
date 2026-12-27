import * as THREE from 'three';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { TIDE_DEN as V } from '../data/tideDen.js';

/**
 * The land of the Drowned Grotto: the cave's wet rock with the tide's crust on it, the sand and reefs under its water, and
 * the causeway its people laid over them: one smooth outline of fitted slabs, a wave inlaid down both its edges that a light
 * runs along, and the mosaic of the pool's dragon at its end. What stands on it is in tideProps.js and seaProps.js, where in
 * tideDen.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR, water: WATER } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const f1 = (v) => v.toFixed(1);
const f2 = (v) => v.toFixed(2);
const PLAT = [V.platform.x - OX, V.platform.z - OZ, V.platform.r];

/* ------------------------------------------------------------ the way's outline ------------------------------------------------------------ */

/** The stretches of the trail: [from x, from z, dx, dz, length]. */
const LEGS = [];
for (let k = 0; k + 1 < V.path.length; k++) {
  const [[ax, az], [bx, bz]] = [V.path[k], V.path[k + 1]];
  const l = Math.hypot(bx - ax, bz - az);
  LEGS.push([ax, az, bx - ax, bz - az, l]);
}
const ROUNDS = [...V.landings, PLAT];
/** How softly the trail runs out into a landing, and how far its stones reach past where a hunter may stand. */
const SOFT = 1.6;
const PAST = 0.95;
const join2 = (a, b) => {
  const h = Math.max(SOFT - Math.abs(a - b), 0) / SOFT;
  return Math.min(a, b) - h * h * SOFT * 0.25;
};
/** Metres from the edge of the trail, its landings and the platform, less than 0 on them; local cells. */
export function wayEdge(x, z) {
  let best = 1e3;
  for (const [ax, az, dx, dz, l] of LEGS) {
    const t = sat(((x - ax) * dx + (z - az) * dz) / (l * l));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  let s = best - V.halfWidth;
  for (const [cx, cz, r] of ROUNDS) s = join2(s, Math.hypot(x - cx, z - cz) - r);
  return s;
}
/** How far past the causeway's outer face (x, z) lies. */
export const offCauseway = (x, z) => wayEdge(x, z) - PAST;

/** The causeway's floor, cut to its outline, and that outline as loops of points that run with the stone on their left. */
function outline() {
  const top = { pos: [], nor: [], idx: [], kind: [] };
  const after = new Map();
  const key = ([x, z]) => `${x.toFixed(4)},${z.toFixed(4)}`;
  const S = new Float32Array((W + 1) * (D + 1));
  for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) S[z * (W + 1) + x] = offCauseway(x, z);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const C = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([a, b]) => [a, b, S[b * (W + 1) + a]]);
    if (C.every((c) => c[2] >= 0)) continue;
    const poly = [];
    let out = null;
    let back = null;
    C.forEach((a, k) => {
      const b = C[(k + 1) % 4];
      if (a[2] < 0) poly.push([a[0], a[1]]);
      if (a[2] < 0 === b[2] < 0) return;
      const t = a[2] / (a[2] - b[2]);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      poly.push(p);
      if (a[2] < 0) out = p;
      else back = p;
    });
    if (out) after.set(key(out), [out, back]);
    const base = top.pos.length / 3;
    for (const [a, b] of poly) {
      top.pos.push(OX + a, FLOOR + 0.02, OZ + b);
      top.nor.push(0, 1, 0);
      top.kind.push(0);
    }
    for (let k = 1; k + 1 < poly.length; k++) top.idx.push(base, base + k, base + k + 1);
  }
  const loops = [];
  while (after.size) {
    const loop = [];
    let at = after.keys().next().value;
    while (after.has(at)) {
      const [p, q] = after.get(at);
      after.delete(at);
      loop.push(p);
      at = key(q);
    }
    loops.push(loop);
  }
  return { top, loops };
}

/** Places along a loop every `step` metres or so: { x, z, nx, nz } with n the way out over the water. */
function along(loop, step) {
  const n = loop.length;
  const far = [0];
  for (let k = 0; k < n; k++) far.push(far[k] + Math.hypot(loop[(k + 1) % n][0] - loop[k][0], loop[(k + 1) % n][1] - loop[k][1]));
  const count = Math.round(far[n] / step);
  const out = [];
  for (let i = 0, k = 0; i < count; i++) {
    const d = ((i + 0.5) / count) * far[n];
    while (far[k + 1] < d) k++;
    const [a, b] = [loop[k], loop[(k + 1) % n]];
    const l = far[k + 1] - far[k] || 1;
    const t = (d - far[k]) / l;
    // (Which way is out is told a stride to either side, so that stones turn with the bend.)
    const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const e = 0.5;
    const g = [offCauseway(x + e, z) - offCauseway(x - e, z), offCauseway(x, z + e) - offCauseway(x, z - e)];
    const m = Math.hypot(...g) || 1;
    out.push({ x, z, nx: g[0] / m, nz: g[1] / m });
  }
  return out;
}

/* ------------------------------------------------------------ how it is drawn ------------------------------------------------------------ */

/** The cave's rock: thick beds of blue slate, thin black partings, a pale band of old shell here and there. `kind`: 0 slate, 0.33 its rougher beds, 0.66 shell, 1 parting. */
const ROCK = bedPile(16, (k) => {
  const r = (i) => seedHash(0x71de, k, i);
  const turn = k % 6;
  const kind = turn === 5 ? 0.66 : turn === 1 || turn === 3 ? 1 : turn === 2 ? 0.33 : 0;
  const t = kind === 1 ? 0.125 : kind === 0.66 ? 0.25 : 0.5 + Math.floor(r(1) * 9) * 0.0625;
  return { t, tone: r(2), kind, proud: kind === 1 ? 0.02 : kind === 0.66 ? 0.27 : 0.12 + r(3) * 0.14 };
});
const dip = (x, z) => vnoise(x * 0.07, z * 0.07, 296) * 1.8 + (x - z * 0.3) * 0.02;
const BROW = [[0.3, 0.12, -0.3], [0.16, 0.25, 0.1], [0.05, 0.24, 0.8], [0, 0.14, 2.2]];

const LAY = 3;
const LIT = 2;
/** The farthest the sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

const HEAD = `
  ${MOSS_LAND}
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  /** Light the water throws up or down, in a net that never lies still. */
  vec3 netOn(vec2 p, float t){ return vec3(0.1, 0.52, 0.54) * web(p, t) + vec3(0.05, 0.2, 0.22) * web(p * 1.9 + 30.0, t * 1.3) * clamp(1.4 - aa * 16.0, 0.0, 1.0); }
  /** Weed grown over stone in cushions, sea green, dark between them. */
  vec3 matOf(vec2 p, out float rise){ return mossOf(p, 1.0, rise) * vec3(0.62, 1.02, 0.92); }
  /** Weed that hangs, in fine blades. */
  vec3 weedOf(vec2 p){ float b = vn(p * vec2(9.0, 3.0)) * 0.6 + vn(p * vec2(21.0, 6.0)) * 0.4; return mix(rgb(30.0, 62.0, 42.0), rgb(92.0, 124.0, 62.0), b * 0.8 + vn(p * 0.9) * 0.3) * (0.7 + 0.5 * b); }`;

/** The line down the middle of the way, its bends rounded: points { x, z, far }, metres along it. */
const LINE = (() => {
  const out = [];
  const add = (x, z) => out.push({ x, z, far: out.length ? out.at(-1).far + Math.hypot(x - out.at(-1).x, z - out.at(-1).z) : 0 });
  V.path.forEach(([x, z], k) => {
    const [a, b] = [V.path[k - 1], V.path[k + 1]];
    if (!a || !b) return add(x, z);
    const back = ([px, pz]) => {
      const t = 3.2 / Math.hypot(px - x, pz - z);
      return [x + (px - x) * t, z + (pz - z) * t];
    };
    const [p, q] = [back(a), back(b)];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      add((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * x + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * z + t * t * q[1]);
    }
    return null;
  });
  return out;
})();
const LONG = LINE.at(-1).far;
const PER = 4;
/** That line as a picture the floor reads: how far a point lies from it, the swing of the wave there, how far along (0 to 1), how far from the causeway's edge. */
function waySheet() {
  const w = W * PER + 1;
  const h = D * PER + 1;
  const data = new Uint16Array(w * h * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / PER;
    const z = j / PER;
    const s = wayEdge(x, z);
    if (s > PAST + 1) continue;
    let best = 1e3;
    let far = 0;
    for (let k = 0; k + 1 < LINE.length; k++) {
      const [a, b] = [LINE[k], LINE[k + 1]];
      const l = b.far - a.far;
      const t = sat(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (l * l));
      const d = Math.hypot(x - a.x - (b.x - a.x) * t, z - a.z - (b.z - a.z) * t);
      if (d < best) {
        best = d;
        far = a.far + l * t;
      }
    }
    data.set([half(best), half(Math.sin(far * 2.1)), half(far / LONG), half(s)], (j * w + i) * 4);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The mosaic on the platform: a dragon coiled three times about itself in blue glass and gold, its head at the middle. */
const MOSAIC = `
  float rod_(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t) - mix(r0, r1, t); }
  /** The picture at m, metres from its middle, before it is cut into stones: colour, and how much of it is glass (a). */
  vec4 pictureAt(vec2 m){
    float r = length(m); float a = atan(m.y, m.x); float turn = a / 6.2832;
    vec3 c = mix(rgb(16.0, 44.0, 60.0), rgb(30.0, 78.0, 92.0), smoothstep(0.3, 0.75, vn(m * 0.7 + 9.0))); float glass = 0.0;
    // The water it lies in: ripples drawn as rings.
    c = mix(c, rgb(66.0, 138.0, 146.0), smoothstep(0.1, 0.05, abs(fract(r * 1.1 + 0.12 * sin(a * 9.0)) - 0.5)));
    float coil = (r - 1.1) / 2.05 - turn; float body = fract(coil) - 0.5; float lap = floor(coil) + turn; float on = step(1.12, r) * step(r, 7.25);
    float fat = 0.3 * smoothstep(7.4, 5.2, r) * smoothstep(0.9, 2.6, r) + 0.07; float d = (abs(body) - fat) * 2.05;
    // Fins along its back, gold at their points; scales in two blues, a pale belly on the inner side.
    float long_ = a * r; float saw = abs(fract(long_ * 0.9) - 0.5) * 2.0; float fin = d - 0.34 * (1.0 - saw) * step(0.0, body) * smoothstep(1.6, 2.6, r) * smoothstep(7.3, 6.0, r);
    c = mix(c, mix(rgb(40.0, 126.0, 128.0), rgb(236.0, 190.0, 84.0), smoothstep(0.1, 0.3, d)), step(fin, 0.0) * on * step(0.0, d));
    vec2 sc = vec2(long_ * 2.4, body * 2.05 * 4.0); sc.x += 0.5 * mod(floor(sc.y), 2.0); float arc = length(vec2(fract(sc.x) - 0.5, fract(sc.y) - 0.1));
    vec3 hide = mix(rgb(36.0, 104.0, 176.0), rgb(72.0, 190.0, 214.0), smoothstep(0.3, 0.62, arc)); hide = mix(hide, rgb(20.0, 62.0, 122.0), step(0.72, arc));
    float belly = smoothstep(-0.3, -0.62, body / fat); hide = mix(hide, mix(rgb(196.0, 226.0, 208.0), rgb(110.0, 176.0, 178.0), step(0.72, fract(long_ * 1.5))), belly);
    hide = mix(hide, rgb(238.0, 188.0, 78.0), smoothstep(-0.16, -0.12, d)); float in_ = step(d, 0.0) * on; c = mix(c, hide, in_); glass = in_;
    // The neck, the skull, the long jaws, horns laid back, a frill behind the cheek.
    float neck = min(rod_(m, vec2(-1.12, 0.05), vec2(-0.86, 0.5), 0.2, 0.26), rod_(m, vec2(-0.86, 0.5), vec2(-0.3, 0.62), 0.26, 0.34)); float skull = min(neck, min(length((m - vec2(-0.12, 0.44)) * vec2(0.86, 1.0)) - 0.42, rod_(m, vec2(0.1, 0.32), vec2(0.86, 0.02), 0.27, 0.15)));
    float jaw = rod_(m, vec2(-0.02, 0.62), vec2(0.74, 0.42), 0.17, 0.08); float horn_ = min(rod_(m, vec2(-0.2, 0.1), vec2(-0.72, -0.42), 0.1, 0.02), rod_(m, vec2(0.02, 0.06), vec2(-0.3, -0.62), 0.1, 0.02));
    float fr = length(m - vec2(-0.3, 0.62)) - 0.82 + 0.16 * abs(fract(atan(m.y - 0.62, m.x + 0.3) * 2.2) - 0.5) * 2.0; fr = max(fr, -(m.y - 0.7) * 0.8 - (m.x + 0.3) * 0.2);
    float all = min(min(skull, jaw), min(horn_, fr)); c = mix(c, rgb(14.0, 36.0, 50.0), step(all, 0.08) * step(r, 2.2)); c = mix(c, mix(rgb(40.0, 126.0, 128.0), rgb(236.0, 190.0, 84.0), smoothstep(-0.24, -0.02, fr)), step(fr, 0.0));
    c = mix(c, rgb(236.0, 206.0, 132.0), step(min(horn_, jaw), 0.0)); c = mix(c, mix(rgb(238.0, 188.0, 78.0), mix(rgb(40.0, 112.0, 184.0), rgb(84.0, 200.0, 220.0), smoothstep(0.3, 0.7, vn(m * 5.0))), step(skull, -0.07)), step(skull, 0.0)); glass = max(glass, step(skull, 0.0));
    // Round the rim, gold on dark, the wave again; a line of pale shell to either side.
    float rim = step(7.56, r) * step(r, 8.74); float curl = step(abs(r - 8.15 - 0.34 * sin(a * 18.0)), 0.15);
    c = mix(c, mix(rgb(26.0, 58.0, 64.0), rgb(232.0, 184.0, 76.0), curl), rim); c = mix(c, rgb(206.0, 210.0, 194.0), step(min(abs(r - 7.5), abs(r - 8.8)), 0.07)); c = mix(c, mix(rgb(60.0, 92.0, 98.0), rgb(96.0, 128.0, 128.0), step(0.5, fract(a * 23.0))), step(8.87, r));
    return vec4(c, glass); }`;

const CAUSEWAY = `
  vec4 g_ = texture2D(uWay, ${uvOf(PER)}); float way = g_.x; float s = g_.w; vec2 m = p - vec2(${f1(PLAT[0])}, ${f1(PLAT[1])}); float r = length(m);
  float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); float mid = vn(p * 0.37 + 32.0); float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; float ragged = vn(p * 2.4 + 3.0) * 0.6 + vn(p * 7.3) * 0.4;
  vec3 lamp = lampOn(p); vec3 more = vec3(0.0);
  if (r > 9.3) {
    // Slabs fitted by hand, each its own tone, worn pale down the middle of the way.
    vec2 sl = plates(p * 0.58); float gap = sl.x + (ragged - 0.5) * 0.03; float a = sl.y * 31.0; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    col = mix(rgb(52.0, 72.0, 80.0), rgb(92.0, 112.0, 114.0), fract(sl.y * 7.0) * 0.75 + mid * 0.25); col = mix(col, rgb(70.0, 88.0, 74.0), step(0.74, fract(sl.y * 13.0)) * 0.7); col = mix(col, rgb(108.0, 104.0, 96.0), step(0.82, fract(sl.y * 23.0)) * 0.6);
    // The mason's strokes across each, pits the water has eaten, flecks of old shell.
    float stroke = vn(q * vec2(3.0, 34.0)) * 0.6 + vn(q * vec2(7.0, 61.0)) * 0.4; float pit = smoothstep(0.7, 0.8, vn(p * 13.0 + 4.0)) * smoothstep(0.4, 0.7, vn(p * 1.7 + sl.y * 30.0)); float fleck = smoothstep(0.86, 0.92, vn(p * 27.0 + 40.0)) * step(0.4, fract(sl.y * 37.0));
    col *= 0.86 + (0.2 * (stroke - 0.5) + 0.2 * (grit - 0.5)) * fine + 0.26 * lump; col *= 1.0 - 0.4 * pit * fine; col = mix(col, rgb(168.0, 170.0, 152.0), fleck * 0.5 * fine);
    col = mix(col, col * 1.42 + 0.02, smoothstep(2.0, 0.3, way) * smoothstep(0.2, 0.8, lump * 0.5 + mid * 0.5) * 0.6);
    relief = smoothstep(0.02, 0.14, gap) * 0.05 + lump * 0.014 + (stroke * 0.006 - pit * 0.012) * fine;
    // Hairs of cracks across some; the bruised lip where one meets the next.
    float crack = abs(vn(p * 1.25 + sl.y * 60.0) - 0.5); float hair = within((crack - 0.008) * 0.7) * step(0.45, fract(sl.y * 19.0)) * smoothstep(0.03, 0.09, gap); col *= 1.0 - 0.5 * hair; relief -= hair * 0.014;
    col *= 1.0 + 0.24 * smoothstep(0.13, 0.06, gap) * smoothstep(0.035, 0.06, gap);
    float seam = smoothstep(0.052, 0.026, gap); vec3 bed_ = mix(rgb(26.0, 38.0, 42.0), rgb(48.0, 72.0, 46.0), smoothstep(0.35, 0.6, vn(p * 0.8 + 4.0)) * 0.8); col = mix(col, bed_ * (0.7 + 0.5 * grit), seam);
    // Water that has not run off, lying in the hollows.
    float pool = smoothstep(0.6, 0.66, vn(p * 0.4 + 20.0) + (ragged - 0.5) * 0.12); col = mix(col, col * vec3(0.36, 0.48, 0.54), pool * 0.9); relief *= 1.0 - pool * 0.85; wet = pool;
    more = netOn(p * 1.1, uTime) * (0.07 + 0.2 * wet);
    // Weed creeping in from the edge, thickest where nothing treads.
    float rm; vec3 weed = matOf(p, rm); float grown = smoothstep(0.5, 0.58, vn(p * 0.6 + 61.0) * 0.5 + ragged * 0.34 + (lump - 0.5) * 0.12 + smoothstep(-1.5, 0.4, s) * 0.32 - smoothstep(2.6, 1.0, way) * 0.3); col *= 1.0 - 0.3 * smoothstep(0.42, 0.52, grown + 0.4) * (1.0 - grown) * step(0.01, grown); col = mix(col, weed, grown); relief = mix(relief, 0.05 + rm, grown); wet *= 1.0 - grown;
    // The wave, let into a dark band down both edges of the way, and the light that runs along it to the platform.
    float line_ = way - 1.92; float strip = within(abs(line_) - 0.31); float lip = within(abs(abs(line_) - 0.33) - 0.022); float wave = abs(line_ - g_.y * 0.15) - 0.058; float cut_ = within(wave) * strip;
    vec3 band = rgb(30.0, 46.0, 54.0) * (0.82 + 0.36 * step(0.0, g_.y)) * (0.86 + 0.28 * grit); band *= 1.0 - 0.6 * within(abs(g_.y) / 2.1 - 0.011);
    float run = 0.0; float heat = g_.z; for (int k = 0; k < 3; k++) { float at = fract(uTime / 21.0 + float(k) / 3.0) * 1.1; run += smoothstep(0.075, 0.0, at - heat) * step(heat, at); }
    float shown = 1.0 - grown * 0.85; col = mix(col, band, strip * shown); relief = mix(relief, 0.02 - cut_ * 0.02, strip * shown); wet *= 1.0 - strip * 0.7;
    col = mix(col, rgb(172.0, 142.0, 78.0) * (0.7 + 0.5 * lump), lip * shown); col = mix(col, rgb(38.0, 142.0, 156.0), cut_ * shown);
    more += vec3(0.03, 0.34, 0.4) * shown * (cut_ * (0.4 + 2.4 * run) + smoothstep(0.14, 0.0, wave) * strip * 0.4 * run);
    // The bed the kerb is laid on.
    col *= mix(1.0, 0.5, smoothstep(0.15, 0.5, s));
  } else {
    // Cut stones a hand's breadth across, laid in rings about the middle, smaller at the dragon's head; each takes its colour whole from the picture under it.
    float size = r < 2.16 ? 0.08 : 0.12; float row = floor(r / size); float rc = (row + 0.5) * size; float n = max(3.0, floor(6.2832 * rc / (size * 1.12))); float a = atan(m.y, m.x) / 6.2832 + 0.5; float cell = floor(a * n + fract(row * 0.37)); float ac = (cell + 0.5 - fract(row * 0.37)) / n * 6.2832 - 3.1416;
    vec2 q = vec2(abs(fract(a * n + fract(row * 0.37)) - 0.5) * 6.2832 * rc / n, abs(fract(r / size) - 0.5) * size); vec2 half_ = vec2(3.1416 * rc / n, size * 0.5); float gap = min(half_.x - q.x, half_.y - q.y); vec2 id = vec2(cell, row);
    float cutAll = clamp(1.7 - aa * 22.0, 0.0, 1.0); vec4 whole = pictureAt(vec2(cos(ac), sin(ac)) * rc); vec4 loose = cutAll < 1.0 ? pictureAt(m) : whole; vec4 pic = mix(loose, whole, cutAll);
    float luck = h21(id + 3.0); col = pic.rgb * 0.86 * mix(1.0, 0.76 + 0.44 * luck, cutAll); float grout = within(gap - size * 0.075); col = mix(col, rgb(22.0, 34.0, 38.0), grout * mix(0.3, 0.95, cutAll)); relief = (1.0 - grout) * (0.006 + 0.008 * h21(id + 9.0)) * cutAll;
    // Here and there one has come out; the glass gives back the light, one stone brighter than the next.
    float lost = step(0.985, h21(id + 21.0)) * step(0.35, vn(m * 0.8)); col = mix(col, rgb(58.0, 72.0, 72.0), lost * cutAll);
    float pulse = smoothstep(1.3, 0.0, abs(r - fract(uTime / 9.0) * 12.0)); vec3 own = lin(col); more = own * pic.a * (0.25 + 0.6 * luck + 1.3 * pulse) + own * 0.7 * pulse + netOn(p * 0.9, uTime) * 0.12;
    more += vec3(0.4, 0.95, 1.0) * smoothstep(0.17, 0.12, length(m - vec2(0.12, 0.3))) * (0.8 + 0.4 * sin(uTime * 1.3)); wet = 0.22; col *= mix(0.8, 1.0, smoothstep(9.3, 8.6, r));
  }
  glow = lin(col) * lamp * 0.3 + more + wet * (vec3(0.006, 0.018, 0.022) + lamp * 0.03);`;

/** The causeway's side: big squared blocks in courses, the tide's green to a hand above the water, barnacles over it. `bed` runs along it, `side.x` down it. */
const SIDE = `
  float down = side.x; float course = floor(down / 0.42); float inn = fract(down / 0.42) * 0.42; float u = bed + course * 0.57 + h21(vec2(course, 4.0)) * 0.4; float k = floor(u / 1.14); float across_ = fract(u / 1.14) * 1.14; vec2 id = vec2(k, course);
  float lump = n3(w * vec3(2.4, 3.4, 2.4)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float gap = min(min(inn, 0.42 - inn), min(across_, 1.14 - across_)) + (lump - 0.5) * 0.02;
  col = mix(rgb(86.0, 106.0, 112.0), rgb(130.0, 148.0, 146.0), h21(id + 2.0)) * (0.84 + 0.22 * lump + 0.1 * grit * fine); relief = smoothstep(0.0, 0.06, gap) * 0.05 + lump * 0.03; col *= 1.0 + 0.14 * smoothstep(0.07, 0.03, inn); col = mix(col, rgb(28.0, 42.0, 48.0), within(gap - 0.016) * 0.9);
  float tide = w.y - ${f2(WATER)} + (vn(vec2(bed * 0.9, 3.0)) - 0.5) * 0.3; float crust = smoothstep(0.3, 0.14, abs(tide - 0.2)) * smoothstep(0.5, 0.6, vn(vec2(bed, w.y) * 9.0) * 0.6 + vn(vec2(bed, w.y) * 19.0) * 0.4);
  float weed_ = smoothstep(0.24, -0.1, tide + (vn(vec2(bed * 7.0, 1.0)) - 0.5) * 0.5); col = mix(col, weedOf(vec2(bed, w.y * 0.6)), weed_ * 0.85); col = mix(col, rgb(188.0, 186.0, 164.0) * (0.8 + 0.3 * grit), crust * 0.85); relief += crust * 0.02;
  float thread = smoothstep(0.68, 0.76, vn(vec2(bed * 2.6, 9.0))); col *= 1.0 - 0.34 * thread * (1.0 - weed_); wet = max(thread * 0.6, smoothstep(0.5, 0.0, tide)); col *= mix(0.62, 1.0, smoothstep(0.0, 0.16, down));
  glow = lin(col) * lampOn(p) * 0.5 + netOn(vec2(bed, w.y * 1.4) * 0.9, uTime * 1.2) * 0.5 * smoothstep(1.4, 0.1, tide) + wet * vec3(0.01, 0.024, 0.026);`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); float edge = lay.x * ${f1(FAR)}; float reef = lay.y; float off = lay.z * 8.0;
  float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); float mid = vn(p * 0.37 + 32.0); float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; float ragged = vn(p * 2.4 + 3.0) * 0.6 + vn(p * 7.3) * 0.4; vec3 lamp = lampOn(p); vec3 more = vec3(0.0);
  if (top < 0.5) {
    float deep = clamp((${f2(WATER)} - w.y) / 2.4, 0.0, 1.0);
    // Sand drawn up in ripples, with stones and broken shell in its hollows.
    float comb = sin(p.y * 6.0 + vn(p * 0.5) * 10.0 + p.x * 1.4) * 0.5 + 0.5; col = mix(rgb(172.0, 190.0, 160.0), rgb(104.0, 146.0, 138.0), smoothstep(0.0, 0.4, deep)); col = mix(col, rgb(44.0, 84.0, 92.0), smoothstep(0.35, 1.0, deep)); col *= (0.84 + 0.16 * comb) * (0.9 + 0.2 * lump); relief = comb * 0.03;
    vec2 pl = plates(p * 5.0); float peb = smoothstep(0.52, 0.6, vn(p * 0.5 + 8.0) + (ragged - 0.5) * 0.3) * step(0.35, pl.y); vec3 pc = mix(rgb(70.0, 92.0, 98.0), rgb(190.0, 190.0, 168.0), step(0.86, pl.y)) * (0.75 + 0.5 * fract(pl.y * 13.0)); float gap = smoothstep(0.03, 0.2, pl.x); col = mix(col, pc * mix(0.5, 1.0, gap), peb * (1.0 - deep * 0.5)); relief = mix(relief, gap * 0.05, peb);
    // Rock where a reef comes up or a wall goes down, and what was thrown in to carry the causeway.
    vec2 rk = plates(p * 0.95 + 5.0); float rough = max(reef, smoothstep(1.6, 0.5, edge)); float laid = smoothstep(2.6, 1.6, off + (ragged - 0.5) * 1.2); float rock = smoothstep(0.3, 0.6, max(rough, laid) + (ragged - 0.5) * 0.4); float rg = smoothstep(0.02, 0.24, rk.x);
    float rm; vec3 rc = mix(rgb(60.0, 82.0, 90.0), rgb(112.0, 132.0, 132.0), rk.y) * (0.76 + 0.34 * lump) * mix(0.36, 1.0, rg); rc = mix(rc, matOf(p, rm), smoothstep(0.44, 0.62, vn(p * 1.1 + 40.0) + (rk.y - 0.5) * 0.3) * 0.85); rc = mix(rc, mix(rgb(160.0, 84.0, 120.0), rgb(70.0, 160.0, 150.0), step(0.5, fract(rk.y * 7.0))), smoothstep(0.66, 0.74, vn(p * 1.7 + 70.0)) * reef * 0.55);
    col = mix(col, rc, rock); relief = mix(relief, rg * 0.12 + lump * 0.03, rock); col *= mix(0.6, 1.0, smoothstep(0.0, 1.0, edge));
    more = netOn(p * 0.75, uTime * 1.2) * mix(0.95, 0.2, deep) * step(w.y, ${f2(WATER)});
  } else {
    // The tops of the ledges: the bed's own stone, split, wet, green in its hollows.
    vec2 sl = plates(p * 0.8 + vec2(vn(p * 1.3), vn(p * 1.3 + 5.0)) * 0.4); col = mix(rgb(52.0, 72.0, 82.0), rgb(92.0, 114.0, 118.0), sl.y * 0.6 + mid * 0.4) * (0.84 + 0.24 * lump + 0.08 * grit * fine); float gap = smoothstep(0.01, 0.12, sl.x); col *= mix(0.5, 1.0, gap); relief = gap * 0.05 + lump * 0.04;
    float grown = smoothstep(0.5, 0.62, vn(p * 0.55 + 61.0) * 0.7 + ragged * 0.3); float rm; col = mix(col, matOf(p, rm), grown); relief = mix(relief, rm + 0.05, grown); float pool = smoothstep(0.62, 0.7, vn(p * 0.5 + 20.0) + (ragged - 0.5) * 0.14) * (1.0 - grown); col = mix(col, rgb(22.0, 44.0, 52.0), pool * 0.7); wet = pool; relief *= 1.0 - pool;
    col *= mix(0.55, 1.0, smoothstep(0.0, 1.3, edge)); more = netOn(p, uTime) * smoothstep(7.0, 2.0, w.y) * 0.3;
  }
  glow = lin(col) * lamp * 0.5 + more + wet * vec3(0.012, 0.03, 0.034);`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool slate = b.w < 0.5; bool shells = b.w > 0.5 && b.w < 0.8; float along_ = w.x * 0.8 + w.z * 0.6; float drift = vn(w.xz * 0.3 + b.x * 5.0);
  float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); relief = lump * 0.06 + grit * 0.008 * fine;
  if (slate) { // Blue slate, split into leaves that lean one way in this bed and another in the next.
    float lean = (fract(b.z * 7.0) - 0.5) * 0.9; float run = (inn + along_ * lean * 0.3 + vn(vec2(along_ * 0.6, b.x)) * 0.4) * (b.w > 0.2 ? 4.0 : 8.0); float leaf = abs(fract(run) - 0.5) * 2.0; float strong = 0.4 + 0.6 * h21(vec2(floor(run), b.x));
    col = mix(rgb(46.0, 68.0, 80.0), rgb(92.0, 116.0, 124.0), smoothstep(0.1, 0.9, b.z * 0.7 + (drift - 0.5) * 0.7 + 0.12)); col = mix(col, rgb(72.0, 100.0, 92.0), smoothstep(0.55, 0.75, drift) * 0.5); col *= 1.0 - 0.24 * smoothstep(0.6, 0.95, leaf) * strong * fine; relief -= smoothstep(0.7, 1.0, leaf) * 0.02 * strong; }
  else if (shells) { // A bank of old shells, pale, curled ends showing.
    vec2 pl = plates(vec2(along_ * 5.0, w.y * 7.0)); float curl = abs(fract(pl.x * 3.0 + pl.y) - 0.5) * 2.0; col = mix(rgb(148.0, 156.0, 142.0), rgb(196.0, 196.0, 174.0), pl.y) * (0.72 + 0.3 * curl) * smoothstep(-0.1, 0.12, pl.x); relief += smoothstep(0.0, 0.2, pl.x) * 0.04; }
  else col = rgb(26.0, 38.0, 46.0) * (0.8 + 0.4 * lump);
  col *= 0.88 + 0.2 * lump + 0.08 * grit * fine;
  if (!shells && tall > 0.3) { float per = 1.5 + b.z; float u = along_ / per + b.z * 9.0; float k = floor(u); float luck = h21(vec2(k, b.x)); u += (luck - 0.5) * 0.5; float seam = per * 0.5 - abs(fract(u) - 0.5) * per; float cut_ = within(seam - 0.02 - (lump - 0.5) * 0.05); col *= 1.0 - cut_ * 0.5; relief -= cut_ * 0.05; col *= 0.9 + 0.2 * luck; }
  // A dark seam under each bed; its wet upper lip catches the light.
  float seam_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - seam_ * 0.5; col *= 1.0 - smoothstep(0.22, 0.0, inn) * 0.2; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.18;
  // Water running down it in threads, green to either side of them.
  float run_ = vn(vec2(along_ * 1.5, 7.0)) * 0.7 + vn(vec2(along_ * 5.0, w.y * 0.3)) * 0.3; float seep = smoothstep(0.6, 0.69, run_); col = mix(col, weedOf(vec2(along_, w.y * 0.5)), smoothstep(0.5, 0.6, run_) * (1.0 - seep) * 0.5); col = mix(col, col * 0.52, seep * 0.8); wet = seep;
  float slide = smoothstep(0.55, 0.8, vn(vec2(along_ * 5.0, w.y * 1.4 + uTime * 1.5))) * seep; vec3 more = vec3(0.05, 0.14, 0.16) * slide;
  // The tide's crust: a pale line of barnacles, weed hanging under it.
  float tide = w.y - ${f2(WATER)} - 0.55 - vn(vec2(along_ * 0.6, 4.0)) * 0.5; float crust = smoothstep(0.42, 0.12, abs(tide)) * smoothstep(0.5, 0.6, vn(vec2(along_, w.y) * 8.0) * 0.6 + vn(vec2(along_, w.y) * 17.0) * 0.4); float hang = tide + 0.1 + (vn(vec2(along_ * 9.0, 2.0)) - 0.5) * 0.9 + (vn(vec2(along_ * 1.6, 5.0)) - 0.5) * 0.7;
  col = mix(col, weedOf(vec2(along_, w.y * 0.6)), smoothstep(0.02, -0.04, hang) * 0.85); col = mix(col, rgb(190.0, 190.0, 168.0) * (0.75 + 0.35 * grit), crust * 0.85); relief += crust * 0.02;
  // Weed on every ledge.
  float shelf = smoothstep(0.2, 0.5, up) * smoothstep(0.36, 0.5, vn(w.xz * 0.9 + 5.0) + (lump - 0.5) * 0.4); shelf = max(shelf, within(side.x - 0.1 - 0.5 * vn(vec2(along_ * 1.3, 2.0)) * vn(vec2(along_ * 9.0, 5.0)) * 1.6) * smoothstep(0.4, 0.52, vn(vec2(along_ * 0.4, 12.0)))); col = mix(col, weedOf(w.xz * 1.2 + w.y), shelf * 0.85); wet *= 1.0 - shelf;
  // Light thrown up off the water dances on it, fading with height.
  more += netOn(vec2(along_, w.y * 1.3) * 0.8, uTime * 1.2) * smoothstep(8.5, 1.0, w.y) * 0.8;
  // Seams of something living, that brighten and fade together.
  vec2 q = vec2(along_, w.y); q += vec2(vn(q * 0.7), vn(q * 0.7 + 9.0)) * 1.5; float vein_ = abs(vn(q * 0.34 + 3.1) * 0.7 + vn(q * 0.9 + 7.0) * 0.3 - 0.5); float where = smoothstep(0.56, 0.72, vn(vec2(along_, w.y) * 0.13 + 51.0)); float live = (within((vein_ - 0.011) * 1.6) * 0.8 + smoothstep(0.08, 0.0, vein_) * 0.12) * where * (0.55 + 0.45 * sin(uTime * 0.7 + along_ * 0.3)); more += vec3(0.04, 0.62, 0.56) * live;
  float high = w.y - ${f2(WATER)}; col *= mix(1.0, 1.16, smoothstep(3.0, 11.0, high)); vec3 lamp = lampOn(p) * mix(1.0, 0.35, smoothstep(2.0, 7.0, high));
  glow = lin(col) * lamp * 0.55 + more + wet * vec3(0.01, 0.026, 0.03);`;

/**
 * The grotto's land. `H` is what is drawn (the bed under the causeway too), `cave` where there is no rock, `litAt(x, z)` the
 * light that falls there, `reefAt(x, z)` how much of a reef grows, all in local cells. Returns { meshes, kerb }, `kerb` the
 * places of the causeway's edge stones.
 */
export function buildTideLand({ H, cave, litAt, reefAt, time }) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  // What stands within sight of the water: the walls' ledges a few strides in.
  const seen = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    let near = cave[z * W + x] === 1;
    if (near) {
      seen[z * W + x] = 2;
      continue;
    }
    for (let j = -8; j <= 8 && !near; j++) for (let k = -8; k <= 8 && !near; k++) {
      const c = cell(x + k, z + j);
      near = c >= 0 && cave[c] === 1;
    }
    seen[z * W + x] = near ? 1 : 0;
  }
  const skin = easedLand({ H, W, D, ox: OX, oz: OZ, floor: WATER, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 5, brow: BROW });

  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || cave[cell(x, z)] !== 1);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : H[cell(x, z)] > own + 1.001));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, (reefAt(x, z) - 0.5) * 5, offCauseway(x, z) / 8, 0];
    if (!seen[i]) return [1, 0, 1, 0];
    own = H[i];
    return [higher(cx, cz, x, z) / FAR, 0, 1, 0];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...litAt(x, z).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: ROCK.sheet() }, uTime: time };
  const mat = (key, body, head, walls, more = {}) => landMaterial({ key, walls, ox: OX, oz: OZ, uniforms: { ...uniforms, ...more }, head: `${ROCK.glsl}${HEAD}${head}`, body, side: walls ? THREE.DoubleSide : THREE.FrontSide });

  // The causeway: its floor, and its sides down to the bed, a little wider at the foot.
  const { top, loops } = outline();
  const sides = { pos: [], nor: [], idx: [], bed: [], side: [] };
  for (const loop of loops) {
    let u = 0;
    loop.forEach((p, k) => {
      const q = loop[(k + 1) % loop.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const base = sides.pos.length / 3;
      for (const [v, far] of [[p, u], [q, u + l]]) {
        const g = [offCauseway(v[0] + 0.2, v[1]) - offCauseway(v[0] - 0.2, v[1]), offCauseway(v[0], v[1] + 0.2) - offCauseway(v[0], v[1] - 0.2)];
        const m = Math.hypot(...g) || 1;
        for (const [y, out] of [[FLOOR + 0.02, 0], [WATER - 1.4, 0.24]]) {
          sides.pos.push(OX + v[0] + (g[0] / m) * out, y, OZ + v[1] + (g[1] / m) * out);
          sides.nor.push(g[0] / m, 0.08, g[1] / m);
          sides.bed.push(far);
          sides.side.push(FLOOR + 0.02 - y, 0, 0);
        }
      }
      sides.idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
      u += l;
    });
  }
  const meshes = [
    ...landMeshes(skin.ground, 'tide-ground', mat('tide', GROUND, '', false)),
    ...landMeshes(skin.cliff, 'tide-rock', mat('tide', WALLS, '', true), { walls: true }),
    ...landMeshes([top], 'tide-causeway', mat('tide-way', CAUSEWAY, MOSAIC, false, { uWay: { value: waySheet() } })),
    ...landMeshes([sides], 'tide-causeway-side', mat('tide-way', SIDE, '', true), { walls: true }),
  ];
  return { meshes, kerb: loops.flatMap((loop) => along(loop, 1.03)) };
}
