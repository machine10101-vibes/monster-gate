import { GREAT_SPHINX, GREAT_SPHINX_COOLDOWN, GREAT_SPHINX_RAGE, GREAT_SPHINX_RING, GREAT_SPHINX_SCALE, GREAT_SPHINX_SKILLS, SUN, inRiddleTomb } from '../data/greatSphinx.js';
import { clamp } from '../engine/voxel.js';
import { makeAreaBoss } from './areaBossAI.js';
import { ease3 } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { buildGreatSphinx } from './sphinxModel.js';
import { scatter } from './impactFx.js';

/**
 * Ankharet, the Great Sphinx, before her dais at the end of the Tomb of Riddles. She keeps to the middle of her hall
 * (GREAT_SPHINX_RING) and strikes with attacks that hit everyone in their area at once (src/data/greatSphinx.js): a
 * forepaw comes down in front of her (pawfall), both rake across (clawrend), she springs down the hall (pounce), looks
 * up and an obelisk falls (obeliskfall), and opens her wings so the light goes out from under her in a ring (sunstamp).
 * Below half health the sun stands behind her head, her windups are shorter, and she opens her eyes (sungaze).
 *
 * The brain is the shared area boss's (src/entities/areaBossAI.js); she goes on four legs, so her poses are her own.
 * With nobody to ask, she lies with her paws out in front of her.
 */
const LIGHT = [SUN.sun, SUN.sunHi, SUN.sunDeep, SUN.white];
const STONE = [SUN.sand, SUN.sandDeep, SUN.gold, SUN.linenDeep];

/**
 * A pose: how far the body drops (design units), pitches, rolls and turns; the neck and head; the wings (0 folded, 1
 * open); and the legs. A leg stands on the floor, `[z, up]` from where it stands at rest, and is bent to reach there
 * whatever the body does; or it is free, `{ u, l }` the turn of its upper and lower half and `p` that of the paw.
 */
const on = (z = 0, up = 0) => ({ on: 1, z, up, u: 0, l: 0, p: 0 });
const free = (u, l, p = 0, s = 0) => ({ on: 0, z: 0, up: 0, u, l, p, s });
const P = (o = {}) => ({ y: 0, x: 0, z: 0, turn: 0, nx: 0, hx: 0, hy: 0, wing: 0, fl: on(), fr: on(), bl: on(), br: on(), ...o });
const LEGS = ['fl', 'fr', 'bl', 'br'];
const mixLeg = (a, b, k) => {
  // From the floor into the air or back, only one of the two knows how a leg hangs, and only one where it stands.
  const [ah, bh] = [a.on ? b : a, b.on ? a : b];
  const [as, bs] = [a.on ? a : b, b.on ? b : a];
  const at = (n, p, q) => (p[n] || 0) + ((q[n] || 0) - (p[n] || 0)) * k;
  return { on: at('on', a, b), z: at('z', as, bs), up: at('up', as, bs), u: at('u', ah, bh), l: at('l', ah, bh), p: at('p', ah, bh), s: at('s', ah, bh) };
};
const mix = (a, b, k) => {
  const out = {};
  for (const n in a) out[n] = LEGS.includes(n) ? mixLeg(a[n], b[n], k) : a[n] + (b[n] - a[n]) * k;
  return out;
};
const STAND = P({ wing: 0.06 });
const LIE = P({ y: -26, fl: free(-0.93, -0.58), fr: free(-0.93, -0.58), bl: free(-1.36, 1.86), br: free(-1.36, 1.86), nx: 0.06 });
/** [windup, stroke] for each part of an attack. */
const POSES = {
  // One forepaw high over her head; then down, with her weight behind it.
  slam: [
    P({ y: -2, x: -0.3, z: 0.08, turn: 0.12, nx: 0.12, hx: 0.24, fr: free(-2.0, -0.4, 0.9), fl: on(-1), wing: 0.4 }),
    P({ y: -7, x: 0.14, z: -0.05, turn: -0.06, nx: 0.2, hx: 0.12, fr: on(19), fl: on(-3), wing: 0.26 }),
  ],
  // Up on her haunches with both paws flung wide; then across, one after the other.
  sweep: [
    P({ y: -3, x: -0.66, turn: 0.42, nx: 0.3, hx: 0.36, fl: free(-1.1, -0.5, -0.9, 0.62), fr: free(-1.3, -0.5, -0.9, 0.62), wing: 0.6 }),
    P({ y: -9, x: 0.08, turn: -0.42, nx: 0.14, hx: 0.12, fl: on(13), fr: on(4), wing: 0.3 }),
  ],
  // Down on her elbows, her rump up and her tail going; then stretched out flat in the air.
  rush: [
    P({ y: -13, x: 0.2, nx: -0.12, hx: -0.04, fl: on(12), fr: on(9), bl: on(5), br: on(2), wing: 0.3 }),
    P({ y: 4, x: -0.06, nx: 0.1, hx: -0.05, fl: free(-1.44, 0.1, 0.5), fr: free(-1.3, 0.1, 0.5), bl: free(0.96, 0.2, 1.1), br: free(1.08, 0.2, 1.1), wing: 0.72 }),
  ],
  // Sat back with her face to the roof; then her eyes come down and so does what she was looking at.
  fall: [
    P({ y: -7, x: -0.42, nx: -0.32, hx: -0.5, fl: on(-3), fr: on(-3), bl: on(7), br: on(7), wing: 0.46 }),
    P({ y: -3, x: 0.04, nx: 0.24, hx: 0.24, wing: 0.2 }),
  ],
  // Reared to her full height with both wings open to the walls; then down on both paws, and the wings with them.
  stomp: [
    P({ y: 2, x: -0.76, nx: 0.24, hx: 0.3, fl: free(-1.5, 0.75, 0.8, 0.14), fr: free(-1.4, 0.7, 0.8, 0.14), bl: on(7), br: on(7), wing: 1 }),
    P({ y: -11, x: 0.08, nx: 0.12, hx: 0.12, fl: on(6), fr: on(6), wing: 0.66 }),
  ],
  // Braced low with her chin down and her wings half open; then her head comes up and her eyes open.
  breath: [
    P({ y: -10, x: 0.06, nx: 0.42, hx: 0.42, fl: on(7), fr: on(7), bl: on(-2), br: on(-2), wing: 0.85 }),
    P({ y: -7, x: -0.06, nx: 0.1, hx: 0.16, fl: on(6), fr: on(6), bl: on(-1), br: on(-1), wing: 1 }),
  ],
};

/** The turn about x that carries a vector pointing straight down onto (y, z). */
const aim = (y, z) => Math.atan2(-z, -y);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The turns of a leg's two halves that put its paw `z` ahead of and `up` above where it stands, the body dropped and pitched as in `T`. */
function reach(L, T, { z, up }) {
  const [c, s] = [Math.cos(T.x), Math.sin(T.x)];
  // The paw's mark, seen from the hip in the body's own frame.
  const y0 = L.sole[0] + up - 43 - T.y;
  const z0 = L.sole[1] + z;
  const dy = y0 * c + z0 * s - L.hip[0];
  const dz = -y0 * s + z0 * c - L.hip[1];
  const a = Math.hypot(...L.knee);
  const b = Math.hypot(...L.paw);
  const D = clamp(Math.hypot(dy, dz), Math.abs(a - b) + 1, a + b - 0.05);
  // Elbows point back and hind knees forward.
  const u = aim(dy, dz) + (L.front ? 1 : -1) * Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
  const ky = -Math.cos(u) * a;
  const kz = -Math.sin(u) * a;
  const turn = wrapPi(u - aim(...L.knee));
  const f = D / Math.hypot(dy, dz);
  return [turn, wrapPi(aim(dy * f - ky, dz * f - kz) - aim(...L.paw) - turn)];
}

/** Lays a pose on her joints; `k` is how fast she moves into it. */
function lay(p, T, k, { t = 0, beat = 0, sway = 1, dead = 0 } = {}) {
  const u = p.unit;
  const to = (o, a, v) => { o[a] += (v - o[a]) * k; };
  // Where the body has got to; the legs are bent for that, not for where it is going, so the paws never leave the floor.
  const now = (p.now ||= { y: T.y, x: T.x, legs: {} });
  now.y += (T.y - now.y) * k;
  now.x += (T.x - now.x) * k;
  p.body.position.y = p.bodyY + now.y * u;
  p.body.rotation.x = now.x;
  to(p.body.rotation, 'y', T.turn);
  to(p.body.rotation, 'z', T.z);
  // The head keeps the level of the hall whatever the back is doing, and her headcloth hangs from it.
  to(p.neck.rotation, 'x', T.nx - T.x * 0.5);
  to(p.head.rotation, 'x', T.hx - T.x * 0.4);
  to(p.head.rotation, 'y', T.hy);
  const nod = p.head.rotation.x + p.neck.rotation.x + now.x;
  p.hangs.forEach((h, i) => { h.rotation.x = i < 2 ? clamp(-nod * 0.9, -0.24, 1.2) : clamp(-nod * 0.9, -1.2, 0.3); });
  for (const L of p.legs) {
    const n = `${L.front ? 'f' : 'b'}${L.side > 0 ? 'l' : 'r'}`;
    const g = (now.legs[n] = now.legs[n] ? mixLeg(now.legs[n], T[n], k) : { ...T[n] });
    const [a, b] = g.on > 0.001 ? reach(L, now, g) : [0, 0];
    const w = g.on;
    const x = a * w + (g.u - now.x) * (1 - w);
    const y = b * w + g.l * (1 - w);
    L.u.rotation.x = x;
    L.l.rotation.x = y;
    L.u.rotation.z = L.side * (g.s || 0) * (1 - w);
    // Paws lie flat on the floor; in the air they hang, or are held as the pose has them.
    L.p.rotation.x = -(x + y + now.x) + g.p * (1 - w);
  }
  for (const w of p.wings) {
    const f = T.wing;
    // Folded: the arm lies back along the flank and the hand on down behind it. Open: straight out and up.
    to(w.arm.rotation, 'y', w.side * (1.44 - f * 1.2));
    to(w.arm.rotation, 'z', w.side * (0.44 - f * 0.06 + beat - dead * 0.4));
    to(w.arm.rotation, 'x', 0.1 - f * 0.1);
    to(w.hand.rotation, 'z', w.side * (-1.34 + f * 1.5 + beat * 0.7 - dead * 0.1));
    to(w.hand.rotation, 'y', w.side * (0.1 - f * 0.1));
  }
  p.tail.forEach((g, i) => {
    to(g.rotation, 'y', Math.sin(t * 1.2 - i * 0.9) * (0.12 + i * 0.09) * sway);
    to(g.rotation, 'x', [-T.x * 0.6 + (T.y < -18 ? -0.5 : 0), 0, Math.sin(t * 0.9 - 1) * 0.1][i]);
  });
}

/** The obelisk: a point of light far up over the mark, then the whole of it, down. It stands a moment and is gone. */
function placeObelisk(m, p, { windAs, hitAs, wk, sk, t }) {
  const o = p.obelisk;
  const on = (windAs === 'fall' && wk > 0.4) || (hitAs === 'fall' && sk < 0.9);
  o.visible = on;
  if (!on) return;
  const bs = m.baseScale || GREAT_SPHINX_SCALE;
  const k = windAs ? ease3(clamp((wk - 0.4) / 0.3, 0, 1)) : 1;
  const fall = windAs ? clamp((wk - 0.72) / 0.28, 0, 1) ** 2 : 1;
  const sink = hitAs ? clamp((sk - 0.55) / 0.35, 0, 1) : 0;
  o.position.set(0, 5.4 * (1 - fall) - 0.18 - 2.3 * sink * sink, GREAT_SPHINX_SKILLS.obeliskfall.off / bs);
  o.scale.setScalar(0.9 * k);
  o.rotation.set(0, windAs ? t * 1.6 * (1 - fall) : 0, hitAs ? 0.06 : 0);
}

function pose(p, i, m) {
  const { dt, t, st, gait, c, windAs, hitAs, wk, sk, bt, last, enraged, ctx } = i;
  let T;
  let k = Math.min(1, dt * 8);
  if (windAs) T = mix(STAND, POSES[windAs][0], ease3(Math.min(1, wk * 1.6)));
  else if (hitAs) {
    T = mix(POSES[hitAs][0], POSES[hitAs][1], ease3(clamp(sk * (hitAs === 'sweep' ? 2 : 3), 0, 1)));
    k = Math.min(1, dt * 26);
    if (hitAs === 'rush') T.y += Math.sin(clamp(sk * 1.2, 0, 1) * Math.PI) * 12;
    if (hitAs === 'breath') T.hy = Math.sin(sk * 44) * 0.025;
  } else if (st === 'recover' && POSES[last]) T = mix(POSES[last][1], STAND, ease3(clamp((bt - 0.12) / 0.5, 0, 1)));
  else T = st === 'idle' && !gait ? LIE : STAND;
  // She waits lying down, and gets up without hurry.
  p.rest = (p.rest ?? 1) + ((st === 'idle' && !gait ? 1 : 0) - (p.rest ?? 1)) * Math.min(1, dt * 2.6);
  if (!windAs && !hitAs && st !== 'recover') {
    T = mix(STAND, LIE, ease3(p.rest));
    k = Math.min(1, dt * 12);
    // The walk: the hind foot falls where the forefoot was, the shoulders roll, the head stays level.
    const step = (n, ph) => { T[n] = { ...T[n], z: Math.sin(c + ph) * 8.5 * gait, up: Math.max(0, Math.cos(c + ph)) * 6 * gait }; };
    step('fl', 0);
    step('br', 0.6);
    step('fr', Math.PI);
    step('bl', Math.PI + 0.6);
    T.y += Math.sin(c * 2) * 0.5 * gait + Math.sin(t * 1.1) * 0.2;
    T.z += Math.sin(c) * 0.03 * gait;
    T.hy = (ctx.lookSm || 0) * 0.4 + Math.sin(t * 0.4) * 0.05;
    T.nx += Math.sin(t * 0.8) * 0.02;
  }
  const beat = hitAs === 'stomp' ? -Math.sin(clamp(sk * 1.6, 0, 1) * Math.PI) * 0.6 : hitAs === 'rush' ? Math.sin(sk * Math.PI) * 0.4 : Math.sin(t * 1.3) * 0.02;
  lay(p, T, k, { t, beat, sway: windAs === 'rush' ? 2.6 : 1 });
  p.halo.visible = !!enraged && st !== 'dead';
  if (p.halo.visible) p.halo.rotation.z = t * 0.16;
  placeObelisk(m, p, i);
  return { rootY: 0, rootX: 0 };
}

/** She lies down, slowly, crosses her paws, and lowers her head. */
function dead(m, dt, c, { safe, sfx, fl }) {
  const p = m.model.parts;
  const g = m.game;
  const k = c.ease(clamp(c.u / 1.2, 0, 1));
  m.obj.position.set(m.x, m.y, m.z);
  m.obj.rotation.set(0, m.yaw, 0);
  m.model.root.rotation.x = 0;
  m.model.root.position.y = 0;
  p.halo.visible = false;
  p.obelisk.visible = false;
  const T = mix(STAND, LIE, k);
  const bow = c.ease(clamp((c.u - 0.9) / 0.9, 0, 1));
  T.nx += 0.62 * bow;
  T.hx += 0.5 * bow;
  T.z = 0.06 * bow;
  lay(p, T, Math.min(1, dt * 10), { sway: 1 - k, dead: bow });
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.bossFell && c.u > 1.3) {
    fl.bossFell = true;
    safe(() => {
      for (let i = 0; i < 6; i++) g.fx.dust(m.x + Math.sin(i) * 4, m.y, m.z + Math.cos(i) * 4, 4, 2, SUN.sand);
      scatter(g, m.x, m.y + 2, m.z, LIGHT, 34, 6, 0.14, 1.2, 1, 4);
      g.shake(0.4);
      sfx(g, 60, 1, 'triangle', 0.2, -16);
    });
  }
}

const boss = makeAreaBoss({
  type: 'greatsphinx',
  // Level 230: above the Magma Lord (hp 5200, dmg 17) and below the Pit Tyrant.
  def: { name: 'Ankharet, the Great Sphinx', hp: 5500, radius: 2.9, speed: 3.4, dmg: 17, gold: [2150, 2900], aggro: 30, build: buildGreatSphinx },
  fx: {
    spark: [SUN.white, SUN.sun, 0xffffff],
    burst: [SUN.fur, SUN.gold, SUN.sunHi],
    death: [SUN.furDeep, SUN.fur, SUN.gold, SUN.lapis, SUN.sunHi],
    plateY: 12.2,
    deathDur: 3.4,
    rageText: 'She Opens Her Eyes!',
  },
  scale: GREAT_SPHINX_SCALE,
  kit: GREAT_SPHINX,
  ring: GREAT_SPHINX_RING,
  inside: inRiddleTomb,
  cooldown: GREAT_SPHINX_COOLDOWN,
  rage: GREAT_SPHINX_RAGE,
  roles: { pawfall: 'slam', clawrend: 'sweep', pounce: 'rush', obeliskfall: 'fall', sunstamp: 'stomp', sungaze: 'breath' },
  pal: { tele: SUN.sun, glow: LIGHT, debris: STONE, dust: SUN.sand, arc: { color: SUN.gold, hot: SUN.white }, beam: SUN.sun, flare: [0.26, 0.17, 0.035] },
  head: { fwd: 1.7, up: 3.66 },
  body: { pose, dead },
  live(m, { g, enraged, st, headPoint }) {
    // Motes of light drift up round her; thicker when she is hurt.
    const k = GREAT_SPHINX_SCALE;
    for (const { R } of monsterEvents(m, 'mote', enraged ? 20 : 7)) {
      const a = R() * Math.PI * 2;
      const r = (0.8 + R() * 1.2) * k;
      g.fx.emit(m.x + Math.cos(a) * r, m.y + R() * 2.6 * k, m.z + Math.sin(a) * r, 0, 0.6 + R() * 0.8, 0, LIGHT[(R() * 4) | 0], 0.09, 1.1, -0.3);
    }
    if (enraged && st !== 'idle') {
      const at = headPoint(m);
      for (const { R } of monsterEvents(m, 'eye', 12)) g.fx.emit(at.x + (R() - 0.5) * 1.4, at.y, at.z + (R() - 0.5) * 1.4, (R() - 0.5), 1.4 + R(), (R() - 0.5), LIGHT[(R() * 4) | 0], 0.1, 0.5, -0.6);
    }
  },
});

export const { TYPES, DEFS, FX, busy, holdsWarn, think, animate, serverState } = boss;
/** Her paw starts down this long before the blow lands (Monster.animate). */
export const LEAD = 0.14;
export const greatSphinxState = serverState;
const { dead: fallen } = boss;
export { fallen as dead };
