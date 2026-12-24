import * as THREE from 'three';

/**
 * The marks a boss's signature attack lays on the ground (src/data/bossSpecials.js): discs, rings, wedges and strips,
 * drawn to their true size with an edge of even width. Each fills as its moment comes near, flares as it lands and is
 * gone. The meshes are kept and used again.
 */
const FRAG = `
uniform vec3 uCol; uniform float uA, uFill, uFlare, uT, uLine; uniform vec4 uP; varying vec2 vP;
void main(){
  float d, f, run;
  if (uLine < 0.5) {
    // uP: inner radius, outer radius, half the angle it spans (past 3: all the way round)
    float r = length(vP);
    d = uP.y - r;
    if (uP.x > 0.01) d = min(d, r - uP.x);
    if (uP.z < 3.0) d = min(d, sin(clamp(uP.z - abs(atan(vP.x, vP.y)), -1.5, 1.5)) * r);
    f = (r - uP.x) / max(0.01, uP.y - uP.x);
    run = r;
  } else {
    // uP: width, length
    d = min(min(vP.y, uP.y - vP.y), uP.x * 0.5 - abs(vP.x));
    f = vP.y / uP.y;
    run = vP.y - abs(vP.x) * 0.8;
  }
  if (d < 0.0) discard;
  float edge = 1.0 - smoothstep(0.08, 0.17, d);
  float rim = exp(-d * 2.4);
  float full = step(f, uFill);
  float front = full * smoothstep(uFill - 0.1, uFill, f);
  float ribs = smoothstep(0.62, 0.78, fract(run * 0.55 - uT * 1.1));
  float a = 0.09 + edge * 0.85 + rim * 0.2 + full * (0.2 + ribs * 0.13) + front * 0.35 + uFlare * 0.6;
  gl_FragColor = vec4(mix(uCol, vec3(1.0), clamp(edge * 0.28 + front * 0.3 + uFlare * 0.7, 0.0, 1.0)), min(1.0, a) * uA);
}`;
const VERT = 'uniform vec2 uSize; uniform float uLine; varying vec2 vP; void main(){ vP = vec2(position.x * uSize.x, position.z * uSize.y + (uLine > 0.5 ? uSize.y * 0.5 : 0.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uSize.x, 0.0, position.z * uSize.y, 1.0); }';

let plane = null;
/** Every mark mesh made for a scene, in use or waiting. */
const pools = new WeakMap();

function lend(scene) {
  let pool = pools.get(scene);
  if (!pool) pools.set(scene, (pool = []));
  let mesh = pool.find((k) => !k.userData.busy);
  if (!mesh) {
    if (!plane) {
      plane = new THREE.PlaneGeometry(1, 1);
      plane.rotateX(-Math.PI / 2);
    }
    mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      // Drawn well in front of the floor: the painted ones (the Wicker Harvester's barn) are pulled forward themselves.
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0 }, uFill: { value: 0 }, uFlare: { value: 0 }, uT: { value: 0 }, uLine: { value: 0 }, uP: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2(1, 1) } },
      vertexShader: VERT, fragmentShader: FRAG,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    pool.push(mesh);
    scene.add(mesh);
  }
  mesh.userData.busy = true;
  mesh.visible = false;
  return mesh;
}

/** Lay one mark at height `y`. Give it back with `lift`. */
export function lay(scene, mark, y, color) {
  const mesh = lend(scene);
  const u = mesh.material.uniforms;
  const strip = mark.shape === 'line';
  u.uCol.value.set(color);
  u.uLine.value = strip ? 1 : 0;
  if (strip) {
    u.uP.value.set(mark.w, mark.l, 0, 0);
    u.uSize.value.set(mark.w, mark.l);
  } else {
    u.uP.value.set(mark.r0, mark.r, mark.shape === 'cone' ? mark.a : 9, 0);
    u.uSize.value.set(mark.r * 2, mark.r * 2);
  }
  const out = strip ? mark.l / 2 : 0;
  mesh.position.set(mark.x + Math.sin(mark.yaw || 0) * out, y, mark.z + Math.cos(mark.yaw || 0) * out);
  mesh.rotation.y = mark.yaw || 0;
  return mesh;
}

const FADE = 0.24;
/** Show a mark `s` seconds into the strike of an attack that winds up for `wind` seconds. False once it is spent. */
export function showMark(mesh, mark, s, wind) {
  const u = mesh.material.uniforms;
  const left = mark.at - s;
  const age = s + wind;
  if (left < -FADE) return false;
  const near = left < 0.3 && left > 0 ? 0.75 + 0.25 * Math.sin(left * 60) : 1;
  u.uT.value = age;
  u.uFill.value = Math.min(1, Math.max(0, 1 - left / (wind + mark.at)));
  u.uFlare.value = left > 0 ? 0 : 1 + left / FADE;
  u.uA.value = Math.min(1, age / 0.16) * near * (left > 0 ? 1 : 1 + left / FADE);
  mesh.visible = true;
  return true;
}

export function lift(mesh) {
  mesh.visible = false;
  mesh.userData.busy = false;
}
