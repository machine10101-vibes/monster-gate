import * as THREE from 'three';
import { worldSeconds } from './worldClock.js';
import { seededRng, wrapNear } from './ambientClock.js';
import { fleckMap } from './flecks.js';

/**
 * Drifting snow round the hunter. Opacity and density follow how deep into the Arctic the hunter is.
 *
 * Each flake is fixed in the world, not on the screen: where it is follows from its own seed and World 1's clock
 * (src/world/ambientClock.js), repeated every box-width across the land. Two hunters side by side see the same
 * flakes fall in the same places.
 */
export class Snowfall {
  constructor(scene, count = 1700) {
    this.count = count;
    this.box = { x: 20, y: 10, z: 20 };
    this.pos = new Float32Array(count * 3);
    this.seed = new Float32Array(count);
    const rng = seededRng(0x5e0f, count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = rng() * this.box.x * 2;
      this.pos[i * 3 + 1] = rng() * this.box.y * 2;
      this.pos[i * 3 + 2] = rng() * this.box.z * 2;
      this.seed[i] = rng() * 10;
    }
    this.world = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.world, 3));
    this.mat = new THREE.PointsMaterial({ color: 0xffffff, map: fleckMap('flake'), size: 0.4, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    this.points.visible = false;
    scene.add(this.points);
    this.wind = 0;
  }

  /** Flake i at world time T (seconds), placed in the box round (cx, cy, cz). Writes into out at o. */
  place(i, T, cx, cy, cz, out, o) {
    const s = this.seed[i];
    const b = i * 3;
    // The gust (0.6 + 0.4 sin 0.23t + 0.2 sin 0.61t) and each flake's own sway, run from the start of the clock.
    if (this.gustAt !== T) {
      this.gustAt = T;
      this.gust = 0.6 * T - (0.4 / 0.23) * Math.cos(0.23 * T) - (0.2 / 0.61) * Math.cos(0.61 * T);
    }
    const x = this.pos[b] + this.gust * 1.8 - (0.5 / 0.9) * Math.cos(0.9 * T + s);
    const y = this.pos[b + 1] - T * (1.5 + (s % 1) * 1.6);
    const z = this.pos[b + 2] + T * 0.4 + (0.45 / 0.7) * Math.sin(0.7 * T + s);
    out[o] = wrapNear(x, cx, this.box.x);
    out[o + 1] = wrapNear(y, cy, this.box.y);
    out[o + 2] = wrapNear(z, cz, this.box.z);
  }

  update(dt, t, cam, amount, T = worldSeconds()) {
    const on = amount > 0.02;
    this.points.visible = on;
    if (!on) return;
    this.mat.opacity = Math.min(0.9, amount);
    const n = Math.floor(this.count * Math.min(1, 0.25 + amount * 0.75));
    this.geo.setDrawRange(0, n);
    for (let i = 0; i < n; i++) this.place(i, T, cam.x, cam.y, cam.z, this.world, i * 3);
    this.geo.attributes.position.needsUpdate = true;
  }
}
