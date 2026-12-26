import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { stirDrape } from './drape.js';
import { placeOf } from './fighterMoves.js';
import { flicker } from './hellForm.js';
import { burn, light } from './hellguard.js';
import { CASTER_AT, CASTER_BONES, hellcasterForm } from './hellcasterForm.js';
import { buildKnight, plates, stance } from './knightRig.js';
import { swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { KNIGHT_U } from './plateForm.js';

/**
 * How a Hellcaster of Hellspire goes about it (the body is src/entities/hellcasterForm.js, the way any man moves src/entities/man.js):
 * stooped over the coal that turns above his left hand, the Hellbrand upright in the other. To throw, the fire on the staff leaps up and
 * goes over into the coal, which swells as he lifts it high over his head; and he hurls it overarm with all his weight. A new one kindles in his hand
 * from a spark. Struck down, every fire on him roars up at once and is gone, and there turns out to have been nothing else in the robes: they
 * fall in a heap, and the hood comes down before them and stays sitting there, looking out.
 */
const { sin, max, min, abs, sqrt, PI } = Math;
const U = KNIGHT_U;

const CALM = stance({ lean: 0.2, twist: 0.06, turn: 0.04, crouch: 0.03, rx: 0.26, ry: 0.05, rz: 0.63, re: -1.45, rb: -1.54, ra: 0.06, rr: -0.11, lx: -0.35, ly: 0.2, lz: 0.22, le: -1.3, two: 0, x0: -0.02, z0: 0.05, x1: 0.03, z1: -0.04, hx: -0.02 });
const UP = stance({ lean: 0.3, twist: -0.16, turn: -0.1, crouch: 0.08, rx: 0.46, ry: 0.38, rz: 0.6, re: -1.8, rb: -1.57, ra: 0.25, rr: -0.25, lx: -0.35, ly: 0.1, lz: 0.4, le: -1.25, z0: -0.12, z1: 0.18, hx: -0.1 }, CALM);
/** How his left hand is turned: [bent at the wrist, rolled about the arm]. It lies open, palm up. */
const HANDS = { calm: [-0.05, -1.45], up: [-0.1, -1.4], back: [-0.9, 0.3], fling: [0.5, 0.2], limp: [0.35, 0] };

export const HELLCASTER_KIND = {
  calm: CALM, up: UP,
  plain: ['bolt'],
  run: { lean: 0.44, twist: -0.1, turn: 0, crouch: 0.09, lx: -0.3, lz: 0.45, le: -1.35, hx: -0.16 },
  habits: [
    // He holds the coal up before the skull and mutters at it; he lifts the brand and looks along the hall by it; he bows over the fire, rocking.
    (C) => ({ lx: -0.95, ly: 0.35, lz: 0.12, le: -1.5 + 0.05 * sin(C.into * 5), hx: 0.12 + 0.05 * sin(C.into * 19), hy: -0.24, lean: 0.24 }),
    (C) => { const k = clamp(1.7 * sin(C.into * 6.3), -1, 1); const l = sin(C.into * PI); return { rx: 0.26 - 0.5 * l, hy: 0.6 * k, twist: 0.06 + 0.2 * k, hx: -0.14, lean: 0.12 }; },
    (C) => { const k = smooth(min(1, 1.6 * sin(C.into * PI))); return { lean: 0.2 + (0.24 + 0.07 * sin(C.into * 17)) * k, hx: 0.24 * k, lx: -0.35 - 0.2 * k, ly: 0.2 + 0.35 * k, le: -1.3 - 0.2 * k }; },
  ],
  blows: {
    bolt: [
      stance({ lean: -0.2, tip: -0.06, twist: -0.34, turn: -0.24, crouch: 0.07, fwd: -0.1, lx: -2.55, ly: 0, lz: 0.5, le: -0.75, z0: -0.3, z1: 0.32, hx: -0.34, hy: 0.24, rx: 0.21, ry: -0.13, rz: 0.77, re: -1.32, rb: -1.5, ra: 0.1, rr: -0.46 }, UP),
      stance({ lean: 0.52, tip: 0.12, twist: 0.62, turn: 0.34, crouch: 0.2, fwd: 0.16, lx: -1.5, ly: 0.35, lz: 0.05, le: -0.35, z0: 0.5, z1: -0.42, hx: -0.3, hy: -0.3, rx: 0.6, ry: 0.31, rz: 0.71, re: -1.83, rb: -2.33, ra: 1.02, rr: -0.25 }, UP), { swing: 0.17, late: 0.02, past: 0.12, hold: 0.36, back: 0.75 },
    ],
  },
  stagger: stance({ lean: -0.12, twist: -0.3, turn: -0.08, crouch: 0.12, lx: -0.5, lz: 1.0, le: -0.8, z0: 0.2, z1: -0.34, hx: 0.3, hy: -0.2, hz: 0.12 }, CALM),
  beat: { breaths: 1.5, every: 4 },
  each(m, dt, C, s, wind) {
    const { parts: p } = m.model;
    const [fb, lr] = plates(m, dt, C);
    const lean = p.hip.rotation.x + p.body.rotation.x;
    swing(m, 'cape', p.cape, dt, { x: clamp(-lean * 0.85 + max(0, fb) * 0.9 + 0.04, -0.9, 0.9), z: clamp(lr * 0.9 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 34, damp: 5.4 });
    const calmly = /^(idle|wander)$/.test(m.state || 'idle');
    const H = (m.palm ||= [...HANDS.calm]);
    const to = s == null ? (calmly ? HANDS.calm : HANDS.up) : s < -0.14 ? HANDS.back : s < 0.4 ? HANDS.fling : HANDS.up;
    for (const i of [0, 1]) H[i] += (to[i] - H[i]) * soon(dt, s == null ? 7 : 20);
    p.handL.rotation.set(H[0], H[1], 0);
    burn(m, dt, s, wind);
    works(m, dt, s, wind);
  },
  /** Everything that burns in him burns up at once; and with it gone there is nobody in the robes. */
  die(m, dt, u, side, onHit) {
    const p = m.model.parts;
    const F = m.model.fighter;
    const D = (m.stands ||= { from: JOINTS.map((k) => p[k].quaternion.clone()), hip: p.hip.position.clone(), fire: m.fire ?? 0.9, lies: bulk(p) });
    light(m, u < 0.45 ? lerp(D.fire, 1.9, ramp(0, 0.35, u)) : 1.9 * (1 - ramp(0.5, 0.85, u)));
    const k = smooth(clamp(u / 0.3, 0, 1));
    // (The robes come down as cloth does: fast, and slowly at the last.)
    const w = clamp((u - EMPTY) / 0.62, 0, 1);
    const fall = w * w * (3 - 2 * w);
    const limp = ramp(EMPTY - 0.05, EMPTY + 0.4, u);
    const T = {
      hip: [0, 0, 0], body: [lerp(-0.16, 1.46, fall), 0, side * 0.12 * fall], head: [lerp(-0.5, 0.5, limp), side * 0.2 * limp, 0],
      armL: [lerp(-0.3, -0.3, limp), 0, lerp(-0.95, -1.15, limp)], elbowL: [lerp(-0.7, -0.35, limp), 0, 0],
      armR: [lerp(-0.3, -0.2, limp), 0, lerp(0.8, 1.05, limp)], elbowR: [lerp(-0.9, -0.3, limp), 0, 0],
      legL: [0, 0, -0.02], kneeL: [0.02, 0, 0], footL: [0, 0, 0], legR: [0, 0, 0.02], kneeR: [0.02, 0, 0], footR: [0, 0, 0],
    };
    JOINTS.forEach((name, i) => {
      if (p[name].parent === m.obj) return;
      p[name].rotation.set(...T[name]);
      p[name].quaternion.slerpQuaternions(D.from[i], p[name].quaternion.clone(), k);
    });
    // What is under them goes flat with them; the hooves are left standing.
    const flat = lerp(1, 0.2, fall);
    for (const [leg, foot] of [[p.legL, p.footL], [p.legR, p.footR]]) { leg.scale.y = flat; foot.scale.y = 1 / flat; }
    p.hip.position.lerpVectors(D.hip, F.at, k);
    p.hip.position.y *= lerp(1, 0.24, fall);
    // (So does the book, and the irons.)
    for (const o of p.hip.children) if (o.isMesh) o.scale.y = lerp(1, 0.36, fall);
    p.skirts.scale.set(1 + 0.3 * fall, lerp(1, 0.24, fall), 1 + 0.2 * fall);
    p.body.scale.z = 1 - 0.3 * fall;
    m.model.root.position.y = under(m.obj, D.lies);
    m.lets ||= [
      { o: p.hand, at: EMPTY + 0.02, v: [0.7, 0.2, 0.2], spin: [0.2, 0, -1.3], lie: 'flat', bounce: 0.14 },
      { o: p.head, at: EMPTY + 0.06, v: [side * 0.35, 0.7, 2.1], spin: [0.5, side * 0.7, side * 0.6], lie: 'top', bounce: 0.16 },
    ];
    fallApart(m, u, m.lets, onHit);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42 * (1 - limp));
    p.handL.rotation.set(lerp(p.handL.rotation.x, HANDS.limp[0], soon(dt, 7)), lerp(p.handL.rotation.y, 0, soon(dt, 7)), 0);
    // The cape blows up over the heap and settles on it.
    p.cape.rotation.x += (lerp(0.1, -0.84, fall) + 0.7 * sin(PI * clamp(w * 0.8, 0, 1)) - p.cape.rotation.x) * soon(dt, 9);
    p.cape.rotation.z += (0 - p.cape.rotation.z) * soon(dt, 6);
    p.cape.scale.z = 1 - 0.5 * fall;
    for (const d of F.drapes) stirDrape(d, dt, { limbs: m.model.walk.legs, fwd: 0, open: 0 });
    goOut(m, dt, u);
  },
};
/** When the fire has burnt out, and the robes are empty. */
const EMPTY = 0.56;
const JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];
const bulk = (p) => [
  [p.body, 0, 8.6 * U, 4.6 * U, 3 * U], [p.hip, 0, -1 * U, 0, 3 * U], [p.capL, 1 * U, 0, 0, 5 * U], [p.capR, -1 * U, 0, 0, 5 * U],
  ...[p.elbowL, p.elbowR].map((g) => [g, 0, -4 * U, 0, 2.8 * U]), ...[p.footL, p.footR].map((g) => [g, 0, -2.2 * U, 1 * U, 0.6 * U]),
];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _to = new THREE.Vector3();
const _at = new THREE.Vector3();

/** The fires that stand on him: on the staff, and between his horns. They stand up straight however he moves, and lean back from the way they go. */
function flames(m, dt, sizes) {
  const { parts: p, root } = m.model;
  const t = (m.t || 0) + (m.phase || 0);
  [['brands', 'brand', 0], ['wicks', 'wick', 0.37]].forEach(([key, name, off], i) => {
    const o = p[name];
    flicker(p[key], t + off);
    placeOf(o.parent, root, _m);
    _at.setFromMatrixPosition(_m);
    const was = ((m.flameAt ||= [])[i] ||= _at.clone());
    const v = _to.copy(_at).sub(was).multiplyScalar(dt > 0 ? 1 / dt : 0);
    was.copy(_at);
    const pace = m.model.walk?.speed || 0;
    swing(m, `flame${i}`, o, dt, { x: clamp(-v.z * 0.2 - pace * 0.09, -1, 1), z: clamp(v.x * 0.2, -1, 1), stiff: 90, damp: 9 });
    _q.setFromRotationMatrix(_m.extractRotation(_m)).invert();
    o.quaternion.premultiply(_q);
    const k = sizes[i];
    o.visible = k > 0.05;
    o.scale.set(max(0.05, sqrt(k)) * (1 + 0.05 * sin(t * 23 + i)), max(0.05, k) * (1 + 0.08 * sin(t * 17 + 2 * i)), max(0.05, sqrt(k)));
  });
}

/** The coal over his hand and every fire on him, in the model's own metres. */
function works(m, dt, s, wind) {
  const { parts: p, root } = m.model;
  const B = (m.arts ||= { coal: 1, brand: 0.9, wick: 0.9 });
  const t = (m.t || 0) + (m.phase || 0);
  const calmly = /^(idle|wander)$/.test(m.state || 'idle');
  const got = s != null && s < 0 ? ramp(-wind * 0.95, -wind * 0.15, s) : 0;
  const gone = s != null && s >= 0;
  // The fire on the staff leaps, and then goes over into the coal and leaves it low.
  const leap = s != null && s < 0 ? sin(PI * ramp(-wind, -wind * 0.2, s)) : 0;
  B.brand += ((gone ? 0.5 : (calmly ? 0.85 : 1) + 0.9 * leap) - B.brand) * soon(dt, s == null ? 2.2 : 14);
  B.wick += ((gone ? 1.5 - 0.7 * ramp(0.1, 0.6, s) : (calmly ? 0.8 : 1) + 0.6 * got) - B.wick) * soon(dt, s == null ? 3 : 16);
  flames(m, dt, [B.brand, B.wick]);

  if (gone && s < 0.35) B.coal = 0;
  else B.coal += ((calmly ? 0.92 : 1) + 0.85 * got - B.coal) * soon(dt, got ? 12 : 1.7);
  const [px, py, pz] = CASTER_AT.palm;
  _to.set(px, py, pz).multiplyScalar(U).applyMatrix4(placeOf(p.handL, root, _m));
  _to.y += 0.04 + 0.022 * sin(t * 1.9) + 0.1 * max(0, B.coal - 1);
  p.coal.position.copy(_to);
  p.coal.visible = B.coal > 0.04;
  p.coal.scale.setScalar(max(0.01, B.coal * (1 + 0.03 * sin(t * 9))));
  B.turn = (B.turn || 0) + dt * (1 + 7 * got);
  p.lump.rotation.set(B.turn * 0.9, B.turn * 1.3, 0);
  p.lick.rotation.set(0, -B.turn * 2.6, 0);
  p.lick.scale.set(1, 0.9 + 0.14 * sin(t * 13) + 0.3 * got, 1);
  const k = (calmly ? 0.94 : 1.02) + 0.5 * got + 0.05 * sin(t * 11);
  m.model.flameFire.color.setRGB(k ** 0.7, k, k ** 1.2);

  const { game } = m;
  if (p.coal.visible) {
    p.coal.getWorldPosition(_at);
    const big = m.baseScale || 1;
    if (got > 0.05) game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xff5a1a, 0.8 + got * 1.9, 0.75 * got);
    // Sparks go up off it; and as he gathers, the fire comes over to it from the staff.
    for (const { R } of monsterEvents(m, 'sparks', 7, s == null)) game?.fx?.emit?.(_at.x + (R() - 0.5) * 0.24 * big, _at.y + 0.1, _at.z + (R() - 0.5) * 0.24 * big, (R() - 0.5) * 0.4, 0.8 + R() * 0.9, (R() - 0.5) * 0.4, R() < 0.5 ? 0xff8a2a : 0xffd27a, 0.045, 0.6, -0.6);
    if (got > 0.05) {
      p.brand.getWorldPosition(_to);
      for (const { R } of monsterEvents(m, 'kindling', 46, true)) {
        const T = 0.26 + R() * 0.1;
        const [x, y, z] = [_to.x + (R() - 0.5) * 0.4, _to.y + R() * 0.7, _to.z + (R() - 0.5) * 0.4];
        game?.fx?.emit?.(x, y, z, (_at.x - x) / T, (_at.y - y) / T, (_at.z - z) / T, R() < 0.4 ? 0xffd27a : R() < 0.6 ? 0xff8a2a : 0xff3a1a, 0.07 + R() * 0.05, T, 0);
      }
    }
  }
}

/** Dead, his fires stand up twice as high as ever and go out; the coal drops, and lies there black. */
function goOut(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = (m.arts ||= { coal: 1, brand: 0.9, wick: 0.9 });
  const up = u < 0.4 ? 1 + 1.5 * ramp(0, 0.3, u) : 2.5 * (1 - ramp(0.45, EMPTY + 0.14, u));
  if (u < EMPTY + 0.2) flames(m, dt, [B.brand * up, B.wick * up]);
  else { p.brand.visible = p.wick.visible = false; }
  const k = 1.4 * (1 - ramp(0.5, 1.3, u)) + 0.015;
  m.model.flameFire.color.setRGB(k ** 0.7, k, k ** 1.2);
  if (!m.shed) {
    root.updateMatrix();
    m.shed = { at: p.coal.position.clone().applyMatrix4(root.matrix), size: max(0.7, p.coal.scale.x), side: m.deadSide || 1 };
  }
  const D = m.shed;
  root.updateMatrix();
  _m.copy(root.matrix).invert();
  const r = 2.3 * U * D.size;
  const s = max(0, u - 0.12);
  const down = sqrt(max(0.02, D.at.y - r) / 5.5);
  const out = min(1, s / (down + 0.7));
  const hop = s < down ? 0 : 0.16 * abs(sin(clamp((s - down) / 0.3, 0, 1) * PI));
  _at.set(D.at.x - 0.55 * out, (s < down ? D.at.y - 5.5 * s * s : r) + hop, D.at.z + 0.75 * out * (2 - out));
  p.coal.position.copy(_at).applyMatrix4(_m);
  p.coal.scale.setScalar(D.size);
  p.coal.visible = true;
  p.lump.rotation.x += dt * 7 * (1 - out);
  p.lick.visible = u < 0.7;
  p.lick.scale.setScalar(max(0.05, 1 - ramp(0.3, 0.7, u)));
}

export function buildHellcaster() {
  const flameFire = new THREE.MeshBasicMaterial({ vertexColors: true });
  const model = buildKnight(hellcasterForm(), {
    kind: HELLCASTER_KIND, burns: true, bones: CASTER_BONES, held: 'staff', fists: false, at: CASTER_AT, edge: [23, 30], weapon: { grip: -0.5, face: 'x' },
    skirtTop: -2, hem: { stiff: 56, damp: 6.4, wide: 0.32, long: { room: -0.03 } }, gait: { stride: 0.72, lift: 0.07, swing: 0.6 },
    cloths: { cape: { top: -2, wide: 0.5, stiff: 28, damp: 4.8, behind: true } },
    extra(p, hang) {
      p.cape = hang(p.body, CASTER_AT.cape, 'cape');
      const three = (o, id) => [0, 1, 2].map((i) => hang(o, [0, 0, 0], `${id}${i}`));
      p.brand = new THREE.Group();
      p.brand.position.fromArray(CASTER_AT.brand).multiplyScalar(U);
      p.hand.add(p.brand);
      p.brands = three(p.brand, 'brand');
      p.wick = new THREE.Group();
      p.wick.position.fromArray(CASTER_AT.wick).multiplyScalar(U);
      p.head.add(p.wick);
      p.wicks = three(p.wick, 'wick');
      p.coal = new THREE.Group();
      p.hip.parent.add(p.coal);
      p.lump = hang(p.coal, [0, 0, 0], 'coal');
      p.lick = hang(p.coal, [0, 0, 0], 'lick');
    },
  });
  for (const o of [model.parts.brand, model.parts.wick, model.parts.coal]) o.traverse((c) => { if (c.material === model.fire) c.material = flameFire; });
  // What he throws goes from where the coal is.
  Object.assign(model, { flameFire, focus: model.parts.coal, headAt: 0 });
  light({ model }, 0.9);
  model.parts.handL.rotation.set(...HANDS.calm, 0);
  works({ model, t: 0 }, 0, null, 0.8);
  return model;
}
