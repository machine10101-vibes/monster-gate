import { Matrix4, Quaternion, Vector3 } from 'three';
import { OGRE } from '../data/cyclopsKing.js';
import { clamp, glance, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart, layAlong } from './boneFall.js';
import { CYC_U } from './cyclopsForm.js';
import { buildCyclops, close, dangle, hangings, watch } from './cyclopsRig.js';
import { clock, fade } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { stance, swing } from './man.js';
import { monsterEvents } from './monsterDice.js';
import { giveStaff, walkStaff } from './plantedStaff.js';
import { BUTT, SEER_AT, SEER_BONES, STONE_R, stoneSeerForm } from './stoneSeerForm.js';

/**
 * How Mogra goes about it (her body is src/entities/stoneSeerForm.js): bent over her staff, one step and then another, with the
 * stone going before her over her left hand to see the way. She sends it straight from her palm, or lifts it over her head and
 * brings it down with the staff; and then she holds her hand out over the floor until the floor gives her another.
 */
const { sin, cos, max, min, PI } = Math;
const U = CYC_U;

/** How the throw goes, by seconds from the stone leaving her: her hand goes down over the floor, the next breaks out of it, and has come to her hand. */
const NEXT = [0.2, 0.62, 0.74, 1.3];
/** The bones out of the air and on the floor, 0 to 1, and back; and the stone up over her, and down. */
const thrown = (into) => ramp(0.32, 0.38, into) * (1 - ramp(0.64, 0.72, into));
const aloft = (into) => smooth(ramp(0.28, 0.4, into) * (1 - ramp(0.62, 0.74, into)));
const THROW = { swing: 0.26, late: 0.1, past: 0.12, hold: 0.2, back: 0.4 };

/*
 * In her stances `sp` is how her left palm is turned, from straight up over to the front (a half turn is straight down), `sy`
 * how far to her left, and `sr` how much further from it than usual the stone is.
 */
const CALM = stance({ lean: 0.3, twist: 0.04, turn: 0.02, crouch: 0.05, rx: 0.09, ry: -0.14, rz: 0.59, re: -1.24, rb: -1.6, ra: -0.13, rr: -0.28, lx: -0.13, ly: 0.47, lz: 0.59, le: -1.07, sp: 0.1, sy: 0, sr: 0, z0: 0.05, z1: -0.05, hx: -0.12 });
const UP = stance({ lean: 0.36, twist: -0.12, turn: -0.06, crouch: 0.1, rx: 0.17, ry: 0.14, rz: 0.55, re: -1.52, rb: -1.65, ra: -0.01, rr: -0.52, lx: -0.56, ly: 0.66, lz: 0.44, le: -1.09, sp: 0.3, z0: 0.18, z1: -0.18, hx: -0.16, jaw: 0.05 }, CALM);
/** Her hand out over the floor, and what is under it on its way up. */
const REACH = stance({ lean: 0.5, twist: -0.1, crouch: 0.12, rx: 0.07, ry: 0.12, rz: 0.57, re: -1.57, rb: -1.65, ra: -0.03, rr: -0.79, lx: -1.01, ly: 1.11, lz: 0.14, le: -0.33, sp: 2.7, hx: 0.1 }, UP);

export const SEER_KIND = {
  calm: CALM, up: UP,
  shots: ['push', 'cast'],
  run: { lean: 0.44, crouch: 0.1 },
  habits: [
    // She throws the knucklebones down and bends to read them; holds the stone up to her eye, and it looks back; sends it up to look round while she stands with her own eye shut; and puts her ear to the staff.
    (C) => { const k = thrown(C.into); return { lean: 0.5 + 0.06 * k, crouch: 0.1, hx: 0.12, hy: -0.2 + 0.12 * sin(C.into * 22) * k, rx: -0.04, ry: 0, rz: 0.58, re: -1.52, rb: -1.62, ra: -0.07, rr: 0.1, lx: -0.48, ly: 0.31 + 0.4 * k, lz: 0.48, le: -0.9, sp: 0.2 + 2 * k, sr: 0.2 }; },
    (C) => ({ lean: 0.26, hx: -0.02, hy: -0.12, hz: 0.12 * sin(C.into * 13), rx: 0.08, ry: -0.15, rz: 0.57, re: -1.16, rb: -1.6, ra: -0.11, rr: -0.03, lx: -1.17, ly: 1.08, lz: 0.17, le: -0.5, sp: 0.05 }),
    (C) => { const k = aloft(C.into); return { lean: 0.16, hx: -0.18 * k, rx: 0.18, ry: -0.09, rz: 0.57, re: -1.28, rb: -1.61, ra: -0.09, rr: -0.15, lx: -0.72, ly: -0.26, lz: 0.84, le: -1.85, sp: 0, sr: 2.3 * k }; },
    (C) => ({ lean: 0.34, roll: -0.16, side: 0.05, twist: -0.12, hx: 0.1, hy: 0.2, hz: -0.3 + 0.03 * sin(C.into * 15), sr: -0.12 }),
  ],
  blows: {
    // Drawn in beside her shoulder, and pushed straight out from it.
    push: [
      stance({ lean: 0.12, twist: 0.5, turn: 0.3, crouch: 0.12, z0: 0.4, z1: -0.3, rx: 0.16, ry: -0.65, rz: 0.7, re: -1.12, rb: -1.51, ra: -0.18, rr: -0.35, lx: 0.9, ly: -0.89, lz: 0.24, le: -1.99, sp: -0.4, hy: -0.4 }, UP),
      stance({ lean: 0.5, twist: -0.45, turn: -0.3, crouch: 0.14, z0: 0.46, z1: -0.36, rx: 0.55, ry: 0.55, rz: 0.4, re: -1.72, rb: -1.7, ra: 0.35, rr: -0.35, lx: -2.09, ly: 1.18, lz: -0.41, le: -0.73, sp: 2.6, hy: 0.35, jaw: 0.4 }, UP), { ...THROW, late: 0.03 },
    ],
    // Up over her head with her staff off the floor, and both down together.
    cast: [
      stance({ lean: -0.06, twist: 0.12, crouch: 0.02, rx: 0.11, ry: 0, rz: 0.57, re: -1.65, rb: -1.56, ra: -0.05, rr: -0.51, lx: -1.11, ly: 0.01, lz: 1.26, le: -2.09, sp: 0.05, hx: -0.4 }, UP),
      stance({ lean: 0.6, twist: -0.2, crouch: 0.18, z0: 0.4, z1: -0.3, rx: 0.06, ry: 0.28, rz: 0.58, re: -1.66, rb: -1.68, ra: 0.02, rr: 0.03, lx: -1.64, ly: 1.1, lz: -0.03, le: -0.49, sp: 2, jaw: 0.5 }, UP), THROW,
    ],
  },
  stagger: stance({ lean: 0.06, twist: 0.24, crouch: 0.1, z0: 0.16, z1: -0.26, rx: 0.1, ry: -0.37, rz: 0.6, re: -1.05, rb: -1.56, ra: -0.08, rr: -0.31, lx: -1.36, ly: 0.89, lz: 0.31, le: -0.83, sp: -1.4, hx: 0.2, jaw: 0.4 }, CALM),
  beat: { breaths: 1.2, every: 5, slouch: 0.06 },
  fall: { way: 1, flat: 0.45, knees: 0.7, down: 1.4, drop: { from: 0.3, to: [1, 0.4], turn: 0.4, over: PI / 2, long: 0.6 } },
  // Everyone counts from the same throw, whatever World 1 has her do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = m.thrown == null ? 0 : ramp(NEXT[0], NEXT[1], m.thrown) * (1 - ramp(NEXT[2], NEXT[3], m.thrown));
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], REACH[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    const [fb, lr] = hangings(m, dt, C);
    dangle(m, 'charms', dt, fb, lr, { out: 0.1 });
    const [reads, peers, sends, harks] = [0, 1, 2, 3].map((n) => habitOf(m, n));
    const reeling = m.state === 'stagger';
    watch(m, dt, C, s, wind, { hk: max(C.hk, reeling ? 1 : 0), droop: -0.16, lid: max(sends, 0.5 * harks, 0.25 * peers), at: peers > 0.4 ? [-0.42, 0.12] : reads > 0.4 ? [-0.3, 0.42] : null });
    // Over her head with the stone, and down on the floor as it goes.
    const lifts = blow === 'cast' && s != null ? ramp(-wind * 0.95, -wind * 0.45, s) * (1 - ramp(-0.1, 0.03, s)) : 0;
    walkStaff(m, dt, { free: reeling, lift: 0.36 * lifts });
    drapes(m, dt, fb, lr);
    floats(m, dt, C, s, { reads, peers, sends, reeling });
    strikes(m, s, blow);
  },
  // She goes down on her face, and the stones in her back stand up as they stood on the hill.
  fallen(m, dt, u, { over, give }) {
    const { parts: p } = m.model;
    const side = m.deadSide || 1;
    fade(m, dt);
    close(m, dt, u);
    p.skirts.scale.y = 1 - 0.3 * give * (1 - over);
    for (const cap of ['L', 'R']) p[`cap${cap}`].quaternion.identity().slerp(p[`arm${cap}`].quaternion, lerp(0.36, 0.2, over));
    if (over > 0.3) for (const o of [p.braids, p.tassel, p.charms]) layAlong(m, o);
    // Its eye goes round with it, and shuts as it comes to rest.
    p.sight.scale.y = max(0.04, 1 - ramp(1.1, 1.9, u));
    m.lets ||= [
      ...(p.stone.visible ? [{ o: p.stone, at: 0.1, v: [-1.1, 0.4, 0.9], spin: [6, 0, 5], lie: 'roll', big: true, r: STONE_R * U, bounce: 0.24 }] : []),
      ...p.bones.map((o, i) => ({ o, at: 0.06 + i * 0.05, v: [-0.5 + 0.7 * i - 0.3 * side, 1 + 0.4 * i, 1.1 - 0.35 * i], spin: [9, 3 * i, -7 + 5 * i], lie: 'long', big: true, bounce: 0.34 })),
    ];
    fallApart(m, u, m.lets, (q, hard) => { if (q.o === p.stone && hard > 1.2) { q.o.getWorldPosition(_v); m.game?.fx?.dust?.(_v.x, m.y, _v.z, 5, 1.4, OGRE.dust); } });
    if (u > 1.38 && !m.deadFlags?.thud && m.game?.fx) {
      (m.deadFlags ||= {}).thud = 1;
      p.body.localToWorld(_v.set(0, 0, 0));
      m.game.fx.dust?.(_v.x, m.y, _v.z, 16, 3, OGRE.dust);
    }
  },
};
/** How far over she has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === SEER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
const _v = new Vector3();
const _n = new Vector3();
const _f = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
const _b = new Matrix4();
const _q = new Quaternion();
const _p = new Quaternion();

/** Her plaits hang plumb from the sides of her head, however she bends; and what is tied to the staff swings. */
function drapes(m, dt, fb, lr) {
  const p = m.model.parts;
  for (const [key, how] of [['braids', { x: fb * 0.6, z: lr * 0.6, k: 0.86, most: 0.9, stiff: 60, damp: 5 }], ['tassel', { x: fb * 1.4, z: lr * 1.6, k: 1, most: 9, stiff: 90, damp: 2.6 }]]) {
    _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(p[key].parent, m.obj, _m))).invert());
    swing(m, key, p[key], dt, { x: clamp(how.k * Math.atan2(-_v.z, -_v.y) + how.x, -how.most, how.most), z: clamp(how.k * Math.asin(clamp(_v.x, -1, 1)) + how.z, -how.most, how.most), stiff: how.stiff, damp: how.damp });
  }
}

/** How far over her palm the middle of the stone is. */
const HOVER = 6.8 * U;
/** Turns her left hand so that the palm faces the way her stance says (`turn`, `aside`), and gives where that is over it, in the model. */
function offers(model, turn, aside, out) {
  const { parts: p, root } = model;
  _n.set(sin(aside) * sin(turn), cos(turn), cos(aside) * sin(turn));
  placeOf(p.elbowL, root, _m);
  _q.setFromRotationMatrix(_b.extractRotation(_m));
  // The fingers go on from the forearm, and up where the palm is pushed out before it.
  _f.set(0, -1, 0).applyQuaternion(_q);
  _f.y += 1.7 * max(0, _f.dot(_n));
  _f.addScaledVector(_n, -_f.dot(_n)).normalize().negate();
  _z.crossVectors(_n, _f);
  _p.setFromRotationMatrix(_b.makeBasis(_n, _f, _z));
  p.handL.quaternion.copy(_q.invert()).multiply(_p);
  out.copy(p.handL.position).applyMatrix4(_m).addScaledVector(_f, -2.6 * U);
  return _n;
}

/** Where the next stone comes up through the floor, and where the bones fall as she reads them, in metres of the model. */
const BREAKS = [-0.24, -STONE_R * U, 0.78];
const LIE = [[-0.42, 0.98, 0.5], [-0.14, 1.12, 2.3], [-0.24, 0.8, 4.2]];
/** Each of the three on a spring of its own. */
const spread = (S, to, dt, stiff, damp) => S.v.forEach((q, i) => S.at.setComponent(i, spring(q, to.getComponent(i), stiff, damp, dt)));

/** The stone, its eye, and the three bones that go round it. */
function floats(m, dt, C, s, { reads = 0, peers = 0, sends = 0, reeling = false } = {}) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const S = (m.sees ||= { at: null, v: [0, 1, 2].map(() => ({ x: 0, v: 0 })), look: [0, 0], open: 1 });
  const t = clock(m);
  const n = offers(m.model, sp.sp, sp.sy, _v);
  const hunting = !!m.state && !/idle|wander|stand/.test(m.state);
  _v.addScaledVector(n, HOVER * (1 + sp.sr));
  _v.y += 0.02 * sin(t * 1.7) * (hunting ? 0.5 : 1);
  _v.x -= 0.08 * peers;
  _v.y += 0.06 * peers;
  _v.z += 0.16 * peers;
  // It comes in before her as it goes.
  if (s != null) _v.x = lerp(_v.x, -0.24, ramp(-0.24, 0, s));
  if (reeling) _v.set(-0.56, 0.46 + 0.05 * sin(t * 13), 0.56);
  if (!S.at) { S.at = _v.clone(); S.v.forEach((q, i) => { q.x = _v.getComponent(i); }); }

  /* Once it is thrown there is none; and then the next, up out of the floor. */
  const T = m.thrown;
  const none = T != null && T < NEXT[1];
  const born = T == null ? 1 : ramp(NEXT[1], NEXT[3], T);
  const ring = (S.ring ||= _v.clone());
  ring.lerp(_v, soon(dt, s != null ? 30 : 9));
  if (T != null && T > NEXT[0] && none) S.v.forEach((q, i) => { q.x = BREAKS[i]; q.v = 0; S.at.setComponent(i, q.x); });
  else if (born < 1) { const k = smooth(born); BREAKS.forEach((v, i) => _v.setComponent(i, lerp(v, _v.getComponent(i), k))); }
  const quick = s != null || born < 1;
  if (!none || T <= NEXT[0]) spread(S, _v, dt, quick ? 900 : reeling ? 60 : 90, quick ? 56 : reeling ? 7 : 13);
  if (S.gone && !none) breaks(m);
  S.gone = none;
  p.stone.visible = !none;
  p.stone.userData.rises = born < 1;
  p.stone.position.copy(S.at);

  /* It looks where she cannot: at whoever is hunted, at her, or all round. */
  const g = glance(m, t + 11, 2.1);
  const [yaw, pitch] = peers > 0.3 ? [PI * 0.82, -0.1] : hunting ? [0, 0.16] : [g.yaw * 1.5, 0.1 - 0.3 * g.high];
  [yaw, pitch].forEach((v, i) => { S.look[i] += (v - S.look[i]) * soon(dt, hunting ? 14 : 6); });
  const turn = sends * 2 * PI * smooth(ramp(0.38, 0.66, C?.into ?? 0));
  p.stone.rotation.set(S.look[1] + (reeling ? 0.5 : 0), S.look[0] + turn, 0.1 * sin(t * 0.9), 'YXZ');
  const open = born < 1 ? ramp(0.55, 0.9, born) : reeling ? 0.35 : s != null && s < 0 ? 1.12 : 1 - 0.94 * ramp(0.93, 0.98, (t * 0.23 + 0.4) % 1);
  S.open += (open - S.open) * soon(dt, 18);
  p.sight.scale.set(1, max(0.04, S.open), 1);

  /* The bones go round it, or round where it will be; or lie as they fell. */
  const down = reads > 0.5 ? thrown(C.into) : 0;
  p.bones.forEach((o, i) => {
    const a = t * 1.1 + (i / 3) * 2 * PI;
    const [x, z, turned] = LIE[i];
    const far = 6.6 * U * (reeling ? 1.5 : 1);
    const arc = 4 * down * (1 - down) * (0.12 + 0.05 * i);
    o.position.set(lerp(ring.x + far * cos(a), x, down), lerp(ring.y + 1.5 * U * sin(a * 2 + i), 1.9 * U, down) + arc, lerp(ring.z + far * sin(a), z, down));
    o.rotation.set(lerp((a * 1.3 + i) % (2 * PI), PI / 2, down), lerp(a % (2 * PI), turned, down), lerp((a * 0.7) % (2 * PI), 0, down), 'YXZ');
  });
  if (down > 0.9 && !(S.down > 0.9)) dusts(m, LIE[1][0], LIE[1][1], 5, 1);
  S.down = down;
}
const dusts = (m, x, z, many, hard) => {
  if (!m.game?.fx) return;
  m.obj.localToWorld(_f.set(x, 0, z));
  m.game.fx.dust?.(_f.x, m.y, _f.z, many, hard, OGRE.dust);
};
/** The floor gives her another. */
function breaks(m) {
  dusts(m, BREAKS[0], BREAKS[2], 9, 1.7);
  if (m.game?.fx) m.game.fx.burst?.(_f.x, m.y + 0.15, _f.z, [OGRE.rock, OGRE.rockHi, OGRE.dust], 9, 2.6, 0.09, 0.5);
}
/** The dust her front foot comes down in as she pushes it, or the foot of the staff as she brings it down. */
function strikes(m, s, blow) {
  if (s == null || s < -0.03 || s > 0.3 || m.thumped === m.stateN) return;
  m.thumped = m.stateN;
  const { parts: p, staff } = m.model;
  if (blow === 'cast') p.staff.localToWorld(_v.set(0, -staff.butt, 0));
  else p.footL.getWorldPosition(_v);
  m.game?.fx?.dust?.(_v.x, m.y, _v.z, blow === 'cast' ? 11 : 6, blow === 'cast' ? 2.2 : 1.5, OGRE.dust);
}

const LOOK = {
  kind: SEER_KIND, at: SEER_AT, bones: SEER_BONES, held: 'haft', skirts: 'skirts', skirtTop: -1, hem: { stiff: 60, damp: 7, wide: 0.24 },
  weapon: { grip: -0.3, palm: 0.02, out: 0.8, slide: 0.6 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.staff = hang(p.hand, [0, 0, 0], 'staff');
    p.tassel = hang(p.staff, SEER_AT.tassel, 'tassel');
    for (const [k, s] of [['L', -1], ['R', 1]]) p[`cap${k}`] = hang(p.body, [s * 8, 10.4, 0], `cap${k}`);
    p.braids = hang(p.head, SEER_AT.braids, 'braids');
    p.charms = hang(p.hip, SEER_AT.charms, 'charms');
    p.stone = hang(root, [0, 0, 0], 'stone');
    p.sight = hang(p.stone, SEER_AT.sight, 'sight');
    p.bones = [0, 1, 2].map(() => hang(root, [0, 0, 0], 'knuckle'));
    p.gun = p.stone;
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildStoneSeer() {
  const model = buildCyclops(stoneSeerForm(), LOOK);
  model.fighter.carry = 0.4;
  model.fighter.offers = 0.16;
  giveStaff(model, { rig: model.parts.staff, butt: (BUTT + 0.4) * U, most: 0.52 });
  // A picture of her is taken as she is built: the stone over her hand from the first.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM } };
  floats(still, 0, null, null);
  return model;
}
