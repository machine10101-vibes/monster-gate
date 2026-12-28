import { clawHand, band, both, cape, carveForm, cloth, ell, face, faceShapes, haft, hang, hoop, horn, lamp, lit, man, path, steel, toneAt, wound, sleeve } from './manKit.js';
import { hangSkirt, ragged } from './giantBody.js';
import { rigOf } from './giantRig.js';

/**
 * The one who walks on two legs in the Loomdeep and is not made anew: the abbess who answers in Ysmera's voice.
 * Lengths are in the skeleton's units; +z is the way she faces; every ramp runs dark to light.
 */

const SILVER = [0x2c2c3c, 0x4c4c62, 0x74768e, 0xa0a4bc, 0xccd0e4, 0xf4f6ff];
const SILK = [0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff];
const VIOLET = [0x3a1470, 0x6a2cb8, 0xa45aff, 0xcca0ff, 0xf4e8ff];
const CHITIN = [0x120e18, 0x211a2a, 0x342a42, 0x4c3e60, 0x6c5a86, 0x9682b0];
const VEINED = [0x4a4250, 0x6c6074, 0x90829a, 0xb4a6bc, 0xd4c8da, 0xf0e8f4];

const BUILD = {
  oletha: { W: 8.4, D: 5.8, belly: 0, arm: 3, leg: 3.9, shoulderX: 11.8, legX: 4.8, neck: 2.5, K: 1.6 },
};
/** Where each one's mouth, or the light of its eyes, is: metres ahead and up, before its scale. */
export const BROOD_FACES = { oletha: { fwd: 0.18, up: 1.54 } };
const limb = (q) => !['finger', 'thumb', 'hand', 'claw', 'spur'].includes(q.tag);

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

export const BROOD_RIGS = Object.fromEntries(Object.entries({ oletha }).map(([k, fn], i) => [k, rigOf(`ld${i}`, fn)]));
