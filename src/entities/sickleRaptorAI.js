import { clamp } from '../engine/voxel.js';
import { SOBEK } from '../data/sobekar.js';
import { monsterVoice } from '../net/hunterSound.js';
import { TAU, turn, strike, angDiff, packmates } from './beastMove.js';
import { falling } from './beastMoves.js';
import { fallSickleclaw, poseSickleclaw } from './sickleRaptor.js';
import { monsterEvents } from './monsterDice.js';
import { scatter } from './impactFx.js';

/**
 * Sickleclaw Raptor: man-high feathered hunters, russet barred in black with a teal crest, that nest in packs along
 * the gorge of the Primeval Basin (their bodies: sickleRaptorForm.js; how they go: sickleRaptor.js). They hold still and watch with one eye, heads cocked, until a hunter comes near;
 * then one screams, the whole pack answers, and they come in low and fast. In reach they drop into a crouch, the
 * great hooked claw on each foot cocked up off the ground (pouncewind), and spring, both feet first (pounce). The
 * spring is marked on the ground while they crouch.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `pouncewind` and `pounce`.
 */
const COL = [SOBEK.sickleHi, SOBEK.quillHi, 0xffffff];
export const DUR = { pouncewind: 0.5, pounce: 0.36, recover: 0.5, call: 0.7 };
/** The spring's reach and arc. */
export const POUNCE = { reach: 2.7, arc: 0.8, knock: 7, leap: 9 };

export const FX = {
  spark: [SOBEK.quillTip, SOBEK.quillHi, 0xffffff],
  burst: [SOBEK.quill, SOBEK.quillHi, SOBEK.quillBar],
  death: [SOBEK.quill, SOBEK.quillHi, SOBEK.quillTip, SOBEK.crest, SOBEK.quillBar],
  tele: 0xe8842a,
  accel: 14,
  accelFn: (m) => (m.state === 'pounce' ? 40 : 14),
  knock: 2.5,
  stun: 0.12,
  plateY: 2.9,
  deathDur: 1.5,
  heavy: true,
};

export const busy = (m) => m.state === 'pounce' || m.state === 'pouncewind' || m.state === 'call';
export const holdsWarn = (m) => m.state === 'pouncewind';

const sfx = (g, ...a) => {
  try {
    g.audio.tone(...a);
  } catch { /* node tests stub audio */ }
};

export function think(m, dt, c) {
  const { g, P, dist, sees } = c;
  const st = m.state;
  const sp = m.def.speed;
  const go = (to) => {
    m.state = to;
    m.t = 0;
    m.hitDone = false;
  };
  const toP = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      // One screams and the whole pack answers.
      go('call');
      for (const o of packmates(m, 12)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      sfx(g, 980, 0.22, 'sawtooth', 0.06, -420);
      sfx(g, 1240, 0.16, 'square', 0.03, -300);
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2.5 + Math.random() * 4;
      const a = Math.random() * TAU;
      const r = Math.random() * 3;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.55 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.5) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 4, dt);
    return [Math.sin(m.yaw) * sp * 0.28, Math.cos(m.yaw) * sp * 0.28];
  }

  if (st === 'call') {
    turn(m, toP, 5, dt);
    if (m.t >= DUR.call) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 6;
      return [0, 0];
    }
    // They come in on a curve, each from its own side, so a pack closes round the hunter.
    const flank = ((m.phase || 0) % 2 < 1 ? 1 : -1) * clamp((dist - 3) / 8, 0, 1) * 0.6;
    turn(m, toP + flank, 6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.5 && dist < POUNCE.reach + 0.6) {
      go('pouncewind');
      m.warn('line', 2.2, POUNCE.reach + 1.2, DUR.pouncewind);
      sfx(g, 620, 0.2, 'sawtooth', 0.04, 260);
      return [0, 0];
    }
    const k = (dist > 2 ? 1 : 0.1) * clamp(1 - off / 1.6, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'pouncewind') {
    turn(m, toP, 3, dt);
    if (m.t >= DUR.pouncewind) {
      m.clearWarn();
      go('pounce');
      sfx(g, 880, 0.14, 'square', 0.05, -500);
    }
    return [0, 0];
  }

  if (st === 'pounce') {
    if (!m.hitDone && m.t > DUR.pounce * 0.35 && strike(m, P, { dmg: m.def.dmg, reach: POUNCE.reach + 0.5, arc: POUNCE.arc, knock: POUNCE.knock, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.pounce) {
      go('recover');
      m.cd = 0.9 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = POUNCE.leap * (1 - clamp(m.t / DUR.pounce, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'recover') {
    if (m.t >= DUR.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}

const cue = (m, fn) => {
  try {
    fn(m.game);
  } catch { /* node tests and the model viewer stub fx and audio */ }
};
const DOWN = [SOBEK.quillHi, SOBEK.quill, SOBEK.quillTip, SOBEK.crest];
/** Loose feathers in the air about it, `h` up. */
const shed = (g, m, n, h, out = 2.6) => g.fx.burst(m.x, m.y + h, m.z, DOWN, n, out, 0.08, 1.2, 2, 2);

export function animate(m, dt, { t, hk = 0, lookSm = 0 }) {
  const rootY = poseSickleclaw(m, dt, { t, hk, look: lookSm });
  const B = m.sickle;
  if (B.stepped && B.pace > 0.3) cue(m, (g) => {
    const den = g.world?.sobekarDen;
    if (den?.wet?.(m.x, m.z)) scatter(g, m.x, den.waterY + 0.1, m.z, [SOBEK.waterHi, SOBEK.foam, SOBEK.water], 4, 2.4, 0.08, 0.4, 9, 2);
    else if (B.run > 0.4) g.fx.dust(m.x, m.y, m.z, 1, 0.5);
  });
  // Feathers fly as it strikes, and as it shakes itself out.
  cue(m, (g) => {
    for (const { R } of monsterEvents(m, 'quills', 26, B.s > -0.06 && B.s < 0.14)) g.fx.emit(m.x + Math.sin(m.yaw) * 1.4 + (R() - 0.5), m.y + 0.9 + R() * 0.8, m.z + Math.cos(m.yaw) * 1.4 + (R() - 0.5), (R() - 0.5) * 3, 1 + R() * 2, (R() - 0.5) * 3, DOWN[Math.floor(R() * 4)], 0.07, 0.7, 3);
    for (const { R } of monsterEvents(m, 'down', 9, B.shake > 0.5)) g.fx.emit(m.x + (R() - 0.5), m.y + 1 + R() * 0.6, m.z + (R() - 0.5), (R() - 0.5) * 1.6, 0.8 + R(), (R() - 0.5) * 1.6, DOWN[Math.floor(R() * 4)], 0.05, 1.1, 1.4);
  });
  // World 1 says when it strikes; the cry it gives as it does is this screen's.
  if (m.serverAuthoritative) {
    if (B.cryNow > 0.5 && !B.cried) cue(m, (g) => {
      monsterVoice(g, m).tone(980, 0.22, 'sawtooth', 0.05, -420);
      monsterVoice(g, m).tone(1240, 0.16, 'square', 0.025, -300);
    });
    if (B.s > -0.24 && !(B.last > -0.24)) cue(m, (g) => monsterVoice(g, m).tone(880, 0.14, 'square', 0.04, -500));
  }
  B.cried = B.cryNow > 0.5;
  B.last = B.s;
  return { rootY };
}

export function dead(m, dt, { u, side, bs, dissolve, fl }) {
  const o = m.obj;
  // Thrown on its side, legs kicking and wings beating, and then still in a drift of its own feathers.
  const roll = side * Math.min(1.03, falling(u, 0.55).over) * 1.45;
  o.rotation.set(0, m.yaw, roll);
  o.position.set(m.x, m.y + fallSickleclaw(m, dt, u, side, roll) * bs, m.z);
  const told = fl || m;
  if (!told.quillFell && u > 0.42) {
    told.quillFell = true;
    cue(m, (g) => shed(g, m, 18, 0.7));
  }
  const k = dissolve(1.05, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - k * k));
}
