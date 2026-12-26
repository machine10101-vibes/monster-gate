import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { fallFighter, placeOf } from './fighterMoves.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { KNIGHT_U } from './plateForm.js';
import { LIGHT_AT, LIGHT_BONES, lightbearerForm } from './lightbearerForm.js';
import { light, shine } from './throneguard.js';

/**
 * How a Lightbearer of Dawnspire goes about it (the body is src/entities/lightbearerForm.js, the way any man moves src/entities/man.js):
 * upright and in no hurry, the staff standing in the right hand, a small light floating over the open left. To throw, that light goes up into
 * the sun on the staff, which is lifted high and swells until its rings cannot be told apart; then the staff comes down level
 * and the light goes along it. Struck down, they kneel and look up, for the sun leaves the staff and goes home.
 */
const { sin, cos, max, min, abs, sqrt, PI } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: -0.03, twist: 0.08, turn: 0.03, crouch: 0, rx: 0.3, ry: 0.69, rz: 0.18, re: -1.42, rb: -1.49, ra: 0.21, rr: 0.58, lx: -0.25, ly: 0.15, lz: 0.2, le: -1.35, two: 0, x0: -0.01, z0: 0.02, x1: 0.02, z1: -0.02, hx: 0.05 });
const UP = stance({ lean: 0.08, twist: 0.26, turn: 0.16, crouch: 0.05, rx: -0.07, ry: -0.07, rz: 0.43, re: -1.56, rb: -1.4, ra: -0.03, rr: 0.12, lx: -0.65, ly: 0.1, lz: 0.34, le: -1.1, z0: 0.16, z1: -0.14, hx: 0.02 }, CALM);
/** How the left hand is turned: [bent at the wrist, rolled about the arm]. It lies open, palm up. */
const HANDS = { calm: [-0.05, -1.45], up: [-0.1, -1.4], give: [-0.7, -0.9], push: [-0.6, 0.4], limp: [0.35, 0] };

export const LIGHTBEARER_KIND = {
  calm: CALM, up: UP,
  plain: ['bolt'],
  run: { lean: 0.22, twist: 0.12, turn: 0, crouch: 0.05, lx: -0.5, lz: 0.4, le: -1.2, hx: -0.02 },
  habits: [
    // Holds the light up before the mask and looks into it; reads the floor of the hall from one wall to the other by it; bows to the throne, the staff held out.
    (C) => ({ lx: -0.95, ly: 0.35, lz: 0.12, le: -1.55 + 0.04 * sin(C.into * 5), hx: 0.2, hy: -0.22, lean: 0.03 }),
    (C) => { const k = clamp(1.7 * sin(C.into * 6.3), -1, 1); return { lx: -0.9, ly: -0.3 * k, lz: 0.32 - 0.2 * k, le: -0.7, hy: -0.55 * k, twist: 0.08 + 0.22 * k, hx: 0.16 }; },
    (C) => { const k = smooth(min(1, 1.6 * sin(C.into * PI))); return { lean: -0.03 + 0.36 * k, hx: 0.05 + 0.34 * k, lx: -0.3 + 0.1 * k, ly: 0.7 * k, lz: 0.2, le: -1.35 - 0.35 * k }; },
  ],
  blows: {
    bolt: [
      stance({ lean: -0.16, tip: -0.05, twist: 0.5, turn: 0.28, crouch: 0.03, fwd: -0.05, rx: -0.54, ry: -0.02, rz: -0.35, re: -2.1, rb: -1.77, ra: 0.15, rr: 0.22, lx: -1.75, ly: 0.2, lz: 0.42, le: -0.75, z0: 0.24, z1: -0.24, hx: -0.3, hy: 0.16 }, UP),
      stance({ lean: 0.34, tip: 0.08, twist: -0.34, turn: -0.16, crouch: 0.14, fwd: 0.1, rx: -0.19, ry: 0.29, rz: -0.19, re: -2.1, rb: -0.37, ra: -0.01, rr: -0.26, lx: 0.35, ly: 0, lz: 1.0, le: -0.5, z0: 0.46, z1: -0.36, hx: -0.12 }, UP), { swing: 0.16, late: 0.01, past: 0.08, hold: 0.36, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.24, twist: -0.2, turn: -0.06, crouch: 0.1, rx: -0.6, ry: 0, rz: 0.55, re: -1.0, rb: -1.6, ra: 0.2, rr: 0, lx: -0.8, lz: 0.8, le: -0.9, z0: 0.2, z1: -0.32, hx: 0.26, hy: -0.15 }, CALM),
  beat: { breaths: 1.3, every: 4.4 },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    const [fb, lr] = plates(m, dt, C);
    ribbons(m, dt, fb, lr);
    const calmly = /^(idle|wander)$/.test(m.state || 'idle');
    const H = (m.palm ||= [...HANDS.calm]);
    const to = s == null ? (calmly ? HANDS.calm : HANDS.up) : s < -0.12 ? HANDS.give : s < 0.5 ? HANDS.push : HANDS.up;
    for (const i of [0, 1]) H[i] += (to[i] - H[i]) * soon(dt, s == null ? 7 : 20);
    p.handL.rotation.set(H[0], H[1], 0);
    shine(m, dt, s, wind);
    works(m, dt, s, wind);
  },
  die(m, dt, u, side, onHit) {
    const { parts: p } = m.model;
    light(m, u < 0.4 ? lerp(m.fire ?? 0.9, 1.7, u / 0.4) : lerp(1.7, 0.16, ramp(0.6, 1.5, u)));
    // They stay on their knees until it is gone.
    const kept = u < 0.62 ? u : u < 1.15 ? 0.62 + (u - 0.62) * 0.15 : u - 0.45;
    const { over } = fallFighter(m, dt, kept, side, {
      way: 1, flat: 0.27, knees: 0.7, down: 1.75,
      // Their hands are open and their face is to it.
      pose: (over) => ({
        bx: lerp(-0.1 * ramp(0.2, 0.7, u), -0.06, over), hx: lerp(-0.85 * ramp(0.15, 0.6, u) * (1 - ramp(1.15, 1.5, u)) + 0.4 * ramp(1.15, 1.5, u), -0.1, over),
        // The arms turn as they go down, so that the sleeves lie out to either side.
        armR: [lerp(-0.55, 0.1, over), -1.25 * over, lerp(0.5, 0.35, over)], armL: [lerp(-0.55, -0.1, over), 1.25 * over, -lerp(0.5, 0.35, over)], er: -0.6, el: lerp(-0.6, -0.9, over),
      }),
    });
    const k = soon(dt, 7);
    p.handL.rotation.set(lerp(p.handL.rotation.x, HANDS.limp[0], k), lerp(p.handL.rotation.y, 0, k), 0);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, lerp(0.42, 0.12, over));
    p.skirts.scale.z = lerp(1, 0.62, ramp(0.35, 1, over));
    p.skirts.position.z = lerp(0, 0.03, ramp(0.35, 1, over));
    goHome(m, dt, u);
    m.lets ||= [{ o: p.hand, at: 0.5, v: [side * 0.5, 0, 0.1], spin: [0.2, 0, side * -1.3], lie: 'flat', bounce: 0.14, soft: p.ribbons }];
    fallApart(m, u, m.lets, onHit);
    ribbons(m, dt, 0, 0);
    for (const o of p.ribbons) layAlong(m, o);
  },
};
/** How far the beams of the halo reach from its middle, and how high it lies. */
const RIM = 14 * U;
const LOW = 0.05;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Euler();
const _to = new THREE.Vector3();
const _at = new THREE.Vector3();

/** What burns apart from them: the sun on the staff and the light over the hand. `k` 1 is as it is painted. */
const burn = (model, k) => model.sunFire.color.setRGB(k ** 1.1, k, k ** 0.85);

/** The sun and its rings, the light over the hand, and the halo, in the model's own metres. */
function works(m, dt, s, wind) {
  const { parts: p, root } = m.model;
  const B = (m.arts ||= { mote: 1, sun: 1, turn: 0 });
  const t = (m.t || 0) + (m.phase || 0);
  const calmly = /^(idle|wander)$/.test(m.state || 'idle');
  const got = s != null && s < 0 ? ramp(-wind * 0.95, -wind * 0.15, s) : 0;
  const gone = s != null && s >= 0;

  // The sun swells and its rings run faster and faster; when it has been thrown there is hardly any left of it, and it grows back.
  const full = gone ? 0.35 : (calmly ? 0.92 : 1.02) + 0.55 * got;
  B.sun += (full - B.sun) * soon(dt, gone ? 60 : got ? 14 : 2.4);
  B.turn += dt * (calmly ? 0.7 : 1.1) * (1 + 13 * got + (gone ? 5 * (1 - ramp(0, 0.6, s)) : 0));
  p.sun.scale.setScalar(max(0.01, B.sun * (1 + 0.03 * sin(t * 3.7) + 0.05 * got * sin(t * 43))));
  p.sun.rotation.set(B.turn * 0.31, B.turn * 0.5, 0);
  p.ringA.rotation.set(0.3 * sin(t * 0.5), B.turn, 0);
  p.ringB.rotation.set(B.turn * 1.3, 0, 0.3);
  burn(m.model, (calmly ? 1.1 : 1.2) + 0.7 * got + (gone ? 0.4 * (1 - ramp(0, 0.3, s)) : 0));

  // The light over the hand goes up into the sun as it is called for.
  const [px, py, pz] = LIGHT_AT.palm;
  const go = s == null ? 0 : s < 0 ? ramp(-wind * 0.86, -wind * 0.4, s) : 1;
  _to.set(-px * -1, py, pz).multiplyScalar(U).applyMatrix4(placeOf(p.handL, root, _m));
  _to.y += 0.05 + 0.02 * sin(t * 1.9);
  _to.x += 0.012 * sin(t * 1.3);
  _at.setFromMatrixPosition(placeOf(p.sun, root, _m));
  B.mote += ((go >= 1 ? 0 : 1) - B.mote) * soon(dt, go >= 1 ? 40 : 2);
  p.mote.position.copy(_to).lerp(_at, go * go * (3 - 2 * go));
  p.mote.position.y += 0.25 * sin(go * PI);
  p.mote.visible = B.mote > 0.03;
  p.mote.scale.setScalar(max(0.01, B.mote * (1 + 0.06 * sin(t * 4.3))));
  p.mote.rotation.set(t * 0.5, t * 0.8, 0);

  const { game } = m;
  if (got > 0.05) {
    p.sun.getWorldPosition(_at);
    game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xffd86a, 0.8 + got * 1.9, 0.75 * got);
    // Threads of light are drawn in to it out of the air.
    for (const { R } of monsterEvents(m, 'dawning', 26, got > 0.1)) {
      const a = R() * PI * 2;
      const h = R() * 1.4 - 0.7;
      const r = 0.7 + R() * 0.7;
      game?.fx?.emit?.(_at.x + cos(a) * r, _at.y + h, _at.z + sin(a) * r, (-cos(a) * r) / 0.32, -h / 0.32, (-sin(a) * r) / 0.32, R() < 0.6 ? 0xffe89a : 0x9ad8ff, 0.05 + R() * 0.05, 0.32, 0);
    }
  }

  // The halo stands behind the hood, a little late in all that the shoulders do, and turns; it blazes and turns faster with a throw.
  _to.fromArray(LIGHT_AT.halo).multiplyScalar(U).applyMatrix4(placeOf(p.body, root, _m));
  _to.y += 0.014 * sin(t * 1.2);
  p.halo.position.lerp(_to, m.hung ? soon(dt, 13) : 1);
  m.hung = true;
  const lean = p.hip.rotation.x + p.body.rotation.x;
  const burst = gone ? 1 - ramp(0.05, 0.7, s) : got;
  const spun = s == null ? 0 : smooth(clamp((s + wind) / (wind + 0.7), 0, 1)) * (PI / 2);
  p.halo.rotation.set(clamp(lean * 0.55 + p.head.rotation.x * 0.3, -0.5, 0.6), 0.1 * sin(t * 0.6), -(t * 0.22 + spun));
  p.halo.scale.setScalar(1 + 0.16 * burst);
}

/** The sun comes up out of its rings, and is gone; the light over the hand goes out; with nothing to hold it up, the halo drops, tips over and lies there. */
function goHome(m, dt, u) {
  const { parts: p, root } = m.model;
  if (!m.shed) {
    root.updateMatrix();
    m.shed = { halo: p.halo.position.clone().applyMatrix4(root.matrix), turn: p.halo.rotation.z, side: m.deadSide || 1, mote: p.mote.scale.x };
  }
  const D = m.shed;
  const leave = 0.3;
  if (u >= leave && !D.sun) {
    m.obj.updateWorldMatrix(true, true);
    m.obj.attach(p.sun);
    D.sun = { at: p.sun.position.clone(), size: p.sun.scale.x };
  }
  if (D.sun) {
    const s = u - leave;
    p.sun.position.copy(D.sun.at).lerp(_at.set(0, D.sun.at.y, 0.9), ramp(0, 0.8, s) * 0.55);
    p.sun.position.y += 0.35 * s + 1.5 * s * s;
    p.sun.scale.setScalar(max(0.01, lerp(D.sun.size, 1.7, ramp(0, 0.4, s)) * (1 - ramp(0.7, 1.35, s))));
    p.sun.rotation.y += dt * 3;
    p.sun.visible = s < 1.35;
    burn(m.model, 1.15 + 0.5 * ramp(0, 0.4, s));
    if (p.sun.visible) {
      p.sun.getWorldPosition(_at);
      m.game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xffe08a, 1.7 * p.sun.scale.x, 0.6);
    } else p.sun.position.copy(D.sun.at).setY(0.1);
  }
  // The rings run down.
  const spin = dt * (1 - ramp(0.2, 1.6, u));
  p.ringA.rotation.y += 1.8 * spin;
  p.ringB.rotation.x += 2.8 * spin;
  p.mote.scale.setScalar(max(0.01, D.mote * (1 - ramp(0, 0.35, u))));
  p.mote.visible = u < 0.35;

  root.updateMatrix();
  _m.copy(root.matrix).invert();
  const s = max(0, u - 0.55);
  const stand = RIM + LOW;
  const down = sqrt(max(0.02, D.halo.y - stand) / 5.5);
  const tip = ramp(down, down + 0.6, s);
  const out = min(1, s / (down + 0.45));
  _at.set(D.halo.x + D.side * 0.5 * out, lerp(max(stand, D.halo.y - 5.5 * s * s), LOW, tip * tip) + 0.05 * sin(PI * clamp((s - down) / 0.22, 0, 1)), D.halo.z - 0.5 * out);
  p.halo.position.copy(_at).applyMatrix4(_m);
  p.halo.quaternion.setFromEuler(_r.set(0, 0, D.turn - D.side * 1.1 * out, 'XYZ')).premultiply(_q.setFromEuler(_r.set(-(PI / 2) * tip * tip, D.side * 0.4 * tip, 0, 'YXZ'))).premultiply(_q.setFromRotationMatrix(_m));
  p.halo.scale.setScalar(1);
}

/** The ribbons under the head of a staff hang straight down however it is held, and stream after it. */
export function ribbons(m, dt, fb, lr) {
  const { parts: p, root } = m.model;
  p.ribbons.forEach((o, i) => {
    placeOf(o.parent, root, _m);
    _at.setFromMatrixPosition(_m);
    const was = ((m.ribbonAt ||= [])[i] ||= _at.clone());
    const v = _to.copy(_at).sub(was).multiplyScalar(dt > 0 ? 1 / dt : 0);
    was.copy(_at);
    const w = i ? 1 : -1;
    swing(m, `ribbon${i}`, o, dt, { x: clamp(v.z * 0.16, -1.4, 1.4) + fb * 0.4 + 0.05 * w, z: clamp(-v.x * 0.16, -1.4, 1.4) + lr * 0.8 + 0.12 * w, stiff: 60 - 9 * i, damp: 5 });
    _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
    o.quaternion.premultiply(_q);
    o.rotateY(0.5 * w);
  });
}

export function buildLightbearer() {
  const sunFire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const model = buildKnight(lightbearerForm(), {
    kind: LIGHTBEARER_KIND, burns: true, bones: LIGHT_BONES, held: 'staff', fists: false, at: LIGHT_AT, edge: [23, 30], weapon: { grip: -0.5, face: 'x' },
    skirtTop: -2, hem: { stiff: 60, damp: 7, wide: 0.32, long: { room: -0.03 } }, gait: { stride: 0.6, lift: 0.05, swing: 0.5 },
    extra(p, hang) {
      p.bust = p.head.children.find((o) => o.isMesh);
      p.sun = hang(p.hand, LIGHT_AT.sun, 'sun');
      p.ringA = hang(p.hand, LIGHT_AT.sun, 'ringA');
      p.ringB = hang(p.hand, LIGHT_AT.sun, 'ringB');
      p.ribbons = [-1, 1].map((s) => hang(p.hand, [LIGHT_AT.ribbon[0] + s * 1.3, LIGHT_AT.ribbon[1], 0], 'ribbon'));
      const root = p.hip.parent;
      p.halo = hang(root, [0, 26.5 + LIGHT_AT.halo[1], LIGHT_AT.halo[2]], 'halo');
      p.mote = hang(root, [-7, 27, 12], 'mote');
      for (const o of [p.sun, p.mote]) o.traverse((c) => { if (c.isMesh) c.material = sunFire; });
    },
  });
  // What is thrown goes from the middle of the sun.
  Object.assign(model, { sunFire, focus: model.parts.sun, headAt: 0 });
  light({ model }, 0.9);
  model.parts.handL.rotation.set(...HANDS.calm, 0);
  const still = { model, t: 0 };
  ribbons(still, 0, 0, 0);
  works(still, 0, null, 0.8);
  return model;
}
