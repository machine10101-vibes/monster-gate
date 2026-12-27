// Triangle and mesh counts of the Last Sheaf's models, in node: node agent-logs/sheaf-art/tris.mjs
import { buildGrimthresh, buildCrow, buildBale } from '../../src/entities/grimthreshModel.js';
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
console.log('crow perched', JSON.stringify(count(buildCrow(false).root)), 'flying', JSON.stringify(count(buildCrow(true).root)));
console.log('bale', JSON.stringify(count(buildBale())));
console.log('ms', Date.now() - t0);
