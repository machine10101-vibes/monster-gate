// Afterimages: the hunter's own body left hanging in the air behind a dash, a blink or a whirl, a figure of light that
// thins from its edges in. Each is the pose of that very moment, drawn from the body's own parts with one shared look,
// so every screen that sees the hunter move sees the same figures where they passed.
import * as THREE from 'three';

/** Bodies left hanging at once, for the whole screen: each is a hunter drawn again. */
const MAX_GHOSTS = 5;
/** A held weapon carved finer than this is left out of the figure. */
const MAX_PART = 50000;
const alive = new WeakMap();

/** What such a figure is drawn with: `uA` is how much of it there is, `uAge` 0 to 1 how far it has come apart. */
export function ghostMaterial(color, hot) {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 3,
    uniforms: { uCol: { value: new THREE.Color(color) }, uHot: { value: new THREE.Color(hot) }, uA: { value: 0 }, uAge: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform vec3 uHot; uniform float uA; uniform float uAge; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(clamp(f, 0.0, 1.0), 1.6);
        // It comes apart in thin level slices as it goes.
        float slice = 0.5 + 0.5 * sin(vW.y * 58.0 + sin(vW.x * 9.0 + vW.z * 7.0));
        float a = min(1.0, 0.42 + 0.7 * rim) * uA * (1.0 - smoothstep(uAge * 1.3 - 0.35, uAge * 1.3, 1.0 - slice) * uAge);
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uCol, uHot, rim * 0.6) * a * 1.25, a * 0.72);
      }`,
  });
}

/**
 * Leave one figure of the hunter as they stand this moment. o: color, hot, life, gain, drift (it slides on, units/s),
 * at {x, y, z} (stood there instead of where the body is drawn).
 */
export function leaveGhost(v, p, o = {}) {
  if (!v?.scene?.isScene || !p?.obj?.traverseVisible || !(v.density >= 0.7)) return null;
  const n = alive.get(v) || 0;
  if (n >= (v.density < 1 ? 3 : MAX_GHOSTS)) return null;
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  const mat = ghostMaterial(o.color ?? 0x9fd8ff, o.hot ?? 0xffffff);
  p.obj.updateMatrixWorld(true);
  p.obj.traverseVisible((part) => {
    const count = part.geometry?.attributes?.position?.count || 0;
    if (!part.isMesh || part.isInstancedMesh || !part.geometry.attributes.normal || count > MAX_PART || count < 60) return;
    const copy = new THREE.Mesh(part.geometry, mat);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(part.matrixWorld);
    // After the light behind it, which its own depth would otherwise cut a hole in.
    copy.renderOrder = 10;
    copy.frustumCulled = false;
    root.add(copy);
  });
  if (!root.children.length) return null;
  alive.set(v, n + 1);
  v.scene.add(root);
  const from = o.at ? { x: o.at.x - p.obj.position.x, y: o.at.y - p.obj.position.y, z: o.at.z - p.obj.position.z } : { x: 0, y: 0, z: 0 };
  const drift = o.drift || { x: 0, y: 0, z: 0 };
  root.matrix.makeTranslation(from.x, from.y, from.z);
  const life = o.life ?? 0.34;
  const gain = o.gain ?? 0.8;
  return v.add({
    update(dt, self) {
      const k = self.t / life;
      if (k >= 1) return false;
      mat.uniforms.uA.value = gain * (1 - k * k) * Math.min(1, self.t * 30 + 0.4);
      mat.uniforms.uAge.value = k;
      if (o.drift) {
        root.matrix.makeTranslation(from.x + drift.x * self.t, from.y + (drift.y || 0) * self.t, from.z + drift.z * self.t);
        root.matrixWorldNeedsUpdate = true;
      }
      return true;
    },
    dispose() {
      alive.set(v, Math.max(0, (alive.get(v) || 1) - 1));
      v.scene.remove(root);
      mat.dispose();
    },
  });
}

/** Figures standing along the way from one spot to another, for a step too quick to see: count of them, the last faintest away. */
export function ghostLine(v, p, a, b, o = {}) {
  const n = o.count ?? 3;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    leaveGhost(v, p, { ...o, at: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }, life: (o.life ?? 0.34) * (0.7 + 0.6 * k) });
  }
}

/** Figures left every so many metres of travel (gap) or, turning on the spot, every so many seconds (every), for `time`. */
export function ghostRun(v, p, o = {}) {
  if (!v?.scene?.isScene || !p?.obj?.traverseVisible || typeof v.add !== 'function') return;
  const gap = o.gap ?? 0.9;
  const time = o.time ?? 0.4;
  let left = o.count ?? 4;
  let was = null;
  let since = 0;
  v.add({
    update(dt, self) {
      if (self.t > time || p.dead || left <= 0) return false;
      since += dt;
      const { x, y, z } = p.pos;
      const far = !was || Math.hypot(x - was.x, y - was.y, z - was.z) >= gap;
      if (o.every ? since >= o.every || !was : far) {
        was = { x, y, z };
        since = 0;
        left -= 1;
        leaveGhost(v, p, o);
      }
      return true;
    },
  });
}
