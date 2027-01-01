/**
 * What the gear of Casindora's two instances for younger hunters calls down on a hit (src/data/lowCasGear.js): one for each
 * of the six bosses, drawn from what that boss does itself (src/data/lowCasBosses.js). src/systems/rareProcs.js adds these to
 * its own and hands over the helpers they share. (x, y, z) is the struck monster's chest.
 */
const TAU = Math.PI * 2;
/** `n` places round a spot, `r` out: fn(x, z, angle, i). */
const round = (n, x, z, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; fn(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i); } };
const SPORE = 0xb8c05a, DUST = 0xe0d6a0, TOAD = 0x6a6c2c, CAP = 0xc02c20, FLAKE = 0xf4ead0, ROOT = 0x5c4430, MOSS = 0x56702a, GLOW = 0x7cc8ff;
const SPARK = 0xffc850, WHITE = 0xfff4d0, FIRE = 0xff8a2a, SMOKE = 0xb8aca0, OAK = 0x80583a, COPPER = 0xb8683a;
/** The three a rocket opens in. */
const SHOW = [0xff5a9a, 0x4ac0ff, 0xb0f04a];

export function lowCasProcs({ near, nearest, chest, bonusHit }) {
  const ground = (game, x, z) => game.world.heightAt(x, z);
  /** A toadstool up out of the floor: a stem, and a cap that opens on it. */
  const toadstool = (v, x, y, z, h, w, delay = 0) => {
    v.prism(x, y - 0.05, z, { w: w * 0.3, h, segs: 3, color: FLAKE, core: 0xc4b690, solid: true, kind: 'rock', delay, rise: 0.08, hold: 0.4, fall: 0.3, taper: 0.8 });
    v.prism(x, y + h * 0.82, z, { w, h: w * 0.5, segs: 4, color: CAP, core: 0x7a1810, solid: true, kind: 'rock', delay: delay + 0.04, rise: 0.1, hold: 0.36, fall: 0.28, taper: 0.3 });
  };
  return {
    // ---------------------------------------------------------------------------------------- the Undercap
    puffgut(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // It swells up grey on the foe, and lets go.
      v.prism(x, y - 0.1, z, { w: 1.1, h: 0.9, segs: 10, color: DUST, core: TOAD, solid: true, kind: 'rock', rise: 0.05, hold: 0.06, fall: 0.06, taper: 0.7 });
      v.plume(x, y + 0.3, z, { color: [SPORE, DUST], count: 16, spread: 0.5, out: 3, up: 1.8, size: 0.6, life: 1 });
      v.plume(x, gy + 0.3, z, { color: [SPORE, TOAD], count: 9, ring: true, spread: 0.6, out: 3.2, up: 0.4, size: 0.6, life: 0.9 });
      v.ring(x, gy + 0.12, z, { color: SPORE, r0: 0.3, r1: 2.8, life: 0.42, thick: 0.16, fill: 0.14 });
      round(v.n(7), x, z, 0.3, (px, pz, a, i) => v.spark(px, y + 0.4, pz, Math.cos(a) * 1.5, 1.6 + (i % 3) * 0.5, Math.sin(a) * 1.5, i % 2 ? DUST : SPORE, 0.13, 1, 1.4, 1.2));
      m.afflict('poison', 4, Math.max(1, dmg * 0.13));
      for (const o of near(game, m, 2.8)) o.afflict('poison', 3, Math.max(1, dmg * 0.1));
    },
    amanita(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // Seven of them, one after another round the ring, and the dust off each.
      round(7, x, z, 1.9, (px, pz, a, i) => {
        const h = ground(game, px, pz);
        toadstool(v, px, h, pz, 0.55 + (i % 3) * 0.14, 0.62 + (i % 2) * 0.16, i * 0.03);
        v.spark(px, h + 0.7, pz, Math.cos(a) * 0.5, 1.5, Math.sin(a) * 0.5, FLAKE, 0.13, 0.9, 1.2, 1.2);
      }, 0.3);
      v.ring(x, gy + 0.12, z, { color: FLAKE, r0: 2.2, r1: 1.8, life: 0.6, thick: 0.14, fill: 0.12 });
      v.plume(x, gy + 0.3, z, { color: [FLAKE, 0xe8b8a8], count: 8, spread: 0.9, out: 0.8, up: 1.6, size: 0.4, life: 0.8 });
      m.afflict('slow', 3, 0.5);
      for (const o of near(game, m, 2.6)) { o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.25); }
    },
    bolete(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // Roots, up out of the floor and round it, each length above the last and further in; blue lights where they broke through.
      round(4, x, z, 0, (px, pz, a, k) => {
        for (let i = 0; i < 3; i++) { const b = a + i * 0.6, r = [1.25, 0.85, 0.55][i]; v.prism(x + Math.cos(b) * r, gy - 0.1 + i * 0.44, z + Math.sin(b) * r, { w: 0.36 - i * 0.05, h: 0.76, segs: 3, color: i % 2 ? ROOT : 0x6e543a, core: 0x80644a, solid: true, kind: 'rock', delay: i * 0.04, rise: 0.07, hold: 0.5 - i * 0.04, fall: 0.3, taper: 0.6, tilt: 0.34 }); }
        v.glow(x + Math.cos(a + 0.7) * 1.6, gy + 0.3, z + Math.sin(a + 0.7) * 1.6, GLOW, 0.45, 0.7, { delay: k * 0.03 });
      }, 0.4);
      v.debris(x, gy + 0.3, z, { color: [ROOT, MOSS, 0x3a2a1a], count: 12, speed: 3.4, up: 4, size: [0.07, 0.17] });
      v.ring(x, gy + 0.12, z, { color: MOSS, r0: 0.3, r1: 3, life: 0.4, thick: 0.18 });
      m.afflict('stun', 0.7, 0);
      for (const o of near(game, m, 3)) o.afflict('slow', 2.5, 0.55);
    },
    // ---------------------------------------------------------------------------------------- the Squibworks
    kegtusk(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // One of his, from the strap under the left ear.
      v.prism(x, gy, z, { w: 0.7, h: 0.9, segs: 9, color: OAK, core: COPPER, solid: true, kind: 'rock', rise: 0.03, hold: 0.05, fall: 0.04, taper: 1 });
      v.glow(x, gy + 0.6, z, WHITE, 2.4, 0.16, { grow: 1 });
      v.glow(x, gy + 0.6, z, FIRE, 2.8, 0.36, { grow: 0.8 });
      v.plume(x, gy + 0.4, z, { color: [FIRE, SPARK], count: 12, spread: 0.5, out: 3, up: 3.4, size: 0.55, life: 0.45 });
      v.plume(x, gy + 0.8, z, { color: [SMOKE, 0x4a4440], count: 11, spread: 0.7, out: 1.8, up: 2.2, size: 0.8, life: 1.1 });
      v.debris(x, gy + 0.6, z, { color: [OAK, 0x42301f, COPPER], count: 14, speed: 5.4, up: 5, size: [0.08, 0.2] });
      v.ring(x, gy + 0.12, z, { color: SPARK, r0: 0.3, r1: 3.2, life: 0.32, thick: 0.22, fill: 0.16 });
      v.scorch(x, z, 1.8, 0x1a1412, 0.6, 2.6);
      for (const o of near(game, m, 3.2)) bonusHit(game, o, dmg * 0.4);
    },
    madamsquib(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), p = game.player?.pos;
      // The wheel is pinned on the side of it that faces the hunter; three jets, going round.
      const yaw = p ? Math.atan2(x - p.x, z - p.z) : 0, [sx, sz] = [Math.cos(yaw), -Math.sin(yaw)], [cx, cz] = [x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6];
      const at = (a, r) => ({ x: cx + sx * Math.cos(a) * r, y: y + Math.sin(a) * r, z: cz + sz * Math.cos(a) * r });
      for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) {
        const a = (k / 3) * TAU + i * 0.5, b = at(a, 0.95), e = at(a + 0.5, 1);
        v.glow(b.x, b.y, b.z, i % 2 ? SPARK : SHOW[k], 0.5, 0.3, { delay: i * 0.05 });
        v.spark(b.x, b.y, b.z, (e.x - b.x) * 9, (e.y - b.y) * 9 + 1, (e.z - b.z) * 9, i % 3 ? SPARK : SHOW[k], 0.15, 0.55, 8, 0.9);
        if (i < 5) v.streak(b, e, { color: i % 2 ? WHITE : SPARK, width: 0.14, life: 0.26 + i * 0.04 });
      }
      v.glow(cx, y, cz, WHITE, 1, 0.34, { grow: 0.3 });
      v.ring(x, gy + 0.12, z, { color: FIRE, r0: 0.3, r1: 1.8, life: 0.35, thick: 0.14 });
      m.afflict('burn', 4, Math.max(1, dmg * 0.14));
    },
    bangbottle(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      // Down it comes, nose first, with its tail alight; then pink, blue and green, one outside another.
      v.streak({ x: x + 1.6, y: y + 8, z: z - 1 }, { x, y, z }, { color: SPARK, width: 0.4, life: 0.26 });
      v.streak({ x: x + 1.1, y: y + 5.5, z: z - 0.7 }, { x, y, z }, { color: WHITE, width: 0.2, life: 0.32 });
      v.glow(x, y, z, WHITE, 2, 0.18, { grow: 1 });
      SHOW.forEach((c, k) => {
        v.glow(x, y + 0.2, z, c, 1.2 + k * 0.5, 0.34, { grow: 0.8, delay: k * 0.07 });
        round(v.n(9), x, z, 0.2, (px, pz, a, i) => { const up = 2.2 + (i % 3) * 1.4; v.spark(px, y + 0.2, pz, Math.cos(a) * (2.2 + k), up, Math.sin(a) * (2.2 + k), c, 0.17, 0.75, 6, 0.9); }, k * 0.3);
      });
      v.ring(x, gy + 0.12, z, { color: SPARK, r0: 0.3, r1: 2.8, life: 0.36, thick: 0.18, fill: 0.14 });
      v.scorch(x, z, 1.5, 0x1a1412, 0.5, 2.4);
      m.afflict('burn', 4, Math.max(1, dmg * 0.15));
      // And a star over to each of the next two, in an arc.
      nearest(game, m, 7).slice(0, 2).forEach((o, k) => {
        const to = chest(o), c = SHOW[k + 1];
        for (let i = 0; i <= 9; i++) { const t = i / 9; v.glow(x + (to.x - x) * t, y + (to.y - y) * t + Math.sin(t * Math.PI) * 1.5, z + (to.z - z) * t, i % 2 ? WHITE : c, 0.5, 0.34, { delay: i * 0.025 }); }
        v.glow(to.x, to.y, to.z, c, 1.1, 0.3, { grow: 0.8, delay: 0.24 });
        bonusHit(game, o, dmg * 0.35);
      });
    },
  };
}
