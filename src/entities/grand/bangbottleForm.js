import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, worked } from '../manForm.js';
import { helix, wheel } from './clockPaint.js';
import { BLUE, CREAM, GOB_OLD, HEAD, IRON, MOSS, PITCH, SCARLET, brass, copper, elder, ember, gobEar, gobFace, gobJaw, gobSkull, iron, leather, nub, singed, wool } from './squibPaint.js';

/**
 * Grand Fusemaster Bangbottle, carved in pieces over the kit's man: the man is the suit. It was the kettles of the works canteen, all of them, and the boiler
 * out of the wash-house, riveted together by people who were thinking about something else: a boiler for a belly, with the furnace door in the front of it;
 * a kettle on each shoulder, lid and all; the knees of it are lids. One arm ends in the anvil, because it was there, and the other in the drill. There
 * are four mortars on its back, between two chimneys.
 *
 * He sits in the top of it to his elbows, and is two feet high, and there is more of him in the moustache than anywhere.
 *
 * (How it goes: src/entities/grand/bangbottle.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const BANG_U = 0.043;
export const BANG_BONES = { hip: 19.6, waist: 1.8, neck: [0, 23.4, 0.9], shoulder: [14.6, 13.4, -0.4], arm: 10.4, grip: 11, wrist: 11, leg: [6.6, 0, 0], thigh: 8.8, shin: 8.4, sole: 3.4 };
/** How much of a goblin's head his is. */
export const SMALL = 0.74;
const H = { hard: true };
const TAU = PI * 2;
/** Where things are on the boiler: the furnace (and its hinge), the gauge, the red handle, the two levers, and his own shoulders. */
export const FIRE = { at: [0, 5.6], r: 4.5, hinge: [-4.9, 5.6, 11.3] };
export const GAUGE = [7.2, 13.6, 8.6];
export const HANDLE = [-5.6, 18.6, 5.2];
export const LEVERS = [4.2, 17.6, 6.4];
export const PILOT = { shoulder: [3.3, 21.2, 0.4], up: 3.9, low: 4.3, knob: 4.4, pull: 6.2 };
/** The four of them, in the order they play; and what is on top of each chimney. */
export const MORTARS = [[-9.6, 15.6, -11, -0.34, 0.24], [-3.3, 16.6, -13, -0.42, 0.08], [3.3, 16.6, -13, -0.42, -0.08], [9.6, 15.6, -11, -0.34, -0.24]];
export const STACKS = [[-6, 33.4, -8.2], [6, 30.4, -8.2]];
/** From the middle of the fist to the face of the anvil, and from the chuck to the point of the drill. */
export const ANVIL = 7.6;
export const BIT = 18;

const around = (q) => atan2(q.x, q.z);
const every = (v, n) => { const u = v / n; return abs(u - floor(u) - 0.5) * n; };
/** A row of rivets in a band: whether (u, v) is on one, of those `n` apart along u. */
const rivet = (u, v, n, r = 0.5) => hypot(n / 2 - every(u, n), v) < r;
/** Copper that has been near a fire for forty years: black where the smoke goes, and bright where somebody leans on it. */
const kettle = (q, more = 0, soot = 0.12) => { const g = vnoise(q.x * 0.4, q.y * 0.22, q.z * 0.4, 883); return g > 0.8 ? toneAt([0x143028, 0x28544a, 0x42786a], lit(q, 0.04)) : singed(q, copper(q, more), soot); };
const worn = (q, more = 0) => (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 887) > 0.76 ? 0x5a2c16 : iron(q, more));
const warn = (q, v) => (v - floor(v) < 0.5 ? toneAt(SCARLET, lit(q, 0.1)) : toneAt(CREAM, lit(q, -0.06)));

/* ------------------------------------------------------------ the boiler ------------------------------------------------------------ */

const BELLY = lathe('boiler', [0, 18.4, 0], [[0, 7.6], [1.4, 8.8], [4.6, 11.2], [9, 12.3], [13, 12], [17, 10], [20, 7]], 'y', H);
const firebox = (x, y) => hypot(x - FIRE.at[0], y - FIRE.at[1]);
const chest = () => ({
  K: 1.75, box: [-16.4, 16.4, -3, 21.4, -14.6, 15.2], blend: 0.3, shell: 0.5, core: 0x180a06,
  shapes: [
    { ...BELLY, d: (x, y, z) => { const r = firebox(x, y); return max(BELLY.d(x, y, z), z > 0 ? min(FIRE.r - 0.9 - r, z - 9) : -9); } },
    ...[16.4, 9.6, 1.6].map((y, i) => ({ tag: 'strap', hard: true, d: (x, py, z) => max(abs(BELLY.d(x, py, z) - 0.3) - 0.5, abs(py - y) - (i === 1 ? 0.9 : 0.75), z > 0 ? FIRE.r + 1 - firebox(x, py) : -9) })),
    // The mouth of it, and the grate at the back.
    { tag: 'mouth', hard: true, d: (x, y, z) => max(abs(firebox(x, y) - FIRE.r) - 0.9, abs(z - 11.4) - 1.5) }, ...[-2.2, 0, 2.2].map((x) => path('grate', [[x, 2, 10.2], [x, 9, 10.2]], 0.42, 0.42, H)),
    // The hole in the top he sits in, with a hose round it so as not to hurt his elbows.
    hoop('hose', [0, 18.6, 0], 7.3, 1.15, 'y', H),
    // Where the arms go on; the box of the gauge; the pipes from here to there.
    ...both((s) => lathe('socket', [s * 11.4, 13.4, -0.4], [[0, 4.6], [2.4, 4.2], [4, 3.2]].map(([a, r]) => [s > 0 ? a : -a, r]).sort((a, b) => a[0] - b[0]), 'x', H)),
    path('feed', [[8.9, 2.2, 7.6], [11.4, 4, 7.4], [11.8, 9, 5.4], [11.2, 11.6, 3.6]], 0.85, 0.85, H), path('feed', [[-7.6, 14.8, 7.2], [-10.6, 12, 7.8], [-11, 7, 7.8], [-9, 3.8, 8.4]], 0.7, 0.7, H),
    hoop('joint', [11.6, 7, 6.2], 0.9, 0.5, 'y', { h: 1, hard: true }), hoop('joint', [-10.9, 9, 7.8], 0.75, 0.45, 'y', { h: 1, hard: true }),
    path('whistle', [[9, 15.4, 4.4], [10, 19.6, 4.4]], 0.75, 1, H), slab('whistle', [9.9, 18.4, 5.2], [0.5, 0.35, 0.4], 0.1),
    // Somebody put a patch on it; and somebody put one on that.
    { tag: 'patch', hard: true, d: (x, y, z) => max(abs(BELLY.d(x, y, z) - 0.2) - 0.4, abs(x + 7.4 - 0.1 * y) - 2.5, abs(y - 2.8 + 0.12 * x) - 2, -z) },
    { tag: 'patch', hard: true, d: (x, y, z) => max(abs(BELLY.d(x, y, z) - 0.2) - 0.4, abs(x - 4) - 3.4, abs(y - 8) - 3, z) },
    // And what the mortars and the chimneys stand on.
    slab('rack', [0, 12.4, -12], [11.6, 1, 2.2], 0.4), ...both((s) => path('rack', [[s * 9, 12, -11], [s * 8.4, 4, -9.4]], 0.8, 0.8, H)), ...both((s) => path('stay', [[s * 6, 8.6, -11], [s * 6, 15.6, -8.6]], 2.2, 2, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = around(q);
    switch (tag) {
      case 'strap': return rivet(a * 11, abs(y - 9.6) < 2 ? y - 9.6 : abs(y - 16.4) < 2 ? y - 16.4 : y - 1.6, 2.6, 0.55) ? brass(q, 0.2) : worn(q, 0.06);
      case 'mouth': return firebox(x, y) < FIRE.r - 0.5 ? ember(1) : rivet(atan2(x, y - FIRE.at[1]) * FIRE.r, firebox(x, y) - FIRE.r, 2.4, 0.5) ? brass(q, 0.2) : worn(q, 0);
      case 'grate': return PITCH[1];
      case 'hose': { const v = a * 5; return v - floor(v) < 0.24 ? PITCH[0] : toneAt(PITCH, lit(q, 0.16)); }
      case 'socket': return abs(x) > 14.4 ? PITCH[1] : rivet(atan2(y - 13.4, z) * 4.4, abs(x) - 12.4, 2.3, 0.5) ? brass(q, 0.2) : worn(q, 0.1);
      case 'feed': return brass(q, -0.04);
      case 'joint': return brass(q, 0.16);
      case 'whistle': return abs(y - 17.4) < 0.4 ? PITCH[0] : brass(q, 0.14);
      case 'patch': { const [u, v] = z > 0 ? [abs(x + 7.4 - 0.1 * y) - 2.5, abs(y - 2.8 + 0.12 * x) - 2] : [abs(x - 4) - 3.4, abs(y - 8) - 3]; const e = max(u, v); return e > -1 && rivet(u > v ? y : x, e + 0.5, 1.9, 0.45) ? IRON[5] : z > 0 ? brass(q, -0.02) : worn(q, 0.14); }
      case 'rack': case 'stay': return worn(q, tag === 'stay' ? -0.06 : 0.04);
      default:
        // What is behind the door.
        if (z > 7 && z < 11.3 && firebox(x, y) < FIRE.r - 0.4) return ember(firebox(x, y + 1.4 * vnoise(x, y * 0.5, 1, 889)) < 1.7 ? 3 : firebox(x, y) < 2.9 ? 2 : 1);
        // A seam up each quarter of it.
        if (every(a * 4, TAU) > PI - 0.34 && rivet(y, 0, 1.9, 0.5)) return COPPER_HI;
        if (every(a * 4, TAU) > PI - 0.13) return 0x3a180c;
        return kettle(q, 0.02, 0.1 + 0.34 * clamp01((FIRE.r + 3.4 - firebox(x, y)) / 3) * (z > 0 ? 1 : 0) * clamp01((y - 7) / 3) + (z < -8 ? 0.24 : 0));
    }
  },
});
const COPPER_HI = 0xd8925c;
const cut5 = (u, v) => hypot(u, v) < 1.75 + 1.15 * cos(atan2(u, v) * 5);
/** The door, about its hinge; there is a star cut in it, so that one can see how it is getting on. */
const door = () => ({
  K: 2, box: [-1, 10.6, -5.4, 5.4, -0.9, 3], blend: 0.2, core: IRON[0],
  shapes: [
    { tag: 'door', hard: true, d: (x, y, z) => { const r = hypot(x - 4.9, y); return max(r - 4.9, abs(z - 1 + 0.03 * r * r) - 0.55); } },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x - 4.9, y) - 4.5) - 0.6, abs(z - 0.8) - 0.9) }, ...[-2.8, 2.8].map((y) => slab('hinge', [1.6, y, 1.5], [2, 0.55, 0.35], 0.1)), path('hinge', [[0, -3.6, 0.8], [0, 3.6, 0.8]], 0.6, 0.6, H), path('latch', [[8.4, 0, 1.6], [9.3, 0, 2.5], [9.3, -2.2, 2.5]], 0.5, 0.62, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'latch' ? brass(q, 0.16) : q.tag === 'hinge' ? worn(q, 0.1) : q.tag === 'rim' ? (rivet(atan2(q.x - 4.9, q.y) * 4.5, hypot(q.x - 4.9, q.y) - 4.5, 2.2, 0.5) ? brass(q, 0.2) : worn(q, 0.02)) : cut5(q.x - 4.9, q.y) ? ember(hypot(q.x - 4.9, q.y) < 1.1 ? 3 : 2) : worn(q, -0.04)),
});
/** The gauge. It goes up to eleven; the last four are red, and somebody has written in another one after them. */
const gauge = () => ({
  K: 2.6, box: [-3.8, 3.8, -4.4, 3.8, -1.6, 1.5], blend: 0.2, core: PITCH[1],
  shapes: [lathe('case', [0, 0, 0], [[-1.4, 2.4], [-0.6, 3.1], [0.7, 3.1]], 'z', H), hoop('bezel', [0, 0, 0.7], 3, 0.5, 'z', H), slab('tap', [0, -3.5, -0.3], [0.7, 0.8, 0.7], 0.2)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'case' || q.nz < 0.5) return brass(q, 0.1);
    const [r, a] = [hypot(q.x, q.y), atan2(q.x, q.y)];
    if (r > 1.9 && r < 2.6 && abs(a) < 2.4) return a > 1.1 ? SCARLET[3] : abs(every(a, 0.5)) > 0.19 ? PITCH[1] : CREAM[5];
    return CREAM[4];
  },
});
const needle = () => ({ K: 3.4, box: [-0.7, 0.7, -1, 2.7, -0.4, 0.5], core: PITCH[1], shapes: [path('needle', [[0, -0.5, 0], [0, 2.4, 0]], 0.42, 0.2, H), nub('pin', [0, 0, 0.1], 0.5)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'pin' ? brass(q, 0.2) : SCARLET[2]) });
/** The big red handle, about the pin of it. (DO NOT, it says on it.) */
const handle = () => ({
  K: 2.4, box: [-2.2, 2.2, -1.2, 8.4, -1.6, 1.6], blend: 0.2, core: SCARLET[0], shapes: [path('rod', [[0, 0, 0], [0, 6, 0]], 0.55, 0.5, H), ell('ball', [0, 6.4, 0], [1.75, 1.6, 1.5], H), lathe('foot', [0, 0.6, 0], [[0, 1], [1.6, 1.4]], 'y', H), slab('tag', [1, 3, 0.5], [0.9, 0.9, 0.14], 0.1)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ball' ? toneAt(SCARLET, lit(q, 0.36)) : q.tag === 'tag' ? (abs(q.x - 1) < 0.24 ? PITCH[1] : CREAM[4]) : q.tag === 'rod' ? warn(q, q.y * 0.5) : brass(q)),
});
const lever = () => ({ K: 2.6, box: [-1.1, 1.1, -1.2, 5.6, -1.1, 1.1], blend: 0.2, core: IRON[1], shapes: [path('rod', [[0, 0, 0], [0, 4, 0]], 0.42, 0.36, H), nub('knob', [0, 4.4, 0], 0.85), lathe('foot', [0, 0.3, 0], [[0, 0.7], [1.2, 1]], 'y', H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'knob' ? PITCH[q.ny > 0.4 ? 4 : 2] : q.tag === 'foot' ? brass(q) : iron(q, 0.2)) });
/** One of the mortars, about its breech, its mouth up y; the staves of it are painted, for cheerfulness. */
const mortar = (ramp) => () => carveForm({
  K: 1.9, box: [-3.6, 3.6, -2.6, 13, -3.6, 3.6], blend: 0.2, core: 0x120d0a,
  shapes: [
    { tag: 'tube', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(r - 2.35 - 0.16 * clamp01((y - 9) / 2), -1.4 - y, y - 11.6, y > 7 ? 1.55 - r : -9); } }, ell('tube', [0, -0.9, 0], [2.4, 1.6, 2.4], H),
    hoop('lip', [0, 11.5, 0], 2.25, 0.75, 'y', { h: 1.4, hard: true }), hoop('ring', [0, 6.6, 0], 2.4, 0.5, 'y', { h: 1, hard: true }), hoop('ring', [0, 1.4, 0], 2.4, 0.5, 'y', { h: 1, hard: true }), ...both((s) => nub('lug', [s * 2.7, 1.4, 0], 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lip' ? brass(q, 0.1) : q.tag === 'ring' || q.tag === 'lug' ? worn(q, 0.1) : hypot(q.x, q.z) < 1.9 && q.y > 6 ? PITCH[0] : q.y > 2.2 && q.y < 5.8 ? singed(q, toneAt(ramp, lit(q, abs(q.y - 4) < 0.6 ? 0.5 : 0.1)), 0.12) : singed(q, brass(q, -0.1), 0.2 + 0.05 * max(0, q.y - 8))),
});
const stacks = () => ({
  K: 1.7, box: [-9.6, 9.6, 11.4, 34, -11.6, -4.8], blend: 0.3, core: PITCH[0],
  shapes: STACKS.flatMap(([x, y, z]) => [
    { tag: 'pipe', hard: true, d: (px, py, pz) => { const r = hypot(px - x - 0.1 * sin(py * 0.5), pz - z); return max(r - 1.7 - 0.5 * clamp01((py - y + 3) / 2), py - y, 12 - py, py > y - 2.6 ? 1.5 - r : -9); } },
    ...[15, 20.4, 25.8].filter((v) => v < y - 2).map((v) => hoop('ring', [x, v, z], 1.75, 0.5, 'y', { h: 1.1, hard: true })), hoop('lip', [x, y - 0.4, z], 2.1, 0.5, 'y', { h: 1, hard: true }),
  ]),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? brass(q, 0.04) : q.tag === 'lip' ? worn(q, 0.16) : hypot(abs(q.x) - 6, q.z + 8.2) < 1.55 ? PITCH[0] : singed(q, worn(q, 0.04), 0.2 + 0.06 * max(0, q.y - 24))),
});
/** What is on top of a chimney: a lid, on a hinge, that says so when it is doing something. */
const cap = () => ({ K: 2.2, box: [-3, 3, -0.8, 2.8, -1, 5.6], blend: 0.2, core: IRON[0], shapes: [lathe('lid', [0, 1.9, 2.3], [[0, 0.5], [1.2, 2.4], [1.8, 2.7]], 'y', H), nub('knob', [0, 2, 2.3], 0.7), path('pin', [[-1.3, 0.2, -0.3], [1.3, 0.2, -0.3]], 0.42, 0.42, H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'lid' ? singed(q, copper(q, 0.04), 0.3) : brass(q, 0.1)) });

/* ------------------------------------------------------------ himself ------------------------------------------------------------ */

const COAT = [0x0c1016, 0x171f2a, 0x263240, 0x394858, 0x536474, 0x788a98];
const pilot = () => ({
  K: 2.6, box: [-5.2, 5.2, 14.4, 25.2, -4.4, 4.8], blend: 0.5, core: COAT[0],
  shapes: [
    loft('coat', 'y', [[15, 0, 0, 3.6, 3.2, 2.9], [18.4, 0, 0, 3.7, 3.6, 2.9], [21, 0, -0.1, 3.7, 2.8, 2.8], [22.6, 0, 0, 2.2, 1.9, 2.2]]), ...both((s) => ell('coat', [s * 3.2, 21.1, 0], [1.5, 1.4, 1.6])), path('skin', [[0, 21, 0], [0, 24, 0.6]], 1.5, 1.4),
    ...both((s) => path('collar', [[s * 2.1, 21.8, -1.6], [s * 2.5, 23.4, 0.4], [s * 1.5, 22.6, 2.2]], 0.7, 0.55, H)), ...both((s) => ell('bow', [s * 1.1, 21.5, 2.7], [1.2, 0.85, 0.6], H)), nub('pin', [0, 21.5, 3.1], 0.5), ...[19.9, 18.2].map((y) => nub('button', [0, y, 3.6], 0.42)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return elder(q);
    if (tag === 'bow') return toneAt(SCARLET, lit(q, 0.2));
    if (tag === 'pin' || tag === 'button') return brass(q, 0.24);
    if (tag === 'collar') return CREAM[q.ny > 0 ? 4 : 3];
    const open = 0.5 + 0.4 * (21.6 - y);
    return z > 0.6 && abs(x) < open && y < 21.8 ? (abs(x) > open - 0.3 ? brass(q) : every(x + y, 1.5) > 0.5 ? toneAt(SCARLET, lit(q, -0.1)) : toneAt(MOSS, lit(q, 0.1))) : singed(q, wool(COAT, q, 0.06), 0.1);
  },
});
/** His arms are as thick as the levers are. Down y from the shoulder, and down y from the elbow to the hand. */
const upArm = () => ({ K: 2.8, box: [-1.7, 1.7, -4.7, 1.4, -1.7, 1.7], blend: 0.4, core: COAT[0], shapes: [path('coat', [[0, 0, 0], [0, -PILOT.up, 0]], 1.3, 1.05)], paint: (q) => (q.d > 0 ? 0 : wool(COAT, q, 0.06 + 0.1 * sin(q.y * 3))) });
const loArm = () => ({
  K: 2.8, box: [-1.9, 1.9, -6, 1.2, -1.9, 2.1], blend: 0.3, core: COAT[0],
  shapes: [path('coat', [[0, 0, 0], [0, -2.6, 0]], 1.05, 1.2, H), hoop('cuff', [0, -2.7, 0], 1.05, 0.45, 'y', { h: 0.8, hard: true }), ell('skin', [0, -PILOT.low, 0.1], [1.25, 1.3, 1.2]), ...[-0.8, 0, 0.8].map((x) => path('finger', [[x, -4.8, 0.7], [x, -4.9, 1.4], [x, -4, 1.6]], 0.42, 0.36, H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coat' ? wool(COAT, q, 0.06) : q.tag === 'cuff' ? CREAM[4] : elder(q, q.tag === 'finger' ? 0.1 : 0)),
});
const WHITE = [0x54504a, 0x7e7a72, 0xa49f96, 0xc4c0b6, 0xdedad0, 0xf4f0e6];
const head = () => ({
  K: 2.5, box: [-12.6, 12.6, -4, 11, -6.4, 10.4], blend: 0.6, core: GOB_OLD[1],
  shapes: [
    ...gobSkull({ nose: 0.7, droop: 0.7, cheek: 1.05, brow: 0.7, teeth: [-3.2, -1, 1.2] }), ...both((s) => ell('eye', [s * 2.2, 5.1, 3.4], [1.3, 1.25, 1.3])), ...both((s) => path('brow', [[s * 0.7, 7, 4.6], [s * 2.6, 7.9, 4.9], [s * 4.8, 7.6, 3.6], [s * 6, 8.8, 3]], 0.9, 0.3, H)),
    // It goes out as far as his ears do, and up at the ends. He has had it insured.
    ...both((s) => worked(path('tache', [[s * 0.5, 2.9, 6.4], [s * 2.8, 2, 7.2], [s * 5.6, 0.6, 6.2], [s * 8.4, 0.7, 4.8], [s * 10.4, 2.6, 4.4], [s * 10.6, 4.6, 4.8], [s * 9.4, 5.2, 5]], 1.75, 0.5, { hard: true, pow: 0.9 }), (x, y, z) => 0.2 * sin((y - 0.2 * abs(x)) * 4.4 + z))),
    ...both((s) => ell('tuft', [s * 4.6, 4.2, -0.6], [0.9, 2, 1.6], H)), ell('tuft', [0, 2.8, -4.6], [3.9, 2, 1.6], H), { ...hoop('glass', [2.2, 5, 5], 1.75, 0.36, 'z', H) }, path('chain', [[3.9, 4.6, 4.8], [5, 2.4, 4], [4.6, -2, 3.2]], 0.22, 0.22, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tache' || tag === 'brow' || tag === 'tuft') return vnoise(x * 0.8, y * 2.4, z * 0.8, 891) > 0.74 ? WHITE[1] : singed(q, toneAt(WHITE, lit(q, 0.06, { base: 0.56, top: 0.34, front: 0.1, fold: 0.4 })), tag === 'tache' && x > 8.6 ? 0.34 : 0.02);
    if (tag === 'glass' || tag === 'chain') return brass(q, 0.16);
    if (tag === 'eye') { const e = hypot(abs(x) - 2, y - 5); return q.nz < 0.1 ? elder(q) : hypot(abs(x) - 2.4, y - 5.6) < 0.22 ? 0xffffff : e < 0.34 ? 0x0c0806 : e < 0.64 ? 0x5ab0c8 : 0xf0ead4; }
    if (tag === 'skin' && y > 8 && vnoise(x * 0.8, y, z * 0.8, 893) > 0.7) return toneAt(GOB_OLD, 0.3);
    return gobFace(q, elder, { red: 6 });
  },
});
const jaw = () => ({ K: 2.5, box: [-5.2, 5.2, -4, 3.2, -2.4, 6.4], pivot: HEAD.jaw, blend: 0.6, core: GOB_OLD[1], shapes: gobJaw({ chin: 1.2, teeth: [-2.2, 0.2, 2.4] }), paint: (q) => (q.d > 0 ? 0 : gobFace(q, elder)) });
/** A hat that has been sat on, and blown up, and once used to carry something in; about the middle of its brim. */
export const HAT = { at: [0, 8.4, -0.6], tilt: [-0.1, 0, 0.1] };
const bent = (y) => [0.05 * max(0, y - 3) ** 1.6, -0.03 * max(0, y - 3) ** 1.5];
const hat = () => ({
  K: 2.3, box: [-8, 9.6, -2, 14, -8.4, 8], blend: 0.3, core: PITCH[0],
  shapes: [
    { tag: 'brim', hard: true, d: (x, y, z) => max(hypot(x, z * 1.06) - 7.2, abs(y - 0.03 * x * x + 0.014 * z * z) - 0.45) * 0.85 },
    { tag: 'crown', hard: true, d: (x, y, z) => { const [a, c] = bent(y); const r = hypot(x - a, z - c); const dent = 1.5 * clamp01(1 - hypot(x - a - 4.6, y - 7, z - 3) / 3.2); return max(r - 4.6 - 0.05 * y - 0.14 * sin(y * 1.9) + dent, -0.3 - y, y - 11.8 - 0.5 * sin(atan2(x, z) * 2 + 1)) * 0.86; } },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 4.9) - 0.5, abs(y - 1.7) - 1.1) }, { tag: 'patch', hard: true, d: (x, y, z) => { const [a, c] = bent(y); return max(abs(hypot(x - a, z - c) - 5) - 0.42, abs(x + 1.6) - 1.7, abs(y - 7.4) - 1.7, -z); } },
    path('match', [[4.6, 0.6, 2.4], [5.6, 4.6, 2.9]], 0.4, 0.4, H), nub('match', [5.7, 5, 2.9], 0.7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'match') return y > 4.3 ? SCARLET[4] : CREAM[4];
    if (tag === 'band') return toneAt(SCARLET, lit(q, 0.06));
    if (tag === 'patch') return max(abs(x + 1.6) - 1.7, abs(y - 7.4) - 1.7) > -0.5 && every(x + y, 1) > 0.25 ? CREAM[4] : toneAt(BLUE, lit(q, 0.1));
    if (tag === 'brim' && hypot(x, z * 1.06) > 6.5) return toneAt(PITCH, lit(q, 0.3));
    // The end of it is charred, and one side is still warm.
    if (y > 10 + 1.4 * vnoise(x, 1, z, 897)) return vnoise(x * 1.4, y, z * 1.4, 899) > 0.7 ? ember(1) : PITCH[0];
    return wool(COAT, q, -0.06 + (tag === 'crown' ? 0.08 * sin(y * 1.9) : 0));
  },
});

/* ------------------------------------------------------------ its arms ------------------------------------------------------------ */

/** A kettle on each shoulder, with its lid on; under it the rod, in a sleeve of leather, and two rams to lift it with. */
const arm = (s) => () => ({
  K: 1.7, box: [-7.6, 7.6, -13, 9.4, -7.6, 7.6], blend: 0.3, core: 0x180a06,
  shapes: [
    lathe('kettle', [s * 1, 6, 0], [[0, 2.6], [1.4, 4.8], [4, 6.3], [7.2, 6.1], [9, 4.6]], 'y', H), hoop('ring', [s * 1, 0.2, 0], 6.1, 0.6, 'y', { h: 1.3, hard: true }), lathe('lid', [s * 1, 7.2, 0], [[0, 1], [0.8, 3.2], [1.5, 3.7]], 'y', H), nub('knob', [s * 1, 8.1, 0], 1.05),
    // (The handle of the one, and the spout of the other.)
    ...(s > 0 ? [path('grip', [[5.4, 5, 3.4], [7.4, 6.6, 1.4], [7.4, 6.6, -1.4], [5.4, 5, -3.4]], 0.7, 0.7, H)] : [path('spout', [[-5.8, 0.8, 2.6], [-7, 2.6, 4.2], [-6.6, 5.4, 5.6]], 1.7, 0.8, H)]),
    { tag: 'sleeve', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.6 - 0.5 * abs(sin(y * 1.35)), abs(y + 5.4) - 3.2) }, path('rod', [[0, -2, 0], [0, -10.4, 0]], 1.7, 1.7, H), ...both((k) => path('ram', [[k * 2.9, -2, -1.8], [k * 2.7, -6.2, -2.2]], 1.1, 1.1, H)), ...both((k) => path('bar', [[k * 2.7, -6, -2.2], [k * 2.4, -10.2, -1.2]], 0.55, 0.55, H)),
    lathe('pin', [-3.9, -10.4, 0], [[0, 1.5], [0.6, 2.5], [7.2, 2.5], [7.8, 1.5]], 'x', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'kettle': return kettle(q, 0.04, 0.08);
      case 'ring': return rivet(atan2(x - s, z) * 6.2, y - 0.2, 2.5, 0.5) ? brass(q, 0.24) : worn(q, 0.08);
      case 'lid': return copper(q, 0.14);
      case 'knob': case 'grip': return tag === 'grip' ? leather(q, 0.1) : brass(q, 0.2);
      case 'spout': return hypot(x + 6.5, z - 5.7) < 0.9 && y > 5.2 ? PITCH[0] : copper(q, 0.08);
      case 'sleeve': return leather(q, 0.16 * sin(y * 2.7) - 0.06);
      case 'bar': return iron(q, 0.4);
      case 'pin': return abs(x) > 3.1 ? brass(q, hypot(y + 10.4, z) < 1 ? -0.3 : 0.14) : worn(q, 0.06);
      default: return tag === 'ram' ? brass(q, -0.08) : worn(q);
    }
  },
});
/** The fist's: a cylinder, as big round as a barrel, and the rod that comes out of it. */
const foreR = () => ({
  K: 1.75, box: [-6.2, 6.2, -10.6, 4, -6, 6.4], blend: 0.3, core: 0x180a06,
  shapes: [
    lathe('boiler', [0, 2.6, 0], [[0, 2.4], [1.4, 3.6], [4.4, 4.9], [10, 5.1], [11.4, 4.3], [12.6, 3.2]], 'y', H), ...[-1.2, -7.4].map((y) => hoop('ring', [0, y, 0], y < -5 ? 4.9 : 4.5, 0.6, 'y', { h: 1.3, hard: true })), hoop('gland', [0, -9.8, 0], 2.7, 0.7, 'y', { h: 1.2, hard: true }),
    path('feed', [[2.6, 0.6, -3.4], [4.6, -2, -3.8], [4.4, -6, -3.4], [2.6, -8.6, -2.8]], 0.65, 0.65, H), slab('plate', [0, -4.3, 4.9], [2.3, 1.7, 0.5], 0.2), lathe('valve', [5, -4.4, 0], [[0, 0.7], [1, 0.7]], 'x', H), hoop('valve', [5.8, -4.4, 0], 1.3, 0.34, 'x', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ring') return rivet(around(q) * 4.8, y < -5 ? y + 7.4 : y + 1.2, 2.3, 0.5) ? brass(q, 0.24) : worn(q, 0.08);
    if (tag === 'plate') return max(abs(x) - 2.3, abs(y + 4.3) - 1.7) > -0.5 ? brass(q, 0.2) : every(y, 1.1) > 0.3 && abs(x) < 1.5 ? PITCH[1] : brass(q, 0);
    if (tag === 'valve') return toneAt(SCARLET, lit(q, 0.2));
    return tag === 'feed' || tag === 'gland' ? brass(q, 0) : kettle(q, 0, 0.16);
  },
});
/** Bright from going in and out. From the fist, up y into the cylinder. */
const rod = () => ({ K: 1.9, box: [-2.2, 2.2, -1, 15, -2.2, 2.2], core: IRON[2], shapes: [path('rod', [[0, 0, 0], [0, 14, 0]], 1.7, 1.7, H)], paint: (q) => (q.d > 0 ? 0 : every(q.y, 3) > 1.3 ? IRON[2] : iron(q, 0.36)) });
/** The anvil, upside down, which is the way up that is wanted: a waist, and then the whole of it, with the horn before. */
const handR = () => ({
  K: 1.75, box: [-5.4, 5.4, -8, 3.4, -8.8, 12.8], blend: 0.7, core: IRON[1],
  shapes: [
    lathe('collar', [0, 3, 0], [[0, 2.7], [0.8, 3.6], [2.8, 3.6], [3.4, 2.8]], 'y', H), slab('anvil', [0, -1.6, 0], [2.5, 2.2, 3.2], 0.7), slab('anvil', [0, 0.1, 0], [3.5, 0.8, 4.4], 0.5), slab('face', [0, -5.5, -0.6], [3.7, 2, 6.4], 0.45), path('horn', [[0, -5.3, 4.6], [0, -5.5, 8], [0, -6.3, 11.8]], 2.5, 0.5, { hard: true, pow: 0.9 }), slab('heel', [0, -4.6, -6.6], [2.8, 1.1, 1.4], 0.3), ...both((k) => path('bolt', [[k * 3.2, 0.9, 3], [k * 3.2, 0.9, -3]], 0.8, 0.8, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'collar') return rivet(around(q) * 3.6, y - 1.2, 2, 0.5) ? IRON[5] : brass(q, -0.04);
    if (tag === 'bolt') return brass(q, 0.1);
    // The maker's name, and what it has been hit with.
    if (tag === 'face' && abs(q.nx) > 0.7 && abs(y + 5.4) < 0.9 && abs(z + 0.6) < 4 && every(z, 1.5) > 0.35) return IRON[0];
    return y < -6.6 || (tag === 'horn' && y < -5.6) ? iron(q, 0.42) : worn(q, tag === 'horn' ? 0.16 : 0.04);
  },
});
/** The drill's: a case with a wheel in the side of it that goes round, and a chuck. */
const foreL = () => ({
  K: 1.75, box: [-6.2, 6.2, -12, 4.4, -6.2, 6.4], blend: 0.3, core: 0x180a06,
  shapes: [
    lathe('case', [0, 3, 0], [[0, 2.6], [1.6, 4], [5, 5], [8.6, 5], [10.6, 3.6], [13, 3.2]], 'y', H), lathe('drum', [-5.4, -2.6, 0], [[0, 2.6], [0.6, 3.6], [10.2, 3.6], [10.8, 2.6]], 'x', H), ...[-6.4, -9.6].map((y) => hoop('ring', [0, y, 0], y < -8 ? 3.3 : 4.5, 0.6, 'y', { h: 1.2, hard: true })),
    { ...wheel('cog', 4.4, 0.6, 14, 5), d: (x, y, z) => wheel('cog', 4.4, 0.6, 14, 5).d(x + 5.6, y + 2.6, z) }, path('feed', [[1.6, 1, 4.2], [2.4, -2, 5.6], [1.6, -5.4, 5.2], [0.8, -8.4, 3.6]], 0.7, 0.7, H), ...both((k) => path('bar', [[k * 3, -5.8, -3.4], [k * 2.4, -10.4, -2.4]], 0.6, 0.6, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cog' ? brass(q, 0.1) : q.tag === 'drum' ? (abs(q.x) > 4.6 && rivet(atan2(q.y + 2.6, q.z) * 2.8, hypot(q.y + 2.6, q.z) - 2.8, 2, 0.45) ? IRON[5] : brass(q, -0.1)) : q.tag === 'ring' ? worn(q, 0.1) : q.tag === 'feed' ? brass(q, 0) : q.tag === 'bar' ? iron(q, 0.34) : kettle(q, -0.04, 0.2)),
});
const handL = () => ({ K: 1.9, box: [-4, 4, -2.8, 2.6, -4, 4], blend: 0.2, core: IRON[0], shapes: [lathe('chuck', [0, 2.2, 0], [[0, 2.4], [1, 3.5], [3.4, 3.5], [4.6, 2.4]], 'y', H), ...[0, 1, 2].map((i) => slab('jaw', [2.9 * sin(i * TAU / 3), -1.2, 2.9 * cos(i * TAU / 3)], [0.7, 1.4, 0.9], 0.2, { rot: [0, (i * TAU) / 3, 0] }))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'jaw' ? iron(q, 0.3) : every(around(q) * 3.5, 1) > 0.3 ? brass(q, 0.06) : brass(q, -0.16)) });
/** The drill, down y from the chuck: a cone as long as a man's leg, with a flute cut twice round it. */
const wide = (y) => 4.5 * clamp01((BIT + y) / (BIT - 3)) ** 0.82;
const bit = () => ({
  K: 1.8, box: [-5.4, 5.4, -BIT - 0.5, 1, -5.4, 5.4], blend: 0.2, core: IRON[1],
  shapes: [{ tag: 'bit', hard: true, d: (x, y, z) => { const r = hypot(x, z); const a = (atan2(x, z) / TAU) * 2 - y / 5.2; const f = a - floor(a); const w = y > -3 ? 4.5 * clamp01((1.6 - y) / 4.4) ** 0.4 : wide(y); return max(r - w * (0.72 + 0.28 * f ** 2.4), y - 0.4, -BIT - y) * 0.7; } }],
  paint(q) { if (q.d > 0) return 0; const { x, y, z } = q; const a = (atan2(x, z) / TAU) * 2 - y / 5.2; const f = a - floor(a); return f > 0.8 ? IRON[5] : f < 0.1 ? IRON[0] : y < -BIT + 3 ? iron(q, 0.4) : worn(q, 0.5 * f - 0.14); },
});

/* ------------------------------------------------------------ its hips and its legs ------------------------------------------------------------ */

const hips = () => ({
  K: 1.7, box: [-10.8, 10.8, -6.8, 3.4, -8.6, 8.8], blend: 0.3, core: IRON[0],
  shapes: [
    lathe('pan', [0, 2.6, 0], [[0, 6.4], [1, 7.6], [4, 7.9], [7, 6], [8.6, 3]], 'y', H), hoop('belt', [0, 0.6, 0], 7.7, 0.7, 'y', { h: 2, hard: true }), lathe('axle', [-10.2, 0, 0], [[0, 2.4], [0.8, 3.3], [3.6, 3.3]], 'x', H), lathe('axle', [6.6, 0, 0], [[0, 3.3], [2.8, 3.3], [3.6, 2.4]], 'x', H),
    // The ash comes out here.
    slab('drawer', [0, -2.4, 6.8], [2.9, 1.3, 1.2], 0.3), path('pull', [[-1, -2.6, 8], [-0.8, -3, 8.5], [0.8, -3, 8.5], [1, -2.6, 8]], 0.34, 0.34, H), helix('spring', [0, 2.4, -7.4], [0, -4.4, -7], 1.1, 0.42, 5),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'belt' ? (rivet(around(q) * 7.8, q.y - 0.6, 2.4, 0.55) ? brass(q, 0.24) : worn(q, 0.1)) : q.tag === 'axle' ? (abs(q.x) > 9.6 ? brass(q, hypot(q.y, q.z) < 1.1 ? -0.3 : 0.1) : worn(q, 0.04)) : q.tag === 'drawer' ? (max(abs(q.x) - 2.9, abs(q.y + 2.4) - 1.3) > -0.4 ? PITCH[0] : worn(q, 0.16)) : q.tag === 'pull' ? brass(q, 0.16) : q.tag === 'spring' ? iron(q, 0.3) : kettle(q, -0.1, 0.34)),
});
const thigh = (s) => () => ({
  K: 1.75, box: [-5.2, 5.2, -11.8, 3.6, -5.2, 5.4], blend: 0.3, core: IRON[0],
  shapes: [
    lathe('hub', [-2.9, 0, 0], [[0, 2.4], [0.5, 3.1], [5.3, 3.1], [5.8, 2.4]], 'x', H), slab('beam', [0, -4.6, 0], [2.3, 4.6, 2], 0.5), slab('web', [0, -4.6, 0], [2.7, 2.6, 1.1], 0.3), loft('shroud', 'y', [[-7.4, 0, 1.4, 3.3, 2.6, 0.4], [-4, 0, 1.4, 3.9, 3.2, 0.4], [-0.6, 0, 1.2, 3.5, 2.8, 0.4]], H),
    ...both((k) => path('ram', [[k * 2.2, -0.6, -3], [k * 2.2, -5, -3.4]], 1.1, 1.1, H)), ...both((k) => path('bar', [[k * 2.2, -4.8, -3.4], [k * 2, -8.8, -1.8]], 0.55, 0.55, H)), lathe('hub', [-3.5, -8.8, 0], [[0, 1.6], [0.5, 2.5], [6.5, 2.5], [7, 1.6]], 'x', H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hub' ? (abs(q.x) > 2.7 ? brass(q, 0.06) : worn(q, 0)) : q.tag === 'shroud' ? (rivet(q.y + 0.6, abs(q.x) - 2.7, 2, 0.5) && q.z > 0 ? brass(q, 0.24) : kettle(q, 0.02, 0.14)) : q.tag === 'web' ? PITCH[1] : q.tag === 'ram' ? brass(q, -0.1) : q.tag === 'bar' ? iron(q, 0.36) : worn(q, q.x * s > 0 ? 0.06 : 0)),
});
/** A lid for a knee, and the rest of the kettle for a shin. */
const shin = (s) => () => ({
  K: 1.75, box: [-6, 6, -9.8, 4, -6, 6.6], blend: 0.3, core: 0x180a06,
  shapes: [
    lathe('greave', [0, 0, 0.3], [[1.2, 2.6], [2.6, 3.6], [5.8, 4.5], [8, 5], [8.8, 4.6]], 'y', H), ...[-3.2, -7.6].map((y) => hoop('ring', [0, y, 0.3], y < -5 ? 4.9 : 3.8, 0.6, 'y', { h: 1.2, hard: true })), lathe('lid', [0, 0.2, 3.6], [[-1, 3.3], [0.2, 3], [1.5, 1]], 'z', H), nub('knob', [0, 0.2, 5.6], 0.9), slab('beam', [0, -0.6, 0], [2, 1.8, 1.8], 0.4),
    path('feed', [[s * 3, -1.4, -2], [s * 4.4, -3.4, -2.6], [s * 4.9, -7, -2.2]], 0.6, 0.6, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? (rivet(atan2(q.x, q.z - 0.3) * 4.6, q.y < -5 ? q.y + 7.6 : q.y + 3.2, 2.1, 0.5) ? brass(q, 0.24) : worn(q, 0.08)) : q.tag === 'lid' ? copper(q, hypot(q.x, q.y - 0.2) > 2.6 ? 0.24 : 0.1) : q.tag === 'knob' ? brass(q, 0.2) : q.tag === 'feed' ? brass(q) : q.tag === 'beam' ? worn(q) : kettle(q, 0, 0.2)),
});
/** The feet are two of the irons out of the laundry. */
const foot = (s) => () => ({
  K: 1.75, box: [-5.8, 5.8, -3.6, 3, -6.6, 10.8], blend: 0.4, core: IRON[0],
  shapes: [
    { tag: 'iron', hard: true, d: (x, y, z) => { const w = z < 1 ? 4.7 : 4.7 * (1 - clamp01((z - 1) / 9) ** 2.1); return max(abs(x) - w - 0.2 * (y + 3.4), -3.4 - y, y + 0.9 + 0.05 * max(0, z), -5.4 - z, z - 10) * 0.9; } },
    slab('ankle', [0, -0.2, -0.6], [3, 1.8, 3], 0.8), lathe('ankle', [-2.9, 0.4, 0], [[0, 1.2], [0.4, 1.9], [5.4, 1.9], [5.8, 1.2]], 'x', H), ...both((k) => path('stay', [[k * 2.2, 0, 1.6], [k * 1.9, -0.9, 5.4]], 0.7, 0.6, H)), ...both((k) => nub('bolt', [k * 2.9, -0.9, -3.4], 0.8)), nub('bolt', [0, -1.2, 6.6], 0.8),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bolt' ? brass(q, 0.2) : q.tag === 'stay' ? brass(q, -0.06) : q.tag === 'ankle' ? (abs(q.x) > 2.7 ? brass(q, 0.06) : worn(q)) : q.y < -2.5 ? iron(q, 0.3) : q.x * s > 0 && q.z > 1 && q.z < 3 ? worn(q, 0.16) : worn(q, 0.02)),
});

/* ------------------------------------------------------------ what comes out of it ------------------------------------------------------------ */

const shell = (ramp) => () => carveForm({
  K: 2.1, box: [-2.9, 2.9, -2.9, 4.4, -2.9, 2.9], core: PITCH[1], shapes: [ell('ball', [0, 0, 0], [2.4, 2.4, 2.4], H), hoop('band', [0, 0, 0], 2.35, 0.4, 'y', { h: 1.4, hard: true }), lathe('neck', [0, 3, 0], [[0, 0.8], [0.9, 0.9]], 'y', H), path('wick', [[0, 2.8, 0], [0.5, 3.9, 0]], 0.34, 0.34, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wick' ? ember(3) : q.tag === 'band' ? CREAM[4] : q.tag === 'neck' ? brass(q, 0.1) : toneAt(ramp, lit(q, 0.34 + (every(around(q), 1.05) > 0.3 ? 0.14 : 0)))),
});
const VIOLET = [0x1c0c2a, 0x341848, 0x54286c, 0x784094, 0xa066b8, 0xc89cd8];
const GREEN = [0x0c2410, 0x184420, 0x2a6a30, 0x449448, 0x74bc6c, 0xa8dc9c];
export const PAINTS = [SCARLET, BLUE, GREEN, VIOLET];

let form = null;
export function bangbottleForm() {
  if (form) return form;
  const sided = Object.entries({ arm, thigh, shin, foot }).flatMap(([k, f]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]));
  const once = Object.entries({ chest, hips, door, gauge, needle, handle, lever, stacks, cap, pilot, upArm, loArm, head, jaw, hat, foreR, foreL, rod, handR, handL, bit }).map(([k, f]) => [k, () => carveForm(f())]);
  return (form = joinForms([], BANG_U, [
    ...once, ...sided, ...PAINTS.flatMap((c, i) => [[`mortar${i}`, mortar(c)], [`shell${i}`, shell(c)]]),
    ['earR', () => gobEar(1, { hang: 1.7, skin: elder, torn: 1, long: 8.4 })], ['earL', () => gobEar(-1, { hang: 1.7, skin: elder, long: 8.4 })],
  ]));
}
