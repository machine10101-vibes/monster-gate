import { carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, pair, path, slab, toneAt } from '../giantForm.js';
import { cut, lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * The Cogmite of the Starfall Orrery, carved in pieces: a watch that was taught to walk. Its shell is two cases of night-blue enamel with a
 * constellation let into each, cut away so that the wheels can be seen going round behind; and up out of the seam between them stands the
 * great wheel, with its teeth bare. It has lamps for eyes, with brass lids to them, a watchmaker's glass on an arm for the left one, two
 * feelers and a pair of toothed cutters. The crown it is wound by is where another beetle has its tail; and its face, with the hands on
 * it, is underneath, where nobody sees it until it rears.
 *
 * One unit is 0.05 m; +z is the way it faces, and x above 0 is its left. A leg is three bones, each carved out along +x with its back up.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
export const COG_U = 0.05;
const K = 2;
const H = { hard: true };
const fract = (v) => v - floor(v);

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const COG = {
  body: [0, 9.4, 0], head: [0, 0.6, 12],
  /** Its two cases, by the front of them; the wheel that stands between them, and how far out its teeth go. */
  hinge: [3.2, 6.6, 7], wheel: [0, 6.4, -3], teeth: 9.4,
  /** The wheels behind its windows, which way they look, and where they are. */
  look: [0.73, 0.683, 0], train: [6.05, 5.3, -4], pinion: [6.05, 5.3, 3.6],
  crown: [0, 0.8, -16.6], dial: [0, -3.4, -1.5],
  lids: [0, 1.5, 4.4], glass: [6, 2.7, 2.6], feeler: [1.9, 3.7, 2.6], cutter: [3.7, -2.3, 4],
  /** Its legs, from the front: where each comes out of it, and where it stands. */
  hips: [[6.4, -1.8, 7.4], [8, -2, 2.4], [8, -2, -3.2], [6.4, -1.8, -8.4]], feet: [[14.4, 17], [20, 7.6], [20.4, -5.2], [15, -17.4]],
  femur: 8.6, tibia: 11, claw: 8.4,
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const BRASS = [0x331a04, 0x60340a, 0x8f5510, 0xbd7c1a, 0xe0a230, 0xffd878];
const STEEL = [0x1c222e, 0x323b4c, 0x55617a, 0x8492aa, 0xb8c6da, 0xeef5fc];
const COPPER = [0x34120c, 0x642616, 0x964424, 0xc0693a, 0xe69a66];
const ENAMEL = [0x060a26, 0x0c1444, 0x14246e, 0x20399a, 0x3a60cc];
const RUBY = [0x6a0a24, 0xb01c40, 0xf0587c];
const FACE = [0xa8a294, 0xd6d0c0, 0xf2eee2];
const INK = 0x16245c;
const PIT = 0x120d0a;
const STAR = 0xdcecff | GLOW;
const brass = (q, more = 0) => metal(BRASS, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more);
const copper = (q, more = 0) => metal(COPPER, q, more);
const enamel = (q, more = 0) => toneAt(ENAMEL, lit(q, more, { base: 0.44, top: 0.34, front: 0.1, fold: 0.3, mottle: 0.05, size: 5 }));
/** A jewel for an axle to turn in, and a screw blued in the fire. */
const jewel = (q) => RUBY[q.ny > 0.5 ? 2 : q.ny > -0.2 ? 1 : 0];
const blued = (q) => ENAMEL[q.ny > 0.3 ? 4 : 3];
const stuff = (q, more = 0) => {
  switch (q.tag) {
    case 'bright': return brass(q, 0.14 + more);
    case 'steel': return steel(q, more);
    case 'edge': return STEEL[5];
    case 'copper': return copper(q, more);
    case 'enamel': return enamel(q, more);
    case 'jewel': return jewel(q);
    case 'screw': return blued(q);
    case 'pit': return PIT;
    default: return brass(q, more);
  }
};
const plain = (q) => (q.d > 0 ? 0 : stuff(q));

/** A wheel lying across x: `R` to the tips of its `n` teeth, on `arms` arms. */
const wheel = (tag, R, thick, n, arms, { deep = 1.5, rim = 0.74, hub = 0.26, arm = 0.8, saw = 0 } = {}) => ({ tag, hard: true, d(x, y, z) {
  const [r, a] = [hypot(y, z), atan2(z, y)];
  const u = fract((a / TAU) * n);
  // Square teeth for a wheel that turns another; raked ones for a wheel that cuts.
  const tooth = saw ? 1 - u : clamp01(1.6 - abs(u - 0.5) * 5);
  let d = r - (R - deep) - deep * tooth;
  if (r > R * hub && r < R * rim) d = max(d, min(abs(fract((a / TAU) * arms + 0.5) - 0.5) * (TAU / arms) * r - arm, r - R * hub, R * rim - r));
  return max(abs(x) - thick, d);
} });

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const DOME = [0, -0.4, -2.6];
const DR = [12.2, 11.4, 15];
const domed = (more = 0) => ell('case', DOME, DR.map((v) => v + more), H);
const FLAT = -3.2;

const body = () => {
  const pan = cut(ell('pan', [0, 0.2, -2.2], [11.6, 6.4, 14.6], H), (x, y) => max(y - 0.8, FLAT - y));
  return {
    K, box: [-13.8, 13.8, -4.4, 10, -20.6, 13.6], core: BRASS[1], blend: 1,
    shapes: [
      pan,
      // The edge of it, milled like a coin, so that it can be turned by hand.
      { tag: 'milled', hard: true, d: (x, y, z) => hypot((hypot(x / DR[0], (z - DOME[2]) / DR[2]) - 1) * 13, (y - 0.1) / 1.2) - 1.15 },
      hoop('bezel', [COG.dial[0], FLAT, COG.dial[2]], 7.4, 0.8),
      // The works, standing on their plate: two drums with the springs in them, and the fork the great wheel turns in.
      pair(lathe('drum', [5.2, 4.6, -11], [[0, 1.6], [0.5, 2.7], [3.2, 2.7], [3.3, 3.2], [4.2, 3.2]])), pair(ell('jewel', [5.2, 4.7, -11], [0.9, 0.7, 0.9], H)),
      pair(slab('bright', [2.2, 3.6, -3], [0.6, 3.8, 1.5], 0.4)), pair(ell('jewel', [2.8, 6.4, -3], [0.7, 1, 1], H)),
      pair(path('bright', [[2.4, 1.4, -8], [6, 1.6, -8.6], [9, 1.4, -5]], 0.9, 0.8, H)), pair(ell('screw', [8.6, 2.2, -5.6], [0.9, 0.7, 0.9], H)),
      pair(path('bright', [[2.2, 1.4, 3], [6, 1.6, 6], [9, 1.4, 3]], 0.9, 0.8, H)), pair(ell('screw', [8.6, 2.2, 3.4], [0.9, 0.7, 0.9], H)),
      pair(slab('steel', [3.2, 3.6, 6], [1.3, 3.2, 0.9], 0.4)),
      // Its collar, that its cases are hung behind.
      cut(ell('collar', [0, -0.2, 6.6], [10, 9.2, 6.6], H), (x, y, z) => max(6.5 - z, -0.6 - y)),
      path('collar', [[0, 0, 9], [0, 0.6, 12.4]], 5.2, 4.2),
      ...COG.hips.map(([x, y, z]) => pair(ell('hip', [x, y + 0.2, z], [2.3, 1.9, 2.1], H))),
      // The neck of its crown, and the bow that it might be hung by.
      lathe('bright', [0, 0.8, -17], [[0, 1.5], [0.8, 2], [3.4, 2.2]], 'z'), hoop('bright', [0, 3.2, -18], 3.9, 0.75, 'z'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'pan') {
        const [u, v] = [x - COG.dial[0], z - COG.dial[2]];
        const r = hypot(u, v);
        if (y < FLAT + 0.6 && r < 7) {
          // Its face: twelve strokes round it, and the four that count are longer.
          const h = (atan2(u, v) / TAU) * 12;
          const near = abs(h - Math.round(h)) * (TAU / 12) * r;
          const quarter = (Math.round(h) + 12) % 3 === 0;
          if (r > 4 + (quarter ? 0 : 1.1) && r < 6.3 && near < (quarter ? 0.62 : 0.36)) return INK;
          if (r < 1.1) return BRASS[4];
          return FACE[r > 6.5 ? 0 : r < 3.4 ? 1 : 2];
        }
        if (y > 0.2) return PIT;
        // Polished underneath, in rings.
        return y < FLAT + 0.6 ? BRASS[fract(r / 1.7) < 0.5 ? 3 : 2] : brass(q, -0.06);
      }
      if (tag === 'milled') return BRASS[(fract((atan2(x, z - DOME[2]) / TAU) * 44) < 0.5 ? 1 : 3) + (q.ny > 0.6 ? 1 : 0)];
      if (tag === 'bezel') return brass(q, 0.2);
      if (tag === 'drum') return y > 4 ? steel(q, 0.1) : y < 1.9 ? BRASS[fract((atan2(abs(x) - 5.2, z + 11) / TAU) * 16) < 0.5 ? 1 : 4] : brass(q);
      if (tag === 'hip') return q.nx * Math.sign(x) > 0.86 ? blued(q) : brass(q, 0.06);
      if (tag === 'collar') {
        if (z < 7.3 || y < 0.7) return brass(q, 0.16);
        if (z > 11.2 && hypot(x, y) < 6) return copper(q, -0.2);
        // A sun, on the night, and a line of gold about it.
        const [u, v] = [x, y - 6.4];
        const r = hypot(u, v);
        const a = atan2(u, v);
        const edge = hypot(x / 10, (y + 0.2) / 9.2);
        if (r < 1.2 + 1.5 * max(0, cos(a * 4)) ** 3) return BRASS[r < 0.9 ? 5 : 4];
        if (z > 6.5 && abs(edge - 0.72) < 0.045 && y < 6) return brass(q, 0.22);
        return enamel(q, 0.04);
      }
      return stuff(q);
    },
  };
};

/* ------------------------------------------------------------ its shell ------------------------------------------------------------ */

const WINDOW = { z: COG.train[2], r: 5.2 };
/** How far a place on its shell is from being cut away, under 0 if it is; `rims` only from where there is a rim of brass to it. */
function gaps(x, y, z, rims = false) {
  const [u, v] = [x - DOME[0], y - DOME[1]];
  let d = hypot(u * COG.look[1] - v * COG.look[0], z - WINDOW.z) - WINDOW.r;
  if (z > WINDOW.z) d = min(d, hypot(u * COG.look[1] - v * COG.look[0], z - 3.4) - 2.5);
  if (rims) return d;
  // Behind the window, three slots that run together towards the tail.
  const round = atan2(u / DR[0], v / DR[1]);
  const wide = DR[1] * sqrt(max(0.02, 1 - ((z - DOME[2]) / DR[2]) ** 2));
  for (const a of [0.52, 0.88, 1.24]) d = min(d, max(abs(round - a) * wide - 0.55, z + 11, -15 - z));
  return d;
}
/** The stars on it: how far round from the seam, how far back, and which are joined to which. */
const STARS = [[0.28, 5.4], [0.52, 6.2], [1.24, 5.6], [1.4, 1.6], [1.36, -4.6], [1.44, -9.4], [0.2, -10.2]];
const JOINED = [[0, 1], [2, 3], [3, 4], [4, 5]];
const starAt = STARS.map(([a, z]) => { const w = sqrt(max(0, 1 - ((z - DOME[2]) / DR[2]) ** 2)); return [DOME[0] + sin(a) * DR[0] * w, DOME[1] + cos(a) * DR[1] * w, z]; });
const threads = JOINED.map(([a, b]) => path('line', [starAt[a], starAt[b]], 0.3, 0.3));

const caseL = () => {
  const [hx, hy, hz] = COG.hinge;
  const shell = less(domed(), domed(-1.35));
  return {
    K, box: [1, 13, -0.4, 11.4, -18, 7.6], pivot: [hx, hy, hz], core: BRASS[0], blend: 1,
    shapes: [
      cut(shell, (x, y, z) => max(1.5 - x, 1.1 - y, z - 7, -gaps(x, y, z))),
      // Where it is hung.
      cut(path('knuckle', [[hx - 1.4, hy + 0.6, hz - 0.2], [hx + 2.6, hy, hz - 0.2]], 1, 1, H), (x) => 1.5 - x),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'knuckle') return steel(q, 0.1);
      if (domed().d(x, y, z) < -0.95) return BRASS[1];
      if (x < 2.2 || y < 1.7 || gaps(x, y, z, true) < 0.8) return brass(q, 0.2);
      if (gaps(x, y, z) < 0.3) return ENAMEL[0];
      for (const s of starAt) if (hypot(x - s[0], y - s[1], z - s[2]) < 0.72) return STAR;
      for (const l of threads) if (l.d(x, y, z) < 0.45) return BRASS[3];
      return enamel(q);
    },
  };
};

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const EYE = [3.1, 1.5, 4.4];
const head = () => ({
  K, box: [-7, 7, -4.8, 5.4, -1.6, 9.4], core: COPPER[0], blend: 1.4,
  shapes: [
    ell('copper', [0, 0, 2], [5.6, 4.4, 4.6]), ell('copper', [0, -1.4, 5], [3.2, 2.4, 3]), hoop('bright', [0, 0, 0.4], 4.7, 0.75, 'z'),
    path('bright', [[0, 4.6, 1], [0, 3.8, 5], [0, 0.6, 7.6]], 0.75, 0.6, H),
    pair(ell('bright', EYE, 2.55, H)), pair(ell('lamp', [EYE[0], EYE[1], EYE[2] + 0.9], 2.1, H)),
    pair(ell('steel', [3.8, -2.3, 3.8], [1.8, 1.7, 1.9], H)), pair(ell('screw', [6.1, 2.7, 2.6], [0.8, 1.1, 1.1], H)),
    pair(ell('bright', [1.9, 3.7, 2.6], 1, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'lamp') {
      const r = hypot(abs(x) - EYE[0], y - EYE[1]);
      return (r < 0.8 ? 0xffffff : r < 1.5 ? 0xbfe2ff : 0x5a9cf0) | GLOW;
    }
    // The grille it breathes by.
    if (tag === 'copper' && z > 6.4 && y < 0 && abs(x) < 2) return fract((y + 6) / 1.1) < 0.45 ? PIT : copper(q, 0.1);
    return stuff(q);
  },
});
/** The brass lids of both its lamps: at nothing they are half down. */
const lids = () => ({
  K: 2.2, box: [-6.6, 6.6, -0.4, 3.6, -3.4, 3.8], core: BRASS[1],
  shapes: [pair(cut(less(ell('lid', [EYE[0], 0, 0.5], 3.15, H), ell('lid', [EYE[0], 0, 0.5], 2.5, H)), (x, y, z) => max(0.1 - y, -z - 2)))],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.7 ? BRASS[5] : brass(q, 0.04)),
});
/** The glass it does fine work by, as it is when it is down before its left eye. */
const glass = () => ({
  K: 2.2, box: [-6, 1.6, -4.2, 2, -1.4, 7.6], core: BRASS[0],
  shapes: [
    ell('screw', [0, 0, 0], 1, H), path('bright', [[0, 0, 0], [0.3, 0.6, 3], [-0.6, -0.8, 5.6]], 0.55, 0.5, H),
    less(lathe('tube', [-2.9, -1.2, 4.4], [[0, 1.7], [2.8, 2.4]], 'z'), lathe('tube', [-2.9, -1.2, 5.6], [[0, 1.6], [2.4, 1.8]], 'z')), ell('lens', [-2.9, -1.2, 5.7], [1.7, 1.7, 0.5], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lens' ? (q.x + 2.9 + q.y + 1.2 > 0.9 ? 0xffffff : 0x9adcff) | GLOW : q.tag === 'tube' ? (q.z < 5.4 ? BRASS[fract(q.z / 1.1) < 0.4 ? 1 : 3] : BRASS[5]) : stuff(q, 0.1)),
});
const feeler = () => ({
  K: 2.2, box: [-1, 6, -1, 8.4, -1, 9], core: STEEL[1],
  shapes: [path('steel', [[0, 0, 0], [1.2, 4.6, 1.4], [2.6, 6.4, 4.4], [4.2, 6, 7.6]], 0.62, 0.36, H), ell('bright', [1.2, 4.6, 1.4], 0.8, H), ell('bright', [4.3, 5.9, 7.8], 0.85, H)],
  paint: plain,
});
/** One of its cutters, a sickle toothed along the inside. */
const cutter = () => {
  const blade = path('steel', [[0, 0, 0.6], [3.4, 0, 3.4], [4, 0, 7], [1.6, 0, 10.4], [-3, 0, 12]], 1.9, 0.45, { hard: true, pow: 1.5 });
  return {
    K, box: [-4.4, 6.6, -2.4, 2.6, -2, 13.4], core: STEEL[1],
    shapes: [
      { ...blade, d: (x, y, z) => max(blade.d(x, y, z), abs(y) - 1.35 + 0.05 * z) }, ell('bright', [0, 0, 0], [2, 2.1, 2], H), ell('screw', [0, 2, 0], [0.9, 0.7, 0.9], H),
      ...[[1.9, 4.4], [2.2, 6.6], [0.9, 8.5], [-0.8, 9.9]].map(([x, z]) => horn('edge', [x + 0.4, 0, z], [-1, 0, -0.35], 1.9, 0.8)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'steel') return stuff(q);
      if (q.z > 1.6 && q.z < 3.2) return brass(q, 0.16);
      // Ground bright along the edge that cuts.
      return blade.along(q.x, q.y, q.z) > 0.3 && q.nx < -0.35 ? STEEL[5] : steel(q, 0.02);
    },
  };
};

/* ------------------------------------------------------------ what turns ------------------------------------------------------------ */

const great = () => ({
  K, box: [-1.6, 1.6, -9.8, 9.8, -9.8, 9.8], core: STEEL[1],
  shapes: [wheel('steel', COG.teeth, 0.8, 18, 6, { deep: 2.1, rim: 0.62, hub: 0.24, arm: 0.95, saw: 1 }), lathe('bright', [-1.4, 0, 0], [[0, 1], [0.6, 1.7], [2.2, 1.7], [2.8, 1]], 'x')],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.y, q.z);
    if (q.tag === 'bright') return brass(q, 0.1);
    // Of brass within, and round it a rim of steel that has been ground.
    if (r < 6.3) return BRASS[abs(q.x) > 0.5 ? 3 : 2];
    if (r < 7) return STEEL[2];
    return STEEL[r > 8.1 ? 5 : 4];
  },
});
const train = () => ({ K, box: [-1.6, 1.6, -5.6, 5.6, -5.6, 5.6], core: BRASS[1], shapes: [wheel('steel', 5.1, 0.6, 15, 4, { deep: 1.1, rim: 0.68, hub: 0.24, arm: 0.7 }), ell('jewel', [0, 0, 0], [1.3, 0.9, 0.9], H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'jewel' ? jewel(q) : STEEL[hypot(q.y, q.z) > 3.4 ? 5 : 4]) });
const pinion = () => ({ K, box: [-1.6, 1.6, -3.2, 3.2, -3.2, 3.2], core: STEEL[1], shapes: [wheel('steel', 2.7, 0.6, 8, 4, { deep: 0.9, rim: 0, hub: 1 }), ell('jewel', [0, 0, 0], [1.3, 0.8, 0.8], H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'jewel' ? jewel(q) : BRASS[hypot(q.y, q.z) > 1.7 ? 5 : 4]) });
const crown = () => ({
  K, box: [-3.4, 3.4, -3.4, 3.4, -4.6, 0.4], core: BRASS[1],
  shapes: [{ tag: 'crown', hard: true, d: (x, y, z) => { const r = hypot(x, y); return max(r - 2.7 - 0.35 * sin(atan2(x, y) * 12), z - 0.2, -3.6 - z, r + abs(z + 1.8) * 0.8 - 3.9); } }, ell('jewel', [0, 0, -3.6], [1.1, 1.1, 0.6], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'jewel' ? jewel(q) : hypot(q.x, q.y) > 2.2 ? BRASS[sin(atan2(q.x, q.y) * 12) > 0 ? 4 : 2] : brass(q, 0.06)),
});
/** The hands on its face, pointing the way it goes. */
const hand = (long, wide) => () => ({
  K: 2.6, box: [-1.4, 1.4, -0.7, 0.5, -1.8, long + 0.6], core: INK,
  shapes: [{ tag: 'hand', hard: true, d: (x, y, z) => max(abs(y + 0.1) - 0.28, abs(x) - wide * clamp01((long - z) / (long * 0.45)) - 0.05, -1.4 - z, z - long) }, ell('hand', [0, 0, 0], [0.9, 0.4, 0.9], H)],
  paint: (q) => (q.d > 0 ? 0 : INK),
});
/** What it is at work on. */
const work = () => ({ K, box: [-1.4, 1.4, -3.6, 3.6, -3.6, 3.6], core: COPPER[1], shapes: [wheel('copper', 3.2, 0.6, 10, 4, { deep: 1, rim: 0.62, hub: 0.3, arm: 0.55 })], paint: (q) => (q.d > 0 ? 0 : COPPER[hypot(q.y, q.z) > 2 ? 4 : 3]) });

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

const { femur: F, tibia: T, claw: C } = COG;
const femur = () => ({
  K, box: [-1.9, F + 1.9, -1.9, 2.2, -2, 2], core: STEEL[0],
  // A spring on a rod, that gives when it lands.
  shapes: [ell('bright', [0, 0, 0], 1.6, H), path('spring', [[1.4, 0, 0], [F - 1.8, 0, 0]], 1.2, 1.2, H), lathe('brass', [F - 2.6, 0, 0], [[0, 1.5], [1.6, 1.5]], 'x'), ell('bright', [F, 0, 0], 1.7, H), pair3(ell('screw', [F, 0, 1.6], [0.9, 0.9, 0.4], H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spring' ? (fract((q.x + q.z * 0.25) / 1.15) < 0.5 ? STEEL[q.ny > 0 ? 5 : 3] : STEEL[1]) : stuff(q)),
});
const tibia = () => ({
  K, box: [-1.6, T + 1.4, -1.8, 2.4, -1.8, 1.8], core: BRASS[1],
  shapes: [path('steel', [[0, 0, 0], [T, 0, 0]], 0.85, 0.7, H), lathe('greave', [1.6, 0.2, 0], [[0, 1], [0.8, 1.7], [4.6, 1.5], [6.4, 0.9]], 'x'), ell('bright', [T, 0, 0], 1.25, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'greave' ? (q.x > 2.9 && q.x < 6.6 && q.ny > 0.35 ? enamel(q, 0.1) : brass(q, 0.1)) : stuff(q)),
});
const claw = () => ({
  K, box: [-1, C + 0.6, -1.4, 1.4, -1.4, 1.4], core: STEEL[1],
  shapes: [path('steel', [[0, 0, 0], [C - 3, 0, 0], [C - 0.55, 0, 0]], 0.95, 0.3, { hard: true, pow: 1.6 }), hoop('bright', [2.4, 0, 0], 0.85, 0.45, 'x')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'steel' && q.x > C - 2.6 ? STEEL[5] : stuff(q)),
});
/** The same on the near side of a leg and on the far one. */
function pair3(s) { return { ...s, d: (x, y, z) => s.d(x, y, abs(z)) }; }

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const PIECES = {
  body, caseL, head, lids, glass, feelerL: feeler, cutterL: cutter, great, train, pinion, crown, hour: hand(3.6, 0.62), minute: hand(5.6, 0.44), work, femur, tibia, claw,
};
const TWINS = { caseL: 'caseR', feelerL: 'feelerR', cutterL: 'cutterR' };
let form = null;
export const cogmiteForm = () => (form ||= joinForms([], COG_U, Object.entries(PIECES).map(([k, f]) => [k, () => carveForm(f()), ...(TWINS[k] ? [{ twin: TWINS[k] }] : [])])));
