// Triangle and mesh counts of the Last Sheaf's models, in node: node agent-logs/sheaf-art/tris.mjs
import { buildGrimthresh } from '../../src/entities/grimthresh.js';
import { buildBale } from '../../src/entities/grimthreshForm.js';
import { buildStrawling } from '../../src/entities/strawling.js';
const count = (root) => {
  let meshes = 0;
  let tris = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += o.geometry.index.count / 3;
  });
  return { tris, meshes };
};
const t0 = Date.now();
console.log('grimthresh', JSON.stringify(count(buildGrimthresh().root)), 'body only', buildGrimthresh().tris);
console.log('strawling', JSON.stringify(count(buildStrawling().root)));
console.log('crow', JSON.stringify(count(buildGrimthresh().parts.crows[0].g)));
console.log('bale', JSON.stringify(count(buildBale())));
console.log('ms', Date.now() - t0);
