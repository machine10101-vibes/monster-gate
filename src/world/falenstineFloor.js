import * as THREE from 'three';
import { CASTLE_FLOORS, KEEP } from '../data/falenstine.js';
import { dataSheet, landMaterial } from './easedLand.js';
import { glslColours } from './denCraft.js';

/**
 * The floors of Castle Falenstine (its plan: src/data/falenstine.js), one to each of its fifteen rooms, drawn by a shader so an
 * edge is as sharp under the hunter's feet as across the hall: stone, marble, brick, boards and tile, with their carpets, and the
 * light of the lamps on them. All three storeys share one plan: a hall 40 metres wide, two rooms on either side of it.
 */

/** The storeys' first row, the metres from one to the next, and where a storey's rooms lie in it, in cells of the castle's map. */
const Z0 = CASTLE_FLOORS[0].z0;
const RISE = CASTLE_FLOORS[1].z0 - Z0;

/** Room numbers as the shader counts them: five to a storey, the hall first, then west (north, south) and east (north, south). */
export const ROOMS = ['great-hall', 'kitchens', 'guardroom', 'servants', 'armory', 'throne-room', 'council', 'library', 'ballroom', 'chapel', 'gallery', 'chambers', 'treasury', 'observatory', 'war-room'];

/** Which room a spot in cells of the castle's map lies in, its walls and doorways counted to the nearest. */
export function roomAt(x, z) {
  const st = Math.max(0, Math.min(2, Math.floor((z - Z0 + 5) / RISE)));
  const [lx, lz] = [x, z - Z0 - st * RISE];
  const side = lx < 49 ? 0 : lx > 91 ? 2 : -1;
  return ROOMS[st * 5 + (side < 0 ? 0 : 1 + side + (lz < 39.5 ? 0 : 1))];
}

const HEAD = `
${glslColours({
    LIME_A: 0xd2c4a2, LIME_B: 0xbfae8a, SLATE_A: 0x5e6a7c, SLATE_B: 0x4a5566, GOLD: 0xd0a04a, GOLD_HI: 0xf2d284, GOLD_LO: 0x8a6426, RED: 0x9a2226, WINE: 0x641a22, BLUE: 0x2c5a9c, NAVY: 0x1c3260,
    PURPLE: 0x5c2a80, PLUM: 0x3c1c58, CREAM: 0xeadfc4, WHITE: 0xeeeae0, BLACK: 0x24262e, OAK_A: 0xa8713e, OAK_B: 0x86552c, WALNUT_A: 0x74482a, WALNUT_B: 0x56331e, CLAY_A: 0xb4623c, CLAY_B: 0x9a4c30, GREEN: 0x2c6a4c, BRASS: 0xb88a3c, IRON: 0x565c68,
  })}
  float line(float d, float at, float half_){ return within(abs(d - at) - half_) * min(1.0, half_ * 2.4 / aa); }
  mat2 turned(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  float box(vec2 q, vec2 h){ vec2 d = abs(q) - h; return max(d.x, d.y); }
  /** A crown 1.6 across, its points to -y: metres to its edge. */
  float crown(vec2 q){ float tooth = max(abs(q.x) - 0.8, max(q.y - 0.1, -(q.y + 0.75 - abs(fract(q.x / 0.533 + 0.5) - 0.5) * 1.5))); return min(box(q - vec2(0.0, 0.35), vec2(0.8, 0.3)), tooth); }
  float seg(vec2 q, vec2 a, vec2 b){ q -= a; b -= a; return length(q - b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0)); }
  /** Fine work fades out where it grows smaller than the screen can show. */
  float near(float size){ return clamp(1.5 - aa / size * 3.0, 0.0, 1.0); }
  /** Slabs of a size, every other row moved over by \`shift\` of one: metres to the joint, and the slab. */
  float slabs(vec2 q, vec2 s, float shift, out vec2 id){ q /= s; q.x += floor(q.y) * shift; id = floor(q); vec2 f = fract(q); vec2 e = min(f, 1.0 - f) * s; return min(e.x, e.y); }
  /** A star of n points: metres to its edge, below zero inside; \`half_\` which side of a point's ridge one is on. */
  float star(vec2 q, float r, float n, float m, out float half_){
    float an = 3.141593 / n; float en = 3.141593 / m; vec2 acs = vec2(cos(an), sin(an)); vec2 ecs = vec2(cos(en), sin(en));
    float bn = mod(atan(q.x, q.y), 2.0 * an) - an; half_ = step(0.0, bn); q = length(q) * vec2(cos(bn), abs(sin(bn)));
    q -= r * acs; q += ecs * clamp(-dot(q, ecs), 0.0, r * acs.y / ecs.y); return length(q) * sign(q.x); }
  /** Marble: cloud in it, and veins that part and meet. */
  vec3 marble(vec2 q, vec3 base, vec3 vein, float k){
    float bend = vn(q * 0.9) + 0.42 * vn(q * 2.7) + 0.16 * vn(q * 7.0);
    float v = smoothstep(0.06, 0.0, abs(bend - 0.8)) * 0.5 + smoothstep(0.022, 0.0, abs(bend - 0.62)) * 0.45 + smoothstep(0.016, 0.0, abs(bend - 0.97)) * 0.4;
    return mix(base * (0.9 + 0.2 * vn(q * 0.8 + 40.0)), vein, v * k * near(0.12)); }
  /** Boards running along x, \`w\` wide: their grain, the joints between them, a pair of nails at each end. */
  vec3 boards(vec2 q, float w, float len, vec3 a, vec3 b, out float gap){
    float row = floor(q.y / w); float at = q.x / len + h21(vec2(row, 3.0)) * 7.0; vec2 id = vec2(floor(at), row); float luck = h21(id);
    vec2 f = vec2(fract(at) * len, fract(q.y / w) * w); vec2 e = min(f, vec2(len, w) - f); gap = min(e.x, e.y);
    float grain = vn(vec2(q.x * 0.9 + luck * 40.0, q.y * 13.0 + luck * 9.0)) * 0.6 + vn(vec2(q.x * 2.6 + luck * 17.0, q.y * 34.0)) * 0.4;
    vec3 c = mix(a, b, luck * 0.75 + 0.25 * vn(id * 3.1)) * (1.0 + (grain - 0.5) * 0.42 * near(0.09));
    float knot = length(vec2(f.x - len * (0.25 + 0.5 * h21(id + 7.0)), (f.y - w * 0.5) * 1.8)); c *= 1.0 - 0.4 * smoothstep(0.09, 0.02, knot) * step(0.7, h21(id + 4.0));
    c *= 1.0 - 0.6 * within(length(vec2(e.x - 0.09, e.y - w * 0.24)) - 0.018) * near(0.03);
    return c * (1.0 - 0.62 * within(gap - 0.014)) * (1.0 + 0.14 * within(abs(f.y - w + 0.035) - 0.016) * near(0.04)); }
  /** Blocks of wood laid herringbone, n widths long. */
  vec3 herring(vec2 q, float w, float n, vec3 a, vec3 b, out float gap){
    q = q / w; vec2 i = floor(q); vec2 f = q - i; float m = mod(i.x - i.y, 2.0 * n); vec2 id; vec2 t;
    if (m < n) { id = vec2(i.x - m, i.y); t = vec2(m + f.x, f.y); } else { float r = 2.0 * n - 1.0 - m; id = vec2(i.x + 0.5, i.y - r); t = vec2(r + f.y, f.x); }
    float luck = h21(id); vec2 e = min(t, vec2(n, 1.0) - t) * w; gap = min(e.x, e.y);
    vec3 c = mix(a, b, luck) * (m < n ? 1.06 : 0.92); c *= 1.0 + (vn(vec2(t.x * 0.5 + luck * 30.0, t.y * 5.0 + luck * 13.0)) - 0.5) * 0.36 * near(0.1);
    return c * (1.0 - 0.55 * within(gap - 0.009)); }
  float weave(vec2 q, float n){ vec2 g = q * n; float over = step(0.5, fract((floor(g.x) + floor(g.y)) * 0.5)); vec2 f = fract(g) - 0.5; return mix(0.76, mix(1.0 - f.x * f.x * 3.0, 1.0 - f.y * f.y * 3.0, over), clamp(1.6 - aa * n * 1.6, 0.0, 1.0)); }
  vec3 thread(float w){ return mix(GOLD_LO, GOLD_HI, 0.3 + 0.5 * w); }
  /** A carpet of half size h over c: its field, a border in another colour bound in gold, scrolls on the border, a fringe at its ends (\`ends\`). */
  void carpet(inout vec3 c, inout float relief, vec2 q, vec2 h, vec3 field, vec3 hem, float ends, out float in_){
    float d = box(q, h); float w = weave(q, 15.0); in_ = within(d);
    c *= 1.0 - 0.4 * smoothstep(0.32, 0.0, d) * (1.0 - in_);
    float tail = ends > 0.5 ? q.x : q.y; float over = (ends > 0.5 ? abs(q.y) - h.y : abs(q.x) - h.x); float past = abs(tail) - (ends > 0.5 ? h.x : h.y); float across = ends > 0.5 ? q.y : q.x;
    c = mix(c, CREAM * (0.7 + 0.3 * w), within(max(over, max(-past, past - 0.24 - 0.05 * sin(across * 31.0)))) * step(0.34, fract(across * 6.0) + (1.0 - near(0.14))) * step(0.5, ends + 0.0));
    if (in_ <= 0.0) return;
    vec3 r = field * (0.62 + 0.42 * w + 0.12 * vn(q * vec2(2.0, 2.4)));
    float at = -d; float along = abs(q.x) - h.x > abs(q.y) - h.y ? q.y : q.x;
    r = mix(r, hem * (0.62 + 0.42 * w), within(at - 0.78));
    r = mix(r, thread(w), line(at, 0.78, 0.035) + line(at, 0.12, 0.035));
    r = mix(r, thread(w), (line(at, 0.45 + 0.13 * sin(along * 4.2), 0.026) + within(length(vec2(at - 0.45 + 0.13 * sin(along * 4.2 + 0.0), (fract(along * 0.6685) - 0.5) / 0.6685)) - 0.075)) * near(0.16));
    c = mix(c, r, in_); relief += 0.02 * within(d); }
  /** What a carpet's field is strewn with: lozenges on a lattice. */
  vec3 strewn(vec3 c, vec2 q, float step_, float r, vec3 ink, float k){ vec2 g = q / step_; g.x += floor(g.y) * 0.5; vec2 f = (fract(g) - 0.5) * step_; float d = abs(f.x) + abs(f.y) * 0.8; return mix(c, ink * (0.7 + 0.3 * weave(q, 15.0)), (within(d - r * 0.42) + line(d, r, 0.022)) * k * near(r)); }`;

/** What each room's floor is; \`q\` is metres from the middle of the room, \`edge\` metres to its nearest wall. */
const BODY = `
  float st = clamp(floor((p.y - ${(Z0 - 5).toFixed(1)}) / ${RISE.toFixed(1)}), 0.0, 2.0); vec2 l = vec2(p.x, p.y - ${Z0.toFixed(1)} - st * ${RISE.toFixed(1)});
  float side = l.x < 49.0 ? -1.0 : l.x > 91.0 ? 1.0 : 0.0; float south = side != 0.0 && l.y > 39.5 ? 1.0 : 0.0;
  vec2 mid = side == 0.0 ? vec2(70.0, 40.0) : vec2(70.0 + side * 40.0, south > 0.5 ? 59.5 : 20.0); vec2 h = side == 0.0 ? vec2(20.0, 38.0) : vec2(18.0, south > 0.5 ? 18.5 : 18.0);
  vec2 q = l - mid; vec2 e2 = h - abs(q); float edge = min(e2.x, e2.y); float rm = st * 5.0 + (side == 0.0 ? 0.0 : 1.5 + side + south);
  float gap = 1.0; vec2 id = vec2(0.0); float shine = 0.0; float on = 0.0; float hs = 0.0;
  float wear = vn(q * 0.33 + rm * 7.0) * 0.6 + vn(q * 1.7 + rm) * 0.4;
  if (rm < 0.5) {
    // The Great Hall: pale flags laid cornerwise, a blue stone let in at each corner, banded with slate along the walls.
    vec2 r = turned(0.7854) * q; gap = slabs(r, vec2(2.2), 0.0, id); float luck = h21(id);
    col = marble(q * 0.7 + id * 5.0, mix(LIME_A, LIME_B, luck), LIME_B * 0.7, 0.35);
    vec2 f = abs(fract(r / 2.2 + 0.5) - 0.5) * 2.2; float cab = max(f.x, f.y); col = mix(col, mix(SLATE_A, NAVY, 0.4 * h21(floor(r / 2.2 + 0.5))), within(cab - 0.3)); col = mix(col, GOLD_LO, line(cab, 0.32, 0.02));
    gap = min(gap, abs(cab - 0.3)); float band = within(edge - 2.1); vec2 b; float g2 = slabs(q, vec2(1.6, 1.05), 0.5, b); vec3 bc = mix(SLATE_A, SLATE_B, h21(b)); 
    col = mix(col, bc, band); gap = mix(gap, g2, band); col = mix(col, thread(0.6), line(edge, 2.1, 0.05)); col = mix(col, LIME_A, line(edge, 1.05, 0.12) );
    // The runner from the doors to the stair.
    vec3 k = col; carpet(k, relief, q - vec2(0.0, 1.0), vec2(2.6, 33.5), RED, WINE, 0.0, on);
    float al = fract((q.y - 1.0) / 5.0) - 0.5; vec2 m = vec2(q.x, al * 5.0); float s = star(m, 1.15, 8.0, 3.0, hs); if (on > 0.0) { k = mix(k, thread(0.35 + 0.5 * hs), within(s)); k = mix(k, WINE, within(length(m) - 0.24)); k = mix(k, thread(0.9), line(length(m), 1.42, 0.03)); }
    col = mix(col, k, 1.0); shine = 0.5 * (1.0 - on);
  } else if (rm < 1.5) {
    // The kitchens: brick on edge, black with grease about the hearth and the cauldron, white with flour round the table.
    col = herring(q, 0.36, 2.0, CLAY_A, CLAY_B, gap); col *= 0.86 + 0.26 * wear;
    float hearth = length((q - vec2(-17.0, -2.0)) * vec2(0.8, 0.62)); float pot = length(q - vec2(-4.0, -12.0));
    col = mix(col, rgb(38.0, 32.0, 32.0), 0.86 * smoothstep(4.4, 1.2, hearth + (wear - 0.5) * 2.4) + 0.7 * smoothstep(3.0, 1.0, pot + (wear - 0.5) * 1.6) * (1.0 - smoothstep(4.4, 1.2, hearth)));
    float flour = smoothstep(4.2, 1.6, length((q - vec2(2.0, 6.0)) * vec2(0.62, 1.0)) + (vn(q * 2.2) - 0.5) * 2.6); col = mix(col, CREAM, flour * 0.42 * (0.6 + 0.4 * vn(q * 9.0)));
    float hem = within(edge - 0.9); vec2 b; float g2 = slabs(q, vec2(0.45), 0.0, b); col = mix(col, mod(b.x + b.y, 2.0) < 0.5 ? CREAM * 0.94 : rgb(74.0, 92.0, 104.0), hem); gap = mix(gap, g2, hem);
  } else if (rm < 2.5) {
    // The guardroom: worn flags with straw trodden into them, and a ring chalked for sparring.
    gap = slabs(q + vec2(vn(q * 0.7), vn(q * 0.7 + 9.0)) * 0.12, vec2(1.9, 1.25), 0.37, id); float luck = h21(id);
    col = mix(rgb(142.0, 134.0, 120.0), rgb(112.0, 108.0, 102.0), luck) * (0.86 + 0.28 * vn(q * 3.0 + id)); col = mix(col, rgb(86.0, 78.0, 66.0), 0.4 * smoothstep(0.5, 0.8, wear));
    float strew = 0.0; for (int k = 0; k < 3; k++) { vec2 g = turned(float(k) * 1.9) * q * 1.5 + float(k) * 7.0; vec2 c = floor(g); float a = h21(c + 3.0) * 6.28; vec2 f = turned(a) * (fract(g) - 0.5); strew = max(strew, within((max(abs(f.x) - 0.36, abs(f.y) - 0.02)) / 1.5) * step(0.42, h21(c + float(k))) ); }
    col = mix(col, rgb(206.0, 172.0, 96.0), strew * near(0.06) * smoothstep(0.42, 0.62, vn(q * 0.45 + 3.0)) ); 
    float ring = length(q - vec2(3.0, 9.8)); col = mix(col, WHITE, 0.5 * (line(ring, 4.6, 0.09) + line(ring, 0.5, 0.06)) * step(0.3, vn(q * 5.0)));
  } else if (rm < 3.5) {
    // The servants' hall: scrubbed oak, and rag rugs under the table.
    col = boards(q, 0.46, 4.2, OAK_A, OAK_B, gap); col = mix(col, OAK_A * 1.18, 0.35 * smoothstep(0.4, 0.75, wear));
    vec2 r = q - vec2(-2.0, 4.0); float d = max(length(max(abs(r) - vec2(6.0, 0.6), 0.0)) - 3.2, 0.0); float a = length(max(abs(r) - vec2(6.0, 0.6), 0.0)); float in_ = within(a - 3.2); float ringN = floor(a / 0.32);
    vec3 rag = mix(mix(RED, CREAM, step(0.4, h21(vec2(ringN, 2.0)))), mix(BLUE, GREEN, h21(vec2(ringN, 5.0))), step(0.6, h21(vec2(ringN, 9.0)))); rag *= 0.72 + 0.2 * sin(fract(a / 0.32) * 3.14) + 0.12 * h21(floor(vec2(atan(r.y, r.x) * a * 4.0, ringN)));
    col *= 1.0 - 0.35 * smoothstep(0.3, 0.0, d) * (1.0 - in_); col = mix(col, rag * 0.9, in_); relief += in_ * 0.02; gap = mix(gap, 1.0, in_);
  } else if (rm < 4.5) {
    // The armory: slate squares strapped with iron, a star of steel in the middle of them.
    gap = slabs(q, vec2(2.4), 0.0, id); float luck = h21(id); col = mix(SLATE_A, SLATE_B, luck) * (0.86 + 0.24 * vn(q * 2.4 + id * 3.0)); vec2 f = abs(fract(q / 2.4) - 0.5) * 2.4;
    float strap = min(1.2 - f.x, 1.2 - f.y); col = mix(col, IRON * (0.9 + 0.3 * vn(q * vec2(9.0))), within(strap - 0.13)); col *= 1.0 - 0.5 * line(strap, 0.13, 0.014); vec2 n = abs(vec2(1.2) - f); col = mix(col, rgb(150.0, 156.0, 168.0), within(length(n) - 0.24)); col *= 1.0 - 0.4 * line(length(n), 0.24, 0.02); gap = 1.0;
    float r = length(q); float in_ = within(r - 5.4); col = mix(col, mix(rgb(44.0, 50.0, 64.0), NAVY, 0.35) * (0.86 + 0.24 * vn(q * 2.0)), in_); float s = star(q, 5.0, 8.0, 3.4, hs); col = mix(col, mix(rgb(182.0, 188.0, 200.0), rgb(104.0, 112.0, 128.0), hs), within(s)); col = mix(col, BRASS * 1.1, line(r, 5.4, 0.12) + line(r, 5.0, 0.03)); col = mix(col, NAVY, within(r - 1.15)); col = mix(col, thread(0.8), line(r, 1.15, 0.05) + within(star(q, 0.8, 4.0, 2.4, hs))); shine = 0.4;
  } else if (rm < 5.5) {
    // The Throne Room: white marble and plum by turns, a crowned sun before the dais, a purple runner up to it.
    gap = slabs(q, vec2(2.5), 0.0, id); float dark = mod(id.x + id.y, 2.0); col = marble(turned(h21(id) * 6.0) * q + id * 5.0, dark < 0.5 ? WHITE * 0.95 : rgb(74.0, 58.0, 92.0), dark < 0.5 ? rgb(150.0, 146.0, 158.0) : CREAM, dark < 0.5 ? 0.6 : 0.3);
    float band = within(edge - 2.5); col = mix(col, marble(q, BLACK * 1.15, GOLD, 0.5), band); gap = mix(gap, 1.0, band); col = mix(col, thread(0.7), line(edge, 2.5, 0.06) + line(edge, 0.7, 0.05)); { float along = e2.x < e2.y ? q.y : q.x; vec2 f = vec2((fract(along / 1.6) - 0.5) * 1.6, edge - 1.6); float d = abs(f.x) * 0.9 + abs(f.y); col = mix(col, thread(0.45 + 0.35 * step(0.0, f.x)), line(d, 0.62, 0.05) + within(d - 0.26)); }
    vec3 k = col; carpet(k, relief, q - vec2(0.0, 5.6), vec2(2.8, 29.0), PURPLE, PLUM, 0.0, on); if (on > 0.0) { float al = (fract((q.y - 5.6) / 4.0) - 0.5) * 4.0; vec2 m = vec2(q.x, al); float d = abs(m.x) * 1.1 + abs(m.y) * 0.8; k = mix(k, thread(0.6), line(d, 1.1, 0.045) + line(d, 0.92, 0.02)); k = mix(k, thread(0.8), within(crown(m * 1.75) / 1.75)); }
    float r = length(q - vec2(0.0, -20.0)); vec2 m = q - vec2(0.0, -20.0); float sun = within(r - 6.0); vec3 disc = marble(q, NAVY * 1.25, GOLD, 0.35); float s = star(m, 5.5, 16.0, 4.0, hs); disc = mix(disc, thread(0.25 + 0.6 * hs), within(s)); disc = mix(disc, marble(q, RED, CREAM, 0.3), within(r - 2.1)); disc = mix(disc, thread(0.8), line(r, 2.1, 0.09) + line(r, 5.9, 0.1) + within(star(m, 1.7, 8.0, 3.0, hs)) * (0.55 + 0.45 * hs));
    col = mix(k, disc, sun); on *= 1.0 - sun; gap = mix(gap, 1.0, sun); shine = 0.8 * (1.0 - on);
  } else if (rm < 6.5) {
    // The council chamber: herringbone oak and a great blue carpet under the table.
    col = herring(q, 0.3, 4.0, OAK_A * 0.94, OAK_B, gap); float hem = within(edge - 1.1); float g2; vec3 b = e2.x < e2.y ? boards(q.yx, 0.36, 3.0, WALNUT_A, WALNUT_B, g2) : boards(q, 0.36, 3.0, WALNUT_A, WALNUT_B, g2); col = mix(col, b, hem); gap = mix(gap, g2, hem); col = mix(col, BRASS, line(edge, 1.1, 0.035)); shine = 0.3;
    carpet(col, relief, q - vec2(2.0, 8.0), vec2(13.5, 7.0), BLUE, NAVY, 1.0, on); if (on * within(box(q - vec2(2.0, 8.0), vec2(12.6, 6.1))) > 0.5) { col = strewn(col, q, 1.9, 0.42, GOLD, 0.8); }
  } else if (rm < 7.5) {
    // The library: narrow walnut herringbone; two carpets woven round a medallion.
    col = herring(q, 0.24, 5.0, WALNUT_A * 1.12, WALNUT_B * 1.1, gap); float hem = within(edge - 0.8); col = mix(col, WALNUT_B * (0.85 + 0.3 * vn(q * vec2(2.0, 9.0))), hem); col = mix(col, OAK_A, line(edge, 0.8, 0.06)); shine = 0.35;
    vec2 m = q - vec2(2.0, -1.5); carpet(col, relief, m, vec2(9.0, 6.4), rgb(120.0, 30.0, 34.0), rgb(30.0, 58.0, 74.0), 1.0, on);
    if (on > 0.5 && box(m, vec2(8.1, 5.5)) < 0.0) { col = strewn(col, m, 1.15, 0.24, GOLD, 0.55); float d = length(m * vec2(0.62, 1.0)); float pet = 3.6 + 0.35 * cos(atan(m.y, m.x * 0.62) * 12.0); col = mix(col, rgb(30.0, 58.0, 74.0) * (0.7 + 0.35 * weave(q, 15.0)), within(d - pet)); col = mix(col, thread(0.6), line(d, pet, 0.05) + line(d, pet - 0.7, 0.03)); vec2 c = abs(m) - vec2(8.1, 5.5); float cn = length(c * vec2(0.8, 1.0)); col = mix(col, rgb(30.0, 58.0, 74.0) * (0.7 + 0.35 * weave(q, 15.0)), within(cn - 2.6)); col = mix(col, thread(0.6), line(cn, 2.6, 0.045)); }
  } else if (rm < 8.5) {
    // The ballroom: cream and rose marble, and a sunburst wide enough to dance on.
    gap = slabs(turned(0.7854) * q, vec2(1.7), 0.0, id); float dark = mod(id.x + id.y, 2.0); col = marble(q + id * 5.0, dark < 0.5 ? CREAM : rgb(206.0, 160.0, 146.0), dark < 0.5 ? rgb(176.0, 150.0, 120.0) : WHITE, 0.5);
    float band = within(edge - 1.6); col = mix(col, marble(q, rgb(58.0, 92.0, 88.0), CREAM, 0.4), band); gap = mix(gap, 1.0, band); col = mix(col, thread(0.7), line(edge, 1.6, 0.06) + line(edge, 0.5, 0.04)); { float along = e2.x < e2.y ? q.y : q.x; float wv = 1.05 + 0.24 * sin(along * 2.6); col = mix(col, thread(0.7), line(edge, wv, 0.035)); }
    vec2 m = q - vec2(0.0, 7.0); float r = length(m); float in_ = within(r - 9.6); vec3 d = marble(q, CREAM * 1.02, rgb(170.0, 150.0, 130.0), 0.4); float s = star(m, 9.0, 24.0, 5.0, hs); d = mix(d, marble(q, mix(rgb(58.0, 92.0, 88.0), rgb(38.0, 66.0, 66.0), hs), CREAM, 0.2), within(s)); d = mix(d, marble(q, rgb(206.0, 160.0, 146.0), WHITE, 0.4), within(r - 5.6)); float s2 = star(m, 5.3, 12.0, 3.6, hs); d = mix(d, thread(0.2 + 0.6 * hs), within(s2)); d = mix(d, marble(q, NAVY * 1.3, CREAM, 0.3), within(r - 2.0)); d = mix(d, thread(0.8), within(star(m, 1.7, 6.0, 2.6, hs)) * (0.5 + 0.5 * hs) + line(r, 2.0, 0.07) + line(r, 5.6, 0.07) + line(r, 9.2, 0.06)); d = mix(d, marble(q, BLACK * 1.3, GOLD, 0.3), line(r, 9.44, 0.17));
    col = mix(col, d, in_); gap = mix(gap, 1.0, in_); shine = 1.0;
  } else if (rm < 9.5) {
    // The chapel: small red and buff tiles with a figure on every fourth, a white aisle to the altar, the windows' colours lying across it.
    gap = slabs(q, vec2(0.62), 0.0, id); float luck = h21(id); vec2 f = (fract(q / 0.62) - 0.5) * 0.62; float fig = mod(id.x + 2.0 * id.y, 4.0); col = mod(id.x + id.y, 2.0) < 0.5 ? rgb(128.0, 62.0, 48.0) : rgb(186.0, 154.0, 112.0); col *= 0.86 + 0.22 * luck;
    float d = abs(f.x) + abs(f.y); float qf = length(abs(f) - vec2(0.1)) - 0.09; col = mix(col, fig < 0.5 ? rgb(214.0, 180.0, 116.0) : col, within(qf) * near(0.1)); col = mix(col, rgb(120.0, 46.0, 34.0), fig < 0.5 ? within(length(f) - 0.05) * near(0.08) : 0.0);
    float ai = abs(q.y + 1.5); float aisle = within(ai - 1.9); vec2 b; float g2 = slabs(q, vec2(1.3, 0.95), 0.5, b); col = mix(col, marble(q + b, WHITE * 0.96, rgb(150.0, 146.0, 158.0), 0.5), aisle); gap = mix(gap, g2, aisle); col = mix(col, thread(0.6), line(ai, 1.9, 0.05)); float c0 = length(q - vec2(6.0, -1.5)); 
    float rose = star(q - vec2(6.0, -1.5), 1.4, 8.0, 3.2, hs); col = mix(col, marble(q, NAVY * 1.3, CREAM, 0.3), within(c0 - 1.65)); col = mix(col, thread(0.75), line(c0, 1.65, 0.06)); col = mix(col, thread(0.3 + 0.55 * hs), within(rose)); shine = 0.4;
    for (int k = 0; k < 3; k++) { vec2 w0 = vec2(-9.5 + float(k) * 8.0, -12.6) ; vec2 r = q - w0; r.x -= r.y * 0.24; vec2 u = r / vec2(1.15, 3.4); float in_ = smoothstep(1.0, 0.86, max(abs(u.x), length(vec2(u.x, max(-u.y - 0.4, 0.0) * 1.6)))) * smoothstep(1.0, 0.82, u.y); if (in_ > 0.0) { vec2 g = vec2(floor(u.x * 2.0 + 2.0), floor(u.y * 4.0 + 4.0)); float n = h21(g + float(k) * 3.0); vec3 tint = n < 0.28 ? vec3(1.0, 0.18, 0.12) : n < 0.52 ? vec3(0.16, 0.36, 1.0) : n < 0.76 ? vec3(1.0, 0.72, 0.16) : vec3(0.14, 0.85, 0.4); vec2 fg = abs(fract(vec2(u.x * 2.0, u.y * 4.0)) - 0.5); float lead = smoothstep(0.5, 0.4, max(fg.x, fg.y)); glow += tint * in_ * lead * 0.24 * (0.8 + 0.2 * vn(q * 1.3)); } }
  } else if (rm < 10.5) {
    // The Royal Gallery: black and white marble, a blue runner sewn with gold stars.
    gap = slabs(q, vec2(2.0), 0.0, id); float dark = mod(id.x + id.y, 2.0); col = marble(turned(h21(id) * 6.0) * q + id * 5.0, dark < 0.5 ? WHITE * 0.96 : BLACK * 1.2, dark < 0.5 ? rgb(140.0, 140.0, 156.0) : rgb(170.0, 170.0, 184.0), dark < 0.5 ? 0.6 : 0.5);
    float band = within(edge - 2.0); col = mix(col, marble(q, rgb(92.0, 40.0, 46.0), CREAM, 0.35), band); gap = mix(gap, 1.0, band); col = mix(col, thread(0.7), line(edge, 2.0, 0.06) + line(edge, 0.6, 0.05)); 
    vec3 k = col; carpet(k, relief, q - vec2(0.0, 1.0), vec2(2.6, 33.0), BLUE, NAVY, 0.0, on); if (on > 0.0 && abs(q.x) < 1.75) { vec2 g = vec2(q.x / 1.5 + 0.5 * mod(floor(q.y / 1.5), 2.0), q.y / 1.5); vec2 f = (fract(g) - 0.5) * 1.5; k = mix(k, thread(0.4 + 0.5 * step(0.0, f.x)), within(star(f, 0.3, 5.0, 3.0, hs)) * near(0.2)); } col = k; shine = 0.8 * (1.0 - on);
  } else if (rm < 11.5) {
    // The royal chambers: walnut boards, a deep carpet by the beds and a round one before the fire.
    col = boards(q, 0.4, 3.6, WALNUT_A * 1.2, WALNUT_B * 1.15, gap); shine = 0.3; float o2; carpet(col, relief, q - vec2(-1.0, -5.0), vec2(13.5, 7.4), PURPLE, rgb(120.0, 96.0, 40.0), 1.0, on); if (on > 0.5 && box(q - vec2(-1.0, -5.0), vec2(12.6, 6.5)) < 0.0) col = strewn(col, q, 1.6, 0.34, GOLD, 0.7);
    vec2 m = q - vec2(-10.6, 12.0); float r = length(m); float a = atan(m.y, m.x); float in_ = within(r - 3.2 - 0.06 * sin(a * 40.0)); float w = weave(q, 15.0); vec3 rug = RED * (0.62 + 0.42 * w); rug = mix(rug, CREAM * (0.7 + 0.3 * w), within(star(m, 2.5, 10.0, 3.2, hs))); rug = mix(rug, NAVY * (0.8 + 0.4 * w), within(r - 0.95)); rug = mix(rug, thread(w), line(r, 0.95, 0.05) + line(r, 2.8, 0.05)); col *= 1.0 - 0.4 * smoothstep(0.35, 0.0, r - 3.2) * (1.0 - in_); col = mix(col, rug, in_); relief += in_ * 0.02; on = max(on, in_);
  } else if (rm < 12.5) {
    // The treasury: granite plates in brass, a seal in the middle of them, coins dropped and never missed.
    gap = slabs(q, vec2(3.0), 0.0, id); col = mix(rgb(74.0, 70.0, 82.0), rgb(56.0, 54.0, 66.0), h21(id)); col *= 0.8 + 0.4 * h21(floor(q * 22.0)) * near(0.05) + 0.2 * vn(q * 2.0); vec2 f = 1.5 - abs(fract(q / 3.0) - 0.5) * 3.0; float s0 = min(f.x, f.y); col = mix(col, mix(BRASS, GOLD_HI, 0.3 * vn(q * 3.0)), within(s0 - 0.09)); col *= 1.0 - 0.45 * line(s0, 0.1, 0.016); col = mix(col, thread(0.85), within(length(f) - 0.2)); gap = 1.0;
    float r = length(q); vec3 d = marble(q, rgb(40.0, 34.0, 52.0), GOLD, 0.5); float s = star(q, 4.0, 12.0, 4.0, hs); d = mix(d, thread(0.15 + 0.6 * hs), within(s)); d = mix(d, marble(q, WINE, GOLD, 0.4), within(r - 1.7)); d = mix(d, thread(0.85), line(r, 1.7, 0.08) + line(r, 4.5, 0.1) + line(r, 4.2, 0.03)); d = mix(d, thread(0.9), within(crown(q))); col = mix(col, d, within(r - 4.6)); shine = 0.6;
    vec2 g = floor(q * 1.7); vec2 o = fract(q * 1.7) - 0.25 - 0.5 * vec2(h21(g), h21(g + 5.0)); float hoard = min(length((q - vec2(-12.0, 2.5)) * vec2(0.8, 1.0)), length((q - vec2(6.0, 6.5)) * vec2(0.8, 1.0))); float coin = within((length(o) - 0.12) / 1.7) * step(1.0 - 0.75 * smoothstep(8.0, 4.5, hoard), h21(g + 9.0)) * near(0.05); col = mix(col, thread(0.45 + 0.6 * step(0.0, o.x + o.y)), coin); relief += coin * 0.012;
  } else if (rm < 13.5) {
    // The observatory: a night of blue stone with the heavens let into it in brass.
    col = mix(NAVY * 0.8, rgb(26.0, 30.0, 74.0), vn(q * 0.5)) * (0.84 + 0.3 * vn(q * 2.2)); vec2 g = floor(q * 2.4); vec2 o = fract(q * 2.4) - 0.2 - 0.6 * vec2(h21(g), h21(g + 3.0)); float big = h21(g + 8.0); col = mix(col, WHITE, within((length(o) - 0.03 - 0.06 * step(0.92, big)) / 2.4) * step(0.62, big) * near(0.05)); float r = length(q); float a = atan(q.y, q.x);
    float ring = line(r, 15.0, 0.07) + line(r, 14.2, 0.03) + line(r, 11.0, 0.05) + line(r, 7.0, 0.05) + line(r, 3.4, 0.05); float deg = abs(fract(a / 6.28318 * 72.0) - 0.5) / 72.0 * 6.28318 * r; float tick = within(max(abs(r - 14.6) - 0.36, 0.5 / 72.0 * 6.28318 * r - deg - 0.05)); float house = (0.5 - abs(fract(a / 6.28318 * 12.0) - 0.5)) / 12.0 * 6.28318 * r; float sp = within(max(abs(r - 9.0) - 5.2 + 0.0, house - 0.03)) * step(3.4, r); 
    col = mix(col, thread(0.6), min(1.0, ring + tick + sp * 0.8)); float s = star(q, 3.2, 16.0, 4.0, hs); col = mix(col, thread(0.25 + 0.65 * hs), within(s)); col = mix(col, thread(1.0), within(r - 1.1)); col *= 1.0 - 0.4 * line(r, 1.1, 0.03);
    // Seven wanderers on their rounds, and the moon's quarters along the outer one.
    for (int k = 0; k < 6; k++) { float t = float(k) * 1.047 + 0.4; vec2 m = q - vec2(cos(t), sin(t)) * (k < 3 ? 7.0 : 11.0); float d = length(m); vec3 orb = k == 0 ? RED : k == 1 ? rgb(226.0, 160.0, 74.0) : k == 2 ? rgb(90.0, 170.0, 190.0) : k == 3 ? CREAM : k == 4 ? GREEN * 1.5 : rgb(150.0, 110.0, 200.0); col = mix(col, thread(0.7), line(d, 0.72, 0.045)); col = mix(col, orb * (0.8 + 0.35 * step(m.x + m.y, 0.0)), within(d - 0.55)); }
    for (int k = 0; k < 8; k++) { float t = float(k) * 0.7854; vec2 c = vec2(cos(t), sin(t)); vec2 m = q - c * 12.6; float d = length(m); float lit = float(k) / 4.0 - 1.0; col = mix(col, WHITE * 0.3, within(d - 0.6)); float shade_ = length(m - vec2(lit * 1.2, 0.0)); col = mix(col, WHITE, within(max(d - 0.6, 0.6 - shade_))); }
    float hem = within(edge - 0.9); col = mix(col, marble(q, WHITE * 0.92, rgb(140.0, 146.0, 166.0), 0.5), hem); col = mix(col, thread(0.7), line(edge, 0.9, 0.05)); gap = 1.0; shine = 0.8;
  } else {
    // The war room: oak, and the realm itself for a carpet: its coasts, its hills, its roads and its towns.
    col = boards(q.yx, 0.46, 4.0, OAK_B * 1.05, OAK_B * 0.82, gap); shine = 0.25; vec2 m = q - vec2(-1.0, -1.0); carpet(col, relief, m, vec2(13.0, 11.0), rgb(38.0, 74.0, 98.0), WINE, 1.0, on);
    if (on > 0.5 && box(m, vec2(12.1, 10.1)) < 0.0) { float w = 0.68 + 0.36 * weave(q, 15.0); float land = 1.0 - length(m / vec2(11.0, 8.8)) + (vn(m * 0.3 + 3.0) - 0.5) * 0.85 + (vn(m * 1.1 + 8.0) - 0.5) * 0.3 - 0.12; float coast = land / 0.12; col = mix(col, col * 1.35, 0.6 * smoothstep(-0.16, 0.0, land)); vec3 g = mix(rgb(120.0, 130.0, 74.0), rgb(176.0, 152.0, 96.0), smoothstep(0.35, 0.7, vn(m * 0.4 + 17.0))) * w; float hills = smoothstep(0.62, 0.72, vn(m * 0.55 + 31.0)); vec2 t = fract(m * 1.15) - 0.5; g = mix(g, mix(rgb(108.0, 88.0, 70.0), CREAM, step(0.0, t.x)) * w, hills * within((abs(t.x) * 1.3 + t.y * 0.9 - 0.22) / 1.15) * step(-0.26, t.y) * near(0.3)); col = mix(col, g, within(-coast * 0.12)); col = mix(col, WINE * w, line(land, 0.0, 0.012) * 0.0 + within(abs(land) * 3.0 - 0.05));
      float road = abs(vn(m * 0.22 + 40.0) - 0.5); col = mix(col, CREAM * w, within(road * 4.0 - 0.05) * step(0.04, land) * step(0.4, fract((m.x + m.y) * 1.4))); vec2 c = floor(m / 3.4); vec2 o = m - (c + 0.3 + 0.4 * vec2(h21(c), h21(c + 4.0))) * 3.4; if (land > 0.12 && h21(c + 11.0) > 0.45) { float d = length(o); col = mix(col, RED * 1.15 * w, within(d - 0.26)); col = mix(col, thread(0.7), line(d, 0.33, 0.045)); } }
  }
  if (rm != 8.0 || edge > 0.0) { float j = within(gap - 0.022) * (1.0 - on); col *= 1.0 - 0.42 * j * min(1.0, 0.05 / aa); relief -= 0.012 * smoothstep(0.05, 0.0, gap) * (1.0 - on); }
  // A threshold in each doorway: one long stone bound in brass.
  if (edge < 0.0) { float x = side == 0.0 || e2.x < e2.y ? abs(l.x - (l.x < 70.0 ? 49.0 : 91.0)) : 0.0; col = marble(p * 0.8, LIME_B * 0.92, LIME_A, 0.4); col = mix(col, BRASS, line(-edge, 0.12, 0.07)); shine = 0.3; }
  col *= 0.93 + 0.12 * wear; float near_ = smoothstep(0.0, 1.5, max(edge, 0.0)); col *= mix(0.66, 1.0, edge < 0.0 ? 0.6 : near_);
  vec3 lampl = texture2D(uLit, (p + 0.5) / vec2(${(KEEP.lx1 - KEEP.lx0 + 1).toFixed(1)}, ${(KEEP.d + 1).toFixed(1)})).rgb; glow += lin(col) * lampl * 1.5 + lampl * lampl * shine * 0.05;`;

/** The three floors: one level sheet to each room and doorway, `y` high. `lampAt(x, z)` is the light of the lamps on a spot, in cells of the map. */
export function buildCastleFloor({ cls, W, D, ox, oz, y, lampAt }) {
  const lit = new Uint8Array((W + 1) * (D + 1) * 4);
  for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) lampAt(x, z).forEach((v, k) => { lit[(z * (W + 1) + x) * 4 + k] = Math.min(255, v * 255); });
  const material = landMaterial({ key: 'castle', ox, oz, uniforms: { uLit: { value: dataSheet(lit, W + 1, D + 1) } }, head: HEAD, body: BODY });
  return CASTLE_FLOORS.map((f) => {
    const pos = [];
    const idx = [];
    // Under the walls and the furniture too: nothing shows there, and the sheets stay few.
    const open = (x, z) => cls(x, z) !== 0;
    const seen = new Set();
    for (let z = f.z0; z < f.z1; z++) for (let x = f.x0 - KEEP.lx0; x < f.x1 - KEEP.lx0; x++) {
      if (!open(x, z) || seen.has(z * W + x)) continue;
      let [w, d] = [1, 1];
      while (w < 24 && open(x + w, z) && !seen.has(z * W + x + w)) w++;
      while (d < 24 && Array.from({ length: w }, (_, i) => open(x + i, z + d) && !seen.has((z + d) * W + x + i)).every(Boolean)) d++;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) seen.add((z + j) * W + x + i);
      const at = pos.length / 3;
      pos.push(ox + x, y, oz + z, ox + x, y, oz + z + d, ox + x + w, y, oz + z + d, ox + x + w, y, oz + z);
      idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    geo.setAttribute('aTop', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `falenstine-floor-${f.level}`;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
}
