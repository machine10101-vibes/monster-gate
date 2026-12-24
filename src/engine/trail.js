import * as THREE from 'three';

const MAX = 18;
/** Points drawn between two samples: the blade's path is a curve, not a row of straight edges, at any frame rate. */
const SUB = 4;
const ROWS = (MAX - 1) * SUB + 1;
/** A weapon base that moves farther than this between two samples has jumped (a waygate, a respawn, a figure
 * dropped back in): the ribbon starts afresh instead of stretching a streak across the map. */
const JUMP = 3;

/** The curve through p1 and p2 at u, bent by their neighbours (Catmull-Rom). */
const bend = (p0, p1, p2, p3, u) => {
  const uu = u * u;
  return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * uu + (3 * p1 - p0 - 3 * p2 + p3) * uu * u);
};

/**
 * The air a weapon edge cuts: a curved ribbon from the edge's base to its tip, a bright line at the tip, combed with
 * fine streaks that fray as it fades. It covers a little of what is behind it, so it reads by day as well as by night.
 */
export class WeaponTrail {
  constructor(scene) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(ROWS * 2 * 3);
    this.alpha = new Float32Array(ROWS * 2);
    this.uvx = new Float32Array(ROWS * 2);
    this.old = new Float32Array(ROWS * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aEdge', new THREE.BufferAttribute(this.uvx, 1));
    geo.setAttribute('aOld', new THREE.BufferAttribute(this.old, 1));
    const idx = [];
    for (let i = 0; i < ROWS - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      this.uvx[a + 1] = 1;
    }
    this.uvx[(ROWS - 1) * 2 + 1] = 1;
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      premultipliedAlpha: true,
      uniforms: { uCol: { value: new THREE.Color(0xfff2c0) }, uHot: { value: new THREE.Color(0xffffff) }, uRake: { value: 0 } },
      vertexShader: `attribute float aAlpha; attribute float aEdge; attribute float aOld; varying float vA; varying float vE; varying float vO;
        void main(){ vA = aAlpha; vE = aEdge; vO = aOld; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform vec3 uHot; uniform float uRake; varying float vA; varying float vE; varying float vO;
        void main(){
          if (uRake > 0.5) {
            // Claws: a stroke for each, thinning to nothing behind it.
            float lane = abs(fract(vE * uRake) - 0.5) * 2.0;
            float w = 0.62 * (1.0 - vO * 0.8);
            float cut = 1.0 - smoothstep(w * 0.45, w, lane);
            float heart = 1.0 - smoothstep(0.0, w * 0.4, lane);
            float r = cut * vA * (1.0 - vO * 0.4);
            if (r < 0.01) discard;
            gl_FragColor = vec4(mix(uCol, uHot, heart * (1.0 - vO)) * r * 1.2, r * 0.7);
            return;
          }
          float comb = 0.5 + 0.22 * sin(vE * 23.0 + 1.3) + 0.16 * sin(vE * 47.0 + vO * 4.0) + 0.12 * sin(vE * 9.0 - 2.0);
          float fray = smoothstep(vO * 1.2 - 0.55, vO * 1.2 + 0.2, comb + vE * 0.25);
          float body = vE * vE * (0.62 + 0.38 * comb) * fray;
          float line = smoothstep(0.86, 0.97, vE) * (1.0 - smoothstep(0.985, 1.0, vE));
          float front = 1.0 - smoothstep(0.0, 0.22, vO);
          float a = clamp(body * 0.75 + line * (1.0 - vO * 0.6) + front * vE * 0.35, 0.0, 1.0) * vA;
          vec3 col = mix(uCol, uHot, clamp(line + front * 0.6 * vE, 0.0, 1.0));
          gl_FragColor = vec4(col * a * 1.15, a * 0.62);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    this.scene = scene;
    scene.add(this.mesh);
    this.samples = [];
    this.life = 0.2;
    /** The ribbon of a second blade in the other hand, made the first time one is swung. */
    this.pair = null;
  }

  twin() {
    return (this.pair ||= new WeaponTrail(this.scene));
  }

  /** `rake`: how many claws cut it, from the base point to the tip point; 0 for one edge. */
  setStyle(color, life = 0.2, hot = 0xffffff, rake = 0) {
    this.mat.uniforms.uCol.value.set(color);
    this.mat.uniforms.uHot.value.set(hot);
    this.mat.uniforms.uRake.value = rake;
    this.life = life;
  }

  /** The edge where it is now; power (0..1) is how strongly this stretch of the path shows. */
  add(base, tip, power = 1) {
    const s = this.samples;
    if (s.length && s[0].b.distanceTo(base) > JUMP) s.length = 0;
    if (s.length >= MAX) s.pop();
    s.unshift({ b: base.clone(), t: tip.clone(), age: 0, power });
  }

  update(dt) {
    this.pair?.update(dt);
    const s = this.samples;
    for (const k of s) k.age += dt;
    while (s.length && s[s.length - 1].age > this.life) s.pop();
    if (s.length < 2) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const p1 = s[i];
      const p2 = s[Math.min(s.length - 1, i + 1)];
      const p0 = s[Math.max(0, i - 1)];
      const p3 = s[Math.min(s.length - 1, i + 2)];
      const steps = i === s.length - 1 ? 1 : SUB;
      for (let j = 0; j < steps; j++) {
        const u = j / SUB;
        const at = n * 6;
        for (let c = 0; c < 3; c++) {
          const ax = c === 0 ? 'x' : c === 1 ? 'y' : 'z';
          this.pos[at + c] = bend(p0.b[ax], p1.b[ax], p2.b[ax], p3.b[ax], u);
          this.pos[at + 3 + c] = bend(p0.t[ax], p1.t[ax], p2.t[ax], p3.t[ax], u);
        }
        const old = Math.min(1, (p1.age + (p2.age - p1.age) * u) / this.life);
        const a = (1 - old) * (p1.power + (p2.power - p1.power) * u);
        this.alpha[n * 2] = a;
        this.alpha[n * 2 + 1] = a;
        this.old[n * 2] = old;
        this.old[n * 2 + 1] = old;
        n++;
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
    g.attributes.aOld.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 6);
  }

  clear() {
    this.pair?.clear();
    this.samples.length = 0;
    this.mesh.visible = false;
  }

  /** Take the ribbon out of the scene for good (another hunter's figure leaving this screen). Without this a
   * ribbon caught mid-swing stays drawn where it was, frozen, since nothing updates it any more. */
  dispose() {
    this.clear();
    this.pair?.dispose();
    this.scene?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
