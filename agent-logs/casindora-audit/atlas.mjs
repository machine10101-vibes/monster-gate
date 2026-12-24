// Top-down atlas of Casindora from the cache gen.mjs writes: the ground as drawn, relief, water, roads.
// Usage: node agent-logs/casindora-audit/atlas.mjs <cacheDir> <outDir>
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import zlib from 'node:zlib';
import { TILE } from '../../src/engine/materials.js';
import { CAS_COLS, CAS_ROWS, CAS_TILE as T, SEA_LEVEL } from '../../src/data/casindora.js';

export const NAME = Object.fromEntries(Object.entries(TILE).map(([k, v]) => [v, k]));
const COL = {
  [TILE.GRASS]: [104, 168, 76], [TILE.FLOWER_GRASS]: [126, 182, 92], [TILE.DIRT]: [134, 100, 66], [TILE.STONE]: [128, 128, 130],
  [TILE.COBBLE]: [150, 146, 138], [TILE.BRICK]: [150, 90, 70], [TILE.SNOW]: [236, 242, 248], [TILE.SAND]: [226, 208, 150],
  [TILE.FARMLAND]: [120, 84, 50], [TILE.MOSS_STONE]: [104, 128, 100], [TILE.GRAVEL]: [160, 156, 148], [TILE.PATH]: [196, 160, 104],
  [TILE.DARK_STONE]: [72, 72, 80], [TILE.ICE]: [170, 214, 240], [TILE.FROST_GRASS]: [170, 200, 170], [TILE.BASALT]: [54, 48, 52],
  [TILE.ASH]: [96, 90, 92], [TILE.CINDER]: [110, 60, 48], [TILE.LAVA]: [250, 120, 30], [TILE.OBSIDIAN]: [30, 24, 40], [TILE.FLAGSTONE]: [178, 172, 160],
};
const arr = (C, s) => { const b = Buffer.from(s, 'base64'); return new C(b.buffer, b.byteOffset, b.byteLength / C.BYTES_PER_ELEMENT); };

/** The whole continent as one raster, one cell per world unit. `who` is 1 where a tile was built, 2 in Falenstine's country. */
export function load(dir) {
  const W = CAS_COLS * T, D = CAS_ROWS * T, n = W * D;
  const R = { W, D, H: new Float32Array(n).fill(-3), top: new Int16Array(n).fill(-1), rawTop: new Int16Array(n).fill(-1), tint: new Float32Array(n * 3).fill(1), mask: new Uint8Array(n), who: new Uint8Array(n), water: new Float32Array(n).fill(-99), kind: new Uint8Array(n), biome: new Uint8Array(n), forest: new Float32Array(n), slope: new Float32Array(n), zone: new Uint8Array(n), nearRoad: new Float32Array(n).fill(99), nearRiver: new Float32Array(n).fill(99) };
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json.gz'))) {
    const o = JSON.parse(zlib.gunzipSync(readFileSync(`${dir}/${f}`)));
    const d = { H: arr(Float32Array, o.H), top: arr(Uint8Array, o.top), rawTop: arr(Uint8Array, o.rawTop), tint: arr(Float32Array, o.tint), mask: arr(Float32Array, o.mask), zone: arr(Uint8Array, o.zone), forest: arr(Float32Array, o.forest) };
    for (const [k, C] of [['water', Float32Array], ['kind', Uint8Array], ['biome', Uint8Array], ['slope', Float32Array], ['nearRoad', Float32Array], ['nearRiver', Float32Array]]) if (o[k]) d[k] = arr(C, o[k]);
    for (let z = 0; z < T; z++) for (let x = 0; x < T; x++) {
      const i = (o.cz * T + z) * W + o.cx * T + x, j = z * T + x;
      R.H[i] = d.H[j]; R.top[i] = d.top[j]; R.rawTop[i] = d.rawTop[j]; R.mask[i] = d.mask[j] > 0.5 ? 1 : 0; R.who[i] = o.region ? 2 : 1; R.zone[i] = d.zone[j]; R.forest[i] = d.forest[j];
      R.tint[i * 3] = d.tint[j * 3]; R.tint[i * 3 + 1] = d.tint[j * 3 + 1]; R.tint[i * 3 + 2] = d.tint[j * 3 + 2];
      if (d.water) { R.water[i] = d.water[j]; R.kind[i] = d.kind[j]; R.biome[i] = d.biome[j]; R.slope[i] = d.slope[j]; R.nearRoad[i] = d.nearRoad[j]; R.nearRiver[i] = d.nearRiver[j]; }
      else if (d.H[j] < SEA_LEVEL) { R.water[i] = SEA_LEVEL; R.kind[i] = 1; }
    }
  }
  return R;
}

export function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crc = (b) => { let c, r = 0xffffffff; for (let n = 0; n < b.length; n++) { c = (r ^ b[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; r = (r >>> 8) ^ c; } return (r ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]);
}

export function colorAt(R, i) {
  const { W, H, top, who, tint, water, kind } = R;
  if (!who[i]) return [22, 60, 110];
  const h = H[i];
  const x = i % W, z = (i / W) | 0;
  const hl = H[z * W + Math.max(0, x - 1)], hu = H[Math.max(0, z - 1) * W + x];
  const s = Math.max(0.5, Math.min(1.4, 1 + ((h - hl) + (h - hu)) * 0.14));
  if (kind[i] && water[i] > h) {
    const d = Math.min(1, (water[i] - h) / 2.5);
    const c = kind[i] === 3 ? [90, 170, 215] : kind[i] === 2 ? [60, 140, 200] : [70, 150, 200];
    return [c[0] - 40 * d, c[1] - 70 * d, c[2] - 60 * d];
  }
  const c = COL[top[i]] || [255, 0, 255];
  const m = (k) => Math.max(0, Math.min(255, c[k] * s * (0.55 + 0.45 * tint[i * 3 + k])));
  if (R.mask[i]) return [m(0) * 0.9 + 25, m(1) * 0.9 + 18, m(2) * 0.9];
  return [m(0), m(1), m(2)];
}

export function crop(R, x0, z0, w, h, scale, paint = colorAt, grid = true) {
  const buf = Buffer.alloc(w * scale * h * scale * 3);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const gx = x0 + x, gz = z0 + z;
    let c = gx < 0 || gz < 0 || gx >= R.W || gz >= R.D ? [0, 0, 0] : paint(R, gz * R.W + gx);
    if (grid && (gx % T === 0 || gz % T === 0)) c = [c[0] * 0.7 + 70, c[1] * 0.7, c[2] * 0.7];
    for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) { const o = ((z * scale + sy) * w * scale + x * scale + sx) * 3; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; }
  }
  return png(w * scale, h * scale, buf);
}

if (process.argv[1].endsWith('atlas.mjs')) {
  const [dir, out] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const R = load(dir);
  writeFileSync(`${out}/casindora.png`, crop(R, 0, 0, R.W, R.D, 1));
  // Blocks of two tiles by two, three pixels a cell, with a margin.
  for (let bz = 0; bz < CAS_ROWS; bz += 2) for (let bx = 0; bx < CAS_COLS; bx += 2) {
    let any = false;
    for (let z = bz * T; z < (bz + 2) * T && !any; z += 6) for (let x = bx * T; x < (bx + 2) * T; x += 6) if (R.who[z * R.W + x] && R.H[z * R.W + x] > SEA_LEVEL) { any = true; break; }
    if (any) writeFileSync(`${out}/block-${String(bx).padStart(2, '0')}-${bz}.png`, crop(R, bx * T - 6, bz * T - 6, 2 * T + 12, 2 * T + 12, 3));
  }
  console.log('atlas written to', out);
}
