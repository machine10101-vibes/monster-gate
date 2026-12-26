import * as THREE from 'three';
import { GLOW } from './piratePaint.js';

/**
 * Fins, and whatever else on a sea beast streams and folds: rows of ribs with skin drawn between them, all of one beast's
 * in a single piece of geometry that is drawn afresh each frame. Whoever moves the beast lays the ribs, a run of points
 * each, and this draws the skin from one to the next, its hem dipping between them.
 *
 * `makeFins(kinds, skinMat, lit)`, each kind { id, ribs, skin(at), horn(at), thick(t, r) }:
 *   ribs          how many                      web     false for ribs with no skin between them (feelers), or panel => boolean
 *   u, v          how finely each panel of skin is divided across and out along the ribs
 *   hem           how much of a panel's length its last row, the hem, takes      joints  points to a rib (JOINTS)
 *   dip           how far the hem draws in between two ribs, of their length        thick   half a rib's breadth, `t` 0 at its root
 * `skin` and `horn` give the colours, dark at 0x… and with GLOW on what burns: that is drawn in `lit`. Lengths are metres.
 */
export const JOINTS = 6;
const { sqrt, min, max, floor, sin, PI } = Math;

export function makeFins(kinds, skinMat, lit) {
  const fins = kinds.map((k) => ({ u: 2, v: 3, dip: 0.24, hem: 0.12, web: true, joints: JOINTS, ...k, pts: new Float32Array(k.ribs * (k.joints || JOINTS) * 3) }));
  let quads = 0;
  for (const f of fins) {
    f.panels = Array.from({ length: f.ribs - 1 }, (_, p) => p).filter((p) => (typeof f.web === 'function' ? f.web(p) : f.web));
    quads += f.panels.length * f.u * f.v + f.ribs * (f.joints - 1) * 4;
  }
  const color = new Float32Array(quads * 12);
  const index = [[], []];
  const c = new THREE.Color();
  let q = 0;
  const put = (hex, k = 1) => {
    c.setHex(hex & 0xffffff);
    for (let v = 0; v < 4; v++) color.set([c.r * k, c.g * k, c.b * k], (q * 4 + v) * 3);
    index[hex & GLOW ? 1 : 0].push(...[0, 1, 2, 0, 2, 3].map((n) => q * 4 + n));
    q++;
  };
  for (const f of fins) {
    for (const p of f.panels) for (let j = 0; j < f.v; j++) for (let i = 0; i < f.u; i++) put(f.skin({ p, u: (i + 0.5) / f.u, v: (j + 0.5) / f.v, i, j, hem: j === f.v - 1 }));
    for (let r = 0; r < f.ribs; r++) for (let j = 0; j < f.joints - 1; j++) for (let s = 0; s < 4; s++) put(f.horn({ r, t: (j + 0.5) / (f.joints - 1), j }), s & 1 ? 0.86 : 1);
  }
  const g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(quads * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(index.flat()), 1));
  index.reduce((at, list, i) => (g.addGroup(at, list.length, i), at + list.length), 0);
  const mesh = new THREE.Mesh(g, [skinMat, lit]);
  mesh.castShadow = true;
  return { mesh, fins, of: Object.fromEntries(fins.map((f) => [f.id, f])) };
}

const A = [0, 0, 0];
const B = [0, 0, 0];
const corner = Array.from({ length: 4 }, () => [0, 0, 0]);
/** The point `t` along rib `r`. */
function onRib({ pts, joints: J }, r, t, out) {
  const f = min(J - 1.0001, max(0, t) * (J - 1));
  const k = floor(f);
  const o = (r * J + k) * 3;
  for (let i = 0; i < 3; i++) out[i] = pts[o + i] + (pts[o + 3 + i] - pts[o + i]) * (f - k);
  return out;
}

const FACES = [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]];
/** Draws them all where their ribs now lie. */
export function drawFins({ mesh, fins }) {
  const { geometry } = mesh;
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  let o = 0;
  let [lx, ly, lz, hx, hy, hz] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const quad = (a, b, c, d) => {
    const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c, d]) {
      pos[o] = p[0];
      pos[o + 1] = p[1];
      pos[o + 2] = p[2];
      nor[o] = nx;
      nor[o + 1] = ny;
      nor[o + 2] = nz;
      o += 3;
    }
  };
  for (const f of fins) {
    const { pts, ribs, u: nu, v: nv, dip, hem, joints: J } = f;
    const down = (j) => (j === nv ? 1 : (j / (nv - 1)) * (1 - hem));
    for (let i = 0; i < pts.length; i += 3) {
      lx = min(lx, pts[i]);
      ly = min(ly, pts[i + 1]);
      lz = min(lz, pts[i + 2]);
      hx = max(hx, pts[i]);
      hy = max(hy, pts[i + 1]);
      hz = max(hz, pts[i + 2]);
    }
    const spot = (p, u, v, out) => {
      const t = v * (1 - dip * sin(u * PI));
      onRib(f, p, t, A);
      onRib(f, p + 1, t, B);
      for (let i = 0; i < 3; i++) out[i] = A[i] + (B[i] - A[i]) * u;
    };
    for (const p of f.panels) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      spot(p, i / nu, down(j), corner[0]);
      spot(p, (i + 1) / nu, down(j), corner[1]);
      spot(p, (i + 1) / nu, down(j + 1), corner[2]);
      spot(p, i / nu, down(j + 1), corner[3]);
      quad(corner[0], corner[1], corner[2], corner[3]);
    }
    for (let r = 0; r < ribs; r++) {
      // Square to the rib, one way lying in the skin beside it.
      const other = f.panels.length ? (r < ribs - 1 ? r + 1 : r - 1) : r;
      for (let k = 0; k < J - 1; k++) {
        const p = (r * J + k) * 3;
        const w = (other * J + min(J - 1, k + 1)) * 3;
        let dx = pts[p + 3] - pts[p];
        let dy = pts[p + 4] - pts[p + 1];
        let dz = pts[p + 5] - pts[p + 2];
        let l = sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dx /= l;
        dy /= l;
        dz /= l;
        let ax = other === r ? 0.3 : pts[w] - pts[p];
        let ay = other === r ? 1 : pts[w + 1] - pts[p + 1];
        let az = other === r ? 0.2 : pts[w + 2] - pts[p + 2];
        l = ax * dx + ay * dy + az * dz;
        ax -= dx * l;
        ay -= dy * l;
        az -= dz * l;
        l = sqrt(ax * ax + ay * ay + az * az) || 1;
        ax /= l;
        ay /= l;
        az /= l;
        const bx = dy * az - dz * ay;
        const by = dz * ax - dx * az;
        const bz = dx * ay - dy * ax;
        const [h0, h1] = [f.thick(k / (J - 1), r), f.thick((k + 1) / (J - 1), r)];
        const at = (end, i, j, out) => {
          const h = end ? h1 : h0;
          const e = p + end * 3;
          out[0] = pts[e] + (ax * i + bx * j) * h;
          out[1] = pts[e + 1] + (ay * i + by * j) * h;
          out[2] = pts[e + 2] + (az * i + bz * j) * h;
          return out;
        };
        for (const [i0, j0, i1, j1] of FACES) quad(at(0, i0, j0, corner[0]), at(1, i0, j0, corner[1]), at(1, i1, j1, corner[2]), at(0, i1, j1, corner[3]));
      }
    }
  }
  geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
  const s = (geometry.boundingSphere ||= new THREE.Sphere());
  s.center.set((lx + hx) / 2, (ly + hy) / 2, (lz + hz) / 2);
  s.radius = sqrt((hx - lx) ** 2 + (hy - ly) ** 2 + (hz - lz) ** 2) / 2;
}

/**
 * Lays rib `r` of a fin from (x, y, z) along the unit way (dx, dy, dz), `len` long; it bends toward (bx, by, bz) as it goes, that
 * much of its length at the tip.
 */
export function layRib(fin, r, x, y, z, dx, dy, dz, len, bx = 0, by = 0, bz = 0) {
  const { pts, joints: J } = fin;
  let o = r * J * 3;
  for (let k = 0; k < J; k++, o += 3) {
    const t = k / (J - 1);
    const b = t * t * len;
    pts[o] = x + dx * len * t + bx * b;
    pts[o + 1] = y + dy * len * t + by * b;
    pts[o + 2] = z + dz * len * t + bz * b;
  }
}
