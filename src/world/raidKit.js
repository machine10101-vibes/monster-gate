import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { NOISE_GLSL } from './denCraft.js';

/**
 * What the dressing of Gidra's three raids shares (src/world/prismVault.js, jadeCourt.js, boneChoir.js): ways of setting things
 * out round a hall and along a passage, a beam of light between two places, and the frame that a ward stands in.
 */
export const rnd = (a, b = 0, c = 0) => hash3(a, b, c, 1733);

/** Ways to set models out in a den: `h` is wardedDen.js's. */
export function setter(h, V) {
  let q = 0;
  const next = (list) => (list.length === undefined || list[0]?.geo ? list : list[q++ % list.length]);
  const S = {
    next,
    count: () => q,
    /** Stands one of `list` where it is put, sunk a little, turned by `turn` from facing into the room; `also` adds its light. */
    plain: (list, { scale = 1, turn = 0, sink = 0.05, also = null, odd = 0 } = {}) => (lx, y, lz, yaw) => {
      const s = scale * (1 + (rnd(lx * 7, lz * 7, 3) - 0.5) * odd);
      h.put(next(list), lx, y - sink, lz, yaw + turn, s);
      also?.(lx, y, lz, yaw, s);
    },
    /** One at each of these turns (radians, 0 east and a quarter of a turn south) round a room. */
    round(room, turns, inset, r, fn, more) {
      let n = 0;
      for (const a of turns) if (h.stand(room, a, inset, r, fn, more)) n += 1;
      return n;
    },
    /** Down the ways between rooms, by turns on either side: every `step` metres, `inset` in from the wall. */
    ways(step, inset, r, fn, { solid = r * 0.7, gap = 1.1 } = {}) {
      V.tunnels.forEach(([a, b, hw, more], t) => {
        const [A, B] = [h.room[a], h.room[b]];
        const line = [[A.x, A.z], ...(more?.via || []), [B.x, B.z]];
        line.slice(1).forEach(([x1, z1], i) => {
          const [x0, z0] = line[i];
          const L = Math.hypot(x1 - x0, z1 - z0);
          const [ux, uz] = [(x1 - x0) / L, (z1 - z0) / L];
          for (let s = (i ? 2 : A.r + 3.5), k = 0; s < L - (i === line.length - 2 ? B.r + 2.5 : 2); s += step, k++) {
            const side = (k + t) % 2 ? 1 : -1;
            const [lx, lz] = [x0 + ux * s - uz * side * (hw - inset), z0 + uz * s + ux * side * (hw - inset)];
            if (h.claim(lx, lz, r, { solid, gap })) fn(lx, h.sample(lx, lz), lz, Math.atan2(uz * side, -ux * side));
          }
        });
      });
    },
    /** What lies about on a room's floor and stops nobody: `n` of them. */
    strew(room, n, list, { from = 0.25, to = 0.9, scale = 1, lift = 0.01 } = {}) {
      for (let k = 0; k < n; k++) {
        const a = rnd(k, room.x, room.z) * 6.283;
        const d = room.r * (from + rnd(k, room.z, 3) * (to - from));
        const [lx, lz] = [room.x + Math.cos(a) * d, room.z + Math.sin(a) * d];
        if (!h.isOpen(Math.floor(lx), Math.floor(lz)) || h.wetAt(Math.floor(lx), Math.floor(lz))) continue;
        h.put(next(list), lx, h.sample(lx, lz) + lift, lz, a * 3, scale * (0.8 + rnd(k, 4, room.x) * 0.5));
      }
    },
  };
  return S;
}

/** Evenly spaced turns round a room: `n` of them from `from`, but for those that `skip(a)` refuses. */
export const turns = (n, from = 0, skip = () => false) => Array.from({ length: n }, (_, k) => from + (k / n) * Math.PI * 2).filter((a) => !skip(a));

const beamMats = new WeakMap();
/** A beam of light from a to b ([x, y, z] in the world), `wide` across, that shimmers along its length. */
export function beam(time, a, b, wide, color, k = 0.5) {
  const key = `${color}:${k}`;
  let mats = beamMats.get(time);
  if (!mats) beamMats.set(time, (mats = new Map()));
  if (!mats.has(key)) {
    mats.set(key, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: time, uColor: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 vUv; varying float vLen; void main(){ vUv = uv; vLen = length(modelMatrix[1].xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying float vLen; uniform float uTime; uniform vec3 uColor; ${NOISE_GLSL}
        void main(){ float x = abs(vUv.x - 0.5) * 2.0; float core = smoothstep(0.34, 0.0, x); float soft = (1.0 - x) * (1.0 - x);
          float run = 0.7 + 0.3 * vn(vec2(vUv.y * vLen * 1.3 - uTime * 2.2, 3.0)); float ends = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
          gl_FragColor = vec4((uColor * soft * 0.6 + mix(uColor, vec3(1.0), 0.6) * core) * run * ends * ${k.toFixed(3)}, 1.0); }`,
    }));
  }
  const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const axis = B.clone().sub(A);
  const g = new THREE.Group();
  for (const turn of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(BEAM, mats.get(key));
    m.rotation.y = turn;
    m.renderOrder = 5;
    g.add(m);
  }
  g.position.copy(A).add(B).multiplyScalar(0.5);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
  g.scale.set(wide, axis.length(), wide);
  return g;
}
const BEAM = new THREE.PlaneGeometry(1, 1);

/** The two groups of a ward, set at its mouth and turned to face out of its hall: `frame` for what shuts, `arch` for what stands over it. */
export function wardFrame(h, w, y) {
  const yaw = Math.atan2(-w.nx, -w.nz);
  const at = (across, along) => [w.x - h.OX + w.nx * along - w.nz * across, w.z - h.OZ + w.nz * along + w.nx * across];
  const frame = new THREE.Group();
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  const arch = new THREE.Group();
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  h.group.add(frame, arch);
  return { at, frame, arch, yaw };
}
