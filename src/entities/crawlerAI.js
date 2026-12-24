import { clamp } from '../engine/voxel.js';
import { TAU, ease3 } from './beastMove.js';
import { CRAWLERS, FACES, buildCrawler, placeFoot } from './crawlerModel.js';
import { scatter, shock } from './impactFx.js';
import { howOf, strokeAt, turning } from './strokes.js';

/**
 * How the many-legged brood of the Loomdeep moves (src/entities/crawlerModel.js). One posture for all of them: a body
 * that rears, crouches, twists and springs; feet that stay where they are put while it does; and whatever else each
 * has to fight with. Their attacks play these parts (src/entities/areaBossAI.js, src/data/grandBosses.js):
 *
 *   slam    reared up on the back legs, then all of it down      sting   the tail drawn up, then over its head
 *   sweep   wound round to one side, then across                 clamp   the arms spread wide, then shut
 *   rush    low, then flat out                                   spin    round and round where it stands
 *   spit    the head thrown back, then forward and open          fan     drawn in on itself, then flung out
 *   breath  as `spit`, but held                                  scream  wings and jaws wide
 *   stomp   up on its toes, then down                            raise   both front legs in the air, and shaking
 *
 * A pose is these numbers, 0 at rest:
 *   y z     the body up, and forward, in design units       p w r   nosed down, turned to its left, rolled
 *   hp      the head bent down                               j       jaws open, 0 to 1
 *   tb tc   the tail's root lifted, and each joint of it curled forward over the back; tw swung to its left
 *   au as   the arms raised, and spread; fe he the elbow and wrist opened out; ac the claws open, 0 to 1
 *   f       the front legs off the floor, 0 to 1; fy fz how high and how far forward they are held
 *   wo wb   wings swept back (0) or spread (1), and how hard they beat
 */
const KEYS = ['y', 'z', 'p', 'w', 'r', 'hp', 'j', 'tb', 'tc', 'tw', 'au', 'as', 'fe', 'he', 'ac', 'f', 'fy', 'fz', 'wo', 'wb'];
const ZERO = Object.fromEntries(KEYS.map((k) => [k, 0]));
const K = (o) => ({ ...ZERO, ...o });

const STAND = K({ wo: 0.45, wb: 0.35 });
const POSES = {
  slam: [K({ y: 5, z: -4, p: -0.62, hp: -0.1, j: 0.8, tb: 0.1, tc: 0.02, au: 1.0, as: 0.35, fe: 0.3, he: -0.3, ac: 1, f: 1, fy: 34, fz: 12, wo: 1, wb: 0.6 }), K({ y: -6, z: 9, p: 0.34, hp: 0.12, j: 0.1, tb: -0.1, tc: 0.06, au: -0.55, as: -0.1, fe: 0.35, he: 0.35, f: 0.8, fy: 3, fz: 15, wo: 0.5, wb: 0.8 })],
  sweep: [K({ y: -1, p: -0.12, w: 0.85, r: 0.12, hp: -0.05, j: 0.4, tw: -0.24, au: 0.25, as: 0.7, fe: 0.4, he: 0.2, ac: 1, f: 0.7, fy: 18, fz: 6, wo: 0.9, wb: 0.4 }), K({ y: -2, z: 5, p: 0.1, w: -0.95, r: -0.14, hp: 0.05, j: 0.7, tw: 0.3, au: -0.1, as: -0.55, fe: 0.5, he: 0.4, f: 0.7, fy: 8, fz: 13, wo: 1, wb: 0.9 })],
  rush: [K({ y: -5, z: -7, p: 0.12, hp: -0.16, j: 0.5, tb: 0.16, tc: -0.04, au: -0.1, as: 0.24, he: 0.2, ac: 0.8, wo: 0.7, wb: 1 }), K({ y: -3, z: 5, p: 0.14, hp: -0.12, j: 1, tb: 0.05, tc: -0.12, au: -0.2, as: 0.1, fe: 0.5, he: 0.3, ac: 1, wo: 0.9, wb: 1.4 })],
  spit: [K({ y: 2, z: -5, p: -0.34, hp: -0.5, j: 0.2, tb: 0.1, tc: 0.05, au: 0.3, as: 0.3, f: 0.35, fy: 12, fz: 0, wo: 0.8, wb: 0.6 }), K({ y: -2, z: 6, p: 0.2, hp: 0.2, j: 1, tb: -0.05, tc: 0.1, au: -0.2, as: 0.4, he: 0.2, wo: 0.9, wb: 0.9 })],
  breath: [K({ y: 1, z: -6, p: -0.3, hp: -0.45, j: 0.5, tb: 0.1, au: 0.35, as: 0.5, ac: 0.6, f: 0.3, fy: 10, fz: 0, wo: 0.9, wb: 0.4 }), K({ y: -3, z: 4, p: 0.08, hp: 0.12, j: 1, tb: -0.04, au: -0.15, as: 0.6, ac: 1, wo: 1, wb: 1 })],
  stomp: [K({ y: 8, z: -1, p: -0.2, hp: 0.1, j: 0.4, tb: 0.2, au: 0.7, as: 0.6, ac: 0.6, f: 1, fy: 26, fz: 4, wo: 1, wb: 0.8 }), K({ y: -7, z: 1, p: 0.06, hp: -0.1, j: 0.8, tb: -0.16, au: -0.6, as: 0.5, he: 0.3, wo: 0.7, wb: 1 })],
  spin: [K({ y: -4, p: 0.04, w: 0.9, r: 0.08, hp: 0.1, tb: -0.1, tc: -0.06, tw: -0.3, au: -0.1, as: 0.4, wo: 0.7, wb: 0.6 }), K({ y: -2, p: 0.04, w: 0, j: 0.8, tb: -0.26, tc: -0.24, tw: 0.24, au: -0.15, as: 1.0, fe: 0.7, he: 0.4, ac: 1, wo: 1, wb: 1.2 })],
  sting: [K({ y: -3, z: -4, p: 0.16, hp: -0.2, j: 0.5, tb: 0.34, tc: -0.15, as: 0.55, ac: 1 }), K({ y: -2, z: 6, p: 0.3, hp: -0.1, j: 1, tb: -0.34, tc: 0.19, as: 0.8, ac: 1 })],
  clamp: [K({ y: 1, z: -4, p: -0.12, j: 0.7, tb: 0.14, au: 0.2, as: 0.85, fe: 0.4, he: 0.1, ac: 1 }), K({ y: -3, z: 9, p: 0.1, j: 0.2, au: -0.12, as: -0.4, fe: 0.5, he: 0.1, ac: -0.15 })],
  fan: [K({ y: -2, z: -3, p: 0.12, hp: 0.26, tb: 0.1, tc: 0.12, au: 0.35, as: -0.45, fe: -0.3, he: -0.3, wo: 0.2, wb: 1 }), K({ y: 3, z: 3, p: -0.16, hp: -0.16, j: 1, tb: -0.1, tc: -0.1, au: 0.1, as: 0.95, fe: 0.8, he: 0.5, ac: 1, wo: 1, wb: 1.3 })],
  scream: [K({ y: -4, z: -3, p: 0.16, hp: 0.3, tb: 0.1, as: -0.2, fe: -0.3, wo: 0.1, wb: 0.1 }), K({ y: 4, z: 1, p: -0.3, hp: -0.36, j: 1, tb: -0.2, tc: 0.06, au: 0.4, as: 0.9, fe: 0.5, ac: 1, f: 0.6, fy: 24, fz: 6, wo: 1, wb: 1.6 })],
  raise: [K({ y: -5, z: 2, p: 0.24, hp: 0.2, tb: 0.1, au: -0.5, wo: 0.6 }), K({ y: 6, z: -2, p: -0.52, hp: -0.1, j: 0.9, tb: 0.05, au: 0.8, as: 0.5, ac: 1, f: 1, fy: 44, fz: 8, wo: 1, wb: 1 })],
};

const lerp = (a, b, k) => a + (b - a) * k;

/** How each part is swung (src/entities/strokes.js), and what of the body leads, follows and comes round last in it. */
const KIND = { slam: 'slam', sweep: 'sweep', rush: 'rush', spit: 'cast', breath: 'cast', stomp: 'stomp', spin: 'whirl', sting: 'lash', clamp: 'rake', fan: 'cast', scream: 'cast', raise: 'raise' };
const PART = { hp: 'head', j: 'head', tb: 'arm', tc: 'blade', tw: 'arm', au: 'arm', as: 'arm', f: 'arm', fy: 'arm', fz: 'arm', fe: 'fore', he: 'fore', ac: 'blade' };
function swung(coil, end, name, s, wind, strike) {
  const share = strokeAt(s, wind, howOf(KIND[name], strike));
  const out = {};
  for (const n of KEYS) {
    const [a, b, c] = share(PART[n] || 'body');
    out[n] = STAND[n] * a + coil[n] * b + end[n] * c;
  }
  // The front legs and the jaws go only as far as they can, however far the weight of it swings on.
  out.f = clamp(out.f, 0, 1);
  out.j = clamp(out.j, 0, 1.1);
  return out;
}

/** How far a leg swings in a stride, in design units, by how long it is. */
const strideOf = (p) => (p.stride ??= p.legs.length ? Math.min(9, 0.3 * Math.max(...p.legs.map((l) => Math.hypot(l.foot[0], l.foot[2] - l.hip[2])))) : 6);

/**
 * Moves every joint for this frame. `at` is where it is in an attack, as src/entities/areaBossAI.js tells it (or as
 * src/entities/silklingAI.js does): `name` the part it plays and `s` seconds from the moment it lands; `own` a boss's own changes to a pose, `{ part: [wind, stroke] }`.
 */
export function crawl(m, p, at, own = {}) {
  const { dt, t, st, wind, hit, windAs, hitAs, sk, last, gait, c, enraged, atk, s, windS, strike } = at;
  const part = (name, i) => (own[name]?.[i] ? { ...POSES[name][i], ...own[name][i] } : POSES[name][i]);
  const as = atk ? windAs || hitAs || last : null;
  // The blow keeps World 1's time (src/entities/strokes.js): what strikes is on its mark as it lands.
  const T = POSES[as] ? swung(part(as, 0), part(as, 1), as, s, windS, strike) : { ...STAND };
  const sp = m.pose || (m.pose = { ...T });
  const lk = Math.min(1, dt * (as ? 12 + 62 * clamp((s + windS) / 0.14, 0, 1) : 8));
  for (const n of KEYS) sp[n] += (T[n] - sp[n]) * lk;

  const u = p.unit;
  const beat = enraged ? 1.35 : 1;
  const breathe = Math.sin(t * 1.7) * 0.35;
  const hover = p.hover ? p.hover + Math.sin(t * 2.1) * 1.3 : 0;
  // A strike shivers through it: jaws, legs held up, a wing.
  const shake = (hitAs === 'raise' || hitAs === 'scream' || hitAs === 'breath') && hit ? Math.sin(t * 46) * 0.05 * (1 - sk) : 0;
  const bob = p.worm ? 0 : Math.abs(Math.sin(c * 2)) * 0.8 * gait;
  p.body.position.set(0, p.baseY + (sp.y + breathe + hover + bob) * u, sp.z * u);
  const spin = as === 'spin' ? turning(s, strike) : 0;
  p.body.rotation.set(sp.p + (p.hover ? gait * 0.16 : 0) + shake, sp.w + spin, sp.r + Math.sin(c) * 0.035 * gait);

  const look = st === 'idle' ? Math.sin(t * 0.7) * 0.3 : (at.ctx?.lookSm || 0) * 0.5;
  if (p.chest) p.chest.rotation.set(sp.p * 0.25 + Math.sin(t * 1.3) * 0.02, -sp.w * 0.2, Math.sin(t * 0.9) * 0.04);
  if (p.head !== p.body) p.head.rotation.set(sp.hp - sp.p * 0.55 + Math.sin(t * 1.9) * 0.02, look - sp.w * 0.25, Math.sin(t * 0.8) * 0.06);
  const chew = st === 'chase' || wind ? Math.max(0, Math.sin(t * 9)) * 0.12 : Math.max(0, Math.sin(t * 2.3)) * 0.06;
  for (const { side, g } of p.jaws) g.rotation.set(0, side * (sp.j * 0.5 + chew), 0);

  for (const { side, g } of p.arms) g.rotation.set(-sp.au + Math.sin(t * 1.5 + side) * 0.04, side * sp.as, 0);
  for (const { side, g } of p.fores) g.rotation.set(sp.fe * 0.5, -side * sp.fe * 0.7, 0);
  for (const { g } of p.hands) g.rotation.set(-sp.he, 0, 0);
  for (const { side, g } of p.claws) g.rotation.set(0, -side * (sp.ac * 0.55 + (st === 'chase' ? Math.max(0, Math.sin(t * 5 + side * 2)) * 0.2 : 0)), 0);

  // The tail, or the rest of a long body: a wave runs back along it as it goes.
  const n = p.tail.length;
  p.tail.forEach((g, i) => {
    if (p.worm) {
      // A grub goes by drawing itself up and letting itself out again.
      const hump = Math.sin(c * 1.6 - i * 0.95) * gait;
      g.rotation.set(-sp.tb * 0.3 + hump * 0.1 + (i ? 0 : -sp.p * 0.8), Math.sin(t * 0.8 - i * 0.7) * 0.07 + sp.tw * 0.8 + (hitAs === 'spin' ? 0.24 : 0), 0);
      g.scale.setScalar(1 + Math.sin(t * 2.2 - i * 0.9) * 0.02 + Math.max(0, hump) * 0.04);
    } else if (p.chain) {
      const wave = Math.sin(c * 0.9 - i * 0.62) * (0.1 + 0.05 * gait) * (0.5 + gait * 0.5) + Math.sin(t * 0.6 - i * 0.5) * 0.045;
      // It rears by bending the front of itself up, so what is behind stays on the floor.
      const lift = i === 0 ? -sp.p * 0.62 : i === 1 ? -sp.p * 0.38 : i === 2 ? sp.y * -0.004 : 0;
      g.rotation.set(lift, wave + (hitAs === 'spin' ? 0.42 : sp.w * -0.12) + sp.tw * 0.1, 0);
    } else g.rotation.set(sp.tb * (i ? 0.25 : 1) + sp.tc * (i ? 1 : 0.4) + Math.sin(t * 1.6 - i * 0.6) * 0.03 + (i ? 0 : -sp.p * 0.7), sp.tw * (1 / n) * 1.6 + Math.sin(t * 1.1 - i * 0.7) * 0.05 + Math.sin(c - i * 0.6) * 0.04 * gait, 0);
  });

  // Wings: a hornet's are a blur, a moth's a slow heavy beat.
  if (p.wings.length) {
    const fast = p.beat > 20;
    const f = fast ? Math.sin(t * p.beat * beat) * 0.34 * (0.6 + sp.wb * 0.5) : Math.sin(t * p.beat * (0.7 + sp.wb * 0.6) * beat) * (0.3 + sp.wb * 0.34);
    const back = (1 - sp.wo) * (fast ? 0.7 : 0.4);
    for (const { side, g } of p.wings) g.rotation.set(0, side * back, side * (f + (fast ? 0.16 : 0.14)));
    for (const { side, g } of p.hinds) g.rotation.set(0, side * back * 0.8, side * ((fast ? -f : Math.sin(t * p.beat * (0.7 + sp.wb * 0.6) * beat - 0.6) * (0.26 + sp.wb * 0.3)) + 0.06));
  }

  legs(p, { t, c, gait, sp, hover, hitAs, sk, spin, shake });
  return { rootY: 0, rootX: 0 };
}

/** Puts every foot down: where it stands, where a stride has carried it, or up in the air with the front of a rearing body. */
function legs(p, { t, c, gait, sp, hover, hitAs, sk, spin, shake }) {
  const A = strideOf(p);
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const slam = hitAs === 'stomp' ? Math.max(0, 1 - sk * 5) : 0;
  for (const l of p.legs) {
    let [x, y, z] = l.foot;
    if (p.hover) {
      // In the air they hang, and trail.
      const drift = Math.sin(t * 2.3 + l.row * 1.3 + l.side) * 0.8;
      x *= 1 - gait * 0.12;
      y += hover + sp.y * 0.8 + drift + sp.f * (l.row === 0 ? sp.fy * 0.3 : 0);
      z += -gait * 5 + drift + sp.z * 0.9 + sp.f * (l.row === 0 ? sp.fz * 0.6 : 0);
      if (spin) [x, z] = [x * cs + z * sn, z * cs - x * sn];
      placeFoot(l, x, y, z);
      continue;
    }
    const k = ((c / TAU + l.phase) % 1 + 1) % 1;
    const down = 0.62;
    const swing = k > down ? (k - down) / (1 - down) : -1;
    const along = swing < 0 ? A * (1 - (2 * k) / down) : -A + 2 * A * ease3(swing);
    z += along * gait;
    y += swing < 0 ? 0 : Math.sin(swing * Math.PI) * A * 0.62 * gait;
    // Feet shuffle round with a spin, each lifted as it is moved.
    if (spin) {
      [x, z] = [x * cs + z * sn, z * cs - x * sn];
      y += Math.max(0, Math.sin(spin * 5 + l.row * 2 + l.side)) * 4 * (1 - sk);
    }
    if (l.row === 0 && sp.f > 0.01) {
      const f = sp.f;
      const wave = shake * 40 * l.side;
      x = lerp(x, l.foot[0] * 0.62 + wave, f);
      y = lerp(y, sp.fy + 0.5, f);
      z = lerp(z, l.foot[2] + sp.fz, f);
    } else if (l.row === 1 && sp.f > 0.8 && sp.fy > 20 && p.legs.length > 6) {
      // The second pair comes off the floor too when it is all the way up.
      const f = (sp.f - 0.8) * 5 * 0.55;
      y = lerp(y, sp.fy * 0.62, f);
      z = lerp(z, l.foot[2] + sp.fz * 0.6, f);
    }
    if (slam) y += slam * 2 * (l.row % 2);
    placeFoot(l, x, Math.max(0, y), z);
  }
}

/** It falls: the legs go, it rolls half over and they draw in, as a dead spider's do. */
export function crawlerDead(m, dt, c, { safe, sfx, bodyPoint, fl }, scale, pal) {
  const p = m.model.parts;
  const o = m.obj;
  const k0 = c.ease(clamp(c.u / 0.5, 0, 1));
  const k1 = c.ease(clamp((c.u - 0.5) / 0.7, 0, 1));
  const k2 = c.ease(clamp((c.u - 1.1) / 0.8, 0, 1));
  const g = m.game;
  const u = p.unit;
  const side = c.side || 1;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  m.model.root.position.y = 0;
  m.model.root.rotation.x = 0;
  const hover = p.hover * (1 - k1);
  const flat = p.legs.length ? 0.56 : 0.1;
  p.body.position.set(0, p.baseY * (1 - flat * k1) + (hover + 5 * k0 * (1 - k1)) * u, 0);
  p.body.rotation.set(-0.36 * k0 * (1 - k1) + 0.05 * k1, 0, side * (p.chain ? 0.2 : 0.42) * k2);
  if (p.chest) p.chest.rotation.set(1.0 * k1, 0, side * 0.2 * k1);
  if (p.head !== p.body) p.head.rotation.set(-0.4 * k0 * (1 - k1) + 0.34 * k1, side * 0.3 * k1, 0);
  for (const j of p.jaws) j.g.rotation.set(0, j.side * 0.5 * (1 - k2), 0);
  for (const a of p.arms) a.g.rotation.set(-0.7 * k0 * (1 - k1) + 0.4 * k1, a.side * (0.5 * k0 - 0.2 * k1), 0);
  for (const a of p.wings) a.g.rotation.set(0, a.side * 0.6 * k1, -a.side * 0.34 * k1);
  for (const a of p.hinds) a.g.rotation.set(0, a.side * 0.5 * k1, -a.side * 0.26 * k1);
  p.tail.forEach((s, i) => s.rotation.set(p.chain || p.worm ? 0.02 * k1 : (i ? -0.16 : 0.3) * k1, p.chain ? side * 0.16 * k1 : side * 0.05 * k1, 0));
  // A tail carried over the back goes over on its side.
  if (p.tail.length && !p.chain && !p.worm) p.tail[0].rotation.z = side * (p.tail.length > 4 ? 1.3 : 0.1) * k2;
  for (const l of p.legs) {
    const draw = k2 * 0.62;
    const kick = Math.sin(c.u * 26 + l.row * 2) * 2.4 * k0 * (1 - k2);
    placeFoot(l, l.foot[0] * (1 - draw) + kick, (p.hover ? l.foot[1] + hover - l.foot[1] * k1 * 0.8 : 0) + Math.abs(kick) + (p.chain ? 3 : 9) * k2, l.foot[2] * (1 - draw * (p.chain ? 0 : 1)));
  }
  m.model.mat.emissive.setRGB(0, 0, 0);
  if (!fl.bossKnees && c.u > 0.5) {
    fl.bossKnees = true;
    safe(() => { g.fx.dust(m.x, m.y, m.z, 10, 2.6, pal.dust); sfx(g, 90, 0.4, 'sawtooth', 0.14, -50); g.shake(0.3); });
  }
  if (!fl.bossFell && c.u > 1.15) {
    fl.bossFell = true;
    safe(() => {
      const at = bodyPoint(m, 0.2 * scale, 0);
      shock(g, at.x, m.y + 0.05, at.z, pal.tele, 5);
      scatter(g, at.x, m.y + 0.5, at.z, [...pal.debris.slice(0, 2), pal.glow[0], 0xffffff], 34, 6, 0.14, 1.0, 9, 4);
      g.shake(0.7);
      g.punch?.(0.3);
      sfx(g, 40, 0.9, 'square', 0.2, -12);
    });
  }
}

export { CRAWLERS, FACES, buildCrawler };
