import * as THREE from 'three';

/**
 * Leaves out of the sun's shadow map whatever throws no shadow on this screen.
 *
 * three.js draws every caster in the box round the hunter that the shadow map covers, most of it behind the camera or
 * beside the picture. A shadow lies along the sun's rays, so a caster matters only if it, moved along them until it is
 * under the lowest ground there is, passes through what the camera sees. This only ever drops a caster whose shadow is
 * surely out of the picture: the picture is the same with and without it.
 */

/** Lower than any ground, water bed or floor of the open world. No shadow of the open world falls below it. */
export const OPEN_GROUND_LOW = -16;

/** Room to spare round a caster (metres), for the soft edge of its shadow. */
const SPARE = 0.5;

const at = new THREE.Vector3();
const to = new THREE.Vector3();
const seen = new THREE.Matrix4();

/** The shadow camera's own frustum, which also asks whether a shadow can reach the picture. */
export class ShadowReach extends THREE.Frustum {
  constructor() {
    super();
    this.view = new THREE.Frustum();
    this.ray = new THREE.Vector3(0, -1, 0);
    /** How fast a shadow nears each side of the view as it runs along the ray. */
    this.toward = [0, 0, 0, 0, 0, 0];
    this.far = 0;
    /** Height under which nothing is drawn, or -Infinity where that is not known. */
    this.floor = -Infinity;
  }

  /** The camera the picture is taken with, and the light. */
  look(camera, light) {
    seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(seen, camera.coordinateSystem, camera.reversedDepth);
    this.ray.subVectors(to.setFromMatrixPosition(light.target.matrixWorld), at.setFromMatrixPosition(light.matrixWorld)).normalize();
    this.far = light.shadow.camera.far;
    for (let i = 0; i < 6; i++) this.toward[i] = this.view.planes[i].normal.dot(this.ray);
  }

  /** Can the shadow of this ball fall in the picture? */
  reaches({ center, radius }) {
    let run = this.far;
    if (this.ray.y < 0) run = Math.min(run, Math.max(0, (center.y + radius - this.floor) / -this.ray.y));
    for (let i = 0; i < 6; i++) {
      // The nearest the ball comes to this side of the view, at one end of its run or the other.
      const near = this.view.planes[i].distanceToPoint(center) + Math.max(0, this.toward[i] * run);
      if (near < -radius - SPARE) return false;
    }
    return true;
  }

  intersectsSphere(sphere) {
    return super.intersectsSphere(sphere) && this.reaches(sphere);
  }
}

/** Give a sun this frustum. three.js hands the camera of each picture to `updateMatrices` before it asks for casters. */
export function reachOf(light) {
  const shadow = light.shadow;
  const reach = new ShadowReach();
  shadow._frustum = reach;
  const update = shadow.updateMatrices;
  shadow.updateMatrices = function (l, camera) {
    update.call(this, l, camera);
    reach.look(camera, l);
  };
  return reach;
}
