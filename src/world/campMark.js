import * as THREE from 'three';
import { CLASSES } from '../data/skills.js';

/**
 * The marks on the ground of the hunter camp. Every hunter stands on a faint ring in their class colour; the chosen
 * one's ring opens into a turning rune circle, with a shaft of light and rising motes round them.
 */

const GOLD = '#ffd45a';
/** The colour a hunter's mark burns in: their class's, or gold before a class is chosen. */
export const markColor = (kit) => CLASSES[kit]?.color || GOLD;

const markVert = `
varying vec2 vP;
void main(){
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
// Lines end within a pixel of the screen, as the joints of the paving they lie on do.
const markFrag = `
uniform float uTime;
uniform float uOn;
uniform float uShade;
uniform vec3 uColor;
varying vec2 vP;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float band(float v, float c, float w){ float d = abs(v - c); return clamp(0.5 + (w - d) / max(fwidth(v), 1e-4), 0.0, 1.0); }
vec2 turned(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main(){
  vec2 p = vP;
  float r = length(p);
  if (r > 1.28) discard;
  float a = atan(p.y, p.x);
  float beat = 0.86 + 0.14 * sin(uTime * 2.4);
  // At rest: one thin broken ring.
  float rest = band(r, 0.7, 0.02) * step(0.12, fract(a * 1.2732 + 0.06));
  // Chosen: two rings, a band of runes turning between them, and a turning star inside.
  float open = band(r, 1.12, 0.03) + band(r, 0.82, 0.016);
  float ta = a + uTime * 0.16;
  float seg = ta * 2.5465;
  vec2 cell = vec2(floor(fract(seg) * 6.0), floor((r - 0.86) / 0.046));
  float inBand = step(0.86, r) * step(r, 1.044) * step(0.5, cell.x) * step(cell.x, 4.5);
  open += inBand * step(0.46, hash(cell + floor(seg) * 7.31));
  vec2 q = abs(turned(p, -uTime * 0.1));
  vec2 s = abs(turned(p, -uTime * 0.1 + 0.7854));
  open += (band(max(q.x, q.y), 0.55, 0.014) + band(max(s.x, s.y), 0.55, 0.014)) * 0.6 * step(r, 0.8);
  float glow = exp(-abs(r - 0.98) * 6.0) * 0.4 + smoothstep(0.95, 0.0, r) * 0.2;
  float lit = mix(rest * 0.5, min(1.0, open * beat), uOn) + glow * uOn * beat;
  lit = clamp(lit, 0.0, 1.0) * smoothstep(1.28, 1.16, r);
  float shade = uShade * smoothstep(0.62, 0.05, r);
  float alpha = max(lit, shade);
  if (alpha < 0.01) discard;
  vec3 col = mix(vec3(0.004, 0.003, 0.008), uColor * (1.0 + open * uOn * 0.5) + vec3(0.12) * open * uOn, lit / alpha);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

let plane;

/** One hunter's mark. `shade` darkens the ground under their boots where nothing casts a real shadow. */
export function buildMark(kit, shade = 0.3) {
  plane ||= new THREE.PlaneGeometry(2.6, 2.6);
  const mark = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uShade: { value: shade }, uColor: { value: new THREE.Color(markColor(kit)) } },
    vertexShader: markVert,
    fragmentShader: markFrag,
  }));
  mark.name = 'camp-mark';
  mark.rotation.x = -Math.PI / 2;
  // Just clear of the paving.
  mark.position.y = 0.03;
  mark.renderOrder = 1;
  return mark;
}

const shaftVert = `
varying vec2 vUv2;
void main(){
  vUv2 = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const shaftFrag = `
uniform float uTime;
uniform vec3 uColor;
varying vec2 vUv2;
void main(){
  float up = 1.0 - vUv2.y;
  float x = floor(vUv2.x * 72.0);
  float streak = 0.55 + 0.45 * sin(x * 2.4 + uTime * 0.9) * sin(x * 0.7 - uTime * 0.6);
  float a = up * up * up * streak * 0.27;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;
const moteVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  float life = fract(uTime * (0.12 + phase * 0.1) + phase * 9.0);
  vec3 p = position;
  p.y += life * 2.1;
  float turn = uTime * 0.25 + phase * 3.0;
  p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = smoothstep(0.0, 0.15, life) * (1.0 - life);
  gl_PointSize = (0.03 + 0.035 * phase) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const moteFrag = `
uniform vec3 uColor;
varying float vA;
void main(){
  gl_FragColor = vec4(uColor + vec3(0.25), vA);
  #include <colorspace_fragment>
}`;

/** The light that stands round the chosen hunter: a low shaft off the circle, and motes climbing in it. */
export function buildAura(motes = 22) {
  const color = { value: new THREE.Color(GOLD) };
  const time = { value: 0 };
  const scale = { value: 600 };
  const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 1.5, 48, 1, true), new THREE.ShaderMaterial({
    ...common, side: THREE.DoubleSide, uniforms: { uTime: time, uColor: color }, vertexShader: shaftVert, fragmentShader: shaftFrag,
  }));
  shaft.position.y = 0.85;
  const pos = new Float32Array(motes * 3);
  const phase = new Float32Array(motes);
  for (let i = 0; i < motes; i++) {
    const a = i * 2.39996;
    const r = 0.62 + ((i * 0.37) % 1) * 0.46;
    pos.set([Math.cos(a) * r, 0.1, Math.sin(a) * r], i * 3);
    phase[i] = (i * 0.618034) % 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
    ...common, uniforms: { uTime: time, uColor: color, uScale: scale }, vertexShader: moteVert, fragmentShader: moteFrag,
  }));
  dust.frustumCulled = false;
  const group = new THREE.Group();
  group.name = 'camp-aura';
  group.add(shaft, dust);
  return { group, color: color.value, time, scale };
}
