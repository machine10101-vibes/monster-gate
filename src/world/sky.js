import { waterSky } from './waterDetail.js';
import * as THREE from 'three';
import { GeometryBatch, clamp, smoothstep, lerp } from '../engine/voxel.js';
import { cloudShadowUniforms } from '../engine/materials.js';

const KEYS = [
  { h: 0, top: 0x070b24, hor: 0x16204a, fog: 0x121a3a, sun: 0x7f95ff, si: 0.48, hs: 0x2c3c86, hg: 0x161a38, hi: 0.82, exp: 1.0 },
  { h: 5, top: 0x1c2552, hor: 0x5a4a7e, fog: 0x4a4670, sun: 0xb090c0, si: 0.52, hs: 0x4a4a8a, hg: 0x2a2640, hi: 0.8, exp: 1.0 },
  { h: 6.5, top: 0x4a64a8, hor: 0xffa87a, fog: 0xe0a898, sun: 0xffb078, si: 1.25, hs: 0x9ab0e0, hg: 0x6a5a58, hi: 0.92, exp: 1.0 },
  { h: 8.5, top: 0x4793dc, hor: 0xb4dcf6, fog: 0xbcd8ea, sun: 0xfff0d2, si: 1.95, hs: 0xa6d2ff, hg: 0x6c7a58, hi: 1.05, exp: 1.0 },
  { h: 12, top: 0x3a88d8, hor: 0xa9d6f4, fog: 0xb0d2e8, sun: 0xfff7e6, si: 2.15, hs: 0xa6d6ff, hg: 0x6f8058, hi: 1.12, exp: 1.0 },
  { h: 16.5, top: 0x4f8fd4, hor: 0xe6dcc6, fog: 0xdcd6c4, sun: 0xffe0aa, si: 1.95, hs: 0xa2c8f4, hg: 0x7a7050, hi: 1.05, exp: 1.0 },
  { h: 18.7, top: 0x5a62b0, hor: 0xff9a68, fog: 0xd89080, sun: 0xff8a50, si: 1.25, hs: 0x9a90d0, hg: 0x5a4a50, hi: 0.92, exp: 1.0 },
  { h: 20.3, top: 0x1c2458, hor: 0x5a4a88, fog: 0x3a3a70, sun: 0x8090ff, si: 0.6, hs: 0x4a54a8, hg: 0x2a2848, hi: 0.82, exp: 1.0 },
  { h: 22, top: 0x0a1030, hor: 0x1a2250, fog: 0x151d40, sun: 0x7f95ff, si: 0.48, hs: 0x2c3c86, hg: 0x161a38, hi: 0.82, exp: 1.0 },
  { h: 24, top: 0x070b24, hor: 0x16204a, fog: 0x121a3a, sun: 0x7f95ff, si: 0.48, hs: 0x2c3c86, hg: 0x161a38, hi: 0.82, exp: 1.0 },
];
const COLD_FOG = new THREE.Color(0xd3e2ee);
const COLD_TOP = new THREE.Color(0x86b4dc);
const COLD_HEMI = new THREE.Color(0xb8d4f2);
const COLD_SUN = new THREE.Color(0xe4efff);
const EMBER_FOG = new THREE.Color(0x452a26);
const EMBER_HEMI = new THREE.Color(0xd08a6a);
const EMBER_SUN = new THREE.Color(0xff9c6a);
const EMBER_TOP = new THREE.Color(0x2c1a1c);
const EMBER_HOR = new THREE.Color(0x7a3a28);
KEYS.forEach((k) => {
  for (const f of ['top', 'hor', 'fog', 'sun', 'hs', 'hg']) k[f] = new THREE.Color(k[f]);
});

export class Sky {
  constructor(scene, quality) {
    this.scene = scene;
    this.hour = 10.2;
    this.quality = quality;
    this.night = 0;
    this.camp = false;

    this.fog = new THREE.Fog(0xbfe0f4, 34, 150);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0xbfe0f4);

    this.hemi = new THREE.HemisphereLight(0xa6d6ff, 0x6f8058, 1.1);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xc8d4e8, 0.22);
    scene.add(this.amb);

    this.sun = new THREE.DirectionalLight(0xfff0d2, 2.1);
    this.sun.castShadow = true;
    const s = quality.shadowSize;
    this.sun.shadow.mapSize.set(s, s);
    const ext = quality.shadowExtent;
    const cam = this.sun.shadow.camera;
    cam.left = -ext;
    cam.right = ext;
    cam.top = ext;
    cam.bottom = -ext;
    cam.near = 1;
    cam.far = 140;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.shadowExtent = ext;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.torchLights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffa850, 0, 9, 1.6);
      scene.add(l);
      this.torchLights.push(l);
    }

    const geo = new THREE.SphereGeometry(300, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      // The haze over the land is not tone mapped, so neither is the sky it fades into.
      toneMapped: false,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHor: { value: new THREE.Color() },
        uFog: { value: new THREE.Color() },
        uGloom: { value: 0 },
        uSun: { value: new THREE.Vector3(0, 1, 0) },
        uMoon: { value: new THREE.Vector3(0, -1, 0) },
        uSunCol: { value: new THREE.Color() },
        uNight: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        #include <common>
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol; uniform float uNight; uniform float uTime; uniform float uGloom;
        varying vec3 vDir;
        float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float h13(vec3 p){ vec3 q = fract(p * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
        float vn(vec3 p){
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f*f*(3.0-2.0*f);
          vec4 a = vec4(h13(i), h13(i+vec3(1,0,0)), h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)));
          vec4 b = vec4(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)));
          vec4 c = mix(a, b, f.z);
          vec2 e = mix(c.xz, c.yw, f.x);
          return mix(e.x, e.y, f.y);
        }
        // Heaped cloud: a broad bank with smaller billows on it.
        float heap(vec3 p){ return vn(p*.8 + 7.0)*.46 + vn(p*1.9 + 13.0)*.30 + vn(p*4.6 + 29.0)*.24; }
        float square(vec3 d, vec3 c, float size){
          if (dot(d, c) < 0.0) return 0.0;
          vec3 r = normalize(cross(vec3(0.0,1.0,0.0), c));
          vec3 u = cross(c, r);
          vec2 p = vec2(dot(d, r), dot(d, u));
          p = floor(p * 90.0) / 90.0;
          return step(abs(p.x), size) * step(abs(p.y), size);
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHor, uTop, smoothstep(0.02, 0.72, h) * .55 + .45 * pow(max(h, 0.0), 0.55));
          float toward = max(dot(d, uSun), 0.0);
          float glow = pow(max(toward, 0.0), 26.0) * .34 + pow(max(toward, 0.0), 5.0) * .10;
          col += uSunCol * glow * (1.0 - uNight) * (1.0 - .6*uGloom);
          vec3 sd = floor(d * 120.0);
          float star = step(0.9965, h31(sd)) * smoothstep(0.1, 0.5, d.y) * uNight;
          star *= 0.6 + 0.4 * sin(uTime * 2.0 + h31(sd + 3.0) * 20.0);
          col += vec3(star);
          float sunD = square(d, uSun, 0.035) * (1.0 - uNight * 0.9);
          col = mix(col, vec3(1.0, 0.97, 0.82), sunD);
          float moonD = square(d, uMoon, 0.03) * uNight;
          col = mix(col, vec3(0.88, 0.92, 1.0), moonD);
          // Clouds in blocks, like everything else, wider than they are tall and lit from the sun's side.
          float hz = smoothstep(.05, .2, d.y) * (1.0 - .55*smoothstep(.5, .95, d.y));
          if (hz > 0.0) {
            vec3 cp = (floor(d*64.0) + .5) / 64.0 * vec3(3.4, 8.2, 3.4) + uTime*vec3(.0062, 0.0, .0038);
            float n = heap(cp);
            float shade = heap(cp + (uSun + vec3(0.0,.7,0.0)) * vec3(.13,.32,.13));
            float puffs = smoothstep(.535, .575, n)*.68 + smoothstep(.575, .65, n)*.3;
            vec3 lit = mix(vec3(.93,.96,1.0), vec3(1.0,.985,.95), clamp(uSun.y*2.0,0.0,1.0));
            lit = mix(lit * mix(vec3(1.0), uSunCol, .45*(1.0 - clamp(uSun.y*1.6,0.0,1.0))), uHor*1.35 + vec3(.012,.016,.03), uNight);
            vec3 dim = mix(lit * mix(vec3(.72,.79,.88), uFog/max(max(uFog.r,uFog.g),max(uFog.b,.05)), .25), uHor*.95, uNight);
            vec3 cloud = mix(lit, dim, smoothstep(-.10, .10, shade - n));
            cloud = mix(cloud, uFog*1.2, uGloom*.92);
            col = mix(col, cloud, clamp(puffs * hz, 0.0, .96));
          }
          // The foot of the sky is the haze the land fades into, so hills dissolve instead of standing out of it.
          float haze = 1.0 - smoothstep(-.01, .17, d.y);
          col = mix(col, uFog, haze*haze*(3.0-2.0*haze));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.skyMesh = new THREE.Mesh(geo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    scene.add(this.skyMesh);

    this.clouds = new THREE.Group();
    this.clouds.visible = false;
    this.cloudShadows = null;
    this.cloudSpan = 260;
    void quality;

    this.tmpA = new THREE.Color();
    this.tmpB = new THREE.Color();
    this.state = {};
  }

  setHour(h) {
    this.hour = ((h % 24) + 24) % 24;
  }

  sample() {
    const h = this.hour;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = clamp((h - a.h) / (b.h - a.h), 0, 1);
    const mixc = (k) => new THREE.Color().copy(a[k]).lerp(b[k], t);
    return {
      top: mixc('top'), hor: mixc('hor'), fog: mixc('fog'), sun: mixc('sun'), hs: mixc('hs'), hg: mixc('hg'),
      si: lerp(a.si, b.si, t), hi: lerp(a.hi, b.hi, t),
    };
  }

  update(dt, time, focus, camera) {
    const s = this.sample();
    const h = this.hour;
    const night = clamp(smoothstep(18.6, 20.6, h) + 1 - smoothstep(4.6, 6.6, h), 0, 1);
    this.night = night;

    const ang = ((h - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(ang) * 0.9, Math.sin(ang), 0.42).normalize();
    const moonDir = sunDir.clone().multiplyScalar(-1);
    const lightDir = sunDir.y > -0.05 ? sunDir.clone() : moonDir.clone();
    if (lightDir.y < 0.2) {
      lightDir.y = 0.2 + (0.2 - lightDir.y) * 0.0;
      lightDir.normalize();
    }

    this.sun.color.copy(s.sun);
    this.sun.intensity = s.si;
    const snap = (2 * this.shadowExtent) / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / snap) * snap;
    const fy = Math.round(focus.y / snap) * snap;
    const fz = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(fx, fy, fz);
    this.sun.position.set(fx + lightDir.x * 60, fy + lightDir.y * 60, fz + lightDir.z * 60);

    this.hemi.color.copy(s.hs);
    this.hemi.groundColor.copy(s.hg);
    this.hemi.intensity = s.hi;
    if (this.amb) this.amb.intensity = 0.16 + (1 - night) * 0.1;

    this.fog.color.copy(s.fog);
    const chill = this.chill || 0;
    if (chill > 0.01) {
      this.fog.color.lerp(COLD_FOG, chill * 0.5 * (1 - night * 0.7));
      this.hemi.color.lerp(COLD_HEMI, chill * 0.35);
      this.sun.color.lerp(COLD_SUN, chill * 0.3);
      this.sun.intensity *= 1 - chill * 0.08;
    }
    const ember = this.ember || 0;
    if (ember > 0.01) {
      this.fog.color.lerp(EMBER_FOG, ember * 0.9 * (1 - night * 0.4));
      this.hemi.color.lerp(EMBER_HEMI, ember * 0.4);
      this.sun.color.lerp(EMBER_SUN, ember * 0.4);
      this.sun.intensity *= 1 - ember * 0.22;
    }
    this.scene.background.copy(this.fog.color);
    if (this.indoors) {
      this.fog.color.setHex(0x16101f);
      this.scene.background.setHex(0x100c16);
      this.fog.near = 18;
      this.fog.far = 72;
      this.sun.intensity *= 0.22;
      this.hemi.intensity *= 0.5;
      // A den may ask for its own light this frame (set by its update, used once): see MOOD in quagmawDen.js.
      const mood = this.denMood;
      this.denMood = null;
      if (mood) {
        this.fog.color.setHex(mood.fog);
        this.scene.background.setHex(mood.bg);
        this.fog.near = mood.near;
        this.fog.far = mood.far;
        this.hemi.color.setHex(mood.sky);
        this.hemi.groundColor.setHex(mood.ground);
        this.hemi.intensity = mood.hemi;
        this.sun.color.setHex(mood.sun);
        this.sun.intensity = mood.sunI;
        // The coliseums hang their own sun or moon: the hour outside does not turn their shadows.
        if (mood.dir) this.sun.position.set(mood.dir[0], mood.dir[1], mood.dir[2]).normalize().multiplyScalar(60).add(this.sun.target.position);
      }
      this.skyMesh.visible = false;
      this.clouds.visible = false;
      cloudShadowUniforms.uCloudAmt.value = 0;
    } else {
      const viewFar = (this.quality && this.quality.viewFar) || 150;
      this.fog.near = 34 - chill * 8 - ember * 8;
      this.fog.far = viewFar - chill * 28 - ember * 22;
      if (this.camp) {
        this.fog.near = 18;
        this.fog.far = 86;
        this.hemi.intensity *= 1.12;
        this.sun.intensity *= 1.08;
      }
      this.skyMesh.visible = true;
      this.clouds.visible = false;
    }

    const u = this.skyMat.uniforms;
    u.uTop.value.copy(s.top);
    u.uHor.value.copy(s.hor);
    u.uFog.value.copy(this.fog.color);
    u.uGloom.value = ember;
    if (chill > 0.01) u.uTop.value.lerp(COLD_TOP, chill * 0.45 * (1 - night));
    if (ember > 0.01) {
      u.uTop.value.lerp(EMBER_TOP, ember * 0.8);
      u.uHor.value.lerp(EMBER_HOR, ember * 0.7);
    }
    waterSky.uWaterSun.value.copy(lightDir);
    waterSky.uWaterNight.value = night;
    waterSky.uWaterHorizon.value.copy(u.uHor.value);
    u.uSun.value.copy(sunDir);
    u.uMoon.value.copy(moonDir);
    u.uSunCol.value.copy(s.sun);
    u.uNight.value = night;
    u.uTime.value = time;
    this.skyMesh.position.copy(camera.position);

    // Strong mode freezes the lighting hour (debug-only, never saved) but
    // cloud drift still uses the render clock so blobs keep moving.
    cloudShadowUniforms.uCloudTime.value = time;
    if (this.cloudShadowStrong) {
      cloudShadowUniforms.uCloudAmt.value = 1;
      cloudShadowUniforms.uCloudDark.value = 0.25;
      cloudShadowUniforms.uCloudForce.value = 1; // remaining ~0.25 inside blobs; never a flat multiply
    } else if (!this.indoors) {
      cloudShadowUniforms.uCloudAmt.value = (1 - night) * 1.0 + night * 0.22;
      cloudShadowUniforms.uCloudDark.value = 0.58;
      cloudShadowUniforms.uCloudForce.value = 0;
    } else {
      cloudShadowUniforms.uCloudDark.value = 0.58;
      cloudShadowUniforms.uCloudForce.value = 0;
    }
    this.state = { night, sunDir, lightDir, ...s };
  }

  assignTorchLights(spots, px, pz) {
    const near = [];
    for (const sp of spots) {
      const d = (sp.x - px) ** 2 + (sp.z - pz) ** 2;
      if (d < 20 * 20) near.push({ sp, d });
    }
    near.sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.torchLights.length; i++) {
      const l = this.torchLights[i];
      const n = near[i];
      if (!n) {
        l.intensity = 0;
        continue;
      }
      l.position.set(n.sp.x, n.sp.y + 0.2, n.sp.z);
      l.color.set(n.sp.color);
      const base = this.indoors ? 4.4 : 0.35 + this.night * 5.0;
      l.intensity = base * (0.92 + Math.sin(performance.now() * 0.013 + i * 3) * 0.08);
    }
  }
}

export { GeometryBatch };
