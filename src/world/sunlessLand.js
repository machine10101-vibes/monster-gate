import { lampField } from './denCraft.js';
import { MOSS_LAND, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { vnoise } from '../data/denPlans.js';
import { SUNLESS_COURT as V } from '../data/sunlessCourt.js';

/**
 * The stone of the Sunless Court: floors of night-glass cut in long six-sided flags with a thread of silver in every joint, a
 * way of moonstone up the middle on which the moon wanes as the throne comes nearer, round courts paved in rings, and walls of
 * polished courses with a moulded foot and cornice, the round ones pierced by tall windows on the sea. Over the walls lies the
 * rock of the sea bed. The halls' outline is worked out, not cut along cells: straight is straight and round is round. What
 * stands in the halls is in sunlessProps.js, the coloured glass in courtGlass.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR, wall: WALL } = V;
const hallOf = (id) => V.halls.find((h) => h.id === id);
const [CLOISTER, THRONE] = [hallOf('cloister'), hallOf('throne')];
const MID = V.way.x;
/** A round wall stands a little back from the cells a hunter can walk on. */
const BACK = 0.35;
/** How high the throne hall's walls stand. */
const TALL = 15;
const f = (v) => v.toFixed(2);

/** Every room as a box [x0, z0, x1, z1] (the halls, the way, the entry hall, the dais) or a round [x, z, r]. */
const boxes = () => [...V.halls.filter((h) => !h.r).map((h) => [h.x0, h.z0, h.x1, h.z1]), [MID - V.way.half, V.way.z0, MID + V.way.half, V.way.z1], [39, D - 14, 52, D], [V.dais.x0, V.dais.z0, V.dais.x1, V.dais.z1]];
const rounds = () => V.halls.filter((h) => h.r).map((h) => [h.x, h.z, h.r + BACK]);
/** Metres from the nearest wall: less than 0 in the halls. */
function wallAt(x, z) {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of boxes()) {
    const [a, b] = [Math.max(x0 - x, x - x1), Math.max(z0 - z, z - z1)];
    best = Math.min(best, Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0));
  }
  for (const [cx, cz, r] of rounds()) best = Math.min(best, Math.hypot(x - cx, z - cz) - r);
  return best;
}
const tallAt = (x, z) => (z < 74 && Math.hypot(x - THRONE.x, z - THRONE.z) < THRONE.r + 12 ? TALL : WALL);

/** The section of a wall, [height, how far it stands out, 0 stone, 1 a moulding, 2 silver] from the floor up; `t` is where it ends. */
const SECTION = (t) => [[-0.3, 0.3], [0.44, 0.3, 1], [0.54, 0.22, 2], [0.96, 0.18, 1], [1.04, 0.12, 2], [1.14, 0, 1], [t - 2.06, 0, 0], [t - 1.98, 0.13, 1], [t - 1.84, 0.13, 2], [t - 1.74, 0, 1], [t - 1.0, 0.04, 1], [t - 0.5, 0.42, 1], [t - 0.44, 0.5, 2], [t - 0.26, 0.5, 2], [t, 0.42, 1], [t, -0.2, 1]];

const HEAD = () => `
  /** Metres from the middle of the nearest of n rays round a circle, at angle a and distance d. */
  float ray(float a, float d, float n, float turn){ float t = fract(a / 6.2832 * n + turn + 0.5) - 0.5; return t * d * 6.2832 / n; }
  const vec2 CLOISTER = vec2(${f(CLOISTER.x)}, ${f(CLOISTER.z)}); const vec2 THRONE = vec2(${f(THRONE.x)}, ${f(THRONE.z)});
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${sheets.uvOf(1)}).rgb * 2.0; }
  float boxAt(vec2 p, vec4 b){ vec2 q = max(b.xy - p, p - b.zw); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
  float roomAt(vec2 p){ float d = 99.0; ${boxes().map((b) => `d = min(d, boxAt(p, vec4(${b.map(f).join(', ')})));`).join(' ')} ${rounds().map(([x, z, r]) => `d = min(d, length(p - vec2(${f(x)}, ${f(z)})) - ${f(r)});`).join(' ')} return d; }
  /** Night-glass: near black, clouded with violet deep in it, a hair of silver through one piece in three. */
  vec3 night(vec2 q, float luck){
    float deep = vn(q * 0.8 + luck * 30.0) * 0.6 + vn(q * 2.7 + luck * 11.0) * 0.4;
    vec3 c = mix(rgb(25.0, 21.0, 40.0), rgb(56.0, 47.0, 84.0), 0.55 * luck + 0.45 * deep);
    float bend = vn(q * 1.1 + luck * 50.0) + 0.4 * vn(q * 3.1) + 0.14 * vn(q * 8.0);
    return mix(c, rgb(122.0, 114.0, 164.0), smoothstep(0.014, 0.002, abs(bend - 0.77)) * step(0.62, fract(luck * 7.0)) * 0.6); }
  vec3 moonstone(vec2 q, float luck){ return mix(rgb(118.0, 112.0, 150.0), rgb(158.0, 152.0, 190.0), 0.5 * luck + 0.5 * vn(q * 1.7 + luck * 20.0)) * (0.94 + 0.1 * vn(q * 9.0)); }
  vec3 silver(float lit){ return mix(rgb(92.0, 94.0, 122.0), rgb(214.0, 218.0, 238.0), clamp(lit, 0.0, 1.0)); }
  /** Six-sided flags as wide as \`s\`: metres to the edge (x), and which one it is (yz). */
  vec3 hexes(vec2 p, float s){ vec2 q = p / s; vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(q, r) - h; vec2 b = mod(q - h, r) - h;
    vec2 g = dot(a, a) < dot(b, b) ? a : b; return vec3((0.5 - max(abs(g.x), dot(abs(g), vec2(0.5, 0.8660254)))) * s, floor((q - g) * 2.0 + 0.5)); }
  float moonShape(vec2 q, float r, float bite){ return max(length(q) - r, r * bite - length(q - vec2(0.0, r * 0.42))); }`;

const FLOORS = () => `
  if (top < 0.5) {
    float edge = -roomAt(p); if (edge < -0.35) discard;
    vec2 qc = p - CLOISTER; vec2 qt = p - THRONE; float rc = length(qc); float rt = length(qt); vec2 q = p; float off = abs(p.x - ${f(MID)});
    float inC = step(rc, ${f(CLOISTER.r + BACK)}); float inT = step(rt, ${f(THRONE.r + BACK)}); vec3 lit = vec3(0.0); float shine = 0.6;
    float grit = vn(p * 21.0); float fine = clamp(1.4 - aa * 20.0, 0.0, 1.0);
    if (inC + inT < 0.5) {
      // Long flags, laid with the way.
      vec3 h = hexes(vec2(p.x - ${f(MID)}, p.y * 0.62), 1.7); float luck = h21(h.yz); col = night(p + h.yz * 3.7, luck); float d = h.x;
      col *= 1.0 + 0.22 * within(d - 0.05); col = mix(col, silver(0.3 + 0.4 * vn(p * 1.3)), within(d - 0.011)); relief = smoothstep(0.0, 0.05, d) * 0.012 + luck * 0.004;
    } else {
      // Rings of flags about the middle, each cut to its curve; every sixth metre a narrow ring of moonstone set with moons.
      q = inC > 0.5 ? qc : qt; float r = inC > 0.5 ? rc : rt; float a = atan(q.y, q.x) / 6.2832 + 0.5;
      float six = floor(r / 6.0); float inn = r - six * 6.0; bool band = inn < 1.0 && six > 0.5; float k = band ? 0.0 : floor((inn - 1.0) / 1.25); float wide = band ? 1.0 : 1.25; float at = band ? inn : inn - 1.0 - k * 1.25;
      float mid = six * 6.0 + (band ? 0.5 : 1.0 + (k + 0.5) * 1.25); float n = max(6.0, floor(mid * 6.2832 / (band ? 1.0 : 1.9))); float turn = a * n + 0.5 * mod(k, 2.0); float id = mod(floor(turn), n); float s = (fract(turn) - 0.5) * r * 6.2832 / n;
      float luck = h21(vec2(id, six * 9.0 + k + (band ? 40.0 : 0.0))); float d = min(min(at, wide - at), r * 3.1416 / n - abs(s));
      col = band ? moonstone(q, luck) * 0.86 : night(q + luck * 9.0, luck); if (band) { float m = moonShape(vec2(s, at - 0.5), 0.3, 0.92); col = mix(col, rgb(30.0, 24.0, 52.0), within(m)); shine = 0.3; }
      float joint = band ? min(at, wide - at) : d; col *= 1.0 + 0.2 * within(d - 0.05); col = mix(col, silver(0.3 + 0.5 * vn(q * 1.3)), within(joint - (band ? 0.045 : 0.011))); relief = smoothstep(0.0, 0.05, d) * 0.012;
    }
    // The way: moonstone bound in silver. A moon lies in it every four metres, and there is less of it each time.
    float way = max(off - 1.42, max(${f(V.way.z0 + 1)} - p.y, 6.9 - rc)); 
    if (way < 0.0) {
      float al = fract(p.y / 4.0) * 4.0 - 2.0; float luck = h21(vec2(floor(p.y), 5.0)); float j = min(fract(p.y), 1.0 - fract(p.y)); vec3 c = moonstone(p, luck); c = mix(c, rgb(70.0, 64.0, 104.0), within(j - 0.012));
      c *= 1.0 - 0.18 * smoothstep(0.55, 0.0, off) * vn(p * vec2(2.0, 0.8)); vec2 m = vec2(p.x - ${f(MID)}, al); float ring = length(m) - 0.74;
      float age = clamp((p.y - ${f(V.way.z0)}) / ${f(D - V.way.z0 - 14)}, 0.0, 1.0); float w_ = sqrt(max(0.62 * 0.62 - m.y * m.y, 0.0)); float full = within(length(m) - 0.62); float shone = within((1.0 - 2.0 * age) * w_ - m.x) * full;
      c = mix(c, silver(0.7 + m.y * 0.5), within(abs(ring) - 0.045)); c = mix(c, rgb(22.0, 17.0, 40.0), within(ring + 0.045)); c = mix(c, rgb(216.0, 212.0, 238.0) * (0.86 + 0.16 * vn(m * 6.0)), shone); lit += vec3(0.2, 0.2, 0.34) * shone;
      col = mix(col, c, within(way)); shine = 0.35;
    }
    col = mix(col, silver(0.75), within(abs(way + 0.08) - 0.03) + within(abs(way - 0.03) - 0.05));
    if (inT > 0.5) {
      // The black sun the Prince stands on: its disc, the ring of fire about it, rays let into the floor.
      float a = atan(qt.y, qt.x); float flick = vn(vec2(a * 5.0, rt * 1.6 - uTime * 0.7)) * 0.6 + vn(vec2(a * 13.0, rt * 3.0 - uTime * 1.3)) * 0.4;
      float long_ = ray(a, rt, 16.0, 0.0); float rays = within(max(abs(long_) - 0.42 * smoothstep(8.6, 4.4, rt), 4.2 - rt)); float thin = within(max(abs(ray(a, rt, 16.0, 0.5)) - 0.16 * smoothstep(7.2, 4.4, rt), 4.2 - rt));
      col = mix(col, long_ > 0.0 ? rgb(150.0, 146.0, 182.0) : rgb(92.0, 86.0, 124.0), rays); col = mix(col, rgb(88.0, 44.0, 150.0), thin);
      float disc = within(rt - 3.0); float fire = within(rt - 4.2) * (1.0 - disc); col = mix(col, rgb(9.0, 7.0, 15.0), disc); col = mix(col, rgb(34.0, 12.0, 70.0), fire);
      float hot = smoothstep(4.3, 2.9, rt + (flick - 0.5) * 1.5); lit += fire * (vec3(0.17, 0.025, 0.6) * (0.06 + hot * hot * 1.1) + vec3(0.22, 0.12, 0.26) * smoothstep(0.86, 1.0, hot)) * 0.34; lit += vec3(0.09, 0.02, 0.26) * smoothstep(1.4, 0.0, abs(rt - 3.6)) * (0.4 + 0.4 * flick) * 0.5;
      shine = mix(shine, 0.12, disc);
      // The line he does not leave: a girdle of thorns and moons, alight along its edges.
      float g = rt - ${f(V.ring.r)}; float gird = within(abs(g) - 0.62); if (gird > 0.0) {
        float n = 72.0; float t = fract(a / 6.2832 * n) - 0.5; float s = t * rt * 6.2832 / n; float odd = step(0.5, fract(floor(a / 6.2832 * n) * 0.5));
        vec3 c = rgb(26.0, 18.0, 48.0); float shape = odd > 0.5 ? moonShape(vec2(s, g), 0.33, 0.9) : abs(s) * 1.7 + abs(g) - 0.36; c = mix(c, silver(0.55 - g), within(shape)); c = mix(c, silver(0.7), within(abs(abs(g) - 0.55) - 0.035)); col = mix(col, c, gird);
        lit += vec3(0.42, 0.14, 1.0) * within(abs(abs(g) - 0.47) - 0.022) * (0.5 + 0.3 * sin(uTime * 0.8 + a * 6.0)); }
    }
    // A plain dark margin along the walls inside a thread of silver, and the damp that comes in under them.
    float hem = max(0.82 - edge, 0.0); if (way > 0.12) { col = mix(col, night(p, 0.2) * 0.8, within(edge - 0.82)); col = mix(col, silver(0.6), within(abs(edge - 0.82) - 0.022) + within(abs(edge - 0.7) - 0.01)); }
    float seep = smoothstep(0.56, 0.7, vn(p * 0.4 + 9.0) * 0.6 + vn(p * 1.7) * 0.25 + smoothstep(2.4, 0.2, edge) * 0.26); col *= 1.0 - seep * 0.28; col = mix(col, rgb(140.0, 140.0, 166.0), within(abs(seep - 0.35) - 0.05) * 0.16 * grit); shine += seep * 0.5;
    col *= 0.97 + 0.06 * (grit - 0.5) * fine; col *= mix(0.55, 1.0, smoothstep(-0.1, 0.9, edge)); relief *= 1.0 - seep * 0.6;
    vec3 lamp = lampOn(p); glow = lin(col) * lamp * 0.95 + lit + lamp * shine * 0.012 * (0.5 + vn(p * 0.6)) + vec3(0.012, 0.022, 0.05) * shine * vn(p * 0.23 + vec2(uTime * 0.03, 0.0));
  } else {
    // The sea bed over the halls: black rock, silt in its hollows, weed on it.
    float lump = vn(p * 1.3); float ragged = vn(p * 3.7 + 3.0) * 0.6 + vn(p * 9.0) * 0.4; vec2 pl = plates(p * 0.55 + (vec2(vn(p * 0.9), vn(p * 0.9 + 5.0)) - 0.5) * 0.9); float gap = smoothstep(0.0, 0.12, pl.x);
    col = mix(rgb(34.0, 31.0, 50.0), rgb(66.0, 60.0, 90.0), pl.y * 0.6 + lump * 0.4) * (0.72 + 0.4 * ragged) * mix(0.55, 1.0, gap); relief = gap * 0.05 + ragged * 0.04;
    float flat_ = smoothstep(0.86, 0.97, up); col = mix(col, rgb(88.0, 90.0, 108.0) * (0.85 + 0.2 * ragged), flat_ * smoothstep(0.45, 0.62, vn(p * 0.35 + 21.0)) * 0.7);
    float rm; vec3 weed = mossOf(p, 1.0, rm) * vec3(0.32, 0.44, 0.66); float grown = smoothstep(0.55, 0.68, vn(p * 0.5 + 60.0) + (ragged - 0.5) * 0.4); col = mix(col, weed, grown * 0.8); relief = mix(relief, rm, grown);
    glow = lin(col) * vec3(0.12, 0.2, 0.4) * (0.6 + web(p, uTime));
  }`;

const WALLS = () => `
  vec2 n = side.xz; vec2 ins = p + n * 0.4; float tall = side.y; float y = w.y - ${f(FLOOR)}; vec2 qc = ins - CLOISTER; vec2 qt = ins - THRONE; bool inC = length(qc) < ${f(CLOISTER.r + BACK)} && abs(ins.x - ${f(MID)}) > ${f(V.way.half)}; bool inT = length(qt) < ${f(THRONE.r + BACK)} && p.y > ${f(V.dais.z0 + 0.5)};
  float grit = vn(vec2(p.x + p.y, w.y) * 17.0); float u = abs(n.x) > 0.7 ? p.y : p.x; float x = 9.0; float bay = 9.0;
  if (inC || inT) { vec2 q = inC ? qc : qt; float R = inC ? ${f(CLOISTER.r + BACK)} : ${f(THRONE.r + BACK)}; float m = inC ? 20.0 : 28.0; float t = atan(q.y, q.x) / 6.2832 * m; bay = 6.2832 * R / m; x = (fract(t) - 0.5) * bay; u = t * bay; }
  vec3 lit = vec3(0.0); float shine = 0.4;
  if (bed > 1.5) { col = silver(0.42 + 0.3 * vn(vec2(u * 2.0, y * 5.0)) + up * 0.35) * (0.9 + 0.1 * grit); shine = 0.2; }
  else {
    // Courses a stride high, ground so true that the joints are only a line of light.
    float row = floor((y - 1.14) / 0.98); float a = u / 2.3 + 0.5 * mod(row, 2.0) + h21(vec2(row, 7.0)) * 0.2; float luck = h21(vec2(floor(a), row + 3.0)); vec2 e = vec2(fract(a) * 2.3, fract((y - 1.14) / 0.98) * 0.98); float d = min(min(e.x, 2.3 - e.x), min(e.y, 0.98 - e.y));
    if (bed > 0.5) { d = min(e.x, 2.3 - e.x); luck = 0.75; }
    col = night(vec2(u, y) + luck * 13.0, luck) * 1.08; col *= 1.0 + 0.3 * within(d - 0.05) * (0.4 + step(e.y, 0.49) * -0.2 + 0.6 * step(0.49, e.y)); col = mix(col, rgb(13.0, 10.0, 22.0), within(d - 0.012)); relief = smoothstep(0.0, 0.06, d) * 0.03;
    if (bed < 0.5 && bay < 8.0) {
      // Tall windows in the round halls, leaded, the sea behind them, a moon in the head of each.
      float spring = tall - 5.7; float foot = 2.1; float t = (y - spring) / 2.3; float half_ = y < spring ? 1.06 : 1.06 * (1.0 - min(t * t, 1.0) * 0.9) * sqrt(max(0.0, 1.0 - t * 0.55)); float o = t > 1.0 ? abs(x) + (t - 1.0) * 2.3 : max(abs(x) - half_, foot - y);
      float frame = within(o - 0.44) * (1.0 - within(o - 0.12)); col = mix(col, night(vec2(u, y), fract(floor(y / 0.6) * 0.37)) * 1.5, frame); col = mix(col, rgb(13.0, 10.0, 22.0), within(abs(o - 0.44) - 0.012)); col = mix(col, silver(0.8 - o * 4.0), within(abs(o - 0.06) - 0.07)); relief += smoothstep(0.5, 0.4, o) * 0.05 - smoothstep(0.0, -0.05, o) * 0.12;
      float open_ = within(o + 0.01);
      if (open_ > 0.0) {
        vec2 q = vec2(x + y * 0.62, x - y * 0.62) / 0.56; vec2 id = floor(q); vec2 c = abs(fract(q) - 0.5); float lead = min(0.5 - max(c.x, c.y), 1.0) * 0.45; float pick = h21(id + floor(u / bay) * 3.0); float hy = clamp((y - foot) / (tall - 5.5), 0.0, 1.0);
        vec3 pane = mix(vec3(0.02, 0.035, 0.18), vec3(0.05, 0.22, 0.42), hy * 0.8 + 0.4 * (pick - 0.5)); pane = mix(pane, vec3(0.15, 0.04, 0.36), step(0.78, pick)); pane *= 0.75 + 0.35 * pick + 0.5 * web(vec2(u, y) * 0.6 + vec2(0.0, uTime * 0.12), uTime * 0.7) * hy;
        vec2 mq = vec2(x, y - spring - 0.1); float disc = length(mq) - 0.56; pane = mix(pane, vec3(0.025, 0.012, 0.07), within(disc)); float crescent_ = moonShape(mq, 0.46, 0.88); pane = mix(pane, vec3(0.62, 0.6, 0.86), within(crescent_)); lead = disc < 0.03 ? abs(disc) : lead;
        lead = min(lead, disc < 0.0 ? 9.0 : abs(x)); float bar = within(lead - 0.022); col = mix(col, rgb(12.0, 10.0, 20.0), open_); lit += pane * (1.0 - bar) * open_ * (0.5 + 0.5 * smoothstep(0.0, 0.2, -o)) * 0.8; shine = 0.0; }
      // A thread of silver runs up between two windows, and a thorn springs from it.
      float rib = bay * 0.5 - abs(x); col = mix(col, silver(0.6), within(abs(rib - 0.16) - 0.018) * step(1.3, y)); float ry = fract(y / 1.96) * 1.96; col = mix(col, silver(0.7), within(abs(rib) + abs(ry - 0.98) * 0.34 - 0.13) * step(1.3, y) * step(y, tall - 2.2)); }
  }
  // Damp weeps down from the joints; salt and a little weed where it dries at the foot.
  float run = vn(vec2(u * 1.1, 7.0)) * 0.65 + vn(vec2(u * 4.6, y * 0.25)) * 0.35; float seep = smoothstep(0.64, 0.74, run) * step(lit.x + lit.z, 0.01); col *= 1.0 - seep * 0.3; shine += seep * 0.4;
  float salt = smoothstep(1.7, 0.1, y + (vn(vec2(u * 0.7, 3.0)) - 0.5) * 2.0 + (grit - 0.5) * 0.9); col = mix(col, rgb(118.0, 118.0, 142.0), salt * 0.22 * grit); float rm; vec3 weed = mossOf(vec2(u, y), 1.0, rm) * vec3(0.38, 0.6, 0.72); float grown = smoothstep(0.62, 0.72, salt * 0.7 + vn(vec2(u, y) * 1.4 + 30.0) * 0.45); col = mix(col, weed, grown * 0.75);
  col *= mix(0.6, 1.0, smoothstep(-0.2, 1.6, y)); vec3 lamp = lampOn(ins + n) * mix(1.0, 0.35, smoothstep(2.0, 8.0, y));
  glow = lin(col) * lamp * 0.95 + lit + lamp * shine * 0.012 + lin(col) * vec3(0.3, 0.5, 1.0) * web(vec2(u, y * 1.3), uTime) * smoothstep(2.0, 10.0, y) * 0.5;`;

const sheets = gridSheets(W, D);

/** The court's land: its floors, walls and the rock over them. `lamps` are [{ x, z, r, k, color }] in local cells. Returns the meshes. */
export function buildSunlessLand({ lamps, time }) {
  const PARTS = 5;
  const list = () => Array.from({ length: PARTS }, () => ({ pos: [], nor: [], idx: [], kind: [], bed: [], side: [] }));
  const [ground, walls] = [list(), list()];
  const partOf = (z) => Math.max(0, Math.min(PARTS - 1, Math.floor((z / D) * PARTS)));
  const push = (o, p, n, kind, bed = 0, side = null) => {
    o.pos.push(OX + p[0], p[1], OZ + p[2]);
    o.nor.push(...n);
    o.kind.push(kind);
    if (side) {
      o.bed.push(bed);
      o.side.push(...side);
    }
    return o.pos.length / 3 - 1;
  };
  // The floors are one sheet, drawn only inside the halls.
  for (let k = 0; k < PARTS; k++) {
    const [z0, z1] = [(D * k) / PARTS, (D * (k + 1)) / PARTS + (k === PARTS - 1 ? 1 : 0)];
    const b = [[0, z0], [0, z1], [W, z1], [W, z0]].map(([x, z]) => push(ground[k], [x, FLOOR, z], [0, 1, 0], 0));
    ground[k].idx.push(b[0], b[1], b[2], b[0], b[2], b[3]);
  }
  // Marked out on a grid set half a cell over, so that a wall on a whole metre is crossed cleanly.
  const [nx, nz] = [W + 1, D + 2];
  const S = new Float32Array((nx + 1) * (nz + 1));
  const Y = new Float32Array(S.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, z] = [i - 0.5, j - 0.5];
    const d = wallAt(x, z);
    const back = Math.max(0, Math.min(1, (d - 1.6) / 2.4));
    S[j * (nx + 1) + i] = d;
    Y[j * (nx + 1) + i] = FLOOR - 0.02 + tallAt(x, z) + back * back * (3 - 2 * back) * (1.2 + vnoise(x * 0.3, z * 0.3, 72) * 3 + vnoise(x * 0.9, z * 0.9, 74) * 0.9);
  }
  const slope = (x, z) => {
    const e = 0.06;
    const g = [wallAt(x + e, z) - wallAt(x - e, z), wallAt(x, z + e) - wallAt(x, z - e)];
    const l = Math.hypot(...g) || 1;
    return [g[0] / l, g[1] / l];
  };
  const steep = (i, j) => {
    const at = (a, b) => Y[Math.max(0, Math.min(nz, b)) * (nx + 1) + Math.max(0, Math.min(nx, a))];
    const n = [at(i - 1, j) - at(i + 1, j), 2, at(i, j - 1) - at(i, j + 1)];
    const l = Math.hypot(...n);
    return n.map((v) => v / l);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const C = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => ({ x: a - 0.5, z: b - 0.5, s: S[b * (nx + 1) + a], y: Y[b * (nx + 1) + a], i: a, j: b }));
    if (C.every((c) => c.s < 0)) continue;
    // The rock over this cell: what of it lies behind the wall.
    const poly = [];
    let [from, to] = [null, null];
    C.forEach((a, k) => {
      const b = C[(k + 1) % 4];
      if (a.s >= 0) poly.push([[a.x, a.y, a.z], steep(a.i, a.j)]);
      if (a.s >= 0 === b.s >= 0) return;
      const t = a.s / (a.s - b.s);
      const p = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
      poly.push([[p[0], FLOOR + tallAt(...p) - 0.02, p[1]], [0, 1, 0]]);
      if (a.s < 0) to = p;
      else from = p;
    });
    const o = ground[partOf(j)];
    const base = poly.map(([p, n]) => push(o, p, n, 1));
    for (let k = 1; k + 1 < base.length; k++) o.idx.push(base[0], base[k], base[k + 1]);
    if (!from) continue;
    // The wall along the line that crosses it, in its mouldings.
    const wall = walls[partOf(j)];
    const [A, B] = [from, to].map((p) => ({ p, n: slope(...p).map((v) => -v) }));
    const tall = tallAt((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    const prof = SECTION(tall);
    for (let k = 1; k < prof.length; k++) {
      const [[y0, d0], [y1, d1, kind]] = [prof[k - 1], prof[k]];
      const l = Math.hypot(y1 - y0, d1 - d0);
      const [flat, up] = [(y1 - y0) / l, (d0 - d1) / l];
      const at = (e, y, d) => push(wall, [e.p[0] + e.n[0] * d, FLOOR + y, e.p[1] + e.n[1] * d], [e.n[0] * flat, up, e.n[1] * flat], 0, kind, [e.n[0], tall, e.n[1]]);
      const q = [at(A, y0, d0), at(B, y0, d0), at(B, y1, d1), at(A, y1, d1)];
      wall.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const lampAt = lampField(lamps, W, D);
  const light = sheets.sheetOf(1, (cx, cz, x, z) => [...lampAt(x, z).map((v) => Math.min(1, v / 2)), 1]);
  const uniforms = { uLit: { value: light }, uTime: time };
  const head = `${MOSS_LAND}${HEAD()}`;
  return [
    ...landMeshes(ground, 'sunless-court-ground', landMaterial({ key: 'sunless', ox: OX, oz: OZ, uniforms, head, body: FLOORS() })),
    ...landMeshes(walls, 'sunless-court-walls', landMaterial({ key: 'sunless', walls: true, ox: OX, oz: OZ, uniforms, head, body: WALLS() }), { walls: true }),
  ];
}
