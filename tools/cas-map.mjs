#!/usr/bin/env node
/**
 * Casindora from above, as the terrain generator makes it: `node tools/cas-map.mjs out.png [step]`.
 * One pixel per `step` cells (default 2), the sea and the sea tiles included, with hill shading, so the coast,
 * the biome borders and the relief can be judged as a whole. Roads, rivers and lava are stroked from the plan.
 */
import { casMapRaster, casPlan } from '../src/world/casindoraTerrain.js';
import { landMapRgb } from '../src/world/world.js';
import { writePNG } from './terrain-audit.mjs';

const out = process.argv[2] || 'casindora-map.png';
const step = Number(process.argv[3]) || 2;
const it = casMapRaster(step, 64);
let r = it.next();
while (!r.done) r = it.next();
const m = r.value;
const rgb = new Uint8Array(m.w * m.h * 3);
for (let z = 0; z < m.h; z++) {
  for (let x = 0; x < m.w; x++) {
    const i = z * m.w + x;
    let [cr, cg, cb] = landMapRgb(m.top[i], m.water[i] > 0 ? -m.water[i] : m.H[i], m.forest[i]);
    if (!(m.water[i] > 0)) {
      const hx = m.H[z * m.w + Math.min(m.w - 1, x + 1)] - m.H[z * m.w + Math.max(0, x - 1)];
      const hz = m.H[Math.min(m.h - 1, z + 1) * m.w + x] - m.H[Math.max(0, z - 1) * m.w + x];
      const sh = Math.max(0.55, Math.min(1.35, 1 - (hx + hz) * 0.11 / step));
      cr *= sh; cg *= sh; cb *= sh;
    }
    rgb[i * 3] = Math.min(255, cr); rgb[i * 3 + 1] = Math.min(255, cg); rgb[i * 3 + 2] = Math.min(255, cb);
  }
}
const plan = casPlan();
const stroke = (line, half, col) => {
  for (const [X, Z] of line.pts) {
    const r0 = Math.max(0.5, half / step);
    for (let dz = -Math.ceil(r0); dz <= r0; dz++) for (let dx = -Math.ceil(r0); dx <= r0; dx++) {
      const x = Math.floor(X / step) + dx, z = Math.floor(Z / step) + dz;
      if (x < 0 || z < 0 || x >= m.w || z >= m.h || dx * dx + dz * dz > r0 * r0 + 0.3) continue;
      rgb.set(col, (z * m.w + x) * 3);
    }
  }
};
for (const rv of plan.rivers) stroke(rv.line, (rv.w[0] + rv.w[1]) / 2, [60, 120, 190]);
for (const lv of plan.lava) stroke(lv.line, 2, [240, 110, 30]);
for (const rd of plan.roads) stroke(rd.line, rd.half, [214, 190, 140]);
writePNG(out, m.w, m.h, rgb);
console.log(`${out}: ${m.w} x ${m.h}`);
