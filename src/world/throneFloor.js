import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { NOISE_GLSL, reachOf } from './denCraft.js';

/**
 * The floors of the two throne keeps. Two small sheets say how far each spot is from the walls and the pools, and how
 * much lamplight falls there; the pattern itself (slabs, borders, runner, what is inlaid before the throne) is drawn by
 * the shader, so an edge is as sharp under the hunter's feet as across the hall.
 */

/** Texels to the metre of the sheet of distances, and the farthest it tells, in metres. */
const PX = 4;
const FAR = 2.5;

const c3 = (hex) => `vec3(${[16, 8, 0].map((s) => (((hex >> s) & 255) / 255).toFixed(3)).join(', ')})`;
const colours = (list) => Object.entries(list).map(([k, hex]) => `#define ${k} ${c3(hex)}`).join('\n');

const TOOLS = `
  float aa;
  /** 1 inside a shape, by its distance (below zero inside), with an edge one pixel wide. */
  float within(float sd){ return clamp(0.5 - sd / aa, 0.0, 1.0); }
  float line(float d, float at, float half_){ return within(abs(d - at) - half_); }
  /** Metres from the middle of the nearest of n rays round a circle, at angle a and distance d; its sign says which side. */
  float ray(float a, float d, float n, float turn){ float t = fract(a / 6.2832 * n + turn + 0.5) - 0.5; return t * d * 6.2832 / n; }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a; vec2 l = b - a; return length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0)); }
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  /** Small set stones: their joints, faded out where they grow finer than the screen. */
  float setts(vec2 p, float size, out float luck){ vec2 q = p / size; luck = h21(floor(q)); vec2 e = min(fract(q), 1.0 - fract(q)) * size;
    return within(min(e.x, e.y) - size * 0.05) * clamp(1.4 - aa / size * 4.0, 0.0, 1.0); }
  /** Threads over and under. */
  float weave(vec2 p, float n){ vec2 q = p * n; float over = step(0.5, fract((floor(q.x) + floor(q.y)) * 0.5)); vec2 f = fract(q) - 0.5;
    return mix(1.0 - f.x * f.x * 3.0, 1.0 - f.y * f.y * 3.0, over) * clamp(1.6 - aa * n * 1.6, 0.0, 1.0) + 0.75 * (1.0 - clamp(1.6 - aa * n * 1.6, 0.0, 1.0)); }`;

const DAWN = `
${colours({ PALE_A: 0xe4dfd4, PALE_B: 0xc3c6d2, JOINT: 0x8f8c86, VEIN: 0x9aa2b8, GOLD: 0xd9a93e, GOLD_HI: 0xf6d77a, GOLD_LO: 0x9c6f22, BLUE: 0x2f5fb8, DEEP: 0x23488f, SKY: 0x8db4ee, WHITE: 0xf6f3ea })}
  /** Marble: cloud in it, and veins that part and meet. */
  vec3 marble(vec2 q, vec3 base){
    float cloud = vn(q * 0.8 + 40.0) * 0.6 + vn(q * 2.6) * 0.4;
    float bend = vn(q * 0.9) + 0.42 * vn(q * 2.7) + 0.16 * vn(q * 7.0);
    float vein = smoothstep(0.05, 0.0, abs(bend - 0.8)) * 0.5 + smoothstep(0.016, 0.0, abs(bend - 0.62)) * 0.4 + smoothstep(0.012, 0.0, abs(bend - 0.97)) * 0.35;
    return mix(mix(base, WHITE, cloud * 0.4), VEIN, vein * 0.75); }
  /** Gold let into the floor: bright down the side that takes the light. */
  vec3 gilt(float across){ return mix(GOLD_LO, GOLD_HI, clamp(0.55 + across, 0.0, 1.0)); }
  vec3 enamel(vec2 p){ float luck; float j = setts(p, 0.125, luck); return mix(mix(BLUE, DEEP, luck * 0.85 + 0.15 * vn(p * 0.8)), DEEP * 0.7, j * 0.7) + 0.05 * step(0.93, luck); }
  /** A cross with arms that widen. */
  float pattee(vec2 p, float r){ p = abs(p); return min(max(p.x - (0.16 * r + 0.26 * p.y), p.y - r), max(p.y - (0.16 * r + 0.26 * p.x), p.x - r)); }
  vec3 floorOf(vec2 p, float wall, float pool, out vec3 glow){
    glow = vec3(0.0);
    // Marble slabs two metres square, pale and blue-grey by turns, a blue stone set in gold where four of them meet.
    vec2 id = floor(p * 0.5);
    vec2 s = fract(p * 0.5) * 2.0;
    vec2 e = min(s, 2.0 - s);
    float luck = h21(id);
    vec3 c = marble(turned(floor(luck * 4.0) * 1.5708) * (s - 1.0) + id * 5.3, mix(PALE_A, PALE_B, step(0.5, fract((id.x + id.y) * 0.5))) * (0.97 + 0.05 * luck));
    float edge = min(e.x, e.y);
    float sunny = step(s.x + s.y, 2.0) * 2.0 - 1.0;
    c *= 1.0 + 0.09 * sunny * within(edge - 0.05);
    c = mix(c, JOINT, within(edge - 0.018));
    float corner = e.x + e.y;
    c = mix(c, gilt((s.x < 1.0 ? e.x : -e.x) * 1.4 + (s.y < 1.0 ? e.y : -e.y) * 1.4), within(corner - 0.47));
    c = mix(c, mix(DEEP, SKY, 0.16 + 0.34 * step(s.x, 1.0) * step(s.y, 1.0) + 0.14 * step(1.0, s.x) * step(s.y, 1.0)), within(corner - 0.36));

    // The runner up the middle: blue, bound in gold, a white cross every four metres and a lozenge between.
    float off = abs(p.x - MID);
    float rug = within(max(off - 2.3, max(RUG0 - p.y, p.y - RUG1)));
    if (rug > 0.0) {
      float al = fract(p.y / 4.0) * 4.0 - 2.0;
      float w = weave(p, 15.0);
      vec3 r = mix(DEEP, BLUE, 0.45 + 0.35 * w + 0.2 * vn(p * vec2(3.0, 0.7)));
      vec3 thread = mix(GOLD_LO, GOLD_HI, 0.35 + 0.5 * w);
      r = mix(r, thread, line(off, 1.72 + 0.09 * sin(p.y * 6.2832 * 0.75), 0.022) + 0.8 * within(length(vec2(off - 1.72, (fract(p.y * 1.5 + 0.0) - 0.5) / 1.5)) - 0.035));
      r = mix(r, mix(DEEP, BLUE, 0.2) * (0.7 + 0.3 * w), within(2.0 - off));
      r = mix(r, thread, line(off, 2.0, 0.03) + within(2.16 - off));
      float x = pattee(vec2(p.x - MID, al), 0.72);
      r = mix(r, thread, within(x - 0.06));
      r = mix(r, WHITE * (0.78 + 0.22 * w), within(x));
      float dia = off * 1.1 + abs(abs(al) - 2.0) * 0.9;
      r = mix(r, thread, line(dia, 0.62, 0.05) + within(dia - 0.2));
      // Trodden paler down the middle.
      r *= 1.0 + 0.07 * smoothstep(1.2, 0.0, off) * vn(p * 0.6);
      c = mix(c * (1.0 - 0.35 * within(off - 2.42)), r, rug);
    }

    // The cross on the chapel's floor.
    vec2 q = abs(p - vec2(MID, 91.5));
    float cross_ = min(max(q.x - 1.5, q.y - 7.4), max(q.y - 1.5, q.x - 11.0));
    if (cross_ < 0.4) {
      c = mix(c, gilt((p.y - 91.5) * -0.05), within(cross_ - 0.25));
      c = mix(c, enamel(p), within(cross_));
      c = mix(c, GOLD_HI, line(cross_, -0.24, 0.03));
      float m = length(q);
      float a = atan(p.y - 91.5, p.x - MID);
      c = mix(c, GOLD_LO, within(m - 1.32));
      c = mix(c, mix(GOLD, GOLD_HI, 0.5 + 0.5 * sin(a * 24.0)), within(m - 1.2));
      c = mix(c, WHITE, within(m - 0.5));
      c = mix(c, GOLD, within(pattee(p - vec2(MID, 91.5), 0.36)));
    }

    // Rings of blue and gold round the fountain, with sixteen rays.
    float well = length(p - WELL);
    if (well < 8.8) {
      float a = atan(p.y - WELL.y, p.x - WELL.x);
      float on = within(5.9 - well);
      vec3 r = enamel(p);
      float y = ray(a, well, 16.0, 0.0);
      r = mix(r, gilt(y > 0.0 ? 0.35 : -0.25), within(abs(y) - 0.75 * (1.0 - (well - 6.0) / 2.6)));
      y = ray(a, well, 16.0, 0.5);
      r = mix(r, SKY, within(length(vec2(y, well - 7.9)) - 0.13));
      r = mix(r, gilt(0.3), line(well, 6.0, 0.1) + line(well, 8.5, 0.1));
      c = mix(c, r, on * within(well - 8.6));
    }

    // The great sun before the throne.
    vec2 m = p - SUN;
    float d = length(m);
    if (d < 12.8) {
      float a = atan(m.y, m.x);
      vec3 r = gilt(0.2);
      r = mix(r, enamel(p), within(d - 12.4));
      r = mix(r, gilt(0.35), within(d - 12.0));
      // Its rim: four and twenty panels of white marble, a gold cross in each.
      float u = ray(a, d, 24.0, 0.5);
      float panel = floor(a / 6.2832 * 24.0);
      vec3 rim = marble(vec2(u, d) + panel * 7.0, WHITE);
      float seam = ray(a, d, 24.0, 0.0);
      rim = mix(rim, JOINT, within(abs(seam) - 0.025));
      rim = mix(rim, gilt(u > 0.0 ? 0.3 : -0.1), within(pattee(vec2(u, d - 10.4), 0.72)));
      r = mix(r, rim, within(d - 11.6));
      r = mix(r, gilt(0.3), within(d - 9.2));
      r = mix(r, enamel(p), within(d - 8.8));
      float shorter = ray(a, d, 8.0, 0.5);
      r = mix(r, mix(gilt(0.3), WHITE, shorter > 0.0 ? 0.55 : 0.2), within(max(abs(shorter) - 0.85 * (1.0 - (d - 3.2) / 3.8), d - 7.0)));
      float longer = ray(a, d, 8.0, 0.0);
      r = mix(r, longer > 0.0 ? GOLD_HI : mix(GOLD, GOLD_LO, 0.35), within(max(abs(longer) - 1.15 * (1.0 - (d - 3.2) / 5.6), d - 8.8)));
      r = mix(r, gilt(0.25), within(d - 3.2));
      r = mix(r, marble(m, WHITE), within(d - 3.0));
      r = mix(r, enamel(p), within(d - 2.0));
      r = mix(r, mix(GOLD, GOLD_HI, 0.6 + 0.4 * sin(a * 32.0) * smoothstep(0.3, 0.8, d)), within(d - 1.6));
      r = mix(r, GOLD_LO, line(d, 1.0, 0.03));
      c = mix(c, r, within(d - 12.6));
    }

    // A blue band between gold lines round every wall, with a white cord twisting along it.
    float band = within(abs(wall - 0.95) - 0.23);
    if (band > 0.0) {
      float cord = abs(wall - 0.95 - 0.1 * sin((p.x + p.y) * 6.2832));
      float twin = abs(wall - 0.95 + 0.1 * sin((p.x + p.y) * 6.2832));
      vec3 r = enamel(p);
      r = mix(r, SKY, within(twin - 0.022));
      r = mix(r, WHITE, within(cord - 0.022));
      c = mix(c, r, band);
    }
    c = mix(c, gilt(0.2), line(wall, 1.18, 0.07) + line(wall, 0.72, 0.06));

    // White setts between gold round the pools.
    if (pool < 0.9) {
      float l; float j = setts(p, 0.5, l);
      vec3 r = mix(marble(p * 0.7 + l * 9.0, WHITE), JOINT, j);
      r = mix(r, gilt(0.3), within(pool - 0.13) + within(0.62 - pool));
      c = mix(c, r, within(pool - 0.75));
    }
    return c;
  }`;

const HELL = `
${colours({ SLAB_A: 0x3a3943, SLAB_B: 0x26262d, JOINT: 0x0e0e12, VEIN: 0x504a58, IRON: 0x55555f, IRON_LO: 0x33333a, IRON_HI: 0x82828e, RED: 0x7a1814, DEEP: 0x480d0d, BONE: 0xb8ac92, LAVA: 0xff6a1a, EMBER: 0xffc070, DARK: 0x0b0b10, VIOLET: 0xa87ae8 })}
  /** Iron plate, scratched and rusted. */
  vec3 iron(vec2 p, vec3 base){
    float rust = smoothstep(0.55, 0.8, vn(p * 1.7 + 8.0) * 0.7 + vn(p * 6.0) * 0.3);
    return mix(base * (0.86 + 0.2 * vn(p * vec2(1.4, 19.0)) + 0.08 * vn(p * 30.0)), vec3(0.3, 0.16, 0.1), rust * 0.45); }
  /** The head of a rivet, lit from above. */
  void rivet(inout vec3 c, vec2 q, float r){ float d = length(q);
    c = mix(c, c * 0.45, within(d - r * 1.35));
    c = mix(c, mix(IRON_LO, IRON_HI, clamp(0.5 - (q.x + q.y) / r * 0.42, 0.0, 1.0)), within(d - r)); }
  vec3 floorOf(vec2 p, float wall, float pool, out vec3 glow){
    glow = vec3(0.0);
    vec2 rag = p + (vec2(vn(p * 3.1), vn(p * 3.1 + 17.0)) - 0.5) * 0.24 + (vec2(vn(p * 9.0), vn(p * 9.0 + 31.0)) - 0.5) * 0.07;
    // Black slabs laid in courses, chipped at the edge, some split, with fire in the cracks.
    float row = floor(p.y / 2.0);
    float lx = (p.x + mod(row, 2.0) * 1.5) / 3.0;
    vec2 id = vec2(floor(lx), row);
    vec2 s = vec2(fract(lx) * 3.0, fract(p.y / 2.0) * 2.0);
    vec2 e = min(s, vec2(3.0, 2.0) - s);
    float luck = h21(id + 3.0);
    float edge = min(e.x, e.y) - 0.05 * smoothstep(0.55, 0.85, vn(p * 4.0));
    float grit = vn(p * 2.2 + luck * 30.0) * 0.5 + vn(p * 7.0) * 0.3 + vn(p * 23.0) * 0.2;
    vec3 c = mix(SLAB_A, SLAB_B, luck * 0.75 + (grit - 0.5) * 0.7);
    c = mix(c, VEIN, smoothstep(0.03, 0.0, abs(vn(p * 1.1 + luck * 50.0) - 0.5)) * 0.35);
    c += 0.07 * within(edge - 0.1) * (s.y < 1.0 && e.y < e.x || s.x < 1.5 && e.x < e.y ? 1.0 : -0.5);
    c = mix(c, JOINT, within(edge - 0.04));
    float split = abs(vn(rag * 0.42) - 0.5) / max(length(vec2(vn(rag * 0.42 + vec2(0.05, 0.0)) - vn(rag * 0.42 - vec2(0.05, 0.0)), vn(rag * 0.42 + vec2(0.0, 0.05)) - vn(rag * 0.42 - vec2(0.0, 0.05)))) * 4.2, 0.1);
    float hot = smoothstep(0.5, 0.62, vn(p * 0.13 + 62.0));
    float wide = 0.05 + 0.05 * vn(p * 0.9);
    float beat = 0.8 + 0.2 * sin(uTime * 0.7 + p.x * 0.4 + p.y * 0.3);
    c = mix(c, DARK, within(split - wide * 1.9) * step(0.02, hot) * 0.9);
    vec3 fire = mix(vec3(0.75, 0.1, 0.01), vec3(1.0, 0.62, 0.2), smoothstep(wide, 0.0, split));
    glow += fire * within(split - wide * hot) * step(0.02, hot) * beat;
    glow += vec3(0.32, 0.06, 0.01) * exp(-split * 3.6) * hot * beat;

    // The runner: dark red, burnt through in places, bound in iron and toothed.
    float off = abs(p.x - MID);
    float burnt = vn(vec2(p.x * 1.1, p.y * 0.8) + 51.0) * 0.8 + vn(p * 5.0) * 0.14 + vn(p * 14.0) * 0.06;
    float rug = within(max(max(off - 2.3, max(RUG0 - p.y, p.y - RUG1)), (burnt - 0.735) * 1.4));
    float singe = smoothstep(0.6, 0.735, burnt);
    if (rug > 0.0) {
      float w = weave(p, 15.0);
      vec3 r = mix(DEEP, RED, 0.3 + 0.5 * w + 0.25 * vn(p * vec2(3.0, 0.7)));
      float tooth = abs(fract(p.y * 1.6) - 0.5) * 2.0;
      r = mix(r, DARK, within((2.14 - tooth * 0.42 - off) * 0.8));
      r = mix(r, BONE * 0.62, line(off, 2.14 - tooth * 0.42 - 0.05, 0.022));
      vec3 band = iron(p, IRON);
      rivet(band, vec2(off - 2.22, (fract(p.y * 1.6 + 0.5) - 0.5) / 1.6), 0.045);
      r = mix(r, band, within(2.14 - off));
      float al = fract(p.y / 6.0) * 6.0 - 3.0;
      vec2 m = vec2(p.x - MID, al);
      float d = length(m);
      float a = atan(m.y, m.x);
      vec3 pale = BONE * (0.62 + 0.38 * w);
      r = mix(r, pale, within(max(abs(ray(a, d, 8.0, 0.0)) - 0.2 * (1.25 - d), d - 1.2)) + within(max(abs(ray(a, d, 8.0, 0.5)) - 0.12 * (0.98 - d), d - 0.95)));
      r = mix(r, pale, within(d - 0.68));
      r = mix(r, DARK, within(d - 0.52));
      r = mix(r, RED, within(length(m * vec2(1.0, 2.4)) - 0.3));
      r = mix(r, DARK, within(length(m * vec2(3.4, 1.0)) - 0.2));
      r = mix(r, DARK, singe * 0.9);
      c = mix(c, r, rug);
      glow *= 1.0 - rug;
      glow += vec3(1.0, 0.36, 0.05) * smoothstep(0.71, 0.73, burnt) * rug * (0.6 + 0.4 * vn(p * 9.0 + uTime * 0.6));
    }

    // Round the brazier of the middle hall: a ring of iron with red fangs turned out.
    float well = length(p - WELL);
    if (well < 8.7) {
      float a = atan(p.y - WELL.y, p.x - WELL.x);
      vec3 r = mix(SLAB_B, DARK, 0.4 + grit * 0.3);
      float y = ray(a, well, 12.0, 0.0);
      r = mix(r, mix(RED, DEEP, y > 0.0 ? 0.0 : 0.7), within(max(abs(y) - 0.85 * (1.0 - (well - 6.0) / 2.5), 6.0 - well)));
      vec3 hoop = iron(p, IRON);
      rivet(hoop, vec2(ray(a, well, 48.0, 0.0), well < 7.0 ? well - 6.0 : well - 8.45), 0.06);
      r = mix(r, hoop, line(well, 6.0, 0.15) + line(well, 8.45, 0.15));
      float k = within(well - 8.6);
      c = mix(c, r, k);
      glow *= 1.0 - k;
      vec2 g = fract(p * 4.0) - 0.5;
      glow += vec3(0.9, 0.3, 0.05) * smoothstep(0.2, 0.05, length(g)) * step(0.965, h21(floor(p * 4.0))) * k * (0.5 + 0.5 * sin(uTime * 1.6 + h21(floor(p * 4.0) + 3.0) * 40.0));
    }

    // The black sun before the throne, violet fire round it and a ring of runes.
    vec2 m = p - SUN;
    float d = length(m);
    if (d < 13.0) {
      float a = atan(m.y, m.x) + sin(d * 2.2) * 0.02 + (vn(vec2(d * 1.6, 4.0)) - 0.5) * 0.05;
      vec3 r = iron(p, IRON);
      rivet(r, vec2(ray(a, d, 64.0, 0.0), d - 12.47), 0.05);
      r = mix(r, DARK, within(d - 12.35));
      float cell = floor(a / 6.2832 * 32.0);
      vec2 g = vec2(ray(a, d, 32.0, 0.5), d - 11.6);
      // A rune: its stave, and two or three strokes off it.
      float f0 = h21(vec2(cell, 1.0)); float f1 = h21(vec2(cell, 2.0)); float f2 = h21(vec2(cell, 3.0));
      float side = f0 > 0.5 ? 1.0 : -1.0;
      float rune = seg(g, vec2(-0.16 * side, -0.46), vec2(-0.16 * side, 0.46));
      rune = min(rune, seg(g, vec2(-0.16 * side, 0.44 - f1 * 0.3), vec2(0.24 * side, 0.12 - f1 * 0.2)));
      rune = min(rune, f1 > 0.4 ? seg(g, vec2(0.24 * side, 0.12 - f1 * 0.2), vec2(-0.16 * side, -0.14 - f2 * 0.2)) : seg(g, vec2(-0.16 * side, -0.02), vec2(0.22 * side, -0.36)));
      if (f2 > 0.6) rune = min(rune, seg(g, vec2(0.24 * side, -0.46), vec2(0.24 * side, 0.4)));
      vec3 violet = vec3(0.4, 0.17, 0.78) * (0.85 + 0.15 * sin(uTime * 0.9 + cell));
      vec3 lit = violet * (within(rune - 0.045) + 0.35 * exp(-max(rune, 0.0) * 9.0)) * within(abs(d - 11.6) - 0.72);
      r = mix(r, VIOLET, within(rune - 0.045) * within(abs(d - 11.6) - 0.72));
      r = mix(r, iron(p, IRON), within(d - 10.85));
      float luck1; float j = setts(vec2(a * 6.0, d), 0.8, luck1);
      vec3 bed = mix(mix(SLAB_A, SLAB_B, luck1 * 0.7 + grit * 0.4), JOINT, j * 0.8);
      r = mix(r, bed, within(d - 10.6));
      lit *= 1.0 - within(d - 10.6);
      float longer = abs(ray(a, d, 8.0, 0.0)) - 1.3 * (1.0 - (d - 5.0) / 5.6);
      float shorter = max(abs(ray(a, d, 8.0, 0.5)) - 0.9 * (1.0 - (d - 5.0) / 3.4), d - 8.4);
      float tongue = min(longer, shorter);
      tongue = min(tongue, d - 4.8);
      float in1 = within(d - 10.6);
      r = mix(r, DARK, within(tongue) * in1);
      float rim = exp(-abs(tongue) * 16.0);
      float hem = within(abs(tongue - 0.06) - 0.055);
      r = mix(r, VIOLET, hem * in1);
      lit += (violet * hem + violet * rim * 0.5) * in1;
      r = mix(r, mix(DARK, SLAB_B, 0.35 * grit), within(d - 4.0));
      lit += violet * 0.6 * line(d, 4.0, 0.03);
      float k = within(d - 12.6);
      c = mix(c, r, k);
      glow = mix(glow, lit, k);
    }

    // Iron plates, riveted, along the walls and round the lava.
    vec2 plate = min(fract(p * 0.5), 1.0 - fract(p * 0.5)) * 2.0;
    float at = min(plate.x, plate.y);
    if (wall < 1.1) {
      vec3 r = iron(p, IRON_LO);
      rivet(r, fract(p) - 0.5, 0.07);
      r = mix(r, JOINT, within(at - 0.02));
      r = mix(r, iron(p, IRON) * 1.12, within(0.78 - wall));
      r = mix(r, JOINT, line(wall, 0.78, 0.015));
      float k = within(wall - 0.9);
      c = mix(c, r, k);
      glow *= 1.0 - k;
    }
    if (pool < 1.0) {
      vec3 r = iron(p, IRON);
      rivet(r, vec2((fract(p.x + p.y) - 0.5) * 0.7, pool - 0.42), 0.07);
      r = mix(r, JOINT, within(at - 0.02));
      r = mix(r, IRON_LO * 0.7, within(pool - 0.16));
      float k = within(pool - 0.8);
      c = mix(c, r, k);
      glow = mix(glow, vec3(0.75, 0.16, 0.02) * exp(-pool * 6.0) * beat, k);
    }
    return c;
  }`;

/** `room` marks the floor's cells; `glowAt(x, z)` is the lamplight there as [r, g, b]. */
export function throneFloor({ V, holy, room, glowAt, time }) {
  const { w: W, d: D } = V;
  const wall = new Uint8Array(W * D);
  for (let i = 0; i < wall.length; i++) wall[i] = room[i] ? 0 : 1;
  const inner = reachOf(wall, W, D, 9);
  const wallAt = (x, z) => {
    const cx = Math.min(W - 1, Math.floor(x));
    const cz = Math.min(D - 1, Math.floor(z));
    if (wall[cz * W + cx]) return 0;
    if (inner[cz * W + cx] > 3) return FAR;
    let best = FAR;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const X = cx + i;
      const Z = cz + j;
      if (X < 0 || Z < 0 || X >= W || Z >= D || !wall[Z * W + X]) continue;
      best = Math.min(best, Math.hypot(Math.max(X - x, 0, x - X - 1), Math.max(Z - z, 0, z - Z - 1)));
    }
    return best;
  };
  const poolAt = (x, z) => {
    let best = FAR;
    for (const [x0, x1, z0, z1] of V.channels) best = Math.min(best, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
    return best;
  };
  const sheet = (w, h, at) => {
    const data = new Uint8Array(w * h * 4);
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) data.set([...at(x, z).map((v) => Math.min(255, Math.round(v * 255))), 255], (z * w + x) * 4);
    const t = new THREE.DataTexture(data, w, h);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  // Distances at the corners of a grid, so a wall's own line is told exactly.
  const reach = sheet(W * PX + 1, D * PX + 1, (x, z) => [wallAt(x / PX, z / PX) / FAR, poolAt(x / PX, z / PX) / FAR, 0]);
  const lamps = sheet(W + 1, D + 1, (x, z) => [...glowAt(Math.min(x, W - 1), Math.min(z, D - 1))].map((v) => v / 4));

  // One strip to each unbroken run of floor.
  const pos = [];
  const idx = [];
  for (let z = 0; z < D; z++) {
    let from = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && room[z * W + x] && !V.inChannel(x + 0.5, z + 0.5);
      if (on && from < 0) from = x;
      if (on || from < 0) continue;
      const b = pos.length / 3;
      for (const [X, Z] of [[from, z], [from, z + 1], [x, z + 1], [x, z]]) pos.push(V.ox + X, V.floor + 0.012, V.oz + Z);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      from = -1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = toonMaterial();
  const f = (v) => v.toFixed(3);
  const well = V.posts.find((p) => p[3] === 'fountain');
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: time, uReach: { value: reach }, uLamps: { value: lamps } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFloor = position.xz - vec2(${f(V.ox)}, ${f(V.oz)});`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFloor; uniform float uTime; uniform sampler2D uReach; uniform sampler2D uLamps;
        #define MID ${f(V.mid)}
        #define RUG0 ${f(V.dais.z1)}
        #define RUG1 ${f(D - 13)}
        #define SUN vec2(${f(V.ring.x - V.ox)}, ${f(V.ring.z - V.oz)})
        #define WELL vec2(${well ? `${f(well[0])}, ${f(well[1])}` : '-99.0, -99.0'})
        ${NOISE_GLSL}
        ${TOOLS}
        ${holy ? DAWN : HELL}`)
      .replace('#include <map_fragment>', `
        aa = max(max(length(dFdx(vFloor)), length(dFdy(vFloor))), 1e-4) * 0.8;
        vec3 far_ = texture2D(uReach, (vFloor * ${f(PX)} + 0.5) / vec2(${f(W * PX + 1)}, ${f(D * PX + 1)})).rgb * ${f(FAR)};
        vec3 lamp_ = texture2D(uLamps, (vFloor + 0.5) / vec2(${f(W + 1)}, ${f(D + 1)})).rgb * 4.0;
        vec3 floorGlow;
        vec3 stone_ = floorOf(vFloor, far_.x, far_.y, floorGlow);
        // The stone darkens where it meets a wall, and takes the colour of the lamps.
        stone_ *= (0.72 + 0.28 * min(1.0, far_.x / 1.4)) * (${holy ? '0.82 + lamp_ * 0.26' : '1.3 + lamp_ * 1.25'});
        diffuseColor.rgb *= pow(min(stone_, vec3(1.0)), vec3(2.2));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += floorGlow;');
  };
  mat.customProgramCacheKey = () => `throne-floor-${V.kind}`;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = `${V.kind}-floor`;
  return mesh;
}
