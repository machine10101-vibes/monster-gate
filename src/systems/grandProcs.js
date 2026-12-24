import { HOUSE } from '../entities/grandHouse.js';
import { PROPS } from '../entities/grandProps.js';
import { lightningArc, zapBurst } from './skillfx.js';

/**
 * The rare effects of what the twenty bosses of Castle Hollowmere and the Loomdeep leave behind (src/data/rareProcs.js has
 * their names and what they say they do). Each is a small piece of its boss's own fight, in the colours of its house, and
 * most bring up something solid (src/entities/grandProps.js). No dice: the same blow looks the same on every screen.
 */
const TAU = Math.PI * 2;
/** n of them round the foe: fn(angle, i, cos, sin). */
const round = (n, fn, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; fn(a, i, Math.cos(a), Math.sin(a)); } };

/** kit: { near, bonusHit, mend } from rareProcs.js. */
export function grandProcs({ near, bonusHit, mend }) {
  const dot = (dmg, k) => Math.max(1, dmg * k);
  /** Every other foe within r feels `share` of the blow, and whatever `also` does to it. */
  const splash = (game, m, r, dmg, share, also) => { for (const o of near(game, m, r)) { also?.(o); if (share) bonusHit(game, o, dmg * share); } };
  /** The flash in a house's own light, and a ring along the floor. */
  const burst = (game, H, x, y, z, reach = 2) => {
    const v = game.vfx, [deep, mid, hot, white] = H.glow, gy = game.world.heightAt(x, z);
    v.glow(x, y, z, white, 1.4, 0.16, { grow: 0.5 });
    v.glow(x, y, z, mid, reach * 1.1, 0.34, { grow: 0.5, gain: 0.7 });
    v.ring(x, gy + 0.12, z, { color: hot, r0: 0.3, r1: reach, life: 0.4, thick: 0.14, fill: 0.1 });
    v.ring(x, gy + 0.14, z, { color: deep, r0: 0.2, r1: reach * 0.7, life: 0.5, thick: 0.1, delay: 0.06 });
    return { v, gy, deep, mid, hot, white };
  };
  const up = (v, name, x, y, z, o) => v.rise(name, PROPS[name], x, y, z, o);

  return {
    // The ground opens like a grave, and cold hands come up out of it.
    gravewright(game, m, dmg, x, y, z) {
      const { v, gy, hot, white } = burst(game, HOUSE.gravewright, x, y, z, 2.1);
      v.scorch(x, z, 1.7, 0x120c08, 0.6, 3);
      up(v, 'headstone', x, gy, z - 1.5, { size: 0.9, life: 1.3, tilt: 0.12 });
      round(7, (a, i, c, s) => up(v, 'bonehand', x + c * 1.15, gy, z + s * 1.15, { size: 0.62 + (i % 3) * 0.12, life: 1.1, delay: i * 0.04, yaw: a, tilt: 0.3, lean: a + Math.PI / 2 }), 0.4);
      v.debris(x, gy + 0.2, z, { color: [0x524028, 0x3a2c1c, 0x6c5638], count: 12, speed: 3, up: 5, size: [0.07, 0.16], life: 1.4, bounce: 0.15 });
      round(6, (a, i, c, s) => v.spark(x + c * 1.4, gy + 0.2, z + s * 1.4, -c, 3 + (i % 3), -s, i % 2 ? hot : white, 0.14, 0.9, -1, 0.8));
      game.audio?.tone?.(62, 0.7, 'square', 0.06, -22);
      m.afflict('slow', 4, 0.45);
    },
    // Hounds made of dark run in from every side and pull the foe down.
    grimmaul(game, m, dmg, x, y, z) {
      const { v, gy, hot } = burst(game, HOUSE.grimmaul, x, y, z, 2.4);
      round(5, (a, i, c, s) => up(v, 'hound', x + c * 4.4, gy, z + s * 4.4, { size: 0.95, life: 0.5, delay: i * 0.05, yaw: Math.atan2(-c, -s), vel: [-c * 8, 0.6, -s * 8], flap: 2.4 }), 0.5);
      for (let i = 0; i < 3; i++) v.ring(x, y, z, { axis: 'cam', color: i ? 0x1c1614 : hot, r0: 0.3, r1: 1.7 - i * 0.3, life: 0.3, thick: 0.13, delay: 0.3 + i * 0.05 });
      v.plume(x, gy + 0.1, z, { color: [0x1c1614, 0x2c2320, 0x6a5a48], count: 7, spread: 1.8, out: 1.4, up: 0.8, size: 0.6, life: 1.1, ring: true });
      game.audio?.tone?.(210, 0.6, 'sawtooth', 0.05, -130);
      m.afflict('poison', 5, dot(dmg, 0.15));
      splash(game, m, 3.4, dmg, 0.35);
    },
    // A great axe falls out of nowhere.
    headsman(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot } = burst(game, HOUSE.headsman, x, y, z, 2.6);
      up(v, 'axefall', x, gy + 4.6, z, { size: 1.15, life: 0.24, vel: [0, -19, 0] });
      up(v, 'axefall', x, gy - 0.25, z, { size: 1.15, life: 1.05, delay: 0.23, deep: 0, tilt: 0.12 });
      v.streak({ x, y: gy + 5.4, z }, { x, y: gy + 0.2, z }, { color: hot, width: 0.5, life: 0.3 });
      v.ring(x, gy + 0.16, z, { color: mid, r0: 0.4, r1: 3.2, life: 0.4, thick: 0.18, delay: 0.2 });
      v.debris(x, gy + 0.2, z, { color: [0x5e606c, 0x44464f, 0x840c1a], count: 14, speed: 5, up: 5, size: [0.07, 0.18], life: 1.3, bounce: 0.25 });
      v.sparks(x, y - 0.4, z, [hot, 0xffffff, mid], 14, 6, 0.08, 0.5, 11);
      game.audio?.tone?.(70, 0.5, 'square', 0.09, -30);
      m.afflict('stun', 0.6, 0);
    },
    // A horseman of soul fire rides through the foe and on.
    sercorvin(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.sercorvin, x, y, z, 2.4);
      const p = game.player?.pos, dx = x - (p?.x ?? x), dz = z - (p?.z ?? z - 1), d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
      up(v, 'rider', x - ux * 5, gy, z - uz * 5, { size: 1.05, life: 0.62, yaw: Math.atan2(ux, uz), vel: [ux * 16, 0, uz * 16], flap: 1.6 });
      for (let i = 0; i < 9; i++) {
        const k = -4 + i, wx = x + ux * k, wz = z + uz * k;
        v.prism(wx, game.world.heightAt(wx, wz), wz, { w: 0.26, h: 0.9 + (i % 3) * 0.3, segs: 4, color: mid, core: white, rise: 0.06, hold: 0.1, fall: 0.4, taper: 0.2, alpha: 0.55, delay: 0.04 + i * 0.045 });
        v.spark(wx, gy + 0.3, wz, uz * (i % 2 ? 2 : -2), 2.4, ux * (i % 2 ? -2 : 2), i % 2 ? hot : white, 0.13, 0.6, 3, 0.8);
      }
      game.audio?.tone?.(150, 0.6, 'sawtooth', 0.06, -60);
      m.afflict('stun', 0.6, 0);
      splash(game, m, 3.6, dmg, 0.45);
    },
    // Red rises out of the foe and comes to the hunter.
    countess(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.countess, x, y, z, 2.6), p = game.player?.pos;
      round(6, (a, i, c, s) => up(v, 'bloodspike', x + c * 1.3, gy, z + s * 1.3, { size: 0.5 + (i % 2) * 0.16, life: 0.9, delay: i * 0.03, tilt: 0.36, lean: a + Math.PI / 2 }));
      v.prism(x, gy, z, { w: 0.7, h: 3, segs: 5, color: mid, core: hot, rise: 0.08, hold: 0.16, fall: 0.4, taper: 0.4, alpha: 0.55 });
      if (p) for (let i = 0; i < 5; i++) {
        const bow = (i - 2) * 0.22, at = (k) => { const w = Math.sin(k * Math.PI); return { x: x + (p.x - x) * k - (z - p.z) * bow * w, y: y + 0.2 + ((p.y ?? gy) + 1.1 - y - 0.2) * k + w * (0.7 + (i % 3) * 0.3), z: z + (p.z - z) * k + (x - p.x) * bow * w }; };
        for (let k = 0; k < 8; k++) v.streak(at(k / 8), at((k + 1) / 8), { color: (i + k) % 3 ? mid : hot, width: 0.13, life: 0.3 + k * 0.045 });
      }
      if (p) v.glow(p.x, (p.y ?? gy) + 1.1, p.z, hot, 1.8, 0.4, { grow: 0.6 });
      v.sparks(x, y, z, [white, hot, mid], 12, 4, 0.1, 0.6, 11);
      game.audio?.tone?.(120, 0.5, 'sine', 0.07, -50);
      splash(game, m, 3.2, dmg, 0.32);
      mend(game, 0.05);
    },
    // The rain comes in, and turns to stone as it lands.
    vorgrath(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.vorgrath, x, y, z, 2.8);
      round(9, (a, i, c, s) => {
        const r = 0.5 + (i % 3) * 0.9, wx = x + c * r, wz = z + s * r;
        v.streak({ x: wx, y: gy + 5.5, z: wz }, { x: wx, y: gy + 0.2, z: wz }, { color: i % 2 ? hot : mid, width: 0.08, life: 0.2 + i * 0.02 });
        up(v, 'slab', wx, gy + 5, wz, { size: 0.42, life: 0.3, delay: i * 0.035, yaw: a, vel: [0, -17, 0], spin: 5 });
        up(v, 'slab', wx, gy, wz, { size: 0.46, life: 0.9, delay: 0.29 + i * 0.035, yaw: a, deep: 0.4, tilt: 0.2, lean: a });
      });
      v.debris(x, gy + 0.4, z, { color: [0x5e606c, 0x7c7e8c, 0x9c9eac], count: 12, speed: 4, up: 4, size: [0.06, 0.16], life: 1.3, bounce: 0.3 });
      v.sparks(x, y, z, [white, hot, mid], 12, 4, 0.08, 0.6, 10);
      game.audio?.tone?.(58, 0.7, 'square', 0.07, -20);
      m.afflict('stun', 0.8, 0);
      splash(game, m, 3.4, dmg, 0.25, (o) => o.afflict('slow', 3, 0.55));
    },
    // A green flask breaks at the foe's feet.
    doctorthorne(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.doctorthorne, x, y, z, 3), p = game.player?.pos;
      const dx = (p?.x ?? x) - x, dz = (p?.z ?? z + 2) - z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, 3);
      up(v, 'flask', x + (dx / d) * r, gy + 2.2, z + (dz / d) * r, { size: 0.55, life: 0.24, vel: [(-dx / d) * r * 4, -8, (-dz / d) * r * 4], spin: 18 });
      v.plume(x, gy + 0.2, z, { color: [0x6a9a20, 0x9ad83a, 0x3a5a10], count: 12, spread: 1.6, out: 1.6, up: 1, size: 0.95, grow: 2.4, life: 1.7, alpha: 0.5, stagger: 0.3 });
      v.debris(x, gy + 0.2, z, { color: [0xd4f0c0, hot, white], count: 10, speed: 4, up: 4, size: [0.04, 0.1], life: 1, bounce: 0.35 });
      round(8, (a, i, c, s) => v.spark(x + c * 0.4, gy + 0.2, z + s * 0.4, c * 2.6, 3 + (i % 3), s * 2.6, i % 2 ? hot : mid, 0.16, 0.8, 5, 0.9));
      v.scorch(x, z, 1.8, 0x1a2a08, 0.45, 3.4);
      game.audio?.tone?.(900, 0.14, 'triangle', 0.05, -600);
      m.afflict('poison', 8, dot(dmg, 0.16));
      splash(game, m, 3.4, dmg, 0.2, (o) => o.afflict('poison', 7, dot(dmg, 0.12)));
    },
    // Lightning comes down looking for the rod.
    patchwork(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.patchwork, x, y, z, 2.4);
      up(v, 'rod', x, gy, z - 0.7, { size: 0.86, life: 1, deep: 1 });
      for (let i = 0; i < 3; i++) v.bolt({ x: x + (i - 1) * 1.1, y: gy + 9, z: z - (i % 2) }, { x, y: gy + 2.6, z: z - 0.7 }, { seg: 10, width: i ? 0.1 : 0.2, jag: 0.5, life: 0.2 + i * 0.06, branches: 3, color: i ? hot : white });
      zapBurst(game, x, y, z, 1.3);
      v.scorch(x, z, 1.4, 0x0a0e1a, 0.55, 3);
      game.audio?.tone?.(640, 0.4, 'sawtooth', 0.06, -500);
      m.afflict('stun', 0.7, 0);
      let from = { x, y, z };
      for (const o of near(game, m, 6.5).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, 3)) {
        const to = { x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z };
        lightningArc(game, from, to);
        v.glow(to.x, to.y, to.z, mid, 1.5, 0.24);
        o.afflict('stun', 0.4, 0);
        bonusHit(game, o, dmg * 0.4);
        from = to;
      }
    },
    // The lake rises round the foe with a white hand in it.
    evaine(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.evaine, x, y, z, 3.2);
      for (let i = 0; i < 3; i++) v.ring(x, gy + 0.16 + i * 0.02, z, { color: i === 1 ? white : mid, r0: 3.4 - i * 0.5, r1: 0.5, life: 0.6, thick: 0.16, delay: i * 0.1, fill: i ? 0 : 0.16 });
      round(6, (a, i, c, s) => up(v, 'drownedhand', x + c * 1.2, gy, z + s * 1.2, { size: i ? 0.55 : 1.1, life: 1.2, delay: i * 0.05, yaw: a, tilt: 0.34, lean: a + Math.PI / 2 }));
      v.prism(x, gy, z, { w: 1, h: 2.8, segs: 6, color: mid, core: hot, rise: 0.1, hold: 0.2, fall: 0.5, taper: 0.5, alpha: 0.45 });
      round(16, (a, i, c, s) => v.spark(x + c * 2.8, gy + 0.3 + (i % 3) * 0.4, z + s * 2.8, -c * 5 - s * 3, 1.6, -s * 5 + c * 3, i % 2 ? hot : white, 0.15, 0.55, 4, 0.9));
      game.audio?.tone?.(96, 0.7, 'triangle', 0.07, -34);
      m.afflict('slow', 4.5, 0.4);
      splash(game, m, 3.4, dmg, 0.25, (o) => o.afflict('slow', 3.5, 0.45));
    },
    // A black sun rises over the foe, and sets on it.
    sunlessduke(game, m, dmg, x, y, z) {
      const { v, gy, deep, mid, hot, white } = burst(game, HOUSE.sunlessduke, x, y, z, 3.6), p = game.player?.pos, yaw = p ? Math.atan2(p.x - x, p.z - z) : 0;
      up(v, 'nightsun', x, gy + 1.6, z, { size: 1.35, life: 0.55, yaw, vel: [0, 3.2, 0] });
      up(v, 'nightsun', x, gy + 3.2, z, { size: 1.35, life: 0.36, delay: 0.5, yaw, vel: [0, -10, 0] });
      v.prism(x, gy, z, { w: 1.5, h: 6, segs: 8, color: deep, core: 0x09070d, rise: 0.08, hold: 0.42, fall: 0.4, taper: 0.1, alpha: 0.5 });
      round(12, (a, i, c, s) => {
        v.prism(x + c * 2.2, gy, z + s * 2.2, { w: 0.2, h: 1.3 + (i % 3) * 0.4, segs: 3, color: mid, core: white, rise: 0.06, hold: 0.14, fall: 0.35, taper: 0.1, tilt: 0.3, alpha: 0.8, delay: 0.5 + i * 0.016 });
        v.spark(x, y + 1.6, z, c * 5, 2 + (i % 3), s * 5, i % 3 ? hot : white, 0.16, 0.8, 5, 0.9);
      });
      round(5, (a, i, c, s) => up(v, 'bat', x + c * 0.6, y + 0.6, z + s * 0.6, { size: 0.4, life: 0.8, delay: 0.5 + i * 0.03, yaw: Math.atan2(c, s), vel: [c * 6, 2.4, s * 6], flap: 8 }));
      v.ring(x, gy + 0.18, z, { color: hot, r0: 0.4, r1: 4.2, life: 0.5, thick: 0.2, delay: 0.55, fill: 0.12 });
      v.scorch(x, z, 2, 0x0a0608, 0.55, 3.4);
      game.audio?.tone?.(74, 1, 'sawtooth', 0.09, -30);
      m.afflict('stun', 0.8, 0);
      splash(game, m, 4.2, dmg, 0.4, (o) => { o.afflict('burn', 4, dot(dmg, 0.12)); o.afflict('slow', 3, 0.5); });
      mend(game, 0.05);
    },
    // Amber wells up round the foe, and sets.
    khezzik(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.khezzik, x, y, z, 2.2);
      round(6, (a, i, c, s) => up(v, 'amber', x + c * 0.95, gy, z + s * 0.95, { size: 0.72 + (i % 3) * 0.2, life: 1.3, delay: i * 0.035, yaw: a, tilt: 0.26, lean: a - Math.PI / 2 }));
      v.prism(x, gy, z, { w: 1.1, h: 2.3, segs: 6, color: mid, core: hot, rise: 0.12, hold: 0.6, fall: 0.3, taper: 0.55, alpha: 0.4 });
      round(8, (a, i, c, s) => v.spark(x + c * 1.2, gy + 0.2, z + s * 1.2, 0, 1.4 + (i % 3) * 0.6, 0, i % 2 ? hot : white, 0.13, 1, -0.4, 0.4));
      game.audio?.tone?.(400, 0.4, 'triangle', 0.06, -210);
      m.afflict('stun', 1, 0);
      m.afflict('poison', 4, dot(dmg, 0.13));
    },
    // Two pale sickles close through the foe, in a fall of petals.
    siccara(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.siccara, x, y, z, 2), p = game.player?.pos;
      const dx = x - (p?.x ?? x), dz = z - (p?.z ?? z - 1), d = Math.hypot(dx, dz) || 1, sx = -dz / d, sz = dx / d;
      for (const k of [-1, 1]) {
        up(v, 'blade', x + sx * k * 2.8, y - 0.1, z + sz * k * 2.8, { size: 1.5, life: 0.34, yaw: Math.atan2(-sx * k, -sz * k), vel: [-sx * k * 17, 0, -sz * k * 17] });
        v.streak({ x: x + sx * k * 2.6, y: y + 0.5, z: z + sz * k * 2.6 }, { x: x - sx * k * 2, y: y - 0.5, z: z - sz * k * 2 }, { color: k > 0 ? hot : white, width: 0.18, life: 0.34 });
      }
      round(12, (a, i, c, s) => up(v, 'petal', x + c * (0.4 + (i % 4) * 0.5), y + 1.8 + (i % 3) * 0.3, z + s * (0.4 + (i % 4) * 0.5), { size: 0.2, life: 1.2, delay: 0.1 + i * 0.03, yaw: a, tilt: a, vel: [c * 0.7, -1.2, s * 0.7], spin: 3 }));
      v.sparks(x, y, z, [white, hot, mid], 10, 4, 0.08, 0.5, 6);
      game.audio?.tone?.(760, 0.2, 'triangle', 0.05, -420);
      m.afflict('poison', 6, dot(dmg, 0.18));
    },
    // Violet caps burst up round the foe, and puff.
    brannoch(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.brannoch, x, y, z, 3);
      round(8, (a, i, c, s) => {
        const r = 0.9 + (i % 3) * 0.6;
        up(v, 'toadstool', x + c * r, gy, z + s * r, { size: 0.5 + (i % 3) * 0.14, life: 1.4, delay: i * 0.04, yaw: a, tilt: 0.14, lean: a });
        v.puff(x + c * r, gy + 0.8, z + s * r, c * 0.6, 0.7, s * 0.6, i % 2 ? mid : 0x5a2a6a, 0.6, 1.6, { grow: 2.4, alpha: 0.42 });
      });
      round(10, (a, i, c, s) => v.spark(x + c * 0.8, gy + 0.8, z + s * 0.8, c * 1.2, 1.2 + (i % 3) * 0.5, s * 1.2, i % 2 ? hot : white, 0.1, 1.4, -0.3, 0.5));
      game.audio?.tone?.(170, 0.4, 'sine', 0.06, 60);
      m.afflict('poison', 5, dot(dmg, 0.13));
      m.afflict('slow', 3, 0.55);
      splash(game, m, 3.4, dmg, 0.25, (o) => { o.afflict('poison', 5, dot(dmg, 0.1)); o.afflict('slow', 3, 0.55); });
    },
    // The hive comes out to see who did that.
    quillmarrow(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot } = burst(game, HOUSE.quillmarrow, x, y, z, 2.8);
      up(v, 'comb', x, gy, z, { size: 0.9, life: 1.3 });
      round(16, (a, i, c, s) => {
        const sp = 3 + (i % 4), r = 0.5 + (i % 3) * 0.4;
        up(v, 'bee', x + c * r, y - 0.2 + (i % 5) * 0.3, z + s * r, { size: 0.42, life: 1.1, delay: i * 0.025, yaw: Math.atan2(-s, c), vel: [-s * sp + c, 0.4, c * sp + s], flap: 14 });
      });
      v.ring(x, y, z, { axis: 'cam', color: mid, r0: 0.3, r1: 1.7, life: 0.4, thick: 0.1 });
      v.sparks(x, y, z, [hot, mid, 0xfff0b0], 10, 3, 0.09, 0.7, 9);
      game.audio?.tone?.(228, 0.7, 'sawtooth', 0.04, 20);
      m.afflict('poison', 5, dot(dmg, 0.14));
      splash(game, m, 3.6, dmg, 0.28, (o) => { up(v, 'bee', o.x, o.y + 1, o.z, { size: 0.4, life: 0.7, vel: [0, 0.6, 0], spin: 9, flap: 14 }); o.afflict('poison', 5, dot(dmg, 0.11)); });
    },
    // Three green stings come down on the foe at once.
    vesskir(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.vesskir, x, y, z, 2.2);
      round(3, (a, i, c, s) => {
        const from = { x: x + c * 2.4, y: y + 3.6, z: z + s * 2.4 };
        up(v, 'thorn', from.x, from.y, from.z, { size: 0.6, life: 0.2, delay: i * 0.03, yaw: Math.atan2(-c, -s), tilt: 2.5, vel: [-c * 11, -17, -s * 11] });
        v.streak(from, { x, y, z }, { color: i ? hot : white, width: 0.13, life: 0.3 });
        v.ring(x + c * 0.4, y + (i - 1) * 0.4, z + s * 0.4, { axis: 'cam', color: mid, r0: 0.08, r1: 0.8, life: 0.3, thick: 0.16, delay: 0.14 + i * 0.04 });
      }, 0.6);
      v.plume(x, y, z, { color: [0x86aa14, 0xc0e83a, 0x4a6a08], count: 5, spread: 0.4, out: 0.7, up: 0.6, size: 0.45, life: 1.1, alpha: 0.42 });
      v.sparks(x, y, z, [white, hot, mid], 14, 5, 0.09, 0.6, 10);
      game.audio?.tone?.(980, 0.16, 'sawtooth', 0.05, -700);
      m.afflict('poison', 9, dot(dmg, 0.17));
    },
    // A pale moon comes down on the foe, and bursts into dust.
    lumivane(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.lumivane, x, y, z, 3.2);
      up(v, 'moon', x, gy + 5.4, z, { size: 1.05, life: 0.42, vel: [0, -11.5, 0], spin: 2 });
      v.streak({ x, y: gy + 6.4, z }, { x, y: gy + 0.8, z }, { color: hot, width: 0.9, life: 0.4 });
      v.debris(x, gy + 1, z, { color: [white, hot, mid], count: 16, speed: 5, up: 4, size: [0.05, 0.14], life: 1.4, bounce: 0.2 });
      round(14, (a, i, c, s) => v.spark(x + c * 0.5, gy + 0.7, z + s * 0.5, c * 3.4, 1.4 + (i % 3) * 0.7, s * 3.4, i % 2 ? hot : white, 0.13, 1.4, 1.2, 0.7));
      v.ring(x, gy + 0.18, z, { color: white, r0: 0.4, r1: 3.6, life: 0.6, thick: 0.12, delay: 0.38 });
      v.plume(x, gy + 0.2, z, { color: [0xc8d8ff, 0x9ab0e8], count: 6, spread: 1.6, out: 1.8, up: 0.4, size: 0.7, life: 1.5, alpha: 0.36, ring: true });
      game.audio?.tone?.(520, 0.8, 'sine', 0.06, -300);
      m.afflict('stun', 0.6, 0);
      splash(game, m, 3.6, dmg, 0.28, (o) => o.afflict('slow', 3, 0.5));
    },
    // A mouth full of new teeth opens under the foe, and screams.
    omm(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.omm, x, y, z, 2.8);
      v.scorch(x, z, 1.5, 0x4a0c18, 0.75, 2.4);
      for (const [n, r, s0] of [[9, 1.35, 0.62], [6, 0.85, 0.44]]) round(n, (a, i, c, s) => up(v, 'milkfang', x + c * r, gy, z + s * r, { size: s0 + (i % 2) * 0.12, life: 1.1, delay: i * 0.012, yaw: Math.atan2(-c, -s), tilt: 0.34, lean: Math.atan2(-c, -s) }), n);
      for (let i = 0; i < 4; i++) v.ring(x, y + 0.2, z, { axis: 'cam', color: i % 2 ? white : hot, r0: 0.2, r1: 1.2 + i * 0.7, life: 0.4, thick: 0.08, delay: i * 0.07 });
      v.sparks(x, gy + 0.5, z, [hot, mid, white], 14, 5, 0.1, 0.7, 11);
      game.audio?.tone?.(880, 0.7, 'sawtooth', 0.05, 320);
      m.afflict('stun', 0.9, 0);
      for (const o of near(game, m, 3.6)) {
        const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1;
        game.strikeMonster(o, Math.max(1, Math.round(dmg * 0.25)), dx / d, dz / d, 9, false, 'spell');
      }
    },
    // A centipede bursts out of the floor and runs a ring round the foe.
    skolath(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot } = burst(game, HOUSE.skolath, x, y, z, 3);
      round(11, (a, i, c, s) => {
        up(v, 'coil', x + c * 2, gy, z + s * 2, { size: 0.72 - i * 0.02, life: 0.75, delay: i * 0.05, yaw: -a + Math.PI / 2, deep: 1.4 });
        v.debris(x + c * 2, gy + 0.1, z + s * 2, { color: [0x6c5638, 0x3a2c1c, 0xb8501c], count: 2, speed: 2, up: 3.4, size: [0.05, 0.12], life: 1, bounce: 0.15 });
        v.spark(x + c * 2, gy + 0.6, z + s * 2, -s * 3, 2.4, c * 3, i % 2 ? mid : hot, 0.13, 0.6, 6, 0.8);
      });
      v.ring(x, gy + 0.18, z, { color: 0xe08a30, r0: 1.4, r1: 2.8, life: 0.6, thick: 0.18 });
      game.audio?.tone?.(140, 0.7, 'square', 0.05, 60);
      m.afflict('poison', 4, dot(dmg, 0.13));
      splash(game, m, 3.6, dmg, 0.32, (o) => o.afflict('poison', 5, dot(dmg, 0.11)));
    },
    // Silk whips round the foe, and pulls tight.
    oletha(game, m, dmg, x, y, z) {
      const { v, gy, mid, hot, white } = burst(game, HOUSE.oletha, x, y, z, 2.6);
      up(v, 'silkspire', x, gy, z, { size: 1.15, life: 1.4 });
      for (let i = 0; i < 5; i++) v.ring(x, gy + 0.3 + i * 0.42, z, { color: i % 2 ? hot : white, r0: 1.9, r1: 0.45, life: 0.42, thick: 0.1, delay: i * 0.05 });
      let from = null;
      round(20, (a, i) => {
        const r = 1.5 - i * 0.045, to = { x: x + Math.cos(a * 4) * r, y: gy + 0.2 + i * 0.11, z: z + Math.sin(a * 4) * r };
        if (from) v.streak(from, to, { color: i % 3 ? white : mid, width: 0.07, life: 0.5 + i * 0.02 });
        from = to;
      });
      round(5, (a, i, c, s) => up(v, 'needle', x + c * 2.6, y + 0.2, z + s * 2.6, { size: 0.7, life: 0.26, delay: i * 0.03, yaw: Math.atan2(-c, -s), vel: [-c * 11, 0, -s * 11] }));
      game.audio?.tone?.(1200, 0.24, 'triangle', 0.04, -900);
      m.afflict('stun', 1.4, 0);
      splash(game, m, 3.4, dmg, 0.2, (o) => { v.streak({ x, y, z }, { x: o.x, y: o.y + 0.8, z: o.z }, { color: white, width: 0.07, life: 0.6 }); o.afflict('slow', 3.5, 0.45); });
    },
    // Eight silver legs come down round the foe, and join it to everything close.
    ysmera(game, m, dmg, x, y, z) {
      const { v, gy, deep, mid, hot, white } = burst(game, HOUSE.ysmera, x, y, z, 3.8);
      round(8, (a, i, c, s) => {
        up(v, 'silverleg', x + c * 2.3, gy + 4, z + s * 2.3, { size: 1.35, life: 0.2, delay: i * 0.03, yaw: Math.PI - a, vel: [0, -20, 0] });
        up(v, 'silverleg', x + c * 2.3, gy, z + s * 2.3, { size: 1.35, life: 1.05, delay: 0.19 + i * 0.03, yaw: Math.PI - a, deep: 0 });
        v.ring(x + c * 2.3, gy + 0.14, z + s * 2.3, { color: hot, r0: 0.1, r1: 0.7, life: 0.35, thick: 0.16, delay: 0.19 + i * 0.03 });
      }, 0.39);
      // The web between them: spokes, and three rounds of thread.
      const at = (r, a) => ({ x: x + Math.cos(a) * r, y: gy + 0.18, z: z + Math.sin(a) * r });
      round(8, (a, i) => {
        v.streak(at(0.2, a), at(3.4, a), { color: i % 2 ? hot : mid, width: 0.06, life: 0.8 });
        for (const r of [1, 1.9, 2.8]) v.streak(at(r, a), at(r, a + TAU / 8), { color: white, width: 0.055, life: 0.9 });
      }, 0.39);
      v.prism(x, gy, z, { w: 0.5, h: 5, segs: 6, color: deep, core: white, rise: 0.06, hold: 0.24, fall: 0.4, taper: 0.2, alpha: 0.6 });
      round(12, (a, i, c, s) => v.spark(x, y + 0.6, z, c * 4, 3 + (i % 3), s * 4, i % 2 ? hot : white, 0.13, 0.9, 4, 0.8));
      game.audio?.tone?.(300, 1, 'triangle', 0.08, 240);
      m.afflict('stun', 0.9, 0);
      splash(game, m, 6, dmg, 0.5, (o) => {
        const to = { x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z };
        v.streak({ x, y, z }, to, { color: white, width: 0.12, life: 0.8 });
        v.glow(to.x, to.y, to.z, mid, 1.4, 0.4);
        o.afflict('slow', 3.5, 0.45);
      });
      mend(game, 0.05);
    },
  };
}
