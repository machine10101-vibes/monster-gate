import * as THREE from 'three';
import { toonMaterial } from './materials.js';

/**
 * Solid things a blow brings up out of the floor, or sends flying down a line: spikes, hands, headstones, slabs of
 * amber, a storm of bats. Every kind is one small sculpture drawn as many times as it is needed in one draw call, made
 * the first time it is asked for. They come up fast, stand, and sink away again; a flying one goes where it is sent.
 */
const MAX = 72;
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export class Risers {
  constructor(scene) {
    this.scene = scene;
    this.kinds = new Map();
    this.mat = null;
    this.o = new THREE.Object3D();
  }

  kind(name, make) {
    let k = this.kinds.get(name);
    if (k) return k;
    this.mat ||= toonMaterial({ vertexColors: true });
    this.lamp ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const geo = make();
    k = { items: [], meshes: [] };
    for (const part of ['solid', 'glow']) {
      if (!geo[part]) continue;
      const mesh = new THREE.InstancedMesh(geo[part], part === 'solid' ? this.mat : this.lamp, MAX);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.count = 0;
      mesh.visible = false;
      this.scene.add(mesh);
      k.meshes.push(mesh);
    }
    this.kinds.set(name, k);
    return k;
  }

  /**
   * One of `name` at (x, y, z), `size` times as big as it was carved. `life` seconds, after `delay`; `yaw` and `tilt`
   * how it stands, leaning the way `lean` points; `deep` how far under the floor it starts. With `vel` it flies instead, turning by
   * `spin` and beating its wings `flap` times a second.
   */
  add(name, make, x, y, z, { size = 1, life = 1.2, delay = 0, yaw = 0, tilt = 0, lean = 0, deep = 2, vel = null, spin = 0, flap = 0, fall = 0 } = {}) {
    const { items } = this.kind(name, make);
    if (items.length >= MAX) items.shift();
    items.push({ x, y, z, size, life, t: -delay, yaw, tilt, lean, deep, vel, spin, flap, fall });
  }

  update(dt) {
    const { o } = this;
    for (const k of this.kinds.values()) {
      if (!k.items.length) {
        if (k.meshes[0]?.visible) for (const m of k.meshes) m.visible = false;
        continue;
      }
      let n = 0;
      for (let i = k.items.length - 1; i >= 0; i--) {
        const p = k.items[i];
        p.t += dt;
        if (p.t > p.life) {
          k.items.splice(i, 1);
          continue;
        }
        if (p.t < 0) continue;
        const left = p.life - p.t;
        if (p.vel) {
          const f = p.flap ? 0.45 + 0.55 * Math.abs(Math.sin(p.t * p.flap * Math.PI)) : 1;
          const s = p.size * Math.min(1, p.t * 9, left * 7);
          o.position.set(p.x + p.vel[0] * p.t, p.y + p.vel[1] * p.t - p.fall * p.t * p.t + (p.flap ? Math.sin(p.t * p.flap * 3 + p.yaw * 9) * 0.25 : 0), p.z + p.vel[2] * p.t);
          o.rotation.set(p.tilt, p.yaw + p.spin * p.t, 0, 'YXZ');
          o.scale.set(s * f, s, s);
        } else {
          const up = p.t < 0.16 ? back(p.t / 0.16) : left < 0.3 ? left / 0.3 : 1;
          o.position.set(p.x, p.y - p.deep * p.size * (1 - up), p.z);
          o.rotation.set(Math.cos(p.lean - p.yaw) * p.tilt, p.yaw, -Math.sin(p.lean - p.yaw) * p.tilt, 'YXZ');
          const wide = p.t < 0.16 ? 0.6 + 0.4 * (p.t / 0.16) : 1;
          o.scale.set(p.size * wide, p.size, p.size * wide);
        }
        o.updateMatrix();
        for (const m of k.meshes) m.setMatrixAt(n, o.matrix);
        n++;
      }
      for (const m of k.meshes) {
        m.count = n;
        m.visible = n > 0;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }

  clear() {
    for (const k of this.kinds.values()) k.items.length = 0;
  }
}
