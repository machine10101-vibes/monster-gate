import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, thigh as thighOf, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Duke Valdric Corvane, the Sunless, carved in pieces over the kit's man: an old man, and a tired one, in the state armour of a duchy. Black
 * plate and gold over red brocade; a crown with nine rays to it; and behind his head, wherever he goes, the sun as it has looked over
 * Hollowmere since he sold it, with a black thing in front of it and the fire coming round the edge. His cloak is cut like a wing, and the
 * bottom of it is asleep: it is bats. Round his neck in a little gold cage is the last hour of daylight, that he kept back. The palm he
 * signed with has never closed. One unit is VALDRIC_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;
const TAU = PI * 2;
export const VALDRIC_U = 0.036;
export const VALDRIC_BONES = { hip: 28.5, waist: 1.6, neck: [0, 15.4, 0.1], shoulder: [8.5, 12.6, -0.2], arm: 9.6, grip: 10.2, wrist: 9.4, leg: [3.5, 0, 0], thigh: 13.2, shin: 12.5, sole: 2.8 };
const H = { hard: true };
const FINE = 2.3;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const NIGHT = [0x07060b, 0x110f18, 0x1d1a28, 0x2e2a3e, 0x474058, 0x746a86, 0xb4a8c4];
const GOLD = [0x3a240c, 0x6a4616, 0x9c6e24, 0xcc983a, 0xf0c868, 0xfff0b8];
const ROYAL = [0x22040c, 0x420914, 0x68101e, 0x92182a, 0xbc3038, 0xe0625c];
const MAIL = [0x0b0a10, 0x1a1822, 0x302c3c, 0x524c60];
const SKIN = [0x5a4850, 0x84706e, 0xae9a92, 0xd0beb2, 0xe8dacc, 0xfaf2e6];
const WHITE = [0x5c5a68, 0x8c8a98, 0xb8b6c2, 0xdcdae2, 0xf4f4f8, 0xffffff];
const DARK = 0x050308;
/** What comes round the edge of it: from the edge outward. */
export const CORONA = [0xfff2c0, 0xffc45a, 0xff8428, 0xe8401a, 0x9c1612, 0x4c0a10].map((c) => c | GLOW);
/** Daylight. */
export const DAY = [0xffffff, 0xfff4c8, 0xffdc78, 0xf6b440].map((c) => c | GLOW);
const BLOOD = [0xff5a50, 0xe01c2c, 0x980c1c].map((c) => c | GLOW);

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v, step) => abs(wrap(v / step, 1) - 0.5);
const steel = (q, more = 0) => metal(NIGHT, q, more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1501) - 0.5) * 0.14);
const gold = (q, more = 0) => toneAt(GOLD, lit(q, more, { base: 0.54, top: 0.32, front: 0.1, fold: 0.4, mottle: 0.1, size: 1.2 }));
const mail = (q) => toneAt(MAIL, lit(q, wave(q.y + (floor((atan2(q.x, q.z) * 5) / 0.9) % 2) * 0.5, 1.1) < 0.17 ? -0.3 : 0.04));
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
/** Red brocade: a black sun, over and over, small. */
const brocade = (q, u, v, more = 0) => { const row = floor(v / 5.6); const d = hypot(wrap(u + (row % 2) * 3.4, 6.8) - 3.4, wrap(v, 5.6) - 2.8); return cloth(ROYAL, q, more + (d < 0.75 ? -0.34 : d < 1.5 ? 0.2 : 0), { base: 0.44, top: 0.2, fold: 0.4, mottle: 0.06 }); };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('mail', 'y', [[-3, 0, 0, 5.3, 3.9, 3.8], [0, 0, 0.1, 5.1, 3.9, 3.7], [3.4, 0, 0.1, 5.9, 4.6, 4], [7, 0, 0, 7.6, 5.7, 4.7], [10.2, 0, -0.1, 8.7, 5.9, 5], [12.6, 0, -0.3, 8, 4.8, 4.8], [14.2, 0, -0.3, 5.6, 3.6, 3.9], [15.8, 0, -0.1, 3.2, 2.8, 3]]);
const BREAST = worked(TRUNK, (x, y, z) => (z > 0 ? 0.9 * max(0, 1 - abs(x) / 6) * clamp01((14.4 - y) / 5) * clamp01((y - 3) / 4) : 0));
const THROAT = loft('gorget', 'y', [[12, 0, -0.1, 6.2, 4.8, 5], [13.8, 0, 0, 4.7, 4.2, 4.5], [16, 0, 0.1, 3.7, 3.8, 3.8], [18, 0, 0.2, 3.9, 4, 4]], H);
/** Where the sun of it is, on his breastplate. */
const BADGE = [0, 9.4, 7.6];
const chest = () => ({
  K: 1.6, box: [-11, 11, -3.4, 18, -7.4, 9], blend: 0.7, shell: 0.3, core: MAIL[0],
  shapes: [
    TRUNK,
    { tag: 'plate', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 0.8) - 0.5, y - 14 + 0.1 * abs(x), 4.4 - 0.1 * abs(x) - y) },
    { tag: 'edge', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 1.05) - 0.62, min(abs(y - 13.6 + 0.1 * abs(x)) - 0.46, abs(y - 4.8 + 0.1 * abs(x)) - 0.46)) },
    // Three lapped plates down to his belt.
    ...[0, 1, 2].map((i) => ({ tag: 'lame', hard: true, low: 2.6 - i * 1.9, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 0.66 + 0.1 * i - 0.24 * clamp01((4.6 - i * 1.9 - y) / 2)) - 0.46, y - 5 + i * 1.9, 2.6 - i * 1.9 - y) })),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.2) - 0.7, abs(y + 1.9) - 0.9) },
    // The sun on his breast.
    ell('sun', BADGE, [2.5, 2.5, 1.5], H), hoop('fire', [0, BADGE[1], 8.2], 2.6, 0.6, 'z', H),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; const l = i ? 5 : 5.6; return path('ray', [[sin(a) * 3, BADGE[1] + cos(a) * 3, 8 - 0.1 * abs(sin(a) * 3)], [sin(a) * l, BADGE[1] + cos(a) * l, 7.7 - 0.07 * (sin(a) * l) ** 2 - 0.12 * max(0, cos(a) * l)]], 0.85, 0.3, H); }),
    { tag: 'gorget', hard: true, d: (x, y, z) => max(abs(THROAT.d(x, y, z)) - 0.5, 12 + 0.12 * abs(x) - y, y - 16.4 - 0.9 * ramp01(0.6, 2.4, abs(atan2(x, z)))) },
    // The chain of it, from his collar.
    ...both((s) => path('chain', [[s * 4.4, 14, 3.9], [s * 3.9, 10, 6.6], [s * 2.2, 6.2, 7.2], [s * 0.5, 4.6, 6.9]], 0.42, 0.42, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'plate': return z < 0 && abs(x) < 0.4 ? NIGHT[0] : abs(wrap(abs(x) * 0.7 + y * 0.5, 4.4) - 2.2) < 0.17 && z > 0 && hypot(x, y - BADGE[1]) > 5.4 ? GOLD[2] : steel(q, 0.02);
      case 'edge': return gold(q, 0.06);
      case 'lame': return y - q.shape.low < 0.55 ? gold(q, -0.06) : steel(q, 0.02);
      case 'belt': return abs(y + 1.9) > 0.55 ? gold(q, -0.1) : wave(atan2(x, z) * 5.4, 2.2) < 0.12 ? GOLD[4] : cloth(ROYAL, q, 0);
      case 'sun': return hypot(x, y - BADGE[1]) < 2.2 ? DARK : CORONA[1];
      case 'fire': return CORONA[hypot(x, y - BADGE[1]) < 2.6 ? 1 : 2];
      case 'ray': case 'chain': return gold(q, tag === 'chain' && wave(y * 1.2, 1) < 0.14 ? -0.4 : 0.12);
      case 'gorget': return inward(q) ? ROYAL[2] : y > 15.8 + 0.9 * ramp01(0.6, 2.4, abs(atan2(x, z))) ? gold(q, 0.06) : steel(q, 0.02);
      default: return mail(q);
    }
  },
});
const hips = () => ({
  K: 1.6, box: [-7, 7, -6.4, 1.6, -6, 6], blend: 0.8, core: MAIL[0],
  shapes: [loft('mail', 'y', [[-6, 0, 0, 5.4, 4.2, 4.2], [-1, 0, 0, 5.6, 4.2, 4], [1.4, 0, 0, 5.2, 3.9, 3.8]])],
  paint: (q) => (q.d > 0 ? 0 : mail(q)),
});

/** From his belt: black plates to the thigh, each with a gold edge to a point; and the red under them to the shin. */
const HEM = -21.6;
const SKIRT = loft('coat', 'y', [[HEM - 1.4, 0, -0.6, 10, 8.2, 10], [-13, 0, -0.3, 8.9, 7.4, 8.4], [-5, 0, 0, 7.7, 6.4, 6.6], [0.6, 0, 0, 6.3, 5.2, 5.1]]);
const pleat = (x, y, z) => (0.46 * sin(atan2(x, z) * 10 + 0.6) + 0.24 * sin(atan2(x, z) * 4)) * clamp01(-y / 8);
const COATED = worked(SKIRT, pleat);
const slit = (y) => 0.1 + 0.022 * max(0, -y);
const coatHem = (x, z) => { const a = atan2(x, z); return HEM + 1.4 * vnoise(sin(a) * 4, 1, cos(a) * 4, 1505); };
/** The plates of it: how far across the one there this is, and how far down it goes there. */
const TASSETS = 8;
const tasset = (x, z) => { const a = (atan2(x, z) / TAU) * TASSETS; const v = abs(a - floor(a) - 0.5) * 2; return [v, -11.6 + 4.6 * v ** 1.6]; };
const skirts = () => ({
  K: 1.45, box: [-12, 12, HEM - 0.4, 1.2, -12.6, 10.4], blend: 0.1, core: ROYAL[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(COATED.d(x, y, z) + 0.1) - 0.56, y + 1, coatHem(x, z) - y, (slit(y) - abs(atan2(x, z))) * 7) },
    { tag: 'tasset', hard: true, d: (x, y, z) => { const [v, low] = tasset(x, z); return max(abs(SKIRT.d(x, y, z) - 1.3 + 0.5 * v * v) - 0.5, y - 0.7, low - y, (v - 0.94) * 3); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (inward(q)) return tag === 'coat' ? ROYAL[1] : NIGHT[1];
    if (tag === 'tasset') {
      const [v, low] = tasset(x, z);
      if (y - low < 0.75 && v < 0.94) return gold(q, 0);
      return v < 0.1 ? NIGHT[4] : steel(q, 0.02 - 0.16 * v);
    }
    const up = y - coatHem(x, z);
    if (abs(atan2(x, z)) - slit(y) < 0.09 || (up < 1.9 && up > 0.8)) return gold(q, -0.1);
    return up < 0.8 ? ROYAL[0] : brocade(q, atan2(x, z) * 8.6, y, -0.2 * pleat(x, y, z) - 0.12);
  },
});

/* ------------------------------------------------------------ his cloak ------------------------------------------------------------ */

/** Hung from the back of his shoulders; how long it is; and where the bones of it are, across it, from the middle. */
export const CLOAK_AT = [0, 12.8, -5];
export const CLOAK = { low: -35.6, top: 8.4, wide: 17.4 };
export const halfOf = (y) => CLOAK.top + (CLOAK.wide - CLOAK.top) * ramp01(1, CLOAK.low, y) ** 0.8;
/** How far behind that it hangs, at (x, y). */
export const hangsAt = (x, y) => -0.6 - 4.4 * ramp01(-2, CLOAK.low, y) + (x / halfOf(y)) ** 2 * (4.2 - 1 * ramp01(0, CLOAK.low, y)) + 0.7 * cos((x / halfOf(y)) * 9.4) * ramp01(-3, -26, y);
const BONES = 6;
/** Across it, between one bone and the next: 0 on a bone, 1 half way. */
const between = (x, y) => { const u = ((x / halfOf(y) + 1) / 2) * BONES; return 1 - abs(u - floor(u) - 0.5) * 2; };
const cloakHem = (x, y) => CLOAK.low + 5.6 * sin(between(x, y) * PI * 0.5) ** 0.7;
const cloak = () => ({
  K: 1.3, box: [-18.4, 18.4, CLOAK.low - 0.4, 1.8, -8, 5.4], blend: 0.1, core: NIGHT[0],
  shapes: [
    { tag: 'web', hard: true, d: (x, y, z) => max(abs(z - hangsAt(x, y)) - 0.5, (abs(x) - halfOf(y)) * 0.8, y - 1.2 + (x / 7) ** 2, cloakHem(x, y) - y) },
    { tag: 'bone', hard: true, d: (x, y, z) => max(hypot(z - hangsAt(x, y) + 0.6, between(x, y) * halfOf(y) / BONES) - 0.66 + 0.2 * ramp01(-10, CLOAK.low, y), abs(x) - halfOf(y) - 0.3, y - 0.8, cloakHem(x, y) - 1 - y) },
    pair(ell('clasp', [6.8, 0.2, 1.8], [1.9, 1.9, 1.4], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'clasp') { const r = hypot(abs(x) - 6.8, y - 0.2); return r < 0.9 ? DARK : r < 1.3 ? CORONA[2] : gold(q); }
    const up = y - cloakHem(x, y);
    if (tag === 'bone') return y < CLOAK.low + 7 ? NIGHT[2] : steel(q, -0.02);
    if (z > hangsAt(x, y) + 0.1) return up < 1.3 ? GOLD[2] : brocade(q, x, y, 0.1 * cos((x / halfOf(y)) * 9.4) + 0.04);
    return up < 1.2 ? NIGHT[4] : toneAt(NIGHT, 0.12 + 0.2 * between(x, y) * (1 - 0.4 * ramp01(0, CLOAK.low, y)) + 0.1 * (vnoise(x * 0.5, y * 0.12, 1, 1507) - 0.5));
  },
});
/** And what stands up behind his head of it: the other two wings. */
export const COLLAR_AT = [0, 12.2, -2.8];
const WINGS = { from: 0.17, to: 1.42, low: 4, tip: 19.4, web: 13.6 };
const ruff = () => {
  const leaf = (x, y) => -1.2 - 0.16 * y + 0.03 * x * x;
  const at = (a) => ((abs(a) - WINGS.from) / (WINGS.to - WINGS.from)) * 3;
  const gap = (a) => { const u = at(a); return 1 - abs(u - floor(u) - 0.5) * 2; };
  const rim = (a) => WINGS.web + (WINGS.tip - WINGS.web - 1.9 * at(a)) * (1 - sin(gap(a) * PI * 0.5) ** 0.6);
  return {
    K: 1.65, box: [-18.6, 18.6, -4, 20, -6.4, 9], blend: 0.1, core: NIGHT[0],
    shapes: [{ tag: 'leaf', hard: true, d: (x, y, z) => { const r = hypot(x, y + 1); const a = atan2(x, y + 1); return max(abs(z - leaf(x, y)) * 0.86 - 0.48, r - rim(a), WINGS.low - r, (abs(a) - WINGS.to) * r, (WINGS.from - abs(a)) * r); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const r = hypot(x, y + 1);
      const a = atan2(x, y + 1);
      const off = gap(a) * 0.5 * ((WINGS.to - WINGS.from) / 3) * r;
      if (off < 0.5) return r > rim(a) - 2.4 ? GOLD[4] : q.nz > 0 ? gold(q, 0.06) : steel(q, 0.1);
      if (rim(a) - r < 0.7) return GOLD[3];
      return q.nz > 0 ? cloth(ROYAL, q, 0.02 + 0.016 * r - 0.14 * gap(a)) : NIGHT[1];
    },
  };
};

/** One of the bats, or half of one: its middle is where it is pivoted, its wing out to the side. It looks along +z. */
const batOf = (s) => () => ({
  K: 1.5, box: [s > 0 ? -0.2 : -9.6, s > 0 ? 9.6 : 0.2, -1.3, 2.6, -4.6, 3.6], blend: 0.3, core: NIGHT[1],
  shapes: [
    ell('fur', [s * 0.4, 0, 0], [1.1, 1.1, 2.1]), ell('fur', [s * 0.4, 0.5, 2], [1, 0.95, 1]), path('fur', [[s * 0.7, 1, 1.8], [s * 1, 2.4, 1.7]], 0.55, 0.16, H), ell('eye', [s * 0.62, 0.7, 2.9], [0.34, 0.34, 0.34], H),
    { tag: 'wing', hard: true, d: (x, y, z) => { const u = s * x; const back = u < 4 ? -3.2 : -3.8 + (u - 4) * 0.72; return max(abs(y - 0.06 * u) - 0.4, 0.2 - u, u - 9, z - 1.5 + 0.03 * (u - 3) ** 2, back + 1.5 * wave(u + 0.6, 2.8) - z); } },
  ].map((o) => cut(o, (x) => -s * x)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? 0xff4a30 : q.tag === 'wing' ? (wave(s * q.x + 0.6, 2.8) > 0.42 || q.z > 0.9 ? NIGHT[4] : q.ny > 0 ? NIGHT[2] : ROYAL[2]) : toneAt(NIGHT, lit(q, 0.1))),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

export const JAW_AT = [0, 2.9, 0.4];
const SKULL = loft('skin', 'y', [[0.6, 0, 0.2, 2.2, 2.4, 2.2], [2.6, 0, 0.3, 2.9, 3.4, 3], [4.6, 0, 0.1, 3.4, 3.7, 3.8], [7.2, 0, -0.4, 3.5, 3.7, 4.2], [9.4, 0, -0.7, 2.7, 2.7, 3.2], [10.4, 0, -0.8, 1.2, 1.2, 1.4]]);
const EYE = [1.55, 4.75];
const head = () => ({
  K: FINE, box: [-6.2, 6.2, -3.4, 11, -5.6, 6.4], blend: 0.35, core: SKIN[0],
  shapes: [
    less(SKULL, ...[-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 4.1], [1.1, 0.7, 1.4], { rot: [0, 0, s * -0.16] }))), path('skin', [[0, 1.4, -0.6], [0, -2.8, -0.2]], 1.9, 2),
    path('skin', [[-2.6, 5.9, 3], [0, 5.5, 3.7], [2.6, 5.9, 3]], 0.62, 0.62), pair(ell('skin', [2.3, 3.6, 2.6], [1, 0.6, 1])), path('skin', [[0, 5.4, 3.5], [0, 4.2, 4.6], [0, 3.1, 4.7]], 0.42, 0.7),
    ...both((s) => [
      ell('eye', [s * EYE[0], EYE[1] - 0.05, 3.1], [0.84, 0.56, 0.6], H),
      path('brow', [[s * 0.7, 5.9, 4], [s * 2, 6.7, 3.8], [s * 3.4, 6.5, 2.6]], 0.5, 0.26, H),
      // Ears that have got longer.
      path('ear', [[s * 3.2, 3.8, -0.4], [s * 4, 5.4, -1.2], [s * 4.9, 7.8, -2.4]], 0.95, 0.2, H),
      // A moustache to be painted in.
      path('hair', [[s * 0.2, 2.4, 4.5], [s * 1.6, 2, 4.3], [s * 2.7, 0.6, 3.7], [s * 2.9, -1.4, 3.6]], 0.72, 0.2, H),
      path('fang', [[s * 0.75, 1.9, 4], [s * 0.72, 0.8, 4.2]], 0.34, 0.12, H),
    ]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') return abs(abs(x) - EYE[0]) < 0.38 ? CORONA[0] : CORONA[2];
    if (tag === 'brow' || tag === 'hair') return toneAt(WHITE, lit(q, wave(x * 1.4 + y * 0.4, 1) < 0.16 ? -0.2 : 0.12));
    if (tag === 'fang') return 0xffffff;
    const u = hypot((abs(x) - EYE[0]) / 1.3, (y - EYE[1]) / 0.96);
    if (z > 1.4 && u < 0.86) return 0x3c1c28;
    // He has not slept for three hundred years, and it is under his eyes.
    if (z > 1.4 && y < EYE[1] && u < 1.36) return SKIN[1];
    if (z > 2 && y > 1.2 && y < 1.9 && abs(x) < 1.7) return 0x2a0810;
    const gaunt = abs(x) > 1.7 && y < 3.3 && y > 0.8 && z > 0 ? -0.24 : 0;
    const lined = z > 2 && y > 7 && abs(wrap(y + 0.1 * x * x, 1.1) - 0.5) < 0.12 ? -0.16 : 0;
    return toneAt(SKIN, lit(q, 0.1 + gaunt + lined, { base: 0.54, top: 0.18, front: 0.12, fold: 0.42, mottle: 0.08, size: 1.6 }));
  },
});
const jaw = () => ({
  K: FINE, box: [-3.4, 3.4, -9, 0.8, -1.2, 6.4], blend: 0.35, core: SKIN[0],
  shapes: [
    ...both((s) => path('skin', [[s * 2.4, 0, 0], [s * 2.1, -1.6, 1.2], [0, -2.5, 3.2]], 0.7, 0.95)), ell('skin', [0, -2.2, 3.1], [1.4, 0.8, 0.9]),
    path('hair', [[0, -2, 3.8], [0, -4.8, 4.6], [0.2, -8.4, 4]], 1.35, 0.18, H), ...both((s) => path('hair', [[s * 0.8, -2.2, 3.4], [s * 1, -4.4, 3.8], [s * 0.4, -6.8, 3.6]], 0.8, 0.16, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? toneAt(WHITE, lit(q, wave(q.x * 1.6 + q.y * 0.2, 1) < 0.15 ? -0.2 : 0.1)) : q.ny > 0.5 && q.z > 1.6 ? 0x5e1420 : toneAt(SKIN, lit(q, -0.02))),
});
/** Down his back, and nobody to cut it. */
export const HAIR_LONG = 21;
const hair = () => ({
  K: 1.7, box: [-6.4, 6.4, -14.6, 11.6, -8, 3.6], blend: 0.5, core: WHITE[0],
  shapes: [
    cut(ell('hair', [0, 5.6, -1.5], [4.4, 5.4, 4.5]), (x, y, z) => max(z - 0.8 + 0.5 * max(0, 7.4 - y) - (y > 8.4 ? 3 : 0), -9)),
    ...[[-3.4, -4.4, 0.2], [-1.7, -4.8, 1.4], [0, -5, 0.6], [1.7, -4.8, 2.2], [3.4, -4.4, 3.4]].map(([x, z, k], i) => path('lock', [[x * 0.8, 6, -3.2], [x * 1.1, -0.4, z], [x * 1.2 + 0.7 * sin(k), -7, z - 0.6], [x * 1.12 + 0.9 * sin(k + 1), -13.6 + (i % 2) * 1.8, z - 1]], 2, 0.4, { hard: true, flat: 0.7 })),
    ...both((s) => path('lock', [[s * 3.4, 6.6, 0.4], [s * 4.4, 2, 0.8], [s * 4.8, -3, 1.9], [s * 4.2, -8, 2.7]], 1.15, 0.24, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : toneAt(WHITE, lit(q, (wave(atan2(q.x, q.z + 1) * 4 + q.x * 0.9 + sin(q.y * 0.4) * 0.3, 1) < 0.14 ? -0.26 : 0) - 0.06 * clamp01(-q.y / 12)))),
});
/** The Unrisen Crown: black iron, and nine rays, bent in over his brow as if to keep something off. */
export const CROWN_AT = [0, 8.6, -0.8];
const crown = () => ({
  K: 1.95, box: [-7.6, 7.6, -1.6, 13.4, -7.8, 7.8], blend: 0.1, core: NIGHT[0],
  shapes: [
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 4.15, z / 4.6) * 4.4 - 4.4) - 0.5, abs(y - 0.4) - 1.3) }, ...[-0.9, 1.7].map((y) => ({ tag: 'rim', hard: true, d: (x, yy, z) => max(abs(hypot(x / 4.15, z / 4.6) * 4.4 - 4.6) - 0.6, abs(yy - y) - 0.36) })),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; const l = i === 0 ? 10.4 : i === 1 || i === 8 ? 8.2 : 7; return path('ray', [[sin(a) * 4.2, 1.6, cos(a) * 4.6], [sin(a) * 5.9, 1.6 + l * 0.42, cos(a) * 6.3], [sin(a) * 5.2, l, cos(a) * 5.5]], 0.68, 0.16, { hard: true, i }); }),
    ell('sun', [0, 0.5, 5], [1.2, 1.35, 0.8], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sun') return hypot(q.x, q.y - 0.5) < 0.72 ? DARK : CORONA[1];
    if (q.tag === 'ray') { const t = q.shape.along(q.x, q.y, q.z); return t > 0.8 ? GOLD[4] : t > 0.7 ? GOLD[3] : steel(q, -0.06); }
    return q.tag === 'rim' ? gold(q, 0.04) : steel(q, 0.02);
  },
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const SLEEVE = loft('mail', 'y', [[-9.8, 0, 0, 2.2, 2.3, 2.3], [-6, 0, 0, 2.7, 2.9, 2.8], [-2.6, 0, 0, 3.1, 3.2, 3.1], [1, 0, 0, 3, 3.1, 3.1], [2.6, 0, 0, 1.8, 2.2, 2.2]]);
/** On each shoulder a sun, and three horns of a wing going up from behind it. */
const arm = (s) => () => ({
  K: 1.55, box: [s > 0 ? -4.6 : -13.4, s > 0 ? 13.4 : 4.6, -10.4, 12.6, -8.4, 6.8], blend: 0.6, shell: 0.3, core: MAIL[0],
  shapes: [
    SLEEVE,
    ...[0, 1, 2].map((i) => ({ tag: 'lame', hard: true, up: (y) => y + 2.8 + i * 2.2, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 1.1 + i * 0.22 - 0.3 * clamp01((-1 - i * 2.2 - y) / 2)) - 0.46, y + i * 2.2 - 0.6, -2.8 - i * 2.2 - y) })),
    cut(ell('dome', [s * 1.4, 1.6, 0], [5.8, 4.4, 5.6], H), (x, y) => -1.4 - y - 0.2 * s * x), hoop('rim', [s * 1.4, -0.9, 0], 5.5, 0.6, 'y', { hard: true, h: 0.7 }),
    ell('sun', [s * 5.8, 2.6, 1.6], [1.8, 2.2, 2.2], H),
    ...[[8.4, 11.8, -2.4, 1.35], [11, 8, -4.4, 1.25], [12.2, 3.6, -5.8, 1.1]].map(([x, y, z, r]) => path('horn', [[s * 3, 3, -1.6], [s * (x * 0.78), y * 0.62 + 1.4, z * 0.8], [s * x, y, z]], r, 0.2, H)),
    // The web between them.
    { tag: 'web', hard: true, d: (x, y, z) => { const u = s * x - 3; const v = y - 2.4; const r = hypot(u, v); const a = atan2(u, v); return max(abs(z + 1.9 + 0.36 * u - 0.12 * v) - 0.4, r - 7.6 - 1.6 * abs(cos((a - 0.55) * 3.6)), 2 - r, 0.5 - a, a - 1.5); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lame') return q.shape.up(y) < 0.5 ? gold(q, -0.16) : steel(q, -0.02);
    if (tag === 'dome') return steel(q, -0.14);
    if (tag === 'rim') return gold(q, 0.02);
    if (tag === 'sun') { const r = hypot(y - 2.6, z - 1.6); return r < 1.3 ? DARK : r < 1.8 ? CORONA[1] : GOLD[4]; }
    if (tag === 'horn') return q.shape.along(x, y, z) > 0.74 ? GOLD[4] : steel(q, 0.12);
    if (tag === 'web') return q.nz > 0 ? cloth(ROYAL, q, 0.1) : NIGHT[1];
    return mail(q);
  },
});
const fore = (s) => () => ({
  K: 1.7, box: [-7.8, 7.8, -11, 3, -8.4, 4.4], blend: 0.5, core: MAIL[0],
  shapes: [
    loft('mail', 'y', [[-9.4, 0, 0, 1.6, 1.8, 1.7], [-5, 0, 0, 2.4, 2.5, 2.4], [0, 0, 0, 2.3, 2.3, 2.4], [1.6, 0, 0, 1.8, 1.8, 1.9]]),
    loft('plate', 'y', [[-9.6, 0, 0, 2.6, 2.8, 2.7], [-8.6, 0, 0, 2.2, 2.4, 2.3], [-4.6, 0, 0, 3, 3.1, 3], [-1.8, 0, 0, 3, 3.1, 3]], H), hoop('band', [0, -9.3, 0], 2.6, 0.46, 'y', H), hoop('band', [0, -1.9, 0], 3, 0.46, 'y', H),
    ell('cop', [0, 0.3, -0.8], [2.9, 2.4, 2.7], H), path('spine', [[s * 0.6, 0.6, -2.4], [s * 1.4, 1.4, -5], [s * 1.8, 0.6, -7.8]], 1.1, 0.18, H),
    ...[[-3.4, 5.4], [-6, 4.8]].map(([y, l]) => path('spine', [[s * 1.8, y, -1.6], [s * (1 + l * 0.7), y + 0.8, -3.4], [s * (1.6 + l), y + 2.6, -4.6]], 0.8, 0.16, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spine') return q.shape.along(x, y, z) > 0.55 ? GOLD[4] : gold(q, -0.1);
    if (tag === 'band') return gold(q, -0.02);
    if (tag === 'cop') return steel(q, 0.1);
    // A window in it, with fire behind.
    if (tag === 'plate') { const v = hypot(z / 0.8, (y + 5.4) / 2.7); return s * x > 0 && v < 0.8 ? CORONA[y > -5 ? 1 : 2] : s * x > 0 && v < 1.2 ? GOLD[3] : steel(q, 0.02); }
    return mail(q);
  },
});
const glove = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? ((q.shape.along ? q.shape.along(q.x, q.y, q.z) * 3.4 : 0) % 1 < 0.2 ? NIGHT[0] : steel(q, 0.14)) : q.y > 0.7 ? gold(q, -0.06) : wave(q.y, 1.3) < 0.13 ? NIGHT[0] : steel(q, 0.06));
const SIZE = 1.18;
const HAND = { K: FINE, blend: 0.4, core: MAIL[0] };
const handR = () => ({ ...HAND, box: [-3.4, 3.4, -3.2, 2.9, -3.4, 3.4], shapes: fist(1, SIZE), paint: glove });
/** The one he signed with is bare, and it is open: across the inside of it. */
const handL = () => ({
  ...HAND, box: [-3.4, 3.4, -5.8, 2.7, -3.4, 3.8], shapes: [...palm(-1, SIZE), hoop('cuff', [0, 1.5, 0], 1.6, 0.62, 'y', H)], core: SKIN[0],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cuff') return gold(q);
    const c = q.y + 0.9 - 0.34 * q.z;
    if (q.x > 0.3 && q.tag === 'hand' && abs(c) < 0.42 && abs(q.z) < 1.5) return BLOOD[abs(q.z) < 0.8 ? 0 : 1];
    if (q.x > 0.3 && q.tag === 'hand' && c < 0 && abs(wrap(q.z * 1.1, 1.4) - 0.7) < 0.2) return 0x8a1420;
    return q.tag === 'finger' && q.y < -4 ? SKIN[1] : toneAt(SKIN, lit(q, 0.06));
  },
});
/** Shut, and it comes out between the fingers. */
const fistL = () => ({
  ...HAND, box: [-3.4, 3.4, -3.2, 2.9, -3.4, 3.4], shapes: [...fist(-1, SIZE), hoop('cuff', [0, 1.5, 0], 1.6, 0.62, 'y', H)], core: SKIN[0],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? gold(q) : q.crease > 0.55 && q.y < 0.4 ? BLOOD[1] : toneAt(SKIN, lit(q, 0.06))),
});
const CUISSE = loft('cuisse', 'y', [[-13, 0, 0.1, 2.1, 2.3, 2], [-6, 0, 0.1, 2.7, 3, 2.7], [-1, 0, 0, 3.2, 3.4, 3.4]]);
const thigh = (s) => () => ({
  K: 1.45, box: [-4.6, 4.6, -14.4, 2.8, -4.4, 4.8], blend: 0.7, core: MAIL[0],
  shapes: [...thighOf('mail', s, 1.08).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y / 1.1, z) })), { tag: 'cuisse', hard: true, d: (x, y, z) => max(abs(CUISSE.d(x, y, z) - 0.5) - 0.46, y + 2.6 - s * x * 0.2, -12.6 - y, -z - 1 + 0.1 * s * x) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuisse' ? (q.y < -11.7 || q.y > -3.6 + s * q.x * 0.2 ? gold(q, -0.1) : abs(q.x) < 0.3 ? GOLD[3] : steel(q)) : mail(q)),
});
const shin = () => () => ({
  K: 1.6, box: [-3.9, 3.9, -12.8, 4.6, -4, 6], blend: 0.6, core: MAIL[0],
  shapes: [
    loft('plate', 'y', [[-12.4, 0, 0, 1.8, 1.9, 2], [-9.6, 0, 0, 1.9, 1.9, 2.2], [-4.4, 0, -0.1, 2.7, 2.5, 3], [-1, 0, 0, 2.6, 2.6, 2.7], [1.4, 0, 0, 2, 2.2, 2]]),
    { tag: 'keel', hard: true, d: (x, y, z) => max(abs(x) - 0.8, abs(z - 2.6 - 0.04 * y) - 0.7, y + 2.4, -11.4 - y) }, hoop('band', [0, -11.6, 0], 2.1, 0.48, 'y', H),
    // An eclipse at each knee.
    ell('cop', [0, 0.4, 1.6], [2.9, 2.6, 2.1], H), ell('sun', [0, 0.5, 3.4], [1.5, 1.5, 0.9], H), path('horn', [[0, 2, 2.8], [0, 3.6, 3.8], [0, 4.4, 5.2]], 0.7, 0.16, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'keel') return abs(x) < 0.36 && z > 2.6 + 0.04 * y ? CORONA[y > -6 ? 2 : 3] : gold(q, -0.16);
    if (tag === 'band' || tag === 'horn') return gold(q, 0);
    if (tag === 'sun') return hypot(x, y - 0.5) < 0.9 ? DARK : CORONA[1];
    return tag === 'cop' ? (hypot(x, y - 0.4) > 2.1 && z > 1 ? gold(q, -0.04) : steel(q, 0.1)) : steel(q, -0.02);
  },
});
const SOLE = VALDRIC_BONES.sole;
const foot = (s) => () => ({
  K: 1.75, box: [-4, 4, -SOLE, 2.4, -6, 8.8], blend: 0.4, core: MAIL[0],
  shapes: [
    path('plate', [[0, 1.4, 0], [0, -0.6, 0]], 1.95, 2.05), loft('plate', 'z', [[-2.4, 0, -1.2, 1.5, 1.2, 1.5], [-0.4, 0, -0.7, 2, 1.7, 2], [2, s * 0.1, -1, 2.3, 1.5, 1.7], [4.6, s * 0.2, -1.4, 2.2, 1, 1.3]]),
    ...[[-1.9, 7], [0.1, 8.4], [2, 7]].map(([x, z]) => path('claw', [[s * 0.2 + x * 0.6, -1.2, 3.4], [s * 0.2 + x, -0.9, z - 2.2], [s * 0.2 + x * 1.1, -2.4, z]], 1.05, 0.28, H)), path('claw', [[0, -1, -2], [0, -0.4, -3.8], [0, 0.6, -5.4]], 0.7, 0.16, H),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.35) - 0.36, hypot((x - s * 0.1) / 2.1, (z - 1.2) / 4.2) * 2 - 2) }, hoop('band', [0, 1, 0], 2, 0.42, 'y', H),
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? gold(q, q.y < -1.8 ? 0.1 : -0.08) : q.tag === 'band' ? gold(q, -0.06) : q.tag === 'sole' ? NIGHT[0] : wave(q.z, 1.5) < 0.12 ? NIGHT[0] : steel(q)),
});

/* ------------------------------------------------------------ Sunless ------------------------------------------------------------ */

/** Along it from the middle of his fist: the end of the pommel, where the blade begins, its point; how broad. */
export const SWORD = { butt: -11.4, root: 9, tip: 55, wide: 3.1 };
const bends = (y) => 0.62 * sin((y - SWORD.root) * 0.52) * clamp01((SWORD.tip - y) / 10);
const edgeOf = (y) => (SWORD.wide - 0.9 * clamp01((y - SWORD.root) / 38)) * clamp01((SWORD.tip - y) / 8) ** 0.8;
const sword = () => ({
  K: 1.95, box: [-2.6, 2.6, SWORD.butt - 0.6, SWORD.tip + 0.6, -12.6, 12.6], blend: 0.05, core: NIGHT[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = edgeOf(y) - abs(z - bends(y)); return max(abs(x) - 0.2 - 0.66 * clamp01(w / 1.4), -w, SWORD.root - 1.6 - y); } },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z * 0.86) - 1.05 - 0.12 * sin(y * 0.8), abs(y + 0.3) - 6.4) }, ...[-6.7, 5.8].map((y) => hoop('gold', [0, y, 0], 1.05, 0.48, 'y', H)),
    // Two pairs of wings to the guard, a sun in the middle of them and another over it.
    ell('sun', [0, 7.8, 0], [1.8, 2.3, 2.3], H), ell('sun', [0, 14.2, bends(14.2)], [1.4, 1.9, 1.9], H),
    ...[-1, 1].flatMap((k) => [[13.8, 9.6, 1.05], [10.6, 12, 1], [5.4, 9.2, 0.9]].map(([y, z, r]) => path('quill', [[0, 7.6, k * 1.4], [0, 7.4 + (y - 7.4) * 0.3, k * z * 0.62], [0, y, k * z]], r, 0.16, H))),
    ...[-1, 1].map((k) => ({ tag: 'web', hard: true, d: (x, y, z) => { const u = k * z; const r = hypot(u, y - 7.4); const a = atan2(y - 7.4, u); return max(abs(x) - 0.3, 1.6 - u, r - 7 - 2 * abs(cos(a * 3.2)), abs(a - 0.16) - 0.5); } })),
    ell('sun', [0, -9.2, 0], [1.6, 1.9, 1.9], H), ...[0, 1, 2, 3].map((i) => { const a = (i + 0.5) * PI * 0.5; return path('gold', [[sin(a) * 0.9, -6.8, cos(a) * 0.9], [sin(a) * 1.8, -9, cos(a) * 1.8], [0, SWORD.butt, 0]], 0.42, 0.3, H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'sun') { const r = hypot(y - (y > 11 ? 14.2 : y > 0 ? 7.8 : -9.2), z - (y > 11 ? bends(14.2) : 0)); return r < 1.1 ? DARK : r < 1.65 ? CORONA[1] : GOLD[4]; }
    if (tag === 'gold') return gold(q);
    if (tag === 'quill') return q.shape.along(x, y, z) > 0.7 ? GOLD[4] : steel(q, 0.14);
    if (tag === 'web') return ROYAL[wave(y + z, 1.6) < 0.12 ? 1 : 3];
    if (tag === 'grip') return wave(y + atan2(x, z) * 0.2, 1.25) < 0.14 ? GOLD[3] : cloth(ROYAL, q, 0);
    const w = edgeOf(y) - abs(z - bends(y));
    return w < 0.95 ? CORONA[y > 46 ? 5 : y > 30 ? 4 : 3] : w > edgeOf(y) - 0.5 && y < SWORD.tip - 13 ? NIGHT[0] : steel(q, 0.1);
  },
});

/* ------------------------------------------------------------ the sun, and the hour of it he kept ------------------------------------------------------------ */

/** The black thing in front of it: `r` to its edge. The fire goes as far again. */
export const SUN = { r: 10.4, out: 19 };
const sun = () => ({ K: 1.25, box: [-11.4, 11.4, -11.4, 11.4, -1.6, 1.6], blend: 0.05, core: DARK, shapes: [{ tag: 'black', hard: true, d: (x, y, z) => max(hypot(x, y) - SUN.r, abs(z) - 1.1 + 0.05 * hypot(x, y)) }], paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) > SUN.r - 0.9 ? 0x1c0c14 : vnoise(q.x * 0.3, q.y * 0.3, 1, 1511) > 0.64 ? 0x0c0710 : DARK) });
/** Fire round it, in two rings that do not go round the same way. */
const corona = (n, long, seed) => () => ({
  K: 1.3, skin: 99, box: [-21, 21, -21, 21, -0.9, 0.9], blend: 0.05, core: CORONA[2],
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - SUN.r - 0.2) - 1.3, abs(z) - 0.7) },
    ...Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + 0.3 * vnoise(i * 3.1, 1, 0, seed); const l = SUN.r + long * (0.42 + 0.58 * vnoise(i * 1.9, 2, 0, seed)); const w = 0.1 * (i % 2 ? 1 : -1); return path('flame', [[sin(a) * SUN.r, cos(a) * SUN.r, 0], [sin(a + w) * (SUN.r + l) * 0.5, cos(a + w) * (SUN.r + l) * 0.5, 0], [sin(a - w * 0.6) * l, cos(a - w * 0.6) * l, 0]], 1.7, 0.2, H); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : CORONA[min(5, floor(clamp01((hypot(q.x, q.y) - SUN.r + 1) / 9.4) * 6))]),
});
/** What is behind it, that nobody has seen. */
const day = () => ({
  K: 1.2, skin: 99, box: [-18.4, 18.4, -18.4, 18.4, -0.9, 0.9], blend: 0.05, core: DAY[2],
  shapes: [{ tag: 'disc', hard: true, d: (x, y, z) => max(hypot(x, y) - SUN.r + 0.3, abs(z) - 0.7) }, ...Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; const l = i % 2 ? 14.4 : 17.8; return path('beam', [[sin(a) * 11.6, cos(a) * 11.6, 0], [sin(a) * l, cos(a) * l, 0]], 0.95, 0.5, H); })],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y); return q.tag === 'beam' ? DAY[2] : DAY[r < 6 ? 0 : r < 8.8 ? 1 : 2]; },
});
/** A little gold cage: from the ring at the top of it down; the door is before. */
export const CAGE = { mid: -3.4, r: 2.2, hinge: 2 };
const bar = (a) => path('bar', [[0, -0.6, 0], [sin(a) * CAGE.r * 0.9, -1.7, cos(a) * CAGE.r * 0.9], [sin(a) * CAGE.r, CAGE.mid, cos(a) * CAGE.r], [sin(a) * CAGE.r * 0.9, -5.1, cos(a) * CAGE.r * 0.9], [0, -6.2, 0]], 0.36, 0.36, H);
const bars = (q) => (q.d > 0 ? 0 : gold(q, 0.14));
const cage = () => ({ K: 2.5, box: [-2.9, 2.9, -7.6, 1, -2.9, 2.9], blend: 0.1, core: GOLD[1], shapes: [hoop('ring', [0, 0.1, 0], 0.62, 0.26, 'z', H), ...[1.6, 2.35, PI, -2.35, -1.6].map(bar), hoop('bar', [0, -5.2, 0], 1.9, 0.4, 'y', H), path('bar', [[0, -6, 0], [0, -7.2, 0]], 0.7, 0.2, H)], paint: bars });
const door = () => ({ K: 2.5, box: [-0.6, 4.8, -5.4, -1.2, -0.2, 2.9], blend: 0.1, core: GOLD[1], shapes: [-0.8, 0, 0.8].map(bar).map((o) => cut({ ...o, d: (x, y, z) => o.d(x - CAGE.hinge, y, z) }, (x, y) => max(y + 1.5, -5 - y))), paint: bars });
const hour = () => ({
  K: 2.4, skin: 99, box: [-2.4, 2.4, -2.4, 2.4, -2.4, 2.4], blend: 0.1, core: DAY[1],
  shapes: [ell('sun', [0, 0, 0], [1.2, 1.2, 1.2], H), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return path('beam', [[sin(a) * 1.2, cos(a) * 1.2, 0], [sin(a) * 2.2, cos(a) * 2.2, 0]], 0.34, 0.12, H); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sun' ? DAY[q.nz > 0.5 ? 0 : 1] : DAY[2]),
});

/* ------------------------------------------------------------ what he does with it ------------------------------------------------------------ */

/** The moon, when he has pulled it down: its middle is in the middle. */
export const MOON = 14;
const moon = () => ({
  K: 0.95, skin: 99, box: [-15, 15, -15, 15, -15, 15], blend: 0.4, core: 0x7a1418 | GLOW,
  shapes: [less(ell('moon', [0, 0, 0], [MOON, MOON, MOON]), ...[[0.5, 0.6, 0.62, 4], [-0.7, 0.2, 0.68, 5], [0.2, -0.7, 0.68, 3.6], [0.9, -0.2, -0.3, 4.4], [-0.4, 0.5, -0.76, 4], [0.1, -0.2, -0.97, 5.4]].map(([x, y, z, r]) => ell('', [x * 15.4, y * 15.4, z * 15.4], [r, r, r])))],
  paint(q) { if (q.d > 0) return 0; const v = vnoise(q.x * 0.16, q.y * 0.16, q.z * 0.16, 1513) + 0.12 * q.ny; return [0x5a0c14, 0x86181a, 0xb43224, 0xd8583a, 0xf08a5a][min(4, floor(clamp01(v * 1.5 - 0.3) * 5))] | GLOW; },
});
/** Iron, up out of the floor: how high. */
export const SPEAR = 25;
/** Four square, and to a point; twisted, as it came up; and wet. */
const spear = () => ({
  K: 1, box: [-3.4, 3.4, 0, SPEAR + 0.6, -3.4, 3.4], blend: 0.1, core: NIGHT[1],
  shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => { const a = y * 0.06; const [u, v] = [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)]; const w = y < 6 ? 1.5 + 0.2 * y : 2.7 * ((SPEAR - y) / (SPEAR - 6)) ** 0.9; return max(max(abs(u), abs(v)) * 0.8 + min(abs(u), abs(v)) * 0.5 - w * 0.8, -y, y - SPEAR); } }],
  paint: (q) => { if (q.d > 0) return 0; const wet = q.y - 17 - 2.6 * sin(atan2(q.x, q.z) * 2 + 1); return wet > 0 ? BLOOD[wet > 4 ? 2 : 1] & 0xffffff : wet > -0.9 ? BLOOD[0] & 0xffffff : steel(q, -0.2); },
});
/** A tongue of fire, of no colour: whatever it is of tells it that. */
export const FLARE = 12;
const flare = () => ({
  K: 0.95, skin: 99, box: [-3.2, 3.2, 0, FLARE + 0.6, -3.2, 3.2], blend: 0.1, core: 0xffffff | GLOW,
  shapes: [path('flame', [[0, 0, 0], [0.7, 4, 0.4], [-0.5, 8, -0.5], [0.2, FLARE, 0]], 2.3, 0.3, H)],
  paint: (q) => (q.d > 0 ? 0 : [0xffffff, 0xd8d8d8, 0xa8a8a8, 0x747474][min(3, floor(clamp01(q.y / FLARE) * 4))] | GLOW),
});
/** Light along the floor: 100 units of it, broken up as it is through a grating. */
const beam = () => ({
  K: 0.6, skin: 99, box: [-10.8, 10.8, 0, 1.7, 0, 101], blend: 0.05, core: DAY[2],
  shapes: [[-8.6, 1.4, 6], [-4.2, 1.7, 0], [0, 2, 3], [4.2, 1.7, 0], [8.6, 1.4, 6]].map(([x, w, z0], i) => ({ tag: 'light', hard: true, i, d: (px, y, z) => max(abs(px - x) - w, y - 1.2, z0 - z, z - 100 + abs(x) * 1.6) })),
  paint: (q) => (q.d > 0 ? 0 : DAY[q.shape.i === 2 ? 1 : q.shape.i % 2 ? 2 : 3]),
});
/** A drop of what comes out of his hand. */
const bead = () => ({ K: 1.6, skin: 99, box: [-1.1, 1.1, -1.1, 1.1, -1.1, 1.1], core: BLOOD[1], shapes: [ell('drop', [0, 0, 0], [0.9, 0.9, 0.9])], paint: (q) => (q.d > 0 ? 0 : BLOOD[q.ny > 0.4 ? 0 : 1]) });

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, cloak, ruff, head, jaw, hair, crown, handR, handL, fistL, sword, sun, coronaA: corona(17, 9, 1515), coronaB: corona(11, 6.4, 1517), day, cage, door, hour, moon, spear, flare, beam, bead };
const SIDES = { arm, fore, thigh, shin, foot, bat: batOf };
let form = null;
export function valdricForm() {
  return (form ||= joinForms([], VALDRIC_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
