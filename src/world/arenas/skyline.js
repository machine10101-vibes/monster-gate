import * as THREE from 'three';
import { pixels } from './paint.js';
import { SKYLINE, skylineCoat } from './skylinePaint.js';

/** The horizon round a coliseum (skylinePaint.js) as the sky's shader takes it, `per` pixels to its measure. */
export function lineOf(bytes, per) {
  const t = pixels(bytes, SKYLINE.w * per, SKYLINE.h * per);
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}
/** How finely the worker paints it. */
export const LINE_FINE = 2;
export const paintSkyline = (id, low) => lineOf(skylineCoat({ id, low }), 1);
