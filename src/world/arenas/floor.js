import * as THREE from 'three';
import { hash2, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { ARENA_CENTRE, obstacleDistance } from '../../data/arenas.js';
import { lin } from '../denCraft.js';
import { pixels } from './paint.js';
import { FACE } from './shell.js';

/**
 * The floor of a coliseum: one sheet of pixels painted by its theme (src/world/arenas/floors.js), which says of every
 * pixel its colour, its own light and how high it stands. The height is never built: the slope of it against the sun is
 * worked into the colour, so slabs have edges and sand has ripples at no cost to draw.
 */

const { x: CX, y: FLOOR, z: CZ } = ARENA_CENTRE;
/** Floor pixels to the metre, and metres across the painted square. */
export const PX = 16;
const SPAN = 44;
const EDGE = 21.8;
export const PIT_DEEP = { lava: 0.34, icewater: 0.24, pool: 0.2, grave: 1.15 };
const PIT_SIDE = { lava: [0x2a2226, 0x7a240a], icewater: [0xd8f0fc, 0x5f9fc8], pool: [0x7f8d78, 0x4a5a48], grave: [0x4a3a2c, 0x1c1614] };

export const nearest = (list, x, z) => {
  let best = 99;
  for (const o of list) best = Math.min(best, obstacleDistance(o, x, z));
  return best;
};

/** `fn(x, z)` measured `per` times to the metre and drawn smooth between: what changes slowly need not be asked at every pixel. */
export function field(fn, per = 4) {
  const n = SPAN * per + 2;
  const at = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at[j * n + i] = fn(i / per - SPAN / 2, j / per - SPAN / 2);
  return (x, z) => {
    const u = Math.min(n - 1.01, Math.max(0, (x + SPAN / 2) * per));
    const v = Math.min(n - 1.01, Math.max(0, (z + SPAN / 2) * per));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [f, g] = [u - i, v - j];
    const o = j * n + i;
    return (at[o] * (1 - f) + at[o + 1] * f) * (1 - g) + (at[o + n] * (1 - f) + at[o + n + 1] * f) * g;
  };
}

/** Marks laid on a floor one by one (prints, pebbles, leaves, cuts), kept by the square metre they touch. */
function bucketed(marks) {
  const cells = Array.from({ length: SPAN * SPAN }, () => null);
  const at = (v) => Math.min(SPAN - 1, Math.max(0, Math.floor(v + SPAN / 2)));
  for (const m of marks) {
    m.cos = Math.cos(m.a || 0);
    m.sin = Math.sin(m.a || 0);
    const w = Math.abs(m.cos) * m.l + Math.abs(m.sin) * m.w;
    const t = Math.abs(m.sin) * m.l + Math.abs(m.cos) * m.w;
    for (let j = at(m.z - t); j <= at(m.z + t); j++) for (let i = at(m.x - w); i <= at(m.x + w); i++) (cells[j * SPAN + i] ||= []).push(m);
  }
  return (x, z) => cells[at(z) * SPAN + at(x)];
}

/** Paints the floor of `arena`; `lamps` are what burns over it, each { x, z, r, k, color }. */
export function paintFloor(arena, T, lamps) {
  const n = SPAN * PX;
  const pits = arena.obstacles.filter((o) => o.kind === 'pit');
  const stands = arena.obstacles.filter((o) => o.kind !== 'pit');
  const { at: paint, marks = [] } = T.floor(arena);
  const near = field((x, z) => nearest(stands, x, z));
  const nearPit = field((x, z) => nearest(pits, x, z));
  const onIt = bucketed(marks);
  const lights = lamps.map((l) => ({ ...l, c: lin(l.color) }));
  const glare = [0, 1, 2].map((k) => field((x, z) => lights.reduce((sum, l) => sum + Math.max(0, 1 - Math.hypot(x - l.x, z - l.z) / l.r) ** 2 * l.k * l.c[k], 1), 2));

  const open = new Uint8Array(n * n);
  const col = new Float32Array(n * n * 3);
  const high = new Float32Array(n * n);
  let glow = null;
  const span = (j) => Math.sqrt(Math.max(0, EDGE ** 2 - ((j + 0.5) / PX - SPAN / 2) ** 2)) * PX;
  for (let j = 0; j < n; j++) {
    const z = (j + 0.5) / PX - SPAN / 2;
    for (let i = Math.max(0, Math.floor(n / 2 - span(j))); i < Math.min(n, n / 2 + span(j)); i++) {
      const x = (i + 0.5) / PX - SPAN / 2;
      const o = j * n + i;
      let pit = nearPit(x, z);
      if (pit < 0.9) pit = nearest(pits, x, z);
      if (pit < 0) { open[o] = 1; continue; }
      const out = paint({ x, z, d: Math.sqrt(x * x + z * z), a: Math.atan2(z, x), stand: near(x, z), pit, px: i, pz: j });
      let { c, h = 0 } = out;
      if (!out.e) for (const m of onIt(x, z) || []) {
        const [dx, dz] = [x - m.x, z - m.z];
        const e = ((dx * m.cos + dz * m.sin) / m.l) ** 2 + ((dz * m.cos - dx * m.sin) / m.w) ** 2;
        if (e > 1 || (m.on && !m.on(out))) continue;
        h += m.h * (1 - e);
        if (m.c) c = [c[0] + (m.c[0] - c[0]) * m.k, c[1] + (m.c[1] - c[1]) * m.k, c[2] + (m.c[2] - c[2]) * m.k];
      }
      col.set(c, o * 3);
      high[o] = h;
      if (out.e) (glow ||= new Uint8ClampedArray(n * n * 4)).set(out.e, o * 4);
    }
  }

  // The sun across all of that: what rises toward it is lit from behind, and dark on this side.
  const face = new Uint8ClampedArray(n * n * 4);
  const [lx, , lz] = T.mood.dir;
  const flat = Math.hypot(lx, lz);
  const [kx, kz] = [(lx / flat) * PX * 0.75, (lz / flat) * PX * 0.75];
  for (let j = 1; j < n - 1; j++) {
    const z = (j + 0.5) / PX - SPAN / 2;
    for (let i = Math.max(1, Math.floor(n / 2 - span(j))); i < Math.min(n - 1, n / 2 + span(j)); i++) {
      const o = j * n + i;
      if (open[o]) continue;
      const x = (i + 0.5) / PX - SPAN / 2;
      const slope = (high[o + 1] - high[o - 1]) * kx + (high[o + n] - high[o - n]) * kz;
      // Stone darkens where it meets something standing, and under the wall.
      const d = Math.sqrt(x * x + z * z);
      const k = Math.min(1.42, Math.max(0.56, 1 - slope)) * (0.965 + hash2(i, j, 5) * 0.07)
        * (0.62 + 0.38 * Math.min(1, Math.max(0, near(x, z)) / 0.8)) * (0.7 + 0.3 * Math.min(1, Math.max(0, FACE - d) / 0.9));
      for (let q = 0; q < 3; q++) face[o * 4 + q] = col[o * 3 + q] * k * glare[q](x, z);
      face[o * 4 + 3] = 255;
    }
  }

  const mat = toonMaterial({ map: pixels(face, n, n), alphaTest: 0.5 });
  if (glow) {
    for (let k = 3; k < glow.length; k += 4) glow[k] = 255;
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveMap = pixels(glow, n, n);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), mat);
  mesh.position.set(CX, FLOOR + 0.012, CZ);
  mesh.receiveShadow = true;
  mesh.name = 'coliseum-floor';
  return { mesh, open, n, pits, stands };
}

/** The sides of the pits, a strip of wall under every edge the floor was cut along. */
export function pitWalls({ open, n, pits }) {
  const pos = [];
  const col = [];
  const idx = [];
  const colour = new THREE.Color();
  const s = 1 / PX;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    if (!open[j * n + i]) continue;
    const x = i * s - SPAN / 2;
    const z = j * s - SPAN / 2;
    const pit = pits.reduce((a, b) => (obstacleDistance(b, x + s / 2, z + s / 2) < obstacleDistance(a, x + s / 2, z + s / 2) ? b : a));
    const deep = PIT_DEEP[pit.piece];
    const [hi, lo] = PIT_SIDE[pit.piece];
    for (const [dx, dz, ax, az, bx, bz] of [[0, -1, 0, 0, s, 0], [0, 1, s, s, 0, s], [-1, 0, 0, s, 0, 0], [1, 0, s, 0, s, s]]) {
      if (open[(j + dz) * n + i + dx]) continue;
      const b = pos.length / 3;
      const k = 0.82 + hash2(i, j, 6) * 0.36;
      for (const [px, py, pz, hex] of [[ax, 0, az, hi], [bx, 0, bz, hi], [bx, -deep, bz, lo], [ax, -deep, az, lo]]) {
        pos.push(x + px, py, z + pz);
        colour.setHex(shade(hex, k));
        col.push(colour.r, colour.g, colour.b);
      }
      idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, toonMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.position.set(CX, FLOOR + 0.012, CZ);
  mesh.name = 'coliseum-pit-walls';
  return mesh;
}
