import { bedPile } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { UNDERCAP_DEN as V } from '../data/lowCasDens.js';
import { buildLowLand, f1, measures } from './lowLand.js';

/**
 * The land of the Undercap: the hollow under an old wood, where a village went down with the ground it stood on. Loam and clay
 * in the walls with the fronts of cottages still in them and somebody's lamp in every window, white threads of mould through
 * all of it that give a blue light; underfoot the green they keep mown, the cobbles of the street, the toad's mud, and the Moot,
 * which is held on the cut face of a root as wide as a barn. What stands on it is in undercapProps.js, where in undercap.js.
 */
const { GROUND_IN, WALL_IN, from, mid } = measures(V);
const room = (id) => V.rooms.find((r) => r.id === id);

/** The beds of the earth: `kind` 0 loam, 0.33 clay, 0.66 stony, 1 a line of old roots. */
const EARTH = bedPile(22, (k) => {
  const r = (i) => seedHash(0x6d05, k, i);
  const turn = k % 6;
  const kind = turn === 1 || turn === 4 ? 0.33 : turn === 2 ? 0.66 : turn === 5 ? 1 : 0;
  const t = kind === 0 ? 0.75 + Math.floor(r(1) * 10) * 0.0625 : kind === 0.33 ? 0.4375 + Math.floor(r(1) * 7) * 0.0625 : kind === 0.66 ? 0.5 + Math.floor(r(1) * 6) * 0.0625 : 0.1875;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.1 + r(3) * 0.12 : kind === 0.66 ? 0.2 + r(3) * 0.12 : kind === 1 ? 0.24 : 0.02 + r(3) * 0.06 };
});
const dip = (x, z) => vnoise(x * 0.06, z * 0.06, 661) * 2.6 + vnoise(x * 0.19, z * 0.19, 662) * 0.6;
/** The brow: turf that hangs over. */
const BROW = [[0.46, 0.1, -0.5], [0.22, 0.32, 0], [0.05, 0.3, 0.8], [0, 0.18, 2]];

const HEAD = `
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  /** The threads of the mould: a net of them, bright where they meet. */
  float threads(vec2 q){ vec2 k = q + (vec2(vn(q * 1.3), vn(q * 1.3 + 8.0)) - 0.5) * 0.9; vec2 a = plates(k * 0.9); vec2 b = plates(k * 2.3 + 5.0); return max(smoothstep(0.05, 0.0, a.x), smoothstep(0.045, 0.0, b.x) * 0.6) * smoothstep(0.42, 0.62, vn(q * 0.4 + 13.0)); }
  /** Moss at q: its colour and, in w, how high it stands. */
  vec4 mossy(vec2 q){ float soft = vn(q * 3.4 + 2.0) * 0.6 + vn(q * 9.0 + 7.0) * 0.4; vec2 small_ = plates(q * 6.0 + vec2(vn(q * 4.0), vn(q * 4.0 + 9.0)) * 0.8); float dome = soft * 0.66 + smoothstep(0.0, 0.5, small_.x) * 0.34 * clamp(1.4 - aa * 26.0, 0.25, 1.0) + 0.06; float k = vn(q * 0.7 + 17.0) * 0.7 + vn(q * 2.6) * 0.3; vec3 c = mix(rgb(44.0, 62.0, 30.0), rgb(86.0, 100.0, 42.0), smoothstep(0.25, 0.7, k)); c = mix(c, rgb(118.0, 120.0, 54.0), smoothstep(0.66, 0.84, k) * 0.7); return vec4(c * mix(0.66, 1.12, dome) * (0.94 + 0.12 * vn(q * 31.0)), dome); }`;

const GROUND = `
  ${GROUND_IN}
  float mid = vn(p * 0.27 + 21.0); float rag = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.3 + 11.0); float fine = clamp(1.5 - aa * 60.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 24.0, 0.0, 1.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; vec3 lit = vec3(0.0);
  float trod = smoothstep(0.2, 0.85, lay.y + (rag - 0.5) * 0.4 + (mid - 0.5) * 0.4) * low;
  float green_ = ${from('green')}; float row_ = ${from('row')}; float ring_ = ${from('ring')}; float moot_ = ${from('moot')}; float heart_ = ${from('heart')}; float mud_ = min(${from('wallow')}, ${from('mire')} + 2.0);
  // Loam, and last year's leaves lying where nobody has swept.
  col = mix(rgb(58.0, 44.0, 32.0), rgb(92.0, 70.0, 48.0), rag * 0.6 + mid * 0.4) * (0.92 + 0.2 * (grit - 0.5) * fine); relief = lump * 0.02;
  { vec2 q = p * 6.4 + vec2(vn(p * 3.0), vn(p * 3.0 + 5.0)) * 1.4; vec2 s = plates(q); float on = smoothstep(0.42, 0.6, vn(p * 0.5 + 31.0) + (s.y - 0.5) * 0.5) * (1.0 - trod * 0.8); float k = fract(s.y * 7.0); vec3 leaf = k < 0.3 ? rgb(124.0, 78.0, 38.0) : k < 0.55 ? rgb(102.0, 62.0, 36.0) : k < 0.8 ? rgb(136.0, 104.0, 50.0) : rgb(88.0, 84.0, 44.0); leaf *= mix(0.6, 1.05, smoothstep(0.0, 0.34, s.x)) * (0.86 + 0.28 * vn(q * 2.6)); col = mix(col, leaf, on * step(0.3, s.y) * close_ * 0.86 + on * (1.0 - close_) * 0.4); relief += on * smoothstep(0.0, 0.3, s.x) * 0.02; }
  // Moss in cushions, thick at the foot of the walls.
  float mossed = smoothstep(0.5, 0.6, vn(p * 0.19 + 5.0) * 0.6 + vn(p * 0.8) * 0.28 + rag * 0.12 + smoothstep(1.8, 0.1, edge) * 0.24 - trod * 0.22); if (top > 0.5) mossed = smoothstep(0.3, 0.5, mid * 0.6 + lump * 0.4);
  { vec4 m = mossy(p); col = mix(col, m.rgb, mossed); relief = mix(relief, m.a * 0.06, mossed); }
  // The green: grass kept short and rolled in bands by somebody with a great deal of time.
  float lawn = smoothstep(12.6, 11.8, green_ + (rag - 0.5) * 0.9) * low;
  if (lawn > 0.0) { float band = smoothstep(-0.15, 0.15, sin(p.x * 2.1)); float blade = vn(vec2(p.x * 26.0, p.y * 6.0)) * 0.5 + vn(vec2(p.x * 11.0 + 5.0, p.y * 24.0)) * 0.5; vec3 g = mix(rgb(66.0, 88.0, 38.0), rgb(94.0, 114.0, 50.0), band) * (0.84 + 0.3 * mix(0.5, blade, close_)) * (0.9 + 0.2 * mid); vec2 d = p * 1.7; float daisy = within(length(fract(d) - 0.5 - (vec2(h21(floor(d)), h21(floor(d) + 4.0)) - 0.5) * 0.6) - 0.055) * step(0.86, h21(floor(d) + 9.0)); g = mix(g, rgb(186.0, 182.0, 164.0), daisy); float bare = smoothstep(0.45, 0.8, trod); col = mix(col, mix(g, rgb(110.0, 86.0, 58.0) * (0.9 + 0.2 * grit), bare * 0.8), lawn); relief = mix(relief, blade * 0.02, lawn); col *= 1.0 - 0.3 * within(abs(green_ - 12.2 + (rag - 0.5) * 0.9) - 0.1); }
  // The street: cobbles down the row and along the ways, sunk here and there, moss in the joints.
  float laid = smoothstep(0.4, 0.5, max(trod * 0.9, smoothstep(13.5, 11.5, row_ + (rag - 0.5) * 2.0)) - smoothstep(20.0, 18.0, moot_) - smoothstep(13.0, 12.0, green_) * 0.9 - smoothstep(14.0, 12.5, ring_) - smoothstep(15.0, 13.0, mud_) + (vn(p * 0.4 + 44.0) - 0.5) * 0.4) * low;
  if (laid > 0.0) { vec2 s = plates(p * 3.1 + vec2(vn(p * 1.1), vn(p * 1.1 + 3.0)) * 0.3); float dome = smoothstep(0.02, 0.4, s.x); vec3 stone = mix(rgb(82.0, 80.0, 76.0), rgb(128.0, 122.0, 110.0), s.y); stone = mix(stone, rgb(116.0, 98.0, 78.0), step(0.8, fract(s.y * 5.0))); stone *= mix(0.5, 1.08, dome) * (0.94 + 0.12 * (grit - 0.5) * fine); stone = mix(stone, rgb(62.0, 74.0, 36.0), smoothstep(0.1, 0.02, s.x) * 0.7); col = mix(col, stone, laid); relief = mix(relief, dome * 0.06, laid); wet = mix(wet, 0.2 * dome, laid); }
  // The toad's mud: wet, drawn into rings where he comes down, his own great hands printed in it.
  float mire = smoothstep(13.4, 11.0, mud_ + (rag - 0.5) * 3.0 + (mid - 0.5) * 3.0) * low;
  if (mire > 0.0) { float r = ${from('wallow')}; float wave_ = sin(r * 3.4 + vn(p * 0.7) * 5.0) * 0.5 + 0.5; vec3 mud = mix(rgb(54.0, 42.0, 30.0), rgb(94.0, 74.0, 50.0), wave_ * 0.5 + lump * 0.5); float pool_ = smoothstep(0.52, 0.56, vn(p * 0.45 + 60.0) * 0.7 + lump * 0.3);
    vec2 c = p / 3.1; vec2 id = floor(c); vec2 q = (fract(c) - 0.5 - (vec2(h21(id + 2.0), h21(id + 7.0)) - 0.5) * 0.3) * 3.1; q = turned(h21(id) * 6.3) * q; float d = length(q) - 0.36; for (int k = -1; k <= 2; k++) { float a = float(k) * 0.55 - 0.27; vec2 e = vec2(sin(a), cos(a)); float l = clamp(dot(q, e), 0.0, 0.95); d = min(d, min(length(q - e * l) - 0.11, length(q - e * 0.98) - 0.2)); } float print_ = within(d) * step(0.45, h21(id + 11.0)); mud = mix(mud, rgb(40.0, 32.0, 26.0), print_ * 0.8);
    mud = mix(mud, rgb(46.0, 50.0, 44.0), pool_); col = mix(col, mud, mire); relief = mix(relief, wave_ * 0.05 - print_ * 0.08 - pool_ * 0.02, mire); wet = mix(wet, max(0.45, max(pool_, print_) * 0.85), mire); }
  // The Fairy Ring: the grass long and dark in a circle where the caps come up, petals trodden into the middle of it.
  float glade = smoothstep(12.4, 11.0, ring_ + (rag - 0.5) * 1.4) * low;
  if (glade > 0.0) { float tuft = vn(p * vec2(17.0, 9.0)) * 0.5 + vn(p * vec2(8.0, 21.0) + 4.0) * 0.5; float dark = smoothstep(1.3, 0.3, abs(ring_ - 8.4 + (mid - 0.5))); vec3 g = mix(mix(rgb(72.0, 92.0, 44.0), rgb(104.0, 118.0, 62.0), mid), rgb(38.0, 64.0, 34.0), dark * 0.85) * (0.8 + 0.34 * mix(0.5, tuft, close_)); vec2 d = p * 2.3; float petal = within(length((fract(d) - 0.5 - (vec2(h21(floor(d)), h21(floor(d) + 4.0)) - 0.5) * 0.6) * vec2(1.0, 1.8)) - 0.09) * step(0.66, h21(floor(d) + 9.0)) * smoothstep(7.0, 3.0, ring_); g = mix(g, rgb(184.0, 168.0, 158.0), petal * 0.9); col = mix(col, g, glade); relief = mix(relief, tuft * 0.03, glade); lit += vec3(0.02, 0.07, 0.15) * smoothstep(1.3, 0.0, abs(ring_ - 8.4 + (mid - 0.5))) * smoothstep(0.35, 0.75, vn(p * 1.3) * 0.6 + tuft * 0.4) * glade * (0.7 + 0.3 * sin(uTime * 0.9 + p.x)); }
  // The Moot: the cut face of a root, ring inside ring, split by its drying; worn pale where everybody stands.
  float wood_ = smoothstep(19.2, 18.9, moot_ + (rag - 0.5) * 0.5 + (mid - 0.5) * 1.6) * low;
  if (wood_ > 0.0) { vec2 q = p - ${mid('moot')}; float a = atan(q.y, q.x); float r = length(q + vec2(1.4, -0.8)) + (vn(vec2(a * 2.0 + 9.0, 3.0)) + vn(q * 0.24)) * 1.5; float yr = r * 3.1; float grain = smoothstep(0.1, 0.5, fract(yr)) * smoothstep(1.0, 0.82, fract(yr)); float luck = h21(vec2(floor(yr), 2.0)); vec3 tree = mix(rgb(92.0, 66.0, 42.0), rgb(142.0, 108.0, 70.0), grain * 0.6 + luck * 0.4) * (0.9 + 0.16 * vn(vec2(a * 60.0, r * 1.5)) * fine); tree = mix(tree, tree * vec3(1.2, 1.18, 1.12), smoothstep(12.0, 4.0, length(q)) * 0.6);
    float n = 11.0; float s = (fract(a / 6.2832 * n + (vn(vec2(r * 0.4, 7.0)) - 0.5) * 0.24) - 0.5) * r * 6.2832 / n; float from_ = 2.0 + 9.0 * h21(vec2(floor(a / 6.2832 * n), 4.0)); float split_ = within(abs(s) - 0.03 - 0.014 * max(r - from_, 0.0)) * step(from_, r); tree = mix(tree, rgb(36.0, 26.0, 20.0), split_ * 0.9); float mossin = smoothstep(0.56, 0.64, vn(p * 0.34 + 9.0) * 0.6 + lump * 0.25 + smoothstep(12.0, 19.0, moot_) * 0.3); vec4 m = mossy(p); tree = mix(tree, m.rgb, mossin); float th = threads(p * 0.8) * (1.0 - mossin); tree = mix(tree, rgb(120.0, 150.0, 176.0), th * 0.35); col = mix(col, tree, wood_); relief = mix(relief, grain * 0.014 - split_ * 0.05 + mossin * m.a * 0.05, wood_); lit += vec3(0.03, 0.09, 0.2) * th * wood_ * (0.7 + 0.3 * sin(uTime * 0.7 + r)); wet *= 1.0 - wood_; }
  // By the blue pool the moss has the light in it.
  float near_ = smoothstep(14.5, 10.5, heart_ + (rag - 0.5) * 2.0) * (1.0 - wood_); { vec4 m = mossy(p); col = mix(col, m.rgb * vec3(0.84, 1.0, 1.06), near_ * 0.9); relief = mix(relief, m.a * 0.06, near_); vec2 d = p * 3.1; float speck = within(length(fract(d) - 0.5 - (vec2(h21(floor(d)), h21(floor(d) + 4.0)) - 0.5) * 0.7) - 0.06) * step(0.72, h21(floor(d) + 9.0)); float vein = threads(p * 1.1 + 30.0); lit += (vec3(0.03, 0.1, 0.22) * (vein * 0.8 + smoothstep(11.5, 8.5, heart_) * 0.4) + vec3(0.2, 0.5, 0.9) * speck * (0.5 + 0.5 * sin(uTime * 1.1 + h21(floor(d)) * 30.0))) * near_ * low; }
  col *= mix(0.62, 1.0, smoothstep(0.0, 1.5, edge)); if (top > 0.5) col *= 0.84; glow = lin(col) * lamp * 0.58 + lit;`;

const WALLS = `
  ${WALL_IN}
  vec4 b = bedOf(bed); float inn = inBed(bed, b); bool clay_ = b.w > 0.16 && b.w < 0.5; bool stony = b.w > 0.5 && b.w < 0.8; bool rooty = b.w > 0.8; vec2 q = vec2(u, w.y); float lump = n3(w * vec3(2.1, 3.0, 2.1)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 30.0, 0.0, 1.0); float rag = vn(q * 7.0); vec3 lit = vec3(0.0);
  // Loam in clods; clay cut smooth; a bed of stones; a line where old roots lie along.
  col = mix(rgb(56.0, 42.0, 30.0), rgb(98.0, 74.0, 50.0), lump * 0.6 + b.z * 0.3 + rag * 0.1) * (0.92 + 0.18 * (grit - 0.5) * fine); { vec2 s = plates(q * 2.4 + vec2(vn(q * 1.7), 0.0)); col *= mix(0.7, 1.04, smoothstep(0.0, 0.22, s.x)) * (0.94 + 0.1 * s.y); relief = smoothstep(0.0, 0.3, s.x) * 0.05 + lump * 0.03; }
  if (clay_) { float seam = vn(vec2(u * 0.5 + 3.0, w.y * 9.0)) * 0.6 + vn(vec2(u * 2.2, w.y * 19.0)) * 0.4; col = mix(rgb(84.0, 62.0, 44.0), rgb(128.0, 96.0, 64.0), seam * 0.7 + b.z * 0.2 + lump * 0.1); vec2 s = plates(q * vec2(1.5, 2.2) + 8.0); col *= mix(0.66, 1.0, smoothstep(0.0, 0.07, s.x)) * (0.84 + 0.2 * s.y) * (0.94 + 0.14 * (grit - 0.5) * fine); col = mix(col, rgb(62.0, 48.0, 36.0), smoothstep(0.55, 0.75, vn(vec2(u * 1.1, w.y * 0.5) + 9.0)) * 0.5); relief = vn(vec2(u * 1.2, w.y * 9.0)) * 0.03; }
  if (stony) { vec2 s = plates(q * vec2(1.9, 2.6) + 3.0); float d = smoothstep(0.03, 0.34, s.x); vec3 st = mix(rgb(78.0, 76.0, 72.0), rgb(126.0, 120.0, 106.0), s.y) * mix(0.5, 1.05, d); col = mix(col * 0.8, st, step(0.24, s.y) * smoothstep(0.02, 0.08, s.x)); relief = d * 0.1; }
  if (rooty) { float v = vn(vec2(u * 0.8, 2.0)) * 0.05; float k = abs(fract((inn + v) * 14.0) - 0.5); col = mix(rgb(50.0, 38.0, 28.0), rgb(106.0, 82.0, 56.0), smoothstep(0.4, 0.1, k)) * (0.9 + 0.2 * rag); relief = smoothstep(0.5, 0.0, k) * 0.07; }
  // The fronts of cottages, gone down with the bank and still whitewashed: timber, plaster, a door, and a lit window with a cross in it.
  float town = step(min(${from('green')} - ${f1(room('green').r)}, min(${from('row')} - ${f1(room('row').r)}, ${from('ring')} - ${f1(room('ring').r)})), 3.0) * side.y;
  { float wide = 7.4; float k = floor(u / wide); float luck = h21(vec2(k, 17.0)); float a = (fract(u / wide) - 0.5) * wide; float sag_ = (luck - 0.5) * 0.12; vec2 f = vec2(a, foot - a * sag_); float here = town * step(0.4, h21(vec2(k, 29.0))); float half_ = 2.35; float d = max(abs(f.x) - half_, f.y - 2.95); float torn = (vn(q * 1.1 + 30.0) - 0.42) * 1.6; d = max(d, torn - 0.9 - f.y * 0.06 * 0.0); d = max(d, -f.y - 0.2);
    if (here > 0.5) { float in_ = within(d); vec3 wash = mix(rgb(150.0, 136.0, 106.0), rgb(182.0, 168.0, 134.0), vn(q * 1.4)) * (0.92 + 0.14 * lump); float peel = smoothstep(0.6, 0.63, vn(q * 1.9 + 12.0) * 0.7 + rag * 0.3); vec3 lath = mix(rgb(96.0, 72.0, 48.0), rgb(60.0, 46.0, 34.0), step(0.7, fract(w.y * 7.0))); wash = mix(wash, lath, peel); wash *= mix(0.7, 1.0, smoothstep(0.0, 1.0, f.y)); col = mix(col, wash, in_); relief = mix(relief, 0.02 - peel * 0.03, in_);
      float post = min(min(abs(abs(f.x) - half_ + 0.12) - 0.13, abs(f.x + 0.42) - 0.11), min(abs(f.y - 2.84) - 0.14, abs(f.y - 0.1) - 0.13)); post = min(post, max(abs(abs(f.x + 1.35) + (f.y - 1.9) * -0.62 - 0.1) - 0.09, max(abs(f.y - 2.3) - 0.5, f.x + 0.4))); float t_ = within(post) * in_; vec3 oak = mix(rgb(58.0, 44.0, 32.0), rgb(92.0, 70.0, 48.0), vn(vec2(f.x * 9.0, f.y * 9.0) * 0.5 + rag)); col = mix(col, oak, t_); relief = mix(relief, 0.09, t_);
      { vec2 g = f - vec2(-1.35, 1.3); float o = max(abs(g.x), abs(g.y)) - 0.44; float frame_ = within(abs(o + 0.04) - 0.07) * in_; float pane = within(o + 0.06) * in_; float bar = within(min(abs(g.x), abs(g.y)) - 0.028); float beat = 0.86 + 0.14 * sin(uTime * 2.3 + k * 5.0) * sin(uTime * 3.7 + k); float who = within(length((g - vec2(0.12, -0.2)) * vec2(1.0, 1.2)) - 0.12) + within(length((g - vec2(0.12, 0.0)) * vec2(0.62, 1.4)) - 0.15); vec3 glass = mix(rgb(255.0, 190.0, 96.0), rgb(200.0, 120.0, 50.0), smoothstep(0.0, 0.5, length(g))); glass = mix(glass, rgb(74.0, 42.0, 26.0), clamp(who, 0.0, 1.0) * step(0.5, h21(vec2(k, 41.0)))); col = mix(col, oak * 1.2, max(frame_, pane * bar)); float on = pane * (1.0 - bar); col = mix(col, glass * 0.5, on); lit += lin(glass) * on * 0.9 * beat; lit += vec3(0.16, 0.085, 0.03) * in_ * (1.0 - on) * smoothstep(1.3, 0.3, length(g)) * beat; }
      { vec2 g = f - vec2(1.0, 0.0); float dr = max(abs(g.x) - 0.52, max(length(vec2(g.x, max(g.y - 1.42, 0.0))) - 0.52, -g.y)); float plank = within(0.03 - abs(fract(g.x / 0.21) - 0.5) * 0.21 + 0.06); vec3 paint_ = luck < 0.35 ? rgb(84.0, 52.0, 42.0) : luck < 0.7 ? rgb(52.0, 70.0, 74.0) : rgb(74.0, 78.0, 46.0); paint_ *= (0.86 + 0.24 * vn(vec2(g.x * 30.0, g.y * 2.0))) * (1.0 - 0.4 * within(abs(fract(g.x / 0.21) - 0.5) * -0.21 + 0.095)); col = mix(col, paint_, within(dr) * in_); col = mix(col, oak * 1.15, within(abs(dr - 0.06) - 0.08) * in_ * step(0.0, f.y)); relief = mix(relief, -0.04, within(dr) * in_); col = mix(col, rgb(150.0, 116.0, 56.0), within(length(g - vec2(0.34, 0.9)) - 0.05) * in_); }
      // The thatch of its eaves, run down over the top of it.
      float eave = max(abs(f.x) - half_ - 0.4, max(2.96 - f.y + 0.14 * vn(vec2(u * 5.0, 1.0)), f.y - 3.9 + 0.5 * vn(vec2(u * 0.9, 3.0)))); float straw = vn(vec2(u * 24.0, w.y * 2.2)); vec3 th = mix(rgb(92.0, 74.0, 44.0), rgb(138.0, 112.0, 66.0), straw) * mix(0.66, 1.05, smoothstep(2.9, 3.4, f.y)); th = mix(th, rgb(66.0, 80.0, 38.0), smoothstep(0.5, 0.66, vn(q * 1.3 + 8.0))); col = mix(col, th, within(eave)); relief = mix(relief, 0.14 + straw * 0.03, within(eave)); col *= 1.0 - 0.45 * smoothstep(0.5, 0.0, 2.95 - f.y) * in_; } }
  // The mould, threaded through the earth: it is what there is to see by.
  float th = threads(q * 0.9) * (1.0 - step(0.5, up)); col = mix(col, rgb(126.0, 146.0, 166.0), th * 0.4); lit += vec3(0.04, 0.13, 0.3) * th * (0.6 + 0.4 * sin(uTime * 0.6 + u * 0.4)) * 0.8;
  // Roots down the face from the turf, and moss on the ledges, at the brow and along the foot.
  float rt = vn(vec2(u * 2.6 + vn(vec2(u * 0.6, w.y * 0.6)) * 1.6, 3.0)); float reach = 0.5 + 3.0 * vn(vec2(u * 0.5, 17.0)); float run = smoothstep(0.66, 0.74, rt) * smoothstep(reach, reach * 0.6, side.x); col = mix(col, mix(rgb(54.0, 40.0, 30.0), rgb(112.0, 86.0, 58.0), smoothstep(0.68, 0.9, rt)), run * 0.9); relief = mix(relief, relief * 0.4 + smoothstep(0.66, 0.9, rt) * 0.12, run);
  float hangs = 0.18 + 0.5 * vn(vec2(u * 0.8, 2.0)) * vn(vec2(u * 2.3, 7.0)) + 0.14 * vn(vec2(u * 4.1, 5.0)); float shelf = max(smoothstep(0.22, 0.42, up + (lump - 0.5) * 0.2), within(side.x - hangs)); shelf = max(shelf, smoothstep(0.12, -0.05, foot - 0.08 - 0.8 * vn(vec2(u * 0.6, 8.0)) * vn(vec2(u * 1.9, 3.0))) * step(-0.4, foot)); vec4 m = mossy(w.xz * 0.5 + q); col = mix(col, m.rgb, shelf); relief = mix(relief, m.a * 0.06, shelf);
  col = mix(col, rgb(20.0, 34.0, 52.0), smoothstep(-0.2, -2.0, foot) * 0.75); wet = smoothstep(0.2, -0.3, foot) * 0.6; col *= mix(0.68, 1.0, smoothstep(0.0, 1.5, abs(foot))) * mix(1.0, 0.8, smoothstep(5.0, 12.0, foot));
  glow = lin(col) * lamp * mix(1.0, 0.42, smoothstep(2.0, 8.0, foot)) * 0.6 + lit;`;

/** The den's land: see `land` in wardedDen.js. */
export const buildUndercapLand = (ground) => buildLowLand(V, { rock: EARTH, dip, brow: BROW, swell: 0.5, head: HEAD, ground: GROUND, walls: WALLS }, ground);
