import { Vector3 } from 'three';
import { lerp, ramp, soon } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { buildMan, drift, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { letFall } from '../letFall.js';
import { CHARGE, PICK, SAP_BONES, SAP_U, sapperForm } from '../sapperForm.js';
import { HEAD } from '../squibPaint.js';

/**
 * How a Squibworks Sapper goes about it (his body is src/entities/grand/sapperForm.js). He is quick, and bent over, and never still: he goes from
 * one foot to the other with the charge held out as far from him as his arm is long. The pick goes across you; or he is up off the floor with it
 * over his bowl, and down; or you have the lit end in your face. Left alone he blows on the fuse to keep it in, knocks on his bowl with the pick
 * to hear it ring, and finds out how much fuse there is left. Struck down, he lets go of it, and it goes out with him, and not before it has
 * thought about it.
 */
const { max, min, PI, sin } = Math;
const U = SAP_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: 0.24, twist: -0.06, turn: -0.04, crouch: 0.05, rx: -0.45, ry: 0, rz: 0.34, re: -1.5, rb: -1.95, ra: 0.5, rr: 0, lx: -0.62, ly: 0.1, lz: 0.62, le: -0.75, sy: -0.2, sp: 0.1, sr: 0.34, x0: -0.05, z0: 0.06, x1: 0.05, z1: -0.05, hx: 0.06, jaw: 0.04 });
const UP = stance({ lean: 0.4, twist: 0.4, turn: 0.2, crouch: 0.12, rx: -0.55, ry: 0, rz: 0.75, re: -1.5, rb: -1.25, ra: 0.35, rr: 0, lx: -1.0, ly: 0.1, lz: 0.55, le: -0.7, sy: -0.1, sp: 0.35, sr: 0.3, x0: -0.07, z0: 0.18, x1: 0.08, z1: -0.16, hx: 0.06, jaw: 0.12 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** Three breaths on the end of it. */
const tends = within(0.08, 0.22, 0.8, 0.94);
const puffs = (u) => max(0, sin((u - 0.24) * PI * 2 * 5.6)) * ramp(0.24, 0.27, u) * (1 - ramp(0.72, 0.76, u));
/** And on the bowl, with the flat of the pick: one, two; and he hears it out. */
const rings = within(0.08, 0.2, 0.52, 0.64);
export const KNOCKS = [0.3, 0.42];
const knock = (u) => KNOCKS.reduce((k, a) => max(k, ramp(a - 0.05, a, u) * (1 - ramp(a, a + 0.04, u))), 0);
const hears = (u) => ramp(KNOCKS[0], KNOCKS[0] + 0.02, u) * (1 - ramp(0.62, 0.86, u));
/** There is not very much of it left. */
const finds = within(0.1, 0.22, 0.8, 0.95);

export const SAPPER_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.62, crouch: 0.08, rx: -0.3, rz: 0.5, re: -1.7, rb: -1.6, lx: -0.3, lz: 1.1, le: -0.5, sp: -0.3, sr: 0.75, hx: 0 },
  habits: [
    ({ into: u }) => { const [k, b] = [tends(u), puffs(u)]; return { ...blend(k, CALM, { lx: -1.05, ly: 0.5, lz: -0.1, le: -1.35, sp: 0.35, sy: 0, sr: -0.2, twist: -0.1, hx: 0.16, hy: -0.16 }), lean: 0.24 + 0.14 * b * k, jaw: 0.3 * b * k }; },
    ({ into: u }) => { const [k, b, h] = [rings(u), knock(u), hears(u)]; return { ...blend(k, CALM, { rx: -2.45, rz: 1.11, re: -1.89 + 0.35 * (1 - b), ra: -0.57, rb: -0.82 - 0.8 * (1 - b), rr: -0.35, ry: 0.07, lean: 0.1, twist: -0.1 }), hz: 0.1 * h * sin(u * 190) - 0.16 * b * k, hx: 0.06 + 0.16 * b * k, jaw: 0.34 * h }; },
    ({ into: u }) => { const k = finds(u); const fright = ramp(0.42, 0.48, u) * k; return { ...blend(k, CALM, blend(fright, { lx: -1.1, ly: 0.35, lz: 0.1, le: -1.3, sp: 0.2, sr: 0, hx: 0.1, hy: -0.2, hz: -0.25, lean: 0.16, roll: 0 }, { lx: -1.25, ly: 0, lz: 1.15, le: -0.05, sp: -0.05, sr: 0.7, hx: 0.05, hy: 0.55, hz: 0.1, lean: -0.05, roll: 0.3 })), jaw: 0.5 * fright, crouch: 0.05 + 0.06 * fright, side: 0.012 * fright * sin(u * 210) }; },
  ],
  blows: {
    // From behind his shoulder and right across, and very nearly after it.
    side: [
      stance({ lean: 0.24, twist: 1.0, turn: 0.46, crouch: 0.16, rx: -0.5, rz: 1.35, re: -1.3, rb: -0.5, ra: 1.5, rr: 1.35, lx: -1.15, lz: 0.5, le: -0.5, sp: 0.1, sr: 0.3, z0: 0.24, z1: -0.24, hx: 0 }, UP),
      stance({ lean: 0.5, tip: 0.1, twist: -0.95, turn: -0.42, crouch: 0.2, fwd: 0.06, rx: -1.2, rz: -0.2, re: -0.3, rb: 0.1, ra: -0.8, rr: 1.45, lx: 0.35, lz: 1.1, le: -0.4, sp: -0.6, sr: 0.9, z0: 0.06, z1: 0.26, hx: 0, jaw: 0.4 }, UP), { swing: 0.18, late: 0.05, past: 0.14, hold: 0.24, back: 0.44 },
    ],
    // You have it in your face, with all of his arm behind it, and he looks the other way.
    lunge: [
      stance({ lean: 0.1, twist: -0.75, turn: -0.3, crouch: 0.18, fwd: -0.12, rx: -0.8, rz: 0.8, re: -1.2, rb: -1.2, ra: 0.4, lx: 0.1, lz: 0.5, le: -1.9, sp: -0.15, sr: 0.3, z0: -0.2, z1: 0.24, hx: 0.05, hy: 0.3 }, UP),
      stance({ lean: 0.58, tip: 0.2, twist: 0.8, turn: 0.4, crouch: 0.26, fwd: 0.2, rx: 0.3, rz: 1.1, re: -1.0, rb: -0.9, ra: 0.9, lx: -1.55, lz: 0.02, le: -0.06, sp: 1.15, sr: 0, z0: 0.56, z1: -0.46, hx: 0.05, hy: 0.85, hz: 0.2, jaw: 0.5 }, UP), { swing: 0.13, late: 0.01, past: 0.05, hold: 0.28, back: 0.46 },
    ],
    // Up off the floor, and down with the point first.
    overhead: [
      stance({ lean: -0.1, twist: 0.3, turn: 0.12, crouch: 0.02, rx: -2.55, rz: 0.3, re: -0.9, rb: -2.3, ra: 0, lx: -1.7, lz: 0.9, le: -0.3, sp: -0.3, sr: 0.7, z0: 0.14, z1: -0.16, hx: 0.1 }, UP),
      stance({ lean: 0.85, tip: 0.26, twist: -0.2, turn: -0.1, crouch: 0.28, rx: -1.05, rz: 0, re: -0.2, rb: 0.72, ra: 0, lx: 0.5, lz: 1.2, le: -0.3, sp: -0.7, sr: 0.9, z0: 0.3, z1: -0.3, hx: -0.1, jaw: 0.5 }, UP), { swing: 0.17, late: 0, past: 0.05, hold: 0.32, back: 0.48 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.36, turn: 0.14, crouch: 0.1, rx: -0.6, rz: 1.1, re: -0.8, rb: -0.9, ra: 0.7, lx: -1.1, lz: 1.1, le: -0.5, sp: -0.3, sr: 0.7, z0: 0.14, z1: -0.28, hx: -0.2, hz: 0.24, jaw: 0.5 }, CALM),
  beat: { breaths: 1.9, every: 5, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    const { parts: p } = m.model;
    const t = clock(m);
    const [fb] = drift(m, C, t);
    if (blow === 'overhead' && s != null) leap(m, 0.62 * ramp(-0.34, -0.16, s) * (1 - ramp(-0.12, 0.01, s) ** 2), { tuck: 0.24 });
    // From the one foot to the other, and his ears go the opposite way; and down when it is going to be loud.
    const hop = sin(t * 5.2) * (1 - C.pace) * (s == null ? 1 : 0.2);
    p.body.rotation.z += 0.035 * hop;
    p.head.rotation.z -= 0.05 * hop;
    const ring = C.into != null && m.fighting?.one === SAPPER_KIND.habits[1] ? hears(C.into) * (m.fighting.habit || 0) : 0;
    const flat = blow === 'lunge' && s != null ? ramp(-wind * 0.6, -0.1, s) * (1 - ramp(0.2, 0.5, s)) : 0;
    const E = (m.earsDown ||= { k: 0 });
    E.k = lerp(E.k, flat, soon(dt, 16));
    for (const [o, k] of [[p.earL, -1], [p.earR, 1]]) {
      o.rotation.z += k * (-0.05 * hop * k + 0.08 * fb - 0.5 * E.k + 0.16 * ring * sin(t * 44));
      o.rotation.y += k * 0.5 * E.k;
    }
    burns(m, dt, t, s, blow);
  },
  fall: { way: 1, flat: 0.24, knees: 0.4, down: 0.86, gone: 2.2, drop: { from: 0.2, to: [0.9, 0.5], turn: 1.1, over: PI / 2 } },
  fallen: (m, dt, u) => ends(m, dt, u),
};

const _v = new Vector3();
const SPARKS = [0xfffbe8, 0xffe08a, 0xff9a30, 0xffd84a];
const smoke = (g, v, n, size) => { for (let i = 0; i < n; i++) g?.vfx?.puff?.(v.x, v.y + 0.1, v.z, 0.5 * sin(i * 2.4), 0.8 + 0.15 * (i % 3), 0.5 * sin(i * 2.4 + 1.6), 0xa8a098, size, 1, { grow: 2.2, alpha: 0.42 }); };
const wick = (m) => m.model.parts.shield.localToWorld(_v.set(CHARGE.lit[0] * U, CHARGE.lit[1] * U, CHARGE.lit[2] * U));
function spits(m, rate, on = true, by = 1) {
  const g = m.game;
  for (const { R } of monsterEvents(m, 'fuse', rate, on)) { wick(m); g?.fx?.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 2.4 * by, (0.6 + 1.8 * R()) * by, (R() - 0.5) * 2.4 * by, SPARKS[(R() * 4) | 0], 0.03 + 0.03 * R(), 0.3 + 0.2 * R(), 5); }
}
/** It is always lit: a star on the end of the fuse, that turns, and is never the same size. */
function burns(m, dt, t, s, blow) {
  const { fizz } = m.model.parts;
  const hot = blow === 'lunge' && s != null ? ramp(-0.5, -0.05, s) * (1 - ramp(0.1, 0.5, s)) : 0;
  const own = m.fighting?.one === SAPPER_KIND.habits[0] ? m.fighting.habit || 0 : 0;
  fizz.visible = true;
  fizz.scale.setScalar((0.8 + 0.16 * sin(t * 31) + 0.14 * sin(t * 47 + 1)) * (1 + 1.1 * hot + 0.4 * own));
  fizz.rotation.set(t * 7, t * 11, 0);
  spits(m, 16 + 26 * hot + 10 * own, true, 1 + hot);
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  const g = m.game;
  if (blow === 'lunge') {
    wick(m);
    g?.fx?.burst?.(_v.x, _v.y, _v.z, SPARKS, 22, 4.4, 0.08, 0.45);
    g?.vfx?.flash?.(_v.x, _v.y, _v.z, 0xffb050, 2, 0.16);
    smoke(g, _v, 4, 0.3);
  } else {
    m.model.parts.hand.localToWorld(_v.set(0, PICK.at * U, PICK.point * U));
    g?.fx?.burst?.(_v.x, max(_v.y, m.y + 0.1), _v.z, SPARKS, 9, 2.8, 0.05, 0.3);
    if (blow === 'overhead') g?.fx?.dust?.(_v.x, m.y, _v.z, 6, 1.5, 0x8c8078);
  }
}
/** The charge lands on its side, and spits, and spits; and there is a bang after all, though not much of one. */
function ends(m, dt, u) {
  const { parts: p } = m.model;
  letFall(m, 'charge', p.shield, u, { from: 0.12, long: 0.5, to: [-0.95, 0.09, 0.75], turn: [PI / 2, 0.5, 0], spins: 1, rock: 0.2 });
  const out = ramp(1.15, 1.3, u);
  p.fizz.visible = out < 1;
  p.fizz.scale.setScalar(max(0.01, (0.9 + 0.3 * sin(u * 37)) * (1 - out) * (1 + 1.2 * ramp(0.7, 1.15, u))));
  p.fizz.rotation.set(u * 7, u * 11, 0);
  spits(m, 24 + 50 * ramp(0.6, 1.15, u), u < 1.2, 1.3);
  if (u >= 1.2 && !m.popped) {
    m.popped = true;
    wick(m);
    const g = m.game;
    g?.fx?.burst?.(_v.x, _v.y + 0.1, _v.z, SPARKS, 26, 4, 0.08, 0.5);
    smoke(g, _v, 7, 0.45);
    g?.audio?.tone?.(130, 0.2, 'square', 0.05, -80);
  }
  m.model.fire.color.setScalar(min(1, 1.1 - 0.97 * ramp(0.4, 1.3, u)));
  for (const [o, k] of [[p.earL, -1], [p.earR, 1]]) o.rotation.z += (k * -0.3 - o.rotation.z) * soon(dt, 5);
}

export function buildSquibsapper() {
  const model = buildMan(sapperForm(), {
    unit: U, bones: SAP_BONES, burns: true, fists: true, kind: SAPPER_KIND, held: 'pick', shield: 'charge', second: true, skirts: 'skirts', skirtTop: -1, jaw: HEAD.jaw,
    weapon: { grip: 0.1 }, hem: { stiff: 60, damp: 6, wide: 0.16, long: { shin: 2.4 * U, room: 0.04 } }, gait: { stride: 0.86, lift: 0.14, wide: 0.05, swing: 0.34 },
    extra(p, hang) {
      for (const [k, s] of [['L', -1], ['R', 1]]) p[`ear${k}`] = hang(p.head, [s * HEAD.ear[0], HEAD.ear[1], HEAD.ear[2]], `ear${k}`);
      p.fizz = hang(p.shield, CHARGE.lit, 'fizz');
    },
  });
  model.fire.toneMapped = false;
  model.edge = [5 * U, PICK.top * U];
  return model;
}
