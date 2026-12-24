// Asks the photo session (serve.mjs) for sets of views. Run: node agent-logs/noreldin-look/views.mjs <set> <outDir> [filter]
//   over : each land from the south-east, whole tile        quad : four closer views of each land
//   at   : one view, args x z [height] [back] [yawDeg]      walk : eye-level views along a line
import { existsSync, mkdirSync } from 'node:fs';
const [set, out, ...rest] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const post = async (path, body) => (await fetch(`http://127.0.0.1:${process.env.PORT || 4390}${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })).text();
const lands = JSON.parse(await post('/eval', "return window.__game.world.lands.filter((l) => l.x0 < 900).map((l) => ({ kind: l.kind || l.role, x0: l.x0, z0: l.z0 }))"));
const pick = rest[0] && set !== 'at' ? lands.filter((l) => rest[0].split(',').some((k) => l.kind.toLowerCase().includes(k.toLowerCase()))) : lands;
const t0 = Date.now(); let n = 0;
const shoot = async (o) => { if (existsSync(o.out) && !process.env.REDO) return; const r = await post('/shot', { w: 960, h: 540, frames: 2, ...o }); n++; console.log(`${Math.round((Date.now() - t0) / 1000)}s`, o.out.split('/').pop(), r.slice(0, 80)); };
if (set === 'over') for (const l of pick) {
  const cx = l.x0 + 72, cz = l.z0 + 72;
  await shoot({ stand: [cx, cz], at: [cx + 70, 95, cz + 125], to: [cx, cz - 6], r: 150, far: 380, hide: true, out: `${out}/over-${l.kind}.jpg` });
}
if (set === 'quad') for (const l of pick) for (const [qi, [qx, qz]] of [[36, 36], [108, 36], [36, 108], [108, 108]].entries()) {
  // QUADS=0,3 takes only those quarters of each land.
  if (process.env.QUADS && !process.env.QUADS.split(',').includes(String(qi))) continue;
  const cx = l.x0 + qx, cz = l.z0 + qz;
  // Alternate the side the camera stands on, so every border is seen from both lands.
  const [dx, dz] = [[-34, 44], [34, 44], [-34, -44], [34, -44]][qi];
  await shoot({ stand: [cx, cz], at: [cx + dx, 30, cz + dz], to: [cx, cz], r: 96, far: 190, out: `${out}/quad-${l.kind}-${qi}.jpg` });
}
if (set === 'at') {
  const [x, z, h = 14, back = 22, yaw = 0, name = `at-${x}-${z}`] = rest.map((v, i) => (i < 5 ? Number(v) : v));
  const a = (yaw * Math.PI) / 180;
  await shoot({ stand: [x, z], at: [x + Math.sin(a) * back, h, z + Math.cos(a) * back], to: [x, z], out: `${out}/${name}.jpg` });
}
console.log('done', n);
