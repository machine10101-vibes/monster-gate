import { tongue } from './cinderModel.js';
import { band, both, cape, carveForm, cloth, ell, face, faceShapes, fire, hang, hoop, horn, lames, lamp, lampAt, man, path, shoulders, spaulder, steel, sword, throws, toneAt, vnoise, HIDE, IRON } from './manKit.js';
import { hangSkirt, ragged } from './giantBody.js';
import { rigOf } from './giantRig.js';

/**
 * The court of Castle Hollowmere, on the swordsman's skeleton: the Duke who sold the morning, the nine who serve him,
 * (those who guard his halls have files of their own). What they are wearing when they fall is what they leave
 * (src/data/greatGear.js), so each has a cut and a colour of its own. Lengths are in the skeleton's units; +z is the
 * way they face; every ramp runs dark to light.
 */

const GORE = [0x3a0410, 0x6a0616, 0x9c0c20, 0xd8142e, 0xff6a72, 0xffd8da];
const GOLD = [0x3a2210, 0x64401a, 0x946428, 0xc08c3e, 0xe4b860, 0xf8e0a0];
const PALE = [0x5c4a58, 0x86707e, 0xb09aa4, 0xd4c2c8, 0xeee0e2, 0xfff6f4];

/** `K` is how finely each is carved: the larger it stands, the finer, so a voxel is about as big on all of them. */
const BUILD = {
  sunlessduke: { W: 13.4, D: 8.2, belly: 0, arm: 5.3, leg: 5.7, shoulderX: 18.6, legX: 6.8, neck: 4, K: 1.6 },
};
/** Where each one's mouth, or the light of its eyes, is: metres ahead and up, before its scale. */
export const COURT_FACES = {
  sunlessduke: { fwd: 0.2, up: 1.57 },
  brannoch: { fwd: 0.2, up: 1.54 }, quillmarrow: { fwd: 0.22, up: 1.48 }, oletha: { fwd: 0.18, up: 1.54 },
};
const limb = (q) => !['finger', 'thumb', 'hand', 'claw', 'spur'].includes(q.tag);

/* ------------------------------------------------------------ plate ------------------------------------------------------------ */

/** A knight's harness on every part of him: `trim` along its edges, `mark(q, part)` what is worked into it. */
export function harness(ramp, trim, { mark = () => 0, spots = 0, waist = HIDE, knee = 1, gaunt = 5 } = {}) {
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

const steelFlat = (ramp, u, v) => toneAt(ramp, 0.44 + (vnoise(u * 0.34, v * 0.34, 0, 502) - 0.5) * 0.4);

/* ------------------------------------------------------------ Duke Valdric Corvane, the Sunless ------------------------------------------------------------ */

const NIGHT = [0x09070d, 0x14101a, 0x221b2a, 0x352b40, 0x4e425a, 0x74667e, 0xa89ab0];
const ROYAL = [0x1e0410, 0x3a0818, 0x5e0c20, 0x86142a, 0xb02a3a, 0xd85a5c];
const WHITEHAIR = [0x6e6a7a, 0x9a96a6, 0xc2c0ce, 0xe4e4ee, 0xffffff];
/** The Duke's badge: a black sun with a ragged crown of rays. True on it, for (u, v) from its middle. */
export function blackSun(u, v, r) {
  const d = Math.hypot(u, v) / r;
  if (Math.abs(d - 0.62) < 0.1) return true;
  const a = Math.atan2(u, v) / ((Math.PI * 2) / 9);
  return d > 0.72 && Math.abs(a - Math.round(a)) < (1.12 - d) * 0.62;
}
function sunlessduke(parts, piece) {
  const B = man(parts, piece, BUILD.sunlessduke, {
    skin: PALE,
    head: (K) => carveForm({
      K, box: [-13, 13, -14, 29, -13, 11], blend: 0.95, core: PALE[0],
      shapes: [
        ...faceShapes({ w: 0.92, jaw: 0.98, nose: 1.1, cheeks: 0.9, brow: 1, ears: 2 }), ell('hair', [0, 10.8, -2.8], [5.9, 6, 6.4]), ...both((k) => [path('hair', [[k * 3.4, 14, 1.4], [k * 6, 8, 0.6], [k * 6.6, -2, 1.6], [k * 6.2, -11, 3.4]], 1.9, 0.6), path('hair', [[k * 4, 12, -3], [k * 6.4, 2, -4], [k * 6.4, -11, -4.6]], 2.4, 0.9), path('moustache', [[k * 0.6, 4, 6.6], [k * 2.6, 3.2, 5.8], [k * 4, 0.6, 4.6]], 0.7, 0.3, { hard: true })]), path('hair', [[0, 10, -7], [0, -2, -8], [0, -12, -8]], 3.6, 1.4),
        path('moustache', [[0, 0.4, 6], [0, -3.4, 6.8]], 1, 0.3, { hard: true }), ...both((k) => horn('fang', [k * 1.2, 2.6, 5.9], [0, -1, 0.1], 1.9, 0.45)),
        // The crown: iron, nine rays of it, bent in over his brow as if to keep something off.
        hoop('crown', [0, 13.6, -0.8], 6, 1.05, 'y', { h: 1.7, sq: 1.06 }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return path('ray', [[Math.sin(a) * 6, 14.4, Math.cos(a) * 6.4 - 0.8], [Math.sin(a) * 8, 19, Math.cos(a) * 8.2 - 0.8], [Math.sin(a) * 7, 24.6 + (i === 0 ? 3 : 0), Math.cos(a) * 7 - 0.8]], 1.3, 0.3, { hard: true }); }), ell('gem', [0, 14, 6.2], [1.5, 1.8, 1], { hard: true }),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'hair' || tag === 'moustache') return toneAt(WHITEHAIR, 0.42 + q.ny * 0.2 + (Math.sin(Math.atan2(x, z) * 14 + y * 0.24) > 0.4 ? 0.24 : 0) - q.crease * 0.2);
        if (tag === 'gem') return lamp(GORE[q.ny > 0.2 ? 5 : 3]);
        if (tag === 'fang') return 0xffffff;
        if (tag === 'ray') { const t = q.shape.along(x, y, z); return t > 0.86 ? lamp(GORE[3]) : toneAt(NIGHT, 0.4 + t * 0.5 + q.ny * 0.1); }
        if (tag === 'crown') return Math.abs(y - 13.6) < 0.5 && Math.floor((Math.atan2(x, z) + 9) * 4) % 2 ? lamp(GORE[3]) : steel(NIGHT, q, 0.24);
        return face(q, PALE, { eye: [lamp(GORE[3]), lamp(GORE[5])], rim: 0x4a1c2c, brows: WHITEHAIR[1], hollow: 0.24, tilt: 0.3, mouth: GORE[1] });
      },
    }),
    extra: (part, k) => (part === 'foreArm' ? [path('fin', [[k * 3, -3, 0], [k * 7, -4, -2.4], [k * 9.4, -1, -5]], 1.4, 0.3, { hard: true }), path('fin', [[k * 3, -7, 0], [k * 6.6, -8, -2.4], [k * 8.6, -5.4, -5]], 1.3, 0.3, { hard: true })] : part === 'shin' ? [horn('fin', [0, 1.4, 4], [0, 1, 0.5], 6, 1.7)] : part === 'torso' ? [ell('sun', [0, 16.4, 6.8], [4.4, 4.4, 2], { hard: true })] : []),
    worn: harness(NIGHT, GOLD[3], { waist: ROYAL, mark: (q, part) => {
      const { x, y, d, tag } = q;
      if (tag === 'fin') return d > 0 ? -1 : toneAt(NIGHT, 0.36 + q.shape.along(q.x, q.y, q.z) * 0.6);
      if (part === 'torso' && q.nz > 0) {
        const r = Math.hypot(x, y - 16.4);
        if (tag === 'sun') return d > 0 ? -1 : r < 2.6 ? 0x050308 : r < 3.3 ? lamp(GORE[4]) : GOLD[4];
        if (r < 8 && y < 22 && blackSun(x, y - 16.4, 7.8)) return d > 0.9 ? -1 : lamp(GORE[2]);
      }
      // Thorns of gold run down the plate of his arms and legs.
      if ((part === 'thigh' || part === 'foreArm' || part === 'upperArm') && q.nz > 0.3 && limb(q) && Math.abs(x - Math.sin(y * 0.8) * 1.3) < 0.42 && y < -2 && y > -15) return d > 0.8 ? -1 : GOLD[4];
      return 0;
    } }),
  });
  parts.head.scale.setScalar(1.08);
  const seg = Math.PI / 5;
  const at = (a) => ((((a + seg / 2) % seg) + seg) % seg) / seg;
  hangSkirt(parts, piece, 'tassets', { len: 38, flare: 6, open: 0.8, layers: [
    { out: 1.5, thick: 1.4, hem: (a) => { const u = Math.abs(at(a) - 0.5); return u < 0.45 ? 19 - u * 17 : 0; }, paint: (p) => { const u = (at(p.a) - 0.5) * 8; return p.hem < 0.9 || Math.abs(u) > 3.2 ? GOLD[3] : p.h < 1.6 ? GOLD[4] : blackSun(u, p.h - 8, 3) ? lamp(GORE[3]) : Math.abs(((p.h + 1) % 5.4) - 2.7) < 0.24 ? NIGHT[0] : steelFlat(NIGHT, p.a * 9, p.h); } },
    { out: -0.4, thick: 1.2, hem: ragged(38, 13, 8, 611), folds: 10, deep: 1.1, paint: (p) => (p.hem < 1 ? GOLD[3] : p.hem < 1.8 ? GOLD[1] : toneAt(ROYAL, 0.42 + p.fold * 0.26 - p.t * 0.16)) },
  ] });
  // Shoulders in the shape of bats' wings, three plates and three spurs to each.
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 7.6, NIGHT, { n: 3, trim: GOLD[4], shapes: [0, 1, 2].map((i) => path('batwing', [[k * 1, 4.4 - i, 3 - i * 4], [k * (8.4 + i * 0.6), 9.4 - i * 2.4, 3.4 - i * 4.4], [k * (12 + i * 0.4), 17 - i * 4, 2 - i * 5.6]], 1.9, 0.3, { hard: true })), more: (q) => (q.tag === 'batwing' ? (q.d > 0 ? -1 : q.shape.along(q.x, q.y, q.z) > 0.84 ? GOLD[5] : toneAt(NIGHT, 0.36 + q.shape.along(q.x, q.y, q.z) * 0.4 + q.ny * 0.2)) : 0) }), { y: 25 });
  hang(parts.body, piece, 'collar', () => carveForm({
    K: B.K, box: [-22, 22, -4, 27, -16, 8], shell: 0.2, core: ROYAL[0], shapes: Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * 0.31; return path(i % 2 ? 'web' : 'rib', [[Math.sin(a) * 8, -2, -Math.cos(a) * 6 + 1], [Math.sin(a) * 13, 9, -Math.cos(a) * 9.6 + 1.4], [Math.sin(a) * 18.4, 22 - Math.abs(i - 5) * 1.5 + (i % 2 ? -3 : 0), -Math.cos(a) * 11.4 + 1]], 2.1, i % 2 ? 2.2 : 1.6, { hard: true, flat: 1.5 }); }),
    paint: (q) => { if (q.d > 0.2) return 0; const t = q.shape.along(q.x, q.y, q.z); return t > 0.93 ? GOLD[4] : q.nz > 0 ? toneAt(ROYAL, 0.44 + t * 0.4 - q.crease * 0.3) : q.tag === 'rib' ? NIGHT[4] : toneAt(NIGHT, 0.3 + t * 0.2); },
  }), 0, 22, -1);
  // A cloak cut like a wing: black without and red within, its hem in points.
  parts.cape = hang(parts.body, piece, 'cape', () => cape(1.4, B.D, { w0: 14, w1: 29, len: 60, folds: 3.5, deep: 2.2, thick: 1.3, curve: 7, hem: (u) => 11 * (1 - Math.abs(((u * 3.5 + 20) % 1) - 0.5) * 2) ** 1.6, outer: (p) => (p.hem < 1.2 ? GOLD[3] : Math.abs(((p.u * 3.5 + 20) % 1) - 0.5) > 0.47 ? NIGHT[5] : blackSun(p.x, p.h - 21, 9) ? lamp(GORE[2]) : toneAt(NIGHT, 0.24 + p.fold * 0.16)), inner: (p) => toneAt(ROYAL, 0.5 + p.fold * 0.24 - p.t * 0.2) }), 0, 24, -1.4);
  // What he traded for: the sun, as it is over Hollowmere.
  parts.halo = hang(parts.body, piece, 'halo', () => carveForm({
    K: 1.2, box: [-22, 22, -22, 22, -2, 2], core: GORE[2], shapes: [hoop('ring', [0, 0, 0], 13, 0.9, 'z'), hoop('ring', [0, 0, 0], 10.6, 0.45, 'z'), ...Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; const l = i % 2 ? 4 : 7.4; const w = i % 2 ? 0 : 0.09; return path('ray', [[Math.sin(a) * 13.4, Math.cos(a) * 13.4, 0], [Math.sin(a + w) * (13.4 + l * 0.6), Math.cos(a + w) * (13.4 + l * 0.6), 0], [Math.sin(a) * (13.4 + l), Math.cos(a) * (13.4 + l), 0]], 1.1, 0.25, { hard: true }); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? lamp(Math.hypot(q.x, q.y) < 12 ? 0xff7a3a : GORE[4]) : lampAt([GORE[1], GORE[2], GORE[3], 0xff7a3a], 1 - q.shape.along(q.x, q.y, q.z))),
  }), 0, 35, -(B.D + 5));
  // Daybane: a blade with the light taken out of it, and a red edge where it went.
  parts.sword.add(piece('daybane', () => sword(B.K, {
    L: 66, thick: 1.5, zpad: 13, pad: 6, ramp: NIGHT, edge: lamp(GORE[3]), grip: ROYAL, pommel: 2.6,
    wide: (t) => { const y = t * 56.6; const flame = Math.sin(y * 0.42) * 1.1 * (1 - t); const w = t > 0.88 ? (1 - t) * 44 : 5.2 - t * 1.6; return [-w + flame, w + flame]; },
    flat: (t, z, x, e) => { const c = z - Math.sin(t * 56.6 * 0.42) * 1.1 * (1 - t); return e > 0.95 && e < 1.7 ? lamp(GORE[1]) : Math.abs(c) < 0.6 && t < 0.8 ? (Math.floor(t * 30) % 3 ? lamp(GORE[2]) : 0x050308) : t < 0.12 && Math.hypot(c, (t - 0.06) * 56) < 2.4 ? GOLD[4] : 0; },
    guard: [...both((k) => path('quill', [[0, 9, 0], [0, 9, k * 6], [0, 13, k * 11.4]], 2, 0.4, { hard: true })), ...both((k) => path('quill', [[0, 8, 0], [0, 5.4, k * 5], [0, 2.4, k * 6.4]], 1.4, 0.3, { hard: true })), ell('boss', [0, 9.4, 0], [2.8, 3.4, 3.4], { hard: true })],
    hilt: (q) => { if (q.d > 0) return 0; if (q.tag !== 'boss') return q.tag === 'pommel' ? lamp(GORE[3]) : steel(GOLD, q, 0.06); const r = Math.hypot(q.y - 9.4, q.z); return r < 1.5 ? 0x050308 : r < 2.2 ? lamp(0xff7a3a) : GOLD[4]; },
  })));
  parts.shouldered = false;
  throws(parts, piece, 'moon', () => carveForm({ K: 1.3, box: [-13, 13, -13, 15, -13, 13], blend: 1.2, core: GORE[3], shapes: [ell('moon', [0, 0, 0], 9.6), ...Array.from({ length: 6 }, (_, i) => tongue(Math.sin(i * 1.05) * 7, 3, Math.cos(i * 1.05) * 7, 10, 2.4, Math.sin(i) * 2, Math.cos(i) * 2, i + 30))], paint: (q) => (q.tag === 'flame' ? fire(GORE, q) : q.d > 0 ? 0 : vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 612) > 0.6 ? lamp(GORE[1]) : lampAt(GORE.slice(2), 0.3 + q.ny * 0.3)) }));
}

const COURT_BUILD = { sunlessduke };
/** Each builds a model: `COURT_RIGS[type]()`. */
export const COURT_RIGS = Object.fromEntries(Object.entries(COURT_BUILD).map(([k, fn], i) => [k, rigOf(`hw${i}`, fn)]));
