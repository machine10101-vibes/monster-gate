import * as THREE from 'three';
import { clamp } from './voxel.js';
import { TILE, GROUND_NOISE_GLSL, injectCloudShadows, toonMaterial } from './materials.js';
import { LAYER, SHEET_PX, SHEET_SPAN, groundSheets, topLayer, wallLayer } from './groundSheet.js';

/**
 * How the ground is drawn.
 *
 * A land is a plan of one-unit cells, each with its kind of ground, its colour and its height. Drawn cell by cell
 * the plan showed: every path, shore, field and patch of snow ended in a flight of one-unit steps, and each
 * cell's colour was a flat square. Here the plan is handed to the shader as two small textures, one texel to a
 * cell, and the shader decides each texel of ground for itself:
 *
 * - which ground it is: the kinds round it are weighed by nearness, the line between them is bent by noise, and
 *   the surface heights of the two materials are set against each other, so grass closes in between cobbles and
 *   the crowns of the stones stand out of it;
 * - its colour: the colours of the cells round it that share its ground, blended;
 * - what lies on it: leaf litter under trees, silt along a stream, damp in the sand at the water's edge, shade at
 *   the foot of a cliff, flowers in a meadow.
 *
 * It all hangs on world position and the shared plan. Nothing is random per player and nothing changes what can
 * be walked, dug or gathered.
 */

/** Cells of the neighbouring land kept round the plan, so the blend runs on across a border. */
const PAD = 2;
/** A step this high (in quarter units) keeps the two grounds apart: a cliff's top does not bleed into its foot. */
const LEVEL_STEP = 4.3;
const WATER_LINE = 0.28;

/** Kinds of top: a cell's own ground, or the lip that runs under the next land. */
export const FACE = { TOP: 0, APRON: 1, WALL: 2 };
/** The face code of a wall facing along x (axis 0) or z (axis 1) with `hang` over its lip. */
export const wallFace = (axis, hang) => FACE.WALL + axis + hang * 2;

/** Ground cut square into a rolling land (terrain.js draws it flat): ZONE.WATER, ZONE.MINE and ZONE.LAKE. */
const CUT = new Set([7]);
/** A drowned cell's own colour over its bed. */
const BED_TINT = [0.98, 1.0, 0.94];
const drowned = (d, i) => !d.dry?.[i] && d.H[i] < (d.water?.[i] > -90 ? d.water[i] : WATER_LINE) - 0.02;

/** Difference of two levels, which wrap at 256. */
const apart = (a, b) => Math.abs(((a - b + 384) % 256) - 128);

const level = (h) => ((Math.round(h * 4) % 256) + 256) % 256;

/**
 * The plan as two textures. `plan`: RGB is half the cell's tint, A its layer (+64 where flowers grow, +128 where
 * a cell beside it differs). `state`: R nearness to water, G shade from higher ground beside it, B how deep in
 * the woods it is, A its level in quarter units.
 */
/** Bare earth in snow country is frozen: grey and cold, not the warm tan of a summer road. */
function chillPaths(plan, layer, w, d) {
  if (!layer.includes(LAYER.SNOW)) return;
  const packed = [];
  for (let z = 0; z < d; z++) {
    for (let x = 0; x < w; x++) {
      const j = z * w + x;
      if (layer[j] !== LAYER.PATH && layer[j] !== LAYER.DIRT && layer[j] !== LAYER.GRAVEL) continue;
      let cold = 0;
      let n = 0;
      let verge = 0;
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx;
          const zz = z + dz;
          if (xx < 0 || zz < 0 || xx >= w || zz >= d) continue;
          n++;
          const l = layer[zz * w + xx];
          if (l !== LAYER.PATH) verge++;
          if (l === LAYER.SNOW || l === LAYER.FROST || l === LAYER.ICE) cold++;
        }
      const k = clamp((cold / n - 0.12) / 0.34, 0, 1);
      const trodden = layer[j] === LAYER.PATH && (k > 0.5 || (verge > 2 && cold / verge > 0.7));
      if (!k && !trodden) continue;
      if (trodden) {
        // Deep in snow country a road is trodden snow, not earth, however broad it is.
        const g = plan[j * 4] * 0.35 + plan[j * 4 + 1] * 0.45 + plan[j * 4 + 2] * 0.2;
        packed.push(j);
        for (let c = 0; c < 3; c++) plan[j * 4 + c] = clamp(Math.round(g * [0.98, 1.02, 1.08][c]), 0, 255);
        continue;
      }
      for (let c = 0; c < 3; c++) plan[j * 4 + c] = clamp(Math.round(plan[j * 4 + c] * (1 - k * [0.22, 0.12, -0.12][c])), 0, 255);
    }
  }
  for (const j of packed) layer[j] = LAYER.PACKED;
  // Where a road widens or two meet, its middle is too far from the drifts to see them: it is packed from its sides in.
  for (let round = 0; packed.length && round < 4; round++) {
    const more = [];
    for (let z = 0; z < d; z++) {
      for (let x = 0; x < w; x++) {
        const j = z * w + x;
        if (layer[j] !== LAYER.PATH) continue;
        let near = 0;
        let warm = 0;
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx;
            const zz = z + dz;
            if (xx < 0 || zz < 0 || xx >= w || zz >= d) continue;
            const l = layer[zz * w + xx];
            if (l === LAYER.PACKED || l === LAYER.SNOW || l === LAYER.FROST || l === LAYER.ICE) near++;
            else if (l !== LAYER.PATH) warm++;
          }
        if (near > 3 && warm < 3) more.push(j);
      }
    }
    if (!more.length) break;
    for (const j of more) {
      const g = plan[j * 4] * 0.35 + plan[j * 4 + 1] * 0.45 + plan[j * 4 + 2] * 0.2;
      for (let c = 0; c < 3; c++) plan[j * 4 + c] = clamp(Math.round(g * [0.98, 1.02, 1.08][c]), 0, 255);
      layer[j] = LAYER.PACKED;
    }
  }
}

export function landTextures(data, width, depth, beyond = null, smooth = !!data.smooth) {
  const w = width + PAD * 2;
  const d = depth + PAD * 2;
  const n = w * d;
  const h = new Float32Array(n);
  const layer = new Uint8Array(n);
  const flower = new Uint8Array(n);
  const plan = new Uint8Array(n * 4);
  const state = new Uint8Array(n * 4);
  const wet = new Uint8Array(n);
  let anyWet = false;
  for (let z = 0; z < d; z++) {
    for (let x = 0; x < w; x++) {
      const j = z * w + x;
      const cx = x - PAD;
      const cz = z - PAD;
      const inside = cx >= 0 && cz >= 0 && cx < width && cz < depth;
      const out = inside ? null : beyond?.(cx, cz);
      const src = out ? out.data : data;
      const i = out ? out.i : clamp(cz, 0, depth - 1) * width + clamp(cx, 0, width - 1);
      h[j] = src.H[i];
      layer[j] = topLayer(src.top[i]);
      flower[j] = src.top[i] === TILE.FLOWER_GRASS ? 1 : 0;
      wet[j] = drowned(src, i) ? 1 : 0;
      if (wet[j]) {
        anyWet = true;
        // The plan colours a drowned cell as the water reads on the map. What is drawn there is the bed itself:
        // sand or stones, with silt where the plan has turf.
        if (layer[j] === LAYER.GRASS) layer[j] = LAYER.MUD;
        flower[j] = 0;
        const deep = clamp(((src.water?.[i] > -90 ? src.water[i] : WATER_LINE) - src.H[i]) / 2.4, 0, 1);
        for (let k = 0; k < 3; k++) plan[j * 4 + k] = Math.round((BED_TINT[k] - deep * 0.3) * 127.5);
      } else for (let k = 0; k < 3; k++) plan[j * 4 + k] = clamp(Math.round(src.tint[i * 3 + k] * 127.5), 0, 255);
      state[j * 4 + 2] = clamp(Math.round((src.forest ? src.forest[i] : 0) * 255), 0, 255);
      // Rolling ground has no steps to keep apart, however steep it is: it all counts as one level, and only what
      // is cut into it (a pit, a mine) stands at its own.
      const cut = src.zone && CUT.has(src.zone[i]);
      state[j * 4 + 3] = smooth && !cut ? 128 : level(src.H[i]);
    }
  }
  if (smooth) {
    // Where a pit's floor lies level with the ground round it the two are one surface, and blend as such.
    const own = state.slice();
    for (let z = 1; z < d - 1; z++) {
      for (let x = 1; x < w - 1; x++) {
        const j = z * w + x;
        if (own[j * 4 + 3] === 128) continue;
        for (const k of [j - 1, j + 1, j - w, j + w]) if (own[k * 4 + 3] === 128 && Math.abs(h[k] - h[j]) < 0.8) state[j * 4 + 3] = 128;
      }
    }
  }
  chillPaths(plan, layer, w, d);
  for (let z = 0; z < d; z++) {
    for (let x = 0; x < w; x++) {
      const j = z * w + x;
      let mixed = 0;
      let shade = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const nx = clamp(x + dx, 0, w - 1);
          const nz = clamp(z + dz, 0, d - 1);
          const k = nz * w + nx;
          const up = h[k] - h[j];
          if (layer[k] !== layer[j] || flower[k] !== flower[j] || apart(state[k * 4 + 3], state[j * 4 + 3]) > LEVEL_STEP) mixed = 1;
          if (up > 0.9) shade += Math.min(1, (up - 0.9) / 1.6) * (dx && dz ? 0.16 : 0.3);
        }
      }
      let near = 0;
      if (wet[j]) near = 1;
      else if (anyWet) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= w || nz >= d || !wet[nz * w + nx] || h[j] - h[nz * w + nx] > 2.6) continue;
            // Distance from this cell's middle to the near side of the water cell.
            const far = Math.hypot(Math.max(0, Math.abs(dx) - 0.5), Math.max(0, Math.abs(dz) - 0.5));
            near = Math.max(near, 1 - far / 3);
          }
        }
      }
      plan[j * 4 + 3] = layer[j] + (flower[j] ? 64 : 0) + (mixed ? 128 : 0);
      state[j * 4] = Math.round(near * 255);
      state[j * 4 + 1] = Math.round(Math.min(1, shade) * 255);
    }
  }
  const tex = (bytes) => {
    const t = new THREE.DataTexture(bytes, w, d, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };
  return { plan: tex(plan), state: tex(state), width: w, depth: d };
}

/** Texels of a ground sheet to a world unit. */
const FINE = (SHEET_PX / SHEET_SPAN).toFixed(1);
const L = Object.fromEntries(Object.entries(LAYER).map(([k, v]) => [k, `${v}.0`]));

export const GROUND_GLSL = `
uniform sampler2DArray uSheets;
uniform sampler2D uPlan;
uniform sampler2D uState;
uniform vec4 uPlanAt;
varying vec4 vFace;
varying vec2 vPlanPos;
varying vec3 vLie;
vec3 gGlow = vec3(0.0);

// A sheet's texels run into each other over a short part of their width: no stairs along an edge, and no blur.
vec4 sheet(vec2 uv, float layer, vec2 gx, vec2 gy){
  vec2 t = uv * ${SHEET_PX.toFixed(1)} - 0.5;
  vec2 i = floor(t);
  return textureGrad(uSheets, vec3((i + 0.5 + clamp((t - i - 0.5) * 1.5 + 0.5, 0.0, 1.0)) / ${SHEET_PX.toFixed(1)}, layer), gx, gy);
}

bool isLayer(float l, float k){ return abs(l - k) < 0.5; }

// Laid ground keeps the plan's straight joints where it meets other laid ground.
bool laid(float l){ return isLayer(l, ${L.BRICK}) || isLayer(l, ${L.FLAGSTONE}) || isLayer(l, ${L.COBBLE}) || isLayer(l, ${L.OBSIDIAN}); }

// Which of two grounds lies over the other where they meet.
float rankOf(float l){
  if (isLayer(l, ${L.SNOW}) || isLayer(l, ${L.FROST})) return 5.0;
  if (isLayer(l, ${L.GRASS})) return 4.0;
  if (isLayer(l, ${L.STONE}) || isLayer(l, ${L.MOSS}) || isLayer(l, ${L.DARK}) || laid(l)) return 3.0;
  if (isLayer(l, ${L.LAVA})) return 0.0;
  if (isLayer(l, ${L.ICE})) return 1.0;
  return 2.0;
}

float wob(vec2 p){ return gdNoise(p) - 0.5; }

/**
 * The build of a rock face, over the sheet's own cracks: beds of different hardness lying a little aslant, each with
 * a lit lip and a dark undercut, cleft from above. Without it a tall face is one small sheet over and over.
 */
vec3 crag(vec2 p){
  p = (floor(p * ${FINE}) + 0.5) / ${FINE};
  float y = p.y + p.x * 0.07 + wob(vec2(p.x * 0.11, p.y * 0.05) + 13.0) * 2.6 + wob(p * vec2(0.7, 0.3) + 29.0) * 0.5;
  float bed = floor(y / 1.9);
  float up = fract(y / 1.9);
  float hard = gdHash(vec2(bed, 7.0));
  float s = 0.82 + hard * 0.34;
  s *= mix(1.0, 0.56, (1.0 - smoothstep(0.0, 0.16, up)) * step(0.3, gdHash(vec2(bed, 3.0))));
  s *= 1.0 + 0.2 * smoothstep(0.86, 0.95, up);
  float cleft = abs(wob(vec2(p.x * 0.34 + wob(p * 0.5) * 0.8, p.y * 0.05 + bed * 0.21) + 61.0));
  s *= mix(0.5, 1.0, smoothstep(0.004, 0.045, cleft));
  return mix(vec3(1.05, 1.0, 0.93), vec3(0.95, 1.0, 1.06), gdNoise(vec2(p.x * 0.09, bed * 0.8) + 5.0)) * s;
}

vec3 groundTop(vec3 wp, vec3 fn, vec3 shadeIn){
  // Pattern coordinates: laid flat from above, or up the slope where the ground is too steep for that.
  vec2 upright = vec2(abs(fn.x) > abs(fn.z) ? wp.z : wp.x, -wp.y);
  vec2 q = (floor(wp.xz * ${FINE} + 0.001) + 0.5) / ${FINE};
  // Rolling ground goes over into a cliff along a broken line, not at the edge of a triangle.
  bool face = vFace.y < 0.5 && abs(fn.y) < 0.64 + wob(vec2(upright.x, wp.y) * 0.9 + 17.0) * 0.16;
  vec2 uv = (face ? upright : wp.xz) / ${SHEET_SPAN.toFixed(1)};
  vec2 gx = (face ? dFdx(upright) : dFdx(wp.xz)) / ${SHEET_SPAN.toFixed(1)};
  vec2 gy = (face ? dFdy(upright) : dFdy(wp.xz)) / ${SHEET_SPAN.toFixed(1)};
  // Grounds meet on a face as they do on the flat, not in streaks drawn down it.
  if (face) q += vec2(wob(vec2(upright.x, wp.y) * 0.8 + 71.0), wob(vec2(upright.x, wp.y) * 0.8 + 83.0)) * 3.2;
  float px = max(length(dFdx(wp.xz)), length(dFdy(wp.xz))) * 16.0;
  float fine = clamp(1.6 - px * 0.6, 0.0, 1.0);
  float mid = clamp(2.2 - px * 0.25, 0.0, 1.0);

  float layer = vFace.x;
  vec3 tint = shadeIn;
  vec4 st = vec4(0.0);
  float bloom = 0.0;
  float rim = 1.0;
  float lavaNear = 0.0;
  float dust = 0.0;
  vec3 dustTint = vec3(1.0);
  vec4 tex;

  if (vFace.y > 0.5) {
    tex = sheet(uv, layer, gx, gy);
  } else {
    vec2 lp = vPlanPos - uPlanAt.xy;
    ivec2 hi = ivec2(1.0 / uPlanAt.zw + 0.5) - 1;
    ivec2 ic = clamp(ivec2(floor(lp)), ivec2(0), hi);
    vec4 own = texelFetch(uPlan, ic, 0);
    // The mesh knows a road only as a road; the plan knows where it lies under trodden snow.
    if (isLayer(layer, ${L.PATH}) && isLayer(mod(floor(own.a * 255.0 + 0.5), 64.0), ${L.PACKED})) layer = ${L.PACKED};
    float code = floor(own.a * 255.0 + 0.5);
    if (code < 127.5) {
      tint = texture2D(uPlan, lp * uPlanAt.zw).rgb * 2.0;
      st = texture2D(uState, lp * uPlanAt.zw);
      bloom = step(63.5, code);
      tex = sheet(uv, layer, gx, gy);
    } else {
      // Where grounds meet: weigh the four cells round this texel, along a line that noise bends.
      vec2 bend = vec2(wob(q * 1.3 + 3.1), wob(q * 1.3 + 41.7)) * 0.62 + vec2(wob(q * 4.7 + 9.2), wob(q * 4.7 + 77.3)) * 0.3;
      vec2 s = lp + (q - wp.xz) + bend - 0.5;
      ivec2 ib = ivec2(floor(s));
      vec2 f = fract(s);
      vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
      vec4 ownSt = texelFetch(uState, ic, 0);
      float ownLevel = ownSt.a * 255.0;
      vec4 a[4];
      vec4 b[4];
      vec4 l;
      vec4 flowers;
      for (int k = 0; k < 4; k++) {
        ivec2 at = clamp(ib + ivec2(k & 1, k >> 1), ivec2(0), hi);
        a[k] = texelFetch(uPlan, at, 0);
        b[k] = texelFetch(uState, at, 0);
        float rise = abs(mod(b[k].a * 255.0 - ownLevel + 128.0, 256.0) - 128.0);
        if (rise > ${LEVEL_STEP.toFixed(2)}) { a[k] = own; b[k] = ownSt; }
        float kc = mod(floor(a[k].a * 255.0 + 0.5), 128.0);
        l[k] = mod(kc, 64.0);
        flowers[k] = step(63.5, kc);
      }
      float l1 = l.x;
      float s1 = -1.0;
      for (int k = 0; k < 4; k++) {
        float sc = dot(w, step(abs(l - l[k]), vec4(0.5)));
        if (sc > s1) { s1 = sc; l1 = l[k]; }
      }
      float l2 = l1;
      float s2 = 0.0;
      for (int k = 0; k < 4; k++) {
        if (isLayer(l[k], l1)) continue;
        float sc = dot(w, step(abs(l - l[k]), vec4(0.5)));
        if (sc > s2) { s2 = sc; l2 = l[k]; }
      }
      layer = l1;
      tex = sheet(uv, l1, gx, gy);
      if (s2 > 0.01) {
        if (laid(l1) && laid(l2)) {
          layer = vFace.x;
          tex = sheet(uv, layer, gx, gy);
        } else {
          vec4 t2 = sheet(uv, l2, gx, gy);
          // The higher surface wins near the line. Rock, cobble and road hold on a little, so a road one cell wide
          // is not swallowed where it turns.
          float hold1 = isLayer(l1, ${L.PATH}) || isLayer(l1, ${L.PACKED}) || isLayer(l1, ${L.COBBLE}) ? 0.09 : 0.0;
          float hold2 = isLayer(l2, ${L.PATH}) || isLayer(l2, ${L.PACKED}) || isLayer(l2, ${L.COBBLE}) ? 0.09 : 0.0;
          float gap = (s1 + hold1 + (tex.a - 0.5) * 0.62) - (s2 + hold2 + (t2.a - 0.5) * 0.62);
          float other = l2;
          if (gap < 0.0) { layer = l2; tex = t2; other = l1; }
          // The ground on top throws a thin shade on what it lies over.
          if (rankOf(layer) < rankOf(other)) rim = mix(0.74, 1.0, smoothstep(0.02, 0.3, abs(gap)));
          if (isLayer(other, ${L.LAVA})) lavaNear = 1.0 - smoothstep(0.0, 0.7, abs(gap));
        }
      }
      // Snow blows over whatever it lies beside.
      if (!isLayer(layer, ${L.SNOW}) && !isLayer(layer, ${L.FROST}) && !isLayer(layer, ${L.LAVA})) {
        vec4 white = w * max(step(abs(l - ${L.SNOW}), vec4(0.5)), step(abs(l - ${L.FROST}), vec4(0.5)));
        dust = white.x + white.y + white.z + white.w;
        if (dust > 0.0) dustTint = (a[0].rgb * white.x + a[1].rgb * white.y + a[2].rgb * white.z + a[3].rgb * white.w) * 2.0 / dust;
      }
      vec4 same = w * step(abs(l - layer), vec4(0.5));
      float sum = same.x + same.y + same.z + same.w;
      tint = vec3(0.0);
      for (int k = 0; k < 4; k++) tint += a[k].rgb * same[k];
      tint = sum > 0.004 ? tint * 2.0 / sum : (isLayer(layer, l.x) ? a[0].rgb : isLayer(layer, l.y) ? a[1].rgb : isLayer(layer, l.z) ? a[2].rgb : a[3].rgb) * 2.0;
      st = b[0] * w.x + b[1] * w.y + b[2] * w.z + b[3] * w.w;
      bloom = step(0.5, dot(flowers, w));
    }
  }

  float patchN = gdNoise(floor(wp.xz * 4.0) / 4.0 * 0.62 + 37.0);
  float broad = gdNoise(wp.xz * 0.085 + 71.0) * 0.65 + gdNoise(wp.xz * 0.23 + 5.0) * 0.35;
  float grit = gdHash(floor(wp.xz * ${FINE} + 0.001));
  vec3 grey = vec3(dot(tint, vec3(0.3, 0.45, 0.25)));

  // Rock breaks into a face sooner than loose ground does.
  if (!face && vFace.y < 0.5 && abs(fn.y) < 0.8 + wob(vec2(upright.x, wp.y) * 0.9 + 17.0) * 0.14 && (isLayer(layer, ${L.STONE}) || isLayer(layer, ${L.DARK}) || isLayer(layer, ${L.MOSS}))) {
    face = true;
    uv = upright / ${SHEET_SPAN.toFixed(1)};
    gx = dFdx(upright) / ${SHEET_SPAN.toFixed(1)};
    gy = dFdy(upright) / ${SHEET_SPAN.toFixed(1)};
  }
  if (face) {
    // Too steep to lie on: what the ground is made of shows, in the sheets the walls are drawn with. Laid out flat
    // and stood on end, bare stone was a wall of cracked paving.
    float ledge = gdNoise(vec2(upright.x * 0.42, wp.y * 1.5) + 47.0) + wob(vec2(upright.x, wp.y) * 2.6 + 5.0) * 0.35;
    float under = ${L.CLIFF};
    if (isLayer(layer, ${L.SAND})) under = ${L.SANDSTONE};
    else if (isLayer(layer, ${L.ICE})) under = ${L.ICEWALL};
    else if (isLayer(layer, ${L.BASALT}) || isLayer(layer, ${L.ASH})) under = ${L.COLUMNS};
    else if (isLayer(layer, ${L.DIRT}) || isLayer(layer, ${L.PATH}) || isLayer(layer, ${L.GRAVEL}) || isLayer(layer, ${L.FARMLAND})) under = ${L.EARTH};
    else if (isLayer(layer, ${L.LAVA}) || isLayer(layer, ${L.CINDER}) || isLayer(layer, ${L.SNOW}) || laid(layer)) under = layer;
    // Snow, frost and turf keep the ledges.
    bool clings = isLayer(layer, ${L.SNOW}) || isLayer(layer, ${L.FROST}) || isLayer(layer, ${L.GRASS});
    if (!clings || ledge < 0.6) {
      if (clings && !isLayer(under, layer)) tint = mix(grey, tint, 0.25);
      if (!isLayer(under, layer)) {
        tex = sheet(uv, under, gx, gy);
        layer = under;
        if (isLayer(under, ${L.CLIFF})) tex.rgb *= crag(vec2(upright.x, wp.y));
        else tex.rgb *= 1.0 + (gdNoise(vec2(upright.x * 0.13, wp.y * 0.4) + 3.0) - 0.5) * 0.3;
        if (isLayer(under, ${L.ICEWALL})) {
          // Cleft from above like rock, lighter where it is thin, with snow lying along the ledges.
          tex.rgb *= mix(vec3(1.0), crag(vec2(upright.x, wp.y)), 0.55);
          if (ledge > 0.66) {
            tex = sheet(uv, ${L.SNOW}, gx, gy);
            tint = vec3(1.16, 1.18, 1.14);
            layer = ${L.SNOW};
          }
        }
        if (isLayer(under, ${L.CLIFF}) && ledge > 0.72) tex.rgb = mix(tex.rgb, vec3(0.10, 0.20, 0.05) * step(tint.b, tint.g * 1.02) + tex.rgb * step(tint.g * 1.02, tint.b), 0.4);
      }
    }
  }

  bool turf = isLayer(layer, ${L.GRASS});
  if (turf && !face) {
    // Silt along the water's edge.
    float bank = st.r + wob(q * 1.9 + 13.0) * 0.34 + wob(q * 6.1 + 3.0) * 0.16 - (tex.a - 0.5) * 0.2;
    // Leaf litter under the trees, thickest in the heart of the wood.
    float wood = (st.b - 0.5) * 1.5 + wob(q * 0.42 + 19.0) * 1.1 + wob(q * 1.7 + 7.0) * 0.5 - (tex.a - 0.55) * 0.7;
    if (bank > 0.93) {
      tex = sheet(uv, ${L.MUD}, gx, gy);
      layer = ${L.MUD};
      tint = mix(grey, tint, 0.25);
      turf = false;
      rim *= mix(0.78, 1.0, smoothstep(0.93, 0.99, bank));
    } else if (wood > 0.42) {
      tex = sheet(uv, ${L.LITTER}, gx, gy);
      tint = mix(grey, tint, 0.45) * 1.04;
      turf = false;
      rim *= mix(0.86, 1.0, smoothstep(0.42, 0.52, wood));
    }
  }

  vec3 col = tex.rgb * tint;
  if (turf) {
    // Lush in the hollows of the noise, sun-dried on its crests.
    vec3 sunny = col * vec3(1.14, 1.04, 0.70);
    vec3 lush = col * vec3(0.78, 0.92, 0.88);
    col = mix(col, sunny, smoothstep(0.54, 0.78, broad) * 0.6);
    col = mix(col, lush, smoothstep(0.46, 0.22, broad) * 0.65);
    col *= 1.0 + (floor(patchN * 5.0) / 4.0 - 0.5) * 0.12 * mid;
    if (bloom > 0.5 && fine > 0.0) {
      // Small flowers in the turf, each on its own half-unit plot: five petals round a heart, a shade under them.
      vec2 plot = floor(wp.xz * 2.0);
      float id = gdHash(plot + 5.0);
      if (id > 0.5) {
        vec2 off = q - (plot + 0.2 + vec2(gdHash(plot + 17.0), gdHash(plot + 31.0)) * 0.6) * 0.5;
        float far = length(off);
        float turn = id * 40.0;
        float size = 0.062 + gdHash(plot + 43.0) * 0.03;
        float petals = size * (0.72 + 0.34 * cos(5.0 * atan(off.y, off.x) + turn));
        float hue = gdHash(plot + 53.0);
        vec3 petal = hue < 0.34 ? vec3(0.93, 0.92, 0.84) : hue < 0.58 ? vec3(0.95, 0.74, 0.16) : hue < 0.8 ? vec3(0.85, 0.36, 0.5) : vec3(0.42, 0.56, 0.9);
        vec3 heart = hue < 0.34 ? vec3(0.9, 0.62, 0.1) : petal * 0.62;
        col *= 1.0 - 0.3 * fine * step(length(off - vec2(0.02, 0.03)), size);
        if (far < petals) col = mix(col, far < size * 0.32 ? heart : petal * (0.82 + 0.3 * far / size), fine);
      }
    }
  } else if (isLayer(layer, ${L.SAND})) {
    // Wind ripples, kept off the wet strand.
    float rip = sin((wp.x * 0.55 + wp.z * 1.9) * 3.2 + gdNoise(wp.xz * 0.4) * 5.0);
    col *= 1.0 + floor(rip * 1.5 + 0.5) * 0.034 * mid * (1.0 - smoothstep(0.3, 0.7, st.r));
    col *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.07 * mid;
    col = mix(col, col * vec3(0.93, 0.90, 0.84), smoothstep(0.52, 0.25, broad) * 0.5);
  } else if (isLayer(layer, ${L.SNOW}) || isLayer(layer, ${L.FROST})) {
    col = mix(col, col * vec3(0.84, 0.90, 1.0), smoothstep(0.52, 0.22, broad) * 0.7);
    col *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.06 * mid;
    col += step(grit, 0.012) * 0.12 * fine;
  } else {
    col *= 1.0 + (broad - 0.5) * 0.16;
    col *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.08 * mid;
  }

  if (dust > 0.01) {
    // It fills the ruts and the joints first, and thins out towards the middle.
    float lie = dust * 1.7 + wob(q * 0.8 + 23.0) * 0.9 + wob(q * 3.4 + 67.0) * 0.5 - (tex.a - 0.5) * 0.5;
    float cover = smoothstep(0.30, 0.46, lie) * 0.45 + smoothstep(0.58, 0.70, lie) * 0.45;
    vec3 drift = sheet(uv, ${L.SNOW}, gx, gy).rgb * dustTint;
    col = mix(col, drift, cover);
    rim = mix(rim, 1.0, cover);
  }

  // Wet ground is darker: a damp band that fades up from the water, its upper line broken like a wash mark.
  bool soaks = isLayer(layer, ${L.SAND}) || isLayer(layer, ${L.DIRT}) || isLayer(layer, ${L.MUD}) || isLayer(layer, ${L.GRAVEL}) || isLayer(layer, ${L.PATH}) || isLayer(layer, ${L.STONE});
  if (soaks) {
    float tide = st.r + wob(vec2(q.x * 0.9, q.y * 0.9) + 29.0) * 0.3 + wob(q * 3.3 + 61.0) * 0.08;
    col *= mix(vec3(1.0), vec3(0.64, 0.66, 0.70), smoothstep(0.60, 0.68, tide) * 0.55 + smoothstep(0.82, 0.90, tide) * 0.45);
  }

  col *= rim;
  col *= 1.0 - st.g * 0.42;
  if (isLayer(layer, ${L.LAVA})) {
    float pulse = 0.82 + 0.18 * sin(wp.x * 1.7 + wp.z * 1.3);
    // Its light is its own: sun on top of it washed it out to pink.
    // The rafts of crust on it are only rock.
    float melt = smoothstep(0.10, 0.34, tex.r);
    gGlow += tex.rgb * tex.rgb * vec3(1.12, 1.2, 0.0) * pulse * melt;
    col *= mix(1.0, 0.04, melt);
  } else if (isLayer(layer, ${L.CINDER})) {
    float melt = smoothstep(0.24, 0.6, tex.r - tex.b);
    gGlow += tex.rgb * tex.rgb * vec3(1.25, 1.2, 0.0) * melt;
    col *= 1.0 - melt * 0.9;
  }
  if (lavaNear > 0.0) {
    gGlow += vec3(0.62, 0.17, 0.03) * lavaNear * lavaNear;
    col *= mix(1.0, 0.7, lavaNear);
  }
  return col;
}

vec3 groundWall(vec3 wp, vec3 shadeIn){
  float code = floor(vFace.y + 0.5) - 2.0;
  float hang = floor(code * 0.5);
  float along = mod(code, 2.0) < 0.5 ? wp.z : wp.x;
  float down = vFace.z / 16.0;
  float tall = vFace.w / 16.0;
  vec2 uv = vec2(along, -wp.y) / ${SHEET_SPAN.toFixed(1)};
  vec2 gx = dFdx(uv);
  vec2 gy = dFdy(uv);
  vec2 q = (floor(vec2(along, wp.y) * ${FINE}) + 0.5) / ${FINE};
  float layer = vFace.x;
  vec3 tint = shadeIn;
  vec3 stone = mix(vec3(dot(shadeIn, vec3(0.34, 0.33, 0.33))), shadeIn, 0.3);
  float shade = 1.0;
  bool lip = false;
  if (hang > 0.5) {
    float cover = hang < 1.5 ? ${L.GRASS} : hang < 2.5 ? ${L.SNOW} : ${L.SAND};
    // A low step is the same ground turning down. A tall one shows what it is made of under a ragged fringe.
    float fringe = 0.42 + wob(vec2(q.x * 0.8, 3.0)) * 0.7 + wob(vec2(q.x * 3.1, 9.0)) * 0.36 + (gdHash(vec2(floor(q.x * 16.0), 5.0)) - 0.5) * 0.24 + (gdHash(vec2(floor(q.x * ${FINE}), 8.0)) - 0.5) * 0.12;
    float foot = 0.16 + wob(vec2(q.x * 1.1, 21.0)) * 0.3 + (gdHash(vec2(floor(q.x * 16.0), 11.0)) - 0.5) * 0.18;
    float bare = smoothstep(1.15, 1.6, tall);
    lip = bare < 0.5 || down < fringe || (hang < 1.5 && tall - down < foot);
    if (lip) {
      layer = cover;
      if (bare > 0.5 && down < fringe) shade = mix(1.04, 0.84, clamp(down / max(fringe, 0.05), 0.0, 1.0));
      else shade = mix(1.0, 0.86, clamp(down / max(tall, 0.2), 0.0, 1.0));
    } else {
      // Earth under the turf gives way to rock on a tall face.
      if (hang < 1.5 && down > 1.05 + wob(q * vec2(0.5, 0.2) + 31.0) * 1.3 && tall > 2.2) layer = ${L.CLIFF};
      tint = stone;
      shade = mix(0.62, 1.0, smoothstep(0.0, 0.3, down - fringe));
    }
  }
  vec4 tex = sheet(uv, layer, gx, gy);
  if (!lip) {
    // Moss (or snow) takes the ledges and the damp hollows of the face.
    float cling = gdNoise(q * vec2(0.55, 0.9) + 47.0) + (tex.a - 0.6) * 0.5 + wob(q * 3.0 + 5.0) * 0.3;
    if (hang > 0.5 && hang < 1.5 && cling > 0.68) {
      tex.rgb = mix(tex.rgb, vec3(0.10, 0.20, 0.05), 0.62);
    } else if (hang > 1.5 && hang < 2.5 && cling > 0.70) {
      tex = sheet(uv, ${L.SNOW}, gx, gy);
      tint = shadeIn;
    }
    if (isLayer(layer, ${L.CLIFF})) tex.rgb *= mix(vec3(1.0), crag(vec2(along, wp.y)), smoothstep(1.5, 4.0, tall));
    else tex.rgb *= 1.0 + (gdNoise(vec2(along, wp.y) * vec2(0.13, 0.4) + 3.0) - 0.5) * 0.3;
  }
  // Shade gathers at the foot.
  shade *= mix(0.72, 1.0, smoothstep(0.0, 0.7, tall - down));
  if (isLayer(layer, ${L.LAVA})) {
    float melt = smoothstep(0.10, 0.34, tex.r);
    gGlow += tex.rgb * tex.rgb * vec3(1.3, 1.25, 0.0) * melt;
    tex.rgb *= mix(1.0, 0.04, melt);
  } else if (isLayer(layer, ${L.CINDER})) {
    float melt = smoothstep(0.24, 0.6, tex.r - tex.b);
    gGlow += tex.rgb * tex.rgb * vec3(1.25, 1.2, 0.0) * melt;
    tex.rgb *= 1.0 - melt * 0.9;
  }
  return tex.rgb * tint * shade;
}

vec3 groundColour(vec3 wp, vec3 shadeIn){
  if (vFace.y > 1.5) return groundWall(wp, shadeIn);
  // Rolling land carries the lie of the ground at each corner: steepness read from the triangle itself jumped from
  // one to the next, and drew a cliff in shards.
  vec3 lie = normalize(vLie);
  if (lie.y > 0.999) lie = normalize(cross(dFdx(wp), dFdy(wp)));
  return groundTop(wp, lie, shadeIn);
}
`;

function groundPatch(uniforms) {
  return (shader) => {
    injectCloudShadows(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aFace;
attribute vec4 aShift;
varying vec4 vFace;
varying vec2 vPlanPos;
varying vec3 vLie;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vFace = aFace;
vPlanPos = position.xz - aShift.xy * 0.5;
vLie = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GROUND_NOISE_GLSL}${GROUND_GLSL}`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= groundColour(vCloudWorld, vColor.rgb);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
  };
}

/**
 * The material one land is drawn with. Every land has its own plan textures and shares one program.
 * `dispose()` on it frees the plan with it.
 */
export function landMaterial(data, { width, depth, ox = 0, oz = 0, beyond = null, smooth = !!data.smooth }) {
  const plan = landTextures(data, width, depth, beyond, smooth);
  const m = toonMaterial({ vertexColors: true });
  m.name = 'ground';
  m.onBeforeCompile = groundPatch({
    uSheets: { value: groundSheets() },
    uPlan: { value: plan.plan },
    uState: { value: plan.state },
    uPlanAt: { value: new THREE.Vector4(ox - PAD, oz - PAD, 1 / plan.width, 1 / plan.depth) },
  });
  m.customProgramCacheKey = () => 'ground';
  m.addEventListener('dispose', () => {
    plan.plan.dispose();
    plan.state.dispose();
  });
  return m;
}

/** Marks the shared terrain material as one that lands draw through `landMaterial`. */
export function groundMaterial(base) {
  base.userData.ground = true;
  return base;
}

export { topLayer, wallLayer };
