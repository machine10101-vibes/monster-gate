import * as THREE from 'three';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { SOBEKAR_DEN as V } from '../data/sobekarDen.js';

/**
 * The land of the Primeval Basin: the gorge's walls of banded sandstone with their fossils, the jungle's floor between them, the
 * scraped earth of the nesting grounds, the sand and the plunge pool under the basin's water, all one skin over the den's grid
 * of heights. What stands on it is in gorgeProps.js, where in sobekarDen.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);

/**
 * The rock as it was laid down: thick beds of ochre sandstone, soft red mudstone that has weathered back between them, ribs of
 * grey limestone with the dead of an old sea in them, thin partings of dark shale. `kind`: 0 mud, 0.33 sand, 0.66 lime, 1 shale.
 */
const ROCK = bedPile(24, (k) => {
  const r = (i) => seedHash(0x50be, k, i);
  const turn = k % 5;
  const kind = turn === 0 || turn === 3 ? 0.33 : turn === 1 ? 0 : turn === 2 ? 0.66 : 1;
  const t = kind === 0.33 ? 0.8 + Math.floor(r(1) * 9) * 0.0625 : kind === 0 ? 0.5 + Math.floor(r(1) * 6) * 0.0625 : kind === 0.66 ? 0.3125 + Math.floor(r(1) * 4) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0.33 ? 0.17 + r(3) * 0.09 : kind === 0 ? 0.03 : kind === 0.66 ? 0.26 + r(3) * 0.08 : 0.02 };
});
const dip = (x, z) => vnoise(x * 0.06, z * 0.06, 295) * 2.2 + (x + z * 0.4) * 0.012;
/** The jungle's turf hangs over the brow, roots and all. */
const BROW = [[0.42, 0.06, -0.4], [0.24, 0.22, -0.1], [0.1, 0.32, 0.4], [0.02, 0.24, 1.2], [0, 0.12, 2.6]];

const LAY = 4;
const LIT = 2;
/** Where the gorge gives way to the basin's sand, in metres down the den. */
const MOUTH = 68.4;
/** The farthest the first sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

const HEAD = `
  ${MOSS_LAND}
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  /** Sun that comes down through the leaves far overhead, in patches that shift with them. */
  float dapple(vec2 p){ vec2 q = p + vec2(sin(uTime * 0.23), cos(uTime * 0.19)) * 0.35; float t = uTime * 0.05;
    float big = smoothstep(0.42, 0.7, vn(q * 0.16 + 4.0)); float leaf = vn(q * 0.9 + t) * 0.6 + vn(q * 2.1 - t * 1.4) * 0.4;
    return big * smoothstep(0.46, 0.62, leaf); }
  /** Fallen leaves, \`per\` to the metre: how much of one is here (x), its luck (y), the shade under its edge (z). */
  vec3 litter(vec2 p, float per, float cover, float seed){
    vec2 g = p * per + seed; vec2 id = floor(g); float luck = h21(id + 3.0 + seed); float a = luck * 47.0;
    vec2 o = fract(g) - 0.5 - (vec2(h21(id + 7.0), h21(id + 9.0)) - 0.5) * 0.3; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * o / per;
    float l = (0.3 + 0.14 * h21(id + 5.0)) / per; float t = clamp(o.x / l * 0.5 + 0.5, 0.0, 1.0); float w = l * 0.42 * sin(3.1416 * pow(max(t, 0.0), 0.8));
    float d = max(abs(o.y) - w, abs(o.x) - l); float on = step(1.0 - cover, h21(id + 11.0 + seed));
    float rib = 1.0 - 0.3 * within(abs(o.y) - 0.004);
    return vec3(within(d) * on * rib, luck, smoothstep(0.03, 0.0, d) * on); }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)});
  float edge = lay.x * ${f1(FAR)}; float mid = vn(p * 0.37 + 32.0); float ragged = vn(p * 2.4 + 3.0) * 0.6 + vn(p * 7.3) * 0.4;
  float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); float lump = vn(p * 3.3 + 11.0);
  vec3 lamp = lampOn(p); float sun = dapple(p);
  float shore = lay.w + (ragged - 0.5) * 0.34 + (mid - 0.5) * 0.3;
  if (top < 0.5 && shore > 0.5) {
    // The basin's bed: river sand drawn up in ripples, gravel in its hollows, darker and greener toward the plunge pool.
    float deep = lay.z; float line_ = p.y * 5.2 + vn(p * 0.55) * 9.0 + p.x * 0.9; float comb = sin(line_) * 0.5 + 0.5;
    col = mix(rgb(206.0, 190.0, 142.0), rgb(176.0, 158.0, 112.0), mid) * (0.9 + 0.14 * lump);
    col *= 0.9 + 0.14 * comb * (1.0 - deep); relief = comb * 0.022 * (1.0 - deep);
    vec2 pl = plates(p * 7.5); float stone = smoothstep(0.56, 0.68, vn(p * 0.42 + 8.0) + (ragged - 0.5) * 0.24);
    vec3 peb = mix(rgb(124.0, 116.0, 102.0), mix(rgb(158.0, 106.0, 74.0), rgb(190.0, 180.0, 158.0), step(0.6, pl.y)), step(0.3, pl.y)) * (0.8 + 0.4 * fract(pl.y * 13.0));
    float gap = smoothstep(0.0, 0.2, pl.x); col = mix(col, peb * mix(0.72, 1.0, gap), stone * 0.85); relief = mix(relief, smoothstep(0.0, 0.4, pl.x) * 0.05, stone);
    col = mix(col, rgb(74.0, 108.0, 62.0) * (0.8 + 0.4 * ragged), smoothstep(0.62, 0.74, vn(p * 0.7 + 21.0) + (ragged - 0.5) * 0.3) * 0.7);
    col = mix(col, rgb(52.0, 78.0, 66.0) * (0.7 + 0.5 * lump), smoothstep(0.1, 1.0, deep) * 0.86);
    col *= mix(0.62, 1.0, smoothstep(0.0, 1.2, edge)); sun *= 0.5;
    // The wet lip of the sand, and what the water has left along it.
    col *= mix(0.6, 1.0, smoothstep(0.5, 0.62, shore)); wet = smoothstep(0.8, 0.6, shore) * 0.3;
  } else {
    // Black loam and what lies on it; moss wherever nothing walks; slabs of the sandstone where the rain has washed it bare.
    vec3 loam = mix(rgb(62.0, 46.0, 30.0), rgb(96.0, 72.0, 46.0), smoothstep(0.2, 0.8, lump * 0.6 + mid * 0.4)) * (0.86 + 0.24 * grit * fine + 0.1 * (1.0 - fine));
    float trod = smoothstep(0.5, 0.78, lay.y + (ragged - 0.5) * 0.5 + (mid - 0.5) * 0.3); float nest = top < 0.5 && lay.w < 0.2 ? smoothstep(0.3, 0.62, lay.z + (ragged - 0.5) * 0.34) : 0.0;
    float rm; float t = smoothstep(0.14, 0.36, vn(p * 0.52 + 61.0) * 0.72 + ragged * 0.28); vec3 moss = mossOf(p, 1.0, rm) * vec3(0.9, 1.26, 0.9);
    // Low fern and clover among it, brighter, in drifts.
    vec3 cl_ = litter(p, 7.0, 0.7, 61.0); moss = mix(moss, mix(rgb(66.0, 118.0, 44.0), rgb(118.0, 168.0, 66.0), cl_.y), cl_.x * smoothstep(0.42, 0.66, vn(p * 0.44 + 77.0)) * clamp(1.6 - aa * 30.0, 0.35, 1.0));
    col = loam; relief = lump * 0.05 + grit * 0.006;
    // The slabs: their own bed's colour, split by the damp, moss creeping in from every crack.
    vec2 sl = plates(p * 0.62 + vec2(vn(p * 1.1), vn(p * 1.1 + 5.0)) * 0.3); float bare = smoothstep(0.56, 0.64, vn(p * 0.21 + 14.0) + (sl.y - 0.5) * 0.3);
    vec3 slab = mix(rgb(146.0, 122.0, 92.0), mix(rgb(158.0, 104.0, 74.0), rgb(130.0, 126.0, 112.0), step(0.6, sl.y)), step(0.3, sl.y)) * (0.84 + 0.2 * lump + 0.1 * grit * fine);
    float crack = abs(vn(p * 1.7 + sl.y * 40.0) - 0.5); slab *= 1.0 - 0.45 * within((crack - 0.012) * 0.6);
    float rim = smoothstep(0.03, 0.12, sl.x + (ragged - 0.5) * 0.12); float on = bare * rim * (1.0 - nest);
    col = mix(col, slab, on); relief = mix(relief, 0.07 + lump * 0.012, on); t = mix(t, t * smoothstep(0.5, 0.05, sl.x) * 0.9, bare * rim);
    // The way down the middle, trodden to bare earth by three-toed feet, wet where it lies low.
    vec3 path_ = mix(rgb(118.0, 88.0, 58.0), rgb(146.0, 112.0, 74.0), smoothstep(0.3, 0.7, mid + (lump - 0.5) * 0.5)) * (0.88 + 0.2 * grit * fine + 0.08 * (1.0 - fine));
    vec2 pb = plates(p * 3.4 + 2.0); float peb = step(0.82, pb.y) * smoothstep(0.1, 0.16, pb.x); path_ = mix(path_, rgb(158.0, 138.0, 108.0) * (0.75 + 0.4 * fract(pb.y * 31.0)), peb);
    float way = trod * (top < 0.5 ? 1.0 : 0.0) * (1.0 - on * 0.75); col = mix(col, path_, way); relief = mix(relief, lump * 0.03 + peb * 0.02, way); t *= 1.0 - trod;
    vec2 g = p * 0.8; vec2 id = floor(g); float luck = h21(id + 71.0); float a = luck * 31.0; vec2 q = (fract(g) - 0.5) / 0.8; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float toe = length(q * vec2(1.0, 1.2)) - 0.085; for (int k = -1; k <= 1; k++) { float b = float(k) * 0.52; vec2 r = mat2(cos(b), sin(b), -sin(b), cos(b)) * q; float s = clamp(r.x, 0.06, 0.32); toe = min(toe, length(r - vec2(s, 0.0)) - 0.05 * (1.15 - s * 2.2)); }
    float print_ = step(0.5, luck) * max(way, nest * 0.8) * (1.0 - on); float press = within(toe) * print_; col *= 1.0 - press * 0.42; relief -= press * 0.03; col *= 1.0 + 0.14 * within(abs(toe - 0.025) - 0.014) * print_;
    float pud = smoothstep(0.76, 0.82, vn(p * 0.55 + 90.0) + (ragged - 0.5) * 0.12) * way; col = mix(col, rgb(44.0, 42.0, 32.0), pud * 0.85); relief *= 1.0 - pud; wet = pud;
    // The nesting grounds: earth scratched bare and pale, raked by claws, bits of shell and down trodden in.
    if (nest > 0.0) {
      vec3 dust = mix(rgb(170.0, 138.0, 96.0), rgb(196.0, 166.0, 120.0), smoothstep(0.25, 0.75, lump * 0.5 + mid * 0.5)) * (0.9 + 0.14 * grit * fine);
      vec2 c = p * 0.55; vec2 ci = floor(c); float cl = h21(ci + 33.0); float ca = cl * 23.0; vec2 cq = (fract(c) - 0.5) / 0.55; cq = mat2(cos(ca), sin(ca), -sin(ca), cos(ca)) * cq;
      float rake = within(abs(fract(cq.y / 0.13 + 0.5) - 0.5) * 0.13 - 0.018 * (1.0 - abs(cq.x) * 1.6)) * step(abs(cq.y), 0.2) * step(abs(cq.x), 0.5) * step(0.45, cl); dust *= 1.0 - rake * 0.34;
      vec2 sh = plates(p * 6.0 + 9.0); float bit = step(0.93, sh.y) * smoothstep(0.16, 0.22, sh.x); dust = mix(dust, mix(rgb(238.0, 232.0, 212.0), rgb(120.0, 170.0, 160.0), step(0.98, sh.y)), bit);
      col = mix(col, dust, nest); relief = mix(relief, lump * 0.03 - rake * 0.02 + bit * 0.02, nest); t *= 1.0 - nest;
    }
    t = max(t * (1.0 - wet), smoothstep(0.9, 0.15, edge + (ragged - 0.5) * 0.9) * (1.0 - nest * 0.6)); if (top > 0.5) t = max(t, 0.35 + 0.5 * step(0.4, mid));
    float grown = smoothstep(0.36, 0.5, t + (lump - 0.5) * 0.3); col = mix(col, moss, grown); relief = mix(relief, rm + 0.05, grown); wet *= 1.0 - grown;
    // Leaves come down on all of it, brown and gold, a green one among them; fewer where feet go.
    float full = (0.3 - 0.16 * way - 0.2 * nest) * smoothstep(0.2, 0.75, vn(p * 0.3 + 47.0)) * 1.3;
    for (int k = 0; k < 2; k++) { float s = float(k); vec3 lf = litter(p, 2.8 + s * 1.5, full, s * 17.0 + 2.0);
      vec3 c = mix(rgb(112.0, 72.0, 34.0), rgb(174.0, 126.0, 56.0), fract(lf.y * 7.0)); c = mix(c, rgb(150.0, 70.0, 36.0), step(0.78, fract(lf.y * 23.0))); c = mix(c, rgb(92.0, 132.0, 52.0), step(0.8, fract(lf.y * 41.0)));
      col *= 1.0 - 0.22 * lf.z * (1.0 - step(0.01, lf.x)); col = mix(col, c, lf.x); relief += lf.x * 0.012; wet *= 1.0 - lf.x; }
    col *= mix(0.5, 1.0, smoothstep(0.0, 1.3, top > 0.5 ? lay.z * ${f1(FAR)} : edge)); if (top > 0.5) col *= 1.06;
  }
  col *= 0.9 + 0.1 * dot(lamp, vec3(0.333));
  glow = lin(col) * (lamp * 0.22 + vec3(1.0, 0.95, 0.66) * sun * 0.5) + wet * (vec3(0.012, 0.022, 0.018) + vec3(0.07, 0.11, 0.095) * smoothstep(0.52, 0.72, vn(p * vec2(1.1, 2.6) + vec2(uTime * 0.05, uTime * 0.08)) * 0.7 + vn(p * 5.0 - uTime * 0.12) * 0.3) + lamp * lamp * 0.03);`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool mud = b.w < 0.16; bool sand = b.w > 0.16 && b.w < 0.5; bool lime = b.w > 0.5 && b.w < 0.8;
  float along_ = w.x * 0.8 + w.z * 0.6; float drift = vn(w.xz * 0.3 + b.x * 5.0); float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0);
  relief = lump * 0.05 + grit * 0.008 * fine;
  if (sand) { // Laid down by wind and water: fine sweeping lines that lean one way in this bed and another in the next.
    float lean = (fract(b.z * 7.0) - 0.5) * 1.3; float run = (inn + along_ * lean * 0.5 + vn(vec2(along_ * 0.5, b.x)) * 0.5) * 9.0; float line_ = abs(fract(run) - 0.5) * 2.0; float strong = 0.4 + 0.6 * h21(vec2(floor(run), b.x));
    col = mix(rgb(176.0, 118.0, 70.0), rgb(208.0, 158.0, 100.0), smoothstep(0.1, 0.9, b.z * 0.7 + (drift - 0.5) * 0.7 + 0.15)); col = mix(col, rgb(190.0, 104.0, 66.0), smoothstep(0.55, 0.75, drift) * 0.4);
    col *= 1.0 - 0.17 * smoothstep(0.62, 0.95, line_) * strong * fine; relief -= smoothstep(0.7, 1.0, line_) * 0.012 * strong; }
  else if (mud) { // Red mudstone, crumbled to small lumps.
    vec2 pl = plates(vec2(along_ * 2.6, w.y * 5.0)); col = mix(rgb(128.0, 66.0, 48.0), rgb(158.0, 84.0, 58.0), b.z * 0.6 + pl.y * 0.4) * (0.86 + 0.2 * lump); float gap = smoothstep(0.02, 0.2, pl.x); col *= 0.72 + 0.28 * gap; relief += gap * 0.03; }
  else if (lime) { // Grey limestone, in blocks.
    col = mix(rgb(132.0, 128.0, 114.0), rgb(168.0, 160.0, 138.0), b.z * 0.6 + (drift - 0.5) * 0.6 + 0.2) * (0.9 + 0.16 * lump); }
  else col = rgb(72.0, 66.0, 60.0) * (0.8 + 0.4 * lump);
  // Every hard bed is split upright into blocks of its own width.
  if (sand || lime) { float per = lime ? 0.72 : 1.7 + b.z; float u = along_ / per + b.z * 9.0; float k = floor(u); float luck = h21(vec2(k, b.x)); u += (luck - 0.5) * 0.5; float seam = abs(fract(u) - 0.5) * per; seam = per * 0.5 - seam;
    float cut_ = within(seam - 0.022 - (lump - 0.5) * 0.05); col *= 1.0 - cut_ * 0.5; relief -= cut_ * 0.05; col *= 0.92 + 0.16 * luck; }
  // The dead of the old sea, one here and there in the limestone and the sand: a coiled shell as big as a shield, or a small one.
  if (!mud) { vec2 g = vec2(along_ * 0.36, bed * 0.42); vec2 id = floor(g); float luck = h21(id + 21.0); vec2 q = (fract(g) - 0.5 - (vec2(h21(id + 3.0), h21(id + 8.0)) - 0.5) * 0.4) / vec2(0.36, 0.42);
    float big = 0.3 + 0.42 * h21(id + 5.0); float r = length(q) / big; float a = atan(q.y, q.x) / 6.2832; float coil = log(max(r, 0.03)) * 1.45 - a; float whorl = abs(fract(coil) - 0.5) * 2.0; float rib = abs(fract(a * 26.0 + r * 1.2) - 0.5) * 2.0;
    float on = step(0.72, luck) * within((r - 1.0) * big) * clamp(1.5 - aa * 14.0, 0.0, 1.0); vec3 c = mix(rgb(206.0, 192.0, 158.0), rgb(150.0, 118.0, 82.0), smoothstep(0.62, 0.95, whorl)) * (0.86 + 0.18 * rib);
    col = mix(col, c, on * 0.9); relief += on * (0.05 * (1.0 - smoothstep(0.5, 1.0, whorl)) + rib * 0.012); col *= 1.0 - 0.4 * within((abs(r - 1.03) - 0.05) * big) * step(0.72, luck); }
  // A dark seam under each bed; its upper lip catches the light.
  float seam_ = within(inn - 0.035 - (lump - 0.5) * 0.06); col *= 1.0 - seam_ * 0.5; col *= 1.0 - smoothstep(0.25, 0.0, inn) * 0.16; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.12;
  // Water that weeps from the beds and runs down: dark, with green beside it and a white crust at its edges.
  float run = vn(vec2(along_ * 1.5, 7.0)) * 0.7 + vn(vec2(along_ * 5.0, w.y * 0.3)) * 0.3; float seep = smoothstep(0.62, 0.7, run); col = mix(col, col * 0.56, seep * 0.75); wet = seep * 0.6;
  col = mix(col, rgb(86.0, 112.0, 58.0), smoothstep(0.52, 0.61, run) * (1.0 - seep) * 0.5); col = mix(col, rgb(214.0, 206.0, 184.0), smoothstep(0.02, 0.0, abs(run - 0.625)) * 0.3 * fine);
  // Moss on every ledge and in the damp; the turf and its roots over the brow.
  float rm; vec2 q = vec2(along_, w.y * 1.3 + w.x * 0.4); vec3 moss = mossOf(q, 1.0, rm) * vec3(0.92, 1.16, 0.92);
  float shelf = smoothstep(0.22, 0.55, up) * smoothstep(0.34, 0.5, vn(w.xz * 0.9 + 5.0) + (lump - 0.5) * 0.4); shelf = max(shelf, smoothstep(0.66, 0.76, n3(w * vec3(0.5, 0.8, 0.5) + 3.0) + (lump - 0.5) * 0.3) * 0.85);
  col = mix(col, moss, shelf); relief = mix(relief, rm + 0.02, shelf); wet *= 1.0 - shelf;
  float hangs = 0.24 + 0.55 * smoothstep(0.35, 0.75, vn(vec2(along_ * 1.1, 2.0))) + 0.4 * vn(vec2(along_ * 8.0, 5.0)) + 0.2 * vn(vec2(along_ * 21.0, 9.0)); float hang = side.x - hangs; float on = within(hang);
  vec3 turf = mix(moss, rgb(74.0, 118.0, 48.0) * (0.66 + 0.6 * vn(vec2(along_ * 24.0, w.y * 2.0))), smoothstep(0.1, 0.4, side.x)); turf *= 1.0 - 0.32 * smoothstep(-0.06, -0.45, hang) * smoothstep(0.1, 0.3, side.x);
  col *= 1.0 - 0.45 * within(hang - 0.14); col = mix(col, turf, on); relief = mix(relief, rm * 0.6 + 0.04, on); wet *= 1.0 - on;
  // Splashed earth and moss at the foot of the wall; in the basin the line the water has left.
  float foot = w.y - ${f1(FLOOR)} + (lump - 0.5) * 0.3; float bank = smoothstep(${f1(V.hall.r + 3)}, ${f1(V.hall.r)}, distance(w.xz, vec2(${f1(V.hall.x)}, ${f1(V.hall.z)})));
  col = mix(col, moss * 0.8, smoothstep(0.75, 0.1, foot) * (1.0 - bank) * 0.8); col = mix(col, col * vec3(0.46, 0.56, 0.46), bank * smoothstep(0.8, 0.35, foot)); wet = max(wet, bank * smoothstep(0.7, 0.3, foot));
  col *= mix(0.72, 1.0, smoothstep(0.0, 1.4, foot)) * mix(1.0, 1.12, smoothstep(3.0, 11.0, foot));
  vec3 lamp = lampOn(p) * mix(1.0, 0.3, smoothstep(1.5, 6.0, foot)); float sun = dapple(vec2(along_, w.y * 0.8)) * smoothstep(-0.2, 0.3, up + 0.1);
  glow = lin(col) * (lamp * 0.3 + vec3(1.0, 0.95, 0.66) * sun * 0.3) + wet * vec3(0.012, 0.02, 0.018);`;

/**
 * The gorge's land. `H` is what is drawn, `open`, `hall`, `floor` (the nesting grounds) and `wet` the plan's (see
 * planSobekarDen), `lampAt(x, z)` the light that falls there. Returns { meshes, corner, time }.
 */
export function buildGorgeLand({ H, open, hall, floor, wet, lampAt }) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  // What stands within sight of the way: the walls' tops a few strides in, and all of the sinkhole's.
  const seen = new Uint8Array(W * D);
  const [hx, hz] = [V.hall.x - OX, V.hall.z - OZ];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    // (The great ribs stand in the basin's bed.)
    if (open[i] || wet[i] || H[i] <= FLOOR + 0.01) {
      seen[i] = 2;
      continue;
    }
    let near = Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < V.hall.r + 18;
    for (let j = -7; j <= 7 && !near; j++) for (let k = -7; k <= 7 && !near; k++) {
      const c = cell(x + k, z + j);
      near = c >= 0 && open[c] === 1;
    }
    seen[i] = near ? 1 : 0;
  }
  const skin = easedLand({ H, W, D, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 5, lip: 0.42, brow: BROW });

  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : H[cell(x, z)] > own + 1.001));
  const toPath = (x, z) => {
    let best = 99;
    for (let k = 0; k < V.path.length - 1; k++) {
      const [[ax, az], [bx, bz]] = [V.path[k], V.path[k + 1]];
      const t = sat(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
      best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
    }
    return best;
  };
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (seen[i] === 2) {
      const deep = ramp(10, 0, Math.hypot(x - (V.pool.x - OX), z - (V.pool.z - OZ)) - V.pool.r * 0.8);
      // (Where the gorge runs out into the basin the sand gives way by degrees.)
      const sand = sat(0.5 + (MOUTH - z) / 3.4);
      if (hall[i] || wet[i] || !open[i]) return [wall(cx, cz, x, z) / FAR, ramp(3.6, 0.9, toPath(x, z)), deep, sand];
      let nest = 0;
      for (const [nx, nz, nr] of V.hollows) nest = Math.max(nest, ramp(nr - 1, nr - 5, Math.hypot(x - nx, z - nz)));
      return [wall(cx, cz, x, z) / FAR, ramp(3.6, 0.9, toPath(x, z) + (vnoise(x * 0.4, z * 0.4, 305) - 0.5) * 2.4), nest, sand];
    }
    if (!seen[i]) return [1, 0, 1, 0];
    own = H[i];
    return [1, 0, higher(cx, cz, x, z) / FAR, 0];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(OX + x, OZ + z).map((v) => v / 2), 1]);
  const time = { value: 0 };
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: ROCK.sheet() }, uTime: time };
  const groundMat = landMaterial({ key: 'gorge', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'gorge', walls: true, ox: OX, oz: OZ, uniforms, head: `${ROCK.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  const meshes = [...landMeshes(skin.ground, 'sobekar-ground', groundMat), ...landMeshes(skin.cliff, 'sobekar-rock', wallMat, { walls: true })];
  return { meshes, corner: skin.corner, time };
}
