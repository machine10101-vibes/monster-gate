import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';

/**
 * Walls that step aside for the camera. The follow camera stands behind and above the hunter, so in a tall hall the
 * wall or the archway just walked through would fill the screen. Stone between the two is cut down to waist height,
 * rising again toward the camera, and the cut is closed with a flat section, as in a doll's house. Only this screen's
 * picture changes: colliders and the floor plan are untouched, and nothing is cut on the far side of the hunter.
 *
 *   const cut = makeCutaway(floorY);
 *   mesh.material = cut.wrap(material);            the same material, cut away
 *   group.add(cut.section(cells, colorOf));        the flat top of the cut
 *   cut.aim(hunterPos, cameraPos, dt);             every frame
 */

/** How much of a wall is left standing in front of the hunter (metres above the floor). */
export const CUT_HEIGHT = 1.5;

/**
 * The height above the floor at which stone is cut, `along` metres from the hunter toward the camera and `side` metres
 * to either side of that line. `slope` is how steeply the camera looks down. The same sum as `cutHeight` in the shader.
 */
export const cutHeight = (along, side, slope) => (along <= 0.4 ? Infinity : CUT_HEIGHT + Math.max(0, along - 3) * slope * 0.8 + Math.max(0, Math.abs(side) - 9) * 1.2);

const GLSL = `
uniform vec4 uCutAt;
uniform vec3 uCutTo;
float cutAlong(vec2 p) { return dot(p - uCutAt.xy, uCutTo.xy); }
float cutHeight(vec2 p) {
  vec2 d = p - uCutAt.xy;
  return ${CUT_HEIGHT.toFixed(2)} + max(0.0, dot(d, uCutTo.xy) - 3.0) * uCutTo.z * 0.8 + max(0.0, abs(d.x * uCutTo.y - d.y * uCutTo.x) - 9.0) * 1.2;
}
float cutGrain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }`;

export function makeCutaway(floorY) {
  // xy: the hunter, z: the floor, w: how far the cut is open. To: the way to the camera and the slope of its look.
  const at = { value: new THREE.Vector4(0, 0, floorY, 0) };
  const to = { value: new THREE.Vector3(0, 1, 1) };
  const made = new Map();

  const patch = (shader, vertexSwap, fragment) => {
    shader.uniforms.uCutAt = at;
    shader.uniforms.uCutTo = to;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vCut;\n${GLSL.replace(/float cutGrain.*$/m, '')}`);
    for (const [a, b] of vertexSwap) shader.vertexShader = shader.vertexShader.replace(a, b);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCut;\n${GLSL}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fragment}`);
  };
  const PLACE = ['#include <fog_vertex>', `#include <fog_vertex>
vec4 cutWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cutWorld = instanceMatrix * cutWorld;
#endif
vCut = (modelMatrix * cutWorld).xyz;`];

  return {
    /** The same material with the cut in it. One copy per material, shared by everything wrapped here. */
    wrap(material) {
      if (made.has(material)) return made.get(material);
      const m = material.clone();
      m.onBeforeCompile = (shader, renderer) => {
        material.onBeforeCompile?.(shader, renderer);
        patch(shader, [PLACE], `{
  float cutA = cutAlong(vCut.xz);
  if (cutA > 0.4 && vCut.y > uCutAt.z + cutHeight(vCut.xz) && cutGrain() < smoothstep(0.4, 1.4, cutA) * uCutAt.w) discard;
}`);
      };
      m.customProgramCacheKey = () => `${material.customProgramCacheKey?.() || ''}|cutaway`;
      made.set(material, m);
      return m;
    },
    /** The flat stone that closes the cut, over `cells` [x, z, top]: world cells and the height the wall reaches there. */
    section(cells, colorOf) {
      const pos = [];
      const col = [];
      const idx = [];
      for (const [x, z, top] of cells) {
        const b = pos.length / 3;
        const c = colorOf(x, z);
        for (const [dx, dz] of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
          pos.push(x + dx, top, z + dz);
          col.push(...c);
        }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mat = toonMaterial({ vertexColors: true });
      mat.onBeforeCompile = (shader) => patch(shader, [
        // It lies wherever the cut is; vCut keeps the top of the wall, past which there is nothing to close.
        ['#include <begin_vertex>', '#include <begin_vertex>\nvCut = position;\ntransformed.y = uCutAt.z + cutHeight(position.xz);\nvCut.y = position.y - transformed.y;'],
      ], `{
  float cutA = cutAlong(vCut.xz);
  if (cutA <= 0.4 || vCut.y < 0.1 || cutGrain() >= smoothstep(0.4, 1.4, cutA) * uCutAt.w) discard;
}`);
      mat.customProgramCacheKey = () => 'cutaway-section';
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      return mesh;
    },
    /** Point the cut from the hunter to the camera. In first person there is nothing between the two to cut. */
    aim(hunter, camera, dt) {
      const dx = camera.x - hunter.x;
      const dz = camera.z - hunter.z;
      const far = Math.hypot(dx, dz);
      at.value.x = hunter.x;
      at.value.y = hunter.z;
      const open = far > 3 ? 1 : 0;
      at.value.w += (open - at.value.w) * Math.min(1, dt * 6);
      if (far > 0.5) to.value.set(dx / far, dz / far, Math.max(0.4, (camera.y - floorY) / far));
    },
  };
}
