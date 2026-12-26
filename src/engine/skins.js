import * as THREE from 'three';
import { order } from './paintShop.js';
import { SHEET_PX } from './slate.js';

/**
 * What a piece is made of. Every face of a built model carries the name of its stuff, where it lies on the stuff's own
 * painted sheet (skinPaint.js), and how far each of its sides is from the face's rim: with that the world's materials
 * draw the grain of a plank, the chisel marks on a stone, the worn corner of a chest and the joint between two bricks,
 * on models that are only coloured blocks. Works out nothing at random: every player sees the same scratch.
 */
export const SKIN = {
  BARE: 0,
  WOOD: 1,
  /** The sawn end of a timber: the mesher turns WOOD into this where a face looks along the grain. */
  END: 2,
  ROUGH: 3,
  STRAW: 4,
  STONE: 5,
  MARBLE: 6,
  CLAY: 7,
  PLASTER: 8,
  IRON: 9,
  BRASS: 10,
  CLOTH: 11,
  LEATHER: 12,
  BONE: 13,
  ICE: 14,
  DARK: 15,
  EARTH: 16,
  LEAF: 17,
  ROPE: 18,
};
export const SKINS = 19;
/** Metres one sheet covers. */
export const SKIN_SPAN = 4;

/**
 * How each stuff ages and wears: the colour age brings (in linear light, taken together with the piece's own lightness),
 * how far it goes; how much lighter a worn corner is; how dark the joint beside the next piece; how much the relief shows.
 */
const WEAR = {
  [SKIN.BARE]: [[0, 0, 0], 0, 0, 0, 0],
  [SKIN.WOOD]: [[0.8, 0.86, 0.9], 0.5, 0.34, 0.6, 1],
  [SKIN.END]: [[0.8, 0.8, 0.8], 0.3, 0.26, 0.6, 1],
  [SKIN.ROUGH]: [[0.85, 1.0, 0.86], 0.55, 0.3, 0.55, 1.5],
  [SKIN.STRAW]: [[0.85, 0.62, 0.34], 0.5, 0.1, 0.3, 1.2],
  [SKIN.STONE]: [[0.72, 0.92, 0.42], 0.6, 0.24, 0.55, 1.2],
  [SKIN.MARBLE]: [[0.74, 0.7, 0.62], 0.5, 0.16, 0.34, 0.5],
  [SKIN.CLAY]: [[0.45, 0.36, 0.34], 0.6, 0.26, 0.5, 1],
  [SKIN.PLASTER]: [[0.8, 0.66, 0.46], 0.5, 0.12, 0.3, 0.7],
  [SKIN.IRON]: [[1.9, 0.62, 0.2], 0.85, 0.5, 0.5, 1],
  [SKIN.BRASS]: [[0.3, 0.52, 0.3], 0.6, 0.4, 0.45, 0.8],
  [SKIN.CLOTH]: [[0.95, 0.9, 0.84], 0.4, 0.12, 0.24, 0.9],
  [SKIN.LEATHER]: [[0.5, 0.42, 0.36], 0.5, 0.22, 0.4, 1],
  [SKIN.BONE]: [[0.62, 0.46, 0.24], 0.6, 0.16, 0.34, 1],
  [SKIN.ICE]: [[1.1, 1.14, 1.16], 0.7, 0.4, 0.2, 1],
  [SKIN.DARK]: [[1.4, 1.36, 1.3], 0.5, 0.5, 0.4, 1.2],
  [SKIN.EARTH]: [[0.6, 0.55, 0.5], 0.5, 0.06, 0.2, 1],
  [SKIN.LEAF]: [[1.4, 1.05, 0.3], 0.5, 0.05, 0.1, 1.2],
  [SKIN.ROPE]: [[0.6, 0.56, 0.5], 0.5, 0.1, 0.3, 1.4],
};

/* ---------------------------- what a colour is made of ---------------------------- */

const seen = new Map();
/** The stuff a plain colour most likely stands for: brown is wood, grey stone, dark grey iron, and so on. */
export function stuffOf(color) {
  const key = color & 0xffffff;
  let id = seen.get(key);
  if (id === undefined) {
    id = guess(((key >> 16) & 255) / 255, ((key >> 8) & 255) / 255, (key & 255) / 255);
    seen.set(key, id);
  }
  return id;
}

function guess(r, g, b) {
  const v = Math.max(r, g, b);
  const c = v - Math.min(r, g, b);
  const s = v ? c / v : 0;
  let h = 0;
  if (c) h = v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
  h *= 60;
  if (s < 0.14) return v < 0.15 ? SKIN.DARK : v < 0.34 ? SKIN.IRON : v > 0.84 ? SKIN.MARBLE : SKIN.STONE;
  if (h >= 12 && h < 56) {
    if (v > 0.78 && s > 0.62 && h >= 34) return SKIN.BRASS;
    if (v > 0.68 && s > 0.42 && h >= 38) return SKIN.STRAW;
    if (v > 0.58 && s < 0.36) return v > 0.84 && s < 0.24 ? SKIN.MARBLE : SKIN.STONE;
    if (v > 0.55 && s > 0.45 && h < 26) return SKIN.CLAY;
    return v < 0.3 && s < 0.4 ? SKIN.DARK : SKIN.WOOD;
  }
  if (h >= 56 && h < 150) return s > 0.24 ? SKIN.LEAF : SKIN.STONE;
  if (h >= 150 && h < 200 && v < 0.75) return s > 0.3 ? SKIN.CLAY : SKIN.STONE;
  if (h >= 180 && h < 265) {
    if (s < 0.36 && v < 0.42) return v < 0.18 ? SKIN.DARK : SKIN.IRON;
    if (s < 0.24) return v > 0.86 ? SKIN.ICE : SKIN.STONE;
    return v > 0.85 && s < 0.6 && h < 225 ? SKIN.ICE : SKIN.CLOTH;
  }
  if (v < 0.2) return SKIN.DARK;
  return SKIN.CLOTH;
}

/* ---------------------------------- the sheets ---------------------------------- */

let sheets = null;
/** All the sheets, ordered from the worker the first time they are asked for. */
export function skinSheets() {
  if (sheets) return sheets;
  const size = SHEET_PX * SHEET_PX * 4;
  const data = new Uint8Array(size * SKINS);
  for (let k = 0; k < size; k += 4) {
    data[k] = 128;
    data[k + 2] = 128;
  }
  sheets = new THREE.DataArrayTexture(data, SHEET_PX, SHEET_PX, SKINS);
  sheets.format = THREE.RGBAFormat;
  sheets.type = THREE.UnsignedByteType;
  sheets.wrapS = sheets.wrapT = THREE.RepeatWrapping;
  sheets.magFilter = THREE.LinearFilter;
  sheets.minFilter = THREE.LinearMipmapLinearFilter;
  sheets.generateMipmaps = true;
  sheets.anisotropy = 4;
  if (typeof document === 'undefined') return sheets;
  for (let id = 1; id < SKINS; id++) {
    order({ kind: 'skin', id }, (bytes) => {
      data.set(bytes, id * size);
      sheets.needsUpdate = true;
    });
  }
  return sheets;
}

const uniforms = {
  uSkins: { value: null },
  uSkinAge: { value: Array.from({ length: SKINS }, (_, id) => new THREE.Vector4(...WEAR[id][0], WEAR[id][1])) },
  uSkinWear: { value: Array.from({ length: SKINS }, (_, id) => new THREE.Vector3(WEAR[id][2], WEAR[id][3], WEAR[id][4])) },
};

/* ---------------------------------- the shader ---------------------------------- */

/** Metres a rim's distance is kept in: past this a side is as good as not there. */
export const RIM_REACH = 16;

const VERTEX_HEAD = `
attribute vec3 aSkin;
attribute vec4 aRim;
varying vec3 vSkin;
varying vec4 vRim;`;
const FRAGMENT_HEAD = `
precision highp sampler2DArray;
uniform sampler2DArray uSkins;
uniform vec4 uSkinAge[${SKINS}];
uniform vec3 uSkinWear[${SKINS}];
varying vec3 vSkin;
varying vec4 vRim;
float skinMin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }`;

/** Grain, age, worn corners and joints, laid over the piece's own colour. */
const FRAGMENT_COLOR = `
#include <color_fragment>
float skinHigh = 0.0;
float skinShine = 0.0;
{
  int skin = int(vSkin.z + 0.5);
  vec4 sheet = texture(uSkins, vec3(vSkin.xy * ${(1 / SKIN_SPAN).toFixed(4)}, float(skin)));
  float px = max(length(dFdx(vSkin.xy)), length(dFdy(vSkin.xy))) + 1e-5;
  if (skin > 0) {
    vec4 age = uSkinAge[skin];
    vec3 wear = uSkinWear[skin];
    vec3 c = diffuseColor.rgb;
    float light = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(c, age.rgb * (light * 0.86 + 0.012), sheet.g * age.a) * (sheet.r * 2.0);
    // Sides that turn a corner are worn; sides that meet the next piece have a joint.
    float corner = skinMin(mix(vec4(99.0), vRim, step(vec4(0.0), vRim)));
    float joint = skinMin(mix(vec4(99.0), -vRim, step(vRim, vec4(-0.0004))));
    float near = clamp(0.02 / px, 0.0, 1.0);
    float width = 0.011 + sheet.b * 0.012;
    float worn = (1.0 - smoothstep(width * 0.45, width + px, corner)) * near;
    float gap = (1.0 - smoothstep(0.006, 0.013 + px, joint)) * near;
    c *= 1.0 + worn * wear.x * (0.55 + sheet.b * 0.9);
    c *= 1.0 - gap * wear.y;
    diffuseColor.rgb = c;
    skinHigh = (sheet.b * 0.012 * wear.z + smoothstep(0.0, 0.02, corner) * 0.008 + smoothstep(0.004, 0.018, joint) * 0.008) * near;
    skinShine = sheet.a * (1.0 - gap) * (0.6 + worn * 0.8);
  }
}`;

/** The relief tilts the light, as three's own bump map does, but with its height in metres. */
const FRAGMENT_NORMAL = `
#include <normal_fragment_maps>
#ifdef SKIN_RELIEF
{
  vec3 sx = dFdx(vViewPosition);
  vec3 sy = dFdy(vViewPosition);
  vec2 dh = vec2(dFdx(skinHigh), dFdy(skinHigh));
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 tilt = sign(det) * (dh.x * r1 + dh.y * r2);
  float most = abs(det) * 0.7;
  float size = length(tilt);
  if (size > most) tilt *= most / size;
  normal = normalize(abs(det) * normal + tilt);
}
#endif`;

/** Metal, ice and wet stone catch the sun, and the sky at a glancing look. */
const FRAGMENT_SHINE = `
#include <lights_fragment_end>
#ifdef SKIN_RELIEF
if (skinShine > 0.03) {
  vec3 eye = normalize(vViewPosition);
  float glance = pow(clamp(1.0 - dot(normal, eye), 0.0, 1.0), 3.0);
  reflectedLight.directDiffuse += (diffuseColor.rgb * 0.8 + 0.03) * glance * skinShine * 0.7;
  #if NUM_DIR_LIGHTS > 0
    vec3 half_ = normalize(directionalLights[0].direction + eye);
    float spark = pow(clamp(dot(normal, half_), 0.0, 1.0), 36.0);
    reflectedLight.directDiffuse += directionalLights[0].color * (diffuseColor.rgb * 0.7 + 0.03) * smoothstep(0.12, 0.7, spark) * skinShine * 0.5;
  #endif
}
#endif`;

/** Teach a material to draw skins. Models that have none look as they did. `relief: false` leaves out the costly half. */
export function withSkins(material, { relief = true } = {}) {
  if (!material || material.userData.skins) return material;
  material.userData.skins = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.bind(material);
  if (relief) material.defines = { ...material.defines, SKIN_RELIEF: '' };
  material.defaultAttributeValues = { ...material.defaultAttributeValues, aSkin: [0, 0, 0], aRim: [1, 1, 1, 1] };
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    uniforms.uSkins.value = skinSheets();
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSkin = aSkin;\nvRim = aRim * ${RIM_REACH.toFixed(1)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', FRAGMENT_COLOR)
      .replace('#include <normal_fragment_maps>', FRAGMENT_NORMAL)
      .replace('#include <lights_fragment_end>', FRAGMENT_SHINE);
  };
  material.customProgramCacheKey = () => `${key ? key() : ''}skins${relief ? 'R' : ''}`;
  return material;
}
