import * as THREE from 'three';
import { NOISE_GLSL } from './denCraft.js';
import { MOSS_LAND, bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { SURFACE_GLSL } from './waterDetail.js';
import { seedHash } from './ambientClock.js';
import { segDist, vnoise } from '../data/denPlans.js';
import { PIRATE_COVE as V, coveGrottoShape } from '../data/pirateCove.js';

/**
 * The land of Blacktide Cove: a tunnel the sea has worn through black rock, its floor scalloped and potholed, with shingle in
 * the hollows and sand blown in drifts; what each camp has trodden into its floor; the beach with its ripples, its tide line
 * and the tracks of the crew; the walls in their beds, slimed and crusted as high as the tide comes; the sea stacks, and the
 * tide itself, running up the sand and back. What stands on it is in coveProps.js, the wreck in coveShip.js.
 */

const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
const TAU = Math.PI * 2;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const ease = (a, b, v) => { const t = ramp(a, b, v); return t * t * (3 - 2 * t); };
const f = (v) => v.toFixed(2);

/** The rock's beds: `kind` 0 massive black stone, 0.33 a grey ledge that stands proud, 0.66 small columns worn back, 1 a seam of quartz. */
const ROCK = bedPile(24, (k) => {
  const r = (i) => seedHash(0xb1ac, k, i);
  const turn = k % 8;
  const kind = turn === 1 || turn === 5 ? 0.33 : turn === 3 ? 0.66 : turn === 6 ? 1 : 0;
  const t = kind === 0 ? 1.125 + Math.floor(r(1) * 14) * 0.0625 : kind === 0.33 ? 0.3125 + Math.floor(r(1) * 5) * 0.0625 : kind === 0.66 ? 0.875 + Math.floor(r(1) * 8) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.12 + r(3) * 0.12 : kind === 0.33 ? 0.27 + r(3) * 0.1 : kind === 0.66 ? 0.04 + r(3) * 0.04 : 0.1 };
});
const dip = (x, z) => vnoise(x * 0.06, z * 0.06, 174) * 3.2 + (x + z * 0.4) * 0.035;
const BROW = [[0.34, 0.12, -0.3], [0.2, 0.27, 0.1], [0.07, 0.25, 0.8], [0, 0.12, 2]];

/** Where the tide stands on the beach, metres down the map at `x`: the same line for the sand and for the water. */
const shoreAt = (x) => V.beachZ + Math.sin(x * 0.17 + 1.1) * 0.8 + Math.sin(x * 0.43 + 2.3) * 0.4;
const SHORE = `
  /** Metres up the beach from the tide's edge: less than 0 in the water. */
  float shoreOf(vec2 p){ return p.y - ${f(V.beachZ)} - sin(p.x * 0.17 + 1.1) * 0.8 - sin(p.x * 0.43 + 2.3) * 0.4; }`;
/** The six stacks that stand out of the shallows (the bow and the mast lie where the last two are marked). */
const STACKS = V.posts.slice(0, 6);
/** How high the floor is drawn: the beach shelves into the shallows. */
const bedY = (x, z) => (z > 84 ? FLOOR : FLOOR + 0.005 - 0.145 * ease(0.7, -2.6, z - shoreAt(x))) + (vnoise(x * 0.5, z * 0.5, 175) - 0.6) * 0.05;

const LAY = 2;
const LIT = 1;
/** The farthest the sheet tells of a wall, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

const HEAD = `
  ${MOSS_LAND}
  ${SHORE}
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }
  /** Sea-moss: bottle green, with sea lettuce and a rusty weed in it. */
  vec3 seaMoss(vec2 p, out float rise){ vec3 c = mossOf(p, 1.0, rise); float l = dot(c, vec3(0.3, 0.5, 0.2));
    return l * mix(vec3(0.46, 0.92, 0.72), vec3(0.78, 1.16, 0.5), smoothstep(0.5, 0.72, vn(p * 0.45 + 70.0))); }
  /** One thing dropped in each square of \`size\` metres, in one square of \`rare\`: where p lies from it, turned its own way (xy), its luck (z), 1 where there is one (w). */
  vec4 strewn(vec2 p, float size, float rare, float seed){ vec2 c = p / size; vec2 id = floor(c); float luck = h21(id + seed); float a = luck * 91.0;
    vec2 s = (fract(c) - 0.5 - (vec2(h21(id + seed + 3.0), h21(id + seed + 7.0)) - 0.5) * 0.6) * size; return vec4(mat2(cos(a), sin(a), -sin(a), cos(a)) * s, fract(luck * 37.0), step(1.0 - rare, luck)); }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = lampOn(p); bool crown = top > 0.5;
  float edge = lay.x * ${f(FAR)}; float mid = vn(p * 0.33 + 21.0); float ragged = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.1 + 11.0);
  float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; float fine = clamp(1.4 - aa * 26.0, 0.0, 1.0); float trod = smoothstep(0.2, 0.8, lay.y + (ragged - 0.5) * 0.4 + (mid - 0.5) * 0.4);
  float s = crown || p.y > 88.0 ? 9.0 : shoreOf(p); float beach = crown ? 0.0 : smoothstep(83.0, 77.0, p.y + (ragged - 0.5) * 5.0 + (mid - 0.5) * 6.0);
  // Black rock, scalloped by the water that wore it, split here and there, polished where feet go.
  vec2 q = p + (vec2(vn(p * 0.8), vn(p * 0.8 + 6.0)) - 0.5) * 1.1; vec2 slab = plates(q * vec2(0.42, 0.55)); vec2 cup = plates(p * 2.7 + (ragged - 0.5) * 0.5); float bowl = smoothstep(0.0, 0.5, cup.x);
  col = mix(rgb(62.0, 66.0, 78.0), rgb(102.0, 106.0, 116.0), slab.y * 0.55 + mid * 0.45) * (0.88 + 0.16 * lump + 0.1 * (grit - 0.5) * fine) * mix(1.12, 0.92, bowl); relief = (1.0 - bowl) * 0.035 + lump * 0.05 + grit * 0.003;
  float split = within(slab.x / 0.48 - 0.012 - 0.03 * ragged) * step(0.3, vn(p * 0.5 + 9.0)); col *= 1.0 - split * 0.62; relief -= split * 0.03;
  float vein = within(abs(vn(q * 0.55 + 40.0) - 0.5) * 1.2 - 0.012 - 0.018 * ragged) * step(0.5, vn(p * 0.21 + 60.0)); col = mix(col, rgb(140.0, 146.0, 154.0), vein * 0.4);
  col = mix(col, rgb(134.0, 137.0, 142.0) * (0.9 + 0.16 * lump), trod * 0.42 * (1.0 - split));
  // Potholes, the last tide standing in them.
  float hole = vn(p * 0.47 + 31.0) * 0.8 + ragged * 0.2; float pot = smoothstep(0.7, 0.725, hole) * (1.0 - beach) * (1.0 - trod) * (crown ? 0.0 : 1.0); float brim = smoothstep(0.64, 0.7, hole) * (1.0 - pot) * (1.0 - beach) * (1.0 - trod); col = mix(col, rgb(16.0, 30.0, 38.0), pot * 0.9); col *= 1.0 - brim * 0.3; relief = mix(relief, 0.0, pot); wet = max(pot, brim * 0.5);
  if (!crown) {
    // Shingle: two sizes of pebble run together, buff and blue and rust, a white one now and then.
    float shingle = smoothstep(0.53, 0.6, vn(p * 0.27 + 68.0) + (ragged - 0.5) * 0.22 + smoothstep(1.3, 0.2, edge) * 0.2 - trod * 0.24) * (1.0 - pot);
    vec2 pb = plates(p * 4.1 + 2.0); vec2 pc = plates(p * 9.5 + 6.0); float big = step(0.62, pb.y) * step(0.08, pb.x); vec2 st = big > 0.5 ? vec2((pb.x - 0.08) * 0.8, fract(pb.y * 7.0)) : pc; float dome = smoothstep(0.0, 0.4, st.x); float hue = fract(st.y * 13.0);
    vec3 peb = mix(rgb(74.0, 80.0, 92.0), rgb(116.0, 110.0, 98.0), step(0.55, hue)); peb = mix(peb, rgb(104.0, 82.0, 72.0), step(0.86, hue)); peb = mix(peb, rgb(168.0, 164.0, 154.0), step(0.96, hue)); peb = mix(rgb(56.0, 54.0, 52.0), peb * (0.84 + 0.22 * st.y), smoothstep(0.0, 0.16, st.x)) * mix(0.82, 1.08, dome);
    // Sand: drifted along the tunnel, all of the beach.
    float drift = vn(p * 0.19 + 5.0) * 0.72 + vn(p * 0.8 + 2.0) * 0.28 + (ragged - 0.5) * 0.07; float sand = max(beach, smoothstep(0.575, 0.625, drift) * (1.0 - pot));
    shingle = max(shingle * (1.0 - beach), smoothstep(0.62, 0.7, vn(p * 0.3 + 90.0) + (ragged - 0.5) * 0.24) * smoothstep(3.4, 1.8, s) * smoothstep(-0.6, 0.8, s) * beach); sand *= 1.0 - shingle; col = mix(col, peb, shingle); relief = mix(relief, dome * 0.05 * (0.6 + 0.6 * big), shingle);
    float wave = dot(p, vec2(0.34, 0.94)) * 15.0 + vn(p * 0.6) * 9.0 + vn(p * 1.9) * 2.0; float rib = sin(wave) * (0.35 + 0.65 * smoothstep(0.3, 0.6, vn(p * 0.4 + 12.0))) * (1.0 - trod * 0.7) * clamp(1.5 - aa * 9.0, 0.0, 1.0);
    vec3 sands = mix(rgb(190.0, 170.0, 128.0), rgb(226.0, 206.0, 160.0), mid * 0.6 + lump * 0.4) * (1.0 + 0.07 * rib + 0.12 * (grit - 0.5) * fine); sands = mix(sands, sands * vec3(0.72, 0.76, 0.86), (1.0 - beach) * 0.7); float bank = rib * 0.012 + lump * 0.03;
    // Tracks on the beach, going down to the wreck and coming back.
    if (beach > 0.3 && s > 0.2 && p.y < 96.0) for (int k = 0; k < 3; k++) { float fk = float(k); float lane = 45.0 + (fk - 1.0) * 1.3 + sin(p.y * 0.21 + fk * 2.0) * 1.1; float n = floor(p.y / 0.62 + fk * 0.3); float side_ = mod(n, 2.0) * 2.0 - 1.0; vec2 o = vec2(p.x - lane - side_ * 0.14 - (h21(vec2(n, fk)) - 0.5) * 0.1, (fract(p.y / 0.62 + fk * 0.3) - 0.5) * 0.62);
      float sole = min(length(o * vec2(1.0, 0.62) - vec2(0.0, -0.035)) - 0.062, length(o - vec2(0.0, 0.14)) - 0.05); sands *= 1.0 - 0.3 * smoothstep(0.012 + aa, -0.01, sole); bank += (smoothstep(0.05, 0.0, abs(sole - 0.02)) * 0.01 - smoothstep(0.01, -0.02, sole) * 0.03); }
    col = mix(col, sands, sand); relief = mix(relief, bank, sand); wet *= 1.0 - sand; wet *= 1.0 - shingle * 0.6; float loose = max(sand, shingle);
    // Shells: a fan ribbed from its hinge, a few to a stride where the tide leaves them, few anywhere else.
    { vec4 d = strewn(p, 0.42, 0.1 + 0.24 * smoothstep(1.3, 0.0, abs(s - 1.5)), 5.0); float r = 0.045 + 0.04 * d.z; vec2 o = d.xy + vec2(0.0, r * 0.4); float a = atan(o.x, o.y); float fan = max(length(o) - r * (1.3 + 0.08 * cos(a * 16.0)), abs(a) * r - r * 1.05); float is = within(fan) * d.w * loose;
      col = mix(col, mix(rgb(222.0, 204.0, 186.0), rgb(204.0, 140.0, 122.0), step(0.6, d.z)) * (0.82 + 0.2 * cos(a * 16.0) * fine) * mix(0.75, 1.05, smoothstep(0.0, r, length(o))), is); relief += is * 0.02; }
    if (beach > 0.0) {
      // The tide's own line: wrack thrown up in a ragged bank, damp sand under it, then the sand it washes.
      float line_ = s - 1.55 - sin(p.x * 0.7) * 0.22 - (mid - 0.5) * 0.9; float wrack = smoothstep(0.2, 0.0, abs(line_) - 0.1 * ragged) * smoothstep(0.42, 0.56, vn(p * vec2(1.6, 5.0) + 4.0) * 0.6 + vn(p * vec2(5.0, 13.0)) * 0.4); col = mix(col, mix(rgb(46.0, 42.0, 24.0), rgb(68.0, 84.0, 40.0), lump), wrack * 0.9 * beach); relief += wrack * 0.03;
      float damp = smoothstep(0.5, -0.1, line_ + (ragged - 0.5) * 0.2) * beach; col *= 1.0 - 0.28 * damp; wet = max(wet, smoothstep(0.9, 0.1, s + (ragged - 0.5) * 0.2) * beach * 0.8); col = mix(col, col * vec3(0.52, 0.74, 0.7), smoothstep(0.3, -2.0, s));
    }
    // What each camp has left on its floor: powder spilt in trails, straw off the bedding, the captain's small change.
    if (lay.z > 0.02) { float here = lay.z;
      if (p.y > 174.0) { float trail = abs(length(p - vec2(29.0, 188.0)) - 5.2 - sin(p.x * 0.5) * 1.6 - (mid - 0.5) * 3.0); trail += 0.5 * smoothstep(0.5, 0.36, vn(p * 0.36 + 50.0)); float soot = smoothstep(0.7, 0.8, vn(p * 0.5 + 44.0) + (ragged - 0.5) * 0.3); float spill = max(smoothstep(0.1, 0.0, trail - 0.2 * ragged * ragged - (grit - 0.5) * 0.16) * 0.85, smoothstep(0.8, 0.1, trail) * step(0.7, grit) * 0.7); col = mix(col, rgb(20.0, 19.0, 23.0) * (0.8 + 0.8 * grit), max(spill, soot * 0.55) * here); relief += spill * 0.02 * here; }
      else if (p.y > 140.0) { col = mix(col, mix(rgb(92.0, 74.0, 54.0), rgb(116.0, 94.0, 66.0), lump) * (0.9 + 0.2 * grit), here * 0.5 * smoothstep(0.35, 0.6, vn(p * 0.4 + 2.0)));
        for (int k = 0; k < 2; k++) { vec4 d = strewn(p + float(k) * 3.7, 0.3, 0.8, float(k) * 11.0 + 1.0); float straw = within(max(abs(d.x + d.y * d.y * 0.6) - 0.007, abs(d.y) - 0.13)) * d.w * here * smoothstep(0.4, 0.62, vn(p * 0.45 + 33.0)); col = mix(col, mix(rgb(176.0, 146.0, 78.0), rgb(212.0, 186.0, 112.0), d.z), straw * 0.9); relief += straw * 0.012; } }
      else { vec4 d = strewn(p, 0.3, 0.7 * here * smoothstep(0.6, 0.86, vn(p * 0.7 + 15.0) + (lump - 0.5) * 0.3), 21.0); float r = 0.04 + 0.018 * d.z; float l = length(d.xy); float is = within(l - r) * d.w; col = mix(col, mix(rgb(186.0, 134.0, 38.0), rgb(246.0, 204.0, 92.0), smoothstep(-r, r, d.x) * 0.7 + 0.3 * within(abs(l - r * 0.8) - 0.004)), is); relief += is * 0.015; wet *= 1.0 - is; }
    }
    // Weed and green slime round the foot of the rock.
    float rm; vec3 moss = seaMoss(p, rm); float grown = smoothstep(0.46, 0.58, smoothstep(1.1, 0.1, edge + (ragged - 0.5) * 0.9) * 0.62 + (lump - 0.5) * 0.4) * (1.0 - trod) * smoothstep(-0.2, 0.4, s) * (1.0 - beach * 0.6); col = mix(col, moss, grown); relief = mix(relief, rm, grown);
    col *= mix(0.5, 1.0, smoothstep(0.0, 1.5, edge));
  } else {
    // The tops: bare rock, salt dried in its hollows, moss in the lee.
    float rm; vec3 moss = seaMoss(p, rm); float grown = smoothstep(0.5, 0.58, mid * 0.7 + lump * 0.3 + (grit - 0.5) * 0.06); col = mix(col * 0.86, moss * 0.8, grown); relief = mix(relief, rm + 0.03, grown); col = mix(col, rgb(120.0, 128.0, 134.0), smoothstep(0.7, 0.76, vn(p * 1.2 + 14.0) + (ragged - 0.5) * 0.2) * 0.35 * (1.0 - grown)); col *= mix(0.55, 1.0, smoothstep(0.0, 1.5, edge));
  }
  col *= 1.0 - wet * 0.22; glow = lin(col) * lamp * 0.6 + wet * vec3(0.008, 0.022, 0.028) + pot * vec3(0.02, 0.09, 0.1) * web(p * 1.3, uTime) * 0.5;`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool ledge = b.w > 0.16 && b.w < 0.5; bool columns = b.w > 0.5 && b.w < 0.8; bool seam = b.w > 0.8;
  float along_ = p.x * 0.8 + p.y * 0.6; float drift = vn(w.xz * 0.28 + b.x * 5.0); float lump = n3(w * vec3(1.7, 2.6, 1.7)); float grit = n3(w * 16.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); float foot = w.y - ${f(FLOOR)};
  if (ledge) { float leaf = fract((inn + vn(vec2(along_ * 0.6, b.x)) * 0.08) * 9.0); col = mix(rgb(92.0, 100.0, 112.0), rgb(124.0, 130.0, 138.0), b.z * 0.5 + (drift - 0.5) * 0.6 + 0.25) * (0.9 + 0.16 * lump); col *= 1.0 - 0.26 * smoothstep(0.7, 0.82, leaf) * smoothstep(1.0, 0.94, leaf) * fine; relief = leaf * 0.02 * fine + lump * 0.03; }
  else if (columns) { vec2 pl = plates(vec2(along_ * 1.8, w.y * 0.6 + b.z * 9.0)); float gap = smoothstep(0.02, 0.14, pl.x); col = mix(rgb(38.0, 42.0, 54.0), rgb(62.0, 67.0, 82.0), pl.y) * (0.86 + 0.2 * lump) * mix(0.45, 1.0, gap); relief = gap * 0.05; }
  else if (seam) { col = mix(rgb(132.0, 142.0, 150.0), rgb(190.0, 196.0, 198.0), lump) * (0.86 + 0.2 * grit); relief = lump * 0.02; }
  else { // Massive stone: hollowed in scallops by the sea, with a crack down it here and there.
    vec2 cup = plates(vec2(along_ * 1.15 + b.z * 7.0, w.y * 1.5) + (lump - 0.5) * 0.5); float bowl = smoothstep(0.0, 0.5, cup.x); col = mix(rgb(58.0, 63.0, 76.0), rgb(92.0, 97.0, 110.0), b.z * 0.4 + (drift - 0.5) * 0.7 + 0.3) * mix(1.2, 0.88, bowl) * (0.9 + 0.14 * lump + 0.1 * (grit - 0.5) * fine); relief = (1.0 - bowl) * 0.06 + lump * 0.05;
    float u = along_ / 2.3 + b.z * 9.0; float luck = h21(vec2(floor(u), b.x)); u += (luck - 0.5) * 0.5 + (inn - 0.4) * (luck - 0.5) * 0.4 + (lump - 0.5) * 0.2; float crack = within((0.5 - abs(fract(u) - 0.5)) * 2.3 - 0.012 - (grit - 0.4) * 0.03) * step(0.5, h21(vec2(floor(u + 0.5), b.x + 3.0))); col *= 1.0 - crack * 0.55; relief -= crack * 0.04; }
  // Quartz in threads across the beds.
  float vein = within(abs(vn(vec2(along_ * 0.34 + 7.0, w.y * 0.5)) - 0.5) * 1.6 - 0.014 * (0.4 + lump)); col = mix(col, rgb(150.0, 158.0, 164.0), vein * 0.55 * step(0.45, vn(w.xz * 0.12 + 3.0)));
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.06); col *= 1.0 - under_ * 0.5; col *= 1.0 - smoothstep(0.3, 0.0, inn) * 0.2; col *= 1.0 + smoothstep(0.12, 0.0, tall - inn) * 0.22;
  // Rust and lime weeping down from the joints; water still running in some of it.
  float run = vn(vec2(along_ * 0.9, 7.0)) * 0.5 + vn(vec2(along_ * 5.2 + lump, w.y * 0.22)) * 0.5; float seep = smoothstep(0.64, 0.74, run); col = mix(col, col * vec3(0.66, 0.72, 0.74), seep); wet = seep * 0.5; col = mix(col, rgb(112.0, 72.0, 48.0), smoothstep(0.7, 0.86, vn(vec2(along_ * 0.8 + 30.0, w.y * 0.3)) * 0.5 + vn(vec2(along_ * 6.0 + 30.0, w.y * 0.35)) * 0.5) * 0.4 * (0.5 + 0.5 * grit));
  // Moss on every ledge and hung over the brow.
  float rm; vec3 moss = seaMoss(vec2(along_, w.y * 1.3 + w.x * 0.4), rm); float shelf = smoothstep(0.25, 0.6, up) * smoothstep(0.4, 0.54, vn(w.xz * 0.9 + 5.0) + (lump - 0.5) * 0.4); shelf = max(shelf, smoothstep(0.72, 0.82, n3(w * vec3(0.5, 0.8, 0.5) + 3.0) + (lump - 0.5) * 0.3) * 0.8);
  float hangs = 0.1 + 0.8 * smoothstep(0.45, 0.8, vn(vec2(along_ * 0.8, 2.0))) + 0.3 * vn(vec2(along_ * 8.0, 5.0)); shelf = max(shelf, within(side.x - hangs) * step(0.4, vn(vec2(along_ * 0.5, 9.0))));
  // How high the tide comes: slime, and over it a crust of barnacles that thins out upward.
  float mark = foot - 0.95 - (vn(vec2(along_ * 0.7, 3.0)) - 0.5) * 0.7 - (lump - 0.5) * 0.4; float slime = smoothstep(0.25, -0.25, mark); col = mix(col, mix(rgb(42.0, 60.0, 48.0), rgb(76.0, 102.0, 62.0), vn(vec2(along_ * 6.0, w.y * 1.2))) * (0.8 + 0.4 * lump), slime * 0.8); shelf *= 1.0 - slime;
  { vec2 c = vec2(along_, w.y) * 11.0; vec2 id = floor(c); vec2 o = fract(c) - 0.5 - (vec2(h21(id + 2.0), h21(id + 6.0)) - 0.5) * 0.5; float r = 0.16 + 0.26 * h21(id + 4.0); float l = length(o); float is = within((l - r) / 11.0) * step(h21(id + 9.0) + 0.02, smoothstep(0.5, 0.0, abs(mark - 0.1)) * smoothstep(0.48, 0.66, vn(vec2(along_ * 1.3, w.y * 1.6) + 8.0))) * clamp(1.6 - aa * 22.0, 0.0, 1.0); col = mix(col, rgb(148.0, 148.0, 136.0) * (0.75 + 0.35 * h21(id + 12.0)) * mix(0.3, 1.0, smoothstep(0.15, 0.4, l / r)) * mix(1.0, 0.72, smoothstep(0.55, 1.0, l / r)), is); relief += is * 0.02; }
  col = mix(col, moss, shelf); relief = mix(relief, rm + 0.02, shelf); wet *= 1.0 - shelf;
  col *= mix(0.62, 1.0, smoothstep(0.0, 1.6, foot)); vec3 lamp = lampOn(p) * mix(1.0, 0.3, smoothstep(2.0, 8.0, foot)); glow = lin(col) * lamp * 0.65 + wet * vec3(0.005, 0.016, 0.02);`;

/** A sea stack worn out of the same beds as the walls: undercut where the tide works at it, leaning, with a smaller one or two broken off beside it. */
function stack(skin, k, [px, pz, pr]) {
  const r = (i) => seedHash(0x57ac, k, i);
  const one = (cx, cz, rad, h, s) => {
    const o = skin.cliff[skin.third(cz)];
    const [N, rows] = [18, 11];
    const [lx, lz] = [(r(s + 1) - 0.5) * 0.12 * h, (r(s + 2) - 0.5) * 0.12 * h];
    const P = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const y = V.shallows - 0.3 + t * (h + 0.3);
      const bed = ROCK.bedAt(y - dip(cx, cz));
      const notch = 0.24 * Math.exp(-(((y - V.water - 0.45) / 0.4) ** 2));
      P.push(Array.from({ length: N }, (_, i) => {
        const a = (i / N) * TAU;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const lobe = (vnoise(c * 1.9 + k * 9 + s + 20, d * 1.9 + y * 0.34 + 20, 176) - 0.5) * (0.5 + t * 0.3);
        // (It breaks off slantwise, in points.)
        const cap = t > 0.75 ? ((t - 0.75) / 0.25) ** 2 * (0.5 + 0.5 * vnoise(c * 2 + k + 30, d * 2 + 30, 177)) : 0;
        const q = rad * (1.08 - t * 0.52 - notch + lobe - cap * 0.3) + (bed.proud - 0.15) * 0.9;
        return [cx + c * Math.max(0.05, q) + lx * t * t, y - vnoise(c * 1.5 + k * 3 + s + 40, d * 1.5 + 40, 178) * h * 0.5 * ramp(0.45, 1, t), cz + d * Math.max(0.05, q) + lz * t * t];
      }));
    }
    const at = P.map((ring, j) => ring.map((p, i) => {
      const [e, g] = [P[j][(i + 1) % N], P[j][(i + N - 1) % N]];
      const [u, v] = [P[Math.min(rows, j + 1)][i], P[Math.max(0, j - 1)][i]];
      const [a, b] = [[0, 1, 2].map((q) => u[q] - v[q]), [0, 1, 2].map((q) => e[q] - g[q])];
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const l = Math.hypot(...n) || 1;
      return skin.put(o, p[0], p[1], p[2], n.map((q) => q / l), p[1] - dip(cx, cz), P[rows][i][1] - p[1] + 0.4, 0);
    }));
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) o.idx.push(at[j][i], at[j + 1][(i + 1) % N], at[j][(i + 1) % N], at[j][i], at[j + 1][i], at[j + 1][(i + 1) % N]);
    const ys = P[rows].map((p) => p[1]);
    const mid = skin.put(o, cx + lx, Math.max(...ys) * 0.7 + (ys.reduce((a, b) => a + b, 0) / N) * 0.3 + 0.15, cz + lz, [0, 1, 0], V.water + h - dip(cx, cz), 0.3, 0);
    const crown = P[rows].map((p, i) => skin.put(o, ...p, [Math.cos((i / N) * TAU) * 0.5, 0.86, Math.sin((i / N) * TAU) * 0.5], p[1] - dip(cx, cz), 0.3, 0));
    for (let i = 0; i < N; i++) o.idx.push(mid, crown[(i + 1) % N], crown[i]);
  };
  const tall = 0.9 + (3.2 + (k % 3) * 1.3) * 0.95;
  one(px, pz, pr * 0.92, tall + 0.4, 0);
  for (let j = 0; j < 1 + (k % 2); j++) {
    const a = r(20 + j) * TAU;
    one(px + Math.cos(a) * pr * 0.72, pz + Math.sin(a) * pr * 0.72, pr * (0.34 + r(30 + j) * 0.1), tall * (0.34 + r(40 + j) * 0.26), 5 + j * 5);
  }
}

/** The cove's land. `H` is its heights, `plan` its floor plan, `lampAt(x, z)` the light that falls on the stone (local cells), `time` the clock. Returns its meshes. */
export function buildCoveLand({ H, plan: { open, hull, ramp: way }, lampAt, time }) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const LOW = FLOOR - 0.1;
  const post = (x, z) => V.posts.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr);
  // The floor runs on under the wreck, the stacks and the rails of the ramp: what stands there is built, not cut.
  const T = new Float32Array(H);
  const seen = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (!open[i] && !hull[i] && !way[i] && H[i] > FLOOR && !post(x, z)) continue;
    T[i] = LOW;
    seen[i] = 2;
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (seen[i]) continue;
    let near = coveGrottoShape(x + 0.5, z + 0.5) < 1.45;
    for (let j = -8; j <= 8 && !near; j++) for (let k = -8; k <= 8 && !near; k++) near = seen[cell(x + k, z + j)] === 2;
    // (Rock too deep in to be seen from the way is left out.)
    if (near) seen[i] = 1;
    else T[i] = -99;
  }
  const skin = easedLand({ H: T, W, D, ox: OX, oz: OZ, floor: LOW, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 8, lip: 0.34, brow: BROW });
  // The floor is one smooth sheet, shelving into the tide.
  for (const o of skin.ground) for (let k = 0; k < o.kind.length; k++) {
    if (o.kind[k]) continue;
    const [x, z] = [o.pos[k * 3] - OX, o.pos[k * 3 + 2] - OZ];
    o.pos[k * 3 + 1] = bedY(x, z);
    const n = [bedY(x - 0.4, z) - bedY(x + 0.4, z), 0.8, bedY(x, z - 0.4) - bedY(x, z + 0.4)];
    const l = Math.hypot(...n);
    for (let q = 0; q < 3; q++) o.nor[k * 3 + q] = n[q] / l;
  }
  STACKS.forEach((p, k) => stack(skin, k, p));

  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : T[cell(x, z)] > own + 1.001));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    if (!seen[i]) return [1, 0, 0, 0];
    if (seen[i] === 1) {
      own = T[i];
      return [higher(cx, cz, x, z) / FAR, 0, 0, 0];
    }
    let far = Infinity;
    for (let k = 1; k < V.path.length; k++) far = Math.min(far, segDist(x, z, ...V.path[k - 1], ...V.path[k]));
    let camp = 0;
    for (const c of V.caves) camp = Math.max(camp, ramp(c.r - 0.5, c.r - 4, Math.hypot(x - c.x, z - c.z)), ...c.lobes.map(([lx, lz, r]) => ramp(r, r - 3, Math.hypot(x - lx, z - lz))));
    return [wall(cx, cz, x, z) / FAR, ramp(3.1, 0.6, far + (vnoise(x * 0.36, z * 0.36, 179) - 0.5) * 2.6), camp, 0];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => (seen[cz * W + cx] ? [...lampAt(x, z).map((v) => v / 2), 1] : null));
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uBeds: { value: ROCK.sheet() }, uTime: time };
  const groundMat = landMaterial({ key: 'pirate-cove', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'pirate-cove', walls: true, ox: OX, oz: OZ, uniforms, head: `${ROCK.glsl}${HEAD}`, body: WALLS });
  return { meshes: [...landMeshes(skin.ground, 'pirate-cove-ground', groundMat), ...landMeshes(skin.cliff, 'pirate-cove-rock', wallMat, { walls: true })], lay };
}

/** The tide: black water with a green heart, thinning to nothing where it runs up the sand and draws back, broken white on rock and timber. */
export function buildCoveWater({ wet, hull }, lay, time) {
  const pos = [];
  const idx = [];
  const at = new Map();
  const wetNear = (x, z) => {
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (x + k >= 0 && z + j >= 0 && x + k < W && z + j < D && wet[(z + j) * W + x + k]) return true;
    return false;
  };
  const under = (x, z) => [-1, 0, 1].every((j) => [-1, 0, 1].every((k) => hull[(z + j) * W + x + k]));
  const point = (x, z) => {
    const key = z * (W + 1) + x;
    if (!at.has(key)) {
      at.set(key, pos.length / 3);
      // (It leans with the sand, so its edge lies on the beach and not over it.)
      pos.push(OX + x, V.water - 0.115 * ease(-3.4, 0.4, z - shoreAt(x)), OZ + z);
    }
    return at.get(key);
  };
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    if (!wetNear(x, z) || under(x, z) || z > shoreAt(x + 0.5) + 2) continue;
    const [a, b, c, d] = [point(x, z), point(x, z + 1), point(x + 1, z + 1), point(x + 1, z)];
    idx.push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time, uLay: { value: lay } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vP; uniform float uTime; uniform sampler2D uLay;
      ${SURFACE_GLSL}
      ${NOISE_GLSL}
      ${SHORE}
      float boxAt(vec2 p, vec4 b){ vec2 q = max(b.xy - p, p - b.zw); return length(max(q, 0.0)); }
      void main(){
        vec2 p = vP - vec2(${f(OX)}, ${f(OZ)});
        float ragged = vn(p * 1.7 + uTime * 0.12) * 0.6 + vn(p * 5.3 - uTime * 0.2) * 0.4;
        // How far the wave has run up here, and how far this point lies behind its edge.
        float run = 0.36 * sin(uTime * 0.55 + p.x * 0.13) + 0.2 * sin(uTime * 0.87 - p.x * 0.31);
        float in_ = run + 0.2 + (ragged - 0.5) * 0.34 - shoreOf(p);
        if (in_ < 0.0) discard;
        float deep = smoothstep(0.0, 5.0, in_);
        float a = vn(vP * 0.5 + vec2(uTime * 0.2, uTime * 0.1));
        float b = vn(vP * 0.85 - vec2(uTime * 0.15, -uTime * 0.18));
        float net = smoothstep(0.09, 0.0, abs(a - b));
        vec3 col = mix(vec3(0.02, 0.1, 0.13), vec3(0.07, 0.32, 0.34), a * 0.6 + b * 0.4) * mix(1.25, 1.0, deep);
        col += vec3(0.4, 0.85, 0.78) * net * 0.13;
        col = poolDetail(col, vP, uTime * 0.75, vec3(0.43, 0.86, 0.87), 0.85);
        // White water: against the rock, the wreck and the stacks, along the wave's edge, and what the last one left behind it.
        float rock = texture2D(uLay, ${uvOf(LAY)}).x * ${f(FAR)};
        rock = min(rock, min(boxAt(p, vec4(${[V.deck.x0 - 1, V.castle.z0, V.deck.x1 + 1, V.deck.z1 + 1].map(f).join(', ')})), boxAt(p, vec4(${[V.ramp.x0 - 1, V.ramp.z0, V.ramp.x1 + 1, V.ramp.z1 - 2].map(f).join(', ')}))));
        ${STACKS.map(([x, z, r]) => `rock = min(rock, length(p - vec2(${f(x)}, ${f(z)})) - ${f(r)});`).join(' ')}
        float lap = 0.42 + 0.16 * sin(uTime * 1.3 + p.x * 0.9 + p.y * 0.7);
        float lace = smoothstep(0.36, 0.6, vn(p * 4.2 + vec2(uTime * 0.16, -uTime * 0.1)) * 0.6 + vn(p * 11.0) * 0.4);
        float foam = smoothstep(lap, 0.0, rock + (ragged - 0.5) * 0.5) * (0.45 + 0.55 * lace);
        foam = max(foam, smoothstep(0.26, 0.03, in_) * (0.6 + 0.4 * lace));
        foam = max(foam, smoothstep(0.5, 0.0, abs(in_ - 1.25 - 0.5 * a)) * lace * 0.5);
        col = mix(col, vec3(0.74, 0.9, 0.89), clamp(foam, 0.0, 1.0) * 0.72);
        gl_FragColor = vec4(col, max(mix(0.2, 0.66, smoothstep(0.0, 2.6, in_)) + net * 0.07, foam * 0.8) * smoothstep(0.0, 0.05, in_));
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'pirate-cove-water';
  mesh.renderOrder = 3;
  return mesh;
}
