import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { layHand, placed, wayOf } from '../../handTo.js';
import { buildMan, drift, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { plumb } from '../../plumb.js';
import { letFall } from '../letFall.js';
import { HARP, SKALD_AT, SKALD_BONES, SKALD_U, skaldForm } from '../skaldForm.js';

/**
 * How a Rimewake Skald goes about it (his body is src/entities/grand/skaldForm.js). There was one on every ship, to keep the stroke; and he keeps it.
 * He plays the whole time nobody is there: and leaves off, and lays his hand flat on the strings, and listens to the ice; or puts a peg right; or plays
 * it as it went on a good day, and beats time to it with his foot. For you he has two verses. He sweeps the strings, and what comes off them comes
 * at you; or he puts his head back and his hand up, and sings, until there is enough of the cold in it to throw. Struck down, he goes on his knees round
 * his harp, and the light goes out of his mouth and its strings together.
 */
const { cos, max, min, PI, sin } = Math;
const U = SKALD_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const THROW = { swing: 0.19, late: 0.02, past: 0.1, hold: 0.3, back: 0.55 };

const CALM = stance({ lean: 0.05, twist: -0.1, crouch: 0.006, rx: -0.55, ry: 0.55, rz: 0.12, re: -1.35, rb: 0, lx: -0.42, ly: -0.1, lz: 0.34, le: -1.35, sy: -0.3, sp: -0.12, sr: -0.16, z0: 0.05, z1: -0.05, hx: 0.12, hy: -0.2, hz: -0.08 });
const UP = stance({ lean: 0.12, twist: -0.22, turn: -0.1, crouch: 0.03, rx: -0.6, ry: 0.4, rz: 0.2, re: -1.3, lx: -0.7, ly: -0.1, lz: 0.4, le: -1.2, sy: -0.1, sp: -0.06, sr: -0.1, z0: -0.14, z1: 0.18, hx: 0.02, hy: 0.06, hz: 0 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** He stops it with the flat of his hand, and has his ear down to the ice. */
const hears = within(0.14, 0.28, 0.7, 0.84);
/** His hand is at the pegs: he turns one, tries the string, turns it back a little. */
const tunes = within(0.1, 0.22, 0.76, 0.88);
const tries = (u) => ramp(0.42, 0.46, u) * (1 - ramp(0.52, 0.57, u)) + ramp(0.66, 0.69, u) * (1 - ramp(0.73, 0.76, u));
/** As it went on a good day. */
const merry = within(0.08, 0.2, 0.84, 0.94);
const beat = (u) => u * PI * 2 * 9;

export const SKALD_KIND = {
  calm: CALM, up: UP, shots: ['sweeps', 'keens'],
  run: { lean: 0.2, crouch: 0.04, hx: -0.04 },
  habits: [
    ({ into: u }) => { const k = hears(u); return { lean: 0.05 + 0.34 * k, tip: 0.1 * k, crouch: 0.006 + 0.14 * k, hx: 0.12 + 0.3 * k, hy: -0.2 + 0.7 * k, hz: -0.08 + 0.3 * k, z0: 0.05 + 0.16 * k, z1: -0.05 - 0.1 * k }; },
    ({ into: u }) => { const k = tunes(u); return { hx: 0.12 - 0.3 * k, hy: -0.2 - 0.24 * k, hz: -0.08 - 0.16 * k + 0.2 * tries(u), lean: 0.05 - 0.05 * k, sr: -0.16 + 0.1 * k }; },
    ({ into: u }) => { const k = merry(u); const b = sin(beat(u)); return { lean: 0.05 - 0.08 * k + 0.05 * k * b, hx: 0.12 - 0.34 * k + 0.12 * k * max(0, b), roll: 0.06 * k * sin(beat(u) / 2), side: 0.03 * k * sin(beat(u) / 2), jaw: 0.42 * k * max(0, sin(u * 70)), u1: 0.05 * k * max(0, b), sr: -0.16 + 0.06 * k * sin(beat(u) / 2) }; },
  ],
  blows: {
    // Right across the strings; and it is off them.
    sweeps: [
      stance({ lean: -0.08, twist: 0.5, turn: 0.2, crouch: 0.07, rx: -0.9, ry: -0.25, rz: 1.15, re: -1.0, lx: -0.7, ly: -0.2, lz: 0.4, le: -1.15, sy: 0.05, sp: -0.14, sr: -0.22, z0: 0.24, z1: -0.24, hx: 0.12, hy: -0.12, jaw: 0.12 }, UP),
      stance({ lean: 0.3, tip: 0.06, twist: -0.42, turn: -0.2, crouch: 0.1, rx: -1.3, ry: 0.5, rz: -0.35, re: -0.7, lx: -0.75, ly: 0, lz: 0.6, le: -0.9, sy: -0.4, sp: 0.02, sr: 0, z0: -0.24, z1: 0.38, hx: -0.06, hy: 0.14, jaw: 0.5 }, UP), THROW,
    ],
    // Up with it, out of his mouth and over his hand; and down.
    keens: [
      stance({ lean: -0.2, tip: -0.05, twist: 0.24, turn: 0.1, crouch: -0.02, rx: -2.75, ry: 0, rz: 0.34, re: -0.35, lx: -0.2, ly: 0.1, lz: 0.75, le: -0.95, sy: -0.55, sp: 0.1, sr: -0.4, z0: 0.24, z1: -0.22, hx: -0.5, hy: 0.1, jaw: 0.75 }, UP),
      stance({ lean: 0.42, tip: 0.12, twist: -0.36, turn: -0.14, crouch: 0.12, rx: -1.15, ry: 0, rz: -0.1, re: -0.12, lx: -0.3, ly: -0.2, lz: 1.05, le: -0.85, sy: -0.7, sp: 0.1, sr: -0.3, z0: 0.42, z1: -0.34, hx: 0, hy: 0.12, jaw: 0.4 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.3, crouch: 0.08, rx: -0.7, ry: 0, rz: 1.1, re: -0.8, lx: -0.6, ly: 0, lz: 0.7, le: -1.2, sy: -0.5, sr: -0.4, z0: 0.14, z1: -0.3, hx: -0.4, hy: 0.4, hz: 0.24, jaw: 0.4 }, CALM),
  beat: { breaths: 0.6, every: 7.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = songOf(m);
    const u = C.into ?? 0;
    const own = SKALD_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    B.up = m.man?.up || 0;
    B.free = lerp(B.free, s != null || (C.hk || 0) > 0.1 || m.state === 'stagger' ? 1 : 0, soon(dt, s != null ? 14 : 5));
    if (s != null) B.last = blow;
    plays(m, own, u);
    hangs(m, dt, C);
    shards(m, dt, s, wind, blow);
    lights(m, dt, C, { s, wind, blow, own, u });
    sheds(m, C, s, wind, blow);
  },
  fall: { way: 1, knees: 0.7, down: 1.5, gone: 4.2, drop: null },
  fallen: (m, dt, u) => hushes(m, dt, u),
};
/** What he keeps from one frame to the next. */
const songOf = (m) => (m.song ||= { up: 0, free: 0, light: 0.8, rung: 0, last: 'sweeps', at: new Vector3() });

const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _q = new Quaternion();
const X = new Vector3(1, 0, 0);
const SIDES = ['L', 'R'];

/** His right hand is on the strings, and goes over them; or at a peg; or flat on them. */
function plays(m, own, u) {
  const B = songOf(m);
  const p = m.model.parts;
  const w = 1 - smooth(clamp(B.free, 0, 1));
  if (w < 0.002) return;
  const t = clock(m);
  const [hush, peg, gay] = [own[0] * hears(u), own[1] * tunes(u) * (1 - tries(u)), own[2] * merry(u)];
  const quick = gay > 0.02 ? sin(beat(u)) : 0;
  let x = HARP.x + 1.3 * sin(t * 2.1) * (1 - gay) + 2.2 * quick * gay;
  let y = 1.5 + 2.6 * sin(t * 0.7) + 1.2 * sin(t * 2.1 + 1) - 2 * gay;
  let z = 3 + 0.7 * max(0, cos(t * 2.1)) * (1 - gay);
  x = lerp(x, HARP.x + 0.4, hush);
  y = lerp(y, 1, hush);
  z = lerp(z, 2.7, hush);
  x = lerp(x, HARP.x + 1.8 + 0.2 * sin(u * 90) * peg, peg);
  y = lerp(y, HARP.yoke + 0.6, peg);
  z = lerp(z, 2.6, peg);
  B.plays = w * (1 - hush) * (1 - peg);
  layHand(m, 'R', placed(m, p.shield, _a, x * U, y * U, z * U), wayOf(m, p.shield, _d, -1, 0.35, -0.12), wayOf(m, p.shield, _p, -0.1, 0.1, -1), w, 3 * U, 0.9);
}
function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [i, k] of SIDES.entries()) plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.04 + fb * 0.8 + 0.03 * sin(t * 1.2 + i * 2), z: lr * 0.7, stiff: 46, damp: 4.6 });
  // His cloak hangs from his shoulders, whatever he does under it, and stands out behind him as he goes.
  const lean = p.hip.rotation.x + p.body.rotation.x;
  plumb(m, 'cloak', p.cloak, dt, { x: clamp(0.04 + max(0, fb) * 0.62 + max(0, lean) * 0.12, 0, 0.8), z: lr * 0.5, low: -0.2, high: 1.1, stiff: 40, damp: 5.4 });
}

/** By strokes: where it is growing, and how much of it there is. */
function shards(m, dt, s, wind, blow) {
  const B = songOf(m);
  const { shard, handR, shield, gun } = m.model.parts;
  const who = blow || B.last;
  if (who === 'keens') { placed(m, handR, _a, 0, -5 * U, 0); _a.y += 4 * U; } else placed(m, shield, _a, HARP.x * U, 5 * U, 7 * U);
  gun.position.copy(_a);
  B.at.copy(_a);
  const k = s != null && s < 0.02 ? ramp(-wind * 0.86, -0.16, s) : 0;
  shard.visible = k > 0.02;
  if (!shard.visible) return;
  shard.position.copy(_a);
  shard.scale.setScalar(k * (1 + 0.05 * sin(clock(m) * 30) * ramp(-0.4, -0.1, s)));
  // It hangs with its point up, and comes over to you.
  const over = who === 'keens' ? lerp(0.1, PI / 2, ramp(-0.18, -0.02, s)) : lerp(0.5, PI / 2, ramp(-wind * 0.7, -0.24, s));
  shard.quaternion.setFromAxisAngle(X, over).multiply(_q.setFromAxisAngle(_v.set(0, 1, 0), clock(m) * 3));
}
const TIP = [0xc8fff6, 0x62e8e0, 0xdcf6ff];
function lights(m, dt, C, { s, wind, blow, own, u }) {
  const B = songOf(m);
  const t = clock(m);
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.08, s) : 1 - ramp(0, 0.45, s);
  const quiet = own[0] * hears(u);
  const to = (0.78 + 0.12 * sin(t * 2.1) * (B.plays || 0) + 0.7 * coil + 0.25 * own[2] * merry(u)) * (1 - 0.6 * quiet) * (1 - 0.7 * clamp(C.hk || 0, 0, 1));
  B.light += (to - B.light) * soon(dt, 9);
  m.model.fire.color.setScalar(max(0.02, B.light));
  // The strings shake as they are struck.
  B.rung = blow === 'sweeps' && s != null && s >= -0.02 && s < 0.05 ? 1 : B.rung * (1 - soon(dt, 3.4));
  const { strings } = m.model.parts;
  strings.position.x = (0.16 * B.rung * sin(t * 71) + 0.05 * (B.plays || 0) * sin(t * 47)) * U;
  strings.position.z = 0.12 * B.rung * cos(t * 63) * U;
}
function sheds(m, C, s, wind, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(_v.set(x * U, y * U, z * U));
  // Cold comes off the hem of him; and a note, now and then, off the strings.
  for (const { R } of monsterEvents(m, 'mist', 2 + 6 * C.pace)) { const a = R() * PI * 2; at(p.hip, sin(a) * 8, -28 + 2 * R(), cos(a) * 8); g.fx.emit(_v.x, _v.y, _v.z, sin(a) * 0.3, 0.08, cos(a) * 0.3, 0xb8d8e4, 0.07 + 0.05 * R(), 1.4, -0.03); }
  for (const { R } of monsterEvents(m, 'notes', 3.2, (songOf(m).plays || 0) > 0.6)) { at(p.shield, HARP.x + (R() - 0.5) * 4, 4 * R(), 2.4); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.5 + 0.4 * R(), (R() - 0.5) * 0.5, TIP[(R() * 3) | 0], 0.035 + 0.03 * R(), 1.3, -0.12); }
  if (s == null) return;
  const B = songOf(m);
  if (s < 0) {
    m.model.root.localToWorld(_v.copy(B.at));
    g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0x62e8e0, 1 + 1.6 * ramp(-wind, 0, s), 0.28 * ramp(-wind, 0, s));
    const [x, y, z] = [_v.x, _v.y, _v.z];
    for (const { R } of monsterEvents(m, 'gathers', 46, s > -wind * 0.85 && s < -0.06)) {
      if (blow === 'keens' && R() < 0.5) { at(p.head, 0, 2.6, 5); g.fx.emit(_v.x, _v.y, _v.z, (x - _v.x) * 2.6, (y - _v.y) * 2.6, (z - _v.z) * 2.6, TIP[(R() * 2) | 0], 0.05, 0.38, 0); continue; }
      const a = R() * PI * 2;
      g.fx.emit(x + sin(a) * 0.8, y + (R() - 0.4) * 0.9, z + cos(a) * 0.8, -sin(a) * 2, -(R() - 0.4) * 2, -cos(a) * 2, TIP[(R() * 3) | 0], 0.05, 0.36, 0);
    }
    return;
  }
  if (s > 0.3 || m.sentN === m.stateN) return;
  m.sentN = m.stateN;
  p.gun.getWorldPosition(_v);
  g.fx.burst?.(_v.x, _v.y, _v.z, TIP, 14, 3, 0.07, 0.4);
  g.vfx?.ring?.(_v.x, _v.y, _v.z, { axis: 'cam', color: 0x9fdcf4, r0: 0.1, r1: 1, life: 0.26, thick: 0.1 });
}

/** The last of it: his hand comes off it, the harp stands a moment and goes over, and there is no light in either of them. */
function hushes(m, dt, u) {
  const p = m.model.parts;
  const g = m.game;
  p.shard.visible = false;
  m.model.fire.color.setScalar(max(0.02, 0.9 * (1 - ramp(0.3, 1.5, u)) * (0.75 + 0.25 * sin(u * 26))));
  if (p.jaw) p.jaw.rotation.x = 0.5 * ramp(0.1, 0.4, u) * (1 - 0.6 * ramp(1, 1.6, u));
  hangs(m, dt, { a: 0, pace: 0, hk: 0 });
  // (On his face, it is all on top of him.)
  p.cloak.rotation.x += (0.02 - p.cloak.rotation.x) * smooth(ramp(0.8, 1.4, u));
  for (const k of SIDES) p[`sleeve${k}`].rotation.x *= 1 - ramp(0.9, 1.5, u);
  const end = (m.songEnd ||= {});
  const once = (key, when) => u >= when && !end[key] && (end[key] = true);
  if (letFall(m, 'harp', p.shield, u, { from: 0.5, long: 0.75, to: [-0.95, 0.07, 0.5], turn: [-PI / 2, 0.5, 0], rock: 0.12 }) && once('harp', 0)) {
    p.shield.getWorldPosition(_v);
    g?.fx?.burst?.(_v.x, _v.y + 0.1, _v.z, TIP, 16, 2.6, 0.06, 0.6);
    g?.vfx?.debris?.(_v.x, _v.y + 0.1, _v.z, { color: [0xdcf6ff, 0x9fdcf4, 0x62aece], count: 14, speed: 2.6, up: 3, size: [0.05, 0.15], life: 1.6 });
  }
  if (once('down', 1.4)) { p.body.getWorldPosition(_v); g?.fx?.dust?.(_v.x, m.y, _v.z, 10, 2, 0xc4dae6); }
  for (const { R } of monsterEvents(m, 'leaves', 16, u > 0.3 && u < 1.6)) { p.head.getWorldPosition(_v); g?.fx?.emit?.(_v.x + (R() - 0.5) * 0.3, _v.y, _v.z + (R() - 0.5) * 0.3, 0, 0.8 + R(), 0, TIP[(R() * 3) | 0], 0.05, 1.2, -0.3); }
}

export function buildRimeSinger() {
  const model = buildMan(skaldForm(), {
    unit: U, bones: SKALD_BONES, burns: true, fists: true, kind: SKALD_KIND, shield: 'harp', skirts: 'skirts', skirtTop: -1, jaw: [0, 2.4, 0.4],
    hem: { stiff: 44, damp: 5.5, wide: 0.22, long: true }, cloths: { cloak: { top: -3, stiff: 34, damp: 5.4, behind: true } }, gait: { stride: 0.7, lift: 0.05, swing: 0.25 },
    extra(p, hang) {
      p.cloak = hang(p.body, SKALD_AT.cloak, 'cloak');
      for (const k of SIDES) p[`sleeve${k}`] = hang(p[`elbow${k}`], SKALD_AT.sleeve, 'sleeve');
      p.strings = hang(p.shield, [0, 0, 0], 'strings');
      p.shard = hang(p.hip.parent, [0, 40, 14], 'shard');
      p.shard.visible = false;
      p.gun = hang(p.hip.parent, [0, 40, 14], null);
      p.gun.userData.muzzle = [0, 0, 0];
    },
  });
  model.fire.toneMapped = false;
  // For a picture of him as he is built: with his hand on it.
  const still = { model, obj: model.root, yaw: 0, avx: 0, avz: 0, phase: 0, t: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  plays(still, [0, 0, 0], 0);
  for (let i = 0; i < 40; i++) hangs(still, 0.05, { a: 0, pace: 0, hk: 0 });
  return model;
}
