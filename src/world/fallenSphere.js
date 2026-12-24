import {
  SPHERE, buildBentRing, buildCrater, buildFallenSphere, buildShell, buildStarGlass, buildTurf,
} from './orreryProps.js';

/**
 * The Fallen Sphere, in the high meadows (pads in src/data/casindora.js): a world of brass and enamel as big as a house,
 * come down through the sky and broken open, the rune gate down to the Starfall Orrery standing in the break. `o` is what
 * src/world/casindoraDress.js hands its pads: tile-local places.
 */
let models = null;
const M = () => (models ||= {
  sphere: buildFallenSphere(),
  crater: buildCrater(15.4),
  turf: [buildTurf(1, 4.6), buildTurf(2, 3.8), buildTurf(3, 5.2)],
  shells: [buildShell(1, 3), buildShell(2, 2.2), buildShell(3, 3.6)],
  rings: [buildBentRing(4.6, 1), buildBentRing(3.4, 3)],
  glass: [buildStarGlass(1), buildStarGlass(2), buildStarGlass(3)],
});

export function dressFallenSphere({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = M();
  // The gate stands five metres south of the middle of the pad, in the break, and looks south.
  const gz = lz + 5;
  const sz = gz - SPHERE.gate;
  const base = yAt(lx, gz);
  put(m.crater, lx, sz + 1.6, 0, 1, { y: base + 0.05 });
  put(m.sphere, lx, sz, 0, 1, { y: base - 0.04 });
  claim(lx, sz, 12);
  // Nobody walks into it: its foot at the grass, and the plates at each side of the gate.
  const foot = Math.sqrt(SPHERE.R ** 2 - SPHERE.up ** 2) + 0.7;
  for (let k = 0; k <= 16; k++) {
    const a = Math.PI * (0.89 + (k / 16) * 1.22);
    ctx.circle(WX + lx + Math.cos(a) * foot, WZ + sz + Math.sin(a) * foot, 1.5);
  }
  // The bank of turf about it, open to the south where a hunter walks up.
  for (let k = 0; k < 13; k++) {
    const a = Math.PI * (0.78 + (k / 12) * 1.44);
    const r = 12.6 + Math.sin(k * 2.3) * 0.7;
    const [x, z] = [lx + Math.cos(a) * r, sz + 1 + Math.sin(a) * r];
    solid(m.turf[k % 3], x, z, Math.atan2(lx - x, sz + 1 - z), 1 + Math.sin(k * 1.7) * 0.12, 1.5);
  }
  // Pieces of its own sky and sea, where they came down.
  [[-8.6, 9.4, 0, 0.5], [9.6, 8.2, 2, -0.6], [-13.4, 12.6, 1, 0.9], [13.8, 13.4, 1, -0.3], [6.8, 14.6, 1, 0.4]].forEach(([dx, dz, k, yaw]) => solid(m.shells[k], lx + dx, lz + dz, yaw, 1, 1.2, { y: yAt(lx + dx, lz + dz) - 0.3 }));
  solid(m.rings[0], lx - 14.6, lz + 4.4, 0.7, 1, 0, { y: base - 0.2 });
  solid(m.rings[1], lx + 14.8, lz + 5, -0.5, 1, 0, { y: base - 0.2 });
  for (const [cx, cz, R, yaw] of [[-14.6, 4.4, 4.6, 0.7], [14.8, 5, 3.4, -0.5]]) for (const s of [-1, 1]) ctx.circle(WX + lx + cx + Math.cos(yaw) * R * s, WZ + lz + cz - Math.sin(yaw) * R * s, 0.7);
  [[-5.4, 6.8, 0, 1], [5.6, 7.4, 1, 1.1], [-6.4, 13.6, 2, 0.8], [10.6, 11.8, 0, 0.8], [-10.8, 7.2, 1, 0.9], [4.6, 11.2, 2, 0.7]].forEach(([dx, dz, k, scale]) => solid(m.glass[k], lx + dx, lz + dz, dx, scale, 0.7));
}
