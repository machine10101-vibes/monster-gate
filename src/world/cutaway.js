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
 *   cut.trim(material);                            the cut put into a material of one's own, in place
 *   group.add(cut.section(cells, colorOf));        the flat top of the cut
 *   cut.vanish(material, 'aAt.xyz');               flames and people on the wall go whole, not cut through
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

/** Stones the size of a fist or a head, laid in mortar: how bright the cut is at a point of the floor plan. */
const RUBBLE = `
float cutHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cutRubble(vec2 at) {
  vec2 p = (floor(at * 14.0) + 0.5) / 14.0 * 2.1;
  vec2 cell = floor(p);
  float a = 9.0; float b = 9.0; float id = 0.0; vec2 off = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(float(i), float(j));
    vec2 d = p - c - 0.15 - 0.7 * vec2(cutHash(c), cutHash(c + 19.0));
    float m = dot(d, d);
    if (m < a) { b = a; a = m; id = cutHash(c + 7.0); off = d; } else if (m < b) b = m;
  }
  float joint = sqrt(b) - sqrt(a);
  if (joint < 0.09) return 0.62;
  return 1.15 + id * 0.75 + (joint < 0.2 ? (off.x + off.y < 0.0 ? 0.3 : -0.28) : 0.0);
}`;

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
      m.onBeforeCompile = (shader, renderer) => material.onBeforeCompile?.(shader, renderer);
      m.customProgramCacheKey = () => material.customProgramCacheKey?.() || '';
      made.set(material, this.trim(m));
      return m;
    },
    /** The cut put into a material that is somebody's own, and theirs to dispose of. Changed in place. */
    trim(material) {
      const before = material.onBeforeCompile;
      const key = material.customProgramCacheKey?.() || '';
      material.onBeforeCompile = (shader, renderer) => {
        before?.call(material, shader, renderer);
        patch(shader, [PLACE], `{
  float cutA = cutAlong(vCut.xz);
  if (cutA > 0.4 && vCut.y > uCutAt.z + cutHeight(vCut.xz) && cutGrain() < smoothstep(0.4, 1.4, cutA) * uCutAt.w) discard;
}`);
      };
      material.customProgramCacheKey = () => `${key}|cutaway`;
      return material;
    },
    /** Every material made here, for whoever takes the hall down again to leave alone. */
    owns: (material) => [...made.values()].includes(material),
    /**
     * Small things standing on the wall leave whole with the stone under them. `where` is GLSL for the world point one
     * stands at; `up` is how far above it still has to be clear of the cut. The material is changed in place.
     */
    vanish(material, where, up = 0) {
      const edit = (shader) => {
        shader.uniforms.uCutAt = at;
        shader.uniforms.uCutTo = to;
        shader.vertexShader = `${shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, `${GLSL.replace(/float cutGrain.*$/m, '')}\nvoid cutWhole() {`)}
void main() {
  cutWhole();
  vec3 cutP = ${where};
  if (uCutAt.w > 0.5 && cutAlong(cutP.xz) > 0.4 && cutP.y + ${up.toFixed(2)} > uCutAt.z + cutHeight(cutP.xz)) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}`;
      };
      if (material.isShaderMaterial) { edit(material); return material; }
      const before = material.onBeforeCompile;
      const key = material.customProgramCacheKey?.() || '';
      material.onBeforeCompile = (shader, renderer) => { before?.call(material, shader, renderer); edit(shader); };
      material.customProgramCacheKey = () => `${key}|vanish`;
      return material;
    },
    /**
     * The flat stone that closes the cut, over `cells` [x, z, top]: world cells and the height the wall reaches there.
     * A cell that is not a square metre brings its own four `corners` [x, z], counter-clockwise from above. With
     * `rubble` the cut shows what a thick wall is filled with: broken stones in mortar, no two of one colour.
     */
    section(cells, colorOf, rubble = false) {
      const pos = [];
      const col = [];
      const idx = [];
      for (const [x, z, top, corners] of cells) {
        const b = pos.length / 3;
        const c = colorOf(x, z);
        for (const [px, pz] of corners || [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(px, top, pz);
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
      const shape = (shader) => patch(shader, [
        // It lies wherever the cut is; vCut keeps the top of the wall, past which there is nothing to close.
        ['#include <begin_vertex>', '#include <begin_vertex>\nvCut = position;\ntransformed.y = uCutAt.z + cutHeight(position.xz);\nvCut.y = position.y - transformed.y;'],
      ], `{
  float cutA = cutAlong(vCut.xz);
  if (cutA <= 0.4 || vCut.y < 0.1 || cutGrain() >= smoothstep(0.4, 1.4, cutA) * uCutAt.w) discard;
}`);
      mat.onBeforeCompile = (shader) => {
        shape(shader);
        if (rubble) shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${RUBBLE}\nvoid main() {`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= cutRubble(vCut.xz);');
      };
      mat.customProgramCacheKey = () => (rubble ? 'cutaway-rubble' : 'cutaway-section');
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
