import * as THREE from 'three';
import { noise } from '../data/denPlans.js';
import { NOISE_GLSL, lin } from './denCraft.js';

/**
 * The air round the Budge Nest: the sea of cloud under it, the dragons that wheel over it and the prayer flags strung
 * across the climb. All of it runs on World 1's clock, and takes its light from the sky (`light`), so it is dark by night.
 */

/** The light the open sky sheds, for shaders that draw without the scene's own lamps. Call once a frame. */
export function daylight(sky, out) {
  const { hemi, sun } = sky;
  out.set(
    hemi.color.r * hemi.intensity * 0.44 + sun.color.r * sun.intensity * 0.27,
    hemi.color.g * hemi.intensity * 0.44 + sun.color.g * sun.intensity * 0.27,
    hemi.color.b * hemi.intensity * 0.44 + sun.color.b * sun.intensity * 0.27,
  );
  return out;
}

const CLOUD_GLSL = `
  float heap(vec2 p, float t){
    vec2 q = p * 0.03 + vec2(t * 0.012, t * 0.004);
    float a = vn(q) * 0.5 + vn(q * 2.1 + vec2(t * 0.01, 3.0)) * 0.3 + vn(q * 4.7 - vec2(t * 0.016, 1.0)) * 0.2;
    return a; }
  /** One layer of round billows: which way its side leans at p (xy) and how high it stands there, 0 to 1 (z). */
  vec3 billow(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float all = 0.0; vec3 sum = vec3(0.0);
    for (int z = -1; z <= 1; z++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(z)); vec2 o = f - c - 0.2 - 0.6 * vec2(h21(i + c), h21(i + c + 19.7)); float d = dot(o, o); float w = exp(-7.0 * d) * (0.5 + h21(i + c + 7.0)); all += w; sum += w * vec3(o, exp(-1.6 * d)); }
    return sum / max(all, 1e-5); }`;

/**
 * A sea of cloud round (x, z) at height `y`: heaped and rolling near by, melting into the haze of the sky far off, so
 * there is no edge to it. `sun` and `fog` are { value } uniforms: which way the light comes from, and the colour of the haze.
 */
export function cloudSea({ x, y, z }, { time, light, sun, fog }, name) {
  const cells = 120;
  const reach = 200;
  const pos = [];
  const idx = [];
  // Fine near the mountain, coarser with distance.
  const at = (k) => {
    const u = (k / cells) * 2 - 1;
    return Math.sign(u) * (Math.abs(u) * 0.45 + Math.abs(u) ** 3 * 0.55 + (Math.abs(u) === 1 ? 2.5 : 0)) * reach;
  };
  for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) pos.push(x + at(i), y, z + at(j));
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const a = j * (cells + 1) + i;
    idx.push(a, a + cells + 1, a + 1, a + 1, a + cells + 1, a + cells + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: time, uLight: light, uSun: sun, uFog: fog },
    vertexShader: `
      varying vec3 vW; varying float vFar; uniform float uTime;
      ${NOISE_GLSL}
      ${CLOUD_GLSL}
      void main(){ vW = position; vW.y += (heap(vW.xz, uTime) - 0.5) * 9.0;
        vec4 mv = viewMatrix * vec4(vW, 1.0); vFar = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vW; varying float vFar; uniform float uTime; uniform vec3 uLight; uniform vec3 uSun; uniform vec3 uFog;
      ${NOISE_GLSL}
      ${CLOUD_GLSL}
      void main(){
        // Heaped up in billows, small ones riding on great ones, lit from the sun's side and blue in the folds between them.
        vec2 p = vW.xz + vec2(vn(vW.xz * 0.21 + 3.0), vn(vW.xz * 0.21 + 9.0)) * 3.0; vec2 drift = vec2(uTime * 0.16, uTime * 0.05);
        vec3 big = billow((p + drift) * 0.085); vec3 mid = billow((p + drift * 1.3) * 0.24 + 7.0); vec3 small = billow((p + drift * 1.7) * 0.7 + 3.0);
        float near = smoothstep(90.0, 30.0, vFar); float h = heap(vW.xz, uTime) * 0.9 + big.z * 0.34 + mid.z * 0.2 + small.z * 0.09 * near;
        float e = 1.6;
        vec2 lean = vec2(heap(vW.xz + vec2(e, 0.0), uTime) - heap(vW.xz - vec2(e, 0.0), uTime), heap(vW.xz + vec2(0.0, e), uTime) - heap(vW.xz - vec2(0.0, e), uTime)) * -4.0 + big.xy * 0.62 + mid.xy * 0.42 + small.xy * 0.24 * near;
        float lit = clamp(0.12 + dot(lean, uSun.xz) * 1.1 + (h - 0.5) * 1.15, 0.0, 1.0);
        vec3 col = mix(vec3(0.42, 0.52, 0.72), vec3(1.0, 0.99, 0.97), smoothstep(0.1, 0.8, lit)); col *= uLight;
        col = mix(col, uFog, smoothstep(46.0, 150.0, vFar));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

/** Budge Dragons far off, wheeling over the mountain. `birds`: { x, y, z, r, size, turn (radians a second), phase }. */
export function wheelingDragons(birds, { time, light, fog }, name) {
  // One dragon, nose to +z: [x, y, z, how far along the wing to the elbow, how far past it].
  const P = {
    nose: [0, 0.02, 1.5, 0], neck: [0.1, 0.1, 0.7, 0], neckB: [-0.1, 0.1, 0.7, 0], hipA: [0.16, 0, -0.5, 0], hipB: [-0.16, 0, -0.5, 0], tail: [0, 0, -2, 0], belly: [0, -0.18, 0.1, 0],
    a1: [0.7, 0, 0.62, 0.42, 0], a2: [1.7, 0, 0.3, 0.42, 0.58], a3: [1.25, 0, -0.5, 0.42, 0.33], a4: [0.6, 0, -0.42, 0.36, 0],
    b1: [-0.7, 0, 0.62, 0.42, 0], b2: [-1.7, 0, 0.3, 0.42, 0.58], b3: [-1.25, 0, -0.5, 0.42, 0.33], b4: [-0.6, 0, -0.42, 0.36, 0],
  };
  const faces = ['nose neck neckB', 'neck hipA hipB', 'neck hipB neckB', 'hipA tail hipB', 'neck belly hipA', 'neckB belly hipB', 'neck a1 a4', 'neck a4 hipA', 'a1 a2 a3', 'a1 a3 a4', 'neckB b1 b4', 'neckB b4 hipB', 'b1 b2 b3', 'b1 b3 b4'];
  const pos = [];
  const wing = [];
  const at = [];
  const fly = [];
  for (const b of birds) for (const f of faces) for (const k of f.split(' ')) {
    const [px, py, pz, arm, hand = 0] = P[k];
    pos.push(px * b.size, py * b.size, pz * b.size);
    wing.push(arm * b.size, hand * b.size);
    at.push(b.x, b.y, b.z, b.r);
    fly.push(b.turn, b.phase);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 2));
  geo.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
  geo.setAttribute('aFly', new THREE.Float32BufferAttribute(fly, 2));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: time, uLight: light, uFog: fog },
    vertexShader: `
      attribute vec2 aWing; attribute vec4 aAt; attribute vec2 aFly; uniform float uTime; varying float vFar; varying float vUp;
      void main(){ float a = uTime * aFly.x + aFly.y; float s = sign(aFly.x);
        // A few beats of the wings, then a long glide.
        float ph = uTime * 3.6 + aFly.y * 9.0; float work = smoothstep(0.0, 0.4, sin(uTime * 0.5 + aFly.y * 5.0));
        float beat = sin(ph) * work;
        // The outer half trails the arm: up as the wing comes down, hanging and drawn in as it lifts.
        float hang = cos(ph - 0.7) * work;
        vec3 q = position; q.y += aWing.x * (0.38 + beat * 0.85) + aWing.y * (0.02 + beat * 0.5 - hang * 0.62); q.x *= 1.0 - max(hang, 0.0) * 0.16 * step(0.01, aWing.y); q.xy += vec2(-q.y, q.x) * 0.24 * -s;
        // Nose along the ring it flies.
        vec3 ahead = vec3(-sin(a) * s, 0.0, cos(a) * s); vec3 side = vec3(ahead.z, 0.0, -ahead.x);
        vec3 w = aAt.xyz + vec3(cos(a), 0.0, sin(a)) * aAt.w + vec3(0.0, sin(uTime * 0.3 + aFly.y * 7.0) * 2.4, 0.0) + side * q.x + vec3(0.0, q.y, 0.0) + ahead * q.z;
        vec4 mv = viewMatrix * vec4(w, 1.0); vFar = -mv.z; vUp = beat; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform vec3 uLight; uniform vec3 uFog; varying float vFar; varying float vUp;
      void main(){ vec3 col = mix(vec3(0.02, 0.1, 0.07), vec3(0.05, 0.24, 0.15), vUp * 0.5 + 0.5) * uLight;
        gl_FragColor = vec4(mix(col, uFog, smoothstep(40.0, 170.0, vFar)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

const CLOTHS = [0x2f62c8, 0xf2efe2, 0xc8352a, 0x2f9a56, 0xf0bc34].map(lin);

/** Prayer flags on sagging cords. `lines`: { a, b (the two ends, [x, y, z]), sag, n (how many flags) }. */
export function flagLines(lines, { time, light }, name) {
  const pos = [];
  const col = [];
  const move = [];
  const idx = [];
  lines.forEach(({ a, b, sag, n }, q) => {
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
    const put = (p, c, hang) => {
      pos.push(...p);
      col.push(...c);
      move.push(hang, q * 1.7 + p[0] * 0.8 + p[2] * 0.6);
    };
    const quad = () => {
      const k = pos.length / 3 - 4;
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (let k = 0; k < 14; k++) {
      const p = at(k / 14);
      const r = at((k + 1) / 14);
      for (const [v, dy] of [[p, 0], [p, 0.045], [r, 0.045], [r, 0]]) put([v[0], v[1] + dy, v[2]], [0.16, 0.1, 0.05], 0);
      quad();
    }
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.7) / (n + 0.4);
      const w = Math.min(0.34, (len / n) * 0.36);
      const p = at(t - w / len);
      const r = at(t + w / len);
      const c = CLOTHS[(k + q) % 5];
      const h = 0.52 + noise(k, q, 91) * 0.1;
      for (let s = 0; s < 3; s++) {
        const [y0, y1] = [(s / 3) * h, ((s + 1) / 3) * h];
        // A band of prayers across the middle of the cloth, a shade darker.
        const tone = c.map((v) => v * (s === 1 ? 0.72 : 1));
        for (const [v, y] of [[p, y0], [p, y1], [r, y1], [r, y0]]) put([v[0], v[1] - y, v[2]], tone, y);
        quad();
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: time, uLight: light },
    vertexShader: `
      attribute vec3 aCol; attribute vec2 aMove; uniform float uTime; varying vec3 vC;
      void main(){ float w = sin(uTime * 3.4 + aMove.y * 2.0 - aMove.x * 5.0);
        vec3 q = position + vec3(0.55, 0.28, 0.3) * aMove.x * (0.7 + 0.5 * w);
        vC = aCol * (0.92 + 0.3 * w * min(1.0, aMove.x * 2.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
    fragmentShader: `
      uniform vec3 uLight; varying vec3 vC;
      void main(){ gl_FragColor = vec4(vC * uLight, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  return mesh;
}
