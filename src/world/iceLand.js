import * as THREE from 'three';
import { NOISE_GLSL } from './denCraft.js';
import { bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { segDist, vnoise } from '../data/denPlans.js';
import { ICE_DEN as V } from '../data/iceDen.js';

/**
 * The land of the Frozen Throne: a cave worn through a glacier. Its walls are ice laid down winter on winter, blue where it is
 * clear, white where it holds air, with a line of ash or silt between, and they break in great flat facets; snow hangs over
 * their brows. Underfoot, wind-packed snow lies over blue ice and over frost-split slate. The lake in the hall is ice too, black
 * in its deep middle, bubbles stacked in it where they froze; the crevasses go down to a light nobody has seen the end of.
 * What stands on it is in iceProps.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
/** Rows drawn past the end of the map, so that the entry hall is closed behind the gate. */
const BEHIND = 10;
const DD = D + BEHIND;
const f1 = (v) => v.toFixed(1);
const at2 = (o) => `vec2(${f1(o.x - OX)}, ${f1(o.z - OZ)})`;

/** The glacier's beds: `kind` 0 clear blue ice, 0.33 white ice full of air that stands proud, 0.66 dark ice with silt in it, 1 a line of ash. */
const BEDS = bedPile(24, (k) => {
  const r = (i) => seedHash(0x1ce5, k, i);
  const turn = k % 6;
  const kind = turn === 1 || turn === 4 ? 0.33 : turn === 2 ? 0.66 : turn === 5 ? 1 : 0;
  const t = kind === 0 ? 0.9375 + Math.floor(r(1) * 12) * 0.0625 : kind === 0.33 ? 0.25 + Math.floor(r(1) * 5) * 0.0625 : kind === 0.66 ? 0.375 + Math.floor(r(1) * 5) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.12 + r(3) * 0.1 : kind === 0.33 ? 0.2 + r(3) * 0.08 : kind === 0.66 ? 0.08 + r(3) * 0.05 : 0.02 };
});
const dip = (x, z) => vnoise(x * 0.055, z * 0.055, 84) * 5.2 + (x * 0.5 - z) * 0.035;
/** Snow blown over the brow until it hangs. */
const BROW = [[0.46, 0.1, -0.5], [0.32, 0.27, -0.2], [0.12, 0.35, 0.6], [0, 0.2, 2.2]];

const LAY = 4;
const LIT = 2;
/** The farthest the first sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, DD);

const HEAD = `
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  mat2 turned(float a){ float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }
  /** Metres (times per) to the nearest line between scattered points, true right up to where three of them meet. */
  float splits(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; vec2 va = vec2(0.0); vec2 vb = vec2(9.0);
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = c + 0.12 + 0.76 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; vb = va; a = d; va = o; } else if (d < b) { b = d; vb = o; } }
    return (b - a) * 0.5 / max(length(vb - va), 0.05); }
  /** A crack in clear ice: the line itself (x), and the white sheet of it that leans away under the surface (y). */
  vec2 fault(vec2 p, float per, float seed){ vec2 s = p + (vec2(vn(p * 0.9 + seed), vn(p * 0.9 + 7.0 + seed)) - 0.5) * 0.9 + (vec2(vn(p * 4.3), vn(p * 4.3 + 5.0)) - 0.5) * 0.12;
    float d = splits(s * per + seed) / per; float here = smoothstep(0.24, 0.5, vn(p * 0.4 + 30.0 + seed));
    return vec2(within(d - 0.007 - 0.02 * here * vn(p * 3.0 + seed)) * mix(0.35, 1.0, here), smoothstep(0.34, 0.0, d) * vn(vec2(d * 9.0, vn(p * 5.0) * 4.0) + p * 1.7) * here); }
  /** Air frozen in as it rose: flat white rounds, one over another. */
  float air(vec2 p, float rare){ float on = 0.0;
    for (int k = 0; k < 2; k++) { vec2 g = p * (k == 0 ? 1.5 : 3.4) + float(k) * 9.0; vec2 id = floor(g); vec2 o = fract(g) - 0.5 - (vec2(h21(id + 1.0), h21(id + 6.0)) - 0.5) * 0.5; float luck = h21(id + 9.0); if (luck < rare) continue;
      float r = 0.08 + 0.2 * h21(id + 3.0); for (int j = 0; j < 3; j++) { float jj = float(j); float d = length(o + vec2(0.05, 0.075) * jj * (h21(id + 12.0) - 0.2)) - r * (1.0 - jj * 0.24); on = max(on, smoothstep(0.0, -0.06, d) * (0.34 + 0.22 * jj) + smoothstep(0.03, 0.0, abs(d)) * 0.5); } }
    return on; }
  /** Snow the wind has worked over: long low ridges, cut under on one side; glints in it close to. */
  vec3 snowOf(vec2 p, float grit, float fine, out float rise){ vec2 q = turned(0.5 + (vn(p * 0.07) - 0.5) * 1.2) * p; q.x += (vn(q * vec2(0.4, 1.6)) - 0.5) * 1.6;
    float a = vn(q * vec2(0.55, 2.3)); float b = vn(q * vec2(1.6, 6.4) + 8.0); float ridge = smoothstep(0.3, 0.62, a) * 0.7 + smoothstep(0.35, 0.7, b) * 0.3;
    rise = ridge * 0.05 + vn(p * 0.6) * 0.1 + grit * 0.004;
    vec3 c = mix(rgb(178.0, 203.0, 232.0), rgb(236.0, 243.0, 252.0), ridge * 0.45 + 0.35 * vn(p * 0.23 + 4.0) + 0.3 * vn(p * 1.1 + 4.0)); c *= 1.0 + (grit - 0.5) * 0.08 * fine;
    vec2 id = floor(p * 17.0); return c + step(0.972, h21(id)) * smoothstep(0.35, 0.0, length(fract(p * 17.0) - 0.5)) * 0.5 * fine; }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = lampOn(p); float edge = lay.x * ${f1(FAR)}; float rift = lay.z * ${f1(FAR)}; float low = 1.0 - step(0.5, top);
  float mid = vn(p * 0.33 + 21.0); float ragged = vn(p * 2.1 + 3.0) * 0.6 + vn(p * 6.7) * 0.4; float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 18.0) * 0.5 + vn(p * 39.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0);
  float trod = smoothstep(0.2, 0.8, lay.y + (ragged - 0.5) * 0.4 + (mid - 0.5) * 0.4) * low; vec3 lit = vec3(0.0);
  // The ice of the floor: clear and blue, healed cracks running through it, air in it.
  vec2 fa = fault(p, 0.4, 0.0); vec2 hair = plates(p * 1.7 + vec2(vn(p), vn(p + 4.0)) * 0.7); float murk = vn(p * 0.55 + 60.0) * 0.6 + vn(p * 1.7 + 8.0) * 0.4;
  col = mix(rgb(64.0, 138.0, 192.0), rgb(142.0, 204.0, 234.0), smoothstep(0.25, 0.75, murk)); col = mix(col, rgb(206.0, 232.0, 246.0), fa.y * 0.5 + air(p, 0.8) * 0.5);
  col = mix(col, rgb(232.0, 246.0, 253.0), max(fa.x * 0.85, within(hair.x - 0.012) * step(0.5, vn(p * 0.9 + 14.0)) * 0.35)); relief = -fa.x * 0.012 + lump * 0.02 + mid * 0.05; wet = 0.35;
  // Slate where the ice has worn through: split into flags, frost in the joints and dusted over it.
  float bare = smoothstep(0.6, 0.66, vn(p * 0.17 + 75.0) * 0.7 + vn(p * 0.55 + 2.0) * 0.3 + (ragged - 0.5) * 0.16) * low;
  if (bare > 0.0) { vec2 q = p + (vec2(vn(p * 1.1), vn(p * 1.1 + 6.0)) - 0.5) * 0.5; vec2 fl = plates(q * vec2(0.95, 1.2)); vec2 g = turned(fl.y * 40.0) * p; float split = vn(vec2(g.x * 0.8, g.y * 6.0) + fl.y * 90.0); float st = smoothstep(0.46, 0.5, split) * 0.5 + smoothstep(0.66, 0.7, split) * 0.5;
    vec3 stone = mix(rgb(70.0, 82.0, 104.0), rgb(108.0, 122.0, 144.0), fl.y) * (0.82 + 0.2 * st + 0.14 * (grit - 0.5) * fine); float dust = smoothstep(0.5, 0.78, vn(p * 1.3 + 33.0) * 0.6 + grit * 0.4); stone = mix(stone, rgb(196.0, 214.0, 232.0), dust * 0.55);
    stone = mix(rgb(214.0, 230.0, 244.0), stone, smoothstep(0.03, 0.09, fl.x + (ragged - 0.5) * 0.05)); col = mix(col, stone, bare); relief = mix(relief, st * 0.03 + smoothstep(0.02, 0.14, fl.x) * 0.05 + 0.03, bare); wet *= 1.0 - bare; }
  // The lake: black ice, light in it, a shore of rime.
  float r = length(p - ${at2(V.lake)}); float shore = r - ${f1(V.lake.r)} - (vn(p * 0.5 + 3.0) - 0.5) * 1.1 - (vn(p * 1.9) - 0.5) * 0.4; float lake = smoothstep(0.1, -0.1, shore) * low;
  if (lake > 0.0) { float t = smoothstep(0.0, -6.0, shore); vec2 fb = fault(p + 40.0, 0.24, 5.0); vec2 net = plates(p * 0.95 + vec2(vn(p * 0.8), vn(p * 0.8 + 4.0)) * 1.1);
    float veil = max(sin(dot(p, vec2(0.75, 0.34)) + vn(p * 0.42) * 3.0 + 0.22 * uTime), 0.0); veil *= veil * veil;
    vec3 c = mix(rgb(52.0, 148.0, 206.0), rgb(6.0, 34.0, 84.0), clamp(t * 1.25, 0.0, 1.0) * (0.8 + 0.3 * murk)); c = mix(c, rgb(150.0, 212.0, 240.0), air(p * 0.8 + 3.0, 0.62) * (0.75 - 0.35 * t));
    c = mix(c, rgb(176.0, 222.0, 244.0), max(fa.y, fb.y) * 0.5); c = mix(c, rgb(238.0, 250.0, 255.0), max(max(fa.x * 0.7, fb.x), within(net.x - 0.014) * 0.3 * step(0.35, vn(p * 0.5 + 50.0))));
    lit += vec3(0.01, 0.2, 0.3) * veil * 0.5 * (0.3 + t) + vec3(0.03, 0.16, 0.3) * t * 0.35;
    col = mix(col, c, lake); relief = mix(relief, -fb.x * 0.01, lake); wet = mix(wet, 1.0, lake); bare *= 1.0 - lake;
    float rime = smoothstep(-0.8, 0.0, shore + (ragged - 0.5) * 0.9); col = mix(col, rgb(222.0, 238.0, 250.0), rime * lake * 0.8); lit *= 1.0 - rime; }
  // Before the throne a ring is cut into the ice of the dais and filled with cold light.
  vec2 dv = (p - ${at2(V.throne)}) * vec2(1.0, 1.3); float ring = length(dv) - 6.6; float dais = smoothstep(0.5, 0.4, ring) * low;
  if (dais > 0.0) { float a = atan(dv.y, dv.x); float mark = 0.0; float u = fract(a * 9.0 / 3.14159) - 0.5; float across = ring + 0.36;
    float cut_ = max(within(abs(ring) - 0.03), within(abs(ring + 0.72) - 0.03)); float rune = max(within(abs(abs(u * 2.4) + abs(across) * 1.6 - 0.34) - 0.055), within(max(abs(abs(u) - 0.42) - 0.012, abs(across) - 0.2)));
    mark = max(cut_, rune) * smoothstep(0.24, 0.36, vn(p * 1.4 + 9.0)); col = mix(col, rgb(26.0, 84.0, 140.0), smoothstep(0.06, 0.0, abs(ring + 0.36) - 0.4) * 0.6 * dais); col = mix(col, rgb(130.0, 226.0, 255.0), mark); lit += vec3(0.05, 0.42, 0.75) * mark * (0.8 + 0.2 * sin(uTime * 0.8 + a * 3.0)); relief -= mark * 0.02; bare *= 1.0 - dais; }
  // Snow: in drifts against the walls, in the lee of things, blown off the middle of the way and off the lake.
  float rs; vec3 snow = snowOf(p, grit, fine, rs); float lies = 0.425 + (vn(p * 0.16 + 5.0) - 0.5) * 0.95 + (vn(p * 0.5 + 12.0) - 0.5) * 0.35 + (ragged - 0.5) * 0.12 + smoothstep(1.5, 0.1, edge) * 0.4 - trod * 0.12 - lake * (0.36 - 0.2 * smoothstep(-1.6, 0.0, shore)) + smoothstep(1.6, 0.2, abs(shore - 0.4)) * low * 0.2 - dais * 0.5 - smoothstep(0.9, 0.0, rift) * 0.1;
  if (top > 0.5) lies = 0.66 + (vn(p * 0.4 + 5.0) - 0.5) * 0.5 + (ragged - 0.5) * 0.12;
  float deep = smoothstep(0.52, 0.72, lies); float over = smoothstep(0.5, 0.535, lies); float film = smoothstep(0.4, 0.5, lies) * (0.35 + 0.65 * smoothstep(0.35, 0.6, grit * 0.6 + lump * 0.4));
  col = mix(col, rgb(208.0, 226.0, 243.0), film * 0.55); col = mix(col, snow, over); relief = mix(relief, rs + 0.05 + deep * 0.06, over); wet *= 1.0 - max(film * 0.6, over); lit *= 1.0 - over;
  // (Its edge throws a thin blue shadow on the ice.)
  col *= 1.0 - (within(abs(lies - 0.492) - 0.012) * 0.16) * low;
  { // The packs have been this way: paws in the snow, whole lines of them going one way.
    vec2 c = p * 1.25; vec2 id = floor(c); float luck = h21(id + 51.0); vec2 s = (fract(c) - 0.5 - (vec2(h21(id + 4.0), h21(id + 8.0)) - 0.5) * 0.4) / 1.25; s = turned(vn((id + 0.5) * 0.11 + 6.0) * 9.0) * s;
    float pad = length((s - vec2(0.0, -0.03)) * vec2(1.0, 1.25)) - 0.055; for (int k = 0; k < 4; k++) { float t = float(k) - 1.5; pad = min(pad, length((s - vec2(t * 0.05, 0.075 - abs(t) * 0.02)) * vec2(1.25, 1.0)) - 0.026); }
    float paw = within(pad) * step(0.62, luck) * over * low * smoothstep(0.35, 0.6, vn(p * 0.21 + 44.0)); col = mix(col, rgb(150.0, 182.0, 218.0), paw * 0.8); relief -= paw * 0.045; }
  // Powder running over the ice in the draught.
  float snake = smoothstep(0.62, 0.95, vn(vec2(p.y * 0.17 + uTime * 0.55, p.x * 3.1 + vn(p * 0.35 + uTime * 0.08) * 3.0)) * (0.6 + 0.7 * vn(p * 0.2 + 3.0 + uTime * 0.05))) * low; col = mix(col, rgb(224.0, 238.0, 250.0), snake * (1.0 - over) * 0.4);
  // The lip of a crevasse: ice again, blue from the light that comes up it.
  float brink = smoothstep(0.7, 0.0, rift + (ragged - 0.5) * 0.5) * low; col = mix(col, rgb(112.0, 190.0, 236.0), brink * 0.55); lit += vec3(0.01, 0.13, 0.32) * smoothstep(1.6, 0.0, rift) * low * 0.8;
  col *= mix(0.72, 1.0, smoothstep(0.0, 1.3, low > 0.5 ? edge : lay.w * ${f1(FAR)}));
  float well = smoothstep(9.0, 0.5, r) * low; float mist = vn(p * 0.16 + vec2(uTime * 0.03, uTime * 0.021)) * vn(p * 0.4 - vec2(uTime * 0.05, 0.0));
  glow = lin(col) * (lamp * 0.55 + vec3(0.5, 0.62, 0.72) * well * 0.55) + lit + vec3(0.05, 0.09, 0.14) * smoothstep(0.25, 0.6, mist) * 0.3 * low;`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool white_ = b.w > 0.16 && b.w < 0.5; bool dark = b.w > 0.5 && b.w < 0.8; bool ash = b.w > 0.8;
  float along_ = w.x * 0.8 + w.z * 0.6; float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float foot = w.y - ${f1(FLOOR)}; vec3 lit = vec3(0.0);
  // It breaks in great flat facets, whatever the beds do: each leans its own way and has its own depth of blue.
  vec2 fp = vec2(along_ * 0.62, w.y * 0.5) + (vec2(n3(w * 0.8), n3(w * 0.8 + 9.0)) - 0.5) * 0.7; vec2 fc = plates(fp); float ta = fc.y * 40.0; float lean = dot(vec2(along_, w.y), vec2(cos(ta), sin(ta)));
  vec2 chip = plates(fp * 2.7 + fc.y * 30.0); float edge = fc.x / 0.55;
  col = mix(rgb(38.0, 112.0, 176.0), rgb(112.0, 186.0, 226.0), fc.y * 0.75 + (lump - 0.5) * 0.35 + (b.z - 0.5) * 0.2); col *= 0.94 + 0.12 * chip.y; relief = lean * (0.05 + 0.07 * fract(fc.y * 13.0)) + smoothstep(0.0, 0.1, chip.x) * 0.012;
  if (white_) { float leaf = fract((inn + vn(vec2(along_ * 0.7, b.x)) * 0.08) * 9.0); col = mix(col, mix(rgb(178.0, 214.0, 236.0), rgb(226.0, 241.0, 250.0), b.z * 0.5 + lump * 0.5) * (1.0 - 0.05 * step(0.7, leaf) * fine), 0.82); relief += lump * 0.03; }
  else if (dark) { float silt = n3(w * vec3(3.0, 11.0, 3.0)); col = mix(rgb(24.0, 74.0, 122.0), rgb(64.0, 118.0, 158.0), silt) * (0.92 + 0.1 * chip.y); }
  else if (ash) { col = mix(rgb(58.0, 74.0, 96.0), rgb(98.0, 126.0, 152.0), lump); relief -= 0.02; }
  else { // Clear: you see into it. Bubbles in strings, a healed crack or two.
    float strings = smoothstep(0.62, 0.8, vn(vec2(along_ * 5.0, w.y * 0.7 + b.z * 8.0))) * smoothstep(0.45, 0.7, vn(vec2(along_ * 0.6, w.y * 0.6 + 4.0))); vec2 g = vec2(along_ * 9.0, w.y * 7.0); vec2 o = fract(g) - 0.5; float bead = smoothstep(0.2, 0.08, length(o) * (0.7 + h21(floor(g)))) * strings * fine; col = mix(col, rgb(214.0, 240.0, 252.0), bead * 0.7);
    float into = smoothstep(0.0, 0.5, inn / tall); col *= 0.86 + 0.2 * into; }
  // Edges of the facets, white where they are bruised; a cold gleam along one side of each.
  col = mix(col, rgb(206.0, 234.0, 249.0), (within(edge * 0.55 - 0.02 - 0.03 * lump) * 0.75 + smoothstep(0.16, 0.0, edge) * 0.22) * mix(0.5, 1.0, vn(fp * 1.3 + 7.0)));
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - under_ * 0.3; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.14;
  // Meltwater has run down it and frozen: ropes of it, under the brow above all.
  float rope = vn(vec2(along_ * 2.3, 3.0)); float reach = 0.6 + 3.4 * vn(vec2(along_ * 0.45, 17.0)); float run = smoothstep(0.5, 0.62, rope) * smoothstep(reach, reach * 0.5, side.x + (vn(vec2(along_ * 6.0, 1.0)) - 0.5) * 1.2);
  float round_ = smoothstep(0.5, 0.9, rope); col = mix(col, mix(rgb(150.0, 206.0, 236.0), rgb(236.0, 248.0, 254.0), round_ * 0.8 + 0.3 * vn(vec2(along_ * 9.0, w.y * 0.5)) - 0.1), run * 0.85); relief = mix(relief, relief * 0.3 + round_ * 0.14, run);
  wet = 0.55 * (white_ ? 0.4 : 1.0);
  // Snow: on every ledge, hanging at the brow, drifted up against the foot.
  float shelf = smoothstep(0.22, 0.42, up + (lump - 0.5) * 0.2); float hangs = 0.24 + 0.5 * vn(vec2(along_ * 0.7, 2.0)) + 0.22 * vn(vec2(along_ * 3.1, 5.0)); shelf = max(shelf, within(side.x - hangs)); shelf = max(shelf, smoothstep(0.12, -0.05, foot - 0.1 - 0.75 * vn(vec2(along_ * 0.6, 8.0)) * vn(vec2(along_ * 1.9, 3.0))) * step(-0.4, foot));
  vec3 snow = mix(rgb(186.0, 210.0, 236.0), rgb(238.0, 245.0, 253.0), 0.3 + lump * 0.5 + 0.3 * up) * (1.0 + (grit - 0.5) * 0.07 * fine); col = mix(col, snow, shelf); relief = mix(relief, lump * 0.05 + 0.03, shelf); wet *= 1.0 - shelf;
  // Down a crevasse the ice goes from blue to black, and then there is light.
  float fall = smoothstep(-0.3, -5.0, foot); col = mix(col, rgb(14.0, 62.0, 122.0), fall * 0.85); lit += mix(vec3(0.0, 0.09, 0.26), vec3(0.1, 0.62, 1.1), smoothstep(-6.0, -10.5, foot)) * smoothstep(-2.0, -8.5, foot) * (0.6 + 0.4 * n3(w * vec3(0.7, 0.4, 0.7) + vec3(0.0, uTime * 0.12, 0.0)));
  col *= mix(0.78, 1.0, smoothstep(0.0, 2.2, abs(foot))) * mix(1.0, 0.86, smoothstep(7.0, 17.0, foot));
  vec3 lamp = lampOn(p) * mix(1.0, 0.4, smoothstep(2.0, 8.0, foot)); // Lit ice glows a little way into itself.
  glow = lin(col) * lamp * 0.6 + lamp * vec3(0.01, 0.05, 0.08) * (1.0 - shelf) * smoothstep(0.0, 0.5, edge) + lit;`;

/** The den's land. `H` is its heights, `open` and `deep` its plan, `lampAt(x, z)` the light that falls on it (local cells). Returns its meshes. */
export function buildIceLand({ H, open, deep, lampAt, time }) {
  // Ice shuts the hall behind the gate.
  const land = new Float32Array(W * DD);
  land.set(H);
  for (let z = D; z < DD; z++) for (let x = 0; x < W; x++) land[z * W + x] = V.wall + Math.min(2.6, (z - D) * 0.55) + vnoise(x * 0.3, z * 0.3, 23) * 1.4;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < DD ? z * W + x : -1);
  const seen = new Uint8Array(W * DD);
  for (let z = 0; z < DD; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (open[i]) {
      seen[i] = 2;
      continue;
    }
    let near = Math.hypot(x + 0.5 - V.hall.x + OX, z + 0.5 - V.hall.z + OZ) < V.hall.r + 16 && z < V.hall.z - OZ + 8;
    for (let j = -8; j <= 8 && !near; j++) for (let k = -8; k <= 8 && !near; k++) {
      const c = cell(x + k, z + j);
      near = c >= 0 && open[c] === 1;
    }
    seen[i] = near ? 1 : 0;
  }
  const skin = easedLand({ H: land, W, D: DD, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: BEDS.bedAt, inTurn: BEDS.inTurn, dip, parts: 5, lip: 0.46, brow: BROW });
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  const rift = nearest(FAR, (x, z) => cell(x, z) >= 0 && deep[cell(x, z)] === 1);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : land[cell(x, z)] > own + 1.001));
  const wayDist = (x, z) => {
    let d = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) d = Math.min(d, segDist(x, z, ...V.path[k], ...V.path[k + 1]));
    return d;
  };
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (!seen[i]) return [1, 0, 1, 1];
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, ramp(3.4, 0.6, wayDist(x, z) + (vnoise(x * 0.36, z * 0.36, 85) - 0.5) * 3), rift(cx, cz, x, z) / FAR, 1];
    own = land[i];
    return [1, 0, 1, higher(cx, cz, x, z) / FAR];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, Math.min(z, D - 0.01)).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: BEDS.sheet() }, uTime: time };
  const groundMat = landMaterial({ key: 'ice', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'ice', walls: true, ox: OX, oz: OZ, uniforms, head: `${BEDS.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, 'ice-den-ground', groundMat), ...landMeshes(skin.cliff, 'ice-den-walls', wallMat, { walls: true })];
}

/** What lies at the bottom of the crevasses: light with mist turning in it, a long way down. `cells` are the ones that fall away. */
export function buildIceAbyss(cells, y, time) {
  const pos = [];
  const idx = [];
  for (const i of cells) {
    const [x, z, k] = [OX + (i % W), OZ + Math.floor(i / W), pos.length / 3];
    pos.push(x - 0.5, y, z - 0.5, x + 1.5, y, z - 0.5, x + 1.5, y, z + 1.5, x - 0.5, y, z + 1.5);
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vP; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vP + vec2(vn(vP * 0.5 + uTime * 0.07), vn(vP * 0.5 + 9.0 - uTime * 0.05)) * 1.6;
        float a = vn(p * 0.55 + vec2(uTime * 0.05, 0.0)) * 0.65 + vn(p * 1.4 - vec2(0.0, uTime * 0.08)) * 0.35;
        vec3 c = mix(vec3(0.004, 0.05, 0.17), vec3(0.05, 0.42, 0.95), smoothstep(0.3, 0.75, a));
        gl_FragColor = vec4(c + vec3(0.1, 0.3, 0.3) * smoothstep(0.7, 0.9, a), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'ice-den-abyss';
  return mesh;
}
