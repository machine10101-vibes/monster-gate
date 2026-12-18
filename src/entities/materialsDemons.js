import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { curvedClaw } from './materialsJungle.js';
import { spike } from './materialsFireSand.js';
import { DEMON } from './demonModel.js';

/** Catalog, bag and Exchange models for the parts of the Lesser and Greater Demons: claw, fang, horn and shackle. */
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const IRON = { lo: 0x1f2126, mid: 0x393c45, hi: 0x6c7078, rust: 0x6b3a1e };

/** A long black claw, soot at the root and pale at the point. */
const demonClaw = (mat) => curvedClaw(mat, { base: DEMON.lesser.skin[2], tip: 0xb9a892, claw: 0x241c1c, clawLo: 0x120e0f }, 1.2, 1.0, 71);

/** A long ivory fang, yellow at the gum. */
const demonFang = (mat) => curvedClaw(mat, { base: 0x8a2a24, tip: 0xfffbea, claw: 0xe9dfc4, clawLo: 0xc4b592 }, 0.95, 0.55, 72);

/** A ridged black horn, pale toward its point. */
const greaterHorn = (mat) => spike(mat, { lo: 0x161112, mid: 0x32282a, tip: 0x9a8a72 }, 26, 73, false);

/** A broken wrist shackle: a riveted iron band lying on its side, with three links of its chain still on the staple. */
function hellShackle(mat) {
  const M = new VoxelModel(34, 12, 22);
  const cx = 10.5;
  const cz = 10.5;
  for (let x = 0; x < 22; x++)
    for (let z = 0; z < 22; z++) {
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
      if (d > 9.6 || d < 6.6) continue;
      // The band was cut through to get it off the wrist.
      if (Math.abs(z + 0.5 - cz) < 1.2 && x < cx) continue;
      const rim = d > 8.6;
      for (let y = 0; y < 7; y++) {
        if (rim && y > 0 && y < 6) continue;
        const rivet = !rim && d > 7.6 && y === 3 && (x + z) % 5 === 0;
        const c = hash3(x, y, z, 74) < 0.1 ? IRON.rust : rivet || y === 0 || y === 6 ? IRON.hi : d < 7.4 ? IRON.lo : IRON.mid;
        M.set(x, y + 1, z, J(c, x, y, z, 75));
      }
    }
  // Three links trail from the staple.
  for (let n = 0; n < 3; n++) {
    const lx = 21 + n * 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const u = Math.round(lx + Math.cos(a) * 2.6);
      const v = Math.sin(a) * 1.7;
      const flat = n % 2 === 0;
      const c = J(n === 2 && i > 5 && i < 9 ? IRON.rust : n % 2 ? IRON.mid : IRON.hi, u, i, n, 76);
      M.set(u, flat ? 2 : Math.round(3 + v), flat ? Math.round(cz + v) : Math.round(cz), c);
    }
  }
  return meshFrom(M, 17, 3, 11, mat, SZ);
}

export const DEMON_MATERIALS = {
  demonclaw: demonClaw,
  demonfang: demonFang,
  greaterhorn: greaterHorn,
  hellshackle: hellShackle,
};
