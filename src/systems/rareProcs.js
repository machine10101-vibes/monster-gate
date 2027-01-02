import { RARE_PROCS, procChances } from '../data/rareProcs.js';
import { fireExplosion, holyBurst, iceBurst, lightningArc, voidBurst, zapBurst } from './skillfx.js';
import { greatProcs } from './greatProcs.js';
import { grandProcs } from './grandProcs.js';
import { lowProcs } from './lowProcs.js';
import { lowCasProcs } from './lowCasProcs.js';
import { carnivalProcs } from './carnivalProcs.js';
import { storybookProcs } from './storybookProcs.js';
import { prismProcs } from './prismProcs.js';
import { jadeProcs } from './jadeProcs.js';
import { boneProcs } from './boneProcs.js';

const TAU = Math.PI * 2;
const near = (game, m, r) => (game.monsters || []).filter((o) => o !== m && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) <= r);
const bonusHit = (game, m, dmg) => {
  const p = game.player;
  const dx = m.x - p.pos.x, dz = m.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
  game.strikeMonster(m, Math.max(1, Math.round(dmg)), dx / d, dz / d, 1, false, 'spell');
};
const mend = (game, frac) => { const p = game.player; if (p && !p.dead) p.heal(Math.max(1, Math.round(p.maxHp * frac))); };

/** What each monster's proc looks like and does. (x, y, z) is the struck monster's chest. */
const FIRE = {
  demonknight(game, m, dmg, x, y, z) {
    const v = game.vfx;
    fireExplosion(game, x, y, z, 1.1);
    voidBurst(game, x, y, z, 1.1, 0xc81e1e);
    // Black-red blades of flame rake upward, as from the Demon Knight's cracked sword.
    for (let i = 0; i < v.n(6); i++) v.prism(x + Math.cos(i * 1.05) * 0.6, y - 0.9, z + Math.sin(i * 1.05) * 0.6, { w: 0.14, h: 1.6 + (i % 3) * 0.4, segs: 3, color: 0xff3a1a, core: 0x2a0508, rise: 0.06, hold: 0.1, fall: 0.3, taper: 0.9, alpha: 0.7 });
    m.afflict('burn', 4, Math.max(1, dmg * 0.15));
  },
  holyknight(game, m, dmg, x, y, z) {
    const v = game.vfx;
    holyBurst(game, x, y, z, 1.6);
    // The knight's pillar of light, called down on the foe.
    v.prism(x, y - 1, z, { w: 0.7, h: 7, segs: 6, color: 0x9fd0ff, core: 0xffffff, rise: 0.05, hold: 0.18, fall: 0.4, taper: 0.15, alpha: 0.55 });
    v.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xbfe0ff, r0: 0.2, r1: 2.2, life: 0.4, thick: 0.14 });
    m.afflict('stun', 0.6, 0);
    mend(game, 0.04);
  },
  orcwarrior(game, m, dmg, x, y, z) {
    const v = game.vfx;
    // The axe bites: a red shock ring and iron sparks thrown up from the blow.
    v.ring(x, y, z, { axis: 'cam', color: 0xd0402a, r0: 0.1, r1: 1.5, life: 0.3, thick: 0.12 });
    v.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xc9d4de, r0: 0.2, r1: 1.8, life: 0.35, thick: 0.1 });
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU;
      v.spark(x, y, z, Math.cos(a) * 3.5, 3 + (i % 3) * 1.5, Math.sin(a) * 3.5, i % 2 ? 0xc9d4de : 0xffb060, 0.14, 0.4, 16, 0.9);
    }
    m.afflict('stun', 0.4, 0);
  },
  orcwarlock(game, m, dmg, x, y, z) {
    const v = game.vfx;
    // Fel fire bursts from the wound and licks upward.
    voidBurst(game, x, y, z, 0.9, 0x5ee82c);
    v.prism(x, y - 0.8, z, { w: 0.3, h: 2.2, segs: 4, color: 0x5ee82c, core: 0xdcffb4, rise: 0.06, hold: 0.12, fall: 0.35, taper: 0.8, alpha: 0.6 });
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU;
      v.spark(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, Math.cos(a) * 1.5, 4 + (i % 2) * 2, Math.sin(a) * 1.5, i % 2 ? 0x5ee82c : 0xc8ff9a, 0.14, 0.6, 6, 0.9);
    }
    m.afflict('burn', 3, Math.max(1, dmg * 0.12));
  },
  keepwarden(game, m, dmg, x, y, z) {
    // Both keep armies at once: ember on one side, light on the other.
    fireExplosion(game, x - 0.4, y, z, 0.8);
    holyBurst(game, x + 0.4, y, z, 1.1);
    game.vfx.ring(x, y, z, { axis: 'cam', color: 0xffffff, r0: 0.1, r1: 1.6, life: 0.3, thick: 0.1 });
    m.afflict('burn', 3, Math.max(1, dmg * 0.12));
    mend(game, 0.03);
  },
  shadowguard(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A veil of night-glass drops through the foe: a tall black pane edged in violet, and shards where it lands.
    v.prism(x, gy, z, { w: 0.9, h: 3.2, segs: 4, color: 0x9a5cff, core: 0x0a0910, rise: 0.05, hold: 0.14, fall: 0.3, taper: 0.1, alpha: 0.7 });
    voidBurst(game, x, y, z, 0.9, 0x9a5cff);
    v.ring(x, gy + 0.12, z, { color: 0xb07cff, r0: 0.2, r1: 1.8, life: 0.35, thick: 0.1 });
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU;
      v.spark(x, y, z, Math.cos(a) * 3, 2.5 + (i % 3), Math.sin(a) * 3, i % 2 ? 0x15131d : 0xc8a8ff, 0.15, 0.45, 14, 0.9);
    }
    m.afflict('slow', 3, 0.6);
  },
  slagmaster(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // Slag bursts from the blow and spatters the floor round it.
    fireExplosion(game, x, y, z, 1.0);
    v.ring(x, gy + 0.12, z, { color: 0xff7a1e, r0: 0.2, r1: 2.6, life: 0.4, thick: 0.16, fill: 0.1 });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU;
      v.spark(x, y, z, Math.cos(a) * 3.2, 3.5 + (i % 3) * 1.2, Math.sin(a) * 3.2, i % 3 ? 0xff7a1e : 0x24232a, 0.18, 0.7, 16, 0.9);
    }
    m.afflict('burn', 4, Math.max(1, dmg * 0.12));
    for (const o of near(game, m, 2.8)) o.afflict('burn', 3, Math.max(1, dmg * 0.08));
  },
  darkprince(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A black sun opens over the foe, its rim burning violet, and falls on it.
    for (let i = 0; i < 3; i++) v.ring(x, y + 2.6 - i * 0.9, z, { color: i ? 0x9a5cff : 0xe0c8ff, r0: 1.3 - i * 0.3, r1: 0.2, life: 0.4, thick: 0.16, delay: i * 0.07, ease: 'lin' });
    v.prism(x, gy, z, { w: 0.8, h: 4.2, segs: 6, color: 0x9a5cff, core: 0x05040a, rise: 0.08, hold: 0.16, fall: 0.35, taper: 0.3, alpha: 0.75 });
    voidBurst(game, x, y, z, 1.4, 0x7a34e0);
    v.ring(x, gy + 0.12, z, { color: 0x9a5cff, r0: 0.3, r1: 3.6, life: 0.45, thick: 0.2, delay: 0.16, fill: 0.1 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x + Math.cos(a) * 0.5, y + 0.4, z + Math.sin(a) * 0.5, Math.cos(a) * 3.5, 2 + (i % 3), Math.sin(a) * 3.5, i % 2 ? 0xe0c8ff : 0x9a5cff, 0.15, 0.6, 8, 0.9);
    }
    m.afflict('stun', 0.6, 0);
    m.afflict('slow', 3, 0.6);
    for (const o of near(game, m, 3.6)) o.afflict('slow', 3, 0.6);
  },
  blackrockking(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The King's hammer falls with the blow: a block of black iron, then the runes burn out across the floor.
    v.prism(x, gy, z, { w: 1.1, h: 3.4, segs: 4, color: 0xffb24a, core: 0x24232a, rise: 0.04, hold: 0.12, fall: 0.3, taper: 0, alpha: 0.85 });
    fireExplosion(game, x, y, z, 1.3);
    for (let i = 0; i < 2; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i ? 0xffd27a : 0xff7a1e, r0: 0.3, r1: 3.6 - i * 0.8, life: 0.45, thick: 0.22 - i * 0.06, delay: i * 0.07, fill: i ? 0 : 0.12 });
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU, r = 1.4 + (i % 2) * 0.8;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.16, h: 0.8 + (i % 3) * 0.4, segs: 4, color: 0xff7a1e, core: 0xffd27a, rise: 0.06, hold: 0.2, fall: 0.35, taper: 0.9, alpha: 0.8 });
    }
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU;
      v.spark(x + Math.cos(a) * 0.7, gy + 0.2, z + Math.sin(a) * 0.7, Math.cos(a) * 4, 4 + (i % 3) * 1.4, Math.sin(a) * 4, i % 2 ? 0xf4d26a : 0xff7a1e, 0.16, 0.7, 14, 0.9);
    }
    m.afflict('stun', 0.8, 0);
    m.afflict('burn', 4, Math.max(1, dmg * 0.12));
    for (const o of near(game, m, 3.6)) o.afflict('burn', 3, Math.max(1, dmg * 0.08));
  },
  dawnmarshal(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A small sun rises through the foe, opens its rays and bursts.
    v.glow(x, y + 0.2, z, 0xfffef2, 1.5, 0.22, { grow: 0.8 });
    v.glow(x, y + 0.2, z, 0xffd66a, 2.6, 0.36, { grow: 0.5, gain: 0.7 });
    for (let i = 0; i < 2; i++) v.ring(x, y + 0.2, z, { axis: 'cam', color: i ? 0x6fb8ff : 0xffd66a, r0: 0.3, r1: 1.7 + i * 0.5, life: 0.34, thick: 0.14 - i * 0.04, delay: i * 0.06 });
    v.ring(x, gy + 0.12, z, { color: 0xffe9a0, r0: 0.2, r1: 2, life: 0.4, thick: 0.12 });
    for (let i = 0; i < v.n(12); i++) {
      const a = (i / 12) * TAU, far = i % 2 ? 3 : 4.6;
      v.spark(x, y + 0.2, z, Math.cos(a) * far, Math.sin(a) * far * 0.8 + 1, Math.sin(a) * far, i % 2 ? 0x9ad8ff : 0xffe08a, 0.15, 0.5, 3, 0.9);
    }
    m.afflict('stun', 0.4, 0);
    mend(game, 0.03);
  },
  holyjuggernaut(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The maul comes down out of the light: a block of marble, a pillar of dawn over it, and the floor lit in rings.
    v.prism(x, gy, z, { w: 1.7, h: 9, segs: 8, color: 0xffd66a, core: 0xfffef2, rise: 0.05, hold: 0.16, fall: 0.45, taper: 0.1, alpha: 0.34 });
    v.prism(x, gy, z, { w: 0.62, h: 9, segs: 6, color: 0x9fd0ff, core: 0xffffff, rise: 0.05, hold: 0.2, fall: 0.4, taper: 0.1, alpha: 0.6 });
    v.prism(x, gy + 0.2, z, { w: 1.15, h: 1.2, segs: 4, color: 0xe4e6ea, core: 0x6fb8ff, solid: true, rise: 0.04, hold: 0.12, fall: 0.25, taper: 0 });
    holyBurst(game, x, y, z, 1.8);
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: [0xffd66a, 0x6fb8ff, 0xfffef2][i], r0: 0.3, r1: 3.8 - i * 0.9, life: 0.5, thick: 0.24 - i * 0.06, delay: i * 0.07, fill: i ? 0 : 0.12 });
    // Eight shafts stand up round it, as the rays do on the Star of the Oath.
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU, r = i % 2 ? 1.7 : 2.4;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.13, h: i % 2 ? 1.2 : 2, segs: 4, color: 0xffd66a, core: 0xfffef2, rise: 0.05 + i * 0.01, hold: 0.16, fall: 0.35, taper: 0.9, alpha: 0.75 });
    }
    m.afflict('stun', 0.8, 0);
    mend(game, 0.05);
    for (const o of near(game, m, 3.8)) { o.afflict('stun', 0.3, 0); bonusHit(game, o, dmg * 0.3); }
  },
  hellmarshal(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // Horns gore up out of the ground on every side of the foe and close over it, a seam of fire in each.
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU + 0.3;
      v.prism(x + Math.cos(a) * 1.05, gy - 0.1, z + Math.sin(a) * 1.05, { w: 0.24, h: 1.5 + (i % 3) * 0.45, segs: 5, color: 0x1a1416, core: 0xff5a1a, solid: true, rise: 0.05 + i * 0.012, hold: 0.18, fall: 0.3, taper: 0.12, tilt: -0.4 });
    }
    fireExplosion(game, x, y, z, 1);
    v.ring(x, gy + 0.12, z, { color: 0xff3a1a, r0: 0.3, r1: 2.2, life: 0.4, thick: 0.18, fill: 0.14 });
    v.scorch(x, z, 1.2, 0x140806, 0.5, 3);
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU;
      v.spark(x + Math.cos(a) * 0.8, gy + 0.2, z + Math.sin(a) * 0.8, Math.cos(a) * 1.5, 4 + (i % 3) * 1.5, Math.sin(a) * 1.5, i % 2 ? 0xffd27a : 0xff3a1a, 0.14, 0.6, 9, 0.9);
    }
    m.afflict('burn', 4, Math.max(1, dmg * 0.13));
    m.afflict('slow', 2, 0.6);
  },
  shadowking(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The light goes out: a pool of dark opens under the foe, blades of it lean in from all round, and an eclipse
    // stands over the lot with its rim burning.
    v.ring(x, gy + 0.1, z, { color: 0x0c0812, r0: 0.3, r1: 3.9, life: 0.7, thick: 0.5, fill: 0.6 });
    v.ring(x, gy + 0.13, z, { color: 0xa04aff, r0: 3.9, r1: 0.4, life: 0.45, thick: 0.16, ease: 'lin' });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU;
      v.prism(x + Math.cos(a) * 1.5, gy - 0.1, z + Math.sin(a) * 1.5, { w: 0.17, h: i === 0 ? 3 : 2.1 + (i % 2) * 0.4, segs: 3, color: 0x16101e, core: 0xa04aff, solid: true, rise: 0.06 + i * 0.012, hold: 0.16, fall: 0.35, taper: 0.1, tilt: -0.5 });
    }
    for (let i = 0; i < 2; i++) v.ring(x, y + 2.3, z, { axis: 'cam', color: i ? 0xa04aff : 0xe0b8ff, r0: 0.75 + i * 0.15, r1: 0.9 + i * 0.3, life: 0.55, thick: 0.1 + i * 0.05 });
    voidBurst(game, x, y, z, 1.5, 0x7a34e0);
    m.afflict('slow', 3.5, 0.45);
    for (const o of near(game, m, 3.9)) o.afflict('slow', 3, 0.55);
    const next = near(game, m, 5)[0];
    if (next) { v.bolt({ x, y, z }, { x: next.x, y: next.y + 1 + (next.hover || 0), z: next.z }, { seg: 9, width: 0.3, jag: 0.5, life: 0.35, branches: 2, color: 0xa04aff }); voidBurst(game, next.x, next.y + 1, next.z, 0.9, 0xa04aff); bonusHit(game, next, dmg * 0.45); }
  },
  yetiking(game, m, dmg, x, y, z) {
    const v = game.vfx;
    iceBurst(game, x, y, z, 1.7);
    // Icicles drop from above, as in the King's den.
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU, r = 0.5 + (i % 3) * 0.5;
      v.spark(x + Math.cos(a) * r, y + 4 + (i % 2), z + Math.sin(a) * r, 0, -14, 0, 0xd8f4ff, 0.2, 0.45, 20, 0.9);
    }
    v.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: 0xbfeaff, r0: 0.3, r1: 3.4, life: 0.45, thick: 0.16, fill: 0.15 });
    m.afflict('slow', 3.5, 0.5);
    for (const o of near(game, m, 3.4)) { o.afflict('slow', 2.5, 0.6); bonusHit(game, o, dmg * 0.3); }
  },
  volcanum(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    fireExplosion(game, x, gy + 0.4, z, 2.2);
    // A vent opens under the foe and throws lava bombs.
    v.prism(x, gy, z, { w: 0.55, h: 3.6, segs: 5, color: 0xff6a1a, core: 0xfff0a0, rise: 0.08, hold: 0.14, fall: 0.4, taper: 0.6, alpha: 0.7 });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU;
      v.spark(x, gy + 0.3, z, Math.cos(a) * 3, 6 + (i % 3) * 2, Math.sin(a) * 3, i % 2 ? 0xffb030 : 0xff4a12, 0.18, 0.8, 14, 0.9);
    }
    m.afflict('burn', 5, Math.max(1, dmg * 0.18));
    for (const o of near(game, m, 3.6)) { o.afflict('burn', 4, Math.max(1, dmg * 0.12)); bonusHit(game, o, dmg * 0.35); }
  },
  velthra(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A ring of blackthorns bursts up round the foe, as in the Briar Queen's bloom, and petals scatter.
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU + 0.2, r = 0.9 + (i % 2) * 0.5;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.16, h: 1.6 + (i % 3) * 0.45, segs: 3, color: 0x3a1c14, core: 0xc81e3a, solid: true, rise: 0.06 + i * 0.012, hold: 0.16, fall: 0.35, taper: 0.3, tilt: 0.25 });
    }
    v.ring(x, gy + 0.12, z, { color: 0xc81e3a, r0: 0.3, r1: 3, life: 0.45, thick: 0.16, fill: 0.12 });
    v.glow(x, y, z, 0xffc23a, 1.8, 0.3, { grow: 0.6 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x, y + 0.2, z, Math.cos(a) * 3, 3 + (i % 3), Math.sin(a) * 3, i % 3 ? 0xd8203a : 0xffd25a, 0.16, 0.9, 4, 0.9);
    }
    m.afflict('poison', 4, Math.max(1, dmg * 0.12));
    m.afflict('slow', 2.5, 0.55);
    for (const o of near(game, m, 3)) { o.afflict('poison', 3, Math.max(1, dmg * 0.08)); o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.3); }
  },
  skyrend(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // Lightning falls out of the sky onto the foe, as on Skyrend's marked ground, and forks to whatever stands close.
    v.bolt({ x: x + 1.5, y: gy + 14, z: z - 1 }, { x, y: gy + 0.1, z }, { color: 0xb8e4ff, width: 0.34, jag: 0.55, seg: 11, branches: 2, life: 0.3 });
    zapBurst(game, x, y, z, 1.4);
    for (let i = 0; i < 2; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i ? 0xeaf6ff : 0x6ab8ff, r0: 0.3, r1: 2.8 - i * 0.7, life: 0.4, thick: 0.2 - i * 0.05, delay: i * 0.05, fill: i ? 0 : 0.12 });
    v.scorch(x, z, 1.4, 0x1c2030, 0.45, 2.5);
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU;
      v.spark(x, y + 0.3, z, Math.cos(a) * 3, 2.5 + (i % 3), Math.sin(a) * 3, i % 2 ? 0xffffff : 0x8ac8ff, 0.12, 0.6, 4, 0.9);
    }
    game.audio?.tone?.(1200, 0.12, 'square', 0.05, -900);
    m.afflict('stun', 0.5, 0);
    for (const o of near(game, m, 4).slice(0, 2)) { lightningArc(game, { x, y, z }, { x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z }); o.afflict('stun', 0.3, 0); bonusHit(game, o, dmg * 0.35); }
  },
  quagmaw(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The ground turns to black bog round the foe, then a gator maw of marsh-gas light snaps up out of it.
    v.ring(x, gy + 0.1, z, { color: 0x2c3620, r0: 0.3, r1: 3.2, life: 0.6, thick: 0.4, fill: 0.5 });
    v.ring(x, gy + 0.13, z, { color: 0x8ed636, r0: 0.4, r1: 3, life: 0.5, thick: 0.12, delay: 0.06 });
    for (const s of [-1, 1]) {
      // Upper and lower jaw: rows of teeth leaning in and closing on the foe.
      for (let i = 0; i < v.n(5); i++) {
        const a = (i / 4 - 0.5) * 1.6;
        v.prism(x + Math.cos(a) * 1.1 * s, gy - 0.1, z + Math.sin(a) * 1.1, { w: 0.14, h: 1.2 + (2 - Math.abs(i - 2)) * 0.3, segs: 3, color: 0xd6caa0, core: 0xf4ecd0, solid: true, rise: 0.05 + i * 0.015, hold: 0.12, fall: 0.3, taper: 0.2, tilt: -0.45 * s });
      }
    }
    v.glow(x, y, z, 0x4af0c4, 2, 0.35, { grow: 0.6 });
    v.glow(x, gy + 0.3, z, 0xc4fff0, 1.2, 0.18, { grow: 0.5 });
    for (let i = 0; i < v.n(12); i++) {
      const a = (i / 12) * TAU, r = 0.4 + (i % 3) * 0.6;
      // Mud and toxic froth thrown up, and wisps rising out of the bog.
      v.spark(x + Math.cos(a) * r, gy + 0.2, z + Math.sin(a) * r, Math.cos(a) * 2, 3 + (i % 3), Math.sin(a) * 2, i % 3 === 0 ? 0x8ed636 : i % 3 === 1 ? 0x3a3020 : 0x4af0c4, 0.16, 0.8, i % 3 === 2 ? -2 : 9, 0.9);
    }
    game.audio?.tone?.(70, 0.5, 'sawtooth', 0.06, -2);
    m.afflict('poison', 4, Math.max(1, dmg * 0.13));
    m.afflict('slow', 3, 0.45);
    for (const o of near(game, m, 3.2)) { o.afflict('poison', 3, Math.max(1, dmg * 0.09)); o.afflict('slow', 2.5, 0.5); bonusHit(game, o, dmg * 0.32); }
  },
  grimthresh(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // Roots of burning grain tear up through the ground round the foe, as in the Harvester's ring, and his crows mob it.
    v.ring(x, gy + 0.12, z, { color: 0xff6a1a, r0: 0.3, r1: 3.2, life: 0.5, thick: 0.18, fill: 0.14 });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU + 0.3, r = 1 + (i % 3) * 0.45;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.14, h: 1.4 + (i % 3) * 0.5, segs: 3, color: 0xc89a3a, core: 0xffc04a, solid: true, rise: 0.05 + i * 0.01, hold: 0.18, fall: 0.35, taper: 0.25, tilt: 0.3 });
      v.spark(x + Math.cos(a) * r, gy + 1.4, z + Math.sin(a) * r, Math.cos(a) * 0.8, 3.5, Math.sin(a) * 0.8, i % 2 ? 0xff8a1e : 0xfff2c0, 0.12, 0.7, 4, 0.7);
    }
    v.glow(x, y, z, 0xff8a1e, 2, 0.32, { grow: 0.6 });
    // Crows: dark flecks wheeling in and scattering.
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU;
      v.spark(x + Math.cos(a) * 2.4, y + 1.2, z + Math.sin(a) * 2.4, -Math.cos(a) * 4, 1.5, -Math.sin(a) * 4, i % 2 ? 0x1c1c28 : 0x3a3a52, 0.2, 0.6, 2, 1);
    }
    m.afflict('burn', 5, Math.max(1, dmg * 0.16));
    m.afflict('slow', 2.5, 0.55);
    for (const o of near(game, m, 3.4)) { o.afflict('burn', 3, Math.max(1, dmg * 0.1)); o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.3); }
  },
  varkarn(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The Colossus comes down on its forefeet: the ground cracks outward and vein crystal breaks through.
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i === 1 ? 0xffe6a0 : 0xffb040, r0: 0.3, r1: 3.8 - i * 0.6, life: 0.45, thick: 0.22 - i * 0.04, delay: i * 0.06, fill: i ? 0 : 0.12 });
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU, r = 0.9 + (i % 3) * 0.7;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.2, h: 0.9 + (i % 3) * 0.5, segs: 4, color: 0xffb040, core: 0xfff6d8, rise: 0.06, hold: 0.22, fall: 0.35, taper: 0.9, alpha: 0.8 });
    }
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x + Math.cos(a) * 0.8, gy + 0.2, z + Math.sin(a) * 0.8, Math.cos(a) * 4, 4 + (i % 3) * 1.5, Math.sin(a) * 4, i % 2 ? 0x7a2a2c : 0xd8c08a, 0.16, 0.7, 14, 0.9);
    }
    m.afflict('stun', 0.9, 0);
    for (const o of near(game, m, 3.8)) { o.afflict('stun', 0.6, 0); bonusHit(game, o, dmg * 0.35); }
  },
  grandiose(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A whirlpool closes on the foe, then the storm answers.
    for (let i = 0; i < 4; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i % 2 ? 0x2ad0e8 : 0x1a78c8, r0: 3 - i * 0.5, r1: 0.2, life: 0.5, thick: 0.2, delay: i * 0.07, ease: 'lin' });
    voidBurst(game, x, y, z, 1.2, 0x2aa8ff);
    zapBurst(game, x, y + 0.4, z, 1.3);
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU;
      v.spark(x + Math.cos(a) * 2.2, gy + 0.3, z + Math.sin(a) * 2.2, -Math.cos(a) * 4 - Math.sin(a) * 3, 3, -Math.sin(a) * 4 + Math.cos(a) * 3, 0x9fe8ff, 0.14, 0.5, 6, 0.9);
    }
    m.afflict('slow', 3, 0.55);
    const o = near(game, m, 8).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    if (o) {
      lightningArc(game, { x, y, z }, { x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z });
      bonusHit(game, o, dmg * 0.5);
    }
  },
  morrowgaunt(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // A lantern tolls: grasping hands of green grave-fire tear up out of the ground round the foe.
    v.ring(x, gy + 0.12, z, { color: 0x3cff8a, r0: 2.6, r1: 0.3, life: 0.5, thick: 0.18, ease: 'lin' });
    v.ring(x, gy + 0.14, z, { color: 0xc8ffd8, r0: 0.3, r1: 2.4, life: 0.45, thick: 0.12, delay: 0.2 });
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU, r = 0.9 + (i % 2) * 0.5;
      v.prism(x + Math.cos(a) * r, gy - 0.2, z + Math.sin(a) * r, { w: 0.28, h: 1.8 + (i % 3) * 0.3, segs: 4, color: 0x14a85a, core: 0xc8ffd8, rise: 0.08, hold: 0.16, fall: 0.3, taper: 0.7, alpha: 0.8 });
      for (let f = 0; f < 3; f++) v.spark(x + Math.cos(a) * r, gy + 1.8, z + Math.sin(a) * r, Math.cos(a + (f - 1) * 0.5) * 1.6, 3, Math.sin(a + (f - 1) * 0.5) * 1.6, f % 2 ? 0x3cff8a : 0xc8ffd8, 0.1, 0.4, 8, 0.6);
    }
    voidBurst(game, x, y, z, 1, 0x3cff8a);
    m.afflict('slow', 3, 0.55);
    m.afflict('burn', 4, Math.max(1, dmg * 0.12));
    // A ghost stag bounds on to the nearest other foe and tramples it.
    const o = near(game, m, 7).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    if (o) {
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        v.glow(x + (o.x - x) * t, gy + 1 + Math.sin(t * Math.PI) * 1.2, z + (o.z - z) * t, 0x9affc8, 0.9, 0.5, { delay: k * 0.04 });
      }
      bonusHit(game, o, dmg * 0.45);
    }
  },
  bellwarden(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The drowned bell tolls over the foe: a ghost of verdigris bronze, then rings of sound racing out.
    v.prism(x, y + 1.6, z, { w: 0.9, h: 1.3, segs: 4, color: 0x3fa58c, core: 0xc8fff0, rise: 0.05, hold: 0.16, fall: 0.3, taper: 1.6, alpha: 0.6 });
    for (let i = 0; i < 4; i++) v.ring(x, gy + 0.14 + i * 0.03, z, { color: i % 2 ? 0x86d8bc : 0x46f0c0, r0: 0.3, r1: 3.6 + i * 0.5, life: 0.5 + i * 0.08, thick: 0.18 - i * 0.03, delay: i * 0.1 });
    for (let i = 0; i < 2; i++) v.ring(x, y + 0.6, z, { axis: 'cam', color: 0xc8fff0, r0: 0.2, r1: 2 + i, life: 0.35, thick: 0.1, delay: i * 0.12 });
    holyBurst(game, x, y, z, 0.9);
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU;
      v.spark(x, gy + 0.4, z, Math.cos(a) * 5, 2.5, Math.sin(a) * 5, i % 2 ? 0x9fe8ff : 0xe8fbff, 0.14, 0.5, 8, 0.8);
    }
    game.audio?.tone?.(156, 0.9, 'triangle', 0.08, -4);
    m.afflict('stun', 0.5, 0);
    for (const o of near(game, m, 3.6)) { o.afflict('slow', 2, 0.6); bonusHit(game, o, dmg * 0.3); }
  },
  cyclopsking(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The King's tree comes down out of the air: a trunk of bark, then the ground breaks outward in dust and stone.
    v.prism(x, gy, z, { w: 0.8, h: 4.2, segs: 5, color: 0x5c4630, core: 0x8a6440, solid: true, rise: 0.04, hold: 0.14, fall: 0.3, taper: 1.5 });
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i === 1 ? 0xfff2b0 : 0xc8b08a, r0: 0.3, r1: 4 - i * 0.6, life: 0.45, thick: 0.24 - i * 0.05, delay: 0.08 + i * 0.06, fill: i ? 0 : 0.12 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x + Math.cos(a) * 0.7, gy + 0.2, z + Math.sin(a) * 0.7, Math.cos(a) * 4.5, 4 + (i % 3) * 1.5, Math.sin(a) * 4.5, i % 2 ? 0x7c6a56 : 0xc8b08a, 0.18, 0.7, 14, 0.9);
    }
    v.glow(x, y, z, 0xffc83a, 1.8, 0.28, { grow: 0.6 });
    m.afflict('stun', 0.9, 0);
    for (const o of near(game, m, 3.8)) { o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.35); }
  },
  herdmaster(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The hook catches and hauls: a ring closing on the foe's neck, a jerk of iron sparks, the herd-bell clanking.
    for (let i = 0; i < 2; i++) v.ring(x, y + 0.4, z, { axis: 'cam', color: i ? 0xfff2c0 : 0xc8c4ba, r0: 1.8 - i * 0.4, r1: 0.15, life: 0.3, thick: 0.1, delay: i * 0.08, ease: 'lin' });
    v.ring(x, gy + 0.12, z, { color: 0xc8b08a, r0: 0.2, r1: 2, life: 0.35, thick: 0.12 });
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU;
      v.spark(x, y + 0.4, z, Math.cos(a) * 2.5, 2 + (i % 3), Math.sin(a) * 2.5, i % 2 ? 0xc8c4ba : 0xf0a060, 0.12, 0.4, 14, 0.9);
    }
    game.audio?.tone?.(392, 0.25, 'triangle', 0.06, -6);
    m.afflict('slow', 3.5, 0.4);
    m.afflict('stun', 0.4, 0);
  },
  stoneseer(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The stone opens its eye over the foe, and a boulder falls where it looks and breaks.
    for (let i = 0; i < 3; i++) v.ring(x, y + 2.6, z, { axis: 'cam', color: i === 2 ? 0xfff2b0 : i ? 0xffc83a : 0xd8741a, r0: 0.1, r1: 1.1 - i * 0.32, life: 0.4, thick: 0.1 });
    v.prism(x, gy, z, { w: 0.75, h: 1.5, segs: 5, color: 0x7c6a56, core: 0xb09a80, solid: true, rise: 0.05, hold: 0.1, fall: 0.3, taper: 0.8, delay: 0.1 });
    v.ring(x, gy + 0.12, z, { color: 0xc8b08a, r0: 0.3, r1: 3, life: 0.4, thick: 0.18, delay: 0.14, fill: 0.1 });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU;
      v.spark(x, gy + 0.6, z, Math.cos(a) * 4, 3.5 + (i % 3) * 1.2, Math.sin(a) * 4, i % 2 ? 0x7c6a56 : 0xb09a80, 0.18, 0.6, 14, 0.9);
    }
    m.afflict('stun', 0.7, 0);
    for (const o of near(game, m, 3.2)) bonusHit(game, o, dmg * 0.3);
  },
  magmalord(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The floor splits and the mountain comes up through it: spires of molten rock in a ring, the ground left burning.
    fireExplosion(game, x, y, z, 1.4);
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i === 1 ? 0xffd66a : 0xff6a12, r0: 0.3, r1: 4 - i * 0.6, life: 0.5, thick: 0.24 - i * 0.05, delay: i * 0.06, fill: i ? 0 : 0.16 });
    v.prism(x, gy, z, { w: 0.5, h: 3.4, segs: 5, color: 0xff6a12, core: 0xfff4c8, rise: 0.06, hold: 0.2, fall: 0.4, taper: 0.7, alpha: 0.85 });
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU + 0.2, r = 1.1 + (i % 3) * 0.6;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.22, h: 1 + (i % 3) * 0.6, segs: 4, color: 0x2a2224, core: 0xff6a12, solid: true, rise: 0.05 + i * 0.01, hold: 0.22, fall: 0.35, taper: 0.8 });
      v.spark(x + Math.cos(a) * r, gy + 1, z + Math.sin(a) * r, Math.cos(a) * 1.5, 5 + (i % 3) * 1.5, Math.sin(a) * 1.5, i % 2 ? 0xff6a12 : 0xffd66a, 0.14, 0.8, 10, 0.8);
    }
    v.scorch(x, z, 2.4, 0x1c1618, 0.5, 3);
    m.afflict('burn', 6, Math.max(1, dmg * 0.18));
    for (const o of near(game, m, 4)) { o.afflict('burn', 5, Math.max(1, dmg * 0.14)); bonusHit(game, o, dmg * 0.35); }
  },
  greatsphinx(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The sun opens its eye over the foe: two gold lids part, a pupil lights, and a shaft of noon comes down.
    for (const s of [-1, 1]) v.ring(x, y + 3.4 + s * 0.18, z, { axis: 'cam', color: 0xffc84a, r0: 0.2, r1: 1.5, life: 0.5, thick: 0.1, delay: 0.02 });
    v.glow(x, y + 3.4, z, 0xfff2c0, 1.5, 0.5, { grow: 0.4 });
    v.ring(x, y + 3.4, z, { axis: 'cam', color: 0x3664cc, r0: 0.5, r1: 0.62, life: 0.5, thick: 0.18 });
    v.prism(x, gy, z, { w: 0.6, h: y + 3.4 - gy, segs: 8, color: 0xffc84a, core: 0xffffff, rise: 0.05, hold: 0.2, fall: 0.4, taper: 0.9, alpha: 0.6, delay: 0.1 });
    // It writes its rays on the floor.
    v.ring(x, gy + 0.12, z, { color: 0xffd25a, r0: 0.2, r1: 3.6, life: 0.45, thick: 0.18, delay: 0.12, fill: 0.14 });
    for (let i = 0; i < v.n(12); i++) {
      const a = (i / 12) * TAU;
      v.spark(x + Math.cos(a) * 0.6, gy + 0.4, z + Math.sin(a) * 0.6, Math.cos(a) * 5, 1 + (i % 2) * 2, Math.sin(a) * 5, i % 3 ? 0xffd25a : 0x5fd8c8, 0.15, 0.55, 5, 0.85);
    }
    m.afflict('stun', 0.7, 0);
    for (const o of near(game, m, 3.8)) { o.afflict('burn', 4, Math.max(1, dmg * 0.12)); bonusHit(game, o, dmg * 0.35); }
    mend(game, 0.05);
  },
  pittyrant(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    // The floor opens like a mouth: a ring of black fangs snaps up round the foe with hellfire coming up between them.
    v.ring(x, gy + 0.12, z, { color: 0xff2a3c, r0: 2.6, r1: 0.6, life: 0.4, thick: 0.3, fill: 0.2 });
    v.prism(x, gy, z, { w: 0.62, h: 3.6, segs: 6, color: 0xff2a3c, core: 0xffe4d4, rise: 0.07, hold: 0.18, fall: 0.4, taper: 0.5, alpha: 0.8, delay: 0.08 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU, r = 1.5;
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.2, h: 1.3 + (i % 2) * 0.6, segs: 4, color: 0x1c1418, core: 0xe01428, solid: true, rise: 0.05 + (i % 3) * 0.015, hold: 0.22, fall: 0.3, taper: 0.95 });
      v.spark(x + Math.cos(a) * 0.5, gy + 0.5, z + Math.sin(a) * 0.5, Math.cos(a) * 2, 5 + (i % 3) * 1.6, Math.sin(a) * 2, i % 2 ? 0xff2a3c : 0xffa08a, 0.15, 0.8, 9, 0.85);
    }
    v.scorch(x, z, 2.4, 0x14040a, 0.5, 3);
    m.afflict('burn', 6, Math.max(1, dmg * 0.18));
    m.afflict('slow', 2.5, 0.35);
    for (const o of near(game, m, 4)) { o.afflict('burn', 5, Math.max(1, dmg * 0.14)); o.afflict('slow', 2.5, 0.35); bonusHit(game, o, dmg * 0.35); }
  },
  furnacewarden(game, m, dmg, x, y, z) {
    const v = game.vfx, p = game.player;
    const px = p.pos.x, pz = p.pos.z, gy = game.world.heightAt(px, pz);
    // The door swings open: a blast of furnace heat rolls out from the bearer, and warms them through.
    for (let i = 0; i < 3; i++) v.ring(px, gy + 0.14 + i * 0.03, pz, { color: i === 1 ? 0xfff4c8 : 0xff6a12, r0: 0.4, r1: 4.2 - i * 0.5, life: 0.45, thick: 0.22 - i * 0.04, delay: i * 0.07, fill: i ? 0 : 0.12 });
    v.glow(px, gy + 1.1, pz, 0xff8a2a, 2.6, 0.35, { grow: 0.8 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(px + Math.cos(a) * 0.6, gy + 0.9, pz + Math.sin(a) * 0.6, Math.cos(a) * 5, 1.5 + (i % 3), Math.sin(a) * 5, i % 2 ? 0xff6a12 : 0xffd66a, 0.14, 0.5, 6, 0.8);
    }
    fireExplosion(game, x, y, z, 0.8);
    for (const o of (game.monsters || []).filter((q) => !q.dead && Math.hypot(q.x - px, q.z - pz) <= 4.2)) {
      o.afflict('burn', 4, Math.max(1, dmg * 0.12));
      if (o !== m) bonusHit(game, o, dmg * 0.3);
    }
    mend(game, 0.05);
  },
  flamecaller(game, m, dmg, x, y, z) {
    const v = game.vfx;
    // The brand writes on the foe in fire: a rune burned in the air before it, then the fire leaps on.
    fireExplosion(game, x, y, z, 0.9);
    for (let i = 0; i < 2; i++) v.ring(x, y, z, { axis: 'cam', color: i ? 0xffd66a : 0xff6a12, r0: 0.1, r1: 1.3 - i * 0.4, life: 0.35, thick: 0.1, delay: i * 0.08 });
    for (let i = 0; i < v.n(5); i++) v.prism(x + (i - 2) * 0.28, y - 0.5, z, { w: 0.1, h: 0.9 + (i % 2) * 0.5, segs: 3, color: 0xff6a12, core: 0xfff4c8, rise: 0.04 + i * 0.02, hold: 0.2, fall: 0.3, taper: 0.4, alpha: 0.9 });
    m.afflict('burn', 5, Math.max(1, dmg * 0.16));
    const o = near(game, m, 7).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    if (o) {
      const oy = o.y + 1 + (o.hover || 0);
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        v.glow(x + (o.x - x) * t, y + (oy - y) * t + Math.sin(t * Math.PI) * 0.8, z + (o.z - z) * t, k % 2 ? 0xffd66a : 0xff6a12, 0.7, 0.4, { delay: k * 0.03 });
      }
      fireExplosion(game, o.x, oy, o.z, 0.7);
      o.afflict('burn', 4, Math.max(1, dmg * 0.12));
      bonusHit(game, o, dmg * 0.4);
    }
  },
};

/**
 * The legendary greatswords' procs (src/data/legendSwords.js), keyed by sword id. Each draws on the bosses the
 * sword is forged of, and none repeats a rare drop's.
 */
const nearest = (game, m, r) => near(game, m, r).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z));
const chest = (o) => ({ x: o.x, y: o.y + 1 + (o.hover || 0), z: o.z });

Object.assign(FIRE, {
  // Volcanum + Skyrend: the bolt comes down, and the ground it strikes erupts.
  stormcinder(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    v.bolt({ x: x - 1.2, y: gy + 14, z: z + 1 }, { x, y: gy + 0.1, z }, { color: 0xffd0a0, width: 0.38, jag: 0.6, seg: 11, branches: 3, life: 0.32 });
    zapBurst(game, x, y, z, 1.3);
    fireExplosion(game, x, gy + 0.4, z, 2);
    v.prism(x, gy, z, { w: 0.5, h: 3.2, segs: 5, color: 0xff6a1a, core: 0xeaf6ff, rise: 0.07, hold: 0.14, fall: 0.4, taper: 0.6, alpha: 0.7 });
    for (let i = 0; i < 2; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i ? 0x8ac8ff : 0xff5a12, r0: 0.3, r1: 3.2 - i * 0.8, life: 0.42, thick: 0.2 - i * 0.06, delay: i * 0.06, fill: i ? 0 : 0.14 });
    v.scorch(x, z, 1.6, 0x1a0c08, 0.5, 3);
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x, gy + 0.3, z, Math.cos(a) * 3.4, 5 + (i % 3) * 2, Math.sin(a) * 3.4, i % 2 ? 0xffb030 : 0xbfe4ff, 0.16, 0.8, 13, 0.9);
    }
    game.audio?.tone?.(1100, 0.14, 'square', 0.05, -900);
    m.afflict('stun', 0.6, 0);
    m.afflict('burn', 5, Math.max(1, dmg * 0.18));
    for (const o of nearest(game, m, 4.5).slice(0, 3)) { lightningArc(game, { x, y, z }, chest(o)); o.afflict('burn', 4, Math.max(1, dmg * 0.12)); bonusHit(game, o, dmg * 0.4); }
  },
  // Morrowgaunt + Bellwarden: a bell of grave-fire tolls, and the dead answer it.
  graveknell(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    v.prism(x, y + 1.7, z, { w: 1, h: 1.5, segs: 4, color: 0x14a85a, core: 0xc8fff0, rise: 0.05, hold: 0.2, fall: 0.35, taper: 1.6, alpha: 0.65 });
    for (let i = 0; i < 5; i++) v.ring(x, gy + 0.14 + i * 0.03, z, { color: i % 2 ? 0x46f0c0 : 0x3cff8a, r0: 0.3, r1: 3.4 + i * 0.5, life: 0.5 + i * 0.08, thick: 0.2 - i * 0.03, delay: i * 0.11 });
    for (let i = 0; i < 2; i++) v.ring(x, y + 0.7, z, { axis: 'cam', color: 0xc8ffd8, r0: 0.2, r1: 2.2 + i, life: 0.36, thick: 0.1, delay: i * 0.12 });
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU + 0.4, r = 1.3 + (i % 2) * 0.7;
      // The dead rise in a ring: pale shrouds of grave-fire standing up out of the ground.
      v.prism(x + Math.cos(a) * r, gy - 0.2, z + Math.sin(a) * r, { w: 0.3, h: 1.9 + (i % 3) * 0.3, segs: 4, color: 0x14a85a, core: 0xe0d8bc, rise: 0.1 + i * 0.02, hold: 0.3, fall: 0.4, taper: 0.5, alpha: 0.75 });
      v.glow(x + Math.cos(a) * r, gy + 2, z + Math.sin(a) * r, 0x3cff8a, 0.5, 0.5, { delay: 0.1 + i * 0.02 });
    }
    voidBurst(game, x, y, z, 1, 0x3cff8a);
    game.audio?.tone?.(131, 1.1, 'triangle', 0.09, -3);
    m.afflict('stun', 1, 0);
    m.afflict('burn', 4, Math.max(1, dmg * 0.12));
    for (const o of near(game, m, 3.8)) { o.afflict('slow', 3, 0.5); o.afflict('burn', 3, Math.max(1, dmg * 0.1)); bonusHit(game, o, dmg * 0.3); }
    mend(game, 0.04);
  },
  // Velthra + Quagmaw: a rose of rot opens out of the bog and bursts.
  rotbriar(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    v.ring(x, gy + 0.1, z, { color: 0x2c3620, r0: 0.3, r1: 3.4, life: 0.7, thick: 0.4, fill: 0.5 });
    for (let k = 0; k < 2; k++) {
      // Two rings of petals, the outer opening after the inner.
      const n = k ? 8 : 5;
      for (let i = 0; i < v.n(n); i++) {
        const a = (i / n) * TAU + k * 0.4, r = 0.7 + k * 0.9;
        v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.34 + k * 0.1, h: 1.1 + k * 0.5, segs: 3, color: k ? 0x7a1024 : 0xc4243e, core: 0x8ed636, solid: true, rise: 0.08 + k * 0.1, hold: 0.22, fall: 0.35, taper: 0.5, tilt: 0.5 + k * 0.25 });
      }
    }
    v.glow(x, y, z, 0x8ed636, 2.2, 0.4, { grow: 0.7, delay: 0.16 });
    v.glow(x, gy + 0.4, z, 0xffa424, 1.1, 0.25, { grow: 0.4 });
    for (let i = 0; i < v.n(14); i++) {
      const a = (i / 14) * TAU, r = 0.3 + (i % 3) * 0.5;
      // Spores and rotten petals drift up and out.
      v.spark(x + Math.cos(a) * r, gy + 0.5, z + Math.sin(a) * r, Math.cos(a) * 2.4, 2.5 + (i % 3), Math.sin(a) * 2.4, i % 3 === 0 ? 0xd6ff7a : i % 3 === 1 ? 0xc4243e : 0x8ed636, 0.15, 1.1, i % 3 === 0 ? -1.5 : 5, 0.9);
    }
    game.audio?.tone?.(92, 0.5, 'sawtooth', 0.05, -2);
    m.afflict('poison', 7, Math.max(1, dmg * 0.16));
    m.afflict('slow', 3, 0.5);
    for (const o of near(game, m, 3.4)) { o.afflict('poison', 5, Math.max(1, dmg * 0.11)); o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.3); }
    mend(game, 0.05);
  },
  // Grandiose + Varkarn: a pillar of the abyss comes down with the Colossus's weight behind it.
  trenchbreaker(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    v.prism(x, gy, z, { w: 1.5, h: 8, segs: 6, color: 0x0d3f58, core: 0x28e0ff, rise: 0.04, hold: 0.22, fall: 0.45, taper: 0.1, alpha: 0.6 });
    v.prism(x, gy, z, { w: 0.6, h: 8.5, segs: 6, color: 0x28e0ff, core: 0xffffff, rise: 0.04, hold: 0.14, fall: 0.3, taper: 0.1, alpha: 0.5 });
    for (let i = 0; i < 4; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i % 2 ? 0xffe6a0 : 0x2ad0e8, r0: 0.4, r1: 4.2 - i * 0.5, life: 0.5, thick: 0.26 - i * 0.04, delay: 0.12 + i * 0.06, fill: i ? 0 : 0.14 });
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU, r = 1.6 + (i % 2) * 0.8;
      // The sea floor breaks: vein crystal and spray thrown up round the foot of the pillar.
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.2, h: 0.8 + (i % 3) * 0.4, segs: 4, color: 0xffb040, core: 0xfff6d8, rise: 0.16, hold: 0.22, fall: 0.35, taper: 0.9, alpha: 0.8 });
      v.spark(x + Math.cos(a) * 0.9, gy + 0.2, z + Math.sin(a) * 0.9, Math.cos(a) * 4.5, 5 + (i % 3) * 1.5, Math.sin(a) * 4.5, i % 2 ? 0x9fe8ff : 0xe8fbff, 0.16, 0.8, 13, 0.9);
    }
    v.scorch(x, z, 1.8, 0x08243a, 0.5, 3);
    game.audio?.tone?.(55, 0.7, 'sawtooth', 0.09, -1);
    m.afflict('stun', 1.2, 0);
    for (const o of near(game, m, 4.2)) { o.afflict('stun', 0.6, 0); o.afflict('slow', 3, 0.5); bonusHit(game, o, dmg * 0.4); }
  },
  // Grimthresh + Tyrant Rex: a jaw of bone snaps shut on the foe, and the hunter is fed.
  reapingjaw(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z), p = game.player;
    for (const s of [-1, 1]) {
      // Upper and lower jaw: two curved rows of fangs leaning in to close on the foe.
      for (let i = 0; i < v.n(7); i++) {
        const a = (i / 6 - 0.5) * 2;
        const h = 1.5 + (3 - Math.abs(i - 3)) * 0.35;
        v.prism(x + Math.cos(a) * 1.3 * s, s > 0 ? gy - 0.1 : gy + 2.6 + h, z + Math.sin(a) * 1.3, { w: 0.2, h: s > 0 ? h : -h, segs: 3, color: 0xdccfac, core: 0xffffff, solid: true, rise: 0.05 + i * 0.012, hold: 0.14, fall: 0.25, taper: 0.15, tilt: -0.4 * s });
      }
    }
    v.ring(x, y, z, { axis: 'cam', color: 0xc8201a, r0: 2.2, r1: 0.2, life: 0.22, thick: 0.2, ease: 'lin' });
    v.glow(x, y, z, 0xc8201a, 2, 0.3, { grow: 0.6, delay: 0.14 });
    for (let i = 0; i < v.n(12); i++) {
      const a = (i / 12) * TAU;
      v.spark(x, y, z, Math.cos(a) * 3.5, 2 + (i % 3) * 1.5, Math.sin(a) * 3.5, i % 3 ? 0xa01818 : 0xff8a1e, 0.15, 0.6, 12, 0.9);
    }
    // What it tears away streams back to the hunter.
    if (p?.pos) for (let k = 1; k <= 6; k++) v.glow(x + (p.pos.x - x) * (k / 6), y + 0.2 + Math.sin((k / 6) * Math.PI) * 0.8, z + (p.pos.z - z) * (k / 6), 0xff5a4a, 0.5, 0.4, { delay: 0.2 + k * 0.05 });
    game.audio?.tone?.(85, 0.25, 'square', 0.08, -6);
    m.afflict('burn', 5, Math.max(1, dmg * 0.14));
    mend(game, 0.07);
  },
  // Dusk Dragon + Yeti King: a black sun closes over the foe, then breaks into ice.
  wintereclipse(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    voidBurst(game, x, y + 0.4, z, 1.5, 0x14102a);
    v.glow(x, y + 2.6, z, 0x0c0818, 1.5, 0.6, {});
    for (let i = 0; i < 3; i++) v.ring(x, y + 2.6, z, { axis: 'cam', color: i === 1 ? 0xffffff : 0xb25cff, r0: 0.9 + i * 0.12, r1: 1.3 + i * 0.5, life: 0.55, thick: 0.1, delay: i * 0.07 });
    iceBurst(game, x, y, z, 1.9);
    v.ring(x, gy + 0.12, z, { color: 0xbfeaff, r0: 0.3, r1: 3.8, life: 0.5, thick: 0.18, fill: 0.16, delay: 0.18 });
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU, r = 1 + (i % 3) * 0.7;
      // Ice stands up where the shadow fell.
      v.prism(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, { w: 0.22, h: 1 + (i % 3) * 0.5, segs: 4, color: 0x86c4f2, core: 0xf2fbff, rise: 0.2 + i * 0.01, hold: 0.3, fall: 0.4, taper: 0.95, alpha: 0.8 });
      v.spark(x + Math.cos(a) * 2.6, y + 2.6, z + Math.sin(a) * 2.6, -Math.cos(a) * 3, -1, -Math.sin(a) * 3, i % 2 ? 0xb25cff : 0xe6f9ff, 0.14, 0.6, 2, 0.9);
    }
    game.audio?.tone?.(220, 0.6, 'sine', 0.06, -3);
    m.afflict('slow', 4.5, 0.4);
    m.afflict('mark', 5, 0.3);
    for (const o of near(game, m, 3.8)) { o.afflict('stun', 0.9, 0); o.afflict('slow', 3, 0.5); bonusHit(game, o, dmg * 0.3); }
  },
  // Volcanum + Grandiose: a geyser of boiling sea, and scalding rain after it.
  boilingtide(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    v.prism(x, gy, z, { w: 0.9, h: 5.5, segs: 6, color: 0x2aa2a8, core: 0xe8fbff, rise: 0.1, hold: 0.25, fall: 0.5, taper: 0.5, alpha: 0.65 });
    v.prism(x, gy, z, { w: 0.4, h: 2.4, segs: 4, color: 0xff6a1a, core: 0xffe08a, rise: 0.06, hold: 0.18, fall: 0.3, taper: 0.7, alpha: 0.8 });
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i === 1 ? 0xff8a24 : 0x9fe8ff, r0: 0.3, r1: 3.6 - i * 0.6, life: 0.5, thick: 0.2 - i * 0.04, delay: i * 0.07, fill: i ? 0 : 0.14 });
    for (let i = 0; i < v.n(16); i++) {
      const a = (i / 16) * TAU, r = 0.6 + (i % 4) * 0.7;
      // Steam rolling up, and drops of boiling water falling back in a ring.
      if (i % 2) v.spark(x + Math.cos(a) * r, gy + 0.4, z + Math.sin(a) * r, Math.cos(a) * 0.8, 3 + (i % 3), Math.sin(a) * 0.8, 0xe8fbff, 0.24, 1.1, -1, 0.6);
      else v.spark(x, gy + 5, z, Math.cos(a) * 3.2, 2, Math.sin(a) * 3.2, i % 4 ? 0x5ce0e8 : 0xffb030, 0.14, 1, 16, 0.9);
    }
    v.glow(x, y + 1, z, 0xe8fbff, 2.4, 0.5, { grow: 0.8 });
    game.audio?.tone?.(320, 0.5, 'sawtooth', 0.04, -2);
    m.afflict('burn', 5, Math.max(1, dmg * 0.16));
    m.afflict('slow', 3, 0.5);
    for (const o of near(game, m, 3.8)) { o.afflict('burn', 4, Math.max(1, dmg * 0.11)); o.afflict('slow', 2.5, 0.55); bonusHit(game, o, dmg * 0.35); }
  },
  // Varkarn + Morrowgaunt + Tyrant Rex: the ribs leave the blade and whirl.
  titanossuary(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    for (let k = 0; k < 2; k++) {
      // Two rings of bone turning against each other.
      for (let i = 0; i < v.n(8); i++) {
        const a = (i / 8) * TAU + k * 0.4, r = 1.5 + k * 1.2, s = k ? -1 : 1;
        v.prism(x + Math.cos(a) * r, gy + 0.5 + k * 0.7, z + Math.sin(a) * r, { w: 0.14, h: 1.1, segs: 3, color: 0xbcb294, core: 0xf0e6cc, solid: true, rise: 0.05, hold: 0.3, fall: 0.25, taper: 0.4, tilt: 1.1 * s });
        v.spark(x + Math.cos(a) * r, gy + 1 + k * 0.7, z + Math.sin(a) * r, -Math.sin(a) * 6 * s, 0.6, Math.cos(a) * 6 * s, i % 2 ? 0xe0d8bc : 0x3cff8a, 0.14, 0.5, 1, 0.95);
      }
    }
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.6 + i * 0.5, z, { color: i === 1 ? 0x3cff8a : 0xe0d8bc, r0: 0.4, r1: 3 + i * 0.4, life: 0.4, thick: 0.1, delay: i * 0.08 });
    voidBurst(game, x, y, z, 0.9, 0x3cff8a);
    game.audio?.tone?.(180, 0.35, 'square', 0.05, -5);
    m.afflict('stun', 0.7, 0);
    for (const o of near(game, m, 4)) { bonusHit(game, o, dmg * 0.3); if (!o.dead) bonusHit(game, o, dmg * 0.3); }
  },
  // Skyrend + Velthra + Grimthresh: crows dive with lightning in their wings and carry it on.
  crowthorn(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    for (let i = 0; i < v.n(9); i++) {
      const a = (i / 9) * TAU;
      // The murder stoops from above on every side.
      v.spark(x + Math.cos(a) * 3.2, y + 3.6 + (i % 3) * 0.5, z + Math.sin(a) * 3.2, -Math.cos(a) * 7, -8, -Math.sin(a) * 7, i % 2 ? 0x1c1c28 : 0x4a4a78, 0.24, 0.45, 2, 1);
      v.spark(x + Math.cos(a) * 3.2, y + 3.6, z + Math.sin(a) * 3.2, -Math.cos(a) * 7, -8, -Math.sin(a) * 7, 0x8ac8ff, 0.1, 0.45, 2, 1);
    }
    zapBurst(game, x, y, z, 1.2);
    for (let i = 0; i < v.n(6); i++) {
      const a = (i / 6) * TAU + 0.3;
      v.prism(x + Math.cos(a) * 1.1, gy, z + Math.sin(a) * 1.1, { w: 0.14, h: 1.3 + (i % 3) * 0.4, segs: 3, color: 0x26161b, core: 0xff5068, solid: true, rise: 0.1 + i * 0.012, hold: 0.18, fall: 0.3, taper: 0.25, tilt: 0.3 });
    }
    v.ring(x, gy + 0.12, z, { color: 0x6ab0ff, r0: 0.3, r1: 2.6, life: 0.4, thick: 0.16, fill: 0.1 });
    game.audio?.tone?.(1400, 0.1, 'square', 0.04, -1000);
    m.afflict('poison', 4, Math.max(1, dmg * 0.12));
    m.afflict('stun', 0.5, 0);
    let from = { x, y, z };
    for (const o of nearest(game, m, 7).slice(0, 3)) {
      const to = chest(o);
      lightningArc(game, from, to);
      v.spark(to.x, to.y + 0.6, to.z, 0, 2, 0, 0x1c1c28, 0.22, 0.5, 4, 1);
      o.afflict('stun', 0.35, 0);
      o.afflict('poison', 3, Math.max(1, dmg * 0.08));
      bonusHit(game, o, dmg * 0.4);
      from = to;
    }
  },
  // All nine: a gate opens over the foe and each of them answers through it.
  ninegates(game, m, dmg, x, y, z) {
    const v = game.vfx, gy = game.world.heightAt(x, z);
    const NINE = [0xff5a12, 0xff3048, 0x3cff8a, 0x46f0c0, 0xffa424, 0x5a9cff, 0x8ed636, 0xffc04a, 0xf4c8ea];
    // The gate: a tall frame of violet light with a white seam, standing over the foe.
    v.prism(x, gy, z, { w: 1.5, h: 6, segs: 4, color: 0x4b3f8c, core: 0xc15cff, rise: 0.06, hold: 0.4, fall: 0.5, taper: 0.05, alpha: 0.5 });
    v.prism(x, gy, z, { w: 0.3, h: 6.2, segs: 4, color: 0xc15cff, core: 0xffffff, rise: 0.05, hold: 0.32, fall: 0.4, taper: 0.05, alpha: 0.8 });
    voidBurst(game, x, y, z, 1.6, 0xc15cff);
    NINE.forEach((col, i) => {
      const a = (i / 9) * TAU;
      // One shaft of light for each of the nine, struck in turn round the gate.
      v.prism(x + Math.cos(a) * 2.1, gy, z + Math.sin(a) * 2.1, { w: 0.24, h: 2.4 + (i % 3) * 0.5, segs: 4, color: col, core: 0xffffff, rise: 0.05 + i * 0.03, hold: 0.24, fall: 0.35, taper: 0.7, alpha: 0.8 });
      v.ring(x, gy + 0.12 + i * 0.012, z, { color: col, r0: 0.3, r1: 1.6 + i * 0.32, life: 0.5, thick: 0.1, delay: i * 0.03 });
      v.spark(x, y + 0.4, z, Math.cos(a) * 4.5, 3 + (i % 3), Math.sin(a) * 4.5, col, 0.16, 0.8, 6, 0.9);
    });
    v.glow(x, y + 1, z, 0xffffff, 3, 0.35, { grow: 0.9, delay: 0.1 });
    v.scorch(x, z, 1.8, 0x1a1530, 0.5, 3);
    game.audio?.tone?.(98, 1, 'sawtooth', 0.08, 5);
    m.afflict('stun', 0.8, 0);
    m.afflict('burn', 4, Math.max(1, dmg * 0.14));
    m.afflict('poison', 4, Math.max(1, dmg * 0.12));
    m.afflict('slow', 3, 0.5);
    for (const o of near(game, m, 4.2)) {
      o.afflict('burn', 3, Math.max(1, dmg * 0.1));
      o.afflict('poison', 3, Math.max(1, dmg * 0.08));
      o.afflict('slow', 2.5, 0.55);
      bonusHit(game, o, dmg * 0.4);
    }
    mend(game, 0.04);
  },
});

/**
 * Sobekar's four rare drops, each with a proc of its own (keyed by the item, as the legendary swords are).
 * River water, sail colours and scalding steam: none of them looks like another boss's.
 */
const SOBEK_FX = { water: 0x3aa8c8, waterHi: 0x9ae4f0, waterLo: 0x1c6a8c, foam: 0xeafcff, sail: 0xe87a26, sailHi: 0xf8a83c, rim: 0xb81e1a, bar: 0x2e4470, bone: 0xf0e8d0, boneLo: 0xb8a884, blood: 0x8e2a34, steam: 0xf4ece0 };
Object.assign(FIRE, {
  // Sailcrest Aegis. The sail flares on the hunter's arm: steam bursts in a ring round THEM, not round the foe.
  sobekaraegis(game, m, dmg, x, y, z) {
    const v = game.vfx, S = SOBEK_FX, p = game.player;
    const px = p?.pos?.x ?? x, pz = p?.pos?.z ?? z;
    const gy = game.world.heightAt(px, pz), py = p?.pos?.y ?? gy;
    // The sail's colours go out along the ground, then the steam follows.
    v.ring(px, gy + 0.12, pz, { color: S.sail, r0: 0.4, r1: 3.6, life: 0.4, thick: 0.2, fill: 0.12 });
    v.ring(px, gy + 0.15, pz, { color: S.bar, r0: 0.3, r1: 3.1, life: 0.45, thick: 0.1, delay: 0.05 });
    v.ring(px, gy + 0.18, pz, { color: S.steam, r0: 0.6, r1: 3.8, life: 0.6, thick: 0.34, delay: 0.1 });
    // Seven spines of light stand up round the hunter like the fan of the sail, steam boiling up between them.
    for (let i = 0; i < v.n(7); i++) {
      const a = (i / 7) * TAU + 0.2;
      v.prism(px + Math.cos(a) * 1.5, gy, pz + Math.sin(a) * 1.5, { w: 0.16, h: 2.2 + (i % 3) * 0.5, segs: 3, color: i % 2 ? S.sailHi : S.rim, core: S.bone, rise: 0.05 + i * 0.012, hold: 0.2, fall: 0.4, taper: 0.2, tilt: 0.35, alpha: 0.8 });
    }
    for (let i = 0; i < v.n(16); i++) {
      const a = (i / 16) * TAU, r = 1.2 + (i % 4) * 0.6;
      v.spark(px + Math.cos(a) * r, gy + 0.2, pz + Math.sin(a) * r, Math.cos(a) * 1.6, 2.6 + (i % 3), Math.sin(a) * 1.6, i % 3 ? S.steam : S.sailHi, 0.26, 0.9, -1.5, 0.9);
    }
    v.plume(px, gy + 0.3, pz, { color: [S.steam, 0xd8cfc0], count: 12, spread: 2.2, out: 1.8, up: 1.6, size: 0.9, life: 1.3, ring: true });
    v.glow(px, py + 1, pz, S.sailHi, 2.6, 0.4, { grow: 0.7 });
    game.audio?.tone?.(180, 0.5, 'sawtooth', 0.05, 3);
    m.afflict('burn', 4, Math.max(1, dmg * 0.14));
    const hit = (game.monsters || []).filter((o) => o !== m && !o.dead && Math.hypot(o.x - px, o.z - pz) <= 3.8);
    for (const o of hit) { o.afflict('burn', 4, Math.max(1, dmg * 0.12)); bonusHit(game, o, dmg * 0.4); }
    mend(game, 0.05);
  },
  // Riverfang. The fang bites and rolls: a spiral of water and blood winds round the foe, as Sobekar rolls his catch.
  sobekarfang(game, m, dmg, x, y, z) {
    const v = game.vfx, S = SOBEK_FX, gy = game.world.heightAt(x, z);
    // Two jaws of fangs snap shut on the foe from either side.
    for (const s of [-1, 1]) for (let i = 0; i < v.n(5); i++) {
      const off = (i - 2) * 0.32;
      if (s < 0) v.prism(x + off, y - 1.1, z, { w: 0.13, h: 0.9, segs: 3, color: S.bone, core: 0xffffff, solid: true, kind: 'rock', rise: 0.04, hold: 0.16, fall: 0.25, taper: 0.1 });
      v.spark(x + off, y + s * 0.9, z, 0, -s * 5, 0, S.bone, 0.14, 0.3, 0, 0.9);
    }
    // The roll: three rings turning on different axes, and a helix of water and blood thrown off it.
    v.ring(x, y, z, { axis: 'cam', color: S.waterHi, r0: 0.3, r1: 1.7, life: 0.4, thick: 0.14 });
    v.ring(x, y, z, { axis: 'cam', color: S.blood, r0: 0.2, r1: 1.3, life: 0.5, thick: 0.1, delay: 0.08 });
    v.ring(x, gy + 0.12, z, { color: S.water, r0: 0.3, r1: 2.2, life: 0.45, thick: 0.16, fill: 0.14 });
    for (let i = 0; i < v.n(18); i++) {
      const a = (i / 18) * TAU * 2, h = -0.8 + (i / 18) * 2;
      v.spark(x + Math.cos(a) * 0.9, y + h, z + Math.sin(a) * 0.9, -Math.sin(a) * 5, 0.6, Math.cos(a) * 5, i % 3 === 0 ? S.blood : i % 3 === 1 ? S.waterHi : S.water, 0.16, 0.6, 3, 0.9);
    }
    v.glow(x, y, z, S.waterHi, 1.6, 0.26, { grow: 0.6 });
    game.audio?.tone?.(130, 0.35, 'square', 0.05, 6);
    // A bleed (the game's poison: damage over time) and a brief slow while it reels.
    m.afflict('poison', 6, Math.max(1, dmg * 0.2));
    m.afflict('slow', 1.5, 0.5);
  },
  // Spinebow. A fan of bone spines flies out past the arrow and goes through everything round the foe.
  sobekarbow(game, m, dmg, x, y, z) {
    const v = game.vfx, S = SOBEK_FX, p = game.player;
    const dx = x - (p?.pos?.x ?? x), dz = z - (p?.pos?.z ?? z + 1), d = Math.hypot(dx, dz) || 1;
    const fx = dx / d, fz = dz / d;
    // Seven spines in a fan, tallest in the middle like the sail, each trailing a streak of its membrane.
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.2, ca = Math.cos(a), sa = Math.sin(a);
      const ux = fx * ca - fz * sa, uz = fx * sa + fz * ca;
      const sx = x - ux * 2.6, sz = z - uz * 2.6, sy = y + 0.2 + (3 - Math.abs(i - 3)) * 0.12;
      v.streak({ x: sx, y: sy, z: sz }, { x: x + ux * 2.4, y, z: z + uz * 2.4 }, { color: i % 2 ? S.bone : S.sailHi, width: 0.09, life: 0.26 });
      v.spark(sx, sy, sz, ux * 22, 0.4, uz * 22, S.bone, 0.2, 0.24, 0, 0.95);
      v.spark(sx, sy, sz, ux * 17, 0.6, uz * 17, i % 2 ? S.sailHi : S.bar, 0.16, 0.3, 0, 0.8);
    }
    // Where they land: a sail-coloured flash and splinters of bone.
    v.ring(x, y, z, { axis: 'cam', color: S.sailHi, r0: 0.2, r1: 1.5, life: 0.3, thick: 0.12 });
    v.ring(x, game.world.heightAt(x, z) + 0.12, z, { color: S.bone, r0: 0.3, r1: 3.4, life: 0.4, thick: 0.1, fill: 0.08 });
    for (let i = 0; i < v.n(10); i++) {
      const a = (i / 10) * TAU;
      v.spark(x, y, z, Math.cos(a) * 4 + fx * 3, 2 + (i % 3), Math.sin(a) * 4 + fz * 3, i % 2 ? S.bone : S.boneLo, 0.12, 0.6, 12, 0.9);
    }
    v.glow(x, y, z, S.sail, 1.8, 0.24, { grow: 0.5 });
    game.audio?.tone?.(520, 0.18, 'triangle', 0.05, 8);
    for (const o of near(game, m, 3.6)) {
      v.prism(o.x, o.y + 0.2, o.z, { w: 0.12, h: 1.8, segs: 3, color: S.bone, core: 0xffffff, solid: true, kind: 'rock', rise: 0.04, hold: 0.14, fall: 0.3, taper: 0.1, tilt: 0.5 });
      bonusHit(game, o, dmg * 0.5);
    }
  },
  // Riptide Quiver. The arrow carries the river: a wave breaks over the foe and drags at everything near it.
  sobekarquiver(game, m, dmg, x, y, z) {
    const v = game.vfx, S = SOBEK_FX, gy = game.world.heightAt(x, z);
    // The wave: a column of water thrown up under the foe, rings of current running out and back.
    v.prism(x, gy, z, { w: 0.9, h: 3.2, segs: 5, color: S.water, core: S.foam, rise: 0.08, hold: 0.16, fall: 0.45, taper: 0.5, alpha: 0.6 });
    for (let i = 0; i < 3; i++) v.ring(x, gy + 0.12 + i * 0.02, z, { color: i === 1 ? S.foam : i ? S.waterLo : S.water, r0: 0.3, r1: 3.6 - i * 0.7, life: 0.5, thick: 0.2 - i * 0.04, delay: i * 0.07, fill: i ? 0 : 0.16 });
    // The undertow: droplets pulled in a spiral toward the foe.
    for (let i = 0; i < v.n(16); i++) {
      const a = (i / 16) * TAU, r = 3.2;
      v.spark(x + Math.cos(a) * r, gy + 0.3 + (i % 3) * 0.3, z + Math.sin(a) * r, -Math.cos(a) * 6 - Math.sin(a) * 3, 1.5, -Math.sin(a) * 6 + Math.cos(a) * 3, i % 2 ? S.waterHi : S.foam, 0.16, 0.5, 4, 0.9);
    }
    for (let i = 0; i < v.n(8); i++) {
      const a = (i / 8) * TAU + 0.4;
      v.spark(x, gy + 0.4, z, Math.cos(a) * 2.5, 6 + (i % 3) * 1.5, Math.sin(a) * 2.5, S.foam, 0.2, 0.8, 14, 0.9);
    }
    v.glow(x, y, z, S.waterHi, 2.2, 0.3, { grow: 0.7 });
    game.audio?.tone?.(90, 0.5, 'sine', 0.07, 4);
    m.afflict('slow', 3.5, 0.5);
    for (const o of near(game, m, 3.6)) { o.afflict('slow', 2.5, 0.6); bonusHit(game, o, dmg * 0.35); }
  },
});

Object.assign(FIRE, greatProcs({ near, bonusHit, mend }));

// The Starfall Orrery's and Castle Sangrave's twenty (src/systems/grandProcs.js).
Object.assign(FIRE, grandProcs({ near, nearest, chest, bonusHit, mend }));

// The Rimewake's and the Dry Cistern's six (src/systems/lowProcs.js).
Object.assign(FIRE, lowProcs({ near, nearest, chest, bonusHit }));

// The Undercap's and the Squibworks' six (src/systems/lowCasProcs.js).
Object.assign(FIRE, lowCasProcs({ near, nearest, chest, bonusHit }));

// The Midnight Carnival's five (src/systems/carnivalProcs.js).
Object.assign(FIRE, carnivalProcs({ near, nearest, chest, bonusHit }));

// The Unwritten Tale's five (src/systems/storybookProcs.js).
Object.assign(FIRE, storybookProcs({ near, nearest, chest, bonusHit }));

// Gidra's three raids, eight each.
for (const procs of [prismProcs, jadeProcs, boneProcs]) Object.assign(FIRE, procs({ near, nearest, chest, bonusHit }));

/** Fires one monster's proc on m. Returns false if there is no such proc. */
export function fireRareProc(game, monster, m, dmg) {
  const def = RARE_PROCS[monster];
  if (!def || !FIRE[monster] || !m || m.dead) return false;
  const x = m.x, y = m.y + 1 + (m.hover || 0), z = m.z;
  game._rareProc = true;
  try {
    // The bonus hit lands first: its flinch would otherwise overwrite the proc's stun.
    bonusHit(game, m, dmg * def.bonus);
    if (!m.dead) FIRE[monster](game, m, dmg, x, y, z);
  } finally { game._rareProc = false; }
  // Every hunter nearby sees it too (src/net/hunterFx.js); another hunter's stand-in game has no mmo.
  const r2 = (v) => Math.round(v * 100) / 100;
  game.mmo?.sendHunterFx?.({ k: 'rare', a: monster, ...(m.serverId ? { m: String(m.serverId) } : {}), p: [r2(x), r2(y), r2(z)] });
  game.hud?.floatText?.(...game.screenOf(x, y + 0.9, z), def.name, 'crit');
  return true;
}

/** Called for every landed weapon or spell hit: rolls each rare-drop item the hunter carries. */
export function rollRareProcs(game, m, dmg, rand = Math.random) {
  if (game._rareProc) return null;
  const weapon = (game.items || []).find((it) => it && it._equippedWeapon)?.id;
  const worn = Object.values(game.progress?.data?.armor || {}).filter(Boolean);
  for (const [monster, chance] of Object.entries(procChances(weapon, worn))) {
    if (rand() < chance && fireRareProc(game, monster, m, dmg)) return monster;
  }
  return null;
}
