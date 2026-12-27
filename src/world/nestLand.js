import * as THREE from 'three';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { BUDGE_NEST as V } from '../data/budgeNest.js';

/**
 * The land of the Budge Nest: worn slabs laid up the mountain with turf in their joints, alpine grass gone to hay on the brows,
 * bedrock and scree coming through it, straw trodden round and round inside the nest and raked by the Giant's claws; and
 * the cliffs, tilted beds of grey gneiss, buff limestone and blue slate with turf and moss hanging over them. What stands
 * on it is in nestProps.js, the cloud below and the sky above in nestAir.js.
 */

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);

/** The mountain's beds: `kind` 0 grey gneiss, 0.33 buff limestone that stands proud, 0.66 blue slate worn back in thin leaves, 1 a dark seam. */
const ROCK = bedPile(28, (k) => {
  const r = (i) => seedHash(0xb0d6, k, i);
  const turn = k % 6;
  const kind = turn === 1 || turn === 4 ? 0.33 : turn === 2 ? 0.66 : turn === 5 ? 1 : 0;
  const t = kind === 0 ? 0.8125 + Math.floor(r(1) * 9) * 0.0625 : kind === 0.33 ? 0.4375 + Math.floor(r(1) * 7) * 0.0625 : kind === 0.66 ? 0.375 + Math.floor(r(1) * 5) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.12 + r(3) * 0.08 : kind === 0.33 ? 0.22 + r(3) * 0.1 : kind === 0.66 ? 0.04 + r(3) * 0.03 : 0.01 };
});
/** They lie tilted, down toward the south-west. */
const dip = (x, z) => vnoise(x * 0.05, z * 0.05, 921) * 3 + x * 0.13 - z * 0.05;
/** Turf hangs over the brow. */
const BROW = [[0.38, 0.06, -0.4], [0.22, 0.2, -0.1], [0.1, 0.28, 0.4], [0.02, 0.22, 1.2], [0, 0.12, 2.6]];

const LAY = 4;
/** The farthest the sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;

/** `at` is the shader's reading of the sheet; `nest` the middle of the nest, metres from the land's corner. */
const head = (nest) => `
  ${MOSS_LAND}
  /** Metres (times per) to the nearest line between scattered stones, true right up to where three meet (x), and the stone's own number (y). */
  vec2 splits(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; vec2 va = vec2(0.0); vec2 vb = vec2(9.0); float id = 0.0;
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = c + 0.12 + 0.76 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; vb = va; a = d; va = o; id = h21(i + c + 5.3); } else if (d < b) { b = d; vb = o; } }
    return vec2((b - a) * 0.5 / max(length(vb - va), 0.05), id); }
  /** Alpine turf in tussocks, each combed its own way: green in the hollows, hay on the brows, small flowers in it. */
  vec3 turfOf(vec2 p, float hay, out float rise){
    vec2 q = p + (vec2(vn(p * 1.4), vn(p * 1.4 + 7.0)) - 0.5) * 0.9; float clump = vn(q * 1.3 + 2.0) * 0.62 + vn(q * 3.3 + 5.0) * 0.38; float dome = smoothstep(0.26, 0.66, clump); float own = vn(q * 0.8 + 17.0);
    float a = 0.7 + (own - 0.5) * 2.4 + (vn(p * 0.3) - 0.5) * 1.6; vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; float fine = clamp(1.4 - aa * 22.0, 0.0, 1.0);
    float blade = vn(vec2(r.x * 27.0, r.y * 4.5)) * 0.62 + vn(vec2(r.x * 51.0 + r.y * 6.0, r.y * 9.0)) * 0.38; float mid = vn(p * 0.42 + 31.0) * 0.6 + own * 0.4;
    vec3 c = mix(rgb(66.0, 112.0, 40.0), rgb(110.0, 158.0, 56.0), smoothstep(0.24, 0.72, mid + (blade - 0.5) * 0.3 * fine)); c = mix(c, rgb(166.0, 168.0, 82.0), smoothstep(0.42, 0.95, hay + (blade - 0.5) * 0.5 + (own - 0.5) * 0.4) * 0.62);
    c *= (0.8 + 0.24 * dome) * (1.0 + (blade - 0.5) * 0.7 * fine);
    vec2 g = p * 3.4; vec2 id = floor(g); float luck = h21(id + 41.0); vec2 o = fract(g) - 0.5 - (vec2(h21(id + 3.0), h21(id + 8.0)) - 0.5) * 0.6; float d = length(o) / 3.4; float an = atan(o.y, o.x);
    float bed = smoothstep(0.55, 0.7, vn(p * 0.33 + 12.0)); vec3 hue = luck > 0.95 ? rgb(252.0, 222.0, 96.0) : luck > 0.9 ? rgb(250.0, 250.0, 240.0) : rgb(150.0, 132.0, 226.0);
    float on = within(d - 0.034 * (0.72 + 0.28 * cos(an * 5.0))) * step(1.0 - 0.2 * bed, luck) * clamp(1.5 - aa * 26.0, 0.0, 1.0); c = mix(c, hue, on); c = mix(c, rgb(232.0, 180.0, 60.0), within(d - 0.01) * on);
    rise = dome * 0.06 + blade * 0.012 + on * 0.02; return c; }
  /** The mountain's bones where the grass has worn off them: pale rock, cracked across, lichen on it in rings. */
  vec3 boneOf(vec2 p, out float rise){
    vec2 k = splits(p * 0.55 + (vec2(vn(p * 0.9), vn(p * 0.9 + 6.0)) - 0.5) * 0.5 + 3.0); float crack = within(k.x / 0.55 - 0.012 - 0.03 * vn(p * 2.0)); float lump = vn(p * 2.7 + 11.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5;
    float a = 0.5 + k.y * 0.6; vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; float band = vn(vec2(r.x * 0.5, r.y * 5.0));
    vec3 c = mix(rgb(132.0, 136.0, 138.0), mix(rgb(168.0, 162.0, 148.0), rgb(134.0, 140.0, 146.0), step(0.6, k.y)), step(0.3, k.y)) * (0.86 + 0.16 * lump + 0.12 * band + 0.1 * (grit - 0.5) * clamp(1.4 - aa * 26.0, 0.0, 1.0));
    c *= 1.0 - crack * 0.55; c *= 1.0 + 0.14 * smoothstep(0.1, 0.03, k.x) * (1.0 - crack);
    vec2 g = p * 1.7 + 5.0; vec2 id = floor(g); float luck = h21(id + 17.0); float d = length(fract(g) - 0.5 - (vec2(h21(id + 2.0), h21(id + 4.0)) - 0.5) * 0.5) / 1.7 - 0.1 - 0.09 * luck + (vn(p * 9.0) - 0.5) * 0.08;
    float lich = within(d + 0.05) * step(0.66, luck) * smoothstep(0.3, 0.45, vn(p * 6.0 + 3.0)); c = mix(c, (luck > 0.88 ? rgb(196.0, 148.0, 60.0) : rgb(176.0, 188.0, 150.0)) * (0.84 + 0.2 * smoothstep(-0.05, 0.0, d)), lich * 0.8);
    rise = lump * 0.05 + smoothstep(0.0, 0.08, k.x) * 0.03 + band * 0.012 + lich * 0.006; return c; }
  /** Straw trodden round and round: strands that lie along the ring, each patch thrown its own way. */
  vec3 strawOf(vec2 n, out float rise){
    float best = 0.0; vec3 c = mix(rgb(104.0, 74.0, 42.0), rgb(132.0, 96.0, 54.0), vn(n * 1.7 + 3.0)); rise = 0.0;
    for (int k = 0; k < 3; k++) { float s = float(k); vec2 t = plates(n * (1.1 + s * 0.35) + s * 13.0); float a = atan(n.y, n.x) + 1.5708 + (t.y - 0.5) * (0.9 + s * 0.5); vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * n;
      float line_ = vn(vec2(r.x * 2.1 + s * 7.0, r.y * (17.0 + s * 5.0) + t.y * 60.0)); float on = smoothstep(0.52, 0.6, line_); float luck = vn(vec2(r.x * 0.7, r.y * (17.0 + s * 5.0) + 40.0 + t.y * 60.0));
      c = mix(c * (1.0 - 0.3 * smoothstep(0.44, 0.52, line_) * (1.0 - on)), mix(rgb(156.0, 116.0, 58.0), rgb(232.0, 198.0, 118.0), luck), on); rise = max(rise, on * (0.012 + s * 0.014)); }
    return c; }
  const vec2 NEST = vec2(${nest.map(f1).join(', ')});`;

const ground = (uv) => `
  vec4 lay = texture2D(uLay, ${uv}); float edge = lay.x * ${f1(FAR)}; float mid = vn(p * 0.35 + 21.0); float ragged = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.1 + 11.0);
  float grit = vn(p * 18.0) * 0.5 + vn(p * 39.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); bool floor_ = top < 0.5;
  // Turf over everything, bedrock through it where it is thin, scree under the walls.
  float hay = smoothstep(0.42, 0.75, vn(p * 0.09 + 48.0) * 0.75 + vn(p * 0.3) * 0.25) + (floor_ ? 0.0 : 0.12); float rt; float rb; vec3 turf = turfOf(p, hay, rt); vec3 bone = boneOf(p, rb);
  float bare = smoothstep(0.6, 0.66, vn(p * 0.17 + 31.0) * 0.7 + vn(p * 0.52 + 6.0) * 0.3 + (ragged - 0.5) * 0.16 + (floor_ ? 0.0 : 0.1 * smoothstep(0.7, 0.1, lay.w * ${f1(FAR)})));
  col = mix(turf, bone, bare); relief = mix(rt + 0.05, rb, bare); col *= 1.0 - 0.3 * bare * within(0.03 - abs(bare - 0.5));
  float scree = smoothstep(0.6, 0.72, smoothstep(1.1, 0.1, edge) * 0.55 + vn(p * 0.4 + 68.0) * 0.6 + (ragged - 0.5) * 0.3) * (floor_ ? 1.0 : 0.0);
  vec2 pc = plates(p * 6.0 + 6.0); vec2 pb = plates(p * 2.8 + 2.0); float big = step(0.62, pb.y); vec2 pk = mix(pc, vec2(pb.x, fract(pb.y * 9.0)), big); float chip = smoothstep(0.02, 0.3, pk.x);
  vec3 bits = mix(rgb(112.0, 116.0, 120.0), mix(rgb(166.0, 160.0, 146.0), rgb(144.0, 128.0, 106.0), step(0.7, pk.y)), step(0.4, pk.y)) * (0.86 + 0.24 * fract(pk.y * 17.0)) * mix(0.6, 1.06, chip);
  col = mix(col, bits, scree); relief = mix(relief, chip * 0.06, scree);
  if (floor_) {
    // Trodden earth down the way, and on it slabs laid long ago, no two alike: worn hollow, tilted, some lost to the grass.
    float way = lay.y + (ragged - 0.5) * 0.3 + (mid - 0.5) * 0.26; float trod = smoothstep(0.16, 0.34, way);
    vec2 stones = plates(p * 5.2 + 9.0); float peb = step(0.84, stones.y) * smoothstep(0.1, 0.2, stones.x);
    vec3 earth = mix(rgb(120.0, 92.0, 62.0), rgb(152.0, 120.0, 82.0), smoothstep(0.25, 0.75, lump * 0.6 + mid * 0.4)) * (0.88 + 0.2 * (grit - 0.5) * fine + 0.1); earth = mix(earth, rgb(170.0, 162.0, 146.0) * (0.76 + 0.4 * fract(stones.y * 31.0)), peb);
    col = mix(col, earth, trod); relief = mix(relief, lump * 0.03 + peb * 0.03, trod);
    vec2 q = p + (vec2(vn(p * 0.8), vn(p * 0.8 + 6.0)) - 0.5) * 0.5; float per = 0.86; vec2 sl = splits(q * per); float to = sl.x / per; float rim = 0.045 + 0.05 * ragged;
    float laid = step(0.3 + 0.34 * fract(sl.y * 7.0), lay.y + (mid - 0.5) * 0.2) * step(sl.y, 0.93); float on = within(rim - to) * laid;
    float turn = sl.y * 40.0; vec2 g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p; float worn = vn(g * vec2(0.9, 1.7) + sl.y * 60.0);
    vec3 slab = mix(rgb(158.0, 152.0, 138.0), mix(rgb(186.0, 176.0, 152.0), rgb(138.0, 142.0, 146.0), step(0.62, sl.y)), step(0.26, sl.y)) * (0.86 + 0.16 * worn + 0.1 * (lump - 0.5) + 0.1 * (grit - 0.5) * fine);
    slab *= 1.0 + 0.16 * smoothstep(0.1, 0.0, to - rim); slab *= 1.0 - 0.12 * smoothstep(0.55, 0.75, worn);
    float hair = within((abs(vn(g * 1.5 + sl.y * 30.0) - 0.5) - 0.01) * 0.6) * step(0.6, fract(sl.y * 23.0)); slab *= 1.0 - 0.4 * hair;
    // Grass in their joints, thin where feet fall; moss creeping over the edges of those that nobody treads.
    float joint = (1.0 - on) * laid; col = mix(col, turf * 0.82, joint * smoothstep(0.36, 0.56, vn(p * 1.6 + 5.0) + 0.24 - lay.y * 0.22)); col *= 1.0 - 0.34 * joint * smoothstep(0.03, 0.0, to - rim + 0.04);
    col = mix(col, slab, on); relief = mix(relief, 0.075 + dot(g, vec2(0.02, 0.012)) - worn * 0.012 - hair * 0.01, on);
    float rm; vec3 moss = mossOf(p, 1.0, rm) * vec3(1.0, 1.2, 0.9); float creep = on * smoothstep(0.2, 0.0, to - rim + (ragged - 0.5) * 0.16) * smoothstep(0.52, 0.66, vn(p * 0.6 + 33.0) + (0.6 - lay.y) * 0.2); col = mix(col, moss, creep); relief += creep * rm * 0.5;
    // Four scratches here and there, where something heavy has turned.
    { vec2 c = p * 0.3; vec2 id = floor(c); float luck = h21(id + 51.0); float a = luck * 37.0; vec2 s = (fract(c) - 0.5) / 0.3; s = mat2(cos(a), sin(a), -sin(a), cos(a)) * s; s.y += s.x * s.x * 0.12;
      float rake = within(abs(fract(s.y / 0.2 + 0.5) - 0.5) * 0.2 - 0.024 * (1.0 - abs(s.x) * 1.1)) * step(abs(s.y), 0.39) * step(abs(s.x), 0.86) * step(0.72, luck); col = mix(col, rgb(74.0, 66.0, 56.0), rake * 0.6 * max(on, trod)); relief -= rake * 0.02; }
    // The nest: straw over earth, thrown up at the foot of the wall, thin where the Giant turns; bits of shell and down in it.
    vec2 n = p - NEST; float r = length(n); float inside = smoothstep(${f1(V.ring.r + 1.2)}, ${f1(V.ring.r - 0.4)}, r + (ragged - 0.5) * 1.6);
    if (inside > 0.0) {
      float rs; vec3 straw = strawOf(n, rs); float thin = smoothstep(0.5, 0.74, vn(n * 0.44 + 15.0) * 0.7 + vn(n * 1.3 + 4.0) * 0.3 + smoothstep(6.0, 2.0, r) * 0.08 - smoothstep(6.0, 9.0, r) * 0.3 + (ragged - 0.5) * 0.3);
      vec3 mud = mix(rgb(96.0, 70.0, 44.0), rgb(130.0, 98.0, 62.0), lump) * (0.9 + 0.2 * (grit - 0.5) * fine); vec3 bed = mix(straw, mud, thin * 0.85); rs = mix(rs, lump * 0.02, thin);
      vec2 sh = plates(p * 4.6 + 9.0); float bit = step(0.975, sh.y) * smoothstep(0.14, 0.2, sh.x); bed = mix(bed, mix(rgb(244.0, 236.0, 208.0), rgb(48.0, 158.0, 120.0), step(0.988, sh.y)), bit);
      for (int i = 0; i < 4; i++) { float f = float(i); float t = f * 1.571 + 0.6; vec2 o = vec2(dot(n, vec2(cos(t), sin(t))) - 5.4, dot(n, vec2(-sin(t), cos(t))));
        float s = fract((o.y - o.x * o.x * 0.06) / 0.5 + 0.5) - 0.5; float k = floor((o.y - o.x * o.x * 0.06) / 0.5 + 0.5); float wide = 0.11 * (1.0 - abs(o.x) / (1.9 - abs(k - 0.5) * 0.16)); float cut_ = within(abs(s) * 0.5 - wide) * step(abs(k - 0.5), 1.6) * step(0.0, wide);
        bed = mix(bed, rgb(58.0, 42.0, 28.0), cut_ * 0.85); bed *= 1.0 + 0.3 * within(abs(abs(s) * 0.5 - wide - 0.03) - 0.02) * step(abs(k - 0.5), 1.6) * step(0.0, wide); rs -= cut_ * 0.06; }
      bed *= mix(0.55, 1.0, smoothstep(${f1(V.ring.r - 1)}, ${f1(V.ring.r - 3)}, r)); col = mix(col, bed, inside); relief = mix(relief, rs, inside); edge = mix(edge, ${f1(FAR)}, inside);
    }
    col *= mix(0.62, 1.0, smoothstep(0.0, 1.1, edge));
  } else {
    // Springs run off the mountain over dark stones, green at their edges.
    float bank = lay.z + (ragged - 0.5) * 0.3; float stream = smoothstep(0.45, 0.6, bank); col = mix(col, bits * vec3(0.44, 0.52, 0.52), stream); wet = stream; col = mix(col, rgb(76.0, 118.0, 46.0) * (0.8 + 0.4 * lump), smoothstep(0.16, 0.34, bank) * (1.0 - stream) * 0.8);
    // In the lee of whatever stands higher; and far down, faded by the cloud.
    col *= mix(0.62, 1.0, smoothstep(0.0, 1.2, lay.w * ${f1(FAR)}));
  }
  col = mix(col, rgb(168.0, 184.0, 206.0), smoothstep(-1.0, -4.5, w.y) * 0.4);
  glow = wet * vec3(0.012, 0.02, 0.026);`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool lime = b.w > 0.16 && b.w < 0.5; bool slate = b.w > 0.5 && b.w < 0.8; bool seam = b.w > 0.8;
  float along_ = w.x * 0.8 + w.z * 0.6; float drift = vn(w.xz * 0.28 + b.x * 5.0); float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0);
  if (lime) { // Buff limestone in blocks, stained rust along its joints.
    col = mix(rgb(158.0, 146.0, 122.0), rgb(192.0, 182.0, 156.0), b.z * 0.6 + (drift - 0.5) * 0.7 + 0.2) * (0.88 + 0.18 * lump + 0.1 * (grit - 0.5) * fine); col = mix(col, rgb(168.0, 122.0, 80.0), smoothstep(0.56, 0.8, vn(vec2(along_ * 0.7, bed * 1.3 + 4.0))) * 0.45); relief = lump * 0.05 + grit * 0.006; }
  else if (slate) { // Blue slate, split into thin leaves.
    float leaf = fract((inn + vn(vec2(along_ * 0.7, b.x)) * 0.06) * 12.0); float broke = vn(vec2(along_ * 1.4, floor((inn + 0.02) * 12.0) * 3.7 + b.x)); col = mix(rgb(84.0, 98.0, 116.0), rgb(118.0, 132.0, 148.0), broke) * (0.9 + 0.14 * lump); col *= 1.0 - 0.34 * step(0.78, leaf) * fine; relief = step(0.5, broke) * 0.03 - step(0.78, leaf) * 0.012; }
  else if (seam) { col = rgb(66.0, 64.0, 62.0) * (0.8 + 0.4 * lump); relief = lump * 0.02; }
  else { // Grey gneiss: pale and dark bands folded through it.
    float fold = (inn + vn(vec2(along_ * 0.6, b.x)) * 0.5 + vn(vec2(along_ * 2.1, b.x + 3.0)) * 0.12) * 5.0; float band = vn(vec2(b.x * 3.0, fold)); col = mix(rgb(112.0, 116.0, 120.0), rgb(164.0, 164.0, 160.0), smoothstep(0.3, 0.7, band)) * (0.86 + 0.2 * lump + 0.12 * (drift - 0.5) + 0.1 * (grit - 0.5) * fine); relief = lump * 0.06 + band * 0.012 + grit * 0.006; }
  // Every hard bed is split upright into blocks of its own width, no two quite in line.
  if (!slate && !seam) { float per = lime ? 0.9 + b.z * 0.5 : 1.7 + b.z; float u = along_ / per + b.z * 9.0; float luck = h21(vec2(floor(u), b.x)); u += (luck - 0.5) * 0.5 + (inn - tall * 0.5) * (luck - 0.5) * 0.6 / per + (lump - 0.5) * 0.08; float to = (0.5 - abs(fract(u) - 0.5)) * per;
    float cut_ = within(to - 0.02 - (lump - 0.5) * 0.05); col *= 1.0 - cut_ * 0.52; relief -= cut_ * 0.05; col *= 0.91 + 0.18 * luck; relief += (luck - 0.5) * 0.02; }
  // A dark line under each bed; its upper lip catches the light.
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - under_ * 0.5; col *= 1.0 - smoothstep(0.25, 0.0, inn) * 0.16; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.16;
  // Rain runs down it from the brow: dark streaks, pale crusts beside them, lichen on the dry stone between.
  float run = vn(vec2(along_ * 1.3, 7.0)) * 0.7 + vn(vec2(along_ * 5.0, w.y * 0.3)) * 0.3; float seep = smoothstep(0.6, 0.7, run) * smoothstep(6.0, 0.5, side.x); col = mix(col, col * vec3(0.56, 0.6, 0.62), seep * 0.75); wet = seep * 0.5;
  col = mix(col, rgb(214.0, 212.0, 200.0), smoothstep(0.02, 0.0, abs(run - 0.6)) * 0.24 * fine);
  { vec2 g = vec2(along_, w.y) * 1.3; vec2 id = floor(g); float luck = h21(id + 17.0); float d = length(fract(g) - 0.5 - (vec2(h21(id + 2.0), h21(id + 4.0)) - 0.5) * 0.5) / 1.3 - 0.05 - 0.09 * fract(luck * 7.0) + (lump - 0.5) * 0.24; float lich = within(d) * step(0.74, luck) * smoothstep(0.3, 0.42, grit) * (1.0 - seep) * (1.0 - step(0.5, float(seam))); col = mix(col, luck > 0.9 ? rgb(204.0, 150.0, 58.0) : rgb(180.0, 190.0, 154.0), lich * 0.62); }
  // Moss and grass on every ledge, turf over the brow with its roots hanging out of it, ferny green in the damp.
  float rm; vec2 q = vec2(along_, w.y * 1.3 + w.x * 0.4); vec3 moss = mossOf(q, 1.0, rm) * vec3(1.0, 1.24, 0.86); float rt; vec3 turf = turfOf(q * 1.2, 0.2, rt);
  float shelf = smoothstep(0.22, 0.55, up) * smoothstep(0.36, 0.5, vn(w.xz * 0.9 + 5.0) + (lump - 0.5) * 0.4); float grown = smoothstep(0.62, 0.74, n3(w * vec3(0.45, 0.6, 0.45) + vec3(lump, n3(w * 1.1 + 9.0) * 1.6, lump) + 3.0) * 0.72 + n3(w * vec3(1.6, 2.4, 1.6) + 5.0) * 0.36 + seep * 0.08) * 0.85; col = mix(col, moss, max(shelf, grown)); relief = mix(relief, rm + 0.02, max(shelf, grown));
  float hangs = 0.16 + 0.4 * smoothstep(0.35, 0.8, vn(vec2(along_ * 1.1, 2.0))) + 0.3 * vn(vec2(along_ * 8.0, 5.0)) + 0.16 * vn(vec2(along_ * 23.0, 9.0)); float hang = side.x - hangs; float on = within(hang);
  vec3 over_ = mix(turf, mix(rgb(96.0, 70.0, 44.0), rgb(84.0, 126.0, 48.0), step(0.45, vn(vec2(along_ * 21.0, 4.0)))) * (0.7 + 0.5 * vn(vec2(along_ * 26.0, w.y * 2.0))), smoothstep(0.12, 0.34, side.x)); col *= 1.0 - 0.42 * within(hang - 0.12); col = mix(col, over_, on); relief = mix(relief, 0.05 + rt, on); wet *= (1.0 - on) * (1.0 - max(shelf, grown));
  // Far down it is faded by the cloud.
  col *= 0.94 + 0.12 * smoothstep(4.0, 0.0, side.x); col = mix(col, rgb(168.0, 184.0, 206.0), smoothstep(-0.5, -5.0, w.y) * 0.55);
  glow = wet * vec3(0.012, 0.018, 0.024);`;

/**
 * The mountain. `H` is its heights over `W` by `D` cells whose corner lies at (ox, oz) in the world and (x0, z0) from the den's
 * own, `depth` how far each lies from open ground (0 on it), `wayDist(x, z)` metres from the middle of the path (in the den's
 * cells), `wet(x, z)` whether a stream runs there. Returns { meshes, level(x, z) in the land's cells }.
 */
export function buildNestLand({ H, W, D, ox, oz, x0, z0, depth, wayDist, wet }) {
  const seen = new Uint8Array(W * D);
  for (let i = 0; i < seen.length; i++) seen[i] = depth[i] === 0 ? 2 : depth[i] <= 13 ? 1 : 0;
  const skin = easedLand({ H, W, D, ox, oz, floor: V.floor, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 6, lip: 0.42, brow: BROW, even: true });
  const { nearest, sheetOf, uvOf } = gridSheets(W, D);
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => cell(x, z) >= 0 && H[cell(x, z)] > own + 1.001);
  const water = nearest(1.5, (x, z) => wet(x, z));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, ramp(3.4, 1, wayDist(x + x0, z + z0) + (vnoise(x * 0.36, z * 0.36, 922) - 0.5) * 1.2), 0, 1];
    if (!seen[i]) return [1, 0, 0, 1];
    own = H[i];
    return [1, 0, ramp(1.1, 0, water(cx, cz, x, z)), higher(cx, cz, x, z) / FAR];
  });
  const uniforms = { uLay: { value: lay }, uBeds: { value: ROCK.sheet() } };
  const HEAD = head([V.ring.x - ox, V.ring.z - oz]);
  const groundMat = landMaterial({ key: 'budge', ox, oz, uniforms, head: HEAD, body: ground(uvOf(LAY)) });
  const wallMat = landMaterial({ key: 'budge', walls: true, ox, oz, uniforms, head: `${ROCK.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  return { meshes: [...landMeshes(skin.ground, 'budge-ground', groundMat), ...landMeshes(skin.cliff, 'budge-cliffs', wallMat, { walls: true })], level: skin.level };
}
