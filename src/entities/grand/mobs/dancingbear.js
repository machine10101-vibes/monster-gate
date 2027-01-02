import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { poseFoot } from '../../footfall.js';
import { looseChain, swingChain } from '../../looseChain.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { BEAR_BONES, BEAR_U, HEAD, LINK, PAW, TASSEL, bearForm } from '../bearForm.js';
import { letFall } from '../letFall.js';

/**
 * How a Dancing Bear goes about it (his body is src/entities/grand/bearForm.js). He is tired. He goes along with his paws hanging, and the weight of him
 * goes over from the one foot to the other. Both paws go up together, and come down; or the one of them goes across; or they go wide, and he walks
 * into you with the whole of it. Left alone he turns round on his hind feet, to music that only he hears, with his arm about nobody; holds out a paw
 * for a bun, and has a look at what is in it; and scratches where the waistcoat is tight. Struck down he lies down like a dog by a fire, and the fez rolls off.
 */
const { abs, cos, exp, max, min, PI, sin } = Math;
const U = BEAR_U;
const TAU = PI * 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: 0.1, twist: 0.02, crouch: 0.03, rx: -0.3, rz: 0.3, re: -0.55, lx: -0.24, lz: 0.3, le: -0.6, x0: -0.02, z0: 0.06, x1: 0.02, z1: -0.04, hx: 0.16, hz: 0.03 });
const UP = stance({ lean: 0.2, twist: 0.06, crouch: 0.06, rx: -0.8, rz: 0.5, re: -1.05, lx: -0.9, lz: 0.5, le: -0.95, x0: -0.06, z0: 0.14, x1: 0.06, z1: -0.12, hx: -0.02, jaw: 0.1 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** Twice round, and he knows where the beat is. */
const waltzes = within(0.1, 0.22, 0.84, 0.94);
export const turned = (u) => TAU * 2 * ramp(0.16, 0.9, u);
/** His paw out; and up to his eyes, and turned over; and there is nothing in it. */
const begs = within(0.08, 0.2, 0.5, 0.58);
const peers = within(0.5, 0.58, 0.72, 0.84);
const sighs = within(0.68, 0.78, 0.86, 0.96);
const itches = within(0.1, 0.24, 0.78, 0.92);
const WALTZ = { lean: 0.02, lx: -1.5, lz: 1.16, le: -0.5, rx: -1.15, rz: 0.5, re: -1.15, hx: -0.14, hz: 0.14, crouch: 0.01, x0: 0, z0: 0, x1: 0, z1: 0 };
const BEGS = { lean: 0.24, twist: -0.16, rx: -1.25, rz: 0.1, re: -0.3, hx: -0.06, hz: 0.22, fwd: 0.03 };
const PEERS = { lean: 0.16, twist: -0.1, rx: -1.1, rz: -0.1, re: -1.35, hx: 0.34, hz: 0.1 };
const SIGHS = { lean: 0.3, rx: -0.12, rz: 0.2, re: -0.2, lx: -0.12, lz: 0.2, le: -0.2, hx: 0.44, hz: 0, crouch: 0.06 };
const ITCH = { lean: -0.06, twist: 0.1, lx: -0.5, lz: 0.5, le: -1.55, ly: 0.55, hx: -0.2, hz: -0.2, jaw: 0.24 };

export const DANCINGBEAR_KIND = {
  calm: CALM, up: UP, plain: ['overhead', 'side', 'lunge'],
  run: { lean: 0.42, crouch: 0.08, rx: -0.5, re: -0.9, lx: -0.5, le: -0.9, hx: -0.06 },
  habits: [
    ({ into: u }) => { const k = waltzes(u); const a = turned(u) * 3; return { ...blend(k, CALM, WALTZ), roll: 0.07 * k * sin(a), side: 0.02 * k * sin(a) }; },
    ({ into: u }) => { const [b, p, s] = [begs(u), peers(u), sighs(u)]; const o = s > max(b, p) ? blend(s, CALM, SIGHS) : p > b ? blend(p, CALM, PEERS) : blend(b, CALM, BEGS); return { ...o, rx: o.rx + 0.1 * b * sin(u * 60) }; },
    ({ into: u }) => { const k = itches(u); return { ...blend(k, CALM, ITCH), le: lerp(CALM.le, -1.55, k) + 0.16 * k * sin(u * 130), crouch: 0.03 + 0.012 * k * sin(u * 130) }; },
  ],
  blows: {
    // Both of them up, as he was taught; and down.
    overhead: [
      stance({ lean: -0.24, tip: -0.06, crouch: 0, fwd: -0.08, rx: -2.75, rz: 0.24, re: -0.5, lx: -2.75, lz: 0.24, le: -0.5, x0: -0.1, z0: 0.06, x1: 0.1, z1: -0.06, hx: -0.2, jaw: 0.42 }, UP),
      stance({ lean: 0.86, tip: 0.24, crouch: 0.2, fwd: 0.1, rx: -1.32, rz: -0.06, re: -0.12, lx: -1.32, lz: -0.06, le: -0.12, x0: -0.14, z0: 0.34, x1: 0.14, z1: -0.24, hx: 0.06, jaw: 0.3 }, UP), { swing: 0.17, late: 0, past: 0.05, hold: 0.34, back: 0.5 },
    ],
    // The one, from as far back as it goes, and his shoulder after it.
    side: [
      stance({ lean: 0.1, twist: 0.95, turn: 0.4, crouch: 0.1, fwd: -0.04, rx: -1.3, rz: 1.5, re: -0.7, lx: -0.9, lz: 0.5, le: -1.1, z0: 0.24, z1: -0.24, hx: 0, hy: -0.2, jaw: 0.2 }, UP),
      stance({ lean: 0.32, tip: 0.1, twist: -0.95, turn: -0.4, roll: -0.08, crouch: 0.14, fwd: 0.1, rx: -1.42, rz: -0.3, re: -0.25, lx: 0.3, lz: 0.6, le: -0.7, z0: 0.06, z1: 0.3, hx: 0, hy: 0.2, jaw: 0.44 }, UP), { swing: 0.2, late: 0.04, past: 0.16, hold: 0.24, back: 0.5 },
    ],
    // As wide as he goes; and he would only like somebody to dance with.
    lunge: [
      stance({ lean: -0.14, crouch: 0.04, fwd: -0.06, rx: -1.3, rz: 1.5, re: -0.35, lx: -1.3, lz: 1.5, le: -0.35, x0: -0.08, z0: 0.1, x1: 0.08, z1: -0.1, hx: -0.16, hz: 0.14, jaw: 0.3 }, UP),
      stance({ lean: 0.4, tip: 0.14, crouch: 0.14, fwd: 0.26, rx: -1.5, rz: -0.34, re: -0.62, lx: -1.34, lz: -0.34, le: -0.62, x0: -0.08, z0: 0.6, x1: 0.08, z1: -0.3, hx: 0.06, hz: 0.1, jaw: 0.1 }, UP), { swing: 0.2, late: 0.02, past: 0.05, hold: 0.36, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.16, twist: 0.3, turn: 0.12, roll: 0.1, crouch: 0.06, fwd: -0.06, rx: -0.7, rz: 1, re: -0.9, lx: -0.9, lz: 0.9, le: -0.8, z0: 0.14, z1: -0.3, hx: -0.1, hz: 0.24, jaw: 0.44 }, CALM),
  beat: { breaths: 1.5, every: 8, slouch: 0.1 },
  each(m, dt, C, s, wind, blow) {
    const t = clock(m);
    const into = C.into ?? 0;
    const does = (n) => (m.fighting?.one === DANCINGBEAR_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
    dances(m, does(0), into);
    // It is too small for him: whatever he does, it does a little later.
    const [fb, lr] = drift(m, C, t);
    const { parts: p } = m.model;
    p.fez.rotation.set(-0.1 + 0.05 * C.pace * sin(C.a * 2 + 0.6) + 0.3 * clamp(C.hk || 0, 0, 1), 0, -0.2 + 0.04 * sin(t * 1.3) - 0.3 * lr);
    swing(m, 'tassel', p.tassel, dt, { x: fb - 0.6 * m.fighting.sag.v * 0.05, z: lr * 1.6 + 0.2, stiff: 60, damp: 4 });
    p.ring.rotation.x = -(p.body.rotation.x + p.head.rotation.x) * 0.7;
    // He turns his paw over, to see.
    const look = does(1) * max(begs(into), peers(into));
    p.handR.rotation.y = lerp(p.handR.rotation.y, 2.6, look);
    if (blow === 'overhead' && s != null) for (const o of [p.handL, p.handR]) o.rotation.x = lerp(o.rotation.x, s > -0.05 ? -0.5 : 0.5, ramp(-0.4, -0.2, s) * (1 - ramp(0.3, 0.6, s)));
    hangs(m, dt);
    lands(m, s, blow);
  },
  fall: { way: 1, flat: 0.62, knees: 0.62, down: 1.2, gone: 3.2, pose: (over, side) => ({ bx: 0.3 * (1 - over) + 0.02, by: side * 0.1 * over, hx: lerp(0.3, -0.34, over), hy: side * 0.5 * over, armR: [lerp(-0.6, -2.7, over), 0, lerp(0.4, 0.3, over)], armL: [lerp(-0.6, -2.5, over), 0, -lerp(0.4, 0.42, over)], er: -0.5, el: -0.7 }) },
  fallen: (m, dt, u, D) => lies(m, dt, u, D.over),
};

/** Round he goes on his hind feet, a step to each beat of three. */
function dances(m, k, u) {
  const { parts: p, walk: W, fighter: F } = m.model;
  const on = smooth(clamp(k * waltzes(u), 0, 1));
  for (const L of W.legs) L.held = on > 0.02 ? 1 : 0;
  if (!(on > 0.02)) return;
  const a = turned(u);
  F.base.rotation.y += a;
  F.base.position.applyAxisAngle(_up, a);
  W.legs.forEach((L, i) => {
    const beat = max(0, sin(a * 3 + i * PI)) ** 2;
    const [x, z] = [L.rest.x * (1 + 0.12 * beat), L.rest.z];
    poseFoot(m.model, i, x * cos(a) + z * sin(a) - L.rest.x, 0.1 * beat * ramp(0.02, 0.3, abs(sin(a * 0.5)) + on), -x * sin(a) + z * cos(a) - L.rest.z, 0.3 * beat);
  });
  p.hip.rotation.z += 0.03 * sin(a * 3) * on;
}
const _up = new Vector3(0, 1, 0);
const _v = new Vector3();

/** The chain, which goes from his nose to nothing. */
function hangs(m, dt) {
  const { parts: p } = m.model;
  if (!(dt > 0) || !p.links) return;
  m.leash ||= looseChain(p.links, LINK * U, { drag: 2.2, thick: 0.05, turns: 8 });
  swingChain(m.leash, dt, { size: m.obj.scale.x || 1, floor: m.y || 0, body: [p.body, 0, 3.4 * U, 1.8 * U, 8.4 * U] });
}

function lands(m, s, blow) {
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  const g = m.game;
  const { parts: p } = m.model;
  const paws = blow === 'side' ? [p.handR] : [p.handL, p.handR];
  for (const o of paws) {
    o.localToWorld(_v.set(0, PAW.claw * U, 0));
    if (blow === 'overhead') { g?.fx?.dust?.(_v.x, m.y, _v.z, 9, 2, 0x8a7c70); g?.vfx?.crack?.(_v.x, _v.z, 0.9, { life: 2 }); } else g?.fx?.burst?.(_v.x, _v.y, _v.z, [0x5f3e27, 0x7c5638, 0xc49844], 5, 2, 0.05, 0.5);
  }
  if (blow === 'lunge') g?.fx?.dust?.(m.x + sin(m.yaw) * 1.4, m.y, m.z + cos(m.yaw) * 1.4, 8, 1.6, 0x8a7c70);
}

/** He puts his chin down on his paws; the fez goes off across the floor by itself. */
function lies(m, dt, u, over) {
  const { parts: p } = m.model;
  const side = m.deadSide || 1;
  const sleep = 0.02 * sin(u * 2.6) * ramp(1.3, 1.8, u) * (1 - ramp(2.6, 3.1, u));
  // His hind legs go out to either side of him, with the knees of them up.
  if (over > 0.05) m.model.walk.legs.forEach((L, i) => { const q = soon(dt, 20 * over); const s = i ? 1 : -1; for (const [o, x, z] of [[L.hip, -0.95, s * 0.5], [L.knee, 1.35, 0], [L.foot, 0.3, 0]]) { o.rotation.x += (x - o.rotation.x) * q; o.rotation.z += (z - o.rotation.z) * q; } });
  p.body.scale.set(1 + sleep, 1 + sleep * 0.5, 1 + sleep);
  const down = letFall(m, 'fez', p.fez, u, { from: 0.9, long: 0.7, to: [side * 1.05, 0.12, 1.5], turn: [PI / 2, side * 0.9, 0], over: 0.3, rock: 0.3 });
  if (down) p.fez.rotateY(side * 1.6 * exp(-(u - 1.6) * 2.4) * sin((u - 1.6) * 5));
  p.tassel.rotation.x += (-0.3 - p.tassel.rotation.x) * soon(dt, 5);
  p.ring.rotation.x += (0.6 - p.ring.rotation.x) * soon(dt, 6);
  hangs(m, dt);
  const end = (m.bearEnd ||= {});
  const g = m.game;
  if (u > 1.16 && !end.down) { end.down = true; p.body.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 16, 2.6, 0x8a7c70); g?.audio?.tone?.(52, 0.4, 'sine', 0.1, -20); }
  for (const { R } of monsterEvents(m, 'lastbreath', 2, u > 1.7 && u < 2.6)) { p.head.localToWorld(_v.set(0, 3 * U, 11 * U)); g?.fx?.emit?.(_v.x, max(_v.y, m.y + 0.08), _v.z, (R() - 0.5) * 0.4, 0.1, 0.5, 0x8a7c70, 0.05, 0.8, 0); }
}

export function buildDancingbear() {
  const links = [];
  const model = buildMan(bearForm(), {
    unit: U, bones: BEAR_BONES, fists: true, kind: DANCINGBEAR_KIND, jaw: HEAD.jaw, gait: { stride: 0.94, lift: 0.14, wide: 0.06, swing: 0.5 },
    extra(p, hang) {
      p.fez = hang(p.head, HEAD.fez, 'fez');
      p.tassel = hang(p.fez, TASSEL, 'tassel');
      p.ring = hang(p.head, HEAD.ring, 'ring');
      let on = p.ring;
      for (let i = 0; i < 4; i++) links.push((on = hang(on, i ? [0, -LINK, 0] : [0, -2.1, 0], 'link')));
      p.links = links;
    },
  });
  const { parts: p } = model;
  p.strikers = [{ node: p.handR, kind: 'claw' }, { node: p.handL, kind: 'claw' }];
  return model;
}
