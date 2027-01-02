import { TURNS } from '../entities/grand/carnivalTurns.js';

/**
 * What the gear of the Midnight Carnival calls down on a hit (src/data/midCasGear.js): one turn for each of its five
 * bosses, done the way that boss does it (src/data/midCasBosses.js). src/systems/rareProcs.js adds these to its own and hands over the helpers
 * they share. (x, y, z) is the struck monster's chest.
 */
const TAU = Math.PI * 2;
/** `n` places round a spot, `r` out: fn(x, z, angle, i). */
const round = (n, x, z, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; fn(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i); } };
const BULB = 0xffc860, WHITE = 0xfff0b8, GILT = 0xffd880, RED = 0xd8484a, CREAM = 0xe0d0a8, FIRE = 0xff8a2a, MAGENTA = 0xff4a9a, MOON = 0xb8d8ff, DUST = 0xc8b48a;

export function carnivalProcs({ near, nearest, chest, bonusHit }) {
  const ground = (game, x, z) => game.world.heightAt(x, z);
  const up = (v, name, x, y, z, o) => v.rise(`carnival-${name}`, TURNS[name], x, y, z, o);
  /** Which way a thing at the foe looks to face the hunter. */
  const toward = (game, x, z) => { const p = game.player?.pos; return p ? Math.atan2(p.x - x, p.z - z) : 0; };
  const dot = (dmg, k) => Math.max(1, dmg * k);
  return {
    // Ring the Bell: the puck goes up through the foe and there is a bell at the top.
    strongman(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), top = gy + 2.7;
      up(v, 'puck', x, gy + 0.1, z, { size: 1.1, life: 0.24, vel: [0, 11, 0] });
      v.streak({ x, y: gy + 0.1, z }, { x, y: top, z }, { color: RED, width: 0.34, life: 0.3 });
      // The lamps up the tower come on as it passes.
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) v.glow(x + s * 0.55, gy + 0.3 + i * 0.44, z, i < 4 ? BULB : WHITE, 0.34, 0.5, { delay: i * 0.035 });
      up(v, 'bell', x, top, z, { size: 0.9, life: 1, deep: 0, tilt: 0.24, lean: 1 });
      v.glow(x, top + 0.5, z, WHITE, 2, 0.22, { grow: 0.8, delay: 0.22 });
      for (let i = 0; i < 3; i++) v.ring(x, top + 0.5, z, { axis: 'cam', color: i ? GILT : WHITE, r0: 0.4, r1: 1.7 + i * 0.5, life: 0.36, thick: 0.1, delay: 0.22 + i * 0.09 });
      for (let i = 0; i < 2; i++) v.ring(x, gy + 0.12, z, { color: GILT, r0: 0.3, r1: 3.2, life: 0.42, thick: 0.16, fill: 0.08, delay: 0.24 + i * 0.12 });
      v.debris(x, gy + 0.1, z, { color: [0x80583a, CREAM, 0x8c2028], count: 9, speed: 3, up: 5, size: [0.06, 0.14] });
      game.audio?.tone?.(1180, 0.9, 'sine', 0.06, -30);
      m.afflict('stun', 0.8, 0);
      for (const o of near(game, m, 3.2)) bonusHit(game, o, dmg * 0.35);
    },
    // Roundabout: four horses on their poles, out of the one corner of a square and off at the next.
    dapplegrin(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), R = 2, speed = 8.6, life = 0.52;
      for (let lap = 0; lap < 2; lap++) round(4, x, z, R, (px, pz, a, i) => {
        const [tx, tz] = [-Math.sin(a), Math.cos(a)], far = speed * life * 0.5;
        up(v, 'horse', px - tx * far, gy + 0.05 + (i & 1) * 0.16, pz - tz * far, { size: 0.64, life, delay: lap * 0.34, yaw: Math.atan2(tx, tz), vel: [tx * speed, 1.5, tz * speed], fall: 2.9 });
        v.plume(px, gy + 0.15, pz, { color: [DUST, 0x8a7654], count: 3, spread: 0.4, out: 0.7, up: 0.7, size: 0.45, life: 0.7 });
      }, lap * Math.PI / 4 + 0.3);
      v.ring(x, gy + 0.12, z, { color: GILT, r0: R + 0.5, r1: R + 0.2, life: 0.8, thick: 0.1 });
      // The lamps of the canopy, going the other way.
      round(10, x, z, 1.9, (px, pz, a, i) => v.glow(px, gy + 2.6, pz, i % 3 ? BULB : MAGENTA, 0.36, 0.5, { delay: (10 - i) * 0.04 }));
      m.afflict('slow', 3, 0.5);
      for (const o of near(game, m, 3.2)) { o.afflict('slow', 1.5, 0.65); bonusHit(game, o, dmg * 0.35); }
    },
    // The Third Card: a star, a moon, and then the other one.
    pennyseer(game, m, dmg, x, y, z) {
      const v = game.vfx, yaw = toward(game, x, z), c = Math.cos(yaw), s = Math.sin(yaw), h = y + 1;
      ['cardstar', 'cardmoon', 'cardbad'].forEach((name, i) => {
        const o = (i - 1) * 1.08, px = x + c * o, pz = z - s * o, late = i * 0.13;
        up(v, name, px, h + (i === 2 ? 0.16 : 0), pz, { size: i === 2 ? 0.74 : 0.62, life: 1.15 - late * 0.5, delay: late, yaw, deep: 0.4 });
        v.glow(px, h + 0.5, pz, [GILT, MOON, MAGENTA][i], i === 2 ? 1.1 : 0.7, 0.26, { grow: 0.5, delay: late });
      });
      const bx = x + c * 1.08, bz = z - s * 1.08;
      // It looks at the foe: a line of pink light down from the eye, and the cold of it closing in.
      for (let i = 0; i <= 7; i++) { const t = i / 7; v.glow(bx + (x - bx) * t, h + 0.75 + (y - h - 0.75) * t, bz + (z - bz) * t, i % 2 ? WHITE : MAGENTA, 0.42, 0.4, { delay: 0.3 + i * 0.012 }); }
      v.glow(x, y, z, MAGENTA, 1.9, 0.5, { grow: 0.4, gain: 0.7, delay: 0.36 });
      round(7, x, z, 1, (px, pz, a, i) => v.spark(px, y - 0.6 + (i % 3) * 0.4, pz, -Math.cos(a), 1.2, -Math.sin(a), i % 2 ? GILT : MAGENTA, 0.15, 1, -0.4, 0.9));
      v.ring(x, y, z, { axis: 'cam', color: MAGENTA, r0: 1.4, r1: 0.2, life: 0.4, thick: 0.12, delay: 0.26 });
      m.afflict('slow', 4, 0.35);
      // What it costs the foe comes back to the hunter: a few blue lights, and a little mana.
      const p = game.player;
      if (p?.pos && !p.dead && p.maxMana) {
        for (let i = 0; i < 6; i++) { const t = (i + 1) / 7; v.glow(x + (p.pos.x - x) * t, y + 0.2 + Math.sin(t * Math.PI) * 0.7, z + (p.pos.z - z) * t, i & 1 ? MOON : 0x6a9cff, 0.34, 0.34, { delay: 0.3 + i * 0.04 }); }
        p.mana = Math.min(p.maxMana, (p.mana || 0) + Math.max(1, Math.round(p.maxMana * 0.05)));
      }
    },
    // Flaming Clubs: three through the foe, and two of them go on.
    farrows(game, m, dmg, x, y, z) {
      const v = game.vfx, yaw = toward(game, x, z), gy = ground(game, x, z);
      for (let i = 0; i < 3; i++) {
        const a = yaw + (i - 1) * 0.5, [cx, cz] = [Math.sin(a), Math.cos(a)], T = 0.4, late = i * 0.07;
        up(v, 'club', x + cx * 2.8, y - 0.5, z + cz * 2.8, { size: 0.62, life: T + 0.1, delay: late, yaw: a, tilt: 1.2, vel: [-cx * 7, 5, -cz * 7], fall: 12, spin: 16 });
        for (let k = 0; k < 7; k++) { const t = (k / 6) * T; v.glow(x + cx * (2.8 - 7 * t), y - 0.1 + 5 * t - 12 * t * t, z + cz * (2.8 - 7 * t), k % 2 ? FIRE : BULB, 0.5, 0.26, { delay: late + t }); }
      }
      v.glow(x, y, z, FIRE, 1.8, 0.3, { grow: 0.6, delay: 0.14 });
      v.plume(x, y, z, { color: [FIRE, BULB], count: 9, spread: 0.3, out: 2, up: 2.4, size: 0.42, life: 0.5 });
      v.ring(x, gy + 0.12, z, { color: FIRE, r0: 0.3, r1: 1.7, life: 0.34, thick: 0.14 });
      m.afflict('burn', 4, dot(dmg, 0.14));
      nearest(game, m, 7).slice(0, 2).forEach((o, k) => {
        const to = chest(o), T = 0.42, late = 0.2 + k * 0.06, d = [to.x - x, to.y - y, to.z - z];
        up(v, 'club', x, y - 0.4, z, { size: 0.62, life: T + 0.06, delay: late, yaw: Math.atan2(d[0], d[2]), tilt: 1.2, vel: [d[0] / T, d[1] / T + 4.2, d[2] / T], fall: 10, spin: 16 });
        for (let i = 0; i <= 8; i++) { const t = (i / 8) * T; v.glow(x + (d[0] / T) * t, y + (d[1] / T + 4.2) * t - 10 * t * t, z + (d[2] / T) * t, i % 2 ? BULB : FIRE, 0.44, 0.28, { delay: late + t }); }
        v.glow(to.x, to.y, to.z, FIRE, 1.1, 0.3, { grow: 0.6, delay: late + T });
        o.afflict('burn', 3, dot(dmg, 0.1));
        bonusHit(game, o, dmg * 0.35);
      });
    },
    // Show Stopper: every light in the house on the one place, and then the hoop.
    ringmaster(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z);
      round(6, x, z, 2.9, (px, pz, a, i) => {
        const c = i % 2 || i % 3 ? BULB : MAGENTA, late = i * 0.02;
        up(v, 'lamp', px, gy + 3, pz, { size: 0.72, life: 0.95, delay: late, yaw: Math.atan2(x - px, z - pz), deep: 0 });
        v.streak({ x: px + (x - px) * 0.05, y: gy + 3.1, z: pz + (z - pz) * 0.05 }, { x, y: gy + 0.2, z }, { color: i % 2 ? 0x8a7444 : i % 3 ? 0x80602c : 0x7c2850, width: 0.62, life: 0.85, beam: true });
        v.ring(px, gy + 0.1, pz, { color: c, r0: 0.6, r1: 0.7, life: 0.24, thick: 0.1, fill: 0.3, delay: late });
      });
      for (let i = 0; i < 2; i++) v.ring(x, gy + 0.13 + i * 0.02, z, { color: i ? WHITE : BULB, r0: 3, r1: 1, life: 0.36, thick: 0.14, fill: 0.16, delay: i * 0.08 });
      // Down it comes, over the foe's head, and lies burning round its feet.
      up(v, 'hoop', x, gy + 3.6, z, { size: 1.06, life: 0.36, delay: 0.16, vel: [0, -10, 0], spin: 4 });
      up(v, 'hoop', x, gy + 0.05, z, { size: 1.06, life: 0.95, delay: 0.48, deep: 0 });
      round(8, x, z, 1.2, (px, pz, a, i) => {
        v.glow(px, gy + 0.4, pz, i % 2 ? FIRE : BULB, 0.7, 0.6, { delay: 0.48 });
        v.spark(px, gy + 0.5, pz, Math.cos(a) * 1.4, 3 + (i % 3), Math.sin(a) * 1.4, i % 2 ? BULB : FIRE, 0.14, 0.9, 5, 0.9);
      });
      v.ring(x, gy + 0.12, z, { color: FIRE, r0: 1, r1: 3.3, life: 0.4, thick: 0.2, fill: 0.1, delay: 0.46 });
      v.scorch(x, z, 1.5, 0x1a1012, 0.5, 2.6);
      m.afflict('stun', 0.6, 0);
      for (const o of [m, ...near(game, m, 3.2)]) o.afflict('burn', 4, dot(dmg, 0.13));
    },
  };
}
