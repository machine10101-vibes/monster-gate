// The circle of power each class draws on the ground as it casts: a warrior's cracked ring of blades, a paladin's sun
// and cross, a mage's rune circle, a ranger's hunting compass and a rogue's turning crescents. One shader draws them
// all, laid over the lie of the land. Every line comes from the shape itself, so it is the same on every screen.
import * as THREE from 'three';

export const SIGILS = { warrior: 0, paladin: 1, mage: 2, ranger: 3, rogue: 4 };
const POOL = 8;
const GRID = 10;

const VERT = `varying vec2 q; void main(){ q = (uv - 0.5) * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
  uniform vec3 uCol; uniform vec3 uHot; uniform float uA; uniform float uDraw; uniform float uTurn; uniform float uTime; uniform int uKind;
  varying vec2 q;
  const float TAU = 6.2831853;
  float hash(vec2 p){ vec3 a = fract(p.xyx * vec3(.1031, .103, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + 1.0), f.x), f.y); }
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  // A drawn line: solid at distance 0, soft over one pixel, with a glow round it.
  float ink(float d, float w){ float px = max(fwidth(d), 0.002); return 1.0 - smoothstep(w - px, w + px, abs(d)); }
  float glow(float d, float w){ return exp(-abs(d) / w); }
  float ring(float r, float at, float w){ return ink(r - at, w) + glow(r - at, w * 3.0) * 0.35; }
  // Distance to the line from a to b.
  float seg(vec2 p, vec2 a, vec2 b){ vec2 e = b - a, w = p - a; return length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)); }
  // p folded into one of n equal wedges, its middle along +y.
  vec2 wedge(vec2 p, float n){ float a = atan(p.x, p.y), s = TAU / n; a = mod(a + s * 0.5, s) - s * 0.5; return length(p) * vec2(sin(a), cos(a)); }
  float cellOf(vec2 p, float n){ float s = TAU / n; return mod(floor((atan(p.x, p.y) + s * 0.5) / s), n); }
  float blade(vec2 w, float y0, float y1, float half_){ float k = clamp((w.y - y0) / (y1 - y0), 0.0, 1.0);
    float wide = half_ * min(k * 5.0, 1.0) * (1.0 - k * k); float px = max(fwidth(w.x), 0.002);
    return (1.0 - smoothstep(wide - px, wide + px, abs(w.x))) * step(y0, w.y) * step(w.y, y1); }
  float triangle(vec2 p, float r){ vec2 w = wedge(p, 3.0); return w.y - r * 0.5; }

  // How bright the mark is here (x) and how much of that is its hot heart (y).
  vec2 warrior(vec2 p, float r){
    vec2 o = rot(uTurn * 0.35) * p;
    float notch = smoothstep(0.02, 0.05, abs(wedge(o, 6.0).x));
    float a = ring(r + (noise(p * 9.0) - 0.5) * 0.025, 0.74, 0.03) * notch + ring(r, 0.6, 0.008);
    vec2 w = wedge(o, 6.0);
    float sword = blade(w, 0.62, 1.0, 0.055);
    float fuller = sword * (1.0 - smoothstep(0.004, 0.012, abs(w.x)));
    float hilt = ink(seg(w, vec2(-0.075, 0.64), vec2(0.075, 0.64)), 0.012);
    // Cracks split the ground inside, lit from below.
    float crack = 1.0 - smoothstep(0.0, 0.05, abs(noise(p * 4.0 + 3.0) - 0.5) + 0.03 * noise(p * 17.0));
    crack *= (1.0 - smoothstep(0.2, 0.62, r)) * (0.65 + 0.35 * sin(uTime * 9.0 + r * 12.0));
    return vec2(a + sword * 0.8 + hilt + crack * 0.8, fuller + crack * 0.7 + a * 0.3);
  }
  vec2 paladin(vec2 p, float r){
    vec2 o = rot(uTurn * 0.25) * p;
    float cell = cellOf(o, 16.0);
    vec2 w = wedge(o, 16.0);
    float long_ = mod(cell, 2.0);
    float ray = blade(w, 0.64, mix(0.84, 1.0, 1.0 - long_), mix(0.022, 0.05, 1.0 - long_));
    float a = ring(r, 0.6, 0.016) + ring(r, 0.53, 0.006);
    // A cross with flared arms.
    vec2 c = wedge(p, 4.0);
    float arm = step(c.y, 0.47) * (1.0 - smoothstep(0.0, 0.012, abs(c.x) - (0.022 + 0.1 * c.y * c.y * 2.2)));
    float bead = ink(length(wedge(rot(TAU / 8.0) * p, 4.0) - vec2(0.0, 0.33)), 0.035);
    float heart = exp(-r * 9.0);
    return vec2(a + ray + arm * 0.75 + bead * 0.8 + heart, arm * 0.7 + heart + ray * 0.4);
  }
  vec2 mage(vec2 p, float r){
    vec2 o = rot(uTurn * 0.5) * p;
    float a = ring(r, 0.96, 0.011) + ring(r, 0.76, 0.007) + ring(r, 0.36, 0.008);
    // Runes standing in the band: three strokes each, chosen by the rune's own place.
    float cell = cellOf(o, 14.0);
    vec2 w = wedge(o, 14.0) - vec2(0.0, 0.86);
    float h1 = hash(vec2(cell, 1.0)), h2 = hash(vec2(cell, 2.0)), h3 = hash(vec2(cell, 3.0));
    float rune = ink(seg(w, vec2(-0.05 + 0.05 * step(0.5, h1), -0.06), vec2(-0.05 + 0.05 * step(0.5, h1), 0.06)), 0.008);
    rune += ink(seg(w, vec2(-0.05, 0.06 * (h2 * 2.0 - 1.0)), vec2(0.05, 0.06 * (h3 * 2.0 - 1.0))), 0.008);
    rune += ink(seg(w, vec2(0.05, -0.06 * h3), vec2(0.05 * (h1 - 0.5), 0.06)), 0.008) * step(0.35, h2);
    rune = min(rune, 1.0) * (0.6 + 0.4 * sin(uTime * 7.0 + cell * 2.1));
    // Two crossed triangles turning against the band.
    vec2 t = rot(-uTurn * 0.7) * p;
    float star = min(ink(triangle(t, 0.74), 0.009) + ink(triangle(-t, 0.74), 0.009), 1.0) * step(r, 0.75);
    vec2 d = rot(uTurn) * p;
    float dots = ink(length(wedge(d, 6.0) - vec2(0.0, 0.55)), 0.028);
    float eye = exp(-r * 8.0);
    return vec2(a + rune + star * 0.85 + dots + eye, rune * 0.6 + dots + eye);
  }
  vec2 ranger(vec2 p, float r){
    vec2 o = rot(uTurn * 0.2) * p;
    float tick = ink(wedge(o, 36.0).x, 0.006) * step(0.84, r) * step(r, 0.91);
    float a = ring(r, 0.92, 0.008) + ring(r, 0.5, 0.01) + tick * 0.7;
    // Four arrowheads to the quarters, a leaf between each pair.
    vec2 w = wedge(o, 4.0);
    float head = blade(vec2(w.x, w.y), 0.54, 1.0, 0.085);
    float vein = head * (1.0 - smoothstep(0.004, 0.012, abs(w.x)));
    vec2 l = wedge(rot(TAU / 8.0) * o, 4.0);
    float ly = clamp((l.y - 0.54) / 0.3, 0.0, 1.0);
    float lw = 0.075 * sin(3.14159 * ly);
    float leaf = (1.0 - smoothstep(0.0, 0.01, abs(l.x) - lw)) * step(0.54, l.y) * step(l.y, 0.84);
    float rib = leaf * (1.0 - smoothstep(0.004, 0.012, abs(l.x)));
    // Three claw marks across the middle.
    float claw = 0.0;
    for (int i = -1; i <= 1; i++) { vec2 c = rot(0.5) * p - vec2(float(i) * 0.13, 0.0); c.x += c.y * c.y * 0.35;
      float cw = 0.034 * (1.0 - smoothstep(0.1, 0.36, abs(c.y))); claw += 1.0 - smoothstep(0.0, 0.012, abs(c.x) - cw + 0.002); }
    claw *= step(r, 0.44);
    return vec2(a + head * 0.75 + leaf * 0.45 + rib * 0.6 + claw * 0.8, vein + rib * 0.5 + claw * 0.4);
  }
  vec2 rogue(vec2 p, float r){
    // Three crescents chasing each other round, with smoke dragged off their backs.
    vec2 o = rot(-uTurn * 0.9) * p;
    float m = 0.0, back = 0.0;
    for (int i = 0; i < 3; i++) { vec2 c = rot(TAU / 3.0 * float(i)) * o - vec2(0.0, 0.1);
      float outer = length(c) - 0.78, inner = length(c - vec2(0.13, 0.1)) - 0.74;
      float px = max(fwidth(outer), 0.002); float moon = (1.0 - smoothstep(-px, px, outer)) * smoothstep(-px, px, inner);
      m = max(m, moon * step(0.0, c.y + c.x * 0.2)); back = max(back, moon * exp(-abs(outer) * 40.0)); }
    float smoke = noise(rot(r * 3.0 - uTurn) * p * 5.0) * (1.0 - smoothstep(0.45, 1.0, r)) * smoothstep(0.1, 0.5, r);
    float broken = ring(r, 0.42, 0.008) * step(0.35, fract((atan(o.x, o.y) / TAU) * 5.0));
    float eye = blade(wedge(p, 4.0), 0.02, 0.32, 0.03);
    return vec2(m * 0.85 + broken + smoke * 0.35 + eye * 0.7, back + eye);
  }
  void main(){
    float r = length(q);
    if (r > 1.0) discard;
    vec2 m = uKind == 0 ? warrior(q, r) : uKind == 1 ? paladin(q, r) : uKind == 2 ? mage(q, r) : uKind == 3 ? ranger(q, r) : rogue(q, r);
    // It is drawn outward from the hunter's feet, the edge of the drawing bright as it runs.
    float drawn = 1.0 - smoothstep(uDraw - 0.12, uDraw, r);
    float edge = glow(r - uDraw, 0.05) * step(uDraw, 1.15) * 0.8;
    float floor_ = 0.12 * (1.0 - smoothstep(0.3, 1.0, r)) * drawn;
    float a = clamp(m.x * drawn + edge * (1.0 - smoothstep(0.9, 1.0, r)) + floor_, 0.0, 1.0) * uA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(mix(uCol, uHot, clamp(m.y + edge, 0.0, 1.0)) * a * 1.25, a * 0.45);
  }`;

/** The sigils alive at once, a small fixed pool like the rings. */
export class Sigils {
  constructor(scene, world) {
    this.world = world;
    this.pool = [];
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        uniforms: { uCol: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uA: { value: 0 }, uDraw: { value: 0 }, uTurn: { value: 0 }, uTime: { value: 0 }, uKind: { value: 0 } },
        vertexShader: VERT,
        fragmentShader: FRAG,
      });
      const geo = new THREE.PlaneGeometry(2, 2, GRID, GRID).rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.pool.push({ mesh, active: false, t: 0, life: 1 });
    }
  }

  /** o: kind (a class id), color, hot, r (radius), life, follow (where it should be, each frame), spin, gain, draw. */
  add(x, y, z, o = {}) {
    const s = this.pool.find((k) => !k.active) || this.pool.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    s.active = true;
    s.t = -(o.delay || 0);
    s.life = o.life ?? 0.8;
    s.r = o.r ?? 1.6;
    s.gain = o.gain ?? 1;
    s.spin = o.spin ?? 1.6;
    s.draw = o.draw ?? 0.22;
    s.follow = o.follow || null;
    s.fade = Math.min(0.9, o.fade ?? 0.45);
    const u = s.mesh.material.uniforms;
    u.uCol.value.set(o.color ?? 0xffffff);
    u.uHot.value.set(o.hot ?? 0xffffff);
    u.uKind.value = SIGILS[o.kind] ?? 0;
    u.uA.value = 0;
    s.mesh.scale.set(s.r, 1, s.r);
    this.lay(s, x, y, z);
    s.mesh.visible = false;
    return s;
  }

  /** Lay the mark over the ground at a spot (again only once it has moved a hand's breadth). */
  lay(s, x, y, z) {
    s.mesh.position.set(x, y, z);
    if (s.at && Math.hypot(s.at.x - x, s.at.z - z) < 0.12 && s.at.r === s.r && s.at.y === y) return;
    s.at = { x, y, z, r: s.r };
    const w = this.world?.();
    const pos = s.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const h = w?.heightAt ? w.heightAt(x + pos.getX(i) * s.r, z + pos.getZ(i) * s.r) + 0.06 - y : 0;
      // A ledge or a wall beside the hunter does not drag the mark up or down with it.
      pos.setY(i, Number.isFinite(h) ? Math.max(-0.45, Math.min(0.45, h)) : 0);
    }
    pos.needsUpdate = true;
  }

  update(dt) {
    for (const s of this.pool) {
      if (!s.active) continue;
      s.t += dt;
      if (s.t < 0) continue;
      const k = s.t / s.life;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      if (s.follow) {
        const p = s.follow();
        if (p) this.lay(s, p.x, p.y, p.z);
      }
      s.mesh.visible = true;
      const u = s.mesh.material.uniforms;
      const d = Math.min(1, s.t / s.draw);
      u.uDraw.value = 1.2 * (1 - (1 - d) * (1 - d));
      u.uTurn.value = s.t * s.spin + (1 - d) * (1 - d) * 1.2;
      u.uTime.value = s.t;
      u.uA.value = s.gain * (k > 1 - s.fade ? (1 - k) / s.fade : 1);
    }
  }

  clear() {
    for (const s of this.pool) {
      s.active = false;
      s.mesh.visible = false;
    }
  }
}

const ZONE = 14;
/** How far a zone's sheet reaches past its rim, for the glow outside it. */
const ZONE_OVER = 1.12;
const ZONE_FRAG = `
  uniform float uA; uniform float uTime; uniform float uSeed; uniform float uHoly;
  varying vec2 q;
  const float TAU = 6.2831853;
  float hash(vec2 p){ vec3 a = fract(p.xyx * vec3(.1031, .103, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + 1.0), f.x), f.y); }
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  vec2 wedge(vec2 p, float n){ float a = atan(p.x, p.y), s = TAU / n; a = mod(a + s * 0.5, s) - s * 0.5; return length(p) * vec2(sin(a), cos(a)); }
  float ink(float d, float w){ float px = max(fwidth(d), 0.002); return 1.0 - smoothstep(w - px, w + px, abs(d)); }
  void main(){
    vec2 p = q * ${ZONE_OVER.toFixed(2)};
    float r = length(p);
    float inside = 1.0 - smoothstep(0.97, 1.0, r);
    // Light (or slime) moving under the surface: two sheets of noise sliding over each other.
    float m1 = noise(p * 5.0 + vec2(uTime * 0.35, uSeed)), m2 = noise(p * 5.0 - vec2(uSeed, uTime * 0.3) + 7.0);
    float web = 1.0 - smoothstep(0.0, 0.16, abs(m1 - m2));
    float beat = 0.5 + 0.5 * sin(uTime * 3.0);
    float a; vec3 col;
    if (uHoly > 0.5) {
      vec2 o = rot(uTime * 0.12) * p;
      vec2 ray = wedge(o, 12.0);
      float rays = (1.0 - smoothstep(0.0, 0.1 * r, abs(ray.x))) * smoothstep(0.3, 0.55, r) * (1.0 - smoothstep(0.7, 0.93, r));
      vec2 c = wedge(p, 4.0);
      float cross_ = step(c.y, 0.3) * (1.0 - smoothstep(0.0, 0.012, abs(c.x) - (0.018 + 0.55 * c.y * c.y)));
      float rim = ink(r - 0.975, 0.022) + ink(r - 0.9, 0.007) + ink(r - 0.34, 0.008);
      float bead = ink(length(wedge(o, 24.0) - vec2(0.0, 0.937)), 0.011);
      float line = min(rim + bead + cross_ * 0.8, 1.0);
      a = (0.13 + web * 0.2 * (0.6 + 0.4 * beat) + rays * 0.2) * inside + line * 0.85 + exp(-abs(r - 0.975) * 26.0) * 0.4;
      col = mix(vec3(1.0, 0.66, 0.16), vec3(1.0, 0.95, 0.72), clamp(line + web * 0.35, 0.0, 1.0));
    } else {
      // A pool: its edge creeps, blisters swell and break in it.
      float edge = 0.95 + (noise(p * 6.0 + uTime * 0.25) - 0.5) * 0.09;
      float pool = 1.0 - smoothstep(edge - 0.03, edge, r);
      float rim = exp(-abs(r - edge) * 34.0);
      float blister = 0.0;
      for (int i = 0; i < 7; i++) { float n = float(i) + uSeed; float life = fract(uTime * 0.55 + hash(vec2(n, 2.0)));
        float turn = floor(uTime * 0.55 + hash(vec2(n, 2.0))); float ang = hash(vec2(n, turn)) * TAU, d = sqrt(hash(vec2(turn, n + 4.0))) * 0.8;
        float b = length(p - d * vec2(cos(ang), sin(ang))), w = 0.015 + 0.075 * life;
        blister += (ink(b - w, 0.008) + (1.0 - smoothstep(0.0, w, b)) * 0.3) * (1.0 - life) * smoothstep(0.0, 0.15, life); }
      a = (0.3 + 0.3 * m1 + web * 0.22) * pool + rim * (0.6 + 0.2 * beat) + blister * 0.7 * pool;
      col = mix(mix(vec3(0.06, 0.2, 0.05), vec3(0.24, 0.62, 0.14), m1 + web * 0.3), vec3(0.68, 1.0, 0.36), clamp(rim * 0.8 + blister * 0.8, 0.0, 1.0));
    }
    a = clamp(a, 0.0, 1.0) * uA * (1.0 - smoothstep(1.0, ${ZONE_OVER.toFixed(2)}, r));
    if (a < 0.004) discard;
    gl_FragColor = vec4(col * a * 1.1, a * mix(0.85, 0.5, uHoly));
  }`;

/**
 * The ground of a lasting zone, laid over the lie of the land: Consecration's sunlit floor with its cross and rays, or
 * a toxic pool with a creeping edge and blisters. The bright rim stands where the zone's reach ends. `lay(x, z)` puts
 * it down somewhere else, `tick(dt, left, now)` moves it on World 1's
 * clock, so its light and its blisters are the same on every screen, thinning out over the last moment it has left.
 */
export function zoneGround(world, holy, x, z, r) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uA: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.floor(Math.abs(x * 0.37 + z * 0.13)) % 50 }, uHoly: { value: holy ? 1 : 0 } },
    vertexShader: VERT,
    fragmentShader: ZONE_FRAG,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, ZONE, ZONE).rotateX(-Math.PI / 2), mat);
  const size = r * ZONE_OVER;
  mesh.scale.set(size, 1, size);
  mesh.renderOrder = 4;
  mesh.userData.lay = (nx, nz) => {
    const y = world.heightAt(nx, nz);
    mesh.position.set(nx, y, nz);
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const h = world.heightAt(nx + pos.getX(i) * size, nz + pos.getZ(i) * size) + 0.07 - y;
      pos.setY(i, Number.isFinite(h) ? Math.max(-1.2, Math.min(1.2, h)) : 0.07);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  };
  let age = 0;
  mesh.userData.tick = (dt, left, now) => {
    const u = mat.uniforms;
    age += dt;
    u.uTime.value = now % 600;
    u.uA.value = Math.min(1, age * 4) * Math.max(0, Math.min(1, left * 2));
  };
  mesh.userData.lay(x, z);
  return mesh;
}
