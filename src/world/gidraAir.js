import * as THREE from 'three';
import { hash2 } from '../engine/voxel.js';

/**
 * What is in Gidra's air: petals over the vale, leaves over the maple wood, spores rising in the hollows, glints over the
 * crystal, snow about the summit, seed over the gold grass, spindrift over the bones, and steam off the springs. One set of
 * points to a tile, moved by the shader alone on the world's clock, so every hunter sees the same leaf fall.
 */

/** Each country's: colours, size (metres), how fast it falls (below 0: rises), how far it drifts, how high it starts, how it shows, how many to a spot. */
const KINDS = {
  A: { tones: [0xffffff, 0xe8f2ff], size: 0.09, fall: 0.9, sway: 1.6, high: 9, light: 0, n: 3, above: 24 },
  B: { tones: [0xffc6da, 0xfff0f4, 0xf49abc], size: 0.13, fall: 0.55, sway: 2.2, high: 7, light: 0, n: 3, wood: 0.2 },
  N: { tones: [0xe8561e, 0xffa82e, 0xc2381a], size: 0.17, fall: 0.8, sway: 2.0, high: 7, light: 0, n: 3, wood: 0.2 },
  X: { tones: [0xe6dcff, 0xbfe6ff], size: 0.08, fall: -0.12, sway: 0.6, high: 5, light: 1, n: 2 },
  Z: { tones: [0xe8f6ec], size: 2.8, fall: -0.05, sway: 3.2, high: 4, light: 2, n: 1 },
  T: { tones: [0xffffff], size: 2.2, fall: -0.7, sway: 0.8, high: 5, light: 2, n: 2, wood: 0.9 },
  U: { tones: [0x8afff0, 0xc9a0ff, 0x7adcff], size: 0.11, fall: -0.3, sway: 1.1, high: 6, light: 1, n: 3 },
  Y: { tones: [0xfff0c0], size: 0.07, fall: 0.06, sway: 3, high: 2.6, light: 0, n: 2 },
  D: { tones: [0xfff6dc], size: 1.5, fall: 0.02, sway: 6, high: 0.7, light: 2, n: 1 },
  H: { tones: [0xe6e0f0], size: 3.4, fall: -0.02, sway: 5, high: 1.4, light: 2, n: 1 },
};

let material = null;
export const gidraAirClock = { value: 0 };
const night = { value: 0 };

function airMaterial() {
  material ||= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: gidraAirClock, uNight: night, uScale: { value: 700 } },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 color; attribute vec4 aGo; attribute vec2 aLook;
      uniform float uTime; uniform float uScale;
      varying vec3 vColor; varying float vKind; varying float vFade; varying float vTurn;
      void main(){
        float fall = aGo.x; float sway = aGo.y; float high = aGo.z; float ph = aGo.w;
        float run = fract(ph + uTime * abs(fall) / high);
        float up = fall > 0.0 ? 1.0 - run : run;
        vec3 p = position;
        p.y += up * high;
        float t = uTime * 0.42 + ph * 40.0;
        p.x += (sin(t) + 0.5 * sin(t * 2.3 + 1.0)) * sway * 0.5 + (run - 0.5) * sway;
        p.z += cos(t * 0.83 + 2.0) * sway * 0.5;
        vKind = aLook.y; vColor = color; vTurn = t * 2.0 + ph * 9.0;
        vFade = smoothstep(0.0, 0.14, run) * (1.0 - smoothstep(vKind > 1.5 ? 0.4 : 0.86, 1.0, run));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float grow = vKind > 1.5 ? 0.6 + run * 0.9 : 1.0;
        gl_PointSize = min(220.0, aLook.x * grow * uScale / max(0.1, -mvPosition.z));
        // Gone before they would be lost to a single pixel, and not in the hunter's face.
        vFade *= smoothstep(70.0, 46.0, -mvPosition.z) * smoothstep(1.0, 4.0, -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uNight;
      varying vec3 vColor; varying float vKind; varying float vFade; varying float vTurn;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float a; vec3 c = vColor;
        if (vKind > 1.5) { float d = length(q) * 2.0; a = (1.0 - smoothstep(0.1, 1.0, d)) * 0.13; c *= 1.0 - 0.6 * uNight; }
        else if (vKind > 0.5) { float d = length(q) * 2.0; a = (1.0 - smoothstep(0.24, 1.0, d)) * 0.9; c *= 1.15; }
        else {
          // A petal or a leaf, turning over as it comes down.
          float s = sin(vTurn), k = cos(vTurn);
          q = mat2(k, -s, s, k) * q;
          q.y /= 0.35 + 0.65 * abs(sin(vTurn * 0.7));
          a = step(abs(q.x) * 1.0 + abs(q.y) * 1.7, 0.46);
          c *= (0.82 + 0.18 * sin(vTurn * 0.7)) * (1.0 - 0.66 * uNight);
        }
        a *= vFade;
        if (a < 0.012) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return material;
}

/** The air of one tile over `spots` ([x, y, z, country, k, wood, height, cut]), with the plume of a great spring in it. */
export function buildGidraAir(info, spots, landmarks, quality) {
  const pos = [];
  const col = [];
  const go = [];
  const look = [];
  const c = new THREE.Color();
  const add = (x, y, z, K, hex, ph, size = K.size) => {
    pos.push(x, y, z);
    c.setHex(hex);
    col.push(c.r, c.g, c.b);
    go.push(K.fall, K.sway, K.high, ph);
    look.push(size, K.light);
  };
  const full = quality?.scatter ?? 1;
  spots.forEach(([x, y, z, code, k, wood, h], i) => {
    const K = KINDS[code];
    if (!K || (K.wood && wood < K.wood) || (K.above && h < K.above)) return;
    for (let q = 0; q < Math.max(1, Math.round(K.n * full)); q++) {
      const a = hash2(i, q, 711) * 6.283;
      add(x + Math.cos(a) * q * 1.7, y + 0.1, z + Math.sin(a) * q * 1.7, K, K.tones[(i + q) % K.tones.length], hash2(k * 977, q, 713), K.size * (0.7 + hash2(q, i, 714) * 0.6));
    }
  });
  for (const m of landmarks) {
    if (m.id === 'old-breath') for (let k = 0; k < 90; k++) add(m.lx + (hash2(k, 1, 715) - 0.5) * 0.7, m.y + 4, m.lz + (hash2(k, 2, 715) - 0.5) * 0.7, { fall: -3.2, sway: 1.2 + (k % 5) * 0.7, high: 20, light: 2 }, 0xffffff, hash2(k, 3, 715), 2.6 + (k % 4));
    if (m.id === 'heartstone') for (let k = 0; k < 40; k++) add(m.lx + Math.cos(k * 2.4) * (2 + k * 0.1), m.y + 1, m.lz + Math.sin(k * 2.4) * (2 + k * 0.1), { fall: -0.5, sway: 1, high: 11, light: 1 }, k % 2 ? 0xff8a80 : 0xffd0c0, hash2(k, 4, 715), 0.13);
    if (m.id === 'bride-tree' || m.id === 'ember-king') for (let k = 0; k < 120; k++) {
      const K = KINDS[m.id === 'bride-tree' ? 'B' : 'N'];
      const r = Math.sqrt(k / 120) * 10;
      add(m.lx + Math.cos(k * 2.4) * r, m.y + 0.1, m.lz + Math.sin(k * 2.4) * r, { ...K, high: 10 }, K.tones[k % 3], hash2(k, 5, 715), K.size * 1.2);
    }
    // Before the gates of the raids: the seven colours going up out of the crack, cloud about the stair, and bubbles that nobody can account for.
    if (m.id === 'cracked-brow') for (let k = 0; k < 90; k++) add(m.lx + (hash2(k, 1, 716) - 0.5) * 15, m.y + 0.5, m.lz - 8 + (hash2(k, 2, 716) - 0.5) * 9, { fall: -0.5, sway: 0.9, high: 13, light: 1 }, [0xff8a80, 0xffb870, 0xffe080, 0x8af0a0, 0x80d8ff, 0x9a9cff, 0xd69aff][k % 7], hash2(k, 3, 716), 0.13);
    if (m.id === 'cloud-stair') for (let k = 0; k < 46; k++) add(m.lx + (hash2(k, 1, 717) - 0.5) * 17, m.y + 1 + (k % 8) * 1.3, m.lz - 11 + (hash2(k, 2, 717) - 0.5) * 9, { fall: -0.06, sway: 3, high: 2, light: 2 }, 0xfff4e4, hash2(k, 3, 717), 4);
    if (m.id === 'open-throat') for (let k = 0; k < 70; k++) add(m.lx + (hash2(k, 1, 718) - 0.5) * 11, m.y + 0.2, m.lz - 7 + (hash2(k, 2, 718) - 0.5) * 9, { fall: -1, sway: 0.5, high: 10, light: 1 }, k % 3 ? 0x8af8e0 : 0xe0fff8, hash2(k, 3, 718), 0.12);
    if (m.id === 'mother-cap') for (let k = 0; k < 90; k++) add(m.lx + Math.cos(k * 2.4) * Math.sqrt(k) * 1.1, m.y + 0.3, m.lz + Math.sin(k * 2.4) * Math.sqrt(k) * 1.1, { ...KINDS.U, high: 11 }, KINDS.U.tones[k % 3], hash2(k, 6, 715), 0.14);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aGo', new THREE.Float32BufferAttribute(go, 4));
  g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 2));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 12;
  const points = new THREE.Points(g, airMaterial());
  points.name = 'gidra-air';
  points.position.set(info.x0, 0, info.z0);
  points.updateMatrix();
  points.matrixAutoUpdate = false;
  points.renderOrder = 3;
  points.userData.ownGeo = true;
  return points;
}

/** The world's clock, and how dark it is (0 day to 1 night). */
export function tickGidraAir(t, dark = 0) {
  gidraAirClock.value = t;
  night.value = dark;
}
