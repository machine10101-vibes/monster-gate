import { waterSky } from './waterDetail.js';
import * as THREE from 'three';
import { lamp } from '../engine/lamps.js';
import { GeometryBatch, clamp, smoothstep, lerp } from '../engine/voxel.js';
import { cloudShadowUniforms } from '../engine/materials.js';
import { order } from '../engine/paintShop.js';
import { CLOUD_WRAP_S } from './worldClock.js';
import { SHEET_PX } from '../engine/slate.js';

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

let plan = null;
/** The plan of the heaped clouds and the high streaks (src/engine/bakes.js), made once. */
export function cloudPlan() {
  if (plan) return plan;
  plan = new THREE.DataTexture(new Uint8Array(SHEET_PX * SHEET_PX * 4), SHEET_PX, SHEET_PX, THREE.RGBAFormat);
  plan.wrapS = plan.wrapT = THREE.RepeatWrapping;
  plan.magFilter = plan.minFilter = THREE.LinearFilter;
  order({ kind: 'clouds' }, (bytes) => {
    plan.image.data.set(bytes);
    plan.needsUpdate = true;
  });
  return plan;
}

/** How far the clouds have drifted over their plan at world time `t`, in cells. It repeats with the plan. */
const CLOUD_WIND = [(2 * SHEET_PX) / CLOUD_WRAP_S, SHEET_PX / CLOUD_WRAP_S];
/** Steps a ray may take through the clouds: a phone on Low sees the same clouds, only not quite so near the horizon. */
const cloudSteps = (quality) => ((quality?.viewFar ?? 150) < 110 ? 22 : 34);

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
      const l = lamp(0xffa850, 0, 9, 1.6);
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
      defines: { CLOUD_STEPS: cloudSteps(quality) },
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
        uClouds: { value: cloudPlan() },
        uDrift: { value: new THREE.Vector2() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        #include <common>
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol; uniform float uNight; uniform float uTime; uniform float uGloom;
        uniform sampler2D uClouds;
        uniform vec2 uDrift;
        varying vec3 vDir;
        float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        // The sky is laid out in small squares, like everything else, on the six faces of a cube round the hunter.
        vec3 faceOf(vec3 d){
          vec3 a = abs(d);
          if (a.y >= a.x && a.y >= a.z) return vec3(d.xz / a.y, d.y > 0.0 ? 1.0 : 2.0);
          if (a.x >= a.z) return vec3(d.zy / a.x, d.x > 0.0 ? 3.0 : 4.0);
          return vec3(d.xy / a.z, d.z > 0.0 ? 5.0 : 6.0);
        }
        // Where d lies on a disc drawn round c: -1..1 across it, in n squares.
        vec2 onDisc(vec3 d, vec3 c, float size, float n){
          vec3 r = normalize(cross(vec3(0.0,1.0,0.0), c));
          vec3 u = cross(c, r);
          vec2 p = vec2(dot(d, r), dot(d, u)) / size;
          return (floor(p * n * .5) + .5) / (n * .5);
        }
        // A disc in squares: 1 inside.
        float disc(vec2 p){ return step(dot(p, p), 1.0); }
        // One sheet of stars: cells to a face, how rare a star is, and how big.
        vec3 stars(vec3 f, float cells, float rare, float size){
          vec2 q = f.xy * cells;
          vec2 c = floor(q);
          float h = h12(c + f.z * 71.0);
          if (h < rare) return vec3(0.0);
          float k = h12(c.yx + f.z * 37.0 + 9.0);
          vec2 o = abs(fract(q) - (.3 + .4*vec2(k, h12(c + 5.0))));
          float glow = step(max(o.x, o.y), size) + .3*step(min(o.x, o.y), size*.45)*step(max(o.x, o.y), size*2.6);
          vec3 hue = k < .3 ? vec3(1.0,.86,.72) : k < .62 ? vec3(.80,.87,1.0) : vec3(1.0,.98,.94);
          return hue * min(glow, 1.0) * (.45 + .55*k) * (.72 + .28*sin(uTime*(1.1 + 2.2*k) + h*900.0));
        }
        // The heaped clouds are real blocks standing on a floor one unit up: a ray climbs from cell to cell of
        // their plan until it runs into one. Gives (height above the floor, thickness there, which face, reach).
        vec4 heaps(vec3 d, vec2 at, vec2 k){
          float s = 0.0;
          float face = 3.0;
          vec2 dirn = step(0.0, k);
          for (int i = 0; i < CLOUD_STEPS; i++) {
            vec2 c = floor(at + k*s + (dirn - .5)*.002);
            vec4 q = texelFetch(uClouds, ivec2(mod(c, 256.0)), 0) * 255.0;
            float clearBy = max(q.b, 1.0);
            vec2 wall = mix(c - clearBy + 1.0, c + clearBy, dirn);
            vec2 reach = (wall - at) / k;
            float next = min(reach.x, reach.y);
            if (q.r > .5 && next > q.g && s < q.r) {
              if (s < q.g) return vec4(q.g, q.r - q.g, 3.0, 1.0);
              return vec4(s, q.r - q.g, face, 1.0);
            }
            face = reach.x < reach.y ? 1.0 : 2.0;
            s = max(next, s + .001);
            if (s > 16.0) break;
          }
          return vec4(0.0);
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          float day = 1.0 - uNight;
          vec3 col = mix(uHor, uTop, smoothstep(0.02, 0.72, h) * .55 + .45 * pow(max(h, 0.0), 0.55));
          float toward = max(dot(d, uSun), 0.0);
          // Low sun: the glow gathers on its own side of the sky and the far side goes to violet.
          float low = (1.0 - smoothstep(.05, .55, abs(uSun.y))) * day;
          vec2 az = normalize(d.xz + 1e-4);
          float side = dot(az, normalize(uSun.xz + 1e-4))*.5 + .5;
          col = mix(col, col*vec3(.80,.80,1.08), low*(1.0 - side)*.8);
          col += uSunCol * low * side*side * exp(-h*4.2) * .34;
          col += uSunCol * (pow(max(toward, 0.0), 26.0)*.34 + pow(max(toward, 0.0), 5.0)*.10 + pow(max(toward, 0.0), 240.0)*.35) * day * (1.0 - .6*uGloom);
          vec3 f = faceOf(d);
          if (uNight > .01 && d.y > 0.0) {
            // The river of stars, across the sky from one side to the other.
            float band = dot(d, vec3(.52,.36,-.775));
            vec2 bq = f.xy*110.0;
            float dust = texture2D(uClouds, d.xz/(d.y + .6)*.55 + .2).a;
            float milk = exp(-band*band*22.0) * (.80 + .20*h12(floor(bq) + f.z*13.0)) * (1.0 - .75*dust);
            float up = smoothstep(.06, .4, d.y) * uNight * (1.0 - uGloom);
            col += vec3(.115,.125,.21) * milk * up;
            col += (stars(f, 34.0, .94, .036) + stars(f + 11.0, 74.0, .955 - .05*milk, .10)*.62 + stars(f + 23.0, 120.0, .965 - .16*milk, .19)*.34) * up;
          }
          vec2 sq = onDisc(d, uSun, .043, 14.0);
          if (dot(d, uSun) > 0.0) {
            float r = length(sq);
            col += uSunCol * (.5*(1.0 - smoothstep(1.0, 2.3, r)) + .16*(1.0 - smoothstep(1.0, 4.6, r))) * day * (1.0 - disc(sq));
            col = mix(col, mix(vec3(1.0,.985,.9), vec3(1.0,.9,.68), smoothstep(.35, 1.0, r)), disc(sq) * (1.0 - uNight*.9));
          } else if (uNight > .01) {
            vec2 mq = onDisc(d, uMoon, .046, 22.0);
            float r = length(mq);
            float seas = (1.0 - smoothstep(.2, .55, length(mq-vec2(-.28,.3)))) + (1.0 - smoothstep(.16, .42, length(mq-vec2(.2,.42))))*.8 + (1.0 - smoothstep(.2, .5, length(mq-vec2(-.36,-.3))))*.7;
            float pits = step(length(mq-vec2(.42,-.42)),.17) + step(length(mq-vec2(.02,-.68)),.12) + step(length(mq-vec2(.62,.1)),.1);
            float limb = .80 + .2*dot(normalize(vec3(mq, sqrt(max(.02, 1.0-r*r)))), normalize(vec3(-.5,.55,.68)));
            vec3 moon = mix(vec3(.93,.95,1.0), vec3(.62,.68,.83), clamp(seas*.75 + pits*.45, 0.0, 1.0)) * limb;
            col += vec3(.33,.42,.72) * (.34*(1.0 - smoothstep(1.0, 2.4, r)) + .15*(1.0 - smoothstep(1.0, 6.0, r))) * uNight * (1.0 - disc(mq));
            col = mix(col, moon, disc(mq) * uNight);
          }
          if (d.y > .045) {
            // High, thin streaks, far above the rest.
            vec2 hq = d.xz / (d.y + .12);
            float streak = texture2D(uClouds, hq*vec2(.10,.16) + uDrift/256.0).a * smoothstep(.1, .42, d.y) * (1.0 - uGloom);
            col = mix(col, mix(vec3(.96,.98,1.0), uSunCol, low*.6)*mix(1.0, .22, uNight) + uHor*.12*uNight, streak*mix(.52,.2,uNight));

            // The heaped clouds, 34 cells above the hunter's head to their floor.
            vec2 k = d.xz / d.y;
            k += vec2(lessThan(abs(k), vec2(1e-4)))*2e-4;
            vec2 at = k*34.0 + uDrift;
            vec4 hit = heaps(d, at, k);
            if (hit.w > .5) {
              float tall = hit.x / 15.0;
              vec2 cell = floor(at + k*hit.x + (hit.z < 1.5 ? vec2(sign(k.x)*.02, 0.0) : hit.z < 2.5 ? vec2(0.0, sign(k.y)*.02) : vec2(0.0)));
              vec3 key = uNight > .5 ? uMoon : uSun;
              float facing = hit.z < 1.5 ? -sign(k.x)*key.x : hit.z < 2.5 ? -sign(k.y)*key.z : -.25 - key.y*.3;
              // Cloud between this block and the light: two looks along the way to it.
              vec2 way = key.xz / max(key.y, .35);
              vec2 s1 = texelFetch(uClouds, ivec2(mod(cell + way*2.0, 256.0)), 0).rg * 255.0;
              vec2 s2 = texelFetch(uClouds, ivec2(mod(cell + way*4.5, 256.0)), 0).rg * 255.0;
              float cover = step(hit.x + 2.0, s1.x)*.55 + step(hit.x + 4.5, s2.x)*.45;
              float light = clamp(.50 + facing*.42 + tall*.62 - cover*.36, 0.0, 1.0);
              // Undersides: grey where the cloud stands tall over them, bright where it is thin.
              if (hit.z > 2.5) light = clamp(.60 - hit.y*.034 + low*.22*side, .12, 1.0);
              light += (h12(cell + hit.z*17.0) - .5)*.07;
              vec3 lit = mix(mix(vec3(1.0,.985,.955), uSunCol*1.06 + .05, low*.72), uHor*1.7 + vec3(.05,.06,.10), uNight);
              vec3 dim = mix(mix(vec3(.60,.70,.83), uHor*vec3(.70,.64,.80), low*.75), uHor*.92 + vec3(.004,.006,.014), uNight);
              vec3 cloud = mix(dim, lit, smoothstep(.12, .92, light));
              cloud += uSunCol * pow(max(toward, 0.0), 14.0) * .22 * day * (1.0 - smoothstep(2.0, 9.0, hit.y));
              cloud = mix(cloud, uFog*1.2, uGloom*.92);
              // Far clouds take the colour of the air between.
              float far = length(k)*(34.0 + hit.x)/34.0;
              cloud = mix(cloud, mix(uHor, uFog, .5), smoothstep(1.5, 8.5, far)*.82);
              col = mix(col, cloud, smoothstep(.05, .13, d.y));
            }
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
    // Drawn after everything solid, so that only the sky that is seen has its clouds worked out.
    this.skyMesh.renderOrder = 50;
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
    u.uTime.value = time % 6283.18;
    u.uDrift.value.set((time * CLOUD_WIND[0]) % SHEET_PX, (time * CLOUD_WIND[1]) % SHEET_PX);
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
