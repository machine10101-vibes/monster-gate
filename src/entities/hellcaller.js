import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { HELL } from '../data/pitTyrant.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { clock } from './elfRig.js';
import { placeOf, reachTo } from './fighterMoves.js';
import { CALLER_AT, CALLER_BONES, CHAIN, CROWN, HEAD_R, HOOK, PIT_U, hellcallerForm } from './hellcallerForm.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { openPalm } from './openPalm.js';

/**
 * How the Hellcaller goes about it (its body is src/entities/hellcallerForm.js): like a fool before a full house. It has a head on
 * a chain, that it whispers to while it beckons with the other hand; it whirls it round over its horns and lets go, or bowls it along the floor
 * like a skittle ball; and before it has done laughing the next has come up on its horn, and it takes that. Left alone it holds a
 * conversation with one, plagues another, dances, and takes its bow.
 */
const { sin, cos, max, min, hypot, PI } = Math;
const U = PIT_U;

/** How the throw goes, by seconds from the head leaving it: the next is there on the hook, it has hold of it, and is down again with it. */
const NEXT = [0.3, 0.68, 0.84, 1.4];

/* In its stances `sr` is how far its left palm is turned up for all to see, `sp` how far from straight up over to the front, `sy` how far to its right. `two` is how hard it laughs. */
const CALM = stance({ lean: 0.1, twist: -0.06, turn: -0.04, crouch: 0.03, rx: 0.08, ry: 0.14, rz: 0.49, re: -1.79, lx: 0.55, ly: 0.5, lz: 0.44, le: -1.5, x0: -0.02, z0: 0.06, x1: 0.02, z1: -0.06, hx: 0.04, hz: 0.05, jaw: 0.1 });
const UP = stance({ lean: 0.24, twist: 0.24, turn: 0.1, crouch: 0.07, rx: -1.26, ry: -0.09, rz: 0.5, re: -1.93, lx: -0.62, ly: -0.1, lz: 0.42, le: -0.95, sr: 1, sp: 0.5, sy: 0.3, x0: -0.05, z0: 0.18, x1: 0.05, z1: -0.18, hx: 0.02, hy: 0.08, hz: 0.12, jaw: 0.12 }, CALM);
/** Up at its horn, and grinning at whoever is watching. */
const TAKES = stance({ lean: 0.04, twist: 0.06, hx: 0.04, hy: 0.1, hz: -0.16, jaw: 0.3, two: 0.5 }, UP);

/* What it gets up to, each by how far into it it is, 0 to 1. */
/** Something said to the head before its face, what the head has to say to that, and both of them laughing. */
const TALK = { says: [0.3, 0.42], answers: [0.45, 0.54], laughs: [0.56, 0.71] };
const within = ([a, b], u, soft = 0.015) => ramp(a - soft, a, u) * (1 - ramp(b, b + soft, u));
/** The one on its left horn gets a flick. */
const FLICK = 0.44;
/** So many hops, from one hoof to the other. */
const HOPS = 5;
const jigs = (u) => { const k = clamp((u - 0.3) / 0.42, 0, 1) * HOPS; const on = ramp(0.26, 0.31, u) * (1 - ramp(0.7, 0.74, u)); const f = k % 1; return { on, left: Math.floor(k) % 2 ? 1 : 0, up: on * sin(f * PI), turn: k }; };

export const CALLER_KIND = {
  calm: CALM, up: UP,
  shots: ['whirl', 'bowl'],
  run: { lean: 0.3, crouch: 0.04, hx: -0.1, lz: 0.9, lx: -0.2, le: -1.2, sr: 0, rz: 0.72, two: 0.15 },
  habits: [
    ({ into: u }) => { const [says, laughs] = [within(TALK.says, u), within(TALK.laughs, u, 0.03)]; return { lean: 0.02, twist: 0.1, rx: -0.85, ry: 0.06, rz: 0.54, re: -1.87, lx: -0.5, ly: 0.5, lz: 0.2, le: -1.5, hx: 0.06 - 0.3 * laughs, hy: 0.62 - 0.2 * laughs, hz: 0.16 - 0.36 * within(TALK.answers, u), jaw: 0.04 + 0.4 * laughs + says * 0.1, two: laughs }; },
    ({ into: u }) => ({ lean: -0.02, twist: -0.12, hy: -0.5 * ramp(0.2, 0.32, u), hx: -0.16, hz: 0.2, jaw: 0.06 + 0.4 * ramp(FLICK, FLICK + 0.04, u), two: ramp(FLICK + 0.02, FLICK + 0.06, u) }),
    ({ into: u }) => { const j = jigs(u); const L = j.left ? 1 : -1; return { lean: 0.02, twist: 0.3 * L * j.on, roll: 0.14 * L * j.up, crouch: 0.06 - 0.05 * j.up, u0: j.left ? 0.62 * j.up : 0, z0: j.left ? 0.5 * j.up : 0, u1: j.left ? 0 : 0.62 * j.up, z1: j.left ? 0 : 0.5 * j.up, rx: -0.7, rz: 1.1, re: -1.1, lx: -0.7, lz: 1.2, le: -1.5, sr: 0, hx: -0.06, hz: 0.24 * L * j.on, jaw: 0.3, two: 0.3 * j.on }; },
    ({ into: u }) => { const d = ramp(0.26, 0.42, u) * (1 - ramp(0.6, 0.72, u)); return { lean: 0.1 + 0.95 * d, tip: 0.3 * d, crouch: 0.03 + 0.08 * d, z0: 0.3 * d, z1: -0.34 * d, x1: 0.1 * d, rx: 0.2, rz: 0.9 * d + 0.2, re: -0.9, lx: -0.5 * d, ly: 0.9 * d, lz: 0.2, le: -1.7, hx: -0.1 - 0.5 * d, hz: 0.1, jaw: 0.2 }; },
  ],
  blows: {
    // Round over its horns, the other hand out along the line it will go; and let go.
    whirl: [
      stance({ lean: -0.1, twist: 0.3, turn: 0.16, crouch: 0.05, rx: -2.66, ry: 0, rz: 0.36, re: -0.5, sr: 0, lx: -1.5, ly: 0, lz: 0.1, le: -0.25, z0: 0.3, z1: -0.26, hx: -0.02, hy: -0.2, hz: -0.06, jaw: 0.34 }, UP),
      stance({ lean: 0.4, twist: -0.42, turn: -0.24, crouch: 0.12, rx: -1.5, ry: 0, rz: 0.1, re: -0.2, sr: 0, lx: 0.5, ly: 0, lz: 0.5, le: -0.7, z0: 0.4, z1: -0.36, hx: -0.06, hy: 0.24, jaw: 0.5, two: 0.6 }, UP), { swing: 0.2, late: 0.05, past: 0.14, hold: 0.2, back: 0.46 },
    ],
    // Back behind it, a long step, and along the floor.
    bowl: [
      stance({ lean: 0.36, twist: 0.5, turn: 0.2, crouch: 0.08, rx: 1, ry: 0, rz: 0.3, re: -0.3, sr: 0, lx: -1.2, ly: 0, lz: 0.5, le: -0.3, z0: 0.1, z1: -0.12, hx: -0.1, hy: -0.3, jaw: 0.2 }, UP),
      stance({ lean: 0.52, twist: -0.2, turn: -0.1, crouch: 0.16, rx: -1.3, ry: 0, rz: 0, re: -0.3, sr: 0, lx: 0.7, ly: 0, lz: 0.9, le: -0.4, z0: 0.56, z1: -0.5, u1: 0, hx: -0.3, hy: 0.1, jaw: 0.5, two: 0.6 }, UP), { swing: 0.24, late: 0.03, past: 0.18, hold: 0.24, back: 0.5 },
    ],
  },
  // Struck, it is still laughing.
  stagger: stance({ lean: -0.3, twist: 0.3, crouch: 0.08, z0: 0.18, z1: -0.32, rx: -0.5, rz: 1.2, re: -1, sr: 0, lx: -1.1, ly: 0, lz: 1.1, le: -0.9, hx: -0.3, hz: 0.3, jaw: 0.5, two: 1 }, CALM),
  beat: { breaths: 1.5, every: 5.6, slouch: 0.03 },
  // Everyone counts from the same throw, whatever World 1 has it do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = takes(m.thrown);
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], TAKES[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    reaches(m, C);
    carries(m, dt, C, s, wind, blow);
    jingles(m, dt, C);
    laughs(m, dt, C, s);
    beats(m, dt, C, s, wind);
    sways(m, dt, C);
    sheds(m, C, s, blow);
  },
  fall: {
    way: -1, flat: 0.34, knees: 0.46, down: 1, gone: 3.1, settle: kicks,
    // Flat on its back, its arms flung wide and its horns to either side of it.
    pose: (over, side) => {
      const [high, low] = [[0.7, 1.15], [0.45, 1.25]];
      const [r, l] = side > 0 ? [high, low] : [low, high];
      return { bx: lerp(-0.3, 0.04, over), by: -0.3 * side * over, hx: lerp(-0.6, -0.1, over), hy: -0.06 * side * over, armR: [lerp(-0.9, r[0], over), 0, lerp(1, r[1], over)], armL: [lerp(-1.2, l[0], over), 0, -lerp(1, l[1], over)], er: lerp(-0.6, -0.05, over), el: lerp(-0.7, -0.05, over) };
    },
  },
  fallen,
};
/** How far it is from its stance up to its horn, `T` seconds after a throw. */
const takes = (T) => (T == null ? 0 : ramp(NEXT[0], NEXT[1] - 0.06, T) * (1 - ramp(NEXT[2], NEXT[3], T)));
/** How far it has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === CALLER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _d = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const DOWN = new Vector3(0, -1, 0);
const UPWARD = new Vector3(0, 1, 0);
/** What its right fist is shut on, and how far down the hand that is. */
const GRIP = [-1 * U, -3.3 * U, 0];
const PALM = 3 * U;

/* ------------------------------------------------------------ its hands ------------------------------------------------------------ */

/** A place on its head, in the space of its chest. */
const onHead = (p, [x, y, z], out) => out.set(x * U, y * U, z * U).applyEuler(p.head.rotation).add(p.head.position);

/** Its hands go to what they are after, however it is standing. */
function reaches(m, C) {
  const { model } = m;
  const { parts: p, fighter: F } = model;
  const T = m.thrown;
  // The next off its horn: by the chain, just under the hook.
  if (T != null) reachTo(model, onHead(p, [HOOK.near[0], HOOK.near[1] - 1.6, HOOK.near[2]], _a), smooth(ramp(NEXT[0] + 0.02, NEXT[1] - 0.04, T) * (1 - ramp(NEXT[2], NEXT[2] + 0.34, T))), -1.1, PALM, 'R');
  // A finger under the chin of the one it is talking to.
  const u = C.into;
  const [talk, plague] = [habitOf(m, 0), habitOf(m, 1)];
  if (talk > 0 && m.holds?.at) {
    _a.copy(m.holds.at).y -= (HEAD_R + 2) * U;
    _a.x -= 0.8 * U;
    _a.applyMatrix4(_n.copy(placeOf(p.body, p.hip.parent, _m)).invert());
    reachTo(model, _a, smooth(talk) * within(TALK.answers, u, 0.05), 0.5, 7 * U);
  }
  if (plague > 0) {
    // Drawn back, and past it.
    const [x, y, z] = HOOK.near;
    const flick = ramp(FLICK - 0.02, FLICK + 0.015, u);
    onHead(p, [-x - 1 + 4 * flick, y - CHAIN.near - CROWN, z + 5 - 2 * flick], _a);
    reachTo(model, _a, smooth(plague) * ramp(0.24, 0.38, u) * (1 - ramp(FLICK + 0.05, FLICK + 0.14, u)), 0.6, 4 * U);
  }
  const { sp } = m.fighting;
  if (sp.sr > 0.01) openPalm(model, -1, sp.sp, sp.sy, PALM, _v, clamp(sp.sr, 0, 1));
  // One long finger after another: come here.
  const t = clock(m);
  const beckons = clamp(sp.sr, 0, 1) * (1 - C.run) * ramp(0.2, 0.7, sin(t * 1.4));
  p.fingersL.rotation.set(0, 0, 0.35 + beckons * (0.55 + 0.6 * sin(t * 7)) + 0.9 * habitOf(m, 3) - 0.3 * plague * ramp(FLICK - 0.02, FLICK, u));
  F.laughs = clamp(sp.two, 0, 1);
}

/* ------------------------------------------------------------ the head it has in hand ------------------------------------------------------------ */

/** From the middle of its own face to the middle of the head in its hand, at the least. */
const CHEEK = (HEAD_R + 5.4) * U;
/** How long the chain is to the middle of a head that has `L` of it. */
const reach = (L) => (L + CROWN) * U;
/** A thing on a chain of `L` metres from `at`: left behind as that is moved, and it swings back. The way it hangs goes in `out`. */
function dangles(S, at, L, dt, out, { stiff = 46, damp = 3.2, x = 0, z = 0 } = {}) {
  S.was ||= at.clone();
  for (const [q, k] of [[S.x, 'x'], [S.z, 'z']]) q.x -= clamp(at[k] - S.was[k], -0.3, 0.3) * 0.6;
  S.was.copy(at);
  spring(S.x, x * L, stiff, damp, dt);
  spring(S.z, z * L, stiff, damp, dt);
  const far = hypot(S.x.x, S.z.x);
  if (far > 0.9 * L) for (const q of [S.x, S.z]) { q.x *= (0.9 * L) / far; q.v *= 0.5; }
  return out.set(S.x.x, -Math.sqrt(L * L - S.x.x ** 2 - S.z.x ** 2), S.z.x).divideScalar(L);
}
const loose = () => ({ x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, was: null });
/** What its own going does to anything that hangs from it. */
const trails = (m) => { const v = min(5, hypot(m.avx || 0, m.avz || 0)); return { x: -(m.yawRate || 0) * 0.05, z: -0.07 * v }; };

/** How many times round, and how far it still has to go at `s`: faster and faster. It comes round by its left, so that it is on its way forward as it is let go. */
const TURNS = 2.1;
const whirls = (s, wind) => -PI / 2 - TURNS * 2 * PI * (1 - (1 - clamp(-s / wind, 0, 1)) ** 1.6);

function carries(m, dt, C, s, wind, blow) {
  const { parts: p } = m.model;
  const root = p.hip.parent;
  const S = (m.holds ||= { at: null, sway: loose(), long: null, yaw: 0, big: 1, lit: 0.6, gone: false });
  const t = clock(m);
  const T = m.thrown;
  const up = m.man?.up || 0;
  const none = T != null && T < NEXT[0];
  const hooked = T == null ? 0 : 1 - ramp(NEXT[1] - 0.02, NEXT[1] + 0.06, T);
  placeOf(p.handR, root, _m);
  _v.set(...GRIP).applyMatrix4(_m);
  if (hooked > 0) _v.lerp(_w.set(HOOK.near[0] * U, HOOK.near[1] * U, HOOK.near[2] * U).applyMatrix4(placeOf(p.head, root, _n)), hooked);

  /* How much chain it has out, and which way that goes. */
  const [talk, bows] = [habitOf(m, 0), habitOf(m, 3)];
  const [whirl, bowl] = [blow === 'whirl', blow === 'bowl'].map((on) => (on && s != null ? ramp(-wind, -wind + 0.2, s) * (s < 0 ? 1 : 0) : 0));
  const calmly = lerp(2 * CHAIN.link, CHAIN.link, max(up, talk, bows));
  const want = T != null && T < NEXT[2] ? CHAIN.near : lerp(lerp(calmly, 3 * CHAIN.link, whirl), CHAIN.link, bowl);
  S.long = S.long == null || none ? want : S.long + (want - S.long) * soon(dt, whirl ? 9 : 6);
  const L = reach(S.long);
  if (none) Object.assign(S.sway, loose());
  // By its face it is held off a little, or it would knock against that at a run.
  const back = trails(m);
  dangles(S.sway, _v, L, dt, _d, { x: back.x + 0.12 * up, z: back.z * (1 - 0.7 * up), damp: talk > 0.5 ? 9 : 3.2 + 3 * up });
  if (whirl > 0) {
    const a = whirls(s, wind);
    // A little higher before it than behind.
    _w.set(sin(a), 0.02 + 0.16 * cos(a), cos(a)).normalize();
    _d.lerp(_w, smooth(whirl)).normalize();
  }
  if (bowl > 0) {
    // At the end of its arm, and a little behind that.
    placeOf(p.armR, root, _n);
    _w.setFromMatrixPosition(_n).sub(_v).negate().normalize();
    _d.lerp(_w, smooth(bowl) * 0.92).normalize();
  }
  S.at ||= new Vector3();
  S.at.copy(_v).addScaledVector(_d, L);
  // As close to its own face as cheek to cheek, and no closer.
  _w.set(0, 4 * U, 2 * U).applyMatrix4(placeOf(p.head, root, _n));
  const near = S.at.distanceTo(_w);
  if (near < CHEEK && T == null) { S.at.sub(_w).multiplyScalar(CHEEK / max(near, 1e-3)).add(_w); _d.copy(S.at).sub(_v).normalize(); }
  // It goes along the floor, not in it.
  const low = (HEAD_R + 0.7) * U + (m.model.walk?.drop || 0) / (m.baseScale || 1);
  if (S.at.y < low) { S.at.y = low; _d.copy(S.at).sub(_v).normalize(); }
  p.orb.visible = !none;
  p.orb.position.copy(S.at);

  /* It looks the way they are going, or at whoever is talking to it. */
  const to = max(talk, up * 0.7 * (s == null ? 1 : 0));
  placeOf(p.head, root, _n);
  _w.set(0, 3 * U, 3 * U).applyMatrix4(_n).sub(S.at);
  S.yaw += (lerp(0, Math.atan2(_w.x, _w.z), to) - S.yaw) * soon(dt, 8);
  _q.setFromUnitVectors(DOWN, _d);
  p.orb.quaternion.copy(_q).multiply(_r.setFromAxisAngle(UPWARD, S.yaw));

  /* Born small, in a burst of fire, and it burns as it is spoken to. */
  const born = T == null ? 1 : ramp(NEXT[0], NEXT[0] + 0.24, T);
  S.big += (lerp(0.3, 1, born) - S.big) * (none ? 1 : soon(dt, 30));
  p.orb.scale.setScalar(S.big);
  if (S.gone && !none) S.caught = true;
  S.gone = none;
  const draw = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.1, s)) : 0;
  const glow = lerp(0.42, 0.8, up) + 0.55 * draw + 0.8 * (1 - born) * (none ? 0 : 1);
  S.lit += (glow - S.lit) * soon(dt, 14);
  const lick = S.lit * (1 + 0.12 * sin(t * 13) + 0.09 * sin(t * 21.3));
  p.crown.scale.set(0.7 + 0.3 * S.lit, lick, 0.7 + 0.3 * S.lit);
  // Its fire goes up, whichever way its crown is, and back from where it is going.
  _r.copy(p.orb.quaternion).invert();
  const V = S.speed || (S.speed = new Vector3());
  if (S.last && dt > 0) V.lerp(_w.copy(S.at).sub(S.last).divideScalar(dt), soon(dt, 20));
  (S.last ||= new Vector3()).copy(S.at);
  _w.set(clamp(-V.x * 0.3, -2, 2), 1, clamp(-V.z * 0.3, -2, 2)).normalize().applyQuaternion(_r);
  p.crown.quaternion.slerp(_r.setFromUnitVectors(UPWARD, _w), soon(dt, 22));

  /* What it has to say. */
  const u = C?.into ?? 0;
  const rattles = max(0, sin(t * 26)) * (0.25 * draw + 0.5 * talk * within(TALK.laughs, u) + 0.1 * up);
  p.orbChin.rotation.x = max(rattles, 0.5 * talk * within(TALK.answers, u) * (0.5 + 0.5 * sin(u * 210)), 0.5 * draw, 0.04);

  /* The links, from its crown up to the fist. */
  p.links.forEach((o, i) => {
    const from = CROWN + (i + 1) * CHAIN.link;
    o.visible = !none && i * CHAIN.link < S.long - 0.9;
    o.quaternion.copy(_q);
    o.position.copy(S.at).addScaledVector(_d, -min(from * U * S.big, L + 0.4 * U));
  });
}

/* ------------------------------------------------------------ the others ------------------------------------------------------------ */

/** Those on its horns: they swing, and turn, and their teeth chatter. */
function jingles(m, dt, C) {
  const { parts: p, fighter: F } = m.model;
  const root = p.hip.parent;
  const t = clock(m);
  placeOf(p.head, root, _m);
  _r.setFromRotationMatrix(_n.extractRotation(_m)).invert();
  const S = (m.bells ||= p.bells.map(() => loose()));
  const plague = habitOf(m, 1);
  const u = C.into;
  if (plague > 0.5 && u > FLICK && !m.flicked) { m.flicked = true; S[0].x.v -= 3.4; S[0].z.v -= 3; }
  if (u < 0.2) m.flicked = false;
  p.bells.forEach((b, i) => {
    _v.copy(b.hook.position).applyMatrix4(_m);
    dangles(S[i], _v, b.long, dt, _d, trails(m));
    b.hook.quaternion.setFromUnitVectors(DOWN, _d.applyQuaternion(_r));
    // Each has its own idea of where to look.
    const cross = i === 0 ? plague * ramp(FLICK, FLICK + 0.05, u) : 0;
    b.skull.rotation.set(0, 0.5 * sin(t * (0.5 + i * 0.13) + i * 2) + (i ? 0.3 : -0.3) + cross * 0.9, 0);
    const now = max(0, sin(t * (0.9 + 0.17 * i) + i * 2.4) - 0.86) * 5;
    b.chin.rotation.x = 0.03 + (0.5 + 0.5 * sin(t * (23 + i * 3) + i)) * clamp(max(0.34 * now, 0.55 * F.laughs, 0.6 * cross, 0.3 * clamp(C.hk, 0, 1)), 0, 0.55);
  });
}

/** It shakes with it, down to the points of its beard. */
function laughs(m, dt, C, s) {
  const { parts: p, fighter: F } = m.model;
  const t = clock(m);
  const k = F.laughs;
  const shake = sin(t * 21) * k;
  p.body.rotation.x += 0.03 * shake;
  p.head.rotation.x += 0.05 * sin(t * 21 - 0.8) * k;
  p.armL.position.y = m.model.shoulder + 0.35 * U * max(0, shake);
  p.armR.position.y = m.model.shoulder + 0.35 * U * max(0, shake);
  // It is never quiet for long: a word to the head in its hand, while it hunts and before it throws.
  const u = C.into;
  const says = max(habitOf(m, 0) * within(TALK.says, u), (m.man?.up || 0) * (s == null ? 0.6 : 0) * ramp(-0.2, 0.4, sin(t * 0.9)));
  p.jaw.rotation.x += 0.2 * says * (0.5 + 0.5 * sin(t * 15)) * (0.6 + 0.4 * sin(t * 6.1)) + 0.12 * k * (0.5 + 0.5 * sin(t * 21));
}

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.12 * hot), k * (1 + 0.3 * hot));
/** Its heart: twice, and a rest; harder as it hunts, and it blazes as it throws. */
function beats(m, dt, C, s, wind) {
  const { parts: p, fire, pulse } = m.model;
  const t = clock(m);
  const up = m.man?.up || 0;
  const f = (t * lerp(0.8, 1.7, up)) % 1;
  const thump = Math.exp(-(((f - 0.12) / 0.06) ** 2)) + 0.7 * Math.exp(-(((f - 0.34) / 0.07) ** 2));
  const draw = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.1, s)) : 1 - ramp(0, 0.5, s);
  p.heart.scale.setScalar(1 + 0.13 * thump + 0.14 * draw);
  lights(pulse, lerp(0.56, 0.72, up) + 0.3 * thump + 0.5 * draw + 0.4 * clamp(C.hk, 0, 1), draw);
  lights(fire, lerp(0.86, 1, up) + 0.3 * draw, draw);
}

function sways(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  // The cape lies down its bent back, and hangs from there when that is bent low.
  const back = p.hip.rotation.x + p.body.rotation.x;
  swing(m, 'cape', p.cape, dt, { x: clamp(back, 0.1, 0.34) - back + fb * 0.5, z: clamp(-p.body.rotation.z + lr * 0.6, -0.3, 0.3), stiff: 40, damp: 6 });
}

const SPARK = [HELL.white, HELL.fireHi, HELL.fire, HELL.fireDeep];
function sheds(m, C, s, blow) {
  const g = m.game;
  const S = m.holds;
  if (!g?.fx?.emit || !S?.at) return;
  const p = m.model.parts;
  const fx = (vx, vy, vz, colour, size, life, falls) => g.fx.emit(_v.x, _v.y, _v.z, vx, vy, vz, colour, size, life, falls);
  const swings = s != null && s < 0;
  for (const { R } of monsterEvents(m, 'burns', swings ? 44 : 7, !S.gone && (m.man?.up || 0) > 0.4)) {
    p.orb.localToWorld(_v.set((R() - 0.5) * 3 * U, R() * 3 * U, (R() - 0.5) * 3 * U));
    fx((R() - 0.5) * 0.5, 0.5 + R() * 0.8, (R() - 0.5) * 0.5, SPARK[(R() * 4) | 0], 0.05 + R() * 0.05, 0.35 + R() * 0.3, -0.5);
  }
  if (S.caught) {
    // Another has come up on the hook.
    S.caught = false;
    p.orb.getWorldPosition(_v);
    g.fx.burst?.(_v.x, _v.y, _v.z, [HELL.white, HELL.fireHi, HELL.fire], 10, 2.4, 0.08, 0.4);
  }
  if (s == null || s < 0 || s > 0.3 || m.slung === m.stateN) return;
  m.slung = m.stateN;
  p.footL.getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, blow === 'bowl' ? 9 : 5, 1.5, HELL.ash);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** How each leg is: the hip forward and out, the knee and the ankle. Both hooves are in the air as its back meets the floor; then they drop. */
const LEGS = { up: [[-0.95, 0.12, 0.9, 0.3], [-1.3, 0.2, 1.3, 0.3]], down: [[0.16, 0.1, 0.05, 0.4], [0.12, 0.34, 0.5, 0.3]] };
function kicks(m, dt, u, over) {
  if (over < 0.02) return;
  const { legs } = m.model.walk;
  const S = (m.legsAt ||= legs.map((L) => [L.hip.rotation.x, L.hip.rotation.z, L.knee.rotation.x, L.foot.rotation.x]));
  const air = ramp(0.35, 1.02, u) * (1 - smooth(ramp(1.12, 1.42, u)) ** 2);
  legs.forEach((L, i) => {
    const out = Math.sign(L.rest.x);
    const n = out * (m.deadSide || 1) > 0 ? 0 : 1;
    const q = S[i].map((was, k) => lerp(lerp(was, LEGS.down[n][k] * (k === 1 ? out : 1), smooth(clamp(over, 0, 1))), LEGS.up[n][k] * (k === 1 ? out : 1), air));
    L.hip.rotation.set(q[0], 0, q[1]);
    L.knee.rotation.set(q[2], 0, 0);
    L.foot.rotation.set(q[3], 0, 0);
  });
}
/** The heads come off as it goes down, roll away, and go out one after another; and what was in each of them goes up. */
function fallen(m, dt, u, { over }) {
  const { parts: p, fire, pulse, wits } = m.model;
  const D = (m.freed ||= (() => {
    const R = monsterDice(m, 'heads');
    const r = () => R() - 0.5;
    const roll = (o, at, x, y, z) => ({ o, at, v: [x + r() * 0.3, y, z + r() * 0.4], spin: [z * 5, r() * 2, -x * 5], lie: 'roll', big: true, soft: [p.crown, p.orbChin, ...p.bells.map((b) => b.chin)], r: HEAD_R * U, bounce: 0.32 });
    return {
      out: [1.5, 1.8, 2.1, 2.4], shoulder: m.model.shoulder,
      list: [...(p.orb.visible ? [roll(p.orb, 0.1, 0.5, 0.3, 0.7)] : []), ...p.bells.map((b, i) => roll(b.skull, [0.92, 0.98, 1.04][i], [-0.5, -0.8, 0.8][i], 0.7, [0.5, -0.3, 0.2][i]))],
    };
  })());
  for (const o of p.links) o.visible = false;
  // It laughs until there is nobody left to.
  const t = clock(m);
  const still = 1 - ramp(1.5, 2.6, u);
  p.jaw.rotation.x = 0.16 + still * (0.2 + 0.16 * sin(t * 21));
  p.head.rotation.x += 0.02 * sin(t * 21) * still;
  p.fingersL.rotation.z *= 1 - soon(dt, 8);
  p.cape.rotation.x += (0.02 - p.cape.rotation.x) * soon(dt, 6 * over);
  p.cape.rotation.z *= 1 - soon(dt, 6);
  // What is left on its horns is chain, that lies where it falls.
  placeOf(p.head, p.hip.parent.parent, _m);
  _r.setFromRotationMatrix(_n.extractRotation(_m)).invert();
  p.bells.forEach((b, i) => {
    _d.set(0, -1, 0).lerp(_w.set(i === 2 ? 0.8 : -0.8, -0.04, 0.5), smooth(clamp(over * 1.1, 0, 1))).normalize();
    b.hook.quaternion.slerp(_q.setFromUnitVectors(DOWN, _d.applyQuaternion(_r)), soon(dt, 14));
  });
  const F = fallApart(m, u, D.list, (b, hard) => { if (m.game?.fx?.dust && hard > 1.6) { b.o.getWorldPosition(_v); m.game.fx.dust(_v.x, m.y, _v.z, 3, 0.8, HELL.ash); } });
  const thump = max(0, sin(u * 11)) ** 4;
  p.heart.scale.setScalar(max(0.5, (1 + 0.2 * thump * still) * (1 - 0.5 * ramp(1.4, 2.8, u))));
  lights(pulse, max(0.05, (0.5 + 0.5 * thump) * (1 - ramp(1.3, 2.8, u))));
  lights(fire, max(0.05, 1 - ramp(1.8, 2.9, u)));
  [p.orb, ...p.bells.map((b) => b.skull)].forEach((o, i) => {
    const at = D.out[i];
    const left = 1 - ramp(at, at + 0.35, u);
    lights(wits[i], max(0.03, left * (1 + 0.5 * ramp(at - 0.25, at, u))), ramp(at - 0.25, at, u));
    const c = i ? p.bells[i - 1].chin : p.orbChin;
    c.rotation.x = 0.1 + left * (0.5 + 0.5 * sin(t * (22 + i * 3))) * 0.4;
    if (!i) p.crown.scale.multiplyScalar(1 - soon(dt, u > 0.9 ? 6 : 1));
    if (!m.game?.fx?.emit || !F) return;
    // It goes straight up, and is white.
    for (const { R } of monsterEvents(m, `free${i}`, 70, u > at && u < at + 0.4 && o.visible)) {
      o.getWorldPosition(_v);
      m.game.fx.emit(_v.x + (R() - 0.5) * 0.2, _v.y + 0.1, _v.z + (R() - 0.5) * 0.2, (R() - 0.5) * 0.2, 1.8 + R() * 1.6, (R() - 0.5) * 0.2, R() > 0.4 ? HELL.white : HELL.fireHi, 0.07 + R() * 0.05, 0.9 + R() * 0.5, -0.4);
    }
  });
}

const LOOK = {
  unit: U, bones: CALLER_BONES, burns: true, kind: CALLER_KIND, skirts: 'skirts', skirtTop: -1, hem: { stiff: 52, damp: 5.5, wide: 0.3 },
  jaw: CALLER_AT.jaw, cloths: { cape: { top: -2, wide: 0.3, stiff: 34, damp: 5.2, behind: true } },
  gait: { stride: 0.82, lift: 0.24, swing: 0.7, wide: 0.02 },
  extra(p, hang) {
    // What a portrait of it is of: its face, not all that hangs from its horns.
    p.bust = p.head.children.filter((o) => o.isMesh)[1];
    p.heart = hang(p.body, CALLER_AT.heart, 'heart');
    p.cape = hang(p.body, CALLER_AT.cape, 'cape');
    p.fingersL = hang(p.handL, CALLER_AT.fingers, 'fingers');
    // On the left horn an orc and a hunter, on the right a dwarf; there is a hook there for one more.
    p.bells = [[-1, 'near', 1], [-1, 'far', 2], [1, 'far', 1]].map(([s, where, k]) => {
      const [x, y, z] = HOOK[where];
      const L = CHAIN[where];
      const hook = hang(p.head, [s * x, y, z], where === 'near' ? 'chainNear' : 'chainFar');
      const skull = hang(hook, [0, -L - CROWN, 0], `skull${k}`);
      return { hook, skull, chin: hang(skull, CALLER_AT.chin, `chin${k}`), long: reach(L) };
    });
    p.orb = hang(p.hip.parent, [0, 0, 0], 'skull0');
    p.orbChin = hang(p.orb, CALLER_AT.chin, 'chin0');
    p.crown = hang(p.orb, [0, 0, 0], 'crown');
    p.links = [0, 1, 2].map(() => hang(p.hip.parent, [0, 0, 0], 'link'));
    p.gun = p.orb;
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildHellcaller() {
  const model = buildMan(hellcallerForm(), LOOK);
  const { parts: p, fire } = model;
  fire.toneMapped = false;
  model.shoulder = p.armL.position.y;
  // Its heart, and whoever is in each of the heads, burn by themselves.
  const own = (o) => { const mat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); o.traverse((n) => { if (n.material === fire) n.material = mat; }); return mat; };
  model.pulse = own(p.heart);
  model.wits = [p.orb, ...p.bells.map((b) => b.skull)].map(own);
  model.fighter.offers = 0.4;
  // A picture of one is taken as it is built: the head in its hand hangs there from the first, and those on its horns straight down.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM } };
  const C = { into: 0, hk: 0, run: 0, pace: 0, a: 0 };
  model.fighter.laughs = 0;
  carries(still, 0, C, null, 0.8, null);
  jingles(still, 0, C);
  return model;
}
