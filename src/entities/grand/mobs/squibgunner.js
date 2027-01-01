import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { cornersOf, dropHeld, placeOf } from '../../fighterMoves.js';
import { handTo, placed } from '../../handTo.js';
import { buildMan, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { UPRIGHT, bothHands, pointed } from '../bothHands.js';
import { HAT, QUIVER_AT, TUBE, WORK_BONES, WORK_U, fireworkerForm } from '../fireworkerForm.js';
import { letFall } from '../letFall.js';
import { HEAD } from '../squibPaint.js';

/**
 * How a Squibworks Fireworker goes about it (his body is src/entities/grand/fireworkerForm.js). He puts the tube to his shoulder and shuts the
 * other eye, and it goes off, and he goes back; or he gets down on his knee for it; or he goes right round once, to find out which way you are.
 * Then there is another to be got out of the box at his back and put down the front of it. Left alone he turns round three times, and says oh;
 * takes his hat off to somebody, and bows; and stands the tube on end and looks down it to see why it has not gone off.
 *
 * The tube is in neither hand: a stance says where it is (`rx`, `ry`, `rz`, in tens of units from between his feet) and how it points (`rb`, `ra`),
 * as src/entities/grand/bothHands.js has it, and his hands go to the handles of it; `lw`: how far his left hand is off it.
 */
const { cos, min, PI, sin } = Math;
const U = WORK_U;
const B = WORK_BONES;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };
const hands = bothHands(U, B);

/** A stance with the tube on his right shoulder, pointed by `rb` and `ra`; `on`: how far forward it lies there. */
function shouldered(o, from = undefined, on = 0) {
  const s = stance(o, from);
  const [X, Y, Z] = [6.9, 13.1, -0.6];
  const x = X * cos(s.twist) + Z * sin(s.twist);
  const z = -X * sin(s.twist) + Z * cos(s.twist);
  const along = on - TUBE.rest;
  s.rx = (x + along * sin(s.ra) * cos(s.rb)) / 10;
  s.ry = (B.hip * (1 - s.crouch) + B.waist + Y * cos(s.lean) - z * sin(s.lean) - along * sin(s.rb)) / 10;
  s.rz = (s.fwd * B.hip + Y * sin(s.lean) + z * cos(s.lean) + along * cos(s.ra) * cos(s.rb)) / 10;
  s.rr = PI;
  return s;
}
const CALM = shouldered({ lean: 0.1, twist: -0.06, crouch: 0.02, rb: -0.42, ra: 0.06, lw: 1, lx: 0.1, ly: 0, lz: 0.5, le: -0.5, x0: -0.04, z0: 0.05, x1: 0.05, z1: -0.05, hx: 0, hz: -0.06, jaw: 0.02 });
const UP = shouldered({ lean: 0.2, twist: 0.3, turn: 0.2, crouch: 0.07, rb: -0.1, ra: -0.02, lw: 0, x0: -0.06, z0: 0.2, x1: 0.08, z1: -0.18, hx: 0.02, hz: 0.1, jaw: 0.06 }, CALM);
const SHOT = { swing: 0.07, late: 0, past: 0.08, hold: 0.3, back: 0.82 };

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

const TURNS = 3;
const turned = (u) => TURNS * PI * 2 * smooth(ramp(0.16, 0.66, u));
const oh = within(0.68, 0.71, 0.8, 0.86);
const raises = within(0.1, 0.22, 0.86, 0.95);
const bows = within(0.3, 0.44, 0.6, 0.74);
const stands = within(0.08, 0.22, 0.84, 0.95);
const peers = within(0.24, 0.34, 0.56, 0.58);
const jumps = within(0.56, 0.59, 0.68, 0.8);
const ONEND = { lean: 0.16, twist: 0, turn: 0, crouch: 0.02, rx: 0.1, ry: 1.58, rz: 1.5, rb: UPRIGHT, ra: 0, lw: 0.999, hx: 0.1, lx: -1, lz: 0.1, le: -0.5 };

export const WORKER_KIND = {
  calm: CALM, up: UP, shots: ['shoulders', 'kneels', 'spins'],
  run: shouldered({ lean: 0.36, twist: 0, turn: 0, crouch: 0.04, rb: -0.25, ra: 0, hx: 0, hz: 0 }, CALM),
  habits: [
    ({ into: u }) => ({ jaw: 0.5 * oh(u), hz: lerp(CALM.hz, 0.24, oh(u)), hx: -0.12 * oh(u), crouch: 0.03 }),
    ({ into: u }) => { const [k, b] = [raises(u), bows(u)]; return blend(k, CALM, shouldered({ lean: 0.1 + 0.72 * b, twist: -0.16 * b, crouch: 0.02 + 0.05 * b, rb: -0.42 - 0.5 * b, lx: lerp(-2.3, -0.3, b), lz: lerp(0.5, 1.5, b), le: lerp(-0.9, -0.15, b), hx: 0.2 * b, hy: 0.15 * b, z0: 0.05 + 0.2 * b }, CALM)); },
    ({ into: u }) => { const [k, j, p] = [stands(u), jumps(u), peers(u)]; return { ...blend(k, CALM, { ...ONEND, lean: 0.16 + 0.34 * p - 0.3 * j, hx: 0.1 + 0.5 * p - 0.2 * j, hz: 0.18 * p * sin(u * 60), crouch: 0.02 + 0.06 * j, fwd: -0.1 * j }), jaw: 0.5 * j }; },
  ],
  blows: {
    // To his shoulder, and his eye to the ring.
    shoulders: [
      shouldered({ lean: 0.3, twist: 0.36, turn: 0.24, crouch: 0.1, rb: 0, ra: 0, z0: 0.34, z1: -0.26, hx: 0.02, hz: 0.2 }, UP),
      shouldered({ lean: -0.26, twist: 0.5, turn: 0.3, crouch: 0.1, fwd: -0.12, rb: -0.62, ra: 0.1, z0: 0.3, z1: -0.42, hx: -0.16, hz: -0.1, jaw: 0.5 }, UP, -2), SHOT,
    ],
    // Down on the one knee, to be sure of it.
    kneels: [
      shouldered({ lean: 0.24, twist: 0.3, turn: 0.16, crouch: 0.42, rb: -0.03, ra: 0, x0: -0.1, z0: 0.5, x1: 0.14, z1: -0.44, hx: 0, hz: 0.22 }, UP),
      shouldered({ lean: -0.2, twist: 0.5, turn: 0.24, crouch: 0.4, fwd: -0.08, rb: -0.5, ra: 0.12, x0: -0.1, z0: 0.56, x1: 0.14, z1: -0.44, hx: -0.14, hz: -0.1, jaw: 0.5 }, UP, -2), SHOT,
    ],
    // Right round, with the tube level, and it goes as it comes to you; and he would go on round.
    spins: [
      shouldered({ lean: 0.08, twist: 0.14, turn: 0.08, crouch: 0.05, rb: 0.02, ra: 0, x0: -0.14, x1: 0.14, z0: 0.02, z1: 0, hx: 0, hz: 0.1, jaw: 0.3 }, UP),
      shouldered({ lean: -0.16, twist: 0.72, turn: 0.4, roll: 0.14, crouch: 0.14, fwd: -0.1, rb: -0.4, ra: 0.55, x0: -0.16, x1: 0.22, z0: 0.3, z1: -0.3, hx: -0.1, hz: 0.16, jaw: 0.5 }, UP, -2), SHOT,
    ],
  },
  stagger: shouldered({ lean: -0.18, twist: 0.3, turn: 0.1, crouch: 0.1, rb: -0.9, ra: 0.5, lw: 0.999, lx: -1.1, lz: 1, le: -0.5, z0: 0.14, z1: -0.3, hx: -0.16, hz: 0.24, jaw: 0.5 }, CALM),
  beat: { breaths: 1.4, every: 6.4, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const { parts: p } = m.model;
    const t = clock(m);
    const u = C.into ?? 0;
    const own = WORKER_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    rounds(m, dt, s, wind, blow, own[0], u);
    const again = s == null ? 0 : s;
    holdsIt(m, again, own[2], u);
    loads(m, again, own, u);
    hats(m, own[1] > 0.5 ? u : 0);
    // The ear on that side is up out of the way of it.
    const E = (m.earsUp ||= { k: 0 });
    E.k = lerp(E.k, 1 - own[2], soon(dt, 8));
    p.earR.rotation.z += 0.42 * E.k + 0.03 * sin(t * 3.1);
    p.earL.rotation.z -= 0.03 * sin(t * 3.1) + 0.3 * own[0] * oh(u) - 0.5 * own[2] * jumps(u);
    goesOff(m, s, wind, own, u);
  },
  fall: { way: 1, flat: 0.25, knees: 0.42, down: 0.9, gone: 2.2, drop: null },
  fallen: (m, dt, u, D) => ends(m, dt, u, D),
};

const [_a, _b, _c, _v, _w] = [0, 1, 2, 3, 4].map(() => new Vector3());
const _m = new Matrix4();
const [_q, _r] = [new Quaternion(), new Quaternion()];
const _e = new Euler();
/** Round and round, on the spot, in little hops: by himself three times, and once before he lets one go. */
function rounds(m, dt, s, wind, blow, own, u) {
  const R = (m.rounds ||= { at: 0 });
  if (blow === 'spins' && s != null) { const k = ramp(-wind * 0.9, -0.16, s); R.at = 0; leap(m, 0.1 * sin(PI * k) ** 2, { tuck: 0.08, spin: 2 * PI * (k < 1 ? k : 0) }); return; }
  if (own > 0.5 && u > 0.16 && u < 0.7) { const a = turned(u); R.at = Math.atan2(sin(a), cos(a)); leap(m, 0.07 * Math.abs(sin(a * 1.5)) * own, { tuck: 0.05, spin: R.at }); return; }
  // Called away in the middle of it, he comes back the nearer way.
  R.at *= 1 - soon(dt, 9);
  m.spun = Math.abs(R.at) < 0.004 ? 0 : R.at;
}
/** When he has let one go: to the box at his back for another, to the mouth of the tube with it, in, and home. */
const AGAIN = { box: [0.3, 0.5], mouth: [0.54, 0.76], in: [0.76, 0.92], home: [0.94, 1.08] };
const tips = (s) => ramp(0.3, 0.52, s) * (1 - ramp(0.9, 1.08, s));
function holdsIt(m, s, upright, u) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const { tube } = p;
  const k = tips(s);
  const jump = upright * jumps(u);
  pointed({ ...sp, ra: sp.ra - 0.1 * k, rr: PI }, 0.5 * k, tube.quaternion);
  tube.position.set(sp.rx * 10 * U, sp.ry * 10 * U, sp.rz * 10 * U).add(hands.sways(m, _a));
  // (On end, it stands on the floor, and not where his chest goes.)
  if (upright > 0) { _b.set(sp.rx * 10 * U, sp.ry * 10 * U, sp.rz * 10 * U); tube.position.lerp(_b, smooth(ramp(0.5, 1, upright * stands(u)))); }
  tube.position.addScaledVector(_b.set(0, 1, 0).applyQuaternion(tube.quaternion), -7 * k * U);
  for (const [name, y] of [['holdR', TUBE.right], ['holdL', TUBE.left]]) {
    p[name].position.set(0, y * U, -TUBE.hang * U).applyQuaternion(tube.quaternion).add(tube.position);
    p[name].quaternion.copy(tube.quaternion).multiply(_r.setFromEuler(_e.set(-PI / 2, 0, 0)));
  }
  const both = smooth(clamp(upright * stands(u), 0, 1));
  hands.grips(m, 'R', 0, (1 - both) * (1 - jump), 0.6, p.holdR);
  const free = clamp(sp.lw || 0, 0, 1);
  const away = ramp(0.28, 0.34, s) * (1 - ramp(AGAIN.home[0], AGAIN.home[1], s));
  hands.grips(m, 'L', 0, (1 - smooth(free)) * (1 - away), 0.6, p.holdL);
  if (both > 0.01) { hands.grips(m, 'R', 3, both * (1 - jump), 0.7, tube); hands.grips(m, 'L', 9, both * (1 - 0.8 * jump), 0.7, tube); }
  p.gun.position.set(0, (TUBE.mouth + 0.5) * U, 0).applyQuaternion(tube.quaternion).add(tube.position);
  p.gun.quaternion.copy(tube.quaternion);
}
/** The rocket: its nose out of the end of the tube; or in his hand, on its way there. */
const SITS = TUBE.mouth - 2.4;
function loads(m, s, own, u) {
  const { parts: p } = m.model;
  const { tube, rocket } = p;
  const gone = s > 0 && s < AGAIN.box[1];
  rocket.visible = !gone;
  rocket.quaternion.copy(tube.quaternion);
  const inTube = (y) => _a.set(0, y * U, 0).applyQuaternion(tube.quaternion).add(tube.position);
  if (s > AGAIN.box[0] && s < AGAIN.home[1]) {
    const [b, t, i] = [ramp(...AGAIN.box, s), ramp(...AGAIN.mouth, s), ramp(...AGAIN.in, s)];
    const home = ramp(...AGAIN.home, s);
    placed(m, p.body, _b, -3.4 * U, 13.4 * U, -5.6 * U);
    const at = lerp(TUBE.mouth + 4.2, SITS, i);
    _c.copy(_b).lerp(inTube(at), t);
    _c.y += 3 * U * sin(PI * t);
    rocket.position.copy(_c);
    rocket.quaternion.slerpQuaternions(wayQ(m, p.body, _q), tube.quaternion, smooth(t));
    // (He has it by the stick, and lets go of it as it goes in.)
    _v.copy(_c).addScaledVector(_w.set(0, 1, 0).applyQuaternion(rocket.quaternion), -2.4 * U * (1 - i) + 5 * U * i);
    handTo(m, 'L', _v, b * (1 - home), 0.8, 0);
  } else rocket.position.copy(inTube(SITS));
  p.jet.visible = false;
}
const wayQ = (m, o, out) => out.setFromRotationMatrix(_m.extractRotation(placeOf(o, m.model.root, _m)));

/** On his head; or by the brim in his left hand, out to the side and down. */
const BRIM = [-6.4, 0, 1.4];
function hats(m, u) {
  const { parts: p } = m.model;
  const { hat, head } = p;
  wayQ(m, head, _q).multiply(_r.setFromEuler(_e.set(...HAT.tilt)));
  placed(m, head, hat.position, HAT.at[0] * U, HAT.at[1] * U, HAT.at[2] * U);
  hat.quaternion.copy(_q);
  if (!(u > 0.1 && u < 0.95)) return;
  const reach = ramp(0.1, 0.22, u) * (1 - ramp(0.24, 0.34, u)) + ramp(0.7, 0.82, u) * (1 - ramp(0.86, 0.95, u));
  _a.set(...BRIM).multiplyScalar(U).applyQuaternion(_q).add(hat.position);
  handTo(m, 'L', _a, smooth(min(1, reach)), 0.9, 0);
  const has = ramp(0.215, 0.225, u) * (1 - ramp(0.84, 0.85, u));
  if (!(has > 0)) return;
  const b = bows(u);
  _q.slerp(_r.setFromEuler(_e.set(0.5, 0.5, 1.5)), b * 0.9);
  placed(m, p.handL, _b, 0, 0, 0).sub(_a.set(...BRIM).multiplyScalar(U).applyQuaternion(_q));
  hat.position.lerp(_b, has);
  hat.quaternion.copy(_q);
}

const FIRE = [0xfffbe8, 0xffe08a, 0xff9a30, 0x4ac0ff];
const FLOWER = [0xe6f8ff, 0x4ac0ff, 0x4ac0ff, 0xffd84a];
function goesOff(m, s, wind, own, u) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const end = (y) => p.tube.localToWorld(_v.set(0, y * U, 0));
  const back = (k) => wayOfWorld(p.tube, _w).multiplyScalar(-k);
  // It smokes a little from the end that it should not.
  for (const { R } of monsterEvents(m, 'smokes', 2.4)) { end(TUBE.tail); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, 0.5 + 0.3 * R(), (R() - 0.5) * 0.3, [0x8c8078, 0xb0a8a0][(R() * 2) | 0], 0.06 + 0.05 * R(), 1, -0.3); }
  // The fuse, at the back of it.
  for (const { R } of monsterEvents(m, 'fuse', 60, s != null && s > -wind * 0.75 && s < 0)) { end(TUBE.tail - 0.5); back(1.6); g.fx.emit(_v.x, _v.y, _v.z, _w.x + (R() - 0.5) * 2, _w.y + 1.4 * R(), _w.z + (R() - 0.5) * 2, FIRE[(R() * 3) | 0], 0.035 + 0.04 * R(), 0.34, 4); }
  if (own[2] > 0.5 && u > 0.56 && u < 0.6 && m.coughed !== m.stateN) { m.coughed = m.stateN; end(TUBE.mouth); g.fx.burst?.(_v.x, _v.y, _v.z, [0x554d44, 0x8c8078, 0xffa62a], 12, 1.8, 0.07, 0.7); }
  if (!(own[2] > 0.5)) m.coughed = null;
  if (s == null || s < 0 || s > 0.3 || m.firedN === m.stateN) return;
  m.firedN = m.stateN;
  end(TUBE.mouth + 1);
  g.fx.burst?.(_v.x, _v.y, _v.z, FLOWER, 20, 4.2, 0.08, 0.5);
  g.vfx?.ring?.(_v.x, _v.y, _v.z, { axis: 'cam', color: 0x4ac0ff, r0: 0.1, r1: 1.1, life: 0.26, thick: 0.12 });
  end(TUBE.tail - 1);
  const [x, y, z] = [_v.x, _v.y, _v.z];
  back(1);
  for (let i = 0; i < 4; i++) g.vfx?.puff?.(x + _w.x * i * 0.3, y + _w.y * i * 0.3, z + _w.z * i * 0.3, _w.x * (2.4 - i * 0.4), 0.4, _w.z * (2.4 - i * 0.4), [0xe0d8d0, 0xb0a8a0, 0x8c8078, 0xc8c0b8][i], 0.5 + i * 0.16, 1.1);
  g.vfx?.sparks?.(x, y, z, FIRE, 12, 3.4, 0.08, 0.4, 3);
}
const wayOfWorld = (o, out) => out.set(0, 1, 0).transformDirection(o.matrixWorld);

/** He lets go of it, and his hat goes on without him; the last thing to go off is a rocket in the box at his back, and it does not go far. */
function ends(m, dt, u) {
  const { parts: p } = m.model;
  if (!m.restTips) m.restTips = { roll: 'y', tips: cornersOf(p.tube) };
  p.rocket.visible = false;
  dropHeld(m, p.tube, dt, u, { from: 0.14, to: [0.95, 0.35], turn: 0.5, weapon: m.restTips, as: 'letGoTube' });
  if (u < 0.3) hats(m, 0);
  letFall(m, 'hat', p.hat, u, { from: 0.3, long: 0.7, to: [0.35, 0.285, 1.75], turn: [PI / 2 + 0.24, 0.6, 0], over: 0.3, spins: 1, rock: 0.3 });
  m.spun = (m.spun || 0) * (1 - soon(dt, 9));
  p.earR.rotation.z += (0.2 - p.earR.rotation.z) * soon(dt, 5);
  m.model.fire.color.setScalar(1);
  const g = m.game;
  const k = ramp(0.9, 1.5, u);
  for (const { R } of monsterEvents(m, 'last', 46, u > 0.9 && u < 1.55)) { p.quiver.localToWorld(_v.set((R() - 0.5) * 6 * U, 12 * U, -2 * U)); g?.fx?.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 2, 1 + 2 * k, (R() - 0.5) * 2, FLOWER[(R() * 4) | 0], 0.05, 0.45, 5); }
  if (u > 1.5 && !m.popped) {
    m.popped = true;
    p.quiver.localToWorld(_v.set(0, 12 * U, -2 * U));
    g?.fx?.burst?.(_v.x, _v.y + 0.3, _v.z, FLOWER, 30, 4.4, 0.08, 0.7);
    g?.vfx?.ring?.(_v.x, _v.y + 0.3, _v.z, { axis: 'cam', color: 0x4ac0ff, r0: 0.1, r1: 1.4, life: 0.34, thick: 0.1 });
    g?.audio?.tone?.(660, 0.3, 'triangle', 0.06, 500);
  }
}

export function buildSquibgunner() {
  const model = buildMan(fireworkerForm(), {
    unit: U, bones: WORK_BONES, burns: true, fists: true, kind: WORKER_KIND, skirts: 'skirts', skirtTop: -1, jaw: HEAD.jaw,
    hem: { stiff: 50, damp: 5.6, wide: 0.16, long: { shin: 3 * U, room: 0.04 } }, gait: { stride: 0.84, lift: 0.14, wide: 0.05, swing: 0.5 },
    extra(p, hang) {
      const root = p.hip.parent;
      for (const [k, s] of [['L', -1], ['R', 1]]) p[`ear${k}`] = hang(p.head, [s * HEAD.ear[0], HEAD.ear[1], HEAD.ear[2]], `ear${k}`);
      p.quiver = hang(p.body, QUIVER_AT, 'quiver');
      p.quiver.rotation.set(-0.06, 0, 0.12);
      p.tube = hang(root, [7, 32, 2], 'tube');
      p.hat = hang(root, [0, 38, 0], 'hat');
      p.rocket = hang(root, [7, 32, 16], 'rocket');
      p.jet = hang(p.rocket, [0, -3.2, 0], 'jet');
      for (const k of ['holdR', 'holdL', 'gun']) p[k] = hang(root, [7, 30, 4], null);
      p.gun.userData.muzzle = [0, 0, 0];
    },
  });
  model.fire.toneMapped = false;
  const still = { model, obj: model.root, t: 0, phase: 0, avx: 0, avz: 0, yaw: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  WORKER_KIND.each(still, 0.1, { into: 0, hk: 0, pace: 0, a: 0 }, null, 0.8, null);
  return model;
}
