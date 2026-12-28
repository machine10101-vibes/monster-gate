import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { GREAT_BOSSES } from '../data/greatBosses.js';
import { GREAT_KITS } from '../data/greatKits.js';
import { COURT } from '../data/greatMobs.js';
import { after, bendy, ripple, rippling } from './adrift.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';
import { CAGE, CLOAK, CLOAK_AT, COLLAR_AT, CORONA, CROWN_AT, halfOf, hangsAt, JAW_AT, MOON, SWORD, VALDRIC_BONES, VALDRIC_U, valdricForm } from './valdricForm.js';

/**
 * How Duke Valdric Corvane, the Sunless, goes about it (his body is src/entities/valdricForm.js). He is not in any hurry: he has not been
 * for three hundred years. What is behind his head is as high as he is well, and goes down as he does. The hem of his cloak is asleep, and wakes. He
 * strikes and the sun goes down with it; he comes apart into bats and is himself again further on; he pulls the moon out of the sky by hand, and
 * bleeds on the floor, and it comes up iron; he shuts his fist on the sun. Last of all he opens the little cage, and cannot look. By himself
 * he looks at the palm that never closed; and at what he has kept; and one of them comes and hangs on his finger. At the end he lets it out.
 */
const { sin, cos, max, min, abs, floor, hypot, exp, PI } = Math;
const TAU = PI * 2;
const U = VALDRIC_U;
const { scale: BIG, skills: SK } = GREAT_BOSSES.sunlessduke;
const KIT = GREAT_KITS.sunlessduke;
/** Metres of the world, in his units. */
const units = (metres) => metres / BIG / U;

const CALM = stance({ lean: 0.08, twist: 0.06, turn: 0.03, crouch: 0.012, hx: 0.12, rx: -0.4, ry: 0.2, rz: 0.7, re: -0.8, rb: -1.5, ra: 0.12, lx: -0.1, ly: 0.1, lz: 0.22, le: -0.5, x0: -0.03, z0: 0.05, x1: 0.03, z1: -0.05 });
const UP = stance({ lean: 0.12, twist: -0.16, turn: -0.1, crouch: 0.05, hx: 0, hy: 0.08, rx: -0.44, ry: 0.3, rz: 0.95, re: -1.2, rb: -0.72, ra: 0.36, lx: -0.7, ly: 0, lz: 0.42, le: -1, x0: -0.05, z0: -0.14, x1: 0.05, z1: 0.18 }, CALM);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** It is up before him, open; he looks; he shuts it; and it is down. */
export const PALMS = [0.12, 0.26, 0.6, 0.66, 0.84];
/** He has it in his fingers; it is open; that is enough; it is shut; and he lets it hang. */
export const PEEPS = [0.18, 0.3, 0.6, 0.68, 0.84];
/** Held out; it has come; it goes; down. */
export const PERCH = [0.16, 0.36, 0.74, 0.86];
const inOut = (a, b, c, d, u) => ramp(a, b, u) * (1 - ramp(c, d, u));

export const VALDRIC_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.26, crouch: 0.03, hx: -0.04 },
  habits: [
    ({ into: u }) => ({ lean: 0.12, twist: -0.06, hx: 0.3 * inOut(PALMS[0], PALMS[1], PALMS[3], PALMS[4], u), hy: -0.24, hz: 0.06 * sin(u * 14) }),
    ({ into: u }) => ({ lean: 0.14, twist: 0, hx: 0.46 * inOut(PEEPS[0], PEEPS[1], PEEPS[3], PEEPS[4], u), hy: 0 }),
    ({ into: u }) => ({ lean: 0.02, twist: -0.18, turn: -0.08, hx: 0.06 + 0.06 * sin(u * 40) * inOut(PERCH[1], PERCH[1] + 0.06, 0.6, 0.66, u), hy: -0.5 * inOut(PERCH[0], PERCH[0] + 0.08, PERCH[2] + 0.02, PERCH[3], u), hz: -0.1 }),
  ],
  blows: {
    // It goes up, and it comes down.
    duskfall: [
      stance({ lean: -0.16, tip: -0.06, twist: 0.1, turn: 0.04, crouch: 0, z0: 0.22, z1: -0.22, hx: -0.2, hy: 0, rx: -2.6, rz: 0.2, re: -0.6, rb: -2.1, ra: 0.1, lx: -1.5, lz: 0.5, le: -0.8 }, UP),
      stance({ lean: 0.46, tip: 0.18, twist: -0.12, turn: -0.1, crouch: 0.2, fwd: 0.08, z0: -0.2, z1: 0.42, hx: -0.16, hy: 0, rx: -0.7, rz: 0.1, re: -0.5, rb: 0.42, ra: -0.1, lx: 0.5, lz: 0.7, le: -0.6 }, UP), { swing: 0.2, late: 0.02, past: 0.04, hold: 0.4, back: 0.8 },
    ],
    crimsonreap: [
      stance({ lean: 0.1, tip: 0.04, twist: 0.74, turn: 0.3, crouch: 0.1, fwd: -0.04, z0: 0.28, z1: -0.26, hx: 0, hy: -0.5, rx: 0.3, rz: 0.9, re: -0.7, rb: -0.14, ra: 1.2, lx: -1, lz: 0.4, le: -1 }, UP),
      stance({ lean: 0.24, tip: 0.08, twist: -0.6, turn: -0.34, crouch: 0.14, fwd: 0.05, z0: -0.06, z1: 0.26, hx: 0, hy: 0.4, rx: -1.2, rz: -0.3, re: -0.7, rb: -0.1, ra: -0.7, lx: 0.4, lz: 0.8, le: -0.5 }, UP), { swing: 0.26, late: 0.03, past: 0.06, hold: 0.3, back: 0.7 },
    ],
    // He gathers it all in round him. When there is somebody there again his arms are open.
    batstorm: [
      stance({ lean: 0.3, tip: 0.1, twist: 0, turn: 0, crouch: 0.16, z0: 0.12, z1: -0.12, hx: 0.5, hy: 0, rx: -0.8, rz: 0.2, re: -1.5, rb: -1.5, ra: 0, lx: -1, lz: 0, le: -1.7 }, UP),
      stance({ lean: 0.06, tip: 0, twist: 0, turn: 0, crouch: 0.02, fwd: 0.03, z0: -0.14, z1: 0.2, hx: -0.16, hy: 0, rx: -0.5, rz: 1.1, re: -0.5, rb: -1, ra: 0.7, lx: -0.3, lz: 1.2, le: -0.4 }, UP), { swing: 0.12, late: 0, past: 0, hold: 0.86, back: 0.6 },
    ],
    bloodmoon: [
      stance({ lean: -0.2, tip: -0.08, twist: -0.3, turn: -0.12, crouch: 0, z0: -0.16, z1: 0.2, hx: -0.5, hy: -0.1, rx: 0.1, rz: 0.8, re: -0.7, rb: -1, ra: 0.7, lx: -2.6, lz: 0.3, le: -0.3 }, UP),
      stance({ lean: 0.4, tip: 0.14, twist: 0.3, turn: 0.16, crouch: 0.16, fwd: 0.05, z0: 0.36, z1: -0.24, hx: -0.12, hy: 0, rx: 0.2, rz: 0.8, re: -0.7, rb: -0.9, ra: 0.7, lx: -0.5, lz: 0.2, le: -0.7 }, UP), { swing: 0.2, late: 0, past: 0.03, hold: 0.42, back: 0.8 },
    ],
    impaling: [
      stance({ lean: 0.2, tip: 0.06, twist: -0.24, turn: -0.08, crouch: 0.08, z0: -0.1, z1: 0.14, hx: 0.2, hy: -0.1, rx: 0, rz: 0.8, re: -0.8, rb: -1.3, ra: 0.4, lx: -1.3, lz: 0.1, le: -1.1 }, UP),
      stance({ lean: -0.12, tip: -0.04, twist: -0.1, turn: 0, crouch: 0, z0: -0.1, z1: 0.14, hx: -0.2, hy: 0, rx: 0, rz: 0.9, re: -0.7, rb: -1.3, ra: 0.5, lx: -2.3, lz: 0.4, le: -0.6 }, UP), { swing: 0.14, late: 0, past: 0.05, hold: 0.7, back: 0.8 },
    ],
    eclipse: [
      stance({ lean: -0.08, tip: -0.02, twist: -0.3, turn: -0.12, crouch: 0.02, z0: -0.1, z1: 0.16, hx: -0.04, hy: -0.1, rx: 0.2, rz: 0.8, re: -0.7, rb: -1.1, ra: 0.6, lx: -1.6, lz: 0.4, le: -0.6 }, UP),
      stance({ lean: 0.34, tip: 0.1, twist: 0.1, turn: 0.04, crouch: 0.24, z0: 0.24, z1: -0.24, hx: 0.24, hy: 0, rx: 0.3, rz: 1, re: -0.7, rb: -0.9, ra: 0.9, lx: -1, lz: 0.1, le: -1.4 }, UP), { swing: 0.12, late: 0, past: 0.02, hold: 0.62, back: 0.9 },
    ],
    // He holds it out, and puts his other arm before his eyes.
    lastsunset: [
      stance({ lean: 0.1, tip: 0.02, twist: -0.1, turn: 0, crouch: 0.04, z0: 0.1, z1: -0.1, hx: 0.3, hy: -0.1, rx: -0.6, rz: 0.7, re: -1.2, rb: -1.4, ra: 0.3, lx: -1, lz: 0.1, le: -1.5 }, UP),
      stance({ lean: -0.1, tip: -0.04, twist: -0.4, turn: -0.2, crouch: 0.08, z0: 0.26, z1: -0.26, hx: 0.2, hy: 0.6, rx: -1.6, rz: 0.3, re: -1.6, rb: -1.5, ra: 0.5, lx: -1.6, lz: 0.2, le: -0.2 }, UP), { swing: 0.24, late: 0, past: 0, hold: 0.95, back: 0.8 },
    ],
  },
  stagger: stance({ lean: -0.18, twist: 0.26, turn: 0.14, crouch: 0.09, z0: 0.2, z1: -0.34, hx: 0.24, hy: 0.3, rx: 0.3, rz: 1, re: -0.9, rb: -1, ra: 0.6, lx: -1.2, lz: 0.4, le: -1.2 }, UP),
  beat: { breaths: 0.6, every: 8.8, slouch: 0.05 },
  each(m, dt, C, s, wind, blow) {
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    scatters(m, does);
    bears(m, dt, C, does);
    keeps(m, dt, C, does);
    sets(m, dt, C, does);
    hangs(m, dt, C, does);
    flock(m, dt, C, does);
    falls(m, does);
    bleeds(m, C, does);
    burns(m, does);
    glows(m, dt, C, does);
    sheds(m, dt, C, does);
  },
};

/** From when to when the sword is on its way across, by seconds from the landing. */
const SWEEPS = [-0.24, 0.12];
/** Out in front of him, half way. */
export const CROSSES = stance({ lean: 0.28, tip: 0.1, twist: 0.1, turn: 0, crouch: 0.16, fwd: 0.03, z0: 0.12, z1: 0, hx: 0, hy: 0, rx: -1, rz: 0.2, re: -0.3, rb: -0.05, ra: 0.1, lx: -0.2, lz: 0.6, le: -0.8 }, UP);
let ahead = null;
/** What it is drawn toward, that it goes through that. */
const AHEAD = () => { const [a, b] = VALDRIC_KIND.blows.crimsonreap; const o = {}; for (const k in a) o[k] = 2 * CROSSES[k] - (a[k] + b[k]) / 2; return o; };
/** The last of the light: he has it in his fingers; it is open; it is out; it is up. */
export const SUNSETS = { takes: 0.14, opens: 0.24, out: 0.34, up: 0.66 };
export function valdricTrack(stand, s, wind, blow) {
  if (blow === 'crimsonreap' && s > SWEEPS[0] && s < SWEEPS[1]) {
    const q = clamp((s - SWEEPS[0]) / (SWEEPS[1] - SWEEPS[0]), 0, 1) ** 1.4;
    const [coil, end] = VALDRIC_KIND.blows.crimsonreap;
    ahead ||= AHEAD();
    return mix(mix(coil, ahead, q), mix(ahead, end, q), q);
  }
  // He turns his face from it as it goes up, and not when it goes off.
  if (blow === 'lastsunset' && s < 0) {
    const k = clamp(1 + s / wind, 0, 1);
    const [coil, end] = VALDRIC_KIND.blows.lastsunset;
    return mix(mix(stand, coil, ramp(0, SUNSETS.takes, k)), end, ramp(SUNSETS.out, SUNSETS.up + 0.1, k));
  }
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

const doing = (m, n) => (m.fighting?.one === VALDRIC_KIND.habits[n] ? min(1, (m.fighting.habit || 0) * 8) : 0);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const healthOf = (m) => clamp((m.hp ?? 1) / (m.maxHp || 1), 0, 1);
const bodyOf = (m) => (m.valdric ||= { flow: {}, apart: 0, sun: { size: 1, at: null }, bats: null, door: 0, hour: 1, glow: 1, fist: 0, spin: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _f = new Quaternion();
const _e = new Euler();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _s = new Vector3();
const _t = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _k = new Color();
const UPWARD = new Vector3(0, 1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const turnOf = (m, o, q) => q.setFromRotationMatrix(_m.extractRotation(placeOf(o, m.model.root, _n)));
const nothing = (o, i) => o.setMatrixAt(i, _m.makeScale(0, 0, 0).setPosition(0, 1, 0));
/** Out of the way, where it is not seen: and where it was built. */
const away = (o) => { o.visible = false; o.position.copy(o.userData.kept); o.scale.setScalar(0.001); };

/* ------------------------------------------------------------ in and out of himself ------------------------------------------------------------ */

/** The bats: he begins to come apart; there is nobody there; and, by seconds from the landing, there begins to be; and there is. */
export const STORM = { wakes: 0.08, gone: -0.05, comes: 0.56, there: 0.8 };
function scatters(m, { s, blow }) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  const h = (B.apart = s == null || blow !== 'batstorm' ? 0 : s < 0 ? ramp(-0.22, STORM.gone, s) : 1 - ramp(STORM.comes, STORM.there, s));
  F.base.visible = h < 0.98;
  F.base.scale.setScalar(max(0.02, 1 - h));
  for (const L of W.legs) L.held = h > 0.02 ? 1 : 0;
}

/* ------------------------------------------------------------ the hand he signed with ------------------------------------------------------------ */

/** Where it goes, in units from the floor under him and before he leans; which way the fingers go; and what the palm of it faces. */
function lays(m, [x, y, z], dir, palm, w, out = 0.5) {
  if (!(w > 0.002)) return;
  // (Of his shoulders, that is: it goes with him.)
  const { base } = m.model.fighter;
  at(_t, x, y - VALDRIC_BONES.hip, z).add(base.position);
  layHand(m, 'L', _t, _d.set(...dir), _w.set(...palm), w, 3 * U, out);
}
/** What he does with it to bring the moon: it has hold; it pulls. */
export const PULLS = [0.12, 0.72];
/** And to let it out of his hand: it is up; it is shut; it runs from there. */
export const BLEEDS = { up: 0.16, shut: 0.24, runs: [0.24, 0.92] };
/** And to put the sun out: he reaches behind him; he has it; it is before him; and it goes. */
export const SNUFFS = { reach: 0.2, has: 0.34, front: 0.6, back: [0.74, 1.3] };
function bears(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  const [palms, peeps, perch] = [0, 1, 2].map((n) => doing(m, n));
  let shut = 0;
  if (palms) {
    const up = palms * inOut(PALMS[0] - 0.06, PALMS[1], PALMS[3], PALMS[4], u);
    lays(m, [-6.6, 43 + 0.4 * sin(T * 1.3), 17], [0.1, 1, 0.24], [0.3, 0.1, -1], up, 0.7);
    shut = u > PALMS[2] + 0.03 && u < PALMS[4] ? 1 : 0;
  }
  if (peeps) {
    const up = palms ? 0 : peeps * inOut(PEEPS[0] - 0.1, PEEPS[0], PEEPS[3] + 0.02, PEEPS[4], u);
    lays(m, [-4.6, 31.4, 11.6], [0.8, 0.5, -0.1], [0.2, -0.2, -1], up, 0.9);
  }
  if (perch) lays(m, [-19, 40 + 0.5 * sin(T * 1.1), 15], [-0.36, 0.1, 1], [0.2, -1, 0], perch * inOut(PERCH[0] - 0.1, PERCH[0], PERCH[2] + 0.02, PERCH[3], u), 0.8);
  if (s != null) {
    if (blow === 'bloodmoon') {
      const pull = s < 0 ? ramp(PULLS[1], 1, k) ** 1.6 : 1;
      const w = s < 0 ? ramp(0, PULLS[0], k) : 1 - ramp(0.4, 0.9, s);
      const shake = s < 0 ? 0.5 * sin(T * 34) * ramp(0.3, 0.7, k) : 0;
      lays(m, [lerp(-12, -7, pull) + shake, lerp(64, 24, pull), lerp(8, 20, pull)], [0, lerp(1, 0.2, pull), lerp(0.3, 1, pull)], [0.4, -0.2, lerp(1, -0.4, pull)], w, 0.6);
      shut = s < 0 ? (k > PULLS[1] - 0.1 ? 1 : 0) : s < 0.3 ? 1 : 0;
    } else if (blow === 'impaling') {
      const throws = s < 0 ? 0 : ramp(0, 0.1, s);
      const w = s < 0 ? ramp(0, BLEEDS.up, k) : 1 - ramp(0.7, 1.2, s);
      const shake = s < 0 && k > BLEEDS.shut ? 0.34 * sin(T * 40) : 0;
      lays(m, [lerp(-8, -14, throws) + shake, lerp(44, 60, throws), lerp(18, 12, throws)], [0, throws, 1 - 0.8 * throws], [0.2, lerp(-1, 0.2, throws), 0.1], w, 0.7);
      shut = s < 0 && k > BLEEDS.shut ? 1 : 0;
    } else if (blow === 'eclipse') {
      const front = s < 0 ? ramp(SNUFFS.has, SNUFFS.front, k) : 1;
      const w = s < 0 ? ramp(0, SNUFFS.reach, k) : 1 - ramp(0.6, 1.1, s);
      const low = s < 0 ? 0 : ramp(-0.02, 0.1, s);
      lays(m, [lerp(-21, -10, front), lerp(52, 44, front) - 8 * low, lerp(-3, 18, front)], [0.2 * front, lerp(0.7, 0.4, front), lerp(-0.6, 1, front)], [lerp(1, 0.2, front), lerp(0, 1, front), lerp(-0.2, -0.3, front)], w, 0.9);
      shut = (s < 0 ? k > 0.94 : s < SNUFFS.back[0]) ? 1 : 0;
    } else if (blow === 'lastsunset') {
      const out = s < 0 ? ramp(SUNSETS.out, SUNSETS.up, k) : 1;
      const w = s < 0 ? ramp(0, SUNSETS.takes, k) : 1 - ramp(0.95, 1.5, s);
      lays(m, [lerp(-4.6, -10, out), lerp(31.4, 48, out), lerp(11.6, 21, out)], [lerp(0.8, 0, out), lerp(0.5, 0.36, out), 1], [0.2, lerp(-0.2, 1, out), lerp(-1, -0.3, out)], w, 0.8);
    }
  }
  B.fist = shut;
  p.fistL.visible = !!shut;
  for (const o of p.openL) o.visible = !shut;
}

/* ------------------------------------------------------------ the hour he kept ------------------------------------------------------------ */

/** Its cage, on a chain at his breast; the door of it; and what is inside, that is let out twice. */
function keeps(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  const peeps = doing(m, 1);
  // It hangs straight down from the end of the chain, and stays off his breastplate.
  const [x, z] = drift(m, C, T, 0.8);
  const pitch = p.body.rotation.x + p.hip.rotation.x + m.model.fighter.base.rotation.x * 0;
  swing(m, 'cage', p.cage, dt, { x: max(-0.1, x * 0.8 - pitch), z: z * 0.8 - p.body.rotation.z, stiff: 58, damp: 3.4 });
  let door = peeps ? peeps * inOut(PEEPS[0], PEEPS[1], PEEPS[2], PEEPS[3], u) * 0.45 : 0;
  let big = 0.86 + 0.06 * sin(T * 1.7) + (peeps ? 0.5 * peeps * inOut(PEEPS[0] + 0.04, PEEPS[1], PEEPS[2], PEEPS[3], u) : 0);
  let out = 0;
  if (s != null && blow === 'lastsunset') {
    door = s < 0 ? ramp(SUNSETS.takes, SUNSETS.opens, k) : 1 - ramp(1.15, 1.3, s);
    out = s < 0 ? ramp(SUNSETS.opens, SUNSETS.up, k) : 1 - ramp(0.85, 1.15, s);
    big = lerp(big, s < 0 ? lerp(1.4, 2.2, ramp(SUNSETS.up, 1, k)) + 0.1 * sin(T * 40) : lerp(3.4, 1, ramp(0.1, 1, s)), out);
  }
  B.door += (door - B.door) * soon(dt, 16);
  p.door.rotation.y = -2.1 * B.door;
  B.hour += (big - B.hour) * soon(dt, 18);
  on(m, p.cage, _v, 0, CAGE.mid, 0);
  if (out > 0) { on(m, p.handL, _b, 0, -3, 0); _b.y += 6.4 * U; _v.lerp(_b, smooth(out)); }
  p.hour.position.copy(_v);
  p.hour.rotation.set(0.2 * sin(T * 0.6), T * 0.7, T * 0.3);
  p.hour.scale.setScalar(max(0.02, B.hour * (1 - B.apart)));
  p.hour.visible = B.apart < 0.98;
  B.out = out;
}

/* ------------------------------------------------------------ the sun ------------------------------------------------------------ */

/** How high it is behind him, from his waist: when there is nothing the matter with him; and when there is nothing left of him. How far behind. */
export const SUN_AT = { high: 26, low: 9, back: -13.4 };
/** With the sword: how far up it goes; it starts down; it is in the floor; it begins to come up; it is up. */
export const DUSK = { up: 26, falls: -0.16, down: 0.07, rises: [0.62, 1.4] };
const LANDS = units(SK.duskfall.off);
function sets(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const O = B.sun;
  const y = lerp(SUN_AT.low, SUN_AT.high, healthOf(m));
  on(m, p.body, _a, 0, y, 0);
  // (Straight behind him, however he bends.)
  _x.set(0, 0, 1).applyQuaternion(turnOf(m, p.body, _q));
  _x.y = 0;
  _x.normalize();
  _a.addScaledVector(_x, SUN_AT.back * U);
  _a.y += 0.5 * U * sin(T * 0.8);
  if (!O.at) O.at = _a.clone(); else O.at.lerp(_a, soon(dt, 9));
  let size = (1 + 0.02 * sin(T * 1.3)) * (raging(m) ? 1.1 : 1);
  const P = p.sun.position.copy(O.at);
  let flat = 0;
  if (s != null && blow === 'duskfall') {
    if (s < DUSK.falls) { P.y += DUSK.up * U * smooth(clamp(k * 1.25, 0, 1)); size *= 1 + 0.16 * k; } else if (s < DUSK.down + 0.02) {
      // Over his head, and down after the point of it.
      const q = clamp((s - DUSK.falls) / (DUSK.down - DUSK.falls), 0, 1) ** 1.5;
      _b.copy(P);
      _b.y += DUSK.up * U;
      at(_c, 0, 104, 34);
      at(_d, 0, 7, LANDS);
      P.copy(_b).multiplyScalar((1 - q) ** 2).addScaledVector(_c, 2 * q * (1 - q)).addScaledVector(_d, q * q);
      size *= lerp(1.16, 0.4, q ** 2);
      flat = q;
    } else size *= ramp(...DUSK.rises, s);
  }
  if (s != null && blow === 'eclipse') {
    // Round by his left side, and into his hand.
    on(m, p.handL, _b, 0, -3, 0);
    _b.y += 7 * U;
    if (s < 0) {
      const q = ramp(SNUFFS.reach - 0.06, SNUFFS.has, k);
      P.lerp(_b, q);
      P.x -= 9 * U * sin(q * PI);
      size *= lerp(1, 0.36, q) * lerp(1, 0.5, ramp(SNUFFS.front, 1, k)) * (1 + 0.08 * sin(T * 44) * ramp(SNUFFS.front, 1, k));
    } else if (s < 0.05) { P.copy(_b); size *= 0.18 * (1 - s / 0.05); } else size *= ramp(...SNUFFS.back, s);
  }
  size *= 1 - B.apart;
  if (s != null && blow === 'lastsunset') size *= lerp(1, 0.72, B.out);
  O.size = size;
  p.sun.visible = size > 0.015;
  p.sun.scale.setScalar(max(0.015, size));
  p.sun.rotation.set(-0.7 * flat, atanOf(_x) * (1 - flat), 0);
  B.spin += dt * (0.16 + (s != null && s < 0 && /duskfall|eclipse/.test(blow) ? 2.4 * k : 0));
  p.coronaA.rotation.z = B.spin;
  p.coronaB.rotation.z = -B.spin * 1.7;
  const licks = raging(m) ? 1.18 : 1;
  p.coronaA.scale.set(licks * (1 + 0.04 * sin(T * 3.1)), licks * (1 + 0.04 * cos(T * 2.7)), 1);
  p.coronaB.scale.set(licks * (1 + 0.05 * sin(T * 4.3 + 1)), licks * (1 + 0.05 * cos(T * 3.9)), 1);
}
const atanOf = (v) => Math.atan2(v.x, v.z);

/* ------------------------------------------------------------ his cloak ------------------------------------------------------------ */

const LONG = -CLOAK.low;
const CLOAK_BENDS = (() => {
  const h = (y) => clamp(-y / LONG, 0, 1);
  return [
    (x, y, z, out) => { out[2] = -10 * h(y) ** 1.6; }, (x, y, z, out) => { out[0] = 10 * h(y) ** 1.5; }, (x, y, z, out) => { out[0] = 10 * (x / halfOf(y)) * h(y); },
    ...rippling((x, y, z, out) => { out[2] = h(y); return -5.5 * h(y) + 0.22 * x; }),
  ];
})();
const BENT = [0, 0, 0];
/** Where a place on it has got to. */
function clings(m, x, y, z, v) {
  const g = m.model.parts.cloakMeshes[0].morphTargetInfluences;
  at(v, x, y, z);
  CLOAK_BENDS.forEach((bend, i) => { BENT[0] = BENT[1] = BENT[2] = 0; bend(x, y, z, BENT); v.x += BENT[0] * U * g[i]; v.y += BENT[1] * U * g[i]; v.z += BENT[2] * U * g[i]; });
  return v.applyMatrix4(placeOf(m.model.parts.cloak, m.model.root, _n));
}
function hangs(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const J = B.flow;
  const f = clamp(((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw)) / 3.6, -1.2, 1.8);
  const a = clamp(((m.avx || 0) * cos(m.yaw) - (m.avz || 0) * sin(m.yaw)) / 3.6, -1.2, 1.2);
  const y = clamp((m.yawRate || 0) * 0.3, -1, 1);
  const pitch = p.body.rotation.x + p.hip.rotation.x;
  let opens = 0;
  let back = 0;
  if (s != null) {
    const held = s < 0 ? 1 : 0;
    if (blow === 'batstorm') opens = s < 0 ? -0.5 * ramp(0, 0.5, k) : 0.9 * (1 - ramp(0.9, 1.5, s));
    if (blow === 'duskfall') back = held ? -0.2 * k : 0.7 * (1 - ramp(0.1, 0.7, s));
    if (blow === 'eclipse') { opens = held ? 0.1 : 0.7 * (1 - ramp(0.3, 1, s)); back = held ? 0 : 0.8 * (1 - ramp(0.2, 0.9, s)); }
    if (blow === 'impaling' || blow === 'lastsunset') opens = held ? 0.2 * k : 0.4 * (1 - ramp(0.5, 1.2, s));
  }
  p.cloak.rotation.set(after(J, 'tilt', pitch > 0 ? -0.35 * pitch : -0.9 * pitch, 60, 11, dt), 0, 0);
  // It is never longer than there is room for.
  const top = on(m, p.body, _v, ...CLOAK_AT).y / U;
  p.cloak.scale.y = clamp((top - 6.4) / LONG, 0.3, 1);
  const g0 = clamp(after(J, 'back', 0.5 * f + 0.2 * C.run + back + 0.04 * sin(T * 0.7), 26, 6.5, dt), -0.25, 1.5);
  const g1 = clamp(after(J, 'side', -0.35 * a - 0.5 * y + 0.12 * sin(C.a) * C.pace + 0.03 * sin(T * 0.5), 24, 6, dt), -0.9, 0.9);
  const g2 = clamp(after(J, 'open', opens + 0.08 * C.pace, 40, 8, dt), -0.6, 1.1);
  for (const o of p.cloakMeshes) {
    o.morphTargetInfluences[0] = g0;
    o.morphTargetInfluences[1] = g1;
    o.morphTargetInfluences[2] = g2;
    ripple(o, 3, 0.5 + 0.9 * C.pace + 0.6 * max(0, opens), T * 1.5 + C.a);
  }
  const [x, z] = drift(m, C, T, 1);
  swing(m, 'hair', p.hair, dt, { x: clamp(0.4 * x - 0.3 * max(0, p.head.rotation.x), -0.16, 0.4), z: 0.4 * z, stiff: 46, damp: 6 });
  p.ruff.rotation.x = after(J, 'ruff', -0.04 * C.pace - 0.2 * clamp(C.hk, 0, 1) + 0.12 * max(0, opens), 160, 10, dt);
}

/* ------------------------------------------------------------ who is asleep on it ------------------------------------------------------------ */

export const BATS = 52;
/** Where each of them hangs: across the cloak, and up it; which side of it; and how big it is. */
const ROOSTS = (() => {
  const rows = [[14, 0], [14, 4.4], [13, 9], [11, 14]];
  const list = [];
  rows.forEach(([n, up], r) => { for (let i = 0; i < n; i++) { const u = ((i + 0.5 + (r % 2 ? 0.3 : -0.1)) / n) * 2 - 1; list.push({ u: clamp(u, -0.95, 0.95), up: up + 0.9 * sin(i * 2.7 + r), size: 0.62 + 0.09 * ((i * 5 + r) % 3), lean: 0.24 * sin(i * 3.1 + r) }); } });
  return list.slice(0, BATS);
})();
/** Which of them it is that comes to his hand. */
const TAME = 3;
/** One of them, out: round him, some the one way and some the other. */
function wheels(i, T, out, wide = 1) {
  const way = i % 2 ? 1 : -1;
  const w = way * T * (1.5 + 0.12 * (i % 5)) + i * 2.4;
  const r = (25 + 3.4 * (i % 4) + 4 * sin(T * 0.7 + i)) * wide;
  return out.set(sin(w) * r, 34 + 7 * (i % 5) + 5 * sin(T * 1.3 + i * 1.9), cos(w) * r);
}
function flock(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  const L = (B.bats ||= ROOSTS.map(() => ({ p: null, q: new Quaternion(), f: 0, fold: 1 })));
  const hurt = clamp(C.hk, 0, 1);
  const angry = raging(m);
  const perch = doing(m, 2);
  // (As many as he has woken: the further down him, the sooner.)
  const storm = s != null && blow === 'batstorm';
  const hastes = hypot(m.avx || 0, m.avz || 0) > 2.4;
  const wakes = storm ? (s < 0 ? ramp(STORM.wakes, 0.8, k) : 1 - ramp(STORM.comes + 0.1, 1.3, s)) : 0;
  for (let i = 0; i < BATS; i++) {
    const b = L[i];
    const R = ROOSTS[i];
    const y = lerp(CLOAK.low + 5.4, CLOAK.low + 2.6, abs(R.u)) + R.up;
    clings(m, R.u * halfOf(y), y, hangsAt(R.u * halfOf(y), y) - 1.5, _a);
    let to = 0;
    if (storm) to = wakes > (i / BATS) * 0.9 ? 1 : 0;
    else if (m.state === 'stagger') to = i % 3 ? 0 : 1;
    else if (hurt > 0.4) to = i % 5 ? 0 : 1;
    else if (angry) to = i % 3 ? 0 : 1;
    else if (hastes) to = i % 7 ? 0 : 1;
    if (s != null && !storm && s > -0.1 && s < 0.5) to = max(to, i % 4 ? 0 : 1);
    let quick = 7;
    let size = R.size;
    let glide = 0;
    wheels(i, T, _b);
    if (perch && i === TAME) {
      to = inOut(PERCH[0] - 0.04, PERCH[0], 0.9, 0.96, u);
      // On the end of his finger, the way they do.
      const there = inOut(PERCH[0], PERCH[1], PERCH[2], PERCH[2] + 0.1, u);
      on(m, p.handL, _b, 0, -4.6, 0).divideScalar(U);
      _b.y -= 3.4;
      if (there < 1) _b.add(_c.set(-6 * (1 - there), 10 * sin(there * PI), 4 * (1 - there)));
      glide = there > 0.94 ? 1 : 0;
      quick = 9;
      size *= 1.24;
    }
    if (storm) {
      // All that there is of him: high as he is, and strung out behind.
      const j = i * 2.399;
      const r = 6 + 15 * ((i % 7) / 6);
      const flies = s < 0 ? 0 : 1 - ramp(STORM.comes - 0.1, STORM.there, s);
      const w = j + T * 5 * (i % 2 ? 1 : -1);
      _c.set(sin(w) * r, 10 + 50 * ((i * 0.755) % 1) + 4 * sin(T * 7 + i), cos(w) * r * 0.7 - 34 * flies * ((i * 0.57) % 1) + 10 * flies);
      _b.lerp(_c, s < 0 ? ramp(0.3, 0.9, k) : 1 - ramp(STORM.there, 1.3, s));
      quick = 16;
      size *= lerp(1, 1.7, s < 0 ? ramp(0.4, 1, k) : 1 - ramp(STORM.comes, STORM.there + 0.2, s));
    }
    b.f = clamp(b.f + clamp(to - b.f, -dt * 2.4, dt * 5), 0, 1);
    _b.multiplyScalar(U);
    _v.lerpVectors(_a, _b, smooth(b.f));
    hovers(m, i, _v, b.f > 0.02 ? quick + 40 * (1 - ramp(0, 0.3, b.f)) : 1e3, size, b, dt, T, { roost: R, glide, stirs: C.pace + 0.6 * hurt });
  }
  for (const o of m.model.bats) o.instanceMatrix.needsUpdate = true;
}
const HEADDOWN = new Quaternion().setFromEuler(new Euler(PI / 2, 0, 0));
/** One of them on its way to `to`: which way it is up, and how its wings are. */
function hovers(m, i, to, quick, size, b, dt, T, { roost, glide = 0, stirs = 0 }) {
  const [right, left] = m.model.bats;
  if (!b.p) b.p = to.clone();
  _c.copy(b.p);
  b.p.lerp(to, soon(dt, quick));
  // (There is a floor.)
  b.p.y = max(b.p.y, 3.4 * U);
  _d.copy(b.p).sub(_c);
  const fast = dt > 0 ? _d.length() / dt : 0;
  const sleeps = max(1 - ramp(0.02, 0.2, b.f), glide);
  if (fast > 0.05) _r.setFromEuler(_e.set(clamp(-_d.y / max(1e-5, hypot(_d.x, _d.z)), -0.8, 0.8), atanOf(_d), 0, 'YXZ'));
  else _r.copy(b.q);
  _e.order = 'XYZ';
  // Asleep: hung by the feet, their backs to whoever is behind him.
  if (sleeps > 0) {
    if (glide) _f.setFromEuler(_e.set(0, 0.5, 0)); else turnOf(m, m.model.parts.cloak, _f);
    _f.multiply(_q.setFromEuler(_e.set(0, 0, roost.lean + 0.05 * sin(T * 1.3 + i * 2) * (1 + 3 * stirs)))).multiply(HEADDOWN);
    _r.slerp(_f, sleeps);
  }
  b.q.slerp(_r, soon(dt, sleeps > 0.5 ? 30 : 10));
  b.fold += (sleeps - b.fold) * soon(dt, 12);
  // Now and then one of them stretches.
  const itch = (T * 0.11 + i * 0.618) % 1 < 0.05 ? 0.4 : 0;
  const fold = b.fold * (1 - itch);
  const beat = (0.15 + 0.85 * sin(T * (17 + (i % 5)) + i * 1.7)) * (1 - fold);
  const k = size * (0.94 + 0.06 * sin(i));
  [right, left].forEach((o, j) => {
    const side = j ? -1 : 1;
    _q.setFromEuler(_e.set(0, side * 1.24 * fold, side * (0.85 * beat - 0.5 * fold), 'YXZ'));
    _e.order = 'XYZ';
    o.setMatrixAt(i, _m.compose(b.p, _q.premultiply(b.q), _s.set(k * lerp(1, 0.62, fold), k, k)));
  });
}

/* ------------------------------------------------------------ the moon ------------------------------------------------------------ */

function falls(m, { s, blow, k }) {
  const o = m.model.parts.moon;
  if (s == null || blow !== 'bloodmoon' || s > 0.5) { if (o.visible) away(o); return; }
  const T = clock(m);
  const far = m.throwTo ?? LANDS * U;
  o.visible = true;
  o.rotation.set(0.3, T * 0.5, 0.2);
  if (s < 0) {
    // It is up there, and then it is nearer; and then he has pulled it down.
    const q = ramp(PULLS[1] - 0.04, 1, k) ** 1.9;
    const near = ramp(0.06, 0.66, k);
    const size = lerp(0.3, 1.5, near) + 0.25 * q;
    _a.set(-18 * U, lerp(150, 108, near) * U + 0.4 * U * sin(T * 30) * near, 26 * U);
    _b.set(0, MOON * size * U, far);
    o.position.lerpVectors(_a, _b, q);
    o.position.x -= 8 * U * sin(q * PI);
    o.scale.setScalar(size * ramp(0.02, 0.16, k));
  } else {
    const q = s / 0.5;
    const high = 1.75 * (1 - smooth(min(1, q * 1.6)));
    o.scale.set(1.75 * (1 + 0.5 * q), max(0.01, high), 1.75 * (1 + 0.5 * q));
    o.position.set(0, MOON * o.scale.y * U, far);
    if (q > 0.62) o.scale.setScalar(0.001);
  }
}

/* ------------------------------------------------------------ what he bleeds ------------------------------------------------------------ */

/** How many drops go to each of the eight places; and how many spears stand up there. */
export const DROPS = 6;
export const SPEARS = 5;
const PLACES = SK.impaling.n;
function aim(m) {
  const B = bodyOf(m);
  if (B.aims) return;
  const w = m.baseScale || 1;
  const [sn, cs] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  B.aims = KIT.spots('impaling', m.x || 0, m.z || 0, m.yaw || 0).map((c) => { const [dx, dz] = [c.x - (m.x || 0), c.z - (m.z || 0)]; return [(dx * cs - dz * sn) / w, (dx * sn + dz * cs) / w]; });
}
function bleeds(m, C, { s, blow, k }) {
  const { beads, spears, parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  /* By himself: a drop, now and then, off the side of his hand. */
  const drips = doing(m, 0) * inOut(PALMS[1], PALMS[1] + 0.02, PALMS[2], PALMS[2] + 0.02, u);
  const there = s != null && blow === 'impaling' && s < 1.7;
  if (!there) B.aims = null;
  beads.visible = there || drips > 0.5;
  spears.visible = there && s > -0.02;
  if (!beads.visible) return;
  const n = PLACES * DROPS;
  if (!there) {
    on(m, p.handL, _a, 0, -1, 0);
    for (let i = 0; i < n; i++) {
      const f = ((u - PALMS[1]) * 5 + i * 0.5) % 1;
      if (i > 1) { nothing(beads, i); continue; }
      _v.copy(_a);
      _v.y = max(0.6 * U, _a.y - (_a.y + 0.2) * f * f);
      beads.setMatrixAt(i, _m.makeScale(0.7, 0.7 + f, 0.7).setPosition(_v));
    }
    beads.instanceMatrix.needsUpdate = true;
    return;
  }
  aim(m);
  if (s < 0) { on(m, p.handL, _a, 0, -1.6, 0); (B.from ||= new Vector3()).copy(_a); } else _a.copy(B.from || _a.set(0, 1, 0));
  const lower = m.model.root.position.y;
  for (let i = 0; i < n; i++) {
    const [x, z] = B.aims[i % PLACES];
    const late = floor(i / PLACES) / DROPS;
    const go = lerp(BLEEDS.runs[0], BLEEDS.runs[1] - 0.34, late);
    const f = s < 0 ? (k - go) / 0.34 : 1;
    if (f <= 0) { nothing(beads, i); continue; }
    if (f < 0.24) {
      const q = f / 0.24;
      _v.set(_a.x + (((i * 7) % 5) - 2) * 0.4 * U, lerp(_a.y + lower, 0.6 * U, q * q), _a.z);
      beads.setMatrixAt(i, _m.makeScale(1, 1.8, 1).setPosition(_v));
    } else {
      // Along the floor, not by the shortest way.
      const q = min(1, (f - 0.24) / 0.76);
      const bend = 0.2 * sin(q * PI) * sin(i * 2.3 + q * 5);
      _v.set(lerp(_a.x, x, q) + (z - _a.z) * bend * 0.5, 0.5 * U, lerp(_a.z, z, q) - (x - _a.x) * bend * 0.5);
      const pooled = q >= 1 ? 1 : 0;
      const fades = s < 0 ? 1 : 1 - ramp(0.8, 1.5, s);
      if (pooled) { const a = late * TAU; _v.x += sin(a) * 4 * U; _v.z += cos(a) * 4 * U; }
      const wide = lerp(1.5, 3.4, pooled) * fades;
      beads.setMatrixAt(i, fades > 0.02 ? _m.makeScale(wide, 0.5, wide).setPosition(_v) : _m.makeScale(0, 0, 0));
    }
  }
  beads.instanceMatrix.needsUpdate = true;
  if (!spears.visible) return;
  const wide = units(SK.impaling.r) * 0.56;
  for (let i = 0; i < PLACES; i++) for (let j = 0; j < SPEARS; j++) {
    const late = 0.012 * j + 0.006 * i;
    const high = ramp(-0.02 + late, 0.09 + late, s) * (1 - ramp(0.95 + late * 4, 1.4 + late * 4, s)) * (1 + 0.12 * exp(-max(0, s - 0.1) * 9) * sin(s * 50));
    const id = i * SPEARS + j;
    if (high < 0.02) { nothing(spears, id); continue; }
    const [x, z] = B.aims[i];
    const a = (j / (SPEARS - 1)) * TAU + i * 0.8;
    const r = j ? wide * (0.76 + 0.24 * (j % 2)) : 0;
    const tall = (j ? 0.72 + 0.1 * ((i + j) % 3) : 1.16) * high;
    // They lean out from the middle, each its own way.
    _q.setFromEuler(_e.set(0.26 * cos(a) * (j ? 1 : 0.1), 0.7 * i, -0.26 * sin(a) * (j ? 1 : 0.1), 'XYZ'));
    _v.set(x + sin(a) * r * U, 0.5 * U, z + cos(a) * r * U);
    spears.setMatrixAt(id, _m.compose(_v, _q, _s.set(1.15, tall, 1.15)));
  }
  spears.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ fire, and the want of it ------------------------------------------------------------ */

export const FLARES = 72;
const TONES = { dusk: [CORONA[1], CORONA[2], CORONA[3], 0x3a1450], reap: [0xff7a5a, 0xf0283a, 0xc4142c, 0x8c0c20], moon: [0xffb080, 0xe85038, 0xb8241e, 0x86181a], dark: [0x1a0a26, 0x2c1238, CORONA[2], 0x120616] };
function tones(o, B, name) {
  if (B.tones === name) return;
  B.tones = name;
  for (let i = 0; i < FLARES; i++) o.setColorAt(i, _k.setHex(TONES[name][(i * 7) % 4] & 0xffffff));
  o.instanceColor.needsUpdate = true;
}
/** One tongue at (x, z) units, `tall` and `wide` by its own size, leaning out from him by `lean`. */
function tongue(o, i, x, z, tall, wide, turn, lean) {
  if (tall < 0.02 || wide < 0.02) { nothing(o, i); return; }
  _q.setFromAxisAngle(UPWARD, turn).multiply(_r.setFromAxisAngle(_x.set(1, 0, 0), lean));
  o.setMatrixAt(i, _m.compose(at(_v, x, 0.3, z), _q, _s.set(wide, tall, wide)));
}
/** The ring that goes out from him, from where to where, in his own units; and how far round his sword reaches. */
export const RINGS = [units(SK.eclipse.r0), units(SK.eclipse.r)];
export const REAPS = units(SK.crimsonreap.l);
function burns(m, { s, blow, k }) {
  const { flares: o, beams } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  o.visible = false;
  if (s != null && blow === 'duskfall' && s > 0 && s < 0.9) {
    o.visible = true;
    tones(o, B, 'dusk');
    const f = s / 0.9;
    for (let i = 0; i < FLARES; i++) {
      const row = i % 3;
      const a = (i / FLARES) * TAU + 0.1 * sin(i * 4.1);
      const r = lerp(5, units(SK.duskfall.r) * (0.62 + 0.18 * row), 1 - (1 - f) ** 3);
      tongue(o, i, sin(a) * r, LANDS + cos(a) * r, (1.5 - 0.3 * row) * (1 - f) * (0.7 + 0.5 * abs(sin(i * 2.7))) * (1 + 0.2 * sin(T * 26 + i)), 1.5 * (1 - 0.5 * f), a, 0.5);
    }
  } else if (s != null && blow === 'crimsonreap' && s > SWEEPS[0] + 0.08 && s < 0.62) {
    // What the edge of it leaves in the air goes on without it.
    o.visible = true;
    tones(o, B, 'reap');
    for (let i = 0; i < FLARES; i++) {
      const q = floor(i / 2) / (FLARES / 2 - 1);
      const passed = lerp(SWEEPS[0] + 0.08, 0.08, q);
      const f = (s - passed) / 0.44;
      if (f <= 0 || f >= 1) { nothing(o, i); continue; }
      const a = lerp(1.24, -1.24, q);
      const r = lerp(26, REAPS * (i % 2 ? 0.92 : 0.74), 1 - (1 - f) ** 2);
      const mid = sin(q * PI) ** 0.5;
      tongue(o, i, sin(a) * r, cos(a) * r, 1.4 * mid * sin(min(1, f * 5) * PI * 0.5) * (1 - f ** 2), 1.5 * (1 - 0.6 * f), a + 0.5, 1);
    }
  } else if (s != null && blow === 'bloodmoon' && s > 0 && s < 0.9) {
    o.visible = true;
    tones(o, B, 'moon');
    const f = s / 0.9;
    const far = (m.throwTo ?? 1) / U;
    for (let i = 0; i < FLARES; i++) {
      const row = i % 3;
      const a = (i / FLARES) * TAU;
      const r = lerp(12, units(SK.bloodmoon.r) * (0.6 + 0.2 * row), 1 - (1 - f) ** 3);
      tongue(o, i, sin(a) * r, far + cos(a) * r, (1.8 - 0.3 * row) * (1 - f) * (0.7 + 0.5 * abs(sin(i * 1.9))) * (1 + 0.2 * sin(T * 24 + i)), 1.7 * (1 - 0.5 * f), a, 0.6);
    }
  } else if (s != null && blow === 'eclipse' && (s < 0 ? k > 0.5 : s < 1)) {
    // The light goes in to him; and what comes out is not light.
    o.visible = true;
    tones(o, B, 'dark');
    const f = clamp(s / 0.7, 0, 1);
    const draws = s < 0 ? (k - 0.5) / 0.5 : 0;
    for (let i = 0; i < FLARES; i++) {
      const row = i % 3;
      const a = (i / FLARES) * TAU + (s < 0 ? 0.8 * draws * draws : 0.3 * f);
      const r = s < 0 ? lerp(RINGS[1] * 0.8, RINGS[0], draws) - 4 * row : lerp(RINGS[0], RINGS[1] - 3, 1 - (1 - f) ** 1.7) - 7 * row * f;
      const tall = s < 0 ? 0.5 * sin(draws * PI) : (1.7 - 0.3 * row) * (1 - ramp(0.6, 1, s)) * (1 + 0.2 * sin(T * 22 + i));
      tongue(o, i, sin(a) * r, cos(a) * r, tall * (0.75 + 0.4 * abs(sin(i * 2.3))), s < 0 ? 0.8 : lerp(1.3, 2.6, f), a + (s < 0 ? PI : 0), 0.5);
    }
  }
  if (o.visible) o.instanceMatrix.needsUpdate = true;
  /* Daylight. */
  const lit = s == null || blow !== 'lastsunset' ? 0 : s < 0 ? 0.1 * ramp(SUNSETS.up - 0.1, 1, k) : ramp(-0.02, 0.05, s) * (1 - ramp(0.6, 1.05, s));
  beams.visible = lit > 0.004;
  if (!beams.visible) return;
  const { arms, spread, w, l } = SK.lastsunset;
  for (let i = 0; i < arms; i++) {
    const a = (i - (arms - 1) / 2) * spread;
    const long = (units(l) / 100) * (s < 0 ? ramp(SUNSETS.up - 0.1, 1, k) : 1);
    _q.setFromAxisAngle(UPWARD, a);
    beams.setMatrixAt(i, _m.compose(_v.set(0, 0.2 * U, 0), _q, _s.set(max(0.02, (units(w) / 21) * lit * (1 + 0.05 * sin(T * 30 + i))), 0.5 + 0.7 * lit, long)));
  }
  beams.instanceMatrix.needsUpdate = true;
}

function glows(m, dt, C, { s, blow, k }) {
  const B = bodyOf(m);
  const T = clock(m);
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  const snuffed = s != null && blow === 'eclipse' ? (s < 0 ? 0.35 * k : 0.6 * (1 - ramp(0.3, 1.2, s))) : 0;
  B.glow += (0.9 + 0.22 * coil + 0.3 * lands + (raging(m) ? 0.1 : 0) + 0.3 * clamp(C.hk, 0, 1) - snuffed - B.glow) * soon(dt, 10);
  lights(m.model.fire, B.glow + 0.03 * sin(T * 2.4), 0.3 * lands * (blow === 'lastsunset' ? 1 : 0));
  if (m.model.gilt) { m.model.gilt = 0; m.model.mat.color.setRGB(1, 1, 1); }
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const RED = [COURT.blood, COURT.bloodHi, 0x980c1c, COURT.blood];
const EMBERS = [0xffc45a, 0xff8428, 0xe8401a, 0x9c1612];
const NIGHTS = [0x140a1c, 0x2c1238, 0x1a0a26, 0x3a1450];
const GOLDS = [0xfff4c8, 0xffdc78, 0xf6b440, 0xffffff];
function sheds(m, dt, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const mote = (o, x, y, z, R, pal, { up = 0.8, by = 0.5, size = 0.1, life = 0.9, fall = -0.3 } = {}) => { o.localToWorld(at(_v, x, y, z)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * by, up * (0.5 + R()), (R() - 0.5) * by, pal[(R() * pal.length) | 0], size * (0.7 + 0.6 * R()), life, fall); };
  if (B.apart < 0.5) {
    for (const { R } of monsterEvents(m, 'corona', raging(m) ? 22 : 10, B.sun.size > 0.5)) { const a = R() * TAU; mote(p.sun, sin(a) * 13, cos(a) * 13, 0, R, EMBERS, { up: 0.9, size: 0.12 }); }
    for (const { R } of monsterEvents(m, 'dusk', 8 + 10 * C.pace)) mote(p.cloak, (R() - 0.5) * 30, CLOAK.low + 2 + R() * 6, -4, R, NIGHTS, { up: 0.6, size: 0.14, life: 1.1 });
    for (const { R } of monsterEvents(m, 'palm', B.fist ? 9 : 2.4)) mote(p.handL, 0.6, -1.4, 0, R, RED, { up: -0.2, by: 0.1, size: 0.09, life: 0.7, fall: 9 });
    for (const { R } of monsterEvents(m, 'kept', 3)) mote(p.hour, 0, 0, 0, R, GOLDS, { up: 0.3, by: 0.3, size: 0.06, life: 0.8 });
  }
  if (B.apart > 0.05) for (const { R } of monsterEvents(m, 'storm', 90)) { m.obj.localToWorld(at(_v, (R() - 0.5) * 34, 8 + R() * 48, (R() - 0.5) * 40)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, (R() - 0.5) * 2, (R() - 0.5) * 3, NIGHTS[(R() * 4) | 0], 0.16 + 0.16 * R(), 0.6, 0); }
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  const ring = (key, x, z, n, by, r, pal) => { const R = monsterDice(m, key, m.stateN || 0); m.obj.localToWorld(at(_v, x, 0, z)); for (let i = 0; i < n; i++) { const a = R() * TAU; g.fx.emit(_v.x + sin(a) * r, m.y + 0.1 + R() * 0.3, _v.z + cos(a) * r, sin(a) * by, 1 + R() * by, cos(a) * by, pal[(R() * pal.length) | 0], 0.14 + R() * 0.18, 0.9, 5); } };
  if (once('night', s != null && blow === 'duskfall' && s > 0 && s < 0.4)) { ring('night', 0, LANDS, 40, 6, 1, EMBERS); ring('nights', 0, LANDS, 30, 4, 1.6, NIGHTS); }
  if (once('fell', s != null && blow === 'bloodmoon' && s > 0 && s < 0.4)) ring('fell', 0, (m.throwTo ?? 1) / U, 50, 7, 1.4, RED);
  if (once('snuffed', s != null && blow === 'eclipse' && s > 0 && s < 0.4)) { p.handL.getWorldPosition(_v); const R = monsterDice(m, 'snuffed', m.stateN || 0); for (let i = 0; i < 30; i++) g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 5, (R() - 0.3) * 4, (R() - 0.5) * 5, EMBERS[(R() * 4) | 0], 0.1 + R() * 0.1, 0.7, 3); }
  if (once('apart', B.apart > 0.6)) ring('apart', 0, 0, 40, 3, 1, NIGHTS);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he has put his sword in the floor and is down on his knees to it; he has the cage in his hand, and it is open; it goes up,
 * into the black thing behind his head, and comes out through it; and it is morning. He looks at it. They cannot, and go. His crown falls off.
 */
export const DONE = { strain: 0.28, plants: 0.74, kneels: 0.6, knelt: 1.4, takes: 1.8, opens: 2.05, rises: 2.2, meets: 3.4, dawns: 3.9, gilds: [3.5, 4.7], drops: 3.9, lands: 4.5, flies: 3.45, gone: 6.1 };
const JOINTS = {
  base: [turned(-0.05), turned(0.05)], body: [turned(-0.24, 0.1), turned(0.2)], head: [turned(-0.2), turned(0.3)],
  legL: [turned(-0.24, 0, -0.08), turned(-1.38, 0, -0.16)], legR: [turned(0.14, 0, 0.08), turned(0.1, 0, 0.1)],
  kneeL: [turned(0.3), turned(1.34)], kneeR: [turned(0.2), turned(1.84)], footL: [turned(0), turned(-0.02)], footR: [turned(-0.3), turned(0.06)],
  armL: [turned(-0.8, 0, -0.5), turned(-0.6, 0, -0.3)], armR: [turned(-1, 0, 0.3), turned(-1.2, 0, 0.1)], elbowL: [turned(-1), turned(-1)], elbowR: [turned(-0.9), turned(-1)],
};
/** Where his sword stands: the middle of the grip of it, with its point in the floor. And where the morning is, over him. */
const STOOD = [9, 36, 17];
export const DEEP = SWORD.tip - STOOD[1];
export const DAWN = [0, 60, -12];

export function dawn(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'dawn', 0),
    sun: p.sun.position.clone(), size: max(0.2, B.sun.size), apart: B.apart,
    balls: W.legs.flatMap((L) => [[L.foot, 0, -2, 6.6, 0.8], [L.foot, 0, -2.2, 9, 0.5], [L.foot, 0, -2, -2.4, 0.8], [L.knee, 0, -0.8, 5.8, 1.1], [L.knee, 0, 0, 1.4, 2.8]]).map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const strain = smooth(clamp(u / DONE.strain, 0, 1));
  const kneels = ramp(DONE.kneels, DONE.knelt, u);
  const looks = ramp(DONE.rises + 0.3, DONE.meets, u);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], kneels);
  // (If he was in pieces, he is not now.)
  base.visible = true;
  base.scale.setScalar(max(0.02, 1 - D.apart * (1 - strain)));
  p.body.rotateX(-0.3 * looks + 0.02 * sin(T * 1.4));
  p.head.rotateX(0.2 * ramp(DONE.takes - 0.3, DONE.takes, u) - 1 * looks);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(lerp(D.at.y, F.at.y, strain), 16 * U, kneels), lerp(lerp(D.at.z, F.at.z, strain), -2 * U, kneels));
  base.position.y += under(o, D.balls, 0.01);
  B.apart = 0;

  /* His sword: up, and into the floor before him. */
  if (!D.sword) { o.attach(p.hand); D.sword = [p.hand.position.clone(), p.hand.quaternion.clone()]; }
  const plant = clamp((u - DONE.strain + 0.1) / (DONE.plants - DONE.strain + 0.1), 0, 1);
  const rings = u > DONE.plants ? 0.06 * exp(-(u - DONE.plants) * 6) * sin((u - DONE.plants) * 46) : 0;
  p.hand.scale.setScalar(1);
  p.hand.position.copy(D.sword[0]).lerp(at(_v, ...STOOD), smooth(plant));
  p.hand.position.y += (sin(min(1, plant / 0.8) * PI) * 13 + 16 * (1 - ramp(0.72, 1, plant) ** 2) * ramp(0, 0.5, plant)) * U;
  p.hand.quaternion.copy(D.sword[1]).slerp(_q.setFromEuler(_e.set(PI - 0.05 + rings, PI / 2, 0, 'XYZ')), smooth(min(1, plant * 1.4)));
  p.handL.rotation.set(0, 0, 0);
  p.handR.rotation.set(0, 0, 0);
  handTo(m, 'R', _t.copy(p.hand.position), ramp(0, 0.2, u), 0.4, 1.2 * U);

  /* The cage, and his hand to it; and up after what was in it. */
  p.cage.rotation.x += (max(-0.1, -(p.body.rotation.x + p.hip.rotation.x)) - p.cage.rotation.x) * soon(dt, 8);
  p.cage.rotation.z += (0 - p.cage.rotation.z) * soon(dt, 8);
  B.door += (ramp(DONE.takes + 0.1, DONE.opens, u) - B.door) * soon(dt, 20);
  p.door.rotation.y = -2.1 * B.door;
  on(m, p.cage, _a, 0, CAGE.mid, 0);
  const takes = ramp(DONE.knelt - 0.1, DONE.takes, u);
  const reaches = ramp(DONE.rises + 0.2, DONE.meets, u);
  const tires = ramp(DONE.lands, DONE.gone, u);
  at(_b, lerp(-9, -15, tires), lerp(50, 27, tires), lerp(16, 12, tires));
  _t.copy(_a).add(at(_v, -3.4, -1.4, 1.6)).lerp(_b, reaches);
  layHand(m, 'L', _t, _d.set(lerp(0.8, 0, reaches), lerp(0.5, 1, reaches), 0.2 + 0.3 * reaches), _w.set(0.2, 0.7 * tires, -1), takes, 3 * U, 0.8);
  p.fistL.visible = false;
  for (const q of p.openL) q.visible = true;

  /* The black one comes up behind him to meet it; and it is not black. */
  const goes = clamp((u - DONE.rises) / (DONE.meets - DONE.rises), 0, 1);
  const comes = ramp(0.2, DONE.meets - 0.3, u);
  const over = u > DONE.gone - 0.1 ? 1 - ramp(DONE.gone - 0.1, DONE.gone + 0.7, u) : 1;
  p.sun.visible = over > 0.02;
  p.sun.position.copy(D.sun).lerp(at(_v, DAWN[0], DAWN[1] + 7 * ramp(DONE.meets, DONE.gone, u), DAWN[2]), comes);
  // (Down as he goes down, and only then up.)
  p.sun.position.y -= 16 * U * sin(min(1, comes * 1.15) * PI) * (comes < 0.87 ? 1 : 0);
  p.sun.rotation.set(0, p.sun.rotation.y * (1 - soon(dt, 3)), 0);
  p.sun.scale.setScalar(max(0.015, lerp(D.size, 1, comes) * over));
  const through = ramp(DONE.meets - 0.05, DONE.dawns, u);
  p.day.visible = through > 0;
  p.day.scale.setScalar(max(0.02, 1.16 * through * (1 + 0.02 * sin(T * 3))));
  p.day.rotation.z = T * 0.16;
  B.spin += dt * (0.2 + 1.6 * goes);
  p.coronaA.rotation.z = B.spin;
  p.coronaB.rotation.z = -B.spin * 1.7;
  const dies = max(0.02, 1 - ramp(0.1, 1, through));
  p.coronaA.scale.set(dies, dies, 1);
  p.coronaB.scale.set(dies, dies, 1);
  p.black.scale.set(dies, dies, 1);
  p.hour.visible = through < 0.6;
  p.hour.position.copy(_a);
  if (goes > 0) {
    _c.copy(p.sun.position);
    _c.z += 3 * U;
    p.hour.position.lerp(_c, smooth(goes));
    p.hour.position.z += 20 * U * sin(goes * PI);
    p.hour.position.x -= 5 * U * sin(goes * TAU);
  }
  p.hour.rotation.set(0, T * 0.7, T * 0.3);
  p.hour.scale.setScalar(lerp(0.9, 2.4, ramp(0, 0.5, goes)));
  lights(fire, 0.95 + 0.25 * through, 0);

  /* It gets to him. */
  const gilt = ramp(...DONE.gilds, u);
  m.model.gilt = gilt;
  mat.color.setRGB(lerp(1, 3.4, gilt), lerp(1, 2.8, gilt), lerp(1, 1.3, gilt));
  mat.emissive.setRGB(0.3 * gilt, 0.155 * gilt, 0.02 * gilt);

  /* His crown. */
  const f = clamp((u - DONE.drops) / (DONE.lands - DONE.drops), 0, 1);
  if (f > 0) {
    if (!D.crown) { o.attach(p.crown); D.crown = [p.crown.position.clone(), p.crown.quaternion.clone()]; }
    const rolls = ramp(0, 0.7, u - DONE.lands);
    p.crown.position.copy(D.crown[0]).lerp(at(_v, 17 + 5 * rolls, 0, -9), f);
    p.crown.position.y = lerp(D.crown[0].y, 7 * U, f * f) + 5 * U * sin(min(1, f * 2) * PI) * (f < 0.5 ? 1 : 0) + 3 * U * abs(sin(rolls * PI)) * (1 - rolls);
    p.crown.quaternion.copy(D.crown[1]).premultiply(_q.setFromAxisAngle(_v.set(0.3, 0, -1).normalize(), 1.62 * f + 0.3 * sin(rolls * PI * 2) * (1 - rolls)));
  }

  /* What hangs from him; and who. */
  const g = p.cloakMeshes;
  p.cloak.rotation.x += (-0.2 * kneels - p.cloak.rotation.x) * soon(dt, 5);
  p.cloak.scale.y = clamp((on(m, p.body, _v, ...CLOAK_AT).y / U - 3) / LONG, 0.3, 1);
  for (const q of g) { q.morphTargetInfluences[0] += (0.5 * kneels - q.morphTargetInfluences[0]) * soon(dt, 5); q.morphTargetInfluences[1] *= 1 - soon(dt, 4); q.morphTargetInfluences[2] += (0.4 * kneels - q.morphTargetInfluences[2]) * soon(dt, 5); ripple(q, 3, 0.4, T * 1.5); }
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.4 * kneels });
  flees(m, dt, u, T);
  away(p.moon);
  for (const q of ['beads', 'spears', 'flares', 'beams']) m.model[q].visible = false;
  mornings(m, u, D, side);
}
/** They have never seen it before. */
function flees(m, dt, u, T) {
  const B = bodyOf(m);
  const L = (B.bats ||= ROOSTS.map(() => ({ p: null, q: new Quaternion(), f: 0, fold: 1 })));
  for (let i = 0; i < BATS; i++) {
    const b = L[i];
    const R = ROOSTS[i];
    const y = lerp(CLOAK.low + 5.4, CLOAK.low + 2.6, abs(R.u)) + R.up;
    clings(m, R.u * halfOf(y), y, hangsAt(R.u * halfOf(y), y) - 1.5, _a);
    const f = clamp((u - DONE.flies - 0.7 * ((i * 0.755) % 1)) / 1.5, 0, 1);
    b.f = f > 0 ? min(1, b.f + dt * 5) : max(0, b.f - dt * 3);
    wheels(i, T, _b);
    const a = i * 2.399 + f * 1.5;
    const out = lerp(16, 58 + 30 * ((i * 0.57) % 1), f);
    _b.set(sin(a) * out, 24 + (70 + 60 * ((i * 0.43) % 1)) * f ** 1.4 + 5 * sin(T * 7 + i), cos(a) * out).multiplyScalar(U);
    _v.lerpVectors(_a, _b, f > 0 ? smooth(min(1, f * 4)) : 0);
    hovers(m, i, _v, f > 0 ? 12 : 1e3, R.size * lerp(1, 1.3, f) * (1 - ramp(0.7, 1, f)) + 0.001, b, dt, T, { roost: R, stirs: ramp(DONE.meets - 0.6, DONE.flies, u) * 2 });
  }
  for (const o of m.model.bats) o.instanceMatrix.needsUpdate = true;
}
/** What the floor makes of it, and the air. */
function mornings(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const CHIPS = [0x5a5266, 0x2e2a3e, 0x746a86, COURT.blood];
  const heap = (x, z, n, v, pal) => { m.obj.localToWorld(at(_v, x, 0, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 6, 2.2, 0x4a4450); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5), _v.y + 0.1, _v.z + (R() - 0.5), (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, pal[(R() * pal.length) | 0], 0.1 + R() * 0.12, 0.9, 10); };
  if (once('stuck', DONE.plants)) { heap(STOOD[0], STOOD[2], 26, 4, CHIPS); m.game.shake?.(0.2); }
  if (once('knee', DONE.knelt - 0.1)) heap(4, -1, 12, 2.4, CHIPS);
  if (once('met', DONE.meets)) { p.sun.getWorldPosition(_v); g.fx.burst?.(_v.x, _v.y, _v.z, GOLDS, 40, 5, 0.16, 1.2); }
  if (once('rang', DONE.lands)) heap(17, -9, 6, 1.6, GOLDS);
  for (const { R: r } of monsterEvents(m, 'day', 60, u > DONE.meets && u < DONE.gone)) { const a = r() * TAU; p.sun.localToWorld(at(_v, sin(a) * 12, cos(a) * 12, 2)); g.fx.emit(_v.x, _v.y, _v.z, sin(a) * 1.4, cos(a) * 1.4, 0.6, GOLDS[(r() * 4) | 0], 0.08 + 0.08 * r(), 1, 0); }
  // And he goes up, a little at a time, in it.
  for (const { R: r } of monsterEvents(m, 'ash', 80 * ramp(DONE.gilds[0], DONE.gone, u), u > DONE.gilds[0] && u < DONE.gone)) { p.body.localToWorld(at(_v, (r() - 0.5) * 20, -14 + r() * 32, (r() - 0.5) * 14)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.5, 0.8 + r() * 1.1, (r() - 0.5) * 0.5, GOLDS[(r() * 3) | 0], 0.08 + r() * 0.1, 1.4, -0.5); }
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** Many of one piece, drawn at once. */
function many(root, form, piece, mat, n, shadow = false) {
  const o = new InstancedMesh(form.geos[piece].glow || form.geos[piece].solid, mat, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
  o.userData.sharedGeo = true;
  o.castShadow = shadow;
  for (let i = 0; i < n; i++) nothing(o, i);
  o.visible = false;
  root.add(o);
  return o;
}
const meshesOf = (o) => o.children.filter((n) => n.isMesh);
const LOOK = {
  unit: U, bones: VALDRIC_BONES, burns: true, kind: VALDRIC_KIND, held: 'sword', jaw: JAW_AT, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0, palm: 0.02 }, hem: { stiff: 60, damp: 6, wide: 0.16 }, gait: { stride: 0.92, lift: 0.13, swing: 0.4, wide: 0.02, round: 0.5 },
  extra(p, hang) {
    const root = p.hip.parent;
    // What stands on the floor stands on the floor, wherever he is stood himself.
    const ground = (p.ground = hang(root, [0, 0, 0], null));
    ground.updateMatrix = () => { ground.position.y = -root.position.y; Object3D.prototype.updateMatrix.call(ground); };
    p.openL = meshesOf(p.handL);
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    p.fistL.visible = false;
    p.hair = hang(p.head, [0, 0, 0], 'hair');
    p.crown = hang(p.head, CROWN_AT, 'crown');
    p.ruff = hang(p.body, COLLAR_AT, 'ruff');
    p.cloak = hang(p.body, CLOAK_AT, 'cloak');
    p.cloakMeshes = meshesOf(p.cloak).map((o) => bendy(o, U, CLOAK_BENDS));
    p.cage = hang(p.body, [0, 4.6, 8.2], 'cage');
    p.door = hang(p.cage, [-CAGE.hinge, 0, 0], 'door');
    p.hour = hang(root, [0, 31, 8], 'hour');
    p.sun = hang(root, [0, 56, SUN_AT.back], null);
    p.black = hang(p.sun, [0, 0, 0], 'sun');
    p.coronaA = hang(p.sun, [0, 0, -0.6], 'coronaA');
    p.coronaB = hang(p.sun, [0, 0, 0.5], 'coronaB');
    p.day = hang(p.sun, [0, 0, 1.6], 'day');
    p.day.visible = false;
    p.moon = hang(ground, [0, 40, 0], 'moon');
    p.moon.userData.kept = p.moon.position.clone();
    away(p.moon);
  },
};
export function buildValdric() {
  const form = valdricForm();
  const model = buildMan(form, LOOK);
  const { root, parts: p, fire, mat, walk } = model;
  fire.toneMapped = false;
  walk.busy = /wind|duskfall|crimsonreap|batstorm|bloodmoon|impaling|eclipse|lastsunset|recover|stagger/;
  model.bats = [many(root, form, 'batR', mat, BATS, true), many(root, form, 'batL', mat, BATS, true)];
  for (const o of model.bats) o.visible = true;
  model.beads = many(p.ground, form, 'bead', fire, PLACES * DROPS);
  model.spears = many(p.ground, form, 'spear', mat, PLACES * SPEARS, true);
  model.flares = many(p.ground, form, 'flare', fire, FLARES);
  model.beams = many(p.ground, form, 'beam', fire, SK.lastsunset.arms);
  p.strikers = [{ node: p.hand, kind: 'blade' }, { node: p.handL, kind: 'claw' }];
  // A picture of him is taken as he is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 12; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
