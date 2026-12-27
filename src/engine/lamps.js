import * as THREE from 'three';

/**
 * The world's lamps: gate lights, torches, campfires, spell flashes.
 *
 * Every lit surface works through every point light there is, on every pixel, near or not, and every lit material is
 * made anew when their number changes. So before each picture only the lamps that can light something in it are left
 * on, and dark ones make up a number that stays the same. A lamp gives exactly nothing past its reach, so the picture
 * is the same without those that are too far away.
 */

/** How many lamps the materials are made for. More near one another than this, and it grows by STEP and stays so. */
export const LAMPS = 8;
const STEP = 4;

const made = new Set();
const ball = new THREE.Sphere();
const hold = (thing) => (typeof WeakRef === 'function' ? new WeakRef(thing) : { deref: () => thing });

/** A point light of the world. Make them all here, or the number of lights changes and everything lit stutters. */
export function lamp(color, intensity, distance, decay) {
  const light = new THREE.PointLight(color, intensity, distance, decay);
  made.add(hold(light));
  return light;
}

/** Is it in this scene, with everything it hangs under shown? */
function stands(obj, scene) {
  for (let o = obj; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === scene) return true;
  }
  return false;
}

export class Lamps {
  constructor() {
    this.room = LAMPS;
    this.dark = [];
  }

  /** Before each picture of `scene`: `view` is the camera's frustum. */
  follow(scene, view) {
    let lit = 0;
    for (const ref of made) {
      const light = ref.deref();
      if (!light) {
        made.delete(ref);
        continue;
      }
      if (!stands(light, scene)) continue;
      ball.center.setFromMatrixPosition(light.matrixWorld);
      ball.radius = light.distance;
      // A reach of 0 means no end to it.
      const on = light.intensity > 0 && (!light.distance || view.intersectsSphere(ball));
      if (on) {
        light.layers.enable(0);
        lit++;
      } else light.layers.disable(0);
    }
    while (this.room < lit) this.room += STEP;
    const spare = this.room - lit;
    while (this.dark.length < spare) {
      const light = new THREE.PointLight(0x000000, 0, 1);
      light.name = 'dark-lamp';
      this.dark.push(light);
    }
    this.dark.forEach((light, i) => {
      if (light.parent !== scene) scene.add(light);
      if (i < spare) light.layers.enable(0);
      else light.layers.disable(0);
    });
  }
}
