import { clamp } from '../engine/voxel.js';
import { DAWN_THRONE, HELL_THRONE } from '../data/throneHalls.js';
import { DAWN, HOLY_JUGGERNAUT, SHADE, SHADOW_KING, THRONE_COOLDOWN, THRONE_LORDS, THRONE_RAGE } from '../data/throneLords.js';
import { TAU } from './beastMove.js';
import { kneeLift } from './limbJoints.js';
import { monsterEvents } from './monsterDice.js';
import { makeAreaBoss } from './areaBossAI.js';
import { blowTime, worldBlow } from './blow.js';
import { specialKeys } from './bossSpecials.js';
import { attackClock, howOf, strokeAt } from './strokes.js';
import { buildHolyJuggernaut, buildShadowKing } from './throneLordModels.js';
import { scatter, shock } from './impactFx.js';

/**
 * The lords of the two thrones: the Holy Juggernaut, leader of the Holy Knights, and the Shadow King, leader of the
 * Demon Knights. The brain, the marks on the floor and what each blow does are the shared area boss's
 * (src/entities/areaBossAI.js, src/data/throneLords.js); this file is their body language. They are on the knights'
 * rig, so a pose is where the weapon is held in both hands (`rig.hold`) and how the body carries it:
 *
 *   pos, dir       the weapon's grip and the way it points, before his chest (x to his left, y up, z ahead)
 *   face           which way the weapon's flat faces
 *   hi, lo         the hands' places along it, where they are not the usual ones
 *   free           where his other hand goes when it leaves the weapon
 *   lean, twist    the torso; ll, lr, kl, kr the legs; crouch how far he sinks; hx his chin
 */
const POSE0 = { lean: 0, twist: 0, roll: 0, ll: 0, lr: 0, kl: 0, kr: 0, crouch: 0, hx: 0 };
const NUM = Object.keys(POSE0);
const P = (o) => ({ face: [0, 0, 1], ...POSE0, ...o });
const mixV = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
/** Where the left hand rests on the weapon in a pose that keeps it there: the start of the way to a free hand. */
const onHaft = (p, hi) => {
  const l = Math.hypot(...p.dir) || 1;
  return p.pos.map((v, i) => v + (p.dir[i] / l) * hi);
};
function mix(a, b, u, HI) {
  const out = { pos: mixV(a.pos, b.pos, u), dir: mixV(a.dir, b.dir, u), face: mixV(a.face, b.face, u) };
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * u;
  for (const k of ['hi', 'lo']) if (a[k] != null || b[k] != null) out[k] = (a[k] ?? HI[k]) + ((b[k] ?? HI[k]) - (a[k] ?? HI[k])) * u;
  if (a.free || b.free) out.free = mixV(a.free || onHaft(a, HI.reach), b.free || onHaft(b, HI.reach), u);
  return out;
}

/** The Holy Juggernaut: everything is weight. The maul goes up slowly and comes down once. */
const JUG = {
  hold: { hi: 0.74, lo: -0.12, reach: 1.12 },
  stand: P({ pos: [0.36, 0.0, 1.04], dir: [-0.95, 0.74, 0.1], lean: 0.05 }),
  walk: 1.55,
  poses: {
    judgment: [
      P({ pos: [0.12, 0.98, 0.42], dir: [-0.1, 0.8, -0.8], lean: -0.26, ll: 0.22, lr: -0.24, kl: 0.2, kr: 0.12, crouch: 0.06, hx: -0.2 }),
      P({ pos: [0.06, 0.16, 0.92], dir: [0, 0.13, 1], lean: 0.56, ll: -0.62, lr: 0.42, kl: 0.72, kr: 0.34, crouch: 0.26, hx: -0.2 }),
    ],
    dawnsweep: [
      P({ pos: [-0.1, 0.1, 0.86], dir: [-1, 0.06, -0.12], face: [0, 1, 0], lean: 0.12, twist: -0.85, ll: -0.35, lr: 0.3, kl: 0.4, kr: 0.2, crouch: 0.12 }),
      P({ pos: [-0.05, 0.06, 0.98], dir: [0.55, 0.2, 1], face: [0, 1, 0], lean: 0.2, twist: 0.95, ll: 0.3, lr: -0.4, kl: 0.2, kr: 0.45, crouch: 0.16 }),
    ],
    crusade: [
      P({ pos: [0.4, -0.06, 0.86], dir: [-1, 0.16, -0.35], lean: 0.42, twist: 0.35, ll: -0.7, lr: 0.6, kl: 0.8, kr: 0.6, crouch: 0.22, hx: -0.2 }),
      P({ pos: [0.62, 0.32, 1.02], dir: [-1, 0.12, 0.05], lean: 0.6, twist: 0.3, crouch: 0.14, hx: -0.3 }),
    ],
    smite: [
      P({ pos: [0.14, 0.86, 0.62], dir: [-0.04, 1, 0.05], lean: -0.14, ll: 0.12, lr: -0.12, hx: -0.42 }),
      P({ pos: [0.1, 0.3, 1.0], dir: [-0.02, 0.62, 1], lean: 0.3, ll: -0.45, lr: 0.32, kl: 0.45, kr: 0.2, crouch: 0.12, hx: -0.1 }),
    ],
    consecrate: [
      P({ pos: [0.12, 0.62, 0.84], dir: [0, 1, 0.02], hi: 0.8, lo: 0.2, lean: -0.1, ll: 0.1, lr: -0.1, hx: -0.3 }),
      P({ pos: [0.06, -0.26, 0.9], dir: [0, 1, 0.12], hi: 0.82, lo: 0.36, lean: 0.2, ll: -0.72, lr: 0.3, kl: 1.0, kr: 0.6, crouch: 0.3, hx: 0.34 }),
    ],
    dawnfall: [
      P({ pos: [0.08, 1.02, 0.5], dir: [0, 1, -0.2], lean: -0.24, ll: 0.2, lr: -0.2, hx: -0.5 }),
      P({ pos: [0.04, 0.12, 0.94], dir: [0, 0.16, 1], lean: 0.6, ll: -0.9, lr: 0.5, kl: 1.15, kr: 0.6, crouch: 0.4, hx: -0.1 }),
    ],
  },
  // The Heaven Hammer (src/data/bossSpecials.js): his maul goes up to the light, and what comes down is not only his.
  special: [
    [-1.3, null],
    [-0.75, P({ pos: [0.1, 1.12, 0.4], dir: [0, 1, 0.02], lean: -0.26, ll: 0.16, lr: -0.18, hx: -0.55 })],
    [-0.14, P({ pos: [0.08, 1.16, 0.3], dir: [0, 0.9, -0.55], lean: -0.34, ll: 0.22, lr: -0.24, crouch: 0.02, hx: -0.6 })],
    [0.1, P({ pos: [0.04, 0.08, 0.96], dir: [0, 0.06, 1], lean: 0.66, ll: -0.95, lr: 0.52, kl: 1.2, kr: 0.6, crouch: 0.44, hx: -0.12 }), 'in'],
    [0.85, P({ pos: [0.04, 0.09, 0.96], dir: [0, 0.07, 1], lean: 0.62, ll: -0.95, lr: 0.52, kl: 1.2, kr: 0.6, crouch: 0.42, hx: -0.2 })],
    [1.5, null],
  ],
};

/** The Shadow King: quick, long and never quite still. The sword does the work, and his open hand commands the dark. */
const KING = {
  hold: { hi: 0.22, lo: -0.08, reach: 0.33 },
  stand: P({ pos: [0.18, -0.04, 0.96], dir: [-0.66, 1, 0.14], lean: 0.04 }),
  walk: 1.9,
  poses: {
    reaping: [
      P({ pos: [-0.34, 0.2, 0.72], dir: [-1, 0.12, -0.2], face: [0, 1, 0], lean: 0.12, twist: -0.95, ll: -0.35, lr: 0.32, kl: 0.4, kr: 0.2, crouch: 0.12 }),
      P({ pos: [0.18, 0.12, 0.92], dir: [0.7, 0.2, 1], face: [0, 1, 0], lean: 0.22, twist: 1.1, ll: 0.34, lr: -0.45, kl: 0.2, kr: 0.5, crouch: 0.18 }),
    ],
    execution: [
      P({ pos: [0.04, 1.2, 0.34], dir: [-0.06, 0.9, -0.7], lean: -0.26, ll: 0.26, lr: -0.26, kl: 0.2, crouch: 0.04, hx: -0.15 }),
      P({ pos: [0.02, 0.14, 1.0], dir: [0, 0.14, 1], lean: 0.52, ll: -0.7, lr: 0.46, kl: 0.85, kr: 0.36, crouch: 0.28, hx: -0.15 }),
    ],
    shadowstep: [
      P({ pos: [0.24, -0.02, 0.6], dir: [-0.8, -0.18, -0.9], lean: 0.44, twist: 0.4, ll: -0.8, lr: 0.6, kl: 0.95, kr: 0.7, crouch: 0.3, hx: -0.25 }),
      P({ pos: [0.06, 0.36, 1.0], dir: [-0.05, 0.62, 1], lean: 0.56, twist: -0.1, crouch: 0.16, hx: -0.3 }),
    ],
    // His hand goes down to the floor, open; then up, closed, and what lies under the floor comes up with it.
    grasp: [
      P({ pos: [0.52, 0.02, 0.8], dir: [0.55, 0.75, 0.1], free: [-0.62, -0.12, 0.98], lean: 0.26, twist: 0.2, ll: -0.4, lr: 0.3, kl: 0.5, kr: 0.2, crouch: 0.14, hx: 0.1 }),
      P({ pos: [0.56, 0.0, 0.72], dir: [0.7, 0.8, 0.05], free: [-0.72, 1.5, 0.66], lean: -0.16, twist: -0.12, ll: 0.1, lr: -0.12, hx: -0.2 }),
    ],
    // Point down over the floor in both fists; then in, to the guard.
    dread: [
      P({ pos: [0.04, 1.24, 0.72], dir: [0, -1, 0.1], lean: -0.14, ll: 0.14, lr: -0.14, hx: -0.2 }),
      P({ pos: [0.03, 0.34, 0.86], dir: [0, -1, 0.06], lean: 0.24, ll: -0.72, lr: 0.32, kl: 1.0, kr: 0.6, crouch: 0.32, hx: 0.3 }),
    ],
    eclipse: [
      P({ pos: [0.86, 0.36, 0.5], dir: [0.8, 0.7, 0.1], free: [-1.14, 0.62, 0.52], lean: -0.2, ll: 0.12, lr: -0.12, hx: -0.4 }),
      P({ pos: [0.3, 0.5, 0.86], dir: [0.1, 1, 0.1], free: [-0.32, 0.72, 0.98], lean: 0.3, ll: -0.3, lr: 0.3, kl: 0.5, kr: 0.4, crouch: 0.2, hx: 0.3 }),
    ],
    nightfall: [
      P({ pos: [0.04, 1.3, 0.5], dir: [0, 1, -0.1], lean: -0.24, ll: 0.2, lr: -0.2, hx: -0.45 }),
      P({ pos: [0.03, 0.4, 0.96], dir: [0, -0.8, 0.7], lean: 0.34, ll: -0.9, lr: 0.5, kl: 1.15, kr: 0.6, crouch: 0.36, hx: 0.1 }),
    ],
  },
  // The Blade Storm (src/data/bossSpecials.js): his open hand goes down to the floor and up, and up again, and every
  // shadow in it comes up as a sword.
  special: [
    [-1.1, null],
    [-0.5, P({ pos: [0.6, 0.1, 0.62], dir: [0.8, 0.6, -0.3], free: [-0.5, -0.5, 0.95], lean: 0.5, twist: 0.3, ll: -0.75, lr: 0.5, kl: 1, kr: 0.7, crouch: 0.36, hx: 0.2 })],
    [-0.12, P({ pos: [0.6, 0.06, 0.6], dir: [0.8, 0.55, -0.35], free: [-0.46, -0.62, 0.98], lean: 0.56, twist: 0.34, ll: -0.8, lr: 0.52, kl: 1.05, kr: 0.75, crouch: 0.4, hx: 0.24 })],
    [0.03, P({ pos: [0.86, 0.5, 0.4], dir: [0.7, 1, 0.1], free: [-0.8, 1.55, 0.6], lean: -0.2, twist: -0.2, ll: 0.16, lr: -0.16, hx: -0.4 }), 'out'],
    [0.26, P({ pos: [0.86, 0.5, 0.4], dir: [0.7, 1, 0.1], free: [-0.8, 1.5, 0.6], lean: -0.18, twist: -0.2, ll: 0.16, lr: -0.16, hx: -0.36 })],
    [0.44, P({ pos: [0.62, 0.16, 0.62], dir: [0.8, 0.7, -0.2], free: [-0.5, -0.4, 0.96], lean: 0.42, twist: 0.26, ll: -0.65, lr: 0.45, kl: 0.9, kr: 0.6, crouch: 0.3, hx: 0.16 })],
    [0.58, P({ pos: [0.9, 0.62, 0.36], dir: [0.6, 1, 0.1], free: [-0.92, 1.66, 0.5], lean: -0.26, twist: -0.26, ll: 0.2, lr: -0.2, hx: -0.46 }), 'out'],
    [1.05, P({ pos: [0.9, 0.6, 0.36], dir: [0.6, 1, 0.1], free: [-0.92, 1.6, 0.5], lean: -0.24, twist: -0.26, ll: 0.2, lr: -0.2, hx: -0.42 })],
    [1.6, null],
  ],
};
/** Which attacks carry him down the hall, and which swing flat. */
const RUNS = new Set(['crusade', 'shadowstep']);
const FLAT = new Set(['dawnsweep', 'reaping']);

/** The stroke on this rig: the shoulders and the feet lead, the hands follow, and the weapon's head comes round last. */
function swing(a, b, c, share, HI) {
  const by = (part, x, y, z) => {
    const [i, j, k] = share(part);
    return x * i + y * j + z * k;
  };
  const vec = (part, x, y, z) => x.map((v, i) => by(part, v, y[i], z[i]));
  const out = { pos: vec('arm', a.pos, b.pos, c.pos), dir: vec('blade', a.dir, b.dir, c.dir), face: vec('fore', a.face, b.face, c.face) };
  for (const k of NUM) out[k] = by(k === 'hx' ? 'head' : 'body', a[k], b[k], c[k]);
  for (const k of ['hi', 'lo']) if (a[k] != null || b[k] != null || c[k] != null) out[k] = by('arm', a[k] ?? HI[k], b[k] ?? HI[k], c[k] ?? HI[k]);
  if (a.free || b.free || c.free) out.free = vec('arm', a.free || onHaft(a, HI.reach), b.free || onHaft(b, HI.reach), c.free || onHaft(c, HI.reach));
  return out;
}

const safe = (fn) => {
  try {
    fn();
  } catch { /* node tests and the model viewer stub fx */ }
};

/** Poses a lord for this frame. */
function animateLord(LORD, api, m, dt, ctx) {
  const rig = m.model;
  const p = rig.parts;
  const { spd = 0, t } = ctx;
  const at = api.phase(m, dt);
  const { st, bt, wind, hit, wk, sk } = at;
  const HI = LORD.hold;
  const bs = m.baseScale || 1;
  const run = RUNS.has(hit);
  const stride = spd / bs;
  const gait = wind || (hit && !run) ? 0 : run ? 1 : Math.min(1, stride / 1.2);
  m.gaitC = (m.gaitC || 0) + dt * (run ? 12 : 1.4 + stride * LORD.walk);
  const c = m.gaitC;

  // The blow keeps World 1's time (src/entities/strokes.js): the weapon is on its mark as it lands.
  const atk = wind || hit || (st === 'recover' && LORD.poses[m.atk] ? m.atk : null);
  const [s, windS] = atk ? attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: api.SK[atk].wind / (at.enraged ? THRONE_RAGE : 1), strike: api.SK[atk].strike }) : [0, 1];
  const sig = specialKeys(m, LORD.special);
  let T;
  if (sig) T = mix(sig[0] || LORD.stand, sig[1] || LORD.stand, sig[2], HI);
  else if (atk) T = swing(LORD.stand, LORD.poses[atk][0], LORD.poses[atk][1], strokeAt(s, windS, howOf(RUNS.has(atk) ? 'rush' : FLAT.has(atk) ? 'sweep' : 'slam', api.SK[atk].strike)), HI);
  else T = mix(LORD.stand, LORD.stand, 0, HI);

  // Breath, and the weight of the walk.
  const br = Math.sin(t * 1.25);
  T.pos[1] += br * 0.012 + Math.abs(Math.sin(c)) * 0.02 * gait;
  T.lean += br * 0.012 + gait * 0.06;
  T.twist += Math.sin(c) * 0.09 * gait;
  T.roll += Math.sin(c) * 0.05 * gait;
  T.ll += Math.sin(c) * 0.5 * gait;
  T.lr += Math.sin(c + Math.PI) * 0.5 * gait;
  T.kl += kneeLift(c) * 0.72 * gait;
  T.kr += kneeLift(c + Math.PI) * 0.72 * gait;

  // Followed, not set, so one pose runs into the next (the weapon and the body on the same clock).
  const lk = Math.min(1, dt * (sig ? 45 : atk ? 14 + 60 * clamp((s + windS) / 0.14, 0, 1) : 9));
  const sp = m.lordPose;
  if (!sp) m.lordPose = T;
  else {
    for (const k of NUM) sp[k] += (T[k] - sp[k]) * lk;
    for (const k of ['pos', 'dir', 'face']) sp[k] = mixV(sp[k], T[k], lk);
    sp.hi = (sp.hi ?? HI.hi) + ((T.hi ?? HI.hi) - (sp.hi ?? HI.hi)) * lk;
    sp.lo = (sp.lo ?? HI.lo) + ((T.lo ?? HI.lo) - (sp.lo ?? HI.lo)) * lk;
    if (T.free) sp.free = sp.free ? mixV(sp.free, T.free, lk) : T.free;
    else if (sp.free) {
      sp.free = mixV(sp.free, onHaft(sp, HI.reach), lk);
      if (Math.hypot(...sp.free.map((v, i) => v - onHaft(sp, HI.reach)[i])) < 0.04) sp.free = null;
    }
  }
  const o = m.lordPose;
  p.body.rotation.set(o.lean, o.twist, o.roll);
  p.legL.rotation.x = o.ll;
  p.legR.rotation.x = o.lr;
  p.kneeL.rotation.x = o.kl;
  p.kneeR.rotation.x = o.kr;
  p.head.rotation.x = o.hx - o.lean * 0.35;
  p.head.rotation.y += ((wind || hit ? -o.twist * 0.7 : (ctx.lookSm || 0) * 0.5 - o.twist * 0.6) - p.head.rotation.y) * Math.min(1, dt * 8);
  rig.hold(o);

  p.cloth.rotation.x = Math.sin(c * 2) * 0.05 * gait + Math.sin(t * 1.8) * 0.015 - o.ll * 0.12;
  if (p.cape) {
    const fly = run ? 0.75 : FLAT.has(hit) ? 0.35 * Math.sin(sk * Math.PI) : 0;
    // It hangs plumb however he leans, and streams back when he runs.
    const want = clamp(0.05 - Math.max(0, o.lean) * 0.75 + Math.max(0, -o.lean) * 0.5 + gait * 0.16 + fly + Math.sin(t * 1.5) * 0.025, -0.35, 1.1);
    p.cape.rotation.x += (want - p.cape.rotation.x) * Math.min(1, dt * 7);
    p.cape.rotation.z = Math.sin(c) * 0.04 * gait + Math.sin(t * 1.1) * 0.012;
  }

  // Everything that burns in him pulses, and blazes while he strikes.
  if (!m.glowMats) {
    m.glowMats = [];
    rig.root.traverse((x) => {
      if (x.isMesh && x.material?.isMeshBasicMaterial && !x.material.userData.own && !m.glowMats.includes(x.material)) m.glowMats.push(x.material);
    });
  }
  const level = wind ? 0.9 + wk * 0.35 : hit ? 1.25 : 0.86 + 0.1 * Math.sin(t * 2.2) + (at.enraged ? 0.16 : 0);
  for (const mat of m.glowMats) mat.color.setScalar(level);

  api.aura(m, t, at);
  return { rootY: Math.abs(Math.sin(c)) * 0.05 * gait - o.crouch, rootX: 0 };
}

/* ================================================================== */
/* The Holy Juggernaut                                                 */
/* ================================================================== */
const SUNFIRE = [DAWN.white, DAWN.gold, DAWN.blue, DAWN.goldDeep];
const MARBLE = [DAWN.marble, DAWN.marbleLo, DAWN.dust, 0xffffff];

/** A pillar of light comes down on the mark, and the floor rings with it. */
function pillarFx(m, { SK, kit, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.smite;
  const at = stance(m);
  const c = kit.blastAt('smite', at.x, at.z, at.yaw);
  const y = m.y;
  g.vfx.prism(c.x, y - 0.2, c.z, { h: 17, w: 3.4, segs: 5, taper: 0.86, color: DAWN.gold, core: DAWN.white, alpha: 0.75, rise: 0.06, hold: 0.22, fall: 0.5 });
  g.vfx.prism(c.x, y - 0.2, c.z, { h: 13, w: 1.6, segs: 4, taper: 0.9, color: DAWN.blue, core: DAWN.white, alpha: 0.8, rise: 0.05, hold: 0.34, fall: 0.4 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    g.vfx.prism(c.x + Math.cos(a) * s.r * 0.62, y - 0.1, c.z + Math.sin(a) * s.r * 0.62, { h: 4.4, w: 0.7, segs: 3, color: DAWN.gold, core: DAWN.white, alpha: 0.6, delay: 0.04 + k * 0.02, rise: 0.08, hold: 0.16, fall: 0.35 });
  }
  g.vfx.ring(c.x, y + 0.12, c.z, { r0: 0.6, r1: s.r, life: 0.45, color: DAWN.gold, thick: 0.32 });
  g.vfx.ring(c.x, y + 0.14, c.z, { r0: 0.3, r1: s.r * 0.75, life: 0.6, color: DAWN.blue, thick: 0.2 });
  shock(g, c.x, y + 0.05, c.z, DAWN.dust, s.r);
  scatter(g, c.x, y + 0.4, c.z, SUNFIRE, 34, 7, 0.14, 0.9, 2, 7);
  g.vfx.flash(c.x, y + 2, c.z, DAWN.gold, 7, 0.35, 22);
  sfx(g, 880, 0.6, 'sine', 0.13, -560);
  sfx(g, 64, 0.5, 'square', 0.16, -24);
  shakeNear(m, 0.55);
}

const juggernaut = makeAreaBoss({
  type: 'holyjuggernaut',
  def: { name: 'The Holy Juggernaut', hp: 2000, radius: 1.9, speed: 3.1, dmg: 9, gold: [700, 950], aggro: 30, build: buildHolyJuggernaut },
  fx: {
    spark: [DAWN.white, DAWN.gold, 0xffffff],
    burst: [DAWN.marble, DAWN.gold, 0xffffff],
    death: [DAWN.marble, DAWN.gold, DAWN.blue, 0xffffff],
    plateY: 8.4,
    deathDur: 3.6,
    rageText: 'The Dawn Breaks!',
  },
  scale: 3.8,
  kit: HOLY_JUGGERNAUT,
  ring: DAWN_THRONE.ring,
  inside: DAWN_THRONE.inside,
  cooldown: THRONE_COOLDOWN,
  rage: THRONE_RAGE,
  roles: { judgment: 'slam', dawnsweep: 'sweep', crusade: 'rush', smite: 'pillar', consecrate: 'stomp', dawnfall: 'fan' },
  pal: { tele: DAWN.gold, glow: SUNFIRE, debris: MARBLE, dust: DAWN.dust, arc: { color: DAWN.gold, hot: 0xffffff }, scorch: 0x7a6238, beam: DAWN.gold, flare: [0.34, 0.27, 0.12] },
  tones: { judgment: [180, 0.6, 'triangle'], dawnsweep: [150, 0.5, 'triangle'], crusade: [110, 0.7, 'sawtooth'], smite: [520, 1.0, 'sine'], consecrate: [240, 1.0, 'triangle'], dawnfall: [660, 1.2, 'sine'] },
  strikes: { smite: pillarFx },
  live(m, { g, wind, wk, enraged }) {
    // Light gathers at the maul's head through every windup.
    const wp = m.model.parts.weapon;
    if (wind && wp) {
      const head = wp.localToWorld((m.headV ||= m.obj.position.clone()).set(0, 0, 2.3));
      g.vfx.glowNow(head.x, head.y, head.z, DAWN.gold, 1.6 + wk * 3.4, 0.8);
      for (const { R } of monsterEvents(m, 'gather', 34)) {
        if (R() > 0.3 + wk) continue;
        const a = R() * TAU;
        const r = 1.6 + R() * 1.6;
        g.fx.emit(head.x + Math.cos(a) * r, head.y + (R() - 0.5) * 2.4, head.z + Math.sin(a) * r, -Math.cos(a) * r * 2.2, 0, -Math.sin(a) * r * 2.2, SUNFIRE[(R() * 4) | 0], 0.11, 0.42, 0);
      }
    }
    // Motes of light rise off him; more of them once he burns.
    for (const { R } of monsterEvents(m, 'motes', enraged ? 14 : 6)) {
      const a = R() * TAU;
      g.fx.emit(m.x + Math.cos(a) * 1.8, m.y + 0.8 + R() * 5.4, m.z + Math.sin(a) * 1.8, 0, 0.7 + R() * 0.5, 0, SUNFIRE[(R() * 3) | 0], 0.11, 1.2, -0.25);
    }
  },
});

/* ================================================================== */
/* The Shadow King                                                     */
/* ================================================================== */
const GLOAM = [SHADE.violet, SHADE.violetHi, SHADE.violetDeep, 0xffffff];
const DARK = [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep, SHADE.shadowDeep];

/** Claws of shadow come up out of the floor round the mark and close over it. */
function claspFx(m, { SK, kit, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.grasp;
  const at = stance(m);
  const c = kit.blastAt('grasp', at.x, at.z, at.yaw);
  const y = m.y;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2;
    const r = s.r * (k % 2 ? 0.86 : 0.6);
    g.vfx.prism(c.x + Math.cos(a) * r, y - 0.15, c.z + Math.sin(a) * r, { kind: 'rock', solid: true, h: k % 2 ? 4.2 : 5.6, w: k % 2 ? 0.8 : 1.05, segs: 4, taper: 0.4, tilt: 0.3, color: SHADE.shadowHi, core: SHADE.violet, delay: k * 0.012, rise: 0.09, hold: 0.36, fall: 0.4 });
    scatter(g, c.x + Math.cos(a) * r, y + 0.3, c.z + Math.sin(a) * r, GLOAM, 7, 4, 0.11, 0.6, 1, 5);
  }
  g.vfx.prism(c.x, y - 0.1, c.z, { h: 6.5, w: 2.2, segs: 4, color: SHADE.violet, core: SHADE.violetHi, alpha: 0.6, rise: 0.08, hold: 0.2, fall: 0.45 });
  g.vfx.ring(c.x, y + 0.12, c.z, { r0: s.r, r1: 0.6, life: 0.4, color: SHADE.violet, thick: 0.3 });
  g.vfx.plume(c.x, y + 0.3, c.z, { color: [SHADE.shadow, SHADE.shadowHi], count: 12, spread: s.r * 0.6, out: 1.4, up: 1.6, size: 1.1, life: 1.4 });
  g.vfx.scorch(c.x, c.z, s.r * 0.8, SHADE.shadowDeep, 0.55, 5);
  g.vfx.flash(c.x, y + 1.4, c.z, SHADE.violet, 5, 0.3, 18);
  sfx(g, 48, 0.6, 'sawtooth', 0.17, 40);
  sfx(g, 210, 0.3, 'square', 0.1, -140);
  shakeNear(m, 0.55);
}

/** He goes down the hall as shadow: smoke where he stood, a rent of violet along the way he went. */
function stepFx(m, { SK, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.shadowstep;
  const at = stance(m);
  const fx = Math.sin(at.yaw);
  const fz = Math.cos(at.yaw);
  g.vfx.plume(at.x, m.y + 1.2, at.z, { color: [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep], count: 16, spread: 1.6, out: 1.6, up: 1.4, size: 1.5, life: 1.5, tall: 3 });
  for (const [h, w, col] of [[2.4, 4.6, SHADE.violetDeep], [2.2, 2.0, SHADE.violet], [2.2, 0.7, SHADE.violetHi]]) g.vfx.streak({ x: at.x, y: m.y + h, z: at.z }, { x: at.x + fx * s.l, y: m.y + h * 0.8, z: at.z + fz * s.l }, { color: col, width: w, life: 0.42 });
  for (let k = 1; k <= 8; k++) {
    const d = (k / 8) * s.l;
    g.vfx.plume(at.x + fx * d, m.y + 0.5, at.z + fz * d, { color: [SHADE.shadow, SHADE.shadowHi], count: 3, spread: 0.9, out: 0.8, up: 0.9, size: 1, life: 1.1 });
    scatter(g, at.x + fx * d, m.y + 1.2, at.z + fz * d, GLOAM, 6, 4, 0.1, 0.45, 1, 2);
  }
  sfx(g, 320, 0.35, 'sawtooth', 0.12, -240);
  sfx(g, 60, 0.5, 'triangle', 0.14, 50);
  shakeNear(m, 0.4);
}

/** The light goes out round him: a shell of shadow bursts from the middle of him to the edge of the mark. */
function eclipseFx(m, { SK, stance, sfx, shakeNear }) {
  const g = m.game;
  const s = SK.eclipse;
  const at = stance(m);
  const y = m.y;
  g.vfx.dome(() => ({ x: at.x, y, z: at.z }), { radius: s.r, squash: 0.62, lift: 0.4, color: SHADE.violet, life: 0.62 });
  g.vfx.ring(at.x, y + 0.12, at.z, { r0: 0.8, r1: s.r, life: 0.45, color: SHADE.violet, thick: 0.36 });
  g.vfx.ring(at.x, y + 0.16, at.z, { r0: 0.4, r1: s.r * 0.8, life: 0.6, color: SHADE.violetHi, thick: 0.14 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const x = at.x + Math.cos(a) * s.r * 0.78;
    const z = at.z + Math.sin(a) * s.r * 0.78;
    g.vfx.plume(x, y + 0.4, z, { color: [SHADE.shadow, SHADE.shadowDeep, SHADE.violetDeep], count: 3, spread: 0.7, out: 1.2, up: 1.6, size: 1.2, life: 1.3 });
    scatter(g, x, y + 0.4, z, k % 2 ? GLOAM : DARK, 8, 6, 0.13, 0.7, 3, 5);
  }
  g.vfx.scorch(at.x, at.z, s.r * 0.85, SHADE.shadowDeep, 0.6, 6);
  g.vfx.flash(at.x, y + 2.4, at.z, SHADE.violet, 7, 0.4, 24);
  sfx(g, 36, 0.9, 'sawtooth', 0.2, -10);
  sfx(g, 260, 0.5, 'triangle', 0.12, -200);
  shakeNear(m, 0.85);
}

const king = makeAreaBoss({
  type: 'shadowking',
  def: { name: 'The Shadow King', hp: 2300, radius: 1.8, speed: 3.4, dmg: 10, gold: [780, 1050], aggro: 30, build: buildShadowKing },
  fx: {
    spark: [SHADE.violetHi, SHADE.violet, 0xffffff],
    burst: [SHADE.shadowHi, SHADE.violet, SHADE.violetHi],
    death: [SHADE.shadow, SHADE.shadowHi, SHADE.violet, SHADE.violetHi],
    plateY: 9.0,
    deathDur: 3.6,
    rageText: 'Night Falls!',
  },
  scale: 3.8,
  kit: SHADOW_KING,
  ring: HELL_THRONE.ring,
  inside: HELL_THRONE.inside,
  cooldown: THRONE_COOLDOWN,
  rage: THRONE_RAGE,
  roles: { reaping: 'sweep', execution: 'beam', shadowstep: 'rush', grasp: 'claws', dread: 'stomp', eclipse: 'nova', nightfall: 'fan' },
  pal: { tele: SHADE.violet, glow: GLOAM, debris: DARK, dust: SHADE.dust, arc: { color: SHADE.violet, hot: SHADE.violetHi }, scorch: SHADE.shadowDeep, beam: SHADE.violet, flare: [0.12, 0.05, 0.3] },
  tones: { execution: [96, 0.7, 'sawtooth'], shadowstep: [140, 0.7, 'triangle'], grasp: [70, 0.9, 'sawtooth'], eclipse: [52, 1.2, 'sawtooth'] },
  strikes: {
    shadowstep: stepFx, grasp: claspFx, eclipse: eclipseFx,
    // The floor splits along the line the sword came down on.
    execution(m, api) {
      api.linesFx(m, 'execution', false);
    },
  },
  live(m, { g, wind, hit, wk, enraged }) {
    const wp = m.model.parts.weapon;
    if ((wind || hit) && wp) {
      const v = (m.headV ||= m.obj.position.clone());
      wp.localToWorld(v.set(0, 0, 1.7));
      if (wind) g.vfx.glowNow(v.x, v.y, v.z, SHADE.violet, 1.2 + wk * 2.6, 0.8);
      for (const { R } of monsterEvents(m, 'edge', 40)) {
        const d = 0.5 + R() * 2.2;
        wp.localToWorld(v.set(0, 0, d));
        g.fx.emit(v.x, v.y, v.z, (R() - 0.5) * 0.8, 0.5 + R(), (R() - 0.5) * 0.8, GLOAM[(R() * 3) | 0], 0.1, 0.5, -0.4);
      }
    }
    // Shadow smokes off the crown and the hem of the cloak.
    for (const { R } of monsterEvents(m, 'shroud', enraged ? 16 : 8)) {
      const a = R() * TAU;
      const high = R() < 0.4;
      const r = high ? 0.5 : 1.7;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + (high ? 6.8 : 0.4 + R() * 1.4), m.z + Math.sin(a) * r, Math.cos(a) * 0.3, 0.7 + R() * 0.7, Math.sin(a) * 0.3, DARK[(R() * 3) | 0], 0.24, 1.3, -0.3);
    }
  },
});

/* ================================================================== */
/* Their deaths                                                        */
/* ================================================================== */
/** The Holy Juggernaut goes to his knees with both hands on the maul's haft, bows, and his light goes up out of him. */
function juggernautDies(m, dt, c) {
  const { u, dissolve, ease, bs, fl } = c;
  const rig = m.model;
  const p = rig.parts;
  const g = m.game;
  juggernaut.api.dropMarks(m);
  const k0 = ease(clamp(u / 0.75, 0, 1));
  const k1 = ease(clamp((u - 0.95) / 0.9, 0, 1));
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.root.position.y = -0.4 * k0;
  const from = m.lordPose || JUG.stand;
  rig.hold(mix(from, P({ pos: [0.06, -0.3, 0.92], dir: [0, 1, 0.1], hi: 0.84, lo: 0.4 }), k0, JUG.hold));
  p.body.rotation.set(from.lean * (1 - k0) + 0.12 * k0 + 0.22 * k1, from.twist * (1 - k0), 0);
  p.head.rotation.set(0.2 * k0 + 0.5 * k1, 0, 0);
  p.legL.rotation.x = -1.28 * k0;
  p.kneeL.rotation.x = 1.3 * k0;
  p.legR.rotation.x = 0.1 * k0;
  p.kneeR.rotation.x = 1.45 * k0;
  if (p.cape) p.cape.rotation.x = 0.05 + 0.1 * k1;
  rig.mat.emissive.setRGB(0.2 * k1, 0.16 * k1, 0.07 * k1);
  for (const mat of m.glowMats || []) mat.color.setScalar(1 + k1 * 0.6);
  if (!fl.lordKnees && u > 0.6) {
    fl.lordKnees = true;
    safe(() => {
      shock(g, m.x, m.y + 0.05, m.z, DAWN.dust, 5);
      g.fx.dust(m.x, m.y, m.z, 12, 3, DAWN.dust);
      g.audio.tone(52, 0.5, 'square', 0.18, -20);
      g.shake(0.45);
    });
  }
  if (!fl.lordLight && u > 1.9) {
    fl.lordLight = true;
    safe(() => {
      g.vfx.prism(m.x, m.y - 0.2, m.z, { h: 20, w: 3, segs: 5, taper: 0.88, color: DAWN.gold, core: DAWN.white, alpha: 0.75, rise: 0.12, hold: 0.7, fall: 0.8 });
      g.vfx.ring(m.x, m.y + 0.12, m.z, { r0: 0.6, r1: 8, life: 0.7, color: DAWN.gold, thick: 0.24 });
      scatter(g, m.x, m.y + 3, m.z, SUNFIRE, 40, 6, 0.14, 1.2, -1, 5);
      g.vfx.flash(m.x, m.y + 3, m.z, DAWN.gold, 7, 0.6, 26);
      g.audio.tone(660, 1.2, 'sine', 0.14, 220);
    });
  }
  const k3 = dissolve(2.3, 1.1, juggernaut.FX.holyjuggernaut.death, 8);
  m.obj.scale.setScalar(bs * (1 - k3 * k3));
}

/** There was never anyone in the Shadow King's armour: the light goes out of it, and it falls where it stood. */
function kingDies(m, dt, c) {
  const { u, dissolve, ease, bs, fl } = c;
  const rig = m.model;
  const p = rig.parts;
  const g = m.game;
  king.api.dropMarks(m);
  if (!m.fallFrom) m.fallFrom = { hip: p.hip.position.y, head: p.head.position.clone(), weapon: p.weapon.position.clone() };
  const F = m.fallFrom;
  const k0 = ease(clamp(u / 0.8, 0, 1));
  // One thing falls after another: the hips, the crown, then the arms.
  const drop = (at, len) => clamp((u - at) / len, 0, 1) ** 2;
  const d1 = drop(0.7, 0.45);
  const d2 = drop(0.95, 0.5);
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.root.position.y = 0;
  const from = m.lordPose || KING.stand;
  if (u < 0.7) rig.hold(mix(from, P({ pos: [0.03, 0.3, 0.86], dir: [0, -1, 0.06] }), k0, KING.hold));
  p.body.rotation.set(from.lean * (1 - k0) + 0.3 * k0 + 0.5 * d1, from.twist * (1 - k0), 0.12 * d1);
  p.legL.rotation.x = -1.35 * k0 - 0.2 * d1;
  p.kneeL.rotation.x = 1.5 * k0;
  p.legR.rotation.x = 0.1 * k0;
  p.kneeR.rotation.x = 1.45 * k0 + 0.2 * d1;
  p.hip.position.y = F.hip - 0.48 * k0 - 0.36 * d1;
  p.head.position.set(F.head.x + 0.2 * d2, F.head.y - 0.2 * d1 - 0.62 * d2, F.head.z + 0.62 * d2);
  p.head.rotation.set(0.3 * k0 + 1.5 * d2, 0.4 * d2, 0.7 * d2);
  if (u >= 0.7) {
    p.armL.rotation.z -= dt * 1.6 * (1 - d2);
    p.armR.rotation.z += dt * 1.6 * (1 - d2);
  }
  rig.mat.emissive.setRGB(0, 0, 0);
  for (const mat of m.glowMats || []) mat.color.setScalar(Math.max(0, 1.2 - u * 0.75));
  if (g) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'leave', 46, u > 0.3 && u < 2.4)) {
        const a = R() * TAU;
        const r = R() * 1.5;
        g.fx.emit(m.x + Math.cos(a) * r, m.y + 0.6 + R() * 4.5 * (1 - d1 * 0.6), m.z + Math.sin(a) * r, Math.cos(a) * 0.6, 1.8 + R() * 2.2, Math.sin(a) * 0.6, (R() < 0.4 ? GLOAM : DARK)[(R() * 3) | 0], 0.26, 1.4, -0.6);
      }
    });
  }
  if (!fl.lordFell && u > 1.12) {
    fl.lordFell = true;
    safe(() => {
      shock(g, m.x, m.y + 0.05, m.z, SHADE.dust, 6);
      g.vfx.ring(m.x, m.y + 0.12, m.z, { r0: 0.6, r1: 8, life: 0.7, color: SHADE.violet, thick: 0.24 });
      g.vfx.plume(m.x, m.y + 0.8, m.z, { color: [SHADE.shadow, SHADE.shadowHi, SHADE.violetDeep], count: 20, spread: 1.8, out: 2.4, up: 2.2, size: 1.6, life: 2, tall: 2 });
      scatter(g, m.x, m.y + 0.8, m.z, [...DARK, SHADE.violet], 34, 6, 0.15, 1.0, 9, 4);
      g.audio.tone(40, 1.0, 'sawtooth', 0.2, -14);
      g.shake(0.6);
    });
  }
  const k3 = dissolve(2.3, 1.1, king.FX.shadowking.death, 8);
  m.obj.scale.setScalar(bs * (1 - k3 * k3));
}

/* ================================================================== */
/* The family                                                          */
/* ================================================================== */
const LORDS = {
  holyjuggernaut: { boss: juggernaut, body: JUG, dies: juggernautDies },
  shadowking: { boss: king, body: KING, dies: kingDies },
};
export const TYPES = new Set(THRONE_LORDS);
/** The poses keep the blow's own time (src/entities/strokes.js). */
export const LEAD = 0;
export const DEFS = { ...juggernaut.DEFS, ...king.DEFS };
export const FX = { ...juggernaut.FX, ...king.FX };
const of = (m) => LORDS[m.type];
export const busy = (m) => of(m).boss.busy(m);
export const holdsWarn = (m) => of(m).boss.holdsWarn(m);
export const think = (m, dt, c) => of(m).boss.think(m, dt, c);
export const serverState = (m, state) => of(m).boss.serverState(m, state);
export const animate = (m, dt, ctx) => animateLord(of(m).body, of(m).boss.api, m, dt, ctx);
export const dead = (m, dt, c) => of(m).dies(m, dt, c);
