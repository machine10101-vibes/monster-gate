import * as THREE from 'three';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { segDist, vnoise } from '../data/denPlans.js';
import { VELTHRA_DEN as V } from '../data/velthraDen.js';

/**
 * The land of the Briarheart Hollow: a way worn under an old elm. Its walls are the earth the tree stands in, black loam over
 * matted roots over clay with stones in it, great roots running through all of them and moss hanging over their brows. Underfoot
 * lie moss and the elm's own leaves, roots coming up through both, and round each pool of sap the ground is stained and lit by
 * it. In the hollow, where light comes down the trunk, it is meadow. What stands on it is in velthraProps.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
/** Rows drawn past the end of the map, so that the entry hall is closed behind the gate. */
const BEHIND = 10;
const DD = D + BEHIND;
const f1 = (v) => v.toFixed(1);
const at2 = (o) => `vec2(${f1(o.x - OX)}, ${f1(o.z - OZ)})`;

/** The beds of the bank: `kind` 0 loam, 0.33 matted roots, 0.66 clay with stones in it, 1 a dark seam of old leaves. */
const BEDS = bedPile(20, (k) => {
  const r = (i) => seedHash(0x7e1b, k, i);
  const turn = k % 5;
  const kind = turn === 1 ? 0.33 : turn === 3 ? 0.66 : turn === 4 ? 1 : 0;
  const t = kind === 0 ? 0.8125 + Math.floor(r(1) * 12) * 0.0625 : kind === 1 ? 0.125 : 0.4375 + Math.floor(r(1) * 6) * 0.0625;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.06 + r(3) * 0.08 : kind === 0.33 ? 0.16 + r(3) * 0.08 : kind === 0.66 ? 0.1 + r(3) * 0.06 : 0.01 };
});
const dip = (x, z) => vnoise(x * 0.06, z * 0.06, 101) * 4 + (z * 0.4 - x) * 0.03;
/** Turf that hangs over the edge. */
const BROW = [[0.4, 0.08, -0.4], [0.3, 0.24, 0], [0.12, 0.32, 0.8], [0, 0.18, 2.2]];

const LAY = 4;
const LIT = 2;
const FAR = 2.5;
/** How far from its rim a pool of sap stains the ground, in metres. */
const STAIN = 3;
const { nearest, sheetOf, uvOf } = gridSheets(W, DD);

const HEAD = `
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  mat2 turned(float a){ float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }
  ${MOSS_LAND}
  /** Elm leaves lying as they fell, three deep: the leaf (x, 0 none), its own number (y), its rib (z). */
  vec3 leafOf(vec2 p, float many){ vec3 best = vec3(0.0); vec2 q = p + (vec2(vn(p * 1.3), vn(p * 1.3 + 9.0)) - 0.5) * 0.9;
    for (int k = 0; k < 3; k++) { float f = 2.5 + float(k) * 0.55; vec2 g = turned(0.5 + float(k) * 1.1) * q * f + float(k) * 13.0; vec2 id = floor(g); float luck = h21(id + 3.0); if (luck > many * 0.62) continue;
      vec2 o = fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 6.0)) - 0.5) * 0.42; o = turned(h21(id + 9.0) * 6.283) * o; float long_ = o.x / (0.2 + 0.09 * h21(id + 12.0)); if (abs(long_) > 1.0) continue;
      float half_ = 0.115 * pow(max(1.0 - long_ * long_, 0.0), 0.7) * (1.0 - 0.25 * long_); float d = abs(o.y) - half_; float on = within(d / f);
      if (on > best.x) best = vec3(on, h21(id + 17.0), within((abs(o.y) - 0.008) / f) * 0.6 + smoothstep(0.35, 0.5, abs(fract(long_ * 4.0 + abs(o.y) * 9.0) - 0.5)) * 0.25); }
    return best; }
  /** Roots that run along y, one to each lane of size: how high one stands here (x), which way across it (y), its number (z). */
  vec3 rootsOf(vec2 q, float size, float seed, float many){ vec3 best = vec3(0.0); float lane = floor(q.x / size - 0.5);
    for (int k = 0; k < 2; k++) { float n = lane + float(k); float luck = h21(vec2(n, seed)); float at = q.y * 0.8 / size + n * 7.3; if (luck > many) continue;
      float mid = (n + 0.5 + (h21(vec2(n, seed + 4.0)) - 0.5) * 0.3) * size + (vn(vec2(at * 0.42, seed)) - 0.5) * size * 0.75 + (vn(vec2(at * 1.6, seed + 5.0)) - 0.5) * size * 0.16;
      float wide = size * (0.045 + 0.07 * h21(vec2(n, seed + 2.0))) * smoothstep(0.24, 0.6, vn(vec2(at * 0.3, seed + 9.0))) * (0.8 + 0.4 * vn(vec2(at * 2.3, seed + 3.0))) + 0.001;
      float o = (q.x - mid) / wide; float h = sqrt(max(1.0 - o * o, 0.0)) * smoothstep(0.012, 0.05, wide); if (h > best.x) best = vec3(h, o, n + seed); }
    return best; }
  /** Bark along a root: o across it, run down it. Ridges, and the cracks between them. */
  vec2 barkOf(float o, float run, float n){ float bend = vn(vec2(run * 0.9, n)) * 1.6; float a = abs(fract(o * 1.7 + bend + n * 0.37) - 0.5) * 2.0; float cracks = abs(fract(run * 2.3 + vn(vec2(o * 3.0, run * 2.0 + n)) * 1.4) - 0.5) * 2.0;
    return vec2(smoothstep(0.1, 0.55, a) * (0.72 + 0.28 * smoothstep(0.05, 0.3, cracks)), vn(vec2(o * 7.0 + n, run * 5.0))); }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = lampOn(p); float edge = lay.x * ${f1(FAR)}; float low = 1.0 - step(0.5, top); float sapNear = 1.0 - lay.z;
  float mid = vn(p * 0.33 + 21.0); float ragged = vn(p * 2.1 + 3.0) * 0.6 + vn(p * 6.7) * 0.4; float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 18.0) * 0.5 + vn(p * 39.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0);
  float r = length(p - ${at2(V.hall)}); float shaft = smoothstep(17.0, 4.0, r + (mid - 0.5) * 6.0) * low;
  float trod = smoothstep(0.2, 0.8, lay.y + (ragged - 0.5) * 0.4 + (mid - 0.5) * 0.5) * low; vec3 lit = vec3(0.0);
  // Loam, crumbled, damp and dark.
  float cl = vn(p * 7.5 + vec2(vn(p * 2.0), vn(p * 2.0 + 5.0)) * 2.0); float clod = smoothstep(0.25, 0.75, cl); col = mix(rgb(62.0, 45.0, 30.0), rgb(112.0, 84.0, 54.0), 0.12 + 0.36 * lump + 0.4 * clod * (0.5 + 0.5 * grit)); col *= 1.0 + (grit - 0.5) * 0.34 * fine; col *= mix(1.0, 1.12, trod * (1.0 - clod * 0.5));
  relief = clod * 0.022 + grit * 0.008 + mid * 0.05;
  // Moss, deep by the walls and in the hollow, worn through where the way runs.
  float rm; vec3 moss = mossOf(p, 0.8, rm); moss = mix(moss * vec3(0.86, 1.1, 0.8), rgb(122.0, 162.0, 62.0) * (0.75 + 0.4 * lump), shaft * 0.55);
  float grown = 0.52 + (vn(p * 0.2 + 15.0) - 0.5) * 0.9 + (ragged - 0.5) * 0.24 + smoothstep(1.6, 0.2, edge) * 0.14 + shaft * 0.3 - trod * 0.3 - sapNear * 0.12; if (top > 0.5) grown = 0.7 + (ragged - 0.5) * 0.4;
  float on = smoothstep(0.42, 0.52, grown); col *= 1.0 - 0.3 * smoothstep(0.3, 0.42, grown) * (1.0 - on); col = mix(col, moss, on); relief = mix(relief, rm + 0.05, on);
  // The elm's leaves: thick in the lee of the walls and along the way, thin on the moss.
  float drift = vn(p * 0.45 + 60.0) * 0.6 + vn(p * 1.5 + 9.0) * 0.4; float many = clamp(0.1 + smoothstep(0.4, 0.75, drift) * 0.85 + smoothstep(1.6, 0.3, edge) * 0.25 - shaft * 0.5, 0.04, 0.95);
  vec3 lf = leafOf(p, many); vec3 dead = mix(rgb(122.0, 74.0, 32.0), rgb(186.0, 134.0, 52.0), fract(lf.y * 7.3)); dead = mix(dead, rgb(96.0, 112.0, 42.0), step(0.78, fract(lf.y * 13.7))); dead *= 1.0 - lf.z * 0.35;
  col = mix(col, dead * (0.82 + 0.3 * lump), lf.x * low * mix(0.45, 1.0, fine)); relief += lf.x * 0.018;
  // Petals off the Queen's flowers: a few in the tunnel, a drift of them before her throne.
  float court = smoothstep(15.0, 3.0, length((p - ${at2(V.throne)}) * vec2(0.8, 1.0))) * low; vec2 pg = p * 4.6; vec2 pi = floor(pg); float pk = h21(pi + 31.0); vec2 po = turned(pk * 40.0) * (fract(pg) - 0.5 - (vec2(h21(pi + 2.0), h21(pi + 8.0)) - 0.5) * 0.4);
  float petal = within((length(po * vec2(1.0, 1.7)) - 0.17 - 0.05 * po.x) / 4.6) * step(1.0 - 0.03 - court * 0.42 - 0.05 * low * step(0.6, drift), pk); col = mix(col, mix(rgb(176.0, 34.0, 58.0), rgb(240.0, 128.0, 146.0), smoothstep(-0.1, 0.2, po.x + (pk - 0.8) * 0.4)), petal); relief += petal * 0.012;
  // Flowers of the meadow under the light: white, gold, and the pale green of new clover.
  vec2 fg = p * 2.7; vec2 fi = floor(fg); float fk = h21(fi + 77.0); vec2 fo = (fract(fg) - 0.5 - (vec2(h21(fi + 4.0), h21(fi + 5.0)) - 0.5) * 0.5) / 2.7; float fr = length(fo); float fa = atan(fo.y, fo.x); float head_ = 0.045 + 0.02 * cos(fa * 5.0 + fk * 9.0);
  float flower = within(fr - head_) * step(1.0 - shaft * 0.5 * smoothstep(0.35, 0.6, vn(p * 0.6 + 88.0)), fk); col = mix(col, fk > 0.8 ? rgb(244.0, 244.0, 226.0) : rgb(236.0, 196.0, 74.0), flower); col = mix(col, rgb(222.0, 160.0, 40.0), flower * within(fr - 0.016)); relief += flower * 0.03;
  // Roots through it all, bark worn smooth on top, moss down their sides.
  vec2 rq = p + (vec2(vn(p * 0.21), vn(p * 0.21 + 8.0)) - 0.5) * 5.0; float under = 0.3 + 0.55 * smoothstep(0.35, 0.65, vn(p * 0.16 + 3.0)); vec3 ra = rootsOf(turned(0.9) * rq, 3.4, 11.0, under); vec3 rb = rootsOf(turned(-0.5) * rq + 40.0, 4.3, 27.0, under); bool one_ = ra.x > rb.x; vec3 rt = one_ ? ra : rb; float run = dot(p, one_ ? vec2(0.78, 0.62) : vec2(-0.48, 0.88));
  float root = smoothstep(0.12, 0.4, rt.x) * low * (1.0 - shaft * 0.8); vec2 bk = barkOf(rt.y, run, rt.z); vec3 bark = mix(rgb(54.0, 38.0, 26.0), rgb(126.0, 98.0, 66.0), bk.x * (0.4 + 0.6 * bk.y)); bark = mix(bark, moss, smoothstep(0.25, 0.8, abs(rt.y) + (ragged - 0.5) * 0.9) * 0.6);
  col *= 1.0 - 0.35 * smoothstep(0.0, 0.15, rt.x) * (1.0 - root) * low; col = mix(col, bark, root); relief = mix(relief, rt.x * 0.09 + bk.x * 0.02 + 0.02, root);
  // Sap has soaked into the ground round each pool, and shows in the cracks of it.
  float stain = smoothstep(0.35, 1.0, sapNear + (ragged - 0.5) * 0.25) * low; col = mix(col, rgb(112.0, 62.0, 20.0) * (0.7 + 0.5 * lump), stain * 0.75); wet = stain * 0.6;
  vec2 ck = plates(p * 0.9 + (vec2(vn(p), vn(p + 4.0)) - 0.5) * 0.9); float vein_ = within(ck.x / 0.9 - 0.012 - 0.03 * smoothstep(0.5, 1.0, sapNear)) * smoothstep(0.12, 0.62, sapNear + (vn(p * 0.8 + 90.0) - 0.5) * 0.5) * low * (1.0 - root); float beat = 0.72 + 0.28 * sin(uTime * 0.9 - sapNear * 5.0 + mid * 4.0);
  col = mix(col, rgb(255.0, 176.0, 60.0), vein_ * 0.8); lit += vec3(1.0, 0.36, 0.05) * vein_ * beat * 0.75; lit += vec3(0.42, 0.15, 0.02) * smoothstep(0.55, 1.0, sapNear) * low * 0.35;
  col *= mix(0.6, 1.0, smoothstep(0.0, 1.4, low > 0.5 ? edge : lay.w * ${f1(FAR)}));
  float dapple = smoothstep(0.35, 0.7, vn(p * 0.7 + vec2(uTime * 0.05, 0.0)) * 0.6 + vn(p * 1.9 - vec2(0.0, uTime * 0.04)) * 0.4); float well = smoothstep(12.0, 1.0, r) * low;
  glow = lin(col) * (lamp * 0.5 + vec3(0.7, 0.82, 0.36) * well * (0.25 + 0.55 * dapple)) + lit; col *= 0.92 + 0.22 * dot(lamp, vec3(0.333));`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool mat_ = b.w > 0.16 && b.w < 0.5; bool clay = b.w > 0.5 && b.w < 0.8; bool seam_ = b.w > 0.8;
  float along_ = w.x * 0.8 + w.z * 0.6; vec2 f2 = vec2(along_, w.y); float lump = n3(w * vec3(2.2, 3.0, 2.2)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float foot = w.y - ${f1(FLOOR)}; vec3 lit = vec3(0.0);
  float cl = vn(f2 * vec2(3.1, 5.2) + b.z * 20.0 + lump * 2.0); float clod = smoothstep(0.28, 0.72, cl); col = mix(rgb(54.0, 39.0, 28.0), rgb(106.0, 79.0, 51.0), 0.14 + 0.3 * lump + 0.34 * clod + (b.z - 0.5) * 0.3); col *= 1.0 + (grit - 0.5) * 0.3 * fine; relief = clod * 0.045 + lump * 0.05 + grit * 0.008;
  if (mat_) { // Fine roots matted together.
    float t1 = abs(vn(vec2(along_ * 2.6, w.y * 9.0 + along_)) - 0.5); float t2 = abs(vn(vec2(along_ * 5.5 + 9.0, w.y * 13.0 - along_ * 2.0)) - 0.5); float on = max(within((t1 - 0.06) * 0.2), within((t2 - 0.05) * 0.14)) * fine; col = mix(col * 0.85, mix(rgb(118.0, 90.0, 58.0), rgb(164.0, 134.0, 92.0), cl), on * 0.8); relief += on * 0.03; }
  else if (clay) { col = mix(col, mix(rgb(104.0, 78.0, 52.0), rgb(132.0, 104.0, 72.0), lump), 0.6); vec2 st = plates(f2 * vec2(1.7, 2.2) + 7.0); float stone = step(0.6, st.y) * smoothstep(0.1, 0.17, st.x); col = mix(col, mix(rgb(84.0, 80.0, 70.0), rgb(122.0, 116.0, 100.0), fract(st.y * 9.0)) * (0.8 + 0.3 * smoothstep(0.1, 0.5, st.x)), stone); relief += stone * (0.05 + st.x * 0.12); }
  else if (seam_) { col *= 0.55; relief -= 0.03; }
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - under_ * 0.4; col *= 1.0 + smoothstep(0.12, 0.0, tall - inn) * 0.1;
  // Great roots run through the bank, whatever its beds do, mostly downward.
  vec2 q = f2 + (vec2(n3(w * 0.45), n3(w * 0.45 + 9.0)) - 0.5) * vec2(2.2, 1.0); vec3 ra = rootsOf(vec2(q.x + q.y * 0.18, q.y), 2.3, 5.0, 0.72); vec3 rb = rootsOf(vec2(q.x * 0.9 - q.y * 0.42 + 30.0, q.y), 1.5, 19.0, 0.5); bool big_ = ra.x > rb.x * 0.8; vec3 rt = big_ ? ra : rb; float across = rt.y; float h = rt.x; float root = smoothstep(0.08, 0.36, h);
  vec2 bk = barkOf(across, w.y * 0.8, rt.z); vec3 bark = mix(rgb(50.0, 35.0, 24.0), rgb(124.0, 97.0, 66.0), bk.x * (0.35 + 0.65 * bk.y)); bark = mix(bark, rgb(150.0, 140.0, 116.0), smoothstep(0.62, 0.85, bk.y) * bk.x * 0.4);
  col *= 1.0 - 0.45 * smoothstep(0.0, 0.12, h) * (1.0 - root); col = mix(col, bark, root); relief = mix(relief, h * 0.16 + bk.x * 0.035, root);
  // Moss on every ledge and wherever it is damp, hanging from the brow in tails.
  float rm; vec3 moss = mossOf(vec2(along_, w.y * 1.3 + w.x * 0.4), 0.9, rm) * vec3(0.86, 1.1, 0.8); float shelf = smoothstep(0.2, 0.5, up + (lump - 0.5) * 0.3); shelf = max(shelf, smoothstep(0.6, 0.74, n3(w * vec3(0.8, 0.6, 0.8) + 4.0) * 0.75 + lump * 0.25)); shelf = max(shelf, smoothstep(1.1, 0.0, foot + (lump - 0.5) * 1.4) * step(-0.4, foot));
  float hangs = 0.22 + 0.6 * smoothstep(0.35, 0.75, vn(vec2(along_ * 1.2, 2.0))) + 0.34 * vn(vec2(along_ * 8.0, 5.0)) + 0.14 * vn(vec2(along_ * 21.0, 9.0)); float hang = side.x - hangs; float tails = within(hang);
  col *= 1.0 - 0.4 * within(hang - 0.12); col = mix(col, moss, max(shelf * 0.88, tails)); relief = mix(relief, rm * 0.7 + 0.03, max(shelf, tails)); col = mix(col, moss * 1.25, tails * smoothstep(0.35, 0.0, abs(hang) * 3.0) * 0.5);
  // Sap in the splits of the bark, here and there.
  float split = within((abs(across - 0.15) - 0.12) * 0.16) * root * (big_ ? 1.0 : 0.0) * smoothstep(0.62, 0.72, vn(vec2(along_ * 0.35, w.y * 0.55 + 60.0))) * (1.0 - tails); col = mix(col, rgb(255.0, 178.0, 62.0), split * 0.85); lit += vec3(1.0, 0.36, 0.05) * split * (0.6 + 0.25 * sin(uTime * 0.8 + along_ + w.y));
  col *= mix(0.7, 1.0, smoothstep(0.0, 1.8, foot)) * mix(1.0, 0.66, smoothstep(6.0, 16.0, foot));
  vec3 lamp = lampOn(p) * mix(1.0, 0.35, smoothstep(2.0, 8.0, foot)); glow = lin(col) * lamp * 0.55 + lit; col *= 0.95 + 0.25 * dot(lamp, vec3(0.333));`;

/**
 * The hollow's land. `H` is its heights, `open` its plan, `pools` the sap [x, z, r] (local), `hollow` 1 where ground is drawn that
 * none can walk (under the root columns, behind the throne), `lampAt(x, z)` the light that falls on it. Returns its meshes.
 */
export function buildVelthraLand({ H, open, pools, hollow, lampAt, time }) {
  const land = new Float32Array(W * DD);
  land.set(H);
  //  are models of their own: the floor runs on under them.
  for (let i = 0; i < W * D; i++) if (hollow[i]) land[i] = FLOOR;
  // Earth shuts the hall behind the gate.
  for (let z = D; z < DD; z++) for (let x = 0; x < W; x++) land[z * W + x] = V.wall + vnoise(x * 0.3, z * 0.3, 97) * 2;
  const floorAt = (i) => i < W * D && (open[i] === 1 || hollow[i] === 1);
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < DD ? z * W + x : -1);
  const seen = new Uint8Array(W * DD);
  for (let z = 0; z < DD; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (floorAt(i)) {
      seen[i] = 2;
      continue;
    }
    let near = Math.hypot(x + 0.5 - V.hall.x + OX, z + 0.5 - V.hall.z + OZ) < V.hall.r + 14 && z < V.hall.z - OZ + V.hall.r + 6;
    for (let j = -8; j <= 8 && !near; j++) for (let k = -8; k <= 8 && !near; k++) {
      const c = cell(x + k, z + j);
      near = c >= 0 && floorAt(c);
    }
    seen[i] = near ? 1 : 0;
  }
  const skin = easedLand({ H: land, W, D: DD, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: BEDS.bedAt, inTurn: BEDS.inTurn, dip, parts: 5, lip: 0.4, brow: BROW });
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : land[cell(x, z)] > own + 1.001));
  const wayDist = (x, z) => {
    let d = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) d = Math.min(d, segDist(x, z, ...V.path[k], ...V.path[k + 1]));
    return d;
  };
  const sapDist = (x, z) => {
    let d = STAIN;
    for (const [px, pz, r] of pools) d = Math.min(d, Math.hypot(x - px - 0.5, z - pz - 0.5) - r);
    return Math.max(0, d);
  };
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (!seen[i]) return [1, 0, 1, 1];
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, ramp(3.2, 0.5, wayDist(x, z) + (vnoise(x * 0.36, z * 0.36, 102) - 0.5) * 3), sapDist(x, z) / STAIN, 1];
    own = land[i];
    return [1, 0, 1, higher(cx, cz, x, z) / FAR];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, Math.min(z, D - 0.01)).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: BEDS.sheet() }, uTime: time };
  const groundMat = landMaterial({ key: 'briar', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'briar', walls: true, ox: OX, oz: OZ, uniforms, head: `${BEDS.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, 'velthra-ground', groundMat), ...landMeshes(skin.cliff, 'velthra-walls', wallMat, { walls: true })];
}
