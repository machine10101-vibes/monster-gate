import { bedPile } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { SQUIBWORKS_DEN as V } from '../data/lowCasDens.js';
import { buildLowLand, f1, measures } from './lowLand.js';

/**
 * The land of the Squibworks: a powder mill dug square into a hill of yellow sandstone by people who own a ruler. Blocks and props
 * in the walls, soot where things have gone off, a band of everybody's handprints; underfoot setts with cart tracks, straw, boards
 * pink with powder, sand measured off in paces, and the launching floor, with its numbers and its rings and its scorches. What
 * stands on it is in squibworksProps.js, where in squibworks.js.
 */
const { GROUND_IN, WALL_IN, from, mid } = measures(V);
const room = (id) => V.rooms.find((r) => r.id === id);

/** The courses: `kind` 0 sandstone blocks, 1 a beam of timber let in. */
const COURSES = bedPile(20, (k) => {
  const r = (i) => seedHash(0x50b1, k, i);
  const beam = k % 5 === 2;
  return { t: beam ? 0.3125 : 0.5 + Math.floor(r(1) * 4) * 0.0625, tone: r(2), kind: beam ? 1 : 0, proud: beam ? 0.12 : 0.02 + r(3) * 0.05 };
});
const dip = (x, z) => vnoise(x * 0.05, z * 0.05, 671) * 0.3;
/** The brow: a coping of boards. */
const BROW = [[0.34, 0.16, -0.2], [0.05, 0.16, 0], [0, 0.05, 1.2]];
/** Everybody's colours. */
const PAINTS = ['rgb(168.0, 62.0, 96.0)', 'rgb(52.0, 112.0, 146.0)', 'rgb(112.0, 142.0, 52.0)', 'rgb(176.0, 132.0, 46.0)', 'rgb(150.0, 54.0, 42.0)', 'rgb(112.0, 80.0, 146.0)'];
/** How far inside a square hall's walls p is; less than nothing outside it. */
const within = (id, more = 0) => { const r = room(id); const [hw, hd] = r.box || [r.r, r.r]; return `min(${f1(hw + more)} - abs(p.x - ${f1(r.x)}), ${f1(hd + more)} - abs(p.y - ${f1(r.z)}))`; };

const HEAD = `
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  vec3 dyed(float k){ float n = floor(fract(k) * 6.0); return ${PAINTS.slice(0, 5).map((c, i) => `n < ${i + 1}.0 ? ${c} : `).join('')}${PAINTS[5]}; }
  /** Distance out from a handprint about the origin, its fingers up +y. */
  float printed(vec2 q){ float d = length((q + vec2(0.0, 0.03)) * vec2(1.0, 0.92)) - 0.075; for (int k = 0; k < 4; k++) { float a = -0.45 + float(k) * 0.3; vec2 e = vec2(sin(a), cos(a)); float l = clamp(dot(q, e), 0.0, 0.19); d = min(d, length(q - e * l) - 0.021); } vec2 t = normalize(vec2(1.0, 0.35)); d = min(d, length(q - t * clamp(dot(q, t), 0.0, 0.14)) - 0.022); return d; }
  /** A numeral drawn with straight strokes as on a clock that counts: seven bars in a box 1 by 2 about the origin. */
  float numeral(vec2 q, float n){ vec2 a = abs(q); float d = 9.0; float w = 0.13;
    bool b0 = n != 1.0 && n != 4.0; bool b1 = n != 0.0 && n != 1.0 && n != 7.0; bool b2 = n != 1.0 && n != 4.0 && n != 7.0; bool tl = n != 1.0 && n != 2.0 && n != 3.0 && n != 7.0; bool tr = n != 5.0 && n != 6.0; bool bl = n == 0.0 || n == 2.0 || n == 6.0 || n == 8.0; bool br = n != 2.0;
    if (b0) d = min(d, max(a.x - 0.5, abs(q.y - 0.87) - w)); if (b1) d = min(d, max(a.x - 0.5, abs(q.y) - w)); if (b2) d = min(d, max(a.x - 0.5, abs(q.y + 0.87) - w));
    if (tl) d = min(d, max(abs(q.x + 0.5 - w) - w, abs(q.y - 0.5) - 0.5)); if (tr) d = min(d, max(abs(q.x - 0.5 + w) - w, abs(q.y - 0.5) - 0.5)); if (bl) d = min(d, max(abs(q.x + 0.5 - w) - w, abs(q.y + 0.5) - 0.5)); if (br) d = min(d, max(abs(q.x - 0.5 + w) - w, abs(q.y + 0.5) - 0.5)); return d; }
  /** Boards \`w\` wide laid along q.x: how far from an edge, and which. */
  vec2 boards(vec2 q, float w){ float j = floor(q.y / w); float x = q.x / 3.4 + h21(vec2(j, 5.0)); float e = min((0.5 - abs(fract(q.y / w) - 0.5)) * w, (0.5 - abs(fract(x) - 0.5)) * 3.4); return vec2(e, h21(vec2(floor(x), j))); }
  vec3 plank(vec2 q, vec2 b){ float g = vn(vec2(q.x * 1.6 + b.y * 40.0, q.y * 24.0)); return mix(mix(rgb(96.0, 70.0, 46.0), rgb(138.0, 106.0, 70.0), b.y), rgb(70.0, 50.0, 34.0), smoothstep(0.5, 0.8, g) * 0.5) * (1.0 - 0.55 * within(b.x - 0.014)); }
  /** Where something has gone off: how burnt it is at p, over a scatter of places \`s\` metres apart. */
  float scorch(vec2 q, float s, float often){ vec2 id = floor(q / s); float k = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = id + vec2(float(i), float(j)); if (h21(c + 3.0) > often) continue; vec2 o = q - (c + 0.5 + (vec2(h21(c), h21(c + 9.0)) - 0.5) * 0.7) * s; float r = length(o); float a = atan(o.y, o.x); float size = s * (0.16 + 0.16 * h21(c + 5.0)); float ray = vn(vec2(a * 5.0 + h21(c) * 50.0, 1.0)); k = max(k, smoothstep(size * (0.8 + ray * 0.9), size * 0.2, r)); } return k; }`;

const GROUND = `
  ${GROUND_IN}
  float mid = vn(p * 0.27 + 21.0); float rag = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.3 + 11.0); float fine = clamp(1.5 - aa * 60.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 24.0, 0.0, 1.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; vec3 lit = vec3(0.0);
  float trod = smoothstep(0.2, 0.85, lay.y + (rag - 0.5) * 0.4 + (mid - 0.5) * 0.4) * low;
  // Setts of sandstone, in rows, worn down into two tracks by the carts.
  { vec2 q = vec2(p.x / 0.44, p.y / 0.3); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = vec2(0.5 - abs(fract(q.x) - 0.5), 0.5 - abs(fract(q.y) - 0.5)) * vec2(0.44, 0.3); float e = min(f.x, f.y); float k = h21(floor(q)); float dome = smoothstep(0.0, 0.07, e); col = mix(rgb(124.0, 104.0, 74.0), rgb(164.0, 140.0, 102.0), k) * mix(0.56, 1.0, dome) * (0.9 + 0.2 * lump) * (0.95 + 0.12 * (grit - 0.5) * fine); col = mix(col, rgb(120.0, 112.0, 100.0), step(0.86, k) * 0.6); relief = dome * 0.035 + k * 0.01; }
  float yard_ = ${within('yard', 5)}; float sty_ = ${within('sty', 0.6)}; float mill_ = ${within('mill', 0.6)}; float range_ = ${within('range', 0.6)}; float launch_ = ${from('launch')}; float silo_ = ${within('silo', 3)};
  { float x = p.x - ${f1(room('yard').x)}; float turn_ = (vn(vec2(p.y * 0.12, 4.0)) - 0.5) * 3.0; float rut = smoothstep(0.26, 0.08, abs(abs(x + turn_) - 0.72)) * step(0.0, yard_) * low; col = mix(col, rgb(90.0, 74.0, 54.0), rut * 0.85); relief -= rut * 0.03; }
  // The sty: straw over mud, and a great deal of trotting.
  float pen = smoothstep(0.0, 1.2, sty_ + (rag - 0.5) * 1.4) * low;
  if (pen > 0.0) { vec2 q = p * 2.2; vec3 mud = mix(rgb(84.0, 62.0, 42.0), rgb(122.0, 92.0, 60.0), lump * 0.6 + mid * 0.4); float straw = 0.0; float tone = 0.0; for (int k = 0; k < 3; k++) { vec2 r_ = turned(float(k) * 1.1 + 0.3) * p * vec2(2.4, 15.0) + float(k) * 17.0; vec2 c = floor(r_); vec2 f = fract(r_) - 0.5; float on = step(0.3, h21(c)); float l = smoothstep(0.34, 0.1, abs(f.y)) * smoothstep(0.5, 0.42, abs(f.x)) * on; if (l > straw) { straw = l; tone = h21(c + 5.0); } } float thick = smoothstep(0.34, 0.62, vn(p * 0.4 + 33.0) * 0.55 + lump * 0.3 + rag * 0.15 + 0.04); vec3 st = mix(rgb(138.0, 110.0, 58.0), rgb(186.0, 154.0, 88.0), tone); mud = mix(mud, mix(rgb(120.0, 96.0, 54.0), st, straw * close_ + (1.0 - close_) * 0.6), thick);
    vec2 c = p / 1.5; vec2 id = floor(c); vec2 o = turned(h21(id) * 6.3) * ((fract(c) - 0.5 - (vec2(h21(id + 1.0), h21(id + 4.0)) - 0.5) * 0.6) * 1.5); float wander = vn(p * 0.35 + 90.0); float hoof = min(length((vec2(abs(o.x) - 0.075, o.y)) * vec2(1.6, 1.0)) - 0.13, 9.0); float dent = within(hoof) * step(0.62, h21(id + 7.0)) * step(0.5, wander); mud = mix(mud, rgb(62.0, 46.0, 34.0), dent * 0.7); col = mix(col, mud, pen); relief = mix(relief, straw * thick * 0.03 - dent * 0.05, pen); }
  // The mixing floor: boards pegged with copper, since iron strikes sparks; pink, blue and yellow trodden all over them.
  float deck = step(0.0, mill_) * low;
  if (deck > 0.5) { vec2 b = boards(p, 0.34); col = plank(p, b) * (0.94 + 0.14 * lump); relief = smoothstep(0.0, 0.03, b.x) * 0.012; vec2 peg = vec2(abs(fract(p.x / 1.7) - 0.5) * 1.7, abs(fract(p.y / 0.34) - 0.5) * 0.34 - 0.06); float pg = within(length(vec2(peg.x, peg.y)) - 0.026); col = mix(col, rgb(168.0, 104.0, 62.0), pg); wet = pg * 0.5;
    // Plates of copper let in where the pans stand, and the line nobody is to cross with a pipe lit.
    vec2 q = abs(p - ${mid('mill')}); float plate = max(q.x - 6.4, q.y - 6.4); vec2 t = (p - ${mid('mill')}) / 1.6; float seam = (0.5 - max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5))) * 1.6; vec3 cop = mix(rgb(128.0, 78.0, 48.0), rgb(160.0, 102.0, 64.0), h21(floor(t)) * 0.6 + lump * 0.4); cop = mix(cop, rgb(76.0, 112.0, 98.0), smoothstep(0.6, 0.74, vn(p * 0.9 + 4.0) * 0.7 + rag * 0.3) * 0.7); cop *= 1.0 - 0.5 * within(seam - 0.02); vec2 rv = vec2(abs(fract(t.x * 4.0) - 0.5), seam); cop = mix(cop, rgb(186.0, 128.0, 84.0), within(length(vec2(rv.x * 0.4, seam - 0.1)) - 0.034)); float in_ = within(plate); col = mix(col, cop, in_); relief = mix(relief, 0.02, in_); wet = mix(wet, 0.32, in_);
    float line_ = within(abs(plate - 0.5) - 0.2); float st = step(0.5, fract((p.x + p.y) / 0.7)); col = mix(col, mix(rgb(44.0, 40.0, 36.0), rgb(184.0, 144.0, 50.0), st) * (0.86 + 0.2 * lump), line_ * smoothstep(0.66, 0.6, rag * 0.5 + mid * 0.5)); }
  // Powder, wherever the mixing floor has been walked out of.
  { float near_ = smoothstep(-8.0, 3.0, mill_); vec2 q = p * 0.42; vec2 s = plates(q + vec2(vn(p * 0.6), vn(p * 0.6 + 4.0))); float drift = smoothstep(0.66, 0.9, vn(p * 0.55 + 50.0) * 0.6 + rag * 0.3 + s.x * 0.45 - trod * 0.06) * near_ * low; float puff_ = smoothstep(0.35, 0.75, grit * 0.6 + rag * 0.4); col = mix(col, mix(dyed(s.y * 3.7), rgb(150.0, 128.0, 104.0), 0.22) * (0.8 + 0.34 * grit), drift * mix(0.3, 0.78, puff_)); }
  // The range: raked sand, a line at every five paces with its number.
  float sand = smoothstep(0.0, 0.5, range_) * low;
  if (sand > 0.0) { float comb = sin((p.y * 1.0 + (vn(p * 0.5) - 0.5) * 1.6) * 16.0) * 0.5 + 0.5; vec3 s = mix(rgb(160.0, 130.0, 84.0), rgb(194.0, 164.0, 112.0), mid * 0.5 + comb * 0.3 * close_ + 0.2) * (0.95 + 0.1 * (grit - 0.5) * fine); float z = ${f1(room('range').z + room('range').box[1])} - p.y; float n = floor((z + 2.5) / 5.0); float off = abs(z - n * 5.0); float line_ = within(off - 0.08) * step(0.5, n) * step(n, 7.5) * smoothstep(0.7, 0.62, rag); s = mix(s, rgb(214.0, 200.0, 168.0), line_ * 0.85); vec2 q = vec2(p.x - ${f1(room('range').x - 9.4)}, -(p.y - (${f1(room('range').z + room('range').box[1])} - n * 5.0)) - 1.25) / 0.8; float m = within(numeral(q, n) * 0.8) * step(0.5, n) * step(n, 7.5) * smoothstep(0.72, 0.62, rag); s = mix(s, rgb(150.0, 54.0, 40.0), m * 0.85); float burnt = scorch(p, 5.0, 0.55) * smoothstep(6.0, 16.0, z); s = mix(s, rgb(48.0, 42.0, 38.0), burnt * 0.85); col = mix(col, s, sand); relief = mix(relief, comb * 0.012 - burnt * 0.02, sand); wet *= 1.0 - sand; }
  // The launching floor: flags, with a target painted on them for it to come back to, and the count about it.
  float pad_ = smoothstep(${f1(room('launch').r + 2)}, ${f1(room('launch').r + 1)}, launch_) * low;
  if (pad_ > 0.0) { vec2 o = p - ${mid('launch')}; vec2 t = o / 1.5; t.x += mod(floor(t.y), 2.0) * 0.5; float e = (0.5 - max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5))) * 1.5; float k = h21(floor(t)); vec3 flag_ = mix(rgb(126.0, 112.0, 88.0), rgb(160.0, 142.0, 110.0), k * 0.7 + lump * 0.3) * (0.95 + 0.1 * (grit - 0.5) * fine); flag_ *= 1.0 - 0.5 * within(e - 0.02); float r = length(o); float a = atan(o.x, -o.y); float worn_ = smoothstep(0.66, 0.58, vn(p * 0.9 + 70.0) * 0.6 + rag * 0.4); float al = worn_ * 0.86;
    flag_ = mix(flag_, rgb(156.0, 58.0, 42.0), within(abs(r - 3.0) - 0.5) * al); flag_ = mix(flag_, rgb(196.0, 182.0, 148.0), within(abs(r - 5.0) - 0.45) * al); flag_ = mix(flag_, rgb(156.0, 58.0, 42.0), within(r - 1.1) * al); flag_ = mix(flag_, rgb(52.0, 96.0, 128.0), within(abs(r - 13.4) - 0.3) * al);
    // Nine, and round to nothing; each in a colour, all of them the right way up for whoever comes in.
    float n = mod(floor(a / 6.2832 * 10.0 + 0.5) + 10.0, 10.0); vec2 q = vec2(o.x - sin(n * 0.62832) * 10.2, -o.y - cos(n * 0.62832) * 10.2); float num = mod(10.0 - n, 10.0); float ring = within(abs(length(q) - 1.9) - 0.14); float d = numeral(q * vec2(1.0, 1.0), num) ; flag_ = mix(flag_, dyed(n * 0.37 + 0.05), max(within(d), ring) * al);
    // A fan of arrows out to the one for the moon.
    vec2 m_ = vec2(abs(o.x), -o.y - 15.4); float ar = fract(m_.y / 1.9 - m_.x * 0.45); float arrow_ = step(0.55, ar) * step(0.0, m_.y) * step(m_.x, 2.4); flag_ = mix(flag_, rgb(190.0, 146.0, 50.0), arrow_ * al * 0.9);
    float burnt = scorch(p + 3.0, 7.5, 0.6); flag_ = mix(flag_, rgb(44.0, 39.0, 36.0), burnt * 0.86); col = mix(col, flag_, pad_); relief = mix(relief, smoothstep(0.0, 0.05, e) * 0.02, pad_); wet *= 1.0 - pad_; }
  // The silo: iron plates, a ring of warning about the place where it stands.
  float pit = step(0.0, silo_) * low * step(p.y, ${f1(room('silo').z + room('silo').r + 1)});
  if (pit > 0.5) { vec2 o = p - ${mid('silo')}; vec2 t = o / 2.0; float e = (0.5 - max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5))) * 2.0; vec3 ir = mix(rgb(82.0, 80.0, 82.0), rgb(112.0, 108.0, 106.0), h21(floor(t)) * 0.6 + lump * 0.4); ir = mix(ir, rgb(128.0, 78.0, 48.0), smoothstep(0.56, 0.72, vn(p * 0.7 + 9.0) * 0.7 + rag * 0.3) * 0.7); vec2 dia = abs(fract(turned(0.785) * p * 2.6) - 0.5); ir *= 1.0 + 0.16 * within(max(dia.x * 0.5, dia.y) * 0.3 - 0.05) * close_; ir *= 1.0 - 0.5 * within(e - 0.018); ir = mix(ir, rgb(168.0, 106.0, 64.0), within(length(vec2((abs(fract(t.x * 4.0) - 0.5)) * 0.5, e - 0.12)) - 0.04)); float r = length(o); float st = step(0.5, fract(atan(o.y, o.x) / 6.2832 * 26.0 + r * 0.25)); ir = mix(ir, mix(rgb(44.0, 40.0, 36.0), rgb(184.0, 144.0, 50.0), st), within(abs(r - 5.6) - 0.4) * smoothstep(0.7, 0.62, rag)); ir = mix(ir, rgb(36.0, 33.0, 32.0), smoothstep(5.0, 2.0, r + (rag - 0.5) * 3.0) * 0.85); col = ir; relief = smoothstep(0.0, 0.04, e) * 0.015; wet = 0.34; }
  // Soot and swept-up dust at the foot of the walls.
  col = mix(col, rgb(72.0, 62.0, 50.0), smoothstep(1.3, 0.1, edge + (rag - 0.5) * 0.9) * 0.6); if (top > 0.5) { vec2 b = boards(p.yx, 0.4); col = plank(p.yx, b) * 0.7; col = mix(col, rgb(108.0, 84.0, 56.0), smoothstep(0.4, 0.6, mid * 0.6 + lump * 0.4) * 0.8); }
  col *= mix(0.6, 1.0, smoothstep(0.0, 1.5, edge)); glow = lin(col) * lamp * 0.58 + lit;`;

const WALLS = `
  ${WALL_IN}
  vec4 b = bedOf(bed); bool beam = b.w > 0.5; vec2 q = vec2(u, w.y); float lump = vn(q * 2.3 + 5.0); float grit = vn(q * 21.0); float drift = vn(q * 0.31 + 40.0); float fine = clamp(1.4 - aa * 40.0, 0.0, 1.0); float rag = vn(q * 9.0); vec3 lit = vec3(0.0);
  // Blocks of sandstone with the pick's marks in them.
  float long_ = 0.9 + 0.5 * b.z; float row = floor(bed); float x = u / long_ + h21(vec2(row, 3.0)); float e = min((0.5 - abs(fract(x) - 0.5)) * long_, min(bed - b.x, b.y - bed)); float k = h21(vec2(floor(x), row)); float pick_ = vn((turned(0.6 + k) * q) * vec2(3.0, 22.0)); col = mix(rgb(132.0, 106.0, 70.0), rgb(176.0, 146.0, 100.0), k * 0.6 + drift * 0.4) * (0.9 + 0.16 * pick_ * clamp(1.5 - aa * 16.0, 0.0, 1.0)) * (0.96 + 0.1 * (grit - 0.5) * fine); col *= mix(0.6, 1.0, smoothstep(0.0, 0.035, e)); relief = smoothstep(0.0, 0.05, e) * 0.02 + pick_ * 0.008;
  if (beam) { float g = vn(vec2(u * 1.4, w.y * 26.0)); col = mix(rgb(84.0, 60.0, 40.0), rgb(124.0, 92.0, 60.0), b.z * 0.5 + g * 0.5) * (1.0 - 0.4 * within(0.02 - min(bed - b.x, b.y - bed))); float bolt = within(length(vec2((fract(u / 1.6) - 0.5) * 1.6, bed - (b.x + b.y) * 0.5)) - 0.055); col = mix(col, rgb(164.0, 102.0, 62.0), bolt); relief = 0.05 + g * 0.01 + bolt * 0.03; }
  // Posts up the face at every four paces.
  { float wide = 4.0; float a = (fract(u / wide) - 0.5) * wide; float post = within(abs(a) - 0.2); float g = vn(vec2(u * 26.0, w.y * 1.4)); vec3 oak = mix(rgb(78.0, 56.0, 38.0), rgb(122.0, 90.0, 58.0), g * 0.7 + 0.3 * h21(vec2(floor(u / wide), 9.0))) * (1.0 - 0.4 * within(0.03 - 0.2 + abs(a))); col = mix(col, oak, post); relief = mix(relief, 0.1, post); col *= 1.0 - 0.3 * within(abs(a) - 0.34) * (1.0 - post); }
  // The stripe of warning at knee height; above it everybody's hand, in whatever they had been mixing.
  float plainly = side.y; { float y = foot - 0.55; float st = step(0.5, fract((u + y) / 0.8)); float band = within(abs(y) - 0.17) * plainly * smoothstep(0.7, 0.6, rag * 0.4 + drift * 0.6); col = mix(col, mix(rgb(46.0, 42.0, 38.0), rgb(182.0, 142.0, 48.0), st) * (0.86 + 0.2 * lump), band * 0.92);
    vec2 c = vec2(u / 0.8, (foot - 0.95) / 0.8); vec2 id = floor(c); vec2 o = (fract(c) - 0.5 - (vec2(h21(id + 2.0), h21(id + 6.0)) - 0.5) * 0.3) * 0.8; o = turned((h21(id + 4.0) - 0.5) * 1.3) * o / 1.7; float often = id.y < 1.0 ? 0.6 : id.y < 2.0 ? 0.3 : 0.06; float h_ = within(printed(o)) * step(h21(id + 11.0), often) * step(0.0, id.y) * step(id.y, 2.5) * plainly * close_wall; col = mix(col, dyed(h21(id + 13.0)) * (0.86 + 0.3 * rag), h_ * 0.88); }
  // Soot: fans of it up the face wherever something got away from somebody.
  { float wide = 9.0; float c = floor(u / wide); float a = (fract(u / wide) - 0.5) * wide + (h21(vec2(c, 5.0)) - 0.5) * 4.0; vec2 o = vec2(a, foot - 0.6 - 2.2 * h21(vec2(c, 6.0))); float r = length(o * vec2(1.0, o.y > 0.0 ? 0.62 : 1.3)); float ray = vn(vec2(atan(o.y, o.x) * 6.0 + c * 13.0, 2.0)); float burnt = smoothstep(1.9 * (0.6 + ray * 0.8), 0.3, r) * step(0.45, h21(vec2(c, 8.0))); col = mix(col, rgb(42.0, 37.0, 34.0), burnt * 0.82); float burst_ = within(abs(r - 0.9 - ray * 0.7) - 0.05) * burnt; col = mix(col, dyed(h21(vec2(c, 12.0))), burst_ * 0.6); }
  // Pipes of copper along the top, where the mill is.
  { float y = foot - 3.35; float in_ = plainly * step(min(${from('mill')}, ${from('launch')}), ${f1(room('launch').r + 6)}); float d = abs(y) - 0.11; float pipe = within(d) * in_; vec3 cop = mix(rgb(112.0, 66.0, 40.0), rgb(190.0, 124.0, 78.0), smoothstep(-0.1, 0.07, y)); float band = within(abs((fract(u / 2.2) - 0.5) * 2.2) - 0.09) * within(abs(y) - 0.15) * in_; col = mix(col, cop, pipe); col = mix(col, rgb(150.0, 116.0, 58.0), band); relief = mix(relief, 0.14, max(pipe, band)); wet = max(pipe, band) * 0.4; col *= 1.0 - 0.35 * within(abs(y + 0.2) - 0.1) * in_ * (1.0 - pipe); }
  col = mix(col, rgb(70.0, 58.0, 44.0), smoothstep(0.5, 0.0, foot + (rag - 0.5) * 0.3) * 0.6); col = mix(col, rgb(108.0, 84.0, 56.0), smoothstep(0.3, 0.6, up) * 0.6);
  col *= mix(0.66, 1.0, smoothstep(0.0, 1.4, abs(foot))) * mix(1.0, 0.78, smoothstep(5.0, 12.0, foot)); glow = lin(col) * lamp * mix(1.0, 0.42, smoothstep(2.0, 8.0, foot)) * 0.6 + lit;`.replace('close_wall', 'clamp(1.6 - aa * 12.0, 0.0, 1.0)');

/** The den's land: see `land` in wardedDen.js. */
export const buildSquibworksLand = (ground) => buildLowLand(V, { rock: COURSES, dip, brow: BROW, swell: 0.06, head: HEAD, ground: GROUND, walls: WALLS }, ground);
