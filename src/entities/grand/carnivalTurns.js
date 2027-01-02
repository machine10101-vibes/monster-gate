import { carveForm, ell, hoop, path, slab, toneAt, web } from '../giantForm.js';
import { greedyGeometry } from '../greedyMesh.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the Midnight Carnival's weapons call on for a turn (src/systems/carnivalProcs.js, drawn by src/engine/risers.js):
 * the bell and the puck, a horse off the roundabout, three cards, a club alight, a hoop of fire, a lamp. Each stands on y = 0,
 * 0.1 m to a unit, and faces +z.
 */
const U = 0.1, lamp = (c) => c | GLOW;
const carve = (K, box, shapes, paint, core = 0x181014) => () => {
  const m = carveForm({ K, box, shapes, paint: (q) => (q.d > 0 ? 0 : paint(q)), core, blend: 1 });
  return greedyGeometry(m.M, U / K, m.ox, m.oy, m.oz, 1, true);
};
const shaded = (ramp, q, more = 0) => toneAt(ramp, 0.46 + q.ny * 0.28 + q.nz * 0.1 - q.crease * 0.3 + more);
const GILT = [0x5a3a10, 0x8a6020, 0xb88830, 0xdcb050, 0xffdc8c], RED = [0x3c0a10, 0x64141c, 0x8c2028, 0xb43a3a, 0xd8645c];
const GREY = [0x54555e, 0x70727a, 0x8e9096, 0xaeaeb0, 0xcccac6], CREAM = [0x8a7a58, 0xb0a078, 0xd0c29a, 0xe8dcb8];
const both = (fn) => [fn(-1), fn(1)].flat();

/** A playing card, face to +z: `mark(x, y)` paints the middle of it. */
const card = (mark, ground, rim) => carve(2.2, [-6, 6, 0, 17, -1, 1], [slab('card', [0, 8.5, 0], [5, 7.8, 0.3], 0.4)], (q) => {
  const e = Math.min(5 - Math.abs(q.x), 7.8 - Math.abs(q.y - 8.5));
  if (q.nz < -0.5) return e < 1 || Math.abs(((q.x + q.y + 40) % 3) - 1.5) < 0.4 ? GILT[3] : 0x4a2a5c;
  return e < 0.8 ? rim : mark(q.x, q.y - 8.5) ?? ground;
});

export const TURNS = {
  bell: carve(2, [-8, 8, 0, 15, -8, 8], [
    ell('bell', [0, 7.4, 0], [4.3, 4.6, 4.3]), ell('bell', [0, 4, 0], [5, 3.6, 5]), ell('bell', [0, 2, 0], [6.2, 1.9, 6.2]), hoop('lip', [0, 1, 0], 6.4, 0.9), hoop('eye', [0, 12.6, 0], 1.4, 0.5, 'z'), ell('tongue', [0, 0.9, 0], [1.6, 1, 1.6]),
  ], (q) => (q.tag === 'tongue' ? 0x3a2a1a : q.tag === 'bell' && Math.abs(q.y - 4.6) < 0.5 ? RED[3] : shaded(GILT, q, q.tag === 'lip' ? 0.2 : Math.abs(q.y - 8.6) < 0.3 ? -0.3 : 0.06))),
  puck: carve(2, [-4, 4, 0, 4, -4, 4], [ell('puck', [0, 1.6, 0], [3, 1.5, 3], { hard: true })], (q) => (Math.abs(q.y - 1.6) < 0.4 ? lamp(0xffe08a) : shaded(RED, q, 0.1))),
  horse: carve(1.5, [-5, 5, 0, 31, -13, 13], [
    ell('hide', [0, 13, 0], [3, 3.4, 7]), path('hide', [[0, 14.6, 4.6], [0, 19.4, 7.4], [0, 21.6, 8.6]], 2.8, 1.7), ell('hide', [0, 21, 10.4], [1.5, 1.7, 3]),
    ...both((k) => [path('hide', [[k * 1.7, 11.6, 5], [k * 1.9, 9, 9], [k * 1.9, 5, 8.4]], 1.3, 0.8), path('hide', [[k * 1.7, 11.6, -5], [k * 1.9, 8, -8.4], [k * 1.9, 4.6, -11.4]], 1.5, 0.8), ell('hoof', [k * 1.9, 4.4, 8.6], [1.2, 1.1, 1.3]), ell('hoof', [k * 1.9, 4, -11.8], [1.2, 1.1, 1.3]), path('hide', [[k * 0.9, 22.4, 7.6], [k * 1.2, 24.6, 6.8]], 0.7, 0.3)]),
    web('mane', [0, 24, 7.6], [0, 17, 2], [0, 21.4, 6], [0, 15.4, 1], 0.9), web('mane', [0, 15, -6.4], [0, 14, -12.6], [0, 12, -6.4], [0, 7, -12], 0.9),
    slab('cloth', [0, 14, -0.4], [3.4, 3.4, 2.6], 1), ell('rose', [0, 15.4, 6.6], [3.1, 1.2, 1.2]), path('pole', [[0, 0, -0.4], [0, 31, -0.4]], 0.7, 0.7, { hard: true }),
  ], (q) => {
    if (q.tag === 'pole') return (Math.floor(q.y * 0.7 + Math.atan2(q.x, q.z + 0.4) * 0.5) & 1) === 0 ? GILT[4] : GILT[2];
    if (q.tag === 'hide') return q.z > 11.6 ? 0x4a4248 : Math.abs(q.nx) > 0.5 && q.z > 8.4 && q.z < 9.8 && q.y > 21.2 && q.y < 22.6 ? 0x140c0c : shaded(GREY, q, Math.sin(q.y * 1.3 + q.z * 0.7) * Math.sin(q.z * 1.1 - q.x) > 0.34 ? 0.24 : -0.06);
    return shaded(q.tag === 'cloth' || q.tag === 'rose' ? RED : GILT, q, q.tag === 'cloth' && q.y < 11.8 ? 0.5 : 0.1);
  }),
  cardstar: card((x, y) => { const a = Math.atan2(x, y); return Math.hypot(x, y) < 2.6 + Math.cos(a * 5) * 1.3 ? 0xb88830 : null; }, 0xe0d6ba, 0x8c2028),
  cardmoon: card((x, y) => (Math.hypot(x, y) < 3.8 && Math.hypot(x - 1.9, y - 0.4) > 3.1 ? 0xe8eef4 : null), 0x24305c, 0xdcb050),
  // The third: nothing on it but a black eye, and it is open.
  cardbad: card((x, y) => { const e = Math.hypot(x / 4, y / (2.6 - Math.abs(x) * 0.3)); return Math.hypot(x, y) < 1.1 ? lamp(0xff4a9a) : e < 1 ? 0xe0d6ba : Math.abs(x) < 0.5 && y < -3 && y > -6 ? lamp(0xff4a9a) : null; }, 0x140c1a, lamp(0xc03a86)),
  club: carve(2, [-3, 3, 0, 18, -3, 3], [path('haft', [[0, 1, 0], [0, 7, 0]], 0.6, 0.8, { hard: true }), ell('haft', [0, 1, 0], [1.1, 1, 1.1]), ell('club', [0, 10, 0], [1.9, 3.8, 1.9]), ell('fire', [0, 13.6, 0], [2.4, 2, 2.4]), path('fire', [[0, 13, 0], [0.5, 17.6, 0.3]], 1.9, 0.3)], (q) => (q.tag === 'fire' ? lamp(q.y > 15.4 ? 0xff8a1e : q.y > 13.6 ? 0xffc040 : 0xfff0b0) : q.tag === 'haft' ? 0x2c2028 : shaded(Math.floor(q.y / 1.6) & 1 ? RED : CREAM, q, 0.1))),
  hoop: carve(1.5, [-15, 15, 0, 7, -15, 15], [hoop('iron', [0, 1, 0], 11.6, 0.8), ...Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), h = 3.4 + (i % 3) * 1.1; return path('fire', [[c * 11.6, 1, s * 11.6], [c * 12.4, 1 + h * 0.5, s * 12.4], [c * 11.8, 1 + h, s * 11.8]], 1.5, 0.2); })], (q) => (q.tag === 'iron' && q.ny < 0.2 ? 0x3a2a24 : lamp(q.y > 4.2 ? 0xff6a18 : q.y > 2.4 ? 0xffa428 : 0xffe48a))),
  lamp: carve(2.4, [-5, 5, 0, 10, -5, 6], [slab('can', [0, 4.6, -1.4], [2.1, 2.1, 2.6], 0.8, { rot: [0.6, 0, 0] }), path('rim', [[0, 3.1, 0.8], [0, 2.3, 2]], 2.9, 3.1, { hard: true }), path('yoke', [[-2.8, 4.6, -1.4], [-2.6, 8, -1.4], [2.6, 8, -1.4], [2.8, 4.6, -1.4]], 0.5, 0.5, { hard: true }), ell('glass', [0, 1.7, 2.8], [2.2, 2.2, 2.2], { hard: true })], (q) => (q.tag === 'glass' ? lamp(0xfff4c8) : q.tag === 'can' ? shaded([0x141018, 0x241e2a, 0x38303e, 0x544a58], q) : shaded(GILT, q, 0))),
};
