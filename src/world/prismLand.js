import { bedPile } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { PRISM_DEN as V } from '../data/gidraDens.js';
import { HUES } from './prismProps.js';
import { buildLowLand, f1, measures } from './lowLand.js';

/**
 * The land of the Prism Vault: one crystal, or a great many that have forgotten they were ever apart. It stands in six-sided
 * columns, the floor the tops of them and the walls their sides, and the light in it goes round the comb from hall to hall through the seven
 * colours, red at the first and violet at the last, and comes back together in the heart. What stands on it is in prismProps.js.
 */
const { GROUND_IN, WALL_IN, from, mid } = measures(V);
const rgb = (hex) => `rgb(${[16, 8, 0].map((s) => f1((hex >> s) & 255)).join(', ')})`;
const HALLS = V.rooms.filter((r) => V.rings && Object.values(V.rings).some(([id]) => id === r.id) && r.id !== 'heart');

/** Courses of growth: where the columns stopped for a while, and went on a little narrower or a little wider. */
const GROWTH = bedPile(20, (k) => {
  const r = (i) => seedHash(0x7a11, k, i);
  return { t: 1.1 + Math.floor(r(1) * 14) * 0.0625, tone: r(2), kind: k % 3 === 2 ? 1 : 0, proud: 0.05 + r(3) * 0.3 };
});
const dip = (x, z) => vnoise(x * 0.3, z * 0.3, 771) * 2.2 + vnoise(x * 0.9, z * 0.9, 772) * 0.8;
const BROW = [[0.5, 0.06, -0.3], [0.2, 0.14, 0.1], [0.06, 0.1, 0.8], [0, 0, 2]];

const HEAD = `
  vec3 hueAt(float i, float k){ ${[0, 1, 2, 3].map((t) => `if (k ${t < 3 ? `< ${t}.5` : '> 2.5'}) { ${HUES.slice(0, 7).map((c, i) => `if (i < ${i}.5) return ${rgb(c[t])};`).join(' ')} return ${rgb(HUES[0][t])}; }`).join(' ')} return vec3(1.0); }
  /** The colour of the light at x, which goes from 0 to 7 once round the comb; \`k\` the shade of it: 0 dark, 1 body, 2 bright, 3 light. */
  vec3 spec(float x, float k){ x = mod(x, 7.0); float i = floor(x); return mix(hueAt(i, k), hueAt(mod(i + 1.0, 7.0), k), smoothstep(0.25, 0.75, x - i)); }
  float roundComb(vec2 p){ vec2 q = p - ${mid('heart')}; return (atan(q.y, q.x) - 1.5708) / 6.2832 * 7.0; }
  /** Six-sided tiles: how far to the nearest edge, the tile's own number, and its middle. */
  vec4 hexes(vec2 p){ vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = p - g; vec2 q = abs(g); return vec4(0.5 - max(q.x, dot(q, vec2(0.5, 0.8660254))), h21(floor(id * 2.0 + 0.5)), g); }
  float hexDist(vec2 p){ vec2 q = abs(p); return max(q.x, dot(q, vec2(0.5, 0.8660254))); }`;

const GROUND = `
  ${GROUND_IN}
  float grit = vn(p * 23.0) * 0.5 + vn(p * 47.0 + 7.0) * 0.5; float fine = clamp(1.5 - aa * 50.0, 0.0, 1.0); float mid_ = vn(p * 0.23 + 21.0); vec3 lit = vec3(0.0);
  float hue = roundComb(p); float heart_ = ${from('heart')}; float way_ = smoothstep(290.0, 300.0, p.y); float pale_ = max(way_, smoothstep(36.0, 30.0, heart_));
  vec3 dark = mix(spec(hue, 0.0), ${rgb(HUES[7][0])}, pale_); vec3 body = mix(spec(hue, 1.0), ${rgb(HUES[7][1])}, pale_); vec3 light = mix(spec(hue, 3.0), ${rgb(HUES[7][3])}, pale_);
  // The tops of the columns: lilac, each its own shade and tipped its own way, one here and there clear all through.
  vec4 hx = hexes(p / 1.7 + (vec2(vn(p * 0.7), vn(p * 0.7 + 5.0)) - 0.5) * 0.06); float tilt = dot(hx.zw, vec2(cos(hx.y * 40.0), sin(hx.y * 40.0)));
  col = mix(rgb(62.0, 56.0, 82.0), rgb(104.0, 96.0, 126.0), hx.y * 0.55 + mid_ * 0.45) * (1.0 + tilt * 0.34) * (0.94 + 0.14 * (grit - 0.5) * fine);
  float clear_ = step(0.8, fract(hx.y * 7.0)) * low; vec3 glass = mix(dark, body, 0.5 + tilt * 1.1) * (0.84 + 0.3 * vn(p * 2.3)); col = mix(col, glass, clear_ * 0.85); col = mix(col, col * 0.7 + body * 0.24, 0.4);
  float joint = smoothstep(0.05, 0.015, hx.x) * clamp(1.5 - aa * 9.0, 0.0, 1.0); col *= 1.0 - 0.55 * joint; relief = -joint * 0.05 + tilt * 0.05 + hx.y * 0.012; wet = 0.24 + clear_ * 0.4;
  // Under it light goes by, always the same way round, and toward the heart.
  float run = fract(hue * 1.5 - uTime * 0.06 + hx.y * 0.1); float pulse = smoothstep(0.0, 0.08, run) * smoothstep(0.34, 0.08, run); float trod = smoothstep(0.35, 0.9, lay.y) * low;
  lit += light * light * (joint * (0.1 + 0.55 * pulse * trod) + clear_ * (0.03 + 0.1 * pulse + 0.05 * sin(uTime * 0.8 + hx.y * 60.0))) * (1.0 - step(0.5, top));
  // At the foot of the walls it has grown up between the tiles in needles.
  { vec2 s = plates(p * 3.4); float on = smoothstep(1.5, 0.3, edge + (s.y - 0.5) * 0.9) * low; vec3 n_ = mix(dark, mix(body, light, 0.3), smoothstep(0.1, 0.55, s.x)) * (0.7 + 0.5 * s.y); col = mix(col, n_, on * 0.85); relief = mix(relief, smoothstep(0.0, 0.5, s.x) * 0.09, on); lit += light * light * on * step(0.86, s.y) * 0.16; }
  // Each hall has a star cut in its floor: a seven-pointed line inside a six-sided one.
  ${HALLS.map((r, n) => `{ vec2 o = p - vec2(${f1(r.x)}, ${f1(r.z)}); if (dot(o, o) < 420.0) { float d = hexDist(o.yx); float a = atan(o.y, o.x); float l = length(o); float line_ = max(within(abs(d - 12.6) - 0.11), within(abs(d - 13.1) - 0.05)); float q = abs(fract(a / 6.2832 * 7.0 + ${f1(n / 7)}) - 0.5) * 2.0; float star = l * (1.0 + q * 0.62); line_ = max(line_, within(abs(star - 9.4) - 0.1)); line_ = max(line_, within(abs(star - 5.0) - 0.06)); line_ = max(line_, within(abs(l - 2.6) - 0.08)); float inside = smoothstep(9.5, 9.1, star) * smoothstep(4.9, 5.2, star); col = mix(col, body * (0.7 + tilt * 0.6), inside * 0.45); col = mix(col, mix(body, light, 0.5), line_ * 0.9); relief = mix(relief, -0.03, line_); lit += light * light * line_ * (0.3 + 0.14 * sin(uTime * 0.9 - l * 0.5)); } }`).join('\n  ')}
  // The heart: seven rays of it, and where they meet they are white.
  if (heart_ < 32.0) { vec2 o = p - ${mid('heart')}; float l = length(o); float d = hexDist(o.yx); float turn_ = hue + uTime * 0.02; float band = mod(turn_ + l * 0.035, 7.0); float f = abs(fract(band) - 0.5) * 2.0; vec3 c = spec(floor(band) + 0.01, 1.0); vec3 g = spec(floor(band) + 0.01, 3.0); float in_ = smoothstep(27.4, 26.8, d) * smoothstep(7.2, 7.8, d) * low; float facet_ = 0.72 + 0.5 * tilt + 0.34 * vn(vec2(l * 0.8, band * 3.0)); col = mix(col, mix(c, rgb(150.0, 142.0, 172.0), 0.3) * facet_, in_ * 0.72); float edge_ = within((1.0 - f) * l * 0.45 - 0.06) * in_; col = mix(col, vec3(0.8, 0.76, 0.86), edge_); lit += g * g * in_ * (0.05 + 0.05 * sin(uTime * 0.7 + band)) + vec3(0.7, 0.66, 0.8) * edge_ * 0.3;
    float rims = max(within(abs(d - 27.3) - 0.16), max(within(abs(d - 7.5) - 0.14), within(abs(d - 4.2) - 0.07))) * low; col = mix(col, vec3(0.84, 0.8, 0.9), rims); lit += vec3(0.6, 0.55, 0.72) * rims * (0.5 + 0.2 * sin(uTime * 1.1)); float core_ = smoothstep(7.3, 2.0, d) * low; col = mix(col, rgb(182.0, 174.0, 200.0) * (0.84 + tilt * 0.4), core_ * 0.7); lit += vec3(0.3, 0.27, 0.36) * core_ * 0.35; }
  col *= mix(0.6, 1.0, smoothstep(0.0, 1.6, edge)); if (top > 0.5) { col *= 0.72; lit *= 0.4; } glow = lin(col) * lamp * 0.62 + lit;`;

const WALLS = `
  ${WALL_IN}
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float grit = n3(w * 15.0); float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); vec3 lit = vec3(0.0);
  float hue = roundComb(p); float heart_ = ${from('heart')}; float pale_ = max(smoothstep(290.0, 300.0, p.y), 0.0);
  // In the heart's own walls the colours go by narrower.
  float near_ = smoothstep(42.0, 36.0, heart_); vec3 dark = mix(spec(hue, 0.0), ${rgb(HUES[7][0])}, pale_); vec3 body = mix(spec(hue, 1.0), ${rgb(HUES[7][1])}, pale_); vec3 light = mix(spec(hue, 3.0), ${rgb(HUES[7][3])}, pale_);
  // Columns, three sides of each to be seen, every one catching the light otherwise.
  float wide = 1.25; float bend = (vn(vec2(u * 0.5, 3.0)) - 0.5) * 0.5; float s = (u + bend) / wide; float id = floor(s); float f = fract(s); float luck = h21(vec2(id, 11.0)); float luck2 = h21(vec2(id, 29.0));
  float side_ = f < 0.27 ? 0.0 : f < 0.73 ? 1.0 : 2.0; float face_ = side_ < 0.5 ? 0.62 : side_ < 1.5 ? 1.02 : 0.8; face_ *= 0.86 + 0.28 * h21(vec2(id, side_ + 3.0));
  float stripe = vn(vec2(s * 14.0, w.y * 0.35 + luck * 9.0)) * 0.6 + vn(vec2(s * 31.0, w.y * 0.8)) * 0.4; float cloud = n3(w * vec3(0.9, 0.5, 0.9));
  col = mix(rgb(66.0, 58.0, 90.0), rgb(122.0, 112.0, 146.0), luck * 0.5 + b.z * 0.2 + stripe * 0.3) * face_ * (0.94 + 0.14 * (grit - 0.5) * fine);
  float clear_ = step(0.56, luck2); vec3 glass = mix(dark, body, 0.2 + cloud * 0.9 + stripe * 0.2) * face_; col = mix(col, glass, clear_ * 0.9 + (1.0 - clear_) * 0.3);
  // Where a column stopped it has a shoulder, and a bright lip to it.
  float stop_ = smoothstep(0.1, 0.0, inn) * step(0.3, h21(vec2(id, floor(bed)))); col = mix(col, mix(body, light, 0.3), stop_ * 0.6); col *= mix(1.0, 0.76, smoothstep(0.34, 0.12, inn) * (1.0 - stop_));
  float crack = min(min(abs(f - 0.27), abs(f - 0.73)), min(f, 1.0 - f)) * wide; float seam_ = smoothstep(0.045, 0.01, min(f, 1.0 - f) * wide); col = mix(col, mix(body, light, 0.25), within(crack - 0.014) * (1.0 - seam_) * 0.5); col *= 1.0 - 0.7 * seam_; relief = face_ * 0.03 - seam_ * 0.09 + stripe * 0.01; wet = 0.35 + clear_ * 0.35;
  // The light inside it: deep in the clear ones, climbing, and now and again a whole column of it.
  float climb = 0.5 + 0.5 * sin(w.y * 0.9 - uTime * 0.7 + luck * 30.0); float deep_ = smoothstep(0.2, 0.9, cloud * 0.7 + climb * 0.4) * clear_; float whole = step(0.93, luck); lit += light * light * (deep_ * 0.13 + whole * (0.28 + 0.2 * climb)) * (side_ > 0.5 && side_ < 1.5 ? 1.0 : 0.55) * (1.0 - seam_); col = mix(col, mix(body, light, 0.5), whole * 0.6);
  lit += light * light * seam_ * 0.16 * climb;
  if (near_ > 0.0) { float x = mod(u * 0.16 + w.y * 0.05, 7.0); vec3 g = spec(x, 3.0); lit += g * g * near_ * (deep_ * 0.2 + whole * 0.24); col = mix(col, spec(x, 1.0) * face_, near_ * 0.55); }
  col = mix(col, mix(rgb(120.0, 110.0, 146.0), body, 0.3), smoothstep(0.35, 0.8, up) * 0.6);
  // Below the floor there is no floor: only more of it, going down, and what it has in it.
  float under_ = smoothstep(-0.3, -4.0, foot); lit += light * light * under_ * (0.1 + 0.16 * deep_); col = mix(col, dark * 0.6, under_ * 0.7);
  col *= mix(0.62, 1.0, smoothstep(0.0, 1.6, abs(foot))) * mix(1.0, 0.72, smoothstep(5.0, 12.0, foot)); glow = lin(col) * lamp * mix(1.0, 0.45, smoothstep(2.0, 8.0, foot)) * 0.62 + lit;`;

/** The den's land: see `land` in wardedDen.js. */
export const buildPrismLand = (ground) => buildLowLand(V, { rock: GROWTH, dip, brow: BROW, swell: 0.1, head: HEAD, ground: GROUND, walls: WALLS }, ground);

