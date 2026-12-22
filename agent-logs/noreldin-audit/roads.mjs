// Road audit: local width of every road cell, the ground kind it is paved with, and seams where a road meets a tile border.
import { buildLands, raster } from './atlas.mjs';
import { W, WATER_Y } from '../../src/world/terrain.js';
import { TILE } from '../../src/engine/materials.js';
const NAME = Object.fromEntries(Object.entries(TILE).map(([k, v]) => [v, k]));
const lands = buildLands();
const R = raster(lands);
const { N, mask, top, who, H } = R;
const road = new Uint8Array(N * N);
for (let i = 0; i < N * N; i++) road[i] = mask[i] > 0.5 ? 1 : 0;
// Chamfer distance to the nearest non-road cell.
const D = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) D[i] = road[i] ? 1e9 : 0;
const pass = (zs, ze, zd, xs, xe, xd) => { for (let z = zs; z !== ze; z += zd) for (let x = xs; x !== xe; x += xd) { const i = z * N + x; if (!road[i]) continue; let d = D[i]; for (const [dx, dz, c] of [[-xd, 0, 1], [0, -zd, 1], [-xd, -zd, 1.414], [xd, -zd, 1.414]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue; d = Math.min(d, D[nz * N + nx] + c); } D[i] = d; } };
pass(0, N, 1, 0, N, 1); pass(N - 1, -1, -1, N - 1, -1, -1);
const per = {};
for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
  const i = z * N + x; if (!road[i]) continue;
  const d = D[i];
  if (d < D[i - 1] || d < D[i + 1] || d < D[i - N] || d < D[i + N]) continue; // ridge of the distance field = centreline
  const k = lands[who[i]].kind; const p = (per[k] ||= { w: [], tops: {}, wide: [] });
  p.w.push(d * 2 - 1); p.tops[NAME[top[i]] || top[i]] = (p.tops[NAME[top[i]] || top[i]] || 0) + 1;
  if (d * 2 - 1 >= 7) p.wide.push([x % W, z % W, (d * 2 - 1) | 0]);
}
for (const [k, p] of Object.entries(per)) {
  p.w.sort((a, b) => a - b);
  const q = (f) => p.w[Math.floor(f * (p.w.length - 1))].toFixed(0);
  const blobs = []; for (const b of p.wide) if (!blobs.some((c) => Math.hypot(c[0] - b[0], c[1] - b[1]) < 14)) blobs.push(b);
  console.log(k.padEnd(15), 'width p10/p50/p90/max', q(0.1), q(0.5), q(0.9), q(1), JSON.stringify(p.tops), blobs.length ? 'wide@' + blobs.slice(0, 8).map((b) => b.join(',')).join(' ') : '');
}
// Seams: road cells on a border row/column whose neighbour across the border is not road (road stops at a tile edge), and height steps.
const seams = [];
for (let t = 1; t < 10; t++) for (let a = 0; a < N; a++) for (const vert of [0, 1]) {
  const i = vert ? a * N + t * W - 1 : (t * W - 1) * N + a; const j = vert ? i + 1 : i + N;
  if (who[i] < 0 || who[j] < 0) continue;
  if (road[i] !== road[j] && (road[vert ? i - 1 : i - N] === road[i]) ) seams.push([vert ? 'x' : 'z', t * W, a, road[i] ? 'ends going +' : 'ends going -']);
  if (Math.abs(H[i] - H[j]) > 1.6 && (H[i] > WATER_Y || H[j] > WATER_Y)) seams.push([vert ? 'x' : 'z', t * W, a, 'step', (H[j] - H[i]).toFixed(1)]);
}
const g = {}; for (const s of seams) { const key = `${s[0]}=${s[1]} ${s[3]} tile ${Math.floor(s[2] / W)}`; (g[key] ||= []).push(s[2] % W + (s[4] ? ':' + s[4] : '')); }
for (const [k, v] of Object.entries(g)) console.log(k, v.length > 14 ? v.length + ' cells ' + v.slice(0, 14).join(' ') + ' …' : v.join(' '));
