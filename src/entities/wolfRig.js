import * as THREE from 'three';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * What every wolf does: how its pieces hang together, how it stands, trots and gallops, how it goes through a blow, and
 * how it falls. Which wolf it is comes with it as `kind` (src/entities/timberWolf.js, src/entities/snowWolf.js):
 *
 *   form, frame   its carved pieces, and where each hangs
 *   gait          for giveFeet (src/entities/footfall.js)
 *   ways          the blows World 1 may pick from, its commonest first, and `local` the ones the landing tour's snap and
 *                 lunge are; `fly` the one it leaves the ground for: { way, from, to, high }
 *   habits        what it does when there is nothing to hunt: [[how much of the time, pose, until when, how soon]], with
 *                 nothing but the first where it only stands; a number of the pose may be asked for as (how far in) => it, and
 *                 one that has a paw in hand and does not sit or lie says so with `foot`
 *   voice, warn   how deep it howls (1 for a wolf's own) and how it glows as it winds up
 *   hang          how its tail hangs as it strolls, joint by joint
 *   low, stalk    how many units it goes down when it is flat to the ground, and how far down it goes as it stalks (`haste`: and as it runs)
 *   shiver, worry how fast it shakes its coat, and what it has hold of
 *   act(m, now)   whatever else it does on the frame: its breath, what it throws up; `now.own` the habit it is in, and `now.into` how far
 *   names, late   what the landing tour calls those two (`snap` and `lunge`, and whichever wolf), and how long after it
 *                 sets off the second one lands
 *   fire          the material of what glows on it, where that is not always as bright
 *   more, drop    what hangs on it that no other wolf has: `more(joint, model)` to hang it, `drop(m, dt, fallen)` as it dies
 *
 * What it does with its body in a blow: low (0 standing, 1 flat to the ground), rear (up on its hind legs, in radians),
 * fwd (metres), twist (its chest turned to the left), roll, neck and head (nose down), tilt (its head on its side), jaw,
 * arch (its back humped), tail (up), worry (shaking what it has hold of), sit and lie; and where its paws go, in metres
 * from where they stand: L the left, R the right, H the hind ones, K the left hind one alone, out to its left, up and
 * forward, and `t` how far the toes tip down.
 */
const U = 0.05;
const { sin, cos, max, min, PI, floor, abs } = Math;
const ALWAYS = { test: () => true };
const NEVER = { test: () => false };
const AT_IT = /wind|snap|bite|lash|howl|roar|recover/;
const NAMES = [/snap/, /lunge/];

export function buildWolf(kind) {
  const F = kind.frame;
  const form = kind.form();
  const flame = kind.fire?.();
  const { mat, joint } = hangForm(form, U, undefined, flame);
  const root = new THREE.Group();
  const body = joint(root, [0, F.chest[1], F.chest[2]], 'chest');
  const loin = joint(body, F.loin, 'loin');
  const rump = joint(loin, F.rump, 'rump');
  const neck = joint(body, F.neck, 'neck');
  const head = joint(neck, F.head, 'head');
  const at = ([x, y, z], side = 1) => [x * side, y, z];
  const big = (p) => p.map((v) => v * F.big);
  const jaw = joint(head, big(F.jaw), 'jaw');
  jaw.rotation.x = 0.2;
  const ears = [1, -1].map((side) => joint(head, at(big(F.ear), side), side > 0 ? 'earL' : 'earR'));
  const hackles = [joint(body, F.hackle, 'hackle'), joint(neck, F.mane, 'mane')];
  const blades = [1, -1].map((side) => joint(body, at(F.blade, side), side > 0 ? 'bladeL' : 'bladeR'));
  const fore = [1, -1].map((side, i) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(blades[i], at(F.arm, side), `arm${s}`);
    const knee = joint(hip, [0, -F.fore, 0], `fore${s}`);
    const foot = joint(knee, [0, -F.wrist, 0], `paw${s}`);
    return { hip, knee, foot, bend: -1, sole: F.paw * U, toe: 4.6 * U, heel: 0.6 * U };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(F.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -F.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -F.hock, 0], `hock${s}`);
    const toes = joint(foot, F.toes, `toes${s}`);
    return { hip, knee, foot, toes, bend: 1, sole: (F.pad - F.toes[1]) * U, toe: F.toes[2] * U, heel: 0 };
  });
  const tail = [];
  for (let i = 0, from = rump, p = F.tail; i < 3; i++) {
    tail.push(from = joint(from, p, `tail${'ABC'[i]}`));
    p = [0, 0, -F.tails[i]];
  }
  const legs = [...fore, ...hind];
  const model = {
    kind, root, body, mat, tris: form.tris,
    parts: { body, loin, rump, neck, head, jaw, ears, hackles, blades, tail, legs: legs.map((l) => l.hip), strikers: fore.map((l) => ({ node: l.foot, kind: 'claw' })) },
  };
  giveFeet(model, { legs, heels: false, busy: AT_IT, air: NEVER, ...kind.gait });
  // Where its feet belong as it stands: close together under it, one pair almost in the other's tracks.
  const [front, back] = F.under;
  const under = [[...front, F.paw], [...front, F.paw], [...back, F.pad - F.toes[1]], [...back, F.pad - F.toes[1]]];
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * under[i][0], under[i][2] * U, under[i][1] * U);
    poseFoot(model, i);
  });
  model.flame = flame;
  kind.more?.(joint, model);
  /** How its legs are bent as it stands: what they start from as it falls. */
  model.stand = model.walk.legs.map((L) => [L.hip, L.knee, L.foot, L.toes].map((j) => j?.rotation.x || 0));
  return model;
}

/** Which blow this is, and how far into it: { way, s } or null. */
function blowOf(m, B, K) {
  const s = blowTime(m);
  if (s == null) return null;
  if (worldBlow(m)) return { way: K.ways[strokeOf(m, K.ways.length)], s };
  const [near, far] = K.names || NAMES;
  if (near.test(m.state) || far.test(m.state)) B.way = K.local[far.test(m.state) ? 1 : 0];
  // On the landing tour it leaps from further off: the bite lands as it comes down.
  return { way: B.way || K.local[0], s: far.test(m.state) && !/wind/.test(m.state) ? m.t - (K.late || 0.24) : s };
}

/** A howl: up from nothing, held, and falling away; the same for every screen. */
function howlOut(m, dist, low = 1) {
  const near = clamp(1.2 - (dist || 0) / 34, 0, 1);
  if (!near) return;
  const tone = m.game?.audio?.tone;
  if (!tone) return;
  m.game.audio.tone(300 * low, 1.1, 'sine', 0.07 * near, 190);
  m.game.audio.tone(470 * low, 0.9, 'triangle', 0.03 * near, -90);
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseWolf(m, dt, { t, hk = 0, look = 0, spd = 0, dist = 0 }) {
  const K = m.model.kind;
  const F = K.frame;
  const { parts: p, walk: W } = m.model;
  const B = (m.wolf ||= { low: 0, wag: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, blades: [{ x: 0, v: 0 }, { x: 0, v: 0 }], ears: 0, up: 0, does: 0, sing: m.hp < m.maxHp * 0.5 ? 9 : -1, P: {} });
  const C = carriage(m, dt, { t, look, breaths: 2.4, every: 3 });
  const { pace, run, gallop, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const hit = blowOf(m, B, K);
  const P = hit ? poseAt(hit.way, hit.s, m.blow.wind, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees, and does not fly.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < K.fly.from, seen: 0 });
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen) * (hit.way === K.fly.way && k[0] === 'H' ? 0 : 1);
  }
  const v = (k) => P[k] || 0;

  /* Half dead, it calls the rest of the pack down on whoever did it, once. */
  if (B.sing < 0 && m.hp < m.maxHp * 0.5) {
    B.sing = 0;
    if (!hit && m.serverAuthoritative) howlOut(m, dist, 0.9 * K.voice);
  }
  if (B.sing >= 0 && B.sing < 1.4) B.sing += dt;
  const call = /^(howl|roar)$/.test(st) ? ramp(0, 0.24, m.t) * (1 - ramp(0.8, 1.05, m.t)) : hit ? 0 : ramp(0.02, 0.24, B.sing) * (1 - ramp(0.9, 1.25, B.sing));

  /* Its habits. A shake starts at its head and runs out at its tail. */
  let habit = 0;
  const G = glance(m, t + 60, 9);
  if (calm) {
    let from = 0;
    let way = null;
    for (const h of K.habits) {
      if (h[1] && G.what >= from && G.what < from + h[0]) way = h;
      from += h[0];
    }
    B.habit = way || B.habit;
    habit = way ? ramp(0.02, way[3], G.into) * (1 - ramp(way[2], way[2] + 0.07, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 7);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit[1] : null;
  if (own) for (const k in own) P[k] = (typeof own[k] === 'function' ? own[k](G.into) : own[k]) * B.does;
  const sit = own ? v('sit') : 0;
  const lie = own ? v('lie') : 0;
  const scent = own ? v('scent') : 0;
  const shook = own ? v('shake') : 0;
  const howl = own ? v('howl') : 0;
  if (howl > 0.5 && B.sang !== floor((t + 60) / 9)) {
    B.sang = floor((t + 60) / 9);
    howlOut(m, dist, K.voice);
  }
  const sing = max(call, howl);

  /* How low it goes: down in a stalk as it closes, less as it runs. */
  const stalk = calm ? 0 : lerp(K.stalk, K.haste ?? 0.04, ramp(2.2, 4, spd));
  B.low += ((hit ? 0 : stalk * (1 - sing)) - B.low) * soon(dt, 6);
  const low = max(B.low, v('low'));
  const wiggle = hit && hit.way === K.fly.way ? ramp(-0.48, -0.4, hit.s) * (1 - ramp(-0.3, -0.26, hit.s)) * sin(t * 36) : 0;
  const quick = soon(dt, hit ? 46 : 13);
  const rear = v('rear') + call * 0.1 + sit * 0.66;
  const worry = v('worry') * sin(t * K.worry);
  const twist = v('twist') + C.yaw0 * 0.9 + worry * 0.05;
  const arch = v('arch') + 0.34 * C.spine;
  const shiver = (lag) => shook * sin(t * K.shiver - lag) * ramp(0, 1, shook * 1.6);

  /* Its body: up about its hips when it rears, and otherwise borne on all four. Sitting, it is the hips that go down. */
  const b = p.body;
  const pitch = C.pitch * 0.8 - rear - low * 0.04 - hk * 0.08;
  const back = -(F.loin[2] + F.rump[2] + F.thigh[2]) * (1 - sit);
  const up = (back * sin(rear) - low * K.low - sit * 2.5 - lie * F.lie) * U + C.rise * 1.1;
  b.position.y += (F.chest[1] * U + up - b.position.y) * soon(dt, 32);
  b.position.z += (F.chest[2] * U + v('fwd') - back * (1 - cos(rear)) * U - sit * 1.2 * U - b.position.z) * soon(dt, hit ? 40 : 14);
  ease(b, pitch + arch * 0.5, twist * 0.7, C.roll * 0.6 + v('roll') + shiver(1) * 0.12, soon(dt, hit ? 40 : 24));
  const sigh = C.breath * (0.012 + 0.018 * C.tired);
  b.scale.set(1 + sigh, 1 + sigh * 0.5, 1);
  // Its back: humped and hollowed at a gallop, and swung from side to side as it walks.
  ease(p.loin, -arch * 0.75 + rear * 0.12 - sit * 0.06, -twist * 0.7 + wiggle * 0.03, -C.roll * 0.8 + shiver(1.8) * 0.1, soon(dt, 26));
  ease(p.rump, -arch * 0.75 + rear * 0.2 - sit * 0.2, -twist * 0.5 + wiggle * 0.1, -C.roll * 0.8 + wiggle * 0.05 + shiver(2.6) * 0.1, soon(dt, 26));

  /* The shoulder blades: up when the leg under them bears it, and swung with the leg. */
  p.blades.forEach((s, i) => {
    const L = W.legs[i];
    const w = (W.phase + (W.run < 0.5 ? W.beats[0][i] : W.beats[1][i])) % 1;
    const stay = lerp(W.stay[0], W.stay[1], W.run);
    const reach = w < 1 - stay ? lerp(-1, 1, w / (1 - stay)) : lerp(1, -1, (w - 1 + stay) / stay);
    const bear = pace * (L.u < 1 ? -0.4 : 0.6) * (0.5 + 0.7 * low);
    const paw = i ? 'R' : 'L';
    const raised = min(1, v(`${paw}y`) * 1.4);
    s.position.y = (F.blade[1] + spring(B.blades[i], bear + low * 1.1 - raised * 0.5, 210, 21, dt)) * U;
    ease(s, -0.2 * reach * pace * (1 + low * 0.5) - raised * 0.3 - v(`${paw}z`) * 0.24 + sit * 0.3, 0, 0, soon(dt, 24));
  });

  /* Its feet: planted, but for those the pose has picked up. */
  const fly = hit && hit.way === K.fly.way && B.whole ? clamp((hit.s - K.fly.from) / (K.fly.to - K.fly.from), 0, 1) : 0;
  const flying = fly > 0 && fly < 1;
  W.air = flying ? ALWAYS : NEVER;
  W.busy = max(sit, lie, own ? v('foot') : 0) > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    if (i < 2) {
      const n = i ? 'R' : 'L';
      poseFoot(m.model, i, v(`${n}x`), v(`${n}y`), v(`${n}z`) - sit * 0.02 + lie * (i ? 0.4 : 0.47), v(`${n}t`));
    } else {
      L.lean = -0.5 * low - max(sit, lie) * 0.9;
      // The left one may be put to something of its own: scratching, `claws` of the time.
      const own = i & 1 ? 0 : 1;
      const at = own * v('claws') * sin(t * 44) * 0.07;
      poseFoot(m.model, i, sit * (i & 1 ? -0.05 : 0.05) + own * v('Kx'), v('Hy') + own * v('Ky') + at, v('Hz') + sit * 0.3 + lie * 0.34 + (i & 1 ? 0.05 : -0.02) * (flying ? 1 : 0) + own * v('Kz') - at, v('Ht') + own * v('Kt'));
    }
  });

  /* Its head, kept level while the rest of it moves; its jaw; its ears. */
  const hunt = calm ? 0 : 1 - ramp(0.2, 0.7, run) * 0.5;
  const down = -0.06 + 0.4 * low * hunt + 0.3 * hunt - 0.12 * C.high * (calm ? 1 : 0) + 0.1 * run;
  const nose = pitch + arch * 0.5;
  const sway = C.yaw * (1 - B.does);
  const smell = scent * sin(t * 2.3) * 0.26;
  ease(p.neck, down * (1 - sing) + v('neck') - nose * 0.75 - sing * 0.55 + scent * 0.03 * sin(t * 13), sway * 0.4 - twist * 0.35 + smell + worry * 0.24 + shiver(0.6) * 0.1, C.tilt * 0.4 + v('tilt') * 0.4 + shiver(0.5) * 0.16, soon(dt, hit ? 40 : 11));
  ease(p.head, 0.16 - down * 0.8 * (1 - sing) + v('head') - nose * 0.25 + C.nod * 0.2 - sing * 0.62 - hk * 0.26, sway * 0.5 - twist * 0.35 + smell * 0.6 + worry * 0.42, C.tilt + v('roll') * -0.5 + v('tilt') + worry * 0.16 + shiver(0) * 0.42, soon(dt, hit ? 44 : 13));
  const pant = C.tired * (0.26 + 0.09 * C.breath);
  const snarl = calm ? 0 : 0.16 + 0.05 * sin(t * 23) * ramp(-0.2, 0.7, sin(t * 0.9 + ownPhase(m)));
  const shut = hit && hit.s > 0 && hit.s < 0.36 ? 0 : 1;
  const gape = max(v('jaw') * 0.86, sing * (0.42 + 0.03 * sin(t * 26)), (0.1 + 0.02 * sin(t * 1.7)) * shut, pant * shut, snarl * shut, hk * 0.45);
  p.jaw.rotation.x += (gape - p.jaw.rotation.x) * (hit && hit.s > -0.04 ? soon(dt, 70) : quick);
  const flat = hit ? 1 : max(sing * 0.8, calm ? hk : 0.55);
  B.ears += (flat - B.ears) * soon(dt, 14);
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    ease(e, -0.95 * B.ears + C.ears[i] * 0.2 + scent * 0.16, side * (0.3 * B.ears + C.ears[i] * 0.4), -side * (0.34 * B.ears + 0.08) + shiver(0) * 0.5, soon(dt, 20));
  });

  /* Its hackles: up along its neck and withers when it means it. */
  B.up += ((calm ? hk : hit ? 1 : 0.8) - B.up) * soon(dt, 7);
  p.hackles.forEach((h, i) => {
    h.position.y = ((i ? F.mane : F.hackle)[1] - 1.5 + 1.5 * B.up) * U;
    h.rotation.x = 0.16 * B.up - 0.06 + (i ? 0.16 : 0);
    h.scale.y = 0.6 + 0.4 * B.up + shiver(1) * 0.1;
  });

  /* The tail: hung as it strolls, held out stiff behind it on the hunt, streaming as it runs, swept round it as it sits. */
  const out = max(calm ? 0 : 0.62, run * 0.7, flying ? 1 : 0, rear > 0.3 && !sit ? 0.6 : 0);
  const lift = spring(B.lift, out + v('tail') * 0.4 + sing * 0.1 * (1 - sit), 46, 9, dt);
  const wag = spring(B.wag, sin(t * 1.1 + ownPhase(m)) * 0.16 * (1 - run) + C.yaw0 * -3 + twist * 0.6 + sit * 0.9, 40, 7, dt);
  const twitch = calm ? 0.05 : hit ? 0.24 : 0.12;
  const beatT = sin(t * (calm ? 2.1 : 7)) * twitch;
  const level = [-0.12, 0.04, 0.06];
  p.tail.forEach((s, i) => {
    const wave = sin(a - i * 0.9) * 0.12 * run;
    ease(s, lerp(K.hang[i], level[i], clamp(lift, 0, 1.3)) - (i ? 0 : pitch * 0.7 * (1 - sit) - sit * 0.5) + wave, wag * (0.5 + 0.3 * i) + beatT * [0.2, 0.5, 0.9][i] + shiver(3.2 + i) * 0.3, 0, soon(dt, 20));
  });

  K.act?.(m, { B, C, hit, P, t, dt, run, sing, shook, dist, calm, own, into: G.into });
  // What its feet throw up at a run, and what it scrapes loose as it gathers itself.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.5) m.game?.fx?.dust?.(m.x, m.y, m.z, K.dust ? 3 : 1, gallop > 0.5 ? 1.1 : 0.6, K.dust);
  }
  for (const { R } of monsterEvents(m, 'dig', 8, abs(wiggle) > 0.1)) m.game?.fx?.dust?.(m.x - sin(m.yaw) * 0.7 + (R() - 0.5) * 0.4, m.y, m.z - cos(m.yaw) * 0.7 + (R() - 0.5) * 0.4, 2, 0.8, K.dust);
  return flying ? sin(fly * PI) * K.fly.high : 0;
}

/** Struck down: its forelegs go from under it, it rolls over on its side, runs a little and is still. Returns how high it lies. */
export function fallWolf(m, dt, u, side) {
  const { kind, root, parts: p, walk: W } = m.model;
  const F = kind.frame;
  const D = falling(u, kind.falls);
  const k = soon(dt, 17);
  const over = min(1, D.over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.26 * D.buckle * (1 - over), 0, 0, k);
  b.position.y += (lerp(F.chest[1] - 3.4 * D.buckle, F.flat, over) * U - b.position.y) * k;
  b.position.z += ((F.chest[2] + 3 * D.buckle) * U - b.position.z) * k;
  b.scale.set(1, 1, 1);
  ease(p.loin, 0.1 * D.limp, side * -0.08 * D.limp, 0, k);
  ease(p.rump, 0.16 * D.limp, side * -0.08 * D.limp, 0, k);
  ease(p.neck, lerp(-0.4, 0.1, D.limp), side * -0.04 * D.limp, 0, k);
  ease(p.head, lerp(-0.3, 0.2, D.limp), side * -0.04 * D.limp, side * -0.06 * D.limp, k);
  p.jaw.rotation.x += (lerp(0.8, 0.3, D.limp) - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, -0.7 * (1 - D.limp) - 0.2, 0, (i ? 1 : -1) * 0.2, k));
  p.hackles.forEach((h, i) => {
    h.position.y += (((i ? F.mane : F.hackle)[1] - 1.5) * U - h.position.y) * k;
    h.scale.y += (0.6 - h.scale.y) * k;
  });
  p.blades.forEach((s, i) => {
    s.position.y += (F.blade[1] * U - s.position.y) * k;
    ease(s, -0.2 * D.limp + (i ? 0.1 : -0.1), 0, 0, k);
  });
  p.tail.forEach((s, i) => ease(s, lerp(i ? 0.16 : 0.2, [-0.2, -0.1, 0.12][i], D.limp), side * [0.04, 0.05, 0.05][i] * D.limp, 0, k));
  W.legs.forEach((L, i) => {
    const kick = sin(u * 24 + i * 1.9) * D.kick * 0.5;
    const fore = i < 2;
    const down = D.buckle * (1 - over);
    const [hip, knee, foot, toes] = m.model.stand[i].map((r) => r * (1 - over));
    const under = (i & 1 ? 1 : -1) === side ? 1 : 0;
    ease(L.hip, (fore ? 0.06 - 0.36 * under : -0.6 + 0.3 * under) * D.limp + kick - (fore ? 0.9 : 0.4) * down + hip, 0, 0, k);
    ease(L.knee, (fore ? -0.6 + 0.3 * under : 0.9 - 0.3 * under) * D.limp + kick * 0.4 + (fore ? -0.5 : 0.8) * down + knee, 0, 0, k);
    ease(L.foot, (fore ? 0.6 : -0.5) * D.limp + (fore ? 0.6 * down : -0.3 * down) + foot, 0, 0, k);
    if (L.toes) ease(L.toes, 0.5 * D.limp + toes, 0, 0, k);
  });
  kind.drop?.(m, dt, { D, u, k, over, side });
  return over * kind.lies + 0.24 * Math.sqrt(max(0, sin(over * PI)));
}

/** What World 1 and the landing tour call (src/entities/forestAI.js): `warn` is how it glows as it winds up, `turns` what it goes to dust in. */
export const driveWolf = ({ warn, turns, falls }) => ({
  animate(m, dt, { t, hk, spd, lookSm, dist }) {
    if (m.stun > 0 && /^(snap|lunge|bite|pounce)wind$/.test(m.state) && !m.puppet) {
      m.clearWarn?.();
      Object.assign(m, { state: 'recover', t: 0, cd: 0.6 });
    }
    const rootY = poseWolf(m, dt, { t, hk, look: lookSm, spd, dist });
    if (/wind$/.test(m.state)) m.model.mat.emissive.setRGB(...warn(sin(t * 28)));
    return { rootY };
  },
  dead(m, dt, { u, side, bs, dissolve }) {
    const o = m.obj;
    o.rotation.set(0, m.yaw, side * min(1.03, falling(u, falls).over) * 1.5);
    o.position.set(m.x, m.y + fallWolf(m, dt, u, side) * bs, m.z);
    const k = dissolve(1, 0.6, turns, 4);
    o.scale.setScalar(bs * (1 - k * k));
  },
});
