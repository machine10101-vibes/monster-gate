import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import { clamp, smooth } from './beastMoves.js';

/**
 * How what has eight legs goes on them: a foot that is put down stays where it is, in the world, until it is lifted, and half of them stand while
 * the other half go. Each leg is three bones, up and over and down to its foot (src/entities/oletha.js, src/entities/ysmera.js,
 * src/entities/grand/mobs/cogmite.js).
 */
const { sin, cos, max, min, abs, hypot, acos, atan2, PI } = Math;
const _t = new Vector3();
const _inv = new Matrix4();

/** One foot, as it is kept in mind: where it is in the world, and seen from the middle of whoever it belongs to. */
export const aFoot = () => ({ at: new Vector3(), from: new Vector3(), now: new Vector3(), to: new Vector3(), u: 1, secs: 0.2, set: false, up: 0, off: 0 });

export const groundAt = (m, x, z) => { const y = m.game?.world?.heightAt?.(x, z); const k = 0.6 * (m.baseScale || 1); return Number.isFinite(y) ? clamp(y, (m.y || 0) - k, (m.y || 0) + k) : m.y || 0; };

/**
 * Walks. `feet` are kept from one frame to the next; `legs` says of each { x, z: where it stands, in units from the middle; set: 0 or 1, which half it goes
 * with }. `reach`: how far a foot may be from where it belongs before it is lifted, in units, as it goes; `short` that, as it only turns; `rest` as it stands.
 * `high`: how high it is lifted; `secs` how long that takes, the least and the most. A foot that is `loose` has only to know where it would be. Gives how many
 * have been put down since the last time.
 */
export function strides(m, dt, feet, legs, { unit, reach, short, rest = 1.4, high = 7, secs: [least, most] = [0.09, 0.2], loose }) {
  const { root } = m.model;
  root.updateWorldMatrix(true, false);
  _inv.copy(root.matrixWorld).invert();
  const size = m.baseScale || 1;
  const big = size * unit;
  const [vx, vz] = [m.avx || 0, m.avz || 0];
  const walks = hypot(vx, vz) > 0.12 * size;
  const going = walks || abs(m.yawRate || 0) > 0.3;
  // (Turning where it is, it takes short steps: those behind have not far to go before they are in each other's way.)
  const far = walks ? reach * 0.8 : short;
  const secs = clamp((0.62 * reach * big) / max(0.01, hypot(vx, vz)), least, most);
  const turns = clamp((m.yawRate || 0) * secs, -0.4, 0.4) * 0.5;
  const home = (G, out, lead) => {
    const [c, s] = [cos(turns * lead), sin(turns * lead)];
    out.set((G.x * c + G.z * s) * unit, -root.position.y, (-G.x * s + G.z * c) * unit).applyMatrix4(root.matrixWorld);
    out.x += vx * secs * lead;
    out.z += vz * secs * lead;
    out.y = groundAt(m, out.x, out.z);
    return out;
  };
  const up = [0, 0];
  const off = [0, 0];
  feet.forEach((L, i) => {
    const G = legs[i];
    home(G, _t, 0);
    const by = L.set ? hypot(L.at.x - _t.x, L.at.z - _t.z) / big : 99;
    if (!L.set || by > 60 || loose(L) || (m.spawnT || 0) > 0.02) { L.at.copy(_t); L.u = 1; L.set = true; L.off = 0; } else L.off = by;
    if (L.u < 1) up[G.set]++;
    off[G.set] = max(off[G.set], L.off);
  });
  // Half of them stand while the others go.
  const first = off[0] >= off[1] ? 0 : 1;
  for (const set of [first, 1 - first]) {
    if (up[0] + up[1] || off[set] < (going ? far : rest)) continue;
    feet.forEach((L, i) => { if (legs[i].set === set && L.off > rest * 0.6) { L.u = 0; L.from.copy(L.at); L.secs = going ? min(secs, far > 4 ? most : 0.14) : most * 1.1; up[set]++; } });
  }
  let trod = 0;
  feet.forEach((L, i) => {
    if (L.u < 1) {
      L.u = min(1, L.u + dt / L.secs);
      // Out as far before where it belongs as it will be left behind.
      home(legs[i], _t, 1 - L.u + 2.2);
      L.at.lerpVectors(L.from, _t, smooth(L.u));
      L.at.y += sin(L.u * PI) * high * big;
      if (L.u >= 1) { L.at.y = groundAt(m, L.at.x, L.at.z); trod++; }
    }
    L.now.copy(L.at).applyMatrix4(_inv);
  });
  return trod;
}

const _b = new Vector3();
const _d = new Vector3();
const _u = new Vector3();
const _v = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();
/**
 * A leg from its hip `a` to `foot` (both in metres of whatever it is hung on), of `bones` = [three lengths, in units], out to the side `s` if it cannot tell:
 * up, over, and down to it. `draws(n, at, turned)` is told where each of them goes; each lies out along its own +x, with its back up. `arch`: how high it goes, by how
 * much too long it is, and `most` the most of that; under 0, how far down. `pole`: which way that is, if it is not up.
 */
const UPRIGHT = new Vector3(0, 1, 0);
export function legTo(a, foot, bones, unit, s, draws, { arch = 3.4, most = 2.2, pole = UPRIGHT } = {}) {
  const [F, A, L] = bones;
  const all = F + A + L;
  _d.subVectors(foot, a).divideScalar(unit);
  const long = _d.length();
  if (long > 0.5) _b.copy(_d).divideScalar(long); else _b.set(s, 0, 0);
  // Which way is out from the line to it: all of the leg is in the one plane with those two.
  _u.copy(pole).addScaledVector(_b, -pole.dot(_b));
  if (_u.lengthSq() < 1e-4) _u.set(s, 0, 0).addScaledVector(_b, -s * _b.x);
  _u.normalize();
  const d = clamp(long, 0.5, all * 0.995);
  const over = arch < 0 ? -1 : 1;
  const lean = over * clamp(abs(arch) * (1 - d / all), 0.06, most);
  const [kr, ky] = [cos(lean) * F, sin(lean) * F];
  const [r2, y2] = [d - kr, -ky];
  const d2 = clamp(hypot(r2, y2), abs(A - L) + 0.5, (A + L) * 0.9995);
  const w = atan2(y2, r2) + over * acos(clamp((A * A + d2 * d2 - L * L) / (2 * A * d2), -1, 1));
  const [jr, jy] = [kr + cos(w) * A, ky + sin(w) * A];
  const bone = (n, u, v, turn) => {
    _x.copy(_b).multiplyScalar(cos(turn)).addScaledVector(_u, sin(turn));
    _y.copy(_b).multiplyScalar(-sin(turn)).addScaledVector(_u, cos(turn));
    _z.crossVectors(_x, _y);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    _v.copy(a).addScaledVector(_b, u * unit).addScaledVector(_u, v * unit);
    draws(n, _v, _q);
  };
  bone(0, 0, 0, lean);
  bone(1, kr, ky, w);
  bone(2, jr, jy, atan2(-jy, d - jr));
}

/** Where a piece goes that is not to be seen. */
export const nothing = new Matrix4().makeScale(1e-4, 1e-4, 1e-4);
/** `o`, that is drawn many times over, hung on `root` with none of it shown yet; `shades` if it throws a shadow. */
export function sown(root, o, shades) {
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1.4, 0), 4);
  o.userData.sharedGeo = true;
  o.castShadow = shades;
  for (let i = 0; i < o.count; i++) o.setMatrixAt(i, nothing);
  root.add(o);
  return o;
}
/** `n` of one piece, drawn at once: what of it is painted, and what of it is alight. */
export const many = (root, form, piece, mat, fire, n) => ['solid', 'glow'].filter((k) => form.geos[piece][k]).map((k) => sown(root, new InstancedMesh(form.geos[piece][k], k === 'glow' ? fire : mat, n), k === 'solid'));
