import * as THREE from 'three';
import { clockEvents, sparkDice } from '../engine/sparkDice.js';
import { diceBox } from '../engine/diceBox.js';
import { buildElementalProp, elementalPoint } from './elementalModels.js';

/**
 * What the Mage's elementals do to the world around them: marks burnt, frozen and charged into the ground, things
 * thrown, storms that stand. Looks only. Whoever calls hands over the dice every screen agrees on (D.use), and
 * anything that goes on for a while rolls on World 1's clock by where it stands, so all screens draw the same.
 */
export const D = diceBox('elementals');
const R = D.R;
const TAU = Math.PI * 2;

export const HOT = [0xfff4c0, 0xffd25a, 0xff8a1e, 0xff4a1a];
export const COLD = [0xffffff, 0xd7f4ff, 0x8fd4ff];
export const VOLT = [0xffffff, 0xd9ffff, 0x4ad0ff];
const STONE = [0x3a2c2a, 0x54403a, 0x241a1c];
const SMOKE = [0x3a3230, 0x4c423e, 0x2a2424];
const MIST = [0xdcf2ff, 0xbfe2f6, 0xffffff];
const GALE = [0x6a7896, 0x8a9ab8, 0x4c587a];
const SHARDS = [0xbfe8ff, 0x7fc4f0, 0xe8faff];

/** Runs fn in a moment, with dice of its own drawn from the ones in hand now: the same on every screen. */
export const later = (game, delay, fn) => {
  const n = Math.floor(R(0, 1e6));
  const run = () => D.use(sparkDice(0, 0, 'el:later', n), fn);
  if (delay <= 0) return run();
  return game.vfx.add({ update: (dt, self) => (self.t < delay ? true : (run(), false)) });
};
const spotKey = (x, z, what) => `el:${Math.round(x * 2)}:${Math.round(z * 2)}:${what}`;

/* ------------------------------------------------------------------ */
/* Marks on the ground                                                  */
/* ------------------------------------------------------------------ */

const RINGS = 9;
const SPOKES = 36;

/** A disc laid over the ground as it really lies. uv runs -1..1 across it. */
function drape(game, x, z, r) {
  const at = game.world.heightAt(x, z);
  const pos = [0, 0.05, 0];
  const uv = [0, 0];
  const idx = [];
  for (let i = 1; i <= RINGS; i++)
    for (let j = 0; j < SPOKES; j++) {
      const a = (j / SPOKES) * TAU;
      const d = i / RINGS;
      const px = Math.cos(a) * d;
      const pz = Math.sin(a) * d;
      // A cliff beside it is left alone: the mark stops at the edge instead of hanging down the face.
      const h = Math.max(-0.6, Math.min(0.6, game.world.heightAt(x + px * r, z + pz * r) - at));
      pos.push(px * r, h + 0.05, pz * r);
      uv.push(px, pz);
      const me = 1 + (i - 1) * SPOKES + j;
      const next = 1 + (i - 1) * SPOKES + ((j + 1) % SPOKES);
      if (i === 1) idx.push(0, next, me);
      else idx.push(me, me - SPOKES, next - SPOKES, me, next - SPOKES, next);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return { geo: g, y: at };
}

const NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
vec2 cell(vec2 p){ vec2 n = floor(p); vec2 f = fract(p); float a = 9.0; float b = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = vec2(h2(n + g), h2(n + g + 31.7)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return vec2(a, b - a); }`;

/** Pixel by pixel, in the size of the world's own blocks: uPx cells across the half width. */
const MARKS = {
  // A pool of lava: a skin of cooling plates adrift on it, a crust round the edge, going black as it dies.
  lava: `
    vec2 q = p * uR * 1.5 + uSeed;
    vec2 flow = vec2(n2(q * 0.8 + uT * 0.12), n2(q * 0.8 + 7.0 - uT * 0.1)) * 0.9;
    vec2 c = cell(q * 0.95 + flow);
    float edge = d + (n2(q * 1.6) - 0.5) * 0.34;
    float body = 1.0 - smoothstep(uGrow * 0.86, uGrow * 0.98, edge);
    float cool = smoothstep(0.62, 1.0, uK);
    float seam = 1.0 - smoothstep(0.05, 0.34 + 0.16 * sin(uT * 1.7 + q.x), c.y);
    float heat = clamp(seam * 1.25 + (1.0 - edge / max(uGrow, 0.01)) * 0.55 - cool * 1.1, 0.0, 1.0);
    vec3 hot = heat > 0.8 ? vec3(1.0, 0.86, 0.42) : heat > 0.55 ? vec3(1.0, 0.52, 0.10) : heat > 0.3 ? vec3(0.86, 0.19, 0.03) : vec3(0.15, 0.06, 0.055);
    col = mix(hot, vec3(0.10, 0.07, 0.07), smoothstep(uGrow * 0.74, uGrow * 0.9, edge) * 0.85);
    a = body * (1.0 - smoothstep(0.86, 1.0, uK));`,
  // Ground split open: fissures running out from the blow, white hot and then dark.
  crack: `
    float ang = atan(p.y, p.x);
    float arms = abs(fract(ang / 6.28318 * 9.0 + (n2(vec2(d * 7.0, uSeed)) - 0.5) * 0.9 + uSeed) - 0.5);
    float line = arms * d * 1.35;
    vec2 c = cell(p * uR * 1.1 + uSeed);
    float web = min(line, c.y * 0.22 + smoothstep(0.75, 0.2, d) * 0.04);
    float w = 0.05 * (1.15 - d) + 0.012;
    float reach = 1.0 - smoothstep(uGrow * 0.8, uGrow, d + (n2(p * 9.0 + uSeed) - 0.5) * 0.25);
    float on = (1.0 - smoothstep(w, w * 1.7, web)) * reach;
    float heat = (1.0 - uK) * (1.15 - d * 0.55);
    col = heat > 0.75 ? uCol2 : heat > 0.45 ? uCol : heat > 0.22 ? uCol * 0.55 : vec3(0.07, 0.05, 0.05);
    a = on * (1.0 - smoothstep(0.75, 1.0, uK));`,
  // Rime: plates of ice, white at their edges, feathering out over the ground.
  frost: `
    vec2 q = p * uR * 1.7 + uSeed;
    vec2 c = cell(q);
    float edge = d + (n2(q * 1.4) - 0.5) * 0.42 + (0.18 - min(c.y, 0.18)) * 0.5;
    float body = 1.0 - smoothstep(uGrow * 0.84, uGrow * 0.96, edge);
    float rim = 1.0 - smoothstep(0.03, 0.10, c.y);
    float glint = step(0.93, h2(floor(q * 5.0) + floor(uT * 2.0)));
    col = mix(vec3(0.42, 0.72, 0.93), vec3(0.9, 0.98, 1.0), clamp(rim * 0.85 + glint + n2(q * 3.0) * 0.3, 0.0, 1.0));
    a = body * (0.52 + rim * 0.36 + glint * 0.3) * (1.0 - smoothstep(0.72, 1.0, uK));`,
  // Charge: lightning crawling in the ground, ring within ring, never the same twice.
  charge: `
    float tick = floor(uT * 13.0);
    vec2 q = p * uR * 1.4 + vec2(h2(vec2(tick, 1.0)), h2(vec2(tick, 2.0))) * 9.0;
    vec2 c = cell(q);
    float web = 1.0 - smoothstep(0.03, 0.09, c.y);
    float ring = 1.0 - smoothstep(0.012, 0.03, abs(d - uGrow * 0.9));
    float ring2 = (1.0 - smoothstep(0.01, 0.025, abs(d - uGrow * 0.55))) * step(0.35, fract(atan(p.y, p.x) * 1.9099 + uT * 0.6));
    float on = max(max(web * step(d, uGrow * 0.9) * (0.35 + 0.65 * h2(floor(q) + tick)), ring), ring2);
    col = mix(uCol, vec3(0.86, 0.98, 1.0), smoothstep(0.7, 1.0, on) * 0.85);
    a = on * 0.92 * (1.0 - smoothstep(0.6, 1.0, uK));`,
};

/** A mark of one kind on the ground at x, z: { life, color, core, grow (s to spread), seed }. */
export function groundMark(game, mode, x, z, r, o = {}) {
  const v = game.vfx;
  if (!game.world?.heightAt || !v?.scene) return null;
  const { geo, y } = drape(game, x, z, r);
  const life = o.life ?? 3;
  const grow = o.grow ?? 0.25;
  const u = {
    uT: { value: 0 }, uK: { value: 0 }, uGrow: { value: 0 }, uR: { value: r }, uSeed: { value: Math.abs((x * 3.7 + z * 1.9) % 17) },
    uCol: { value: new THREE.Color(o.color ?? 0xff8a1e) }, uCol2: { value: new THREE.Color(o.core ?? 0xfff0b0) },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uT; uniform float uK; uniform float uGrow; uniform float uR; uniform float uSeed; uniform vec3 uCol; uniform vec3 uCol2;${NOISE}
      void main(){ float px = uR * 13.0; vec2 p = (floor(vUv * px) + 0.5) / px; float d = length(p); vec3 col = vec3(0.0); float a = 0.0;
        ${MARKS[mode]}
        if (a < 0.03) discard;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 2;
  v.scene.add(mesh);
  return v.add({
    update(dt, self) {
      const k = self.t / life;
      if (k >= 1) return false;
      u.uT.value = self.t;
      u.uK.value = k;
      const g = Math.min(1, self.t / grow);
      u.uGrow.value = 1 - (1 - g) * (1 - g);
      return true;
    },
    dispose() {
      v.scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  });
}

/* ------------------------------------------------------------------ */
/* Standing storms                                                      */
/* ------------------------------------------------------------------ */

/** A wall of driven snow round a spot: two skins turning against the eye, thick at the foot and torn at the top. */
export function snowWall(game, x, z, r, life) {
  const v = game.vfx;
  if (!v?.scene) return null;
  const y = game.world.heightAt(x, z);
  const u = { uT: { value: 0 }, uA: { value: 0 } };
  const grp = new THREE.Group();
  const mats = [];
  const geos = [];
  for (const [k, h, spin, off] of [[1, 3.2, 1.1, 0], [0.72, 2.7, 1.7, 5]]) {
    const geo = new THREE.CylinderGeometry(r * k * 1.06, r * k * 0.94, h, 40, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT; uniform float uA;${NOISE}
        float w2(vec2 p, float w){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, w); float x1 = mod(i.x + 1.0, w);
          return mix(mix(h2(vec2(x0, i.y)), h2(vec2(x1, i.y)), f.x), mix(h2(vec2(x0, i.y + 1.0)), h2(vec2(x1, i.y + 1.0)), f.x), f.y); }
        void main(){
          vec2 p = floor(vUv * vec2(150.0, 46.0)) / vec2(150.0, 46.0);
          float s = p.x - uT * ${(spin * 0.22).toFixed(3)} + p.y * 0.16;
          float n = w2(vec2(fract(s) * 9.0, p.y * 5.0 + ${off.toFixed(1)}), 9.0) * 0.55 + w2(vec2(fract(s * 1.0) * 34.0, p.y * 11.0 - uT * 1.4), 34.0) * 0.45;
          float a = smoothstep(0.42 + p.y * 0.2, 0.86, n) * (1.0 - p.y * p.y) * 0.62;
          float flake = step(0.972, h2(floor(vec2(fract(p.x - uT * ${(spin * 0.3).toFixed(3)} + p.y * 0.1) * 150.0, p.y * 46.0 + uT * 9.0))));
          a = max(a, flake * (1.0 - p.y) * 0.95) * uA;
          if (a < 0.04) discard;
          gl_FragColor = vec4(mix(vec3(0.62, 0.84, 0.98), vec3(1.0), clamp(n + flake, 0.0, 1.0)), a);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = h / 2 - 0.15;
    m.renderOrder = 6;
    grp.add(m);
    mats.push(mat);
    geos.push(geo);
  }
  grp.position.set(x, y, z);
  v.scene.add(grp);
  return v.add({
    update(dt, self) {
      if (self.t >= life) return false;
      u.uT.value = self.t;
      u.uA.value = Math.min(1, self.t / 0.4, (life - self.t) / 0.6);
      return true;
    },
    dispose() {
      v.scene.remove(grp);
      mats.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
    },
  });
}

/* ------------------------------------------------------------------ */
/* Bursts                                                               */
/* ------------------------------------------------------------------ */

export function fireBurst(game, x, y, z, s = 1) {
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.7 * s, 0.12, { grow: 0.5 });
  v.glow(x, y, z, 0xff7a1e, 3.4 * s, 0.34, { grow: 0.9 });
  v.ring(x, y, z, { axis: 'cam', color: 0xffb040, r0: 0.1, r1: 1.4 * s, life: 0.28, thick: 0.2 });
  v.sparks(x, y, z, HOT, 16 * s, 5.5 * Math.sqrt(s), 0.08, 0.7, 5, 1.2);
  v.plume(x, y + 0.2, z, { color: SMOKE, count: Math.round(4 + 4 * s), spread: 0.35 * s, out: 0.8 * s, up: 1.7, size: 0.5 + 0.3 * s, grow: 2.8, life: 1.7, alpha: 0.42, lift: 0.9, drag: 1.4, hot: 0.25, stagger: 0.15 });
  v.flash(x, y, z, 0xff8a2a, 3 * s, 0.24);
}

/** Stone thrown up and fire let out: a heavy landing. */
export function eruption(game, x, y, z, r) {
  const v = game.vfx;
  v.ring(x, y + 0.1, z, { color: 0xffb040, r0: 0.3, r1: r * 1.15, life: 0.4, thick: 0.14, fill: 0.25 });
  v.ring(x, y + 0.14, z, { color: 0xffffff, r0: 0.2, r1: r * 0.8, life: 0.28, thick: 0.1, delay: 0.04 });
  v.debris(x, y + 0.2, z, { color: STONE, count: 16, speed: 5.5, up: 6.5, size: [0.1, 0.28], spread: r * 0.4, dust: 0x6a5a50 });
  v.plume(x, y + 0.1, z, { color: [0x6a5a50, 0x82705f, 0x54463e], count: 14, ring: true, spread: r * 0.35, out: r * 1.9, up: 0.5, size: 0.75, grow: 2.6, life: 1.4, alpha: 0.42, lift: 0.12, drag: 2.4 });
  fireBurst(game, x, y + 0.5, z, 1.35);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R(-0.3, 0.3);
    const d = r * R(0.5, 0.85);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    const py = game.world.heightAt(px, pz);
    v.prism(px, py - 0.1, pz, { w: R(0.28, 0.46), h: R(0.7, 1.35), segs: 4, color: 0x3a2b2a, core: 0x7a4a34, solid: true, kind: 'rock', taper: 0.35, tilt: 0.5, rise: 0.1, hold: 0.7, fall: 0.6, delay: d * 0.03 });
    v.prism(px, py, pz, { w: 0.34, h: R(1.2, 2.1), segs: 5, color: 0xff5a14, core: 0xffd070, taper: 0.2, rise: 0.1, hold: 0.12, fall: 0.4, alpha: 0.75, flicker: true, delay: d * 0.04 });
  }
}

export function iceBurst(game, x, y, z, s = 1) {
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.5 * s, 0.13, { grow: 0.5 });
  v.glow(x, y, z, 0x7fd0ff, 2.8 * s, 0.3, { grow: 0.8 });
  v.ring(x, y, z, { axis: 'cam', color: 0xbfeaff, r0: 0.1, r1: 1.25 * s, life: 0.28, thick: 0.18 });
  v.sparks(x, y, z, COLD, 14 * s, 5, 0.07, 0.55, 9);
  v.debris(x, y, z, { color: SHARDS, count: Math.round(6 * s), speed: 3.6 + s, up: 4.5, size: [0.07, 0.18], life: 1.8, bounce: 0.22, dust: MIST[0] });
  v.plume(x, y, z, { color: MIST, count: Math.round(4 + 3 * s), spread: 0.3 * s, out: 1.1 * s, up: 0.3, size: 0.45 * s + 0.15, grow: 2.8, life: 1.4, alpha: 0.32, lift: -0.08, drag: 2, curl: 0.25 });
  v.flash(x, y, z, 0x8fd4ff, 2.6 * s, 0.2);
}

export function voltBurst(game, x, y, z, s = 1) {
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.5 * s, 0.1, { grow: 0.5 });
  v.glow(x, y, z, 0x4ad0ff, 2.9 * s, 0.24, { grow: 0.8 });
  v.ring(x, y, z, { axis: 'cam', color: 0x9fe8ff, r0: 0.1, r1: 1.15 * s, life: 0.2, thick: 0.2, fill: 0.2 });
  for (let i = 0; i < 3; i++) {
    const a = R(0, TAU);
    const d = R(0.8, 1.5) * s;
    v.bolt({ x, y, z }, { x: x + Math.cos(a) * d, y: y + R(-0.5, 0.6), z: z + Math.sin(a) * d }, { seg: 4, width: 0.09, jag: 0.2, life: 0.16, branches: 0, color: 0xb5ecff });
  }
  v.sparks(x, y, z, VOLT, 12 * s, 6, 0.06, 0.35, 5);
  v.flash(x, y, z, 0x6fd8ff, 2.6 * s, 0.16);
}

/** A bolt out of the sky: a thick stroke, its thin return, the ground lit and scorched where it stands. */
export function skyBolt(game, x, y, z, s = 1) {
  const v = game.vfx;
  const top = { x: x + R(-1.6, 1.6), y: y + 11, z: z + R(-1.6, 1.6) };
  const foot = { x, y: y + 0.05, z };
  v.bolt(top, foot, { seg: 14, width: 0.34 * s, jag: 0.6, life: 0.26, branches: 3, color: 0xc5ecff });
  later(game, 0.09, () => v.bolt(top, foot, { seg: 18, width: 0.12 * s, jag: 0.3, life: 0.14, branches: 2, color: 0xffffff }));
  v.prism(x, y, z, { w: 0.5 * s, h: 5, segs: 6, color: 0x6fd0ff, core: 0xffffff, taper: 0.7, rise: 0.03, hold: 0.05, fall: 0.22, alpha: 0.5, flicker: true });
  v.ring(x, y + 0.1, z, { color: 0x9fe8ff, r0: 0.2, r1: 2.1 * s, life: 0.32, thick: 0.16, fill: 0.25 });
  v.debris(x, y + 0.1, z, { color: [0x5a5248, 0x3a342e], count: 6, speed: 3.5, up: 4.5, size: [0.06, 0.15] });
  voltBurst(game, x, y + 0.35, z, s);
  groundMark(game, 'crack', x, z, 1.25 * s, { life: 1.6, grow: 0.08, color: 0x4ad0ff, core: 0xeaffff });
}

/* ------------------------------------------------------------------ */
/* Things in flight                                                     */
/* ------------------------------------------------------------------ */

const tmp = new THREE.Vector3();

/** Throws a carved thing from a to wherever to() says it should land, in `time` seconds. arc: how high it is lobbed. */
export function hurl(game, id, a, to, time, { arc = 0, spin = 0, scale = 1, trail = null, mote = null } = {}, hit = null) {
  const v = game.vfx;
  const prop = buildElementalProp(id);
  prop.root.scale.setScalar(scale);
  prop.root.position.set(a.x, a.y, a.z);
  game.scene.add(prop.root);
  const tail = trail ? v.trail(trail.color, { width: trail.width ?? 0.3, life: trail.life ?? 0.3 }) : null;
  const ev = {};
  const last = new THREE.Vector3(a.x, a.y, a.z);
  const key = spotKey(a.x, a.z, id);
  return v.add({
    update(dt, self) {
      const k = Math.min(1, self.t / time);
      const b = to();
      const p = prop.root.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * arc, a.z + (b.z - a.z) * k);
      prop.uniforms.uTime.value = self.t;
      if (spin) prop.root.rotation.set(self.t * spin, self.t * spin * 0.6, 0);
      else if (tmp.copy(p).sub(last).lengthSq() > 1e-6) prop.root.lookAt(tmp.add(p));
      last.copy(p);
      tail?.add(p.x, p.y, p.z);
      if (trail) v.glowNow(p.x, p.y, p.z, trail.color, trail.glow ?? 1.6, 0.8);
      if (mote) D.each(clockEvents(ev, 34, key, v.density), () => mote(v, p));
      if (k < 1) return true;
      D.use(sparkDice(a.x, a.z, `el:${id}`, Math.round(time * 100)), () => hit?.(b));
      return false;
    },
    dispose() {
      game.scene.remove(prop.root);
      prop.dispose();
      tail?.end?.();
    },
  });
}

/* ------------------------------------------------------------------ */
/* Coming and going                                                     */
/* ------------------------------------------------------------------ */

/** The mage's calling circle: the three elements wake round it before one answers. */
export function callingCircle(game, x, y, z) {
  const v = game.vfx;
  v.ring(x, y + 0.08, z, { color: 0xd8c0ff, r0: 1.9, r1: 1.5, life: 0.75, thick: 0.06, fill: 0.12, spin: 2 });
  v.ring(x, y + 0.1, z, { color: 0xffffff, r0: 0.2, r1: 1.9, life: 0.35, thick: 0.08, delay: 0.35 });
  [0xff7a2a, 0x9fe0ff, 0x8f9cff].forEach((color, i) => {
    const ev = {};
    v.add({
      update(dt, self) {
        const k = self.t / 0.62;
        if (k >= 1) return false;
        const a = (i / 3) * TAU + k * k * 7;
        const d = 1.7 * (1 - k * k);
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        v.glowNow(px, y + 0.25 + k * 0.9, pz, color, 1.5 + k, 1);
        D.each(clockEvents(ev, 40, spotKey(x, z, `call${i}`), v.density), () => v.spark(px, y + 0.25 + k * 0.9, pz, R(-0.2, 0.2), 0.5, R(-0.2, 0.2), color, 0.09, 0.4, -0.4, 0.5));
        return true;
      },
    });
  });
}

/** The world makes way for it. */
export const ARRIVE = {
  magma(game, x, y, z) {
    groundMark(game, 'lava', x, z, 1.9, { life: 3, grow: 0.4 });
    eruption(game, x, y, z, 1.9);
  },
  frost(game, x, y, z) {
    const v = game.vfx;
    groundMark(game, 'frost', x, z, 2.5, { life: 4.5, grow: 0.7 });
    iceBurst(game, x, y + 0.6, z, 1.3);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + R(-0.15, 0.15);
      const d = R(1.05, 1.4);
      v.prism(x + Math.cos(a) * d, y - 0.05, z + Math.sin(a) * d, { w: R(0.26, 0.42), h: R(1.1, 2.3), color: 0x7fc8f0, core: 0xeafaff, solid: true, kind: 'ice', glow: true, tilt: 0.24, rise: 0.22, hold: 0.55, fall: 0.35, delay: i * 0.035, onShatter: (px, py, pz) => v.debris(px, py, pz, { color: SHARDS, count: 4, speed: 3, up: 3, size: [0.06, 0.15] }) });
    }
  },
  storm(game, x, y, z) {
    const v = game.vfx;
    groundMark(game, 'charge', x, z, 2.4, { life: 1.6, grow: 0.2, color: 0x4ab0ff });
    skyBolt(game, x, y, z, 1.35);
    v.plume(x, y + 0.2, z, { color: GALE, count: 16, ring: true, spread: 0.8, out: 3, up: 0.7, size: 0.8, grow: 2.6, life: 1.4, alpha: 0.4, lift: 0.4, drag: 1.8, curl: 0.8 });
    const at = [0.35, 0.65, 0.95].map((t) => [t, R(0, TAU)]);
    for (const [t, a] of at) later(game, t, () => v.bolt({ x: x + Math.cos(a) * 1.3, y: y + 3.2, z: z + Math.sin(a) * 1.3 }, { x, y: y + 0.9, z }, { seg: 9, width: 0.14, jag: 0.4, life: 0.2, branches: 2, color: 0xc5ecff }));
  },
};

export const LEAVE = {
  magma(game, x, y, z) {
    fireBurst(game, x, y + 0.9, z, 1.2);
    game.vfx.debris(x, y + 1, z, { color: STONE, count: 14, speed: 3, up: 3, size: [0.1, 0.3], spread: 0.6, dust: 0x6a5a50 });
  },
  frost(game, x, y, z) {
    iceBurst(game, x, y + 1.1, z, 1.6);
  },
  storm(game, x, y, z) {
    voltBurst(game, x, y + 1.2, z, 1.4);
    game.vfx.plume(x, y + 1, z, { color: GALE, count: 14, spread: 0.6, out: 1.8, up: 1.2, size: 0.8, grow: 2.8, life: 1.5, alpha: 0.4, lift: 0.7, drag: 1.4, curl: 0.8 });
  },
};

/* ------------------------------------------------------------------ */
/* What hangs about each of them                                        */
/* ------------------------------------------------------------------ */

const at = new THREE.Vector3();
const at2 = new THREE.Vector3();

/** Embers, rime and stray lightning, on World 1's clock. ev(name, rate) gives the elemental's own events. */
export const AMBIENT = {
  magma(game, e, ev) {
    const v = game.vfx;
    elementalPoint(e.model, 'torso', 0, 65, 14, at);
    v.glowNow(at.x, at.y, at.z, 0xff7a1e, 2 + e.heatK, 0.5 + e.heatK * 0.4);
    D.each(ev('vent', 16 + e.heatK * 22), () => {
      const s = R(0, 1) < 0.5 ? [-13, 98, -15] : [12, 104, -17];
      elementalPoint(e.model, 'torso', ...s, at);
      v.spark(at.x + R(-0.08, 0.08), at.y, at.z + R(-0.08, 0.08), R(-0.4, 0.4), R(1, 2.2), R(-0.4, 0.4), D.pick(HOT), R(0.04, 0.08), R(0.6, 1.2), -1, 0.6);
    });
    D.each(ev('smoke', 5), () => {
      elementalPoint(e.model, 'torso', 12, 106, -17, at);
      v.puff(at.x, at.y, at.z, R(-0.15, 0.15), 0.9, R(-0.15, 0.15), D.pick(SMOKE), 0.24, 1.5, { grow: 3, alpha: 0.34, lift: 0.7, hot: 0.2 });
    });
    D.each(ev('drip', 4 + e.heatK * 6), () => {
      elementalPoint(e.model, R(0, 1) < 0.5 ? 'fistL' : 'fistR', 0, 14, 16, at);
      v.spark(at.x, at.y, at.z, R(-0.2, 0.2), 0, R(-0.2, 0.2), 0xff8a1e, 0.09, 0.7, 9, 0);
    });
  },
  frost(game, e, ev) {
    const v = game.vfx;
    elementalPoint(e.model, 'torso', 0, 77, 16, at);
    v.glowNow(at.x, at.y, at.z, 0x6fc8ff, 1.7 + e.heatK, 0.45);
    D.each(ev('mist', 7), () => v.puff(e.x + R(-0.45, 0.45), e.y + 0.18, e.z + R(-0.45, 0.45), R(-0.3, 0.3), 0.05, R(-0.3, 0.3), D.pick(MIST), 0.34, 1.5, { grow: 2.6, alpha: 0.24, lift: -0.02 }));
    D.each(ev('flake', 13), () => {
      const a = R(0, TAU);
      const d = R(0.3, 0.95);
      v.spark(e.x + Math.cos(a) * d, e.y + R(0.6, 2.4), e.z + Math.sin(a) * d, -Math.sin(a) * 0.5, -0.35, Math.cos(a) * 0.5, D.pick(COLD), R(0.03, 0.06), R(0.8, 1.4), 0.2, 0.4);
    });
  },
  storm(game, e, ev) {
    const v = game.vfx;
    elementalPoint(e.model, 'torso', 0, 77, 14, at);
    v.glowNow(at.x, at.y, at.z, 0x4ab8ff, 1.9 + e.heatK, 0.5);
    D.each(ev('arc', 5 + e.heatK * 8), () => {
      const k = R(0, 1);
      if (k < 0.45) {
        elementalPoint(e.model, 'handL', 39, 30, 16, at);
        elementalPoint(e.model, 'handR', -39, 30, 16, at2);
        if (k < 0.25) elementalPoint(e.model, 'torso', 0, 77, 16, at2);
      } else {
        const a = R(0, TAU);
        elementalPoint(e.model, 'torso', Math.cos(a) * 24, R(60, 100), Math.sin(a) * 13, at);
        if (k < 0.8) at2.set(at.x + Math.cos(a) * R(0.3, 0.6), at.y + R(-0.4, 0.5), at.z + Math.sin(a) * R(0.3, 0.6));
        else at2.set(e.x + Math.cos(a) * R(0.4, 0.9), e.y + 0.05, e.z + Math.sin(a) * R(0.4, 0.9));
      }
      v.bolt({ x: at.x, y: at.y, z: at.z }, { x: at2.x, y: at2.y, z: at2.z }, { seg: 6, width: 0.05, jag: 0.16, life: 0.13, branches: 1, color: 0xb5ecff });
    });
    D.each(ev('gust', 9), () => {
      const a = R(0, TAU);
      v.puff(e.x + Math.cos(a) * 0.55, e.y + 0.15, e.z + Math.sin(a) * 0.55, -Math.sin(a) * 1.6, 0.2, Math.cos(a) * 1.6, D.pick(GALE), 0.24, 0.8, { grow: 2.4, alpha: 0.26, lift: 0.3, curl: 0.9 });
    });
  },
};

export { spotKey, MIST, SHARDS, STONE, GALE, SMOKE };
