/**
 * What the gear of Noreldin's two instances for younger hunters calls down on a hit (src/data/lowGear.js): one for each of
 * the six bosses, drawn from what that boss does itself (src/data/lowBosses.js). src/systems/rareProcs.js adds these to its
 * own and hands over the helpers they share. (x, y, z) is the struck monster's chest.
 */
const TAU = Math.PI * 2;
/** `n` places round a spot, `r` out: fn(x, z, angle, i). */
const round = (n, x, z, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; fn(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i); } };
const FROST = 0x62e8e0, PALE = 0xe8fbff, SEA = 0x2a6a80;
const VENOM = 0x9ad43a, LEAF = 0x3f7a2a, BRICK = 0xa05e3e, CLAY = 0x7a4130;

export function lowProcs({ near, nearest, chest, bonusHit }) {
  const ground = (game, x, z) => game.world.heightAt(x, z);
  /** A blade of ice up out of the floor. */
  const blade = (v, x, y, z, h, w = 0.3, delay = 0) => v.prism(x, y - 0.1, z, { w, h, segs: 5, color: FROST, core: PALE, kind: 'ice', rise: 0.06 + delay, hold: 0.3, fall: 0.35, taper: 0.1, alpha: 0.85 });
  return {
    // ---------------------------------------------------------------------------------------- the Rimewake
    brineback(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // The floor cracks across under it and the sea comes up through.
      v.ring(x, gy + 0.12, z, { color: PALE, r0: 0.2, r1: 2.8, life: 0.4, thick: 0.18, fill: 0.12 });
      round(6, x, z, 0.4, (px, pz, a) => v.streak({ x: px, y: gy + 0.14, z: pz }, { x: x + Math.cos(a) * 2.6, y: gy + 0.14, z: z + Math.sin(a) * 2.6 }, { color: PALE, width: 0.12, life: 0.4 }));
      v.plume(x, gy + 0.3, z, { color: [SEA, PALE], count: 9, spread: 0.4, out: 1.4, up: 4.4, size: 0.4, life: 0.6 });
      v.debris(x, gy + 0.6, z, { color: [PALE, FROST], count: 8, speed: 4, up: 4.4, size: [0.07, 0.16] });
      m.afflict('slow', 2.5, 0.5);
      for (const o of near(game, m, 2.8)) { o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.25); }
    },
    sigrunn(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // A pale spear falls out of the air, and a raven's worth of feathers after it.
      v.streak({ x: x - 1.2, y: y + 7, z: z - 0.8 }, { x, y: gy + 0.2, z }, { color: PALE, width: 0.24, life: 0.3 });
      v.streak({ x: x - 0.8, y: y + 5, z: z - 0.5 }, { x, y: gy + 0.2, z }, { color: FROST, width: 0.5, life: 0.18 });
      v.glow(x, y, z, PALE, 1.5, 0.28, { grow: 0.5 });
      blade(v, x, gy, z, 1.7, 0.26);
      round(v.n(7), x, z, 0.5, (px, pz, a, i) => v.spark(px, y + 1, pz, Math.cos(a) * 1.4, 1 + (i % 3) * 0.4, Math.sin(a) * 1.4, i % 2 ? 0x3a4656 : PALE, 0.16, 0.9, 2, 1.4));
      m.afflict('stun', 0.6, 0);
    },
    rimejarl(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), p = game.player?.pos;
      // His wake goes through it and on: a row of blades down the floor, and whoever is next along the row.
      const yaw = p ? Math.atan2(x - p.x, z - p.z) : 0;
      for (let k = 0; k < 6; k++) { const d = k * 1.05; const s = (k % 2 ? 0.34 : -0.34); blade(v, x + Math.sin(yaw) * d + Math.cos(yaw) * s, gy, z + Math.cos(yaw) * d - Math.sin(yaw) * s, 2.5 - k * 0.26, 0.42 - k * 0.03, k * 0.035); }
      v.plume(x, gy + 0.3, z, { color: [PALE, FROST], count: 11, ring: true, spread: 0.6, out: 3.6, up: 0.6, size: 0.6, life: 0.7 });
      v.ring(x, gy + 0.12, z, { color: FROST, r0: 3.4, r1: 0.4, life: 0.45, thick: 0.18, ease: 'lin' });
      m.afflict('slow', 3.5, 0.42);
      for (const o of near(game, m, 3.4)) { o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.35); }
    },
    // ---------------------------------------------------------------------------------------- the Dry Cistern
    wellbreaker(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // A piece of the roof comes down on it, in bricks.
      v.prism(x, y + 0.9, z, { w: 0.8, h: 0.8, segs: 4, color: BRICK, core: CLAY, solid: true, kind: 'rock', rise: 0.04, hold: 0.12, fall: 0.2, taper: 1 });
      v.debris(x, y + 1, z, { color: [BRICK, CLAY, 0xc8a878], count: 14, speed: 4.6, up: 3, size: [0.09, 0.2] });
      v.plume(x, gy + 0.3, z, { color: [0xc8a878, 0x94764c], count: 10, ring: true, spread: 0.6, out: 3.4, up: 0.6, size: 0.7, life: 0.8 });
      v.ring(x, gy + 0.12, z, { color: 0xffd8a0, r0: 0.2, r1: 2.6, life: 0.34, thick: 0.18 });
      m.afflict('stun', 0.7, 0);
      for (const o of near(game, m, 2.8)) { o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.3); }
    },
    urnback(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // A jar out of his load bursts on it: clay, and green water that keeps on burning.
      v.prism(x, y + 0.5, z, { w: 0.42, h: 0.9, segs: 8, color: BRICK, core: 0xc06a3c, solid: true, kind: 'rock', rise: 0.03, hold: 0.08, fall: 0.12, taper: 0.7 });
      v.debris(x, y + 0.6, z, { color: [0xc06a3c, BRICK], count: 10, speed: 4, up: 3.4, size: [0.07, 0.15] });
      v.plume(x, y + 0.2, z, { color: [VENOM, 0x3a8a80], count: 12, spread: 0.4, out: 2.4, up: 2.4, size: 0.42, life: 0.7 });
      v.scorch(x, z, 1.7, 0x1e3a14, 0.5, 2.4);
      v.ring(x, gy + 0.12, z, { color: VENOM, r0: 0.2, r1: 2.6, life: 0.4, thick: 0.16, fill: 0.14 });
      m.afflict('poison', 4, Math.max(1, dmg * 0.13));
      for (const o of near(game, m, 2.8)) { o.afflict('poison', 3, Math.max(1, dmg * 0.1)); bonusHit(game, o, dmg * 0.25); }
    },
    viperqueen(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // Two crescents of venom cross in it, and a snake of the same green goes off across the floor to the next.
      const p = game.player?.pos, yaw = p ? Math.atan2(x - p.x, z - p.z) : 0;
      for (const s of [-1, 1]) v.slashArc(x, y + s * 0.12, z, yaw + s * 0.7, { radius: 1.9, thick: 0.55, sweep: 2.4, color: s > 0 ? VENOM : 0xe0ff9a, life: 0.28 });
      v.glow(x, y, z, VENOM, 1.5, 0.32, { grow: 0.5 });
      v.scorch(x, z, 1.6, 0x1c3010, 0.5, 2.6);
      round(v.n(8), x, z, 0.3, (px, pz, a, i) => v.spark(px, y, pz, Math.cos(a) * 2.4, 2 + (i % 3) * 0.6, Math.sin(a) * 2.4, i % 2 ? VENOM : LEAF, 0.16, 0.6, 9, 0.9));
      m.afflict('poison', 5, Math.max(1, dmg * 0.18));
      const o = nearest(game, m, 6)[0];
      if (!o) return;
      const to = chest(o), len = Math.hypot(to.x - x, to.z - z) || 1;
      const [nx, nz] = [-(to.z - z) / len, (to.x - x) / len];
      for (let k = 0; k <= 9; k++) { const t = k / 9; const w = Math.sin(t * 9) * 0.42 * (1 - t); v.glow(x + (to.x - x) * t + nx * w, gy + 0.3 + (to.y - gy - 0.3) * t ** 4, z + (to.z - z) * t + nz * w, k % 2 ? 0xe0ff9a : VENOM, 0.5, 0.4, { delay: k * 0.03 }); }
      o.afflict('poison', 4, Math.max(1, dmg * 0.14));
      bonusHit(game, o, dmg * 0.4);
    },
  };
}
