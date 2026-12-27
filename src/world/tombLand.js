import * as THREE from 'three';
import { gridSheets, landMaterial, landMeshes } from './easedLand.js';
import { GREAT_SPHINX_RING, RIDDLETOMB as V } from '../data/greatSphinx.js';

/**
 * The stone of the Tomb of Riddles, cut square and laid by rule: walls in courses with a plinth under them, a roll and a
 * hollow cornice over, and plastered between, with the people of the river painted on them in rows; floors in flags with a
 * painted border either side of the way, and in the Sanctum the sun with the Sphinx's eye in it. Plaster has come off, paint has
 * worn, and the dune is in over the floors. What stands on it is in tombProps.js, where in riddleTomb.js.
 */

const { w: W, d: D, ox: OX, oz: OZ } = V;
const R = Object.fromEntries(V.rooms.map((r) => [r.id, r]));
const POOL = R.mirror.pool;
const POOL_DEEP = 1.6;
const SUN = [GREAT_SPHINX_RING.x - OX, GREAT_SPHINX_RING.z - OZ];
const f1 = (v) => v.toFixed(1);

const LAY = 2;
const LIT = 2;
/** The farthest the sheet tells of a wall, in metres. */
const FAR = 3;
const { nearest, sheetOf, uvOf } = gridSheets(W, D);

/* ------------------------------------------------ how it is drawn ------------------------------------------------ */

const HEAD = `
  #define GOLD rgb(196.0, 126.0, 24.0)
  #define LAPIS rgb(36.0, 58.0, 134.0)
  #define TURQ rgb(48.0, 146.0, 132.0)
  #define CARN rgb(164.0, 62.0, 38.0)
  #define LINEN rgb(226.0, 208.0, 168.0)
  #define SOOT rgb(38.0, 30.0, 32.0)
  /** Lays the colour C over the picture inside the shape whose distance is d. */
  #define INK(C, d) { float k_ = within(d); ink = mix(ink, C, k_); on = max(on, k_); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)); }
  /** A limb from a to b, r thick at one end and s at the other. */
  float cap(vec2 p, vec2 a, vec2 b, float r, float s){ vec2 q = p - a; vec2 l = b - a; float h = clamp(dot(q, l) / dot(l, l), 0.0, 1.0); return length(q - l * h) - mix(r, s, h); }
  float box(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
  float oval(vec2 p, vec2 c, vec2 r){ return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
  /** A cut of cloth between two heights: its left and right edges at the foot and at the top. */
  float cloth(vec2 p, float y0, float y1, vec2 foot, vec2 top){ float t = clamp((p.y - y0) / (y1 - y0), 0.0, 1.0); vec2 e = mix(foot, top, t); return max(max(y0 - p.y, p.y - y1), max(e.x - p.x, p.x - e.y)); }
  /** Metres (times per) to the nearest line between scattered points. */
  float splits(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0; vec2 va = vec2(0.0); vec2 vb = vec2(9.0);
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = c + 0.12 + 0.76 * vec2(h21(i + c), h21(i + c + 19.7)) - f; float d = dot(o, o);
      if (d < a) { b = a; vb = va; a = d; va = o; } else if (d < b) { b = d; vb = o; } }
    return (b - a) * 0.5 / max(length(vb - va), 0.05); }
  /** One of the river's letters in a square a metre across, by its luck: how far outside its strokes q is. */
  float letter(vec2 q, float luck){ float k = floor(luck * 12.0);
    if (k < 1.0) { vec2 o = q - vec2(0.0, 0.2); return min(abs(length(o * vec2(1.25, 1.0)) - 0.15) - 0.045, min(cap(q, vec2(0.0, 0.06), vec2(0.0, -0.44), 0.035, 0.055), box(q, vec2(0.0, 0.0), vec2(0.25, 0.045)))); }
    if (k < 2.0) return min(oval(q, vec2(0.02, 0.14), vec2(0.1, 0.3)), cap(q, vec2(0.0, -0.1), vec2(0.0, -0.45), 0.03, 0.03));
    if (k < 3.0) return max(abs(abs(q.y) - 0.16 - (abs(fract(q.x * 3.4) - 0.5) - 0.25) * 0.34) - 0.045, abs(q.x) - 0.43);
    if (k < 4.0) return min(abs(length(q) - 0.29) - 0.045, length(q) - 0.08);
    if (k < 5.0) { float a = abs(q.y - 0.06) - 0.2 * (1.0 - q.x * q.x * 5.4); return min(max(abs(a) - 0.04, abs(q.x) - 0.45), min(length(q - vec2(0.0, 0.06)) - 0.1, min(seg(q, vec2(0.05, -0.12), vec2(0.03, -0.4)) - 0.035, seg(q, vec2(0.1, -0.12), vec2(0.36, -0.3)) - 0.035))); }
    if (k < 6.0) return max(length(q - vec2(0.0, 0.14)) - 0.42, q.y - 0.14);
    if (k < 7.0) return min(min(cap(q, vec2(0.12, 0.36), vec2(-0.02, 0.12), 0.09, 0.06), cap(q, vec2(-0.02, 0.12), vec2(0.06, -0.16), 0.06, 0.06)), min(cap(q, vec2(0.06, -0.16), vec2(-0.2, -0.38), 0.06, 0.05), cap(q, vec2(-0.2, -0.38), vec2(0.42, -0.4), 0.05, 0.02)));
    if (k < 8.0) return min(cap(q, vec2(0.0, 0.1), vec2(0.13, 0.32), 0.13, 0.1), cap(q, vec2(0.0, 0.1), vec2(-0.04, -0.44), 0.12, 0.03));
    if (k < 9.0) return min(cap(q, vec2(0.0, 0.1), vec2(0.0, -0.4), 0.07, 0.13), max(abs(q.x) - 0.24, max(abs(abs(fract((q.y - 0.02) / 0.12) - 0.5) * 0.12) - 0.036, abs(q.y - 0.26) - 0.18)));
    if (k < 10.0) { float b = min(cap(q, vec2(-0.3, -0.12), vec2(0.06, 0.02), 0.05, 0.15), cap(q, vec2(0.1, 0.08), vec2(0.16, 0.3), 0.08, 0.08)); b = min(b, cap(q, vec2(0.16, 0.3), vec2(0.34, 0.26), 0.05, 0.01)); return min(b, min(cap(q, vec2(0.02, -0.1), vec2(0.05, -0.42), 0.03, 0.02), seg(q, vec2(-0.02, -0.42), vec2(0.18, -0.42)) - 0.025)); }
    if (k < 11.0) return min(box(q, vec2(-0.14, -0.05), vec2(0.13, 0.36)), box(q, vec2(0.12, -0.27), vec2(0.2, 0.14)));
    float leg = min(cap(vec2(abs(q.x), q.y), vec2(0.16, 0.0), vec2(0.36, 0.2), 0.035, 0.02), cap(vec2(abs(q.x), q.y), vec2(0.16, -0.14), vec2(0.34, -0.34), 0.035, 0.02)); return min(leg, min(oval(q, vec2(0.0, -0.08), vec2(0.2, 0.27)), oval(q, vec2(0.0, 0.26), vec2(0.13, 0.1)))); }
  /** What the tomb's lamps shed at p. */
  vec3 lampOn(vec2 p){ return texture2D(uLit, ${uvOf(LIT)}).rgb * 2.0; }`;

/** Someone of the river, walking to +x: `g` metres from between their feet, `s` how much larger they are drawn than that, `id` who. */
const FOLK = `
  vec4 folk(vec2 g, float s, float id){
    vec3 ink = vec3(0.0); float on = 0.0; float aa_ = aa; aa = aa / s; float who = floor(id * 6.0); bool woman = who > 0.5 && who < 1.5; bool beast = who > 1.5 && who < 5.5; float r2 = fract(id * 37.0); float r3 = fract(id * 91.0);
    vec3 skin = woman ? rgb(204.0, 154.0, 92.0) : who < 0.5 ? rgb(150.0, 82.0, 46.0) : who < 2.5 ? rgb(52.0, 44.0, 52.0) : who < 3.5 ? rgb(142.0, 86.0, 48.0) : who < 4.5 ? rgb(74.0, 120.0, 98.0) : rgb(156.0, 96.0, 52.0); vec3 robe = r2 < 0.4 ? LINEN : r2 < 0.7 ? TURQ : CARN;
    // The far arm, with a sign of life in its hand.
    INK(skin * 0.86, min(cap(g, vec2(-0.21, 1.36), vec2(-0.26, 1.08), 0.045, 0.038), cap(g, vec2(-0.26, 1.08), vec2(-0.22, 0.82), 0.037, 0.03)));
    { vec2 o = g - vec2(-0.22, 0.72); INK(GOLD, min(abs(length(o * vec2(1.3, 1.0)) - 0.045) - 0.014, min(box(o, vec2(0.0, -0.065), vec2(0.06, 0.013)), box(o, vec2(0.0, -0.14), vec2(0.014, 0.08))))); }
    // Legs, one before the other, and what they wear.
    float legs = min(cap(g, vec2(-0.05, 0.9), vec2(-0.1, 0.48), 0.08, 0.052), cap(g, vec2(-0.1, 0.48), vec2(-0.16, 0.07), 0.052, 0.034)); legs = min(legs, min(cap(g, vec2(0.05, 0.9), vec2(0.13, 0.48), 0.08, 0.052), cap(g, vec2(0.13, 0.48), vec2(0.14, 0.07), 0.052, 0.034)));
    legs = min(legs, min(cap(g, vec2(-0.18, 0.033), vec2(0.0, 0.02), 0.036, 0.018), cap(g, vec2(0.12, 0.033), vec2(0.31, 0.02), 0.036, 0.018))); INK(skin, legs);
    if (woman) { float d = cloth(g, 0.12, 1.24, vec2(-0.15, 0.17), vec2(-0.12, 0.12)); INK(robe, d); float net = min(abs(fract((g.x + g.y) * 13.0) - 0.5), abs(fract((g.x - g.y) * 13.0) - 0.5)) / 13.0; ink = mix(ink, mix(robe, GOLD, 0.6), within(net - 0.004) * within(d + 0.02) * step(g.y, 1.0)); }
    else { float d = cloth(g, 0.55, 1.0, vec2(-0.17, 0.28), vec2(-0.11, 0.12)); INK(LINEN, d); float pleat = abs(fract((g.x * (1.0 - (g.y - 0.55) * -0.5) - (g.y - 0.55) * 0.25) * 21.0) - 0.5) / 21.0; ink = mix(ink, LINEN * 0.74, within(pleat - 0.003) * within(d + 0.015)); INK(robe * 0.9, max(d, cloth(g, 0.6, 1.0, vec2(0.05, 0.2), vec2(0.0, 0.07)))); }
    INK(GOLD, box(g, vec2(0.0, 0.99), vec2(0.115, 0.024)));
    // The body from before, shoulders square; the broad collar.
    float chest = min(cloth(g, 1.0, 1.4, vec2(-0.1, 0.1), vec2(-0.2, 0.2)), seg(g, vec2(-0.19, 1.385), vec2(0.19, 1.385)) - 0.048); if (woman) chest = max(chest, 1.2 - g.y); INK(skin, chest);
    { float r = length(g - vec2(0.0, 1.5)); float d = max(r - 0.2, g.y - 1.47); float band = fract(r / 0.05); INK(r > 0.15 ? TURQ : r > 0.1 ? CARN : LAPIS, d); ink = mix(ink, GOLD, within(abs(band - 0.5) * -0.05 + 0.02) * within(d)); }
    // The near arm, held out: a staff, or a dish of incense.
    if (r3 < 0.72) { INK(GOLD, box(g, vec2(0.52, 0.9), vec2(0.014, 0.9))); if (beast) { INK(GOLD, min(cap(g, vec2(0.5, 1.78), vec2(0.62, 1.84), 0.03, 0.012), cap(g, vec2(0.5, 1.8), vec2(0.45, 1.9), 0.014, 0.008))); } INK(skin, min(cap(g, vec2(0.21, 1.36), vec2(0.34, 1.14), 0.045, 0.038), cap(g, vec2(0.34, 1.14), vec2(0.5, 1.24), 0.036, 0.034))); }
    else { INK(skin, min(cap(g, vec2(0.21, 1.36), vec2(0.36, 1.12), 0.045, 0.038), cap(g, vec2(0.36, 1.12), vec2(0.56, 1.3), 0.036, 0.028))); INK(GOLD, max(length(g - vec2(0.62, 1.44)) - 0.1, g.y - 1.42)); INK(CARN, cap(g, vec2(0.62, 1.43), vec2(0.63, 1.6), 0.035, 0.004)); }
    INK(GOLD, box(g, vec2(-0.235, 1.22), vec2(0.045, 0.018)));
    // The head in profile: a wig and an eye drawn round with black, or the face of the god.
    INK(skin, box(g, vec2(0.02, 1.48), vec2(0.045, 0.07)));
    if (!beast) {
      INK(SOOT, min(oval(g, vec2(-0.01, 1.67), vec2(0.125, 0.12)), cloth(g, woman ? 1.36 : 1.47, 1.66, vec2(-0.15, 0.0), vec2(-0.125, 0.02)))); INK(skin, min(max(oval(g, vec2(0.045, 1.63), vec2(0.095, 0.11)), 0.03 - g.x + (1.63 - g.y) * 0.25), cap(g, vec2(0.12, 1.645), vec2(0.152, 1.615), 0.02, 0.012)));
      INK(SOOT, seg(g, vec2(0.055, 1.652), vec2(0.115, 1.655)) - 0.011); INK(CARN * 0.7, seg(g, vec2(0.115, 1.575), vec2(0.135, 1.578)) - 0.006); INK(GOLD, box(g, vec2(-0.0, 1.725), vec2(0.115, 0.014)));
      if (woman) { INK(LAPIS, abs(g.x + 0.02) > 0.07 ? 1.0 : cap(g, vec2(-0.02, 1.8), vec2(-0.02, 1.98), 0.05, 0.03)); } else if (r2 > 0.55) { INK(LINEN, min(cap(g, vec2(-0.03, 1.76), vec2(-0.09, 2.04), 0.095, 0.035), length(g - vec2(-0.1, 2.09)) - 0.04)); }
    } else {
      { float d = cloth(g, 1.36, 1.7, vec2(-0.16, -0.02), vec2(-0.09, 0.06)); INK(LAPIS, d); ink = mix(ink, GOLD, within(abs(fract(g.y * 17.0) - 0.5) / 17.0 - 0.008) * within(d)); }
      if (who < 2.5) { INK(skin, min(min(cap(g, vec2(0.0, 1.66), vec2(0.07, 1.66), 0.085, 0.07), cap(g, vec2(0.08, 1.65), vec2(0.27, 1.6), 0.052, 0.024)), min(cap(g, vec2(-0.045, 1.71), vec2(-0.075, 1.94), 0.042, 0.006), cap(g, vec2(0.035, 1.72), vec2(0.03, 1.95), 0.04, 0.006)))); INK(GOLD, seg(g, vec2(0.06, 1.675), vec2(0.105, 1.67)) - 0.01); }
      else if (who < 3.5) { INK(LINEN, min(oval(g, vec2(0.035, 1.65), vec2(0.1, 0.095)), cap(g, vec2(0.0, 1.6), vec2(0.03, 1.5), 0.06, 0.05))); INK(rgb(120.0, 74.0, 40.0), max(oval(g, vec2(0.02, 1.68), vec2(0.105, 0.09)), 1.665 - g.y)); INK(GOLD, cap(g, vec2(0.125, 1.65), vec2(0.165, 1.585), 0.028, 0.004)); INK(SOOT, min(length(g - vec2(0.065, 1.66)) - 0.018, cap(g, vec2(0.065, 1.65), vec2(0.045, 1.55), 0.012, 0.006))); }
      else if (who < 4.5) { INK(LINEN, oval(g, vec2(0.03, 1.66), vec2(0.082, 0.072))); INK(SOOT, min(cap(g, vec2(0.1, 1.655), vec2(0.23, 1.6), 0.024, 0.015), cap(g, vec2(0.23, 1.6), vec2(0.285, 1.47), 0.015, 0.004))); INK(SOOT, length(g - vec2(0.06, 1.67)) - 0.014); }
      else { INK(rgb(206.0, 150.0, 82.0), min(oval(g, vec2(0.03, 1.65), vec2(0.105, 0.1)), min(oval(g, vec2(0.12, 1.62), vec2(0.055, 0.045)), length(g - vec2(-0.02, 1.745)) - 0.035))); INK(SOOT, min(length(g - vec2(0.07, 1.67)) - 0.014, length(g - vec2(0.17, 1.63)) - 0.014)); }
      if (who > 2.5) { INK(GOLD, length(g - vec2(0.0, 1.9)) - 0.135); INK(who > 3.5 && who < 4.5 ? LINEN : CARN * 1.15, length(g - vec2(0.0, 1.9)) - 0.112); }
    }
    aa = aa_; return vec4(ink, on); }`;

const WALLS = `
  float foot = bed; float below = side.x; bool step_ = side.y < -50.0; float T = step_ ? -100.0 - side.y : abs(side.y); bool art = side.y > 0.0; float u = side.z; vec2 q = vec2(u, foot); float fine = clamp(1.4 - aa * 40.0, 0.0, 1.0); float grit = vn(vec2(u, w.y) * 21.0); float lump = vn(q * 2.3 + 5.0); float drift = vn(q * 0.31 + 40.0);
  // Blocks, each course breaking the joints of the one under it: every one its own shade, dressed with a chisel along its grain.
  float row = floor(foot / 0.8); float along_ = u / 1.7 + mod(row, 2.0) * 0.5 + (h21(vec2(row, 4.0)) - 0.5) * 0.3; vec2 id = vec2(floor(along_), row); float luck = h21(id); vec2 b = vec2(fract(along_) * 1.7, foot - row * 0.8); float e = min(min(b.x, 1.7 - b.x), min(b.y, 0.8 - b.y)); float rag = vn(q * 9.0);
  vec3 stone = luck < 0.25 ? rgb(166.0, 128.0, 82.0) : luck < 0.5 ? rgb(184.0, 146.0, 98.0) : luck < 0.75 ? rgb(154.0, 118.0, 76.0) : rgb(194.0, 158.0, 110.0); float bedline = vn(vec2(u * 0.7 + luck * 30.0, foot * 11.0 + u * (luck - 0.5) * 1.6)); stone *= 0.9 + 0.13 * bedline + 0.1 * (drift - 0.5) + 0.1 * (grit - 0.5) * fine;
  float tool = abs(fract((b.x * 0.8 + b.y) * 13.0 + vn(q * 2.0) * 0.8) - 0.5) * step(0.45, fract(luck * 7.0)); stone *= 1.0 - 0.07 * smoothstep(0.36, 0.5, tool) * fine; float chip = smoothstep(0.1, 0.0, e - 0.09 * smoothstep(0.62, 0.8, vn(q * 3.1 + 8.0)));
  float joint = within(e - 0.007 - 0.012 * rag); col = stone * (1.0 - chip * 0.12); col = mix(col, rgb(74.0, 52.0, 34.0), joint * 0.8); relief = smoothstep(0.0, 0.05, e) * 0.02 + bedline * 0.006 - chip * 0.012 - smoothstep(0.36, 0.5, tool) * 0.002 * fine;
  if (!step_) {
    // The painted plaster: come away in sheets, crackled and thin where it is left.
    float loss = vn(q * vec2(0.42, 0.5) + 13.0) * 0.58 + vn(q * 1.6 + 3.0) * 0.27 + vn(q * 6.5) * 0.15; float left_ = 1.0 - smoothstep(0.597 - aa * 0.25, 0.599 + aa * 0.25, loss + smoothstep(0.5, 0.0, foot) * 0.06); float worn = smoothstep(0.42, 0.575, loss) * 0.4 + 0.22 * grit * fine + 0.12 * lump;
    vec3 ink = rgb(212.0, 182.0, 130.0) * (0.92 + 0.1 * lump); float on = 0.0; float s1 = 1.0; float top_ = T - 1.42; bool frieze = art && T > 4.6; float dim = 1.0;
    if (below < 0.13) { ink = GOLD * 0.86; dim = 0.8; }
    else if (below < 0.56) { float k = u / 0.17; float n = mod(floor(k), 4.0); ink = n < 1.0 ? LAPIS : n < 2.0 ? CARN : n < 3.0 ? TURQ : LAPIS; float d = abs(fract(k) - 0.5) * 0.17; float tip = max(d - 0.068, length(vec2(d, max(0.22 - below, 0.0))) - 0.07); ink = mix(LINEN * 0.92, ink, within(tip)); ink = mix(ink, GOLD, within(abs(d) - 0.006) * within(tip + 0.02)); }
    else if (below < 0.75) { float k = u / 0.5 + (below - 0.56) * 1.1; ink = mix(GOLD, CARN, within((abs(fract(k) - 0.5) - 0.11) * 0.5)); ink = mix(ink, LAPIS, within((abs(fract(k) - 0.5) - 0.045) * 0.5)); }
    else if (foot < 0.5) { ink = rgb(112.0, 58.0, 40.0) * (0.92 + 0.2 * lump); }
    else if (foot < 0.72) { ink = GOLD; }
    else if (!art) { left_ = 0.0; }
    else if (foot < 0.98) { float k = u / 0.4; float n = mod(floor(k), 3.0); vec2 c = vec2((fract(k) - 0.5) * 0.4, foot - 0.85); ink = mix(LINEN, n < 1.0 ? LAPIS : n < 2.0 ? TURQ : CARN, within(box(c, vec2(0.0), vec2(0.165, 0.095)))); ink = mix(ink, SOOT, within(abs(foot - 0.972) - 0.008)); }
    else if (frieze && below < 1.36) { // Bundles of reed tied at the neck, a row of them under the cornice.
      vec2 c = vec2((fract(u / 0.32) - 0.5) * 0.32, 1.36 - below); float n = mod(floor(u / 0.32), 3.0); float wide = c.y < 0.2 ? mix(0.085, 0.045, smoothstep(0.0, 0.2, c.y)) : c.y < 0.42 ? 0.045 + 0.055 * sin((c.y - 0.2) / 0.22 * 3.14) : mix(0.045, 0.115, smoothstep(0.42, 0.6, c.y)); float d = abs(c.x) - wide; vec3 main_ = n < 1.0 ? LAPIS : n < 2.0 ? TURQ : CARN;
      INK(main_, d); ink = mix(ink, LINEN, within(abs(fract(c.x / 0.05) - 0.5) * 0.05 - 0.005) * within(d + 0.01) * step(0.44, c.y)); INK(GOLD, max(min(abs(c.y - 0.2), abs(c.y - 0.43)) - 0.018, abs(c.x) - 0.062)); INK(CARN, length(c - vec2(0.0, 0.315)) - 0.032); }
    else {
      // Two rows of people walking to the end of the hall, the upper larger, a border between them; stars over those where there is wall to spare.
      float high = T > 6.9 ? min(1.45, (top_ - 3.98) / 2.36) : 0.0; bool up2 = foot > 3.86; float s = up2 ? high : 1.0; float base = up2 ? 3.98 : 1.06; float pan = up2 ? 2.4 : 1.6; float tall = 2.34 * s; vec2 g = vec2(mod(u, pan) - pan * 0.5, foot - base); float n = floor(u / pan); float who = h21(vec2(n, up2 ? 8.0 : 3.0) + 2.0); bool row_ = frieze || foot < min(T - 1.0, 3.4);
      if (foot > 3.44 && foot < 3.86) { float y = foot - 3.65; ink = GOLD; float k = u / 0.48; vec2 c = vec2((fract(k) - 0.5) * 0.48, y); float tri = abs(c.x) - (0.155 - y) * 0.77; if (abs(y) < 0.155) { ink = mix(TURQ, LAPIS, within(tri)); ink = mix(ink, GOLD, within(abs(tri) - 0.012)); ink = mix(ink, LINEN, within(length(c - vec2(0.0, -0.06)) - 0.034)); ink = mix(ink, CARN, within(length(vec2(abs(c.x) - 0.24, c.y - 0.07)) - 0.026)); } ink = mix(ink, SOOT, within(abs(abs(y) - 0.158) - 0.008)); }
      else if (!frieze && T < 4.6) { // A low wall has one line of writing.
        if (foot < T - 0.98) { vec2 c = vec2(u / 0.52, (foot - 1.08) / 0.5); if (c.y > 0.0 && c.y < 1.0) INK(h21(vec2(floor(c.x), 5.0)) > 0.62 ? CARN : LAPIS, letter(vec2(fract(c.x) - 0.5, c.y - 0.5) * 1.12, h21(vec2(floor(c.x), 9.0))) * 0.46); INK(GOLD, abs(foot - 1.64) - 0.018); } else left_ = 0.0; }
      else if (foot < 3.44 || (up2 && high > 0.8 && g.y < tall)) {
        vec2 f = (g - vec2(-0.12 * s, 0.0)) / s; INK(CARN * 0.8, abs(g.y - 0.0) - 0.014);
        if (who < 0.8) { vec4 man = folk(f, s, fract(who * 1.25 + 0.001 + h21(vec2(n, 31.0)) * 0.7)); ink = mix(ink, man.rgb, man.a); on = man.a; vec2 c = vec2((g.x - (pan * 0.5 - 0.15 * s)) / (0.25 * s), g.y / (0.27 * s) - 2.6); // Their names, beside their faces.
          if (abs(c.x) < 0.5 && c.y > 0.0 && c.y < 6.0) INK(LAPIS * 0.9, letter(vec2(c.x, fract(c.y) - 0.5) * 1.1, h21(vec2(n * 7.0 + floor(c.y), up2 ? 2.0 : 6.0))) * 0.24 * s); if (g.y > 0.62 * s) INK(CARN * 0.8, abs(g.x - pan * 0.5 + 0.3 * s) - 0.008 * s); }
        else { // Or columns of writing, ruled off in red.
          float wide = pan / 4.0; float k = g.x / wide; vec2 c = vec2(fract(k) - 0.5, g.y / (wide * 0.96)); float l = h21(vec2(floor(k) + n * 5.0, floor(c.y) + (up2 ? 40.0 : 0.0))); if (g.y < tall - 0.1 && g.y > 0.05) { INK(l > 0.7 ? CARN : l > 0.45 ? TURQ * 0.8 : LAPIS, letter(vec2(c.x, fract(c.y) - 0.5) * 1.22, fract(l * 13.0)) * wide / 1.22); } INK(CARN * 0.8, (0.5 - abs(c.x)) * wide - 0.009); }
      } else if (frieze) { // Gold stars on the dark.
        float lo = up2 && high > 0.8 ? 3.98 + tall : 3.86; if (foot - lo > 0.06) { ink = mix(LAPIS * 0.72, LAPIS * 0.9, lump); vec2 c = q / 0.34; c.x += mod(floor(c.y), 2.0) * 0.5; vec2 o = fract(c) - 0.5; float a = atan(o.x, o.y); float r = length(o); float st = r - 0.3 / (1.0 + 1.6 * abs(sin(a * 2.5))) ; ink = mix(ink, GOLD, within(st * 0.34)); ink = mix(ink, CARN, within((r - 0.05) * 0.34)); } else ink = GOLD; }
    }
    ink = mix(ink, ink * 0.55 + stone * 0.45, clamp(worn, 0.0, 0.75)) * dim; float cr = splits(q * 2.1 + 3.0) / 2.1; ink *= 1.0 - 0.3 * within(cr - 0.004) * smoothstep(0.54, 0.62, vn(q * 0.8 + 9.0)) * fine;
    float rim = smoothstep(0.56, 0.592, loss) * left_; ink *= 1.0 + rim * 0.12; col = mix(col, ink, left_); relief = mix(relief, 0.03 + on * 0.004 + lump * 0.004, left_);
  }
  // Dust on every ledge, dirt that has crept up from the floor, streaks down from the joints of the cornice, soot over the lamps.
  col = mix(col, rgb(206.0, 172.0, 118.0), smoothstep(0.5, 0.9, up) * 0.75); col *= 1.0 - 0.25 * smoothstep(0.42, 0.0, foot + (lump - 0.5) * 0.3); float run = smoothstep(0.62, 0.78, vn(vec2(u * 2.6, foot * 0.16))) * smoothstep(3.6, 0.8, below); col *= 1.0 - run * 0.2;
  col *= mix(0.74, 1.0, smoothstep(0.0, 1.3, foot)) * mix(1.0, 0.86, smoothstep(5.0, 11.0, foot)) * (1.0 - 0.3 * smoothstep(0.9, 0.7, below) * smoothstep(0.56, 0.74, below));
  vec3 lamp = lampOn(p); glow = lin(col) * lamp * mix(1.0, 0.45, smoothstep(2.0, 8.0, foot)) * 0.52;`;

const LINES = V.tunnels.map(([a, b, hw]) => ({ A: R[a], B: R[b], hw }));
/** How far inside a square room p is. */
const inside = (r) => `(${f1(r.r)} - max(abs(p.x - ${f1(r.x)}), abs(p.y - ${f1(r.z)})))`;

const GROUND = `
  vec4 lay = texture2D(uLay, ${uvOf(LAY)}); float edge = lay.x * ${f1(FAR)}; vec3 lamp = lampOn(p); float fine = clamp(1.5 - aa * 60.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 26.0, 0.0, 1.0); float mid = vn(p * 0.27 + 21.0); float lump = vn(p * 3.1 + 11.0); float grit = vn(p * 19.0) * 0.6 + vn(p * 43.0) * 0.4; float rag = vn(p * 8.0);
  vec2 d = p - vec2(${f1(SUN[0])}, ${f1(SUN[1])}); float r = length(d); float inn = ${inside(R.sanctum)}; bool hall = inn > 0.0 && top < 0.5; float shine = 0.0;
  // Flags a stride and a half across, squared to the halls: each its own shade, its grain run one way or the other.
  vec2 f = p / 1.5; vec2 id = floor(f); vec2 e = min(fract(f), 1.0 - fract(f)) * 1.5; float luck = h21(id); float side_ = min(e.x, e.y); vec2 g = luck > 0.5 ? p : p.yx; float grain = vn(vec2(g.x * 0.8 + luck * 40.0, g.y * 9.0 + g.x * (luck - 0.5))); vec3 stone = mix(rgb(150.0, 120.0, 82.0), rgb(190.0, 158.0, 112.0), clamp(luck * 0.7 + mid * 0.6 - 0.15, 0.0, 1.0));
  float dress = 0.0; vec3 tint = vec3(1.0);
  if (${inside(R.jars)} > 0.0) tint = vec3(0.8, 0.98, 0.86); else if (${inside(R.treasury)} > 0.0) tint = vec3(1.12, 0.98, 0.68); else if (${inside(R.linen)} > 0.0) tint = vec3(1.08, 1.06, 1.02); else if (hall) tint = vec3(0.82, 0.78, 0.8); else if (${inside(R.mirror)} > 0.0) tint = vec3(0.6, 0.74, 0.92);
  stone *= tint * (0.94 + 0.06 * grain + 0.12 * (grit - 0.5) * fine + 0.08 * (lump - 0.5));
  { vec2 c = p * 7.0; vec2 k = floor(c); vec2 o = fract(c) - 0.5 - (vec2(h21(k + 2.0), h21(k + 6.0)) - 0.5) * 0.6; stone *= 1.0 - 0.22 * within((length(o * vec2(1.0, 1.6)) - 0.13 * h21(k + 4.0)) / 7.0) * step(0.62, h21(k + 11.0)) * close_; }
  float crack = splits(p * 0.62 + luck * 0.0 + (vec2(vn(p * 1.7), vn(p * 1.7 + 6.0)) - 0.5) * 0.3) / 0.62; crack = within(crack - 0.005 - 0.012 * rag) * step(0.7, h21(id + 60.0)) * close_; float worn = smoothstep(0.0, 0.09, side_ - 0.05 * smoothstep(0.55, 0.8, vn(p * 2.1 + 30.0)));
  float joint = within(side_ - 0.011 - 0.012 * rag); col = stone * mix(0.86, 1.0, worn); relief = worn * 0.03 + grain * 0.005 + (luck - 0.5) * dot(fract(f) - 0.5, vec2(0.05, 0.035)) + grit * 0.001 * fine;
  vec3 ink = vec3(0.0); float on = 0.0; float flake = vn(p * 0.5 + 13.0) * 0.5 + vn(p * 1.9) * 0.28 + vn(p * 5.3) * 0.14 + rag * 0.08; float wear = smoothstep(0.583 - aa * 0.25, 0.587 + aa * 0.25, flake) * 0.9 + 0.1 * smoothstep(0.4, 0.6, flake);
  float heap_ = vn(p * 0.17 + 3.0) * 0.6 + vn(p * 0.7) * 0.25 + lump * 0.12 + rag * 0.03 + smoothstep(2.2, 0.2, edge) * 0.12; float sand = smoothstep(0.545, 0.585, heap_);
  if (top > 0.5 && top < 1.5) { // The tops of the walls: rough blocks, the dust lying on them.
    vec2 t = p / 1.7; t.x += mod(floor(t.y), 2.0) * 0.5; float k = h21(floor(t) + 7.0); vec2 te = min(fract(t), 1.0 - fract(t)) * 1.7; col = mix(rgb(142.0, 110.0, 72.0), rgb(172.0, 138.0, 94.0), k) * (0.9 + 0.14 * lump); joint = within(min(te.x, te.y) - 0.014 - 0.02 * rag); crack = 0.0; relief = smoothstep(0.0, 0.08, min(te.x, te.y)) * 0.03 + lump * 0.012; sand = smoothstep(0.4, 0.62, mid * 0.7 + lump * 0.3); }
  else if (top > 1.5) { col = mix(rgb(52.0, 70.0, 84.0), rgb(74.0, 96.0, 106.0), luck) * (0.8 + 0.3 * lump); sand *= 0.4; }
  else if (hall) {
    // The sun in the Sanctum's floor, the eye in the middle of it: gold cut into dark stone, and it brightens and dims.
    float day = 0.55 + 0.45 * sin(uTime * 0.7 - r * 0.34); float ang = atan(d.y, d.x) / 6.2832; float sq = max(abs(d.x), abs(d.y));
    if (r < 5.4) { ink = LAPIS * (0.62 + 0.2 * lump); on = 1.0; vec2 y = vec2(d.x, -d.y) / 4.4; float aa_ = aa; aa /= 4.4; float upper = y.y - 0.5 * (1.0 - y.x * y.x); float lower = -y.y - 0.4 * (1.0 - y.x * y.x); float lens = max(upper, lower);
      INK(LINEN, lens); INK(GOLD * 0.9, max(length(y - vec2(0.0, 0.06)) - 0.33, lens)); INK(TURQ, max(length(y - vec2(0.0, 0.06)) - 0.29, lens)); float rays = abs(fract(atan(y.y - 0.06, y.x) / 6.2832 * 24.0) - 0.5); ink = mix(ink, TURQ * 0.6, step(0.3, rays) * within(max(length(y - vec2(0.0, 0.06)) - 0.29, lens))); INK(SOOT, length(y - vec2(0.0, 0.06)) - 0.14); INK(LINEN, length(y - vec2(-0.05, 0.13)) - 0.03);
      float lid = min(max(abs(upper) - 0.05, abs(y.x) - 1.02), max(abs(lower) - 0.034, abs(y.x) - 1.02)); lid = min(lid, cap(y, vec2(0.92, 0.04), vec2(1.17, 0.0), 0.045, 0.012)); float brow = max(abs(y.y - 0.84 + y.x * y.x * 0.3) - 0.055 * (1.0 - 0.5 * abs(y.x)), abs(y.x) - 0.86);
      float tear = cap(y, vec2(-0.12, -0.38), vec2(-0.2, -1.02), 0.06, 0.015); vec2 c = y - vec2(0.62, -0.7); float curl = max(abs(length(c) - 0.17) - 0.035, -max(c.x + c.y * 0.2, -c.y - 0.02)); curl = min(curl, cap(y, vec2(0.14, -0.39), vec2(0.5, -0.86), 0.045, 0.035)); float gold = min(min(lid, brow), min(tear, curl)); INK(SOOT, gold - 0.022); INK(GOLD, gold); shine = within(gold); aa = aa_; }
    else if (r < 10.0 && r > 5.9) { // Petals of light, a gold thread down each, lapis between.
      float n = 16.0; float a = (fract(ang * n) - 0.5) * 6.2832 * r / n; float t = (r - 5.9) / 3.7; float wide = 1.12 * (1.0 + t * 0.55) * sqrt(max(1.0 - t * t, 0.0)); float k = abs(a) - wide; ink = LAPIS * (0.62 + 0.2 * lump); on = 1.0; if (t < 1.0) { INK(GOLD, k); INK(CARN * 0.86, k + 0.09); INK(GOLD * 0.96, abs(a) - wide * 0.45); INK(CARN * 0.6, abs(a) - 0.03); shine = within(k) * (1.0 - within(k + 0.09)) + within(abs(a) - wide * 0.45) * 0.6; }
      vec2 c = vec2((fract(ang * n + 0.5) - 0.5) * 6.2832 * r / n, r - 9.35); INK(LINEN, length(c) - 0.1); }
    else if (r > 10.4 && r < 12.2) { float n = 44.0; float k = ang * n; ink = LAPIS * (0.5 + 0.16 * lump); on = 1.0; float l = letter(vec2((fract(k) - 0.5) * 6.2832 * r / n / 1.42, (11.3 - r) / 1.42), h21(vec2(floor(k), 2.0))) * 1.42; INK(GOLD, l); shine = within(l) * 0.8; ink = mix(ink, GOLD * 0.7, within((0.5 - abs(fract(k) - 0.5)) * 6.2832 * r / n - 0.014)); }
    else if (r > 13.0 && r < 13.8) { float k = ang * 72.0; float n = mod(floor(k), 3.0); vec2 c = vec2((fract(k) - 0.5) * 6.2832 * r / 72.0, r - 13.4); ink = LINEN * 0.9; on = 1.0; INK(n < 1.0 ? CARN : n < 2.0 ? TURQ : LAPIS, box(c, vec2(0.0), vec2(0.5, 0.33))); }
    float ring = min(min(abs(r - 5.65) - 0.25, abs(r - 10.2) - 0.2), min(abs(r - 12.6) - 0.4, abs(r - 13.92) - 0.1)); float bead = abs(r - 12.6) - 0.24; INK(GOLD, ring); INK(TURQ * 0.8, max(bead, (abs(fract(ang * 144.0) - 0.5) * 6.2832 * r / 144.0) - 0.21)); if (ring < 0.0) shine = max(shine, within(ring) * (bead < 0.0 ? 0.3 : 0.7)); ink = mix(ink, SOOT, within(abs(ring) - 0.025));
    // A border squared to the hall, gold on both sides of a run of lotus.
    if (abs(sq - 19.2) < 0.75) { vec2 c = abs(d.x) > abs(d.y) ? d.yx : d; c = vec2((fract(c.x / 0.8) - 0.5) * 0.8, sq - 19.2); ink = LAPIS * 0.62; on = within(abs(sq - 19.2) - 0.72); float leaf = max(length(vec2(abs(c.x) + 0.16, c.y + 0.1)) - 0.42, -0.36 - c.y); INK(TURQ, leaf); INK(LINEN, max(length(vec2(abs(c.x) + 0.1, c.y + 0.12)) - 0.26, -0.34 - c.y)); INK(CARN, length(vec2(abs(c.x) - 0.4, c.y - 0.16)) - 0.08); INK(GOLD, 0.44 - abs(sq - 19.2)); }
    ink *= 0.92 + 0.14 * vn(p * 6.0) + 0.1 * (grit - 0.5) * fine; shine *= day * (0.75 + 0.5 * vn(p * 5.0 + 3.0)); wear = smoothstep(0.648 - aa * 0.25, 0.652 + aa * 0.25, flake) * 0.9 + 0.1 * smoothstep(0.45, 0.64, flake); sand *= smoothstep(9.0, 15.0, r);
  } else {
    // The painted border either side of the way: rosettes and lozenges between two gold rules.
    float far = 99.0; float run = 0.0; vec2 q;
    ${LINES.map(({ A, B }) => {
      const [on, off, lo, hi, mid] = A.x === B.x ? ['y', 'x', Math.min(A.z, B.z), Math.max(A.z, B.z), A.x] : ['x', 'y', Math.min(A.x, B.x), Math.max(A.x, B.x), A.z];
      return `q = vec2(abs(p.${off} - ${f1(mid)}), max(${f1(lo)} - p.${on}, p.${on} - ${f1(hi)})); if (max(q.x, q.y) < far) { far = max(q.x, q.y); run = q.y > q.x ? p.${off} : p.${on}; }`;
    }).join('\n    ')}
    if (far > 1.7 && far < 2.9 && ${inside(R.mirror)} < 0.0) { vec2 c = vec2((fract(run / 0.8) - 0.5) * 0.8, far - 2.3); float n = mod(floor(run / 0.8), 2.0); ink = LAPIS; on = within(abs(c.y) - 0.42); float a = atan(c.y, c.x); float rr = length(c); if (n < 1.0) { INK(LINEN, rr - 0.17 - 0.045 * cos(a * 8.0)); INK(CARN, rr - 0.075); } else { float lo = abs(c.x) * 0.62 + abs(c.y) - 0.2; INK(TURQ, lo * 0.85); INK(GOLD, abs(lo) * 0.85 - 0.018); INK(CARN, lo * 0.85 + 0.12); } INK(GOLD, abs(abs(c.y) - 0.35) - 0.07); ink = mix(ink, SOOT, within(abs(abs(c.y) - 0.272) - 0.01)); }
    // Lapis and gold round the brink of the moon's pool.
    float brink = max(abs(p.x - ${f1(R.mirror.x)}), abs(p.y - ${f1(R.mirror.z)})) - ${f1(POOL)}; if (brink > -0.1 && brink < 1.3) { INK(LAPIS * 0.8, abs(brink - 0.62) - 0.5); float k = p.x + p.y; vec2 c = vec2((fract((abs(p.x - ${f1(R.mirror.x)}) > abs(p.y - ${f1(R.mirror.z)}) ? p.y : p.x) / 1.0) - 0.5), brink - 0.62); INK(LINEN, max(length(c) - 0.24, -max(length(c - vec2(0.0, 0.12)) - 0.22, -1.0))); INK(rgb(150.0, 172.0, 186.0), abs(abs(brink - 0.62) - 0.44) - 0.06); wet = smoothstep(1.6, 0.1, brink + (lump - 0.5)); }
  }
  on *= 1.0 - wear * 0.92; ink = mix(ink, stone, 0.06 + 0.12 * lump); col = mix(col, ink, on * 0.96); shine *= 1.0 - wear * 0.92; col = mix(col, rgb(70.0, 50.0, 34.0) * tint, max(joint * mix(0.8, hall ? 0.25 : 0.45, on), crack * 0.6)); relief -= joint * 0.012 + crack * 0.008;
  // The dune, come in over it: thin at its edges, combed by a wind that is long gone.
  float comb = sin((p.y + p.x * 0.45 + vn(p * 0.6) * 2.0) * 9.5) * 0.5 + 0.5; vec3 dune = mix(rgb(196.0, 158.0, 98.0), rgb(230.0, 194.0, 130.0), mid * 0.4 + comb * 0.35 + 0.25 * smoothstep(0.56, 0.7, heap_)) * (0.95 + 0.1 * (grit - 0.5) * fine); sand *= top > 0.5 ? 0.5 : mix(1.0, 0.82, on); col = mix(col, dune * mix(vec3(1.0), tint, 0.5), sand); relief = mix(relief, 0.036 + comb * 0.012 + 0.03 * smoothstep(0.55, 0.66, heap_), sand);  shine *= 1.0 - sand;
  float dust = smoothstep(0.35, 0.65, lump) * smoothstep(0.38, 0.52, vn(p * 0.17 + 3.0) * 0.62 + vn(p * 0.7) * 0.38) * (1.0 - sand); col = mix(col, rgb(204.0, 168.0, 110.0), dust * 0.13);
  col *= mix(0.55, 1.0, smoothstep(0.0, 1.6, edge)) * (1.0 - wet * 0.3); if (top > 0.5) col *= 0.84;
  glow = lin(col) * lamp * 0.5 + vec3(1.0, 0.36, 0.025) * shine * 0.34 + wet * vec3(0.012, 0.022, 0.034);`;

/* ------------------------------------------------ how it is built ------------------------------------------------ */

/** A face's moulding from foot to top, strip by strip: [from (0 foot, 1 top), metres from there, how far out, which way it tips]. */
const HALL_WALL = [
  [[0, -0.05, 0.11, 0], [0, 0.46, 0.09, 0]], [[0, 0.46, 0.09, 1.4], [0, 0.52, 0.04, 1.4]], [[0, 0.52, 0.04, 0], [1, -0.74, 0, 0]],
  [[1, -0.74, 0, -1.3], [1, -0.71, 0.06, -0.7], [1, -0.65, 0.09, 0], [1, -0.59, 0.06, 0.7], [1, -0.56, 0.01, 1.3]],
  [[1, -0.56, 0.01, 0], [1, -0.34, 0.04, -0.3], [1, -0.2, 0.12, -0.8], [1, -0.13, 0.24, -1.6]], [[1, -0.13, 0.26, 0], [1, 0, 0.26, 0]], [[1, 0, 0.26, 20], [1, 0.002, 0, 20]],
];
const STEP_WALL = [[[0, -0.05, 0, 0], [1, -0.2, 0, 0]], [[1, -0.2, 0, -20], [1, -0.2, 0.07, -20]], [[1, -0.2, 0.07, 0], [1, 0, 0.07, 0]], [[1, 0, 0.07, 20], [1, 0.002, 0, 20]]];
/** How far one panel of the paintings runs: three people of the lower row, two of the upper. */
const PANEL = 4.8;
const PARTS = 9;

/** The land's faces: { ground, cliff }, lists as easedLand.js's `landMeshes` takes them, over the heights `L` of cells of a `kind` (0 floor, 1 rock, 2 the pool's bed). */
function cutStone(L, kind) {
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const part = (z) => Math.min(PARTS - 1, Math.floor((z * PARTS) / D));
  const heap = (attrs) => Array.from({ length: PARTS }, () => ({ pos: [], nor: [], idx: [], ...Object.fromEntries(attrs.map((a) => [a, []])) }));
  /** How high the cell (x, z) stands at its corner (vx, vz): what differs by less than a step runs together, so a floor climbs evenly. */
  const cornerY = (x, z, vx, vz) => {
    const own = cell(x, z);
    let [sum, n] = [0, 0];
    for (const [ax, az] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]]) {
      const c = cell(ax, az);
      if (c < 0 || kind[c] !== kind[own] || Math.abs(L[c] - L[own]) > 0.7) continue;
      sum += L[c];
      n += 1;
    }
    return sum / n;
  };
  const corners = (x, z) => [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([vx, vz]) => cornerY(x, z, vx, vz));

  /* Floors and tops, in as large squares as lie flat. */
  const ground = heap(['kind']);
  const done = new Uint8Array(W * D);
  const level = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    level[i] = corners(x, z).every((y) => Math.abs(y - L[i]) < 1e-4) ? 1 : 0;
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    if (done[i]) continue;
    const like = (c) => c >= 0 && !done[c] && level[c] && kind[c] === kind[i] && L[c] === L[i];
    let [w, d] = [1, 1];
    if (level[i]) {
      while (x + w < W && like(i + w)) w++;
      grow: while (z + d < D && part(z + d) === part(z)) {
        for (let k = 0; k < w; k++) if (!like(i + d * W + k)) break grow;
        d++;
      }
    }
    for (let j = 0; j < d; j++) for (let k = 0; k < w; k++) done[i + j * W + k] = 1;
    const o = ground[part(z)];
    const base = o.pos.length / 3;
    const ys = level[i] ? [L[i], L[i], L[i], L[i]] : corners(x, z);
    [[x, z], [x, z + d], [x + w, z + d], [x + w, z]].forEach(([vx, vz], k) => {
      o.pos.push(OX + vx, ys[k] + 0.02, OZ + vz);
      o.nor.push(0, 1, 0);
      o.kind.push(kind[i]);
    });
    o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /* Walls: straight runs, mitred where they turn. */
  const cliff = heap(['bed', 'side']);
  const steps = (a, b) => a >= 0 && b >= 0 && L[b] - L[a] > 0.9;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    // To the right as one faces the wall.
    const [rx, rz] = [-dz, dx];
    const across = dz !== 0;
    const [lines, long] = across ? [D, W] : [W, D];
    const xz = (line, t) => (across ? [t, line] : [line, t]);
    for (let line = 0; line < lines; line++) for (let t = 0; t < long; t++) {
      const face = (n) => {
        const [x, z] = xz(line, n);
        const [lo, hi] = [cell(x, z), cell(x + dx, z + dz)];
        return n < long && steps(lo, hi) ? { x, z, lo, hi, was: kind[lo] } : null;
      };
      const first = face(t);
      if (!first) continue;
      let end = t + 1;
      for (let f = face(end); f && f.was === first.was; f = face(end)) end++;
      // The whole of it, corner to corner. Across a hall they walk in from both ends; down one, to the north.
      const len = end - t;
      const room = V.rooms.find((r) => Math.abs((across ? r.x : r.z) - (t + end) / 2) < 1 && Math.abs((across ? r.z : r.x) - line) < r.r + 2);
      const mid = across && room && first.was === 0 ? Math.round((t + end) / 2) : null;
      const hall = V.rooms.reduce((a, r) => (Math.hypot(r.x - first.x, r.z - first.z) < Math.hypot(a.x - first.x, a.z - first.z) ? r : a));
      const reach = mid === null ? len : len / 2;
      const panels = Math.round(reach / PANEL);
      const k = panels ? (panels * PANEL) / reach : 1;
      const along = (v) => k * (mid !== null ? reach - Math.abs(v - mid) : !across ? end - v : (t + end) / 2 < hall.x ? v - t : end - v);
      for (let a = t; a < end; ) {
        const f = face(a);
        const flat = level[f.lo] && level[f.hi];
        let b = a + 1;
        while (flat && b < end && b !== mid) {
          const g = face(b);
          if (!level[g.lo] || !level[g.hi] || L[g.lo] !== L[f.lo] || L[g.hi] !== L[f.hi]) break;
          b++;
        }
        const o = cliff[part(f.z)];
        // Its two ends, left and right: where, how high the floor and the top are there, and which way it is mitred.
        const forward = (across ? rx : rz) > 0;
        const ends = (forward ? [a, b] : [b, a]).map((v, s) => {
          const q = face(Math.min(v, b - 1) === v ? v : v - 1);
          const [hx, hz] = [q.x + dx, q.z + dz];
          const vx = across ? v : q.x + (dx > 0 ? 1 : 0);
          const vz = across ? q.z + (dz > 0 ? 1 : 0) : v;
          const o1 = s ? 1 : -1;
          const [nlo, nhi] = [cell(q.x + rx * o1, q.z + rz * o1), cell(hx + rx * o1, hz + rz * o1)];
          const turn = v !== t && v !== end ? 0 : steps(q.lo, nlo) ? -1 : nhi >= 0 && L[nhi] - L[q.lo] < 0.9 ? 1 : 0;
          // (Where the wall goes on higher or lower, the cornice stops short and shows its end.)
          const beyond = face(v === b ? b : a - 1);
          const stops = first.was === 0 && !turn && (v === t || v === end || Math.abs(L[beyond.hi] - L[q.hi]) > 0.3);
          return { vx, vz, foot: cornerY(q.x, q.z, vx, vz), top: cornerY(hx, hz, vx, vz) + 0.02, out: turn * o1, v, stops: stops ? o1 : 0 };
        });
        // (Painted, bare, or a step in the rock with no moulding: see `side` in WALLS.)
        const paint = (h) => (first.was !== 0 ? -100 - h : panels ? h : -h);
        for (const strip of first.was === 0 ? HALL_WALL : STEP_WALL) strip.forEach(([from, y, out, tip], n) => {
          const base = o.pos.length / 3;
          for (const e of ends) {
            const m = e.out * out;
            const h = (from ? e.top : e.foot) + y;
            const l = Math.hypot(1, tip);
            o.pos.push(OX + e.vx + rx * m - dx * out, h, OZ + e.vz + rz * m - dz * out);
            o.nor.push(-dx / l, tip / l, -dz / l);
            o.bed.push(h - e.foot);
            o.side.push(e.top - h, paint(e.top - e.foot), along(e.v + (forward ? m : -m)));
          }
          if (n) o.idx.push(base - 2, base - 1, base + 1, base - 2, base + 1, base);
        });
        for (const e of ends) for (const strip of e.stops ? HALL_WALL.slice(3, 6) : []) strip.forEach(([, y, out], n) => {
          const base = o.pos.length / 3;
          for (const d of [0, out]) {
            o.pos.push(OX + e.vx - dx * d, e.top + y, OZ + e.vz - dz * d);
            o.nor.push(rx * e.stops, 0, rz * e.stops);
            o.bed.push(e.top + y - e.foot);
            o.side.push(-y, paint(e.top - e.foot), along(e.v) + d);
          }
          if (n) o.idx.push(base - 2, base - 1, base + 1, base - 2, base + 1, base);
        });
        a = b;
      }
      t = end - 1;
    }
  }
  return { ground, cliff };
}

/** The den's stone: see `land` in wardedDen.js. Returns its meshes. */
export function buildTombLand({ H, P, near, time, lampAt }) {
  const { open, wet } = P;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  const kind = Uint8Array.from(open, (o, i) => (o ? 0 : wet[i] ? 2 : 1));
  // (The floor as it was laid: H has the hollows feet have worn in it.)
  const L = Float32Array.from(H, (h, i) => (kind[i] === 0 ? near[i] : kind[i] === 2 ? near[i] - POOL_DEEP : h));
  const skin = cutStone(L, kind);
  const wall = nearest(FAR, (x, z) => cell(x, z) < 0 || kind[cell(x, z)] === 1);
  let own = 0;
  const higher = nearest(FAR, (x, z) => (cell(x, z) < 0 ? false : L[cell(x, z)] > own + 0.9));
  const lay = sheetOf(LAY, (cx, cz, x, z) => {
    const i = cz * W + cx;
    own = L[i];
    return [(kind[i] === 0 ? wall : higher)(cx, cz, x, z) / FAR, 0, 0, 1];
  });
  const lamps = sheetOf(LIT, (cx, cz, x, z) => [...lampAt(x, z).map((v) => v / 2), 1]);
  const uniforms = { uLay: { value: lay }, uLit: { value: lamps }, uTime: time };
  const groundMat = landMaterial({ key: 'riddletomb', ox: OX, oz: OZ, uniforms, head: HEAD, body: GROUND });
  const wallMat = landMaterial({ key: 'riddletomb', walls: true, ox: OX, oz: OZ, uniforms: { uLit: uniforms.uLit }, head: `${HEAD}${FOLK}`, body: WALLS, side: THREE.DoubleSide });
  return [...landMeshes(skin.ground, 'riddletomb-skin', groundMat), ...landMeshes(skin.cliff, 'riddletomb-walls', wallMat, { walls: true })];
}
