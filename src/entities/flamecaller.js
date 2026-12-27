import { Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { MAGMA } from '../data/magmaLord.js';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { clock } from './elfRig.js';
import { placeOf } from './fighterMoves.js';
import { BUTT, CALLER_AT, CALLER_BONES, CIN_U, CRADLE, SUN_R, flamecallerForm } from './flamecallerForm.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { openPalm } from './openPalm.js';
import { giveStaff, walkStaff } from './plantedStaff.js';

/**
 * How Ashara goes about it (her body is src/entities/flamecallerForm.js): like a queen down the middle of her own hall, singing.
 * There is a flame on her crown to every note of it. The sun over her left hand hangs in a ring of glass; she takes it up in the
 * claws of her brand and slings it, or brings it to her lips and sings it away down the line; and then she tips the brand over
 * her palm, a drop of fire falls into the empty ring, and it is a sun.
 */
const { sin, cos, max, min, hypot, atan2, asin, floor, PI } = Math;
const U = CIN_U;

/** How the throw goes, by seconds from the sun leaving her: the brand is over her palm, the drop is in the ring, and her hand is back where it was. */
const NEXT = [0.26, 0.74, 0.92, 1.5];
const THROW = { swing: 0.24, late: 0.02, past: 0.14, hold: 0.2, back: 0.44 };

/*
 * In her stances `sp` is how her left palm is turned, from straight up over to the front, `sy` how far to her right, and `sr`
 * how much further from it than usual the sun is.
 */
const CALM = stance({ lean: -0.02, twist: -0.06, turn: -0.03, crouch: 0.01, rx: 0.38, ry: 0.72, rz: 0.29, re: -1.95, rb: -1.6, ra: 0.26, rr: -0.03, lx: -0.31, ly: 0.13, lz: 0.47, le: -1.27, sp: 0.1, z0: 0.05, z1: -0.05, hx: 0.02, jaw: 0.1 });
const UP = stance({ lean: 0.06, twist: -0.16, turn: -0.08, crouch: 0.04, rx: 0.31, ry: 0.87, rz: 0.4, re: -2.02, rb: -1.62, ra: 0.33, rr: -0.73, lx: -0.84, ly: 0.29, lz: 0.26, le: -0.94, sp: 0.3, z0: 0.16, z1: -0.16, hx: 0, jaw: 0.3 }, CALM);
/** The brand tipped over her palm. */
const REACH = stance({ lean: 0.06, twist: 0.1, sp: 0.05, sy: 0, hx: 0.16, hy: -0.2, jaw: 0.1, rx: -0.05, ry: -0.15, rz: 0.56, re: -1.2, rb: -1.42, ra: -0.79, rr: -0.61, lx: -0.36, ly: -0.03, lz: 0.51, le: -1.49 }, UP);

/* What she gets up to, each by how far into it she is, 0 to 1. */
const within = (a, b, c, d) => (into) => ramp(a, b, into) * (1 - ramp(c, d, into));
const LIGHT = [0.3, 0.42, 0.54];
/** One of her seven has gone out: how far; and how far her hand is up to it with another. */
const gone = (into) => ramp(0.1, 0.16, into) * (1 - ramp(LIGHT[2] - 0.02, LIGHT[2] + 0.04, into));
const up = within(LIGHT[0], LIGHT[1], 0.58, 0.72);
/** Along the floor before her with the foot of the brand, from her right to her left. */
const DRAW = [0.32, 0.64];
const drawn = (into) => smooth(ramp(DRAW[0], DRAW[1], into));
/** The sun in the claws, held up to see by. */
const lamp = within(0.16, 0.32, 0.66, 0.8);

/** Her arms wide; a finger at her crown; the foot of the brand to her right on the floor before her, and to her left; the brand held up. */
const OPEN = { lean: -0.1, hx: -0.34, sp: 0, rx: 0.32, ry: 0.51, rz: 0.63, re: -1.96, rb: -1.63, ra: 0.07, rr: 1.04, lx: -1.25, ly: -0.52, lz: 0.81, le: -0.95 };
const KINDLE = { lx: -1.55, ly: 0.46, lz: 1.07, le: -1.36 };
const FROM = { twist: 0.2, lean: 0.12, crouch: 0.01, hx: 0.24, rx: -0.15, ry: -0.23, rz: 0.42, re: -1.15, rb: -1.85, ra: -0.06, rr: -0.15, lx: -0.03, ly: -0.56, lz: 0.59, le: -1.68 };
const TO = { twist: -0.3, lean: 0.2, crouch: 0.05, hx: 0.24, rx: -0.05, ry: 0.12, rz: 0.29, re: -1.38, rb: -2.05, ra: 0.48, rr: -1.77, lx: -0.15, ly: 0.07, lz: 0.84, le: -1.73 };
const HIGH = { rx: -0.68, ry: 0.07, rz: 1, re: -2.09, rb: -1.16, ra: -0.05, rr: -0.22, lx: -0.29, ly: 0.22, lz: 0.56, le: -1.26 };

export const CALLER_KIND = {
  calm: CALM, up: UP,
  shots: ['sling', 'sing'],
  run: { lean: 0.16, crouch: 0.05 },
  habits: [
    // She sings with all of her voice, and the seven go up the scale; lights the one that has gone out; draws a line of fire on the floor; and hangs the sun in her brand to look about her.
    (C) => ({ ...OPEN, jaw: 0.45 + 0.35 * sin(C.into * 46) }),
    (C) => { const k = up(C.into); const o = {}; for (const q in KINDLE) o[q] = lerp(CALM[q], KINDLE[q], k); return { ...o, hx: 0.08 * k, hy: -0.12 * k, hz: -0.1 * k, jaw: 0.02 }; },
    (C) => { const k = drawn(C.into); const o = {}; for (const q in FROM) o[q] = lerp(FROM[q], TO[q], k); return { ...o, hy: lerp(0.3, -0.4, k), jaw: 0.1 }; },
    (C) => ({ ...HIGH, hx: -0.08, hy: 0.7 * sin((C.into - 0.3) * 13) * lamp(C.into), jaw: 0.04 }),
  ],
  blows: {
    // The sun in the claws of the brand, back over her shoulder with both hands on it, and slung.
    sling: [
      stance({ lean: -0.34, twist: 0.78, turn: 0.35, crouch: 0.1, z0: 0.36, z1: -0.3, rx: -0.20, ry: -0.32, rz: 0.75, re: -1.48, rb: -1.86, two: 1, hy: -0.4, jaw: 0.1, ra: 0.03, rr: 0.93, ly: 0, tip: -0.12 }, UP),
      stance({ lean: 0.34, twist: -0.17, turn: -0.25, crouch: 0.12, z0: 0.42, z1: -0.36, rx: -0.64, ry: -0.30, rz: 0.73, re: -1.59, rb: 0.07, two: 1, hy: 0.3, jaw: 0.6, ra: 0.30, rr: 1.28, ly: 0.44, tip: 0.3 }, UP), THROW,
    ],
    // Brought to her lips, and sung away.
    sing: [
      stance({ lean: -0.12, twist: -0.1, turn: -0.05, crouch: 0.03, lx: -0.73, ly: 0.96, lz: 0.45, le: -1.61, sp: 0.1, sy: 0, hx: -0.12, jaw: 0, z0: 0.3, z1: -0.26, rx: 0.33, ry: 0.24, rz: 0.4, re: -1.76, rb: -1.61, ra: 0.01, rr: -0.3 }, UP),
      stance({ lean: 0.4, twist: -0.3, turn: -0.2, crouch: 0.12, z0: 0.4, z1: -0.34, lx: -2.02, ly: 0.97, lz: 0.15, le: -0.42, sp: 1.2, sy: 0, hx: -0.2, jaw: 1, rx: 0.16, ry: 0.34, rz: 0.7, re: -1.97, rb: -1.75, ra: 0.08, rr: -0.4 }, UP), { ...THROW, swing: 0.2, late: 0.03, hold: 0.3 },
    ],
  },
  stagger: stance({ lean: -0.16, twist: 0.2, crouch: 0.08, z0: 0.16, z1: -0.3, rx: 0.46, ry: 0, rz: 0.57, re: -1.9, rb: -1.73, ra: -0.06, rr: 1.51, lx: -0.58, ly: 0.75, lz: 1.02, le: -1.25, sp: 0.6, hx: -0.2, hy: 0.4, jaw: 0.8 }, CALM),
  beat: { breaths: 0.9, every: 7, slouch: 0 },
  // Everyone counts from the same throw, whatever World 1 has her do next.
  after(stand, m, dt, s) {
    m.thrown = s != null ? (s < 0 ? null : s) : m.thrown == null || m.thrown > 3 ? null : m.thrown + dt;
    const k = m.thrown == null ? 0 : ramp(NEXT[0], NEXT[1] - 0.1, m.thrown) * (1 - ramp(NEXT[2], NEXT[3], m.thrown));
    if (k > 0) for (const q in stand) stand[q] = lerp(stand[q], REACH[q], k);
  },
  each(m, dt, C, s, wind, blow) {
    // How far the throw is drawn back, and how much of it is left after; and which of the two it is.
    const draw = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.08, s)) : 1 - ramp(0, 0.35, s);
    const pours = m.thrown == null ? 0 : ramp(NEXT[0], NEXT[1] - 0.14, m.thrown) * (1 - ramp(NEXT[2], NEXT[3], m.thrown));
    const does = { s, wind, blow, draw, pours };
    walkStaff(m, dt, { free: blow === 'sling' && s != null || pours > 0.02 || m.state === 'stagger' || habitOf(m, 2) > 0.02 || habitOf(m, 3) > 0.02 });
    carries(m, dt, C, does);
    burns(m, dt, C, does);
    hung(m, dt, C);
    sheds(m, C, does);
  },
  // What the shared brain (src/entities/pirateAI.js) shows as she goes out.
  souls: [MAGMA.white, MAGMA.fireHi, MAGMA.fire], glow: MAGMA.fire, bits: [0x27202c, 0x776a7b, 0x161218], dust: MAGMA.ash, falls: [0.15, 1, 1.46], gone: 2.7,
  apart,
};
/** How far she has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one && m.fighting.one === CALLER_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

const _v = new Vector3();
const _t = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();

/* ------------------------------------------------------------ her song ------------------------------------------------------------ */

/** Which of the seven sings, one note after another, and how many of them there are to a second. */
const SONG = [3, 1, 2, 4, 3, 0, 2, 5, 4, 6, 5, 3, 4, 2, 1, 3];
const TEMPO = 1.7;
/** How loud the flame `i` is, 0 to 1; `run`: they go up the scale one after another instead. */
function note(t, i, run = 0) {
  const at = t * TEMPO * (run > 0.5 ? 2.4 : 1);
  const n = floor(at);
  const one = run > 0.5 ? n % 7 : SONG[n % SONG.length];
  const last = run > 0.5 ? (n + 6) % 7 : SONG[(n + SONG.length - 1) % SONG.length];
  const u = at - n;
  return (i === one ? ramp(0, 0.16, u) * (1 - 0.35 * u) : 0) + (i === last ? 0.65 * (1 - ramp(0, 0.6, u)) : 0);
}

/* ------------------------------------------------------------ the sun, and its ring ------------------------------------------------------------ */

/** How far over a palm the middle of the sun is, and how far down the hand the middle of the palm. */
const HOVER = (SUN_R + 2.6) * U;
const PALM = 2.2 * U;
/** Where the ring hangs, over her left palm, in the model. */
export function ringAt(m, out) {
  const { sp } = m.fighting;
  return out.addScaledVector(openPalm(m.model, -1, sp.sp, sp.sy, PALM, out), HOVER * (1 + sp.sr));
}
/** Where the claws of the brand would hold it. */
export function clawsAt(m, out) {
  const p = m.model.parts;
  return out.set(0, CRADLE * U, 0).applyMatrix4(placeOf(p.brand, p.hip.parent, _m));
}
/** Where it waits while her hand is busy with something else. */
const PARK = [-0.24, 1.42, 0.86];
const ASIDE = [-0.62, 1.4, 0.62];

function carries(m, dt, C, { s, wind, blow, draw }) {
  const { parts: p } = m.model;
  const S = (m.holds ||= { at: null, v: [0, 1, 2].map(() => ({ x: 0, v: 0 })), big: 1, out: 0.6, ring: null, tilt: { x: 0, v: 0 }, spin: 0 });
  const t = clock(m);
  const [sings, lights, , lamps] = [0, 1, 2, 3].map((n) => habitOf(m, n));
  const into = C?.into ?? 0;
  const reeling = m.state === 'stagger';
  ringAt(m, _v);
  // (While she slings it, or has her hand at her crown, it hangs by itself.)
  const alone = max(lights, blow === 'sling' && s != null ? ramp(-wind, -wind * 0.6, s) * (1 - ramp(0.3, 0.6, s)) : 0);
  if (alone > 0) _v.lerp(_t.fromArray(lights > 0 ? PARK : ASIDE), smooth(alone));
  _v.y += 0.014 * sin(t * 1.9);
  if (!S.ring) S.ring = _v.clone();
  S.ring.lerp(_v, s != null || m.thrown != null ? 1 : soon(dt, 14));
  const home = _w.copy(S.ring);

  /* Over her head while she sings with all of her voice; in the claws for the sling, or for a lamp. */
  if (sings > 0) { const k = smooth(ramp(0.14, 0.34, into) * (1 - ramp(0.66, 0.84, into))) * sings; home.lerp(_t.set(0, 3.2 + 0.05 * sin(t * 2.2), 0.24), k); }
  const held = blow === 'sling' && s != null ? smooth(ramp(-wind * 0.95, -wind * 0.5, s)) : lamps * smooth(lamp(into));
  if (held > 0) { home.lerp(clawsAt(m, _t), held); home.y += 4 * held * (1 - held) * 0.16; }
  if (reeling) home.y += 0.06 * sin(t * 15) - 0.1;
  if (!S.at) { S.at = home.clone(); S.v.forEach((q, i) => { q.x = home.getComponent(i); }); }

  /* Once it is thrown there is none, until a drop of the brand is in the ring. */
  const T = m.thrown;
  const none = T != null && T < NEXT[1];
  const born = T == null ? 1 : ramp(NEXT[1], NEXT[3] + 0.2, T);
  if (none) S.v.forEach((q, i) => { q.x = home.getComponent(i); q.v = 0; });
  const quick = s != null || T != null || (held > 0 && held < 1);
  if (!none || T === 0) S.v.forEach((q, i) => S.at.setComponent(i, spring(q, home.getComponent(i), quick ? 1600 : 220, quick ? 76 : 24, dt)));
  if (S.gone && !none) S.lit = true;
  S.gone = none;
  p.sun.visible = !none;
  p.sun.position.copy(S.at);

  /* Its fire folds in as she draws it back, and stands out again as it goes. */
  const loud = sings * ramp(0.2, 0.36, into) * (1 - ramp(0.66, 0.84, into));
  const big = lerp(0.24, 1, born) * (1 + 0.24 * loud + (blow === 'sing' ? -0.3 : 0.12) * draw - (reeling ? 0.25 : 0));
  S.big += (big - S.big) * soon(dt, 20);
  const out = lerp(0.78, 0.94, m.man?.up || 0) + 0.4 * loud + (blow === 'sing' ? -0.4 : 0.3) * draw - (reeling ? 0.5 : 0) + 0.06 * sin(t * 9) + 0.04 * sin(t * 15.7);
  S.out += (out - S.out) * soon(dt, 16);
  p.core.scale.setScalar(S.big * (1 + 0.03 * sin(t * 13)));
  p.core.rotation.set(0.2, (t * 0.9) % (2 * PI), 0);
  p.rays.scale.setScalar(max(0.2, S.big * S.out));
  p.rays.rotation.set((t * 0.5) % (2 * PI), (t * 0.8) % (2 * PI), 0);

  /* The ring turns round it, faster the more there is in it; it turns its face down the line for the sun to go through; and hangs there empty after. */
  S.spin += dt * (1.2 + 5 * draw + 2 * loud);
  const through = blow === 'sing' && s != null ? ramp(-wind * 0.8, -wind * 0.2, s) * (1 - ramp(0.3, 0.6, s)) : 0;
  const tip = spring(S.tilt, lerp(0.34, PI / 2, through), 200, 15, dt);
  p.ring.position.copy(S.ring);
  p.ring.rotation.set(tip, 0, lerp(0.24 * sin(t * 0.7), 0, through), 'YXZ');
  p.ringTurns.rotation.y = S.spin % (2 * PI);
  p.ring.scale.setScalar(1 + 0.12 * loud + (none ? -0.14 : 0));

  /* A drop of the brand on its way down to the ring; or a finger's end of fire for the one that has gone out. */
  const falls = T != null && T > NEXT[1] - 0.2 && T < NEXT[1];
  const has = lights > 0.5 && into > LIGHT[0] - 0.06 && into < LIGHT[2] + 0.02;
  p.mote.visible = falls || has;
  p.mote.position.copy(S.at);
  if (falls) { const k = ramp(NEXT[1] - 0.2, NEXT[1], T); p.mote.position.lerpVectors(clawsAt(m, _t), S.ring, k * k); }
  if (has) fingerAt(m, p.mote.position);
  p.mote.scale.setScalar(falls ? 1 : 0.6);
}
/** The ends of the fingers of her left hand, in the model. */
function fingerAt(m, out) {
  const p = m.model.parts;
  return out.set(0.8 * U, -7 * U, 0).applyMatrix4(placeOf(p.handL, p.hip.parent, _m));
}

/* ------------------------------------------------------------ her fire ------------------------------------------------------------ */

const lights = (mat, k, hot = 0) => mat.color.setRGB(k, k * (1 + 0.1 * hot), k * (1 + 0.35 * hot));
/** The one of the seven that goes out. */
const OUT = 1;

function burns(m, dt, C, { draw, s, blow, pours }) {
  const { parts: p, fire, ember } = m.model;
  const t = clock(m);
  const rouse = m.man?.up || 0;
  const [sings, lit] = [habitOf(m, 0), habitOf(m, 1)];
  const hurt = max(clamp(C.hk, 0, 1), m.state === 'stagger' ? 0.6 : 0);
  const v = min(5, hypot(m.avx || 0, m.avz || 0));
  lights(ember, 0.94 + 0.03 * sin(t * 23) + 0.06 * draw, draw);
  lights(fire, lerp(0.7, 0.95, rouse) + 0.08 * sin(t * 2.1) + 0.5 * draw + 0.4 * hurt + 0.3 * sings, draw);

  // Fire stands straight up whatever her head does, leans back from where she is going, and goes over flat from a blow.
  placeOf(p.head, p.hip.parent, _m);
  _v.set(0, 1, 0).applyMatrix4(_m.extractRotation(_m).transpose());
  const [fb, lr] = [atan2(_v.z, _v.y), asin(clamp(-_v.x, -1, 1))];
  const blown = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const lean = (k) => ({ x: clamp(fb - 0.13 * v * k + blown[0] * hurt * k - 0.5 * draw * (s < 0 ? -0.4 : 1), -1.3, 1.3), z: clamp(lr - blown[1] * hurt * k - (m.yawRate || 0) * 0.12, -1.2, 1.2) });
  swing(m, 'wicks', p.wind, dt, { ...lean(0.8), stiff: 100, damp: 7 });
  p.wicks.forEach((o, i) => {
    const loud = note(t, i, sings);
    const dark = i === OUT ? lit * gone(C.into) : 0;
    const high = (lerp(0.62, 0.8, rouse) + lerp(0.75, 0.4, rouse) * loud + 0.5 * draw - 0.45 * hurt) * (1 - dark);
    o.visible = dark < 0.98;
    o.rotation.set(p.wind.rotation.x + 0.07 * sin(t * (5 + i * 0.6) + i * 2), 0, p.wind.rotation.z + 0.07 * sin(t * (4.3 + i * 0.7) + i));
    o.scale.set(0.8 + 0.3 * loud, max(0.05, high * (1 + 0.09 * sin(t * (14 + i * 1.7) + i))), 0.8 + 0.3 * loud);
  });
  swing(m, 'mane', p.mane, dt, { x: lean(1).x * 0.8 + 0.07 * sin(t * 3.1), z: lean(1).z * 0.8 + 0.08 * sin(t * 2.6 + 1), stiff: 70, damp: 6 });
  p.mane.scale.y = (lerp(0.86, 1, rouse) + 0.28 * draw + 0.2 * sings) * (1 + 0.08 * sin(t * 11) + 0.05 * sin(t * 19));

  // And the length of it down her back, wave after wave.
  plumb(m, 'tress', p.tress, dt, { x: 0.1 * v + 0.3 * draw + 0.06 * sin(t * 2.7), z: 0.08 * sin(t * 2.1), stiff: 60, damp: 6, low: -0.1 });
  p.fall.rotation.set(0.1 * v * 0.8 + 0.12 * sin(t * 2.7 - 1.1) + 0.2 * draw, 0, 0.16 * sin(t * 2.1 - 1));
  plumb(m, 'locks', p.locks, dt, { x: 0.1 * v + 0.05 * sin(t * 3), z: 0.06 * sin(t * 2.4), stiff: 80, damp: 7, low: -0.3 });
  p.tress.scale.y = 1 + 0.05 * sin(t * 7.3);

  // Between the claws there is a flame, but when the sun is there; and she pours it out of them.
  const full = m.holds.at && p.sun.visible ? 1 - ramp(0.12, 0.4, m.holds.at.distanceTo(clawsAt(m, _t))) : 0;
  const T = m.thrown;
  const spilt = T == null ? 0 : ramp(NEXT[1] - 0.2, NEXT[1] - 0.1, T) * (1 - ramp(NEXT[2], NEXT[3], T));
  placeOf(p.torch.parent, p.hip.parent, _m);
  _v.set(0, 1, 0).applyMatrix4(_m.extractRotation(_m).transpose());
  swing(m, 'torch', p.torch, dt, { x: clamp(atan2(_v.z, _v.y) - 0.1 * v, -2, 2), z: clamp(asin(clamp(-_v.x, -1, 1)), -1.4, 1.4), stiff: 120, damp: 8 });
  const burn = (1 - full) * (lerp(0.7, 0.9, rouse) + 0.5 * pours * (1 - spilt)) * (1 - 0.5 * spilt);
  p.torch.scale.set(0.5 + 0.5 * burn, max(0.05, burn * (1 + 0.1 * sin(t * 12) + 0.07 * sin(t * 20))), 0.5 + 0.5 * burn);
}

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

/** Hangs `o` straight down however the thing it hangs from is turned, with `x` back and `z` aside added to that. */
function plumb(m, key, o, dt, { x = 0, z = 0, k = 1, low = -1.4, high = 1.4, stiff, damp }) {
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(placeOf(o.parent, m.obj, _m))).invert());
  swing(m, key, o, dt, { x: clamp(k * atan2(-_v.z, -_v.y) + x, low, high), z: clamp(k * asin(clamp(_v.x, -1, 1)) + z, -1.3, 1.3), stiff, damp });
}
/** How long her wings are, in metres of the model. */
const LONG = 35.6 * U;
function hung(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    // They open as her arms do.
    const open = clamp(p[`arm${k}`].rotation.z * s, 0, 1.6);
    const wing = p[`wing${k}`];
    plumb(m, `wing${k}`, wing, dt, { x: 0.06 + fb * 0.8 + 0.03 * sin(t * 1.7 + s), z: s * (0.02 + 0.14 * open) + lr * 0.5 + 0.02 * sin(t * 1.3 + s), stiff: 26, damp: 4.4 });
    // And they gather on the floor when she stoops.
    placeOf(wing, m.obj, _m);
    const [high, down] = [_m.elements[13], _m.elements[5] / max(0.01, wing.scale.y)];
    wing.scale.y = clamp((high - 0.04) / (LONG * max(0.2, down)), 0.4, 1);
    plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: fb * 0.8, z: lr * 0.6, stiff: 50, damp: 4.4 });
  }
}

/* ------------------------------------------------------------ what flies off her ------------------------------------------------------------ */

const SPARK = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];
function sheds(m, C, { s, wind, blow, draw }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const S = m.holds;
  const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(_v.set(x * U, y * U, z * U));
  const fx = (vx, vy, vz, colour, size, life, falls) => g.fx.emit(_v.x, _v.y, _v.z, vx, vy, vz, colour, size, life, falls);
  for (const { R } of monsterEvents(m, 'sparks', 6)) {
    at(p.wicks[(R() * 7) | 0], (R() - 0.5) * 2, 3 + R() * 4, (R() - 0.5) * 2);
    fx((R() - 0.5) * 0.5, 1 + R(), (R() - 0.5) * 0.5, SPARK[(R() * 4) | 0], 0.04 + R() * 0.04, 0.9 + R() * 0.6, -0.5);
  }
  for (const { R } of monsterEvents(m, 'ash', 4 + 2 * min(4, hypot(m.avx || 0, m.avz || 0)))) {
    const a = R() * 2 * PI;
    at(p.hip, sin(a) * 11, -12 - R() * 10, cos(a) * 11);
    fx((R() - 0.5) * 0.4, 0.2 + R() * 0.5, (R() - 0.5) * 0.4, R() > 0.6 ? MAGMA.fire : MAGMA.ash, 0.05 + R() * 0.05, 1 + R() * 0.7, 0.1);
  }
  const ball = at(p.sun).clone();
  for (const { R } of monsterEvents(m, 'draws', 46, blow === 'sing' && draw > 0.15 && s < 0)) {
    const [a, b, far] = [R() * 2 * PI, (R() - 0.5) * 2.4, 0.8 + R() * 0.6];
    _v.set(ball.x + sin(a) * cos(b) * far, ball.y + sin(b) * far, ball.z + cos(a) * cos(b) * far);
    fx((ball.x - _v.x) * 3.4, (ball.y - _v.y) * 3.4, (ball.z - _v.z) * 3.4, SPARK[(R() * 3) | 0], 0.06 + R() * 0.03, 0.28, 0);
  }
  for (const { R } of monsterEvents(m, 'trail', 34, blow === 'sling' && s != null && s > -wind * 0.5 && s < 0)) {
    _v.set(ball.x + (R() - 0.5) * 0.4, ball.y + (R() - 0.5) * 0.4, ball.z + (R() - 0.5) * 0.4);
    fx((R() - 0.5) * 0.6, 0.6 + R(), (R() - 0.5) * 0.6, SPARK[1 + ((R() * 3) | 0)], 0.06 + R() * 0.05, 0.4, -0.5);
  }
  // The line she draws burns behind the foot of the brand.
  const draws = habitOf(m, 2) > 0.7 && C.into > DRAW[0] && C.into < DRAW[1] + 0.02;
  for (const { R } of monsterEvents(m, 'line', 60, draws)) {
    at(p.brand, 0, -BUTT, 0);
    _v.y = m.y + 0.04;
    fx((R() - 0.5) * 0.15, 0.5 + R() * 0.7, (R() - 0.5) * 0.15, SPARK[(R() * 4) | 0], 0.07 + R() * 0.07, 0.7 + R() * 0.7, -0.4);
  }
  if (S.lit) {
    // Another has caught.
    S.lit = false;
    g.fx.burst?.(ball.x, ball.y, ball.z, [MAGMA.white, MAGMA.fireHi, MAGMA.fire], 12, 2.4, 0.08, 0.45);
  }
  if (s == null || s < 0 || s > 0.3 || m.slung === m.stateN) return;
  m.slung = m.stateN;
  p.footL.getWorldPosition(_v);
  g.fx.dust?.(_v.x, m.y, _v.z, 6, 1.5, MAGMA.ash);
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** By now everything on her that could burn has burnt, and she stands there dark; and then she breaks. */
const DARK = 0.96;
const BREAK = 1.08;

/** The seven go out one after another; the fire at the hem of what she wears runs up it and leaves nothing; what stands there is black glass, and it breaks. */
function apart(m, dt, u, side, onHit) {
  const { parts: p, fire, ember } = m.model;
  const g = m.game;
  const D = (m.comes ||= (() => {
    const R = monsterDice(m, 'apart');
    const r = () => R() - 0.5;
    const drop = (o, at, v, spin, more) => ({ o, at: BREAK + at, v, spin, lie: 'long', big: true, bounce: 0.16, ...more });
    return {
      sun: p.sun.scale.x, scale: p.wicks.map((o) => o.scale.y), body: p.body.rotation.x, wing: { L: p.wingL.scale.y, R: p.wingR.scale.y }, lit: p.sun.visible,
      list: [
        { o: p.ring, at: 0.34, v: [-0.7 + r() * 0.3, 0.6, 0.7], spin: [2, 0, 4], lie: 'top', big: true, bounce: 0.4 },
        drop(p.hand, 0, [0.7, 0, 0.5 + r() * 0.3], [0.6, 0, -0.9], { bounce: 0.24 }),
        drop(p.head, 0.03, [side * 0.7, 0.4, 0.8], [2.4, 0.5, side * -1.8], { bounce: 0.3 }),
        drop(p.elbowL, 0.06, [-0.6, 0.1, 0.6 + r() * 0.3], [1.4, 0, 1.4]),
        drop(p.elbowR, 0.1, [0.5, 0.1, 0.4 + r() * 0.3], [1.2, 0, -1.4]),
        drop(p.armL, 0.13, [-0.8, 0.2, -0.1], [0.4, 0, 2]),
        drop(p.armR, 0.16, [0.8, 0.2, -0.2], [0.4, 0, -2]),
        drop(p.body, 0.2, [side * -0.3, 0.1, -0.5], [-1.4, 0.3, 0], { bounce: 0.12 }),
        drop(p.hip, 0.26, [0, 0, 0.1], [0.7, 0, side * 0.4], { lie: 'top', bounce: 0.1 }),
        drop(p.kneeL, 0.3, [-0.5, 0, 0.3], [1, 0, 0.8]),
        drop(p.kneeR, 0.34, [0.5, 0, 0.1], [0.8, 0, -0.8]),
      ],
    };
  })());
  p.mote.visible = false;
  // Her last note: her head goes back and her arms out.
  if (u < 0.5) {
    const f = soon(dt, 7);
    const go = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * f; o.rotation.y += (y - o.rotation.y) * f; o.rotation.z += (z - o.rotation.z) * f; };
    go(p.body, -0.14, 0, 0);
    go(p.head, -0.42, 0, 0);
    go(p.armL, -0.5, 0, -0.75);
    go(p.elbowL, -0.6, 0, 0);
    if (p.jaw) p.jaw.rotation.x = lerp(p.jaw.rotation.x, 0.5, f);
  }
  const t = clock(m);
  // One after another, from the ends to the middle.
  p.wicks.forEach((o, i) => {
    const at = 0.14 + (3 - Math.abs(i - 3)) * 0.2 + (i > 3 ? 0.1 : 0);
    const k = 1 - ramp(at, at + 0.1, u);
    o.visible = k > 0.02;
    o.scale.y = max(0.02, k * (D.scale[i] + 0.7 * ramp(at - 0.14, at, u)));
  });
  const hair = 1 - ramp(0.3, 0.9, u);
  for (const k of ['mane', 'tress', 'fall', 'locks']) { p[k].visible = hair > 0.03; p[k].scale.setScalar(max(0.03, hair * (1 + 0.1 * sin(t * 17)))); }
  p.torch.visible = u < 0.8;
  p.torch.scale.y = max(0.05, 1 - ramp(0.4, 0.8, u));
  // The sun draws in to nothing, and is gone in a flash.
  p.sun.visible = D.lit && u < 0.36;
  if (p.sun.visible) { p.rays.scale.setScalar(max(0.05, 1.2 - 3.4 * u)); p.core.scale.setScalar(max(0.06, 1.1 * (1 - (u / 0.36) ** 2))); } else if (D.lit && !D.flash) {
    D.flash = true;
    p.sun.getWorldPosition(_v);
    g?.fx?.burst?.(_v.x, _v.y, _v.z, [MAGMA.white, MAGMA.fireHi, MAGMA.fire], 26, 5, 0.11, 0.6);
  }
  // The fire runs up everything she wears.
  const burnt = ramp(0.24, DARK, u);
  const left = 1 - burnt * burnt * 0.5 - burnt * 0.5;
  for (const s of ['L', 'R']) {
    p[`wing${s}`].visible = p[`sleeve${s}`].visible = left > 0.04;
    p[`wing${s}`].scale.y = max(0.03, left * D.wing[s]);
    p[`sleeve${s}`].scale.y = max(0.03, left);
  }
  p.skirts.scale.y = max(0.16, left);
  lights(ember, lerp(1.1, 0.9, burnt));
  lights(fire, max(0.02, 1.5 * (1 - ramp(0.6, BREAK, u))), 1 - burnt);
  if (g?.fx?.emit) {
    for (const { R } of monsterEvents(m, 'goesup', 90, burnt > 0 && burnt < 1)) {
      const a = R() * 2 * PI;
      m.obj.localToWorld(_v.set(sin(a) * 0.4, (0.1 + 1.5 * burnt) + R() * 0.2, cos(a) * 0.4 - 0.1));
      g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, 1.6 + R() * 1.6, (R() - 0.5) * 0.8, SPARK[(R() * 4) | 0], 0.09 + R() * 0.08, 0.6 + R() * 0.5, -1);
    }
    if (u > BREAK && !D.broke) {
      D.broke = true;
      p.body.getWorldPosition(_v);
      g.fx.burst?.(_v.x, _v.y + 0.6, _v.z, [0x161218, 0x413747, 0xc4b7c0], 26, 3.6, 0.1, 0.8);
    }
  }
  return fallApart(m, u, D.list, onHit);
}

const LOOK = {
  unit: U, bones: CALLER_BONES, burns: true, kind: CALLER_KIND, held: 'haft', skirts: 'skirts', skirtTop: 1,
  weapon: { grip: -0.42, palm: 0.02, out: 0.8, slide: 0.6 },
  hem: { stiff: 40, damp: 5.5, wide: 0.36, long: { room: 0 } },
  gait: { stride: 0.7, lift: 0.05, swing: 0.4, wide: 0.02 }, jaw: CALLER_AT.jaw,
  extra(p, hang) {
    const root = p.hip.parent;
    // What a portrait of her is of: her face, not all of the fire on it.
    p.bust = p.head.children.find((o) => o.isMesh);
    p.wicks = CALLER_AT.wicks.map((at) => hang(p.head, at, 'wick'));
    p.mane = hang(p.head, CALLER_AT.mane, 'mane');
    p.tress = hang(p.head, CALLER_AT.tress, 'tress');
    p.fall = hang(p.tress, CALLER_AT.fall, 'fall');
    p.locks = hang(p.head, CALLER_AT.locks, 'locks');
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      p[`wing${k}`] = hang(p.body, [CALLER_AT.wing[0] * s, CALLER_AT.wing[1], CALLER_AT.wing[2]], `wing${k}`);
      p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, 0, 0], `sleeve${k}`);
    }
    p.brand = hang(p.hand, [0, 0, 0], 'brand');
    p.torch = hang(p.brand, CALLER_AT.torch, 'torch');
    p.ring = hang(root, [0, 0, 0], null);
    p.ringTurns = hang(p.ring, [0, 0, 0], 'ring');
    p.sun = hang(root, [0, 0, 0], null);
    p.core = hang(p.sun, [0, 0, 0], 'sun');
    p.rays = hang(p.sun, [0, 0, 0], 'rays');
    p.mote = hang(root, [0, 0, 0], 'wick');
    p.mote.visible = false;
    // Which way the fire on her crown is blown.
    p.wind = new Object3D();
    p.gun = p.sun;
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildFlamecaller() {
  const model = buildMan(flamecallerForm(), LOOK);
  model.fire.toneMapped = false;
  // Flames are not the fire in the cracks of her: those go dark.
  model.ember = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { parts: p } = model;
  for (const o of [...p.wicks, p.mane, p.tress, p.locks, p.torch, p.sun, p.mote]) o.traverse((n) => { if (n.material === model.fire) n.material = model.ember; });
  model.fighter.offers = 0.16;
  model.fighter.carry = 0.4;
  giveStaff(model, { rig: p.brand, butt: BUTT * U, most: 0.5 });
  // A picture of her is taken as she is built: the sun over her hand from the first.
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', fighting: { sp: CALM } };
  carries(still, 0, null, { s: null, wind: 0.5, draw: 0 });
  p.mote.position.copy(p.sun.position);
  return model;
}
