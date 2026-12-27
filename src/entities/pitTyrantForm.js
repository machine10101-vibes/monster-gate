import { flame } from './cinderForm.js';
import { carveForm, clamp01, ell, horn, joinForms, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { fist, lit } from './manForm.js';
import { BLACKENED, BLOOD, DIM, FIRE, GATE, HOT, KERATIN, PALE, RAW, SCAR, bolt, gateC, hairC, hellish, isBolt, keratinC, leatherC, toothC } from './pitForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Malzagoth, the Pit Tyrant, carved (src/entities/pitTyrant.js moves him). What was under the Broken Seal. He is red, and black
 * where he has burnt, stooped under a hump of muscle with two wings folded behind it, on hooves with fire in the cleft of them;
 * his face is a long skull's with four eyes, and hellfire stands between the horns he is crowned with. He came up through the
 * Seal headfirst, and he wears it: five pieces of the stone round his neck, and the middle of it on his belt. There is one word on
 * it, over and over, and the word is please.
 *
 * One unit is TYRANT_U metres. He faces +z, his sword's hand is on +x.
 */
const { abs, max, min, sin, cos, sqrt, hypot, atan2, floor, PI } = Math;
export const TYRANT_U = 0.0385;
/** He is the biggest of them: the grain of him is finer, so that it is no coarser on the floor. */
const FINE = 1.42;

export const TYRANT_BONES = {
  hip: 27.2, waist: 2.4, neck: [0, 15.8, 7.6], shoulder: [13, 11.4, 0.6], arm: 11.8, grip: 13.6, wrist: 13.6, leg: [5, 0, 0], thigh: 12.8, shin: 11.8, sole: 2.6,
};

/** His own red; nobody else down there has it. */
const CRIMSON = [0x20060a, 0x3e0c11, 0x641619, 0x8c2622, 0xb03e2e, 0xd06a4b];
/** What the old folk cut the Seal from (`buildSealShard` in src/world/hellBones.js), and the gold in the letters. */
const STONE = [0x3f3833, 0x5e554e, 0x7c7268, 0x9a8f82, 0xb8ac9c, 0xd0c5b2];
const GOLD = 0xffd890 | GLOW;
const GILT = 0xd08c34 | GLOW;

/** His hide: `burnt` 0 red to 1 black. */
function redC(q, burnt = 0, more = 0, { scars = 1 } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const l = lit(q, more + (vnoise(x * 1.1, y * 0.36, z * 1.1, 681) - 0.5) * 0.14, { base: 0.52, top: 0.24, front: 0.1, fold: 0.44, mottle: 0.1, size: 2.2 });
  if (scars && vnoise(x * 0.14, y * 0.14, z * 0.14, 682) > 0.62 && abs(vnoise(x * 0.4 - y * 0.36, y * 0.1, z * 0.4, 683) - 0.5) < 0.026 * scars) return toneAt(SCAR, l * 0.8);
  const s = burnt + (vnoise(x * 0.34, y * 0.34, z * 0.34, 684) - 0.5) * 0.44;
  return toneAt(s > 0.55 ? BLACKENED : CRIMSON, l);
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const HULL = loft('hide', 'y', [
  [-3.8, 0, 0, 5.8, 4.4, 4.2], [0, 0, 0.2, 6, 4.7, 4.4], [3.6, 0, 0.8, 7.6, 5.6, 5.4], [7.6, 0, 1, 10.8, 6.8, 7.2], [11, 0, 0.6, 11.6, 6.4, 8], [13.4, 0, 0.4, 8.6, 5, 7.4], [15.4, 0, 0.8, 4.8, 3.6, 4.6],
]);
const HUMP = ell('hide', [0, 10.8, -4.4], [9.6, 6, 5.6]);
/** How far (x, y, z) is from him, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(HULL.d(x, y, z), HUMP.d(x, y, z), hypot((abs(x) - 5) / 1.7, y - 8.9, z - 4.4) - 3.2);
/** Where the fire in him shows: a rift down his breastbone, and the cracks that run out from it between his ribs. */
const rift = (x, y) => {
  const w = 0.7 * sin(y * 1.05) + 0.3 * sin(y * 2.3);
  let d = max(abs(x - w) - 0.34 - 0.5 * vnoise(y * 0.7, 1, 0, 685), 1.2 - y, y - 11.2);
  for (const [at, far, up] of [[3.4, 5, 0.12], [5.9, 6.6, 0.24], [10.4, 7.4, 0.3]]) {
    const u = abs(x);
    d = min(d, max(abs(y - at - up * u - 0.5 * sin(u * 1.3 + at)) - 0.36 * (1 - u / far), u - far));
  }
  return d;
};
const SPINES = [[-1.6, -4, 2.4, 0.7], [1.8, -4.6, 3.2, 0.85], [5.2, -6.6, 4.2, 1], [8.8, -9.2, 5.2, 1.15], [12.4, -9.2, 4.8, 1.1], [15, -6.4, 3.6, 0.9]];
const chest = () => ({
  K: 1.75, box: [-13, 13, -4.8, 21, -15.4, 12.4], blend: 1.6, core: CRIMSON[0],
  shapes: [
    HULL, HUMP, pair(ell('hide', [5, 8.9, 4.4], [5.4, 3.5, 3])), path('hide', [[0, 11.8, 0], [0, 15.6, 6]], 5.2, 4.6),
    ...[[0.2, 1.9], [2.7, 2.1], [5.1, 2.2]].map(([y, w]) => pair(ell('hide', [w, y, 4.9], [w, 1.3, 1.2]))),
    pair(path('hide', [[10.6, 9, -1.4], [8.8, 3.6, 0.4], [6.8, -1, 1.2]], 2, 1.1)), pair(ell('hide', [5.4, 9.2, -8.4], [3.2, 3.2, 2.6])),
    ...[1.4, 3.6, 5.8].map((y, i) => pair(path('hide', [[4.4 + i * 0.5, y - 0.6, 5], [7.2 + i * 0.6, y + 0.4, 3]], 0.85, 0.7))),
    ...SPINES.map(([y, z, l, r]) => horn('horn', [0, y, z], [0, 0.55, -1], l, r, [0, 1, 0])),
  ],
  paint(q) {
    if (q.tag === 'horn') return keratinC(q, 7);
    if (q.d > 0) return 0;
    if (q.z > 2.5 && q.nz > 0.1) {
      const d = rift(q.x, q.y);
      if (d < 0) return hellish(0.42 - d * 0.9 + (vnoise(q.x, q.y * 0.6, 2, 686) - 0.5) * 0.4);
      if (d < 0.55) return toneAt(BLACKENED, 0.3);
    }
    return redC(q, 0.32 - 0.62 * q.nz + (q.z < -4 ? 0.3 : 0), 0.04);
  },
});

const PELVIS = loft('hide', 'y', [[-6.4, 0, 0, 2.8, 3.2, 3], [-3.4, 0, 0, 5.8, 4.8, 4.6], [0, 0, 0, 6.8, 5.2, 5], [2.8, 0, 0, 6.4, 5, 4.7]]);
const hips = () => ({
  K: 1.75, box: [-9.4, 9.4, -7.6, 3.8, -8, 8], blend: 1, core: BLACKENED[0],
  shapes: [
    PELVIS,
    { tag: 'belt', hard: true, d: (x, y, z) => max(PELVIS.d(x, min(y, 2), z) - 0.85 - bolt(atan2(x, z) * 7, y - 0.7, 2.6, 0.62), abs(y - 0.7) - 1.7) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(PELVIS.d(x, min(y, 2), z) - 1.3, abs(abs(y - 0.7) - 1.6) - 0.42) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? redC(q, 0.9) : q.tag === 'rim' ? gateC(q, 0.16, 0.9) : isBolt(atan2(q.x, q.z) * 7, q.y - 0.7, 2.6, 0.62) ? gateC(q, 0.24, 2) : gateC(q, -0.12, 0.74)),
});

/** Before him and behind him, a black hide off something nobody has a name for, burning along the hem. */
const HANG = loft('hang', 'y', [[-23, 0, 0.8, 9, 7.8, 9], [-11, 0, 0.4, 8.4, 7, 7.2], [0, 0, 0.2, 7.7, 6.1, 5.8], [1, 0, 0.2, 7.7, 6.1, 5.8]]);
const CLOAK = [0x0d0708, 0x1c0c10, 0x311218, 0x4a1a1f, 0x662a2a];
const hem = (x, z) => -16.4 - (z > 0 ? 3.4 : 0) + 0.44 * abs(x) + 1.9 * abs(((x * 0.62 + 40) % 1) - 0.5) + 1.3 * vnoise(x * 0.9, z > 0 ? 1 : 5, 0, 687);
const skirts = () => ({
  K: 1.75, box: [-6, 6, -22.4, 0.6, -10.4, 9.6], blend: 0.2, core: BLACKENED[0],
  shapes: [{ tag: 'hang', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - 0.22 * sin(x * 2.1)) - 0.42, abs(x) - 4.7 - y * -0.03, hem(x, z) - y, y - 0.2, 2 - abs(z)) }],
  paint(q) {
    if (q.d > 0) return 0;
    const up = q.y - hem(q.x, q.z);
    if (up < 0.55) return up < 0.3 ? FIRE : BLOOD;
    if (up < 1.7) return vnoise(q.x * 1.6, q.y * 1.6, q.z, 688) > 0.62 ? DIM : BLACKENED[0];
    if (abs(q.x) > 4) return gateC(q, 0.04, 0.8);
    return toneAt(CLOAK, lit(q, -0.04 + 0.16 * sin(q.x * 2.1) - (up < 4 ? 0.16 : 0), { mottle: 0.16, size: 1.6 }));
  },
});

/* ------------------------------------------------------------ the Seal ------------------------------------------------------------ */

/** One word, as they wrote it: four strokes wide and five high to a letter, and two dots after it. */
const LETTERS = ['x.xx xx.. x... xx.. x.xx', 'xx.. x.x. x... x... x...', 'x..x xxxx x..x x..x x..x', 'xx.. x.xx xx.. x.xx x...', 'xx.. .x.. .xx. ..x. ..xx', 'x..x xxxx x..x x..x x..x', '.... .x.. .... .x.. ....'].map((l) => l.split(' '));
/** How the ring is broken: [from, to] in turns round it from before him; how wide it is, and where the word stands. */
export const SEAL = { in: 6.7, out: 12.4, mid: 9.6, parts: [[0.01, 0.2], [0.215, 0.42], [0.435, 0.6], [0.615, 0.79], [0.805, 0.99]] };
/** It goes twice round. */
const PX = (2 * PI * SEAL.mid) / (LETTERS.length * 2 * 5);
/** Whether `u` along the word and `v` up from its foot is on a stroke of it. */
const written = (u, v) => {
  const k = floor(u / (PX * 5));
  const i = floor(u / PX - k * 5);
  const j = floor(v / PX);
  return i >= 0 && i < 4 && j >= 0 && j < 5 && LETTERS[((k % 7) + 7) % 7][4 - j][i] === 'x';
};
const SHARD = SEAL.parts.map(([a, b]) => { const c = (a + b) * PI; return [sin(c) * SEAL.mid, cos(c) * SEAL.mid, c]; });
/** Where each piece's own middle is, in the ring: [x, z, how far round]. */
export const SHARDS = SHARD;
const rough = (x, y, z, k) => (vnoise(x * 0.8, y * 0.8, z * 0.8, 689 + k) - 0.5) * 1.5;
const shard = (i) => () => {
  const [cx, cz, c] = SHARD[i];
  const half = (SEAL.parts[i][1] - SEAL.parts[i][0]) * PI;
  const turn = (x, z) => { const a = atan2(x + cx, z + cz) - c; return a - 2 * PI * Math.round(a / (2 * PI)); };
  const reach = SEAL.out * min(1, half) + 1.4;
  return {
    K: 1.95, box: [-reach, reach, -1.6, 1.7, -reach, reach], blend: 0.1, core: STONE[1],
    shapes: [{
      tag: 'stone', hard: true,
      d(x, y, z) {
        const r = hypot(x + cx, z + cz);
        const jag = rough(x, y, z, i);
        const rim = r > SEAL.out - 0.7 || r < SEAL.in + 0.6 ? 0.55 : 0;
        return max(abs(y) - 0.95 - (y > 0 ? rim : 0), SEAL.in - r + jag * 0.5, r - SEAL.out + jag * 0.3, (abs(turn(x, z)) - half) * r + 0.35 + jag);
      },
    }],
    paint(q) {
      if (q.d > 0) return 0;
      const r = hypot(q.x + cx, q.z + cz);
      if (q.ny > 0.4 && q.y > 0.3) {
        // Read from outside, as whoever was meant to read it would have stood.
        if (written((atan2(q.x + cx, q.z + cz) + 0.2) * SEAL.mid, SEAL.mid + 2.5 * PX - r)) return r > SEAL.mid ? GILT : GOLD;
        if (abs(r - SEAL.out + 0.7) < 0.26 || abs(r - SEAL.in - 0.6) < 0.26) return STONE[1];
      }
      return toneAt(STONE, lit(q, vnoise(q.x * 0.5, q.y, q.z * 0.5, 690) > 0.7 ? -0.16 : 0.06, { base: 0.5, top: 0.3, front: 0.08, mottle: 0.24, size: 1.8 }));
    },
  };
};
/** The middle of it: the first letter, and that one large. */
export const BOSS_R = 4.3;
const boss = () => ({
  K: 2, box: [-5, 5, -1.4, 1.8, -5, 5], blend: 0.1, core: STONE[1],
  shapes: [{ tag: 'stone', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(y) - 0.8 - (r > BOSS_R - 0.8 && y > 0 ? 0.5 : 0), r - BOSS_R + rough(x, y, z, 7) * 0.24); } }],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.ny > 0.4 && q.y > 0.3) {
      const [i, j] = [floor((q.x + 2) / 1), floor((2.5 - q.z) / 1)];
      if (i >= 0 && i < 4 && j >= 0 && j < 5 && LETTERS[0][4 - j][i] === 'x') return GOLD;
      if (abs(hypot(q.x, q.z) - BOSS_R + 0.8) < 0.3) return STONE[1];
    }
    return toneAt(STONE, lit(q, 0.06, { base: 0.5, top: 0.3, front: 0.08, mottle: 0.24, size: 1.8 }));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const GREAT = [[3, 6.4, 0.2], [6.8, 8, -1.8], [10.4, 11, -1.6], [11.9, 15, 0.8], [10.8, 18.6, 4]];
const CROWN = [[[0, 7.4, 2.4], [0, 11, 1.6], [0, 13.6, 2.8]], [[1.9, 7.2, 1.4], [3.4, 10.4, 0.8], [3.6, 12.6, 1.9]], [[3.3, 6.8, -2], [5, 10, -3.6], [5.2, 12.4, -3.2]]];
const EYES = [[2.3, 3.9, 5.8, 1.3, 0.62], [3.5, 2.8, 4.6, 0.85, 0.44]];
const LIP = [[3, 3.5], [4.6, 3.1], [6.2, 2.7], [7.8, 2.2]];
const head = () => ({
  K: 2.05, box: [-14.4, 14.4, -7.4, 19.6, -9.4, 12.4], blend: 1, core: CRIMSON[0],
  shapes: [
    path('hide', [[0, -3.4, -4.4], [0, 1, -1.2]], 4.4, 4), ell('hide', [0, 3.7, 0], [4.3, 4, 4.8]), pair(ell('hide', [3.3, 1.5, 2.6], [1.7, 1.7, 2.8])),
    loft('hide', 'z', [[1, 0, 2.2, 3.8, 2.6, 2.2], [4, 0, 1.9, 3.2, 2.4, 1.9], [7, 0, 1.5, 2.5, 1.7, 1.4], [9.6, 0, 1.1, 2, 1.2, 1.1]]),
    // Black horn over the brow and down the nose, as a ram's is.
    path('brow', [[0, 7, 2.6], [0, 5.2, 5], [0, 3.7, 7.8], [0, 2.5, 10.2]], 1.5, 0.85), pair(path('brow', [[0.5, 4.5, 6.4], [2.4, 5.1, 5.6], [4.8, 6, 2.6]], 0.85, 0.95)), pair(path('brow', [[2.9, 3.5, 5.3], [4.6, 3.5, 3.2]], 0.5, 0.55)),
    ...EYES.map(([x, y, z, w, h]) => pair(ell('eye', [x, y, z], [w, h, 0.7], { rot: [0, 0.4, 0.36], hard: true }))),
    pair(path('horn', GREAT, 2.35, 0.3, { hard: true, pow: 1.15 })), path('horn', CROWN[0], 1, 0.22, { hard: true }), ...CROWN.slice(1).map((p) => pair(path('horn', p, 1, 0.22, { hard: true }))),
    pair(horn('horn', [4.4, 1.6, 1.4], [1, -0.2, -0.3], 5.2, 1.1, [0.4, 2.4, 0.6])), pair(horn('horn', [3.8, -0.4, 0.6], [1, -0.5, -0.2], 3.4, 0.8, [0.2, 1.2, 0.4])),
    // No lips: all his teeth show, all the way back.
    ...LIP.map(([z, w], i) => pair(path('tooth', [[w - 0.5, 0.7, z], [w - 0.35, -0.9 - (i % 2) * 0.5, z + 0.2]], 0.56, 0.14, { hard: true }))), pair(path('tooth', [[1.5, 0.9, 9.2], [1.75, -1.4, 9.9], [1.6, -3.2, 9.7]], 0.72, 0.15, { hard: true })), pair(path('tooth', [[0.5, 0.6, 10.1], [0.5, -0.8, 10.3]], 0.44, 0.14, { hard: true })),
    ...[[6.2, -4, 4], [3.4, -5.4, 4.4], [0.4, -7, 4.2]].flatMap(([y, z, l]) => [horn('quill', [0, y, z], [0, 0.4, -1], l, 0.8, [0, -0.8, 0]), pair(horn('quill', [2.1, y - 0.6, z + 0.6], [0.5, 0.3, -1], l * 0.8, 0.7, [0, -0.8, 0]))]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const x = abs(q.x);
    if (q.tag === 'horn') return x > 2.8 && q.shape.along(q.x, q.y, q.z) < 0.7 && vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 691) > 0.76 && q.y > 6 ? DIM : keratinC(q, x > 6 || q.y > 9 ? 12 : 6, 0.08, 1);
    if (q.tag === 'quill') return keratinC(q, 0, 0.06, 0.7);
    if (q.tag === 'tooth') return toothC(q);
    if (q.tag === 'eye') return q.nz > -0.2 ? (x < 3 && hypot(x - 2.05, (q.y - 3.95) * 0.7) < 0.36 ? 0x1c0306 : PALE) : HOT;
    if (q.tag === 'brow') return q.z > 9 && hypot(x - 0.75, (q.y - 2.1) * 0.9) < 0.46 ? DIM : toneAt(KERATIN, lit(q, 0.02 - (((q.z * 0.9 + q.y * 0.5) % 1) + 1) % 1 * 0.14, { base: 0.36, top: 0.3, front: 0.1 }));
    // The roof of his mouth, and what lights it.
    if (q.ny < -0.4 && q.z > 0 && q.y < 0.8 && x < 3) return q.z < 5 ? hellish(0.7 - q.z * 0.12) : RAW[1];
    for (const [ex, ey, ez, w] of EYES) if (hypot((x - ex) / (w * 1.55), (q.y - ey) / (w * 1.05), (q.z - ez) / 2.2) < 1) return toneAt(BLACKENED, lit(q, -0.2));
    if (q.y < 0.9 && q.z > 1.6 && q.z < 10) return toneAt(RAW, lit(q, 0.02));
    return redC(q, 0.16 + (q.z < -1 ? 0.5 : 0) + (q.z > 6 ? 0.36 : 0), 0.06, { scars: 1.4 });
  },
});
const JAW = [0, 0.1, 0.6];
const jaw = () => ({
  K: 2.05, box: [-4.4, 4.4, -8.6, 4.6, -2, 12], blend: 0.8, core: RAW[0],
  shapes: [
    loft('hide', 'z', [[-0.6, 0, -1.4, 3, 0.7, 1.8], [2.6, 0, -1.9, 2.8, 0.5, 1.8], [6, 0, -2.1, 2.2, 0.5, 1.5], [8.8, 0, -1.9, 1.6, 0.6, 1.2]]), pair(path('hide', [[3.1, 1, -0.2], [2.9, -1.2, 1.8]], 1.25, 1.2)),
    ell('gullet', [0, -1.5, 3], [1.9, 0.55, 3.6], { hard: true }),
    ...LIP.map(([z, w], i) => pair(path('tooth', [[w - 0.8, -1.7, z + 0.2], [w - 0.7, 0.1 + (i % 2) * 0.4, z + 0.4]], 0.5, 0.14, { hard: true }))), pair(path('tooth', [[1.3, -1.7, 8.4], [2.3, 0.6, 9.4], [2.7, 3, 9.2]], 0.72, 0.15, { hard: true })),
    // A beard of horn.
    horn('horn', [0, -3, 8], [0, -1, 0.5], 5, 0.95, [0, 0, 0.8]), pair(horn('horn', [1.4, -3.2, 6.2], [0.14, -1, 0.3], 4, 0.85, [0, 0, 0.6])), pair(horn('horn', [2.2, -3.1, 4], [0.3, -1, 0.1], 3, 0.75, [0, 0, 0.5])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'horn') return keratinC(q, 6);
    if (q.tag === 'tooth') return toothC(q);
    if (q.tag === 'gullet' || (q.ny > 0.5 && q.y > -2.4 && abs(q.x) < 1.6)) return hellish(0.92 - q.z * 0.09);
    if (q.y > -2.2) return toneAt(RAW, lit(q, 0.02));
    return redC(q, 0.3 + (q.z > 5 ? 0.36 : 0), 0.02);
  },
});
const crown = () => ({
  K: 1.9, box: [-5, 5, -0.8, 13, -4.6, 3.6], blend: 0.1, core: FIRE,
  shapes: [flame(0, 0, -0.6, 11.6, 1.9, 0.3, -0.8, 1), flame(-1.9, 0, -0.4, 8, 1.3, -0.6, -0.4, 2), flame(1.9, 0, -0.6, 8.6, 1.35, 0.6, -0.7, 3), flame(-0.8, 0, -2.4, 7.4, 1.2, -0.4, -1, 4), flame(1, 0, 1, 6.4, 1.1, 0.3, 0.2, 5)],
  paint: (q) => (q.d > 0 ? 0 : hellish(1.02 - q.shape.along(q.x, q.y, q.z) * 0.86 + (vnoise(q.x * 0.7, q.y * 0.3, q.z * 0.7, 692) - 0.5) * 0.3)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.75, box: [-9.6, 9.6, -13, 9, -7, 6], blend: 1.2, core: CRIMSON[0],
  shapes: [
    ell('hide', [s * 0.4, -0.8, 0], [4.7, 5, 4.8]), loft('hide', 'y', [[-12.2, 0, 0, 2.6, 2.7, 2.6], [-8, 0, 0.2, 3.1, 3.5, 3], [-4, s * 0.3, 0.1, 3.6, 3.8, 3.7], [0, s * 0.4, 0, 3.8, 4, 4]]), ell('hide', [0, -6, 2], [2.4, 3.6, 2.2]), ell('hide', [s * 0.6, -5.4, -2], [2.5, 3.8, 2]),
    horn('horn', [s * 2.8, 2.4, 0.8], [s * 0.7, 1, 0], 6.4, 1.4, [0, 0.6, 0.6]), horn('horn', [s * 4, 0, 1.8], [s, 0.5, 0.2], 4.2, 1.1, [0, 1, 0.4]), horn('horn', [s * 3.2, 1.2, -2.8], [s * 0.7, 0.8, -0.7], 5, 1.15, [0, 1, 0]),
  ],
  paint: (q) => (q.tag === 'horn' ? keratinC(q, 7) : redC(q, 0.3 - 0.45 * q.nz + ramp01(-6, -13, q.y) * 0.4 + ramp01(0, 4, q.y) * 0.3)),
});
const FOREARM = loft('hide', 'y', [[-13, 0, 0, 2, 2.1, 2], [-9, 0, 0.1, 2.5, 2.7, 2.5], [-4, 0, 0.2, 3.5, 3.6, 3.4], [-0.6, 0, 0, 3.2, 3.2, 3.2], [2, 0, 0, 2.4, 2.5, 2.4]]);
/** Black plates down the outside of it, each over the next. */
const LAMES = [[-0.4, -4.6], [-3.4, -8], [-6.8, -11.6]];
const fore = (s) => ({
  K: 1.8, box: [-6, 6, -14.2, 4.6, -9.4, 5.4], blend: 0.8, core: BLACKENED[0],
  shapes: [
    FOREARM,
    ...LAMES.map(([a, b], i) => ({ tag: 'plate', hard: true, i, d: (x, y, z) => { const t = (a - y) / (a - b); const side = s * x * 0.9 - z * 0.5; return max(abs(FOREARM.d(x, y, z) - 0.35 - 0.75 * clamp01(t)) - 0.42, y - a, b - y + 1.4 * clamp01(1 - side / 2.4), 0.5 - side); } })),
    horn('horn', [0, 1, -2.6], [s * 0.1, 0.5, -1], 6.2, 1.3, [0, 1.6, 0]), horn('horn', [s * 2.8, -6.6, -1.8], [s * 0.8, 0.5, -0.7], 3.6, 0.9, [0, 0.8, 0]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? keratinC(q, 6) : q.tag === 'plate' ? toneAt(KERATIN, lit(q, -0.06 + 0.16 * ((LAMES[q.shape.i][0] - q.y) / 4), { base: 0.36, top: 0.34, front: 0.1, mottle: 0.14 })) : redC(q, 0.5 - 0.3 * q.nz + ramp01(-3, -12, q.y) * 0.5)),
});
/** The right is shut on the sword; the left has a claw on every finger. */
const HAND = 1.85;
const FINGERS = [[-2.9, 0.7], [-1, 0], [1, 0], [2.9, 0.7]];
const hand = (s) => (s > 0
  ? { K: 1.8, box: [-4.6, 4.6, -5, 4.6, -4.4, 4.6], blend: 0.5, core: BLACKENED[0], shapes: fist(1, HAND), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.84 ? KERATIN[2] : redC(q, 1, q.crease > 0.5 ? -0.2 : 0.06, { scars: 0 })) }
  : {
    K: 1.85, box: [-3.6, 6.4, -12, 3, -5.4, 7.4], blend: 0.7, core: BLACKENED[0],
    shapes: [
      path('hide', [[0, 2, 0], [0, 0, 0]], 2.2, 2.4), slab('hide', [0, -1.8, 0], [1.6, 2.6, 3.5], 1, { hard: false }),
      ...FINGERS.flatMap(([z, up]) => [path('finger', [[0, -3.4, z], [-0.4, -5.6 + up, z * 1.14], [0.5, -7.6 + up, z * 1.2]], 1.08, 0.85), path('claw', [[0.4, -7.3 + up, z * 1.2], [1.5, -9 + up, z * 1.24], [3, -10.6 + up, z * 1.26]], 0.86, 0.14, { hard: true })]),
      path('finger', [[0.2, -0.8, 2.8], [1.3, -3, 4.4]], 1.15, 0.92), path('claw', [[1.2, -2.8, 4.3], [2.2, -4.8, 5.2], [3.6, -6.4, 5.4]], 0.84, 0.14, { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? keratinC(q, 0, 0.12, 1) : q.nx > 0.6 && q.y < 0 ? toneAt(RAW, lit(q, -0.12)) : redC(q, 0.9, 0.04, { scars: 0 })),
  });

const TAU = 2 * PI;
/** Black hair in points. */
const tuft = (a, y, r, len, thick, out = 0.5) => path('hair', [[sin(a) * r, y, cos(a) * r], [sin(a) * (r + out), y - len * 0.5, cos(a) * (r + out)], [sin(a) * (r + out * 0.7), y - len, cos(a) * (r + out * 0.7)]], thick, 0.2, { hard: true });
const thigh = (s) => ({
  K: 1.7, box: [-7.4, 7.4, -17, 4, -7.2, 8.6], blend: 1, core: BLACKENED[0],
  shapes: [
    loft('hide', 'y', [[-13.4, 0, 0.6, 3, 3.1, 3], [-8.4, 0, 0.8, 3.9, 4.5, 4], [-3.6, s * 0.3, 0.3, 4.6, 5, 4.7], [0.4, s * 0.3, 0, 4.1, 4.4, 4.4], [2.8, 0, 0, 2.2, 2.4, 2.4]]),
    ...Array.from({ length: 11 }, (_, i) => tuft((i / 11) * TAU, -8.8 - (i % 2) * 1.2, 3.4, 5.8, 1.15, 0.7)), horn('horn', [0, -12, 3.4], [0, 0.5, 1], 4.2, 1.15, [0, 1.4, 0]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? keratinC(q, 5) : q.tag === 'hair' ? hairC(q, q.x * 1.7 + q.z * s) : redC(q, 0.28 - 0.4 * q.nz + ramp01(-1, -9, q.y) * 0.6)),
});
const shin = () => ({
  K: 1.75, box: [-5, 5, -13.2, 3.6, -10, 5], blend: 1, core: BLACKENED[0],
  shapes: [
    // Forward from the hock, as a beast's is.
    path('hair', [[0, 0.8, 0.4], [0, -3.2, -0.6], [0, -6, -2.5]], 3, 2.1), path('hide', [[0, -6, -2.5], [0, -9.4, -1.2], [0, -12, 0]], 2, 1.85), horn('horn', [0, -5, -4], [0, 0.5, -1], 4.6, 1.1, [0, 1.6, 0]),
    ...[PI - 0.6, PI + 0.6, PI].map((a, i) => path('hair', [[sin(a) * 1.4, -4.6 - i * 0.5, -3], [sin(a) * 2, -7.6, -4.8], [sin(a) * 1.6, -10.2 - i * 0.6, -5]], 1.5, 0.25, { hard: true })), ...[-1.2, 1.2, 0, -2, 2].map((a, i) => tuft(a, -1.6 - (i % 2) * 0.5, 2.1, 4.4, 0.95)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? keratinC(q, 5) : q.tag === 'hair' ? hairC(q, q.x * 1.7 + q.z) : redC(q, 1, 0.04, { scars: 0 })),
});
const foot = (s) => ({
  K: 1.85, box: [-5.4, 5.4, -3, 3.4, -5.4, 7.6], blend: 0.4, core: KERATIN[0],
  shapes: [
    ell('hair', [0, 0.8, -0.2], [2.8, 2.3, 2.9]), ...[0.6, 1.9, 3.14, -1.9, -0.6].map((a) => tuft(a, 1.4, 1.7, 3.4, 1.05, 0.6)),
    ...[-1, 1].map((k) => loft('hoof', 'y', [[-2.7, k * 2.02, 1.5, 1.75, 4.6, 3.2], [-1, k * 1.8, 1.1, 1.6, 3.9, 2.9], [1.2, k * 1.3, 0.6, 1.3, 2.5, 2.4]], { hard: true })), slab('cleft', [0, -1.4, 1.9], [0.5, 1.2, 3.2], 0.3, { hard: true }),
  ].map((o) => ({ ...o, d: (x, y, z) => max(o.d(x, y, z), -2.61 - y) })),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? hairC(q, q.x * 1.8 + q.z * s) : q.tag === 'cleft' ? hellish(0.74 - (q.y + 1.4) * 0.2) : toneAt(KERATIN, clamp01(lit(q, 0.02, { top: 0.3 }) - (((q.y + 9) * 0.8) % 1 < 0.3 ? 0.1 : 0) + (q.y < -2 ? 0.14 : 0)))),
});

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

/** How long each joint of it is, and how thick it is at the root of each and at the end. */
export const TAIL = { long: [6.6, 6.6, 6.4, 6.2, 6, 5.6], thick: [3, 2.55, 2.1, 1.7, 1.35, 1.05, 0.8], at: [0, -1.6, -3.8] };
const tail = (i) => () => {
  const [L, a, b] = [TAIL.long[i], TAIL.thick[i], TAIL.thick[i + 1]];
  const last = i === TAIL.long.length - 1;
  return {
    K: 1.8, box: [last ? -5 : -3.6, last ? 5 : 3.6, -3.4, 5.4, last ? -L - 9.4 : -L - 2.4, 3.2], blend: 0.4, core: BLACKENED[0],
    shapes: [
      path('hide', [[0, 0, 0], [0, 0, -L]], a, b), ...[0.12, 0.62].map((t) => horn('horn', [0, a * 0.8 - (a - b) * t, -L * t], [0, 1, -0.7], 1.5 + a * 0.55, 0.3 + a * 0.2, [0, 0, -0.6])),
      // It ends in a blade.
      ...(last ? [{ tag: 'blade', hard: true, d: (x, y, z) => { const t = (-z - L + 0.6) / 9; const w = t < 0 || t > 1 ? 0 : 4.1 * sin(PI * t ** 0.62) ** 0.9 * (1 - 0.3 * t); return max(abs(y) - 0.22 - 0.5 * clamp01(1 - abs(x) / max(w, 0.1)), (abs(x) - w) * 0.6, -t * 9, (t - 1) * 9); } }] : []),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? keratinC(q, 4) : q.tag === 'blade' ? toneAt(KERATIN, clamp01(0.26 + abs(q.x) * 0.16 + q.ny * 0.14)) : redC(q, 0.5 + i * 0.12 - q.ny * -0.2, q.ny < -0.4 ? 0.12 : 0, { scars: 0 })),
  };
};

/* ------------------------------------------------------------ his wings ------------------------------------------------------------ */

const bones = { arm: 13, fore: 19 };
const wingBone = (L, r0, r1, spurs) => () => ({
  K: 1.75, box: [-2.8, L + 2, -5.6, 5.6, -5.6, 5.8], blend: 0.8, core: BLACKENED[0],
  shapes: [path('hide', [[0, 0, 0], [L * 0.4, 0, 0.5], [L, 0, 0]], r0, r1), ell('hide', [L * 0.3, 0, -0.4], [L * 0.3, r0 * 1.12, r0 * 1.2]), ...spurs.map(([x, l]) => horn('horn', [x, 0.2, r1 * 0.8], [0.3, 0.3, 1], l, 0.8, [-1, 0, 0]))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? keratinC(q, 4) : redC(q, 0.72 + q.x * 0.01, 0.02, { scars: 0 })),
});
const wingHand = () => ({
  K: 1.85, box: [-3.4, 9, -3.4, 4.4, -3.6, 9.4], blend: 0.7, core: BLACKENED[0],
  shapes: [ell('hide', [0.4, 0, 0], [2.4, 1.9, 2.3]), path('claw', [[0.4, 0.2, 1.2], [2.2, 0.8, 4.8], [5.2, 0.6, 7.6]], 1.25, 0.18, { hard: true }), path('claw', [[1.6, 0.6, 0.6], [4.2, 1.6, 2.4], [6.8, 1.6, 3.2]], 0.85, 0.16, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? keratinC(q, 5, 0.1, 1) : redC(q, 0.8, 0, { scars: 0 })),
});
const SKIN = [0x14060b, 0x230910, 0x360d16, 0x4e141c, 0x6c1e22];
const RAYS = [0x141014, 0x221a1e, 0x352a2c, 0x4d4040];
const frac = (v) => v - floor(v);
const h1 = (i, s) => frac(sin(i * 127.1 + s * 311.7) * 43758.5453);
/** What they are made of (src/entities/dragonSail.js): thin red skin, burnt through here and there and still burning along the hem. */
export const WINGS = {
  ...bones, long: [38, 37, 31, 23], wide: [0, 0.5, 1.02, 1.56], shut: [0.04, 0.1, 0.17, 0.25], thick: (t) => 1.02 - 0.66 * t, flank: [3.2, -1, -15.4], web: [7, 11], apron: [8, 9], torn: 0.42,
  skin({ p, i, j, u, v }) {
    const nv = p < 3 ? 11 : 9;
    const r = h1(i + p * 31 + j * 57, 5);
    if (j >= nv - 1) return r > 0.5 ? FIRE : BLOOD;
    if (j === nv - 2) return r > 0.7 ? BLOOD : r > 0.4 ? DIM : SKIN[0];
    if (h1(i * 3 + p * 17 + j * 29, 9) > 0.975) return DIM;
    return toneAt(SKIN, clamp01(0.14 + 0.56 * sin(u * PI) * (0.4 + 0.6 * v) + (r - 0.5) * 0.24 - (v > 0.8 ? 0.2 : 0)));
  },
  horn: ({ r, j, f }) => RAYS[max(0, min(3, floor(0.8 + h1(r * 13 + j * 7 + f, 45) * 1.8 + (f === 0 ? 0.8 : 0))))],
};
/** Where they grow from his back. */
export const RACK = [0, 9.8, -8.6];
export const ROOTS = [5, 0, 0];

/* ------------------------------------------------------------ Hellcleave ------------------------------------------------------------ */

const [HEEL, TIP] = [9, 46];
const NICKS = [[15, 0.8, 0.7], [23.6, 1.2, 1.1], [30.4, 0.7, 0.6]];
/** Half as wide as it is, at `y`: narrow in the middle, broad where it bites. */
const wide = (y, side) => {
  const w = 3.9 - 0.9 * ramp01(HEEL, 22, y) + 1.9 * ramp01(24, 37, y);
  const point = y > 38 ? sqrt(clamp01((TIP - y) / 8)) : 1;
  return w * point - max(0, ...NICKS.map(([at, r, deep], i) => ((i % 2 ? 1 : -1) === side ? deep * (1 - ((y - at) / r) ** 2) : 0)));
};
const core = (y) => 0.62 + 0.2 * sin(y * 0.8) + 0.4 * ramp01(26, 36, y);
export const SWORD = { heel: HEEL, tip: TIP, butt: -11, wide: 4.6 };
const sword = () => ({
  K: 1.85, box: [-3.4, 3.4, -12, TIP + 0.4, -10.4, 10.4], blend: 0.2, core: GATE[0], skin: 0.8,
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const e = wide(y, z > 0 ? 1 : -1) - abs(z); const slot = abs(z) < core(y) && y > 11 && y < 39.5 ? 0.34 : 0; return max(abs(x) - 0.2 - 0.75 * clamp01(e / 2.4) + slot, -e, HEEL - 2 - y, y - TIP) * 0.8; } },
    // Two horns round a skull that burns.
    pair({ ...path('horn', [[0, 5.4, 1.6], [0, 4.6, 5.4], [0, 7, 8.6], [0, 11.4, 9]], 1.5, 0.22, { hard: true }), d: (() => { const h = path('', [[0, 5.4, 1.6], [0, 4.6, 5.4], [0, 7, 8.6], [0, 11.4, 9]], 1.5, 0.22); return (x, y, z) => h.d(x, y, abs(z)); })(), along: (() => { const h = path('', [[0, 5.4, 1.6], [0, 4.6, 5.4], [0, 7, 8.6], [0, 11.4, 9]], 1.5, 0.22); return (x, y, z) => h.along(x, y, abs(z)); })() }),
    ell('skull', [0, 7.4, 0], [2.4, 2.5, 2.5], { hard: true }), slab('skull', [0, 4.9, 0], [1.9, 1.3, 1.7], 0.5, { hard: true }),
    path('grip', [[0, -7, 0], [0, 4, 0]], 1.05, 1.1, { hard: true }), ...[-6.6, 3.6].map((y) => ell('band', [0, y, 0], [1.5, 0.7, 1.5], { hard: true })),
    ell('coal', [0, -9.4, 0], [1.3, 1.5, 1.3], { hard: true }), ...[0, 1, 2, 3].map((i) => { const a = (i + 0.5) * PI / 2; return path('band', [[sin(a) * 0.8, -7, cos(a) * 0.8], [sin(a) * 1.7, -9, cos(a) * 1.7], [sin(a) * 0.9, -11.2, cos(a) * 0.9]], 0.55, 0.22, { hard: true }); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z } = q;
    const x = abs(q.x);
    switch (q.tag) {
      case 'horn': return keratinC(q, 9, 0.08, 1);
      case 'grip': return leatherC(q, (((y * 0.75 + atan2(q.x, q.z) / TAU) % 1) + 1) % 1 < 0.3 ? -0.24 : 0.06);
      case 'band': return gateC(q, 0.2, 0.8);
      case 'coal': return hellish(0.7 + (vnoise(q.x * 1.4, y * 1.4, z * 1.4, 693) - 0.5) * 0.7);
      case 'skull':
        if (x > 1 && hypot((abs(z) - 1.05) / 0.72, (y - 7.6) / 0.8) < 1) return HOT;
        if (x > 1 && abs(z) < 0.42 && abs(y - 6.2) < 0.5) return FIRE;
        if (x > 1 && y < 5.3 && y > 4.2) return ((z * 1.4 + 40) % 1) < 0.34 ? BLOOD : toneAt([0x6a5c4c, 0x9a8868, 0xc8b48c], lit(q, 0.1));
        return toneAt([0x3c342e, 0x6a5c4c, 0x9a8868, 0xc8b48c], lit(q, 0.02));
      default:
    }
    const c = core(y);
    if (abs(z) < c && y > 11 && y < 39.5) return hellish(0.98 - (abs(z) / c) * 0.5 + (vnoise(1, y * 0.5, z, 694) - 0.5) * 0.4);
    // It is cracked, and lit from in there.
    if (y > 12 && abs(z) < 3.4 && abs(vnoise(1, y * 0.5, z * 0.7, 695) - 0.5) < 0.03) return BLOOD;
    const e = wide(y, z > 0 ? 1 : -1) - abs(z);
    if (e < 0.8) return e < 0.4 ? GATE[6] : GATE[5];
    return toneAt(GATE, 0.2 + 0.1 * vnoise(1, y * 0.4, z * 0.6, 696) + (e < 2 ? 0.14 : 0) + q.nx * 0.02 + ((y * 0.5 + abs(z)) % 3 < 0.35 ? -0.1 : 0));
  },
});

/* ------------------------------------------------------------ what he throws, and where he came up ------------------------------------------------------------ */

export const BALL = 4.4;
const ball = () => ({
  K: 1.75, box: [-5.4, 5.4, -5.4, 5.4, -5.4, 5.4], blend: 0.4, core: BLOOD,
  shapes: [{ tag: 'rock', d: (x, y, z) => hypot(x, y, z) - BALL + 1.1 * vnoise(x * 0.5, y * 0.5, z * 0.5, 697) }],
  paint(q) {
    if (q.d > 0) return 0;
    const c = abs(vnoise(q.x * 0.42, q.y * 0.42, q.z * 0.42, 698) - 0.5);
    return c < 0.1 ? hellish(0.95 - c * 6) : toneAt(BLACKENED, lit(q, -0.1));
  },
});
export const PIT_R = 15;
/** The hole, seen from above: black, and red round the edge of it. */
const pit = () => ({
  K: 0.95, box: [-PIT_R - 1, PIT_R + 1, 0, 1, -PIT_R - 1, PIT_R + 1], blend: 0.1, core: 0x060203,
  shapes: [{ tag: 'pit', hard: true, d: (x, y, z) => max(hypot(x, z) - PIT_R + 1.6 * vnoise(x * 0.3, 1, z * 0.3, 699), y - 0.9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const k = hypot(q.x, q.z) / PIT_R + (vnoise(q.x * 0.24, 2, q.z * 0.24, 700) - 0.5) * 0.4;
    return k > 0.86 ? FIRE : k > 0.7 ? BLOOD : k > 0.52 ? DIM : k > 0.34 ? 0x1c0408 : 0x080204;
  },
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** Where the pieces that are his own hang. */
export const TYRANT_AT = { jaw: JAW, crown: [0, 7.2, -0.4], ring: [0, 13.6, 3.2], boss: [0, 0.6, 6.4], big: 1.2 };
const ONCE = {
  chest, hips, skirts, head, jaw, crown, boss, sword, ball, pit, ...Object.fromEntries(SEAL.parts.map((_, i) => [`shard${i}`, shard(i)])), ...Object.fromEntries(TAIL.long.map((_, i) => [`tail${i}`, tail(i)])),
  wingArm: wingBone(bones.arm, 2.6, 1.9, [[12, 3.4]]), wingFore: wingBone(bones.fore, 2, 1.4, [[6, 2.6], [13, 2.2]]), wingHand,
};
const SIDES = { arm, fore, hand, thigh, shin, foot };
const fine = (spec) => carveForm({ ...spec, K: spec.K * FINE });
let form = null;
export function pitTyrantForm() {
  return (form ||= joinForms([], TYRANT_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => fine(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => fine(make(s))])),
  ]));
}
