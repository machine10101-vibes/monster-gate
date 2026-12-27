import { Euler, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { HELL } from '../data/pitTyrant.js';
import { clamp, lerp, ramp, smooth, soon, spring, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { giveChains, hangChains } from './chainHang.js';
import { CELL, DRAG, GAOLER_AT, GAOLER_BONES, GAOL_U, GLAIVE, RINGS_AT, chainWardenForm } from './chainWardenForm.js';
import { clock } from './elfRig.js';
import { dropHeld, placeOf, reachTo } from './fighterMoves.js';
import { stirDrape } from './drape.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How Krazhul, the Chain-Warden, goes about it (his body is src/entities/chainWardenForm.js). He is never off duty: on one arm he has a cell with
 * somebody in it, and behind him he drags the chains for whoever is next. He comes straight over and down with the glaive, or reaches
 * out and hauls you in by the hook on the back of it, or he brings the cell down on you, door, prisoner and all. The key round his neck
 * fits nothing in the Hellmaw, and he has tried. He would only have had to hang his head.
 */
const { sin, cos, max, min, hypot, atan2, exp, PI } = Math;
const U = GAOL_U;

const CALM = stance({ lean: 0.06, twist: 0.06, turn: 0.03, crouch: 0.03, rx: -0.32, ry: -0.07, rz: 0.4, re: -0.6, rb: -1.54, ra: 0.07, rr: 0, lx: -0.04, ly: 0.1, lz: 0.34, le: -0.42, sy: -0.4, x0: -0.06, z0: 0.05, x1: 0.06, z1: -0.05, hx: 0.06 });
const UP = stance({ lean: 0.26, twist: 0.36, turn: 0.16, crouch: 0.1, rx: 0.3, ry: 0, rz: 0.88, re: -1.54, rb: -0.68, ra: -0.14, rr: 0, lx: -0.72, ly: -0.1, lz: 0.31, le: -0.5, sy: 0.2, sp: 0.06, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.22, hx: 0 }, CALM);

/* What he gets up to, each by how far into it he is, 0 to 1. */
/** The cell set down, the key off his neck and into its lock, and that is not it either. */
const TRY = { sets: [0.1, 0.24], takes: [0.24, 0.32], goes: [0.35, 0.43], turns: [0.46, 0.58], looks: [0.61, 0.67], drops: [0.76, 0.8], lifts: [0.8, 0.93] };
const tries = {
  down: (u) => ramp(...TRY.sets, u) * (1 - ramp(...TRY.lifts, u)),
  has: (u) => u > TRY.takes[1] && u < TRY.drops[0],
  /** His hand: at the key, at the lock, before his face. */
  key: (u) => ramp(TRY.sets[1] - 0.04, TRY.takes[1], u) * (1 - ramp(TRY.drops[0], TRY.drops[1] + 0.02, u)),
  lock: (u) => ramp(...TRY.goes, u) * (1 - ramp(TRY.turns[1], TRY.looks[0] + 0.02, u)),
  look: (u) => ramp(TRY.turns[1] + 0.01, TRY.looks[1], u) * (1 - ramp(TRY.drops[0] - 0.05, TRY.drops[0], u)),
  turn: (u) => (u > TRY.turns[0] && u < TRY.turns[1] ? sin(((u - TRY.turns[0]) / (TRY.turns[1] - TRY.turns[0])) * PI * 6) : 0),
};
/** Whoever is in there has been making a noise; he shakes it until it stops. */
const SHAKE = { noise: [0.08, 0.27], from: 0.34, to: 0.6 };
const shakes = (u) => (u > SHAKE.from && u < SHAKE.to ? sin(((u - SHAKE.from) / (SHAKE.to - SHAKE.from)) * PI * 8) * ramp(SHAKE.from, SHAKE.from + 0.03, u) * (1 - ramp(SHAKE.to - 0.04, SHAKE.to, u)) : 0);
/** The point of the hook, under the edge of what he has on his face: three heaves, and it slips. */
const HEAVES = [0.36, 0.47, 0.58];
const SLIPS = 0.64;
const heave = (u) => (u > SLIPS ? 0 : HEAVES.reduce((k, at) => max(k, ramp(at - 0.045, at, u) * (1 - ramp(at + 0.02, at + 0.06, u))), 0));
/** The butt of the glaive on the floor, for silence. */
const THUMPS = [0.36, 0.46, 0.62];
const raises = (u) => THUMPS.reduce((k, at) => max(k, ramp(at - 0.09, at - 0.035, u) * (1 - ramp(at - 0.03, at, u) ** 2)), 0) * (u < THUMPS[2] ? 1 : 0);

export const GAOLER_KIND = {
  calm: CALM, up: UP, plain: ['overhead', 'side', 'lunge'],
  run: { lean: 0.44, twist: 0.3, crouch: 0.07, hx: -0.1 },
  habits: [
    ({ into: u }) => { const [d, l] = [tries.lock(u), tries.look(u)]; return { lean: 0.1 + 0.36 * d, twist: -0.1 - 0.16 * d, crouch: 0.03 + 0.09 * max(d, 0.7 * (1 - ramp(0.24, 0.3, u)), ramp(TRY.lifts[0] - 0.02, TRY.lifts[0] + 0.04, u)), hx: 0.3 + 0.2 * d - 0.1 * l, hy: -0.4 + 0.34 * l, hz: 0.24 * l, lx: -0.1, lz: 0.4, le: -0.6 }; },
    ({ into: u }) => { const k = ramp(0.24, SHAKE.from, u); const q = shakes(u); return { lean: 0.05 - 0.05 * k + 0.05 * q, twist: 0.06 + (LIFTS.twist - 0.06) * k + 0.1 * q, crouch: 0.04, lx: lerp(-0.04, LIFTS.lx, k) + 0.2 * q, ly: lerp(0.1, LIFTS.ly, k), lz: lerp(0.34, LIFTS.lz, k), le: lerp(-0.42, LIFTS.le, k) - 0.24 * q, sy: lerp(-0.4, LIFTS.sy, k) + 0.12 * q, sp: 0.2 * q, sr: 0.1 * q, hx: 0.06 + 0.06 * k + 0.05 * q, hy: -0.42 }; },
    ({ into: u }) => { const h = heave(u); const off = ramp(SLIPS, SLIPS + 0.015, u) * (1 - ramp(SLIPS + 0.03, SLIPS + 0.1, u)); return { ...PRISE, lean: 0.04 + 0.14 * h - 0.14 * off, crouch: 0.04 + 0.04 * h, hx: 0.1 + 0.3 * h - 0.45 * off, hz: 0.12 * h, rz: PRISE.rz + 0.12 * h + 0.4 * off }; },
    ({ into: u }) => { const k = raises(u); return { ...THUMP, rx: THUMP.rx - 0.44 * k, re: THUMP.re - 0.4 * k, lean: 0.02, hx: -0.04 - 0.06 * k, hy: 0.5 * sin((u - 0.3) * 9) * ramp(0.64, 0.7, u), crouch: 0.03 - 0.02 * k }; },
  ],
  blows: {
    // Straight over and down.
    overhead: [
      stance({ lean: -0.16, twist: 0.3, turn: 0.12, crouch: 0.05, rx: -2.26, ry: -0.3, rz: -0.2, re: -0.67, rb: -2.16, ra: 0.33, rr: 0, lx: 0, ly: 0.2, lz: 0.6, le: -0.9, sy: -0.4, z0: 0.24, z1: -0.24, hx: -0.12 }, UP),
      stance({ lean: 0.62, tip: 0.2, twist: -0.2, turn: -0.08, crouch: 0.17, fwd: 0.06, rx: -1.36, ry: 0.03, rz: -0.19, re: -0.33, rb: 0.4, ra: 0.02, rr: 0, lx: 0.5, ly: 0.1, lz: 0.6, le: -0.9, sy: -0.6, z0: 0.4, z1: -0.32, hx: -0.24 }, UP), { swing: 0.17, past: 0.04, hold: 0.4, back: 0.7 },
    ],
    // Out past you, and home again with you on the hook.
    side: [
      stance({ lean: 0.46, twist: -0.5, turn: -0.2, crouch: 0.12, fwd: 0.12, rx: -1.59, ry: -0.34, rz: 0.23, re: -0.78, rb: 0.85, ra: -0.27, rr: 2.83, lx: 0.5, ly: 0.2, lz: 0.7, le: -0.9, sy: -0.8, z0: 0.1, z1: 0.24, hx: -0.12 }, UP),
      stance({ lean: 0.06, twist: 0.7, turn: 0.4, crouch: 0.16, fwd: -0.14, rx: -0.57, ry: -0.7, rz: 0.23, re: -1.44, rb: 0.44, ra: -0.27, rr: 2.93, lx: -0.5, ly: 0.2, lz: 0.4, le: -0.9, sy: 0.1, z0: 0.34, z1: -0.3, hx: 0, hy: -0.3 }, UP), { swing: 0.24, late: 0.03, past: 0.18, hold: 0.36, back: 0.7 },
    ],
    // The cell, up over his head and down on its foot.
    lunge: [
      stance({ lean: -0.2, twist: -0.24, turn: -0.12, crouch: 0.03, rx: 0.4, ry: 0, rz: 0.7, re: -1, rb: -0.6, ra: 0.5, rr: 0, lx: -2.18, ly: 0.57, lz: -0.2, le: -0.75, sy: -0.28, sp: -0.93, z0: -0.1, z1: 0.2, hx: -0.2 }, UP),
      stance({ lean: 0.56, tip: 0.2, twist: 0.4, turn: 0.2, crouch: 0.18, fwd: 0.08, rx: 0.6, ry: 0, rz: 0.7, re: -1.1, rb: -0.5, ra: 0.6, rr: 0, lx: -1.1, ly: 0.34, lz: 0.17, le: -0.43, sy: 0.04, sp: 0.15, z0: 0.46, z1: -0.34, hx: -0.2 }, UP), { swing: 0.18, past: 0, hold: 0.44, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.18, twist: 0.4, turn: 0.16, crouch: 0.1, rx: 0.4, ry: 0, rz: 1, re: -1, rb: -1.1, ra: 0.5, rr: 0, lx: -0.9, ly: 0.2, lz: 0.5, le: -1.1, sy: 0.2, sp: -0.2, sr: 0.2, z0: 0.24, z1: -0.34, hx: 0.24, hy: -0.4, hz: 0.2 }, CALM),
  beat: { breaths: 1, every: 7, slouch: 0.04 },
  each(m, dt, C, s, wind, blow) {
    const down = rests(m, C);
    keyed(m, dt, C);
    if (down) stays(m);
    jingles(m, dt, C);
    dwells(m, dt, C, s, wind, blow);
    burns(m, dt, C, s, wind, blow);
    m.model.fighter.weapon.sunk = blow === 'overhead' && s != null ? 0.06 * ramp(-0.05, 0, s) * (1 - ramp(0.5, 0.8, s)) : 0;
    sheds(m, C, s, blow);
  },
  fall: { way: 1, knees: 0.7, down: 2.95, gone: 4, drop: null },
  fallen: letOut,
};
/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === GAOLER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _a = new Vector3();
const _e = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const _u = new Quaternion();
const _m = new Matrix4();
const _n = new Matrix4();
const ONE = new Vector3(1, 1, 1);
const Y = new Vector3(0, 1, 0);
const at = (o, [x, y, z]) => o.set(x * U, y * U, z * U);
/** How high the floor is, in the model as it stands. */
const floorOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/* ------------------------------------------------------------ the cell ------------------------------------------------------------ */

/** Where he stands it to try its lock, and which way it faces. */
const STOOD = { x: -14.5, z: 10, yaw: 0.8 };
/** Its foot, under the bar he has it by. */
const FOOT = 14.5;
/** Where the cell is, in the model: the bar in his fist, or on the floor and his hand free. */
function rests(m, C) {
  const { parts: p, root } = m.model;
  p.shield.position.set(0, -GAOLER_BONES.grip * U, 0);
  const k = smooth(habitOf(m, 0) * tries.down(C.into));
  const at = (m.cellAt ||= new Matrix4());
  placeOf(p.shield, root, at);
  if (k > 0) {
    at.decompose(_a, _q, _e);
    at.compose(_a.lerp(_v.set(STOOD.x * U, FOOT * U + floorOf(m), STOOD.z * U), k), _q.slerp(_r.setFromAxisAngle(Y, STOOD.yaw), k), ONE);
  }
  // It comes down on the floor, never through it.
  const e = at.elements;
  let low = 0;
  for (const c of CORNERS) low = min(low, e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - floorOf(m));
  e[13] -= low;
  return k > 0 || low < 0;
}
/** And there it stays, whatever his arm goes on to do. */
function stays(m) {
  const { parts: p, root } = m.model;
  _m.copy(m.cellAt).premultiply(placeOf(p.elbowL, root, _n).invert()).decompose(p.shield.position, p.shield.quaternion, _e);
}
/** The corners of its foot, from the bar. */
const CORNERS = [-1, 1].flatMap((x) => [CELL.back - 0.4, CELL.front + 1].map((z) => new Vector3(x * (CELL.wide + 1.2) * U, -FOOT * U, z * U)));
/** From the bar he holds: the lock of its door, and where the bow of a key is that is in it. */
const LOCK = [4.1, -4.4, CELL.front + 1.6];
const BOW = [3.6, 1.6, CELL.front + 7.4];

/* ------------------------------------------------------------ the key ------------------------------------------------------------ */

const PALM = 3.2 * U;
/** From his wrist, where the bow of the key is in his fingers. */
const PINCH = [1.4, -4.6, 1.6];
function keyed(m, dt, C) {
  const { model } = m;
  const { parts: p, root } = model;
  const u = C.into;
  const on = smooth(habitOf(m, 0));
  // Hung from his collar, it swings; leaning, he has it dangling before him.
  const back = p.hip.rotation.x + p.body.rotation.x;
  const [fb, lr] = drift(m, C, clock(m), 1.2);
  swing(m, 'token', p.token, dt, { x: clamp(-back - fb, -1, 0.06), z: lr - p.body.rotation.z, stiff: 46, damp: 4 });
  at(p.token.position, GAOLER_AT.token);
  if (!(on > 0)) return;
  // To the key, to the lock, before his eyes, and let fall.
  const [lock, look] = [tries.lock(u), tries.look(u)];
  placeOf(p.body, root, _n).invert();
  at(_a, [0, GAOLER_AT.token[1] - 4, GAOLER_AT.token[2] + 0.6]);
  at(_v, BOW).applyMatrix4(m.cellAt).applyMatrix4(_n);
  _a.lerp(_v, smooth(lock));
  at(_v, [-3.4, GAOLER_BONES.neck[1] + 0.6, 17]);
  _a.lerp(_v, smooth(look));
  const w = on * smooth(tries.key(u));
  reachTo(model, _a, w, 0.7, PALM);
  if (!tries.has(u)) return;
  // It is where his fingers are, its bit to the lock, and turns there as far as it will go.
  placeOf(p.handL, p.body, _m);
  // Called away in the middle of it he lets it drop.
  _p.copy(at(_e, PINCH).applyMatrix4(_m)).lerp(at(_v, BOW).applyMatrix4(m.cellAt).applyMatrix4(_n), ramp(0.7, 1, lock));
  p.token.position.lerp(_p, ramp(0.6, 1, on));
  _w.set(0, -1, 0.1);
  at(_v, LOCK).applyMatrix4(m.cellAt).applyMatrix4(_n);
  const inward = _v.sub(p.token.position).normalize();
  _w.lerp(inward, lock).normalize();
  _q.setFromUnitVectors(_e.set(0, -1, 0), _w).multiply(_r.setFromAxisAngle(Y, 0.9 * tries.turn(u) + 1.2 * look * sin((u - TRY.looks[0]) * 40)));
  p.token.quaternion.slerp(_q, ramp(TRY.takes[1], TRY.takes[1] + 0.03, u) * ramp(0.6, 1, on));
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

function jingles(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t, 1.1);
  const thud = habitOf(m, 3) * THUMPS.reduce((k, a) => max(k, C.into >= a ? 1 - ramp(a, a + 0.05, C.into) : 0), 0);
  swing(m, 'keys', p.keys, dt, { x: -p.hip.rotation.x - fb + 0.3 * thud, z: 0.1 + max(0, lr), stiff: 60, damp: 4 });
  // The shackles on the back of the blade fall whichever way is down.
  placeOf(p.hand, m.model.root, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  _e.set(0, -1, 0).applyQuaternion(_q);
  const R = (m.rings ||= p.rings.map(() => ({ x: 1.5, v: 0, to: 1.5 })));
  if (hypot(_e.y, _e.z) > 0.2) for (const r of R) r.to = clamp(atan2(-_e.z, -_e.y), -PI, PI);
  p.rings.forEach((o, i) => {
    // As far round as the blade lets them.
    const to = R[i].to < -1.2 ? 2.7 : clamp(R[i].to, 0.45, 2.7);
    o.rotation.x = clamp(spring(R[i], to, 80 + 18 * i, 4 + i * 0.6, dt), 0.3, 2.85);
  });
}

/* ------------------------------------------------------------ whoever is in there ------------------------------------------------------------ */

/** It looks out, and rattles the bars when he is not looking; it gets down out of sight when he is about to do something; and it is delighted when he is hurt. */
function dwells(m, dt, C, s, wind, blow) {
  const p = m.model.parts;
  const t = clock(m);
  const u = C.into;
  const up = m.man?.up || 0;
  const [tried, shook, , rolled] = [0, 1, 2, 3].map((n) => habitOf(m, n));
  const D = (m.inmate ||= { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, hide: 0, yaw: 0, nod: 0, gate: { x: 0, v: 0 } });
  const shake = shook * shakes(u);
  const hurt = max(clamp(C.hk, 0, 1), m.state === 'stagger' ? 1 : 0);
  // Every so often it has a go at the bars.
  const tugs = max(shook * ramp(...SHAKE.noise, u) * (1 - ramp(SHAKE.noise[1], SHAKE.noise[1] + 0.03, u)) * ramp(SHAKE.noise[0], SHAKE.noise[0] + 0.02, u), (1 - shook) * (1 - rolled) * (1 - tried) * (s == null ? 1 : 0) * ramp(0.72, 0.86, sin(t * 0.8) * sin(t * 0.33 + 1)), hurt * 0.8);
  const cowers = max(s == null ? 0 : blow === 'lunge' ? ramp(-wind, -wind * 0.6, s) * (1 - ramp(0.7, 1.2, s)) : 0.4 * ramp(-wind, -0.1, s), shook * ramp(SHAKE.noise[1] + 0.02, SHAKE.from, u) * (1 - ramp(0.72, 0.8, u)), rolled * ramp(THUMPS[0], THUMPS[0] + 0.02, u) * (1 - ramp(0.76, 0.86, u)), 0.16 * up);
  D.hide += (cowers * (1 - hurt) - D.hide) * soon(dt, cowers > D.hide ? 16 : 3);
  const rattle = tugs * sin(t * 31);
  const X = spring(D.x, -shake * 1.6 - (m.yawRate || 0) * 0.3, 160, 9, dt);
  const yUp = spring(D.y, 0.5 * hurt * Math.abs(sin(t * 13)) + (blow === 'lunge' && s != null && s > 0 && s < 0.2 ? 0.7 : 0), 220, 12, dt);
  const [x, y, z] = GAOLER_AT.inmate;
  p.inmate.position.set((x + clamp(X, -1.4, 1.4)) * U, (y + yUp - 1.6 * D.hide) * U, (z + 0.24 * rattle - 3 * D.hide) * U);
  // What it looks at: whoever is there; the key; and the hole in the front of him that it is made for.
  const wanders = 0.5 * sin(t * 0.7) + 0.3 * sin(t * 1.9 + 1);
  const seen = tried * (tries.look(u) + tries.lock(u));
  const yaw = lerp(wanders * (1 - up) + 0.12 * wanders, 0.2 - 0.55 * tries.look(u), min(1, seen));
  const nod = lerp(0.05 * sin(t * 2.1), 0.3 * tries.lock(u) - 0.5 * tries.look(u), min(1, seen));
  D.yaw += (yaw - D.yaw) * soon(dt, 6);
  D.nod += (nod - D.nod) * soon(dt, 7);
  p.inmate.rotation.set(D.nod + 0.1 * rattle, D.yaw, 0.1 * X);
  // The door knocks in its frame.
  const turned = tried * Math.abs(tries.turn(u)) * 0.6;
  const G = spring(D.gate, -0.045 * max(0, rattle) - 0.05 * Math.abs(shake) - 0.03 * turned, 900, 34, dt);
  p.gate.rotation.y = min(0, G);
  D.tugs = tugs;
}

/* ------------------------------------------------------------ the fire in him ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.14 * hot), k * (1 + 0.3 * hot));
/** He has not been able to open his mouth for nine hundred years: it shows through the slots, brighter with every breath. */
function burns(m, dt, C, s, wind) {
  const { fire, eyes, ember, forge, parts: p } = m.model;
  const t = clock(m);
  const up = m.man?.up || 0;
  const coil = s == null || s > 0 ? 0 : ramp(-wind, -0.05, s);
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.5, s);
  const hurt = clamp(C.hk, 0, 1);
  const B = (m.burns ||= { k: 0.6, w: 0.6, v: 0, x: 0 });
  const effort = max(coil, habitOf(m, 2) * heave(C.into), 0.7 * hurt);
  B.k += (0.5 + 0.2 * up + 0.2 * C.breath + 0.6 * effort + 0.5 * lands - B.k) * soon(dt, 12);
  lights(ember, B.k * (1 + 0.06 * sin(t * 9.1) * sin(t * 4.3)), effort);
  lights(eyes, 0.8 + 0.24 * up + 0.4 * effort, effort);
  B.w += (0.56 + 0.2 * up + 0.7 * coil + 0.6 * lands - B.w) * soon(dt, 14);
  lights(forge, B.w, max(coil, lands));
  lights(fire, 0.86 + 0.14 * sin(t * 2.3));
  // It shakes on its bolts when he roars into it.
  const roar = max(coil * 0.6, hurt, m.state === 'roar' ? 1 : 0);
  p.muzzle.rotation.set(0.02 * roar * sin(t * 47), 0.02 * roar * sin(t * 39 + 1), 0);
  p.maw.rotation.x = 0.1 * roar;
}

const SPARK = [HELL.white, HELL.fireHi, HELL.fire, HELL.fireDeep];
const SMOKE = [HELL.smoke, 0x2a1a1c, HELL.ash];
const IRON = [HELL.white, 0xffd0a0, HELL.fireHi];
function sheds(m, C, s, blow) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const t = clock(m);
  const u = C.into;
  const [x, z] = [sin(m.vyaw), cos(m.vyaw)];
  const from = (o, a, b, c) => o.localToWorld(_v.set(a * U, b * U, c * U));
  const out = max(0, sin(t * 1.9));
  for (const { R } of monsterEvents(m, 'breath', 4 + 16 * out, true)) {
    const side = R() < 0.5 ? -1 : 1;
    from(p.muzzle, side * 4.8, -1 + (R() - 0.5) * 3, 1.2 + R() * 4.6);
    const v = 0.5 + 0.9 * out;
    g.fx.emit(_v.x, _v.y, _v.z, side * z * v + x * 0.3, 0.2 + R() * 0.5, -side * x * v + z * 0.3, R() < 0.3 ? SPARK[1 + ((R() * 3) | 0)] : SMOKE[(R() * 3) | 0], 0.07 + R() * 0.09, 0.8, 0);
  }
  for (const { R } of monsterEvents(m, 'drips', 2.4, true)) { from(p.hand, 0, GLAIVE.hook[1], GLAIVE.hook[2]); g.fx.emit(_v.x, _v.y, _v.z, 0, 0.1, 0, SPARK[2 + ((R() * 2) | 0)], 0.05 + R() * 0.04, 0.7, 5); }
  for (const { R } of monsterEvents(m, 'rattles', 9, (m.inmate?.tugs || 0) > 0.5)) { from(p.gate, 5.1 + (R() - 0.5) * 6, 6 + (R() - 0.5) * 5, 1); g.fx.emit(_v.x, _v.y, _v.z, x * 0.5 + (R() - 0.5), 0.4, z * 0.5 + (R() - 0.5), 0x66331e, 0.05 + R() * 0.04, 0.6, 6); }
  const keyOn = habitOf(m, 0) > 0.6 && Math.abs(tries.turn(u)) > 0.6;
  for (const { R } of monsterEvents(m, 'tries', 40, keyOn)) { from(p.shield, ...LOCK); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.6, 0.6 + R(), (R() - 0.5) * 1.6, IRON[(R() * 3) | 0], 0.05 + R() * 0.04, 0.4, 6); }
  const slipped = habitOf(m, 2) > 0.6 && u > SLIPS && u < SLIPS + 0.03;
  for (const { R } of monsterEvents(m, 'slips', 90, slipped)) { from(p.muzzle, 4, -3, 7); g.fx.emit(_v.x, _v.y, _v.z, z * 1.6 + (R() - 0.5) * 2, 1 + R(), -x * 1.6 + (R() - 0.5) * 2, IRON[(R() * 3) | 0], 0.05 + R() * 0.05, 0.4, 6); }
  if (habitOf(m, 3) > 0.6) for (const a of THUMPS) if (u >= a && u < a + 0.05 && m.thumped !== a) { m.thumped = a; from(p.hand, 0, GLAIVE.butt, 0); g.fx.dust?.(_v.x, m.y, _v.z, 8, 1.8, HELL.ash); g.fx.burst?.(_v.x, m.y + 0.1, _v.z, IRON, 8, 2.6, 0.07, 0.4); }
  if (u < 0.2) m.thumped = null;
  if (s == null) { m.struck = null; return; }
  for (const { R } of monsterEvents(m, 'trail', 44, blow !== 'lunge' && s > -0.16 && s < 0.1)) {
    if (blow === 'side') from(p.hand, 0, GLAIVE.hook[1] + R() * 6, GLAIVE.hook[2] + (R() - 0.5) * 2);
    else from(p.hand, 0, lerp(GLAIVE.edge[0], GLAIVE.edge[1], R()), GLAIVE.edge[2]);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 0.3 + R() * 0.6, (R() - 0.5) * 0.6, SPARK[1 + ((R() * 3) | 0)], 0.07 + R() * 0.07, 0.4, 1);
  }
  if (s < 0 || s > 0.3 || m.struck === m.stateN) return;
  m.struck = m.stateN;
  if (blow === 'side') return;
  if (blow === 'lunge') from(p.shield, 0, -FOOT, 4);
  else from(p.hand, 0, GLAIVE.tip - 5, GLAIVE.edge[2]);
  g.fx.dust?.(_v.x, m.y, _v.z, blow === 'lunge' ? 20 : 12, 3, HELL.ash);
  g.fx.burst?.(_v.x, m.y + 0.2, _v.z, IRON, blow === 'lunge' ? 26 : 18, 4.4, 0.1, 0.5);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** When he is on his knees; hangs his head; the key turns; the thing springs off him; he shouts; and is down. */
const END = { kneel: [0.08, 0.72], bow: [0.78, 1.2], turns: [1.28, 1.42], springs: 1.46, shout: [1.6, 2.36], fold: [2.4, 2.95], cell: [0.14, 0.5], door: 0.8, out: [1, 1.5], up: 3.1 };
const turned = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Each joint as he is struck, on his knees, with his head hung, shouting, and on his face. */
const ENDS = {
  base: [turned(0.05), turned(0.12), turned(-0.06), turned(1.5, 0, 0.05)], body: [turned(0.1), turned(0.42), turned(-0.34), turned(0.04, 0.1)], head: [turned(0.2), turned(0.72), turned(-0.62), turned(-0.3, 0.7, 0)],
  legL: [turned(-0.2, 0, -0.16), turned(-0.28, 0, -0.16), turned(-0.1, 0, -0.16), turned(-0.13, 0, -0.14)], legR: [turned(-0.2, 0, 0.16), turned(-0.28, 0, 0.16), turned(-0.1, 0, 0.16), turned(-0.16, 0, 0.2)],
  kneeL: [turned(1.72), turned(1.72), turned(1.7), turned(0.1)], kneeR: [turned(1.72), turned(1.72), turned(1.7), turned(0.3)],
  footL: [turned(1.2), turned(1.2), turned(1.2), turned(1.3)], footR: [turned(1.2), turned(1.2), turned(1.2), turned(1.1)],
  armL: [turned(-0.1, 0, -0.4), turned(-0.3, 0, -0.24), turned(0.3, 0, -1.25), turned(-2.4, 0, -0.7)], armR: [turned(-0.1, 0, 0.4), turned(-0.3, 0, 0.24), turned(0.3, 0, 1.25), turned(-2.4, 0, 0.7)],
  elbowL: [turned(-0.4), turned(-0.5), turned(-0.7), turned(-0.4)], elbowR: [turned(-0.4), turned(-0.5), turned(-0.7), turned(-0.4)],
};
/** Puts something of his here, turned so, in the world. */
function puts(o, pos, q) {
  o.parent.updateWorldMatrix(true, false);
  const k = o.parent.getWorldScale(_e).x;
  _m.compose(pos, q, _e.setScalar(k)).premultiply(_n.copy(o.parent.matrixWorld).invert()).decompose(o.position, o.quaternion, _e);
}
/** Whichever way he is, this hangs `down` (in the world). */
function hangsBy(o, down, k) {
  o.parent.updateWorldMatrix(true, false);
  _q.setFromRotationMatrix(_m.extractRotation(o.parent.matrixWorld)).invert();
  o.quaternion.slerp(_r.setFromUnitVectors(_e.set(0, -1, 0), _w.copy(down).applyQuaternion(_q).normalize()), k);
}

/** What he has kept in gets out, all of it: `u` seconds from his death. */
export function letOut(m, dt, u) {
  const { root, parts: p, walk: W, fighter: F, eyes, ember, forge, fire } = m.model;
  const { base } = F;
  const o = m.obj;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.letOut ||= (() => {
    o.updateWorldMatrix(true, true);
    const cell = new Matrix4().copy(o.matrixWorld).invert().multiply(p.shield.matrixWorld);
    const [pos, q] = [new Vector3(), new Quaternion()];
    cell.decompose(pos, q, _e);
    return {
      from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), k: m.burns?.k ?? 0.6, cell: { pos, q },
      balls: [...W.legs.flatMap((L) => [[L.knee, 0, 0, 1.2, 4.6], [L.knee, 0, -7, 0.6, 4.6], [L.foot, 0, -0.6, 5, 2.4]]), [p.hip, 0, -4, 2, 6.6], [p.body, 0, 4, 1, 8.4], [p.body, 0, 11, 1.4, 8], [p.head, 0, 2, 2, 5.6]].map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
      lets: [{ o: p.muzzle, at: END.springs, v: [0.4, 1.8, 2.55], spin: [-6, 0.8, 1.4], lie: 'side', big: true, bounce: 0.34 }],
    };
  })());
  const T = clock(m);
  const kneel = ramp(...END.kneel, u) ** 1.5;
  const bow = smooth(ramp(...END.bow, u));
  const shout = smooth(ramp(END.shout[0] - 0.14, END.shout[0] + 0.08, u));
  const fold = ramp(...END.fold, u) ** 1.9;
  for (const [k, j] of Object.entries(joints)) {
    const [a, b, c, d] = ENDS[k];
    j.quaternion.copy(D.from[k]).slerp(a, kneel).slerp(b, bow).slerp(c, shout).slerp(d, fold);
  }
  const roars = shout * (1 - ramp(END.shout[1], END.fold[0] + 0.1, u));
  p.body.rotateZ(0.03 * roars * sin(u * 71));
  p.head.rotateY(0.04 * roars * sin(u * 57));
  p.body.scale.setScalar(1);
  // His knees come down under him; then he goes over them.
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  base.position.set(lerp(D.at.x, F.at.x, kneel), lerp(D.at.y, F.at.y, kneel), lerp(D.at.z, F.at.z - 3 * U, kneel) + 10 * U * fold);
  const high = 9;
  base.position.y -= (high - under(o, D.balls, high)) * kneel;
  base.position.y += 0.03 * sin(clamp((u - END.kneel[1]) / 0.14, 0, 1) * PI) + 0.05 * sin(clamp((u - END.fold[1]) / 0.16, 0, 1) * PI);
  // On his face his arms lie where they fell.
  if (fold > 0) for (const [k, q] of [['L', -1], ['R', 1]]) {
    placeOf(p.body, root, _n).invert();
    reachTo(m.model, at(_a, q < 0 ? [-20, 3.3, 41] : [19, 3, 44]).applyMatrix4(_n), smooth(fold), q * 0.5, 0, k);
  }
  p.handL.rotation.set(0.3 * fold, 0, 0);
  dropHeld(m, p.hand, dt, u, { from: 0.16, to: [1.3, -0.1], turn: 0.24, over: PI / 2, long: 0.5 });
  for (const r of p.rings) r.rotation.x += (2.2 - r.rotation.x) * soon(dt, 9);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.04 * fold, open: 0.1 * kneel });
  p.skirts.scale.y = lerp(1, 0.66, kneel * (1 - fold));
  hangsBy(p.keys, _d.set(0.3 * fold, -1 + 0.98 * fold, 0).applyAxisAngle(Y, m.yaw || 0).add(_p.set(-sin(m.yaw || 0), 0, -cos(m.yaw || 0)).multiplyScalar(fold)), soon(dt, 14));

  /* The cell lands on its foot, and the door of it comes open. */
  o.updateWorldMatrix(true, true);
  const drop = clamp((u - END.cell[0]) / (END.cell[1] - END.cell[0]), 0, 1);
  const rocks = u > END.cell[1] ? exp(-(u - END.cell[1]) * 7) * sin((u - END.cell[1]) * 26) : 0;
  _p.set(lerp(D.cell.pos.x, -19 * U, drop), lerp(D.cell.pos.y, FOOT * U + 0.01, drop * drop) + 0.05 * Math.abs(rocks), lerp(D.cell.pos.z, 9 * U, drop)).applyMatrix4(o.matrixWorld);
  _t.copy(D.cell.q).slerp(_u.setFromEuler(new Euler(0, 0.35, 0.05 * rocks)), smooth(drop)).premultiply(o.getWorldQuaternion(_u));
  puts(p.shield, _p, _t);
  const open = clamp((u - END.door) / 0.4, 0, 1);
  p.gate.rotation.y = -(2 * open * open + (u > END.door + 0.4 ? -0.3 * exp(-(u - END.door - 0.4) * 5) * Math.abs(sin((u - END.door - 0.4) * 13)) : 0));
  /* Whoever is in there comes out, and stays to see. */
  p.shield.updateWorldMatrix(true, true);
  const out = smooth(ramp(...END.out, u));
  const gone = max(0, u - END.up);
  if (out > 0) {
    const [x, y, z] = GAOLER_AT.inmate;
    _p.set(x * U, y * U, z * U).applyMatrix4(p.shield.matrixWorld);
    _d.set(lerp(-24, -20, out) * U, (30 + 1.2 * sin(T * 3)) * U, 26 * U).applyMatrix4(o.matrixWorld);
    _a.set(-18 * U, 21 * U, 22 * U).applyMatrix4(o.matrixWorld);
    // Out by the door, then up.
    _p.lerp(_a, smooth(clamp(out * 2, 0, 1))).lerp(_d, smooth(clamp(out * 2 - 1, 0, 1)));
    _p.y += 9 * gone * gone;
    _t.setFromEuler(new Euler(0.1 * sin(T * 2.3) - 0.5 * ramp(END.up - 0.2, END.up, u), (m.yaw || 0) + lerp(0.4, 2.2, ramp(END.out[1] - 0.1, END.out[1] + 0.2, u)), 0.12 * sin(T * 3.7), 'YXZ'));
    puts(p.inmate, _p, _t);
    p.inmate.scale.setScalar(max(0.02, 1 - ramp(0.5, 0.8, gone)));
  } else p.inmate.position.y += (GAOLER_AT.inmate[1] * U - p.inmate.position.y) * soon(dt, 5);

  /* He has only to hang his head: the lock comes down on the key. */
  fallApart(m, u, D.lets, (q, hard) => { if (hard > 0.8) { q.o.getWorldPosition(_v); m.game?.fx?.burst?.(_v.x, m.y + 0.2, _v.z, IRON, 10, 2.6, 0.08, 0.5); } });
  p.muzzle.updateWorldMatrix(true, true);
  const inside = smooth(ramp(END.bow[0] + 0.14, END.bow[1] + 0.02, u));
  hangsBy(p.token, _d.set(0, -1, 0), soon(dt, 14) * (1 - inside));
  if (inside > 0) {
    p.token.updateWorldMatrix(true, false);
    p.token.matrixWorld.decompose(_p, _t, _e);
    if (inside < 1) at(p.token.position, GAOLER_AT.token);
    p.token.parent.localToWorld(_p.copy(at(_v, GAOLER_AT.token)));
    // Its bow stands out of the hole it was made for.
    p.muzzle.localToWorld(at(_a, [0, -0.9, 19 - 2.4 * ramp(END.turns[0] - 0.1, END.turns[0], u)]));
    _p.lerp(_a, inside);
    _u.setFromAxisAngle(_e.set(1, 0, 0), PI / 2).multiply(_q.setFromAxisAngle(Y, 1.6 * smooth(ramp(...END.turns, u)))).premultiply(p.muzzle.getWorldQuaternion(_q));
    puts(p.token, _p, _t.slerp(_u, inside));
  }
  p.maw.rotation.x = 0.05 + 0.85 * roars * (0.9 + 0.1 * sin(u * 83)) + 0.2 * fold;

  /* The fire goes out of him with it. */
  const spent = ramp(END.shout[0] + 0.3, END.fold[1], u);
  lights(ember, max(0.05, lerp(D.k, 1.1, bow) * (1 - spent) + 1.1 * roars), roars);
  lights(eyes, max(0.04, (0.9 + 0.8 * roars) * (1 - ramp(END.fold[0], END.fold[1] + 0.3, u))), roars);
  lights(forge, max(0.06, 0.8 * (1 - ramp(0.6, 2.6, u))));
  lights(fire, 1);
  const g = m.game;
  if (!g?.fx?.emit) return;
  const [fx, fz] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  if (once('knees', END.kneel[1])) { p.hip.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 16, 3, HELL.ash); }
  if (once('lands', END.cell[1])) { p.shield.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 12, 2.6, HELL.ash); }
  if (once('click', END.springs)) { p.muzzle.localToWorld(at(_v, [0, -0.9, 11])); g.fx.burst?.(_v.x, _v.y, _v.z, IRON, 26, 4, 0.1, 0.6); g.vfx?.flash?.(_v.x, _v.y, _v.z, HELL.fireHi, 4, 0.3, 14); }
  if (once('down', END.fold[1])) { p.body.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 24, 3.6, HELL.ash); }
  // All of it, at once.
  for (const { R } of monsterEvents(m, 'shouts', 190, u > END.shout[0] && u < END.shout[1])) {
    p.head.localToWorld(at(_v, [(R() - 0.5) * 3, -1.4 - R() * 2, 6]));
    _d.set(0, 0.1, 1).applyQuaternion(p.head.getWorldQuaternion(_q));
    const v = 6 + R() * 7;
    const wide = 2.6;
    g.fx.emit(_v.x, _v.y, _v.z, _d.x * v + (R() - 0.5) * wide, _d.y * v + (R() - 0.5) * wide, _d.z * v + (R() - 0.5) * wide, R() < 0.75 ? SPARK[(R() * 4) | 0] : SMOKE[(R() * 3) | 0], 0.12 + R() * 0.2, 0.7 + R() * 0.7, -0.6);
  }
  for (const { R } of monsterEvents(m, 'smoulders', 14, u > END.fold[1] && u < 4.4)) { p.head.getWorldPosition(_v); g.fx.emit(_v.x + (R() - 0.5) * 0.5 + fx * 0.3, m.y + 0.2, _v.z + (R() - 0.5) * 0.5 + fz * 0.3, 0, 0.7 + R() * 0.5, 0, SMOKE[(R() * 3) | 0], 0.14 + R() * 0.14, 1.2, -0.1); }
  for (const { R } of monsterEvents(m, 'free', 60, gone > 0 && gone < 0.8)) { p.inmate.getWorldPosition(_v); g.fx.emit(_v.x + (R() - 0.5) * 0.24, _v.y - 0.1, _v.z + (R() - 0.5) * 0.24, (R() - 0.5) * 0.4, -0.3, (R() - 0.5) * 0.4, R() > 0.4 ? HELL.white : HELL.fireHi, 0.07 + R() * 0.06, 0.9, 0); }
  hangChains(m, dt);
}


/** The cell up before his eyes. */
const LIFTS = { twist: 0.02, lx: -1.26, ly: -0.3, lz: 0.67, le: -0.65, sy: 1.05 };
const PRISE = { twist: 0.1, hy: -0.25, rx: -0.11, ry: -0.57, rz: 0.99, re: -1.31, rb: -1.37, ra: -0.68, rr: -1.84 };
const THUMP = { rx: -0.32, re: -0.6 };

const LOOK = {
  unit: U, bones: GAOLER_BONES, burns: true, fists: true, kind: GAOLER_KIND, held: 'glaive', shield: 'cell', skirts: 'skirts', skirtTop: -1.4,
  weapon: { grip: -0.2, palm: 0.1, out: 0.6, span: [-0.3, -0.1] }, hem: { stiff: 70, damp: 7, wide: 0.16 }, gait: { stride: 0.96, lift: 0.15, swing: 0.7, wide: 0.05 },
  extra(p, hang) {
    p.maw = hang(p.head, GAOLER_AT.jaw, 'maw');
    p.muzzle = hang(p.head, [0, 0, 0], 'muzzle');
    p.token = hang(p.body, GAOLER_AT.token, 'token');
    p.keys = hang(p.hip, GAOLER_AT.keys, 'keys');
    p.gate = hang(p.shield, GAOLER_AT.gate, 'gate');
    p.inmate = hang(p.shield, GAOLER_AT.inmate, 'inmate');
    p.rings = RINGS_AT.map((o) => hang(p.hand, o, 'ring'));
    p.links = DRAG.at.map(() => Array.from({ length: DRAG.n }, (_, i) => hang(p.hip, [0, 0, 0], i === DRAG.n - 1 ? 'shackle' : 'link')));
  },
};
export function buildChainWarden() {
  const model = buildMan(chainWardenForm(), LOOK);
  const { parts: p, settle } = model;
  // His eyes, what shows through his muzzle and what he has put in the fire each come and go by themselves.
  const own = (k, ...of) => {
    model[k] = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    for (const g of of) for (const o of g.children) if (o.material === model.fire) o.material = model[k];
  };
  model.fire.toneMapped = false;
  own('eyes', p.head);
  own('ember', p.muzzle, p.maw);
  own('forge', p.hand);
  giveChains(model, DRAG.at.map((o, i) => ({ from: p.body, at: o.map((v) => v * U), joints: p.links[i], length: DRAG.length * U, thick: 0.034, over: DRAG.over * U })));
  model.settle = (m, dt) => {
    settle(m, dt);
    hangChains(m, dt);
  };
  const still = { model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0 };
  poseMan(still, 1, { t: 0 });
  for (let i = 0; i < 20; i++) hangChains(still, 0.05);
  // Wherever he is put, they are hung afresh.
  for (const c of model.chains) c.p = null;
  return model;
}
