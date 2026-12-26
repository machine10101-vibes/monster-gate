import * as THREE from 'three';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { wayDist } from './denCraft.js';
import { seedHash } from './ambientClock.js';
import { tunnelLine } from '../data/casindoraDens.js';
import { vnoise } from '../data/denPlans.js';

/**
 * The land of Casindora's four open caverns (src/world/casindoraDens.js): the Durnhal Deeps, each cavern of them its own rock
 * (dwarf flags, glowing moss, seams of crystal, flowstone at the lake, basalt at the rift, a pit of old bones); the brick drains
 * under Falenstine; the Deep Mine's trodden galleries with their ore in the walls; and the black halls of the Blackrock Delve.
 * One eased land to each, drawn by what lies where: which room a spot belongs to, how far off its walls and its water are, how
 * well the ground is walked, and what light falls on it.
 */

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);
/** The rock is cut in shelves this high, and stands at least this far over the floor beside it. */
const SHELF = 1.25;
const LIP = 2.6;

const LAY = 3;
const LIT = 2;
const FAR = 2.5;
/** How far from water or lava the ground still tells of it, and how far from the middle of a way it is walked bare. */
const SHORE = 5;
const TREAD = 4;
/** Rock further than this from any floor is drawn plain, and the land is drawn in squares this wide. */
const SIGHT = 4;
const SQUARE = 36;

/** The camera looks over the rock south of a floor: how high it may stand there, over that floor, `far` cells off it. */
const LOOK = 15;
const underSight = (far) => LIP + SHELF * Math.floor(((far - 1) * 0.36) / SHELF);
/** How far the first floor lies north of a rock cell, or LOOK if there is none so near. */
const lookedOver = (cavern, x, z) => {
  for (let d = 1; d < LOOK; d++) if (cavern(x, z - d)) return d;
  return LOOK;
};
/** Natural rock: low where it is looked over, climbing in broad shelves behind and beside the floor. */
const cave = ({ x, z, base, cavern }) => {
  const swell = vnoise(x * 0.19, z * 0.19, 61);
  let [south, side] = [9, 9];
  for (let d = 8; d >= 1; d--) {
    if (cavern(x, z + d)) south = d;
    if (cavern(x - d, z) || cavern(x + d, z)) side = d;
  }
  const high = LIP + SHELF * Math.round(Math.min(1.4 + Math.floor((Math.min(south, side + 1) - 1) / 3) * 1.4, 4) + swell * 2);
  return base + Math.min(high, underSight(lookedOver(cavern, x, z) + swell * 2 - 0.6));
};

/* ------------------------------------------------ what every one of them is drawn with ------------------------------------------------ */

const COMMON = `
  float take(float w, float ragged){ return smoothstep(0.4, 0.6, w + (ragged - 0.5) * 0.5); }
  mat2 turned(float a){ float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }
  float segment(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  /** A dwarf rune in a square of side 1 about nought: how far off its nearest stroke is. */
  float runeOf(vec2 q, float k){ float s = k < 0.5 ? 0.0 : 0.17; float d = min(segment(q, vec2(-s, -0.36), vec2(-s, 0.36)), s > 0.0 ? segment(q, vec2(s, -0.36), vec2(s, 0.36)) : 9.0);
    float a = fract(k * 7.0); float b = fract(k * 13.0); d = min(d, segment(q, vec2(-s, 0.36 - a * 0.3), vec2(0.24, 0.12 - a * 0.3))); return b > 0.4 ? min(d, segment(q, vec2(-s, -0.3 + b * 0.3), vec2(0.24, -0.02 + b * 0.24))) : min(d, segment(q, vec2(-0.24, -0.1), vec2(s, 0.12))); }
  /** Broken bedrock: great slabs with smaller cracks across some of them, grit in the joints. */
  vec3 slabs(vec2 p, vec3 lo, vec3 hi, out float rise, out vec2 big){ vec2 q = p + (vec2(vn(p * 0.8), vn(p * 0.8 + 5.0)) - 0.5) * 1.1; big = plates(q * 0.52); vec2 small = plates(q * 1.5 + 9.0);
    float cut = smoothstep(0.0, 0.032, big.x); float crack = mix(1.0, smoothstep(0.0, 0.05, small.x), step(0.5, big.y)); float grain = vn(p * 9.0) * 0.6 + vn(p * 23.0 + 4.0) * 0.4; float broad = vn(p * 0.9 + 30.0);
    vec3 c = mix(lo, hi, clamp(0.2 + fract(big.y * 7.3) * 0.42 + (broad - 0.5) * 0.5 + (grain - 0.5) * 0.45, 0.0, 1.0)); c *= mix(0.62, 1.0, cut) * mix(0.8, 1.0, crack); c *= 1.0 + smoothstep(0.03, 0.09, big.x) * smoothstep(0.17, 0.09, big.x) * 0.12;
    rise = smoothstep(0.0, 0.12, big.x) * (0.05 + 0.05 * fract(big.y * 3.7)) + crack * 0.012 + grain * 0.012; return c; }
  /** Loose stones, thick where many is high: how much of one lies here (x), its number (y), how proud (z). */
  vec3 stones(vec2 p, float size, float many){ vec2 c = plates(p / size + 13.0); float on = step(1.0 - many, fract(c.y * 5.1)); return vec3(on * smoothstep(0.06, 0.14, c.x), fract(c.y * 9.7), on * smoothstep(0.05, 0.4, c.x) * size * 0.3); }
  /** Cut stone laid in courses of size, each shifted on the last: its distance to a joint (x), number (y), and where in the stone this is. */
  vec2 courses(vec2 p, vec2 size, float bond, out vec2 at){ float row = floor(p.y / size.y); float x = p.x / size.x + mod(row, 2.0) * bond; vec2 id = vec2(floor(x), row); at = vec2(fract(x), fract(p.y / size.y)); vec2 e = min(at, 1.0 - at) * size; at = (at - 0.5) * size; return vec2(min(e.x, e.y), h21(id + 3.0)); }`;

/** What both kinds of surface of a cave begin with. */
const START = `vec3 lamp = lampOn(p); vec3 lit = vec3(0.0);`;
const FLOOR = `
  vec4 lay = texture2D(uLay, UV_LAY); vec4 ka = texture2D(uKa, UV_K); vec4 kb = texture2D(uKb, UV_K); ${START} float edge = lay.x * ${f1(FAR)}; float shore = lay.z; bool bed_ = shore > 0.995; if (bed_) top = 0.0; float low = 1.0 - step(0.5, top);
  float mid = vn(p * 0.31 + 21.0); float ragged = vn(p * 1.9 + 3.0) * 0.6 + vn(p * 6.1) * 0.4; float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 17.0) * 0.5 + vn(p * 39.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); float trod = lay.y * low; float rs; float rm; vec2 big; float deep = texture2D(uGem, UV_K).a * 8.0 - w.y;`;
/** The bank of a lake of fire as it goes under: black, cracked, redder the nearer the fire. */
const HOT_BANK = `{ float hc = smoothstep(0.1, 0.42, deep + (lump - 0.5) * 0.2); vec2 bc = plates(p * 1.9 + 3.0); float cut = within((bc.x - 0.03 - 0.05 * hc) / 1.9); col = mix(rgb(34.0, 26.0, 27.0), rgb(74.0, 54.0, 50.0), bc.y * 0.5 + grit * 0.4); col = mix(col, rgb(96.0, 30.0, 12.0), hc * 0.7); relief = smoothstep(0.0, 0.1, bc.x) * 0.05; lit += vec3(1.0, 0.24, 0.02) * (cut * 0.8 + hc * hc * 0.45) * (0.7 + 0.5 * lump); }`;
/** The light of the lamps, and the dark at the foot of the walls. */
const FLOOR_END = `
  col *= mix(0.52, 1.0, smoothstep(0.0, 1.5, low > 0.5 ? edge : lay.w * ${f1(FAR)})); if (top > 0.5) { col *= 0.6; lit *= 0.35; lamp *= 0.7; }
  glow = lin(col) * lamp * 0.62 + lit; col *= 0.9 + 0.24 * dot(lamp, vec3(0.333));`;

const FACE = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool acrossX = abs(vUp_.x) > abs(vUp_.z); float along_ = acrossX ? w.z : w.x; float slant = w.x * 0.8 + w.z * 0.6; vec4 ka = texture2D(uKa, UV_K); vec4 kb = texture2D(uKb, UV_K); vec4 gem = texture2D(uGem, UV_K); ${START}
  float level = gem.a * 8.0; float foot = w.y - level; float lump = n3(w * vec3(1.7, 2.4, 1.7)); float grit = n3(w * 15.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float broad = n3(w * vec3(0.5, 0.8, 0.5)); float rm;`;
const FACE_END = `
  col *= mix(0.6, 1.0, smoothstep(0.0, 1.4, foot)) * mix(1.0, 0.62, smoothstep(5.0, 12.0, foot)); vec3 on_ = lamp * mix(1.0, 0.3, smoothstep(2.4, 8.0, foot)); glow = lin(col) * on_ * 0.66 + lit; col *= 0.94 + 0.24 * dot(on_, vec3(0.333));`;
/** Natural rock in its beds, split by joints: sets col and relief, from lo and hi. */
const ROCK = `
  vec2 jq = vec2(slant * 0.55 + (lump - 0.5) * 0.5, w.y * 0.32 + b.z * 7.0); vec2 joint = plates(jq); col = mix(lo, hi, clamp(0.2 + b.z * 0.42 + (broad - 0.5) * 0.5 + (lump - 0.5) * 0.4 + (fract(joint.y * 5.0) - 0.5) * 0.25, 0.0, 1.0)); col *= 1.0 + (grit - 0.5) * 0.3 * fine;
  float split_ = smoothstep(0.0, 0.035, joint.x); col *= mix(0.74, 1.0, split_); relief = split_ * 0.07 + lump * 0.07 + grit * 0.01; float seam_ = smoothstep(0.1, 0.0, inn - (lump - 0.5) * 0.06); col *= 1.0 - seam_ * 0.36; relief -= seam_ * 0.04; col *= 1.0 + smoothstep(0.14, 0.0, tall - inn) * 0.16;
  float run_ = smoothstep(0.6, 0.76, vn(vec2(slant * 1.7, 3.0)) * 0.7 + vn(vec2(slant * 6.0, w.y * 0.3)) * 0.3); col = mix(col, col * vec3(0.66, 0.7, 0.74), run_ * 0.7); wet = run_ * 0.35;`;

/* ------------------------------------------------ the Durnhal Deeps ------------------------------------------------ */

/** Channels: dwarf hall, fungus, crystal, lake; magma, bones, tunnel. */
const DEEPS = {
  kinds: { dwarf: 0, fungus: 1, crystal: 2, lake: 3, magma: 4, bones: 5, tunnel: 6 },
  rise: cave,
  beds: [0xd0a1, (r, k) => ({ t: k % 4 === 3 ? 0.25 : 0.75 + Math.floor(r(1) * 13) * 0.0625, tone: r(2), kind: k % 4 === 3 ? 1 : 0, proud: k % 4 === 3 ? 0.02 : 0.05 + r(3) * 0.2 })],
  ground: `${FLOOR}
    // Bedrock everywhere, silt and small stones lying in its hollows.
    vec3 lo = rgb(72.0, 72.0, 82.0); vec3 hi = rgb(138.0, 136.0, 142.0); float cold = ka.z; float hot = kb.x; lo = mix(lo, rgb(58.0, 64.0, 96.0), cold); hi = mix(hi, rgb(128.0, 140.0, 184.0), cold); lo = mix(lo, rgb(26.0, 22.0, 24.0), hot); hi = mix(hi, rgb(70.0, 60.0, 60.0), hot); lo = mix(lo, rgb(60.0, 66.0, 70.0), ka.w); hi = mix(hi, rgb(126.0, 134.0, 132.0), ka.w);
    col = slabs(p, lo, hi, rs, big); relief = rs; float silt = smoothstep(0.5, 0.66, mid * 0.65 + ragged * 0.35 + trod * 0.12); vec3 silty = mix(lo, hi, 0.5) * vec3(1.02, 0.98, 0.9) * (0.8 + 0.3 * grit); col = mix(col, silty, silt * 0.72); relief = mix(relief, 0.05 + grit * 0.008, silt * 0.8);
    vec3 st = stones(p, 0.2, 0.1 + silt * 0.3 + smoothstep(1.6, 0.3, edge) * 0.25); col = mix(col, mix(lo, hi, st.y) * 1.08, st.x); relief += st.z;
    if (ka.x > 0.02 && top < 0.5) { // The dwarfs' flags, a bronze line let in round every sixth of them.
      vec2 at; vec2 c = courses(p, vec2(1.5, 1.0), 0.5, at); float worn = smoothstep(0.55, 0.8, vn(p * 0.7 + 60.0) + (ragged - 0.5) * 0.3) * (1.0 - trod * 0.4); vec3 flag = mix(rgb(96.0, 88.0, 80.0), rgb(152.0, 140.0, 122.0), 0.15 + c.y * 0.6 + (grit - 0.5) * 0.4); float open_ = smoothstep(0.018, 0.05, c.x + (grit - 0.5) * 0.02); flag *= mix(0.45, 1.0, open_) * (1.0 + smoothstep(0.03, 0.07, c.x) * smoothstep(0.14, 0.07, c.x) * 0.16);
      vec2 o = mod(p - vec2(0.0, 1.0), vec2(9.0, 8.0)) - vec2(4.5, 4.0); float sq = max(abs(o.x) - 3.0, abs(o.y) - 2.5); float line_ = max(within(abs(sq) - 0.05), within(abs(sq + 0.32) - 0.022)); vec2 rc = vec2(floor((abs(o.x) - abs(o.y) > 0.5 ? o.y : o.x) / 0.62), 1.0); float in_ = within(abs(sq + 0.17) - 0.1); float rune = within(runeOf(vec2(fract((abs(o.x) - 3.0 > abs(o.y) - 2.5 ? o.y : o.x) / 0.62) - 0.5, (sq + 0.17) / 0.3), h21(rc + floor(p.x / 9.0) * 3.0 + floor(p.y / 8.0))) * 0.62 - 0.02) * in_;
      flag = mix(flag, rgb(196.0, 146.0, 70.0) * (0.7 + 0.5 * grit), line_ * (1.0 - worn)); flag = mix(flag, rgb(210.0, 160.0, 84.0), rune * 0.8 * (1.0 - worn)); float on = take(ka.x, ragged) * (1.0 - worn * 0.85); col = mix(col, flag, on); relief = mix(relief, open_ * 0.035 + c.y * 0.015 + line_ * 0.008, on); }
    if (ka.y > 0.02) { // Blue-green moss, threads of light run through it from cap to cap.
      vec3 moss = mossOf(p, 0.8, rm); moss = mix(vec3(dot(moss, vec3(0.3, 0.6, 0.1))), moss, 0.45) * vec3(0.5, 1.0, 1.02) + vec3(0.0, 0.015, 0.035); float on = take(ka.y, ragged) * smoothstep(0.3, 0.46, vn(p * 0.5 + 40.0) * 0.7 + ragged * 0.3); col = mix(col, moss, on); relief = mix(relief, rm + 0.05, on);
      vec2 q = p + (vec2(vn(p * 1.3), vn(p * 1.3 + 9.0)) - 0.5) * 1.1; vec2 n1 = plates(q * 0.62); vec2 n2 = plates(q * 1.9 + 3.0); float th = max(within(n1.x / 0.62 - 0.018), within(n2.x / 1.9 - 0.007) * step(0.55, n2.y) * 0.7) * ka.y * smoothstep(0.35, 0.6, vn(p * 0.7 + 71.0)); float beat = 0.6 + 0.4 * sin(uTime * 0.8 + p.x * 0.5 + p.y * 0.35);
      vec3 hue = mix(rgb(50.0, 230.0, 190.0), rgb(110.0, 150.0, 255.0), smoothstep(0.35, 0.65, mid)); col = mix(col, hue, th * 0.6); lit += lin(hue) * th * beat * 0.4;
      vec2 g = p * 2.3; vec2 id = floor(g); float k = h21(id + 9.0); vec2 o = fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 2.0)) - 0.5) * 0.5; float cap = within((length(o) - 0.05 - 0.09 * h21(id + 5.0)) / 2.3) * step(0.62, k) * ka.y; col = mix(col, hue * 1.05, cap); lit += lin(hue) * cap * 0.3; relief += cap * 0.03; }
    if (cold > 0.02 && top < 0.5) { // Seams of crystal in the joints of the rock, and splinters of it on the floor.
      float fat = smoothstep(0.55, 0.8, vn(p * 0.35 + 80.0)); float rich = smoothstep(0.42, 0.6, vn(p * 0.21 + 17.0) + (big.y - 0.5) * 0.12); float sm = within((big.x - 0.004 - (0.03 + 0.07 * fat) * rich) / 0.52) * step(0.02, rich) * cold; vec2 fc = plates(p * 3.4 + 2.0); vec3 hue = mix(rgb(120.0, 214.0, 255.0), rgb(186.0, 142.0, 255.0), smoothstep(0.4, 0.6, vn(p * 0.12 + 5.0))); vec3 ice = hue * (0.55 + 0.6 * fract(fc.y * 6.0)) * mix(0.7, 1.0, smoothstep(0.0, 0.05, fc.x));
      col = mix(col, ice, sm); relief = mix(relief, 0.02 + fract(fc.y * 6.0) * 0.05, sm); lit += lin(hue) * sm * (0.1 + 0.16 * fract(fc.y * 6.0)); float tw = step(0.988, h21(floor(p * 9.0))) * cold * fine; lit += lin(hue) * tw * (0.5 + 0.5 * sin(uTime * 1.6 + h21(floor(p * 9.0) + 4.0) * 40.0)) * 0.9; }
    if (ka.w > 0.02) { // Flowstone laid down in terraces round the lake, each rim holding its own skin of water.
      float far_ = (1.0 - shore) * ${f1(SHORE)} + (vn(p * 0.45) - 0.5) * 2.2 + (ragged - 0.5) * 0.3; float step_ = fract(max(far_, 0.0) * 0.62 + 0.25); float on = ka.w * smoothstep(3.6, 2.2, far_ + (ragged - 0.5) * 1.2) * low * (bed_ ? 0.0 : 1.0); vec3 tuff = mix(rgb(150.0, 144.0, 122.0), rgb(206.0, 198.0, 172.0), 0.35 + 0.5 * step_ + (grit - 0.5) * 0.3); tuff *= mix(0.6, 1.0, smoothstep(0.0, 0.12, step_)); float pan = smoothstep(0.12, 0.3, step_) * smoothstep(0.86, 0.7, step_); tuff = mix(tuff, rgb(74.0, 112.0, 116.0), pan * 0.55); col = mix(col, tuff, on * 0.85); relief = mix(relief, smoothstep(0.7, 0.95, step_) * 0.06, on); wet = max(wet, on * (0.35 + pan * 0.5)); }
    if (hot > 0.02) { // Black crust over fire: its joints open and burn near the lava.
      float heat = clamp(shore * 1.25 - 0.1 + (mid - 0.5) * 0.7, 0.0, 1.0) * hot; float cut = within((big.x - 0.02 - 0.05 * heat) / 0.52) * smoothstep(0.2, 0.5, heat); float beat = 0.75 + 0.25 * sin(uTime * 1.1 + big.y * 40.0 + shore * 6.0); col = mix(col, rgb(255.0, 120.0, 30.0), cut * 0.9); lit += vec3(1.0, 0.2, 0.02) * cut * beat * 0.95; lit += vec3(0.5, 0.07, 0.0) * smoothstep(0.2, 0.0, big.x) * heat * heat * 0.4; float ash = smoothstep(0.55, 0.75, vn(p * 0.8 + 14.0)) * hot * (1.0 - heat); col = mix(col, rgb(112.0, 104.0, 100.0) * (0.8 + 0.3 * grit), ash * 0.5); }
    if (kb.y > 0.02) { // Dry earth of old bones, splinters of them everywhere.
      vec3 earth = mix(rgb(88.0, 70.0, 50.0), rgb(140.0, 116.0, 82.0), lump * 0.6 + grit * 0.4); float on = take(kb.y, ragged) * smoothstep(0.28, 0.5, vn(p * 0.6 + 22.0) + 0.12); col = mix(col, earth, on * 0.9); relief = mix(relief, 0.04 + lump * 0.03 + grit * 0.01, on);
      for (int k = 0; k < 2; k++) { float f = 1.5 + float(k) * 1.3 + step(0.55, vn(p * 0.3 + 5.0)) * 0.4; vec2 g = turned(float(k) * 0.8 + 0.4) * p * f; vec2 id = floor(g); float luck = h21(id + 6.0); vec2 o = turned(luck * 50.0) * (fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 3.0)) - 0.5) * 0.4); float d = segment(o, vec2(-0.22, 0.0), vec2(0.22, 0.0)) - 0.034; d = min(d, min(length(o - vec2(0.24, 0.035)), length(o - vec2(0.24, -0.035))) - 0.046); d = min(d, min(length(o + vec2(0.24, 0.035)), length(o + vec2(0.24, -0.035))) - 0.046); float bone = within(d / f) * step(0.74, luck) * kb.y * low; col *= 1.0 - within((d - 0.05) / f) * step(0.74, luck) * kb.y * 0.3; col = mix(col, rgb(214.0, 202.0, 170.0) * (0.75 + 0.4 * fract(luck * 9.0)), bone); relief += bone * 0.03; } }
    if (bed_) { vec3 pale = mix(rgb(128.0, 124.0, 106.0), rgb(200.0, 192.0, 168.0), 0.2 + lump * 0.5 + grit * 0.2) * mix(0.7, 1.0, smoothstep(0.0, 0.12, abs(fract(deep * 7.0 + (lump - 0.5) * 0.8) - 0.5))); col = mix(pale, mix(rgb(40.0, 58.0, 62.0), rgb(88.0, 100.0, 92.0), lump) * 0.9, smoothstep(0.2, 0.7, deep)); col = mix(col, col * 1.3, st.x); wet = smoothstep(0.2, 0.36, deep); if (hot > 0.4) ${HOT_BANK} }
    ${FLOOR_END}`,
  walls: `${FACE}
    vec3 lo = rgb(56.0, 56.0, 66.0); vec3 hi = rgb(126.0, 124.0, 130.0); lo = mix(lo, rgb(46.0, 50.0, 80.0), ka.z); hi = mix(hi, rgb(112.0, 122.0, 166.0), ka.z); lo = mix(lo, rgb(24.0, 19.0, 20.0), kb.x); hi = mix(hi, rgb(78.0, 62.0, 58.0), kb.x); lo = mix(lo, rgb(70.0, 54.0, 40.0), kb.y); hi = mix(hi, rgb(140.0, 116.0, 86.0), kb.y);
    ${ROCK}
    if (ka.x > 0.02) { // Dressed blocks as high as a dwarf could reach from his ladder, a band of runes along them.
      vec2 at; vec2 c = courses(vec2(along_, foot), vec2(1.3, 0.62), 0.5, at); vec3 cut = mix(rgb(84.0, 78.0, 74.0), rgb(142.0, 132.0, 118.0), 0.15 + c.y * 0.55 + (lump - 0.5) * 0.5 + (grit - 0.5) * 0.25); float open_ = smoothstep(0.015, 0.05, c.x); cut *= mix(0.42, 1.0, open_); cut *= 1.0 + smoothstep(0.02, 0.05, c.x) * smoothstep(0.11, 0.06, c.x) * step(0.0, at.y) * 0.2;
      float bh = foot - 2.17; float band = within(abs(bh) - 0.31); float cell_ = along_ / 0.7; float rn = within(runeOf(vec2(fract(cell_) - 0.5, bh / 0.7), h21(vec2(floor(cell_), 5.0))) * 0.7 - 0.028) * band; vec3 brass = rgb(176.0, 128.0, 62.0) * (0.6 + 0.7 * lump); cut = mix(cut, cut * 0.55, band * 0.6); cut = mix(cut, brass, within(abs(abs(bh) - 0.33) - 0.035)); cut = mix(cut, rgb(255.0, 178.0, 84.0), rn * 0.9);
      float up_ = ka.x * (1.0 - smoothstep(2.7, 3.2, foot + (lump - 0.5) * 0.9)) * smoothstep(0.35, 0.6, ka.x); col = mix(col, cut, up_); relief = mix(relief, open_ * 0.04 + c.y * 0.02 + band * 0.02 - rn * 0.02, up_); lit += vec3(1.0, 0.36, 0.06) * rn * up_ * (0.45 + 0.2 * sin(uTime * 0.7 + floor(cell_))); }
    if (ka.y > 0.02) { vec3 moss = mossOf(vec2(slant, w.y * 1.3), 0.8, rm); moss = mix(vec3(dot(moss, vec3(0.3, 0.6, 0.1))), moss, 0.45) * vec3(0.5, 1.0, 1.02); float shelf = max(smoothstep(0.2, 0.5, up + (lump - 0.5) * 0.3), smoothstep(0.52, 0.68, n3(w * vec3(0.8, 0.6, 0.8) + 4.0) * 0.7 + lump * 0.3)) * ka.y; col = mix(col, moss, shelf * 0.9); relief = mix(relief, rm + 0.04, shelf);
      vec2 g = vec2(slant, w.y) * 2.4; vec2 id = floor(g); vec2 o = fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 2.0)) - 0.5) * 0.5; float dot_ = within((length(o) - 0.04 - 0.08 * h21(id + 5.0)) / 2.4) * step(0.7, h21(id + 9.0)) * ka.y; vec3 hue = mix(rgb(50.0, 230.0, 190.0), rgb(110.0, 150.0, 255.0), smoothstep(0.35, 0.65, broad)); col = mix(col, hue, dot_); lit += lin(hue) * dot_ * 0.4; }
    if (ka.z > 0.02) { float vein_ = abs(n3(w * vec3(0.55, 0.4, 0.55) + 3.0) - 0.5); float on = within((vein_ - 0.022 - 0.03 * broad) * 1.6) * ka.z; vec2 fc = plates(vec2(slant * 3.0, w.y * 2.2)); vec3 hue = mix(rgb(120.0, 214.0, 255.0), rgb(186.0, 142.0, 255.0), smoothstep(0.4, 0.6, vn(p * 0.12 + 5.0))); col = mix(col, hue * (0.5 + 0.65 * fract(fc.y * 6.0)) * mix(0.7, 1.0, smoothstep(0.0, 0.06, fc.x)), on); relief = mix(relief, 0.1 + fract(fc.y * 6.0) * 0.08, on); lit += lin(hue) * on * (0.08 + 0.2 * fract(fc.y * 6.0)); }
    if (ka.w > 0.02) { float pipe = vn(vec2(slant * 2.6 + (broad - 0.5) * 0.6, 4.0)); float fold = abs(fract(slant * 1.7 + pipe * 1.6) - 0.5) * 2.0; vec3 flow_ = mix(rgb(120.0, 116.0, 100.0), rgb(204.0, 196.0, 170.0), fold * 0.7 + (n3(w * vec3(3.0, 0.7, 3.0)) - 0.4) * 0.6); float on = ka.w * smoothstep(0.42, 0.56, vn(vec2(slant * 0.3, 9.0)) + (lump - 0.5) * 0.2); col = mix(col, flow_, on); relief = mix(relief, fold * 0.11, on); wet = max(wet, on * 0.5); }
    if (foot < -0.05) { vec3 rim = mix(rgb(120.0, 114.0, 96.0), rgb(196.0, 188.0, 164.0), 0.3 + lump * 0.6) * mix(1.0, 0.45, smoothstep(0.0, -0.9, foot)); col = mix(col, rim, ka.w); wet = max(wet, ka.w); }
    if (foot < -0.02 && kb.x > 0.3) { float deep_ = smoothstep(0.0, -0.5, foot); col = mix(rgb(46.0, 30.0, 28.0), rgb(120.0, 40.0, 16.0), deep_) * (0.7 + 0.5 * lump); lit += vec3(0.9, 0.16, 0.01) * (0.1 + 0.6 * deep_) * (0.6 + 0.8 * lump); }
    if (kb.x > 0.02) { float heat = kb.x * smoothstep(2.6, 0.0, foot + (lump - 0.5) * 1.6); float cut = within((joint.x - 0.03) / 0.5) * smoothstep(0.15, 0.6, heat); col = mix(col, rgb(255.0, 120.0, 30.0), cut * 0.9); lit += vec3(1.0, 0.2, 0.02) * cut * (0.7 + 0.25 * sin(uTime + joint.y * 30.0)); lit += vec3(0.3, 0.05, 0.0) * heat * 0.12; }
    ${FACE_END}`,
};

/* ------------------------------------------------ the Copperhold Deep Mine ------------------------------------------------ */

/** Channels: coal, shaft, motherlode, tunnel. The colour of the ore in its walls comes with the gallery. */
const ORES = { copper: 0xe08a42, iron: 0xb8806a, coal: 0x24242c, mithril: 0x86bcf0, adamite: 0x58cc8c, titanium: 0xb4c2d4, platinum: 0xeceff6, rune: 0x3cc4ff, dragonite: 0xf04a38 };
const MINE = {
  kinds: { coal: 0, shaft: 1, motherlode: 2, tunnel: 3 },
  kindOf: (room) => (room ? room.dressed ?? (room.id === 'coal' || room.id === 'motherlode' ? room.id : 'gallery') : 'tunnel'),
  ores: ORES,
  rise: cave,
  beds: [0xd0a2, (r, k) => ({ t: k % 5 === 2 ? 0.3125 : 0.6875 + Math.floor(r(1) * 12) * 0.0625, tone: r(2), kind: k % 5 === 2 ? 1 : 0, proud: k % 5 === 2 ? 0.02 : 0.05 + r(3) * 0.18 })],
  ground: `${FLOOR} vec4 gem = texture2D(uGem, UV_K); vec3 ore = gem.rgb;
    // Earth and broken rock trodden hard, muddy where carts go, chips of stone all over it.
    vec3 earth = mix(rgb(78.0, 58.0, 42.0), rgb(136.0, 106.0, 76.0), 0.15 + lump * 0.4 + grit * 0.35 + (mid - 0.5) * 0.4); vec3 rock = slabs(p, rgb(70.0, 62.0, 56.0), rgb(132.0, 118.0, 102.0), rs, big); float bare = smoothstep(0.5, 0.62, vn(p * 0.4 + 7.0) * 0.6 + ragged * 0.4); col = mix(earth, rock, bare); relief = mix(lump * 0.05 + grit * 0.01, rs, bare); earth = col;
    float track = smoothstep(0.72, 0.9, lay.y) * ka.w * low; vec3 st = stones(p, 0.17, 0.16 + track * 0.7 + smoothstep(1.7, 0.2, edge) * 0.3 + ka.y * 0.4); vec3 chip = mix(rgb(84.0, 76.0, 70.0), rgb(162.0, 148.0, 130.0), st.y); chip = mix(chip, ore * (0.7 + 0.6 * st.y), step(0.84, fract(st.y * 7.0)) * step(0.05, dot(ore, vec3(1.0)))); col = mix(col, chip * (0.86 + 0.2 * grit), st.x); relief += st.z;
    vec3 st2 = stones(p + 40.0, 0.42, 0.05 + smoothstep(1.4, 0.2, edge) * 0.22); col = mix(col, mix(rgb(78.0, 70.0, 64.0), rgb(140.0, 126.0, 110.0), st2.y) * (0.85 + 0.25 * grit), st2.x); relief += st2.z * 0.8;
    // Boot prints and ruts filled with water.
    float lie = vn(p * 0.4 + 50.0) * 0.8 + ragged * 0.2; float pud = smoothstep(0.74, 0.765, lie) * low * (1.0 - st.x * 0.8) * (1.0 - track) * (1.0 - ka.x); col *= mix(1.0, 0.72, smoothstep(0.6, 0.74, lie) * low); col = mix(col, mix(rgb(70.0, 70.0, 68.0), rgb(128.0, 118.0, 100.0), smoothstep(0.45, 0.6, vn(p * 0.8 + vec2(uTime * 0.04, 0.0)))), pud * 0.75); wet = pud; relief = mix(relief, 0.0, pud);
    // Dust of the seam that is worked here: coal black over everything, or a glitter of ore.
    float dust = smoothstep(0.42, 0.62, vn(p * 0.45 + 33.0) * 0.6 + ragged * 0.4 + 0.06); vec2 lumps_ = plates(p * 5.0); vec3 coal = mix(rgb(40.0, 38.0, 44.0), rgb(86.0, 84.0, 96.0), 0.2 + lumps_.y * 0.5 + (grit - 0.5) * 0.5) * mix(0.6, 1.0, smoothstep(0.0, 0.1, lumps_.x)); coal += step(0.9, lumps_.y) * 0.16; col = mix(col, coal, ka.x * dust * 0.8); relief += ka.x * dust * smoothstep(0.0, 0.2, lumps_.x) * 0.03; float tw = step(0.985, h21(floor(p * 10.0) + 2.0)) * fine * low * step(0.05, dot(ore, vec3(1.0))); col = mix(col, ore * 1.2, tw * 0.8); lit += lin(ore) * tw * (0.25 + 0.75 * pow(max(sin(uTime * 1.3 + h21(floor(p * 10.0)) * 40.0), 0.0), 4.0)) * 0.6;
    ${FLOOR_END}`,
  walls: `${FACE} vec3 ore = gem.rgb; float has = step(0.05, dot(ore, vec3(1.0)));
    vec3 lo = rgb(66.0, 56.0, 50.0); vec3 hi = rgb(142.0, 124.0, 104.0); ${ROCK}
    // The strokes of the picks, slantwise, row over row.
    vec2 g = vec2(slant * 2.1 + w.y * 0.5, w.y * 2.6); vec2 id = floor(g); vec2 o = turned(-0.9 + h21(id) * 0.5) * (fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 2.0)) - 0.5) * 0.4); float cut = within((segment(o, vec2(-0.2, 0.0), vec2(0.2, 0.0)) - 0.035) / 2.4) * step(0.45, h21(id + 6.0)) * fine * (1.0 - smoothstep(3.2, 4.4, foot)); col = mix(col, hi * 1.12, cut * 0.45); relief -= cut * 0.035;
    // The seam: a band that climbs and swells, broken into nuggets, some of them shining.
    float at = foot - 1.5 - (vn(vec2(slant * 0.22, 6.0)) - 0.5) * 2.6; float thick = 0.12 + 0.5 * vn(vec2(slant * 0.45, 12.0)); float in_ = thick - abs(at) + (lump - 0.5) * 0.4; float branch = 0.05 - abs(n3(w * vec3(0.7, 0.8, 0.7) + 8.0) - 0.5) + (grit - 0.5) * 0.03; float on = max(smoothstep(0.0, 0.08, in_), smoothstep(0.0, 0.02, branch - 0.022)) * has;
    vec2 nug = plates(vec2(slant * 3.3, w.y * 3.3) + 5.0); float face_ = fract(nug.y * 7.0); vec3 oc = ore * (0.5 + 0.75 * face_) * mix(0.5, 1.0, smoothstep(0.0, 0.08, nug.x)); float lumps = on * step(0.3, fract(nug.y * 3.3)); col = mix(col, mix(lo, ore, 0.3) * 0.8, on * 0.7); col = mix(col, oc, lumps); relief = mix(relief, 0.09 + face_ * 0.08, lumps); float dull = step(dot(ore, vec3(1.0)), 0.6); lit += lin(ore) * lumps * (0.03 + 0.24 * step(0.78, face_)) * (1.0 - dull); wet = max(wet, lumps * 0.5);
    ${FACE_END}`,
};

/* ------------------------------------------------ the Falenstine Sewers ------------------------------------------------ */

const SEWER = {
  kinds: { room: 0, tunnel: 1 },
  kindOf: (room) => (room ? 'room' : 'tunnel'),
  rise: ({ x, z, base, cavern }) => base + [2.4, 3.8, 5.2][Math.floor(lookedOver(cavern, x, z) / 6)],
  beds: [0xd0a3, () => ({ t: 1, tone: 0.5, kind: 0, proud: 0.02 })],
  even: true, swell: 0, straight: true, lip: 0.34, brow: [[0.3, 0.02, -0.2], [0.28, 0.13, -0.6], [0.04, 0.14, 0.3], [0, 0.1, 2]],
  ground: `${FLOOR} vec2 at; float far_ = (1.0 - shore) * ${f1(SHORE)};
    // Bricks on edge, laid in a herringbone where men stand and straight where they walk.
    vec2 q = turned(0.785) * p; vec2 cell_ = floor(q / 0.92); bool odd = mod(cell_.x + cell_.y, 2.0) > 0.5; vec2 c = courses(odd ? q : q.yx, vec2(0.92, 0.23), 0.0, at); if (ka.x < 0.5) c = courses(p, vec2(0.5, 0.25), 0.5, at); float damp = smoothstep(0.42, 0.66, vn(p * 0.35 + 12.0) * 0.6 + ragged * 0.4 + smoothstep(1.2, 0.2, edge) * 0.2);
    vec3 brick = mix(rgb(112.0, 78.0, 62.0), rgb(170.0, 128.0, 98.0), 0.1 + c.y * 0.65 + (grit - 0.5) * 0.5); brick = mix(brick, rgb(128.0, 122.0, 108.0), step(0.82, fract(c.y * 5.0)) * 0.7); float open_ = smoothstep(0.008, 0.028, c.x + (grit - 0.5) * 0.012); col = brick * mix(0.5, 1.0, open_); col *= mix(1.0, 0.62, damp); relief = open_ * 0.02 + fract(c.y * 3.0) * 0.012; wet = damp * 0.45;
    float gone = smoothstep(0.7, 0.75, vn(p * 0.6 + 90.0) * 0.7 + ragged * 0.3) * low; vec3 st = stones(p, 0.16, 0.5); col = mix(col, mix(rgb(70.0, 60.0, 52.0), rgb(120.0, 104.0, 88.0), st.x * st.y + grit * 0.3), gone); relief = mix(relief, -0.03 + st.z, gone);
    // Moss in the joints, slime where it is wettest, still faintly alight.
    float rmo; vec3 moss = mossOf(p, 0.6, rmo) * vec3(0.8, 1.05, 0.7); float mo = smoothstep(0.58, 0.72, vn(p * 0.5 + 33.0) * 0.6 + ragged * 0.4 + smoothstep(1.0, 0.0, edge) * 0.1) * low; col = mix(col, moss, max(mo * 0.8, (1.0 - open_) * damp * 0.7)); relief += mo * 0.03;
    float ooze = vn(p * 0.42 + 57.0) * 0.72 + ragged * 0.28; float sl = smoothstep(0.735, 0.755, ooze) * low * (bed_ ? 0.0 : 1.0); vec2 bub = plates(p * 3.6 + 5.0); float pop = step(0.8, bub.y) * smoothstep(0.1, 0.35, bub.x); vec3 slime = mix(rgb(36.0, 60.0, 20.0), rgb(82.0, 122.0, 38.0), smoothstep(0.735, 0.86, ooze) * 0.7 + 0.3 * vn(p * 1.3 + uTime * 0.04)); slime = mix(slime, rgb(176.0, 220.0, 88.0), pop * 0.6 + smoothstep(0.775, 0.745, ooze) * 0.35); col = mix(col, slime, sl * 0.94); relief = mix(relief, 0.03 + pop * 0.03, sl); wet = max(wet, sl); lit += vec3(0.08, 0.26, 0.02) * sl * (0.08 + pop * 0.2);
    if (!bed_ && top < 0.5 && far_ < 0.62) { vec2 ka2; vec2 kc = courses(p + 0.3, vec2(1.1, 1.1), 0.0, ka2); vec3 kerb = mix(rgb(120.0, 116.0, 104.0), rgb(172.0, 166.0, 148.0), 0.3 + kc.y * 0.4 + (grit - 0.5) * 0.4) * mix(0.6, 1.0, smoothstep(0.01, 0.04, kc.x)); kerb = mix(kerb, moss, smoothstep(0.3, 0.0, far_) * 0.6); float on = within(far_ - 0.45); col = mix(col, kerb, on); col *= 1.0 - within(abs(far_ - 0.47) - 0.02) * 0.5; relief = mix(relief, 0.05, on); wet = max(wet * (1.0 - on), smoothstep(0.3, 0.0, far_) * 0.6); }
    if (bed_) { col = mix(brick * 0.4, rgb(52.0, 72.0, 34.0), 0.55 + 0.35 * lump); wet = 0.6; }
    // An iron grate over a drain, every so often.
    vec2 gq = mod(p + vec2(3.0, 1.5), vec2(11.0, 9.0)) - vec2(5.5, 4.5); float gd = max(abs(gq.x), abs(gq.y)) - 0.62; if (gd < 0.1 && low > 0.5 && far_ > 1.4 && edge > 1.3) { float bars = max(within(abs(fract(gq.x / 0.17) - 0.5) * 0.17 - 0.035), within(abs(gd + 0.06) - 0.06)); bars = max(bars, within(abs(gq.y) - 0.03)); float on = within(gd); vec3 iron = mix(rgb(58.0, 54.0, 52.0), rgb(124.0, 82.0, 54.0), ragged * 0.7); col = mix(col, mix(rgb(10.0, 12.0, 9.0), iron, bars), on); relief = mix(relief, bars * 0.05 - 0.04, on); }
    ${FLOOR_END}`,
  walls: `${FACE} vec2 at; float u = along_;
    // Brick, a stone course at the shoulder, blind arches the length of it.
    vec2 c = courses(vec2(u, foot), vec2(0.5, 0.17), 0.5, at); vec3 brick = mix(rgb(100.0, 66.0, 54.0), rgb(164.0, 116.0, 90.0), 0.08 + c.y * 0.6 + (grit - 0.5) * 0.35 + (broad - 0.5) * 0.5); brick = mix(brick, rgb(72.0, 58.0, 56.0), step(0.86, fract(c.y * 5.0)) * 0.7); float open_ = smoothstep(0.006, 0.022, c.x + (grit - 0.5) * 0.008); col = mix(rgb(104.0, 96.0, 84.0) * 0.72, brick, open_); relief = open_ * 0.018 + fract(c.y * 3.0) * 0.014;
    float cx = mod(u, 3.6) - 1.8; float spring = 1.75; float r_ = foot > spring ? length(vec2(cx, foot - spring)) : abs(cx); float ring_ = r_ - 1.12; bool in_ = ring_ < 0.0 && foot > 0.42; float a_ = atan(foot - spring, cx); if (abs(ring_ - 0.17) < 0.17 && foot > spring) { float v = fract(a_ * 5.4); float vj = min(v, 1.0 - v) / 5.4 * 1.29; col = mix(rgb(118.0, 80.0, 62.0), rgb(172.0, 128.0, 100.0), h21(vec2(floor(a_ * 5.4), floor(u / 3.6)))) * mix(0.55, 1.0, smoothstep(0.006, 0.024, vj)); relief = 0.05; }
    if (in_) { col *= 0.66 * mix(0.62, 1.0, smoothstep(0.0, -0.4, ring_)); } col *= 1.0 - within(abs(ring_) - 0.012) * step(0.42, foot) * 0.5;
    float sill = within(abs(foot - 0.28) - 0.14); vec2 sat_; vec2 sc = courses(vec2(u, foot - 0.14), vec2(1.2, 0.28), 0.0, sat_); vec3 stone = mix(rgb(112.0, 108.0, 96.0), rgb(168.0, 162.0, 144.0), 0.2 + sc.y * 0.4 + (lump - 0.5) * 0.5) * mix(0.55, 1.0, smoothstep(0.008, 0.03, min(sc.x, 9.0))); col = mix(col, stone, sill); relief = mix(relief, 0.06, sill);
    float cope = within(side.x - 0.3); vec2 ca; vec2 cc = courses(vec2(u, 0.0), vec2(0.95, 9.0), 0.0, ca); col = mix(col, mix(rgb(120.0, 116.0, 104.0), rgb(176.0, 170.0, 152.0), 0.2 + cc.y * 0.4 + (lump - 0.5) * 0.5) * mix(0.55, 1.0, smoothstep(0.008, 0.03, 0.475 - abs(ca.x))), cope); relief = mix(relief, 0.05, cope); col *= 1.0 - within(abs(side.x - 0.33) - 0.03) * 0.5;
    // Tide marks, lime and rust that have run down, and slime from the weep holes.
    float line_ = smoothstep(1.3, 0.5, foot + (vn(vec2(u * 0.8, 3.0)) - 0.5) * 0.8); col = mix(col, col * vec3(0.52, 0.62, 0.44), line_ * 0.75); wet = line_ * 0.5; float rn = vn(vec2(u * 2.4, 8.0)) * 0.7 + vn(vec2(u * 8.0, foot * 0.4)) * 0.3; col = mix(col, rgb(196.0, 190.0, 170.0), smoothstep(0.7, 0.8, rn) * smoothstep(0.3, 1.6, side.x) * 0.35); col = mix(col, rgb(120.0, 64.0, 34.0), smoothstep(0.3, 0.2, rn) * 0.3);
    vec3 moss = mossOf(vec2(u, foot * 1.3), 0.6, rm) * vec3(0.8, 1.05, 0.7); float hang = side.x - 0.12 - 0.9 * smoothstep(0.5, 0.8, vn(vec2(u * 0.9, 2.0))) - 0.3 * vn(vec2(u * 7.0, 5.0)); float mo = max(within(hang) * step(0.5, vn(vec2(u * 0.35, 21.0)) + 0.12), smoothstep(0.62, 0.72, lump * 0.4 + broad * 0.6)); col = mix(col, moss, mo * 0.85); relief += mo * 0.03;
    float wx = mod(u + 1.8, 7.2) - 3.6; float sl = within(abs(wx + (vn(vec2(foot * 1.7, floor(u / 7.2))) - 0.5) * 0.22) - 0.05 - 0.13 * smoothstep(1.9, 0.0, foot)) * step(foot, 1.9 + 0.2 * lump); vec3 slime = mix(rgb(74.0, 116.0, 30.0), rgb(160.0, 212.0, 70.0), smoothstep(0.3, 0.8, vn(vec2(wx * 6.0, foot * 1.6 + uTime * 0.35)))); col = mix(col, slime, sl * 0.9); relief += sl * 0.03; wet = max(wet, sl); lit += vec3(0.12, 0.34, 0.02) * sl * 0.22; float hole = length(vec2(wx, foot - 1.98)); col = mix(col, rgb(12.0, 12.0, 10.0), within(hole - 0.12)); col = mix(col, stone * 1.05, within(abs(hole - 0.18) - 0.055));
    ${FACE_END}`,
};

/* ------------------------------------------------ the Blackrock Delve ------------------------------------------------ */

/** Channels: hall, pens, slag, forge; magma, throne, tunnel. */
const DELVE = {
  kinds: { blackhall: 0, armoury: 0, pens: 1, slag: 2, forge: 3, magma: 4, throne: 5, tunnel: 6 },
  rise: ({ x, z, base, cavern }) => base + Math.min(underSight(lookedOver(cavern, x, z)) + (lookedOver(cavern, x, z) === LOOK ? 9 : 0), 7.4 + (vnoise(x * 0.13, z * 0.13, 64) > 0.55 ? SHELF : 0)),
  beds: [0xd0a4, () => ({ t: 1, tone: 0.5, kind: 0, proud: 0.02 })],
  even: true, swell: 0, straight: true, lip: 0.5, brow: [[0.46, 0.02, -0.2], [0.42, 0.18, -0.6], [0.06, 0.2, 0.3], [0, 0.14, 2]],
  ground: `${FLOOR} vec2 at;
    // Black slabs, cut square, their edges struck off; a line of dull bronze round every third of them.
    vec2 c = courses(p, vec2(2.0, 2.0), 0.0, at); float hall = clamp(ka.x + ka.y + ka.w + kb.y + kb.z, 0.0, 1.0); vec3 slab = mix(rgb(38.0, 35.0, 44.0), rgb(92.0, 86.0, 100.0), 0.12 + c.y * 0.42 + (mid - 0.5) * 0.3 + (grit - 0.5) * 0.36 + (lump - 0.5) * 0.2); float open_ = smoothstep(0.02, 0.05, c.x + (grit - 0.5) * 0.015); float bevel = smoothstep(0.04, 0.09, c.x) * smoothstep(0.17, 0.1, c.x); slab *= mix(0.36, 1.0, open_) * (1.0 + bevel * 0.3); relief = open_ * 0.03 + smoothstep(0.05, 0.14, c.x) * 0.02 + c.y * 0.012; wet = 0.16;
    vec2 ck = plates(p * 0.7 + 4.0); float broken = step(0.72, c.y) * within(ck.x / 0.7 - 0.014); slab *= 1.0 - broken * 0.55; float dusty = smoothstep(0.5, 0.75, vn(p * 0.5 + 20.0) * 0.6 + ragged * 0.4); slab = mix(slab, rgb(84.0, 76.0, 74.0) * (0.75 + 0.4 * grit), dusty * 0.35); col = slab;
    vec2 o = mod(p + 1.0, 6.0) - 3.0; float sq = max(abs(o.x), abs(o.y)) - 2.0; float line_ = within(abs(sq) - 0.045) * clamp(ka.x + kb.y + ka.w * 0.6, 0.0, 1.0) * (1.0 - dusty * 0.7); col = mix(col, rgb(168.0, 116.0, 54.0) * (0.6 + 0.6 * grit), line_); relief += line_ * 0.01;
    float seal = length(o); float hub = step(0.6, h21(floor((p + 1.0) / 6.0))) * ka.x * (1.0 - dusty * 0.6); if (hub > 0.01 && seal < 1.7) { float rg = max(within(abs(seal - 1.45) - 0.04), within(abs(seal - 0.95) - 0.025)); float an = atan(o.y, o.x) / 6.2832 * 10.0; float rn = within(runeOf(vec2(fract(an) - 0.5, (seal - 1.2) / 0.62), h21(vec2(floor(an), 3.0) + floor(p / 6.0))) * 0.62 - 0.024) * within(abs(seal - 1.2) - 0.2); col = mix(col, rgb(168.0, 116.0, 54.0), rg * hub); col = mix(col, rgb(255.0, 124.0, 40.0), rn * hub * 0.8); lit += vec3(1.0, 0.24, 0.03) * rn * hub * (0.3 + 0.14 * sin(uTime * 0.8 + an)); }
    if (ka.y > 0.02) { float on = smoothstep(0.35, 0.6, vn(p * 0.45 + 70.0) * 0.6 + ragged * 0.4) * take(ka.y, ragged); vec2 g = turned(vn(p * 0.4) * 6.0) * p * vec2(1.6, 9.0); float str = smoothstep(0.35, 0.8, vn(g) * 0.7 + vn(g * 2.1 + 5.0) * 0.4); col = mix(col, mix(rgb(70.0, 56.0, 34.0), rgb(164.0, 136.0, 78.0), str), on * 0.85); relief = mix(relief, 0.03 + str * 0.02, on); }
    if (ka.w > 0.02) { vec2 pq; vec2 pl = courses(p + 0.5, vec2(3.0, 3.0), 0.5, pq); vec3 iron = mix(rgb(44.0, 42.0, 46.0), rgb(104.0, 98.0, 98.0), 0.2 + pl.y * 0.3 + grit * 0.3); float tread = max(within(abs(fract((pq.x + pq.y) * 2.2) - 0.5) / 2.2 - 0.05) * step(0.5, fract((pq.x - pq.y) * 1.1)), within(abs(fract((pq.x - pq.y) * 2.2) - 0.5) / 2.2 - 0.05) * step(fract((pq.x - pq.y) * 1.1), 0.5)); vec2 rv = abs(pq) - 1.32; float bolt = within(length(vec2(mod(pq.x + 0.33, 0.66) - 0.33, rv.y)) - 0.05); iron += tread * 0.06; iron = mix(iron, rgb(136.0, 78.0, 44.0), smoothstep(0.55, 0.75, ragged * 0.5 + lump * 0.5) * 0.45); iron *= mix(0.4, 1.0, smoothstep(0.01, 0.04, pl.x)); iron += bolt * 0.18; float on = take(ka.w, ragged) * step(0.34, pl.y); col = mix(col, iron, on); relief = mix(relief, smoothstep(0.0, 0.04, pl.x) * 0.02 + tread * 0.012 + bolt * 0.02, on); wet = max(wet, on * 0.3); }
    if (kb.y > 0.02 && top < 0.5) { // The King's runner: blood-dark cloth, gold along both its edges, up to the dais.
      float x_ = abs(p.x - 75.0); float cloth = within(x_ - 2.5) * kb.y; float wv = 0.9 + 0.1 * sin(p.y * 40.0) * fine; vec3 red = mix(rgb(92.0, 14.0, 18.0), rgb(142.0, 28.0, 28.0), lump * 0.6 + grit * 0.3) * wv; float dia = abs(mod(p.y, 3.0) - 1.5) * 0.8 + x_; red = mix(red, rgb(190.0, 136.0, 58.0), max(within(abs(dia - 1.05) - 0.05), within(abs(x_ - 2.2) - 0.07))); col = mix(col, red, cloth); relief = mix(relief, 0.05, cloth); wet *= 1.0 - cloth; }
    float hot = clamp(ka.z + kb.x, 0.0, 1.0); if (hot > 0.02) { // Slag and clinker over fire that has not gone out.
      vec3 crust = slabs(p * 1.3, rgb(26.0, 22.0, 24.0), rgb(82.0, 68.0, 64.0), rs, big); float near_ = clamp(shore * 1.2 * kb.x + ka.z * smoothstep(0.4, 0.75, mid * 0.6 + ragged * 0.4) * 0.6, 0.0, 1.0); float cut = within((big.x - 0.015 - 0.045 * near_) / 0.68) * smoothstep(0.18, 0.5, near_); vec3 st = stones(p, 0.24, 0.3); crust = mix(crust, mix(rgb(46.0, 40.0, 42.0), rgb(112.0, 92.0, 82.0), st.y), st.x * (1.0 - near_)); crust = mix(crust, rgb(255.0, 116.0, 30.0), cut * 0.9); float on = take(hot, ragged); col = mix(col, crust, on); relief = mix(relief, rs * 1.3 + st.z, on); wet *= 1.0 - on; lit += vec3(1.0, 0.2, 0.02) * cut * on * (0.7 + 0.25 * sin(uTime * 1.1 + big.y * 40.0)); lit += vec3(0.4, 0.06, 0.0) * near_ * near_ * on * 0.25; }
    if (bed_) ${HOT_BANK}
    if (top > 0.5) { col = slabs(p * 1.1, rgb(30.0, 27.0, 34.0), rgb(78.0, 72.0, 84.0), rs, big); relief = rs; vec3 st = stones(p, 0.26, 0.2); col = mix(col, rgb(92.0, 86.0, 96.0) * (0.6 + 0.5 * st.y), st.x); relief += st.z; lit *= 0.0; }
    ${FLOOR_END}`,
  walls: `${FACE} vec2 at; float u = along_;
    // Blocks of the mountain's black stone, their faces left proud, a pier every five metres.
    vec2 c = courses(vec2(u, foot), vec2(1.7, 0.84), 0.5, at); vec3 blk = mix(rgb(34.0, 31.0, 40.0), rgb(88.0, 82.0, 96.0), 0.12 + c.y * 0.45 + (lump - 0.5) * 0.5 + (grit - 0.5) * 0.25); float open_ = smoothstep(0.015, 0.045, c.x); float bevel = smoothstep(0.03, 0.08, c.x) * smoothstep(0.17, 0.1, c.x); blk *= mix(0.34, 1.0, open_) * (1.0 + bevel * (at.y > 0.0 ? 0.4 : -0.12)); col = blk; relief = smoothstep(0.02, 0.12, c.x) * 0.07 + (lump - 0.5) * 0.05; wet = 0.14;
    float px = abs(mod(u, 5.2) - 2.6); float pier = within(px - 0.55); vec2 pc = courses(vec2(mod(u, 5.2) - 2.05, foot), vec2(1.1, 0.56), 0.0, at); vec3 ps = mix(rgb(52.0, 48.0, 58.0), rgb(110.0, 102.0, 114.0), 0.2 + pc.y * 0.3 + (lump - 0.5) * 0.4) * mix(0.4, 1.0, smoothstep(0.012, 0.04, pc.x)); col = mix(col, ps, pier); relief = mix(relief, 0.16, pier); col *= 1.0 - within(px - 0.72) * (1.0 - pier) * 0.4;
    float bh = foot - 2.94; float band = within(abs(bh) - 0.36); float cell_ = u / 0.8; float rn = within(runeOf(vec2(fract(cell_) - 0.5, bh / 0.82), h21(vec2(floor(cell_), 7.0))) * 0.8 - 0.032) * band; col = mix(col, rgb(30.0, 26.0, 32.0), band * 0.8); vec3 bronze = rgb(168.0, 114.0, 52.0) * (0.55 + 0.8 * lump); float rail_ = within(abs(abs(bh) - 0.4) - 0.06); col = mix(col, bronze, rail_); relief = mix(relief, 0.12, max(rail_, band)); relief -= rn * 0.05; col = mix(col, rgb(255.0, 130.0, 44.0), rn * 0.9); lit += vec3(1.0, 0.24, 0.03) * rn * (0.5 + 0.2 * sin(uTime * 0.7 + floor(cell_) * 1.7));
    float bolt = within(length(vec2(mod(u, 1.6) - 0.8, abs(bh) - 0.4)) - 0.045); col += bolt * 0.14;
    float cope = within(side.x - 0.44); col = mix(col, mix(rgb(56.0, 52.0, 62.0), rgb(112.0, 104.0, 116.0), 0.3 + (lump - 0.5) * 0.7), cope); relief = mix(relief, 0.08, cope); col *= 1.0 - within(abs(side.x - 0.48) - 0.035) * 0.5;
    // Soot over the forges, fire in the joints by the slag.
    float soot = smoothstep(1.0, 5.0, foot + (lump - 0.5) * 2.0) * clamp(ka.w + ka.z, 0.0, 1.0); col *= 1.0 - soot * 0.45; float heat = clamp(ka.z + kb.x, 0.0, 1.0) * smoothstep(2.4, 0.0, foot + (lump - 0.5) * 1.6); float cut = (1.0 - open_) * smoothstep(0.2, 0.6, heat); col = mix(col, rgb(255.0, 116.0, 30.0), cut * 0.85); lit += vec3(1.0, 0.2, 0.02) * cut * (0.6 + 0.25 * sin(uTime + u)); float run_ = smoothstep(0.62, 0.78, vn(vec2(u * 1.7, 3.0)) * 0.7 + vn(vec2(u * 6.0, w.y * 0.3)) * 0.3); col = mix(col, rgb(112.0, 62.0, 38.0) * 0.8, run_ * 0.3 * step(foot, 2.6));
    ${FACE_END}`,
};

export const CAVERNS = { deeps: DEEPS, deepmine: MINE, sewers: SEWER, blackdelve: DELVE };

/**
 * The land of `def` (one of the four above): `P` its plan, `H` its heights, `near` the floor nearest each cell of rock, `lampAt(x,
 * z)` the light its lamps shed. Returns its meshes; they burn and drip by `time`.
 */
export function buildCavernLand({ def, P, H, near, lampAt, time }) {
  const L = CAVERNS[def.kind];
  const { w: W, d: D, ox, oz } = def;
  const isFloor = (i) => P.floor[i] >= 0;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const seen = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (isFloor(i)) {
      seen[i] = P.open[i] ? 2 : 1;
      continue;
    }
    for (let j = -SIGHT; j <= SIGHT && !seen[i]; j++) for (let k = -SIGHT; k <= SIGHT && !seen[i]; k++) {
      const c = cell(x + k, z + j);
      if (c >= 0 && isFloor(c)) seen[i] = 1;
    }
  }
  const [salt, next] = L.beds;
  const BEDS = bedPile(20, (k) => next((i) => seedHash(salt, k, i), k));
  const lowest = Math.min(...def.rooms.map((r) => r.h));
  const skin = easedLand({
    H, W, D, ox, oz, floor: lowest, seen, bedAt: BEDS.bedAt, inTurn: BEDS.inTurn, parts: 1, even: true, lip: L.lip ?? 0.3, swell: L.swell ?? 0.3, brow: L.brow ?? [[0.26, 0.1, -0.3], [0.15, 0.2, 0.2], [0.04, 0.2, 0.9], [0, 0.1, 2.4]],
    dip: L.straight ? () => 0 : (x, z) => vnoise(x * 0.05, z * 0.05, 71) * 5 + (x - z * 0.4) * 0.05,
  });

  /* What lies where. */
  const { nearest, sheetOf, uvOf } = gridSheets(W, D);
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || !isFloor(cell(x, z)));
  let own = 0;
  const higher = nearest(FAR, (x, z) => cell(x, z) >= 0 && !isFloor(cell(x, z)) && H[cell(x, z)] > own + 1.001);
  const wetNear = nearest(SHORE, (x, z) => cell(x, z) >= 0 && P.wet[cell(x, z)] > 0);
  const ways = def.tunnels.map((t) => tunnelLine(def, t));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (!seen[i]) return [1, 0, 0, 1];
    const shore = 1 - wetNear(cx, cz, x, z) / SHORE;
    if (isFloor(i)) return [wall(cx, cz, x, z) / FAR, ramp(TREAD, 0, ways.reduce((d, line) => Math.min(d, wayDist(line, x, z)), 99)), shore, 1];
    own = H[i];
    return [1, 0, Math.min(shore, 0.98), higher(cx, cz, x, z) / FAR];
  });
  // Which room each spot belongs to, run into its neighbours over a few metres; rock goes with the nearest floor.
  const kindOf = L.kindOf ?? ((room) => room?.dressed ?? 'tunnel');
  const roomAt = new Int16Array(W * D).fill(-1);
  const queue = [];
  for (let i = 0; i < W * D; i++) if (isFloor(i)) {
    roomAt[i] = P.room[i];
    queue.push(i);
  }
  for (let q = 0; q < queue.length; q++) {
    const [x, z] = [queue[q] % W, Math.floor(queue[q] / W)];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = cell(x + dx, z + dz);
      if (c < 0 || roomAt[c] >= 0) continue;
      roomAt[c] = roomAt[queue[q]];
      queue.push(c);
    }
  }
  const weights = new Float32Array(W * D * 8);
  const gems = new Float32Array(W * D * 4);
  for (let i = 0; i < W * D; i++) {
    const room = roomAt[i] > 0 ? def.rooms[roomAt[i] - 1] : null;
    const k = L.kinds[kindOf(room)];
    if (k != null) weights[i * 8 + k] = 1;
    const ore = L.ores && room?.ore ? L.ores[Array.isArray(room.ore) ? room.ore[(i % W) + 0.5 < room.x ? 0 : 1] : room.ore] : 0;
    gems.set([((ore >> 16) & 255) / 255, ((ore >> 8) & 255) / 255, (ore & 255) / 255, Math.max(0, near[i]) / 8], i * 4);
  }
  /** `n` numbers to a cell, each the mean of the `r` cells round it. */
  const run = (data, n, r) => {
    let from = data;
    for (const step of [1, W]) {
      const to = new Float32Array(data.length);
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let q = -r; q <= r; q++) {
        const a = step === 1 ? z * W + Math.min(W - 1, Math.max(0, x + q)) : Math.min(D - 1, Math.max(0, z + q)) * W + x;
        for (let k = 0; k < n; k++) to[(z * W + x) * n + k] += from[a * n + k] / (r * 2 + 1);
      }
      from = to;
    }
    return from;
  };
  const kinds = run(weights, 8, 1);
  const levels = run(gems, 4, 1);
  const perCell = (data, n, k) => sheetOf(1, (cx, cz) => [0, 1, 2, 3].map((q) => data[(cz * W + cx) * n + k + q]));
  const uniforms = {
    uLay: { value: lay }, uKa: { value: perCell(kinds, 8, 0) }, uKb: { value: perCell(kinds, 8, 4) }, uGem: { value: perCell(levels, 4, 0) },
    uLit: { value: sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, z).map((v) => v / 2), 1]) }, uBeds: { value: BEDS.sheet() }, uTime: time,
  };
  const fill = (s) => s.replaceAll('UV_LAY', uvOf(LAY)).replaceAll('UV_K', uvOf(1));
  const head = `${COMMON} ${MOSS_LAND} vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }`;
  const groundMat = landMaterial({ key: `cavern-${def.kind}`, ox, oz, uniforms, head, body: fill(L.ground) });
  const wallMat = landMaterial({ key: `cavern-${def.kind}`, walls: true, ox, oz, uniforms, head: `${BEDS.glsl}${head}`, body: fill(L.walls), side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, `${def.kind}-ground`, groundMat), ...landMeshes(skin.cliff, `${def.kind}-walls`, wallMat, { walls: true })].flatMap(inSquares);
}

/** One wide mesh as many, a square of the land to each, which share its corners: only those in sight are drawn. */
function inSquares(mesh) {
  const { attributes, index } = mesh.geometry;
  const P = attributes.position.array;
  const squares = new Map();
  for (let k = 0; k < index.count; k += 3) {
    const c = index.array[k] * 3;
    const key = `${Math.floor(P[c] / SQUARE)},${Math.floor(P[c + 2] / SQUARE)}`;
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(index.array[k], index.array[k + 1], index.array[k + 2]);
  }
  return [...squares.values()].map((idx) => {
    const geo = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(attributes)) geo.setAttribute(k, a);
    geo.setIndex(idx);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const i of idx) box.expandByPoint(v.fromArray(P, i * 3));
    geo.boundingBox = box;
    geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = mesh.clone(false);
    m.geometry = geo;
    return m;
  });
}
