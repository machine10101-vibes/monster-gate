import * as THREE from 'three';
import { NOISE_GLSL } from './denCraft.js';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { DARKSYCLE_DEN as V, darksycleWayDist } from '../data/darksycleDen.js';

/**
 * The land of the Darksycle Den: violet slate split into flags and worn pale down the middle of the way, scree and gloam moss
 * along the walls, rings raked round the lair by a tail, the nest of black glass with the moon lying on it as a crescent, and
 * the rock of the cave in its beds. Dusk runs through all of it as light in the cracks, and every few seconds a beat of the
 * dragon's heart goes out along them from the nest to the gate. What stands on it is in darksycleProps.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);

/** The rock's beds: `kind` 0 violet slate, 0.33 pale shale that stands proud, 0.66 basalt worn back, 1 a thin seam of dusk glass. */
const ROCK = bedPile(24, (k) => {
  const r = (i) => seedHash(0xda5c, k, i);
  const turn = k % 7;
  const kind = turn === 1 || turn === 4 ? 0.33 : turn === 2 || turn === 6 ? 0.66 : turn === 5 ? 1 : 0;
  const t = kind === 0 ? 0.625 + Math.floor(r(1) * 8) * 0.0625 : kind === 0.33 ? 0.25 + Math.floor(r(1) * 5) * 0.0625 : kind === 0.66 ? 0.4375 + Math.floor(r(1) * 6) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.13 + r(3) * 0.08 : kind === 0.33 ? 0.24 + r(3) * 0.09 : kind === 0.66 ? 0.05 + r(3) * 0.04 : 0 };
});
const dip = (x, z) => vnoise(x * 0.07, z * 0.07, 74) * 3.6 + (z - x * 0.6) * 0.03;
/** The brow: broken off short, a lip of shale over it. */
const BROW = [[0.3, 0.1, -0.35], [0.2, 0.25, 0], [0.07, 0.27, 0.6], [0, 0.18, 1.8]];

/** Metres along the cave to each turn of the way, and from the gate to the nest. */
const LENS = [0];
for (let k = 1; k < V.path.length; k++) LENS.push(LENS[k - 1] + Math.hypot(V.path[k][0] - V.path[k - 1][0], V.path[k][1] - V.path[k - 1][1]));
const ALL = LENS.at(-1) + V.lair.r;
/** How far along the cave a point is: 0 at the gate, 1 at the nest. */
function wayTo(x, z) {
  if (Math.hypot(x - V.lair.x, z - V.lair.z) < V.lair.r + 1) return Math.max(0, 1 - Math.hypot(x - V.nest.x, z - V.nest.z) / ALL);
  let best = Infinity;
  let at = 0;
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [dx, dz] = [V.path[k + 1][0] - ax, V.path[k + 1][1] - az];
    const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const far = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (far < best) {
      best = far;
      at = LENS[k] + (LENS[k + 1] - LENS[k]) * t;
    }
  }
  return at / ALL;
}

const LAY = 4;
const LIT = 2;
/** The farthest the first sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

/** Metres from the edge of the nearest pool, less than 0 in it: the same line for the water and for the stone it wets. */
const POOLS = `
  float poolAt(vec2 p){ float d = 99.0; ${V.pools.map(([x, z, r]) => `d = min(d, length(p - vec2(${f1(x)}, ${f1(z)})) - ${f1(r)});`).join(' ')}
    return d - 0.55 - (vn(p * 0.62 + 31.0) - 0.5) * 0.9 - (vn(p * 2.3) - 0.5) * 0.16; }`;

const HEAD = `
  ${MOSS_LAND}
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  /** The heart: a beat every eight seconds, a softer one close behind, running from the nest to the gate. */
  float heart(float way){ float run = 1.12 - fract(uTime / 8.0) * 1.3;
    return smoothstep(0.055, 0.0, abs(way - run)) + 0.6 * smoothstep(0.045, 0.0, abs(way - run - 0.09)); }
  /** Metres (times per) to the nearest line between scattered points, true right up to where three of them meet. */
  float splits(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; vec2 va = vec2(0.0); vec2 vb = vec2(9.0);
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = c + 0.12 + 0.76 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; vb = va; a = d; va = o; } else if (d < b) { b = d; vb = o; } }
    return (b - a) * 0.5 / max(length(vb - va), 0.05); }
  /** Cracks with dusk in them: how deep in one (x), the light in it (y), the light it throws beside it (z). */
  vec3 dusk(vec2 q, float per, float rare, float seed){
    vec2 s = q + (vec2(vn(q * 0.8 + seed), vn(q * 0.8 + 9.0 + seed)) - 0.5) * 1.3 + (vec2(vn(q * 4.1), vn(q * 4.1 + 5.0)) - 0.5) * 0.2;
    float d = splits(s * per + seed) / per; float here = smoothstep(rare, rare + 0.12, vn(q * 0.17 + 40.0 + seed) * 0.72 + vn(q * 0.6 + seed) * 0.28);
    float wide = 0.006 + 0.034 * here * vn(q * 1.7 + 3.0) * vn(q * 5.0);
    return vec3(within(d - wide - 0.026) * here, (within(d - wide) * 0.4 + 0.9 * within(d - wide * 0.45)) * here, smoothstep(0.36, 0.0, d) * here); }
  vec3 duskLight(vec3 v, float way){ float beat = heart(way); float strong = mix(0.55, 1.0, way * way) * (0.7 + 1.7 * beat);
    return mix(vec3(0.34, 0.06, 0.95), vec3(0.8, 0.4, 1.0), min(1.0, v.y * v.y * 0.3 + 0.6 * beat)) * v.y * strong * 1.2 + vec3(0.17, 0.03, 0.5) * v.z * v.z * strong * 0.2; }
  /** Gloam moss: sea-green cushions, a spore alight in it here and there. */
  vec3 gloamOf(vec2 p, out float rise, out float spore){ vec3 c = mossOf(p, 1.0, rise); float l = dot(c, vec3(0.3, 0.5, 0.2));
    vec2 id = floor(p * 5.0); vec2 o = fract(p * 5.0) - 0.5 - (vec2(h21(id + 2.0), h21(id + 6.0)) - 0.5) * 0.6;
    spore = within((length(o) - 0.1) / 5.0) * step(0.86, h21(id + 11.0)) * (0.55 + 0.45 * sin(uTime * 0.9 + h21(id) * 6.28));
    return l * mix(vec3(0.5, 1.22, 1.16), vec3(0.86, 0.72, 1.4), smoothstep(0.55, 0.75, vn(p * 0.5 + 70.0))); }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = lampOn(p); float way = lay.z;
  float edge = lay.x * ${f1(FAR)}; float mid = vn(p * 0.35 + 21.0); float ragged = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.1 + 11.0);
  float grit = vn(p * 18.0) * 0.5 + vn(p * 39.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0);
  // Slate, split along its grain into flags; each lies a little its own way and has its own tone.
  vec2 q = p + (vec2(vn(p * 0.9), vn(p * 0.9 + 6.0)) - 0.5) * 0.7; vec2 fl = plates(q * vec2(0.62, 0.78)); float gap = fl.x * 0.7;
  float turned_ = fl.y * 40.0; vec2 g = mat2(cos(turned_), sin(turned_), -sin(turned_), cos(turned_)) * p;
  float split = vn(vec2(g.x * 0.8, g.y * 6.0) + fl.y * 90.0); float step_ = smoothstep(0.46, 0.5, split) * 0.5 + smoothstep(0.66, 0.7, split) * 0.5;
  col = mix(rgb(70.0, 60.0, 100.0), mix(rgb(104.0, 90.0, 140.0), rgb(78.0, 80.0, 122.0), step(0.62, fl.y)), step(0.3, fl.y)) * (0.86 + 0.14 * step_ + 0.12 * (mid - 0.5) + 0.12 * (grit - 0.5) * fine);
  float joint = within(gap - 0.003 - 0.045 * ragged * smoothstep(0.3, 0.8, vn(p * 0.8 + 14.0))); relief = step_ * 0.02 + grit * 0.004 + smoothstep(0.0, 0.12, gap) * 0.035 + sin(g.x * 1.3) * 0.012; col *= 1.0 + 0.12 * smoothstep(0.12, 0.04, gap); col *= mix(0.8, 1.0, smoothstep(0.0, 0.05, gap));
  // The middle of the way: worn smooth and pale by feet and by claws, their scratches still in it.
  float trod = smoothstep(0.24, 0.8, lay.y + (ragged - 0.5) * 0.4 + (mid - 0.5) * 0.4); col = mix(col, rgb(136.0, 122.0, 170.0) * (0.9 + 0.12 * lump + 0.08 * (grit - 0.5) * fine), trod * 0.62); relief = mix(relief, smoothstep(0.0, 0.2, gap) * 0.03, trod * 0.8);
  { vec2 c = p * 0.46; vec2 id = floor(c); float luck = h21(id + 51.0); float a = luck * 37.0; vec2 s = (fract(c) - 0.5) / 0.46; s = mat2(cos(a), sin(a), -sin(a), cos(a)) * s; s.y += s.x * s.x * 0.16;
    float rake = within(abs(fract(s.y / 0.14 + 0.5) - 0.5) * 0.14 - 0.017 * (1.0 - abs(s.x) * 1.5)) * step(abs(s.y), 0.27) * step(abs(s.x), 0.62) * step(0.66, luck); col = mix(col, rgb(44.0, 36.0, 66.0), rake * 0.6 * max(trod, 0.4)); relief -= rake * 0.02; }
  // Broken stone where nothing walks, and gravel run together in the hollows.
  float scree = smoothstep(0.54, 0.66, vn(p * 0.29 + 68.0) + (ragged - 0.5) * 0.3 + smoothstep(1.4, 0.2, edge) * 0.26 - trod * 0.4); vec2 sq = p + (vec2(vn(p * 2.6), vn(p * 2.6 + 4.0)) - 0.5) * 0.3;
  vec2 pb = plates(sq * 3.1 + 2.0); vec2 pc = plates(sq * 8.5 + 6.0); float big = step(0.5, pb.y); pb.x = mix(pc.x, pb.x, big); pb.y = mix(pc.y, pb.y * 2.0 - 1.0, big); float chip = smoothstep(0.0, 0.42, pb.x);
  vec3 bits = mix(rgb(66.0, 56.0, 94.0), mix(rgb(108.0, 94.0, 142.0), rgb(82.0, 84.0, 124.0), step(0.66, pb.y)), step(0.42, pb.y)) * (0.84 + 0.26 * fract(pb.y * 17.0)) * mix(0.62, 1.1, chip);
  col = mix(col, mix(rgb(38.0, 32.0, 56.0), bits, smoothstep(0.02, 0.1, pb.x)), scree); relief = mix(relief, chip * 0.07, scree); joint *= 1.0 - scree; col = mix(col, rgb(26.0, 21.0, 42.0), joint * 0.75);
  float r = length(p - vec2(${f1(V.nest.x)}, ${f1(V.nest.z)})); float glass = 0.0; float hall = smoothstep(22.0, 19.0, r) * (1.0 - step(0.5, top));
  if (hall > 0.0) {
    // Rings raked in the floor by the sweep of its tail: four furrows side by side, broken off and begun again.
    float a = atan(p.y - ${f1(V.nest.z)}, p.x - ${f1(V.nest.x)}); float turn = (r + vn(p * 0.24 + 5.0) * 2.2) / 4.2; float k = floor(turn); float s = (fract(turn) - 0.5) * 4.2; float n = vn(vec2(a * 2.6 + k * 5.0, k));
    float on = smoothstep(0.34, 0.5, n) * smoothstep(7.8, 8.8, r) * hall; float f = abs(fract(s / 0.27) - 0.5) * 0.27; float inn = step(abs(s), 0.54);
    float cut_ = within(f - 0.045 - 0.025 * ragged) * inn * on; float burr = within(abs(f - 0.092) - 0.016) * inn * on * step(0.4, ragged); col = mix(col, rgb(34.0, 28.0, 54.0), cut_ * 0.8); col = mix(col, rgb(150.0, 136.0, 184.0), burr * 0.6); relief += burr * 0.015 - cut_ * 0.05; scree *= 1.0 - inn * on;
    // The step round the nest: the heads of basalt columns, and on it the nest, black glass broken in shells.
    float ring = smoothstep(${f1(V.step.r)} + 0.3, ${f1(V.step.r)} - 0.1, r + (ragged - 0.5) * 0.5);
    vec2 hx = plates(p * 1.15 + 8.0); float head = smoothstep(0.02, 0.1, hx.x); vec3 basalt = mix(rgb(50.0, 44.0, 78.0), rgb(86.0, 78.0, 122.0), hx.y) * (0.9 + 0.16 * lump) * mix(0.3, 1.0, head) * (1.0 + 0.24 * smoothstep(0.2, 0.08, hx.x) * head); col = mix(col, basalt, ring); relief = mix(relief, head * (0.03 + hx.y * 0.05), ring);
    glass = smoothstep(${f1(V.nest.r)} + 0.35, ${f1(V.nest.r)} - 0.05, r + (ragged - 0.5) * 0.6);
    vec2 sh = plates(p * 0.72 + vec2(vn(p * 0.8), vn(p * 0.8 + 4.0)) * 0.7 + 3.0); float ta = sh.y * 40.0; float tilt = dot(p, vec2(cos(ta), sin(ta))); float lip = smoothstep(0.0, 0.06, sh.x); vec2 hair = plates(p * 2.3 + sh.y * 30.0);
    vec3 obs = mix(rgb(22.0, 16.0, 40.0), rgb(58.0, 44.0, 98.0), sh.y) * mix(0.35, 1.0, lip) * (0.84 + 0.3 * vn(vec2(tilt * 2.2, sh.y * 9.0))); obs += rgb(120.0, 104.0, 190.0) * (within(abs(sh.x - 0.075) - 0.008) * 0.6 + within(hair.x - 0.012) * step(0.55, vn(p * 1.1 + 6.0)) * 0.22);
    col = mix(col, obs, glass); relief = mix(relief, lip * 0.04 + tilt * (0.03 + 0.05 * fract(sh.y * 13.0)), glass); trod *= 1.0 - ring; scree *= 1.0 - ring;
  }
  // Gloam moss along the foot of the walls and over the tops, thick where the caps stand.
  float rm; float spore; vec3 moss = gloamOf(p, rm, spore); float damp = max(smoothstep(1.2, 0.1, edge + (ragged - 0.5) * 1.1), smoothstep(0.62, 0.76, vn(p * 0.24 + 88.0) + (lay.w - 0.4) * 0.5 * (1.0 - step(0.5, top)))) * (1.0 - trod) * (1.0 - smoothstep(10.0, 8.0, r));
  if (top > 0.5) damp = 0.3 + 0.5 * smoothstep(0.4, 0.6, mid);
  float grown = smoothstep(0.42, 0.56, damp + (lump - 0.5) * 0.5); col = mix(col, moss, grown); relief = mix(relief, rm + 0.03, grown); spore *= grown;
  // The dusk-pools' stone: black under the water, wet round it, a crust of salts where it dries.
  float pool = top < 0.5 ? poolAt(p) : 9.0; float under = smoothstep(0.05, -0.25, pool); col = mix(col, rgb(24.0, 20.0, 46.0) * (0.7 + 0.6 * lump), under); grown *= 1.0 - under; spore *= 1.0 - under;
  col = mix(col, rgb(176.0, 164.0, 212.0), within(abs(pool - 0.34 - (ragged - 0.5) * 0.2) - 0.035 * lump) * 0.6); wet = smoothstep(0.42, 0.1, pool + (ragged - 0.5) * 0.2) * (1.0 - under); col *= 1.0 - wet * 0.5;
  col *= mix(0.5, 1.0, smoothstep(0.0, 1.5, top > 0.5 ? lay.w * ${f1(FAR)} : edge)); if (top > 0.5) col *= 0.86;
  // Light: dusk in the cracks, what the crystal and the caps shed, mist lying in the hollows of the floor.
  vec3 v = dusk(p, 0.36, mix(0.5, 0.3, glass), 0.0) * (1.0 - scree * 0.75) * (1.0 - grown) * (1.0 - under) * (top > 0.5 ? 0.5 : 1.0); col *= 1.0 - v.x * 0.8; relief -= v.x * 0.03;
  float mist = vn(p * 0.16 + vec2(uTime * 0.03, uTime * 0.021)) * vn(p * 0.4 - vec2(uTime * 0.05, 0.0));
  glow = lin(col) * lamp * 0.7 + duskLight(v, way) + vec3(0.2, 1.0, 0.86) * spore * 0.6 + (vec3(0.16, 0.1, 0.36) * smoothstep(0.2, 0.6, mist) * 0.12 + wet * vec3(0.02, 0.018, 0.06)) * (1.0 - step(0.5, top));
  // The moon on the nest: a crescent, dimmed now and then by cloud.
  if (hall > 0.0) { vec2 m = p - vec2(${f1(V.nest.x)}, ${f1(V.nest.z)}); float soft = 0.12 + aa; float moon = smoothstep(soft, -soft, length(m) - 7.1) * smoothstep(-soft, soft, length(m - vec2(1.5, -1.9)) - 5.9);
    float cloud = 0.62 + 0.38 * vn(vec2(uTime * 0.09, 2.0)); glow += (vec3(0.022, 0.03, 0.075) + lin(col) * vec3(0.42, 0.56, 1.0)) * moon * cloud; glow += glass * moon * vec3(0.03, 0.045, 0.12) * (0.4 + 0.6 * smoothstep(0.4, 0.7, vn(p * 1.4 + vec2(uTime * 0.05, 0.0)))) * cloud; }`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool shale = b.w > 0.16 && b.w < 0.5; bool basalt = b.w > 0.5 && b.w < 0.8; bool seam = b.w > 0.8; vec4 lay = texture2D(uLay, ${uvOf(LAY)}); float way = lay.z;
  float along_ = w.x * 0.8 + w.z * 0.6; float drift = vn(w.xz * 0.28 + b.x * 5.0); float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float foot = w.y - ${f1(FLOOR)}; vec3 lit = vec3(0.0);
  // (Plum in the low rock, cold where it climbs to the moon.)
  float high = smoothstep(6.0, 16.0, foot);
  if (shale) { // Pale shale in thin leaves.
    float leaf = fract((inn + vn(vec2(along_ * 0.7, b.x)) * 0.06) * 13.0); col = mix(rgb(112.0, 94.0, 148.0), rgb(146.0, 130.0, 182.0), b.z * 0.6 + (drift - 0.5) * 0.6 + 0.2) * (0.9 + 0.14 * lump); col *= 1.0 - 0.26 * step(0.8, leaf) * fine; relief = leaf * 0.02 * fine + lump * 0.03; }
  else if (basalt) { // Basalt, in small columns.
    vec2 pl = plates(vec2(along_ * 2.1, w.y * 0.7 + b.z * 9.0)); float gap = smoothstep(0.02, 0.14, pl.x); col = mix(rgb(44.0, 38.0, 68.0), rgb(66.0, 58.0, 98.0), pl.y) * (0.86 + 0.2 * lump) * mix(0.45, 1.0, gap); relief = gap * 0.05; }
  else if (seam) { col = rgb(40.0, 26.0, 72.0); relief = lump * 0.02; }
  else { // Slate: it breaks off in steps along its grain.
    float lean = (fract(b.z * 7.0) - 0.5) * 0.7; float s = vn(vec2(along_ * 0.55, (inn + along_ * lean * 0.3) * 4.6 + b.x)); float st = smoothstep(0.44, 0.48, s) * 0.5 + smoothstep(0.64, 0.68, s) * 0.5;
    col = mix(rgb(74.0, 60.0, 106.0), rgb(98.0, 84.0, 136.0), b.z * 0.6 + (drift - 0.5) * 0.7 + 0.2) * (0.82 + 0.2 * st + 0.1 * (lump - 0.5) + 0.1 * (grit - 0.5) * fine); relief = st * 0.05 + lump * 0.03; }
  if (shale || (!basalt && !seam)) { float per = shale ? 0.8 : 1.5 + b.z; float u = along_ / per + b.z * 9.0; float luck = h21(vec2(floor(u), b.x)); u += (luck - 0.5) * 0.5 + (inn - 0.4) * (luck - 0.5) * 0.7 / per + (lump - 0.5) * 0.16; float cut_ = within(per * 0.5 - abs(fract(u) - 0.5) * per - 0.012 - (grit - 0.5) * 0.02) * step(0.52, h21(vec2(floor(u + 0.5), b.x + 3.0))); col *= 1.0 - cut_ * 0.5; relief -= cut_ * 0.04; }
  col = mix(col, col * vec3(0.78, 1.0, 1.16), high);
  // A dark line under each bed; its upper lip catches the light.
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - under_ * 0.5; col *= 1.0 - smoothstep(0.25, 0.0, inn) * 0.18; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.2;
  // Dusk: the glass seam alight for a stretch and dark for the next, and cracks that climb from it.
  if (seam) { float on = smoothstep(0.48, 0.62, vn(vec2(along_ * 0.32, b.x * 3.0)) + (vn(vec2(along_ * 3.4, b.x)) - 0.5) * 0.3); float core = smoothstep(0.0, 0.05, min(inn, tall - inn)); lit += mix(vec3(0.24, 0.06, 0.7), vec3(0.9, 0.5, 1.0), core * 0.5 + 0.4 * heart(way)) * on * core * mix(0.35, 0.9, way * way) * (0.6 + 1.4 * heart(way)); }
  vec3 v = dusk(vec2(along_, w.y * 0.8), 0.36, 0.5, 11.0); col *= 1.0 - v.x * 0.8; relief -= v.x * 0.03; lit += duskLight(v, way) * 0.8;
  // Damp that weeps down it, and what grows in the damp; moss on every ledge.
  float run = vn(vec2(along_ * 1.3, 7.0)) * 0.7 + vn(vec2(along_ * 5.0, w.y * 0.3)) * 0.3; float seep = smoothstep(0.62, 0.7, run); col *= 1.0 - seep * 0.32; wet = seep * 0.5;
  float rm; float spore; vec3 moss = gloamOf(vec2(along_, w.y * 1.3 + w.x * 0.4), rm, spore); float shelf = smoothstep(0.25, 0.6, up) * smoothstep(0.38, 0.52, vn(w.xz * 0.9 + 5.0) + (lump - 0.5) * 0.4);
  shelf = max(shelf, smoothstep(0.7, 0.8, n3(w * vec3(0.5, 0.8, 0.5) + 3.0) + (lump - 0.5) * 0.3) * 0.85); shelf = max(shelf, smoothstep(0.6, 0.05, foot + (lump - 0.5) * 0.7) * 0.9);
  float hangs = 0.12 + 0.5 * smoothstep(0.45, 0.8, vn(vec2(along_ * 0.9, 2.0))) + 0.24 * vn(vec2(along_ * 8.0, 5.0)); shelf = max(shelf, within(side.x - hangs) * step(0.3, vn(vec2(along_ * 0.5, 9.0))));
  col = mix(col, moss, shelf); relief = mix(relief, rm + 0.02, shelf); wet *= 1.0 - shelf; lit *= 1.0 - shelf;
  col *= mix(0.6, 1.0, smoothstep(0.0, 1.8, foot)) * mix(1.0, 1.1, smoothstep(3.0, 11.0, foot));
  vec3 lamp = lampOn(p) * mix(1.0, 0.35, smoothstep(2.0, 7.0, foot)); glow = lin(col) * lamp * 0.75 + lit + vec3(0.2, 1.0, 0.86) * spore * shelf * 0.6 + wet * vec3(0.014, 0.012, 0.04);`;

/** The den's land. `H` is its heights, `open` its plan, `lampAt(x, z)` the light that falls on the stone (local cells). Returns its meshes. */
export function buildDarksycleLand({ H, open, lampAt, time }) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const seen = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    // (The roof's columns stand on the floor too.)
    if (open[i] || H[i] <= FLOOR + 0.01) {
      seen[i] = 2;
      continue;
    }
    let near = Math.hypot(x + 0.5 - V.lair.x, z + 0.5 - V.lair.z) < V.lair.r + 16;
    for (let j = -8; j <= 8 && !near; j++) for (let k = -8; k <= 8 && !near; k++) {
      const c = cell(x + k, z + j);
      near = c >= 0 && open[c] === 1;
    }
    seen[i] = near ? 1 : 0;
  }
  const skin = easedLand({ H, W, D, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 5, lip: 0.3, brow: BROW });
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : H[cell(x, z)] > own + 1.001));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (!seen[i]) return [1, 0, 0, 1];
    if (seen[i] === 2) {
      const caps = V.hollows[0];
      return [wall(cx, cz, x, z) / FAR, ramp(3.5, 0.7, darksycleWayDist(x, z) + (vnoise(x * 0.36, z * 0.36, 75) - 0.5) * 3), wayTo(x, z), ramp(caps.r + 3, caps.r - 3, Math.hypot(x - caps.x, z - caps.z))];
    }
    own = H[i];
    return [1, 0, wayTo(x, z), higher(cx, cz, x, z) / FAR];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, z).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: ROCK.sheet() }, uTime: time };
  const groundMat = landMaterial({ key: 'darksycle', ox: OX, oz: OZ, uniforms, head: `${POOLS}${HEAD}`, body: GROUND });
  const wallMat = landMaterial({ key: 'darksycle', walls: true, ox: OX, oz: OZ, uniforms, head: `${ROCK.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, 'darksycle-ground', groundMat), ...landMeshes(skin.cliff, 'darksycle-rock', wallMat, { walls: true })];
}

/** Dusk-water: still, near black, the moon's colour in its sheen and slow rings on it, a lit edge where it meets the stone. */
export function buildDuskWater(time) {
  const pos = [];
  const idx = [];
  for (const [x, z, r] of V.pools) {
    const base = pos.length / 3;
    const n = 28;
    pos.push(OX + x, FLOOR + 0.045, OZ + z);
    for (let k = 0; k < n; k++) pos.push(OX + x + Math.cos((k / n) * Math.PI * 2) * (r + 1.5), FLOOR + 0.045, OZ + z + Math.sin((k / n) * Math.PI * 2) * (r + 1.5));
    for (let k = 0; k < n; k++) idx.push(base, base + 1 + ((k + 1) % n), base + 1 + k);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vW; uniform float uTime;
      ${NOISE_GLSL}
      ${POOLS}
      void main(){
        vec2 p = vW.xz; float d = poolAt(p - vec2(${f1(OX)}, ${f1(OZ)})); if (d > 0.02) discard;
        float a = vn(p * 0.8 + vec2(uTime * 0.1, uTime * 0.06));
        float b = vn(p * 1.3 - vec2(uTime * 0.07, uTime * 0.09));
        vec3 col = mix(vec3(0.004, 0.003, 0.016), vec3(0.016, 0.011, 0.06), a);
        col += vec3(0.12, 0.3, 0.5) * smoothstep(0.045, 0.0, abs(a - b)) * 0.26;
        // A drop falls somewhere in each 3 m of water every few seconds and rings outward, a second ring inside the first.
        vec2 c = floor(p / 3.0);
        float seed = h21(c);
        float t = fract(uTime * (0.16 + seed * 0.1) + seed);
        vec2 at = (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.7) * 3.0;
        float far = length(p - at);
        float ring = (smoothstep(0.07, 0.0, abs(far - t * 1.7)) + 0.5 * smoothstep(0.05, 0.0, abs(far - t * 1.2))) * (1.0 - t);
        col += vec3(0.4, 0.28, 0.9) * ring * 0.4;
        // The edge: a thread of light on the stone, the bed showing through the shallows.
        float lip = smoothstep(0.09, 0.02, abs(d + 0.07)) * (0.55 + 0.45 * a);
        col = mix(col, vec3(0.1, 0.055, 0.34), smoothstep(-0.9, 0.0, d) * 0.4) + vec3(0.2, 0.1, 0.55) * lip * 0.7;
        gl_FragColor = vec4(col, mix(0.95, 0.5, smoothstep(-0.8, 0.0, d)) * smoothstep(0.02, -0.06, d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'darksycle-dusk-water';
  mesh.renderOrder = 3;
  return mesh;
}
