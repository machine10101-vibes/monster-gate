import { PAGES } from '../entities/grand/taleTurns.js';

/**
 * What the gear of the Unwritten Tale calls down on a hit (src/data/midCasGear.js): one for each of its five bosses, drawn
 * from what that boss does itself (src/data/midCasBosses.js). src/systems/rareProcs.js adds these to its own and hands over
 * the helpers they share. (x, y, z) is the struck monster's chest.
 */
const TAU = Math.PI * 2;
/** `n` places round a spot, `r` out: fn(x, z, angle, i). */
const round = (n, x, z, r, fn, turn = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; fn(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i); } };
const PAPER = 0xe4dcc8, CREAM = 0xc8bea4, INK = 0x10121c, WET = 0x4a7cf0, RED = 0xd8322c, GOLD = 0xffd88a, BONE = 0xe8e0cc;

export function storybookProcs({ near, nearest, chest, bonusHit }) {
  const ground = (game, x, z) => game.world.heightAt(x, z);
  const call = (v, name, x, y, z, o) => v.rise(`tale-${name}`, PAGES[name], x, y, z, o);
  /** The way from the hunter to the foe, as an angle about y. */
  const facing = (game, x, z) => { const p = game.player?.pos; return p ? Math.atan2(x - p.x, z - p.z) : 0; };
  return {
    // Fold Flat: there was a page under it, creased down the middle; and it shuts.
    foldedknight(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), yaw = facing(game, x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      call(v, 'leaf', x, gy + 0.03, z, { size: 1.15, life: 0.34, deep: 0, yaw });
      call(v, 'shut', x, gy, z, { size: 1.05, life: 0.95, delay: 0.16, deep: 0.4, yaw });
      // The two halves coming up, a line of light along the edge of each.
      for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const a = (i / 3) * 1.3, o = k * Math.cos(a) * 1.5, h = gy + Math.sin(a) * 1.5 + 0.1; v.streak({ x: x + c * o - s * 1.1, y: h, z: z - s * o - c * 1.1 }, { x: x + c * o + s * 1.1, y: h, z: z - s * o + c * 1.1 }, { color: PAPER, width: 0.12, life: 0.12 + i * 0.05 }); }
      v.glow(x, y, z, PAPER, 1.5, 0.2, { grow: 0.7, delay: 0.16 });
      v.ring(x, gy + 0.12, z, { color: PAPER, r0: 0.4, r1: 2.5, life: 0.34, thick: 0.14, delay: 0.16 });
      v.debris(x, y, z, { color: [PAPER, CREAM, 0x9c2420], count: 12, speed: 3, up: 3.4, size: [0.05, 0.13] });
      m.afflict('stun', 0.7, 0);
    },
    // Spilt Ink: whatever goes out on the one side goes out on the other, as when a page is shut on a blot.
    inkblot(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), yaw = facing(game, x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < 6; i++) {
        const out = 1.6 + (i % 3) * 1.1, along = (i - 2.5) * 0.9, up = 4.6 - (i % 3) * 0.8;
        for (const k of [-1, 1]) {
          const vx = c * k * out + s * along, vz = -s * k * out + c * along, life = 0.62;
          call(v, 'drop', x, y, z, { size: 0.9 + (i % 2) * 0.5, life, yaw: Math.atan2(vx, vz), tilt: -0.6, vel: [vx * 1.5, up, vz * 1.5], fall: 8.5 });
          v.scorch(x + vx * 0.95, z + vz * 0.95, 0.34 + (i % 3) * 0.16, INK, 0.85, 3.4);
          v.spark(x, y, z, vx * 1.9, up * 0.8, vz * 1.9, WET, 0.1, 0.55, 8, 0.6);
        }
      }
      v.scorch(x, z, 1.25, INK, 0.9, 3.8);
      v.plume(x, y - 0.2, z, { color: [INK, 0x1e2438], count: 10, spread: 0.4, out: 2, up: 1, size: 0.5, life: 0.7 });
      v.ring(x, gy + 0.12, z, { color: WET, r0: 0.3, r1: 3, life: 0.4, thick: 0.14 });
      m.afflict('poison', 4, Math.max(1, dmg * 0.13));
      m.afflict('slow', 2.5, 0.55);
      for (const o of near(game, m, 3)) o.afflict('slow', 2.5, 0.55);
    },
    // Discovered Check: the piece that was standing in the way has moved, and there is the rook.
    paperqueen(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), yaw = facing(game, x, z), dir = [[Math.sin(yaw), Math.cos(yaw)], [Math.cos(yaw), -Math.sin(yaw)]], far = 5;
      v.streak({ x, y: gy + 7, z }, { x, y: gy + 0.6, z }, { color: BONE, width: 0.5, life: 0.24 });
      call(v, 'rook', x, gy, z, { size: 1.25, life: 1.1, deep: -4, yaw });
      v.glow(x, gy + 0.4, z, BONE, 2.2, 0.2, { grow: 1, delay: 0.12 });
      v.ring(x, gy + 0.12, z, { color: BONE, r0: 0.4, r1: 2.2, life: 0.32, thick: 0.18, fill: 0.12, delay: 0.1 });
      v.plume(x, gy + 0.2, z, { color: [CREAM, 0x8a8270], count: 9, ring: true, spread: 0.5, out: 3, up: 0.5, size: 0.5, life: 0.7 });
      // Its squares light up, along the rank and along the file.
      for (const [dx, dz] of dir) for (const k of [-1, 1]) for (let i = 1; i <= far; i++) { const px = x + dx * i * k, pz = z + dz * i * k; call(v, i & 1 ? 'red' : 'white', px, ground(game, px, pz) + 0.02, pz, { life: 0.72, delay: 0.12 + i * 0.03, deep: 1, yaw }); }
      m.afflict('stun', 0.7, 0);
      for (const o of near(game, m, far)) {
        const u = o.x - m.x, w = o.z - m.z;
        if (dir.some(([dx, dz]) => Math.abs(u * dz - w * dx) < 1)) { const at = chest(o); v.glow(at.x, at.y, at.z, RED, 1.1, 0.3, { grow: 0.6, delay: 0.24 }); bonusHit(game, o, dmg * 0.35); }
      }
    },
    // Paper Cranes: in at the front and out at the back, and on to whoever is next.
    cranewyrm(game, m, dmg, x, y, z) {
      const v = game.vfx, yaw = facing(game, x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < 9; i++) {
        const side = ((i % 3) - 1) * 0.55, h = ((i * 5) % 9) * 0.13 - 0.5, turn = yaw + side * -0.28, speed = 9 + (i % 4), life = 0.62, late = i * 0.035;
        call(v, 'crane', x + c * side - s * speed * life * 0.45, y + h, z - s * side - c * speed * life * 0.45, { size: 0.46 + (i % 3) * 0.08, life, delay: late, yaw: turn, flap: 4.5, vel: [Math.sin(turn) * speed, 0.7, Math.cos(turn) * speed] });
      }
      v.streak({ x: x - s * 2.4, y, z: z - c * 2.4 }, { x: x + s * 2.4, y: y + 0.3, z: z + c * 2.4 }, { color: RED, width: 0.07, life: 0.5, white: 0.2 });
      v.glow(x, y, z, PAPER, 1.3, 0.24, { grow: 0.6, delay: 0.16 });
      v.debris(x, y, z, { color: [PAPER, CREAM], count: 9, speed: 2.6, up: 3, size: [0.05, 0.11] });
      nearest(game, m, 7).slice(0, 2).forEach((o) => {
        const to = chest(o), life = 0.5, yawTo = Math.atan2(to.x - x, to.z - z);
        for (let i = 0; i < 3; i++) call(v, 'crane', x, y + (i - 1) * 0.24, z, { size: 0.46, life, delay: 0.26 + i * 0.06, yaw: yawTo, flap: 4.5, vel: [((to.x - x) / life) * 1.1, ((to.y - y) / life) * 1.1, ((to.z - z) / life) * 1.1] });
        // The thread they are strung on.
        v.streak({ x, y, z }, to, { color: RED, width: 0.06, life: 0.6, white: 0.2 });
        v.glow(to.x, to.y, to.z, PAPER, 1, 0.3, { grow: 0.6, delay: 0.6 });
        bonusHit(game, o, dmg * 0.35);
      });
    },
    // Struck Out: one red line, ruled straight through it. And a full stop.
    unfinished(game, m, dmg, x, y, z) {
      const v = game.vfx, gy = ground(game, x, z), yaw = facing(game, x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      for (const [w, l, t] of [[0.34, 2.3, 0.42], [0.13, 2.7, 0.7]]) v.streak({ x: x - c * l - s * 0.4, y: y + 0.24, z: z + s * l - c * 0.4 }, { x: x + c * l - s * 0.4, y: y - 0.12, z: z - s * l - c * 0.4 }, { color: RED, width: w, life: t, white: 0.15 });
      for (let i = 0; i < v.n(10); i++) { const o = (i / 9 - 0.5) * 4.6; v.spark(x + c * o - s * 0.4, y + 0.1, z - s * o - c * 0.4, c * 2.4, 0.9 + (i % 3) * 0.6, -s * 2.4, i % 3 ? RED : GOLD, 0.11, 0.55, 5, 0.8); }
      // It comes down out of nowhere, round, black and final.
      call(v, 'stop', x, gy, z, { size: 1.15, life: 0.9, delay: 0.22, deep: -5, yaw });
      v.glow(x, gy + 0.5, z, WET, 2.2, 0.26, { grow: 1, delay: 0.34 });
      v.ring(x, gy + 0.12, z, { color: WET, r0: 0.4, r1: 3.4, life: 0.42, thick: 0.18, fill: 0.1, delay: 0.34 });
      v.scorch(x, z, 1.8, INK, 0.9, 3.8);
      round(8, x, z, 1.5, (px, pz, a, i) => { call(v, 'drop', x, gy + 0.3, z, { size: 0.9 + (i % 3) * 0.3, life: 0.5, delay: 0.34, yaw: a, vel: [Math.cos(a) * 4.4, 3.4, Math.sin(a) * 4.4], fall: 7 }); v.scorch(px + Math.cos(a) * 0.7, pz + Math.sin(a) * 0.7, 0.24 + (i % 3) * 0.1, INK, 0.85, 3.4); });
      m.afflict('slow', 2.5, 0.55);
      for (const o of near(game, m, 3.4)) o.afflict('slow', 2.5, 0.55);
    },
  };
}
