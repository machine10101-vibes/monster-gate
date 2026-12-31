import { bedPile } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { RIMEWAKE_DEN as V } from '../data/lowDens.js';
import { buildLowLand, measures } from './lowLand.js';

/**
 * The land of the Rimewake: a hollow under the mere where the water froze in the shape it was drowning a ship in. Green sea-ice
 * walls banded with silt and white air, old meltwater hanging down them in ropes; underfoot a strand of black shingle frozen
 * fast, rime over it, and the hollow of clear ice where the black water shows through. What stands on it is in rimeProps.js,
 * where in rimewake.js.
 */
const { GROUND_IN, WALL_IN, from, mid } = measures(V);

/** The ice's beds: `kind` 0 clear green ice, 0.33 white with air, 0.66 dark with silt, 1 a line of black shingle. */
const ICE = bedPile(24, (k) => {
  const r = (i) => seedHash(0x51de, k, i);
  const turn = k % 5;
  const kind = turn === 1 || turn === 3 ? 0.33 : turn === 2 ? 0.66 : turn === 4 && k % 3 === 1 ? 1 : 0;
  const t = kind === 0 ? 1.0 + Math.floor(r(1) * 14) * 0.0625 : kind === 0.33 ? 0.25 + Math.floor(r(1) * 6) * 0.0625 : kind === 0.66 ? 0.5 + Math.floor(r(1) * 8) * 0.0625 : 0.1875;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.1 + r(3) * 0.16 : kind === 0.33 ? 0.2 + r(3) * 0.1 : 0.02 + r(3) * 0.05 };
});
const dip = (x, z) => vnoise(x * 0.05, z * 0.05, 651) * 3.4 + vnoise(x * 0.16, z * 0.16, 652) * 0.7;
/** The brow: a lip of ice that hangs over, rounded. */
const BROW = [[0.42, 0.16, -0.4], [0.18, 0.34, 0.1], [0.04, 0.26, 0.9], [0, 0.16, 2]];

const HEAD = `
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)); }
  /** A rune of the old rowers in a cell two high and one wide, by its luck: how far outside its strokes q is. */
  float rune(vec2 q, float luck){ float d = seg(q, vec2(0.0, -0.82), vec2(0.0, 0.82)); float k = floor(luck * 6.0); vec2 m = vec2(abs(q.x), q.y);
    if (k < 1.0) d = min(d, min(seg(q, vec2(0.0, 0.78), vec2(0.42, 0.4)), seg(q, vec2(0.42, 0.4), vec2(0.0, 0.02))));
    else if (k < 2.0) d = min(d, seg(m, vec2(0.0, 0.8), vec2(0.42, 0.36)));
    else if (k < 3.0) d = min(d, min(seg(q, vec2(0.0, 0.8), vec2(0.42, 0.46)), seg(q, vec2(0.0, 0.34), vec2(0.42, 0.0))));
    else if (k < 4.0) d = min(d, seg(q, vec2(-0.36, -0.22), vec2(0.36, 0.22)));
    else if (k < 5.0) d = min(d, min(seg(m, vec2(0.0, 0.06), vec2(0.42, 0.52)), seg(m, vec2(0.0, -0.3), vec2(0.36, -0.7))));
    else d = min(d, min(seg(q, vec2(0.0, 0.3), vec2(-0.42, 0.7)), seg(q, vec2(0.0, -0.3), vec2(0.42, -0.7))));
    return d - 0.075; }`;

const GROUND = `
  ${GROUND_IN}
  float mid = vn(p * 0.27 + 21.0); float rag = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.3 + 11.0); float fine = clamp(1.5 - aa * 60.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 24.0, 0.0, 1.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5;
  float trod = smoothstep(0.2, 0.85, lay.y + (rag - 0.5) * 0.4 + (mid - 0.5) * 0.4) * low; vec3 lit = vec3(0.0);
  // The strand: black shingle, every stone of it frozen fast, the larger lying among the small.
  vec2 a_ = plates(p * 2.3 + vec2(vn(p * 1.9), vn(p * 1.9 + 4.0)) * 0.5); vec2 b_ = plates(p * 6.4 + 6.0); float big = step(0.62, a_.y); vec2 st = mix(b_, vec2(a_.x, (a_.y - 0.62) / 0.38), big); float dome = smoothstep(0.0, 0.5, st.x);
  vec3 stone = mix(rgb(54.0, 66.0, 76.0), rgb(104.0, 116.0, 122.0), st.y); stone = mix(stone, rgb(122.0, 108.0, 92.0), step(0.86, fract(st.y * 7.0))); stone *= mix(0.62, 1.06, dome) * (0.93 + 0.14 * (grit - 0.5) * fine);
  col = mix(rgb(40.0, 58.0, 70.0), stone, smoothstep(0.03, 0.14, st.x)); relief = dome * mix(0.03, 0.06, big); wet = 0.16;
  // Clear ice over it: in sheets between the drifts, green where it is deep, a healed crack or two, air in strings.
  float deck = vn(p * 0.13 + 6.0) * 0.62 + vn(p * 0.42 + 2.0) * 0.38 + (rag - 0.5) * 0.08; float glaze = smoothstep(0.47, 0.5, deck) * low; float hollow = smoothstep(17.0, 12.0, min(${from('breach')}, ${from('deep')} - 3.0) + (rag - 0.5) * 2.0) * low; glaze = max(glaze, hollow);
  { float t = clamp((deck - 0.47) * 5.0 + hollow * 0.6, 0.0, 1.0); vec2 q = p + (vec2(vn(p * 0.7), vn(p * 0.7 + 7.0)) - 0.5) * 1.6; vec2 fc = plates(q * 0.34); vec2 hc = plates(p * 1.4 + vec2(vn(p), vn(p + 4.0)) * 0.7);
    vec3 ice = mix(rgb(82.0, 142.0, 150.0), rgb(22.0, 74.0, 92.0), t); ice = mix(ice, col * vec3(0.72, 0.98, 1.02), 0.5 * (1.0 - t)); float air_ = smoothstep(0.6, 0.8, vn(p * 1.3 + 40.0)) * 0.4 + smoothstep(0.24, 0.1, length(fract(p * 5.0) - 0.5) * (0.6 + 1.3 * h21(floor(p * 5.0)))) * step(0.72, h21(floor(p * 5.0) + 3.0)) * fine * 0.7;
    ice = mix(ice, rgb(178.0, 216.0, 218.0), air_ * 0.6); float crack = within(fc.x / 0.34 * 0.5 - 0.012 - 0.03 * rag); float veil = smoothstep(0.24, 0.0, fc.x); float hair = within(hc.x / 1.4 * 0.5 - 0.005) * step(0.52, vn(p * 0.9 + 14.0)) * close_;
    ice = mix(ice, rgb(214.0, 236.0, 236.0), max(crack * 0.85, max(veil * 0.24, hair * 0.4))); col = mix(col, ice, glaze); relief = mix(relief, lump * 0.012 - crack * 0.014, glaze); wet = mix(wet, 0.62, glaze); lit += vec3(0.0, 0.05, 0.06) * t * glaze; }
  // Rime: drifted at the foot of the walls and in the lee, scuffed off the middle of the way.
  float lies = 0.4 + (vn(p * 0.15 + 5.0) - 0.5) * 0.95 + (vn(p * 0.55 + 12.0) - 0.5) * 0.36 + (rag - 0.5) * 0.12 + smoothstep(1.6, 0.1, edge) * 0.34 - trod * 0.1 - hollow * 0.26; if (top > 0.5) lies = 0.7 + (vn(p * 0.4 + 5.0) - 0.5) * 0.4 + (rag - 0.5) * 0.12;
  float over = smoothstep(0.5, 0.54, lies); float film = smoothstep(0.38, 0.5, lies) * (0.3 + 0.7 * smoothstep(0.36, 0.6, grit * 0.6 + lump * 0.4)); vec2 sw = turned(0.4) * p; sw.x += (vn(sw * vec2(0.4, 1.6)) - 0.5) * 1.6; float ridge = smoothstep(0.3, 0.62, vn(sw * vec2(0.55, 2.3)));
  vec3 snow = mix(rgb(158.0, 184.0, 196.0), rgb(212.0, 226.0, 228.0), ridge * 0.45 + mid * 0.5 + 0.1) * (1.0 + (grit - 0.5) * 0.08 * fine); col = mix(col, rgb(176.0, 204.0, 210.0), film * 0.5); col = mix(col, snow, over); relief = mix(relief, ridge * 0.05 + 0.05, over); wet *= 1.0 - max(film * 0.6, over); lit *= 1.0 - over; col *= 1.0 - within(abs(lies - 0.492) - 0.012) * 0.18 * low;
  // Boots, going the one way: to the water.
  { vec2 c = p * vec2(1.5, 1.05); vec2 id = floor(c); float luck = h21(id + 51.0); vec2 s = (fract(c) - 0.5 - (vec2(h21(id + 4.0), h21(id + 8.0)) - 0.5) * 0.4) / vec2(1.5, 1.05); s = turned((luck - 0.5) * 1.1) * s; float sole = max(length(vec2(s.x * 2.2, max(abs(s.y) - 0.07, 0.0))) - 0.085, -abs(s.y + 0.045) + 0.012); float on = within(sole) * step(0.6, luck) * over * trod; col = mix(col, rgb(108.0, 140.0, 156.0), on * 0.7); relief -= on * 0.04; }
  // Planks of the ship laid down the middle of her hall, ice in every seam.
  { vec2 q = p - ${mid('hall')}; float in_ = max(abs(q.x) - 3.4, abs(q.y) - 14.0 + abs(q.x) * abs(q.x) * 0.5); float deck_ = within(in_ + (rag - 0.5) * 0.14) * low; float k = floor(q.x / 0.42); float l = q.y + h21(vec2(k, 3.0)) * 5.0; float n = floor(l / 4.6); float luck = h21(vec2(k, n)); vec2 e = vec2(abs(fract(q.x / 0.42) - 0.5) * 0.42, abs(fract(l / 4.6) - 0.5) * 4.6); float seam = max(within(0.196 - e.x), within(2.29 - e.y)); float grain = vn(vec2(q.x * 26.0 + luck * 50.0, q.y * 1.3)); float lost = step(0.9, luck);
    vec3 oak = mix(rgb(68.0, 52.0, 42.0), rgb(112.0, 88.0, 66.0), luck * 0.6 + grain * 0.4) * (0.9 + 0.12 * lump); oak *= 1.0 - within(length(vec2(e.x - 0.1, e.y - 2.1)) - 0.03) * 0.5; oak = mix(oak, rgb(150.0, 190.0, 198.0), max(seam * 0.75, smoothstep(0.56, 0.72, vn(p * 0.8 + 8.0) * 0.7 + grit * 0.3) * 0.7)); float keep = deck_ * (1.0 - lost); col = mix(col, oak, keep); relief = mix(relief, 0.05 - seam * 0.03 + grain * 0.004, keep); wet *= 1.0 - keep * 0.8; lit *= 1.0 - keep; }
  // Before the jarl's seat a ship of runes: her sides two bands of letters, cold light in them.
  { vec2 q = p - ${mid('howe')} - vec2(0.0, -1.0); float b = 9.6 * (1.0 - pow(abs(q.y) / 16.5, 2.2)); float d = abs(q.x) - b; float in_ = step(abs(q.y), 16.5); float band = (abs(d + 0.9) - 0.9); float cut_ = max(within(abs(d) - 0.05), within(abs(d + 1.8) - 0.05)) * in_; float v = q.y / 1.05; float l = in_ * within(rune(vec2((fract(v) - 0.5) * 1.05, d + 0.9) / 0.9, h21(vec2(floor(v), sign(q.x)))) * 0.9) * step(abs(q.y), 14.6); float keel = within(abs(q.x) - 0.05) * step(abs(q.y), 15.0) * step(6.0, abs(q.y)); float mark = max(max(cut_, l), keel) * smoothstep(0.22, 0.34, vn(p * 1.3 + 9.0)) * low;
    col = mix(col, rgb(16.0, 52.0, 62.0), smoothstep(0.1, 0.0, band) * in_ * 0.42 * low); col = mix(col, rgb(120.0, 220.0, 214.0), mark); lit = lit * (1.0 - mark) + vec3(0.04, 0.42, 0.42) * mark * (0.75 + 0.25 * sin(uTime * 0.8 - abs(q.y) * 0.5)); relief -= mark * 0.02; }
  col *= mix(0.62, 1.0, smoothstep(0.0, 1.5, edge)); if (top > 0.5) col *= 0.9;
  float mist = vn(p * 0.16 + vec2(uTime * 0.03, uTime * 0.021)) * vn(p * 0.4 - vec2(uTime * 0.05, 0.0)); glow = lin(col) * lamp * 0.6 + lit + vec3(0.03, 0.08, 0.09) * smoothstep(0.25, 0.6, mist) * 0.3 * low;`;

const WALLS = `
  ${WALL_IN}
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool white_ = b.w > 0.16 && b.w < 0.5; bool dark = b.w > 0.5 && b.w < 0.8; bool stones_ = b.w > 0.8; float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); vec3 lit = vec3(0.0); float drift = vn(w.xz * 0.28 + b.x * 5.0);
  // Broken in great facets, each with its own depth of green; the bruises along their edges white.
  vec2 fp = vec2(u * 0.5, w.y * 0.42) + (vec2(n3(w * 0.8), n3(w * 0.8 + 9.0)) - 0.5) * 0.7; vec2 fc = plates(fp); float ta = fc.y * 40.0; float lean = dot(vec2(u, w.y), vec2(cos(ta), sin(ta))); vec2 chip = plates(fp * 2.9 + fc.y * 30.0); float e = fc.x / 0.46;
  col = mix(rgb(24.0, 82.0, 98.0), rgb(92.0, 156.0, 160.0), fc.y * 0.72 + (lump - 0.5) * 0.35 + (b.z - 0.5) * 0.3) * (0.93 + 0.13 * chip.y); relief = lean * (0.05 + 0.07 * fract(fc.y * 13.0)) + smoothstep(0.0, 0.1, chip.x) * 0.012;
  if (white_) { col = mix(col, mix(rgb(134.0, 178.0, 182.0), rgb(188.0, 214.0, 214.0), b.z * 0.5 + lump * 0.5), 0.8); relief += lump * 0.03; }
  else if (dark) { col = mix(rgb(18.0, 48.0, 62.0), rgb(48.0, 88.0, 100.0), n3(w * vec3(3.0, 11.0, 3.0))) * (0.92 + 0.1 * chip.y); }
  else if (stones_) { vec2 s = plates(vec2(u, w.y) * 7.0); col = mix(rgb(38.0, 48.0, 56.0), rgb(100.0, 108.0, 112.0), s.y) * mix(0.5, 1.05, smoothstep(0.0, 0.4, s.x)); relief = smoothstep(0.0, 0.4, s.x) * 0.05; }
  else { float strings = smoothstep(0.62, 0.8, vn(vec2(u * 5.0, w.y * 0.7 + b.z * 8.0))) * smoothstep(0.45, 0.7, vn(vec2(u * 0.6, w.y * 0.6 + 4.0))); vec2 g = vec2(u * 9.0, w.y * 7.0); float bead = smoothstep(0.2, 0.08, length(fract(g) - 0.5) * (0.7 + h21(floor(g)))) * strings * fine; col = mix(col, rgb(176.0, 218.0, 218.0), bead * 0.7); col *= 0.86 + 0.2 * smoothstep(0.0, 0.5, inn / tall); }
  col = mix(col, rgb(170.0, 210.0, 212.0), (within(e * 0.5 - 0.02 - 0.03 * lump) * 0.6 + smoothstep(0.16, 0.0, e) * 0.2) * mix(0.4, 1.0, vn(fp * 1.3 + 7.0))); col *= 1.0 - within(inn - 0.03 - (lump - 0.5) * 0.06) * 0.35;
  // What went down with her, dark in the ice: a strake of the hull, an oar, a round shield.
  { vec2 c = vec2(u / 5.2, (foot - 0.6) / 3.0); vec2 id = floor(c); float luck = h21(id + 31.0); vec2 q = (fract(c) - 0.5) * vec2(5.2, 3.0) - (vec2(h21(id + 2.0), h21(id + 6.0)) - 0.5) * vec2(1.4, 0.8); q = turned((h21(id + 9.0) - 0.5) * 1.8) * q; float on = step(0.5, luck) * step(0.0, id.y) * step(id.y, 1.0) * side.y; float d = 9.0; vec3 thing = rgb(26.0, 26.0, 28.0);
    if (luck < 0.68) { d = max(abs(q.y) - 0.2, abs(q.x) - 1.5 - 0.2 * vn(vec2(q.y * 14.0, luck * 50.0))); thing = mix(rgb(34.0, 30.0, 28.0), rgb(62.0, 54.0, 46.0), vn(vec2(q.x * 1.4, q.y * 24.0))); thing *= 1.0 - 0.5 * within(abs(q.y) - 0.012); }
    else if (luck < 0.84) { d = min(max(abs(q.y) - 0.045, abs(q.x) - 1.7), length(vec2(max(abs(q.x + 1.6) - 0.34, 0.0), q.y)) - 0.13); thing = rgb(58.0, 50.0, 42.0); }
    else { float r = length(q); d = r - 0.52; float sec = step(0.0, sin(atan(q.y, q.x) * 2.0 + 0.4)); thing = mix(rgb(86.0, 40.0, 38.0), rgb(112.0, 108.0, 92.0), sec) * (0.86 + 0.2 * vn(vec2(q.x * 3.0, q.y * 30.0))); thing = mix(thing, rgb(74.0, 82.0, 88.0), max(within(abs(r - 0.49) - 0.035), within(r - 0.13))); }
    float soft = smoothstep(0.16, -0.05, d) * on; col = mix(col, thing * vec3(0.72, 1.04, 1.08) * 1.15 + rgb(4.0, 22.0, 28.0), soft * 0.74 * (0.7 + 0.5 * lump)); }
  // Meltwater frozen in ropes from the brow.
  float rope = vn(vec2(u * 2.3, 3.0)); float reach = 0.6 + 3.2 * vn(vec2(u * 0.45, 17.0)); float run = smoothstep(0.5, 0.62, rope) * smoothstep(reach, reach * 0.5, side.x + (vn(vec2(u * 6.0, 1.0)) - 0.5) * 1.2); float round_ = smoothstep(0.5, 0.9, rope); col = mix(col, mix(rgb(112.0, 166.0, 172.0), rgb(196.0, 220.0, 220.0), round_ * 0.8 + 0.3 * vn(vec2(u * 9.0, w.y * 0.5)) - 0.1), run * 0.85); relief = mix(relief, relief * 0.3 + round_ * 0.14, run); wet = 0.5 * (white_ ? 0.4 : 1.0);
  // Rime on every ledge, at the brow and against the foot.
  float hangs = 0.2 + 0.4 * vn(vec2(u * 0.7, 2.0)) + 0.2 * vn(vec2(u * 3.1, 5.0)); float shelf = max(smoothstep(0.22, 0.42, up + (lump - 0.5) * 0.2), within(side.x - hangs)); shelf = max(shelf, smoothstep(0.12, -0.05, foot - 0.1 - 0.7 * vn(vec2(u * 0.6, 8.0)) * vn(vec2(u * 1.9, 3.0))) * step(-0.4, foot)); vec3 snow = mix(rgb(154.0, 182.0, 192.0), rgb(210.0, 224.0, 226.0), 0.3 + lump * 0.5 + 0.3 * up) * (1.0 + (grit - 0.5) * 0.07 * fine); col = mix(col, snow, shelf); relief = mix(relief, lump * 0.05 + 0.03, shelf); wet *= 1.0 - shelf;
  col = mix(col, rgb(8.0, 34.0, 46.0), smoothstep(-0.2, -2.6, foot) * 0.8); col *= mix(0.72, 1.0, smoothstep(0.0, 2.0, abs(foot))) * mix(1.0, 0.84, smoothstep(6.0, 14.0, foot));
  vec3 l = lamp * mix(1.0, 0.4, smoothstep(2.0, 8.0, foot)); glow = lin(col) * l * 0.62 + l * vec3(0.01, 0.045, 0.045) * (1.0 - shelf) + lit;`;

/** The den's land: see `land` in wardedDen.js. */
export const buildRimeLand = (ground) => buildLowLand(V, { rock: ICE, dip, brow: BROW, swell: 0.45, head: HEAD, ground: GROUND, walls: WALLS }, ground);
