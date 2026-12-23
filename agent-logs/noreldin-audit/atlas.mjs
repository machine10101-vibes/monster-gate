// Headless top-down atlas of Noreldin's terrain: ground kind, relief, water and the road mask.
// Usage: node agent-logs/noreldin-audit/atlas.mjs <outDir> [scale]
import { writeFileSync, mkdirSync } from 'node:fs';
import zlib from 'node:zlib';
import { generateTile, W, WATER_Y } from '../../src/world/terrain.js';
import { STARTER, TILES } from '../../src/world/tiles.js';
import { openSouthPass, generateSouthford, SOUTH_Z } from '../../src/world/southford.js';
import { openSouthfordDesert } from '../../src/world/desert.js';
import { openRingPasses, openValeSides, generateRing } from '../../src/world/ring.js';
import { blendLandBorders, drawnData } from '../../src/world/landBlend.js';
import { TILE } from '../../src/engine/materials.js';

export function buildLands() {
  const data = generateTile(STARTER);
  openSouthPass(data);
  openRingPasses(data);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = data.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  const southTile = TILES.find((t) => t.kind === 'southford');
  const lands = [
    { role: 'oak', kind: 'oakhollow', x0: 0, z0: 0, data, tileId: STARTER.id, rim: {} },
    { role: 'south', kind: 'southford', x0: 0, z0: SOUTH_Z, data: south, tileId: southTile.id, rim: { s: true } },
    ...generateRing(data, south),
  ];
  blendLandBorders(lands);
  return lands;
}

const COL = {
  [TILE.GRASS]: [104, 168, 76], [TILE.FLOWER_GRASS]: [126, 182, 92], [TILE.DIRT]: [134, 100, 66], [TILE.STONE]: [128, 128, 130],
  [TILE.COBBLE]: [150, 146, 138], [TILE.BRICK]: [150, 90, 70], [TILE.SNOW]: [236, 242, 248], [TILE.SAND]: [226, 208, 150],
  [TILE.FARMLAND]: [120, 84, 50], [TILE.MOSS_STONE]: [104, 128, 100], [TILE.GRAVEL]: [160, 156, 148], [TILE.PATH]: [196, 160, 104],
  [TILE.DARK_STONE]: [72, 72, 80], [TILE.ICE]: [170, 214, 240], [TILE.FROST_GRASS]: [170, 200, 170], [TILE.BASALT]: [54, 48, 52],
  [TILE.ASH]: [96, 90, 92], [TILE.CINDER]: [110, 60, 48], [TILE.LAVA]: [250, 120, 30], [TILE.OBSIDIAN]: [30, 24, 40], [TILE.FLAGSTONE]: [178, 172, 160],
};

export function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crc = (b) => { let c, r = 0xffffffff; for (let n = 0; n < b.length; n++) { c = (r ^ b[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; r = (r >>> 8) ^ c; } return (r ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** World raster over Noreldin (tiles 0..9), one cell per world unit. */
export function raster(lands) {
  const N = 10 * W, OX = -4 * W, OZ = -5 * W;
  const H = new Float32Array(N * N).fill(-3), top = new Int16Array(N * N).fill(-1), mask = new Float32Array(N * N), who = new Int16Array(N * N).fill(-1), zone = new Uint8Array(N * N);
  lands.forEach((land, li) => {
    const d = drawnData(land);
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const gx = land.x0 - OX + x, gz = land.z0 - OZ + z;
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue;
      const i = gz * N + gx, j = z * W + x;
      H[i] = d.H[j]; top[i] = d.top[j]; mask[i] = d.pathMask ? d.pathMask[j] : 0; who[i] = li; zone[i] = d.zone ? d.zone[j] : 0;
    }
  });
  return { N, OX, OZ, H, top, mask, who, zone };
}

export function colorAt(R, i) {
  const { N, H, top, who } = R;
  if (who[i] < 0) return [22, 60, 110];
  const h = H[i];
  if (h < WATER_Y) { const d = Math.min(1, (WATER_Y - h) / 2.5); return [70 - 40 * d, 150 - 70 * d, 200 - 60 * d]; }
  const c = COL[top[i]] || [255, 0, 255];
  const x = i % N, z = (i / N) | 0;
  const hl = H[z * N + Math.max(0, x - 1)], hu = H[Math.max(0, z - 1) * N + x];
  const s = Math.max(0.55, Math.min(1.35, 1 + ((h - hl) + (h - hu)) * 0.16));
  return [Math.min(255, c[0] * s), Math.min(255, c[1] * s), Math.min(255, c[2] * s)];
}

export function crop(R, x0, z0, w, h, scale, paint = colorAt, grid = true) {
  const buf = Buffer.alloc(w * scale * h * scale * 3);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const gx = x0 + x, gz = z0 + z;
    let c = gx < 0 || gz < 0 || gx >= R.N || gz >= R.N ? [0, 0, 0] : paint(R, gz * R.N + gx);
    if (grid && (gx % W === 0 || gz % W === 0)) c = [c[0] * 0.6 + 100, c[1] * 0.6, c[2] * 0.6];
    for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) { const o = ((z * scale + sy) * w * scale + x * scale + sx) * 3; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; }
  }
  return png(w * scale, h * scale, buf);
}

if (process.argv[1].endsWith('atlas.mjs')) {
  const out = process.argv[2] || 'agent-logs/noreldin-audit/before';
  mkdirSync(out, { recursive: true });
  const lands = buildLands();
  const R = raster(lands);
  writeFileSync(`${out}/noreldin.png`, crop(R, 0, 0, R.N, R.N, 1));
  const maskPaint = (R, i) => { if (R.who[i] < 0) return [10, 20, 40]; const m = R.mask[i]; const w = R.H[i] < WATER_Y; return w ? [30, 60, 120] : [40 + 215 * m, 40 + 215 * m, 40 + 150 * m]; };
  writeFileSync(`${out}/noreldin-roads.png`, crop(R, 0, 0, R.N, R.N, 1, maskPaint));
  for (const t of TILES.filter((t) => t.built)) {
    writeFileSync(`${out}/t${t.tx}-${t.tz}-${t.kind}.png`, crop(R, t.tx * W - 24, t.tz * W - 24, W + 48, W + 48, 4));
  }
  console.log('lands', lands.length, 'kinds', lands.map((l) => l.kind).join(' '));
}
