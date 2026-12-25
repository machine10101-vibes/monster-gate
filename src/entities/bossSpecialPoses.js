import { K } from './pirateAI.js';
import { COIL } from './dragonMoves.js';
import * as WYRM from './grand/specials/sunwyrm.js';
import * as LORD from './grand/specials/undyinglord.js';

/**
 * How each boss moves through its signature attack (src/data/bossSpecials.js). All of it is keyed on seconds from the
 * start of the strike: below zero it winds up (and is hurried along when the boss is enraged), and the marks land at the
 * times the data gives them, so a fist is on the floor as its mark goes off.
 *
 * The bosses on the swordsman's rig (src/entities/pirateAI.js) go from whole pose to whole pose: RIG. The beasts and the
 * dragons have the turns of their own joints added to however they stand: BODY. A track is k([when, value, ease], ...);
 * `add(joint, axis, radians)` turns a joint, `shift(joint, axis, metres)` moves one, and `root` moves the whole body:
 * y up, x pitch, z roll, spin, side.
 */
const TAU = Math.PI * 2;
const { sin, cos, max, PI } = Math;

/** [when, pose or null for the way he stands, ease]. */
export const RIG = {
  ...(LORD.rig && { undyinglord: LORD.rig }),
  // Cutlass up: "Ready!" Then it comes down for each row of guns.
  pirateking: () => {
    const up = K({ lean: -0.2, twist: 0.12, rx: -2.95, rz: 0.22, re: -0.12, rb: -1.75, lx: 0.35, lz: 0.75, le: -1.5, ll: 0.22, lr: -0.24, crouch: 0.02, hx: -0.28 });
    const point = K({ lean: 0.34, twist: -0.32, rx: -1.62, rz: 0.06, re: -0.05, rb: 0.02, lx: 0.5, lz: 0.8, le: -0.8, ll: 0.7, lr: -0.6, kl: 0.3, kr: 0.45, crouch: 0.2, hx: 0.04 });
    const half = K({ lean: 0.05, twist: 0.05, rx: -2.4, rz: 0.2, re: -0.35, rb: -1.3, lx: 0.4, lz: 0.8, le: -1.1, ll: 0.6, lr: -0.5, kl: 0.25, kr: 0.35, crouch: 0.14, hx: -0.1 });
    return [[-1.3, null], [-0.75, up], [-0.12, up], [0.02, point, 'in'], [0.2, point], [0.32, half], [0.44, point, 'in'], [0.62, point], [0.74, half], [0.86, point, 'in'], [1.25, point], [1.85, null]];
  },
  // Coiled low with the sabre drawn across him, then turning, the blade held out flat, and he comes out of it with a bow.
  darkprince: () => {
    const coil = K({ lean: 0.3, twist: 1.2, rx: -0.7, rz: 1.0, re: -1.2, rb: -0.2, rr: -1.45, lx: -1.1, lz: -0.1, le: -0.6, ll: 0.6, lr: -0.6, kl: 0.6, kr: 0.8, crouch: 0.42, hx: 0.1 });
    const whirl = K({ lean: 0.2, twist: -0.25, rx: -1.5, rz: 1.2, re: -0.05, rb: 0, rr: -1.45, lx: -1.0, lz: 1.35, le: -0.15, ll: 0.35, lr: -0.4, kl: 0.25, kr: 0.6, crouch: 0.2, hx: -0.05 });
    const bow = K({ lean: 0.5, twist: 0.2, rx: 0.55, rz: 0.8, re: -0.15, rb: 0.9, lx: -1.2, lz: -0.4, le: -1.3, ll: 0.75, lr: -0.55, kl: 0.2, kr: 0.75, crouch: 0.3, hx: 0.35 });
    return [[-1.15, null], [-0.55, coil], [-0.08, coil], [0.04, whirl, 'out'], [0.76, whirl], [0.92, bow, 'out'], [1.2, bow], [1.8, null]];
  },
  // Wound round with the hammer behind him, thrown underhand; he waits with his hand out, and it comes back to it.
  blackrockking: () => {
    const coil = K({ lean: 0.3, twist: 1.15, rx: 0.75, rz: 0.4, re: -0.25, rb: 2.4, lx: -1.0, lz: 0.2, le: -0.6, ll: 0.7, lr: -0.75, kl: 0.4, kr: 0.8, crouch: 0.36, hx: 0.05 });
    const thrown = K({ lean: 0.62, twist: -0.75, rx: -1.7, rz: 0.05, re: -0.05, rb: 0, lx: 0.7, lz: 0.6, le: -0.3, ll: 0.9, lr: -0.85, kl: 0.4, kr: 0.8, crouch: 0.3, hx: -0.1 });
    const wait = K({ lean: 0.1, twist: -0.3, rx: -1.62, rz: 0.12, re: -0.25, rb: -0.5, lx: 0.2, lz: 0.6, le: -1.0, ll: 0.45, lr: -0.45, kl: 0.2, kr: 0.3, crouch: 0.14, hx: -0.05 });
    const caught = K({ lean: -0.26, twist: 0.65, rx: -1.1, rz: 0.5, re: -1.3, rb: -1.9, lx: -0.6, lz: 0.7, le: -0.5, ll: 0.35, lr: -0.75, kl: 0.15, kr: 0.65, crouch: 0.24, hx: -0.1 });
    return [[-1.1, null], [-0.5, coil], [-0.12, coil], [0.05, thrown, 'in'], [0.34, thrown], [0.6, wait], [1.28, wait], [1.42, caught, 'out'], [1.6, caught], [2.2, null]];
  },
  // Right, left, both; and then with all of him.
  cyclopsking: () => {
    const right = K({ lean: -0.1, twist: 0.5, rx: -2.75, rz: 0.25, re: -0.7, rb: -2.6, lx: -0.5, lz: 0.6, le: -1.2, ll: 0.3, lr: -0.15, crouch: 0.08, hx: -0.15 });
    const rightDown = K({ lean: 0.72, twist: -0.35, rx: -0.95, rz: 0.2, re: -0.12, rb: 0.9, lx: -2.2, lz: 0.5, le: -0.9, ll: 0.5, lr: -0.5, kl: 0.35, kr: 0.5, crouch: 0.34, hx: 0.1 });
    const left = K({ lean: 0.72, twist: 0.4, rx: -2.2, rz: 0.4, re: -0.8, rb: -2.2, lx: -0.95, lz: -0.05, le: -0.1, ll: -0.35, lr: 0.45, kl: 0.5, kr: 0.35, crouch: 0.34, hx: 0.1 });
    const both = K({ lean: -0.36, rx: -2.9, rz: -0.05, re: -0.55, rb: -2.8, lx: -2.9, lz: 0.05, le: -0.6, ll: 0.2, lr: -0.2, crouch: 0.02, hx: -0.45 });
    const bothDown = K({ lean: 0.8, rx: -1.05, rz: 0.05, re: -0.1, rb: 0.85, lx: -1.0, lz: 0.1, le: -0.1, ll: 0.55, lr: -0.45, kl: 0.4, kr: 0.6, crouch: 0.4, hx: 0.2 });
    return [[-1, null], [-0.5, right], [-0.14, right], [0.01, rightDown, 'in'], [0.16, rightDown], [0.36, left, 'in'], [0.46, left], [0.6, both], [0.72, bothDown, 'in'], [0.84, bothDown], [1.08, both], [1.18, both], [1.3, bothDown, 'in'], [1.85, bothDown], [2.6, null]];
  },
  // He holds himself in until he cannot; it bursts out of him; and he drives both fists down for the last of it.
  magmalord: () => {
    const hug = K({ lean: 0.62, rx: -0.95, rz: -0.5, re: -1.7, rb: -1.6, lx: -0.95, lz: -0.5, le: -1.8, ll: 0.3, lr: -0.3, kl: 0.4, kr: 0.4, crouch: 0.46, hx: 0.6 });
    const burst = K({ lean: -0.46, rx: -0.9, rz: 1.45, re: -0.15, rb: -0.9, lx: -0.9, lz: 1.45, le: -0.15, ll: 0.35, lr: -0.35, crouch: 0.04, hx: -0.6 });
    const high = K({ lean: -0.3, rx: -2.85, rz: 0.1, re: -0.6, rb: -2.6, lx: -2.85, lz: 0.1, le: -0.6, ll: 0.2, lr: -0.2, crouch: 0.03, hx: -0.4 });
    const down = K({ lean: 0.78, rx: -1.0, rz: 0.1, re: -0.1, rb: 0.95, lx: -1.0, lz: 0.1, le: -0.1, ll: 0.6, lr: -0.4, kl: 0.5, kr: 0.6, crouch: 0.42, hx: 0.2 });
    return [[-1.35, null], [-0.8, hug], [-0.07, hug], [0.05, burst, 'out'], [0.38, burst], [0.62, high], [0.7, high], [0.85, down, 'in'], [1.35, down], [2.1, null]];
  },
  // Down on his haunches, up on his wings with the blade over his head, and down behind the point of it.
  pittyrant: () => {
    const crouch = K({ lean: 0.55, rx: 0.4, rz: 0.4, re: -0.5, rb: 1.6, lx: 0.4, lz: 0.6, le: -0.5, ll: 0.5, lr: -0.4, kl: 0.6, kr: 0.6, crouch: 0.55, hx: -0.25 });
    const fly = K({ lean: 0.28, rx: -2.7, rz: 0.1, re: -0.5, rb: -2.4, lx: -2.5, lz: 0.15, le: -0.7, ll: 0.6, lr: 0.1, kl: 0.9, kr: 1.2, hx: 0.35 });
    const stab = K({ lean: 0.62, rx: -1.3, rz: -0.15, re: -0.6, rb: 1.5, lx: -1.3, lz: -0.15, le: -0.75, ll: 0.3, lr: 0.5, kl: 0.5, kr: 0.9, hx: 0.3 });
    const land = K({ lean: 0.62, rx: -0.9, rz: -0.18, re: -0.8, rb: 1.57, lx: -0.9, lz: -0.2, le: -0.95, ll: 0.75, lr: -0.4, kl: 0.6, kr: 0.6, crouch: 0.5, hx: 0.35 });
    return [[-1.1, null], [-0.45, crouch], [-0.02, crouch], [0.14, fly, 'out'], [0.5, fly], [0.74, stab, 'in'], [0.85, land, 'in'], [1.45, land], [2.2, null]];
  },
};

/** The arc of a leap that leaves the ground at `a`, is `h` up at the top, and lands at `b`. */
const leap = (s, a, b, h) => (s <= a || s >= b ? 0 : h * sin(((s - a) / (b - a)) * PI) ** 0.8);

/** The wings past the shoulder (src/entities/dragonWing.js): above 0 stretched and bent up by the air, below 0 closing. */
/** A dragon up on his hind legs: `lean` about his hips, which stay where they are, `hz` units behind the middle of him, and `y` more. */
const rear = (add, shift, body, lean, hz, y) => {
  add(body, 'x', lean);
  shift(body, 'y', (5.8 * (1 - cos(lean)) - hz * sin(lean) + y) * 0.05);
  shift(body, 'z', (hz * cos(lean) - hz - 5.8 * sin(lean)) * 0.05);
};
const flex = (add, joints, side, by) => joints.forEach((g, j) => add(g, 'z', side * by * (j ? 1 : 0.7)));

export const BODY = {
  ...(WYRM.body && { sunwyrm: WYRM.body }),
  ...(LORD.body && { undyinglord: LORD.body }),
  darkprince: ({ s, k, root }) => {
    // Twice round in the time the five cuts take.
    root.spin -= TAU * 2 * k([-0.06, 0], [0.8, 1, 'lin'], [3, 1]);
  },
  cyclopsking: ({ s, k, root }) => {
    // The last blow is struck with both feet off the floor.
    root.y += leap(s, 0.98, 1.3, 0.34);
  },
  magmalord: ({ s, add, p }) => {
    const shake = s > -0.7 && s < 0 ? (s + 0.7) * 0.06 * sin(s * 95) : 0;
    add(p.body, 'z', shake);
  },
  pittyrant: ({ s, k, add, root, p }) => {
    root.y += leap(s, 0.02, 0.86, 1.7);
    const open = k([-1, 0], [-0.4, 0.55], [-0.02, 0.8], [0.1, 1], [0.6, 1], [0.8, 0.45, 'in'], [1.2, 0.8], [2, 0]);
    const beat = s > -0.1 && s < 0.6 ? sin((s + 0.1) * 26) * 0.55 : 0;
    for (const w of p.wings) {
      add(w.arm, 'y', -w.side * open * 0.8);
      add(w.arm, 'z', w.side * (open * 0.25 + beat));
      add(w.hand, 'z', w.side * (open * 0.95 + beat * 0.7));
    }
  },
  // Down on her haunches with her tail twitching, up off the ground with all four feet flung out, and flat on her belly.
  giantbudgedragon: ({ s, k, add, shift, root, p }) => {
    root.y += k([0.02, 0], [0.42, 2.1, 'out'], [0.8, -0.4, 'in'], [0.93, -0.26, 'out'], [1.06, -0.4, 'in'], [1.42, -0.4], [1.95, 0]);
    const lean = k([-1.1, 0], [-0.45, 0.12], [-0.06, 0.14], [0.06, 0.05], [0.24, -0.5, 'out'], [0.5, -0.08], [0.8, 0.02], [1.42, 0], [1.95, 0]);
    rear(add, shift, p.bodyG, lean, 11, k([-1.1, 0], [-0.45, -2.4], [-0.06, -2.9], [0.1, 0.6, 'out'], [0.4, 0]));
    const wiggle = k([-0.9, 0], [-0.6, 1], [-0.06, 1], [0, 0]) * sin(s * 21);
    add(p.bodyG, 'y', wiggle * 0.05);
    add(p.splay, 'x', k([0.02, 0], [0.16, 1, 'out'], [1.4, 1], [1.8, 0]));
    // Wings back for the spring, one great beat, spread to fall on, and flat on the floor after.
    const wing = k([-1.1, 0], [-0.4, 0.34], [-0.04, 0.42], [0.14, -0.95, 'in'], [0.36, 0.5], [0.72, 0.62], [0.84, -0.9, 'in'], [1.42, -0.96], [1.95, 0]);
    p.wings.forEach((w, i) => add(w, 'z', (i ? 1 : -1) * wing));
    const tips = k([-1.1, 0], [-0.3, -0.18], [0.08, 0.5], [0.3, -0.4], [0.72, 0.42], [0.86, -0.3, 'in'], [1.42, -0.3], [1.95, 0]);
    p.wingJoints.forEach((w, i) => flex(add, w, i ? 1 : -1, tips));
    const coil = k([-1.1, 0], [-0.4, 0.8], [-0.04, 0.9], [0.14, -0.5, 'out'], [0.6, 0.35], [0.8, 0.6], [0.95, 0.1, 'in'], [1.42, 0.16], [1.95, 0]);
    COIL.forEach((c, i) => add(p.necks[i], 'x', c * coil));
    add(p.head, 'x', -(lean + 0.41 * coil) * 0.92 + k([-1.1, 0], [-0.4, 0.1], [0.12, -0.34, 'out'], [0.6, 0.12], [0.8, 0.2], [0.9, -0.2, 'in'], [1.42, -0.1], [1.9, 0]));
    add(p.jaw, 'x', k([-0.4, 0], [0.1, 0.6], [0.72, 0.62], [0.84, 0.05, 'in'], [1.05, 0.42], [1.8, 0]));
    p.tail.forEach((g, i) => {
      add(g, 'x', k([-1.1, 0], [-0.4, 0.13], [-0.05, 0.14], [0.14, 0.2, 'out'], [0.34, -0.04], [0.66, 0.12], [0.86, 0.045, 'in'], [1.42, 0.05], [1.9, 0]) * (i < 5 ? 1 : 0.4));
      add(g, 'y', wiggle * -0.05 * (1 + i * 0.25));
    });
  },
  // Rears with its wings up, stamps the crystals out of the ground, then snaps its jaws shut and they break.
  darksycledragon: ({ s, k, add, shift, p }) => {
    // Up from the hips, which stay where they are, and the hind feet with them (src/entities/dragonMoves.js).
    const lean = k([-1.2, 0], [-0.4, -0.6], [-0.1, -0.64], [0.05, 0.14, 'in'], [0.4, 0.02], [0.9, -0.16], [1.05, 0.12, 'in'], [1.6, 0]);
    rear(add, shift, p.bodyG, lean, 12, k([-0.1, 0], [0.05, -2.6, 'in'], [0.5, 0], [0.9, 0], [1.05, -1.6, 'in'], [1.6, 0]));
    add(p.reared, 'x', k([-1.2, 0], [-0.4, 1], [-0.1, 1], [0.03, 0, 'in']));
    const wing = k([-1.2, 0], [-0.35, 0.42], [-0.08, 0.5], [0.08, -0.95, 'in'], [0.5, -0.1], [0.92, 0.35], [1.08, -0.7, 'in'], [1.7, 0]);
    p.wings.forEach((w, i) => add(w, 'z', (i ? 1 : -1) * wing));
    const tips = k([-1.2, 0], [-0.35, -0.2], [-0.06, -0.25], [0.04, 0.5], [0.2, -0.2], [0.5, 0], [0.92, -0.15], [1.05, 0.4], [1.2, -0.15], [1.7, 0]);
    p.wingJoints.forEach((w, i) => flex(add, w, i ? 1 : -1, tips));
    // The neck folds back on itself and is thrown out, and the head keeps its eyes on whoever is in the cage.
    const coil = k([-1.2, 0], [-0.35, 0.6], [0.05, -0.5, 'in'], [0.35, 0.4], [0.9, 0.95], [1.05, -0.8, 'in'], [1.7, 0]);
    COIL.forEach((c, i) => add(p.necks[i], 'x', c * coil));
    add(p.head, 'x', -(lean + 0.41 * coil) * 0.92 + k([-1.2, 0], [-0.35, -0.25], [0.05, 0.1, 'in'], [0.35, -0.2], [0.9, -0.35], [1.05, 0.12, 'in'], [1.7, 0]));
    add(p.jaw, 'x', k([0, 0], [0.35, 0.5], [0.93, 0.68], [1.05, 0, 'in']));
    p.tail.forEach((g, i) => add(g, 'x', k([-1.2, 0], [-0.3, 0.19], [0.06, 0.02, 'in'], [1.6, 0]) * (i < 5 ? 1 : 0.4)));
  },
  // Stands up like the mountain he is, comes down with all of it, and roars as each vent opens.
  volcanum: ({ s, k, add, shift, p }) => {
    const lean = k([-1.2, 0], [-0.4, -0.74], [-0.1, -0.8], [0.05, 0.16, 'in'], [0.4, -0.06], [1.2, -0.05], [1.7, 0]);
    rear(add, shift, p.bodyG, lean, 12.6, k([-1.2, 0], [-0.4, 1], [-0.1, 1.2], [0.05, -3.8, 'in'], [0.45, 0], [1.6, 0]));
    add(p.reared, 'x', k([-1.2, 0], [-0.4, 1], [-0.1, 1], [0.03, 0, 'in']));
    const wing = k([-1.2, 0], [-0.35, 0.36], [-0.08, 0.42], [0.08, -1, 'in'], [0.45, 0.2], [1.2, 0.26], [1.8, 0]);
    p.wings.forEach((w, i) => add(w, 'z', (i ? 1 : -1) * wing));
    const tips = k([-1.2, 0], [-0.35, -0.15], [-0.06, -0.2], [0.04, 0.5], [0.2, -0.25], [0.5, 0.05], [1.2, 0.08], [1.8, 0]);
    p.wingJoints.forEach((w, i) => flex(add, w, i ? 1 : -1, tips));
    const roar = k([0.12, 0], [0.4, 1], [1.2, 1], [1.7, 0]);
    const coil = k([-1.2, 0], [-0.35, 0.55], [0.05, -0.45, 'in'], [0.4, 0.7], [1.2, 0.6], [1.8, 0]);
    COIL.forEach((c, i) => add(p.necks[i], 'x', c * coil));
    add(p.head, 'x', -(lean + 0.41 * coil) * 0.92 + k([-1.2, 0], [-0.35, -0.24], [0.06, 0.12, 'in'], [0.4, -0.46], [1.2, -0.4], [1.8, 0]) + sin(s * 50) * 0.018 * roar);
    add(p.jaw, 'x', k([-1.2, 0], [-0.35, 0.4], [0.06, 0.12], [0.38, 0.72], [1.2, 0.66], [1.6, 0]));
    p.tail.forEach((g, i) => add(g, 'x', k([-1.2, 0], [-0.36, 0.3], [-0.1, 0.31], [0.06, 0.02, 'in'], [1.6, 0]) * (i < 5 ? 1 : 0.4)));
  },
  // Both fists over his crown, and the axe with them; into the floor; and he leans on them while the ice runs.
  yetiking: ({ s, k, add, root, p }) => {
    const up = k([-1.25, 0], [-0.55, 1], [-0.12, 1.08], [0, 0, 'in']);
    const down = k([-0.12, 0], [0, 1, 'in'], [0.8, 1], [1.7, 0]);
    for (const [arm, elbow, side] of [[p.armL, p.elbowL, -1], [p.armR, p.elbowR, 1]]) {
      add(arm, 'x', -2.75 * up - 1.3 * down);
      add(arm, 'z', -side * 0.32 * (up + down * 0.8));
      add(elbow, 'x', 0.1 * up + 0.3 * down);
    }
    add(p.body, 'x', -0.55 * up + 0.62 * down);
    add(p.head, 'x', -0.35 * up - 0.42 * down);
    add(p.jaw, 'x', 0.3 * up + k([0, 0], [0.12, 0.8], [0.8, 0.7], [1.5, 0]));
    add(p.legL, 'x', -0.5 * down - 0.05 * up);
    add(p.legR, 'x', 0.3 * down);
    add(p.kneeL, 'x', 0.75 * down);
    add(p.kneeR, 'x', 0.5 * down);
    root.y += leap(s, -0.3, 0, 0.55) - 0.2 * down;
    add(p.body, 'z', down * sin(s * 60) * 0.012);
  },
  // Under; then the whole length of him out of the water, over, and down on his chest.
  grandiose: ({ s, k, add, root, p }) => {
    root.y += k([-1.35, 0], [-1, 0.35], [-0.45, -3.4], [0.08, -4, 'lin'], [0.42, 2.7, 'out'], [0.75, -0.2, 'in'], [0.95, -0.9, 'out'], [1.8, 0]);
    root.x += k([-1.35, 0], [-1, -0.22], [-0.6, 0.42], [-0.1, 0], [0.1, -0.85], [0.4, -0.45], [0.75, 0.24, 'in'], [1.3, 0]);
    const arch = k([-0.1, 0], [0.2, 1], [0.5, 0.4], [0.75, -0.5, 'in'], [1.4, 0]);
    p.segs.forEach((g, i) => i && i < 6 && add(g, 'x', 0.1 * arch));
    add(p.neck, 'x', k([-0.1, 0], [0.15, -0.35], [0.5, -0.1], [0.75, 0.45, 'in'], [1.5, 0]));
    add(p.jaw, 'x', k([-0.05, 0], [0.18, 0.95], [0.66, 0.85], [0.78, 0.05, 'in']));
    const spread = k([-0.1, 0], [0.2, 0.9], [0.6, 0.6], [0.8, -0.3, 'in'], [1.5, 0]);
    // They beat down as he leaps and up as he falls, and the tips come after.
    const tips = k([-0.1, 0], [0.1, 0.45], [0.3, 0.1], [0.6, 0.05], [0.74, -0.4], [0.95, 0.15], [1.5, 0]);
    p.wings.forEach(([l, r], i) => {
      add(l, 'z', -spread);
      add(r, 'z', spread);
      flex(add, p.wingJoints[i][0], 1, tips);
      flex(add, p.wingJoints[i][1], -1, tips);
    });
  },
  // Over on his flank, jaws working, and round and round down the length of the basin.
  sobekar: ({ s, k, add, root, p }) => {
    const down = k([-1.1, 0], [-0.35, 0.55], [0, 0.7], [0.14, 1], [0.86, 1], [1.12, 0.45], [1.7, 0]);
    const turn = TAU * 2 * k([0.02, 0], [0.88, 1, 'lin'], [9, 1]);
    // He turns about the middle of himself, not about his feet.
    const mid = 1.55;
    root.z += turn;
    root.side += mid * sin(turn);
    root.y += mid * (1 - cos(turn)) - 0.95 * down;
    root.x += 0.3 * down;
    add(p.neck[0], 'x', 0.15 * down);
    add(p.head, 'x', -0.42 * down);
    add(p.jaw, 'x', k([-1.1, 0], [-0.4, 0.55], [0.05, 0.95], [0.86, 0.35 + 0.25 * sin(s * 30)], [1.3, 0]));
    for (const a of p.arms) add(a.up, 'x', 0.8 * down);
    p.legs.forEach((l, i) => {
      add(l.up, 'x', (0.75 + (s > 0 && s < 0.9 ? sin(s * 20 + i * PI) * 0.35 : 0)) * k([-0.05, 0], [0.14, 1], [0.8, 1], [1.05, 0]));
      add(l.shin, 'x', -0.4 * k([-0.05, 0], [0.14, 1], [0.8, 1], [1.05, 0]));
    });
    p.tail.forEach((g, i) => add(g, 'y', s > 0 && s < 1 ? sin(s * 17 - i * 0.8) * 0.13 * (1 + i * 0.25) : 0));
  },
  // She sits up and opens her wings to the sun; each half of the wheel falls as they beat.
  greatsphinx: ({ s, k, add, root, p }) => {
    const up = k([-1.35, 0], [-0.5, 1], [-0.08, 1.08], [0.04, 0.25, 'in'], [0.5, 0.9], [0.76, 1], [0.88, 0.2, 'in'], [1.5, 0]);
    root.x -= 0.2 * up;
    root.y += 0.25 * up;
    const open = k([-1.35, 0], [-0.6, 1], [1.1, 1], [1.9, 0]);
    const beat = k([-1.35, 0], [-0.4, 0.6], [-0.06, 0.75], [0.07, -0.35, 'in'], [0.5, 0.6], [0.78, 0.75], [0.92, -0.35, 'in'], [1.5, 0]);
    for (const w of p.wings) {
      add(w.arm, 'y', -w.side * 1.2 * open);
      add(w.arm, 'z', w.side * beat);
      add(w.hand, 'z', w.side * (1.5 * open + beat * 0.7));
    }
    add(p.neck, 'x', -0.25 * up);
    add(p.head, 'x', -0.12 * up);
  },
  // Every spine on end; shaking; then one great buck, and they fly.
  varkarn: ({ s, k, add, root, p }) => {
    const brace = k([-1.1, 0], [-0.4, 1], [-0.08, 1], [0.06, 0, 'in']);
    const shake = k([-0.8, 0], [-0.3, 1], [0, 1], [0.12, 0]);
    root.y -= 0.16 * brace;
    root.x += k([-1.1, 0], [-0.3, 0.13], [-0.05, 0.15], [0.12, -0.34, 'out'], [0.4, 0.04, 'in'], [0.8, 0]);
    root.y += k([-0.05, 0], [0.14, 0.55, 'out'], [0.38, -0.08, 'in'], [0.8, 0]);
    add(p.body, 'z', shake * sin(s * 62) * 0.075);
    add(p.head, 'x', 0.4 * brace + k([0, 0], [0.16, -0.55, 'out'], [0.6, -0.3], [1.3, 0]));
    p.trunk.forEach((g, i) => {
      add(g, 'x', 0.14 * brace - 0.4 * k([0, 0], [0.2 + i * 0.02, 1, 'out'], [0.9, 0.7], [1.5, 0]));
      add(g, 'z', shake * sin(s * 40 - i) * 0.12);
    });
    p.legs.forEach((L) => {
      add(L.u, 'x', L.row === 0 ? -0.5 * k([-0.03, 0], [0.14, 1, 'out'], [0.38, 0, 'in']) : 0);
      add(L.l, 'x', L.row === 0 ? 0.8 * k([-0.03, 0], [0.14, 1, 'out'], [0.38, 0, 'in']) : 0);
    });
  },
  // It rears and calls them; it lands, and tosses its crown at each lane as its stag goes by.
  morrowgaunt: ({ s, k, add, root, p }) => {
    const rear = k([-1.2, 0], [-0.4, 1], [-0.12, 1.05], [0.05, 0, 'in']);
    root.x -= 0.46 * rear;
    root.y += 0.62 * rear;
    p.legs.forEach((L) => {
      add(L.u, 'x', L.front ? (-0.85 + sin(s * 9 + L.side) * 0.14) * rear : 0.44 * rear);
      add(L.l, 'x', L.front ? 1.3 * rear : -0.25 * rear);
    });
    let toss = 0;
    let way = 0;
    [0, 1, -1].forEach((side, i) => {
      const at = 0.2 + i * 0.38;
      const u = Math.min(1, max(0, (s - at + 0.14) / 0.36));
      const t = sin(u * PI);
      toss += t;
      way += t * side;
    });
    add(p.neck, 'x', -0.5 * rear + 0.5 * toss);
    add(p.head, 'x', -0.35 * rear + 0.3 * toss);
    add(p.head, 'y', way * 0.4);
    add(p.neck, 'y', way * 0.25);
    add(p.jaw, 'x', k([-1, 0], [-0.4, 0.6], [0, 0.6], [0.1, 0.2], [1.2, 0]));
  },
  // The bell swings right over; both claws come down for the near ring, and again for the far one.
  bellwarden: ({ s, k, add, root, p }) => {
    const up = k([-1.2, 0], [-0.45, 1], [-0.12, 1.06], [0, -0.3, 'in'], [0.2, -0.2], [0.42, 1], [0.48, 1.05], [0.6, -0.35, 'in'], [0.95, -0.3], [1.5, 0]);
    p.claws.forEach((c, i) => {
      add(c.a, 'x', -1.05 * up);
      add(c.a, 'y', (i ? 1 : -1) * 0.25 * up);
      add(c.h, 'x', -0.4 * up);
      add(c.f, 'x', -0.5 * max(0, up));
    });
    add(p.body, 'x', -0.16 * up);
    add(p.shell, 'x', -0.08 * up);
    root.y += 0.12 * max(0, up) - 0.1 * max(0, -up);
    add(p.bell, 'x', k([-1.2, 0], [-0.7, 0.7], [-0.35, -0.9], [0, 1.15], [0.3, -1], [0.6, 1.1], [0.95, -0.7], [1.3, 0.4], [1.7, 0]));
    add(p.head, 'x', -0.2 * up);
  },
  // Wings wide, both scythes behind her; the right crosses, and then the left.
  velthra: ({ s, k, add, root, p }) => {
    const [A, B] = p.arms;
    const wind = k([-1, 0], [-0.4, 1], [-0.1, 1]);
    const cut = [k([-0.1, 0], [0.03, 1, 'in'], [0.3, 1], [0.8, 0]), k([0.28, 0], [0.42, 1, 'in'], [0.75, 1], [1.2, 0])];
    [[A, cut[0], k([-0.1, 1], [0.03, 0, 'in'])], [B, cut[1], k([0.28, 1], [0.42, 0, 'in'])]].forEach(([arm, c, held]) => {
      const h = wind * (s < 0.5 ? held : 0);
      add(arm.a, 'x', -1.15 * h + 0.3 * c);
      add(arm.a, 'z', arm.side * (0.85 * h - 0.55 * c));
      add(arm.b, 'x', -0.35 * h + 0.15 * c);
      add(arm.c, 'x', -1.5 * h - 0.15 * c);
    });
    add(p.chest, 'x', k([-1, 0], [-0.4, -0.3], [-0.1, -0.32], [0.03, 0.2, 'in'], [0.28, 0.05], [0.42, 0.26, 'in'], [1.2, 0]));
    add(p.chest, 'y', A.side * k([-1, 0], [-0.3, 0.3], [0.04, -0.4, 'in'], [0.26, -0.35], [0.43, 0.45, 'in'], [0.7, 0.4], [1.2, 0]));
    add(p.head, 'x', k([-1, 0], [-0.4, 0.2], [0.03, -0.15], [1.2, 0]));
    const wing = k([-1, 0], [-0.4, 1], [0.6, 0.9], [1.2, 0]);
    for (const W of p.wings) {
      add(W.g, 'z', W.side * (0.9 + sin(s * 55) * 0.07) * wing);
      add(W.g, 'y', -W.side * 0.85 * wing);
      add(W.g, 'x', -0.35 * wing);
    }
    root.y += k([-1, 0], [-0.3, 0.18], [0.03, -0.06, 'in'], [0.27, 0.05], [0.42, -0.08, 'in'], [1, 0]);
    root.x += k([-0.1, 0], [0.04, 0.12, 'in'], [0.28, 0.02], [0.43, 0.14, 'in'], [1, 0]);
  },
  // Up on its haunches with both wings over its back; one sweep of them for the volley.
  skyrend: ({ s, k, add, root, p }) => {
    const open = k([-1.05, 0], [-0.5, 1], [0.85, 1], [1.5, 0]);
    const flap = k([-1.05, 0], [-0.4, 1.05], [-0.08, 1.2], [0.1, -0.35, 'in'], [0.3, 0.75], [0.42, 0.8], [0.55, -0.25, 'in'], [1.4, 0]);
    const sweep = k([-0.5, 0], [-0.1, -0.3], [0.1, 0.75, 'in'], [0.4, 0], [0.55, 0.5, 'in'], [1.2, 0]);
    for (const W of p.wings) {
      add(W.a, 'x', 1.72 * open);
      add(W.a, 'y', -W.side * (1.38 * open + sweep));
      add(W.a, 'z', W.side * flap);
      add(W.b, 'y', -W.side * 0.28 * open);
      add(W.b, 'z', W.side * flap * 0.35);
      add(W.c, 'y', W.side * 0.22 * open);
    }
    const rear = k([-1.05, 0], [-0.4, 0.42], [-0.06, 0.46], [0.12, 0.12, 'in'], [0.4, 0.2], [0.6, 0, 'in']);
    root.x -= 0.95 * rear;
    root.y += 1.7 * rear;
    p.fore.forEach((L, i) => {
      add(L.u, 'x', -1.5 * rear);
      add(L.l, 'x', 1.7 * rear);
    });
    p.hind.forEach((L) => add(L.u, 'x', 1.0 * rear));
    add(p.neck, 'x', k([-1.05, 0], [-0.4, -0.05], [0.1, 0.35, 'in'], [1, 0]));
    add(p.head, 'x', k([-1.05, 0], [-0.4, -0.25], [0.1, 0.1, 'in'], [1, 0]));
    add(p.jaw, 'x', k([-0.7, 0], [-0.2, 0.5], [0.6, 0.45], [1, 0]));
  },
  // One neck after another draws back and is thrown out behind its breath.
  quagmaw: ({ s, k, add, root, p }) => {
    const turn = { eel: 0, toad: 1, gator: 2 };
    for (const n of p.necks) {
      const at = turn[n.kind] * 0.45;
      const back = k([-1.15, 0], [-0.45, 1], [Math.max(-0.1, at - 0.14), 1.1], [at + 0.02, 0, 'in']);
      const out = k([at - 0.1, 0], [at + 0.04, 1, 'in'], [at + 0.5, 1], [at + 0.95, 0]);
      n.segs.forEach((g, j) => {
        add(g, 'x', -0.17 * back + 0.13 * out + out * sin(s * 40 + j) * 0.01);
        add(g, 'y', (j === 0 ? 0.3 : 0.05) * out * [1, -1, 0][turn[n.kind]] * -1);
      });
      add(n.head, 'x', 0.1 * back - 0.08 * out);
      add(n.jaw, 'x', 0.3 * back + 0.75 * out);
    }
    add(p.body, 'x', k([-1.15, 0], [-0.4, -0.07], [0.05, 0.06, 'in'], [1.3, 0.05], [1.7, 0]));
    root.y += k([-1.15, 0], [-0.4, 0.08], [0.05, -0.08], [1.7, 0]);
  },
  // The scythe goes back behind him; he spins with the throw; and turns after it, one hand out, till it is his again.
  grimthresh: ({ s, k, add, root, p }) => {
    const coil = k([-1.2, 0], [-0.4, 1], [-0.12, 1.05], [0.02, 0, 'in']);
    add(p.body, 'y', k([-1.2, 0], [-0.4, -0.75], [-0.12, -0.8], [0.12, 1.5, 'in'], [1.4, TAU], [9, TAU]));
    root.y -= 0.35 * coil + 0.12 * k([0, 0], [0.2, 1], [1.3, 1], [1.7, 0]);
    add(p.chest, 'x', 0.1 * coil + 0.12 * k([0, 0], [0.12, 1], [1.4, 0]));
    p.arms.forEach((A) => {
      const right = A === p.arms[1];
      add(A.a, 'x', right ? 0.4 * coil - 1.45 * k([-0.05, 0], [0.1, 1, 'in'], [1.45, 1], [1.8, 0]) : -0.4 * coil - 0.5 * k([0, 0], [0.15, 1], [1.4, 1], [1.8, 0]));
      add(A.a, 'z', A.side * (0.55 * coil + (right ? 0.15 : 0.9) * k([0, 0], [0.15, 1], [1.4, 1], [1.8, 0])));
    });
    add(p.scythe, 'z', 2.1 * coil);
    p.legs.forEach((L) => {
      add(L.u, 'x', -0.35 * coil);
      add(L.l, 'x', 0.6 * coil);
    });
    add(p.head, 'z', -0.1 * coil);
  },
};
