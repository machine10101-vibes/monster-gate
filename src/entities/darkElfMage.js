import * as THREE from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { MAGE_AT, darkElfMageForm } from './darkElfMageForm.js';
import { ELF_U } from './elfForm.js';
import { buildElf, clock, trappings } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';

/**
 * How the Dark Elf Mage goes about it (his body is src/entities/darkElfMageForm.js): upright and unhurried in his long robe,
 * the staff beside him, three shards of its crystal going slowly round him. When he throws, they fly in to where the light
 * gathers, over his hand or over the staff, and burst out from it as it goes.
 */
const { cos, sin, max, min, PI } = Math;

const CALM = stance({ lean: 0.02, twist: 0.08, turn: 0.04, crouch: 0.015, rx: -0.42, rz: 0.4, re: -0.85, rb: -1.56, ra: 0.02, lx: -0.12, lz: 0.2, le: -0.95, lw: -0.1, x0: -0.03, z0: 0.02, x1: 0.05, z1: -0.04, hx: 0.02 });
const UP = stance({ lean: 0.1, twist: -0.18, turn: -0.08, crouch: 0.05, rx: -0.62, rz: 0.42, re: -0.75, rb: -1.42, lx: -0.62, lz: 0.42, le: -1.1, lw: -0.4, z0: -0.1, z1: 0.14, hx: -0.02 }, CALM);

export const MAGE_KIND = {
  calm: CALM, up: UP,
  plain: ['fling', 'loose'],
  run: { lean: 0.26, twist: 0, turn: 0, rx: -0.62, rz: 0.4, re: -0.8, rb: -1.3, lx: 0.15, lz: 0.4, le: -0.7, crouch: 0.05 },
  habits: [
    // He turns one of the shards over his palm; he bows his head to the staff and listens; he writes in the air with a finger.
    (C) => ({ lx: -0.78, ly: 0.2, lz: 0.02, le: -1.25, lw: -0.35, hx: 0.24, hy: -0.32, twist: -0.06, jaw: 0.05 + 0.05 * sin(C.into * 50) }),
    (C) => ({ rx: -0.9, rz: 0.12, re: -1.2, rb: -1.62 + 0.03 * sin(C.into * 8), hx: 0.16, hy: 0.36, hz: -0.2, lx: -0.2, le: -0.6 }),
    (C) => ({ lx: -1.45 + 0.22 * sin(C.into * 13), lz: 0.12 + 0.24 * cos(C.into * 13), le: -0.55, lw: 0.2, hx: -0.06 + 0.05 * sin(C.into * 13), hy: -0.18, jaw: 0.06 + 0.06 * sin(C.into * 44) }),
  ],
  blows: {
    // The light gathers over his raised hand, and he flings it from the shoulder.
    fling: [
      stance({ lean: -0.16, tip: -0.06, twist: -0.62, turn: -0.26, crouch: 0.03, rx: -0.75, rz: 0.5, re: -0.7, rb: -1.5, lx: -2.5, lz: 0.42, le: -0.62, lw: -0.7, z0: 0.14, z1: -0.14, jaw: 0.25, hx: -0.16, hy: -0.18 }, UP),
      stance({ lean: 0.4, tip: 0.1, twist: 0.62, turn: 0.28, crouch: 0.13, rx: -0.1, rz: 0.6, re: -0.75, rb: -1.4, lx: -1.62, lz: -0.1, le: -0.06, lw: 0.4, z0: 0.36, z1: -0.18, jaw: 0.42, hx: -0.04 }, UP), { swing: 0.15, late: 0.01, past: 0.14, hold: 0.3, back: 0.6 },
    ],
    // Both hands on the staff, right up over him; then it comes down level and looses what has gathered at its head.
    loose: [
      stance({ lean: -0.14, tip: -0.06, twist: 0.12, turn: 0.06, crouch: 0, rx: -2.15, rz: 0.12, re: -0.9, rb: -1.75, two: 1, z0: 0.1, z1: -0.12, jaw: 0.3, hx: -0.3 }, UP),
      stance({ lean: 0.36, tip: 0.12, twist: 0.3, turn: 0.16, crouch: 0.16, fwd: 0.05, rx: -1.25, rz: 0.02, re: -0.45, rb: -0.3, two: 1, z0: 0.4, z1: -0.28, jaw: 0.42, hx: -0.06 }, UP), { swing: 0.17, late: 0.01, past: 0.08, hold: 0.32, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.3, turn: 0.1, crouch: 0.08, rx: -0.75, rz: 0.55, re: -0.7, rb: -1.35, lx: -1.1, lz: 0.7, le: -1.0, z0: 0.2, z1: -0.3, hx: 0.28, jaw: 0.35 }, CALM),
  beat: { breaths: 1.7, every: 3.8 },
  fall: { way: 1, flat: 0.22, knees: 0.6, down: 1.1, drop: { from: 0.3, to: [1.0, 0.5], turn: 0.35, over: 0.3, long: 0.55 } },
  each(m, dt, C, s, wind, blow) {
    const p = m.model.parts;
    trappings(m, dt, C, { tail: { x: 0, stiff: 44, damp: 6 } });
    const lean = p.hip.rotation.x + p.body.rotation.x + p.head.rotation.x;
    // His hair hangs down however he bends, and lifts off his back as he goes.
    swing(m, 'mane', p.mane, dt, { x: clamp(-lean * 0.75 + 0.09 * min(5, Math.hypot(m.avx || 0, m.avz || 0)) + 0.05 * sin(clock(m) * 1.7), -0.35, 0.8), z: -p.head.rotation.z * 0.8 - (m.yawRate || 0) * 0.08, stiff: 40, damp: 6 });
    works(m, dt, C, s, wind, blow);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p, root } = m.model;
    p.orb.visible = false;
    p.orb.position.copy(p.hip.position);
    p.mane.rotation.x += (-0.08 * over - p.mane.rotation.x) * soon(dt, 7);
    p.mane.rotation.z += (0.3 * over * (m.deadSide || 1) - p.mane.rotation.z) * soon(dt, 5);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, lerp(0.42, 0.1, over));
    // The robe settles flat about his legs.
    p.skirts.scale.z = lerp(1, 0.6, ramp(0.55, 1.1, u));
    p.skirts.position.z = lerp(0, 0.03, ramp(0.55, 1.1, u));
    // Nothing holds the shards up any longer: they drop where they are, one after another, bounce once and lie there.
    root.updateMatrix();
    _m.copy(root.matrix).invert();
    p.shards.forEach((o, i) => {
      const D = ((m.shed ||= [])[i] ||= { at: o.position.clone().applyMatrix4(root.matrix), r: o.rotation.clone() });
      const s = max(0, u - 0.18 - i * 0.13);
      const long = Math.sqrt(max(0.02, D.at.y - LOW) / 5.5);
      const after = s - long;
      const hop = after > 0 && after < 0.26 ? sin((after / 0.26) * PI) * 0.1 : 0;
      const k = clamp(s / (long + 0.2), 0, 1);
      o.position.set(D.at.x, max(LOW, D.at.y - 5.5 * s * s) + hop, D.at.z).applyMatrix4(_m);
      o.quaternion.setFromEuler(_r.set(lerp(D.r.x, PI / 2, k), D.r.y + k * 2, lerp(D.r.z, 0.3 * (i - 1), k))).premultiply(_q.setFromRotationMatrix(_m));
      o.scale.setScalar(1);
    });
  },
};
const LOW = 0.045;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Euler();
const _to = new THREE.Vector3();
const _at = new THREE.Vector3();
/** The light he throws and the shards that go round him, in the model's own metres: over his palm or over the staff, whichever this one goes from. */
function works(m, dt, C, s, wind, blow) {
  const { parts: p, root } = m.model;
  const B = (m.arts ||= { orb: 0, near: 0, staff: 0 });
  const t = clock(m);
  const staff = s != null && blow === 'loose';
  if (s == null || s < 0) B.staff = staff ? 1 : 0;
  const from = B.staff ? [p.hand, MAGE_AT.gem] : [p.handL, MAGE_AT.palm];
  _to.fromArray(from[1]).multiplyScalar(ELF_U).applyMatrix4(placeOf(from[0], root, _m));
  const got = s != null && s < 0 ? ramp(-wind * 0.92, -wind * 0.2, s) : 0;
  const { game } = m;

  B.orb = s != null && s >= 0 ? 0 : B.orb + (got * (1 + 0.25 * ramp(-0.2, 0, s ?? -1)) - B.orb) * soon(dt, got ? 18 : 30);
  p.orb.position.copy(_to);
  if (B.staff) p.orb.position.y += 0.02;
  p.orb.visible = B.orb > 0.03;
  if (p.orb.visible) {
    p.orb.scale.setScalar(B.orb * (B.staff ? 1.5 : 1) * (1 + sin(t * 31) * 0.05 + sin(t * 47) * 0.04));
    p.orb.rotation.set(t * 2.3, t * 3.7, 0);
    p.orb.getWorldPosition(_at);
    game?.vfx?.glowNow?.(_at.x, _at.y, _at.z, 0xcc84ff, 0.6 + B.orb * 1.7, 0.85 * min(1, B.orb + 0.2));
    // Motes run in to it from the air about him.
    for (const { R } of monsterEvents(m, 'moon', 24, got > 0.1)) {
      const a = R() * PI * 2;
      const h = R() * 1.2 - 0.6;
      const r = 0.5 + R() * 0.5;
      game?.fx?.emit?.(_at.x + cos(a) * r, _at.y + h, _at.z + sin(a) * r, (-cos(a) * r) / 0.34, -h / 0.34, (-sin(a) * r) / 0.34, R() < 0.4 ? 0xffedff : 0xcc84ff, 0.04 + R() * 0.04, 0.34, 0);
    }
  }

  // The shards: a slow ring about his waist; drawn in close about the light as it gathers, and flung wide as it goes.
  const burst = s != null && s >= 0 ? ramp(0, 0.1, s) * (1 - ramp(0.12, 0.85, s)) : 0;
  B.near += (got - B.near) * soon(dt, got ? 12 : 26);
  const muse = C.what != null && C.what < 1 / 3 && s == null ? smooth(min(1, m.fighting?.habit || 0)) : 0;
  p.shards.forEach((o, i) => {
    const a = t * 0.85 + (i * PI * 2) / 3;
    const wide = 0.74 + 0.55 * burst;
    _at.set(sin(a) * wide, 1.22 + 0.1 * sin(t * 1.3 + i * 2.1) + 0.3 * burst, cos(a) * wide * 0.92);
    const n = B.near;
    if (n > 0.002) {
      const b = t * 9 + (i * PI * 2) / 3;
      const r = 0.26 + 0.22 * (1 - n);
      _at.lerp(_v.set(_to.x + cos(b) * r, _to.y + sin(b * 0.7 + i) * 0.12, _to.z + sin(b) * r), smooth(n));
    }
    if (!i && muse > 0.002) _at.lerp(_to, muse);
    o.position.copy(_at);
    o.rotation.set(0.25 * sin(t * 0.9 + i) + n * 1.2, a * 2 + n * t * 6, 0.25 + 0.5 * n);
    o.scale.setScalar(1 - 0.25 * n);
  });
}
const _v = new THREE.Vector3();

const LOOK = {
  kind: MAGE_KIND, at: MAGE_AT, held: 'staff', skirts: 'skirts', skirtTop: -2, edge: [MAGE_AT.gem[1] - 5, MAGE_AT.gem[1] + 6], weapon: { grip: 0.32, slide: 0.5, palm: 0.06 }, hem: { stiff: 70, damp: 7, wide: 0.23, long: true },
  gait: { stride: 0.78, lift: 0.08, swing: 0.6 },
  extra(p, hang) {
    p.mane = hang(p.head, MAGE_AT.tail, 'mane');
    const [x, y, z] = MAGE_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'spars');
    p.capL = hang(p.body, MAGE_AT.skull, 'skull');
    const root = p.hip.parent;
    p.shards = [0, 1, 2].map((i) => hang(root, [sin((i * PI * 2) / 3) * 17, 28, cos((i * PI * 2) / 3) * 16], 'shard'));
    p.orb = hang(root, [0, 0, 0], 'orb');
    p.orb.visible = false;
  },
};

export function buildDarkElfMage() {
  return buildElf(darkElfMageForm(), LOOK);
}
