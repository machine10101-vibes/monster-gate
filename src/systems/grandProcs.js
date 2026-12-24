import { fireExplosion, holyBurst, voidBurst } from './skillfx.js';

/**
 * What the gear of the two grand instances calls down on a hit (src/data/grandGear.js): one for each of the twenty bosses,
 * drawn from what that boss does itself (src/data/grandBosses.js). src/systems/rareProcs.js adds these to its own and
 * hands over the helpers they share. (x, y, z) is the struck monster's chest.
 */
const TAU = Math.PI * 2;
/** `n` places round a spot, `r` out: fn(x, z, angle, i). */
const round = (n, x, z, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; fn(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i); } };
/** Sparks thrown out in a ring from a spot, in two colours. */
const spray = (v, x, y, z, n, out, up, a, b, size = 0.15, life = 0.6, g = 10) => round(v.n(n), x, z, 0.3, (px, pz, t, i) => v.spark(px, y, pz, Math.cos(t) * out, up + (i % 3) * up * 0.3, Math.sin(t) * out, i % 2 ? a : b, size, life, g, 0.9));

export function grandProcs({ near, nearest, chest, bonusHit, mend }) {
  const ground = (game, x, z) => game.world.heightAt(x, z);
  return {
  // ------------------------------------------------------------------------------------------ the Starfall Orrery
  lanternmaiden(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // A blue lamp comes down out of the dark, stands lit for a moment, and goes out; its moths go on to the next foe.
    v.prism(x, gy + 0.1, z, { w: 0.34, h: 4.4, segs: 8, color: 0x4a86e8, core: 0xf2faff, kind: 'light', rise: 0.05, hold: 0.16, fall: 0.35, taper: 0.1, alpha: 0.55 });
    v.glow(x, y + 0.5, z, 0xbfe0ff, 2, 0.4, { grow: -0.6 });
    v.ring(x, gy + 0.12, z, { color: 0x8fc0ff, r0: 3, r1: 0.4, life: 0.4, thick: 0.14, ease: 'lin' });
    round(v.n(8), x, z, 0.5, (px, pz, a, i) => v.spark(px, y + 0.6, pz, Math.cos(a) * 1.6, 1.4 + (i % 3) * 0.5, Math.sin(a) * 1.6, i % 2 ? 0xf2faff : 0xffd98a, 0.17, 0.9, -1, 1.6));
    m.afflict('slow', 3, 0.5);
    const o = nearest(game, m, 7)[0];
    if (o) {
      const to = chest(o);
      for (let k = 0; k <= 7; k++) { const t = k / 7; v.glow(x + (to.x - x) * t + Math.sin(k * 2.1) * 0.3, y + 0.5 + (to.y - y) * t + Math.abs(Math.sin(k * 1.7)) * 0.5, z + (to.z - z) * t, k % 2 ? 0xf2faff : 0x8fc0ff, 0.45, 0.4, { delay: k * 0.035 }); }
      bonusHit(game, o, dmg * 0.4);
    }
  },
  brassbull(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The boiler lets go: a clap of white steam rolling out along the floor, with rivets in it.
    v.plume(x, gy + 0.4, z, { color: [0xffffff, 0xe8dcc8], count: 16, ring: true, spread: 0.7, out: 5.5, up: 0.5, size: 0.9, life: 0.8, grow: 2 });
    v.plume(x, y, z, { color: 0xffffff, count: 7, spread: 0.3, out: 0.8, up: 4, size: 0.7, life: 0.9 });
    v.ring(x, gy + 0.12, z, { color: 0xffb45a, r0: 0.3, r1: 3.4, life: 0.4, thick: 0.2, fill: 0.1 });
    v.debris(x, gy + 0.8, z, { color: [0xc08a34, 0xf0cc7a, 0x6a4418], count: 9, speed: 5, up: 5, size: [0.06, 0.13] });
    game.audio?.tone?.(880, 0.35, 'sawtooth', 0.03, 9);
    m.afflict('burn', 4, Math.max(1, dmg * 0.14));
    for (const o of near(game, m, 3.4)) { o.afflict('burn', 3, Math.max(1, dmg * 0.1)); bonusHit(game, o, dmg * 0.3); }
  },
  stararcher(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // One star comes down slantwise on the foe, and two more on whoever is close by.
    const fall = (sx, sy, sz, floor, big) => {
      v.streak({ x: sx - 2.4, y: sy + 8, z: sz + 1.6 }, { x: sx, y: sy, z: sz }, { color: 0xbfe0ff, width: 0.34 * big, life: 0.32 });
      v.streak({ x: sx - 1.5, y: sy + 5, z: sz + 1 }, { x: sx, y: sy, z: sz }, { color: 0xffffff, width: 0.16 * big, life: 0.26 });
      v.glow(sx, sy, sz, 0xf2faff, 1.8 * big, 0.3, { grow: 0.6 });
      v.ring(sx, floor + 0.12, sz, { color: 0x8fc0ff, r0: 0.2, r1: 2.2 * big, life: 0.36, thick: 0.12 });
      round(4, sx, sz, 0.2, (px, pz, a) => v.streak({ x: sx, y: sy, z: sz }, { x: sx + Math.cos(a) * 1.5 * big, y: sy, z: sz + Math.sin(a) * 1.5 * big }, { color: 0xf2faff, width: 0.12, life: 0.22 }));
    };
    fall(x, y, z, gy, 1.2);
    spray(v, x, y, z, 8, 3.5, 3, 0xf2faff, 0x4a86e8);
    m.afflict('stun', 0.5, 0);
    for (const o of nearest(game, m, 6).slice(0, 2)) { const c = chest(o); fall(c.x, c.y, c.z, ground(game, c.x, c.z), 0.8); bonusHit(game, o, dmg * 0.35); }
  },
  twainblade(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // His other half comes through from the far side: a gold cut and a silver one, crossed.
    const p = game.player, yaw = Math.atan2(x - p.pos.x, z - p.pos.z);
    v.slashArc(x, y + 0.1, z, yaw + 0.6, { radius: 2, thick: 0.6, sweep: 2.6, color: 0xf0c050, life: 0.28 });
    v.slashArc(x, y - 0.1, z, yaw + Math.PI + 0.6, { radius: 2, thick: 0.6, sweep: 2.6, color: 0xbfe0ff, life: 0.28 });
    for (const [s, c] of [[1, 0xffe9a0], [-1, 0xbfe0ff]]) v.streak({ x: x - Math.cos(yaw) * s * 2.6, y: y + 0.9, z: z + Math.sin(yaw) * s * 2.6 }, { x: x + Math.cos(yaw) * s * 2.6, y: y - 0.7, z: z - Math.sin(yaw) * s * 2.6 }, { color: c, width: 0.2, life: 0.24 });
    v.ring(x, gy + 0.12, z, { color: 0xf0c050, r0: 0.2, r1: 1.9, life: 0.34, thick: 0.1 });
    v.ring(x, gy + 0.15, z, { color: 0x8fc0ff, r0: 1.9, r1: 0.2, life: 0.34, thick: 0.1 });
    const o = nearest(game, m, 5)[0];
    if (o) { const c = chest(o); v.streak({ x, y, z }, c, { color: 0xf2faff, width: 0.2, life: 0.26 }); v.glow(c.x, c.y, c.z, 0xffe9a0, 1, 0.25); bonusHit(game, o, dmg * 0.5); }
  },
  tidecrab(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The spring tide comes up through the floor: a green column, a ring of foam, and it all falls back.
    v.prism(x, gy, z, { w: 0.6, h: 3.4, segs: 7, color: 0x2e9a84, core: 0xe8fff8, rise: 0.08, hold: 0.16, fall: 0.4, taper: -0.4, alpha: 0.7 });
    round(6, x, z, 1.5, (px, pz, a, i) => v.prism(px, gy, pz, { w: 0.26, h: 1.4 + (i % 2) * 0.7, segs: 5, color: 0x4ab8a0, core: 0xffffff, rise: 0.09 + i * 0.012, hold: 0.12, fall: 0.35, taper: 0.2, alpha: 0.65 }));
    for (let i = 0; i < 2; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i ? 0xffffff : 0x4ab8a0, r0: 0.4, r1: 3.8 - i * 0.7, life: 0.5, thick: 0.24 - i * 0.1, delay: i * 0.08, fill: i ? 0 : 0.14 });
    v.plume(x, gy + 0.3, z, { color: 0xe8fff8, count: 10, ring: true, spread: 0.8, out: 3.4, up: 0.8, size: 0.6, life: 0.8 });
    spray(v, x, gy + 1, z, 9, 2.6, 5, 0xe8fff8, 0x4ab8a0, 0.18, 0.8, 14);
    m.afflict('slow', 3.5, 0.45);
    for (const o of near(game, m, 3.8)) { o.afflict('slow', 3, 0.5); bonusHit(game, o, dmg * 0.35); }
  },
  weigher(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // A brass weight the size of a barrel, dropped from a height, and the beam of a balance tipping over the foe.
    v.prism(x, gy, z, { w: 0.9, h: 1.5, segs: 6, color: 0xc08a34, core: 0xf0cc7a, kind: 'rock', solid: true, rise: 0.03, hold: 0.22, fall: 0.35, taper: 0.35 });
    v.streak({ x, y: y + 7, z }, { x, y: gy + 1.2, z }, { color: 0xf0cc7a, width: 0.3, life: 0.26 });
    for (const s of [-1, 1]) { v.streak({ x, y: y + 2.4, z }, { x: x + s * 1.8, y: y + 2.4 - s * 0.7, z }, { color: 0xffe9a0, width: 0.14, life: 0.5 }); v.ring(x + s * 1.8, y + 1.7 - s * 0.7, z, { color: 0xf0c050, r0: 0.5, r1: 0.6, life: 0.5, thick: 0.2 }); }
    v.ring(x, gy + 0.12, z, { color: 0xf0c050, r0: 0.4, r1: 3, life: 0.4, thick: 0.22, fill: 0.12 });
    v.crack(x, z, 1.7, { life: 2.6 });
    v.debris(x, gy + 0.3, z, { color: [0x8a7a5a, 0xc08a34], count: 8, speed: 4, up: 4 });
    m.afflict('stun', 0.9, 0);
    for (const o of near(game, m, 2.8)) bonusHit(game, o, dmg * 0.3);
  },
  midnightsting(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The tail comes over from behind: seven stars in an arc, joined, and the last of them goes in.
    const p = game.player, yaw = Math.atan2(x - p.pos.x, z - p.pos.z);
    let last = null;
    for (let i = 0; i <= 7; i++) {
      const t = i / 7, back = Math.sin(t * Math.PI) * 2.2 - (1 - t) * 0.6;
      const at = { x: x - Math.sin(yaw) * back, y: gy + 0.4 + Math.sin(t * Math.PI * 0.86) * 3.4 - t * 0.2, z: z - Math.cos(yaw) * back };
      v.glow(at.x, at.y, at.z, i === 7 ? 0xd8b0ff : 0xbfe0ff, i === 7 ? 1.4 : 0.5, 0.45, { delay: i * 0.025 });
      if (last) v.streak(last, at, { color: 0x7a6ae0, width: 0.13, life: 0.42 });
      last = at;
    }
    v.streak(last, { x, y, z }, { color: 0xc06aff, width: 0.26, life: 0.3 });
    voidBurst(game, x, y, z, 1, 0x9a5cff);
    v.ring(x, gy + 0.12, z, { color: 0x9a5cff, r0: 0.2, r1: 2, life: 0.4, thick: 0.12, fill: 0.16 });
    m.afflict('poison', 6, Math.max(1, dmg * 0.2));
    m.afflict('slow', 3, 0.55);
  },
  clockworklion(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The roar: rings of gold sound going out one inside another, and a ruff of quills flying off them.
    for (let i = 0; i < 4; i++) v.ring(x, y, z, { axis: 'cam', color: i % 2 ? 0xffe9a0 : 0xf0a030, r0: 0.3, r1: 2 + i * 0.6, life: 0.42 + i * 0.05, thick: 0.14 - i * 0.02, delay: i * 0.06 });
    v.ring(x, gy + 0.12, z, { color: 0xf0c050, r0: 0.3, r1: 4, life: 0.45, thick: 0.2, fill: 0.08 });
    round(12, x, z, 0.4, (px, pz, a, i) => v.streak({ x: px, y: y + 0.2, z: pz }, { x: x + Math.cos(a) * 2.6, y: y + 0.2 + (i % 3 - 1) * 0.6, z: z + Math.sin(a) * 2.6 }, { color: i % 2 ? 0xf0cc7a : 0xffffff, width: 0.09, life: 0.26 }));
    game.audio?.tone?.(74, 0.7, 'sawtooth', 0.07, -2);
    m.afflict('stun', 0.7, 0);
    for (const o of near(game, m, 4)) { o.afflict('slow', 3, 0.5); bonusHit(game, o, dmg * 0.3); }
  },
  starwright(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // One of his worlds, never hung, comes down with its rings still turning, and breaks.
    for (let i = 0; i < 3; i++) v.ring(x, y + 1.9, z, { axis: { x: Math.sin(i * 1.1), y: 0.6 - i * 0.4, z: Math.cos(i * 1.1) }, color: i === 1 ? 0xbfe0ff : 0xf0c050, r0: 1.4 - i * 0.25, r1: 0.5, life: 0.36, thick: 0.1, spin: 6 });
    v.prism(x, gy, z, { w: 0.62, h: 1.3, segs: 8, color: 0x3a56a8, core: 0xf0cc7a, kind: 'rock', solid: true, rise: 0.04, hold: 0.1, fall: 0.3, taper: 0.4 });
    v.debris(x, y, z, { color: [0x3a56a8, 0xc08a34, 0xf0cc7a, 0x8a94a4], count: 14, speed: 5.5, up: 5, size: [0.08, 0.2] });
    v.bolt({ x: x - 0.9, y: y + 2, z }, { x: x + 0.9, y: y - 0.6, z: z + 0.4 }, { color: 0xbfe0ff, width: 0.14, branches: 2 });
    v.ring(x, gy + 0.12, z, { color: 0x8fc0ff, r0: 0.3, r1: 3, life: 0.42, thick: 0.16, fill: 0.1 });
    m.afflict('stun', 0.5, 0);
    for (const o of nearest(game, m, 4.2).slice(0, 4)) { v.streak({ x, y, z }, chest(o), { color: 0xf0cc7a, width: 0.14, life: 0.24 }); bonusHit(game, o, dmg * 0.4); }
  },
  sunwyrm(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // It strikes twelve: a brass sun opens over the foe, twelve rays go out from it along the floor, and the noon falls.
    v.glow(x, y + 3, z, 0xffe9a0, 2.6, 0.5, { grow: 0.8 });
    for (let i = 0; i < 2; i++) v.ring(x, y + 3, z, { axis: 'cam', color: i ? 0xffffff : 0xffb63a, r0: 0.4, r1: 1.7 + i * 0.4, life: 0.5, thick: 0.16, delay: i * 0.08 });
    v.prism(x, gy, z, { w: 0.8, h: y + 3 - gy, segs: 12, color: 0xffb63a, core: 0xffffff, kind: 'light', rise: 0.05, hold: 0.24, fall: 0.4, taper: 0.4, alpha: 0.7, delay: 0.08 });
    round(12, x, z, 0.8, (px, pz, a, i) => {
      v.streak({ x: px, y: gy + 0.25, z: pz }, { x: x + Math.cos(a) * 4.2, y: gy + 0.25, z: z + Math.sin(a) * 4.2 }, { color: i % 3 ? 0xffb63a : 0xfff6da, width: i % 3 ? 0.18 : 0.32, life: 0.4 });
      v.spark(px, gy + 0.5, pz, Math.cos(a) * 4, 3 + (i % 3) * 1.6, Math.sin(a) * 4, i % 2 ? 0xffb63a : 0xffe9a0, 0.16, 0.8, 8, 0.8);
    });
    v.ring(x, gy + 0.12, z, { color: 0xffd25a, r0: 0.3, r1: 4.4, life: 0.5, thick: 0.24, fill: 0.16, delay: 0.1 });
    v.scorch(x, z, 2.4, 0x2a1408, 0.45, 3);
    fireExplosion(game, x, gy + 0.6, z, 1.2);
    game.audio?.tone?.(523, 0.9, 'triangle', 0.08, 0);
    m.afflict('stun', 0.8, 0);
    m.afflict('burn', 6, Math.max(1, dmg * 0.18));
    for (const o of near(game, m, 4.4)) { o.afflict('burn', 5, Math.max(1, dmg * 0.14)); bonusHit(game, o, dmg * 0.4); }
  },
  // ------------------------------------------------------------------------------------------------ Castle Sangrave
  bleedingknight(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // A cross of red light through the foe, and the blood that falls from it stands up again in thorns.
    v.streak({ x, y: y + 1.8, z }, { x, y: gy + 0.1, z }, { color: 0xff6a5a, width: 0.32, life: 0.36 });
    v.streak({ x: x - 1.1, y: y + 0.7, z }, { x: x + 1.1, y: y + 0.7, z }, { color: 0xff6a5a, width: 0.26, life: 0.36 });
    v.ring(x, gy + 0.12, z, { color: 0xd01428, r0: 0.2, r1: 2, life: 0.4, thick: 0.18, fill: 0.3 });
    round(v.n(7), x, z, 1.1, (px, pz, a, i) => v.prism(px, gy, pz, { w: 0.12, h: 0.9 + (i % 3) * 0.35, segs: 4, color: 0x8a0a1c, core: 0xff6a5a, rise: 0.06 + i * 0.012, hold: 0.2, fall: 0.3, taper: 0.95 }));
    v.scorch(x, z, 1.4, 0x3c040c, 0.5, 3);
    m.afflict('poison', 5, Math.max(1, dmg * 0.18));
    mend(game, 0.05);
  },
  moonbound(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // A moon comes up behind the foe, and four claws go down across it.
    const p = game.player, yaw = Math.atan2(x - p.pos.x, z - p.pos.z);
    const bx = x + Math.sin(yaw) * 0.8, bz = z + Math.cos(yaw) * 0.8;
    v.glow(bx, y + 1.3, bz, 0xb8c8ff, 3, 0.55, { grow: 0.2 });
    v.ring(bx, y + 1.3, bz, { axis: 'cam', color: 0xf0f4ff, r0: 1.1, r1: 1.3, life: 0.5, thick: 0.1 });
    for (let i = 0; i < 4; i++) {
      const s = (i - 1.5) * 0.36;
      v.streak({ x: x + Math.cos(yaw) * (s + 0.7), y: y + 1.3, z: z - Math.sin(yaw) * (s + 0.7) }, { x: x + Math.cos(yaw) * (s - 0.7), y: y - 0.9, z: z - Math.sin(yaw) * (s - 0.7) }, { color: i % 2 ? 0xffffff : 0xb8c8ff, width: 0.16, life: 0.26 });
    }
    spray(v, x, y, z, 7, 2.6, 2, 0xb8bccc, 0xd01428, 0.13, 0.5, 14);
    v.ring(x, gy + 0.12, z, { color: 0xb8c8ff, r0: 0.2, r1: 2, life: 0.35, thick: 0.1 });
    m.afflict('poison', 4, Math.max(1, dmg * 0.2));
    m.afflict('slow', 2, 0.6);
  },
  larderthing(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // A hook on a chain comes down, takes hold, and hauls up; a cleaver follows it.
    for (let i = 0; i < 7; i++) v.ring(x, y + 0.8 + i * 0.62, z, { axis: { x: i % 2, y: 0, z: 1 - (i % 2) }, color: 0x8a8088, r0: 0.16, r1: 0.18, life: 0.5, thick: 0.34, gain: 0.8 });
    v.streak({ x, y: y + 5, z }, { x, y: y + 0.5, z }, { color: 0xb8bccc, width: 0.1, life: 0.5 });
    v.slashArc(x, y + 0.2, z, 0.8, { radius: 1.5, thick: 0.8, sweep: 1.9, color: 0xffd8c8, life: 0.26 });
    spray(v, x, y, z, 9, 2.4, 3, 0xd01428, 0x7a1430, 0.17, 0.6, 14);
    v.scorch(x, z, 1.5, 0x3c040c, 0.45, 3);
    v.ring(x, gy + 0.12, z, { color: 0xd01428, r0: 0.2, r1: 2, life: 0.35, thick: 0.14 });
    m.afflict('stun', 0.8, 0);
    m.afflict('slow', 3, 0.5);
  },
  redhuntress(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // Black canes close round the foe, and one red rose opens at the top of them.
    round(8, x, z, 0.95, (px, pz, a, i) => v.prism(px, gy, pz, { w: 0.13, h: 1.5 + (i % 2) * 0.6, segs: 5, color: 0x24301c, core: 0x3a5a2c, solid: true, kind: 'rock', rise: 0.06 + i * 0.01, hold: 0.32, fall: 0.35, taper: 0.8 }));
    for (let k = 0; k < 3; k++) v.ring(x, y + 1.4 + k * 0.05, z, { color: [0xe0304a, 0xff6a7a, 0x8a0a24][k], r0: 0.1, r1: 1.1 - k * 0.28, life: 0.55, thick: 0.4, delay: 0.1 + k * 0.05, fill: 0.3 });
    round(v.n(10), x, z, 0.5, (px, pz, a, i) => v.spark(px, y + 1.4, pz, Math.cos(a) * 1.8, 1.8 + (i % 3) * 0.5, Math.sin(a) * 1.8, i % 3 ? 0xe0304a : 0xff8a9a, 0.16, 1.1, 3, 1.8));
    v.ring(x, gy + 0.12, z, { color: 0xe0304a, r0: 0.3, r1: 3, life: 0.45, thick: 0.12 });
    m.afflict('poison', 5, Math.max(1, dmg * 0.16));
    m.afflict('slow', 3, 0.5);
    for (const o of near(game, m, 3.4)) { o.afflict('poison', 4, Math.max(1, dmg * 0.1)); o.afflict('slow', 2.5, 0.6); bonusHit(game, o, dmg * 0.25); }
  },
  bloodabbess(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z), p = game.player;
    // Nine red beads rise out of the wound, gather over it like a cup being filled, and go to the hunter.
    const py = p.pos.y + 1.1;
    round(9, x, z, 0.9, (px, pz, a, i) => {
      v.streak({ x: px, y: gy + 0.2, z: pz }, { x, y: y + 1.7, z }, { color: 0xd01428, width: 0.08, life: 0.36 });
      const t = (i + 1) / 9;
      v.glow(x + (p.pos.x - x) * t, y + 1.7 + (py - y - 1.7) * t + Math.sin(t * Math.PI) * 0.7, z + (p.pos.z - z) * t, i % 2 ? 0xff6a5a : 0xd01428, 0.5, 0.4, { delay: 0.1 + i * 0.035 });
    });
    v.glow(x, y + 1.7, z, 0xff6a5a, 1.1, 0.4, { grow: -0.5 });
    v.ring(x, gy + 0.12, z, { color: 0xd01428, r0: 1.7, r1: 0.2, life: 0.45, thick: 0.12, ease: 'lin', fill: 0.14 });
    holyBurst(game, p.pos.x, py, p.pos.z, 0.6);
    mend(game, 0.08);
  },
  headsman(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // It has a long way to come: a broad black blade straight down, a bright edge under it, and the floor split in a line.
    const p = game.player, yaw = Math.atan2(x - p.pos.x, z - p.pos.z);
    v.prism(x, gy, z, { w: 1, h: 2.7, segs: 4, color: 0x2c2830, core: 0xb8bccc, solid: true, kind: 'rock', rise: 0.03, hold: 0.16, fall: 0.3, taper: -0.3 });
    v.streak({ x, y: y + 8, z }, { x, y: gy + 0.1, z }, { color: 0xeef0fa, width: 0.42, life: 0.22 });
    v.streak({ x: x - Math.sin(yaw) * 2.4, y: gy + 0.16, z: z - Math.cos(yaw) * 2.4 }, { x: x + Math.sin(yaw) * 2.8, y: gy + 0.16, z: z + Math.cos(yaw) * 2.8 }, { color: 0xff6a5a, width: 0.28, life: 0.4 });
    v.crack(x, z, 2, { hot: 0xd01428, life: 2.8 });
    v.debris(x, gy + 0.3, z, { color: [0x4a444c, 0x6a6670], count: 10, speed: 5, up: 4.5 });
    game.audio?.tone?.(62, 0.5, 'square', 0.06, -3);
    m.afflict('stun', 0.5, 0);
  },
  maskedcount(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // Four masks bow at the corners of the foe and lunge through it, one after another.
    round(4, x, z, 1.9, (px, pz, a, i) => {
      v.glow(px, y + 0.7, pz, 0xffffff, 0.6, 0.3, { delay: i * 0.06 });
      v.ring(px, y + 0.7, pz, { axis: 'cam', color: i % 2 ? 0xd01428 : 0xeef0fa, r0: 0.1, r1: 0.5, life: 0.3, thick: 0.2, delay: i * 0.06 });
      v.streak({ x: px, y: y + 0.4, z: pz }, { x: x - Math.cos(a) * 1.9, y: y - 0.1, z: z - Math.sin(a) * 1.9 }, { color: i % 2 ? 0xff6a5a : 0xffffff, width: 0.15, life: 0.24 + i * 0.05 });
    }, 0.6);
    v.ring(x, gy + 0.12, z, { color: 0xb8bccc, r0: 0.3, r1: 2.6, life: 0.4, thick: 0.08 });
    v.ring(x, gy + 0.15, z, { color: 0xd01428, r0: 0.3, r1: 2, life: 0.4, thick: 0.08, delay: 0.08 });
    for (const o of nearest(game, m, 5.5).slice(0, 3)) { const c = chest(o); v.streak({ x, y, z }, c, { color: 0xffffff, width: 0.14, life: 0.24 }); v.ring(c.x, c.y, c.z, { axis: 'cam', color: 0xd01428, r0: 0.1, r1: 0.8, life: 0.25, thick: 0.14 }); bonusHit(game, o, dmg * 0.45); }
  },
  chandelierwidow(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The chandelier lets go of the ceiling: a wheel of eight candles coming down, and burning wax where it lands.
    v.streak({ x, y: y + 9, z }, { x, y: gy + 0.4, z }, { color: 0xeef0fa, width: 0.07, life: 0.4 });
    for (let i = 0; i < 2; i++) v.ring(x, gy + 0.5 + i * 0.5, z, { color: 0xb8bccc, r0: 1.7 - i * 0.6, r1: 1.75 - i * 0.6, life: 0.5, thick: 0.08 });
    round(8, x, z, 1.7, (px, pz, a, i) => {
      v.prism(px, gy + 0.3, pz, { w: 0.13, h: 0.9, segs: 5, color: 0xffc46a, core: 0xfff0c0, rise: 0.05 + i * 0.01, hold: 0.3, fall: 0.35, taper: 0.8 });
      v.glow(px, gy + 1, pz, 0xffc46a, 0.7, 0.5);
    });
    fireExplosion(game, x, gy + 0.6, z, 1);
    v.debris(x, gy + 0.6, z, { color: [0xb8bccc, 0xe8e0d0], count: 10, speed: 4.5, up: 4, size: [0.05, 0.13] });
    v.ring(x, gy + 0.12, z, { color: 0xffc46a, r0: 0.4, r1: 3.6, life: 0.45, thick: 0.18, fill: 0.12 });
    m.afflict('burn', 5, Math.max(1, dmg * 0.15));
    m.afflict('slow', 2.5, 0.5);
    for (const o of near(game, m, 3.6)) { o.afflict('burn', 4, Math.max(1, dmg * 0.11)); o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.35); }
  },
  belfryfiend(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z);
    // The thirteenth bell: a cracked bell of green bronze over the foe, and the sound of it in rings of grey dust.
    v.prism(x, y + 1.5, z, { w: 1, h: 1.6, segs: 6, color: 0x4a7a68, core: 0xb88a4a, solid: true, kind: 'rock', rise: 0.04, hold: 0.2, fall: 0.3, taper: 1.5 });
    for (let i = 0; i < 4; i++) v.ring(x, gy + 0.14 + i * 0.03, z, { color: i % 2 ? 0xd8ccb0 : 0x7aa890, r0: 0.3, r1: 3.6 + i * 0.4, life: 0.5 + i * 0.07, thick: 0.2 - i * 0.03, delay: i * 0.1 });
    v.plume(x, gy + 0.3, z, { color: [0x8a8088, 0x6a6670], count: 12, ring: true, spread: 0.8, out: 4.4, up: 0.5, size: 0.7, life: 0.9 });
    v.debris(x, y + 1.4, z, { color: [0x6a6670, 0x8a868e, 0x4a7a68], count: 8, speed: 3, up: 2 });
    game.audio?.tone?.(98, 1.2, 'triangle', 0.09, -5);
    m.afflict('stun', 0.9, 0);
    for (const o of near(game, m, 4)) { o.afflict('stun', 0.35, 0); bonusHit(game, o, dmg * 0.35); }
  },
  undyinglord(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = ground(game, x, z), p = game.player;
    // His due: bats pour up out of the wound in a spiral, black with red behind them, and bring back what they drank.
    v.prism(x, gy, z, { w: 0.7, h: 3.8, segs: 7, color: 0x8a0a1c, core: 0x18141a, rise: 0.07, hold: 0.2, fall: 0.45, taper: -0.5, alpha: 0.75 });
    for (let i = 0; i < 14; i++) {
      const a = i * 0.9, r = 0.5 + i * 0.16, h = gy + 0.4 + i * 0.26;
      const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
      for (const s of [-1, 1]) v.streak({ x: bx, y: h, z: bz }, { x: bx - Math.sin(a) * s * 0.42, y: h + 0.22, z: bz + Math.cos(a) * s * 0.42 }, { color: i % 3 ? 0xd01428 : 0xff6a5a, width: 0.13, life: 0.3 + i * 0.02 });
    }
    for (let k = 1; k <= 6; k++) { const t = k / 6; v.glow(x + (p.pos.x - x) * t, y + (p.pos.y + 1.1 - y) * t + Math.sin(t * Math.PI) * 1.1, z + (p.pos.z - z) * t, k % 2 ? 0xff6a5a : 0xd01428, 0.6, 0.45, { delay: 0.12 + k * 0.04 }); }
    v.ring(x, gy + 0.12, z, { color: 0xd01428, r0: 4.2, r1: 0.4, life: 0.5, thick: 0.22, fill: 0.18, ease: 'lin' });
    v.ring(x, gy + 0.15, z, { color: 0xff6a5a, r0: 0.4, r1: 3.6, life: 0.45, thick: 0.14, delay: 0.2 });
    v.scorch(x, z, 2.2, 0x2c040a, 0.5, 3);
    voidBurst(game, x, y, z, 1.3, 0xd01428);
    m.afflict('poison', 6, Math.max(1, dmg * 0.2));
    m.afflict('slow', 3, 0.45);
    for (const o of near(game, m, 4.2)) { o.afflict('poison', 5, Math.max(1, dmg * 0.14)); o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.4); }
    mend(game, 0.07);
  },
  };
}
