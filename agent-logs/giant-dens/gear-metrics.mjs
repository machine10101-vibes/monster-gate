// Voxel counts, glow counts, bounds and grip origins of the gear of the Titan's Fold and the Emberdeep, as JSON.
// Run before and after an art pass to see that no grip moved and no piece grew past its budget:
//   node agent-logs/giant-dens/gear-metrics.mjs > before.json
import { buildWeaponVoxels, buildShieldModel, buildNecklaceModel, buildCapeModel } from '../../src/entities/weaponModels.js';
import { buildRingModel } from '../../src/entities/ringModels.js';
import { painterFor } from '../../src/entities/armorSets.js';
import { VoxelModel } from '../../src/engine/voxel.js';

const GLOW = 0x2000000;
const stat = (v) => {
  let n = 0, g = 0;
  for (let i = 0; i < v.M.data.length; i++) if (v.M.data[i]) { n++; if (v.M.data[i] & GLOW) g++; }
  return { n, g, dim: [v.M.sx, v.M.sy, v.M.sz], o: [v.ox, v.oy, v.oz], size: v.size };
};
const out = {};
for (const p of ['cyc', 'magma']) for (const t of ['sword', 'dagger', 'hammer', 'hammer_twohand', 'staff', 'bow']) out[p + t] = stat(buildWeaponVoxels(p + t));
for (const id of ['urgothmaul', 'brakkscythe', 'mograstaff', 'kharzulmaul', 'asharawand']) out[id] = stat(buildWeaponVoxels(id));
for (const id of ['cyclopsset', 'magmaset', 'skorrshield']) out[`shield ${id}`] = stat(buildShieldModel(id));
for (const id of ['urgotheye', 'mountainheart']) { out[id] = stat(buildNecklaceModel(id, false)); out[`${id} worn`] = stat(buildNecklaceModel(id, true)); }
out.kharzulring = stat(buildRingModel('kharzulring'));
out.urgothmantle = stat(buildCapeModel('urgothmantle'));
for (const id of ['cyclopsset', 'magmaset']) {
  const p = painterFor(id);
  const H = new VoxelModel(20, 24, 20), T = new VoxelModel(26, 56, 18), A = new VoxelModel(14, 30, 14), L = new VoxelModel(14, 30, 16), B = new VoxelModel(14, 30, 16);
  p.paintHelm(H, (r) => r + 1);
  p.paintChest(T, (y) => y + 16);
  p.paintArm(A, (x, y, z, c, g) => A.set(x, y, z, c, g));
  p.paintLeg((x, y, z, c, g) => L.set(x, y, z, c, g), { legs: true, boots: false });
  p.paintLeg((x, y, z, c, g) => B.set(x, y, z, c, g), { legs: false, boots: true });
  for (const [k, M] of Object.entries({ helm: H, chest: T, arms: A, legs: L, boots: B })) { const s = stat({ M }); out[`${id} ${k}`] = { n: s.n, g: s.g }; }
}
console.log(JSON.stringify(out, null, 1));
