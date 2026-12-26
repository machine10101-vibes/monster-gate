import * as THREE from 'three';
import { NOISE_GLSL, reachOf } from './denCraft.js';
import { bedPile, easedLand, gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { vnoise } from '../data/denPlans.js';
import { HELLMAW as V, PIT_TYRANT_RING } from '../data/pitTyrant.js';

/**
 * The land of the Hellmaw: black rock cooled in slabs and wrinkled like hide, worn pale by hooves down the middle of the way;
 * bone dust drifted in the nave, char round the pyre; walls in pale ribs and torn rock like the inside of a throat, with rows
 * of skulls let into them. Through all of it runs the fire of the Pit: it goes out from under the Tyrant's mark in veins that
 * branch through every hall to the gate, and beats. What stands on it is in hellProps.js, where in hellmaw.js.
 */

const { w: W, d: D, ox: OX, oz: OZ } = V;
const FLOOR = Math.min(...V.rooms.map((r) => r.h));
const RISE = Math.max(...V.rooms.map((r) => r.h)) - FLOOR;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));
const f1 = (v) => v.toFixed(1);
const at = (id) => {
  const r = V.rooms.find((q) => q.id === id);
  return `length(p - vec2(${f1(r.x)}, ${f1(r.z)}))`;
};
const SEAL = [PIT_TYRANT_RING.x - OX, PIT_TYRANT_RING.z - OZ];

/** The rock's beds: `kind` 0 black rock, 0.33 a pale rib that stands proud, 0.66 rock torn into strands, 1 a seam of fire. */
const ROCK = bedPile(26, (k) => {
  const r = (i) => seedHash(0x4e11, k, i);
  const turn = k % 6;
  const kind = turn === 1 || turn === 4 ? 0.33 : turn === 2 ? 0.66 : turn === 3 && k % 4 === 1 ? 1 : 0;
  const t = kind === 0 ? 0.875 + Math.floor(r(1) * 13) * 0.0625 : kind === 0.33 ? 0.3125 + Math.floor(r(1) * 7) * 0.0625 : kind === 0.66 ? 0.9375 + Math.floor(r(1) * 12) * 0.0625 : 0.125;
  return { t, tone: r(2), kind, proud: kind === 0 ? 0.1 + r(3) * 0.12 : kind === 0.33 ? 0.25 + r(3) * 0.1 : kind === 0.66 ? 0.02 + r(3) * 0.05 : 0 };
});
const dip = (x, z) => vnoise(x * 0.06, z * 0.06, 641) * 3 + vnoise(x * 0.17, z * 0.17, 642) * 0.8;
/** The brow: a thick lip, rounded over. */
const BROW = [[0.32, 0.14, -0.5], [0.15, 0.3, 0.1], [0, 0.17, 1.9]];

const LAY = 4;
const LIT = 2;
/** The farthest the first sheet tells of a wall or an edge, in metres. */
const FAR = 2.5;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

/* ------------------------------------------------ how it is drawn ------------------------------------------------ */

/** The heart of the Pit, by the metres from it: two beats and a rest. */
const BEAT = `
  float beatAt(float far){ float b = fract(uTime * 0.42 - far * 0.05); return 0.42 + 0.58 * max(exp(-b * 7.0), exp(-abs(b - 0.2) * 11.0) * 0.8); }`;

const HEAD = `
  ${BEAT}
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)); }
  /** Metres (times per) to the nearest line between scattered points, true right up to where three of them meet, and whose side it is. */
  vec2 splits(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; vec2 va = vec2(0.0); vec2 vb = vec2(9.0); float id = 0.0;
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = c + 0.12 + 0.76 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; vb = va; a = d; va = o; id = h21(i + c + 5.3); } else if (d < b) { b = d; vb = o; } }
    return vec2((b - a) * 0.5 / max(length(vb - va), 0.05), id); }
  /** Fire in a crack: white-hot in the middle, red at its lips. */
  vec3 fireOf(float k){ return mix(mix(vec3(0.16, 0.0, 0.002), vec3(0.82, 0.012, 0.014), smoothstep(0.1, 0.55, k)), vec3(1.0, 0.17, 0.08), smoothstep(0.6, 1.0, k)) * smoothstep(0.0, 0.16, k); }`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); vec3 lamp = texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; float edge = lay.x * ${f1(FAR)};
  float mid = vn(p * 0.3 + 21.0); float ragged = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.3 + 11.0); float fine = clamp(1.5 - aa * 70.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 26.0, 0.0, 1.0);
  float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; vec2 e = p - vec2(${f1(SEAL[0])}, ${f1(SEAL[1])}); float r = length(e);
  // Slabs of cooled rock: some smooth, some wrinkled across like hide.
  vec2 q = p + (vec2(vn(p * 0.55), vn(p * 0.55 + 7.0)) - 0.5) * 1.5 + (vec2(vn(p * 2.9), vn(p * 2.9 + 5.0)) - 0.5) * 0.2; vec2 sl = splits(q * 0.46); float gap = sl.x / 0.46; float turn = sl.y * 40.0;
  vec2 g = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p; float hide = step(0.45, fract(sl.y * 7.0)) * smoothstep(0.1, 0.5, gap);
  float bow = g.y + (vn(g * 0.55 + 3.0) - 0.5) * 2.2 + (vn(g * 1.7) - 0.5) * 0.4; float rope = abs(sin(bow * 8.5)); rope = sqrt(rope) * hide * clamp(1.5 - aa * 10.0, 0.0, 1.0);
  col = mix(rgb(72.0, 55.0, 62.0), rgb(120.0, 97.0, 97.0), clamp(sl.y * 0.75 + mid * 0.8 - 0.32, 0.0, 1.0)) * (0.92 + 0.1 * lump + 0.12 * (grit - 0.5) * fine); col *= mix(1.0, 0.8 + 0.3 * rope, hide);
  relief = smoothstep(0.0, 0.16, gap) * 0.045 + rope * 0.028 + lump * 0.012 + grit * 0.0012 * fine + dot(p, vec2(cos(turn), sin(turn))) * 0.022;
  // Bone dust drifted over the nave in ripples, char and grey ash round the pyre, plum stone where the horns are kept.
  float drift = vn(p * 0.24 + 5.0) * 0.7 + vn(p * 0.8) * 0.3 + (ragged - 0.5) * 0.16; float dust = top > 0.5 ? smoothstep(0.52, 0.7, drift) * 0.45 : smoothstep(0.44, 0.56, drift) * smoothstep(20.0, 15.0, ${at('nave')});
  float char_ = smoothstep(15.0, 9.0, ${at('pyre')} + (ragged - 0.5) * 3.0) * (1.0 - step(0.5, top)); col = mix(col, col * vec3(0.92, 0.84, 1.28), smoothstep(14.0, 9.0, ${at('reliquary')}));
  // The middle of the way: smooth and pale, and in it the prints of cloven feet.
  float trod = smoothstep(0.2, 0.85, lay.y + (ragged - 0.5) * 0.4 + (mid - 0.5) * 0.4) * (1.0 - step(0.5, top)); col = mix(col, rgb(134.0, 114.0, 114.0) * (0.93 + 0.1 * lump + 0.08 * (grit - 0.5) * fine), trod * 0.55); relief = mix(relief, smoothstep(0.0, 0.2, gap) * 0.03 + lump * 0.008, trod * 0.75);
  { vec2 c = p / 1.15; vec2 id = floor(c); float luck = h21(id + 51.0); vec2 s = (fract(c) - 0.5 - (vec2(h21(id + 3.0), h21(id + 8.0)) - 0.5) * 0.4) * 1.15; float a = (luck - 0.5) * 9.0; s = mat2(cos(a), sin(a), -sin(a), cos(a)) * s;
    s.x = abs(s.x) - 0.07 + s.y * 0.28; float hoof = length(vec2(s.x * (s.x < 0.0 ? 2.7 : 1.7), s.y)) - 0.15; float on = step(0.79, luck) * max(trod, dust * 0.8); col *= 1.0 - within(hoof) * on * 0.3; col *= 1.0 + within(abs(hoof - 0.018) - 0.012) * on * 0.2; relief -= smoothstep(0.02, -0.03, hoof) * on * 0.035; }
  float joint = within(gap - 0.006 - 0.05 * ragged * smoothstep(0.3, 0.8, vn(p * 0.8 + 14.0))); vec2 cr = splits(q * 1.55 + 9.0); float hair = within(cr.x / 1.55 - 0.007) * step(0.42, vn(p * 0.9 + 40.0)) * close_ * (1.0 - trod * 0.7);
  // Rubble at the foot of the walls.
  float scree = smoothstep(0.5, 0.62, smoothstep(1.7, 0.1, edge) * 0.72 + (vn(p * 0.8 + 68.0) - 0.5) * 0.5 + (ragged - 0.5) * 0.2) * (1.0 - trod * 0.8) * (1.0 - step(0.5, top));
  if (scree > 0.01) { vec2 pb = plates(p * 2.7 + vec2(vn(p * 2.6), vn(p * 2.6 + 4.0)) * 0.4); vec2 pc = plates(p * 7.5 + 6.0); float big = step(0.55, pb.y); vec2 ch = mix(pc, vec2(pb.x, pb.y * 2.0 - 1.0), big); float chip = smoothstep(0.0, 0.42, ch.x);
    vec3 bits = mix(rgb(70.0, 54.0, 60.0), mix(rgb(118.0, 96.0, 96.0), rgb(128.0, 104.0, 98.0), step(0.7, ch.y)), step(0.4, ch.y)) * (0.86 + 0.24 * fract(ch.y * 17.0)) * mix(0.6, 1.08, chip); col = mix(col, mix(rgb(38.0, 24.0, 30.0), bits, smoothstep(0.02, 0.1, ch.x)), scree); relief = mix(relief, chip * 0.075, scree); }
  joint *= 1.0 - scree; col = mix(col, rgb(30.0, 18.0, 24.0), max(joint * 0.82, hair * 0.5 * (1.0 - scree))); relief -= hair * 0.008;
  if (dust > 0.0) { float comb = sin((p.y * 1.0 + p.x * 0.35 + vn(p * 0.7) * 1.6) * 8.5) * 0.5 + 0.5; vec3 bone = mix(rgb(146.0, 126.0, 104.0), rgb(172.0, 152.0, 124.0), mid) * (0.92 + 0.1 * comb + 0.12 * (grit - 0.5) * fine);
    // Splinters in it.
    vec2 c = p * 3.4; vec2 id = floor(c); float luck = h21(id + 14.0); float a = luck * 47.0; vec2 s = (fract(c) - 0.5) / 3.4; s = mat2(cos(a), sin(a), -sin(a), cos(a)) * s; float chip = within(length(vec2(max(abs(s.x) - 0.02 - 0.06 * fract(luck * 91.0), 0.0), s.y * (1.0 + 6.0 * s.x))) - 0.013) * step(0.62 + 0.36 * smoothstep(0.62, 0.36, vn(p * 0.7 + 60.0)), luck);
    bone = mix(bone, rgb(206.0, 188.0, 156.0), chip * 0.8); col = mix(col, bone, dust * (1.0 - trod * 0.3)); relief = mix(relief, comb * 0.014 + chip * 0.012, dust); }
  if (char_ > 0.0) { vec2 fl = splits(p * 3.1 + 3.0); vec3 ash = mix(rgb(38.0, 31.0, 36.0), rgb(116.0, 106.0, 110.0), smoothstep(0.34, 0.68, vn(p * 0.9 + 9.0) * 0.7 + ragged * 0.3 + (fl.y - 0.5) * 0.16)); ash *= 0.72 + 0.32 * smoothstep(0.0, 0.05, fl.x / 3.1); col = mix(col, ash, char_ * 0.85); relief = mix(relief, smoothstep(0.0, 0.07, fl.x / 3.1) * 0.02 + lump * 0.02, char_ * 0.8);
    // Here and there an ember still in it.
    vec2 id = floor(p * 4.0); vec2 o = fract(p * 4.0) - 0.5 - (vec2(h21(id + 2.0), h21(id + 6.0)) - 0.5) * 0.6; glow += vec3(0.9, 0.09, 0.03) * within((length(o) - 0.1) / 4.0) * step(0.9, h21(id + 11.0)) * char_ * (0.5 + 0.5 * sin(uTime * 0.8 + h21(id) * 6.28)); }
  // Burnt round the throne, under the walls and where the lake laps.
  float burnt = max(smoothstep(13.0, 7.0, length(p - vec2(75.0, 28.0))), smoothstep(0.9, 0.0, edge + (ragged - 0.5) * 0.7) * 0.7) * (1.0 - step(0.5, top)); if (top > 0.5 && w.y < ${(FLOOR + RISE - 0.02).toFixed(2)} && length(p - vec2(75.0, 16.0)) < 15.0) burnt = 1.0; col = mix(col, rgb(60.0, 32.0, 38.0) * (0.8 + 0.4 * lump), burnt * 0.72);
  col *= mix(0.5, 1.0, smoothstep(0.0, 1.5, edge)); if (top > 0.5) col *= 0.86;
  glow += lin(col) * lamp * 0.62;
  float beat = beatAt(r); float alive = smoothstep(0.5, 0.72, vn(p * 0.09 + 31.0) * 0.7 + mid * 0.3 + dot(lamp, vec3(0.1))); glow += vec3(0.3, 0.004, 0.008) * joint * alive * beat * (1.0 - trod) * (1.0 - dust);
  if (r < 17.4 && top < 0.5) {
    // The mark of the Pit, cut in the floor before the throne: its ring, the stem run down out of it, two horns to its rim.
    vec2 m = vec2(abs(e.x), -e.y) / 6.4; float stem = max(m.x - 0.058 * smoothstep(-1.66, -0.9, m.y) - 0.012, max(m.y - 0.34, -1.62 - m.y)); float t1 = clamp((m.y - 0.24) / 0.62, 0.0, 1.0);
    float horn = min(seg(m, vec2(0.0, 0.24), vec2(0.34, 0.5)), min(seg(m, vec2(0.34, 0.5), vec2(0.55, 0.74)), seg(m, vec2(0.55, 0.74), vec2(0.66, 1.08)))) - 0.078 * (1.0 - t1 * 0.75); float d = min(abs(length(m) - 1.0) - 0.05, min(stem, horn)) * 6.4;
    // Round it a ring of its letters between two bands: each a stroke, a pair of horns on it, a crescent, a barb at its foot.
    d = min(d, min(abs(r - 12.6) - 0.17, min(abs(r - 15.7) - 0.17, abs(r - 16.4) - 0.06))); float n = 48.0; float ang = atan(e.y, e.x) / 6.2832 * n; float cell = floor(ang); vec2 l = vec2((fract(ang) - 0.5) * 6.2832 * r / n, 14.15 - r);
    if (abs(l.y) < 0.95) { vec3 h = vec3(h21(vec2(cell, 1.0)), h21(vec2(cell, 2.0)), h21(vec2(cell, 3.0))); vec2 s = vec2(abs(l.x), l.y); float hi = mix(-0.1, 0.32, h.x); float let_ = max(s.x - 0.075 + abs(l.y) * 0.045, abs(l.y) - 0.86);
      if (h.y < 0.62) let_ = min(let_, seg(s, vec2(0.0, hi), vec2(0.42, hi + 0.34)) - 0.075 + s.x * 0.12); if (h.y > 0.45) { float c = h.x > 0.5 ? -0.42 : 0.4; let_ = min(let_, max(abs(length(l - vec2(0.0, c)) - 0.36) - 0.055, (h.z > 0.5 ? 1.0 : -1.0) * (l.y - c) - 0.02)); }
      if (h.z < 0.4) let_ = min(let_, seg(l, vec2(0.0, -0.8), vec2(h.x > 0.5 ? 0.4 : -0.4, -0.52)) - 0.07 + s.x * 0.1); else if (h.z > 0.75) let_ = min(let_, seg(s, vec2(0.0, -0.18), vec2(0.36, -0.18)) - 0.05); d = min(d, let_); }
    // A groove with a dark lip; in it the fire, crusted over in scales that part at every beat.
    float cut_ = smoothstep(0.02, -0.05, d); float lip = within(d - 0.1) * (1.0 - within(d)); col *= 1.0 - lip * 0.55 - cut_ * 0.8; relief = mix(relief, 0.05, smoothstep(0.24, 0.12, d) * 0.6) - smoothstep(0.03, -0.07, d) * 0.06;
    vec2 sc = plates(p * 2.6 + vec2(0.0, uTime * 0.04)); float crust = smoothstep(0.2, 0.0, sc.x) * 0.75 * smoothstep(0.3, 0.7, vn(p * 1.1 - uTime * 0.11)) + 0.36 + 0.24 * sc.y * smoothstep(0.7, 0.0, sc.x) + 0.2 * (vn(p * 3.4 + 9.0) - 0.5); float hot = smoothstep(0.0, -0.13, d);
    glow = glow * (1.0 - cut_) + fireOf(clamp(crust * (0.66 + 0.4 * beat) + hot * 0.1, 0.0, 1.0)) * within(d) + vec3(0.22, 0.004, 0.008) * smoothstep(0.75, 0.0, d) * (1.0 - within(d)) * beat;
  }`;

const WALLS = `
  vec4 b = bedOf(bed); float inn = inBed(bed, b); float tall = b.y - b.x; bool rib = b.w > 0.16 && b.w < 0.5; bool torn = b.w > 0.5 && b.w < 0.8; bool seam = b.w > 0.8;
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); float foot = w.y - ${f1(FLOOR)} - lay.z * ${f1(RISE)}; float u = side.z; float drift = vn(w.xz * 0.28 + b.x * 5.0); float lump = n3(w * vec3(1.9, 3.1, 1.9)); float grit = n3(w * 17.0); float fine = clamp(1.4 - aa * 24.0, 0.0, 1.0); grit = mix(0.5, grit, clamp(1.5 - aa * 34.0, 0.0, 1.0));
  float far = length(p - vec2(${f1(SEAL[0])}, ${f1(SEAL[1])})); float beat = beatAt(far); vec3 lit = vec3(0.0); vec3 lamp = texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0;
  if (rib) { // Pale and round, ringed like gristle.
    float ring = vn(vec2(u * 4.2 + b.z * 9.0 + (inn - 0.2) * (drift - 0.5) * 3.0, 3.0)); float groove = smoothstep(0.34, 0.2, abs(ring - 0.5) * 2.4 + 0.14) * fine; col = mix(rgb(112.0, 84.0, 84.0), rgb(150.0, 118.0, 110.0), b.z * 0.5 + (drift - 0.5) * 0.7 + 0.3) * (0.9 + 0.14 * lump + 0.1 * (grit - 0.5) * fine); col *= 1.0 - groove * 0.24; relief = sin(clamp(inn / tall, 0.0, 1.0) * 3.14) * 0.03 - groove * 0.02 + lump * 0.012; }
  else if (torn) { // Pulled apart in strands.
    float lean = (fract(b.z * 7.0) - 0.5) * 1.2; float s = vn(vec2(u * 5.5 + inn * lean * 4.0 + b.x, inn * 0.9)) * 0.65 + vn(vec2(u * 13.0 + inn * lean * 9.0, inn * 1.7)) * 0.35; float st = smoothstep(0.3, 0.7, s); col = mix(rgb(60.0, 36.0, 44.0), rgb(122.0, 82.0, 82.0), st) * (0.84 + 0.24 * lump); relief = st * 0.06 + lump * 0.02; }
  else { // Black rock, broken off in steps.
    float s = vn(vec2(u * 0.6, (inn + u * (fract(b.z * 7.0) - 0.5) * 0.2) * 4.2 + b.x)); float st = smoothstep(0.44, 0.48, s) * 0.5 + smoothstep(0.64, 0.68, s) * 0.5; col = mix(rgb(72.0, 54.0, 62.0), rgb(98.0, 76.0, 80.0), b.z * 0.6 + (drift - 0.5) * 0.7 + 0.2) * (0.84 + 0.2 * st + 0.12 * (lump - 0.5) + 0.1 * (grit - 0.5) * fine); relief = st * 0.05 + lump * 0.03; }
  if (rib) col = mix(col, col * vec3(0.62, 0.56, 0.6), smoothstep(0.42, 0.6, vn(vec2(u * 0.35, b.x * 3.0)) * 0.7 + lump * 0.3));
  float under_ = within(inn - 0.03 - (lump - 0.5) * 0.08); col *= 1.0 - under_ * 0.5; col *= 1.0 - smoothstep(0.24, 0.0, inn) * 0.2; col *= 1.0 + smoothstep(0.1, 0.0, tall - inn) * 0.14;
  // Fire: a seam alight for a stretch and dark for the next, and veins of it that climb from the foot of the wall.
  if (seam) { float on = smoothstep(0.5, 0.64, vn(vec2(u * 0.32, b.x * 3.0)) + (vn(vec2(u * 3.4, b.x)) - 0.5) * 0.3); float core = smoothstep(0.0, 0.05, min(inn, tall - inn)); col = mix(col, rgb(40.0, 20.0, 26.0), 0.6); lit += fireOf(core * (0.35 + 0.4 * beat) + 0.1) * on * 0.8; }
  vec2 vq = vec2(u, w.y * 0.62) + (vec2(vn(vec2(u, w.y) * 0.8), vn(vec2(u, w.y) * 0.8 + 9.0)) - 0.5) * 1.5; vec2 v = splits(vq * 0.42 + 11.0); float dv = v.x / 0.42; float here = smoothstep(0.44, 0.62, vn(vec2(u * 0.13, 3.0)) * 0.75 + vn(vec2(u * 0.5, w.y * 0.4)) * 0.25 + smoothstep(1.0, 0.0, foot) * 0.1) * smoothstep(6.5, 0.6, foot);
  float wide = here * (0.018 + 0.045 * vn(vec2(u, w.y) * 1.9 + 4.0)) * mix(1.0, 0.35, smoothstep(0.0, 5.5, foot)); float open_ = within(dv - wide - 0.035) * step(0.05, here); float run = within(dv - wide) * step(0.05, here);
  // Rows of niches cut in a dressed course, a skull in each.
  vec2 cell = vec2(floor(u / 0.92), floor((foot - 0.95) / 0.95)); float laid = side.y * step(0.0, cell.y) * step(cell.y, 1.0) * step(0.43, vn(vec2(cell.x * 0.069 + 3.0, 9.0)));
  if (laid > 0.5) {
    float id = h21(cell + vec2(0.0, 40.0)); vec2 g = vec2(fract(u / 0.92) - 0.5, fract((foot - 0.95) / 0.95) - 0.5) * vec2(0.92, 0.95); vec2 frame = 0.5 * vec2(0.92, 0.95) - abs(g);
    col = mix(rgb(96.0, 74.0, 76.0), rgb(128.0, 100.0, 96.0), h21(cell + 7.0)) * (0.86 + 0.18 * lump + 0.12 * (grit - 0.5) * fine); relief = lump * 0.012; float line_ = within(min(frame.x, frame.y) - 0.012); col *= 1.0 - line_ * 0.6; run *= 1.0 - smoothstep(0.02, 0.06, min(frame.x, frame.y)) * 0.85; open_ *= 1.0 - smoothstep(0.02, 0.06, min(frame.x, frame.y)) * 0.85;
    vec2 a = vec2(g.x, max(g.y - 0.06, 0.0)); float arch = max(length(a) - 0.335, -0.385 - g.y); float in_ = within(arch); col *= 1.0 + within(abs(arch - 0.03) - 0.018) * 0.3; relief -= in_ * 0.05;
    vec3 back = rgb(26.0, 13.0, 18.0) * (0.6 + 0.9 * smoothstep(0.2, -0.38, g.y)); float glim = 0.0;
    if (id > 0.13) {
      // (Each its own size, leaning its own way on what is left of its jaw.)
      float big = 0.86 + 0.22 * fract(id * 17.0); float lean = (fract(id * 31.0) - 0.5) * 0.55; vec2 s = g - vec2((fract(id * 53.0) - 0.5) * 0.08, -0.05); s = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * s / big; vec2 m = vec2(abs(s.x), s.y);
      float dome = length((s - vec2(0.0, 0.075)) * vec2(1.0, 1.06)) - 0.212; float cheek = length(max(abs(s - vec2(0.0, -0.09)) - vec2(0.105, 0.07), 0.0)) - 0.055; float jaw = length(max(abs(s - vec2(0.0, -0.235)) - vec2(0.075 , 0.028), 0.0)) - 0.03; jaw = fract(id * 71.0) > 0.45 ? jaw : 1.0;
      float sk = min(dome, cheek); float horn = seg(m, vec2(0.17, 0.19), vec2(0.27, 0.25)) - 0.035; horn = min(horn, seg(m, vec2(0.27, 0.25), vec2(0.3, 0.36)) - 0.018); if (fract(id * 91.0) > 0.7) sk = min(sk, horn);
      float all_ = min(sk, jaw); vec2 o = (s - vec2(0.0, 0.05)) / 0.27; float light = 0.58 + 0.42 * clamp(dot(normalize(vec3(o, sqrt(max(1.0 - dot(o, o), 0.05)))), normalize(vec3(-0.35, 0.55, 0.75))), 0.0, 1.0);
      vec3 bone = mix(rgb(150.0, 124.0, 98.0), rgb(196.0, 172.0, 138.0), h21(cell + 21.0)) * light * (0.93 + 0.14 * vn(s * 34.0)); bone *= 0.72 + 0.28 * smoothstep(0.0, -0.05, all_);
      vec2 y = m - vec2(0.093, 0.012); float eye = length(vec2(y.x + y.y * 0.25, y.y) * vec2(1.0, 1.18)) - 0.062; float nose = max(abs(s.x) - 0.034 * smoothstep(-0.03, -0.105, s.y), max(-0.115 - s.y, s.y + 0.03)); float gum = max(abs(s.y + 0.172) - 0.011, abs(s.x) - 0.115);
      float teeth = (abs(fract(s.x / 0.037) - 0.5) * 0.037 - 0.012); teeth = max(0.0155 - 0.037 * 0.5 + (0.0185 - abs(fract(s.x / 0.037) - 0.5) * 0.037) , max(abs(s.y + 0.172) - 0.052, abs(s.x) - 0.118)); float brow = within(abs(eye - 0.018) - 0.012) * step(0.0, y.y);
      bone *= 1.0 + brow * 0.16; bone = mix(bone, bone * 0.4, within(teeth) * 0.7 * fine); bone = mix(bone, rgb(30.0, 15.0, 18.0), max(within(eye), max(within(nose), within(gum)))); back = mix(back, bone, within(all_)); back *= 1.0 - 0.5 * smoothstep(0.09, 0.0, all_) * (1.0 - within(all_));
      relief += in_ * within(all_) * (0.05 + 0.07 * sqrt(max(1.0 - dot(o, o), 0.0)) - 0.04 * smoothstep(0.02, -0.03, eye)); glim = step(0.74, fract(id * 7.0)) * smoothstep(0.045, 0.0, length(y - vec2(0.0, -0.005)));
    } else { float heap = g.y + 0.3 - 0.07 * vn(vec2(g.x * 14.0 + id * 90.0, 1.0)); back = mix(back, rgb(150.0, 128.0, 100.0) * (0.7 + 0.5 * vn(g * 40.0)), within(heap)); }
    // The lip of the niche throws its shadow down over what is in it.
    back *= 1.0 - 0.45 * smoothstep(-0.13, -0.02, arch); col = mix(col, back, in_); lit *= 1.0 - in_; run *= 1.0 - in_; open_ *= 1.0 - in_; lit += fireOf(glim * (0.5 + 0.5 * beat)) * in_;
  }
  col *= 1.0 - open_ * 0.75; relief -= open_ * 0.03; lit += fireOf(smoothstep(0.0, 1.0, run) * (0.4 + 0.55 * beat)) * run + vec3(0.2, 0.004, 0.007) * smoothstep(0.45, 0.0, dv) * here * beat * (1.0 - laid * 0.7);
  // Soot that has run down from the brow, and what the fire has done to the foot.
  float soot = within((side.x - 0.25 - 0.9 * vn(vec2(u * 2.1, 5.0)) - 0.4 * vn(vec2(u * 7.0, 8.0))) * 0.2) * (1.0 - laid); col *= 1.0 - soot * 0.26; col = mix(col, rgb(58.0, 30.0, 36.0) * (0.8 + 0.4 * lump), smoothstep(0.8, 0.0, foot + (lump - 0.5) * 0.8) * 0.6 * (1.0 - laid * 0.7));
  col *= mix(0.62, 1.0, smoothstep(0.0, 1.6, foot)) * mix(1.0, 1.16, smoothstep(4.0, 12.0, foot));
  glow = lin(col) * lamp * mix(1.0, 0.4, smoothstep(2.0, 8.0, foot)) * 0.6 + lit;`;

/* ------------------------------------------------ along the walls ------------------------------------------------ */

const LINES = V.tunnels.map(([a, b, hw]) => {
  const [A, B] = [a, b].map((id) => V.rooms.find((r) => r.id === id));
  const L = Math.hypot(B.x - A.x, B.z - A.z);
  return { A, B, hw, L, dx: (B.x - A.x) / L, dz: (B.z - A.z) / L };
});
/** What a wall at (x, z) runs along, a round hall or a straight way: gives the metres along it of any point near there. */
function wallLine(x, z) {
  let best = 1e9;
  let along = null;
  for (const r of V.rooms) {
    const off = Math.abs(Math.hypot(x - r.x, z - r.z) - r.r);
    if (off >= best) continue;
    best = off;
    // (A whole number of niches goes round.)
    const k = (Math.max(1, Math.round((r.r * Math.PI * 2) / 0.92)) * 0.92) / (Math.PI * 2);
    const mid = Math.atan2(z - r.z, x - r.x);
    along = (px, pz) => {
      const a = Math.atan2(pz - r.z, px - r.x) - mid;
      return (mid + Math.atan2(Math.sin(a), Math.cos(a))) * k;
    };
  }
  for (const { A, B, hw, L, dx, dz } of LINES) {
    const s = (x - A.x) * dx + (z - A.z) * dz;
    if (s < A.r - 1 || s > L - B.r + 1) continue;
    const off = Math.abs(Math.abs((z - A.z) * dx - (x - A.x) * dz) - hw);
    if (off < best) {
      best = off;
      along = (px, pz) => (px - A.x) * dx + (pz - A.z) * dz;
    }
  }
  return along;
}
/** Tells every wall how far along its hall it is, and that skulls may be let into it (the way out and the water have none). */
function measure(cliff) {
  for (const o of cliff) {
    let along = null;
    let bare = 0;
    let last = Infinity;
    for (let i = 0; i < o.pos.length / 3; i += 2) {
      const [x, y, z] = [o.pos[i * 3] - OX, o.pos[i * 3 + 1], o.pos[i * 3 + 2] - OZ];
      const [x1, z1] = [o.pos[i * 3 + 3] - OX, o.pos[i * 3 + 5] - OZ];
      if (y < last - 0.01) {
        along = wallLine((x + x1) / 2, (z + z1) / 2);
        bare = z > V.rooms[0].z || z < V.rooms.at(-1).z ? 0 : 1;
      }
      last = y;
      for (const [j, a, b] of [[i, x, z], [i + 1, x1, z1]]) {
        o.side[j * 3 + 1] = bare;
        o.side[j * 3 + 2] = along(a, b);
      }
    }
  }
}

/* ------------------------------------------------ the veins ------------------------------------------------ */

/**
 * The veins in the floor, as ribbons laid on it: { x, z, w (half its width), s (metres from the heart) } from point to point.
 * Two trunks go down through the halls either side of the way, twisting, and a pair to each side hall; branches leave them
 * by turns, and fork, and end where they reach a wall.
 */
const STEP = 0.7;
function growVeins(open) {
  const out = [];
  let n = 0;
  let lines = 0;
  const luck = () => seedHash(0x7e1, ++n, 5);
  const free = (x, z) => open[Math.floor(z) * W + Math.floor(x)] === 1;
  // (None runs across another: each marks the half metres it goes through.)
  const taken = new Map();
  const cross = (x, z, own) => {
    const key = Math.floor(z * 1.6) * 1000 + Math.floor(x * 1.6);
    const by = taken.get(key);
    if (by === undefined) taken.set(key, own);
    return by !== undefined && by !== own;
  };
  // Trunks first, then what leaves them.
  const wait = [];
  const branch = (x, z, a, w, s, depth) => {
    const own = ++lines;
    const line = [{ x, z, w, s }];
    const curl = (luck() - 0.5) * 0.18;
    let turn = 0;
    const long = 4 + luck() * 8 * (depth ? 0.6 : 1);
    for (let d = 0; d < long; d += STEP) {
      turn = turn * 0.6 + (luck() - 0.5) * 0.6;
      a += curl + turn * 1.05;
      x += Math.cos(a) * STEP;
      z += Math.sin(a) * STEP;
      s += STEP;
      if (!free(x, z) || Math.hypot(x - SEAL[0], z - SEAL[1]) < 16.8 || (cross(x, z, own) && d > 1.4)) {
        line.push({ x, z, w: w * 0.4, s });
        break;
      }
      const wide = w * (1 - d / long) ** 0.7;
      line.push({ x, z, w: wide, s });
      if (depth < 1 && d > 1 && luck() < 0.26) branch(x, z, a + (luck() < 0.5 ? -1 : 1) * (0.55 + luck() * 0.5), wide * 0.62, s, depth + 1);
    }
    if (line.length > 2) out.push(line);
  };
  const trunk = (stops, w0, w1, s0, seed, sway) => {
    // Points along the stops, swaying; then drawn smooth.
    let line = [];
    const total = stops.slice(1).reduce((t, q, k) => t + Math.hypot(q[0] - stops[k][0], q[1] - stops[k][1]), 0);
    let gone = 0;
    for (let k = 0; k < stops.length - 1; k++) {
      const [[ax, az], [bx, bz]] = [stops[k], stops[k + 1]];
      const L = Math.hypot(bx - ax, bz - az);
      for (; gone < L; gone += STEP) {
        const done = line.length * STEP;
        let off = ((vnoise(done * 0.16, seed * 7, 651) - 0.5) * 2.6 + (vnoise(done * 0.6, seed * 7, 652) - 0.5) * 1.1) * sway * Math.min(1, done / 3, (total - done) / 3);
        const at1 = (o) => [ax + ((bx - ax) * gone) / L - ((bz - az) / L) * o, az + ((bz - az) * gone) / L + ((bx - ax) / L) * o];
        for (let turn = 0; turn < 5 && !free(...at1(off)); turn++) off *= 0.4;
        const [x, z] = at1(off);
        line.push({ x, z, w: (w0 + (w1 - w0) * (done / total)) * (0.8 + vnoise(done * 0.7, seed, 653) * 0.5), s: s0 + done * 1.15 });
      }
      gone -= L;
    }
    for (let turn = 0; turn < 2; turn++) line = line.map((q, k) => (k && k < line.length - 1 ? { ...q, x: (line[k - 1].x + q.x * 2 + line[k + 1].x) / 4, z: (line[k - 1].z + q.z * 2 + line[k + 1].z) / 4 } : q));
    const end = line.findIndex((q) => !free(q.x, q.z));
    if (end > line.length / 2) line.length = end + 1;
    let next = 3 + luck() * 3;
    let hand = seed % 2 ? 1 : -1;
    const own = ++lines;
    line.forEach(({ x, z, w, s }, k) => {
      cross(x, z, own);
      next -= STEP;
      if (next > 0 || !k || k > line.length - 3) return;
      next = 2.6 + luck() * 4;
      hand = -hand;
      wait.push([x, z, Math.atan2(z - line[k - 1].z, x - line[k - 1].x) + hand * (0.6 + luck() * 0.5), w * 0.62, s, 0]);
    });
    out.push(line);
  };
  const R = Object.fromEntries(V.rooms.map((r) => [r.id, r]));
  // Down the halls: past the middle of each on one hand, close together through the ways.
  for (const hand of [-1, 1]) {
    const stops = [[SEAL[0] + hand * 5, SEAL[1] + 15.7]];
    for (const [k, id] of ['gaol', 'nave', 'chains', 'door'].entries()) {
      const r = R[id];
      const before = [R.throne, R.gaol, R.nave, R.chains][k];
      stops.push([r.x + hand * 1.7, (before.z + before.r + r.z - r.r) / 2], [r.x + hand * (0.26 + luck() * 0.34) * r.r, r.z - r.r * (0.2 + luck() * 0.2)], [r.x + hand * (0.2 + luck() * 0.34) * r.r, r.z + r.r * (0.3 + luck() * 0.2)]);
    }
    trunk(stops, 0.12, 0.05, 16, hand > 0 ? 1 : 2, 1.5);
  }
  for (const [from, to, seed] of [['gaol', 'reliquary', 3], ['nave', 'pyre', 4], ['chains', 'cages', 5]]) {
    const [A, B] = [R[from], R[to]];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const [dx, dz] = [(B.x - A.x) / L, (B.z - A.z) / L];
    // It leaves the nearest of the two that pass through this hall.
    const [fx, fz] = [A.x + dx * A.r * 0.5, A.z + dz * A.r * 0.5];
    const from1 = [out[0], out[1]].flat().reduce((n1, q) => (Math.hypot(q.x - fx, q.z - fz) < Math.hypot(n1.x - fx, n1.z - fz) ? q : n1));
    trunk([[from1.x, from1.z], [B.x - dx * B.r * 0.2, B.z - dz * B.r * 0.2], [B.x + dx * B.r * 0.8 - dz * 3, B.z + dz * B.r * 0.8 + dx * 3]], 0.1, 0.04, from1.s, seed, 1.1);
  }
  // And round the mark, out to the walls of the last hall.
  for (let k = 0; k < 11; k++) {
    const a = 0.32 + (k / 11) * Math.PI * 2 + (luck() - 0.5) * 0.2;
    if (Math.abs(a - Math.PI / 2) < 0.35) continue;
    wait.push([SEAL[0] + Math.cos(a) * 16.9, SEAL[1] + Math.sin(a) * 16.9, a, 0.1, 16.8, 0]);
  }
  for (const b of wait) branch(...b);
  return out;
}

/** The veins' mesh: `level(x, z)` is how high the ground is drawn. Dark lips, fire between them, its light on the rock beside. */
function veinMesh(open, level, time) {
  const pos = [];
  const run = [];
  const idx = [];
  const SPREAD = 0.55;
  for (const line of growVeins(open)) {
    const base = pos.length / 3;
    let y = level(line[0].x, line[0].z);
    line.forEach((q, k) => {
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [nx, nz] = [-(b.z - a.z) / l, (b.x - a.x) / l];
      for (const side of [-1, 1]) {
        const [x, z] = [q.x + nx * side * (q.w + SPREAD), q.z + nz * side * (q.w + SPREAD)];
        if (open[Math.floor(z) * W + Math.floor(x)]) y = level(x, z);
        pos.push(OX + x, y + 0.045, OZ + z);
        run.push(side * (q.w + SPREAD), q.w, q.s, k === 0 || k === line.length - 1 ? 0 : 1);
      }
      if (k) idx.push(base + k * 2 - 2, base + k * 2 - 1, base + k * 2, base + k * 2 - 1, base + k * 2 + 1, base + k * 2);
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Light is added and the lips take it away in one pass.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    uniforms: { uTime: time },
    vertexShader: 'attribute vec4 aRun; varying vec4 vRun; varying vec3 vW; varying float vFar; void main(){ vRun = aRun; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
      varying vec4 vRun; varying vec3 vW; varying float vFar; uniform float uTime;
      ${NOISE_GLSL}
      ${BEAT}
      void main(){
        float aa = max(length(dFdx(vW)), length(dFdy(vW))) * 0.8; float beat = beatAt(vRun.z); float rag = vn(vW.xz * 3.7) * 0.6 + vn(vW.xz * 11.0) * 0.4;
        float d = abs(vRun.x + (vn(vW.xz * 1.9 + 7.0) - 0.5) * 0.12) - vRun.y * (0.6 + 0.8 * rag) * smoothstep(0.0, 0.5, vRun.w);
        float core = clamp(0.5 - d / aa, 0.0, 1.0); float lip = clamp(0.5 - (d - 0.008 - vRun.y * (0.12 + 0.6 * rag)) / aa, 0.0, 1.0); float k = smoothstep(0.0, -max(vRun.y, 0.03), d) * 0.5 + 0.06 + 0.2 * smoothstep(0.35, 0.65, vn(vW.xz * 0.23 + 3.0)) + 0.36 * beat - 0.2 * vn(vW.xz * 5.0 - uTime * 0.2);
        vec3 fire = mix(mix(vec3(0.16, 0.0, 0.002), vec3(0.82, 0.012, 0.014), smoothstep(0.1, 0.6, k)), vec3(1.0, 0.13, 0.06), smoothstep(0.7, 1.05, k));
        float off = smoothstep(80.0, 30.0, vFar); float light = smoothstep(0.42, 0.0, d); light *= light * 0.05 * beat * min(1.0, vRun.y * 14.0) * smoothstep(0.0, 1.0, vRun.w);
        gl_FragColor = vec4((fire * core + vec3(1.0, 0.02, 0.03) * light * (1.0 - core)) * off, max(core, lip * 0.7) * off);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'hellmaw-veins';
  mesh.renderOrder = 2;
  return mesh;
}

/* ------------------------------------------------ the land ------------------------------------------------ */

/** The heights as they are drawn: behind the first of it the rock climbs in broad shelves, two of the plan's to one, with nothing on them a single stride across, and none higher than the camera is told (`heightAt`). */
function shelves(H, near, reach, wet) {
  const L = H.slice();
  const nine = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (reach[i] < 2 || wet[i]) continue;
    nine.length = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) nine.push(H[i + j * W + k] - near[i + j * W + k]);
    nine.sort((a, b) => a - b);
    L[i] = near[i] + 2.6 + 2.5 * Math.max(0, Math.floor((Math.min(nine[4], H[i] - near[i]) - 2.6) / 2.5 + 0.01));
  }
  return L;
}

/** Runs the flat ground of a part together along its rows, where nothing bends it: a run of cells is one square. */
function runTogether(o) {
  const at1 = (k, v) => o.pos.slice((k * 4 + v) * 3, (k * 4 + v) * 3 + 3);
  const flat = (k) => {
    const [a, b, c, d] = [0, 1, 2, 3].map((v) => at1(k, v));
    return o.kind[k * 4] === 1 && a[0] === b[0] && c[0] === d[0] && a[2] === d[2] && b[2] === c[2] && a[1] === b[1] && b[1] === c[1] && c[1] === d[1] ? [a[0], d[0], a[1], a[2]] : null;
  };
  const idx = [];
  for (let k = 0; k < o.pos.length / 12; k++) {
    const from = flat(k);
    let last = k;
    for (let end = from; end; ) {
      const next = (last + 1) * 12 < o.pos.length ? flat(last + 1) : null;
      if (!next || next[0] !== end[1] || next[2] !== end[2] || next[3] !== end[3]) break;
      last += 1;
      end = next;
    }
    if (last > k) idx.push(k * 4, k * 4 + 1, last * 4 + 2, k * 4, last * 4 + 2, last * 4 + 3);
    else idx.push(...o.idx.slice(k * 6, k * 6 + 6));
    k = last;
  }
  o.idx = idx;
}

/** The den's land: see `land` in wardedDen.js. Returns its meshes. */
export function buildHellLand({ H, P, near, time, lampAt }) {
  const { open, wet } = P;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const reach = reachOf(open, W, D);
  const seen = Uint8Array.from(reach, (r, i) => (open[i] ? 2 : r < 6 || wet[i] ? 1 : 0));
  const L = shelves(H, near, reach, wet);
  const skin = easedLand({ H: L, W, D, ox: OX, oz: OZ, floor: FLOOR, seen, bedAt: ROCK.bedAt, inTurn: ROCK.inTurn, dip, parts: 9, lip: 0.34, brow: BROW, swell: 0.4 });
  measure(skin.cliff);
  skin.ground.forEach(runTogether);
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || seen[cell(x, z)] !== 2);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : L[cell(x, z)] > own + 1.001));
  const wayOff = (x, z) => LINES.reduce((d, { A, L, dx, dz }) => {
    const s = Math.max(0, Math.min(L, (x - A.x) * dx + (z - A.z) * dz));
    return Math.min(d, Math.hypot(x - A.x - dx * s, z - A.z - dz * s));
  }, 9);
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    const base = (Math.max(near[i], FLOOR) - FLOOR) / RISE;
    if (!seen[i]) return [1, 0, base, 1];
    if (seen[i] === 2) return [wall(cx, cz, x, z) / FAR, ramp(3.6, 0.6, wayOff(x, z) + (vnoise(x * 0.36, z * 0.36, 645) - 0.5) * 3), base, 1];
    own = L[i];
    return [higher(cx, cz, x, z) / FAR, 0, base, 1];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, z).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uTime: time };
  const groundMat = landMaterial({ key: 'hellmaw', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'hellmaw', walls: true, ox: OX, oz: OZ, uniforms: { ...uniforms, uBeds: { value: ROCK.sheet() } }, head: `${ROCK.glsl}${HEAD}`, body: WALLS, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, 'hellmaw-skin', groundMat), ...landMeshes(skin.cliff, 'hellmaw-rock', wallMat, { walls: true }), veinMesh(open, skin.level, time)];
}
