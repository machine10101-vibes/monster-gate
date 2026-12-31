import { bedPile } from './easedLand.js';
import { seedHash } from './ambientClock.js';
import { CISTERN_DEN as V } from '../data/lowDens.js';
import { buildLowLand, f1, measures } from './lowLand.js';

/**
 * The land of the Dry Cistern: vaults laid in red brick by the people who first dug the Oasis's well, a course of blue glaze
 * run round every hall at the height the water once stood, and the lime it left below that. Herringbone brick underfoot, the
 * mud of the basin dried and curled, sand come down through the roof, and in the Serpent Court the Queen's own coil laid out in
 * tile. What stands on it is in cisternProps.js, where in dryCistern.js.
 */
const { GROUND_IN, WALL_IN, from, mid } = measures(V);
const room = (id) => V.rooms.find((r) => r.id === id);

/** The wall's beds: brick, with a string course that stands proud of it now and then (`kind` 1). */
const BRICK = bedPile(24, (k) => (k % 2 ? { t: 0.25, tone: seedHash(0xb41c, k, 2), kind: 1, proud: 0.17 } : { t: 2.25 + (k % 4 ? 0.25 : 0), tone: seedHash(0xb41c, k, 1), kind: 0, proud: 0.04 }));
/** The brow: a coping of brick on edge. */
const BROW = [[0.4, 0.05, 0], [0.34, 0.2, -0.6], [0.05, 0.24, 0], [0, 0.18, 2]];

const HEAD = `
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  #define GLAZE rgb(36.0, 104.0, 122.0)
  #define GLAZE2 rgb(28.0, 66.0, 110.0)
  #define OCHRE rgb(188.0, 128.0, 46.0)
  /** Brick laid in courses at q: how far from the nearest joint (x), the brick's own luck (y). */
  vec2 courses(vec2 q, vec2 size){ float row = floor(q.y / size.y); float a = q.x / size.x + mod(row, 2.0) * 0.5; vec2 e = vec2(0.5 - abs(fract(a) - 0.5), 0.5 - abs(fract(q.y / size.y) - 0.5)) * size; return vec2(min(e.x, e.y), h21(vec2(floor(a), row))); }
  /** Brick in herringbone: the same. */
  vec2 bones(vec2 q, float w){ q /= w; vec2 c = floor(q); float k = mod(c.x + c.y, 4.0) ; vec2 f = fract(q); vec2 id; vec2 e;
    k = mod(c.x - c.y, 4.0); if (k < 0.0) k += 4.0;
    if (k < 1.0) { id = c; e = vec2(f.x, min(f.y, 1.0 - f.y)); e.x = min(f.x, 2.0 - f.x); }
    else if (k < 2.0) { id = c - vec2(1.0, 0.0); e = vec2(min(f.x + 1.0, 1.0 - f.x), min(f.y, 1.0 - f.y)); }
    else if (k < 3.0) { id = c + vec2(0.0, 0.0) + 0.5; e = vec2(min(f.x, 1.0 - f.x), min(f.y + 1.0, 1.0 - f.y)); id = c - vec2(0.0, 1.0) + 0.5; }
    else { id = c + 0.5; e = vec2(min(f.x, 1.0 - f.x), min(f.y, 2.0 - f.y)); }
    return vec2(min(e.x, e.y) * w, h21(id)); }
  vec3 brickOf(float luck, float n){ vec3 c = luck < 0.3 ? rgb(132.0, 74.0, 50.0) : luck < 0.6 ? rgb(150.0, 88.0, 58.0) : luck < 0.86 ? rgb(118.0, 64.0, 46.0) : rgb(164.0, 108.0, 72.0); return c * (0.88 + 0.24 * n); }`;

const GROUND = `
  ${GROUND_IN}
  float mid = vn(p * 0.27 + 21.0); float rag = vn(p * 2.3 + 3.0) * 0.6 + vn(p * 7.1) * 0.4; float lump = vn(p * 3.3 + 11.0); float fine = clamp(1.5 - aa * 60.0, 0.0, 1.0); float close_ = clamp(1.4 - aa * 24.0, 0.0, 1.0); float grit = vn(p * 19.0) * 0.5 + vn(p * 41.0 + 7.0) * 0.5; vec3 lit = vec3(0.0);
  float trod = smoothstep(0.2, 0.85, lay.y + (rag - 0.5) * 0.4 + (mid - 0.5) * 0.4) * low;
  // Brick on edge in herringbone, worn round along the way, the joints full of sand.
  vec2 hb = bones(turned(0.7854) * p, 0.34); float luck = hb.y; float worn = smoothstep(0.0, 0.05, hb.x); vec3 brick = brickOf(luck, vn(p * 7.0 + luck * 30.0)) * (0.94 + 0.14 * (grit - 0.5) * fine) * mix(0.84, 1.0, worn); brick = mix(brick, brick * vec3(1.16, 1.14, 1.1), trod * 0.6);
  float joint = within(hb.x - 0.012 - 0.012 * rag); float gone = step(0.93, h21(vec2(luck * 91.0, 3.0))) * (1.0 - trod); brick = mix(brick, rgb(112.0, 84.0, 58.0), gone * 0.85); col = mix(brick, rgb(120.0, 92.0, 62.0), joint * 0.75); relief = worn * 0.03 + (luck - 0.5) * 0.02 - gone * 0.05 + grit * 0.0015 * fine;
  // A kerb of pale stone and blue tile round the great halls.
  if (low > 0.5) { ${['basin', 'arches', 'court'].map((id) => `{ vec2 q = abs(p - ${mid(id)}); float in_ = ${f1(room(id).r)} - max(q.x, q.y); float s = q.x > q.y ? p.y : p.x; if (in_ > 0.0 && in_ < 3.4) { float a = abs(in_ - 2.3); vec2 t = vec2(0.5 - abs(fract(s / 0.42) - 0.5), 0.5 - abs(fract((in_ - 2.3) / 0.42 + 0.5) - 0.5)) * 0.42; float n = mod(floor(s / 0.42), 2.0); float lost = step(0.86, h21(vec2(floor(s / 0.42), ${f1(room(id).z)})));
      vec3 tile = mix(n < 1.0 ? GLAZE : GLAZE2, OCHRE, within(abs(t.x - 0.21) + abs(t.y - 0.21) - 0.1)); tile *= 0.86 + 0.24 * lump; vec3 pale = rgb(176.0, 150.0, 112.0) * (0.86 + 0.2 * vn(vec2(s * 1.7, in_ * 9.0))); float k = within(a - 0.21); float m = within(a - 0.62) - k; col = mix(col, pale * (1.0 - 0.5 * within(0.5 * 1.1 - abs(fract(s / 1.1) - 0.5) * 1.1 - 0.012)), m); col = mix(col, tile * (1.0 - 0.5 * within(min(t.x, t.y) - 0.012)), k * (1.0 - lost)); relief = mix(relief, 0.04, max(m, k)); wet = max(wet, k * (1.0 - lost) * 0.4); } }`).join('\n    ')} }
  // The mud of the basin and of the tortoise's pool, dried and curled at its edges.
  float bed_ = (smoothstep(12.5, 9.0, ${from('basin')} + (rag - 0.5) * 4.0 + (mid - 0.5) * 5.0) * 0.96 + smoothstep(12.0, 9.5, ${from('shell')} + (rag - 0.5) * 3.0)) * low; bed_ = clamp(bed_, 0.0, 1.0);
  if (bed_ > 0.0) { vec2 q = p + (vec2(vn(p * 0.9), vn(p * 0.9 + 7.0)) - 0.5) * 0.7; vec2 c = plates(q * 1.05); vec2 c2 = plates(q * 3.1 + 9.0); float split = within(c.x / 1.05 * 0.5 - 0.02 - 0.03 * rag); float hair = within(c2.x / 3.1 * 0.5 - 0.008) * 0.6 * close_; float curl = smoothstep(0.26, 0.05, c.x); vec3 mud = mix(rgb(132.0, 104.0, 74.0), rgb(172.0, 142.0, 102.0), c.y * 0.6 + lump * 0.4) * (0.94 + 0.1 * (grit - 0.5) * fine); mud *= 1.0 + curl * 0.14; mud = mix(mud, rgb(62.0, 44.0, 32.0), max(split, hair * 0.6)); col = mix(col, mud, bed_); relief = mix(relief, curl * 0.05 + (1.0 - split) * 0.03, bed_); wet *= 1.0 - bed_; }
  // The dig: earth and broken brick.
  float dug = smoothstep(14.0, 11.0, ${from('dig')} + (rag - 0.5) * 4.0) * low; if (dug > 0.0) { vec2 s = plates(p * 2.6 + vec2(vn(p * 2.6), vn(p * 2.6 + 4.0)) * 0.4); vec2 s2 = plates(p * 7.0 + 6.0); float big = step(0.62, s.y); vec2 st = mix(s2, vec2(s.x, fract(s.y * 9.0)), big); vec3 bit = mix(rgb(104.0, 76.0, 54.0), brickOf(st.y, lump), step(0.5, st.y) * 0.8) * mix(0.6, 1.08, smoothstep(0.0, 0.42, st.x)); col = mix(col, bit, dug * 0.92); relief = mix(relief, smoothstep(0.0, 0.42, st.x) * 0.07, dug); }
  // The Queen's coil, laid out in tile before her seat: scales of green and gold, her head toward the water.
  if (low > 0.5) { vec2 q = p - ${mid('court')} - vec2(0.0, 0.0); float r = length(q); float a = atan(q.x, -q.y) / 6.2832 + 0.5; float pitch = 3.5; float t = (r - 5.0) / pitch - a; float turn = floor(t + 0.5); float d = (t - turn) * pitch; float s = turn + a; float wide = 1.28 * smoothstep(-0.1, 0.5, s) * smoothstep(3.45, 2.9, s); float inside_ = step(-0.02, s) * step(s, 3.5) * step(r, 17.5);
    float body = within(abs(d) - wide) * inside_; float along_ = s * 6.2832 * (5.0 + s * pitch * 0.5) ; vec2 sc = vec2(along_ / 0.5, d / 0.42); sc.x += mod(floor(sc.y), 2.0) * 0.5; vec2 f = fract(sc) - 0.5; float scale_ = length(f * vec2(1.0, 0.9)); float k = h21(floor(sc)); float band = step(0.5, fract(along_ / 3.4)); vec3 tile = mix(mix(rgb(40.0, 82.0, 60.0), rgb(62.0, 106.0, 68.0), k), mix(OCHRE, rgb(178.0, 136.0, 66.0), k), band * step(abs(d), wide * 0.55)); tile *= mix(0.62, 1.06, smoothstep(0.56, 0.36, scale_)) * (0.92 + 0.14 * lump); float lost = smoothstep(0.62, 0.66, vn(p * 0.75 + 13.0) * 0.7 + rag * 0.3);
    float rim = within(abs(abs(d) - wide) - 0.07) * inside_ * step(0.1, wide); vec3 plain = mix(rgb(66.0, 60.0, 62.0), rgb(92.0, 82.0, 78.0), h21(floor(p / 0.3))) * (1.0 - 0.4 * within(min(0.15 - abs(fract(p.x / 0.3) - 0.5) * 0.3, 0.15 - abs(fract(p.y / 0.3) - 0.5) * 0.3) - 0.01) * close_); float field = within(r - 17.6) * (1.0 - lost); col = mix(col, plain, field); col = mix(col, tile, body * (1.0 - lost)); col = mix(col, rgb(34.0, 30.0, 30.0), rim * (1.0 - lost) * 0.8); col = mix(col, OCHRE, within(abs(r - 17.6) - 0.16) * (1.0 - lost)); relief = mix(relief, 0.03, field); wet = max(wet, field * 0.4); }
  // Sand: down through the roof and in along the walls, combed by feet that were never feet.
  float heap_ = vn(p * 0.17 + 3.0) * 0.6 + vn(p * 0.7) * 0.25 + lump * 0.12 + rag * 0.03 + smoothstep(2.2, 0.2, edge) * 0.13 - trod * 0.03; float sand = smoothstep(0.55, 0.59, heap_) * (top > 0.5 ? 0.9 : 1.0); if (top > 0.5) sand = smoothstep(0.42, 0.6, mid * 0.7 + lump * 0.3);
  { float glide = abs(sin(p.x * 1.1 + sin(p.y * 0.9) * 1.6 + vn(p * 0.2) * 9.0)); float track = smoothstep(0.16, 0.05, glide) * step(0.55, vn(p * 0.09 + 60.0)); float comb = sin((p.y + p.x * 0.45 + vn(p * 0.6) * 2.0) * 9.5) * 0.5 + 0.5; vec3 dune = mix(rgb(150.0, 112.0, 66.0), rgb(192.0, 152.0, 96.0), mid * 0.4 + comb * 0.3 + 0.25 * smoothstep(0.56, 0.7, heap_)) * (0.95 + 0.1 * (grit - 0.5) * fine); dune *= 1.0 - track * 0.2; col = mix(col, dune, sand); relief = mix(relief, comb * 0.012 - track * 0.03 + 0.02, sand); wet *= 1.0 - sand; col = mix(col, rgb(172.0, 134.0, 84.0), smoothstep(0.42, 0.55, heap_) * (1.0 - sand) * smoothstep(0.35, 0.65, lump) * 0.3); }
  // Damp round the last of the water.
  float damp = smoothstep(12.5, 9.5, ${from('spring')} + (rag - 0.5) * 2.0); col = mix(col, col * vec3(0.52, 0.6, 0.6), damp * 0.8); wet = max(wet, damp * 0.7);
  col *= mix(0.58, 1.0, smoothstep(0.0, 1.5, edge)); if (top > 0.5) col *= 0.86; glow = lin(col) * lamp * 0.58 + lit;`;

const WALLS = `
  ${WALL_IN}
  vec4 b = bedOf(bed); bool string_ = b.w > 0.5; vec2 q = vec2(u, w.y); float lump = vn(q * 2.3 + 5.0); float grit = vn(q * 21.0); float drift = vn(q * 0.31 + 40.0); float fine = clamp(1.4 - aa * 40.0, 0.0, 1.0); float rag = vn(q * 9.0); vec3 lit = vec3(0.0); vec3 mortar = rgb(104.0, 82.0, 62.0);
  vec2 c = string_ ? courses(q, vec2(0.13, 0.5)) : courses(q, vec2(0.46, 0.15)); vec3 brick = brickOf(c.y, vn(q * 6.0 + c.y * 30.0)) * (0.92 + 0.16 * drift) * (0.95 + 0.12 * (grit - 0.5) * fine); float deep = step(0.965, c.y) * (string_ ? 0.0 : 1.0); float j = within(c.x - 0.009 - 0.008 * rag); col = mix(brick * (1.0 - deep * 0.45), mortar, j * 0.7 * clamp(1.5 - aa * 14.0, 0.25, 1.0)); relief = smoothstep(0.0, 0.03, c.x) * 0.014 - deep * 0.03 + lump * 0.006; if (string_) col *= 1.12;
  // Blind arches in the great halls: a ring of brick on end round a panel set back, plastered once.
  float wide = 4.6; float a_ = (fract(u / wide) - 0.5) * wide; float hw = 1.55; float spring_ = 1.9; vec2 v = vec2(abs(a_), max(foot - spring_, 0.0)); float d = max(length(v) - hw, -foot); float laid = side.y * step(0.0, foot) * step(foot, 4.3);
  if (laid > 0.5) { float in_ = within(d); float ring = within(abs(d - 0.2) - 0.19); float ang = foot > spring_ ? atan(foot - spring_, a_) * hw : foot; float e = 0.5 - abs(fract(ang / 0.15) - 0.5); vec3 vous = brickOf(h21(vec2(floor(ang / 0.15), floor(u / wide))), lump) * 1.12; vous = mix(vous, mortar, within(e * 0.15 - 0.012) * 0.7 * clamp(1.5 - aa * 14.0, 0.25, 1.0)); col = mix(col, vous, ring); relief = mix(relief, 0.05, ring);
    float loss = vn(q * vec2(0.7, 0.8) + 13.0) * 0.6 + vn(q * 2.6 + 3.0) * 0.28 + rag * 0.12; float left_ = 1.0 - smoothstep(0.5, 0.515, loss); vec3 plaster = rgb(168.0, 142.0, 106.0) * (0.88 + 0.18 * lump);
    // In each a serpent, painted: standing on its coils, or a jar with one looking out.
    { vec2 g = vec2(a_, foot - 0.35); float pick_ = h21(vec2(floor(u / wide), 7.0)); float sw = sin(g.y * 3.4 + pick_ * 6.0) * 0.34 * smoothstep(2.6, 0.6, g.y); float body = abs(g.x - sw) - 0.17 * smoothstep(2.75, 1.5, g.y) - 0.04; body = max(body, max(0.12 - g.y, g.y - 2.45)); float hood = length((g - vec2(sin(7.8 + pick_ * 6.0) * 0.05, 2.18)) * vec2(1.0, 0.72)) - 0.36; float jar = max(length((g - vec2(0.0, 0.48)) * vec2(1.0, 1.15)) - 0.62, -g.y); float mark = min(min(body, hood), jar); vec3 ink = mix(rgb(50.0, 102.0, 72.0), OCHRE, step(0.5, fract(g.y / 0.26)) * within(body + 0.05)); ink = mix(ink, rgb(132.0, 58.0, 38.0), within(jar)); ink = mix(ink, OCHRE, within(abs(jar + 0.12) - 0.03)); ink = mix(ink, rgb(34.0, 30.0, 28.0), within(length(vec2(abs(g.x - sin(7.8 + pick_ * 6.0) * 0.05) - 0.14, g.y - 2.2)) - 0.05)); plaster = mix(plaster, mix(ink, plaster, 0.18 + 0.2 * lump), within(mark)); }
    col = mix(col, mix(col * 0.72, plaster * 0.86, left_), in_); relief = mix(relief, -0.06 + left_ * 0.02, in_); col *= 1.0 - 0.4 * in_ * smoothstep(-0.28, -0.02, d) * step(0.4, foot); }
  // The course of blue glaze at the height the water stood; lime below it, crusted and run.
  { float y = foot - 4.62; float t = u / 0.4; vec2 e = vec2(0.5 - abs(fract(t) - 0.5), 0.0) * 0.4; float n = mod(floor(t), 2.0); float k = within(abs(y) - 0.2); vec2 o = vec2((fract(t) - 0.5) * 0.4, y); vec3 tile = mix(n < 1.0 ? GLAZE : GLAZE2, OCHRE, within(abs(o.x) + abs(o.y) - 0.1)) * (0.88 + 0.24 * lump); float lost = step(0.84, h21(vec2(floor(t), 77.0))); tile = mix(tile, mortar, within(e.x - 0.01)); col = mix(col, tile, k * (1.0 - lost)); col = mix(col, rgb(166.0, 138.0, 100.0) * (0.9 + 0.2 * lump), within(abs(abs(y) - 0.26) - 0.05)); wet = k * (1.0 - lost) * 0.45; relief = mix(relief, 0.05, within(abs(y) - 0.3)); }
  float tide = smoothstep(4.2, 1.2, foot + (vn(vec2(u * 0.7, 3.0)) - 0.5) * 1.6); float lime = smoothstep(0.44, 0.7, vn(vec2(u * 1.6, w.y * 0.5) + 20.0) * 0.6 + lump * 0.4) * tide; col = mix(col, rgb(158.0, 144.0, 120.0) * (0.86 + 0.24 * rag), lime * 0.55); relief += lime * 0.012; float ring_ = within(abs(foot - 1.05 - 0.1 * vn(vec2(u * 1.3, 9.0))) - 0.05) + within(abs(foot - 2.3 - 0.14 * vn(vec2(u * 0.9, 4.0))) - 0.035); col = mix(col, rgb(170.0, 156.0, 130.0), ring_ * 0.35 * lump * 2.0 * (1.0 - step(4.2, foot)));
  // Sand on the ledges and against the foot; a run of it here and there out of a broken joint.
  float dust = smoothstep(0.5, 0.9, up); col = mix(col, rgb(180.0, 142.0, 90.0), dust * 0.8); float bank = smoothstep(0.1, -0.05, foot - 0.1 - 0.8 * vn(vec2(u * 0.5, 8.0)) * vn(vec2(u * 1.7, 3.0))) * step(-0.4, foot); col = mix(col, rgb(172.0, 132.0, 82.0) * (0.9 + 0.16 * lump), bank); float run = smoothstep(0.66, 0.8, vn(vec2(u * 1.6, foot * 0.12 + 5.0))) * smoothstep(4.0, 0.6, side.x); col *= 1.0 - run * 0.22;
  // Under the water's edge, weed gone black.
  float wetw = smoothstep(0.3, -0.4, foot); col = mix(col, rgb(38.0, 54.0, 44.0), wetw * 0.7);
  col *= mix(0.64, 1.0, smoothstep(0.0, 1.5, abs(foot))) * mix(1.0, 0.8, smoothstep(5.0, 11.0, foot)) * (1.0 - 0.22 * smoothstep(0.9, 0.3, side.x) * step(0.3, side.x));
  glow = lin(col) * lamp * mix(1.0, 0.42, smoothstep(2.0, 8.0, foot)) * 0.6 + lit;`;

/** The den's land: see `land` in wardedDen.js. */
export const buildCisternLand = (ground) => buildLowLand(V, { rock: BRICK, brow: BROW, swell: 0, lip: 0.42, head: HEAD, ground: GROUND, walls: WALLS }, ground);
