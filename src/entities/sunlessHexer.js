import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { COURT_U } from './courtForm.js';
import { buildElf, clock, fade, gather, trappings } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { stance } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { HEXER_AT, sunlessHexerForm } from './sunlessHexerForm.js';

/**
 * How a Sunless Hexer goes about it (the body is src/entities/sunlessHexerForm.js): stooped a little over the knot of shadow that
 * floats above the open left hand, the talons of the right never far from it, the black sun turning slowly behind the hood. To
 * throw, the knot is drawn out between both palms until it is twice as large, and pushed away with the whole weight of the body.
 */
const { cos, sin, max, min, PI } = Math;

const CALM = stance({ lean: 0.08, twist: 0.1, turn: 0.05, crouch: 0.02, rx: -0.1, ry: -0.25, rz: 0.24, re: -1.25, lx: -0.12, ly: 0.2, lz: 0.2, le: -1.4, x0: -0.03, z0: 0.03, x1: 0.04, z1: -0.04, hx: 0.1, hy: 0.1 });
const UP = stance({ lean: 0.14, twist: 0.2, turn: 0.12, crouch: 0.07, rx: -0.55, ry: -0.35, rz: 0.42, re: -1.35, lx: -0.55, ly: 0.1, lz: 0.32, le: -1.2, z0: 0.16, z1: -0.14, hx: 0.02, hy: -0.12 }, CALM);
/** How each hand is turned: [bent at the wrist, rolled about the arm], the left and then the right. The left lies open, palm up. */
const HANDS = { calm: [-0.05, -1.45, 0.5, 0.5], up: [-0.1, -1.4, 0.35, 0.75], coil: [-0.35, -0.55, -0.35, 0.55], push: [-1.15, 1.25, -1.15, -1.25], run: [0.1, -1.3, 0.2, 0.2], limp: [0.35, 0, 0.35, 0] };

export const HEXER_KIND = {
  calm: CALM, up: UP,
  plain: ['shot'],
  run: { lean: 0.4, twist: 0.06, turn: 0, rx: 0.45, rz: 0.5, re: -0.7, lx: -0.35, lz: 0.4, le: -1.15, crouch: 0.06, hx: -0.02 },
  habits: [
    // Works at the knot with the talons, picking a thread of it loose; holds it up to the hood and listens; opens both arms and lets the sun turn.
    (C) => ({ rx: -0.62 + 0.09 * sin(C.into * 7), ry: -0.75 + 0.12 * cos(C.into * 7), rz: 0.1, re: -1.35 + 0.12 * cos(C.into * 7), lx: -0.42, le: -1.35, hx: 0.24, hy: -0.12, lean: 0.12 }),
    (C) => ({ lx: -1.0, ly: 0.15, lz: 0.28, le: -1.75 + 0.03 * sin(C.into * 5), hx: 0.12, hy: -0.42, hz: -0.3, twist: 0.2, rx: 0.05 }),
    (C) => ({ rx: -0.35, rz: 0.95 + 0.05 * sin(C.into * 3), re: -0.75, lx: -0.35, lz: 0.95 + 0.05 * sin(C.into * 3), le: -0.75, hx: -0.24, hy: 0, lean: -0.06, twist: 0 }),
  ],
  blows: {
    // Drawn out between the palms, and pushed.
    shot: [
      stance({ lean: -0.14, tip: -0.05, twist: 0.3, turn: 0.16, crouch: 0.14, fwd: -0.06, rx: -1.05, ry: -0.35, rz: 0.5, re: -1.05, lx: -1.15, ly: 0.35, lz: 0.42, le: -1.0, z0: 0.26, z1: -0.22, hx: -0.06, hy: -0.16 }, UP),
      stance({ lean: 0.42, tip: 0.12, twist: -0.12, turn: -0.06, crouch: 0.17, fwd: 0.1, rx: -1.8, ry: -0.12, rz: 0.24, re: -0.1, lx: -1.66, ly: 0.1, lz: 0.2, le: -0.08, z0: 0.42, z1: -0.34, hx: -0.12, hy: 0.04 }, UP), { swing: 0.13, late: 0.01, past: 0.1, hold: 0.34, back: 0.65 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: -0.25, turn: -0.1, crouch: 0.1, rx: -0.9, rz: 0.75, re: -1.2, lx: -0.7, lz: 0.85, le: -0.9, z0: 0.2, z1: -0.32, hx: 0.3, hy: -0.2 }, CALM),
  beat: { breaths: 1.5, every: 3.7, slouch: 0 },
  fall: { way: 1, flat: 0.24, knees: 0.65, down: 1.1, drop: null },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    gather(m, dt, s, wind);
    trappings(m, dt, C);
    // Which way the palms are turned.
    const H = (m.palms ||= [...HANDS.calm]);
    const calmly = /^(idle|wander)$/.test(m.state || 'idle');
    const wide = calmly && C.what != null && C.what >= 2 / 3 ? smooth(min(1, m.fighting?.habit || 0)) : 0;
    const to = s == null ? (C.run > 0.5 ? HANDS.run : calmly ? HANDS.calm : HANDS.up) : s < -0.1 ? HANDS.coil : s < 0.55 ? HANDS.push : HANDS.up;
    for (let i = 0; i < 4; i++) H[i] += (lerp(to[i], [0, -1.45, 0, 1.45][i], wide) - H[i]) * soon(dt, s == null ? 7 : 26);
    p.handL.rotation.set(H[0], H[1], 0);
    p.handR.rotation.set(H[2], H[3], 0);
    works(m, dt, C, s, wind);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p, root } = m.model;
    const k = soon(dt, 7);
    fade(m, dt);
    p.handL.rotation.set(lerp(p.handL.rotation.x, HANDS.limp[0], k), lerp(p.handL.rotation.y, 0, k), 0);
    p.handR.rotation.set(lerp(p.handR.rotation.x, HANDS.limp[2], k), lerp(p.handR.rotation.y, 0, k), 0);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, lerp(0.42, 0.12, over));
    // The robe settles flat about the legs.
    p.skirts.scale.z = lerp(1, 0.6, ramp(0.55, 1.1, u));
    p.skirts.position.z = lerp(0, 0.03, ramp(0.55, 1.1, u));
    root.updateMatrix();
    const D = (m.shed ||= { sun: p.halo.position.clone().applyMatrix4(root.matrix), knot: p.knot.position.clone().applyMatrix4(root.matrix), turn: p.halo.rotation.z, side: m.deadSide || 1 });
    _m.copy(root.matrix).invert();
    // The knot comes undone where it hangs.
    const B = (m.arts ||= { knot: 1 });
    B.knot *= 1 - soon(dt, 6);
    p.knot.visible = B.knot > 0.04;
    p.knot.position.copy(D.knot).applyMatrix4(_m);
    p.knot.scale.setScalar(max(0.01, B.knot));
    // With nothing to hold it up the black sun drops, tips over and lies there.
    const s = max(0, u - 0.12);
    const stand = RIM + LOW;
    const down = Math.sqrt(max(0.02, D.sun.y - stand) / 5.5);
    const tip = ramp(down, down + 0.55, s);
    const out = min(1, s / (down + 0.4));
    _at.set(D.sun.x + D.side * 0.62 * out, lerp(max(stand, D.sun.y - 5.5 * s * s), LOW, tip * tip) + 0.05 * sin(PI * clamp((s - down) / 0.22, 0, 1)), D.sun.z - 0.12 * out);
    p.halo.position.copy(_at).applyMatrix4(_m);
    p.halo.quaternion.setFromEuler(_r.set(0, 0, D.turn - D.side * 1.3 * out, 'XYZ')).premultiply(_q.setFromEuler(_r.set(-(PI / 2) * tip * tip, D.side * 0.5 * tip, 0, 'YXZ'))).premultiply(_q.setFromRotationMatrix(_m));
    p.halo.scale.setScalar(1);
  },
};
/** How far the rays of the black sun reach from its middle, and how high it lies. */
const RIM = 12 * COURT_U;
const LOW = 0.035;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Euler();
const _to = new THREE.Vector3();
const _at = new THREE.Vector3();
const _v = new THREE.Vector3();
/** The knot of shadow and the black sun, in the model's own metres. */
function works(m, dt, C, s, wind) {
  const { parts: p, root } = m.model;
  const B = (m.arts ||= { knot: 0.7, both: 0 });
  const t = clock(m);
  const [px, py, pz] = HEXER_AT.palm;
  const got = s != null && s < 0 ? ramp(-wind * 0.95, -wind * 0.2, s) : 0;
  const gone = s != null && s >= 0;
  // It floats over the left palm; as it is drawn out it goes between the two of them.
  B.both += ((s != null && s < 0.3 ? 1 : 0) - B.both) * soon(dt, 14);
  _to.set(px, py, pz).multiplyScalar(COURT_U).applyMatrix4(placeOf(p.handL, root, _m));
  _to.y += (1 - B.both) * (0.035 + 0.012 * sin(t * 1.9));
  _at.set(-px, py, pz).multiplyScalar(COURT_U).applyMatrix4(placeOf(p.handR, root, _m));
  _to.lerp(_v.copy(_to).add(_at).multiplyScalar(0.5), B.both);
  if (gone && s < 0.3) _to.z += 0.12;
  const calmly = /^(idle|wander)$/.test(m.state || 'idle');
  const size = gone ? 0 : (calmly ? 0.72 : 0.9) + 0.75 * got;
  B.knot += (size - B.knot) * soon(dt, gone ? 60 : got ? 18 : 2.6);
  p.knot.position.copy(_to);
  p.knot.visible = B.knot > 0.03;
  p.knot.scale.setScalar(max(0.01, B.knot * (1 + 0.03 * sin(t * 5.3) + got * 0.05 * sin(t * 41))));
  p.knot.rotation.set(0.4 * sin(t * 0.7), t * (0.9 + 0), 0.3 * sin(t * 0.9));
  p.wisps.forEach((o, i) => {
    const b = t * (2.1 + i * 0.5) + i * 2.1;
    o.rotation.set(0.9 * sin(i * 2.4) + 0.3 * sin(t * 1.3 + i), i * 1.05 + 0.4 * sin(t * 0.8 + i), b + got * 0);
    o.scale.setScalar(1 + 0.16 * i - 0.24 * got);
  });
  const { game } = m;
  if (p.knot.visible && got > 0.05) {
    p.knot.getWorldPosition(_at);
    game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xa65cff, 0.7 + got * 1.6, 0.7 * got);
    // Shreds of the dark run in to it from the air about.
    for (const { R } of monsterEvents(m, 'shred', 24, got > 0.1)) {
      const a = R() * PI * 2;
      const h = R() * 1.3 - 0.65;
      const r = 0.5 + R() * 0.6;
      game?.fx?.emit?.(_at.x + cos(a) * r, _at.y + h, _at.z + sin(a) * r, (-cos(a) * r) / 0.34, -h / 0.34, (-sin(a) * r) / 0.34, R() < 0.55 ? 0x2a1040 : 0xb06aff, 0.05 + R() * 0.05, 0.34, 0);
    }
  }

  // The black sun stands behind the hood, a little late in all that the shoulders do. It turns; with a throw, a good deal more.
  _to.fromArray(HEXER_AT.halo).multiplyScalar(COURT_U).applyMatrix4(placeOf(p.body, root, _m));
  _to.y += 0.012 * sin(t * 1.3);
  p.halo.position.lerp(_to, m.hung ? soon(dt, 13) : 1);
  m.hung = true;
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const burst = gone ? 1 - ramp(0.05, 0.7, s) : got;
  B.turn = s == null ? 0 : smooth(clamp((s + wind) / (wind + 0.7), 0, 1)) * (PI / 3) * 2;
  p.halo.rotation.set(clamp(lean * 0.55 + p.head.rotation.x * 0.3, -0.5, 0.6), 0.12 * sin(t * 0.6), -(t * 0.32 + B.turn));
  p.halo.scale.setScalar(1 + 0.14 * burst);
}

const LOOK = {
  kind: HEXER_KIND, at: HEXER_AT, unit: COURT_U, held: null, skirts: 'skirts', skirtTop: -2, hem: { stiff: 66, damp: 7, wide: 0.24, long: true },
  gait: { stride: 0.8, lift: 0.08, swing: 0.55 },
  extra(p, hang) {
    p.bust = p.head.children.find((o) => o.isMesh);
    const [x, y, z] = HEXER_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'feathersR');
    p.capL = hang(p.body, [-x, y, z], 'feathersL');
    const root = p.hip.parent;
    p.halo = hang(root, [HEXER_AT.halo[0], 26.8 + HEXER_AT.halo[1], HEXER_AT.halo[2]], 'halo');
    p.knot = hang(root, [-6, 31, 11], 'knot');
    p.wisps = [0, 1, 2].map(() => hang(p.knot, [0, 0, 0], 'wisp'));
    // What is thrown goes from there.
    p.gun = p.knot;
  },
};

export function buildSunlessHexer() {
  return buildElf(sunlessHexerForm(), LOOK);
}
