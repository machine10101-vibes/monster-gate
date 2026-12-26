import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { seededRng, wrapNear } from './ambientClock.js';
import { fleckMap } from './flecks.js';

/**
 * Drifting ash flakes and rising embers round the camera inside the volcanic wasteland.
 *
 * As with the snow (snowfall.js), each flake is fixed in the world and moves by its seed and World 1's clock, so every
 * hunter in the wasteland sees the same ash fall and the same embers rise in the same places.
 */
export class Ashfall {
  constructor(scene, count = 1100) {
    this.count = count;
    this.box = { x: 20, y: 10, z: 20 };
    this.pos = new Float32Array(count * 3);
    this.seed = new Float32Array(count);
    this.kind = new Uint8Array(count);
    this.world = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const rng = seededRng(0xa54, count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = rng() * this.box.x * 2;
      this.pos[i * 3 + 1] = rng() * this.box.y * 2;
      this.pos[i * 3 + 2] = rng() * this.box.z * 2;
      this.seed[i] = rng() * 10;
      const ember = i % 4 === 0;
      this.kind[i] = ember ? 1 : 0;
      const c = ember ? new THREE.Color(0xff8a2a) : new THREE.Color(0x9a9aa2);
      col.set([c.r, c.g, c.b], i * 3);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.world, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mat = new THREE.PointsMaterial({ map: fleckMap('ash'), size: 0.3, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    this.points.visible = false;
    scene.add(this.points);
  }

  /** Flake (or ember) i at world time T, placed in the box round (cx, cy, cz). Writes into out at o. */
  place(i, T, cx, cy, cz, out, o) {
    const s = this.seed[i];
    const b = i * 3;
    const ember = this.kind[i] === 1;
    const x = this.pos[b] + 0.8 * T - (0.5 / 0.7) * Math.cos(0.7 * T + s);
    const y = this.pos[b + 1] + T * (ember ? 0.9 + (s % 1) * 1.4 : -(0.55 + (s % 1) * 0.7));
    const z = this.pos[b + 2] + 0.25 * T + (0.4 / 0.6) * Math.sin(0.6 * T + s);
    out[o] = wrapNear(x, cx, this.box.x);
    out[o + 1] = wrapNear(y, cy, this.box.y);
    out[o + 2] = wrapNear(z, cz, this.box.z);
  }

  update(dt, t, cam, amount, T = worldSeconds()) {
    const on = amount > 0.02;
    this.points.visible = on;
    if (!on) return;
    this.mat.opacity = Math.min(0.85, amount);
    const n = Math.floor(this.count * Math.min(1, 0.25 + amount * 0.75));
    this.geo.setDrawRange(0, n);
    for (let i = 0; i < n; i++) this.place(i, T, cam.x, cam.y, cam.z, this.world, i * 3);
    this.geo.attributes.position.needsUpdate = true;
  }
}
