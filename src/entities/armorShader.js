/**
 * What `ArmorMaterial` (armorSurface.js) draws for each pixel of a piece of armour.
 *
 * `vArmorPlace` is the pixel's place in the painting, in cells; the painting is looked up one cell at a time, never
 * blended, so every edge in it is known exactly. A cell is drawn as four by four points (`t`), and the grain of each
 * material is laid out on those, so close up it still reads as a thing built in blocks, only finer ones. As the points
 * grow smaller than a pixel the grain fades, and past that the painting itself is averaged.
 */
export const ARMOR_VERT = `
#ifndef USE_COLOR
  attribute vec4 color;
#endif
attribute vec4 src;
attribute vec3 side;
centroid varying vec3 vArmorPlace;
flat varying float vArmorWay;
varying vec4 vArmorPaint;
varying vec3 vArmorFace;`;

/** How a surface leans and shines, and the grain of what it is made of. */
export const ARMOR_GRAIN = `
float armorShine;   // how much of a mirror the surface is here
vec2 armorTilt;     // how it leans, across and up the painting
vec3 armorAcross, armorOver;   // which ways those are, seen from the eye
float armorWorn;    // 1 on a piece of armour
vec3 armorLight;    // what glows

float aHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float aNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y); }
/** The grain of a material at point \`t\` (four to a cell): how it leans, how light it is, how much of a mirror. */
void aGrain(int k, vec2 t, float near, float mid, inout vec2 lean, inout float tint, inout float shine) {
  if (k == 1) {
    // Steel, brushed across, with a few nicks and the slow waves of the hammer.
    float s = aHash(vec2(floor((t.x + aHash(vec2(t.y, 3.0)) * 40.0) / 11.0), t.y));
    float nick = step(0.988, aHash(t + 7.0));
    float wave = aNoise(t * 0.11);
    tint *= 1.0 + (s - 0.5) * 0.13 * near + (wave - 0.5) * 0.10 * mid - nick * 0.22 * near;
    lean += vec2((aNoise(t * 0.13 + 5.0) - 0.5) * 0.35 * mid, (s - 0.5) * 0.16 * near + (wave - 0.5) * 0.3 * mid);
    shine = 1.0;
  } else if (k == 2) {
    // Leather: pebbled, creased, darker in the creases.
    float g = aHash(floor(t * 0.5 + vec2(aHash(vec2(floor(t.y * 0.5), 1.0)), 0.0))), h = aHash(t);
    float c = abs(aNoise(t * vec2(0.09, 0.16)) - 0.5);
    float crease = smoothstep(0.035, 0.0, c);
    tint *= 1.0 + ((g - 0.5) * 0.13 + (h - 0.5) * 0.09 - crease * 0.24) * near + (aNoise(t * 0.07 + 9.0) - 0.5) * 0.18 * mid;
    lean += vec2(g - 0.5, h - 0.5) * 0.34 * near;
    shine = 0.18;
  } else if (k == 3) {
    // Gold and brass: a soft polish, chased with a fine line.
    float h = aHash(t), wave = aNoise(t * 0.16 + 3.0);
    tint *= 1.0 + (h - 0.5) * 0.07 * near + (wave - 0.5) * 0.16 * mid;
    lean += (vec2(aNoise(t * 0.2), aNoise(t * 0.2 + 31.0)) - 0.5) * 0.4 * mid;
    shine = 1.15;
  } else if (k == 4) {
    // Cloth: thread over thread, hanging in soft folds.
    float over = mod(t.x + t.y, 2.0), a = aHash(vec2(t.x, floor(t.y / 6.0))), b = aHash(vec2(floor(t.x / 6.0), t.y + 50.0));
    float w = t.x * 0.15 + aNoise(vec2(t.x * 0.05, t.y * 0.02)) * 5.0, fold = sin(w);
    tint *= 1.0 + ((over - 0.5) * 0.09 + (mix(a, b, over) - 0.5) * 0.12) * near + fold * 0.07 * mid;
    lean += vec2(cos(w) * 0.26 * mid, (over - 0.5) * 0.14 * near);
    shine = 0.02;
  } else if (k == 5) {
    // Beaten metal: a dent beside a dent.
    vec2 q = t / 5.0, c = floor(q); float best = 9.0; vec2 to = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(float(i), float(j)); vec2 o = g + 0.25 + 0.5 * vec2(aHash(g), aHash(g + 19.0)) - q; float d = dot(o, o); if (d < best) { best = d; to = o; } }
    tint *= 1.0 + (best * 0.36 - 0.10) * mid + (aHash(t) - 0.5) * 0.10 * near;
    lean += to * 0.95 * mid;
    shine = 0.95;
  } else if (k == 6) {
    // Fur: strands of every length, dark at the root and light at the tip.
    float lane = t.x + floor(aNoise(vec2(t.x * 0.4, t.y * 0.05)) * 3.0);
    float l = 9.0 + floor(aHash(vec2(lane, 2.0)) * 8.0), o = aHash(vec2(lane, 5.0)) * 30.0;
    float v = fract((t.y + o) / l), id = aHash(vec2(lane, floor((t.y + o) / l)));
    tint *= mix(1.0, mix(1.22, 0.66, v) * (0.88 + id * 0.24), max(near, mid * 0.45));
    lean += vec2((id - 0.5) * 0.9, -0.22) * near + vec2((aNoise(vec2(t.x * 0.12, t.y * 0.04)) - 0.5) * 0.7, 0.0) * mid;
    shine = 0.05;
  } else if (k == 7) {
    // Scales, each row lapped by the one above it.
    float row = floor(t.y / 6.0), x = t.x + mod(row, 2.0) * 4.0, col = floor(x / 8.0);
    vec2 f = vec2(mod(x, 8.0) - 3.5, mod(t.y, 6.0));
    float hang = abs(f.x) > 3.0 ? 3.0 : abs(f.x) > 2.0 ? 1.0 : 0.0;
    if (f.y < hang) { row -= 1.0; col = floor((t.x + mod(row, 2.0) * 4.0) / 8.0); f = vec2(mod(t.x + mod(row, 2.0) * 4.0, 8.0) - 3.5, f.y + 6.0); hang = 0.0; }
    float id = aHash(vec2(col, row)), up = f.y - hang;
    float lip = up < 1.0 ? 1.0 : 0.0, root = smoothstep(4.0, 7.0, f.y);
    tint *= mix(1.0, (0.90 + id * 0.2) * (1.0 + lip * 0.30 - root * 0.42), mid) * (1.0 + (aHash(t) - 0.5) * 0.08 * near);
    lean += vec2(f.x * 0.11, -0.12 + lip * -0.35) * mid;
    shine = 0.55;
  } else if (k == 8) {
    // Horn, tusk and bone: grown in rings, grooved along its length.
    float r = aHash(vec2(floor((t.y + floor(aNoise(vec2(t.x * 0.3, 1.0)) * 3.0)) * 0.5), 4.0)), l = aHash(vec2(t.x, floor(t.y / 14.0)));
    float pit = step(0.975, aHash(t + 2.0));
    tint *= 1.0 + ((r - 0.5) * 0.12 + (l - 0.5) * 0.12 - pit * 0.22) * near + (aNoise(t * vec2(0.18, 0.05)) - 0.5) * 0.14 * mid;
    lean += vec2((l - 0.5) * 0.4, (r - 0.5) * 0.24) * near;
    shine = 0.32;
  } else if (k == 9 || k == 13) {
    // Ice and cut stones: flat faces that each catch another light, and a spark here and there.
    vec2 q = t / (k == 9 ? 7.0 : 4.6), c = floor(q); float a = 9.0, b = 9.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(float(i), float(j)); vec2 o = g + vec2(aHash(g + 3.0), aHash(g + 41.0)) - q; float d = dot(o, o); if (d < a) { b = a; a = d; id = aHash(g + 11.0); } else if (d < b) b = d; }
    float ridge = smoothstep(0.16, 0.0, sqrt(b) - sqrt(a)), spark = step(0.99, aHash(t + 5.0));
    tint *= 1.0 + ((id - 0.5) * 0.30 + ridge * 0.26) * mid + spark * 0.5 * near;
    lean += (vec2(id, fract(id * 7.3)) - 0.5) * 1.1 * mid;
    shine = k == 9 ? 0.95 : 1.3;
  } else if (k == 10) {
    // Wood: long grain, a knot now and then.
    float w = t.x * 0.8 + aNoise(t * vec2(0.10, 0.035)) * 9.0, r = fract(w * 0.32), f = aHash(vec2(t.x, floor(t.y / 9.0)));
    float dark = step(r, 0.24);
    tint *= 1.0 + (f - 0.5) * 0.14 * near - dark * 0.22 * max(near, mid * 0.5);
    lean += vec2((r - 0.5) * 0.4, 0.0) * near;
    shine = 0.08;
  } else if (k == 11) {
    // Shell and chitin: lacquered, ribbed, freckled.
    float w = t.y * 0.55 + aNoise(t * 0.10) * 4.0, r = sin(w), s = step(0.95, aHash(floor(t * 0.5)));
    tint *= 1.0 + r * 0.08 * mid + (aNoise(t * 0.14 + 2.0) - 0.5) * 0.22 * mid - s * 0.16 * near;
    lean += vec2((aNoise(t * 0.12) - 0.5) * 0.5, cos(w) * 0.3) * mid;
    shine = 0.85;
  } else if (k == 12) {
    // Feathers: a quill, barbs running off it, each tip over the next.
    float row = floor(t.y / 11.0), x = t.x + mod(row, 2.0) * 4.0, col = floor(x / 8.0);
    vec2 f = vec2(mod(x, 8.0) - 3.5, mod(t.y, 11.0));
    float hang = floor(f.x * f.x * 0.34);
    if (f.y < hang) { row -= 1.0; x = t.x + mod(row, 2.0) * 4.0; col = floor(x / 8.0); f = vec2(mod(x, 8.0) - 3.5, f.y + 11.0); hang = 0.0; }
    float id = aHash(vec2(col, row)), barb = mod(floor(f.y + abs(f.x)), 2.0), quill = abs(f.x) < 0.6 ? 1.0 : 0.0, lip = f.y - hang < 1.0 ? 1.0 : 0.0;
    tint *= mix(1.0, (0.88 + id * 0.24) * (1.0 + quill * 0.20 + lip * 0.22 - smoothstep(7.0, 12.0, f.y) * 0.40), mid) * (1.0 + (barb - 0.5) * 0.13 * near);
    lean += vec2(sign(f.x) * 0.22 + (barb - 0.5) * 0.2 * near, -0.1) * mid;
    shine = 0.14;
  } else if (k == 14) {
    // Stone: chipped, pitted, cracked.
    float a = aNoise(t * 0.22), b = aHash(floor(t * 0.5)), h = aHash(t), c = smoothstep(0.03, 0.0, abs(aNoise(t * 0.13 + 11.0) - 0.5));
    tint *= 1.0 + (a - 0.5) * 0.24 * mid + ((b - 0.5) * 0.14 + (h - 0.5) * 0.12) * near - c * 0.38 * max(near, mid * 0.6);
    lean += vec2(b - 0.5, h - 0.5) * 0.5 * near + (vec2(a, aNoise(t * 0.22 + 17.0)) - 0.5) * 0.6 * mid;
    shine = 0.12;
  } else if (k == 15) {
    // Mail: ring through ring.
    float row = floor(t.y / 3.0), x = mod(t.x + mod(row, 2.0) * 2.0, 4.0), y = mod(t.y, 3.0);
    float ring = y > 1.5 ? (x > 0.5 && x < 2.5 ? 1.0 : 0.35) : (x < 0.5 || x > 2.5 ? 0.8 : 0.0);
    tint *= mix(0.86, 0.52 + ring * 0.72, near);
    lean += vec2((x - 1.5) * 0.3, (y - 1.0) * 0.4) * near;
    shine = 0.4 + ring * 0.6;
  }
}`;

export const ARMOR_FRAG = `
centroid varying vec3 vArmorPlace;
flat varying float vArmorWay;
varying vec4 vArmorPaint;
varying vec3 vArmorFace;
uniform sampler3D armorPaint;
uniform vec3 armorCells;
#define FAR 1.1   // cells to a pixel from which on no single one is drawn
vec3 aLinear(vec3 c) { return mix(c / 12.92, pow(max((c + 0.055) / 1.055, 0.0), vec3(2.4)), step(vec3(0.04045), c)); }
int aMade(vec4 c) { ivec3 b = ivec3(c.rgb * 255.0 + 0.5); return (b.r & 1) | ((b.g & 1) << 1) | ((b.b & 3) << 2); }
vec4 aCell(ivec3 c) { return any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, ivec3(armorCells))) ? vec4(0.0) : texelFetch(armorPaint, c, 0); }
/** Whether two cells are one material in one colour: painters vary the shade of every cell a little. */
bool aAlike(vec4 a, vec4 b) {
  vec3 d = abs(a.rgb - b.rgb);
  return d.r + d.g + d.b < 0.07 + 0.11 * min(a.r + a.g + a.b, b.r + b.g + b.b) && (a.a > 0.9975) == (b.a > 0.9975);
}
/** The outermost painted cell of a column near \`c\`, seen along \`N\`, and how many cells above \`c\` it lies (-9: none). */
vec4 aTop(ivec3 c, ivec3 N, out int h) {
  vec4 v = aCell(c), u;
  h = 0;
  if (v.a > 0.0) {
    u = aCell(c + N);
    if (u.a > 0.0) { v = u; h = 1; u = aCell(c + N + N); if (u.a > 0.0) { v = u; h = 2; } }
    return v;
  }
  for (int i = 1; i < 4; i++) { v = aCell(c - N * i); if (v.a > 0.0) { h = -i; return v; } }
  h = -9;
  return v;
}
/** The painted surface over or under \`c\`, seen along \`N\`: false where there is none near it, or it is buried deep. */
bool aFind(inout ivec3 c, ivec3 N, bool bare, out vec4 own) {
  own = aCell(c);
  if (own.a > 0.0) {
    for (int i = 0; i < 4; i++) { vec4 u = aCell(c + N); if (u.a == 0.0) return true; if (bare && i > 0) return false; own = u; c += N; }
    return false;
  }
  for (int i = 1; i < (bare ? 2 : 4); i++) {
    own = aCell(c - N * i);
    if (own.a > 0.0) { c -= N * i; return true; }
    own = aCell(c + N * i);
    if (own.a > 0.0) { c += N * i; return aCell(c + N).a == 0.0; }
  }
  return false;
}
/** How far past the edge between two colours a point lies, in cells, at the corner of a cell that both meet at. */
float aCut(vec2 p, bool a, bool b, bool one, bool d, bool beside, bool above, bool few) {
  if (!a || !b || !one) return -1.0;
  if (!d) return few ? (p.x + p.y - 0.70) * 0.707 : -1.0;
  if (beside && above) return (p.x + p.y - 0.5) * 0.707;
  if (beside) return (p.x * 0.5 + p.y - 0.25) * 0.894;
  if (above) return (p.x + p.y * 0.5 - 0.25) * 0.894;
  return (p.x + p.y - 0.86) * 0.707;
}`;

/** The paint under this pixel. With `ARMOR_GLOW` it is light, which only cells that glow have a part in. */
export const COLOR = `
{
  armorShine = 0.0;
  armorTilt = vec2(0.0);
  armorWorn = 0.0;
  armorLight = vec3(0.0);
  int word = int(vArmorWay + 0.5) - 2;
  if (word < 0) diffuseColor.rgb *= vArmorPaint.rgb;
  else {
    armorWorn = 1.0;
    int way = word & 7, made = (word >> 3) & 15;
    bool bare = word >= 256;
    int an = way >> 1;
    ivec3 N, U, V;
    vec3 s = vArmorPlace;
    vec4 own = vec4(0.0);
    ivec3 c = ivec3(floor(s));
    bool drawn = false;
    // Looked at from whichever side of the painting the surface leans to on the whole; the wall of a deep step from
    // where the wall itself faces.
    int flatWay = way;
    vec3 face = abs(vArmorFace);
    // Where it leans as much to one side as to another, or lies just where two cells meet, every pixel has to choose alike.
    face[an] += 0.03;
    s[an] += (way & 1) == 1 ? 0.03 : -0.03;
    an = face.x > face.y && face.x > face.z ? 0 : face.y > face.z ? 1 : 2;
    way = an * 2 + (vArmorFace[an] < 0.0 ? 1 : 0);
    for (int go = 0; go < 2 && !drawn; go++) {
      if (go == 1) { if (flatWay == way) break; way = flatWay; an = way >> 1; }
      N = an == 0 ? ivec3(1, 0, 0) : an == 1 ? ivec3(0, 1, 0) : ivec3(0, 0, 1);
      if ((way & 1) == 1) N = -N;
      c = ivec3(floor(s));
      if (word < 512) drawn = aFind(c, N, bare, own);
    }
    U = an == 0 ? ivec3(0, 0, 1) : ivec3(1, 0, 0);
    V = an == 1 ? ivec3(0, 0, 1) : ivec3(0, 1, 0);
    vec2 uv = vec2(dot(s, vec3(U)), dot(s, vec3(V)));
    // Taken before the side is chosen, so that the line where one side meets the next is no jump.
    vec3 dx = dFdx(s), dy = dFdy(s);
    vec2 gx = vec2(dot(dx, vec3(U)), dot(dx, vec3(V))), gy = vec2(dot(dy, vec3(U)), dot(dy, vec3(V)));
    float px = max(length(gx), length(gy));      // cells to a pixel
    float near = clamp(2.0 - px * 5.2, 0.0, 1.0), mid = clamp(1.7 - px * 1.15, 0.0, 1.0);
    #ifndef ARMOR_GLOW
    // Which way the painting runs on the screen, to lean the light by.
    vec3 ex = dFdx(-vViewPosition), ey = dFdy(-vViewPosition);
    float turn = gx.x * gy.y - gx.y * gy.x;
    vec3 across = (ex * gy.y - ey * gx.y) * sign(turn), over = (ey * gx.x - ex * gy.x) * sign(turn);
    armorAcross = across / max(length(across), 1e-9);
    armorOver = over / max(length(over), 1e-9);
    if (abs(turn) < 1e-12) { armorAcross = armorOver = vec3(0.0); near = mid = 0.0; }
    #endif
    vec3 paint = vArmorPaint.rgb;
    float light = vArmorPaint.a * 255.0 / 128.0;
    float tint = 1.0, edge = 9.0, seam = 9.0, wall = 9.0;
    vec2 toEdge = vec2(0.0), toWall = vec2(0.0);
    bool lit = false, run = false;
    vec2 t = floor(uv * 4.0);
    if (word < 512) {
      if (drawn) { made = aMade(own); paint = own.rgb; lit = own.a < 0.9975; }
      if (drawn && px < FAR) {
        vec2 q = fract(uv) - 0.5;
        int h;
        if (made == 6) {
          // Fur has no straight edges: each strand carries its colour as far as it reaches.
          float reach = (aHash(vec2(t.x, 1.0)) - 0.35) * 0.9;
          int dv = int(floor(uv.y + reach) - floor(uv.y));
          vec4 tuft = aTop(c + V * dv, N, h);
          if (tuft.a > 0.0 && aMade(tuft) == 6) { c += V * dv + N * h; own = tuft; q.y = fract(uv.y + reach) - 0.5; }
        }
        vec4 n[9];
        int up[9];
        bool same[9], far[9];
        float few = 0.0;
        for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
          int k = i + 3 * j;
          if (k == 4) { n[4] = own; up[4] = 0; } else n[k] = aTop(c + U * (i - 1) + V * (j - 1), N, up[k]);
          same[k] = up[k] == -9 || aAlike(n[k], own);
          #ifdef ARMOR_GLOW
            if (n[k].a > 0.9975) { same[k] = true; up[k] = -9; }
          #endif
          far[k] = !same[k];
          if (same[k]) few += 1.0;
        }
        // Edges of colour: the corner of a cell belongs to its neighbours where they make a slope across it.
        bool some = few > 5.5;
        vec2 p = q, m = -q;
        float c0 = aCut(vec2(m.x, m.y), far[3], far[1], far[3] && far[1] && aAlike(n[3], n[1]), far[0], same[6], same[2], some);
        float c1 = aCut(vec2(p.x, m.y), far[5], far[1], far[5] && far[1] && aAlike(n[5], n[1]), far[2], same[8], same[0], some);
        float c2 = aCut(vec2(m.x, p.y), far[3], far[7], far[3] && far[7] && aAlike(n[3], n[7]), far[6], same[0], same[8], some);
        float c3 = aCut(vec2(p.x, p.y), far[5], far[7], far[5] && far[7] && aAlike(n[5], n[7]), far[8], same[2], same[6], some);
        float cut = max(max(c0, c1), max(c2, c3));
        vec4 next = cut == c0 ? n[3] : cut == c1 ? n[5] : cut == c2 ? n[3] : n[5];
        // Its own colour runs into its like next to it, so that only edges are edges.
        vec2 w = abs(q);
        int kx = q.x < 0.0 ? 3 : 5, ky = q.y < 0.0 ? 1 : 7, kd = kx + ky - 4;
        vec3 own3 = own.rgb;
        vec3 a = same[kx] && up[kx] > -9 ? n[kx].rgb : own3, b = same[ky] && up[ky] > -9 ? n[ky].rgb : own3, d = same[kd] && up[kd] > -9 ? n[kd].rgb : own3;
        vec3 blend = mix(mix(own3, a, w.x), mix(b, d, w.x), w.y);
        float aa = max(px * 0.5, 0.004);
        float past = smoothstep(-aa, aa, cut);
        vec3 their = next.rgb;
        // How far off the nearest edges are.
        if (far[3]) { float e = q.x + 0.5; if (e < seam) { seam = e; run = false; } }
        if (far[5]) { float e = 0.5 - q.x; if (e < seam) { seam = e; run = false; } }
        if (far[1]) { float e = q.y + 0.5; if (e < seam) { seam = e; run = true; } }
        if (far[7]) { float e = 0.5 - q.y; if (e < seam) { seam = e; run = true; } }
        if (cut > -0.9) seam = min(seam, abs(cut));
        // A step of two cells or more is the edge of a plate, unless the surface goes on climbing: then it is a slope.
        for (int k = 1; k < 9; k += 2) {
          vec2 way2 = k == 3 ? vec2(-1.0, 0.0) : k == 5 ? vec2(1.0, 0.0) : k == 1 ? vec2(0.0, -1.0) : vec2(0.0, 1.0);
          float e = 0.5 - dot(q, way2);
          if (abs(up[k]) < 2 || e > (up[k] < 0 ? edge : wall)) continue;
          int back = up[8 - k];
          if (back == 0) aTop(c - (U * int(way2.x) + V * int(way2.y)) * 2, N, back);
          if (back != -9 && sign(float(back)) == -sign(float(up[k]))) continue;
          if (up[k] < 0) { edge = e; toEdge = way2; } else { wall = e; toWall = way2; }
        }
        // Two shades of one material meet in a fine line; two materials in a groove.
        vec4 beside = far[kx] ? n[kx] : far[ky] ? n[ky] : next;
        bool other = seam < 9.0 && aMade(beside) != made;
        if (past > 0.5) { made = aMade(next); lit = next.a < 0.9975; }
        paint = mix(blend, their, past);
        bool metal = made == 1 || made == 3 || made == 5 || made == 15;
        float fine = clamp(2.4 - px * 2.2, 0.0, 1.0), line = max(0.13, px * 0.75);
        // A rim is worn bright and leans away; the foot of a step lies in the shade of it.
        float r = smoothstep(line * 1.25, line * 0.75, edge) * fine;
        tint *= 1.0 + r * (metal ? 0.34 : made == 6 ? 0.0 : 0.16);
        armorTilt += toEdge * smoothstep(0.34, 0.05, edge) * (metal ? 0.75 : 0.45);
        float f = smoothstep(0.5, 0.0, wall) * fine;
        tint *= 1.0 - f * f * 0.55;
        if (seam < 9.0 && made != 6 && !lit) {
          float g = smoothstep(line * 1.2, line * 0.8, seam) * fine;
          tint *= 1.0 - g * (other ? 0.40 : 0.14);
          float lip = smoothstep(line * 1.1, line * 1.4, seam) * smoothstep(line * 2.6, line * 2.1, seam) * near;
          if (other) tint *= 1.0 + lip * (metal ? 0.22 : 0.10);
          // Stitches along the edge of hide and cloth.
          if (other && (made == 2 || made == 4) && cut < -0.2) {
            float along = mod(run ? t.x : t.y, 4.0);
            if (seam > 0.25 && seam < 0.5) tint *= along < 2.5 ? 1.0 + 0.42 * near : 1.0 - 0.26 * near;
          }
        }
        // Rivets where a band is wide enough to take them.
        if ((made == 3 || made == 1) && near > 0.0 && same[kx] && same[ky] && same[kd] && up[kx] == 0 && up[ky] == 0 && up[kd] == 0) {
          vec2 cr = floor(uv + 0.5);
          bool band = far[8 - kx] || far[8 - ky] || up[8 - kx] < -1 || up[8 - ky] < -1;
          if (band && mod(cr.x, 2.0) < 0.5 && mod(cr.y + cr.x * 0.5, 2.0) < 0.5) {
            vec2 o = (t + 0.5) * 0.25 - cr; float e = length(o);
            if (e < 0.30) { tint *= 1.0 + (0.20 + (o.y - o.x) * 0.7) * near; armorTilt += o * 2.6 * near; }
            else if (e < 0.42) tint *= 1.0 - 0.34 * near;
          }
        }
      }
      #ifndef ARMOR_GLOW
      // Too far off for single cells: the painting averaged.
      float away = smoothstep(0.62, FAR, px);
      if (away > 0.0) {
        vec4 soft = textureLod(armorPaint, s / armorCells, log2(max(px, 1.0)) + 0.4);
        if (soft.a > 0.02) paint = mix(paint, soft.rgb / soft.a, away);
      }
      #endif
    }
    vec3 base = aLinear(paint);
    #ifdef ARMOR_GLOW
      diffuseColor.rgb *= base;
    #else
    if (lit) { armorLight = base; diffuseColor.rgb = vec3(0.0); }
    else {
      aGrain(made, t, near, mid, armorTilt, tint, armorShine);
      diffuseColor.rgb *= base * clamp(tint, 0.35, 1.9) * light;
      armorShine *= clamp(light, 0.3, 1.1);
    }
    #endif
  }
}`;

export const NORMAL = `#include <normal_fragment_maps>
if (armorWorn > 0.5) {
  normal = normalize(normal + armorAcross * armorTilt.x + armorOver * armorTilt.y);
}`;

export const GLINT = `if (armorWorn > 0.5) {
  vec3 gearV = normalize(vViewPosition);
  float rim = pow(clamp(1.0 - dot(normal, gearV), 0.0, 1.0), 3.0);
  // What a polished face mirrors: pale sky above, dark ground below, seen in the camera's own frame.
  float sky = smoothstep(-0.25, 0.75, reflect(-gearV, normal).y);
  vec3 glint = reflectedLight.indirectDiffuse * (sky * 0.75 + rim * 0.9 - 0.18);
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      float h = max(dot(normal, normalize(directionalLights[i].direction + gearV)), 0.0);
      glint += directionalLights[i].color * (0.10 * pow(max(h, 0.0), 18.0) + 0.16 * smoothstep(0.985, 0.998, h)) * (0.35 + diffuseColor.rgb);
    }
  #endif
  outgoingLight = max(outgoingLight + glint * armorShine, vec3(0.0)) + armorLight;
}
#include <opaque_fragment>`;
