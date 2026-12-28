import { tongue } from './cinderModel.js';
import { clawHand, band, both, cape, carveForm, charm, cloth, ell, face, faceShapes, haft, haftPaint, hang, hash3, holds, hoop, horn, lames, lamp, lampAt, links, lit, man, path, shoulders, slab, spaulder, steel, sword, throws, toneAt, vnoise, wound, BONE, HIDE, IRON, WOOD, sleeve } from './manKit.js';
import { hangSkirt, leather, ragged } from './giantBody.js';
import { web } from './giantForm.js';
import { rigOf } from './giantRig.js';

/**
 * Those who walk on two legs in the Loomdeep: a knight with something else inside him, the keeper of the bees, the
 * abbess who answers in Ysmera's voice, and the guards and sisters of the silk. Lengths are in the skeleton's units;
 * +z is the way they face; every ramp runs dark to light.
 */

const SPORE = [0x3a1446, 0x6a2a7c, 0xa04cb4, 0xd488e4, 0xf8d4ff];
const AMBER = [0x5a2c06, 0x9a5410, 0xd88418, 0xffb63a, 0xffe49a];
const SILVER = [0x2c2c3c, 0x4c4c62, 0x74768e, 0xa0a4bc, 0xccd0e4, 0xf4f6ff];
const SILK = [0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff];
const VERDIGRIS = [0x14201c, 0x20342e, 0x324e44, 0x4a6c5e, 0x6a8e7e, 0x98b8a6];
const FUNGUS = [0x4a3a2e, 0x74604a, 0xa08a6a, 0xcab48e, 0xeadcbc];
const VIOLET = [0x3a1470, 0x6a2cb8, 0xa45aff, 0xcca0ff, 0xf4e8ff];
const CHITIN = [0x120e18, 0x211a2a, 0x342a42, 0x4c3e60, 0x6c5a86, 0x9682b0];
const CANVAS = [0x4a4030, 0x6a5c44, 0x8c7c5c, 0xae9c76, 0xccbc94, 0xe6dab6];
const STRAW = [0x5c4418, 0x84642a, 0xac863c, 0xd0aa58, 0xecca7c];
const VEINED = [0x4a4250, 0x6c6074, 0x90829a, 0xb4a6bc, 0xd4c8da, 0xf0e8f4];
const MOTH = [0x4a4658, 0x6c6880, 0x928ea8, 0xb8b6d0, 0xdcdcf0];
const MOON = [0x2c4a8a, 0x5a86d0, 0x9ac0f8, 0xd4e8ff, 0xffffff];

const BUILD = {
  brannoch: { W: 13, D: 8, belly: 0, arm: 5.2, leg: 5.6, shoulderX: 18, legX: 6.8, neck: 4.6, K: 1.5 },
  quillmarrow: { W: 13, D: 8.8, belly: 0.7, arm: 5, leg: 5.4, shoulderX: 17.4, legX: 6.8, neck: 4.4, K: 1.5 },
  oletha: { W: 8.4, D: 5.8, belly: 0, arm: 3, leg: 3.9, shoulderX: 11.8, legX: 4.8, neck: 2.5, K: 1.6 },
  hiveguard: { W: 11.4, D: 7.2, belly: 0, arm: 4.6, leg: 4.8, shoulderX: 16.2, legX: 6.2, neck: 3.8, K: 1.2 },
  mothcaller: { W: 8.8, D: 5.8, belly: 0, arm: 3.2, leg: 4, shoulderX: 12.4, legX: 5, neck: 2.7, K: 1.25 },
};
/** Where each one's mouth, or the light of its eyes, is: metres ahead and up, before its scale. */
export const BROOD_FACES = { brannoch: { fwd: 0.2, up: 1.54 }, quillmarrow: { fwd: 0.22, up: 1.48 }, oletha: { fwd: 0.18, up: 1.54 } };
const limb = (q) => !['finger', 'thumb', 'hand', 'claw', 'spur'].includes(q.tag);
/** A toadstool: a stem and a cap, wherever one has taken. */
const shroom = (p, d, len, r) => { const at = [0, 1, 2].map((i) => p[i] + d[i] * len); return [path('stem', [p, at], r * 0.42, r * 0.3), ell('cap', at, [r, r * 0.62, r], { hard: true })]; };
const shroomPaint = (q) => (q.d > 0 ? 0 : q.tag === 'stem' ? toneAt(FUNGUS, 0.7 + q.ny * 0.2) : q.ny < -0.24 ? lamp(SPORE[2]) : hash3(Math.floor(q.x / 1.5), Math.floor(q.y / 1.5), Math.floor(q.z / 1.5), 701) > 0.8 ? lamp(SPORE[4]) : toneAt([0x4a1c58, 0x6a2a7c, 0x8c40a0, 0xb464c6], 0.4 + q.ny * 0.4));

/* ------------------------------------------------------------ plate ------------------------------------------------------------ */

/** A knight's harness on every part of him: `trim` along its edges, `mark(q, part)` what is worked into it. */
function harness(ramp, trim, { mark = () => 0, spots = 0, waist = HIDE, knee = 1, gaunt = 5 } = {}) {
  return (part, k, q) => {
    const { x, y, z, d, tag } = q;
    if (part === 'torso') {
      const w = band(q, -0.4, 3.8, waist, { th: 1.7, stud: trim, studs: 3.6 });
      if (w) return w;
      const own = mark(q, part, k);
      if (own) return own;
      if (y < 9 && y > 3.6) return lames(q, 3.8, 9, 2, ramp, { lip: trim, spots });
      if (d > 0.9) return -1;
      // The breastplate comes to a keel down the middle of it.
      if (q.nz > 0.3 && Math.abs(x) < 0.5 && y < 21) return toneAt(ramp, 0.95);
      if (Math.abs(y - 21.4 + Math.abs(x) * 0.14) < 0.5 && q.nz > 0) return trim;
      return y > 22 && tag !== 'trap' && tag !== 'front' ? steel(ramp, q, -0.16, spots) : steel(ramp, q, 0.02, spots);
    }
    const own = mark(q, part, k);
    if (own) return own;
    if (part === 'upperArm') return lames(q, -11, 2, 3, ramp, { lip: trim, spots }) || (d > 0.3 ? -1 : cloth(IRON, q, -0.1, 14));
    if (part === 'foreArm') {
      if (!limb(q)) return d > 0.5 ? -1 : (tag === 'finger' || tag === 'thumb') && ((q.shape.along(x, y, z) * gaunt) % 1) < 0.22 ? ramp[0] : steel(ramp, q, 0.06, spots);
      if (y > -1.4) return d > 0.3 ? -1 : cloth(IRON, q, -0.1, 14);
      return d > 1 ? -1 : y > -2.4 || y < -10.6 ? trim : steel(ramp, q, 0.04, spots);
    }
    if (part === 'thigh') return q.nz > -0.3 && y < -2 && y > -17 ? (d > 0.9 ? -1 : y > -2.8 || y < -16.2 ? trim : steel(ramp, q, 0, spots)) : d > 0.3 ? -1 : cloth(IRON, q, -0.12, 14);
    if (tag === 'knee') return d > 1.1 ? -1 : Math.abs(y) < 0.4 ? trim : steel(ramp, q, 0.1 * knee, spots);
    if (tag === 'boot' || tag === 'sole') return d > 0.4 ? -1 : Math.abs((((z + 40) % 2.6)) - 1.3) < 0.26 ? ramp[0] : steel(ramp, q, 0, spots);
    return d > 0.9 ? -1 : y < -17 || (q.nz > 0.5 && Math.abs(x) < 0.45) ? toneAt(ramp, 0.95) : steel(ramp, q, 0, spots);
  };
}

/* ------------------------------------------------------------ Ser Brannoch, the Hollowed Knight ------------------------------------------------------------ */

/** One of the feelers that came out of him: it hangs from its own root, so that it can move. */
const feeler = (k, i) => () => carveForm({
  K: 1.35, box: [-10, 10, -4, 30, -14, 12], blend: 0.6, core: CHITIN[1], shapes: [path('limb', [[0, 0, 0], [k * 3, 9, -5], [k * 6, 17, -3], [k * 4, 23, 4], [k * 1, 24, 8]], 1.8, 0.5, { hard: true }), ...[0.3, 0.5, 0.7].map((t, j) => horn('barb', [k * (2 + t * 4), t * 24, -4 + t * 6 + j * 0.4], [k, 0.3, 0.2], 3, 0.7)), ell('joint', [k * 6, 17, -3], 1.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'barb' ? toneAt(BONE, 0.7) : q.tag === 'joint' ? lamp(SPORE[2]) : (q.shape.along(q.x, q.y, q.z) * 9 + i) % 1 < 0.22 ? CHITIN[0] : toneAt(CHITIN, 0.5 + q.ny * 0.24 + q.nz * 0.1)),
});
function brannoch(parts, piece) {
  const B = man(parts, piece, BUILD.brannoch, {
    skin: VERDIGRIS,
    // A great helm, split down one side by what was growing in it.
    head: (K) => carveForm({
      K, box: [-15, 15, -5, 32, -13, 13], blend: 0.8, core: SPORE[1],
      shapes: [ell('helm', [0, 9.4, -0.6], [6.6, 7.6, 7.2], { hard: true }), path('visor', [[0, 12, 6], [0, 6, 8.2], [0, 0.4, 5.4]], 2.4, 1.6), hoop('rim', [0, 1.4, 0], 5.8, 1, 'y'), horn('crest', [0, 15.4, 1], [0, 1, -0.4], 8, 1.4), ...shroom([4, 13, -1], [0.5, 0.84, 0], 9, 5.4), ...shroom([5, 10, 3], [0.8, 0.5, 0.3], 5, 3), ...shroom([2, 15, -4], [0.1, 0.9, -0.5], 6, 3.6), ...shroom([6, 7, -2], [0.95, 0.2, -0.1], 5, 2.6), path('root', [[4.4, 13, 2], [6.8, 8, 3.4], [6, 1, 4], [7, -3, 4.4]], 0.9, 0.4), path('root', [[3, 14, 4], [3.4, 9, 6.6], [2, 5, 7.6]], 0.7, 0.3)],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'stem' || tag === 'cap') return shroomPaint(q);
        if (d > 0) return 0;
        if (tag === 'root') return FUNGUS[3];
        if (tag === 'helm' || tag === 'visor') {
          if (z > 3 && Math.abs(y - 8.4) < 0.8 && Math.abs(x) < 4.6) return Math.abs(x) < 0.7 ? VERDIGRIS[4] : lampAt(SPORE, 0.9 - Math.abs(Math.abs(x) - 2.4) * 0.2);
          if (z > 5 && y > 1.6 && y < 6 && Math.abs(((Math.abs(x) + y * 0.2) % 1.8) - 0.9) < 0.28) return VERDIGRIS[0];
          // The split.
          const s = x - 3.4 - Math.sin(y * 0.9) * 0.9;
          if (Math.abs(s) < 0.8 && y > 6) return d > -0.4 ? 0 : lamp(SPORE[3]);
          if (Math.abs(s) < 1.5 && y > 5) return VERDIGRIS[5];
          if (Math.abs(x) < 0.5 && tag === 'helm') return SILVER[3];
        }
        return steel(VERDIGRIS, q, 0.06, 0x6a4a2a, 0.66);
      },
    }),
    extra: (part, k) => (part === 'torso' ? [...shroom([-8, 22, -3], [-0.4, 0.8, -0.4], 5, 3.4), ...shroom([-5, 21, -6], [-0.1, 0.6, -0.8], 4, 2.4)] : part === 'foreArm' && k < 0 ? [...shroom([-3, -4, 2], [-0.8, 0.1, 0.5], 4, 2.4), ...shroom([-3, -8, -1], [-0.95, -0.1, -0.2], 3, 1.8)] : part === 'thigh' && k > 0 ? shroom([4, -7, 3], [0.8, 0.2, 0.6], 4, 2.6) : []),
    worn: (part, k, q, b) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'stem' || tag === 'cap') return shroomPaint(q) || -1;
      if (part === 'torso' && q.nz > 0.1) {
        // The breastplate has burst from the inside, and it is lit in there.
        const r = Math.hypot((x - 2) * 0.9, y - 14.4) + Math.sin(Math.atan2(x - 2, y - 14.4) * 7) * 0.9;
        if (r < 4.8) return d > -0.7 ? -1 : r > 4 ? FUNGUS[1] : lampAt(SPORE, 1 - r * 0.2 + (vnoise(x, y, z, 702) - 0.5) * 0.6);
        if (r < 6) return d > 0.9 ? -1 : toneAt(VERDIGRIS, 0.95);
      }
      // Threads of it run out over the steel.
      if (d <= 0.9 && vnoise(x * 0.5, y * 0.24, z * 0.5, 703) > 0.47 && vnoise(x * 0.5, y * 0.24, z * 0.5, 703) < 0.505 && part !== 'shin') return FUNGUS[3];
      return harness(VERDIGRIS, SILVER[3], { spots: 0x6a4a2a, waist: HIDE })(part, k, q, b);
    },
  });
  hangSkirt(parts, piece, 'surcoat', { len: 31, flare: 4, open: 0.4, layers: [
    { out: 1.3, thick: 1.2, hem: (a) => (Math.abs(((a * 2.4 + 40) % 1) - 0.5) < 0.43 ? 13 : 0), paint: (p) => (p.hem < 0.9 ? SILVER[3] : vnoise(p.a * 4, p.h * 0.3, 0, 704) > 0.6 ? FUNGUS[2] : toneAt(VERDIGRIS, 0.46 + (vnoise(p.a * 5, p.h * 0.5, 0, 705) - 0.5) * 0.4)) },
    { out: -0.2, thick: 1.1, hem: ragged(31, 13, 14, 706), folds: 9, deep: 0.8, paint: (p) => (Math.abs(p.a) < 0.4 && p.h < 22 && Math.hypot(p.a * 9, p.h - 12) < 3 ? BONE[3] : toneAt([0x1c1a34, 0x2c2a4c, 0x403e66, 0x565480], 0.44 + p.fold * 0.26 - p.t * 0.2)) },
  ] });
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 6.6, VERDIGRIS, { n: 3, trim: SILVER[3], spots: 0x6a4a2a, shapes: k < 0 ? [...shroom([-2, 3, 1], [-0.3, 0.94, 0.2], 3.4, 4.2), ...shroom([-5, 1, -3], [-0.7, 0.6, -0.3], 4, 2.8)] : [], more: (q) => (q.tag === 'stem' || q.tag === 'cap' ? shroomPaint(q) || -1 : 0) }));
  parts.cape = hang(parts.body, piece, 'cape', () => cape(1.3, B.D, { w0: 11, w1: 16, len: 44, folds: 3.5, hem: (u) => 19 * hash3(Math.floor(u * 6 + 20), 0, 0, 707) * Math.abs(((u * 6 + 20) % 1) - 0.5) * 2, outer: (p) => (vnoise(p.x * 0.3, p.h * 0.2, 0, 708) > 0.62 ? toneAt(FUNGUS, 0.4) : toneAt([0x1c1a34, 0x2c2a4c, 0x403e66, 0x565480], 0.4 + p.fold * 0.24 - p.t * 0.2)) }), 0, 23, 0);
  parts.feelers = [[-1, 0], [1, 1], [-1, 2], [1, 3]].map(([k, i]) => hang(parts.body, piece, `feeler${i}`, feeler(k, i), k * (i < 2 ? 5 : 2.6), i < 2 ? 18 : 11, -(B.D - 0.4)));
  parts.sword.add(piece('broodblade', () => sword(B.K, {
    L: 56, thick: 1.4, zpad: 12, pad: 7, ramp: VERDIGRIS, edge: VERDIGRIS[5], grip: HIDE, wide: (t) => { const y = t * 46.6; const n = Math.max(0, 1.4 - Math.abs(((y * 0.8 + 3) % 8.6) - 4.3)) * 1.2; const w = t > 0.9 ? (1 - t) * 52 : 5.2; return [-w + n * 0.6, w - n]; },
    flat: (t, z) => { const r = Math.abs(z - Math.sin(t * 13) * 2.4); return r < 0.7 ? FUNGUS[3] : r < 1.3 ? lamp(SPORE[2]) : vnoise(t * 16, z * 0.4, 0, 709) > 0.68 ? 0x6a4a2a : 0; },
    guard: [...both((k) => path('quill', [[0, 9, 0], [0, 9.6, k * 8]], 1.8, 1.4, { hard: true })), ...shroom([0, 10, 6], [0.3, 0.8, 0.4], 4, 2.6), ...shroom([0, 9, -6], [-0.4, 0.8, -0.3], 3, 2)], hilt: (q) => (q.tag === 'stem' || q.tag === 'cap' ? shroomPaint(q) : q.d > 0 ? 0 : steel(SILVER, q, 0, 0x6a4a2a, 0.62)),
  })));
  throws(parts, piece, 'larva', () => carveForm({ K: 1.4, box: [-9, 9, -8, 9, -12, 12], blend: 1.2, core: FUNGUS[2], shapes: [-7, -3.4, 0.4, 4.4, 7.6].map((z, i) => ell('ring', [0, Math.sin(i) * 0.8, z], [5.6 - Math.abs(i - 2) * 0.8, 5.4 - Math.abs(i - 2) * 0.8, 3])), paint: (q) => (q.d > 0 ? 0 : q.z > 8 && Math.hypot(Math.abs(q.x) - 1.6, q.y - 1) < 0.8 ? lamp(SPORE[3]) : q.crease > 0.5 ? 0x8aa030 : toneAt(FUNGUS, 0.6 + q.ny * 0.3)) }));
}

/* ------------------------------------------------------------ Quill Marrow, the Beekeeper ------------------------------------------------------------ */

/** A cell of comb at (u, v): how far in from its wall a point is, and which cell it is. */
function comb(u, v, size = 2.6) {
  const row = Math.round(v / (size * 0.86));
  const c = Math.round(u / size - (row % 2) * 0.5) + (row % 2) * 0.5;
  const x = Math.abs(u - c * size);
  const y = Math.abs(v - row * size * 0.86);
  return { e: size * 0.5 - Math.max(x, x * 0.5 + y * 0.866), id: hash3(Math.round(c * 2), row, 0, 711) };
}
const combPaint = (u, v, size) => { const c = comb(u, v, size); return c.e < 0.34 ? 0xe0b058 : c.id > 0.3 ? lampAt(AMBER, 0.3 + c.id * 0.6) : 0x5a2c06; };
function quillmarrow(parts, piece) {
  const B = man(parts, piece, BUILD.quillmarrow, {
    skin: CANVAS,
    head: (K) => carveForm({
      K, box: [-18, 18, -9, 25, -17, 17], blend: 1, core: CANVAS[0],
      shapes: [ell('skull', [0, 8, -0.4], [5.2, 6.4, 5.8]), ell('brim', [0, 14, 0], [15.6, 1.2, 15.6], { hard: true }), ell('crown', [0, 17, 0], [6.6, 5.6, 6.6], { hard: true }), hoop('sash', [0, 15.4, 0], 6.5, 0.9, 'y', { h: 1.3 }), ...[[4, 20, 3], [-5, 17, 4], [2, 22, -2]].map(([x, y, z]) => ell('bee', [x, y, z], [0.9, 0.9, 1.5], { hard: true })), ell('veil', [0, 4.6, 0], [9.4, 11, 9.4], { hard: true })],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > (tag === 'brim' ? 0.2 : 0)) return 0;
        const a = Math.atan2(x, z);
        if (tag === 'bee') return Math.abs(((z + 9) % 1.2) - 0.6) < 0.3 ? 0x201408 : lamp(AMBER[3]);
        if (tag === 'brim' || tag === 'crown') { const r = Math.hypot(x, z); return Math.floor(r * 0.9 + a * 0.6) % 2 ? toneAt(STRAW, 0.6 + q.ny * 0.24) : toneAt(STRAW, 0.34 + q.ny * 0.2); }
        if (tag === 'sash') return Math.abs(((a * 5 + 40) % 2) - 1) < 0.4 ? 0x201408 : AMBER[2];
        if (tag === 'veil') {
          if (y > 13 || d < -0.9) return y < 13 && d < -0.9 ? 0x140e08 : 0;
          if (y < -5.2) return CANVAS[4];
          // Two eyes through the mesh, far apart, and too many small ones round them.
          if (z > 5) { const e = Math.hypot(Math.abs(x) - 3, y - 6.6); if (e < 0.9) return lamp(AMBER[4]); if (e < 1.6) return lamp(AMBER[2]); if (Math.hypot(Math.abs(x) - 1.4, y - 9) < 0.55 || Math.hypot(Math.abs(x) - 4.6, y - 9) < 0.55) return lamp(AMBER[3]); if (Math.abs(y - 1.4 - Math.abs(x) * 0.18) < 0.4 && Math.abs(x) < 3.4) return lamp(AMBER[1]); }
          return (Math.floor(a * 9 + 90) + Math.floor(y * 1.1 + 40)) % 2 ? 0x2a2216 : 0x4a3e2a;
        }
        return 0x140e08;
      },
    }),
    extra: (part) => (part === 'foreArm' ? [path('cuff', [[0, -2, 0], [0, -9, 0]], 4.6, 6)] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      const a = Math.atan2(x, z);
      // Quilted all over, against stings, with comb grown through it where the quilting failed.
      const quilt = (u, v) => (Math.abs((((u + v) % 4) + 4) % 4 - 2) < 0.26 || Math.abs((((u - v) % 4) + 4) % 4 - 2) < 0.26 ? CANVAS[1] : cloth(CANVAS, q, 0.04, 3));
      if (part === 'torso') {
        const w = band(q, 0, 3.6, HIDE, { th: 1.7, stud: STRAW[4] });
        if (w) return w;
        if (x < -1 && y > 7 + Math.sin(x) * 1.4 && y < 21 && q.nz > -0.2 && Math.hypot(x + 7, y - 14) < 6.4) return d > 1.4 ? -1 : combPaint(x + z * 0.4, y, 2.6);
        return d > 1 ? -1 : q.nz > 0.5 && Math.abs(x) < 0.5 ? CANVAS[0] : quilt(a * 8, y);
      }
      if (part === 'upperArm') return d > 0.9 ? -1 : quilt(a * 6, y);
      if (part === 'foreArm') return tag === 'cuff' ? (d > 0 ? -1 : y < -8.2 ? HIDE[5] : leather(HIDE, a * 6, y, 2)) : limb(q) ? (d > 0.7 ? -1 : quilt(a * 5, y)) : d > 0.4 ? -1 : lit(HIDE, q, 0.04);
      if (part === 'thigh') return d > 0.7 ? -1 : quilt(a * 6, y);
      return y > -14 && tag !== 'boot' ? (d > 0.8 ? -1 : y > -1.6 ? HIDE[5] : leather(HIDE, a * 6, y, 2)) : 0;
    },
  });
  hangSkirt(parts, piece, 'smock', { len: 33, flare: 5, open: 0.5, layers: [{ out: 0.6, thick: 1.4, hem: ragged(33, 9, 4, 712), folds: 6, deep: 0.8, paint: (p) => { const drip = 27 - 9 * hash3(Math.floor(p.a * 5 + 40), 0, 0, 713); return p.h > drip && hash3(Math.floor(p.a * 5 + 40), 1, 0, 713) > 0.45 ? lampAt(AMBER, 0.4 + p.fold * 0.2) : p.hem < 1 ? CANVAS[1] : Math.abs(((p.a * 7 + p.h * 0.5 + 60) % 2) - 1) < 0.14 ? CANVAS[1] : toneAt(CANVAS, 0.46 + p.fold * 0.22 - p.t * 0.1); } }] });
  // A skep on his left shoulder that has grown down his back, and it is lived in.
  hang(parts.body, piece, 'skep', () => carveForm({
    K: B.K, box: [-15, 13, -12, 24, -13, 12], blend: 0.8, core: STRAW[0],
    shapes: [...[0, 1, 2, 3, 4, 5].map((i) => hoop('coil', [-2, 1 + i * 3.1, -1], [8.4, 8.6, 8, 6.8, 5, 2.6][i], 1.9)), ell('dome', [-2, 7, -1], [8.4, 11, 8.4]), slab('comb', [3, -4, -7], [5.4, 7, 1.7], 0.6, { rot: [0, 0.2, 0.2] }), slab('comb', [-4, -5, -8], [4.6, 6, 1.5], 0.6, { rot: [0, -0.1, -0.1] })],
    paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'comb') return combPaint(q.x + q.z * 0.2, q.y, 2.5); const h = Math.hypot(q.x + 2, q.y - 5.4); if (q.z > 4 && h < 2.3) return h < 1.6 ? lampAt(AMBER, 0.8 - h * 0.3) : STRAW[0]; return Math.abs(((Math.atan2(q.x + 2, q.z + 1) * 7 + q.y * 0.6 + 60) % 2) - 1) < 0.24 ? STRAW[0] : toneAt(STRAW, 0.5 + q.ny * 0.24 - q.crease * 0.3); },
  }), -(B.shoulderX - 1), 24, -1);
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 5.6, HIDE, { n: 2, trim: STRAW[3] }), { sides: [1] });
  parts.censer = hang(parts.body, piece, 'smoker', charm(1.6, [-6, 6, -17, 2, -6, 6], [...links('link', [0, 1, 0], [0, -4, 0], 0, 0.7), ell('pot', [0, -9.4, 0], [4.2, 4.6, 4.2], { hard: true }), ell('lid', [0, -5.4, 0], [3, 1.6, 3], { hard: true }), path('spout', [[0, -6, 0], [0, -4, 4]], 1.4, 0.8, { hard: true }), hoop('band', [0, -9.4, 0], 4.2, 0.6)], (q) => (q.d > 0 ? 0 : q.tag === 'pot' && Math.abs(((Math.atan2(q.x, q.z) * 2 + 40) % 1) - 0.5) < 0.24 && Math.abs(q.y + 10.6) < 1.7 ? lamp(AMBER[3]) : steel([0x3a2210, 0x64401a, 0x946428, 0xc08c3e, 0xe4b860], q, 0.04)), 0x3a2210), -(B.W * 0.96), 0.6, 4);
  parts.sword.add(piece('dipper', () => {
    const L = 44;
    return carveForm({
      K: B.K, box: [-10, 10, -20, L + 14, -10, 10], shell: 0.4, blend: 0.6, core: WOOD[0],
      shapes: [...haft(-17, L - 6, 1.5, [L - 8, 16], 0.6), ...[0, 1, 2, 3, 4, 5].map((i) => ell('disc', [0, L - 5 + i * 3, 0], [[5, 7, 7.8, 7.6, 6.4, 4][i], 1.1, [5, 7, 7.8, 7.6, 6.4, 4][i]], { hard: true })), ell('honey', [0, L + 2.4, 0], [5.4, 9, 5.4]), ...[[5, 2], [-4, -4], [1, 6]].map(([x, z], i) => path('honey', [[x, L, z], [x * 1.1, L - 8 - i * 2.4, z * 1.1]], 1.3, 0.8)), horn('tip', [0, L + 10, 0], [0, 1, 0], 4, 1.6)],
      paint: (q) => (q.tag === 'haft' || q.tag === 'collar' ? haftPaint(q, WOOD, [0x3a2210, 0x64401a, 0x946428, 0xc08c3e, 0xe4b860]) : q.d > 0 ? 0 : q.tag === 'honey' ? lampAt(AMBER, 0.46 + q.ny * 0.26 + (vnoise(q.x * 0.6, q.y * 0.4, q.z * 0.6, 714) - 0.5) * 0.4) : toneAt(WOOD, 0.6 + q.ny * 0.24)),
    });
  }));
  throws(parts, piece, 'pot', () => carveForm({ K: 1.4, box: [-9, 9, -9, 11, -9, 9], core: STRAW[0], shapes: [ell('pot', [0, 0, 0], [7.4, 7.4, 7.4]), hoop('lip', [0, 7, 0], 4, 1.2), ell('honey', [0, 7, 0], [3.8, 1.8, 3.8]), path('honey', [[3.4, 7, 3], [5.4, 1, 5], [5.4, -4, 5]], 1.5, 0.8)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'honey' ? lampAt(AMBER, 0.6 + q.ny * 0.3) : Math.abs(q.y) < 0.6 ? 0x201408 : toneAt([0x5a3018, 0x8a5028, 0xb4703a, 0xd89858], 0.5 + q.ny * 0.3)) }));
}

/* ------------------------------------------------------------ Mother Oletha, the Silk Abbess ------------------------------------------------------------ */

function oletha(parts, piece) {
  const B = man(parts, piece, BUILD.oletha, {
    skin: VEINED, nail: SILVER, hands: [clawHand(3, -1, 1), undefined],
    head: (K) => carveForm({
      K, box: [-13, 13, -8, 31, -13, 10], blend: 0.9, core: SILK[0],
      shapes: [
        ...faceShapes({ w: 0.86, jaw: 0.84, nose: 0.7, brow: 0.5, ears: 0 }), ell('wimple', [0, 8.4, -1.8], [6.2, 7.4, 7]), ell('wimple', [0, -1, 0], [6.4, 4.4, 6]), path('frame', [[-5, 0.4, 3.4], [-5.8, 7.6, 3.6], [-3.6, 13.8, 4], [0, 15.4, 4.2], [3.6, 13.8, 4], [5.8, 7.6, 3.6], [5, 0.4, 3.4]], 1, 1),
        // Her mitre: a spider of silver, standing on her brow with its legs in the air.
        ell('spider', [0, 17.4, 1.4], [2.8, 3.4, 2.4], { hard: true }), ell('spider', [0, 14.4, 3.4], [1.8, 1.6, 1.6], { hard: true }), ...both((k) => [0, 1, 2, 3].map((i) => path('leg', [[k * 1.8, 16.4, 1.4 - i * 0.6], [k * (6 + i * 1), 20 + i * 2.4, 0.4 - i * 1.4], [k * (9.4 - i * 1.4), 26 + i * 1.2, -1 - i * 1.6]], 0.7, 0.35, { hard: true }))),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'spider') return Math.abs(x) < 0.9 && z > 1 && y > 16 && y < 19 ? lamp(VIOLET[3]) : steel(SILVER, q, 0.16);
        if (tag === 'leg') return toneAt(SILVER, 0.6 + q.ny * 0.2);
        if (tag === 'frame') return Math.abs(((y + x * 0.6 + 60) % 2) - 1) < 0.3 ? SILVER[2] : SILK[5];
        if (tag === 'wimple') return z > 3.2 && y > 0 && Math.abs(x) < 4.8 ? 0 : cloth(SILK, q, 0.06, 6);
        // The two eyes she was born with are sewn shut. The other six are not.
        if (z > 3) {
          const ax = Math.abs(x);
          if (Math.abs(y - 6.9) < 0.3 && ax > 1.1 && ax < 3.6) return 0x3a2c44;
          if (Math.abs(y - 6.7) < 0.9 && ax > 1.1 && ax < 3.6 && Math.abs(((ax + 9) % 0.9) - 0.45) < 0.16) return SILVER[4];
          for (const [ex, ey, r] of [[1.3, 9.4, 0.62], [3.1, 9.9, 0.55], [2.2, 11.6, 0.6]]) { const e = Math.hypot(ax - ex, y - ey); if (e < r * 0.55) return lamp(0xffffff); if (e < r) return lamp(VIOLET[2]); if (e < r + 0.4) return 0x3a2c44; }
        }
        return face(q, VEINED, { eye: [VEINED[2], VEINED[2]], rim: VEINED[2], mouth: 0x5a3a6a, hollow: 0.16 });
      },
    }),
    extra: (part) => (part === 'foreArm' ? [sleeve(0.4, 3, -10, 5.8, { lean: 1.4 })] : []),
    worn: (part, k, q) => {
      const { x, y, d, tag } = q;
      if (part === 'torso') {
        const st = Math.abs(Math.abs(x) - 2.8) < 1.2 && q.nz > 0;
        return band(q, 1.4, 3.6, SILVER, { th: 1.3, stud: lamp(VIOLET[2]) }) || (d > (st ? 1.3 : 0.7) ? -1 : st ? (Math.abs(((y + 40) % 3) - 1.5) < 0.4 ? SILVER[4] : VIOLET[0]) : tag === 'neck' ? cloth(SILK, q, 0.06, 5) : cloth(SILK, q, 0, 9));
      }
      if (part === 'upperArm') return d > 0.6 ? -1 : cloth(SILK, q, 0, 6);
      if (part === 'foreArm') return tag === 'sleeve' ? (d > 0 ? -1 : y < -9 ? VIOLET[0] : cloth(SILK, q, 0, 7)) : limb(q) ? (d > 0 ? -1 : lit(VEINED, q, -0.1)) : 0;
      return d > 0 ? -1 : lit(SILK, q, -0.2);
    },
  });
  hangSkirt(parts, piece, 'habit', { len: 44, flare: 9.4, open: 0.05, layers: [
    { out: 1, thick: 0.9, hem: (a) => (Math.abs(a) < 0.42 ? 37 - Math.abs(a) * 6 : 0), folds: 0, paint: (p) => { const u = p.a * (9 + p.t * 8); const v = ((p.h + 2) % 11) - 5.5; const r = Math.hypot(u, v); return p.hem < 1 || Math.abs(p.a) > 0.36 ? SILVER[4] : r < 4.2 && (Math.abs((r % 1.5) - 0.75) < 0.26 || Math.abs(Math.sin(Math.atan2(u, v) * 4)) < 0.16) ? lamp(VIOLET[3]) : VIOLET[0]; } },
    { out: -0.2, thick: 1.1, hem: ragged(44, 15, 4, 721), folds: 12, deep: 1.2, paint: (p) => (p.hem < 1 ? SILVER[4] : p.hem < 6 && Math.abs(((p.a * 14 + p.h * 0.7 + 90) % 2) - 1) < 0.2 ? SILVER[2] : toneAt(SILK, 0.52 + p.fold * 0.24 - p.t * 0.16)) },
  ] });
  parts.cape = hang(parts.body, piece, 'veil', () => cape(1.35, B.D, { w0: 8, w1: 16, len: 54, folds: 4, deep: 1.5, thick: 0.9, curve: 3, hem: (u) => 7 * Math.abs(((u * 5 + 20) % 1) - 0.5) * 2, outer: (p) => { const r = Math.hypot(p.x, p.h - 23); return p.hem < 1 ? SILVER[4] : r < 12 && (Math.abs((r % 3) - 1.5) < 0.28 || Math.abs(Math.sin(Math.atan2(p.x, p.h - 23) * 4)) < 0.07) ? lamp(VIOLET[3]) : toneAt(SILK, 0.46 + p.fold * 0.2 - p.t * 0.2); } }), 0, 27, 0);
  // Four arms that are not hers. They do the spinning while she prays.
  parts.spinners = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([k, i]) => {
    const g = hang(parts.body, piece, `spinner${k}${i}`, () => carveForm({
      K: 1.4, box: k < 0 ? [-34, 4, -8, 28, -10, 22] : [-4, 34, -8, 28, -10, 22], blend: 0.6, core: CHITIN[1],
      shapes: [path('limb', [[0, 0, 0], [k * 9, 12 - i * 7, -5], [k * 17, 19 - i * 12, -3]], 1.9, 1.4, { hard: true }), ell('joint', [k * 17, 19 - i * 12, -3], 2, { hard: true }), path('limb', [[k * 17, 19 - i * 12, -3], [k * 21, 13 - i * 10, 6], [k * 19, 4 - i * 6, 14]], 1.4, 0.4, { hard: true }), ...[0.3, 0.6].map((t) => horn('barb', [k * (17 + t * 4), 19 - i * 12 - t * 6, -3 + t * 9], [k * 0.7, 0.7, 0], 3, 0.6))],
      paint: (q) => (q.d > 0 ? 0 : q.tag === 'joint' ? lamp(VIOLET[2]) : q.tag === 'barb' ? SILVER[4] : (q.shape.along(q.x, q.y, q.z) * 5) % 1 < 0.14 ? SILVER[3] : toneAt(CHITIN, 0.5 + q.ny * 0.26 + q.nz * 0.1)),
    }), k * 3, 19 - i * 6, -(B.D - 0.2));
    g.userData.side = k;
    return g;
  });
  // A bodkin as long as she is, its eye threaded.
  parts.sword.add(piece('bodkin', () => carveForm({
    K: B.K, box: [-6, 6, -22, 66, -9, 9], shell: 0.4, blend: 0.5, core: SILVER[0],
    shapes: [...haft(-18, 46, 1.15, [40, 14, -14]), path('needle', [[0, 44, 0], [0, 64, 0]], 1.5, 0.2, { hard: true }), hoop('eye', [0, 44, 0], 4, 1, 'x', { sq: 0.7 }), path('thread', [[0, 44, 0], [1.6, 38, 3.4], [-1.4, 31, 4], [1.6, 23, 2.4], [0, 16, 1.8]], 0.55, 0.4), ell('spool', [0, -19, 0], [2.8, 2, 2.8], { hard: true })],
    paint: (q) => (q.tag === 'thread' ? (q.d > 0 ? 0 : lamp(VIOLET[4])) : q.tag === 'haft' && q.y > -6 && q.y < 9 ? (q.d > 0.35 ? 0 : wound([0x3a1470, 0x5a2a98, 0x8a5ac8], q.y, Math.atan2(q.x, q.z))) : q.d > 0 ? 0 : q.tag === 'needle' && q.y > 60 ? lamp(0xffffff) : steel(SILVER, q, 0.12)),
  })));
}

/* ------------------------------------------------------------ the guards ------------------------------------------------------------ */

/** A man once, in chitin that grew on him. */
function hiveguard(parts, piece) {
  const B = man(parts, piece, BUILD.hiveguard, {
    skin: CHITIN, nail: AMBER, hands: [clawHand(4.6, -1, 0.9), undefined],
    head: (K) => carveForm({
      K, box: [-13, 13, -4, 30, -10, 13], blend: 0.8, core: CHITIN[0], shapes: [ell('helm', [0, 9, -0.6], [5.8, 6.6, 6.8]), path('helm', [[0, 9, 4], [0, 4, 7], [0, 1, 6.4]], 3, 1.4), ...both((k) => [ell('eye', [k * 4, 9, 3.4], [2.2, 3.2, 2.8], { rot: [0, 0, k * -0.3] }), path('mandible', [[k * 2.6, 2.4, 5.6], [k * 4, -0.6, 8.4], [k * 1, -1.4, 10.4]], 1, 0.3, { hard: true }), path('feeler', [[k * 2, 14, 2], [k * 5, 20, 3], [k * 9.6, 24, 8]], 0.7, 0.4, { hard: true }), path('crest', [[k * 3, 13, -2], [k * 6, 18, -5], [k * 5.4, 23, -7]], 1.4, 0.3, { hard: true })])],
      paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? ((Math.floor(q.x * 1.4 + 40) + Math.floor(q.y * 1.4 + 40)) % 2 ? lamp(AMBER[3]) : lamp(AMBER[1])) : q.tag === 'feeler' ? AMBER[1] : q.tag === 'mandible' ? toneAt(AMBER, 0.2 + q.shape.along(q.x, q.y, q.z) * 0.6) : Math.abs(q.x) < 0.5 ? CHITIN[0] : steel(CHITIN, q, q.tag === 'crest' ? 0.16 : 0.04)),
    }),
    extra: (part, k) => (part === 'foreArm' ? [horn('spur', [k * 2, -3, -2], [k * 0.5, 0.3, -1], 5, 1.2), horn('spur', [k * 2, -7, -2], [k * 0.5, 0.2, -1], 4, 1)] : part === 'shin' ? [horn('spur', [0, 0.6, 3.6], [0, 0.8, 0.7], 4.6, 1.3)] : part === 'torso' ? both((s) => [horn('spur', [s * 6, 20, -5], [s * 0.4, 0.7, -0.8], 6, 1.5)]) : []),
    worn: (part, k, q) => {
      const { x, y, d, tag } = q;
      if (tag === 'spur' || tag === 'claw') return 0;
      if (part === 'torso') return y < 13 ? lames(q, -4, 13, 5, CHITIN, { lip: AMBER[2], th: 1.3 }) : d > 1 ? -1 : q.nz > 0.2 && Math.abs(x) < 0.6 ? AMBER[2] : q.nz > 0.3 && comb(x, y, 3.4).e < 0.24 && Math.abs(x) < 7 ? AMBER[1] : steel(CHITIN, q, 0.08);
      if (part === 'upperArm') return lames(q, -11, 1, 3, CHITIN, { lip: AMBER[2] }) || (d > 0 ? -1 : lit([0x5a3a2e, 0x7a5442, 0x98705a], q));
      if (part === 'foreArm' && limb(q)) return d > 0.9 ? -1 : y < -10 ? AMBER[2] : steel(CHITIN, q, 0.06);
      if (part === 'thigh') return y > -15 && q.nz > -0.2 ? (d > 0.9 ? -1 : y < -14 ? AMBER[2] : steel(CHITIN, q, 0.04)) : d > 0 ? -1 : lit([0x3a2a2e, 0x523c40, 0x6c5054], q);
      if (part === 'shin') return d > 0.8 ? -1 : steel(CHITIN, q, 0.04);
      return d > 0 ? -1 : steel(CHITIN, q);
    },
  });
  hangSkirt(parts, piece, 'plates', { K: 1.1, len: 22, flare: 3.4, open: 0.6, layers: [{ out: 0.8, thick: 1.2, hem: (a) => { const u = Math.abs(((a * 2.6 + 40) % 1) - 0.5); return u < 0.46 ? 19 - u * 20 : 0; }, paint: (p) => (p.hem < 0.9 ? AMBER[2] : Math.abs((p.h % 4.6) - 2.3) < 0.24 ? CHITIN[0] : toneAt(CHITIN, 0.52 - p.t * 0.14)) }, { out: -0.4, thick: 1, hem: ragged(22, 13, 8, 731), folds: 7, deep: 0.5, paint: (p) => toneAt(SILK, 0.2 + p.fold * 0.2) }] });
  shoulders(parts, piece, B, (k) => spaulder(1.15, k, 5.8, CHITIN, { n: 3, trim: AMBER[2], horns: 1, hornRamp: AMBER }));
  parts.sword.add(piece('spear', () => {
    const L = 48;
    return carveForm({ K: 1.25, box: [-4, 4, -20, L + 21, -8, 8], shell: 0.4, blend: 0.6, core: CHITIN[0], shapes: [...haft(-18, L, 1.3, [L - 1, 14], 0.8), slab('head', [0, L + 9, 0], [1.2, 11, 5], 0.2), ...both((k) => horn('barb', [0, L - 2.4, k * 0.8], [0, -0.45, k], 7.4, 1.2))], paint: (q) => { if (q.tag === 'haft' || q.tag === 'collar') return haftPaint(q, CHITIN, AMBER, HIDE); if (q.d > 0) return 0; if (q.tag === 'barb') return toneAt(AMBER, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.5); const t = (q.y - L + 2) / 22; const w = Math.sin(Math.min(1, t * 1.05) ** 0.7 * Math.PI) * 4.6 + 0.2; const e = w - Math.abs(q.z); return e < 0 ? 0 : e < 0.9 ? AMBER[4] : Math.abs(q.z) < 0.6 ? lamp(0x7ae03a) : steel(CHITIN, q, 0.1); } });
  }));
}

/** A grey sister of the silk, and what the lamp made of her. */
function mothcaller(parts, piece) {
  man(parts, piece, BUILD.mothcaller, {
    skin: VEINED, nail: MOTH, hands: [clawHand(3.2, -1, 0.8), undefined],
    head: (K) => carveForm({
      K, box: [-14, 14, -8, 30, -12, 12], blend: 1, core: MOTH[0], shell: 0.8, shapes: [...faceShapes({ w: 0.9, ears: 0, nose: 0.5 }), ell('hood', [0, 9, -2.6], [6.6, 7.4, 6.8]), ell('ruff', [0, -1.6, 0], [8, 4, 7]), ...both((k) => [path('plume', [[k * 2, 15, 1], [k * 6, 21, 3], [k * 11, 25, 8]], 0.7, 0.35, { hard: true }), ...[0.24, 0.4, 0.56, 0.72, 0.88].flatMap((t) => [path('comb', [[k * (2 + t * 9), 15 + t * 10.4, 1 + t * 6.6], [k * (4 + t * 9), 18 + t * 9, -2 + t * 7]], 0.42, 0.25, { hard: true }), path('comb', [[k * (2 + t * 9), 15 + t * 10.4, 1 + t * 6.6], [k * (3.4 + t * 10), 11.6 + t * 9, 3 + t * 8]], 0.42, 0.25, { hard: true })])])],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'plume' || tag === 'comb') return d > 0 ? 0 : MOTH[4];
        if (tag === 'ruff') return d > 0.8 * hash3(Math.floor(x), Math.floor(y / 2), Math.floor(z), 741) ? 0 : toneAt(MOTH, 0.4 + hash3(Math.floor(x), Math.floor(y / 2), Math.floor(z), 742) * 0.5);
        if (d > 0) return 0;
        if (tag === 'hood') return z > 3 ? 0 : cloth(MOTH, q, -0.1, 6);
        if (z > 3) { const e = Math.hypot((Math.abs(x) - 2.5) * 0.8, y - 7.6); if (e < 0.9) return lamp(MOON[4]); if (e < 1.6) return lamp(MOON[2]); if (e < 2.1) return 0x2c2838; }
        return face(q, VEINED, { eye: [lamp(MOON[2]), lamp(MOON[4])], mouth: 0x5a5470 });
      },
    }),
    extra: (part) => (part === 'foreArm' ? [sleeve(0.4, 3.2, -9.8, 5.6, { lean: 1.4 })] : part === 'torso' ? [ell('fur', [0, 21.4, 0], [13.4, 4.4, 8]), ell('fur', [0, 17.4, 2.6], [9.6, 4.6, 6.4])] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'fur') { const r = hash3(Math.floor(x / 1.1), Math.floor((y + hash3(Math.floor(x / 1.1), 0, Math.floor(z / 1.1), 745) * 4) / 3.4), Math.floor(z / 1.1), 746); return d > 0.3 + r * 1.3 ? -1 : toneAt([0x928ea8, 0xb8b6d0, 0xdcdcf0, 0xf6f6ff], 0.2 + r * 0.6 + q.ny * 0.2); }
      if (part === 'torso') return band(q, 1, 3, SILVER, { th: 1.2 }) || (d > 1.2 ? -1 : cloth(MOTH, q, Math.cos(Math.atan2(x, z) * 9) * 0.12, 8));
      if (part === 'upperArm') return d > 0.6 ? -1 : cloth(MOTH, q, 0, 5);
      if (part === 'foreArm') return tag === 'sleeve' ? (d > 0 ? -1 : y < -8.8 ? SILVER[4] : cloth(MOTH, q, 0, 6)) : 0;
      return d > 0 ? -1 : lit(MOTH, q, -0.2);
    },
  });
  // Her wings are folded down her back like a cloak, an eye on each of the four.
  hang(parts.body, piece, 'wings', () => carveForm({
    K: 1.15, box: [-24, 24, -44, 10, -15, -2], core: MOTH[0],
    shapes: both((s) => [web('wing', [s * 1, 3, -6], [s * 20, -17, -11], [s * 1, -3, -6], [s * 9, -33, -9.4], 0.7, { dip: 0.1 }), web('wing', [s * 1, -3, -7], [s * 13, -30, -12], [s * 0.4, -6, -7], [s * 2, -40, -9], 0.7, { dip: 0.1 }), ell('root', [s * 2.4, 1, -6], [3, 4, 2.4])]),
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'root') return toneAt(MOTH, 0.7);
      const w = q.shape.at(q.x, q.y, q.z);
      const r = Math.hypot((w.s - 0.5) * 17, (w.t - 0.7) * 30);
      return r < 1.4 ? lamp(MOON[3]) : r < 2.7 ? 0x4a3a5e : r < 3.6 ? MOTH[4] : w.edge < 1.4 ? 0x5a5068 : Math.abs(Math.sin(w.s * Math.PI * 4)) < 0.14 ? MOTH[1] : toneAt(MOTH, 0.4 + Math.sin(w.t * 15) * 0.16 + w.t * 0.24);
    },
  }), 0, 20, 0);
  hangSkirt(parts, piece, 'robe', { K: 1.15, len: 42, flare: 7, open: 0.2, layers: [{ out: 0.4, thick: 1, hem: ragged(42, 11, 9, 743), folds: 9, deep: 1.1, paint: (p) => (p.hem < 1 ? SILVER[4] : Math.hypot((((p.a * 3 + 60) % 1) - 0.5) * 9, p.h - 30) < 1.8 ? lamp(MOON[2]) : toneAt(MOTH, 0.46 + p.fold * 0.26 - p.t * 0.2)) }] });
  holds(parts, piece, 'lamp', () => carveForm({ K: 1.5, box: [-6, 6, -14, 8, -6, 6], blend: 0.5, core: MOON[2], shapes: [...links('link', [0, 7, 0], [0, 1, 0], 0, 0.7), ell('cap', [0, -0.6, 0], [3.2, 1.2, 3.2], { hard: true }), ell('light', [0, -6, 0], [3.2, 4, 3.2]), ell('cap', [0, -10.8, 0], [2.8, 1, 2.8], { hard: true }), ...Array.from({ length: 5 }, (_, i) => { const a = i * 1.2566; return path('rib', [[Math.sin(a) * 2.6, -1, Math.cos(a) * 2.6], [Math.sin(a) * 4, -6, Math.cos(a) * 4], [Math.sin(a) * 2.4, -10.6, Math.cos(a) * 2.4]], 0.45, 0.45, { hard: true }); }), tongue(0, -8, 0, 4, 1, 0, 0, 1)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'light' || q.tag === 'flame' ? lampAt(MOON, 0.55 + q.ny * 0.3) : toneAt(SILVER, 0.5 + q.ny * 0.3)) }), 0, -9.4, 0.8);
  parts.sword.visible = false;
}

export const BROOD_RIGS = Object.fromEntries(Object.entries({ brannoch, quillmarrow, oletha, hiveguard, mothcaller }).map(([k, fn], i) => [k, rigOf(`ld${i}`, fn)]));
