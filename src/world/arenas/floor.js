import * as THREE from 'three';
import { hash2, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { Joiner, pieces, SKIN } from '../joinery.js';
import { ARENA_CENTRE, obstacleDistance } from '../../data/arenas.js';
import { lin } from '../denCraft.js';
import { coat, SPAN } from './floorPaint.js';
import * as FLOORS from './floors.js';
import { pixels } from './paint.js';
import { LINE_FINE, lineOf } from './skyline.js';

/**
 * Lays the painted floor of a coliseum (src/world/arenas/floorPaint.js) and builds the sides of the pits cut in it.
 */

const { x: CX, y: FLOOR, z: CZ } = ARENA_CENTRE;
/** Pixels to the metre: of the coat that is laid at once, and of the one that goes over it when the worker has it. */
const QUICK = 12;
const FINE = 40;
export const PIT_DEEP = { lava: 0.34, icewater: 0.24, pool: 0.2, grave: 1.15 };

function dress(mat, bytes, per) {
  const n = SPAN * per;
  const glow = bytes.length > n * n * 4;
  mat.map?.dispose();
  mat.emissiveMap?.dispose();
  if (!!mat.emissiveMap !== glow) mat.needsUpdate = true;
  mat.map = pixels(bytes.subarray(0, n * n * 4), n, n);
  mat.emissiveMap = glow ? pixels(bytes.subarray(n * n * 4), n, n) : null;
  mat.emissive.setHex(glow ? 0xffffff : 0);
}

/**
 * The floor of `arena` in the light of `lamps`, each { x, z, r, k, color }. A quick coat of it is there at once. `finish`
 * has the fine one painted in a worker, and the horizon `line` of its sky with it; it gives back what calls that off.
 */
export function paintFloor(arena, T, lamps) {
  const job = { arena: { id: arena.id, obstacles: arena.obstacles }, sun: T.mood.dir, lamps: lamps.map(({ color, ...l }) => ({ ...l, c: lin(color) })) };
  const mat = toonMaterial({ alphaTest: 0.5 });
  dress(mat, coat({ ...job, per: QUICK }, FLOORS[arena.id]), QUICK);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), mat);
  mesh.position.set(CX, FLOOR + 0.012, CZ);
  mesh.receiveShadow = true;
  mesh.name = 'coliseum-floor';
  const finish = (line) => {
    let worker = null;
    try {
      worker = new Worker(new URL('./floorWorker.js', import.meta.url), { type: 'module' });
    } catch {
      return () => {};
    }
    worker.onmessage = ({ data: { what, bytes } }) => {
      if (what === 'floor') { dress(mat, bytes, FINE); return; }
      line.value.dispose();
      line.value = lineOf(bytes, LINE_FINE);
      worker.terminate();
    };
    // Without a worker the quick coat has to do.
    worker.onerror = () => worker.terminate();
    worker.postMessage({ floor: { ...job, per: FINE }, line: { id: arena.id, low: T.dome.low, per: LINE_FINE } });
    return () => worker.terminate();
  };
  return { mesh, finish, pits: arena.obstacles.filter((o) => o.kind === 'pit'), stands: arena.obstacles.filter((o) => o.kind !== 'pit') };
}

/* ---------------------------------------------------- the sides of the pits ---------------------------------------------------- */

/** Round the edge of a pit, `step` metres at a time, its inside on the same hand all the way. */
function edgeOf(o, step) {
  const line = (pts) => pts.flatMap(([a, b]) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
  const arc = (r, a0, a1) => { const n = Math.max(3, Math.round((Math.abs(a1 - a0) * r) / step)); return Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]; }); };
  if (o.r1) {
    const [out, back] = [arc(o.r1, o.a0, o.a1), arc(o.r0, o.a1, o.a0)];
    return [...out.slice(0, -1), ...line([[out.at(-1), back[0]]]), ...back.slice(0, -1), ...line([[back.at(-1), out[0]]])];
  }
  if (o.r) return arc(o.r, 0, Math.PI * 2).slice(0, -1);
  const [c, s] = [Math.cos(o.a || 0), Math.sin(o.a || 0)];
  const at = (x, z) => [o.x + x * c + z * s, o.z - x * s + z * c];
  const P = [at(-o.hw, -o.hd), at(o.hw, -o.hd), at(o.hw, o.hd), at(-o.hw, o.hd)];
  return line(P.map((p, k) => [p, P[(k + 1) % 4]]));
}

/** What each pit is cut through, from its lip down: [depth from 0 to 1, colours], how long its stones are, and what of. */
const SIDES = {
  lava: { rows: [0, 0.4, 0.75, 1], tones: [[0x3a3238, 0x2c262c, 0x463c42], [0x4a2a24, 0x382226, 0x5a2e22], [0xa83c10, 0x8a2e0c, 0xc85418]], long: 0.42, stuff: SKIN.ROUGH, rough: 0.05 },
  icewater: { rows: [0, 0.3, 1], tones: [[0xeaf6fe, 0xdaecfa, 0xf6fbff], [0x9fd0ec, 0x86bfe2, 0xb4def4]], long: 0.5, stuff: SKIN.ICE, rough: 0.06 },
  pool: { rows: [0, 0.5, 1], tones: [[0x98a78e, 0x86957c, 0xa6b49a], [0x5f7258, 0x506350, 0x6c8062]], long: 0.46, stuff: SKIN.STONE, rough: 0.02 },
  grave: { rows: [0, 0.12, 0.42, 0.74, 1], tones: [[0x4c5a3c, 0x43503a, 0x566444], [0x5a4634, 0x4e3c2e, 0x66503c], [0x4a392c, 0x3f3026, 0x54422f], [0x32281f, 0x2a211b, 0x3a2e24]], long: 0.34, stuff: SKIN.EARTH, rough: 0.05 },
};

/** The sides of the pits, course under course from the edge the floor was cut along. */
export function pitSides(pits) {
  const K = new Joiner(77);
  pits.forEach((o, which) => {
    const { rows, tones, long, stuff, rough } = SIDES[o.piece];
    const deep = PIT_DEEP[o.piece] + 0.06;
    const E = edgeOf(o, long);
    const n = E.length;
    /** Out from the pit at the k-th place round it. */
    const away = (k) => {
      const [a, b] = [E[(k + n - 1) % n], E[(k + 1) % n]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      return obstacleDistance(o, E[k][0] + nx * 0.1, E[k][1] + nz * 0.1) > 0 ? [nx, nz] : [-nx, -nz];
    };
    const out = E.map((_, k) => away(k));
    // Ragged as it goes down, but no two courses let go of each other.
    const at = (k, j) => {
      const q = k % n;
      const off = j ? (hash2(q, j + which * 9, 78) - 0.7) * rough * 2 * (j / (rows.length - 1)) : 0.03;
      return [E[q][0] + out[q][0] * off, -deep * rows[j], E[q][1] + out[q][1] * off];
    };
    K.of(stuff);
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < n; k++) {
      const [a, b] = [out[k], out[(k + 1) % n]];
      const c = tones[j][Math.floor(hash2(k + j * 40, which, 79) * 3)];
      K.next();
      K.face([at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)], [-a[0] - b[0], 0, -a[1] - b[1]], shade(c, 0.94 + hash2(k, j, 80) * 0.12), { rims: [1, 1, 0, 1] });
    }
  });
  return pieces(K);
}
